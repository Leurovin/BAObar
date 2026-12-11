/* Tableau : notes autocollantes éditables (texte multicolore) et petits pictos à poser n'importe où dans la fenêtre principale */
'use strict';

const Board = (() => {
  const NOTE_COLORS = [['#fff59d', 'jaune'], ['#ffcc80', 'orange'], ['#f8bbd0', 'rose'], ['#b3e5fc', 'bleue'], ['#c8e6c9', 'verte'], ['#ffffff', 'blanche']];
  const INK = ['#1b2433', '#d32f2f', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#757575'];
  const PICTOS = [
    ['Attention', ['⚠️', '❗', '❓', '⛔', '🚫', '🔔', '📢', '🚨', '⭐', '🔥']],
    ['Consignes', ['✅', '❌', '➡️', '⬅️', '⬆️', '⬇️', '🔁', '✋', '👉', '📌', '✏️', '🔍']],
    ['Temps', ['⏰', '⏱️', '⏳', '📅', '☕', '🍽️', '🌙', '☀️', '▶️', '⏸️']],
    ['Sécurité', ['🆘', '🚑', '🧯', '⛑️', '🩹', '🩺', '💊', '🧤', '🦺', '☎️', '🚭', '🔒']],
    ['Sport', ['🚶', '🏃', '🥾', '🥇', '🏆', '🚴', '⛰️', '🌲', '🧭', '🗺️', '🎯', '⚽']],
    ['Matériel', ['🎒', '🧰', '🔧', '📏', '🔦', '🔋', '💧', '🧢', '🎤', '🪑']],
    ['Formation', ['💬', '🗣️', '👥', '🤝', '🙋', '📖', '🎓', '💡', '🧠', '📊', '📋', '🖥️']],
    ['Humeur', ['👍', '👎', '👏', '😀', '🙂', '😐', '🙁', '😡', '🎉', '🌟', '💯', '🤔']]
  ];
  let desk = null, layer = null, bar = null, panel = null, sel = null, zmax = 10, saveT = 0;
  const st = Object.assign({ show: true, front: true, items: [] }, Store.get('board', {}));
  if (!Array.isArray(st.items)) st.items = [];
  st.items.forEach(i => { zmax = Math.max(zmax, i.z || 0); });
  const uidb = () => 'b' + Math.random().toString(36).slice(2, 9);
  const W = () => layer.clientWidth || 1, H = () => layer.clientHeight || 1;
  const find = id => st.items.find(i => i.id === id);
  function save() { if (window.__noSave) return; Store.set('board', st); }

  /* ----- nettoyage du texte des notes : on garde gras, italique, souligné et couleurs, rien d'autre ----- */
  const COL = /^(#[0-9a-f]{3,8}|rgba?\([\d\s,.]+\)|[a-z]{3,20})$/i;
  function clean(html) {
    const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html'), out = document.createElement('div');
    const OK = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'DIV', 'P', 'SPAN', 'FONT']);
    (function walk(src, dst) {
      src.childNodes.forEach(n => {
        if (n.nodeType === 3) { dst.append(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        if (!OK.has(n.tagName)) { walk(n, dst); return; }
        const t = n.tagName === 'STRONG' ? 'b' : n.tagName === 'EM' ? 'i' : n.tagName === 'FONT' ? 'span' : n.tagName.toLowerCase(), e = document.createElement(t);
        const c = n.style && n.style.color || (n.tagName === 'FONT' && n.getAttribute('color')) || '';
        if (c && COL.test(c)) e.style.color = c;
        if (n.style && (n.style.fontWeight === 'bold' || n.style.fontWeight === '700')) e.style.fontWeight = '700';
        walk(n, e); dst.append(e);
      });
    })(doc.body, out);
    return out.innerHTML;
  }

  /* ----- création / affichage ----- */
  function front(it, el) { it.z = ++zmax; el.style.zIndex = it.z; }
  function place(it, el) {
    el.style.left = Math.round(it.x * W()) + 'px'; el.style.top = Math.round(it.y * H()) + 'px';
  }
  function select(id) {
    sel = id; layer.querySelectorAll('.bd-item').forEach(e => e.classList.toggle('sel', e.dataset.id === id));
    drawBar();
  }
  function remove(id) { st.items = st.items.filter(i => i.id !== id); const e = layer.querySelector('.bd-item[data-id="' + id + '"]'); if (e) e.remove(); if (sel === id) { sel = null; drawBar(); } save(); }

  function drag(el, it, handle, e0) {
    if (e0.button > 0) return;
    const sx = e0.clientX, sy = e0.clientY, ox = it.x * W(), oy = it.y * H(); let moved = false;
    handle.setPointerCapture(e0.pointerId);
    const mv = e => {
      const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return; moved = true;
      el.style.left = Math.max(0, Math.min(W() - 30, ox + dx)) + 'px'; el.style.top = Math.max(0, Math.min(H() - 30, oy + dy)) + 'px'; drawBar();
    };
    const up = () => { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
      if (moved) { it.x = parseFloat(el.style.left) / W(); it.y = parseFloat(el.style.top) / H(); save(); } };
    handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  }

  function mkNote(it) {
    const body = h('div', { class: 'bd-body', contenteditable: 'true', spellcheck: 'false', 'aria-label': 'Note' });
    body.innerHTML = clean(it.html || ''); body.style.fontSize = (it.fs || 20) + 'px';
    const grip = h('div', { class: 'bd-grip', title: 'Déplacer la note' }, '⋮⋮'), rs = h('div', { class: 'bd-rs', title: 'Agrandir' });
    const el = h('div', { class: 'bd-item bd-note', 'data-id': it.id }, grip, body, rs);
    el.style.background = it.c || '#fff59d'; el.style.width = (it.w || 220) + 'px'; el.style.height = (it.h || 170) + 'px'; el.style.zIndex = it.z || 11;
    place(it, el);
    const commit = () => { it.html = clean(body.innerHTML); save(); };
    body.addEventListener('input', () => { clearTimeout(saveT); saveT = setTimeout(commit, 400); });
    body.addEventListener('blur', () => { clearTimeout(saveT); commit(); });
    body.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    el.addEventListener('pointerdown', () => { front(it, el); select(it.id); }, true);
    grip.addEventListener('pointerdown', e => drag(el, it, grip, e));
    rs.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); rs.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, w0 = el.offsetWidth, h0 = el.offsetHeight;
      const mv = ev => { el.style.width = Math.max(130, w0 + ev.clientX - sx) + 'px'; el.style.height = Math.max(100, h0 + ev.clientY - sy) + 'px'; drawBar(); };
      const up = () => { rs.removeEventListener('pointermove', mv); rs.removeEventListener('pointerup', up); it.w = el.offsetWidth; it.h = el.offsetHeight; save(); };
      rs.addEventListener('pointermove', mv); rs.addEventListener('pointerup', up);
    });
    return el;
  }
  function mkIcon(it) {
    const el = h('div', { class: 'bd-item bd-ico', 'data-id': it.id, title: 'Glisser pour déplacer' }, it.e);
    el.style.fontSize = (it.s || 56) + 'px'; el.style.zIndex = it.z || 11; place(it, el);
    el.addEventListener('pointerdown', e => { front(it, el); select(it.id); drag(el, it, el, e); });
    return el;
  }
  function render() {
    layer.innerHTML = ''; layer.append(bar);
    st.items.forEach(it => layer.append(it.t === 'note' ? mkNote(it) : mkIcon(it)));
    layer.hidden = !st.show; layer.classList.toggle('back', !st.front); drawBar();
  }

  function addNote(color) {
    const n = st.items.filter(i => i.t === 'note').length, it = { id: uidb(), t: 'note', x: Math.min(0.7, 0.3 + (n % 6) * 0.04), y: Math.min(0.6, 0.2 + (n % 6) * 0.05), w: 230, h: 180, c: color || '#fff59d', html: '', fs: 20, z: ++zmax };
    st.items.push(it); st.show = true; save(); render(); select(it.id);
    const b = layer.querySelector('.bd-item[data-id="' + it.id + '"] .bd-body'); if (b) b.focus();
  }
  function addIcon(e) {
    const n = st.items.filter(i => i.t === 'icon').length, it = { id: uidb(), t: 'icon', e, x: 0.35 + Math.random() * 0.3, y: 0.25 + Math.random() * 0.3, s: 64, z: ++zmax };
    st.items.push(it); st.show = true; save(); render(); select(it.id);
  }

  /* ----- barre d'outils de l'élément sélectionné ----- */
  function drawBar() {
    bar.innerHTML = '';
    const it = sel && find(sel), el = it && layer.querySelector('.bd-item[data-id="' + sel + '"]');
    if (!it || !el) { bar.hidden = true; return; }
    const keep = e => e.preventDefault();   // garde la sélection du texte quand on clique un bouton
    const btn = (label, title, fn, extra) => { const b = h('button', { type: 'button', class: 'bd-b', title, 'aria-label': title, onmousedown: keep, onclick: fn }, label); if (extra) b.style.cssText = extra; return b; };
    if (it.t === 'note') {
      const body = el.querySelector('.bd-body');
      INK.forEach(c => bar.append(btn('', 'Écrire en ' + c, () => { body.focus(); document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, c); it.html = clean(body.innerHTML); save(); }, 'background:' + c + ';width:20px;height:20px;border-radius:50%;padding:0')));
      bar.append(h('span', { class: 'bd-sep' }),
        btn('G', 'Gras', () => { body.focus(); document.execCommand('bold'); it.html = clean(body.innerHTML); save(); }, 'font-weight:900'),
        btn('A−', 'Texte plus petit', () => { it.fs = Math.max(11, (it.fs || 20) - 2); body.style.fontSize = it.fs + 'px'; save(); }),
        btn('A+', 'Texte plus grand', () => { it.fs = Math.min(72, (it.fs || 20) + 2); body.style.fontSize = it.fs + 'px'; save(); }),
        h('span', { class: 'bd-sep' }));
      NOTE_COLORS.forEach(([c, n]) => bar.append(btn('', 'Note ' + n, () => { it.c = c; el.style.background = c; save(); }, 'background:' + c + ';width:20px;height:20px;border-radius:5px;padding:0;border:1px solid #0003')));
      bar.append(h('span', { class: 'bd-sep' }), btn('⧉', 'Dupliquer', () => { const c = Object.assign({}, it, { id: uidb(), x: Math.min(0.9, it.x + 0.03), y: Math.min(0.9, it.y + 0.04), z: ++zmax }); st.items.push(c); save(); render(); select(c.id); }));
    } else {
      bar.append(btn('−', 'Plus petit', () => { it.s = Math.max(20, (it.s || 56) - 8); el.style.fontSize = it.s + 'px'; save(); drawBar(); }),
        btn('+', 'Plus grand', () => { it.s = Math.min(240, (it.s || 56) + 8); el.style.fontSize = it.s + 'px'; save(); drawBar(); }),
        btn('⧉', 'Dupliquer', () => { const c = Object.assign({}, it, { id: uidb(), x: Math.min(0.9, it.x + 0.03), y: Math.min(0.9, it.y + 0.04), z: ++zmax }); st.items.push(c); save(); render(); select(c.id); }));
    }
    bar.append(btn('🗑', 'Supprimer', () => remove(it.id), 'color:#b91c1c'));
    bar.hidden = false;
    const bw = bar.offsetWidth, x = Math.max(2, Math.min(W() - bw - 2, el.offsetLeft)), y = el.offsetTop - bar.offsetHeight - 6;
    bar.style.left = x + 'px'; bar.style.top = (y < 2 ? el.offsetTop + el.offsetHeight + 6 : y) + 'px';
  }

  /* ----- palette de pictos ----- */
  function openPanel() {
    closePanel();
    let cat = 0; const grid = h('div', { class: 'bd-grid' }), tabs = h('div', { class: 'bd-tabs' });
    const paint = () => {
      tabs.innerHTML = ''; PICTOS.forEach(([n], i) => tabs.append(h('button', { type: 'button', class: 'chip' + (i === cat ? ' on' : ''), onclick: () => { cat = i; paint(); } }, n)));
      grid.innerHTML = ''; PICTOS[cat][1].forEach(e => grid.append(h('button', { type: 'button', class: 'bd-pk', title: 'Ajouter ' + e, onclick: () => addIcon(e) }, e)));
    };
    panel = h('div', { id: 'pictos', role: 'dialog', 'aria-label': 'Pictos' },
      h('div', { class: 'bd-ph' }, h('strong', null, 'Pictos (' + PICTOS.reduce((s, c) => s + c[1].length, 0) + ')'), h('span', { class: 'spacer' }), h('button', { type: 'button', class: 'btn small', onclick: closePanel, 'aria-label': 'Fermer' }, '✕')),
      tabs, grid, h('p', { class: 'hint' }, 'Un clic ajoute le picto au tableau ; glisse-le où tu veux.'));
    document.body.append(panel); paint();
    const r = ($('[data-fly="board"]') || document.body).getBoundingClientRect(), d = document.body.dataset.dock, vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight, pw = panel.offsetWidth, ph = panel.offsetHeight, m = 6;
    let x = d === 'left' ? r.right + m : d === 'right' ? r.left - pw - m : r.left, y = d === 'top' ? r.bottom + m : d === 'bottom' ? r.top - ph - m : r.top;
    panel.style.left = Math.max(m, Math.min(vw - pw - m, x)) + 'px'; panel.style.top = Math.max(m, Math.min(vh - ph - m, y)) + 'px';
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }

  function init(deskEl) {
    desk = deskEl;
    layer = h('div', { id: 'board' }); bar = h('div', { id: 'bdBar', hidden: true });
    desk.append(layer); render();
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.bd-item, #bdBar, #pictos, #flyout')) { if (sel) select(null); } }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closePanel(); if (sel) select(null); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !e.target.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); remove(sel); }
    });
    window.addEventListener('resize', () => { layer.querySelectorAll('.bd-item').forEach(el => { const it = find(el.dataset.id); if (it) place(it, el); }); drawBar(); });
    window.addEventListener('pagehide', () => { clearTimeout(saveT); const b = layer.querySelector('.bd-body:focus'); if (b) { const it = find(b.closest('.bd-item').dataset.id); if (it) it.html = clean(b.innerHTML); } save(); });
  }

  Desk.menus.board = () => ({ title: 'Tableau : notes et pictos', items: [
    ...NOTE_COLORS.map(([c, n]) => ({ icon: h('span', { class: 'sq', style: 'background:' + c + ';border:1px solid #0003' }), name: 'Nouvelle note ' + n, desc: n === 'jaune' ? 'Texte multicolore, déplaçable' : '', run: () => addNote(c) })),
    { icon: '📌', name: 'Pictos…', desc: PICTOS.reduce((s, c) => s + c[1].length, 0) + ' pictos classés par thème', run: openPanel },
    { icon: st.show ? '🙈' : '👁', name: st.show ? 'Masquer le tableau' : 'Afficher le tableau', desc: 'Les notes sont conservées', run: () => { st.show = !st.show; save(); layer.hidden = !st.show; if (!st.show) select(null); } },
    { icon: '🔀', name: st.front ? 'Notes derrière les fenêtres' : 'Notes devant les fenêtres', desc: 'Ordre d\'affichage', run: () => { st.front = !st.front; save(); layer.classList.toggle('back', !st.front); } },
    { icon: '🗑', name: 'Tout effacer', desc: st.items.length + ' élément(s)', run: () => { if (st.items.length && confirm('Supprimer les ' + st.items.length + ' notes et pictos ?')) { st.items = []; sel = null; save(); render(); } } }] });

  return { init, sync: () => { const n = Store.get('board', {}); st.show = n.show !== false; st.front = n.front !== false; st.items = Array.isArray(n.items) ? n.items : []; sel = null; render(); }, addNote, addIcon, count: () => st.items.length };
})();
