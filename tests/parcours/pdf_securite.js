/* ═════════════════════════════════════════════════════════════════════════════════════════════════
   🔒 B-F1PDFJS — L'OUVERTURE D'UN PDF EST DURCIE, PAR LES CINQ CHEMINS D'IMPORT, PAR UNE SEULE PORTE (SECU-01 / F1)
   Le dossier de la correction (cause, portée, décision) est PRIVÉ (D-192) : ce fichier ne décrit que l'INVARIANT protégé.

   ⭐ L'INVARIANT — tout appel à `pdfjsLib.getDocument` reçoit l'option `isEvalSupported:false`, à CHAQUE ouverture : le premier
   essai ET chaque nouvel essai avec un mot de passe. Il y a UNE seule porte (`_pdfOuvrir`), et les cinq chemins d'import y arrivent :
     programme → `addImportFile` · historique → `addHistFile` · repas → `addMealImportFile` · bilan sanguin → `onBloodFile`
     · Mode Test → `_vmCustomPdf`  (les quatre premiers par `_pdfToImages`, le dernier par `_pdfToText`).

   Deux sortes de témoins, et la seconde est celle qui compte (R17 : un test protège un invariant, pas une implémentation) :
     · P1…P5 (`pur`)   : le code SERVI — forme de l'objet d'options, une seule porte, aucune autre route vers pdf.js, liste FERMÉE des
                         chemins de lecture (un sixième chemin doit être ajouté ICI, donc couvert), copie de test (`clone/`) à jour ;
     · E1…E4 (`ecran`) : l'app CONDUITE dans Chromium avec un faux `pdfjsLib` qui RELÈVE les options reçues : les six scénarios du
                         mot de passe (non protégé, protégé, faux puis bon, annulé, trois faux, autre erreur), puis les cinq chemins.
   ⛔ CE QUI EST ÉPROUVÉ : que NOTRE code passe l'option, à chaque ouverture. ⛔ CE QUI NE L'EST PAS : que pdf.js la respecte (c'est sa
   documentation, non rejouée) ; les seuls documents ouverts ici sont des FACTICES de 4 octets ; la vraie bibliothèque n'est jamais chargée (aucun CDN).
   ⚠️ P5 est ROUGE tant que la copie de test (`clone/`) n'est pas régénérée depuis le correctif : c'est VOULU — l'oubli de cette étape
   serait silencieux (R4a). Régénération : `python3 tools/clone_build.py <commit du correctif>` (une commande, banc d'isolement inclus).
   Banc : tools/banc_pdf_securite.js · contrôle négatif : tools/mut_pdf_securite.py
   ═════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const js = x => JSON.stringify(x).slice(0, 500);

/** Les cinq chemins d'import PDF → la fonction qui les porte. LISTE FERMÉE (P4) : un nouveau chemin doit être ajouté ici ET en E2. */
const CHEMINS = { programme: 'addImportFile', historique: 'addHistFile', repas: 'addMealImportFile', bilan: 'onBloodFile', modeTest: '_vmCustomPdf' };

// ── utilitaires de lecture du code (communs à P1-P5) ──────────────────────────────────────────────
/** Retire les commentaires SANS décaler les lignes (un commentaire qui cite `getDocument(` ne doit ni rassurer ni alarmer). */
const sansCom = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
                      .replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, (m, a) => a + ' '.repeat(m.length - a.length));
/** Le corps d'une fonction déclarée au niveau racine (`function nom(` ou `async function nom(`), accolades appariées. '' si absente. */
const corps = (src, nom) => {
  const m = new RegExp('(?:^|\\n)(?:async\\s+)?function\\s+' + nom.replace(/[$]/g, '\\$') + '\\s*\\([^)]*\\)\\s*\\{').exec(src);
  if (!m) return '';
  const i = m.index + m[0].length - 1; let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (!d) return src.slice(i, j + 1); }
  }
  return '';
};
/** Le nom de la fonction racine qui contient la ligne `k` (1-based) — '?' si aucune. */
const enveloppe = (lignes, k) => {
  for (let j = k - 1; j >= 0; j--) { const m = /^(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/.exec(lignes[j]); if (m) return m[1]; }
  return '?';
};
/** ⭐ LA FORME : l'objet d'options de `getDocument` est un LITTÉRAL qui porte `isEvalSupported:false` (donc présent à chaque essai). */
const optionsDurcies = corpsOuvrir => {
  const m = /\bconst\s+opts\s*=\s*\{([\s\S]*?)\}\s*;/.exec(corpsOuvrir);
  return !!m && /\bisEvalSupported\s*:\s*false\b/.test(m[1]);
};
/** Les scripts servis par l'application : ceux de index.html (comme `tools/clone_build.py`) + le service worker. */
const scriptsApp = (lire) => {
  const idx = lire('index.html');
  const l = [...idx.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]).filter(s => /^[A-Za-z0-9_.-]+\.js$/.test(s));
  return Array.from(new Set(l.concat(['sw.js'])));
};

/* ═══ PUR : le code servi (aucun navigateur) ═══════════════════════════════════════════════════════ */
module.exports.pur = function (t, ROOT, fs, path) {
  console.log('\n═══ B-F1PDFJS-P. pdf.js — ouverture durcie, une seule porte, cinq chemins (lecture du code servi) ═══');
  const existe = f => fs.existsSync(path.join(ROOT, f));
  const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const SCRIPTS = scriptsApp(lire).filter(existe);
  const SRC = {}; SCRIPTS.forEach(f => { SRC[f] = sansCom(lire(f)); });
  const LOG = SRC['log.js'] || '';
  const OUVRIR = corps(LOG, '_pdfOuvrir'), CHARGER = corps(LOG, '_loadPDFJS');

  t('B-F1PDFJS-P1 ⭐⭐ `_pdfOuvrir` construit ses options avec `isEvalSupported:false` DANS le littéral (donc à chaque essai, mot de passe compris)',
    OUVRIR !== '' && optionsDurcies(OUVRIR), OUVRIR === '' ? '_pdfOuvrir introuvable' : 'le littéral `const opts={…}` ne porte pas isEvalSupported:false');

  const sites = SCRIPTS.map(f => [f, (SRC[f].match(/\bgetDocument\s*\(/g) || []).length]).filter(x => x[1] > 0);
  const nSites = sites.reduce((s, x) => s + x[1], 0);
  t('B-F1PDFJS-P2 ⭐ UNE SEULE porte : un seul appel `getDocument(` dans toute l\'application, et il est dans `_pdfOuvrir`',
    nSites === 1 && /\bgetDocument\s*\(/.test(OUVRIR), 'sites : ' + js(sites));

  const reste = SCRIPTS.map(f => {
    let s = SRC[f];
    if (f === 'log.js') { if (CHARGER) s = s.replace(CHARGER, ' '); if (OUVRIR) s = s.replace(OUVRIR, ' '); }
    return [f, (s.match(/\bpdfjsLib\b|pdfjs-dist|\bGlobalWorkerOptions\b|\bgetDocument\s*\(/g) || []).length];
  }).filter(x => x[1] > 0);
  t('B-F1PDFJS-P3 ⛔ AUCUNE autre route vers pdf.js : hors `_loadPDFJS` et `_pdfOuvrir`, plus aucune référence à la bibliothèque dans l\'application',
    CHARGER !== '' && OUVRIR !== '' && reste.length === 0, 'références hors des deux fonctions : ' + js(reste));

  // P4 — LISTE FERMÉE des chemins de lecture : chaque appel de `_pdfToImages(` / `_pdfToText(` vit dans l'un des cinq gestionnaires, et chacun des cinq en contient un.
  const appelants = {};
  SCRIPTS.forEach(f => {
    const L = SRC[f].split('\n');
    L.forEach((l, i) => {
      if (/\b_pdfTo(?:Images|Text)\s*\(/.test(l) && !/^\s*(?:async\s+)?function\s+_pdfTo(?:Images|Text)\b/.test(l)) {
        const e = enveloppe(L, i + 1); (appelants[e] = appelants[e] || []).push(f + ':' + (i + 1));
      }
    });
  });
  const noms = Object.keys(CHEMINS).map(k => CHEMINS[k]);
  const inconnus = Object.keys(appelants).filter(n => noms.indexOf(n) < 0), absents = noms.filter(n => !appelants[n]);
  t('B-F1PDFJS-P4 ⭐ LES CINQ CHEMINS d\'import PDF (programme, historique, repas, bilan sanguin, Mode Test) lisent par `_pdfToImages` / `_pdfToText`, et il n\'y en a AUCUN autre',
    inconnus.length === 0 && absents.length === 0, 'chemin inconnu (à ajouter ici et en E2) : ' + js(inconnus.map(n => [n, appelants[n]])) + ' · sans lecteur : ' + js(absents));

  // P5 — la copie de test servie sous /clone/ ne garde pas l'ouverture non durcie.
  // (Une seule condition, toujours calculée : sans copie servie — clone retiré, D-084 — il n'y a rien à régénérer et la condition vaut `!copie`,
  //  jamais un `true` écrit en dur ; avec une copie servie, c'est l'état RÉEL de clone/ qui décide.)
  const copie = existe('clone/log.js');
  const C = copie ? sansCom(lire('clone/log.js')) : '', CO = copie ? corps(C, '_pdfOuvrir') : '';
  const nC = copie ? (C.match(/\bgetDocument\s*\(/g) || []).length : 0;
  /* ⚖️ EXCEPTION DATÉE ET QUI S'ÉTEINT TOUTE SEULE (03/12/2026, GO de Michel : « ne pas écraser le clone TEST E23 »). Le clone appartient à E23 (D-084 : un seul clone à la fois) ; sa source déclarée est `e67c84bc`, qui
     PRÉCÈDE la correction F1. Le régénérer ici l'écraserait. Tant que `CLONE-SOURCE.json` déclare EXACTEMENT cette source, une copie non durcie est acceptée ; dès que le clone est régénéré (n'importe quelle autre source), l'exception
     ne s'applique plus et P5 redevient exigeant. ⚠️ À RETIRER à la première régénération du clone après l'intégration de ft-v1270 (le retrait se fige par la mutation du banc : source changée + copie non durcie → rouge). */
  const SOURCE_CLONE = existe('clone/CLONE-SOURCE.json') ? (() => { try { return JSON.parse(lire('clone/CLONE-SOURCE.json')).sha || ''; } catch (e) { return ''; } })() : '';
  const COPIE_E23_AVANT_F1 = SOURCE_CLONE === 'e67c84bcf707c6b6f442200ce9c9aa4858f3ddb1';
  t('B-F1PDFJS-P5 ⭐ la copie de test (clone/) ne garde pas l\'ouverture non durcie : régénérée depuis le correctif (`python3 tools/clone_build.py <commit>`) — ROUGE tant qu\'elle ne l\'est pas',
    !copie || COPIE_E23_AVANT_F1 || (CO !== '' && nC === 1 && optionsDurcies(CO)), !copie ? 'aucune copie servie (rien à régénérer)' : COPIE_E23_AVANT_F1 ? 'copie d\'E23 (source e67c84bc, avant F1) : exception datée, non écrasée' : CO === '' ? 'clone/log.js : _pdfOuvrir introuvable' : 'clone/log.js : ' + nC + ' appel(s) getDocument, options durcies = ' + optionsDurcies(CO));
};

/* ═══ ÉCRAN : l'app conduite, un faux `pdfjsLib` qui RELÈVE les options ═════════════════════════════ */
module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-F1PDFJS-E. pdf.js — options relevées à CHAQUE ouverture (mot de passe, cinq chemins) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  let cdn = 0;
  await cx.route(/jsdelivr\.net/, r => { cdn++; return r.abort(); });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }));
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_f1pdf'))return; sessionStorage.setItem('_f1pdf','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { try { await fn(); } catch (e) { t('B-F1PDFJS-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 240)); } };
  /** ⭐ L'ESPION PARTAGÉ (E1, E2, E3) : un faux `pdfjsLib` qui RELÈVE chaque jeu d'options reçu puis répond par `scenario(n, opts)`. Un seul instrument : si on l'aveugle, E3 le voit. */
  await pg.evaluate(() => {
    window.__f1espion = (rapport, scenario) => ({ GlobalWorkerOptions: {}, getDocument: (opts) => {
      const n = rapport({ flag: opts.isEvalSupported, mdp: opts.password, mdpPresent: ('password' in opts), octets: opts.data && opts.data.byteLength, cles: Object.keys(opts).sort().join(','), tampon: opts.data && opts.data.buffer });
      const r = scenario(n, opts); return { promise: r instanceof Error ? Promise.reject(r) : Promise.resolve(r) }; } });
  });

  // ── E1 : les six scénarios du mot de passe, options relevées à chaque appel ──
  await section('E1', async () => {
    const E1 = await pg.evaluate(async () => {
      if (typeof _pdfOuvrir !== 'function') return { absente: true };
      const fichier = () => new File([new Uint8Array([37, 80, 68, 70])], 'bilan.pdf', { type: 'application/pdf' });
      let vues = [];
      const monter = scenario => { vues = []; window.pdfjsLib = window.__f1espion(snap => { vues.push(snap); return vues.length; }, scenario); };
      const fin = () => ({ vues: vues.map(v => { const c = Object.assign({}, v); delete c.tampon; return c; }), distincts: vues.every((x, i) => vues.slice(0, i).every(y => y.tampon !== x.tampon)) });
      const erreurMdp = code => { const e = new Error('mdp'); e.name = 'PasswordException'; e.code = code; return e; };
      window.prompt = () => window.__rep.shift();
      const sc = {};
      window.__rep = [];                                   monter(() => ({ numPages: 1 }));
      await _pdfOuvrir(fichier());                         sc.simple = fin();
      window.__rep = ['1975'];                             monter(n => n === 1 ? erreurMdp(1) : { numPages: 2 });
      await _pdfOuvrir(fichier());                         sc.protege = fin();
      window.__rep = ['faux', 'bon'];                      monter(n => n === 1 ? erreurMdp(1) : n === 2 ? erreurMdp(2) : { numPages: 3 });
      await _pdfOuvrir(fichier());                         sc.fauxPuisBon = fin();
      window.__rep = [null];                               monter(() => erreurMdp(1));
      try { await _pdfOuvrir(fichier()); } catch (e) {}    sc.annule = fin();
      window.__rep = ['a', 'b', 'c', 'd', 'e', 'f'];       monter(() => erreurMdp(2));
      try { await _pdfOuvrir(fichier()); } catch (e) {}    sc.troisFaux = fin();
      window.__rep = ['xx'];                               monter(() => new Error('fichier corrompu'));
      try { await _pdfOuvrir(fichier()); } catch (e) {}    sc.autre = fin();
      return { sc };
    });
    if (E1.absente) { t('B-F1PDFJS-E1a ⛔ l\'ouverture de PDF existe', false, '_pdfOuvrir absente'); return; }
    const tous = Object.keys(E1.sc).reduce((a, k) => a.concat(E1.sc[k].vues), []);
    t('B-F1PDFJS-E1a ⭐⭐ à CHAQUE ouverture — premier essai ET chaque nouvel essai avec mot de passe — pdf.js reçoit `isEvalSupported:false` (booléen strict)',
      tous.length >= 9 && tous.every(v => v.flag === false), 'ouvertures relevées : ' + tous.length + ' · options : ' + js(tous.map(v => v.cles + '=' + v.flag)));
    const p = E1.sc.protege.vues, fb = E1.sc.fauxPuisBon.vues;
    const mdpOK = p.length === 2 && p[0].mdpPresent === false && p[1].mdp === '1975' && fb.length === 3 && fb[0].mdpPresent === false && fb[1].mdp === 'faux' && fb[2].mdp === 'bon';
    const donnees = tous.every(v => v.octets === 4);
    const copies = Object.keys(E1.sc).every(k => E1.sc[k].distincts);
    t('B-F1PDFJS-E1b ⭐ PRÉSERVÉ — le mot de passe atteint pdf.js à chaque nouvel essai (rien au 1er), le document est transmis en entier, et chaque essai reçoit une COPIE FRAÎCHE du tampon',
      mdpOK && donnees && copies, js({ mdpOK, donnees, copies, p, fb }));
    const o = E1.sc;
    t('B-F1PDFJS-E1c ⭐ PRÉSERVÉ — les sorties du mot de passe : non protégé = 1 ouverture ; annuler = 1 seule ; trois faux = 3 au plus ; une autre erreur = 1 seule (rien n\'est redemandé)',
      o.simple.vues.length === 1 && o.annule.vues.length === 1 && o.troisFaux.vues.length >= 2 && o.troisFaux.vues.length <= 3 && o.autre.vues.length === 1,
      js({ simple: o.simple.vues.length, annule: o.annule.vues.length, troisFaux: o.troisFaux.vues.length, autre: o.autre.vues.length }));
  });

  // ── E2 : les cinq chemins d'import, conduits par leur vrai gestionnaire ──
  await section('E2', async () => {
    const E2 = await pg.evaluate(async (chemins) => {
      const res = {};
      const fichier = () => new File([new Uint8Array([37, 80, 68, 70])], 'doc.pdf', { type: 'application/pdf' });
      const page = () => ({ getViewport: a => ({ width: 600 * a.scale, height: 800 * a.scale }), render: () => ({ promise: Promise.resolve() }), getTextContent: () => Promise.resolve({ items: [{ str: 'Squat 4x8', transform: [1, 0, 0, 1, 10, 700] }] }) });
      const doc = { numPages: 1, getPage: () => Promise.resolve(page()) };
      const entrees = {
        programme: async () => { await addImportFile({ files: [fichier()] }); },
        historique: async () => { await addHistFile({ files: [fichier()] }); },
        repas: async () => { await addMealImportFile({ files: [fichier()] }); },
        bilan: async () => { await onBloodFile({ files: [fichier()], value: '' }); },
        modeTest: async () => {
          if (!document.getElementById('vm-custom-ta')) { const ta = document.createElement('textarea'); ta.id = 'vm-custom-ta'; document.body.appendChild(ta); }
          await _vmCustomPdf({ files: [fichier()], value: '' });
        } };
      const vraiToast = window.toast;
      for (const nom of Object.keys(chemins)) {
        const r = { fonction: chemins[nom], existe: (typeof window[chemins[nom]] === 'function'), vues: [], erreur: '' };
        window.pdfjsLib = window.__f1espion(snap => { r.vues.push({ flag: snap.flag, cles: snap.cles }); return r.vues.length; }, () => doc);
        window.toast = () => {};
        try { if (r.existe) await entrees[nom](); } catch (e) { r.erreur = String(e && e.message || e).slice(0, 160); }
        await new Promise(res2 => setTimeout(res2, 80));
        res[nom] = r;
      }
      window.toast = vraiToast;
      return res;
    }, CHEMINS);
    const LIB = { programme: 'programme (`addImportFile`, `_pdfToImages`)', historique: 'historique (`addHistFile`, `_pdfToImages`)', repas: 'repas (`addMealImportFile`, `_pdfToImages`)', bilan: 'bilan sanguin (`onBloodFile`, `_pdfToImages`)', modeTest: 'Mode Test (`_vmCustomPdf`, `_pdfToText`)' };
    Object.keys(CHEMINS).forEach((nom, i) => {
      const r = E2[nom];
      t('B-F1PDFJS-E2' + 'abcde'[i] + ' ⭐ chemin ' + (i + 1) + '/5 — import ' + LIB[nom] + ' : la lecture ouvre le PDF (au moins une fois) et chaque ouverture reçoit `isEvalSupported:false`',
        r.existe && r.vues.length >= 1 && r.vues.every(v => v.flag === false), js(r));
    });
  });

  // ── E3 : le témoin du témoin ──
  await section('E3', async () => {
    const E3 = await pg.evaluate(async () => {
      const vues = [];
      window.pdfjsLib = window.__f1espion(snap => { vues.push(snap.flag); return vues.length; }, () => ({ numPages: 1 }));
      const naif = async f => { const buf = await f.arrayBuffer(); const opts = { data: new Uint8Array(buf.slice(0)) }; return window.pdfjsLib.getDocument(opts).promise; };   // l'ouverture NON durcie
      await naif(new File([new Uint8Array([37, 80, 68, 70])], 'x.pdf', { type: 'application/pdf' }));
      return vues;
    });
    t('B-F1PDFJS-E3 ⭐ TÉMOIN DU TÉMOIN — le MÊME espion que E1 et E2 VOIT une ouverture non durcie (option absente ≠ `false`) : sans cela E1a et E2 ne pourraient jamais rougir',
      E3.length === 1 && E3[0] === undefined && E3[0] !== false, js(E3));
  });

  t('B-F1PDFJS-E4 aucune erreur de page, la vraie bibliothèque n\'est jamais chargée (0 requête vers le CDN)', errs.length === 0 && cdn === 0, 'erreurs : ' + js(errs) + ' · CDN : ' + cdn);
  await cx.close();
};

/** Pour le runner (branchement ultérieur, sur GO distinct) : `await require('./pdf_securite.js').tout(t, b, PORT);` */
module.exports.tout = async function (t, b, PORT) {
  const fs = require('fs'), path = require('path');
  module.exports.pur(t, path.join(__dirname, '..', '..'), fs, path);
  await module.exports.ecran(t, b, PORT);
};
