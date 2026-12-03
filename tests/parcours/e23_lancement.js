/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════
   🚀 E23 — L'ÉCRAN DE LANCEMENT UNIQUE (lot A) — mandat du coordinateur du 03/12/2026 (conception : Claude N°3, intégration : Claude N°1).
   Blocs : E23-A0 (source : l'image, octet pour octet) · E23-A1 … A8 (le vrai écran, dans un vrai Chromium mobile).

   Ce que l'écran PROMET (et que ces témoins gardent) :
     · il est LÀ à la première peinture, et il part DÈS QUE L'ACCUEIL EST DESSINÉ — jamais au « load » de la page, jamais au bout d'une durée (A1, A2) ;
     · l'anneau avance AVEC le chargement des scripts, jamais en arrière, et finit à 100 % (A3) ;
     · il ne peut JAMAIS rester : script en échec → au « load » ; script qui ne finit jamais → au plus tard 8 s (A4) ;
     · il est SAUTÉ au redémarrage d'une mise à jour (A5, retour de Christophe et de Michel : « on repart sur le logo de départ ») ;
     · l'image n'est JAMAIS déformée, remplit l'écran d'un téléphone, s'affiche ENTIÈRE sur tablette / paysage, l'anneau est posé sur son emplacement (A6) ;
     · il s'affiche aussi HORS LIGNE (précache du service worker) et l'image servie est celle qui a été fournie (A7) ;
     · il ne déplace RIEN : le bouton central « + » reste où il est (A8, règle d'or #9 — MESURÉ, pas regardé).
   R30 (retrait écrit) : l'ancien écran iPhone à durée fixe (logo gris, `ios-boot`, 1,8 s + 0,5 s, iPhone installé seulement) est RETIRÉ —
   il recouvrait l'app 2,3 s quoi qu'il arrive. Le témoin A1 garde ce retrait : l'écran part quand l'Accueil est dessiné, jamais au bout d'un délai.

   CONDUIT : vrai Chromium mobile (430×932, 390×844, 375×667, tablette 820×1180, paysage 1280×720), la vraie app servie en local, des routes
   qui RETIENNENT ou FONT ÉCHOUER un script / l'image, l'horloge de la page (A4b), un vrai service worker puis le réseau coupé (A7). 0 appel réel.
   OBSERVE : les classes de <html> (`ft-boot`, `ft-pret`) et leur instant, la valeur de l'anneau à chaque pas, l'état de l'Accueil AU MOMENT de l'appel de fin
   (`#home-stats` rempli par `renderHome`), les rectangles réels, `elementFromPoint`, le contenu du tiroir de cache versionné, le SHA-256 de ce que le service worker sert.
   NE COUVRE PAS ⛔ : Safari iOS (aucun WebKit ici : le recadrage « cover » à l'iPhone, `100vw` dans la barre d'adresse mobile, la vraie encoche, le plein écran
   Android), la LIGNE d'`aspect-ratio` sous iOS 14 (limite connue : fond sombre sans image, jamais bloquant), le rendu RÉEL de l'image sur un écran de téléphone
   (c'est la recette sur le clone de test, sur iPhone), le temps de lancement d'un vrai téléphone. Banc : tools/banc_e23.js · contrôle négatif : tools/mut_e23.py
   ═════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const crypto = require('crypto');

const IMG = 'lancement-milo.webp';
const IMG_SHA = '056c41c80d831be82283275aaab9500d8c4d83cdf6fcbb5551a65e1a0a08ff75';   // la somme de contrôle FOURNIE avec l'image (kit E23, vérifiée par le coordinateur)
const IMG_OCTETS = 171974;
const RATIO = 768 / 1376;                          // le rapport de l'image : 0,5581
const ANNEAU = { x: 384 / 768, y: 1313.5 / 1376 };   // où l'anneau est posé SUR l'image (centre, en fraction de la largeur / de la hauteur de l'image)
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x).slice(0, 380);

/* Un profil fictif minimal : l'app s'ouvre sur l'Accueil, sans inscription ni pop-up. */
const STOCK = { ft4_bw: '80', ft4_age: '40', ft4_ht: '178', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_name: 'Test', ft4_email: 'e23@example.test', ft4_devtoken: 'f'.repeat(64),
  ft4_tester_eq_v1: '1', ft4_ok: '1', ft4_stmig1: '1', ft4_guide_shown: '1', ft4_wn_seen: '999' };

/* ══ L'INSTRUMENT (exécuté dans la page AVANT ses scripts) : il NOTE, il ne décide de rien ══ */
function instr() {
  var L = window.__e23 = { boot: null, pret: null, pe: null, load: null, appel: null, arc: [], premier: null };
  var T0 = performance.now();
  var now = function () { return Math.round((performance.now() - T0) * 10) / 10; };
  /* ⚠️ À CET INSTANT `document.documentElement` N'EXISTE PAS ENCORE (mesuré : NULL) — on observe `document`, qui existe, et on filtre sur <html> */
  /* les classes de <html> : `ft-boot` (l'écran est posé) puis `ft-pret` (il part) — et ce que vaut `pointer-events` AU MOMENT où il part */
  var obsClasse = new MutationObserver(function (ml) {
    var H = document.documentElement;
    if (!H || !ml.some(function (m) { return m.target === H; })) return;
    var c = ' ' + H.className + ' ';
    if (L.boot === null && c.indexOf(' ft-boot ') >= 0) L.boot = now();
    if (L.pret === null && c.indexOf(' ft-pret ') >= 0) {
      L.pret = now();
      var s = document.getElementById('ft-splash');
      L.pe = s ? getComputedStyle(s).pointerEvents : 'absent';
      obsClasse.disconnect();
    }
  });
  obsClasse.observe(document, { attributes: true, subtree: true, attributeFilter: ['class'] });
  /* chaque pas de l'anneau */
  new MutationObserver(function (ml) {
    ml.forEach(function (m) { if (m.target && m.target.id === 'ft-arc') L.arc.push([now(), m.target.style.strokeDashoffset]); });
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
  window.addEventListener('load', function () { L.load = now(); });
  /* l'appel de fin : QUEL ÉTAT a l'Accueil à cet instant ? (`#home-stats` est VIDE dans le HTML, c'est `renderHome()` qui le remplit — la classe `active` de l'Accueil, elle, est déjà là au chargement) */
  var vraie;
  Object.defineProperty(window, '_ftSplashPret', { configurable: true, enumerable: true,
    get: function () { return vraie; },
    set: function (f) {
      vraie = function () {
        if (L.appel === null) {
          var hs = document.getElementById('home-stats'), hh = document.getElementById('home-hero');
          L.appel = { t: now(), stats: hs ? hs.innerHTML.length : -1, hero: hh ? hh.innerHTML.length : -1, pile: String(new Error().stack || '').split('\n').slice(2, 4).join(' | ') };
        }
        return f.apply(this, arguments);
      };
    } });
  /* ce que la PREMIÈRE peinture montre */
  try { new PerformanceObserver(function () {
    if (L.premier !== null) return;
    var s = document.getElementById('ft-splash'), H = document.documentElement;
    L.premier = { existe: !!s, display: s ? getComputedStyle(s).display : null, boot: H.classList.contains('ft-boot'), pret: H.classList.contains('ft-pret') };
  }).observe({ type: 'paint', buffered: true }); } catch (e) { L.premier = { erreur: String(e) }; }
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

/* ══════════════════════════════════════ ÉCRAN (vrai Chromium mobile) ══════════════════════════════════════ */
async function ecran(t, b, PORT) {
  const SEUL = (process.env.E23_SEUL || '').split(',').filter(Boolean);
  const garde = async (nom, f) => { if (SEUL.length && SEUL.indexOf(nom) < 0) return; try { await f(); } catch (e) { t('E23-' + nom + ' ⛔ le scénario s\'est exécuté jusqu\'au bout', false, String(e && e.stack || e).slice(0, 500)); } };
  const URL_ = 'http://localhost:' + PORT + '/index.html';
  /* le contexte : vrai Chromium mobile, le réseau EXTÉRIEUR coupé, l'instrument posé AVANT les scripts de la page */
  const charger = async (opts) => {
    opts = opts || {};
    const W = opts.w || 430, H = opts.h || 932;
    const cx = await b.newContext({ serviceWorkers: opts.sw ? 'allow' : 'block', viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600, timezoneId: 'Europe/Paris' });
    await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
    const init = Object.assign({}, STOCK, opts.stock || {});
    await cx.addInitScript('(()=>{try{ if(sessionStorage.getItem("_e23"))return; sessionStorage.setItem("_e23","1"); localStorage.clear(); const D=' + JSON.stringify(init) + '; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();');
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
  const num = (v) => parseFloat(v);
  const fermer = async (X) => { try { await X.cx.close(); } catch (e) {} };

  /* ── A1 · A2 : l'écran est LÀ à la première peinture, et il part QUAND L'ACCUEIL EST DESSINÉ (pas au « load », pas au bout d'un délai) ── */
  await garde('A1', async () => {
    /* (a) le code de l'app est RETENU : tout ce qui se voit alors, c'est l'écran de lancement */
    const X = await charger({}); const porte = await retenir(X, '**/app.js');
    try {
      await aller(X, 'commit'); await dormir(900);
      const m = await X.pg.evaluate(() => { const s = document.getElementById('ft-splash'), cs = s && getComputedStyle(s), r = s && s.getBoundingClientRect();
        /* « AU-DESSUS DE TOUT » : on regarde ce qui est réellement touché en haut, au centre, en bas ET sur le bouton central « + » (la barre du bas est empilée au-dessus du reste de l'app) */
        const pts = [[innerWidth / 2, innerHeight / 2], [innerWidth / 2, 24], [innerWidth / 2, innerHeight - 24]], fab = document.getElementById('nb-log');
        if (fab) { const f = fab.getBoundingClientRect(); pts.push([f.x + f.width / 2, f.y + f.height / 2]); }
        const dessus = !!s && pts.length === 4 && pts.every((p) => { const h = document.elementFromPoint(p[0], p[1]); return !!(h && s.contains(h)); });
        return { existe: !!s, boot: document.documentElement.classList.contains('ft-boot'), pret: document.documentElement.classList.contains('ft-pret'), display: cs && cs.display, opacite: cs && cs.opacity,
          couvre: !!r && r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5, dessus: dessus, fonction: typeof window._ftSplashPret, image: !!(s && s.querySelector('img[src$="lancement-milo.webp"]')) }; });
      const L = await lire(X);
      t('E23-A1a ⭐ l\'écran de lancement est POSÉ, plein écran, AU-DESSUS de tout, pendant que le code de l\'app charge (rien d\'autre n\'est visible) ; l\'image est dans la page',
        m.existe && m.boot && !m.pret && m.display === 'block' && m.opacite === '1' && m.couvre && m.dessus && m.fonction === 'function' && m.image, js(m));
      t('E23-A1b ⭐ il est là dès la PREMIÈRE PEINTURE (l\'Accueil n\'a pas le temps d\'apparaître avant lui)',
        !!L && !!L.premier && L.premier.existe === true && L.premier.display === 'block' && L.premier.boot === true && L.premier.pret === false, js(L && L.premier));
    } finally { porte.ouvrir(); await fermer(X); }
    /* (b) l'IMAGE ne finit jamais de charger : la page ne se déclare jamais « chargée » — l'écran part quand même, dès que l'Accueil est dessiné (jamais au « load ») */
    const Y = await charger({}); const arret = await retenir(Y, '**/' + IMG);
    try {
      await aller(Y, 'commit');
      const parti = await attendre(Y, () => window.__e23 && window.__e23.pret !== null, 6000);
      const L = await lire(Y);
      const sorti = !!L && L.load === null;
      t('E23-A1c ⛔⛔ l\'écran part DÈS QUE L\'ACCUEIL EST DESSINÉ — alors que la page n\'a jamais fini de charger (image retenue) : il ne dépend ni du « load » ni de la minuterie de 8 s',
        parti && sorti && !!L.appel && L.pret < 6000, 'parti=' + parti + ' load=' + (L && L.load) + ' pret=' + (L && L.pret) + ' appel=' + js(L && L.appel));
      t('E23-A1d ⛔⛔ au moment où l\'écran part, l\'Accueil est RÉELLEMENT dessiné (`renderHome` a rempli « CE MOIS » et la carte de récupération) — pas appelé avant `goScreen`',
        !!L && !!L.appel && L.appel.stats > 0 && L.appel.hero > 0, js(L && L.appel));
      /* A2 — aucune durée minimale : de l'appel de fin à `pointer-events:none`, quelques millisecondes */
      t('E23-A2 ⭐ AUCUNE durée minimale : < 50 ms entre l\'appel de fin et `pointer-events:none` (l\'écran ne retient plus aucun appui)',
        !!L && !!L.appel && L.pret !== null && (L.pret - L.appel.t) < 50 && L.pe === 'none', 'appel=' + (L && L.appel && L.appel.t) + ' ms · ft-pret=' + (L && L.pret) + ' ms · pointer-events=' + (L && L.pe));
      /* et l'élément est RETIRÉ de la page peu après (plus de couche invisible qui traîne) */
      const retire = await attendre(Y, () => !document.getElementById('ft-splash'), 2500);
      t('E23-A1e l\'élément est RETIRÉ de la page après sa sortie (aucune couche invisible ne reste au-dessus de l\'app)', retire, 'retiré=' + retire);
    } finally { arret.ouvrir(); await fermer(Y); }
  });

  /* ── A3 : l'anneau AVANCE avec le chargement, ne recule jamais, finit à 100 % ── */
  await garde('A3', async () => {
    const X = await charger({}); let k = 0;
    await X.cx.route('**/*.js', async (rt) => { const d = (++k) * 130; await dormir(d); try { await rt.continue(); } catch (e) {} });   // les scripts arrivent l'un après l'autre : 130 ms, 260 ms, …
    try {
      await aller(X, 'commit');
      const parti = await attendre(X, () => window.__e23 && window.__e23.pret !== null, 15000);
      const L = await lire(X);
      const v = ((L && L.arc) || []).map((a) => ({ t: a[0], off: num(a[1]) })).filter((a) => !isNaN(a.off));
      const distincts = Array.from(new Set(v.map((a) => a.off)));
      const decroit = v.every((a, i) => i === 0 || a.off <= v[i - 1].off + 1e-6);
      const fin = v.length ? v[v.length - 1].off : NaN;
      const avantFin = v.filter((a) => a.off > 0);
      const etale = avantFin.length >= 2 ? avantFin[avantFin.length - 1].t - avantFin[0].t : 0;
      t('E23-A3 ⭐ l\'anneau AVANCE avec le chargement des scripts (au moins 6 pas distincts), ne RECULE jamais, finit à 100 % (décalage 0), et les pas sont ÉTALÉS dans le temps (pas un saut unique à la fin)',
        parti && distincts.length >= 7 && decroit && fin === 0 && etale >= 400, 'pas=' + v.length + ' distincts=' + distincts.length + ' décroît=' + decroit + ' fin=' + fin + ' étalement=' + Math.round(etale) + ' ms · valeurs=' + js(v.map((a) => Math.round(a.off * 100) / 100)));
    } finally { await fermer(X); }
  });

  /* ── A4 : l'écran ne peut JAMAIS rester ── */
  await garde('A4', async () => {
    /* (a) le code de l'app ÉCHOUE : il part au « load » de la page */
    const X = await charger({});
    await X.cx.route('**/app.js', (rt) => rt.abort('failed'));
    try {
      await aller(X, 'commit');
      const parti = await attendre(X, () => window.__e23 && window.__e23.pret !== null, 4500);
      const L = await lire(X);
      const retire = parti ? await attendre(X, () => !document.getElementById('ft-splash'), 1800) : false;
      t('E23-A4a ⛔⛔ le code de l\'app ÉCHOUE (script en erreur) : l\'écran part quand même, AU « load » de la page (bien avant la minuterie de 8 s), puis il est retiré',
        parti && !!L && L.load !== null && L.pret >= L.load - 1 && L.pret < 4500 && retire, 'load=' + (L && L.load) + ' pret=' + (L && L.pret) + ' retiré=' + retire);
    } finally { await fermer(X); }
    /* (b) le code de l'app NE FINIT JAMAIS : la page ne se déclare jamais chargée — la minuterie de 8 s a le dernier mot (horloge de la page avancée, pas d'attente réelle) */
    const Y = await charger({}); const arret = await retenir(Y, '**/app.js');
    try {
      await Y.pg.clock.install();
      await aller(Y, 'commit'); await dormir(600);
      const avant = await Y.pg.evaluate(() => ({ pret: document.documentElement.classList.contains('ft-pret'), la: !!document.getElementById('ft-splash'), etat: document.readyState }));
      await Y.pg.clock.fastForward(8200); await dormir(150);
      await Y.pg.clock.fastForward(700); await dormir(150);
      const apres = await Y.pg.evaluate(() => ({ pret: document.documentElement.classList.contains('ft-pret'), la: !!document.getElementById('ft-splash'), etat: document.readyState }));
      t('E23-A4b ⛔⛔ le code de l\'app ne finit JAMAIS de charger (la page ne se déclare jamais chargée) : la minuterie de 8 s fait partir l\'écran, qui est retiré ensuite — il n\'est JAMAIS un piège',
        avant.pret === false && avant.la === true && apres.pret === true && apres.la === false && apres.etat !== 'complete', 'avant=' + js(avant) + ' après=' + js(apres));
    } finally { arret.ouvrir(); await fermer(Y); }
  });

  /* ── A5 : au redémarrage d'une MISE À JOUR, aucun écran de lancement (le drapeau est lu AVANT de poser l'écran) ── */
  await garde('A5', async () => {
    const X = await charger({ stock: { ft4_just_updated: '1' } });
    try {
      await aller(X, 'load'); await dormir(300);
      const L = await lire(X);
      const m = await X.pg.evaluate(() => { const s = document.getElementById('ft-splash'); return { boot: document.documentElement.classList.contains('ft-boot'), display: s ? getComputedStyle(s).display : 'absent', fonction: typeof window._ftSplashPret }; });
      t('E23-A5 ⭐⛔ au redémarrage d\'une MISE À JOUR (`ft4_just_updated`), l\'écran de lancement n\'est NI posé NI visible : on ne repart pas sur un second logo (retour Christophe + Michel)',
        !!L && L.boot === null && m.boot === false && m.display === 'none' && m.fonction === 'undefined' && !!(L.premier && L.premier.boot === false), js(m) + ' · boot=' + (L && L.boot) + ' · 1ʳᵉ peinture=' + js(L && L.premier));
    } finally { await fermer(X); }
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

  /* ── A7 : HORS LIGNE — l'image vient du cache du service worker, et c'est l'image FOURNIE ── */
  await garde('A7', async () => {
    const X = await charger({ sw: true });
    try {
      await aller(X, 'load');
      const sw = await X.pg.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => !!(r && r.active)), new Promise((r) => setTimeout(() => r('délai'), 25000))]));
      const cache = await X.pg.evaluate(async () => { const ks = await caches.keys(), k = ks.find((x) => /^ft-v\d+$/.test(x)); if (!k) return { cle: null, cles: ks }; const c = await caches.open(k), reps = await c.keys();
        return { cle: k, nb: reps.length, image: reps.some((r) => /\/lancement-milo\.webp$/.test(r.url)) }; });
      t('E23-A7a ⭐ le service worker est installé et SON TIROIR VERSIONNÉ contient l\'image de l\'écran de lancement (précache : elle est là avant la toute première coupure de réseau)',
        sw === true && !!cache.cle && cache.image === true, 'sw=' + sw + ' · ' + js(cache));
      await X.cx.setOffline(true);
      await X.pg.reload({ waitUntil: 'load' });
      const r = await X.pg.evaluate(async () => { try { const rep = await fetch('lancement-milo.webp'); const buf = await rep.arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', buf);
          return { ok: rep.ok, n: buf.byteLength, sha: Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join('') }; } catch (e) { return { erreur: String(e) }; } });
      t('E23-A7b ⛔⛔ HORS LIGNE (réseau coupé, page rechargée) : l\'image servie par le service worker est celle qui a été fournie, octet pour octet',
        !!r && r.ok === true && r.sha === IMG_SHA && r.n === IMG_OCTETS, js(r));
    } finally { await fermer(X); }
  });

  /* ── A8 : le BOUTON CENTRAL « + » ne bouge pas (règle d'or #9 — MESURÉ). Avant / pendant / après l'écran de lancement, et sans lui. ── */
  await garde('A8', async () => {
    const FORMATS = [[390, 844], [375, 667], [430, 932]];
    const fab = (X) => X.pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(','); });
    for (const [W, H] of FORMATS) {
      const A = await charger({ w: W, h: H }); const porte = await retenir(A, '**/app.js');
      let pendant, apres, sans;
      try { await aller(A, 'commit'); await dormir(700); pendant = await fab(A); } catch (e) { pendant = 'ERREUR ' + e.message; }
      porte.ouvrir();
      try { await attendre(A, () => !document.getElementById('ft-splash') && document.documentElement.classList.contains('ft-pret'), 6000); await dormir(300); apres = await fab(A); } catch (e) { apres = 'ERREUR ' + e.message; }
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
