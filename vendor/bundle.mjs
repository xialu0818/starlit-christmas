// Rebuild only when updating Three.js. See README.md for pinned dependencies.
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
import { readFileSync } from 'node:fs';
const license = readFileSync('node_modules/three/LICENSE', 'utf8').trim();
buildSync({
  stdin: {
    contents: `export {
  WebGLRenderer, Scene, Group, PerspectiveCamera, BufferGeometry, Float32BufferAttribute,
  Points, ShaderMaterial, AdditiveBlending, Color, Vector3, InstancedMesh, Matrix4,
  SphereGeometry, MeshPhongMaterial, Mesh, DirectionalLight, AmbientLight, PlaneGeometry,
  CanvasTexture, SRGBColorSpace, MeshBasicMaterial, Line, LineBasicMaterial
} from 'three'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'iife',
  globalName: 'THREE',
  minify: true,
  banner: { js: `/*! three.js r180\n${license}\n*/` },
  outfile: 'three.min.js',
});
