# YouTube → MP3 Downloader

Download YouTube playlists and videos as MP3. Runs locally with a web interface.

## 🚀 Getting Started

### 1. Requirements

- **[Node.js](https://nodejs.org/)** (v18+)
- **[ffmpeg](https://ffmpeg.org/download.html)** (for MP3 conversion)

> **Windows:** Download [FFmpeg](https://github.com/BtbN/FFmpeg-Builds/releases), extract the ZIP, add `bin` folder to PATH.
>
> **macOS:** `brew install ffmpeg`
>
> **Linux:** `sudo apt install ffmpeg`

### 2. Install

```bash
git clone <repo-url>
cd yt-downloader
npm install
```

### 3. Download yt-dlp

```bash
# Windows (PowerShell)
curl -L -o yt-dlp.exe https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe

# macOS / Linux
curl -L -o yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp
chmod +x yt-dlp
```

### 4. Run

```bash
npm start
# or
node server.js
```

Open in browser: **http://localhost:3000**

## 🎵 Features

| Feature | Description |
|---|---|
| 🎧 **Single video** | Paste a YouTube link → MP3 |
| 📋 **Playlist** | Auto-detects, downloads every video |
| ⚡ **Parallel** | Slider 1–10 threads, downloads multiple videos at once |
| 📁 **Custom folder** | Choose where to save the files |
| 🎹 **MP3 only** | `--extract-audio --audio-format mp3` — best quality |
| 📊 **Real-time** | SSE progress bar, live in the UI |

## 📁 Project Structure

```
yt-downloader/
├── server.js          # Express backend + yt-dlp orchestration
├── public/
│   └── index.html     # Web UI
├── yt-dlp.exe         # YouTube downloader (auto-download)
├── downloads/         # Default output folder for MP3 files
├── package.json
└── .gitignore
```

## ⚙️ API

### `POST /api/download`

```json
{
  "url": "https://www.youtube.com/playlist?list=...",
  "concurrency": 3,
  "folder": "C:\\Users\\...\\Music"
}
```

| Parameter | Type | Description |
|---|---|---|
| `url` | string | YouTube URL (required) |
| `concurrency` | number | Parallel threads (1–10, default: 3) |
| `folder` | string | Absolute folder path (optional) |

### `GET /api/jobs`
List all download jobs.

### `GET /api/jobs/:id`
Get job status by ID.

### `GET /api/events`
SSE — real-time progress updates.

### `GET /api/file/:jobId/:filename`
Download a finished MP3 file.

## 🔒 Security

- Only YouTube URLs accepted
- Path traversal protection — `..`, `/`, `\` blocked
- yt-dlp `player_client=android` to bypass YouTube bot detection

## 🛠 Tech Stack

- **Node.js + Express** — backend
- **yt-dlp** — YouTube downloading
- **ffmpeg** — MP3 conversion
- **SSE** — real-time progress
