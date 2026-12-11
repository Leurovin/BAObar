/* Questions-réponses : questions ouvertes, QCM en couleurs, propositions libres, avec indice */
'use strict';

registerTool({
  id: 'quiz', name: 'Questions-réponses', icon: '❓', group: 'Animation', desc: 'Questions ouvertes, QCM en couleurs, propositions libres, indice',
  render(root, inst) {
    const COL = ['#e21b3c', '#1368ce', '#d89e00', '#26890c', '#7c3aed', '#0891b2'];
    const st = Object.assign({ qs: [], i: 0, shown: false }, inst.store.get('quiz', {}));
    if (!Array.isArray(st.qs)) st.qs = [];
    const save = () => inst.store.set('quiz', { qs: st.qs, i: st.i, shown: st.shown });
    const uid = () => 'q' + Math.random().toString(36).slice(2, 8);
    const TYPES = { open: 'Question ouverte', qcm: 'QCM A B C D', free: 'Propositions libres (vrai, faux…)' };
    let editing = false, openIdx = -1;
    const box = h('div', { class: 'qz' }); root.append(box);
    const mk = type => type === 'qcm' ? { id: uid(), type, text: '', hint: '', opts: ['', '', '', ''].map(t => ({ t, ok: false })) }
      : type === 'free' ? { id: uid(), type, text: '', hint: '', opts: [{ t: 'Vrai', ok: false }, { t: 'Faux', ok: false }] }
      : { id: uid(), type: 'open', text: '', hint: '', answer: '' };
    const hasOk = q => q.type === 'open' ? !!(q.answer || '').trim() : (q.opts || []).some(o => o.ok);

    /* ---------- vue de présentation ---------- */
    function paintShow() {
      box.innerHTML = '';
      const n = st.qs.length; st.i = Math.max(0, Math.min(st.i, n - 1));
      const q = st.qs[st.i];
      const nav = h('div', { class: 'row qz-nav' },
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Question précédente', onclick: () => go(-1) }, '◀'),
        h('span', { class: 'qz-count' }, n ? (st.i + 1) + ' / ' + n : '0 question'),
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Question suivante', onclick: () => go(1) }, '▶'),
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn small', type: 'button', onclick: () => { editing = true; openIdx = n ? st.i : -1; paint(); } }, '✏️ Modifier les questions'));
      box.append(nav);
      if (!q) {
        box.append(h('p', { class: 'hint' }, 'Aucune question. Crée la première, ou charge trois exemples pour voir les trois types.'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { st.qs = samples(); st.i = 0; st.shown = false; save(); paint(); } }, 'Charger des exemples'));
        return;
      }
      box.append(h('div', { class: 'qz-q' }, q.text || '(question sans texte)'));
      if ((q.hint || '').trim()) box.append(h('div', { class: 'qz-hint' }, '💡 ' + q.hint));
      if (q.type === 'open') {
        if (st.shown) box.append(h('div', { class: 'qz-ans' }, q.answer));
      } else {
        const g = h('div', { class: 'qz-grid n' + Math.min(q.opts.length, 6) });
        q.opts.forEach((o, k) => {
          const cls = 'qz-opt' + (st.shown && hasOk(q) ? (o.ok ? ' ok' : ' ko') : '');
          g.append(h('div', { class: cls, style: 'background:' + COL[k % COL.length] },
            h('span', { class: 'qz-let' }, q.type === 'qcm' ? 'ABCDEF'[k] : (k + 1)), h('span', { class: 'qz-lab' }, o.t || '…'), st.shown && o.ok ? h('span', { class: 'qz-tick' }, '✔') : null));
        });
        box.append(g);
      }
      if (hasOk(q)) box.append(h('div', { class: 'row qz-act' }, h('button', { class: 'btn primary big', type: 'button', onclick: () => { st.shown = !st.shown; save(); paint(); } }, st.shown ? 'Masquer la réponse' : 'Afficher la réponse')));
    }
    function go(d) { const n = st.qs.length; if (!n) return; st.i = (st.i + d + n) % n; st.shown = false; save(); paint(); }

    /* ---------- vue d'édition ---------- */
    function paintEdit() {
      box.innerHTML = '';
      const add = type => { st.qs.push(mk(type)); openIdx = st.qs.length - 1; save(); paint(); };
      box.append(h('div', { class: 'row' },
        h('button', { class: 'btn small primary', type: 'button', onclick: () => add('open') }, '+ Ouverte'),
        h('button', { class: 'btn small primary', type: 'button', onclick: () => add('qcm') }, '+ QCM'),
        h('button', { class: 'btn small primary', type: 'button', onclick: () => add('free') }, '+ Propositions'),
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn small', type: 'button', onclick: () => { editing = false; st.shown = false; save(); paint(); } }, '✓ Terminé')));
      if (!st.qs.length) box.append(h('p', { class: 'hint' }, 'Ajoute une question avec les boutons ci-dessus.'));
      st.qs.forEach((q, idx) => {
        const move = d => { const j = idx + d; if (j < 0 || j >= st.qs.length) return; [st.qs[idx], st.qs[j]] = [st.qs[j], st.qs[idx]]; openIdx = j; save(); paint(); };
        const head = h('div', { class: 'qz-erow' },
          h('button', { class: 'qz-etitle', type: 'button', onclick: () => { openIdx = openIdx === idx ? -1 : idx; paint(); } }, (idx + 1) + '. ' + ({ open: '💬', qcm: '🅰️', free: '☑️' }[q.type]) + ' ' + (q.text || '(sans texte)')),
          h('button', { class: 'btn small', type: 'button', title: 'Monter', 'aria-label': 'Monter', onclick: () => move(-1) }, '▲'),
          h('button', { class: 'btn small', type: 'button', title: 'Descendre', 'aria-label': 'Descendre', onclick: () => move(1) }, '▼'),
          h('button', { class: 'btn small', type: 'button', title: 'Dupliquer', 'aria-label': 'Dupliquer', onclick: () => { const c = JSON.parse(JSON.stringify(q)); c.id = uid(); st.qs.splice(idx + 1, 0, c); openIdx = idx + 1; save(); paint(); } }, '⧉'),
          h('button', { class: 'btn small danger', type: 'button', title: 'Supprimer', 'aria-label': 'Supprimer', onclick: () => { if (confirm('Supprimer cette question ?')) { st.qs.splice(idx, 1); openIdx = -1; save(); paint(); } } }, '✕'));
        const card = h('div', { class: 'qz-ecard' }, head);
        if (openIdx === idx) card.append(form(q));
        box.append(card);
      });
    }
    function form(q) {
      const f = h('div', { class: 'qz-form' });
      const inp = (label, val, set, tall) => h('label', { class: 'lab' }, label, h(tall ? 'textarea' : 'input', { type: 'text', value: val, rows: 2, oninput: e => { set(e.target.value); save(); } }));
      f.append(h('label', { class: 'lab' }, 'Type',
        h('select', { onchange: e => { const nq = mk(e.target.value); nq.id = q.id; nq.text = q.text; nq.hint = q.hint; st.qs[st.qs.indexOf(q)] = nq; save(); paint(); } },
          Object.entries(TYPES).map(([k, t]) => h('option', { value: k, selected: q.type === k }, t)))));
      f.append(inp('Question', q.text, v => { q.text = v; }, true));
      f.append(inp('Indice sous la question (facultatif)', q.hint, v => { q.hint = v; }));
      if (q.type === 'open') f.append(inp('Réponse (affichée au clic)', q.answer, v => { q.answer = v; }, true));
      else {
        f.append(h('div', { class: 'hint' }, 'Coche la ou les bonnes propositions (aucune : pas de bouton « Afficher la réponse »).'));
        q.opts.forEach((o, k) => {
          f.append(h('div', { class: 'row qz-orow' },
            h('span', { class: 'qz-dot', style: 'background:' + COL[k % COL.length] }, q.type === 'qcm' ? 'ABCDEF'[k] : k + 1),
            h('input', { type: 'text', value: o.t, placeholder: 'Proposition', 'aria-label': 'Proposition ' + (k + 1), oninput: e => { o.t = e.target.value; save(); } }),
            h('label', { class: 'qz-ok' }, h('input', { type: 'checkbox', checked: !!o.ok, onchange: e => { if (q.type === 'qcm' && e.target.checked) q.opts.forEach(x => { x.ok = false; }); o.ok = e.target.checked; save(); paint(); } }), ' bonne'),
            q.type === 'free' && q.opts.length > 2 ? h('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Retirer', onclick: () => { q.opts.splice(k, 1); save(); paint(); } }, '✕') : null));
        });
        if (q.type === 'free' && q.opts.length < 6) f.append(h('button', { class: 'btn small', type: 'button', onclick: () => { q.opts.push({ t: '', ok: false }); save(); paint(); } }, '+ Proposition'));
      }
      return f;
    }
    function samples() {
      return [
        { id: uid(), type: 'open', text: 'Quel est le numéro d\'urgence européen ?', hint: '', answer: '112' },
        { id: uid(), type: 'qcm', text: 'Que fait-on en premier devant une victime inconsciente ?', hint: 'Voir fiche 12 du règlement intérieur', opts: [{ t: 'Protéger', ok: true }, { t: 'Déplacer', ok: false }, { t: 'Donner à boire', ok: false }, { t: 'Attendre', ok: false }] },
        { id: uid(), type: 'free', text: 'Le casque est obligatoire pour tous les participants.', hint: '', opts: [{ t: 'Vrai', ok: true }, { t: 'Faux', ok: false }] }
      ];
    }
    function paint() { editing ? paintEdit() : paintShow(); }
    paint();
  }
});
