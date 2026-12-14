function generateCard() {
  const score = window._mirrorScore || 78;
  const level = localStorage.getItem('mirror_level') || '1';
  document.getElementById('card-score').textContent = score + '%';
  document.getElementById('card-level').textContent = level;
  const styles = ['Тихая роскошь','Городской минимализм','Смелый контраст','Романтичный шик','Умный кэжуал'];
  document.getElementById('card-style').textContent = styles[Math.floor(score/20) % styles.length];
  const avatars = ['👗','👔','🧥','👘','🥻'];
  document.getElementById('card-avatar').textContent = window.tgAvatar ? window.tgAvatar() : avatars[(parseInt(level)-1) % avatars.length];
}
function saveCard() {
  const canvas = document.createElement('canvas');
  canvas.width = 600; canvas.height = 900;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1A1A1A'; ctx.fillRect(0,0,600,900);
  ctx.strokeStyle = '#C9A96E'; ctx.lineWidth = 4; ctx.strokeRect(30,30,540,840);
  ctx.fillStyle = '#C9A96E'; ctx.font = 'bold 32px serif'; ctx.textAlign = 'center';
  ctx.fillText('ТВОЙ СТИЛЬ', 300, 120);
  ctx.fillStyle = '#F5F0E8'; ctx.font = 'bold 48px serif';
  ctx.fillText(document.getElementById('card-style').textContent, 300, 220);
  ctx.fillStyle = '#D4B8B0'; ctx.font = '24px sans-serif';
  ctx.fillText('Уровень ' + document.getElementById('card-level').textContent, 300, 280);
  ctx.fillText('Гармония: ' + document.getElementById('card-score').textContent, 300, 320);
  ctx.font = '120px serif';
  ctx.fillText(document.getElementById('card-avatar').textContent, 300, 500);
  ctx.fillStyle = '#C9A96E'; ctx.font = '16px sans-serif';
  ctx.fillText('MIRROR AI', 300, 820);
  const link = document.createElement('a');
  link.download = 'mirror-ai-card.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
async function shareCard() {
  const text = `Мой стиль по версии MIRROR AI: ${document.getElementById('card-style').textContent}, уровень ${document.getElementById('card-level').textContent}, гармония ${document.getElementById('card-score').textContent}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'MIRROR AI', text }); } catch (e) {}
  } else if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    alert('Текст скопирован в буфер обмена!');
  } else {
    prompt('Скопируй текст:', text);
  }
}
document.addEventListener('DOMContentLoaded', () => {
  const cardScreen = document.getElementById('screen-card');
  if (cardScreen) {
    const observer = new MutationObserver(() => {
      if (cardScreen.classList.contains('active')) generateCard();
    });
    observer.observe(cardScreen, { attributes: true, attributeFilter: ['class'] });
  }
});