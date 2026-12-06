#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* ═════════════════════════════════════════════════════════════════
   BANC M-05 (06/12/2026) — L'AUDIT DES SAUVEGARDES CONNAÎT LES SUPPRESSIONS VOLONTAIRES (NUT-D098 devient interprétable)
   Mandat : E24 §M-05 · docs/STOCKAGE-COMPTES.md §8. Contrôle négatif : tools/mut_m05.py.

   CONDUIT : (A) le VRAI `Code.js` par sa VRAIE porte `doPost` (`nutBackupAudit`), via le serveur de `tests/parcours/nut_secu_p1.js` (R13 : propriétaires et Drive en mémoire, vraie compression) ;
   (C) le VRAI `app.js` dans Chromium : la fonction de rendu de la carte Admin est appelée avec des réponses ÉCRITES par le banc.
   OBSERVE : la réponse brute de la route, les propriétés écrites (aucune), les fichiers Drive (aucun de plus), les courriels (aucun), le texte de la carte.
   NE COUVRE PAS : le vrai Apps Script ni le vrai Drive (relecture simulée), les vrais comptes (aucune donnée réelle n'est lue : « NON TESTÉ » sur la production), le clic réel de l'admin (le rendu est appelé directement).
   ⛔⛔ DONNÉES INVENTÉES SEULEMENT (domaine example.test, repas « repas-fictif-… »). `FT_RACINE=<arbre>` rejoue le banc sur un AUTRE arbre (le « rouge avant » : l'arbre d'avant le correctif).
   [!!] UN PLANTAGE N'EST PAS UN VERT : sortie 2 avec « 0 OK / 1 rouge ». Usage : node tools/banc_m05.js   ·   M05_SEULEMENT=A (serveur) | C (carte)
   ═════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const http = require('http');

const OUTILS_RACINE = path.dirname(__dirname);
const ROOT = process.env.FT_RACINE ? path.resolve(process.env.FT_RACINE) : OUTILS_RACINE;
const SECT = process.env.M05_SEULEMENT || '';
const voulu = (x) => !SECT || SECT.split(',').indexOf(x) >= 0;

let ok = 0;
const ko = [];
function t(nom, cond, detail) {
  if (cond) { ok++; console.log('  OK   ' + nom); }
  else { ko.push(nom); console.log('  !!   ' + nom + '   ' + (detail || '')); }
}

const ALICE = 'alice@example.test', BOB = 'bob@example.test', CAROL = 'carol@example.test', DAVE = 'dave@example.test', ERIC = 'eric@example.test';
/* Une ligne de journal inventée, à la forme réelle (id ≥ 8 caractères). */
const ligne = (tag, n) => ({ date: '2026-09-' + String(1 + (n % 28)).padStart(2, '0'), meal: 'midi', name: 'repas-fictif-' + tag + n, ts: 1758000000000 + n * 60000,
  id: 'm05-' + tag + '-' + n + '-0000000000', kcal: 100 + n, prot: 5, carbs: 10, fat: 2, q: 100, u: 'g', v: 1 });
const copie = (v) => JSON.parse(JSON.stringify(v));
const fichierSauvegarde = (nom, updated, comptes) => ({ name: nom, updated, content: JSON.stringify({ users: comptes.map((c) => ({ email: c.email, data: { profile: { foodLog: c.lignes } } })) }) });

/* ───────────────────────────── (A) LE VRAI Code.js ───────────────────────────── */
function sectionA() {
  const { serveur } = require(path.join(ROOT, 'tests/parcours/nut_secu_p1.js'));
  const poser = (X, email, o) => X.ctx.saveUserData_(email, { email, profile: { name: 'N', foodLog: o.journal || [], foodSupprimes: o.registre, savedFoods: [] },
    recupNut: o.zone ? { v: 1, foodLog: o.zone } : undefined, prs: {}, sessions: [] });
  const auditer = (X) => { const r = X.post({ action: 'nutBackupAudit', token: X.props.IDEES_TOKEN2 }); return r; };

  // ── Le monde : 4 comptes, 2 fichiers de sauvegarde ──
  const A = [1, 2, 3].map((n) => ligne('a', n));                    // lignes VIVANTES d'Alice (au serveur ET dans la sauvegarde)
  const S1 = ligne('a-supp', 1), S2 = ligne('a-supp', 2);           // S1 : au registre seulement ; S2 : au registre ET en zone (une vraie suppression copie la ligne en zone, motif « supprimee »)
  const Z1 = ligne('a-zone', 1);                                    // Z1 : en zone seulement (retirée par un ancien appareil)
  const U1 = ligne('a-inexp', 1), U2 = ligne('a-inexp', 2);         // inexpliquées : ni registre ni zone
  const B1 = ligne('b', 1);
  const D11 = Array.from({ length: 11 }, (_, k) => ligne('c-d098-', k + 1));   // la forme de NUT-D098 : 11 lignes d'un compte absentes du serveur, sans aucune trace
  const C1 = ligne('c', 1), D0 = ligne('d', 0);
  const XD = Object.assign(ligne('d-x', 1), { id: S1.id });         // une ligne de Dave qui PORTE l'identité d'une suppression d'Alice (le registre est PAR COMPTE)

  const monde = (X) => {
    poser(X, ALICE, { journal: copie(A), registre: [{ i: S1.id, t: 1 }, { i: S2.id, t: 2 }],
      zone: [{ t: '2026-12-01T00:00:00Z', m: 'supprimee', l: copie(S2) }, { t: '2026-12-01T00:00:01Z', m: 'retiree', l: copie(Z1) }] });
    poser(X, BOB, { journal: [copie(B1)], registre: [{ i: 'bob-supprime-sans-sauvegarde', t: 3 }] });
    poser(X, CAROL, { journal: [copie(C1)], registre: [{ i: 'carol-sans-rapport-1', t: 4 }, { i: 'carol-sans-rapport-2', t: 5 }] });
    poser(X, DAVE, { journal: [copie(D0)] });
  };
  const sauvegardes = () => [
    fichierSauvegarde('backup-2026-12-05.json', 2000, [
      { email: ALICE, lignes: [...A, S1, S2, Z1, U1, U2].map(copie) }, { email: BOB, lignes: [copie(B1)] },
      { email: CAROL, lignes: [copie(C1), ...D11.map(copie)] }, { email: DAVE, lignes: [copie(D0), copie(XD)] }]),
    fichierSauvegarde('backup-2026-12-04.json', 1000, [{ email: ALICE, lignes: [...A, S1, S2].map(copie) }]),   // le MÊME contenu d'Alice, une nuit plus tôt : jamais recompté
  ];

  const X = serveur({ fichiers: sauvegardes() });
  monde(X);
  const nbFichiers = X.fichiers.length, avant = X.ecritures.length; X.ecritures.length = 0;
  const r = auditer(X), c = (r.j && r.j.comparaison) || {};
  const txt = r.t || '';
  t('A1 · la route répond (status ok) sur un monde de 4 comptes et 2 sauvegardes', r.j.status === 'ok' && r.j.fichiersLus === 2, txt.slice(0, 160));
  t('A2 · le TOTAL des lignes absentes du serveur est inchangé (17) — l\'ancien compteur reste lisible', c.lignesDansSauvegardesAbsentesDuServeur === 17, 'total=' + c.lignesDansSauvegardesAbsentesDuServeur);
  t('A3 · 2 lignes sont des suppressions VOLONTAIRES (identité au registre du compte) — S2, au registre ET en zone, compte ici et non en zone', c.lignesAbsentesSupprimeesVolontairement === 2, 'supprimées=' + c.lignesAbsentesSupprimeesVolontairement);
  t('A4 · 1 ligne est GARDÉE EN ZONE de récupération (retirée sans suppression déclarée)', c.lignesAbsentesGardeesEnZone === 1, 'zone=' + c.lignesAbsentesGardeesEnZone);
  t('A5 · 14 lignes restent INEXPLIQUÉES (2 d\'Alice + les 11 de la forme NUT-D098 + 1 de Dave) dans 3 comptes', c.lignesAbsentesInexpliquees === 14 && c.comptesAvecLignesInexpliquees === 3,
    'inexpliquées=' + c.lignesAbsentesInexpliquees + ' comptes=' + c.comptesAvecLignesInexpliquees);
  t('A6 · la décomposition est EXACTE : supprimées + gardées + inexpliquées = total (aucune ligne ni oubliée ni comptée deux fois)',
    c.lignesAbsentesSupprimeesVolontairement + c.lignesAbsentesGardeesEnZone + c.lignesAbsentesInexpliquees === c.lignesDansSauvegardesAbsentesDuServeur);
  t('A7 · le nombre de suppressions DÉCLARÉES au serveur est dit (2 + 1 + 2 = 5), même quand la ligne n\'est dans aucune sauvegarde', c.suppressionsDeclarees === 5, 'déclarées=' + c.suppressionsDeclarees);
  t('A8 · une ligne retrouvée dans deux sauvegardes n\'est comptée qu\'UNE fois (le total ne bouge pas avec la 2ᵉ sauvegarde d\'Alice)', c.lignesDansSauvegardesAbsentesDuServeur === 17 && r.j.fichiersLus === 2);
  t('A9 · le registre est PAR COMPTE : une ligne de Dave qui porte l\'identité d\'une suppression d\'Alice reste inexpliquée',
    (() => { const Y = serveur({ fichiers: [fichierSauvegarde('backup-2026-12-05.json', 2000, [{ email: DAVE, lignes: [copie(D0), copie(XD)] }])] });
      poser(Y, ALICE, { journal: copie(A), registre: [{ i: S1.id, t: 1 }] }); poser(Y, DAVE, { journal: [copie(D0)] });
      const cc = (auditer(Y).j.comparaison) || {}; return cc.lignesAbsentesInexpliquees === 1 && cc.lignesAbsentesSupprimeesVolontairement === 0; })());
  t('A10 · LA FORME NUT-D098 : 11 lignes absentes d\'un compte qui n\'a que des suppressions SANS RAPPORT → 11 inexpliquées, 0 supprimée (rien n\'est dissous par un registre étranger)',
    (() => { const Y = serveur({ fichiers: [fichierSauvegarde('backup-2026-12-05.json', 2000, [{ email: CAROL, lignes: [copie(C1), ...D11.map(copie)] }])] });
      poser(Y, CAROL, { journal: [copie(C1)], registre: [{ i: 'carol-sans-rapport-1', t: 4 }] });
      const cc = (auditer(Y).j.comparaison) || {}; return cc.lignesAbsentesInexpliquees === 11 && cc.lignesAbsentesSupprimeesVolontairement === 0 && cc.lignesAbsentesGardeesEnZone === 0; })());
  t('A11 · LECTURE SEULE : aucune propriété écrite ou supprimée, aucun fichier Drive de plus, aucun courriel', X.ecritures.length === 0 && X.fichiers.length === nbFichiers && X.mails.length === 0,
    'écritures=' + X.ecritures.join(',') + ' fichiers=' + X.fichiers.length + '/' + nbFichiers + ' courriels=' + X.mails.length);
  t('A12 · AUCUNE donnée personnelle en sortie : ni adresse, ni nom de repas, ni identité de ligne ou de suppression',
    !/example\.test|repas-fictif|m05-|bob-supprime|carol-sans-rapport/.test(txt), (txt.match(/example\.test|repas-fictif|m05-|bob-supprime|carol-sans-rapport/) || [''])[0]);
  t('A13 · la note explique la décomposition (seules les inexpliquées sont ambiguës)', /INEXPLIQUEES/.test(r.j.note || '') && /zone de recuperation/.test(r.j.note || ''), String(r.j.note).slice(0, 120));

  // ── Entrées abîmées : le compteur ne plante pas et ne compte que les identités valides ──
  const Z = serveur({ fichiers: [fichierSauvegarde('backup-2026-12-05.json', 2000, [{ email: ERIC, lignes: [copie(A[0])] }])] });
  poser(Z, ERIC, { journal: [copie(A[1])], registre: [null, 5, {}, { i: 12 }, 'court', { i: 'identite-valide-1' }, { i: 'identite-valide-1' }, 'identite-en-chaine-2'],
    zone: [null, { l: null }, { t: 1 }, 'x', { t: 2, m: 'retiree', l: 'pas-un-objet' }] });
  Z.props['u_illisible@example.test'] = '{pas du json';
  const rz = auditer(Z), cz = (rz.j && rz.j.comparaison) || {};
  t('A14 · un registre ou une zone abîmés (null, nombres, texte, doublon) et un compte illisible ne font PAS planter l\'audit',
    rz.j.status === 'ok' && cz.lignesDansSauvegardesAbsentesDuServeur === 1 && cz.lignesAbsentesInexpliquees === 1, rz.t.slice(0, 160));
  t('A15 · seules les identités VALIDES comptent comme suppressions déclarées (8 caractères ou plus, une seule fois chacune : 2 sur 8 entrées)', cz.suppressionsDeclarees === 2, 'déclarées=' + cz.suppressionsDeclarees);
}

/* ───────────────────────────── (C) LA CARTE ADMIN (vrai app.js) ───────────────────────────── */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
               '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ico': 'image/x-icon', '.gif': 'image/gif' };
async function sectionC() {
  const { chromium } = require('/opt/node22/lib/node_modules/playwright');
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise((r) => srv.listen(0, r));
  const PORT = srv.address().port;
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  try {
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.route('**/*', (route) => (route.request().url().indexOf('http://127.0.0.1:' + PORT) === 0 ? route.continue() : route.abort()));
    await page.goto('http://127.0.0.1:' + PORT + '/index.html');
    await page.waitForFunction(() => typeof window._nutAuditRendu === 'function', null, { timeout: 15000 });
    const rendu = (d) => page.evaluate((x) => { const e = document.createElement('div'); e.innerHTML = window._nutAuditRendu(x); return e.textContent.replace(/\s+/g, ' '); }, d);
    const base = { status: 'ok', dossierTrouve: true, nbFichiers: 3, fichiersLus: 3, fichiersNonLus: 0, ageJours: 0, fichiersIllisibles: 0, dernierDateISO: '2026-12-05T01:00:00.000Z' };
    const cmp = { comptesServeur: 4, comptesDansSauvegardes: 4, comptesSeulementDansSauvegardes: 0, comptesAvecLignesAbsentesDuServeur: 3, lignesDansSauvegardesAbsentesDuServeur: 17, lignesServeurAbsentesDesSauvegardes: 0 };

    const t1 = await rendu(Object.assign({}, base, { comparaison: Object.assign({}, cmp, { lignesAbsentesSupprimeesVolontairement: 2, lignesAbsentesGardeesEnZone: 1, lignesAbsentesInexpliquees: 14, comptesAvecLignesInexpliquees: 3, suppressionsDeclarees: 5 }) }));
    t('C1 · la carte dit la décomposition : 2 supprimée(s) volontairement · 1 gardée(s) en zone · 14 inexpliquée(s) (3 comptes)',
      /dont 2 supprimée\(s\) volontairement/.test(t1) && /1 gardée\(s\) en zone de récupération/.test(t1) && /14 inexpliquée\(s\) \(3 compte\(s\)\)/.test(t1), t1.slice(0, 400));
    t('C2 · avec des inexpliquées, la carte garde son avertissement « ambiguës … jamais restaurées d\'office »', /ambiguës/.test(t1) && /jamais restaurées d'office/.test(t1), t1.slice(0, 400));

    const t2 = await rendu(Object.assign({}, base, { comparaison: Object.assign({}, cmp, { lignesDansSauvegardesAbsentesDuServeur: 3, lignesAbsentesSupprimeesVolontairement: 3, lignesAbsentesGardeesEnZone: 0, lignesAbsentesInexpliquees: 0, comptesAvecLignesInexpliquees: 0, suppressionsDeclarees: 3 }) }));
    t('C3 · quand TOUTES les absences ont une raison (0 inexpliquée), la carte ne parle plus de lignes « ambiguës »', /dont 3 supprimée\(s\) volontairement/.test(t2) && !/ambiguës/.test(t2), t2.slice(0, 400));

    const t3 = await rendu(Object.assign({}, base, { comparaison: Object.assign({}, cmp, { lignesDansSauvegardesAbsentesDuServeur: 5 }) }));
    t('C4 · un serveur plus ancien (sans décomposition) garde l\'ancien texte : « ambiguës », sans « dont … » (l\'app peut être publiée avant le serveur)', /ambiguës/.test(t3) && !/dont /.test(t3), t3.slice(0, 400));
  } finally { await b.close(); srv.close(); }
}

(async () => {
  if (voulu('A')) sectionA();
  if (voulu('C')) await sectionC();
  console.log('\n' + ok + ' OK / ' + ko.length + ' rouge');
  ko.forEach((k) => console.log('  rouge : ' + k));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error('CRASH : ' + (e && e.stack || e));
  console.log('\n0 OK / 1 rouge');
  process.exit(2);
});
