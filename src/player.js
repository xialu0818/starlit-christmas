const giftData = JSON.parse($('#giftData').textContent);
const defaults = () => ({
  recipient: '亲爱的你',
  sender: '圣诞老人',
  wish: '愿你的每一个冬夜，都有星光与温暖相伴。',
  theme: 0,
  music: 'bells',
  volume: 54,
  audio: '',
  audioName: '',
  photos: [],
  speed: 28,
  snow: 45,
  opening: '有一份专属的圣诞礼物等你查收',
  date: '',
});
const valueOr = (text, fallback) => text.trim() || fallback;
const recipientOf = (data) => valueOr(data.recipient, '亲爱的你');
const wishOf = (data) => valueOr(data.wish, '圣诞快乐！');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#app').prepend($('#scene').content.cloneNode(true));
const stage = $('#stage');
fillIcons(document);
class View {
  constructor(data) {
    this.canvas = $('#sky');
    this.ctx = this.canvas.getContext('2d', { alpha: true });
    this.tree = themeTree(data.theme, generateTree(812));
    this.index = data.theme;
    this.sound = new Soundtrack((on) => {
      const button = $('#sound');
      button.classList.toggle('playing', on);
      button.innerHTML = icon(on ? 'playing' : 'note');
      describe(button, on ? '暂停音乐' : '播放音乐');
      if ($('#sample')) {
        $('#sample').innerHTML = icon(on ? 'pause' : 'play');
        describe($('#sample'), on ? '暂停音乐' : '试听音乐');
      }
    });
    this.time = 0;
    this.resetCamera();
    this.space = TreeSpace.create(this);
    this.albumMode = new MemoryOrbit(this);
    this.shape = 0;
    this.since = 0;
    this.intro = 1;
    this.magicMode = '';
    this.freeze = 0;
    this.last = 0;
    this.pointers = new Map();
    this.slow = 0;
    this.cost = 0;
    const r = randomFrom(3382);
    this.flakes = Array.from({ length: 590 }, (_, i) => ({
      x: r(),
      y: r(),
      s: 0.38 + r() ** 3 * 1.9,
      v: 0.017 + r() * 0.049,
      p: r() * TAU,
      near: i % 13 === 0,
    }));
    this.skyLight = sparkSprite('#cae2ff', true);
    this.bursts = Array.from({ length: 3 }, (_, k) => ({
      side: [-0.31, 0.3, -0.255][k],
      height: [0.355, 0.52, 0.644][k],
      delay: [0.97, 1.65, 2.34][k],
      rays: Array.from({ length: 92 }, () => {
        const a = r() * TAU,
          v = 0.25 + r() * 0.82;
        return { x: v * Math.cos(a), y: v * Math.sin(a), s: r() * 0.008 + 0.004 };
      }),
    }));
    this.haze = sprite(48, (g) => gradient(g, 0, 0, 1, '#d0e7ff'));
    this.stars = Array.from({ length: 105 }, (_, i) => ({
      x: r(),
      y: r() * 0.79,
      size: i % 6 ? 1 + r() * 4 : 4 + r() * 10,
      phase: r() * TAU,
    }));
    this.update(data);
    this.photos();
    this.listen();
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(stage);
    if (giftData) this.preview(true);
    requestAnimationFrame((t) => this.frame(t));
  }
  update(data) {
    this.data = data;
    const t = THEMES[data.theme];
    if (this.index !== data.theme) {
      this.index = data.theme;
      const stride = this.tree.stride;
      this.tree = themeTree(data.theme, this.tree.geometry);
      this.tree.stride = stride;
      this.space?.theme(this.tree);
    }
    const name = recipientOf(data),
      text = wishOf(data);
    for (const selector of ['#forName', '#letterName']) $(selector).textContent = name;
    $('#hello').textContent = 'To. ' + name;
    $('#openCopy').textContent = valueOr(data.opening, '一份给你的圣诞惊喜');
    $('#letterText').textContent = text;
    $('#signature').textContent = data.sender.trim() ? '—— ' + data.sender.trim() : '';
    $('#oneLine').textContent = text.split(/\r?\n/, 1)[0];
    $('#days').textContent = '';
    if (data.date) {
      const now = new Date(),
        delta =
          (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
            Date.parse(data.date + 'T00:00:00Z')) /
          86400000;
      if (Number.isFinite(delta))
        $('#days').textContent =
          delta >= 0
            ? `从 ${data.date} 开始，今天是第 ${delta + 1} 天。`
            : `距离 ${data.date} 还有 ${-delta} 天。`;
    }
    $('.winter').style.filter = `hue-rotate(${t.hue}deg)`;
    stage.style.setProperty('--gold', t.light);
    this.sound.configure(data);
    $('#sound').hidden = $('#withSound').hidden = data.music === 'off';
    this.dirty = true;
  }
  resetCamera() {
    this.angle = 0.42;
    this.pitch = -0.025;
    this.zoom = 1;
  }
  photos() {
    this.albumMode.toggle(false, true);
    if (this.charms && this.data.photos.length > this.charms.length) {
      this.angle = 0.42;
      this.freeze = performance.now() + 1800;
    }
    this.charms = this.data.photos.map((p, i) => {
      const el = document.createElement('button'),
        im = new Image();
      im.src = p.src;
      im.alt = '';
      im.draggable = false;
      el.className = 'photo-charm';
      el.append(im);
      describe(el, `查看照片 ${i + 1} ${p.caption}`);
      el.onclick = (e) => {
        if (e.detail && this.dragged) return;
        this.albumMode.select(i);
      };
      el.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') this.freeze = performance.now() + 1100;
      };
      return el;
    });
    $('#ornaments').replaceChildren(...this.charms);
    this.space?.photos(this, this.charms);
    $('#albumPreview').hidden = $('#memories').hidden = !this.charms.length;
    $('#tips').textContent = this.charms.length
      ? '左右旋转 · 上下调整视角 · 点击照片放大'
      : '左右旋转 · 上下调整视角 · 点击星星变换形态';
    this.dirty = true;
  }
  resize() {
    const w = (this.W = stage.clientWidth),
      h = (this.H = stage.clientHeight);
    const dpr = (this.scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3400000 / (w * h || 1))));
    const horizon = clamp((0.526 + Math.min((w / h) * 0.965, 0.539) * 0.5) / 0.815, 0.84, 1);
    $('.winter').style.height = horizon * 100 + '%';
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    if (w && h) this.space?.resize(w, h, dpr);
    this.dirty = true;
  }
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const frozen = $('dialog[open]') || document.hidden;
    if (
      !this.dirty &&
      (frozen ||
        (reduced && !this.albumMode.busy && !this.magicMode && this.intro === 1 && !this.pointers.size))
    ) {
      this.last = now;
      return;
    }
    if (!this.dirty && now - this.last < (this.tree.stride > 1 ? 31 : 23)) return;
    if (this.space && !this.waiting && !this.space.ready(this, now)) return;
    const dt = Math.min(0.15, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.dirty = false;
    if (!(this.W * this.H)) return;
    const start = performance.now();
    if (!reduced && !frozen) this.time += dt;
    if (!frozen) this.albumMode.tick(dt);
    if (
      this.intro === 1 &&
      !this.albumMode.active &&
      !this.albumMode.busy &&
      !this.pointers.size &&
      !this.magicMode &&
      !this.waiting &&
      !frozen &&
      now > this.freeze &&
      !reduced
    )
      this.angle += dt * this.data.speed * 0.0056;
    if (!frozen && this.intro < 1) this.intro = Math.min(1, this.intro + dt / 2.9);
    if (!frozen && this.magicMode) {
      this.since += dt;
      const t = this.since;
      this.shape = reduced ? (t < 2.4 ? 1 : 0) : ease(clamp(Math.min(t / 1.3, (5.5 - t) / 1.35), 0, 1));
      if (this.shape === 0) {
        this.magicMode = '';
        if (this.followup) {
          this.followup = false;
          this.magic('name');
        }
      }
    }
    this.draw();
    if (this.waiting || frozen || this.intro < 1) return;
    this.cost += performance.now() - start;
    if (++this.slow === 42) {
      if (this.cost / 42 > 30 && this.tree.stride < 4) this.tree.stride *= 2;
      this.cost = 0;
      this.slow = 0;
    }
  }
  // Keep the small starbursts outside the focal area so the name remains legible.
  fireworks(g, w, h) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const length = Math.min(w * 0.168, h * 0.21);
    for (const burst of this.bursts) {
      const f = (this.since - burst.delay) / 1.93;
      if (f < 0 || f > 1) continue;
      const spread = 1 - (1 - f) ** 3,
        x = w * (0.5 + burst.side),
        y = h * burst.height;
      const alpha = (1 - f) ** 1.5;
      for (const p of burst.rays) {
        const dx = p.x * length,
          dy = p.y * length;
        const px = x + dx * spread,
          py = y + dy * spread + length * f * f * 0.46;
        g.lineWidth = 0.86;
        g.globalAlpha = alpha * 0.73;
        g.strokeStyle = this.tree.theme.glow;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px - dx * alpha * 0.12, py - dy * alpha * 0.12 - length * f * 0.04);
        g.stroke();
        drawSprite(g, this.tree.fx.spark, px, py, length * p.s * 4, alpha);
      }
    }
    g.restore();
  }
  draw() {
    const { W: w, H: h, ctx: g, time: t } = this,
      k = this.scale;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (const d of this.stars)
      if (d.y > 0.215 || d.x < 0.27 || d.x > 0.73)
        drawSprite(
          g,
          this.skyLight,
          d.x * w,
          d.y * h,
          d.size * clamp(Math.min(w, h) / 750, 0.48, 1.2),
          0.54 + 0.38 * Math.sin(t * 1.5 + d.phase),
        );
    const starTime = (t + 1) % 10;
    if (starTime < 1.6) {
      const x = w * (0.96 - starTime * 0.3),
        y = h * (0.07 + starTime * 0.18);
      const line = g.createLinearGradient(x, y, x + w * 0.14, y - h * 0.084);
      line.addColorStop(0, '#fff3dc');
      line.addColorStop(1, '#eaefff00');
      g.strokeStyle = line;
      g.lineWidth = 1;
      g.globalAlpha = 0.74 * Math.sin((starTime / 1.6) * Math.PI);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w * 0.14, y - h * 0.084);
      g.stroke();
      drawSprite(g, this.skyLight, x, y, 7, g.globalAlpha);
    }
    g.globalCompositeOperation = 'source-over';
    if (!this.waiting) {
      const compact = this.present && h < 720;
      const base = Math.min(w * 0.965, h * (compact ? 0.49 : 0.539));
      const size = base * (1 + (this.zoom - 1) * (1 - this.shape));
      const top = h * (compact ? 0.507 : 0.526) - size * 0.5;
      const center = top + size * 0.5,
        spread = this.albumMode.blend;
      const poses = this.albumMode.layout(size, center);
      this.albumMode.drawPaths(g);
      const apex = tilted(0, 0, this.pitch),
        starY = center + apex.y * apex.k * size;
      if (this.space) {
        const k = (1 - this.shape) * (1 - spread) * ease(clamp((this.intro - 0.7) / 0.3, 0, 1));
        g.save();
        g.translate(w / 2, starY);
        g.scale(size, size);
        topStar(g, this.tree.fx, this.tree.theme, t, k);
        g.restore();
        if (k > 0.01) {
          g.save();
          g.translate(w / 2, center + size * 0.49);
          g.scale(size * k, size * k);
          ground(g, this.tree, t);
          g.restore();
          g.save();
          g.translate(w / 2, center + size * 0.14);
          g.scale(size * 0.69, size);
          gradient(g, 0, 0, 0.55, this.tree.theme.core, 0.35 * k);
          g.restore();
        }
        this.space.draw(this, size, center, poses);
      } else if (spread < 1) {
        g.save();
        g.translate(w / 2, top);
        g.scale(size, size);
        renderTree(g, this.tree, t, this.angle, this.shape, this.intro, false, this.pitch, spread);
        g.restore();
      }
      if (this.magicMode === 'name' && !reduced) this.fireworks(g, w, h);
      $('#wonder').style.top = starY + 'px';
    }
    g.fillStyle = '#ebf5ff';
    const n = Math.min(this.flakes.length, this.data.snow * 0.0000075 * w * h + this.data.snow * 0.95);
    for (let i = 0; i < n; i++) {
      const f = this.flakes[i],
        x = ((f.x * w + t * f.v * 34 + 16 * Math.sin(t * 0.6 + f.p) + w) % (w + 30)) - 15,
        y = ((f.y + t * f.v) % 1.07) * h - 8;
      const a = 0.52 + 0.32 * Math.sin(f.p + t * 0.83);
      if (f.near) drawSprite(g, this.haze, x, y, f.s * 3.95, a * 0.8);
      else {
        g.globalAlpha = a;
        g.beginPath();
        g.arc(x, y, f.s * 0.84, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  magic(mode) {
    if (this.waiting || this.albumMode.active) return;
    this.since = 0;
    this.magicMode = mode || this.nextMode || 'heart';
    this.nextMode = this.magicMode === 'heart' ? 'name' : 'heart';
    setTarget(this.tree, this.magicMode, recipientOf(this.data));
    this.space?.target(this.tree.geometry);
    this.shape = 0;
    this.dirty = true;
  }
  preview(enter) {
    this.present = enter;
    this.sound.stop();
    this.waiting = enter;
    this.pointers.clear();
    this.magicMode = '';
    this.followup = false;
    this.nextMode = 'heart';
    this.albumMode.toggle(false, true);
    this.resetCamera();
    this.intro = 1;
    this.shape = 0;
    this.dirty = true;
    if ($('#editor')) $('#editor').hidden = enter;
    $('#opening').hidden = $('.actions').hidden = !enter;
    $('#brand').hidden = $('.gesture').hidden = enter;
    $('#again').hidden = !giftData;
    $('#back').hidden = !enter || !!giftData;
    stage.classList.toggle('present', enter);
    stage.classList.toggle('waiting', enter);
    stage.classList.remove('revealing');
    if (enter) $('#unseal').focus({ preventScroll: true });
    else $('#preview')?.focus({ preventScroll: true });
    this.resize();
  }
  open() {
    this.waiting = false;
    this.intro = reduced ? 1 : 0;
    $('#opening').hidden = true;
    stage.classList.remove('waiting');
    stage.classList.add('revealing');
    this.dirty = true;
    if (this.data.music !== 'off') this.sound.toggle();
  }
  album(index) {
    const photos = this.data.photos,
      dialog = $('#gallery'),
      image = $('#fullImage');
    if (!photos.length || this.closing) return;
    const first = !dialog.open;
    this.photoIndex = (index + photos.length) % photos.length;
    const p = photos[this.photoIndex];
    this.flight?.cancel();
    image.src = p.src;
    image.alt = p.caption || `回忆照片 ${this.photoIndex + 1}`;
    $('#caption').textContent = p.caption;
    $('#count').textContent = `${this.photoIndex + 1} / ${photos.length}`;
    $$('.album button').forEach((b) => (b.hidden = photos.length < 2));
    if (this.albumMode.active) {
      this.albumMode.position = this.albumMode.goal = this.photoIndex;
      this.albumMode.label();
      this.dirty = true;
    }
    showDialog(dialog);
    if (!reduced && image.animate) {
      const requested = this.photoIndex;
      image.style.visibility = 'hidden';
      const ready = () => {
        if (this.photoIndex !== requested || this.closing || !dialog.open) return;
        image.style.visibility = '';
        this.flight = first
          ? flyPrint(this, false)
          : image.animate([{ opacity: 0.38 }, { opacity: 1 }], { duration: 220 });
      };
      if (image.complete) ready();
      else image.decode().then(ready, ready);
    }
  }
  async closePhoto() {
    if (this.closing) return;
    this.closing = true;
    const d = $('#gallery');
    this.flight?.cancel();
    d.classList.add('closing');
    const flight = flyPrint(this, true);
    if (flight) await flight.finished.catch(() => {});
    d.close();
    flight?.cancel();
    d.classList.remove('closing');
    $('#fullImage').style.visibility = '';
    this.closing = false;
    this.freeze = performance.now() + 420;
    this.dirty = true;
  }
  async expand() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (stage.classList.contains('focus')) {
      this.focus(false);
      return;
    }
    if (stage.requestFullscreen)
      try {
        await stage.requestFullscreen();
        return;
      } catch {}
    if (this.present) {
      toast('当前浏览器不支持全屏，可旋转设备欣赏。');
      return;
    }
    this.focus(true);
  }
  focus(active) {
    stage.classList.toggle('focus', active);
    $('#expand').innerHTML = icon(active ? 'shrink' : 'full');
    describe($('#expand'), active ? '退出全屏' : '全屏欣赏');
    if ($('#editor')) $('#editor').inert = active;
  }
  listen() {
    $('#sound').onclick = () => this.sound.toggle();
    $('#expand').onclick = () => this.expand();
    document.addEventListener('fullscreenchange', () => this.focus(!!document.fullscreenElement));
    $('#unseal').onclick = () => this.open();
    $('#again').onclick = () => this.preview(true);
    $('#back').onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      this.focus(false);
      this.preview(false);
    };
    $('#wonder').onclick = $('#magic').onclick = () => {
      this.followup = false;
      this.magic();
    };
    $('#read').onclick = $('#dedication').onclick = () => showDialog($('#letter'));
    $('#finale').onclick = () => {
      $('#letter').close();
      this.followup = true;
      this.magic('heart');
    };
    for (const d of $$('dialog')) {
      const close = () => (d.id === 'gallery' ? this.closePhoto() : d.close());
      if (d.id === 'gallery')
        d.oncancel = (e) => {
          e.preventDefault();
          close();
        };
      $('.dismiss', d)?.addEventListener('click', close);
      d.addEventListener('click', (e) => {
        if (e.target === d || e.target.classList.contains('album')) close();
      });
    }
    $('.album .prev').onclick = () => this.album(this.photoIndex - 1);
    $('.album .next').onclick = () => this.album(this.photoIndex + 1);
    let swipe = null;
    $('#fullImage').onpointerdown = (e) => {
      swipe = e.clientX;
      e.target.setPointerCapture(e.pointerId);
    };
    $('#fullImage').onpointercancel = () => {
      swipe = null;
    };
    $('#fullImage').onpointerup = (e) => {
      if (swipe != null && Math.abs(e.clientX - swipe) > 34)
        this.album(this.photoIndex + (e.clientX < swipe ? 1 : -1));
      swipe = null;
    };
    document.addEventListener('keydown', (e) => {
      if ($('#gallery').open) {
        if (e.key === 'ArrowLeft') this.album(this.photoIndex - 1);
        if (e.key === 'ArrowRight') this.album(this.photoIndex + 1);
        return;
      }
      if ($('dialog[open]')) return;
      if (this.albumMode.active && !e.target.matches('textarea,input,select')) {
        if (e.key === 'Escape') this.albumMode.toggle(false);
        if (e.key === 'ArrowLeft') this.albumMode.move(-1);
        if (e.key === 'ArrowRight') this.albumMode.move(1);
        return;
      }
      if (e.key === 'Escape') {
        if (stage.classList.contains('focus')) this.focus(false);
        else if (this.present && !giftData) this.preview(false);
      }
      if (e.target.matches('textarea,input,select')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        this.angle += e.key === 'ArrowRight' ? 0.22 : -0.22;
        this.dirty = true;
      }
    });
    const cv = this.canvas,
      points = this.pointers;
    const gap = () => {
      const [a, b] = points.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const hit = (e) => e.target === cv || e.target.closest('.photo-charm');
    stage.onpointerdown = (e) => {
      if (!hit(e) || e.button !== 0 || this.waiting) return;
      e.target.setPointerCapture(e.pointerId);
      if (!points.size) {
        this.startX = e.clientX;
        this.startY = e.clientY;
        this.dragged = false;
      } else this.dragged = true;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    stage.onpointermove = (e) => {
      const prev = points.get(e.pointerId);
      if (!prev) return;
      const before = points.size === 2 ? gap() : 0;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (Math.hypot(e.clientX - this.startX, e.clientY - this.startY) > 6) this.dragged = true;
      if (this.albumMode.active) return;
      if (points.size === 1) {
        this.angle += ((e.clientX - prev.x) * 5) / Math.min(this.W, this.H);
        this.pitch = clamp(this.pitch + ((e.clientY - prev.y) * 1.35) / this.H, -0.39, 0.35);
      }
      if (before > 0) this.zoom = clamp((this.zoom * gap()) / before, 0.69, 1.52);
      this.dirty = true;
    };
    stage.onpointerup = (e) => {
      if (!points.has(e.pointerId)) return;
      if (this.albumMode.active && points.size === 1 && Math.abs(e.clientX - this.startX) > 30) {
        this.dragged = true;
        this.albumMode.move(e.clientX < this.startX ? 1 : -1);
      }
      points.delete(e.pointerId);
      this.freeze = performance.now() + 1550;
    };
    stage.onlostpointercapture = stage.onpointercancel = (e) => points.delete(e.pointerId);
    cv.ondblclick = () => {
      if (!this.albumMode.active) {
        this.resetCamera();
        this.dirty = true;
      }
    };
    stage.onwheel = (e) => {
      if (e.ctrlKey || !hit(e) || this.albumMode.active) return;
      e.preventDefault();
      this.zoom = clamp(this.zoom - e.deltaY * 0.0007, 0.69, 1.52);
      this.dirty = true;
    };
    window.addEventListener('pagehide', () => this.sound.stop());
  }
}
const view = new View(giftData || defaults());
if (giftData) document.title = '送给' + recipientOf(giftData) + '的圣诞树';
