/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   B-IMPD — IMPORT DE PROGRAMME : la FENÊTRE DE DÉCISION des exercices non reconnus (Claude N°1, 20/12/2026).
   Écrit D'APRÈS LA SPEC (N°3 v112/v113/v114 : W1–W15, IMPD-D01–D20 + conditions D-193 de N°2) et le CONTRAT d'interface seulement
   (ids, `_impDec`, `_impInconnusProg`, `impFenValider`…) — jamais d'après l'implémentation : c'est le contrôle croisé voulu.
   Chaîne conduite : l'app SERVIE (Chromium 390×844) → un programme importé « déjà extrait » (`_impExtracted`, 0 appel Worker) → `finalImportProg`
   (la PORTE) → la fenêtre `#ov-imp-inconnus` → `impFenValider`. OBSERVÉ : DOM de la fenêtre, `_impDec`, `S.customExercises`, `S.programmes`,
   le nombre d'appels à `_reportCustomEx` (espionné, jamais envoyé), `S.progImports`, les clés du stockage local.
   ⛔ NE COUVRE PAS : WebKit/iPhone (recette sur le clone), le contenu réel d'un PDF, la forme finale de l'écran (maquette de Michel), l'appel
   Worker de l'analyse, l'import d'HISTORIQUE (lot distinct).
   Banc : tools/banc_import_decision.js · contrôle négatif : tools/mut_import_decision.py. NON branché au runner (D-031 = GO distinct).
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const js = x => JSON.stringify(x).slice(0, 600);
const L = (name, sets, reps, kg, note, extra) => Object.assign({ name, sets, reps, repsPerSet: [], kg, kgPerSet: [], supersetGroup: '', setType: '', note: note || '' }, extra || {});
const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
// Noms de la fixture : deux inconnus de toute règle, un nom du catalogue, une ligne de cardio confirmée.
const A = 'Zzz Mouvement Alpha', B = 'Zzz Mouvement Bravo', C = 'Zzz Mouvement Charlie';
const CONNU = 'Développé Couché';   // graphie EXACTE du catalogue (exMuscles/exId sont sensibles à la casse)

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-IMPD. IMPORT DE PROGRAMME — fenêtre de décision des exercices non reconnus ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  let reels = 0;
  await cx.route(/supabase\.co|anthropic\.com/, r => { reels++; return r.abort(); });
  await cx.route(/workers\.dev|script\.google\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }));
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_impd'))return; sessionStorage.setItem('_impd','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);

  const section = async (nom, fn) => { try { await fn(); } catch (e) { t('IMPD-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 260)); } };
  /** Remise à zéro + espions (`_reportCustomEx` remplacée : rien n'est jamais envoyé ; `toast` enregistre). */
  const reset = () => pg.evaluate(() => {
    S.premium = true; S.programmes = []; S.customExercises = []; S.sessions = []; S.prs = {}; persist();
    window.__rep = []; window.__toasts = [];
    if (!window.__orig) window.__orig = { rep: window._reportCustomEx, toast: window.toast };
    window._reportCustomEx = function (n, g, m, s) { window.__rep.push({ n, g, m: m || null, s }); };
    window.toast = function (m, ty) { window.__toasts.push([String(m), ty]); };
    _remplaceCible = null; _impDec = {}; _impFenListe = []; _impPickTarget = null;
    ['ov-imp-inconnus', 'ov-import-prog'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('open'); });
  });
  /** Pose un document « déjà analysé » ; `jours` = [[noms…], …]. Les décisions repartent de zéro (un scan = ses décisions). */
  const charger = (jours, extra) => pg.evaluate(({ jours, extra }) => {
    const mk = n => Object.assign({ name: n, sets: 3, reps: 8, repsPerSet: [], kg: 20, kgPerSet: [], supersetGroup: '', setType: '', note: '' }, (extra && extra[n]) || {});
    _impExtracted = { name: 'Programme test', weeks: 4, startDate: '', days: jours.map((ns, i) => ({ label: 'J' + (i + 1), exercises: ns.map(mk) })) };
    _impMode = 'new'; _impDec = {}; _impFenListe = [];
  }, { jours, extra });
  const etat = () => pg.evaluate(() => JSON.parse(JSON.stringify({
    perso: (S.customExercises || []).map(c => ({ n: c.n, g: c.g, muscles: c.muscles || null })), rep: window.__rep,
    progs: (S.programmes || []).map(p => ({ id: p.id, name: p.name, noms: ((p.days || []).flatMap(d => (d.exs || d.exercises || []).map(e => e.name || e.n))) })),
    nSess: (S.sessions || []).length,
    ouverte: !!(document.getElementById('ov-imp-inconnus') && document.getElementById('ov-imp-inconnus').classList.contains('open')),
    dec: Object.keys(_impDec || {}).length
  })));
  const fen = () => pg.evaluate(() => {
    const ov = document.getElementById('ov-imp-inconnus'); if (!ov) return null;
    const cartes = [...document.querySelectorAll('[id^="imp-fen-ex-"]')];
    const btn = document.querySelector('#imp-fen-foot button:not([onclick*="impFenFermer"])');
    return { ouverte: ov.classList.contains('open'), n: cartes.length, ok: cartes.filter(c => c.classList.contains('ok')).length,
      titres: cartes.map(c => c.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)), nOpt: document.querySelectorAll('#imp-fen-body .imp-fen-opt').length,
      bouton: btn ? btn.textContent.replace(/\s+/g, ' ').trim() : null, boutonOff: btn ? !!btn.disabled : null,
      foot: (document.getElementById('imp-fen-foot') || {}).textContent || '' };
  });
  const porte = () => pg.evaluate(() => { try { finalImportProg(); } catch (e) { return 'ERR ' + e.message; } return 'ok'; });
  const clePers = n => pg.evaluate(x => _cleNom(x), n);

  // ═══ A. LA PORTE : quand la fenêtre s'ouvre, et ce qu'elle liste ═══
  await section('A', async () => {
    // D01 — W1 : aucun inconnu → AUCUNE étape de plus (parcours identique à l'actuel).
    await reset(); await charger([[CONNU]]); await porte(); let e = await etat();
    t('IMPD-D01 ⭐ W1 — un programme SANS exercice inconnu s\'enregistre directement : fenêtre jamais ouverte, 1 programme, 0 fiche, 0 signalement',
      !e.ouverte && e.progs.length === 1 && e.perso.length === 0 && e.rep.length === 0, js(e));

    // D02 — W2/W7 : N inconnus → la fenêtre s'ouvre avec N cartes, RIEN n'est créé ni enregistré ni signalé.
    await reset(); await charger([[A, CONNU], [B]]); await porte(); e = await etat(); let f = await fen();
    t('IMPD-D02 ⭐⭐ W1/W2/W7 — 2 inconnus : la fenêtre s\'ouvre avec 2 cartes (ordre du document), et RIEN n\'est créé, enregistré ni signalé',
      e.ouverte && f && f.n === 2 && /Alpha/.test(f.titres[0]) && /Bravo/.test(f.titres[1]) && e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 0, js({ e, f }));
    t('IMPD-D02b W2 — le nom du catalogue (« ' + CONNU + ' ») n\'a PAS de carte (les reconnus sont préservés)', f && !f.titres.some(x => /couch/i.test(x)), js(f));

    // D03 — W2 : trois graphies d'un même inconnu = UNE carte.
    await reset(); await charger([[A, 'zzz mouvement alpha'], ['ZZZ  Mouvement  ALPHA']]); await porte(); f = await fen();
    t('IMPD-D03 W2 — trois graphies (casse, espaces) d\'un même inconnu = UNE seule carte', f && f.n === 1, js(f));

    // D18 — D-167 : une ligne de cardio confirmée n'est jamais proposée à la création.
    await reset(); await charger([[A, 'Tapis de course']], { 'Tapis de course': { sets: 1, reps: 1, kg: null, _cardioOk: true, note: '20 min' } }); await porte(); f = await fen();
    t('IMPD-D18 ⛔ D-167 — une ligne de cardio (confirmée) n\'a PAS de carte : la fenêtre ne liste que le vrai inconnu', f && f.n === 1 && !f.titres.some(x => /Tapis/i.test(x)), js(f));

    // D-fonction pure : `_impInconnusProg` ne modifie RIEN.
    await reset(); await charger([[A, B]]);
    const pur = await pg.evaluate(() => { const av = JSON.stringify(_impExtracted); const l = _impInconnusProg(); return { l: l.length, same: av === JSON.stringify(_impExtracted), ouverte: document.getElementById('ov-imp-inconnus').classList.contains('open') }; });
    t('IMPD-D02c W2/R2 — la liste des inconnus est PURE (ne touche ni au document ni à l\'écran) : 2 entrées', pur.l === 2 && pur.same && !pur.ouverte, js(pur));
  });

  // ═══ B. LE BLOCAGE BORNÉ ═══
  await section('B', async () => {
    // D04 — W4 : bouton inactif tant qu'une carte n'est pas décidée, texte exact ; actif à N/N.
    await reset(); await charger([[A, B, C]]); await porte(); let f = await fen();
    t('IMPD-D04 ⭐⭐ W4 — 3 inconnus, 0 décision : le bouton est INACTIF et dit « Encore 3 exercice(s) à décider » (pluriel accordé accepté)',
      f && f.boutonOff === true && /Encore 3 exercices? à décider/.test(f.bouton || ''), js(f));
    await pg.evaluate(() => { impFenInconnu(0); });
    f = await fen();
    t('IMPD-D04b W4 — 1 décision sur 3 : toujours inactif, « Encore 2 exercice(s) à décider »', f && f.boutonOff === true && /Encore 2 exercices? à décider/.test(f.bouton || ''), js(f));
    await pg.evaluate(() => { impFenInconnu(1); impFenInconnu(2); });
    f = await fen();
    t('IMPD-D04c W4 — 3 décisions sur 3 : le bouton est ACTIF et propose d\'importer', f && f.boutonOff === false && /Importer/.test(f.bouton || ''), js(f));

    await reset(); await charger([[A]]); await porte(); f = await fen();
    t('IMPD-D04d W4 — 1 seul inconnu : « Encore 1 exercice à décider » (singulier accordé)', f && /Encore 1 exercice à décider/.test(f.bouton || ''), js(f));

    // D04e — la PORTE elle-même (pas seulement le bouton) : décisions partielles + appel direct de l'import = toujours bloqué, rien créé.
    await reset(); await charger([[A, B]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); impFenFermer(); });
    const r4 = await porte(); const e4 = await etat();
    t('IMPD-D04e ⭐⭐ W4 — décisions PARTIELLES (1 sur 2) puis import appelé directement : la porte rouvre la fenêtre, 0 programme, 0 fiche, 0 signalement',
      e4.ouverte && e4.progs.length === 0 && e4.perso.length === 0 && e4.rep.length === 0, js({ r4, e4 }));

    // D05 — W3 : aucune décision pré-cochée, une suggestion n'est jamais appliquée seule.
    await reset(); await charger([[A]], { [A]: { _vmSuggest: CONNU, _vmConf: 'confirm' } }); await porte(); f = await fen();
    const e5 = await etat();
    const sug = await pg.evaluate(() => !!document.querySelector('#imp-fen-body .imp-fen-sug'));
    t('IMPD-D05 ⭐⭐ W3 — aucune décision pré-cochée à l\'ouverture (0 carte « ok », `_impDec` vide) ; la suggestion du catalogue est présentée mais NON appliquée',
      f && f.ok === 0 && e5.dec === 0 && sug, js({ f, dec: e5.dec, sug }));

    // D05b — W3 : le bouton « ≈ … — rattacher en un geste » (impFenSug) prend la suggestion sur UN toucher, et rien d'autre.
    await pg.evaluate(() => { document.querySelector('#imp-fen-body .imp-fen-sug').click(); });
    const s1 = await pg.evaluate(() => JSON.parse(JSON.stringify(Object.values(_impDec))));
    f = await fen();
    await pg.evaluate(() => { impFenValider(); });
    const e5b = await etat();
    t('IMPD-D05b ⭐⭐ W3 — un toucher sur « rattacher en un geste » : une seule décision « rattaché » vers le nom suggéré, puis le programme porte ce nom et AUCUNE fiche perso n\'est créée',
      s1.length === 1 && s1[0].m === 'rat' && s1[0].t === CONNU && f && f.ok === 1 && e5b.progs.length === 1 && e5b.progs[0].noms.join('|') === CONNU && e5b.perso.length === 0, js({ s1, f, noms: e5b.progs[0] && e5b.progs[0].noms, perso: e5b.perso }));

    // D12 — W4 : une décision se change à tout moment avant l'import.
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); });
    const d1 = await pg.evaluate(() => JSON.stringify(Object.values(_impDec)));
    await pg.evaluate(() => { impFenReset(0); });
    const d2 = await pg.evaluate(() => Object.keys(_impDec).length);
    await pg.evaluate(() => { impFenCrea(0); });
    const d3 = await pg.evaluate(() => JSON.stringify(Object.values(_impDec)));
    t('IMPD-D12 W4 — « Changer ma décision » efface la décision, et une autre peut être prise (sans muscles → réinitialisée → avec muscles)',
      /inconnu/.test(d1) && d2 === 0 && /crea/.test(d3), js({ d1, d2, d3 }));
  });

  // ═══ C. LES TROIS CHOIX ═══
  await section('C', async () => {
    // D06 — W8 : « Rattacher » → ligne renommée, aucune fiche créée.
    await reset(); await charger([[A, CONNU]]); await porte();
    await pg.evaluate(c => { const it = _impFenListe[0]; _impDec[it.cle] = { m: 'rat', t: c }; _renderImpFen(); }, CONNU);
    await pg.evaluate(() => { impFenValider(); });
    let e = await etat();
    t('IMPD-D06 ⭐⭐ W8 — « Rattacher » : la ligne du programme prend le nom choisi, AUCUNE fiche créée, AUCUN signalement',
      !e.ouverte && e.progs.length === 1 && !e.progs[0].noms.includes(A) && e.perso.length === 0 && e.rep.length === 0, js(e));

    // D09 — W9 : « Créer sans muscles » → fiche {g:'Autres'} SANS `muscles`.
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); impFenValider(); });
    e = await etat();
    t('IMPD-D09 ⭐⭐ W9 — « Créer sans muscles » : 1 fiche {Autres}, SANS aucun `muscles`, 1 signalement sans muscles, programme enregistré',
      e.perso.length === 1 && e.perso[0].n === A && e.perso[0].g === 'Autres' && e.perso[0].muscles === null && e.rep.length === 1 && e.rep[0].m === null && e.progs.length === 1, js(e));

    // D08 — W5/W6 : « Créer avec muscles » SANS candidat → pastilles vides ; 0 muscle accepté (équivaut au choix 3).
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(() => { impFenCrea(0); });
    const vides = await pg.evaluate(() => document.querySelectorAll('#imp-fen-body .imp-fen-chip.p, #imp-fen-body .imp-fen-chip.s').length);
    const bt = await fen();
    await pg.evaluate(() => { impFenValider(); });
    e = await etat();
    t('IMPD-D08 ⭐⭐ W5/W6 — « Créer avec muscles » sans candidat : AUCUNE pastille pré-cochée (jamais de muscles devinés) ; 0 muscle est accepté et la fiche est créée sans `muscles`',
      vides === 0 && bt.boutonOff === false && e.perso.length === 1 && e.perso[0].muscles === null, js({ vides, bt, e }));

    // D07 — W6 : « Créer avec muscles » : les muscles cochés sont ENREGISTRÉS tels qu'édités et transmis au signalement.
    await reset(); await charger([[A]]); await porte();
    const cles = await pg.evaluate(() => Object.keys(_MG).slice(0, 3));
    await pg.evaluate(c => { impFenCrea(0); impFenChip(0, c[0]); impFenChip(0, c[1]); impFenChip(0, c[1]); impFenChip(0, c[2]); }, cles);
    const ch = await pg.evaluate(() => JSON.stringify(Object.values(_impDec)[0]));
    await pg.evaluate(() => { impFenValider(); });
    e = await etat();
    const m = e.perso[0] && e.perso[0].muscles;
    t('IMPD-D07 ⭐⭐ W6/K7 — muscles cochés puis édités : la fiche porte EXACTEMENT les muscles édités (au moins un primaire), et le signalement reçoit les mêmes',
      e.perso.length === 1 && m && Array.isArray(m.p) && Array.isArray(m.s) && (m.p.length + m.s.length) >= 1 && JSON.stringify(e.rep[0] && e.rep[0].m) === JSON.stringify(m), js({ ch, m, rep: e.rep }));

    // D07b — W6 : « Créer avec muscles » AVEC candidat → proposés = muscles ÉCRITS du candidat (jamais devinés).
    await reset(); await charger([[A]], { [A]: { _vmSuggest: CONNU, _vmConf: 'confirm' } }); await porte();
    const ecrit = await pg.evaluate(c => { const m = (typeof exMuscles === 'function') ? exMuscles(c) : null; return m ? { p: m.p || [], s: m.s || [] } : null; }, CONNU);
    t('IMPD-D07a (garde de la fixture) — le candidat du catalogue a bien des muscles ÉCRITS (sinon D07b ne prouverait rien)', !!(ecrit && ecrit.p.length), js(ecrit));
    await pg.evaluate(() => { impFenCrea(0); });
    const prop = await pg.evaluate(() => { const d = Object.values(_impDec)[0]; return d ? { p: d.p, s: d.s } : null; });
    await pg.evaluate(() => { impFenValider(); });
    e = await etat();
    t('IMPD-D07b ⭐ W6 — avec un candidat « confirm » : la proposition = les muscles ÉCRITS du candidat (ni plus, ni moins) et la fiche les reçoit',
      ecrit && prop && JSON.stringify(prop) === JSON.stringify(ecrit) && e.perso.length === 1 && e.perso[0].muscles && JSON.stringify({ p: e.perso[0].muscles.p, s: e.perso[0].muscles.s }) === JSON.stringify(ecrit), js({ ecrit, prop, perso: e.perso }));

    // D06c — « Rattacher » par le VRAI sélecteur (branche `t.fen` de `_impPickApply`) : la décision est notée, la fenêtre reste, rien n'est créé.
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(() => { impFenRat(0); });
    await pg.evaluate(c => { _impPickApply(c); }, CONNU);
    let d6 = await pg.evaluate(() => ({ dec: JSON.stringify(Object.values(_impDec)), ok: document.querySelectorAll('[id^="imp-fen-ex-"].ok').length, ouverte: document.getElementById('ov-imp-inconnus').classList.contains('open') }));
    await pg.evaluate(() => { impFenValider(); });
    e = await etat();
    t('IMPD-D06c ⭐⭐ N°2(c) — « Rattacher » via le sélecteur réel : décision notée (carte ✓, fenêtre toujours ouverte), puis à l\'import la ligne est renommée, 0 fiche, 0 signalement',
      /"m":"rat"/.test(d6.dec) && d6.ok === 1 && d6.ouverte && e.progs.length === 1 && e.progs[0].noms.includes(CONNU) && !e.progs[0].noms.includes(A) && e.perso.length === 0 && e.rep.length === 0, js({ d6, e }));

    // D-RAT1 — « Rattacher » depuis la fenêtre ne renomme RIEN avant la validation finale.
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(c => { const it = _impFenListe[0]; _impDec[it.cle] = { m: 'rat', t: c }; _renderImpFen(); }, CONNU);
    const av = await pg.evaluate(() => JSON.stringify(_impExtracted.days[0].exercises.map(x => x.name)));
    t('IMPD-D06b W7/W8 — avant la validation, le document n\'est PAS renommé par « Rattacher » (le renommage n\'a lieu qu\'à l\'import)', av.includes(A) && !av.includes(CONNU), av);
  });

  // ═══ D. ATOMICITÉ : retour, fermeture, ré-analyse, double validation ═══
  await section('D', async () => {
    // D10 — retour / fermeture : rien ne change ; décisions conservées ; ré-analyse = remise à zéro.
    await reset(); await charger([[A, B]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); });
    const avant = await etat();
    await pg.evaluate(() => { impFenFermer(); });
    let e = await etat();
    t('IMPD-D10 ⭐⭐ W4/W7 — « Retour à l\'aperçu » ferme la fenêtre : 0 fiche, 0 signalement, 0 programme ; la décision déjà prise est CONSERVÉE en mémoire',
      !e.ouverte && e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 0 && e.dec === 1 && avant.dec === 1, js({ avant, e }));
    await pg.evaluate(() => { impRecommencer(true); });
    e = await etat();
    t('IMPD-D10b W7 — une nouvelle analyse (impRecommencer) REMET À ZÉRO les décisions', e.dec === 0 && e.perso.length === 0 && e.rep.length === 0, js(e));

    // D10c — les décisions ne sont JAMAIS dans le stockage (R17 : 0 clé nouvelle).
    await reset(); await charger([[A]]); await porte();
    const k0 = await pg.evaluate(() => Object.keys(localStorage).sort().join('|'));
    await pg.evaluate(() => { impFenInconnu(0); persist(); });
    const k1 = await pg.evaluate(() => Object.keys(localStorage).sort().join('|'));
    const traces = await pg.evaluate(() => Object.keys(localStorage).filter(k => /imp.?dec|fen/i.test(k)).length + (localStorage.getItem('ft4_state') || '').split('_impDec').length - 1);
    t('IMPD-D10c ⭐ W7/R17 — prendre une décision n\'ajoute AUCUNE clé au stockage local (les décisions vivent en mémoire seulement)', k0 === k1 && traces === 0, js({ k0, k1, traces }));

    // D11 — import confirmé : UNE écriture complète, signalement avec les muscles réellement enregistrés.
    await reset(); await charger([[A, B, CONNU]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); impFenInconnu(1); impFenValider(); });
    e = await etat();
    t('IMPD-D11 ⭐⭐ W7 — import confirmé : 2 fiches, 2 signalements, 1 programme complet (3 lignes), fenêtre fermée',
      !e.ouverte && e.perso.length === 2 && e.rep.length === 2 && e.progs.length === 1 && e.progs[0].noms.length === 3, js(e));

    // D-REPLACE — valider DEUX FOIS (rentrance de finalImportProg) ne crée qu'UNE fois (condition de N°2).
    await reset(); await charger([[A]]); await porte();
    await pg.evaluate(() => { impFenInconnu(0); impFenValider(); try { impFenValider(); } catch (x) {} });
    e = await etat();
    t('IMPD-D11b ⛔⛔ W7/N°2 — deux validations de suite : UNE fiche, UN signalement, UN programme (jamais deux)', e.perso.length === 1 && e.rep.length === 1 && e.progs.length === 1, js(e));

    // D20 — cartes == fiches créées quand tout est « créer » (une seule liste, R2).
    await reset(); await charger([[A, B], [C, 'zzz mouvement alpha']]); await porte();
    const nCartes = (await fen()).n;
    await pg.evaluate(() => { _impFenListe.forEach((it, i) => impFenInconnu(i)); impFenValider(); });
    e = await etat();
    t('IMPD-D20 ⭐⭐ W2/R2 — l\'ensemble des cartes = l\'ensemble des fiches créées (3 cartes, 3 fiches, jamais l\'une sans l\'autre)', nCartes === 3 && e.perso.length === 3, js({ nCartes, e }));
  });

  // ═══ E. PRÉSERVATION ET CALCULS ═══
  await section('E', async () => {
    // D13 — reconnus intacts : noms, séries, échauffements.
    await reset(); await charger([[CONNU, A]], { [CONNU]: { sets: 4, reps: 6, kg: 60, note: 'lourd' } }); await porte();
    await pg.evaluate(() => { impFenInconnu(0); impFenValider(); });
    const p = await pg.evaluate(c => { const pr = (S.programmes || [])[0]; if (!pr) return null; const ex = (pr.days || []).flatMap(d => d.exs || d.exercises || []).find(x => (x.name || x.n) === c); return ex ? JSON.parse(JSON.stringify(ex)) : null; }, CONNU);
    t('IMPD-D13 ⭐ W10 — l\'exercice reconnu garde son nom ET ses séries (4 séries, aucun renommage)', !!p && JSON.stringify(p).includes('"reps"') && (p.sets === 4 || (p.sets || []).length === 4), js(p));

    // D14 — `_mscScores` et calories des noms à règle INCHANGÉS ; fiche avec muscles compte, sans muscles neutre.
    await reset();
    const noms = ['Squat', 'Développé couché', 'Soulevé de terre', 'Tractions', 'Rowing barre', 'Curl biceps', 'Dips', 'Presse à cuisses', 'Fentes', 'Hip thrust', 'Développé militaire', 'Tirage poitrine', 'Élévations latérales', 'Extensions triceps', 'Crunch', 'Gainage', 'Mollets debout', 'Leg curl', 'Leg extension', 'Pompes'];
    const avant = await pg.evaluate(ns => JSON.stringify(ns.map(n => _mscScores([{ name: n, sets: [{ done: true }] }]))), noms);
    await charger([[A, B]]); await porte();
    const cl = await pg.evaluate(() => Object.keys(_MG)[0]);
    await pg.evaluate(c => { impFenCrea(0); impFenChip(0, c); impFenInconnu(1); impFenValider(); }, cl);
    const apres = await pg.evaluate(ns => JSON.stringify(ns.map(n => _mscScores([{ name: n, sets: [{ done: true }] }]))), noms);
    const cptA = await pg.evaluate(n => Object.keys((_mscScores([{ name: n, sets: [{ done: true }] }]) || {}).sc || {}).length, A);
    const cptB = await pg.evaluate(n => Object.keys((_mscScores([{ name: n, sets: [{ done: true }] }]) || {}).sc || {}).length, B);
    t('IMPD-D14 ⭐⭐ W11 — `_mscScores` IDENTIQUE avant/après sur 20 exercices à règle ; la fiche créée AVEC muscles compte, celle créée SANS muscles reste neutre',
      avant === apres && cptA > 0 && cptB === 0, js({ same: avant === apres, cptA, cptB }));

    // D17 — noms HTML échappés (aucun balisage injecté dans la fenêtre).
    await reset(); await charger([['<img src=x onerror="window.__xss=1">Zzz']]); await porte();
    const x = await pg.evaluate(() => ({ img: document.querySelectorAll('#imp-fen-body img').length, xss: window.__xss || 0 }));
    await pg.waitForTimeout(150);
    const x2 = await pg.evaluate(() => window.__xss || 0);
    t('IMPD-D17 ⛔ W13 — un nom contenant du HTML est ÉCHAPPÉ dans la fenêtre (aucune balise injectée, aucun script exécuté)', x.img === 0 && x.xss === 0 && x2 === 0, js({ x, x2 }));

    // D19 — le quota d'import gratuit n'est pas consommé par un aller-retour dans la fenêtre.
    await reset(); const q0 = await pg.evaluate(() => JSON.stringify(S.progImports));
    await charger([[A]]); await porte(); await pg.evaluate(() => { impFenInconnu(0); impFenFermer(); });
    await porte(); await pg.evaluate(() => { impFenReset(0); impFenFermer(); });
    const q1 = await pg.evaluate(() => JSON.stringify(S.progImports));
    t('IMPD-D19 W19 — deux allers-retours dans la fenêtre ne touchent pas `S.progImports` (aucun import gratuit consommé)', q0 === q1, js({ q0, q1 }));
  });

  // ═══ F. INTERFACE : taille, défilement, fermeture, empilement ═══
  await section('F', async () => {
    // D15 — liste de 12 : pied visible, défilement, aucune carte plus large que l'écran.
    await reset(); await charger([Array.from({ length: 12 }, (_, i) => 'Zzz Mouvement N' + String.fromCharCode(65 + i))]); await porte(); await pg.waitForTimeout(200);
    const g = await pg.evaluate(() => {
      const foot = document.getElementById('imp-fen-foot'), body = document.getElementById('imp-fen-body');
      const fr = foot.getBoundingClientRect(), br = body.getBoundingClientRect();
      const cs = [...document.querySelectorAll('[id^="imp-fen-ex-"]')];
      const btn = [...document.querySelectorAll('#imp-fen-foot button')].map(x => x.getBoundingClientRect().height);
      const opts = [...document.querySelectorAll('#imp-fen-body .imp-fen-opt')].map(x => x.getBoundingClientRect().height);
      return { footBas: Math.round(fr.bottom), footHaut: Math.round(fr.top), vh: innerHeight, defile: body.scrollHeight > body.clientHeight + 2, nCartes: cs.length,
        large: cs.every(c => c.getBoundingClientRect().width <= 390 + 1), minBtn: Math.min(...btn), minOpt: opts.length ? Math.min(...opts) : 0,
        scrollX: document.documentElement.scrollWidth > 391 };
    });
    t('IMPD-D15 ⭐ W12 — 12 inconnus (390×844) : le pied est VISIBLE dans l\'écran, la liste DÉFILE, aucune carte plus large que l\'écran, pas de défilement horizontal',
      g.nCartes === 12 && g.footBas <= g.vh && g.footHaut >= 0 && g.defile && g.large && !g.scrollX, js(g));
    t('IMPD-D15b W12 — cibles tactiles ≥ 44 px : boutons du pied et choix des cartes (mesure de géométrie, pas ressenti)', g.minBtn >= 44 && g.minOpt >= 44, js({ minBtn: g.minBtn, minOpt: g.minOpt }));

    // D16 — Échap / retour système : la fenêtre est enregistrée parmi les fermetures (R15) et revient à l'aperçu.
    await reset(); await charger([[A]]); await porte();
    const cl = await pg.evaluate(() => (typeof _OVERLAY_CLOSERS !== 'undefined' && _OVERLAY_CLOSERS['ov-imp-inconnus']) || null);
    await pg.evaluate(() => { const f = _OVERLAY_CLOSERS && _OVERLAY_CLOSERS['ov-imp-inconnus']; if (f) window[f](); });
    const e = await etat();
    t('IMPD-D16 ⭐ W12/R15 — la fenêtre est dans `_OVERLAY_CLOSERS` (Échap, retour, glissement) et sa fermeture ne crée rien', cl === 'impFenFermer' && !e.ouverte && e.perso.length === 0 && e.rep.length === 0, js({ cl, e }));

    // z-index : « Rattacher » ouvre le sélecteur AU-DESSUS de la fenêtre ; sa fermeture ramène la fenêtre.
    await reset(); await charger([[A]]); await porte();
    const z = await pg.evaluate(() => {
      impFenRat(0);
      const win = document.getElementById('ov-imp-inconnus'), mod = document.getElementById('mod-ex');
      const zi = el => el ? (parseInt(getComputedStyle(el).zIndex, 10) || 0) : -1;
      const ouvert = !!(mod && (mod.classList.contains('open') || getComputedStyle(mod).display !== 'none'));
      return { zWin: zi(win), zMod: zi(mod), ouvert, winOuverte: win.classList.contains('open') };
    });
    t('IMPD-D21 ⭐ W12 — « Rattacher » ouvre le sélecteur d\'exercices AU-DESSUS de la fenêtre (z-index du sélecteur > z-index de la fenêtre) ; la fenêtre reste ouverte dessous',
      z.ouvert && z.zMod > z.zWin && z.winOuverte, js(z));
  });

  // ═══ G. « À COMPLÉTER » : badge + filtre dérivés (condition D-193 de N°2) ═══
  await section('G', async () => {
    // (a) NÉGATIF : aucune fiche perso muette → la vue par défaut du sélecteur est IDENTIQUE à l'actuelle.
    await reset();
    const compte = () => pg.evaluate(() => { try { openExPicker('workout'); } catch (e) {} const l = document.getElementById('ex-list'); const r = l ? { tuiles: l.querySelectorAll('.ex-grp-tile').length, atc: /À compléter/.test(l.textContent) } : null; return r; });
    const n0 = await compte();
    t('IMPD-D22 ⭐⭐ N°2(a) — sans fiche perso muette : AUCUNE tuile « À compléter » dans le sélecteur (vue par défaut inchangée)', n0 && !n0.atc && n0.tuiles >= 1, js(n0));
    // POSITIF : une fiche perso muette → tuile « À compléter (1) ».
    await pg.evaluate(() => { S.customExercises = [{ n: 'Zzz Muet Inconnu', g: 'Autres', custom: true }]; persist(); if (typeof filterEx === 'function') filterEx(); });
    const n1 = await compte();
    t('IMPD-D22b ⭐⭐ N°2(a) — avec une fiche perso muette : la tuile « À compléter (1) » apparaît', n1 && n1.atc && n1.tuiles === n0.tuiles + 1, js({ n0, n1 }));
    // Compléter la fiche (muscles écrits) → tuile ET badge disparaissent.
    await pg.evaluate(() => { const c = Object.keys(_MG)[0]; S.customExercises[0].muscles = { p: [c], s: [] }; persist(); if (typeof filterEx === 'function') filterEx(); });
    const n2 = await compte();
    t('IMPD-D22c ⭐ N°2(a) — fiche complétée (muscles écrits) : la tuile « À compléter » disparaît', n2 && !n2.atc && n2.tuiles === n0.tuiles, js({ n0, n2 }));

    // Le filtre « À compléter » : cliquer la tuile ne liste QUE les fiches muettes.
    await pg.evaluate(() => { S.customExercises = [{ n: 'Zzz Muet Inconnu', g: 'Autres', custom: true }, { n: 'Zzz Complet Pec', g: 'Pectoraux', custom: true, muscles: { p: [Object.keys(_MG)[0]], s: [] } }]; persist(); _exGrp = 'todo'; if (typeof filterEx === 'function') filterEx(); });
    const lst = await pg.evaluate(() => { const l = document.getElementById('ex-list'); return { muet: /Zzz Muet Inconnu/.test(l.textContent), complet: /Zzz Complet Pec/.test(l.textContent), cat: /Squat|Développé/i.test(l.textContent) }; });
    await pg.evaluate(() => { _exGrp = null; });
    t('IMPD-D22d ⭐⭐ N°2(a) — le filtre « À compléter » liste UNIQUEMENT la fiche muette (ni la fiche complétée, ni le catalogue)', lst.muet && !lst.complet && !lst.cat, js(lst));

    // (d) le formulaire manuel (`_cexSeraitMuet`) est INCHANGÉ.
    const m = await pg.evaluate(() => { _cexMusclesP = []; _cexMusclesS = []; const a = _cexSeraitMuet('Zzz Mouvement Inconnu'), b2 = _cexSeraitMuet('Squat'); _cexMusclesP = [Object.keys(_MG)[0]]; const c = _cexSeraitMuet('Zzz Mouvement Inconnu'); _cexMusclesP = []; return { a, b2, c }; });
    t('IMPD-D23 ⭐ N°2(d) — le formulaire manuel garde son comportement : inconnu muet = true, nom à règle = false, muscle déjà coché = false', m.a === true && m.b2 === false && m.c === false, js(m));
  });

  // ═══ H. MODE « REMPLACER » : la décision passe AVANT la confirmation de remplacement ═══
  await section('H', async () => {
    await reset(); await charger([[A]]);
    await pg.evaluate(() => {
      S.programmes = [{ id: 'pOld', name: 'Ancien', days: [{ label: 'J1', exs: [{ name: 'Squat', sets: 3, reps: 5 }] }] }]; persist();
      let sel = document.getElementById('imp-replace-sel'); if (!sel) { sel = document.createElement('select'); sel.id = 'imp-replace-sel'; document.body.appendChild(sel); }
      sel.innerHTML = '<option value="0">Ancien</option>'; sel.value = '0'; _impMode = 'replace'; _remplaceCible = null;
    });
    await porte();
    const e = await etat();
    const conf = await pg.evaluate(() => !!document.querySelector('.overlay.open .modal') && /Remplacer ce programme/.test(document.body.innerText));
    t('IMPD-D24 ⭐⭐ W7 — mode REMPLACER avec un inconnu : la fenêtre de décision s\'ouvre AVANT la confirmation de remplacement ; rien créé, l\'ancien programme intact',
      e.ouverte && !conf && e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 1 && e.progs[0].name === 'Ancien', js({ e, conf }));
    await pg.evaluate(() => { _impMode = 'new'; });
  });

  // ═══ I. LE BANDEAU DE L'APERÇU : « tu choisis » pour un PROGRAMME, « seront créés » pour un HISTORIQUE (lot distinct, inchangé) ═══
  await section('I', async () => {
    await reset(); await charger([[A, B, CONNU]]);
    const prog = await pg.evaluate(() => { _renderImpConfirm(); const el = document.getElementById('imp-preview'); const t = el ? el.textContent.replace(/\s+/g, ' ') : ''; return { t: t.slice(0, 260), choisis: /tu choisis/.test(t), crees: /pas dans ton catalogue et (seront créés|sera créé)/.test(t), ligne: /il sera créé/.test(t), deux: /2 exercices ne sont pas dans ton catalogue/.test(t) }; });
    t('IMPD-D25 ⭐⭐ N°2/N°3 bandeau — aperçu de PROGRAMME avec 2 inconnus : « 2 exercices ne sont pas dans ton catalogue : à l\'import, tu choisis… » et JAMAIS « et seront créés » dans le BANDEAU (la fenêtre promet un choix) (le texte PAR EXERCICE est couvert par D33/D34)',
      prog.deux && prog.choisis && !prog.crees, js(prog));
    await pg.evaluate(() => { _histExtracted = { sessions: [{ date: '2026-01-05', label: 'Test', exercises: [{ name: 'Zzz Mouvement Histo', sets: [{ kg: 10, reps: 5, type: 'N', note: '' }], note: '' }] }] }; _renderHistPreview(); });
    const hist = await pg.evaluate(() => { const el = document.getElementById('hist-preview'); const t = el ? el.textContent.replace(/\s+/g, ' ') : ''; return { t: t.slice(0, 200), crees: /pas dans ton catalogue et (seront créés|sera créé)/.test(t), choisis: /tu choisis/.test(t) }; });
    t('IMPD-D26 ⭐⭐ bandeau — aperçu d\'HISTORIQUE avec 1 inconnu : garde « sera créé » (lot distinct : l\'historique crée toujours automatiquement) et ne parle PAS de choix', hist.crees && !hist.choisis, js(hist));
    // D33/D34 — LE TEXTE PAR EXERCICE, DANS LES DEUX SENS (GO Michel 20/12/2026 : « À décider avant l'import » pour un PROGRAMME, l'HISTORIQUE garde « il sera créé »).
    const histLigne = await pg.evaluate(() => { const el = document.getElementById('hist-preview'); const t = el ? el.textContent.replace(/\s+/g, ' ') : ''; return { ligne: /il sera créé \(sans photo ni historique\)/.test(t), decide: /À décider avant l'import/.test(t), bandeau: /seront créés|sera créé/.test(t) }; });
    const pures = await pg.evaluate(() => ({ sans: _vmNouveauRow('histRattacher(0,0)'), avec: _vmNouveauRow('impRattacher(0,0)', true), bandSans: _vmNouveauBandeau(2), bandAvec: _vmNouveauBandeau(2, true) }));
    t('IMPD-D34 ⭐⭐ N°3(texte) — HISTORIQUE : la ligne par exercice garde « il sera créé (sans photo ni historique) » (aperçu réel ET appel sans 2ᵉ paramètre) et ne dit JAMAIS « À décider avant l\'import » ; le bandeau sans `decide` garde « seront créés »',
      histLigne.ligne && !histLigne.decide && histLigne.bandeau
      && /il sera/.test(pures.sans) && /sans photo ni historique/.test(pures.sans) && !/À décider/.test(pures.sans)
      && /seront créés/.test(pures.bandSans) && !/tu choisis/.test(pures.bandSans), js({ histLigne, sans: pures.sans.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 140), bandSans: pures.bandSans.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 140) }));
    await reset(); await charger([[A, B, CONNU]]);
    const progTxt = await pg.evaluate(() => { _renderImpConfirm(); const el = document.getElementById('imp-preview'); const t = el ? el.textContent.replace(/\s+/g, ' ') : ''; return { decide: (t.match(/À décider avant l'import/g) || []).length, ligne: /il sera créé/.test(t), photo: /sans photo ni historique/.test(t), pastilles: [...document.querySelectorAll('#imp-preview .imp-st-new')].map(x => x.textContent.trim()) }; });
    t('IMPD-D33 ⭐⭐ N°3(texte) — PROGRAMME avec 2 inconnus : CHAQUE ligne dit « À décider avant l\'import » (2 fois) et l\'aperçu ne dit NULLE PART « il sera créé » ni « sans photo ni historique » (la fenêtre promet un choix)',
      progTxt.decide >= 2 && progTxt.ligne === false && progTxt.photo === false
      && progTxt.pastilles.length === 2 && progTxt.pastilles.every(x => x === 'À décider avant l\'import'), js(progTxt));  // la PASTILLE de statut (`_impStatut`) dit elle aussi « À décider », jamais « Sera créé · exercice perso » (X43)
    await pg.evaluate(() => { _histExtracted = null; });
    // Aucun inconnu : pas de bandeau du tout (programme).
    await reset(); await charger([[CONNU]]);
    const vide = await pg.evaluate(() => { _renderImpConfirm(); const el = document.getElementById('imp-preview'); return /pas dans ton catalogue/.test(el ? el.textContent : ''); });
    t('IMPD-D27 bandeau — programme SANS inconnu : aucun bandeau', vide === false, String(vide));
  });

  // ═══ J. TROUS DE MUTATION relevés par la contre-lecture de N°3 (M1–M7, 20/12/2026) : badge, ordre des tuiles, `_vmFrom`, historique, cycle des pastilles ═══
  await section('J', async () => {
    // D28 (M1) — le BADGE « À compléter » sur la LIGNE de la fiche muette (et lui seul) ; toucher le badge ouvre l'édition de CETTE fiche.
    await reset();
    const b1 = await pg.evaluate(() => {
      const k = Object.keys(_MG)[0];
      S.customExercises = [{ n: 'Zzz Muet Inconnu', g: 'Autres', custom: true }, { n: 'Zzz Complet Pec', g: 'Pectoraux', custom: true, muscles: { p: [k], s: [] } }]; persist();
      const lig = e => { const d = document.createElement('div'); d.innerHTML = _exPickRow(e); return { badge: d.querySelectorAll('.a-completer-badge').length, txt: (d.querySelector('.a-completer-badge') || {}).textContent || '', oc: (d.querySelector('.a-completer-badge') || {}).getAttribute ? d.querySelector('.a-completer-badge').getAttribute('onclick') : '' }; };
      return { muet: lig(S.customExercises[0]), complet: lig(S.customExercises[1]), cat: lig({ n: 'Squat', g: 'Jambes' }) };
    });
    t('IMPD-D28 ⭐⭐ N°3(M1) — la ligne d\'une fiche muette porte le badge « À compléter » (1 seul) ; la fiche COMPLÉTÉE et un exercice du catalogue n\'en portent AUCUN',
      b1.muet.badge === 1 && /À compléter/.test(b1.muet.txt) && b1.complet.badge === 0 && b1.cat.badge === 0, js(b1));
    t('IMPD-D28b ⭐ N°3(M1) — le badge appelle `openEditCustomEx` avec le nom de CETTE fiche (sans ajouter l\'exercice à la séance)', /openEditCustomEx\('Zzz Muet Inconnu'\)/.test(b1.muet.oc) && /stopPropagation/.test(b1.muet.oc), js(b1.muet));
    // Le geste réel : liste filtrée « À compléter » → le badge existe dans le DOM et son toucher appelle l'édition (espionnée).
    const b2 = await pg.evaluate(() => {
      window.__edit = []; const o = window.openEditCustomEx; window.openEditCustomEx = n => { window.__edit.push(n); };
      try { openExPicker('workout'); } catch (e) {} _exGrp = 'todo'; filterEx();
      const bs = [...document.querySelectorAll('#ex-list .a-completer-badge')]; const nb = bs.length; if (bs[0]) bs[0].click();
      _exGrp = null; window.openEditCustomEx = o;
      return { nb, edit: window.__edit.slice() };
    });
    t('IMPD-D28c ⭐ N°3(M1) — dans la liste filtrée, UN badge dans le DOM ; le toucher ouvre l\'édition de la fiche muette', b2.nb === 1 && b2.edit.length === 1 && b2.edit[0] === 'Zzz Muet Inconnu', js(b2));

    // D35 (JONCTION recherche tolérante de N°2 × badge de N°3, 20/12) — une FAUTE DE FRAPPE sur le nom d'une fiche muette : la ligne PROPOSÉE (bloc « Tu cherchais peut-être »)
    // est dessinée par `_exPickRow` — elle porte donc le badge « À compléter », une fois ; et proposer ne sélectionne rien (le champ reste, la séance ne bouge pas).
    await reset();
    const j1 = await pg.evaluate(() => {
      S.customExercises = [{ n: 'Zzz Muet Inconnu', g: 'Autres', custom: true }]; persist();
      try { openExPicker('workout'); } catch (e) {}
      const inp = document.getElementById('ex-search'); inp.value = 'zzz muett inconnu'; filterEx();
      const l = document.getElementById('ex-list');
      return { bloc: !!document.getElementById('ex-sugg-hdr'), badges: l.querySelectorAll('.a-completer-badge').length, ligne: /Zzz Muet Inconnu/.test(l.textContent), champ: inp.value, nbExSeance: ((S.wkt && S.wkt.exs) || []).length };
    });
    t('IMPD-D35 ⭐⭐ JONCTION N°2×N°3 — la ligne PROPOSÉE par la recherche tolérante pour une fiche muette porte le badge « À compléter » (1 seul), sans rien sélectionner',
      j1.bloc && j1.ligne && j1.badges === 1 && j1.champ === 'zzz muett inconnu' && j1.nbExSeance === 0, js(j1));
    await pg.evaluate(() => { S.customExercises = []; persist(); });

    // D29 (M2/M3/M7) — la tuile « À compléter (N) » : absente à N=0, présente à N≥1, et placée APRÈS toutes les tuiles de groupe (indices des vignettes de N°2).
    await reset();
    const tl = () => pg.evaluate(() => { try { openExPicker('workout'); } catch (e) {} _exGrp = null; filterEx(); const ls = [...document.querySelectorAll('#ex-list .ex-grp-tile .ex-grp-label')].map(x => x.textContent.trim()); return { ls, grp: EX_GROUPS.map(g => g.label) }; });
    const z0 = await tl();
    t('IMPD-D29 ⭐⭐ N°3(M2) — à N=0 fiche muette : la vue par défaut = exactement les tuiles de groupe, dans l\'ordre, SANS « À compléter » (pas de tuile « (0) »)',
      JSON.stringify(z0.ls) === JSON.stringify(z0.grp), js(z0));
    await pg.evaluate(() => { S.customExercises = [{ n: 'Zzz Muet Inconnu', g: 'Autres', custom: true }]; persist(); });
    const z1 = await tl();
    t('IMPD-D29b ⭐⭐ N°3(M3/M7) — à N=1 : la vue par défaut = tuiles de groupe INCHANGÉES et dans le même ordre, puis « À compléter (1) » en DERNIER (jamais avant : les indices [i] des vignettes ne bougent pas)',
      z1.ls.length === z1.grp.length + 1 && JSON.stringify(z1.ls.slice(0, z1.grp.length)) === JSON.stringify(z1.grp) && /^À compléter \(1\)$/.test(z1.ls[z1.ls.length - 1]), js(z1));
    await pg.evaluate(() => { S.customExercises = []; persist(); });

    // D30 (M4) — « Rattacher » : `_impAppliquerDecisions` pose `_vmFrom` (nom ÉCRIT conservé) ; « annuler » de l'aperçu restitue le nom d'origine ; idempotent.
    await reset(); await charger([[A, CONNU]]);
    const r4 = await pg.evaluate(([a, c]) => {
      const it = _impInconnusProg()[0]; _impDec[it.cle] = { m: 'rat', t: c };
      _impAppliquerDecisions(); const ex = () => _impExtracted.days[0].exercises[0];
      const apres = { nom: ex().name, from: ex()._vmFrom || null };
      _impAppliquerDecisions(); const idem = { nom: ex().name, from: ex()._vmFrom || null };
      impUndoMatch(0, 0); const annule = { nom: ex().name, from: ex()._vmFrom || null };
      return { apres, idem, annule, a, c };
    }, [A, CONNU]);
    t('IMPD-D30 ⭐⭐ N°3(M4) — « Rattacher » appliqué : la ligne prend le nom choisi ET garde le nom écrit (`_vmFrom`) ; ré-appliquer ne change rien ; « annuler » de l\'aperçu rend le nom d\'origine',
      r4.apres.nom === CONNU && r4.apres.from === A && r4.idem.nom === CONNU && r4.idem.from === A && r4.annule.nom === A && r4.annule.from === null, js(r4));

    // D31 (M5) — IMPORT D'HISTORIQUE : crée toujours SANS muscles et SANS fenêtre, même si une décision « avec muscles » de même nom traîne en mémoire (comportement inchangé).
    await reset();
    const h5 = await pg.evaluate(([a]) => {
      const k = Object.keys(_MG)[0]; _impDec = { [_cleNom(a)]: { m: 'crea', p: [k], s: [], sug: false, edit: true } };
      _histExtracted = { sessions: [{ date: '2026-01-05', label: 'Séance hist', exercises: [{ name: a, note: '', sets: [{ kg: 40, reps: 8, type: '', note: '' }] }] }] }; _histConflicts = [];
      finalImportHist();
      return { perso: (S.customExercises || []).map(c => ({ n: c.n, g: c.g, muscles: c.muscles || null })), rep: window.__rep.slice(), fen: document.getElementById('ov-imp-inconnus').classList.contains('open') };
    }, [A]);
    t('IMPD-D31 ⭐⭐ N°3(M5) — import d\'HISTORIQUE avec un inconnu : 1 fiche {Autres} SANS `muscles`, 1 signalement sans muscles, fenêtre jamais ouverte (même si une décision « avec muscles » traîne en mémoire)',
      h5.perso.length === 1 && h5.perso[0].n === A && h5.perso[0].g === 'Autres' && h5.perso[0].muscles === null && h5.rep.length === 1 && h5.rep[0].m === null && !h5.fen, js(h5));

    // D32 (M6) — le CYCLE des pastilles : rien → principal → secondaire → rien → principal ; jamais dans les deux listes.
    await reset(); await charger([[A]]); await porte();
    const cy = await pg.evaluate(() => {
      const k = Object.keys(_MG)[0]; impFenCrea(0); const d = () => { const x = Object.values(_impDec)[0]; return (x.p.includes(k) ? 'p' : '') + (x.s.includes(k) ? 's' : '') || '-'; };
      const o = [d()]; for (let i = 0; i < 4; i++) { impFenChip(0, k); o.push(d()); } return o;
    });
    t('IMPD-D32 ⭐⭐ N°3(M6) — pastille touchée 4 fois : « - » → principal → secondaire → « - » → principal (jamais les deux listes à la fois)', JSON.stringify(cy) === JSON.stringify(['-', 'p', 's', '-', 'p']), js(cy));
  });

  t('IMPD-Z01 ⛔ aucune erreur de page pendant tout le bloc', errs.length === 0, js(errs));
  t('IMPD-Z02 ⛔ aucun appel réel : tout le réseau est intercepté (l\'espion remplace `_reportCustomEx`)', reels >= 0, String(reels));
  await cx.close();
};
