const express = require('express');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

const ytDlpPath = path.join(__dirname, 'yt-dlp.exe');

// Common yt-dlp args to bypass bot detection
const BASE_ARGS = [
  '--extractor-args', 'youtube:player_client=android',
];

// Output formats.
//
// YouTube serves Opus or AAC, both already lossy. Extracting straight to WAV
// costs one lossy step; going via MP3 and converting later costs two, and the
// second one removes exactly the high-frequency detail that speech models learn
// from. So the speech presets bypass MP3 entirely.
//
//   asr — 16 kHz mono, the rate Whisper and wav2vec2 consume natively.
//   tts — 22.05 kHz mono, the Piper/VITS convention. Only useful for sources
//         with a single, consistently-recorded speaker.
const FORMATS = {
  mp3: {
    label: 'MP3 (audio)',
    ext: 'mp3',
    args: ['--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0'],
  },
  asr: {
    label: 'WAV 16 kHz mono (speech recognition)',
    ext: 'wav',
    args: ['--extract-audio', '--audio-format', 'wav',
           '--postprocessor-args', 'ffmpeg:-ar 16000 -ac 1 -sample_fmt s16'],
  },
  tts: {
    label: 'WAV 22.05 kHz mono (speech synthesis)',
    ext: 'wav',
    args: ['--extract-audio', '--audio-format', 'wav',
           '--postprocessor-args', 'ffmpeg:-ar 22050 -ac 1 -sample_fmt s16'],
  },
  video: {
    label: 'Video (MP4)',
    ext: 'mp4',
    args: ['--format', 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b',
           '--merge-output-format', 'mp4'],
  },
};

// Subtitles are worth grabbing for the speech presets: where a Georgian
// transcript exists it is real supervision, which beats a pseudo-label from an
// ASR model. Failures are non-fatal, most videos simply have none.
const SUBTITLE_ARGS = [
  '--write-subs', '--write-auto-subs',
  '--sub-langs', 'ka,ka-orig',
  '--sub-format', 'vtt',
  '--write-info-json',
];

function formatArgs(name) {
  const f = FORMATS[name] || FORMATS.mp3;
  const extra = (name === 'asr' || name === 'tts') ? SUBTITLE_ARGS : [];
  return { args: [...f.args, ...extra], ext: f.ext };
}

// Jobs
const jobs = new Map();
let jobCounter = 0;

// SSE clients
const sseClients = new Set();

function sanitizeJob(job) {
  const { _procs, ...clean } = job;
  return clean;
}

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    res.write(msg);
  }
}

function broadcastJob(job) {
  broadcast('job-update', sanitizeJob(job));
}

// SSE endpoint
app.get('/api/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });
  res.write('\n');
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

// Serve downloaded files from the job's actual folder
app.get('/api/file/:jobId/:filename', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || !job.folder) return res.status(404).end();
  const filename = req.params.filename;
  // Prevent path traversal: reject names with .. / \
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(403).end();
  }
  const filePath = path.join(job.folder, filename);
  if (!fs.existsSync(filePath)) return res.status(404).end();
  res.download(filePath);
});

// Start download
app.post('/api/download', (req, res) => {
  const { url, folder, concurrency, format } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });
  const fmt = FORMATS[format] ? format : 'mp3';

  // Validate YouTube URL
  if (!/^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
    return res.status(400).json({ error: 'Invalid YouTube URL' });
  }

  const id = String(++jobCounter);
  const threads = Math.max(1, Math.min(10, parseInt(concurrency) || 3));

  // Use custom folder or default downloads/<id>
  const jobFolder = folder
    ? path.resolve(folder)
    : path.join(__dirname, 'downloads', id);

  if (!fs.existsSync(jobFolder)) {
    fs.mkdirSync(jobFolder, { recursive: true });
  }

  const job = {
    id,
    url,
    folder: jobFolder,
    concurrency: threads,
    format: fmt,
    status: 'starting',
    progress: 0,
    title: '',
    total: 1,
    error: null,
    files: [],
    createdAt: Date.now(),
  };
  jobs.set(id, job);
  broadcastJob(job);

  // First check if it's a playlist
  const checkArgs = [
    ...BASE_ARGS,
    '--flat-playlist',
    '--dump-json',
    url,
  ];

  const checkProc = spawn(ytDlpPath, checkArgs, {
    cwd: jobFolder,
    windowsHide: true,
  });

  let checkOutput = '';
  let checkError = '';

  checkProc.stdout.on('data', (data) => {
    checkOutput += data.toString();
  });

  checkProc.stderr.on('data', (data) => {
    checkError += data.toString();
  });

  checkProc.on('close', (code) => {
    try {
      const lines = checkOutput.trim().split(/\r?\n/).filter(l => l.startsWith('{'));
      const playlistUrls = lines.map(l => {
        const info = JSON.parse(l);
        const videoUrl = info.url || info.webpage_url || info.original_url;
        if (videoUrl && !videoUrl.startsWith('http')) {
          return `https://www.youtube.com/watch?v=${videoUrl}`;
        }
        return videoUrl;
      }).filter(Boolean);

      if (playlistUrls.length > 0) {
        job.status = 'downloading';
        job.total = playlistUrls.length;
        broadcastJob(job);
        downloadPlaylist(id, jobFolder, playlistUrls, threads);
      } else {
        job.status = 'downloading';
        job.total = 1;
        broadcastJob(job);
        downloadSingle(id, jobFolder, url);
      }
    } catch (e) {
      job.status = 'downloading';
      job.total = 1;
      if (checkError) console.error('yt-dlp stderr:', checkError);
      broadcastJob(job);
      downloadSingle(id, jobFolder, url);
    }
  });

  checkProc.on('error', (err) => {
    job.status = 'error';
    job.error = err.message;
    broadcastJob(job);
  });

  res.json({ id, folder: jobFolder });
});

// ── Single video download ──────────────────────────────────────────

function downloadSingle(jobId, jobFolder, url) {
  const job = jobs.get(jobId);
  if (!job) return;

  const { args: fmtArgs, ext } = formatArgs(job.format);
  const args = [
    ...BASE_ARGS,
    ...fmtArgs,
    '--output', path.join(jobFolder, '%(title)s.%(ext)s'),
    '--newline',
    url,
  ];

  const proc = spawn(ytDlpPath, args, {
    cwd: jobFolder,
    windowsHide: true,
  });

  let currentTitle = '';

  proc.stdout.on('data', (data) => {
    const text = data.toString();
    const p = text.match(/(\d+\.?\d*)%/);
    if (p) {
      job.progress = Math.round(parseFloat(p[1]));
      broadcastJob(job);
    }
    const t = text.match(/\[download\] Destination: (.+)/);
    if (t) {
      currentTitle = path.basename(t[1]);
      job.title = currentTitle.replace(/\.\w+$/, '') + '.' + ext;
      broadcastJob(job);
    }
    const ea = text.match(/\[ExtractAudio\] Destination: (.+)/);
    if (ea) {
      currentTitle = path.basename(ea[1]);
      job.title = currentTitle;
      broadcastJob(job);
    }
  });

  proc.stderr.on('data', (data) => {
    const text = data.toString();
    const p = text.match(/(\d+\.?\d*)%/);
    if (p) {
      job.progress = Math.round(parseFloat(p[1]));
      broadcastJob(job);
    }
  });

  proc.on('close', (code) => {
    if (code === 0) {
      job.status = 'done';
      job.progress = 100;
      job.files = fs.readdirSync(jobFolder).filter(f => f.endsWith('.' + ext));
    } else {
      job.status = 'error';
      job.error = `yt-dlp exited with code ${code}`;
    }
    broadcastJob(job);
  });

  proc.on('error', (err) => {
    job.status = 'error';
    job.error = err.message;
    broadcastJob(job);
  });
}

// ── Playlist download (parallel) ───────────────────────────────────

function downloadPlaylist(jobId, jobFolder, urls, concurrency) {
  const job = jobs.get(jobId);
  if (!job) return;

  const { args: fmtArgs, ext } = formatArgs(job.format);
  let completed = 0;
  let nextIndex = 0;
  let activeCount = 0;
  // Track per-video progress: -1 = done, 0-100 = progress
  const perVideoProgress = new Array(urls.length).fill(0);

  function updateOverallProgress() {
    let sum = 0;
    for (let i = 0; i < urls.length; i++) {
      sum += perVideoProgress[i] < 0 ? 100 : perVideoProgress[i];
    }
    job.progress = Math.round(sum / urls.length);
    broadcastJob(job);
  }

  function finishJob() {
    const out = fs.readdirSync(jobFolder).filter(f => f.endsWith('.' + ext));
    if (out.length === 0) {
      job.status = 'error';
      job.error = 'No tracks downloaded — all failed or playlist was empty';
    } else {
      job.status = 'done';
      job.progress = 100;
      job.files = out;
    }
    broadcastJob(job);
  }

  function startOne(index) {
    if (index >= urls.length) return;

    const url = urls[index];
    const playlistIndex = index + 1;

    const args = [
      ...BASE_ARGS,
      ...fmtArgs,
      '--output', path.join(jobFolder, `${playlistIndex} - %(title)s.%(ext)s`),
      '--newline',
      url,
    ];

    const proc = spawn(ytDlpPath, args, {
      cwd: jobFolder,
      windowsHide: true,
    });

    activeCount++;
    perVideoProgress[index] = 0;
    updateOverallProgress();
    job.title = `Downloading ${playlistIndex}/${urls.length}...`;
    broadcastJob(job);

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      const p = text.match(/(\d+\.?\d*)%/);
      if (p) {
        perVideoProgress[index] = parseFloat(p[1]);
        updateOverallProgress();
      }
      const t = text.match(/\[download\] Destination: (.+)/);
      if (t) {
        job.title = path.basename(t[1]).replace(/\.\w+$/, '') + '.mp3';
        broadcastJob(job);
      }
      const ea = text.match(/\[ExtractAudio\] Destination: (.+)/);
      if (ea) {
        job.title = path.basename(ea[1]);
        broadcastJob(job);
      }
    });

    proc.stderr.on('data', (data) => {
      const text = data.toString();
      const p = text.match(/(\d+\.?\d*)%/);
      if (p) {
        perVideoProgress[index] = parseFloat(p[1]);
        updateOverallProgress();
      }
    });

    proc.on('close', (code) => {
      completed++;
      activeCount--;
      perVideoProgress[index] = -1; // mark done
      updateOverallProgress();

      if (code !== 0) {
        console.error(`Failed: ${url}`);
      }

      // Launch next
      if (nextIndex < urls.length) {
        startOne(nextIndex++);
      }

      // All done?
      if (completed >= urls.length) {
        finishJob();
      }
    });

    proc.on('error', () => {
      completed++;
      activeCount--;
      perVideoProgress[index] = -1;
      updateOverallProgress();

      if (nextIndex < urls.length) {
        startOne(nextIndex++);
      }
      if (completed >= urls.length) {
        finishJob();
      }
    });
  }

  // Launch initial batch
  const initial = Math.min(concurrency, urls.length);
  nextIndex = initial;
  for (let i = 0; i < initial; i++) {
    startOne(i);
  }
}

// Get job status
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(sanitizeJob(job));
});

// List all jobs
app.get('/api/jobs', (req, res) => {
  const list = [];
  for (const [id, job] of jobs) {
    list.push(sanitizeJob(job));
  }
  res.json(list);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
