/* ===== MIRROR AI — Стильный двойник 2.0 =====
   Чистый JS, без зависимостей. Состояние живёт в localStorage. */
(function () {
  'use strict';

  const KEY  = 'mirror_ai_pet_v2';
  const HOUR = 3600 * 1000;
  const DAY  = 24 * HOUR;

  const QUEST_POOL = [
    { id: 'look_any',   title: 'Собери любой лук в гардеробе',    xp: 20 },
    { id: 'look_mono',  title: 'Создай монохромный лук',          xp: 30 },
    { id: 'photo',      title: 'Проанализируй образ по фото',     xp: 25 },
    { id: 'add_item',   title: 'Добавь новую вещь в гардероб',    xp: 15 },
    { id: 'look_party', title: 'Собери образ для вечеринки',      xp: 25 },
    { id: 'card',       title: 'Сохрани карточку стиля',          xp: 15 },
  ];

  const STAGES = [
    { xp: 0,   title: 'Простак',         avatar: '🧍' },
    { xp: 100, title: 'Стилист-стажёр',  avatar: '🎽' },
    { xp: 250, title: 'Модный блогер',   avatar: '👔' },
    { xp: 450, title: 'Трендсеттер',     avatar: '🕶️' },
    { xp: 700, title: 'Икона стиля',     avatar: '👑' },
  ];

  const PHRASES = {
    happy: ['Я в восторге от твоего вкуса!', 'Так держать — стиль растёт!'],
    ok:    ['Неплохо, но мне хочется большего…', 'Собери мне новый лук?'],
    sad:   ['Мой стиль тает… потренируй меня!', 'Мне грустно без новых образов'],
  };

  let state = null;

  /* ---------- утилиты ---------- */
  const pad = n => String(n).padStart(2, '0');
  const dayStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dayStr(new Date());
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  function stageOf() {
    let s = STAGES[0];
    for (const st of STAGES) if (state.xp >= st.xp) s = st;
    return s;
  }
  function nextStage() { return STAGES.find(st => st.xp > state.xp) || null; }

  /* ---------- задания дня: детерминированные по дате ---------- */
  function questsForToday() {
    let h = 7;
    for (const ch of today()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pool = QUEST_POOL.slice();
    const out = [];
    while (out.length < 3 && pool.length) {
      h = (h * 1103515245 + 12345) >>> 0;
      out.push(pool.splice(h % pool.length, 1)[0]);
    }
    return out;
  }

  /* ---------- состояние ---------- */
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ignore */ }
    const now = Date.now();
    if (!s || typeof s.xp !== 'number') {
      s = { xp: 0, style: 70, name: 'Двойник', lastSeen: now, lastPat: 0, streak: 0, lastStreakDay: null, done: {} };
    }
    // «стиль тает» со временем: −2 очка за каждые 3 часа разлуки
    const hours = Math.max(0, (now - (s.lastSeen || now)) / HOUR);
    s.style = Math.max(0, Math.round(s.style - Math.floor(hours / 3) * 2));
    s.lastSeen = now;
    state = s;
    save();
  }

  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

  /* ---------- действия ---------- */
  function complete(questId) {
    const t = today();
    state.done[t] = state.done[t] || [];
    if (state.done[t].includes(questId)) return false;

    const prevStage = stageOf();
    const quest = QUEST_POOL.find(q => q.id === questId);
    state.xp += quest ? quest.xp : 20;
    state.style = Math.min(100, state.style + 10);

    if (state.lastStreakDay !== t) {
      const yest = dayStr(new Date(Date.now() - DAY));
      state.streak = state.lastStreakDay === yest ? state.streak + 1 : 1;
      state.lastStreakDay = t;
    }

    state.done[t].push(questId);
    save();

    const newStage = stageOf();
    if (newStage !== prevStage) levelUpToast(newStage);
    render();
    return true;
  }

  function pat() {
    if (Date.now() - state.lastPat < 60000) return; // не чаще раза в минуту
    state.lastPat = Date.now();
    state.style = Math.min(100, state.style + 2);
    save();
    render();
    say(pick(PHRASES[state.style >= 70 ? 'happy' : 'ok']));
  }

  function rename() {
    const name = prompt('Как назовём двойника?', state.name);
    if (name && name.trim()) { state.name = name.trim().slice(0, 20); save(); render(); }
  }

  /* ---------- визуал ---------- */
  function mood() {
    return state.style >= 70 ? 'happy' : state.style >= 40 ? 'ok' : 'sad';
  }

  function say(text) {
    const el = document.getElementById('tg-say');
    if (el) el.textContent = '«' + text + '»';
  }

  function levelUpToast(stage) {
    const t = document.createElement('div');
    t.className = 'tg-toast';
    t.textContent = '🎉 ' + state.name + ' вырос до статуса «' + stage.title + '»!';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  function render() {
    const root = document.getElementById('tamagotchi-root');
    if (!root) return;

    const st = stageOf();
    const next = nextStage();
    const quests = questsForToday();
    const done = state.done[today()] || [];
    const toNext = next
      ? Math.min(100, Math.round((state.xp - st.xp) / (next.xp - st.xp) * 100))
      : 100;

    root.innerHTML = `
      <div class="tg-card">
        <div class="tg-head">
          <div class="tg-avatar" id="tg-avatar" title="Нажми, чтобы похвалить">${st.avatar}</div>
          <div class="tg-info">
            <div class="tg-name">${state.name} <span class="tg-edit">✏️</span></div>
            <div class="tg-level">Уровень ${STAGES.indexOf(st) + 1} · ${st.title}</div>
            <div class="tg-bar"><i style="width:${toNext}%"></i></div>
          </div>
        </div>
        <div class="tg-stats">
          <div class="tg-stat">Стиль<b>${state.style}%</b><span class="tg-bar"><i style="width:${state.style}%"></i></span></div>
          <div class="tg-stat">Серия<b>${state.streak} 🔥</b><span class="tg-sub">дней подряд</span></div>
        </div>
        <div class="tg-say" id="tg-say">«${pick(PHRASES[mood()])}»</div>
        <div class="tg-quests">
          <div class="tg-quests-title">Задания дня</div>
          ${quests.map(q => {
            const isDone = done.includes(q.id);
            return `<button class="tg-quest ${isDone ? 'tg-done' : ''}" data-quest="${q.id}" ${isDone ? 'disabled' : ''}>
                      ${isDone ? '✓ ' : ''}${q.title} <b>+${q.xp} XP</b>
                    </button>`;
          }).join('')}
        </div>
      </div>`;

    root.querySelector('#tg-avatar').addEventListener('click', pat);
    root.querySelector('.tg-edit').addEventListener('click', rename);
    root.querySelectorAll('.tg-quest').forEach(btn =>
      btn.addEventListener('click', () => complete(btn.dataset.quest)));
  }

  /* ---------- запуск ---------- */
  load();
  render();
  setInterval(save, 60000); // питомец «живёт», пока открыто приложение

  window.MirrorPet = { complete, pat, rename, state: () => state };
})();
