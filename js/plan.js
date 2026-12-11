/* Plan de salle : tables et places, pour savoir qui est où */
'use strict';

registerTool({
  id: 'plan', name: 'Plan de salle', icon: '🪑', group: 'Groupes', desc: 'Qui est où : tables, places, placement au hasard',
  render(root, inst) {
    const st = Object.assign({ tables: [], pick: '' }, inst.store.get('plan', {}));
    const save = () => inst.store.set('plan', st);
    const uidT = () => 't' + Math.random().toString(36).slice(2, 8);
    const area = h('div', { class: 'pl-area' }), side = h('div', { class: 'pl-side' }), top = h('div', { class: 'row' });
    const status = h('div', { class: 'hint', role: 'status' });
    root.append(h('div', { class: 'pl' }, top, h('div', { class: 'pl-main' }, area, side), status));

    const placed = () => new Set(st.tables.flatMap(t => t.seats).filter(Boolean));
    const where = n => { for (const t of st.tables) { const i = t.seats.indexOf(n); if (i >= 0) return { t, i }; } return null; };

    function paint() {
      const names = Roster.names(), used = placed();
      /* barre du haut */
      top.innerHTML = '';
      const find = h('input', { type: 'search', placeholder: 'Qui est où ? (nom)', 'aria-label': 'Chercher une personne', style: 'width:160px', oninput: e => {
        const q = e.target.value.trim().toLowerCase(); area.querySelectorAll('.pl-seat').forEach(s => s.classList.remove('hit'));
        if (!q) { status.textContent = ''; return; }
        const hits = [...area.querySelectorAll('.pl-seat')].filter(s => s.dataset.n && s.dataset.n.toLowerCase().includes(q)); hits.forEach(s => s.classList.add('hit'));
        status.textContent = hits.length ? hits.map(s => s.dataset.n + ' : ' + s.dataset.where).join(' · ') : 'Pas placé(e) ou introuvable.';
      } });
      top.append(find,
        h('button', { class: 'btn small primary', type: 'button', onclick: () => { const n = st.tables.length; st.tables.push({ id: uidT(), label: 'Table ' + (n + 1), n: 6, x: 10 + (n % 3) * 230, y: 10 + Math.floor(n / 3) * 170, seats: Array(6).fill('') }); save(); paint(); } }, '+ Table'),
        h('button', { class: 'btn small', type: 'button', title: 'Place au hasard les personnes non placées dans les places libres', onclick: () => {
          const free = []; st.tables.forEach(t => t.seats.forEach((s, i) => { if (!s) free.push([t, i]); }));
          const todo = shuffle(Roster.names().filter(n => !placed().has(n))), fr = shuffle(free); let k = 0;
          while (todo.length && fr.length) { const [t, i] = fr.pop(); t.seats[i] = todo.pop(); k++; }
          save(); paint(); status.textContent = k + ' personne(s) placée(s)' + (todo.length ? ', il manque ' + todo.length + ' place(s).' : '.');
        } }, '🎲 Placer au hasard'),
        h('button', { class: 'btn small danger', type: 'button', onclick: () => { if (confirm('Vider toutes les places ?')) { st.tables.forEach(t => { t.seats = t.seats.map(() => ''); }); save(); paint(); } } }, 'Vider'));
      /* tables */
      area.innerHTML = '';
      if (!st.tables.length) area.append(h('p', { class: 'hint', style: 'padding:12px' }, 'Ajoute des tables, puis clique un nom à droite et une place pour l\'y asseoir. La liste des participants est celle de l\'outil Équipes.'));
      st.tables.forEach(t => {
        const half = Math.ceil(t.n / 2), seat = i => {
          const n = t.seats[i], el = h('button', { type: 'button', class: 'pl-seat' + (n ? ' full' : ''), 'data-n': n || '', 'data-where': t.label + ', place ' + (i + 1), title: n ? n + ' (clic : libérer)' : 'Place libre', onclick: () => {
            if (n) { t.seats[i] = ''; save(); paint(); return; }
            if (!st.pick) { status.textContent = 'Choisis d\'abord un nom dans la liste à droite.'; return; }
            const w = where(st.pick); if (w) w.t.seats[w.i] = '';
            t.seats[i] = st.pick; st.pick = ''; save(); paint();
          } }, n || '—');
          return el;
        };
        const card = h('div', { class: 'pl-table', style: 'left:' + t.x + 'px;top:' + t.y + 'px' },
          h('div', { class: 'pl-th', title: 'Glisser pour déplacer' },
            h('input', { type: 'text', value: t.label, maxlength: 24, 'aria-label': 'Nom de la table', onchange: e => { t.label = e.target.value.trim() || t.label; save(); paint(); }, onpointerdown: e => e.stopPropagation() }),
            h('select', { 'aria-label': 'Nombre de places', onpointerdown: e => e.stopPropagation(), onchange: e => { const n = parseInt(e.target.value, 10); t.seats = Array.from({ length: n }, (_, i) => t.seats[i] || ''); t.n = n; save(); paint(); } },
              Array.from({ length: 11 }, (_, i) => i + 2).map(n => h('option', { value: n, selected: t.n === n }, n + ' pl.'))),
            h('button', { class: 'btn small danger', type: 'button', title: 'Supprimer la table', 'aria-label': 'Supprimer la table', onpointerdown: e => e.stopPropagation(), onclick: () => { if (confirm('Supprimer « ' + t.label + ' » ?')) { st.tables = st.tables.filter(x => x !== t); save(); paint(); } } }, '✕')),
          h('div', { class: 'pl-row' }, Array.from({ length: half }, (_, i) => seat(i))),
          h('div', { class: 'pl-desk' }, t.label),
          h('div', { class: 'pl-row' }, Array.from({ length: t.n - half }, (_, i) => seat(half + i))));
        const hd = card.querySelector('.pl-th');
        hd.addEventListener('pointerdown', e => {
          if (e.button > 0) return; const sx = e.clientX, sy = e.clientY, ox = t.x, oy = t.y; hd.setPointerCapture(e.pointerId);
          const mv = ev => { t.x = Math.max(0, ox + ev.clientX - sx); t.y = Math.max(0, oy + ev.clientY - sy); card.style.left = t.x + 'px'; card.style.top = t.y + 'px'; };
          const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); save(); };
          hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up);
        });
        area.append(card);
      });
      /* liste des personnes */
      side.innerHTML = '';
      side.append(h('strong', null, 'À placer (' + names.filter(n => !used.has(n)).length + ')'));
      if (!names.length) side.append(h('p', { class: 'hint' }, 'Liste vide : renseigne les participants dans l\'outil Équipes.'));
      names.forEach(n => {
        const w = where(n), b = h('button', { type: 'button', class: 'pl-name' + (st.pick === n ? ' pick' : '') + (w ? ' done' : ''), title: w ? 'Placé(e) : ' + w.t.label + ', place ' + (w.i + 1) : 'Cliquer puis choisir une place',
          onclick: () => { st.pick = st.pick === n ? '' : n; save(); paint(); } }, (w ? '✓ ' : '') + n);
        side.append(b);
      });
    }
    paint();
  }
});
