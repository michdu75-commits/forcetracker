/* CARDIO — UNE SÉANCE CARDIO AUTONOME SE RÉCUPÈRE ENTIÈRE PAR LA SYNCHRONISATION DU PROFIL, ET NE FABRIQUE AUCUNE SÉRIE DANS GOOGLE SHEETS (consigne de Michel, 20/12/2026 : « Vérifier que les séances cardio autonomes sont
   intégralement récupérables via la synchronisation du profil, notamment après réinstallation ou changement d'appareil. Ne pas créer de fausses séries dans Google Sheets. »).
   Bloc : B-CAUT (témoins S1…S9 — le préfixe de la session n'est jamais renommé). Banc : tools/banc_cardio_synchro.js · contrôle négatif : tools/mut_cardio_synchro.py
   CONDUIT : le VRAI Code.js exécuté en local (vm Node, `serveur()` de nut_secu_p1.js) par ses vraies portes `doPost` (saveProfile, logSession) et `doGet` ; deux VRAIS navigateurs au stockage séparé (l'ancien téléphone, puis un téléphone NEUF) ;
     le geste de l'ancien téléphone est le vrai (tuile « Cardio » → feuille → « 🏁 Enregistrer le cardio ») ; la restauration du téléphone neuf est le vrai chemin (`_fetchRestoreRaw` puis `_applyRestoreData`, celui de « Restaurer »).
   OBSERVE : chaque requête envoyée au serveur (action, corps), chaque réponse, la liste des séances telle que STOCKÉE par le serveur (après sa vraie compression), la séance restaurée comparée à l'originale champ par champ (hors `synced`,
     un drapeau de transport), le nombre de lignes envoyées à Sheets, le journal du serveur.
   SIMULÉ : les services Google (propriétés en mémoire, Drive en mémoire) et — VOLONTAIREMENT — `SpreadsheetApp`, qui REFUSE : si le serveur tentait d'écrire une ligne dans le classeur, la réponse de `logSession` serait une erreur. Un « ok / 0 ligne » prouve donc
     que le classeur n'a pas été touché.
   NE COUVRE PAS : le vrai déploiement Apps Script, le vrai Google Sheets, Safari iOS, le bouton « Restaurer » au doigt (on appelle les deux fonctions qu'il appelle), la sauvegarde Drive de nuit. */
const J = (x) => JSON.stringify(x);
const P1 = require('./nut_secu_p1.js');

const EMAIL = 'cardio.synchro@example.test', CODE = '4321';
/* la même identité d'une séance, indépendante de l'ordre des clés et du drapeau de transport `synced` */
const canon = (v) => J((function tri(x) { if (Array.isArray(x)) return x.map(tri); if (x && typeof x === 'object') { const r = {}; Object.keys(x).filter((k) => k !== 'synced').sort().forEach((k) => { r[k] = tri(x[k]); }); return r; } return x; })(v));

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-CAUT (synchro). Cardio autonome : récupérable entier après réinstallation / autre appareil, aucune série fabriquée dans Sheets --');
  const X = P1.serveur();                                  // un serveur neuf : le vrai Code.js
  X.compte(EMAIL, { code: CODE });

  const ouvrir = async (nom) => {
    const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const st = { appels: [], reponses: [], horsligne: false, erreurs: [] };
    const rendre = (r, txt) => r.fulfill({ status: 200, contentType: 'application/json', body: txt });
    await cx.route(/supabase\.co|anthropic\.com/, (r) => r.abort());
    await cx.route(/workers\.dev/, (r) => rendre(r, J({ status: 'ok', reply: 'ok' })));
    await cx.route(/script\.google\.com/, async (r) => {
      const rq = r.request();
      if (/test=1/.test(rq.url())) return rendre(r, J({ status: 'online', version: '3.5' }));
      if (rq.method() === 'GET') { const q = {}; new URL(rq.url()).searchParams.forEach((v, k) => { q[k] = v; }); return rendre(r, X.get(q).t); }
      const corps = rq.postData() || ''; let c = {}; try { c = JSON.parse(corps); } catch (e) { /* corps non JSON */ }
      st.appels.push({ action: c.action, corps: c });
      if (st.horsligne) return r.abort('internetdisconnected');
      const rep = X.post(corps); st.reponses.push({ action: c.action, j: rep.j });
      return rendre(r, rep.t);
    });
    const pg = await cx.newPage();
    pg.on('pageerror', (e) => st.erreurs.push(String(e && e.message || e).slice(0, 160)));
    pg.on('dialog', (d) => d.accept());
    await pg.addInitScript((d) => { if (sessionStorage.getItem(d)) return; sessionStorage.setItem(d, '1'); localStorage.clear();
      localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); }, '__cs_' + nom);
    await pg.goto('http://localhost:' + PORT + '/index.html');
    await pg.waitForTimeout(1500);
    return { cx, pg, st };
  };
  const attendre = (pg, ms) => pg.waitForTimeout(ms || 300);
  const info = (m) => console.log('   INFO ' + m);
  const fin = async (X0) => { try { await X0.cx.close(); } catch (e) { /* fermé */ } };

  /* ═══════════ L'ANCIEN TÉLÉPHONE : une séance cardio SEULE, enregistrée au doigt ═══════════ */
  const A = await ouvrir('a');
  await A.pg.evaluate((p) => { S.email = p.email; S.connected = true; S.name = 'Testeur'; S.bw = 80; S.gender = 'H'; S.age = 35; _setAuthCode(p.code); persist(); }, { email: EMAIL, code: CODE });
  await A.pg.evaluate(`(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); })()`);
  await A.pg.locator('#la-cardio').click({ timeout: 3000 }).catch(() => null); await attendre(A.pg, 500);
  await A.pg.locator('#log-cardio button', { hasText: /^tapis$/i }).first().click({ timeout: 2500 }).catch(() => null);
  await A.pg.locator('#log-cardio button', { hasText: /^modéré$/i }).first().click({ timeout: 2500 }).catch(() => null);
  await A.pg.locator('#log-cardio input[oninput*="duration"]').first().fill('45', { timeout: 2500 }).catch(() => null); await attendre(A.pg, 200);
  await A.pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null);
  await attendre(A.pg, 3500);
  const local1 = await A.pg.evaluate(`(() => { const s = S.sessions[0] || null; return { n: S.sessions.length, s: s ? JSON.parse(JSON.stringify(s)) : null, genre: s ? _genreSeance(s) : null, rows: s ? _buildSyncRows(s) : null }; })()`);
  const seanceCardio = local1.s;

  t('B-CAUT S1 ⭐⭐ ANCIEN TÉLÉPHONE : le geste réel (tuile → feuille → « Enregistrer le cardio ») range UNE séance cardio sans exercice, avec son bloc (45 min, tapis, modéré), son `id`, ses calories et leur détail `calData.cardio` — ce que la synchronisation doit porter',
    local1.n === 1 && seanceCardio && (seanceCardio.exs || []).length === 0 && seanceCardio.cardio && seanceCardio.cardio.duration === 45 && seanceCardio.cardio.type === 'tapis' && seanceCardio.id != null
      && seanceCardio.calories > 0 && seanceCardio.calData && seanceCardio.calData.cardio > 0 && local1.genre === 'cardio', J({ n: local1.n, genre: local1.genre, cal: seanceCardio && seanceCardio.calories }));

  /* ── ce que le téléphone a ENVOYÉ ── */
  const envoisProfil = A.st.appels.filter((x) => x.action === 'saveProfile' && Array.isArray(x.corps.sessions) && x.corps.sessions.some((s) => seanceCardio && s.id === seanceCardio.id));
  const dansEnvoi = envoisProfil.length ? envoisProfil[envoisProfil.length - 1].corps.sessions.find((s) => s.id === seanceCardio.id) : null;
  t('B-CAUT S2 ⭐⭐⭐ L\'ENVOI DU PROFIL (`saveProfile`, le vrai chemin de la fin de séance) PORTE la séance cardio ENTIÈRE : même contenu champ par champ que la copie locale (bloc cardio, calories, détail, genre dérivé), sans qu\'aucun exercice n\'ait été inventé',
    !!dansEnvoi && canon(dansEnvoi) === canon(seanceCardio) && (dansEnvoi.exs || []).length === 0, J({ envois: envoisProfil.length, egal: !!dansEnvoi && canon(dansEnvoi) === canon(seanceCardio) }));

  /* ── ce que le SERVEUR a gardé (le vrai Code.js, la vraie compression) ── */
  const compte1 = X.lireCompte(EMAIL) || {};
  const stockee = (compte1.sessions || []).find((s) => seanceCardio && s.id === seanceCardio.id);
  t('B-CAUT S3 ⭐⭐⭐ LE SERVEUR (vrai Code.js) a STOCKÉ la séance cardio, une seule fois, identique à l\'originale (hors drapeau de transport) — il ne l\'écarte pas parce qu\'elle n\'a aucun exercice',
    !!stockee && canon(stockee) === canon(seanceCardio) && (compte1.sessions || []).filter((s) => seanceCardio && s.id === seanceCardio.id).length === 1, J({ n: (compte1.sessions || []).length, trouvee: !!stockee }));

  /* ── Google Sheets : AUCUNE série fabriquée ── */
  const envoisSheets = A.st.appels.filter((x) => x.action === 'logSession');
  const repSheets = A.st.reponses.filter((x) => x.action === 'logSession');
  const lignesEnvoyees = envoisSheets.reduce((n, x) => n + ((x.corps.rows || []).length), 0);
  t('B-CAUT S4 ⭐⭐⭐ GOOGLE SHEETS : la séance cardio ne fabrique AUCUNE série — le téléphone n\'envoie aucune ligne (`_buildSyncRows` rend 0 ligne), le serveur répond « ok · 0 », et comme `SpreadsheetApp` REFUSE dans ce banc, la réponse « ok » prouve que le classeur n\'a pas été touché',
    Array.isArray(local1.rows) && local1.rows.length === 0 && lignesEnvoyees === 0 && repSheets.length >= 1 && repSheets.every((x) => x.j && x.j.status === 'ok' && x.j.count === 0), J({ rows: local1.rows && local1.rows.length, envoyees: lignesEnvoyees, reponses: repSheets.map((x) => x.j) }));

  /* ═══════════ UNE SÉANCE DE MUSCULATION AVEC CARDIO AVANT ET APRÈS : les deux blocs voyagent, les séries seules vont au classeur ═══════════ */
  await A.pg.evaluate(`(async () => {
    const sets = (n) => Array.from({ length: n }, () => ({ kg: 60, reps: 8, type: 'N', done: true, at: 90 }));
    S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 1800000, exs: [ { name: 'Squat à la Barre', sets: sets(3) }, { name: 'Développé Couché', sets: sets(2) } ] };
    _expandedEx = 0; goScreen('log'); try { renderLog(); } catch (e) {}
    setCardioField('type', 'velo', 'avant'); setCardioField('intensity', 'leger', 'avant'); setCardioField('duration', 10, 'avant');
    setCardioField('type', 'tapis', 'apres'); setCardioField('intensity', 'modere', 'apres'); setCardioField('duration', 15, 'apres');
    terminerSeance(); await new Promise((r) => setTimeout(r, 600)); document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); })()`);
  await attendre(A.pg, 3000);
  const local2 = await A.pg.evaluate(`(() => { const s = S.sessions.find((x) => (x.exs || []).length); return { n: S.sessions.length, s: s ? JSON.parse(JSON.stringify(s)) : null, rows: s ? _buildSyncRows(s) : null }; })()`);
  const seanceMuscu = local2.s;
  const lignesMuscu = (local2.rows || []);
  t('B-CAUT S4b ⭐⭐ GOOGLE SHEETS, séance de MUSCULATION avec cardio avant et après : exactement UNE ligne par série FAITE (5), jamais une ligne « cardio » — le cardio voyage dans le profil, pas dans le classeur',
    local2.n === 2 && lignesMuscu.length === 5 && lignesMuscu.every((r) => r.exercise === 'Squat à la Barre' || r.exercise === 'Développé Couché') && seanceMuscu && seanceMuscu.cardioAvant && seanceMuscu.cardio, J({ n: local2.n, lignes: lignesMuscu.length, exos: Array.from(new Set(lignesMuscu.map((r) => r.exercise))) }));

  const compte2 = X.lireCompte(EMAIL) || {};
  const idsServeur = (compte2.sessions || []).map((s) => s.id);
  t('B-CAUT S3b ⭐⭐ APRÈS la 2ᵉ séance, le serveur porte les DEUX séances (cardio seul + musculation avec cardio avant/après), chacune identique à l\'originale : la 2ᵉ n\'écrase pas la 1ʳᵉ',
    (compte2.sessions || []).length === 2 && !!seanceMuscu && idsServeur.indexOf(seanceCardio.id) >= 0 && idsServeur.indexOf(seanceMuscu.id) >= 0
      && canon((compte2.sessions || []).find((s) => s.id === seanceCardio.id)) === canon(seanceCardio) && canon((compte2.sessions || []).find((s) => s.id === seanceMuscu.id)) === canon(seanceMuscu), J({ ids: idsServeur }));
  await fin(A);

  /* ═══════════ UN TÉLÉPHONE NEUF (réinstallation / autre appareil) : stockage VIDE, l'e-mail et le code perso, la vraie restauration ═══════════ */
  const B = await ouvrir('b');
  const avant = await B.pg.evaluate(`(S.sessions || []).length`);
  const rest = await B.pg.evaluate(async (p) => {
    S.email = p.email; _setAuthCode(p.code);
    const data = await _fetchRestoreRaw(p.email);          // le vrai appel de « Restaurer » (loadProfile, avec le code perso)
    _applyRestoreData(data);                                // la vraie application (union des séances, drapeaux, persist)
    return { statut: data && data.status, nCloud: (data.sessions || []).length, n: (S.sessions || []).length, sessions: JSON.parse(JSON.stringify(S.sessions || [])) };
  }, { email: EMAIL, code: CODE });
  await attendre(B.pg, 600);
  const cB = rest.sessions.find((s) => s.id === seanceCardio.id), mB = rest.sessions.find((s) => seanceMuscu && s.id === seanceMuscu.id);
  t('B-CAUT S5 ⭐⭐⭐ TÉLÉPHONE NEUF : avant la restauration il n\'y avait AUCUNE séance ; après `_fetchRestoreRaw` + `_applyRestoreData` (le chemin de « Restaurer »), les DEUX séances sont là, la séance cardio IDENTIQUE à l\'originale champ par champ (bloc cardio, calories, détail, id) — intégralement récupérée',
    avant === 0 && rest.statut === 'ok' && rest.n === 2 && !!cB && canon(cB) === canon(seanceCardio) && !!mB && canon(mB) === canon(seanceMuscu), J({ avant, statut: rest.statut, n: rest.n, cardioIdentique: !!cB && canon(cB) === canon(seanceCardio), muscuIdentique: !!mB && canon(mB) === canon(seanceMuscu) }));

  const lecture = await B.pg.evaluate((id) => { const s = S.sessions.find((x) => x.id === id); let rendu = null; try { renderHome(); rendu = 'ok'; } catch (e) { rendu = String(e && e.message || e); }
    let prog = null; try { renderProgress(); prog = 'ok'; } catch (e) { prog = String(e && e.message || e); }
    return { genre: _genreSeance(s), train: _seancesTrain().length, autre: _estAutre(s), recente: !!_derniereSeance(function (x) { return x.id === id; }), cardioKcal: s && s.calData && s.calData.cardio, rendu, prog }; }, seanceCardio.id);
  t('B-CAUT S6 ⭐⭐ APRÈS RESTAURATION, la séance cardio est RECONNUE comme telle : genre « cardio » (dérivé de sa structure, rien de stocké), comptée comme séance d\'entraînement, ≠ « Autre activité », ses calories sont les mêmes, et l\'Accueil et Progrès s\'affichent sans erreur',
    lecture.genre === 'cardio' && lecture.autre === false && lecture.train === 2 && lecture.recente === true && lecture.cardioKcal === seanceCardio.calData.cardio && lecture.rendu === 'ok' && lecture.prog === 'ok' && B.st.erreurs.length === 0, J({ lecture, erreurs: B.st.erreurs }));

  /* ── le téléphone neuf ne fabrique RIEN dans le classeur : ni à la restauration, ni à la reprise de la file ── */
  await B.pg.evaluate(`(async () => { try { await _retrySheetQueue(); } catch (e) {} })()`); await attendre(B.pg, 1200);
  const sheetsB = B.st.appels.filter((x) => x.action === 'logSession');
  const lignesB = sheetsB.reduce((l, x) => l.concat(x.corps.rows || []), []);
  const drapeaux = await B.pg.evaluate(`S.sessions.map((s) => ({ id: s.id, synced: s.synced, exs: (s.exs || []).length }))`);
  info('téléphone neuf, après la reprise de la file : ' + sheetsB.length + ' requête(s) vers le classeur, ' + lignesB.length + ' ligne(s) ; drapeaux des séances restaurées = ' + J(drapeaux));
  t('B-CAUT S7 ⭐⭐⭐ TÉLÉPHONE NEUF : la reprise de la file de synchronisation ne fabrique JAMAIS de fausse série — aucune ligne « cardio », et toute ligne envoyée est une vraie série FAITE d\'un exercice de la séance de musculation (le constat S7b dit ce qui repart, et pourquoi)',
    lignesB.every((r) => r.exercise === 'Squat à la Barre' || r.exercise === 'Développé Couché') && sheetsB.every((x) => [0, 5].indexOf((x.corps.rows || []).length) >= 0), J({ requetes: sheetsB.map((x) => (x.corps.rows || []).length), exos: Array.from(new Set(lignesB.map((r) => r.exercise))) }));
  /* ⚠️ NOTE POUR LE FUTUR CORRECTEUR DE R-DOUBLON-SHEETS (22/12/2026, GO de Michel ; aucun comportement ni libellé changé) : S7b FIGE le défaut connu — les séances de MUSCULATION restaurées « pas encore synchronisées » repartent vers le classeur (5 lignes chacune).
     Le jour où R-DOUBLON est corrigé (idempotence par clé `sid#k`, audit du 20/12), ce témoin ROUGIRA : c'est ATTENDU (R30). Il faudra alors le réécrire SUR DÉCISION (le nombre de lignes redescend, et la ligne « cardio : jamais une ligne » reste vraie), jamais l'effacer en silence ni le « faire passer ». */
  t('B-CAUT S7b ⭐ CONSTAT MESURÉ (rien n\'est corrigé ici) : la séance CARDIO restaurée ne coûte jamais une ligne au classeur, quel que soit son drapeau `synced` ; seules les séances de MUSCULATION restaurées « pas encore synchronisées » repartent (réserve R-DOUBLON, hors périmètre cardio)',
    drapeaux.length === 2 && lignesB.length === ((drapeaux.filter((x) => x.exs > 0 && x.synced === false).length) * 5), J({ drapeaux, lignes: lignesB.length }));

  /* ── et il peut ENREGISTRER à son tour sans rien écraser ── */
  await B.pg.evaluate(`(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); })()`);
  await B.pg.locator('#la-cardio').click({ timeout: 3000 }).catch(() => null); await attendre(B.pg, 500);
  await B.pg.locator('#log-cardio button', { hasText: /^v[ée]lo$/i }).first().click({ timeout: 2500 }).catch(() => null);
  await B.pg.locator('#log-cardio input[oninput*="duration"]').first().fill('30', { timeout: 2500 }).catch(() => null); await attendre(B.pg, 200);
  await B.pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null);
  await attendre(B.pg, 3500);
  const compte3 = X.lireCompte(EMAIL) || {};
  const ids3 = (compte3.sessions || []).map((s) => s.id);
  t('B-CAUT S8 ⭐⭐ TÉLÉPHONE NEUF PUIS NOUVELLE SÉANCE CARDIO : le serveur porte maintenant TROIS séances aux identifiants distincts, les deux premières intactes (rien écrasé, rien dupliqué), et le classeur n\'a toujours reçu aucune ligne cardio',
    (compte3.sessions || []).length === 3 && new Set(ids3).size === 3 && canon(compte3.sessions.find((s) => s.id === seanceCardio.id)) === canon(seanceCardio) && canon(compte3.sessions.find((s) => s.id === seanceMuscu.id)) === canon(seanceMuscu)
      && B.st.appels.filter((x) => x.action === 'logSession').slice(sheetsB.length).every((x) => (x.corps.rows || []).length === 0), J({ ids: ids3 }));
  await fin(B);

  /* ═══════════ RÉSEAU COUPÉ À LA FIN DE SÉANCE : la séance cardio reste LOCALE (`synced:false`), puis repart entière au retour du réseau ═══════════ */
  const C = await ouvrir('c');
  await C.pg.evaluate((p) => { S.email = p.email; S.connected = true; S.name = 'Testeur'; S.bw = 80; S.gender = 'H'; S.age = 35; _setAuthCode(p.code); persist(); }, { email: EMAIL, code: CODE });
  C.st.horsligne = true;
  await C.pg.evaluate(`(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); })()`);
  await C.pg.locator('#la-cardio').click({ timeout: 3000 }).catch(() => null); await attendre(C.pg, 500);
  await C.pg.locator('#log-cardio button', { hasText: /^marche$/i }).first().click({ timeout: 2500 }).catch(() => null);
  await C.pg.locator('#log-cardio input[oninput*="duration"]').first().fill('20', { timeout: 2500 }).catch(() => null); await attendre(C.pg, 200);
  await C.pg.locator('#cardio-save-btn').click({ timeout: 2500 }).catch(() => null);
  await attendre(C.pg, 3500);
  const horsLigne = await C.pg.evaluate(`(() => { const s = S.sessions[0] || null; return { n: S.sessions.length, synced: s ? s.synced : null, s: s ? JSON.parse(JSON.stringify(s)) : null }; })()`);
  const enLigneAvant = (X.lireCompte(EMAIL).sessions || []).length;
  t('B-CAUT S9a ⭐⭐⭐ RÉSEAU COUPÉ : la séance cardio est GARDÉE sur le téléphone (zéro perte, règle d\'or n°3), marquée « pas encore synchronisée » (`synced:false`), et le serveur n\'a rien reçu (3 séances en ligne avant, 3 après)',
    horsLigne.n === 1 && horsLigne.synced === false && !!horsLigne.s && (horsLigne.s.exs || []).length === 0 && enLigneAvant === 3, J({ horsLigne: { n: horsLigne.n, synced: horsLigne.synced }, enLigneAvant }));
  C.st.horsligne = false; C.st.appels.length = 0;
  await C.pg.evaluate(`(async () => { try { await _retrySheetQueue(); } catch (e) {} try { _cloudSync(); } catch (e) {} })()`); await attendre(C.pg, 3500);
  const compte4 = X.lireCompte(EMAIL) || {};
  const nx = (compte4.sessions || []).filter((s) => horsLigne.s && s.id === horsLigne.s.id);
  const sheetsC = C.st.appels.filter((x) => x.action === 'logSession');
  t('B-CAUT S9 ⭐⭐⭐ RETOUR DU RÉSEAU : la file de reprise puis la synchronisation du profil envoient la séance cardio ENTIÈRE, une seule fois (4 séances en ligne), identique à la locale, et la reprise vers le classeur n\'envoie QUE zéro ligne (« ok · 0 »)',
    (compte4.sessions || []).length === 4 && nx.length === 1 && canon(nx[0]) === canon(horsLigne.s) && sheetsC.every((x) => (x.corps.rows || []).length === 0)
      && C.st.reponses.filter((x) => x.action === 'logSession').every((x) => x.j && x.j.status === 'ok' && x.j.count === 0) && C.st.erreurs.length === 0, J({ en_ligne: (compte4.sessions || []).length, copies: nx.length, sheets: sheetsC.length, erreurs: C.st.erreurs }));
  await fin(C);
};
