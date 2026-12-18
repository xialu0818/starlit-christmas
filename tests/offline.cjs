// Integration tests for the real file:// build. Playwright is only needed by contributors.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { join, resolve } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
process.chdir(resolve(__dirname, '..'));
const fixtures = ['snowmen', 'cocoa', 'cabin'].map((n) => `assets/demo/${n}.webp`);
const debug = process.argv.includes('--demo');
const fallback = process.argv.includes('--fallback');
const scratch = resolve('.check');
fs.mkdirSync(scratch, { recursive: true });
if (debug) fs.mkdirSync('docs', { recursive: true });
function wav() {
  const n = 12000,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF');
  b.writeUInt32LE(b.length - 8, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(n, 24);
  b.writeUInt32LE(2 * n, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    b.writeInt16LE(Math.round(1200 * Math.sin((2 * Math.PI * i * 392) / n) * (1 - i / n)), 44 + i * 2);
  return { name: 'tone.wav', mimeType: 'audio/wav', buffer: b };
}
async function check() {
  const browser = await chromium.launch({
    headless: true,
    args: fallback
      ? ['--disable-webgl']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-accelerated-2d-canvas'],
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const errors = [],
    external = [];
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      offline: true,
      acceptDownloads: true,
    });
    ctx.on('request', (r) => {
      if (!/^(file:|blob:|data:)/.test(r.url())) external.push(r.url());
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(35000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240));
    });
    const open = (path) => p.goto(pathToFileURL(resolve(path)).href);
    const click = (selector) => p.locator(selector).click();
    const capture = async (name, path = scratch) => {
      if (debug) {
        await p.waitForTimeout(340);
        // Avoid racing software WebGL with a full-page screenshot. Stop just
        // the scene loop at the next frame, leaving CSS and the browser live.
        await p.evaluate(
          () =>
            new Promise((resolve) => {
              view.frame = () => resolve(true);
            }),
        );
        try {
          await p.screenshot({ path: join(path, name + '.png') });
        } finally {
          await p.evaluate(() => {
            delete view.frame;
            view.last = performance.now();
            requestAnimationFrame((t) => view.frame(t));
          });
        }
      }
    };
    async function download(button, path) {
      const [d] = await Promise.all([p.waitForEvent('download'), click(button)]);
      await d.saveAs(path);
      return d.suggestedFilename();
    }
    const exportGift = async (path) => {
      await click('#export');
      await capture('export');
      const n = await download('#download', path);
      await click('#result .dismiss');
      return n;
    };
    const resize = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(125);
    };
    await open('index.html');
    await p.waitForSelector('.theme');
    assert.equal(await p.locator('.theme').count(), 4);
    const renderer = fallback ? 'canvas' : 'webgl';
    assert.equal(await p.getAttribute('#stage', 'data-renderer'), renderer);
    assert.ok(await p.locator('#albumPreview').isHidden());
    await capture('editor', 'docs');
    for (const [width, height] of [
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [1024, 768],
      [820, 1180],
      [390, 844],
      [360, 640],
      [320, 568],
    ]) {
      await resize(width, height);
      const metrics = await p.evaluate(() => {
        const root = document.documentElement;
        return {
          x: root.scrollWidth - root.clientWidth,
          y: root.scrollHeight - root.clientHeight,
          form: $('.edit-scroll').scrollHeight - $('.edit-scroll').clientHeight,
          fieldWidth: $('.edit-scroll').scrollWidth - $('.edit-scroll').clientWidth,
          gap: $('.generate').getBoundingClientRect().top - $('.editor-head').getBoundingClientRect().bottom,
        };
      });
      assert.ok(
        metrics.x <= 1 && metrics.y <= 1 && metrics.fieldWidth <= 1 && metrics.gap > 95,
        JSON.stringify({ width, height, ...metrics }),
      );
      console.log('Layout', width, height, metrics.form);
    }
    await resize(1366, 768);
    const orig = await p.evaluate(() => view.angle);
    await p.mouse.move(340, 400);
    await p.mouse.down();
    await p.mouse.move(550, 430, { steps: 5 });
    await p.mouse.up();
    assert.ok((await p.evaluate(() => view.angle)) > orig + 0.7);
    assert.ok((await p.evaluate(() => view.pitch)) > 0);
    await p.mouse.wheel(0, -180);
    await p.waitForFunction(() => view.zoom > 1);
    await p.mouse.dblclick(224, 410);
    await p.waitForFunction(() => view.zoom === 1 && view.pitch < 0);
    await click('#sample');
    await p.waitForFunction(() => view.sound.ctx.state === 'running');
    await click('#sample');
    await p.setInputFiles('#images', {
      name: 'bad.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    assert.equal(await p.locator('#thumbs img').count(), 0);
    const marker = '</script><img src=x onerror=alert(1)>&"雪\n第二行';
    await p.fill('#recipient', '小雨 <&>');
    await p.fill('#sender', '小明');
    await p.fill('#wish', marker);
    await click('.theme:nth-child(3)');
    await p.setInputFiles('#images', fixtures);
    await p.waitForSelector('#thumbs img');
    assert.equal(await p.locator('.photo-charm').count(), 3);
    await click('#thumbs button:first-child');
    await p.fill('#description', '第一次堆雪人');
    await click('#moveRight');
    await click('#photoDone');
    await click('#sort');
    await click('#delete');
    await p.waitForFunction(() => data.photos.length === 2 && data.photos[0].caption === '第一次堆雪人');
    await p.setInputFiles('#audio', wav());
    await p.waitForFunction(() => data.music === 'file');
    await click('#sample');
    await p.waitForFunction(() => view.sound.media && !view.sound.media.paused);
    await click('#sample');
    await click('#advanced');
    await p.fill('#openingText', '来自冬天的礼物');
    await p.fill('#date', '2023-12-25');
    const draftFile = join(scratch, 'draft.json');
    await download('#saveDraft', draftFile);
    await click('#finish');
    await click('#reset');
    await click('#accept');
    assert.equal(await p.locator('#thumbs img').count(), 0);
    await click('#advanced');
    await p.setInputFiles('#draft', draftFile);
    await click('#accept');
    assert.equal(await p.inputValue('#wish'), marker);
    await click('#preview');
    await click('#unseal');
    await p.waitForFunction(() => view.sound.media && !view.sound.media.paused);
    await click('#back');
    assert.equal(await p.inputValue('#music'), 'file');
    await p.selectOption('#music', 'off');
    assert.equal(await p.evaluate(async () => (await makeGift().text()).includes('data:audio/')), false);
    await p.selectOption('#music', 'file');
    const path = join(scratch, 'standalone.html');
    assert.equal(await exportGift(path), '送给小雨 &的圣诞树.html');
    const html = fs.readFileSync(path, 'utf8');
    assert.ok(
      !html.includes('id="editor"') &&
        !html.includes('function makeGift') &&
        !html.includes(marker) &&
        !html.includes('tone.wav'),
    );
    await open(path);
    await p.waitForSelector('#unseal');
    assert.equal(await p.locator('#editor').count(), 0);
    assert.equal(await p.textContent('#openCopy'), '来自冬天的礼物');
    assert.equal(await p.textContent('#letterText'), marker);
    assert.equal(await p.textContent('#forName'), '小雨 <&>');
    assert.equal(await p.textContent('#signature'), '—— 小明');
    assert.ok((await p.textContent('#days')).startsWith('从 2023-12-25'));
    await click('#unseal');
    await p.waitForFunction(() => view.sound.media && !view.sound.media.paused && view.intro === 1);
    await click('#sound');
    assert.equal(await p.getAttribute('#stage', 'data-renderer'), renderer);
    // Hit the actual moving photo; closing must not change the camera angle.
    await p.mouse.dblclick(210, 410);
    await p.waitForFunction(() => view.charms[0].tabIndex === 0);
    const box = await p.locator('.photo-charm').first().boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForSelector('#gallery[open]');
    const frozen = await p.evaluate(() => view.angle);
    await p.waitForFunction(() => view.flight?.playState === 'finished');
    assert.equal(await p.evaluate(() => view.angle), frozen);
    await click('#gallery .dismiss');
    await p.waitForFunction(() => !$('#gallery').open);
    await click('#memories');
    await p.waitForFunction(() => view.albumMode.blend === 1);
    assert.equal(await p.textContent('#memory'), '第一次堆雪人');
    await p.mouse.move(683, 376);
    await p.mouse.down();
    await p.mouse.move(560, 376, { steps: 4 });
    await p.mouse.up();
    assert.equal(await p.textContent('#orbitCount'), '2 / 2');
    assert.ok(!(await p.locator('#gallery').isVisible()));
    await p.keyboard.press('ArrowLeft');
    await p.waitForFunction(() => !view.albumMode.busy);
    await click('.photo-charm:first-child');
    assert.equal(await p.textContent('#caption'), '第一次堆雪人');
    await p.waitForFunction(() => $('#fullImage').naturalWidth === 950);
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.textContent('#count'), '2 / 2');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.textContent('#count'), '1 / 2');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !$('#gallery').open);
    await click('#reunite');
    await p.waitForFunction(() => view.albumMode.blend === 0);
    await click('#read');
    await click('#finale');
    await p.waitForFunction(() => view.shape > 0.97 && view.magicMode === 'heart');
    // The letter's finale automatically continues from the heart to the name.
    await p.waitForFunction(() => view.shape > 0.97 && view.magicMode === 'name');
    await click('#again');
    await p.waitForSelector('#opening');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await open('index.html');
    await p.setInputFiles('#images', Array(13).fill(fixtures[0]));
    await p.waitForFunction(() => !busy && view.charms.length === 12);
    assert.equal(await p.locator('#thumbs img').count(), 12);
    await click('#preview');
    await click('#unseal');
    await p.waitForFunction(() => view.intro === 1);
    // Check a full turn and rear occlusion with a stationary camera.
    const poses = await p.evaluate(() => {
      const out = [];
      for (const angle of [0, 0.5, 1, 1.5, 2]) {
        view.angle = 0.42 + angle * Math.PI;
        view.draw();
        const button = view.charms[0],
          r = button.getBoundingClientRect();
        out.push({
          x: r.x + r.width / 2,
          visible: button.tabIndex === 0,
          z: view.space?.prints[0].position.z,
        });
      }
      return out;
    });
    assert.ok(poses[0].visible && !poses[2].visible && poses[4].visible);
    assert.ok(poses[1].x > poses[0].x + 20 && poses[3].x < poses[0].x - 20);
    assert.ok(Math.abs(poses[0].x - poses[4].x) < 0.5);
    if (!fallback) assert.ok(poses[0].z > 0 && poses[2].z < 0);
    await click('.photo-charm:first-child');
    await p.waitForSelector('#gallery[open]');
    await click('#gallery .dismiss');
    await click('#magic');
    await p.waitForFunction(() => view.shape === 1);
    await click('#back');
    if (!fallback) {
      // A context loss must never leave an empty stage or disable the album.
      const lost = await p.evaluate(() => {
        const extension = view.space.renderer.getContext().getExtension('WEBGL_lose_context');
        extension?.loseContext();
        return Boolean(extension);
      });
      if (lost) {
        await p.waitForFunction(() => stage.dataset.renderer === 'canvas' && !view.space);
        await click('#albumPreview');
        await click('#orbitNext');
        assert.equal(await p.textContent('#orbitCount'), '2 / 12');
        await p.keyboard.press('Escape');
      }
    }
    if (debug) {
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await resize(1440, 900);
      await open('index.html');
      await p.fill('#recipient', '小雪');
      await p.fill('#sender', '和你一起堆雪人的人');
      await p.fill(
        '#wish',
        '下次下雪，我们还去堆那两个小家伙吧。\n\n这次我带胡萝卜，你记得带上那条蓝围巾。回来的路上，再买两杯热可可。\n\n圣诞快乐！',
      );
      await p.setInputFiles('#images', fixtures);
      await p.waitForSelector('#thumbs img');
      await click('#sort');
      for (const caption of [
        '你把围巾借给了小雪人，我把围巾分给了你。',
        '红杯子里有两颗棉花糖。还有一颗，已经被你偷吃了。',
        '我们在门口站了好久，舍不得错过一秒钟的极光。',
      ]) {
        await p.fill('#description', caption);
        await click('#nextPhoto');
      }
      await click('#photoDone');
      await click('#advanced');
      await p.fill('#openingText', '想和你重温那年冬天的三段回忆。');
      await click('#finish');
      await capture('editor-demo');
      const demo = 'release/示例礼物.html';
      await exportGift(demo);
      await resize(1280, 800);
      await open(demo);
      await capture('envelope');
      await click('#unseal');
      await p.waitForFunction(() => view.intro === 1);
      await capture('gift', 'docs');
      await resize(390, 844);
      await capture('mobile');
      await click('#memories');
      await p.waitForFunction(() => view.albumMode.blend === 1);
      await capture('album', 'docs');
      await click('.photo-charm:first-child');
      await capture('full');
      await click('#gallery .dismiss');
      await p.waitForFunction(() => !$('#gallery').open);
      await click('#reunite');
      await click('#again');
      await capture('welcome-mobile');
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log(
      `PASS (${renderer}): offline build, editor, sound, compression, 360° photo motion, orbit, draft, export, untrusted text, controls and motion. No network requests.`,
    );
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
