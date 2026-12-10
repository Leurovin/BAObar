/* Équipes, tirage au sort, roue */
'use strict';

/* Éditeur de liste de participants (partagé entre Équipes, Tirage et Roue) */
function rosterEditor(onChange) {
  const ta = h('textarea', { placeholder: 'Un prénom par ligne', 'aria-label': 'Liste des participants', value: Roster.get() });
  const count = h('span', { class: 'hint' });
  const upd = () => { count.textContent = Roster.names(ta.value).length + ' participant(s)'; };
  ta.addEventListener('input', () => { Roster.set(ta.value); upd(); onChange && onChange(Roster.names(ta.value)); });
  upd();
  const file = h('input', { type: 'file', accept: '.txt,.csv,text/plain', style: 'display:none', onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    const txt = (await f.text()).split(/\r?\n/).map(l => l.split(/[;,\t]/)[0].trim()).filter(Boolean).join('\n');
    ta.value = txt; ta.dispatchEvent(new Event('input')); file.value = '';
  } });
  const el = h('div', { class: 'col' },
    h('div', { class: 'row' }, h('strong', null, 'Participants'), h('span', { class: 'spacer' }), count),
    ta,
    h('div', { class: 'row' },
      h('button', { class: 'btn small', onclick: () => file.click() }, 'Importer un fichier'),
      h('button', { class: 'btn small', onclick: () => {
        const n = Roster.names(ta.value); ta.value = shuffle(n).join('\n'); ta.dispatchEvent(new Event('input'));
      } }, 'Mélanger l\'ordre'),
      h('button', { class: 'btn small danger', onclick: () => { if (!ta.value || confirm('Vider la liste ?')) { ta.value = ''; ta.dispatchEvent(new Event('input')); } } }, 'Vider'),
      file),
    h('div', { class: 'hint' }, 'Cette liste est partagée par les outils Équipes, Tirage au sort et Roue, et reste enregistrée sur cet appareil.'));
  el.names = () => Roster.names(ta.value);
  return el;
}

const TEAM_COLORS = ['#1f4e9c', '#c2410c', '#15803d', '#7e22ce', '#b45309', '#0e7490', '#be185d', '#4d7c0f', '#4338ca', '#9f1239'];

/* ---------- Équipes ---------- */
registerTool({
  id: 'equipes', name: 'Équipes', icon: '👥', group: 'Groupes', desc: 'Répartition aléatoire en équipes',
  render(root, inst) {
    const ed = rosterEditor();
    const mode = h('select', { 'aria-label': 'Mode' },
      h('option', { value: 'n' }, 'Nombre d\'équipes'), h('option', { value: 'k' }, 'Personnes par équipe'));
    const num = h('input', { type: 'number', min: 1, max: 99, value: inst.store.get('teams_num', 3) });
    const out = h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(210px,1fr));margin-top:16px' });
    let teams = [];
    const doIt = () => {
      const names = ed.names();
      if (names.length < 2) { toast('Ajoute au moins 2 participants.'); return; }
      let n = clamp(parseInt(num.value) || 1, 1, 99);
      inst.store.set('teams_num', n);
      const nt = mode.value === 'n' ? Math.min(n, names.length) : Math.max(1, Math.ceil(names.length / n));
      teams = Array.from({ length: nt }, () => []);
      shuffle(names).forEach((nm, i) => teams[i % nt].push(nm));
      show();
    };
    function show() {
      out.innerHTML = '';
      teams.forEach((t, i) => out.append(h('div', { class: 'team', style: 'border-top-color:' + TEAM_COLORS[i % TEAM_COLORS.length] },
        h('h3', null, 'Équipe ' + (i + 1) + ' (' + t.length + ')'), h('ul', null, t.map(n => h('li', null, n))))));
    }
    const copy = async () => {
      if (!teams.length) return;
      const txt = teams.map((t, i) => 'Équipe ' + (i + 1) + ' : ' + t.join(', ')).join('\n');
      try { await navigator.clipboard.writeText(txt); toast('Copié dans le presse-papiers.'); } catch { toast('Copie impossible sur cet appareil.'); }
    };
    root.append(h('div', { class: 'two' },
      h('div', { class: 'card' }, ed),
      h('div', { class: 'card col' },
        h('strong', null, 'Réglages'),
        h('div', { class: 'row' }, mode, num),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary big', onclick: doIt }, 'Répartir'),
          h('button', { class: 'btn', onclick: copy }, 'Copier le résultat')),
        h('div', { class: 'hint' }, 'Les équipes sont équilibrées : elles ne diffèrent jamais de plus d\'une personne. Relance autant de fois que nécessaire.'))),
      out);
  }
});

/* ---------- Tirage au sort ---------- */
registerTool({
  id: 'tirage', name: 'Tirage au sort', icon: '🎯', group: 'Groupes', desc: 'Désigne une ou plusieurs personnes',
  render(root, inst) {
    let alive = true; Cleanup.add(() => { alive = false; });
    let drawn = inst.store.get('drawn', []);
    const ed = rosterEditor(names => { drawn = drawn.filter(d => names.includes(d)); inst.store.set('drawn', drawn); paintMeta(); });
    const big = h('div', { class: 'bigname' }, '?');
    const hist = h('div', { class: 'history' });
    const meta = h('div', { class: 'hint' });
    const noRepeat = h('input', { type: 'checkbox', checked: inst.store.get('tirage_norep', true), onchange: e => { inst.store.set('tirage_norep', e.target.checked); paintMeta(); } });
    const howMany = h('input', { type: 'number', min: 1, max: 20, value: 1 });
    let busy = false;
    function pool() {
      const names = ed.names();
      return noRepeat.checked ? names.filter(n => !drawn.includes(n)) : names;
    }
    function paintMeta() {
      hist.innerHTML = '';
      drawn.forEach(d => hist.append(h('span', null, d)));
      const total = ed.names().length;
      meta.textContent = noRepeat.checked ? pool().length + ' restant(s) sur ' + total : total + ' participant(s)';
    }
    function go() {
      if (busy) return;
      const p = pool(), k = clamp(parseInt(howMany.value) || 1, 1, 20);
      if (!p.length) { toast(noRepeat.checked ? 'Tout le monde est déjà passé. Réinitialise le tirage.' : 'La liste est vide.'); return; }
      const winners = shuffle(p).slice(0, k);
      busy = true;
      let i = 0, delay = 40;
      const step = () => {
        if (!alive) return;
        if (delay < 330) {
          big.textContent = p[randInt(p.length)];
          Sound.tick();
          delay *= 1.13; setTimeout(step, delay);
        } else {
          big.textContent = winners.join('  ·  ');
          if (winners.length > 1) big.style.fontSize = 'clamp(1.4rem,5cqw,3rem)'; else big.style.fontSize = '';
          Sound.ding();
          if (noRepeat.checked) { drawn.push(...winners); inst.store.set('drawn', drawn); }
          paintMeta(); busy = false;
        }
      };
      step();
    }
    root.append(h('div', { class: 'two' },
      h('div', { class: 'card' }, ed),
      h('div', { class: 'card col' },
        big,
        h('div', { class: 'row center' },
          h('button', { class: 'btn primary big', onclick: go }, 'Tirer au sort'),
          h('label', { class: 'row', style: 'gap:6px' }, howMany, 'personne(s)')),
        h('div', { class: 'row center' },
          h('label', { class: 'check' }, noRepeat, 'Sans remise (ne pas retirer la même personne)'),
          h('button', { class: 'btn small', onclick: () => { drawn = []; inst.store.set('drawn', drawn); big.textContent = '?'; big.style.fontSize = ''; paintMeta(); } }, 'Réinitialiser')),
        meta, hist)));
    paintMeta();
  }
});

/* ---------- Roue ---------- */
registerTool({
  id: 'roue', name: 'Roue', icon: '🎡', group: 'Groupes', desc: 'Roue de la chance personnalisable',
  render(root, inst) {
    let alive = true; Cleanup.add(() => { alive = false; });
    const ta = h('textarea', { 'aria-label': 'Éléments de la roue', value: inst.store.get('wheel_entries', 'Oui\nNon\nPeut-être\nPlus tard') });
    const canvas = h('canvas', { 'aria-label': 'Roue' });
    const result = h('div', { class: 'bigname', style: 'margin-top:10px' }, '');
    const removeWin = h('input', { type: 'checkbox', checked: inst.store.get('wheel_remove', false), onchange: e => inst.store.set('wheel_remove', e.target.checked) });
    let theta = Math.random() * Math.PI * 2, spinning = false;
    const items = () => ta.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const COLORS = ['#1f4e9c', '#c2410c', '#15803d', '#7e22ce', '#b45309', '#0e7490', '#be185d', '#4d7c0f', '#4338ca', '#9f1239'];

    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const size = canvas.clientWidth || 400;
      if (canvas.width !== Math.round(size * dpr)) { canvas.width = canvas.height = Math.round(size * dpr); }
      const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      const r = size / 2 - 4, cx = size / 2, cy = size / 2, list = items(), n = list.length;
      if (!n) { g.fillStyle = '#667085'; g.font = '600 18px system-ui'; g.textAlign = 'center'; g.fillText('Ajoute des éléments', cx, cy); return; }
      const seg = Math.PI * 2 / n;
      for (let i = 0; i < n; i++) {
        const a0 = theta + i * seg, a1 = a0 + seg;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath();
        g.fillStyle = COLORS[i % COLORS.length]; if (n > 1 && n % COLORS.length === 1 && i === n - 1) g.fillStyle = '#475467';
        g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        g.save(); g.translate(cx, cy); g.rotate(a0 + seg / 2);
        const fpx = clamp(r * seg * 0.42, 10, r * 0.13);
        g.font = '700 ' + fpx + 'px system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'right'; g.textBaseline = 'middle';
        let t = list[i]; const maxW = r * 0.78;
        while (g.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -2) + '…';
        g.fillText(t, r * 0.93, 0); g.restore();
      }
      g.beginPath(); g.arc(cx, cy, r * 0.09, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1b2433'; g.stroke();
    }
    const winnerAt = th => {
      const n = items().length, seg = Math.PI * 2 / n, a = ((1.5 * Math.PI - th) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(a / seg) % n;
    };
    function spin() {
      const list = items(); if (spinning || list.length < 2) { if (list.length < 2) toast('Ajoute au moins 2 éléments.'); return; }
      spinning = true; result.textContent = '';
      const n = list.length, seg = Math.PI * 2 / n, i = randInt(n), u = 0.12 + Math.random() * 0.76;
      const base = 1.5 * Math.PI - (i + u) * seg;
      const k = Math.ceil((theta + Math.PI * 2 * (5 + Math.random() * 2) - base) / (Math.PI * 2));
      const from = theta, to = base + k * Math.PI * 2, dur = 5200, t0 = performance.now();
      let lastIdx = winnerAt(from);
      const frame = now => {
        if (!alive) return;
        const p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
        theta = from + (to - from) * e; draw();
        const idx = winnerAt(theta); if (idx !== lastIdx) { lastIdx = idx; Sound.tick(); }
        if (p < 1) requestAnimationFrame(frame);
        else {
          spinning = false; result.textContent = list[i]; Sound.ding();
          if (removeWin.checked) { list.splice(i, 1); ta.value = list.join('\n'); inst.store.set('wheel_entries', ta.value); setTimeout(() => { if (alive) draw(); }, 1800); }
        }
      };
      requestAnimationFrame(frame);
    }
    ta.addEventListener('input', () => { inst.store.set('wheel_entries', ta.value); if (!spinning) draw(); });
    canvas.addEventListener('click', spin);
    const ro = new ResizeObserver(() => { if (!spinning) draw(); }); ro.observe(canvas); Cleanup.add(() => ro.disconnect());

    root.append(h('div', { class: 'two' },
      h('div', null, h('div', { class: 'wheelwrap' }, h('div', { class: 'pointer' }), canvas), result),
      h('div', { class: 'card col' },
        h('div', { class: 'row' }, h('strong', null, 'Éléments de la roue (un par ligne)')),
        ta,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary big', onclick: spin }, 'Lancer la roue'),
          h('button', { class: 'btn small', onclick: () => { ta.value = Roster.get(); ta.dispatchEvent(new Event('input')); } }, 'Charger les participants')),
        h('label', { class: 'check' }, removeWin, 'Retirer le résultat de la roue après le tour'),
        h('div', { class: 'hint' }, 'Tu peux aussi cliquer directement sur la roue pour la lancer.'))));
    requestAnimationFrame(draw); setTimeout(draw, 60);
  }
});
