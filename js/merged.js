/* Regroupe les outils jumeaux en une seule fenêtre (un seul / plusieurs) et range les outils par thème */
'use strict';

(() => {
  const take = id => { const i = Tools.findIndex(t => t.id === id); return i < 0 ? null : Tools.splice(i, 1)[0]; };
  const PAIRS = [
    ['minuteur', 'multitimer', 'Minuteur', '⏳', 'Compte à rebours : un seul ou plusieurs en parallèle'],
    ['chrono', 'multichrono', 'Chronomètre', '⏱️', 'Un ou plusieurs chronomètres, tours, temps de parole'],
    ['de', 'multide', 'Dé', '🎲', 'Un dé ou plusieurs, avec le total'],
    ['compteur', 'multicompteur', 'Compteur', '🔢', 'Un compteur ou plusieurs, par équipe']
  ];
  const OLD = { multitimer: 'minuteur', multichrono: 'chrono', multide: 'de', multicompteur: 'compteur' };

  /* anciennes fenêtres « multi » enregistrées : on les rattache à l'outil regroupé (mode « plusieurs ») */
  function migrate(raw) {
    let d; try { d = JSON.parse(raw); } catch { return raw; }
    if (!d || typeof d !== 'object') return raw;
    const open = new Set((d.open || []).map(String)), map = {};
    const sfx = id => (id.split('~')[1] ? '~' + id.split('~')[1] : ''), base = id => id.split('~')[0];
    (d.open || []).forEach(id => {
      if (!OLD[base(id)]) return;
      let nid = OLD[base(id)] + sfx(id), n = parseInt(sfx(id).slice(1) || '1', 10);
      while (open.has(nid) || Object.values(map).includes(nid)) { n++; nid = OLD[base(id)] + '~' + n; }
      map[id] = nid;
      try { localStorage.setItem('of_mode_' + OLD[base(id)] + (nid.includes('~') ? '~' + nid.split('~')[1] : ''), JSON.stringify('many')); } catch { }
    });
    if (!Object.keys(map).length) return raw;
    const mv = id => map[id] || id;
    d.open = (d.open || []).map(mv); d.order = (d.order || []).map(mv);
    ['rects', 'max', 'collapsed'].forEach(k => { if (d[k]) { const o = {}; Object.keys(d[k]).forEach(i => { o[mv(i)] = d[k][i]; }); d[k] = o; } });
    return JSON.stringify(d);
  }
  try { const raw = localStorage.getItem('of_desk'); if (raw) { const m = migrate(raw); if (m !== raw) localStorage.setItem('of_desk', m); } } catch { }

  PAIRS.forEach(([a, b, name, icon, desc]) => {
    const A = take(a), B = take(b); if (!A || !B) { if (A) Tools.push(A); if (B) Tools.push(B); return; }
    registerTool({
      id: a, name, icon, group: A.group, desc,
      render(root, inst) {
        const key = 'mode_' + a; let mode = inst.store.get(key, 'one') === 'many' ? 'many' : 'one';
        const seg = h('div', { class: 'chips mg-seg', role: 'group', 'aria-label': 'Nombre' });
        const box = h('div', { style: 'display:contents' });
        let sub = null;
        const parent = typeof CTX !== 'undefined' ? CTX : null;
        if (parent) parent.cleanups.push(() => { if (sub) disposeContext(sub); });
        const show = () => {
          if (sub) disposeContext(sub); sub = newContext(); box.innerHTML = '';
          withContext(sub, () => { try { (mode === 'one' ? A : B).render(box, inst); } catch (e) { console.error(e); box.append(h('div', { class: 'card' }, 'Erreur : ' + e.message)); } });
        };
        const paintSeg = () => {
          seg.innerHTML = '';
          [['one', 'Un seul'], ['many', 'Plusieurs']].forEach(([k, t]) => seg.append(h('button', { type: 'button', class: 'chip' + (mode === k ? ' on' : ''), 'aria-pressed': String(mode === k), onclick: () => { if (mode === k) return; mode = k; inst.store.set(key, mode); paintSeg(); show(); } }, t)));
        };
        paintSeg(); root.append(seg, box); show();
      }
    });
  });

  /* rangement par thème */
  const GROUP = { minuteur: 'Temps', chrono: 'Temps', horloge: 'Temps', feu: 'Temps', frise: 'Temps', equipes: 'Groupes', plan: 'Groupes', tirage: 'Groupes', roue: 'Groupes', de: 'Groupes', compteur: 'Animation', scores: 'Animation', participation: 'Animation', quiz: 'Animation' };
  const ORDER = Object.keys(GROUP);
  Tools.forEach(t => { if (GROUP[t.id]) t.group = GROUP[t.id]; });
  Tools.sort((x, y) => (ORDER.indexOf(x.id) + 1 || 99) - (ORDER.indexOf(y.id) + 1 || 99));
})();
