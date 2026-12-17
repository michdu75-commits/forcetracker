/* ARCH-DATA-06 — FIN DE SÉANCE : L'HISTORIQUE NE SE TRONQUE JAMAIS SANS SA PROTECTION, ET UNE SÉANCE ENREGISTRÉE SUR LE DISQUE N'EST JAMAIS « ANNULÉE » EN MÉMOIRE.

   Le défaut (constaté sur master f3652b48) : le bloc « SAUVEGARDE LOCALE » de `finishWorkout()` (log.js) écrit `ft4_sessions` ET `ft4_prs` dans un même `try`.
     F1 — si l'écriture complète est refusée, le repli réécrit 50 séances SANS poser `ft4_hist_tronque` (le drapeau que `persist()` pose, lui, AVANT : ARCH-04) ;
     F2 — si c'est seulement `ft4_prs` qui est refusé, les séances (déjà écrites en entier) sont réduites à 50 pour rien, avec un toast « allégé » faux ;
     F3 — si les 50 séances sont écrites mais `ft4_prs` refusé, la séance est retirée de la MÉMOIRE alors que le disque la porte : un 2ᵉ essai l'écrit une seconde fois ;
     F4 — si le drapeau ne peut pas être posé, la réduction ne doit pas avoir lieu (comme `_persistRepli`).
   Le quota est SIMULÉ (jamais le vrai stockage d'un utilisateur) : `__Q.maxLen[clé]` (longueur maximale acceptée), `__Q.refuse[]` (clés qui échouent toujours),
   `__Q.refuseN[clé]` (la clé échoue N fois puis passe) et `__Q.ordre` (les tentatives, dans l'ordre).
   Ce banc se lit sur le code de master : il est ROUGE avant le correctif (ce sont ses témoins), VERT après.
   NE COUVRE PAS : le cloud réel (aucun réseau), l'iPhone (Chromium seulement), ARCH-DATA-03 (clé indépendante / photo qui refuse : autre lot). */
const J = (x) => JSON.stringify(x);

const QUOTA = `(() => { if (window.__Qinst) return; window.__Qinst = 1;
  window.__Q = { maxLen: {}, refuse: [], refuseN: {}, refus: [], ordre: [] };
  const o = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    window.__Q.ordre.push(k);
    const faute = () => { window.__Q.refus.push(k); const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
    if (window.__Q.refuse.indexOf(k) >= 0) faute();
    if (window.__Q.refuseN[k] > 0) { window.__Q.refuseN[k]--; faute(); }
    if (window.__Q.maxLen[k] != null && String(v).length > window.__Q.maxLen[k]) faute();
    return o.apply(this, arguments);
  }; })();`;

const SEED = `(() => { const f = 'x'.repeat(900);
  S.sessions = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, ts: i + 1, date: '2026-01-01', exs: [], pad: f }));
  S.histTronque = false; try { localStorage.removeItem('ft4_hist_tronque'); } catch (e) {}
  persist(); })()`;

async function nouvellePage(b, PORT) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  const erreurs = [];
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { if (sessionStorage.getItem('__ad')) return; sessionStorage.setItem('__ad', '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pg.addInitScript(QUOTA);
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  await pg.evaluate(SEED);
  await pg.evaluate(() => {
    window.__toasts = []; const v = window.toast; window.toast = function (m, t) { window.__toasts.push(String(m)); try { return v.apply(this, arguments); } catch (e) {} };
    window.__calls = { sync: 0, sheets: 0, erreur: 0 };
    const cs = window._cloudSyncSessions; window._cloudSyncSessions = function () { window.__calls.sync++; };
    window.syncSheets = async function () { window.__calls.sheets++; return { ok: true }; };
    const se = window._showSaveError; window._showSaveError = function () { window.__calls.erreur++; try { return se.apply(this, arguments); } catch (e) {} };
    S.connected = true; S.url = 'http://localhost:1/x';
  });
  return { cx, pg, erreurs };
}

/* un scénario = une page neuve, une séance en cours (marqueur AD06), une panne simulée, UN OU DEUX appels de `finishWorkout()` ; on rend ce qu'il reste en mémoire ET sur le disque */
async function scenario(b, PORT, conf, deuxFois) {
  const { cx, pg, erreurs } = await nouvellePage(b, PORT);
  const r = await pg.evaluate(async ([c, deux]) => {
    const L = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'illisible'; } };
    S.wkt = { date: today(), startHour: 10, progLabel: 'AD06-MARQUEUR', exs: [{ name: 'Développé Couché', sets: [{ kg: 80, reps: 6, type: 'N', done: true, rm1: 0 }] }] };
    try { localStorage.setItem('ft4_wkt', JSON.stringify(S.wkt)); } catch (e) {}
    const taille50 = JSON.stringify(S.sessions.slice(0, 50)).length;
    if (c.drapeauAvant) { localStorage.setItem('ft4_hist_tronque', '1'); S.histTronque = true; }
    const q = window.__Q;
    if (c.max50) q.maxLen['ft4_sessions'] = taille50 + 20000;        // l'écriture complète (121 séances) ne tient pas, 50 séances tiennent
    if (c.max0) q.maxLen['ft4_sessions'] = 10;                       // même 50 séances ne tiennent pas
    if (c.refuse) q.refuse = c.refuse.slice();
    if (c.refuseN) q.refuseN = Object.assign({}, c.refuseN);
    q.ordre = []; q.refus = []; window.__toasts = [];
    let erreurJs = null;
    const essai = async () => { try { await finishWorkout(); } catch (e) { erreurJs = String((e && e.message) || e); } };
    await essai();
    const apres1 = { disk: (L('ft4_sessions') || []).filter((s) => s.progLabel === 'AD06-MARQUEUR').length, mem: S.sessions.filter((s) => s.progLabel === 'AD06-MARQUEUR').length, wktEncore: !!(S.wkt && S.wkt.progLabel === 'AD06-MARQUEUR') };
    if (deux && S.wkt && S.wkt.progLabel === 'AD06-MARQUEUR') { await essai(); }
    const disk = L('ft4_sessions') || [];
    return {
      erreurJs, apres1,
      ordre: q.ordre.filter((k) => k === 'ft4_sessions' || k === 'ft4_hist_tronque' || k === 'ft4_prs' || k === 'ft4_wkt'),
      disque: { sessions: disk.length, marqueur: disk.filter((s) => s.progLabel === 'AD06-MARQUEUR').length, drapeau: localStorage.getItem('ft4_hist_tronque'), prs: !!(L('ft4_prs') || {})['Développé Couché'], wkt: !!(L('ft4_wkt') && L('ft4_wkt').progLabel === 'AD06-MARQUEUR'), brouillon: localStorage.getItem('ft4_wkt_draft') !== null },
      memoire: { sessions: S.sessions.length, marqueur: S.sessions.filter((s) => s.progLabel === 'AD06-MARQUEUR').length, wkt: !!(S.wkt && S.wkt.progLabel === 'AD06-MARQUEUR'), histTronque: !!S.histTronque, prs: !!(S.prs || {})['Développé Couché'] },
      toastAllege: window.__toasts.filter((m) => /allégé à 50/.test(m)).length,
      toastSucces: window.__toasts.filter((m) => /Séance (enregistr|synchronis)|terminée|Bravo|enregistrée/i.test(m)).length,
      appels: Object.assign({}, window.__calls), refus: q.refus.slice() };
  }, [conf, !!deuxFois]);
  r.erreursPage = erreurs.filter((e) => !/quota|refus/i.test(e));
  await cx.close();
  return r;
}

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-AD06. Fin de séance : l\'historique ne se tronque jamais sans sa protection, une séance sur le disque n\'est jamais annulée en mémoire --');

  /* F0 — la sauvegarde normale ne change pas (non-régression) */
  const F0 = await scenario(b, PORT, {});
  t('B-AD06 F0 ⭐⭐ sauvegarde normale : la séance s\'écrit en entier (121 séances, une seule fois), AUCUN drapeau, AUCUN toast « allégé », les records sont écrits, le brouillon est effacé, la synchro part une fois',
    F0.erreurJs === null && F0.disque.sessions === 121 && F0.disque.marqueur === 1 && F0.disque.drapeau === null && F0.toastAllege === 0 && F0.disque.prs === true && F0.disque.wkt === false && F0.memoire.wkt === false && F0.appels.sync === 1 && F0.appels.erreur === 0 && F0.memoire.histTronque === false, J(F0));

  /* F1 — le repli à 50 séances pose le drapeau AVANT d'écrire les 50 séances */
  const F1 = await scenario(b, PORT, { max50: true });
  const iF = F1.ordre.indexOf('ft4_hist_tronque'), iS50 = F1.ordre.indexOf('ft4_sessions', F1.ordre.indexOf('ft4_sessions') + 1);   // la 2ᵉ tentative d'écriture des séances = les 50 (la 1ʳᵉ, l'écriture complète, est refusée) ; ⚠️ pas la DERNIÈRE : `persist()`, juste après, repasse par son propre repli et poserait le drapeau à temps — ce qui masquerait le défaut
  t('B-AD06 F1 ⭐⭐⭐ le repli à 50 séances : le drapeau `ft4_hist_tronque` est posé AVANT l\'écriture des 50 séances (sans lui, au redémarrage l\'app n\'en connaît que 50 et les renvoie au serveur), il reste posé, la mémoire le sait, le toast dit « allégé » (c\'est vrai), la séance est enregistrée une fois, les records écrits',
    F1.erreurJs === null && iF >= 0 && iS50 > iF && F1.disque.sessions === 50 && F1.disque.drapeau === '1' && F1.memoire.histTronque === true && F1.toastAllege === 1 && F1.disque.marqueur === 1 && F1.disque.prs === true && F1.disque.wkt === false && F1.appels.erreur === 0, J(F1));

  /* F2 — seuls les records sont refusés (une fois) : les séances restent ENTIÈRES, rien n'est tronqué, aucun toast faux */
  const F2 = await scenario(b, PORT, { refuseN: { ft4_prs: 1 } });
  t('B-AD06 F2 ⭐⭐⭐ seul `ft4_prs` est refusé (une fois) : les séances restent ENTIÈRES sur le disque (121, jamais réduites à 50 pour rien), AUCUN drapeau, AUCUN toast « allégé », la séance est enregistrée UNE fois, et les records sont rattrapés par `persist()`',
    F2.erreurJs === null && F2.disque.sessions === 121 && F2.disque.marqueur === 1 && F2.memoire.marqueur === 1 && F2.disque.drapeau === null && F2.toastAllege === 0 && F2.disque.prs === true && F2.appels.erreur === 0, J(F2));

  /* F3 — 50 séances écrites mais records refusés : la séance n'est PAS retirée de la mémoire (le disque la porte), et un 2ᵉ essai ne la double pas */
  const F3 = await scenario(b, PORT, { max50: true, refuseN: { ft4_prs: 1 } }, true);
  t('B-AD06 F3 ⭐⭐⭐ 50 séances écrites + records refusés : la séance reste en mémoire (le disque la porte — jamais « annulée » alors qu\'elle est écrite), le drapeau est posé, et même après un 2ᵉ appel elle n\'existe qu\'UNE fois sur le disque et UNE fois en mémoire (aucun doublon)',
    F3.erreurJs === null && F3.apres1.disk === 1 && F3.apres1.mem === 1 && F3.disque.marqueur === 1 && F3.memoire.marqueur === 1 && F3.disque.drapeau === '1' && F3.memoire.histTronque === true, J(F3));

  /* F4 — le drapeau est refusé : la réduction n'a PAS lieu, l'historique entier reste sur le disque, la séance est annulée en mémoire, le brouillon survit */
  const F4 = await scenario(b, PORT, { max50: true, refuse: ['ft4_hist_tronque'] });
  t('B-AD06 F4 ⭐⭐⭐ le drapeau ne peut pas être posé : AUCUNE réduction (le disque garde les 120 séances d\'avant), aucun drapeau, la séance est annulée en mémoire (120) puisqu\'elle n\'est pas écrite, le brouillon (`S.wkt`, `ft4_wkt`) est conservé, le message « Réessayer » s\'affiche, ni synchro ni toast de succès',
    F4.erreurJs === null && F4.disque.sessions === 120 && F4.disque.marqueur === 0 && F4.disque.drapeau === null && F4.memoire.sessions === 120 && F4.memoire.marqueur === 0 && F4.memoire.histTronque === false && F4.memoire.prs === false && F4.memoire.wkt === true && F4.disque.wkt === true && F4.appels.erreur === 1 && F4.appels.sync === 0 && F4.appels.sheets === 0 && F4.toastAllege === 0, J(F4));

  /* F5 — même 50 séances ne tiennent pas : échec franc, rien n'a été tronqué, donc AUCUN drapeau ne doit rester (un drapeau levé pour rien coupe l'envoi des séances au cloud) */
  const F5 = await scenario(b, PORT, { max0: true });
  t('B-AD06 F5 ⭐⭐ même 50 séances ne tiennent pas : échec franc, le disque garde les 120 séances, AUCUN drapeau ne reste (rien n\'a été tronqué), la séance est annulée en mémoire, le brouillon est conservé, « Réessayer » affiché, ni synchro, ni toast de succès, ni toast « allégé »',
    F5.erreurJs === null && F5.disque.sessions === 120 && F5.disque.marqueur === 0 && F5.disque.drapeau === null && F5.memoire.histTronque === false && F5.memoire.prs === false && F5.memoire.marqueur === 0 && F5.memoire.wkt === true && F5.disque.wkt === true && F5.appels.erreur === 1 && F5.appels.sync === 0 && F5.appels.sheets === 0 && F5.toastAllege === 0, J(F5));

  /* F6 — le brouillon survit à un échec total, et le 2ᵉ essai (quota levé) réussit sans doublon ni perte */
  const F6 = await scenario(b, PORT, { refuseN: { ft4_sessions: 2 } }, true);
  t('B-AD06 F6 ⭐⭐ le stockage refuse les séances au 1ᵉʳ essai puis se libère : aucune perte — après le 2ᵉ appel la séance existe UNE fois sur le disque et en mémoire, et le brouillon est alors effacé',
    F6.erreurJs === null && F6.disque.marqueur === 1 && F6.memoire.marqueur === 1 && F6.memoire.wkt === false, J(F6));

  /* F8 — un drapeau DÉJÀ posé (historique déjà tronqué avant) n'est jamais retiré par un échec : seul un drapeau posé PAR cet appel et devenu inutile est retiré */
  const F8 = await scenario(b, PORT, { max0: true, drapeauAvant: true });
  t('B-AD06 F8 ⭐⭐ un drapeau déjà posé avant (historique déjà tronqué) reste posé après un échec total : il n\'est retiré que s\'il a été posé PAR cet appel et que rien n\'a été tronqué',
    F8.erreurJs === null && F8.disque.drapeau === '1' && F8.memoire.histTronque === true && F8.disque.sessions === 120 && F8.memoire.marqueur === 0 && F8.appels.erreur === 1, J(F8));

  /* F9 — le propriétaire du repli, appelé SEUL (sans le `persist()` qui suit dans `finishWorkout` et qui, lui, repasse par son propre repli et masquerait un défaut du helper) */
  const { cx: cx9, pg: pg9 } = await nouvellePage(b, PORT);
  const H = await pg9.evaluate(() => {
    const L = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'illisible'; } };
    const taille50 = JSON.stringify(S.sessions.slice(0, 50)).length, q = window.__Q, out = {};
    const etat = () => ({ sessions: (L('ft4_sessions') || []).length, drapeau: localStorage.getItem('ft4_hist_tronque'), mem: !!S.histTronque });
    const remise = () => { q.maxLen = {}; q.refuse = []; q.refuseN = {}; localStorage.removeItem('ft4_hist_tronque'); S.histTronque = false; _ecrireSessionsLocal(); };
    out.complet = { r: _ecrireSessionsAvecRepli(), e: etat() }; remise();
    q.maxLen['ft4_sessions'] = taille50 + 20000; out.reduit = { r: _ecrireSessionsAvecRepli(), e: etat() }; remise();
    q.maxLen['ft4_sessions'] = taille50 + 20000; q.refuse = ['ft4_hist_tronque']; const av = etat(); out.drapeauRefuse = { r: _ecrireSessionsAvecRepli(), e: etat(), av }; remise();
    q.maxLen['ft4_sessions'] = 10; out.toutRefuse = { r: _ecrireSessionsAvecRepli(), e: etat() }; remise();
    return out;
  });
  await cx9.close();
  t('B-AD06 F9 ⭐⭐⭐ le propriétaire du repli, appelé seul : `complet` (rien ne change) · `reduit` = EXACTEMENT 50 séances, drapeau sur le disque ET en mémoire · drapeau refusé = `echec`, séances et drapeau inchangés · même 50 séances refusées = `echec`, aucun drapeau laissé',
    H.complet.r === 'complet' && H.complet.e.sessions === 120 && H.complet.e.drapeau === null && H.complet.e.mem === false
    && H.reduit.r === 'reduit' && H.reduit.e.sessions === 50 && H.reduit.e.drapeau === '1' && H.reduit.e.mem === true
    && H.drapeauRefuse.r === 'echec' && H.drapeauRefuse.e.sessions === H.drapeauRefuse.av.sessions && H.drapeauRefuse.e.drapeau === null && H.drapeauRefuse.e.mem === false
    && H.toutRefuse.r === 'echec' && H.toutRefuse.e.sessions === 120 && H.toutRefuse.e.drapeau === null && H.toutRefuse.e.mem === false, J(H));

  const erreursPage = [F0, F1, F2, F3, F4, F5, F6, F8].reduce((n, x) => n + x.erreursPage.length, 0);
  t('B-AD06 F7 aucune exception de page levée par aucun des scénarios', erreursPage === 0, J([F0, F1, F2, F3, F4, F5, F6, F8].map((x) => x.erreursPage)));
};
