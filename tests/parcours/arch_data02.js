/* ARCH-DATA-02 — DEUX ONGLETS : TERMINER UNE SÉANCE N'ÉCRASE JAMAIS CELLE QU'UN AUTRE ONGLET VIENT D'ENREGISTRER (BUGS.md §142).

   Le défaut (constaté sur master d519ce0d) : `finishWorkout()` écrit `ft4_sessions` en direct AVANT `persist()` ; le filet multi-onglets (`_ftAutreOnglet` → `_fusionnerAvecLeDisque`)
   ne s'exécute qu'au début de `persist()`, donc trop tard. Un onglet resté ouvert sur une liste périmée écrase la séance qu'un autre onglet venait d'enregistrer.
     E1 — l'onglet B (liste périmée) termine une séance après que l'onglet A en a terminé une : la séance de A doit survivre (mémoire de B ET disque) ;
     E2 — l'onglet A, resté périmé à son tour, en termine une 2ᵉ : celle de B survit (le filet joue dans les deux sens) ;
     E3 — l'écriture du drapeau « envoyée » APRÈS la synchro (`_ecrireSessionsLocal`, quelques secondes plus tard) n'écrase pas la séance qu'un autre onglet a écrite pendant l'attente ;
     E4 — la file de rattrapage (`_retrySheetQueue`) idem ;
     E5 — une séance SUPPRIMÉE (écriture déjà faite) n'est pas ressuscitée par l'absorption ; E0 — un seul onglet : rien ne change (une séance, une fois, aucun doublon).
   Les deux « onglets » sont deux pages d'un MÊME contexte de navigateur (même stockage, événements `storage` réels) : le plus proche d'un 2ᵉ onglet qu'on puisse conduire ici.
   NE COUVRE PAS : deux appareils (cloud), iOS/WebKit (Chromium seulement), le quota (voir B-AD06). */
const J = (x) => JSON.stringify(x);

const SEED = `(() => { S.sessions = [1, 2, 3, 4, 5].map((i) => ({ id: 1000 + i, ts: 1000 + i, date: '2026-01-0' + i, exs: [{ name: 'Squat', sets: [{ kg: 60, reps: 5, done: true }] }], progLabel: 'AD02-BASE' }));
  persist(); })()`;

const STUBS = `(() => {
  window.__calls = { sheets: 0 }; window.__lacher = null;
  window._cloudSyncSessions = function () {};
  window.syncSheets = async function () { window.__calls.sheets++; if (window.__attente) await window.__attente; return { ok: true }; };
})()`;

async function ouvrir(b, PORT) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pgA = await cx.newPage();
  pgA.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pgA.on('dialog', (d) => d.accept());
  await pgA.addInitScript(() => { if (sessionStorage.getItem('__ad2')) return; sessionStorage.setItem('__ad2', '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pgA.goto('http://localhost:' + PORT + '/index.html');
  await pgA.waitForTimeout(1300);
  await pgA.evaluate(SEED);
  const pgB = await cx.newPage();                                    // 2ᵉ onglet : même stockage, il lit les 5 séances de départ
  pgB.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pgB.on('dialog', (d) => d.accept());
  await pgB.goto('http://localhost:' + PORT + '/index.html');
  await pgB.waitForTimeout(1300);
  await pgA.evaluate(STUBS); await pgB.evaluate(STUBS);
  return { cx, pgA, pgB, erreurs };
}

const FIN = (marque, kg, reps) => `(async () => {
  S.wkt = { date: today(), startHour: 10, progLabel: '${marque}', exs: [{ name: 'Développé Couché', sets: [{ kg: ${kg || 80}, reps: ${reps || 6}, type: 'N', done: true, rm1: 0 }] }] };
  let erreurJs = null; try { await finishWorkout(); } catch (e) { erreurJs = String((e && e.message) || e); }
  return erreurJs; })()`;

const ETAT = `(() => { const L = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return 'illisible'; } };
  const nb = (l, m) => (Array.isArray(l) ? l.filter((s) => s && s.progLabel === m).length : -1);
  const d = L('ft4_sessions'), mem = S.sessions || [];
  const o = {}; ['AD02-A', 'AD02-B', 'AD02-A2', 'AD02-SUP'].forEach((m) => { o[m] = { disque: nb(d, m), memoire: nb(mem, m) }; });
  o.base = { disque: nb(d, 'AD02-BASE'), memoire: nb(mem, 'AD02-BASE') };
  o.total = { disque: d.length, memoire: mem.length };
  return o; })()`;

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-AD02. Deux onglets : terminer une séance n\'écrase jamais celle qu\'un autre onglet vient d\'enregistrer --');

  /* E0 — un seul onglet : rien ne change */
  {
    const X = await ouvrir(b, PORT);
    const err = await X.pgA.evaluate(FIN('AD02-A'));
    await X.pgA.waitForTimeout(300);
    const e = await X.pgA.evaluate(ETAT);
    t('B-AD02 E0 ⭐ un seul onglet : la séance est écrite UNE fois (6 séances sur le disque comme en mémoire), les 5 d\'avant sont intactes, aucune erreur de page',
      err === null && e['AD02-A'].disque === 1 && e['AD02-A'].memoire === 1 && e.base.disque === 5 && e.base.memoire === 5 && e.total.disque === 6 && e.total.memoire === 6 && X.erreurs.length === 0, J({ err, e, erreurs: X.erreurs }));
    await X.cx.close();
  }

  /* E1 / E2 — l'onglet resté périmé termine une séance, puis l'autre à son tour */
  {
    const X = await ouvrir(b, PORT);
    await X.pgA.evaluate(FIN('AD02-A'));
    await X.pgB.waitForTimeout(500);                                     // l'événement `storage` arrive dans B : sa liste est maintenant périmée
    await X.pgB.evaluate(FIN('AD02-B'));
    const eB = await X.pgB.evaluate(ETAT);
    t('B-AD02 E1 ⭐⭐⭐ l\'onglet B (liste périmée) termine sa séance APRÈS celle de A : la séance de A survit — sur le disque ET dans la mémoire de B (7 séances, chacune une fois), aucune des 5 d\'avant perdue',
      eB['AD02-A'].disque === 1 && eB['AD02-B'].disque === 1 && eB['AD02-A'].memoire === 1 && eB['AD02-B'].memoire === 1 && eB.base.disque === 5 && eB.total.disque === 7 && eB.total.memoire === 7, J(eB));
    await X.pgA.waitForTimeout(500);                                     // à son tour, A est périmé (il ne connaît pas B)
    await X.pgA.evaluate(FIN('AD02-A2'));
    const eA = await X.pgA.evaluate(ETAT);
    t('B-AD02 E2 ⭐⭐ puis l\'onglet A (devenu périmé) termine une 2ᵉ séance : celle de B survit aussi (8 séances sur le disque, A · A2 · B une fois chacune) — le filet joue dans les deux sens',
      eA['AD02-A'].disque === 1 && eA['AD02-A2'].disque === 1 && eA['AD02-B'].disque === 1 && eA.base.disque === 5 && eA.total.disque === 8 && eA['AD02-B'].memoire === 1, J(eA));
    t('B-AD02 E1b aucune erreur JavaScript dans les deux onglets', X.erreurs.length === 0, J(X.erreurs));
    await X.cx.close();
  }

  /* E3 — la marque « envoyée » écrite APRÈS la synchro ne doit pas écraser ce qu'un autre onglet a écrit pendant l'attente réseau */
  {
    const X = await ouvrir(b, PORT);
    await X.pgA.evaluate(() => { S.connected = true; S.url = 'http://localhost:1/x'; window.__attente = new Promise((r) => { window.__lacher = r; }); });
    const finA = X.pgA.evaluate(FIN('AD02-A'));                          // A part en synchro et ATTEND le réseau (séance déjà écrite en local, `synced:false`)
    await X.pgA.waitForFunction(() => window.__calls && window.__calls.sheets === 1, null, { timeout: 8000 });
    await X.pgB.waitForTimeout(500);
    await X.pgB.evaluate(FIN('AD02-B'));                                 // pendant ce temps, B termine la sienne
    await X.pgA.waitForTimeout(500);
    await X.pgA.evaluate(() => window.__lacher());                       // le réseau répond : A écrit la marque `synced:true`
    await finA;
    const e = await X.pgA.evaluate(ETAT);
    const sync = await X.pgA.evaluate(() => (S.sessions.find((s) => s.progLabel === 'AD02-A') || {}).synced);
    t('B-AD02 E3 ⭐⭐⭐ l\'écriture de la marque « envoyée » après la synchro N\'ÉCRASE PAS la séance que l\'onglet B a écrite pendant l\'attente (A et B chacune une fois sur le disque, 7 séances) ; la marque de A est bien posée',
      e['AD02-A'].disque === 1 && e['AD02-B'].disque === 1 && e.total.disque === 7 && sync === true, J({ e, sync }));
    await X.cx.close();
  }

  /* E4 — la file de rattrapage */
  {
    const X = await ouvrir(b, PORT);
    await X.pgA.evaluate(() => { S.url = 'http://localhost:1/x'; S.email = 'ad02@exemple.test';
      S.sessions[0].synced = false; persist(); });                       // une séance en attente d'envoi dans A
    await X.pgB.waitForTimeout(500);
    await X.pgB.evaluate(FIN('AD02-B'));                                 // B enregistre pendant ce temps
    await X.pgA.waitForTimeout(500);
    await X.pgA.evaluate(async () => { await _retrySheetQueue(); });
    const e = await X.pgA.evaluate(ETAT);
    const enAttente = await X.pgA.evaluate(() => JSON.parse(localStorage.getItem('ft4_sessions')).filter((s) => s.synced === false && s.progLabel !== 'AD02-B').length);   // la séance de B (écrite hors connexion) reste légitimement « en attente » : c'est la sienne, A ne la marque pas
    t('B-AD02 E4 ⭐⭐ la file de rattrapage écrit sa marque sans écraser la séance de l\'autre onglet (B présente une fois sur le disque, 6 séances) ; la séance de A (en attente) est bien marquée envoyée',
      e['AD02-B'].disque === 1 && e.total.disque === 6 && enAttente === 0, J({ e, enAttente }));
    await X.cx.close();
  }

  /* E6 — les RECORDS : l'onglet périmé part des records de l'autre onglet (sinon il pose une « première fois » plus faible par-dessus un record du même jour, et le record de A disparaît) */
  {
    const X = await ouvrir(b, PORT);
    await X.pgA.evaluate(FIN('AD02-A', 100, 5));                         // A pose un record (100 × 5)
    await X.pgB.waitForTimeout(500);
    await X.pgB.evaluate(FIN('AD02-B', 90, 5));                          // B, périmé, fait moins bien le même jour
    const r = await X.pgB.evaluate(() => { const d = JSON.parse(localStorage.getItem('ft4_prs') || '{}')['Développé Couché'] || {}; const m = (S.prs || {})['Développé Couché'] || {};
      return { disque: d.kg, memoire: m.kg, premiereDisque: !!d.premiere }; });
    t('B-AD02 E6 ⭐⭐ les records : l\'onglet B (périmé) fait MOINS bien que le record posé par A le même jour — le record de A (100 kg) reste sur le disque et en mémoire ; B n\'écrit pas une « première fois » à 90 kg par-dessus',
      r.disque === 100 && r.memoire === 100, J(r));
    await X.cx.close();
  }

  /* E5 — une séance SUPPRIMÉE (écriture déjà faite) n'est pas ressuscitée par l'absorption */
  {
    const X = await ouvrir(b, PORT);
    await X.pgA.evaluate(() => { _ftAutreOnglet = false; S.sessions = S.sessions.filter((s) => s.id !== 1003); persist(); });   // (le filet de `persist()` lui-même ressuscite une suppression quand un autre onglet a écrit entre-temps : limite connue de state.js, hors de ce lot — on l'éteint pour ne tester que la fin de séance)
    await X.pgA.evaluate(FIN('AD02-A'));
    const e = await X.pgA.evaluate(() => { const d = JSON.parse(localStorage.getItem('ft4_sessions')); return { total: d.length, supprimee: d.filter((s) => s.id === 1003).length, memoire: S.sessions.filter((s) => s.id === 1003).length }; });
    t('B-AD02 E5 ⭐ une séance supprimée dans cet onglet (écriture faite) n\'est PAS ressuscitée par la fin de séance suivante (5 séances = 4 d\'avant + la nouvelle ; la supprimée est absente du disque et de la mémoire)',
      e.total === 5 && e.supprimee === 0 && e.memoire === 0, J(e));
    await X.cx.close();
  }
};
