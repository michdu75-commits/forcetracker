#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01)
/* BANC — F2-B serveur (19/12/2026) : le registre des suppressions voulues de séances (B-F2B, vrai Code.js en local, données inventées).
   Aucun navigateur : 100 % serveur (vm Node). Contrôle négatif : `python3 tools/mut_f2b_suppressions.py`.
   Usage : node tools/banc_f2b_suppressions.js   (depuis la racine du dépôt ou d'une copie) — `F2B_SEULEMENT=Z,A` ne rejoue que ces sections. */
const path = require('path');
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det !== undefined ? '  >> ' + (typeof det === 'string' ? det : JSON.stringify(det)).slice(0, 600) : '')); } };
require(path.join(path.dirname(__dirname), 'tests', 'parcours', 'f2b_suppressions_serveur.js')).jouer(t).then(() => {
  console.log('\n──── ' + ok + ' OK / ' + ko + ' rouge ────');
  process.exit(ko ? 1 : 0);
}).catch((e) => { console.error('PLANTAGE : ' + (e && e.stack || e)); process.exit(2); });
