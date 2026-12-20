'use strict';
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* BANC OBSERVATOIRE (OBS-LECTURE-01 · OBS-FIABILITE-01 · OBS-ACTIVITE-01) — versé au dépôt le 20/12/2026 sur GO de Michel (réserve R1).
   Pourquoi il existe : le témoin SEC-ADMIN-02 de `banc_sec_admin` ne peut PAS rougir pour les routes qui lisent le Sheet (retirer le contrôle
   de jeton de `getActivity` laissait 71/71). Ce banc a un vrai DOUBLE DE FEUILLE et rougit (mutants M1, M13). Données 100 % fictives.
   Le code testé est l'EXTRAIT MÉCANIQUE de Code.js (aucune ligne réécrite) : un repère introuvable ARRÊTE le banc (code 3), il ne devine pas.
   Usage : node tools/banc_observatoire.js [Code.js]            (banc complet : exit 1 si un témoin rougit)
           node tools/banc_observatoire.js --mutations           (contrôle négatif : chaque mutant doit être TUÉ ; exit 1 sinon)
           node tools/banc_observatoire.js --mutant N [Code.js]  ·  --liste */
const fs = require('fs'), crypto = require('crypto'), path = require('path');
const ARGS = process.argv.slice(2);
const SRC = ARGS.filter((a, i) => !a.startsWith('--') && !(ARGS[i - 1] === '--mutant'))[0] || path.join(path.dirname(__dirname), 'Code.js');
const MUT = ARGS.indexOf('--mutant') >= 0 ? +ARGS[ARGS.indexOf('--mutant') + 1] : 0;

/* ── Extraction mécanique (même règle que l'ancien obs_extract2.sh, portée en JS) ───────────────────────── */
function extraire(texte) {
  const L = texte.split('\n');
  const fn = (pat) => { const i = L.findIndex((l) => l.startsWith(pat)); if (i < 0) { console.log('REPÈRE INTROUVABLE : ' + pat); process.exit(3); } const out = []; for (let j = i; j < L.length; j++) { out.push(L[j]); if (L[j].startsWith('}')) break; } return out.join('\n'); };
  const un = (re) => { const l = L.find((x) => re.test(x)); if (!l) { console.log('REPÈRE INTROUVABLE : ' + re); process.exit(3); } return l; };
  const blk = (pat) => { const i = L.findIndex((l) => l.includes(pat)); if (i < 0) { console.log('REPÈRE INTROUVABLE : ' + pat); process.exit(3); } const out = []; for (let j = i; j < L.length; j++) { out.push(L[j]); if (L[j] === '  }') break; } return out.join('\n'); };
  return [fn('function json_('), fn('function _checkIdeesTok_('), fn('function _safeCell_('), un(/^function _safeRow_/), un(/^function _getSheet_/), fn('function _dstr_('),
    un(/^const _SEUIL_CLAIR_/), fn('function _empreinte_('), un(/^var _AUTH_SANS_VERROU_/), fn('function _authSerie_('), fn('function _obsCleNom_('), un(/^var _OBS_NOM_MAX_/),
    fn('function handleLogSearchMiss_('), fn('function handleLogCustomExercise_('), fn('function _logSearchMissCore_('), fn('function _logCustomExerciseCore_('),
    'function route(p) {', blk("if (p.action === 'getCustomEx') {"), blk("if (p.action === 'getSearchMiss') {"), blk("if (p.action === 'getActivity') {"),
    "  return json_({status:'error', error:'unknown'});", '}'].join('\n');
}
let code = extraire(fs.readFileSync(SRC, 'utf8'));
if (/[A-Za-z0-9]@[A-Za-z0-9]/.test(code)) { console.log('ARROBASE présent dans l\'extrait — arrêt'); process.exit(3); }

/* ── Mutants : chacun doit faire rougir au moins un témoin ───────────────────────── */
const MUTANTS = [
  null,
  [/if \(!_checkIdeesTok_\(p\.token\)\) return json_\(\{status:'error', error:'token'\}\);\n    try \{\n      const shm/, "try {\n      const shm", 'M1 getSearchMiss sans contrôle de jeton'],
  [/\(nP >= _SEUIL_CLAIR_\)/, '(nP >= 1)', 'M2 seuil du terme abaissé à 1'],
  [/\(nP >= _SEUIL_CLAIR_\)/, '(true)', 'M3 terme toujours clair'],
  [/const nP = \+\(r\[3\] \|\| 0\);/, "const nP = +(r[3] || 0); var _ids = String(r[4] || '');", 'M4 (neutre) variable inutile'],
  [/genre: String\(r\[2\] \|\| ''\), personnes: nP,/, "genre: String(r[2] || ''), personnes: nP, ids: String(r[4] || ''),", 'M5 fuite des IDs anonymes (recherches)'],
  [/sources:srcsLu, personnes:nPers/, "sources:srcsLu, personnes:nPers, ids:String(r[3] || '')", 'M6 fuite des IDs anonymes (exercices)'],
  [/const nPers  = String\(r\[3\] \|\| ''\)\.split\(', '\)\.filter\(Boolean\)\.length;/, 'const nPers  = +(r[2] || 0);', 'M7 personnes = signalements (confusion personnes/occurrences)'],
  [/const srcsLu = String\(r\[8\] \|\| ''\)/, "const srcsLu = String(r[7] || '')", 'M8 mauvaise colonne pour la source'],
  [/outm\.sort\(function\(a,b\)\{ return \(b\.personnes-a\.personnes\)/, 'outm.sort(function(a,b){ return (a.personnes-b.personnes)', 'M9 tri inversé'],
  [/first:_dstr_\(r\[5\]\), last:_dstr_\(r\[6\]\)\}\);\n      \}\n      outm/, 'first:_dstr_(r[4]), last:_dstr_(r[6])});\n      }\n      outm', 'M10 mauvaise colonne de date'],
  [/if \(!shm\) return json_\(\{status:'ok', count:0, recherches:\[\]\}\);/, 'if (!shm) { _getSheet_().insertSheet("Recherches sans résultat"); return json_({status:"ok", count:0, recherches:[]}); }', 'M11 écriture : crée la feuille'],
  [/\.split\(', '\)\.filter\(Boolean\)\.length;\n        out\.push/, ".split(', ').length;\n        out.push", 'M12 comptage sans filter(Boolean) (case vide = 1 personne)'],
  [/if \(!_checkIdeesTok_\(p\.token\)\) return json_\(\{status:'error', error:'token'\}\);\n    try \{\n      const shu/, "try {\n      const shu", 'M13 getActivity sans contrôle de jeton'],
  [/if \(age <= JOUR\) a1\+\+;/, 'if (age <= 2 * JOUR) a1++;', 'M14 fenêtre « 1 jour » élargie à 2 jours'],
  [/if \(lab\.indexOf\('premium'\) === 0 \|\| lab === 'lifetime'\) prem\+\+; else grat\+\+;/, 'if (lab) prem++; else grat++;', 'M15 premium = toute étiquette non vide'],
  [/return json_\(\{status:'ok', comptes:tot, actifs:\{j1:a1, j7:a7, j30:a30\}, premium:prem, gratuit:grat, sansDate:sansDate, limites:lim\}\);/, "return json_({status:'ok', comptes:tot, actifs:{j1:a1, j7:a7, j30:a30}, premium:prem, gratuit:grat, sansDate:sansDate, limites:lim, liste: du.slice(1).map(function(x){return x[0];})});", 'M16 fuite des adresses (liste des comptes)'],
  [/var r = _authSerie_\(function\(\) \{ return _logCustomExerciseCore_\(body\); \}, 4000\);\n    return \(r === _AUTH_SANS_VERROU_\) \? json_\(\{status:'busy'\}\) : r;/, 'var r = _logCustomExerciseCore_(body); return r;', 'M17 exercices manquants sans verrou'],
  [/var r = _authSerie_\(function\(\) \{ return _logSearchMissCore_\(body\); \}, 4000\);\n    return \(r === _AUTH_SANS_VERROU_\) \? json_\(\{status:'busy'\}\) : r;/, 'var r = _logSearchMissCore_(body); return r;', 'M18 recherches sans résultat sans verrou'],
  [/t = t\.replace\(\/\[\^a-z0-9\]\/g, ' '\)\.replace\(\/\\s\+\/g, ' '\)\.trim\(\);/, "t = t.replace(/\\s+/g, ' ').trim();", 'M19 clé : ponctuation non retirée'],
  [/try \{ t = t\.normalize\('NFD'\)\.replace\(\/\[\\u0300-\\u036f\]\/g, ''\); \} catch \(e\) \{\}/, '', 'M20 clé : accents non retirés'],
  [/return t \|\| brut;/, 'return t;', 'M21 clé vide commune (noms sans lettre latine)'],
  [/ \|\| name\.length > _OBS_NOM_MAX_\) return json_\(\{status:'ok'\}\);/, ') return json_({status:"ok"});', 'M22 plafond de 80 caractères retiré'],
  [/return \(r === _AUTH_SANS_VERROU_\) \? json_\(\{status:'busy'\}\) : r;\n  \} catch \(err\) \{ return json_\(\{status:'error', error: err\.message\}\); \}\n\}\nfunction handleLogCustomExercise_/, 'return r;\n  } catch (err) { return json_({status:"error", error: err.message}); }\n}\nfunction handleLogCustomExercise_', 'M23 recherches : « occupé » non signalé'],
  [/try \{ return fn\(\); \} finally \{ try \{ v\.releaseLock\(\); \} catch \(e\) \{\} \}/, 'try { return fn(); } finally { }', 'M24 verrou jamais relâché'],
  [/if \(_obsCleNom_\(data\[i\]\[0\]\) === _obsCleNom_\(name\)\)/, 'if (String(data[i][0] || "") === name)', 'M25 comparaison sensible à la casse/accents (clé non appliquée à la ligne lue)'],
];
if (ARGS.indexOf('--liste') >= 0) { console.log(MUTANTS.slice(1).map((m, i) => (i + 1) + ' ' + m[2]).join('\n')); process.exit(0); }
if (ARGS.indexOf('--mutations') >= 0) {
  const cp = require('child_process'); let surv = 0, n = 0;
  for (let i = 1; i < MUTANTS.length; i++) { n++; const r = cp.spawnSync(process.execPath, [__filename, '--mutant', String(i), SRC], { encoding: 'utf8' }); const ok = (MUTANTS[i][2].indexOf('(neutre)') >= 0) ? r.status === 4 : r.status === 0; if (!ok) { surv++; console.log('  SURVIVANT/INVALIDE M' + i + ' : ' + MUTANTS[i][2] + ' (exit ' + r.status + ')'); } }
  console.log('Contrôle négatif observatoire : ' + (n - surv) + ' / ' + n + ' conformes'); process.exit(surv ? 1 : 0);
}
if (MUT) {
  const m = MUTANTS[MUT];
  if (!m) { console.log('mutant inconnu'); process.exit(2); }
  const avant = code; code = code.replace(m[0], m[1]);
  if (m[2].indexOf('(neutre)') < 0 && code === avant) { console.log('MUTANT NON APPLIQUÉ : ' + m[2]); process.exit(3); }
  console.log('mutant : ' + m[2]);
}

/* ── Doubles Apps Script (fictifs) ───────────────────────────────────────────────── */
const PROPS = {};
const FEUILLES = {};            // nom -> tableau de lignes (ligne 0 = en-têtes)
let HOOK = null; let LOCKMODE = 'ok';
const LOCK = { held: false, tryLock() { if (LOCKMODE === 'busy' || LOCKMODE === 'throw') { if (LOCKMODE === 'throw') throw new Error('lock'); return false; } if (this.held) return false; this.held = true; return true; }, releaseLock() { this.held = false; } };
global.LockService = { getUserLock() { return LOCK; } };
let ECRITURES = 0;              // toute écriture hors des handlers de collecte est comptée
let ECRIT_PAR_ROUTE = false;
function mkSheet(nom) {
  const rows = FEUILLES[nom];
  const rng = (r, c, nr, nc) => ({
    setValues(v) { ECRITURES++; for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { rows[r - 1 + i] = rows[r - 1 + i] || []; rows[r - 1 + i][c - 1 + j] = v[i][j]; } return this; },
    setFontWeight() { return this; }, getValue() { return (rows[r - 1] || [])[c - 1]; }, setValue(v) { ECRITURES++; rows[r - 1] = rows[r - 1] || []; rows[r - 1][c - 1] = v; return this; },
  });
  return { appendRow(a) { ECRITURES++; rows.push(a.slice()); }, getDataRange() { return { getValues: () => { if (HOOK) { const h = HOOK; HOOK = null; h(); } return rows.map(r => r.slice()); } }; },
    getRange: rng, setFrozenRows() {} };
}
const SS = {
  getSheetByName(n) { return FEUILLES[n] ? mkSheet(n) : null; },
  insertSheet(n) { ECRITURES++; FEUILLES[n] = []; return mkSheet(n); },
};
global.SpreadsheetApp = { openById() { return SS; } };
global.SHEET_ID_ = 'FICTIF';
global.PropertiesService = { getScriptProperties() { return { getProperty(k) { return PROPS[k] === undefined ? null : PROPS[k]; } }; } };
global.ContentService = { MimeType: { JSON: 'json' }, createTextOutput(s) { return { s, setMimeType() { return this; } }; } };
global.Utilities = { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  computeDigest(a, s) { return Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => b > 127 ? b - 256 : b); } };
// eslint-disable-next-line no-eval
const api = new Function(code + '\nreturn {route, handleLogSearchMiss_, handleLogCustomExercise_, _obsCleNom_};')();
const rep = (o) => { try { return JSON.parse(o.s); } catch (e) { return { status: '(sortie illisible)' }; } };
process.on('uncaughtException', (e) => { console.log((MUT ? 'MUTANT ' + MUT + ' : ' : 'BANC : ') + 'CRASH du banc (' + String(e && e.message).slice(0, 80) + ') = ' + (MUT ? 'détecté' : 'ROUGE')); process.exit(MUT ? 0 : 1); });
const GET = (p) => rep(api.route(p));

/* ── Mini cadre de test ───────────────────────────────────────────────────────────── */
let ok = 0, ko = 0; const rouges = [];
function T(nom, cond, detail) { if (cond) ok++; else { ko++; rouges.push(nom + (detail ? ' → ' + detail : '')); } }
const TOK = 'jeton-fictif-0123456789';
function reset() { HOOK = null; LOCKMODE = 'ok'; LOCK.held = false; for (const k of Object.keys(FEUILLES)) delete FEUILLES[k]; for (const k of Object.keys(PROPS)) delete PROPS[k]; ECRITURES = 0; PROPS.IDEES_TOKEN2 = TOK; }
const miss = (terme, id, genre) => api.handleLogSearchMiss_({ terme, anonId: id, genre });
const cex = (name, id, extra) => api.handleLogCustomExercise_(Object.assign({ name, anonId: id, group: 'Dos' }, extra || {}));

/* ===== A. DROITS D'ACCÈS (jeton d'abord) ===== */
reset(); miss('zzz fictif', 'ID-AAA-1'); miss('zzz fictif', 'ID-BBB-2'); miss('zzz fictif', 'ID-CCC-3'); cex('Exo fictif', 'ID-AAA-1', { source: 'perso' });
for (const [nom, p] of [['sans jeton', { action: 'getSearchMiss' }], ['jeton vide', { action: 'getSearchMiss', token: '' }], ['mauvais jeton', { action: 'getSearchMiss', token: 'mauvais-jeton-12345' }],
                         ['jeton tronqué', { action: 'getSearchMiss', token: TOK.slice(0, 10) }], ['jeton null', { action: 'getSearchMiss', token: null }]]) {
  const r = GET(p); const t = JSON.stringify(r);
  T('A ' + nom + ' : refusé', r.status === 'error' && r.error === 'token', t);
  T('A ' + nom + ' : aucune donnée dans le refus', !('recherches' in r) && !('count' in r) && !/zzz fictif|ID-AAA|personnes/.test(t), t);
}
{ delete PROPS.IDEES_TOKEN2; const r = GET({ action: 'getSearchMiss', token: TOK }); T('A propriété absente → route FERMÉE', r.status === 'error' && !('recherches' in r)); PROPS.IDEES_TOKEN2 = 'court'; const r2 = GET({ action: 'getSearchMiss', token: 'court' }); T('A jeton configuré trop court (<12) → FERMÉE', r2.status === 'error'); PROPS.IDEES_TOKEN2 = TOK; }
{ const r = GET({ action: 'getCustomEx' }); T('A getCustomEx sans jeton : toujours refusé (non-régression)', r.status === 'error' && !('exercices' in r)); }
{ const r = GET({ action: 'getSearchMiss', token: '  ' + TOK + ' ' }); T('A jeton avec espaces : même comportement que les autres routes (trim)', r.status === 'ok'); }
T('A aucune écriture par les routes de lecture', (() => { const e0 = ECRITURES; GET({ action: 'getSearchMiss', token: TOK }); GET({ action: 'getCustomEx', token: TOK }); return ECRITURES === e0; })());

/* ===== B. getSearchMiss : exactitude, seuil, absence de fuite ===== */
reset();
{ const r = GET({ action: 'getSearchMiss', token: TOK }); T('B feuille absente → ok, 0, []', r.status === 'ok' && r.count === 0 && Array.isArray(r.recherches) && r.recherches.length === 0, JSON.stringify(r)); T('B feuille absente : lecture ne la crée PAS', !FEUILLES['Recherches sans résultat'] && ECRITURES === 0); }
reset();
miss('Gâteau Léa fictif', 'ID-A', 'aliment');            // 1 personne
miss('curl fictif', 'ID-A'); miss('curl fictif', 'ID-B');   // 2 personnes
for (const id of ['ID-A', 'ID-B', 'ID-C']) miss('biceps marteau', id);   // 3 personnes → clair
for (let i = 0; i < 6; i++) miss('même personne', 'ID-A');   // 6 occurrences, 1 personne
for (const id of ['ID-A', 'ID-B', 'ID-C', 'ID-D', 'ID-E']) miss('Tractions lestées', id);   // 5 personnes
{
  const r = GET({ action: 'getSearchMiss', token: TOK }), t = JSON.stringify(r);
  const par = (x) => r.recherches.find(e => e.terme === x);
  T('B statut ok + count = lignes', r.status === 'ok' && r.count === 5 && r.recherches.length === 5, t);
  T('B 5 personnes : terme clair + personnes=5', par('Tractions lestées') && par('Tractions lestées').personnes === 5, t);
  T('B 3 personnes : terme clair (seuil atteint pile)', par('biceps marteau') && par('biceps marteau').personnes === 3, t);
  const masq = r.recherches.filter(e => e.terme === '');
  T('B 3 lignes masquées (1, 2 et « même personne » à 1)', masq.length === 3, t);
  T('B 1 personne : terme masqué, personnes=1', masq.some(e => e.personnes === 1), t);
  T('B 2 personnes : terme masqué, personnes=2', masq.some(e => e.personnes === 2), t);
  T('B 6 occurrences d\'UNE personne = 1 personne (pas 6)', masq.filter(e => e.personnes === 1).length === 2, t);
  T('B terme masqué n\'apparaît NULLE PART en clair (ni gâteau, ni curl, ni même personne)', !/Gâteau|curl fictif|même personne/.test(t), t);
  T('B aucun identifiant anonyme dans la sortie', !/ID-[A-E]\b/.test(t) && !/anon|"ids"|"id"/i.test(t), t);
  T('B aucune empreinte dans la sortie', !/[0-9a-f]{16}/.test(t), t);
  T('B tri : plus de personnes d\'abord', r.recherches[0].personnes === 5 && r.recherches[1].personnes === 3, t);
  T('B genre rendu (aliment/exercice)', masq.some(e => e.genre === 'aliment') && par('biceps marteau').genre === 'exercice', t);
  T('B dates AAAA-MM-JJ', r.recherches.every(e => /^\d{4}-\d{2}-\d{2}$/.test(e.first) && /^\d{4}-\d{2}-\d{2}$/.test(e.last)), t);
  T('B champs exacts (pas de champ en trop)', r.recherches.every(e => Object.keys(e).sort().join() === 'first,genre,last,personnes,terme'), t);
  T('B aucune écriture pendant la lecture', (() => { const e0 = ECRITURES; GET({ action: 'getSearchMiss', token: TOK }); return ECRITURES === e0; })());
}
// double garde : une ligne éditée à la main avec un terme alors que < 3 personnes
reset(); FEUILLES['Recherches sans résultat'] = [['Empreinte', 'Terme', 'Type', 'Personnes', 'IDs anonymes', 'Première date', 'Dernière date'], ['abcd', 'terme édité à la main', 'exercice', 2, 'X, Y', '2026-12-01', '2026-12-02']];
{ const r = GET({ action: 'getSearchMiss', token: TOK }); T('B ligne éditée à la main (<3 pers.) : terme TOUJOURS masqué', r.recherches[0].terme === '' && r.recherches[0].personnes === 2, JSON.stringify(r)); }
// lignes vides / dates objets Date / personnes non numérique
/* NIT mesuré : une case « Personnes » non numérique (édition manuelle du Sheet) sort `null` (NaN sérialisé), le client l'affiche « 0 pers. » via (+x||0) — sans danger. */
reset(); FEUILLES['Recherches sans résultat'] = [['h'], [''], ['e1', 'x', 'exercice', 'abc', '', new Date('2026-12-05T10:00:00Z'), new Date('2026-12-06T10:00:00Z')]];
{ const r = GET({ action: 'getSearchMiss', token: TOK }); T('B ligne vide ignorée, personnes non numérique → 0 sans planter, dates Date → AAAA-MM-JJ', r.status === 'ok' && r.count === 1 && (r.recherches[0].personnes === 0 || r.recherches[0].personnes === null) && r.recherches[0].first === '2026-12-05' && r.recherches[0].terme === '', JSON.stringify(r)); }
// terme à injection de formule (écrit avec apostrophe par _safeRow_) : la sortie reste une chaîne
reset(); for (const id of ['A', 'B', 'C']) miss('=1+1 fictif', id);
{ const r = GET({ action: 'getSearchMiss', token: TOK }); T('B terme « =… » : sortie chaîne, pas d\'exécution', typeof r.recherches[0].terme === 'string', JSON.stringify(r)); }

/* ===== C. getCustomEx : nouveaux champs, comptage exact, non-régression ===== */
reset();
cex('Exo un', 'ID-1', { source: 'perso', musclesP: ['Dos'], musclesS: ['Biceps'] });
cex('Exo un', 'ID-2', { source: 'perso' }); cex('Exo un', 'ID-2', { source: 'milo' }); cex('Exo un', 'ID-3', { source: 'import' });   // 3 personnes, 4 signalements, 3 sources
cex('Exo deux', 'ID-1', { source: 'milo' });                                                     // 1 personne, milo seul
cex('Exo trois', 'ID-1'); cex('Exo trois', 'ID-1'); cex('Exo trois', 'ID-1');                    // 3 signalements, 1 personne, source par défaut = perso
cex('Exo quatre', undefined, { source: 'perso' });                                                // sans anonId → « anon »
cex('Exo quatre', undefined, { source: 'perso' });
FEUILLES['Exercices manquants'].push(['Exo ancien', 'Jambes', 2, 'ID-8, ID-9', '2026-11-01', '2026-11-02', '', '']);   // ligne d'avant ft-v1166 : colonne I absente
FEUILLES['Exercices manquants'].push(['Exo trou', 'Jambes', 1, '', '2026-11-01', '2026-11-02', '', '', '']);            // IDs vides
FEUILLES['Exercices manquants'].push(['Exo virgule', 'Jambes', 1, 'ID-1, , ID-2, ', '2026-11-01', '2026-11-02', '', '', 'perso']);   // séparateurs dégradés
{
  const r = GET({ action: 'getCustomEx', token: TOK }), t = JSON.stringify(r), e = (n) => r.exercices.find(x => x.name === n);
  T('C statut ok', r.status === 'ok' && r.count === 7, t);
  T('C « Exo un » : 3 personnes distinctes, 4 signalements', e('Exo un').personnes === 3 && e('Exo un').count === 4, t);
  T('C « Exo un » : sources perso+milo+import (accumulées)', e('Exo un').sources.slice().sort().join() === 'import,milo,perso', t);
  T('C « Exo trois » : 3 signalements = 1 personne', e('Exo trois').personnes === 1 && e('Exo trois').count === 3, t);
  T('C « Exo trois » : source par défaut = perso', e('Exo trois').sources.join() === 'perso', t);
  T('C « Exo deux » : milo seul', e('Exo deux').sources.join() === 'milo' && e('Exo deux').personnes === 1, t);
  T('C ligne ancienne (sans colonne I) : sources=[] sans planter, personnes=2', e('Exo ancien').sources.length === 0 && e('Exo ancien').personnes === 2, t);
  T('C IDs vides : personnes=0', e('Exo trou').personnes === 0, t);
  T('C séparateurs dégradés : cases vides non comptées (2)', e('Exo virgule').personnes === 2, t);
  T('C LIMITE CONNUE : sans anonId, tous comptent pour « anon » = 1 personne', e('Exo quatre').personnes === 1 && e('Exo quatre').count === 2, t);
  T('C aucun identifiant anonyme dans la sortie', !/ID-\d/.test(t) && !/"anon"/.test(t) && !/"ids"/i.test(t), t);
  T('C champs exacts (anciens + 2 nouveaux, rien d\'autre)', r.exercices.every(x => Object.keys(x).sort().join() === 'count,first,group,last,musclesP,musclesS,name,personnes,sources'), t);
  T('C non-régression : muscles et groupe inchangés', e('Exo un').musclesP === 'Dos' && e('Exo un').musclesS === 'Biceps' && e('Exo un').group === 'Dos', t);
  T('C tri inchangé : plus demandés d\'abord', r.exercices[0].name === 'Exo un', t);
  T('C feuille absente → ok, 0, []', (() => { reset(); const x = GET({ action: 'getCustomEx', token: TOK }); return x.status === 'ok' && x.count === 0 && x.exercices.length === 0; })());
}
/* ===== D. Route inconnue : rien d'autre n'est servi ===== */
reset(); { const r = GET({ action: 'getSearchMissX', token: TOK }); T('D route voisine inconnue → rien', r.status === 'error' && r.error === 'unknown'); }


/* ===== E. OBS-FIABILITE-01 : verrou + clé de nom ===== */
const nbLignes = (nom) => (FEUILLES[nom] || []).length - 1;
reset();
{ const a = cex('Développé couché (ECH)', 'ID-1'); const b2 = cex('developpe couche ech', 'ID-2'); const c2 = cex('  DÉVELOPPÉ   COUCHÉ  (ech) ', 'ID-3');
  const f = FEUILLES['Exercices manquants'];
  T('E variantes d\'un même nom (accents, ponctuation, casse, espaces) → UNE ligne', nbLignes('Exercices manquants') === 1, JSON.stringify(f));
  T('E ... compteur 3 et 3 personnes distinctes', f && f[1][2] === 3 && String(f[1][3]).split(', ').length === 3, JSON.stringify(f && f[1]));
  T('E ... le nom d\'origine (première forme) est conservé tel quel', f && f[1][0] === 'Développé couché (ECH)', JSON.stringify(f && f[1])); }
reset();
FEUILLES['Exercices manquants'] = [['Exercice','Groupe','Signalements','IDs anonymes','Première date','Dernière date','Muscles principaux','Muscles secondaires','Source'], ['Développé Couché (ECH)', 'Pecs', 2, 'ID-8, ID-9', '2026-11-01', '2026-11-02', '', '', 'perso']];
{ cex('developpe couche ech', 'ID-1'); T('E ancienne ligne (écrite avant) retrouvée par la clé : pas de 2ᵉ ligne', nbLignes('Exercices manquants') === 1 && FEUILLES['Exercices manquants'][1][2] === 3, JSON.stringify(FEUILLES['Exercices manquants'])); }
reset(); { cex('x'.repeat(81), 'ID-1'); cex('x'.repeat(80), 'ID-1'); T('E nom de 81 caractères refusé (aucune ligne), 80 accepté', nbLignes('Exercices manquants') === 1, JSON.stringify(FEUILLES['Exercices manquants'])); }
reset(); { cex('腹筋運動', 'ID-1'); cex('背中運動', 'ID-2'); cex('??', 'ID-1'); cex('!!', 'ID-2'); T('E noms sans lettre latine : clé de repli = brut → 4 lignes distinctes (pas une clé vide commune)', nbLignes('Exercices manquants') === 4, JSON.stringify((FEUILLES['Exercices manquants'] || []).map(r => r[0]))); }
reset(); { T('E _obsCleNom_ == _normEx de l\'app sur 6 cas', [['Développé couché (ECH)', 'developpe couche ech'], ['  Curl--Marteau ', 'curl marteau'], ['Squat\u00a0bulgare', 'squat bulgare'], ['ÉCARTÉS Poulie', 'ecartes poulie'], ['A', 'a'], ['', '']].every(([i, o]) => api._obsCleNom_(i) === o), JSON.stringify(['Développé couché (ECH)', '  Curl--Marteau ', 'Squat\u00a0bulgare'].map(api._obsCleNom_))); }
// verrou : occupé → busy, aucune écriture ; exception du service → busy ; verrou relâché après chaque appel
reset(); LOCKMODE = 'busy'; { const e0 = ECRITURES; const r1 = rep(cex('Exo occupé', 'ID-1')); const r2 = rep(miss('terme occupé', 'ID-1')); T('E verrou occupé : exercices manquants → busy, aucune écriture', r1.status === 'busy' && ECRITURES === e0, JSON.stringify(r1)); T('E verrou occupé : recherches sans résultat → busy, aucune écriture', r2.status === 'busy' && ECRITURES === e0, JSON.stringify(r2)); }
reset(); LOCKMODE = 'throw'; { const r1 = rep(cex('Exo panne verrou', 'ID-1')); T('E service de verrou en panne → busy (jamais une erreur, jamais une écriture sans verrou)', r1.status === 'busy' && !FEUILLES['Exercices manquants'], JSON.stringify(r1)); }
reset(); { cex('Exo libère', 'ID-1'); miss('terme libère', 'ID-1'); T('E verrou relâché après chaque appel', LOCK.held === false); const sv = global.SpreadsheetApp; global.SpreadsheetApp = { openById() { throw new Error('panne Sheets'); } }; const r1 = rep(cex('Exo panne', 'ID-1')); global.SpreadsheetApp = sv; T('E panne du Sheet : statut error ET verrou relâché', r1.status === 'error' && LOCK.held === false, JSON.stringify(r1)); }
// simultanéité : un 2ᵉ appel survient PENDANT la lecture du 1er
reset(); { let r2; HOOK = () => { r2 = rep(cex('Exo simultané', 'ID-2')); }; cex('Exo simultané', 'ID-1');
  T('E simultané (exercices) : le 2ᵉ appel est écarté (busy), UNE ligne, compteur juste = 1', r2 && r2.status === 'busy' && nbLignes('Exercices manquants') === 1 && FEUILLES['Exercices manquants'][1][2] === 1, JSON.stringify({ r2, f: FEUILLES['Exercices manquants'] })); }
reset(); { let r2; HOOK = () => { r2 = rep(miss('mot simultané', 'ID-2')); }; miss('mot simultané', 'ID-1');
  T('E simultané (recherches) : 2ᵉ appel busy, UNE ligne', r2 && r2.status === 'busy' && nbLignes('Recherches sans résultat') === 1, JSON.stringify({ r2, f: FEUILLES['Recherches sans résultat'] })); }
reset(); { for (const id of ['ID-1', 'ID-2', 'ID-3']) miss('mot trois', id); const r = GET({ action: 'getSearchMiss', token: TOK }); T('E non-régression : 3 personnes → terme clair (chemin sous verrou)', r.count === 1 && r.recherches[0].terme === 'mot trois' && r.recherches[0].personnes === 3, JSON.stringify(r)); }
reset(); { global.LockService = undefined; cex('Exo sans service', 'ID-1'); T('E runtime SANS service de verrou : exécution directe (doubles de test), pas de plantage', nbLignes('Exercices manquants') === 1); global.LockService = { getUserLock() { return LOCK; } }; }

/* ===== F. OBS-ACTIVITE-01 : getActivity ===== */
const H = (ms) => new Date(Date.now() - ms).toISOString();
const HDR = ['email', 'nom', 'genre', 'age_ans', 'taille_cm', 'poids_kg', 'objectif', 'activite', 'premium', 'nb_seances', 'derniere_sync'];
reset();
for (const [nom, p] of [['sans jeton', { action: 'getActivity' }], ['mauvais jeton', { action: 'getActivity', token: 'mauvais-jeton-12345' }], ['jeton vide', { action: 'getActivity', token: '' }]]) {
  const r = GET(p), t = JSON.stringify(r);
  T('F ' + nom + ' : refusé sans aucune donnée', r.status === 'error' && r.error === 'token' && !('comptes' in r) && !('actifs' in r), t);
}
reset(); { const r = GET({ action: 'getActivity', token: TOK }); T('F feuille Utilisateurs absente → ok, zéros, limites présentes', r.status === 'ok' && r.comptes === 0 && r.actifs.j1 === 0 && r.actifs.j7 === 0 && r.actifs.j30 === 0 && r.limites.length === 3 && r.sansDate === 0, JSON.stringify(r)); T('F la lecture ne crée pas la feuille', !FEUILLES['Utilisateurs']); }
reset();
FEUILLES['Utilisateurs'] = [HDR,
  ['u1[at]fictif', 'Prénom Fictif Un', 'F', 30, 170, 60, 'x', 'y', 'gratuit', 5, H(2 * 3600e3)],
  ['u2[at]fictif', 'Prénom Fictif Deux', 'H', 40, 180, 80, 'x', 'y', 'premium→2027-05-01', 9, H(3 * 86400e3)],
  ['u3[at]fictif', 'Prénom Fictif Trois', 'H', 40, 180, 80, 'x', 'y', 'lifetime', 9, new Date(Date.now() - 20 * 86400e3)],     // cellule de type Date
  ['u4[at]fictif', 'Prénom Fictif Quatre', 'F', 40, 180, 80, 'x', 'y', 'gratuit', 9, H(40 * 86400e3)],
  ['u5[at]fictif', 'Prénom Fictif Cinq', 'F', 40, 180, 80, 'x', 'y', '', 0, 'pas une date'],
  ['', 'ligne vide', '', '', '', '', '', '', '', '', ''],
  ['u6[at]fictif', 'Prénom Fictif Six', 'F', 40, 180, 80, 'x', 'y', 'gratuit', 1, H(23.9 * 3600e3)],
  ['u7[at]fictif', 'Prénom Fictif Sept', 'F', 40, 180, 80, 'x', 'y', 'gratuit', 1, H(25 * 3600e3)],
  ['u8[at]fictif', 'Prénom Fictif Huit', 'F', 40, 180, 80, 'x', 'y', 'gratuit', 1, H(6.9 * 86400e3)],
  ['u9[at]fictif', 'Prénom Fictif Neuf', 'F', 40, 180, 80, 'x', 'y', 'gratuit', 1, H(7.1 * 86400e3)],
];
{ const r = GET({ action: 'getActivity', token: TOK }), t = JSON.stringify(r);
  T('F comptes = lignes non vides (9)', r.comptes === 9, t);
  T('F actifs 1 jour = u1 + u6 (2)', r.actifs.j1 === 2, t);
  T('F actifs 7 jours = u1,u2,u6,u7,u8 (5)', r.actifs.j7 === 5, t);
  T('F actifs 30 jours = 7 (u1,u2,u3,u6,u7,u8,u9)', r.actifs.j30 === 7, t);
  T('F premium = u2 + u3 (premium→…, lifetime) = 2 ; gratuit = 7', r.premium === 2 && r.gratuit === 7, t);
  T('F sans date lisible comptée à part (1) et jamais « active »', r.sansDate === 1, t);
  T('F cellule de type Date comptée comme les chaînes ISO', r.actifs.j30 === 7, t);
  T('F AUCUN nom, adresse ni ligne dans la sortie', !/u\d\[at\]|Prénom|Fictif|ligne vide|fictif/.test(t), t);
  T('F champs exacts', Object.keys(r).sort().join() === 'actifs,comptes,gratuit,limites,premium,sansDate,status', Object.keys(r).join());
  T('F limites dites dans la réponse (3)', r.limites.length === 3 && /compte cloud/.test(r.limites[0]), t);
  T('F aucune écriture', (() => { const e0 = ECRITURES; GET({ action: 'getActivity', token: TOK }); return ECRITURES === e0; })()); }
reset(); { T('F route voisine inconnue → rien', GET({ action: 'getActivityX', token: TOK }).error === 'unknown'); }

console.log((MUT ? 'MUTANT ' + MUT + ' : ' : 'BANC : ') + ok + ' OK / ' + ko + ' rouge');
rouges.forEach(x => console.log('  ✗ ' + x.slice(0, 220)));
process.exit(MUT ? (ko > 0 ? 0 : 4) : (ko > 0 ? 1 : 0));   // un mutant doit être TUÉ (exit 0) ; sinon exit 4 = survivant
