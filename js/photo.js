let stream = null;

async function startCamera() {
  const modal = document.getElementById('camera-modal');
  const video = document.getElementById('camera-video');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1080 } }, audio: false
    });
    video.srcObject = stream;
    modal.classList.remove('hidden');
  } catch (err) {
    alert('Камера недоступна. Загрузи фото из галереи.');
  }
}

function capturePhoto() {
  const video = document.getElementById('camera-video');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  closeCamera();
  applyPhoto(dataUrl);
}

function closeCamera() {
  const modal = document.getElementById('camera-modal');
  modal.classList.add('hidden');
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
}

function loadPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => applyPhoto(e.target.result);
  reader.readAsDataURL(file);
}

// --- АНАЛИЗ ФОТО ---
const RU_ITEMS = [['t-shirt','Футболка'],['sweatshirt','Свитшот'],['jersey','Джемпер/футболка'],['jean','Джинсы'],['denim','Джинсы'],
  ['suit','Костюм'],['sneaker','Кроссовки'],['running shoe','Кроссовки'],['boot','Ботинки'],['loafer','Лоферы'],['sandal','Сандалии'],
  ['coat','Пальто'],['jacket','Куртка'],['blazer','Блейзер'],['dress','Платье'],['gown','Платье'],['skirt','Юбка'],['blouse','Блузка'],
  ['shirt','Рубашка'],['trouser','Брюки'],['pants','Брюки'],['short','Шорты'],['cardigan','Кардиган'],['pullover','Пуловер'],
  ['vest','Жилет'],['scarf','Шарф'],['belt','Ремень']];

function extractItems(preds) {
  const found = [];
  if (!Array.isArray(preds)) return found;
  preds.forEach(p => {
    const hit = RU_ITEMS.find(([k]) => String(p.label || '').toLowerCase().includes(k));
    if (hit && (p.score || 0) > 0.05 && !found.includes(hit[1])) found.push(hit[1]);
  });
  return found;
}

function harmonyFromPhoto(img) {
  const c = document.createElement('canvas'); c.width = c.height = 100;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 100, 100);
  const avg = d => { let r = 0, g = 0, b = 0; const n = d.length / 4; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; } return `rgb(${r/n},${g/n},${b/n})`; };
  const diff = colorDistance(avg(ctx.getImageData(0, 0, 100, 50).data), avg(ctx.getImageData(0, 50, 100, 50).data));
  return Math.round(Math.max(40, Math.min(95, 100 - Math.abs(diff - 70) / 3)));
}

function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

async function applyPhoto(dataUrl) {
  document.getElementById('user-photo').src = dataUrl;
  goTo('screen-analysis');
  const tips = document.getElementById('tips-list');
  tips.innerHTML = '<li class="tip warn" style="text-align:center;">🧠 ИИ анализирует фото...</li>';

  const img = await loadImg(dataUrl);
  const small = shrinkImage(img, 640, 0.8);          // лимит Vercel на тело запроса — 4,5 МБ
  const score = harmonyFromPhoto(img);
  updateAnalysis(score);
  window.currentOutfitData = { image: shrinkImage(img, 800, 0.8), type: 'look', color: getAverageColor(img), name: 'Мой образ' };

  let found = [], failed = false;
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 25000);
    const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: small }), signal: ctrl.signal });
    clearTimeout(timer);
    const data = await r.json();
    if (!r.ok || data.error) throw new Error(data.error || ('HTTP ' + r.status));
    found = extractItems(data.predictions);
  } catch (e) { console.error('Ошибка анализа:', e); failed = true; }

  const text = failed ? 'ИИ-сервер сейчас недоступен — показана только оценка по цветам.'
    : found.length ? 'ИИ видит: ' + found.join(', ') : 'ИИ не смог точно распознать одежду на фото.';
  tips.innerHTML = `
    <li class="tip good" style="background:#2a2a2a;font-weight:bold;color:var(--gold);">🤖 ${text}</li>
    <li class="tip warn">→ Оценка гармонии считается по контрасту верха и низа фото.</li>
    <li class="tip plus">+ Чтобы добавить вещи в гардероб, используй кнопки в гардеробе.</li>`;
}

function updateAnalysis(score) {
  document.getElementById('score-value').textContent = score + '%';
  document.getElementById('progress-fill').style.width = score + '%';
  window._mirrorScore = score;
}

function saveOutfitToWardrobe() {
  if (!window.currentOutfitData) { alert('Сначала загрузи фото!'); return; }
  if (!db) { alert('База ещё загружается, попробуй через секунду.'); return; }
  const store = db.transaction(['items'], 'readwrite').objectStore('items');
  const req = store.add({ ...window.currentOutfitData });
  req.onsuccess = () => { alert('Образ сохранен в гардероб!'); goTo('screen-wardrobe'); renderWardrobe(); };
}
