// Tree units: one unit from crown to ground. Camera space is +Y up, +Z toward us.
// Keep this projection identical in WebGL, Canvas and the accessible HTML hit targets.
const EYE = 3.6;
const mix = (a, b, t) => a + (b - a) * t;
function tilted(y, z, pitch) {
  const s = Math.sin(pitch),
    c = Math.cos(pitch);
  const depth = (0.5 - y) * s + z * c;
  return { y: (y - 0.5) * c + z * s, z: depth, k: EYE / (EYE - depth) };
}

// The cloud, lights and helix share one rotating model matrix. Morph targets live
// in eye space so a name always reads normally, even from the back of the tree.
const dustVertex = `
  attribute vec4 details;
  attribute vec2 target;
  uniform float clock, opening, morph, spread, pixels, eye, density;
  uniform vec3 palette[5];
  varying vec3 tint;
  varying float alpha, flare;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float d=p.z+eye, phase=details.z;
    float depth=clamp(.59+d*1.52,.12,1.);
    float fall=1.-smoothstep(0.,1.,opening*1.56-(position.y+.5)*.47);
    float a=phase+fall*4.7;
    float radius=fall*(.42+details.x*59.);
    p.xy+=vec2(cos(a)*radius,-fall*(.4+position.y)-sin(a)*radius*.69);
    p.xyz=mix(p.xyz,vec3(target,-eye),morph);
    p.xy+=sin(morph*3.14159265)*.21*vec2(sin(phase+morph*5.),cos(phase+morph*5.));
    float theta=phase+spread*2.2+clock*.025;
    vec2 dust=vec2(cos(theta)*1.68,sin(theta))*(.42+fract(details.x*718.)*1.12);
    p.xy=mix(p.xy,dust,spread);
    gl_Position=projectionMatrix*p;
    float factor=pixels*eye/(-p.z);
    float twinkle=.79+.21*sin(phase+clock*2.3);
    tint=palette[int(details.y)];
    flare=details.w;
    #ifdef LIGHTS
      tint=mix(palette[2],tint,.42);
      gl_PointSize=max(2.,details.x*factor*twinkle*(flare>1.5?5.2:3.3)*(1.-.26*morph));
      alpha=mix(depth*1.58,.94,morph)*twinkle;
    #else
      gl_PointSize=max(1.,details.x*factor*(3.13-.65*morph)*(1.+d*.48)*density);
      alpha=mix(depth*.97,.5,morph);
    #endif
    alpha*=smoothstep(0.,.26,opening)*(1.-.95*spread);
  }`;
const dustFragment = `
  varying vec3 tint;
  varying float alpha, flare;
  void main(){
    vec2 uv=abs(gl_PointCoord*2.-1.);
    float r=length(uv);
    #ifdef LIGHTS
      float glow=pow(max(0.,1.-r),3.2)*.43 + .91*(1.-smoothstep(.0,.139,r));
      if(flare>1.5) glow+=pow(max(0.,1.-min(uv.x,uv.y)*12.),3.)*max(0.,1.-r);
      gl_FragColor=vec4(mix(tint,vec3(1.,.99,.89),1.-smoothstep(.0,.18,r)),glow*alpha);
    #else
      gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.46,1.12,r)));
    #endif
  }`;

// An irregular, recessed fir silhouette writes only depth. The surface never
// shows up as a solid cone; it masks the far garland and portions of the prints.
function boughDepth() {
  const vertices = [],
    triangles = [],
    steps = 52;
  for (let j = 0; j <= 26; j++) {
    const h = 0.035 + j * 0.0368;
    for (let i = 0; i < steps; i++) {
      const a = (i * TAU) / steps;
      const r = (0.014 + h * 0.327) * (j % 2 ? 0.89 : 1) * (0.964 + 0.05 * Math.cos(13 * a + j));
      vertices.push(r * Math.sin(a), 0.5 - h, r * Math.cos(a));
      if (j) {
        const l = j * steps + i,
          r = j * steps + ((i + 1) % steps);
        // Reverse winding so only the rear shell masks lights; keep the core luminous.
        triangles.push(l - steps, r, l, r, l - steps, r - steps);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(triangles);
  const depth = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false }));
  depth.renderOrder = -1;
  return depth;
}
function starGem() {
  const coords = [];
  for (let i = 0; i < 10; i++) {
    const point = (j) => {
      const a = (j * Math.PI) / 5,
        r = j % 2 ? 0.49 : 1;
      return [Math.sin(a) * r, Math.cos(a) * r, 0];
    };
    coords.push(0, 0, 0.38, ...point(i + 1), ...point(i), 0, 0, -0.38, ...point(i), ...point(i + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  g.computeVertexNormals();
  return g;
}

// A small square crop for the in-scene texture only. The viewer still uses the
// uncropped photo. No URL loader, fetch or temporary files are involved.
function framedPrint(image) {
  const canvas = makeCanvas(512, 576),
    g = canvas.getContext('2d', { willReadFrequently: true });
  const gold = g.createLinearGradient(0, 0, 430, 576);
  ['#fff6d8', '#deb26b', '#fffbe9', '#ffdda0', '#ad6f2b'].forEach((c, i) => gold.addColorStop(i / 4, c));
  g.fillStyle = gold;
  g.fillRect(0, 0, 512, 576);
  g.fillStyle = '#fff5df';
  g.fillRect(7, 7, 498, 562);
  const w = image.naturalWidth,
    h = image.naturalHeight,
    s = Math.min(w, h);
  g.drawImage(image, (w - s) / 2, (h - s) / 2, s, s, 22, 22, 468, 468);
  g.fillStyle = '#b47f37';
  for (const [x, r] of [
    [224, 3],
    [256, 11],
    [288, 3],
  ]) {
    g.beginPath();
    g.moveTo(x, 530 - r);
    g.lineTo(x + r * 0.58, 530);
    g.lineTo(x, 530 + r);
    g.lineTo(x - r * 0.58, 530);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
class TreeSpace {
  static create(view) {
    const canvas = $('#space');
    const fallback = () => {
      canvas.hidden = true;
      stage.dataset.renderer = 'canvas';
      view.space?.dispose();
      view.space = null;
      view.dirty = true;
    };
    try {
      const context = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      if (!context) {
        fallback();
        return null;
      }
      const space = new TreeSpace(view, canvas, context);
      canvas.addEventListener('webglcontextlost', fallback, { once: true });
      stage.dataset.renderer = 'webgl';
      return space;
    } catch (err) {
      console.warn('使用兼容绘制模式', err);
      fallback();
      return null;
    }
  }
  constructor(view, canvas, context) {
    this.renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.pending = [];
    this.quality = 1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 12);
    this.camera.position.z = EYE;
    this.tree = new THREE.Group();
    this.scene.add(this.tree);
    this.uniforms = {};
    for (const key of ['clock', 'morph', 'opening', 'spread', 'pixels', 'eye', 'density', 'palette'])
      this.uniforms[key] = { value: 0 };
    this.uniforms.eye.value = EYE;
    const geometry = view.tree.geometry;
    this.core = boughDepth();
    this.tree.add(this.core);
    // Draw-range reduction must thin every tier, not cut off the bottom half.
    this.foliage = [0, 2, 1, 3].flatMap((offset) => geometry.foliage.filter((_, i) => i % 4 === offset));
    this.cloud = this.points(this.foliage, false);
    this.lights = this.points(geometry.bulbs, true);
    this.bands = geometry.bands.map((strand) => {
      const geo = new THREE.BufferGeometry().setFromPoints(
        strand.map((p) => new THREE.Vector3(p.x, 0.5 - p.y, p.z)),
      );
      const thread = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      thread.renderOrder = 3;
      this.tree.add(thread);
      return thread;
    });
    const key = new THREE.DirectionalLight(0xffedd3, 3.7),
      fill = new THREE.DirectionalLight(0xffe5af, 2.1);
    key.position.set(-2, 4, 2);
    fill.position.set(3, 0.5, -1);
    this.scene.add(key, fill, new THREE.AmbientLight(0xfff4e4, 0.78));
    this.gems = [0, 1, 2, 3].map((index) => {
      const points = geometry.decor.filter((p) => p.c === index);
      const mesh = new THREE.InstancedMesh(
        index === 3 ? starGem() : new THREE.SphereGeometry(1, 16, 12),
        new THREE.MeshPhongMaterial({ specular: 0xffeccb, shininess: index === 3 ? 12 : 38 }),
        points.length,
      );
      this.tree.add(mesh);
      return { mesh, points };
    });
    this.plane = new THREE.PlaneGeometry(1, 1.125);
    this.prints = [];
    this.theme(view.tree);
  }
  points(points, lights) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        points.flatMap((p) => [p.x, 0.5 - p.y, p.z]),
        3,
      ),
    );
    geo.setAttribute(
      'details',
      new THREE.Float32BufferAttribute(
        points.flatMap((p) => [p.s, lights ? (p.c ? 3 : 2) : p.c, p.phase, p.kind]),
        4,
      ),
    );
    geo.setAttribute('target', new THREE.Float32BufferAttribute(new Float32Array(points.length * 2), 2));
    const mat = new THREE.ShaderMaterial({
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      ...(lights ? { defines: { LIGHTS: 1 }, blending: THREE.AdditiveBlending } : {}),
    });
    const obj = new THREE.Points(geo, mat);
    obj.frustumCulled = false;
    obj.renderOrder = lights ? 4 : 2;
    this.tree.add(obj);
    return obj;
  }
  target(geometry) {
    for (const [obj, pts] of [
      [this.cloud, this.foliage],
      [this.lights, geometry.bulbs],
    ]) {
      const buf = obj.geometry.attributes.target;
      pts.forEach((p, i) => buf.setXY(i, p.dx, 0.5 - p.dy));
      buf.needsUpdate = true;
    }
  }
  theme({ theme, fx }) {
    this.uniforms.palette.value = fx.colors.map((hex) => new THREE.Color(hex).convertLinearToSRGB());
    for (const line of this.bands) line.material.color.set(theme.light);
    this.gems.forEach(({ mesh }, i) =>
      mesh.material.color.set([theme.gem, '#ec9728', theme.core, theme.light][i]),
    );
  }
  photos(view, buttons) {
    for (const m of this.prints) {
      this.scene.remove(m);
      m.material.map?.dispose();
      m.material.dispose();
    }
    this.prints = buttons.map((button) => {
      const img = $('img', button);
      const m = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ transparent: true }));
      m.visible = false;
      this.scene.add(m);
      const load = () => {
        if (!m.parent || !img.naturalWidth) return;
        m.material.map = framedPrint(img);
        m.material.map.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
        m.material.needsUpdate = true;
        view.dirty = true;
      };
      if (img.complete) load();
      else img.addEventListener('load', load, { once: true });
      return m;
    });
  }
  resize(w, h, dpr) {
    this.dpr = dpr * this.quality;
    this.renderer.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr), false);
  }
  // Cap frames in flight. Slow / software GPUs should skip stale frames rather
  // than build up seconds of lag between a touch and its corresponding picture.
  ready(view, now) {
    const gl = this.renderer.getContext();
    while (this.pending.length) {
      const fence = this.pending[0];
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) break;
      gl.deleteSync(this.pending.shift());
    }
    if (this.pending.length < 2) return true;
    if (now - view.last > 100 && this.quality > 0.65) {
      this.quality *= 0.8;
      view.tree.stride = Math.min(4, view.tree.stride * 2);
      this.resize(view.W, view.H, view.scale);
    }
    return false;
  }
  draw(view, size, center, poses) {
    const { angle, pitch, time, intro, shape, W, H, tree, albumMode } = view;
    const spread = albumMode.blend,
      camera = this.camera;
    camera.aspect = W / H;
    camera.fov = (Math.atan(H / (2 * size * EYE)) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = (2 * center) / H - 1;
    this.tree.rotation.set(pitch, angle, 0, 'XYZ');
    const u = this.uniforms;
    u.clock.value = time;
    u.morph.value = shape;
    u.opening.value = intro;
    u.spread.value = spread;
    u.pixels.value = size * this.dpr;
    u.density.value = Math.pow(tree.stride, 0.32);
    this.cloud.geometry.setDrawRange(0, Math.ceil(tree.geometry.foliage.length / tree.stride));
    const show = clamp((intro - 0.66) * 3, 0, 1) * (1 - shape) * (1 - spread);
    this.core.visible = show > 0.9;
    for (const line of this.bands) {
      line.visible = show > 0.01;
      line.material.opacity = show * 0.48;
    }
    if (this.gemScale !== show) {
      this.gemScale = show;
      const matrix = new THREE.Matrix4();
      for (const { mesh, points } of this.gems) {
        mesh.visible = show > 0.01;
        if (!mesh.visible) continue;
        points.forEach((p, i) => {
          const r = p.s * show * 0.82;
          matrix.makeRotationY(Math.atan2(p.x, p.z)).scale(new THREE.Vector3(r, r, r));
          matrix.setPosition(p.x, 0.5 - p.y, p.z);
          mesh.setMatrixAt(i, matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
    // Plane centers use the same view-space depths as the branches. Depth writes
    // hide lights behind prints, but nearer needles can still pass in front.
    poses.forEach(({ x, y, z, side, yaw, roll, alpha, light }, i) => {
      const m = this.prints[i];
      m.visible = !!m.material.map && alpha > 0.018;
      if (!m.visible) return;
      const unit = (EYE - z) / (EYE * size);
      m.position.set((x - W / 2) * unit, (center - y) * unit, z);
      m.scale.setScalar(side * unit);
      m.rotation.set(0, yaw, -roll, 'ZYX');
      m.material.opacity = alpha;
      m.material.color.setScalar(light);
    });
    this.renderer.render(this.scene, camera);
    const gl = this.renderer.getContext();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence) this.pending.push(fence);
  }
  dispose() {
    this.scene.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
      if (obj.isInstancedMesh) obj.dispose();
    });
    this.renderer.dispose();
  }
}
