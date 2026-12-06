#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   BANC M-02 (06/12/2026) — LE RÉSERVOIR SE SURVEILLE · LES ÉCHECS DE SAUVEGARDE SE VOIENT · LES SÉANCES REPARTENT APRÈS UN REPLI
   Mandat : E24 §3 (NX-11 S1–S3). Contrôle négatif : tools/mut_m02.py.

   CONDUIT : (A) le VRAI `Code.js` dans un contexte `vm`, avec des DOUBLES DE SERVICES posés ICI (Gmail, Drive, propriétés avec quota) — le harnais partagé (`tools/chaos/harness_appsscript.js`)
   n'a ni `GmailApp` ni vrai `DriveApp` et n'est PAS modifié · (B) le VRAI client (index.html + scripts) dans Chromium, relié aux fabriques de `nut_sync02_clients.js` (R13), les réponses du serveur
   étant ÉCRITES par le banc. OBSERVE : courriels envoyés (destinataire, sujet, corps), propriétés écrites, fichier de sauvegarde, corps envoyés au serveur ET au miroir, messages affichés.
   SIMULÉ : Gmail, Drive, le quota des propriétés (la limite est posée par le banc), le réseau, le miroir.
   NE COUVRE PAS : le vrai Apps Script (ni quota réel, ni concurrence Google — `harness_appsscript.js:16`), le vrai envoi d'un courriel, le vrai Drive, l'iPhone. « NON TESTÉ » dans le rapport.
   ⛔⛔ DONNÉES INVENTÉES SEULEMENT (domaine example.test). `FT_RACINE=<arbre>` rejoue le banc sur un AUTRE arbre (le « rouge avant » : l'arbre d'avant le correctif).
   [!!] UN PLANTAGE N'EST PAS UN VERT : sortie 2 avec « 0 OK / 1 rouge ». Usage : node tools/banc_m02.js   ·   M02_SEULEMENT=A (serveur) | B (client) | G (porte du miroir)
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const http = require('http');

const OUTILS_RACINE = path.dirname(__dirname);                                   // où vivent les outils du banc (ce dépôt)
const ROOT = process.env.FT_RACINE ? path.resolve(process.env.FT_RACINE) : OUTILS_RACINE;   // l'arbre SERVI et testé
const SECT = process.env.M02_SEULEMENT || '';
const voulu = (x) => !SECT || SECT.split(',').indexOf(x) >= 0;

let ok = 0;
const ko = [];
function t(nom, cond, detail) {
  if (cond) { ok++; console.log('  OK   ' + nom); }
  else { ko.push(nom); console.log('  !!   ' + nom + '   ' + (detail || '')); }
}
const J = (x) => JSON.stringify(x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const LIMITE = 512000;
const MSG_QUOTA = 'You have exceeded the property storage quota. Please remove some properties and try again.';
const MSG_ECHEC = 'La sauvegarde en ligne n\'a pas abouti. Tes données restent sur ce téléphone ; elle sera retentée.';

/* ───────────────────────────── (A) LE VRAI Code.js + doubles de services ───────────────────────────── */
function serveur() {
  /* le dossier de sauvegarde est DÉJÀ connu (comme en production depuis des mois) : sans cela la sauvegarde réécrirait son identifiant dans les propriétés et tomberait avec le quota — ce n'est pas ce que l'on mesure ici */
  const props = new Map([['ft_backup_drive_folder_id', 'dossier-fictif']]);
  const mails = [], journaux = [], fichiers = [];
  const etat = { gmailLeve: false, dossierLeve: false, quotaRefuse: false, verrouRefuse: false, saveLeve: null };
  let base = Object.create(null);
  const total = () => { let n = 0; for (const [k, v] of props) n += k.length + v.length; return n; };

  const dossier = {
    getId: () => 'dossier-fictif',
    getFilesByName: (nom) => ({ hasNext: () => fichiers.some((f) => f.nom === nom) }),
    createFile: (nom, contenu, mime) => { fichiers.push({ nom, contenu, mime }); return {}; },
    getFiles: () => { let i = 0; return { hasNext: () => i < fichiers.length, next: () => fichiers[i++] }; },
  };
  const ctx = {
    console, JSON, Math, Date, String, Number, Boolean, Array, Object, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
    Logger: { log: (m) => journaux.push(String(m)) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (props.has(k) ? props.get(k) : null),
        setProperty: (k, v) => {
          if (etat.quotaRefuse) throw new Error(MSG_QUOTA);
          const ancien = props.has(k) ? k.length + props.get(k).length : 0;
          if (total() - ancien + k.length + String(v).length > LIMITE) throw new Error(MSG_QUOTA);
          props.set(k, String(v));
        },
        deleteProperty: (k) => { props.delete(k); },
        getProperties: () => Object.fromEntries(props),
        getKeys: () => Array.from(props.keys()),
      }),
    },
    Utilities: {
      getUuid: () => 'uuid-' + Math.random().toString(16).slice(2),
      computeDigest: (_a, s) => Array.from(require('crypto').createHash('sha256').update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8', US_ASCII: 'US_ASCII' },
      base64Encode: (s) => Buffer.from(String(s), 'utf8').toString('base64'),
      formatDate: (d, tz, fmt) => (String(fmt).indexOf('HH') >= 0 ? '02-00' : '2026-12-06'),
      sleep: () => {},
    },
    Session: { getScriptTimeZone: () => 'Europe/Paris' },
    GmailApp: { sendEmail: (to, sujet, corps) => { if (etat.gmailLeve) throw new Error('Service invoked too many times for one day: email.'); mails.push({ to, sujet, corps }); } },
    MailApp: { sendEmail: () => {} },
    DriveApp: {
      getFolderById: () => { if (etat.dossierLeve) throw new Error('Drive indisponible'); return dossier; },
      getFoldersByName: () => { if (etat.dossierLeve) throw new Error('Drive indisponible'); return { hasNext: () => true, next: () => dossier }; },
      createFolder: () => { if (etat.dossierLeve) throw new Error('Drive indisponible'); return dossier; },
    },
    SpreadsheetApp: { openById: () => { throw new Error('SpreadsheetApp non double'); } },
    UrlFetchApp: { fetch: () => { throw new Error('UrlFetchApp non double'); } },
    ContentService: { createTextOutput: (x) => ({ _t: x, setMimeType() { return this; }, getContent() { return this._t; } }), MimeType: { JSON: 'JSON' } },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !etat.verrouRefuse, releaseLock: () => {} }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => { throw new Error('non double'); } },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'Code.js'), 'utf8'), ctx, { filename: 'Code.js' });
  /* les deux portes de stockage d'un COMPTE (mémoire) — comme le harnais partagé ; le RÉSERVOIR, lui, reste celui des propriétés ci-dessus */
  ctx.loadUserData_ = (e) => { const d = base[String(e || '').toLowerCase()]; return d ? JSON.parse(JSON.stringify(d)) : null; };
  ctx.saveUserData_ = (e, d) => { if (etat.saveLeve) throw new Error(etat.saveLeve); base[String(e || '').toLowerCase()] = JSON.parse(JSON.stringify(d)); return true; };

  const S = {
    ctx, props, mails, journaux, fichiers, etat,
    pct: () => Math.round(total() / 5120),
    /* règle le réservoir à `pourcent` % — une clé de remplissage qui n'est NI `u_` NI `h_` (la sauvegarde ne la lit pas) */
    remplir(pourcent) {
      props.delete('zz_remplissage');
      const cible = Math.round(LIMITE * pourcent / 100);
      const reste = cible - total() - 'zz_remplissage'.length;
      props.set('zz_remplissage', 'x'.repeat(Math.max(0, reste)));
    },
    compte(mail, n) { props.set('u_' + mail, J({ email: mail, profile: { name: 'Fictif' }, sessions: Array.from({ length: n || 1 }, (_, i) => ({ id: 's' + i, date: '2026-01-01' })) })); },
    sauvegarder() { ctx.backupAllUserData_(); },
    envoyerProfil(corps) { const r = ctx.handleSaveProfile_(corps); try { return JSON.parse(r.getContent()); } catch (e) { return { brut: String(r) }; } },
    chargerBase: (e) => ctx.loadUserData_(e),
    poserBase: (e, d) => ctx.saveUserData_(e, d),
  };
  return S;
}

function sectionServeur() {
  console.log('\n-- M02-A. Serveur : l\'alerte de stockage (S1), les échecs qui se voient (S2), les séances d\'un téléphone tronqué (S3) --');
  const MAIL = 'fictif.un@example.test';
  const neuf = (pourcent, marqueur) => { const s = serveur(); s.compte(MAIL, 3); s.remplir(pourcent); if (marqueur !== undefined) s.props.set('ALERTE_STOCKAGE', String(marqueur)); return s; };
  const garde = (id, f) => { try { f(); } catch (e) { t(id + ' ⛔ le témoin a levé une exception (' + String(e && e.message || e).slice(0, 120) + ')', false, String(e && e.stack || e).slice(0, 300)); } };

  garde('S1a', () => {
    const s = neuf(71, 0); s.sauvegarder();
    t('S1a 71 % avec marqueur 0 : UN courriel (seuil 70), marqueur = 70', s.mails.length === 1 && s.props.get('ALERTE_STOCKAGE') === '70', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
    s.sauvegarder();
    t('S1a 2ᵉ passage au même niveau : aucun courriel de plus', s.mails.length === 1, String(s.mails.length));
  });
  garde('S1b', () => {
    const s = neuf(69, 0); s.sauvegarder();
    t('S1b 69 % (marqueur 0) : aucun courriel', s.mails.length === 0, String(s.mails.length));
  });
  garde('S1c', () => {
    const s = neuf(76, 70); s.sauvegarder();
    t('S1c 76 % avec marqueur 70 : UN courriel (seuil 75), marqueur = 75', s.mails.length === 1 && s.props.get('ALERTE_STOCKAGE') === '75', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
  });
  garde('S1d', () => {
    const s = neuf(76, 70); s.sauvegarder();
    for (const p of [74, 76, 74, 76, 73]) { s.remplir(p); s.sauvegarder(); }
    t('S1d oscillation 76 → 74 ↔ 76 → 73 : UN SEUL courriel (hystérésis de 3 points)', s.mails.length === 1 && s.props.get('ALERTE_STOCKAGE') === '75', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
    s.remplir(71); s.sauvegarder();
    t('S1d1 vraie redescente (71 %, 4 points sous 75) : le marqueur redescend à 70, sans courriel', s.mails.length === 1 && s.props.get('ALERTE_STOCKAGE') === '70', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
    s.remplir(76); s.sauvegarder();
    t('S1d2 …puis le seuil de 75 % est franchi DE NOUVEAU : un 2ᵉ courriel part', s.mails.length === 2, String(s.mails.length));
  });
  garde('S1e', () => {
    const s = neuf(80, 75); s.etat.quotaRefuse = true; s.sauvegarder(); s.sauvegarder();
    t('S1e sonde d\'écriture refusée (quota) : un courriel URGENT à CHAQUE passage (2 passages → 2)', s.mails.length === 2 && s.mails.every((m) => /URGENT/.test(m.sujet)), J(s.mails.map((m) => m.sujet)));
    t('S1e le fichier de sauvegarde est QUAND MÊME écrit (alerte et sauvegarde sont indépendantes)', s.fichiers.length >= 1, String(s.fichiers.length));
    t('S1e le marqueur n\'est pas touché (il ne pourrait pas s\'écrire)', s.props.get('ALERTE_STOCKAGE') === '75', String(s.props.get('ALERTE_STOCKAGE')));
  });
  garde('S1f', () => {
    const s = neuf(72); s.etat.gmailLeve = true; s.sauvegarder();
    t('S1f Gmail qui lève : la sauvegarde est écrite', s.fichiers.length === 1, String(s.fichiers.length));
    t('S1f …et le marqueur n\'a PAS avancé (l\'envoi sera retenté au passage suivant)', s.props.get('ALERTE_STOCKAGE') === undefined || s.props.get('ALERTE_STOCKAGE') === null, String(s.props.get('ALERTE_STOCKAGE')));
    s.etat.gmailLeve = false; s.sauvegarder();
    t('S1f au passage suivant (Gmail revenu) : le courriel part et le marqueur avance', s.mails.length === 1 && s.props.get('ALERTE_STOCKAGE') === '70', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
  });
  garde('S1g', () => {
    const s = neuf(91, 0); s.compte('grosse.personne@example.test', 40); s.sauvegarder();
    const texte = s.mails.map((m) => m.sujet + '\n' + m.corps).join('\n');
    t('S1g le courriel ne contient AUCUNE adresse (ni « @ »)', s.mails.length >= 1 && texte.indexOf('@') < 0, texte.slice(0, 200));
    t('S1g …ni aucun nom de clé du réservoir (u_, h_, zz_, PING_DIAG, ALERTE_STOCKAGE)', !/u_|h_|zz_|PING_DIAG|ALERTE_STOCKAGE/.test(texte), texte.slice(0, 200));
    t('S1g le courriel part aux destinataires de l\'admin (la même constante que la boîte à idées), pas ailleurs', s.mails.length >= 1 && s.mails.every((m) => typeof m.to === 'string' && m.to.length > 5 && m.to === s.ctx.DESTINATAIRES_ADMIN_ || m.to === vm.runInContext('DESTINATAIRES_ADMIN_', s.ctx)), J(s.mails.map((m) => m.to ? 'dest' : 'vide')));
  });
  garde('S1h', () => {
    const s = neuf(78, 70); s.etat.dossierLeve = true; s.sauvegarder();
    t('S1h Drive qui lève : le courriel part QUAND MÊME', s.mails.length === 1, String(s.mails.length));
  });
  garde('S1i', () => {
    const s = neuf(40); s.sauvegarder();
    t('S1i premier passage (marqueur absent) : courriel de MISE EN SERVICE, même à 40 %', s.mails.length === 1 && /activée/.test(s.mails[0].sujet) && s.props.get('ALERTE_STOCKAGE') === '0', J({ n: s.mails.length, m: s.props.get('ALERTE_STOCKAGE') }));
    s.sauvegarder();
    t('S1i 2ᵉ passage : aucun courriel de plus', s.mails.length === 1, String(s.mails.length));
  });
  garde('S1j', () => {
    const s = neuf(50, 0); s.props.set('IDEES_TOKEN2', 'jeton-fictif-assez-long'); s.props.set('backup_set_tags_2026_06_29', 'fait');
    const r = JSON.parse(s.ctx.doGet({ parameter: { action: 'storeHealth', token: 'jeton-fictif-assez-long' } }).getContent());
    const attendu = Math.round((() => { let n = 0; for (const [k, v] of s.props) n += k.length + v.length; return n; })() / 5120);
    t('S1j la carte « Santé du système » lit la MÊME mesure : mêmes champs, limite 512 000, pourcentage identique', r.status === 'ok' && r.limiteOctets === 512000 && Math.abs(r.pourcentPlein - attendu) <= 1 && r.testEcriture === 'ok' && Array.isArray(r.plusGrosses) && r.plusGrosses.length > 0 && r.plusGrosses[0].octets >= r.plusGrosses[r.plusGrosses.length - 1].octets && Number.isInteger(r.nbCles) && Number.isInteger(r.totalOctets), J(Object.keys(r)));
  });

  /* ── S2 : les réponses de `saveProfile` portent toutes le requestId ── */
  const RID = 'req-m02-00000001';
  const corps = (extra) => Object.assign({ action: 'saveProfile', email: MAIL, requestId: RID, foodLogV: 3, name: 'Fictif' }, extra || {});
  garde('S2a', () => {
    const s = serveur();
    const ok1 = s.envoyerProfil(corps());
    t('S2a succès : `requestId` rendu ET `fusionSeances:true`', ok1.status === 'ok' && ok1.requestId === RID && ok1.fusionSeances === true, J(ok1).slice(0, 200));
    s.etat.saveLeve = 'écriture impossible pour fictif.un@example.test';
    const e1 = s.envoyerProfil(corps());
    t('S2a erreur serveur : `SERVER_ERROR`, réessayable, MÊME `requestId`', e1.code === 'SERVER_ERROR' && e1.retryable === true && e1.requestId === RID, J(e1).slice(0, 200));
    t('S2a …sans aucune adresse dans le message d\'erreur', typeof e1.error === 'string' && e1.error.indexOf('@') < 0 && e1.error.length > 0, J(e1.error));
    t('S2a …et `fusionSeances:true` aussi', e1.fusionSeances === true, J(e1).slice(0, 200));
    s.etat.saveLeve = null; s.etat.verrouRefuse = true;
    const e2 = s.envoyerProfil(corps());
    t('S2a verrou occupé : `NUT_LOCK_BUSY` avec `requestId` ET `fusionSeances:true`', e2.code === 'NUT_LOCK_BUSY' && e2.requestId === RID && e2.fusionSeances === true, J(e2).slice(0, 200));
    s.etat.verrouRefuse = false;
    const e3 = s.envoyerProfil({ action: 'saveProfile', email: MAIL, foodLogV: 3 });
    t('S2a sans `requestId` dans la requête : la réponse n\'en invente pas (chaîne vide, comme avant)', e3.status === 'ok' && (e3.requestId === '' || e3.requestId === undefined), J(e3).slice(0, 160));
  });

  /* ── S3 : un téléphone qui se déclare tronqué ── */
  const base = (n) => ({ email: MAIL, profile: { name: 'Fictif' }, sessions: Array.from({ length: n }, (_, i) => ({ id: 'b' + i, date: '2026-01-' + String((i % 28) + 1).padStart(2, '0'), exs: [] })) });
  const envoi = (n) => Array.from({ length: n }, (_, i) => ({ id: 'b' + (n - 1 - i + 40), date: '2026-03-01', exs: [] }));   // 50 séances EXISTANTES de la base (b40…b89)
  garde('S3e', () => {
    const s = serveur(); s.poserBase(MAIL, base(90));
    const r = s.envoyerProfil(corps({ sessions: envoi(50), histTronque: true }));
    const apres = s.chargerBase(MAIL);
    t('S3e `histTronque:true`, 50 séances envoyées contre 90 en base : fusion faite, les 90 sont toujours là', r.status === 'ok' && apres.sessions.length >= 90, String(apres && apres.sessions.length));
    t('S3e …et AUCUNE écriture `HIST_SHRINK` (un téléphone qui se déclare tronqué n\'est pas une anomalie)', !s.props.has('HIST_SHRINK'), String(s.props.get('HIST_SHRINK')));
    t('S3e …une ligne de journal suffit, sans adresse', s.journaux.some((l) => /tronqué/.test(l)) && !s.journaux.some((l) => /tronqué/.test(l) && l.indexOf('@') >= 0), J(s.journaux.slice(-3)));
    const s2 = serveur(); s2.poserBase(MAIL, base(90));
    s2.envoyerProfil(corps({ sessions: envoi(50) }));
    t('S3e SANS `histTronque`, le signal `HIST_SHRINK` est écrit comme avant', s2.props.has('HIST_SHRINK'), 'absent');
    t('S3e …et la fusion garde aussi les 90 séances de la base', s2.chargerBase(MAIL).sessions.length >= 90, String(s2.chargerBase(MAIL).sessions.length));
    const s3 = serveur(); s3.poserBase(MAIL, base(90));
    const neuve = [{ id: 'nouvelle-m02', date: '2026-12-05', exs: [{ name: 'Squat', sets: [] }] }];
    s3.envoyerProfil(corps({ sessions: envoi(50).concat(neuve), histTronque: true }));
    const ids = s3.chargerBase(MAIL).sessions.map((x) => x.id);
    t('S3e la séance NEUVE d\'un téléphone tronqué est ajoutée à la base (c\'est le but)', ids.indexOf('nouvelle-m02') >= 0 && ids.length >= 91, String(ids.length));
  });
}

/* ───────────────────────────── (B) LE VRAI client, réponses écrites par le banc ───────────────────────────── */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ico': 'image/x-icon', '.gif': 'image/gif' };
function serveurStatique() {
  return http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
}

async function sectionClient(b, PORT) {
  console.log('\n-- M02-B. Client : l\'échec de la sauvegarde se dit (S2) ; un téléphone tronqué envoie ses séances si le serveur les fusionne (S3) --');
  const S2 = require(path.join(OUTILS_RACINE, 'tests/parcours/nut_sync02.js'));
  const CL = require(path.join(OUTILS_RACINE, 'tests/parcours/nut_sync02_clients.js'));
  const O = S2.outils;
  const erreursGlobales = [];
  const appareil = CL.fabriquerAppareils(b, PORT, null, O, erreursGlobales);
  const garde = async (id, f) => { try { await f(); } catch (e) { t(id + ' ⛔ le témoin a levé une exception (' + String(e && e.message || e).slice(0, 120) + ')', false, String(e && e.stack || e).slice(0, 300)); } };
  const rep = (extra) => (c) => Object.assign({ requestId: c.requestId }, extra);
  const OK = (extra) => rep(Object.assign({ status: 'ok', ok: true, serverRevision: 0, nut: null }, extra || {}));
  const calmer = (A) => A.ev(() => { try { clearTimeout(_nutRelance.timer); _nutRelance.timer = null; _nutRelance.n = 0; } catch (e) { /* pas de minuteur */ } });
  const messages = async (A) => (await A.toasts()).filter((m) => m === MSG_ECHEC);
  const nouveau = async (nom, mail) => { const A = await appareil(nom, 0, mail, {}); A.fabriqueSeul = true; return A; };
  const sessions = async (A) => A.ev(() => { const c = JSON.parse(window.__dernierCorps || 'null'); return c; });

  /* ── S2 : l'échec de sauvegarde se dit ── */
  await garde('S2b', async () => {
    const A = await nouveau('s2b', O.email('s2b'));
    A.reponseFabriquee = rep({ status: 'error', ok: false, code: 'SERVER_ERROR', retryable: true, error: 'panne fictive' });
    await A.sync();
    t('S2b SERVER_ERROR AVEC `requestId` : UN message d\'échec de sauvegarde', (await messages(A)).length === 1, J(await A.toasts()));
    t('S2b …une relance est planifiée et rien n\'est confirmé', await A.ev(() => _nutRelance.timer !== null && _nutAConfirmer === true), 'pas de relance');
    await calmer(A);
    await A.sync();
    t('S2b une 2ᵉ erreur dans les 3 h : AUCUN message de plus', (await messages(A)).length === 1, J(await A.toasts()));
    await A.fermer();
    const B = await nouveau('s2b2', O.email('s2b2'));
    B.reponseFabriquee = () => ({ status: 'error', ok: false, code: 'SERVER_ERROR', retryable: true, error: 'serveur d\'avant : aucun requestId' });
    await B.sync();
    t('S2b SERVER_ERROR SANS `requestId` (serveur d\'avant) : le message s\'affiche aussi', (await messages(B)).length === 1, J(await B.toasts()));
    t('S2b …une relance est planifiée', await B.ev(() => _nutRelance.timer !== null), 'pas de relance');
    await B.fermer();
  });
  await garde('S2c', async () => {
    const A = await nouveau('s2c', O.email('s2c'));
    A.reponseFabriquee = () => null; A.fabriqueSeul = false; A.reponseIllisible = true;
    await A.ev(() => { S.foodSupprimes = [{ i: 'repas-a-supprimer-01', t: Date.now() }]; persist(); });
    const avant = await A.registre();
    await A.sync();
    t('S2c page HTML à la place de la réponse : le MÊME message s\'affiche', (await messages(A)).length === 1, J(await A.toasts()));
    t('S2c …rien n\'est confirmé (la suppression reste en attente) et une relance est planifiée', await A.ev(() => _nutAConfirmer === true && _nutRelance.timer !== null && !(S.foodSupprimes || []).some((e) => e.c)), J(await A.registre()) + ' / avant ' + J(avant));
    await A.fermer();
  });
  await garde('S2d', async () => {
    const A = await nouveau('s2d', O.email('s2d'));
    A.horsLigne = true; A.fabriqueSeul = false;
    await A.ev(() => { S.foodSupprimes = [{ i: 'repas-a-supprimer-02', t: Date.now() }]; persist(); });
    await A.sync();
    t('S2d réseau coupé : AUCUN message d\'échec de sauvegarde (le silence reste le comportement du hors ligne)', (await messages(A)).length === 0, J(await A.toasts()));
    await A.fermer();
  });

  /* ── S3 : les séances d'un téléphone tronqué ── */
  const graines = (A) => A.ev(() => {
    S.sessions = [{ id: 'loc-1', date: '2026-12-01', exs: [] }, { id: 'loc-2', date: '2026-12-02', exs: [] }];
    S.histTronque = true; persist();
    /* `persist()` arme déjà une synchronisation différée (4 s) : sans ce désarmement, le banc verrait partir « une synchronisation de plus » même quand celle de M-02 n'existe pas (mutants M44-M46 survivants au 1ᵉʳ contrôle, 06/12). */
    clearTimeout(_syncTimer); _syncTimer = null;
  });
  const dernierPost = (A) => { const c = A.corps[A.corps.length - 1]; try { return JSON.parse(c); } catch (e) { return {}; } };
  const attendreEnvois = async (A, n, ms) => { const t0 = Date.now(); while (A.corps.length < n && Date.now() - t0 < ms) await pause(100); };
  await garde('S3a', async () => {
    const A = await nouveau('s3a', O.email('s3a'));
    await graines(A);
    A.reponseFabriquee = OK({ fusionSeances: true });
    const n0 = A.corps.length;
    await A.sync();
    const c1 = JSON.parse(A.corps[n0]);
    t('S3 1er envoi (capacité encore inconnue) : les séances sont RETENUES (comportement sûr d\'avant), `histTronque:true` déclaré', !('sessions' in c1) && c1.histTronque === true, J(Object.keys(c1).filter((k) => /sess|tronq/i.test(k))));
    await attendreEnvois(A, n0 + 2, 7000);     // la synchronisation de plus (planifiée à 4 s) — S3f
    const c2 = A.corps.length > n0 + 1 ? JSON.parse(A.corps[A.corps.length - 1]) : null;
    t('S3f la capacité est apprise sur un envoi qui retenait les séances : UNE synchronisation de plus part', c2 !== null, 'aucun envoi de plus');
    t('S3a …et elle porte les séances (dont la plus récente) et `histTronque:true`', !!c2 && Array.isArray(c2.sessions) && c2.sessions.some((x) => x.id === 'loc-2') && c2.histTronque === true, c2 ? J(Object.keys(c2).filter((k) => /sess|tronq/i.test(k))) : 'aucun');
    const n2 = A.corps.length;
    await A.sync();
    const c3 = JSON.parse(A.corps[A.corps.length - 1]);
    await pause(4800);                         // la synchronisation de plus est différée de 4 s : s'il y avait une boucle, elle serait partie
    t('S3a ensuite chaque envoi porte les séances, SANS synchronisation de plus (pas de boucle, 4,8 s d\'attente)', A.corps.length === n2 + 1 && Array.isArray(c3.sessions), String(A.corps.length - n2));
    await A.fermer();
  });
  await garde('S3b', async () => {
    const A = await nouveau('s3b', O.email('s3b'));
    await graines(A);
    A.reponseFabriquee = OK({});          // un serveur d'AVANT : jamais de `fusionSeances`
    await A.sync(); await A.sync();
    t('S3b serveur qui ne dit pas `fusionSeances` : séances omises, comme avant (2 envois)', A.corps.every((c) => !('sessions' in JSON.parse(c))), J(A.corps.map((c) => 'sessions' in JSON.parse(c))));
    await A.fermer();
  });
  await garde('S3c', async () => {
    const A = await nouveau('s3c', O.email('s3c'));
    await graines(A);
    A.reponseFabriquee = OK({ fusionSeances: true });
    const n0 = A.corps.length;
    await A.sync();
    await attendreEnvois(A, n0 + 2, 7000);
    t('S3c la capacité est apprise', await A.ev(() => _srvFusionSeances === true), 'non apprise');
    A.reponseFabriquee = OK({});          // le serveur est revenu en arrière
    await A.sync();                       // cet envoi part encore avec les séances (fenêtre dite) ; sa RÉPONSE désapprend
    t('S3c une réponse SANS le marqueur : la capacité est désapprise dès cette réponse', await A.ev(() => _srvFusionSeances === false), 'gardée');
    const n = A.corps.length;
    await A.sync();
    t('S3c …et l\'envoi suivant omet de nouveau les séances', !('sessions' in JSON.parse(A.corps[n])), 'séances envoyées');
    await A.fermer();
  });
  await garde('S3d', async () => {
    const A = await nouveau('s3d', O.email('s3d'));
    await graines(A);
    A.reponseFabriquee = OK({ fusionSeances: true });
    const n0 = A.corps.length;
    await A.sync(); await attendreEnvois(A, n0 + 2, 7000); await pause(400);
    const dernier = dernierPost(A);
    t('S3d (contrôle) l\'envoi à Apps Script porte bien les séances', Array.isArray(dernier.sessions), 'pas de séances');
    t('S3d le corps reçu par le miroir n\'a JAMAIS `sessions` ni `histTronque` tant que le drapeau est posé', A.miroirRecus.length > 0 && A.miroirRecus.every((d) => !('sessions' in d) && !('histTronque' in d)), J(A.miroirRecus.map((d) => Object.keys(d).filter((k) => /sess|tronq/i.test(k)))));
    await A.ev(() => { S.histTronque = false; persist(); });
    const m0 = A.miroirRecus.length;
    await A.sync(); await pause(400);
    t('S3d (contrôle) historique complet : les séances vont au miroir comme avant', A.miroirRecus.length > m0 && A.miroirRecus.slice(m0).some((d) => Array.isArray(d.sessions)), J(A.miroirRecus.slice(m0).map((d) => Object.keys(d).filter((k) => /sess|tronq/i.test(k)))));
    await A.fermer();
  });
  t('M02-B aucune erreur de page non rattrapée', erreursGlobales.length === 0, J(erreursGlobales.slice(0, 3)));
}

/* ───────────────────────────── (G) la porte du miroir, appelée directement ───────────────────────────── */
async function sectionPorte(b, PORT) {
  console.log('\n-- M02-G. La porte du miroir (`_sbSansSeancesTronquees`) --');
  const pg = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
  await pg.route(/script\.google\.com|workers\.dev|supabase\.co/, (r) => r.abort());
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pause(1200);
  const r = await pg.evaluate(() => {
    const f = (typeof _sbSansSeancesTronquees === 'function') ? _sbSansSeancesTronquees : null;
    if (!f) return { absente: true };
    return { tronque: f({ a: 1, sessions: [1], histTronque: true, prs: {} }), complet: f({ a: 1, sessions: [1], prs: {} }), faux: f({ sessions: [1], histTronque: false }), nul: f(null) };
  });
  t('G la porte retire `sessions` ET `histTronque` quand le drapeau est posé', !r.absente && !('sessions' in r.tronque) && !('histTronque' in r.tronque) && r.tronque.a === 1 && 'prs' in r.tronque, J(r));
  t('G …et ne touche à rien sinon (historique complet, drapeau faux, entrée nulle)', !r.absente && Array.isArray(r.complet.sessions) && Array.isArray(r.faux.sessions) && r.nul === null, J(r));
  await pg.context().close();
}

(async () => {
  if (voulu('A')) sectionServeur();
  if (voulu('B') || voulu('G')) {
    const { chromium } = process.env.FT_PLAYWRIGHT ? require(process.env.FT_PLAYWRIGHT) : require('../tests/_playwright.js').chargerPlaywright().pw;
    const srv = serveurStatique();
    await new Promise((r) => srv.listen(0, r));
    const PORT = srv.address().port;
    const b = await chromium.launch({ executablePath: process.env.FT_CHROMIUM || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
    try {
      if (voulu('G')) await sectionPorte(b, PORT);
      if (voulu('B')) await sectionClient(b, PORT);
    } finally { await b.close(); srv.close(); }
  }
  console.log('\n' + ok + ' OK / ' + ko.length + ' rouge');
  ko.forEach((k) => console.log('  rouge : ' + k));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error('CRASH : ' + (e && e.stack || e));
  console.log('\n0 OK / 1 rouge');
  process.exit(2);
});
