/* ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🔁 E21 — LA REPRISE AUTOMATIQUE DES CHARGES MANQUANTES (B1) · LE REMPLACEMENT D'UN PROGRAMME (B2) · LA CHARGE PAR HALTÈRE À L'IMPORT (B3) — blocs B-E21-*
   Claude N°2 (Séance), 05/12/2026 — ticket `SEANCE-V4-REPRISE-01` (`BUGS.md` §149 ①). Cadre : dossiers E19 (diagnostic), E20 (v2, critères C1 à C16) et E21 (v3, qui PRÉVAUT) de Claude N°3, avis du coordinateur, GO de Michel.
   ⛔ Un témoin protège un INVARIANT, pas une implémentation : tout se lit par ce que l'app ÉCRIT dans la séance chargée (`S.wkt`) et par ce qu'elle MONTRE, jamais par le nom d'une fonction interne.
   ⛔ L'historique « ancien » est à la FORME RÉELLE de ft-v1267 : des séances d'avant le 24/11, SANS `progId` ni `progDayId` (garde C15 : une séance « ancienne » ne porte jamais `progId`, contre la dérive de SCHIS-I09).
   ⛔ Données 100 % INVENTÉES, dates RELATIVES (jamais en dur), 0 appel réel (Worker, Apps Script, Anthropic, Supabase interceptés).
   Banc : tools/banc_seance_e21.js · contrôle négatif : tools/mut_seance_e21.py
   Préfixes : E21-A (B1 · la transition) · E21-B (B1 · la priorité et la provenance) · E21-C (B1 · séance libre et Milo) · E21-D (B2 · le remplacement) · E21-E (B3 · l'import « par haltère »)
   ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const clone = x => JSON.parse(JSON.stringify(x));
const js = x => String(JSON.stringify(x)).slice(0, 700);
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* Une série de programme : charge (null = NON prescrite) · reps · type · repos. Un exercice : nom + séries. Un jour : libellé + exercices. */
const SE = (kg, reps, type, rest) => ({ kg, reps, type: type || 'N', rest: rest || 0 });
const EXO = (name, sets, extra) => Object.assign({ name, note: '', sets }, extra || {});
/* L'EXERCICE de Michel (recette C16) et ses voisins : le haut du corps d'un programme importé SANS charge prescrite (la charge « s'adapte »). */
const N_SPOTO = 'Spoto Press', N_FACE = 'Face Pull', N_INCL = 'Développé Incliné Haltères', N_TRAC = 'Traction', N_CURL = 'Curl Biceps', N_SQ = 'Squat à la Barre';
const JOUR_HAUT = () => ({ label: 'HAUT DU CORPS', exs: [EXO(N_SPOTO, [SE(null, 8), SE(null, 8), SE(null, 8)]), EXO(N_FACE, [SE(null, 12), SE(null, 12), SE(null, 12)]), EXO(N_INCL, [SE(null, 10), SE(null, 10), SE(null, 10)]), EXO(N_TRAC, [SE(null, 6), SE(null, 6)])] });
const JOUR_BAS = () => ({ label: 'BAS DU CORPS', exs: [EXO(N_SQ, [SE(null, 5), SE(null, 5), SE(null, 5)]), EXO(N_TRAC, [SE(null, 8), SE(null, 8)])] });   // « Traction » figure dans DEUX jours : la garde lourd / léger
/** Une séance ENREGISTRÉE d'avant le 24/11 : AUCUN `progId`, AUCUN `progDayId` (la forme de ft-v1267) ; `jours` = il y a combien de jours ; `exs` = [[nom, [[kg, reps, type?], …]], …]. */
const ANC = (jours, libelle, exs) => ({ id: 1700000000000 + jours, ts: 1700000000000 + jours, date: '@' + jours, progLabel: libelle, exs: exs.map(([n, ss]) => ({ name: n, sets: ss.map(([kg, reps, type]) => ({ kg, reps, type: type || 'N', done: true })) })), volume: 1, synced: true, uniConv: 1 });
const LU = w => w.exs.map(e => ({ n: e.name, kg: e.sets.map(s => s.kg).join(','), reps: e.sets.map(s => s.reps).join(',') }));
const kgDe = (w, nom) => { const e = w.exs.find(x => x.name === nom); return e ? e.sets.map(s => s.kg).join(',') : '∅'; };
const repsDe = (w, nom) => { const e = w.exs.find(x => x.name === nom); return e ? e.sets.map(s => s.reps).join(',') : '∅'; };

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-E21. LA REPRISE AUTOMATIQUE DES CHARGES MANQUANTES — E21 B1 · B2 · B3 (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com/, r => r.abort());
  const POSTS = [];   // les corps envoyés au serveur (interceptés, jamais émis) — pour vérifier ce qui VOYAGE (E21-F11)
  await cx.route(/workers\.dev|script\.google\.com/, async r => { try { const c = r.request().postData(); if (c) POSTS.push(JSON.parse(c)); } catch (e) {} await r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }); });
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(8000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_e21'))return; sessionStorage.setItem('_e21','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { console.log('\n─── B-E21-' + nom + ' ───'); try { await fn(); } catch (e) { t('E21-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };

  const installerH = () => pg.evaluate(() => {
    const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.H = {
      iso,
      /** Repart d'un compte vierge : programmes et historique donnés ; dates `'@n'` = il y a n jours, id de programme `'@@n'` = id HORODATÉ créé il y a n jours (`'p' + Date.now()`, la forme de l'import). */
      raz(progs, hist) {
        document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
        S.customExercises = []; S.sessions = (hist || []).map(s => Object.assign({}, s, { date: iso(+String(s.date).slice(1)), ts: Date.now() - (+String(s.date).slice(1)) * 864e5, id: Date.now() - (+String(s.date).slice(1)) * 864e5 }));
        S.programmes = (progs || []).map(p => Object.assign({}, p, { id: String(p.id).startsWith('@@') ? 'p' + (Date.now() - (+String(p.id).slice(2)) * 864e5) : p.id }));
        S.wkt = null; S.prs = {}; S.exRestPref = {}; S.defRest = 130;
        const tj = today(), pm = new Date(Date.UTC(+tj.slice(0, 4), +tj.slice(5, 7) - 2, 15));
        S.lastWeekSummary = tj; S.lastMonthSummary = pm.getUTCFullYear() + '-' + String(pm.getUTCMonth() + 1).padStart(2, '0');
        persist();
      },
      charge(i, j) { S.wkt = null; if (S.programmes[i].days && S.programmes[i].days.length) _loadProgDayVraiment(i, j || 0); else _loadProgVraiment(i); return JSON.parse(JSON.stringify(S.wkt)); },
      hist() { return JSON.stringify(S.sessions); },
      progs() { return JSON.stringify(S.programmes); }
    };
  });
  await installerH();
  const raz = (progs, hist) => pg.evaluate(([p, h]) => { H.raz(p, h); }, [progs || [], hist || []]);
  const charge = (i, j) => pg.evaluate(([i, j]) => H.charge(i, j), [i, j || 0]);
  const PROG = (id, jours, name) => ({ id, name: name || 'Programme importé fictif', prescrit: true, weeks: 0, startDate: '', days: jours });

  // ═══ A. LA TRANSITION (R1) — un programme importé, des séances d'AVANT le 24/11 sans identifiant : les charges non prescrites se remplissent seules ═══
  await section('A', async () => {
    /* Le cas de Michel : programme importé il y a 40 jours (id horodaté), jamais fait depuis le 24/11 ; deux séances « HAUT DU CORPS » d'avant, sans identifiant, après l'import. */
    const hist = [
      ANC(13, 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [62.5, 8], [62.5, 7]]], [N_FACE, [[20, 12], [20, 12], [22.5, 11]]], [N_INCL, [[24, 10], [24, 10], [26, 9]]], [N_TRAC, [[0, 6], [0, 6]]]]),
      ANC(20, 'HAUT DU CORPS', [[N_SPOTO, [[57.5, 8], [57.5, 8], [60, 7]]], [N_FACE, [[17.5, 12], [17.5, 12], [20, 11]]], [N_INCL, [[22, 10], [22, 10], [24, 9]]], [N_TRAC, [[0, 6], [0, 5]]]])];
    await raz([PROG('@@40', [JOUR_HAUT(), JOUR_BAS()])], hist);
    const avant = await pg.evaluate(() => H.hist());
    const w = await charge(0, 0);
    t('E21-A01 ⭐⭐ C1 — un jour de programme IMPORTÉ, jamais fait depuis le 24/11, dont une séance ancienne (sans identifiant) porte le même libellé : les charges NON prescrites sont REMPLIES AU CHARGEMENT, sans geste — celles de la plus récente de ces séances (Spoto Press 60 · 62,5 · 62,5)',
      kgDe(w, N_SPOTO) === '60,62.5,62.5' && kgDe(w, N_FACE) === '20,20,22.5' && kgDe(w, N_INCL) === '24,24,26', js(LU(w)));
    t('E21-A02 ⛔ … et les RÉPÉTITIONS écrites par le programme restent celles du programme (8 · 12 · 10), jamais celles de l\'historique',
      repsDe(w, N_SPOTO) === '8,8,8' && repsDe(w, N_FACE) === '12,12,12' && repsDe(w, N_INCL) === '10,10,10', js(LU(w)));
    t('E21-A03 ⛔ C3 — « Traction » figure dans DEUX jours (haut et bas) : la garde lourd / léger la laisse VIDE pour la source « dernière fois » ; la source « séance de ce jour » (preuve en quatre conditions) la fournit, jamais celle d\'un autre jour',
      kgDe(w, N_TRAC) === '0,0', js(LU(w)));
    t('E21-A04 ⛔ C14 — l\'historique est IDENTIQUE octet pour octet : charger un jour ne modifie aucune ancienne séance',
      (await pg.evaluate(() => H.hist())) === avant, '');
  });

  // ═══ A'. LA PREUVE EN QUATRE CONDITIONS DE LA SOURCE « SÉANCE DE CE JOUR D'AVANT LE 24/11 » (v3) ═══
  await section('A2', async () => {
    const ses = (j, lib) => ANC(j, lib, [[N_TRAC, [[10, 6], [10, 6]]], [N_SPOTO, [[70, 8], [70, 8], [70, 8]]]]);
    /* C1b — condition 3 : la séance ancienne est ANTÉRIEURE à la création du programme (un autre programme, supprimé, avait un jour de même libellé). */
    await raz([PROG('@@10', [JOUR_HAUT(), JOUR_BAS()])], [ses(30, 'HAUT DU CORPS')]);
    let w = await charge(0, 0);
    t('E21-A05 ⭐ C1b — une séance ancienne ANTÉRIEURE à la création du programme (celle d\'un autre programme, supprimé, au même libellé « HAUT DU CORPS ») n\'est JAMAIS reprise comme « ce jour » : « Traction » (dans deux jours) reste vide',
      kgDe(w, N_TRAC) === ',' || kgDe(w, N_TRAC) === 'null,null', js(LU(w)));
    /* C1b — condition 2 : un AUTRE programme ENREGISTRÉ a un jour au même libellé. */
    await raz([PROG('@@40', [JOUR_HAUT(), JOUR_BAS()]), PROG('@@50', [{ label: 'HAUT DU CORPS', exs: [EXO(N_CURL, [SE(10, 10)])] }], 'Autre programme')], [ses(13, 'HAUT DU CORPS')]);
    w = await charge(0, 0);
    t('E21-A06 ⭐ C1b — un AUTRE programme enregistré porte aussi un jour « HAUT DU CORPS » : la séance ancienne ne peut pas être attribuée à CE jour — « Traction » reste vide',
      kgDe(w, N_TRAC) === ',' || kgDe(w, N_TRAC) === 'null,null', js(LU(w)));
    /* C1c — condition 3 : la date de création du programme est INCONNUE (identifiant posé au premier chargement, sans date). */
    await raz([PROG('pk3j9x2a1b', [JOUR_HAUT(), JOUR_BAS()])], [ses(13, 'HAUT DU CORPS')]);
    w = await charge(0, 0);
    t('E21-A07 ⭐ C1c — l\'identifiant du programme ne date rien (posé au premier chargement, pas à l\'import) : la source « séance de ce jour » ne joue PAS — « Traction » (dans deux jours) reste vide',
      kgDe(w, N_TRAC) === ',' || kgDe(w, N_TRAC) === 'null,null', js(LU(w)));
    /* C1d — condition 4 : au moins DEUX exercices en commun (tous, si le jour n'en a qu'un). Ici un seul exercice commun (« Traction »). */
    await raz([PROG('@@40', [JOUR_HAUT(), JOUR_BAS()])], [ANC(13, 'HAUT DU CORPS', [[N_TRAC, [[10, 6], [10, 6]]], [N_CURL, [[14, 10]]]])]);
    w = await charge(0, 0);
    t('E21-A08 ⭐ C1d — une séance ancienne de même libellé qui ne partage QU\'UN exercice avec le jour n\'est pas reprise comme « ce jour » : « Traction » reste vide',
      kgDe(w, N_TRAC) === ',' || kgDe(w, N_TRAC) === 'null,null', js(LU(w)));
  });

  // ═══ P. LES PRESCRIPTIONS ET LES VALEURS CONNUES NE BOUGENT JAMAIS (C2, C11) ═══
  await section('P', async () => {
    const hist = [ANC(13, 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [62.5, 8], [62.5, 7]]], [N_FACE, [[20, 12], [20, 12], [22.5, 11]]]])];
    /* C2 — une charge PRESCRITE (100 · 0 écrit · « à vide » · PDC) n'est jamais remplacée, avec ou sans historique. */
    const J = { label: 'HAUT DU CORPS', exs: [EXO(N_SPOTO, [SE(100, 8), SE(0, 8), Object.assign(SE(0, 8), { vide: true })]), EXO(N_FACE, [Object.assign(SE(0, 12), { pdc: 10 }), SE(null, 12), SE(null, 12)])] };
    /* ⚠️ 21/12/2026 — FIXTURE DÉPLACÉE, ASSERTION INCHANGÉE (amendement de D-164 validé par Michel, P1 ; BUGS.md §P1) : ce témoin protège « un 0 ÉCRIT reste 0 » pour un programme écrit APRÈS D-164. Son programme était daté `'@@40'` (il y a 40 jours = un id antérieur au 24/11/2026) :
       depuis P1, le 0 sans marqueur d'un programme ANTÉRIEUR à `D164_PUBLIE_LE` se lit « inconnu » à la reprise — c'est le domaine de B-P1Z (A01, A05) ; et un id relatif à « aujourd'hui » changeait de côté de la frontière avec le temps. L'id est donc FIGÉ après l'instant (créé le 25/11/2026). Le jumeau « avant » est P1Z-A01 / P1Z-A02. */
    await raz([PROG('p1795600000000', [J, JOUR_BAS()])], hist);
    const w = await charge(0, 0);
    t('E21-A09 ⭐⭐ C2 — les charges PRESCRITES (100 · un 0 ÉCRIT · « à vide ») ne sont jamais remplacées par l\'historique, même quand une séance ancienne a d\'autres valeurs',
      kgDe(w, N_SPOTO) === '100,0,0' && w.exs[0].sets[2].vide === true, js(LU(w)));
    t('E21-A10 ⛔ C2 — un PDC / lest ÉCRIT reste (la 1ʳᵉ série de Face Pull) ; et seul le CHAMP VIDE (série 2 et 3, charge non prescrite) prend l\'historique',
      w.exs[1].sets[0].pdc === 10 && String(w.exs[1].sets[1].kg) === '20' && String(w.exs[1].sets[2].kg) === '22.5', js(w.exs[1].sets));
    /* C5 — une charge que la personne a VOLONTAIREMENT vidée dans l'éditeur (retouche manuelle `ed`, D-168) reste vide : la retouche dit « ici, rien » ; l'étape 2 ne la remplit pas (les autres séries, elles, sont remplies). */
    const J3 = { label: 'HAUT DU CORPS', exs: [EXO(N_SPOTO, [Object.assign(SE(null, 8), { ed: { kg: Date.now() - 864e5 } }), SE(null, 8), SE(null, 8)])] };
    await raz([PROG('@@40', [J3, JOUR_BAS()])], hist);
    const w3 = await charge(0, 0);
    t('E21-A11 ⭐ C5 — une charge VOLONTAIREMENT vidée dans l\'éditeur (retouche `ed`) reste vide : « ici, rien » (la 1ʳᵉ série de Spoto Press) ; les deux autres, jamais retouchées, prennent l\'historique (62,5 · 62,5)', kgDe(w3, N_SPOTO) === ',62.5,62.5', js(LU(w3)));
  });

  // ═══ B. LES SOURCES DE L'ÉTAPE 2, LES ÉCHAUFFEMENTS ET LA CHARGE INCONNUE (C4 · C6 · C11) ═══
  await section('B', async () => {
    /* Une séance ENREGISTRÉE avec identités (la forme d'après le 24/11) : le programme '@@40', le jour d'identité `jid`. */
    const NEUF = (jours, jid, libelle, exs) => Object.assign(ANC(jours, libelle, exs), { progId: 'PROG', progDayId: jid });
    const jourHaut = () => Object.assign(JOUR_HAUT(), { id: 'j-haut' });
    const unique = (a, b) => egal(a, b);
    /* C6 — H07 assoupli : la DERNIÈRE séance du jour n'a pas « Face Pull » ; une séance plus ancienne du MÊME jour (même identité) l'avait : sa charge vide vient de celle-là. */
    const pHaut = () => Object.assign(PROG('@@40', [jourHaut(), JOUR_BAS()]), {});
    await raz([pHaut()], []);
    const idProg = await pg.evaluate(() => S.programmes[0].id);
    const histC6 = [NEUF(3, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[65, 8], [65, 8], [65, 8]]]]), NEUF(10, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [60, 8], [60, 8]]], [N_FACE, [[20, 12], [20, 12], [22.5, 12]]]])].map(s => Object.assign(s, { progId: idProg }));
    await raz([pHaut()], histC6);
    await pg.evaluate(() => { S.programmes[0].id = S.sessions[0].progId; });
    let w = await charge(0, 0);
    t('E21-B01 ⭐⭐ C6 (H07 assoupli, source i) — la dernière séance du jour n\'a pas « Face Pull » : sa charge VIDE vient de la séance PLUS ANCIENNE du même jour (20 · 20 · 22,5) ; « Spoto Press » garde la dernière séance (65), jamais l\'ancienne (60)',
      kgDe(w, N_FACE) === '20,20,22.5' && kgDe(w, N_SPOTO) === '65,65,65', js(LU(w)));
    /* C11 — D4 : une charge INCONNUE enregistrée la dernière fois reste inconnue (jamais un 0, jamais l'ancienne valeur) ; c'est l'information la plus récente. */
    const histC11 = [NEUF(3, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[null, 8], [65, 8], [65, 8]]]]).constructor === Object ? Object.assign(NEUF(3, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[65, 8], [65, 8], [65, 8]]]]), { progId: idProg }) : null];
    histC11[0].exs[0].sets[0].kg = null;                                    // la 1ʳᵉ série : charge INCONNUE la dernière fois (la personne l'a laissée vide)
    histC11.push(Object.assign(NEUF(10, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [60, 8], [60, 8]]]]), { progId: idProg }));
    await raz([pHaut()], histC11);
    await pg.evaluate(() => { S.programmes[0].id = S.sessions[0].progId; });
    w = await charge(0, 0);
    t('E21-B02 ⭐⭐ C11 (D4) — une charge INCONNUE enregistrée la dernière fois reste inconnue : la 1ʳᵉ série de Spoto Press reste VIDE (jamais un 0, jamais le 60 d\'une séance plus ancienne) ; les deux autres reprennent 65',
      kgDe(w, N_SPOTO) === ',65,65', js(LU(w)));
    /* C4 — les échauffements : un échauffement vide ne prend QU'UN échauffement de l'historique (rang exact, sans répéter le dernier) ; jamais une série de travail. */
    const JE = () => ({ id: 'j-e', label: 'JOUR E', exs: [EXO(N_SQ, [SE(null, 8, 'É'), SE(null, 5, 'É'), SE(null, 3, 'É'), SE(null, 5), SE(null, 5)]), EXO(N_CURL, [SE(null, 12, 'É'), SE(null, 10), SE(null, 10)])] });
    await raz([PROG('@@40', [JE()])], [ANC(13, 'JOUR E', [[N_SQ, [[40, 8, 'É'], [60, 5, 'É'], [100, 5], [100, 5]]], [N_CURL, [[20, 10], [20, 10]]]])]);
    w = await charge(0, 0);
    const sq = w.exs.find(x => x.name === N_SQ), cu = w.exs.find(x => x.name === N_CURL);
    t('E21-B03 ⭐⭐ C4 — échauffements : les DEUX échauffements du Squat prennent ceux de l\'historique à rang exact (40 · 60) ; le 3ᵉ, sans échauffement correspondant, reste VIDE (jamais le dernier répété) ; les séries de travail prennent 100',
      unique(sq.sets.map(s => s.kg), [40, 60, null, 100, 100]), js(sq.sets.map(s => [s.type, s.kg])));
    t('E21-B04 ⭐⭐ C4 — l\'historique de « Curl » n\'a AUCUN échauffement : l\'échauffement du programme reste VIDE (jamais une série de travail) ; les séries de travail prennent 20',
      unique(cu.sets.map(s => s.kg), [null, 20, 20]), js(cu.sets.map(s => [s.type, s.kg])));
  });

  // ═══ B'. LA DERNIÈRE FOIS (iii) NE SERT JAMAIS À DEUX BLOCS DE MÊME NOM (« lequel est le même ? » on ne sait pas : rien — jamais par le rang) ═══
  await section('B2', async () => {
    const JD = { label: 'BRAS', exs: [EXO(N_CURL, [SE(null, 10), SE(null, 10)], { note: 'prise marteau' }), EXO(N_CURL, [SE(null, 12), SE(null, 12)], { note: 'prise supination' })] };
    await raz([PROG('@@40', [JD])], [ANC(13, 'AUTRE JOUR', [[N_CURL, [[14, 10], [14, 10]]]])]);
    const w = await charge(0, 0);
    t('E21-B05 ⭐ C10b — DEUX blocs de même nom dans le jour (« Curl Biceps » ×2) : la dernière fois de l\'exercice ne sert ni à l\'un ni à l\'autre (on ne sait pas lequel est « le même » — jamais par le rang) : les deux restent vides',
      w.exs.length === 2 && w.exs.every(e => e.sets.every(s => s.kg === null)), js(w.exs.map(e => e.sets.map(s => s.kg))));
    await raz([PROG('@@40', [{ label: 'BRAS', exs: [EXO(N_CURL, [SE(null, 10), SE(null, 10)])] }])], [ANC(13, 'AUTRE JOUR', [[N_CURL, [[14, 10], [14, 10]]]])]);
    const w1 = await charge(0, 0);
    t('E21-B06 ⭐ C1 (iii) — le MÊME exercice, seul de son nom et présent dans UN seul jour : la dernière fois (14) le remplit — le contrôle que la garde de B05 ne bloque pas tout', kgDe(w1, N_CURL) === '14,14', js(LU(w1)));
  });

  // ═══ C. LA SÉANCE LIBRE, L'AJOUT D'UN EXERCICE, LA SÉANCE DE MILO (D-a · C7) ═══
  await section('C', async () => {
    /* La dernière fois de « Spoto Press » est dans un JOUR DE PROGRAMME (65 kg, il y a 3 jours) ; la dernière séance LIBRE (50 kg) date d'il y a 20 jours. */
    const prog = Object.assign(ANC(3, 'HAUT DU CORPS', [[N_SPOTO, [[65, 8], [65, 8], [65, 8]]]]), { progId: 'pZ', progDayId: 'jZ' });
    const libre = ANC(20, 'Séance libre', [[N_SPOTO, [[50, 8], [50, 8], [50, 8]]]]);
    await raz([], [prog, libre]);
    const ajout = await pg.evaluate(name => { S.wkt = null; _exPickerMode = 'workout'; addExercise(name); const w = JSON.parse(JSON.stringify(S.wkt)); return { w, precedent: getPrev(name).map(s => s.kg) }; }, N_SPOTO);
    const e = ajout.w.exs[0];
    t('E21-C01 ⭐⭐ C7 (D-a) — séance LIBRE : l\'ajout d\'un exercice reprend la DERNIÈRE FOIS de l\'exercice, où qu\'elle soit (65 kg, le jour de programme d\'il y a 3 jours) — exactement ce que montre « Précédent » — et NON la dernière séance LIBRE (50)',
      e.sets.length >= 2 && e.sets[0].type === 'É' && e.sets[0].kg === null && String(e.sets[1].kg) === '65' && String(e.sets[2].kg) === '65' && String(ajout.precedent[0]) === '65', js({ ajoute: e.sets.map(s => [s.type, s.kg]), precedent: ajout.precedent }));
    /* Sans aucune source : la charge reste INCONNUE (jamais un 0 inventé). */
    await raz([], []);
    const vide = await pg.evaluate(name => { S.wkt = null; _exPickerMode = 'workout'; addExercise(name); return JSON.parse(JSON.stringify(S.wkt.exs[0].sets.map(s => s.kg))); }, 'Zorglub Presse Quantique');
    t('E21-C02 ⛔ D4 — un exercice SANS historique : la charge reste inconnue (`null`), jamais un 0 inventé', vide.every(x => x === null), js(vide));
  });

  // ═══ C'. UN EXERCICE AJOUTÉ OU REMPLACÉ DANS UN JOUR DE PROGRAMME (v3 §2.2 : étapes 1 et 2 — un exercice absent du programme figure dans ZÉRO jour : la dernière fois lui est permise ; présent dans DEUX jours (lourd / léger) : jamais) ═══
  await section('C2', async () => {
    const JA = { label: 'JOUR A', exs: [EXO(N_SPOTO, [SE(null, 8), SE(null, 8)])] }, JB = { label: 'JOUR B', exs: [EXO(N_CURL, [SE(null, 10), SE(null, 10)])] }, JC = { label: 'JOUR C', exs: [EXO(N_CURL, [SE(null, 10)])] };
    await raz([PROG('@@40', [JA, JB, JC])], [ANC(5, 'Séance libre', [[N_CURL, [[30, 10], [30, 10]]], [N_FACE, [[25, 12], [25, 12]]]])]);
    const r = await pg.evaluate(([nCurl, nFace]) => {
      H.charge(0, 0);   // le JOUR A : ni « Curl » ni « Face Pull » n'y figurent
      const ajoute = n => { _exPickerMode = 'workout'; addExercise(n); return JSON.parse(JSON.stringify(S.wkt.exs[S.wkt.exs.length - 1].sets.map(s => s.kg))); };
      const remplace = n => JSON.parse(JSON.stringify(_exerciceRemplacant(n, [{ type: 'N' }, { type: 'N' }], null).sets.map(s => s.kg)));
      const a = { ajoutFace: ajoute(nFace), ajoutCurl: ajoute(nCurl) };
      H.charge(0, 0);   // un jour NEUF : les blocs ajoutés ci-dessus ne rendraient pas le nom ambigu (deux « Face Pull » dans la séance)
      return Object.assign(a, { remplaceFace: remplace(nFace), remplaceCurl: remplace(nCurl) });
    }, [N_CURL, N_FACE]);
    t('E21-C03 ⭐⭐ exercice AJOUTÉ à la main dans un jour de programme : « Face Pull », absent du programme (ZÉRO jour), reprend la dernière fois (25) — l\'échauffement d\'en tête reste vide (aucun échauffement dans l\'historique) ; « Curl Biceps », présent dans DEUX jours du programme (B et C), ne la consulte JAMAIS (la garde lourd / léger : tout reste vide)',
      egal(r.ajoutFace, [null, 25, 25]) && r.ajoutCurl.every(x => x === null), js({ ajoutFace: r.ajoutFace, ajoutCurl: r.ajoutCurl }));
    t('E21-C04 ⭐⭐ « Remplacer l\'exercice » dans un jour de programme : la même source (R2) — « Face Pull » (zéro jour) reprend la dernière fois (25 · 25) ; « Curl Biceps » (deux jours) reste vide ; jamais « la dernière fois de tous les programmes » sans la garde',
      egal(r.remplaceFace, [25, 25]) && r.remplaceCurl.every(x => x === null), js({ remplaceFace: r.remplaceFace, remplaceCurl: r.remplaceCurl }));
  });

  // ═══ D. LA PROVENANCE EXACTE — en mémoire seulement (C1e · C6b · C7b · C14b · C16b) ═══
  await section('D', async () => {
    const texteProv = (ei) => pg.evaluate((ei) => { _expandedEx = ei; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-' + ei + ' .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, ei);
    const jj = (j) => pg.evaluate((j) => { const x = new Date(Date.now() - j * 864e5); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0'); }, j);
    /* C1e — (ii) a servi : « séance du 18/11, avant la mise à jour » (ici, la date de la séance ancienne). */
    const hist = [ANC(13, 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [62.5, 8], [62.5, 7]]], [N_FACE, [[20, 12], [20, 12], [22.5, 11]]]])];
    await raz([PROG('@@40', [JOUR_HAUT(), JOUR_BAS()])], hist);
    await charge(0, 0);
    let tx = await texteProv(0);
    const d13 = await jj(13);
    t('E21-D01 ⭐⭐ C1e — la carte dit d\'où viennent les charges : « séance du jj/mm, avant la mise à jour » (la source (ii), la séance ancienne) ; jamais « dernière fois » ni « Précédent »', /Charges : séance du \d\d\/\d\d, avant la mise à jour \(séries 1-3\)/.test(tx) && tx.indexOf(d13) >= 0, tx);
    /* C14b — aucune trace de provenance dans l'historique, l'export, la synchronisation, le contexte de Milo ; et elle disparaît après un redémarrage de l'app. */
    const trace = await pg.evaluate(() => { const bout = JSON.stringify([S.sessions, S.programmes, S.wkt, S.prs]) + JSON.stringify(Object.keys(localStorage).map(k => localStorage.getItem(k))); return /avant la mise à jour|même jour|dernière fois :|prescrit par le programme|ex-prov|_prov/.test(bout); });
    t('E21-D02 ⛔ C14b — AUCUNE trace de la provenance dans l\'historique, le programme, la séance enregistrée ni le stockage local (en mémoire seulement)', trace === false, '');
    await pg.evaluate(() => { persist(); }); await pg.reload(); await pg.waitForTimeout(1800); await installerH();
    tx = await pg.evaluate(() => { try { S.wkt && S.wkt.exs.length; } catch (e) {} _expandedEx = 0; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-0 .ex-prov'); return el ? el.textContent : ''; });
    t('E21-D03 ⛔ C14b — après un REDÉMARRAGE de l\'app, la mention a DISPARU (plutôt que de devenir fausse) ; la séance, elle, est toujours là', tx === '' && (await pg.evaluate(() => !!(S.wkt && S.wkt.exs && S.wkt.exs.length))), tx);
    /* C6b — une séance plus ancienne DU MÊME JOUR (même identité) a servi : « comme le 13/11 (même jour) ». */
    const NEUFP = (jours, jid, libelle, exs) => Object.assign(ANC(jours, libelle, exs), { progId: 'PROG', progDayId: jid });
    await raz([Object.assign(PROG('@@40', [Object.assign(JOUR_HAUT(), { id: 'j-haut' }), JOUR_BAS()]), {})], []);
    const idp = await pg.evaluate(() => S.programmes[0].id);
    const h6 = [NEUFP(3, 'j-haut', 'HAUT DU CORPS', [[N_SPOTO, [[65, 8], [65, 8], [65, 8]]]]), NEUFP(10, 'j-haut', 'HAUT DU CORPS', [[N_FACE, [[20, 12], [20, 12], [22.5, 12]]]])].map(s => Object.assign(s, { progId: idp }));
    await raz([Object.assign(PROG('@@40', [Object.assign(JOUR_HAUT(), { id: 'j-haut' }), JOUR_BAS()]), {})], h6);
    await pg.evaluate(() => { S.programmes[0].id = S.sessions[0].progId; });
    await charge(0, 0);
    const d10 = await jj(10), d3 = await jj(3);
    const txF = await texteProv(1), txS = await texteProv(0);
    t('E21-D04 ⭐⭐ C6b — « Face Pull » (absent de la dernière séance du jour) : « comme le jj/mm (même jour) » ; « Spoto Press » (la dernière séance du jour) : « comme le jj/mm (même jour) » — la vraie séance qui a servi, jamais une autre',
      txF === 'Charges : comme le ' + d10 + ' (même jour) (séries 1-3)' && txS === 'Charges : comme le ' + d3 + ' (même jour) (séries 1-3)', js({ txF, txS }));
    /* C6b — la provenance dit la source QUI A SERVI, jamais « Précédent » : « Face Pull » a une dernière fois PLUS RÉCENTE ailleurs (une séance libre d'il y a 1 jour, 15 kg) ; la source du chargement reste la séance plus ancienne du MÊME jour (20 kg, il y a 10 jours). */
    const hPrec = [ANC(1, 'Séance libre', [[N_FACE, [[15, 12], [15, 12], [15, 12]]]])].concat(h6);   // la plus récente d'abord, comme `S.sessions` (l'app enregistre en tête) : « Précédent » lit la 1ʳᵉ séance où figure l'exercice
    await raz([Object.assign(PROG('@@40', [Object.assign(JOUR_HAUT(), { id: 'j-haut' }), JOUR_BAS()]), {})], hPrec);
    await pg.evaluate(() => { S.programmes[0].id = S.sessions.find(s => s.progId).progId; });
    await charge(0, 0);
    const txPrec = await texteProv(1);
    t('E21-D04b ⭐⭐ C6b — la carte nomme la séance qui a SERVI (« comme le jj/mm (même jour) »), pas la dernière fois de « Précédent » (la séance libre d\'il y a 1 jour : 15 kg) — jamais une autre source que celle qui a servi', txPrec === 'Charges : comme le ' + d10 + ' (même jour) (séries 1-3)', txPrec);
    /* C7b — séance libre : « dernière fois : 20/11 (programme « X ») », la vraie source, même si « Précédent » montre la même séance. */
    const prog = Object.assign(ANC(3, 'HAUT DU CORPS', [[N_SPOTO, [[65, 8], [65, 8], [65, 8]]]]), { progId: 'pZ', progDayId: 'jZ' });
    await raz([Object.assign(PROG('pZ', [JOUR_HAUT()], 'Mon programme importé'), {})], [prog]);
    const tx7 = await pg.evaluate((name) => { S.wkt = null; _exPickerMode = 'workout'; addExercise(name); _expandedEx = 0; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-0 .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, N_SPOTO);
    t('E21-D05 ⭐⭐ C7b — séance libre : « dernière fois : jj/mm (programme « Mon programme importé ») », la vraie source (la séance du programme), pas « séance libre »', /^Charges : dernière fois : \d\d\/\d\d \(programme « Mon programme importé »\) \(séries 2-3\)$/.test(tx7) && tx7.indexOf(d3) >= 0, tx7);
    /* La mention disparaît quand la personne CHANGE la valeur (jamais fausse) ; et la règle d'or #9 : le bouton central « + » ne bouge pas quand la ligne apparaît. */
    await pg.evaluate(() => { S.wkt.exs[0].sets[1].kg = 99; renderExBlocks(); });
    const txApres = await pg.evaluate(() => { const el = document.querySelector('#ex-block-0 .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; });
    t('E21-D06 ⭐ une valeur que la personne a CHANGÉE n\'a plus de source : la mention de la série 2 disparaît (série 3 seule)', /\(série 3\)$/.test(txApres) && txApres.indexOf('2-3') < 0, txApres);
    /* LA TABLE DE PRIORITÉ (v3 §2.4 · C5b · C5c) — le plus RÉCENT gagne : retouche manuelle (`ed`), prescriptions du DOCUMENT (`prescritLe`), dernière séance de ce jour (l'adaptation). */
    const jourEd = (kg, edJours) => ({ id: 'j-haut', label: 'HAUT DU CORPS', exs: [EXO(N_SPOTO, [0, 1, 2].map(() => Object.assign(SE(kg, 8), edJours ? { ed: { kg: Date.now() - edJours * 864e5 } } : {})))] });
    const prio = async (kg, edJours, docJours, sessJours, valSession) => {
      const p = Object.assign(PROG('p-e21', [jourEd(kg, edJours)]), docJours ? { prescritLe: Date.now() - docJours * 864e5 } : {});
      const s = Object.assign(ANC(sessJours, 'HAUT DU CORPS', [[N_SPOTO, [[valSession, 8], [valSession, 8], [valSession, 8]]]]), { progId: 'p-e21', progDayId: 'j-haut' });
      await raz([p], [s]);
      const w = await charge(0, 0);
      return { kg: kgDe(w, N_SPOTO), prov: await texteProv(0), prog: await pg.evaluate(() => JSON.stringify(S.programmes[0], (k, v) => (k === 'exId' || k === 'sid') ? undefined : v)) };
    };
    const j2 = await jj(2), j5 = await jj(5);
    let pr = await prio(52, 5, 0, 10, 60);
    t('E21-E01 ⭐⭐ C5b — une RETOUCHE manuelle (il y a 5 jours) plus récente que la dernière séance du jour (il y a 10 jours, 60 kg) : la retouche (52), « ta retouche du jj/mm »', pr.kg === '52,52,52' && pr.prov === 'Charges : ta retouche du ' + j5 + ' (séries 1-3)', js(pr));
    pr = await prio(52, 10, 0, 5, 65);
    t('E21-E02 ⭐⭐ C5b — une ADAPTATION (séance d\'il y a 5 jours, 65 kg) plus récente que la retouche (il y a 10 jours) : l\'adaptation (65), « comme le jj/mm (même jour) »', pr.kg === '65,65,65' && pr.prov === 'Charges : comme le ' + j5 + ' (même jour) (séries 1-3)', js(pr));
    pr = await prio(55, 10, 2, 5, 65);
    t('E21-E03 ⭐⭐ C5b — un DOCUMENT remplacé il y a 2 jours, plus récent que la séance (5 jours) et que la retouche (10 jours) : la prescription du document (55), « document du jj/mm »', pr.kg === '55,55,55' && pr.prov === 'Charges : document du ' + j2 + ' (séries 1-3)', js(pr));
    pr = await prio(53, 2, 10, 5, 65);
    t('E21-E04 ⭐⭐ C9b — une retouche faite APRÈS le remplacement (2 jours, après le document d\'il y a 10 jours) l\'emporte : 53, « ta retouche du jj/mm » — la carte distingue « document » et « retouche »', pr.kg === '53,53,53' && pr.prov === 'Charges : ta retouche du ' + j2 + ' (séries 1-3)', js(pr));
    pr = await prio(55, 0, 10, 5, 65);
    t('E21-E05 ⭐⭐ C9b — une adaptation faite APRÈS le remplacement (séance d\'il y a 5 jours, document d\'il y a 10 jours) l\'emporte : 65', pr.kg === '65,65,65', js(pr));
    const apres = await prio(55, 10, 2, 5, 65);
    const avantP = JSON.stringify(Object.assign(PROG('p-e21', [jourEd(55, 10)]), { prescritLe: 1 }), (k, v) => (k === 'exId' || k === 'sid') ? undefined : v);
    t('E21-E06 ⛔ C5c — une valeur reprise de l\'historique n\'est JAMAIS écrite dans le programme : après le chargement, le programme enregistré est identique (aux identités près : jour, exercice, série)', apres.prog.replace(/"prescritLe":\d+/, '"prescritLe":1').replace(/"ed":\{"kg":\d+\}/g, '"ed":{}') === avantP.replace(/"ed":\{"kg":\d+\}/g, '"ed":{}'), apres.prog.slice(0, 200));
    const fab = await pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10].join(','); });
    await pg.evaluate(() => { document.querySelectorAll('.ex-prov').forEach(e => e.remove()); });
    const fab2 = await pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10].join(','); });
    t('E21-D07 ⭐⭐ règle d\'or #9 — le bouton central « + » Séance NE BOUGE PAS quand la ligne de provenance est là ou non (position et taille mesurées)', fab === fab2 && fab.split(',')[2] > 40, fab + ' vs ' + fab2);
  });

  // ═══ F. B2 — LE REMPLACEMENT D'UN PROGRAMME GARDE LES LIENS AVEC L'HISTORIQUE (D-c · C9 · C9b · C10 · C10b) ═══
  await section('F', async () => {
    /* Le programme X (identité complète : programme `pX-e21`, jours `jx-*`, exercices `x**`, séries `x**k`) et son historique d'APRÈS le 24/11 (séances avec `progId`, `progDayId`, `exId`, `sid`). */
    const SEX = (kg, reps, sid) => Object.assign(SE(kg, reps), { sid });
    const exX = (nom, id, n, reps, note) => EXO(nom, Array.from({ length: n }, (_, k) => SEX(null, reps, id + k)), { exId: id, note: note || '' });
    const XJ_HAUT = () => ({ id: 'jx-haut', label: 'HAUT DU CORPS', exs: [exX(N_SPOTO, 'xSp', 3, 8), exX(N_FACE, 'xFa', 3, 12), exX(N_TRAC, 'xTr', 2, 6)] });
    const XJ_BAS = () => ({ id: 'jx-bas', label: 'BAS DU CORPS', exs: [exX(N_SQ, 'xSq', 3, 5), exX(N_TRAC, 'xTr2', 2, 8)] });
    const SESSX = (jours, jid, libelle, exs) => { const s = ANC(jours, libelle, exs.map(([n, , kgs]) => [n, kgs.map(k => [k, 8])])); s.progId = 'pX-e21'; if (jid) s.progDayId = jid; s.exs.forEach((e, i) => { e.exId = exs[i][1]; e.sets.forEach((x, k) => { x.sid = exs[i][1] + k; }); }); return s; };
    const progX = (jours, extra) => Object.assign(PROG('pX-e21', jours, 'Mon programme fictif'), extra || {});
    /* Le document qui REMPLACE : la forme de l'aperçu d'import (`_impExtracted`) ; `kgs` = charges ÉCRITES par le document (rien = charge non prescrite). */
    const EXI = (name, n, reps, kgs, note) => ({ name, sets: n, reps, repsPerSet: Array(n).fill(reps), specialSets: [], kg: 0, kgPerSet: kgs || [], supersetGroup: '', setType: '', note: note || '' });
    const doc = jours => ({ name: 'Programme remplaçant fictif', weeks: 0, startDate: '', days: jours });
    /** Le VRAI geste : « Remplacer » + la cible confirmée (`_remplaceCible`, ce que fait le bouton de confirmation) → `finalImportProg`. */
    const remplacer = d => pg.evaluate(d => { openImportProg(); _impExtracted = d; _setImpMode('replace'); document.getElementById('imp-replace-sel').value = '0'; _remplaceCible = { idx: 0, id: S.programmes[0].id }; try { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); } finally { _remplaceCible = null; } return JSON.parse(JSON.stringify(S.programmes)); }, d);
    const texteProv = ei => pg.evaluate(ei => { _expandedEx = ei; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-' + ei + ' .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }, ei);
    const jj = j => pg.evaluate(j => { const x = new Date(Date.now() - j * 864e5); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0'); }, j);
    const idsEx = d => (d.exs || []).map(e => e.exId || '∅').join(',');
    const histHaut = () => [SESSX(3, 'jx-haut', 'HAUT DU CORPS', [[N_SPOTO, 'xSp', [70, 70, 72.5]], [N_FACE, 'xFa', [25, 25, 25]], [N_TRAC, 'xTr', [0, 0]]])];
    const Y_HB = (kgSpoto) => doc([{ label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 8, kgSpoto), EXI(N_FACE, 3, 12), EXI(N_TRAC, 2, 6)] }, { label: 'BAS DU CORPS', exercises: [EXI(N_SQ, 3, 5), EXI(N_TRAC, 2, 8)] }]);

    // F01-F05 — le cas courant : mêmes libellés, mêmes noms ; le document n'écrit aucune charge de Spoto Press
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    const avantH = await pg.evaluate(() => H.hist());
    const clefsAvant = await pg.evaluate(() => Object.keys(localStorage).filter(k => /^ft4_/.test(k) && k !== 'ft4_rep_cex').sort().join(','));
    const t0 = Date.now();
    let apres = await remplacer(Y_HB());
    const t1 = Date.now();
    let p = apres[0];
    const histApres = await pg.evaluate(() => H.hist());   // lus AVANT le chargement d'un jour (qui écrit `ft4_wkt`, la séance en cours)
    /* ⚖️ `ft4_rep_cex` (la remontée « exercices manquants » d'un nom inconnu du catalogue, ici « Spoto Press ») est un effet de bord de l'IMPORT d'avant B2, pas de B2 : on le tolère NOMMÉMENT — toute AUTRE clé nouvelle ferait rougir le témoin. */
    const clefsApres = await pg.evaluate(() => Object.keys(localStorage).filter(k => /^ft4_/.test(k) && k !== 'ft4_rep_cex').sort().join(','));
    t('E21-F01 ⭐⭐ C9 — « Remplacer » X par Y : Y GARDE l\'identité de X (programme `pX-e21`), chaque jour au libellé IDENTIQUE et UNIQUE garde l\'identité du jour (haut · bas), chaque exercice au nom exact UNIQUE garde la sienne — et il n\'y a toujours qu\'UN programme',
      apres.length === 1 && p.id === 'pX-e21' && p.days[0].id === 'jx-haut' && p.days[1].id === 'jx-bas' && idsEx(p.days[0]) === 'xSp,xFa,xTr' && idsEx(p.days[1]) === 'xSq,xTr2', js({ id: p.id, jours: p.days.map(d => d.id), h: idsEx(p.days[0]), b: idsEx(p.days[1]) }));
    t('E21-F02 ⛔ … et les SÉRIES n\'héritent de rien (aucun `sid` de X dans Y : une série du nouveau document n\'est jamais « la même » que celle de X)',
      p.days.every(d => d.exs.every(e => e.sets.every(s => !s.sid || !/^x/.test(s.sid)))), js(p.days[0].exs[0].sets));
    let w = await charge(0, 0);
    const d3 = await jj(3);
    t('E21-F03 ⭐⭐ C9 — Y se CHARGE avec la dernière séance du jour de X (Spoto Press 70 · 70 · 72,5 ; Face Pull 25 · 25 · 25) : l\'historique n\'est pas perdu au remplacement ; la carte dit « comme le jj/mm (même jour) »',
      kgDe(w, N_SPOTO) === '70,70,72.5' && kgDe(w, N_FACE) === '25,25,25' && (await texteProv(0)) === 'Charges : comme le ' + d3 + ' (même jour) (séries 1-3)', js(LU(w)));
    t('E21-F04 ⛔ C9b — l\'import n\'écrit AUCUN `ed` (réservé aux retouches manuelles), date SES prescriptions par `prescritLe` au niveau du programme (à l\'instant du remplacement), ne modifie AUCUNE séance (historique identique octet pour octet) et ne crée AUCUNE clé de stockage',
      !JSON.stringify(apres).includes('"ed"') && typeof p.prescritLe === 'number' && p.prescritLe >= t0 && p.prescritLe <= t1 && histApres === avantH && clefsApres === clefsAvant, js({ prescritLe: p.prescritLe, t0, t1, histEgal: histApres === avantH, clefs: clefsApres === clefsAvant ? 'égales' : { en_plus: clefsApres.split(',').filter(k => !clefsAvant.split(',').includes(k)), en_moins: clefsAvant.split(',').filter(k => !clefsApres.split(',').includes(k)) } }));

    // F05 — un document qui ÉCRIT une charge (Spoto 75) l'emporte sur une séance plus ANCIENNE que le remplacement ; l'adaptation FAITE APRÈS l'emporte à son tour (C9b)
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    apres = await remplacer(Y_HB([75, 75, 75]));
    w = await charge(0, 0);
    const dm = await jj(0);
    t('E21-F05 ⭐⭐ C9 — le document remplaçant ÉCRIT Spoto Press à 75 : il l\'emporte sur la séance d\'avant le remplacement (70) — « document du jj/mm » ; Face Pull, que le document n\'écrit pas, garde sa dernière fois (25)',
      kgDe(w, N_SPOTO) === '75,75,75' && kgDe(w, N_FACE) === '25,25,25' && (await texteProv(0)) === 'Charges : document du ' + dm + ' (séries 1-3)', js(LU(w)));
    await pg.evaluate(() => { const s = JSON.parse(JSON.stringify(S.sessions[0])); s.ts = s.id = Date.now() + 5000; s.date = today(); s.exs[0].sets.forEach(x => { x.kg = 80; }); S.sessions.push(s); persist(); });
    w = await charge(0, 0);
    t('E21-F06 ⭐⭐ C9b — une séance FAITE APRÈS le remplacement (Spoto Press 80) l\'emporte sur le document (75) : l\'adaptation la plus récente gagne',
      kgDe(w, N_SPOTO) === '80,80,80', js(LU(w)));

    // F07 — C10 : deux jours de MÊME libellé (lourd / léger) : aucun rapprochement, rien n'est attribué au hasard
    const jLourd = { id: 'jx-lourd', label: 'HAUT DU CORPS', exs: [exX(N_SPOTO, 'xSp', 3, 5)] }, jLeger = { id: 'jx-leger', label: 'HAUT DU CORPS', exs: [exX(N_SPOTO, 'xSp2', 3, 12)] };
    await raz([progX([jLourd, jLeger])], [SESSX(3, 'jx-lourd', 'HAUT DU CORPS', [[N_SPOTO, 'xSp', [100, 100, 100]]]), SESSX(5, 'jx-leger', 'HAUT DU CORPS', [[N_SPOTO, 'xSp2', [60, 60, 60]]])]);
    apres = await remplacer(doc([{ label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 5)] }, { label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 12)] }]));
    p = apres[0];
    w = await charge(0, 0);
    t('E21-F07 ⭐⭐ C10 — DEUX jours « HAUT DU CORPS » (lourd et léger) : aucun jour de Y n\'hérite d\'une identité de jour ni d\'exercice de X (jamais un choix au hasard) ; le jeudi léger ne s\'ouvre PAS avec les charges du lundi lourd (Spoto Press reste vide)',
      p.days.every(d => d.id !== 'jx-lourd' && d.id !== 'jx-leger') && p.days.every(d => d.exs.every(e => !/^xSp/.test(e.exId || ''))) && kgDe(w, N_SPOTO) === ',,', js({ jours: p.days.map(d => d.id), kg: kgDe(w, N_SPOTO) }));
    // F07b — l'unicité est AUSSI exigée chez le programme REMPLACÉ : X a deux « HAUT DU CORPS » (lourd et léger), le document n'en a qu'un
    await raz([progX([jLourd, jLeger])], []);
    apres = await remplacer(doc([{ label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 5)] }]));
    p = apres[0];
    t('E21-F07b ⛔ C10 — le libellé est en double chez le programme REMPLACÉ (lourd et léger) et unique chez le document : le jour du document ne reprend l\'identité d\'AUCUN des deux (jamais un choix au hasard), ni celle de l\'exercice',
      p.days[0].id !== 'jx-lourd' && p.days[0].id !== 'jx-leger' && !/^xSp/.test(p.days[0].exs[0].exId || ''), js({ id: p.days[0].id, ex: p.days[0].exs[0].exId }));

    // F08 — C10b : un document REMANIÉ (jours et exercices dans un autre ordre) garde les identités ; deux blocs de même nom se départagent par un commentaire UNIQUE, jamais par le rang
    const XB = () => ({ id: 'jx-bas', label: 'BAS DU CORPS', exs: [exX(N_SQ, 'xS1', 3, 5, 'top set'), exX(N_SQ, 'xS2', 3, 8, 'back-off'), exX(N_CURL, 'xCu', 2, 10)] });
    await raz([progX([XJ_HAUT(), XB()])], []);
    apres = await remplacer(doc([
      { label: 'BAS DU CORPS', exercises: [EXI(N_CURL, 2, 10), EXI(N_SQ, 3, 8, null, 'back-off'), EXI(N_SQ, 3, 5, null, 'top set')] },
      { label: 'HAUT DU CORPS', exercises: [EXI(N_TRAC, 2, 6), EXI(N_FACE, 3, 12), EXI(N_SPOTO, 3, 8)] }]));
    p = apres[0];
    t('E21-F08 ⭐⭐ C10b — jours et exercices REMANIÉS : chaque identité suit le libellé / le nom, JAMAIS le rang (bas ↔ haut inversés ; Curl · back-off · top set · Traction · Face Pull · Spoto) ; les deux « Squat » se départagent par leur commentaire unique',
      p.days[0].id === 'jx-bas' && p.days[1].id === 'jx-haut' && idsEx(p.days[0]) === 'xCu,xS2,xS1' && idsEx(p.days[1]) === 'xTr,xFa,xSp', js({ b: idsEx(p.days[0]), h: idsEx(p.days[1]), j: p.days.map(d => d.id) }));
    const XB2 = () => ({ id: 'jx-bas', label: 'BAS DU CORPS', exs: [exX(N_SQ, 'xA', 3, 5), exX(N_SQ, 'xB', 3, 8)] });
    await raz([progX([XB2()])], []);
    apres = await remplacer(doc([{ label: 'BAS DU CORPS', exercises: [EXI(N_SQ, 3, 8), EXI(N_SQ, 3, 5)] }]));
    p = apres[0];
    t('E21-F09 ⛔ C10b — deux « Squat » SANS commentaire qui les distingue : AUCUNE identité d\'exercice n\'est héritée (jamais le rang) ; le jour, lui, au libellé unique, garde la sienne',
      p.days[0].id === 'jx-bas' && p.days[0].exs.every(e => !e.exId), js({ j: p.days[0].id, e: idsEx(p.days[0]) }));

    // F09b — le libellé en double est AUSSI du côté du document remplaçant (X : un seul « HAUT DU CORPS » ; Y : deux) : aucun des deux jours de Y n'est « le même » que celui de X
    await raz([progX([XJ_HAUT()])], []);
    apres = await remplacer(doc([{ label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 8)] }, { label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 12)] }]));
    p = apres[0];
    t('E21-F09b ⛔ C10 — le libellé est en double chez le document REMPLAÇANT (deux « HAUT DU CORPS ») alors qu\'il est unique chez le remplacé : AUCUN jour ne reprend l\'identité de X (jamais un choix au hasard)', p.days.every(d => d.id !== 'jx-haut'), js(p.days.map(d => d.id)));

    // F10 — « Sauvegarder comme programme » SOUS LE MÊME NOM = un remplacement : mêmes règles (programme à un seul jour)
    const XS = () => ({ id: 'pX-e21', name: 'Mon programme fictif', prescrit: true, exs: [exX(N_SPOTO, 'xSp', 3, 8), exX(N_FACE, 'xFa', 3, 12)] });
    await raz([XS()], [SESSX(3, null, 'Mon programme fictif', [[N_SPOTO, 'xSp', [70, 70, 72.5]], [N_FACE, 'xFa', [25, 25, 25]]])]);
    const sa = await pg.evaluate(() => { H.charge(0); S.wkt.exs[0].sets[0].kg = 77; document.getElementById('prog-name-inp').value = 'mon PROGRAMME fictif'; const a = Date.now(); saveAsProg(); return { progs: JSON.parse(JSON.stringify(S.programmes)), a, b: Date.now(), conf: document.getElementById('ov-confirm').classList.contains('open') }; });
    const ps = sa.progs[0];
    t('E21-F10 ⭐⭐ C9 — « Sauvegarder comme programme » sous le MÊME nom : un seul programme, qui garde l\'identité de X (`pX-e21`) et l\'identité de ses exercices (noms exacts uniques) ; `prescritLe` posé ; la 1ʳᵉ série porte la charge de la séance (77) ; le cas courant (même forme) n\'ajoute AUCUNE question',
      sa.progs.length === 1 && ps.id === 'pX-e21' && idsEx(ps) === 'xSp,xFa' && ps.prescritLe >= sa.a && ps.prescritLe <= sa.b && ps.exs[0].sets[0].kg === 77 && !sa.conf, js({ id: ps.id, e: idsEx(ps), p: ps.prescritLe, conf: sa.conf }));

    /* F11 — ⚖️ DÉCISION DE MICHEL DU 05/12/2026 (relayée par N°3) : « Remplacement d'un programme de plusieurs jours par un seul : exception acceptée, AVEC AVERTISSEMENT et CONSERVATION DE L'ANCIEN HISTORIQUE. »
       LECTURE PRÉCISÉE PAR N°3 (message du 05/12, après-midi) : l'exception « identité neuve » ne vaut que pour la forme SANS `days` (« Sauvegarder comme programme » : un programme à un seul jour « EST le jour », toutes les séances de X s'y rattacheraient) ;
       un DOCUMENT importé d'un seul jour porte `days` et suit la règle ordinaire (D-c) : il garde l'id de X, seul un jour au libellé identique et unique hérite de l'identité d'un jour. Trois invariants, chacun éprouvé par mutation :
       (a) « Sauvegarder comme programme » : identité NEUVE ; import : identité de X gardée (D-c) ; (b) la confirmation AVERTIT avant toute écriture, à l'import comme à « Sauvegarder comme programme » — chaque porte dit ce qui se PERD vraiment (R25 : « le programme n'aura plus que ce jour »,
       jamais « il ne reprendra pas leurs charges », qui est faux) ; (c) l'historique est intact — aucune séance n'est réécrite, ni rattachée au nouveau programme. */
    const AVERT_SAV = /« Mon programme fictif » a 2 jours ; enregistré sous ce nom, le programme n'en aura plus qu'un\. Tes séances passées restent dans ton historique\./;
    const AVERT_IMP = /« Mon programme fictif » a 2 jours, le document n'en a qu'un : le programme n'aura plus que ce jour\./;   // la confirmation de l'import dit DÉJÀ « Tes séances déjà faites, tes records et tes autres programmes ne changent pas. » : la phrase n'est pas redite (R25)
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    await charge(0, 0);   // charger un jour peut poser des identifiants : l'état « avant » se prend APRÈS, juste avant le geste
    const hAvant = await pg.evaluate(() => H.hist()), pAvant = await pg.evaluate(() => H.progs());
    const sb1 = await pg.evaluate(() => { document.getElementById('prog-name-inp').value = 'Mon programme fictif'; saveAsProg(); return { ouvert: document.getElementById('ov-confirm').classList.contains('open'), msg: document.getElementById('confirm-msg').textContent, ok: document.getElementById('confirm-ok').textContent, progs: H.progs(), hist: H.hist() }; });
    t('E21-F11 ⭐⭐ décision du 05/12 (b) — « Sauvegarder comme programme » sous le nom d\'un programme de 2 jours : la confirmation s\'ouvre et AVERTIT (« … a 2 jours ; enregistré sous ce nom, le programme n\'en aura plus qu\'un. Tes séances passées restent dans ton historique. ») AVANT toute écriture : les programmes et l\'historique sont encore intacts ; la phrase ne dit pas « charges » (fausse)',
      sb1.ouvert && AVERT_SAV.test(sb1.msg) && !/charges/.test(sb1.msg) && sb1.ok === 'Remplacer' && sb1.progs === pAvant && sb1.hist === hAvant, js({ ouvert: sb1.ouvert, msg: sb1.msg, ok: sb1.ok, progsIntacts: sb1.progs === pAvant, histIntact: sb1.hist === hAvant }));
    await pg.evaluate(() => confirmCancel());
    const sbA = await pg.evaluate(() => ({ ouvert: document.getElementById('ov-confirm').classList.contains('open'), progs: H.progs(), hist: H.hist() }));
    t('E21-F11b ⛔ « Annuler » à l\'avertissement : RIEN n\'est écrit (programme X intact avec ses 2 jours et son identité, historique intact)', !sbA.ouvert && sbA.progs === pAvant && sbA.hist === hAvant, js({ ouvert: sbA.ouvert, progsIntacts: sbA.progs === pAvant, histIntact: sbA.hist === hAvant }));
    /* F11i — R15 (tous les chemins de fermeture, deux bugs vécus : ft-v466 puis ft-v629) : « Annuler » n'est PAS la seule sortie de la confirmation. Toucher à côté, le bouton retour (popstate), la touche Échap et le glissement vers le bas n'écrivent RIEN
       non plus : ni programme, ni historique. (`ov-confirm` est `data-no-dismiss` : retour et glissement le laissent ouvert ; le fond la ferme sans exécuter l'action.) `ouvrir` rouvre la confirmation à chaque geste. */
    const sorties = async ouvrir => {
      const avant = await pg.evaluate(() => ({ progs: H.progs(), hist: H.hist() })), ecrit = {};
      const gestes = {
        fond: () => document.getElementById('ov-confirm').click(),
        retour: () => window.dispatchEvent(new PopStateEvent('popstate')),
        echap: () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); },
        glisser: () => { const c = document.getElementById('ov-confirm').firstElementChild; const mk = (type, y) => { const e = new Event(type, { bubbles: true, cancelable: true }); const pt = { clientX: 100, clientY: y, target: c }; e.touches = type === 'touchend' ? [] : [pt]; e.changedTouches = [pt]; return e; }; c.dispatchEvent(mk('touchstart', 100)); c.dispatchEvent(mk('touchmove', 160)); c.dispatchEvent(mk('touchend', 300)); }
      };
      for (const g of Object.keys(gestes)) {
        await pg.evaluate(ouvrir);
        const ouverte = await pg.evaluate(() => document.getElementById('ov-confirm').classList.contains('open'));
        await pg.evaluate(gestes[g]);
        await pg.waitForTimeout(400);
        const apres = await pg.evaluate(() => ({ progs: H.progs(), hist: H.hist() }));
        ecrit[g] = { ouverte, ecrit: apres.progs !== avant.progs || apres.hist !== avant.hist };
        await pg.evaluate(() => { try { closeConfirm(); } catch (e) {} });
      }
      return ecrit;
    };
    const sortiesSav = await sorties(() => { document.getElementById('prog-name-inp').value = 'Mon programme fictif'; saveAsProg(); });
    t('E21-F11i ⛔ R15 — la confirmation de « Sauvegarder comme programme » : toucher à côté, retour, Échap et glissement n\'écrivent RIEN (comme « Annuler ») — la confirmation était bien ouverte avant chaque geste',
      Object.values(sortiesSav).every(x => x.ouverte && !x.ecrit), js(sortiesSav));
    const sb = await pg.evaluate(() => { document.getElementById('prog-name-inp').value = 'Mon programme fictif'; saveAsProg(); confirmOk(); return { progs: JSON.parse(H.progs()), hist: H.hist(), sess: JSON.parse(H.hist()) }; });
    t('E21-F11c ⭐⭐ décision du 05/12 (a) — après « Remplacer » (« Sauvegarder comme programme ») : un seul programme, à UN jour sans `days`, qui reçoit une identité NEUVE (≠ `pX-e21`) : jamais celle de X, sinon les séances du jour haut ET du jour bas se rattacheraient toutes au même jour',
      sb.progs.length === 1 && !!sb.progs[0].id && sb.progs[0].id !== 'pX-e21' && !sb.progs[0].days, js({ n: sb.progs.length, id: sb.progs[0] && sb.progs[0].id, jours: !!(sb.progs[0] && sb.progs[0].days) }));
    t('E21-F11d ⭐⭐ décision du 05/12 (c) — l\'ancien historique est CONSERVÉ tel quel, octet pour octet : aucune séance réécrite, aucune ne perd son `progId` / `progDayId`, aucune n\'est rattachée au nouveau programme',
      sb.hist === hAvant && sb.sess.length === 1 && sb.sess[0].progId === 'pX-e21' && sb.sess[0].progDayId === 'jx-haut' && sb.sess.every(s => s.progId !== sb.progs[0].id), js({ histIntact: sb.hist === hAvant, s: sb.sess.map(s => [s.progId, s.progDayId]), nouveau: sb.progs[0] && sb.progs[0].id }));
    // … et l'avertissement ne se montre QUE dans ce cas : plusieurs jours → plusieurs jours n'ajoute aucune phrase
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    const imp2 = await pg.evaluate(d => { openImportProg(); _impExtracted = d; _setImpMode('replace'); document.getElementById('imp-replace-sel').value = '0'; (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return { ouvert: document.getElementById('ov-confirm').classList.contains('open'), msg: document.getElementById('confirm-msg').textContent }; }, Y_HB());
    t('E21-F11e ⛔ décision du 05/12 — un programme de 2 jours remplacé par un document de 2 jours : la confirmation « Remplacer » s\'ouvre SANS l\'avertissement (« le programme n\'aura plus que ce jour » ne vaut que pour plusieurs jours → un seul)',
      imp2.ouvert && /Il sera remplacé par/.test(imp2.msg) && !/n'aura plus que ce jour/.test(imp2.msg) && !/enregistré sous ce nom/.test(imp2.msg), js(imp2));
    await pg.evaluate(() => confirmCancel());
    // La porte IMPORT : « Remplacer » un programme de 2 jours par un document d'UN jour — l'avertissement de CETTE porte, AVANT toute écriture ; puis, confirmé : l'id de X est gardé (D-c), l'historique est intact
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    const hImp = await pg.evaluate(() => H.hist()), pImp = await pg.evaluate(() => H.progs());
    const D1 = doc([{ label: 'HAUT DU CORPS', exercises: [EXI(N_SPOTO, 3, 8), EXI(N_FACE, 3, 12)] }]);
    const imp1 = await pg.evaluate(d => { openImportProg(); _impExtracted = d; _setImpMode('replace'); document.getElementById('imp-replace-sel').value = '0'; (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return { ouvert: document.getElementById('ov-confirm').classList.contains('open'), msg: document.getElementById('confirm-msg').textContent, progs: H.progs(), hist: H.hist() }; }, D1);
    t('E21-F11f ⭐⭐ décision du 05/12 (b) — à l\'IMPORT : « Remplacer » un programme de 2 jours par un document d\'UN jour avertit dans la confirmation (« … a 2 jours, le document n\'en a qu\'un : le programme n\'aura plus que ce jour. ») AVANT toute écriture ; la phrase ne dit pas « charges » (fausse)',
      imp1.ouvert && AVERT_IMP.test(imp1.msg) && !/ne reprendra pas leurs charges/.test(imp1.msg) && imp1.progs === pImp && imp1.hist === hImp, js({ ouvert: imp1.ouvert, msg: imp1.msg.slice(0, 400), progsIntacts: imp1.progs === pImp }));
    t('E21-F11f2 ⛔ R25 — la confirmation de l\'import ne dit PAS DEUX FOIS que les séances d\'avant restent : « Tes séances déjà faites, tes records et tes autres programmes ne changent pas. » (phrase existante) y figure une fois, et « Tes séances passées restent dans ton historique. » (celle de « Sauvegarder comme programme ») n\'y est pas',
      (imp1.msg.match(/Tes séances déjà faites, tes records et tes autres programmes ne changent pas\./g) || []).length === 1 && !/restent dans ton historique/.test(imp1.msg), js({ msg: imp1.msg.slice(-260) }));
    const sortiesImp = await sorties(() => { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); });
    t('E21-F11j ⛔ R15 — la confirmation « Remplacer » de l\'import : toucher à côté, retour, Échap et glissement n\'écrivent RIEN non plus — la confirmation était bien ouverte avant chaque geste',
      Object.values(sortiesImp).every(x => x.ouverte && !x.ecrit), js(sortiesImp));
    await pg.evaluate(() => { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); });   // la confirmation est rouverte pour la suite (le geste « Remplacer »)
    const imp1b = await pg.evaluate(n => { confirmOk(); const v = _prevSeance(n); return { progs: JSON.parse(H.progs()), hist: H.hist(), precedent: !!v && v.sess === S.sessions[0] }; }, N_SPOTO);
    t('E21-F11g ⭐⭐ décision du 05/12 (a)+(c) + D-c — l\'import confirmé : un seul programme à un jour qui GARDE l\'id de X (un document porte `days` : ses séances se rattachent par jour, jamais toutes au même) ; son jour « HAUT DU CORPS », au libellé identique et unique, hérite de l\'identité du jour haut ; ancien historique intact octet pour octet et toujours VISIBLE (« Précédent » retrouve la séance d\'avant)',
      imp1b.progs.length === 1 && imp1b.progs[0].id === 'pX-e21' && imp1b.progs[0].days.length === 1 && imp1b.progs[0].days[0].id === 'jx-haut' && imp1b.hist === hImp && imp1b.precedent === true, js({ n: imp1b.progs.length, id: imp1b.progs[0] && imp1b.progs[0].id, jours: imp1b.progs[0] && imp1b.progs[0].days && imp1b.progs[0].days.map(d => d.id), histIntact: imp1b.hist === hImp, precedent: imp1b.precedent }));
    /* F11k — relecture de N°3 : « UN seul jour » n'est pas « plusieurs jours ». Un programme importé d'un PDF d'un seul jour porte `days` (longueur 1) ; « Sauvegarder comme programme » sous le même nom suit la règle ordinaire (D-c) : l'id de X est GARDÉ,
       les exercices se retrouvent par leur nom exact unique (le jour EST le programme), AUCUNE question (l'avertissement exige plusieurs jours). Sans ce témoin, l'exception « identité neuve » s'appliquait EN SILENCE à tout X porteur de `days`. */
    await raz([progX([XJ_HAUT()])], histHaut());
    await charge(0, 0);
    const un = await pg.evaluate(() => { document.getElementById('prog-name-inp').value = 'Mon programme fictif'; saveAsProg(); return { conf: document.getElementById('ov-confirm').classList.contains('open'), progs: JSON.parse(H.progs()) }; });
    t('E21-F11k ⭐⭐ D-c — X à UN seul jour (forme `days`) remplacé par « Sauvegarder comme programme » sous le même nom : AUCUNE question ; un seul programme, qui GARDE l\'id de X (`pX-e21`) et l\'identité de ses exercices (noms exacts uniques : xSp · xFa · xTr) ; plus de `days` (le jour EST le programme)',
      !un.conf && un.progs.length === 1 && un.progs[0].id === 'pX-e21' && !un.progs[0].days && idsEx(un.progs[0]) === 'xSp,xFa,xTr', js({ conf: un.conf, n: un.progs.length, id: un.progs[0] && un.progs[0].id, ex: un.progs[0] && idsEx(un.progs[0]), jours: !!(un.progs[0] && un.progs[0].days) }));
    const w11 = await charge(0, 0);
    t('E21-F11h ⭐ D-c — le jour du document d\'un seul jour garde le lien avec l\'ancien historique : ses charges non prescrites reprennent la séance du jour haut (Spoto Press 70 · 70 · 72,5 ; Face Pull 25 · 25 · 25) ; rien du jour bas',
      kgDe(w11, N_SPOTO) === '70,70,72.5' && kgDe(w11, N_FACE) === '25,25,25', js(LU(w11)));

    // F12 — `prescritLe` NE SE PERD PAS : modifier le programme à la main le garde, et il VOYAGE avec la sauvegarde cloud (R4 : un copieur qui ne le nomme pas le supprimerait)
    await raz([progX([XJ_HAUT(), XJ_BAS()])], histHaut());
    apres = await remplacer(Y_HB());
    const pl = apres[0].prescritLe;
    const ed = await pg.evaluate(() => { editProg(0); saveProgEdit(); return JSON.parse(JSON.stringify(S.programmes[0])); });
    t('E21-F12 ⭐ le programme modifié à la main (ouvert puis enregistré) GARDE son identité et la date de ses prescriptions (`prescritLe`)', ed.id === 'pX-e21' && ed.prescritLe === pl, js({ id: ed.id, prescritLe: ed.prescritLe, attendu: pl }));
    POSTS.length = 0;
    await pg.evaluate(() => { S.email = 'e21@example.test'; S.url = DEFAULT_URL; window._demoMode = false; try { _cloudSync(); } catch (e) {} });
    await pg.waitForTimeout(1200);
    const corps = POSTS.slice().reverse().find(c => c && c.action === 'saveProfile');
    t('E21-F13 ⭐ `prescritLe` VOYAGE avec la sauvegarde cloud (le serveur rend les programmes tels quels) : le corps envoyé le porte', typeof pl === 'number' && !!corps && Array.isArray(corps.programmes) && corps.programmes[0] && corps.programmes[0].prescritLe === pl, js(corps ? { n: (corps.programmes || []).length, p: corps.programmes && corps.programmes[0] && corps.programmes[0].prescritLe } : 'aucun saveProfile intercepté'));
  });

  // ═══ H. B3 — LA CHARGE « PAR HALTÈRE » À L'IMPORT (D-d · C12 · C13 · C13b · C13c ; D-166 maintenue : aucune conversion rétroactive, aucune multiplication en séance) ═══
  await section('H', async () => {
    const N2 = 'Développé Incliné Haltères', N2B = 'Écarté Haltères', N2C = 'Développé Haltères Assis', N1 = 'Rowing Haltère (Tirage Horizontal)', NB = 'Squat à la Barre', NINC = 'Zorglub Presse Quantique';
    const DX = (name, kgs, extra) => Object.assign({ name, sets: kgs.length, reps: 8, repsPerSet: kgs.map(() => 8), specialSets: [], kg: 0, kgPerSet: kgs, supersetGroup: '', setType: '', note: '' }, extra || {});
    const doc = exs => ({ name: 'Document haltères fictif', weeks: 0, startDate: '', days: [{ label: 'JOUR 1', exercises: exs }] });
    /** Le VRAI chemin de réception d'un document (celui d'`analyzeImportPhotos`, sans réseau) jusqu'à l'aperçu. */
    const recevoir = d => pg.evaluate(d => { impRecommencer(true); _impExtracted = d; _impLireCharges(); _mergeImportSeances(); _mergeImportBlocsEch(); _impConserverSpeciales(); _vmMatchExtracted(); _impCardioAConfirmer(); _impOuverts.clear(); document.getElementById('ov-import-prog').classList.add('open'); _renderImpConfirm(); impGoStep(4); }, d);
    const lire = () => pg.evaluate(() => ({
      ex: _impExtracted.days[0].exercises.map(e => ({ n: e.name, kg: e.kgPerSet.slice(), note: e.note })),
      txt: document.getElementById('imp-preview').innerText.replace(/\s+/g, ' '),
      doc: !!document.getElementById('imp-halt-doc'),
      docTxt: (document.getElementById('imp-halt-doc') || { innerText: '' }).innerText.replace(/\s+/g, ' '),
      lig: [...document.querySelectorAll('#imp-preview .imp-halt-lig')].map(x => x.innerText.replace(/\s+/g, ' ')),
      okLig: document.querySelectorAll('#imp-preview .imp-halt-lig .imp-b-ok').length,
      ment: [...document.querySelectorAll('#imp-preview .imp-halt-ment')].map(x => x.innerText.replace(/\s+/g, ' '))
    }));
    const kg = (r, nom) => { const e = r.ex.find(x => x.n === nom); return e ? e.kg.join(',') : '∅'; };

    // H01 — C13 : une mention écrite suit SA ligne : deux haltères connu → total ; un bras → tel quel ; inconnu → rien (le texte reste)
    await recevoir(doc([DX(N2, ['24 kg par haltère', '24 kg par haltère', '24 kg par haltère']), DX(N1, ['20 kg par haltère', '20 kg par haltère']), DX(NINC, ['24 kg par haltère', '24 kg par haltère'])]));
    let r = await lire();
    t('E21-H01 ⭐⭐ C13 — « 24 kg par haltère » sur un exercice à DEUX haltères du catalogue → le TOTAL (48), et l\'aperçu le dit : « 48 kg (écrit : 24 kg par haltère) » ; sur un exercice à UN bras (« Rowing Haltère ») → 20 tel quel (D-166)',
      kg(r, N2) === '48,48,48' && kg(r, N1) === '20,20' && r.ment.some(x => /48 kg \(écrit : 24 kg par haltère\)/.test(x)), js({ kg: r.ex.map(e => [e.n, e.kg.join(',')]), ment: r.ment }));
    const inconnu = r.ex.find(x => x.n === NINC);
    t('E21-H02 ⛔ C13c — sur un exercice INCONNU du catalogue : AUCUNE conversion (la charge reste non renseignée) et le texte écrit reste dans la note ; jamais un ×2 sur un exercice à un bras ni sur l\'inconnu',
      inconnu && inconnu.kg.every(x => x === null) && /24 kg par haltère/.test(inconnu.note) && !/48/.test(JSON.stringify(inconnu.kg)), js(inconnu));
    t('E21-H03 ⭐ une mention lue laisse sa trace dans la NOTE de l\'exercice (« Charge écrite : 24 kg par haltère (retenu : 48 kg au total, deux haltères) ») — le texte du document n\'est jamais perdu',
      /Charge écrite : 24 kg par haltère \(retenu : 48 kg au total, deux haltères\)/.test(r.ex.find(x => x.n === N2).note), js(r.ex.find(x => x.n === N2)));

    const noteUn = r.ex.find(x => x.n === N1).note;
    t('E21-H03b ⭐ relecture de N°3 — la note d\'un exercice classé « un bras » dit « (retenu : 20 kg, le poids d\'un haltère) », vraie aussi pour les entrées « jambe » d\'`EX_UNI` (montée sur box…) ; jamais « un seul bras »',
      /Charge écrite : 20 kg par haltère \(retenu : 20 kg, le poids d'un haltère\)/.test(noteUn) && !/un seul bras/.test(noteUn), js({ note: noteUn }));

    // H04 — C13b : un document MIXTE : A « 24 kg par haltère » → 48 ; B « 48 kg au total » → 48 ; C « 26 kg » (nombre seul) → un choix POUR CETTE LIGNE, sinon non renseignée ; une réponse globale n'écrase jamais A ni B
    await recevoir(doc([DX(N2, ['24 kg par haltère', '24 kg par haltère']), DX(N2B, ['48 kg au total', '48 kg au total']), DX(N2C, ['26 kg', '26 kg'])]));
    r = await lire();
    t('E21-H04 ⭐⭐ C13b — document MIXTE : A (« 24 kg par haltère ») → 48 ; B (« 48 kg au total ») → 48 ; C (« 26 kg », nombre seul, deux haltères) → NON RENSEIGNÉE (aucune hypothèse globale) avec une proposition POUR CETTE LIGNE ; aucune question « pour le document »',
      kg(r, N2) === '48,48' && kg(r, N2B) === '48,48' && kg(r, N2C) === ',' && r.doc === false && r.lig.length === 1 && /26 kg/.test(r.lig[0]) && /Par haltère \(52 au total\)/.test(r.lig[0]) && /Au total \(26\)/.test(r.lig[0]) && /Laisser vide/.test(r.lig[0]), js({ kg: r.ex.map(e => [e.n, e.kg.join(',')]), doc: r.doc, lig: r.lig }));
    t('E21-H05 ⛔ C13b — la ligne sans mention garde son texte en note (« Charge non précisée : 26 kg ») tant que la personne n\'a pas choisi',
      /Charge non précisée : 26 kg/.test(r.ex.find(x => x.n === N2C).note), js(r.ex.find(x => x.n === N2C)));
    await pg.evaluate(() => impHaltDoc('haltere'));    // une réponse GLOBALE sur un document mixte : refusée, ni A ni B ni C ne bougent
    r = await lire();
    t('E21-H06 ⭐⭐ C13b — une réponse globale n\'écrase JAMAIS les lignes qui portent leur mention : sur un document mixte elle est sans effet (A 48 · B 48 · C reste vide)', kg(r, N2) === '48,48' && kg(r, N2B) === '48,48' && kg(r, N2C) === ',', js(r.ex.map(e => [e.n, e.kg.join(',')])));
    await pg.evaluate(() => impHaltLigne(0, 2, 0, 'haltere'));
    r = await lire();
    const apres1 = kg(r, N2C);
    await pg.evaluate(() => impHaltLigne(0, 2, 0, 'total'));
    r = await lire();
    const apres2 = kg(r, N2C);
    await pg.evaluate(() => impHaltLigne(0, 2, 0, null));
    r = await lire();
    t('E21-H07 ⭐⭐ C13b — le choix POUR CETTE LIGNE : « par haltère » → 52 ; « au total » → 26 ; « annuler » → de nouveau non renseignée ; A et B n\'ont pas bougé (48 · 48)', apres1 === '52,52' && apres2 === '26,26' && kg(r, N2C) === ',' && kg(r, N2) === '48,48' && kg(r, N2B) === '48,48', js({ apres1, apres2, final: kg(r, N2C) }));

    // H08 — C13c : « 2 × 24 kg » reste NON LU ; trois réponses POUR CETTE LIGNE
    await recevoir(doc([DX(N2, ['2 x 24 kg', '2 x 24 kg', '2 x 24 kg'])]));
    r = await lire();
    t('E21-H08 ⭐⭐ C13c — « 2 × 24 kg » reste NON LU (jamais « 2 » ni « 24 » d\'office) ; l\'aperçu propose, POUR CETTE LIGNE : « Deux haltères de 24 (48 au total) » · « 24 kg sur 2 séries » · « Laisser vide »',
      kg(r, N2) === ',,' && r.lig.length === 1 && /Deux haltères de 24 \(48 au total\)/.test(r.lig[0]) && /24 kg sur 2 séries/.test(r.lig[0]) && /Laisser vide/.test(r.lig[0]) && r.okLig === 0, js({ kg: kg(r, N2), lig: r.lig, okLig: r.okLig }));
    await pg.evaluate(() => impHaltLigne(0, 0, 0, 'deux')); r = await lire(); const deux = kg(r, N2), noteDeux = r.ex[0].note;
    await pg.evaluate(() => impHaltLigne(0, 0, 0, 'serie')); r = await lire(); const serie = kg(r, N2);
    await pg.evaluate(() => impHaltLigne(0, 0, 0, 'vide')); r = await lire(); const vide = kg(r, N2), noteVide = r.ex[0].note;
    t('E21-H09 ⭐⭐ C13c — « deux haltères de 24 » → 48 ; « 24 kg sur 2 séries » → 24 ; « laisser vide » → non renseignée ; le texte écrit reste dans la note à chaque état (« Charge écrite : … (retenu : 48 kg …) » puis « Charge non lue : 2 x 24 kg »)',
      deux === '48,48,48' && serie === '24,24,24' && vide === ',,' && /Charge écrite : 2 x 24 kg \(retenu : 48 kg au total, deux haltères\)/.test(noteDeux) && /Charge non lue : 2 x 24 kg/.test(noteVide) && !/retenu/.test(noteVide), js({ deux, serie, vide, noteDeux, noteVide }));

    // H09b — la garde d'ambiguïté d'AVANT B3 reste ENTIÈRE pour tout ce que la mention ne reconnaît pas : « 3 * 10 kg » n'est ni « 3 kg » ni « 10 kg » (jamais deux haltères : aucune proposition), il reste NON LU et son texte reste en note
    await recevoir(doc([DX(N2, ['3 * 10 kg', '3 * 10 kg'])]));   // le signe « * » : seule la garde « n × m » le tient (la lettre « x » et le signe « × » sont aussi attrapés par la garde « deux nombres séparés par un mot »)
    r = await lire();
    t('E21-H09b ⛔ D-166 — « 3 * 10 kg » reste NON LU (jamais « 3 kg » ni « 10 kg » d\'office), sans proposition « deux haltères » (seul « 2 × … » en est une) ; le texte écrit reste dans la note', kg(r, N2) === ',' && r.lig.length === 0 && /Charge non lue : 3 \* 10 kg/.test(r.ex[0].note), js({ kg: kg(r, N2), lig: r.lig, note: r.ex[0].note }));

    /* H10 — ⚖️ DÉCISION DE MICHEL DU 05/12/2026 (relayée par N°3) : « Charges ambiguës à l'import : conserver le texte original, sans interpréter silencieusement une charge par haltère comme un total. »
       Le DOCUMENT SANS AUCUNE MENTION : une question pour le document, appliquée à ces seuls nombres. ⛔ SANS RÉPONSE : la charge reste NON RENSEIGNÉE (l'historique la remplira à la séance, D-b) et le texte écrit reste dans la note
       (visible à l'aperçu et dans l'éditeur) — ni « au total » ni « par haltère » par défaut, aucun bouton présélectionné. (Avant : sans réponse, « tel qu'écrit » = « au total » en silence — R30 : l'ancien oracle est RÉÉCRIT, avec cette raison.) */
    await recevoir(doc([DX(N2, [24, 24, 24]), DX(NB, [100, 100]), DX(N1, [20, 20])]));
    r = await lire();
    const prechoisi = await pg.evaluate(() => document.querySelectorAll('#imp-halt-doc .imp-b-ok').length);
    t('E21-H10 ⭐⭐ D-d — document SANS aucune mention : UNE question pour le document, qui ne nomme QUE l\'exercice à deux haltères (Développé Incliné Haltères — ni le squat à la barre, ni le rowing à un bras) ; AUCUN bouton présélectionné ; SANS RÉPONSE la charge reste NON RENSEIGNÉE (le squat 100 et le rowing 20 tels qu\'écrits)',
      r.doc && /Développé Incliné Haltères/.test(r.docTxt) && !/Squat/.test(r.docTxt) && !/Rowing/.test(r.docTxt) && prechoisi === 0 && kg(r, N2) === ',,' && kg(r, NB) === '100,100' && kg(r, N1) === '20,20', js({ doc: r.docTxt, prechoisi, kg: r.ex.map(e => [e.n, e.kg.join(',')]) }));
    t('E21-H10b ⛔ décision du 05/12 — SANS réponse, le texte original reste dans la NOTE de l\'exercice (« Charge non précisée : 24 kg (par haltère ou au total ?) ») : rien n\'est perdu, rien n\'est interprété',
      /Charge non précisée : 24 kg/.test(r.ex.find(x => x.n === N2).note) && r.ex.find(x => x.n === NB).note === '' && r.ex.find(x => x.n === N1).note === '', js(r.ex.map(e => [e.n, e.note])));
    await pg.evaluate(() => impHaltDoc('haltere')); r = await lire(); const h2 = [kg(r, N2), kg(r, NB), kg(r, N1)], ment2 = r.ment.slice(), note2 = r.ex.find(x => x.n === N2).note;
    await pg.evaluate(() => impHaltDoc('total')); r = await lire(); const h3 = [kg(r, N2), kg(r, NB), kg(r, N1)], ment3 = r.ment.slice();
    await pg.evaluate(() => impHaltDoc('haltere')); await pg.evaluate(() => impHaltDoc(null)); r = await lire(); const h4 = [kg(r, N2), kg(r, NB), kg(r, N1)], note4 = r.ex.find(x => x.n === N2).note;
    t('E21-H11 ⭐⭐ D-d — la réponse du document ne touche QUE les nombres seuls des exercices à deux haltères : « par haltère » → 48 (le squat à la barre 100 et le rowing à un bras 20 ne bougent pas) ; « au total » → 24 tel qu\'écrit ; « annuler » → de nouveau NON RENSEIGNÉE',
      egal(h2, ['48,48,48', '100,100', '20,20']) && egal(h3, ['24,24,24', '100,100', '20,20']) && egal(h4, [',,', '100,100', '20,20']), js({ h2, h3, h4 }));
    t('E21-H11b ⭐⭐ décision du 05/12 — la conversion SE VOIT : après « par haltère », l\'aperçu dit « 48 kg (écrit : 24 kg) » et la note garde le texte (« Charge écrite : 24 kg (retenu : 48 kg au total, deux haltères) ») ; après « au total » ou « annuler », aucune ligne de conversion',
      ment2.some(x => /48 kg \(écrit : 24 kg\)/.test(x)) && /Charge écrite : 24 kg \(retenu : 48 kg au total, deux haltères\)/.test(note2) && ment3.length === 0 && /Charge non précisée : 24 kg/.test(note4), js({ ment2, note2, ment3, note4 }));

    // H12 — l'ENREGISTREMENT lit la même chose que l'aperçu (R2) ; aucune trace transitoire dans le programme ; D-166 : aucune multiplication au chargement (48 → 48, 20 → 20)
    await pg.evaluate(() => impHaltDoc('haltere'));
    const sauve = await pg.evaluate(() => { H.raz([], []); (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return JSON.parse(JSON.stringify(S.programmes)); });
    const pr = sauve[sauve.length - 1];
    t('E21-H12 ⭐⭐ D-d — après « par haltère » l\'enregistrement écrit 48 pour le développé incliné (100 et 20 intacts) ; AUCUNE trace transitoire (`_kgLig`, `_kgMixte`, `_kgHalt`) dans le programme enregistré',
      pr.days[0].exs[0].sets.every(s => s.kg === 48) && pr.days[0].exs[1].sets.every(s => s.kg === 100) && pr.days[0].exs[2].sets.every(s => s.kg === 20) && !/_kgLig|_kgMixte|_kgHalt/.test(JSON.stringify(sauve)), js(pr.days[0].exs.map(e => [e.name, e.sets.map(s => s.kg).join(',')])));
    const w2 = await charge(0, 0);
    t('E21-H13 ⛔ C12 (D-166) — au CHARGEMENT en séance, aucune multiplication : 48 reste 48 (deux haltères), 20 reste 20 (un bras) ; rien n\'est converti rétroactivement',
      kgDe(w2, N2) === '48,48,48' && kgDe(w2, N1) === '20,20', js(LU(w2)));
    // H14 — ⚖️ décision du 05/12 : SANS réponse, l'enregistrement ne fabrique AUCUNE charge (ni « 24 au total » ni « 48 par haltère »), garde le texte dans la note, et ne BLOQUE pas (la question informe sans bloquer)
    await recevoir(doc([DX(N2, [24, 24, 24])]));
    const sauve0 = await pg.evaluate(() => { H.raz([], []); (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return JSON.parse(JSON.stringify(S.programmes)); });
    t('E21-H14 ⛔ D-d — SANS réponse à la question, l\'enregistrement n\'écrit AUCUNE charge (non renseignée : `null`, jamais 24 ni 48), garde le texte écrit dans la note (« Charge non précisée : 24 kg … ») et ne bloque pas',
      sauve0.length === 1 && sauve0[0].days[0].exs[0].sets.every(s => s.kg === null) && /Charge non précisée : 24 kg/.test(sauve0[0].days[0].exs[0].note || ''), js({ kg: sauve0[0].days[0].exs[0].sets.map(s => s.kg), note: sauve0[0].days[0].exs[0].note }));
    await recevoir(doc([DX(N2, [24, 24, 24])]));
    await pg.evaluate(() => impHaltDoc('total'));
    const sauveT = await pg.evaluate(() => { H.raz([], []); (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return JSON.parse(JSON.stringify(S.programmes)); });
    t('E21-H14b ⭐ D-d — « au total » (réponse de la personne) : l\'enregistrement écrit 24 tel qu\'écrit, sans trace transitoire ; l\'inverse de « par haltère » (H12 : 48)', sauveT[0].days[0].exs[0].sets.every(s => s.kg === 24) && !/_kgLig|_kgMixte|_kgHalt/.test(JSON.stringify(sauveT)), js(sauveT[0].days[0].exs[0].sets.map(s => s.kg)));

    // H16 — un exercice NON classé (ni deux haltères du catalogue, ni un bras) : le nombre seul reste tel qu'écrit, SANS question (décision du 05/12, point 4 : la classification des curls est à consigner pour le chantier Bibliothèque, pas à corriger ici)
    await recevoir(doc([DX(NINC, [24, 24]), DX(NB, [100, 100])]));
    r = await lire();
    t('E21-H16 ⭐ un nombre seul sur un exercice NON classé (« Zorglub Presse Quantique ») et sur une barre : tel qu\'écrit (24 · 100), AUCUNE question pour le document, aucune note ajoutée',
      kg(r, NINC) === '24,24' && kg(r, NB) === '100,100' && r.doc === false && r.lig.length === 0 && r.ex.every(e => e.note === ''), js({ kg: r.ex.map(e => [e.n, e.kg.join(','), e.note]), doc: r.doc }));

    // H15 — les lignes regroupées (échauffement + travail) gardent leur proposition À LEUR série
    await recevoir(doc([DX(N2 + ' - échauffement', [10, 10]), DX(N2, ['2 x 24 kg', '2 x 24 kg', '2 x 24 kg'])]));
    r = await lire();
    const unique = r.ex.length === 1;
    await pg.evaluate(() => impHaltLigne(0, 0, 0, 'deux')); r = await lire();
    t('E21-H15 ⭐ le regroupement échauffement + travail d\'un MÊME exercice garde la proposition à SES séries : la réponse « deux haltères » n\'écrit que les 3 séries de travail (10 · 10 · 48 · 48 · 48), jamais l\'échauffement',
      unique && r.ex[0].kg.join(',') === '10,10,48,48,48', js({ unique, kg: r.ex.map(e => [e.n, e.kg.join(',')]) }));
  });

  // ═══ I. LE FORMAT DES PRESCRIPTIONS DE MILO, CÔTÉ APP (v3 §2.2 · C2b · C8 · C8b) — « ne rien donner » ≠ « écrire un zéro, une barre à vide, le poids du corps » ═══
  await section('I', async () => {
    const NM = 'Développé Couché';
    /* La dernière fois : une séance LIBRE d'il y a 5 jours, Développé Couché 80 kg (et deux échauffements 30 · 50). */
    const hist = () => [ANC(5, 'Séance libre', [[NM, [[30, 8, 'É'], [50, 5, 'É'], [80, 8], [80, 8], [80, 8]]]])];
    const milo = (sets, extra) => Object.assign({ label: 'Séance fictive de Milo', exs: [{ name: NM, sets }] }, extra || {});
    const lance = async (sess) => { await raz([], hist()); return pg.evaluate(s => { _pendingMiloSessions = [_normalizeMiloSession(s)]; S.wkt = null; _startSessionFromMilo(0); return JSON.parse(JSON.stringify(S.wkt.exs[0].sets.map(x => ({ kg: x.kg, type: x.type, vide: x.vide || false, pdc: x.pdc === undefined ? null : x.pdc })))); }, sess); };
    const kgs = r => r.map(x => x.kg === null ? 'null' : String(x.kg)).join(',');
    let r = await lance(milo([{ kg: 60, reps: 6 }, { kg: 60, reps: 6 }, { kg: 60, reps: 6 }]));
    t('E21-I01 ⭐⭐ C2b — Milo écrit 60 kg : 60, jamais le 80 de la dernière fois (une prescription de Milo ne se remplace jamais)', kgs(r) === '60,60,60', js(r));
    r = await lance(milo([{ kg: 0, reps: 6 }, { kg: 0, reps: 6 }, { kg: 0, reps: 6 }]));
    t('E21-I02 ⭐⭐ C2b — ANCIEN format (aucun marqueur) : un 0 reste « Milo n\'a rien précisé » → la dernière fois par rôle (échauffements 30 · 50 de l\'historique : la 1ʳᵉ série de Milo est ici de travail, rang exact 80) — jamais un zéro inventé', kgs(r) === '80,80,80', js(r));
    r = await lance(milo([{ kg: 0, reps: 6 }, { kg: null, reps: 6 }, { kg: 0, reps: 6 }], { fmt: 2 }));
    t('E21-I03 ⭐⭐ C2b — NOUVEAU format (`fmt:2`) : « kg:0 » est un zéro ÉCRIT (gardé : 0 · 0), « kg:null » est NON DONNÉE (→ la dernière fois : 80)', kgs(r) === '0,80,0', js(r));
    r = await lance(milo([{ kg: 0, vide: true, reps: 6 }, { kg: 0, pdc: 10, reps: 6 }, { kg: 0, reps: 6 }]));
    t('E21-I04 ⭐⭐ C2b — « à vide » et « poids du corps » écrits par Milo sont gardés SANS marqueur (l\'ancien format ne les produit jamais) : 1ʳᵉ série barre à vide, 2ᵉ PDC+10, jamais le 80 ; la 3ᵉ (un 0 nu, ancien format) reprend la dernière fois',
      r[0].kg === 0 && r[0].vide === true && r[1].kg === 0 && r[1].pdc === 10 && r[1].vide === false && String(r[2].kg) === '80', js(r));
    r = await lance(milo([{ kg: 40, reps: 8, type: 'É' }, { kg: 60, reps: 5, type: 'É' }, { kg: 100, reps: 5 }, { kg: 100, reps: 5 }]));
    t('E21-I05 ⭐⭐ C8b — les paliers d\'échauffement ÉCRITS par Milo (40 · 60) ne sont ni retirés ni recalés par l\'historique (30 · 50) ; ses séries de travail (100) non plus ; le nombre de séries ne diminue pas',
      r.length === 4 && kgs(r) === '40,60,100,100' && r[0].type === 'É' && r[1].type === 'É', js(r));
    /* Aucune trace du marqueur `ecrit` dans la séance enregistrée : il vit dans la séance de Milo en attente, jamais dans l'historique. */
    const trace = await pg.evaluate(() => JSON.stringify(S.wkt).includes('"ecrit"'));
    t('E21-I06 ⛔ le marqueur interne `ecrit` n\'arrive jamais dans la séance chargée ni, donc, dans l\'historique', trace === false, '');
  });

  // ═══ J. LA LISIBILITÉ DE LA PROVENANCE ET LES ANNONCES (ft-v1277 — GO de Michel du 06/12 : « les deux corrections de lisibilité de la provenance » · règle d'or #11, points 2 à 5) ═══
  /* Ce que ces témoins CONDUISENT : la vraie app, une séance chargée où la ligne « Charges : … » est DESSINÉE, en sombre puis en clair, puis en mode basse vision ; les vraies listes d'annonce (`NEW_FEATURES`, `_HELP_DATA`, `_DRAWER_CONTENT`, `APP_GUIDE_SLIDES`).
     Ce qu'ils OBSERVENT : le contraste CALCULÉ (formule WCAG) du texte sur le fond réel, composé couche par couche ; la taille de police calculée ; la PRÉSENCE du message dans les quatre endroits de la règle #11 ; l'ABSENCE d'une phrase devenue fausse.
     Ce qu'ils NE COUVRENT PAS : l'écran réel d'un iPhone (rendu, ombre, luminosité), le fond en dégradé de l'en-tête de carte en mode clair (non lu : le dégradé est une image, pas une couleur), la qualité rédactionnelle (le goût reste à Michel). */
  await section('J', async () => {
    const hist = [ANC(13, 'HAUT DU CORPS', [[N_SPOTO, [[60, 8], [62.5, 8], [62.5, 7]]], [N_FACE, [[20, 12], [20, 12], [22.5, 11]]]])];
    await raz([PROG('@@40', [JOUR_HAUT(), JOUR_BAS()])], hist);
    await charge(0, 0);
    await pg.evaluate(() => { _expandedEx = 0; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); });
    /* ① — remarque 1 de N°3 : à 11 px, graisse 400, `--t3` et `opacity:.85`, la ligne n'atteignait que ≈ 2,9:1 (sombre) et ≈ 2,6:1 (clair). Le contraste se CALCULE sur le fond réel (couches composées de la racine à l'élément, opacité comprise), jamais « à l'œil ». */
    const contraste = (clair) => pg.evaluate((clair) => {
      const root = document.getElementById('root'); root.classList.toggle('light-mode', !!clair);
      const el = document.querySelector('#ex-block-0 .ex-prov');
      if (!el) { root.classList.remove('light-mode'); return { ok: false, ratio: 0, op: 0 }; }
      const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c); const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const chaine = []; for (let n = el; n; n = n.parentElement) chaine.push(n);
      let fond = { r: 255, g: 255, b: 255 }, op = 1;
      for (const n of chaine.reverse()) { const cs = getComputedStyle(n), c = parse(cs.backgroundColor); if (c.a > 0) fond = { r: c.r * c.a + fond.r * (1 - c.a), g: c.g * c.a + fond.g * (1 - c.a), b: c.b * c.a + fond.b * (1 - c.a) }; op *= parseFloat(cs.opacity); }
      const f = parse(getComputedStyle(el).color), a = f.a * op;
      const texte = { r: f.r * a + fond.r * (1 - a), g: f.g * a + fond.g * (1 - a), b: f.b * a + fond.b * (1 - a) };
      const lum = c => { const k = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * k(c.r) + 0.7152 * k(c.g) + 0.0722 * k(c.b); };
      const l1 = lum(texte), l2 = lum(fond), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      root.classList.remove('light-mode');
      return { ok: true, ratio: Math.round(ratio * 100) / 100, op: Math.round(op * 100) / 100 };
    }, clair);
    const cs = await contraste(false), cc = await contraste(true);
    t('E21-J01 ⭐⭐ lisibilité (remarque 1 de N°3) — le texte de la ligne « Charges : … » a un contraste CALCULÉ d\'au moins 4,5:1 (norme WCAG AA du petit texte) sur le fond réel de la carte, en mode SOMBRE comme en mode CLAIR, sans aucune opacité qui l\'affaiblisse',
      cs.ok && cc.ok && cs.ratio >= 4.5 && cc.ratio >= 4.5 && cs.op === 1 && cc.op === 1, 'sombre ' + js(cs) + ' · clair ' + js(cc));
    /* ② — remarque 2 de N°3 : en mode basse vision `.ex-meta` passait à 15 px et `.ex-prov` restait à 11 px ; la ligne doit suivre la carte (et rester PLUS DISCRÈTE que la ligne d'exercice en mode normal). */
    const tailles = await pg.evaluate(() => {
      const px = s => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; };
      const root = document.getElementById('root'), norm = { prov: px('#ex-block-0 .ex-prov'), meta: px('#ex-block-0 .ex-meta') };
      root.classList.add('a11y-lv'); const lv = { prov: px('#ex-block-0 .ex-prov'), meta: px('#ex-block-0 .ex-meta') }; root.classList.remove('a11y-lv');
      return { norm, lv };
    });
    t('E21-J02 ⭐⭐ lisibilité (remarque 2 de N°3) — en mode BASSE VISION la ligne de provenance grossit avec la carte (au moins la taille de la ligne d\'exercice, 15 px) ; en mode normal elle reste lisible (≥ 12 px) et plus DISCRÈTE que cette ligne',
      tailles.norm.prov >= 12 && tailles.norm.meta > 0 && tailles.norm.prov < tailles.norm.meta && tailles.lv.meta >= 15 && tailles.lv.prov >= tailles.lv.meta, js(tailles));
    /* ③ — règle d'or #11, points 2 à 5 : le même message dans les QUATRE endroits (point rouge · aide « ? » · aide détaillée · diapo du Guide), et PAS de pop-up (décision argumentée dans `constants.js`). */
    const ann = await pg.evaluate(() => {
      const nf = (typeof NEW_FEATURES !== 'undefined' ? NEW_FEATURES : []).find(x => x.id === 'seance-reprise-charges');
      const tips = ((typeof _HELP_DATA !== 'undefined' && _HELP_DATA.log) ? _HELP_DATA.log.tips : []).map(x => x.t);
      const gui = (typeof APP_GUIDE_SLIDES !== 'undefined' ? APP_GUIDE_SLIDES : []).map(x => x.t + ' ' + x.cap);
      const aide = JSON.stringify(typeof _DRAWER_CONTENT !== 'undefined' ? _DRAWER_CONTENT.help : {});
      return { nf: nf ? { screen: nf.screen, spot: nf.spot || null, desc: nf.desc } : null, tips, gui, aide };
    });
    const txt = h => String(h || '').replace(/<[^>]+>/g, '');
    t('E21-J03 ⭐ règle d\'or #11, point 2 — le point rouge « nouveauté » existe sur l\'écran Séance, SANS ancrage, et dit la reprise des charges, la ligne « Charges : … », « Remplacer » et « par haltère »',
      !!ann.nf && ann.nf.screen === 'log' && ann.nf.spot === null && /Charges : /.test(txt(ann.nf.desc)) && /Remplacer/.test(txt(ann.nf.desc)) && /par haltère/.test(txt(ann.nf.desc)), js(ann.nf));
    t('E21-J04 ⭐ règle d\'or #11, point 3 — l\'aide « ? » de Séance dit la reprise des charges, la ligne « Charges : … » et « Remplacer »',
      ann.tips.some(x => /Charges : /.test(txt(x)) && /Remplacer/.test(txt(x)) && /par haltère/.test(txt(x))), js(ann.tips.map(x => txt(x).slice(0, 50))));
    t('E21-J05 ⭐ règle d\'or #11, point 4 — l\'aide DÉTAILLÉE explique ce qui se remplit, d\'où ça vient, ce que garde « Remplacer » et l\'import « par haltère »',
      /Ce qui reste vide se remplit/.test(ann.aide) && /garde le lien avec ton historique/.test(ann.aide) && /par haltère/.test(ann.aide) && /sans réponse/.test(ann.aide), '');
    t('E21-J06 ⭐ règle d\'or #11, point 5 — le Guide de l\'application a SA diapo (texte seul, aucune capture : elle montrerait les charges de quelqu\'un d\'autre)',
      ann.gui.some(x => /charges/i.test(x.slice(0, 60)) && /Charges : /.test(txt(x)) && /par haltère/.test(txt(x))), js(ann.gui.map(x => x.slice(0, 40))));
    /* ④ — R23 : ce qui était VRAI avant E21 est FAUX après. Aucune annonce, aucune aide ni aucune diapo n'affirme plus qu'une séance ne reprend « jamais » une séance plus ancienne / d'un autre programme / libre, ni que « Précédent ne copie rien ». */
    const fausses = await pg.evaluate(() => {
      /* Les deux dernières formes (« passent toujours avant », « n'est jamais remplacé ») sont celles que N°3 a trouvées FAUSSES dans la 1ʳᵉ rédaction : l'étape 1 de la reprise fait gagner la dernière séance du jour sur une valeur écrite dès qu'elle est plus récente (D-163 : une adaptation se reprend). */
      const FAUX = /rien n.est copi[ée] d.un autre programme|jamais (celles?|une séance) d.un autre programme|jamais une séance plus ancienne|seulement ta dernière séance libre|ne prend jamais une séance libre|et ne copie rien|passent toujours avant|n.est jamais remplacé/i;
      const tout = [];
      (typeof NEW_FEATURES !== 'undefined' ? NEW_FEATURES : []).forEach(x => tout.push(['point rouge ' + x.id, x.desc]));
      if (typeof _HELP_DATA !== 'undefined') Object.keys(_HELP_DATA).forEach(k => (_HELP_DATA[k].tips || []).forEach((x, i) => tout.push(['aide ? ' + k + '#' + i, x.t])));
      (typeof APP_GUIDE_SLIDES !== 'undefined' ? APP_GUIDE_SLIDES : []).forEach((x, i) => tout.push(['diapo #' + i, x.t + ' ' + x.cap]));
      tout.push(['aide détaillée', JSON.stringify(typeof _DRAWER_CONTENT !== 'undefined' ? _DRAWER_CONTENT.help : {})]);
      return tout.filter(([, h]) => FAUX.test(String(h || '').replace(/<[^>]+>/g, ''))).map(([n]) => n);
    });
    t('E21-J07 ⛔ R23 — aucune annonce, aucune aide « ? », aucune aide détaillée ni aucune diapo n\'affirme encore une règle que E21 REMPLACE ou qui n\'a jamais été vraie (« jamais une séance plus ancienne », « rien n\'est copié d\'un autre programme », « seulement ta dernière séance libre », « ce que le programme écrit passe toujours avant »…)',
      fausses.length === 0, js(fausses));
    /* ⑤ — « 24 kg par haltère » devient un TOTAL seulement sur un exercice à DEUX haltères ; sur un exercice à un bras (« Curl Haltères » est classé un bras, décision 4 de Michel) « 16 kg par haltère » reste 16. Une annonce qui le dit sans cette réserve ferait signaler un faux bug (relecture de N°3). */
    const tipCh = ann.tips.find(x => /Charges : /.test(txt(x))), guiCh = ann.gui.find(x => /charges/i.test(x.slice(0, 60)));
    t('E21-J08 ⭐ R23 — « par haltère » n\'est annoncé comme un TOTAL que « sur un exercice à deux haltères » : le point rouge, l\'aide « ? », l\'aide détaillée et la diapo du Guide le disent tous les quatre',
      !!ann.nf && /deux haltères/.test(txt(ann.nf.desc)) && !!tipCh && /deux haltères/.test(txt(tipCh)) && /sur un exercice à deux haltères/.test(ann.aide) && !!guiCh && /deux haltères/.test(txt(guiCh)),
      js({ rouge: !!ann.nf && /deux haltères/.test(txt(ann.nf.desc)), aideQ: !!tipCh && /deux haltères/.test(txt(tipCh)), detaillee: /sur un exercice à deux haltères/.test(ann.aide), guide: !!guiCh && /deux haltères/.test(txt(guiCh)) }));
  });

  // ═══ G. GARDE DE BANC (C15) — l'historique « ancien » est à la forme RÉELLE de ft-v1267 : jamais de `progId` (dérive de SCHIS-I09) ═══
  await section('G', async () => {
    const ancien = ANC(13, 'HAUT DU CORPS', [[N_SPOTO, [[60, 8]]]]);
    t('E21-G01 ⛔ C15 — une séance « ancienne » du banc ne porte NI `progId` NI `progDayId` (sinon le banc teste un historique que ft-v1267 n\'a jamais produit et rassure à tort)', !('progId' in ancien) && !('progDayId' in ancien), js(Object.keys(ancien)));
  });
};
