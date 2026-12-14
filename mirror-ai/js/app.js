function goTo(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
  window.scrollTo(0, 0);

  const homeBtn = document.getElementById('home-btn');
  if (homeBtn) {
    if (screenId === 'screen-start') {
      homeBtn.style.display = 'none';
    } else {
      homeBtn.style.display = 'flex';
    }
  }
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
});
function installPWA() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
  }
}
// --- ОБЩИЕ УТИЛИТЫ ---
function parseRgb(s) { const m = String(s).match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [128, 128, 128]; }
function colorDistance(a, b) { const x = parseRgb(a), y = parseRgb(b); return Math.hypot(x[0]-y[0], x[1]-y[1], x[2]-y[2]); }
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s, l];
}
function colorFamily(rgb) {
  const [h, s, l] = rgbToHsl(parseRgb(rgb));
  if (l < .18) return 'black';
  if (l > .85 && s < .25) return 'white';
  if (s < .12) return 'gray';
  if (h < 20 || h >= 340) return 'red';
  if (h >= 190 && h < 260) return 'blue';
  return 'other';
}
function colorNameRu(rgb) { return { black: 'черный', white: 'белый', gray: 'серый', red: 'красный', blue: 'синий' }[colorFamily(rgb)] || ''; }
function getAverageColor(img) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0; const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; }
  return `rgb(${Math.round(r/n)}, ${Math.round(g/n)}, ${Math.round(b/n)})`;
}
function shrinkImage(img, max = 800, q = 0.8) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
function askType() {
  const t = (prompt('Что это? top / bottom / shoes (или: верх / низ / обувь)', 'top') || '').trim().toLowerCase();
  return { top: 'top', 'верх': 'top', bottom: 'bottom', 'низ': 'bottom', shoes: 'shoes', 'обувь': 'shoes' }[t] || null;
}
