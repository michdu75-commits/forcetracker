/* ═════════════════════════════════════════════════════════════════════════════════════════════════════════
   🍎 E23 — LE PLEIN ÉCRAN (lot B) — mandat du coordinateur du 03/12/2026 (conception : Claude N°3, intégration : Claude N°1).
   Blocs : E23-B0 (la méta iPhone, épinglée) · E23-B1 (rien sous l'heure, état par état) · E23-B2 (le « + » ne bouge pas) · E23-B3 (la bande du mode clair)
           · E23-B4 (la ligne de séance reste sous l'en-tête) · E23-B5 (le plein écran Android se reconnaît « installée ») · E23-B6 (le manifeste) · E23-B7 (la ligne d'aide Android).

   Ce que le lot B-iPhone PROMET (et que ces témoins gardent) :
     · l'app repasse en barre d'état TRANSLUCIDE : la page passe SOUS l'heure et la batterie. Rien de CLIQUABLE ni de LISIBLE ne doit alors se trouver dans la bande du haut
       (0 → 59 px, la zone sûre d'un iPhone récent) : ni sur les 6 onglets, ni en séance, ni dans le menu, le tiroir, l'inscription, les bandeaux, la barre d'installation (B1) ;
     · le bouton central « + » ne bouge PAS d'un pixel, que la zone du haut vaille 0 ou 59 (règle d'or #9 — MESURÉ) (B2) ;
     · en mode JOUR (fond clair), l'heure blanche reste lisible : une bande sombre, de la hauteur de la zone sûre, est peinte derrière elle — présente à 59 px, absente à 0, absente en mode nuit (B3).
   LA MÉTHODE DE B1, et pourquoi elle n'est pas un test qui « passe tout seul » : le même détecteur est joué DEUX fois sur CHAQUE état — à 59 px (il doit ne rien trouver) puis à 0 px, l'ancien régime
   (il doit trouver quelque chose : l'état est bien affiché ET le détecteur n'est pas aveugle). Un état qui ne montre rien à 0 px ne prouverait rien à 59 : il est refusé, pas accepté.
   Le détecteur voit trois choses : du TEXTE, du CLIQUABLE, et de petites FORMES peintes (le point d'un indicateur, une pastille, une icône — rien de lisible, mais bien visible sous l'heure).

   CONDUIT : vrai Chromium mobile (390×844, 375×667, 430×932), la vraie app servie en local, la zone sûre ÉMULÉE par le protocole de développement (`Emulation.setSafeAreaInsetsOverride`, déjà utilisé
   par seance_ce_m.js) à 59 px en haut / 34 px en bas, puis remise à 0 sur le même état. 0 appel réel.
   OBSERVE : `env(safe-area-inset-top)` réellement obtenu, la position de chaque texte / contrôle / forme dans la bande, ce qui est RÉELLEMENT touché à cet endroit (`elementFromPoint`), les rectangles du
   bouton central, le style calculé du pseudo-élément de la bande ET ses pixels peints (capture d'écran décodée).
   NE COUVRE PAS ⛔ : Safari iOS (aucun WebKit ici) — donc ni la vraie barre d'état, ni la vraie encoche, ni la couleur réelle de l'heure ; le fait qu'iOS GARDE le style d'origine d'une app déjà installée
   (« WebKit bug 260508 » : il faut la réinstaller — recette sur iPhone, jamais ici) ; les fenêtres (`.overlay`) autres que celles listées ; la ligne `theme-color`. Si l'émulation de zone sûre n'existe pas dans le
   Chromium du banc, le témoin le DIT (« sans objet ») et n'est jamais compté comme réussi : son identité manque alors à la passe complète, ce qui se voit.
   Ce que la LIGNE DE SÉANCE PROMET (B4 — l'UNIQUE ligne de log.js, accordée par Claude N°2 — D-193) : le seuil sous lequel `_garderLigneVisible` ramène la ligne qu'on tape suit le VRAI bas de l'en-tête de séance
   (+ la marge d'avant, 17 px) au lieu d'un 96 en dur ; à 0 px il vaut EXACTEMENT 96 (le comportement d'avant) ; en-tête masqué / de hauteur 0 / absent / hors séance → 96. CONDUIT : vrai Chromium mobile (390×844, 375×667), la zone
   sûre à 0 puis 59 px, une séance de 4 exercices × 12 séries ; OBSERVE : le bas et la hauteur réels de l'en-tête, la position de la ligne après `_garderLigneVisible`. NE COUVRE PAS ⛔ : le vrai clavier iPhone (il ne rétrécit pas
   `innerHeight` : recette iPhone) ni le déclenchement par le focus (la fonction est appelée directement, comme le fait `_clavierSerie`).

   Ce que le lot B-ANDROID PROMET (et que B5/B6 gardent) :
     · le manifeste demande le PLEIN ÉCRAN en premier (`display_override: ["fullscreen"]`) et GARDE `display: "standalone"` comme repli — c'est ce que lit tout navigateur qui ne connaît pas `display_override` (B6) ;
     · l'app lancée depuis l'écran d'accueil — en `standalone` comme en `fullscreen` — se reconnaît « INSTALLÉE » : `_isStandalone()` (app.js) et la détection précoce (index.html) disent la même chose (R2 : une seule
       définition d'« installée »). Sinon l'app déjà installée proposerait… de s'installer : l'étape « Installe Force Tracker » de l'inscription, l'invitation du navigateur, le bandeau Firefox (B5) ;
     · (arbitrage du coordinateur, 03/12/2026) l'aide « ? » de l'Accueil dit, EN PREMIER, « En plein écran, glisse depuis le haut pour voir l'heure. » — SEULEMENT en plein écran sur Android (ni iPhone, ni navigateur,
       ni ordinateur, ni les autres écrans), en AJOUT des entrées d'avant (B7).
   CONDUIT (B5/B6) : vrai Chromium mobile ; `display-mode` n'étant pas émulable, `matchMedia` est remplacé AVANT les scripts de la page par un double (liste de conditions, mode EXACT) ; le User-Agent de Firefox Android pour la
   détection précoce. OBSERVE : la réponse de `_isStandalone()`, le nombre d'invitations d'installation déclenchées (`showInstallPrompt`), l'étape d'installation de l'inscription (`_initOb0`), la présence du bandeau
   « Ouvre dans Chrome », le manifeste SERVI.
   NE COUVRE PAS ⛔ : Chrome Android réel — ni ce que `matchMedia('(display-mode: …)')` y répond en plein écran, ni la mise à jour de l'app installée (WebAPK), ni l'affichage sans barres, ni le geste « glisser depuis le
   haut pour voir l'heure » (recette Android) ; Firefox ne connaît pas `display_override` (il garde `standalone` : la détection précoce n'a, aujourd'hui, d'effet réel que pour lui et pour les navigateurs intégrés d'iOS —
   la ligne est alignée par cohérence, le témoin la fige).
   Banc : tools/banc_e23.js · contrôle négatif : tools/mut_e23.py
   ═════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const A = require('./e23_lancement.js');

const STOCK = A.STOCK;
const LIM = 59;                                          // la zone sûre du haut d'un iPhone récent (mesurée sur la capture réelle de Michel, 06/09/2026 : bandeau 0 → 59 px)
const BAS = 34;                                          // et celle du bas (barre d'accueil)
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => String(JSON.stringify(x)).slice(0, 420);      // `String(...)` : `JSON.stringify(undefined)` rend `undefined` — un champ ABSENT doit s'afficher « undefined », pas faire planter le témoin

/* ══ LE DÉTECTEUR (exécuté DANS la page) : tout ce qui est CLIQUABLE, LISIBLE ou petit-et-peint ET touche la bande [0, LIM[ — et qui est réellement VISIBLE à cet endroit ══ */
function bande(LIM) {
  const vw = innerWidth, vh = innerHeight, out = [];
  const vis = (el) => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch (e) { return true; } };
  const inter = (r) => r.width > 0 && r.height > 0 && r.bottom > 0.5 && r.top < LIM - 0.5 && r.right > 0.5 && r.left < vw - 0.5;
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  /* « réellement visible » : l'élément (ou un de ses descendants / ancêtres) est ce qui est touché au milieu de sa part dans la bande — pas un voile, pas une fenêtre par-dessus.
     ⚠️ Un élément qui ne reçoit PAS les appuis (`pointer-events:none` : le message temporaire, un voile qui s'efface) n'est jamais rendu par `elementFromPoint` : il serait INVISIBLE au détecteur alors qu'il est peint
     (mutation B17 : le message à 20 px du haut restait vert). On lui rend donc les appuis le temps de la mesure, puis on remet son style d'origine. */
  const touche = (el, r) => { const y = (Math.max(r.top, 0) + Math.min(r.bottom, LIM)) / 2, x = Math.min(Math.max((r.left + r.right) / 2, 1), vw - 1), pe = el.style.pointerEvents; el.style.pointerEvents = 'auto';
    const h = document.elementFromPoint(x, y); el.style.pointerEvents = pe; return !!h && (el === h || el.contains(h) || h.contains(el)); };
  /* 1 · CLIQUABLE (un voile plein écran n'est pas un contrôle : il couvre tout par construction) */
  document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[onclick],label,[tabindex]').forEach((el) => {
    if (!vis(el)) return; const r = el.getBoundingClientRect(); if (!inter(r) || r.height >= vh * 0.9 || !touche(el, r)) return;
    out.push(['clic', desc(el), Math.round(r.top), Math.round(r.bottom)]);
  });
  /* 2 · LISIBLE */
  const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) {
    if (!/\S/.test(n.nodeValue)) continue; const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(p.tagName) || !vis(p)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) { if (!inter(r) || !touche(p, r)) continue; out.push(['texte', desc(p) + ' « ' + n.nodeValue.trim().slice(0, 24) + ' »', Math.round(r.top), Math.round(r.bottom)]); break; }
  }
  /* 3 · de petites FORMES peintes (≤ 48 px) : un point, une pastille, une icône, une image */
  document.body.querySelectorAll('*').forEach((el) => {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD|META|LINK|TITLE)$/.test(el.tagName)) return;
    const r = el.getBoundingClientRect(); if (!inter(r) || r.width > 48 || r.height > 48 || !vis(el)) return;
    const cs = getComputedStyle(el), m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor), a = m ? (m[1].split(',').length > 3 ? parseFloat(m[1].split(',')[3]) : 1) : 0;
    if (!(a > 0.04 || (cs.backgroundImage && cs.backgroundImage !== 'none') || /^(IMG|SVG|CANVAS|VIDEO)$/i.test(el.tagName)) || !touche(el, r)) return;
    out.push(['forme', desc(el), Math.round(r.top), Math.round(r.bottom)]);
  });
  return out;
}

/* ══════════════════════════════════════ SOURCE ══════════════════════════════════════ */
function pur(t, ROOT, fs, path) {
  console.log('\n═══ E23-B0 (source). La méta iPhone : barre d\'état translucide ═══');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const metas = html.match(/<meta\s+name="apple-mobile-web-app-status-bar-style"[^>]*>/g) || [];
  t('E23-B0 ⛔⛔ la méta `apple-mobile-web-app-status-bar-style` vaut `black-translucent` (une seule) : la page passe SOUS l\'heure et la batterie — l\'affichage immersif de l\'iPhone (R30 : un retour à `black` ne passerait par AUCUN autre témoin)',
    metas.length === 1 && /content="black-translucent"/.test(metas[0]), 'trouvé : ' + js(metas));

  console.log('\n═══ E23-B6 (source). Le manifeste : plein écran Android, repli `standalone` ═══');
  let man = null; try { man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')); } catch (e) {}
  t('E23-B6 ⭐⛔ manifeste : `display_override` demande le PLEIN ÉCRAN en premier (Android) ET `display` reste `standalone` — le repli de tout navigateur qui ne connaît pas `display_override` (Firefox) : l\'app ne devient jamais « une page dans un navigateur »',
    !!man && Array.isArray(man.display_override) && man.display_override[0] === 'fullscreen' && man.display === 'standalone', 'display=' + js(man && man.display) + ' · display_override=' + js(man && man.display_override));
}

/* ══════════════════════════════════════ ÉCRAN (vrai Chromium mobile) ══════════════════════════════════════ */
async function ecran(t, b, PORT) {
  const SEUL = (process.env.E23_SEUL || '').split(',').filter(Boolean);
  const garde = async (nom, f) => { if (SEUL.length && SEUL.indexOf(nom) < 0) return; try { await f(); } catch (e) { t('E23-' + nom + ' ⛔ le scénario s\'est exécuté jusqu\'au bout', false, String(e && e.stack || e).slice(0, 500)); } };
  const URL_ = 'http://localhost:' + PORT + '/index.html';
  /* l'app, dans un vrai Chromium mobile, avec la zone sûre ÉMULABLE : `X.cd` est le protocole de développement */
  const ouvrir = async (opts) => {
    opts = opts || {};
    const W = opts.w || 390, H = opts.h || 844;
    const cx = await b.newContext(Object.assign({ serviceWorkers: 'block', viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: 'Europe/Paris' }, opts.ua ? { userAgent: opts.ua } : {}));
    await cx.route((u) => !/^http:\/\/localhost:/.test(String(u)), (rt) => rt.abort());
    if (opts.avant) await cx.addInitScript(opts.avant);                  // un script joué AVANT ceux de la page (B5 : le double de `matchMedia`)
    const init = Object.assign({}, STOCK, opts.stock || {});
    await cx.addInitScript('(()=>{try{ if(sessionStorage.getItem("_e23b"))return; sessionStorage.setItem("_e23b","1"); localStorage.clear(); const D=' + JSON.stringify(init) + '; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();');
    const pg = await cx.newPage(); const errs = []; pg.on('pageerror', (x) => errs.push(String(x.message).slice(0, 160)));
    const cd = await cx.newCDPSession(pg);
    const X = { cx, pg, cd, errs, W, H };
    X.inset = async (haut) => {                                         // règle la zone sûre du HAUT (le bas reste à 34) et rend ce que `env()` vaut RÉELLEMENT
      const ok = await cd.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: haut, bottom: BAS, left: 0, right: 0 } }).then(() => true, () => false);
      if (!ok) return -1;
      await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      return pg.evaluate(() => { const p = document.createElement('div'); p.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);width:1px;'; document.body.appendChild(p); const h = p.getBoundingClientRect().height; p.remove(); return h; });
    };
    await pg.goto(URL_, { waitUntil: 'load' }); await dormir(1500);
    await pg.evaluate(() => {                                            // le piège du lundi et du mois : les bilans automatiques recouvriraient l'écran (même précaution que seance_ce_m.js)
      document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); const ob = document.getElementById('onboarding'); if (ob) ob.style.display = 'none';
      const tt = today(), pm = new Date(Date.UTC(+tt.slice(0, 4), +tt.slice(5, 7) - 2, 15)); S.lastWeekSummary = tt; S.lastMonthSummary = pm.getUTCFullYear() + '-' + String(pm.getUTCMonth() + 1).padStart(2, '0'); persist(); });
    return X;
  };
  const fermer = async (X) => { try { await X.cx.close(); } catch (e) {} };
  const sansObjet = (nom, env) => console.log('   (E23-' + nom + ' sans objet : ' + (env < 0 ? 'cette version de Chromium n\'émule pas les zones sûres' : 'l\'émulation de zone sûre n\'a aucun effet mesurable ici — env() = ' + env) + ' — NON compté comme réussi ; recette sur iPhone)');
  const fab = (X) => X.pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(','); });
  const aller = async (X, id) => { await X.pg.evaluate((i) => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); goScreen(i, document.getElementById('nb-' + i)); }, id); await dormir(450); };

  /* ── B1 · RIEN de cliquable ni de lisible sous l'heure — chaque état, à 59 px (rien) ET à 0 px (quelque chose : le contrôle) ── */
  await garde('B1', async () => {
    const X = await ouvrir({});
    try {
      const e59 = await X.inset(LIM);
      if (e59 < 40) { sansObjet('B1', e59); return; }
      /* LES ÉTATS : de quoi l'ouvrir · comment SAVOIR qu'il est vraiment affiché (jamais supposé) · de quoi le refermer */
      const onglet = (id) => ({ nom: 'onglet ' + id, ouvre: (i) => { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); goScreen(i, document.getElementById('nb-' + i)); }, arg: id,
        pret: (i) => !!document.getElementById('s-' + i) && document.getElementById('s-' + i).classList.contains('active') && window._curScreen === i && document.getElementById('s-' + i).getBoundingClientRect().height > 0, ferme: null });
      const bandeaux = (nom, ouvre, pret, ferme, ecr) => ({ nom, ecr, ouvre, pret, ferme });
      const GROUPES = [
        ['les 6 onglets', ['home', 'progress', 'log', 'nutrition', 'coach', 'setup'].map(onglet)],
        ['la séance ouverte', [{ nom: 'séance ouverte', ouvre: () => { S.wkt = { date: today(), exs: [{ name: 'Mouvement Inventé Bêta', sets: [{ kg: 50, reps: 8, type: 'N', done: false }] }], startTs: Date.now() - 600000, startHour: 10 }; persist(); goScreen('log', document.getElementById('nb-log')); renderLog(); },
          pret: () => document.getElementById('root').classList.contains('seance-on') && getComputedStyle(document.querySelector('.topbar')).display !== 'none' && document.querySelector('.topbar').getBoundingClientRect().height > 0,
          ferme: () => { S.wkt = null; persist(); } }]],
        ['le menu et le tiroir', [
          { nom: 'menu (#menu-drawer)', ecr: 'home', ouvre: () => openMenuDrawer(), pret: () => { const d = document.getElementById('menu-drawer'); return d.classList.contains('open') && d.getBoundingClientRect().left < innerWidth - 50; }, ferme: () => closeMenuDrawer() },
          { nom: 'tiroir (#drawer)', ecr: 'home', ouvre: () => openDrawer(), pret: () => { const d = document.getElementById('drawer'); return d.classList.contains('open') && d.getBoundingClientRect().left < innerWidth - 50; }, ferme: () => closeDrawer() }]],
        ['les bandeaux', [
          bandeaux('bandeau de mise à jour (Accueil)', () => { window._swReloadPending = true; window._majVersion = 'ft-v9999'; window._majFerme = null; _majRefresh(); }, () => getComputedStyle(document.getElementById('maj-banner')).display !== 'none' && document.getElementById('maj-banner').getBoundingClientRect().height > 0, () => { window._swReloadPending = false; window._majVersion = null; _majRefresh(); }, 'home'),
          bandeaux('bandeau de mise à jour (Progrès)', () => { window._swReloadPending = true; window._majVersion = 'ft-v9999'; window._majFerme = null; _majRefresh(); }, () => getComputedStyle(document.getElementById('maj-banner')).display !== 'none' && document.getElementById('maj-banner').getBoundingClientRect().height > 0, () => { window._swReloadPending = false; window._majVersion = null; _majRefresh(); }, 'progress'),
          bandeaux('bandeau du mode démo (Accueil)', () => document.getElementById('root').classList.add('demo-on'), () => getComputedStyle(document.getElementById('demo-banner')).display !== 'none' && document.getElementById('demo-banner').getBoundingClientRect().height > 0, () => document.getElementById('root').classList.remove('demo-on'), 'home'),
          bandeaux('bandeau du mode démo (Nutrition)', () => document.getElementById('root').classList.add('demo-on'), () => getComputedStyle(document.getElementById('demo-banner')).display !== 'none' && document.getElementById('demo-banner').getBoundingClientRect().height > 0, () => document.getElementById('root').classList.remove('demo-on'), 'nutrition'),
          bandeaux('barre « Installation de l\'appli »', () => _showInstallProgress(30, 100), () => { const e = document.getElementById('install-progress'); return !!e && e.classList.contains('show') && e.getBoundingClientRect().bottom > 5; }, () => { const e = document.getElementById('install-progress'); if (e) e.remove(); }, 'home'),
          /* ⚠️ le message temporaire est posé à 100 px du haut : HORS de la bande, à 0 px comme à 59 px — son « contrôle à 0 px » ne peut pas se vérifier (`horsBande`). Ce qui prouve que le détecteur le VERRAIT s'il remontait sous l'heure :
             la sonde sans prise plus bas (un texte `pointer-events:none`, comme lui) et la mutation B17 (le message à 20 px du haut) du contrôle négatif. */
          Object.assign(bandeaux('notification (toast)', () => toast('Bonjour — essai de la zone sûre', 'info'), () => { const e = document.getElementById('toast'); return !!e && e.classList.contains('show') && e.getBoundingClientRect().height > 0; }, () => { const e = document.getElementById('toast'); if (e) e.classList.remove('show'); }, 'home'), { horsBande: true })]],
        ['l\'inscription', [1, 3, 4, 2, 6, 7, 5].map((st) => ({ nom: 'inscription, étape ' + st, ecr: 'home',
          ouvre: (s) => { document.documentElement.classList.remove('ob-done'); const ob = document.getElementById('onboarding'); ob.style.display = ''; obGoTo(s); }, arg: st,
          pret: (s) => { const ob = document.getElementById('onboarding'), e = document.getElementById('ob-' + s); return getComputedStyle(ob).display !== 'none' && !!e && e.classList.contains('ob-active'); },
          ferme: () => { document.getElementById('onboarding').style.display = 'none'; document.documentElement.classList.add('ob-done'); } }))],
      ];
      for (const [titre, etats] of GROUPES) {
        const lignes = [];
        for (const e of etats) {
          if (e.ecr) await aller(X, e.ecr);
          await X.inset(LIM);
          await X.pg.evaluate(e.ouvre, e.arg); await dormir(e.nom.indexOf('toast') >= 0 ? 350 : 520);
          const pret = await X.pg.evaluate(e.pret, e.arg).catch(() => false);
          await X.inset(LIM); const a59 = await X.pg.evaluate(bande, LIM);
          await X.inset(0); const a0 = await X.pg.evaluate(bande, LIM);          // LE CONTRÔLE : l'ancien régime — l'état est affiché, le détecteur voit
          await X.inset(LIM);
          if (e.ferme) await X.pg.evaluate(e.ferme, e.arg).catch(() => {});
          await dormir(120);
          lignes.push({ nom: e.nom, pret, n59: a59.length, n0: a0.length, horsBande: !!e.horsBande, vus: a59.slice(0, 4) });
        }
        const mauvais = lignes.filter((l) => !l.pret || l.n59 !== 0 || (!l.horsBande && l.n0 < 1));
        t('E23-B1 ⭐⛔ ' + titre + ' : à 59 px d\'encoche RIEN de cliquable, de lisible ni de peint dans la bande du haut (0 → 59 px) — et, CONTRÔLE, à 0 px chaque état en montre au moins un (l\'état est bien affiché, le détecteur voit)',
          lignes.length === etats.length && mauvais.length === 0, lignes.map((l) => l.nom + ' : affiché=' + l.pret + ' · à 59 px=' + l.n59 + ' · à 0 px=' + l.n0 + (l.horsBande ? ' (hors bande par construction)' : '') + (l.n59 ? ' ' + js(l.vus) : '')).join(' | '));
      }
      /* le détecteur n'est PAS aveugle, catégorie par catégorie : un texte, un contrôle et un point posés à la main à 20 px du haut doivent être VUS ; retirés, plus rien */
      await aller(X, 'home'); await X.inset(LIM);
      const sonde = await X.pg.evaluate((LIM_) => {
        const d = document.createElement('div'); d.id = 'e23-sonde'; d.style.cssText = 'position:fixed;top:20px;left:20px;z-index:99998;background:#222;padding:4px;color:#fff;';
        d.innerHTML = '<button type="button" style="font:14px sans-serif">Sonde</button> <span>texte de sonde</span> <i style="display:inline-block;width:8px;height:8px;background:#f00;border-radius:50%"></i>';
        document.body.appendChild(d); return d.id;
      }, LIM);
      const vus = await X.pg.evaluate(bande, LIM); await X.pg.evaluate(() => document.getElementById('e23-sonde').remove()); const apres = await X.pg.evaluate(bande, LIM);
      const genres = Array.from(new Set(vus.map((v) => v[0]))).sort().join(',');
      t('E23-B1 ⛔ CONTRÔLE DU DÉTECTEUR : un contrôle, un texte et un point posés à 20 px du haut (sous l\'heure) sont TOUS vus (clic, forme, texte) ; retirés, il ne reste rien',
        sonde === 'e23-sonde' && genres === 'clic,forme,texte' && apres.length === 0, 'vus=' + js(vus) + ' · après retrait=' + apres.length);
      /* …et un texte SANS PRISE (`pointer-events:none`, comme le message temporaire) est vu lui aussi : sans cela, un message posé sous l'heure passerait inaperçu (mutation B17) */
      await X.pg.evaluate(() => { const d = document.createElement('div'); d.id = 'e23-sonde2'; d.style.cssText = 'position:fixed;top:24px;left:40px;right:40px;z-index:99998;pointer-events:none;background:#222;color:#fff;padding:6px;text-align:center;font:14px sans-serif'; d.textContent = 'message sans prise'; document.body.appendChild(d); });
      const vus2 = await X.pg.evaluate(bande, LIM); await X.pg.evaluate(() => document.getElementById('e23-sonde2').remove()); const apres2 = await X.pg.evaluate(bande, LIM);
      t('E23-B1 ⛔ CONTRÔLE DU DÉTECTEUR (sans prise) : un message qui ne reçoit pas les appuis (`pointer-events:none`, comme le message temporaire) posé à 24 px du haut est VU ; retiré, il ne reste rien',
        vus2.some((v) => v[0] === 'texte' && /e23-sonde2/.test(v[1])) && apres2.length === 0, 'vus=' + js(vus2) + ' · après retrait=' + apres2.length);
      t('E23-B1 aucune erreur JS pendant tout le parcours', X.errs.length === 0, X.errs.join(' | '));
    } finally { await fermer(X); }
  });

  /* ── B2 · le bouton central « + » ne bouge PAS : zone du haut à 0 ou à 59 px, écran par écran, format par format (règle d'or #9 — MESURÉ) ── */
  await garde('B2', async () => {
    for (const [W, H] of [[390, 844], [375, 667], [430, 932]]) {
      const X = await ouvrir({ w: W, h: H });
      try {
        const e59 = await X.inset(LIM);
        if (e59 < 40) { sansObjet('B2', e59); continue; }
        const lignes = [];
        const mesure = async (nom) => { await X.inset(0); const a = await fab(X); await X.inset(LIM); const c = await fab(X); lignes.push({ nom, a, c, ok: /^[\d.,]+$/.test(a) && a === c }); };
        for (const id of ['home', 'progress', 'log', 'nutrition', 'coach', 'setup']) { await aller(X, id); await mesure(id); }
        await X.pg.evaluate(() => { S.wkt = { date: today(), exs: [{ name: 'Mouvement Inventé Bêta', sets: [{ kg: 50, reps: 8, type: 'N', done: false }] }], startTs: Date.now() - 600000, startHour: 10 }; persist(); goScreen('log', document.getElementById('nb-log')); renderLog(); });
        await dormir(450); await mesure('séance ouverte');
        const mauvais = lignes.filter((l) => !l.ok);
        t('E23-B2 ⭐ règle d\'or #9 — à ' + W + '×' + H + ' le bouton central « + » est EXACTEMENT au même endroit avec 0 ou 59 px en haut, sur les 6 onglets et en séance ouverte',
          lignes.length === 7 && mauvais.length === 0, (mauvais.length ? mauvais.map((l) => l.nom + ' : 0 px → ' + l.a + ' · 59 px → ' + l.c).join(' | ') : 'identique partout : ' + lignes[0].a));
      } finally { await fermer(X); }
    }
  });

  /* ── B3 · la BANDE du mode clair : présente à 59 px, ABSENTE à 0, ABSENTE en mode nuit ── */
  await garde('B3', async () => {
    /* les pixels réellement PEINTS : une capture de la bande du haut, décodée dans la page */
    const pixels = async (X, pts) => {
      const png = await X.pg.screenshot({ clip: { x: 0, y: 0, width: X.W, height: 100 } });
      return X.pg.evaluate(async ([b64, pts_]) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        return pts_.map(([x, y]) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3)); }, [png.toString('base64'), pts]);
    };
    const style = (X) => X.pg.evaluate(() => { const r = document.getElementById('root'), c = getComputedStyle(r, '::before'); return { clair: r.classList.contains('light-mode'), content: c.content, position: c.position, height: c.height, fond: c.backgroundColor, z: c.zIndex, pe: c.pointerEvents, top: c.top, left: c.left, right: c.right }; });
    const sombre = (p) => p.every((v) => Math.abs(v[0] - 12) <= 3 && Math.abs(v[1] - 12) <= 3 && Math.abs(v[2] - 14) <= 3);
    const clair = (p) => p.every((v) => v[0] >= 150 && v[1] >= 150 && v[2] >= 150);
    /* ⚠️ on regarde l'onglet PROGRÈS, pas l'Accueil : en mode jour l'en-tête de l'Accueil est DÉJÀ sombre (`#root.light-mode .topbar{background:#0C0D11}`), il se fond tout seul avec la barre d'état ; c'est sur les écrans SANS
       en-tête (Progrès, Nutrition, Coach, Profil) que l'heure blanche tomberait sur un fond clair — là seulement la bande sert. Points choisis dans les marges, jamais sur un libellé. */
    const HAUT = [[3, 10], [195, 6], [386, 52]], DESSOUS = [[3, 75]];
    /* mode JOUR — ⚠️ le mode jour est EN PAUSE dans l'app (`LIGHT_MODE_PAUSED = true`, app.js : `applyTheme()` retire la classe à chaque lancement, le sélecteur Nuit/Jour est masqué) : la bande ne se voit donc PAS
       aujourd'hui, elle est prête pour le jour où il revient. Le témoin pose la classe À LA MAIN, exactement comme `toggleTheme()` le ferait (sur `#root` ET sur `<html>`). */
    const X = await ouvrir({});
    try {
      const e59 = await X.inset(LIM);
      if (e59 < 40) { sansObjet('B3', e59); return; }
      await aller(X, 'progress');
      await X.pg.evaluate(() => { document.getElementById('root').classList.add('light-mode'); document.documentElement.classList.add('light-mode'); }); await dormir(250);
      const s59 = await style(X), h59 = await pixels(X, HAUT), d59 = await pixels(X, DESSOUS);
      await X.inset(0); await dormir(150);
      const s0 = await style(X), h0 = await pixels(X, HAUT);
      t('E23-B3a ⭐⛔ MODE JOUR à 59 px : la bande est là — fixe, collée en haut sur toute la largeur, de la hauteur de la zone sûre, couleur #0C0C0E, au-dessus du contenu, sans retenir aucun appui — et elle est RÉELLEMENT PEINTE (pixels sombres en haut, fond clair juste dessous)',
        s59.clair === true && s59.content === '""' && s59.position === 'fixed' && s59.height === '59px' && s59.fond === 'rgb(12, 12, 14)' && s59.z === '99999' && s59.pe === 'none' && s59.top === '0px' && s59.left === '0px' && s59.right === '0px' && sombre(h59) && clair(d59),
        js(s59) + ' · pixels du haut=' + js(h59) + ' · dessous=' + js(d59));
      t('E23-B3b ⭐⛔ MODE JOUR à 0 px (hors iPhone installé : Android, ordinateur, app installée avant) : la bande est ABSENTE — hauteur 0, aucun pixel sombre',
        s0.clair === true && s0.height === '0px' && clair(h0), js(s0) + ' · pixels=' + js(h0));
    } finally { await fermer(X); }
    /* mode NUIT : aucune bande (le fond est déjà sombre, l'heure blanche y est lisible) */
    const Y = await ouvrir({});
    try {
      const e59 = await Y.inset(LIM);
      if (e59 < 40) { sansObjet('B3', e59); return; }
      await aller(Y, 'home'); await dormir(200);
      const sn = await style(Y);
      t('E23-B3c ⭐ MODE NUIT à 59 px : aucune bande (le pseudo-élément n\'existe pas — la bande n\'est faite que pour le mode jour)', sn.clair === false && (sn.content === 'none' || sn.content === 'normal'), js(sn));
    } finally { await fermer(Y); }
  });

  /* ── B4 · la ligne de séance qu'on tape reste SOUS l'en-tête (log.js : `_garderLigneVisible`) — le seuil suit le VRAI bas de l'en-tête, pas un 96 en dur ──
     Mesuré (03/12/2026, 3 formats) : le bas de l'en-tête de séance vaut 79 px à 0 et 126 px à 59 (la zone sûre l'agrandit de 47). L'ancien seuil FIXE de 96 px (= 79 + 17) laissait donc la ligne 30 px SOUS l'en-tête
     sur un iPhone récent : on tapait des reps dans une ligne à demi cachée. À 0 px (Android, ordinateur, iPhone installé avant) il doit rester EXACTEMENT celui d'avant. */
  await garde('B4', async () => {
    const sets = [], exs = []; for (let i = 0; i < 12; i++) sets.push({ kg: 50 + i, reps: 8, type: 'N', done: false });
    for (let k = 0; k < 4; k++) exs.push({ name: 'Mouvement Inventé ' + (k + 1), sets: sets.map((s) => Object.assign({}, s)) });
    const preparer = async (X) => { await X.pg.evaluate((e) => { S.wkt = { date: today(), exs: e, startTs: Date.now() - 600000, startHour: 10 }; persist(); _expandedEx = 0; goScreen('log', document.getElementById('nb-log')); renderLog(); }, exs); await dormir(600); };
    /* UN essai : la ligne (la 5ᵉ) est collée tout en haut de son écran, `_garderLigneVisible` la ramène, on lit OÙ elle s'arrête et OÙ est le bas de l'en-tête (et sa hauteur : une variante qui ne produit pas sa condition ne prouve rien) */
    const essai = (X, variante) => X.pg.evaluate((v) => {
      const tb0 = document.querySelector('.topbar');
      if (v === 'masque') tb0.style.display = 'none';
      if (v === 'vide') { tb0.style.height = '0px'; tb0.style.overflow = 'hidden'; tb0.style.padding = '0'; }
      if (v === 'absent') tb0.remove();
      if (v === 'hors-seance') document.getElementById('root').classList.remove('on-log');
      const tb = document.querySelector('.topbar'), hr = tb ? tb.getBoundingClientRect() : { bottom: 0, height: 0 };
      const inps = [...document.querySelectorAll('#s-log .sinp')], inp = inps[4] || inps[0], row = inp.closest('.set-row') || inp, s = inp.closest('.screen');
      s.scrollTop += row.getBoundingClientRect().top;
      _garderLigneVisible(inp);
      const r = (n) => Math.round(n * 10) / 10;
      return { enteteBas: r(hr.bottom), enteteH: r(hr.height), ligneHaut: r(row.getBoundingClientRect().top) };
    }, variante);
    for (const [W, H] of [[390, 844], [375, 667]]) {
      const X = await ouvrir({ w: W, h: H });
      try {
        const e59 = await X.inset(LIM);
        if (e59 < 40) { sansObjet('B4', e59); continue; }
        await preparer(X);
        await X.inset(0); await dormir(250); const m0 = await essai(X, null);
        await X.inset(LIM); await dormir(250); const m59 = await essai(X, null);
        const marge0 = Math.round((m0.ligneHaut - m0.enteteBas) * 10) / 10;
        t('E23-B4b ⭐⛔ à ' + W + '×' + H + ', 0 px (Android, ordinateur, iPhone installé avant) : la ligne qu\'on tape s\'arrête à 96 px ± 2 — le seuil d\'AVANT, inchangé',
          m0.enteteH > 0 && Math.abs(m0.ligneHaut - 96) <= 2, js(m0));
        t('E23-B4a ⭐⛔ à ' + W + '×' + H + ', 59 px (iPhone en plein écran) : la ligne s\'arrête SOUS le bas réel de l\'en-tête, avec la même marge qu\'à 0 px (± 2) — plus jamais cachée derrière lui',
          m59.enteteBas > m0.enteteBas + 40 && m59.ligneHaut >= m59.enteteBas && Math.abs((m59.ligneHaut - m59.enteteBas) - marge0) <= 2, js({ m0, m59, marge0 }));
      } finally { await fermer(X); }
    }
    /* le REPLI : en-tête masqué / de hauteur 0 / absent / pas sur l'écran de séance → le seuil retombe EXACTEMENT sur 96 (jamais « 0 + marge ») — chaque variante sur une page neuve, à 59 px (là où « suivre l'en-tête » serait le plus tentant) */
    const rep = {};
    for (const v of ['masque', 'vide', 'absent', 'hors-seance']) {
      const Y = await ouvrir({});
      try { const e59 = await Y.inset(LIM); if (e59 < 40) { sansObjet('B4', e59); rep[v] = null; continue; } await preparer(Y); await dormir(100); rep[v] = await essai(Y, v); } finally { await fermer(Y); }
    }
    const repOk = Object.keys(rep).every((v) => rep[v] && rep[v].enteteH === 0 && Math.abs(rep[v].ligneHaut - 96) <= 2);
    t('E23-B4c ⭐⛔ en-tête MASQUÉ, de hauteur 0, ABSENT, ou hors de l\'écran de séance : le seuil retombe EXACTEMENT sur 96 (jamais « 0 + marge ») — et la variante est bien ce qu\'elle prétend (hauteur d\'en-tête 0)', repOk, js(rep));
  });

  /* ── B5 · le PLEIN ÉCRAN Android : l'app lancée depuis l'écran d'accueil — quel que soit le mode que le manifeste demande — se reconnaît « INSTALLÉE » ──
     Chromium n'émule pas `display-mode` : `matchMedia` est remplacé AVANT les scripts de la page par un DOUBLE qui répond comme un navigateur — une LISTE de conditions (`(a), (b)` = a OU b) et la correspondance EXACTE
     du mode (le cas le plus STRICT pour le code : on ne suppose pas que `fullscreen` « retombe » sur `standalone`). Ce que Chrome Android répond réellement en plein écran est une RECETTE Android, pas un témoin d'ici. */
  const fauxMatchMedia = (mode) => '(()=>{ const reel=window.matchMedia.bind(window); window.matchMedia=function(q){ q=String(q); if(!/display-mode/.test(q)) return reel(q);' +
    ' const ok=q.split(",").some(function(p){ const m=/\\(\\s*display-mode\\s*:\\s*([a-z-]+)\\s*\\)/.exec(p); return !!m && m[1]===' + JSON.stringify(mode) + '; });' +
    ' return { matches: ok, media: q, onchange: null, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){}, dispatchEvent(){ return false; } }; }; })();';
  await garde('B5', async () => {
    /* les modes à jouer : « standalone » et « fullscreen » TOUJOURS (le second est la promesse du lot), plus tout autre mode que le manifeste servi demanderait un jour */
    const X0 = await ouvrir({}); let man = null;
    try { man = await X0.pg.evaluate(() => fetch('manifest.json').then((r) => r.json())); } finally { await fermer(X0); }
    const modes = ['standalone', 'fullscreen'].concat([].concat((man && man.display_override) || [], (man && man.display) || [])).filter((m, i, a) => a.indexOf(m) === i);
    const sonde = async (mode) => {                                     // ce que l'app en dit : « installée ? », l'invitation d'installation déclenchée, l'étape d'installation de l'inscription
      const X = await ouvrir({ avant: fauxMatchMedia(mode) });
      try {
        return await X.pg.evaluate(() => {
          window._deferredInstall = { prompt() { window.__inv = (window.__inv || 0) + 1; }, userChoice: Promise.resolve() }; window.__inv = 0; window._obInstallVu = false;
          showInstallPrompt(); _initOb0();
          return { installee: _isStandalone(), invitations: window.__inv, etapeInstall: window._obInstallVu === true,
            ancien: window.matchMedia('(display-mode:standalone)').matches, liste: window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches };
        });
      } finally { await fermer(X); }
    };
    const R = { browser: await sonde('browser') }; for (const m of modes) R[m] = await sonde(m);
    t('E23-B5 ⛔ CONTRÔLE DU DOUBLE : il répond comme un navigateur — l\'ancienne condition seule ne reconnaît PAS le plein écran, la liste le reconnaît ; dans un navigateur, ni l\'une ni l\'autre',
      R.browser.ancien === false && R.browser.liste === false && R.standalone.ancien === true && R.standalone.liste === true && R.fullscreen.ancien === false && R.fullscreen.liste === true, js(R));
    const installes = modes.filter((m) => R[m].installee === true && R[m].invitations === 0 && R[m].etapeInstall === false);
    t('E23-B5a ⭐⛔ `_isStandalone()` (app.js) : vraie en `standalone` ET en `fullscreen` (et tout mode que le manifeste demande), fausse dans un navigateur — l\'app installée ne propose PAS de s\'installer (ni l\'invitation du navigateur, ni l\'étape « Installe Force Tracker » de l\'inscription), un navigateur si',
      R.browser.installee === false && R.browser.invitations === 1 && R.browser.etapeInstall === true && installes.length === modes.length,
      'modes joués : ' + js(modes) + ' · reconnus installés : ' + js(installes) + ' · ' + js(R));
    /* la détection PRÉCOCE (index.html, avant tout script) : Firefox Android dans un navigateur → le bandeau « Ouvre dans Chrome » ; installé → rien. Même définition d'« installée » qu'en haut (R2). */
    const UA_FF = 'Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0';
    const bandeau = async (mode) => { const X = await ouvrir({ avant: fauxMatchMedia(mode), ua: UA_FF }); try { return await X.pg.evaluate(() => { const e = document.getElementById('install-banner'); return !!e && !e.classList.contains('hidden'); }); } finally { await fermer(X); } };
    const BD = { browser: await bandeau('browser') }; for (const m of modes) BD[m] = await bandeau(m);
    t('E23-B5b ⭐⛔ la détection précoce (index.html) : Firefox Android dans un navigateur → le bandeau « Ouvre dans Chrome » apparaît (contrôle) ; en `standalone` ou `fullscreen` → il n\'apparaît PAS (l\'app est déjà installée)',
      BD.browser === true && modes.every((m) => BD[m] === false), js(BD));
  });

  /* ── B7 · la LIGNE D'AIDE ANDROID (arbitrage du coordinateur, 03/12/2026 — règle d'or #11) : « En plein écran, glisse depuis le haut pour voir l'heure. »
     Elle vit dans l'aide « ? » de l'ACCUEIL, EN PREMIER, et SEULEMENT quand l'app tourne en plein écran SUR ANDROID (le mode que B6 demande au manifeste) — pas sur iPhone (l'heure y reste visible), pas dans un
     navigateur, pas sur un ordinateur (F11 répond aussi « fullscreen » : sans le User-Agent, cette ligne mentirait), pas sur les autres écrans.
     Conduit : `matchMedia` est remplacé par le double de B5 (mode EXACT), le User-Agent est choisi, l'aide s'ouvre par `showHelp()` (la vraie fonction du bouton « ? »). La BASE de comparaison est l'aide de l'Accueil dans un
     navigateur Android : mêmes entrées, moins la ligne — pour prouver qu'on AJOUTE sans rien retirer ni remplacer. Chaque « absente » est précédée du contrôle que l'aide est bien OUVERTE et non vide (un vert sur une aide fermée ne prouve rien). */
  await garde('B7', async () => {
    const LIGNE = 'En plein écran, glisse depuis le haut pour voir l\'heure.';
    const UA = {
      android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      bureau: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36' };
    const aides = async (ua, mode, ecrans) => {                          // le texte de chaque entrée de l'aide « ? » de chaque écran demandé, tel que `showHelp()` l'affiche
      const X = await ouvrir({ avant: fauxMatchMedia(mode), ua: UA[ua] });
      try {
        return await X.pg.evaluate((ids) => { const out = {};
          ids.forEach((id) => { window._curScreen = id; showHelp();
            out[id] = { ouverte: document.getElementById('ov-help').classList.contains('open'), textes: Array.from(document.querySelectorAll('#help-content .help-item')).map((e) => e.querySelector('.help-item-text').textContent.replace(/\s+/g, ' ').trim()) };
            closeHelp(); });
          return out; }, ecrans);
      } finally { await fermer(X); }
    };
    const fois = (a) => a.textes.filter((x) => x === LIGNE).length, utile = (a) => !!a && a.ouverte === true && a.textes.length > 1;
    const AUTRES = ['log', 'progress', 'nutrition', 'coach', 'setup'];
    const plein = await aides('android', 'fullscreen', ['home'].concat(AUTRES));
    const base = (await aides('android', 'browser', ['home'])).home;      // la base ET le cas « Android dans un navigateur »
    const stand = (await aides('android', 'standalone', ['home'])).home;  // Android installé SANS plein écran (Firefox, ancien Android)
    const iph = (await aides('iphone', 'standalone', ['home'])).home;     // iPhone installé : l'heure y est déjà visible
    const bur = (await aides('bureau', 'fullscreen', ['home'])).home;     // ordinateur en plein écran (F11) : aucun geste « depuis le haut »
    t('E23-B7a ⭐⛔ Android EN PLEIN ÉCRAN : l\'aide de l\'Accueil porte la ligne « ' + LIGNE + ' » — UNE fois, EN PREMIER — et toutes les entrées d\'avant, dans le même ordre (on ajoute, on ne retire ni ne remplace rien)',
      utile(base) && utile(plein.home) && fois(plein.home) === 1 && plein.home.textes[0] === LIGNE && plein.home.textes.length === base.textes.length + 1 && JSON.stringify(plein.home.textes.slice(1)) === JSON.stringify(base.textes),
      js({ base: base && base.textes.length, plein: plein.home.textes.length, premier: plein.home.textes[0], fois: fois(plein.home) }));
    t('E23-B7b ⭐⛔ la ligne est ABSENTE de l\'aide de l\'Accueil partout où elle serait fausse ou inutile : Android dans un navigateur, Android installé sans plein écran, iPhone installé, ordinateur en plein écran (F11) — l\'aide est bien ouverte et non vide dans chaque cas',
      [base, stand, iph, bur].every(utile) && [base, stand, iph, bur].every((a) => fois(a) === 0), js({ navigateur: fois(base), standalone: fois(stand), iphone: fois(iph), ordinateur: fois(bur), ouvertes: [base, stand, iph, bur].map(utile) }));
    t('E23-B7c ⭐⛔ en plein écran Android, la ligne n\'est que sur l\'Accueil : les aides de Séance, Progrès, Nutrition, Coach et Profil n\'en portent aucune (aides ouvertes et non vides)',
      AUTRES.every((id) => utile(plein[id]) && fois(plein[id]) === 0), js(AUTRES.map((id) => [id, utile(plein[id]), plein[id] && fois(plein[id])])));
  });
}

module.exports = { pur, ecran, bande, LIM };
