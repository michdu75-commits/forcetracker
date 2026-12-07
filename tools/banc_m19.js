#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* LANCEUR AUTONOME du banc M-19 · ÉTAPE 1 (06/12/2026) — les témoins vivent dans tests/parcours/stockage_m19.js (appelé aussi par le runner, processus 0) ; ce lanceur reste le point d'entrée
   du contrôle négatif (tools/mut_m19.py : `FT_RACINE` = l'arbre muté ou « d'avant », `M19_GIT` = dépôt où lire la référence @197). [!!] UN PLANTAGE N'EST PAS UN VERT : sortie 2 avec « 0 OK / 1 rouge ».
   Usage : node tools/banc_m19.js   ·   M19_SEULEMENT=0,2,8 (témoins)   ·   FT_RACINE=<arbre> */
const path = require('path');

const OUTILS_RACINE = path.dirname(__dirname);
const ROOT = process.env.FT_RACINE ? path.resolve(process.env.FT_RACINE) : OUTILS_RACINE;
let ok = 0;
const ko = [];
function t(nom, cond, detail) {
  if (cond) { ok++; console.log('  OK   ' + nom); }
  else { ko.push(nom); console.log('  !!   ' + nom + '   ' + (detail || '')); }
}
(async () => {
  const M = require(path.join(OUTILS_RACINE, 'tests/parcours/stockage_m19.js'));
  await M.tout(t, null, 0, { racine: ROOT, prefixe: '' });
  console.log('\n' + ok + ' OK / ' + ko.length + ' rouge' + (ko.length ? ' : ' + ko.map((x) => (x.match(/T-M19-\w+/) || [x])[0]).join(', ') : ''));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.log('\nCRASH : ' + (e && e.stack || e));
  console.log('\n0 OK / 1 rouge (plantage du banc — jamais un vert)');
  process.exit(2);
});
