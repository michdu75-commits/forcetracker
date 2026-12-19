/* ═════════════════════════════════════════════════════════════════
   BANC M-19 · ÉTAPE 1 (06/12/2026) — LES COMPTES PEUVENT VIVRE SUR DRIVE ; LE RÉSERVOIR NE GARDE QU'UN POINTEUR (désactivé par défaut)
   Mandat : E24 §4 (stockage de secours) · docs/STOCKAGE-COMPTES.md E1-E5, C1-C10. Contrôle négatif : tools/mut_m19.py. Dix témoins T-M19-1 … T-M19-10 + T-M19-0 (le mode 0 ne change RIEN).

   CONDUIT : le VRAI `Code.js` (vm Node) par ses VRAIES portes (`doPost` : saveProfile, loadProfile, listUsers, nutBackupAudit, nutInventory, adminRestore ; `doGet` : gardienStats,
             setsCorrompus, compressStore, testGardeFou) et par les fonctions des travaux de nuit (`backupAllUserData_`, `supprimerCompteTest`) ; un DRIVE EN MÉMOIRE écrit ici, avec
             INJECTION DE PANNE à chaque écriture (avant l'écriture · au milieu d'une écriture : contenu tronqué) et SANS SUPPRESSION (toute tentative est comptée).
   OBSERVE : les propriétés (pointeurs ≤ 400 o), chaque fichier Drive (nom, dossier, contenu), le compte relu après chaque panne, les journaux, les réponses brutes.
   NE COUVRE PAS : le vrai Apps Script ni le vrai Drive (latences, quotas de lecture, cohérence d'écriture réelles : à MESURER à l'étape 2a — ce banc ne le dit pas), les vrais comptes (AUCUNE donnée
             réelle : adresses example.test), deux écritures SIMULTANÉES (le verrou du compte est celui de la route : éprouvé par `nut_sync02`), l'interface (rien ne change côté téléphone).
   ⛔⛔ DONNÉES INVENTÉES SEULEMENT. L'adresse fixe de `supprimerCompteTest` n'est JAMAIS recopiée ici : elle est lue dans la source par expression régulière.
   [!!] UN PLANTAGE N'EST PAS UN VERT : sortie 2 avec « 0 OK / 1 rouge ». Usage : node tools/banc_m19.js   ·   M19_SEULEMENT=0,2,8 (témoins)   ·   FT_RACINE=<arbre> (arbre muté ou « avant »)
   ═════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let ROOT = path.dirname(path.dirname(__dirname));   // l'arbre testé (le lanceur pose FT_RACINE ; le runner, son propre arbre)
const SECT = process.env.M19_SEULEMENT || '';
const voulu = (x) => !SECT || SECT.split(',').indexOf(String(x)) >= 0;

let t = null;   // posé par `tout` : le `t` du runner (préfixé) ou celui du lanceur
const mesure = (s) => console.log('  ··   MESURE ' + s);
const copie = (v) => JSON.parse(JSON.stringify(v));
const ALICE = 'alice@example.test', BOB = 'bob@example.test', CAROL = 'carol@example.test', DAVE = 'dave@example.test';
const HEX = (n) => crypto.randomBytes(n).toString('hex');
const sha = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

let P = null, CODE_BRUT = '';   // posés par `tout` (dépendent de l'arbre testé)

/* ───────────── UN DRIVE EN MÉMOIRE, avec panne à chaque écriture et AUCUNE suppression ───────────── */
function faireDrive() {
  const D = { dossiers: new Map(), fichiers: new Map(), n: 0, nEcr: 0, appels: 0, suppressions: 0, casser: null, tronquer: null, silencieux: null, lectureCassee: null, traceEcr: [] };
  const id = () => (D.idLong ? 'm19' + 'x'.repeat(130) : 'm19') + HEX(15);   // 33 caractères, comme un vrai identifiant Drive (`idLong` : un identifiant démesuré, pour le budget)
  const ecr = (op, nom) => {
    D.nEcr++; D.traceEcr.push(op + ':' + nom);
    if (D.casser && D.casser(D.nEcr, op, nom)) throw new Error('Drive indisponible (panne simulée n°' + D.nEcr + ') pour proprietaire-fictif@example.test');
  };
  const it = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  const F = (f) => ({
    getId: () => f.id, getName: () => f.nom,
    getBlob: () => { D.appels++; if (D.lectureCassee && D.lectureCassee(f.id)) throw new Error('lecture impossible'); const b = Buffer.from(f.contenu, 'utf8'); return { getDataAsString: () => b.toString('utf8'), getBytes: () => b }; },
    setContent: (c) => { D.appels++; ecr('setContent', f.nom); if (D.silencieux && D.silencieux(D.nEcr, 'setContent', f.nom)) { f.contenu = String(c).slice(0, Math.floor(String(c).length / 2)); return F(f); } if (D.tronquer && D.tronquer(D.nEcr, 'setContent', f.nom)) { f.contenu = String(c).slice(0, Math.floor(String(c).length / 2)); throw new Error('écriture interrompue'); } f.contenu = String(c); return F(f); },
    setTrashed: () => { D.suppressions++; },
  });
  const R = (d) => ({
    getId: () => d.id, getName: () => d.nom,
    getFoldersByName: (nm) => it([...D.dossiers.values()].filter((x) => x.parent === d.id && x.nom === nm).map(R)),
    createFolder: (nm) => { D.appels++; ecr('createFolder', nm); const n = { id: id(), nom: String(nm), parent: d.id }; D.dossiers.set(n.id, n); return R(n); },
    getFilesByName: (nm) => it([...D.fichiers.values()].filter((x) => x.dossier === d.id && x.nom === nm).map(F)),
    getFiles: () => it([...D.fichiers.values()].filter((x) => x.dossier === d.id).map(F)),
    createFile: (nom, contenu) => { D.appels++; ecr('createFile', nom); const f = { id: id(), nom: String(nom), dossier: d.id, contenu: String(contenu) }; D.fichiers.set(f.id, f);
      if (D.silencieux && D.silencieux(D.nEcr, 'createFile', String(nom))) { f.contenu = f.contenu.slice(0, Math.floor(f.contenu.length / 2)); return F(f); }
      if (D.tronquer && D.tronquer(D.nEcr, 'createFile', String(nom))) { f.contenu = f.contenu.slice(0, Math.floor(f.contenu.length / 2)); throw new Error('écriture interrompue'); } return F(f); },
    setTrashed: () => { D.suppressions++; },
  });
  D.DriveApp = {
    getFoldersByName: (nm) => it([...D.dossiers.values()].filter((x) => !x.parent && x.nom === nm).map(R)),
    createFolder: (nm) => { D.appels++; ecr('createFolder', nm); const n = { id: id(), nom: String(nm), parent: null }; D.dossiers.set(n.id, n); return R(n); },
    getFolderById: (i) => { const d = D.dossiers.get(i); if (!d) throw new Error('dossier introuvable'); return R(d); },
    getFileById: (i) => { const f = D.fichiers.get(i); if (!f) throw new Error('fichier introuvable'); return F(f); },
    getFilesByName: () => { throw new Error('DriveApp.getFilesByName : jamais utilisé par M-19'); },
  };
  D.racine = () => [...D.dossiers.values()].find((x) => !x.parent && x.nom === 'ft-comptes');
  D.dossiersDeComptes = () => D.racine() ? [...D.dossiers.values()].filter((x) => x.parent === D.racine().id) : [];
  D.fichiersDe = (dossierId) => [...D.fichiers.values()].filter((x) => x.dossier === dossierId);
  D.zero = () => { D.nEcr = 0; D.traceEcr = []; D.appels = 0; };
  return D;
}

/* ───────────── UN SERVEUR : le vrai Code.js (ou une autre version) + le Drive + le mode ───────────── */
function neuf(o) {
  o = o || {};
  const D = faireDrive();
  const X = P.serveur(Object.assign({}, o.serveur || {}, o.code ? { code: o.code } : {}));
  X.D = D;
  X.ctx.DriveApp = D.DriveApp;
  X.ctx.Utilities.computeHmacSha256Signature = (v, k) => [...crypto.createHmac('sha256', String(k)).update(String(v), 'utf8').digest()].map((x) => (x > 127 ? x - 256 : x));
  if (o.mode !== undefined && 'STOCKAGE_MODE_' in X.ctx) X.ctx.STOCKAGE_MODE_ = o.mode;
  X.props.ADMIN_TOKEN = 'admin-' + HEX(12);
  X.props.LECTURE_STRICTE = 'off';                  // soupape documentée du serveur : sans elle, `loadProfile` refuse un compte sans code perso (needsCode) et les témoins de lecture seraient VIDES
  X.mode = (m) => { X.ctx.STOCKAGE_MODE_ = m; };
  X.tok = () => X.props.IDEES_TOKEN2;
  return X;
}
/* Un compte inventé, santé comprise (`healthProfile`, `bloodTests` : champs de `_CHAMPS_SANTE_`). */
const compte = (email, n) => ({
  email, profile: { name: 'Nom' + n, age: 30 + n, bw: 70 + n, goal: 'muscle', healthProfile: { note: 'sante-fictive-' + n }, bloodTests: [{ date: '2026-01-0' + (1 + (n % 8)), ferritine: 50 + n }] },
  sessions: [1, 2, 3].map((k) => ({ id: 's' + n + '-' + k, date: '2026-0' + (1 + (k % 8)) + '-10', exs: [{ name: 'Squat', sets: [{ kg: 60 + k, reps: 5, done: true }] }] })),
  prs: { Squat: { rm1: 100 + n, kg: 80, reps: 6 } }, programmes: [], updatedAt: '2026-12-01T10:00:00.000Z',
});
const sansUid = (o) => { const c = copie(o || {}); delete c.uid; return c; };
const lire = (X, email) => { try { return X.ctx.loadUserData_(email); } catch (e) { return { ERREUR: String(e.message) }; } };
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const estPointeur = (v) => typeof v === 'string' && v.slice(0, 2) === 'P:';
const ptr = (X, email, g) => { const v = X.props[(g === 'h' ? 'h_' : 'u_') + email]; return estPointeur(v) ? JSON.parse(v.slice(2)) : null; };
const taille = (s) => Buffer.byteLength(String(s), 'utf8');
const lecture = (X, email) => sansUid(lire(X, email));
const sansAdresse = (s) => !/@/.test(String(s));
const PII = /example\.test/;

/* ═══════════════════════════ T-M19-0 · LE MODE 0 NE CHANGE RIEN ═══════════════════════════ */
function s0() {
  console.log('\n═══ T-M19-0 · STOCKAGE_MODE_ = 0 : le comportement est celui d\'AVANT, octet pour octet ═══');
  let avant = null;
  try { avant = require(path.join(ROOT, 'tests/parcours/m19_avant.js')); } catch (e) { avant = null; }
  t('T-M19-0a · le module des paires « avant M-19 » est présent', !!avant, 'tests/parcours/m19_avant.js absent');
  if (!avant) return;
  /* F2-B (19/12) : le serveur d'avant M-19 est reconstruit APRÈS avoir retiré les six morceaux de F2-B (sinon leurs repères voisins bougent). */
  const sansF2B = require(path.join(ROOT, 'tests/parcours/f2b_avant.js')).retablirF2B(P.preparerCode(CODE_BRUT));
  const rev = sansF2B === null ? null : avant.retablirM19(sansF2B);
  t('T-M19-0b · les paires de rétablissement sont EXACTES (le Code.js d\'avant reconstruit = l\'empreinte enregistrée)', rev !== null && sha(rev) === avant.EMPREINTE_AVANT, 'empreinte=' + (rev === null ? 'repères F2-B introuvables' : sha(rev).slice(0, 12)));
  if (rev === null || sha(rev) !== avant.EMPREINTE_AVANT) return;
  const A = neuf({}), B = neuf({ code: rev });                 // A = le serveur TEL QUE LIVRÉ (aucun mode imposé par le banc : sinon la constante livrée ne serait jamais lue)
  t('T-M19-0c · la constante du mode vaut 0 dans le Code.js livré', A.ctx.STOCKAGE_MODE_ === 0, 'STOCKAGE_MODE_=' + A.ctx.STOCKAGE_MODE_);
  const suite = (X) => {
    [ALICE, BOB].forEach((e, i) => { X.ctx.saveUserData_(e, copie(compte(e, i + 1))); });
    const c = compte(ALICE, 1); c.sessions.push({ id: 's-new', date: '2026-12-02', exs: [] }); c.profile.bloodTests.push({ date: '2026-12-02', ferritine: 61 });
    X.ctx.saveUserData_(ALICE, c);
    return [ALICE, BOB].map((e) => X.ctx.loadUserData_(e));
  };
  const ra = suite(A), rb = suite(B);
  t('T-M19-0d · mêmes comptes lus', egal(ra, rb));
  const clefs = (X) => Object.keys(X.props).filter((k) => /^(u_|h_)/.test(k)).sort();
  t('T-M19-0e · mêmes propriétés u_ / h_ : mêmes clés, mêmes VALEURS octet pour octet',
    egal(clefs(A), clefs(B)) && clefs(A).every((k) => A.props[k] === B.props[k]), clefs(A).join(','));
  t('T-M19-0f · aucune propriété M-19 créée (pointeur, registre, secret, compteurs) et AUCUN appel à Drive', !Object.keys(A.props).some((k) => /^M19_|^COMPTES_SUPPRIMES$/.test(k)) && A.D.appels === 0 && A.D.dossiers.size === 0,
    'appelsDrive=' + A.D.appels);
  t('T-M19-0g · aucun champ `uid` dans les comptes écrits (mode 0)', !/"uid"/.test(A.ctx._unpackUser_(A.props['u_' + ALICE])));
}

/* ═══════════════════════════ T-M19-1 · ALLER-RETOUR OCTET POUR OCTET ═══════════════════════════ */
function t1() {
  console.log('\n═══ T-M19-1 · aller-retour réservoir → Drive → réservoir : contenu identique (santé comprise) ═══');
  const A = neuf({ mode: 0 }), X = neuf({ mode: 0 });
  A.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const rAvant = lire(A, ALICE), uAvant = A.ctx._unpackUser_(A.props['u_' + ALICE]), hAvant = A.ctx._unpackUser_(A.props['h_' + ALICE]);
  X.mode(2);
  X.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const pu = ptr(X, ALICE, 'u'), ph = ptr(X, ALICE, 'h');
  t('T-M19-1a · en mode 2, `u_` et `h_` sont des POINTEURS (≤ 400 octets) — le réservoir ne garde plus le compte', !!pu && !!ph && taille(X.props['u_' + ALICE]) <= 400 && taille(X.props['h_' + ALICE]) <= 400,
    'u=' + taille(X.props['u_' + ALICE]) + ' h=' + taille(X.props['h_' + ALICE]));
  t('T-M19-1b · le compte se RELIT à l\'identique (hors `uid`) : séances, records, santé', egal(sansUid(lire(X, ALICE)), sansUid(rAvant)));
  t('T-M19-1c · le contenu relu de `u_` et de `h_` est IDENTIQUE à celui du réservoir d\'avant (hors `uid`)',
    egal(sansUid(JSON.parse(X.ctx._unpackUser_(X.props['u_' + ALICE]))), sansUid(JSON.parse(uAvant))) && egal(JSON.parse(X.ctx._unpackUser_(X.props['h_' + ALICE])), JSON.parse(hAvant)));
  const f = X.D.fichiersDe(pu.d).map((x) => JSON.parse(x.contenu)).filter((o) => o.genre === 'u');
  t('T-M19-1d · deux copies COURANTES du compte, chacune avec la version, l\'`uid` et l\'empreinte du pointeur', pu.c.length === 2 && f.length >= 2 && f.every((o) => o.uid === pu.u && o.empreinte === pu.h && sha(o.corps) === pu.h),
    'copies=' + f.length);
  const corps = JSON.parse(X.D.fichiers.get(pu.c[0]).contenu).corps;
  t('T-M19-1e · le corps de la copie est exactement la valeur qu\'aurait gardée le réservoir (JSON ou `GZ:`) — un seul format', corps === X.ctx._packUser_(JSON.stringify(JSON.parse(X.ctx._unpackUser_(corps)))) || corps === X.ctx._unpackUser_(corps));
  // le retour (migration inverse, UN compte)
  const r = X.ctx._m19Rapatrier_(ALICE);
  t('T-M19-1f · MIGRATION INVERSE : `u_` et `h_` redeviennent des valeurs du réservoir, vérifiées par relecture', r.u === true && r.h === true && !estPointeur(X.props['u_' + ALICE]) && !estPointeur(X.props['h_' + ALICE]));
  t('T-M19-1g · … et le compte relu est IDENTIQUE à celui d\'avant (hors `uid`)', egal(sansUid(lire(X, ALICE)), sansUid(rAvant)));
  t('T-M19-1h · … et les fichiers de Drive sont RESTÉS (aucune suppression : une migration inverse se rejoue)', X.D.suppressions === 0 && X.D.fichiersDe(pu.d).length >= 3, 'suppressions=' + X.D.suppressions);
  // une copie illisible : le rapatriement refuse et ne remplace RIEN
  const Y = neuf({ mode: 2 });
  Y.ctx.saveUserData_(BOB, copie(compte(BOB, 2)));
  const p2 = ptr(Y, BOB, 'u'); const avantVal = Y.props['u_' + BOB];
  p2.c.forEach((i) => { Y.D.fichiers.get(i).contenu = '{illisible'; });
  let leve = null; try { Y.ctx._m19Rapatrier_(BOB); } catch (e) { leve = String(e.message); }
  const sur = (f) => { try { return f(); } catch (e) { return { j: { status: 'EXCEPTION ' + String(e && e.message).slice(0, 40) } }; } };   // une exception qui sort de la route est un ROUGE de ce témoin, jamais un plantage du banc
  const lj = sur(() => Y.get({ action: 'loadProfile', email: BOB })), lp = sur(() => Y.post({ action: 'loadProfile', email: BOB })), pj = Y.props['u_' + BOB], fj = [...Y.D.fichiers.values()].map((f) => f.contenu).join('|');
  const ej = Y.post({ action: 'saveProfile', email: BOB, name: 'Intrus', bw: 1, age: 20, goal: 'muscle', sessions: [{ id: 'x', date: '2026-12-02', exs: [] }], prs: {}, badges: {} });
  t('⭐⭐ T-M19-1j · pointeur dont les DEUX copies sont illisibles : `loadProfile` (GET ET POST) répond une erreur propre — jamais « compte absent », jamais une exception —, `saveProfile` ne recrée RIEN par-dessus (le pointeur et les fichiers sont intacts)', lj.j.status === 'error' && lp.j.status === 'error' && ej.j.status !== 'ok' && Y.props['u_' + BOB] === pj && [...Y.D.fichiers.values()].map((f) => f.contenu).join('|') === fj, 'loadProfile GET=' + lj.j.status + ' POST=' + lp.j.status + ' saveProfile=' + ej.j.status);
  t('T-M19-1i · copies illisibles : le rapatriement REFUSE (M19_ILLISIBLE) et le pointeur reste tel quel', leve === 'M19_ILLISIBLE' && Y.props['u_' + BOB] === avantVal, 'erreur=' + leve);
}

/* ═══════════════════════════ T-M19-2 · PANNE À CHAQUE ÉTAPE : RIEN PERDU, RIEN EN DOUBLE, JAMAIS UNE VERSION PLUS ANCIENNE ═══════════════════════════ */
function t2() {
  console.log('\n═══ T-M19-2 · une panne simulée à CHAQUE écriture (avant · au milieu) : le compte reste lisible, jamais plus ancien que la dernière écriture validée ═══');
  const versions = (n) => { const c = compte(ALICE, 1); c.sessions.push({ id: 'v' + n, date: '2026-12-0' + n, exs: [] }); c.profile.bw = 70 + n; c.profile.healthProfile = { note: 'sante-fictive-v' + n }; return c; };
  const base = () => {                                               // un compte déjà passé 3 fois (la rotation est installée : 3 fichiers par genre)
    const X = neuf({ mode: 2 });
    for (let n = 1; n <= 3; n++) X.ctx.saveUserData_(ALICE, copie(versions(n)));
    return X;
  };
  const ref = base();
  ref.D.zero(); ref.ctx.saveUserData_(ALICE, copie(versions(4)));
  const nEtapes = ref.D.nEcr;
  mesure('écritures Drive par enregistrement (santé + compte) = ' + nEtapes + ' · appels Drive (lectures et écritures) = ' + ref.D.appels);
  t('T-M19-2a · le banc couvre toutes les étapes (≥ 4 écritures par enregistrement)', nEtapes >= 4, 'étapes=' + nEtapes);
  const v3 = sansUid(versions(3)), v4 = sansUid(versions(4));
  const mixte = copie(v3); mixte.profile.healthProfile = copie(v4.profile.healthProfile);   // `h_` (écrit en premier) est passé à v4, `u_` pas encore : la santé est PLUS RÉCENTE, jamais plus ancienne (ordre voulu depuis le 01/09)
  let pires = [], tousOk = true, doublons = 0, plusAncien = 0, illisibles = 0;
  ['avant', 'milieu'].forEach((variante) => {
    for (let k = 1; k <= nEtapes; k++) {
      const X = base();
      X.D.zero();
      X.D.casser = (n) => variante === 'avant' && n === k;
      X.D.tronquer = (n) => variante === 'milieu' && n === k;
      if (variante === 'milieu') X.D.casser = (n) => n === k;       // une écriture interrompue lève aussi
      if (variante === 'milieu') { X.D.casser = null; }
      let a = null; try { X.ctx.saveUserData_(ALICE, copie(versions(4))); a = 'ok'; } catch (e) { a = 'panne'; }
      X.D.casser = null; X.D.tronquer = null;
      const lu = lire(X, ALICE);
      const lec = sansUid(lu);
      if (lu && lu.ERREUR) illisibles++;
      else if (a === 'ok' ? !egal(lec, v4) : !(egal(lec, v3) || egal(lec, v4) || egal(lec, mixte))) { plusAncien++; pires.push(variante + '@' + k + ':' + a); }
      const cles = Object.keys(X.props).filter((x) => x === 'u_' + ALICE || x === 'h_' + ALICE);
      if (cles.length !== 2 || X.D.dossiersDeComptes().length !== 1) doublons++;
      // le compte doit pouvoir être ré-écrit ensuite (aucune panne ne le bloque) et le relire
      try { X.ctx.saveUserData_(ALICE, copie(versions(5))); } catch (e) { tousOk = false; pires.push('reprise@' + variante + k); }
      if (!egal(lecture(X, ALICE), sansUid(versions(5)))) { tousOk = false; pires.push('relecture5@' + variante + k); }
    }
  });
  t('⭐⭐ T-M19-2b · après une panne à chaque étape : le compte se RELIT toujours (jamais « illisible »)', illisibles === 0, 'illisibles=' + illisibles + ' ' + pires.slice(0, 4).join(' '));
  t('⭐⭐ T-M19-2c · … et vaut la version d\'avant, la nouvelle, ou (panne entre `h_` et `u_`) l\'ancien compte avec la santé NOUVELLE — JAMAIS une version plus ancienne que la dernière écriture validée', plusAncien === 0, 'écarts=' + plusAncien + ' ' + pires.slice(0, 4).join(' '));
  t('T-M19-2d · … sans doublon (une seule clé `u_`, une seule `h_`, un seul dossier par compte)', doublons === 0, 'doublons=' + doublons);
  t('T-M19-2e · … et l\'enregistrement suivant réussit et se relit (aucune panne ne bloque un compte)', tousOk, pires.slice(0, 4).join(' '));
  // une panne sur le COMMIT (l'écriture du pointeur) : l'ancien pointeur reste, ses copies sont intactes
  let go = false;
  const Z3 = neuf({ mode: 2, serveur: { panne: (k) => k === 'u_' + ALICE && go } });
  for (let n = 1; n <= 3; n++) Z3.ctx.saveUserData_(ALICE, copie(versions(n)));
  go = true; let panne = false; try { Z3.ctx.saveUserData_(ALICE, copie(versions(4))); } catch (e) { panne = true; }
  go = false;
  t('⭐ T-M19-2f · le commit (écriture du pointeur) échoue : l\'enregistrement signale l\'échec, et la version précédente (santé nouvelle comprise : `h_` passe avant `u_`) se relit intacte', panne && (egal(lecture(Z3, ALICE), v3) || egal(lecture(Z3, ALICE), mixte)), 'panne=' + panne);
  go = true; try { Z3.ctx.saveUserData_(ALICE, copie(versions(4))); } catch (e) { /* 2ᵉ échec de suite */ } go = false;
  Z3.ctx.saveUserData_(ALICE, copie(versions(5)));
  t('⭐ T-M19-2f2 · … deux échecs de commit de suite ne mangent aucune copie : l\'enregistrement suivant réussit et se relit', egal(lecture(Z3, ALICE), sansUid(versions(5))));
  t('T-M19-2g · AUCUNE suppression côté Drive, dans tous les scénarios de panne', ref.D.suppressions === 0 && Z3.D.suppressions === 0);
  // une relecture qui ne rend pas ce qui a été écrit (fichier tronqué) : l'écriture est refusée
  const T = base(); T.D.zero(); T.D.silencieux = (n) => n === 3;
  let refus = null; try { T.ctx.saveUserData_(ALICE, copie(versions(4))); } catch (e) { refus = String(e.message); }
  T.D.silencieux = null;
  t('T-M19-2h · une copie que Drive a écrite SANS erreur mais qui se relit DIFFÉREMMENT (tronquée en silence) est refusée (rien n\'est « validé »), et le compte reste lisible', refus !== null && (egal(lecture(T, ALICE), v3) || egal(lecture(T, ALICE), mixte)), 'refus=' + refus);
}

/* ═══════════════════════════ T-M19-3 · ISOLATION ENTRE COMPTES ═══════════════════════════ */
function t3() {
  console.log('\n═══ T-M19-3 · isolation : un dossier par compte, aucune adresse dans un nom, aucun compte ne peut écrire chez un autre ═══');
  const X = neuf({ mode: 2 });
  [ALICE, BOB, CAROL].forEach((e, i) => { X.ctx.saveUserData_(e, copie(compte(e, i + 1))); X.ctx.saveUserData_(e, copie(compte(e, i + 1))); });
  const pa = ptr(X, ALICE, 'u'), pb = ptr(X, BOB, 'u'), pc = ptr(X, CAROL, 'u');
  t('T-M19-3a · trois comptes → trois dossiers distincts, trois `uid` distincts', X.D.dossiersDeComptes().length === 3 && new Set([pa.u, pb.u, pc.u]).size === 3 && new Set([pa.d, pb.d, pc.d]).size === 3);
  const fa = X.D.fichiersDe(pa.d).map((x) => x.id), fb = X.D.fichiersDe(pb.d).map((x) => x.id);
  t('T-M19-3b · aucun fichier d\'un compte n\'est dans le dossier d\'un autre ; un pointeur ne désigne que SES fichiers', pa.c.concat(pa.l ? [pa.l] : []).every((i) => fa.includes(i)) && pa.c.every((i) => !fb.includes(i)));
  const noms = [...X.D.dossiers.values()].map((d) => d.nom).concat([...X.D.fichiers.values()].map((f) => f.nom));
  t('T-M19-3c · AUCUNE adresse (ni partie d\'adresse) dans un nom de dossier ou de fichier', noms.every((n) => !/@|example|alice|bob|carol/i.test(n)), noms.filter((n) => /@|example|alice|bob|carol/i.test(n)).join(','));
  t('T-M19-3d · l\'`uid` n\'est pas dérivé de l\'adresse (jamais un hachage de l\'adresse)', ![ALICE, BOB, CAROL].some((e) => [pa.u, pb.u, pc.u].some((u) => u === sha(e).slice(0, 40) || u === sha(e.toLowerCase()).slice(0, 40))));
  t('T-M19-3e · le dossier racine n\'est JAMAIS le dossier des sauvegardes', X.D.racine() && X.D.racine().nom === 'ft-comptes' && ![...X.D.dossiers.values()].some((d) => d.nom === 'ForceTracker-Backups'));
  // ⛔ un envoi qui PORTE l'`uid` d'un autre compte n'écrit pas chez lui
  const avantB = X.D.fichiersDe(pb.d).map((x) => x.contenu).join('|');
  const attaque = compte(ALICE, 1); attaque.uid = pb.u; attaque.profile.bw = 99;
  try { X.ctx.saveUserData_(ALICE, attaque); } catch (e) { /* un refus est permis ; une ÉCRITURE chez Bob ne l'est pas */ }
  const att2 = compte(DAVE, 4); att2.uid = pb.u;      // un compte NEUF (aucun pointeur ne le retient) qui porte l'uid de Bob
  try { X.ctx.saveUserData_(DAVE, att2); } catch (e) { /* idem */ }
  t('⭐ T-M19-3f · un envoi (compte existant OU compte neuf) qui porte l\'`uid` de Bob n\'écrit RIEN dans le dossier de Bob, et l\'`uid` d\'Alice ne change pas',
    X.D.fichiersDe(pb.d).map((x) => x.contenu).join('|') === avantB && X.D.fichiersDe(pb.d).length === fb.length && ptr(X, ALICE, 'u').u === pa.u && JSON.parse(X.ctx._unpackUser_(X.props['u_' + ALICE])).uid === pa.u
      && (!X.props['u_' + DAVE] || ptr(X, DAVE, 'u').u !== pb.u));
  // en mode ombre aussi (les copies d'ombre portent un NOM : un uid imposé les écraserait)
  const Y = neuf({ mode: 1 });
  Y.ctx.saveUserData_(BOB, copie(compte(BOB, 2)));
  const uidB = JSON.parse(Y.ctx._unpackUser_(Y.props['u_' + BOB])).uid;
  const avantYB = Y.D.fichiersDe(Y.D.dossiersDeComptes()[0].id).map((x) => x.contenu).join('|');
  const att = compte(ALICE, 1); att.uid = uidB; Y.ctx.saveUserData_(ALICE, att);
  t('⭐ T-M19-3g · MODE OMBRE : un envoi qui porte l\'`uid` d\'un autre compte n\'écrase pas sa copie d\'ombre', Y.D.fichiersDe(Y.D.dossiersDeComptes().find((d) => d.nom === uidB).id).map((x) => x.contenu).join('|') === avantYB && Y.D.dossiersDeComptes().length === 2);
  // un `h_` qui porte l'`uid` d'un AUTRE compte : l'écriture est REFUSÉE (M19_UID_DIFFERENT), rien n'est écrit
  const W = neuf({ mode: 2 });
  W.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); W.ctx.saveUserData_(BOB, copie(compte(BOB, 2)));
  W.props['h_' + ALICE] = W.props['h_' + BOB];
  const uW = W.props['u_' + ALICE], nW = W.D.fichiers.size; let eW = null;
  try { W.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); } catch (e) { eW = e.message; }
  t('⭐ T-M19-3i · un pointeur `h_` qui porte l\'`uid` d\'un AUTRE compte fait REFUSER l\'écriture (M19_UID_DIFFERENT) : aucune écriture dans le dossier de l\'autre, `u_` intact', eW === 'M19_UID_DIFFERENT' && W.props['u_' + ALICE] === uW, 'erreur=' + eW);
  // un pointeur ne se mélange pas : deux comptes dont les pointeurs sont échangés → refus (uid différent)
  const Z = neuf({ mode: 2 });
  Z.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); Z.ctx.saveUserData_(BOB, copie(compte(BOB, 2)));
  const ua = Z.props['u_' + ALICE]; Z.props['u_' + ALICE] = Z.props['u_' + BOB]; Z.props['u_' + BOB] = ua;
  const lu = lire(Z, ALICE);
  t('T-M19-3h · LIMITE CONNUE (mesurée) : deux pointeurs échangés dans le réservoir ne sont PAS détectés à la lecture (le pointeur porte l\'`uid`, pas l\'adresse) — la lecture rend le compte désigné par le pointeur ; seule une corruption à la main du réservoir peut le faire, aucune route ne le peut',
    lu && !lu.ERREUR && lu.email === BOB);
}

/* ═══════════════════════════ T-M19-4 · LE LECTEUR CENTRAL : AUCUN ACCÈS DIRECT À `u_` / `h_` ═══════════════════════════ */
function t4() {
  console.log('\n═══ T-M19-4 · aucun accès direct à u_ / h_ en dehors du lecteur central : les 9 portes donnent les mêmes résultats en mode 0 et en mode 2 ═══');
  // ── (a) statique : toute LECTURE directe de la valeur d'un compte est classée, nommément ──
  const src = CODE_BRUT; const lignes = src.split('\n');
  const AUTORISES = { loadUserData_: 2, saveUserData_: 2, _etatCompteLire_: 2, _m19UidStocke_: 1, handleAdminRestore_: 3, _m19MarquerSupprime_: 1 };
  const trouves = {}; let fn = '(haut)';
  lignes.forEach((l) => {
    const m = l.match(/^function\s+(\w+)/); if (m) fn = m[1];
    const direct = (l.match(/getProperty\((userKey_|santeKey_)\(/g) || []).length + (l.match(/setProperty\((userKey_|santeKey_)\(/g) || []).length;
    if (direct && !/^\s*(\/\/|\*)/.test(l)) trouves[fn] = (trouves[fn] || 0) + direct;
  });
  const inconnus = Object.keys(trouves).filter((f) => !(f in AUTORISES));
  t('⭐ T-M19-4a · CHAQUE accès direct à la valeur d\'un compte (getProperty/setProperty sur u_/h_) est dans une fonction CLASSÉE ; un nouvel accès non classé ferait rougir ce témoin', inconnus.length === 0, 'non classés : ' + inconnus.join(', '));
  const trop = Object.keys(AUTORISES).filter((f) => (trouves[f] || 0) > AUTORISES[f]);
  t('T-M19-4b · … et le nombre d\'accès par fonction classée n\'augmente pas en silence', trop.length === 0, 'plus nombreux : ' + trop.join(', '));
  // ── (b) comportemental : les portes lisent le même monde que le compte soit au réservoir ou sur Drive ──
  const comptes = [ALICE, BOB, CAROL];
  const monde = (mode) => {
    const X = neuf({ mode: 0 });
    comptes.forEach((e, i) => { const c = compte(e, i + 1); c.profile.gardienStats = { retro: { messages: 3 + i } }; X.ctx.saveUserData_(e, c); });
    X.mode(mode);
    if (mode === 2) comptes.forEach((e, i) => { const c = compte(e, i + 1); c.profile.gardienStats = { retro: { messages: 3 + i } }; X.ctx.saveUserData_(e, c); });
    return X;
  };
  const X0 = monde(0), X2 = monde(2);
  t('T-M19-4c · le monde en mode 2 est bien en pointeurs, celui du mode 0 non', comptes.every((e) => estPointeur(X2.props['u_' + e]) && !estPointeur(X0.props['u_' + e])));
  const norm = (txt) => String(txt).replace(/"uid":"[0-9a-f]{40}",?/g, '').replace(/,\}/g, '}');
  const portes = [
    ['gardienStats', (X) => X.get({ action: 'gardienStats', token: X.tok() }).t],
    ['setsCorrompus', (X) => X.get({ action: 'setsCorrompus', token: X.tok() }).t],
    ['nutBackupAudit', (X) => { const r = X.post({ action: 'nutBackupAudit', token: X.tok() }); return JSON.stringify({ s: r.j.status, c: r.j.comparaison }); }],
    ['nutInventory', (X) => { const r = X.post({ action: 'nutInventory', token: X.tok() }); return JSON.stringify({ s: r.j.status, n: r.j.comptes, t: r.j.totaux, x: Object.keys(r.j).sort() }); }],
    ['listUsers', (X) => X.post({ action: 'listUsers', adminToken: X.props.ADMIN_TOKEN }).t],
    ['testGardeFou', (X) => { const r = X.get({ action: 'testGardeFou', token: X.tok() }); return JSON.stringify({ s: r.j.status }); }],
    ['_etatCompteLire_', (X) => JSON.stringify(comptes.map((e) => { const o = X.ctx._etatCompteLire_(e); return { u: sansUid(o.u), h: o.h, erreur: o.erreur }; }))],
    ['backupAllUserData_', (X) => { X.ctx.backupAllUserData_(); const f = [...X.D.fichiers.values()].filter((x) => /^backup-/.test(x.nom)).pop();
      if (!f) return 'AUCUNE SAUVEGARDE'; const o = JSON.parse(f.contenu); return JSON.stringify({ n: o.user_count, att: o.user_count_attendu, e: o.erreurs, u: o.users.map((u) => ({ d: sansUid(u.data), s: u.sante })).sort((a, b) => String(a.d.email) < String(b.d.email) ? -1 : 1) }); }],
  ];
  // le dossier des sauvegardes du harnais est un dossier simple : donner à la double un dossier de sauvegardes nommé
  portes.forEach(([nom, f]) => {
    let a, b;
    try { a = norm(f(X0)); } catch (e) { a = 'PLANTE ' + e.message; }
    try { b = norm(f(X2)); } catch (e) { b = 'PLANTE ' + e.message; }
    t('⭐ T-M19-4d · porte « ' + nom + ' » : même résultat en mode 0 (réservoir) et en mode 2 (Drive)', a === b && !/^PLANTE|AUCUNE SAUVEGARDE/.test(a), 'mode0=' + a.slice(0, 120) + ' | mode2=' + b.slice(0, 120));
  });
  // compressStore : ne touche JAMAIS un pointeur
  const avant = comptes.map((e) => X2.props['u_' + e]).join('|');
  const r = X2.get({ action: 'compressStore', token: X2.tok() });
  t('⭐ T-M19-4e · « compressStore » ne recompresse jamais un pointeur : les valeurs `u_` restent des pointeurs identiques et les comptes se relisent', comptes.map((e) => X2.props['u_' + e]).join('|') === avant && comptes.every((e) => !lire(X2, e).ERREUR) && r.j.status === 'ok', r.t.slice(0, 120));
  // supprimerCompteTest : l'adresse fixe est lue dans la source, jamais tapée ici
  const m = CODE_BRUT.match(/function supprimerCompteTest\(\)\s*\{\s*var CIBLE = '([^']+)'/);
  t('T-M19-4f · l\'adresse fixe de « supprimerCompteTest » est retrouvée dans la source (jamais recopiée dans ce banc)', !!m);
  if (m) {
    [0, 2].forEach((mode) => {
      const X = neuf({ mode }); X.ctx.saveUserData_(m[1], copie(compte(m[1], 4))); if (mode === 2) X.ctx.saveUserData_(m[1], copie(compte(m[1], 4)));
      const msg = X.ctx.supprimerCompteTest();
      t('T-M19-4g · « supprimerCompteTest » en mode ' + mode + ' : `u_` et `h_` du compte de test sont supprimés, rien ne reste', X.props['u_' + m[1]] === undefined && X.props['h_' + m[1]] === undefined && /plus rien ne subsiste/.test(msg) && X.D.suppressions === 0, msg.replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 140));
    });
  }
}

/* ═══════════════════════════ T-M19-5 · LA SAUVEGARDE GARDE SON FORMAT ET SE RESTAURE ═══════════════════════════ */
function t5() {
  console.log('\n═══ T-M19-5 · la sauvegarde nocturne garde son format en mode 2 et se restaure par adminRestore ═══');
  const X0 = neuf({ mode: 0 }), X2 = neuf({ mode: 2 });
  X0.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); X2.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const sauv = (X) => { X.ctx.backupAllUserData_(); const f = [...X.D.fichiers.values()].filter((x) => /^backup-/.test(x.nom)).pop(); return f ? JSON.parse(f.contenu) : null; };
  const b0 = sauv(X0), b2 = sauv(X2);
  t('T-M19-5a · le fichier de sauvegarde existe dans les deux modes', !!b0 && !!b2);
  if (!b0 || !b2) return;
  t('T-M19-5b · MÊMES clés au sommet (backed_up_at, user_count, user_count_attendu, erreurs, users) et mêmes nombres', egal(Object.keys(b0).sort(), Object.keys(b2).sort()) && b2.user_count === 1 && b2.user_count_attendu === 1 && b2.erreurs.length === 0);
  t('T-M19-5c · MÊMES comptes (`data`) et MÊME santé (`sante`) — le compte y est COMPLET, pas un pointeur', egal(sansUid(b0.users[0].data), sansUid(b2.users[0].data)) && egal(b0.users[0].sante, b2.users[0].sante) && !JSON.stringify(b2).includes('"P:'));
  // restauration par la VRAIE route
  const Y = neuf({ mode: 2 });
  const u = b2.users[0];
  const etat = (X) => X.post({ action: 'adminReadAccount', adminToken: X.props.ADMIN_TOKEN, email: ALICE }).j.etat;
  const corps = { action: 'adminRestore', adminToken: Y.props.ADMIN_TOKEN, email: ALICE, sourceEmail: ALICE, data: copie(u.data), sante: copie(u.sante), etatAttendu: etat(Y) };
  const r = Y.post(corps);
  const restaure = lecture(Y, ALICE);
  const attendu = sansUid(compte(ALICE, 1)); const diff = Object.keys(Object.assign({}, restaure, attendu)).filter((k) => !egal(restaure[k], attendu[k]));
  const sansHorodatage = (o) => { const c = copie(o); delete c.updatedAt; return c; };
  t('⭐ T-M19-5d · adminRestore (vraie route) restaure le compte sur un serveur en mode 2 : réponse ok, compte relu identique à celui d\'origine', r.j.status === 'ok' && egal(sansHorodatage(restaure), sansHorodatage(attendu)), 'champs différents : ' + diff.join(',') + ' · ' + r.t.slice(0, 200));
  t('T-M19-5e · … et le compte restauré vit sur Drive (pointeur), `uid` attribué', estPointeur(Y.props['u_' + ALICE]) && !!ptr(Y, ALICE, 'u').u);
  // l'échec partiel de adminRestore rétablit `h_` : le rétablissement ne casse pas un pointeur
  const Z = neuf({ mode: 2 });
  Z.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const hAvant = Z.props['h_' + ALICE], v1 = sansUid(compte(ALICE, 1));
  Z.D.casser = (n, op, nom) => { const d = Z.D.traceEcr.filter((x) => /-u-/.test(x)).length; return /-u-/.test(nom) && d >= 1 && false; };
  Z.D.casser = null;
  const Zp = neuf({ mode: 2, serveur: { panne: (k) => k === 'u_' + ALICE && Zp && Zp.go } });
  Zp.go = false; Zp.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const hZ = Zp.props['h_' + ALICE]; Zp.go = true;
  const modif = copie(u.data); modif.profile.bw = 123; const santeNeuve = copie(u.sante); santeNeuve.healthProfile = { note: 'sante-restauree' }; Zp.go = false; const etatZp = etat(Zp); Zp.go = true;
  const r2 = Zp.post({ action: 'adminRestore', adminToken: Zp.props.ADMIN_TOKEN, email: ALICE, sourceEmail: ALICE, data: modif, sante: santeNeuve, etatAttendu: etatZp });
  Zp.go = false;
  t('⭐ T-M19-5f · restauration dont l\'écriture de `u_` échoue : erreur dite (jamais « ok »), la santé est RÉTABLIE et le compte se relit tel qu\'avant', r2.j.status === 'error' && egal(lecture(Zp, ALICE), v1) && !lire(Zp, ALICE).ERREUR, r2.t.slice(0, 200));
  t('T-M19-5g · … le pointeur `h_` rétabli désigne toujours une copie lisible', (() => { const p = ptr(Zp, ALICE, 'h'); return !!p && p.c.some((i) => { try { return JSON.parse(Zp.D.fichiers.get(i).contenu).empreinte === p.h; } catch (e) { return false; } }); })());
}

/* ═══════════════════════════ T-M19-6 · L'OMBRE : AUCUNE RÉPONSE NE DÉPEND DE LA COPIE DRIVE ═══════════════════════════ */
function t6() {
  console.log('\n═══ T-M19-6 · mode 1 (ombre) : on écrit une copie sur Drive, on ne la LIT jamais pour répondre ═══');
  const suite = (X) => {
    X.post({ action: 'saveProfile', email: ALICE, name: 'Alice', bw: 70, age: 30, goal: 'muscle', sessions: [{ id: 's1', date: '2026-12-01', exs: [] }], prs: {}, badges: {} });
    X.post({ action: 'saveProfile', email: BOB, name: 'Bob', bw: 80, age: 40, goal: 'force', sessions: [{ id: 'b1', date: '2026-12-01', exs: [] }], prs: {}, badges: {} });
    return [ALICE, BOB].map((e) => X.get({ action: 'loadProfile', email: e }).t);
  };
  const A = neuf({ mode: 0 }), B = neuf({ mode: 1 });
  const ra = suite(A), rb = suite(B);
  const norm = (s) => s.replace(/"uid":"[0-9a-f]{40}",?/g, '');
  t('T-M19-6a · mêmes réponses de `loadProfile` en mode 1 qu\'en mode 0 (hors `uid`) — et ce sont de VRAIES réponses (status ok, le nom du compte), pas deux refus identiques', ra.map(norm).join('|') === rb.map(norm).join('|') && rb.every((x) => /"status":"ok"/.test(x)) && /"name":"Alice"/.test(rb[0]), rb[0].slice(0, 100));
  t('T-M19-6b · le réservoir reste la VÉRITÉ : `u_` n\'est pas un pointeur, et vaut le compte', !estPointeur(B.props['u_' + ALICE]) && lire(B, ALICE).profile.name === 'Alice');
  const d = B.D.dossiersDeComptes();
  t('T-M19-6c · l\'ombre est écrite : un dossier par compte, deux copies (A et B) par genre, chacune relue', d.length === 2 && d.every((x) => B.D.fichiersDe(x.id).filter((f) => /-ombre-[AB]$/.test(f.nom)).length >= 2));
  // ⛔ ne JAMAIS lire l'ombre pour répondre : on la REMPLACE par une copie VALIDE mais différente, puis on la corrompt, on casse Drive — rien ne change
  [...B.D.fichiers.values()].filter((f) => /-u-ombre-/.test(f.nom)).forEach((f) => { const o = JSON.parse(f.contenu), c = JSON.parse(B.ctx._unpackUser_(o.corps)); c.profile.name = 'OMBRE-LUE'; const nc = JSON.stringify(c); f.contenu = JSON.stringify({ uid: o.uid, genre: 'u', version: 0, empreinte: sha(nc), corps: nc }); });
  const rbV = [ALICE, BOB].map((e) => B.get({ action: 'loadProfile', email: e }).t);
  t('⭐⭐ T-M19-6d1 · une copie d\'ombre VALIDE mais différente (un autre nom) ne change AUCUNE réponse : la copie n\'est jamais lue', rbV.map(norm).join('|') === rb.map(norm).join('|') && !/OMBRE-LUE/.test(rbV.join('')));
  [...B.D.fichiers.values()].forEach((f) => { f.contenu = '{corrompu'; });
  B.D.lectureCassee = () => true; B.D.casser = () => true;
  const rb2 = [ALICE, BOB].map((e) => B.get({ action: 'loadProfile', email: e }).t);
  t('⭐⭐ T-M19-6d · ombre CORROMPUE et Drive HORS SERVICE : les réponses de `loadProfile` sont inchangées (aucune lecture de la copie)', rb2.map(norm).join('|') === rb.map(norm).join('|'));
  // Drive en panne à l'ÉCRITURE : l'enregistrement réussit quand même (l'ombre ne bloque jamais)
  const r = B.post({ action: 'saveProfile', email: ALICE, name: 'Alice2', bw: 71, age: 30, goal: 'muscle', sessions: [{ id: 's1', date: '2026-12-01', exs: [] }, { id: 's2', date: '2026-12-02', exs: [] }], prs: {}, badges: {} });
  t('⭐⭐ T-M19-6e · Drive en panne à l\'écriture : `saveProfile` répond ok, le compte est enregistré (zéro perte de séance — règle d\'or n°3)', r.j.status === 'ok' && (lire(B, ALICE).sessions || []).length === 2, r.t.slice(0, 160));
  B.D.casser = null; B.D.lectureCassee = null;
}

/* ═══════════════════════════ T-M19-7 · UN ÉCART DRIVE / RÉSERVOIR EST COMPTÉ, SANS CONTENU NI ADRESSE ═══════════════════════════ */
function t7() {
  console.log('\n═══ T-M19-7 · un écart injecté entre Drive et le réservoir est compté ; le journal ne contient ni contenu ni adresse ═══');
  const X = neuf({ mode: 1 });
  [ALICE, BOB, CAROL].forEach((e, i) => X.ctx.saveUserData_(e, copie(compte(e, i + 1))));
  const lignesM19 = () => X.journal.filter((l) => /\[FT M19\]/.test(l));
  X.journal.length = 0; X.ctx.backupAllUserData_();
  const l0 = lignesM19().join(' | ');
  t('T-M19-7a · sauvegarde en mode 1 : la ligne `[FT M19]` dit 3 comptes, 3 d\'accord, 0 écart', /mode 1 · comptes 3 · ok 3 · écarts 0/.test(l0), l0);
  // on abîme la copie d'UN compte (un octet de plus) : un écart, et un seul
  const pu = X.D.dossiersDeComptes().map((d) => X.D.fichiersDe(d.id).find((f) => /-u-ombre-A$/.test(f.nom))).filter(Boolean)[1];
  const o = JSON.parse(pu.contenu); o.corps = o.corps + ' '; pu.contenu = JSON.stringify(o);
  X.journal.length = 0; X.ctx.backupAllUserData_();
  const l1 = lignesM19().join(' | ');
  t('⭐ T-M19-7b · une copie d\'ombre qui diffère du réservoir est COMPTÉE (écarts 1), les autres restent d\'accord', /écarts 1/.test(l1) && /ok 2/.test(l1), l1);
  // une panne d'écriture de l'ombre est comptée (nombres seulement) et ne casse rien
  X.D.casser = () => true;
  X.ctx.saveUserData_(DAVE, copie(compte(DAVE, 5)));
  X.D.casser = null;
  const st = JSON.parse(X.props.M19_STATS || '{}');
  t('⭐ T-M19-7c · une panne d\'écriture de l\'ombre est COMPTÉE (`M19_STATS.erreursOmbre`) et l\'enregistrement du compte a réussi', st.erreursOmbre >= 1 && !lire(X, DAVE).ERREUR, JSON.stringify(st));
  const tout = X.journal.concat([X.props.M19_STATS || '']).join('\n');
  t('⭐ T-M19-7d · ni le journal ni les compteurs ne contiennent d\'adresse, de nom, ni un mot du contenu d\'un compte', sansAdresse(tout) && !/sante-fictive|Nom\d|Squat|ferritine/.test(tout) && !PII.test(tout), tout.slice(0, 200));
  t('T-M19-7e · les compteurs ne sont que des NOMBRES', Object.keys(st).every((k) => typeof st[k] === 'number'));
}

/* ═══════════════════════════ T-M19-8 · LE CODE DE @197 SUR UN RÉSERVOIR EN ÉTAT 2a / 2b : MESURE ═══════════════════════════ */
function t8() {
  console.log('\n═══ T-M19-8 · le Code.js de @197 (production) repointé sur un état 2a / 2b : ce qu\'il fait, MESURÉ ═══');
  let ancienSrc = null;
  try { ancienSrc = require('child_process').execFileSync('git', ['show', (process.env.M19_REF_197 || '6b8d7077') + ':Code.js'], { cwd: process.env.M19_GIT || ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { ancienSrc = null; }
  t('T-M19-8a · le Code.js de @197 est lisible dans l\'historique (6b8d7077)', !!ancienSrc);
  if (!ancienSrc) return;
  const code197 = P.preparerCode(ancienSrc);
  // ── état 2a : le réservoir garde le compte (avec un champ `uid` en plus) ──
  const A = neuf({ mode: 1 });
  A.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const Vieux = neuf({ code: code197 });
  Vieux.props = null;                                  // (voir plus bas : on COPIE les propriétés)
  const V = neuf({ code: code197 });
  Object.keys(A.props).filter((k) => /^(u_|h_)/.test(k)).forEach((k) => { V.props[k] = A.props[k]; });
  const l = V.get({ action: 'loadProfile', email: ALICE });
  t('⭐ T-M19-8b · ÉTAT 2a : le serveur de @197 LIT le compte (le réservoir reste la vérité) — l\'ombre ne fait rien pour lui', l.j.status === 'ok' && l.j.profile && l.j.profile.name === 'Nom1', l.t.slice(0, 120));
  const e = V.post({ action: 'saveProfile', email: ALICE, name: 'Nom1', bw: 71, age: 31, goal: 'muscle', sessions: copie(compte(ALICE, 1).sessions), prs: {}, badges: {} });
  t('T-M19-8c · ÉTAT 2a : @197 ENREGISTRE sans erreur ; la santé et le champ `uid` ne sont pas détruits', e.j.status === 'ok' && !!lire(V, ALICE).profile.healthProfile, e.t.slice(0, 120));
  // ── état 2b : le réservoir ne garde que des pointeurs ──
  const B = neuf({ mode: 2 });
  B.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const pAvant = ptr(B, ALICE, 'u');
  const W = neuf({ code: code197 });
  Object.keys(B.props).filter((k) => /^(u_|h_)/.test(k)).forEach((k) => { W.props[k] = B.props[k]; });
  // Les fichiers Drive restent ceux de B : on garde SON Drive pour contrôler qu'ils ne sont jamais touchés par @197
  const l2 = W.get({ action: 'loadProfile', email: ALICE });
  mesure('ÉTAT 2b, @197 : loadProfile → ' + l2.t.replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 140));
  const e2 = W.post({ action: 'saveProfile', email: ALICE, name: 'Intrus', bw: 1, age: 20, goal: 'muscle', sessions: [{ id: 'x', date: '2026-12-02', exs: [] }], prs: {}, badges: {} });
  mesure('ÉTAT 2b, @197 : saveProfile → ' + e2.t.slice(0, 140) + ' · `u_` après = ' + (estPointeur(W.props['u_' + ALICE]) ? 'POINTEUR (inchangé)' : 'remplacé par un compte du réservoir'));
  const refuse = l2.j.status !== 'not_found' && !(e2.j.status === 'ok' && !estPointeur(W.props['u_' + ALICE]));
  t('⭐⭐ T-M19-8d · LIMITE MESURÉE (état 2b) : @197 ne REFUSE PAS ce réservoir — il lit un pointeur comme « compte absent » et peut le recréer par-dessus (le compte d\'origine reste intact SUR DRIVE) ; la parade est un retour à `STOCKAGE_MODE_ = 0` AVANT tout repointage de l\'ancien code',
    refuse === false, 'loadProfile=' + l2.j.status + ' saveProfile=' + e2.j.status + ' pointeurInchange=' + estPointeur(W.props['u_' + ALICE]));
  t('⭐ T-M19-8e · … et le compte d\'origine est RETROUVABLE : les copies Drive désignées par l\'ancien pointeur sont toujours lisibles (rien n\'a été supprimé), la migration inverse le rend',
    (() => { const p = pAvant; return p.c.every((i) => { const o = JSON.parse(B.D.fichiers.get(i).contenu); return o.uid === p.u && sha(o.corps) === p.h; }); })() && B.D.suppressions === 0);
  // la migration inverse, appliquée AVANT le repointage de l'ancien code, rend un réservoir que @197 lit comme avant
  const C = neuf({ mode: 2 });
  C.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); C.ctx._m19Rapatrier_(ALICE);
  const Z = neuf({ code: code197 });
  Object.keys(C.props).filter((k) => /^(u_|h_)/.test(k)).forEach((k) => { Z.props[k] = C.props[k]; });
  const z = Z.get({ action: 'loadProfile', email: ALICE });
  t('⭐⭐ T-M19-8f · LA PARADE : après la migration inverse (`_m19Rapatrier_`), @197 relit le compte normalement (loadProfile ok, séances et santé présentes)', z.j.status === 'ok' && z.j.profile.name === 'Nom1' && (z.j.sessions || []).length === 3, z.t.slice(0, 120));
}

/* ═══════════════════════════ T-M19-9 · LE REGISTRE DES IDENTITÉS SUPPRIMÉES EST LU PAR TOUT ÉCRIVAIN ═══════════════════════════ */
function t9() {
  console.log('\n═══ T-M19-9 · registre des comptes supprimés : lu par l\'écrivain central avant toute écriture ; fermé en cas de doute ═══');
  const X = neuf({ mode: 2 });
  X.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); X.ctx.saveUserData_(BOB, copie(compte(BOB, 2)));
  t('T-M19-9a · registre VIDE (tous les comptes aujourd\'hui) : aucun calcul d\'empreinte, aucun secret exigé, l\'écriture passe', X.props.M19_SECRET === undefined && X.props.COMPTES_SUPPRIMES === undefined);
  X.ctx._m19MarquerSupprime_(ALICE);
  const reg = JSON.parse(X.props.COMPTES_SUPPRIMES);
  t('⭐ T-M19-9b · le registre ne contient AUCUNE adresse : une empreinte HMAC et l\'`uid`', Object.keys(reg).length === 1 && !/@|example|alice/i.test(X.props.COMPTES_SUPPRIMES) && /^[0-9a-f]{64}$/.test(Object.keys(reg)[0]), X.props.COMPTES_SUPPRIMES.slice(0, 80));
  const avantD = X.D.nEcr, avantP = X.props['u_' + ALICE];
  const r = X.post({ action: 'saveProfile', email: ALICE, name: 'Alice', bw: 70, age: 30, goal: 'muscle', sessions: [{ id: 'n1', date: '2026-12-03', exs: [] }], prs: {}, badges: {} });
  t('⭐⭐ T-M19-9c · un envoi pour une identité SUPPRIMÉE est REFUSÉ par la route : code ACCOUNT_DELETED, non réessayable, AUCUNE écriture (ni réservoir ni Drive)',
    r.j.status === 'error' && r.j.code === 'ACCOUNT_DELETED' && r.j.retryable === false && X.D.nEcr === avantD && X.props['u_' + ALICE] === avantP, r.t.slice(0, 200));
  t('⭐ T-M19-9d · … la casse de l\'adresse n\'y change rien (les identités se comparent en minuscules, comme les clés)', (() => { const q = X.post({ action: 'saveProfile', email: ALICE.toUpperCase(), name: 'A', bw: 70, age: 30, goal: 'muscle', sessions: [], prs: {}, badges: {} }); return q.j.code === 'ACCOUNT_DELETED'; })()
    && (() => { const sp = X.ctx.PropertiesService.getScriptProperties(); return X.ctx._m19Supprime_(sp, ALICE.toUpperCase()) === true && X.ctx._m19Supprime_(sp, '  ' + ALICE + ' ') === true; })());   // aussi à l'ÉTAGE DU REGISTRE : la route met l'adresse en minuscules avant, ce qui masquerait un oubli ici
  const rb = X.post({ action: 'saveProfile', email: BOB, name: 'Bob', bw: 81, age: 40, goal: 'force', sessions: [{ id: 'b9', date: '2026-12-03', exs: [] }], prs: {}, badges: {} });
  t('T-M19-9e · une AUTRE identité n\'est pas touchée (Bob s\'enregistre normalement)', rb.j.status === 'ok');
  // fermé en cas de doute : registre illisible, ou secret absent → on n'écrit PAS
  const Y = neuf({ mode: 2 }); Y.ctx.saveUserData_(CAROL, copie(compte(CAROL, 3))); Y.ctx._m19MarquerSupprime_(ALICE);
  Y.props.COMPTES_SUPPRIMES = '{pas du json'; const pc = Y.props['u_' + CAROL]; const d0 = Y.D.nEcr;
  let e1 = null; try { Y.ctx.saveUserData_(CAROL, copie(compte(CAROL, 3))); } catch (e) { e1 = e.message; }
  t('⭐⭐ T-M19-9f · registre ILLISIBLE : l\'écriture est REFUSÉE (fermé en cas de doute), rien n\'est écrit', e1 === 'M19_REGISTRE_ILLISIBLE' && Y.D.nEcr === d0 && Y.props['u_' + CAROL] === pc, 'erreur=' + e1);
  const Z = neuf({ mode: 2 }); Z.ctx.saveUserData_(CAROL, copie(compte(CAROL, 3))); Z.ctx._m19MarquerSupprime_(ALICE);
  delete Z.props.M19_SECRET; let e2 = null; try { Z.ctx.saveUserData_(CAROL, copie(compte(CAROL, 3))); } catch (e) { e2 = e.message; }
  t('T-M19-9g · secret ABSENT alors que le registre n\'est pas vide : écriture REFUSÉE (on ne peut pas comparer), jamais « tout passe »', e2 === 'M19_REGISTRE_SANS_SECRET', 'erreur=' + e2);
  // le mode 1 lit aussi le registre (la même porte)
  const W = neuf({ mode: 1 }); W.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); W.ctx._m19MarquerSupprime_(ALICE);
  let e3 = null; try { W.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); } catch (e) { e3 = e.message; }
  t('T-M19-9h · en mode 1 (ombre) la même porte refuse l\'identité supprimée', e3 === 'ACCOUNT_DELETED', 'erreur=' + e3);
  // en mode 0, rien n'est lu (le comportement d'avant)
  const V = neuf({ mode: 0 }); V.props.COMPTES_SUPPRIMES = '{pas du json';
  let e4 = null; try { V.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1))); } catch (e) { e4 = e.message; }
  t('T-M19-9i · mode 0 : le registre n\'est pas lu (même illisible, l\'écriture passe comme avant)', e4 === null);
}

/* ═══════════════════════════ T-M19-10 · BUDGETS : UN POINTEUR TIENT EN 400 OCTETS, UNE VALEUR NEUVE EN 8 500 ═══════════════════════════ */
function t10() {
  console.log('\n═══ T-M19-10 · budgets : pointeur ≤ 400 octets, toute valeur nouvelle ≤ 8 500 octets (la limite d\'une propriété est 9 Ko) ═══');
  const X = neuf({ mode: 2 });
  let max = 0;
  for (let n = 1; n <= 12; n++) { X.ctx.saveUserData_(ALICE, copie(compte(ALICE, n))); max = Math.max(max, taille(X.props['u_' + ALICE]), taille(X.props['h_' + ALICE])); }
  mesure('plus grand pointeur observé sur 12 enregistrements = ' + max + ' octets (budget 400)');
  t('⭐ T-M19-10a · TOUS les pointeurs produits ≤ 400 octets (identifiants Drive de 33 caractères)', max <= 400 && max > 100, 'max=' + max);
  // des identifiants démesurés : le budget REFUSE, l'ancien pointeur reste
  const Y = neuf({ mode: 2 });
  Y.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  const uAvant = Y.props['u_' + ALICE], hAvant = Y.props['h_' + ALICE], v1 = lecture(Y, ALICE);
  Y.D.idLong = true;
  let e = null; try { Y.ctx.saveUserData_(ALICE, copie(compte(ALICE, 2))); } catch (x) { e = String(x.message); }
  Y.D.idLong = false;
  t('⭐ T-M19-10b · un pointeur qui dépasserait 400 octets est REFUSÉ (M19_BUDGET), jamais écrit tronqué', /M19_BUDGET/.test(e || ''), 'erreur=' + e);
  t('T-M19-10c · … les anciens pointeurs sont INTACTS et le compte se relit comme avant', Y.props['u_' + ALICE] === uAvant && Y.props['h_' + ALICE] === hAvant && egal(lecture(Y, ALICE), v1));
  // le registre : une propriété ≤ 9 Ko → on REFUSE au-delà de 8 500, jamais de troncature
  const Z = neuf({ mode: 2 });
  let n = 0, refus = null, tailleAvant = 0;
  try { for (n = 1; n <= 400; n++) { tailleAvant = taille(Z.props.COMPTES_SUPPRIMES || ''); Z.ctx._m19MarquerSupprime_('personne' + n + '@example.test'); } } catch (x) { refus = String(x.message); }
  mesure('le registre refuse l\'inscription n° ' + n + ' (taille avant : ' + tailleAvant + ' octets) ; ' + (n - 1) + ' identités tiennent dans 8 500 octets');
  t('⭐ T-M19-10d · le registre REFUSE d\'dépasser 8 500 octets (M19_BUDGET), jamais tronqué ; la valeur d\'avant est intacte', /M19_BUDGET/.test(refus || '') && taille(Z.props.COMPTES_SUPPRIMES) <= 8500 && taille(Z.props.COMPTES_SUPPRIMES) === tailleAvant, 'erreur=' + refus + ' taille=' + taille(Z.props.COMPTES_SUPPRIMES));
  // le compteur d'ombre est borné lui aussi
  const O = neuf({ mode: 1 }); O.D.casser = () => true; for (let k = 0; k < 50; k++) O.ctx.saveUserData_(ALICE, copie(compte(ALICE, 1)));
  t('T-M19-10e · le compteur d\'erreurs de l\'ombre reste minuscule après 50 enregistrements en panne (un seul champ numérique ; 2 copies par enregistrement : `u_` et `h_`)', taille(O.props.M19_STATS || '') < 100 && JSON.parse(O.props.M19_STATS).erreursOmbre === 100, O.props.M19_STATS);
}

/* ═══════════════════════════ POINT D'ENTRÉE ═══════════════════════════
   `tout(t0, b, PORT, opts)` — appelé par tests/parcours/runner.js (b, PORT : inutilisés, aucun navigateur) ET par tools/banc_m19.js (lanceur autonome, contrôle négatif).
   opts.racine : l'arbre testé (le lanceur : FT_RACINE) · opts.prefixe : préfixe d'identité (par défaut celui du runner ; le lanceur passe ''). */
async function tout(t0, b, PORT, opts) {
  opts = opts || {};
  const pre = opts.prefixe !== undefined ? opts.prefixe : 'B-M19 · ';   // dans le runner (appel à 3 arguments, seule forme que le découpeur accepte) : préfixe d'identité ; le lanceur passe ''
  t = pre ? (n, c, d) => t0(pre + n, c, d) : t0;
  if (opts.racine) ROOT = opts.racine;
  P = require(path.join(ROOT, 'tests/parcours/nut_secu_p1.js'));
  CODE_BRUT = fs.readFileSync(path.join(ROOT, 'Code.js'), 'utf8');
  const SECTIONS = { '0': s0, '1': t1, '2': t2, '3': t3, '4': t4, '5': t5, '6': t6, '7': t7, '8': t8, '9': t9, '10': t10 };
  Object.keys(SECTIONS).forEach((k) => { if (voulu(k)) SECTIONS[k](); });
}
module.exports = { tout };
