import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (name) => readFileSync(`src/${name}`, 'utf8').trim();
const asset = (name) => 'data:image/webp;base64,' + readFileSync(`assets/${name}.webp`).toString('base64');
const style = (read('stage.css') + '\n' + read('orbit.css'))
  .replace('WINTER_URL', asset('winter'))
  .replace('SCRIPT_URL', asset('script'))
  .replace('ENVELOPE_URL', asset('envelope'));
const player = [
  '../vendor/three.min.js',
  'icons.js',
  'music.js',
  'tree.js',
  'space.js',
  'memories.js',
  'player.js',
]
  .map(read)
  .join('\n\n');
const html = `<!doctype html>
<html lang="zh-CN">
<head>
${read('head.html')}
<title>星落圣诞 · 圣诞树制作器</title>
<style id="shared">${style}</style>
<style>${read('editor.css')}</style>
</head>
<body>
<noscript>请把文件保存到本机，再用启用了 JavaScript 的浏览器打开。</noscript>
<main id="app">
${read('editor.html')}
</main>
<template id="scene">${read('stage.html')}</template>
<script type="application/json" id="giftData">null</script>
<script id="player">${player}</script>
<script>${read('editor.js')}</script>
</body>
</html>\n`;
if (/<\/script/i.test(player + read('editor.js')))
  throw Error('Do not put script closing tags in embedded JS');
mkdirSync('release', { recursive: true });
writeFileSync('index.html', html);
writeFileSync('release/圣诞树制作器.html', html);
console.log(
  `Built ${Math.round(Buffer.byteLength(html) / 1024)} KiB · index.html / release/圣诞树制作器.html`,
);
