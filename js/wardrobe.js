// --- ИНИЦИАЛИЗАЦИЯ БАЗЫ ДАННЫХ (IndexedDB) ---
const DB_NAME = 'MirrorWardrobeDB';
const DB_VERSION = 2; // 2: гарантирует наличие хранилища capsules у старых пользователей
let db;
let currentFilter = 'all'; 
let currentColorFilter = 'all'; 
let searchQuery = ''; 

const dbRequest = indexedDB.open(DB_NAME, DB_VERSION);

dbRequest.onupgradeneeded = (e) => {
  db = e.target.result;
  if (!db.objectStoreNames.contains('items')) {
    db.createObjectStore('items', { keyPath: 'id', autoIncrement: true });
  }
  if (!db.objectStoreNames.contains('capsules')) {
    db.createObjectStore('capsules', { keyPath: 'id', autoIncrement: true });
  }
};

dbRequest.onsuccess = (e) => {
  db = e.target.result;
  renderWardrobe();
};

dbRequest.onerror = (e) => {
  console.error('Ошибка при открытии IndexedDB', e);
};

// --- ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ---
let currentOccasion = 'work';
let outfit = { top: null, bottom: null, shoes: null }; 
let wardrobeItems = []; 

// --- ФИЛЬТРЫ И ПОИСК ---
document.addEventListener('DOMContentLoaded', () => {
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => {
        b.style.background = 'transparent';
        b.style.color = 'var(--gold)';
        b.classList.remove('active');
      });
      btn.style.background = 'var(--gold)';
      btn.style.color = 'var(--graphite)';
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderWardrobe();
    });
  });

  const colorFilterBtns = document.querySelectorAll('.color-filter-btn');
  colorFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      colorFilterBtns.forEach(b => {
        b.style.background = 'transparent';
        b.style.color = 'var(--gold)';
        b.classList.remove('active');
      });
      btn.style.background = 'var(--gold)';
      btn.style.color = 'var(--graphite)';
      btn.classList.add('active');
      currentColorFilter = btn.dataset.color;
      renderWardrobe();
    });
  });

  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.toLowerCase();
      renderWardrobe();
    });
  }
});

// --- РЕНДЕР ГАРДЕРОБА ---
function renderWardrobe() {
  const grid = document.getElementById('wardrobe-grid');
  if (!grid || !db) return;

  const transaction = db.transaction(['items'], 'readonly');
  const store = transaction.objectStore('items');
  const request = store.getAll();

  request.onsuccess = () => {
    wardrobeItems = request.result;
    grid.innerHTML = ''; 

    if (wardrobeItems.length === 0) {
      grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #888; padding: 20px; line-height: 1.5;">Гардероб пока пуст.<br>Загрузи фото образа — ИИ сам найдёт вещи.<br><button class="btn primary" style="margin-top: 14px;" onclick="goTo(\'screen-start\')">📸 Загрузить фото</button></div>';
      return;
    }

    let filteredItems = wardrobeItems;

    if (currentFilter !== 'all') {
      filteredItems = filteredItems.filter(item => item.type === currentFilter);
    }

    if (currentColorFilter !== 'all') {
      filteredItems = filteredItems.filter(item => colorFamily(item.color) === currentColorFilter);
    }

    if (searchQuery) {
      filteredItems = filteredItems.filter(item => item.name.toLowerCase().includes(searchQuery));
    }

    if (filteredItems.length === 0) {
      grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #888; padding: 20px;">Ничего не найдено. Добавьте вещи!</div>';
      return;
    }

    filteredItems.forEach(item => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'item';
      itemDiv.style.position = 'relative';
      
      if (
        (outfit.top && outfit.top.id === item.id) ||
        (outfit.bottom && outfit.bottom.id === item.id) ||
        (outfit.shoes && outfit.shoes.id === item.id)
      ) {
        itemDiv.classList.add('selected');
      }
      
      const img = document.createElement('img');
      img.src = item.image;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.borderRadius = '12px';
      
      itemDiv.appendChild(img);

      // Кнопка удаления
      const delBtn = document.createElement('div');
      delBtn.innerHTML = '×';
      delBtn.className = 'delete-btn';
      delBtn.onclick = (e) => {
        e.stopPropagation();
        deleteItem(item.id);
      };
      itemDiv.appendChild(delBtn);

      // Кнопка поиска
      const searchBtn = document.createElement('button');
      searchBtn.innerHTML = '🔍';
      searchBtn.style.position = 'absolute';
      searchBtn.style.bottom = '5px';
      searchBtn.style.right = '5px';
      searchBtn.style.background = 'rgba(26, 26, 26, 0.8)';
      searchBtn.style.border = '1px solid var(--gold)';
      searchBtn.style.color = 'white';
      searchBtn.style.borderRadius = '50%';
      searchBtn.style.width = '28px';
      searchBtn.style.height = '28px';
      searchBtn.style.cursor = 'pointer';
      searchBtn.style.display = 'flex';
      searchBtn.style.alignItems = 'center';
      searchBtn.style.justifyContent = 'center';
      searchBtn.style.fontSize = '12px';
      searchBtn.style.zIndex = '10';
      
      searchBtn.onclick = (e) => {
        e.stopPropagation(); 
        searchSimilarItem(item.image);
      };
      itemDiv.appendChild(searchBtn);

      // Кнопка магазина (Где купить?)
      const shopBtn = document.createElement('button');
      shopBtn.innerHTML = '🛒';
      shopBtn.style.position = 'absolute';
      shopBtn.style.bottom = '5px';
      shopBtn.style.left = '5px';
      shopBtn.style.background = 'rgba(26, 26, 26, 0.8)';
      shopBtn.style.border = '1px solid var(--gold)';
      shopBtn.style.color = 'white';
      shopBtn.style.borderRadius = '50%';
      shopBtn.style.width = '28px';
      shopBtn.style.height = '28px';
      shopBtn.style.cursor = 'pointer';
      shopBtn.style.display = 'flex';
      shopBtn.style.alignItems = 'center';
      shopBtn.style.justifyContent = 'center';
      shopBtn.style.fontSize = '12px';
      shopBtn.style.zIndex = '10';
      
      shopBtn.onclick = (e) => {
        e.stopPropagation();
        findShopForItem(item);
      };
      itemDiv.appendChild(shopBtn);
      
      itemDiv.onclick = () => {
        if (item.type === 'look') {            // сохранённое фото образа — просто показываем
          document.getElementById('user-photo').src = item.image;
          goTo('screen-analysis');
          return;
        }
        outfit[item.type] = item;
        renderWardrobe();
        updateOutfitSlots();
      };

      grid.appendChild(itemDiv);
    });
  };
}

// --- ОЧИСТКА ВСЕГО ГАРДЕРОБА ---
function clearWardrobe() {
  if (!confirm('Удалить ВСЕ вещи из гардероба? Капсулы тоже опустеют.')) return;
  const tx = db.transaction(['items', 'capsules'], 'readwrite');
  tx.objectStore('items').clear();
  const cs = tx.objectStore('capsules');
  cs.getAll().onsuccess = e => e.target.result.forEach(c => { c.items = []; cs.put(c); });
  outfit = { top: null, bottom: null, shoes: null };
  tx.oncomplete = () => { renderWardrobe(); updateOutfitSlots(); };
}

// --- УДАЛЕНИЕ ВЕЩИ ---
function deleteItem(id) {
  if (!confirm('Точно удалить эту вещь из гардероба?')) return;
  const tx = db.transaction(['items', 'capsules'], 'readwrite');
  tx.objectStore('items').delete(id);
  const cs = tx.objectStore('capsules');
  cs.getAll().onsuccess = e => e.target.result.forEach(c => {
    const ids = (c.items || []).map(i => typeof i === 'object' ? i.id : i);
    if (ids.includes(id)) { c.items = ids.filter(x => x !== id); cs.put(c); }
  });
  ['top', 'bottom', 'shoes'].forEach(k => { if (outfit[k] && outfit[k].id === id) outfit[k] = null; });
  tx.oncomplete = () => { renderWardrobe(); updateOutfitSlots(); };
}

// --- ПОИСК ПОХОЖЕЙ ВЕЩИ (ЯНДЕКС) ---
function searchSimilarItem(imageDataUrl) {
  const link = document.createElement('a');
  link.download = 'mirror-item-search.jpg';
  link.href = imageDataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    const userConfirmed = confirm(
      'Фото вещи сохранено в загрузки! 📸\n\n' +
      'Сейчас откроется Яндекс.Картинки. Нажмите на иконку фотоаппарата 📷 и загрузите сохраненное фото, чтобы найти эту вещь или похожие в магазинах.\n\n' +
      'Нажмите ОК, чтобы продолжить.'
    );
    
    if (userConfirmed) {
      window.open('https://yandex.ru/images/', '_blank');
    }
  }, 500);
}

// --- ПОИСК МАГАЗИНА ДЛЯ ВЕЩИ (ссылки строятся на клиенте, бэкенд не нужен) ---
function findShopForItem(item) {
  const noun = { top: 'кофта', bottom: 'брюки', shoes: 'обувь' }[item.type] || 'одежда';
  const q = encodeURIComponent((noun + ' ' + colorNameRu(item.color)).trim());
  const shops = [
    ['Wildberries', `https://www.wildberries.ru/catalog/0/search.aspx?search=${q}`],
    ['Lamoda', `https://www.lamoda.ru/catalogsearch/result/?q=${q}`],
    ['Ozon', `https://www.ozon.ru/search/?text=${q}`],
    ['ASOS', `https://www.asos.com/search/?q=${q}`]
  ];
  const list = shops.map((s, i) => `${i + 1}. ${s[0]}`).join('\n');
  const n = parseInt(prompt('Где искать похожее?\n' + list + '\n\nВведи номер магазина:', '1'), 10);
  if (shops[n - 1]) window.open(shops[n - 1][1], '_blank');
}

// --- ОБНОВЛЕНИЕ ХОЛСТА ---
function updateOutfitSlots() {
  const topImg = document.getElementById('canvas-top');
  const bottomImg = document.getElementById('canvas-bottom');
  const shoesImg = document.getElementById('canvas-shoes');
  const hint = document.getElementById('canvas-hint');

  let hasItems = false;

  if (outfit.top) {
    topImg.src = outfit.top.image;
    topImg.style.display = 'block';
    hasItems = true;
  } else {
    topImg.style.display = 'none';
  }

  if (outfit.bottom) {
    bottomImg.src = outfit.bottom.image;
    bottomImg.style.display = 'block';
    hasItems = true;
  } else {
    bottomImg.style.display = 'none';
  }

  if (outfit.shoes) {
    shoesImg.src = outfit.shoes.image;
    shoesImg.style.display = 'block';
    hasItems = true;
  } else {
    shoesImg.style.display = 'none';
  }

  if (hint) {
    hint.style.display = hasItems ? 'none' : 'block';
  }
}

// --- СМЕНА ПОВОДА ---
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentOccasion = chip.dataset.occasion;
  });
});

// --- ОЦЕНКА СОЧЕТАНИЯ ---
function scoreOutfit(t, b, s) {
  let score = 50, reason = 'Нейтральное сочетание';
  const close = (x, y) => colorDistance(x.color, y.color) < 60;
  const pairs = [close(t, b), close(b, s), close(t, s)].filter(Boolean).length;
  if (pairs === 3) { score += 30; reason = 'Идеальный монохром'; }
  else if (pairs >= 1) { score += 20; reason = 'Гармоничный контраст'; }
  else { score += 10; }
  const neutral = x => ['black', 'white', 'gray'].includes(colorFamily(x.color));
  if ([t, b, s].filter(neutral).length >= 2) score += 5;
  if (currentOccasion === 'work' && [t, b].some(x => colorFamily(x.color) === 'black')) { score += 10; reason = 'Строгий деловой стиль'; }
  return { score: Math.min(95, score), reason };
}

// --- УМНЫЙ ПОДБОР ЛУКА ---
function generateSmartOutfit() {
  const pick = type => wardrobeItems.filter(i => i.type === type);
  const tops = pick('top'), bottoms = pick('bottom'), shoes = pick('shoes');
  if (!tops.length || !bottoms.length || !shoes.length) {
    alert('Для подбора нужно иметь хотя бы по одной вещи в каждой категории (верх, низ, обувь)!');
    return;
  }
  let best = null;
  tops.forEach(t => bottoms.forEach(b => shoes.forEach(s => {
    const r = scoreOutfit(t, b, s);
    if (!best || r.score > best.score) best = { ...r, combo: { top: t, bottom: b, shoes: s } };
  })));
  outfit = best.combo;
  renderWardrobe();
  updateOutfitSlots();
  document.getElementById('outfit-result').textContent = `✨ Стилист рекомендует: Гармония ${best.score}%. ${best.reason}.`;
  window._outfitScore = window._mirrorScore = best.score;
  if (typeof tgEvent === 'function') tgEvent('evaluate', { score: best.score });
}

// --- ОЦЕНКА ---
function evaluateOutfit() {
  const result = document.getElementById('outfit-result');
  if (!outfit.top || !outfit.bottom || !outfit.shoes) {
    result.textContent = 'Заполни все три слота: верх, низ, обувь.';
    return;
  }
  const { score } = scoreOutfit(outfit.top, outfit.bottom, outfit.shoes);
  const tail = currentOccasion === 'work' ? 'Строго и стильно для работы.' : currentOccasion === 'date' ? 'Романтично и уверенно.' : 'Ярко для вечеринки.';
  result.textContent = score > 75 ? `Отлично! Гармония ${score}%. ${tail}`
    : score > 60 ? `Хорошо! Гармония ${score}%. Попробуй добавить аксессуар для завершённости.`
    : `Неплохо (${score}%), но есть куда расти. Попробуй монохром или более контрастную обувь.`;
  window._outfitScore = window._mirrorScore = score;
  if (typeof tgEvent === 'function') tgEvent('evaluate', { score });
}

// --- ДОБАВЛЕНИЕ ВЕЩИ ---
function addItemToDb(name, type, color, image) {
  const tx = db.transaction(['items'], 'readwrite');
  tx.objectStore('items').add({ name, type, color, image });
  tx.oncomplete = () => { renderWardrobe(); if (typeof tgEvent === 'function') tgEvent('item'); };
}

function addFromCamera() {
  const input = document.getElementById('wardrobe-upload');
  input.onchange = (e) => {
    const file = e.target.files[0];
    input.value = '';                      // чтобы можно было выбрать тот же файл ещё раз
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const type = askType();
        if (!type) { alert('Нужно ввести top, bottom или shoes.'); return; }
        addItemToDb('Моя вещь', type, getAverageColor(img), shrinkImage(img));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
  input.click();
}

function addFromInternet() {
  const url = prompt('Вставьте ссылку на картинку из интернета:');
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) { alert('Нужна ссылка, начинающаяся с http:// или https://'); return; }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const type = askType();
    if (!type) { alert('Нужно ввести top, bottom или shoes.'); return; }
    try { addItemToDb('Вещь из интернета', type, getAverageColor(img), shrinkImage(img)); }
    catch (e) { alert('Сайт не разрешает копировать эту картинку. Скачай её и добавь через «Своя вещь».'); }
  };
  img.onerror = () => alert('Не удалось загрузить картинку (многие сайты это запрещают). Скачай её на устройство и добавь через «Своя вещь».');
  img.src = url;
}

// --- СОХРАНЕНИЕ ОБРАЗА КАК КАРТИНКИ ---
function saveOutfitToGallery() {
  if (!outfit.top || !outfit.bottom || !outfit.shoes) {
    alert('Сначала собери лук из всех трех вещей (верх, низ, обувь)!');
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1A1A1A';
  ctx.fillRect(0, 0, 600, 800);

  ctx.strokeStyle = '#C9A96E';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 560, 760);

  ctx.fillStyle = '#C9A96E';
  ctx.font = 'bold 36px serif';
  ctx.textAlign = 'center';
  ctx.fillText('МОЙ ОБРАЗ', 300, 80);

  const imgTop = new Image();
  const imgBottom = new Image();
  const imgShoes = new Image();

  imgTop.src = outfit.top.image;
  imgBottom.src = outfit.bottom.image;
  imgShoes.src = outfit.shoes.image;

  let loadedCount = 0;
  const onImageLoad = () => {
    loadedCount++;
    if (loadedCount === 3) {
      const fit = (im, x, y, bw, bh) => { const k = Math.min(bw / im.width, bh / im.height); const w = im.width * k, h = im.height * k; ctx.drawImage(im, x + (bw - w) / 2, y + (bh - h) / 2, w, h); };
      fit(imgTop, 150, 120, 300, 200);
      fit(imgBottom, 150, 340, 300, 200);
      fit(imgShoes, 200, 560, 200, 150);

      ctx.fillStyle = '#F5F0E8';
      ctx.font = '18px sans-serif';
      ctx.fillText('MIRROR AI — Твой стиль. Твои правила.', 300, 760);

      const link = document.createElement('a');
      link.download = 'my-outfit.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      if (typeof tgEvent === 'function') tgEvent('save');
      
      alert('Образ сохранен в галерею!');
    }
  };

  imgTop.onload = onImageLoad;
  imgBottom.onload = onImageLoad;
  imgShoes.onload = onImageLoad;
  [imgTop, imgBottom, imgShoes].forEach(i => i.onerror = () => alert('Не удалось собрать картинку.'));
}
// --- ПОДБОР ЛУКА: ИДЕИ ИЗ ИНТЕРНЕТА ---
const OCCASION_RU = { work: 'на работу', date: 'на свидание', party: 'на вечеринку' };
const GENERIC_NAMES = ['Моя вещь', 'Вещь из интернета', 'Мой образ', 'Верх', 'Низ', 'Обувь'];

// Запрос строится из повода и вещей: сначала из выбранных в луке, иначе из последних добавленных
function buildOutfitQuery() {
  const all = typeof wardrobeItems !== 'undefined' ? wardrobeItems : [];
  const picked = ['top', 'bottom', 'shoes'].map(k => outfit[k]).filter(Boolean);
  const src = picked.length ? picked : all.filter(i => i.type !== 'look').slice(-2);
  const words = src.map(i => {
    const [rawName, color] = String(i.name || '').split(' · ');
    const name = (rawName || '').replace(/\(.*?\)/g, '').trim();
    if (!name || GENERIC_NAMES.some(g => name.startsWith(g))) return '';
    return ((color || '') + ' ' + name).trim().toLowerCase();
  }).filter(Boolean);
  let gender = '';
  try { gender = localStorage.getItem('mirror_gender') || ''; } catch (e) {}
  return [gender ? gender + ' образ' : 'образ', OCCASION_RU[currentOccasion] || '', ...words].join(' ').replace(/\s+/g, ' ').trim();
}

function findOutfitIdeas() {
  const old = document.getElementById('ideas-modal');
  if (old) old.remove();
  const m = document.createElement('div');
  m.id = 'ideas-modal';
  m.className = 'modal';
  m.innerHTML = `
    <div style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:12px;">
      <h2 style="text-align:center;">Идеи образов</h2>
      <input id="ideas-query" type="text" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--gold);background:#222;color:#fff;font-family:'Inter',sans-serif;font-size:14px;">
      <div style="font-size:12px;color:var(--powder);text-align:center;">Поправь запрос, если нужно — например, добавь «женский» или «мужской».</div>
      <button class="btn primary" data-s="pin">Pinterest</button>
      <button class="btn secondary" data-s="g">Google Картинки</button>
      <button class="btn secondary" data-s="ya">Яндекс Картинки</button>
      <button class="btn ghost" data-close="1">Закрыть</button>
    </div>`;
  document.body.appendChild(m);
  m.querySelector('#ideas-query').value = buildOutfitQuery();

  const engines = {
    pin: q => `https://www.pinterest.com/search/pins/?q=${q}`,
    g: q => `https://www.google.com/search?tbm=isch&q=${q}`,
    ya: q => `https://yandex.ru/images/search?text=${q}`
  };
  m.onclick = e => {
    const s = e.target.dataset && e.target.dataset.s;
    if (s) {
      const q = encodeURIComponent(m.querySelector('#ideas-query').value.trim());
      window.open(engines[s](q), '_blank', 'noopener');
      if (typeof tgEvent === 'function') tgEvent('ideas');
    } else if (e.target === m || (e.target.dataset && e.target.dataset.close)) {
      m.remove();
    }
  };
}
