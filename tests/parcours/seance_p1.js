/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🔁 P1 — LES ZÉROS HÉRITÉS (« 0 = charge non renseignée », l'import d'AVANT D-164) SE LISENT « INCONNUS » À LA REPRISE — blocs B-P1Z-*
   Claude N°2 (Séance), 21/12/2026 — GO de Michel (« candidat minimal P1 + D3 + A09 », amendement D-164 validé dans le périmètre strict de P1 : UNIQUEMENT à la lecture, pour le préremplissage) ; cadrage v2 contre-lu par Claude N°3.
   LE DÉFAUT (mesuré sur l'export réel de Michel, 21/12) : un programme importé AVANT la publication de D-164 (ft-v1268, 24/11/2026 11:18:40 UTC, run Pages n°1370) écrivait 0 pour « charge non renseignée ». Après D-164 un 0 est une valeur
   ÉCRITE : `_completerVides` (étape 2) ne complète que les champs « vides » ; la charge d'une machine restait donc à [0,0,0] malgré un historique complet (séance du 24/11, avant l'arrivée des identifiants).
   L'AMENDEMENT (lecture seule, étape 2 SEULEMENT) : une série est lue « charge inconnue » quand TOUT est réuni — programme à identifiant HORODATÉ (`_creationProg`) STRICTEMENT antérieur à `D164_PUBLIE_LE`, sans `prescritLe` ;
   kg === 0 sans `vide`, sans `pdc`, sans retouche `ed.kg` ; exercice ni `corps` ni `cardio`, et aucune de ses séries ne porte `pdc` ; la charge reprise est > 0 SANS `pdc` (une source à 0 est REFUSÉE).
   ⛔ Rien n'est écrit (programme ET séances identiques), `_kgConnu` est intact (Milo, tonnage, records lisent encore ce 0 comme 0 : asymétrie assumée), l'étape 1 est intacte (une charge écrite > 0, une retouche, la dernière séance du jour passent d'abord).
   ⛔ Un témoin protège un INVARIANT, pas une implémentation : tout se lit par ce que l'app ÉCRIT dans la séance chargée (`S.wkt`) et par ce qu'elle MONTRE (la ligne « Charges : … »). Données 100 % INVENTÉES, jamais celles de l'export réel ; dates RELATIVES ; 0 appel réel.
   Banc : tools/banc_seance_p1.js · contrôle négatif : tools/mut_seance_p1.py
   Préfixes : P1Z-A (la règle et ses bornes) · P1Z-B (les protections : vrais zéros, poids du corps, retouches, sources refusées) · P1Z-C (ce qui ne bouge pas) · P1Z-D (lecture seule, idempotence, chaîne de séances) · P1Z-E (la constante)
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const js = x => String(JSON.stringify(x)).slice(0, 700);

const CUT = 1795519120000;                       // D164_PUBLIE_LE : 24/11/2026 11:18:40 UTC
const ID_AVANT = 'p1794735216238';               // créé le 15/11/2026 : AVANT D-164
const ID_APRES = 'p1795600000000';               // créé après la mise en ligne de D-164

const SE = (kg, reps, type, extra) => Object.assign({ kg, reps, type: type || 'N', rest: 0 }, extra || {});
const EXO = (name, sets, extra) => Object.assign({ name, note: '', sets }, extra || {});
const N_PEC = 'Pec Deck', N_OIS = 'Machine Oiseau', N_MAR = 'Marteau', N_POM = 'Pompes', N_PERSO = 'Exercice perso fictif', N_PRESSE = 'Presse à Cuisses 45°', N_LEG = 'Leg Curl Assis Machine';
const Z3 = r => [SE(0, r), SE(0, r), SE(0, r)];
/* Le jour de machines d'un programme ANCIEN : tout à 0 (l'import d'avant D-164). */
const JOUR_MACH = () => ({ label: 'HAUT MACHINES', exs: [EXO(N_PEC, Z3(10)), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] });
/** Une séance ENREGISTRÉE d'avant le 24/11 (aucun `progId`, aucun `progDayId`) ; `exs` = [[nom, [[kg, reps, type?, extra?], …]], …]. */
const ANC = (jours, libelle, exs) => ({ id: 1700000000000 + jours, ts: 1700000000000 + jours, date: '@' + jours, progLabel: libelle,
  exs: exs.map(([n, ss]) => ({ name: n, sets: ss.map(([kg, reps, type, extra]) => Object.assign({ kg, reps, type: type || 'N', done: true }, extra || {})) })), volume: 1, synced: true, uniConv: 1 });
const HIST_MACH = () => [
  ANC(13, 'HAUT MACHINES', [[N_PEC, [[68, 10], [75, 10], [77.5, 8]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]]),
  ANC(20, 'HAUT MACHINES', [[N_PEC, [[60, 10], [66, 10], [70, 8]]], [N_OIS, [[50, 12], [55, 12], [58, 10]]], [N_MAR, [[30, 10], [30, 10], [30, 10]]]])];
const kgJ = (w, nom) => { const e = w.exs.find(x => x.name === nom); return e ? JSON.stringify(e.sets.map(s => s.kg)) : '∅'; };
const kgDe = (w, nom) => { const e = w.exs.find(x => x.name === nom); return e ? e.sets.map(s => s.kg).join(',') : '∅'; };
const LU = w => w.exs.map(e => ({ n: e.name, kg: e.sets.map(s => s.kg) }));

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-P1Z. LES ZÉROS HÉRITÉS SE LISENT « INCONNUS » À LA REPRISE — P1 (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.abort());
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(8000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_p1z'))return; sessionStorage.setItem('_p1z','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { console.log('\n─── B-P1Z-' + nom + ' ───'); try { await fn(); } catch (e) { t('P1Z-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };

  await pg.evaluate(() => {
    const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.H = {
      iso,
      /** Repart d'un compte vierge ; dates `'@n'` = il y a n jours ; les identifiants de programme sont donnés tels quels (absolus : ils se comparent à une date FIXE). */
      raz(progs, hist) {
        document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
        S.customExercises = []; S.sessions = (hist || []).map(s => Object.assign({}, s, { date: iso(+String(s.date).slice(1)), ts: Date.now() - (+String(s.date).slice(1)) * 864e5, id: Date.now() - (+String(s.date).slice(1)) * 864e5 }));
        S.programmes = (progs || []).map(p => { const q = Object.assign({}, p); if (q.id === null) delete q.id; return q; });
        S.wkt = null; S.prs = {}; S.exRestPref = {}; S.defRest = 130;
        const tj = today(), pm = new Date(Date.UTC(+tj.slice(0, 4), +tj.slice(5, 7) - 2, 15));
        S.lastWeekSummary = tj; S.lastMonthSummary = pm.getUTCFullYear() + '-' + String(pm.getUTCMonth() + 1).padStart(2, '0');
        persist();
      },
      /** Charge le jour `j` du programme `i` ; rend la séance ET la ligne « Charges : … » de chaque exercice (texte sans balises). */
      charge(i, j) { S.wkt = null; _loadProgDayVraiment(i, j || 0); const w = JSON.parse(JSON.stringify(S.wkt));
        const lignes = {}; S.wkt.exs.forEach(e => { lignes[e.name] = String(_provLigne(e) || '').replace(/<[^>]+>/g, ''); }); return { w, lignes }; },
      etat() { return JSON.stringify({ p: S.programmes, s: S.sessions }, (k, v) => (k === 'exId' || k === 'sid' || (k === 'id' && /^[jp][0-9a-z]{12}$/.test(String(v)))) ? undefined : v); }
    };
  });
  const raz = (progs, hist) => pg.evaluate(([p, h]) => { H.raz(p, h); }, [progs || [], hist || []]);
  const charge = async (i, j) => (await pg.evaluate(([i, j]) => H.charge(i, j), [i, j || 0])).w;
  const chargeL = (i, j) => pg.evaluate(([i, j]) => H.charge(i, j), [i, j || 0]);
  const PROG = (id, jours, extra) => Object.assign({ id, name: 'Programme fictif', weeks: 0, startDate: '', days: jours }, extra || {});

  // ═══ A. LA RÈGLE ET SES BORNES ═══
  await section('A', async () => {
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], HIST_MACH());
    const { w, lignes } = await chargeL(0, 0);
    t('P1Z-A01 ⭐⭐ un programme ANCIEN (identifiant daté du 15/11, avant D-164) dont les charges de machines valent 0 sans marqueur : l\'historique d\'une séance d\'AVANT l\'arrivée des identifiants (libellé unique, ≥ 2 exercices en commun) REPREND LA MAIN — Pec Deck 68 · 75 · 77,5 ; Machine Oiseau 54 · 61 · 63,5 ; Marteau 36 ×3 (la plus récente des deux séances)',
      kgJ(w, N_PEC) === '[68,75,77.5]' && kgJ(w, N_OIS) === '[54,61,63.5]' && kgJ(w, N_MAR) === '[36,36,36]', js(LU(w)));
    t('P1Z-A01b … et la ligne discrète dit d\'où vient la charge (« séance du …, avant la mise à jour »), jamais « prescrites »',
      /avant la mise à jour/.test(lignes[N_PEC]) && !/prescrit/.test(lignes[N_PEC]) && !/prescrit/.test(lignes[N_OIS]), js(lignes));

    await raz([PROG(ID_APRES, [JOUR_MACH()])], HIST_MACH());
    const j = await charge(0, 0);
    t('P1Z-A02 ⭐⭐ LE JUMEAU : MÊMES données, programme créé APRÈS la mise en ligne de D-164 — le 0 est une valeur ÉCRITE (D-164 intact) : toutes les charges restent à 0',
      kgDe(j, N_PEC) === '0,0,0' && kgDe(j, N_OIS) === '0,0,0' && kgDe(j, N_MAR) === '0,0,0', js(LU(j)));

    await raz([PROG(ID_AVANT, [JOUR_MACH()], { prescritLe: Date.now() - 864e5 })], HIST_MACH());
    const d = await charge(0, 0);
    t('P1Z-A03 ⭐ un programme à identifiant ANCIEN mais REMPLACÉ / réimporté depuis (il porte `prescritLe`) : son document a été écrit après D-164 — les 0 restent des 0',
      kgDe(d, N_PEC) === '0,0,0', js(LU(d)));

    for (const [nom, id] of [['un identifiant posé au premier chargement (base 36, sans date)', 'pk3j9x2a1b'], ['un identifiant HORS PLAGE de dates', 'p123456789012'], ['AUCUN identifiant', null]]) {
      await raz([PROG(id, [JOUR_MACH()])], HIST_MACH());
      const x = await charge(0, 0);
      t('P1Z-A04 ⭐ ' + nom + ' : la date de création est INCONNUE → abstention, les 0 restent des 0', kgDe(x, N_PEC) === '0,0,0' && kgDe(x, N_OIS) === '0,0,0', js(LU(x)));
    }
    /* la frontière : STRICTEMENT avant l'instant */
    const res = [];
    for (const ms of [CUT - 1, CUT, CUT + 1]) { await raz([PROG('p' + ms, [JOUR_MACH()])], HIST_MACH()); res.push(kgDe(await charge(0, 0), N_PEC)); }
    t('P1Z-A05 ⭐⭐ la frontière est STRICTE : id = instant − 1 ms → lu inconnu (68,75,77.5) ; id = instant → reste 0 ; id = instant + 1 ms → reste 0',
      res[0] === '68,75,77.5' && res[1] === '0,0,0' && res[2] === '0,0,0', js(res));
  });

  // ═══ B. LES PROTECTIONS ═══
  await section('B', async () => {
    /* B01 « à vide » : une série écrite « barre à vide » (kg 0 + vide) n'est JAMAIS une charge inconnue */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PEC, [SE(0, 10, 'N', { vide: true }), SE(0, 10, 'N', { vide: true }), SE(0, 10, 'N', { vide: true })]), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    let w = await charge(0, 0);
    t('P1Z-B01 ⭐ « à vide » (kg 0 + `vide`) reste « à vide » : jamais remplacé par une charge ; la voisine, elle, est lue inconnue et remplie',
      kgDe(w, N_PEC) === '0,0,0' && w.exs[0].sets.every(s => s.vide === true) && kgDe(w, N_OIS) === '54,61,63.5', js(LU(w)));
    /* B02 PDC prescrit */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PEC, [SE(0, 10, 'N', { pdc: -20 }), SE(0, 10, 'N', { pdc: -20 }), SE(0, 10, 'N', { pdc: -20 })]), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    w = await charge(0, 0);
    t('P1Z-B02 ⭐ un PDC / lest / assistance PRESCRIT (`pdc`) est repris tel quel : la charge en kilos reste 0 et le `pdc` demeure (jamais écrasé par l\'historique)',
      kgDe(w, N_PEC) === '0,0,0' && w.exs[0].sets.every(s => s.pdc === -20), js(LU(w)));
    /* B03 poids du corps : classé `corps` par le nom */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_POM, Z3(10)), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], [ANC(13, 'HAUT MACHINES', [[N_POM, [[20, 10], [20, 10], [20, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]])]);
    w = await charge(0, 0);
    t('P1Z-B03 ⭐ un exercice classé « poids du corps » (Pompes) à 0 : JAMAIS une charge reprise, même si une séance a noté 20 (abstention de sûreté — un nom exotique classé `corps` par erreur est aussi protégé) ; les machines voisines sont remplies',
      kgDe(w, N_POM) === '0,0,0' && kgDe(w, N_OIS) === '54,61,63.5', js(LU(w)));
    /* B04 UNE série PDC dans l'exercice → abstention de TOUT l'exercice */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PEC, [SE(0, 10), SE(0, 10, 'N', { pdc: -10 }), SE(0, 10)]), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    w = await charge(0, 0);
    t('P1Z-B04 ⭐ UNE seule série `pdc` dans l\'exercice : abstention pour TOUT l\'exercice (ses séries à 0 restent à 0) — une charge reprise n\'est jamais mêlée à un lest',
      kgDe(w, N_PEC) === '0,0,0' && w.exs[0].sets[1].pdc === -10, js(LU(w)));
    /* B05 retouche manuelle sur UNE série : seule celle-là est protégée */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PEC, [SE(0, 10), SE(0, 10, 'N', { ed: { kg: Date.now() } }), SE(0, 10)]), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    w = await charge(0, 0);
    t('P1Z-B05 ⭐ une retouche volontaire (`ed.kg`) sur la série 2 : CELLE-LÀ reste 0 ; les séries 1 et 3 sont lues inconnues et remplies (champ par champ)',
      kgDe(w, N_PEC) === '68,0,77.5', js(LU(w)));
    /* B06 exercice inconnu du catalogue (« autre »), aucune source > 0 : reste vide, jamais une charge inventée */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PERSO, Z3(10)), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    let r = await chargeL(0, 0); w = r.w;
    t('P1Z-B06 ⭐ un exercice « autre » (perso, nom exotique) à 0 SANS aucune source > 0 : aucune charge n\'est inventée (inconnue, jamais > 0) ET aucune mention « prescrites »',
      w.exs[0].sets.every(s => !(s.kg > 0)) && !/prescrit/.test(r.lignes[N_PERSO]), js({ kg: kgJ(w, N_PERSO), ligne: r.lignes[N_PERSO] }));
    /* B07 Marteau est « autre » (nom) ET a une source > 0 sans pdc : la PREUVE suffit */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], HIST_MACH());
    w = await charge(0, 0);
    t('P1Z-B07 ⭐ « Marteau » est classé « autre » par son nom, mais la preuve (une charge > 0 sans `pdc`) suffit : il est rempli — la garde n\'est PAS « équipement à charge uniquement »',
      kgDe(w, N_MAR) === '36,36,36', js(LU(w)));
    /* B08 source portant un PDC : refusée */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], [ANC(13, 'HAUT MACHINES', [[N_PEC, [[68, 10], [75, 10, 'N', { pdc: -5 }], [77.5, 8]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]])]);
    w = await charge(0, 0);
    t('P1Z-B08 ⭐ une source dont UNE série porte un `pdc` est REFUSÉE (pas de charge mêlée à un lest) : Pec Deck reste vide / à 0, la voisine sans `pdc` est remplie',
      !w.exs[0].sets.some(s => s.kg > 0) && kgDe(w, N_OIS) === '54,61,63.5', js(LU(w)));
    /* B09 source à 0 : refusée, et on ne creuse pas plus ancien (D4) */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], [ANC(13, 'HAUT MACHINES', [[N_PEC, [[0, 10], [0, 10], [0, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]]),
      ANC(20, 'HAUT MACHINES', [[N_PEC, [[40, 10], [40, 10], [40, 10]]], [N_OIS, [[50, 12], [55, 12], [58, 10]]], [N_MAR, [[30, 10], [30, 10], [30, 10]]]])]);
    w = await charge(0, 0);
    t('P1Z-B09 ⭐ la source la plus récente dit 0 : REFUSÉE (jamais un 0 repris comme charge : la série reste INCONNUE, `null`) et l\'app ne creuse pas jusqu\'à la séance plus ancienne à 40 — la personne n\'a rien dit de plus récent',
      w.exs[0].sets.every(s => s.kg === null), js(LU(w)));
    /* B10 — D4 : la dernière séance IDENTIFIÉE de ce jour a validé le Pec Deck à 0 (step 1 a une source) : P1 n'y touche jamais, on ne creuse pas plus ancien */
    await raz([PROG(ID_AVANT, [Object.assign(JOUR_MACH(), { id: 'jmach1' })])], [...HIST_MACH(),
      Object.assign(ANC(3, 'HAUT MACHINES', [[N_PEC, [[0, 10], [0, 10], [0, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]]), { progId: ID_AVANT, progDayId: 'jmach1' })]);
    w = await charge(0, 0);
    t('P1Z-B10 ⛔ D4 : la dernière séance IDENTIFIÉE de ce jour a laissé le Pec Deck à 0 (l\'étape 1 a une source) : P1 n\'y touche pas — il reste 0 et l\'app ne creuse PAS jusqu\'aux séances plus anciennes (68, 60…)',
      kgDe(w, N_PEC) === '0,0,0' && kgDe(w, N_OIS) === '54,61,63.5', js(LU(w)));
  });

  // ═══ C. CE QUI NE BOUGE PAS ═══
  await section('C', async () => {
    /* C01 une charge ÉCRITE > 0 d'un ancien programme reste intacte, même avec un historique différent */
    await raz([PROG(ID_AVANT, [{ label: 'BAS MACHINES', exs: [EXO(N_PRESSE, [SE(330, 8), SE(330, 8)]), EXO(N_LEG, [SE(75, 10), SE(82, 10), SE(0, 10)]), EXO(N_OIS, Z3(12))] }])],
      [ANC(13, 'BAS MACHINES', [[N_PRESSE, [[280, 8], [280, 8]]], [N_LEG, [[60, 10], [60, 10], [60, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]]])]);
    let r = await chargeL(0, 0); let w = r.w;
    t('P1Z-C01 ⭐ une charge ÉCRITE (Presse 330) n\'est JAMAIS remplacée par l\'historique (280) ; Leg Curl 75 · 82 gardent leur valeur écrite ; seule la 3ᵉ série (0 sans marqueur) est lue inconnue puis reprise de la dernière fois (60)',
      kgDe(w, N_PRESSE) === '330,330' && kgDe(w, N_LEG) === '75,82,60', js(LU(w)));
    t('P1Z-C01b … la ligne dit « prescrites (séries 1-2) » pour la presse ET pour les deux premières séries de Leg Curl, et la 3ᵉ série de Leg Curl porte SA propre source (jamais « prescrites »)',
      /prescrites \(séries 1-2\)/.test(r.lignes[N_PRESSE]) && /prescrites \(séries 1-2\)/.test(r.lignes[N_LEG]) && /avant la mise à jour \(série 3\)/.test(r.lignes[N_LEG]), js(r.lignes));
    /* C02 la séance la plus RÉCENTE gagne */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], [ANC(5, 'HAUT MACHINES', [[N_PEC, [[70, 10], [78, 10], [80, 8]]], [N_OIS, [[56, 12], [62, 12], [64, 10]]], [N_MAR, [[38, 10], [38, 10], [38, 10]]]]), ...HIST_MACH()]);
    w = await charge(0, 0);
    t('P1Z-C02 la séance ancienne la plus RÉCENTE gagne (Pec 70 · 78 · 80, jamais celle d\'il y a 13 ou 20 jours)', kgDe(w, N_PEC) === '70,78,80', js(LU(w)));
    /* C03 lourd / léger : l'exercice figure dans DEUX jours, aucune preuve de séance pour ce jour */
    await raz([PROG(ID_AVANT, [JOUR_MACH(), { label: 'AUTRE JOUR', exs: [EXO(N_PEC, Z3(10)), EXO('Curl Biceps', Z3(10))] }])], [ANC(13, 'AUTRE JOUR', [[N_PEC, [[99, 10], [99, 10], [99, 10]]], ['Curl Biceps', [[20, 10], [20, 10], [20, 10]]]])]);
    w = await charge(0, 0);
    t('P1Z-C03 ⛔ la garde lourd / léger : le Pec Deck figure dans DEUX jours — la charge de l\'AUTRE jour (99) n\'est JAMAIS reprise pour ce jour-ci',
      !w.exs[0].sets.some(s => s.kg > 0), js(LU(w)));
  });

  // ═══ D. LECTURE SEULE · IDEMPOTENCE · CHAÎNE DE SÉANCES ═══
  await section('D', async () => {
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], HIST_MACH());
    const avant = await pg.evaluate(() => H.etat());
    const a = await charge(0, 0), b2 = await charge(0, 0);
    const apres = await pg.evaluate(() => H.etat());
    t('P1Z-D01 ⛔⛔ LECTURE SEULE : le programme ET toutes les séances sont IDENTIQUES octet pour octet après deux chargements (seules les identités paresseuses du jour se posent, ignorées ici) — aucun 0 n\'a été réécrit',
      avant === apres, avant === apres ? '' : 'avant≠après');
    t('P1Z-D02 l\'IDEMPOTENCE : le 2ᵉ chargement donne exactement les mêmes charges que le 1ᵉʳ', JSON.stringify(LU(a)) === JSON.stringify(LU(b2)), js({ a: LU(a), b: LU(b2) }));
    t('P1Z-D03 ⛔ l\'asymétrie est ASSUMÉE et figée : `_kgConnu(0)` reste vrai (Milo, tonnage, records, éditeur lisent encore ce 0 comme 0) — la requalification ne vit QUE dans la reprise',
      await pg.evaluate(() => _kgConnu(0) === true && _kgConnu(null) === false), '');
    /* D04 la chaîne : 8 séances de suite, jamais d'oscillation */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], HIST_MACH());
    const chaine = await pg.evaluate(() => {
      const out = [];
      for (let k = 0; k < 8; k++) {
        S.wkt = null; _loadProgDayVraiment(0, 0);
        out.push(S.wkt.exs.map(e => e.sets.map(s => s.kg)));
        S.wkt.exs.forEach(e => e.sets.forEach(s => { if (!(s.kg > 0)) s.kg = 50 + k; s.done = true; }));
        const x = JSON.parse(JSON.stringify(S.wkt)); x.date = H.iso(8 - k); x.ts = Date.now() - (8 - k) * 864e5 + 1000; x.id = x.ts; x.synced = true; x.volume = 1; x.uniConv = 1;
        S.sessions.unshift(x);
      }
      return out;
    });
    t('P1Z-D04 ⭐ la CHAÎNE de 8 séances : la 1ʳᵉ ouvre sur la dernière fois d\'avant (68 · 75 · 77,5), puis chaque séance reprend la précédente — jamais de retour à 0, jamais d\'oscillation',
      chaine.every(c => JSON.stringify(c[0]) === '[68,75,77.5]' && JSON.stringify(c[1]) === '[54,61,63.5]' && JSON.stringify(c[2]) === '[36,36,36]'), js(chaine.map(c => c[0])));
    t('P1Z-D05 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ E. LA CONSTANTE ═══
  await section('E', async () => {
    /* E02 (ajouté après la contre-lecture de N°3, 21/12/2026) — SOURCE PLUS COURTE que le programme : la règle d'alignement EXISTANTE (`_prevAligneDetail`) répète la dernière série de la source ; P1 n'y change rien, il décide seulement que les 0 sont « inconnus ». */
    await raz([PROG(ID_AVANT, [JOUR_MACH()])], [ANC(13, 'HAUT MACHINES', [[N_PEC, [[68, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]])]);
    const wc = await charge(0, 0);
    t('P1Z-E02 ⭐ une source de UNE série (68) pour un exercice de trois séries à 0 : la règle d\'alignement existante répète la dernière — 68,68,68 (aucune série ne reste à 0, aucune charge inventée au-delà de la source)',
      kgDe(wc, N_PEC) === '68,68,68', js(LU(wc)));
    /* E03 (ajouté le 21/12/2026 après la réserve T-R1 de N°3, GO de Michel) — LE PALIER DE DROPSET (`type:'D'`) : sa charge est CALCULÉE depuis la charge de départ ; P1 ne la lit JAMAIS « inconnue » (la garde `so.type==='D'` de `_kgSansInfo`).
       Sans cette garde, le palier 0 d'un ancien programme serait mis à `null` par P1, puis ignoré par `vide()` (qui exclut déjà les paliers) : il resterait INCONNU au lieu de 0. Les séries normales voisines, elles, reprennent l'historique. */
    await raz([PROG(ID_AVANT, [{ label: 'HAUT MACHINES', exs: [EXO(N_PEC, [SE(0, 10), SE(0, 10), SE(0, 10, 'D')]), EXO(N_OIS, Z3(12)), EXO(N_MAR, Z3(10))] }])], HIST_MACH());
    const wd = await charge(0, 0);
    t('P1Z-E03 ⭐ un palier de dropset (type « D ») à 0 d\'un ancien programme n\'est JAMAIS lu « inconnu » par P1 : il garde son 0 (jamais `null`), et les deux séries normales voisines reprennent l\'historique (68, 75)',
      wd.exs[0].sets[2].type === 'D' && wd.exs[0].sets[2].kg === 0 && wd.exs[0].sets[0].kg === 68 && wd.exs[0].sets[1].kg === 75, js(LU(wd)));
    t('P1Z-E01 ⭐ `D164_PUBLIE_LE` est définie, vaut 1795519120000 (24/11/2026 11:18:40 UTC, run Pages n°1370) — une seule constante nommée, jamais un chiffre nu',
      (await pg.evaluate(() => (typeof D164_PUBLIE_LE !== 'undefined') ? D164_PUBLIE_LE : null)) === CUT, '');
  });

  await cx.close();
};
