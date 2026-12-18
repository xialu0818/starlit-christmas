'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const glyphs = {
  note: '<path d="M9 17.5V5l11-2v12.5M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="17" cy="16" rx="3" ry="2.6"/>',
  music: '<path d="M12 17V4c2.8 2.5 6.7 1.7 7 6"/><ellipse cx="8.5" cy="17.5" rx="3.5" ry="3"/>',
  muted: '<path d="M10 5 5 9H2v6h3l5 4zM16 10l5 5m0-5-5 5"/>',
  playing: '<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>',
  full: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  shrink: '<path d="M4 8h4V4m8 0v4h4M4 16h4v4m8 0v-4h4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  reset: '<path d="M3 10a9 9 0 1 1 1.9 8M3 4v6h6"/>',
  photo:
    '<rect x="3" y="3.5" width="18" height="17" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="M21 15l-4-4a2 2 0 0 0-3 0l-9 9"/>',
  addphoto:
    '<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 6h6m-3-3v6"/><path d="m3 17 4-4a2 2 0 0 1 3 0l2 2 2-2a2 2 0 0 1 3 0l3 3"/><circle cx="9" cy="9" r="1.4"/>',
  gift: '<rect x="2.5" y="8.5" width="19" height="4" rx="1"/><path d="M4.5 13v7a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-7M12 9v12m0-12C4 9 3.4 3 7.5 3 10 3 12 8 12 9Zm0 0c8 0 8.6-6 4.5-6C14 3 12 8 12 9Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3.1"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v1.5"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v13m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m10 5-7 7 7 7M3 12h18"/>',
  plus: '<path d="M12 4v16m-8-8h16"/>',
  tick: '<path d="m5 12 5 5L20 7" stroke-width="2.5"/>',
  mail: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  spark:
    '<path d="M10 4c1.1 6.6 2.2 7.8 8 9-5.8 1-7 2.2-8 8-1-5.8-2.2-7-8-8 5.8-1.2 7-2.4 8-9ZM18 2v6m-3-3h6m-2 12v4m-2-2h4"/>',
  drag: '<path d="M8.8 13.5V5a1.6 1.6 0 0 1 3.2 0v7m0-2a1.55 1.55 0 0 1 3.1 0v2m0-1a1.55 1.55 0 0 1 3.1 0v2m0-1a1.55 1.55 0 0 1 3.1 0v4c0 3.7-2 6-6 6h-2a6 6 0 0 1-5-2.5L4.5 14c-1.1-1.9 1.2-3.5 2.7-2L9 14M5 3 2 6l3 3M16 3l3 3-3 3"/>',
  settings:
    '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  play: '<path d="M7 4v16l13-8Z" fill="currentColor"/>',
  pause: '<path stroke-width="3" d="M8 5v14m8-14v14"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6m-9 4v7m4-7v7"/>',
  pen: '<path d="m15 5 4 4M4 20l5-1L21 7l-4-4L5 15Z"/>',
  snow: '<path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.5 7.7 9.4 6.6 5.2m10.8 13.6-1.1-4.2 4.2-1.1M3.5 13.5l4.2 1.1-1.1 4.2M17.4 5.2l-1.1 4.2 4.2 1.1"/>',
  palette:
    '<path d="M21 11c0-5-4-8.5-9-8.5-5.5 0-10 4.2-10 9.5 0 5.5 4.5 9.5 10 9.5 2 0 3-1.5 2-3-2-3 0-4.5 2-4.5s5 .2 5-3Z"/><g fill="currentColor" stroke="none"><circle cx="7" cy="12" r="1.3"/><circle cx="10" cy="7.5" r="1.3"/><circle cx="15.5" cy="8" r="1.3"/></g>',
};
function icon(name) {
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
}
function fillIcons(root) {
  $$('[data-icon]', root).forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}
function describe(el, text) {
  el.title = text;
  el.setAttribute('aria-label', text);
}
function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}
function toast(text) {
  const target = $('dialog[open]') || $('#stage');
  let msg = $('.toast', target);
  if (!msg) {
    msg = document.createElement('div');
    msg.className = 'toast';
    msg.setAttribute('role', 'status');
    target.append(msg);
  }
  clearTimeout(msg.timer);
  msg.textContent = text;
  msg.timer = setTimeout(() => msg.remove(), 3200);
}
