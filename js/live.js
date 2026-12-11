/* Diffusion (côté présentateur) : pilote la fenêtre live.html envoyée sur le vidéoprojecteur */
'use strict';

const Live = (() => {
  let win = null;
  const def = { mode: 'all', ids: [], slides: false, board: true, draw: false, screen: 'none' };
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
    const L = get(), all = L.mode === 'all', items = [], ck = v => v ? '✅' : '⬜', hasImg = !!Store.get('live_bg', '');
    items.push({ icon: '📺', name: isOpen() ? 'Amener la diffusion devant' : 'Ouvrir la diffusion', run: open });
    items.push({ keep: true, icon: ck(all), name: 'Tout le bureau', run: () => set({ mode: all ? 'sel' : 'all' }) });
    if (!all) {
      (Store.get('desk', {}).open || []).forEach(id => items.push({ keep: true, icon: ck(L.ids.includes(id)), name: nameOf(id), run: () => set({ ids: L.ids.includes(id) ? L.ids.filter(x => x !== id) : [...L.ids, id] }) }));
    }
    items.push({ keep: true, icon: ck(L.board), name: 'Tableau (notes et pictos)', run: () => set({ board: !L.board }) });
    items.push({ keep: true, icon: ck(L.draw), name: 'Dessins (🖊️)', run: () => set({ draw: !L.draw }) });
    items.push({ keep: true, icon: ck(L.slides), name: 'Diaporama plein écran', run: () => set({ slides: !L.slides }) });
    items.push({ keep: true, icon: L.screen === 'black' ? '✅' : '⬛', name: 'Écran noir', run: () => set({ screen: L.screen === 'black' ? 'none' : 'black' }) });
    items.push({ keep: true, icon: L.screen === 'white' ? '✅' : '⬜', name: 'Écran blanc', run: () => set({ screen: L.screen === 'white' ? 'none' : 'white' }) });
    items.push({ keep: L.screen === 'image' || hasImg, icon: L.screen === 'image' ? '✅' : '🖼️', name: 'Image', run: () => { if (L.screen === 'image') set({ screen: 'none' }); else if (hasImg) set({ screen: 'image' }); else pickImage(); } });
    if (hasImg) items.push({ icon: '🔄', name: 'Changer l\'image…', run: pickImage });
    return { title: '📺 Diffusion', items };
  };
  return { open, get, set };
})();
