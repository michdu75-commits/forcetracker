#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* LANCEUR AUTONOME du banc M-02 (06/12/2026) — les témoins vivent dans tests/parcours/stockage_m02.js (appelé aussi par le runner, qui les joue dans le processus 0) ;
   ce lanceur reste le point d'entrée du contrôle négatif (tools/mut_m02.py : `FT_RACINE` = l'arbre muté ou « d'avant ») et du « rouge avant ».
   [!!] UN PLANTAGE N'EST PAS UN VERT : sortie 2 avec « 0 OK / 1 rouge ». Usage : node tools/banc_m02.js   ·   M02_SEULEMENT=A (serveur) | B (client) | G (porte du miroir) */
const fs = require('fs');
const path = require('path');
const http = require('http');

const OUTILS_RACINE = path.dirname(__dirname);
const ROOT = process.env.FT_RACINE ? path.resolve(process.env.FT_RACINE) : OUTILS_RACINE;   // l'arbre SERVI et testé
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm' };

let ok = 0;
const ko = [];
function t(nom, cond, detail) {
  if (cond) { ok++; console.log('  OK   ' + nom); }
  else { ko.push(nom); console.log('  !!   ' + nom + '   ' + (detail || '')); }
}
function serveurStatique() {
  return http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
}

(async () => {
  const M = require(path.join(OUTILS_RACINE, 'tests/parcours/stockage_m02.js'));
  const SECT = process.env.M02_SEULEMENT || '';
  const voulu = (x) => !SECT || SECT.split(',').indexOf(x) >= 0;
  if (voulu('B') || voulu('G')) {
    const { chromium } = process.env.FT_PLAYWRIGHT ? require(process.env.FT_PLAYWRIGHT) : require('../tests/_playwright.js').chargerPlaywright().pw;
    const srv = serveurStatique();
    await new Promise((r) => srv.listen(0, r));
    const PORT = srv.address().port;
    const b = await chromium.launch({ executablePath: process.env.FT_CHROMIUM || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
    try { await M.tout(t, b, PORT, { racine: ROOT, prefixe: '' }); } finally { await b.close(); srv.close(); }
  } else {
    await M.tout(t, null, 0, { racine: ROOT, prefixe: '' });
  }
  console.log('\n' + ok + ' OK / ' + ko.length + ' rouge');
  ko.forEach((k) => console.log('  rouge : ' + k));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => {
  console.error('CRASH : ' + (e && e.stack || e));
  console.log('\n0 OK / 1 rouge');
  process.exit(2);
});
