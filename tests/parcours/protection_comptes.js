/* ═══════════════════════════════════════════════════════════════════════════════════════════
   🔒 PROT-A — UN TÉLÉPHONE QUI CONTIENT DÉJÀ DES DONNÉES REFUSE TOUT AUTRE COMPTE, À TOUTES LES PORTES (24/12/2026)
   Blocs : B-PC.
   CONDUIT : la vraie app (démarrage, inscription, « Restaurer mes données », « COMMENCER », Profil → Restaurer, champ
   « Email Admin », « Restaurer depuis mon email », fenêtre « reconnecter », cookie et IndexedDB de secours, fenêtre
   « Protéger mon compte ») contre le VRAI Code.js exécuté localement (vm Node), stockage en mémoire, Gmail simulé
   (seule exception : la réponse « compte verrouillé » de PC-25 est imposée par le harnais).
   OBSERVE : chaque requête serveur (action, adresse), TOUT le stockage (localStorage, cookie, IndexedDB), le message
   affiché, les séances et les données serveur. ⛔ 0 appel réel, adresses fictives (@example.com).
   DEUX FENÊTRES : seulement la LECTURE (une vieille fenêtre ne contourne pas le refus). NE COUVRE PAS : Safari iOS,
   l'ÉCRITURE d'une vieille fenêtre par `persist()` (non modifié), le vrai déploiement Apps Script, un téléphone rempli
   SANS aucune adresse (non protégé, limite écrite), « Profil → Restaurer » pendant que le serveur est muet (rien n'est réservé :
   limite écrite), le secours IndexedDB réel (inerte aujourd'hui).
   Banc : tools/banc_protection_comptes.js · contrôle négatif : tools/mut_protection_comptes.py
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-PC. PROT-A — un téléphone rempli n\'accepte que son propre compte ═══');
  const js = x => JSON.stringify(x).slice(0, 600);
  const A = 'alice.a@example.com', Acap = 'Alice.A@Example.com', B = 'bob.b@example.com', T1 = 'typo.t@example.com', T2 = 'nina.n@example.com';
  const seances = (n, base) => Array.from({ length: n }, (_, i) => ({ id: base + i, ts: base + i, date: '2026-09-' + String(1 + (i % 28)).padStart(2, '0'), volume: 400,
    exs: [{ name: 'Squat à la Barre', sets: [{ kg: 60, reps: 5, type: 'N', done: true }] }] }));

  // ── Le VRAI Code.js, en local (même patron que auth_cloud_closure) ──
  const serveur = (o) => {
    const props = Object.assign({}, o.props || {}), db = {}, mails = [];
    const ctx = { console: { log() {}, warn() {}, error() {} }, JSON, Date, Math, Object, Array, String, Number, parseInt, isFinite, RegExp, Error,
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
      Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
        computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map(x => x > 127 ? x - 256 : x), formatDate: () => '20261006' },
      Session: { getScriptTimeZone: () => 'Europe/Paris' }, Logger: { log() {} },
      GmailApp: { sendEmail: (to, subj) => { const m = String(subj).match(/\d{6}/); mails.push({ to, code: m ? m[0] : '' }); } },
      ContentService: { createTextOutput: t2 => ({ t: t2, setMimeType() { return this; } }), MimeType: { JSON: 1 } } };
    vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'Code.js'), 'utf8'), ctx);
    ctx.__db = db;
    vm.runInContext('loadUserData_=function(e){return __db[e]?JSON.parse(JSON.stringify(__db[e])):null};saveUserData_=function(e,d){__db[e]=JSON.parse(JSON.stringify(d))};', ctx);
    const poserCode = (e, code) => { const salt = '0123456789abcdef'; props['auth_' + e] = salt + '$' + ctx._sha256hex_(salt + '|' + code); };
    Object.keys(o.comptes || {}).forEach(e => { const c = o.comptes[e]; db[e] = { profile: { name: c.nom, bw: c.bw || 70 }, sessions: seances(c.n, c.base), prs: {} };
      if (c.code) poserCode(e, c.code); });
    Object.keys(o.codes || {}).forEach(e => poserCode(e, o.codes[e]));   // code posé SANS profil : le seul « introuvable » possible en lecture stricte
    return { ctx, db, props, mails };
  };

  const toutesErreurs = [];
  const ouvrir = async (o) => {
    const srv = serveur(o);
    const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' });
    if (o.cookie) await cx.addCookies([{ name: 'ft_email', value: encodeURIComponent(o.cookie), url: 'http://localhost:' + PORT }]);
    const st = { envois: [], miroir: [], reels: 0 };
    await cx.route(/supabase\.co|anthropic\.com/, r => { st.reels++; return r.abort(); });
    await cx.route(/workers\.dev/, r => { try { const c = JSON.parse(r.request().postData() || '{}'); if (c.action === 'cloudSave') st.miroir.push({ sonde: !!(c.data || {}).sonde, email: String((c.data || {}).email || '').toLowerCase() }); } catch (e) {}
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok","reply":"ok"}' }); });
    await cx.route(/script\.google\.com/, async r => {
      if (/test=1/.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"online"}' });
      let c = {}; try { c = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const em = String(c.email || '').trim().toLowerCase();
      const H = { loadProfile: 'handleLoadProfilePost_', saveProfile: 'handleSaveProfile_', sendConfirmCode: 'handleSendConfirmCode_', verifyConfirmCode: 'handleVerifyConfirmCode_',
        setAccessCode: 'handleSetAccessCode_', issueTokenByCode: 'handleIssueTokenByCode_', authStatus: 'handleAuthStatus_' }[c.action];
      let body = '{"status":"ok"}';
      if (o.muet && c.action === 'loadProfile' && o.muet.includes(em)) return r.abort();   // serveur muet (réseau)
      if (o.forcer && c.action === 'loadProfile' && o.forcer[em]) body = JSON.stringify(o.forcer[em]);   // réponse imposée (compte verrouillé)
      else if (H) { try { body = srv.ctx[H](c).t; } catch (e) { body = JSON.stringify({ status: 'error', error: 'harnais:' + e.message }); } }
      else if (c.action === 'logSession') body = '{"status":"ok","count":1}';
      if (c.action !== 'test') { let s = ''; try { s = JSON.parse(body).status; } catch (e) {} st.envois.push({ action: c.action, email: em, rep: s }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body });
    });
    const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => { errs.push(x.message); toutesErreurs.push(x.message.slice(0, 120)); });
    const init = o.stock ? o.stock(srv) : {};
    await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_pc'))return; sessionStorage.setItem('_pc','1'); localStorage.clear();
      const D=${JSON.stringify(init)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
    if (o.avant) await pg.addInitScript(o.avant);
    await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(o.attente || 2800);
    return { cx, pg, st, srv, errs };
  };

  /* ── Photo COMPLÈTE du téléphone (localStorage, cookie, IndexedDB) : « aucune trace » se mesure sur tout, pas sur trois clés. ── */
  const photo = pg => pg.evaluate(() => new Promise(fin => {
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    let fait = false; const rendre = idb => { if (fait) return; fait = true; fin({ ls, cookie: document.cookie, idb, email: S.email || '', nb: (S.sessions || []).length }); };
    try { const q = indexedDB.open('ft_meta', 1);
      q.onupgradeneeded = e => { e.target.result.createObjectStore('meta', { keyPath: 'key' }); };
      q.onsuccess = e => { try { const g = e.target.result.transaction('meta').objectStore('meta').get('email'); g.onsuccess = () => rendre(g.result ? g.result.value : null); g.onerror = () => rendre(null); } catch (x) { rendre(null); } };
      q.onerror = () => rendre(null); setTimeout(() => rendre(null), 1500);
    } catch (x) { rendre(null); }
  }));
  const ecart = (a, z) => { const k = new Set([...Object.keys(a.ls), ...Object.keys(z.ls)]); const d = [...k].filter(x => a.ls[x] !== z.ls[x]);
    if (a.cookie !== z.cookie) d.push('cookie'); if (a.idb !== z.idb) d.push('idb'); if (a.email !== z.email) d.push('S.email'); if (a.nb !== z.nb) d.push('nbSéances'); return d; };
  /* Refus attendu : on apprend d'abord ce qui bouge TOUT SEUL (2 photos sans rien faire), puis on agit, puis on compare. */
  const tenter = async (X, geste, arg, attente) => {
    /* La synchro de démarrage est différée de 4 s et laisse une trace technique (date du dernier envoi miroir) : on attend qu'elle soit
       passée, sinon elle serait prise pour un effet du geste (témoin PC-00 : sans geste, rien ne bouge). */
    await X.pg.waitForFunction(() => performance.now() > 6500, null, { timeout: 20000 });
    const p1 = await photo(X.pg); await X.pg.waitForTimeout(1200); const p2 = await photo(X.pg);
    const bouge = ecart(p1, p2), t0 = X.st.envois.length;
    await X.pg.evaluate(geste, arg); await X.pg.waitForTimeout(400);
    const msg = await X.pg.evaluate(() => ['toast', 'restore-status', 'ob-email-msg', 'reconnect-status']
      .map(id => { const e = document.getElementById(id); return id + ':' + (e ? e.textContent.replace(/\s+/g, ' ').trim() : ''); }).join(' | '));
    await X.pg.waitForTimeout(attente || 2400);
    const p3 = await photo(X.pg);
    return { avant: p2, apres: p3, diff: ecart(p2, p3).filter(k => !bouge.includes(k)), envois: X.st.envois.slice(t0), msg };
  };
  const REFUS = /Ce téléphone contient déjà les données de a…@…, elles restent en place/;
  const refusNet = (r, porte) => r.envois.filter(v => v.email === B).length === 0 && r.diff.length === 0
    && new RegExp(porte + ':[^|]*' + REFUS.source).test(r.msg) && !new RegExp(porte + ':[^|]*alice\\.a@').test(r.msg);
  const det = r => js({ diff: r.diff, envois: r.envois.map(v => v.action + ':' + v.email + ':' + v.rep), msg: r.msg.slice(0, 260) });

  // Téléphone d'Alice, REMPLI (5 séances) et connecté (jeton A)
  const telA = (extra) => srv => Object.assign({ ft4_ob2: '1', ft4_email: A, ft4_name: 'Alice', ft4_authcode: '111111', ft4_devtoken: srv.ctx._jetonPoser_(A, 'tel'), ft4_devtoken_compte: A,
    ft4_sessions: JSON.stringify(seances(5, 100)), ft4_guide_shown: '1', ft4_wn_seen: '999' }, extra || {});
  // Rempli SANS séance (repas et pesées) : le cas où l'ancien code posait une « attente » même pour le bon compte
  const repas = JSON.stringify([{ id: 'f1', date: '2026-09-20', name: 'Riz', kcal: 200, p: 4, g: 44, l: 1, qty: 150, unit: 'g' }]);
  const pesees = JSON.stringify([{ date: '2026-09-20', kg: 70 }]);
  const telRepas = (extra) => () => Object.assign({ ft4_ob2: '1', ft4_email: A, ft4_name: 'Alice', ft4_foodlog: repas, ft4_wlog: pesees, ft4_guide_shown: '1', ft4_wn_seen: '999' }, extra || {});
  const COMPTES = { [A]: { nom: 'Alice', n: 8, base: 100, code: '111111' }, [B]: { nom: 'Bob', n: 8, base: 500 } };
  const restaurerProfil = m => { openRestoreAccount(); document.getElementById('restore-email-inp').value = m; doRestoreAccount(); };

  /* ═══════════ PC-01 — INSCRIPTION NEUVE : JAMAIS refusée (les réponses de l'inscription ne « remplissent » pas le téléphone) ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES });   // lecture stricte : défaut de Code.js
    await X.pg.evaluate(() => { obGoTo(3); obSetGender('F'); document.getElementById('ob-name').value = 'Nina'; obNext(4);
      obSetGoal(Object.keys(_OB_GOALS)[0]); obNext(2); obSetLevel(Object.keys(_OB_LEVELS)[0]); obNext(6); obToggleInjury('genou'); obNext(7);
      obSetPlace('salle'); obSetTime('60'); obSetFreq('3'); obNext(5); });
    await X.pg.waitForTimeout(600);
    const commencer = async m => { await X.pg.evaluate(x => { document.getElementById('ob-email-final').value = x; obCheckEmailAndFinish(); }, m); await X.pg.waitForTimeout(1800); };
    await commencer(T1); await commencer(T2);   // faute de frappe, puis correction
    const m2 = await X.pg.evaluate(() => document.getElementById('ob-email-msg').textContent);
    const q = X.st.envois.filter(v => v.action === 'loadProfile').map(v => v.email);
    await X.pg.evaluate(() => obContinuerSansEmail()); await X.pg.waitForTimeout(900);
    const e = await X.pg.evaluate(() => ({ ob2: localStorage.getItem('ft4_ob2'), email: S.email || '', notes: (S.healthProfile || {}).notes || '' }));
    t('PC-01 inscription neuve (santé + entraînement remplis) : adresse fausse puis corrigée, jamais refusée, puis « continuer sans email » → inscription faite',
      q.includes(T1) && q.includes(T2) && !/contient déjà/.test(m2) && e.ob2 === '1' && !e.email && /genou/.test(e.notes), js({ q, m2: m2.slice(0, 80), e }));
    const rempli = await X.pg.evaluate(() => (typeof _telephoneRempli === 'function' ? _telephoneRempli() : 'fonction absente'));   // absente = rouge, pas un plantage
    t('PC-01c après la VRAIE inscription (prénom, sexe, objectif, niveau, zone fragile, entraînement), le téléphone n\'est pas « rempli »', rempli === false, js({ rempli }));
    /* … même après avoir visité tous les onglets puis enregistré : aucun écran ne doit « remplir » un nouveau venu tout seul. */
    await X.pg.evaluate(async () => { for (const s of ['home', 'progress', 'log', 'nutrition', 'coach', 'setup']) { const n = document.getElementById('nb-' + s); if (n) n.click(); await new Promise(f => setTimeout(f, 250)); } });
    await X.pg.waitForTimeout(800);
    const onglets = await X.pg.evaluate(() => { persist(); return typeof _telephoneRempli === 'function' ? _telephoneRempli() : 'fonction absente'; });
    t('PC-01d … et après avoir visité tous les onglets puis enregistré, il n\'est toujours pas « rempli »', onglets === false, js({ onglets }));
    await X.cx.close();
  }
  /* ═══════════ PC-12b — rempli SANS aucun compte : le champ Admin accepte une adresse (rien à protéger contre) ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES, stock: () => ({ ft4_ob2: '1', ft4_name: 'Alice', ft4_sessions: JSON.stringify(seances(5, 100)), ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    const saisir = m => X.pg.evaluate(v => { const i = document.getElementById('email-inp'); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); }, m);
    await saisir('bob.b@exa');
    const faux = await X.pg.evaluate(() => S.email || '');
    await saisir(A);
    const r = await X.pg.evaluate(() => ({ email: S.email, champ: document.getElementById('email-inp').value, n: (S.sessions || []).length }));
    t('PC-12b rempli sans compte : le champ Admin refuse une adresse incomplète et accepte une adresse valide, les séances restent', !faux && r.email === A && r.champ === A && r.n === 5, js({ faux, r }));
    await X.cx.close();
  }
  /* ═══════════ PC-01b — téléphone VIDE : un autre compte reste restaurable (changement de téléphone, réinstallation) et le champ Admin marche ═══════════ */
  {
    const X = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: () => ({ ft4_ob2: '1', ft4_email: A, ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    await X.pg.evaluate(() => { localStorage.removeItem('ft4_sessions'); S.sessions = []; S.prs = {}; });
    await X.pg.evaluate(m => { const i = document.getElementById('email-inp'); i.value = m; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, B);
    const champ = await X.pg.evaluate(() => S.email);
    await X.pg.evaluate(restaurerProfil, B); await X.pg.waitForTimeout(2200);
    const e = await X.pg.evaluate(() => ({ email: S.email, n: (S.sessions || []).length }));
    t('PC-01b téléphone vide : le champ Admin accepte une autre adresse complète et Profil → Restaurer charge ce compte (8 séances)', champ === B && e.email === B && e.n === 8, js({ champ, e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }
  /* ═══════════ PC-00 — LE TÉMOIN DE LA MESURE : sans aucun geste, la photo du téléphone ne change pas ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telA() });
    const r = await tenter(X, () => {});
    t('PC-00 contrôle de la mesure : sans geste, aucune différence et aucune requête', r.diff.length === 0 && r.envois.length === 0, det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-02 — Profil → Restaurer un AUTRE compte (sans code) sur un téléphone rempli ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telA() });
    const r = await tenter(X, restaurerProfil, B);
    t('PC-02 ⛔⛔ Profil → Restaurer un autre compte : refusé, AUCUNE requête à son nom, aucune trace (stockage, cookie, IndexedDB), message avec adresse masquée', refusNet(r, 'restore-status'), det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-02b — autre compte PROTÉGÉ : son code n'est jamais mémorisé, ses données ne se mélangent pas ═══════════ */
  {
    const X = await ouvrir({ comptes: { [A]: COMPTES[A], [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } }, stock: srv => { const s = telA()(srv); delete s.ft4_authcode; return s; } });
    const r = await tenter(X, async m => { openRestoreAccount(); document.getElementById('restore-email-inp').value = m; await doRestoreAccount();
      let c = document.getElementById('restore-code-inp');
      if (!c) { c = document.createElement('input'); c.id = 'restore-code-inp'; document.getElementById('restore-status').appendChild(c); }
      c.value = '222222'; _restoreSubmitCode(); }, B);
    t('PC-02b ⛔⛔ autre compte protégé : code JAMAIS mémorisé, 0 requête, aucune donnée mélangée', r.envois.filter(v => v.email === B).length === 0 && r.diff.length === 0 && !r.apres.ls.ft4_authcode && r.apres.nb === 5, det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-03 — champ « Email Admin » : saisie abandonnée puis autre compte validé, puis « Restaurer depuis mon email » ═══════════ */
  {
    const X = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: telA() });
    await X.pg.evaluate(() => { const i = document.getElementById('email-inp'); i.value = 'bob.b@exa'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await X.pg.waitForTimeout(900); await X.pg.reload(); await X.pg.waitForTimeout(2800);
    const a = await X.pg.evaluate(() => ({ email: S.email, ls: localStorage.getItem('ft4_email') }));
    t('PC-03 ⛔⛔ champ Email Admin : une saisie abandonnée au milieu ne change RIEN (l\'ancienne adresse reste après réouverture)', a.email === A && a.ls === A, js(a));
    const r = await tenter(X, m => { const i = document.getElementById('email-inp'); i.value = m; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, B);
    const champ = await X.pg.evaluate(() => document.getElementById('email-inp').value);
    t('PC-03b ⛔⛔ champ Email Admin : une autre adresse validée est refusée et le champ revient à la sienne', r.diff.length === 0 && r.envois.filter(v => v.email === B).length === 0 && champ === A && REFUS.test(r.msg), js({ champ, x: det(r) }));
    const r2 = await tenter(X, m => { document.getElementById('email-inp').value = m; restoreFromEmail(); }, B);
    t('PC-03c ⛔⛔ « Restaurer depuis mon email » avec une autre adresse dans le champ (sans validation de saisie) : refusé, 0 requête, aucune trace', r2.diff.length === 0 && r2.envois.filter(v => v.email === B).length === 0 && REFUS.test(r2.msg), det(r2));
    const r3 = await tenter(X, () => { const i = document.getElementById('email-inp'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
    const champ3 = await X.pg.evaluate(() => document.getElementById('email-inp').value);
    t('PC-03d ⛔ champ Email Admin vidé : refusé aussi (vider, c\'est changer de compte), l\'adresse revient', r3.diff.length === 0 && champ3 === A && REFUS.test(r3.msg), js({ champ3, x: det(r3) }));
    await X.cx.close();
  }
  /* ═══════════ PC-04 / PC-05 / PC-05b — les deux écrans d'INSCRIPTION sur un téléphone rempli (sans « ft4_ob2 ») ═══════════ */
  {
    const sansOb = extra => srv => { const s = telA(extra)(srv); delete s.ft4_ob2; return s; };
    const X = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: sansOb() });
    const r = await tenter(X, m => { obShowRestore(); document.getElementById('ob-email').value = m; obDoRestore(); }, B);
    t('PC-04 ⛔⛔ inscription « Restaurer mes données » avec un autre compte : refusé, 0 requête, aucune trace', r.envois.filter(v => v.email === B).length === 0 && r.diff.length === 0 && REFUS.test(r.msg), det(r));
    const r2 = await tenter(X, m => { obGoTo(5); document.getElementById('ob-email-final').value = m; obCheckEmailAndFinish(); }, B);
    t('PC-05 ⛔⛔ inscription « COMMENCER » avec un autre compte : refusé, 0 requête, aucune trace', r2.envois.filter(v => v.email === B).length === 0 && r2.diff.length === 0 && /ob-email-msg:[^|]*contient déjà/.test(r2.msg), det(r2));
    await X.pg.evaluate(() => obContinuerSansEmail()); await X.pg.waitForTimeout(1200);
    const e = await X.pg.evaluate(() => ({ email: S.email, ob2: localStorage.getItem('ft4_ob2'), n: (S.sessions || []).length }));
    t('PC-05a après le refus, « continuer sans email » termine l\'inscription SANS effacer le compte du téléphone', e.email === A && e.ob2 === '1' && e.n === 5, js(e));
    await X.cx.close();
    const Y = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: sansOb() });
    const r3 = await tenter(Y, m => { document.getElementById('ob-email-final').value = m; finishOnboarding(); }, B);
    t('PC-05b ⛔⛔ fin d\'inscription recevant un autre compte : le profil (dont la santé) n\'est JAMAIS envoyé à son nom, l\'adresse reste', r3.envois.filter(v => v.email === B).length === 0 && r3.apres.email === A && r3.apres.ls.ft4_email === A, det(r3));
    await Y.cx.close();
    const Z = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: sansOb({ ft4_restau_attendue: '1' }) });
    await Z.pg.evaluate(() => obContinuerSansEmail()); await Z.pg.waitForTimeout(1200);
    const z = await Z.pg.evaluate(() => ({ email: S.email, ls: localStorage.getItem('ft4_email'), att: localStorage.getItem('ft4_restau_attendue') || '', n: (S.sessions || []).length }));
    t('PC-05c son compte « en attente » sur un téléphone rempli : « continuer sans email » NE l\'efface PAS et l\'attente tombe', z.email === A && z.ls === A && !z.att && z.n === 5, js(z));
    await Z.cx.close();
  }
  /* ═══════════ PC-06 / PC-06b — fenêtre « reconnecter » et restauration silencieuse (adresse perdue, jeton d'Alice) ═══════════ */
  {
    const X = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: srv => { const s = telA()(srv); delete s.ft4_email; return s; } });
    const r = await tenter(X, m => { document.getElementById('reconnect-email-inp').value = m; window.doReconnect(); }, B);
    t('PC-06 ⛔⛔ « Retrouver mes données » avec un autre compte : refusé, 0 requête, aucune donnée mélangée', refusNet(r, 'reconnect-status') && r.apres.nb === 5, det(r));
    const r2 = await tenter(X, m => _silentCloudRestore(m), B);
    t('PC-06b ⛔⛔ la restauration silencieuse refuse elle aussi un autre compte (chemin IndexedDB)', r2.envois.filter(v => v.email === B).length === 0 && r2.diff.length === 0 && r2.apres.nb === 5, det(r2));
    await X.cx.close();
  }
  /* ═══════════ PC-07 — cookie de secours d'un AUTRE compte ═══════════ */
  {
    const X = await ouvrir({ cookie: B, props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: srv => { const s = telA()(srv); delete s.ft4_email; return s; }, attente: 3400 });
    const e = await photo(X.pg);
    t('PC-07 ⛔⛔ cookie de secours d\'un autre compte : pas adopté au démarrage (ni adresse, ni attente, ni requête)', !e.ls.ft4_email && !e.ls.ft4_restau_attendue && e.email === '' && X.st.envois.filter(v => v.email === B).length === 0 && e.nb === 5,
      js({ ls: e.ls.ft4_email || '', att: e.ls.ft4_restau_attendue || '', envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    const r = await tenter(X, restaurerProfil, B);
    t('PC-07b ⛔⛔ adresse perdue mais jeton d\'Alice : le compte reste Alice, Profil → Restaurer un autre compte est refusé, 0 requête', refusNet(r, 'restore-status') && r.apres.nb === 5, det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-08 — secours IndexedDB (aujourd'hui inerte : `_getEmailFromIDB` rend toujours null) : on le SIMULE réparé ═══════════ */
  {
    const faux = `(()=>{ const vrai=indexedDB.open.bind(indexedDB); indexedDB.open=function(n,v){ if(n!=='ft_meta') return vrai(n,v);
      const req={}; setTimeout(()=>{ req.onsuccess&&req.onsuccess({target:{result:{transaction:()=>({objectStore:()=>({get:()=>{const g={};setTimeout(()=>g.onsuccess&&g.onsuccess({result:{key:'email',value:${JSON.stringify(B)}}}),0);return g;},put:()=>{},delete:()=>{}})})}}}); },0); return req; }; })();`;
    const X = await ouvrir({ avant: faux, props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES,
      stock: srv => ({ ft4_ob2: '1', ft4_name: 'Alice', ft4_foodlog: repas, ft4_wlog: pesees, ft4_devtoken: srv.ctx._jetonPoser_(A, 'tel'), ft4_devtoken_compte: A, ft4_guide_shown: '1', ft4_wn_seen: '999' }), attente: 3400 });
    const e = await X.pg.evaluate(() => ({ email: S.email || '', ls: localStorage.getItem('ft4_email') || '' }));
    t('PC-08 ⛔ secours IndexedDB simulé réparé avec un autre compte : pas adopté, 0 requête à son nom', !e.email && !e.ls && X.st.envois.filter(v => v.email === B).length === 0, js({ e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }
  /* ═══════════ PC-09 / PC-09b / PC-10 — « compte introuvable » n'efface RIEN sur un téléphone rempli ═══════════ */
  {
    const X = await ouvrir({ comptes: { [B]: COMPTES[B] }, codes: { [A]: '111111' }, stock: telA({ ft4_restau_attendue: '1' }), attente: 3400 });
    const e = await photo(X.pg);
    const nf = X.st.envois.some(v => v.action === 'loadProfile' && v.email === A && v.rep === 'not_found');
    t('PC-09 ⛔⛔ « introuvable » au démarrage, téléphone rempli et jeton d\'Alice : adresse gardée (ft4_email, cookie, IndexedDB), attente levée, rien d\'effacé',
      nf && e.email === A && e.ls.ft4_email === A && /ft_email=/.test(e.cookie) && e.idb === A && !e.ls.ft4_restau_attendue && e.nb === 5,
      js({ nf, email: e.email, ls: e.ls.ft4_email, cookie: e.cookie.slice(0, 60), idb: e.idb, att: e.ls.ft4_restau_attendue || '' }));
    await X.cx.close();
    const Y = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: { [B]: COMPTES[B] }, stock: () => ({ ft4_ob2: '1', ft4_email: A, ft4_name: 'Alice', ft4_restau_attendue: '1', ft4_sessions: JSON.stringify(seances(5, 100)), ft4_guide_shown: '1', ft4_wn_seen: '999' }), attente: 3400 });
    const f = await photo(Y.pg);
    t('PC-09b ⛔ « introuvable » sans preuve (pas de jeton) : adresse gardée et attente GARDÉE (rien ne part à son nom)', f.email === A && f.ls.ft4_email === A && f.ls.ft4_restau_attendue === '1' && Y.st.envois.every(v => v.action !== 'saveProfile' && v.action !== 'logSession'),
      js({ email: f.email, ls: f.ls.ft4_email, att: f.ls.ft4_restau_attendue || '', envois: Y.st.envois.map(v => v.action + ':' + v.rep) }));
    await Y.cx.close();
    const Z = await ouvrir({ comptes: { [B]: COMPTES[B] }, codes: { [A]: '111111' }, stock: telA() });
    await Z.pg.evaluate(() => { _restauPoser(); }); await Z.pg.evaluate(m => _silentCloudRestore(m), A); await Z.pg.waitForTimeout(600);
    const g = await photo(Z.pg);
    const nf2 = Z.st.envois.some(v => v.action === 'loadProfile' && v.email === A && v.rep === 'not_found');
    t('PC-10 ⛔⛔ restauration silencieuse « introuvable » sur un téléphone rempli : l\'adresse n\'est pas effacée, le jeton prouve le compte → attente levée', nf2 && g.email === A && g.ls.ft4_email === A && !g.ls.ft4_restau_attendue, js({ nf2, email: g.email, ls: g.ls.ft4_email || '', att: g.ls.ft4_restau_attendue || '' }));
    await Z.cx.close();
  }
  /* ═══════════ PC-18 — état HÉRITÉ de l'ancienne version (jeton d'Alice, adresse d'un autre en attente) : rien de l'autre n'est appliqué ═══════════ */
  {
    const X = await ouvrir({ props: { LECTURE_STRICTE: 'off' }, comptes: COMPTES, stock: telA({ ft4_email: B, ft4_restau_attendue: '1', ft4_sessions: '[]', ft4_foodlog: repas }), attente: 3600 });
    const e = await X.pg.evaluate(() => ({ n: (S.sessions || []).length, nom: S.name, repas: (S.foodLog || []).length }));
    t('PC-18 ⛔⛔ adresse d\'un autre héritée « en attente » : ses données ne sont PAS appliquées au démarrage et rien ne part à son nom',
      e.n === 0 && e.nom === 'Alice' && e.repas === 1 && X.st.envois.every(v => !(v.email === B && (v.action === 'saveProfile' || v.action === 'logSession'))), js({ e, envois: X.st.envois.map(v => v.action + ':' + v.email + ':' + v.rep) }));
    await X.cx.close();
  }
  /* ═══════════ PC-11 — MON compte reste restaurable (même écrit avec des majuscules), sans perte ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telA() });
    await X.pg.evaluate(restaurerProfil, Acap); await X.pg.waitForTimeout(2200);
    const e = await X.pg.evaluate(() => ({ email: (S.email || '').toLowerCase(), ids: (S.sessions || []).map(s => s.id), att: localStorage.getItem('ft4_restau_attendue') || '' }));
    t('PC-11 mon compte (majuscules) : restauration réussie, 8 séances, aucune des 5 locales perdue, aucune attente', e.email === A && e.ids.length === 8 && [100, 101, 102, 103, 104].every(i => e.ids.includes(i)) && !e.att,
      js({ e, envois: X.st.envois.map(v => v.action + ':' + v.rep) }));
    await X.cx.close();
    const Y = await ouvrir({ comptes: COMPTES, stock: srv => { const s = telA()(srv); delete s.ft4_ob2; return s; } });
    await Y.pg.evaluate(m => { obShowRestore(); document.getElementById('ob-email').value = m; obDoRestore(); }, Acap); await Y.pg.waitForTimeout(2200);
    const f = await Y.pg.evaluate(() => ({ email: (S.email || '').toLowerCase(), n: (S.sessions || []).length }));
    t('PC-11b mon compte par l\'écran d\'inscription (majuscules) : restauration réussie, 8 séances', f.email === A && f.n === 8, js({ f, envois: Y.st.envois.map(v => v.action + ':' + v.rep) }));
    await Y.cx.close();
  }
  /* ═══════════ PC-12 — rempli SANS compte : une faute de frappe ne bloque pas l'adresse corrigée ═══════════ */
  {
    const X = await ouvrir({ comptes: COMPTES, stock: () => ({ ft4_ob2: '1', ft4_name: 'Alice', ft4_sessions: JSON.stringify(seances(3, 100)), ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    await X.pg.evaluate(restaurerProfil, T1); await X.pg.waitForTimeout(1800);
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(1800);
    const st = await X.pg.evaluate(() => (document.getElementById('restore-status') || {}).textContent || '');
    const e = await X.pg.evaluate(() => ({ email: S.email, n: (S.sessions || []).length }));
    t('PC-12 rempli sans compte : adresse fausse puis bonne adresse → pas de refus, la bonne adresse est interrogée', X.st.envois.some(v => v.action === 'loadProfile' && v.email === A) && !/contient déjà/.test(st) && e.n === 3, js({ st: st.slice(0, 90), e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }
  /* ═══════════ PC-13 / PC-13b — MON compte, saisie ABANDONNÉE (code demandé puis fenêtre fermée) : aucune trace ═══════════ */
  {
    for (const [nom, comptes] of [['PC-13 sans code', { [A]: { nom: 'Alice', n: 8, base: 100 } }], ['PC-13b avec code', { [A]: COMPTES[A] }]]) {
      const X = await ouvrir({ comptes, stock: telRepas() });
      const r = await tenter(X, async m => { openRestoreAccount(); document.getElementById('restore-email-inp').value = m; await doRestoreAccount(); document.getElementById('ov-restore-account').classList.remove('open'); }, A);
      t(nom + ' : mon compte, demande de preuve puis abandon → aucune trace (pas d\'attente, rien de changé, sauvegarde non suspendue)', r.diff.filter(k => k !== 'ft4_auth_refus').length === 0 && !r.apres.ls.ft4_restau_attendue && !r.apres.ls.ft4_restau_compte, det(r));   // aucun compte noté hors récupération, même écrit dès le démarrage (invisible à la photo « avant/après »)
      await X.cx.close();
    }
  }
  /* ═══════════ PC-14 — les champs « code » de l'inscription n'écrasent pas le code mémorisé pour un autre compte ═══════════ */
  {
    const X = await ouvrir({ comptes: { [A]: COMPTES[A], [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } }, stock: srv => { const s = telA()(srv); delete s.ft4_ob2; return s; } });
    const r = await tenter(X, m => { obShowRestore(); document.getElementById('ob-email').value = m; const c = document.createElement('input'); c.id = 'ob-code-inp'; c.value = '222222'; document.getElementById('ob-1-restore').appendChild(c); _obSubmitCode(); }, B);
    t('PC-14 ⛔ code de l\'écran « Restaurer » avec un autre compte : le code mémorisé ne change pas, 0 requête', r.apres.ls.ft4_authcode === '111111' && r.diff.length === 0 && r.envois.filter(v => v.email === B).length === 0, det(r));
    const r2 = await tenter(X, m => { obGoTo(5); document.getElementById('ob-email-final').value = m; const d = document.createElement('input'); d.id = 'ob-code-final'; d.value = '222222'; document.getElementById('ob-email-msg').appendChild(d); document.getElementById('ob-email-msg').style.display = ''; _obCodeFinal(); }, B);
    t('PC-14b ⛔ code de l\'écran « COMMENCER » avec un autre compte : le code mémorisé ne change pas, 0 requête', r2.apres.ls.ft4_authcode === '111111' && r2.diff.length === 0 && r2.envois.filter(v => v.email === B).length === 0, det(r2));
    await X.cx.close();
  }
  /* ═══════════ PC-15 — MON compte, rempli sans séance : « Protéger et récupérer » continue de RÉCUPÉRER les séances ═══════════ */
  {
    const X = await ouvrir({ comptes: { [A]: { nom: 'Alice', n: 8, base: 100 } }, stock: telRepas() });
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(1800);
    const bouton = await X.pg.$('#restore-status button');
    if (bouton) await bouton.click();
    await X.pg.waitForTimeout(900);
    const send = await X.pg.$('#protect-send-btn'); if (send) await send.click(); await X.pg.waitForTimeout(800);
    const m = X.srv.mails[X.srv.mails.length - 1] || { code: '' };
    if (await X.pg.$('#protect-emailcode')) { await X.pg.fill('#protect-emailcode', m.code); await X.pg.fill('#protect-newcode', '333333'); await X.pg.click('#protect-activate-btn'); }
    await X.pg.waitForTimeout(3500);
    const e = await X.pg.evaluate(() => ({ n: (S.sessions || []).length, repas: (S.foodLog || []).length, att: localStorage.getItem('ft4_restau_attendue') || '' }));
    t('PC-15 mon compte, téléphone avec repas seulement : « Protéger et récupérer » ramène les 8 séances, garde le repas, lève l\'attente', e.n === 8 && e.repas === 1 && !e.att,
      js({ e, bouton: !!bouton, code: !!m.code, envois: X.st.envois.map(v => v.action + ':' + v.rep), errs: X.errs }));
    await X.cx.close();
  }
  /* La preuve complète (bouton, code reçu par mail, nouveau code perso) — partagée par les scénarios suivants. */
  const prouver = async X => {
    const send = await X.pg.$('#protect-send-btn'); if (send) await send.click(); await X.pg.waitForTimeout(800);
    const m = X.srv.mails[X.srv.mails.length - 1] || { code: '' };
    if (await X.pg.$('#protect-emailcode')) { await X.pg.fill('#protect-emailcode', m.code); await X.pg.fill('#protect-newcode', '333333'); await X.pg.click('#protect-activate-btn'); }
    await X.pg.waitForTimeout(3500);
  };
  const sansObRepas = () => { const s = telRepas()(); delete s.ft4_ob2; return s; };
  /* Comme une personne : « Continuer sans installer » si l'écran d'installation est affiché, puis « Oui, je restaure mes données ». */
  const versRestaurer = async X => { await X.pg.evaluate(() => { if (document.getElementById('ob-0').classList.contains('ob-active')) obGoTo(1); }); await X.pg.waitForTimeout(600);
    await X.pg.click('#ob-1-choice button.btn-red'); await X.pg.waitForTimeout(300); };
  /* ═══════════ PC-13c / PC-15b — MON compte par l'écran d'INSCRIPTION sur un téléphone rempli ═══════════ */
  {
    const X = await ouvrir({ comptes: { [A]: { nom: 'Alice', n: 8, base: 100 } }, stock: sansObRepas });
    await versRestaurer(X);
    const r = await tenter(X, async m => { document.getElementById('ob-email').value = m; await obDoRestore(); }, A);
    t('PC-13c mon compte par l\'inscription « Restaurer mes données », preuve demandée puis abandon → aucune trace, sauvegarde non suspendue', r.diff.filter(k => k !== 'ft4_auth_refus').length === 0 && !r.apres.ls.ft4_restau_attendue, det(r));
    await X.cx.close();
    const Y = await ouvrir({ comptes: { [A]: { nom: 'Alice', n: 8, base: 100 } }, stock: sansObRepas });
    await versRestaurer(Y);
    await Y.pg.evaluate(async m => { document.getElementById('ob-email').value = m; await obDoRestore(); }, A);
    await Y.pg.waitForTimeout(600);
    const bouton = await Y.pg.$('#ob-code-wrap button'); if (bouton) await bouton.click(); await Y.pg.waitForTimeout(900);
    await prouver(Y);
    const e = await Y.pg.evaluate(() => ({ n: (S.sessions || []).length, repas: (S.foodLog || []).length, att: localStorage.getItem('ft4_restau_attendue') || '' }));
    t('PC-15b mon compte par l\'inscription, preuve complète : les 8 séances reviennent, le repas reste, attente levée', e.n === 8 && e.repas === 1 && !e.att, js({ e, bouton: !!bouton, envois: Y.st.envois.map(v => v.action + ':' + v.rep) }));
    await Y.cx.close();
  }
  /* ═══════════ PC-19 — DEUX FENÊTRES : une vieille fenêtre (vide) restée ouverte, l'autre a rempli le téléphone ═══════════ */
  {
    const X = await ouvrir({ comptes: { [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } } });   // fenêtre 1 : téléphone vide, écran d'inscription
    const p2 = await X.cx.newPage(); p2.on('pageerror', x => toutesErreurs.push(x.message.slice(0, 120)));
    await p2.goto('http://localhost:' + PORT + '/index.html'); await p2.waitForTimeout(2600);
    await p2.evaluate(([m, s]) => { S.email = m; S.name = 'Alice'; S.sessions = s; persist(); localStorage.setItem('ft4_ob2', '1'); }, [A, seances(5, 100)]);   // fenêtre 2 : Alice s'inscrit et s'entraîne
    await p2.waitForFunction(() => performance.now() > 9000, null, { timeout: 30000 });   // sa synchro différée est passée : elle ne sera pas prise pour un effet du geste
    await versRestaurer(X);
    const r = await tenter(X, async m => { document.getElementById('ob-email').value = m; await obDoRestore(); }, B);
    t('PC-19 ⛔ vieille fenêtre restée ouverte : « Restaurer » un autre compte est refusé (la règle lit ce qui est écrit sur le téléphone, pas seulement la fenêtre)', refusNet(r, 'toast'), det(r));
    await X.pg.evaluate(c => { const i = document.getElementById('ob-code-inp') || (() => { const z = document.createElement('input'); z.id = 'ob-code-inp'; document.getElementById('ob-1-restore').appendChild(z); return z; })(); i.value = c; _obSubmitCode(); }, '222222');
    await X.pg.waitForTimeout(4500);
    const d = await X.pg.evaluate(() => ({ email: localStorage.getItem('ft4_email'), ids: JSON.parse(localStorage.getItem('ft4_sessions') || '[]').map(s => s.id) }));
    const chezBob = (X.srv.db[B].sessions || []).map(s => s.id);
    t('PC-19b ⛔ et le code de Bob saisi dans la vieille fenêtre ne mélange rien : les séances d\'Alice ne partent pas chez Bob, le téléphone reste celui d\'Alice',
      d.email === A && d.ids.length === 5 && d.ids.every(i => i < 500) && chezBob.length === 8 && chezBob.every(i => i >= 500), js({ d, chezBob }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: { [A]: COMPTES[A] } });   // même montage, mais la personne reprend SON compte puis abandonne
    const p2 = await X.cx.newPage(); p2.on('pageerror', x => toutesErreurs.push(x.message.slice(0, 120)));
    await p2.goto('http://localhost:' + PORT + '/index.html'); await p2.waitForTimeout(2600);
    await p2.evaluate(([m, s]) => { S.email = m; S.name = 'Alice'; S.sessions = s; persist(); localStorage.setItem('ft4_ob2', '1'); }, [A, seances(5, 100)]);
    await p2.waitForFunction(() => performance.now() > 9000, null, { timeout: 30000 });
    await versRestaurer(X);
    const r = await tenter(X, async m => { document.getElementById('ob-email').value = m; await obDoRestore(); }, A);
    t('PC-19c vieille fenêtre, mon propre compte, preuve demandée puis abandon → rien d\'écrit (ni attente, ni prénom effacé)', r.diff.filter(k => !['ft4_auth_refus', 'S.email'].includes(k)).length === 0 && !r.apres.ls.ft4_restau_attendue && r.apres.ls.ft4_name === 'Alice', det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-17 — « Protéger et récupérer » ABANDONNÉ, puis protection depuis le menu : aucune restauration surprise ═══════════ */
  {
    const X = await ouvrir({ comptes: { [A]: { nom: 'Alice', n: 8, base: 100 } }, stock: telRepas() });
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(1800);
    const bouton = await X.pg.$('#restore-status button'); if (bouton) await bouton.click(); await X.pg.waitForTimeout(900);
    await X.pg.evaluate(() => closeProtect());
    await X.pg.evaluate(() => openProtect()); await X.pg.waitForTimeout(900);
    await prouver(X);
    const e = await X.pg.evaluate(() => ({ n: (S.sessions || []).length, att: localStorage.getItem('ft4_restau_attendue') || '', code: !!localStorage.getItem('ft4_authcode') }));
    t('PC-17 après un abandon, activer la protection depuis le menu ne restaure rien par surprise (le code est bien posé)', !!bouton && e.code && e.n === 0 && !e.att, js({ e, envois: X.st.envois.map(v => v.action + ':' + v.rep) }));
    await X.cx.close();
  }
  /* ═══════════ PC-20 — TOUTE donnée personnelle déclarée APRÈS l'inscription « remplit » (dans la fenêtre comme sur le téléphone) ═══════════ */
  {
    const X = await ouvrir({ comptes: {}, stock: () => ({ ft4_ob2: '1', ft4_name: 'Nina', ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    const r = await X.pg.evaluate(() => {
      if (typeof _telephoneRempli !== 'function') return { absent: true };
      const raz = () => { S.sessions = []; S.prs = {}; S.foodLog = []; S.weightLog = []; S.bodyScans = []; S.healthProfile = null; localStorage.removeItem('ft4_coach_hist');
        Object.assign(S, { wkt: null, mensCycleStart: '', contraception: '', smoker: false, targetWeight: 0, manualKcal: 0, creatDose: null, diet: '', dietRestrictions: [], dietNotes: '', foodMode: '', fasting: '',
          hiddenFoods: [], foodSupprimes: [], goal2: '', priorities: [], discipline: 'muscu', nutritionPhase: 'charge', registre: { facts: {}, observations: [] },
          activityLevel: null, activitySrc: null, workType: null, coachQuiz: null, coachQuizPro: null, exSwaps: {}, bodyStudy: null, testerIdeas: [] }); };
      const poser = (cle, v) => { const av = localStorage.getItem(cle); if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, v); return av; };
      // [nom, champ en fenêtre (null = écrit sur le téléphone seulement), valeur, clé, texte écrit, compagnon en fenêtre, compagnon écrit]
      const CAS = [['cycle', 'mensCycleStart', '2026-09-20', 'ft4_mcstart', '2026-09-20'], ['contraception', 'contraception', 'pilule', 'ft4_contra', 'pilule'],
        ['tabac', 'smoker', true, 'ft4_smoker', '1'], ['poids visé', 'targetWeight', 62, 'ft4_target', '62'], ['calories fixées', 'manualKcal', 1800, 'ft4_manualkcal', '1800'],
        ['créatine', 'creatDose', 5, 'ft4_creatdose', '5'], ['régime', 'diet', 'vegetarien', 'ft4_diet', 'vegetarien'], ['restriction', 'dietRestrictions', ['halal'], 'ft4_diet_restr', '["halal"]'],
        ['note repas', 'dietNotes', 'allergie', 'ft4_diet_notes', 'allergie'], ['mode alimentaire', 'foodMode', 'keto', 'ft4_foodmode', 'keto'], ['jeûne', 'fasting', '16-8', 'ft4_fasting', '16-8'],
        ['aliment masqué', 'hiddenFoods', [{ k: 'riz', t: 1 }], 'ft4_hiddenfoods', '[{"k":"riz","t":1}]'], ['repas supprimé', 'foodSupprimes', [{ i: 'a', t: 1 }], 'ft4_food_supprimes', '[{"i":"a","t":1}]'],
        ['second objectif', 'goal2', 'force', 'ft4_goal2', 'force'], ['priorités', 'priorities', ['dos'], 'ft4_priorities', '["dos"]'], ['discipline', 'discipline', 'force', 'ft4_discipline', 'force'],
        ['phase nutrition choisie', 'nutritionPhase', 'decharge', 'ft4_nphase', 'decharge'],
        ['débrief de Milo', 'registre', { facts: {}, observations: [], sessionLog: [{ t: 'x' }] }, 'ft4_registre', '{"facts":{},"observations":[],"sessionLog":[{"t":"x"}]}'],
        ['activité choisie', 'activityLevel', 1.55, 'ft4_act', '1.55', { activitySrc: 'choisi' }, ['ft4_act_src', 'choisi']],
        ['activité non par défaut', 'activityLevel', 1.725, 'ft4_act', '1.725'], ['métier', 'workType', 'debout', 'ft4_work', 'debout'],
        ['séance en cours', 'wkt', { exs: [{ name: 'Squat à la Barre' }] }, 'ft4_wkt', '{"exs":[{"name":"Squat à la Barre"}]}'],
        ['cardio seul', 'wkt', { exs: [], cardio: { duration: 20 } }, 'ft4_wkt', '{"exs":[],"cardio":{"duration":20}}'],
        ['échauffement cardio seul', 'wkt', { exs: [], cardioAvant: { duration: 10 } }, 'ft4_wkt', '{"exs":[],"cardioAvant":{"duration":10}}'],
        ['autre réponse de questionnaire', 'coachQuiz', { answers: { exp: '2 ans' } }, 'ft4_coachquiz', '{"answers":{"exp":"2 ans"}}'],
        ['questionnaire pro', 'coachQuizPro', { answers: { charge: 'x' } }, 'ft4_coachquizpro', '{"answers":{"charge":"x"}}'],
        ['échange d\'exercice', 'exSwaps', { Squat: { to: 'Presse' } }, 'ft4_exswaps', '{"Squat":{"to":"Presse"}}'],
        ['étude corporelle', 'bodyStudy', { date: '2026-09-20' }, 'ft4_bodystudy', '{"date":"2026-09-20"}'], ['idée testeur', 'testerIdeas', [{ t: 'x' }], 'ft4_tester_ideas', '[{"t":"x"}]'],
        ['séance de secours', null, null, 'ft4_wkt_draft', '{"exs":[{"name":"Squat à la Barre"}]}']];
      const o = { memoire: [], disque: [] };
      CAS.forEach(([nom, champ, val, cle, brut, compagnon, ecrit]) => {
        if (champ) { raz(); S[champ] = val; Object.assign(S, compagnon || {}); if (!_telephoneRempli()) o.memoire.push(nom); }
        raz(); const av = poser(cle, brut), av2 = ecrit ? poser(ecrit[0], ecrit[1]) : null; if (!_telephoneRempli()) o.disque.push(nom); poser(cle, av); if (ecrit) poser(ecrit[0], av2);
      });
      /* Les valeurs par DÉFAUT et les réponses de l'inscription ne remplissent jamais (sinon un nouvel inscrit serait bloqué). */
      raz();
      const NEG = [['discipline par défaut', 'ft4_discipline', 'muscu'], ['non fumeur', 'ft4_smoker', '0'], ['durée de cycle par défaut', 'ft4_mcdur', '28'], ['poids visé nul', 'ft4_target', '0'],
        ['priorités vides', 'ft4_priorities', '[]'], ['échanges vides', 'ft4_exswaps', '{}'], ['réponses de l\'inscription', 'ft4_coachquiz', '{"answers":{"place":"salle","time":"60","freq":"3"},"done":false}'],
        ['questionnaire pro ouvert sans réponse', 'ft4_coachquizpro', '{"answers":{},"done":false}'], ['séance vide (onglet Séance ouvert)', 'ft4_wkt', '{"date":"2026-12-24","exs":[],"startHour":17}'],
        ['ancien 1,55 écrit d\'office', 'ft4_act', '1.55'], ['questionnaire rouvert sans réponse nouvelle', 'ft4_coachquiz', '{"answers":{"place":"salle","exp":""},"done":true}'],
        ['phase charge (défaut)', 'ft4_nphase', 'charge'], ['registre vide', 'ft4_registre', '{"facts":{},"observations":[],"updatedAt":""}']];
      o.aTort = NEG.filter(([, cle, v]) => { const av = poser(cle, v); const x = _telephoneRempli(); poser(cle, av); return x; }).map(x => x[0]);
      S.mensCycleDur = 28; S.coachQuiz = { answers: { place: 'salle', time: '60', freq: '3' }, done: false }; S.wkt = { date: '2026-12-24', exs: [] }; S.activityLevel = 1.55;
      if (_telephoneRempli()) o.aTort.push('fenêtre : inscription et défauts');
      raz(); return o;
    });
    t('PC-20 ⛔⛔ santé, repas, objectifs, questionnaire… chaque donnée déclarée après l\'inscription « remplit » (fenêtre ET téléphone) ; les défauts et les réponses d\'inscription jamais',
      !r.absent && r.memoire.length === 0 && r.disque.length === 0 && r.aTort.length === 0, js(r));
    await X.cx.close();
  }
  /* ═══════════ PC-20b — santé et repas SEULS (aucune séance) : un autre compte est refusé, rien ne part chez lui ═══════════ */
  {
    const sante = { ft4_mcstart: '2026-09-20', ft4_contra: 'pilule', ft4_diet_restr: '["halal"]', ft4_diet_notes: 'allergie arachide', ft4_smoker: '1', ft4_target: '62' };
    const X = await ouvrir({ comptes: { [B]: COMPTES[B] }, stock: srv => Object.assign({ ft4_ob2: '1', ft4_email: A, ft4_name: 'Alice', ft4_devtoken: srv.ctx._jetonPoser_(A, 'tel'), ft4_devtoken_compte: A,
      ft4_guide_shown: '1', ft4_wn_seen: '999' }, sante) });
    const r = await tenter(X, restaurerProfil, B);
    t('PC-20b ⛔⛔ santé et repas seuls (aucune séance) : Profil → Restaurer un autre compte refusé, rien ne part à son nom, les données restent',
      refusNet(r, 'restore-status') && r.apres.ls.ft4_contra === 'pilule' && r.apres.ls.ft4_diet_notes === 'allergie arachide', det(r));
    await X.cx.close();
  }
  /* ═══════════ PC-21 à PC-26 — A2 : UNE RÉCUPÉRATION ABANDONNÉE RÉSERVE LE TÉLÉPHONE AU COMPTE VISÉ (protégé, sans code ou serveur muet) ═══════════ */
  const PROTEGES = { [A]: { nom: 'Alice', n: 8, base: 100, code: '111111' }, [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } };
  const SANSCODE = { [A]: { nom: 'Alice', n: 8, base: 100 }, [B]: PROTEGES[B] };   // le cas le plus courant : aucun code posé
  const neuf = () => ({ ft4_ob2: '1', ft4_guide_shown: '1', ft4_wn_seen: '999' });
  const restaurer = async (X, m, code) => {   // Profil → Restaurer, puis le code si l'écran le demande
    await X.pg.evaluate(async ({ m, code }) => { openRestoreAccount(); document.getElementById('restore-email-inp').value = m; await doRestoreAccount();
      const c = document.getElementById('restore-code-inp'); if (c && code) { c.value = code; _restoreSubmitCode(); } }, { m, code });
    await X.pg.waitForTimeout(2600);
  };
  const abandonner = X => X.pg.evaluate(() => { [...document.querySelectorAll('#ov-restore-account button')].find(x => x.textContent.trim() === 'Annuler').click(); });
  const seanceLocale = X => X.pg.evaluate(() => { S.sessions.push({ id: 9001, ts: 9001, date: '2026-12-24', volume: 100, exs: [{ name: 'Squat à la Barre', sets: [{ kg: 20, reps: 5, type: 'N', done: true }] }] }); persist(); });
  const etat = X => X.pg.evaluate(() => ({ email: S.email || '', n: (S.sessions || []).length, loc: (S.sessions || []).some(s => s.id === 9001),
    att: localStorage.getItem('ft4_restau_attendue') || '', compte: localStorage.getItem('ft4_restau_compte') || '', msg: ((document.getElementById('restore-status') || {}).textContent || '').replace(/\s+/g, ' ') }));
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: neuf });
    await restaurer(X, A, null);                                    // compte protégé : le code est demandé
    await abandonner(X); await seanceLocale(X);
    await X.pg.reload(); await X.pg.waitForTimeout(2800);
    const t0 = X.st.envois.length;
    await restaurer(X, B, '222222');
    const e = await etat(X), versB = X.st.envois.slice(t0).filter(v => v.email === B);
    t('PC-21 ⛔⛔ compte protégé abandonné (« Annuler »), séance, redémarrage : un AUTRE compte protégé est refusé, rien ne part chez lui, la séance reste, message à l\'adresse masquée',
      versB.length === 0 && X.srv.db[B].sessions.length === 8 && e.loc && e.n === 1 && /attend le compte a…@…/.test(e.msg) && !/alice\.a@/.test(e.msg) && /pas mon compte/.test(e.msg), js({ e, versB, sB: X.srv.db[B].sessions.length }));
    await restaurer(X, A, '111111');
    const f = await etat(X);
    t('PC-21b … puis SON compte avec son code : restauré (8 séances) et la séance faite entre-temps gardée, plus rien en attente', f.email === A && f.n === 9 && f.loc && !f.att && !f.compte, js(f));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: () => Object.assign(neuf(), { ft4_sessions: JSON.stringify(seances(2, 700)) }) });
    await restaurer(X, T1, null);                                   // faute de frappe : le serveur répond comme pour un compte sans code
    await abandonner(X);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-22 téléphone déjà plein : faute de frappe puis son vrai compte → jamais bloqué, ses séances gardées',
      e.email === B && e.n === 10 && !e.att && !e.compte, js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: neuf });
    await restaurer(X, T1, null); await abandonner(X); await seanceLocale(X);   // téléphone vide au moment de la faute de frappe
    await restaurer(X, B, '222222');
    const r = await etat(X);
    await X.pg.evaluate(() => { const l = [...document.querySelectorAll('#restore-status [onclick]')].find(x => /pas mon compte/.test(x.textContent)); if (l) l.click(); });
    await X.pg.waitForTimeout(700);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-22c téléphone vide : faute de frappe, séance, puis son vrai compte → un refus avec « Ce n\'est pas mon compte », puis restauré avec la séance (jamais enfermé)',
      r.compte === T1 && /pas mon compte/.test(r.msg) && e.email === B && e.n === 9 && e.loc && !e.att && !e.compte, js({ r, e }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: SANSCODE, stock: neuf });
    await restaurer(X, A, null);                                    // compte SANS code : « protège ton compte » est demandé
    await abandonner(X); await seanceLocale(X);
    await X.pg.reload(); await X.pg.waitForTimeout(2800);
    const t0 = X.st.envois.length;
    await restaurer(X, B, '222222');
    const e = await etat(X), versB = X.st.envois.slice(t0).filter(v => v.email === B);
    t('PC-22b ⛔⛔ compte SANS code abandonné, séance, redémarrage : un autre compte est refusé, rien ne part chez lui (le cas courant)',
      versB.length === 0 && X.srv.db[B].sessions.length === 8 && e.loc && e.compte === A && /attend le compte a…@…/.test(e.msg), js({ e, versB, sB: X.srv.db[B].sessions.length }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: neuf });
    await restaurer(X, A, null); await abandonner(X); await seanceLocale(X);
    await restaurer(X, B, '222222');                                // refusé
    await X.pg.evaluate(() => { const l = [...document.querySelectorAll('#restore-status [onclick]')].find(x => /pas mon compte/.test(x.textContent)); if (l) l.click(); });
    await X.pg.waitForTimeout(700);
    const g = await etat(X);
    t('PC-23 « Ce n\'est pas mon compte » : la récupération d\'Alice est abandonnée, la séance reste, rien d\'écrit chez Alice',
      !g.att && !g.compte && !g.email && g.loc && X.srv.db[A].sessions.length === 8, js(g));
    await restaurer(X, B, '222222');
    const h = await etat(X);
    t('PC-23b … puis son propre compte : restauré avec la séance du téléphone', h.email === B && h.n === 9 && h.loc, js(h));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES });                  // inscription neuve
    await X.pg.evaluate(x => { obGoTo(5); document.getElementById('ob-email-final').value = x; obCheckEmailAndFinish(); }, A);
    await X.pg.waitForTimeout(1800);
    const avant = await etat(X);
    await X.pg.evaluate(() => obContinuerSansEmail()); await X.pg.waitForTimeout(900);
    await seanceLocale(X);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-24 inscription : compte protégé puis « continuer sans email » → rien réservé, son propre compte reste restaurable ensuite',
      avant.compte === A && e.email === B && e.n === 9 && !e.att && !e.compte, js({ avant, e }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, forcer: { [A]: { status: 'error', error: 'locked', blocked: true, retryAfterSec: 600 } } });
    await X.pg.evaluate(x => { obShowRestore(); document.getElementById('ob-email').value = x; obDoRestore(); }, A);
    await X.pg.waitForTimeout(1800);
    const e = await etat(X);
    t('PC-25 compte verrouillé (trop d\'essais) pendant « Restaurer mes données » : il est réservé comme un compte protégé', e.compte === A && e.att === '1', js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES });                  // inscription neuve → « Restaurer mes données », code demandé
    await X.pg.evaluate(x => { obShowRestore(); document.getElementById('ob-email').value = x; obDoRestore(); }, A);
    await X.pg.waitForTimeout(1800);
    const e = await etat(X);
    t('PC-25b « Restaurer mes données », compte protégé : réservé même sans saisir le code', e.compte === A && e.att === '1', js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, forcer: { [A]: { status: 'error', error: 'locked', blocked: true, retryAfterSec: 600 } } });
    await X.pg.evaluate(x => { obGoTo(5); document.getElementById('ob-email-final').value = x; obCheckEmailAndFinish(); }, A);
    await X.pg.waitForTimeout(1800);
    const e = await etat(X);
    t('PC-25c compte verrouillé au moment de « COMMENCER » : réservé aussi', e.compte === A && e.att === '1', js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: neuf });
    await restaurer(X, T1, null); await abandonner(X);              // attente posée par une adresse sans compte protégé
    await X.pg.evaluate(async x => { const i = document.getElementById('reconnect-email-inp'); i.value = x; await doReconnect(); }, A);
    await X.pg.waitForTimeout(900);
    const e = await etat(X);
    t('PC-25d « reconnecter » un compte protégé pendant une attente : réservé aussi', e.compte === A && e.att === '1', js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, muet: [A] });       // inscription neuve, réseau muet pendant « Restaurer mes données »
    await X.pg.evaluate(x => { obShowRestore(); document.getElementById('ob-email').value = x; obDoRestore(); }, A);
    await X.pg.waitForTimeout(1800);
    const e = await etat(X);
    t('PC-25e serveur muet pendant « Restaurer mes données » : le compte visé est réservé quand même', e.compte === A && e.att === '1', js(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: neuf });
    await restaurer(X, T1, null); await abandonner(X); await seanceLocale(X);
    await X.pg.evaluate(async x => { const i = document.getElementById('reconnect-email-inp'); i.value = x; await doReconnect(); }, B);
    await X.pg.waitForTimeout(900);
    const m = await X.pg.evaluate(() => (document.getElementById('reconnect-status') || {}).textContent || '');
    await X.pg.evaluate(() => { const l = [...document.querySelectorAll('#reconnect-status [onclick]')].find(x => /pas mon compte/.test(x.textContent)); if (l) l.click(); });
    await X.pg.waitForTimeout(700);
    const g = await etat(X);
    t('PC-25f « reconnecter » refusé par une récupération commencée : la sortie est là et libère, rien n\'est effacé',
      /pas mon compte/.test(m) && !g.att && !g.compte && g.n === 1 && g.loc, js({ m: m.slice(0, 140), g }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, cookie: A, stock: () => ({}) });   // stockage purgé, cookie de secours
    await seanceLocale(X);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-26 adresse reprise du cookie (stockage purgé), compte protégé : un autre compte est refusé, rien ne part chez lui',
      e.compte === A && X.srv.db[B].sessions.length === 8 && e.n === 1 && !X.st.envois.some(v => v.email === B), js({ e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, muet: [A], cookie: A, stock: () => ({}) });   // stockage purgé, cookie, serveur muet au démarrage
    await seanceLocale(X);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-26b adresse reprise du cookie, serveur muet au démarrage : le compte est réservé quand même, un autre est refusé',
      e.compte === A && X.srv.db[B].sessions.length === 8 && e.n === 1 && !X.st.envois.some(v => v.email === B), js({ e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: PROTEGES, stock: () => Object.assign(neuf(), { ft4_email: A, ft4_restau_attendue: '1' }) });   // attente laissée par la version précédente : aucun compte noté
    await seanceLocale(X);
    await restaurer(X, B, '222222');
    const e = await etat(X);
    t('PC-26c récupération laissée en attente par la version précédente : le compte protégé est réservé au démarrage, un autre est refusé, rien ne part chez lui',
      e.compte === A && X.srv.db[B].sessions.length === 8 && e.n === 1 && !X.st.envois.some(v => v.email === B), js({ e, envois: X.st.envois.map(v => v.action + ':' + v.email) }));
    await X.cx.close();
  }

  /* ═══════════ PC-27 à PC-30 — A3 : LE JETON ET L'ADRESSE DU TÉLÉPHONE DÉSIGNENT DEUX COMPTES (26/12/2026) ═══════════
     État laissé par un changement de compte d'avant la v1279 : jeton d'Alice, adresse de Bob, séances des deux. Restaurer Alice versait
     sans un mot les séances de Bob dans son compte. Maintenant : question AVANT tout échange, et rien ne bouge sans la réponse. */
  const MELEES = JSON.stringify(seances(5, 100).concat(seances(3, 900)));   // 5 d'Alice, 3 faites ensuite sous l'adresse de Bob
  const telAB = (extra) => telA(Object.assign({ ft4_email: B, ft4_sessions: MELEES }, extra || {}));
  const DEUX = /deux comptes/, REFUS_B = /contient déjà les données de b…@…/;
  const questionNette = (r, porte) => r.envois.filter(v => v.action !== 'authStatus').length === 0 && r.diff.length === 0 && new RegExp(porte + ':[^|]*' + DEUX.source).test(r.msg) && !/alice\.a@|bob\.b@/.test(r.msg);
  const cliquer = (X, zone, motif) => X.pg.evaluate(([z, m]) => { const l = [...document.querySelectorAll('#' + z + ' [onclick]')].find(x => new RegExp(m).test(x.textContent)); if (l) l.click(); return !!l; }, [zone, motif]);
  const lu = X => X.pg.evaluate(() => ({ email: String(S.email || '').toLowerCase(), disque: localStorage.getItem('ft4_email') || '', ids: (S.sessions || []).map(s => s.id).sort((x, y) => x - y), att: localStorage.getItem('ft4_restau_attendue') || '',
    code: !!document.getElementById('restore-code-inp'), msg: (document.getElementById('restore-status') || {}).textContent || '' }));
  const idsDe = (X, e) => X.srv.db[e].sessions.map(s => s.id);
  const DESBOB = [900, 901, 902];
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telAB() });
    const r = await tenter(X, restaurerProfil, A);
    t('PC-27 ⛔⛔ A3 : jeton d\'Alice, adresse de Bob : Profil → Restaurer Alice pose la question, 0 requête, rien d\'écrit', questionNette(r, 'restore-status') && r.apres.nb === 8 && r.apres.email === B, det(r));
    await X.pg.waitForTimeout(5500);   // la synchro différée part après 4 s : avant, c'est elle qui versait les séances de Bob chez Alice
    t('PC-27b ⛔⛔ A3 : aucune séance faite sous l\'adresse de Bob n\'arrive chez Alice sans réponse', !idsDe(X, A).some(i => DESBOB.includes(i)), js(idsDe(X, A)));
    const non = await tenter(X, () => { const l = [...document.querySelectorAll('#restore-status [onclick]')].find(x => /Ne rien changer/.test(x.textContent)); window._nrc = !!l; if (l) l.click(); });
    t('PC-27c « Ne rien changer » : 0 requête, rien d\'écrit, la question s\'efface', await X.pg.evaluate(() => window._nrc === true) && non.envois.length === 0 && non.diff.length === 0 && non.apres.nb === 8 && !DEUX.test((non.msg.match(/restore-status:([^|]*)/) || [])[1] || ''), det(non));
    const r2 = await tenter(X, restaurerProfil, A);
    t('PC-27d après « Ne rien changer », la question revient (le refus n\'est pas retenu comme un accord)', questionNette(r2, 'restore-status'), det(r2));
    const bobAvant = js(idsDe(X, B));   // l'accord ne doit rien y changer (depuis le 26/12, plus rien n'y part non plus avant l'accord : PC-31)
    const oui = await cliquer(X, 'restore-status', 'Tout est à moi'); await X.pg.waitForTimeout(7500);
    const e = await lu(X);
    t('PC-27e « Tout est à moi » : le vrai compte se restaure (aucune régression), les 8 séances du téléphone et les 8 du compte réunies, aucune perdue',
      oui && e.email === A && !e.att && [100, 101, 102, 103, 104, 105, 106, 107, 900, 901, 902].every(i => e.ids.includes(i)) && e.ids.length === 11, js({ oui, e }));
    t('PC-27f après l\'accord, la réunion arrive bien chez Alice et le compte de Bob n\'est pas modifié', DESBOB.every(i => idsDe(X, A).includes(i)) && js(idsDe(X, B)) === bobAvant, js({ a: idsDe(X, A), b: idsDe(X, B).length }));
    const apres = await X.pg.evaluate(m => { openRestoreAccount(); document.getElementById('restore-email-inp').value = m; return _refusAutreCompte(m); }, A);
    t('PC-27g une fois réuni, le jeton et l\'adresse concordent : plus aucune question', apres === '', js({ apres }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telAB({ ft4_authcode: '' }) });   // le code d'Alice n'est plus sur le téléphone
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(700);
    await cliquer(X, 'restore-status', 'Tout est à moi'); await X.pg.waitForTimeout(1800);
    const m = await lu(X);
    await X.pg.evaluate(() => { const c = document.getElementById('restore-code-inp'); if (c) { c.value = '111111'; _restoreSubmitCode(); } }); await X.pg.waitForTimeout(2200);
    const e = await lu(X);
    t('PC-28 l\'accord puis le code demandé : la question n\'est pas reposée, le compte se restaure', m.code && !DEUX.test(m.msg) && e.email === A && e.ids.length === 11 && !e.att, js({ m: { code: m.code, msg: m.msg.slice(0, 90) }, e }));
    await X.cx.close();
  }
  {
    /* Trou trouvé par N°3 : l'accord, le code demandé, puis l'app refermée SANS le code. La récupération reste « en attente » sur le compte du
       jeton ; l'accord, lui, a disparu avec la fenêtre → la question doit revenir. */
    const X = await ouvrir({ comptes: COMPTES, stock: telAB({ ft4_authcode: '' }) });
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(700);
    await cliquer(X, 'restore-status', 'Tout est à moi'); await X.pg.waitForTimeout(1800);
    const m = await lu(X);
    await X.pg.reload(); await X.pg.waitForTimeout(2800);
    const d = await lu(X), r = await tenter(X, restaurerProfil, A);
    t('PC-28b ⛔⛔ A3 : le code demandé puis l\'app refermée : la question revient, 0 requête, rien d\'écrit', m.code && questionNette(r, 'restore-status'), js({ avant: { disque: d.disque, att: d.att }, r: det(r) }));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telAB() });
    const a = await tenter(X, m => { const i = document.getElementById('email-inp'); i.value = m; _validerEmailAdmin(i); }, A);
    t('PC-29 ⛔⛔ A3, champ « Email Admin » : l\'adresse du jeton n\'est pas reprise en silence, 0 requête, rien d\'écrit', questionNette(a, 'toast') && a.apres.email === B, det(a));
    const s = await tenter(X, async m => { window._sil = await _silentCloudRestore(m); }, A);
    t('PC-29b ⛔⛔ A3, restauration silencieuse : refusée, 0 requête', s.envois.length === 0 && s.diff.length === 0 && await X.pg.evaluate(() => window._sil === false), det(s));
    const b1 = await tenter(X, restaurerProfil, B);
    t('PC-29c l\'autre compte reste refusé comme avant (protection de la v1279 inchangée)', refusNet(b1, 'restore-status'), det(b1));
    const c = await tenter(X, m => { const i = document.getElementById('reconnect-email-inp'); i.value = m; doReconnect(); }, A);
    t('PC-29d ⛔⛔ A3, fenêtre « reconnecter » : même question, 0 requête, rien d\'écrit', questionNette(c, 'reconnect-status'), det(c));
    const oui = await cliquer(X, 'reconnect-status', 'Tout est à moi'); await X.pg.waitForTimeout(2600);
    const e = await lu(X);
    t('PC-29e … et l\'accord y fait la restauration', oui && e.email === A && e.ids.length === 11, js({ oui, e }));
    await X.cx.close();
  }
  {
    /* La règle seule : quand la question se pose, et surtout quand elle ne se pose PAS (aucun parcours normal ralenti). */
    const X = await ouvrir({ comptes: COMPTES, stock: telAB() });
    const r = await X.pg.evaluate(([a, acap, bb]) => {
      const o = {}, pose = (jeton, adresse, fenetre, att) => { jeton ? (localStorage.setItem('ft4_devtoken', 'x'), localStorage.setItem('ft4_devtoken_compte', jeton)) : (localStorage.removeItem('ft4_devtoken'), localStorage.removeItem('ft4_devtoken_compte'));
        adresse ? localStorage.setItem('ft4_email', adresse) : localStorage.removeItem('ft4_email'); S.email = fenetre; att ? localStorage.setItem('ft4_restau_attendue', '1') : localStorage.removeItem('ft4_restau_attendue');
        att && att !== '?' ? localStorage.setItem('ft4_restau_compte', att) : localStorage.removeItem('ft4_restau_compte'); return _refusAutreCompte(a); };
      o.contraires = pose(a, bb, bb); o.disqueSeul = pose(a, bb, a); o.fenetreSeule = pose(a, a, bb);
      o.concordants = pose(a, a, a); o.majuscules = pose(a, acap, ' ' + acap + ' '); o.sansAdresse = pose(a, '', ''); o.sansJeton = pose('', a, a); localStorage.setItem('ft4_devtoken', 'x'); o.jetonSansCompte = _refusAutreCompte(a); o.enAttente = pose(a, bb, bb, bb); o.attenteJeton = pose(a, bb, bb, a); o.attenteInconnue = pose(a, bb, bb, '?');
      const g = S.sessions; S.sessions = []; localStorage.setItem('ft4_sessions', '[]'); const autres = ['ft4_prs', 'ft4_foodlog', 'ft4_wlog']; autres.forEach(k => localStorage.removeItem(k)); S.prs = {}; S.bw = 0; localStorage.removeItem('ft4_bw');
      o.rempli = _telephoneRempli(); o.vide = pose(a, bb, bb); S.sessions = g; localStorage.setItem('ft4_sessions', JSON.stringify(g));
      pose(a, bb, bb); _setFtToken('jeton-de-bob'); o.bobProuve = _refusAutreCompte(bb); o.aliceEnsuite = _refusAutreCompte(a);
      return o;
    }, [A, Acap, B]);
    t('PC-30 A3 : la question se pose si le téléphone OU la fenêtre porte une autre adresse que celle du jeton', [r.contraires, r.disqueSeul, r.fenetreSeule].every(v => DEUX.test(v)), js(r));
    t('PC-30d ⛔ A3 : une récupération en attente ne fait taire la question que si elle vise l\'AUTRE adresse (pas le compte du jeton, ni un compte inconnu)',
      DEUX.test(r.attenteJeton) && DEUX.test(r.attenteInconnue) && r.enAttente === '', js(r));
    t('PC-30b ⛔ aucune question dans les parcours normaux : concordants, majuscules, sans adresse, sans jeton, jeton sans compte connu, adresse seulement en attente, téléphone vide',
      ['concordants', 'majuscules', 'sansAdresse', 'sansJeton', 'jetonSansCompte', 'enAttente', 'vide'].every(k => r[k] === '') && r.rempli === false, js(r));
    t('PC-30c l\'autre sortie existe : Bob prouve son adresse (jeton) → son compte est permis, celui d\'Alice refusé', r.bobProuve === '' && REFUS_B.test(r.aliceEnsuite), js(r));
    await X.cx.close();
  }

  /* ═══════════ PC-31 à PC-38 — A3, GO DE MICHEL DU 26/12 : RIEN NE PART VERS UN COMPTE INCOMPATIBLE, ET LA PERSONNE A UNE SORTIE QUI MARCHE ═══════════
     Même téléphone (jeton d'Alice, adresse de Bob). Avant : la sauvegarde partait chez Bob avec sa seule adresse. Maintenant : 0 envoi de
     données (compte, classeur, miroir), tout reste sur le téléphone, un bandeau dans le Profil et DEUX sorties conduites jusqu'au bout. */
  const partis = X => X.st.envois.filter(v => v.action === 'saveProfile' || v.action === 'logSession').map(v => v.action + ':' + v.email).concat(X.st.miroir.filter(m => !m.sonde).map(m => 'miroir:' + m.email));
  const DU_TEL = [100, 101, 102, 103, 104, 900, 901, 902], BOB8 = [500, 501, 502, 503, 504, 505, 506, 507];
  /* Une séance de plus faite pendant la pause, puis TOUTES les voies d'envoi sollicitées : la synchro, et la file des séances. */
  const toutEnvoyer = async X => { await X.pg.evaluate(async () => {
    S.sessions.push({ id: 950, ts: 950, date: '2026-10-05', volume: 300, synced: false, exs: [{ name: 'Squat à la Barre', sets: [{ kg: 60, reps: 5, type: 'N', done: true }] }] });
    _ecrireSessionsLocal(); persist(); _cloudSync(); await _retrySheetQueue(); }); await X.pg.waitForTimeout(6500); };
  const bandeau = X => X.pg.evaluate(() => { goScreen('setup', document.getElementById('nb-setup')); renderSetup(); const e = document.getElementById('email-verify-card');
    return { txt: e.textContent.replace(/\s+/g, ' ').trim(), boutons: [...e.querySelectorAll('button')].map(b => b.textContent), visible: !!e.offsetParent, toast: document.getElementById('toast').textContent }; });
  const bilan = X => X.pg.evaluate(() => ({ email: String(S.email || '').toLowerCase(), proprio: localStorage.getItem('ft4_devtoken_compte') || '', autre: typeof _autreAdresse === 'function' ? _autreAdresse() : '?',
    ids: (S.sessions || []).map(s => s.id), disque: JSON.parse(localStorage.getItem('ft4_sessions') || '[]').map(s => s.id), file: (S.sessions || []).filter(s => s.synced === false).map(s => s.id) }));
  const PAUSE = /Sauvegarde en ligne en pause.*deux comptes/;
  {
    const X = await ouvrir({ comptes: COMPTES, stock: telAB() });
    const ouverture = await X.pg.evaluate(() => document.getElementById('toast').textContent);
    await toutEnvoyer(X);
    const e = await bilan(X), p = partis(X);
    t('PC-31 ⛔⛔ jeton d\'Alice, adresse de Bob : AUCUN envoi de données (compte, classeur, miroir), le compte de Bob et celui d\'Alice intacts',
      p.length === 0 && js(idsDe(X, B)) === js(BOB8) && idsDe(X, A).length === 8, js({ p, bob: idsDe(X, B), alice: idsDe(X, A).length }));
    t('PC-31b ⛔⛔ … et rien n\'est perdu : les 9 séances sont là, en mémoire et sur le disque, la dernière reste en file d\'attente',
      DU_TEL.concat(950).every(i => e.ids.includes(i) && e.disque.includes(i)) && e.file.includes(950), js(e));
    const n0 = X.st.miroir.length; const sonde = await X.pg.evaluate(async () => (await sbTestVoie()).texte);
    t('PC-31c la sonde Admin (jeton factice, n\'écrit rien) n\'est pas retenue', X.st.miroir.length === n0 + 1 && X.st.miroir[n0].sonde, js({ sonde }));
    const v = await bandeau(X);
    t('PC-32 ⛔⛔ la personne le VOIT : bandeau du Profil (il survit à l\'ouverture de l\'onglet), deux sorties, son adresse lisible, l\'autre masquée',
      v.visible && PAUSE.test(v.txt) && v.txt.includes(B) && !v.txt.includes(A) && v.txt.includes('a…@…') && v.boutons.length === 2, js(v));
    t('PC-32b … et c\'est dit à l\'ouverture', PAUSE.test(ouverture), js({ ouverture }));
    /* SORTIE 1 — l'adresse était fausse : retrouver le compte d'Alice. */
    await X.pg.evaluate(() => [...document.querySelectorAll('#email-verify-card button')][1]?.click()); await X.pg.waitForTimeout(500);
    const r = await X.pg.evaluate(m => { const i = document.getElementById('restore-email-inp'), o = { ouvert: document.getElementById('ov-restore-account').classList.contains('open'), champ: i.value }; i.value = m; doRestoreAccount(); return o; }, A);
    await X.pg.waitForTimeout(500);
    const oui = await cliquer(X, 'restore-status', 'Tout est à moi'); await X.pg.waitForTimeout(7000);
    await X.pg.evaluate(() => _retrySheetQueue()); await X.pg.waitForTimeout(800);
    const f = await bilan(X), q = partis(X), w = await bandeau(X);
    t('PC-33 ⛔⛔ sortie « mon compte est l\'autre » : la fenêtre s\'ouvre champ vide, la réunion se fait, tout repart vers Alice (les 9 séances de la pause comprises), RIEN chez Bob',
      r.ouvert && r.champ === '' && oui && f.email === A && !f.autre && DU_TEL.concat(950).every(i => idsDe(X, A).includes(i)) && js(idsDe(X, B)) === js(BOB8)
        && q.includes('saveProfile:' + A) && q.includes('logSession:' + A) && q.some(x => /^miroir:/.test(x)) && !q.some(x => x.endsWith(B)) && !f.file.length, js({ r, oui, f, q, alice: idsDe(X, A) }));
    t('PC-33b … et le bandeau a disparu', !PAUSE.test(w.txt), js(w));
    await X.cx.close();
  }
  {
    /* SORTIE 2 — l'adresse est la bonne, son compte n'a pas encore de code : « Protéger mon compte ». */
    const X = await ouvrir({ comptes: COMPTES, stock: telAB() });
    await toutEnvoyer(X); const avant = partis(X); await bandeau(X);
    await X.pg.evaluate(() => [...document.querySelectorAll('#email-verify-card button')][0]?.click()); await X.pg.waitForTimeout(900);
    await X.pg.evaluate(() => { if (document.getElementById('protect-send-btn')) protectSendEmail(); }); await X.pg.waitForTimeout(700);
    const mail = X.srv.mails.filter(m => m.to === B).pop() || {};
    await X.pg.evaluate(c => { const i = document.getElementById('protect-emailcode'), n = document.getElementById('protect-newcode'); if (i && n) { i.value = c; n.value = '333333'; protectActivate(); } }, mail.code || '');
    await X.pg.waitForTimeout(7000); await X.pg.evaluate(() => _retrySheetQueue()); await X.pg.waitForTimeout(800);
    const f = await bilan(X), q = partis(X), w = await bandeau(X);
    t('PC-34 ⛔⛔ sortie « l\'adresse de mon profil est la bonne », compte sans code : protégé, la pause se lève, tout repart vers Bob (séance de la pause comprise), le compte d\'Alice intact',
      avant.length === 0 && f.email === B && f.proprio === B && !f.autre && DU_TEL.concat(950, BOB8).every(i => idsDe(X, B).includes(i)) && idsDe(X, A).length === 8
        && q.includes('logSession:' + B) && q.some(x => /^miroir:/.test(x)) && !q.some(x => x.endsWith(A)) && !f.file.length && !PAUSE.test(w.txt), js({ avant, f, q, bob: idsDe(X, B), w: w.txt }));
    await X.cx.close();
  }
  {
    /* SORTIE 2 bis — l'adresse est la bonne et son compte est DÉJÀ protégé : le code suffit, sans en inventer un autre. */
    const X = await ouvrir({ comptes: { [A]: COMPTES[A], [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } }, stock: telAB() });
    await toutEnvoyer(X);
    for (let i = 0; i < 3; i++) { await X.pg.evaluate(() => { _cloudSync(); renderSetup(); }); await X.pg.waitForTimeout(400); }
    const essais = X.st.envois.filter(v => v.action === 'issueTokenByCode').length, avant = partis(X);
    t('PC-35 ⛔ un code qui n\'est pas celui du profil n\'est essayé qu\'UNE fois (pas de verrou provoqué chez l\'autre), et rien ne part', essais === 1 && avant.length === 0, js({ essais, avant }));
    await bandeau(X); await X.pg.evaluate(() => { window.prompt = () => '222222'; [...document.querySelectorAll('#email-verify-card button')][0]?.click(); }); await X.pg.waitForTimeout(900);
    const saisi = await cliquer(X, 'protect-body', 'Saisir mon code'); await X.pg.waitForTimeout(7000);
    const f = await bilan(X), w = await bandeau(X);
    t('PC-35b ⛔⛔ même sortie, compte déjà protégé : son code suffit, la pause se lève tout de suite, tout repart vers Bob, le compte d\'Alice intact',
      saisi && f.proprio === B && !f.autre && DU_TEL.concat(950, BOB8).every(i => idsDe(X, B).includes(i)) && idsDe(X, A).length === 8 && !PAUSE.test(w.txt), js({ saisi, f, bob: idsDe(X, B), w: w.txt }));
    await X.cx.close();
  }
  {
    /* L'accord donné, puis le serveur qui ne répond pas : la réunion n'est pas faite, donc l'adresse est encore celle de Bob. */
    const X = await ouvrir({ comptes: COMPTES, stock: telAB(), muet: [A] });
    await X.pg.evaluate(restaurerProfil, A); await X.pg.waitForTimeout(500);
    const oui = await cliquer(X, 'restore-status', 'Tout est à moi'); await X.pg.waitForTimeout(1500);
    await toutEnvoyer(X);
    const e = await bilan(X), p = partis(X);
    t('PC-36 ⛔⛔ accord donné mais serveur muet : la pause tient tant que la réunion n\'est pas FAITE, rien chez Bob, rien de perdu',
      oui && p.length === 0 && js(idsDe(X, B)) === js(BOB8) && DU_TEL.concat(950).every(i => e.disque.includes(i)), js({ oui, p, e }));
    await X.cx.close();
  }
  {
    /* ⛔ LES TÉLÉPHONES NORMAUX NE SONT JAMAIS RETENUS. */
    const cas = { 'sans jeton': { ft4_devtoken: '', ft4_authcode: '' }, 'jeton du même compte': {}, 'adresse en majuscules': { ft4_email: Acap }, 'jeton ancien sans propriétaire': { ft4_devtoken_compte: null } }, r = {};
    for (const k of Object.keys(cas)) {
      const X = await ouvrir({ comptes: { [A]: Object.assign({}, COMPTES[A], k === 'sans jeton' ? { code: '' } : {}), [B]: COMPTES[B] }, stock: srv => { const s = telA(cas[k])(srv); Object.keys(s).forEach(c => { if (s[c] === null || s[c] === '') delete s[c]; }); return s; } });
      await toutEnvoyer(X); const p = partis(X), w = await bandeau(X);
      r[k] = { compte: p.includes('saveProfile:' + A), classeur: p.includes('logSession:' + A), miroir: p.some(x => /^miroir:/.test(x)), pause: PAUSE.test(w.txt + w.toast) };
      await X.cx.close();
    }
    t('PC-37 ⛔⛔ aucun téléphone normal n\'est retenu : sans jeton, jeton du même compte, majuscules, jeton ancien sans propriétaire → les trois envois partent, aucun bandeau',
      Object.values(r).every(x => x.compte && x.classeur && x.miroir && !x.pause), js(r));
  }
  {
    /* Téléphone VIDE qui porte encore le jeton d'Alice : Bob restaure son compte avec son code. La preuve est là : aucune pause à trancher. */
    const X = await ouvrir({ comptes: { [A]: COMPTES[A], [B]: { nom: 'Bob', n: 8, base: 500, code: '222222' } }, stock: srv => ({ ft4_ob2: '1', ft4_email: A, ft4_name: 'Alice', ft4_devtoken: srv.ctx._jetonPoser_(A, 'tel'), ft4_devtoken_compte: A, ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    await X.pg.evaluate(() => { S.sessions = []; S.prs = {}; localStorage.removeItem('ft4_sessions'); });
    await X.pg.evaluate(restaurerProfil, B); await X.pg.waitForTimeout(1200);
    await X.pg.evaluate(() => { const c = document.getElementById('restore-code-inp'); if (c) { c.value = '222222'; _restoreSubmitCode(); } }); await X.pg.waitForTimeout(3000);
    const w = await bandeau(X); await toutEnvoyer(X); const f = await bilan(X), q = partis(X);
    t('PC-38 ⛔ téléphone vide, compte restauré avec son code : la preuve vaut, aucun bandeau ne reste, la sauvegarde part vers ce compte',
      f.email === B && f.proprio === B && !PAUSE.test(w.txt) && idsDe(X, B).includes(950) && !q.some(x => x.endsWith(A)), js({ f, w: w.txt, q, bob: idsDe(X, B) }));
    await X.cx.close();
  }

  /* ═══════════ PC-16 — LA RÈGLE « rempli » : les réponses d'inscription ne comptent pas, chaque vraie donnée compte ═══════════ */
  {
    const X = await ouvrir({ comptes: {}, stock: () => ({ ft4_ob2: '1', ft4_name: 'Nina', ft4_guide_shown: '1', ft4_wn_seen: '999' }) });
    const r = await X.pg.evaluate(() => {
      if (typeof _telephoneRempli !== 'function') return { absent: true };
      const vide = () => { S.sessions = []; S.prs = {}; S.foodLog = []; S.weightLog = []; S.bodyScans = []; S.healthProfile = null; localStorage.removeItem('ft4_coach_hist'); };
      const o = {};
      vide(); S.name = 'Nina'; S.gender = 'F'; S.level = 'debutant'; S.healthProfile = { notes: 'Zones fragiles : genou.' }; S.coachQuiz = { answers: { place: 'salle' }, done: false }; o.inscription = _telephoneRempli();
      vide(); o.neuf = _telephoneRempli();
      const cas = { seance: () => { S.sessions = [{ id: 1 }]; }, record: () => { S.prs = { X: { rm1: 1 } }; }, repas: () => { S.foodLog = [{ id: 'a' }]; }, pesee: () => { S.weightLog = [{ date: '2026-09-01', kg: 70 }]; },
        balance: () => { S.bodyScans = [{ date: '2026-09-01' }]; }, sante: () => { S.healthProfile = { conditions: ['asthme'] }; },
        milo: () => { localStorage.setItem('ft4_coach_hist', JSON.stringify([{ role: 'user', content: 'salut' }])); } };
      Object.keys(cas).forEach(k => { vide(); cas[k](); o[k] = _telephoneRempli(); });
      vide(); localStorage.setItem('ft4_coach_hist', JSON.stringify([{ role: 'user', content: 'x', _silent: true }, { role: 'assistant', content: 'y' }])); o.miloSilencieux = _telephoneRempli();
      /* Écrit par une AUTRE fenêtre (mémoire vide) : chaque donnée sur le téléphone compte, les réponses d'inscription toujours pas. */
      const disque = { seance: ['ft4_sessions', '[{"id":1}]'], record: ['ft4_prs', '{"X":{"rm1":1}}'], repas: ['ft4_foodlog', '[{"id":"a"}]'], pesee: ['ft4_wlog', '[{"date":"2026-09-01","kg":70}]'],
        balance: ['ft4_bodyscans', '[{"date":"2026-09-01"}]'], sante: ['ft4_health', '{"conditions":["asthme"]}'], memoire: ['ft4_coach_mem', 'genou fragile'], poids: ['ft4_bw', '70'] };
      const poser = (cle, v) => { const av = localStorage.getItem(cle); if (v === null) localStorage.removeItem(cle); else localStorage.setItem(cle, v); return av; };
      vide(); o.disque = {}; Object.keys(disque).forEach(k => { const av = poser(disque[k][0], disque[k][1]); o.disque[k] = _telephoneRempli(); poser(disque[k][0], av); });
      vide(); const av = poser('ft4_health', '{"notes":"Zones fragiles : genou."}'); o.disqueInscription = _telephoneRempli(); poser('ft4_health', av);
      vide(); return o;
    });
    t('PC-99 aucune erreur JavaScript pendant tous les scénarios ci-dessus', toutesErreurs.length === 0, js(toutesErreurs.slice(0, 5)));
    t('PC-16 règle « rempli » : inscription seule et Milo qui parle tout seul → vide ; séance, record, repas, pesée, balance, santé, message → rempli',
      !r.absent && r.inscription === false && r.neuf === false && r.miloSilencieux === false && ['seance', 'record', 'repas', 'pesee', 'balance', 'sante', 'milo'].every(k => r[k] === true)
      && r.disqueInscription === false && Object.values(r.disque).length === 8 && Object.values(r.disque).every(v => v === true), js(r));
    await X.cx.close();
  }
};
