/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════
   🚀 E23 — L'ÉCRAN DE LANCEMENT UNIQUE (lot A, puis lot C = correctif de la recette iPhone du 04/12/2026) — conception : Claude N°3, intégration : Claude N°1.
   Blocs : E23-A0 (source : l'image, octet pour octet) · E23-A1 … A8 (lot A, conservés) · E23-C1 … C5 (lot C : le correctif).

   Ce que l'écran PROMET (et que ces témoins gardent) :
     · il est LÀ à la première peinture, plein écran, au-dessus de tout (A1) ; l'IMAGE est RÉELLEMENT PEINTE et DÉCODÉE avant l'affichage (C1) ;
     · sa durée est FIXE — 1,8 s tenu puis 0,5 s de fondu, le MÊME mécanisme que l'ancien écran de l'iPhone — et NE DÉPEND PAS de l'app : un Accueil prêt en 0,4 s ne le fait pas partir (C2) ;
     · il ne peut JAMAIS rester ni retenir un appui : l'app ne finit jamais de charger → il part quand même, puis il est invisible ET transparent aux appuis (C2) ;
     · l'anneau se remplit PENDANT la durée, sans jamais reculer (C3) ;
     · il ne concerne QUE l'application installée : jamais un onglet de navigateur (C4), jamais le redémarrage d'une mise à jour (A5, retour de Christophe et de Michel) ;
     · l'image n'est JAMAIS déformée, remplit l'écran d'un téléphone, s'affiche ENTIÈRE sur tablette / paysage, l'anneau est posé sur son emplacement (A6) ;
     · l'image est téléchargée UNE FOIS, gardée dans le tiroir STABLE `ft-images`, jamais re-téléchargée par une mise à jour, présente et décodable HORS LIGNE (A7b, C5) ;
     · il ne déplace RIEN : le bouton central « + » reste où il est (A8, règle d'or #9 — MESURÉ, pas regardé).

   ⛔⛔ R30 — RETRAITS ÉCRITS (04/12/2026, recette iPhone de Michel : « écran noir, anneau doré visible 0,13 seconde, aucune image de Milo ») :
     la 1ʳᵉ version de l'écran PARTAIT « dès que l'Accueil est dessiné » (une fonction appelée par app.js, un anneau avancé par les scripts chargés, des gardes au « load » et à 8 s).
     Sur un démarrage rapide l'Accueil était dessiné AVANT que l'image (172 Ko, lue dans le cache puis décodée) soit PEINTE : l'anneau seul, jamais l'image. Cette logique est RETIRÉE, et avec elle les
     témoins qui la gardaient : E23-A1c (part dès que l'Accueil est dessiné) · A1d (l'Accueil est réellement dessiné à ce moment) · A2 (aucune durée minimale) · A1e (l'élément est retiré de la page) ·
     A3 (l'anneau avance avec les scripts) · A4a (script en échec → part au « load ») · A4b (script qui ne finit jamais → part à 8 s) · A7a (le tiroir VERSIONNÉ contient l'image).
     Ils sont REMPLACÉS par C2 (durée fixe, indépendante de l'app), C3 (l'anneau suit la durée) et C5 (le tiroir STABLE) — et A2 « aucune durée minimale » dit maintenant le CONTRAIRE, sur ordre de Michel
     (« privilégie le mécanisme qui fonctionnait déjà »). ⛔ Ne pas les remettre sans une preuve nouvelle ET une décision de Michel (règle d'or #15).

   CONDUIT : vrai Chromium mobile (430×932, 390×844, 375×667, tablette 820×1180, paysage 1280×720), l'app INSTALLÉE simulée (`navigator.standalone`), la vraie app servie en local, des routes qui RETIENNENT le code
     de l'app, la chronologie des animations de la page (`document.getAnimations()`), une capture d'écran RÉELLE dont on mesure la luminance, un VRAI service worker derrière un serveur qui COMPTE chaque envoi
     de l'image (sans cache HTTP : le pire cas), puis le réseau coupé (C5, A7b). 0 appel réel.
   OBSERVE : les classes de <html> (`ft-boot`), l'état réel de l'écran (opacité, visibilité, appuis retenus par `elementFromPoint`), les durées des deux animations, la valeur de l'anneau, les pixels peints,
     les tiroirs de cache, le nombre d'envois de l'image, le SHA-256 de ce que le service worker sert.
   NE COUVRE PAS ⛔ : Safari iOS (aucun WebKit ici : le recadrage « cover » à l'iPhone, le DÉCODAGE réel d'un WebP de 768×1376 par WebKit, `100vw` dans la barre d'adresse mobile, la vraie encoche, le plein écran
     Android), la LIGNE d'`aspect-ratio` sous iOS 14 (limite connue : fond sombre sans image, jamais bloquant), le temps de lecture de l'image sur un vrai téléphone (c'est la recette sur iPhone), le cache HTTP réel
     (le compte d'envois est celui du PIRE cas : aucun cache HTTP). ⚠️ L'attribut `decoding="sync"` est un PROXY du « décodé avant l'affichage » : c'est l'attribut standard, son effet sur WebKit ne se mesure pas ici.
   Banc : tools/banc_e23.js · contrôle négatif : tools/mut_e23.py
   ═════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const crypto = require('crypto'), http = require('http'), fs = require('fs'), path = require('path');

const IMG = 'lancement-milo.webp';
const IMG_SHA = '056c41c80d831be82283275aaab9500d8c4d83cdf6fcbb5551a65e1a0a08ff75';   // la somme de contrôle FOURNIE avec l'image (kit E23, vérifiée par le coordinateur)
const IMG_OCTETS = 171974;
const RATIO = 768 / 1376;                          // le rapport de l'image : 0,5581
const ANNEAU = { x: 384 / 768, y: 1313.5 / 1376 };   // où l'anneau est posé SUR l'image (centre, en fraction de la largeur / de la hauteur de l'image)
const RACINE = path.resolve(__dirname, '..', '..');   // l'arbre qui contient CE fichier : le dépôt, ou la copie mutée du contrôle négatif
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x).slice(0, 380);

/* Un profil fictif minimal : l'app s'ouvre sur l'Accueil, sans inscription ni pop-up. */
const STOCK = { ft4_bw: '80', ft4_age: '40', ft4_ht: '178', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_name: 'Test', ft4_email: 'e23@example.test', ft4_devtoken: 'f'.repeat(64),
  ft4_tester_eq_v1: '1', ft4_ok: '1', ft4_stmig1: '1', ft4_guide_shown: '1', ft4_wn_seen: '999' };

/* ══ L'INSTRUMENT (exécuté dans la page AVANT ses scripts) : il NOTE, il ne décide de rien ══ */
function instr() {
  var L = window.__e23 = { boot: null, premier: null };
  var T0 = performance.now();
  var now = function () { return Math.round((performance.now() - T0) * 10) / 10; };
  L.now = now;
  /* ⚠️ À CET INSTANT `document.documentElement` N'EXISTE PAS ENCORE (mesuré : NULL) — on observe `document`, qui existe, et on filtre sur <html> */
  new MutationObserver(function () {
    var H = document.documentElement;
    if (H && L.boot === null && (' ' + H.className + ' ').indexOf(' ft-boot ') >= 0) L.boot = now();
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['class'] });
  /* ce que la PREMIÈRE peinture montre */
  try { new PerformanceObserver(function () {
    if (L.premier !== null) return;
    var s = document.getElementById('ft-splash'), H = document.documentElement;
    L.premier = { t: now(), existe: !!s, display: s ? getComputedStyle(s).display : null, boot: H.classList.contains('ft-boot') };
  }).observe({ type: 'paint', buffered: true }); } catch (e) { L.premier = { erreur: String(e) }; }
}

/* L'ÉTAT RÉEL de l'écran, tel qu'une personne le subit : opacité, visibilité, appuis retenus (en haut, au centre, en bas ET sur le bouton central « + »), et l'HORLOGE de son fondu.
   Exécutée dans la page : AUTONOME (rien d'extérieur). */
function SONDE() {
  const s = document.getElementById('ft-splash');
  const a = document.getAnimations().find((x) => x.animationName === 'ftSplashFade');
  const o = { horloge: a ? Math.round(a.currentTime) : null, existe: !!s };
  if (!s) return o;
  const cs = getComputedStyle(s), r = s.getBoundingClientRect();
  const pts = [[innerWidth / 2, innerHeight / 2], [innerWidth / 2, 24], [innerWidth / 2, innerHeight - 24]], fab = document.getElementById('nb-log');
  if (fab) { const f = fab.getBoundingClientRect(); pts.push([f.x + f.width / 2, f.y + f.height / 2]); }
  const touches = pts.map((p) => { const h = document.elementFromPoint(p[0], p[1]); return !!(h && s.contains(h)); });
  const hs = document.getElementById('home-stats');
  return Object.assign(o, { boot: document.documentElement.classList.contains('ft-boot'), display: cs.display, opacite: cs.opacity, visibilite: cs.visibility,
    couvre: r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5, touches: touches, dessus: touches.length === 4 && touches.every(Boolean),
    image: !!s.querySelector('img[src$="lancement-milo.webp"]'), accueil: hs ? hs.innerHTML.length : -1 });
}

/* ══════════════════════════════════════ SOURCE ══════════════════════════════════════ */
function pur(t, ROOT, fs, path) {
  console.log('\n═══ E23-A0 (source). L\'image de l\'écran de lancement, telle que fournie ═══');
  const f = path.join(ROOT, IMG);
  const buf = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  t('E23-A0 ⛔⛔ l\'image de l\'écran de lancement est celle qui a été FOURNIE, octet pour octet (aucun réencodage, aucune recompression, aucun redimensionnement) : somme SHA-256 et taille',
    sha === IMG_SHA && buf.length === IMG_OCTETS, 'attendu ' + IMG_SHA.slice(0, 12) + '… / ' + IMG_OCTETS + ' octets ; trouvé ' + sha.slice(0, 12) + '… / ' + buf.length + ' octets');
}

/* ══════════════════════════════════════ LE CACHE : l'image est téléchargée UNE fois ══════════════════════════════════════
   Un serveur local sert l'arbre et COMPTE chaque envoi COMPLET du fichier de l'image — sans aucun cache HTTP (`no-store`) : c'est le PIRE cas, chaque requête qui sort est comptée.
   Les ~300 autres images (figurines, guide…) ne sont pas le sujet : un octet suffit, l'installation reste celle du VRAI service worker. Une « mise en ligne » = le `CACHE` du sw.js change de nom. */
async function cache(t, charger) {
  const etat = { envois: 0, sw: fs.readFileSync(path.join(RACINE, 'sw.js'), 'utf8') };
  const nom0 = (/const CACHE = '([^']+)'/.exec(etat.sw) || [])[1];
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.wasm': 'application/wasm' };
  const AUTRES_IMAGES = /\/(exercises|anatomy|guide|accessoires|muscles)\//;
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    let corps;
    if (p === '/sw.js') corps = Buffer.from(etat.sw, 'utf8');
    else { const f = path.join(RACINE, p); if (!f.startsWith(RACINE) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end('absent'); return; } corps = AUTRES_IMAGES.test(p) ? Buffer.from('x') : fs.readFileSync(f); }
    if (p === '/' + IMG) etat.envois++;
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': corps.length }); res.end(corps);
  });
  await new Promise((r) => srv.listen(0, r));
  const URL_ = 'http://localhost:' + srv.address().port + '/index.html';
  const X = await charger({ sw: true });
  const IMGP = '/' + IMG;
  const tiroirs = () => X.pg.evaluate(async (img) => { const o = {}; for (const k of await caches.keys()) { const c = await caches.open(k); o[k] = (await c.keys()).filter((r) => new URL(r.url).pathname === img).length; } return o; }, IMGP).catch(() => ({ erreur: 1 }));
  const presente = () => X.pg.waitForFunction(async (img) => { for (const k of await caches.keys()) { const c = await caches.open(k); if ((await c.keys()).some((r) => new URL(r.url).pathname === img)) return true; } return false; }, IMGP, { timeout: 25000, polling: 150 }).then(() => true, () => false);
  const rouvrir = async (n) => { for (let i = 0; i < n; i++) { await X.pg.reload({ waitUntil: 'load' }); await dormir(500); } };
  try {
    /* 1 · PREMIÈRE INSTALLATION : le service worker se met en place et range l'image dans le tiroir STABLE — avant la toute première coupure de réseau */
    await X.pg.goto(URL_, { waitUntil: 'load' });
    const sw = await X.pg.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => !!(r && r.active)), new Promise((r) => setTimeout(() => r('délai'), 25000))]));
    const la = await presente(); await dormir(600);
    const T1 = await tiroirs(), n1 = etat.envois;
    t('E23-C5a ⭐⛔ après la 1ʳᵉ installation (sans aucune réouverture), l\'image est dans le tiroir STABLE `ft-images` — et PAS dans le tiroir versionné, qui est vidé à chaque version : c\'est le précache du service worker qui la range',
      sw === true && la === true && T1['ft-images'] === 1 && nom0 in T1 && T1[nom0] === 0, 'sw=' + sw + ' · tiroirs=' + js(T1) + ' · versionné=' + nom0 + ' · envois=' + n1);
    /* 2 · OUVERTURES : aucun téléchargement à l'ouverture */
    await rouvrir(3);
    t('E23-C5b ⭐⛔ « aucun téléchargement réseau à chaque ouverture » : trois réouvertures de l\'app → 0 envoi de l\'image',
      etat.envois === n1 && n1 >= 1 && n1 <= 2, 'envois à l\'installation=' + n1 + ' (la page, puis le précache : au plus 2 sans cache HTTP) · après 3 ouvertures=' + etat.envois);
    /* 3 · MISE EN LIGNE : le sw.js change (nouveau nom de tiroir versionné, comme à chaque version) → l'image ne repart PAS sur le réseau */
    const nom1 = 'ft-v-e23-' + Date.now();
    etat.sw = etat.sw.replace(/const CACHE = '[^']+'/, "const CACHE = '" + nom1 + "'");
    await X.pg.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r && r.update())).catch(() => {});
    const maj = await X.pg.waitForFunction(async (n) => { const ks = await caches.keys(); return ks.indexOf(n[0]) >= 0 && ks.indexOf(n[1]) < 0; }, [nom1, nom0], { timeout: 40000, polling: 150 }).then(() => true, () => false);
    await dormir(1500);
    const T3 = await tiroirs();
    t('E23-C5c ⭐⛔ une MISE À JOUR de l\'app (nouveau tiroir versionné, l\'ancien purgé) NE re-télécharge PAS l\'image : 0 envoi de plus, elle reste dans `ft-images`, le nouveau tiroir versionné n\'en garde pas de copie',
      maj === true && etat.envois === n1 && T3['ft-images'] === 1 && nom1 in T3 && T3[nom1] === 0, 'mise à jour activée=' + maj + ' · envois=' + etat.envois + ' (avant : ' + n1 + ') · tiroirs=' + js(T3));
    await rouvrir(2);
    /* 4 · MODE AVION : l'image sort du cache, c'est celle qui a été fournie, et la page la DÉCODE */
    await X.cx.setOffline(true);
    await X.pg.reload({ waitUntil: 'load' }); await dormir(700);
    const r = await X.pg.evaluate(async () => { try { const rep = await fetch('lancement-milo.webp'); const buf = await rep.arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', buf);
        const el = document.querySelector('#ft-splash img'); let decode = 'absent'; if (el) { try { await el.decode(); decode = 'ok'; } catch (e) { decode = 'ÉCHEC ' + e.name; } }
        return { ok: rep.ok, n: buf.byteLength, sha: Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join(''), decode: decode, w: el && el.naturalWidth, h: el && el.naturalHeight }; } catch (e) { return { erreur: String(e) }; } });
    await X.cx.setOffline(false);
    t('E23-A7b ⛔⛔ HORS LIGNE (réseau coupé, page rechargée) : l\'image servie par le service worker est celle qui a été fournie, octet pour octet',
      !!r && r.ok === true && r.sha === IMG_SHA && r.n === IMG_OCTETS, js(r));
    t('E23-C5d ⭐⛔ HORS LIGNE (mode avion), l\'image de l\'écran de lancement est chargée ET décodée par la page (768×1376) : elle s\'affiche immédiatement, sans réseau',
      !!r && r.decode === 'ok' && r.w === 768 && r.h === 1376, js(r));
    /* 5 · LE CACHE EST SUPPRIMÉ (« Vider le cache », purge d'iOS) : l'image revient UNE fois, puis plus jamais */
    const avant = etat.envois;
    await X.pg.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    await X.pg.reload({ waitUntil: 'load' });
    const revenue = await presente(); await dormir(1500);
    const apresSuppression = etat.envois - avant;
    await rouvrir(2);
    const T5 = await tiroirs();
    t('E23-C5e ⭐⛔ cache SUPPRIMÉ : l\'image est re-téléchargée (1 ou 2 envois, jamais plus), remise dans `ft-images`, puis plus jamais — deux réouvertures de plus = 0 envoi',
      revenue === true && apresSuppression >= 1 && apresSuppression <= 2 && etat.envois === avant + apresSuppression && T5['ft-images'] === 1, 'revenue=' + revenue + ' · envois après suppression=' + apresSuppression + ' · envois après 2 ouvertures=' + (etat.envois - avant) + ' · tiroirs=' + js(T5));
    /* 6 · le MOTIF du tiroir stable reconnaît l'image sous son nom actuel ET sous un nom futur (un tiroir stable ne se renouvelle pas : une image REMPLACÉE se renomme) */
    const m = /const IMG_RE = (\/[^\n]*\/);/.exec(fs.readFileSync(path.join(RACINE, 'sw.js'), 'utf8'));
    let re = null; try { re = m ? new Function('return ' + m[1])() : null; } catch (e) { re = null; }
    const rec = (u) => !!re && re.test(u);
    t('E23-C5f ⭐ le motif `IMG_RE` du service worker reconnaît `lancement-milo.webp` ET un futur `lancement-milo-<repère>.webp` (une image remplacée change de NOM — un tiroir stable ne se renouvelle pas tout seul), et rien d\'autre',
      rec('/lancement-milo.webp') && rec('/lancement-milo-v2.webp') && !rec('/lancement-milo.png') && !rec('/index.html') && !rec('/app.js') && rec('/exercises/x.png'),
      'IMG_RE=' + (m ? m[1].slice(0, 120) : 'introuvable'));
  } finally { try { await X.cx.close(); } catch (e) {} srv.close(); }
}

/* ══════════════════════════════════════ ÉCRAN (vrai Chromium mobile) ══════════════════════════════════════ */
async function ecran(t, b, PORT) {
  const SEUL = (process.env.E23_SEUL || '').split(',').filter(Boolean);
  const garde = async (nom, f) => { if (SEUL.length && SEUL.indexOf(nom) < 0) return; try { await f(); } catch (e) { t('E23-' + nom + ' ⛔ le scénario s\'est exécuté jusqu\'au bout', false, String(e && e.stack || e).slice(0, 500)); } };
  const URL_ = 'http://localhost:' + PORT + '/index.html';
  /* le contexte : vrai Chromium mobile, le réseau EXTÉRIEUR coupé, l'instrument posé AVANT les scripts de la page, l'app INSTALLÉE simulée (sauf `installee:false` : un simple onglet) */
  const charger = async (opts) => {
    opts = opts || {};
    const W = opts.w || 430, H = opts.h || 932;
    const cx = await b.newContext({ serviceWorkers: opts.sw ? 'allow' : 'block', viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600, timezoneId: 'Europe/Paris' });
    await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
    const init = Object.assign({}, STOCK, opts.stock || {});
    await cx.addInitScript('(()=>{try{ if(sessionStorage.getItem("_e23"))return; sessionStorage.setItem("_e23","1"); localStorage.clear(); const D=' + JSON.stringify(init) + '; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();');
    if (opts.installee !== false) await cx.addInitScript('(()=>{try{ Object.defineProperty(navigator,"standalone",{get:()=>true,configurable:true}); }catch(e){} })();');
    await cx.addInitScript('(' + instr.toString() + ')();');
    const pg = await cx.newPage(); const errs = []; pg.on('pageerror', (x) => errs.push(String(x.message).slice(0, 160)));
    return { cx, pg, errs, W, H };
  };
  const aller = (X, attente) => X.pg.goto(URL_, { waitUntil: attente || 'load' });
  /* retient une requête jusqu'à `ouvrir()` (ou pour toujours) */
  const retenir = async (X, motif) => { const p = { ouvrir: null }; const porte = new Promise((r) => { p.ouvrir = r; });
    await X.cx.route(motif, async (rt) => { await porte; try { await rt.continue(); } catch (e) {} }); return p; };
  const lire = (X) => X.pg.evaluate(() => JSON.parse(JSON.stringify(window.__e23 || null)));
  const attendre = (X, fn, ms) => X.pg.waitForFunction(fn, null, { timeout: ms || 6000, polling: 25 }).then(() => true, () => false);
  const fermer = async (X) => { try { await X.cx.close(); } catch (e) {} };
  const peinte = (X) => attendre(X, () => !!(window.__e23 && window.__e23.premier), 8000);                         // la 1ʳᵉ peinture a eu lieu
  const accueilPret = (X, ms) => attendre(X, () => { const h = document.getElementById('home-stats'); return !!h && h.innerHTML.length > 0; }, ms || 15000);   // `renderHome` a rempli « CE MOIS » : l'app est prête
  const geler = (X) => X.pg.evaluate(() => document.getAnimations().forEach((a) => a.pause()));                       // on regarde l'écran PENDANT qu'il est tenu : le résultat ne dépend plus de la vitesse de la machine
  /* la luminance moyenne (0-255) de la zone haute d'une capture : le fond uni du lancement est à ≈ 9, l'image de Milo à ≈ 100 et plus */
  const luminance = async (X, png) => { const P = await X.cx.newPage();
    try { return await P.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, Math.round(img.height * 0.08), img.width, Math.round(img.height * 0.52)).data; let s = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; } return s / n; }, png.toString('base64')); }
    finally { try { await P.close(); } catch (e) {} } };

  /* ── A1 : l'écran est LÀ à la première peinture, plein écran, AU-DESSUS de tout, pendant que le code de l'app charge ── */
  await garde('A1', async () => {
    const X = await charger({}); const porte = await retenir(X, '**/app.js');
    try {
      await aller(X, 'commit'); await peinte(X); await dormir(500); await geler(X);
      const m = await X.pg.evaluate(SONDE), L = await lire(X);
      t('E23-A1a ⭐ l\'écran de lancement est POSÉ, plein écran, AU-DESSUS de tout, pendant que le code de l\'app charge (rien d\'autre n\'est visible) ; l\'image est dans la page',
        m.existe && m.boot && m.display === 'block' && m.opacite === '1' && m.visibilite === 'visible' && m.couvre && m.dessus && m.image, js(m));
      t('E23-A1b ⭐ il est là dès la PREMIÈRE PEINTURE (l\'Accueil n\'a pas le temps d\'apparaître avant lui)',
        !!L && !!L.premier && L.premier.existe === true && L.premier.display === 'block' && L.premier.boot === true, js(L && L.premier));
    } finally { porte.ouvrir(); await fermer(X); }
  });

  /* ── C1 : l'IMAGE est réellement PEINTE, et DÉCODÉE avant l'affichage (le défaut vu sur iPhone : « anneau doré, aucune image de Milo ») ── */
  await garde('C1', async () => {
    const X = await charger({}); const porte = await retenir(X, '**/app.js');
    try {
      await aller(X, 'commit'); await peinte(X); await dormir(500); await geler(X);
      const im = await X.pg.evaluate(async () => { const i = document.querySelector('#ft-splash img'); if (!i) return { absent: true }; let d = 'ok'; try { await i.decode(); } catch (e) { d = 'ÉCHEC ' + e.name; }
        return { decoding: i.getAttribute('decoding'), complete: i.complete, w: i.naturalWidth, h: i.naturalHeight, decode: d }; });
      const png = await X.pg.screenshot({ type: 'png' });
      const lum = await luminance(X, png);
      t('E23-C1a ⭐⛔⛔ l\'IMAGE de Milo est RÉELLEMENT PEINTE à l\'écran pendant que l\'écran de lancement est tenu : la zone haute d\'une vraie capture n\'est plus le fond uni (luminance moyenne ≥ 45 ; le fond seul = 9) — le défaut de la recette iPhone : l\'anneau seul, sans image',
        lum >= 45, 'luminance moyenne de la zone haute = ' + Math.round(lum * 10) / 10 + ' (fond uni ≈ 9, image ≈ 100+)');
      t('E23-C1b ⭐ l\'image est DÉCODÉE AVANT d\'être affichée : décodage synchrone demandé (`decoding="sync"`, l\'attribut standard — son effet sur WebKit ne se mesure pas ici) ET l\'image est complète et décodable en 768×1376',
        im.decoding === 'sync' && im.complete === true && im.w === 768 && im.h === 1376 && im.decode === 'ok', js(im));
    } finally { porte.ouvrir(); await fermer(X); }
  });

  /* ── C2 : la DURÉE est FIXE et NE DÉPEND PAS de l'app ── */
  await garde('C2', async () => {
    /* (a) démarrage NORMAL et rapide : l'app est prête PENDANT que l'écran est tenu — il doit rester (la recette iPhone : il partait ≈ 0,13 s après l'Accueil, avant que l'image soit peinte) */
    const X = await charger({});
    try {
      await aller(X, 'commit');
      const prete = await accueilPret(X, 15000);
      const e1 = await X.pg.evaluate(SONDE); await dormir(350); const e2 = await X.pg.evaluate(SONDE);
      const enCours = (e) => e.horloge !== null && e.horloge < 1700;                       // l'échantillon tombe dans la durée tenue (sinon la machine est trop lente pour ce témoin — dit dans le détail)
      const tient = (e) => e.existe && e.opacite === '1' && e.visibilite === 'visible' && e.dessus === true && e.accueil > 0;
      t('E23-C2a ⭐⛔⛔ AUCUNE sortie anticipée : l\'Accueil est prêt (`renderHome` a rempli « CE MOIS ») pendant que l\'écran de lancement est tenu → il RESTE : toujours opaque, toujours au-dessus de tout (il retient les appuis), encore 350 ms plus tard',
        prete && enCours(e1) && enCours(e2) && tient(e1) && tient(e2), 'prête=' + prete + ' · à l\'instant où l\'Accueil est prêt=' + js(e1) + ' · 350 ms plus tard=' + js(e2));
      /* (b) les DEUX durées, lues sur les animations réelles de la page */
      const tm = await X.pg.evaluate(() => { const g = (n) => { const a = document.getAnimations().find((x) => x.animationName === n); if (!a) return null; const c = a.effect.getComputedTiming(); return { delai: c.delay, duree: c.duration, fin: c.endTime, remplissage: c.fill }; };
        return { fondu: g('ftSplashFade'), anneau: g('ftArc') }; });
      const f = tm.fondu, a = tm.anneau;
      t('E23-C2b ⭐⛔ la CHRONOLOGIE : l\'écran est TENU entre 1,2 s et 2,5 s (1,8 s : le réglage de Michel pour l\'ancien écran iPhone), puis un fondu de 0,2 à 1 s qui GARDE son état final ; l\'anneau finit EXACTEMENT quand le fondu commence (la durée est écrite deux fois dans le CSS : elles bougent ensemble) ; au total moins de 3,2 s',
        !!f && !!a && f.delai >= 1200 && f.delai <= 2500 && f.duree >= 200 && f.duree <= 1000 && f.remplissage === 'forwards' && a.remplissage === 'forwards' && a.delai === 0 && a.fin === f.delai && f.fin <= 3200, js(tm));
    } finally { await fermer(X); }
    /* (c) l'app NE FINIT JAMAIS de charger : l'écran part quand même, tout seul — puis il est invisible ET ne retient plus aucun appui (jamais un piège) */
    const Y = await charger({}); const arret = await retenir(Y, '**/app.js');
    try {
      await aller(Y, 'commit');
      const fini = await attendre(Y, () => { const a = document.getAnimations().find((x) => x.animationName === 'ftSplashFade'); return !!a && a.playState === 'finished'; }, 9000);
      const e = await Y.pg.evaluate(SONDE);
      const duree = await Y.pg.evaluate(() => window.__e23 && window.__e23.now ? window.__e23.now() : null);
      t('E23-C2c ⛔⛔ il n\'est JAMAIS un piège : le code de l\'app ne finit JAMAIS de charger (retenu) — l\'écran part quand même, TOUT SEUL, en moins de 5 s ; ensuite il est transparent ET invisible, et ne retient plus AUCUN appui (haut, centre, bas, bouton « + »)',
        fini && e.existe && e.opacite === '0' && e.visibilite === 'hidden' && e.touches.every((x) => x === false) && e.accueil === 0 && duree !== null && duree < 5000, 'terminé=' + fini + ' · après ' + duree + ' ms · ' + js(e));
    } finally { arret.ouvrir(); await fermer(Y); }
  });

  /* ── C3 : l'anneau se REMPLIT pendant que l'écran est tenu (chronologie gelée, positions lues une à une) ── */
  await garde('C3', async () => {
    const X = await charger({}); const porte = await retenir(X, '**/app.js');
    try {
      await aller(X, 'commit'); await peinte(X);
      const v = await X.pg.evaluate(() => { const a = document.getAnimations().find((x) => x.animationName === 'ftArc'), arc = document.getElementById('ft-arc'); if (!a || !arc) return null;
        a.pause(); const d = a.effect.getComputedTiming().duration, out = []; [0, 0.25, 0.5, 0.75, 1].forEach((p) => { a.currentTime = p * d; out.push(Math.round(parseFloat(getComputedStyle(arc).strokeDashoffset) * 100) / 100); }); return { d: d, out: out }; });
      const o = (v && v.out) || [];
      const decroit = o.length === 5 && o.every((x, i) => i === 0 || x < o[i - 1]);
      t('E23-C3 ⭐ l\'anneau d\'or se REMPLIT pendant la durée de l\'écran : vide au début (117,81), plein à la fin (0), toujours en avance, jamais en recul — cinq positions lues sur l\'animation réelle',
        !!v && Math.abs(o[0] - 117.81) <= 0.5 && o[4] === 0 && decroit, js(v));
    } finally { porte.ouvrir(); await fermer(X); }
  });

  /* ── A5 · C4 : l'écran ne concerne QUE l'application installée, et jamais le redémarrage d'une MISE À JOUR ── */
  await garde('A5', async () => {
    const X = await charger({ stock: { ft4_just_updated: '1' } });
    try {
      await aller(X, 'load'); await dormir(300);
      const L = await lire(X);
      const m = await X.pg.evaluate(() => { const s = document.getElementById('ft-splash'); return { boot: document.documentElement.classList.contains('ft-boot'), display: s ? getComputedStyle(s).display : 'absent', anim: document.getAnimations().some((a) => a.animationName === 'ftSplashFade') }; });
      t('E23-A5 ⭐⛔ au redémarrage d\'une MISE À JOUR (`ft4_just_updated`), l\'écran de lancement n\'est NI posé NI visible : on ne repart pas sur un second logo (retour Christophe + Michel)',
        !!L && L.boot === null && m.boot === false && m.display === 'none' && m.anim === false && !!(L.premier && L.premier.boot === false), js(m) + ' · boot=' + (L && L.boot) + ' · 1ʳᵉ peinture=' + js(L && L.premier));
    } finally { await fermer(X); }
  });
  await garde('C4', async () => {
    /* (a) un simple ONGLET de navigateur (app non installée) : aucun écran, aucun délai de plus devant le site */
    const X = await charger({ installee: false });
    try {
      await aller(X, 'load'); await dormir(300);
      const L = await lire(X);
      const m = await X.pg.evaluate(() => { const s = document.getElementById('ft-splash'); return { boot: document.documentElement.classList.contains('ft-boot'), display: s ? getComputedStyle(s).display : 'absent', anim: document.getAnimations().some((a) => a.animationName === 'ftSplashFade') }; });
      t('E23-C4a ⭐⛔ dans un simple ONGLET de navigateur (app non installée), l\'écran de lancement n\'existe pas : ni posé, ni visible, ni animé — il n\'est pas un délai de 2,3 s de plus devant le site',
        !!L && L.boot === null && m.boot === false && m.display === 'none' && m.anim === false && !!(L.premier && L.premier.boot === false), js(m) + ' · boot=' + (L && L.boot) + ' · 1ʳᵉ peinture=' + js(L && L.premier));
    } finally { await fermer(X); }
    /* (b) « réduire les animations » : l'anneau est plein d'emblée, sans mouvement — l'écran garde sa durée */
    const Y = await charger({}); const porte = await retenir(Y, '**/app.js');
    try {
      await Y.pg.emulateMedia({ reducedMotion: 'reduce' });
      await aller(Y, 'commit'); await peinte(Y); await dormir(300);
      const r = await Y.pg.evaluate(() => ({ decalage: parseFloat(getComputedStyle(document.getElementById('ft-arc')).strokeDashoffset), anneauAnime: document.getAnimations().some((a) => a.animationName === 'ftArc'), fondu: document.getAnimations().some((a) => a.animationName === 'ftSplashFade') }));
      t('E23-C4b ⭐ « réduire les animations » : l\'anneau est plein d\'emblée, sans aucun mouvement ; l\'écran garde sa durée et son fondu',
        r.decalage === 0 && r.anneauAnime === false && r.fondu === true, js(r));
    } finally { porte.ouvrir(); await fermer(Y); }
  });

  /* ── A6 : le CADRAGE — l'image n'est jamais déformée ; remplit un téléphone ; ENTIÈRE sur tablette / paysage ; l'anneau est posé sur son emplacement ── */
  await garde('A6', async () => {
    const FORMATS = [['430×932', 430, 932, 'tel'], ['390×844', 390, 844, 'tel'], ['375×667', 375, 667, 'tel'], ['820×1180 (tablette)', 820, 1180, 'entier'], ['1280×720 (paysage)', 1280, 720, 'entier']];
    for (const [nom, W, H, mode] of FORMATS) {
      const X = await charger({ w: W, h: H }); const porte = await retenir(X, '**/app.js');
      try {
        await aller(X, 'commit'); await dormir(700);
        const m = await X.pg.evaluate(() => { const c = document.querySelector('#ft-splash .fts-cadre'), a = document.getElementById('ft-arc'), i = document.querySelector('#ft-splash img');
          if (!c || !a || !i) return null; const r = c.getBoundingClientRect(), ar = a.getBoundingClientRect(), ir = i.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, ax: ar.left + ar.width / 2, ay: ar.top + ar.height / 2, iw: ir.width, ih: ir.height, W: innerWidth, H: innerHeight }; });
        if (!m) { t('E23-A6 ' + nom + ' le cadre, l\'image et l\'anneau existent', false, 'absents'); continue; }
        const ratioOk = m.h > 0 && Math.abs(m.w / m.h - RATIO) / RATIO <= 0.005;
        const imgOk = m.ih > 0 && Math.abs(m.iw / m.ih - RATIO) / RATIO <= 0.005;
        const attenduX = m.l + m.w * ANNEAU.x, attenduY = m.t + m.h * ANNEAU.y;
        const anneauOk = Math.abs(m.ax - attenduX) <= 1 && Math.abs(m.ay - attenduY) <= 1;
        const place = mode === 'tel'
          ? (m.l <= 0.5 && m.r >= m.W - 0.5 && m.t <= 0.5 && Math.abs(m.b - m.H) <= 0.5)                        // « cover » : le bas est aligné, les bords sont recouverts, rien ne laisse voir le fond
          : (m.l >= -0.5 && m.r <= m.W + 0.5 && m.t >= -0.5 && m.b <= m.H + 0.5 && Math.abs(m.h - m.H) <= 0.5);   // ENTIÈRE : toute l'image est visible, à pleine hauteur
        t('E23-A6 ⭐ cadrage à ' + nom + ' : rapport 768/1376 à 0,5 % près (cadre ET image : aucune déformation) · ' + (mode === 'tel' ? 'le bas est aligné et le téléphone est recouvert' : 'l\'image est visible ENTIÈRE') + ' · l\'anneau est posé à 1 px près sur son emplacement',
          ratioOk && imgOk && place && anneauOk, 'cadre ' + [m.l, m.t, m.w, m.h].map((v) => Math.round(v * 10) / 10).join(',') + ' (rapport ' + (m.w / m.h).toFixed(4) + ', attendu ' + RATIO.toFixed(4) + ') · anneau (' + m.ax.toFixed(1) + ',' + m.ay.toFixed(1) + ') attendu (' + attenduX.toFixed(1) + ',' + attenduY.toFixed(1) + ')');
      } finally { porte.ouvrir(); await fermer(X); }
    }
  });

  /* ── C5 (+ A7b) : le CACHE — l'image est téléchargée UNE fois (voir `cache`) ── */
  await garde('C5', async () => { await cache(t, charger); });

  /* ── A8 : le BOUTON CENTRAL « + » ne bouge pas (règle d'or #9 — MESURÉ). Avant / pendant / après l'écran de lancement, et sans lui. ── */
  await garde('A8', async () => {
    const FORMATS = [[390, 844], [375, 667], [430, 932]];
    const fab = (X) => X.pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(','); });
    for (const [W, H] of FORMATS) {
      const A = await charger({ w: W, h: H }); const porte = await retenir(A, '**/app.js');
      let pendant, apres, sans;
      try { await aller(A, 'commit'); await peinte(A); await dormir(300); await geler(A); const e = await A.pg.evaluate(SONDE); pendant = e.existe && e.opacite === '1' ? await fab(A) : 'ÉCRAN ABSENT'; } catch (e) { pendant = 'ERREUR ' + e.message; }
      porte.ouvrir();
      try { await accueilPret(A, 12000); await A.pg.evaluate(() => document.getAnimations().filter((a) => a.animationName === 'ftSplashFade' || a.animationName === 'ftArc').forEach((a) => a.finish())); await dormir(200); apres = await fab(A); } catch (e) { apres = 'ERREUR ' + e.message; }   // seulement les deux animations de l'écran : une animation INFINIE de l'app (le logo qui pulse) ne se « termine » pas
      await fermer(A);
      const B = await charger({ w: W, h: H, stock: { ft4_just_updated: '1' } });
      try { await aller(B, 'load'); await dormir(500); sans = await fab(B); } catch (e) { sans = 'ERREUR ' + e.message; }
      await fermer(B);
      t('E23-A8 ⭐ règle d\'or #9 — à ' + W + '×' + H + ' le bouton central « + » est EXACTEMENT au même endroit pendant l\'écran de lancement, après lui, et sans lui',
        /^[\d.,]+$/.test(String(pendant)) && pendant === apres && apres === sans, 'pendant=' + pendant + ' · après=' + apres + ' · sans=' + sans);
    }
  });
}

module.exports = { pur, ecran, instr, STOCK, IMG, IMG_SHA };
