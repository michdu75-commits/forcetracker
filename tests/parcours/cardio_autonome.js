/* CARDIO — PROPOSITION A (GO de Michel du 20/12/2026 : « GO développement de la maquette A avec les ajustements convenus : deux boutons cardio avant/après fixes et accessibles en haut de la séance, y compris pendant le défilement, en séance libre comme en programme »).
   Cahier des charges : ① CARDIO AUTONOME = une 4ᵉ tuile « Cardio », une séance exclusivement cardio, UN SEUL bouton d'enregistrement, accessible sans défilement, « Autre activité » inchangé ;
   ② CARDIO PENDANT LA MUSCULATION = « ＋ Cardio avant » / « ＋ Cardio après » en haut, toujours accessibles pendant le défilement, identiques en séance libre et programmée ;
   ③ INTÉGRITÉ = un seul moteur cardio (aucun mécanisme d'enregistrement dupliqué), séances autonomes et séances de musculation INDÉPENDANTES, programmes · performances · historiques · calories manuelles préservés,
      ⛔ le calcul des durées totales n'est PAS touché (arbitrage B6 en attente) ;
   ④ TESTS : cardio autonome seul · muscu libre + cardio avant/après · programme + cardio avant/après · cardio autonome PUIS muscu libre avec cardio · cardio autonome PUIS programme avec cardio ·
      aucun doublon / écrasement / double comptage (séances, durées, calories) · reprise après fermeture · synchronisation Sheets · non-régression d'« Autre activité ».
   CONTRAT DOM (écrit AVANT le code) : tuile `#la-cardio` · feuille `#ov-cardio` (corps `#log-cardio`) · barre `#log-cardio-bar` · boutons de barre `[data-cardio-m="avant|apres|seul"]` · bouton UNIQUE de la feuille `#cardio-save-btn`.
   NE COUVRE PAS : le doigt sur un vrai iPhone (clavier, défilement collant, zone sûre) — recette iPhone sur le clone TEST ; le calcul de la durée totale (B6, hors périmètre). */
const J = (x) => JSON.stringify(x);

async function ouvrir(b, PORT, drapeau) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript((d) => { if (sessionStorage.getItem(d)) return; sessionStorage.setItem(d, '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); }, drapeau);
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  return { cx, pg, erreurs };
}
const attendre = (pg, ms) => pg.waitForTimeout(ms || 250);

/* Une séance de musculation (libre ou programmée) dont TOUTES les séries sont faites : « Terminer » enregistre tout de suite (aucune question « il reste N séries »). */
const MUSCU = (prog) => `(async () => {
  const sets = (n) => Array.from({ length: n }, () => ({ kg: 60, reps: 8, type: 'N', done: true, at: 60 + 30 }));
  S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 1800000, ${prog ? "progLabel: 'Jour A'," : ''} exs: [
    { name: 'Squat à la Barre', ${prog ? 'prescrit: true,' : ''} sets: sets(3) }, { name: 'Développé Couché', ${prog ? 'prescrit: true,' : ''} sets: sets(3) },
    { name: 'Tractions (Pull-up)', ${prog ? 'prescrit: true,' : ''} sets: sets(2) }, { name: 'Curl Barre', ${prog ? 'prescrit: true,' : ''} sets: sets(2) }, { name: 'Rowing Barre', ${prog ? 'prescrit: true,' : ''} sets: sets(2) }] };
  _expandedEx = 0; goScreen('log'); try { renderLog(); } catch (e) {}
  await new Promise((r) => setTimeout(r, 500)); return true; })()`;

/* La feuille cardio, au DOIGT : le type, l'intensité, la durée (la valeur de la montre n'est pas touchée ici) */
async function saisir(pg, o) {
  if (o.type) await pg.locator('#log-cardio button', { hasText: new RegExp('^' + o.type + '$', 'i') }).first().click({ timeout: 2500 }).catch(() => null);
  if (o.intensity) await pg.locator('#log-cardio button', { hasText: new RegExp('^' + o.intensity + '$', 'i') }).first().click({ timeout: 2500 }).catch(() => null);
  if (o.duration != null) { const inp = pg.locator('#log-cardio input[oninput*="duration"]').first(); await inp.fill(String(o.duration), { timeout: 2500 }).catch(() => null); }
  await attendre(pg, 120);
}
/* l'empreinte STABLE d'une séance enregistrée (ce que le cardio ne doit jamais faire bouger chez une AUTRE séance) */
const EMPREINTE = `(s) => !s ? null : JSON.stringify({ id: s.id, date: s.date, exs: s.exs, cardio: s.cardio || null, cardioAvant: s.cardioAvant || null, calories: s.calories, calData: s.calData || null, duration: s.duration })`;

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-CAUT. Cardio : tuile « Cardio », barre « avant / après » collée, un seul moteur (proposition A, GO Michel 20/12) --');

  /* ═══════════ ① CARDIO AUTONOME ═══════════ */
  const X = await ouvrir(b, PORT, '__caut1');
  const { pg } = X;
  await pg.evaluate(`(async () => { S.wkt = null; S.sessions = []; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); })()`);
  const tuiles = await pg.evaluate(`Array.from(document.querySelectorAll('#log-avant .la-go button')).map((e) => ({ t: (e.querySelector('b') || e).textContent.replace(/\\s+/g, ' ').trim(), top: e.getBoundingClientRect().top })).sort((x, y) => x.top - y.top).map((x) => x.t)`);   // l'ordre VU à l'écran (par position), pas l'ordre du DOM
  t('B-CAUT T1 ⭐⭐ l\'écran Séance a QUATRE tuiles, dans cet ordre : « Séance libre », « Programme », « Cardio », « Autre activité » (la tuile Cardio est ajoutée, aucune n\'est retirée)',
    J(tuiles) === J(['Séance libre', 'Programme', 'Cardio', 'Autre activité']), J({ tuiles }));

  const fab0 = await pg.evaluate(`(() => { const r = document.querySelector('.nb-plus').getBoundingClientRect(); return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  t('B-CAUT FAB ⭐⭐⭐ RÈGLE D\'OR n°9 — avec la 4ᵉ tuile, le bouton central « + » est EXACTEMENT à sa place mesurée à la publication de ft-v1278 (144,8 ; 792 ; 44 × 44) — mesuré, pas regardé',
    Math.abs(fab0.x - 144.8) < 1 && Math.abs(fab0.y - 792) < 1 && fab0.w === 44 && fab0.h === 44, J({ fab0 }));

  await pg.locator('#la-cardio').click().catch(() => {}); await attendre(pg, 500);
  const ouvert = await pg.evaluate(`(() => { const o = document.getElementById('ov-cardio'); return { existe: !!o, ouvert: !!(o && o.classList.contains('open')), corps: !!document.getElementById('log-cardio'), exs: (S.wkt && S.wkt.exs || []).length }; })()`);
  t('B-CAUT T2a ⭐⭐ toucher la tuile « Cardio » ouvre la feuille de saisie (`#ov-cardio`) SANS créer d\'exercice ni de séance', ouvert.existe && ouvert.ouvert && ouvert.corps && ouvert.exs === 0, J(ouvert));

  await saisir(pg, { type: 'Tapis', intensity: 'Modéré', duration: 45 });
  const bouton = await pg.evaluate(`(() => { const bt = document.getElementById('cardio-save-btn'); if (!bt) return { absent: true };
    const r = bt.getBoundingClientRect(), m = document.querySelector('#ov-cardio .modal'); const rm = m ? m.getBoundingClientRect() : null;
    const tous = Array.from(document.querySelectorAll('#ov-cardio button')).filter((e) => /Enregistrer|noté|Valider|Terminer/i.test(e.textContent || '')).map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim());
    return { txt: (bt.textContent || '').trim(), haut: Math.round(r.top), bas: Math.round(r.bottom), vue: innerHeight, modalScroll: m ? m.scrollTop : null, modalDefile: m ? m.scrollHeight > m.clientHeight + 1 : null, tous, visible: r.bottom <= innerHeight && r.top >= 0 && getComputedStyle(bt).display !== 'none' }; })()`);
  t('B-CAUT T2b ⭐⭐⭐ CARDIO SEUL : le bouton qui ENREGISTRE est visible SANS DÉFILER une fois la durée saisie (mesuré avant le lot : y = 1246 à 1301 px, très sous le pli) — et son nom dit ce qu\'il fait (« Enregistrer le cardio »)',
    !bouton.absent && bouton.visible && bouton.modalScroll === 0 && /Enregistrer le cardio/.test(bouton.txt), J(bouton));
  t('B-CAUT T3 ⭐⭐⭐ UN SEUL bouton d\'enregistrement dans la feuille : plus de « ✓ C\'est noté » (qui ne faisait que replier) à côté du vrai — R30 : ce retrait est VOULU (décision de Michel, 20/12 : « un seul bouton d\'enregistrement »)',
    !bouton.absent && bouton.tous.length === 1 && !/noté/i.test(bouton.tous.join('|')), J(bouton));

  const motsFaux = await pg.evaluate(`(() => { const o = document.getElementById('ov-cardio'); const m = o ? (o.textContent || '').replace(/\\s+/g, ' ') : ''; return { faux: /avant|apr[èe]s/i.test(m), extrait: m.slice(0, 110) }; })()`);
  t('B-CAUT T15 ⭐ CARDIO SEUL : la feuille ne dit JAMAIS « avant » ni « après » (il n\'y a pas de musculation : ces mots seraient faux), ni dans le titre ni dans le résumé en direct (durée et calories : « 45 min · ~330 kcal »)',
    motsFaux.faux === false && /45 min/.test(motsFaux.extrait), J(motsFaux));
  await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 900);
  const sauve = await pg.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, exs: (s.exs || []).length, cardio: s.cardio || null, avant: s.cardioAvant || null, cal: s.calories, genre: typeof _genreSeance === 'function' ? _genreSeance(s) : '?', autre: typeof _estAutre === 'function' ? _estAutre(s) : '?',
    train: typeof _seancesTrain === 'function' ? _seancesTrain().length : '?', wktExs: (S.wkt && S.wkt.exs || []).length, wktCardio: S.wkt && S.wkt.cardio || null, feuille: !!(document.getElementById('ov-cardio') && !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open'))), id: s.id }; })()`);
  t('B-CAUT T2c ⭐⭐⭐ UN tap sur « Enregistrer le cardio » enregistre UNE séance cardio : aucun exercice, un bloc cardio de 45 min (tapis, modéré), genre « cardio », comptée comme séance d\'entraînement (≠ « Autre activité »), calories écrites une fois, séance en cours remise à zéro, feuille fermée',
    sauve.n === 1 && sauve.exs === 0 && sauve.cardio && sauve.cardio.duration === 45 && sauve.cardio.type === 'tapis' && !sauve.avant && sauve.genre === 'cardio' && sauve.autre === false
      && sauve.train === 1 && sauve.cal > 0 && sauve.wktExs === 0 && !sauve.wktCardio && sauve.feuille === false, J(sauve));
  const idSeul = sauve.id;
  const empreinteSeul = await pg.evaluate(`(${EMPREINTE})(S.sessions[0] || null)`);
  await pg.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);

  /* ═══════════ ② LA BARRE « AVANT / APRÈS » ═══════════ */
  /* absente quand il n'y a pas de musculation */
  await pg.evaluate(`(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 300)); })()`);
  const sansMuscu = await pg.evaluate(`(() => { const e = document.getElementById('log-cardio-bar'); return { existe: !!e, vide: !e || !e.querySelector('button') }; })()`);
  t('B-CAUT B0 ⭐ AVANT toute séance (écran des tuiles), la barre « Cardio avant / après » n\'existe PAS : elle ne se met pas en travers du choix de départ (R24)', sansMuscu.existe && sansMuscu.vide, J(sansMuscu));

  /* séance LIBRE : la barre est en haut et RESTE en haut quand l'écran défile */
  await pg.evaluate(MUSCU(false));
  const barre = (etat) => pg.evaluate(`(() => { const bar = document.getElementById('log-cardio-bar'); if (!bar) return { absente: true }; const r = bar.getBoundingClientRect(); const bt = Array.from(bar.querySelectorAll('button[data-cardio-m]')).map((e) => ({ m: e.dataset.cardioM, txt: (e.textContent || '').replace(/\\s+/g, ' ').trim(), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) }));
    const tb = document.querySelector('#root.on-log.seance-on .topbar'), rb = tb ? tb.getBoundingClientRect() : null;
    return { top: Math.round(r.top), bas: Math.round(r.bottom), h: Math.round(r.height), bt, hautTopbar: rb ? Math.round(rb.bottom) : null, visible: r.bottom > 0 && r.top < innerHeight && getComputedStyle(bar).display !== 'none', pos: getComputedStyle(bar).position, scrollTop: (document.getElementById('s-log') || {}).scrollTop }; })()`);
  const b0 = await barre();
  t('B-CAUT B1 ⭐⭐⭐ SÉANCE LIBRE : la barre porte DEUX boutons « ＋ Cardio avant » et « ＋ Cardio après » (cible tactile ≥ 44 px), collée sous l\'en-tête de séance',
    !b0.absente && b0.bt.length === 2 && b0.bt.some((x) => x.m === 'avant' && /Cardio avant/.test(x.txt)) && b0.bt.some((x) => x.m === 'apres' && /Cardio après/.test(x.txt)) && b0.bt.every((x) => x.h >= 44) && b0.visible, J(b0));
  await pg.evaluate(`document.getElementById('s-log').scrollTop = 700`); await attendre(pg, 350);
  const b1 = await barre();
  t('B-CAUT B2 ⭐⭐⭐ SÉANCE LIBRE : après avoir DÉFILÉ de 700 px, la barre est toujours en haut, EXACTEMENT à la même place (±1 px), visible et sticky — « toujours accessibles pendant le défilement »',
    !b1.absente && b1.scrollTop > 300 && Math.abs(b1.top - b0.top) <= 1 && b1.visible && /sticky|fixed/.test(b1.pos), J({ b0, b1 }));
  await pg.evaluate(`document.getElementById('s-log').scrollTop = 0`);

  /* séance PROGRAMMÉE : identique */
  await pg.evaluate(MUSCU(true));
  const p0 = await barre(); await pg.evaluate(`document.getElementById('s-log').scrollTop = 700`); await attendre(pg, 350); const p1 = await barre();
  t('B-CAUT B3 ⭐⭐⭐ SÉANCE PROGRAMMÉE (libellé de programme posé, exercices prescrits) : la MÊME barre, au MÊME endroit, aussi collée après défilement (±1 px) — « en séance libre comme en programme »',
    !p0.absente && !p1.absente && p0.bt.length === 2 && p1.bt.length === 2 && p0.top === b0.top && Math.abs(p1.top - p0.top) <= 1 && p1.visible, J({ b0, p0, p1 }));
  await pg.evaluate(`document.getElementById('s-log').scrollTop = 0`);

  /* plus de rangée « Cardio · optionnel » au bas de l'écran (un seul accès par moment, pas de doublon) */
  const rangee = await pg.evaluate(`(() => { const s = document.getElementById('s-log'); const horsFeuille = Array.from(s.querySelectorAll('*')).filter((e) => e.children.length === 0 && /Cardio\\s*·?\\s*optionnel|^optionnel$/i.test((e.textContent || '').trim())); return { n: horsFeuille.length, corpsDansEcran: !!s.querySelector('#log-cardio') }; })()`);
  t('B-CAUT B4 ⭐⭐ plus de rangée « Cardio · optionnel » au bas de l\'écran Séance, et le corps `#log-cardio` n\'est plus DANS la page défilante : il vit dans la feuille (un seul accès par moment) — R30 : retrait VOULU (maquette A validée le 20/12)', rangee.n === 0 && rangee.corpsDansEcran === false, J(rangee));

  /* ═══════════ ③ MUSCULATION LIBRE + CARDIO AVANT ET APRÈS, AU DOIGT ═══════════ */
  await pg.evaluate(MUSCU(false));
  await pg.locator('#log-cardio-bar [data-cardio-m="avant"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 350);
  const fAvant = await pg.evaluate(`(() => ({ ouvert: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), titre: (document.getElementById('log-cardio').textContent || '').replace(/\\s+/g, ' ').slice(0, 90), bouton: (document.getElementById('cardio-save-btn') || {}).textContent }))()`);
  await saisir(pg, { type: 'Vélo', intensity: 'Léger', duration: 10 });
  await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 350);
  await pg.locator('#log-cardio-bar [data-cardio-m="apres"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 350);
  await saisir(pg, { type: 'Tapis', intensity: 'Modéré', duration: 15 });
  await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 350);
  const posee = await pg.evaluate(`(() => ({ avant: S.wkt.cardioAvant || null, apres: S.wkt.cardio || null, exs: S.wkt.exs.length, feuille: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), finis: !!document.querySelector('#log-finish button'), bar: Array.from(document.querySelectorAll('#log-cardio-bar button[data-cardio-m]')).map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim()) }))()`);
  t('B-CAUT T4a ⭐⭐⭐ MUSCULATION LIBRE, au doigt : « Cardio avant » (vélo, léger, 10 min) puis « Cardio après » (tapis, modéré, 15 min) → DEUX blocs distincts dans la séance (aucun écrasement de l\'un par l\'autre), les 5 exercices intacts, la feuille se referme, la barre MONTRE les deux durées',
    posee.avant && posee.avant.duration === 10 && posee.avant.type === 'velo' && posee.avant.intensity === 'leger' && posee.apres && posee.apres.duration === 15 && posee.apres.type === 'tapis' && posee.exs === 5 && posee.feuille === false
      && posee.bar.length === 2 && /10/.test(posee.bar[0]) && /15/.test(posee.bar[1]), J({ fAvant, posee }));
  t('B-CAUT T4b ⭐⭐ en séance de musculation, la feuille ne propose PAS « Enregistrer le cardio » mais « Valider » (le cardio se range dans la séance, il ne la termine pas) — et il n\'y a toujours qu\'UN bouton',
    /Valider/i.test(fAvant.bouton || '') && !/Enregistrer le cardio/.test(fAvant.bouton || ''), J(fAvant));

  /* enregistrement : la séance mixte, via « Terminer » du haut (le propriétaire de la fin de séance, inchangé) */
  await pg.locator('.tbs-fin').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 900);
  const mixte = await pg.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, exs: (s.exs || []).length, cardio: s.cardio || null, avant: s.cardioAvant || null, cal: s.calories, id: s.id, rows: _buildSyncRows(s).length, sets: (s.exs || []).reduce((a, e) => a + (e.sets || []).filter((x) => x.done).length, 0) }; })()`);
  t('B-CAUT T4c ⭐⭐⭐ la séance mixte s\'enregistre UNE fois, avec ses 5 exercices ET ses deux blocs cardio ; la séance cardio de T2 est toujours là, INTACTE (même empreinte) : deux séances, aucune fusion — INDÉPENDANCE',
    mixte.n === 2 && mixte.exs === 5 && mixte.avant && mixte.avant.duration === 10 && mixte.cardio && mixte.cardio.duration === 15 && mixte.id !== idSeul, J({ mixte, idSeul }));
  const empreinteSeulApres = await pg.evaluate(`(() => { const s = S.sessions.find((x) => x.id === ${idSeul}); return s ? (${EMPREINTE})(s) : null; })()`);
  /* ⚠️ LIMITE CONSIGNÉE (22/12/2026, contre-lecture de N°3 ; GO de Michel : consigner, ne rien ajouter) : T5 et T8 (« la séance autonome est intacte à l'octet ») n'ont AUCUN mutant du contrôle négatif qui les vise (mut_cardio_autonome.py : M01…M26, aucune mutation ne fait écraser une séance autonome par la suivante).
     Ils sont donc un VERT NON ÉPROUVÉ par mutation : ils protègent l'invariant « autonome ≠ musculation » mais personne ne l'a vu rougir sur un code cassé. Une mutation dédiée est à écrire sur décision de Michel (lot séparé, +0 identité, +1 mutation). */
  t('B-CAUT T5 ⭐⭐⭐ CARDIO AUTONOME PUIS MUSCULATION LIBRE avec cardio : la séance autonome n\'a pas bougé d\'un octet (id, date, exercices, cardio, calories, détail de calories, durée) — aucun écrasement, aucune fuite de champ', empreinteSeul !== null && empreinteSeulApres === empreinteSeul, J({ avant: empreinteSeul, apres: empreinteSeulApres }));
  t('B-CAUT T6 ⭐⭐⭐ SYNCHRONISATION SHEETS : le cardio ne fabrique AUCUNE ligne (le classeur ne reçoit que les séries faites : autant de lignes que de séries validées) ; une séance cardio seule donne 0 ligne sans erreur ; chaque séance garde son id (pas de doublon)',
    mixte.rows === mixte.sets && mixte.sets === 12 && (await pg.evaluate(`(() => { const s = S.sessions.find((x) => x.id === ${idSeul}); return s ? _buildSyncRows(s).length : -1; })()`)) === 0 && (await pg.evaluate(`new Set(S.sessions.map((s) => s.id)).size === S.sessions.length`)) === true, J({ mixte }));

  /* ═══════════ ④ PROGRAMME + CARDIO ; AUTONOME PUIS PROGRAMME ═══════════ */
  await pg.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  await pg.evaluate(`S.programmes = [{ name: 'Prog test', days: [{ label: 'Jour A', exs: [{ name: 'Squat à la Barre', sets: 3, reps: 8 }] }] }]; window.__prog0 = JSON.stringify(S.programmes);`);
  await pg.evaluate(MUSCU(true));
  await pg.locator('#log-cardio-bar [data-cardio-m="avant"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 300);
  await saisir(pg, { type: 'Rameur', intensity: 'Léger', duration: 5 }); await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 300);
  await pg.locator('#log-cardio-bar [data-cardio-m="apres"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 300);
  await saisir(pg, { type: 'Elliptique', intensity: 'Intense', duration: 12 }); await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 300);
  await pg.locator('.tbs-fin').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 900);
  const prog = await pg.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, exs: (s.exs || []).length, avant: s.cardioAvant || null, apres: s.cardio || null, lab: s.progLabel, prog: JSON.stringify(S.programmes) === window.__prog0 }; })()`);
  t('B-CAUT T7 ⭐⭐⭐ PROGRAMME + cardio avant ET après : une troisième séance enregistrée, avec ses deux blocs (rameur 5 min · elliptique 12 min) et son libellé de programme ; le PROGRAMME lui-même n\'est PAS modifié (même contenu octet pour octet)',
    prog.n === 3 && prog.exs === 5 && prog.avant && prog.avant.duration === 5 && prog.apres && prog.apres.duration === 12 && prog.lab === 'Jour A' && prog.prog === true, J(prog));
  const empreinteSeulApres2 = await pg.evaluate(`(() => { const s = S.sessions.find((x) => x.id === ${idSeul}); return s ? (${EMPREINTE})(s) : null; })()`);
  t('B-CAUT T8 ⭐⭐⭐ CARDIO AUTONOME PUIS PROGRAMME avec cardio : toujours INTACTE la séance autonome de T2 ; trois séances, trois identifiants distincts, aucun doublon', empreinteSeul !== null && empreinteSeulApres2 === empreinteSeul && prog.n === 3
    && (await pg.evaluate(`new Set(S.sessions.map((s) => s.id)).size`)) === 3, J({ prog }));

  /* ═══════════ ⑤ « PAS DE DOUBLE COMPTAGE » : le chemin du doigt écrit EXACTEMENT ce qu'écrit l'API du moteur ═══════════ */
  const equiv = await pg.evaluate(`(async () => { try {
    const coupe = (s) => JSON.stringify({ exs: s.exs.length, cardio: s.cardio && { t: s.cardio.type, i: s.cardio.intensity, d: s.cardio.duration, k: s.cardio.kcalEst }, avant: s.cardioAvant && { t: s.cardioAvant.type, i: s.cardioAvant.intensity, d: s.cardioAvant.duration, k: s.cardioAvant.kcalEst }, cd: s.calData && s.calData.cardio, somme: ((s.cardio && s.cardio.kcalEst) || 0) + ((s.cardioAvant && s.cardioAvant.kcalEst) || 0), pas2fois: !!(s.calData && s.calData.cardio === (((s.cardio && s.cardio.kcalEst) || 0) + ((s.cardioAvant && s.cardioAvant.kcalEst) || 0))) });
    const sets = (n) => Array.from({ length: n }, () => ({ kg: 60, reps: 8, type: 'N', done: true, at: 90 }));
    const pose = () => { S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 1800000, exs: [{ name: 'Squat à la Barre', sets: sets(3) }] }; goScreen('log'); renderLog(); };
    // A — par l'API du moteur (les anciennes fonctions de saisie, inchangées)
    pose(); setCardioField('type', 'velo', 'avant'); setCardioField('intensity', 'leger', 'avant'); setCardioField('duration', 10, 'avant'); setCardioField('type', 'tapis', 'apres'); setCardioField('intensity', 'modere', 'apres'); setCardioField('duration', 15, 'apres');
    const base = JSON.parse(JSON.stringify(S.sessions)); const nA = S.sessions.length; terminerSeance(); await new Promise((r) => setTimeout(r, 500)); const sa = S.sessions[0]; const A = coupe(sa); const nA1 = S.sessions.length - nA; document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
    S.sessions = JSON.parse(JSON.stringify(base));   // MÊME historique de départ pour les deux chemins : le moteur de calories peut lire les séances passées (sinon le 2ᵉ chemin se comparerait à un autre passé)
    // B — par la barre et la feuille (le doigt)
    pose(); await new Promise((r) => setTimeout(r, 300));
    document.querySelector('#log-cardio-bar [data-cardio-m="avant"]').click(); await new Promise((r) => setTimeout(r, 250));
    [['type', 'velo'], ['intensity', 'leger']].forEach(([c, v]) => { const bt = Array.from(document.querySelectorAll('#log-cardio button')).find((e) => (e.getAttribute('onclick') || '').indexOf("'" + c + "','" + v + "'") >= 0); if (bt) bt.click(); });
    const d1 = document.querySelector('#log-cardio input[oninput*="duration"]'); d1.value = '10'; d1.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 120));
    document.getElementById('cardio-save-btn').click(); await new Promise((r) => setTimeout(r, 250));
    document.querySelector('#log-cardio-bar [data-cardio-m="apres"]').click(); await new Promise((r) => setTimeout(r, 250));
    [['type', 'tapis'], ['intensity', 'modere']].forEach(([c, v]) => { const bt = Array.from(document.querySelectorAll('#log-cardio button')).find((e) => (e.getAttribute('onclick') || '').indexOf("'" + c + "','" + v + "'") >= 0); if (bt) bt.click(); });
    const d2 = document.querySelector('#log-cardio input[oninput*="duration"]'); d2.value = '15'; d2.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 120));
    document.getElementById('cardio-save-btn').click(); await new Promise((r) => setTimeout(r, 250));
    terminerSeance(); await new Promise((r) => setTimeout(r, 500)); const sb = S.sessions[0]; const B = coupe(sb);
    return { A, B, memeObjet: sa.id !== sb.id, n: nA1 + (S.sessions.length - nA) }; } catch (e) { return { err: String(e && e.message || e) }; } })()`);
  t('B-CAUT T9 ⭐⭐⭐ DOUBLE COMPTAGE : la même séance saisie par la barre et la feuille (le doigt) est enregistrée EXACTEMENT comme par les fonctions du moteur (types, intensités, durées, calories estimées, calories du cardio) ET le cardio n\'est compté qu\'UNE fois (le détail de calories du cardio = la somme des deux blocs, ni plus ni moins) — un seul mécanisme, un seul chemin de comptage',
    equiv.A === equiv.B && /\"pas2fois\":true/.test(equiv.B || '') && equiv.memeObjet && equiv.n === 2, J(equiv));

  /* ═══════════ ⑥ REPRISE APRÈS FERMETURE ═══════════ */
  await pg.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  await pg.evaluate(MUSCU(false));
  await pg.locator('#log-cardio-bar [data-cardio-m="apres"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 300);
  await saisir(pg, { type: 'Vélo', intensity: 'Modéré', duration: 20 });   // saisi, PAS validé : la feuille est encore ouverte quand l'app est « fermée »
  await attendre(pg, 400);
  await pg.reload(); await pg.waitForTimeout(1500);
  await pg.evaluate(`goScreen('log')`); await pg.waitForTimeout(700);   // l'app rouvre sur l'Accueil : on revient sur la Séance (la barre se dessine avec l'écran)
  const repris = await pg.evaluate(`(() => ({ cardio: S.wkt && S.wkt.cardio || null, exs: S.wkt && S.wkt.exs ? S.wkt.exs.length : 0, feuille: !!(document.getElementById('ov-cardio') && !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open'))), bar: Array.from(document.querySelectorAll('#log-cardio-bar button[data-cardio-m]')).map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim()), ecran: window._curScreen }))()`);
  t('B-CAUT T10 ⭐⭐⭐ REPRISE APRÈS FERMETURE : le cardio saisi (vélo · modéré · 20 min) et les 5 exercices sont retrouvés à la réouverture ; la feuille N\'est PAS rouverte d\'office (R24 : jamais en travers) ; la barre montre le cardio « après » — zéro perte de séance (règle d\'or n°3)',
    repris.cardio && repris.cardio.duration === 20 && repris.cardio.type === 'velo' && repris.exs === 5 && repris.feuille === false && repris.bar.length === 2 && /20/.test(repris.bar[1]), J(repris));

  /* ═══════════ ⑦ « AUTRE ACTIVITÉ » : INCHANGÉE ═══════════ */
  await pg.evaluate(`(async () => { S.wkt = null; S.sessions = []; document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); })()`);
  await pg.locator('#la-autre').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 500);
  const autre0 = await pg.evaluate(`(() => ({ ov: document.getElementById('ov-autre').classList.contains('open'), cardio: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')) }))()`);
  await pg.evaluate(`(() => { const d = document.getElementById('au-duree'); d.value = '30'; d.dispatchEvent(new Event('input', { bubbles: true })); })()`); await attendre(pg, 150);
  await pg.evaluate(`(() => { const bt = document.getElementById('au-save-btn'); if (bt) bt.click(); })()`); await attendre(pg, 700);
  const autre = await pg.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, estAutre: typeof _estAutre === 'function' ? _estAutre(s) : '?', train: _seancesTrain().length, wktCardio: S.wkt && (S.wkt.cardio || S.wkt.cardioAvant) || null, dur: s.duree || s.duration || s.minutes || null }; })()`);
  t('B-CAUT T11 ⭐⭐⭐ NON-RÉGRESSION « AUTRE ACTIVITÉ » : sa tuile ouvre SA fiche (pas la feuille cardio), une marche de 30 min s\'enregistre comme ACTIVITÉ (jamais comptée comme séance d\'entraînement : 0 séance), sans toucher à la séance en cours',
    autre0.ov === true && autre0.cardio === false && autre.n === 1 && autre.estAutre === true && autre.train === 0 && !autre.wktCardio, J({ autre0, autre }));

  /* ═══════════ ⑧ VALIDER À VIDE · FERMER SANS ENREGISTRER · ROUVRIR PAR LA BARRE ═══════════ */
  await pg.evaluate(`(async () => { S.wkt = null; S.sessions = []; document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 300)); })()`);
  await pg.locator('#la-cardio').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 400);
  await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 500);   // « Enregistrer le cardio » SANS durée saisie
  const vide = await pg.evaluate(`(() => ({ n: S.sessions.length, ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')) }))()`);
  t('B-CAUT T12 ⭐⭐ « Enregistrer le cardio » SANS durée n\'enregistre RIEN (aucune séance vide dans l\'historique) et la feuille reste ouverte', vide.n === 0 && vide.ouverte === true, J(vide));
  await saisir(pg, { type: 'Rameur', duration: 25 });
  await pg.locator('#ov-cardio button[aria-label^="Fermer"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 450);
  const ferme = await pg.evaluate(`(() => ({ n: S.sessions.length, ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), cardio: S.wkt && S.wkt.cardio || null,
    carte: Array.from(document.querySelectorAll('#log-cardio-bar button[data-cardio-m]')).map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim()) }))()`);
  t('B-CAUT T13 ⭐⭐ « ✕ » ferme la feuille SANS enregistrer la séance (0 séance) : le cardio saisi (rameur, 25 min) reste NOTÉ dans la séance ouverte et la barre le montre en UNE carte (cardio seul : pas de « avant / après »)',
    ferme.n === 0 && ferme.ouverte === false && ferme.cardio && ferme.cardio.duration === 25 && ferme.carte.length === 1 && /25/.test(ferme.carte[0]) && !/avant|après/i.test(ferme.carte[0]), J(ferme));
  await pg.locator('#log-cardio-bar [data-cardio-m="seul"]').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 400);
  const rouvre = await pg.evaluate(`(() => ({ ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), bouton: ((document.getElementById('cardio-save-btn') || {}).textContent || '').trim() }))()`);
  await pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null); await attendre(pg, 900);
  const fin = await pg.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, exs: (s.exs || []).length, cardio: s.cardio || null }; })()`);
  t('B-CAUT T14 ⭐⭐ la carte de la barre ROUVRE la feuille (cardio seul, bouton « Enregistrer le cardio »), et ce bouton enregistre la séance cardio : 1 séance, 0 exercice, rameur 25 min',
    rouvre.ouverte === true && /Enregistrer le cardio/.test(rouvre.bouton) && fin.n === 1 && fin.exs === 0 && fin.cardio && fin.cardio.duration === 25 && fin.cardio.type === 'rameur', J({ rouvre, fin }));

  /* ═══════════ ⑨ UN VRAI JOUR DE PROGRAMME, CHARGÉ PAR `loadProgDay` ═══════════ */
  const rp = await pg.evaluate(`(async () => { try { S.wkt = null; S.sessions = []; document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
    S.programmes = [{ id: 'p-cardio-test', name: 'Prog test', days: [{ label: 'Jour A', exs: [{ name: 'Squat à la Barre', sets: [{ kg: 60, reps: 8, type: 'N' }, { kg: 60, reps: 8, type: 'N' }, { kg: 60, reps: 8, type: 'N' }] }], cardioAvant: { type: 'tapis', intensity: 'leger', duration: 5 } }] }]; const cle = () => JSON.stringify({ n: S.programmes[0].name, d: S.programmes[0].days.length, l: S.programmes[0].days[0].label, e: S.programmes[0].days[0].exs.map((x) => x.name), c: S.programmes[0].days[0].cardioAvant, a: S.programmes[0].days[0].cardio || null }); const p0 = cle();   // ce que le chargement ne doit pas toucher (il pose lui-même des identifiants, sans rien changer d'autre)
    goScreen('log'); renderLog(); loadProgDay(0, 0); await new Promise((r) => setTimeout(r, 800));
    const bar = Array.from(document.querySelectorAll('#log-cardio-bar button[data-cardio-m]')).map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim());
    return { exs: (S.wkt && S.wkt.exs || []).length, avant: S.wkt && S.wkt.cardioAvant || null, bar, lab: S.wkt && S.wkt.progLabel || null, prog: cle() === p0 }; } catch (e) { return { err: String(e && e.message || e) }; } })()`);
  t('B-CAUT T16 ⭐⭐ UN VRAI JOUR DE PROGRAMME chargé par `loadProgDay` : le cardio « avant » prévu par le programme arrive POSÉ dans la barre (5 min), « ＋ Cardio après » reste à ajouter, le programme lui-même n\'est pas modifié',
    !rp.err && rp.exs === 1 && rp.avant && rp.avant.duration === 5 && rp.bar.length === 2 && /5/.test(rp.bar[0]) && /Cardio après/.test(rp.bar[1]) && rp.prog === true, J(rp));

  /* ═══════════ ⑩ LACUNE n°1 relevée par N1 à la jonction (GO de Michel 22/12/2026) : UNE SÉANCE ABANDONNÉE PENDANT QUE LA FEUILLE CARDIO EST OUVERTE ═══════════
     `renderCardioBlock` ouvre la feuille si `_cardioOpen && S.wkt` ; `_cardioOpen` n'est remis à faux que par `closeCardioSheet` et `validerCardioSheet`. Ce que ce témoin PROUVE (mesuré, au doigt) : (1) la feuille ouverte COUVRE les commandes de sortie de la séance (⋯ : « Annuler la séance », « Terminer ») —
     elles ne sont pas atteignables tant qu'elle est ouverte, donc l'abandon ne peut pas survenir feuille ouverte par un geste ; (2) après la fermeture normale de la feuille, abandonner la séance puis en démarrer une NOUVELLE ne rouvre PAS la feuille d'office (R24) et le drapeau est retombé.
     ⚠️ LIMITE ÉCRITE (R30, NON corrigée dans ce lot) : un appel DIRECT de `clearWkt()` + confirmation pendant que la feuille est ouverte (aucun geste n'y mène) laisse `_cardioOpen` levé, et `renderLog` recrée une séance vide : la feuille resterait ouverte. Mesuré à la sonde du 22/12/2026 ; correctif possible en une ligne dans `clearWkt` (log.js), proposé à Michel, non appliqué. */
  await pg.evaluate(`(async () => { S.wkt = null; S.sessions = []; document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); _cardioOpen = false; _cardioSeul = false; })()`);
  await pg.evaluate(MUSCU(false));
  await pg.evaluate(`openCardioSheet('avant')`); await attendre(pg, 400);
  const ab0 = await pg.evaluate(`(() => { const sortie = Array.from(document.querySelectorAll('#s-log button')).filter((e) => /⋯|Terminer/.test(e.textContent || '') && e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { t: (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 14), atteignable: !!top && (top === e || e.contains(top)) }; });
    return { ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), drapeau: _cardioOpen, nSortie: sortie.length, atteignables: sortie.filter((x) => x.atteignable).length }; })()`);
  await pg.evaluate(`closeCardioSheet()`); await attendre(pg, 300);
  await pg.evaluate(`clearWkt()`); await attendre(pg, 300);
  await pg.evaluate(`confirmOk()`); await attendre(pg, 500);   // « Abandonner » : le même chemin que le bouton de la confirmation
  const ab1 = await pg.evaluate(`(() => ({ vide: (S.wkt && S.wkt.exs || []).length === 0, ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), drapeau: _cardioOpen, seul: _cardioSeul }))()`);
  await pg.evaluate(MUSCU(false)); await attendre(pg, 400);   // la séance SUIVANTE
  const ab2 = await pg.evaluate(`(() => ({ exs: (S.wkt && S.wkt.exs || []).length, ouverte: !!(document.getElementById('ov-cardio') && document.getElementById('ov-cardio').classList.contains('open')), drapeau: _cardioOpen }))()`);
  t('B-CAUT T17 ⭐⭐⭐ FEUILLE CARDIO ET ABANDON : feuille ouverte, les commandes de sortie de la séance (⋯, Terminer) ne sont PAS atteignables au doigt ; après sa fermeture, la séance est abandonnée puis une NOUVELLE démarre — la feuille ne se rouvre PAS d\'office et le drapeau est retombé (R24 : jamais en travers)',
    ab0.ouverte === true && ab0.drapeau === true && ab0.nSortie > 0 && ab0.atteignables === 0 && ab1.vide === true && ab1.ouverte === false && ab1.drapeau === false && ab1.seul === false && ab2.exs > 0 && ab2.ouverte === false && ab2.drapeau === false, J({ ab0, ab1, ab2 }));

  t('B-CAUT E aucune erreur JavaScript pendant tout le parcours', X.erreurs.length === 0, J(X.erreurs));
  await X.cx.close();
};
