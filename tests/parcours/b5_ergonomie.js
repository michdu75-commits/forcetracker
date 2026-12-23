/* B5 — ERGONOMIE IPHONE DE L'ÉCRAN SÉANCE : SAISIE, CLAVIER, ZOOM, LIBELLÉS (GO de Michel du 20/12/2026 : « saisie, clavier, zoom et libellés ; reprendre les travaux existants sans doublonner »).
   (Réserves de la série S, BUGS.md §168 L ; table d'arbitrage de N°1 du 18/12, lignes 1, 2 et 5 ; banc de préparation `tools/banc_b5_prepa.js` du 15/12, repris ici et ÉLARGI en mesures réelles.)

   CE QUI EXISTAIT DÉJÀ (R13, rien n'est refait) : le clavier numérique (`inputmode`), la barre du bas masquée pendant la frappe (`kbd-serie`, D-085), la ligne ramenée au-dessus du clavier (`_garderLigneVisible`),
   le dock qui suit le pinch-zoom (`_dockSuivreZoom`, D-174), la sélection de la valeur au toucher dans l'éditeur de programme (`_peSel`, ft-v1278). Ce lot ne comble que ce qui manquait, mesuré :
     B5E-S3B   le bouton « ＋ Série » du dock fait 44 px (38 avant) ;
     B5E-Z1    le champ « poids du corps » (PDC) est à 16 px QUAND IL A LE FOCUS — c'est à ce moment que l'iPhone agrandit la page sous 16 px. Depuis le 23/12 (GO de Michel : minimum 16 px partout) il l'est aussi AU REPOS,
               et la colonne KG s'élargit dans un exercice au poids du corps pour que « PDC+10 » tienne : B5E-Z1b fige les deux ; B5E-Z1c que le zoom n'est JAMAIS désactivé (D-174) ;
     B5E-S11   « SÉRIE SUIVANTE » ne s'affiche plus quand il n'y en a aucune (« PLUS DE SÉRIE PRÉVUE ») — sans AUCUNE clôture automatique ;
     B5E-SEL   la valeur d'une charge ou de répétitions d'une série se sélectionne au toucher comme dans l'éditeur (le MÊME geste `_peSel`), sans rien écrire ;
     B5E-FAB   règle d'or n°9 : le bouton central « + » ne bouge pas (Accueil, Séance, dock affiché).
   NE COUVRE PAS : le comportement RÉEL du clavier, du zoom et de la sélection sur iPhone (Safari ≠ Chromium) — recette iPhone obligatoire ; les autres champs de l'application sont couverts depuis le 23/12 par le contrôle permanent `zoom_ios.js` (B-ZOOM). */
const J = (x) => JSON.stringify(x);

async function ouvrir(b, PORT) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { if (sessionStorage.getItem('__b5')) return; sessionStorage.setItem('__b5', '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  return { cx, pg, erreurs };
}

/* Une séance à deux exercices : un au poids du corps (deux séries : PDC+10 et PDC), un à la barre. */
const SEANCE = `(async () => {
  S.wkt = { date: today(), startHour: 10, progLabel: 'B5', exs: [
    { name: 'Tractions (Pull-up)', sets: [{ kg: 0, reps: 8, pdc: 10, type: 'N' }, { kg: 0, reps: 8, pdc: 0, type: 'N' }, { kg: 20, reps: 6, type: 'N' }] },
    { name: 'Squat à la Barre', sets: [{ kg: 60, reps: 5, type: 'N' }, { kg: 60, reps: 5, type: 'N' }] }] };
  _expandedEx = 0; goScreen('log'); try { renderLog(); } catch (e) {}
  await new Promise((r) => setTimeout(r, 500)); return true; })()`;

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-B5E. Écran Séance : saisie, clavier, zoom, libellés (B5, GO Michel 20/12) --');
  const X = await ouvrir(b, PORT);
  const { pg } = X;
  await pg.evaluate(SEANCE);

  /* S3B — la cible tactile du bouton « ＋ Série » du dock : on pose un bouton `.rs-add` dans `#rest-suite` (la règle CSS s'applique même dock masqué) et on LIT la hauteur calculée */
  const rsAdd = await pg.evaluate(`(() => { const s = document.querySelector('#rest-bar #rest-suite'); const bt = document.createElement('button'); bt.className = 'btn rs-add'; bt.textContent = '＋ Série'; s.appendChild(bt);
    const h = parseFloat(getComputedStyle(bt).height); bt.remove(); return h; })()`);
  t('B-B5E S3B ⭐⭐ la cible tactile du bouton « ＋ Série » du dock fait au moins 44 px (mesuré avant le lot : 38 px) — le minimum tactile d\'iOS ; D-175 : aucune cible déjà à 40 px ou plus n\'est diminuée',
    rsAdd >= 44, J({ rsAdd }));

  /* Z1 — le champ PDC a 16 px, au repos comme au focus, et son texte TIENT (GO de Michel du 23/12 : minimum 16 px partout ; la colonne KG s'élargit dans un exercice au poids du corps) */
  const z1 = await pg.evaluate(`(async () => { const champs = Array.from(document.querySelectorAll('#s-log .sinp.sinp-pdc')); const el = champs[0]; if (!el) return { err: 'pas de champ PDC', n: champs.length };
    const repos = parseFloat(getComputedStyle(el).fontSize); const vals = champs.map((c) => ({ v: c.value, cl: c.clientWidth, sw: c.scrollWidth }));
    el.focus(); await new Promise((r) => setTimeout(r, 60)); const focus = parseFloat(getComputedStyle(el).fontSize); el.blur(); await new Promise((r) => setTimeout(r, 120));
    return { n: champs.length, repos, focus, vals }; })()`);
  t('B-B5E Z1 ⭐⭐ le champ « poids du corps » est à 16 px au moins QUAND IL A LE FOCUS (mesuré avant le lot : 12 px) — sous 16 px, l\'iPhone agrandit la page à l\'ouverture du clavier (hypothèse documentée D-174, à confirmer à la recette iPhone)',
    z1.focus >= 16, J(z1));
  t('B-B5E Z1b ⭐ AU REPOS aussi le champ PDC est à 16 px (aucun zoom iPhone) et « PDC+10 » TIENT sans être rogné',
    z1.repos >= 16 && Array.isArray(z1.vals) && z1.vals.some((v) => /PDC\+10/.test(v.v)) && z1.vals.filter((v) => /PDC\+10/.test(v.v)).every((v) => v.sw <= v.cl), J(z1));
  const meta = await pg.evaluate(`(document.querySelector('meta[name=viewport]') || {}).content || ''`);
  t('B-B5E Z1c ⭐ D-174 : le zoom n\'est JAMAIS désactivé (viewport sans `user-scalable=no` ni `maximum-scale=1`) — garde',
    !/user-scalable\s*=\s*no/i.test(meta) && !/maximum-scale\s*=\s*1(\.0)?\b/i.test(meta), J({ meta }));

  /* S11 — « SÉRIE SUIVANTE » quand il n'y a plus de série ; aucune clôture automatique */
  const s11 = await pg.evaluate(`(async () => {
    const lab = document.getElementById('rcd-next-label'), ov = document.getElementById('ov-rest-countdown'); const res = {};
    let fin = 0; const fw = window.finishWorkout; window.finishWorkout = function () { fin++; return fw && fw.apply(this, arguments); };
    try {
      S.wkt.exs.forEach((e) => e.sets.forEach((s) => { s.done = false; })); _expandedEx = 0; _cdownActive = false; try { _showRestCountdown(); } catch (e) { res.err1 = String(e && e.message || e); }
      res.avec = lab ? lab.textContent : null; try { _cdownActive = false; if (ov) ov.style.display = 'none'; } catch (e) {}
      S.wkt.exs.forEach((e) => e.sets.forEach((s) => { s.done = true; })); _cdownActive = false; try { _showRestCountdown(); } catch (e) { res.err2 = String(e && e.message || e); }
      res.sans = lab ? lab.textContent : null; res.nom = (document.getElementById('rcd-ex-name') || {}).textContent; res.num = (document.getElementById('rcd-next-num') || {}).textContent;
      try { _cdownActive = false; if (ov) ov.style.display = 'none'; } catch (e) {}
    } finally { window.finishWorkout = fw; }
    res.fin = fin; res.wkt = !!S.wkt; return res; })()`);
  t('B-B5E S11 ⭐⭐ le libellé de l\'écran de décompte s\'ADAPTE : « SÉRIE SUIVANTE » tant qu\'il reste une série, « PLUS DE SÉRIE PRÉVUE » quand il n\'en reste aucune (le nom, le numéro et le détail sont alors vides) ; ⛔ AUCUNE clôture automatique de la séance (`finishWorkout` jamais appelée, la séance est toujours ouverte)',
    /S[ÉE]RIE SUIVANTE/i.test(s11.avec || '') && /PLUS DE S[ÉE]RIE PR[ÉE]VUE/i.test(s11.sans || '') && !(s11.nom || s11.num) && s11.fin === 0 && s11.wkt === true, J(s11));

  /* SEL — la valeur d'un champ de série se sélectionne au toucher (même geste que l'éditeur de programme : `_peSel`, 2 sélections dont une au tour suivant), sans rien écrire */
  await pg.evaluate(SEANCE);
  const sel = await pg.evaluate(`(async () => {
    const orig = HTMLInputElement.prototype.select; let n = 0; HTMLInputElement.prototype.select = function () { n++; return orig.apply(this, arguments); };
    const avant = JSON.stringify(S.wkt); const out = {};
    try {
      const reps = document.querySelector('#s-log .sinp[inputmode="numeric"]'), kg = Array.from(document.querySelectorAll('#s-log .sinp[inputmode="decimal"]')).find((e) => !e.classList.contains('sinp-pdc'));
      out.trouve = { reps: !!reps, kg: !!kg };
      if (reps) { n = 0; reps.focus(); await new Promise((r) => setTimeout(r, 40)); out.reps = n; reps.blur(); await new Promise((r) => setTimeout(r, 120)); }
      if (kg) { n = 0; kg.focus(); await new Promise((r) => setTimeout(r, 40)); out.kg = n; kg.blur(); await new Promise((r) => setTimeout(r, 120)); }
    } finally { HTMLInputElement.prototype.select = orig; }
    out.intact = JSON.stringify(S.wkt) === avant; return out; })()`);
  t('B-B5E SEL ⭐⭐ toucher un champ de RÉPÉTITIONS ou de CHARGE sélectionne sa valeur à l\'instant ET au tour suivant (le navigateur replace parfois le curseur à la levée du doigt — le même geste `_peSel` que l\'éditeur de programme, R13) ; ⛔ ce simple toucher n\'écrit RIEN dans la séance',
    sel.trouve.reps && sel.trouve.kg && sel.reps >= 2 && sel.kg >= 2 && sel.intact === true, J(sel));

  /* FAB — règle d'or n°9 : le bouton central « + » ne bouge pas */
  const rect = (id) => `(() => { const r = document.querySelector('.nb-plus').getBoundingClientRect(); return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width), h: Math.round(r.height) }; })()`;
  await pg.evaluate(`goScreen('home')`); await pg.waitForTimeout(250); const fabHome = await pg.evaluate(rect());
  await pg.evaluate(`goScreen('log')`); await pg.waitForTimeout(250); const fabLog = await pg.evaluate(rect());
  await pg.evaluate(`(() => { const d = document.getElementById('rest-bar'); if (d) d.classList.add('show'); })()`); await pg.waitForTimeout(150); const fabDock = await pg.evaluate(rect());
  await pg.evaluate(`(() => { const d = document.getElementById('rest-bar'); if (d) d.classList.remove('show'); })()`);
  const memePlace = (a, c) => Math.abs(a.x - c.x) < 0.6 && Math.abs(a.y - c.y) < 0.6 && a.w === c.w && a.h === c.h;
  t('B-B5E FAB ⭐⭐⭐ RÈGLE D\'OR n°9 — le bouton central « + » est EXACTEMENT au même endroit sur l\'Accueil, sur la Séance et dock de repos affiché (44 × 44), à ± 0,6 px — mesuré, pas regardé',
    memePlace(fabHome, fabLog) && memePlace(fabHome, fabDock) && fabHome.w === 44 && fabHome.h === 44
      && Math.abs(fabHome.x - 144.8) < 1 && Math.abs(fabHome.y - 792) < 1,   // la place ABSOLUE mesurée à la publication de ft-v1278 (144,8 ; 792 ; 44 × 44, fenêtre 390 × 844) : un décalage identique sur tous les écrans serait quand même vu
    J({ fabHome, fabLog, fabDock }));

  t('B-B5E E aucune erreur JavaScript pendant tout le parcours', X.erreurs.length === 0, J(X.erreurs));
  await X.cx.close();
};
