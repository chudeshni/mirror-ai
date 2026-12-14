const TASKS = [
  'Создай монохромный лук',
  'Попробуй новый цвет в образе',
  'Собери лук для собеседования',
  'Добавь аксессуар к простому образу',
  'Поиграй с пропорциями: заправь верх'
];
const AVATARS = ['👗','👔','🧥','👘','🥻'];
let level = parseInt(localStorage.getItem('mirror_level') || '1');
let taskIndex = parseInt(localStorage.getItem('mirror_task') || '0');
function updateTamagochi() {
  document.getElementById('avatar').textContent = AVATARS[(level-1) % AVATARS.length];
  document.getElementById('level-value').textContent = level;
  document.getElementById('level-progress').style.width = Math.min(100, level*20) + '%';
  document.getElementById('task-text').textContent = '«' + TASKS[taskIndex % TASKS.length] + '»';
}
function completeTask() {
  level++; taskIndex++;
  localStorage.setItem('mirror_level', level);
  localStorage.setItem('mirror_task', taskIndex);
  updateTamagochi();
  const avatar = document.getElementById('avatar');
  avatar.style.transform = 'scale(1.2)';
  setTimeout(() => { avatar.style.transform = ''; }, 300);
}
updateTamagochi();