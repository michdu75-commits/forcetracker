#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : un nouveau banc se garde lui-même)
/* BANC — E23 (03/12/2026, corrigé le 04/12/2026) : l'écran de lancement unique (lot A/C : A0, A1, A5, A6, A8 + C1 → C5 : l'image PEINTE et décodée, la durée FIXE, le cache) et le plein écran (lot B : B1 → B7, dont la ligne d'aide Android) — blocs E23-*.
   Destiné à la passe complète (tests/parcours/runner.js) ET au contrôle négatif : `python3 tools/mut_e23.py`.
   Usage : node tools/banc_e23.js [pur|ecran]   (E23_SEUL=A1,C2,C5,… ne joue que ces scénarios ; depuis la racine du dépôt ou d'un arbre copié)
   Lancer sous le garde réseau : tools/sous_garde.sh node tools/banc_e23.js
   « ecran » sert l'arbre en local ; le service worker (C5) est un VRAI service worker, le réseau est coupé par le navigateur. Un navigateur à la fois. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.dirname(__dirname);
const M = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.gif': 'image/gif' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det ? '  >> ' + det : '')); } };
(async () => {
  const quoi = process.argv[2] || 'tout';
  const MODULES = ['e23_lancement.js', 'e23_plein_ecran.js'].map((f) => require(path.join(ROOT, 'tests', 'parcours', f)));   // lot A (l'écran de lancement) puis lot B (le plein écran)
  if (quoi === 'tout' || quoi === 'pur') MODULES.forEach((T) => T.pur(t, ROOT, fs, path));
  const b = (quoi === 'pur') ? null : await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  if (quoi === 'tout' || quoi === 'ecran') { await new Promise((r) => srv.listen(0, r)); for (const T of MODULES) await T.ecran(t, b, srv.address().port); srv.close(); }
  if (b) await b.close();
  console.log('\n──── ' + ok + ' OK / ' + ko + ' rouge ────');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error('PLANTAGE : ' + (e && e.message || e)); process.exit(2); });
