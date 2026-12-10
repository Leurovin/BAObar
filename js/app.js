/* Application : barre supérieure, À propos, hors ligne, démarrage */
'use strict';

const VERSION = '091226-1954';
const VERSION_DATE = '09/12/2026 à 19h54';
let installPrompt = null;

/* Son */
const btnSound = $('#btnSound');
const paintSound = () => { btnSound.textContent = Sound.enabled ? '🔔' : '🔕'; btnSound.classList.toggle('on', !Sound.enabled); btnSound.title = Sound.enabled ? 'Son activé' : 'Son coupé'; };
btnSound.addEventListener('click', () => { Sound.toggle(); paintSound(); if (Sound.enabled) Sound.ding(); });
paintSound();

/* Plein écran */
const btnFull = $('#btnFull');
if (!document.documentElement.requestFullscreen) btnFull.style.display = 'none';
btnFull.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Plein écran indisponible ici.'));
});
document.addEventListener('fullscreenchange', () => { document.body.classList.toggle('fs', !!document.fullscreenElement); btnFull.classList.toggle('on', !!document.fullscreenElement); });

/* Écran toujours allumé */
const btnWake = $('#btnWake');
let wakeLock = null, wakeWanted = false;
if (!('wakeLock' in navigator)) btnWake.style.display = 'none';
async function acquireWake() {
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
  catch { wakeWanted = false; btnWake.classList.remove('on'); toast('Impossible de garder l\'écran allumé.'); }
}
btnWake.addEventListener('click', async () => {
  wakeWanted = !wakeWanted; btnWake.classList.toggle('on', wakeWanted);
  if (wakeWanted) { await acquireWake(); if (wakeWanted) toast('L\'écran restera allumé tant que cette page est ouverte.'); }
  else if (wakeLock) { wakeLock.release(); wakeLock = null; }
});
document.addEventListener('visibilitychange', () => { if (wakeWanted && !wakeLock && document.visibilityState === 'visible') acquireWake(); });

/* À propos */
const aboutDlg = $('#about');
const versionText = 'Version ' + VERSION;
$('#aboutVersion').textContent = VERSION + ' (' + VERSION_DATE + ')';
$('#footVersion').textContent = versionText;
$('#btnAbout').addEventListener('click', () => {
  if (aboutDlg.showModal) aboutDlg.showModal();
  else toast('BAObar — Vincent LEFRANT — contact@vincentlefrant.fr — ' + versionText + ' (' + VERSION_DATE + ')', { ms: 8000 });
});
aboutDlg.addEventListener('click', e => { if (e.target === aboutDlg) aboutDlg.close(); });

/* Installation */
const btnInstall = $('#btnInstall');
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; btnInstall.hidden = false; });
btnInstall.addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; btnInstall.hidden = true; });
window.addEventListener('appinstalled', () => { btnInstall.hidden = true; });

/* Hors ligne */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

Desk.init();
