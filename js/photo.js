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
const RU_ITEMS = [['trench coat','Тренч'],['windsor tie','Галстук'],['bow tie','Галстук'],['cloak','Верхняя одежда'],['poncho','Верхняя одежда'],['clog','Сабо'],['pajama','Брюки'],['t-shirt','Футболка'],['sweatshirt','Свитшот'],['jersey','Джемпер/футболка'],['jean','Джинсы'],['denim','Джинсы'],
  ['suit','Костюм'],['sneaker','Кроссовки'],['running shoe','Кроссовки'],['boot','Ботинки'],['loafer','Лоферы'],['sandal','Сандалии'],
  ['coat','Пальто'],['jacket','Куртка'],['blazer','Блейзер'],['dress','Платье'],['gown','Платье'],['skirt','Юбка'],['blouse','Блузка'],
  ['shirt','Рубашка'],['trouser','Брюки'],['pants','Брюки'],['short','Шорты'],['cardigan','Кардиган'],['pullover','Пуловер'],
  ['vest','Жилет'],['scarf','Шарф'],['belt','Ремень']];


// --- ИИ В БРАУЗЕРЕ (MobileNet): бесплатно, фото не покидает устройство ---
let _modelPromise = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('не загрузился ' + src.split('/').pop())); document.head.appendChild(s); });
}
function getModel() {
  if (!_modelPromise) {
    _modelPromise = (async () => {
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@3.11.0/dist/tf.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.0/dist/mobilenet.min.js');
      return mobilenet.load({ version: 1, alpha: 1.0 });
    })();
    _modelPromise.catch(() => { _modelPromise = null; });
  }
  return _modelPromise;
}

function extractItems(preds) {
  const found = [];
  if (!Array.isArray(preds)) return found;
  preds.forEach(p => {
    const hit = RU_ITEMS.find(([k]) => String(p.label || '').toLowerCase().includes(k));
    if (hit && (p.score || 0) > 0.02 && !found.includes(hit[1])) found.push(hit[1]);
  });
  return found;
}


// --- АВТО-ДОБАВЛЕНИЕ ВЕЩЕЙ В ГАРДЕРОБ: верх / низ / обувь ---
const SHOE_KEYS = ['sneaker', 'running shoe', 'boot', 'loafer', 'sandal', 'clog', 'shoe'];
const BOTTOM_KEYS = ['jean', 'denim', 'trouser', 'pants', 'short', 'skirt', 'pajama'];
function itemType(key) {
  return SHOE_KEYS.some(k => key.includes(k)) ? 'shoes' : BOTTOM_KEYS.some(k => key.includes(k)) ? 'bottom' : 'top';
}

// вырезает зону фото (доли высоты y0..y1, центральная часть по ширине)
function cropZone(img, y0, y1, x0 = 0.15, x1 = 0.85) {
  const sx = img.width * x0, sy = img.height * y0, sw = img.width * (x1 - x0), sh = img.height * (y1 - y0);
  const k = Math.min(1, 500 / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

// Ищем одежду по всему фото окнами разной высоты: что это — решает ИИ по названию,
// а где это лежит на фото — по окну, где уверенность выше всего. Полный рост не нужен.
async function autoAddItems(img, model, whole = []) {
  if (typeof db === 'undefined' || !db) return [];
  const wins = [[0, 1], [0.75, 1], [0.5, 0.75]];
  [0.4, 0.6].forEach(h => { for (let y = 0; y + h <= 1.001; y += 0.2) wins.push([y, y + h]); });

  const best = {};                                   // название -> лучшее окно
  for (const [y0, y1] of wins) {
    const preds = await model.classify(cropZone(img, y0, y1, 0.05, 0.95), 8);
    for (const p of preds) {
      const hit = RU_ITEMS.find(([k]) => p.className.toLowerCase().includes(k));
      if (!hit || p.probability < 0.04) continue;
      const type = itemType(hit[0]);
      // фильтр от случайных догадок: обувь — только из нижних окон и с высокой уверенностью,
      // остальное — если вещь видна и на всём фото, либо ИИ очень уверен
      const ok = type === 'shoes' ? (y0 >= 0.5 && p.probability >= 0.15)
        : ((whole.includes(hit[1]) && p.probability >= 0.08) || p.probability >= 0.25);
      if (!ok) continue;
      if (!best[hit[1]] || p.probability > best[hit[1]].p) best[hit[1]] = { type, p: p.probability, y0, y1 };
    }
  }

  const items = Object.entries(best).map(([name, v]) => ({ name, ...v }));
  if (best['Костюм'] && !items.some(i => i.type === 'bottom')) {   // костюм = пиджак + брюки
    const s = best['Костюм'];
    items.push({ name: 'Брюки (из костюма)', type: 'bottom', p: s.p, y0: (s.y0 + s.y1) / 2, y1: s.y1 });
  }
  items.sort((a, b) => b.p - a.p);

  const count = { top: 0, bottom: 0, shoes: 0 }, topP = {}, added = [];
  for (const it of items) {
    if (count[it.type] >= 2) continue;               // не больше двух вещей каждого типа
    if (count[it.type] === 0) topP[it.type] = it.p;  // вторая вещь — только если почти так же уверенно, как первая
    else if (it.p < 0.6 * topP[it.type]) continue;
    count[it.type]++;
    const color = getAverageColor(cropZone(img, it.y0, it.y1, 0.3, 0.7)), cn = colorNameRu(color);
    const label = it.name + (cn ? ' · ' + cn : '');
    addItemToDb(label, it.type, color, cropZone(img, it.y0, it.y1, 0.05, 0.95).toDataURL('image/jpeg', 0.85));
    added.push(label);
  }
  return added;
}


// --- ТОЧНОЕ ВЫДЕЛЕНИЕ ОДЕЖДЫ (SegFormer, работает в браузере; модель скачивается один раз) ---
let _segPromise = null;
function getSegmenter(onProgress) {
  if (!_segPromise) {
    _segPromise = (async () => {
      const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
      env.allowLocalModels = false;
      return pipeline('image-segmentation', 'Xenova/segformer_b2_clothes', { progress_callback: onProgress });
    })();
    _segPromise.catch(() => { _segPromise = null; });
  }
  return _segPromise;
}

const SEG_MAP = {
  'Upper-clothes': ['top', 'Верх'], 'Dress': ['top', 'Платье'],
  'Skirt': ['bottom', 'Юбка'], 'Pants': ['bottom', 'Брюки'],
  'Left-shoe': ['shoes', 'Обувь'], 'Right-shoe': ['shoes', 'Обувь']
};

// Возвращает [{type, name, color, image}] — вещи с прозрачным фоном и точным цветом по маске
async function segmentClothes(img, onProgress) {
  const seg = await getSegmenter(onProgress);
  const small = shrinkImage(img, 512, 0.9);
  const out = await seg(small);
  const base = await loadImg(small);
  const W = base.width, H = base.height;
  const c0 = document.createElement('canvas'); c0.width = W; c0.height = H;
  const x0 = c0.getContext('2d'); x0.drawImage(base, 0, 0);
  const px = x0.getImageData(0, 0, W, H).data;

  const groups = {};                                   // "тип|название" -> маска W*H
  for (const o of out) {
    const m = SEG_MAP[o.label];
    if (!m) continue;
    const key = m[0] + '|' + m[1];
    const g = groups[key] || (groups[key] = new Uint8Array(W * H));
    const mw = o.mask.width, mh = o.mask.height, ch = o.mask.channels || 1, md = o.mask.data;
    for (let y = 0; y < H; y++) {
      const my = Math.min(mh - 1, Math.floor(y * mh / H));
      for (let x = 0; x < W; x++) {
        const mx = Math.min(mw - 1, Math.floor(x * mw / W));
        if (md[(my * mw + mx) * ch] > 127) g[y * W + x] = 1;
      }
    }
  }

  const items = [];
  for (const [key, g] of Object.entries(groups)) {
    const [type, name] = key.split('|');
    let area = 0, minX = W, minY = H, maxX = 0, maxY = 0, r = 0, gr = 0, b = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!g[y * W + x]) continue;
      const i = (y * W + x) * 4;
      area++; r += px[i]; gr += px[i + 1]; b += px[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (area < W * H * 0.015) continue;                // слишком мелкие кусочки — шум
    const color = `rgb(${Math.round(r / area)}, ${Math.round(gr / area)}, ${Math.round(b / area)})`;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const c = document.createElement('canvas'); c.width = bw; c.height = bh;
    const ctx = c.getContext('2d'), id = ctx.createImageData(bw, bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const si = ((minY + y) * W + (minX + x)), di = (y * bw + x) * 4;
      id.data[di] = px[si * 4]; id.data[di + 1] = px[si * 4 + 1]; id.data[di + 2] = px[si * 4 + 2];
      id.data[di + 3] = g[si] ? 255 : 0;
    }
    ctx.putImageData(id, 0, 0);
    const cn = colorNameRu(color);
    items.push({ type, name: name + (cn ? ' · ' + cn : ''), color, image: c.toDataURL('image/png') });
  }
  const order = { top: 0, bottom: 1, shoes: 2 };
  return items.sort((p, q) => order[p.type] - order[q.type]);
}

function harmonyFromItems(list) {
  const cs = list.map(i => i.color);
  let pairs = 0, close = 0;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { pairs++; if (colorDistance(cs[i], cs[j]) < 60) close++; }
  let score = 50 + (pairs && close === pairs ? 30 : close ? 20 : 10);
  score += Math.min(10, cs.filter(c => ['black', 'white', 'gray'].includes(colorFamily(c))).length * 5);
  return Math.min(95, score);
}

function harmonyFromPhoto(img) {
  const c = document.createElement('canvas'); c.width = c.height = 100;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 100, 100);
  const avg = d => { let r = 0, g = 0, b = 0; const n = d.length / 4; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; } return `rgb(${Math.round(r/n)},${Math.round(g/n)},${Math.round(b/n)})`; };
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

  let found = [], failed = false, errMsg = '', model = null, added = [], seg = null;
  const progress = p => {
    if (p && p.status === 'progress' && p.total) tips.innerHTML = '<li class="tip warn" style="text-align:center;">🧠 Загружаю ИИ-модель одежды (один раз)… ' + Math.round(p.progress) + '%</li>';
  };
  try {                                                // 1) точное выделение одежды
    tips.innerHTML = '<li class="tip warn" style="text-align:center;">🧠 Загружаю ИИ-модель одежды (первый раз — несколько десятков МБ)…</li>';
    seg = await segmentClothes(img, progress);
  } catch (e) { console.warn('Сегментация недоступна, включаю запасной ИИ:', e); }

  if (seg) {
    found = seg.map(x => x.name.split(' · ')[0]);
    if (seg.length >= 2) updateAnalysis(harmonyFromItems(seg));
    seg.forEach(x => { if (typeof db !== 'undefined' && db) addItemToDb(x.name, x.type, x.color, x.image); });
    added = db ? seg.map(x => x.name) : [];
  } else {                                             // 2) запасной вариант: MobileNet
    try {
      tips.innerHTML = '<li class="tip warn" style="text-align:center;">🧠 Загружаю запасную ИИ-модель…</li>';
      model = await getModel();
      const preds = (await model.classify(img, 10)).map(p => ({ label: p.className, score: p.probability }));
      found = extractItems(preds);
    } catch (e) { console.error('Ошибка анализа:', e); failed = true; errMsg = e.message || String(e); }
    if (model && found.length) {
      try { added = await autoAddItems(img, model, found); } catch (e) { console.error('Авто-добавление:', e); }
    }
  }

  const text = failed ? `Не удалось запустить ИИ в браузере (${errMsg}) — показана только оценка по цветам.`
    : found.length ? (seg ? 'ИИ нашёл на фото: ' : 'ИИ видит: ') + found.join(', ') : 'ИИ не смог точно распознать одежду на фото.';
  tips.innerHTML = `
    <li class="tip good" style="background:#2a2a2a;font-weight:bold;color:var(--gold);">🤖 ${text}</li>
    <li class="tip warn">→ ${seg && seg.length >= 2 ? 'Оценка гармонии считается по цветам найденных вещей.' : 'Оценка гармонии считается по контрасту верха и низа фото.'}</li>
    <li class="tip plus">${added.length ? '➕ Добавлено в гардероб: ' + added.join(', ') + '. Если что-то определилось неточно — удали вещь (✕) в гардеробе.' : '+ Вещи не добавлены: на фото не нашлось одежды.'}</li>`;
  if (typeof tgEvent === 'function') tgEvent('photo');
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
