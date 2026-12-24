/* LISIBILITÉ (GO de Michel du 23/12/2026, point 6) — « Améliorer les contrastes, les textes secondaires, les séries validées et les tailles de
   caractères. Vérifier les textes tronqués, notamment « Corps & santé ». »
   Ce que ce témoin protège : aucun texte sous 12 px à l'écran, le gris des textes secondaires lisible, la série validée qui reste lisible en fond
   sombre, les libellés entiers aux largeurs courantes, le « + » qui ne bouge pas. Tout se MESURE sur l'app réellement affichée.
   Ce qu'il ne couvre pas : le rendu réel d'iOS (WebKit, police et barre d'adresse) — à voir sur un vrai iPhone ; le mode clair, non traité. */
const J = (x) => JSON.stringify(x);
const BASE = { ft4_bw: '80', ft4_age: '40', ft4_ht: '180', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_name: 'Test', ft4_ok: '1', ft4_stmig1: '1', ft4_guide_shown: '1', ft4_wn_seen: '999' };

/* Données fictives : une séance mixte, un cardio seul, des pesées — posées dans l'app elle-même. */
const DONNEES = () => {
  const jour = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return today(x.getTime()); };  /* jour LOCAL (tests/dates) */
  const s = (kg, reps, done, extra) => Object.assign({ kg, reps, done: !!done, type: 'N' }, extra || {});
  S.sessions = [
    { id: 3, ts: 3, date: jour(1), startHour: 18, duration: 2700, uniConv: 1, volume: 3840, exs: [{ name: 'Développé Couché', sets: [s(60, 8, 1, { rir: 2 }), s(60, 8, 1, { rir: 1 }), s(62.5, 6, 1)] }, { name: 'Rowing Barre', sets: [s(50, 8, 1), s(50, 8, 1)] }],
      cardio: { type: 'velo', intensity: 'modere', duration: 10, kcalEst: 91, kcalPoids: 80, kcalMode: 'met1' }, calories: 260, calData: { total: 260, cardio: 91, breakdown: {} } },
    { id: 2, ts: 2, date: jour(3), startHour: 9, uniConv: 1, volume: 0, exs: [], cardio: { type: 'elliptique', intensity: 'intense', duration: 20, kcalEst: 180, kcalPoids: 80, kcalMode: 'met1', kcalMan: 200 }, calories: 200, calData: { total: 200, cardio: 200 } },
  ];
  S.prs = { 'Développé Couché': { kg: 80, reps: 3, rm1: 85, date: jour(20) } };
  S.weightLog = [{ date: jour(20), kg: 81 }, { date: jour(10), kg: 80.5 }, { date: jour(1), kg: 80 }];
  S.sleepLog = [{ date: jour(1), hours: 7, energy: 3 }];
  persist();
};
/* Séance en cours « de tous les jours » et « au pire » (grosses charges, 100 répétitions, « précédent » chargé). */
const SEANCE = (pire) => {
  if (pire) {
    const x = new Date(); x.setDate(x.getDate() - 3); const d = today(x.getTime());
    S.sessions = [{ date: d, label: 'Push', exs: [{ name: 'Développé Couché', sets: [{ kg: 142.5, reps: 12, type: 'N', done: true, rir: 2, rm1: 205 }, { kg: 142.5, reps: 10, type: 'N', done: true, rir: 0.5, rm1: 190 }] }], vol: 3000 }].concat(S.sessions || []);
  }
  S.wkt = null; goScreen('log'); startWorkout();
  S.wkt.exs.push({ name: 'Développé Couché', sets: pire ? [{ kg: 142.5, reps: 100, type: 'N', done: true }, { kg: 182.5, reps: 12, type: 'N', done: false }]
    : [{ kg: 60, reps: 8, type: 'É', done: true }, { kg: 80, reps: 5, type: 'N', done: true, rir: 2 }, { kg: 80, reps: 5, type: 'N', done: true }, { kg: 80, reps: 5, type: 'N', done: false }] });
  S.wkt.startTs = Date.now() - 1400000; _expandedEx = 0; renderLog();
};
const ECRANS = {
  accueil: () => { goScreen('home', document.getElementById('nb-home')); renderHome(); },
  historique: () => { S.wkt = null; goScreen('progress', document.getElementById('nb-progress')); switchProgTab('seances', document.getElementById('ptab-seances')); },
  corps: () => { goScreen('progress', document.getElementById('nb-progress')); switchProgTab('poids', document.getElementById('ptab-poids')); },
  detail: () => { openSessDetail(3); },
  fin: () => { _showSessionEnd(S.sessions.find((x) => x.id === 3), null, 0, []); },
  fincardio: () => { _showSessionEnd(S.sessions.find((x) => x.id === 2), null, 0, []); },
  nutrition: () => { goScreen('nutrition', document.getElementById('nb-nutrition')); if (typeof renderNutrition === 'function') renderNutrition(); },
  profil: () => { goScreen('setup', document.getElementById('nb-setup')); if (typeof renderSetup === 'function') renderSetup(); },
  coach: () => { goScreen('coach', document.getElementById('nb-coach')); },
};

async function ouvrir(b, PORT, largeur, ls) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: largeur, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true, isMobile: true });
  await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
  const init = Object.assign({}, BASE, ls || {});
  await cx.addInitScript(`(()=>{try{ localStorage.clear(); const D=${J(init)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k])); }catch(e){} })();`);
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e && e.message).slice(0, 160))); pg.on('dialog', (d) => d.accept());
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(1500);
  await pg.evaluate(() => { document.documentElement.classList.remove('ft-boot'); });
  await pg.evaluate(DONNEES);
  return { cx, pg, errs };
}
const aller = async (X, fonction, arg) => {
  await X.pg.evaluate(() => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); const ob = document.getElementById('onboarding'); if (ob) ob.style.display = 'none'; });
  await X.pg.evaluate(fonction, arg); await X.pg.waitForTimeout(350);
};

/* Ce qui se mesure sur l'écran affiché. « coupés » : on ne regarde que les libellés nommés par le témoin. */
const mesurer = (X) => X.pg.evaluate(() => {
  const visible = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity !== 0; };
  const petits = [];
  document.querySelectorAll('#root *').forEach((e) => {
    if (e.closest('svg') || e.closest('.nav') || !visible(e)) return;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().replace(/●/g, ''))) return;
    const px = parseFloat(getComputedStyle(e).fontSize);
    if (px < 12) petits.push(px + ' « ' + e.textContent.trim().slice(0, 24) + ' »');
  });
  const debord = [...document.querySelectorAll('.screen.active, .overlay.open .sheet, .overlay.open > div')].filter((z) => z.scrollWidth > z.clientWidth + 1).map((z) => (z.id || z.className) + ' ' + z.scrollWidth + '>' + z.clientWidth);
  const r = document.getElementById('nb-log').getBoundingClientRect();
  return { petits, debord, fab: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] };
});
/* Un libellé est « entier » si l'élément est visible et que son contenu ne dépasse pas sa boîte. */
const entiers = (X, selecteur) => X.pg.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
  .map((e) => ({ t: e.textContent.trim().slice(0, 24), sw: e.scrollWidth, cw: e.clientWidth })), selecteur);
const coupes = (l) => l.filter((x) => x.sw > x.cw + 1);

async function parcourir(X, noms) {
  const res = {};
  await aller(X, SEANCE, false); res.seance = await mesurer(X);
  for (const n of noms) { await aller(X, ECRANS[n]); res[n] = await mesurer(X); }
  return res;
}
const petitsDe = (res) => Object.keys(res).flatMap((k) => res[k].petits.map((p) => k + ' : ' + p));

async function ecran(t, b, PORT) {
  const TOUS = Object.keys(ECRANS);
  /* 390 px : tous les écrans. */
  const X = await ouvrir(b, PORT, 390);
  const r390 = await parcourir(X, TOUS);
  t('B-LIS L1 ⭐⭐⭐ à 390 px, AUCUN texte visible sous 12 px sur la séance en cours, l\'accueil, l\'historique, Corps & santé, le détail, les bilans, Nutrition, Profil et le Coach (barre du bas et dessins à part)',
    petitsDe(r390).length === 0, J(petitsDe(r390).slice(0, 8)));
  t('B-LIS L2 ⭐⭐ le « + » est au même endroit sur tous les écrans (rien ne le pousse)', new Set(Object.keys(r390).map((k) => J(r390[k].fab))).size === 1, J(Object.keys(r390).map((k) => k + ' ' + J(r390[k].fab))));

  await aller(X, ECRANS.profil);
  const morpho390 = await entiers(X, '#morpho-btns button, #morphotype-btns button');
  await aller(X, ECRANS.detail);
  const del390 = await entiers(X, '#sd-del-btn'), croix390 = await entiers(X, '#sd-content button[onclick^="deleteSessSet"], #sd-content button[onclick^="deleteSessEx"]');
  const largCroix = await X.pg.evaluate(() => Math.max(0, ...[...document.querySelectorAll('#sd-content button[onclick^="deleteSessSet"]')].map((e) => e.getBoundingClientRect().width)));
  t('B-LIS L3 ⭐⭐ à 390 px : les morphologies (« Rectangle », « Triangle inversé »…) et « Supprimer » se lisent en entier ; les ✕ du détail restent de petits boutons, ni écrasés ni étirés',
    morpho390.length >= 6 && coupes(morpho390).length === 0 && coupes(del390).length === 0 && croix390.length > 0 && coupes(croix390).length === 0 && largCroix < 45, J({ morpho: coupes(morpho390), del: coupes(del390), croix: coupes(croix390), largCroix }));

  /* Série validée et gris des textes secondaires, fond sombre puis clair. */
  await aller(X, SEANCE, false);
  const couleurs = () => X.pg.evaluate(() => {
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const rgb = (couleur) => { const d = document.createElement('div'); d.style.color = couleur; document.getElementById('root').appendChild(d); const m = getComputedStyle(d).color.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); d.remove(); return m; };
    const contraste = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
    const fait = document.querySelector('.screen.active .set-row.done-row');
    return { t2: [contraste('var(--t2)', 'var(--bg2)'), contraste('var(--t2)', 'var(--bg3)')], t3: [contraste('var(--t3)', 'var(--bg2)'), contraste('var(--t3)', 'var(--bg3)')], opacite: fait ? +getComputedStyle(fait).opacity : null };
  });
  const sombre = await couleurs();
  await X.pg.evaluate(() => document.getElementById('root').classList.add('light-mode'));
  await X.pg.waitForTimeout(400);   // la série a une transition d'opacité de 0,2 s : on lit la valeur arrivée, pas celle en chemin
  const clair = await couleurs();
  await X.pg.evaluate(() => document.getElementById('root').classList.remove('light-mode'));
  t('B-LIS L4 ⭐⭐⭐ fond sombre : les textes secondaires ont un contraste d\'au moins 4,5 (norme de lecture) sur les fonds de carte, et une série validée reste lisible (opacité ≥ 0,8) ; le mode clair n\'est pas touché (0,45)',
    Math.min(...sombre.t2, ...sombre.t3) >= 4.5 && sombre.opacite >= 0.8 && clair.opacite !== null && Math.abs(clair.opacite - 0.45) < 0.01, J({ sombre, clair }));
  t('B-LIS L5 aucune erreur à 390 px', X.errs.length === 0, J(X.errs));
  await X.cx.close();

  /* 360 px : le téléphone courant le plus étroit. */
  const Y = await ouvrir(b, PORT, 360);
  await aller(Y, SEANCE, false);
  const prec = await entiers(Y, '#s-log .sets-hdr .sprev-h');
  await aller(Y, ECRANS.profil);
  const daltonien = await entiers(Y, '#cb-btns button'), affichage = await entiers(Y, '#a11y-btn'), morpho360 = await entiers(Y, '#morpho-btns button');
  t('B-LIS L6 ⭐⭐⭐ à 360 px : « Précédent ▾ », les quatre modes daltonien, « Désactivé » et les morphologies se lisent en entier',
    prec.length === 1 && coupes(prec).length === 0 && daltonien.length === 4 && coupes(daltonien).length === 0 && coupes(affichage).length === 0 && morpho360.length >= 3 && coupes(morpho360).length === 0,
    J({ prec, dalt: coupes(daltonien), aff: coupes(affichage), morpho: coupes(morpho360) }));
  await Y.cx.close();

  /* « Affichage agrandi » : mêmes règles de taille, et les kilos se lisent en entier au pire. */
  const G = await ouvrir(b, PORT, 360, { ft4_a11y: '1' });   // le VRAI réglage de l'app : une classe posée à la main serait retirée au premier rendu du Profil
  const rG = await parcourir(G, ['accueil', 'detail', 'nutrition', 'profil']);
  await aller(G, SEANCE, true);
  const champs = await G.pg.evaluate(() => [...document.querySelectorAll('.screen.active .set-row input')].map((n) => ({ v: n.value, sw: n.scrollWidth, cw: n.clientWidth })));
  const agrandi = await G.pg.evaluate(() => document.getElementById('root').classList.contains('a11y-lv'));
  t('B-LIS L7 ⭐⭐ en « affichage agrandi » à 360 px : rien sous 12 px, et « 142.5 », « 182.5 » et « 100 » tiennent entiers dans leurs cases',
    agrandi && petitsDe(rG).length === 0 && champs.length >= 4 && champs.every((x) => x.sw <= x.cw + 1), J({ agrandi, petits: petitsDe(rG).slice(0, 5), champs: champs.filter((x) => x.sw > x.cw + 1) }));
  await G.cx.close();

  /* 320 px : rien ne sort de l'écran sur le côté. */
  const P = await ouvrir(b, PORT, 320);
  const r320 = await parcourir(P, TOUS);
  const deb = Object.keys(r320).flatMap((k) => r320[k].debord.map((d) => k + ' ' + d));
  await aller(P, SEANCE, false);
  const titre = await entiers(P, '.tbs-etat');
  const finir = await P.pg.evaluate(() => Math.round(document.querySelector('.topbar .tbs-fin').getBoundingClientRect().right));
  await aller(P, ECRANS.nutrition);
  const onglets = await entiers(P, '#s-nutrition .nu-tab');
  t('B-LIS L8 ⭐⭐ à 320 px (petits écrans) : aucun écran ne déborde sur le côté, rien n\'est sous 12 px, « Séance en cours » et les onglets Nutrition se lisent en entier, « Terminer » reste dans l\'écran',
    deb.length === 0 && petitsDe(r320).length === 0 && titre.length === 1 && coupes(titre).length === 0 && finir <= 320 && onglets.length >= 3 && coupes(onglets).length === 0,
    J({ deb: deb.slice(0, 5), petits: petitsDe(r320).slice(0, 5), titre, finir, onglets: coupes(onglets) }));
  t('B-LIS L9 aucune erreur aux petites largeurs ni en affichage agrandi', P.errs.length === 0 && Y.errs.length === 0 && G.errs.length === 0, J([...P.errs, ...Y.errs, ...G.errs].slice(0, 4)));
  await P.cx.close();
}

module.exports = { ecran };
