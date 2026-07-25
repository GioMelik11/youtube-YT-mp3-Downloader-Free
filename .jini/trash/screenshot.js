const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  
  // --- DESKTOP 1440px ---
  const pageDesktop = await browser.newPage();
  await pageDesktop.setViewportSize({ width: 1440, height: 900 });
  await pageDesktop.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await pageDesktop.waitForTimeout(500);
  // Simulate a download to show the job card
  await pageDesktop.evaluate(() => {
    const el = document.getElementById('jobs');
    el.innerHTML = `
      <div class="job-card">
        <div class="job-header">
          <div class="job-title">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</div>
          <div class="job-status status-done">done</div>
        </div>
        <div class="progress-wrap">
          <div class="progress-bar">
            <div class="progress-fill done" style="width:100%"></div>
          </div>
          <div class="progress-text"><span>100% of 3 tracks</span></div>
        </div>
        <div class="job-url">https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf</div>
        <div class="file-list">
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="/downloads/1/1 - Song.mp3" download="">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</a>
            <a href="/downloads/1/1 - Song.mp3" download="" class="file-dl-btn">⬇ Download</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="/downloads/1/2 - Song.mp3" download="">2 - Huntrix - Golden (Lyrics).mp3</a>
            <a href="/downloads/1/2 - Song.mp3" download="" class="file-dl-btn">⬇ Download</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="/downloads/1/3 - Song.mp3" download="">3 - Alex Warren - Ordinary (Lyrics).mp3</a>
            <a href="/downloads/1/3 - Song.mp3" download="" class="file-dl-btn">⬇ Download</a>
          </div>
        </div>
      </div>
    `;
  });
  await pageDesktop.waitForTimeout(300);
  await pageDesktop.screenshot({ path: 'screenshot-desktop.png', fullPage: true });
  await pageDesktop.close();

  // --- MOBILE 390px ---
  const pageMobile = await browser.newPage();
  await pageMobile.setViewportSize({ width: 390, height: 844 });
  await pageMobile.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await pageMobile.waitForTimeout(500);
  await pageMobile.evaluate(() => {
    const el = document.getElementById('jobs');
    el.innerHTML = `
      <div class="job-card">
        <div class="job-header">
          <div class="job-title">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</div>
          <div class="job-status status-done">done</div>
        </div>
        <div class="progress-wrap">
          <div class="progress-bar">
            <div class="progress-fill done" style="width:100%"></div>
          </div>
          <div class="progress-text"><span>100% of 3 tracks</span></div>
        </div>
        <div class="job-url">https://www.youtube.com/playlist?list=...</div>
        <div class="file-list">
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">2 - Huntrix - Golden (Lyrics).mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">3 - Alex Warren - Ordinary (Lyrics).mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇</a>
          </div>
        </div>
      </div>
    `;
  });
  await pageMobile.waitForTimeout(300);
  await pageMobile.screenshot({ path: 'screenshot-mobile.png', fullPage: true });
  await pageMobile.close();

  await browser.close();
  console.log('Screenshots saved.');
})();
