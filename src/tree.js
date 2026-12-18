// All geometry is in tree-height units, projected with a shallow, tilted camera.
const THEMES = [
  {
    name: '鎏金圣夜',
    hue: 0,
    light: '#ffe7ad',
    glow: '#ffad42',
    core: '#c57526',
    shade: '#6f3410',
    gem: '#c22925',
    fog: '#ffd487',
    tint: '#14132a',
  },
  {
    name: '冰蓝极光',
    hue: -12,
    light: '#e6fbff',
    glow: '#74cfff',
    core: '#499de0',
    shade: '#183f93',
    gem: '#3169df',
    fog: '#9ce4ff',
    tint: '#034571',
  },
  {
    name: '绯粉初雪',
    hue: 62,
    light: '#ffeaf3',
    glow: '#ffa1c2',
    core: '#df699d',
    shade: '#9c2556',
    gem: '#e23a70',
    fog: '#ffa5cb',
    tint: '#713054',
  },
  {
    name: '翡翠星森',
    hue: -56,
    light: '#ffedbc',
    glow: '#87ebbc',
    core: '#288f75',
    shade: '#0e533e',
    gem: '#d92524',
    fog: '#76ecbb',
    tint: '#054032',
  },
];
const TAU = Math.PI * 2;
function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function makeCanvas(w, h = w) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}
function gradient(ctx, x, y, r, color, amount = 1) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(0.32, color + '75');
  grad.addColorStop(1, color + '00');
  ctx.globalAlpha = amount;
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function sprite(size, draw) {
  const el = makeCanvas(size);
  const g = el.getContext('2d');
  g.translate(size / 2, size / 2);
  g.scale(size / 2, size / 2);
  draw(g);
  return el;
}
function drawSprite(g, im, x, y, r, a) {
  if (r <= 0 || a <= 0) return;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(im, x - r, y - r, r * 2, r * 2);
}
function sparkSprite(color, rays = false) {
  return sprite(rays ? 128 : 48, (g) => {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [p, c] of [
      [0, '#ffffff'],
      [0.068, '#fffff9'],
      [0.12, color],
      [0.21, color + '90'],
      [0.4, color + '39'],
      [0.7, color + '11'],
      [1, color + '00'],
    ])
      glow.addColorStop(p, c);
    g.fillStyle = glow;
    g.fillRect(-1, -1, 2, 2);
    if (rays)
      for (let k = 0; k < 8; k++) {
        g.rotate(Math.PI / 4);
        g.fillStyle = k % 2 ? '#fffdefed' : '#fffce591';
        g.beginPath();
        g.moveTo(-0.04, 0);
        g.quadraticCurveTo(-0.012, 0.12, 0, k % 2 ? 1 : 0.41);
        g.quadraticCurveTo(0.012, 0.12, 0.04, 0);
        g.fill();
      }
  });
}
function starSprite(theme, small = false, pitch = -0.025, spread = 0) {
  return sprite(small ? 64 : 240, (g) => {
    const vertices = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 0.42 : 0.95;
      return [r * Math.sin((TAU * i) / 10), -r * Math.cos((TAU * i) / 10)];
    });
    for (let i = 0; i < 10; i++) {
      const [x, y] = vertices[i],
        [x2, y2] = vertices[(i + 1) % 10];
      const grad = g.createLinearGradient(0, 0, x + x2, y + y2);
      grad.addColorStop(0, i % 2 ? theme.glow : '#fffbe5');
      grad.addColorStop(0.58, i % 2 ? theme.light : theme.glow);
      grad.addColorStop(1, '#fffddf');
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(x, y);
      g.lineTo(x2, y2);
      g.closePath();
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = theme.light;
      g.lineWidth = 0.012;
      g.stroke();
    }
    g.strokeStyle = '#fff9d1';
    g.lineWidth = 0.022;
    g.beginPath();
    vertices.forEach((p) => g.lineTo(...p));
    g.closePath();
    g.stroke();
  });
}
function ballSprite(color, light) {
  return sprite(96, (g) => {
    g.fillStyle = '#cda260';
    g.fillRect(-0.18, -0.96, 0.36, 0.25);
    const jewel = g.createRadialGradient(-0.31, -0.39, 0.02, 0, 0.03, 0.88);
    for (const [p, c] of [
      [0, '#fffef3'],
      [0.1, light],
      [0.27, color],
      [0.56, color],
      [0.89, '#210e14'],
      [1, color],
    ])
      jewel.addColorStop(p, c);
    g.fillStyle = jewel;
    g.beginPath();
    g.arc(0, 0.05, 0.85, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(0.03, 0.08, 0.75, 0.16, 1.4);
    g.strokeStyle = light + 'b8';
    g.lineWidth = 0.046;
    g.stroke();
    g.fillStyle = '#fffce2';
    g.beginPath();
    g.ellipse(0.39, -0.35, 0.073, 0.044, 0.4, 0, TAU);
    g.fill();
  });
}
function treeAssets(t) {
  return {
    colors: [t.shade, t.core, t.glow, t.light, '#ffffec'],
    beads: [
      ballSprite(t.gem, '#ffeab6'),
      ballSprite('#eda432', '#fff9c0'),
      ballSprite(t.core, t.light),
      starSprite(t, true),
    ],
    spark: sparkSprite(t.light),
    fire: sparkSprite(t.glow),
    flare: sparkSprite(t.light, true),
    star: starSprite(t),
  };
}
function generateTree(seed) {
  const rand = randomFrom(seed),
    foliage = [],
    bulbs = [],
    bands = [],
    decor = [];
  function point(y, r, a, s, c, kind = 0) {
    return { x: r * Math.sin(a), z: r * Math.cos(a), y, s, c, kind, phase: rand() * TAU, dx: 0, dy: 0 };
  }
  // Tiered boughs with separate drooping twigs, rather than an evenly filled cone.
  for (let layer = 0; layer < 14; layer++) {
    const end = 0.087 + layer * 0.069,
      n = 8 + Math.floor(17 * end),
      theta = rand() * TAU;
    for (let j = 0; j < n; j++) {
      const a = theta + (TAU * (j + rand() * 0.4)) / n,
        reach = (0.031 + end * 0.405) * (0.8 + rand() * 0.22),
        rise = 0.073 + end * 0.086;
      const curl = (rand() - 0.4) * 0.43,
        tip = end + rand() * 0.032;
      const count = 30 + end * 70;
      for (let k = 0; k < count; k++) {
        const u = Math.pow(rand(), 0.71),
          fuzz = (1 - u) * 0.6 + 0.4,
          twig = rand() - 0.5;
        const phi = a + u * curl + twig * fuzz * 0.43 + (rand() - 0.5) * 0.105;
        const r = (u * 0.86 + 0.19) * reach + (rand() - 0.5) * 0.038 * fuzz;
        const y =
          tip -
          rise * Math.pow(1 - u, 1.7) -
          0.016 * Math.pow(u, 6) +
          Math.abs(twig) * 0.044 +
          (rand() - 0.5) * 0.041 * fuzz;
        if (y < 0.016) continue;
        const c = clamp(Math.floor(rand() * 3.55 + u * 1.25 - 0.72), 0, 4);
        foliage.push(point(y, r, phi, 0.00068 + rand() ** 2 * 0.00215, c));
        if (k % 16 === 0)
          bulbs.push(
            point(y, r, phi, 0.005 + rand() ** 2 * 0.019, rand() > 0.52 ? 1 : 0, rand() < 0.058 ? 2 : 1),
          );
      }
    }
  }
  // Soft floating motes beyond the silhouette.
  for (let i = 0; i < 1300; i++) {
    const y = rand() * 0.99 + 0.035,
      r = 0.025 + y * 0.39 + rand() ** 3 * 0.135;
    foliage.push(point(y, r, rand() * TAU, 0.00065 + rand() * 0.0017, rand() > 0.48 ? 3 : 2));
  }
  // Fine, slightly uneven filaments form the light ribbon; depth is sorted with the tree.
  for (let j = 0; j < 4; j++) {
    const strand = [];
    for (let i = 0; i <= 520; i++) {
      const u = i / 520,
        a = u * TAU * 4.27 + 1.25,
        y = 0.045 + u * 0.943 + 0.009 * Math.sin(a * 1.5) + j * 0.004;
      const r = 0.022 + y * 0.461 + 0.008 * Math.cos(a * 2.5 + j * 0.6);
      strand.push(point(y, r, a + j * 0.012, 0.0014, 4, 3));
      for (let n = 0; n < (j === 0 ? 3 : 1); n++) {
        const w = (rand() - 0.5) * (0.012 + rand() ** 4 * 0.073);
        const d = point(
          y + w,
          r + (rand() - 0.5) * 0.028,
          a + j * 0.01,
          0.00052 + rand() * 0.00183,
          rand() > 0.45 ? 4 : 2,
        );
        if (n === 2 && i % 3 === 0) bulbs.push({ ...d, kind: 1, c: 0, s: 0.01 + rand() * 0.009 });
        else foliage.push(d);
      }
    }
    bands.push(strand);
  }
  for (let row = 0; row < 8; row++) {
    const y = 0.18 + 0.105 * row,
      n = 4 + row * 2,
      offset = rand() * TAU;
    for (let j = 0; j < n; j++) {
      const yy = y + (rand() - 0.5) * 0.062;
      decor.push(
        point(
          yy,
          0.02 + yy * 0.377,
          offset + (TAU * (j + rand() * 0.29)) / n,
          (0.011 + 0.01 * yy) * (0.74 + rand() * 0.64),
          [0, 1, 2, 3, 1, 0, 3][(row * 2 + j) % 7],
          4,
        ),
      );
    }
  }
  return { foliage, bulbs, decor, bands };
}
function ground(g, tree, seconds) {
  const { theme: t, fx, groundDust } = tree;
  g.save();
  g.scale(1, 0.154);
  g.globalCompositeOperation = 'lighter';
  gradient(g, 0, 0, 0.68, t.glow, 0.27);
  gradient(g, 0, -0.1, 0.4, t.light, 0.26);
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse(0, 0, 0.47 + 0.025 * i, 0.37 + 0.05 * i, 0, 0, TAU);
    g.globalAlpha = 0.34 - i * 0.094;
    g.lineWidth = 0.002;
    g.strokeStyle = t.light;
    g.stroke();
  }
  g.restore();
  g.globalCompositeOperation = 'lighter';
  for (const d of groundDust) {
    const a = d.a + seconds * d.v;
    drawSprite(
      g,
      fx.spark,
      Math.cos(a) * d.r,
      Math.sin(a) * d.r * 0.127 + d.y,
      d.s,
      0.68 + 0.3 * Math.cos(a * 7),
    );
  }
  g.globalCompositeOperation = 'source-over';
}
function topStar(g, fx, t, time, k) {
  if (k <= 0.01) return;
  g.save();
  g.scale(k, k);
  g.globalCompositeOperation = 'lighter';
  const glow = 1 + 0.1 * Math.sin(time * 2.2);
  gradient(g, 0, 0, 0.18 * glow, t.glow, 0.25);
  gradient(g, 0, 0, 0.092, t.glow, 0.52);
  g.strokeStyle = t.light;
  for (let i = 0; i < 32; i++) {
    g.rotate(TAU / 32);
    g.beginPath();
    g.moveTo(0, 0.02);
    g.lineTo(0, i % 8 === 0 ? 0.1 : i % 2 ? 0.06 : 0.081);
    g.globalAlpha = i % 8 === 0 ? 0.52 : 0.22;
    g.lineWidth = 0.0007;
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  drawSprite(g, fx.star, 0, 0, 0.062, 1);
  g.globalCompositeOperation = 'lighter';
  drawSprite(g, fx.flare, 0, -0.002, 0.077 * glow, 0.93);
  g.restore();
}
function makeLand(seed) {
  const r = randomFrom(seed);
  return Array.from({ length: 760 }, () => ({
    a: r() * TAU,
    r: 0.14 + r() * 0.35 + r() ** 6 * 0.25,
    v: 0.03 + r() * 0.087,
    y: (r() - 0.5) * 0.05,
    s: 0.002 + r() ** 3 * 0.011,
  }));
}
function projectPoint(p, s, c, pitch) {
  const point = tilted(p.y, p.z * c - p.x * s, pitch);
  p.px = (p.x * c + p.z * s) * point.k;
  p.py = 0.5 + point.y * point.k;
  p.pz = point.z;
}
const ease = (t) => t * t * (3 - 2 * t);
function renderTree(g, tree, time, angle, shape = 0, opening = 1, small = false, pitch = -0.025, spread = 0) {
  const { geometry, theme, fx, bins } = tree;
  const s = Math.sin(angle),
    c = Math.cos(angle),
    fade = 1 - shape,
    normal = opening === 1 && shape === 0 && !spread;
  if (normal) {
    g.save();
    g.translate(0, 0.985);
    ground(g, tree, time);
    g.restore();
    g.save();
    g.scale(0.69, 1);
    gradient(g, 0, 0.67, 0.55, theme.core, 0.36);
    g.restore();
  }
  for (const bin of bins) bin.length = 0;
  const step = small ? 4 : tree.stride;
  function add(p) {
    projectPoint(p, s, c, pitch);
    if (!normal) {
      if (opening < 1) {
        const k = 1 - ease(clamp(opening * 1.56 - (1 - p.y) * 0.47, 0, 1));
        const a = p.phase + k * 4.7,
          r = k * (0.42 + p.s * 59);
        p.px += Math.cos(a) * r;
        p.py += k * (0.9 - p.y) + Math.sin(a) * r * 0.69;
      }
      if (spread) {
        const theta = p.phase + spread * 2.2 + time * 0.025,
          r = 0.42 + ((p.s * 718) % 1) * 1.12;
        p.px = mix(p.px, Math.cos(theta) * 1.68 * r, spread);
        p.py = mix(p.py, 0.5 - Math.sin(theta) * r, spread);
      }
      if (shape > 0) {
        const wave = Math.sin(shape * Math.PI) * 0.21;
        p.px = p.px * fade + shape * p.dx + wave * Math.sin(p.phase + shape * 5);
        p.py = p.py * fade + shape * p.dy + wave * Math.cos(p.phase + shape * 5);
      }
    }
    bins[clamp(Math.floor((p.pz + 0.59) * 16), 0, 18)].push(p);
  }
  for (let i = 0; i < geometry.foliage.length; i += step) add(geometry.foliage[i]);
  for (const p of geometry.bulbs) add(p);
  if (fade > 0.01 && opening > 0.66) {
    for (const b of geometry.bands) {
      projectPoint(b[0], s, c, pitch);
      for (let i = 1; i < b.length; i++) {
        b[i].prev = b[i - 1];
        add(b[i]);
      }
    }
    for (const p of geometry.decor) add(p);
  }
  const bright = step > 1 ? Math.pow(step, 0.34) : 1,
    show = clamp((opening - 0.66) * 3, 0, 1) * fade * (1 - spread);
  for (let id = 0; id < bins.length; id++) {
    const bin = bins[id];
    const depth = clamp(0.62 + (id - 9) * 0.073, 0.17, 1);
    g.globalCompositeOperation = 'source-over';
    const alpha = normal ? depth * 0.86 : Math.min(1, opening * 2) * (0.7 - shape * 0.26);
    g.globalAlpha = alpha * (1 - 0.95 * spread);
    for (const p of bin) {
      if (p.kind) continue;
      const r = p.s * bright * (1 + p.pz * 0.48) * (1.18 - shape * 0.43);
      g.fillStyle = fx.colors[p.c];
      g.fillRect(p.px - r, p.py - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'lighter';
    if (show > 0.001) {
      g.beginPath();
      for (const p of bin)
        if (p.kind === 3) {
          g.moveTo(p.prev.px, p.prev.py);
          g.lineTo(p.px, p.py);
        }
      g.lineWidth = 0.008;
      g.strokeStyle = theme.glow;
      g.globalAlpha = depth * show * 0.23;
      g.stroke();
      g.lineWidth = 0.00122;
      g.strokeStyle = theme.light;
      g.globalAlpha = depth * show * 0.81;
      g.stroke();
    }
    for (const p of bin)
      if (p.kind === 1 || p.kind === 2) {
        const f = 0.78 + 0.22 * Math.sin(p.phase + time * 2.3);
        const r = p.s * (small ? 1.36 : 1) * (1 - 0.34 * shape) * (1 + p.pz * 0.34) * f;
        drawSprite(
          g,
          p.kind === 2 ? fx.flare : p.c ? fx.spark : fx.fire,
          p.px,
          p.py,
          p.kind === 2 ? r * 2.35 : r,
          (normal ? depth : 0.72 * opening) * (p.kind === 2 ? 1.85 : 1.4) * (1 - 0.95 * spread),
        );
      }
    g.globalCompositeOperation = 'source-over';
    if (show > 0.001)
      for (const p of bin)
        if (p.kind === 4 && p.pz > -0.04) {
          const r = p.s * (0.9 + p.pz * 0.65) * (small ? 1.27 : 1);
          drawSprite(g, fx.beads[p.c], p.px, p.py, r * show, clamp(0.78 + p.pz, 0, 1));
        }
  }
  g.globalAlpha = 1;
  const apex = tilted(0, 0, pitch);
  g.save();
  g.translate(0, 0.5 + apex.y * apex.k);
  topStar(g, fx, theme, time, ease(clamp((opening - 0.7) / 0.3, 0, 1)) * fade * (1 - spread));
  g.restore();
}
function themeTree(id, geometry) {
  return {
    geometry,
    theme: THEMES[id],
    fx: treeAssets(THEMES[id]),
    groundDust: makeLand(23),
    bins: Array.from({ length: 19 }, () => []),
    stride: 1,
  };
}
function thumbnail(canvas, id, geometry) {
  canvas.width = 256;
  canvas.height = 176;
  const g = canvas.getContext('2d'),
    tree = themeTree(id, geometry),
    t = tree.theme,
    rand = randomFrom(512);
  g.fillStyle = '#030a22';
  g.fillRect(0, 0, 256, 176);
  gradient(g, 128, 105, 170, t.tint, 1);
  gradient(g, 134, 115, 145, t.glow, 0.32);
  for (let i = 0; i < 135; i++)
    drawSprite(g, i % 7 ? tree.fx.spark : tree.fx.flare, rand() * 256, rand() * 176, 1 + rand() * 9, rand());
  g.translate(128, 28);
  g.scale(136, 136);
  renderTree(g, tree, 1.5, 0.55, 0, 1, true);
}
// Turn any name into a point target. Downsampling also bounds the memory used by long names.
function textPoints(name) {
  const canvas = makeCanvas(600, 480),
    g = canvas.getContext('2d', { willReadFrequently: true });
  const chars = Array.from(name),
    size = Math.ceil(chars.length / Math.ceil(chars.length / 7)),
    lines = [];
  while (chars.length) lines.push(chars.splice(0, size).join(''));
  g.font = 'bold 136px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'white';
  const scale = Math.min(
    1.3,
    545 / Math.max(1, ...lines.map((line) => g.measureText(line).width)),
    410 / (lines.length * 150),
  );
  g.translate(300, 240);
  g.scale(scale, scale);
  lines.forEach((line, i) => g.fillText(line, 0, (i - (lines.length - 1) / 2) * 157));
  const pixels = g.getImageData(0, 0, 600, 480).data,
    targets = [];
  for (let i = 3; i < pixels.length; i += 4)
    if (pixels[i] > 110) {
      const n = (i - 3) / 4;
      targets.push([((n % 600) - 300) / 510, (Math.floor(n / 600) - 240) / 510 + 0.47]);
    }
  return targets;
}
function setTarget(tree, mode, name) {
  const values = mode === 'name' ? textPoints(name) : null,
    r = randomFrom(1141);
  for (const group of [tree.geometry.foliage, tree.geometry.bulbs])
    for (const p of group) {
      if (values?.length) {
        [p.dx, p.dy] = values[Math.floor(r() * values.length)];
        continue;
      }
      const a = r() * TAU,
        k = r() < 0.2 ? 0.45 + 0.55 * r() : 0.98 - r() ** 3 * 0.27;
      p.dx = k * Math.sin(a) ** 3 * 0.48 + (r() - 0.5) * 0.016;
      p.dy =
        0.43 -
        k * 0.03 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) +
        (r() - 0.5) * 0.016;
    }
}
