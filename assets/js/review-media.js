/* Customer review photos + short video (add-on for the product page).
   product.js calls: TWG_RM.summary(reviews), TWG_RM.media(review), TWG_RM.form(), TWG_RM.bind(formEl), TWG_RM.files(), TWG_RM.busy().
   Photos are shrunk in the browser; a video is re-encoded to a small file in the browser (max 15 seconds). */
(function () {
  const A = window.TWG_API, E = A.esc;
  const MAX_PHOTOS = 4, MAX_SECONDS = 15, MAX_VIDEO_BYTES = 3.4 * 1024 * 1024, MAX_PHOTO_BYTES = 450 * 1024;
  const REVIEWS = {};            // review id -> review (for the large view)
  let items = [];                // files chosen in the form: { k, name, thumb, ref, poster, state: 'work'|'ok', msg }
  let ui = null;

  const url = (p) => '/' + String(p).replace(/^\//, '');
  const videoSrc = (m) => '/api/review-video/' + encodeURIComponent(m.id);
  const CAM = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.2-1.7A1 1 0 0 1 10 4h4a1 1 0 0 1 .8.3L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.4"/></svg>';
  const stars = (n) => A.stars ? A.stars(n) : '★'.repeat(n);

  /* ---------- review list / summary ---------- */
  function summary(reviews) {
    const n = reviews.filter((r) => r.media && r.media.length).length;
    return n ? `<p class="rvm-count">${CAM.replace('width="24" height="24"', 'width="15" height="15"')} ${n} review${n === 1 ? '' : 's'} with photos / video</p>` : '';
  }
  function media(r) {
    if (!r.media || !r.media.length) return '';
    REVIEWS[r.id] = r;
    const shown = r.media.slice(0, 4), extra = r.media.length - shown.length;
    return `<div class="rvm-row">${shown.map((m, i) => `<button type="button" class="rvm-th" data-rv="${E(r.id)}" data-i="${i}" aria-label="${m.k === 'video' ? 'Play video' : 'Open photo'}">
      <img src="${E(url(m.k === 'video' ? (m.poster || '') : m.url))}" alt="" loading="lazy" draggable="false">
      ${m.k === 'video' ? '<span class="rvm-play"><i>▶</i></span>' : ''}${i === 3 && extra > 0 ? `<span class="rvm-more">+${extra}</span>` : ''}</button>`).join('')}</div>`;
  }

  /* ---------- review form ---------- */
  function form() {
    return `<div class="rvm-up" id="rvmUp" role="button" tabindex="0"><div class="rvm-ic">${CAM}</div><div><b>Add photos or a short video</b><small>Up to ${MAX_PHOTOS} photos + 1 video (max ${MAX_SECONDS} sec)</small></div></div>
      <input type="file" id="rvmFile" accept="image/jpeg,image/png,image/webp,video/*" multiple hidden>
      <div class="rvm-thumbs" id="rvmThumbs"></div>
      <p class="rvm-hint">Reviews with photos or video appear after our team approves them.</p>`;
  }
  function bind(formEl) {
    items = []; ui = { form: formEl };
    const input = formEl.querySelector('#rvmFile'), up = formEl.querySelector('#rvmUp');
    const open = () => input.click();
    up.onclick = open; up.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    formEl.querySelector('#rvmThumbs').onclick = (e) => {
      const x = e.target.closest('[data-rm]'); if (x) { items.splice(Number(x.dataset.rm), 1); paint(); return; }
      if (e.target.closest('.rvm-add')) open();
    };
    input.onchange = async () => { const files = [...input.files]; input.value = ''; for (const f of files) await addFile(f); };
    paint();
  }
  const err = (m) => { const e = document.querySelector('#rvErr'); if (e) e.textContent = m || ''; };
  const busy = () => items.some((i) => i.state === 'work');
  const files = () => items.filter((i) => i.state === 'ok').map((i) => ({ k: i.k, ref: i.ref, ...(i.poster ? { poster: i.poster } : {}) }));

  function paint() {
    const box = document.querySelector('#rvmThumbs'); if (!box) return;
    box.innerHTML = items.map((it, i) => `<div class="rvm-th rvm-sel${it.state === 'work' ? ' work' : ''}">${it.thumb ? `<img src="${it.thumb}" alt="">` : ''}
      ${it.k === 'video' && it.state === 'ok' ? '<span class="rvm-play"><i>▶</i></span>' : ''}
      ${it.state === 'work' ? `<span class="rvm-wait">${E(it.msg || '…')}</span>` : ''}
      <button type="button" class="rvm-x" data-rm="${i}" aria-label="Remove">✕</button></div>`).join('')
      + (items.length && items.length < MAX_PHOTOS + 1 ? '<button type="button" class="rvm-th rvm-add" aria-label="Add more">+</button>' : '');
  }

  async function addFile(f) {
    err('');
    const isVideo = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name), isImg = /^image\//.test(f.type);
    if (!isVideo && !isImg) return err('Please choose a photo or a video.');
    if (isVideo && items.some((i) => i.k === 'video')) return err('You can add only 1 video.');
    if (isImg && items.filter((i) => i.k === 'img').length >= MAX_PHOTOS) return err(`You can add up to ${MAX_PHOTOS} photos.`);
    const it = { k: isVideo ? 'video' : 'img', name: f.name, state: 'work', msg: 'Preparing…' }; items.push(it); paint();
    try {
      if (isVideo) await doVideo(f, it); else await doPhoto(f, it);
      it.state = 'ok'; it.msg = '';
    } catch (x) { items.splice(items.indexOf(it), 1); err(x.message || 'This file could not be added.'); }
    paint();
  }

  /* ---------- photo ---------- */
  function decode(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('This photo could not be read. Please try a JPG or PNG.')); }; im.src = u; });
  }
  const toBlob = (cv, q) => new Promise((res) => cv.toBlob(res, 'image/jpeg', q));
  async function shrink(im, max, limit) {
    const sc = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
    let q = 0.85, b = await toBlob(cv, q);
    while (b && b.size > limit && q > 0.4) { q -= 0.1; b = await toBlob(cv, q); }
    if (!b || b.size > limit) throw new Error('This photo is too big. Please choose another one.');
    return b;
  }
  async function send(blob, name) {
    const fd = new FormData(); fd.append('file', blob, name);
    let res;
    try { res = await fetch('/api/review-media', { method: 'POST', headers: { Authorization: 'Bearer ' + A.token() }, body: fd }); }
    catch { throw new Error('Cannot reach the server. Check your internet connection.'); }
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Upload failed. Please try again.');
    return d;
  }
  async function doPhoto(f, it) {
    const im = await decode(f), blob = await shrink(im, 1100, MAX_PHOTO_BYTES);
    it.thumb = URL.createObjectURL(blob); it.msg = 'Uploading…'; paint();
    it.ref = (await send(blob, 'photo.jpg')).ref;
  }

  /* ---------- video ---------- */
  function loadVideo(file) {
    return new Promise((res, rej) => {
      const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.muted = true; v.src = URL.createObjectURL(file);
      v.onloadedmetadata = () => res(v); v.onerror = () => rej(new Error('This video could not be read. Please try an MP4 video.'));
    });
  }
  const seek = (v, t) => new Promise((res) => { const d = () => { v.removeEventListener('seeked', d); res(); }; v.addEventListener('seeked', d); v.currentTime = t; });
  async function frame(v, max) {
    await seek(v, Math.min(0.3, (v.duration || 1) / 2));
    const sc = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(v.videoWidth * sc); cv.height = Math.round(v.videoHeight * sc); cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
    return toBlob(cv, 0.75);
  }
  async function reencode(v, it) {
    const sorry = () => new Error('This browser cannot prepare videos. Please choose a smaller video (under 3 MB).');
    if (!window.MediaRecorder) throw sorry();
    const sc = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(2, Math.round(v.videoWidth * sc / 2) * 2), h = Math.max(2, Math.round(v.videoHeight * sc / 2) * 2);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
    const stream = cv.captureStream(30);
    let ac = null, audio = [];
    try {   // keep the sound if the browser allows it
      ac = new (window.AudioContext || window.webkitAudioContext)(); const dest = ac.createMediaStreamDestination();
      ac.createMediaElementSource(v).connect(dest); audio = dest.stream.getAudioTracks(); audio.forEach((t) => stream.addTrack(t)); v.muted = false;
    } catch { ac = null; audio = []; v.muted = true; }
    // the codec list must name the audio codec too when the recording has sound, otherwise the browser refuses it
    const VIDEO_ONLY = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4', 'video/webm'];
    const WITH_SOUND = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm'];
    const begin = (sound) => {
      const mime = (sound ? WITH_SOUND : VIDEO_ONLY).find((t) => MediaRecorder.isTypeSupported(t));
      if (!mime) throw sorry();
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 650000, ...(sound ? { audioBitsPerSecond: 64000 } : {}) });
      const chunks = []; rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
      const done = new Promise((res) => { rec.onstop = res; });
      rec.start(500);
      return { rec, chunks, done, mime };
    };
    await seek(v, 0);
    let R;
    try { R = begin(audio.length > 0); }
    catch (e) {   // sound could not be recorded here: record the picture only
      audio.forEach((t) => stream.removeTrack(t)); v.muted = true; audio = [];
      try { R = begin(false); } catch { throw sorry(); }
    }
    try { await v.play(); } catch { v.muted = true; await v.play().catch(() => { throw new Error('This video could not be played. Please try another one.'); }); }
    const timer = setInterval(() => { cx.drawImage(v, 0, 0, w, h); it.msg = `Preparing video… ${Math.min(99, Math.round(v.currentTime / v.duration * 100))}%`; paint(); }, 33);
    await new Promise((res) => { v.onended = res; v.onpause = () => v.ended && res(); });
    clearInterval(timer); cx.drawImage(v, 0, 0, w, h);
    R.rec.stop(); await R.done; if (ac) ac.close().catch(() => {});
    return new Blob(R.chunks, { type: R.mime.split(';')[0] });
  }
  async function doVideo(f, it) {
    const v = await loadVideo(f);
    if (v.duration > MAX_SECONDS + 0.7) throw new Error(`Video must be ${MAX_SECONDS} seconds or shorter.`);
    const poster = await frame(v, 360); it.thumb = poster ? URL.createObjectURL(poster) : ''; paint();
    let blob = f;
    const okType = /^video\/(mp4|webm)$/.test(f.type);
    if (!okType || f.size > MAX_VIDEO_BYTES) blob = await reencode(v, it);
    if (blob.size > MAX_VIDEO_BYTES) throw new Error('This video is too big. Please choose a shorter one.');
    it.msg = 'Uploading…'; paint();
    if (poster) it.poster = (await send(poster, 'cover.jpg')).ref;
    it.ref = (await send(blob, blob.type === 'video/webm' ? 'video.webm' : 'video.mp4')).ref;
  }

  /* ---------- large view ---------- */
  let lb = null;
  function close() { if (!lb) return; lb.el.remove(); document.removeEventListener('keydown', lb.key); document.documentElement.classList.remove('rvm-lock'); lb = null; }
  function show(rid, i) {
    const r = REVIEWS[rid]; if (!r) return;
    if (!lb) {
      const el = document.createElement('div'); el.className = 'rvm-lb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<button class="rvm-lb-x" aria-label="Close">✕</button><button class="rvm-lb-n prev" aria-label="Previous">‹</button><button class="rvm-lb-n next" aria-label="Next">›</button><div class="rvm-lb-in"><div class="rvm-lb-media"></div><div class="rvm-lb-info"></div></div>';
      document.body.appendChild(el); document.documentElement.classList.add('rvm-lock');
      lb = { el, r, i, key: (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); } };
      document.addEventListener('keydown', lb.key);
      el.onclick = (e) => { if (e.target === el || e.target.closest('.rvm-lb-x')) close(); else if (e.target.closest('.prev')) step(-1); else if (e.target.closest('.next')) step(1); };
      let sx = 0; el.ontouchstart = (e) => { sx = e.touches[0].clientX; };
      el.ontouchend = (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); };
    }
    lb.r = r; lb.i = (i + r.media.length) % r.media.length; draw();
  }
  function step(d) { if (lb) show(lb.r.id, lb.i + d); }
  function draw() {
    const { el, r, i } = lb, m = r.media[i];
    el.querySelector('.rvm-lb-media').innerHTML = m.k === 'video'
      ? `<video controls autoplay playsinline preload="auto" ${m.poster ? `poster="${E(url(m.poster))}"` : ''} src="${E(videoSrc(m))}"></video>` : `<img src="${E(url(m.url))}" alt="Customer photo">`;
    el.querySelector('.rvm-lb-info').innerHTML = `<b>${E(r.name)}</b> ${r.verified ? '<span class="rvm-ok">✓ Verified buyer</span>' : ''}<div class="rvm-stars">${stars(r.rating)}</div><p>${E(r.comment)}</p><small>${i + 1} / ${r.media.length}</small>`;
    const many = r.media.length > 1; el.querySelectorAll('.rvm-lb-n').forEach((b) => { b.hidden = !many; });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.rvm-th[data-rv]'); if (b) { e.preventDefault(); show(b.dataset.rv, Number(b.dataset.i)); } });

  window.TWG_RM = { summary, media, form, bind, files, busy };
})();