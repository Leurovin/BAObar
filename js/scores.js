/* Scores et classement : points par équipe, classement et podium, pour projeter */
'use strict';

registerTool({
  id: 'scores', name: 'Scores et classement', icon: '🏆', group: 'Animation', desc: 'Points par équipe, classement et podium',
  render(root, inst) {
    const COLORS = ['#1f4e9c', '#ea580c', '#16a34a', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#475569'];
    const st = Object.assign({ teams: [], step: 1 }, inst.store.get('scores', {}));
    const save = () => inst.store.set('scores', st);
    const uidT = () => 't' + Math.random().toString(36).slice(2, 8);
    const box = h('div', { class: 'col' });
    root.append(box);

    const ranked = () => {
      const s = st.teams.slice().sort((a, b) => b.pts - a.pts), out = []; let rank = 0, prev = null;
      s.forEach((t, i) => { if (t.pts !== prev) { rank = i + 1; prev = t.pts; } out.push({ t, rank }); });
      return out;
    };
    const medal = r => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r + '.';
    function paint() {
      box.innerHTML = '';
      const R = ranked(), max = Math.max(1, ...st.teams.map(t => Math.abs(t.pts)));
      const addIn = h('input', { type: 'text', placeholder: 'Nom de l\'équipe', maxlength: 40, 'aria-label': 'Nom de la nouvelle équipe' });
      const add = () => { const n = addIn.value.trim(); if (!n) return; st.teams.push({ id: uidT(), name: n, pts: 0, color: COLORS[st.teams.length % COLORS.length] }); save(); paint(); };
      addIn.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
      box.append(h('div', { class: 'row' }, addIn, h('button', { class: 'btn small primary', type: 'button', onclick: add }, '+ Équipe'),
        h('button', { class: 'btn small', type: 'button', title: 'Crée une équipe par participant de la liste commune', onclick: () => { const nm = Roster.names(); if (!nm.length) { toast('La liste des participants est vide (outil Équipes).'); return; } nm.forEach(n => { if (!st.teams.some(t => t.name === n)) st.teams.push({ id: uidT(), name: n, pts: 0, color: COLORS[st.teams.length % COLORS.length] }); }); save(); paint(); } }, 'Depuis les participants'),
        h('span', { class: 'spacer' }),
        h('label', { class: 'lab', style: 'flex-direction:row;align-items:center;gap:6px' }, 'Pas',
          h('select', { onchange: e => { st.step = parseInt(e.target.value, 10); save(); } }, [1, 2, 5, 10, 50].map(n => h('option', { value: n, selected: st.step === n }, n)))),
        h('button', { class: 'btn small danger', type: 'button', onclick: () => { if (st.teams.length && confirm('Remettre tous les scores à zéro ?')) { st.teams.forEach(t => { t.pts = 0; }); save(); paint(); } } }, 'Remise à zéro')));
      if (!st.teams.length) { box.append(h('p', { class: 'hint' }, 'Ajoute des équipes : tu fais monter ou descendre leurs points, le classement se met à jour tout seul.')); return; }
      if (R.length >= 3) {   // podium : 2e, 1er, 3e
        const hts = { 1: 150, 2: 110, 3: 80 };
        const pod = h('div', { class: 'sc-podium' }, [R.find(x => x.rank === 2) || R[1], R[0], R.find(x => x.rank === 3) || R[2]].filter(Boolean).map(({ t, rank }) =>
          h('div', { class: 'sc-pcol' }, h('div', { class: 'sc-pname' }, t.name), h('div', { class: 'sc-ppts' }, t.pts),
            h('div', { class: 'sc-pbar', style: 'height:' + (hts[Math.min(rank, 3)] || 70) + 'px;background:' + t.color }, medal(Math.min(rank, 3))))));
        box.append(pod);
      }
      R.forEach(({ t, rank }) => {
        const nameIn = h('input', { type: 'text', value: t.name, maxlength: 40, class: 'sc-name', 'aria-label': 'Nom', onchange: e => { t.name = e.target.value.trim() || t.name; save(); paint(); } });
        const adj = d => { t.pts += d; save(); paint(); };
        box.append(h('div', { class: 'sc-row' },
          h('div', { class: 'sc-rank' }, medal(rank)),
          h('div', { class: 'sc-main' }, nameIn, h('div', { class: 'sc-track' }, h('i', { style: 'width:' + (Math.max(0, t.pts) / max * 100) + '%;background:' + t.color }))),
          h('button', { class: 'btn sc-btn', type: 'button', 'aria-label': 'Retirer ' + st.step + ' point', onclick: () => adj(-st.step) }, '−'),
          h('div', { class: 'sc-pts', 'aria-live': 'polite' }, t.pts),
          h('button', { class: 'btn sc-btn primary', type: 'button', 'aria-label': 'Ajouter ' + st.step + ' point', onclick: () => adj(st.step) }, '+'),
          h('button', { class: 'btn small danger', type: 'button', title: 'Supprimer l\'équipe', 'aria-label': 'Supprimer ' + t.name, onclick: () => { if (confirm('Supprimer « ' + t.name + ' » ?')) { st.teams = st.teams.filter(x => x.id !== t.id); save(); paint(); } } }, '✕')));
      });
    }
    paint();
  }
});
