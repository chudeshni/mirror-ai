// --- РАБОТА С КАПСУЛАМИ ---
let currentCapsuleId = null;
let selectedItemsForCapsule = [];

// --- СОЗДАНИЕ КАПСУЛЫ ---
function createCapsule() {
  const name = prompt('Название капсулы (например, "Дубай, 5 дней"):');
  if (!name) return;

  const transaction = db.transaction(['capsules'], 'readwrite');
  const store = transaction.objectStore('capsules');
  const capsule = { name: name, items: [] };
  
  const request = store.add(capsule);
  request.onsuccess = () => {
    renderCapsules();
    if (typeof tgEvent === 'function') tgEvent('capsule');
  };
}

// --- РЕНДЕР СПИСКА КАПСУЛ ---
function renderCapsules() {
  const list = document.getElementById('capsules-list');
  if (!list || !db) return;

  const transaction = db.transaction(['capsules'], 'readonly');
  const store = transaction.objectStore('capsules');
  const request = store.getAll();

  request.onsuccess = () => {
    const capsules = request.result;
    list.innerHTML = '';

    if (capsules.length === 0) {
      list.innerHTML = '<div style="text-align: center; color: #888; padding: 20px;">Капсул пока нет. Создай первую!</div>';
      return;
    }

    capsules.forEach(capsule => {
      const card = document.createElement('div');
      card.style.background = '#222';
      card.style.borderRadius = '12px';
      card.style.padding = '15px';
      card.style.border = '1px solid var(--gold)';
      card.style.cursor = 'pointer';
      
      const nameEl = document.createElement('div');
      nameEl.style.cssText = "font-family:'Playfair Display',serif;font-size:18px;color:var(--gold);margin-bottom:5px;";
      nameEl.textContent = capsule.name;
      const cnt = document.createElement('div');
      cnt.style.cssText = 'font-size:12px;color:#aaa;';
      cnt.textContent = 'Вещей в капсуле: ' + (capsule.items ? capsule.items.length : 0);
      card.append(nameEl, cnt);
      
      card.onclick = () => openCapsule(capsule.id);
      list.appendChild(card);
    });
  };
}

// --- ОТКРЫТИЕ КАПСУЛЫ ---
function openCapsule(id) {
  currentCapsuleId = id;
  goTo('screen-capsule-edit');
  renderCapsuleEditor();
}

// --- РЕНДЕР РЕДАКТОРА КАПСУЛЫ ---
function renderCapsuleEditor() {
  const grid = document.getElementById('capsule-wardrobe-grid');
  const title = document.getElementById('capsule-title');
  if (!grid) return;

  const capsuleTx = db.transaction(['capsules'], 'readonly');
  const capsuleStore = capsuleTx.objectStore('capsules');
  const capsuleReq = capsuleStore.get(currentCapsuleId);

  capsuleReq.onsuccess = () => {
    const capsule = capsuleReq.result;
    title.textContent = capsule.name;
    selectedItemsForCapsule = (capsule.items || []).map(i => typeof i === 'object' ? i.id : i);

    const itemsTx = db.transaction(['items'], 'readonly');
    const itemsStore = itemsTx.objectStore('items');
    const itemsReq = itemsStore.getAll();

    itemsReq.onsuccess = () => {
      const allItems = itemsReq.result;
      grid.innerHTML = '';

      if (allItems.length === 0) {
        grid.innerHTML = '<div style="text-align: center; color: #888; padding: 20px;">Гардероб пуст. Сначала добавь вещи!</div>';
        return;
      }

      allItems.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'item';
        
        if (selectedItemsForCapsule.includes(item.id)) {
          itemDiv.classList.add('selected');
        }

        const img = document.createElement('img');
        img.src = item.image;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '12px';

        itemDiv.appendChild(img);

        itemDiv.onclick = () => {
          toggleItemInCapsule(item);
          itemDiv.classList.toggle('selected');
        };

        grid.appendChild(itemDiv);
      });
    };
  };
}

// --- ВЫБОР/ОТМЕНА ВЕЩИ В КАПСУЛЕ ---
function toggleItemInCapsule(item) {
  const index = selectedItemsForCapsule.indexOf(item.id);
  if (index > -1) selectedItemsForCapsule.splice(index, 1);
  else selectedItemsForCapsule.push(item.id);
}

// --- СОХРАНЕНИЕ КАПСУЛЫ ---
function saveCapsuleItems() {
  const transaction = db.transaction(['capsules'], 'readwrite');
  const store = transaction.objectStore('capsules');
  
  const request = store.get(currentCapsuleId);
  request.onsuccess = () => {
    const capsule = request.result;
    capsule.items = selectedItemsForCapsule;
    
    const updateReq = store.put(capsule);
    updateReq.onsuccess = () => {
      alert('Капсула сохранена!');
      goTo('screen-capsules');
      renderCapsules();
    };
  };
}