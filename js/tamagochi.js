// ===== ТАМАГОЧИ 2.0: опыт, уровни, серия дней и ежедневные задания, которые засчитываются сами =====
const TG_KEY = 'mirror_tg';
const TG_AVATARS = ['👚', '👗', '👔', '🧥', '👘', '🥻', '👑'];
const TG_TITLES = ['Новичок', 'Любитель', 'Модник', 'Стилист', 'Эксперт', 'Икона стиля', 'Легенда'];
const TG_POOL = [
  { id: 'photo',   text: 'Загрузи фото образа',            xp: 20, event: 'photo',    go: 'screen-start' },
  { id: 'item',    text: 'Добавь вещь в гардероб',         xp: 15, event: 'item',     go: 'screen-wardrobe' },
  { id: 'eval',    text: 'Оцени свой лук',                 xp: 20, event: 'evaluate', go: 'screen-wardrobe' },
  { id: 'good',    text: 'Собери лук на 80%+',             xp: 30, event: 'evaluate', test: d => d.score >= 80, go: 'screen-wardrobe' },
  { id: 'capsule', text: 'Создай капсулу',                 xp: 25, event: 'capsule',  go: 'screen-capsules' },
  { id: 'ideas',   text: 'Найди вдохновение в интернете',  xp: 15, event: 'ideas',    go: 'screen-wardrobe' },
  { id: 'save',    text: 'Сохрани образ картинкой',        xp: 15, event: 'save',     go: 'screen-wardrobe' },
  { id: 'perfect', text: 'Идеальный лук: 90%+',            xp: 40, event: 'evaluate', test: d => d.score >= 90, go: 'screen-wardrobe' }
];
const TG_SAY = {
  happy: ['Сегодня мы в ударе! ✨', 'Стиль — это ты, а я рядом.', 'Какой образ соберём?'],
  ok:    ['Давай обновим гардероб?', 'Выполним задание дня?', 'Я скучала по твоим образам.'],
  sad:   ['Я заскучала… загляни ко мне 🥺', 'Серия под угрозой — выполни задание!', 'Мне нужен новый лук!']
};

const tgDay = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const tgYesterday = () => tgDay(new Date(Date.now() - 86400000));
const tgLevel = st => Math.floor(st.xp / 100) + 1;

function tgLoad() {
  let st = null;
  try { st = JSON.parse(localStorage.getItem(TG_KEY)); } catch (e) {}
  if (!st) {                                           // перенос уровня из старой версии
    const lvl = parseInt(localStorage.getItem('mirror_level') || '1', 10) || 1;
    st = { name: 'Стиль', xp: Math.max(0, (lvl - 1) * 100), streak: 0, lastDay: '', day: '', done: {} };
  }
  if (st.day !== tgDay()) { st.day = tgDay(); st.done = {}; }
  return st;
}
function tgSave(st) {
  try { localStorage.setItem(TG_KEY, JSON.stringify(st)); localStorage.setItem('mirror_level', String(tgLevel(st))); } catch (e) {}
}
// три задания дня: меняются каждый день, всегда разные
function tgQuests() {
  const d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  return [0, 3, 6].map(k => TG_POOL[(d + k) % TG_POOL.length]);
}
const tgStreak = st => (st.lastDay === tgDay() || st.lastDay === tgYesterday()) ? st.streak : 0;
const tgMood = st => st.lastDay === tgDay() ? 'happy' : (!st.lastDay || st.lastDay === tgYesterday()) ? 'ok' : 'sad';
const tgPick = arr => arr[Math.floor(Math.random() * arr.length)];
window.tgAvatar = () => TG_AVATARS[Math.min(tgLevel(tgLoad()) - 1, TG_AVATARS.length - 1)];

function tgToast(msg) {
  const t = document.createElement('div');
  t.className = 'tg-toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// Вызывается из остальных частей приложения: tgEvent('photo'), tgEvent('evaluate', {score})
function tgEvent(name, data = {}) {
  const st = tgLoad(), before = tgLevel(st);
  let gained = 0; const names = [];
  tgQuests().forEach(q => {
    if (!st.done[q.id] && q.event === name && (!q.test || q.test(data))) { st.done[q.id] = true; gained += q.xp; names.push(q.text); }
  });
  if (!gained) { tgSave(st); return; }
  const today = tgDay();
  if (st.lastDay !== today) st.streak = st.lastDay === tgYesterday() ? st.streak + 1 : 1;
  st.lastDay = today; st.xp += gained;
  tgSave(st);
  tgToast(`+${gained} XP · ${names[0]}` + (names.length > 1 ? ' и ещё' : ''));
  const after = tgLevel(st);
  if (after > before) setTimeout(() => tgToast(`🎉 Уровень ${after}: ${TG_TITLES[Math.min(after - 1, TG_TITLES.length - 1)]}`), 2800);
  tgRender();
}

function tgRender() {
  const root = document.getElementById('tamagotchi-root');
  if (!root) return;
  const st = tgLoad(), lvl = tgLevel(st), idx = Math.min(lvl - 1, TG_AVATARS.length - 1), into = st.xp % 100;
  root.innerHTML = `
    <div class="tg-card">
      <div class="tg-head">
        <div class="tg-avatar" id="tg-avatar">${TG_AVATARS[idx]}</div>
        <div class="tg-info">
          <div class="tg-name"><span id="tg-name"></span> <span class="tg-edit" id="tg-edit">✏️</span></div>
          <div class="tg-level">Уровень ${lvl} · ${TG_TITLES[Math.min(idx, TG_TITLES.length - 1)]}</div>
          <span class="tg-bar"><i style="width:${into}%"></i></span>
        </div>
      </div>
      <div class="tg-stats">
        <div class="tg-stat">Опыт<b>${st.xp}</b><span class="tg-sub">до уровня ${lvl + 1}: ${100 - into}</span></div>
        <div class="tg-stat">Серия<b>🔥 ${tgStreak(st)}</b><span class="tg-sub">дней подряд</span></div>
      </div>
      <div class="tg-say" id="tg-say"></div>
      <div class="tg-quests-title">Задания дня</div>
      <div id="tg-quests"></div>
    </div>`;
  root.querySelector('#tg-name').textContent = st.name;
  const say = root.querySelector('#tg-say');
  say.textContent = tgPick(TG_SAY[tgMood(st)]);

  const av = root.querySelector('#tg-avatar');
  av.onclick = () => { say.textContent = tgPick(TG_SAY[tgMood(st)]); av.style.transform = 'scale(1.2)'; setTimeout(() => av.style.transform = '', 250); };
  root.querySelector('#tg-edit').onclick = () => {
    const n = (prompt('Как зовут твоего двойника?', st.name) || '').trim().slice(0, 16);
    if (n) { const s = tgLoad(); s.name = n; tgSave(s); tgRender(); }
  };

  const box = root.querySelector('#tg-quests');
  tgQuests().forEach(q => {
    const done = !!st.done[q.id];
    const el = document.createElement('div');
    el.className = 'tg-quest' + (done ? ' tg-done' : '');
    const txt = document.createElement('span'); txt.textContent = (done ? '✅ ' : '▫️ ') + q.text;
    const xp = document.createElement('b'); xp.textContent = '+' + q.xp + ' XP';
    el.append(txt, xp);
    if (!done) el.onclick = () => { goTo(q.go); if (q.go === 'screen-capsules' && typeof renderCapsules === 'function') renderCapsules(); };
    box.appendChild(el);
  });
}

tgRender();
const _tgScreen = document.getElementById('screen-tamagochi');
if (_tgScreen) new MutationObserver(() => { if (_tgScreen.classList.contains('active')) tgRender(); })
  .observe(_tgScreen, { attributes: true, attributeFilter: ['class'] });
