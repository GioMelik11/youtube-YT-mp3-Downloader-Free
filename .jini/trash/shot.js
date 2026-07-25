const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();

  // === DESKTOP 1440px ===
  const pd = await browser.newPage();
  await pd.setViewportSize({ width: 1440, height: 900 });
  await pd.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await pd.waitForTimeout(500);

  // Simulate a download result to show the full UI
  await pd.evaluate(() => {
    const el = document.getElementById('jobs');
    el.innerHTML = `
      <div class="job-card">
        <div class="job-header">
          <div class="job-title">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</div>
          <div class="job-status status-done">done</div>
        </div>
        <div class="progress-bar">
          <div class="progress-fill done" style="width:100%"></div>
        </div>
        <div class="progress-text">100% of 3 MP3 tracks</div>
        <div class="job-meta">C:\\Users\\csmev\\Music · https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf</div>
        <div class="file-list">
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇ Download</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">2 - Huntrix - Golden (Lyrics).mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇ Download</a>
          </div>
          <div class="file-item">
            <span class="icon">🎧</span>
            <a href="#" download="">3 - Alex Warren - Ordinary (Lyrics).mp3</a>
            <a href="#" download="" class="file-dl-btn">⬇ Download</a>
          </div>
        </div>
      </div>
    `;
  });
  await pd.waitForTimeout(300);
  await pd.screenshot({ path: 'shot-desktop.png', fullPage: true });
  await pd.close();

  // === MOBILE 390px ===
  const pm = await browser.newPage();
  await pm.setViewportSize({ width: 390, height: 844 });
  await pm.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await pm.waitForTimeout(500);
  await pm.evaluate(() => {
    const el = document.getElementById('jobs');
    el.innerHTML = `
      <div class="job-card">
        <div class="job-header">
          <div class="job-title">1 - Lady Gaga, Bruno Mars - Die With A Smile.mp3</div>
          <div class="job-status status-done">done</div>
        </div>
        <div class="progress-bar">
          <div class="progress-fill done" style="width:100%"></div>
        </div>
        <div class="progress-text">100% of 3 MP3 tracks</div>
        <div class="job-meta">C:\\Users\\csmev\\Music · youtube.com/playlist?...</div>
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
  await pm.waitForTimeout(300);
  await pm.screenshot({ path: 'shot-mobile.png', fullPage: true });
  await pm.close();

  await browser.close();
  console.log('Done.');
})();
