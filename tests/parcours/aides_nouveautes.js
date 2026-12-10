/* ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   📚 E21 REC — LES AIDES EN ACCORDÉON (aide « ? » + aide détaillée, recherche locale) ET LES NOUVEAUTÉS RANGÉES (Menu → Nouveautés) — blocs B-N2REC-AIDES-* et B-N2REC-NOUV-*
   Claude N°2 (Séance), 08/12/2026 — retour de Michel sur sa recette iPhone du 07/12 : « aides beaucoup trop lourdes » (aide « ? » de Séance = 11 écrans de défilement, aide détaillée = 55)
   et « nouveautés paginées en 78 éléments » (78 points de navigation). Cadre : étude du 07/12 (maquettes retenues), GO de développement local du 08/12.
   ⛔ Un témoin protège un INVARIANT, pas une implémentation : on lit ce que l'écran MONTRE (texte, état replié, tailles calculées, clés de stockage), jamais le nom d'une fonction interne.
   ⛔ AUCUNE information utile perdue : la conservation se compte (nombre d'éléments) ET se lit (mêmes textes, au blanc près), écran par écran, pour les 96 cartes de l'aide détaillée et les 78 nouveautés.
   ⛔ Données 100 % INVENTÉES, 0 appel réseau réel (Worker, Apps Script, Anthropic, Supabase interceptés). Aucune clé `ft4_*` créée par la consultation (règle d'or 17 : 0 donnée persistée).
   Banc : tools/banc_aides_nouveautes.js · contrôle négatif : tools/mut_aides_nouveautes.py
   Préfixes : B-N2REC-AIDES (AIDES-A conservation · AIDES-B repli et recherche · AIDES-C clés et réseau · AIDES-D Gros texte, débordement, zone sûre · AIDES-E les compteurs des thèmes suivent la recherche, 10/12) · B-N2REC-NOUV (NOUV-A les 78 · NOUV-B repli · NOUV-C marqueurs R15 · NOUV-D Gros texte)
   ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999' };
const js = x => String(JSON.stringify(x)).slice(0, 600);

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-N2REC. LES AIDES EN ACCORDÉON ET LES NOUVEAUTÉS RANGÉES (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.abort());
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(8000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_n2rec'))return; sessionStorage.setItem('_n2rec','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (pre, nom, fn) => { console.log('\n─── B-N2REC-' + pre + '-' + nom + ' ───'); try { await fn(); } catch (e) { t(pre + '-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };
  const propre = () => pg.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open')); try { S.a11y = false; _applyA11y(); } catch (e) {} });

  /* Les outils de LECTURE, posés dans la page : texte au blanc près, source d'une aide, clés de stockage. */
  const OUTILS = () => {
    window.__n = s => String(s || '').replace(/\s+/g, ' ').trim();
    window.__txt = h => window.__n(new DOMParser().parseFromString('<body>' + String(h || '') + '</body>', 'text/html').body.textContent);
    window.__cles = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); };
    window.__fermerDetail = async () => { closeDrawerContent(); await new Promise(r => setTimeout(r, 330)); document.getElementById('ov-drawer-cnt').classList.remove('open', 'dc-closing'); };
    /* « visible » = rendu pour de vrai : le contenu d'un `<details>` fermé garde des rectangles (content-visibility) mais n'est PAS rendu ; `checkVisibility` le sait */
    window.__vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && (typeof e.checkVisibility !== 'function' || e.checkVisibility({ visibilityProperty: true }));
  };
  await pg.evaluate(OUTILS);
  /* Un contexte NEUF (stockage vierge) pour les témoins « aucune clé de stockage » : sur la page déjà utilisée, une clé créée par un test précédent serait déjà dans l'instantané « avant » et la création passerait inaperçue. */
  const neuf = async (fn) => {
    const c2 = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
    try {
      await c2.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.abort());
      const p2 = await c2.newPage(); p2.setDefaultTimeout(8000);
      await p2.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_n2rec2'))return; sessionStorage.setItem('_n2rec2','1'); localStorage.clear();
        const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
      await p2.goto('http://localhost:' + PORT + '/index.html'); await p2.waitForTimeout(2500); await p2.evaluate(OUTILS);
      return await fn(p2);
    } finally { await c2.close(); }
  };

  // ═══ AIDES-A. LA CONSERVATION : rien de ce que l'aide disait ne disparaît ═══
  await section('AIDES', 'A', async () => {
    await propre();
    const A = await pg.evaluate(() => {
      const o = { ecrans: {} };
      const garde = S.gender;
      for (const g of ['H', 'F']) {
        S.gender = g;
        for (const k of Object.keys(_HELP_DATA)) {
          window._curScreen = k; showHelp();
          const d = _HELP_DATA[k], src = (g === 'F' && d.female ? d.female : []).concat(d.tips).map(x => __txt(x.t));
          const dom = [...document.querySelectorAll('#help-content .help-item')].map(e => __n(e.querySelector('.help-item-text').textContent));
          const icones = [...document.querySelectorAll('#help-content .help-item')].every(e => !!e.querySelector('.help-item-icon'));
          o.ecrans[k + g] = { attendu: src.length, obtenu: dom.length, memeOrdreTextes: JSON.stringify(src) === JSON.stringify(dom), icones };
          closeHelp();
        }
      }
      S.gender = garde;
      return o;
    });
    const mal = Object.keys(A.ecrans).filter(k => A.ecrans[k].attendu !== A.ecrans[k].obtenu || !A.ecrans[k].memeOrdreTextes);
    t('B-N2REC-AIDES-A01 ⭐⭐ CONSERVATION — pour CHACUN des 6 écrans, en homme comme en femme, l\'aide « ? » montre autant de rubriques que de textes sources, MÊMES textes (au blanc près), même ordre (158 astuces + les ajouts « femmes »)',
      Object.keys(A.ecrans).length === 12 && mal.length === 0 && Object.keys(A.ecrans).every(k => A.ecrans[k].attendu > 0), js({ mal, n: Object.keys(A.ecrans).length }));
    t('B-N2REC-AIDES-A02 ⛔ … et chaque rubrique garde son `.help-item-icon` dans le DOM (les audits d\'aide le lisent : il peut être masqué, jamais absent)',
      Object.keys(A.ecrans).every(k => A.ecrans[k].icones), '');

    const D = await pg.evaluate(async () => {
      openDrawerContent('help'); await new Promise(r => setTimeout(r, 300));
      const body = document.getElementById('drawer-cnt-body');
      const cartes = [...body.querySelectorAll('div[style*="border-radius:12px"]')].filter(c => c.querySelector('strong') && c.querySelector('p'));
      const dom = cartes.map(c => __n(c.querySelector('strong').textContent) + ' | ' + __n(c.querySelector('p').textContent));
      const tmp = document.createElement('div'); tmp.innerHTML = _DRAWER_CONTENT.help.html;
      const src = [...tmp.querySelectorAll('div[style*="border-radius:12px"]')].filter(c => c.querySelector('strong') && c.querySelector('p'))
        .map(c => __n(c.querySelector('strong').textContent) + ' | ' + __n(c.querySelector('p').textContent));
      const r = { nbSrc: src.length, nbDom: dom.length, memes: JSON.stringify(src.slice().sort()) === JSON.stringify(dom.slice().sort()) && new Set(dom).size === dom.length, icones: cartes.every(c => !!c.querySelector('span')) };
      await __fermerDetail();
      return r;
    });
    t('B-N2REC-AIDES-A03 ⭐⭐ CONSERVATION — l\'aide détaillée montre les 96 cartes, MÊMES titres et MÊMES textes (au blanc près), chacune une seule fois (rangées par groupes : l\'ordre change, pas le contenu)',
      D.nbSrc >= 96 && D.nbDom === D.nbSrc && D.memes === true, js(D));
    t('B-N2REC-AIDES-A04 ⛔ … et chaque carte garde son `span` d\'icône, son `strong` de titre et son `p` de texte (le format que lisent les audits)', D.icones === true, '');
  });

  // ═══ AIDES-B. LE REPLI, LES GROUPES, LA RECHERCHE ═══
  await section('AIDES', 'B', async () => {
    await propre();
    const B = await pg.evaluate(() => {
      window._curScreen = 'log'; showHelp();
      const its = [...document.querySelectorAll('#help-content details.aide-it')];
      const r = { nb: its.length, ouverts: its.filter(d => d.open).length, src: _HELP_DATA.log.tips.length };
      if (its[0]) { its[0].querySelector('summary').click(); r.ouvreAuTap = its[0].open; its[0].querySelector('summary').click(); r.refermeAuTap = !its[0].open; }
      r.titres = its.slice(0, 60).map(d => __n(d.querySelector('summary').textContent));
      r.titreVide = its.filter(d => !__n(d.querySelector('summary').textContent)).length;
      r.titreLong = its.filter(d => __n(d.querySelector('summary').textContent).length > 90).length;
      r.iconesMasquees = its.every(d => getComputedStyle(d.querySelector('.help-item-icon')).display === 'none');
      r.porteDetaillee = !!document.querySelector('#help-content [onclick*="openDrawerContent"]');
      r.nbTexte = (document.querySelector('#help-content .aide-nb') || {}).textContent || '';
      closeHelp();
      return r;
    });
    t('B-N2REC-AIDES-B01 ⭐⭐ l\'aide « ? » de Séance est un ACCORDÉON : toutes les rubriques (42 aujourd\'hui), TOUTES repliées au départ (plus 11 écrans de texte à plat), et chacune s\'ouvre puis se referme d\'un tap',
      B.nb > 0 && B.nb === B.src && B.ouverts === 0 && B.ouvreAuTap === true && B.refermeAuTap === true, js({ nb: B.nb, ouverts: B.ouverts, ouvre: B.ouvreAuTap, referme: B.refermeAuTap }));
    t('B-N2REC-AIDES-B02 ⭐ chaque rubrique a un TITRE lisible (ni vide, ni plus de 90 caractères) — il est tiré du texte existant, sans le réécrire',
      B.titreVide === 0 && B.titreLong === 0 && B.titres.length > 0, js({ vide: B.titreVide, long: B.titreLong, ex: B.titres.slice(0, 4) }));
    t('B-N2REC-AIDES-B03 ⭐ moins d\'émojis : l\'icône par rubrique est MASQUÉE (une icône par groupe au plus) — et la porte vers l\'aide détaillée existe en pied de liste, avec le nombre de rubriques dit en clair',
      B.iconesMasquees === true && B.porteDetaillee === true && new RegExp('^' + B.nb + ' rubrique').test(B.nbTexte), js({ ic: B.iconesMasquees, porte: B.porteDetaillee, nb: B.nbTexte }));

    const G = await pg.evaluate(async () => {
      openDrawerContent('help'); await new Promise(r => setTimeout(r, 300));
      const body = document.getElementById('drawer-cnt-body');
      const grps = [...body.querySelectorAll('details.aide-grp')];
      const r = {
        nbGroupes: grps.length, ouverts: grps.filter(g => g.open).length,
        titres: grps.map(g => __n((g.querySelector('.aide-gtt') || {}).textContent) + ':' + g.querySelectorAll('details.aide-it').length),
        total: body.querySelectorAll('details.aide-it').length, nbSrc: (() => { const tmp = document.createElement('div'); tmp.innerHTML = _DRAWER_CONTENT.help.html; return [...tmp.querySelectorAll('div[style*="border-radius:12px"]')].filter(c => c.querySelector('strong') && c.querySelector('p')).length; })(),
        // une carte dans UN SEUL groupe
        uneSeuleFois: [...body.querySelectorAll('details.aide-it')].every(c => c.closest('details.aide-grp') && c.parentElement.closest('details.aide-grp') === c.closest('details.aide-grp')),
        autres: grps.filter(g => /autres/i.test((g.querySelector('.aide-gtt') || {}).textContent || '')).map(g => g.querySelectorAll('details.aide-it').length),
        itemsOuverts: body.querySelectorAll('details.aide-it[open]').length,
        recherche: !!body.querySelector('input.aide-q'),
        portes: [...body.querySelectorAll('[onclick]')].map(e => e.getAttribute('onclick')).filter(x => /openAppGuide|openWhatsNewHistory/.test(x)).length
      };
      await __fermerDetail();
      return r;
    });
    t('B-N2REC-AIDES-B04 ⭐⭐ l\'aide détaillée s\'ouvre sur un SOMMAIRE : des groupes par fonctionnalité (au plus 8), TOUS repliés, aucune rubrique ouverte — plus 55 écrans à faire défiler',
      G.nbGroupes >= 5 && G.nbGroupes <= 8 && G.ouverts === 0 && G.itemsOuverts === 0, js(G.titres));
    t('B-N2REC-AIDES-B05 ⭐⭐ les 96 cartes sont classées, chacune dans UN SEUL groupe, et le groupe « Autres » est VIDE (une carte non classée serait cachée dans un fourre-tout)',
      G.total >= 96 && G.total === G.nbSrc && G.uneSeuleFois === true && G.autres.length === 0, js({ total: G.total, une: G.uneSeuleFois, autres: G.autres }));
    const EPINGLES = [['Progrès : Séances d\'abord, et tout ton historique', 'Progrès et corps'], ['Le débrief de Milo appartient à sa séance', 'Milo, ton coach'], ['Une séance annoncée qui n\'a pas eu lieu', 'Accueil, récupération, sommeil'],
      ['Ton repos par défaut, sans quitter la séance', 'Séance'], ['Exporter tes données (tableur CSV)', 'Profil, compte, l\'app'], ['Journal alimentaire', 'Nutrition'], ['Programmes', 'Programmes et import'], ['Super-séries & Pyramides', 'Programmes et import'],
      ['Historique par exercice', 'Progrès et corps'], ['Mon ADN sportif', 'Profil, compte, l\'app'], ['Autre activité : marche, vélo, randonnée, course…', 'Séance'], ['Nutrition — où est quoi', 'Nutrition']];
    const CL = await pg.evaluate(async (EP) => {
      openDrawerContent('help'); await new Promise(r => setTimeout(r, 300));
      const body = document.getElementById('drawer-cnt-body'), r = [];
      EP.forEach(([titre, groupe]) => { const it = [...body.querySelectorAll('details.aide-it')].find(d => __n(d.querySelector('summary').textContent) === titre); r.push([titre, it ? __n(it.closest('details.aide-grp').querySelector('.aide-gtt').textContent) : '∅', groupe]); });
      await __fermerDetail(); return r;
    }, EPINGLES);
    t('B-N2REC-AIDES-B05b ⭐⭐ le CLASSEMENT par titre est figé sur des cartes épinglées (le jugement est écrit : « Progrès : Séances d\'abord » est dans Progrès, « Le débrief de Milo » chez Milo, « Une séance annoncée… » à l\'Accueil, etc.) — un mot-clé retouché qui déplace une carte fait rougir',
      CL.every(x => x[1] === x[2]), js(CL.filter(x => x[1] !== x[2])));
    t('B-N2REC-AIDES-B06 ⛔ le sommaire porte une recherche et les deux portes voisines (Guide de l\'application, Nouveautés)', G.recherche === true && G.portes === 2, js({ r: G.recherche, p: G.portes }));

    const R = await pg.evaluate(async () => {
      const r = {};
      const frappe = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
      // « ? » de Séance : un mot qui existe, un mot qui n'existe pas, puis on efface
      window._curScreen = 'log'; showHelp();
      const racine = document.getElementById('help-content'), inp = racine.querySelector('input.aide-q'); r.total = _HELP_DATA.log.tips.length;
      r.inputTaille = inp ? parseFloat(getComputedStyle(inp).fontSize) : 0;
      const vis = () => [...racine.querySelectorAll('details.aide-it')].filter(d => !d.hidden);
      frappe(inp, 'RIR'); const rir = vis();
      r.rirN = rir.length; r.rirTous = rir.every(d => /rir/i.test(d.textContent));
      frappe(inp, 'zzqxj'); r.videN = vis().length; r.videMsg = __n((racine.querySelector('.aide-nb') || {}).textContent);
      frappe(inp, ''); r.apresEffacer = vis().length; r.msgRetour = __n((racine.querySelector('.aide-nb') || {}).textContent);
      frappe(inp, 'REPOS'); const maj = vis().length; frappe(inp, 'repos'); r.casseIndiff = maj === vis().length && maj > 0;
      closeHelp();
      // aide détaillée : accents indifférents (« recup » trouve « récup »), les groupes vides se cachent, un groupe touché s'ouvre
      openDrawerContent('help'); await new Promise(r2 => setTimeout(r2, 300));
      const body = document.getElementById('drawer-cnt-body'), q = body.querySelector('input.aide-q');
      const visD = () => [...body.querySelectorAll('details.aide-it')].filter(d => !d.hidden); r.totalD = body.querySelectorAll('details.aide-it').length;
      frappe(q, 'recup'); const rec = visD();
      r.recupN = rec.length; r.recupAccents = rec.length > 0 && rec.every(d => /r[ée]cup/i.test(d.textContent));
      r.groupesVisibles = [...body.querySelectorAll('details.aide-grp')].filter(g => !g.hidden).length;
      r.groupesOuverts = [...body.querySelectorAll('details.aide-grp')].filter(g => !g.hidden && g.open).length;
      r.itemVisible = rec[0] ? __vis(rec[0]) : false;
      frappe(q, ''); r.apresEffacerD = visD().length; r.groupesRefermes = [...body.querySelectorAll('details.aide-grp')].filter(g => g.open).length;
      await __fermerDetail();
      return r;
    });
    t('B-N2REC-AIDES-B07 ⭐⭐ la recherche locale de l\'aide « ? » : « RIR » ne garde que les rubriques qui en parlent (et l\'écriture en majuscules ne change rien) ; un mot absent dit clairement qu\'aucune rubrique ne correspond ; effacer les rend toutes',
      R.rirN > 0 && R.rirN < R.total && R.rirTous === true && R.casseIndiff === true && R.videN === 0 && /aucune/i.test(R.videMsg) && R.apresEffacer === R.total && new RegExp('^' + R.total + ' rubrique').test(R.msgRetour), js(R));
    t('B-N2REC-AIDES-B08 ⭐⭐ la recherche de l\'aide détaillée ignore les accents (« recup » trouve « récup »), ne montre que les groupes touchés et les OUVRE ; effacer les rend toutes (96 aujourd\'hui) et referme ce que la recherche avait ouvert',
      R.recupN > 0 && R.recupN < R.totalD && R.recupAccents === true && R.groupesVisibles > 0 && R.groupesVisibles < 8 && R.groupesOuverts === R.groupesVisibles && R.itemVisible === true && R.apresEffacerD === R.totalD && R.groupesRefermes === 0, js(R));
    t('B-N2REC-AIDES-B09 ⛔ le champ de recherche fait AU MOINS 16 px (sous 16 px, l\'iPhone zoome tout seul à la saisie — l\'une des causes cherchées du débordement après le clavier)', R.inputTaille >= 16, 'taille = ' + R.inputTaille);
  });

  // ═══ AIDES-C. LA LIGNE ANDROID EN PREMIER · LA PORTE « ? » · AUCUNE CLÉ DE STOCKAGE ═══
  await section('AIDES', 'C', async () => {
    await propre();
    const C = await pg.evaluate(async () => {
      const r = {};
      const vraie = window._pleinEcranAndroid; window._pleinEcranAndroid = () => true;
      window._curScreen = 'home'; showHelp();
      r.premier = __n((document.querySelector('#help-content .help-item .help-item-text') || {}).textContent);
      r.nbAndroid = document.querySelectorAll('#help-content .help-item').length;
      closeHelp(); window._pleinEcranAndroid = vraie;
      window._curScreen = 'home'; showHelp(); r.nbSans = document.querySelectorAll('#help-content .help-item').length; closeHelp();
      // la porte « ? » d'un écran (D-176 / §160) : le bouton rond ouvre l'aide de l'écran affiché
      goScreen('progress', document.getElementById('nb-progress')); await new Promise(r2 => setTimeout(r2, 400));
      const b = document.getElementById('ctx-help'); r.bouton = !!b && getComputedStyle(b).display !== 'none';
      if (b) b.click(); await new Promise(r2 => setTimeout(r2, 200));
      r.ouverte = document.getElementById('ov-help').classList.contains('open');
      r.items = document.querySelectorAll('#help-content .help-item').length; r.attendu = _HELP_DATA.progress.tips.length;
      closeHelp(); goScreen('home', document.getElementById('nb-home'));
      return r;
    });
    t('B-N2REC-AIDES-C01 ⭐⭐ E23 — la ligne « plein écran Android » reste la PREMIÈRE rubrique du « ? » de l\'Accueil (et n\'existe que dans ce cas : une rubrique de plus avec elle, pas sans)',
      /glisse depuis le haut/.test(C.premier) && C.nbAndroid === C.nbSans + 1, js(C));
    t('B-N2REC-AIDES-C02 ⭐⭐ D-176 / §160 — le « ? » rond d\'un écran existe toujours et ouvre l\'aide de CET écran (Progrès : toutes ses rubriques)', C.bouton === true && C.ouverte === true && C.items === C.attendu && C.attendu > 0, js(C));

    const K = await neuf(p2 => p2.evaluate(async () => {
      const avant = __cles();
      for (const k of Object.keys(_HELP_DATA)) {
        window._curScreen = k; showHelp();
        const r = document.getElementById('help-content');
        r.querySelectorAll('summary').forEach((s, i) => { if (i < 5) s.click(); });
        const q = r.querySelector('input.aide-q'); if (q) { q.value = 'séance'; q.dispatchEvent(new Event('input', { bubbles: true })); }
        closeHelp();
      }
      openDrawerContent('help'); await new Promise(r => setTimeout(r, 300));
      const body = document.getElementById('drawer-cnt-body');
      body.querySelectorAll('summary').forEach((s, i) => { if (i < 12) s.click(); });
      const q = body.querySelector('input.aide-q'); if (q) { q.value = 'milo'; q.dispatchEvent(new Event('input', { bubbles: true })); }
      await __fermerDetail();
      return { memes: avant === __cles() };
    }));
    t('B-N2REC-AIDES-C03 ⛔⛔ règle d\'or 17 — ouvrir, déplier, chercher, fermer TOUTES les aides ne crée, ne change ni n\'efface AUCUNE clé de stockage (0 donnée persistée : l\'état replié/déplié n\'est mémorisé nulle part)', K.memes === true, '');
    t('B-N2REC-AIDES-C04 ⛔ aucune erreur de page dans les aides', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ AIDES-D. GROS TEXTE · DÉBORDEMENT · ZONE SÛRE ═══
  await section('AIDES', 'D', async () => {
    await propre();
    const mesure = () => pg.evaluate(async () => {
      const r = {};
      const px = (e, p) => e ? parseFloat(getComputedStyle(e)[p]) : 0;
      window._curScreen = 'log'; showHelp();
      const ov = document.getElementById('ov-help'), rac = document.getElementById('help-content');
      rac.querySelectorAll('details.aide-it').forEach(d => d.open = true);
      r.sum = px(rac.querySelector('.aide-sum'), 'fontSize'); r.sumH = rac.querySelector('.aide-sum') ? rac.querySelector('.aide-sum').getBoundingClientRect().height : 0;
      r.corps = px(rac.querySelector('.help-item-text'), 'fontSize'); r.input = px(rac.querySelector('input.aide-q'), 'fontSize');
      r.largeurSheet = ov.querySelector('.modal').getBoundingClientRect().width;
      r.debHelp = rac.scrollWidth - rac.clientWidth; r.debModal = ov.querySelector('.modal').scrollWidth - ov.querySelector('.modal').clientWidth;
      r.debPage = document.documentElement.scrollWidth - window.innerWidth;
      r.debSum = Math.max(0, ...[...rac.querySelectorAll('.aide-sum')].map(s => s.scrollWidth - s.clientWidth));
      closeHelp();
      openDrawerContent('help'); await new Promise(r2 => setTimeout(r2, 300));
      const body = document.getElementById('drawer-cnt-body'), m = document.querySelector('#ov-drawer-cnt .modal');
      body.querySelectorAll('details').forEach(d => d.open = true);
      r.cartep = px(body.querySelector('details.aide-it p'), 'fontSize'); r.gtt = px(body.querySelector('.aide-gtt'), 'fontSize'); r.gsumH = body.querySelector('.aide-gsum') ? body.querySelector('.aide-gsum').getBoundingClientRect().height : 0;
      r.debDetail = m.scrollWidth - m.clientWidth; r.debPageD = document.documentElement.scrollWidth - window.innerWidth;
      r.debSumD = Math.max(0, ...[...body.querySelectorAll('summary')].map(s => s.scrollWidth - s.clientWidth));
      await __fermerDetail();
      return r;
    });
    const N = await mesure();
    await pg.evaluate(() => { S.a11y = true; _applyA11y(); });
    const L = await mesure();
    await propre();
    t('B-N2REC-AIDES-D01 ⭐⭐ affichage normal : titres ≥ 16 px, texte ≥ 14 px, rubriques d\'au moins 44 px de haut (cible du doigt), carte de l\'aide détaillée ≥ 14 px',
      N.sum >= 16 && N.corps >= 14 && N.sumH >= 44 && N.cartep >= 14 && N.gsumH >= 44, js(N));
    t('B-N2REC-AIDES-D02 ⭐⭐ mode « Gros texte · Contraste renforcé » (a11y-lv) — l\'aide « ? » ET l\'aide détaillée GROSSISSENT : titres ≥ 19 px, texte ≥ 17 px, champ ≥ 18 px, texte des cartes de l\'aide détaillée ≥ 17 px (avant : l\'aide détaillée ne bougeait pas d\'un pixel)',
      L.sum >= 19 && L.corps >= 17 && L.input >= 18 && L.cartep >= 17 && L.gtt >= 19 && L.sum > N.sum && L.cartep > N.cartep, js({ N: { s: N.sum, c: N.corps, p: N.cartep }, L: { s: L.sum, c: L.corps, i: L.input, p: L.cartep, g: L.gtt } }));
    t('B-N2REC-AIDES-D03 ⭐⭐ aucun DÉBORDEMENT HORIZONTAL à 390 px (page, feuille, titres), en normal comme en Gros texte, toutes rubriques dépliées',
      [N, L].every(m => m.debHelp <= 0 && m.debModal <= 0 && m.debPage <= 0 && m.debSum <= 0 && m.debDetail <= 0 && m.debPageD <= 0 && m.debSumD <= 0), js({ N, L }));
    // 320 px : le plus petit iPhone encore en service
    await pg.setViewportSize({ width: 320, height: 568 }); await pg.waitForTimeout(250);
    const P = await mesure();
    await pg.evaluate(() => { S.a11y = true; _applyA11y(); }); await pg.waitForTimeout(150);
    const P2 = await mesure();
    await pg.setViewportSize({ width: 390, height: 844 }); await propre();
    t('B-N2REC-AIDES-D04 ⭐⭐ aucun DÉBORDEMENT HORIZONTAL à 320 px non plus (normal et Gros texte)',
      [P, P2].every(m => m.debHelp <= 0 && m.debModal <= 0 && m.debPage <= 0 && m.debSum <= 0 && m.debDetail <= 0 && m.debPageD <= 0 && m.debSumD <= 0), js({ P, P2 }));
    const Z = await pg.evaluate(() => {
      const regles = []; for (const f of document.styleSheets) { try { for (const r of f.cssRules) regles.push(r.cssText || ''); } catch (e) {} }
      const avec = sel => regles.some(c => c.indexOf(sel) >= 0 && /env\(safe-area-inset-bottom/.test(c));
      return { aide: avec('#help-content'), detail: avec('#drawer-cnt-body') || avec('#ov-drawer-cnt'), nouv: avec('#ov-whatsnew') };
    });
    t('B-N2REC-AIDES-D05 ⭐ zone sûre : le bas de l\'aide « ? » ET de l\'aide détaillée réserve `env(safe-area-inset-bottom)` (viewport-fit=cover : sans elle, la dernière ligne passe sous le geste d\'accueil)', Z.aide === true && Z.detail === true, js(Z));
  });

  // ═══ AIDES-E. LES COMPTEURS DES THÈMES SUIVENT LA RECHERCHE (retour de recette iPhone du 10/12/2026 : « les compteurs de catégories restent totaux — Séance 17, Programmes 8 — même quand la recherche n'affiche que quelques entrées ») ═══
  /* Règle (GO de Michel du 10/12) : pendant une recherche, le compteur d'un thème dit « ce qui reste / le total » (ex. « 3 / 17 ») ; effacer la recherche rend le TOTAL seul, comme au départ. ⛔ Les titres, les textes et le classement des 96 cartes ne bougent pas. */
  await section('AIDES', 'E', async () => {
    await propre();
    const E = await pg.evaluate(async () => {
      const r = {};
      const frappe = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
      openDrawerContent('help'); await new Promise(r2 => setTimeout(r2, 300));
      const body = document.getElementById('drawer-cnt-body'), q = body.querySelector('input.aide-q');
      const lire = () => [...body.querySelectorAll('details.aide-grp')].map(g => ({ titre: __n((g.querySelector('.aide-gtt') || {}).textContent), cpt: __n((g.querySelector('.aide-n') || {}).textContent), cache: g.hidden, vus: g.querySelectorAll('details.aide-it:not([hidden])').length, total: g.querySelectorAll('details.aide-it').length }));
      r.depart = lire();
      frappe(q, 'recup'); r.recup = lire();
      frappe(q, 'zzqxj'); r.vide = lire();
      frappe(q, ''); r.apres = lire();
      frappe(q, 'RIR'); r.rir = lire();
      frappe(q, 'rir'); r.rirMin = lire();
      frappe(q, '');
      await __fermerDetail();
      return r;
    });
    const total = g => String(g.total);
    t('B-N2REC-AIDES-E01 ⭐ au départ (aucune recherche), chaque thème affiche son TOTAL seul (« 17 », jamais « 17 / 17 »), égal au nombre de ses rubriques', E.depart.length >= 5 && E.depart.every(g => g.cpt === total(g)), js(E.depart.map(g => [g.titre, g.cpt, g.total])));
    const touches = E.recup.filter(g => !g.cache);
    t('B-N2REC-AIDES-E02 ⭐⭐ pendant une recherche (« recup »), chaque thème visible dit ce qui reste SUR le total (« 2 / 6 ») — le compteur ne reste plus égal au total quand le filtre en cache — et le nombre dit est celui des rubriques réellement affichées',
      touches.length > 0 && touches.every(g => g.cpt === g.vus + ' / ' + g.total) && touches.some(g => g.vus < g.total), js(E.recup.map(g => [g.titre, g.cpt, g.vus, g.total, g.cache])));
    t('B-N2REC-AIDES-E03 ⛔ une recherche sans résultat cache tous les thèmes ; aucun compteur n\'annonce un résultat qui n\'existe pas', E.vide.every(g => g.cache === true && g.vus === 0), js(E.vide.map(g => [g.titre, g.cpt, g.cache])));
    t('B-N2REC-AIDES-E04 ⭐⭐ effacer la recherche REND le total seul à chaque thème (« 17 », comme au départ), et la casse ne change pas les compteurs (« RIR » = « rir »)',
      E.apres.every(g => g.cpt === total(g)) && JSON.stringify(E.rir.map(g => g.cpt)) === JSON.stringify(E.rirMin.map(g => g.cpt)) && E.rir.some(g => !g.cache), js({ apres: E.apres.map(g => g.cpt), rir: E.rir.map(g => g.cpt), rirMin: E.rirMin.map(g => g.cpt) }));
  });

  // ═══ NOUV-A. LES 78 NOUVEAUTÉS : TOUTES PRÉSENTES, TOUTES CLASSÉES, TEXTES CONSERVÉS ═══
  await section('NOUV', 'A', async () => {
    await propre();
    const A = await pg.evaluate(async () => {
      localStorage.setItem('ft4_wn_seen', '999');
      openWhatsNewHistory(); await new Promise(r => setTimeout(r, 300));
      const ov = document.getElementById('ov-whatsnew');
      const its = [...ov.querySelectorAll('.wn-it')];
      const src = WHATS_NEW.map(f => __n(f.t) + ' | ' + __txt(f.d));
      const dom = its.map(e => __n(e.querySelector('.wn-t').textContent) + ' | ' + __n(e.querySelector('.wn-full').textContent));
      const r = { ouverte: ov.classList.contains('open'), nbSrc: src.length, nbDom: its.length, sansDoublon: new Set(dom).size === dom.length,
        memes: JSON.stringify(src.slice().sort()) === JSON.stringify(dom.slice().sort()) };
      r.zones = typeof WHATS_NEW_ZONES !== 'undefined' ? WHATS_NEW.filter(f => f.v <= 81 && !WHATS_NEW_ZONES[f.v]).map(f => f.v) : 'absente';
      r.sansZoneDom = its.filter(e => !e.closest('.wn-zone') && !e.closest('.wn-rec')).length;
      r.divers = [...ov.querySelectorAll('.wn-zone')].filter(z => /divers/i.test((z.querySelector('summary') || {}).textContent || '')).length;
      closeWhatsNew();
      return r;
    });
    t('B-N2REC-NOUV-A01 ⭐⭐ CONSERVATION — Menu → Nouveautés présente les 78 annonces, chacune une seule fois, MÊMES titres et MÊMES textes complets (au blanc près) que la source',
      A.ouverte === true && A.nbSrc >= 78 && A.nbDom === A.nbSrc && A.sansDoublon === true && A.memes === true, js(A));
    t('B-N2REC-NOUV-A02 ⭐⭐ les 78 annonces sont CLASSÉES par fonctionnalité (table `WHATS_NEW_ZONES` : aucune annonce sans zone) et aucune ne tombe dans un « Divers » ; chaque annonce est soit dans les récentes, soit dans une zone des archives',
      Array.isArray(A.zones) && A.zones.length === 0 && A.divers === 0 && A.sansZoneDom === 0, js({ zones: A.zones, divers: A.divers, hors: A.sansZoneDom }));
  });

  // ═══ NOUV-B. LES SIX RÉCENTES VISIBLES, LES ARCHIVES REPLIÉES, PLUS DE PAGINATION ═══
  await section('NOUV', 'B', async () => {
    await propre();
    const B = await pg.evaluate(async () => {
      localStorage.setItem('ft4_wn_seen', '999');
      openWhatsNewHistory(); await new Promise(r => setTimeout(r, 300));
      const ov = document.getElementById('ov-whatsnew'), r = {};
      const rec = [...ov.querySelectorAll('.wn-rec .wn-it')];
      const top6 = WHATS_NEW.slice().sort((a, b) => b.v - a.v).slice(0, WHATS_NEW_SHOW_MAX).map(f => __n(f.t));
      r.nbTotal = WHATS_NEW.length; r.recN = rec.length; r.recTitres = rec.map(e => __n(e.querySelector('.wn-t').textContent)); r.top6 = top6;
      r.memeOrdre = JSON.stringify(r.recTitres) === JSON.stringify(top6);
      r.recVisibles = rec.every(e => __vis(e));
      r.recReplies = rec.filter(e => e.open).length;
      const arch = ov.querySelector('details.wn-arch');
      r.arch = !!arch; r.archOuverte = !!arch && arch.open; r.archN = arch ? arch.querySelectorAll('.wn-it').length : -1;
      r.archVisible = arch ? [...arch.querySelectorAll('.wn-it')].some(e => __vis(e)) : null;
      r.zones = arch ? [...arch.querySelectorAll('details.wn-zone')].map(z => __n(z.querySelector('summary').textContent)) : [];
      r.zonesOuvertes = arch ? [...arch.querySelectorAll('details.wn-zone')].filter(z => z.open).length : -1;
      r.archSum = arch ? __n(arch.querySelector('summary').textContent) : '';
      // on déplie : l'archive, puis une zone — alors ses annonces se voient
      if (arch) { arch.querySelector('summary').click(); const z = arch.querySelector('details.wn-zone'); if (z) { z.querySelector('summary').click(); r.apresDeplier = [...z.querySelectorAll('.wn-it')].every(e => __vis(e)) && z.querySelectorAll('.wn-it').length > 0; } }
      // la pagination a disparu
      const dots = document.getElementById('wn-dots'), nx = document.getElementById('wn-next'), pv = document.getElementById('wn-prev');
      r.points = [...ov.querySelectorAll('.ag-dot')].filter(e => __vis(e)).length;
      r.suivantVisible = __vis(nx) || __vis(pv);
      r.texteSur = /\d+\s+sur\s+\d+/.test(ov.innerText || '');
      r.fermer = !!ov.querySelector('.wn-fermer') && __vis(ov.querySelector('.wn-fermer'));
      closeWhatsNew();
      return r;
    });
    t('B-N2REC-NOUV-B01 ⭐⭐ les SIX plus récentes annonces (les 6 plus hauts numéros, la plus récente d\'abord) sont VISIBLES d\'emblée, sans rien déplier', B.recN === 6 && B.memeOrdre === true && B.recVisibles === true, js({ n: B.recN, t: B.recTitres, att: B.top6 }));
    t('B-N2REC-NOUV-B02 ⭐⭐ les 72 autres sont dans un repli « anciennes nouveautés » FERMÉ au départ (invisibles), rangées par fonctionnalité en zones elles aussi fermées ; on déplie l\'archive puis une zone et ses annonces se voient',
      B.arch === true && B.archOuverte === false && B.archN === B.nbTotal - 6 && B.archVisible === false && B.zones.length >= 4 && B.zonesOuvertes === 0 && B.apresDeplier === true && new RegExp(String(B.nbTotal - 6)).test(B.archSum), js({ a: B.arch, o: B.archOuverte, n: B.archN, v: B.archVisible, z: B.zones, zo: B.zonesOuvertes, d: B.apresDeplier, s: B.archSum }));
    t('B-N2REC-NOUV-B03 ⭐⭐ PLUS DE PAGINATION dans Menu → Nouveautés : aucun point de navigation visible, ni « Suivant »/« Précédent », ni « n sur 78 » ; un bouton « Fermer » en bas',
      B.points === 0 && B.suivantVisible === false && B.texteSur === false && B.fermer === true, js({ p: B.points, s: B.suivantVisible, sur: B.texteSur, f: B.fermer }));

    const C = await pg.evaluate(async () => {
      localStorage.setItem('ft4_wn_seen', '79'); localStorage.setItem('ft4_wn_cond', '[]');
      openWhatsNewHistory(); await new Promise(r => setTimeout(r, 300));
      const ov = document.getElementById('ov-whatsnew');
      const rec = [...ov.querySelectorAll('.wn-rec .wn-it')];
      const r = { nouveaux: rec.filter(e => e.querySelector('.wn-new')).map(e => __n(e.querySelector('.wn-t').textContent.replace(/NOUVEAU/i, ''))) };
      r.attendus = WHATS_NEW.filter(f => f.v > 79 && !f.si).sort((a, b) => b.v - a.v).map(f => __n(f.t));
      r.archNouveaux = ov.querySelectorAll('details.wn-arch .wn-new').length;
      // le résumé replié est la 1re phrase, le texte complet n'est jamais perdu : dans une carte récente, l'ouverture montre tout `d`
      const un = rec[0]; r.resume = __n(un.querySelector('.wn-sum').textContent); r.resumeCourt = r.resume.length > 0 && r.resume.length <= 130;
      r.completCache = !__vis(un.querySelector('.wn-full')); un.querySelector('summary').click(); r.completVu = __vis(un.querySelector('.wn-full')); r.resumeMasque = !__vis(un.querySelector('.wn-sum'));
      closeWhatsNew(); localStorage.setItem('ft4_wn_seen', '999');
      return r;
    });
    t('B-N2REC-NOUV-B04 ⭐ la pastille « NOUVEAU » marque les annonces PAS ENCORE VUES (numéro au-dessus du repère `ft4_wn_seen`), et seulement elles — jamais dans les archives',
      JSON.stringify(C.nouveaux) === JSON.stringify(C.attendus) && C.nouveaux.length >= 2 && C.archNouveaux === 0, js(C));
    t('B-N2REC-NOUV-B05 ⭐ une carte récente se lit en une ligne (la 1re phrase, ≤ 130 caractères) ; l\'ouvrir montre le texte complet, sans doublon de la ligne résumée', C.resumeCourt === true && C.completCache === true && C.completVu === true && C.resumeMasque === true, js(C));
  });

  // ═══ NOUV-C. LES MARQUEURS (R15, ft-v633) : CONSULTER N'EST PAS DÉCOUVRIR ; LA POP-UP DE DÉMARRAGE NE CHANGE PAS ═══
  await section('NOUV', 'C', async () => {
    await propre();
    const M = await pg.evaluate(async () => {
      const r = {}, w = ms => new Promise(x => setTimeout(x, ms));
      const garde = () => JSON.stringify([localStorage.getItem('ft4_wn_seen'), localStorage.getItem('ft4_wn_cond'), localStorage.getItem('ft4_whatsnew_v2'), localStorage.getItem('ft4_seen_ft')]);
      localStorage.setItem('ft4_wn_seen', '40'); localStorage.removeItem('ft4_wn_cond');
      S.seenFeatures = (S.seenFeatures || []).filter(id => id !== 'whatsnew-history'); localStorage.setItem('ft4_seen_ft', JSON.stringify(S.seenFeatures));
      const ov = document.getElementById('ov-whatsnew'); const avant = garde();
      // ① la croix
      openWhatsNewHistory(); await w(250); r.ancre = (S.seenFeatures || []).includes('whatsnew-history');
      document.getElementById('wn-close-top').click(); await w(100); r.croixFerme = !ov.classList.contains('open'); r.croixSeen = localStorage.getItem('ft4_wn_seen');
      // ② le bouton « Fermer » du bas
      openWhatsNewHistory(); await w(250); const f = ov.querySelector('.wn-fermer'); if (f) f.click(); await w(100); r.fermerFerme = !ov.classList.contains('open'); r.fermerSeen = localStorage.getItem('ft4_wn_seen');
      // ③ le tap à côté / le glissement (fermeture officielle des surcouches)
      openWhatsNewHistory(); await w(250); _closeOverlayProper(ov); await w(100); r.cotéFerme = !ov.classList.contains('open'); r.coteSeen = localStorage.getItem('ft4_wn_seen');
      // ④ le retour (Android)
      openWhatsNewHistory(); await w(250); window.dispatchEvent(new PopStateEvent('popstate')); await w(150); r.retourFerme = !ov.classList.contains('open'); r.retourSeen = localStorage.getItem('ft4_wn_seen');
      r.cond = localStorage.getItem('ft4_wn_cond'); r.v2 = localStorage.getItem('ft4_whatsnew_v2');
      return r;
    });
    t('B-N2REC-NOUV-C01 ⛔⛔ R15 / ft-v633 « consulter n\'est pas découvrir » — fermer l\'historique par la croix, par « Fermer », par le tap à côté ou par le bouton retour ne change PAS le repère `ft4_wn_seen` (ni `ft4_wn_cond`, ni `ft4_whatsnew_v2`) ; chaque porte ferme bien l\'écran',
      M.croixFerme && M.fermerFerme && M.cotéFerme && M.retourFerme && M.croixSeen === '40' && M.fermerSeen === '40' && M.coteSeen === '40' && M.retourSeen === '40' && M.cond === null && M.v2 === null, js(M));
    t('B-N2REC-NOUV-C02 ⭐ … mais ouvrir l\'historique marque toujours la ligne « Nouveautés » du Menu comme vue (le point rouge de la ligne s\'éteint : `_markAnchorSeen`)', M.ancre === true, js(M));

    const S0 = await pg.evaluate(async () => {
      const w = ms => new Promise(x => setTimeout(x, ms)), r = {};
      const ov = document.getElementById('ov-whatsnew');
      // le démarrage : 6 nouveautés non vues → UN carrousel (une carte par écran, 6 points, Suivant, Passer) ; on a d'abord ouvert l'historique (aucune fuite de mise en page)
      openWhatsNewHistory(); await w(250); closeWhatsNew();
      localStorage.setItem('ft4_wn_seen', '75'); localStorage.removeItem('ft4_wn_cond');
      showWhatsNew(); await w(250);
      r.ouverte = ov.classList.contains('open'); r.items = (typeof _wnItems !== 'undefined' ? _wnItems : []).map(f => f.v);
      r.carte = !!document.querySelector('#whatsnew-list .sw-feat') && __vis(document.querySelector('#whatsnew-list .sw-feat'));
      r.points = document.querySelectorAll('#wn-dots .ag-dot').length; r.pointsVisibles = [...document.querySelectorAll('#wn-dots .ag-dot')].filter(__vis).length;
      r.suivant = __n((document.getElementById('wn-next') || {}).textContent); r.passer = __vis(document.getElementById('wn-skip')); r.titre = __n((document.getElementById('whatsnew-title') || {}).textContent);
      r.listeCachee = !ov.querySelector('.wn-it') || [...ov.querySelectorAll('.wn-it')].every(e => !__vis(e));
      closeWhatsNew(); r.vu = localStorage.getItem('ft4_wn_seen'); r.max = String(WHATS_NEW_MAX);
      localStorage.setItem('ft4_wn_seen', '999');
      return r;
    });
    t('B-N2REC-NOUV-C03 ⭐⭐ LA POP-UP DE DÉMARRAGE NE CHANGE PAS (même après avoir ouvert l\'historique) : 6 cartes non vues (v76 → v81), UNE par écran, 6 points, « Suivant → », « Passer » visible, titre « Quoi de neuf ? » — et la fermer POSE toujours le repère (`ft4_wn_seen` = le plus haut numéro)',
      S0.ouverte && S0.items.length === 6 && S0.carte && S0.points === 6 && S0.pointsVisibles === 6 && /Suivant/.test(S0.suivant) && S0.passer === true && /Quoi de neuf/.test(S0.titre) && S0.listeCachee && S0.vu === S0.max, js(S0));
    const E = await pg.evaluate(() => ({ closer: _OVERLAY_CLOSERS['ov-whatsnew'], porte: (document.getElementById('menu-row-whatsnew') || {}).getAttribute && document.getElementById('menu-row-whatsnew').getAttribute('onclick') }));
    t('B-N2REC-NOUV-C04 ⛔ R15 — le chemin de fermeture officiel de l\'écran reste `closeWhatsNew`, et la ligne « Nouveautés » du Menu mène toujours à `openWhatsNewHistory`', E.closer === 'closeWhatsNew' && /openWhatsNewHistory/.test(E.porte || ''), js(E));
    const P = await pg.evaluate(async () => {
      const w = ms => new Promise(x => setTimeout(x, ms)); const ov = document.getElementById('ov-whatsnew');
      const avant = __cles();
      openDrawerContent('about'); await w(150); await __fermerDetail();
      const av2 = __cles();
      const ligne = document.getElementById('menu-row-whatsnew'); ligne.click(); await w(300);
      const r = { porteOuvre: ov.classList.contains('open'), n: ov.querySelectorAll('.wn-it').length, attendu: WHATS_NEW.length };
      ov.querySelectorAll('summary').forEach((s, i) => { if (i < 10) s.click(); });
      document.getElementById('wn-close-top').click(); await w(100);
      return r;
    });
    t('B-N2REC-NOUV-C05 ⭐ la ligne « Nouveautés » du Menu, touchée pour de vrai, ouvre la liste rangée (toutes les annonces)', P.porteOuvre === true && P.n === P.attendu, js(P));
    const K = await neuf(p2 => p2.evaluate(async () => {
      const w = ms => new Promise(x => setTimeout(x, ms)); const ov = document.getElementById('ov-whatsnew');
      localStorage.setItem('ft4_wn_seen', '999'); S.seenFeatures = (S.seenFeatures || []); localStorage.setItem('ft4_seen_ft', JSON.stringify(S.seenFeatures));
      /* `ft4_seen_ft` (la ligne « Nouveautés » du Menu marquée vue, `_markAnchorSeen`) change À L'OUVERTURE : c'est le mécanisme acquis (NOUV-C02), pas une donnée de plus. Tout le reste doit être identique, clé pour clé. */
      const lu = () => JSON.stringify(JSON.parse(__cles()).filter(x => x[0] !== 'ft4_seen_ft'));
      const avant = lu();
      openWhatsNewHistory(); await w(250);
      ov.querySelectorAll('summary').forEach(s => s.click()); ov.querySelectorAll('summary').forEach(s => s.click());
      closeWhatsNew(); await w(100);
      return { memes: avant === lu() };
    }));
    t('B-N2REC-NOUV-C06 ⛔⛔ règle d\'or 17 — ouvrir l\'historique, tout déplier, tout replier, fermer : AUCUNE clé de stockage créée, changée ni effacée (0 donnée persistée)', K.memes === true, '');
    t('B-N2REC-NOUV-C07 ⛔ aucune erreur de page dans les nouveautés', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ NOUV-D. GROS TEXTE · DÉBORDEMENT · ZONE SÛRE ═══
  await section('NOUV', 'D', async () => {
    await propre();
    const mesure = () => pg.evaluate(async () => {
      localStorage.setItem('ft4_wn_seen', '999');
      const fs = e => e ? parseFloat(getComputedStyle(e).fontSize) : 0;
      openWhatsNewHistory(); await new Promise(r => setTimeout(r, 300));
      const ov = document.getElementById('ov-whatsnew'), m = ov.querySelector('.modal'), r = {};
      ov.querySelectorAll('details').forEach(d => d.open = true);
      r.titre = fs(ov.querySelector('.wn-rec .wn-t b')); r.corps = fs(ov.querySelector('.wn-full')); r.zone = fs(ov.querySelector('.wn-zone > summary'));
      r.sumH = ov.querySelector('.wn-arch > summary').getBoundingClientRect().height; r.zoneH = ov.querySelector('.wn-zone > summary').getBoundingClientRect().height;
      r.debModal = m.scrollWidth - m.clientWidth; r.debPage = document.documentElement.scrollWidth - window.innerWidth;
      r.debListe = Math.max(0, ...[...ov.querySelectorAll('.wn-it, .wn-zone, .wn-arch')].map(e => e.scrollWidth - e.clientWidth));
      r.debSum = Math.max(0, ...[...ov.querySelectorAll('summary')].map(s => s.scrollWidth - s.clientWidth));
      const bt = m.getBoundingClientRect(); r.dedans = bt.bottom <= window.innerHeight + 1 && bt.top >= 0; r.fermerVu = __vis(ov.querySelector('.wn-fermer'));
      closeWhatsNew();
      return r;
    });
    const N = await mesure();
    await pg.evaluate(() => { S.a11y = true; _applyA11y(); });
    const L = await mesure();
    await pg.setViewportSize({ width: 320, height: 568 }); await pg.waitForTimeout(250);
    const P2 = await mesure();
    await pg.evaluate(() => { S.a11y = false; _applyA11y(); }); await pg.waitForTimeout(150);
    const P = await mesure();
    await pg.setViewportSize({ width: 390, height: 844 }); await propre();
    t('B-N2REC-NOUV-D01 ⭐⭐ affichage normal : titres ≥ 15 px, texte ≥ 14 px, lignes de repli d\'au moins 44 px de haut, le bouton « Fermer » reste à l\'écran',
      N.titre >= 15 && N.corps >= 14 && N.sumH >= 44 && N.zoneH >= 44 && N.fermerVu === true && N.dedans === true, js(N));
    t('B-N2REC-NOUV-D02 ⭐⭐ mode « Gros texte » (a11y-lv) : les nouveautés GROSSISSENT (titres ≥ 18 px, texte ≥ 17 px, titres de zone ≥ 17 px) — avant, `.sw-feat small` restait à 13,5 px',
      L.titre >= 18 && L.corps >= 17 && L.zone >= 17 && L.titre > N.titre && L.corps > N.corps && L.fermerVu === true, js({ N: { t: N.titre, c: N.corps }, L }));
    t('B-N2REC-NOUV-D03 ⭐⭐ aucun DÉBORDEMENT HORIZONTAL (390 puis 320 px, normal et Gros texte), tout déplié — et le bouton « Fermer » reste à l\'écran, feuille entière dans la fenêtre',
      [N, L, P, P2].every(m => m.debModal <= 0 && m.debPage <= 0 && m.debListe <= 0 && m.debSum <= 0 && m.fermerVu === true && m.dedans === true), js({ N, L, P, P2 }));
    const Z = await pg.evaluate(() => { const rg = []; for (const f of document.styleSheets) { try { for (const r of f.cssRules) rg.push(r.cssText || ''); } catch (e) {} } return rg.some(c => c.indexOf('#ov-whatsnew') >= 0 && /env\(safe-area-inset-bottom/.test(c)); });
    t('B-N2REC-NOUV-D04 ⭐ zone sûre : la feuille des nouveautés réserve `env(safe-area-inset-bottom)` sous le bouton « Fermer »', Z === true, '');
  });
};
