/* ═════════════════════════════════════════════════════════════════════════════════════════════
   🔒 F2 / F3 — l'identité avant le quota, le verrou d'essais du code perso (Claude N°1 · 29/11/2026)
   Blocs : B-F2IDENT (serveur : routes IA directes, comptage, plafonds affichés, état du plafond) · B-F3VERROU (serveur :
   verrou, exemption par jeton, récupération, échec fermé, tentative jouée SOUS le verrou, jour de Paris, nouveaux codes à
   EXACTEMENT 6 chiffres) · B-F3CLIENT (écran : l'app devant un verrou).
   Banc : tools/banc_sec_f2f3.js · contrôle négatif : tools/mut_sec_f2f3.py
   CONDUIT : le VRAI Code.js exécuté en local (vm Node) par ses VRAIES portes `doPost` / `doGet` — répartition, identité,
     quota, verrou, réponses ; puis la VRAIE app (app.js, setup.js) contre un faux serveur qui rend les réponses du vrai.
   SIMULÉ : les services Google (propriétés en mémoire, un cache à mémoire et à HORLOGE SIMULÉE que le banc fait avancer,
     verrou de script), Anthropic (un espion : 0 appel réel), le Worker (réponse fixe), Supabase (coupé et compté).
   OBSERVE : le texte brut de chaque réponse, les propriétés avant / après, le nombre de SHA-256 calculés (un refus « sans
     comparer » n'en calcule aucun), le modèle demandé à l'IA, l'état du plafond lu par la route d'administration, ce que
     l'app écrit dans son stockage local et ce qu'elle affiche.
   NE COUVRE PAS : le vrai déploiement Apps Script, le vrai comportement de `CacheService` (éviction, autorisations), les
     vraies Script Properties, Safari iOS. Le détail des défauts corrigés vit sur le Drive privé (D-192) : ici, des invariants.
   ⛔⛔ AUCUNE ADRESSE RÉELLE : les listes en dur de Code.js (premium, plafond de développement, modèle par personne) sont
     REMPLACÉES avant exécution par des adresses du domaine réservé example.test ; chaque remplacement est COMPTÉ.
     Les secrets (comptage, jetons) sont tirés au hasard à chaque lancement : aucun secret réel n'entre ici.
   ═════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RACINE = path.join(__dirname, '..', '..');
const SA = require('./sec_admin.js');
const { FONDATEUR, ALICE, BOB, CAROL, DAVE, SECRETS, hex, masque, reelles } = SA.fixtures;
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const court = (x, n) => String(x == null ? '' : x).slice(0, n || 200);
const J = x => JSON.stringify(x);

const T0 = Date.UTC(2026, 10, 30, 10, 0, 0);            // l'heure du serveur au départ de chaque scénario (10:00 UTC)
const MIN = 60 * 1000, H = 60 * MIN, JOUR = 24 * H;
const SECRET_COMPTAGE = 'secret-comptage-' + hex(12);    // le secret que le Worker présente (fictif, aléatoire à chaque lancement)
const MODELE_FONDATEUR = 'modele-fondateur-banc';        // ce que la propriété « modèle par personne » rend pour le compte de développement
const MODELE_DEFAUT = 'claude-haiku-4-5-20251001';       // le modèle de tout le monde
const CODE_SRC_BRUT = fs.readFileSync(path.join(RACINE, 'Code.js'), 'utf8');
const liste = (src, re) => { const m = re.exec(src); return m ? m[1].split(',').map(x => x.replace(/['"\s]/g, '')).filter(Boolean) : []; };
const ACTIONS_CODE = liste(CODE_SRC_BRUT, /var AI_ACTIONS_ = \[([^\]]*)\];/);   // ce que Code.js GARDE
/* L'ORACLE est une AUTRE source : la liste que l'app envoie au Worker (constants.js). Lire la liste gardée dans Code.js lui-même ne verrait pas une action qui en sort. */
const ACTIONS_IA = liste(fs.readFileSync(path.join(RACINE, 'constants.js'), 'utf8'), /AI_PROXY_ACTIONS\s*=\s*\[([^\]]*)\]/);

/** Les substitutions faites sur le TEXTE de Code.js avant exécution — chacune COMPTÉE : si l'une ne prend pas, le banc rougit. */
const REMPLACEMENTS = { hash: 0, dev: 0, modele: 0 };
function transforme(src) {
  REMPLACEMENTS.hash = REMPLACEMENTS.dev = REMPLACEMENTS.modele = 0;
  src = src.replace(/var _COUNT_TOKEN_HASH_ = '[0-9a-f]{64}';/, () => { REMPLACEMENTS.hash++; return "var _COUNT_TOKEN_HASH_ = '" + sha(SECRET_COMPTAGE) + "';"; });
  src = src.replace(/var AI_EMAILS_DEV_ = \['[^']*'\];/, () => { REMPLACEMENTS.dev++; return "var AI_EMAILS_DEV_ = ['" + FONDATEUR + "'];"; });
  src = src.replace(/(var perUser = \{\s*)'[^']*'(:\s*sp\.getProperty\('COACH_MODEL_MICHEL'\))/, (m, a, b) => { REMPLACEMENTS.modele++; return a + "'" + FONDATEUR + "'" + b; });
  return src;
}

/** Un serveur neuf : le vrai Code.js, une clé d'IA fictive, un espion à la place d'Anthropic, l'heure du banc. */
function srv(o) {
  o = Object.assign({ horloge: { t: T0 } }, o || {});
  const X = SA.serveur(Object.assign({}, o, { transforme }));
  X.props.ANTHROPIC_API_KEY = 'cle-banc-fictive-000';
  X.props.COACH_MODEL_MICHEL = MODELE_FONDATEUR;
  X.appels = [];
  X.ctx.UrlFetchApp = { fetch: (url, opt) => {
    let p = {}; try { p = JSON.parse(opt && opt.payload); } catch (e) { /* charge non JSON */ }
    X.appels.push({ url: String(url), model: p.model || '' });
    return { getContentText: () => JSON.stringify({ content: [{ text: 'réponse du banc' }] }) };
  } };
  X.post({ action: 'test' });            // échauffement : le 1er doPost réécrit PREMIUM_EMAILS une fois (ensurePremiumEmails_)
  return X;
}
const quota = X => { try { return JSON.parse(X.props.ai_quota || 'null'); } catch (e) { return null; } };
const essai = (X, corps) => { try { return X.post(corps); } catch (e) { return { t: 'EXCEPTION ' + e.message, j: { status: 'exception' } }; } };
const usage = X => X.get({ action: 'aiUsage', token: SECRETS.IDEES }).j;
const compter = (X, email, secret) => X.post({ action: 'aiCount', act: 'coach', email, token: secret }).j;

/** Un verrou d'utilisateur à la manière d'Apps Script, OBSERVÉ : une seule prise à la fois (`tryLock` refuse tant qu'il est tenu ou `occupe`) ;
 *  `panne` = 'getUserLock' | 'tryLock' | 'release' fait lever le service. Le banc d'origine n'en double PAS : sans lui, Code.js tourne comme avant (sans verrou). */
function verrouU() {
  const U = { prises: 0, rendus: 0, refus: 0, attentes: [], occupe: false, tenu: false, panne: null };
  U.service = {
    getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }),
    getUserLock: () => {
      if (U.panne === 'getUserLock') throw new Error('LockService indisponible (simulé)');
      return {
        tryLock: ms => { U.attentes.push(ms); if (U.panne === 'tryLock') throw new Error('tryLock indisponible (simulé)'); if (U.occupe || U.tenu) { U.refus++; return false; } U.tenu = true; U.prises++; return true; },
        releaseLock: () => { U.tenu = false; U.rendus++; if (U.panne === 'release') throw new Error('releaseLock indisponible (simulé)'); },
      };
    },
  };
  return U;
}
/** Compte les COMPARAISONS de code — « évaluer une tentative » : un SHA-256 de « sel (16 hexadécimaux) | code ». À poser APRÈS la création des comptes. */
function instrumenter(X) {
  X.evalCode = 0;
  const vrai = X.ctx._sha256hex_;
  X.ctx._sha256hex_ = function (s) { if (/^[0-9a-f]{16}\|/.test(String(s))) X.evalCode++; return vrai.apply(this, arguments); };
}
/** Ce qui est INSCRIT pour un compte : la fenêtre de 15 min (cache) et le compteur du jour (propriété). */
const inscrits = (X, email) => {
  let f = 0, j = 0;
  try { const e = X.cache._m.get('af_' + email); f = e ? JSON.parse(e.v).length : 0; } catch (e) { f = -1; }
  try { const raw = X.props['authfail_' + email]; j = raw ? JSON.parse(raw).count : 0; } catch (e) { j = -1; }
  return { fenetre: f, jour: j };
};
/** Fait CHEVAUCHER K tentatives sans jeton, ratées, AU POINT DE COURSE de l'inscription d'un échec — `point` = 'fenetre' (lecture de la fenêtre dans le cache) ou 'jour'
 *  (lecture du compteur du jour). La 1ʳᵉ tentative, au moment de LIRE, laisse arriver les K − 1 autres EN ENTIER, puis reçoit la valeur lue AVANT : exactement ce que voient K
 *  exécutions parallèles qui lisent toutes avant que l'une écrive. Le point de course est reconnu à la pile (inscription d'un échec). */
function chevaucher(X, email, K, point) {
  const etat = { declenchees: 0, lance: false, reponses: [] };
  const lancer = () => { etat.lance = true; for (let i = 0; i < K - 1; i++) { etat.declenchees++; etat.reponses.push(X.post({ action: 'loadProfile', email, authCode: 'concurrent-' + etat.declenchees }).j); } };
  if (point === 'fenetre') {
    const vrai = X.cache.get;
    X.cache.get = function (k) { const v = vrai.apply(this, arguments); if (k === 'af_' + email && !etat.lance && /_authEchecNoter_/.test(String(new Error().stack))) lancer(); return v; };
  } else {
    const reel = X.ctx.PropertiesService.getScriptProperties();
    X.ctx.PropertiesService = { getScriptProperties: () => new Proxy(reel, { get: (c, p) => (p === 'getProperty' ? (cle => { const v = c.getProperty(cle); if (cle === 'authfail_' + email && !etat.lance && /_dailyCounterBlock_/.test(String(new Error().stack))) lancer(); return v; }) : c[p]) }) };
  }
  return etat;
}

/* ══════════════════════════════ B-F2IDENT — le serveur ══════════════════════════════ */
function f2(t0) {
  const t = (nom, cond, det) => t0(nom, cond, det == null ? det : masque(det));
  console.log('\n═══ B-F2IDENT. F2 — l\'identité est vérifiée AVANT de consommer un quota (le vrai Code.js) ═══');
  t('B-F2IDENT-00a · la liste en dur des adresses de développement et le modèle par personne sont remplacés par des adresses fictives (1 remplacement chacun)',
    (() => { srv(); return REMPLACEMENTS.hash === 1 && REMPLACEMENTS.dev === 1 && REMPLACEMENTS.modele === 1; })(), J(REMPLACEMENTS));
  t('B-F2IDENT-00b · la liste fermée des 14 actions IA que l\'app envoie au Worker est EXACTEMENT celle que Code.js garde (ensembles égaux)', ACTIONS_IA.length === 14 && ACTIONS_CODE.length === 14 && ACTIONS_IA.every(a => ACTIONS_CODE.indexOf(a) >= 0), J({ app: ACTIONS_IA, code: ACTIONS_CODE }));
  if (!(REMPLACEMENTS.hash === 1 && REMPLACEMENTS.dev === 1 && REMPLACEMENTS.modele === 1 && ACTIONS_IA.length === 14)) return;   // ⛔ jamais tourner sur les vraies adresses

  // ── W1 : sans jeton valide, une route IA directe est refusée — aucun quota, aucun appel à l'IA, aucune écriture ──
  {
    const X = srv(); X.compte(ALICE, 'Alice', null);
    const tok = X.jeton(ALICE), revoque = X.jeton(CAROL); X.ctx._jetonRevoquer_(revoque);
    const sansIdentite = [['aucun jeton', {}], ['jeton inconnu (64 caractères au hasard)', { token: hex(32) }], ['jeton trop court', { token: 'abc' }],
      ['jeton révoqué', { token: revoque }], ['le code perso comme jeton', { token: 'alice-code' }]];
    const fautes = [];
    for (const a of ACTIONS_IA) for (const [lib, corps] of sansIdentite) {
      const avant = X.instantane();
      const r = essai(X, Object.assign({ action: a, email: ALICE, message: 'bonjour', history: [], existingMemory: '' }, corps));
      if (!(r.j.status === 'error' && r.j.error === 'token' && X.instantane() === avant && X.appels.length === 0)) fautes.push(a + ' / ' + lib + ' → ' + court(r.t, 90));
    }
    t('B-F2IDENT-W1 ⭐⭐⭐ sans jeton valide, CHACUNE des 14 routes IA directes est refusée (error:"token") : aucune propriété écrite (donc aucun quota), aucun appel à l\'IA — pour 5 formes d\'identité absente ou fausse',
      fautes.length === 0, J(fautes.slice(0, 3)));
    t('B-F2IDENT-W1b · le refus garde la forme que lisent les clients (status, error, reply) et ne porte aucune adresse',
      (() => { const r = X.post({ action: 'coach', email: ALICE, message: 'x' }); return r.j.status === 'error' && r.j.error === 'token' && typeof r.j.reply === 'string' && r.j.reply.length > 0 && reelles(r.t).length === 0 && !/example\.test/.test(r.t); })(), '');
  }
  {
    const X = srv(); X.compte(ALICE, 'Alice', null);
    const tok = X.jeton(ALICE);
    t('B-F2IDENT-W1c · un jeton valide est accepté (le refus du témoin précédent vient bien du jeton, pas d\'autre chose) : réponse de l\'IA rendue, une unité consommée',
      (() => { const r = X.post({ action: 'coach', email: ALICE, message: 'x', token: tok }); const q = quota(X); return r.j.status !== 'error' && typeof r.j.reply === 'string' && X.appels.length === 1 && q && q.byEmail[ALICE] === 1; })(), '');
  }

  // ── W3 : jeton A + adresse B → le quota se compte sur A, jamais sur B ──
  {
    const X = srv(); X.compte(ALICE, 'Alice', null); X.compte(BOB, 'Bob', null);
    const tokA = X.jeton(ALICE);
    const fautes = [];
    ACTIONS_IA.forEach((a, i) => {
      const r = essai(X, { action: a, email: BOB, message: 'x', history: [], token: tokA });
      const q = quota(X) || { byEmail: {} };
      if (!(r.j.status !== 'exception' && q.byEmail[ALICE] === i + 1 && !(BOB in q.byEmail))) fautes.push(a + ' → ' + J(q.byEmail) + ' ' + court(r.t, 60));
    });
    t('B-F2IDENT-W3 ⭐⭐ jeton d\'Alice + adresse de Bob : pour CHACUNE des 14 routes, une unité est consommée sur Alice, aucune sur Bob',
      fautes.length === 0, J(fautes.slice(0, 3)));
  }

  // ── W4 : le modèle d'IA par personne se choisit sur l'identité VÉRIFIÉE ──
  {
    const X = srv(); X.compte(FONDATEUR, 'Fondateur', null); X.compte(ALICE, 'Alice', null);
    const tokF = X.jeton(FONDATEUR), tokA = X.jeton(ALICE);
    const m = corps => { X.appels.length = 0; essai(X, Object.assign({ action: 'coach', message: 'x', history: [] }, corps)); return X.appels.length ? X.appels[0].model : '(aucun appel)'; };
    const a = m({ email: ALICE, token: tokF }), b = m({ email: FONDATEUR, token: tokA }), c = m({ email: FONDATEUR, token: tokF }), d = m({ email: ALICE, token: tokA });
    t('B-F2IDENT-W4 ⭐⭐ le modèle d\'IA par personne suit le JETON : jeton du fondateur + adresse d\'Alice → modèle du fondateur ; jeton d\'Alice + adresse du fondateur → modèle de tout le monde',
      a === MODELE_FONDATEUR && b === MODELE_DEFAUT && c === MODELE_FONDATEUR && d === MODELE_DEFAUT, J({ a, b, c, d }));
  }

  // ── W5 : la mémoire résumée s'écrit sur le compte VÉRIFIÉ, jamais sur l'adresse déclarée ──
  {
    const X = srv(); X.compte(ALICE, 'Alice', null); X.compte(BOB, 'Bob', null);
    const tokA = X.jeton(ALICE);
    const avantB = J(X.lireCompte(BOB));
    const sans = essai(X, { action: 'summarizeCoach', email: BOB, history: [{ role: 'user', content: 'Bonjour' }], existingMemory: '' });
    const apresSans = J(X.lireCompte(BOB));
    const avec = essai(X, { action: 'summarizeCoach', email: BOB, history: [{ role: 'user', content: 'Bonjour' }], existingMemory: '', token: tokA });
    t('B-F2IDENT-W5 ⭐⭐ résumé de conversation : sans jeton rien n\'est écrit chez Bob ; avec le jeton d\'Alice et l\'adresse de Bob, c\'est le compte d\'ALICE qui reçoit la mémoire et celui de Bob reste intact',
      sans.j.error === 'token' && apresSans === avantB && (X.lireCompte(ALICE).profile || {}).coachMemory === 'réponse du banc' && J(X.lireCompte(BOB)) === avantB,
      J({ sans: court(sans.t, 60), alice: (X.lireCompte(ALICE).profile || {}).coachMemory, avec: court(avec.t, 60) }));
  }

  // ── W6 : le comptage du Worker ne compte que sous son secret ; sans secret, rien ne bouge ni ne se bloque ──
  {
    const X = srv(); X.compte(ALICE, 'Alice', null);
    const tokA = X.jeton(ALICE);
    const avant = X.instantane();
    const reps = [];
    for (let i = 0; i < 12; i++) for (let k = 0; k < 55; k++) reps.push(compter(X, 'faux' + i + '@example.test', k % 2 ? 'mauvais-secret-' + k : undefined));
    t('B-F2IDENT-W6a ⭐⭐⭐ des centaines d\'appels de comptage SANS le bon secret (adresses toutes différentes) : aucun quota consommé, Milo jamais coupé (blocked:false), et l\'identité d\'un vrai jeton dit toujours « pas bloqué »',
      (quota(X) === null || (quota(X).global === 0 && Object.keys(quota(X).byEmail).length === 0))
        && reps.every(r => r.status === 'ok' && r.blocked === false && r.armed === false)
        && (() => { const r = X.post({ action: 'authIdentity', token: tokA }).j; return r.status === 'ok' && r.blocked === false; })(),
      J({ quota: quota(X), blocage: reps.filter(r => r.blocked).length }));
    const dAvant = Object.fromEntries(JSON.parse(avant)), dApres = Object.fromEntries(JSON.parse(X.instantane()));
    const changees = Object.keys(dApres).concat(Object.keys(dAvant)).filter((k, i, a) => a.indexOf(k) === i && dApres[k] !== dAvant[k]);
    t('B-F2IDENT-W6b · … et la seule propriété qui a pu changer est l\'observation du plafond (aucune donnée de compte, aucun compteur)',
      changees.every(k => k === 'AI_CAP_SEEN'), J(changees));
  }
  {
    const X = srv();
    const r1 = compter(X, ALICE, SECRET_COMPTAGE);
    const unite = quota(X);
    t('B-F2IDENT-W6c ⭐⭐ sous le bon secret, un appel = une unité : global 1, Alice 1, état « armé »',
      r1.status === 'ok' && r1.armed === true && r1.counted === true && r1.blocked === false && unite && unite.global === 1 && unite.byEmail[ALICE] === 1, J({ r1, unite }));
    let bloque = null;
    for (let i = 2; i <= 52; i++) { const r = compter(X, ALICE, SECRET_COMPTAGE); if (r.blocked && bloque === null) bloque = { i, scope: r.scope }; }
    const q = quota(X);
    t('B-F2IDENT-W6d ⭐ le plafond par adresse (50) s\'applique toujours, sous le bon secret : refusé à partir du 51ᵉ appel, sans consommer',
      bloque && bloque.i === 51 && bloque.scope === 'email' && q.byEmail[ALICE] === 50 && q.global === 50, J({ bloque, q }));
    const Y = srv(); Y.props.AI_GLOBAL_MAX = '3';
    const g = [1, 2, 3, 4].map(i => compter(Y, 'p' + i + '@example.test', SECRET_COMPTAGE));
    t('B-F2IDENT-W6e ⭐ le plafond global lu dans la propriété (3) s\'applique sous le bon secret : le 4ᵉ appel est refusé (scope global)',
      g[0].blocked === false && g[2].blocked === false && g[3].blocked === true && g[3].scope === 'global', J(g.map(x => [x.blocked, x.scope])));
  }

  // ── W7 : l'état du plafond — la preuve reste fiable, le diagnostic reste ──
  {
    const X = srv();
    const u0 = usage(X);
    t('B-F2IDENT-W7a · aucune observation : l\'état n\'est pas constaté (capKnown false), sans observation extérieure',
      u0.capKnown === false && u0.capArmed === false && !u0.capAnonAt, J({ k: u0.capKnown, a: u0.capArmed, anon: u0.capAnonAt }));
    compter(X, ALICE, SECRET_COMPTAGE);
    const u1 = usage(X), tArme = u1.capSeenAt;
    X.avancer(20 * MIN);
    for (let i = 0; i < 5; i++) compter(X, 'x' + i + '@example.test', 'pas-le-secret');
    const u2 = usage(X);
    t('B-F2IDENT-W7b ⭐⭐⭐ un appel avec le bon secret pose l\'état « armé » ; des appels SANS secret ensuite ne le font PAS retomber (capArmed vrai, même date de constat) mais laissent une trace distincte (capAnonAt)',
      u1.capArmed === true && u1.capKnown === true && !!tArme && u2.capArmed === true && u2.capKnown === true && u2.capSeenAt === tArme && !!u2.capAnonAt && u2.capAnonAt !== tArme,
      J({ u1: [u1.capArmed, u1.capSeenAt], u2: [u2.capArmed, u2.capSeenAt, u2.capAnonAt] }));
  }
  {
    const X = srv();
    compter(X, 'x@example.test', 'pas-le-secret');
    const u = usage(X);
    t('B-F2IDENT-W7c ⭐⭐ le diagnostic du secret manquant SURVIT : des appels sans secret valide, seuls, ne prouvent rien (capKnown false, capArmed false) mais la trace datée est lisible (capAnonAt)',
      u.capKnown === false && u.capArmed === false && !!u.capAnonAt, J({ k: u.capKnown, a: u.capArmed, anon: u.capAnonAt }));
    const v1 = X.props.AI_CAP_SEEN;
    X.avancer(60 * 1000); compter(X, 'y@example.test', 'pas-le-secret'); const v2 = X.props.AI_CAP_SEEN;
    X.avancer(11 * MIN); compter(X, 'z@example.test', 'pas-le-secret'); const v3 = X.props.AI_CAP_SEEN;
    t('B-F2IDENT-W7d · l\'observation sans secret s\'écrit au plus une fois par 10 minutes (pas une écriture par requête extérieure)',
      !!v1 && v2 === v1 && v3 !== v2, J({ v1, v2, v3 }));
  }
  {
    const X = srv(); X.props.AI_CAP_SEEN = 'off|2026-08-11T10:00:00.000Z';
    const u = usage(X);
    t('B-F2IDENT-W7e · une valeur ANCIENNE (deux champs) reste lisible : constat « désarmé » à sa date, aucune trace extérieure inventée',
      u.capKnown === true && u.capArmed === false && u.capSeenAt === '2026-08-11T10:00:00.000Z' && !u.capAnonAt, J({ k: u.capKnown, a: u.capArmed, s: u.capSeenAt, anon: u.capAnonAt }));
  }

  // ── W8 : SECU-05 — le plafond AFFICHÉ est le plafond APPLIQUÉ ──
  {
    const X = srv();
    const u = usage(X);
    t('B-F2IDENT-W8a ⭐⭐ par défaut, la route d\'administration annonce les plafonds réellement appliqués (global 600, par adresse 50)',
      u.globalMax === 600 && u.emailMax === 50, J({ g: u.globalMax, e: u.emailMax }));
    const Y = srv(); Y.props.AI_GLOBAL_MAX = '7'; Y.props.AI_EMAIL_MAX = '4';
    const uy = usage(Y);
    const e4 = [1, 2, 3, 4, 5].map(() => compter(Y, ALICE, SECRET_COMPTAGE));          // une même adresse : 4 passent, le 5ᵉ est refusé
    const Z = srv(); Z.props.AI_GLOBAL_MAX = '7';
    const g7 = [1, 2, 3, 4, 5, 6, 7, 8].map(i => compter(Z, 'q' + i + '@example.test', SECRET_COMPTAGE));   // huit adresses : 7 passent, le 8ᵉ est refusé
    t('B-F2IDENT-W8b ⭐⭐⭐ avec les propriétés réglées (7 / 4), l\'affichage dit 7 / 4 ET c\'est ce qui s\'applique : le 5ᵉ appel d\'une même adresse est refusé (par adresse), le 8ᵉ appel d\'adresses toutes différentes aussi (global)',
      uy.globalMax === 7 && uy.emailMax === 4 && e4[3].blocked === false && e4[4].blocked === true && e4[4].scope === 'email'
        && g7[6].blocked === false && g7[7].blocked === true && g7[7].scope === 'global',
      J({ g: uy.globalMax, e: uy.emailMax, e4: e4.map(x => x.blocked), g7: g7.map(x => x.blocked) }));
  }

  // ── W9 : le dialogue du Worker ne change pas ; l'adresse de développement ne se réclame pas ──
  {
    const X = srv(); X.compte(ALICE, 'Alice', null); X.compte(FONDATEUR, 'Fondateur', null);
    const tokA = X.jeton(ALICE), tokF = X.jeton(FONDATEUR);
    const id = X.post({ action: 'authIdentity', token: tokA }).j;
    t('B-F2IDENT-W9a · l\'identité rendue au Worker garde ses 5 champs (status, email, premium, blocked, scope) — Worker inchangé',
      id.status === 'ok' && id.email === ALICE && typeof id.premium === 'boolean' && id.blocked === false && id.scope === '' && !('reply' in id), J(id));
    let a51 = null, f60 = null;
    for (let i = 1; i <= 51; i++) { const r = essai(X, { action: 'coach', email: FONDATEUR, message: 'x', history: [], token: tokA }); if (i === 51) a51 = r; }
    for (let i = 1; i <= 60; i++) { const r = essai(X, { action: 'coach', email: FONDATEUR, message: 'x', history: [], token: tokF }); if (i === 60) f60 = r; }
    t('B-F2IDENT-W9b ⭐⭐ le plafond de développement suit le JETON : avec le jeton d\'Alice et l\'adresse du fondateur, le 51ᵉ appel est refusé (error:"quota") ; avec le vrai jeton du fondateur, le 60ᵉ passe',
      a51.j.error === 'quota' && a51.j.scope === 'email' && f60.j.error !== 'quota' && f60.j.status !== 'error', J({ a51: court(a51.t, 80), f60: court(f60.t, 80) }));
  }
}
/* ══════════════════════════════ B-F3VERROU — le serveur ══════════════════════════════ */
const CODE_A = '483920', CODE_B = '271846';
function f3(t0) {
  const t = (nom, cond, det) => t0(nom, cond, det == null ? det : masque(det));
  console.log('\n═══ B-F3VERROU. F3 — le verrou d\'essais du code perso, sans enfermer personne dehors (le vrai Code.js) ═══');
  const neuf = o => { const X = srv(Object.assign({ cache: true }, o || {})); X.compte(ALICE, 'Alice', CODE_A); X.compte(CAROL, 'Carol', CODE_B); X.compte(DAVE, 'Dave', null); X.verrou = verrouU(); X.ctx.LockService = X.verrou.service; instrumenter(X); return X; };
  const lire = (X, email, code, token) => X.post({ action: 'loadProfile', email, authCode: code, token }).j;
  const rater = (X, n, email) => { const out = []; for (let i = 0; i < n; i++) out.push(lire(X, email || ALICE, 'mauvais' + i)); return out; };
  const ok = r => r && r.status === 'ok';
  const secDuJour = ms => Math.floor((ms % JOUR) / 1000);

  // ── T1 : cinq échecs → refus SANS comparer, même avec le bon code ──
  {
    const X = neuf();
    const ech = rater(X, 5);
    const n0 = X.digestN.n;
    const r6 = lire(X, ALICE, CODE_A);
    const n1 = X.digestN.n;
    t('B-F3VERROU-T1 ⭐⭐⭐ cinq mauvais codes → le 6ᵉ essai, avec le BON code, est refusé « verrouillé » avec le délai restant (≤ 15 min) ; et le serveur n\'a calculé AUCUN SHA-256 pour le refuser (verrou avant comparaison)',
      ech.every(r => r.error === 'auth') && r6.error === 'locked' && r6.blocked === true && Number.isInteger(r6.retryAfterSec) && r6.retryAfterSec > 0 && r6.retryAfterSec <= 900 && n1 === n0,
      J({ ech: ech.map(r => r.error), r6, digests: [n0, n1] }));
    const Z = neuf(), z0 = Z.digestN.n, bon = lire(Z, ALICE, CODE_A), z1 = Z.digestN.n;
    t('B-F3VERROU-T1b · l\'instrument est vivant : comparer un code, c\'est calculer des SHA-256 (le compteur monte) — sans cela, « aucun calcul pour refuser » ne prouverait rien',
      ok(bon) && z1 > z0, J({ z0, z1 }));
    const r7 = lire(X, ALICE, 'encore-faux');
    X.avancer(15 * MIN + 5000);
    const r8 = lire(X, ALICE, CODE_A);
    t('B-F3VERROU-T2 ⭐⭐ le verrou est TEMPORAIRE : après 15 minutes le bon code est accepté, sans aucune autre manipulation',
      r7.error === 'locked' && ok(r8), J({ r7: r7.error, r8: court(J(r8), 80) }));
  }

  // ── T3 : un succès remet la fenêtre à zéro et ne laisse aucune trace ──
  {
    const X = neuf();
    rater(X, 4);
    const bon = lire(X, ALICE, CODE_A);
    const aucune = !('authfail_' + ALICE in X.props) && X.cache._m.size === 0;
    const apres = rater(X, 4);
    const final = lire(X, ALICE, CODE_A);
    t('B-F3VERROU-T3 ⭐⭐ quatre échecs puis le bon code : accepté, la fenêtre ET le compteur du jour sont effacés ; quatre nouveaux échecs ne verrouillent pas, et le bon code passe encore',
      ok(bon) && aucune && apres.every(r => r.error === 'auth') && ok(final), J({ bon: court(J(bon), 50), aucune, apres: apres.map(r => r.error), final: court(J(final), 50), cle: Object.keys(X.props).filter(k => /^authfail_/.test(k)) }));
  }

  // ── T4 : le plafond du jour (20) tient même si le cache est vidé ; il s'efface au jour suivant ──
  {
    const X = neuf();
    let echecs = 0, verrouAvant = false;
    for (let r = 0; r < 5; r++) { for (let i = 0; i < 4; i++) { const x = lire(X, ALICE, 'faux-' + r + '-' + i); echecs++; if (x.error !== 'auth') verrouAvant = true; } X.avancer(16 * MIN); }
    const bon = lire(X, ALICE, CODE_A);
    const attendu = 86400 - secDuJour(X.horloge.t);
    t('B-F3VERROU-T4a ⭐⭐⭐ vingt échecs étalés sur la journée (la fenêtre de 15 min ne se déclenche jamais) : le 21ᵉ essai, avec le BON code, est refusé « verrouillé » jusqu\'à minuit — délai annoncé à quelques secondes près',
      echecs === 20 && !verrouAvant && bon.error === 'locked' && Math.abs(bon.retryAfterSec - attendu) <= 3, J({ echecs, verrouAvant, bon, attendu }));
    X.avancer(14 * H);
    const lendemain = lire(X, ALICE, CODE_A);
    t('B-F3VERROU-T4b ⭐⭐ le plafond du jour s\'efface avec le jour : le lendemain le bon code est accepté',
      ok(lendemain), court(J(lendemain), 120));
  }

  // ── T5 : un compte SANS code n'est jamais verrouillé et n'écrit rien ──
  {
    const X = neuf();
    const avant = X.instantane(), cacheAvant = X.cache._m.size;
    const reps = []; for (let i = 0; i < 30; i++) reps.push(lire(X, DAVE, 'devine' + i));
    const ecr = X.post({ action: 'saveProfile', email: DAVE, authCode: 'devine', name: 'Dave' }).j;
    const apres = X.instantane();
    const memeAvant = JSON.stringify(JSON.parse(avant).filter(x => !/^(u_|u2_|h_|mig_stats)/.test(x[0]))) === JSON.stringify(JSON.parse(apres).filter(x => !/^(u_|u2_|h_|mig_stats)/.test(x[0])));
    t('B-F3VERROU-T5 ⭐⭐ un compte sans code perso : 30 lectures avec n\'importe quel code ne sont jamais « verrouillées », l\'écriture passe, et ni compteur ni cache n\'est créé',
      reps.every(r => r.error !== 'locked' && r.error !== 'unavailable') && ecr.status === 'ok' && memeAvant && X.cache._m.size === cacheAvant, J({ reps: [...new Set(reps.map(r => r.error || r.status))], ecr: court(J(ecr), 60), memeAvant }));
  }

  // ── T16 : la tentative d'un appareil SANS jeton se joue SOUS le verrou d'utilisateur, de bout en bout ; le chemin d'un légitime avec jeton ne le prend jamais ──
  {
    const X = neuf(), U = X.verrou;
    const tokA = X.jeton(ALICE);
    lire(X, ALICE, 'faux', tokA); lire(X, DAVE, 'x');                                        // jeton valide (même avec un mauvais code) · compte sans code : aucune prise
    const p0 = U.prises;
    lire(X, ALICE, CODE_A); const p1 = U.prises;                                             // sans jeton, bon code : une tentative → une prise (rendue)
    rater(X, 4); const p5 = U.prises;
    rater(X, 1); const p6 = U.prises;
    const verrouille = lire(X, ALICE, CODE_A);                                               // déjà verrouillé : refusé tout de suite, SANS file d'attente
    t('B-F3VERROU-T16a ⭐⭐⭐ une tentative SANS jeton prend le verrou d\'utilisateur une fois et le rend ; un jeton valide, un compte sans code et un compte DÉJÀ verrouillé n\'en prennent aucun (un acharnement ne fait pas la queue) ; l\'attente est courte (≤ 5 s)',
      p0 === 0 && p1 === 1 && p5 === 5 && p6 === 6 && U.prises === 6 && U.rendus === 6 && verrouille.error === 'locked' && U.attentes.length === 6 && U.attentes.every(ms => ms > 0 && ms <= 5000),
      J({ p0, p1, p5, p6, prises: U.prises, rendus: U.rendus, attentes: U.attentes, verrouille: verrouille.error }));

    // verrou indisponible (occupé · `getUserLock` lève · `tryLock` lève) : une tentative sans jeton n'est NI évaluée NI inscrite
    const pannes = [['verrou occupé', V => { V.occupe = true; }], ['getUserLock lève', V => { V.panne = 'getUserLock'; }], ['tryLock lève', V => { V.panne = 'tryLock'; }]];
    const fautes = [];
    for (const [lib, regler] of pannes) {
      const Y = neuf(); regler(Y.verrou);
      const ev0 = Y.evalCode;
      const reps = [lire(Y, ALICE, 'faux1'), lire(Y, ALICE, 'faux2'), lire(Y, ALICE, CODE_A), Y.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, name: 'A' }).j, Y.post({ action: 'issueTokenByCode', email: ALICE, authCode: CODE_A }).j];
      const indispo = reps.every(r => r.status === 'error' && r.error === 'unavailable' && r.retryable === true);
      const rien = Y.evalCode === ev0 && !('authfail_' + ALICE in Y.props) && Y.cache._m.size === 0 && !reps.some(r => r.token);
      if (!(indispo && rien)) fautes.push(lib + ' : ' + J({ reps: reps.map(r => r.error || r.status), evaluees: Y.evalCode - ev0, ecrit: 'authfail_' + ALICE in Y.props, cache: Y.cache._m.size }));
    }
    t('B-F3VERROU-T16b ⭐⭐⭐ verrou d\'utilisateur indisponible (occupé, ou le service lève) : une tentative SANS jeton — lecture, écriture, jeton par code ; avec un faux code comme avec le BON — n\'est NI évaluée (aucun code comparé) NI inscrite : « indisponible » réessayable, aucun jeton émis, aucune propriété ni cache touché',
      fautes.length === 0, J(fautes));

    // … et l'accès légitime reste ouvert : jeton valide (lecture + écriture) et récupération par e-mail ne dépendent pas de ce verrou
    const Z = neuf(); Z.verrou.occupe = true;
    const tokZ = Z.jeton(ALICE);
    const lec = lire(Z, ALICE, CODE_A, tokZ), ecr = Z.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, token: tokZ, name: 'Alice' }).j, faux = lire(Z, ALICE, 'faux', tokZ);
    const prisesJeton = Z.verrou.prises;
    Z.avancer(2 * MIN); Z.post({ action: 'sendConfirmCode', email: ALICE });
    const cm = (/\d{6}/.exec(String(Z.mails[Z.mails.length - 1][1])) || [''])[0];
    const pose = Z.post({ action: 'setAccessCode', email: ALICE, code: cm, newCode: '739201' }).j;
    Z.verrou.occupe = false;
    const neufOk = lire(Z, ALICE, '739201');                                                 // le verrou revient : le nouveau code ouvre
    t('B-F3VERROU-T16c ⭐⭐⭐ pendant l\'indisponibilité du verrou l\'accès légitime reste ouvert : le jeton valide (lecture et écriture, sans jamais prendre le verrou) et la récupération par e-mail (nouveau code posé) ; un mauvais code avec jeton reste « auth » ; dès que le verrou revient, le nouveau code ouvre',
      ok(lec) && ecr.status === 'ok' && faux.error === 'auth' && prisesJeton === 0 && pose.status === 'ok' && ok(neufOk), J({ lec: lec.status, ecr: ecr.status, faux: faux.error, prisesJeton, pose: pose.status, neufOk: neufOk.status }));

    // le verrou ne se rend pas (`releaseLock` lève) : aucune exception, la tentative est jouée et inscrite
    const R = neuf(); R.verrou.panne = 'release';
    let exc = null, reps = [];
    try { reps = rater(R, 5).concat([lire(R, ALICE, CODE_A)]); } catch (e) { exc = e.message; }
    t('B-F3VERROU-T16d ⭐⭐ le verrou ne se rend pas (`releaseLock` lève) : aucune exception, la tentative est quand même jouée ET inscrite — cinq échecs, puis le bon code est refusé « verrouillé »',
      exc === null && R.evalCode === 5 && reps.slice(0, 5).every(r => r.error === 'auth') && reps[5] && reps[5].error === 'locked', J({ exc, evaluees: R.evalCode, reps: reps.map(r => r.error || r.status) }));
  }

  // ── T17 : AUCUN incrément n'est perdu — toute tentative ÉVALUÉE et ratée est INSCRITE ; sans verrou obtenu, elle n'est pas évaluée ──
  {
    const regimes = [['verrou disponible', V => {}], ['verrou occupé', V => { V.occupe = true; }], ['getUserLock lève', V => { V.panne = 'getUserLock'; }], ['tryLock lève', V => { V.panne = 'tryLock'; }]];
    const fautes = []; let essais = 0;
    for (const point of ['fenetre', 'jour']) for (const K of [2, 5, 30]) for (const [lib, regler] of regimes) {
      const X = neuf(); regler(X.verrou);
      const et = chevaucher(X, ALICE, K, point);
      X.post({ action: 'loadProfile', email: ALICE, authCode: 'premier' });
      const ins = inscrits(X, ALICE), cible = point === 'fenetre' ? ins.fenetre : ins.jour;
      const nichees = et.reponses.every(r => r.status === 'error' && r.error === 'unavailable' && r.retryable === true);
      const declenche = lib !== 'verrou disponible' || et.declenchees === K - 1;   // un instrument qui ne se déclenche pas ne prouverait rien : avec un verrou, la 1ʳᵉ tentative atteint le point de course et reçoit K − 1 arrivées
      essais++;
      if (cible !== X.evalCode || !nichees || !declenche) fautes.push(point + ' K=' + K + ' ' + lib + ' : évaluées ' + X.evalCode + ', inscrites ' + cible + (nichees ? '' : ', une imbriquée n\'est pas « indisponible »') + (declenche ? '' : ', le point de course ne s\'est pas déclenché (' + et.declenchees + ' arrivées sur ' + (K - 1) + ')'));
    }
    t('B-F3VERROU-T17a ⭐⭐⭐ jusqu\'à 30 échecs qui se chevauchent au point de course de l\'inscription (fenêtre de 15 min, compteur du jour), sous 4 régimes du verrou : le nombre d\'échecs INSCRITS est exactement le nombre de codes ÉVALUÉS (aucune perte) ; une tentative qui ne peut pas jouer sous le verrou est « indisponible » réessayable',
      fautes.length === 0 && essais === 24, J({ essais, fautes: fautes.slice(0, 4) }));
    const X = neuf(); X.verrou.service.getUserLock = () => ({ tryLock: () => true, releaseLock() {} });   // un verrou qui accorde TOUJOURS : il ne verrouille rien
    const et = chevaucher(X, ALICE, 2, 'fenetre');
    X.post({ action: 'loadProfile', email: ALICE, authCode: 'premier' });
    const ins = inscrits(X, ALICE);
    t('B-F3VERROU-T17b · l\'instrument est vivant : avec un verrou qui ne verrouille rien, DEUX échecs qui se chevauchent n\'en laissent qu\'UN d\'inscrit (évalués 2, inscrits 1) — sans cela, « aucune perte » ne prouverait rien',
      et.declenchees === 1 && X.evalCode === 2 && ins.fenetre === 1, J({ declenchees: et.declenchees, evaluees: X.evalCode, ins }));
  }

  // ── T18 : l'état est RELU sous le verrou — une tentative dont la lecture de l'état est périmée n'évalue pas le code ──
  {
    const X = neuf();
    const vrai = X.cache.get; let lance = false;
    X.cache.get = function (k) { const v = vrai.apply(this, arguments); if (!lance && k === 'af_' + ALICE) { lance = true; for (let i = 0; i < 5; i++) X.post({ action: 'loadProfile', email: ALICE, authCode: 'faux-' + i }); } return v; };   // pendant la 1ʳᵉ lecture de l'état, cinq échecs arrivent EN ENTIER
    const ev0 = X.evalCode;
    const r = lire(X, ALICE, CODE_A);                                                       // le BON code, mais lu sur un état périmé (« pas verrouillé »)
    X.cache.get = vrai;
    t('B-F3VERROU-T18 ⭐⭐⭐ une tentative (avec le BON code) dont la lecture de l\'état est périmée — cinq échecs sont arrivés pendant qu\'elle lisait — est refusée « verrouillé » SANS que son code soit comparé : seuls les 5 mauvais l\'ont été',
      lance && r.error === 'locked' && X.evalCode - ev0 === 5 && inscrits(X, ALICE).fenetre === 5, J({ lance, r: r.error, comparees: X.evalCode - ev0, ins: inscrits(X, ALICE) }));
  }

  // ── T6 : le jeton valide protège les accès légitimes — lectures ET écritures ──
  {
    const X = neuf();
    const tokA = X.jeton(ALICE), tokC = X.jeton(CAROL), rev = X.jeton(ALICE); X.ctx._jetonRevoquer_(rev);
    rater(X, 5);
    const sans = lire(X, ALICE, CODE_A);
    const lecJeton = lire(X, ALICE, CODE_A, tokA);
    const ecrJeton = X.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, token: tokA, name: 'Alice' }).j;
    const ecrSans = X.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, name: 'Alice' }).j;
    const pousse = X.post({ action: 'pushHealth', email: ALICE, authCode: CODE_A, token: tokA, sleep: 7.5, date: '2026-11-30' }).j;
    const autre = lire(X, ALICE, CODE_A, tokC);
    const revoque = lire(X, ALICE, CODE_A, rev);
    t('B-F3VERROU-T6a ⭐⭐⭐ compte verrouillé par des essais extérieurs : la lecture ET l\'écriture avec le jeton valide de l\'appareil passent (bon code) ; sans jeton, la lecture et l\'écriture sont refusées',
      sans.error === 'locked' && ok(lecJeton) && ecrJeton.status === 'ok' && ecrSans.error === 'locked' && pousse.status !== 'error' && (pousse.error === undefined),
      J({ sans: sans.error, lec: lecJeton.status, ecr: ecrJeton.status, ecrSans: ecrSans.error, pousse: court(J(pousse), 80) }));
    t('B-F3VERROU-T6b ⭐⭐ l\'exemption ne se prête pas : le jeton d\'UN AUTRE compte, ou un jeton révoqué, n\'ouvre rien',
      autre.error === 'locked' && revoque.error === 'locked', J({ autre: autre.error, revoque: revoque.error }));
    X.avancer(60 * 1000);
    const avantDelai = lire(X, ALICE, CODE_A).retryAfterSec;
    const faux = []; for (let i = 0; i < 10; i++) faux.push(lire(X, ALICE, 'faux' + i, tokA));
    const apresDelai = lire(X, ALICE, CODE_A).retryAfterSec;
    t('B-F3VERROU-T6c ⭐⭐ jeton valide + MAUVAIS code : refusé comme un mauvais code (error:"auth", jamais « verrouillé »), sans compter ni prolonger le verrou des autres',
      faux.every(r => r.error === 'auth' && r.blocked === false) && apresDelai <= avantDelai, J({ faux: faux.map(r => r.error), avantDelai, apresDelai }));
  }

  // ── T7 : s'acharner pendant le verrou ne le prolonge pas ──
  {
    const X = neuf();
    rater(X, 5);
    const debut = lire(X, ALICE, CODE_A).retryAfterSec;
    X.avancer(5 * MIN);
    let tous = true; for (let i = 0; i < 60; i++) { const r = lire(X, ALICE, i % 2 ? CODE_A : 'faux' + i); if (r.error !== 'locked') tous = false; }
    const milieu = lire(X, ALICE, CODE_A).retryAfterSec;
    X.avancer(10 * MIN + 10000);
    const fin = lire(X, ALICE, CODE_A);
    t('B-F3VERROU-T7 ⭐⭐⭐ pendant le verrou, 60 essais de plus (bons et mauvais) sont tous refusés SANS prolonger l\'attente : le délai décroît (≈ 10 min restantes à mi-parcours) et le bon code passe 15 min après le premier verrou',
      tous && milieu < debut && milieu <= 600 && ok(fin), J({ tous, debut, milieu, fin: court(J(fin), 60) }));
  }

  // ── T8 : la récupération par e-mail reste hors du verrou, et le défait ──
  {
    const X = neuf();
    rater(X, 5);
    const verrouille = lire(X, ALICE, CODE_A).error === 'locked';
    X.avancer(2 * MIN);   // l'envoi de code a son propre délai de 60 s par adresse
    const envoi = X.post({ action: 'sendConfirmCode', email: ALICE }).j;
    const mail = X.mails.length ? String(X.mails[X.mails.length - 1][1]) : '';
    const codeMail = (/\d{6}/.exec(mail) || [''])[0];
    const pose = X.post({ action: 'setAccessCode', email: ALICE, code: codeMail, newCode: '739201' }).j;
    const neufOk = lire(X, ALICE, '739201');
    const ancien = lire(X, ALICE, CODE_A);
    const tokNeuf = X.post({ action: 'issueTokenByCode', email: ALICE, authCode: '739201', appareil: 'banc' }).j;
    t('B-F3VERROU-T8a ⭐⭐⭐ verrouillé par des essais extérieurs, le propriétaire se RÉCUPÈRE par e-mail : envoi du code, nouveau code posé, accepté AUSSITÔT (compteurs effacés) ; l\'ancien code ne marche plus ; un jeton d\'appareil se redemande avec le nouveau code',
      verrouille && envoi.status === 'ok' && codeMail.length === 6 && pose.status === 'ok' && ok(neufOk) && ancien.error === 'auth' && tokNeuf.status === 'ok' && typeof tokNeuf.token === 'string',
      J({ verrouille, envoi: envoi.status, codeMail: codeMail.length, pose: pose.status, neufOk: neufOk.status, ancien: ancien.error, tokNeuf: tokNeuf.status }));
    const Y = neuf(); rater(Y, 5);
    Y.avancer(2 * MIN);
    Y.post({ action: 'sendConfirmCode', email: ALICE });
    const cm = (/\d{6}/.exec(String(Y.mails[Y.mails.length - 1][1])) || [''])[0];
    const retire = Y.post({ action: 'setAccessCode', email: ALICE, code: cm, remove: true }).j;
    t('B-F3VERROU-T8b ⭐ la désactivation de la protection par e-mail fonctionne pendant un verrou et efface les compteurs',
      retire.status === 'ok' && !('auth_' + ALICE in Y.props) && !('authfail_' + ALICE in Y.props) && Y.cache._m.size === 0, J({ retire, cle: Object.keys(Y.props).filter(k => /^auth/.test(k)) }));
  }

  // ── T9 / T10 : échec FERMÉ, et jamais présenté comme « code incorrect » ──
  {
    const X = neuf();
    const reel = X.ctx.PropertiesService.getScriptProperties();
    const avant = X.props['auth_' + ALICE];
    X.ctx.PropertiesService = { getScriptProperties: () => new Proxy(reel, { get: (c, k) => (k === 'getProperty' ? (cle => { if (/^auth_/.test(cle)) throw new Error('lecture impossible (simulée)'); return c.getProperty(cle); }) : c[k]) }) };
    const reps = [lire(X, ALICE, CODE_A), X.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, name: 'A' }).j, X.post({ action: 'pushHealth', email: ALICE, authCode: CODE_A, sleep: 7, date: '2026-11-30' }).j,
      X.post({ action: 'issueTokenByCode', email: ALICE, authCode: CODE_A }).j];
    X.ctx.PropertiesService = { getScriptProperties: () => reel };
    t('B-F3VERROU-T9 ⭐⭐⭐ on ne sait pas si le compte est protégé (lecture de sa protection en échec) : lecture, écriture, santé et jeton répondent « indisponible » RÉESSAYABLE (error:"unavailable", retryable:true) — jamais « code incorrect », jamais ouvert — et la protection n\'est pas touchée',
      reps.every(r => r.status === 'error' && r.error === 'unavailable' && r.retryable === true) && X.props['auth_' + ALICE] === avant, J(reps.map(r => [r.status, r.error, r.retryable])));
  }
  {
    const X = neuf();
    const vrai = X.ctx.Utilities.computeDigest;
    X.ctx.Utilities.computeDigest = () => { throw new Error('calcul impossible (simulé)'); };
    const reps = [lire(X, ALICE, CODE_A), X.post({ action: 'saveProfile', email: ALICE, authCode: CODE_A, name: 'A' }).j, X.post({ action: 'issueTokenByCode', email: ALICE, authCode: CODE_A }).j];
    X.ctx.Utilities.computeDigest = vrai;
    const sain = lire(X, ALICE, CODE_A);
    t('B-F3VERROU-T10 ⭐⭐⭐ un compte PROTÉGÉ dont la vérification éclate (exception après lecture du code) est REFUSÉ en « indisponible » réessayable — jamais accepté (repli fermé) — et le même compte est accepté dès que la panne cesse',
      reps.every(r => r.status === 'error' && r.error === 'unavailable' && r.retryable === true) && ok(sain), J({ reps: reps.map(r => [r.status, r.error]), sain: sain.status }));
  }

  // ── T11 : un NOUVEAU code fait EXACTEMENT 6 chiffres ; tous les anciens codes restent valides ; la récupération par e-mail est intacte ──
  {
    const X = neuf();
    const poser = (email, nouveau) => { X.avancer(2 * MIN); X.post({ action: 'sendConfirmCode', email }); const cm = (/\d{6}/.exec(String(X.mails[X.mails.length - 1][1])) || [''])[0]; return X.post({ action: 'setAccessCode', email, code: cm, newCode: nouveau }).j; };
    const refuses = ['12345', '1234567', '1234', 'abcdef', '12345a', '12 3456', '12-3456', '٣٤٥٦٧٨', '１２３４５６'];   // 5 · 7 · 4 chiffres · lettres · mélange · espace · tiret · chiffres arabes · chiffres pleine chasse
    const rep = refuses.map(c => [c, poser(CAROL, c)]);
    const toutRefuse = rep.every(([c, r]) => r.status === 'error' && r.error === 'format');
    const encoreCarol = lire(X, CAROL, CODE_B);                                              // l'ancien code de Carol reste valide
    const six = poser(CAROL, '123456'), zero = poser(CAROL, '012345');
    const zeroOk = lire(X, CAROL, '012345'), remplace = lire(X, CAROL, '123456');
    t('B-F3VERROU-T11 ⭐⭐⭐ nouveau code : EXACTEMENT 6 chiffres — 5, 7 ou 4 chiffres, lettres, mélange, espace, tiret, chiffres arabes ou pleine chasse sont refusés (error:"format", l\'ancien code de Carol reste valide) ; 6 chiffres acceptés, zéro initial compris (012345)',
      toutRefuse && ok(encoreCarol) && six.status === 'ok' && zero.status === 'ok' && ok(zeroOk) && remplace.error === 'auth', J({ refus: rep.map(([c, r]) => r.error || r.status), encoreCarol: encoreCarol.status, six: six.status, zero: zero.status, zeroOk: zeroOk.status, remplace: remplace.error }));
  }
  {
    const X = neuf();
    X.compte(BOB, 'Bob', '4321'); X.compte(DAVE, 'Dave', 'Ab1!');                           // des anciens codes, posés avant la règle : 4 chiffres, 4 caractères mêlés
    const pour = (email, code) => ({ lec: lire(X, email, code).status, get: X.get({ action: 'loadProfile', email, authCode: code }).j.status, ecr: X.post({ action: 'saveProfile', email, authCode: code, name: 'N' }).j.status, jeton: X.post({ action: 'issueTokenByCode', email, authCode: code }).j.status });
    const bons = [pour(BOB, '4321'), pour(DAVE, 'Ab1!')];
    const faux = [lire(X, BOB, '4322').error, lire(X, DAVE, 'Ab1?').error];
    const Y = neuf(); Y.compte(BOB, 'Bob', '4321'); for (let i = 0; i < 5; i++) lire(Y, BOB, 'faux' + i);
    const verrouille = lire(Y, BOB, '4321');
    t('B-F3VERROU-T11b ⭐⭐ les ANCIENS codes (4 chiffres, 4 caractères mêlés) restent valides sur tous les chemins — lecture POST, lecture GET, écriture, jeton par code ; un mauvais code reste « auth » ; et ils sont verrouillés comme les autres après 5 échecs',
      bons.every(b => b.lec === 'ok' && b.get === 'ok' && b.ecr === 'ok' && b.jeton === 'ok') && faux.every(e => e === 'auth') && verrouille.error === 'locked', J({ bons, faux, verrouille: verrouille.error }));
  }
  {
    const Y = neuf(); for (let i = 0; i < 5; i++) lire(Y, ALICE, 'faux' + i);
    Y.avancer(2 * MIN); Y.post({ action: 'sendConfirmCode', email: ALICE });
    const cm = (/\d{6}/.exec(String(Y.mails[Y.mails.length - 1][1])) || [''])[0];
    const refus = Y.post({ action: 'setAccessCode', email: ALICE, code: cm, newCode: '1234' }).j;       // un format invalide, pendant un verrou
    const toujours = lire(Y, ALICE, CODE_A);                                                 // le refus n'a rien défait : le verrou et l'ancien code sont intacts
    const pose = Y.post({ action: 'setAccessCode', email: ALICE, code: cm, newCode: '739201' }).j;   // le MÊME code e-mail sert encore : il n'a pas été consommé par le refus
    const ouvre = lire(Y, ALICE, '739201');
    t('B-F3VERROU-T11c ⭐⭐ récupération par e-mail : un format invalide est refusé AVANT toute vérification — le code reçu par e-mail n\'est pas consommé, le verrou et l\'ancien code ne bougent pas ; le même code e-mail pose ensuite un code de 6 chiffres, qui ouvre aussitôt',
      refus.error === 'format' && toujours.error === 'locked' && pose.status === 'ok' && ok(ouvre), J({ refus: refus.error, toujours: toujours.error, pose: pose.status, ouvre: ouvre.status }));
  }

  // ── T12 : sans cache, le plafond du jour tient encore ; une panne de cache ne casse rien ──
  {
    const X = neuf({ cache: 'panne' });
    let verrouAvant = false;
    for (let r = 0; r < 5; r++) { for (let i = 0; i < 4; i++) { const x = lire(X, ALICE, 'faux-' + r + '-' + i); if (x.error !== 'auth') verrouAvant = true; } X.avancer(16 * MIN); }
    const bon = lire(X, ALICE, CODE_A);
    const Z = neuf({ cache: 'panne' });
    const sain = lire(Z, ALICE, CODE_A);
    t('B-F3VERROU-T12 ⭐⭐ cache indisponible (il lève) : aucune exception, un bon code passe, et le plafond du jour (20) verrouille quand même',
      !verrouAvant && bon.error === 'locked' && ok(sain), J({ verrouAvant, bon: court(J(bon), 90), sain: sain.status }));
  }

  // ── J : le jour du verrou est celui de PARIS (arbitrage de Michel, 30/11 : « remise à zéro à minuit, heure de Paris ») ──
  {
    // (le double formate en UTC par défaut ; ces témoins demandent le fuseau RÉEL : `tzReel`)
    const rondes = (X, debut) => { X.horloge.t = debut; const ech = []; for (let r = 0; r < 5; r++) { for (let i = 0; i < 4; i++) ech.push(lire(X, ALICE, 'j-' + r + '-' + i).error); X.avancer(16 * MIN); } return ech; };
    const attendre = (X, ms) => { X.horloge.t = ms; };
    // J1 · heure d'hiver (UTC+1) : minuit à Paris = 23:00 UTC
    {
      const X = neuf({ tzReel: true }); const ech = rondes(X, Date.UTC(2026, 10, 30, 21, 0, 0));          // 22:00 à Paris → vingt échecs sans jamais verrouiller (fenêtres de 15 min)
      attendre(X, Date.UTC(2026, 10, 30, 22, 50, 0)); const avant = lire(X, ALICE, CODE_A);              // 23:50 à Paris : verrouillé, dix minutes avant minuit
      attendre(X, Date.UTC(2026, 10, 30, 22, 59, 30)); const presque = lire(X, ALICE, CODE_A);
      attendre(X, Date.UTC(2026, 10, 30, 23, 1, 0)); const apres = lire(X, ALICE, CODE_A);                // 00:01 à Paris, le 1ᵉʳ décembre — le jour UTC n'a PAS changé
      t('B-F3VERROU-J1 ⭐⭐⭐ heure d\'hiver : vingt échecs dans le jour de Paris → le bon code est refusé à 23:50 (délai annoncé ≈ 10 min, pas ≈ 70) et encore à 23:59:30 ; à 00:01 heure de Paris — alors que le jour UTC n\'a pas changé — il est accepté (remise à zéro à minuit, heure de Paris)',
        ech.every(e => e === 'auth') && avant.error === 'locked' && Math.abs(avant.retryAfterSec - 600) <= 3 && presque.error === 'locked' && ok(apres), J({ avant, presque: presque.error, apres: apres.status }));
    }
    // J2 · heure d'été (UTC+2) : minuit à Paris = 22:00 UTC
    {
      const X = neuf({ tzReel: true }); const ech = rondes(X, Date.UTC(2026, 6, 14, 19, 0, 0));           // 21:00 à Paris
      attendre(X, Date.UTC(2026, 6, 14, 21, 50, 0)); const avant = lire(X, ALICE, CODE_A);                // 23:50 à Paris
      attendre(X, Date.UTC(2026, 6, 14, 22, 1, 0)); const apres = lire(X, ALICE, CODE_A);                 // 00:01 à Paris, le 15 juillet
      t('B-F3VERROU-J2 ⭐⭐ heure d\'été : même règle — refusé à 23:50 (≈ 10 min annoncées), accepté à 00:01 heure de Paris (22:01 UTC)',
        ech.every(e => e === 'auth') && avant.error === 'locked' && Math.abs(avant.retryAfterSec - 600) <= 3 && ok(apres), J({ avant, apres: apres.status }));
    }
    // J3 · minuit UTC ne remet RIEN à zéro ; le réglage du projet dit Paris
    {
      const X = neuf({ tzReel: true }); const ech = rondes(X, Date.UTC(2026, 10, 30, 23, 10, 0));         // 00:10 à Paris, le 1ᵉʳ décembre : les rondes traversent minuit UTC (23:58 → 00:14)
      attendre(X, Date.UTC(2026, 11, 1, 0, 30, 0)); const lendemainUTC = lire(X, ALICE, CODE_A);         // 01:30 à Paris : le jour UTC a changé, pas celui de Paris
      attendre(X, Date.UTC(2026, 11, 1, 22, 59, 30)); const tard = lire(X, ALICE, CODE_A);
      attendre(X, Date.UTC(2026, 11, 1, 23, 0, 30)); const apres = lire(X, ALICE, CODE_A);                // 00:00:30 à Paris, le 2 décembre
      const reglage = (() => { try { return JSON.parse(fs.readFileSync(path.join(RACINE, 'appsscript.json'), 'utf8')).timeZone; } catch (e) { return 'illisible'; } })();
      t('B-F3VERROU-J3 ⭐⭐⭐ minuit UTC ne remet rien à zéro : vingt échecs répartis de part et d\'autre de minuit UTC (même jour de Paris) verrouillent encore à 01:30 (≈ 21 h annoncées) et à 23:59:30 ; accepté à 00:00:30 le jour de Paris suivant ; et le réglage du projet Apps Script dit « Europe/Paris »',
        ech.every(e => e === 'auth') && lendemainUTC.error === 'locked' && Math.abs(lendemainUTC.retryAfterSec - 81000) <= 3 && tard.error === 'locked' && ok(apres) && reglage === 'Europe/Paris', J({ lendemainUTC, tard: tard.error, apres: apres.status, reglage }));
    }
  }

  // ── T13 : forme des réponses ; rien de secret n'en sort ──
  {
    const X = neuf();
    const faux = lire(X, ALICE, 'faux');
    rater(X, 4);
    const v = lire(X, ALICE, CODE_A);
    const sec = String(X.props['auth_' + ALICE]);
    const sel = sec.split('$')[0], hash = sec.split('$')[1];
    const texte = J(v) + J(faux);
    t('B-F3VERROU-T13a ⭐ un mauvais code garde la forme historique ({status:"error", error:"auth", blocked:false, needsCode:false}) ; un verrou a sa propre forme ({error:"locked", blocked:true, retryAfterSec entier}) — jamais error:"auth"',
      faux.status === 'error' && faux.error === 'auth' && faux.blocked === false && faux.needsCode === false && v.status === 'error' && v.error === 'locked' && v.blocked === true && Number.isInteger(v.retryAfterSec),
      J({ faux, v }));
    t('B-F3VERROU-T13b ⭐ aucune réponse ne porte le sel, l\'empreinte du code, le code lui-même ni une adresse',
      texte.indexOf(sel) < 0 && texte.indexOf(hash) < 0 && texte.indexOf(CODE_A) < 0 && !/example\.test/.test(texte), court(texte, 160));
    const D2 = neuf();
    const sans = lire(D2, DAVE, 'x');
    t('B-F3VERROU-T13c · un compte sans code, lecture stricte : « needsCode » comme avant (jamais « verrouillé »)',
      sans.status === 'error' && sans.error === 'auth' && sans.needsCode === true && sans.blocked === false, J(sans));
  }

  // ── T14 : chaque compte a SON verrou ; ceux de GET et du jeton aussi ──
  {
    const X = neuf();
    rater(X, 5);
    const carol = lire(X, CAROL, CODE_B);
    const get = X.get({ action: 'loadProfile', email: ALICE, authCode: CODE_A }).j;
    const jeton = X.post({ action: 'issueTokenByCode', email: ALICE, authCode: CODE_A }).j;
    t('B-F3VERROU-T14a ⭐⭐ le verrou d\'Alice n\'enferme pas Carol ; il s\'applique aussi à la lecture par GET et à la demande de jeton par code (aucun jeton émis)',
      ok(carol) && get.error === 'locked' && jeton.error === 'locked' && !jeton.token, J({ carol: carol.status, get: get.error, jeton: jeton.error }));
    const Y = neuf();
    for (let i = 0; i < 5; i++) Y.post({ action: 'issueTokenByCode', email: ALICE, authCode: 'faux' + i });
    const apres = lire(Y, ALICE, CODE_A);
    t('B-F3VERROU-T14b ⭐ les essais par la route du jeton comptent dans le MÊME verrou que la lecture (un seul propriétaire du compte des échecs)',
      apres.error === 'locked', court(J(apres), 100));
  }

  // ── T15 : le jeton ne contourne pas le code ; les exemptions ne s'ouvrent pas aux appels sans code ──
  {
    const X = neuf();
    const tokA = X.jeton(ALICE);
    const sansCode = lire(X, ALICE, '', tokA);
    t('B-F3VERROU-T15 ⭐⭐ un jeton valide n\'ouvre PAS un compte protégé sans le bon code (le verrou n\'est pas un laissez-passer) : lecture avec jeton et sans code → refusée',
      sansCode.status === 'error' && sansCode.error === 'auth', court(J(sansCode), 100));
  }

  /* ═══ T19 → T22 · LA RÉCUPÉRATION PAR E-MAIL SOUS CONCURRENCE (03/12/2026 — deux défauts MESURÉS au banc à fils d'exécution, hors dépôt) ═══
     ⚠️ CE QUE CES TÉMOINS PROUVENT, ET NE PROUVENT PAS : le simulateur est MONO-FIL. Il ne peut pas jouer la course ; il fige le MÉCANISME qui la ferme — le verrou est TENU pendant l'opération sensible,
     et la preuve par e-mail ne dépend JAMAIS de lui (T16c). Que la course soit RÉELLEMENT fermée est mesuré à part (fils d'exécution réels : 1 seul « ok » par code et 5 essais exactement, 60/60 ;
     course du candidat 0/195 contre 3/195 avant) et à ne pas relire ici comme prouvé. */
  const _code = X => (/\d{6}/.exec(String(X.mails[X.mails.length - 1][1])) || [''])[0];
  const _envoyer = X => { X.avancer(2 * MIN); X.post({ action: 'sendConfirmCode', email: ALICE }); return _code(X); };
  // ── T19 : la récupération EFFACE sous le même verrou que les tentatives évaluées — et efface QUAND MÊME sans lui ──
  {
    const X = neuf(); rater(X, 4);
    const vu = { fenetre: null, jour: null };
    const rm = X.cache.remove; X.cache.remove = function (k) { if (k === 'af_' + ALICE) vu.fenetre = X.verrou.tenu; return rm.apply(this, arguments); };
    const reelP = X.ctx.PropertiesService.getScriptProperties();
    X.ctx.PropertiesService = { getScriptProperties: () => new Proxy(reelP, { get: (c, p) => (p === 'deleteProperty' ? (cle => { if (cle === 'authfail_' + ALICE) vu.jour = X.verrou.tenu; return c.deleteProperty(cle); }) : c[p]) }) };
    const cm = _envoyer(X), avant = inscrits(X, ALICE);
    const pose = X.post({ action: 'setAccessCode', email: ALICE, code: cm, newCode: '739201' }).j;
    t('B-F3VERROU-T19a ⭐⭐⭐ la récupération par e-mail efface la fenêtre ET le compteur du jour pendant qu\'elle TIENT le verrou d\'utilisateur (la tentative en vol qui inscrit son échec après la remise à zéro ne peut plus ressusciter les échecs périmés) ; le verrou est rendu ensuite et le nouveau code ouvre',
      ok(pose) && avant.fenetre === 4 && vu.fenetre === true && vu.jour === true && X.verrou.tenu === false && X.verrou.prises === X.verrou.rendus && ok(lire(X, ALICE, '739201')) && inscrits(X, ALICE).fenetre === 0, J({ pose: pose.status, avant, vu, tenu: X.verrou.tenu }));
    const fautes = [];
    for (const [lib, regler] of [['verrou occupé', V => { V.occupe = true; }], ['getUserLock lève', V => { V.panne = 'getUserLock'; }], ['tryLock lève', V => { V.panne = 'tryLock'; }]]) {
      const Y = neuf(); rater(Y, 4); regler(Y.verrou);
      const c2 = _envoyer(Y), p2 = Y.post({ action: 'setAccessCode', email: ALICE, code: c2, newCode: '739201' }).j;
      Y.verrou.occupe = false; Y.verrou.panne = null;
      const ins = inscrits(Y, ALICE);
      if (!(ok(p2) && ins.fenetre === 0 && ins.jour === 0 && ok(lire(Y, ALICE, '739201')))) fautes.push(lib + ' : ' + J({ pose: p2.status, ins }));
    }
    t('B-F3VERROU-T19b ⭐⭐⭐ verrou d\'utilisateur indisponible (occupé · le service lève · `tryLock` lève) : la récupération EFFACE QUAND MÊME la fenêtre et le compteur du jour (4 échecs → 0) et le nouveau code ouvre — elle ne dépend JAMAIS du verrou',
      fautes.length === 0, J(fautes));
    const Z = neuf(); rater(Z, 4); Z.verrou.attentes.length = 0; lire(Z, ALICE, 'mauvais-suivant');
    t('B-F3VERROU-T19c · une tentative évaluée attend toujours 3 s le verrou (la remise à zéro et le code en attente ne changent pas son délai)', Z.verrou.attentes.length === 1 && Z.verrou.attentes[0] === 3000, J(Z.verrou.attentes));
  }
  // ── T20 : le code en attente (`pending_confirms`) se lit, se modifie et se réécrit SOUS le verrou d'utilisateur ──
  {
    const fautes = []; let essais = 0;
    for (const [lib, corps, attendu] of [['code incorrect', code => ({ action: 'verifyConfirmCode', email: ALICE, code: code === '000000' ? '111111' : '000000' }), 'invalid'],
      ['bon code (vérification)', code => ({ action: 'verifyConfirmCode', email: ALICE, code }), 'ok'], ['bon code (code perso)', code => ({ action: 'setAccessCode', email: ALICE, code, newCode: '739201' }), 'ok'],
      ['code incorrect (code perso)', code => ({ action: 'setAccessCode', email: ALICE, code: code === '000000' ? '111111' : '000000', newCode: '739201' }), 'invalid']]) {
      const X = neuf(); const cm = _envoyer(X);
      const ops = []; const reelP = X.ctx.PropertiesService.getScriptProperties();
      X.ctx.PropertiesService = { getScriptProperties: () => new Proxy(reelP, { get: (c, p) => ((p === 'getProperty' || p === 'setProperty') ? ((cle, v) => { if (cle === 'pending_confirms') ops.push([p, X.verrou.tenu]); return p === 'getProperty' ? c.getProperty(cle) : c.setProperty(cle, v); }) : c[p]) }) };
      X.verrou.attentes.length = 0; const p0 = X.verrou.prises;
      const r = X.post(corps(cm)).j;
      essais++;
      const lu = ops.filter(o => o[0] === 'getProperty'), ecrit = ops.filter(o => o[0] === 'setProperty');
      if (!((r.status === attendu) && lu.length >= 1 && ecrit.length >= 1 && ops.every(o => o[1] === true) && X.verrou.attentes[0] === 10000 && X.verrou.prises > p0 && X.verrou.tenu === false && X.verrou.prises === X.verrou.rendus))
        fautes.push(lib + ' : ' + J({ statut: r.status, ops: ops.map(o => o.join(':')), attentes: X.verrou.attentes, tenu: X.verrou.tenu }));
    }
    t('B-F3VERROU-T20 ⭐⭐⭐ `verifyConfirmCode` et `setAccessCode` (bon code ET code incorrect) lisent ET réécrivent le code en attente pendant qu\'ils TIENNENT le verrou d\'utilisateur, l\'attendent 10 s au plus, et le rendent — jamais de lecture ni d\'écriture hors verrou',
      fautes.length === 0 && essais === 4, J(fautes));
  }
  // ── T21 : « au mieux » — sans verrou, la preuve par e-mail marche COMME AVANT (aucun refus de plus, aucun « indisponible ») ──
  {
    const fautes = [];
    for (const [lib, regler] of [['verrou occupé', V => { V.occupe = true; }], ['getUserLock lève', V => { V.panne = 'getUserLock'; }], ['tryLock lève', V => { V.panne = 'tryLock'; }]]) {
      const X = neuf(); regler(X.verrou); const cm = _envoyer(X), faux = cm === '000000' ? '111111' : '000000';
      const a = X.post({ action: 'verifyConfirmCode', email: ALICE, code: faux }).j, b = X.post({ action: 'verifyConfirmCode', email: ALICE, code: cm, appareil: 'banc' }).j;
      const c2 = _envoyer(X), d = X.post({ action: 'setAccessCode', email: ALICE, code: c2, newCode: '739201' }).j;
      if (!(a.status === 'invalid' && b.status === 'ok' && typeof b.token === 'string' && d.status === 'ok')) fautes.push(lib + ' : ' + J({ a: a.status, b: b.status, d: d.status }));
    }
    t('B-F3VERROU-T21 ⭐⭐⭐ verrou d\'utilisateur indisponible (3 régimes) : « invalid » pour un mauvais code, « ok » AVEC jeton pour le bon, récupération « ok » — jamais « indisponible », jamais bloqué (le code en attente n\'est protégé qu\'AU MIEUX, comme la récupération de F3)',
      fautes.length === 0, J(fautes));
  }
  // ── T22 : toutes les issues du code en attente gardent leur réponse (la fonction a été recomposée : ce qui existait n'a pas bougé) ──
  {
    const X = neuf(); const rep = (corps) => X.post(corps).j.status, E = ALICE;
    const nocode = rep({ action: 'setAccessCode', email: E, code: '123456', newCode: '739201' });
    const cm = _envoyer(X), faux = cm === '000000' ? '111111' : '000000';
    const cinq = []; for (let i = 0; i < 5; i++) cinq.push(rep({ action: 'verifyConfirmCode', email: E, code: faux }));
    const sixieme = rep({ action: 'verifyConfirmCode', email: E, code: cm }), septieme = rep({ action: 'verifyConfirmCode', email: E, code: cm });
    const Y = neuf(); const cy = _envoyer(Y); Y.avancer(15 * MIN + 1000);
    const expire = Y.post({ action: 'verifyConfirmCode', email: ALICE, code: cy }).j.status, apres = Y.post({ action: 'verifyConfirmCode', email: ALICE, code: cy }).j.status;
    const W = neuf(); const cw = _envoyer(W); W.avancer(14 * MIN + 59000);
    const limite = W.post({ action: 'verifyConfirmCode', email: ALICE, code: cw }).j.status;
    const V = neuf(); const cv = _envoyer(V);
    const premiere = V.post({ action: 'setAccessCode', email: ALICE, code: cv, newCode: '739201' }).j.status, rejouee = V.post({ action: 'setAccessCode', email: ALICE, code: cv, newCode: '135790' }).j.status, verifiee = V.post({ action: 'verifyConfirmCode', email: ALICE, code: cv }).j.status;
    const gardee = lire(V, ALICE, '739201').status !== 'error' && lire(V, ALICE, '135790').error === 'auth';
    const U = neuf(); const c1 = _envoyer(U), c1bis = (U.avancer(30000), U.post({ action: 'sendConfirmCode', email: ALICE }).j), nbMails = U.mails.length;
    // le MÊME plafond et la MÊME consommation par l'AUTRE porte : la récupération (code perso) — et la vérification d'e-mail rejouée
    const R = neuf(); const cr = _envoyer(R), fauxR = cr === '000000' ? '111111' : '000000';
    const cinqR = []; for (let i = 0; i < 5; i++) cinqR.push(R.post({ action: 'setAccessCode', email: ALICE, code: fauxR, newCode: '739201' }).j.status);
    const sixR = R.post({ action: 'setAccessCode', email: ALICE, code: cr, newCode: '739201' }).j.status, septR = R.post({ action: 'setAccessCode', email: ALICE, code: cr, newCode: '739201' }).j.status;
    const S = neuf(); const cs = _envoyer(S);
    const v1 = S.post({ action: 'verifyConfirmCode', email: ALICE, code: cs }).j.status, v2 = S.post({ action: 'verifyConfirmCode', email: ALICE, code: cs }).j.status;
    t('B-F3VERROU-T22 ⭐⭐ le code en attente garde TOUTES ses issues : aucun code « nocode » · 5 faux « invalid » puis le 6ᵉ — même avec le BON code — « toomany » puis « nocode » · 15 min : « expired » puis « nocode » (et à 14 min 59 s encore « ok ») · un code RÉUTILISÉ : « ok » puis « nocode » ×2, sans écraser le code posé (vérification d\'e-mail rejouée : « ok » puis « nocode ») · les 5 faux et le « toomany » valent AUSSI par la récupération (code perso) · un 2ᵉ envoi avant 60 s : « cooldown », aucun 2ᵉ e-mail',
      nocode === 'nocode' && cinq.every(s => s === 'invalid') && sixieme === 'toomany' && septieme === 'nocode' && expire === 'expired' && apres === 'nocode' && limite === 'ok'
      && premiere === 'ok' && rejouee === 'nocode' && verifiee === 'nocode' && gardee && c1bis.cooldown === true && nbMails === 1 && /^\d{6}$/.test(c1)
      && cinqR.every(s => s === 'invalid') && sixR === 'toomany' && septR === 'nocode' && v1 === 'ok' && v2 === 'nocode',
      J({ nocode, cinq: cinq.join(','), sixieme, septieme, expire, apres, limite, premiere, rejouee, verifiee, gardee, cooldown: c1bis.cooldown, nbMails, cinqR: cinqR.join(','), sixR, septR, v1, v2 }));
  }
}

/* ══════════════════════════════ B-F3CLIENT — l'écran ══════════════════════════════ */
async function ecran(t0, b, PORT) {
  const t = (nom, cond, det) => t0(nom, cond, det == null ? det : masque(det));
  console.log('\n═══ B-F3CLIENT. F3 / F2 — la vraie app devant un verrou, une panne, un code à 6 chiffres, le panneau du plafond ═══');
  const EMAIL = 'avec.code@example.test', CODE = '482910', JETON = 'a'.repeat(64), AUTRE_JETON = 'b'.repeat(64);
  const json = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  const SEED_BASE = { ft4_name: 'Testeur', ft4_bw: '80', ft4_age: '30', ft4_ht: '178', ft4_gender: 'H', ft4_act: '1.55', ft4_work: 'bureau', ft4_goal: 'muscle', ft4_rest: '120' };
  let reels = 0, pagesErr = 0;
  /** Une page neuve : le vrai démarrage, un faux Apps Script qui répond `reponse(corps)`, les toasts relevés dans `window.__toasts`. */
  const ouvrir = async (o) => {
    o = o || {};
    const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' });
    const st = { appels: [], reponse: o.reponse || (() => ({ status: 'not_found' })) };
    await cx.route(/supabase\.co|anthropic\.com/, r => { reels++; return r.abort(); });
    await cx.route(/workers\.dev/, r => json(r, { status: 'ok', reply: 'ok' }));
    await cx.route(/api\.github\.com/, r => json(r, { workflow_runs: [] }));
    await cx.route(/script\.google\.com/, async r => {
      if (/test=1/.test(r.request().url())) return json(r, { status: 'online' });
      let c = {}; try { c = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* corps non JSON */ }
      st.appels.push(c);
      const rep = st.reponse(c);
      return rep == null ? r.abort('internetdisconnected') : json(r, rep);
    });
    const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => { errs.push(x.message); pagesErr++; });
    const graine = Object.assign({}, o.stock || {});
    await pg.addInitScript(`(()=>{try{ if(!sessionStorage.getItem('_f3')){ sessionStorage.setItem('_f3','1'); localStorage.clear();
      const D=${JSON.stringify(graine)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k])); } }catch(e){}
      document.addEventListener('DOMContentLoaded',()=>{ try{ const el=document.getElementById('toast'); window.__toasts=[]; if(el) new MutationObserver(()=>{ window.__toasts.push(el.textContent); }).observe(el,{childList:true,characterData:true,subtree:true}); }catch(e){} });})();`);
    await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(o.attente || 2500);
    return { cx, pg, st, errs };
  };
  const etat = pg => pg.evaluate(() => ({ code: localStorage.getItem('ft4_authcode') || '', flag: localStorage.getItem('ft4_restau_attendue'), ob2: localStorage.getItem('ft4_ob2'),
    refus: localStorage.getItem('ft4_auth_refus'), refuseeMem: !!window._ftAuthRefusee,
    toasts: (window.__toasts || []).join(' | '), dernier: ((document.getElementById('toast') || {}).textContent || ''),
    obMsg: ((document.getElementById('ob-email-msg') || {}).innerText || '').replace(/\s+/g, ' '), restStatus: ((document.getElementById('restore-status') || {}).innerText || '').replace(/\s+/g, ' '),
    carte: ((document.getElementById('email-verify-card') || {}).innerText || '').replace(/\s+/g, ' ') }));
  const lectures = X => X.st.appels.filter(c => c.action === 'loadProfile');
  const VERROU = n => ({ status: 'error', error: 'locked', blocked: true, retryAfterSec: n });
  const INDISPO = { status: 'error', error: 'unavailable', retryable: true };
  const restaurerOb = async (pg) => { await pg.evaluate(x => { obShowRestore(); document.getElementById('ob-email').value = x; obDoRestore(); }, EMAIL); await pg.waitForTimeout(1500); };
  const commencer = async (pg) => {
    await pg.evaluate(() => { try { obSetGender('H'); } catch (e) {} const n = document.getElementById('ob-name'); if (n) n.value = 'Nouveau'; obGoTo(5); });
    await pg.evaluate(x => { document.getElementById('ob-email-final').value = x; }, EMAIL);
    const h = await pg.$('#ob-start-btn'); await h.scrollIntoViewIfNeeded(); await h.click(); await pg.waitForTimeout(1800);
  };

  // ── C1 / C2 : « Restaurer mes données » sur un nouveau téléphone ──
  for (const [lib, rep, attendu] of [['verrouillé (10 min)', VERROU(600), /10 min/], ['indisponible', INDISPO, /indisponible/]]) {
    const X = await ouvrir({ reponse: c => (c.action === 'loadProfile' ? rep : { status: 'ok' }) });
    await X.pg.evaluate(c => localStorage.setItem('ft4_authcode', c), CODE);
    await restaurerOb(X.pg);
    const e = await etat(X.pg);
    t('B-F3CLIENT-C1 ⭐⭐⭐ restauration, compte ' + lib + ' : le code rangé sur l\'appareil n\'est PAS effacé, le compte reste en attente (aucun compte neuf), le message dit le vrai délai ou la panne — ni « code incorrect » ni « demain »',
      e.code === CODE && e.flag === '1' && e.ob2 === null && attendu.test(e.dernier) && !/demain|incorrect/i.test(e.dernier + e.toasts) && !/Code incorrect/.test(e.obMsg + e.restStatus), J(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ reponse: c => (c.action === 'loadProfile' ? { status: 'error', error: 'auth', blocked: false, needsCode: false } : { status: 'ok' }) });
    await X.pg.evaluate(c => localStorage.setItem('ft4_authcode', c), CODE);
    await restaurerOb(X.pg);
    const e = await etat(X.pg);
    t('B-F3CLIENT-C1b ⭐⭐ garde : un VRAI code incorrect (error:"auth") fait toujours ce qu\'il faisait — le code saisi est effacé et la saisie redemandée',
      e.code === '' && /Code incorrect/.test(await X.pg.evaluate(() => (document.getElementById('ob-code-wrap') || {}).innerText || '')), J(e));
    await X.cx.close();
  }

  // ── C3 : « COMMENCER » avec une adresse dont le compte est verrouillé ──
  for (const [lib, rep, attendu] of [['verrouillé (14 min)', VERROU(840), /14 min/], ['ancien serveur : auth + blocked', { status: 'error', error: 'auth', blocked: true }, /plus tard/]]) {
    const X = await ouvrir({ reponse: c => (c.action === 'loadProfile' ? rep : { status: 'ok' }) });
    await X.pg.evaluate(c => localStorage.setItem('ft4_authcode', c), CODE);
    await commencer(X.pg);
    const e = await etat(X.pg);
    const ecritures = X.st.appels.filter(c => c.action === 'saveProfile' || c.action === 'logSession').length;
    t('B-F3CLIENT-C3 ⭐⭐⭐ « COMMENCER », compte ' + lib + ' : l\'inscription ne se termine PAS en compte neuf, aucune écriture vers le cloud, le code rangé reste, le message dit le vrai délai (plus de « demain » écrit en dur)',
      e.ob2 === null && e.flag === '1' && e.code === CODE && ecritures === 0 && attendu.test(e.obMsg) && !/demain/i.test(e.obMsg), J({ e, ecritures }));
    await X.cx.close();
  }

  // ── C4 : saisie du code depuis le bandeau « Sauvegarde en ligne en pause » ──
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? VERROU(1500) : { status: 'ok' }) });
    X.pg.once('dialog', d => d.accept('654321'));
    await X.pg.evaluate(() => _saisirCodeResync()); await X.pg.waitForTimeout(900);
    const e = await etat(X.pg);
    t('B-F3CLIENT-C4 ⭐⭐ saisie du code pendant un verrou : le message dit « 25 min » (pas « demain »), et le code saisi n\'est pas mémorisé comme s\'il était bon',
      /25 min/.test(e.dernier) && !/demain/i.test(e.dernier) && e.code === '', J(e));
    await X.cx.close();
  }

  // ── C11 : Profil → Restaurer (setup.js) ──
  for (const [lib, rep, attendu] of [['verrouillé (7 min)', VERROU(420), /7 min/], ['indisponible', INDISPO, /indisponible/]]) {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: CODE }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? rep : { status: 'ok' }) });
    await X.pg.evaluate(x => { openRestoreAccount(); document.getElementById('restore-email-inp').value = x; doRestoreAccount(); }, EMAIL);
    await X.pg.waitForTimeout(1200);
    const e = await etat(X.pg);
    t('B-F3CLIENT-C11 ⭐⭐ Profil → Restaurer, compte ' + lib + ' : le message dit le vrai délai ou la panne (pas « code incorrect », pas de champ de saisie réclamé), et le code rangé reste',
      e.code === CODE && attendu.test(e.restStatus) && !/Code incorrect|Entre ton code/.test(e.restStatus), J(e));
    await X.cx.close();
  }

  // ── C5 / C6 : le démarrage d'une app déjà installée ──
  for (const [lib, rep, attendu] of [['verrouillé (14 min)', VERROU(840), /14 min/], ['indisponible', INDISPO, /indisponible/]]) {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: CODE }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? rep : (c.action === 'issueTokenByCode' ? rep : { status: 'ok' })) });
    const e = await etat(X.pg);
    t('B-F3CLIENT-C5 ⭐⭐⭐ démarrage, compte ' + lib + ' : le code rangé reste, le message dit le vrai délai, et AUCUN bandeau « saisis ton code » ni drapeau de refus n\'est posé (le code est bon : ce n\'est pas un refus d\'authentification)',
      e.code === CODE && attendu.test(e.toasts) && !/demain/i.test(e.toasts) && e.refus === null && e.refuseeMem === false && !/en pause|saisis le code/i.test(e.carte), J(e));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: '000000' }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? { status: 'error', error: 'auth', blocked: false, needsCode: false } : { status: 'ok' }) });
    const e = await etat(X.pg);
    t('B-F3CLIENT-C6 ⭐⭐ garde : un vrai refus d\'authentification au démarrage (mauvais code) pose toujours le drapeau, le bandeau « Sauvegarde en ligne en pause » et le message « saisis ton code »',
      e.refus === '1' && e.refuseeMem === true && /en pause/i.test(e.carte) && /saisis ton code/.test(e.toasts), J(e));
    await X.cx.close();
  }

  // ── C7 : une lecture présente le jeton de l'appareil (quand il en a un, pour CE compte) ──
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: CODE, ft4_devtoken: JETON, ft4_devtoken_compte: EMAIL }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? { status: 'not_found' } : { status: 'ok' }) });
    const dem = lectures(X);
    await X.pg.evaluate(async () => { try { await _fetchRestoreRaw('avec.code@example.test'); } catch (e) {} try { await _silentCloudRestore('avec.code@example.test'); } catch (e) {} });
    await X.pg.waitForTimeout(500);
    const toutes = lectures(X);
    t('B-F3CLIENT-C7 ⭐⭐⭐ appareil au jeton : la lecture du démarrage, celle de la restauration et celle de la reconnexion portent le jeton ET le code (le jeton seul n\'ouvre rien)',
      dem.length >= 1 && dem.every(c => c.token === JETON && c.authCode === CODE) && toutes.length >= 3 && toutes.every(c => c.token === JETON && c.authCode === CODE), J(toutes.map(c => [c.token ? c.token.slice(0, 3) : null, c.authCode])));
    await X.cx.close();
  }
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: CODE, ft4_devtoken: AUTRE_JETON, ft4_devtoken_compte: 'autre@example.test' }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? { status: 'not_found' } : { status: 'ok' }) });
    const Y = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL, ft4_authcode: CODE }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? { status: 'not_found' } : { status: 'ok' }) });
    const a = lectures(X), bb = lectures(Y);
    t('B-F3CLIENT-C7b ⭐⭐ le jeton d\'UN AUTRE compte n\'est jamais envoyé avec la lecture de celui-ci ; sans jeton, la lecture part sans clé « token » (forme inchangée)',
      a.length >= 1 && a.every(c => !('token' in c)) && bb.length >= 1 && bb.every(c => !('token' in c) && c.authCode === CODE), J({ a: a.map(c => Object.keys(c)), bb: bb.map(c => Object.keys(c)) }));
    await X.cx.close(); await Y.cx.close();
  }

  // ── C8 : un NOUVEAU code fait EXACTEMENT 6 chiffres ──
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL }, SEED_BASE), reponse: c => (c.action === 'authStatus' ? { status: 'ok', hasCode: false, emailVerified: true } : { status: 'ok' }) });
    const vue = () => X.pg.evaluate(() => { _protectStatus = { hasCode: false, emailVerified: true }; _renderProtect(); document.getElementById('ov-protect').classList.add('open'); });
    const saisir = async (sel, v) => { try { await X.pg.fill(sel, v, { timeout: 3000 }); return true; } catch (e) { return false; } };
    const sur = async (fn, arg) => { try { return await X.pg.evaluate(fn, arg); } catch (e) { return { erreur: String(e && e.message || e).slice(0, 80) }; } };
    const envoyes = () => X.st.appels.filter(c => c.action === 'setAccessCode' && 'newCode' in c);
    await vue();
    const libelle = await sur(() => (document.getElementById('protect-body') || {}).innerText || '');
    await sur(() => _protectProposerCode());
    const propose = await sur(() => document.getElementById('protect-newcode').value);
    const essayer = async (code) => { await vue(); await saisir('#protect-emailcode', '123456'); await saisir('#protect-newcode', code); const n0 = envoyes().length; await sur(() => protectActivate()); await X.pg.waitForTimeout(350); return { envoyes: envoyes().length - n0, toast: (await etat(X.pg)).dernier }; };
    const refuses = ['12345', '1234567', '1234', 'abcdef', '12345a', '12 3456', '12-3456', '٣٤٥٦٧٨'];   // 5 · 7 · 4 chiffres, lettres, mélange, espace, tiret, chiffres arabes
    const rep = []; for (const c of refuses) rep.push([c, await essayer(c)]);
    const six = await essayer('739201'), zero = await essayer('012345');
    const nouveaux = envoyes().map(c => c.newCode);
    const erreurs = await sur(() => ({ court: _protectErr({ error: 'court' }), format: _protectErr({ error: 'format' }) }));
    t('B-F3CLIENT-C8 ⭐⭐⭐ code perso : le libellé dit 6 chiffres ; 5, 7 ou 4 chiffres, lettres, mélange, espace, tiret et chiffres arabes sont refusés SANS requête (« exactement 6 chiffres ») ; 6 chiffres partent vers le serveur, zéro initial compris (012345, texte conservé) ; le code proposé fait 6 chiffres ; les erreurs « court » et « format » du serveur disent 6',
      typeof libelle === 'string' && /6 chiffres/.test(libelle) && !/min 4|4 chiffres/.test(libelle) && rep.every(([c, r]) => r.envoyes === 0 && /exactement 6 chiffres/.test(r.toast)) && six.envoyes === 1 && zero.envoyes === 1
        && J(nouveaux) === J(['739201', '012345']) && /^\d{6}$/.test(String(propose)) && /exactement 6 chiffres/.test(String(erreurs.court)) && /exactement 6 chiffres/.test(String(erreurs.format)),
      J({ libelle: String(libelle).slice(0, 160), rep: rep.map(([c, r]) => [c, r.envoyes]), six: six.envoyes, zero: zero.envoyes, nouveaux, propose, erreurs }));
    await X.cx.close();
  }
  // ── C8c : SAISIR un code existant n'est soumis à aucun format — la règle des 6 chiffres ne vaut que pour en CRÉER un ──
  {
    const X = await ouvrir({ stock: Object.assign({ ft4_ob2: '1', ft4_email: EMAIL }, SEED_BASE), reponse: c => (c.action === 'loadProfile' ? { status: 'error', error: 'auth', blocked: false, needsCode: false } : { status: 'ok' }) });
    for (const ancien of ['4321', 'Ab1!']) { X.pg.once('dialog', d => d.accept(ancien)); await X.pg.evaluate(() => _saisirCodeResync()); await X.pg.waitForTimeout(700); }
    const lec = lectures(X).map(c => c.authCode);
    t('B-F3CLIENT-C8c ⭐⭐ un code EXISTANT (ancien : 4 chiffres, ou 4 caractères mêlés) saisi pour retrouver un compte part tel quel au serveur — la règle des 6 chiffres ne vaut que pour en CRÉER un, jamais pour en saisir un',
      lec.includes('4321') && lec.includes('Ab1!'), J(lec));
    await X.cx.close();
  }

  // ── C9 : le texte du délai ──
  {
    const X = await ouvrir({});
    const r = await X.pg.evaluate(() => { try { return ({ a: _authVerrouTexte({ error: 'locked', retryAfterSec: 30 }), b: _authVerrouTexte({ error: 'locked', retryAfterSec: 90 }), c: _authVerrouTexte({ error: 'locked', retryAfterSec: 840 }),
      d: _authVerrouTexte({ error: 'locked', retryAfterSec: 3600 }), e: _authVerrouTexte({ error: 'locked', retryAfterSec: 7000 }), f: _authVerrouTexte({ error: 'locked' }), g: _authVerrouTexte({ error: 'unavailable', retryable: true }),
      v1: _authEstVerrou({ error: 'auth', blocked: false }), v2: _authEstVerrou({ error: 'auth', blocked: true }), v3: _authEstVerrou({ error: 'locked' }), v4: _authEstVerrou({ status: 'ok' }), i1: _authEstIndispo({ error: 'unavailable' }), i2: _authEstIndispo({ error: 'auth' }) }); } catch (e) { return { erreur: String(e.message).slice(0, 80) }; } });
    t('B-F3CLIENT-C9 ⭐⭐ le délai est dit en minutes puis en heures (30 s → 1 min · 90 s → 2 min · 840 s → 14 min · 1 h · 7000 s → 2 h), sans « demain » ; sans délai, « plus tard » ; un code incorrect n\'est pas un verrou, l\'ancien « auth + blocked » en est un',
      /dans 1 min$/.test(r.a) && /dans 2 min$/.test(r.b) && /dans 14 min$/.test(r.c) && /dans 1 h$/.test(r.d) && /dans 2 h$/.test(r.e) && /plus tard/.test(r.f) && /indisponible/.test(r.g) && ![r.a, r.b, r.c, r.d, r.e, r.f].some(x => /demain/i.test(x))
        && r.v1 === false && r.v2 === true && r.v3 === true && r.v4 === false && r.i1 === true && r.i2 === false, J(r));
    await X.cx.close();
  }

  // ── C10 : le panneau « Plafond de dépense » (F2) ──
  {
    const aiUsage = o => Object.assign({ status: 'ok', used: 1, limit: 1000, date: '20261130', global: 25, globalMax: 600, emailMax: 50, uniqueUsers: 1, topUsers: [{ email: 'a@example.test', count: 25 }] }, o);
    const X = await ouvrir({});
    const il = Date.now() - 3600000, avant = Date.now() - 7200000, apres = Date.now() - 600000;
    const lire = async (usage) => {
      await X.cx.unroute(/script\.google\.com/);
      await X.cx.route(/script\.google\.com/, r => (/test=1/.test(r.request().url()) ? json(r, { status: 'online' }) : (/aiUsage/.test(r.request().url()) ? json(r, usage) : json(r, { status: 'ok' }))));
      return X.pg.evaluate(async () => { try { S.url = 'https://script.google.com/macros/s/AKtest/exec'; localStorage.setItem('ft4_admin_ok', '1'); await loadHealthAdmin(); const box = document.getElementById('admin-health'); return (box.textContent || '').replace(/\s+/g, ' '); } catch (e) { return 'ERREUR ' + e.message; } });
    };
    const iso = ms => new Date(ms).toISOString();
    const p1 = await lire(aiUsage({ capKnown: true, capArmed: true, capSeenAt: iso(il) }));
    const p2 = await lire(aiUsage({ capKnown: true, capArmed: true, capSeenAt: iso(il), capAnonAt: iso(apres) }));
    const p3 = await lire(aiUsage({ capKnown: true, capArmed: true, capSeenAt: iso(il), capAnonAt: iso(avant) }));
    const p4 = await lire(aiUsage({ capKnown: false, capArmed: false, capSeenAt: null, capAnonAt: iso(il) }));
    const p5 = await lire(aiUsage({ capKnown: false, capArmed: false, capSeenAt: null, capAnonAt: null }));
    const p6 = await lire(aiUsage({ capKnown: true, capArmed: false, capSeenAt: iso(il) }));
    t('B-F3CLIENT-C10a ⭐⭐ plafond armé, aucun appel sans secret : « ARMÉ », aucune mention d\'appel sans secret ; et le plafond annoncé pour tout le monde est celui du serveur (25 sur 600)',
      /ARMÉ/.test(p1) && !/DÉSARMÉ/.test(p1) && !/sans secret valide/.test(p1) && /25 sur 600/.test(p1), p1.slice(0, 300));
    t('B-F3CLIENT-C10b ⭐⭐⭐ un appel SANS secret arrivé APRÈS le dernier constat n\'efface pas « ARMÉ » mais l\'avertit (« sans secret valide depuis ce constat ») ; arrivé AVANT, il n\'avertit de rien',
      /ARMÉ/.test(p2) && !/DÉSARMÉ/.test(p2) && /sans secret valide depuis ce constat/.test(p2) && /ARMÉ/.test(p3) && !/sans secret valide/.test(p3), J({ p2: p2.slice(0, 260), p3: p3.slice(0, 200) }));
    t('B-F3CLIENT-C10c ⭐⭐ aucun constat authentifié mais des appels sans secret : « DÉSARMÉ », le secret manquant est nommé (FT_COUNT_TOKEN), « ni comptés ni bloqués » ; sans rien du tout : « pas encore constaté »',
      /DÉSARMÉ/.test(p4) && /FT_COUNT_TOKEN/.test(p4) && /ni comptés ni bloqués/.test(p4) && /pas encore constaté/.test(p5) && !/DÉSARMÉ/.test(p5), J({ p4: p4.slice(0, 260), p5: p5.slice(0, 160) }));
    t('B-F3CLIENT-C10d · une valeur ancienne (désarmé constaté, sans trace extérieure) reste lue : « DÉSARMÉ » + FT_COUNT_TOKEN',
      /DÉSARMÉ/.test(p6) && /FT_COUNT_TOKEN/.test(p6) && !/sans secret valide depuis/.test(p6), p6.slice(0, 260));
    await X.cx.close();
  }

  t('B-F3CLIENT-Z1 · 0 appel réel (Supabase, Anthropic) et aucune erreur de page pendant tout le bloc', reels === 0 && pagesErr === 0, J({ reels, pagesErr }));
  const propre = fs.readFileSync(__filename, 'utf8');
  t('B-F3CLIENT-Z2 · ce banc ne contient aucune adresse réelle (fixtures en example.test)', reelles(propre).length === 0, reelles(propre).length + ' adresse(s) non fictive(s)');
}

/* ══════════════════════════════ exports ══════════════════════════════ */
module.exports.serveurTests = function (t0) { f2(t0); f3(t0); };
module.exports.ecran = ecran;
module.exports.f2 = f2;
module.exports.f3 = f3;
module.exports.__interne = { srv, ACTIONS_IA, SECRET_COMPTAGE, T0, quota, usage, compter, verrouU, instrumenter, chevaucher, inscrits };
