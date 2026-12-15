/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════
   🚀 E23 — L'ÉCRAN DE LANCEMENT UNIQUE (lot A, puis lot C = correctif de la recette iPhone du 04/12/2026) — conception : Claude N°3, intégration : Claude N°1.
   Blocs : E23-A0 (source : l'image, octet pour octet) · E23-A1 … A8 (lot A, conservés) · E23-C1 … C5 (lot C : le correctif) · E23-N0 … N5 (🎄 l'image de Noël du 14 au 26 décembre, 14/12/2026).

   Ce que l'écran PROMET (et que ces témoins gardent) :
     · il est LÀ à la première peinture, plein écran, au-dessus de tout (A1) ; l'IMAGE est RÉELLEMENT PEINTE et DÉCODÉE avant l'affichage (C1) ;
     · sa durée est FIXE — 4 s tenues puis 0,5 s de fondu (décision de Michel : 1,8 s « beaucoup trop bref » le 14/12/2026, puis 3 s « encore court » le 15/12 → 4 s), le MÊME mécanisme que l'ancien écran de l'iPhone — et NE DÉPEND PAS de l'app : un Accueil prêt en 0,4 s ne le fait pas partir (C2) ;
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
/* 🎄 NOËL (14/12/2026, GO de Michel) : la 2ᵉ image, du 14 au 26 décembre INCLUS (jour local de l'appareil), puis retour à l'originale. Octets et somme = le fichier FOURNI (Drive, 14/12/2026 15:52 UTC). */
const NOEL = 'lancement-milo-noel.webp';
const NOEL_SHA = 'dfada699ac1bdff19c5f8efcfdd431fcd6a4532740afe5294e21099499732309';
const NOEL_OCTETS = 199626;
/* ⛔ LE JOUR DE LA PASSE NE DOIT JAMAIS DÉCIDER DU RÉSULTAT : l'écran dépend de la DATE (le choix de l'image). Tout contexte du banc a donc une date PRÉCISE — par défaut le 10/12/2026 à midi (hors période : l'image
   d'origine, comme tous les témoins E23 d'avant Noël) ; un témoin de Noël choisit la sienne (`opts.date`, `opts.tz`). Sans cela, ces témoins rougiraient chaque année du 14 au 26 décembre. La date est DÉCALÉE (elle continue
   d'avancer), jamais figée : les minuteurs et les animations ne sont pas touchés. */
const DATE_PAR_DEFAUT = '2026-12-10T12:00:00+01:00';
const DATE_NOEL = '2026-12-20T12:00:00+01:00';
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
  /* 🎄 Noël : la 2ᵉ image, telle que fournie, et l'originale TOUJOURS intacte (« conserver intégralement l'image originale ») */
  const fn = path.join(ROOT, NOEL);
  const bn = fs.existsSync(fn) ? fs.readFileSync(fn) : Buffer.alloc(0);
  const shan = crypto.createHash('sha256').update(bn).digest('hex');
  t('E23-N0 ⛔⛔ l\'image de NOËL est celle qui a été FOURNIE, octet pour octet (aucun réencodage, aucune recompression, aucun redimensionnement) : somme SHA-256 et taille — ET l\'image d\'origine est toujours là, inchangée (E23-A0)',
    shan === NOEL_SHA && bn.length === NOEL_OCTETS && sha === IMG_SHA, 'Noël : attendu ' + NOEL_SHA.slice(0, 12) + '… / ' + NOEL_OCTETS + ' octets ; trouvé ' + shan.slice(0, 12) + '… / ' + bn.length + ' octets');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const pre = /const PRECACHE = \[([\s\S]*?)\n\];/.exec(sw), liste = pre ? pre[1] : '';
  t('E23-N0b ⭐ les DEUX images sont dans le précache du service worker (donc rangées dans le tiroir stable `ft-images`, présentes hors ligne dès la mise à jour, avant le 15 décembre) ; l\'originale n\'a pas bougé',
    liste.indexOf("'./" + NOEL + "'") >= 0 && liste.indexOf("'./" + IMG + "'") >= 0, 'précache trouvé=' + !!pre);
  const iO = html.indexOf('src="' + IMG + '"'), iN = html.indexOf('src="' + NOEL + '"');
  t('E23-N0c ⭐ l\'écran contient les DEUX images, l\'originale EN PREMIER (les témoins d\'avant Noël la visent toujours), chacune avec le décodage synchrone ; le choix se fait par une CLASSE posée avant la 1ʳᵉ peinture, jamais par un `src` changé après coup',
    iO > 0 && iN > iO && /<img src="lancement-milo\.webp" alt="" decoding="sync">/.test(html) && /<img class="fts-noel" src="lancement-milo-noel\.webp" alt="" decoding="sync">/.test(html) && !/\.src\s*=\s*['"]lancement-milo/.test(html),
    'originale@' + iO + ' · noël@' + iN);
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

/* ══════════════════════════════════════ 🎄 LE CACHE DE L'IMAGE DE NOËL ══════════════════════════════════════
   Même serveur compteur que `cache` (sans cache HTTP : le pire cas), la date de la page est un jour de Noël. Ce que ça garde : la 2ᵉ image est rangée dans le tiroir STABLE, UNE fois, comme la 1ʳᵉ ;
   une mise à jour ne la re-télécharge pas ; hors ligne, le jour de Noël, c'est elle qui s'affiche (servie par le service worker, octet pour octet, décodable) ; et le retour à l'image d'origine
   (hors période) fonctionne hors ligne aussi. NE COUVRE PAS : Safari iOS. */
async function cacheNoel(t, charger) {
  const etat = { envoisN: 0, envoisO: 0, sw: fs.readFileSync(path.join(RACINE, 'sw.js'), 'utf8') };
  const nom0 = (/const CACHE = '([^']+)'/.exec(etat.sw) || [])[1];
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.wasm': 'application/wasm' };
  const AUTRES_IMAGES = /\/(exercises|anatomy|guide|accessoires|muscles)\//;
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    let corps;
    if (p === '/sw.js') corps = Buffer.from(etat.sw, 'utf8');
    else { const f = path.join(RACINE, p); if (!f.startsWith(RACINE) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end('absent'); return; } corps = AUTRES_IMAGES.test(p) ? Buffer.from('x') : fs.readFileSync(f); }
    if (p === '/' + NOEL) etat.envoisN++; if (p === '/' + IMG) etat.envoisO++;
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': corps.length }); res.end(corps);
  });
  await new Promise((r) => srv.listen(0, r));
  const URL_ = 'http://localhost:' + srv.address().port + '/index.html';
  const X = await charger({ sw: true, date: DATE_NOEL });
  const compte = (img) => X.pg.evaluate(async (i) => { const o = {}; for (const k of await caches.keys()) { const c = await caches.open(k); o[k] = (await c.keys()).filter((r) => new URL(r.url).pathname === i).length; } return o; }, '/' + img).catch(() => ({ erreur: 1 }));
  const presentes = () => X.pg.waitForFunction(async (l) => { let n = 0; for (const k of await caches.keys()) { const c = await caches.open(k); const u = (await c.keys()).map((r) => new URL(r.url).pathname); for (const i of l) if (u.indexOf(i) >= 0) n++; } return n >= l.length; }, ['/' + IMG, '/' + NOEL], { timeout: 25000, polling: 150 }).then(() => true, () => false);
  try {
    await X.pg.goto(URL_, { waitUntil: 'load' });
    const sw = await X.pg.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => !!(r && r.active)), new Promise((r) => setTimeout(() => r('délai'), 25000))]));
    const la = await presentes(); await dormir(600);
    const TN = await compte(NOEL), TO = await compte(IMG), nN = etat.envoisN, nO = etat.envoisO;
    t('E23-N5a ⭐⛔ après la 1ʳᵉ installation, les DEUX images sont dans le tiroir STABLE `ft-images` (une copie chacune) et aucune dans le tiroir versionné',
      sw === true && la === true && TN['ft-images'] === 1 && TO['ft-images'] === 1 && TN[nom0] === 0 && TO[nom0] === 0, 'sw=' + sw + ' · noël=' + js(TN) + ' · origine=' + js(TO) + ' · envois ' + nN + '/' + nO);
    for (let i = 0; i < 3; i++) { await X.pg.reload({ waitUntil: 'load' }); await dormir(500); }
    t('E23-N5b ⭐⛔ trois réouvertures un jour de Noël → 0 envoi de l\'image de Noël ET 0 envoi de l\'image d\'origine (aucun téléchargement à l\'ouverture, pas de ralentissement)',
      etat.envoisN === nN && etat.envoisO === nO && nN >= 1 && nN <= 2, 'noël ' + nN + '→' + etat.envoisN + ' · origine ' + nO + '→' + etat.envoisO);
    const nom1 = 'ft-v-e23n-' + Date.now();
    etat.sw = etat.sw.replace(/const CACHE = '[^']+'/, "const CACHE = '" + nom1 + "'");
    await X.pg.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r && r.update())).catch(() => {});
    const maj = await X.pg.waitForFunction(async (n) => { const ks = await caches.keys(); return ks.indexOf(n[0]) >= 0 && ks.indexOf(n[1]) < 0; }, [nom1, nom0], { timeout: 40000, polling: 150 }).then(() => true, () => false);
    await dormir(1500);
    const TN3 = await compte(NOEL);
    t('E23-N5c ⭐⛔ une MISE À JOUR de l\'app NE re-télécharge PAS l\'image de Noël (0 envoi de plus, une seule copie dans `ft-images`)',
      maj === true && etat.envoisN === nN && etat.envoisO === nO && TN3['ft-images'] === 1 && TN3[nom1] === 0, 'maj=' + maj + ' · noël ' + nN + '→' + etat.envoisN + ' · tiroirs=' + js(TN3));
    /* HORS LIGNE, un jour de Noël : c'est l'image de Noël qui s'affiche, celle qui a été fournie, décodée */
    await X.cx.setOffline(true);
    await X.pg.reload({ waitUntil: 'load' }); await dormir(700);
    const r = await X.pg.evaluate(async (n) => { try { const rep = await fetch(n); const buf = await rep.arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', buf);
        const vis = Array.prototype.slice.call(document.querySelectorAll('#ft-splash img')).filter((i) => getComputedStyle(i).display !== 'none')[0]; let decode = 'absent'; if (vis) { try { await vis.decode(); decode = 'ok'; } catch (e) { decode = 'ÉCHEC ' + e.name; } }
        return { ok: rep.ok, n: buf.byteLength, sha: Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join(''), src: vis && vis.getAttribute('src'), decode: decode, w: vis && vis.naturalWidth, h: vis && vis.naturalHeight }; } catch (e) { return { erreur: String(e) }; } }, NOEL);
    await X.cx.setOffline(false);
    t('E23-N5d ⭐⛔ HORS LIGNE (mode avion), un jour de Noël : l\'image servie par le service worker est celle qui a été fournie (SHA-256 et taille), c\'est elle qui est affichée, chargée ET décodée (1143×2048)',
      !!r && r.ok === true && r.sha === NOEL_SHA && r.n === NOEL_OCTETS && r.src === NOEL && r.decode === 'ok' && r.w === 1143 && r.h === 2048, js(r));
    /* le motif du tiroir stable reconnaît l'image de Noël (sinon elle serait dans le tiroir versionné, re-téléchargée à chaque mise à jour) */
    const m = /const IMG_RE = (\/[^\n]*\/);/.exec(fs.readFileSync(path.join(RACINE, 'sw.js'), 'utf8'));
    let re = null; try { re = m ? new Function('return ' + m[1])() : null; } catch (e) { re = null; }
    t('E23-N5e ⭐ le motif `IMG_RE` du service worker reconnaît `lancement-milo-noel.webp` (tiroir stable) sans élargir le reste', !!re && re.test('/' + NOEL) && re.test('/' + IMG) && !re.test('/index.html') && !re.test('/lancement-milo.png'), 'IMG_RE=' + (m ? m[1].slice(0, 120) : 'introuvable'));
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
    const cx = await b.newContext({ serviceWorkers: opts.sw ? 'allow' : 'block', viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600, timezoneId: opts.tz || 'Europe/Paris' });
    await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
    /* la DATE de la page : décalée (elle avance), jamais figée — voir DATE_PAR_DEFAUT. Posée en PREMIER, avant tout script de la page. */
    await cx.addInitScript('(()=>{try{ const R=Date,T=' + new Date(opts.date || DATE_PAR_DEFAUT).getTime() + ',t0=R.now(),N=()=>T+(R.now()-t0); function D(...a){return a.length?new R(...a):new R(N());} D.prototype=R.prototype; Object.setPrototypeOf(D,R); D.now=N; window.Date=D; }catch(e){} })();');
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
      const enCours = (e) => e.horloge !== null && e.horloge < 3900;                       // l'échantillon tombe dans la durée tenue (sinon la machine est trop lente pour ce témoin — dit dans le détail)
      const tient = (e) => e.existe && e.opacite === '1' && e.visibilite === 'visible' && e.dessus === true && e.accueil > 0;
      t('E23-C2a ⭐⛔⛔ AUCUNE sortie anticipée : l\'Accueil est prêt (`renderHome` a rempli « CE MOIS ») pendant que l\'écran de lancement est tenu → il RESTE : toujours opaque, toujours au-dessus de tout (il retient les appuis), encore 350 ms plus tard',
        prete && enCours(e1) && enCours(e2) && tient(e1) && tient(e2), 'prête=' + prete + ' · à l\'instant où l\'Accueil est prêt=' + js(e1) + ' · 350 ms plus tard=' + js(e2));
      /* (b) les DEUX durées, lues sur les animations réelles de la page */
      const tm = await X.pg.evaluate(() => { const g = (n) => { const a = document.getAnimations().find((x) => x.animationName === n); if (!a) return null; const c = a.effect.getComputedTiming(); return { delai: c.delay, duree: c.duration, fin: c.endTime, remplissage: c.fill }; };
        return { fondu: g('ftSplashFade'), anneau: g('ftArc') }; });
      const f = tm.fondu, a = tm.anneau;
      t('E23-C2b ⭐⛔ la CHRONOLOGIE : l\'écran est TENU EXACTEMENT la durée décidée par Michel (recette iPhone), puis un fondu de 0,5 s qui GARDE son état final ; l\'anneau finit EXACTEMENT quand le fondu commence (la durée est écrite deux fois dans le CSS : elles bougent ensemble) ; au total durée tenue + 0,5 s',
        !!f && !!a && f.delai === 4000 && f.duree === 500 && f.remplissage === 'forwards' && a.remplissage === 'forwards' && a.delai === 0 && a.fin === f.delai && a.duree === 4000 && f.fin === 4500, js(tm));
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

  /* ═══ 🎄 NOËL (14/12/2026) — l'image de Noël du 14 au 26 décembre INCLUS, puis retour à l'originale ; MÊME durée, MÊME animation, MÊME cache ═══ */
  /* l'état réel de ce que la personne voit : les images visibles (il doit y en avoir EXACTEMENT UNE), laquelle, et les classes posées avant la 1ʳᵉ peinture */
  const VUE = () => { const H = document.documentElement, imgs = Array.prototype.slice.call(document.querySelectorAll('#ft-splash img')), vis = imgs.filter((i) => getComputedStyle(i).display !== 'none');
    return { boot: H.classList.contains('ft-boot'), noel: H.classList.contains('ft-noel'), n: imgs.length, nVis: vis.length, src: vis[0] ? vis[0].getAttribute('src') : null }; };
  const CAS_DATES = [
    ['13/12 à 23:59:59 (Paris) — la veille : image d\'ORIGINE', '2026-12-13T23:59:59+01:00', 'Europe/Paris', false],
    ['14/12 à 00:00:00 (Paris) — le 1ᵉʳ jour, à la seconde près : image de NOËL', '2026-12-14T00:00:00+01:00', 'Europe/Paris', true],
    ['25/12 à midi (Paris) — le jour de Noël : image de NOËL', '2026-12-25T12:00:00+01:00', 'Europe/Paris', true],
    ['26/12 à 23:59:59 (Paris) — le dernier jour, jusqu\'à la dernière seconde : image de NOËL', '2026-12-26T23:59:59+01:00', 'Europe/Paris', true],
    ['27/12 à 00:00:00 (Paris) — le lendemain : retour à l\'image d\'ORIGINE', '2026-12-27T00:00:00+01:00', 'Europe/Paris', false],
    ['15/11 — même jour du mois, autre mois : ORIGINE (le mois compte)', '2026-11-15T12:00:00+01:00', 'Europe/Paris', false],
    ['20/01/2027 — hors période : ORIGINE', '2027-01-20T12:00:00+01:00', 'Europe/Paris', false],
    ['20/12/2027 — l\'année d\'après : NOËL (PROPOSITION, à confirmer par Michel : la période revient chaque année)', '2027-12-20T12:00:00+01:00', 'Europe/Paris', true],
    ['JOUR LOCAL et non UTC — 14/12 à 03:00 UTC = encore le 13/12 (19 h) à Los Angeles : ORIGINE', '2026-12-14T03:00:00Z', 'America/Los_Angeles', false],
    ['JOUR LOCAL et non UTC — 26/12 à 12:00 UTC = déjà le 27/12 (01 h) à Auckland : ORIGINE', '2026-12-26T12:00:00Z', 'Pacific/Auckland', false],
    ['JOUR LOCAL et non UTC — 13/12 à 23:30 UTC = déjà le 14/12 (12 h 30) à Auckland : NOËL', '2026-12-13T23:30:00Z', 'Pacific/Auckland', true]];
  /* ── N1 : LE CHOIX DE L'IMAGE, aux bornes — jour LOCAL de l'appareil, du 14 au 26 décembre inclus ── */
  await garde('N1', async () => {
    for (const [nom, date, tz, noel] of CAS_DATES) {
      const X = await charger({ date: date, tz: tz }); const porte = await retenir(X, '**/app.js');
      try {
        await aller(X, 'commit'); await peinte(X); await dormir(200); await geler(X);
        const v = await X.pg.evaluate(VUE), attendu = noel ? NOEL : IMG;
        t('E23-N1 ⭐⛔ ' + nom + ' — l\'écran est posé, EXACTEMENT UNE image est visible, et c\'est la bonne',
          v.boot === true && v.noel === noel && v.n === 2 && v.nVis === 1 && v.src === attendu, js(v) + ' · attendu ' + attendu);
      } finally { porte.ouvrir(); await fermer(X); }
    }
  });

  /* ── N2 : le jour de Noël, l'image est RÉELLEMENT PEINTE et DÉCODÉE, et la CHRONOLOGIE est celle de l'écran d'origine (3 s tenues, 0,5 s de fondu, l'anneau finit quand le fondu commence) ── */
  await garde('N2', async () => {
    const chrono = async (date) => {
      const X = await charger({ date: date }); const porte = await retenir(X, '**/app.js');
      try {
        await aller(X, 'commit'); await peinte(X); await dormir(500); await geler(X);
        const im = await X.pg.evaluate(async () => { const v = Array.prototype.slice.call(document.querySelectorAll('#ft-splash img')).filter((i) => getComputedStyle(i).display !== 'none')[0]; if (!v) return { absent: true }; let d = 'ok'; try { await v.decode(); } catch (e) { d = 'ÉCHEC ' + e.name; }
          return { src: v.getAttribute('src'), decoding: v.getAttribute('decoding'), complete: v.complete, w: v.naturalWidth, h: v.naturalHeight, decode: d }; });
        const tm = await X.pg.evaluate(() => { const g = (n) => { const a = document.getAnimations().find((x) => x.animationName === n); if (!a) return null; const c = a.effect.getComputedTiming(); return { delai: c.delay, duree: c.duration, fin: c.endTime, remplissage: c.fill }; };
          return { fondu: g('ftSplashFade'), anneau: g('ftArc') }; });
        const lum = await luminance(X, await X.pg.screenshot({ type: 'png' }));
        const e = await X.pg.evaluate(SONDE);
        return { im, tm, lum, e };
      } finally { porte.ouvrir(); await fermer(X); }
    };
    const N = await chrono(DATE_NOEL), O = await chrono(DATE_PAR_DEFAUT);
    t('E23-N2a ⭐⛔⛔ le jour de Noël, l\'image de NOËL est RÉELLEMENT PEINTE à l\'écran (la zone haute d\'une vraie capture n\'est plus le fond uni : luminance ≥ 45, le fond seul = 9) ET DÉCODÉE avant l\'affichage (décodage synchrone, complète, décodable en 1143×2048)',
      N.lum >= 45 && N.im.src === NOEL && N.im.decoding === 'sync' && N.im.complete === true && N.im.w === 1143 && N.im.h === 2048 && N.im.decode === 'ok', 'luminance=' + Math.round(N.lum * 10) / 10 + ' · ' + js(N.im));
    t('E23-N2b ⭐⛔⛔ « préserve la durée, l\'animation et le comportement » : la chronologie de l\'écran de Noël est IDENTIQUE, à l\'octet près, à celle de l\'écran d\'origine (mêmes délais, mêmes durées, même remplissage) — et c\'est bien la durée tenue décidée par Michel + 0,5 s de fondu',
      !!N.tm.fondu && !!N.tm.anneau && js(N.tm) === js(O.tm) && N.tm.fondu.delai === 4000 && N.tm.fondu.duree === 500 && N.tm.anneau.duree === 4000 && N.tm.anneau.fin === 4000 && N.tm.fondu.remplissage === 'forwards', 'Noël=' + js(N.tm) + ' · origine=' + js(O.tm));
    t('E23-N2c ⭐ le jour de Noël l\'écran est plein écran, AU-DESSUS de tout et retient les appuis, comme celui d\'origine (aucun piège, aucun trou)',
      N.e.existe && N.e.boot && N.e.display === 'block' && N.e.opacite === '1' && N.e.visibilite === 'visible' && N.e.couvre && N.e.dessus, js(N.e));
  });

  /* ── N3 : le jour de Noël, JAMAIS dans un simple onglet de navigateur, JAMAIS au redémarrage d'une mise à jour (les deux règles de l'écran d'origine tiennent) ── */
  await garde('N3', async () => {
    const A = await charger({ date: DATE_NOEL, installee: false });
    try {
      await aller(A, 'load'); await dormir(300);
      const m = await A.pg.evaluate(() => { const s = document.getElementById('ft-splash'), H = document.documentElement; return { boot: H.classList.contains('ft-boot'), noel: H.classList.contains('ft-noel'), display: s ? getComputedStyle(s).display : 'absent', anim: document.getAnimations().some((a) => a.animationName === 'ftSplashFade') }; });
      t('E23-N3a ⭐⛔ le jour de Noël, dans un simple ONGLET de navigateur (app non installée) : aucun écran, ni posé ni visible ni animé — Noël n\'ajoute pas 2,3 s devant le site', m.boot === false && m.noel === false && m.display === 'none' && m.anim === false, js(m));
    } finally { await fermer(A); }
    const B = await charger({ date: DATE_NOEL, stock: { ft4_just_updated: '1' } });
    try {
      await aller(B, 'load'); await dormir(300);
      const m = await B.pg.evaluate(() => { const s = document.getElementById('ft-splash'), H = document.documentElement; return { boot: H.classList.contains('ft-boot'), noel: H.classList.contains('ft-noel'), display: s ? getComputedStyle(s).display : 'absent', anim: document.getAnimations().some((a) => a.animationName === 'ftSplashFade') }; });
      t('E23-N3b ⭐⛔ le jour de Noël, au redémarrage d\'une MISE À JOUR : pas d\'écran (le rechargement automatique ne rejoue pas le démarrage — le retour de Christophe et de Michel tient aussi à Noël)', m.boot === false && m.noel === false && m.display === 'none' && m.anim === false, js(m));
    } finally { await fermer(B); }
  });

  /* ── N4 : le CADRAGE de l'image de Noël — jamais déformée, remplit un téléphone, ENTIÈRE sur tablette ; l'anneau est posé sur le même emplacement ── */
  await garde('N4', async () => {
    for (const [nom, W, H, mode] of [['390×844', 390, 844, 'tel'], ['375×667', 375, 667, 'tel'], ['820×1180 (tablette)', 820, 1180, 'entier']]) {
      const X = await charger({ w: W, h: H, date: DATE_NOEL }); const porte = await retenir(X, '**/app.js');
      try {
        await aller(X, 'commit'); await dormir(700);
        const m = await X.pg.evaluate(() => { const c = document.querySelector('#ft-splash .fts-cadre'), a = document.getElementById('ft-arc'), i = document.querySelector('#ft-splash img.fts-noel');
          if (!c || !a || !i) return null; const r = c.getBoundingClientRect(), ar = a.getBoundingClientRect(), ir = i.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, ax: ar.left + ar.width / 2, ay: ar.top + ar.height / 2, iw: ir.width, ih: ir.height, il: ir.left, it: ir.top, W: innerWidth, H: innerHeight }; });
        if (!m) { t('E23-N4 ' + nom + ' le cadre, l\'image de Noël et l\'anneau existent', false, 'absents'); continue; }
        const ratioNoel = 1143 / 2048;
        const imgOk = m.ih > 0 && Math.abs(m.iw / m.ih - ratioNoel) / ratioNoel <= 0.005 && Math.abs(m.iw - m.w) <= 0.5 && Math.abs(m.ih - m.h) <= 0.5 && Math.abs(m.il - m.l) <= 0.5 && Math.abs(m.it - m.t) <= 0.5;   // l'image remplit EXACTEMENT le cadre, sans déformation
        const attenduX = m.l + m.w * ANNEAU.x, attenduY = m.t + m.h * ANNEAU.y, anneauOk = Math.abs(m.ax - attenduX) <= 1 && Math.abs(m.ay - attenduY) <= 1;
        const place = mode === 'tel' ? (m.l <= 0.5 && m.r >= m.W - 0.5 && m.t <= 0.5 && Math.abs(m.b - m.H) <= 0.5) : (m.l >= -0.5 && m.r <= m.W + 0.5 && m.t >= -0.5 && m.b <= m.H + 0.5 && Math.abs(m.h - m.H) <= 0.5);
        t('E23-N4 ⭐ cadrage de NOËL à ' + nom + ' : l\'image remplit exactement le cadre, sans déformation (rapport 1143/2048 à 0,5 % près) · ' + (mode === 'tel' ? 'le bas est aligné et le téléphone est recouvert' : 'l\'image est visible ENTIÈRE') + ' · l\'anneau est posé à 1 px près sur le MÊME emplacement que sur l\'écran d\'origine',
          imgOk && place && anneauOk, 'cadre ' + [m.l, m.t, m.w, m.h].map((v) => Math.round(v * 10) / 10).join(',') + ' · image ' + [m.il, m.it, m.iw, m.ih].map((v) => Math.round(v * 10) / 10).join(',') + ' · anneau (' + m.ax.toFixed(1) + ',' + m.ay.toFixed(1) + ') attendu (' + attenduX.toFixed(1) + ',' + attenduY.toFixed(1) + ')');
      } finally { porte.ouvrir(); await fermer(X); }
    }
    /* règle d'or #9 : le bouton central « + » ne bouge pas non plus pendant l'écran de Noël */
    const fab = (X) => X.pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(','); });
    const A = await charger({ w: 390, h: 844, date: DATE_NOEL }); const porte = await retenir(A, '**/app.js'); let pendant, apres;
    try { await aller(A, 'commit'); await peinte(A); await dormir(300); await geler(A); pendant = await fab(A); } catch (e) { pendant = 'ERREUR ' + e.message; }
    porte.ouvrir();
    try { await accueilPret(A, 12000); await A.pg.evaluate(() => document.getAnimations().filter((a) => a.animationName === 'ftSplashFade' || a.animationName === 'ftArc').forEach((a) => a.finish())); await dormir(200); apres = await fab(A); } catch (e) { apres = 'ERREUR ' + e.message; }
    await fermer(A);
    t('E23-N4b ⭐ règle d\'or #9 — le jour de Noël, le bouton central « + » est EXACTEMENT au même endroit pendant l\'écran de lancement et après lui', /^[\d.,]+$/.test(String(pendant)) && pendant === apres, 'pendant=' + pendant + ' · après=' + apres);
  });

  /* ── N5 : le CACHE de l'image de Noël, et le jour de Noël HORS LIGNE (voir `cacheNoel`) ── */
  await garde('N5', async () => { await cacheNoel(t, charger); });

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

module.exports = { pur, ecran, instr, STOCK, IMG, IMG_SHA, NOEL, NOEL_SHA };
