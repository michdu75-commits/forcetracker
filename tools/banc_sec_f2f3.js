#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (aucun appel réel : Apps Script, Anthropic, Supabase, Cloudflare)
/* BANC — F2 / F3 (Claude N°1) : l'identité avant le quota, le verrou d'essais du code perso.
   B-F2IDENT + B-F3VERROU (serveur : le vrai Code.js dans un vm) · B-F3CLIENT (écran : la vraie app contre un faux serveur).
   Sert aussi au contrôle négatif : `python3 tools/mut_sec_f2f3.py`.
   Usage : node tools/banc_sec_f2f3.js            (tout)
           node tools/banc_sec_f2f3.js --serveur   (sans navigateur : les deux blocs serveur seulement) */
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.dirname(__dirname);
const M = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg',
           '.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.ico':'image/x-icon','.wasm':'application/wasm'};
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det ? '  >> ' + det : '')); } };
(async () => {
  const T = require(path.join(ROOT, 'tests', 'parcours', 'sec_f2f3.js'));
  T.serveurTests(t);
  if (!process.argv.includes('--serveur') && typeof T.ecran === 'function') {
    const { chromium } = require('/opt/node22/lib/node_modules/playwright');
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
      r.writeHead(200, {'Content-Type': M[path.extname(f)] || 'application/octet-stream'});
      fs.createReadStream(f).pipe(r);
    });
    await new Promise(r => srv.listen(0, r));
    const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
    await T.ecran(t, b, srv.address().port);
    await b.close(); srv.close();
  }
  console.log('\n──── ' + ok + ' OK / ' + ko + ' rouge ────');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error('PLANTAGE : ' + (e && e.stack || e)); process.exit(2); });
