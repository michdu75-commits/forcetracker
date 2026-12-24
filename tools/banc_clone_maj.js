#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════
   🔄 BANC « MISE À JOUR SUR LE CLONE INSTALLÉ » — OUTIL-CLONE-01 (22/12/2026)
   Rejoue, sur un clone, la VRAIE mise à jour d'une version à la suivante (production ft-v1278 → candidat ft-v1279) :
   le clone « A » (construit sur la commit de production) est installé et ouvert ; le serveur sert ensuite le clone « B »
   (construit sur la commit du candidat) ; le navigateur détecte le nouveau service worker, l'installe, l'active.
   CE QU'IL OBSERVE : nouveau code précaché et ancien tiroir de code PURGÉ ; tiroir d'images CONSERVÉ, AUCUNE image déjà
   présente retéléchargée (une image NOUVELLE l'est une seule fois et reste dans le tiroir) ; données de la page conservées ;
   tiroirs de « production » sentinelles intacts (mode partage) ; l'app qui tourne est bien celle de B (APP_BUILD) ; l'app
   s'ouvre hors ligne APRÈS la mise à jour.
   CE QU'IL NE COUVRE PAS : WebKit/iPhone, éviction iOS ; la mise à jour de la production RÉELLE à la portée racine du site
   de production (en mode distincte, le service worker est à la portée racine d'une AUTRE origine : c'est le plus fidèle possible).
   Lancer : node tools/banc_clone_maj.js --mode partage|distincte --refA <commit prod> --refB <commit candidat> [--surcoucheB <dossier>]
   ═══════════════════════════════════════════════════════════════════════════════════════════════════ */
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU AVANT Playwright (D-031-SÉCURITÉ-01, témoin D031S-VII ①)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const A = process.argv.slice(2); const opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const MODE = opt('mode', 'partage'), REFA = opt('refA'), REFB = opt('refB'), SURCB = opt('surcoucheB', ''), PRETS = A.includes('--sites-prets');
const RACINE = path.resolve(__dirname, '..');
const M = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.wasm':'application/wasm'};
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det ? '  >> ' + det : '')); } };
const sh = (c) => cp.execSync(c, { cwd: RACINE, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
const BASEP = MODE === 'partage' ? '/clone/' : '/';
const PFX = MODE === 'partage' ? 'cl-' : '';

function site(ref, surcoucheImposee) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ftmaj-'));
  sh('git archive ' + ref + ' | tar -x -C ' + dir);
  let surc = surcoucheImposee;
  if (PRETS) return { dir, src: JSON.parse(fs.readFileSync(path.join(dir, 'CLONE-SOURCE.json'), 'utf8')) };   // commit de test déjà fabriqué : la surcouche est dedans
  if (!surc) { surc = fs.mkdtempSync(path.join(os.tmpdir(), 'ftsurc-')); sh('python3 tools/clone_build.py ' + ref + ' --mode ' + MODE + ' --sortie ' + surc + ' --sans-banc'); }
  const dest = MODE === 'partage' ? path.join(dir, 'clone') : dir;
  if (MODE === 'partage') { fs.rmSync(dest, { recursive: true, force: true }); fs.mkdirSync(dest, { recursive: true }); }
  for (const f of fs.readdirSync(surc)) { const s = path.join(surc, f); if (fs.statSync(s).isFile()) fs.copyFileSync(s, path.join(dest, f)); }
  return { dir, src: JSON.parse(fs.readFileSync(path.join(surc, 'CLONE-SOURCE.json'), 'utf8')) };
}
const SA = site(REFA), SB = site(REFB, SURCB || '');
const CA = SA.src.sw_cache, CB = SB.src.sw_cache;
console.log('A = ' + REFA.slice(0, 8) + ' (' + CA + ') → B = ' + REFB.slice(0, 8) + ' (' + CB + ') · mode ' + MODE);
const IMG_RE = /\/(exercises|anatomy|guide|accessoires|muscles)\/|\/lancement-milo[^/]*\.webp$/;

(async () => {
  let courant = SA.dir; const compte = { imgs: [], tous: 0, figer: false };
  const srv = http.createServer((q, r) => {
    compte.tous++;
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (IMG_RE.test(p)) compte.imgs.push(p);
    const f = path.join(courant, p);
    if (!f.startsWith(courant) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('404'); return; }
    r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(fs.readFileSync(f));
  });
  await new Promise(o => srv.listen(0, '127.0.0.1', o)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'allow' });
  const nat = await ctx.newPage(); await nat.goto(base + '/confidentialite.html');
  if (MODE === 'partage') await nat.evaluate(async () => { for (const n of ['ft-v1278', 'ft-images', 'ft-ocr']) await (await caches.open(n)).put('/sentinelle-' + n, new Response('prod-' + n)); });
  const cl = await ctx.newPage(); const erreurs = []; cl.on('pageerror', e => erreurs.push(String(e).slice(0, 100)));
  await cl.goto(base + BASEP, { waitUntil: 'load' }); await cl.waitForTimeout(6000); await cl.reload({ waitUntil: 'load' }); await cl.waitForTimeout(3000);
  const appA = await cl.evaluate(() => typeof APP_BUILD !== 'undefined' ? APP_BUILD : '?');
  await cl.evaluate(() => { localStorage.setItem('ft4_marqueur_maj', 'avant-la-mise-a-jour'); });
  const nImgA = await nat.evaluate(async (n) => (await (await caches.open(n)).keys()).length, PFX + 'ft-images');
  const kA = await nat.evaluate(async () => await caches.keys());
  t('U0 (départ) A tourne : version ' + CA + ', tiroir de code et tiroir d\'images installés', appA === CA && kA.includes(PFX + CA) && nImgA > 20, appA + ' ' + JSON.stringify(kA) + ' ' + nImgA);

  /* ── la mise à jour : le serveur sert B ; le navigateur vérifie le service worker ── */
  const listerImg = () => nat.evaluate(async (n) => (await (await caches.open(n)).keys()).map(r => decodeURIComponent(new URL(r.url).pathname)), PFX + 'ft-images');
  const tiroirA = await listerImg();
  courant = SB.dir; const debutMaj = compte.imgs.length;
  await cl.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await cl.waitForTimeout(9000);                              // installation, activation, SW_UPDATED, rechargement de l'app
  const kB = await nat.evaluate(async () => await caches.keys());
  /* D-170 : AUCUN rechargement automatique — l'app DIT qu'une version attend (bandeau), la personne appuie « Mettre à jour ». */
  const attente = await cl.evaluate(() => ({ pending: window._swReloadPending === true, version: window._majVersion || null, enCours: typeof APP_BUILD !== 'undefined' ? APP_BUILD : '?' })).catch(() => ({}));
  t('U4a l\'app SIGNALE la version qui attend (' + CB + ') sans se recharger toute seule (D-170) : elle tourne encore en ' + CA, attente.pending === true && attente.version === CB && attente.enCours === CA, JSON.stringify(attente));
  await cl.evaluate(() => { majRedemarrer(); }).catch(() => {}); await cl.waitForTimeout(6000);
  const appB = await cl.evaluate(() => typeof APP_BUILD !== 'undefined' ? APP_BUILD : '?').catch(() => '?');
  t('U1 le nouveau code est précaché (' + PFX + CB + ') et l\'ANCIEN tiroir de code est PURGÉ (' + PFX + CA + ')', kB.includes(PFX + CB) && !kB.includes(PFX + CA), JSON.stringify(kB));
  t('U2 le tiroir d\'images est CONSERVÉ', kB.includes(PFX + 'ft-images') && (await nat.evaluate(async (n) => (await (await caches.open(n)).keys()).length, PFX + 'ft-images')) >= nImgA);
  const demandees = compte.imgs.slice(debutMaj), dejaLa = demandees.filter(p => tiroirA.includes(p));
  t('U3 AUCUNE image déjà présente n\'est retéléchargée pendant la mise à jour, et aucune n\'est demandée deux fois', dejaLa.length === 0 && new Set(demandees).size === demandees.length, demandees.length + ' demandée(s), ' + dejaLa.length + ' déjà là : ' + demandees.slice(0, 4).join(' '));
  const tiroirB = await listerImg();
  t('U3b chaque image NOUVELLE demandée pendant la mise à jour est dans le tiroir (disponible hors ligne)', demandees.every(p => tiroirB.includes(p)), demandees.filter(p => !tiroirB.includes(p)).slice(0, 4).join(' '));
  t('U4 après « Mettre à jour », l\'application qui tourne est celle de B (APP_BUILD = ' + CB + ')', appB === CB, appB);
  t('U5 les données de la page sont conservées', (await cl.evaluate(() => localStorage.getItem('ft4_marqueur_maj')).catch(() => null)) === 'avant-la-mise-a-jour');
  if (MODE === 'partage') {
    const e = await nat.evaluate(async () => { const o = { keys: await caches.keys(), s: {} }; for (const n of ['ft-v1278', 'ft-images', 'ft-ocr']) { const c = await caches.open(n); o.s[n] = (await c.keys()).length; } return o; });
    t('U6 les tiroirs de PRODUCTION sentinelles sont intacts après la mise à jour (ft-v1278, ft-images, ft-ocr : 1 entrée chacun)', ['ft-v1278', 'ft-images', 'ft-ocr'].every(n => e.keys.includes(n) && e.s[n] === 1), JSON.stringify(e));
  }
  t('U7 aucune erreur de script', erreurs.length === 0, erreurs.join(' | '));
  /* hors ligne APRÈS la mise à jour */
  await new Promise(o => srv.close(o)); await ctx.setOffline(true);
  let rep = null, err = ''; try { rep = await cl.reload({ waitUntil: 'load', timeout: 15000 }); } catch (e) { err = String(e.message).split('\n')[0]; }
  await cl.waitForTimeout(2500);
  t('U8 hors ligne après la mise à jour : le rechargement est servi par le service worker et l\'app démarre', !!rep && rep.fromServiceWorker() && await cl.evaluate(() => typeof S !== 'undefined').catch(() => false), err);
  await b.close();
  for (const d of [SA.dir, SB.dir]) try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) {}
  console.log('──── ' + ok + ' OK / ' + ko + ' rouge ────'); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('❌ INTERROMPU : ' + (e && e.stack || e)); process.exit(2); });
