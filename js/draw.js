/* Dessin et annotations par-dessus l'écran (y compris le diaporama) */
'use strict';

const Draw = (() => {
  const COLORS = ['#d32f2f', '#1565c0', '#2e7d32', '#ef6c00', '#111111', '#ffffff', '#f9d71c'];
  let cv, ctx, bar, on = false, strokes = [], cur = null, tool = 'pen', color = '#d32f2f', size = 4, dpr = 1;

  let pubT = 0;
  function publish() {   /* copie normalisée pour la fenêtre de diffusion */
    clearTimeout(pubT);
    pubT = setTimeout(() => Store.set('live_draw', strokes.map(s => ({ tool: s.tool, color: s.color, size: s.size / innerWidth, pts: s.pts.map(p => [+(p[0] / innerWidth).toFixed(4), +(p[1] / innerHeight).toFixed(4)]) }))), 60);
  }
  function redrawAll() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    strokes.forEach(drawStroke);
  }
  function drawStroke(s) {
    const p = s.pts; if (!p.length) return;
    ctx.save(); ctx.scale(dpr, dpr);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (s.tool === 'erase') { ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; ctx.lineWidth = s.size * 4; }
    else if (s.tool === 'hl') { ctx.globalAlpha = 0.35; ctx.strokeStyle = s.color; ctx.lineWidth = s.size * 4; ctx.lineCap = 'butt'; }
    else { ctx.strokeStyle = s.color; ctx.lineWidth = s.size; }
    ctx.beginPath();
    if (s.tool === 'arrow') {
      const [a, b] = [p[0], p[p.length - 1]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 12 + s.size * 3;
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45));
      ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45));
    } else {
      ctx.moveTo(p[0][0], p[0][1]);
      if (p.length === 1) ctx.lineTo(p[0][0] + 0.1, p[0][1]);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    }
    ctx.stroke(); ctx.restore();
  }
  function resize() {
    dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; redrawAll();
  }
  const pt = e => [e.clientX, e.clientY];
  function paintBar() {
    bar.innerHTML = '';
    const b = (t, title, fn, on2, st2) => { const x = h('button', { type: 'button', class: 'dr-b' + (on2 ? ' on' : ''), title, 'aria-label': title, onclick: fn }, t); if (st2) x.style.cssText = st2; return x; };
    [['pen', '✏️', 'Stylo'], ['hl', '🖍️', 'Surligneur'], ['arrow', '↗', 'Flèche'], ['erase', '🧽', 'Gomme']].forEach(([k, i, t]) => bar.append(b(i, t, () => { tool = k; paintBar(); }, tool === k)));
    bar.append(h('span', { class: 'dr-sep' }));
    COLORS.forEach(c => bar.append(b('', 'Couleur ' + c, () => { color = c; if (tool === 'erase') tool = 'pen'; paintBar(); }, color === c && tool !== 'erase', 'background:' + c + ';width:24px;height:24px;border-radius:50%;padding:0;border:2px solid ' + (color === c ? '#1f4e9c' : '#0004'))));
    bar.append(h('span', { class: 'dr-sep' }));
    [[3, '•'], [7, '●'], [14, '⬤']].forEach(([n, t]) => bar.append(b(t, 'Épaisseur ' + n, () => { size = n; paintBar(); }, size === n)));
    bar.append(h('span', { class: 'dr-sep' }),
      b('↶', 'Annuler le dernier trait', () => { strokes.pop(); redrawAll(); publish(); }),
      b('🗑', 'Tout effacer', () => { strokes = []; redrawAll(); publish(); }),
      b('✕ Quitter', 'Quitter le mode dessin (les traits restent affichés)', () => set(false)));
  }
  function set(v) {
    on = v; cv.classList.toggle('on', on); bar.hidden = !on;
    const btn = $('#btnDraw'); if (btn) btn.classList.toggle('on', on);
    if (on) paintBar();
  }
  function init() {
    cv = h('canvas', { id: 'drawCv', 'aria-hidden': 'true' }); bar = h('div', { id: 'drawBar', hidden: true, role: 'toolbar', 'aria-label': 'Outils de dessin' });
    document.body.append(cv, bar); ctx = cv.getContext('2d'); resize();
    addEventListener('resize', resize); Store.set('live_draw', []);
    cv.addEventListener('pointerdown', e => {
      if (!on || e.button > 0) return; e.preventDefault(); cv.setPointerCapture(e.pointerId);
      cur = { tool, color, size, pts: [pt(e)] }; strokes.push(cur); redrawAll(); publish();
    });
    cv.addEventListener('pointermove', e => {
      if (!cur) return;
      if (cur.tool === 'arrow') cur.pts = [cur.pts[0], pt(e)]; else cur.pts.push(pt(e));
      redrawAll(); publish();
    });
    const end = () => { cur = null; publish(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    document.addEventListener('keydown', e => { if (on && e.key === 'Escape') set(false); });
    const btn = $('#btnDraw'); if (btn) btn.addEventListener('click', () => set(!on));
  }
  return { init, set, toggle: () => set(!on), isOn: () => on };
})();
