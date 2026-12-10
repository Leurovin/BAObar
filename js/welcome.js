/* Accueil : fond du bureau (texte, image, diapositives) et diaporama plein écran */
'use strict';

const Welcome = (() => {
  const body = document.body;
  const st = Object.assign({ slides: [], auto: 0 }, Store.get('welcome', {}));
  if (!Array.isArray(st.slides)) st.slides = [];
  st.i = Store.get('welcome_i', 0);
  const newSlide = () => ({ id: uid(), title: '', text: '', img: '', fit: 'cover', bg: '#ffffff', tone: 'dark', shade: true });
  const blankOn = () => !$('#blank').hidden;
  let tick = 0, presFs = false, hintT = 0;

  function save() {
    try { localStorage.setItem('of_welcome', JSON.stringify({ slides: st.slides, auto: st.auto })); return true; }
    catch { toast('Mémoire pleine : l\'image n\'a pas pu être enregistrée. Choisis une image plus légère ou supprime une diapositive.', { ms: 8000 }); return false; }
  }

  /* ----- affichage d'une diapositive (bureau, plein écran, aperçu) ----- */
  function renderSlide(el, s) {
    el.innerHTML = ''; el.style.background = s ? (s.bg || '#ffffff') : '';
    if (!s) return;
    if (s.img) {
      const im = h('div', { class: 'slide-img fit-' + (s.fit || 'cover') }); im.style.backgroundImage = 'url("' + s.img + '")'; el.append(im);
      if (s.shade && (s.title || s.text)) el.append(h('div', { class: 'slide-shade' }));
    }
    if (s.title || s.text) el.append(h('div', { class: 'slide-txt tone-' + (s.tone || 'dark') }, s.title ? h('h2', null, s.title) : null, s.text ? h('p', null, s.text) : null));
  }

  const layer = h('div', { id: 'welcome' });
  const view = h('div', { class: 'slide' });
  const counter = h('span', { class: 'w-count' });
  const prevB = h('button', { type: 'button', title: 'Diapositive précédente', 'aria-label': 'Diapositive précédente', onclick: () => go(-1) }, '◀');
  const nextB = h('button', { type: 'button', title: 'Diapositive suivante', 'aria-label': 'Diapositive suivante', onclick: () => go(1) }, '▶');
  const presB = h('button', { type: 'button', class: 'w-txt', onclick: () => present() }, '⛶ Présenter');
  const editB = h('button', { type: 'button', class: 'w-txt', onclick: () => edit() });
  layer.append(view, h('div', { class: 'w-ctl' }, prevB, counter, nextB, presB, editB));

  const presentEl = h('div', { id: 'present', hidden: true, tabindex: '-1', role: 'dialog', 'aria-label': 'Diaporama' }, h('div', { class: 'slide' }), h('div', { class: 'p-hint' }));
  presentEl.addEventListener('click', () => { go(1); showHint(); });
  presentEl.addEventListener('pointermove', showHint);

  function paint() {
    const n = st.slides.length;
    st.i = clamp(st.i, 0, Math.max(0, n - 1));
    renderSlide(view, st.slides[st.i]);
    const many = n > 1;
    prevB.style.display = nextB.style.display = counter.style.display = many ? '' : 'none';
    presB.style.display = n ? '' : 'none';
    editB.textContent = n ? '✏️ Modifier' : '✏️ Personnaliser l\'accueil';
    counter.textContent = (st.i + 1) + ' / ' + n;
    if (!presentEl.hidden) paintPresent();
  }
  function paintPresent() {
    renderSlide(presentEl.firstChild, st.slides[st.i]);
    presentEl.lastChild.textContent = (st.i + 1) + ' / ' + st.slides.length + ' · ← → ou clic pour naviguer · Échap pour quitter';
  }
  function showHint() { presentEl.classList.add('hint'); clearTimeout(hintT); hintT = setTimeout(() => presentEl.classList.remove('hint'), 2500); }
  function go(d) {
    const n = st.slides.length; if (!n) return;
    st.i = (st.i + d + n) % n; tick = 0; Store.set('welcome_i', st.i); paint();
  }

  /* ----- plein écran ----- */
  function present() {
    if (!st.slides.length) { toast('Ajoute d\'abord une diapositive.'); return edit(); }
    presentEl.hidden = false; paintPresent(); showHint(); presentEl.focus({ preventScroll: true });
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      presFs = true; document.documentElement.requestFullscreen().catch(() => { presFs = false; });
    }
  }
  function endPresent() {
    if (presentEl.hidden) return;
    presentEl.hidden = true; clearTimeout(hintT);
    if (presFs) { presFs = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && presFs) { presFs = false; endPresent(); } });

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || blankOn()) return;
    const t = e.target;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || document.querySelector('dialog[open]')) return;
    const inPres = !presentEl.hidden;
    if (!inPres && !body.classList.contains('empty')) return;
    const k = e.key;
    if (k === 'Escape' && inPres) { endPresent(); return; }
    if (k === 'ArrowRight' || k === 'PageDown' || (inPres && (k === ' ' || k === 'Enter'))) { e.preventDefault(); go(1); if (inPres) showHint(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(-1); if (inPres) showHint(); }
    else if (k === 'Home') { e.preventDefault(); st.i = 0; go(0); }
    else if (k === 'End') { e.preventDefault(); st.i = st.slides.length - 1; go(0); }
  });

  /* Défilement automatique (si réglé) tant que l'accueil ou le diaporama est visible */
  setInterval(() => {
    if (!st.auto || st.slides.length < 2 || document.hidden || blankOn()) return;
    if (!body.classList.contains('empty') && presentEl.hidden) return;
    if (++tick >= st.auto) go(1);
  }, 1000);

  /* ----- image : réduite pour tenir dans la mémoire de l'appareil ----- */
  function loadImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image(); im.onerror = rej;
        im.onload = () => {
          let max = 1600, q = 0.8, url = '';
          for (let k = 0; k < 5; k++) {
            const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc));
            const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
            url = c.toDataURL('image/jpeg', q);
            if (url.length < 600000) break;
            max *= 0.75; q = Math.max(0.5, q - 0.08);
          }
          res(url);
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ----- éditeur ----- */
  const dlg = h('dialog', { id: 'slideEditor', 'aria-labelledby': 'seTitle' });
  document.body.append(dlg);
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { save(); paint(); });

  function edit() {
    let cur = clamp(st.i, 0, Math.max(0, st.slides.length - 1)), saveT = 0;
    const later = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); };
    const preview = h('div', { class: 'se-prev' }, h('div', { class: 'slide' }));
    const refresh = () => { renderSlide(preview.firstChild, st.slides[cur]); paint(); };
    const seg = (cur_, opts, fn) => h('div', { class: 'chips' }, opts.map(([v, t]) => h('button', { type: 'button', class: 'chip' + (cur_ === v ? ' on' : ''), onclick: () => fn(v) }, t)));

    function build() {
      dlg.innerHTML = '';
      const s = st.slides[cur];
      const label = (x, k) => (k + 1) + '. ' + (x.title || (x.text || '').slice(0, 22) || (x.img ? 'Image' : 'Vide'));
      const list = h('div', { class: 'se-list' }, st.slides.map((x, k) =>
        h('button', { type: 'button', class: 'se-item' + (k === cur ? ' on' : ''), onclick: () => { cur = k; st.i = k; Store.set('welcome_i', k); build(); paint(); } }, label(x, k))));
      const move = d => { const j = cur + d; if (j < 0 || j >= st.slides.length) return; [st.slides[cur], st.slides[j]] = [st.slides[j], st.slides[cur]]; cur = j; st.i = j; save(); build(); paint(); };
      const acts = h('div', { class: 'row' },
        h('button', { class: 'btn small', type: 'button', onclick: () => { st.slides.splice(cur + (st.slides.length ? 1 : 0), 0, newSlide()); cur = st.slides.length === 1 ? 0 : cur + 1; st.i = cur; save(); build(); paint(); } }, '+ Ajouter'),
        s ? h('button', { class: 'btn small', type: 'button', onclick: () => { st.slides.splice(cur + 1, 0, Object.assign({}, s, { id: uid() })); cur++; st.i = cur; save(); build(); paint(); } }, 'Dupliquer') : null,
        s ? h('button', { class: 'btn small', type: 'button', title: 'Monter', onclick: () => move(-1) }, '↑') : null,
        s ? h('button', { class: 'btn small', type: 'button', title: 'Descendre', onclick: () => move(1) }, '↓') : null,
        s ? h('button', { class: 'btn small danger', type: 'button', onclick: () => { st.slides.splice(cur, 1); cur = clamp(cur, 0, st.slides.length - 1); st.i = Math.max(0, cur); save(); build(); paint(); } }, 'Supprimer') : null);

      let form = h('p', { class: 'hint' }, 'Aucune diapositive : l\'accueil reste vide. Clique sur « Ajouter » pour écrire un texte de bienvenue, poser une image ou construire un petit diaporama.');
      if (s) {
        const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
          const f = e.target.files[0]; if (!f) return;
          try { s.img = await loadImage(f); if (!save()) { s.img = ''; } build(); refresh(); } catch { toast('Cette image n\'a pas pu être lue.'); }
        } });
        form = h('div', { class: 'col' },
          h('label', { class: 'lab' }, 'Titre', h('input', { type: 'text', value: s.title, oninput: e => { s.title = e.target.value; later(); refresh(); } })),
          h('label', { class: 'lab' }, 'Texte', h('textarea', { rows: 3, value: s.text, oninput: e => { s.text = e.target.value; later(); refresh(); } })),
          h('div', { class: 'row' },
            h('button', { class: 'btn small', type: 'button', onclick: () => file.click() }, s.img ? 'Changer l\'image' : 'Choisir une image'),
            s.img ? h('button', { class: 'btn small', type: 'button', onclick: () => { s.img = ''; save(); build(); refresh(); } }, 'Retirer l\'image') : null, file),
          s.img ? h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Image :'), seg(s.fit, [['cover', 'Remplir l\'écran'], ['contain', 'Entière']], v => { s.fit = v; save(); build(); refresh(); })) : null,
          s.img ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.shade, onchange: e => { s.shade = e.target.checked; save(); refresh(); } }), 'Assombrir l\'image pour mieux lire le texte') : null,
          h('div', { class: 'row' }, h('label', { class: 'lab', style: 'flex-direction:row;align-items:center;gap:8px' }, 'Fond', h('input', { type: 'color', value: s.bg || '#ffffff', style: 'width:48px;height:36px;padding:0;border:1px solid var(--line);border-radius:8px', oninput: e => { s.bg = e.target.value; later(); refresh(); } })),
            h('span', { class: 'hint' }, 'Texte :'), seg(s.tone, [['dark', 'Sombre'], ['light', 'Clair']], v => { s.tone = v; save(); build(); refresh(); })));
      }
      const autoSel = h('select', { 'aria-label': 'Défilement automatique', onchange: e => { st.auto = parseInt(e.target.value, 10); save(); } },
        [[0, 'Pas de défilement automatique'], [5, 'Changer toutes les 5 s'], [10, 'Changer toutes les 10 s'], [20, 'Changer toutes les 20 s'], [30, 'Changer toutes les 30 s'], [60, 'Changer toutes les minutes']].map(([v, t]) => h('option', { value: v }, t)));
      autoSel.value = String(st.auto || 0);
      dlg.append(
        h('h2', { id: 'seTitle' }, 'Écran d\'accueil'),
        h('p', { class: 'hint' }, 'Texte de bienvenue, image ou petit diaporama affichés quand aucune fenêtre n\'est ouverte. Les diapositives sont enregistrées sur cet appareil.'),
        h('div', { class: 'se' },
          h('div', { class: 'col' }, list, acts),
          h('div', { class: 'col' }, form, st.slides.length > 1 ? autoSel : null)),
        h('h3', { class: 'se-h' }, 'Aperçu'), preview,
        h('div', { class: 'row', style: 'margin-top:14px;justify-content:flex-end' },
          st.slides.length ? h('button', { class: 'btn', type: 'button', onclick: () => { dlg.close(); present(); } }, '⛶ Présenter') : null,
          h('button', { class: 'btn primary', type: 'button', onclick: () => dlg.close() }, 'Fermer')));
      renderSlide(preview.firstChild, st.slides[cur]);
    }
    build();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function init(deskEl) { deskEl.prepend(layer); document.body.append(presentEl); paint(); }
  return { init, edit, present, paint, count: () => st.slides.length };
})();
