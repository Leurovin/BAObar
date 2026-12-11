/* Diffusion (côté présentateur) : pilote la fenêtre live.html envoyée sur le vidéoprojecteur */
'use strict';

const Live = (() => {
  let win = null;
  const def = { mode: 'all', ids: [], slides: false, board: true, screen: 'none' };
  const get = () => Object.assign({}, def, Store.get('live', {}));
  const set = p => Store.set('live', Object.assign(get(), p));
  const isOpen = () => !!(win && !win.closed);
  const toolOf = id => Tools.find(t => t.id === id.split('~')[0]);
  const nameOf = id => { const t = toolOf(id), n = id.split('~')[1]; return t ? t.name + (n ? ' ' + n : '') : id; };

  function open() {
    if (isOpen()) { win.focus(); return; }
    win = window.open('live.html', 'baobar-live', 'popup,width=1280,height=720');
    if (!win) toast('Le navigateur a bloqué la fenêtre : autorise les fenêtres surgissantes pour ce site.', { ms: 7000 });
  }
  function pickImage() {
    const inp = h('input', { type: 'file', accept: 'image/*', hidden: true });
    inp.addEventListener('change', () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => {
          const sc = Math.min(1, 1920 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          const url = c.toDataURL('image/jpeg', 0.82); Store.set('live_bg', url);
          if (Store.get('live_bg', '') !== url) { toast('Mémoire pleine : image trop lourde.', { ms: 6000 }); return; }
          set({ screen: 'image' });
        };
        im.onerror = () => toast('Image illisible.'); im.src = fr.result;
      };
      fr.readAsDataURL(f);
    });
    document.body.append(inp); inp.click();
  }

  Desk.menus.live = () => {
    const L = get(), items = [];
    items.push({ icon: '📺', name: isOpen() ? 'Fenêtre de diffusion : l\'amener devant' : 'Ouvrir la fenêtre de diffusion', desc: 'Glisse-la sur le vidéoprojecteur, puis double-clic = plein écran', run: open });
    items.push({ icon: L.mode === 'all' ? '🟢' : '⚪', name: 'Diffuser tout le bureau', desc: 'Les stagiaires voient tes fenêtres, sans barre ni réglages', run: () => set({ mode: 'all' }) });
    items.push({ icon: L.mode === 'sel' ? '🟢' : '⚪', name: 'Diffuser des fenêtres choisies', desc: 'Tu coches celles à montrer', run: () => set({ mode: 'sel' }) });
    if (L.mode === 'sel') {
      (Store.get('desk', {}).open || []).forEach(id => items.push({ icon: L.ids.includes(id) ? '☑️' : '⬜', name: nameOf(id), run: () => set({ ids: L.ids.includes(id) ? L.ids.filter(x => x !== id) : [...L.ids, id] }) }));
      items.push({ icon: L.board ? '☑️' : '⬜', name: 'Tableau (notes et pictos)', run: () => set({ board: !L.board }) });
    }
    items.push({ icon: L.slides ? '☑️' : '⬜', name: 'Diaporama d\'accueil en plein écran', desc: 'Tu le fais défiler depuis ta fenêtre', run: () => set({ slides: !L.slides }) });
    items.push({ icon: L.screen === 'none' ? '🟢' : '⚪', name: 'Afficher la diffusion', run: () => set({ screen: 'none' }) });
    items.push({ icon: '⬛', name: 'Écran noir sur la diffusion', run: () => set({ screen: L.screen === 'black' ? 'none' : 'black' }) });
    items.push({ icon: '⬜', name: 'Écran blanc sur la diffusion', run: () => set({ screen: L.screen === 'white' ? 'none' : 'white' }) });
    items.push({ icon: '🖼️', name: Store.get('live_bg', '') ? 'Image : afficher ou changer…' : 'Image à afficher…', desc: 'Une image choisie sur ton ordinateur', run: () => { if (Store.get('live_bg', '') && L.screen !== 'image') set({ screen: 'image' }); else pickImage(); } });
    if (L.screen === 'image') items.push({ icon: '🔄', name: 'Choisir une autre image…', run: pickImage });
    return { title: '📺 Diffusion', items };
  };
  return { open, get, set };
})();
