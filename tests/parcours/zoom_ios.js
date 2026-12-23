/* ZOOM IPHONE — CONTRÔLE PERMANENT (GO de Michel du 23/12/2026 : « Ajoute le problème du zoom automatique iPhone aux contrôles permanents de non-régression associés à la D-031.
   Couvrir toute l'application, y compris les champs dynamiques, les fenêtres, le cardio et l'historique. Ce problème ne doit pas revenir lors des prochaines versions. »).

   LE DÉFAUT PROTÉGÉ : sur iPhone, toucher un champ de saisie dont le texte fait moins de 16 px agrandit la page, et elle reste agrandie.

   DEUX COUCHES, COMPLÉMENTAIRES :
     B-ZOOM C*  — LECTURE DU CODE (`zoom_ios_code.js`) : TOUS les champs écrits dans index.html et dans les scripts, même ceux d'un écran qu'aucun robot n'ouvre.
     B-ZOOM E*  — ÉCRAN RÉEL : on ouvre les écrans et les fenêtres, et on mesure la taille CALCULÉE de chaque champ, à plusieurs largeurs d'iPhone.

   CE QUI NE PEUT PAS ÊTRE AUTOMATISÉ (à vérifier sur un VRAI iPhone, à la recette) : le zoom réellement déclenché (ou non) par Safari, l'ouverture et la fermeture du clavier iOS et le retour à l'affichage
   normal, les sélecteurs de date / d'heure / de liste d'iOS. Le robot utilise Chromium, jamais Safari.
   ⛔ Le zoom à deux doigts reste permis (D-174) : la correction est la TAILLE du texte, jamais `maximum-scale=1` ni `user-scalable=no`. */
const fs = require('fs');
const path = require('path');
const Z = require('./zoom_ios_code.js');

const J = (x) => JSON.stringify(x);
const court = (l, n = 8) => J(l.slice(0, n)) + (l.length > n ? ' … (' + l.length + ')' : '');
const LARGEURS = [320, 360, 375, 390, 430];

/* ------------------------------------------------------------------ LECTURE DU CODE ------------------------------------------------------------------ */
module.exports.pur = function pur(t, ROOT) {
  console.log('\n-- B-ZOOM C. Zoom iPhone : la taille des champs, lue dans le code (contrôle permanent, GO Michel 23/12) --');
  const r = Z.analyser(ROOT);
  const ou = (c) => c.f + ':' + c.ligne + ' ' + (c.id || c.classes.join('.') || c.tag);
  t('B-ZOOM C1 ⭐⭐⭐ AUCUN champ de l\'application n\'écrit dans son style une taille de texte inférieure à 16 px (ni une taille relative) : sous 16 px, l\'iPhone agrandit la page quand on touche le champ',
    r.enLigne.length === 0, court(r.enLigne.map((c) => ou(c) + ' = ' + c.tailles[c.tailles.length - 1])));
  t('B-ZOOM C2 ⭐⭐ AUCUNE règle de style.css visant un champ (par sa balise, sa classe ou son identifiant) ne lui donne moins de 16 px', r.feuille.length === 0, court(r.feuille.map((x) => x.sel + ' = ' + x.tailles.join(','))));
  t('B-ZOOM C3 ⭐⭐ les trois sortes de champs (`input`, `textarea`, `select`) ont une règle de base à 16 px au moins : un champ sans taille écrite ne retombe pas sur la petite taille par défaut du navigateur (13 px)',
    r.base.input && r.base.textarea && r.base.select, J(r.base));
  t('B-ZOOM C4 ⭐ aucun style de champ construit avec une variable que la lecture ne sait pas suivre (sinon sa taille échapperait au contrôle)', r.inconnus.length === 0, court(r.inconnus.map((c) => ou(c) + ' ' + c.inconnues.join(','))));
  t('B-ZOOM C5 ⭐ la lecture n\'est pas vide : au moins 110 champs trouvés dans le code (124 au 23/12/2026) — un lecteur cassé ne peut pas rendre les contrôles verts en ne voyant rien', r.champs.length >= 110, J({ n: r.champs.length }));

  /* un champ créé par le code puis habillé après coup : sa taille ne doit pas descendre sous 16 px */
  const crees = [];
  for (const f of Z.fichiersApp(ROOT)) {
    const L = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
    L.forEach((l, i) => { if (!/createElement\(\s*['"](input|textarea|select)['"]\s*\)/.test(l)) return;
      const apres = L.slice(i, i + 8).join('\n'); Z.taillesDe(apres).concat((apres.match(/\.style\.fontSize\s*=\s*['"]([^'"]+)['"]/g) || []).map((x) => x.replace(/^.*=\s*['"]|['"]$/g, ''))).forEach((v) => { if (!Z.sure(v)) crees.push(f + ':' + (i + 1) + ' = ' + v); }); });
  }
  t('B-ZOOM C6 ⭐ un champ CRÉÉ par le code (`createElement`) n\'est pas ensuite habillé à moins de 16 px', crees.length === 0, court(crees));

  /* le zoom à deux doigts reste permis, et le script ne le retire jamais */
  const pages = ['index.html', 'confidentialite.html', 'dashboard.html'].filter((f) => fs.existsSync(path.join(ROOT, f)));
  const interdits = [];
  for (const f of pages.concat(Z.fichiersApp(ROOT).filter((x) => x !== 'index.html'))) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const metas = f.endsWith('.html') ? (src.match(/<meta[^>]+name=["']viewport["'][^>]*>/gi) || []) : (src.match(/['"`][^'"`\n]*(user-scalable|maximum-scale)[^'"`\n]*['"`]/gi) || []);
    metas.forEach((m) => { if (/user-scalable\s*=\s*(no|0)\b/i.test(m) || /maximum-scale\s*=\s*1(\.0+)?(?![\d.])/i.test(m)) interdits.push(f + ' ' + m.slice(0, 80)); });
  }
  t('B-ZOOM C7 ⭐⭐ D-174 : le zoom à deux doigts n\'est désactivé sur AUCUNE page (ni `user-scalable=no` ni `maximum-scale=1`) — la correction passe par la taille du texte, jamais par là', interdits.length === 0, court(interdits));
};

/* ------------------------------------------------------------------ ÉCRAN RÉEL ------------------------------------------------------------------ */

/* Tous les champs présents dans la page (même dans une fenêtre fermée : leur taille calculée existe quand même). */
const COLLECTE = `(() => Array.from(document.querySelectorAll('input,textarea,select'))
  .filter((e) => !/^(hidden|checkbox|radio|file|range|color|button|submit|reset|image)$/i.test(e.type || ''))
  .map((e) => ({ tag: e.tagName.toLowerCase(), id: e.id || '', cls: String(e.className || ''), ph: e.getAttribute('placeholder') || '', aria: e.getAttribute('aria-label') || '',
    on: (e.getAttribute('oninput') || '') + ' ' + (e.getAttribute('onchange') || ''), px: parseFloat(getComputedStyle(e).fontSize) })))()`;

/* Les champs VISIBLES qui débordent : valeur rognée dans un champ, aide écrite (placeholder) d'un champ à chiffres rognée, champ sorti de l'écran à droite. */
const DEBORD = `(() => { const cv = document.createElement('canvas').getContext('2d'); const out = [];
  document.querySelectorAll('input,textarea,select').forEach((e) => {
    if (/^(hidden|checkbox|radio|file|range|color|button|submit|reset|image)$/i.test(e.type || '')) return;
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    if (!e.offsetParent || r.width < 1 || cs.visibility === 'hidden' || r.right <= 0 || r.left >= window.innerWidth) return;   // champ non affiché (fenêtre fermée, carrousel…)
    const nom = e.id || String(e.className) || e.getAttribute('placeholder') || e.tagName;
    if (r.right > window.innerWidth + 1) out.push({ nom, pb: 'sort de l\\'écran', droite: Math.round(r.right), ecran: window.innerWidth });
    if (e.tagName !== 'INPUT') return;
    const numerique = e.type === 'number' || /numeric|decimal/.test(e.getAttribute('inputmode') || '');
    if (!numerique) return;
    cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    /* la place du texte se calcule à partir de la boîte (pour un champ, clientWidth de Chromium exclut déjà les marges : on les retirerait deux fois) */
    const dispo = e.offsetWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const txt = e.value !== '' ? String(e.value) : (e.getAttribute('placeholder') || '');
    const w = cv.measureText(txt).width;
    if (txt && w > dispo + 1) out.push({ nom, pb: 'texte rogné', txt, largeurTexte: Math.round(w), place: Math.round(dispo), champ: Math.round(r.width), marge: cs.paddingLeft + '/' + cs.paddingRight });
  });
  return out; })()`;

async function ouvrir(b, PORT, largeur) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: largeur, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
  pg.on('pageerror', (e) => erreurs.push(String((e && e.message) || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { if (sessionStorage.getItem('__zoom')) return; sessionStorage.setItem('__zoom', '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  return { cx, pg, erreurs };
}

/* Données FICTIVES (aucune donnée personnelle) : une séance avec poids du corps et cardio, un programme, des repas. */
const SEMIS = `(() => {
  S.name = 'Test'; S.bw = 80; S.age = 35; S.height = 180; S.gender = 'H'; S.premium = true;
  const j = today();
  S.sessions = [{ id: 4242, ts: 4242, date: j, duration: 1800, label: 'Test', exs: [
      { name: 'Tractions (Pull-up)', sets: [{ kg: 0, reps: 8, pdc: 12.5, type: 'N', done: true }, { kg: 0, reps: 8, pdc: -20, type: 'N', done: true }] },
      { name: 'Squat à la Barre', sets: [{ kg: 102.5, reps: 12, type: 'N', done: true }] }],
    cardioAvant: { type: 'velo', duration: 10, intensity: 'modere' }, cardio: { type: 'tapis', duration: 150, intensity: 'intense' } }];
  S.programmes = [{ id: 'p1', name: 'Test', exs: [{ name: 'Squat à la Barre', note: 'note', sets: [{ kg: 102.5, reps: 12, type: 'N', note: 'x' }] }] }];
  S.foodLog = [
    { id: 7001, date: j, meal: 'dej', name: 'Riz cuit', kcal: 1250, prot: 27, carbs: 280, fat: 3, qty: 200, unit: 'g' },
    { id: 7002, date: j, meal: 'dej', name: 'Banane', kcal: 90, prot: 1, carbs: 23, fat: 0 } ];
  return true; })()`;

const SEANCE = `(async () => {
  S.wkt = { date: today(), startHour: 10, progLabel: 'Test', exs: [
    { name: 'Tractions (Pull-up)', note: 'note', sets: [{ kg: 0, reps: 8, pdc: 12.5, type: 'N' }, { kg: 0, reps: 8, pdc: 0, type: 'N' }, { kg: 102.5, reps: 12, type: 'N' }] },
    { name: 'Squat à la Barre', sets: [{ kg: 202.5, reps: 15, type: 'N' }] }] };
  _expandedEx = 0; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 300)); return true; })()`;

const attendre = `await new Promise((r) => setTimeout(r, 250));`;
/* Chaque étape ouvre un écran ou une fenêtre et dit QUEL champ on s'attend à y voir : une étape qui n'affiche rien fait rougir E2 (pas de vert à vide). */
const ETAPES = [
  { nom: 'progrès', attendu: '#prog-search', code: `goScreen('progress'); ${attendre}` },
  { nom: 'objectif de force', attendu: '#strgoal-inp', code: `goScreen('progress'); try { S.prs = S.prs || {}; S.prs['Squat à la Barre'] = { rm1: 140, kg: 120, reps: 5, date: today() }; _chartEx = 'Squat à la Barre'; } catch (e) {} renderChart(); ${attendre}` },
  { nom: 'séance', attendu: '#s-log .sinp.sinp-pdc', code: `await ${SEANCE};` },
  { nom: 'note de série', attendu: '#set-note-ta', code: `await ${SEANCE}; openSetNote(0, 0); ${attendre}` },
  { nom: 'cardio avant et après', attendu: 'input[oninput*="setCardioField"]', code: `await ${SEANCE};
    for (const m of ['avant', 'apres']) { const bt = document.querySelector('#log-cardio-bar [data-cardio-m="' + m + '"]'); if (bt) bt.click(); setCardioField('duration', 150, m); }
    renderCardioBlock(); ${attendre}` },
  { nom: 'cardio : calories de la montre', attendu: 'input[onchange*="setCardioKcalMan"]', code: `await ${SEANCE};
    setCardioField('duration', 150, 'apres'); setCardioKcalMan('1250', 'apres'); renderCardioBlock(); ${attendre}` },
  { nom: 'historique : détail', attendu: 'input[onchange*="updateSessSet"]', code: `openSessDetail(4242); ${attendre}` },
  { nom: 'autre activité', attendu: '#au-duree', code: `openAutreActivite(); ${attendre} const d = document.getElementById('au-duree'); d.value = '150'; _auSurDuree('150'); ${attendre}` },
  { nom: 'ajouter un aliment', attendu: '#af-desc', code: `goScreen('nutrition'); openAddFood(); ${attendre}` },
  { nom: 'aliment : portions', attendu: '#af-prop-row input', code: `openAddFood(); ${attendre}
    const d = document.getElementById('af-desc'); d.value = '200 g de riz';
    for (const [i, v] of [['af-kcal', 260], ['af-prot', 5], ['af-carbs', 56], ['af-fat', 1]]) { const e = document.getElementById(i); e.value = v; }
    _afMajAncre(true); ${attendre}` },
  { nom: 'modifier un aliment', attendu: '#ef-name', code: `openEditFood(7001); ${attendre}` },
  { nom: 'santé et blessures', attendu: '#hi-zone-sel', code: `openProfil(); _addingInjury = true; _renderHealthSection(); ${attendre}` },
  { nom: 'préférences alimentaires', attendu: '#diet-notes-inp', code: `goScreen('nutrition'); _renderDietCard(); ${attendre}` },
  { nom: 'questions de Milo', attendu: '#cq-text', code: `openCoachQuiz('pro'); ${attendre} const q = _cqQuiz(); const i = q.findIndex((x) => x.t === 'text'); _cqSingle = true; _cqReview = false; _cqIdx = i; _renderCoachQuizStep(); ${attendre}` },
  { nom: 'calculateur 1RM', attendu: '#rm-kg', code: `openDrawerContent('rm1calc'); ${attendre}` },
  { nom: 'boîte à idées testeur', attendu: '#tester-idea-input', code: `_renderTesterSpace(); document.getElementById('ov-tester-space').classList.add('open'); ${attendre}` },
  { nom: 'code de restauration', attendu: '#ob-code-inp', code: `_obShowCodePrompt(); ${attendre}` },
  { nom: 'aliment : poids à déclarer', attendu: '#af-poids', code: `openAddFood(); ${attendre}
    const d = document.getElementById('af-desc'); d.value = 'riz';
    for (const [i, v] of [['af-kcal', 260], ['af-prot', 5], ['af-carbs', 56], ['af-fat', 1]]) { document.getElementById(i).value = v; }
    _afMajAncre(true); ${attendre}` },
  { nom: 'aliment : une portion', attendu: '#af-ppoids', code: `openAddFood(); ${attendre}
    const d = document.getElementById('af-desc'); d.value = 'riz';
    for (const [i, v] of [['af-kcal', 260], ['af-prot', 5], ['af-carbs', 56], ['af-fat', 1]]) { document.getElementById(i).value = v; }
    _afMajAncre(true); ${attendre} _afSetUnite('portion'); ${attendre}` },
  { nom: 'banc « mon programme »', attendu: '#vm-custom-ta', code: `const f = _isAdminUnlocked; window._isAdminUnlocked = () => true; openVmBenchCustom(); window._isAdminUnlocked = f; ${attendre}` },
  { nom: 'protéger mon compte', attendu: '#protect-newcode', code: `_protectStatus = { hasCode: false }; openProtect(); _renderProtect(); ${attendre}` },
  { nom: 'code administrateur', attendu: '#admin-code-inp', code: `_promptAdminCode(); ${attendre}` },
  { nom: "aperçu d'import d'un programme",attendu: '#imp-rp-autre', code: `openImportProg(); _impExtracted = { name: 'Test', days: [{ label: 'Jour 1', exercises: [{ name: 'Squat à la Barre', sets: [{ reps: 12, kg: 102.5, type: 'T' }] }] }] };
    _impOuverts.add('0-0'); _impRepos = { di: 0, ei: 0, si: 0 }; impGoStep(4); _renderImpConfirm(); ${attendre}` },
  { nom: 'éditeur de programme', attendu: 'textarea[id^="prog-note-"]', code: `editProg(0); ${attendre}` },
  { nom: 'éditeur de programme à plusieurs jours', attendu: 'input[onchange^="_setProgDayLabel"]', code: `S.programmes = [{ id: 'p2', name: 'Multi', date: today(), days: [{ label: 'Jour 1', exs: [{ name: 'Squat à la Barre', sets: [{ kg: 100, reps: 5, type: 'N' }] }] }, { label: 'Jour 2', exs: [] }] }]; editProg(0); ${attendre}` },
  { nom: 'exercices des 4 emplacements', attendu: '#progslot-inp-0', code: `openProgExoEditor(); _toggleProgSlot(0); ${attendre}` },
  { nom: 'cycle de force', attendu: '[id^="rm-inp-"]', code: `S.cycle = null; goScreen('cycle'); renderCycleSetup(); ${attendre}` },
  { nom: 'poids du corps', attendu: '#wentry-inp', code: `goScreen('progress'); renderWeightTab(); ${attendre}` },
  { nom: 'objectif de poids', attendu: '#target-inp', code: `renderWeightTarget(); ${attendre}` },
  { nom: 'masse grasse et mensurations', attendu: '#bf-inp', code: `renderBodyFatCard(); ${attendre}` },
  { nom: 'bilan corporel', attendu: '[id^="bs-"]', code: `openBodyScanForm(); ${attendre}` },
  { nom: 'sommeil', attendu: '#sleep-hours', code: `goScreen('log'); S.wkt = null; renderLog(); renderLogSleep(); ${attendre}` },
  { nom: "recherche dans l'aide", attendu: 'input.aide-q', code: `goScreen('home'); showHelp(); ${attendre}` },
];

/* écrans chiffrés rejoués à toutes les largeurs d'iPhone (le débordement dépend de la largeur ; la taille du texte, non) */
const ETAPES_LARGEURS = ['séance', 'cardio avant et après', 'cardio : calories de la montre', 'historique : détail', 'autre activité', 'aliment : portions', 'modifier un aliment', 'éditeur de programme', "aperçu d'import d'un programme"];

function correspond(s, c) {
  if (s.tag !== c.tag) return false;
  if (s.id) { const motif = s.id.replace(/\$\{[^}]*\}?|'\+[^+]*\+'|"\+[^+]*\+"/g, '\u0001'); if (motif.replace(/\u0001/g, '')) {
    return new RegExp('^' + motif.split('\u0001').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(c.id); } }
  if (s.ph && !/[$'+]/.test(s.ph) && s.ph.length > 2) return c.ph === s.ph.replace(/&#10;/g, '\n').replace(/&quot;/g, '"');
  if (s.aria && !/[$'+]/.test(s.aria) && s.aria.length > 8) return c.aria === s.aria.replace(/&#39;/g, "'");
  const f = String(s.on || '').trim().split(/\$\{|'\+/)[0].trim(); if (f.length > 8) return c.on.indexOf(f) >= 0;
  return s.classes.length > 0 && s.classes.every((k) => (' ' + c.cls + ' ').indexOf(' ' + k + ' ') >= 0);
}

module.exports.ecran = async function ecran(t, b, PORT, ROOT) {
  console.log('\n-- B-ZOOM E. Zoom iPhone : écrans et fenêtres ouverts, taille calculée de chaque champ (GO Michel 23/12) --');
  const petits = [], absents = [], echecs = [], debords = [], erreurs = [], vus = [], gros = [];
  for (const L of LARGEURS) {
    const X = await ouvrir(b, PORT, L);
    const { pg } = X;
    const complet = L === 390;   // à 390 px on passe partout ; aux autres largeurs, les écrans chiffrés
    for (const et of ETAPES) {
      if (!complet && ETAPES_LARGEURS.indexOf(et.nom) < 0) continue;
      await pg.evaluate(SEMIS);
      await pg.evaluate(`(() => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); return true; })()`);
      try { await pg.evaluate(`(async () => { ${et.code} return true; })()`); } catch (e) { echecs.push(L + ' ' + et.nom + ' : ' + String((e && e.message) || e).split('\n')[0].slice(0, 120)); }
      const champs = await pg.evaluate(COLLECTE);
      champs.forEach((c) => { vus.push(c); if (!(c.px >= 16)) petits.push({ ecran: et.nom, champ: c.id || c.cls || c.ph || c.tag, px: c.px }); });
      if (complet) {   // mode « grands caractères » : la classe est posée PENDANT la mesure de CE même écran (une mesure faite une seule fois à la fin ne voyait que le dernier écran)
        const lv = await pg.evaluate(`(() => { document.getElementById('root').classList.add('a11y-lv'); const l = ${COLLECTE}; document.getElementById('root').classList.remove('a11y-lv'); return l; })()`);
        gros.push(...lv.map((c) => Object.assign({ ecran: et.nom }, c)));
      }
      if (!(await pg.evaluate(`!!document.querySelector(${J(et.attendu)})`))) absents.push(L + ' ' + et.nom + ' (' + et.attendu + ')');
      const d = await pg.evaluate(DEBORD); d.forEach((x) => debords.push(Object.assign({ largeur: L, ecran: et.nom }, x)));
    }

    if (complet) {
      const sous = gros.filter((c) => !(c.px >= 16));
      t('B-ZOOM E5 ⭐ en mode « grands caractères » aussi, sur les mêmes écrans, chaque champ reste à 16 px au moins', gros.length > 300 && sous.length === 0, J({ n: gros.length }) + ' ' + court(sous.map((c) => c.ecran + ' ' + (c.id || c.cls) + ' ' + c.px)));

      /* clavier fermé : l'écran revient à la normale (la barre du bas reparaît, le bouton « + » reprend sa place) */
      await pg.evaluate(SEMIS); await pg.evaluate(`(() => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); return true; })()`);
      await pg.evaluate(SEANCE);
      const etat = `(() => { const r = document.querySelector('.nb-plus').getBoundingClientRect(); const n = document.querySelector('.nav');
        return { kbd: document.getElementById('root').classList.contains('kbd-serie'), nav: n ? getComputedStyle(n).display !== 'none' : false, x: Math.round(r.x), y: Math.round(r.y), echelle: window.visualViewport ? window.visualViewport.scale : 1, px: parseFloat(getComputedStyle(document.querySelector('#s-log .sinp.sinp-pdc')).fontSize) }; })()`;
      const avant = await pg.evaluate(etat);
      await pg.evaluate(`document.querySelector('#s-log .sinp.sinp-pdc').focus()`); await pg.waitForTimeout(200);
      const pendant = await pg.evaluate(etat);
      await pg.evaluate(`document.activeElement.blur()`); await pg.waitForTimeout(400);
      const apres = await pg.evaluate(etat);
      t('B-ZOOM E6 ⭐ après fermeture de la saisie, l\'affichage revient à la normale : la barre du bas reparaît, le bouton « + » reprend exactement sa place, l\'échelle vaut 1 et la taille du champ n\'a pas changé (le clavier réel d\'iOS se vérifie sur iPhone)',
        avant.nav && apres.nav && !apres.kbd && avant.x === apres.x && avant.y === apres.y && apres.echelle === 1 && avant.px === apres.px && pendant.px === avant.px, J({ avant, pendant, apres }));
    }
    erreurs.push(...X.erreurs.map((e) => L + ' ' + e));
    await X.cx.close();
  }

  /* couverture : quels champs du code ont été RÉELLEMENT affichés au moins une fois (les autres ne sont couverts que par la lecture du code) */
  const source = Z.champsDe(ROOT);
  const pas = source.filter((s) => !vus.some((c) => correspond(s, c)));

  t('B-ZOOM E1 ⭐⭐⭐ sur tous les écrans et fenêtres ouverts, chaque champ de saisie a un texte d\'au moins 16 px (taille CALCULÉE)', petits.length === 0, court(petits));
  t('B-ZOOM E2 ⭐⭐ chaque écran prévu s\'est réellement ouvert avec son champ (pas de vert à vide)', absents.length === 0 && echecs.length === 0, court(absents) + ' ' + court(echecs, 4));
  t('B-ZOOM E3 ⭐⭐ au moins les trois quarts des champs écrits dans le code ont été affichés et mesurés à l\'écran', source.length > 0 && (source.length - pas.length) / source.length >= 0.75,
    J({ code: source.length, vus: source.length - pas.length }));
  t('B-ZOOM E aucune erreur JavaScript pendant les parcours', erreurs.length === 0, court(erreurs));
  console.log('     champs du code : ' + source.length + ' · affichés et mesurés : ' + (source.length - pas.length) + ' · couverts par la seule lecture du code : ' + pas.length);
  /* un seul défaut connu et accepté, mesuré identique AVANT la correction du zoom : à 320 px (iPhone SE de 1re génération), la grille à 8 colonnes de l'éditeur de programme
     (champs à 16 px depuis le 15/11) dépasse de quelques pixels — la corriger demande de revoir la grille en deux lignes (hors de ce lot). Nommé ici pour qu'il ne soit JAMAIS
     confondu avec un nouveau, et pour qu'un témoin signale s'il disparaît (l'exception devra alors partir). */
  const CONNUS = [{ largeur: 320, ecran: 'éditeur de programme', nom: 'pe-in', pb: "sort de l'écran" }];
  const estConnu = (d) => CONNUS.some((k) => k.largeur === d.largeur && k.nom === d.nom && k.pb === d.pb);
  const nouveaux = debords.filter((d) => !estConnu(d)), disparus = CONNUS.filter((k) => !debords.some((d) => estConnu(d) && d.largeur === k.largeur));
  t('B-ZOOM E4 ⭐⭐ aux largeurs 320, 360, 375, 390 et 430 px, aucun champ ne sort de l\'écran et aucun chiffre saisi ou proposé n\'est rogné (« PDC+12.5 », « 1250 kcal », « 202.5 kg »)', nouveaux.length === 0, court(nouveaux, 6));
  t('B-ZOOM E7 ⭐ le seul défaut connu à 320 px (grille de l\'éditeur de programme) est toujours là : s\'il a disparu, retirer son exception', disparus.length === 0, court(disparus));
  if (process.env.FT_ZOOM_DETAIL) { pas.forEach((s) => console.log('       non ouvert : ' + s.f + ':' + s.ligne + ' ' + (s.id || s.classes.join('.') || s.tag)));
    debords.forEach((d) => console.log('       débord : ' + J(d))); }
};
