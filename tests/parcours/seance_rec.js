/* ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🧪 RECETTE IPHONE E21 (07/12/2026) — LES CORRECTIFS DU LOT 1 — blocs B-N2REC-*
   Claude N°2 (Séance), 08/12/2026 — GO de développement local de Michel (accord de principe de ChatGPT) ; diagnostic : `BUGS.md` §186 (mises à jour des 07/12 et 08/12).
   ⛔ Un témoin protège un INVARIANT, pas une implémentation : tout se lit par ce que l'app ÉCRIT (`S.wkt`, `_editProgData`, `S.programmes`) et par ce qu'elle MONTRE (champs, toast, texte), jamais par le nom d'une fonction interne.
   ⛔ Données 100 % INVENTÉES, dates RELATIVES, 0 appel réel (Worker, Apps Script, Anthropic, Supabase interceptés).
   Banc : tools/banc_seance_rec.js · contrôle négatif : tools/mut_seance_rec.py
   Préfixes : N2REC-A (charges qui suivent un changement échauffement / normale, SANS écraser une saisie) · N2REC-B (l'éditeur de programme garde nom, durée et date) ·
              N2REC-C (la reprise rouvre le PREMIER exercice) · N2REC-D (calories : moteur inchangé, libellé dynamique « estimé ») · N2REC-E (le « + » dit où il en est) ·
              N2REC-F (clavier numérique) · N2REC-G (champs à 16 px, zoom manuel préservé) ·
              N2REC-H (10/12 : un exercice REMPLACÉ note la provenance de ses charges — le recalage au changement de type et la mention « Charges : dernière fois » — option A de Michel ; ⚠️ 22/12 : pour l'échauffement, REMPLACÉE par le choix A, voir ci-dessous) ·
              N2REC-I (11/12 : « + série » note, elle aussi, la provenance de sa charge) · N2REC-J (11/12 : une séance de MILO — démarrer, ajouter, remplacer — note la provenance des charges que l'HISTORIQUE lui fournit, jamais de celles que Milo a écrites ni de ses répétitions)
   ⚠️ CHOIX A de Michel (22/12, relayé par N°1) : la charge AUTOMATIQUE d'une série devenue échauffement SANS référence d'échauffement n'est plus conservée (ancienne option A du 10/12) : elle redevient INCONNUE (et ses répétitions reprises avec elle). Les témoins H / I / J / K ci-dessous ont été réécrits sur ce seul point ; les gardes (saisie, série faite, prescription) sont inchangées. Détail : `cor_recette_1222.js`, COR-08.
   ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..', '..');
const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const js = x => String(JSON.stringify(x)).slice(0, 600);
const N_DC = 'Développé Couché', N_SQ = 'Squat à la Barre', N_TR = 'Traction';
const SE = (kg, reps, type) => ({ kg, reps, type: type || 'N', rest: 0 });
const EXO = (name, sets) => ({ name, note: '', sets });

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-N2REC. RECETTE IPHONE E21 — LOT 1 (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }));
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(8000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_n2rec'))return; sessionStorage.setItem('_n2rec','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { console.log('\n─── B-N2REC-' + nom + ' ───'); try { await fn(); } catch (e) { t('N2REC-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };

  /* Saisie DÉTERMINISTE : la valeur est posée puis les événements d'une frappe (`input`, puis `change`) partent — sans passer par le focus (l'insertion de texte de Playwright atterrit sinon dans le champ qui a le focus, pendant l'animation d'ouverture de la fenêtre : mesuré, « Push A6 »). */
  const saisir = (sel, val) => pg.evaluate(([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, val]);
  const installer = () => pg.evaluate(() => {
    const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.R = {
      /** Repart d'un compte vierge : `hist` = séances ENREGISTRÉES (`'@n'` = il y a n jours), `progs` = programmes. */
      raz(progs, hist) {
        document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
        S.customExercises = []; S.prs = {}; S.exRestPref = {}; S.defRest = 130; S.bw = 80;
        S.sessions = (hist || []).map(s => Object.assign({}, s, { date: iso(+String(s.date).slice(1)), ts: Date.now() - (+String(s.date).slice(1)) * 864e5, id: Date.now() - (+String(s.date).slice(1)) * 864e5 }));
        S.programmes = (progs || []).map(p => Object.assign({}, p));
        S.wkt = null; _expandedEx = null; _exPickerMode = 'workout';
        const tj = today(), pm = new Date(Date.UTC(+tj.slice(0, 4), +tj.slice(5, 7) - 2, 15));
        S.lastWeekSummary = tj; S.lastMonthSummary = pm.getUTCFullYear() + '-' + String(pm.getUTCMonth() + 1).padStart(2, '0');
        persist(); goScreen('log', document.getElementById('nb-log'));
      },
      ex(i) { const e = S.wkt.exs[i || 0]; return { types: e.sets.map(s => s.type).join(','), kg: e.sets.map(s => s.kg).join(','), reps: e.sets.map(s => s.reps).join(','), done: e.sets.map(s => !!s.done).join(',') }; },
      refs(i) { const e = S.wkt.exs[i || 0]; return _reprisesPour(e, e.sets).map(x => x ? x.kg : null).join(','); }
    };
  });
  await installer();
  const ANC = (jours, exs) => ({ progLabel: 'Séance libre', date: '@' + jours, exs: exs.map(([n, ss]) => ({ name: n, sets: ss.map(([kg, reps, type]) => ({ kg, reps, type: type || 'N', done: true })) })), volume: 1, synced: true, uniConv: 1 });
  const raz = (progs, hist) => pg.evaluate(([p, h]) => R.raz(p, h), [progs || [], hist || []]);
  const ex = i => pg.evaluate(i => R.ex(i), i || 0);
  const refs = i => pg.evaluate(i => R.refs(i), i || 0);
  const ajout = nom => pg.evaluate(n => { addExercise(n); }, nom);
  const cycle = (ei, si) => pg.evaluate(([e, s]) => { cycleType(e, s); }, [ei, si]);
  /* L'historique de Michel (recette du 07/12) : un échauffement à 80 puis trois séries de travail à 80, 85 et 90. */
  const HIST_A = () => [ANC(7, [[N_DC, [[80, 8, 'É'], [80, 8], [85, 8], [90, 8]]]])];

  /* ↪️ D-205 (décision de Michel du 22/12/2026, recette iPhone) : l'app n'ajoute PLUS d'échauffement d'office. Le point de départ « échauffement en tête » des témoins A se crée donc PAR LE GESTE DE LA PERSONNE (un appui sur le type, N → É) — qui déclenche d'ailleurs le même réalignement (R30 : témoins adaptés, jamais assouplis). */
  const ajoutE = async nom => { await ajout(nom); await cycle(0, 0); };

  // ═══ A. LES CHARGES SUIVENT UN CHANGEMENT DE TYPE — mais jamais une saisie, jamais une série faite ═══
  await section('A', async () => {
    await raz([], HIST_A());
    await ajout(N_DC);
    const depart = await ex();
    await cycle(0, 0);
    let e = await ex(), r = await refs();
    t('N2REC-A01 le point de départ de la recette : un exercice AJOUTÉ (trois séries de TRAVAIL, D-205 : aucun échauffement d\'office) dont la 1ʳᵉ série est passée en échauffement par la personne reprend la dernière fois PAR RÔLE (types É N N, charges 80 · 80 · 85)',
      depart.types === 'N,N,N' && depart.kg === '80,85,90' && e.types === 'É,N,N' && e.kg === '80,80,85', js({ depart, e }));
    await cycle(0, 0);
    e = await ex(); r = await refs();
    t('N2REC-A02 ⭐⭐ la 1ʳᵉ série passe d\'échauffement à une série de TRAVAIL : les charges préremplies suivent les références — 80 · 85 · 90, et ce sont EXACTEMENT les références affichées (« Précédent »)',
      e.kg === '80,85,90' && e.kg === r, js({ e, r }));
    await cycle(0, 0);
    e = await ex(); r = await refs();
    t('N2REC-A03 ⛔ un 2ᵉ appui sur le type (travail → normale) ne change plus rien : 80 · 85 · 90, toujours égales aux références',
      e.kg === '80,85,90' && e.kg === r, js({ e, r }));

    // une charge TAPÉE à la main ne bouge jamais ; les autres suivent
    await raz([], HIST_A()); await ajoutE(N_DC);
    await pg.evaluate(() => { upSet(0, 1, 'kg', '82.5'); });
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A04 ⭐⭐ ⛔ une charge TAPÉE À LA MAIN (82,5) n\'est JAMAIS réécrite par le réalignement ; les charges automatiques, elles, suivent (80 · 82,5 · 90)',
      e.kg === '80,82.5,90', js(e));

    // une charge tapée qui se trouve ÉGALE à la valeur automatique reste une saisie (aucun événement « change » ne signale rien : l'événement « input » suffit)
    await raz([], HIST_A()); await ajoutE(N_DC);
    await pg.evaluate(() => { const i = document.querySelectorAll('#sr-0-1 input.sinp')[1]; i.focus(); i.value = '80'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A05 ⭐ ⛔ une charge TAPÉE qui tombe sur la même valeur que l\'automatique (80) reste une saisie : elle n\'est pas réécrite (80 · 80 · 90)',
      e.kg === '80,80,90', js(e));

    // une série FAITE ne bouge jamais
    await raz([], HIST_A()); await ajoutE(N_DC);
    await pg.evaluate(() => { S.wkt.exs[0].sets[1].done = true; });
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A06 ⛔ une série déjà FAITE n\'est JAMAIS réécrite (80 · 80 · 90 : la série validée garde 80)',
      e.kg === '80,80,90' && e.done === 'false,true,false', js(e));

    // après une relance de l'app, la provenance (en mémoire) a disparu : on ne sait plus d'où vient la valeur → on ne touche à rien
    await raz([], HIST_A()); await ajoutE(N_DC);
    await pg.evaluate(() => { persist(); });
    await pg.reload(); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { goScreen('log', document.getElementById('nb-log')); });
    await installer();
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A07 ⛔ après une RELANCE de l\'app (la provenance, en mémoire seulement, a disparu) le changement de type ne réécrit AUCUNE charge : 80 · 80 · 85',
      e.kg === '80,80,85', js(e));

    // les charges PRESCRITES par un programme ne sont pas des charges « reprises » : un changement de type n'y touche pas
    const prog = { id: 'ptest', name: 'TEST', prescrit: true, weeks: 0, startDate: '', days: [{ label: 'JOUR 1', exs: [EXO(N_DC, [SE(60, 8, 'É'), SE(60, 8), SE(60, 8)])] }] };
    await raz([prog], HIST_A());
    await pg.evaluate(() => { _loadProgDayVraiment(0, 0); });
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A08 ⛔ les charges PRESCRITES par le programme (60 · 60 · 60) ne sont pas réécrites par un changement de type, même avec un historique à 80 · 85 · 90',
      e.kg === '60,60,60', js(e));
    // une charge RETOUCHÉE à la main dans le programme (nature « retouche », plus récente que la dernière séance du jour) n'est pas une charge « reprise » : un changement de type n'y touche pas,
    // (mesuré : l'alignement d'avant tombe sur sa valeur, 80 ; ce témoin protège le comportement, pas une porte précise du code — voir la limite écrite de tools/mut_seance_rec.py)
    const progR = { id: 'pretouche', name: 'RETOUCHE', prescrit: true, weeks: 0, startDate: '', days: [{ label: 'JOUR 1', exs: [EXO(N_DC, [SE(60, 8, 'É'), SE(80, 8), SE(85, 8)])] }] };
    await raz([progR], []);
    await pg.evaluate(() => {
      const prog = S.programmes[0], day = prog.days[0]; _assurerIdentites(prog, day);
      const e0 = day.exs[0], hs = [40, 80, 85], il = Date.now() - 5 * 864e5;
      S.sessions = [{ id: il, ts: il, date: new Date(il).toISOString().slice(0, 10), progId: prog.id, progDayId: day.id, progLabel: day.label,
        exs: [{ name: e0.name, exId: e0.exId, sets: e0.sets.map((s, i) => ({ kg: hs[i], reps: 8, type: s.type, done: true, sid: s.sid })).concat([{ kg: 90, reps: 8, type: 'N', done: true }]) }], volume: 1, synced: true, uniConv: 1 }];
      e0.sets[1].ed = { kg: Date.now() };   // retouche manuelle PLUS RÉCENTE que la séance
      persist(); _loadProgDayVraiment(0, 0);
    });
    e = await ex();
    t('N2REC-A09a le point de départ : jour de programme avec historique de ce jour (40 · 80 · 85 · 90, une 4ᵉ série de plus que le programme) et une charge RETOUCHÉE (80, plus récente que la séance) : 40 · 80 · 85', e.kg === '40,80,85', js(e));
    await cycle(0, 0);
    e = await ex();
    t('N2REC-A09b ⭐ ⛔ la charge RETOUCHÉE par la personne dans le programme (80) n\'est pas réécrite par un changement de type', e.kg.split(',')[1] === '80', js(e));
  });

  // ═══ B. L'ÉDITEUR DE PROGRAMME GARDE NOM, DURÉE ET DATE — QUELLE QUE SOIT L'OPÉRATION ═══
  await section('B', async () => {
    const champs = () => pg.evaluate(() => ({ nom: document.getElementById('prog-edit-name').value, sem: document.getElementById('prog-edit-weeks').value, deb: document.getElementById('prog-edit-start').value }));
    const OK = { nom: 'Push A', sem: '6', deb: '2026-12-14' };
    const ouvrir = async () => {
      await raz([], []);
      await pg.evaluate(() => { creerProgramme(); _openExPickerForProg(0); addExercise('Développé Couché'); addExercise('Squat à la Barre'); closeExPicker(); });
      await saisir('#prog-edit-name', OK.nom); await saisir('#prog-edit-weeks', OK.sem); await saisir('#prog-edit-start', OK.deb);
    };
    /* Les opérations qui REDESSINENT le formulaire (12 chemins recensés à la recette) : chacune est jouée APRÈS la saisie du nom, de la durée et de la date. */
    const OPS = [
      ['ajouter un exercice', () => { _openExPickerForProg(0); addExercise('Traction'); closeExPicker(); }],
      ['ajouter une série', () => { _addProgSet(0, 0); }],
      ['supprimer une série', () => { _removeProgSet(0, 0, 1); }],
      ['monter une série', () => { _moveProgSet(0, 0, 1); }],
      ['changer le type d\'une série', () => { _setProgSetType(0, 0, 0); }],
      ['« à vide »', () => { _toggleProgSetVide(0, 0, 0); }],
      ['« max »', () => { _toggleProgSetMaxi(0, 0, 0); }],
      ['les commentaires par série', () => { _togglePeNotes(0, 0); }],
      ['le superset', () => { _toggleProgSuperset(0, 0); }],
      ['supprimer un exercice', () => { _removeExFromProgEdit(0, 1); }],
      ['rattacher les exercices reconnus', () => { _cleanProgEditExercises(); }],
      ['« Aujourd\'hui » sur la date puis ajouter un exercice', () => { _progStartAujourdhui(); _openExPickerForProg(0); addExercise('Traction'); closeExPicker(); }]
    ];
    for (let i = 0; i < OPS.length; i++) {
      await ouvrir();
      if (OPS[i][0].startsWith('« Aujourd')) { await pg.evaluate(() => { _progStartAujourdhui(); _openExPickerForProg(0); addExercise('Traction'); closeExPicker(); }); const c = await champs(); const auj = await pg.evaluate(() => today());
        t('N2REC-B' + String(i + 1).padStart(2, '0') + ' ⭐⭐ après « Aujourd\'hui » puis l\'ajout d\'un exercice : le nom et la durée restent, et la date du jour posée par le geste aussi', c.nom === OK.nom && c.sem === OK.sem && c.deb === auj, js({ c, auj })); continue; }
      await pg.evaluate(f => new Function('return (' + f + ')')()(), OPS[i][1].toString());
      const c = await champs();
      t('N2REC-B' + String(i + 1).padStart(2, '0') + ' ⭐⭐ après « ' + OPS[i][0] + ' » : le nom (Push A), la durée (6) et la date de début restent dans le formulaire', c.nom === OK.nom && c.sem === OK.sem && c.deb === OK.deb, js(c));
    }
    // enregistrer : ce qui a été saisi AVANT les opérations est ce qui est enregistré
    await ouvrir();
    await pg.evaluate(() => { _addProgSet(0, 0); });
    await pg.evaluate(() => { saveProgEdit(); });
    const sauve = await pg.evaluate(() => { const p = S.programmes[S.programmes.length - 1] || {}; return { nom: p.name, sem: p.weeks, deb: p.startDate }; });
    t('N2REC-B13 ⭐ « Enregistrer » après des opérations enregistre le nom, la durée et la date saisis AVANT elles', sauve.nom === 'Push A' && sauve.sem === 6 && sauve.deb === OK.deb, js(sauve));
    // annuler : rien n'est écrit tant qu'on n'a pas enregistré
    await ouvrir();   // `ouvrir()` repart d'un compte SANS programme : tout programme présent après « annuler » a été écrit avant « Enregistrer »
    await pg.evaluate(() => { _addProgSet(0, 0); });
    const pendant = await pg.evaluate(() => S.programmes.length);
    await pg.evaluate(() => { closeProgEdit(); });
    const apres = await pg.evaluate(() => S.programmes.length);
    t('N2REC-B14 ⛔ « annuler » (fermer sans enregistrer) après saisie et opérations ne crée AUCUN programme : rien ne s\'écrit dans la liste avant « Enregistrer » (ni pendant la saisie, ni après)', pendant === 0 && apres === 0, js({ pendant, apres }));
    // un programme EXISTANT : renommer puis ajouter un exercice garde le nouveau nom
    const prog = { id: 'pexistant', name: 'Ancien nom', prescrit: true, weeks: 4, startDate: '2026-11-02', exs: [EXO(N_DC, [SE(60, 8)])] };
    await raz([prog], []);
    await pg.evaluate(() => { editProg(0); });
    await saisir('#prog-edit-name', 'Nouveau nom'); await saisir('#prog-edit-weeks', '9');
    await pg.evaluate(() => { _openExPickerForProg(0); addExercise('Squat à la Barre'); closeExPicker(); });
    const c2 = await champs();
    t('N2REC-B15 ⭐ sur un programme EXISTANT : renommer (« Nouveau nom ») et changer la durée (9) puis ajouter un exercice garde le nouveau nom et la nouvelle durée — jamais l\'ancien', c2.nom === 'Nouveau nom' && c2.sem === '9' && c2.deb === '2026-11-02', js(c2));
    // ouvrir un AUTRE programme ensuite ne recopie rien du précédent
    await pg.evaluate(() => { closeProgEdit(); creerProgramme(); });
    const c3 = await champs();
    t('N2REC-B16 ⛔ ouvrir un NOUVEAU programme après un autre repart à vide : aucun nom, aucune durée, aucune date héritée', c3.nom === '' && c3.sem === '' && c3.deb === '', js(c3));
    await pg.evaluate(() => { closeProgEdit(); });
  });

  // ═══ C. LA REPRISE ROUVRE LE PREMIER EXERCICE (sans série faite, sans vue mémorisée) ═══
  await section('C', async () => {
    const prog = { id: 'ptest', name: 'TEST', prescrit: true, weeks: 0, startDate: '', days: [{ label: 'JOUR 1', exs: [EXO(N_DC, [SE(60, 8), SE(60, 8)]), EXO(N_SQ, [SE(80, 5), SE(80, 5)]), EXO(N_TR, [SE(0, 6), SE(0, 6)])] }] };
    await raz([prog], []);
    await pg.evaluate(() => { _loadProgDayVraiment(0, 0); persist(); });
    const nomsAvant = await pg.evaluate(() => S.wkt.exs.map(e => e.name).join(','));
    await pg.reload(); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { goScreen('log', document.getElementById('nb-log')); });
    await pg.waitForTimeout(400);
    let o = await pg.evaluate(() => ({ i: _expandedEx, vue: S.wkt && S.wkt.vue || null, n: S.wkt ? S.wkt.exs[_expandedEx].name : null }));
    t('N2REC-C01 ⭐⭐ un programme chargé, rien de fait, l\'app fermée puis rouverte : l\'exercice ouvert est le PREMIER (Développé Couché), pas le dernier', o.i === 0 && o.n === N_DC && nomsAvant.startsWith(N_DC), js({ o, nomsAvant }));
    t('N2REC-C02 ⛔ « afficher n\'est pas modifier » : cette réouverture n\'écrit aucune « vue » sur le disque', o.vue === null, js(o));
    // avec un superset en tête, même règle
    const prog2 = JSON.parse(JSON.stringify(prog)); prog2.days[0].exs[0].group = 'g1'; prog2.days[0].exs[0].groupType = 'super'; prog2.days[0].exs[1].group = 'g1'; prog2.days[0].exs[1].groupType = 'super';
    await installer(); await raz([prog2], []);
    await pg.evaluate(() => { _loadProgDayVraiment(0, 0); persist(); });
    await pg.reload(); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { goScreen('log', document.getElementById('nb-log')); });
    await pg.waitForTimeout(400);
    o = await pg.evaluate(() => ({ i: _expandedEx, n: S.wkt ? S.wkt.exs[_expandedEx].name : null }));
    t('N2REC-C03 ⭐ même règle avec un superset en tête : le premier exercice s\'ouvre', o.i === 0 && o.n === N_DC, js(o));
    // une série faite sur le 2ᵉ exercice : la reprise rouvre CELUI-LÀ (la règle d'avant, intacte)
    await installer(); await raz([prog], []);
    await pg.evaluate(() => { _loadProgDayVraiment(0, 0); S.wkt.exs[1].sets[0].done = true; S.wkt.exs[1].sets[0].at = Date.now(); persist(); });
    await pg.reload(); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { goScreen('log', document.getElementById('nb-log')); });
    await pg.waitForTimeout(400);
    o = await pg.evaluate(() => ({ i: _expandedEx, n: S.wkt ? S.wkt.exs[_expandedEx].name : null }));
    t('N2REC-C04 ⛔ une série déjà faite sur le 2ᵉ exercice : la reprise rouvre toujours CET exercice (rien de changé)', o.i === 1 && o.n === N_SQ, js(o));
  });

  // ═══ E. LE « + » CENTRAL DIT OÙ IL EN EST (D-083 conservée : il ne change ni de place ni de rôle) ═══
  await section('E', async () => {
    await installer(); await raz([], HIST_A());
    await ajout(N_DC);
    const rect = () => pg.evaluate(() => { const bt = document.getElementById('nb-log'); const r = bt.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(','); });
    const toast = () => pg.evaluate(() => { const e = document.getElementById('toast'); return { txt: e.textContent, on: e.classList.contains('show') }; });
    await pg.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('toast').textContent = ''; });
    const r0 = await rect(), w0 = await pg.evaluate(() => JSON.stringify(S.wkt));
    await pg.click('#nb-log');
    const tt = await toast(), r1 = await rect(), w1 = await pg.evaluate(() => JSON.stringify(S.wkt));
    t('N2REC-E01 ⭐⭐ séance ouverte, déjà sur l\'écran Séance : un appui sur « + » le DIT — « Tu es déjà dans ta séance » (retour visuel explicite)', tt.on && /déjà dans ta séance/i.test(tt.txt), js(tt));
    t('N2REC-E02 ⛔ règle d\'or 9 — le bouton central ne bouge PAS d\'un pixel (position et taille mesurées avant et après l\'appui)', r0 === r1, r0 + ' → ' + r1);
    t('N2REC-E03 ⛔ D-083 — l\'appui n\'ajoute rien et ne crée rien : la séance en cours est octet pour octet la même', w0 === w1, '');
    // depuis un autre écran : il ramène à la séance, sans ce message
    await pg.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('toast').textContent = ''; goScreen('home', document.getElementById('nb-home')); });
    await pg.click('#nb-log');
    const t2 = await toast(), ecran = await pg.evaluate(() => window._curScreen);
    t('N2REC-E04 ⛔ depuis l\'Accueil, « + » ramène à la séance (comme avant) et ne dit PAS « tu es déjà » : on n\'y est pas', ecran === 'log' && !/déjà dans ta séance/i.test(t2.txt), js({ ecran, t2 }));
    // hors séance : il démarre une séance (comme avant), sans ce message
    await raz([], []);
    await pg.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('toast').textContent = ''; goScreen('home', document.getElementById('nb-home')); });
    await pg.click('#nb-log');
    const t3 = await toast(), cree = await pg.evaluate(() => !!S.wkt);
    t('N2REC-E05 ⛔ hors séance, « + » démarre une séance (comme avant) sans le message « déjà dans ta séance »', cree && !/déjà dans ta séance/i.test(t3.txt), js({ cree, t3 }));
  });

  // ═══ F. CLAVIER NUMÉRIQUE ═══
  await section('F', async () => {
    await installer(); await raz([], []);
    await pg.evaluate(() => { creerProgramme(); });
    const im = await pg.evaluate(() => document.getElementById('prog-edit-weeks').getAttribute('inputmode'));
    t('N2REC-F01 ⭐ le champ « Durée (sem.) » (un nombre entier) ouvre le clavier NUMÉRIQUE (`inputmode="numeric"`), sans changer son type', im === 'numeric', js(im));
    await pg.evaluate(() => { closeProgEdit(); });
    /* La liste FERMÉE : aucun champ `type="number"` de l'application sans `inputmode` (le clavier iOS d'un champ numérique sans `inputmode` montre la ponctuation). */
    const nus = []; ['index.html', 'log.js', 'screens.js', 'setup.js', 'app.js', 'coach.js', 'tracking.js'].forEach(f => {
      const src = fs.readFileSync(path.join(RACINE, f), 'utf8'); const re = /<input\b[^<]*?type=["']number["'][^<]*?>/g; let m;
      while ((m = re.exec(src))) { if (!/inputmode=/.test(m[0])) nus.push(f + ' : ' + m[0].slice(0, 90)); } });
    t('N2REC-F02 ⭐ aucun champ `type="number"` de l\'application (index.html et les scripts) ne reste sans `inputmode`', nus.length === 0, js(nus));
  });

  // ═══ G. LES CHAMPS DES ÉCRANS CITÉS NE DÉCLENCHENT PLUS LE ZOOM AUTOMATIQUE D'iOS (≥ 16 px) — le zoom MANUEL reste intact ═══
  await section('G', async () => {
    const tailles = sel => pg.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null).map(e => parseFloat(getComputedStyle(e).fontSize)), sel);
    const mini = a => a.length ? Math.min.apply(null, a) : 0;
    await installer(); await raz([], []);
    await pg.evaluate(() => { creerProgramme(); _openExPickerForProg(0); addExercise('Développé Couché'); closeExPicker(); _togglePeNotes(0, 0); });
    let a = await tailles('#prog-edit-weeks'), b2 = await tailles('#prog-edit-start'), c = await tailles('textarea[id^="prog-note-"]'), d = await tailles('textarea[id^="prog-snote-"]');
    t('N2REC-G01 ⭐⭐ éditeur de programme : durée, date de début, commentaire d\'exercice et commentaire de série sont à 16 px au moins (le zoom automatique d\'iOS ne se déclenche plus à la mise au point)',
      a.length && b2.length && c.length && d.length && mini(a) >= 16 && mini(b2) >= 16 && mini(c) >= 16 && mini(d) >= 16, js({ a, b2, c, d }));
    await pg.evaluate(() => { closeProgEdit(); });
    const multi = { id: 'pmulti', name: 'MULTI', prescrit: true, weeks: 4, startDate: '', days: [{ label: 'HAUT', exs: [EXO(N_DC, [SE(60, 8)])] }, { label: 'BAS', exs: [EXO(N_SQ, [SE(80, 5)])] }] };
    await raz([multi], []);
    await pg.evaluate(() => { editProg(0); });
    const j = await tailles('#prog-edit-content input[onchange^="_setProgDayLabel"]');
    t('N2REC-G02 ⭐ programme à plusieurs jours : les champs de nom de jour sont à 16 px au moins', j.length >= 2 && mini(j) >= 16, js(j));
    await pg.evaluate(() => { closeProgEdit(); });
    await raz([], HIST_A()); await ajout(N_DC);
    const n = await tailles('#ex-note-0');
    t('N2REC-G03 ⭐ écran Séance : la note perso de l\'exercice (visible en permanence) est à 16 px au moins', n.length === 1 && mini(n) >= 16, js(n));
    /* Gros texte · Contraste renforcé : ce mode ne zoome pas aujourd'hui (18-19 px) — il ne doit pas régresser. */
    await pg.evaluate(() => { document.getElementById('root').classList.add('a11y-lv'); });
    const n2 = await tailles('#ex-note-0');
    t('N2REC-G04 ⛔ en mode « Gros texte · Contraste renforcé », la note reste à 16 px au moins (rien ne régresse)', n2.length === 1 && mini(n2) >= 16, js(n2));
    await pg.evaluate(() => { document.getElementById('root').classList.remove('a11y-lv'); });
    const vp = await pg.evaluate(() => document.querySelector('meta[name="viewport"]').getAttribute('content'));
    t('N2REC-G05 ⛔⭐ le zoom MANUEL est préservé : le viewport autorise le zoom (user-scalable=yes, maximum-scale=5.0), jamais `user-scalable=no` ni `maximum-scale=1`',
      /user-scalable=yes/.test(vp) && /maximum-scale=5(\.0)?\b/.test(vp) && !/user-scalable=no/.test(vp) && !/maximum-scale=1(\.0)?\b/.test(vp), js(vp));
  });

  // ═══ D. CALORIES : LE MOTEUR NE CHANGE PAS ; LE LIBELLÉ DIT CE QUI EST ESTIMÉ ═══
  await section('D', async () => {
    await installer(); await raz([], []);
    const fix = () => ({ id: 1, ts: Date.now() - 864e5, date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), duration: 120, calories: 57,
      calData: { total: 57, warmupMin: 10, totalSets: 3 },
      exs: [{ name: N_DC, sets: [0, 1, 2].map(i => ({ kg: 83, reps: 10, type: 'N', done: true, at: Date.now() - 864e5 + i * 60000, rm1: 0 })) }] });
    const moteur = await pg.evaluate(f => { S.bw = 80; const r = calcSessionCalories(JSON.parse(f)); return { total: r.total, warmupMin: r.warmupMin }; }, JSON.stringify(fix()));
    t('N2REC-D01 ⭐ le MOTEUR calorique est inchangé : 3 séries à 83 kg x 10 sur 2 minutes à 80 kg de poids de corps donnent 77 kcal, dont 10 minutes forfaitaires d\'échauffement et de retour au calme (valeur d\'or)',
      moteur.total === 77 && moteur.warmupMin === 10, js(moteur));
    const detail = await pg.evaluate(f => { S.bw = 80; const s = JSON.parse(f); S.sessions = [s]; openSessDetail(s.ts || s.id); return document.getElementById('sd-sub').textContent; }, JSON.stringify(fix()));
    t('N2REC-D02 ⭐⭐ le détail d\'une séance DIT que le total contient une estimation : « dont environ 47 kcal … estimés pour l\'échauffement et le retour au calme » (valeur calculée du forfait, pas écrite en dur)',
      /dont environ 47 kcal/.test(detail) && /estim/.test(detail), js(detail));
    await pg.evaluate(() => { closeSessDetail && closeSessDetail(); });
    const sans = await pg.evaluate(f => { const s = JSON.parse(f); s.calData = { total: 57 }; S.sessions = [s]; openSessDetail(s.ts || s.id); return document.getElementById('sd-sub').textContent; }, JSON.stringify(fix()));
    t('N2REC-D03 ⛔ une séance ancienne qui ne porte pas la durée forfaitaire (`calData.warmupMin` absente) n\'invente AUCUN chiffre de forfait', !/dont environ/.test(sans) && /57 kcal/.test(sans), js(sans));
    await pg.evaluate(() => { closeSessDetail && closeSessDetail(); });
    const zero = await pg.evaluate(f => { const s = JSON.parse(f); s.calData = { total: 57, warmupMin: 0 }; S.sessions = [s]; openSessDetail(s.ts || s.id); return document.getElementById('sd-sub').textContent; }, JSON.stringify(fix()));
    t('N2REC-D04 ⛔ un forfait de 0 minute (échauffement et retour au calme mesurés par un cardio) ne produit aucune mention', !/dont environ/.test(zero), js(zero));
    await pg.evaluate(() => { closeSessDetail && closeSessDetail(); });
    const tuile = await pg.evaluate(f => { S.bw = 80; const s = JSON.parse(f); _renderSeStats(s, 0, []); return document.getElementById('se-stats').textContent; }, JSON.stringify(fix()));
    t('N2REC-D05 ⭐ la tuile de l\'écran de fin parle de calories ESTIMÉES (jamais « brûlées » comme une mesure exacte) et dit la part de forfait (≈ 47)', /estim/i.test(tuile) && !/brûlées/.test(tuile) && /47/.test(tuile), js(tuile));
  });

  // ═══ H. UN EXERCICE REMPLACÉ NOTE LA PROVENANCE DE SES CHARGES, COMME UN EXERCICE AJOUTÉ (retour de recette iPhone du 10/12/2026, écart n°8 — GO de Michel : option A, « conserver la charge quand le nouveau type n'a aucune référence » — REMPLACÉE le 22/12 pour l'échauffement par le choix A) ═══
  /* Le cas de Michel, à l'identique : une séance de PROGRAMME dont aucun jour ne contient l'exercice cible, un historique LIBRE (14 · 18 · 24), « Remplacer l'exercice », puis le type de la 1ʳᵉ série change (N → É) SANS aucune saisie.
     Attendu (règle de la recette du 07/12, A) : les charges que l'app avait elle-même proposées suivent les références ; une charge tapée, une prescription du programme et une série faite ne bougent JAMAIS ; sans référence pour le nouveau rôle, la charge était CONSERVÉE (option A, 10/12) ; depuis le choix A (22/12), la charge AUTOMATIQUE d'une série devenue échauffement sans référence d'échauffement est VIDÉE. */
  await section('H', async () => {
    const N_INC = 'Développé Incliné Haltères', N_FP = 'Face Pull', N_NEUF = 'Zorglub Presse Quantique';
    const PROG = (kgDC, kgFP) => ({ id: 'p-n2rec-h', name: 'Test remplacement', prescrit: true, weeks: 0, startDate: '', exs: [EXO(N_DC, [SE(kgDC, 8), SE(kgDC, 8), SE(kgDC, 8)]), EXO(N_FP, [SE(kgFP, 12), SE(kgFP, 12), SE(kgFP, 12)])] });
    const HIST = () => [ANC(3, [[N_INC, [[14, 5], [18, 5], [24, 5]]], [N_DC, [[60, 8], [60, 8], [60, 8]]]])];
    const charger = () => pg.evaluate(() => { S.wkt = null; _loadProgVraiment(0); });
    const remplacer = (ei, nom) => pg.evaluate(([i, n]) => { openExPickerForReplace(i); addExercise(n); }, [ei, nom]);
    const mention = ei => pg.evaluate(i => { _expandedEx = i; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-' + i + ' .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, ei);
    const refsDe = i => pg.evaluate(i => { const e = S.wkt.exs[i]; return _reprisesPour(e, e.sets).map(x => x ? x.kg : null).join(','); }, i);
    const demarrer = () => pg.evaluate(() => { S.wkt.startTs = Date.now(); const s = S.wkt.exs[0].sets[0]; s.kg = 60; s.done = true; });

    // — le point de départ : les charges, ET la mention de leur source (absente jusqu'ici sur un exercice remplacé) —
    await raz([PROG(null, null)], HIST()); await charger(); await remplacer(1, N_INC);
    let e = await ex(1), m = await mention(1);
    t('N2REC-H01 le point de départ de la recette : « Remplacer l\'exercice » reprend la dernière fois PAR RÔLE (types N N N, charges 14 · 18 · 24)', e.types === 'N,N,N' && e.kg === '14,18,24', js(e));
    t('N2REC-H02 ⭐⭐ un exercice REMPLACÉ dit d\'où viennent ses charges, comme un exercice ajouté : « Charges : dernière fois : jj/mm (séance libre) (séries 1-3) »',
      /^Charges : dernière fois : \d\d\/\d\d \(séance libre\) \(séries 1-3\)$/.test(m), js(m));

    // — l'écart n°8 : le type change, aucune saisie, les charges suivent —
    await cycle(1, 0);
    e = await ex(1);
    let r = await refsDe(1);
    t('N2REC-H03 ⭐⭐ après « Remplacer », la 1ʳᵉ série passe de normale à ÉCHAUFFEMENT sans aucune saisie : les séries de travail suivent les références (14 · 18), et la série devenue échauffement, sans aucune référence d\'échauffement, voit sa charge automatique VIDÉE (choix A du 22/12) → ∅ · 14 · 18',
      e.types === 'É,N,N' && e.kg === ',14,18', js({ e, r }));
    t('N2REC-H04 ⭐ … et les charges des séries de TRAVAIL sont EXACTEMENT les références affichées (« Précédent »)', r === ',14,18' && e.kg.split(',').slice(1).join(',') === r.split(',').slice(1).join(','), js({ e, r }));

    // — jamais une saisie —
    await raz([PROG(null, null)], HIST()); await charger(); await remplacer(1, N_INC);
    await pg.evaluate(() => { upSet(1, 1, 'kg', '15'); });
    await cycle(1, 0);
    e = await ex(1);
    t('N2REC-H05 ⭐⭐ ⛔ une charge TAPÉE À LA MAIN sur l\'exercice remplacé (15) n\'est JAMAIS réécrite ; les charges automatiques, elles, suivent (∅ · 15 · 18)', e.kg === ',15,18', js(e));

    // — jamais une série faite —
    await raz([PROG(null, null)], HIST()); await charger(); await remplacer(1, N_INC);
    await pg.evaluate(() => { S.wkt.exs[1].sets[2].done = true; });
    await cycle(1, 0);
    e = await ex(1);
    t('N2REC-H06 ⭐ ⛔ une série déjà FAITE sur l\'exercice remplacé (24) ne bouge jamais ; la série 2 suit la référence (∅ · 14 · 24)', e.kg === ',14,24' && e.done === 'false,false,true', js(e));

    // — l'état de la séance ne change rien : séance DÉMARRÉE (chrono lancé, une série faite ailleurs) —
    await raz([PROG(null, null)], HIST()); await charger(); await demarrer(); await remplacer(1, N_INC);
    m = await mention(1); await cycle(1, 0);
    e = await ex(1);
    t('N2REC-H07 ⭐ séance DÉMARRÉE (chrono lancé, une série faite sur un autre exercice) : la mention est là et les charges suivent comme en séance prête (∅ · 14 · 18)',
      /^Charges : dernière fois : \d\d\/\d\d \(séance libre\) \(séries 1-3\)$/.test(m) && e.kg === ',14,18', js({ m, e }));

    // — les prescriptions du programme ne bougent jamais, ni l'exercice voisin, ni la valeur de l'ancien exercice n'est héritée —
    await raz([PROG(40, 25)], HIST()); await charger();
    const avant = await ex(0);
    await remplacer(1, N_INC);
    e = await ex(1);
    t('N2REC-H08 ⭐⭐ ⛔ une charge PRESCRITE par le programme (40) n\'est ni touchée par le remplacement d\'un exercice voisin, et le nouvel exercice n\'hérite RIEN de l\'ancien (le 25 prescrit au Face Pull ne passe pas) : 14 · 18 · 24',
      avant.kg === '40,40,40' && (await ex(0)).kg === '40,40,40' && e.kg === '14,18,24', js({ avant, apres: await ex(0), e }));
    await cycle(1, 0); await cycle(0, 0);
    t('N2REC-H09 ⭐⭐ ⛔ changer le type d\'une série d\'un exercice PRESCRIT (40 · 40 · 40, malgré une dernière fois à 60) ne réécrit jamais la prescription ; l\'exercice remplacé suit (∅ · 14 · 18)',
      (await ex(0)).kg === '40,40,40' && (await ex(1)).kg === ',14,18', js({ prescrit: await ex(0), remplace: await ex(1) }));

    // — une prescription du DOCUMENT, plus récente que la dernière séance du jour (qui, elle, avait fait 60) : le recalage ne la touche jamais (c'est le scénario où l'historique PROPOSERAIT une autre valeur : sans les deux ceintures de `_realignerCharges`, elle serait réécrite) —
    const SEANCE_JOUR = () => Object.assign(ANC(3, [[N_DC, [[60, 8], [60, 8], [60, 8]]]]), { progId: 'p-n2rec-h', progLabel: 'Test remplacement' });
    await raz([Object.assign(PROG(40, 25), { prescritLe: Date.now() })], [SEANCE_JOUR()]); await charger();
    const doc0 = await ex(0), refsDoc = await refsDe(0);
    await cycle(0, 0);
    const doc1 = await ex(0);
    t('N2REC-H11 ⭐⭐ ⛔ une charge PRESCRITE par le document (40), plus récente que la dernière séance du jour (60), n\'est JAMAIS réécrite par un changement de type, alors même que « Précédent » propose 60 · 60 (les références existent : le recalage pourrait, et ne doit pas)',
      doc0.kg === '40,40,40' && refsDoc === '60,60,60' && doc1.types === 'É,N,N' && doc1.kg === '40,40,40', js({ doc0, refsDoc, doc1 }));

    // — sans historique : rien n'est inventé —
    await raz([PROG(null, null)], HIST()); await charger(); await remplacer(1, N_NEUF);
    e = await ex(1); m = await mention(1);
    await cycle(1, 0);
    const e2 = await ex(1);
    t('N2REC-H10 ⛔ un exercice SANS aucun historique, ajouté par « Remplacer » : charges INCONNUES (jamais un 0 ni une valeur empruntée), aucune mention, et changer le type n\'invente rien',
      e.kg === ',,' && m === '' && e2.kg === ',,', js({ e, m, e2 }));
  });

  // ═══ I. « + SÉRIE » NOTE LA PROVENANCE DE SA CHARGE, COMME UN AJOUT ET UN REMPLACEMENT (GO de Michel du 11/12/2026 — même règle, mêmes protections ; choix A du 22/12 pour l'échauffement) ═══
  /* Le défaut (reproduit avant correction) : une série AJOUTÉE reçoit sa charge de l'historique (la 3ᵉ référence de travail, 24) SANS que l'app note d'où elle vient. Au changement de type d'une AUTRE série, les charges voisines suivent les références (18 · 24) mais la série ajoutée reste à 24 alors que sa référence est devenue 28 : une charge incohérente avec ses voisines, et absente de la mention « Charges : dernière fois… ».
     Attendu : exactement les règles de l'ajout et du remplacement — l'app ne réécrit que ce qu'elle a elle-même proposé ; une charge tapée, une série faite, une prescription du programme ne bougent JAMAIS ; sans référence pour une série de TRAVAIL, la charge est conservée ; pour un échauffement, choix A (vidée). */
  await section('I', async () => {
    const N_INC = 'Développé Incliné Haltères', N_NEUF = 'Zorglub Presse Quantique';
    const HIST4 = () => [ANC(3, [[N_INC, [[14, 5], [18, 5], [24, 5], [28, 5]]]])];
    const mention = ei => pg.evaluate(i => { _expandedEx = i; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-' + i + ' .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, ei);
    const refsDe = i => pg.evaluate(i => { const e = S.wkt.exs[i]; return _reprisesPour(e, e.sets).map(x => x ? x.kg : null).join(','); }, i);
    const plus = ei => pg.evaluate(i => { addSet(i); }, ei);
    const preparer = async () => { await raz([], HIST4()); await ajout(N_INC); await plus(0); };

    await preparer();
    let e = await ex(0), m = await mention(0);
    t('N2REC-I01 le point de départ : l\'exercice ajouté (trois séries de travail — D-205 : aucun échauffement d\'office) reçoit, par « + série », une 4ᵉ série de travail qui reprend la 4ᵉ référence de travail (types N N N N, charges 14 · 18 · 24 · 28)', e.types === 'N,N,N,N' && e.kg === '14,18,24,28', js(e));
    t('N2REC-I02 ⭐⭐ la série AJOUTÉE dit d\'où vient sa charge, comme les autres : « Charges : dernière fois : jj/mm (séance libre) (séries 1-4) »', /^Charges : dernière fois : \d\d\/\d\d \(séance libre\) \(séries 1-4\)$/.test(m), js(m));
    await cycle(0, 0);
    e = await ex(0); const r = await refsDe(0);
    t('N2REC-I03 ⭐⭐ au passage de la 1ʳᵉ série en échauffement (aucune saisie), les charges AUTOMATIQUES suivent les références — la série ajoutée comprise (14 · 18 · 24) ; sans référence d\'échauffement, la 1ʳᵉ est VIDÉE (choix A), jamais inventée', e.kg === ',14,18,24' && r === ',14,18,24', js({ e, r }));

    /* Contre-lecture N°3 (25/12) : D-205 avait ôté du point de départ l'échauffement d'en tête ; « + série » AVEC un échauffement (référence par RÔLE, pas par position) n'était plus gardé par aucun banc. */
    await raz([], HIST4()); await ajout(N_INC); await cycle(0, 0); await plus(0); e = await ex(0);
    t('N2REC-I08 ⭐⭐ échauffement présent puis « + série » : la série ajoutée prend la 3ᵉ référence de travail (24), jamais la 4ᵉ (28)', e.types === 'É,N,N,N' && e.kg === ',14,18,24', js(e));

    await preparer(); await pg.evaluate(() => { upSet(0, 3, 'kg', '20'); }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-I04 ⭐⭐ ⛔ une charge TAPÉE À LA MAIN sur la série ajoutée (20) n\'est JAMAIS réécrite ; les charges automatiques voisines suivent (14 · 18)', e.kg === ',14,18,20', js(e));

    await preparer(); await pg.evaluate(() => { S.wkt.exs[0].sets[3].done = true; }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-I05 ⭐ ⛔ une série ajoutée DÉJÀ FAITE (28) ne bouge jamais ; les autres suivent (14 · 18)', e.kg === ',14,18,28' && e.done === 'false,false,false,true', js(e));

    // — option A : sans aucune référence pour la nouvelle série, la charge est la COPIE de la série d'avant, jamais inventée, jamais réécrite —
    await raz([], []); await ajout(N_NEUF);
    await pg.evaluate(() => { [20, 21, 22].forEach((k, i) => upSet(0, i, 'kg', String(k))); });
    await plus(0); m = await mention(0); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-I06 ⛔ option A : un exercice SANS historique — « + série » COPIE la dernière série (22), aucune mention de source, et changer un type ne réécrit rien (20 · 21 · 22 · 22)', e.kg === '20,21,22,22' && m === '', js({ e, m }));

    // — une séance de PROGRAMME : les prescriptions ne bougent jamais ; la série ajoutée dit sa source —
    const PROG = Object.assign({ id: 'p-n2rec-i', name: 'Test ajout de série', prescrit: true, weeks: 0, startDate: '', exs: [EXO(N_DC, [SE(40, 8), SE(40, 8), SE(40, 8)])] }, { prescritLe: Date.now() });
    const SEANCE_JOUR = Object.assign(ANC(3, [[N_DC, [[60, 8], [60, 8], [60, 8]]]]), { progId: 'p-n2rec-i', progLabel: 'Test ajout de série' });
    await raz([PROG], [SEANCE_JOUR]); await pg.evaluate(() => { S.wkt = null; _loadProgVraiment(0); }); await plus(0);
    e = await ex(0); m = await mention(0);
    const avantType = e.kg; await cycle(0, 0);
    const apresType = await ex(0);
    t('N2REC-I07 ⭐⭐ ⛔ séance de PROGRAMME : « + série » ne touche pas les 3 charges prescrites (40 · 40 · 40) ni avant ni après un changement de type, et la série ajoutée dit d\'où vient sa charge (« comme le jj/mm (même jour) (série 4) »)',
      avantType.split(',').slice(0, 3).join(',') === '40,40,40' && apresType.kg.split(',').slice(0, 3).join(',') === '40,40,40' && /comme le \d\d\/\d\d \(même jour\) \(série 4\)/.test(m), js({ avantType, apresType, m }));
  });

  // ═══ J. UNE SÉANCE DE MILO NOTE LA PROVENANCE DES CHARGES QUE L'HISTORIQUE LUI FOURNIT — jamais celles que Milo a écrites (GO de Michel du 11/12/2026) ═══
  /* Le défaut (reproduit avant correction) : quand Milo ne précise pas une charge (0), l'app la reprend de l'historique (14 · 18 · 24) — mais sans en noter l'origine : aucune mention « Charges : dernière fois… », et au changement de type d'une série les charges ne suivent plus les références (14 · 18 · 24 restent, alors que « Précédent » propose ∅ · 14 · 18).
     Attendu : seules les charges REPRISES de l'historique sont notées et recalées ; ce que Milo a écrit (des kilos, un « à vide », le poids du corps, ses répétitions) ne bouge jamais ; une charge tapée, une série faite non plus. */
  await section('J', async () => {
    const N_INC = 'Développé Incliné Haltères', N_NEUF = 'Zorglub Presse Quantique';
    const MS = (kg, reps, extra) => Object.assign({ kg, reps, type: 'N', rest: 60, maxi: false }, extra || {});
    const HIST = () => [ANC(3, [[N_INC, [[14, 5], [18, 5], [24, 5]]]])];
    const HIST_R = () => [ANC(3, [[N_INC, [[14, 5], [18, 5], [24, 3]]]])];
    const mention = ei => pg.evaluate(i => { _expandedEx = i; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-' + i + ' .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, ei);
    /* ⚠️ « démarrer » se joue AUCUNE SÉANCE EN COURS : `S.wkt` vaut `null` (un compte qui n'a jamais ouvert l'écran Séance, ou qui vient de la terminer) — pas le squelette `{exs:[]}` que l'ouverture de l'écran fabrique. Sans cela, un contexte de lecture oublié « marche » quand même : la séance en cours, vide, se lit comme une séance libre (mesuré : M118 / M119 restaient vertes). */
    const milo = (mode, nom, sets) => pg.evaluate(([m, n, ss]) => { _pendingMiloSessions = [{ label: 'Séance fictive', exs: [{ name: n, sets: ss }] }]; _miloPendingIdx = 0; _miloPendingBtn = null; if (m === 'start') { S.wkt = null; _startSessionFromMilo(0, null); } else _applyMiloSession(m); }, [mode, nom, sets]);
    const LIBRE = /^Charges : dernière fois : \d\d\/\d\d \(séance libre\) \(séries 1-3\)$/;

    // — Milo ne précise aucune charge : l'historique les fournit, l'app le DIT et les recale —
    await raz([], HIST()); await milo('start', N_INC, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    let e = await ex(0), m = await mention(0);
    t('N2REC-J01 le point de départ : Milo ne précise aucune charge, l\'historique les fournit (14 · 18 · 24) et les répétitions de Milo (8) sont gardées', e.kg === '14,18,24' && e.reps === '8,8,8', js(e));
    t('N2REC-J02 ⭐⭐ la séance de Milo dit d\'où viennent ces charges : « Charges : dernière fois : jj/mm (séance libre) (séries 1-3) »', LIBRE.test(m), js(m));
    await cycle(0, 0);
    e = await ex(0);
    t('N2REC-J03 ⭐⭐ la 1ʳᵉ série passe de normale à ÉCHAUFFEMENT sans aucune saisie : les séries de travail suivent les références (14 · 18), la série devenue échauffement voit sa charge reprise VIDÉE (choix A), ses répétitions de Milo ne bougent pas → ∅ · 14 · 18, 8 · 8 · 8',
      e.types === 'É,N,N' && e.kg === ',14,18' && e.reps === '8,8,8', js(e));

    // — ce que Milo ÉCRIT ne se réécrit jamais —
    await raz([], HIST()); await milo('start', N_INC, [MS(50, 5), MS(52, 5), MS(0, 5)]);
    e = await ex(0); m = await mention(0);
    /* ft-v1278 · B4 (17/12/2026) : la mention dit AUSSI que les séries 1-2 sont « prescrites par Milo » (`B-N2V78-B401`) ; ce témoin garde son invariant — les charges de Milo ne sont jamais empruntées — et la « dernière fois » ne se rattache QU'À la série 3. Son libellé a changé avec cette lecture (le précédent disait « la mention ne parle que d'elle »). */
    t('N2REC-J04 ⭐⭐ ⛔ Milo prescrit 50 et 52 : ces deux charges sont à lui (14 · 18 jamais empruntées), seule la 3ᵉ vient de l\'historique (24) et la « dernière fois » ne se rattache qu\'à elle (« série 3 »)',
      e.kg === '50,52,24' && /dernière fois : \d\d\/\d\d \(séance libre\) \(série 3\)$/.test(m) && !/dernière fois[^·]*séries? ?[12]/.test(m), js({ e, m }));
    await cycle(0, 0);
    e = await ex(0);
    t('N2REC-J05 ⭐⭐ ⛔ après un changement de type, les prescriptions de Milo (50 · 52) ne sont JAMAIS touchées ; seule la charge reprise de l\'historique suit sa référence (18)', e.kg === '50,52,18', js(e));

    // — les répétitions que Milo a prescrites ne sont pas réécrites non plus, même quand elles COÏNCIDENT avec celles de l'historique —
    await raz([], HIST_R()); await milo('start', N_INC, [MS(0, 5), MS(0, 5), MS(0, 3)]);
    await cycle(0, 0);
    e = await ex(0);
    t('N2REC-J06 ⭐⭐ ⛔ Milo prescrit 5 · 5 · 3 répétitions, l\'historique en avait 5 · 5 · 3 : au changement de type, la charge de la 3ᵉ série suit sa référence (18) mais SES RÉPÉTITIONS RESTENT celles de Milo (3, pas les 5 de la référence)', e.kg === ',14,18' && e.reps === '5,5,3', js(e));

    // — jamais une saisie, jamais une série faite —
    await raz([], HIST()); await milo('start', N_INC, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    await pg.evaluate(() => { upSet(0, 1, 'kg', '16'); }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-J07 ⭐⭐ ⛔ une charge TAPÉE À LA MAIN sur une série de Milo (16) n\'est JAMAIS réécrite ; les charges automatiques, elles, suivent (∅ · 16 · 18)', e.kg === ',16,18', js(e));
    await raz([], HIST()); await milo('start', N_INC, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    await pg.evaluate(() => { S.wkt.exs[0].sets[2].done = true; }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-J08 ⭐ ⛔ une série de Milo déjà FAITE (24) ne bouge jamais ; la série 2 suit la référence (∅ · 14 · 24)', e.kg === ',14,24' && e.done === 'false,false,true', js(e));

    // — « à vide » écrit par Milo : jamais remplacé, jamais noté comme venant de l'historique —
    await raz([], HIST()); await milo('start', N_INC, [MS(0, 8, { vide: true, ecrit: true }), MS(0, 8), MS(0, 8)]);
    e = await ex(0); m = await mention(0);
    const vide0 = await pg.evaluate(() => { const s = S.wkt.exs[0].sets[0]; return { kg: s.kg, vide: !!s.vide }; });
    await cycle(0, 0);
    const vide1 = await pg.evaluate(() => { const s = S.wkt.exs[0].sets[0]; return { kg: s.kg, vide: !!s.vide }; }), e1 = await ex(0);
    t('N2REC-J09 ⭐⭐ ⛔ une série « à vide » ÉCRITE par Milo reste « à vide » (jamais une charge d\'historique, jamais réécrite), la mention ne cite que les séries 2-3, et les charges de l\'historique suivent (14 · 18)',
      vide0.kg === 0 && vide0.vide && vide1.kg === 0 && vide1.vide && /\(séries 2-3\)$/.test(m) && e1.kg.split(',').slice(1).join(',') === '14,18', js({ vide0, vide1, m, e1 }));

    // — sans historique : rien n'est inventé —
    await raz([], []); await milo('start', N_NEUF, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    e = await ex(0); m = await mention(0); await cycle(0, 0);
    const e2 = await ex(0);
    t('N2REC-J10 ⛔ un exercice de Milo SANS aucun historique : charges INCONNUES (jamais un 0 ni une valeur empruntée), aucune mention, et changer le type n\'invente rien', e.kg === ',,' && m === '' && e2.kg === ',,', js({ e, m, e2 }));

    // — les deux autres portes : Milo AJOUTE à une séance en cours, Milo REMPLACE les exercices —
    await raz([], HIST()); await ajout(N_DC); await milo('add', N_INC, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    e = await ex(1); m = await mention(1); await cycle(1, 0);
    const ea = await ex(1);
    t('N2REC-J11 ⭐⭐ Milo qui AJOUTE à une séance en cours (porte « ajouter ») : mention de la source, et les charges suivent un changement de type (14 · 18 · 24 puis ∅ · 14 · 18)', e.kg === '14,18,24' && LIBRE.test(m) && ea.kg === ',14,18', js({ e, m, ea }));
    await raz([], HIST()); await ajout(N_DC); await milo('replace', N_INC, [MS(0, 8), MS(0, 8), MS(0, 8)]);
    e = await ex(0); m = await mention(0); await cycle(0, 0);
    const er = await ex(0);
    t('N2REC-J12 ⭐⭐ Milo qui REMPLACE les exercices (porte « remplacer ») : mention de la source, et les charges suivent un changement de type (14 · 18 · 24 puis ∅ · 14 · 18)', e.kg === '14,18,24' && LIBRE.test(m) && er.kg === ',14,18', js({ e, m, er }));
  });

  // ═══ K. DES RÉPÉTITIONS PRESCRITES PAR UN PROGRAMME NE SONT JAMAIS ÉCRASÉES PAR LE RECALAGE HISTORIQUE (GO de Michel du 13/12/2026) ═══
  /* Le défaut (reproduit avant correction, sonde du 11/12) : programme 3 × 5 sans charge ; la dernière séance de ce jour a fait 60 × 3 · 65 × 5 · 70 × 5. Au chargement, les charges viennent de l'historique (60 · 65 · 70) ; les répétitions des séries 2 et 3 valent 5 — la PRESCRIPTION, qui coïncide avec la dernière fois. Quand la personne passe la 1ʳᵉ série en échauffement, le recalage réécrit les charges (60 · 60 · 65) ET, parce que « 5 » coïncide avec celles de l'ancien alignement, la
     série 2 passe de 5 à 3 répétitions : une prescription du programme écrasée sur une coïncidence. Attendu : une valeur ÉCRITE par le programme ne bouge jamais (défaut = ne rien faire) ; les répétitions que la dernière séance a CHANGÉES (≠ prescription) restent des reprises de l'historique et suivent la charge, comme avant. */
  await section('K', async () => {
    const PID = 'p-n2rec-k', DID = 'd-n2rec-k';
    const PROG = (repsPresc, kgPresc, extra) => Object.assign({ id: PID, name: 'Test répétitions prescrites', prescrit: true, weeks: 0, startDate: '', exs: [EXO(N_DC, [SE(kgPresc, repsPresc), SE(kgPresc, repsPresc), SE(kgPresc, repsPresc)])] }, extra || {});
    const PROGJ = repsPresc => ({ id: PID, name: 'Test répétitions prescrites', prescrit: true, weeks: 0, startDate: '', days: [{ id: DID, label: 'Jour A', exs: [EXO(N_DC, [SE(null, repsPresc), SE(null, repsPresc), SE(null, repsPresc)])] }] });
    const SEANCE = (sets, jour) => Object.assign(ANC(3, [[N_DC, sets]]), jour ? { progId: PID, progDayId: DID, progLabel: 'Jour A' } : { progId: PID, progLabel: 'Test répétitions prescrites' });
    const charger = () => pg.evaluate(() => { S.wkt = null; _loadProgVraiment(0); });
    const chargerJour = () => pg.evaluate(() => { S.wkt = null; _loadProgDayVraiment(0, 0); });
    const DERNIERE = [[60, 3], [65, 5], [70, 5]];

    // — le point de départ : les charges viennent de l'historique ; les répétitions des séries 2 et 3 valent la PRESCRIPTION (5), la série 1 la dernière fois (3) —
    await raz([PROG(5, null)], [SEANCE(DERNIERE)]); await charger();
    let e = await ex(0);
    t('N2REC-K01 le point de départ de la sonde : programme 3 × 5 sans charge, dernière séance du jour 60 × 3 · 65 × 5 · 70 × 5 → au chargement 60 · 65 · 70 kg et 3 · 5 · 5 répétitions', e.types === 'N,N,N' && e.kg === '60,65,70' && e.reps === '3,5,5', js(e));

    // — le défaut : un changement de type ne réécrit pas une répétition PRESCRITE, même quand elle coïncide avec celle de l'historique —
    await cycle(0, 0);
    e = await ex(0);
    t('N2REC-K02 ⭐⭐ ⛔ passer la 1ʳᵉ série en échauffement recale les CHARGES (∅ · 60 · 65 : choix A) mais JAMAIS les répétitions prescrites par le programme (les séries 2-3 gardent 5 · 5, même si l\'ancien alignement en avait 5) ; les répétitions REPRISES de la 1ʳᵉ (3) sont vidées avec sa charge', e.types === 'É,N,N' && e.kg === ',60,65' && e.reps === ',5,5', js(e));

    // — pas de sur-protection : des répétitions que la dernière séance a CHANGÉES (≠ prescription) restent des reprises de l'historique et suivent la charge —
    await raz([PROG(8, null)], [SEANCE([[60, 3], [65, 5], [70, 6]])]); await charger();
    e = await ex(0); await cycle(0, 0);
    const e3 = await ex(0);
    t('N2REC-K03 ⭐ des répétitions REPRISES de l\'historique (3 · 5 · 6, la prescription était 8) suivent encore la charge au changement de type : ∅ · 60 · 65 kg avec ∅ · 3 · 5 répétitions — la protection ne couvre que ce que le programme a ÉCRIT', e.reps === '3,5,6' && e3.kg === ',60,65' && e3.reps === ',3,5', js({ e, e3 }));

    // — jamais une saisie, jamais une série faite —
    await raz([PROG(5, null)], [SEANCE(DERNIERE)]); await charger();
    await pg.evaluate(() => { upSet(0, 1, 'reps', '7'); }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-K04 ⭐ ⛔ une répétition TAPÉE À LA MAIN (7) n\'est jamais réécrite ; la charge et les répétitions de la série 3 suivent leur règle (∅ · 65 · 65 kg, ∅ · 7 · 5 répétitions)', e.reps === ',7,5' && e.kg.split(',')[1] === '65', js(e));
    await raz([PROG(5, null)], [SEANCE(DERNIERE)]); await charger();
    await pg.evaluate(() => { S.wkt.exs[0].sets[1].done = true; }); await cycle(0, 0);
    e = await ex(0);
    t('N2REC-K05 ⭐ ⛔ une série FAITE (65 × 5) ne bouge jamais ; la série 3 suit la charge et garde sa prescription (∅ · 65 · 65 kg, ∅ · 5 · 5 répétitions)', e.kg === ',65,65' && e.reps === ',5,5' && e.done === 'false,true,false', js(e));

    // — la prescription du DOCUMENT (charge ET répétitions, plus récents que la dernière séance) reste intacte —
    await raz([PROG(5, 40, { prescritLe: Date.now() })], [SEANCE(DERNIERE)]); await charger();
    const d0 = await ex(0); await cycle(0, 0);
    const d1 = await ex(0);
    t('N2REC-K06 ⭐⭐ ⛔ une prescription du DOCUMENT (40 kg × 5, plus récente que la dernière séance) n\'est ni réécrite au chargement ni par un changement de type (40 · 40 · 40 et 5 · 5 · 5)', d0.kg === '40,40,40' && d0.reps === '5,5,5' && d1.kg === '40,40,40' && d1.reps === '5,5,5', js({ d0, d1 }));

    // — la même règle pour un programme à PLUSIEURS JOURS (l'autre porte de chargement) —
    await raz([PROGJ(5)], [SEANCE(DERNIERE, true)]); await chargerJour();
    const j0 = await ex(0); await cycle(0, 0);
    const j1 = await ex(0);
    t('N2REC-K07 ⭐⭐ ⛔ un jour de programme à plusieurs jours : mêmes règles — charges recalées (∅ · 60 · 65), répétitions prescrites intactes (séries 2-3 : 5 · 5)', j0.kg === '60,65,70' && j0.reps === '3,5,5' && j1.kg === ',60,65' && j1.reps === ',5,5', js({ j0, j1 }));

    // — choix A (22/12) : sans référence d'échauffement, la charge AUTOMATIQUE est vidée ; la prescription (répétitions) reste —
    await raz([PROG(5, null)], [SEANCE(DERNIERE)]); await charger(); await cycle(0, 2);
    e = await ex(0);
    t('N2REC-K08 ⛔ choix A : la DERNIÈRE série passée à « échauffement » (aucune référence d\'échauffement) voit sa charge automatique VIDÉE et garde ses répétitions PRESCRITES (5) — rien n\'est inventé ; les deux séries de travail restent sur leurs références (60 · 65)', e.types === 'N,N,É' && e.kg === '60,65,' && e.reps === '3,5,5', js(e));
  });

  t('N2REC-Z aucune erreur de page pendant tout le banc', errs.length === 0, js(errs));
};
