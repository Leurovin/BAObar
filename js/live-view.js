/* Diffusion (côté vidéoprojecteur) : reproduit en lecture seule ce que le présentateur envoie */
'use strict';

(() => {
  const stage = $('#desk'), scr = $('#lvScreen'), hint = $('#lvHint');
  let ctxs = [], deb = 0;
  Welcome.init(stage); Board.init(stage);
  const L = () => Object.assign({ mode: 'all', ids: [], slides: false, board: true, screen: 'none' }, Store.get('live', {}));

  function applyScreen() {
    const l = L(); scr.className = l.screen === 'none' ? '' : l.screen; scr.hidden = l.screen === 'none';
    scr.style.backgroundImage = l.screen === 'image' ? 'url("' + Store.get('live_bg', '') + '")' : '';
  }
  function applyExtras() {
    const l = L(), bd = Store.get('board', {}), layer = $('#board');
    if (layer) layer.hidden = !(l.mode === 'all' ? bd.show !== false : l.board);
    if (l.slides) Welcome.present(); else Welcome.endPresent();
  }
  function layout() {
    ctxs.forEach(disposeContext); ctxs = [];
    stage.querySelectorAll('.lv-box').forEach(e => e.remove());
    const l = L(), d = Object.assign({ open: [], rects: {}, collapsed: {} }, Store.get('desk', {}));
    const ids = (d.open || []).filter(id => Tools.find(t => t.id === id.split('~')[0]) && !(d.collapsed || {})[id] && (l.mode === 'all' || l.ids.includes(id)));
    document.body.classList.toggle('empty', !ids.length);
    if (!ids.length) { applyExtras(); return; }
    const R = ids.map((id, k) => Object.assign({ id }, (d.rects || {})[id] || { x: k * 24, y: k * 24, w: 480, h: 560 }));
    const x0 = Math.min(...R.map(r => r.x)), y0 = Math.min(...R.map(r => r.y)), x1 = Math.max(...R.map(r => r.x + r.w)), y1 = Math.max(...R.map(r => r.y + r.h));
    const W = stage.clientWidth, H = stage.clientHeight, m = 16, s = Math.min((W - 2 * m) / (x1 - x0), (H - 2 * m) / (y1 - y0), 3);
    const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
    R.forEach(r => {
      const tool = Tools.find(t => t.id === r.id.split('~')[0]), n = parseInt(r.id.split('~')[1] || '1', 10);
      const body = h('div', { class: 'win-body' });
      const win = h('section', { class: 'win', style: 'left:0;top:0;width:' + r.w + 'px;height:' + r.h + 'px;transform:scale(' + s + ');transform-origin:0 0' },
        h('div', { class: 'win-title' }, h('span', null, tool.icon), h('span', { class: 'nm' }, tool.name + (n > 1 ? ' ' + n : ''))), body);
      stage.append(h('div', { class: 'lv-box', style: 'position:absolute;left:' + (ox + (r.x - x0) * s) + 'px;top:' + (oy + (r.y - y0) * s) + 'px;width:' + r.w * s + 'px;height:' + r.h * s + 'px' }, win));
      const c = newContext(); ctxs.push(c);
      withContext(c, () => { try { tool.render(body, { id: r.id, n, store: scopedStore(n) }); } catch (e) { console.error(e); } });
    });
    applyExtras();
  }
  const later = () => { clearTimeout(deb); deb = setTimeout(layout, 120); };
  window.addEventListener('storage', e => {
    const k = e.key; if (!k || !k.startsWith('of_')) return;
    if (k === 'of_welcome_i') Welcome.sync();
    else if (k === 'of_board') { Board.sync(); applyExtras(); }
    else if (k === 'of_live' || k === 'of_live_bg') { applyScreen(); later(); }
    else if (!['of_prefs', 'of_sound', 'of_sessions', 'of_welcome'].includes(k)) later();
  });
  window.addEventListener('resize', later);
  const fs = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); };
  document.addEventListener('dblclick', fs);
  document.addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') fs(); });
  let ht = 0; const showHint = () => { document.body.classList.add('hint'); clearTimeout(ht); ht = setTimeout(() => document.body.classList.remove('hint'), 3500); };
  document.addEventListener('pointermove', showHint); showHint();
  Loop.start(); applyScreen(); layout();
})();
