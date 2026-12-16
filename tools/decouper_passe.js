#!/usr/bin/env node
/* OPTI-TEST-02 · FINALISATION (23/10/2026) — DÉCOUPEUR de la passe D-031 en K processus, adapté au runner D031S.
   ⛔ Il ne modifie AUCUN fichier existant : il écrit K NOUVEAUX fichiers `tests/parcours/runner.part-<K>-<i>.js` dans une
   COPIE, chacun identique au runner, sauf que certaines instructions de premier niveau de la fonction principale sont
   remplacées par « ; » (retirées, jamais réécrites). Les copies se suppriment après la passe.

   LES RÈGLES (fermées par défaut : toute instruction qu'il ne sait pas classer ARRÊTE la découpe)
   · INFRASTRUCTURE (dans TOUS les processus) : serveur, navigateur, enveloppes du garde, la PREUVE du garde
     (`D031S.debut`, D031S-I) et, par l'enveloppe de `b.close`, sa vérification de fin (D031S-II). ⛔ Un processus sans
     garde prouvé ne joue rien : chaque processus doit donc se prouver lui-même. Leurs témoins comptent K fois.
   · les autres contrôles du garde (`D031S.identites` · `hygiene` · `oracles` : D031S-III, IV, V, VII) : processus 0, UNE fois.
   · chaque appel de MODULE AWAITÉ de premier niveau (`await require('./x.js').f(t, b, PORT)`) : dans UN SEUL processus,
     selon la répartition ; ⛔ tous les appels d'un même module vont au MÊME processus, dans leur ordre (état du module).
   · tout le reste (les blocs du runner, la chaîne de la page partagée `p`, les contrôles de source après `b.close()`) :
     processus 0, dans l'ordre.
   · `b.close()`, `srv.close()`, la ligne de TOTAL et `process.exit` : dans TOUS les processus.
   CONTRÔLES (refus = arrêt, code 3) : un module reçoit autre chose que l'infrastructure ; une instruction d'installation
   inconnue qui produit des témoins (`t(`) ou charge un module ; une instruction non partagée gardée 0 ou 2 fois ; un module
   de la répartition absent du runner ; un repère introuvable.
   ⭐ MODE CONTIGU (16/12/2026, « la classique par tranches contiguës », docs/D031-ACCELEREE.md §11) : au lieu de répartir les MODULES, il coupe le runner
   en K tranches CONSÉCUTIVES, dans l'ordre d'origine, à des ANCRES (la coupure précède le premier appel awaité du module nommé — jamais un indice, qui bouge à chaque bloc
   ajouté). Fermé par défaut, comme le reste : une coupure est REFUSÉE si elle est avant la preuve du garde ou après la fermeture · si elle sépare deux appels d'un même
   module (état du module) · si elle passe après un contrôle du garde · et, surtout, si une variable de la fonction principale (hors serveur, navigateur, `t`) est touchée par des
   instructions de deux tranches — c'est ce qui interdit de couper la CHAÎNE (page partagée `p`). Les contrôles de source d'après la fermeture vont à la DERNIÈRE tranche.
   Usage : node tools/decouper_passe.js <runner.js> <K> <repartition.json> [--simuler]   (--simuler : n'écrit rien, rend le bilan)
           node tools/decouper_passe.js <runner.js> <K> --contigu <coupures.json> [--simuler]   (coupures.json : {"ancres": ["./module.js", …]}, K = ancres + 1) */
'use strict';
const acorn = require('/opt/node-tools/node_modules/acorn'), fs = require('fs'), path = require('path');
const A = process.argv.slice(2); const iC = A.indexOf('--contigu'); const COUPURES_F = iC >= 0 ? A[iC + 1] : null; if (iC >= 0) A.splice(iC, 2);
const [RUNNER, K_, R1, R2] = A; const K = +K_; const REP = COUPURES_F ? null : R1; const OPT = COUPURES_F ? R1 : R2;
const stop = (m) => { console.error('DÉCOUPE REFUSÉE : ' + m); process.exit(3); };
if (!RUNNER || !(K >= 1) || (iC >= 0 && !COUPURES_F)) stop('usage : decouper_passe.js <runner.js> <K> <repartition.json> [--simuler]  ou  <runner.js> <K> --contigu <coupures.json> [--simuler]');
const src = fs.readFileSync(RUNNER, 'utf8');
const rep = REP ? JSON.parse(fs.readFileSync(REP, 'utf8')) : {};
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowAwaitOutsideFunction: true, locations: true, ranges: true });
let main = null, mainFn = null;
for (const st of ast.body) {
  if (st.type !== 'ExpressionStatement') continue;
  let e = st.expression;
  while (e && e.type === 'CallExpression' && e.callee.type === 'MemberExpression') e = e.callee.object;
  if (e && e.type === 'CallExpression' && /FunctionExpression|ArrowFunctionExpression/.test(e.callee.type) && e.callee.async) { main = e.callee.body; mainFn = e.callee; }
}
if (!main) stop('fonction principale introuvable');
const S = main.body, texte = (n) => src.slice(n.start, n.end);
const appel = (n) => {            // `await require('./x.js').f(...)` (ou sans await) au premier niveau
  let e = n.type === 'ExpressionStatement' ? n.expression : null; if (!e) return null;
  const aw = e.type === 'AwaitExpression'; if (aw) e = e.argument;
  if (!e || e.type !== 'CallExpression' || e.callee.type !== 'MemberExpression') return null;
  const o = e.callee.object;
  if (o.type !== 'CallExpression' || o.callee.name !== 'require' || !o.arguments[0] || o.arguments[0].type !== 'Literal') return null;
  if (!/^\.\/[\w.-]+\.js$/.test(o.arguments[0].value)) return null;
  return { mod: o.arguments[0].value, fn: e.callee.property.name, aw, args: e.arguments.map(texte) };
};
const garde = (n) => {             // un appel `D031S.x(...)` au premier niveau (await ou non)
  let e = n.type === 'ExpressionStatement' ? n.expression : null; if (!e) return null;
  if (e.type === 'AwaitExpression') e = e.argument;
  if (!e || e.type !== 'CallExpression' || e.callee.type !== 'MemberExpression' || e.callee.object.name !== 'D031S') return null;
  return e.callee.property.name;
};
const iInstall = S.findIndex((n) => /^await p\.(addInitScript|goto)\(/.test(texte(n)));
const iClose = S.findIndex((n) => /^await b\.close\(\)/.test(texte(n)));
const iSrvClose = S.findIndex((n) => /^srv\.close\(\)/.test(texte(n)));
const iTotal = S.findIndex((n) => /TOTAL CROISÉ/.test(texte(n)));
const iDebut = S.findIndex((n) => n.type === 'BlockStatement' && /await D031S\.debut\(t, b, PORT, chromium\)/.test(texte(n)));
if ([iInstall, iClose, iSrvClose, iTotal, iDebut].some((x) => x < 0)) stop('repères introuvables ' + [iInstall, iClose, iSrvClose, iTotal, iDebut]);
if (!(iDebut < iInstall && iInstall < iClose && iClose < iTotal)) stop('repères dans un ordre inattendu');
if (!/b\.close=async\(\.\.\.a\)=>\{ await D031S\.fin\(t\); return _fermeNav\(\.\.\.a\); \};/.test(src)) stop('enveloppe de b.close (D031S.fin) introuvable');
// MODE CONTIGU : les ancres deviennent des indices de coupure (premier appel awaité du module nommé, avant la fermeture)
const COUPURES = (() => {
  if (!COUPURES_F) return null;
  const cf = JSON.parse(fs.readFileSync(COUPURES_F, 'utf8'));
  if (!Array.isArray(cf.ancres) || cf.ancres.length + 1 !== K) stop('le fichier de coupures porte ' + (Array.isArray(cf.ancres) ? cf.ancres.length : 'aucune') + ' ancre(s) : K devrait valoir ' + (Array.isArray(cf.ancres) ? cf.ancres.length + 1 : '?') + ', pas ' + K);
  const idx = cf.ancres.map((m) => S.findIndex((n, i) => { const a = appel(n); return a && a.mod === m && i < iClose; }));     // tout premier appel du module (awaité ou non) avant la fermeture
  idx.forEach((c, j) => { if (c < 0) stop('ancre introuvable dans le runner (appel avant la fermeture) : ' + cf.ancres[j]); if (j && c <= idx[j - 1]) stop('ancres non croissantes dans l\'ordre du runner : ' + cf.ancres[j - 1] + ' puis ' + cf.ancres[j]); });
  if (idx.some((c) => c <= iDebut || c >= iClose)) stop('une coupure tombe hors de la zone des blocs (entre la preuve du garde et la fermeture)');
  return idx;
})();
const tranche = (i) => COUPURES.filter((c) => i >= c).length;       // la tranche d'une instruction = le nombre de coupures qui la précèdent
// ROOT, fs, path : constantes du fichier, IDENTIQUES dans chaque copie (même dossier tests/parcours, même calcul de ROOT)
const INFRA = new Set(['t', 'b', 'PORT', 'ROOT', 'fs', 'path']);
const classe = S.map((n, i) => {
  const a = appel(n), g = garde(n), tx = texte(n);
  if (i >= iTotal) return { k: 'fin', tous: true };
  if (i === iClose || i === iSrvClose) return { k: 'fermeture', tous: true };
  if (a && a.aw && i < iClose) {
    for (const x of a.args) if (!INFRA.has(x)) stop('module ' + a.mod + ' reçoit « ' + x + ' » (pas l\'infrastructure t, b, PORT, ROOT, fs, path)');
    return { k: 'module', mod: a.mod, fn: a.fn, part: COUPURES ? tranche(i) : (rep[a.mod] || 0) };
  }
  if (i === iDebut) return { k: 'preuve-garde', tous: true };
  if (g) {
    if (g === 'debut' || g === 'fin') stop('appel D031S.' + g + ' hors de son emplacement prévu (instruction ' + i + ')');
    return { k: 'garde-controle', fn: g, part: 0 };
  }
  if (i < iInstall) {
    // installation : uniquement de l'infrastructure, sans témoin ni module
    if (/\bt\(/.test(tx) || /require\('\.\/[\w.-]+\.js'\)\.(?!.*garde_reseau)/.test(tx)) stop('instruction d\'installation inconnue qui produit des témoins ou charge un module : ' + tx.slice(0, 120));
    return { k: 'installation', tous: true };
  }
  return { k: 'runner', part: COUPURES ? (i > iClose ? K - 1 : tranche(i)) : 0 };     // contigu : les contrôles de source d'après la fermeture vont à la dernière tranche
});
if (COUPURES) {
  if (classe.some((c, i) => c.k === 'garde-controle' && i >= COUPURES[0])) stop('un contrôle du garde (D031S-III/IV/V/VII) se trouve après la première coupure : il serait joué dans la mauvaise tranche');
  const parts = {}; S.forEach((n, i) => { const a = i < iClose ? appel(n) : null; if (a) (parts[a.mod] = parts[a.mod] || new Set()).add(classe[i].part); });     // TOUS les appels d'un module avant la fermeture, awaités ou non
  for (const [m, ps] of Object.entries(parts)) if (ps.size > 1) stop('le module ' + m + ' est éclaté entre les tranches ' + [...ps].join(' et ') + ' par les coupures (état du module : tous ses appels restent ensemble)');
  // aucune variable de la fonction principale (hors serveur, navigateur, `t`…) n'est touchée par deux tranches : c'est ce qui interdit de couper la chaîne (page partagée `p`)
  const EXEMPTES = new Set(['t', 'b', 'PORT', 'ROOT', 'fs', 'path', 'D031S', '_fermeNav', '_newContext', 'arguments']);
  const idxDe = (pos) => S.findIndex((n) => pos >= n.start && pos < n.end);
  for (const v of require('/opt/node-tools/node_modules/eslint-scope').analyze(ast, { ecmaVersion: 2022, sourceType: 'script', ignoreEval: true }).acquire(mainFn).variables) {
    if (EXEMPTES.has(v.name)) continue;
    const ps = new Set(), toucher = (pos) => { const i = idxDe(pos); if (i >= 0 && !classe[i].tous) ps.add(classe[i].part); };
    v.defs.forEach((d) => toucher(d.name.start)); v.references.forEach((r) => toucher(r.identifier.start));
    if (ps.size > 1) stop('la variable « ' + v.name + ' » est touchée par des instructions de tranches différentes (' + [...ps].join(', ') + ') : une coupure ne traverse jamais un état de la chaîne');
  }
}
// la répartition ne cite que des modules du runner
const presents = new Set(classe.filter((c) => c.k === 'module').map((c) => c.mod));
for (const m of Object.keys(rep)) if (!presents.has(m)) stop('module de la répartition absent du runner : ' + m);
for (const m of Object.keys(rep)) if (!(rep[m] >= 0 && rep[m] < K)) stop('processus hors bornes pour ' + m + ' : ' + rep[m]);
// chaque instruction non partagée est gardée dans exactement 1 processus
for (let i = 0; i < S.length; i++) { const c = classe[i]; if (c.tous) continue;
  const n = [...Array(K).keys()].filter((p) => c.part === p).length;
  if (n !== 1) stop('instruction ' + i + ' gardée ' + n + ' fois'); }
const bilan = { K, mode: COUPURES ? 'contigu' : 'reparti', coupures: COUPURES || undefined, runner: path.basename(RUNNER), instructions: S.length,
  infrastructure: classe.filter((c) => c.tous).length,
  modules: [...presents].length, appelsModules: classe.filter((c) => c.k === 'module').length,
  repartis: classe.filter((c) => c.k === 'module').reduce((o, c) => { o[c.part] = (o[c.part] || 0) + 1; return o; }, {}),
  parts: [] };
for (let p = 0; p < K; p++) {
  let out = src; const retirees = [];
  for (let i = S.length - 1; i >= 0; i--) {
    const c = classe[i];
    if (!(c.tous || c.part === p)) { out = out.slice(0, S[i].start) + ';' + out.slice(S[i].end); retirees.push(i); }
  }
  const f = path.join(path.dirname(RUNNER), 'runner.part-' + K + '-' + p + '.js');
  if (OPT !== '--simuler') fs.writeFileSync(f, out);
  bilan.parts.push({ part: p, fichier: path.basename(f), instructionsGardees: S.length - retirees.length,
    modules: [...new Set(classe.filter((c) => c.k === 'module' && c.part === p).map((c) => c.mod))] });
}
console.log(JSON.stringify(bilan, null, 1));
