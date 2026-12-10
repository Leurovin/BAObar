/* Bureau : barre d'outils à onglets et fenêtres déplaçables, redimensionnables et détachables */
'use strict';

const GROUP_ORDER = ['Temps', 'Groupes', 'Hasard', 'Comptage', 'Affichage'];
const DEFAULT_SIZE = {
  minuteur: [480, 640], chrono: [460, 540], multitimer: [660, 480], multichrono: [660, 480],
  equipes: [780, 580], tirage: [780, 540], roue: [820, 620],
  de: [460, 480], multide: [600, 480], compteur: [440, 520], multicompteur: [660, 480],
  horloge: [480, 560], feu: [680, 580], frise: [800, 660]
};
const INTERACTIVE = 'input,textarea,select,button,a,canvas,label,[role=button]';

const Desk = (() => {
  const el = $('#desk'), tabs = $('#tabs'), toolbar = $('#toolbar');
  const st = Object.assign({ open: [], rects: {}, max: {}, collapsed: {}, tab: 'Temps' }, Store.get('desk', {}));
  const wins = new Map();            // id -> { tool, win, body, ctx, popup }
  let zTop = 20;
  const isCompact = () => document.body.classList.contains('compact');
  const baseOf = id => id.split('~')[0];
  const nOf = id => parseInt(id.split('~')[1] || '1', 10);
  const toolOf = id => Tools.find(t => t.id === baseOf(id));
  const idsOf = base => [...wins.keys()].filter(i => baseOf(i) === base);
  const titleOf = id => toolOf(id).name + (nOf(id) > 1 ? ' ' + nOf(id) : '');

  function save() {
    Store.set('desk', { open: [...wins.keys()], rects: st.rects, max: st.max, collapsed: st.collapsed, tab: st.tab });
  }

  /* ----- géométrie ----- */
  const size = () => ({ W: el.clientWidth || 1000, H: el.clientHeight || 600 });
  function clampRect(r) {
    const { W, H } = size();
    const w = clamp(r.w, 260, Math.max(260, W - 8)), hh = clamp(r.h, 160, Math.max(160, H - 8));
    return { x: clamp(r.x, -(w - 110), Math.max(0, W - 110)), y: clamp(r.y, 0, Math.max(0, H - 44)), w, h: hh };
  }
  function defaultRect(id) {
    const [w, hh] = DEFAULT_SIZE[baseOf(id)] || [520, 480], { W, H } = size();
    const n = wins.size;
    const x = Math.min(16 + (n % 8) * 34, Math.max(8, W - Math.min(w, W - 16) - 8));
    const y = 12 + (n % 8) * 34;
    return { x, y: Math.min(y, Math.max(8, H - 200)), w: Math.min(w, W - 16), h: Math.min(hh, H - 16) };
  }
  function applyRect(win, r) {
    win.style.left = r.x + 'px'; win.style.top = r.y + 'px'; win.style.width = r.w + 'px'; win.style.height = r.h + 'px';
  }
  function currentRect(w) {
    const win = w.win, prev = st.rects[win.dataset.id] || { h: 400 };
    return { x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.classList.contains('collapsed') ? prev.h : win.offsetHeight };
  }

  /* ----- ouverture, fermeture ----- */
  function open(id) {
    const tool = toolOf(id); if (!tool) return;
    const exist = wins.get(id);
    if (exist) { reveal(id); return; }
    const body = h('div', { class: 'win-body', tabindex: '-1' });
    const btn = (act, txt, title, cls = '') => h('button', { class: 'win-btn ' + cls, 'data-act': act, title, 'aria-label': title, type: 'button' }, txt);
    const title = h('div', { class: 'win-title' },
      h('span', { 'aria-hidden': 'true' }, tool.icon), h('span', { class: 'nm' }, titleOf(id)),
      btn('detach', '⧉', 'Détacher dans une fenêtre séparée'), btn('collapse', '–', 'Réduire'), btn('max', '▢', 'Agrandir'), btn('close', '✕', 'Fermer', 'close'));
    const handle = h('div', { class: 'win-resize', title: 'Redimensionner' });
    const win = h('section', { class: 'win', 'data-id': id, 'aria-label': titleOf(id) }, title, body, handle);
    const w = { tool, win, body, ctx: newContext(), popup: null };
    wins.set(id, w); el.append(win);
    withContext(w.ctx, () => {
      try { tool.render(body, { id, n: nOf(id), store: scopedStore(nOf(id)) }); }
      catch (err) { console.error(err); body.append(h('div', { class: 'card' }, 'Cet outil a rencontré une erreur : ' + err.message)); }
    });
    const r = clampRect(st.rects[id] || defaultRect(id)); st.rects[id] = r; applyRect(win, r);
    if (st.max[id]) win.classList.add('max');
    if (st.collapsed[id]) win.classList.add('collapsed');
    wire(w, title, handle);
    focus(id); refresh(); save();
  }

  function close(id) {
    const w = wins.get(id); if (!w) return;
    if (w.popup) { const p = w.popup; w.popup = null; try { p.close(); } catch { } }
    disposeContext(w.ctx); w.win.remove(); wins.delete(id);
    delete st.max[id]; delete st.collapsed[id];
    const front = [...wins.values()].filter(x => !x.popup).sort((a, b) => (+a.win.style.zIndex) - (+b.win.style.zIndex)).pop();
    if (front) focus(front.win.dataset.id);
    refresh(); save();
  }
  function closeAll() { [...wins.keys()].forEach(close); }

  function focus(id) {
    const w = wins.get(id); if (!w) return;
    wins.forEach(x => x.win.classList.remove('front'));
    w.win.classList.add('front'); w.win.style.zIndex = ++zTop;
  }
  function reveal(id) {
    const w = wins.get(id); if (!w) return;
    if (w.popup) { try { w.popup.focus(); } catch { } return; }
    if (w.win.classList.contains('collapsed')) { w.win.classList.remove('collapsed'); delete st.collapsed[id]; }
    focus(id); w.body.focus({ preventScroll: true }); refresh(); save();
  }
  /* Clic sur un outil de la barre : ouvre, ramène devant, ou ferme s'il est déjà devant et seul */
  function toggle(base) {
    const ids = idsOf(base);
    if (!ids.length) return open(base);
    const top = ids.slice().sort((a, b) => (+wins.get(a).win.style.zIndex || 0) - (+wins.get(b).win.style.zIndex || 0)).pop();
    const w = wins.get(top);
    if (w.popup) return reveal(top);
    if (ids.length === 1 && w.win.classList.contains('front') && !w.win.classList.contains('collapsed')) return close(top);
    reveal(top);
  }
  /* Ouvre une copie supplémentaire du même outil (ses propres réglages et son propre état) */
  function openNew(base) {
    const ids = idsOf(base);
    if (!ids.length) return open(base);
    let n = 2; while (wins.has(base + '~' + n)) n++;
    open(base + '~' + n);
  }

  function setMax(id, on) {
    const w = wins.get(id); if (!w) return;
    w.win.classList.toggle('max', on);
    if (on) { st.max[id] = true; Object.assign(w.win.style, { left: '0px', top: '0px', width: '100%', height: '100%' }); w.win.classList.remove('collapsed'); delete st.collapsed[id]; }
    else { delete st.max[id]; applyRect(w.win, clampRect(st.rects[id])); }
    save(); w.body.focus({ preventScroll: true });
  }
  function setCollapsed(id, on) {
    const w = wins.get(id); if (!w) return;
    w.win.classList.toggle('collapsed', on); on ? st.collapsed[id] = true : delete st.collapsed[id]; save();
  }

  /* ----- interactions : déplacer, redimensionner, boutons ----- */
  function wire(w, title, handle) {
    const id = w.win.dataset.id, win = w.win;
    win.addEventListener('pointerdown', e => {
      if (!win.classList.contains('front')) focus(id);
      if (!e.target.closest(INTERACTIVE)) w.body.focus({ preventScroll: true });
    }, true);
    title.addEventListener('pointerdown', e => {
      if (e.target.closest('.win-btn') || isCompact() || win.classList.contains('max') || e.button > 0) return;
      e.preventDefault(); title.setPointerCapture(e.pointerId); document.body.classList.add('dragging');
      const sx = e.clientX, sy = e.clientY, ox = win.offsetLeft, oy = win.offsetTop, { W, H } = size();
      const mv = ev => {
        win.style.left = clamp(ox + ev.clientX - sx, -(win.offsetWidth - 110), W - 110) + 'px';
        win.style.top = clamp(oy + ev.clientY - sy, 0, H - 44) + 'px';
      };
      const up = () => {
        title.removeEventListener('pointermove', mv); title.removeEventListener('pointerup', up); title.removeEventListener('pointercancel', up);
        document.body.classList.remove('dragging'); st.rects[id] = currentRect(w); save();
      };
      title.addEventListener('pointermove', mv); title.addEventListener('pointerup', up); title.addEventListener('pointercancel', up);
    });
    handle.addEventListener('pointerdown', e => {
      if (isCompact() || e.button > 0) return;
      e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId); document.body.classList.add('dragging');
      const sx = e.clientX, sy = e.clientY, ow = win.offsetWidth, oh = win.offsetHeight;
      const mv = ev => {
        win.style.width = Math.max(260, ow + ev.clientX - sx) + 'px';
        win.style.height = Math.max(160, oh + ev.clientY - sy) + 'px';
      };
      const up = () => {
        handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
        document.body.classList.remove('dragging'); st.rects[id] = currentRect(w); save();
      };
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
    title.addEventListener('click', e => {
      const b = e.target.closest('.win-btn'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'close') close(id);
      else if (act === 'max') setMax(id, !win.classList.contains('max'));
      else if (act === 'collapse') setCollapsed(id, !win.classList.contains('collapsed'));
      else if (act === 'detach') detach(id);
    });
    title.addEventListener('dblclick', e => { if (!e.target.closest('.win-btn') && !isCompact()) setMax(id, !win.classList.contains('max')); });
  }

  /* ----- détachement dans une vraie fenêtre (au-dessus du navigateur, déplaçable sur le bureau) ----- */
  async function detach(id) {
    const w = wins.get(id); if (!w || w.popup) return;
    const r = w.win.getBoundingClientRect();
    const width = Math.round(Math.max(320, r.width)), height = Math.round(Math.max(240, r.height - 40));
    let pw = null;
    if (window.documentPictureInPicture && !Desk.noPip) {
      try { pw = await documentPictureInPicture.requestWindow({ width, height }); } catch { pw = null; }
    }
    if (!pw) pw = window.open('', 'baobar-' + id, 'popup=yes,width=' + width + ',height=' + height + ',left=' + Math.round(window.screenX + r.left + 40) + ',top=' + Math.round(window.screenY + r.top + 80));
    if (!pw) { toast('Le navigateur a bloqué la fenêtre. Autorise les fenêtres surgissantes pour ce site.', { ms: 7000 }); return; }
    const doc = pw.document;
    doc.title = titleOf(id) + ' — BAObar';
    doc.documentElement.lang = 'fr';
    const meta = doc.createElement('meta'); meta.name = 'viewport'; meta.content = 'width=device-width, initial-scale=1'; doc.head.append(meta);
    $$('link[rel=stylesheet]').forEach(l => { const n = doc.createElement('link'); n.rel = 'stylesheet'; n.href = l.href; doc.head.append(n); });
    doc.body.className = 'pop';
    doc.body.append(w.body);
    doc.addEventListener('pointerdown', e => { if (!e.target.closest(INTERACTIVE)) w.body.focus({ preventScroll: true }); }, true);
    w.popup = pw; w.win.classList.add('detached');
    pw.addEventListener('pagehide', () => {
      if (w.popup !== pw) return;
      w.popup = null;
      if (!wins.has(id)) return;
      w.win.insertBefore(w.body, w.win.querySelector('.win-resize')); w.win.classList.remove('detached');
      focus(id); refresh(); save();
    });
    refresh();
  }
  window.addEventListener('pagehide', () => wins.forEach(w => { if (w.popup) { const p = w.popup; w.popup = null; try { p.close(); } catch { } } }));

  /* ----- mosaïque ----- */
  function arrange() {
    const list = [...wins.values()].filter(w => !w.popup);
    if (!list.length) return;
    const { W, H } = size(), n = list.length, cols = Math.min(Math.ceil(Math.sqrt(n)), Math.max(1, Math.floor(W / 340))), rows = Math.ceil(n / cols), gap = 8;
    const cw = Math.floor((W - gap * (cols + 1)) / cols), ch = Math.floor((H - gap * (rows + 1)) / rows);
    list.forEach((w, i) => {
      const id = w.win.dataset.id, c = i % cols, r = Math.floor(i / cols);
      w.win.classList.remove('max', 'collapsed'); delete st.max[id]; delete st.collapsed[id];
      st.rects[id] = { x: gap + c * (cw + gap), y: gap + r * (ch + gap), w: cw, h: ch };
      applyRect(w.win, st.rects[id]);
    });
    save();
  }

  /* ----- barre d'onglets, outils, écran d'accueil ----- */
  const empty = h('div', { class: 'desk-empty' });
  function buildEmpty() {
    empty.innerHTML = '';
    empty.append(h('p', { class: 'home-intro' }, 'Choisis un outil : il s\'ouvre dans une fenêtre que tu peux déplacer, agrandir ou détacher.'));
    GROUP_ORDER.forEach(g => {
      const list = Tools.filter(t => t.group === g); if (!list.length) return;
      empty.append(h('h2', { class: 'group-title' }, g),
        h('div', { class: 'grid' }, list.map(t => h('button', { class: 'tile', type: 'button', onclick: () => open(t.id) },
          h('span', { class: 'ico', 'aria-hidden': 'true' }, t.icon), h('span', { class: 'nm' }, t.name), h('span', { class: 'ds' }, t.desc)))));
    });
  }
  function renderNav() {
    tabs.innerHTML = '';
    GROUP_ORDER.forEach(g => {
      const n = [...wins.keys()].filter(id => toolOf(id)?.group === g).length;
      tabs.append(h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(st.tab === g), onclick: () => { st.tab = g; save(); renderNav(); } },
        g, n ? h('span', { class: 'cnt' }, n) : null));
    });
    tabs.append(h('span', { class: 'tabs-sep' }),
      h('button', { class: 'tabact arrange', type: 'button', title: 'Ranger toutes les fenêtres en mosaïque', onclick: arrange }, 'Ranger'),
      h('button', { class: 'tabact', type: 'button', title: 'Fermer toutes les fenêtres', onclick: closeAll }, 'Tout fermer'));
    toolbar.innerHTML = '';
    Tools.filter(t => t.group === st.tab).forEach(t => {
      const ids = idsOf(t.id), isOpen = ids.length > 0, det = ids.some(i => wins.get(i).popup);
      toolbar.append(h('div', { class: 'toolitem' },
        h('button', { class: 'toolbtn' + (isOpen ? ' open' : '') + (det ? ' detached' : ''), type: 'button', title: t.desc, 'aria-pressed': String(isOpen), onclick: () => toggle(t.id) },
          h('span', { class: 'ico', 'aria-hidden': 'true' }, t.icon), t.name, ids.length > 1 ? h('span', { class: 'n' }, ids.length) : null),
        h('button', { class: 'toolplus', type: 'button', title: 'Ouvrir une autre fenêtre « ' + t.name + ' »', 'aria-label': 'Ouvrir un autre ' + t.name, onclick: () => openNew(t.id) }, '+')));
    });
  }
  function refresh() {
    renderNav();
    const onDesk = [...wins.values()].some(w => !w.popup);
    if (!onDesk && !empty.isConnected) el.append(empty);
    if (onDesk && empty.isConnected) empty.remove();
  }

  /* ----- adaptation à la taille de l'écran ----- */
  function layout() {
    document.body.classList.toggle('compact', el.clientWidth < 720);
    wins.forEach(w => {
      const id = w.win.dataset.id;
      if (!w.win.classList.contains('max') && st.rects[id]) { st.rects[id] = clampRect(st.rects[id]); applyRect(w.win, st.rects[id]); }
    });
  }

  function init() {
    Loop.start();
    document.body.classList.toggle('compact', el.clientWidth < 720);
    buildEmpty(); refresh();
    new ResizeObserver(layout).observe(el);
    (st.open || []).forEach(open);
    if (!st.open || !st.open.length) refresh();
  }
  return { init, open, openNew, close, closeAll, toggle, arrange, detach, wins, st, noPip: false };
})();
