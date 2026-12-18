// The maker never sends files anywhere. Only the shared viewer shell and a JSON
// snapshot cross the export boundary, never the editor DOM, drafts or file paths.
const MAX_PHOTOS = 12,
  MB = 1024 * 1024;
let data = view.data,
  busy = false,
  editIndex = 0,
  giftURL;
function makeGift() {
  const snapshot = { ...data, audio: data.music === 'file' ? data.audio : '', audioName: '' };
  const json = JSON.stringify(snapshot).replace(
    /[<>&\u2028\u2029]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  );
  const parts = [
    '<!doctype html>\n<html lang="zh-CN"><head>\n',
    ...$$('head meta,head link[rel="icon"],#shared').map((el) => el.outerHTML + '\n'),
    '<title>一份圣诞礼物</title></head><body><noscript>请先保存礼物文件，再用启用了 JavaScript 的浏览器打开。</noscript><main id="app"></main>',
    $('#scene').outerHTML,
    '\n<script type="application/json" id="giftData">',
    json,
    '<\/script>\n',
    $('#player').outerHTML,
    '</body></html>',
  ];
  return new Blob(parts, { type: 'text/html;charset=utf-8' });
}
function filename() {
  const name = recipientOf(data)
    .replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim();
  return `送给${name || '你'}的圣诞树`;
}
function formatSize(n) {
  return n < MB ? `${Math.ceil(n / 1024)} KB` : `${(n / MB).toFixed(1)} MB`;
}
function generate() {
  if (busy) return;
  view.sound.stop();
  const file = makeGift(),
    a = $('#download');
  if (giftURL) URL.revokeObjectURL(giftURL);
  giftURL = URL.createObjectURL(file);
  a.href = giftURL;
  a.download = filename() + '.html';
  $('#filename').textContent = `${a.download} · ${formatSize(file.size)}`;
  showDialog($('#result'));
}
function pending(state) {
  busy = state;
  for (const id of [
    '#reset',
    '#export',
    '#preview',
    '#advanced',
    '#addAudio',
    '#addPhoto',
    '#sort',
    '#music',
  ])
    $(id).disabled = state;
  $('#thumbs').inert = state;
}
function confirmAction(title, detail, verb, fn) {
  const modal = $('#confirm');
  $('#confirmTitle').textContent = title;
  $('#confirmText').textContent = detail;
  $('#accept').textContent = verb;
  $('#accept').onclick = () => {
    modal.close();
    fn();
  };
  showDialog(modal);
}
$('#cancel').onclick = () => $('#confirm').close();
function themeButtons() {
  const themes = $('#themes');
  THEMES.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'theme';
    b.innerHTML = `<span><canvas aria-hidden="true"></canvas><b>${icon('tick')}</b></span>${t.name}`;
    thumbnail($('canvas', b), i, view.tree.geometry);
    b.onclick = () => {
      data.theme = i;
      refresh();
    };
    themes.append(b);
  });
}
const inputs = {
  recipient: 'recipient',
  sender: 'sender',
  wish: 'wish',
  opening: 'openingText',
  date: 'date',
  volume: 'volume',
  snow: 'snow',
  speed: 'speed',
  music: 'music',
};
function refresh() {
  $$('.theme').forEach((b, i) => b.setAttribute('aria-pressed', String(data.theme === i)));
  $('#length').textContent = `${data.wish.length} / 300`;
  $$('.range').forEach((el) => ($('output', el).textContent = $('input', el).value + '%'));
  $('#sample').disabled = data.music === 'off';
  view.update(data);
}
function load(newData) {
  data = newData;
  view.sound.stop();
  view.resetCamera();
  view.magicMode = '';
  view.shape = 0;
  view.followup = false;
  view.nextMode = 'heart';
  $('#music option[value=file]')?.remove();
  if (data.audio) $('#music').add(new Option(data.audioName || '自选音乐', 'file'));
  for (const [key, id] of Object.entries(inputs)) $('#' + id).value = data[key];
  refresh();
  updatePhotos();
  $('.edit-scroll').scrollTop = 0;
}
for (const [key, id] of Object.entries(inputs)) {
  const el = $('#' + id);
  el.addEventListener('input', () => {
    data[key] = el.type === 'range' ? el.valueAsNumber : el.value;
    refresh();
  });
}
$('#reset').onclick = () =>
  confirmAction(
    '重新开始制作？',
    '当前的照片、音乐、文字和设置都会清空。已下载的礼物和草稿不受影响。',
    '确认重置',
    () => load(defaults()),
  );
$('#preview').onclick = () => view.preview(true);
$('#export').onclick = generate;
$('#advanced').onclick = () => showDialog($('#settings'));
$('#finish').onclick = () => $('#settings').close();
$('#sample').onclick = () => view.sound.toggle();

// Draw decoded pixels into a new bitmap: normalize orientation, limit dimensions
// and drop original EXIF/GPS data. Large batches decode one image at a time.
async function compress(file) {
  if (file.size > 32 * MB) throw Error('单张照片不能超过 32 MB');
  if (
    !/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type) &&
    !(file.type === '' && /\.(heic|heif|avif|jpe?g|png|webp)$/i.test(file.name))
  )
    throw Error('请使用 JPG、PNG 或 WebP 等照片');
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    try {
      await im.decode();
    } catch {
      throw Error('无法读取照片，请尝试转为 JPG 或 PNG');
    }
    if (im.naturalWidth * im.naturalHeight > 96e6) throw Error('照片像素过高，请先缩小');
    const factor = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = makeCanvas(
      Math.max(1, Math.round(im.naturalWidth * factor)),
      Math.max(1, Math.round(im.naturalHeight * factor)),
    );
    const g = cv.getContext('2d', { alpha: false, willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, cv.width, cv.height);
    const src = cv.toDataURL('image/jpeg', 0.86);
    if (!src.startsWith('data:image/jpeg;base64,')) throw Error('照片处理失败');
    return { src, caption: '' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function importPhotos(files) {
  if (!files.length || busy) return;
  const room = MAX_PHOTOS - data.photos.length;
  if (!room) {
    toast('最多添加 12 张照片');
    return;
  }
  const batch = Array.from(files).slice(0, room);
  let error = '',
    bad = 0;
  pending(true);
  try {
    for (const [i, f] of batch.entries()) {
      $('#total').textContent = `正在处理 ${i + 1}/${batch.length}`;
      try {
        data.photos.push(await compress(f));
      } catch (e) {
        error = e.message;
        bad++;
      }
    }
    if (error) toast(`${bad} 张未添加：${error}`);
    else if (files.length > room) toast(`已添加前 ${room} 张，最多 12 张照片`);
    updatePhotos();
  } finally {
    pending(false);
  }
}
function updatePhotos() {
  const n = data.photos.length;
  $('#total').textContent = `${n} / ${MAX_PHOTOS}`;
  $('#addPhoto').hidden = n > 0;
  $('#thumbs').hidden = $('#sort').hidden = n === 0;
  const tiles = data.photos.map((p, i) => {
    const b = document.createElement('button');
    describe(b, `编辑第 ${i + 1} 张照片`);
    const im = new Image();
    im.src = p.src;
    im.alt = '';
    b.append(im);
    const span = document.createElement('span');
    span.innerHTML = icon('pen');
    b.append(span);
    b.onclick = () => editPhoto(i);
    return b;
  });
  if (n < MAX_PHOTOS) {
    const b = document.createElement('button');
    b.className = 'more';
    b.innerHTML = icon('plus');
    describe(b, '继续添加照片');
    b.onclick = chooseImages;
    tiles.push(b);
  }
  $('#thumbs').replaceChildren(...tiles);
  view.photos();
}
const chooseImages = () => $('#images').click();
$('#addPhoto').onclick = chooseImages;
$('#sort').onclick = () => editPhoto(0);
$('#images').onchange = (e) => {
  importPhotos(Array.from(e.target.files));
  e.target.value = '';
};
for (const event of ['dragenter', 'dragover', 'dragleave', 'drop']) {
  window.addEventListener(event, (e) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    const ok = !view.present && !$('dialog[open]') && !busy;
    $('#drop').classList.toggle('over', ok && (event === 'dragenter' || event === 'dragover'));
    if (event === 'drop' && ok) importPhotos(e.dataTransfer.files);
  });
}
function editPhoto(i) {
  const n = data.photos.length;
  editIndex = (i + n) % n;
  const p = data.photos[editIndex];
  $('#photoNumber').textContent = `${editIndex + 1} / ${n}`;
  $('#editImage').src = p.src;
  $('#description').value = p.caption;
  $('#lastPhoto').disabled = $('#nextPhoto').disabled = n < 2;
  $('#moveLeft').disabled = editIndex === 0;
  $('#moveRight').disabled = editIndex === n - 1;
  showDialog($('#editPhoto'));
}
function movePhoto(d) {
  const a = data.photos;
  a.splice(editIndex + d, 0, a.splice(editIndex, 1)[0]);
  updatePhotos();
  editPhoto(editIndex + d);
}
$('#description').oninput = (e) => {
  data.photos[editIndex].caption = e.target.value;
};
$('#lastPhoto').onclick = () => editPhoto(editIndex - 1);
$('#nextPhoto').onclick = () => editPhoto(editIndex + 1);
$('#moveLeft').onclick = () => movePhoto(-1);
$('#moveRight').onclick = () => movePhoto(1);
$('#delete').onclick = () => {
  data.photos.splice(editIndex, 1);
  $('#editPhoto').close();
};
$('#photoDone').onclick = () => $('#editPhoto').close();
$('#editPhoto').onclose = () => {
  updatePhotos();
  $('#editImage').removeAttribute('src');
};
function readAudio(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error('读取文件失败'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}
function validateAudio(url) {
  return new Promise((resolve, reject) => {
    const media = new Audio();
    media.preload = 'metadata';
    const fail = () => finish(false);
    const timer = setTimeout(fail, 12000);
    function finish(ok) {
      clearTimeout(timer);
      media.onloadedmetadata = media.onerror = null;
      media.removeAttribute('src');
      if (ok) resolve();
      else reject(Error('不支持此音频，请尝试 MP3 文件'));
    }
    media.onerror = fail;
    media.onloadedmetadata = () => finish(true);
    media.src = url;
  });
}
$('#addAudio').onclick = () => $('#audio').click();
$('#audio').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || busy) return;
  if (file.size > 12 * MB) {
    toast('音乐请控制在 12 MB 以内');
    return;
  }
  if (!/^audio\/[a-z0-9.+-]+$/i.test(file.type)) {
    toast('请选择音频文件，推荐 MP3');
    return;
  }
  pending(true);
  const url = URL.createObjectURL(file);
  try {
    await validateAudio(url);
    data.audio = await readAudio(file);
    data.audioName = file.name.slice(0, 120);
    data.music = 'file';
    $('#music option[value=file]')?.remove();
    $('#music').add(new Option(data.audioName, 'file', false, true));
    refresh();
  } catch (e) {
    toast(e.message);
  } finally {
    URL.revokeObjectURL(url);
    pending(false);
  }
};
// A draft is opt-in and portable. Do not persist personal files in localStorage.
$('#saveDraft').onclick = () => {
  const a = document.createElement('a');
  a.download = filename() + '.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, data })], { type: 'application/json' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
function validateDraft(doc) {
  function check(valid) {
    if (!valid) throw Error('草稿内容不完整或格式错误');
  }
  const d = doc.data;
  check(doc.version === 1 && d && typeof d === 'object');
  const out = defaults();
  for (const [k, limit] of Object.entries({
    recipient: 20,
    sender: 20,
    wish: 300,
    opening: 46,
    date: 10,
    audioName: 120,
  })) {
    check(typeof d[k] === 'string' && d[k].length <= limit);
    out[k] = d[k];
  }
  check(!d.date || /^\d{4}-\d\d-\d\d$/.test(d.date));
  for (const k of ['theme', 'snow', 'speed', 'volume']) {
    check(Number.isInteger(d[k]) && d[k] >= 0 && d[k] <= (k === 'theme' ? THEMES.length - 1 : 100));
    out[k] = d[k];
  }
  check(['bells', 'snow', 'off', 'file'].includes(d.music));
  out.music = d.music;
  check(
    typeof d.audio === 'string' &&
      d.audio.length <= 16 * MB + 100 &&
      (!d.audio || /^data:audio\/[a-z0-9.+-]+;base64,[a-z0-9+/]+=*$/i.test(d.audio)),
  );
  check(d.music !== 'file' || d.audio);
  out.audio = d.audio;
  check(Array.isArray(d.photos) && d.photos.length <= MAX_PHOTOS);
  for (const p of d.photos) {
    check(
      typeof p.src === 'string' &&
        p.src.length < 6 * MB &&
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(p.src),
    );
    check(typeof p.caption === 'string' && p.caption.length <= 80);
    out.photos.push({ src: p.src, caption: p.caption });
  }
  return out;
}
$('#loadDraft').onclick = () => $('#draft').click();
$('#draft').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    if (f.size > 90 * MB) throw Error();
    const d = validateDraft(JSON.parse(await f.text()));
    $('#settings').close();
    confirmAction('载入本地草稿？', '这会替换当前的照片、音乐、文字和设置。', '载入草稿', () => load(d));
  } catch {
    toast('无法载入，请选择制作器保存的 JSON 草稿。');
  }
};
themeButtons();
load(data);
