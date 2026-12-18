// Each slot is a turn of the light spiral and an offset from its front crossing.
// Never recompute these from the current camera angle: a print stays on its branch.
const printSlots = [
  [1, 0],
  [2, -1.14],
  [3, 1.07],
  [2, 2.38],
  [3, -2.6],
  [4, -0.68],
  [2, 0.44],
  [3, -0.66],
  [1, 2.05],
  [4, 1.12],
  [3, 2.95],
  [4, -2.29],
];
function treePrint(i, n, view, size, center) {
  const [turn, a] =
    n === 1
      ? [2, 0]
      : n === 2
        ? [
            [2, -0.62],
            [3, 0.75],
          ][i]
        : printSlots[i];
  const phase = turn * TAU + a - 0.42,
    theta = phase + view.angle;
  const h = 0.045 + ((phase - 1.25) * 0.943) / (TAU * 4.27) + 0.009 * Math.sin(phase * 1.5);
  const width = clamp(size * (n > 8 ? 0.112 : 0.142), 26, 104);
  const y = Math.min(0.935, h + (0.58 * width) / size + 0.012),
    r = 0.05 + 0.438 * y;
  const point = tilted(y, r * Math.cos(theta), view.pitch);
  const facing = Math.cos(theta),
    visible = ease(clamp((facing + 0.83) / 0.92, 0, 1));
  return {
    x: view.W / 2 + r * Math.sin(theta) * point.k * size,
    y: center + point.y * point.k * size,
    z: point.z,
    side: width * point.k,
    yaw: Math.sin(theta) * 0.69,
    roll: 0.082 * Math.sin(i * 4.23 + view.time * 0.97) + 0.065 * Math.sin(theta + i * 3),
    alpha: visible * (1 - view.shape) * clamp((view.intro - 0.7) * 4, 0, 1),
    light: 0.42 + 0.58 * clamp(facing + 0.36, 0, 1),
  };
}
function orbitLayout(w, h) {
  return {
    x: w / 2,
    y: h * 0.425,
    rx: Math.min(w * 0.407, h * 0.52),
    ry: Math.min(w * 0.195, h * (w / h < 0.66 ? 0.096 : 0.072)),
    width: Math.min(w * 0.55, h * 0.39, 440),
  };
}
function orbitPrint(i, n, view) {
  const { x, y, rx, ry, width } = orbitLayout(view.W, view.H);
  const a = (TAU * (i - view.albumMode.position)) / n;
  // Widen the nearest arc for large collections, leaving the far prints in depth.
  const theta =
    n === 2
      ? a - 0.52 * (1 - Math.cos(a))
      : 2 * Math.atan2(Math.sin(a / 2) * Math.max(1, n * 0.193), Math.cos(a / 2));
  const z = Math.cos(theta),
    s = Math.sin(theta),
    f = (1 + z) * 0.5;
  const side = width * (0.35 + 0.65 * f * f) * (1 - clamp(1 - view.W / view.H, 0, 0.6) * 0.5 * (1 - f ** 4));
  return {
    x: x + rx * s,
    y: y + ry * z,
    z: 0.78 * z,
    side,
    yaw: -s * 0.84,
    roll: -s * 0.067,
    alpha: 0.58 + 0.42 * f,
    light: 0.32 + 0.68 * f * f,
  };
}
class MemoryOrbit {
  constructor(view) {
    this.view = view;
    this.position = this.goal = this.progress = this.blend = 0;
    this.active = false;
    $('#memories').onclick = $('#albumPreview').onclick = () => this.toggle(true);
    $('#reunite').onclick = () => this.toggle(false);
    $('#orbitPrev').onclick = () => this.move(-1);
    $('#orbitNext').onclick = () => this.move(1);
  }
  get busy() {
    return this.progress !== Number(this.active) || this.goal !== this.position;
  }
  get index() {
    const n = this.view.charms.length;
    return ((this.goal % n) + n) % n;
  }
  toggle(on, instant = false) {
    const v = this.view;
    if (on && !v.charms.length) return;
    this.active = on;
    if (instant || reduced) this.progress = this.blend = Number(on);
    if (on) {
      this.position = this.goal = 0;
      v.magicMode = '';
      v.shape = 0;
      v.followup = false;
      v.intro = 1;
      stage.classList.remove('revealing');
      this.label();
    } else if (instant) this.position = this.goal = 0;
    v.pointers.clear();
    v.dirty = true;
    stage.classList.toggle('in-orbit', on);
    $('#orbit').hidden = $('#reunite').hidden = !on;
    if (!instant)
      (on ? $('#reunite') : v.present ? $('#memories') : $('#albumPreview')).focus({ preventScroll: true });
  }
  label() {
    const images = this.view.data.photos,
      n = images.length;
    $('#memory').textContent = images[this.index].caption;
    $('#orbitCount').textContent = `${this.index + 1} / ${n}`;
    $('#orbitPrev').hidden = $('#orbitNext').hidden = n === 1;
    $('#orbitHint').textContent = n === 1 ? '轻点照片放大' : '左右滑动切换 · 轻点照片放大';
  }
  move(delta) {
    if (!this.active || this.view.charms.length < 2) return;
    this.goal += delta;
    this.label();
    this.view.dirty = true;
  }
  select(i) {
    if (!this.active || this.index === i) {
      this.view.album(i);
      return;
    }
    const n = this.view.charms.length,
      d = i - this.index;
    this.move(d - Math.round(d / n) * n);
  }
  tick(dt) {
    this.progress = clamp(this.progress + (this.active ? 1 : -1) * (reduced ? 1 : dt * 1.17), 0, 1);
    this.blend = ease(this.progress);
    this.position = mix(this.position, this.goal, reduced ? 1 : 1 - Math.exp(-dt * 9.5));
    if (Math.abs(this.goal - this.position) < 0.001) this.position = this.goal;
  }
  layout(size, center) {
    const v = this.view,
      n = v.charms.length;
    return v.charms.map((el, i) => {
      const pose = treePrint(i, n, v, size, center);
      if (this.blend) {
        const target = orbitPrint(i, n, v);
        for (const key in pose) pose[key] = mix(pose[key], target[key], this.blend);
      }
      const { x, y, z, side, yaw, roll, alpha, light } = pose;
      const interactive =
        alpha > 0.33 && (this.active ? this.blend === 1 : this.blend === 0 && v.shape < 0.1);
      // Native keyboard/pointer targets overlay the depth-tested meshes. In the
      // Canvas path these same elements draw the framed photos themselves.
      el.style.width = side + 'px';
      el.style.height = side * 1.125 + 'px';
      el.style.transform = `translate(${x - side / 2}px,${y - side * 0.5625}px) perspective(${size * EYE}px) rotateZ(${roll}rad) rotateY(${yaw}rad)`;
      el.style.opacity = alpha;
      el.style.setProperty('--light', Math.sqrt(light));
      el.style.zIndex = String(Math.round(100 + z * 100));
      el.style.pointerEvents = interactive ? 'auto' : 'none';
      el.tabIndex = interactive ? 0 : -1;
      return pose;
    });
  }
  drawPaths(g) {
    if (!this.blend) return;
    const { W, H, tree, time } = this.view;
    const { x, y, rx, ry } = orbitLayout(W, H);
    g.save();
    g.translate(x, y);
    g.globalCompositeOperation = 'lighter';
    g.scale(1, ry / rx);
    gradient(g, 0, 0, rx * 1.25, tree.theme.core, 0.18 * this.blend);
    g.strokeStyle = tree.theme.light;
    for (const radius of [1, 1.05, 1.19]) {
      g.beginPath();
      g.arc(0, 0, rx * radius, 0, TAU);
      g.globalAlpha = (0.31 * this.blend) / radius;
      g.lineWidth = 0.92;
      g.stroke();
    }
    g.restore();
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const d of tree.groundDust) {
      const a = d.a + time * d.v,
        r = 0.96 + d.r * 0.38;
      drawSprite(
        g,
        tree.fx.spark,
        x + rx * r * Math.cos(a),
        y + ry * r * Math.sin(a) + d.y * rx,
        d.s * rx * 1.8,
        this.blend * (0.72 + 0.26 * Math.sin(4 * a)),
      );
    }
    g.restore();
  }
}

// FLIP between the live projected footprint and the uncropped image. Query
// both rectangles again on exit: the user may have rotated the phone or swiped.
function flyPrint(view, closing) {
  const image = $('#fullImage'),
    button = view.charms[view.photoIndex];
  if (reduced || !image.animate || !button) return;
  const start = button.getBoundingClientRect(),
    end = image.getBoundingClientRect();
  if (!end.width || !end.height) return;
  const dx = start.left + start.width / 2 - end.left - end.width / 2,
    dy = start.top + start.height / 2 - end.top - end.height / 2;
  const transform = `translate(${dx}px,${dy}px) scale(${start.width / end.width},${start.height / end.height})`;
  return image.animate(
    [
      { transform, opacity: 0.32 },
      { transform: 'none', opacity: 1 },
    ],
    {
      duration: closing ? 330 : 460,
      direction: closing ? 'reverse' : 'normal',
      easing: 'cubic-bezier(.22,.74,.27,1)',
      fill: 'both',
    },
  );
}
