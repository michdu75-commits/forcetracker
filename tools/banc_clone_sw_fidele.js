#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════
   🧪 BANC « CLONE FIDÈLE » — OUTIL-CLONE-01 (22/12/2026, Michel : service worker fidèle + import PDF simulé)

   CE QU'IL CONDUIT : un vrai Chromium, service worker AUTORISÉ, sur un site de test assemblé depuis la commit (git archive)
   + la surcouche générée par tools/clone_build.py. Deux modes :
     · partage   — clone sous /clone/, MÊME origine que la production : service worker = prologue + vrai sw.js ;
                   des tiroirs de « production » sentinelles sont posés avant ; ils doivent survivre INTACTS ;
     · distincte — surcouche posée à la RACINE d'une autre origine : le vrai sw.js est servi tel quel (empreinte comparée).
   CE QU'IL OBSERVE : isolement des tiroirs et des fenêtres, précache, image construite à l'exécution (en ligne ET hors ligne),
   ouverture hors ligne (rechargement + nouvel onglet, 0 requête après la coupure), octets du vrai sw.js, constante de préfixe
   unique, réponse IA simulée de bout en bout (analyzeImportPhotos) et seulement pour la bonne action, simulation absente de
   tout fichier hors clone, diagnostic visible des tiroirs, échec FERMÉ (isolement qui ne prend pas : le service worker refuse
   de s'installer et n'écrit rien).
   CE QU'IL NE COUVRE PAS : WebKit / iPhone (clavier, éviction du stockage iOS), portée racine en mode partage, migration
   réelle de la production. Ces points restent à la recette sur appareil.
   Lancer : node tools/banc_clone_sw_fidele.js --mode partage|distincte --ref <commit> --surcouche <dossier>   (~40 s)
   ═══════════════════════════════════════════════════════════════════════════════════════════════════ */
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU AVANT Playwright (D-031-SÉCURITÉ-01, témoin D031S-VII ①)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const A = process.argv.slice(2); const opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const MODE = opt('mode', 'partage'), REF = opt('ref', 'HEAD'), SURC = path.resolve(opt('surcouche', 'clone'));
const MUT_SITE = opt('mutation-site', '');                 // essais de mutation : « fichier::texte » ajouté à un fichier de la racine du site
const RACINE = path.resolve(__dirname, '..');
const M = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.wasm':'application/wasm'};
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det ? '  >> ' + det : '')); } };
const sh = (c) => cp.execSync(c, { cwd: RACINE, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

/* ── Le site de test : la commit + la surcouche ─────────────────────────────────────────────── */
function assembler() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ftclone-'));
  sh('git archive ' + REF + ' | tar -x -C ' + dir);
  const dest = MODE === 'partage' ? path.join(dir, 'clone') : dir;
  if (MODE === 'partage') { fs.rmSync(dest, { recursive: true, force: true }); fs.mkdirSync(dest, { recursive: true }); }
  for (const f of fs.readdirSync(SURC)) { const s = path.join(SURC, f); if (fs.statSync(s).isFile()) fs.copyFileSync(s, path.join(dest, f)); }
  if (MUT_SITE) { const [f, txt] = MUT_SITE.split('::'); fs.appendFileSync(path.join(dir, f), '\n/* ' + txt + ' */\n'); }
  return dir;
}
const SITE = assembler();
const SRC = JSON.parse(fs.readFileSync(path.join(SURC, 'CLONE-SOURCE.json'), 'utf8'));
const BASEP = MODE === 'partage' ? '/clone/' : '/';
const PFX = SRC.prefixe_caches || '';
const CACHE = SRC.sw_cache;
const swReel = sh('git show ' + REF + ':sw.js');

function serveur(site, swOverride) {
  const st = { recues: 0 };
  st.srv = http.createServer((q, r) => {
    st.recues++;
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (swOverride && p === BASEP + 'sw.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); r.end(swOverride); return; }
    const f = path.join(site, p);
    if (!f.startsWith(site) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('404'); return; }
    r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  return new Promise(res => st.srv.listen(0, '127.0.0.1', () => { st.base = 'http://127.0.0.1:' + st.srv.address().port; res(st); }));
}
const arreter = (st) => new Promise(o => st.srv.close(o));

(async () => {
  const b = await chromium.launch();

  /* ═════ A. Scénario nominal ═════ */
  const st = await serveur(SITE);
  const ctx = await b.newContext({ serviceWorkers: 'allow' });
  let prod = null;
  if (MODE === 'partage') {
    prod = await ctx.newPage(); await prod.goto(st.base + '/confidentialite.html');
    await prod.evaluate(async () => {
      for (const n of ['ft-v1278', 'ft-images', 'ft-ocr']) await (await caches.open(n)).put('/sentinelle-' + n, new Response('prod-' + n));
      await (await caches.open('ft-v1278')).put('/clone/constants.js', new Response('PROD-A-LA-PLACE-DU-FICHIER-DU-CLONE'));
      window.__msgs = []; navigator.serviceWorker.addEventListener('message', e => window.__msgs.push(e.data && e.data.type));
    });
  }
  const nat = prod || await ctx.newPage(); if (!prod) await nat.goto(st.base + '/confidentialite.html');   // page NON cloisonnée : lit les tiroirs NATIFS de l'origine
  const cl = await ctx.newPage(); const erreurs = []; cl.on('pageerror', e => erreurs.push(String(e).slice(0, 100)));
  await cl.goto(st.base + BASEP, { waitUntil: 'load' }); await cl.waitForTimeout(6000);
  await cl.reload({ waitUntil: 'load' }); await cl.waitForTimeout(3000);
  const IMG = () => cl.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'guide/bilan.jpg'; setTimeout(() => r(-1), 8000); }));
  const imgEnLigne = await IMG();
  const noms = await nat.evaluate(async () => await caches.keys());
  const reel = (n) => PFX + n;                       // nom NATIF d'un tiroir du clone
  t('P1 le service worker contrôle la page', await cl.evaluate(() => !!navigator.serviceWorker.controller));
  t('P2 tiroirs du clone : code versionné ' + reel(CACHE) + ' et tiroir stable ' + reel('ft-images') + (MODE === 'partage' ? ' (préfixe du clone)' : ' (noms natifs, origine distincte)'),
    noms.includes(reel(CACHE)) && noms.includes(reel('ft-images')), JSON.stringify(noms));
  t('P3 aucune erreur de script côté clone', erreurs.length === 0, erreurs.join(' | '));
  const nCode = await nat.evaluate(async (n) => (await (await caches.open(n)).keys()).length, reel(CACHE));
  const nImg = await nat.evaluate(async (n) => (await (await caches.open(n)).keys()).length, reel('ft-images'));
  t('P4 le code est précaché (≥ 15 entrées) et les images se téléchargent dans le tiroir stable (> 20)', nCode >= 15 && nImg > 20, nCode + ' / ' + nImg);
  t('P5 une image RELATIVE construite à l\'exécution (guide/bilan.jpg) s\'affiche EN LIGNE', imgEnLigne > 0, String(imgEnLigne));
  if (MODE === 'partage') {
    const e = await prod.evaluate(async () => { const o = { keys: await caches.keys(), msgs: window.__msgs.slice(), s: {} };
      for (const n of ['ft-v1278', 'ft-images', 'ft-ocr']) { const c = await caches.open(n); o.s[n] = await (await c.match('/sentinelle-' + n)).text(); o.s[n + '#'] = (await c.keys()).length; } return o; });
    t('P6 les tiroirs de PRODUCTION sont intacts (présents, contenu inchangé, aucune entrée de plus ni de moins)', ['ft-v1278', 'ft-images', 'ft-ocr'].every(n => e.keys.includes(n) && e.s[n] === 'prod-' + n && e.s[n + '#'] === (n === 'ft-v1278' ? 2 : 1)), JSON.stringify(e.s));
    t('P7 aucun tiroir NON préfixé du service worker réel (' + CACHE + ') dans l\'espace commun', !e.keys.includes(CACHE), JSON.stringify(e.keys));
    t('P8 la fenêtre de PRODUCTION ne reçoit AUCUN message du service worker du clone', e.msgs.length === 0, JSON.stringify(e.msgs));
    const corps = await cl.evaluate(async () => (await (await fetch('constants.js')).text()).slice(0, 80));
    t('P9 le clone sert SON fichier, pas l\'entrée de production de même URL (sentinelle posée dans un tiroir de production)', corps.indexOf('CLONE DE TEST') >= 0 && corps.indexOf('PROD-A-LA-PLACE') < 0, corps);
  }
  /* octets du vrai service worker */
  const swServi = await (await fetch(st.base + BASEP + 'sw.js')).arrayBuffer().then(x => Buffer.from(x));
  if (MODE === 'partage') t('P10 le service worker du clone se TERMINE par les octets exacts du sw.js réel de la commit (empreinte)', swServi.length > swReel.length && crypto.createHash('sha256').update(swServi.subarray(swServi.length - swReel.length)).digest('hex') === crypto.createHash('sha256').update(swReel).digest('hex') && SRC.sw_sha256 === crypto.createHash('sha256').update(swReel).digest('hex'));
  else t('P10 le service worker servi à la racine EST le sw.js réel de la commit, octet pour octet (empreinte)', crypto.createHash('sha256').update(swServi).digest('hex') === crypto.createHash('sha256').update(swReel).digest('hex') && SRC.sw_sha256 === crypto.createHash('sha256').update(swReel).digest('hex'));
  /* une seule constante de préfixe, côté page ET côté service worker */
  const html = fs.readFileSync(path.join(SURC, 'index.html'), 'utf8');
  const prefHtml = (html.match(/var P = 'cl_', PC = ("[^"]*")/) || [])[1];
  const swSurc = path.join(SURC, 'sw.js'); const swTxt = fs.existsSync(swSurc) ? fs.readFileSync(swSurc, 'utf8').slice(0, 600) : '';   // début : la constante du prologue (absent du mode distincte)
  const prefSw = (swTxt.match(/const PFX = ("[^"]*")/) || [])[1];
  t('P11 UNE seule constante de préfixe (page = service worker = CLONE-SOURCE.json)', prefHtml === JSON.stringify(PFX) && (MODE === 'distincte' ? prefSw === undefined : prefSw === JSON.stringify(PFX)), prefHtml + ' / ' + prefSw + ' / ' + PFX);
  /* garde de compatibilité du précache */
  t('P12 la partition du précache est celle attendue (code de la racine limité à lib/, fonts/, confidentialite.html)', (SRC.racine_code || []).every(r => r.startsWith('lib/') || r.startsWith('fonts/') || r === 'confidentialite.html'), JSON.stringify(SRC.racine_code));
  /* réponse IA simulée */
  const ia = await cl.evaluate(async () => {
    const out = {};
    try { const r = await fetch('https://exemple.workers.dev/x', { method: 'POST', body: JSON.stringify({ action: 'importProgram', images: [] }) }); const j = await r.json(); out.simule = r.headers.get('X-FT-Simule'); out.nom = j.data && j.data.name; out.jours = j.data && j.data.days.length; } catch (e) { out.err1 = String(e).slice(0, 80); }
    try { await fetch('https://exemple.workers.dev/x', { method: 'POST', body: JSON.stringify({ action: 'coach', message: 'x' }) }); out.coach = 'REPONDU'; } catch (e) { out.coach = 'refusé'; }
    try { S.premium = true; S.programmes = []; _impPhotos = [{ type: 'text/plain', data: 'programme', name: 'prog.txt', isText: true }]; _impMode = 'new'; await analyzeImportPhotos(); out.apercu = ((_impExtracted || {}).name || '') + ' | ' + (((_impExtracted || {}).days || []).length) + ' jours'; } catch (e) { out.err2 = String(e).slice(0, 100); }
    return out;
  });
  if (SRC.ia_simulee) {
    t('P13 réponse IA simulée : l\'action « importProgram » reçoit la réponse figée (marquée « RÉPONSE SIMULÉE »)', ia.simule === '1' && /RÉPONSE SIMULÉE/.test(ia.nom || '') && ia.jours === 2, JSON.stringify(ia));
    t('P14 … et UNIQUEMENT cette action : « coach » reste coupée', ia.coach === 'refusé', JSON.stringify(ia));
    t('P15 … de bout en bout : analyzeImportPhotos remplit l\'aperçu (2 jours, nom marqué « RÉPONSE SIMULÉE »)', /RÉPONSE SIMULÉE/.test(ia.apercu || '') && /2 jours/.test(ia.apercu || ''), JSON.stringify(ia));
  }
  /* aucune trace de la simulation hors clone */
  const hors = [];
  (function parcourir(d, rel) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), r = rel + f; const s = fs.statSync(p);
    if (s.isDirectory()) { if (['exercises', 'anatomy', 'muscles', 'guide', 'accessoires', 'fonts', 'tests', 'docs', 'tools', 'node_modules', '.git', 'clone'].includes(f)) continue; parcourir(p, r + '/'); }
    else if (/\.(js|html|css|json)$/.test(f) && !(MODE === 'distincte' && ['index.html', 'style.css', 'manifest.json', 'CLONE-SOURCE.json'].includes(r)) && !(MODE === 'distincte' && /^[a-z0-9-]+\.js$/.test(r) && fs.existsSync(path.join(SURC, f)))) {
      const x = fs.readFileSync(p, 'utf8'); if (/RÉPONSE SIMULÉE|X-FT-Simule|__CLONE_IA/.test(x)) hors.push(r); } } })(SITE, '');
  t('P16 aucune trace de la réponse simulée dans les fichiers HORS clone (la simulation ne vit que dans le clone)', hors.length === 0, hors.join(', '));
  /* diagnostic visible */
  const diag = await cl.evaluate(() => (document.getElementById('clone-tiroirs') || {}).textContent || '');
  t('P17 diagnostic VISIBLE des tiroirs dans le bandeau (' + (MODE === 'partage' ? 'tiroirs du clone préfixés, aucun non préfixé' : 'origine distincte') + ')', /tiroirs :/.test(diag) && (MODE === 'partage' ? (/tiroirs du clone préfixés/.test(diag) && !/NON PRÉFIXÉ/.test(diag)) : /origine distincte/.test(diag)), diag);

  /* hors ligne */
  await arreter(st); await ctx.setOffline(true);
  const avant = st.recues; let rep = null, err = '';
  try { rep = await cl.reload({ waitUntil: 'load', timeout: 15000 }); } catch (e) { err = String(e.message).split('\n')[0]; }
  t('P18 hors ligne : le rechargement est servi par le service worker', !!rep && rep.fromServiceWorker() && rep.status() === 200, err);
  await cl.waitForTimeout(2500);
  t('P19 … l\'app démarre (S défini, bandeau du clone présent)', await cl.evaluate(() => typeof S !== 'undefined' && !!document.getElementById('clone-bandeau')).catch(() => false));
  t('P20 … et l\'image construite à l\'exécution s\'affiche aussi HORS LIGNE (servie depuis le tiroir stable)', (await IMG()) > 0);
  const nv = await ctx.newPage(); let rep2 = null, err2 = '';
  try { rep2 = await nv.goto(st.base + BASEP, { waitUntil: 'load', timeout: 15000 }); } catch (e) { err2 = String(e.message).split('\n')[0]; }
  t('P21 un NOUVEL onglet hors ligne s\'ouvre aussi (servi par le service worker)', !!rep2 && rep2.fromServiceWorker(), err2);
  t('P22 le serveur n\'a reçu AUCUNE requête après la coupure', st.recues === avant, String(st.recues - avant));
  await ctx.close();

  /* ═════ B. ÉCHEC FERMÉ (mode partage seulement) : si l'isolement ne prend pas, le service worker refuse de s'installer ═════ */
  if (MODE === 'partage') {
    let sw = fs.readFileSync(path.join(SURC, 'sw.js'), 'utf8');
    const casse = sw.replace("Object.defineProperty(self, 'caches', { value: scoped, configurable: true });", '/* isolement CASSÉ par le banc */').replace(/Object\.defineProperty\(self, 'clients'[\s\S]*?openWindow: \(u\) => RCL\.openWindow\(u\) \} \}\);/, '/* clients CASSÉ par le banc */');
    t('P23 (préparation) la variante « isolement cassé » a bien été fabriquée', casse !== sw && /CASSÉ par le banc/.test(casse));
    const st2 = await serveur(SITE, casse); const c2 = await b.newContext({ serviceWorkers: 'allow' });
    const pr = await c2.newPage(); await pr.goto(st2.base + '/confidentialite.html');
    await pr.evaluate(async () => { for (const n of ['ft-v1278', 'ft-images']) await (await caches.open(n)).put('/sentinelle-' + n, new Response('prod-' + n)); });
    const pc = await c2.newPage(); await pc.goto(st2.base + '/clone/', { waitUntil: 'load' }); await pc.waitForTimeout(6000);
    const k2 = await pr.evaluate(async () => { const o = { keys: await caches.keys() }; for (const n of ['ft-v1278', 'ft-images']) { const c = await caches.open(n); o[n] = (await c.keys()).length; } return o; });
    t('P24 ÉCHEC FERMÉ : isolement cassé → le service worker n\'écrit AUCUN tiroir non préfixé et ne touche pas ceux de la production', !k2.keys.includes(CACHE) && k2.keys.every(n => n === 'ft-v1278' || n === 'ft-images') && k2['ft-v1278'] === 1 && k2['ft-images'] === 1, JSON.stringify(k2));
    t('P25 ÉCHEC FERMÉ : … et il ne contrôle pas la page', !(await pc.evaluate(() => !!navigator.serviceWorker.controller)));
    await c2.close(); await arreter(st2);
  }
  /* ═════ C. FUSION ACCIDENTELLE (mode distincte) : la surcouche servie à la racine de la PRODUCTION ou de son miroir ne masque RIEN ═════ */
  if (MODE === 'distincte') {
    for (const [num, hote, base] of [['P26', 'michdu75-commits.github.io', '/forcetracker/'], ['P27', 'forcetracker.pages.dev', '/']]) {
      const c3 = await b.newContext({ serviceWorkers: 'block' });
      await c3.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (u.hostname !== hote || !u.pathname.startsWith(base)) return route.abort();
        let p = '/' + decodeURIComponent(u.pathname.slice(base.length)); if (p.endsWith('/')) p += 'index.html';
        const f = path.join(SITE, p);
        if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '404' });
        return route.fulfill({ status: 200, contentType: M[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
      });
      await c3.addInitScript(() => { if (!sessionStorage.getItem('_semis')) { sessionStorage.setItem('_semis', '1'); localStorage.setItem('ft4_name', 'REEL'); localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); } });
      const p3 = await c3.newPage();
      await p3.goto('https://' + hote + base, { waitUntil: 'load' }).catch(() => {});
      await p3.waitForFunction(() => typeof S !== 'undefined', null, { timeout: 20000 }).catch(() => {});
      const v = await p3.evaluate(() => ({ nom: (typeof S !== 'undefined' && S.name) || '', cl: Object.keys(localStorage).filter(k => k.indexOf('cl_') === 0).length, bandeau: !!document.getElementById('clone-bandeau'), clone: window.__FT_CLONE__ === true })).catch(e => ({ err: String(e).slice(0, 80) }));
      t(num + ' FUSION ACCIDENTELLE : à la racine de ' + hote + ', la surcouche ne cloisonne RIEN — vraies données visibles, sans bandeau ni clé « cl_ »', v.nom === 'REEL' && v.cl === 0 && !v.bandeau && !v.clone, JSON.stringify(v));
      await c3.close();
    }
  }
  await b.close();
  try { fs.rmSync(SITE, { recursive: true, force: true }); } catch (e) {}
  console.log('──── ' + ok + ' OK / ' + ko + ' rouge ────');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.log('❌ INTERROMPU : ' + (e && e.stack || e)); process.exit(2); });
