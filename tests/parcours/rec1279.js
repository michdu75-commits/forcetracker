/* RECETTE IPHONE ft-v1279 (GO de Michel du 23/12/2026) — durée, calories, cardio seul, conseil « une série max ».
   2. DURÉE      « Harmoniser la durée totale entre historique, détail et bilan. Intégrer le cardio avant et après une seule fois. Ne pas réécrire les anciennes séances. »
   3. CALORIES   « Conserver le moteur. Dépense musculation non nulle de 30 kcal ; modifier le cardio : 231, 300 puis 271 kcal. La musculation est conservée. »
   4. CARDIO SEUL « Bilan et carte historique adaptés : ni volume à 0 kg, ni séries à zéro, ni figurine vide, ni conseil de musculation ; activité, durée, intensité, calories et provenance. »
   5. CONSEILS   « Pas « une série max » quand plusieurs séries ont réellement été faites avec de la réserve. Vérifier aussi ce que reçoit Milo. »
   Les trois écrans sont ceux de l'app : la carte de l'historique (Progrès), le détail d'une séance, l'écran de fin. Aucun calcul n'est recopié ici. */
const { jourParis } = require('../_jour.js');

const J = (x) => JSON.stringify(x);
const DC = 'Développé Couché';
const S_ = (kg, reps, done, extra) => Object.assign({ kg, reps, done: !!done, type: 'N' }, extra || {});
const bloc = (type, intensity, duration, est, man) => Object.assign({ type, intensity, duration, kcalEst: est, kcalPoids: 80, kcalMode: 'met1' }, man === undefined ? {} : { kcalMan: man });
function sess(jours, o) {
  const date = jourParis(-jours), ts = Date.parse(date + 'T18:30:00+01:00');
  return Object.assign({ id: ts, ts, date, startHour: 18, synced: true, uniConv: 1, volume: 0, exs: [] }, o);
}
const exDC = (n, extra) => ({ name: DC, sets: Array.from({ length: n }, () => S_(60, 8, 1, extra)) });

/* A : mixte, chrono 40 min, cardio 10 avant + 12 après → 50 min partout. 30 kcal de musculation + 91 + 110 = 231. */
const MIXTE_CHRONO = () => sess(1, { duration: 2400, volume: 3840, exs: [exDC(8, { rir: 2 })],
  cardioAvant: bloc('elliptique', 'modere', 10, 91), cardio: bloc('velo', 'modere', 12, 110), calories: 231, calData: { total: 231, cardio: 201 } });
/* B : mixte sans chrono (durée estimée), cardio 10 avant + 15 après. */
const MIXTE_ESTIMEE = () => sess(2, { volume: 1440, exs: [exDC(3)], cardioAvant: bloc('elliptique', 'modere', 10, 91), cardio: bloc('velo', 'modere', 15, 137), calories: 250, calData: { total: 250, cardio: 228 } });
/* C : cardio seul, valeur de la montre. */
const SEUL_MONTRE = () => sess(3, { cardio: bloc('elliptique', 'intense', 20, 180, 200), calories: 200, calData: { total: 200, cardio: 200 } });
/* D : cardio seul avec un exercice préparé mais non fait, estimation. */
const SEUL_PREPARE = () => sess(4, { exs: [{ name: DC, sets: [S_(60, 8, 0), S_(60, 8, 0)] }], cardio: bloc('velo', 'leger', 30, 150), calories: 150, calData: { total: 150, cardio: 150 } });

const BASE = { ft4_bw: '80', ft4_age: '41', ft4_ht: '178', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_name: 'Test', ft4_ok: '1', ft4_stmig1: '1' };

async function ouvrir(b, PORT, sessions, ls) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true });
  await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
  const init = Object.assign({}, BASE, ls || {}, { ft4_sessions: J(sessions) });
  await cx.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_rec'))return; sessionStorage.setItem('_rec','1'); localStorage.clear();
    const D=${J(init)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k])); }catch(e){} })();`);
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e && e.message).slice(0, 160))); pg.on('dialog', (d) => d.accept());
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(1500);
  const X = { cx, pg, errs };
  await nettoyer(X);
  return X;
}
const nettoyer = (X) => X.pg.evaluate(() => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); const ob = document.getElementById('onboarding'); if (ob) ob.style.display = 'none'; });
const recharger = async (X) => { await X.pg.reload(); await X.pg.waitForTimeout(1500); await nettoyer(X); };
const plat = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/* La carte de l'historique, lue dans la vraie liste de Progrès. */
const carte = (X, id) => X.pg.evaluate((id) => { renderSessions(); const c = document.querySelector('#sess-list .sess-card[onclick="openSessDetail(' + id + ')"]');
  if (!c) return null; const t = (q) => { const e = c.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  return { texte: c.textContent.replace(/\s+/g, ' ').trim(), titre: t('.sess-title'), meta: t('.sess-meta'), dur: t('.sess-dur2'), kcal: t('.sess-cal2'), vol: t('.sess-vol2'), exos: t('.sess-exs2'),
    figurine: !!c.querySelector('[onclick^="showSessMuscleMap"]') }; }, id);
/* Le détail d'une séance : en-tête et muscles. */
const detail = (X, id) => X.pg.evaluate((id) => { openSessDetail(id); const s = document.getElementById('sd-sub'), m = document.getElementById('sd-muscles');
  const dur = s.querySelector('.sd-dur');
  const r = { sub: s.textContent.replace(/\s+/g, ' ').trim(), dur: dur ? dur.textContent.replace(/\s+/g, ' ').trim() : '', muscles: !!(m && getComputedStyle(m).display !== 'none' && m.innerHTML.trim()) };
  closeSessDetail(); return r; }, id);
/* L'écran de fin, ouvert par la fonction de l'app sur la séance enregistrée. */
const fin = (X, id) => X.pg.evaluate((id) => { const s = S.sessions.find((x) => (x.ts || x.id) === id); _showSessionEnd(s, null, 0, []);
  const tuiles = [...document.querySelectorAll('#se-stats .se-stat')].map((d) => [((d.querySelector('.se-stat-l') || {}).textContent || '').replace(/\s+/g, ' ').trim(), ((d.querySelector('.se-stat-v') || {}).textContent || '').replace(/\s+/g, ' ').trim()]);
  const wrap = document.querySelector('.se-debrief-wrap');
  const r = { tuiles, stats: document.getElementById('se-stats').textContent.replace(/\s+/g, ' ').trim(), exs: document.getElementById('se-exs').textContent.replace(/\s+/g, ' ').trim(),
    debrief: wrap && getComputedStyle(wrap).display !== 'none' ? wrap.textContent.replace(/\s+/g, ' ').trim() : '' };
  closeSessionEnd(); return r; }, id);
const tuile = (f, re) => ((f.tuiles.find((x) => re.test(x[0])) || [])[1] || '');
const minutes = (txt) => { const m = /⏱️?\s*(\d+) min/.exec(txt) || /(\d+) min/.exec(txt); return m ? +m[1] : null; };

async function duree(t, b, PORT) {
  const A = MIXTE_CHRONO(), B = MIXTE_ESTIMEE(), C = SEUL_MONTRE();
  const X = await ouvrir(b, PORT, [A, B, C]);
  const lire = async (s) => ({ c: await carte(X, s.ts), d: await detail(X, s.ts), f: await fin(X, s.ts) });
  const avant = await X.pg.evaluate(() => localStorage.getItem('ft4_sessions'));
  const a = await lire(A), bb = await lire(B), c = await lire(C);
  const trois = (r) => [minutes(r.c.dur), minutes(r.d.dur), minutes(tuile(r.f, /^Durée/))];
  t('B-REC D1 ⭐⭐⭐ séance mixte au chrono (40 min, cardio 10 avant + 12 après) : la carte de l\'historique, le détail et l\'écran de fin disent « 50 min » — le cardio d\'avant est ajouté UNE fois, celui d\'après est déjà dans le chrono',
    J(trois(a)) === J([50, 50, 50]) && /dont 10 min de cardio/.test(a.d.dur), J({ trois: trois(a), d: a.d.dur }));
  t('B-REC D2 ⭐⭐⭐ séance sans chrono (durée estimée), cardio 10 avant + 15 après : les trois écrans disent la MÊME durée et elle contient les 25 min de cardio, comptées une fois',
    new Set(trois(bb)).size === 1 && trois(bb)[0] > 25 && trois(bb)[0] < 25 + 3 * 8 && /dont 25 min de cardio/.test(bb.d.dur), J({ trois: trois(bb), d: bb.d.dur }));
  t('B-REC D3 ⭐⭐ cardio seul de 20 min : les trois écrans disent « 20 min »', J(trois(c)) === J([20, 20, 20]), J(trois(c)));
  const apres = await X.pg.evaluate(() => localStorage.getItem('ft4_sessions'));
  t('B-REC D4 ⭐⭐ afficher n\'écrit RIEN : les séances enregistrées sont identiques avant et après', avant === apres, J({ egal: avant === apres }));
  t('B-REC D5 aucune erreur pendant ces écrans', X.errs.length === 0, J(X.errs));
  await X.cx.close();
}

async function calories(t, b, PORT) {
  const A = MIXTE_CHRONO();
  const X = await ouvrir(b, PORT, [A]);
  const etat = () => X.pg.evaluate((id) => { const s = S.sessions.find((x) => (x.ts || x.id) === id); const disque = JSON.parse(localStorage.getItem('ft4_sessions')).find((x) => (x.ts || x.id) === id);
    return { total: s.calories, cardio: s.calData.cardio, muscu: s.calData.total - s.calData.cardio, disque: disque.calories, avant: s.cardioAvant.kcalMan === undefined ? null : s.cardioAvant.kcalMan, apres: s.cardio.kcalMan === undefined ? null : s.cardio.kcalMan }; }, A.ts);
  const saisir = async (i, val) => { const ch = X.pg.locator('#sd-content .kcal-ed input').nth(i); await ch.fill(String(val)); await ch.press('Tab'); await X.pg.waitForTimeout(200); };
  const enregistrer = async () => { await X.pg.locator('#ov-sess-detail button[onclick="saveSessEdits()"]').click(); await X.pg.waitForTimeout(400); await nettoyer(X); };
  const ouvrirDetail = async () => { await X.pg.evaluate((id) => openSessDetail(id), A.ts); await X.pg.waitForTimeout(300); };
  const tete = async () => plat(await X.pg.locator('#sd-sub').textContent());
  const relu = async () => { await recharger(X); await ouvrirDetail(); const r = await tete(); await X.pg.evaluate(() => closeSessDetail()); return r; };

  const c0 = await carte(X, A.ts); await ouvrirDetail(); const h0 = await tete();
  const e0 = await etat();
  t('B-REC K1 ⭐⭐ départ : 231 kcal sur la carte et le détail, dont 30 kcal de musculation (non nulles) et 201 de cardio (91 + 110)',
    /231 kcal/.test(c0.kcal) && /231 kcal/.test(h0) && e0.muscu === 30 && e0.cardio === 201, J({ c0: c0.kcal, h0, e0 }));
  await saisir(0, 120); await saisir(1, 150); await enregistrer();
  const e1 = await etat(), c1 = await carte(X, A.ts), h1 = await relu();
  t('B-REC K2 ⭐⭐⭐ cardio corrigé à la montre (120 et 150) depuis le détail puis enregistré : 300 kcal (30 de musculation CONSERVÉES + 270), carte, détail rouvert après rechargement et stockage d\'accord',
    e1.total === 300 && e1.muscu === 30 && e1.cardio === 270 && e1.disque === 300 && /300 kcal/.test(c1.kcal) && /300 kcal/.test(h1), J({ e1, c1: c1.kcal, h1 }));
  await ouvrirDetail();
  await X.pg.locator('#sd-content .kcal-ed').nth(0).locator('button').click(); await X.pg.waitForTimeout(200); await enregistrer();
  const e2 = await etat(), c2 = await carte(X, A.ts), h2 = await relu();
  t('B-REC K3 ⭐⭐⭐ « Revenir à l\'estimation » sur le cardio d\'avant puis enregistré : 271 kcal (30 + 91 + 150), musculation toujours 30, et la valeur tient après rechargement',
    e2.total === 271 && e2.muscu === 30 && e2.cardio === 241 && e2.disque === 271 && e2.avant === null && e2.apres === 150 && /271 kcal/.test(c2.kcal) && /271 kcal/.test(h2), J({ e2, c2: c2.kcal, h2 }));
  t('B-REC K4 aucune erreur pendant ces modifications', X.errs.length === 0, J(X.errs));
  await X.cx.close();
}

async function cardioSeul(t, b, PORT) {
  const C = SEUL_MONTRE(), D = SEUL_PREPARE(), A = MIXTE_CHRONO();
  const X = await ouvrir(b, PORT, [A, C, D]);
  const cc = await carte(X, C.ts), cd = await carte(X, D.ts), ca = await carte(X, A.ts);
  t('B-REC S1 ⭐⭐⭐ carte d\'historique d\'un cardio seul : activité, durée, intensité, calories et « ta montre » ; aucun « kg de travail », aucune figurine',
    /Elliptique/.test(cc.texte) && /Intense/.test(cc.texte) && /20 min/.test(cc.dur) && /200 kcal \(ta montre\)/.test(cc.kcal) && !cc.vol && !cc.figurine && !/kg/.test(cc.texte), J(cc));
  t('B-REC S2 ⭐⭐ cardio seul avec un exercice préparé mais non fait, calories estimées : mêmes règles, et la provenance dit « estimation »',
    /Vélo/.test(cd.texte) && /30 min/.test(cd.dur) && /150 kcal \(estimation\)/.test(cd.kcal) && !cd.vol && !cd.figurine && !/kg|Développé/.test(cd.texte), J(cd));
  const dc = await detail(X, C.ts), dd = await detail(X, D.ts);
  t('B-REC S3 ⭐⭐⭐ détail d\'un cardio seul : pas de « 0 kg total », pas de bloc muscles ; activité et intensité, « 20 min », « 200 kcal (ta montre) »',
    !/kg total/.test(dc.sub) && !dc.muscles && /Elliptique \(Intense\)/.test(dc.sub) && /20 min/.test(dc.dur) && !/dont 20 min/.test(dc.dur) && /200 kcal \(ta montre\)/.test(dc.sub), J(dc));
  t('B-REC S4 ⭐⭐ détail du cardio seul préparé : pas de « kg total », « (estimation) »', !/kg total/.test(dd.sub) && /Vélo \(Léger\)/.test(dd.sub) && /\(estimation\)/.test(dd.sub), J(dd));
  const fc = await fin(X, C.ts), fd = await fin(X, D.ts);
  const sansMuscu = (f) => !/Volume|Série|kg|estimées/i.test(f.stats) && f.exs === '' && f.debrief === '';
  t('B-REC S5 ⭐⭐⭐ écran de fin d\'un cardio seul : « Activité · Durée · Intensité · kcal · ta montre » ; ni volume à 0 kg, ni série à zéro, ni liste d\'exercices, ni bloc de conseils de musculation',
    sansMuscu(fc) && tuile(fc, /^Activité/) === 'Elliptique' && tuile(fc, /^Durée/) === '20 min' && tuile(fc, /^Intensité/) === 'Intense' && tuile(fc, /^kcal · ta montre/) === '200', J(fc));
  t('B-REC S6 ⭐⭐ écran de fin du cardio seul préparé : mêmes règles, provenance « estimation »', sansMuscu(fd) && tuile(fd, /^kcal · estimation/) === '150' && tuile(fd, /^Activité/) === 'Vélo', J(fd));
  const fa = await fin(X, A.ts), da = await detail(X, A.ts);
  t('B-REC S7 ⭐⭐⭐ NON-RÉGRESSION : une séance mixte garde son volume, ses séries, sa figurine, son détail en kg et son bloc de conseils',
    /kg/.test(ca.vol) && ca.figurine && da.muscles && /kg total/.test(da.sub) && /Volume/.test(fa.stats) && /Séries de travail/.test(fa.stats) && /Développé Couché/.test(fa.exs) && fa.debrief !== '', J({ ca, da, fa }));
  t('B-REC S8 aucune erreur pendant ces écrans', X.errs.length === 0, J(X.errs));
  await X.cx.close();
}

async function conseil(t, b, PORT) {
  const X = await ouvrir(b, PORT, [], { ft4_prs: J({ [DC]: { kg: 100, reps: 3, rm1: 108, date: '2026-10-01' } }) });
  const P = await X.pg.evaluate((DC) => {
    const s = (rir, done, rest) => Object.assign({ kg: 95, reps: 5, type: 'N', done: !!done }, rir === null ? {} : { rir }, rest ? { rest } : {});
    const dit = (sets) => _intensiteDefauts(DC, sets).join(' | ');
    return { fait3: dit([s(2, 1), s(1, 1), s(1, 1)]), fait2: dit([s(2, 1), s(1, 1), s(0, 1)]), aucune: dit([s(0, 1), s(0, 1), s(0, 1)]), sans: dit([s(null, 1), s(null, 1), s(null, 1)]),
      une: dit([s(2, 1), s(0, 1), s(0, 1)]), prop: dit([s(null, 0), s(null, 0), s(null, 0)]), propRir: dit([s(2, 0), s(2, 0), s(2, 0)]), repos: dit([s(2, 1, 90), s(2, 1, 90), s(2, 1, 90)]) };
  }, DC);
  const MAX = /UNE série max/;
  t('B-REC R1 ⭐⭐⭐ plusieurs séries réellement faites avec de la réserve : plus de « tenable sur UNE série max, pas sur 3 » (3 séries avec réserve, ou 2 sur 3)', !MAX.test(P.fait3) && !MAX.test(P.fait2), J({ fait3: P.fait3, fait2: P.fait2 }));
  t('B-REC R2 ⭐⭐ sans réserve (0, non notée, ou une seule série avec de la réserve), l\'avertissement reste : on ne retire que ce qui contredit ce qui a été fait',
    MAX.test(P.aucune) && MAX.test(P.sans) && MAX.test(P.une), J({ aucune: P.aucune, sans: P.sans, une: P.une }));
  t('B-REC R3 ⭐⭐ une séance PROPOSÉE (rien de validé) est avertie comme avant, même si un RIR traîne dans les données', MAX.test(P.prop) && MAX.test(P.propRir), J({ prop: P.prop, propRir: P.propRir }));
  t('B-REC R4 ⭐⭐ le repos trop court reste signalé (90 s à 88 %), même quand la charge ne l\'est plus', !MAX.test(P.repos) && /repos de 90 s/.test(P.repos), P.repos);

  /* Ce que Milo reçoit : le contexte réel, pour la même séance avec et sans réserve. */
  const contexte = (rir) => X.pg.evaluate(([DC, rir, date]) => {
    const sets = [0, 1, 2].map(() => Object.assign({ kg: 95, reps: 5, type: 'N', done: true }, rir === null ? {} : { rir }));
    const ts = Date.parse(date + 'T18:30:00+01:00');
    S.sessions = [{ id: ts, ts, date, startHour: 18, uniConv: 1, volume: 1425, duration: 1800, synced: true, refAvant: { [DC]: 108 }, exs: [{ name: DC, sets }] }];
    const c = buildCoachContext('Mon dernier développé couché ?');
    const i = c.indexOf('95×5'); return { present: i >= 0, max: /UNE série max/.test(c), rir: /95×5 RIR2/.test(c), extrait: c.slice(Math.max(0, i - 80), i + 320) };
  }, [DC, rir, jourParis(-1)]);
  const avec = await contexte(2), sans = await contexte(null);
  t('B-REC R5 ⭐⭐⭐ Milo reçoit les trois séries avec leur réserve et PAS « une série max » ; témoin de contrôle : sans réserve notée, le même contexte le dit encore',
    avec.present && avec.rir && !avec.max && sans.present && sans.max, J({ avec: avec.extrait, sans: sans.extrait }));
  t('B-REC R6 aucune erreur pendant ces calculs', X.errs.length === 0, J(X.errs));
  await X.cx.close();
}

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-REC. Recette iPhone ft-v1279 : durée, calories, cardio seul, conseil (GO Michel 23/12) --');
  await duree(t, b, PORT);
  await calories(t, b, PORT);
  await cardioSeul(t, b, PORT);
  await conseil(t, b, PORT);
};
