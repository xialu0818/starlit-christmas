// Run against the actual exported three-photo example, not the editor preview.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
async function touch() {
  const fallback = process.argv.includes('--fallback');
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: fallback ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      offline: true,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (!/^(file:|blob:|data:)/.test(r.url())) errors.push(r.url());
    });
    await p.goto(pathToFileURL(resolve(__dirname, '../release/示例礼物.html')).href);
    assert.equal(await p.getAttribute('#stage', 'data-renderer'), fallback ? 'canvas' : 'webgl');
    const cdp = await p.context().newCDPSession(p);
    const send = (type, pts) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    async function drag(from, to) {
      await send('touchStart', from);
      for (let j = 1; j <= 6; j++)
        await send(
          'touchMove',
          from.map((a, i) => a.map((v, k) => v + ((to[i][k] - v) * j) / 6)),
        );
      await p.waitForTimeout(160);
      await send('touchEnd', []);
      // Let the browser finish suppressing the synthetic click after a swipe.
      await p.waitForTimeout(700);
    }
    await p.tap('#unseal');
    const first = p.locator('.photo-charm').first();
    await first.tap();
    await p.waitForSelector('#gallery[open]');
    const rect = await p.locator('#fullImage').boundingBox();
    const y = rect.y + rect.height * 0.5;
    await drag([[273, y]], [[86, y]]);
    assert.equal(await p.textContent('#count'), '2 / 3');
    await p.tap('#gallery .dismiss');
    await p.waitForFunction(() => !$('#gallery').open);
    const box = await first.boundingBox();
    await drag([[box.x + box.width / 2, box.y + box.height / 2]], [[318, 418]]);
    assert.ok(await p.evaluate(() => !$('#gallery').open && view.angle > 1.4 && view.pitch > 0.03));
    await drag(
      [
        [120, 485],
        [255, 485],
      ],
      [
        [80, 485],
        [295, 485],
      ],
    );
    assert.ok(await p.evaluate(() => view.zoom > 1.22));
    await p.tap('#memories');
    await p.waitForFunction(() => view.albumMode.active);
    await drag([[254, 419]], [[122, 419]]);
    assert.equal(await p.textContent('#orbitCount'), '2 / 3');
    await p.tap('.photo-charm:nth-child(2)');
    await p.waitForSelector('#gallery[open]');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.tap('#gallery .dismiss');
    await p.waitForFunction(() => !$('#gallery').open);
    await p.tap('#reunite');
    await p.waitForFunction(() => !view.albumMode.active);
    assert.ok(await p.evaluate(() => !view.albumMode.active && !view.pointers.size));
    assert.deepEqual(errors, []);
    console.log(
      'PASS: offline mobile emulation, touch rotation, pinch, swipe, gallery, orientation and return.',
    );
  } finally {
    await browser.close();
  }
}
touch().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
