/* Diffusion (côté vidéoprojecteur) : reproduit en lecture seule ce que le présentateur envoie */
'use strict';

(() => {
  const stage = $('#desk'), scr = $('#lvScreen'), hint = $('#lvHint');
  let ctxs = [], deb = 0;
  Welcome.init(stage); Board.init(stage);
  const L = () => Object.assign({ mode: 'all', ids: [], slides: false, board: true, draw: false, screen: 'none' }, Store.get('live', {}));

  function applyScreen() {
    const l = L(); scr.className = l.screen === 'none' ? '' : l.screen; scr.hidden = l.screen === 'none';
    scr.style.backgroundImage = l.screen === 'image' ? 'url("' + Store.get('live_bg', '') + '")' : '';
  }
  function applyExtras() {
    const l = L(), bd = Store.get('board', {}), layer = $('#board');
    if (layer) layer.hidden = !(l.board && bd.show !== false);
    if (l.slides) Welcome.present(); else Welcome.endPresent();
  }
  const dv = h('canvas', { id: 'lvDraw' }); document.body.append(dv);
  function paintDraw() {
    const l = L(), dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    dv.hidden = !l.draw; if (!l.draw) return;
    dv.width = Math.round(W * dpr); dv.height = Math.round(H * dpr); dv.style.width = W + 'px'; dv.style.height = H + 'px';
    const g = dv.getContext('2d'); g.scale(dpr, dpr);
    (Store.get('live_draw', []) || []).forEach(s => {
      const p = s.pts.map(q => [q[0] * W, q[1] * H]); if (!p.length) return;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      if (s.tool === 'erase') { g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; g.lineWidth = s.size * W * 4; }
      else if (s.tool === 'hl') { g.globalAlpha = 0.35; g.strokeStyle = s.color; g.lineWidth = s.size * W * 4; g.lineCap = 'butt'; }
      else { g.strokeStyle = s.color; g.lineWidth = Math.max(1, s.size * W); }
      g.beginPath();
      if (s.tool === 'arrow') {
        const a = p[0], b = p[p.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), Ln = 12 + s.size * W * 3;
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
        g.moveTo(b[0], b[1]); g.lineTo(b[0] - Ln * Math.cos(ang - 0.45), b[1] - Ln * Math.sin(ang - 0.45));
        g.moveTo(b[0], b[1]); g.lineTo(b[0] - Ln * Math.cos(ang + 0.45), b[1] - Ln * Math.sin(ang + 0.45));
      } else { g.moveTo(p[0][0], p[0][1]); if (p.length === 1) g.lineTo(p[0][0] + 0.1, p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); }
      g.stroke(); g.restore();
    });
  }
  function layout() {
    ctxs.forEach(disposeContext); ctxs = [];
    ClockSet.all.length = 0; ClockSet.byKey = {};   /* les horloges sont relues depuis le stockage du présentateur */
    stage.querySelectorAll('.lv-box').forEach(e => e.remove());
    const l = L(), d = Object.assign({ open: [], rects: {}, collapsed: {} }, Store.get('desk', {}));
    const ids = (d.open || []).filter(id => Tools.find(t => t.id === id.split('~')[0]) && !(d.collapsed || {})[id] && (l.mode === 'all' || l.ids.includes(id)));
    document.body.classList.toggle('empty', !ids.length);
    if (!ids.length) { applyExtras(); return; }
    const R = ids.map((id, k) => Object.assign({ id }, (d.rects || {})[id] || { x: k * 24, y: k * 24, w: 480, h: 560 }));
    /* 1) on crée chaque outil à sa largeur et on mesure sa vraie hauteur (pas de vide inutile) */
    R.forEach(r => {
      const tool = Tools.find(t => t.id === r.id.split('~')[0]), n = parseInt(r.id.split('~')[1] || '1', 10);
      r.w = Math.min(r.w, ({ minuteur: 330, chrono: 380, feu: 190, compteur: 330, horloge: 330, de: 330 })[tool.id] || r.w);
      const body = h('div', { class: 'win-body' });
      r.win = h('section', { class: 'win', 'data-tool': tool.id, style: 'left:0;top:0;width:' + r.w + 'px;height:auto;transform-origin:0 0' },
        h('div', { class: 'win-title' }, h('span', null, tool.icon), h('span', { class: 'nm' }, tool.name + (n > 1 ? ' ' + n : ''))), body);
      r.box = h('div', { class: 'lv-box', style: 'position:absolute;left:0;top:0' }, r.win);
      stage.append(r.box);
      const c = newContext(); ctxs.push(c);
      withContext(c, () => { try { tool.render(body, { id: r.id, n, store: scopedStore(n) }); } catch (e) { console.error(e); } });
    });
    R.forEach(r => {
      r.win.style.height = '2000px';
      const bd = r.win.querySelector('.win-body'), top = bd.getBoundingClientRect().top;
      const bottom = Math.max(0, ...[...bd.querySelectorAll('*')].filter(c => c.offsetHeight && c.offsetHeight < 1500).map(c => c.getBoundingClientRect().bottom));
      r.h = Math.max(60, (bottom - top) + 8);
    });
    const W = stage.clientWidth, H = stage.clientHeight, m = 16, gap = 16;
    /* rangement en rangées, sans chevauchement : on réduit l'échelle jusqu'à ce que tout tienne */
    const pack = s => {
      const rows = []; let row = { items: [], w: 0, h: 0 };
      R.forEach(r => {
        const w = r.w * s, hh = r.h * s;
        if (row.items.length && row.w + gap + w > W - 2 * m) { rows.push(row); row = { items: [], w: 0, h: 0 }; }
        row.items.push({ r, w, h: hh }); row.w += (row.items.length > 1 ? gap : 0) + w; row.h = Math.max(row.h, hh);
      });
      rows.push(row);
      return { rows, H: rows.reduce((t, x) => t + x.h, 0) + gap * (rows.length - 1) };
    };
    let s = 1, P = pack(s);
    while ((P.H > H - 2 * m || R.some(r => r.w * s > W - 2 * m)) && s > 0.25) { s = Math.round((s - 0.05) * 100) / 100; P = pack(s); }
    let y = (H - P.H) / 2;
    P.rows.forEach(row => {
      let x = (W - row.w) / 2;
      row.items.forEach(({ r, w, h: hh }) => {
        r.win.style.height = r.h + 'px'; r.win.style.transform = 'scale(' + s + ')';
        r.box.style.cssText = 'position:absolute;left:' + x + 'px;top:' + (y + (row.h - hh) / 2) + 'px;width:' + w + 'px;height:' + hh + 'px';
        x += w + gap;
      });
      y += row.h + gap;
    });
    applyExtras();
  }
  const later = () => { clearTimeout(deb); deb = setTimeout(layout, 120); };
  window.addEventListener('storage', e => {
    const k = e.key; if (!k || !k.startsWith('of_')) return;
    if (k === 'of_welcome_i') Welcome.sync();
    else if (k === 'of_live_draw') paintDraw();
    else if (k === 'of_board') { Board.sync(); applyExtras(); }
    else if (k === 'of_live' || k === 'of_live_bg') { applyScreen(); paintDraw(); later(); }
    else if (!['of_prefs', 'of_sound', 'of_sessions', 'of_welcome', 'of_live_draw'].includes(k)) later();
  });
  window.addEventListener('resize', () => { later(); paintDraw(); });
  const fs = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); };
  document.addEventListener('dblclick', fs);
  document.addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') fs(); });
  let ht = 0; const showHint = () => { document.body.classList.add('hint'); clearTimeout(ht); ht = setTimeout(() => document.body.classList.remove('hint'), 3500); };
  document.addEventListener('pointermove', showHint); showHint();
  Loop.start(); applyScreen(); paintDraw(); layout();
})();
