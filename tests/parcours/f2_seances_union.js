/* ═════════════════════════════════════════════════════════════════════════════════════════════
   🧷 F2-A′ — les séances se FUSIONNENT par identifiant : plus aucune séance supprimée en silence (12/11/2026, décision de Michel)
   Bloc : B-F2A. Banc : tools/banc_f2_seances_union.js · contrôle négatif : tools/mut_f2_seances_union.py
   « Perdre encore 1 ou 2 séances n'est pas acceptable » : TOLÉRANCE ZÉRO. Le serveur garde TOUTES ses séances, ajoute celles de l'envoi, ne duplique pas.

   CONDUIT : le VRAI Code.js exécuté en local (vm Node, `serveur()` de nut_secu_p1.js) par sa vraie porte `doPost` (saveProfile) et `doGet` (loadProfile) ;
     pour la concurrence, DE VRAIS PROCESSUS (`tools/nut_serveur_proc.js`) sur des propriétés PARTAGÉES et un VRAI verrou entre processus (`mkdir`).
     Le « serveur d'AVANT » (master fd8bf703, ft-v1266) est RECONSTRUIT depuis le Code.js courant en remettant l'ancien bloc à sa place ; la reconstruction est comparée octet pour octet
     à `git show fd8bf703:Code.js` quand git est disponible (sinon dite « non vérifiable ici », jamais comptée comme un succès).
   OBSERVE : la liste des séances du compte telle que stockée (après décompression réelle), chaque réponse brute, le journal `Logger`, la télémétrie `HIST_SHRINK`, les octets du compte
     avant/après une panne d'écriture, les appels au verrou (pris / rendus).
   SIMULÉ : les services Google (propriétés en mémoire ou en fichiers, compression réelle zlib, Drive en mémoire), le quota de stockage (un plafond choisi par le banc : ce n'est PAS le plafond d'Apps Script).
   NE COUVRE PAS : le vrai déploiement Apps Script (son LockService réel, ses délais, ses vraies Script Properties et leur plafond de 512 Ko), le vrai Google, l'iPhone, le CLIENT (log.js n'est pas modifié :
     aucune troncature n'est rejouée ici — seulement ce que le serveur reçoit), le miroir Supabase (SR-b de tools/chaos/banc.js : il accepte toujours 500 → 50), les suppressions voulues (non propagées : F2-B).
   ⛔ DOCUMENTÉ, PAS GUÉRI : (1) une suppression volontaire ne se propage plus au serveur (section D) ; (2) le dernier arrivé gagne encore sur un MÊME identifiant modifié : l'ENSEMBLE des identifiants ne dépend pas
     de l'ordre des appareils, la VERSION d'une séance modifiée, si (section B) ; (3) une séance SANS identifiant modifiée reste en deux versions (un doublon vaut mieux qu'une perte) ; (4) une base ne fait que croître.
   ⛔⛔ DONNÉES INVENTÉES SEULEMENT : adresses du domaine réservé example.test (RFC 2606), séances « Développé couché » de chiffres fabriqués.
   ═════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { fork, execFileSync } = require('child_process');
const RACINE = path.join(__dirname, '..', '..');
const P1 = require('./nut_secu_p1.js');
const AIDE = require('../../tools/aide_restauration_v4.js');
/** 18/11/2026 : depuis le contrat v4, `adminRestore` exige `sourceEmail` (P1) et `etatAttendu` (P3) : le banc les ajoute comme le fait l'outil qualifié ; `X.postBrut` envoie tel quel (section P). */
const serveurQ = (o) => AIDE.envelopper(P1.serveur(o));
const J = JSON.stringify;
const copie = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const SECT = process.env.F2A_SEULEMENT || '';
const voulu = (x) => !SECT || SECT.split(',').indexOf(x) >= 0;
const info = (m) => console.log('   INFO ' + m);

/* ───────────── Données inventées : la forme réelle d'une séance (log.js `finishWorkout`) ───────────── */
const JOUR = 86400000, T0 = Date.UTC(2026, 7, 1);
const dateDe = (i) => new Date(T0 + i * JOUR).toISOString().slice(0, 10);
const seance = (i, p, o) => Object.assign({ id: (p || 's') + String(i).padStart(4, '0'), date: dateDe(i), ts: T0 + i * JOUR, startHour: 18, duration: 3600, volume: 500 + i, uniConv: 1, progLabel: 'Push',
  exs: [{ name: 'Développé couché', sets: [{ kg: 60 + (i % 20), reps: 8, done: true, type: 'normal' }] }], synced: true }, o || {});
const seances = (a, b, p) => { const l = []; for (let i = a; i <= b; i++) l.push(seance(i, p)); return l; };
const sansId = (i, o) => { const s = seance(i, 'x', o); delete s.id; delete s.ts; return s; };           // très ancienne séance : ni `id` ni `ts`
const tsSeul = (i, o) => { const s = seance(i, 't', o); delete s.id; return s; };                        // U-29 : ancienne séance SANS `id` mais AVEC son `ts` de création (recopié à chaque correction)
const seanceRiche = (i, rnd) => { const exs = []; for (let e = 0; e < 6; e++) { const sets = []; for (let k = 0; k < 4; k++) sets.push({ kg: Math.round((20 + rnd() * 100) * 2) / 2, reps: 5 + Math.floor(rnd() * 8), done: true, type: 'normal', rm1: Math.round(rnd() * 1500) / 10 }); exs.push({ name: ['Squat', 'Développé couché', 'Soulevé de terre', 'Tractions', 'Rowing barre', 'Dips', 'Curl', 'Extensions triceps'][(i + e) % 8], sets, note: '' }); }
  return { id: 1700000000000 + i * 86400000 + Math.floor(rnd() * 1000), date: dateDe(i), ts: T0 + i * JOUR, exs, volume: 3000 + i, uniConv: 1, synced: true, startHour: 18, duration: 4200, progLabel: 'Push A', calories: 300 + (i % 90) }; };   // une séance « réaliste » : 6 exercices × 4 séries de chiffres variés (le pire cas pour la taille et le temps)
const modifie = (s, note) => Object.assign(copie(s), { volume: (s.volume || 0) + 1, note: note || 'corrigée' });
const idsDe = (l) => l.filter((s) => s && typeof s === 'object').map((s) => s.id);

/* ───────────── LE CONTRAT, écrit À PART du code et par une AUTRE voie (boucles naïves, pas de tables) : c'est ce que le serveur doit faire ───────────── */
const canon = (v, sansSynced) => {
  if (Array.isArray(v)) return '[' + v.map((x) => canon(x, sansSynced)).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => !(sansSynced && k === 'synced')).sort().map((k) => J(k) + ':' + canon(v[k], sansSynced)).join(',') + '}';
  return String(J(v));
};
const valide = (s) => !!s && typeof s === 'object' && !Array.isArray(s);
const idOk = (id) => (typeof id === 'string' && id.trim() !== '') || (typeof id === 'number' && isFinite(id));
const tsOk = (ts) => typeof ts === 'number' && isFinite(ts) && ts > 0;
/** 17/11/2026 (contre-expertise ciblée, `F2-ancien-identite-ambigue`) : une séance SANS `id` valide n'a pour identité que son CONTENU (hors `synced`). `ts` + jour + mêmes exercices n'est PAS une preuve d'identité (oracle réécrit, voir la section U). */
const identBrute = (s) => (idOk(s.id) ? 'id:' + String(s.id) : 'fp:' + canon(s, true));
const ident = identBrute;
const identA = (s) => identBrute(s);
/** La liste EXACTE (ordre compris) que le contrat prescrit : la base intacte (remplacements en place) + les séances inconnues de l'envoi, ajoutées à la fin. */
function attendu(base, envoi) {
  const res = base.slice(), pris = new Set();
  (Array.isArray(envoi) ? envoi : []).forEach((s) => {
    if (!valide(s)) return;
    const k = identA(s);
    if (k.indexOf('fp:') !== 0) {
      const i = res.findIndex((r) => valide(r) && identA(r) === k);
      if (i < 0) res.push(s); else if (J(res[i]) !== J(s)) res[i] = s;
    } else {
      const i = res.findIndex((r, n) => n < base.length && !pris.has(n) && valide(r) && identA(r) === k);
      if (i < 0) res.push(s); else { pris.add(i); if (J(res[i]) !== J(s)) res[i] = s; }
    }
  });
  return res;
}
/** Les INVARIANTS, indépendants de toute implémentation. Rend la liste des invariants violés ([] = tout tenu).
    N jamais moins de séances · I1 chaque séance de la base est toujours là · I2 chaque séance de l'envoi est là · I3 la version de l'envoi l'emporte sur un même identifiant
    · I4 aucun identifiant n'est dupliqué au-delà de ce que la base avait · I5 l'ordre de la base est conservé · REF identique au contrat ci-dessus. */
function verifier(base, envoi, apres) {
  const ko = [], ev = (Array.isArray(envoi) ? envoi : []).filter(valide);
  if (apres.length < base.length) ko.push('N');
  const compter = (l) => { const m = new Map(); l.filter(valide).forEach((s) => m.set(identA(s), (m.get(identA(s)) || 0) + 1)); return m; };
  const A = compter(apres), B = compter(base), E = compter(ev);
  B.forEach((n, k) => { if ((A.get(k) || 0) < n) ko.push('I1'); });
  E.forEach((n, k) => { if ((A.get(k) || 0) < (k.indexOf('fp:') === 0 ? n : 1)) ko.push('I2'); });
  const derniere = new Map(); ev.forEach((s) => { if (identA(s).indexOf('fp:') !== 0) derniere.set(identA(s), s); });
  derniere.forEach((s, k) => { if (!apres.some((a) => valide(a) && identA(a) === k && J(a) === J(s))) ko.push('I3'); });
  A.forEach((n, k) => { if (k.indexOf('fp:') !== 0 && n > Math.max(B.get(k) || 0, 1)) ko.push('I4'); });
  for (let i = 0; i < base.length && i < apres.length; i++) {
    const ok = valide(base[i]) ? (valide(apres[i]) && identA(apres[i]) === identA(base[i])) : J(apres[i]) === J(base[i]);
    if (!ok) { ko.push('I5'); break; }
  }
  if (J(apres) !== J(attendu(base, envoi))) ko.push('REF');
  return Array.from(new Set(ko));
}

/* ───────────── Le serveur : le vrai Code.js, et le serveur d'AVANT reconstruit ───────────── */
const SHA_ANCIEN = 'fd8bf7039fff0aae4564bb585dd5e1f13c84da4e';
const BLOC_ANCIEN = `    if (body.sessions !== undefined) {
      const inSess = body.sessions || [], exSess = existing.sessions || [];
      // ⚠️ GARDE-FOU ÉLARGI le 02/08. Il ne refusait qu'un envoi VIDE — donc un envoi de 50
      // séances remplaçait sans broncher un historique de 500. Chemin réel : le stockage du
      // téléphone sature, l'app tronque l'historique local à 50, et la sauvegarde suivante
      // écrasait le cloud. On refuse maintenant tout RÉTRÉCISSEMENT BRUTAL (règle d'or n°1).
      // Seuils : on ne juge que si le cloud a déjà un vrai historique (>= 30 séances), et on
      // laisse passer les suppressions ordinaires (jusqu'à 40 % en une fois).
      const SEUIL_MINI = 30, PART_MINI = 0.6;
      const vide      = inSess.length === 0 && exSess.length > 0;
      const retreci   = exSess.length >= SEUIL_MINI && inSess.length < exSess.length * PART_MINI;
      if (vide || retreci) {
        Logger.log('[FT GARDE-FOU sessions] refusé : ' + inSess.length + ' reçues contre ' +
                   exSess.length + ' en base — historique conservé');
        _logHistShrink_(email, inSess.length, exSess.length);
      } else { existing.sessions = inSess; }
    }
`;
const CODE_NEUF = fs.readFileSync(path.join(RACINE, 'Code.js'), 'utf8');
const unique = (src, motif) => src.split(motif).length === 2;
/** 07/12/2026 (M-19 étape 1) : les paires « avant M-19 », générées depuis le diff réel de Code.js. Absent = `null` (le banc le dit : G00/H00 rouges), jamais deviné. */
const F2B_AVANT = require('./f2b_avant.js');
const M19 = (() => { try { return require('./m19_avant.js'); } catch (e) { return null; } })();
/** Le Code.js d'AVANT F2-A′ : le bloc « sessions » d'origine remis, les fonctions de fusion retirées. `null` si les repères ont bougé (le banc le dit, il ne devine pas). */
function reconstruireAncien(neuf0) {
  const sansF2B = F2B_AVANT.retablirF2B(neuf0);   // F2-B (19/12/2026) d'abord : les serveurs plus anciens ne le connaissent pas (voir `f2b_avant.js`, prouvé octet pour octet par B-F2B)
  const neuf = sansF2B === null ? null : retablirRecuperation(retablirStockage(M19 ? M19.retablirM19(sansF2B) : null));   // M-19 étape 1 d'abord (voir `tests/parcours/m19_avant.js`, GÉNÉRÉ par tools/gen_m19_avant.py), puis M-02 / M-05 (voir `retablirStockage`), puis dd7c9d40 (voir `retablirRecuperation`)
  if (neuf === null) return null;
  const D = '    if (body.sessions !== undefined) {\n', F = '    if (body.prs !== undefined) {\n', H0 = '/* 🧷 F2-A′ (12/11/2026', H1 = '/* 🙈 D-141 MINIMAL';
  if (![D, F, H0, H1].every((m) => unique(neuf, m))) return null;
  const a = neuf.indexOf(D), b = neuf.indexOf(F);
  if (!(a < b)) return null;
  const s = neuf.slice(0, a) + BLOC_ANCIEN + neuf.slice(b), h0 = s.indexOf(H0), h1 = s.indexOf(H1);
  return (h0 >= 0 && h0 < h1) ? retablirAccesEtQuota(retablirRestauration(retablirSauvegarde(s.slice(0, h0) + s.slice(h1)))) : null;
}
/** 16/11/2026 : la sauvegarde nocturne dit désormais ce qu'elle n'a pas pu écrire (`user_count_attendu`, `erreurs`). Ce n'est PAS F2-A′ : pour que « le serveur d'avant » reste IDENTIQUE octet pour octet à celui de master
    (retour arrière démontré, H00b), on remet aussi l'ANCIENNE sauvegarde. Un repère qui a bougé = `null` (le banc le dit, il ne devine pas). */
function retablirSauvegarde(src) {
  const unFois = (motif) => src.split(motif).length === 2;
  const regCommentaire = /    \/\* 🔎 U-09 \/ F2-A′ \(16\/11\/2026\)[\s\S]*?\*\/\n    const erreurs = \[\];\n/;
  const paires = [
    ["Logger.log('[FT backup] santé illisible pour ' + k); erreurs.push({ cle: santeKey_(email), raison: 'santé illisible' }); }", "Logger.log('[FT backup] santé illisible pour ' + k); }"],
    ["        erreurs.push({ cle: k, raison: String((e && e.message) || e).slice(0, 80) });\n", ""],
    ["      user_count_attendu: userKeys.length,\n      erreurs: erreurs,\n", ""],
    ["    Logger.log('[FT backup Drive] ' + fileName + ' — ' + users.length + ' users' + (erreurs.length ? ' ⚠️ ' + erreurs.length + ' ERREUR(S) : ' + users.length + ' sauvegardés sur ' + userKeys.length + ' attendus' : ''));", "    Logger.log('[FT backup Drive] ' + fileName + ' — ' + users.length + ' users');"],
  ];
  if (!regCommentaire.test(src) || !paires.every(([n]) => unFois(n))) return null;
  let r = src.replace(regCommentaire, '');
  paires.forEach(([n, o]) => { r = r.replace(n, () => o); });
  return r;
}
/** 16/11/2026 (2ᵉ passe) : la restauration (`handleAdminRestore_`) gagne la fusion de `sante`, la garde de complétude, l'échec partiel explicite et la relecture. Ce n'est PAS F2-A′ non plus : pour que « le serveur d'avant » reste IDENTIQUE
    octet pour octet à celui de master (H00b), on remet aussi l'ANCIENNE restauration. Un repère qui a bougé = `null` (le banc le dit, il ne devine pas). */
function retablirRestauration(src) {
  if (src === null) return null;
  const etapes = [
    [/  const _motifStruct = [^\n]*\n  if \(_motifStruct\)[^\n]*\n/, ''],                      // V5-B (18/11)
    [/  let _verdict = \{[^\n]*\n/, ''],                                                          // V5-A (18/11)
    [/  \/\* 🔒 P1 — DÉBUT[\s\S]*?  \/\* 🔒 P1 — FIN \*\/\n/, ''],
    [/    \/\* 🔒 P3 — DÉBUT[\s\S]*?    \/\* 🔒 P3 — FIN \*\/\n/, ''],
    [/    \/\* 🔒 P4 — DÉBUT[\s\S]*?    \/\* 🔒 P4 — FIN \*\/\n/, ''],
    [/\/\* 🔒 P2\/P3\/P4 — DÉBUT[\s\S]*?\/\* 🔒 P2\/P3\/P4 — FIN \*\/\n\n/, ''],
    [/  if \(body\.action === 'adminReadAccount'\)  return handleAdminReadAccount_\(body\);   \/\/ 🔒 P2 \(18\/11\/2026\)\n/, ''],
    [/    name: readBack\.profile && readBack\.profile\.name,\n    etat: _etatCompteLire_\(email\)\.etat[^\n]*\n/, '    name: readBack.profile && readBack.profile.name\n'],
    [/  \/\* 🧷 F2-A′ · RESTAURATION[\s\S]*?\n  \}\n\n(?=  \/\* NUT-SYNC-02 phase A : une restauration réécrit)/, '\n'],
    [/    \/\* 🧷 la santé du fichier[\s\S]*?\n    \}\n(?=    data\.email = email;)/, ''],
    [/    \/\* ÉCHEC PARTIEL EXPLICITE[\s\S]*?(?=\n  \} finally \{ _nutVerrouRendre_\(_hv, 'adminRestore'\); \})/, "    saveUserData_(email, data);"],
    [/  \/\* relecture de CONTENU : [\s\S]*?\n  \}\n(?=  return json_\(\{\n    status: 'ok',)/, ''],
  ];
  let r = src;
  for (const [re, par] of etapes) { if (!re.test(r)) return null; r = r.replace(re, () => par); }
  return r;
}
/** 29/11/2026 (F2 + F3, sécurité) : l'identité d'abord pour les routes IA, les plafonds annoncés tels qu'appliqués, le verrou d'essais du code perso — d'AUTRES parties de Code.js que F2-A′. Ce n'est PAS F2-A′ : pour que
    « le serveur d'avant » reste IDENTIQUE octet pour octet à celui de master (retour arrière démontré, H00b), on remet aussi l'ANCIENNE logique d'accès, de quota et d'affichage. Les paires (nouveau → ancien) viennent du diff réel :
    chacune doit exister EXACTEMENT une fois dans le fichier courant. Un repère qui a bougé = `null` (le banc le dit, il ne devine pas). */
function retablirAccesEtQuota(src) {
  if (src === null) return null;
  const AUTH_ANCIEN = "function _authCheck_(email, code){\n  try{\n    var stored=PropertiesService.getScriptProperties().getProperty('auth_'+email)||'';\n    if(stored.length<20) return {ok:true, opted:false};           // pas de code → accès libre (comportement actuel)\n    var sep=stored.indexOf('$');\n    var salt=sep>0?stored.slice(0,sep):'', hash=sep>0?stored.slice(sep+1):'';\n    if(_sha256hex_(salt+'|'+String(code==null?'':code))===hash) return {ok:true, opted:true};\n    var blocked=_dailyCounterBlock_('authfail_'+email, 20);       // anti-brute-force : 20 essais ratés/jour/compte\n    return {ok:false, opted:true, blocked:blocked};\n  }catch(e){ return {ok:true, opted:false}; }                     // fail-open : un bug ne bloque jamais un vrai utilisateur\n}\n";
  /* paires (nouveau → ancien) tirées du diff réel : chacune doit exister EXACTEMENT une fois dans le fichier courant */
  const paires = [
    ["function _lectureAutorisee_(email, code, jetonValide){\n  var a = _authCheck_(email, code, jetonValide);\n  if (!a.ok) return a;                       // code posé mais faux, compte verrouillé ou indéterminé → refus\n",
     "function _lectureAutorisee_(email, code){\n  var a = _authCheck_(email, code);\n  if (!a.ok) return a;                       // code posé mais faux → refus (inchangé)\n"],
    ["    var _pl = _aiPlafonds_(sp);   // les plafonds APPLIQUÉS (SECU-05 : l'écran annonçait les anciens 1500 / 100)\n",
     ""],
    ["      capAnonAt: _seen[2] || null,   // dernier appel de comptage SANS secret valide (diagnostic, jamais un état)\n",
     ""],
    ["      globalMax: _pl.globalMax,\n      emailMax: _pl.emailMax,\n",
     "      globalMax: parseInt(sp.getProperty('AI_GLOBAL_MAX'), 10) || 1500,\n      emailMax: parseInt(sp.getProperty('AI_EMAIL_MAX'), 10) || 100,\n"],
    ["    if (!_a.ok) return json_(_authRefus_(_a, true));\n",
     "    if (!_a.ok) return json_({status:'error', error:'auth', blocked:_a.blocked, needsCode:!!_a.needsCode});\n"],
    ["  /* F3 — une LECTURE qui présente le jeton de CE compte n'est pas verrouillée par les essais d'un tiers (le code reste exigé). */\n  const _a = _lectureAutorisee_(email, body.authCode, _jetonDuCompte_(body.token, email));\n  if (!_a.ok) return json_(_authRefus_(_a, true));\n",
     "  const _a = _lectureAutorisee_(email, body.authCode);\n  if (!_a.ok) return json_({status:'error', error:'auth', blocked:_a.blocked, needsCode:!!_a.needsCode});\n"],
    ["    var P = _aiPlafonds_(sp), GLOBAL_MAX = P.globalMax, EMAIL_MAX = P.emailMax;\n",
     "    var GLOBAL_MAX = parseInt(sp.getProperty('AI_GLOBAL_MAX'), 10) || 600; // total / jour (baissé de 1500 : borne le coût en cas d'abus)\n    var EMAIL_MAX  = parseInt(sp.getProperty('AI_EMAIL_MAX'), 10)  || 50;  // / jour / email (baissé de 100 : l'email est usurpable)\n"],
    ["  // ⚠️ F2 — LE COMPTAGE NE SE FAIT QUE SOUS LE SECRET (comme `aiUsageLog`) : secret absent ou faux → RIEN n'est compté, RIEN n'est bloqué\n  // (`blocked:false` : Milo n'est jamais coupé, règle d'or #3), et la requête n'est qu'une OBSERVATION datée (`_aiCapObserver_`).\n  // Le jeton d'admin (ft-v787) protège une LECTURE de données personnelles → repli FERMÉ. Ici, pas de coupure possible → repli OUVERT\n  // sur la réponse. Poser `FT_COUNT_TOKEN` des deux côtés (Script Property + secret Cloudflare) active le comptage ET le plafond.\n",
     "  // ⚠️ POURQUOI LE BLOCAGE EST DÉSACTIVÉ PAR DÉFAUT, et pourquoi ça ne contredit pas ft-v787 :\n  // l'URL Apps Script est publique (elle est dans constants.js, dépôt public). Sans secret\n  // partagé, n'importe qui pourrait appeler cette route 600 fois et COUPER Milo pour tout le\n  // monde — le blocage serait alors une arme, pas une protection. Le comptage, lui, est\n  // inoffensif : au pire un chiffre faux dans un panneau d'admin.\n  // Le jeton d'admin (ft-v787) protège une LECTURE de données personnelles → repli FERMÉ.\n  // Ici le risque est inversé → repli OUVERT. Poser `FT_COUNT_TOKEN` des deux côtés\n  // (Script Property + secret Cloudflare) active le plafond.\n"],
    ["    const _a = _authCheck_(email, body.authCode, _id.mode === 'jeton');   // F3 : l'écriture d'un appareil au jeton valide n'est pas verrouillée par les essais d'un tiers\n    if (!_a.ok) return json_(_authRefus_(_a));\n",
     "    const _a = _authCheck_(email, body.authCode);\n    if (!_a.ok) return json_({status:'error', error:'auth', blocked:_a.blocked});\n"],
    ["    if (a.locked || a.indeterminate) return json_(_authRefus_(a));    // verrouillé / indisponible : jamais « pas de code », jamais un jeton\n",
     ""],
    ["    if (!a.ok)    return json_(_authRefus_(a));\n",
     "    if (!a.ok)    return json_({status:'error', error:'auth', blocked:a.blocked});\n"],
    ["    if (!body.remove && !/^\\d{6}$/.test(newCode)) return json_({status:'error', error:'format'}); // F3 : un NOUVEAU code fait EXACTEMENT 6 chiffres (sauf désactivation) — vérifié AVANT le code e-mail (il n'est pas consommé) ; les anciens codes restent valides\n",
     "    if (!body.remove && newCode.length < 4) return json_({status:'error', error:'court'}); // min 4 caractères (sauf désactivation)\n"],
    ["    if (body.remove) { sp.deleteProperty('auth_' + email); _authRaz_(email); return json_({status:'ok', removed:true}); }\n",
     "    if (body.remove) { sp.deleteProperty('auth_' + email); return json_({status:'ok', removed:true}); }\n"],
    ["    _authRaz_(email);   // F3 : la preuve par e-mail est la VOIE DE RÉCUPÉRATION — elle défait un verrou (jamais le contraire : elle ne passe pas par `_authCheck_`)\n",
     ""],
    ["    var a = _authCheck_(email, body.authCode, _id.mode === 'jeton');\n    if (!a.ok) return json_(_authRefus_(a));\n",
     "    var a = _authCheck_(email, body.authCode);\n    if (!a.ok) return json_({status:'error', error:'auth', blocked:a.blocked});\n"],
    ["    var _arme = _countTokenArme_(body.token);\n    var _q2 = _arme ? _aiQuotaBlock_(body.email) : {blocked:false};\n    _aiCapObserver_(_arme);\n    return json_({status:'ok', counted:_arme, armed:_arme,\n",
     "    var _q2 = _aiQuotaBlock_(body.email);\n    var _arme = _countTokenArme_(body.token);\n    // 👁️ ON GARDE UNE TRACE DE CE QU'ON A CONSTATÉ (11/08/2026). Sans ça, l'état du plafond\n    // n'est lisible NULLE PART : Michel a posé le secret et n'avait aucun moyen de vérifier\n    // qu'il avait pris. *Un garde-fou qu'on ne peut pas voir ne rassure que celui qui l'a\n    // écrit* — c'est la leçon de la sauvegarde morte 36 jours et du compteur figé 3 semaines.\n    // On note l'état RÉEL observé lors du dernier appel du Worker, pas une intention.\n    try{\n      PropertiesService.getScriptProperties().setProperty('AI_CAP_SEEN',\n        (_arme ? 'armed' : 'off') + '|' + new Date().toISOString());\n    }catch(_e){}\n    return json_({status:'ok', counted:true, armed:_arme,\n"],
  ];
  const regions = [
    [/\/\* ⭐⭐ F3 — LE VERROU D'ESSAIS[\s\S]*?\n\}\n(?=\n\/\/ ─── LECTURE STRICTE)/, AUTH_ANCIEN],                                               // le verrou d'essais + `_authCheck_` : l'ancienne fonction
    [/\/\* ⭐ UN SEUL PROPRIÉTAIRE DES PLAFONDS DU JOUR[\s\S]*?\n\}\n\n/, ''],                                                                    // `_aiPlafonds_`
    [/\/\* 👁️ L'ÉTAT DU PLAFOND, CONSTATÉ \(11\/08\/2026\) — ET CE QUI EN FAIT UNE PREUVE \(F2\)[\s\S]*?\n\}\n\n/, ''],                               // `_aiCapObserver_`
    [/    \/\* ⭐⭐ F2 — L'IDENTITÉ D'ABORD, LE QUOTA ENSUITE\.[\s\S]*?    body\.email = _jid\.email;\n/, ''],                                       // la porte d'identité des routes IA
  ];
  let r = src;
  for (const [re, par] of regions) { if (!re.test(r)) return null; r = r.replace(re, () => par); }
  for (const [n, o] of paires) { if (r.split(n).length !== 2) return null; r = r.replace(n, () => o); }
  return r;
}
/** 06/12/2026 (M-02 + M-05, stockage) : la surveillance du stockage (alerte aux seuils, `_etatReservoir_`, enveloppe `_saveProfileRep_`, `requestId` de l'erreur serveur, déclaration `histTronque`) et l'audit des sauvegardes (registre des suppressions, zone de
    récupération) sont d'AUTRES parties de Code.js que F2-A′. Ce n'est PAS F2-A′ : pour que « le serveur d'avant » reste IDENTIQUE octet pour octet à celui de master (retour arrière démontré, H00b), on remet d'abord l'état d'AVANT ces deux lots.
    Les paires (nouveau → ancien) viennent du diff réel (`git diff -U1` de Code.js, M-02/M-05 contre master dc582b04) ; chacune doit exister EXACTEMENT une fois. Les deux adresses de l'admin ne sont JAMAIS recopiées ici : `«DEST»` est lu
    dans la constante `DESTINATAIRES_ADMIN_` du fichier courant. ⚠️ Si Code.js bouge encore dans ces parties, les paires se REGÉNÈRENT (le banc le dit : G00/H00 rouges) — il ne devine pas. */
function retablirStockage(src) {
  if (src === null) return null;
  const m = /const DESTINATAIRES_ADMIN_ = '([^']+)';/.exec(src);
  if (!m) return null;
  const dest = m[1];
  const paires = [
    ["    var shp = PropertiesService.getScriptProperties();\n    /* M-02 · S1 : la mesure vit dans `_etatReservoir_` (R2) — la carte et l'alerte de stockage lisent la MÊME. Le calcul est celui d'avant : somme de `clé.length + valeur.length`, sonde `PING_DIAG`. */\n    var shEtat = _etatReservoir_(shp.getProperties(), function () { shp.setProperty('PING_DIAG', new Date().toISOString()); });\n    var shKeys = shEtat.items, shTot = shEtat.total, shItems = shEtat.items;\n    shItems.sort(function(a, b){ return b.octets - a.octets; });\n    var shWrite = shEtat.ecriture;\n    // Refus de rétrécissement d'historique (garde-fou sessions, 02/08) : une alerte qui ne\n",
     "    var shp = PropertiesService.getScriptProperties();\n    var shKeys = shp.getKeys();\n    var shTot = 0, shItems = [];\n    for (var shI = 0; shI < shKeys.length; shI++) {\n      var shV = shp.getProperty(shKeys[shI]) || '';\n      shTot += shKeys[shI].length + shV.length;\n      shItems.push({ cle: shKeys[shI], octets: shV.length });\n    }\n    shItems.sort(function(a, b){ return b.octets - a.octets; });\n    var shWrite = 'ok';\n    try { shp.setProperty('PING_DIAG', new Date().toISOString()); }\n    catch(eW) { shWrite = 'ECHEC: ' + eW.message; }\n    // Refus de rétrécissement d'historique (garde-fou sessions, 02/08) : une alerte qui ne\n"],
    ["    return json_({status:'ok', nbCles: shKeys.length, totalOctets: shTot,\n                  limiteOctets: STOCKAGE_CAPACITE_, pourcentPlein: shEtat.pct,\n                  testEcriture: shWrite, plusGrosses: shItems.slice(0, 15),\n",
     "    return json_({status:'ok', nbCles: shKeys.length, totalOctets: shTot,\n                  limiteOctets: 512000, pourcentPlein: Math.round(shTot / 5120),\n                  testEcriture: shWrite, plusGrosses: shItems.slice(0, 15),\n"],
    ["}\n/* 🔔 M-02 · S2/S3 (06/12/2026) — UNE SEULE ENVELOPPE pour les réponses de `saveProfile` qui portent le `requestId` (verrou occupé, refus Nutrition, succès, erreur serveur).\n   Elle y ajoute `fusionSeances:true`, une CONSTANTE de cette version du serveur (il fusionne les séances par identifiant, F2-A′) : un serveur d'avant ne la dit jamais, et c'est ainsi\n   que l'app apprend, à chaque réponse, si elle peut envoyer les séances d'un téléphone dont l'historique local a été raccourci. */\nfunction _saveProfileRep_(obj, requestId) {\n  obj.requestId = requestId;\n  obj.fusionSeances = true;\n  return json_(obj);\n}\n\nfunction handleSaveProfile_(body) {\n  var verrou = null;\n  /* ⚠️ M-02 · S2 — DÉCLARÉ AVANT LE `try`. Dedans, le `catch` ne le voyait pas : une erreur serveur répondait SANS `requestId`, donc l'app la classait « accusé absent » et se taisait — la\n     sauvegarde pouvait échouer pour tout le monde sans que personne le sache (le stockage plein du 29/07 a produit exactement ça). `_nutRequestId_` est pur : le calculer ici ne change rien d'autre. */\n  const _requestId = _nutRequestId_(body && body.requestId);\n  try {\n",
     "}\nfunction handleSaveProfile_(body) {\n  var verrou = null;\n  try {\n"],
    ["       Indisponible → réponse RÉESSAYABLE, RIEN n'est écrit (l'appareil renvoie tout à la synchronisation suivante). */\n    verrou = _nutVerrouPrendre_();\n    if (!verrou) return _saveProfileRep_({status:'error', ok:false, code:'NUT_LOCK_BUSY', message:'Serveur occupé, réessaie dans un instant.', retryable:true}, _requestId);\n    var lockMs = 0;                                       // durée de détention du verrou, mesurée (NUT-SYNC-02 phase A), rendue dans la réponse\n",
     "       Indisponible → réponse RÉESSAYABLE, RIEN n'est écrit (l'appareil renvoie tout à la synchronisation suivante). */\n    const _requestId = _nutRequestId_(body.requestId);\n    verrou = _nutVerrouPrendre_();\n    if (!verrou) return json_({status:'error', ok:false, code:'NUT_LOCK_BUSY', message:'Serveur occupé, réessaie dans un instant.', retryable:true, requestId:_requestId});\n    var lockMs = 0;                                       // durée de détention du verrou, mesurée (NUT-SYNC-02 phase A), rendue dans la réponse\n"],
    ["        if (vide || retreci) {\n          if (body.histTronque === true) {\n            /* 🔔 M-02 · S3 — L'APPAREIL S'EST DÉCLARÉ TRONQUÉ (son stockage local a saturé, `S.histTronque`) : un envoi plus court que la base est ATTENDU, ce n'est pas une anomalie. Une ligne\n               de journal suffit (sans adresse) ; rien n'est écrit dans `HIST_SHRINK`, donc la carte Admin n'alerte pas pour un cas normal. Sans cette déclaration, rien ne change. */\n            Logger.log('[FT sessions] appareil à historique tronqué (déclaré) : ' + inSess.length + ' reçues contre ' + exSess.length + ' en base — fusion faite, rien de retiré');\n          } else {\n            Logger.log('[FT sessions] envoi plus court que la base : ' + inSess.length + ' reçues contre ' +\n                       exSess.length + ' en base — aucune séance retirée, les neuves sont ajoutées');\n            _logHistShrink_(email, inSess.length, exSess.length);\n          }\n        }\n",
     "        if (vide || retreci) {\n          Logger.log('[FT sessions] envoi plus court que la base : ' + inSess.length + ' reçues contre ' +\n                     exSess.length + ' en base — aucune séance retirée, les neuves sont ajoutées');\n          _logHistShrink_(email, inSess.length, exSess.length);\n        }\n"],
    ["      /* Réessayable : NUT_INTERNE (une erreur du serveur, qui peut passer) et NUT_SUSPENDU (suspension voulue, levée par l'admin). PAS réessayable : NUT_CLIENT_INCOMPATIBLE (renvoyer la même chose ne change rien — il faut mettre l'application à jour) ; et tout code nommé non listé ici. */\n      return _saveProfileRep_({status:'nut_refuse', ok:false, code:nutEchec.code, message:'Synchronisation Nutrition impossible.',\n                    retryable:(nutEchec.code === 'NUT_INTERNE' || nutEchec.code === 'NUT_SUSPENDU'), profilEnregistre:true, details:nutEchec.details, lockMs:lockMs}, _requestId);\n    }\n    if (nutSortie && nutSortie.refus) {\n      return _saveProfileRep_({status:'nut_refuse', ok:false, code:'NUT_ZONE_DRIVE', message:'Synchronisation Nutrition incomplète.', retryable:true,\n                    profilEnregistre:true, details:{liste:nutSortie.refus}, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0), lockMs:lockMs}, _requestId);\n    }\n    return _saveProfileRep_({status:'ok', ok:true, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0),\n                  nut:(nutSortie ? nutSortie.nut : null), lockMs:lockMs}, _requestId);\n  } catch(err) {\n",
     "      /* Réessayable : NUT_INTERNE (une erreur du serveur, qui peut passer) et NUT_SUSPENDU (suspension voulue, levée par l'admin). PAS réessayable : NUT_CLIENT_INCOMPATIBLE (renvoyer la même chose ne change rien — il faut mettre l'application à jour) ; et tout code nommé non listé ici. */\n      return json_({status:'nut_refuse', ok:false, code:nutEchec.code, message:'Synchronisation Nutrition impossible.',\n                    retryable:(nutEchec.code === 'NUT_INTERNE' || nutEchec.code === 'NUT_SUSPENDU'), requestId:_requestId, profilEnregistre:true, details:nutEchec.details, lockMs:lockMs});\n    }\n    if (nutSortie && nutSortie.refus) {\n      return json_({status:'nut_refuse', ok:false, code:'NUT_ZONE_DRIVE', message:'Synchronisation Nutrition incomplète.', retryable:true, requestId:_requestId,\n                    profilEnregistre:true, details:{liste:nutSortie.refus}, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0), lockMs:lockMs});\n    }\n    return json_({status:'ok', ok:true, requestId:_requestId, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0),\n                  nut:(nutSortie ? nutSortie.nut : null), lockMs:lockMs});\n  } catch(err) {\n"],
    ["    Logger.log('[FT saveProfile] ERREUR : ' + String(err && err.message || err).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 160));\n    /* M-02 · S2 : la réponse porte maintenant le `requestId` (voir plus haut) et un message SANS adresse — la même expression que le journal juste au-dessus. */\n    return _saveProfileRep_({status:'error', ok:false, code:'SERVER_ERROR', retryable:true,\n                             error: String(err && err.message || err).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 160)}, _requestId);\n  } finally {\n",
     "    Logger.log('[FT saveProfile] ERREUR : ' + String(err && err.message || err).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 160));\n    return json_({status:'error', ok:false, code:'SERVER_ERROR', retryable:true, error: err.message});\n  } finally {\n"],
    ["    var prof = data.profile || {};\n    /* M-05 (06/12/2026) : un 4ᵉ argument — ce qui EXPLIQUE une ligne absente du journal actif : le registre des suppressions volontaires (`foodSupprimes`) et la zone de récupération\n       (`recupNut.foodLog`). Lecture seule, en mémoire ; les appelants qui n'ont pas besoin de ce 4ᵉ argument l'ignorent. */\n    fn(k.slice(2), Array.isArray(prof.foodLog) ? prof.foodLog : [], Array.isArray(prof.savedFoods) ? prof.savedFoods : [],\n       { supprimes: Array.isArray(prof.foodSupprimes) ? prof.foodSupprimes : [], zone: (data.recupNut && Array.isArray(data.recupNut.foodLog)) ? data.recupNut.foodLog : [] });\n  }\n",
     "    var prof = data.profile || {};\n    fn(k.slice(2), Array.isArray(prof.foodLog) ? prof.foodLog : [], Array.isArray(prof.savedFoods) ? prof.savedFoods : []);\n  }\n"],
    ["    // État serveur actuel, par compte (EN MÉMOIRE seulement).\n    var serveur = Object.create(null), suppDeclarees = 0;\n    _nutPourChaqueCompte_(sp, function(email, fl, sf, ex) {\n      if (fl === null) return;\n      var s = _nutEnsemble_(), cles = fl.map(_nutCles_); cles.forEach(s.ajoute);\n      /* M-05 : ce qui explique une absence — les identités du registre des suppressions volontaires et les lignes gardées en zone de récupération. */\n      var supp = Object.create(null), zone = _nutEnsemble_();\n      ((ex && ex.supprimes) || []).forEach(function(e) { var i = (e && typeof e === 'object') ? e.i : e; if (typeof i === 'string' && i.length >= 8 && !supp[i]) { supp[i] = 1; suppDeclarees++; } });   // même seuil d'identité que `_nutIdLigne_`\n      ((ex && ex.zone) || []).forEach(function(r) { if (r && r.l && typeof r.l === 'object') zone.ajoute(_nutCles_(r.l)); });\n      serveur[String(email).toLowerCase().trim()] = { ens: s, cles: cles, supp: supp, zone: zone };\n    });\n",
     "    // État serveur actuel, par compte (EN MÉMOIRE seulement).\n    var serveur = Object.create(null);\n    _nutPourChaqueCompte_(sp, function(email, fl) {\n      if (fl === null) return;\n      var s = _nutEnsemble_(), cles = fl.map(_nutCles_); cles.forEach(s.ajoute);\n      serveur[String(email).toLowerCase().trim()] = { ens: s, cles: cles };\n    });\n"],
    ["            if (sv && sv.ens.vu(c)) return;                                   // présente au serveur (par l'id OU le contenu)\n            var a = absentes[em] || (absentes[em] = { ens: _nutEnsemble_(), n: 0, supp: 0, zone: 0 });\n            if (!a.ens.vu(c)) {                                               // une absente déjà comptée n'est pas recomptée\n              a.n++;\n              /* M-05 : UNE absence peut avoir une raison écrite. Dans l'ordre : ① son identité est au registre des suppressions volontaires du compte (la personne l'a supprimée) ;\n                 ② elle est gardée en zone de récupération (retirée par un ancien client, une modification, un conflit) ; ③ sinon elle reste INEXPLIQUÉE (le cas des 11 lignes NUT-D098). */\n              if (sv && c.id && sv.supp[c.id]) a.supp++;\n              else if (sv && sv.zone.vu(c)) a.zone++;\n            }\n            a.ens.ajoute(c);\n",
     "            if (sv && sv.ens.vu(c)) return;                                   // présente au serveur (par l'id OU le contenu)\n            var a = absentes[em] || (absentes[em] = { ens: _nutEnsemble_(), n: 0 });\n            if (!a.ens.vu(c)) a.n++;                                          // une absente déjà comptée n'est pas recomptée\n            a.ens.ajoute(c);\n"],
    ["                comptesSeulementDansSauvegardes: 0, comptesAvecLignesAbsentesDuServeur: 0,\n                lignesDansSauvegardesAbsentesDuServeur: 0, lignesServeurAbsentesDesSauvegardes: 0,\n                /* M-05 : le total ci-dessus se DÉCOMPOSE en trois (supprimées volontairement + gardées en zone + inexpliquées = total). Seules les inexpliquées sont ambiguës. */\n                lignesAbsentesSupprimeesVolontairement: 0, lignesAbsentesGardeesEnZone: 0, lignesAbsentesInexpliquees: 0, comptesAvecLignesInexpliquees: 0,\n                suppressionsDeclarees: suppDeclarees };\n    Object.keys(union).forEach(function(em) { if (!serveur[em]) cmp.comptesSeulementDansSauvegardes++; });\n    Object.keys(absentes).forEach(function(em) {\n      var ab = absentes[em];\n      if (ab.n) {\n        cmp.comptesAvecLignesAbsentesDuServeur++; cmp.lignesDansSauvegardesAbsentesDuServeur += ab.n;\n        cmp.lignesAbsentesSupprimeesVolontairement += ab.supp; cmp.lignesAbsentesGardeesEnZone += ab.zone;\n        var inexp = ab.n - ab.supp - ab.zone;\n        cmp.lignesAbsentesInexpliquees += inexp; if (inexp > 0) cmp.comptesAvecLignesInexpliquees++;\n      }\n    });\n",
     "                comptesSeulementDansSauvegardes: 0, comptesAvecLignesAbsentesDuServeur: 0,\n                lignesDansSauvegardesAbsentesDuServeur: 0, lignesServeurAbsentesDesSauvegardes: 0 };\n    Object.keys(union).forEach(function(em) { if (!serveur[em]) cmp.comptesSeulementDansSauvegardes++; });\n    Object.keys(absentes).forEach(function(em) {\n      if (absentes[em].n) { cmp.comptesAvecLignesAbsentesDuServeur++; cmp.lignesDansSauvegardesAbsentesDuServeur += absentes[em].n; }\n    });\n"],
    ["      fichiers:fichiers, comparaison:cmp,\n      note:'lecture seule - aucune donnee personnelle - lignesDansSauvegardesAbsentesDuServeur = supprimees volontairement (registre) + gardees en zone de recuperation '\n         + '+ INEXPLIQUEES ; seules les inexpliquees sont AMBIGUES (supprimees par une personne sur un ancien appareil OU perdues) - a revoir, jamais restaurees d office'});\n  } catch (err) { return json_({status:'error', error:'nut_backup_audit'}); }\n",
     "      fichiers:fichiers, comparaison:cmp,\n      note:'lecture seule - aucune donnee personnelle - lignesDansSauvegardesAbsentesDuServeur = AMBIGUES '\n         + '(supprimees par la personne OU perdues : aucune trace de suppression) - a revoir, jamais restaurees d office'});\n  } catch (err) { return json_({status:'error', error:'nut_backup_audit'}); }\n"],
    ["      // libres ne persistent pas de façon fiable sur ce projet).\n      GmailApp.sendEmail(DESTINATAIRES_ADMIN_,\n        '💡 Force Tracker — nouvelle idée' + (body.name ? ' de ' + body.name : ''),\n",
     "      // libres ne persistent pas de façon fiable sur ce projet).\n      GmailApp.sendEmail('«DEST»',\n        '💡 Force Tracker — nouvelle idée' + (body.name ? ' de ' + body.name : ''),\n"],
    ["\n/* 📬 M-02 (06/12/2026) — LES DEUX BOÎTES DE L'ADMIN, EN UN SEUL ENDROIT (R2). Avant : écrites en dur dans la boîte à idées. L'alerte de stockage les lit aussi ; M-04 n'aura\n   qu'un endroit à déplacer. ⛔ Aucune adresse ne doit apparaître dans un courriel d'alerte, un journal ou une réponse : on les UTILISE, on ne les recopie pas. */\nconst DESTINATAIRES_ADMIN_ = '«DEST»';\n\n/* 🔔 M-02 · S1 (06/12/2026) — LE RÉSERVOIR SE SURVEILLE ET PRÉVIENT AVANT DE LÂCHER.\n   POURQUOI. Les comptes vivent dans les Script Properties : 500 Ko PARTAGÉS par tout le monde. Plein, TOUTES les sauvegardes échouent, pour tout le monde, en silence — c'est la panne\n   du 29/07/2026 (102 %, plus aucune écriture pendant deux jours, vue par hasard). La carte « Santé du système » le montrait, mais personne ne la regarde tous les jours.\n   COMMENT. `backupAllUserData_` tourne à 2 h et 14 h : elle mesure le réservoir et écrit à l'admin quand un seuil (70, 75, 85, 90 %) est franchi. Le marqueur `ALERTE_STOCKAGE` (quelques\n   octets) garde le plus haut seuil déjà annoncé : pas de rafale, et il ne redescend que de 3 points (pas de courriel à chaque oscillation autour d'un seuil).\n   ⛔ Le courriel ne contient QUE des nombres : jamais d'adresse, jamais de nom de clé (`plusGrosses` en contient). Si la sonde d'écriture est refusée, c'est URGENT, à chaque passage. */\nconst STOCKAGE_CAPACITE_ = 512000;               // hypothèse prudente (Google annonce 500 Ko) ; la mesure compte des caractères, presque des octets (les paquets sont en base64)\nconst STOCKAGE_PALIERS_ = [70, 75, 85, 90];      // % de remplissage qui déclenchent un courriel\nconst STOCKAGE_HYSTERESIS_ = 3;                  // points : le marqueur ne redescend qu'après une vraie baisse\n\n/* UNE seule mesure (R2), lue par la carte « Santé du système » ET par l'alerte. `toutes` = tout le réservoir ; `sonde` = (facultatif) une fonction qui TENTE une écriture. */\nfunction _etatReservoir_(toutes, sonde) {\n  var cles = Object.keys(toutes || {});\n  var total = 0, gros = 0, items = [];\n  for (var i = 0; i < cles.length; i++) {\n    var v = toutes[cles[i]];\n    v = (v === null || v === undefined) ? '' : String(v);\n    total += cles[i].length + v.length;\n    if (cles[i].indexOf('u_') === 0 && cles[i].length + v.length > gros) gros = cles[i].length + v.length;\n    items.push({ cle: cles[i], octets: v.length });\n  }\n  var ecriture = 'ok';\n  if (typeof sonde === 'function') {\n    try { sonde(); } catch (e) { ecriture = 'ECHEC: ' + e.message; }\n  }\n  return { total: total, pct: Math.round(total / (STOCKAGE_CAPACITE_ / 100)), nbCles: cles.length, plusGrosCompte: gros, ecriture: ecriture, items: items };\n}\n\n/* Le plus haut seuil atteint (0 sous le premier). */\nfunction _stockagePalier_(pct) {\n  var p = 0;\n  for (var i = 0; i < STOCKAGE_PALIERS_.length; i++) if (pct >= STOCKAGE_PALIERS_[i]) p = STOCKAGE_PALIERS_[i];\n  return p;\n}\n\n/* DÉCISION PURE (aucun service Google) : { envoyer: null | 'service' | 'seuil' | 'urgent', marqueur: nombre à écrire | null }.\n   `marqueur` = le plus haut seuil déjà annoncé (null = jamais). Sonde refusée → URGENT, marqueur intact (il ne pourrait de toute façon pas s'écrire). */\nfunction _stockageDecision_(pct, sondeOk, marqueur) {\n  if (!sondeOk) return { envoyer: 'urgent', marqueur: null };\n  var palier = _stockagePalier_(pct);\n  if (marqueur === null) return { envoyer: 'service', marqueur: palier };           // premier passage : courriel de mise en service\n  if (palier > marqueur) return { envoyer: 'seuil', marqueur: palier };\n  if (marqueur > 0 && palier < marqueur && pct <= marqueur - STOCKAGE_HYSTERESIS_) return { envoyer: null, marqueur: palier };   // vraie redescente\n  return { envoyer: null, marqueur: null };\n}\n\nfunction _stockageCourriel_(type, e) {\n  var chiffres = 'Remplissage : ' + e.pct + ' % (' + e.total + ' sur ' + STOCKAGE_CAPACITE_ + ' caractères), ' + e.nbCles + ' clés.\\n'\n    + 'Plus gros compte : ' + e.plusGrosCompte + ' caractères.\\n'\n    + 'Test d\\'écriture : ' + (e.ecriture === 'ok' ? 'accepté' : 'REFUSÉ') + '.\\n';\n  var pied = '\\nSeuils d\\'alerte : ' + STOCKAGE_PALIERS_.join(' %, ') + ' %. Détail : Profil → Admin → Santé du système.\\n— Force Tracker (alerte stockage automatique)';\n  if (type === 'urgent') {\n    return { sujet: '🔴 URGENT Force Tracker — le stockage refuse d\\'écrire (' + e.pct + ' %)',\n             corps: 'URGENT : le réservoir des comptes REFUSE les écritures. Tant que ça dure, aucune sauvegarde en ligne n\\'aboutit pour personne ; les données restent sur les téléphones.\\n\\n' + chiffres + pied };\n  }\n  if (type === 'service') {\n    return { sujet: 'Force Tracker — alerte stockage activée : rempli à ' + e.pct + ' %',\n             corps: 'Alerte stockage activée : tu recevras un courriel quand le réservoir franchira un seuil.\\n\\n' + chiffres + pied };\n  }\n  return { sujet: '⚠️ Force Tracker — stockage rempli à ' + e.pct + ' %',\n           corps: 'Le réservoir des comptes vient de franchir un seuil.\\n\\n' + chiffres + pied };\n}\n\nfunction _alerteStockage_(props, toutes) {\n  var etat = _etatReservoir_(toutes, function () { props.setProperty('PING_DIAG', new Date().toISOString()); });\n  var brut = props.getProperty('ALERTE_STOCKAGE');\n  var marq = (brut === null || brut === undefined || brut === '') ? null : parseInt(brut, 10);\n  if (marq !== null && isNaN(marq)) marq = null;\n  var d = _stockageDecision_(etat.pct, etat.ecriture === 'ok', marq);\n  if (d.envoyer) {\n    var c = _stockageCourriel_(d.envoyer, etat);\n    GmailApp.sendEmail(DESTINATAIRES_ADMIN_, c.sujet, c.corps);        // ① d'abord envoyer…\n  }\n  if (d.marqueur !== null) props.setProperty('ALERTE_STOCKAGE', String(d.marqueur));   // ② …puis avancer le marqueur (si l'envoi a levé, on n'arrive pas ici : il sera retenté au passage suivant)\n}\n\nfunction backupAllUserData_() {\n",
     "\nfunction backupAllUserData_() {\n"],
    ["    const now = new Date();\n    /* 🔔 M-02 · S1 — L'ALERTE DE STOCKAGE, dans SON PROPRE `try/catch`, AVANT Drive : une panne de Drive n'empêche pas l'alerte, une panne de l'alerte n'empêche pas la sauvegarde. */\n    try { _alerteStockage_(props, all); }\n    catch (eAl) { Logger.log('[FT alerte stockage] ' + String((eAl && eAl.message) || eAl).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 160)); }\n    const folder = _getDriveBackupFolder_();\n",
     "    const now = new Date();\n    const folder = _getDriveBackupFolder_();\n"],
  ];
  let r = src;
  for (const [n, o] of paires) {
    const nn = n.split('«DEST»').join(dest), oo = o.split('«DEST»').join(dest);
    if (r.split(nn).length !== 2) return null;
    r = r.replace(nn, () => oo);
  }
  return r;
}
/** 03/12/2026 (master dd7c9d40, récupération de compte : remise à zéro et code e-mail sous le verrou d'utilisateur) : un correctif de Code.js POSTÉRIEUR à la reconstruction du serveur d'avant, que `retablirAccesEtQuota` ne savait pas remettre — F2A-G00 et
    F2A-H00 étaient donc ROUGES SUR MASTER lui-même (mesuré le 06/12/2026 sur une copie propre de master `dc582b04` : 209 OK / 2 rouge, le banc n'étant pas câblé dans le runner). Ce n'est PAS F2-A′ : même principe que les autres `retablir*`.
    Paires (nouveau → ancien) tirées du diff réel (`git diff -U1 dd7c9d40^ dd7c9d40 -- Code.js`) ; chacune doit exister EXACTEMENT une fois, sinon `null` (le banc le dit, il ne devine pas). */
function retablirRecuperation(src) {
  if (src === null) return null;
  const paires = [
    ["   ⛔ SANS verrou obtenu (le service lève, ou le verrou reste occupé plus de 3 s), la tentative n'est PAS évaluée : « indisponible », réessayable — jamais « code incorrect », jamais ouvert.\n   Le jeton valide, le compte sans code et le compte DÉJÀ verrouillé ne le prennent JAMAIS (pas de file d'attente pour qui est légitime ni pour un acharnement) ; la récupération par e-mail ne l'attend QUE pour effacer la fenêtre (`_authRazSerie_`, sans file d'attente au-delà de 3 s) et ne dépend jamais de lui.\n   Un runtime SANS service de verrou (jamais Apps Script : les doubles de test les plus simples) exécute directement, comme avant. */\nvar _AUTH_SANS_VERROU_ = { sansVerrou: true };   // rendu quand le verrou n'a pas été obtenu\nfunction _authSerie_(fn, ms) {\n  if (typeof LockService === 'undefined' || !LockService || typeof LockService.getUserLock !== 'function') return fn();\n  var v = null;\n  try { v = LockService.getUserLock(); if (!v.tryLock(ms || 3000)) return _AUTH_SANS_VERROU_; }\n  catch (e) { return _AUTH_SANS_VERROU_; }\n",
     "   ⛔ SANS verrou obtenu (le service lève, ou le verrou reste occupé plus de 3 s), la tentative n'est PAS évaluée : « indisponible », réessayable — jamais « code incorrect », jamais ouvert.\n   Le jeton valide, le compte sans code et le compte DÉJÀ verrouillé ne le prennent JAMAIS (pas de file d'attente pour qui est légitime ni pour un acharnement) ; la récupération par e-mail non plus.\n   Un runtime SANS service de verrou (jamais Apps Script : les doubles de test les plus simples) exécute directement, comme avant. */\nvar _AUTH_SANS_VERROU_ = { sansVerrou: true };   // rendu quand le verrou n'a pas été obtenu\nfunction _authSerie_(fn) {\n  if (typeof LockService === 'undefined' || !LockService || typeof LockService.getUserLock !== 'function') return fn();\n  var v = null;\n  try { v = LockService.getUserLock(); if (!v.tryLock(3000)) return _AUTH_SANS_VERROU_; }\n  catch (e) { return _AUTH_SANS_VERROU_; }\n"],
    ["}\n/* ⚙️ LA RÉCUPÉRATION EFFACE SOUS LE MÊME VERROU QUE LES TENTATIVES ÉVALUÉES (03/12/2026 — course MESURÉE au banc à fils d'exécution : fenêtre à 4 échecs, la récupération et 3 essais faux en même temps → le\n   NOUVEAU code refusé « locked » dans 3 essais sur 195, alors que 3 échecs légitimes ne peuvent pas atteindre 5 ; 0 sur 195 sous le verrou). Cause : une tentative DÉJÀ lue (fenêtre à 4) inscrivait son échec APRÈS la\n   remise à zéro et ressuscitait les 4 échecs périmés. ⛔ Aucun refus de plus : verrou indisponible ou occupé plus de 3 s → elle efface SANS lui, comme avant — la récupération ne DÉPEND jamais de ce verrou (B-F3VERROU-T16c). */\nfunction _authRazSerie_(email) {\n  if (_authSerie_(function () { _authRaz_(email); return true; }) === _AUTH_SANS_VERROU_) _authRaz_(email);\n}\n/** Vrai si ce jeton est valide ET appartient à CE compte (le jeton d'un autre compte n'exempte de rien). */\n",
     "}\n/** Vrai si ce jeton est valide ET appartient à CE compte (le jeton d'un autre compte n'exempte de rien). */\n"],
    ["}\n/* 🔒 LE CODE EN ATTENTE SE LIT, SE MODIFIE ET SE RÉÉCRIT SOUS LE VERROU D'UTILISATEUR, AU MIEUX (03/12/2026 — défaut PRÉEXISTANT en production, MESURÉ le 03/12 : sans verrou, 20 essais faux simultanés sur un même code\n   donnaient 16 · 13 · 19 réponses « invalid » sur le vrai serveur (la borne de 5 n'était pas tenue), et un même code valide était accepté par 2 à 10 appels simultanés au banc à fils d'exécution ; sous le verrou : exactement\n   5 essais et 1 seul « ok », 60/60). ⛔ « AU MIEUX » EST VOULU ET ÉCRIT : la preuve par e-mail ne DÉPEND JAMAIS d'un verrou (B-F3VERROU-T16c : la récupération marche quand le verrou d'utilisateur est indisponible ; B-PA01 PA10 : une\n   confirmation d'e-mail aboutit quand le verrou du script est tenu) — verrou non obtenu au bout de 10 s (au-delà de la file maximale de 30 exécutions simultanées de la plateforme) → elle s'exécute SANS lui, comme avant. On ne prend PAS\n   le verrou du script : il porte déjà UNE prise par écrivain du compte (B-PA01 PA11) et fait attendre les sauvegardes de séances. */\nfunction _confirmSerie_(fn) {\n  var r = _authSerie_(fn, 10000);\n  return r === _AUTH_SANS_VERROU_ ? fn() : r;\n}\nfunction handleVerifyConfirmCode_(body) {\n",
     "}\nfunction handleVerifyConfirmCode_(body) {\n"],
    ["    var sp = PropertiesService.getScriptProperties();\n    var verdict = _confirmSerie_(function () {\n      var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }\n      var cur = map[email];\n      if (!cur) return {status:'nocode'};\n      var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };\n      if (cur.exp < Date.now()) { delete map[email]; save(); return {status:'expired'}; }\n      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }\n      if (cur.code !== code)    { cur.tries++;       save(); return {status:'invalid'}; }\n      delete map[email]; save();\n      return null;   // la preuve est consommée : on continue\n    });\n    if (verdict) return json_(verdict);\n    /* ⭐⭐ LA PREUVE EST CONSOMMÉE À CET INSTANT PRÉCIS, ET C'EST CE QUI REND LE BOOTSTRAP SÛR :\n",
     "    var sp = PropertiesService.getScriptProperties();\n    var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }\n    var cur = map[email];\n    if (!cur) return json_({status:'nocode'});\n    var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };\n    if (cur.exp < Date.now()) { delete map[email]; save(); return json_({status:'expired'}); }\n    if (cur.tries >= 5)       { delete map[email]; save(); return json_({status:'toomany'}); }\n    if (cur.code !== code)    { cur.tries++;       save(); return json_({status:'invalid'}); }\n    delete map[email]; save();\n    /* ⭐⭐ LA PREUVE EST CONSOMMÉE À CET INSTANT PRÉCIS, ET C'EST CE QUI REND LE BOOTSTRAP SÛR :\n"],
    ["    var sp = PropertiesService.getScriptProperties();\n    var verdict = _confirmSerie_(function () {\n      var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }\n      var cur = map[email];\n      var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };\n      if (!cur)                 return {status:'nocode'};\n      if (cur.exp < Date.now()) { delete map[email]; save(); return {status:'expired'}; }\n      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }\n      if (cur.code !== confirm) { cur.tries++;       save(); return {status:'invalid'}; }\n      delete map[email]; save();\n      return null;   // la preuve est consommée : on continue\n    });\n    if (verdict) return json_(verdict);\n    // 2a) DÉSACTIVATION : email vérifié → on retire la protection\n    if (body.remove) { sp.deleteProperty('auth_' + email); _authRazSerie_(email); return json_({status:'ok', removed:true}); }\n    // 2b) Poser le code perso (salt$hash, jamais le code en clair) + marquer email vérifié\n",
     "    var sp = PropertiesService.getScriptProperties();\n    var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }\n    var cur = map[email];\n    var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };\n    if (!cur)                 return json_({status:'nocode'});\n    if (cur.exp < Date.now()) { delete map[email]; save(); return json_({status:'expired'}); }\n    if (cur.tries >= 5)       { delete map[email]; save(); return json_({status:'toomany'}); }\n    if (cur.code !== confirm) { cur.tries++;       save(); return json_({status:'invalid'}); }\n    delete map[email]; save();\n    // 2a) DÉSACTIVATION : email vérifié → on retire la protection\n    if (body.remove) { sp.deleteProperty('auth_' + email); _authRaz_(email); return json_({status:'ok', removed:true}); }\n    // 2b) Poser le code perso (salt$hash, jamais le code en clair) + marquer email vérifié\n"],
    ["    sp.setProperty('auth_' + email, salt + '$' + _sha256hex_(salt + '|' + newCode));\n    _authRazSerie_(email);   // F3 : la preuve par e-mail est la VOIE DE RÉCUPÉRATION — elle défait un verrou (jamais le contraire : elle ne passe pas par `_authCheck_`)\n    /* NUT-SYNC-02 phase A : même verrou que `saveProfile` pour relire-modifier-écrire le compte. Verrou occupé : le fait « e-mail vérifié » est posé dans `confirmed_` (le compte n'est pas touché). */\n",
     "    sp.setProperty('auth_' + email, salt + '$' + _sha256hex_(salt + '|' + newCode));\n    _authRaz_(email);   // F3 : la preuve par e-mail est la VOIE DE RÉCUPÉRATION — elle défait un verrou (jamais le contraire : elle ne passe pas par `_authCheck_`)\n    /* NUT-SYNC-02 phase A : même verrou que `saveProfile` pour relire-modifier-écrire le compte. Verrou occupé : le fait « e-mail vérifié » est posé dans `confirmed_` (le compte n'est pas touché). */\n"],
  ];
  let r = src;
  for (const [n, o] of paires) {
    if (r.split(n).length !== 2) return null;
    r = r.replace(n, () => o);
  }
  return r;
}
const ANCIEN_BRUT = reconstruireAncien(CODE_NEUF);
const ANCIEN = ANCIEN_BRUT ? P1.preparerCode(ANCIEN_BRUT) : null;
const ancienDeGit = () => { try { return execFileSync('git', ['show', SHA_ANCIEN + ':Code.js'], { cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }); } catch (e) { return null; } };

let _n = 0;
const mailDe = (tag) => 'f2a-' + (tag || 'x') + '-' + (++_n) + '@example.test';
const graine = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const compteAvec = (X, mail, sessions, extra) => X.ctx.saveUserData_(mail, Object.assign({ email: mail, profile: { name: 'N' }, prs: {}, sessions: copie(sessions) }, extra || {}));
const envoyer = (X, mail, sessions, champs) => X.envoi(mail, Object.assign(sessions === undefined ? {} : { sessions: copie(sessions) }, champs || {}));
const lire = (X, mail) => (X.lireCompte(mail) || {}).sessions;
/** `loadProfile` n'est lisible qu'avec le code perso du compte (lecture stricte, 07/08/2026) : on en pose un, comme `compte()` de nut_secu_p1.js. */
const CODE = '4242';
const poserCode = (X, mail) => { const sel = 'f2asel01'; X.props['auth_' + mail] = sel + '$' + X.ctx._sha256hex_(sel + '|' + CODE); };
const lireProfil = (X, mail) => X.get({ action: 'loadProfile', email: mail, authCode: CODE });
/** Un compte amorcé avec `base`, un envoi, la lecture, puis le MÊME envoi rejoué : { mail, r, apres, rejeu } */
function essai(X, base, envoi, tag) {
  const mail = mailDe(tag);
  compteAvec(X, mail, base);
  const r = envoyer(X, mail, envoi), apres = lire(X, mail);
  envoyer(X, mail, envoi);
  return { mail, r, apres, rejeu: J(lire(X, mail)) === J(apres) };
}
const nbPerdues = (base, apres) => { const A = new Set(apres.filter(valide).map(ident)), C = new Set(apres.filter(valide).map((s) => J(s))); return base.filter(valide).filter((s) => !A.has(ident(s)) && !C.has(J(s))).length; };      // une séance de la base est PERDUE si ni son identité ni son contenu exact ne figurent dans le résultat
/** Le CONTENU, pas les comptes : le multi-ensemble des séances (contenu canonique) — deux listes qui ont le même nombre de séances mais pas les mêmes ne sont pas égales. */
const contenus = (l) => l.filter(valide).map((s) => canon(s, false)).sort();

/* ═══════════════════════════════ Z — le banc sait ROUGIR : l'oracle et les invariants sont éprouvés sans serveur ═══════════════════════════════ */
function sectionZ(t) {
  console.log('\n── Z · l\'oracle sait réussir ET échouer (aucun serveur) ──');
  const b = seances(1, 5), e = b.slice(2).concat([seance(1, 'n')]), bon = attendu(b, e);
  t('F2A-Z01 · un résultat correct ne viole aucun invariant', verifier(b, e, bon).length === 0, verifier(b, e, bon));
  t('F2A-Z02 · une séance de la base disparue : I1 et REF violés ; deux disparues (moins de séances qu\'avant) : N aussi', verifier(b, e, bon.slice(1)).indexOf('I1') >= 0 && verifier(b, e, bon.slice(1)).indexOf('REF') >= 0 && verifier(b, e, bon.slice(2)).indexOf('N') >= 0);
  t('F2A-Z03 · la séance neuve de l\'envoi disparue : I2 violé', verifier(b, e, bon.slice(0, -1)).indexOf('I2') >= 0);
  t('F2A-Z04 · l\'envoi recopié tel quel (remplacement) : I1 violé', verifier(b, e, copie(e)).indexOf('I1') >= 0);
  t('F2A-Z05 · un identifiant dupliqué : I4 violé', verifier(b, e, bon.concat([copie(bon[0])])).indexOf('I4') >= 0);
  t('F2A-Z06 · l\'ordre de la base changé : I5 violé', verifier(b, e, [bon[1], bon[0]].concat(bon.slice(2))).indexOf('I5') >= 0);
  const m = [modifie(b[1])], bonM = attendu(b, m);
  t('F2A-Z07 · une séance modifiée : la version de l\'envoi doit l\'emporter (I3) — la version de la base conservée viole I3', verifier(b, m, bonM).length === 0 && verifier(b, m, b).indexOf('I3') >= 0);
  t('F2A-Z08 · le contrat : base intacte + inconnues à la fin, remplacement en place, entrées invalides ignorées, vide sans effet',
    J(attendu([seance(1), seance(2)], [seance(3), null, 42, modifie(seance(1))])) === J([modifie(seance(1)), seance(2), seance(3)]) && J(attendu(b, [])) === J(b) && J(attendu(b, undefined)) === J(b));
  t('F2A-Z09 · sans identifiant : une copie identique (hors « synced ») est la même séance, une séance modifiée en est une autre, une copie de plus s\'ajoute (multi-ensemble)',
    attendu([sansId(1)], [sansId(1, { synced: false })]).length === 1 && attendu([sansId(1)], [sansId(1), sansId(1)]).length === 2 && attendu([sansId(1)], [modifie(sansId(1))]).length === 2);
}

/* ═══════════════════════════════ A — P0 EN TOLÉRANCE ZÉRO, sur le vrai Code.js ═══════════════════════════════ */
const CAS = [
  { id: 'C01', nom: 'croissance normale 40 → 41', base: () => seances(1, 40), envoi: () => seances(1, 40).concat([seance(1, 'n')]), n: 41 },
  { id: 'C02a', nom: '50 envoyées sur 70 : les 70 restent (avant : 20 effacées)', base: () => seances(1, 70), envoi: () => seances(1, 70).slice(-50), n: 70 },
  { id: 'C02b', nom: '50 envoyées sur 83 : les 83 restent (avant : 33 effacées)', base: () => seances(1, 83), envoi: () => seances(1, 83).slice(-50), n: 83 },
  { id: 'C03', nom: '50 envoyées sur 84 : les 84 restent', base: () => seances(1, 84), envoi: () => seances(1, 84).slice(-50), n: 84 },
  { id: 'C04', nom: '50 + 1 neuve sur 79 (le compte de Michel : 73 + 6) : 80 (avant : 51, 29 effacées)', base: () => seances(1, 79), envoi: () => seances(1, 79).slice(-50).concat([seance(1, 'n')]), n: 80 },
  { id: 'C05', nom: '50 + 1 neuve sur 86 : 87 — la neuve est AJOUTÉE (avant : refus, la neuve perdue)', base: () => seances(1, 86), envoi: () => seances(1, 86).slice(-50).concat([seance(1, 'n')]), n: 87 },
  { id: 'C06a', nom: '1 suppression voulue (60 → 59) : NON propagée, les 60 restent — DOCUMENTÉ (F2-B)', base: () => seances(1, 60), envoi: () => seances(1, 60).slice(1), n: 60 },
  { id: 'C06b', nom: '2 suppressions voulues (60 → 58) : NON propagées, les 60 restent — DOCUMENTÉ (F2-B)', base: () => seances(1, 60), envoi: () => seances(1, 60).slice(2), n: 60 },
  { id: 'C07', nom: '3 retirées d\'un coup (60 → 57) : les 60 restent — DOCUMENTÉ (F2-B)', base: () => seances(1, 60), envoi: () => seances(1, 60).slice(3), n: 60 },
  { id: 'C08a', nom: 'envoi vide (60 → 0) : les 60 restent', base: () => seances(1, 60), envoi: () => [], n: 60 },
  { id: 'C08b', nom: 'champ « sessions » absent : rien ne change', base: () => seances(1, 60), envoi: () => undefined, n: 60 },
  { id: 'C09', nom: 'petit compte (20 → 10) : les 20 restent (avant : 10) — DOCUMENTÉ (F2-B)', base: () => seances(1, 20), envoi: () => seances(1, 20).slice(-10), n: 20 },
  { id: 'C10', nom: 'écritures croisées de même taille (3 neuves de chaque appareil) : 66 (avant : 3 effacées)', base: () => seances(1, 60).concat(seances(1, 3, 'a')), envoi: () => seances(1, 60).concat(seances(1, 3, 'b')), n: 66 },
  { id: 'C11', nom: 'séances sans identifiant, copies ne différant que par « synced » : 60, aucun doublon', base: () => seances(1, 50).concat(Array.from({ length: 10 }, (_, i) => sansId(i + 1))),
    envoi: () => seances(1, 50).concat(Array.from({ length: 10 }, (_, i) => sansId(i + 1, { synced: false }))), n: 60 },
  { id: 'C13', nom: 'rejeu du même envoi (79 → 50 + 1 neuve, deux fois) : 80 les deux fois', base: () => seances(1, 79), envoi: () => seances(1, 79).slice(-50).concat([seance(1, 'n')]), n: 80 },
];
function tirage(rnd) {
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const nb = pick([0, 1, 5, 20, 29, 30, 31, 49, 50, 51, 60, 83, 84, 85, 120]), sans = Math.min(nb, pick([0, 0, 0, 3, 8])), tsS = Math.min(nb - sans, pick([0, 0, 2, 5]));
  const base = seances(1, nb - sans - tsS).concat(Array.from({ length: sans }, (_, i) => sansId(i + 1)), Array.from({ length: tsS }, (_, i) => tsSeul(i + 1)));   // U-29 : + des séances à `ts` seul
  if (rnd() < 0.1) base.push(null, 7);                                      // une base DOUTEUSE : jamais jugée, jamais retirée
  if (rnd() < 0.1 && nb > 2) base.push(copie(base[0]));                      // un identifiant déjà en double dans la base
  const melange = (l) => { const c = l.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
  const garde = pick([0, 1, 3, 10, 30, 50, base.length, base.length - 1, base.length - 3]);
  const envoi = melange(base.filter(valide)).slice(0, Math.max(0, garde)).map((s) => (rnd() < 0.15 ? modifie(s) : copie(s)));
  seances(1, pick([0, 0, 1, 2, 5]), 'n').forEach((s) => envoi.push(s));
  if (rnd() < 0.1) envoi.push(null, 'x', [1], 42, true);                    // entrées invalides
  if (rnd() < 0.1 && envoi.length) envoi.push(copie(envoi[0]));              // doublon dans l'envoi
  return { base, envoi: melange(envoi) };
}
function sectionA(t) {
  console.log('\n── A · les 13 cas P0 sur le vrai Code.js, TOLÉRANCE ZÉRO (le 12ᵉ, la concurrence, est en F) ──');
  const X = serveurQ();
  t('F2A-A00 · harnais valide : liste premium en dur remplacée une fois, fusion présente dans le Code.js servi', typeof X.ctx._sessFusion_ === 'function' && typeof X.ctx._sessIdentite_ === 'function');
  CAS.forEach((c) => {
    const base = c.base(), envoi = c.envoi(), e = essai(X, base, envoi, c.id), ko = verifier(base, envoi, e.apres);
    t('F2A-A·' + c.id + ' · ' + c.nom, ko.length === 0 && nbPerdues(base, e.apres) === 0 && e.apres.length === c.n && e.rejeu && e.r.j.ok === true,
      { violes: ko, perdues: nbPerdues(base, e.apres), apres: e.apres.length, attendu: c.n, rejeu: e.rejeu, reponse: e.r.t.slice(0, 80) });
  });
  console.log('\n── A2 · la frontière de l\'ancien garde-fou : 50 envoyées (ou toute la base) contre n en base, avec et sans séance neuve ──');
  const tailles = [29, 30, 31, 49, 50, 51, 52, 53, 83, 84, 85, 120, 500];
  const nok = []; const nokNeuve = [];
  tailles.forEach((n) => {
    const base = seances(1, n), envoi = base.slice(-50);
    const e = essai(X, base, envoi, 'f' + n), ko = verifier(base, envoi, e.apres);
    if (ko.length || e.apres.length !== n || nbPerdues(base, e.apres)) nok.push({ n, ko, apres: e.apres.length });
    const envoi2 = envoi.concat([seance(1, 'n')]), e2 = essai(X, base, envoi2, 'g' + n), ko2 = verifier(base, envoi2, e2.apres);
    if (ko2.length || e2.apres.length !== n + 1 || nbPerdues(base, e2.apres)) nokNeuve.push({ n, ko: ko2, apres: e2.apres.length });
  });
  t('F2A-A2a · 50 envoyées contre n ∈ {' + tailles.join(', ') + '} : les n séances restent TOUTES, à chaque taille', nok.length === 0, nok);
  t('F2A-A2b · … et avec UNE séance neuve en plus : n + 1, la neuve est toujours ajoutée (avant : perdue dès 84)', nokNeuve.length === 0, nokNeuve);
  console.log('\n── A3 · 600 tirages à graine fixe : le vrai serveur = le contrat, tous invariants tenus, rejeu inchangé ──');
  const rnd = graine(20261112), exemples = []; let nBad = 0, rejeuKo = 0, perdTot = 0;
  for (let i = 0; i < 600; i++) {
    const { base, envoi } = tirage(rnd), e = essai(X, base, envoi, 'r');
    const ko = verifier(base, envoi, e.apres);
    perdTot += nbPerdues(base, e.apres);
    if (ko.length) { nBad++; if (exemples.length < 3) exemples.push({ i, ko, base: base.length, envoi: envoi.length, apres: e.apres.length }); }
    if (!e.rejeu) rejeuKo++;
  }
  t('F2A-A3a · 600 tirages (tailles 0…120, séances sans id, base douteuse, doublons, entrées invalides, séances modifiées) : AUCUN invariant violé', nBad === 0, { violes: nBad, exemples });
  t('F2A-A3b · … zéro séance de la base perdue, sur les 600', perdTot === 0, perdTot);
  t('F2A-A3c · … et rejouer le même envoi ne change rien, sur les 600', rejeuKo === 0, rejeuKo);
  console.log('\n── A4 · la fonction de fusion seule : 20 000 tirages, mêmes invariants, aucune séance de moins, jamais plus lente que 5 ms par tirage en moyenne ──');
  if (typeof X.ctx._sessFusion_ !== 'function') t('F2A-A4 · la fonction de fusion existe dans le Code.js servi', false, '_sessFusion_ absente');
  else {
  const rnd2 = graine(7), t0 = Date.now(); let n4 = 0, mal = 0, exemple = null;
  for (let i = 0; i < 20000; i++) {
    const { base, envoi } = tirage(rnd2);
    const bj = copie(base), ej = copie(envoi);
    const res = X.ctx._sessFusion_(bj, Array.isArray(ej) ? ej : []).liste;
    const ko = verifier(bj, ej, res);
    if (J(bj) !== J(base)) { mal++; exemple = exemple || { i, motif: 'la base a été MODIFIÉE en place' }; }
    if (ko.length) { mal++; exemple = exemple || { i, ko }; }
    n4++;
  }
  const ms = Date.now() - t0;
  t('F2A-A4a · 20 000 tirages de la fonction pure : invariants tenus, la liste d\'entrée n\'est jamais modifiée en place', mal === 0, exemple);
  t('F2A-A4b · coût : ' + n4 + ' fusions en ' + ms + ' ms (' + (ms / n4).toFixed(2) + ' ms chacune) — sous le verrou global, une fusion reste négligeable', ms / n4 < 5, ms);
  const rr = graine(3), baseR = Array.from({ length: 2000 }, (_, i) => seanceRiche(i, rr)), tousModifies = baseR.map((x) => Object.assign({}, x, { synced: false, note: 'x' }));
  const tA = Date.now(), identiques = X.ctx._sessFusion_(baseR, copie(baseR)), msA = Date.now() - tA, tB = Date.now(), modifs = X.ctx._sessFusion_(baseR, tousModifies), msB = Date.now() - tB;
  info('pire cas mesuré (Node local, pas Apps Script) : 2 000 séances riches — 2 000 identiques : ' + msA + ' ms ; 2 000 toutes modifiées : ' + msB + ' ms');
  t('F2A-A4c · le PIRE CAS (2 000 séances riches, le maximum que le client envoie) : un envoi identique laisse la liste inchangée, un envoi où TOUTES sont modifiées la remplace par les versions envoyées (2 000 séances, même ordre), chacune des deux fusions sous 2 s (sous le verrou global)',
    J(identiques.liste) === J(baseR) && J(modifs.liste) === J(tousModifies) && msA < 2000 && msB < 2000, { msA, msB, n1: identiques.liste.length, n2: modifs.liste.length });
  }
  /* ⭐ L'INDÉPENDANCE À L'ORDRE, dite exactement : l'ENSEMBLE des identifiants ne dépend pas de l'ordre d'arrivée des appareils (toutes les permutations), la VERSION d'un identifiant modifié, si. */
  const rnd3 = graine(99); let ordreKo = 0, exOrdre = null;
  for (let i = 0; i < 40; i++) {
    const base = seances(1, 30 + Math.floor(rnd3() * 60)), appareils = [0, 1, 2].map((k) => base.filter(() => rnd3() < 0.5).concat(seances(1, Math.floor(rnd3() * 4), 'd' + k)));
    const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]; const ens = [];
    perms.forEach((p) => { const mail = mailDe('o'); compteAvec(X, mail, base); p.forEach((k) => envoyer(X, mail, appareils[k])); ens.push(J(idsDe(lire(X, mail)).slice().sort())); });
    if (new Set(ens).size !== 1) { ordreKo++; exOrdre = exOrdre || i; }
  }
  t('F2A-A5 · 3 appareils dans les 6 ordres d\'arrivée, 40 tirages : le même ENSEMBLE d\'identifiants à chaque fois (toutes les séances, quel que soit l\'ordre)', ordreKo === 0, exOrdre);
}

/* ═══════════════════════════════ B — un même identifiant, des contenus différents ═══════════════════════════════ */
function sectionB(t) {
  console.log('\n── B · même identifiant, contenus différents : la version de l\'ENVOI remplace, à sa place — le dernier arrivé gagne (limite écrite) ──');
  const X = serveurQ(), base = seances(1, 3);
  let e = essai(X, base, [modifie(base[1])], 'b01');
  t('F2A-B01 · une séance corrigée remplace la version de la base, À SA PLACE, sans changer le nombre ni l\'ordre', e.apres.length === 3 && J(idsDe(e.apres)) === J(['s0001', 's0002', 's0003']) && e.apres[1].note === 'corrigée' && e.apres[1].volume === 503, J(e.apres.map((s) => s.note)));
  const v1 = modifie(base[1], 'v1'), v2 = modifie(base[1], 'v2');
  let mail = mailDe('b02'); compteAvec(X, mail, base); envoyer(X, mail, [v1]); envoyer(X, mail, [v2]);
  const ab = lire(X, mail);
  mail = mailDe('b02'); compteAvec(X, mail, base); envoyer(X, mail, [v2]); envoyer(X, mail, [v1]);
  const ba = lire(X, mail);
  t('F2A-B02 · ⛔ LIMITE DOCUMENTÉE : deux appareils modifient la même séance — c\'est le DERNIER ARRIVÉ qui l\'emporte (v1 puis v2 → v2 ; v2 puis v1 → v1)', ab[1].note === 'v2' && ba[1].note === 'v1', [ab[1].note, ba[1].note]);
  t('F2A-B02b · … mais aucune séance n\'est perdue ni dupliquée dans aucun des deux ordres (3 séances, mêmes identifiants)', ab.length === 3 && ba.length === 3 && J(idsDe(ab).slice().sort()) === J(idsDe(ba).slice().sort()));
  e = essai(X, base, copie(base), 'b03');
  t('F2A-B03 · un envoi identique à la base ne change rien (contenu et ordre)', J(e.apres) === J(base));
  e = essai(X, [seance(1, 's', { synced: false })], [seance(1, 's', { synced: true })], 'b04');
  t('F2A-B04 · seul « synced » diffère : la version de l\'envoi l\'emporte (le drapeau suit le téléphone, comme avant — une séance restaurée ne repart pas vers le classeur Google)', e.apres.length === 1 && e.apres[0].synced === true);
  e = essai(X, [seance(1, 'x', { id: 1700000000000 })], [seance(1, 'x', { id: '1700000000000' })], 'b05');
  t('F2A-B05 · normalisation : l\'identifiant 1700000000000 (nombre) et "1700000000000" (texte) sont LA MÊME séance (1, pas 2)', e.apres.length === 1);
  e = essai(X, [seance(1, 'x', { id: '1700000000000' })], [seance(1, 'x', { id: 1700000000000 })], 'b05b');
  t('F2A-B05b · … dans l\'autre sens aussi', e.apres.length === 1);
  e = essai(X, [seance(1, 'x', { id: 'Abc' })], [seance(1, 'x', { id: 'abc' }), seance(1, 'x', { id: ' abc' })], 'b06');
  t('F2A-B06 · ni la casse ni les espaces ne sont « normalisés » (comme le client) : « Abc », « abc », « abc » avec espace = 3 séances — un doublon vaut mieux qu\'une fusion à tort', e.apres.length === 3);
  e = essai(X, [seance(1, 'x', { id: '' })], [seance(2, 'x', { id: '' })], 'b07a');
  t('F2A-B07a · un identifiant VIDE n\'en est pas un : deux séances différentes d\'identifiant « » ne se confondent pas (2)', e.apres.length === 2);
  e = essai(X, [seance(1, 'x', { id: '  ' }), seance(2, 'x', { id: null }), seance(3, 'x', { id: { a: 1 } })], [seance(1, 'x', { id: '  ' }), seance(2, 'x', { id: null }), seance(3, 'x', { id: { a: 1 } }), seance(4, 'x', { id: [] }), seance(5, 'x', { id: { b: 2 } })], 'b07b');
  t('F2A-B07b · « espaces », null, objet, liste : pas des identifiants — empreinte du contenu : les 3 copies identiques ne se dupliquent pas, et les 2 séances DIFFÉRENTES à identifiant liste / objet ({ b: 2 } ≠ { a: 1 }) s\'ajoutent sans se confondre (5)', e.apres.length === 5, e.apres.length);
  e = essai(X, [seance(1, 'x', { id: 0 })], [seance(1, 'x', { id: 0, note: 'z' })], 'b07c');
  t('F2A-B07c · l\'identifiant 0 EST un identifiant : la séance corrigée remplace (1 séance, version corrigée)', e.apres.length === 1 && e.apres[0].note === 'z');
  e = essai(X, base, [modifie(base[0], 'p1'), modifie(base[0], 'p2')], 'b08');
  t('F2A-B08 · deux versions du même identifiant DANS un envoi : une seule séance, la dernière de la liste', e.apres.length === 3 && e.apres[0].note === 'p2');
  const dup = [seance(1, 'x'), modifie(seance(1, 'x'), 'autre'), seance(2, 'x')];
  e = essai(X, dup, [modifie(seance(1, 'x'), 'v3')], 'b09');
  t('F2A-B09 · des doublons DÉJÀ en base sont gardés (jamais touchés) : la version envoyée remplace la 1ʳᵉ copie seulement', e.apres.length === 3 && e.apres[0].note === 'v3' && e.apres[1].note === 'autre');
  e = essai(X, [sansId(1)], [modifie(sansId(1))], 'b10');
  t('F2A-B10 · ⛔ LIMITE DOCUMENTÉE : une séance SANS identifiant corrigée reste en DEUX versions (un doublon vaut mieux qu\'une perte) — jamais d\'effacement', e.apres.length === 2);
  const c2 = (n) => Array.from({ length: n }, () => sansId(1));
  t('F2A-B11 · sans identifiant, au plus UNE copie par copie (multi-ensemble) : [X, X] reçoit [X, X] → 2 ; reçoit [X, X, X] → 3 ; reçoit [X] → 2',
    essai(X, c2(2), c2(2), 'b11a').apres.length === 2 && essai(X, c2(2), c2(3), 'b11b').apres.length === 3 && essai(X, c2(2), c2(1), 'b11c').apres.length === 2);
}

/* ═══════════════════════════════ C — les anciens clients et les formes douteuses ═══════════════════════════════ */
function sectionC(t) {
  console.log('\n── C · anciens clients, envois douteux : jamais une séance de moins, jamais de plantage ──');
  const X = serveurQ(), base = seances(1, 60);
  const sur = (champs, tag) => { const mail = mailDe(tag); compteAvec(X, mail, base); const r = X.envoi(mail, champs); return { r, apres: lire(X, mail), mail }; };
  let s = sur({ name: 'Ancien' }, 'c01');
  t('F2A-C01 · un envoi SANS le champ « sessions » (l\'appareil à historique tronqué, ou un ancien client) : les 60 restent, le profil est enregistré', s.apres.length === 60 && s.r.j.ok === true && X.lireCompte(s.mail).profile.name === 'Ancien');
  s = sur({ sessions: null }, 'c02');
  t('F2A-C02 · « sessions: null » : traité comme vide — les 60 restent', s.apres.length === 60 && s.r.j.ok === true);
  s = sur({ sessions: [] }, 'c03');
  t('F2A-C03 · « sessions: [] » : les 60 restent, la télémétrie signale l\'appareil amputé (envoi vide)', s.apres.length === 60 && /\{"d":"[^"]+","e":"[^"]+","recues":0,"enBase":60\}/.test(X.props.HIST_SHRINK || ''), (X.props.HIST_SHRINK || '').slice(0, 120));
  const invalides = [{}, 'texte', 42, true, 'n\'importe quoi'];
  const kos = invalides.filter((v, i) => { const x = sur({ sessions: v }, 'c04' + i); return x.apres.length !== 60 || x.r.j.ok !== true; });
  t('F2A-C04 · une liste INVALIDE (objet, texte, nombre, booléen) est ignorée : les 60 restent, la réponse est « ok », rien n\'est écrit à la place', kos.length === 0, kos.length);
  t('F2A-C04b · … et le serveur le dit dans son journal (sans donnée ni adresse)', X.journal.some((l) => /\[FT sessions\] liste reçue invalide/.test(l)) && X.journal.filter((l) => /\[FT sessions\]/.test(l)).every((l) => !/example\.test/.test(l)));
  s = sur({ sessions: [null, 42, 'x', [1], true, seance(1, 'n')] }, 'c05');
  t('F2A-C05 · des entrées invalides dans la liste sont IGNORÉES (jamais écrites) ; la séance valide est ajoutée : 61', s.apres.length === 61 && s.apres.every(valide));
  const douteuse = [null, 7, { id: 'a' }];
  const mail = mailDe('c06'); compteAvec(X, mail, douteuse); envoyer(X, mail, [{ id: 'b' }]);
  t('F2A-C06 · ce que la base contient déjà, même douteux (null, 7), n\'est JAMAIS retiré : [null, 7, a] + b → [null, 7, a, b]', J(lire(X, mail)) === J([null, 7, { id: 'a' }, { id: 'b' }]), J(lire(X, mail)));
  s = sur({ sessions: seances(1, 60).map((x) => Object.assign({}, x, { exercises: x.exs })) }, 'c07');
  t('F2A-C07 · un ancien format (champ « exercises » en plus) : les séances connues sont remplacées par leur version envoyée, rien de perdu, rien de dupliqué (60)', s.apres.length === 60 && s.apres.every((x) => x.exercises));
  const grosse = seances(1, 2000); const mailG = mailDe('c08'); compteAvec(X, mailG, []); const tG = Date.now(); const rG = envoyer(X, mailG, grosse);
  t('F2A-C08 · un envoi de 2 000 séances (le maximum du client : `slice(0, 2000)`) sur un compte vide : 2 000 enregistrées, une seule requête (' + (Date.now() - tG) + ' ms)', rG.j.ok === true && lire(X, mailG).length === 2000);
  const g = X.get({ action: 'testGardeFou', token: X.props.IDEES_TOKEN2 });
  t('F2A-C09 · la route de diagnostic « testGardeFou » (envoi vide sur un compte à 1 séance) reste verte', g.j.status === 'ok' && g.j.gardeFouUniversel === true, g.t.slice(0, 120));
  const mailN = mailDe('c10'); const rN = envoyer(X, mailN, seances(1, 3), { name: 'Neuf' }); poserCode(X, mailN);
  t('F2A-C10 · un compte NEUF (aucune séance en base) enregistre l\'envoi tel quel : 3 séances, dans l\'ordre', rN.j.ok === true && J(idsDe(lire(X, mailN))) === J(['s0001', 's0002', 's0003']));
  const lp = lireProfil(X, mailN);
  t('F2A-C11 · loadProfile rend la liste fusionnée (forme inchangée : « sessions » au premier niveau)', lp.j.status === 'ok' && Array.isArray(lp.j.sessions) && lp.j.sessions.length === 3, lp.t.slice(0, 120));
}

/* ═══════════════════════════════ D — les suppressions voulues : NON PROPAGÉES, et c'est écrit ═══════════════════════════════ */
function sectionD(t) {
  console.log('\n── D · suppressions volontaires : DOCUMENTÉ, pas guéri — elles ne se propagent plus au serveur avant F2-B (le registre de suppressions) ──');
  const X = serveurQ(), base = seances(1, 60);
  let mail = mailDe('d01'); compteAvec(X, mail, base); poserCode(X, mail);
  envoyer(X, mail, base.filter((s) => s.id !== 's0030'), { authCode: CODE });
  t('F2A-D01 · ⛔ DOCUMENTÉ — supprimer UNE séance sur le téléphone : le serveur la GARDE (60). Elle reviendra à une restauration ou sur un nouvel appareil.', lire(X, mail).length === 60 && idsDe(lire(X, mail)).indexOf('s0030') >= 0);
  const lp = lireProfil(X, mail);
  t('F2A-D01b · … et loadProfile la rend (c\'est ce que lit « Restaurer »)', Array.isArray(lp.j.sessions) && lp.j.sessions.some((s) => s.id === 's0030'), lp.t.slice(0, 100));
  const activite = seance(31, 'a', { autre: { type: 'marche', duration: 40 } });
  mail = mailDe('d02'); compteAvec(X, mail, base.concat([activite])); envoyer(X, mail, base);
  t('F2A-D02 · ⛔ DOCUMENTÉ — supprimer une « Autre activité » : le serveur la GARDE (61)', lire(X, mail).length === 61 && idsDe(lire(X, mail)).indexOf('a0031') >= 0);
  const importees = base.slice(0, 5).map((s, i) => Object.assign(copie(s), { id: 1700000000000 + i }));
  mail = mailDe('d03'); compteAvec(X, mail, base); envoyer(X, mail, importees.concat(base.slice(5)));
  t('F2A-D03 · ⛔ DOCUMENTÉ — l\'import « Remplacer » (anciennes séances retirées, nouvelles avec d\'autres identifiants) : le serveur garde les 5 anciennes ET ajoute les 5 neuves (65) — des doublons de contenu à une restauration', lire(X, mail).length === 65);
  mail = mailDe('d04'); compteAvec(X, mail, base);
  envoyer(X, mail, base.filter((s) => s.id !== 's0030').concat([seance(1, 'n')]));
  t('F2A-D04 · après une suppression, un envoi qui AJOUTE une séance fonctionne : la neuve est enregistrée (61), la supprimée est toujours là', lire(X, mail).length === 61 && idsDe(lire(X, mail)).indexOf('n0001') >= 0 && idsDe(lire(X, mail)).indexOf('s0030') >= 0);
  envoyer(X, mail, base.filter((s) => s.id !== 's0030'));
  t('F2A-D05 · … et la suppression n\'est jamais « rejouée » contre elle-même : renvoyer le même envoi ne retire rien non plus (61)', lire(X, mail).length === 61);
}

/* ═══════════════════════════════ E — quotas de stockage et erreurs d'écriture ═══════════════════════════════ */
function stockPlafonne(o) {
  const props = Object.create(null), cfg = Object.assign({ total: 0, valeur: 0, panne: null }, o || {});
  const taille = () => Object.keys(props).reduce((a, k) => a + k.length + props[k].length, 0);
  const sp = {
    getProperty: (k) => (k in props ? props[k] : null),
    setProperty: (k, v) => {
      v = String(v);
      if (cfg.panne && cfg.panne(k)) throw new Error('Exception: écriture refusée (panne simulée)');
      if (cfg.valeur && v.length > cfg.valeur) throw new Error('Exception: valeur trop grande (limite simulée)');
      const apres = taille() - (k in props ? k.length + props[k].length : 0) + k.length + v.length;
      if (cfg.total && apres > cfg.total) throw new Error('Exception: quota de stockage des propriétés dépassé (plafond simulé)');
      props[k] = v;
    },
    deleteProperty: (k) => { delete props[k]; }, getProperties: () => Object.assign({}, props), getKeys: () => Object.keys(props),
  };
  return { sp, props, cfg, taille };
}
const verrouEspion = () => { const st = { prises: 0, rendus: 0 }; return { st, LockService: { getScriptLock: () => ({ tryLock: () => { st.prises++; return true; }, waitLock() { st.prises++; }, releaseLock() { st.rendus++; }, hasLock: () => true }) } }; };
function sectionE(t) {
  console.log('\n── E · quotas et erreurs d\'écriture : l\'échec est HAUT ET CLAIR, rien n\'est écrit à moitié, le verrou est rendu, la nouvelle tentative réussit ──');
  const base = seances(1, 70), envoi = base.slice(-50).concat(seances(1, 4, 'n'));
  { // E1 — l'écriture du compte (`u_…`) est refusée
    const stock = stockPlafonne(), v = verrouEspion(), X = serveurQ({ sp: stock.sp, LockService: v.LockService }), mail = mailDe('e01');
    compteAvec(X, mail, base); const avant = stock.props['u_' + mail];
    stock.cfg.panne = (k) => k === 'u_' + mail; const lock0 = Object.assign({}, v.st);
    const r = envoyer(X, mail, envoi);
    t('F2A-E01 · écriture du compte REFUSÉE : réponse d\'erreur explicite, réessayable (status « error », ok:false, code SERVER_ERROR, retryable)', r.j.status === 'error' && r.j.ok === false && r.j.code === 'SERVER_ERROR' && r.j.retryable === true, r.t.slice(0, 160));
    t('F2A-E01b · … le compte stocké est IDENTIQUE octet pour octet (rien n\'est écrit à moitié : 70 séances, aucune des 4 neuves, aucune perte)', stock.props['u_' + mail] === avant && lire(X, mail).length === 70);
    t('F2A-E01c · … le verrou pris pendant cet envoi est RENDU (' + (v.st.prises - lock0.prises) + ' pris, ' + (v.st.rendus - lock0.rendus) + ' rendu)', v.st.prises - lock0.prises === 1 && v.st.rendus - lock0.rendus === 1, v.st);
    t('F2A-E01d · … et le journal du serveur dit l\'échec, sans adresse ni donnée de compte', X.journal.some((l) => /\[FT saveProfile\] ERREUR/.test(l)) && X.journal.every((l) => l.indexOf(mail) < 0), X.journal.slice(-2));
    stock.cfg.panne = null; const r2 = envoyer(X, mail, envoi), a2 = lire(X, mail);
    t('F2A-E01e · la NOUVELLE TENTATIVE (même envoi, après la panne) réussit : 74 séances, les 70 d\'avant + les 4 neuves, aucune perte', r2.j.ok === true && a2.length === 74 && verifier(base, envoi, a2).length === 0, verifier(base, envoi, a2));
    envoyer(X, mail, envoi);
    t('F2A-E01f · … et la rejouer encore ne change rien (idempotent)', lire(X, mail).length === 74 && J(lire(X, mail)) === J(a2));
  }
  { // E2 — le stockage est plein : la fusion fait grossir le compte
    const plein = stockPlafonne(), X = serveurQ({ sp: plein.sp }), mail = mailDe('e02'), autre = mailDe('e02autre');
    compteAvec(X, autre, seances(1, 30)); envoyer(X, autre, seances(1, 30)); compteAvec(X, mail, base); envoyer(X, mail, base);   // un premier envoi chacun : le compte prend sa forme complète (champs standard)
    const avantA = plein.props['u_' + autre], avantM = plein.props['u_' + mail];
    plein.cfg.total = plein.taille() + 80;                                      // 80 octets de marge : l'envoi ci-dessous ne peut PAS tenir, un renvoi à l'identique, si
    const r = envoyer(X, mail, envoi.concat(seances(1, 40, 'q')));
    t('F2A-E02 · stockage PLEIN : échec explicite (SERVER_ERROR, réessayable), le compte et les autres comptes sont INCHANGÉS (octet pour octet)', r.j.ok === false && r.j.code === 'SERVER_ERROR' && plein.props['u_' + mail] === avantM && plein.props['u_' + autre] === avantA && lire(X, mail).length === 70, r.t.slice(0, 140));
    const rAutre = envoyer(X, autre, seances(1, 30));
    t('F2A-E02b · … un envoi qui ne grossit PAS le compte passe encore (les autres comptes ne sont pas bloqués par celui-là)', rAutre.j.ok === true);
    plein.cfg.total = 0; const r2 = envoyer(X, mail, envoi.concat(seances(1, 40, 'q')));
    t('F2A-E02c · une fois de la place libérée, la nouvelle tentative réussit : 114 séances (70 + 4 + 40), rien perdu', r2.j.ok === true && lire(X, mail).length === 114);
  }
  { // E3 — la télémétrie (HIST_SHRINK) ne peut pas faire échouer l'enregistrement
    const stock = stockPlafonne({ panne: (k) => k === 'HIST_SHRINK' }), X = serveurQ({ sp: stock.sp }), mail = mailDe('e03');
    compteAvec(X, mail, seances(1, 83)); const r = envoyer(X, mail, seances(1, 83).slice(-30));
    t('F2A-E03 · la trace « appareil amputé » (HIST_SHRINK) ne peut pas être écrite : l\'envoi réussit quand même, les 83 séances sont là', r.j.ok === true && lire(X, mail).length === 83 && stock.props.HIST_SHRINK === undefined);
  }
  { // E4 — le verrou occupé : rien n'est écrit, réponse réessayable
    const stock = stockPlafonne(), X = serveurQ({ sp: stock.sp, LockService: { getScriptLock: () => ({ tryLock: () => false, releaseLock() { throw new Error('ne doit pas être rendu'); } }) } }), mail = mailDe('e04');
    compteAvec(X, mail, base); const avant = stock.props['u_' + mail]; const r = envoyer(X, mail, envoi);
    t('F2A-E04 · verrou occupé : « NUT_LOCK_BUSY » réessayable, rien n\'est écrit (octet pour octet), un verrou jamais pris n\'est pas « rendu »', r.j.code === 'NUT_LOCK_BUSY' && r.j.retryable === true && stock.props['u_' + mail] === avant);
  }
  { // E5 — la croissance n'a pas de plafond : on la MESURE
    const X = serveurQ(), rnd = graine(5), riche = (i) => seanceRiche(i, rnd);
    const tailles = {}; const toutes = []; for (let i = 0; i < 2000; i++) toutes.push(riche(i));
    [100, 500, 1000, 2000].forEach((n) => { const mail = mailDe('e05'); compteAvec(X, mail, []); envoyer(X, mail, toutes.slice(0, n)); tailles[n] = X.brut(mail).length; });
    info('taille du compte compressé (séances de 6 exercices × 4 séries) : ' + Object.keys(tailles).map((n) => n + ' séances = ' + (tailles[n] / 1024).toFixed(0) + ' Ko').join(' · ') + ' — plafond du magasin d\'Apps Script : 500 Ko pour TOUS les comptes');
    t('F2A-E05 · la taille d\'un compte croît avec ses séances (jamais de plafond ni de purge côté serveur : mesuré, dit dans le rapport)', tailles[100] < tailles[500] && tailles[500] < tailles[1000] && tailles[1000] < tailles[2000], tailles);
    const mail = mailDe('e05b'); compteAvec(X, mail, []); let prev = 0, mono = true;
    for (let k = 0; k < 30; k++) { envoyer(X, mail, k % 3 === 0 ? [] : toutes.slice(0, 5 + k * 7)); const n = lire(X, mail).length; if (n < prev) mono = false; prev = n; }
    t('F2A-E05b · 30 envois quelconques (vides, courts, longs) : le nombre de séances du compte ne diminue JAMAIS', mono && prev === 5 + 29 * 7, prev);
  }
}

/* ═══════════════════════════════ G — les AUTRES données du profil : rien ne change (ancien serveur contre nouveau) ═══════════════════════════════ */
const sansTemps = (v) => { const o = JSON.parse(J(v)); const net = (x) => { if (Array.isArray(x)) x.forEach(net); else if (x && typeof x === 'object') { ['updatedAt', 'modifiedAt', 'createdAt'].forEach((k) => { delete x[k]; }); Object.keys(x).forEach((k) => net(x[k])); } }; net(o); return o; };
const PROFIL = () => ({ name: 'Alice F2', gender: 'f', goal: 'muscle', goal2: 'force', priorities: ['dos', 'jambes'], workType: 'sedentaire', foodMode: 'keto', fasting: '16/8', nutritionPhase: 'seche', bday: '12/03', bw: 62.5, age: 31, height: 168,
  activityLevel: 1.55, barW: 20, defRest: 130, neck: 33, waist: 70, hip: 95, coachMemory: 'préfère les séances courtes', morpho: 'mesomorphe', colorblind: '' });
const LISTES = () => ({ prs: { Squat: { rm1: 100, kg: 80, reps: 6, date: '2026-09-01' } }, programmes: [{ name: 'PPL', exs: ['Squat'] }], weightLog: [{ date: '2026-09-01', kg: 62.5 }], sleepLog: [{ date: '2026-09-01', hours: 7, energy: 4 }],
  dayStateLog: [{ d: '2026-09-01', s: 'ok' }], goalLog: [{ date: '2026-08-01', goal: 'muscle' }], mensLog: [{ date: '2026-09-01', waist: 70 }], missedLog: [{ date: '2026-09-02' }], evalPasses: [{ id: 1 }], evalHist: { s1: { ok: true } },
  exRestPref: { Squat: 150 }, exSwaps: { A: 'B' }, cycle: { startDate: '2026-09-01', weeks: 8, rm1s: { Squat: 100 } } });
function sectionG(t) {
  console.log('\n── G · non-régression des AUTRES données du profil : le serveur d\'avant et le nouveau produisent le MÊME compte (hors séances) ──');
  if (!ANCIEN) { t('F2A-G00 · le serveur d\'AVANT se reconstruit depuis le Code.js courant (repères présents)', false, 'repères du bloc « sessions » introuvables'); return; }
  const SEQ = [
    ['profil complet', Object.assign({ sessions: seances(1, 5) }, PROFIL(), LISTES())],
    ['listes vides sur listes pleines (garde-fous « le vide ne gagne jamais »)', { sessions: seances(1, 5), prs: {}, programmes: [], weightLog: [], sleepLog: [], dayStateLog: [], goalLog: [], mensLog: [], missedLog: [], evalPasses: [], evalHist: {} }],
    ['chaînes vides et zéros sur valeurs pleines', { name: '', gender: '', goal: '', bw: 0, age: 0, height: 0, activityLevel: 0 }],
    ['réglages qui se décochent (jeûne, mode alimentaire)', { foodMode: '', fasting: '' }],
    ['changements de valeurs', { name: 'Alice 2', bw: 61.8, goal: 'seche', prs: { Squat: { rm1: 105, kg: 85, reps: 5, date: '2026-10-01' }, Bench: { rm1: 70, kg: 60, reps: 6, date: '2026-10-01' } }, weightLog: [{ date: '2026-09-01', kg: 62.5 }, { date: '2026-10-01', kg: 61.8 }], cycle: null }],
    ['séances en croissance normale', { sessions: seances(1, 6) }],
    ['journal alimentaire (volet Nutrition, protocole v3)', { foodLogV: 3, requestId: 'rq' + 'a'.repeat(16), foodLog: [{ id: 'm-1', date: '2026-10-01', meal: 'midi', name: 'repas-fictif-1', ts: 1759300000000, kcal: 500, prot: 30, carbs: 50, fat: 15, q: 100, u: 'g', v: 1 }], savedFoods: [{ name: 'fav-fictif-1', kcal: 100 }], hiddenFoods: [] }],
    ['loadProfile', null],
  ];
  const N = serveurQ(), A = serveurQ({ code: ANCIEN }), mail = 'g-alice@example.test';
  let diffs = []; const reponses = [];
  SEQ.forEach(([nom, champs]) => {
    if (champs === null) { poserCode(N, mail); poserCode(A, mail); const rn = lireProfil(N, mail), ra = lireProfil(A, mail); const F2B_AJOUTS = { sessions: undefined, sessSupprimees: undefined, capSessSupprimees: undefined };   /* F2-B (19/12/2026) : deux clés AJOUTÉES à loadProfile (registre + capacité) ; le reste de la réponse reste identique */
    const a = sansTemps(Object.assign({}, ra.j, F2B_AJOUTS)), b = sansTemps(Object.assign({}, rn.j, F2B_AJOUTS)); if (J(a) !== J(b)) diffs.push(nom); return; }
    const rn = N.envoi(mail, copie(champs)), ra = A.envoi(mail, copie(champs));
    reponses.push([nom, rn.j.status, ra.j.status]);
    const cn = sansTemps(N.lireCompte(mail)), ca = sansTemps(A.lireCompte(mail)); delete cn.sessions; delete ca.sessions;
    if (J(cn) !== J(ca)) diffs.push(nom + ' : ' + Object.keys(cn).concat(Object.keys(ca)).filter((k, i, l) => l.indexOf(k) === i && J(cn[k]) !== J(ca[k])).join(','));
  });
  t('F2A-G01 · ' + SEQ.length + ' envois (profil complet, vides sur pleins, zéros, réglages décochés, changements, Nutrition, loadProfile) : le compte est IDENTIQUE ancien/nouveau, séances exceptées', diffs.length === 0, diffs);
  t('F2A-G02 · … et chaque réponse a le même statut (ok partout)', reponses.every((r) => r[1] === r[2] && r[1] === 'ok'), reponses);
  const sn = lire(N, mail), sa = lire(A, mail);
  t('F2A-G03 · les séances, sur ces envois en CROISSANCE NORMALE : même ensemble d\'identifiants et mêmes contenus ancien/nouveau', J(sn.map((s) => s.id).sort()) === J(sa.map((s) => s.id).sort()) && J(sn.map((s) => canon(s)).sort()) === J(sa.map((s) => canon(s)).sort()), [sn.length, sa.length]);
  const rnd = graine(31); let bad = 0;
  for (let i = 0; i < 60; i++) {   // croissance normale : l'envoi contient TOUTE la base (+ neuves) : ancien et nouveau doivent coïncider (comme ensemble)
    const base = seances(1, 30 + Math.floor(rnd() * 80)), envoi = base.map((s) => (rnd() < 0.1 ? modifie(s) : s)).concat(seances(1, Math.floor(rnd() * 4), 'n'));
    const m2 = mailDe('g'); compteAvec(N, m2, base); compteAvec(A, m2, base); envoyer(N, m2, envoi); envoyer(A, m2, envoi);
    if (J(lire(N, m2).map(canon).sort()) !== J(lire(A, m2).map(canon).sort())) bad++;
  }
  t('F2A-G04 · 60 envois en croissance normale (l\'envoi contient toute la base, des séances corrigées, des neuves) : MÊME résultat qu\'avant (comme ensemble) — le comportement ordinaire n\'a pas bougé', bad === 0, bad);
  const traces = N.journal.filter((l) => /FT sessions|GARDE-FOU sessions/.test(l)).length;
  t('F2A-G05 · aucune trace « envoi plus court » sur ces envois ordinaires (la télémétrie ne parle que d\'un appareil amputé)', traces === 0 && !N.props.HIST_SHRINK, traces);
  const X = serveurQ(), m3 = mailDe('g06'); compteAvec(X, m3, seances(1, 83)); envoyer(X, m3, seances(1, 83).slice(-30));
  const hs = JSON.parse(X.props.HIST_SHRINK || '[]');
  t('F2A-G06 · le SIGNAL est conservé : un appareil amputé (30 envoyées sur 83) laisse la même trace datée qu\'avant { d, e, recues:30, enBase:83 } pour la carte « Santé du système » (la carte dit encore « refusée » : texte de app.js, hors périmètre)',
    hs.length === 1 && hs[0].recues === 30 && hs[0].enBase === 83 && typeof hs[0].d === 'string' && Object.keys(hs[0]).sort().join() === 'd,e,enBase,recues' && X.journal.some((l) => /envoi plus court que la base : 30 reçues contre 83 en base — aucune séance retirée/.test(l)), X.props.HIST_SHRINK);
}

/* ═══════════════════════════════ H — le RETOUR ARRIÈRE : l'ancien serveur réintroduit la perte (démontré) ═══════════════════════════════ */
function sectionH(t) {
  console.log('\n── H · « remettre la version précédente » n\'est PAS un retour arrière sans perte : l\'ancien serveur perd des séances (mesuré sur les mêmes cas) ──');
  const reco = ANCIEN_BRUT ? reconstruireAncien(CODE_NEUF) : null; const git = ancienDeGit();
  t('F2A-H00 · le serveur d\'AVANT se reconstruit depuis le Code.js courant (repères du bloc « sessions » et des fonctions F2-A′ présents)', ANCIEN !== null);
  if (!ANCIEN) return;
  if (git === null) info('H00b non vérifiable ici : `git show ' + SHA_ANCIEN.slice(0, 8) + ':Code.js` indisponible (pas de dépôt, ou objet absent) — la reconstruction n\'est PAS comparée au vrai ancien fichier');
  else t('F2A-H00b · la reconstruction est IDENTIQUE octet pour octet au vrai Code.js de master fd8bf703 (ft-v1266)', reco === git, { reconstruit: reco && reco.length, git: git.length });
  const A = serveurQ({ code: ANCIEN }), N = serveurQ();
  const rouges = CAS.filter((c) => c.id !== 'C06a' && c.id !== 'C06b' && c.id !== 'C07' && c.id !== 'C09').map((c) => {
    const base = c.base(), envoi = c.envoi(), ea = essai(A, base, envoi, 'h' + c.id), en = essai(N, base, envoi, 'h' + c.id);
    return { id: c.id, ancien: verifier(base, envoi, ea.apres).filter((x) => x !== 'REF'), nouveau: verifier(base, envoi, en.apres), perduesAncien: nbPerdues(base, ea.apres), neuvesPerduesAncien: envoi ? (envoi.filter(valide).filter((s) => !ea.apres.some((a) => valide(a) && ident(a) === ident(s))).length) : 0 };
  });
  const parId = (id) => rouges.find((r) => r.id === id);
  t('F2A-H01 · l\'ANCIEN serveur efface des séances sur C02a (20), C02b (33), C04 (29), C10 (3) ; le nouveau : 0', [['C02a', 20], ['C02b', 33], ['C04', 29], ['C10', 3]].every(([id, n]) => parId(id).perduesAncien === n && parId(id).nouveau.length === 0), rouges.map((r) => [r.id, r.perduesAncien]));
  t('F2A-H02 · l\'ANCIEN serveur PERD la séance neuve (C05 : refus total de l\'envoi) ; le nouveau l\'ajoute', parId('C05').neuvesPerduesAncien === 1 && parId('C05').ancien.indexOf('I2') >= 0 && parId('C05').nouveau.length === 0, parId('C05'));
  t('F2A-H03 · sur 13 cas P0, l\'ancien serveur viole au moins un invariant dans ' + rouges.filter((r) => r.ancien.length).length + ' ; le nouveau dans ' + rouges.filter((r) => r.nouveau.length).length + ' (attendu 0)', rouges.filter((r) => r.nouveau.length).length === 0 && rouges.filter((r) => r.ancien.length).length >= 4, rouges.filter((r) => r.ancien.length).map((r) => r.id));
  /* La séquence réelle d'un retour arrière : MÊMES propriétés, le nouveau serveur d'abord, l'ancien ensuite (le dépôt de code change, pas les données). */
  const stock = stockPlafonne(), N2 = serveurQ({ sp: stock.sp }), A2 = serveurQ({ sp: stock.sp, code: ANCIEN }), mail = mailDe('h04'), base = seances(1, 83);
  compteAvec(N2, mail, []); envoyer(N2, mail, base);
  const avantRetour = lire(N2, mail).length; envoyer(A2, mail, base.slice(-50)); const apresRetour = lire(A2, mail).length;
  t('F2A-H04 · RETOUR ARRIÈRE joué sur les mêmes propriétés : 83 séances avec le nouveau serveur ; on remet l\'ancien ; un appareil à 50 séances se synchronise → ' + apresRetour + ' (33 effacées). Le retour arrière réintroduit la perte.', avantRetour === 83 && apresRetour === 50, { avantRetour, apresRetour });
  envoyer(N2, mail, base.slice(-50));
  t('F2A-H05 · … et ce que le retour arrière a effacé ne revient pas tout seul : le nouveau serveur, remis, ne retrouve pas les 33 (il garde ce qu\'il a, il n\'invente pas) — la sauvegarde nocturne ou « Restaurer » depuis un appareil complet les rend', lire(N2, mail).length === 50);
}

/* ═══════════════════════════════ F — la VRAIE concurrence : de vrais processus, un vrai verrou ═══════════════════════════════ */
function lancerPool(dir, n, env) {
  const att = new Map(); let seq = 0; const procs = [], prets = [];
  for (let k = 0; k < n; k++) {
    const c = fork(path.join(RACINE, 'tools', 'nut_serveur_proc.js'), [dir], { env: Object.assign({}, process.env, env || {}), stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    prets.push(new Promise((r) => { c.__pret = r; }));
    c.on('message', (m) => { if (m.pret) return c.__pret(); const f = att.get(m.id); if (f) { att.delete(m.id); f(m); } });
    procs.push(c);
  }
  const appel = (k, m) => new Promise((r) => { const id = ++seq; att.set(id, r); procs[k].send(Object.assign({ id }, m)); });
  const pool = {
    dir, n, prets: Promise.all(prets), appel,
    post: (k, corps, barriere) => appel(k, { op: 'post', corps: typeof corps === 'string' ? corps : J(corps), barriere }),
    init: (k, mail, o) => appel(k, Object.assign({ op: 'init', email: mail }, o || {})),
    lire: async (k, mail) => (await appel(k, { op: 'lire', email: mail })).compte,
    simultane: async (envois, barriere) => {
      fs.readdirSync(dir).filter((f) => /^lu_/.test(f)).forEach((f) => { try { fs.unlinkSync(path.join(dir, f)); } catch (e) { /* déjà parti */ } });
      return Promise.all(envois.map((e) => pool.post(e.k, e.corps, barriere ? envois.length : 0)));
    },
    tuer: () => procs.forEach((c) => { try { c.kill(); } catch (e) { /* déjà mort */ } }),
  };
  return pool;
}
const corps = (mail, sessions, champs) => Object.assign({ action: 'saveProfile', email: mail, sessions: copie(sessions) }, champs || {});
const lj = (r) => { try { return JSON.parse(r.t); } catch (e) { return {}; } };
async function sectionF(t) {
  console.log('\n── F · concurrence RÉELLE (processus séparés, propriétés partagées, verrou mkdir) : deux appareils écrivent ENSEMBLE à partir du même état périmé ──');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f2a_')), dirSans = fs.mkdtempSync(path.join(os.tmpdir(), 'f2asans_'));
  const pool = lancerPool(dir, 3); let poolSans = null;
  try {
    await pool.prets;
    const base = seances(1, 70);
    let mail = mailDe('f1'); await pool.init(0, mail, { extra: { sessions: base } });
    let rs = await pool.simultane([{ k: 0, corps: corps(mail, base.concat(seances(1, 3, 'a'))) }, { k: 1, corps: corps(mail, base.concat(seances(1, 3, 'b'))) }], true);
    let fin = (await pool.lire(0, mail)).sessions;
    t('F2A-F1 · C12 : deux appareils envoient ENSEMBLE (70 + 3 neuves « a » / 70 + 3 neuves « b ») à partir du MÊME état lu : 76 séances, aucune perdue, aucun doublon', rs.every((r) => lj(r).ok === true) && fin.length === 76 && new Set(idsDe(fin)).size === 76 && verifier(base, base.concat(seances(1, 3, 'a'), seances(1, 3, 'b')), fin).filter((x) => x !== 'REF').length === 0, { reponses: rs.map((r) => lj(r).status), n: fin.length });
    mail = mailDe('f2'); await pool.init(1, mail, { extra: { sessions: seances(1, 80) } });
    const amput = seances(1, 80).slice(-50).concat(seances(1, 1, 'a')), plein = seances(1, 80).concat(seances(1, 1, 'b'));
    rs = await pool.simultane([{ k: 0, corps: corps(mail, amput) }, { k: 2, corps: corps(mail, plein) }], true); fin = (await pool.lire(1, mail)).sessions;
    t('F2A-F2 · un appareil AMPUTÉ (50 sur 80 + 1 neuve) et un appareil complet (80 + 1 neuve) en même temps : 82 séances, aucune perdue', rs.every((r) => lj(r).ok === true) && fin.length === 82 && new Set(idsDe(fin)).size === 82, fin.length);
    /* F3 — 4 tours de trois appareils simultanés, chacun envoie un sous-ensemble amputé de ce que le serveur avait + 1 à 2 séances neuves. Tout ce qui a été envoyé doit être là à la fin. */
    mail = mailDe('f3'); let connu = seances(1, 60); await pool.init(0, mail, { extra: { sessions: connu } });
    const rnd = graine(424242); let attendus = new Set(idsDe(connu)); let ok3 = true, det3 = [];
    for (let tour = 0; tour < 4; tour++) {
      const envois = [0, 1, 2].map((k) => { const sub = connu.filter(() => rnd() < 0.55).concat(seances(1, 1 + Math.floor(rnd() * 2), 't' + tour + 'k' + k)); sub.forEach((s) => attendus.add(s.id)); return { k, corps: corps(mail, sub), sub }; });
      const r = await pool.simultane(envois.map((e) => ({ k: e.k, corps: e.corps })), true);
      envois.forEach((e) => e.sub.forEach((s) => { if (!connu.some((c) => c.id === s.id)) connu.push(s); }));
      const cloud = (await pool.lire(0, mail)).sessions; const ids = idsDe(cloud);
      if (!r.every((x) => lj(x).ok === true) || ids.length !== attendus.size || new Set(ids).size !== ids.length || Array.from(attendus).some((id) => ids.indexOf(id) < 0)) { ok3 = false; det3.push({ tour, ids: ids.length, attendus: attendus.size }); }
    }
    t('F2A-F3 · 4 tours × 3 appareils simultanés (envois amputés à ~55 % + neuves) : à chaque tour, le serveur contient EXACTEMENT l\'union de tout ce qui a été envoyé — rien de perdu, rien de dupliqué', ok3, det3);
    mail = mailDe('f4'); await pool.init(2, mail, { extra: { sessions: seances(1, 60) } });
    const P = seances(1, 60).slice(-50).concat(seances(1, 2, 'n'));
    await pool.simultane([0, 1, 2].map((k) => ({ k, corps: corps(mail, P) })), true); await pool.simultane([0, 1, 2].map((k) => ({ k, corps: corps(mail, P) })), true);
    fin = (await pool.lire(0, mail)).sessions;
    t('F2A-F4 · le MÊME envoi lancé par 3 processus à la fois, deux fois : 62 séances exactement (60 + 2), aucun doublon — les rejeux concurrents sont inoffensifs', fin.length === 62 && new Set(idsDe(fin)).size === 62, fin.length);
    /* L'AUTO-CONTRÔLE DU BANC : sans verrou, la mise à jour perdue DOIT apparaître — sinon F1 n'aurait rien prouvé. */
    poolSans = lancerPool(dirSans, 2, { NUT_SANS_VERROU: '1' }); await poolSans.prets;
    mail = mailDe('f5'); await poolSans.init(0, mail, { extra: { sessions: base } });
    await poolSans.simultane([{ k: 0, corps: corps(mail, base.concat(seances(1, 3, 'a'))) }, { k: 1, corps: corps(mail, base.concat(seances(1, 3, 'b'))) }], true);
    const finSans = (await poolSans.lire(0, mail)).sessions;
    t('F2A-F5 · AUTO-CONTRÔLE : SANS verrou (processus identiques, verrou neutralisé), la même concurrence PERD des séances (' + finSans.length + ' sur 76 attendues) — le banc sait voir la perte, F1 est donc une vraie preuve du verrou', finSans.length < 76, finSans.length);
  } finally {
    pool.tuer(); if (poolSans) poolSans.tuer();
    [dir, dirSans].forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* tant pis */ } });
  }
}

/* ═══════════════════════════════ U — IDENTITÉ DES SÉANCES SANS `id` : leur CONTENU seul (17/11/2026 : U-29 RETIRÉ après la contre-expertise ciblée) ═══════════════════════════════
   ⛔ HISTORIQUE DE L'ORACLE (R30 — une décision retirée s'écrit) : le 16/11, F2-A′ identifiait une séance sans `id` par son `ts` (U-29), puis par `ts` + jour + noms d'exercices. La contre-expertise du 17/11 a démontré que ce
   rapprochement n'est PAS une preuve d'identité : deux séances DISTINCTES de même `ts`, même jour, mêmes exercices mais séries différentes étaient fusionnées (la 2ᵉ écrasait la 1ʳᵉ). Décision de la mission du 17/11 :
   « préférer un doublon à une perte ». Les témoins U01, U06, U08, U14 (qui attendaient UNE séance après correction) sont donc RÉÉCRITS en leur contraire — justification d'oracle écrite ici, pas pour obtenir un vert : ils
   affirment maintenant que la version corrigée d'une séance sans `id` s'AJOUTE, sans rien perdre. Les témoins U03-U05, U09-U13, U15-U21 (collisions, ambiguïtés) tiennent tels quels. */
function sectionU(t) {
  console.log('\n── U · séances sans `id` fiable : identité = contenu seul ; `ts` + jour + exercices n\'est PAS une preuve ──');
  const X = serveurQ();
  const versions = (s, n) => Array.from({ length: n }, (_, k) => modifie(s, 'v' + (k + 1)));
  const T = tsSeul(1);
  let mail = mailDe('u01'); compteAvec(X, mail, [T]);
  versions(T, 20).forEach((v) => envoyer(X, mail, [v]));
  let ap = lire(X, mail);
  t('F2A-U01 · (RÉÉCRIT, oracle du 17/11) une séance SANS id mais AVEC `ts`, corrigée 20 fois : 21 versions au serveur, AUCUNE perdue — un doublon plutôt qu\'une perte (U-29 retiré)', ap.length === 21 && nbPerdues([T].concat(versions(T, 20)), ap) === 0, ap.length);
  const S0 = sansId(1);
  mail = mailDe('u02'); compteAvec(X, mail, [S0]);
  versions(S0, 20).forEach((v) => envoyer(X, mail, [v]));
  ap = lire(X, mail);
  t('F2A-U02 · une séance sans id NI `ts` corrigée 20 fois laisse 21 versions (même règle : aucune heuristique de date ou d\'exercices)', ap.length === 21, ap.length);
  const A = tsSeul(2), B = Object.assign(copie(A), { ts: A.ts + 1 });
  let e = essai(X, [A], [B], 'u03');
  t('F2A-U03 · deux séances sans id, MÊME contenu (même jour, mêmes exercices), `ts` DIFFÉRENTS : deux séances, jamais fusionnées', e.apres.length === 2 && nbPerdues([A], e.apres) === 0, e.apres.length);
  e = essai(X, [tsSeul(3)], [seance(3, 't', { id: tsSeul(3).ts })], 'u04');
  t('F2A-U04 · un `id` présent n\'est JAMAIS confondu avec un `ts` : la séance sans id (ts = T) et celle d\'id T sont 2 séances', e.apres.length === 2, e.apres.length);
  e = essai(X, [seance(4, 'x', { id: { a: 1 } })], [seance(4, 'x', { id: { b: 2 } })], 'u05');
  t('F2A-U05 · un `id` PRÉSENT mais invalide (objet) n\'est pas une identité : deux séances de même `ts` et d\'identifiants objets différents restent 2', e.apres.length === 2, e.apres.length);
  const base = seances(1, 30).concat([tsSeul(1), tsSeul(2), tsSeul(3)]);
  e = essai(X, base, [modifie(tsSeul(2), 'corrigée')].concat(seances(1, 30).slice(-5)), 'u06');
  t('F2A-U06 · (RÉÉCRIT) dans un compte de 33 séances (3 sans id mais avec `ts`), la version corrigée de l\'une est AJOUTÉE : 34 séances, ordre de la base intact, la séance d\'origine toujours là', e.apres.length === 34 && J(e.apres.slice(0, 33).map(ident)) === J(base.map(ident)) && e.apres[33].note === 'corrigée', e.apres.length);
  e = essai(X, [tsSeul(5)], [modifie(tsSeul(5), 'a')], 'u07');
  t('F2A-U07 · … et rejouer le même envoi ne change rien (idempotent)', e.rejeu === true);
  console.log('\n── U2 · deux appareils se renvoient la même ancienne séance corrigée chacun de son côté : aucune perte ──');
  mail = mailDe('u08'); compteAvec(X, mail, [tsSeul(6)]);
  for (let k = 0; k < 10; k++) { envoyer(X, mail, [modifie(tsSeul(6), 'tel' + k)]); envoyer(X, mail, [modifie(tsSeul(6), 'tab' + k)]); }
  ap = lire(X, mail);
  t('F2A-U08 · (RÉÉCRIT) deux appareils corrigent la même ancienne séance chacun 10 fois : 21 séances (l\'origine + 20 versions), aucune perdue, aucune copie identique', ap.length === 21 && new Set(ap.map((s) => canon(s, true))).size === 21 && nbPerdues([tsSeul(6)], ap) === 0, ap.length);

  console.log('\n── U3 · COLLISION : deux séances DISTINCTES sans `id` et de même `ts` ne sont JAMAIS fusionnées destructivement ──');
  const TS = 1760000000000, PA = { ts: TS, note: 'séance A' }, PB = { ts: TS, note: 'séance B' };       // ni `id`, ni jour, ni exercice
  e = essai(X, [PA], [PB], 'u09');
  t('F2A-U09 · la sonde de la contre-expertise du 16/11 : A en base, B dans l\'envoi (même `ts`, sans `id`) : DEUX séances, A intacte et à sa place', e.apres.length === 2 && J(e.apres[0]) === J(PA) && J(e.apres[1]) === J(PB) && e.rejeu, e.apres.length);
  e = essai(X, [PB], [PA], 'u10');
  t('F2A-U10 · … et dans l\'AUTRE ordre (B puis A) : deux séances, les mêmes contenus', e.apres.length === 2 && J(contenus(e.apres)) === J(contenus([PA, PB])) && e.rejeu, e.apres.length);
  e = essai(X, [seances(1, 1)[0]], [PA, PB], 'u11');
  t('F2A-U11 · … et A et B dans le MÊME envoi : les deux sont enregistrées', e.apres.length === 3 && nbPerdues([PA, PB], e.apres) === 0, e.apres.length);
  const D1 = tsSeul(8, { note: 'séance du matin' }), D2 = Object.assign(copie(D1), { exs: [{ name: 'Squat', sets: [{ kg: 100, reps: 5, done: true, type: 'normal' }] }], note: 'séance du soir' });
  e = essai(X, [D1], [D2], 'u12');
  t('F2A-U12 · même `ts`, même jour mais exercices DIFFÉRENTS : deux séances, aucune écrasée', e.apres.length === 2 && nbPerdues([D1], e.apres) === 0 && J(contenus(e.apres)) === J(contenus([D1, D2])), e.apres.length);
  const D3 = Object.assign(copie(D1), { date: dateDe(9), note: 'un autre jour' });
  e = essai(X, [D1], [D3], 'u13');
  t('F2A-U13 · même `ts`, même exercices mais un AUTRE JOUR : deux séances', e.apres.length === 2 && J(contenus(e.apres)) === J(contenus([D1, D3])), e.apres.length);
  const E1 = modifie(D1, 'corrigée : séries refaites'); E1.exs = [{ name: D1.exs[0].name, sets: [{ kg: 80, reps: 10, done: true, type: 'normal' }] }];
  e = essai(X, [D1], [E1], 'u14');
  t('F2A-U14 · (RÉÉCRIT, oracle du 17/11) LE CAS DE LA CONTRE-EXPERTISE CIBLÉE : même `ts`, même jour, MÊMES exercices, séries différentes, sans `id` — ce n\'est PAS une preuve d\'identité : les DEUX séances survivent', e.apres.length === 2 && J(contenus(e.apres)) === J(contenus([D1, E1])) && e.rejeu, e.apres.length);
  e = essai(X, [E1], [D1], 'u14b');
  t('F2A-U14b · … dans l\'AUTRE ordre : les deux survivent, mêmes contenus', e.apres.length === 2 && J(contenus(e.apres)) === J(contenus([D1, E1])) && e.rejeu, e.apres.length);
  e = essai(X, [seances(1, 2)[0]], [D1, E1], 'u14c');
  t('F2A-U14c · … et dans le MÊME envoi : les deux sont enregistrées', e.apres.length === 3 && nbPerdues([D1, E1], e.apres) === 0, e.apres.length);
  e = essai(X, [D1, Object.assign(copie(D1), { note: 'jumelle' })], [E1], 'u15');
  t('F2A-U15 · deux séances de même `ts` + même jour + mêmes exercices déjà en base et une version corrigée de l\'une arrive : les TROIS sont gardées', e.apres.length === 3 && nbPerdues([D1], e.apres) === 0, e.apres.length);
  e = essai(X, [D1], [E1, Object.assign(copie(E1), { note: 'jumelle dans l\'envoi' })], 'u16');
  t('F2A-U16 · deux séances de même `ts` + même preuve dans l\'envoi : la séance de la base et les deux de l\'envoi sont gardées', e.apres.length === 3 && nbPerdues([D1], e.apres) === 0 && e.rejeu, e.apres.length);
  mail = mailDe('u17'); compteAvec(X, mail, [PA]);
  const apres17 = [];
  [[PB], [PB, PA], [PA], [PB]].forEach((env) => { envoyer(X, mail, env); apres17.push(J(contenus(lire(X, mail)))); });
  t('F2A-U17 · rejeux et envois croisés (B ; B+A ; A ; B) : le contenu final est exactement {A, B}, sans copie, et ne change plus (idempotence)', apres17.every((x) => x === J(contenus([PA, PB]))) && lire(X, mail).length === 2, lire(X, mail).length);
  e = essai(X, [sansId(20)], [sansId(21)], 'u18');
  t('F2A-U18 · sans `id` NI `ts` : deux séances différentes restent deux', e.apres.length === 2, e.apres.length);
  const ancienClient = (s) => { const c = copie(s); delete c.ts; return c; };
  e = essai(X, [D1], [ancienClient(modifie(D1, 'envoyée par un ancien appareil'))], 'u19');
  t('F2A-U19 · un appareil ANCIEN (sans `ts`) envoie une version corrigée : la base est conservée, la version est ajoutée', e.apres.length === 2 && nbPerdues([D1], e.apres) === 0, e.apres.length);
  const N1 = tsSeul(10, { note: 'sans jour 1' }), N2 = Object.assign(copie(N1), { note: 'sans jour 2', volume: 777 }); delete N1.date; delete N2.date;
  e = essai(X, [N1], [N2], 'u20');
  t('F2A-U20 · même `ts` et mêmes exercices mais AUCUN JOUR : deux séances, aucune écrasée', e.apres.length === 2 && nbPerdues([N1], e.apres) === 0 && e.rejeu, e.apres.length);
  const O1 = tsSeul(11), O2 = Object.assign(copie(O1), { exs: [{ name: 'Squat', sets: [{ kg: 90, reps: 5, done: true, type: 'normal' }] }, { name: 'Développé couché', sets: [{ kg: 60, reps: 8, done: true, type: 'normal' }] }], note: 'ordre inversé' });
  const O0 = Object.assign(copie(O1), { exs: [O2.exs[1], O2.exs[0]] });
  e = essai(X, [O0], [O2], 'u21');
  t('F2A-U21 · même `ts`, même jour, mêmes exercices dans un AUTRE ORDRE : deux séances', e.apres.length === 2 && J(contenus(e.apres)) === J(contenus([O0, O2])), e.apres.length);
  console.log('\n── U4 · copies strictement identiques : multiplicités légitimes et idempotence ──');
  const K1 = tsSeul(12, { note: 'copie' });
  e = essai(X, [K1, copie(K1)], [copie(K1), copie(K1)], 'u22');
  t('F2A-U22 · deux copies STRICTEMENT identiques déjà en base, le même envoi de deux copies : toujours DEUX (une copie reconnue n\'est pas ajoutée, la multiplicité légitime est conservée)', e.apres.length === 2 && e.rejeu, e.apres.length);
  e = essai(X, [K1], [copie(K1), copie(K1), copie(K1)], 'u23');
  t('F2A-U23 · une copie en base, trois copies identiques dans l\'envoi : TROIS au total (deux de plus, jamais d\'écrasement), et rejouer ne change plus rien', e.apres.length === 3 && e.rejeu, e.apres.length);
  e = essai(X, [K1], [Object.assign(copie(K1), { synced: !K1.synced })], 'u24');
  t('F2A-U24 · seul `synced` diffère (drapeau de synchro, pas du contenu) : c\'est la MÊME séance, une seule', e.apres.length === 1, e.apres.length);
}

/* ═══════════════════════════════ S — sauvegarde : elle dit ce qu'elle n'a pas pu écrire ; restauration LOCALE ISOLÉE (comptes inventés, Drive en mémoire) ═══════════════════════════════ */
function sectionS(t) {
  console.log('\n── S · la sauvegarde nocturne et sa restauration, sur le vrai Code.js (comptes inventés, rien de réel) ──');
  const X = serveurQ();
  const sante = { bloodTests: [{ date: '2026-09-01', valeurs: { fer: 14 } }], healthProfile: { allergies: ['fictive'] } };
  const comptes = [
    ['sa-complet', seances(1, 60), Object.assign({ goal: 'force' }, sante)],
    ['sb-tsseul', [tsSeul(1), tsSeul(2)].concat(seances(1, 3)), { goal: 'masse' }],
    ['sc-sansid', [sansId(1), sansId(2)], {}],
    ['sd-vide', [], {}],
  ].map(([tag, sess, extraProfil]) => ({ mail: mailDe(tag), sess, extraProfil }));
  comptes.forEach((c) => X.ctx.saveUserData_(c.mail, { email: c.mail, profile: Object.assign({ name: 'N' }, c.extraProfil), prs: { 'Squat': { rm1: 100 } }, sessions: copie(c.sess) }));
  const corrompu = mailDe('se-corrompu'); X.props['u_' + corrompu] = 'GZ:!!pas-du-base64!!';
  X.ctx.backupAllUserData_();
  const f = X.fichiers[X.fichiers.length - 1], sauv = JSON.parse(f.content);
  t('F2A-S01 · la sauvegarde porte `user_count_attendu` (5 clés u_) ET `erreurs` : 4 comptes écrits sur 5, le compte illisible est NOMMÉ avec sa raison (avant : sauté en silence, `user_count` = 4 présenté comme tous)',
    sauv.user_count === 4 && sauv.user_count_attendu === 5 && Array.isArray(sauv.erreurs) && sauv.erreurs.length === 1 && sauv.erreurs[0].cle === 'u_' + corrompu && String(sauv.erreurs[0].raison).length > 0, { user_count: sauv.user_count, attendu: sauv.user_count_attendu, erreurs: sauv.erreurs });
  t('F2A-S02 · … et chaque compte lisible est dans le fichier avec ses séances intactes (60, 5, 2, 0) et sa santé rangée à part', sauv.users.length === 4 && J(sauv.users.map((u) => u.data.sessions.length)) === J([60, 5, 2, 0]) && !!sauv.users[0].sante && J(sauv.users[0].sante.bloodTests) === J(sante.bloodTests), J(sauv.users.map((u) => u.data.sessions.length)));
  t('F2A-S03 · … et le journal du serveur le dit (⚠️ 1 ERREUR : 4 sauvegardés sur 5 attendus)', X.journal.some((l) => /4 users ⚠️ 1 ERREUR\(S\) : 4 sauvegardés sur 5 attendus/.test(l)), X.journal.slice(-3).join(' | ').slice(0, 200));
  /* ── restauration dans un serveur NEUF, tout est perdu côté ligne : on rejoue chaque compte depuis le fichier ── */
  const Y = serveurQ(); Y.props.ADMIN_TOKEN = 'adm-fictif-' + 'x'.repeat(12);
  // (16/11, 2ᵉ passe) la garde de complétude exige désormais de DIRE qu'un compte n'a pas de santé : `sansSante: true` pour les comptes dont le fichier n'a pas de section `sante` — la forme de l'appel change, ce que le témoin vérifie (retour identique à l'original) non.
  const restaurer = (S, u, avecSante) => S.post(Object.assign({ action: 'adminRestore', adminToken: Y.props.ADMIN_TOKEN, email: u.email, data: Object.assign({}, u.data, { profile: Object.assign({}, u.data.profile, avecSante ? (u.sante || {}) : {}) }) }, (avecSante && u.sante) ? {} : { sansSante: true }));
  const sans = (c) => { const x = copie(c); delete x.updatedAt; return x; };
  const rest = sauv.users.map((u) => ({ u, r: restaurer(Y, u, true) }));
  t('F2A-S04 · restauration LOCALE ISOLÉE (serveur neuf, données et santé fusionnées comme le fichier les range) : les 4 comptes reviennent, séances, records, profil ET santé identiques à l\'original (hors `updatedAt`)',
    rest.every(({ u, r }) => r.j.status === 'ok') && comptes.every((c) => J(sans(Y.lireCompte(c.mail))) === J(sans(X.lireCompte(c.mail)))), rest.map(({ r }) => r.j.status));
  const ADM = Y.props.ADMIN_TOKEN, u0 = sauv.users[0];
  const brut = (S) => J(Object.keys(S.props).filter((k) => /^(u_|h_)/.test(k)).sort());       // les clés de compte écrites sur ce serveur
  const Z = serveurQ(); Z.props.ADMIN_TOKEN = ADM;
  const rz = Z.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data });
  t('F2A-S05 · ⛔ LE PIÈGE EST FERMÉ : restaurer `data` SEULE (la santé est dans la section `sante` du fichier) sur un compte sans santé est REFUSÉ — `sante_non_precisee`, RIEN n\'est écrit (avant : réponse « ok », compte revenu sans sa santé)',
    rz.j.status === 'error' && rz.j.error === 'sante_non_precisee' && brut(Z) === '[]' && !Z.lireCompte(u0.email), J(rz.j).slice(0, 160));
  const Z2 = serveurQ(); Z2.props.ADMIN_TOKEN = ADM;
  const rz2 = Z2.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sansSante: true });
  const naif = Z2.lireCompte(u0.email) || {};
  t('F2A-S05b · … et SEULE la déclaration explicite `sansSante: true` rétablit l\'ancien comportement : le compte revient sans santé, parce que l\'appelant l\'a dit', rz2.j.status === 'ok' && naif.profile && naif.profile.bloodTests === undefined && naif.sessions.length === 60, J(Object.keys(naif.profile || {})));
  /* ── NOUVEAU : la section `sante` du fichier, envoyée à part, est fusionnée par le serveur lui-même ── */
  const W = serveurQ(); W.props.ADMIN_TOKEN = ADM;
  const rw = sauv.users.map((u) => W.post(Object.assign({ action: 'adminRestore', adminToken: ADM, email: u.email, data: u.data }, u.sante ? { sante: u.sante } : { sansSante: true })));
  t('F2A-S07 · restauration LOCALE ISOLÉE par la voie ENTIÈRE du fichier (`data` + `sante` envoyées telles que le fichier les range, sans fusion manuelle) : les 4 comptes reviennent identiques à l\'original, santé comprise',
    rw.every((r) => r.j.status === 'ok') && comptes.every((c) => J(sans(W.lireCompte(c.mail))) === J(sans(X.lireCompte(c.mail)))), rw.map((r) => r.j.status));
  const V = serveurQ(); V.props.ADMIN_TOKEN = ADM;
  const rv1 = V.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: { bloodTests: sante.bloodTests, premium: true, name: 'intrus', hiddenFoods: [{ k: 'x', t: 1 }] } });
  const cv = V.lireCompte(u0.email) || {};
  t('F2A-S08 · `sante` ne laisse passer QUE les champs de santé connus : un champ étranger (`premium`, `name`, `hiddenFoods`) glissé dans `sante` n\'atteint pas le profil', rv1.j.status === 'ok' && cv.profile.premium === undefined && cv.profile.name === 'N' && J(cv.profile.bloodTests) === J(sante.bloodTests), J(Object.keys(cv.profile || {})));
  const V2 = serveurQ(); V2.props.ADMIN_TOKEN = ADM;
  const rvi = ['x', [1], null, 7].map((s) => V2.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: s }));
  t('F2A-S08b · une `sante` qui n\'est pas un objet (texte, liste, null, nombre) est refusée, rien n\'est écrit', rvi.every((r) => r.j.status === 'error' && /sante invalide/.test(r.j.error)) && brut(V2) === '[]', rvi.map((r) => r.j.error));      // 17/11 : l'erreur doit être CELLE du type (« sante invalide »), pas un refus de complétude qui masquerait l'absence du contrôle de type
  /* ── un compte VIVANT qui porte déjà sa santé garde le comportement d'avant ── */
  const apres09 = J(sans(W.lireCompte(u0.email)));
  const r09 = W.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data });
  t('F2A-S09 · (RÉÉCRIT, oracle du 17/11) un compte VIVANT qui porte déjà sa santé : restaurer `data` SEULE est REFUSÉ comme les autres (`sante_non_precisee`) — l\'absence de déclaration n\'est jamais acceptée ; rien n\'est écrit, sa santé est intacte', r09.j.status === 'error' && r09.j.error === 'sante_non_precisee' && r09.j.compte_porte_une_sante === true && J(sans(W.lireCompte(u0.email))) === apres09, J(r09.j).slice(0, 120));
  const nouvelle = { bloodTests: [{ date: '2026-10-01', valeurs: { fer: 11 } }], healthProfile: { allergies: ['autre'] } };
  /* ORACLE RÉÉCRIT le 18/11 (P4, arbitrage de Michel : « ne jamais supprimer silencieusement une donnée existante ») : remplacer la santé d'un compte vivant reste possible, À CONDITION que l'appelant NOMME ce qui est remplacé. La liste est calculée ICI, par une autre voie que le serveur. */
  const perdue10 = Object.keys(sante).filter((c) => J(nouvelle[c]) !== J(sante[c])).sort();
  const r10a = W.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: nouvelle });
  W.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: nouvelle, santePerdueConfirmee: perdue10 });
  t('F2A-S10 · (RÉÉCRIT, P4 du 18/11) … une `sante` fournie REMPLACE celle du compte vivant, À CONDITION de nommer ce qui est remplacé : sans la liste, refus `sante_supprimee_non_confirmee` (les champs nommés) ; avec elle, retour à l\'état de la sauvegarde', r10a.j.error === 'sante_supprimee_non_confirmee' && J((r10a.j.champs || []).slice().sort()) === J(perdue10) && J((W.lireCompte(u0.email).profile || {}).bloodTests) === J(nouvelle.bloodTests), J((W.lireCompte(u0.email).profile || {}).bloodTests));
  /* ── échec partiel explicite ── */
  const panne = { on: false };
  const F = serveurQ({ panne: (k) => panne.on && k.indexOf('u_') === 0 }); F.props.ADMIN_TOKEN = ADM;
  const avantH = F.props['h_' + u0.email];
  panne.on = true;
  const rf = F.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante });
  panne.on = false;
  t('F2A-S11 · ÉCHEC PARTIEL EXPLICITE : l\'écriture de `u_` échoue APRÈS celle de la santé (`h_`) : réponse `restauration_echouee`, la santé est RÉTABLIE à son état d\'avant (absente), aucun compte à moitié restauré en silence',
    rf.j.status === 'error' && rf.j.error === 'restauration_echouee' && rf.j.sante_retablie === true && F.props['h_' + u0.email] === avantH && !F.props['u_' + u0.email], J(rf.j).slice(0, 180));
  const G = serveurQ({ panne: (k) => panne.on && k.indexOf('u_') === 0 }); G.props.ADMIN_TOKEN = ADM;
  G.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante });
  const h1 = G.props['h_' + u0.email]; panne.on = true;
  const rg = G.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: nouvelle, santePerdueConfirmee: Object.keys(sante).filter((c) => J(nouvelle[c]) !== J(sante[c])) });   // (18/11, P4 : la perte est confirmée, c'est l'ÉCHEC d'écriture que ce témoin éprouve)
  panne.on = false;
  t('F2A-S12 · … et si le compte avait DÉJÀ une santé, l\'échec la remet telle qu\'elle était (octet pour octet), pas la nouvelle', rg.j.error === 'restauration_echouee' && G.props['h_' + u0.email] === h1 && J((G.lireCompte(u0.email).profile || {}).bloodTests) === J(sante.bloodTests), rg.j.error);
  const H = serveurQ(); H.props.ADMIN_TOKEN = ADM; let n = 0; const orig = H.ctx.loadUserData_;
  H.ctx.loadUserData_ = (e) => { const d = orig(e); n++; if (n >= 2 && d) { d.sessions = (d.sessions || []).slice(0, 10); } return d; };      // la RELECTURE ne retrouve pas tout ce qui a été écrit
  const rh = H.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante });
  H.ctx.loadUserData_ = orig;
  t('F2A-S13 · RELECTURE INCOMPLÈTE : si le serveur ne retrouve pas ce qu\'il vient d\'écrire (séances), la réponse est `partial` avec la liste des manquants — jamais « ok »', rh.j.status === 'partial' && rh.j.error === 'restauration_incomplete' && rh.j.manquants.indexOf('sessions') >= 0, J(rh.j).slice(0, 180));
  /* ── 17/11 (contre-expertise ciblée) : `sante: {}` ne prouve rien ; `sansSante` doit être COHÉRENT ; la relecture compare le CONTENU ── */
  const Q = serveurQ(); Q.props.ADMIN_TOKEN = ADM;
  const rq = Q.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: {} });
  t('F2A-S14 · ⛔ `sante: {}` (section vide) NE PROUVE PAS une sauvegarde complète : refusée (`sante_vide_ambigue`), RIEN n\'est écrit (avant le 17/11 : acceptée, compte restauré sans santé, réponse « ok »)', rq.j.status === 'error' && rq.j.error === 'sante_vide_ambigue' && brut(Q) === '[]', J(rq.j).slice(0, 120));
  const rq2 = Q.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: {}, sansSante: true });
  t('F2A-S14b · … `sante: {}` AVEC la déclaration explicite `sansSante: true` : acceptée (la sauvegarde n\'a vraiment pas de santé, et l\'appelant le dit)', rq2.j.status === 'ok' && (Q.lireCompte(u0.email).profile || {}).bloodTests === undefined, J(rq2.j).slice(0, 100));
  const R = serveurQ(); R.props.ADMIN_TOKEN = ADM;
  const rr1 = R.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante, sansSante: true });
  const rr2 = R.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: Object.assign({}, u0.data, { profile: Object.assign({}, u0.data.profile, sante) }), sansSante: true });
  t('F2A-S15 · `sansSante: true` n\'est qu\'une déclaration COHÉRENTE : combinée à une santé présente (dans `sante`, ou dans `data.profile`) elle est refusée (`sans_sante_incoherent`), rien n\'est écrit — jamais d\'effacement silencieux', rr1.j.error === 'sans_sante_incoherent' && rr2.j.error === 'sans_sante_incoherent' && brut(R) === '[]', [rr1.j.error, rr2.j.error]);
  const rr3 = W.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sansSante: true });
  t('F2A-S15b · compte VIVANT qui porte sa santé + `sansSante: true` cohérent avec une sauvegarde sans santé : acceptée, sa santé N\'EST PAS effacée (aucun effacement de santé par défaut)', rr3.j.status === 'ok' && J((W.lireCompte(u0.email).profile || {}).bloodTests) === J(nouvelle.bloodTests), J(rr3.j).slice(0, 100));
  /* relecture de CONTENU : même cardinalité, contenu différent. L'appel 2 de `loadUserData_` est la relecture (le 1ᵉʳ lit le compte courant). */
  const corrompre = (nom, f, attendu) => {
    const S = serveurQ(); S.props.ADMIN_TOKEN = ADM; let n = 0; const o = S.ctx.loadUserData_;
    S.ctx.loadUserData_ = (e) => { const d = o(e); n++; if (n >= 2 && d) f(d); return d; };
    const r = S.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante });
    S.ctx.loadUserData_ = o;
    t('F2A-S16' + nom[0] + ' · RELECTURE DE CONTENU — ' + nom[1] + ' : même nombre d\'éléments, contenu différent → `partial` avec le NOM du champ en écart (jamais « ok »)', r.j.status === 'partial' && r.j.manquants.indexOf(attendu) >= 0, J(r.j).slice(0, 160));
  };
  corrompre(['a', 'une série d\'une séance change (60 séances, toujours 60)'], (d) => { d.sessions[0].exs[0].sets[0].kg += 7; }, 'sessions');
  corrompre(['b', 'un record change (même nombre de records)'], (d) => { d.prs.Squat = { rm1: 999 }; }, 'prs');
  corrompre(['c', 'un champ du profil change (le prénom)'], (d) => { d.profile.name = 'AUTRE'; }, 'profile.name');
  corrompre(['d', 'un champ de SANTÉ change (même nombre de bilans)'], (d) => { d.profile.bloodTests[0].valeurs.fer = 1; }, 'profile.bloodTests');
  const Hh = serveurQ(); Hh.props.ADMIN_TOKEN = ADM;
  const rh2 = Hh.post({ action: 'adminRestore', adminToken: ADM, email: u0.email, data: u0.data, sante: sante });
  t('F2A-S16e · CONTRÔLE POSITIF : sans corruption, la même restauration est « ok » (la comparaison de contenu ne fabrique pas de faux `partial`)', rh2.j.status === 'ok', J(rh2.j).slice(0, 100));
  /* ── F2-A′ après restauration : un appareil resté amputé ne retire rien ── */
  const mail = comptes[0].mail; const apres0 = Y.lireCompte(mail).sessions.length;
  Y.post({ action: 'saveProfile', email: mail, sessions: copie(comptes[0].sess.slice(-50)) });
  t('F2A-S06 · après restauration, un appareil amputé (50 sur 60) qui synchronise ne retire AUCUNE séance (60 avant, 60 après)', apres0 === 60 && Y.lireCompte(mail).sessions.length === 60, [apres0, Y.lireCompte(mail).sessions.length]);
}

/* ═══════════════════════════════ M — deux appareils alternés, long : aucune perte, aucune copie (non-régression des synchronisations entre plusieurs appareils) ═══════════════════════════════ */
function sectionM(t) {
  console.log('\n── M · 3 appareils, 60 tours, séances neuves, anciennes séances (avec et sans `ts`) corrigées : l\'union exacte, jamais de copie ──');
  const X = serveurQ(), rnd = graine(20261116), mail = mailDe('m01');
  const anciennes = [tsSeul(1), tsSeul(2), tsSeul(3)];
  compteAvec(X, mail, seances(1, 40).concat(anciennes));
  const appareils = [0, 1, 2].map(() => ({ vu: seances(1, 40).concat(anciennes) }));
  /* 17/11 : ORACLE EN MULTI-ENSEMBLE (sans `id`, l'identité est le contenu ; N copies identiques légitimes restent N — deux séances corrigées le même tour peuvent avoir le même contenu) : la multiplicité attendue d'un contenu
     est le PLUS GRAND nombre de ses copies dans un même envoi (ou dans la base de départ) — c'est le contrat de la section Z09, pas une assouplissement. */
  const attendus = new Map(), multDe = (l) => { const m = new Map(); l.forEach((s) => m.set(ident(s), (m.get(ident(s)) || 0) + 1)); return m; };
  const noter = (l) => multDe(l).forEach((n, k) => { if (n > (attendus.get(k) || 0)) attendus.set(k, n); });
  noter(seances(1, 40).concat(anciennes));
  let compteurNeuf = 0, ok = true, det = null;
  for (let tour = 0; tour < 60 && ok; tour++) {
    const a = appareils[tour % 3];
    const sous = a.vu.filter(() => rnd() < 0.55).map((s) => (rnd() < 0.2 && !idOk(s.id) && tsOk(s.ts) ? modifie(s, 'a' + tour) : s));
    const neuves = seances(1, Math.floor(rnd() * 3), 'n' + (++compteurNeuf) + '_');
    const envoi = sous.concat(neuves);
    noter(envoi);
    envoyer(X, mail, envoi);
    const cloud = lire(X, mail), vus = multDe(cloud), total = Array.from(attendus.values()).reduce((x, y) => x + y, 0);
    if (cloud.length !== total || Array.from(attendus.entries()).some(([k, n]) => (vus.get(k) || 0) !== n)) { ok = false; det = { tour, cloud: cloud.length, attendus: total }; }
    a.vu = copie(cloud);                                         // l'appareil se met à jour depuis le cloud (restauration / nouvel appareil)
  }
  t('F2A-M01 · 60 tours sur 3 appareils (envois amputés ~45 % + 0 à 2 séances neuves + corrections d\'anciennes séances à `ts`) : à CHAQUE tour le serveur = exactement l\'union (multi-ensemble) de tout ce qui a été envoyé, aucune copie en trop', ok, det);
  const final = lire(X, mail);
  t('F2A-M02 · (RÉÉCRIT, oracle du 17/11) … à la fin chaque contenu existe avec EXACTEMENT sa multiplicité attendue (aucune copie en trop) et les 3 anciennes séances à `ts` d\'origine sont toujours là : les corrections s\'AJOUTENT, rien n\'est écrasé', Array.from(multDe(final).entries()).every(([k, n]) => n === attendus.get(k)) && anciennes.every((s) => final.filter((x) => valide(x) && canon(x, true) === canon(s, true)).length === 1), final.length);
}

/* ═══════════════════════════════ P — restauration admin v4 : identité source (P1), lecture admin sous verrou (P2), précondition d'état u_+h_ (P3), santé champ par champ (P4) ═══════════════════════════════
   18/11/2026, arbitrage de Michel : « les quatre objectifs sont retenus ; les propositions de code initiales ne le sont pas telles quelles ». Chaque témoin est ROUGE sur le Code.js de F2-A′ v3 (0a723a05) et VERT sur v4
   (le même banc est rejoué sur l'ancien Code.js : voir le journal). Les requêtes sont envoyées BRUTES (`postBrut`) : rien n'est ajouté à la place de l'appelant. Données inventées uniquement. */
function sectionP(t) {
  const TOK = 'adm-fictif-' + 'x'.repeat(12);
  const neuf = (o) => { const X = serveurQ(o); X.props.ADMIN_TOKEN = TOK; return X; };
  const R = (X, c) => X.postBrut(Object.assign({ action: 'adminRestore', adminToken: TOK }, c));
  const L = (X, mail) => X.postBrut({ action: 'adminReadAccount', adminToken: TOK, email: mail }).j;
  const DON = (mail, n, p) => ({ email: mail, profile: { name: 'N' }, prs: { Squat: { rm1: 100 } }, sessions: seances(0, n - 1, p) });
  const SANTE0 = { healthProfile: { taille: 170 }, bloodTests: [{ date: '2026-05-01', v: 1 }], bodyScans: [{ date: '2026-05-02', mm: 30 }] };
  const posseder = (X, mail, n, sante) => { const d = DON(mail, n, 's'); Object.assign(d.profile, sante || {}); X.ctx.saveUserData_(mail, d); };
  const brut = (X, mail) => J({ u: X.props['u_' + mail], h: X.props['h_' + mail] });
  const GARDE = (X, mail) => ({ avant: brut(X, mail), ecr: X.ecritures.length });
  const intact = (X, mail, g) => brut(X, mail) === g.avant && X.ecritures.length === g.ecr;
  const base = (X, mail, o) => Object.assign({ email: mail, sourceEmail: mail, data: DON(mail, 2, 'r'), etatAttendu: L(X, mail).etat, sansSante: true }, o || {});
  const ecrireH = (X, mail, h) => { X.props['h_' + mail] = X.ctx._packUser_(J(h)); };
  const ecrireU = (X, mail, u) => { X.props['u_' + mail] = X.ctx._packUser_(J(u)); };
  const lireH = (X, mail) => JSON.parse(X.ctx._unpackUser_(X.props['h_' + mail]));
  const A = mailDe('pa'), B = mailDe('pb');

  /* ── P1 — IDENTITÉ DU COMPTE ── */
  { const X = neuf(); posseder(X, A, 3, SANTE0); posseder(X, B, 2); const g = GARDE(X, A);
    let r = R(X, { email: A, data: DON(A, 2, 'r'), sante: SANTE0, etatAttendu: L(X, A).etat });
    t('F2A-P1a · ⛔ SANS `sourceEmail` : refus `identite_source_absente`, rien n\'est écrit (l\'identité n\'est JAMAIS devinée)', r.j.error === 'identite_source_absente' && intact(X, A, g), r.j);
    r = R(X, { email: A, sourceEmail: B, data: (() => { const d = DON(B, 2, 'r'); delete d.email; return d; })(), sante: SANTE0, etatAttendu: L(X, A).etat });
    t('F2A-P1b · `sourceEmail` d\'un AUTRE compte (les données de B vers A) : `identite_discordante` sur `sourceEmail`, A intact (avant : « ok » et les données de B chez A)', r.j.error === 'identite_discordante' && J(r.j.champs) === J(['sourceEmail']) && intact(X, A, g), r.j);
    r = R(X, { email: A, sourceEmail: A, data: Object.assign(DON(B, 2, 'r'), { email: B }), sante: SANTE0, etatAttendu: L(X, A).etat });
    t('F2A-P1c · `data.email` d\'un autre compte (même avec un `sourceEmail` menteur) : `identite_discordante` sur `data.email`', r.j.error === 'identite_discordante' && J(r.j.champs) === J(['data.email']) && intact(X, A, g), r.j);
    const dp = DON(A, 2, 'r'); dp.profile.email = B;
    r = R(X, { email: A, sourceEmail: A, data: dp, sante: SANTE0, etatAttendu: L(X, A).etat });
    t('F2A-P1d · `data.profile.email` d\'un autre compte : `identite_discordante` sur `data.profile.email`', r.j.error === 'identite_discordante' && J(r.j.champs) === J(['data.profile.email']) && intact(X, A, g), r.j);
    const toutes = [42, ['a'], '', '   ', null, {}].map((v) => R(X, { email: A, sourceEmail: v, data: DON(A, 2, 'r'), sante: SANTE0, etatAttendu: L(X, A).etat }));
    t('F2A-P1e · un `sourceEmail` qui n\'est pas une adresse lisible (nombre, liste, vide, espaces, null, objet) : tous refusés `identite_source_absente`, A intact', toutes.every((x) => x.j.error === 'identite_source_absente') && intact(X, A, g), toutes.map((x) => x.j.error));
    const dn = DON(A, 2, 'r'); delete dn.email;
    r = R(X, { email: A, sourceEmail: '  ' + A.toUpperCase() + ' ', data: dn, sante: SANTE0, etatAttendu: L(X, A).etat });
    t('F2A-P1f · COMPATIBILITÉ : une ancienne sauvegarde LÉGITIME (entrée sans `data.email`, adresse d\'entrée en majuscules et espaces) passe — la normalisation (minuscules, sans espaces) est la seule tolérance', r.j.status === 'ok', r.j);
    const Y = neuf(); posseder(Y, A, 1);
    r = R(Y, { email: A, sourceEmail: A, data: (() => { const d = DON(B, 2, 'r'); delete d.email; return d; })(), sansSante: true, etatAttendu: L(Y, A).etat });
    t('F2A-P1g · LIMITE DITE (le test passe quand la limite EST là) : si `data.email` est absent, le serveur ne peut pas prouver l\'origine des données — il croit `sourceEmail`. Le contrôle de l\'ENTRÉE est celui de l\'outil', r.j.status === 'ok', r.j); }

  /* ── P2 — LECTURE ADMIN SOUS VERROU, ILLISIBLE REFUSÉ ── */
  { const X = neuf(); posseder(X, A, 3, SANTE0); X.props['auth_' + A] = 'selfictif$hashfictif'; X.props['tok_fictif'] = 'jeton-fictif-' + 'z'.repeat(20);
    const sans = X.postBrut({ action: 'adminReadAccount', email: A }), faux = X.postBrut({ action: 'adminReadAccount', adminToken: 'jeton-faux-1234567', email: A });
    t('F2A-P2a · sans jeton ou avec un faux jeton : `unauthorized`, AUCUNE donnée dans la réponse', sans.j.error === 'unauthorized' && faux.j.error === 'unauthorized' && !/healthProfile|sessions|taille/.test(sans.t + faux.t), [sans.t, faux.t]);
    const r = L(X, A); const vu = X.postBrut({ action: 'adminReadAccount', adminToken: TOK, email: A }).t;
    t('F2A-P2b · lecture : `u_` et `h_` rendus TELS QUE STOCKÉS (décompressés), séparés, plus l\'état', r.status === 'ok' && J(r.u) === J(JSON.parse(X.ctx._unpackUser_(X.props['u_' + A]))) && J(r.h) === J(lireH(X, A)) && typeof r.etat === 'string' && r.etat.length === 64, r);
    t('F2A-P2c · la lecture ne modifie RIEN (aucune écriture de propriété) — alors qu\'elle FONCTIONNE (un test sans lecture qui réussit ne prouverait rien)', (() => { const e0 = X.ecritures.length; const r = L(X, A); return r.status === 'ok' && X.ecritures.length === e0; })());
    t('F2A-P2d · aucune fuite (la lecture FONCTIONNE, puis on cherche) : ni le jeton admin, ni le code perso (`auth_`), ni un jeton d\'appareil (`tok_`) dans la réponse ; le journal du serveur ne contient aucune valeur', JSON.parse(vu).status === 'ok' && ![TOK, 'selfictif', 'hashfictif', 'jeton-fictif-'].some((x) => vu.indexOf(x) >= 0) && !X.journal.some((l) => /taille|Développé|sessions/.test(l)), X.journal.slice(-2));
    const g = X.get({ action: 'adminReadAccount', adminToken: TOK, email: A });
    t('F2A-P2e · jamais par GET (un jeton dans une adresse resterait dans les journaux d\'accès) : alors que la route POST fonctionne, la même demande en GET ne rend aucune donnée', r.status === 'ok' && !/healthProfile|sessions|taille/.test(JSON.stringify(g)), JSON.stringify(g).slice(0, 120));
    t('F2A-P2f · compte inconnu : `not_found` et état `VIDE` (ce n\'est pas une erreur, c\'est l\'état d\'un compte absent)', (() => { const q = L(X, mailDe('pz')); return q.status === 'not_found' && q.etat === 'VIDE'; })()); }
  { const X = neuf(); posseder(X, A, 2, SANTE0);
    X.props['u_' + A] = 'GZ:!!pas-du-base64!!';
    const r = L(X, A);
    t('F2A-P2g · ⛔ `u_` PRÉSENT mais illisible : ERREUR `u_illisible` — alors que `loadUserData_` lit ce même compte comme ABSENT (le piège : une lecture ratée devient « aucune donnée »)', r.error === 'u_illisible' && r.status === 'error' && X.ctx.loadUserData_(A) === null, { r, charge: X.ctx.loadUserData_(A) });
    const Y = neuf(); posseder(Y, A, 2, SANTE0); Y.props['h_' + A] = 'GZ:!!pas-du-base64!!';
    t('F2A-P2h · `h_` présent mais illisible : ERREUR `h_illisible`, jamais « pas de santé »', L(Y, A).error === 'h_illisible', L(Y, A));
    const Z = neuf(); posseder(Z, A, 2); Z.props['u_' + A] = 'null'; const Z2 = neuf(); posseder(Z2, A, 2); Z2.props['u_' + A] = '[]'; const Z3 = neuf(); posseder(Z3, A, 2); Z3.props['u_' + A] = '';
    t('F2A-P2i · un contenu lisible mais qui n\'est pas un objet de compte (`null`, `[]`, chaîne vide) : `u_illisible`', [Z, Z2, Z3].every((S) => L(S, A).error === 'u_illisible'), [Z, Z2, Z3].map((S) => L(S, A).error)); }
  { let prises = 0, rendus = 0, occupe = false;
    const verrou = { getScriptLock: () => ({ tryLock: () => { prises++; return !occupe; }, waitLock() {}, releaseLock: () => { rendus++; } }) };
    const X = neuf({ LockService: verrou }); posseder(X, A, 2, SANTE0); prises = 0; rendus = 0;
    L(X, A);
    t('F2A-P2j · la lecture prend le MÊME verrou que les écrivains et le RENDS (une prise, une libération) : l\'instantané est cohérent', prises === 1 && rendus === 1, { prises, rendus });
    occupe = true; const r = L(X, A);
    t('F2A-P2k · verrou occupé : `busy` réessayable (NUT_LOCK_BUSY), AUCUNE donnée rendue', r.error === 'busy' && r.retryable === true && r.code === 'NUT_LOCK_BUSY' && !/healthProfile|sessions/.test(J(r)), r); }

  /* ── P3 — PRÉCONDITION D'ÉTAT SUR u_ ET h_, SOUS VERROU, OBLIGATOIRE ── */
  { const X = neuf(); posseder(X, A, 3, SANTE0); const g = GARDE(X, A);
    let r = R(X, base(X, A, { etatAttendu: undefined }));
    t('F2A-P3a · ⛔ SANS `etatAttendu` : refus `precondition_absente`, rien n\'est écrit (la précondition est OBLIGATOIRE)', r.j.error === 'precondition_absente' && intact(X, A, g), r.j);
    r = R(X, base(X, A, { etatAttendu: 'f'.repeat(64) }));
    t('F2A-P3b · un état périmé : `etat_change` AVANT toute écriture', r.j.error === 'etat_change' && intact(X, A, g), r.j);
    const E0 = L(X, A).etat; const h = lireH(X, A); h.bloodTests[0].v = 2; ecrireH(X, A, h); const uAvant = X.props['u_' + A];
    r = R(X, base(X, A, { etatAttendu: E0 }));
    t('F2A-P3c · ⭐ UNE SANTÉ MODIFIÉE SANS CHANGEMENT DE DATE (`u_` et son `updatedAt` n\'ont pas bougé) : `etat_change` — l\'état couvre `h_`, pas seulement `updatedAt`', r.j.error === 'etat_change' && X.props['u_' + A] === uAvant && lireH(X, A).bloodTests[0].v === 2, r.j); }
  { const X = neuf(); posseder(X, A, 3, SANTE0); const E0 = L(X, A).etat; const u = JSON.parse(X.ctx._unpackUser_(X.props['u_' + A])); u.sessions.push(seance(99, 'n')); ecrireU(X, A, u);
    const r = R(X, base(X, A, { etatAttendu: E0 }));
    t('F2A-P3d · une séance ajoutée dans `u_` sans toucher `updatedAt` : `etat_change`, la séance récente est conservée', r.j.error === 'etat_change' && JSON.parse(X.ctx._unpackUser_(X.props['u_' + A])).sessions.length === 4, r.j); }
  { const X = neuf(); compteAvec(X, A, seances(0, 2, 's')); const E0 = L(X, A).etat; envoyer(X, A, seances(0, 4, 's'));   // un téléphone synchronise (la VRAIE route saveProfile)
    const r = R(X, base(X, A, { etatAttendu: E0 }));
    t('F2A-P3e · une saisie récente par la vraie route `saveProfile` entre la lecture et la restauration : `etat_change`, les 5 séances sont CONSERVÉES (jamais écrasées en silence)', r.j.error === 'etat_change' && lire(X, A).length === 5, { err: r.j.error, n: lire(X, A).length }); }
  { const X = neuf(); posseder(X, A, 3, SANTE0); const ok1 = R(X, base(X, A, { sansSante: undefined, sante: SANTE0 }));
    const apres = L(X, A);
    t('F2A-P3f · avec l\'état lu : « ok », et la réponse porte le NOUVEL état (= une relecture) ', ok1.j.status === 'ok' && typeof ok1.j.etat === 'string' && ok1.j.etat.length === 64 && ok1.j.etat === apres.etat, { ok: ok1.j.status, e1: ok1.j.etat, e2: apres.etat });
    const E1 = apres.etat; const rej = R(X, base(X, A, { sansSante: undefined, sante: SANTE0, etatAttendu: 'f'.repeat(64) }));
    const rej2 = R(X, base(X, A, { sansSante: undefined, sante: SANTE0, etatAttendu: E1 }));
    t('F2A-P3g · un REJEU avec l\'ancien état est refusé (l\'état a changé par la première restauration) ; avec le nouvel état, il passe', rej.j.error === 'etat_change' && rej2.j.status === 'ok', [rej.j.error, rej2.j.status]); }
  { const X = neuf(); const e = L(X, A);
    const bad = R(X, { email: A, sourceEmail: A, data: DON(A, 1, 'r'), sansSante: true, etatAttendu: 'a'.repeat(64) });
    const ok = R(X, { email: A, sourceEmail: A, data: DON(A, 1, 'r'), sansSante: true, etatAttendu: e.etat });
    t('F2A-P3h · compte ABSENT : état `VIDE` ; un autre état est refusé, `VIDE` crée le compte', e.status === 'not_found' && e.etat === 'VIDE' && bad.j.error === 'etat_change' && ok.j.status === 'ok', [e.etat, bad.j.error, ok.j.status]); }
  { let occupe = false; const X = neuf({ LockService: { getScriptLock: () => ({ tryLock: () => !occupe, waitLock() {}, releaseLock() {} }) } }); posseder(X, A, 3, SANTE0); const g = GARDE(X, A);
    occupe = true; const r = R(X, base(X, A, { etatAttendu: 'f'.repeat(64), sansSante: undefined, sante: SANTE0 }));
    t('F2A-P3i · ⭐ LA PRÉCONDITION EST SOUS VERROU : verrou occupé + état faux → `busy` (le verrou est pris AVANT la vérification, jamais l\'inverse)', r.j.error === 'busy' && r.j.retryable === true && intact(X, A, g), r.j); }

  /* ── P4 — SANTÉ DU COMPTE VIVANT, CHAMP PAR CHAMP, u_ ET h_ ── */
  { const X = neuf(); ecrireU(X, A, { email: A, profile: { name: 'N', healthProfile: { taille: 170 } }, prs: {}, sessions: [] }); const g = GARDE(X, A);
    const r = R(X, base(X, A));
    t('F2A-P4a · ⭐ santé vivante SEULEMENT dans `u_` (jamais migrée) + `sansSante:true` : refus `sante_non_migree` (champ nommé), rien n\'est écrit (avant : « ok » et la santé DISPARAISSAIT)', r.j.error === 'sante_non_migree' && J(r.j.champs) === J(['healthProfile']) && intact(X, A, g), r.j); }
  { const X = neuf(); ecrireU(X, A, { email: A, profile: { name: 'N', healthProfile: { taille: 170 } }, prs: {}, sessions: [] }); ecrireH(X, A, { bloodTests: [{ v: 1 }] }); const g = GARDE(X, A);
    const r = R(X, base(X, A));
    t('F2A-P4b · MIGRATION PARTIELLE (un champ dans `u_`, un autre dans `h_`) + `sansSante:true` : refus `sante_non_migree` sur le champ resté dans `u_`', r.j.error === 'sante_non_migree' && J(r.j.champs) === J(['healthProfile']) && intact(X, A, g), r.j);
    const ok = R(X, base(X, A, { sansSante: undefined, sante: { healthProfile: { taille: 170 }, bloodTests: [{ v: 1 }] } }));
    t('F2A-P4c · … et une restauration qui REPREND les deux champs à l\'identique (aucune perte) passe, sans confirmation à donner', ok.j.status === 'ok', ok.j); }
  { const X = neuf(); ecrireU(X, A, { email: A, profile: { name: 'N', healthProfile: { taille: 170 } }, prs: {}, sessions: [] }); ecrireH(X, A, { healthProfile: { taille: 171 } }); const g = GARDE(X, A);
    const a = R(X, base(X, A)), b = R(X, base(X, A, { sansSante: undefined, sante: { healthProfile: { taille: 170 } } }));
    t('F2A-P4d · DIVERGENCE `u_` ≠ `h_` sur un même champ (on ne sait pas laquelle est la vraie) : refus `sante_divergente_u_h`, quel que soit le mode', a.j.error === 'sante_divergente_u_h' && b.j.error === 'sante_divergente_u_h' && J(a.j.champs) === J(['healthProfile']) && intact(X, A, g), [a.j.error, b.j.error]); }
  { const X = neuf(); posseder(X, A, 2); ecrireH(X, A, { healthProfile: { taille: 170 }, champInconnuFictif: 1 }); const g = GARDE(X, A);
    const r = R(X, base(X, A));
    t('F2A-P4e · un champ INCONNU dans `h_` (ambigu : ni gardé ni perdu sans le dire) : refus `sante_h_champ_inconnu`', r.j.error === 'sante_h_champ_inconnu' && J(r.j.champs) === J(['champInconnuFictif']) && intact(X, A, g), r.j); }
  { const X = neuf(); posseder(X, A, 3, SANTE0); const g = GARDE(X, A); const S1 = { healthProfile: { taille: 170 } };
    const sans = R(X, base(X, A, { sansSante: undefined, sante: S1 }));
    t('F2A-P4f · ⭐ une restauration qui RETIRERAIT de la santé vivante (`bloodTests`, `bodyScans` absents de la sauvegarde) sans que l\'appelant la reconnaisse : refus `sante_supprimee_non_confirmee`, les deux champs NOMMÉS, rien d\'écrit', sans.j.error === 'sante_supprimee_non_confirmee' && J(sans.j.champs) === J(['bloodTests', 'bodyScans']) && intact(X, A, g), sans.j);
    const part = R(X, base(X, A, { sansSante: undefined, sante: S1, santePerdueConfirmee: ['bloodTests'] })), trop = R(X, base(X, A, { sansSante: undefined, sante: S1, santePerdueConfirmee: ['bloodTests', 'bodyScans', 'smoker'] })), mal = R(X, base(X, A, { sansSante: undefined, sante: S1, santePerdueConfirmee: 'bloodTests' }));
    t('F2A-P4g · … une confirmation INCOMPLÈTE, EXCESSIVE ou qui n\'est pas une liste est refusée aussi (la liste doit être exactement celle des pertes)', part.j.error === 'sante_supprimee_non_confirmee' && trop.j.error === 'sante_supprimee_non_confirmee' && mal.j.error === 'sante_confirmation_invalide' && intact(X, A, g), [part.j.error, trop.j.error, mal.j.error]);
    const ok = R(X, base(X, A, { sansSante: undefined, sante: S1, santePerdueConfirmee: ['bodyScans', 'bloodTests'] }));
    t('F2A-P4h · avec la liste EXACTE (dans le désordre, sans doublon exigé) : « ok », `h_` ne contient plus que ce que la sauvegarde porte', ok.j.status === 'ok' && J(Object.keys(lireH(X, A))) === J(['healthProfile']), ok.j); }
  { const X = neuf(); posseder(X, A, 3, SANTE0); const g = GARDE(X, A);
    const r = R(X, base(X, A, { sansSante: undefined, sante: Object.assign({}, SANTE0, { healthProfile: { taille: 199 } }) }));
    t('F2A-P4i · une valeur REMPLACÉE (même champ, autre contenu) compte comme une perte : confirmation exigée pour `healthProfile`', r.j.error === 'sante_supprimee_non_confirmee' && J(r.j.champs) === J(['healthProfile']) && intact(X, A, g), r.j); }
  { const X = neuf(); posseder(X, A, 3, SANTE0); const hAvant = X.props['h_' + A];
    const r = R(X, base(X, A));
    t('F2A-P4j · D6 : santé MIGRÉE (dans `h_`) + `sansSante:true` : « ok », `h_` n\'est pas touché (octet pour octet) — aucune perte, aucune confirmation à donner', r.j.status === 'ok' && X.props['h_' + A] === hAvant, r.j);
    const Y = neuf(); posseder(Y, B, 2);
    t('F2A-P4k · aucune santé nulle part + `sansSante:true` : « ok » (la garde ne fabrique pas de faux refus)', R(Y, base(Y, B)).j.status === 'ok'); }
  { const X = neuf(); posseder(X, A, 2, SANTE0); X.props['u_' + A] = 'GZ:!!pas-du-base64!!'; const g = GARDE(X, A);
    const r = R(X, base(X, A, { etatAttendu: undefined }));
    t('F2A-P4l · compte vivant ILLISIBLE (`u_`) : refus `u_illisible` AVANT toute autre garde — jamais écrasé sans avoir su le lire (décision à prendre : voie de secours explicite, hors périmètre)', r.j.error === 'u_illisible' && intact(X, A, g), r.j);
    const Y = neuf(); posseder(Y, A, 2, SANTE0); Y.props['h_' + A] = 'GZ:!!pas-du-base64!!'; const g2 = GARDE(Y, A);
    const r2 = R(Y, base(Y, A, { etatAttendu: undefined }));
    t('F2A-P4m · `h_` illisible : refus `h_illisible`, la santé n\'est pas traitée comme absente', r2.j.error === 'h_illisible' && intact(Y, A, g2), r2.j); }

  /* ── Préservation des champs FUTURS (anticipation « deload » : aucune donnée n'est ajoutée ici, on vérifie ce qui existe) ── */
  { const X = neuf(); posseder(X, A, 1); const ses = seances(0, 2, 'f').map((s, i) => Object.assign(s, { deload: i === 1, refProgression: i !== 1, exs: s.exs.map((e) => Object.assign({}, e, { sets: e.sets.map((x) => Object.assign({}, x, { rir: 2, charge: { kg: x.kg, unite: 'kg' } })) })) }));
    const d = DON(A, 0, 'r'); d.sessions = ses;
    const r = R(X, base(X, A, { data: d }));
    t('F2A-P5a · des champs que le serveur ne connaît pas (`deload`, `refProgression`, `rir`, charge structurée) traversent sauvegarde → restauration SANS PERTE, à l\'octet de contenu près', r.j.status === 'ok' && J(lire(X, A)) === J(ses), r.j);
    const sansFlag = Object.assign(copie(ses[1]), {}); delete sansFlag.deload; delete sansFlag.refProgression;
    envoyer(X, A, [sansFlag]);
    t('F2A-P5b · LIMITE DOCUMENTÉE (B02, le test passe quand elle EST là) : un appareil ANCIEN qui renvoie la même séance (même `id`) SANS ces champs les efface — le dernier arrivé gagne sur une même séance : une future distinction « deload » devra le prévoir', lire(X, A).filter((s) => s.id === ses[1].id).every((s) => s.deload === undefined), lire(X, A).map((s) => [s.id, s.deload])); }
}

/* ═══════════════════════════════ Q — V5 (18/11/2026) : FAUX SUCCÈS de restauration (postcondition valeurs + absences) et STRUCTURE exploitable ══════════════════════════════
   Mission « GO correction ciblée Principal V4 » : (A) `saveUserData_` ABSORBE l'échec d'écriture de `h_` et écrit quand même `u_` : `adminRestore` répondait « ok » alors que `bloodTests` (dont le retrait était demandé) était encore là ;
   (B) un JSON LISIBLE n'est pas un compte exploitable (`u_` = `{}`, profil en tableau ou en chaîne). Chaque témoin est ROUGE sur le Code.js V4 (`abbf6b38`) et VERT sur V5 (le banc est rejoué sur l'ancien Code.js : voir le journal).
   Requêtes BRUTES (`postBrut`) : rien n'est ajouté à la place de l'appelant ; données inventées uniquement. */
function sectionQ(t) {
  const TOK = 'adm-fictif-' + 'x'.repeat(12);
  const neuf = (o) => { const X = serveurQ(o); X.props.ADMIN_TOKEN = TOK; return X; };
  const R = (X, c) => X.postBrut(Object.assign({ action: 'adminRestore', adminToken: TOK }, c));
  const L = (X, mail) => X.postBrut({ action: 'adminReadAccount', adminToken: TOK, email: mail }).j;
  const DON = (mail, n, p) => ({ email: mail, profile: { name: 'N' }, prs: { Squat: { rm1: 100 } }, sessions: seances(0, n - 1, p) });
  const posseder = (X, mail, n, sante) => { const d = DON(mail, n, 's'); Object.assign(d.profile, sante || {}); X.ctx.saveUserData_(mail, d); };
  const brut = (X, mail) => J({ u: X.props['u_' + mail], h: X.props['h_' + mail] });
  const GARDE = (X, mail) => ({ avant: brut(X, mail), ecr: X.ecritures.length });
  const intact = (X, mail, g) => brut(X, mail) === g.avant && X.ecritures.length === g.ecr;
  const lireH = (X, mail) => JSON.parse(X.ctx._unpackUser_(X.props['h_' + mail]));
  const ecrireU = (X, mail, u) => { X.props['u_' + mail] = X.ctx._packUser_(J(u)); };
  const SQ = { healthProfile: { taille: 170 }, bloodTests: [{ date: '2026-05-01', v: 1 }] };   // le compte du scénario reproduit : healthProfile + bloodTests
  const A = mailDe('qa'), B = mailDe('qb');
  /** Pannes d'écriture pilotables, avec le COMPTE des tentatives par clé (un nouvel essai automatique se verrait). `hDes` : à partir de la n-ième tentative sur `h_`, tout échoue. */
  const panneur = () => { const pn = { h: false, u: false, tentH: 0, tentU: 0, hDes: Infinity }; pn.f = (k) => { if (k.indexOf('h_') === 0) { pn.tentH++; return pn.h || pn.tentH >= pn.hDes; } if (k.indexOf('u_') === 0) { pn.tentU++; return pn.u; } return false; }; return pn; };
  const corps = (X, mail, o) => Object.assign({ email: mail, sourceEmail: mail, data: DON(mail, 2, 'r'), sante: { healthProfile: { taille: 170 } }, santePerdueConfirmee: ['bloodTests'], etatAttendu: L(X, mail).etat }, o || {});

  console.log('\n── Q-A · FAUX SUCCÈS : l\'état RELU doit être l\'état attendu (valeurs ET absences) — jamais « ok » sur la parole de l\'écriture ──');
  { // le scénario reproduit : retrait de bloodTests demandé, écriture de h_ en panne (saveUserData_ l'absorbe, écrit u_)
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, SQ); const hAvant = X.props['h_' + A]; const etatAvant = L(X, A).etat; pn.h = true; pn.tentH = 0; pn.tentU = 0;
    const r = R(X, corps(X, A, { etatAttendu: etatAvant })); pn.h = false;
    t('F2A-Q01 · ⭐ LE SCÉNARIO : retrait de `bloodTests` demandé + écriture de `h_` en panne : la réponse n\'est PAS « ok » (avant : « ok » alors que `bloodTests` était encore là)', r.j.status !== 'ok' && r.j.ok === false, r.j);
    t('F2A-Q02 · … elle dit `partial` / `restauration_incomplete` et NOMME le résidu (`profile.bloodTests` est encore là alors qu\'il devait disparaître), sans aucune valeur', r.j.status === 'partial' && r.j.error === 'restauration_incomplete' && Array.isArray(r.j.residuels) && r.j.residuels.indexOf('profile.bloodTests') >= 0 && !J(r.j).includes('2026-05-01'), r.j);
    t('F2A-Q03 · … elle DISTINGUE l\'écriture PARTIELLE (l\'état a changé : `u_` écrit, `h_` pas) d\'un échec sans écriture, dit que le résultat est AMBIGU et qu\'aucun nouvel essai automatique n\'a lieu', r.j.ecriture === 'partielle' && r.j.etat_ambigu === true && r.j.nouvel_essai_automatique === false, r.j);
    t('F2A-Q04 · PRÉSERVATION : la santé d\'avant est INTACTE (`h_` octet pour octet, `bloodTests` compris) — la panne n\'a rien effacé', X.props['h_' + A] === hAvant && lireH(X, A).bloodTests.length === 1, X.props['h_' + A] === hAvant);
    t('F2A-Q05 · AUCUN nouvel essai automatique : UNE seule tentative d\'écriture de `h_`, UNE seule de `u_`', pn.tentH === 1 && pn.tentU === 1, { h: pn.tentH, u: pn.tentU }); }
  { // contrôle POSITIF : la même restauration sans panne réussit, `bloodTests` disparaît (le témoin sait aussi dire « ok »)
    const X = neuf(); posseder(X, A, 3, SQ); const r = R(X, corps(X, A));
    t('F2A-Q06 · CONTRÔLE POSITIF : la même restauration SANS panne est « ok » et `h_` ne contient plus que `healthProfile` (l\'absence attendue est réalisée)', r.j.status === 'ok' && J(Object.keys(lireH(X, A))) === J(['healthProfile']), r.j); }
  { // la valeur attendue n'est pas celle relue
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, SQ); const e = L(X, A).etat; pn.h = true;
    const r = R(X, corps(X, A, { etatAttendu: e, sante: { healthProfile: { taille: 181 } }, santePerdueConfirmee: ['bloodTests', 'healthProfile'] })); pn.h = false;
    t('F2A-Q07 · une VALEUR attendue absente de la relecture (`healthProfile` 181 écrit dans `u_`, la relecture lit encore 170 dans `h_`) : `manquants` nomme `profile.healthProfile` ET `residuels` nomme `profile.bloodTests`', r.j.status === 'partial' && (r.j.manquants || []).indexOf('profile.healthProfile') >= 0 && (r.j.residuels || []).indexOf('profile.bloodTests') >= 0, r.j); }
  { // QA3b — manquant SEUL (aucun résidu) : un compte sans `bloodTests`, la valeur restaurée de `healthProfile` n'est pas celle qui est relue
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, { healthProfile: { taille: 170 } }); const e = L(X, A).etat; pn.h = true;
    const r = R(X, corps(X, A, { etatAttendu: e, sante: { healthProfile: { taille: 181 } }, santePerdueConfirmee: ['healthProfile'] })); pn.h = false;
    t('F2A-Q07b · une valeur attendue absente SANS aucun résidu : `partial`, `manquants` = [`profile.healthProfile`], `residuels` vide (chaque liste a son témoin propre)', r.j.status === 'partial' && J(r.j.manquants) === J(['profile.healthProfile']) && J(r.j.residuels) === J([]), r.j); }
  { // échec SANS écriture (u_ refusé, h_ rétabli) : distingué de l'écriture partielle
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, SQ); const e = L(X, A).etat, g = GARDE(X, A); pn.u = true; pn.tentH = 0; pn.tentU = 0;
    const r = R(X, corps(X, A, { etatAttendu: e })); pn.u = false;
    t('F2A-Q08 · échec d\'écriture de `u_` (après `h_`, rétabli) : `restauration_echouee`, `ecriture:\'aucune\'`, état IDENTIQUE à l\'état d\'avant, `etat_ambigu:false` — un échec SANS écriture n\'est pas une écriture partielle', r.j.error === 'restauration_echouee' && r.j.ecriture === 'aucune' && r.j.etat_ambigu === false && r.j.sante_retablie === true && brut(X, A) === g.avant, r.j);
    t('F2A-Q09 · … et aucun nouvel essai : une tentative sur `u_`, deux sur `h_` (la santé, puis son rétablissement)', pn.tentU === 1 && pn.tentH === 2, { h: pn.tentH, u: pn.tentU }); }
  { // échec de u_ ET du rétablissement de h_ : écriture partielle
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, SQ); const e = L(X, A).etat; pn.u = true; pn.tentH = 0; pn.hDes = 2;
    const r = R(X, corps(X, A, { etatAttendu: e })); pn.u = false;
    t('F2A-Q10 · `u_` ET le rétablissement de `h_` échouent : `ecriture:\'partielle\'`, `sante_retablie:false`, résultat ambigu — jamais confondu avec « aucune »', r.j.error === 'restauration_echouee' && r.j.ecriture === 'partielle' && r.j.sante_retablie === false && r.j.etat_ambigu === true, r.j); }
  { // D6 : sansSante, h_ n'est pas touché, même quand le stockage de h_ est en panne (aucune tentative d'écriture de h_)
    const pn = panneur(), X = neuf({ panne: pn.f }); posseder(X, A, 3, SQ); const hAvant = X.props['h_' + A], e = L(X, A).etat; pn.h = true; pn.tentH = 0;
    const r = R(X, { email: A, sourceEmail: A, data: DON(A, 2, 'r'), sansSante: true, etatAttendu: e }); pn.h = false;
    t('F2A-Q11 · D6 : `sansSante:true` + stockage de `h_` en panne : « ok » ET `h_` octet pour octet (aucune tentative d\'écriture de `h_`) — la santé est PRÉSERVÉE, aucun faux refus', r.j.status === 'ok' && X.props['h_' + A] === hAvant && pn.tentH === 0, { j: r.j, tentH: pn.tentH });
    const Y = neuf({ panne: pn.f }); posseder(Y, B, 3, SQ); const hY = Y.props['h_' + B], gY = GARDE(Y, B), eY = L(Y, B).etat; pn.u = true;
    const r2 = R(Y, { email: B, sourceEmail: B, data: DON(B, 2, 'r'), sansSante: true, etatAttendu: eY }); pn.u = false;
    t('F2A-Q12 · D6 + échec d\'écriture de `u_` : échec SANS écriture (`ecriture:\'aucune\'`), `h_` et `u_` identiques à l\'état d\'avant', r2.j.error === 'restauration_echouee' && r2.j.ecriture === 'aucune' && Y.props['h_' + B] === hY && brut(Y, B) === gY.avant, r2.j); }
  { // D6 : si `h_` est RÉÉCRIT (même contenu, autres octets), la garantie « h_ n'est pas touché » est rompue : refus `partial`, `manquants` nomme `h_`
    const X = neuf(); posseder(X, A, 3, SQ); const e = L(X, A).etat, vraie = X.ctx.saveUserData_;
    X.ctx.saveUserData_ = function (email, data) { vraie(email, data); const h = JSON.parse(X.ctx._unpackUser_(X.props['h_' + email])); X.props['h_' + email] = X.ctx._packUser_(JSON.stringify(h, null, 1)); };   // même contenu, octets différents
    const r = R(X, { email: A, sourceEmail: A, data: DON(A, 2, 'r'), sansSante: true, etatAttendu: e });
    t('F2A-Q12b · D6 : `h_` RÉÉCRIT (même contenu, octets différents) pendant une restauration `sansSante` : jamais « ok » — `manquants` nomme `h_` (la garantie « `h_` n\'est pas touché, octet pour octet » est vérifiée, pas supposée)', r.j.status === 'partial' && (r.j.manquants || []).indexOf('h_') >= 0, r.j); }
  { // la POSTCONDITION elle-même : valeurs ET absences, éprouvées directement (le garde sait rougir ET réussir)
    const X = neuf(), P = (relu, data, ecrit, avant, sans) => (typeof X.ctx._postRestauration_ === 'function' ? X.ctx._postRestauration_(relu, data, ecrit, avant, sans) : { manquants: ['FONCTION_ABSENTE'], residuels: ['FONCTION_ABSENTE'] });   // la fonction absente (serveur d'avant) = rouge nommé, jamais un plantage qui cacherait la suite
    const data = { email: 'x@example.test', sessions: [{ id: 1 }], prs: {}, profile: { name: 'N', healthProfile: { a: 1 } } };
    const ok = { email: 'x@example.test', sessions: [{ id: 1 }], prs: {}, profile: { name: 'N', healthProfile: { a: 1 } } };
    const bon = P(ok, data, { healthProfile: { a: 1 } }, {}, false);
    t('F2A-Q13 · postcondition : un état relu CONFORME → ni manquant ni résidu', bon.manquants.length === 0 && bon.residuels.length === 0, bon);
    const r1 = P(Object.assign({}, ok, { profile: Object.assign({}, ok.profile, { bloodTests: [1] }) }), data, { healthProfile: { a: 1 } }, {}, false);
    t('F2A-Q14 · … un champ de SANTÉ présent mais non attendu = résidu `profile.bloodTests`', J(r1.residuels) === J(['profile.bloodTests']) && r1.manquants.length === 0, r1);
    const r2 = P(Object.assign({}, ok, { zzz: 1, profile: Object.assign({}, ok.profile, { surprise: 1 }) }), data, { healthProfile: { a: 1 } }, {}, false);
    t('F2A-Q15 · … un champ de haut niveau OU du profil non attendu = résidu (`zzz`, `profile.surprise`)', r2.residuels.indexOf('zzz') >= 0 && r2.residuels.indexOf('profile.surprise') >= 0, r2);
    const r3 = P({ email: 'x@example.test', sessions: [{ id: 2 }], prs: {}, profile: { name: 'N' } }, data, { healthProfile: { a: 1 } }, {}, false);
    t('F2A-Q16 · … une valeur différente ou absente = manquant (`sessions`, `profile.healthProfile`)', r3.manquants.indexOf('sessions') >= 0 && r3.manquants.indexOf('profile.healthProfile') >= 0, r3);
    const dSans = { email: 'x@example.test', sessions: [], prs: {}, profile: { name: 'N' } };
    const r4 = P({ email: 'x@example.test', sessions: [], prs: {}, profile: { name: 'N', healthProfile: { a: 1 } } }, dSans, {}, { healthProfile: { a: 1 } }, true);
    const r5 = P({ email: 'x@example.test', sessions: [], prs: {}, profile: { name: 'N' } }, dSans, {}, { healthProfile: { a: 1 } }, true);
    t('F2A-Q17 · D6 (`sansSante`) : la santé d\'AVANT est l\'état attendu — présente = conforme ; effacée = manquant `profile.healthProfile`', r4.manquants.length === 0 && r4.residuels.length === 0 && J(r5.manquants) === J(['profile.healthProfile']), { r4, r5 }); }

  console.log('\n── Q-B · STRUCTURE : lisible ≠ exploitable — refus explicite, rien d\'inventé, les anciens formats légitimes passent ──');
  { // u_ vivant inexploitable
    const cas = [['u_ = objet vide `{}`', {}, 'objet_vide'], ['`profile` en TABLEAU', { email: 'x', profile: [], sessions: [] }, 'profile_non_objet'], ['`profile` en CHAÎNE', { email: 'x', profile: 'Jean', sessions: [] }, 'profile_non_objet'], ['`profile` en nombre', { email: 'x', profile: 7 }, 'profile_non_objet']];
    cas.forEach(([nom, u, motif], i) => {
      const X = neuf(); posseder(X, A, 2, SQ); ecrireU(X, A, u); const g = GARDE(X, A);
      const lu = L(X, A), r = R(X, corps(X, A, { etatAttendu: undefined }));
      t('F2A-Q' + String(18 + 2 * i) + ' · compte vivant dont ' + nom + ' : la LECTURE admin refuse `u_structure_inexploitable` (motif `' + motif + '`), jamais « absent », jamais rendu comme un compte', lu.status === 'error' && lu.error === 'u_structure_inexploitable' && lu.motif === motif && lu.etat === undefined, lu);
      t('F2A-Q' + String(19 + 2 * i) + ' · … et la RESTAURATION aussi (même motif), avant toute écriture : le compte est strictement intact', r.j.error === 'u_structure_inexploitable' && r.j.motif === motif && intact(X, A, g), r.j);
    }); }
  { // données reçues inexploitables
    const X = neuf(); posseder(X, A, 2, SQ); const g = GARDE(X, A);
    const mauvais = [['profil en TABLEAU', Object.assign(DON(A, 2, 'r'), { profile: [] }), 'profile_non_objet'], ['profil en CHAÎNE', Object.assign(DON(A, 2, 'r'), { profile: 'Jean' }), 'profile_non_objet'], ['profil en nombre', Object.assign(DON(A, 2, 'r'), { profile: 5 }), 'profile_non_objet'],
      ['`sessions` en chaîne', Object.assign(DON(A, 2, 'r'), { sessions: 'abc' }), 'sessions_non_liste'], ['`prs` en tableau', Object.assign(DON(A, 2, 'r'), { prs: [1] }), 'prs_non_objet']];
    const rs = mauvais.map(([n, d]) => R(X, corps(X, A, { data: d })));
    t('F2A-Q26 · données à restaurer inexploitables (profil tableau / chaîne / nombre, `sessions` chaîne, `prs` tableau) : TOUTES refusées `donnees_structure_inexploitable` avec le motif, le compte est strictement intact', rs.every((r, i) => r.j.error === 'donnees_structure_inexploitable' && r.j.motif === mauvais[i][2]) && intact(X, A, g), rs.map((r) => r.j.error + ':' + r.j.motif)); }
  { // anciens formats LÉGITIMES : passent
    const X = neuf(); posseder(X, A, 2, SQ);
    const r1 = R(X, corps(X, A, { data: { email: A, profile: { name: 'Ancien' }, sessions: seances(0, 1, 'o') } }));      // ni `prs`
    const Y = neuf(); posseder(Y, B, 2, SQ);
    const r2 = R(Y, corps(Y, B, { data: { email: B, profile: { name: 'Ancien' }, sessions: null, prs: null } }));     // sessions / prs nuls
    t('F2A-Q27 · COMPATIBILITÉ : une ancienne sauvegarde sans `prs`, ou avec `sessions`/`prs` nuls, passe (« ok ») — les anciens formats légitimes ne sont pas refusés', r1.j.status === 'ok' && r2.j.status === 'ok', [r1.j, r2.j]);
    const Z = neuf(); Z.ctx.saveUserData_(A, { email: A, sessions: seances(0, 1, 'z') });          // compte vivant ancien : AUCUN `profile`
    const Z2 = neuf(); Z2.ctx.saveUserData_(A, { email: A, profile: null, sessions: seances(0, 1, 'z') });
    const Zl = L(Z, A), Z2l = L(Z2, A);
    t('F2A-Q28 · COMPATIBILITÉ : un compte vivant ancien SANS `profile` (ou `profile:null`) se lit normalement (`etat` rendu) — l\'absence n\'est pas une structure inexploitable', Zl.status === 'ok' && typeof Zl.etat === 'string' && Z2l.status === 'ok', [Zl.status, Z2l.status]); }
}

/** Une section qui PLANTE ne doit pas cacher les autres : le plantage est un rouge nommé, la suite est jouée. */
async function garde(nom, f, t) { try { await f(); } catch (e) { t('F2A-' + nom + '-PLANTAGE · la section ' + nom + ' s\'est arrêtée sur une erreur (ne prouve rien : les tests suivants de la section n\'ont pas tourné)', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } }
async function jouer(t) {
  console.log('\n═══ B-F2A. F2-A′ — fusion des séances par identifiant, zéro suppression implicite (le vrai Code.js) ═══');
  if (voulu('Z')) await garde('Z', () => sectionZ(t), t);
  if (voulu('A')) await garde('A', () => sectionA(t), t);
  if (voulu('B')) await garde('B', () => sectionB(t), t);
  if (voulu('C')) await garde('C', () => sectionC(t), t);
  if (voulu('D')) await garde('D', () => sectionD(t), t);
  if (voulu('E')) await garde('E', () => sectionE(t), t);
  if (voulu('G')) await garde('G', () => sectionG(t), t);
  if (voulu('H')) await garde('H', () => sectionH(t), t);
  if (voulu('F')) await garde('F', () => sectionF(t), t);
  if (voulu('U')) await garde('U', () => sectionU(t), t);
  if (voulu('S')) await garde('S', () => sectionS(t), t);
  if (voulu('M')) await garde('M', () => sectionM(t), t);
  if (voulu('P')) await garde('P', () => sectionP(t), t);
  if (voulu('Q')) await garde('Q', () => sectionQ(t), t);
}
module.exports = { jouer, seance, seances, sansId, modifie, attendu, verifier, ident };
