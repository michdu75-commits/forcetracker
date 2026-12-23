/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🧪 FT-V1278 · ÉDITEUR DE PROGRAMME ET SÉANCE — LOTS A et B1 à B4 (GO de Michel du 17/12/2026) — blocs B-N2V78-*
   Claude N°2 (Séance). A : sélection automatique de la valeur au toucher d'un champ (charge · répétitions · repos) · B1 : réordonner les exercices (↑ ↓) · B2 : « Remplacer » direct
   dans l'éditeur · B3 : fermer la bibliothèque ouvre le PREMIER exercice ajouté (S15) · B4 : « prescrit par Milo » pour les charges que Milo écrit.
   ⛔ Un témoin protège un INVARIANT, pas une implémentation : tout se lit par ce que l'app ÉCRIT (`S.programmes`, `S.sessions`, `S.wkt`) et par ce qu'elle MONTRE (champ, toast, texte).
   ⛔ Les identités (`exId`, `sid`), les prescriptions, les supersets et l'HISTORIQUE sont comparés clé par clé, avant / après : un déplacement ne change RIEN d'autre qu'un ordre.
   ⛔ Données 100 % INVENTÉES, 0 appel réel (Worker, Apps Script, Anthropic, Supabase interceptés).
   NE COUVRE PAS : Safari iOS (Chromium 390 × 844 ≠ iPhone : le geste tactile qui place le curseur à la levée du doigt, le clavier et le zoom ne s'y observent pas) — la sélection est observée
   par ce que la frappe SUIVANTE produit (la valeur est REMPLACÉE, pas complétée), ce qui est le comportement que la personne voit ; sa tenue sur iPhone se vérifie à la recette.
   Banc : tools/banc_seance_v78.js · contrôle négatif : tools/mut_seance_v78.py
   Préfixes : N2V78-A (sélection au focus) · N2V78-B1 (↑ ↓) · N2V78-B2 (remplacer) · N2V78-B3 (fermeture de la bibliothèque) · N2V78-B4 (prescrit par Milo)
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const js = x => String(JSON.stringify(x)).slice(0, 700);
const sortKeys = x => Array.isArray(x) ? x.map(sortKeys) : (x && typeof x === 'object') ? Object.keys(x).sort().reduce((r, k) => { r[k] = sortKeys(x[k]); return r; }, {}) : x;
const canon = x => JSON.stringify(sortKeys(x));
const clone = x => JSON.parse(JSON.stringify(x));

/* Le programme FICTIF : deux jours, des identités (`exId`, `sid`), des retouches (`ed`), un superset, un dropset, un « maxi », un commentaire — tout ce qu'un déplacement ou un remplacement
   ne doit JAMAIS abîmer chez les AUTRES exercices. Une FONCTION : chaque cas repart d'un objet neuf. */
function PROG() {
  const S = (sid, kg, reps, type, rest, extra) => Object.assign({ sid, kg, reps, type, rest }, extra || {});
  return {
    id: 'pV78', name: 'Programme fictif V78', weeks: 6, startDate: '2026-09-07', prescrit: true,
    days: [
      { id: 'dV78a', label: 'Jour A (fictif)', exs: [
        { exId: 'x1', name: 'Développé Couché', note: 'Dos calé, cran 4', sets: [S('s11', 20, 10, 'É', 60), S('s12', 60, 8, 'N', 120, { ed: { kg: 1700000000000 } }), S('s13', 60, 8, 'N', 120)] },
        { exId: 'x2', name: 'Développé Incliné Haltères', note: 'RIR 2', sets: [S('s21', 24, 10, 'N', 90), S('s22', 24, 10, 'N', 90)] },
        { exId: 'x3', name: 'Curl Biceps', note: '', group: 'gV78', groupType: 'super', sets: [S('s31', 14, 12, 'N', 0), S('s32', 14, 12, 'N', 0)] },
        { exId: 'x4', name: 'Extension Triceps Poulie', note: '', group: 'gV78', groupType: 'super', sets: [S('s41', 30, 12, 'N', 90), S('s42', 30, 12, 'N', 90)] },
        { exId: 'x5', name: 'Élévations Latérales', note: 'Dropset fictif', dropChaine: true, sets: [S('s51', 12, 12, 'D', 0), S('s52', 9, 10, 'D', 0), S('s53', 6, 8, 'D', 90)] },
        { exId: 'x6', name: 'Tractions', note: '', sets: [S('s61', 0, 0, 'N', 120, { maxi: true }), S('s62', 0, null, 'N', 120)] }] },
      { id: 'dV78b', label: 'Jour B (fictif)', exs: [
        { exId: 'y1', name: 'Squat à la Barre', note: '', sets: [S('t11', 40, 8, 'É', 60), S('t12', 70, 5, 'N', 180)] },
        { exId: 'y2', name: 'Soulevé de Terre Roumain Barre', note: '', sets: [S('t21', 60, 8, 'N', 150)] },
        { exId: 'y3', name: 'Leg Curl Assis Machine', note: '', sets: [S('t31', 30, 10, 'N', 90)] }] }]
  };
}
/* Un historique FICTIF qui porte les identités du programme : il ne doit pas bouger d'un octet. */
function HIST() {
  return [{ date: '2026-12-10', ts: 1765324800000, id: 1765324800000, progId: 'pV78', progDayId: 'dV78a', progLabel: 'Jour A (fictif)', volume: 1, synced: true, uniConv: 1,
    exs: [{ exId: 'x2', name: 'Développé Incliné Haltères', sets: [{ sid: 's21', kg: 26, reps: 10, type: 'N', done: true }, { sid: 's22', kg: 26, reps: 10, type: 'N', done: true }] }] }];
}
module.exports.PROG = PROG;

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-N2V78. FT-V1278 — ÉDITEUR DE PROGRAMME ET SÉANCE (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }));
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(6000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_n2v78'))return; sessionStorage.setItem('_n2v78','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { console.log('\n─── B-N2V78-' + nom + ' ───'); try { await fn(); } catch (e) { t('N2V78-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };

  const ouvrir = (prog, hist) => pg.evaluate(([p, h]) => {
    document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
    S.programmes = [p]; S.sessions = h || []; S.wkt = null; S.exRestPref = {}; S.defRest = 130; S.customExercises = []; S.prs = {}; persist();
    window.__toasts = []; if (!window.__espionToast) { window.__espionToast = true; const o = window.toast; window.toast = function (m, ty) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; }
    editProg(0);
  }, [prog, hist || []]);
  const prog = () => pg.evaluate(() => JSON.parse(JSON.stringify(S.programmes[0])));
  const copie = () => pg.evaluate(() => JSON.parse(JSON.stringify(_editProgData)));       // ce que l'éditeur tient en cours d'édition (rien n'est enregistré)
  const hist = () => pg.evaluate(() => JSON.parse(JSON.stringify(S.sessions)));
  const enregistrer = () => pg.evaluate(() => { const bt = [...document.querySelectorAll('#ov-prog-edit button')].find(x => /Enregistrer/.test(x.textContent)); bt.click(); });
  const toasts = () => pg.evaluate(() => (window.__toasts || []).slice());
  const raz = () => pg.evaluate(() => { window.__toasts = []; });
  const noms = (p, di) => ((p.days ? p.days[di || 0].exs : p.exs) || []).map(e => e.name);
  const exs = (p, di) => (p.days ? p.days[di || 0].exs : p.exs);
  const CARD = (di, ei) => `.prog-ex-card[data-di="${di}"][data-ei="${ei}"]`;
  const BTN = (di, ei, ch) => `${CARD(di, ei)} [data-ch="${ch}"]`;
  const nb = sel => pg.locator(sel).count();
  /* ⭐ LOT T1 (21/12/2026, GO de Michel ; contre-lecture N°3) — A09 ÉTAIT FRAGILE, PAS L'APP. `_peSel` sélectionne tout de suite PUIS re-sélectionne au tour suivant (`setTimeout(0)`, pour l'iPhone qui replace le curseur à la levée du doigt) : une frappe
     AUTOMATISÉE arrivée dans les ~0-2 ms du focus était sélectionnée puis écrasée (« 9 » puis « 0 » → « 0 ») ; mesuré en Chromium (40 essais par case : 3/40 à 0 ms, 7/40 à 1 ms, 4/40 à 2 ms, 0/40 dès 5 ms, 0/40 thread occupé) ; un doigt ou un clavier met bien plus longtemps.
     On attend donc, après chaque focus, que la re-sélection différée ait EU LIEU : deux minuteries chaînées dans la page (l'ordre des minuteries, jamais un sommeil en ms). ⛔ Aucun libellé de témoin n'est modifié (l'identité d'un témoin est son libellé).
     ⚠️ LIMITE ÉCRITE (défaut latent, non un défaut démontré) : « une automatisation qui tape < ~2 ms après le focus écrase la sélection ; non atteignable par un humain en Chromium ; WebKit non mesuré » — la couverture de la re-sélection différée est la ligne de RECETTE iPhone R-A09, pas ce banc :
     retirer cette re-sélection survit à ce banc (survivant NON OBSERVABLE par le harnais, pas un mutant équivalent : le comportement change sur iPhone). Le témoin déterministe « focus puis frappe synchrone dans le même tour » (rouge sur le code actuel, donc NON activé) est décrit dans BUGS.md. */
  const apresFocus = () => pg.evaluate(() => new Promise(r => setTimeout(() => setTimeout(r, 0), 0)));

  // ═══ A. LA VALEUR SE SÉLECTIONNE TOUTE SEULE AU TOUCHER D'UN CHAMP — charge, répétitions, repos ═══
  await section('A', async () => {
    await ouvrir(PROG());
    const champ = (ch) => `${CARD(0, 0)} .pe-row[data-si="1"] [data-ch="${ch}"]`;     // série 2 du Développé Couché : 60 kg · 8 reps · 120 s
    const attendu = { kg: '60', reps: '8', rest: '120' };
    for (const ch of ['kg', 'reps', 'rest']) {
      await ouvrir(PROG());
      const v0 = await pg.inputValue(champ(ch));
      await pg.focus(champ(ch)); await apresFocus(); await pg.keyboard.type('9');
      const v1 = await pg.inputValue(champ(ch));
      t('N2V78-A0' + ({ kg: 1, reps: 2, rest: 3 })[ch] + ' ⭐⭐ ' + ({ kg: 'la charge', reps: 'les répétitions', rest: 'le repos' })[ch] + ' : au toucher du champ (« ' + v0 + ' »), la valeur est SÉLECTIONNÉE — la frappe suivante la REMPLACE (« 9 », pas « ' + v0 + '9 » ni « 9' + v0 + ' »)',
        v0 === attendu[ch] && v1 === '9', js({ v0, v1 }));
    }
    // le même geste fait par un VRAI toucher (souris : la levée du bouton ne doit pas défaire la sélection)
    for (const ch of ['kg', 'reps', 'rest']) {
      await ouvrir(PROG());
      await pg.click(champ(ch)); await apresFocus(); await pg.keyboard.type('7');
      const v = await pg.inputValue(champ(ch));
      t('N2V78-A0' + ({ kg: 4, reps: 5, rest: 6 })[ch] + ' ⭐ ' + ({ kg: 'charge', reps: 'répétitions', rest: 'repos' })[ch] + ' : un vrai toucher (appui puis levée) garde la sélection — la frappe donne « 7 »', v === '7', js({ v }));
    }
    // sélectionner n'écrit RIEN : tant qu'on n'a pas tapé, le programme est tel qu'avant
    await ouvrir(PROG()); const avant = await copie();
    for (const ch of ['kg', 'reps', 'rest']) { await pg.focus(champ(ch)); await apresFocus(); }
    const apres = await copie();
    t('N2V78-A07 ⛔ le simple toucher des trois champs n\'écrit RIEN (le programme en cours d\'édition est identique, clé par clé : pas de retouche `ed` posée)', canon(avant) === canon(apres), '');
    // un champ vide se touche sans erreur, et la saisie y entre
    await ouvrir(PROG());
    await pg.evaluate(() => { const e = document.querySelector('.prog-ex-card[data-di="0"][data-ei="1"] .pe-row[data-si="0"] [data-ch="rest"]'); e.value = ''; });
    await pg.focus(`${CARD(0, 1)} .pe-row[data-si="0"] [data-ch="rest"]`); await apresFocus(); await pg.keyboard.type('45');
    t('N2V78-A08 un champ VIDE se touche sans erreur et la saisie y entre (« 45 »)', (await pg.inputValue(`${CARD(0, 1)} .pe-row[data-si="0"] [data-ch="rest"]`)) === '45', '');
    // une valeur saisie après la sélection s'ENREGISTRE comme une saisie normale (les setters existants sont inchangés)
    await ouvrir(PROG());
    await pg.focus(champ('kg')); await apresFocus(); await pg.keyboard.type('62.5'); await pg.keyboard.press('Tab');
    await pg.focus(champ('reps')); await apresFocus(); await pg.keyboard.type('6'); await pg.keyboard.press('Tab');
    await pg.focus(champ('rest')); await apresFocus(); await pg.keyboard.type('90'); await pg.keyboard.press('Tab');
    await enregistrer(); const p = await prog(); const s = exs(p)[0].sets[1];
    t('N2V78-A09 ⭐ ce qui est tapé après la sélection s\'ENREGISTRE (62,5 kg · 6 reps · 90 s) et les identités de la série restent (`sid` s12)', s.kg === 62.5 && s.reps === 6 && s.rest === 90 && s.sid === 's12', js(s));
    t('N2V78-A10 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ B1. RÉORDONNER LES EXERCICES (↑ ↓) — l'ordre change, RIEN d'autre ═══
  await section('B1', async () => {
    const H = HIST(), P0 = PROG();
    await ouvrir(PROG(), clone(H));
    t('N2V78-B101 chaque carte porte un bouton ↑ et un bouton ↓ (sauf ↑ sur la première et ↓ sur la dernière : ils sont inactifs)',
      (await nb(BTN(0, 1, 'ex-up'))) === 1 && (await nb(BTN(0, 1, 'ex-down'))) === 1
      && (await pg.locator(BTN(0, 0, 'ex-up')).evaluate(e => e.disabled || e.getAttribute('aria-disabled') === 'true' || e.style.visibility === 'hidden').catch(() => true))
      && (await pg.locator(BTN(0, 5, 'ex-down')).evaluate(e => e.disabled || e.getAttribute('aria-disabled') === 'true' || e.style.visibility === 'hidden').catch(() => true)), '');
    t('N2V78-B102 chaque bouton se vise du pouce (≥ 40 × 40 px)', await pg.locator(BTN(0, 1, 'ex-down')).evaluate(e => { const r = e.getBoundingClientRect(); return r.width >= 40 && r.height >= 40; }).catch(() => false), '');

    // — un exercice libre descend d'un cran : l'ordre change, chaque exercice reste identique à lui-même, rien n'est enregistré avant « Enregistrer » —
    await pg.click(BTN(0, 0, 'ex-down'));
    let c = await copie();
    t('N2V78-B103 ⭐⭐ ↓ sur le Développé Couché : il passe en 2ᵉ position (Incliné · Couché · Curl · Extension · Élévations · Tractions)',
      noms(c).join('|') === 'Développé Incliné Haltères|Développé Couché|Curl Biceps|Extension Triceps Poulie|Élévations Latérales|Tractions', noms(c).join('|'));
    const orig = exs(P0);
    t('N2V78-B104 ⭐⭐ ⛔ chaque exercice est IDENTIQUE à lui-même, clé par clé (exId, sid, retouches `ed`, notes, séries, supersets, dropset, « maxi ») : seul l\'ORDRE a changé',
      exs(c).every(e => canon(e) === canon(orig.find(o => o.exId === e.exId))) && exs(c).length === orig.length, '');
    t('N2V78-B105 ⛔ rien n\'est ENREGISTRÉ tant que la personne n\'a pas touché « Enregistrer » (S.programmes garde l\'ancien ordre) et l\'historique n\'a pas bougé',
      canon(await prog()) === canon(P0) && canon(await hist()) === canon(H), '');
    await enregistrer(); let p = await prog();
    t('N2V78-B106 ⭐ « Enregistrer » écrit le nouvel ordre ; les autres jours, l\'identité du programme et des jours, la durée et la date sont intacts ; l\'historique n\'a pas bougé d\'un octet',
      noms(p).slice(0, 2).join('|') === 'Développé Incliné Haltères|Développé Couché' && canon(p.days[1]) === canon(P0.days[1]) && p.id === 'pV78' && p.days[0].id === 'dV78a' && p.weeks === 6 && p.startDate === '2026-09-07' && canon(await hist()) === canon(H), '');

    // — un exercice libre franchit un superset ENTIER, il ne le coupe jamais —
    await ouvrir(PROG(), clone(H));
    await pg.click(BTN(0, 1, 'ex-down'));                         // l'Incliné descend : le suivant est le superset (Curl + Extension)
    c = await copie();
    t('N2V78-B107 ⭐⭐ ↓ sur l\'Incliné devant un SUPERSET : il saute le superset entier (Couché · Curl · Extension · Incliné · …) — le superset n\'est jamais coupé',
      noms(c).slice(0, 4).join('|') === 'Développé Couché|Curl Biceps|Extension Triceps Poulie|Développé Incliné Haltères', noms(c).join('|'));
    t('N2V78-B108 ⛔ le superset garde son identité (même `group`, `groupType` « super ») et ses deux membres restent CONTIGUS', exs(c)[1].group === 'gV78' && exs(c)[2].group === 'gV78' && exs(c)[1].groupType === 'super' && !exs(c)[0].group && !exs(c)[3].group, js(exs(c).map(e => e.group || null)));
    await ouvrir(PROG(), clone(H));
    await pg.click(BTN(0, 4, 'ex-up'));                           // les Élévations remontent : le précédent est le superset
    c = await copie();
    t('N2V78-B109 ⭐ ↑ sur les Élévations (dropset) derrière un superset : il saute le superset entier (Couché · Incliné · Élévations · Curl · Extension · Tractions) ; son dropset est intact',
      noms(c).join('|') === 'Développé Couché|Développé Incliné Haltères|Élévations Latérales|Curl Biceps|Extension Triceps Poulie|Tractions' && exs(c)[2].dropChaine === true && exs(c)[2].sets.map(s => s.type).join('') === 'DDD', noms(c).join('|'));

    // — un MEMBRE de superset se déplace DANS son superset, jamais en dehors —
    await ouvrir(PROG(), clone(H));
    await pg.click(BTN(0, 2, 'ex-down'));
    c = await copie();
    t('N2V78-B110 ⭐⭐ ↓ sur le Curl (1ᵉʳ membre) : il échange sa place avec l\'Extension DANS le superset (Extension · Curl) ; le groupe est inchangé',
      noms(c).slice(2, 4).join('|') === 'Extension Triceps Poulie|Curl Biceps' && exs(c)[2].group === 'gV78' && exs(c)[3].group === 'gV78' && exs(c).every(e => canon(e) === canon(exs(P0).find(o => o.exId === e.exId))), noms(c).join('|'));
    await ouvrir(PROG(), clone(H)); await raz();
    const refus = await pg.evaluate(() => _moveProgEx(0, 2, -1));
    c = await copie(); const tx = (await toasts()).join(' | ');
    t('N2V78-B111 ⛔⛔ ↑ sur le Curl, qui est en tête de son superset : REFUSÉ et dit (le Curl ne sort pas du superset en silence) — l\'ordre, le groupe et chaque exercice sont inchangés',
      refus === false && canon(c) === canon(P0) && /superset/i.test(tx), js({ refus, tx }));
    await ouvrir(PROG(), clone(H)); await raz();
    const refus2 = await pg.evaluate(() => _moveProgEx(0, 3, 1));
    t('N2V78-B112 ⛔ ↓ sur l\'Extension, dernière du superset : refusé de la même façon', refus2 === false && canon(await copie()) === canon(P0), '');

    // — les bornes, et le bon jour —
    await ouvrir(PROG(), clone(H));
    const b1 = await pg.evaluate(() => [_moveProgEx(0, 0, -1), _moveProgEx(0, 5, 1), _moveProgEx(0, 99, 1), _moveProgEx(7, 0, 1), _moveProgEx(0, 1, 0), _moveProgEx(0, 2, 0), _moveProgEx(0, '1', 1), _moveProgEx(0, -1, 1), _moveProgEx(0, 1, 2)]);
    t('N2V78-B113 ⛔ au bord (↑ sur le 1ᵉʳ, ↓ sur le dernier), sur un index inexistant ou un jour inexistant, avec une direction nulle ou invalide (0, 2) ou un index qui n\'est pas un entier (« 1 ») : rien ne bouge, rien n\'est « réussi » à vide, aucune erreur', b1.every(x => x === false) && canon(await copie()) === canon(P0), js(b1));
    await ouvrir(PROG(), clone(H));
    await pg.click(BTN(1, 0, 'ex-down'));
    c = await copie();
    t('N2V78-B114 ⭐ dans un programme à PLUSIEURS jours, ↓ du Jour B ne touche que le Jour B (Squat passe après le Soulevé) ; le Jour A est identique clé par clé',
      noms(c, 1).join('|') === 'Soulevé de Terre Roumain Barre|Squat à la Barre|Leg Curl Assis Machine' && canon(c.days[0]) === canon(P0.days[0]), noms(c, 1).join('|'));

    // — un programme ANCIEN (un seul jour, exercices à plat, sans identités) se déplace aussi, sans qu'on lui apprenne une seule clé —
    const ANC = { id: 'pAnc', name: 'Ancien V78', weeks: 4, startDate: '2026-08-03', exs: [{ name: 'Développé Couché', note: 'Dos calé', sets: [{ kg: 60, reps: 10 }] }, { name: 'Curl Biceps', sets: [{ kg: 14, reps: 12, type: 'N', rest: 90 }] }] };
    await ouvrir(ANC, []);
    await pg.click(BTN(0, 0, 'ex-down'));
    c = await copie();
    t('N2V78-B115 ⭐ un programme ANCIEN (exercices à plat, sans exId ni sid) : ↓ échange les deux exercices, chacun identique à lui-même, aucune clé ajoutée',
      noms(c).join('|') === 'Curl Biceps|Développé Couché' && canon(c.exs[1]) === canon(ANC.exs[0]) && canon(c.exs[0]) === canon(ANC.exs[1]), '');
    t('N2V78-B116 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ B2. « REMPLACER » DIRECT DANS L'ÉDITEUR — la PLACE reste, l'exercice change ═══
  await section('B2', async () => {
    const H = HIST(), P0 = PROG();
    const NOUVEAU = 'Développé Militaire';
    const remplacer = (di, ei, nom) => pg.evaluate(([d, e, n]) => { _openExPickerForProgReplace(d, e); addExercise(n); }, [di, ei, nom]);
    await ouvrir(PROG(), clone(H));
    t('N2V78-B201 chaque carte porte un bouton « Remplacer »', (await nb(BTN(0, 0, 'ex-replace'))) === 1 && (await nb(BTN(0, 5, 'ex-replace'))) === 1 && (await nb(BTN(1, 2, 'ex-replace'))) === 1, '');
    // — un exercice LIBRE —
    await remplacer(0, 0, NOUVEAU);
    let c = await copie(); const n = exs(c)[0];
    t('N2V78-B202 ⭐⭐ « Remplacer » le Développé Couché par ' + NOUVEAU + ' : même PLACE (1ᵉʳ), nouveau nom, mêmes 3 séries dans le même ORDRE (rôles É · N · N), mêmes répétitions (10 · 8 · 8) et mêmes repos (60 · 120 · 120)',
      noms(c)[0] === NOUVEAU && n.sets.length === 3 && n.sets.map(s => s.type).join('') === 'ÉNN' && n.sets.map(s => s.reps).join(',') === '10,8,8' && n.sets.map(s => s.rest).join(',') === '60,120,120', js(n));
    t('N2V78-B203 ⭐⭐ ⛔ le nouvel exercice ne reçoit RIEN de propre à l\'ancien : aucune charge (inconnue : `null`), aucune retouche `ed`, aucune identité (`exId`, `sid`), aucune consigne — jamais un 60 kg du Développé Couché sur un autre mouvement',
      n.sets.every(s => s.kg === null && s.ed === undefined && s.sid === undefined && s.vide === undefined && s.pdc === undefined) && n.exId === undefined && !n.note, js(n));
    t('N2V78-B204 ⭐⭐ ⛔ tous les AUTRES exercices sont identiques à eux-mêmes, clé par clé (exId, sid, retouches, supersets, dropset) ; le jour B aussi',
      exs(c).slice(1).every((e, i) => canon(e) === canon(exs(P0)[i + 1])) && canon(c.days[1]) === canon(P0.days[1]), '');
    t('N2V78-B205 ⛔ rien n\'est enregistré avant « Enregistrer », et l\'HISTORIQUE n\'a pas bougé d\'un octet', canon(await prog()) === canon(P0) && canon(await hist()) === canon(H), '');
    await enregistrer(); const p = await prog();
    t('N2V78-B206 ⭐ « Enregistrer » écrit le remplacement ; l\'identité du programme et des jours, la durée, la date sont intactes ; l\'historique aussi', noms(p)[0] === NOUVEAU && p.id === 'pV78' && p.days[0].id === 'dV78a' && p.weeks === 6 && canon(await hist()) === canon(H), '');

    // — un MEMBRE de superset : il garde SA PLACE dans le superset, son partenaire n'est pas touché —
    await ouvrir(PROG(), clone(H));
    await remplacer(0, 2, 'Curl Marteau'); c = await copie();
    t('N2V78-B207 ⭐⭐ « Remplacer » le Curl (membre du superset) : le nouvel exercice reste DANS le superset (même `group`, même `groupType`), à la même place ; l\'Extension (partenaire) est identique à elle-même',
      noms(c)[2] === 'Curl Marteau' && exs(c)[2].group === 'gV78' && exs(c)[2].groupType === 'super' && canon(exs(c)[3]) === canon(exs(P0)[3]), js(exs(c).map(e => e.group || null)));
    // — un exercice « maxi » / un dropset : la structure d'un dropset ou la méthode appartiennent à l'ancien —
    await ouvrir(PROG(), clone(H));
    await remplacer(0, 4, 'Oiseau Haltères'); c = await copie(); const dr = exs(c)[4];
    t('N2V78-B208 ⭐ « Remplacer » un exercice en DROPSET : la méthode (palier « D », `dropChaine`) appartient à l\'ancien — le nouvel exercice a 3 séries normales, sans dropset',
      dr.name === 'Oiseau Haltères' && dr.dropChaine === undefined && dr.sets.length === 3 && dr.sets.every(s => s.type === 'N'), js(dr));
    // — remplacer par le MÊME exercice : rien ne change —
    await ouvrir(PROG(), clone(H)); await raz();
    await remplacer(0, 1, 'Développé Incliné Haltères');
    t('N2V78-B209 ⛔ « Remplacer » un exercice par LUI-MÊME ne change rien (clé par clé : ses identités et retouches restent)', canon(await copie()) === canon(P0), '');
    // — un jour ou un index qui n'existe pas : rien, aucune erreur —
    await ouvrir(PROG(), clone(H));
    await pg.evaluate(() => { _openExPickerForProgReplace(9, 9); addExercise('Rameur'); });
    t('N2V78-B210 ⛔ une cible qui n\'existe pas (jour 9, exercice 9) : rien n\'est modifié, aucune erreur de page', canon(await copie()) === canon(P0) && errs.length === 0, errs.join(' | ').slice(0, 200));
    // — le sélecteur se REFERME après un remplacement (il désigne UNE place) et ne laisse pas la cible attendre —
    await ouvrir(PROG(), clone(H));
    await remplacer(0, 5, 'Rowing Barre');
    const st = await pg.evaluate(() => ({ mode: _exPickerMode, ouvert: document.getElementById('mod-ex').classList.contains('open'), cible: _progRepl }));
    t('N2V78-B211 ⛔ après un remplacement, le sélecteur est FERMÉ, revenu au mode normal et SANS cible en attente (un 2ᵉ choix ne remplacerait pas une 2ᵉ fois, en silence)', st.mode === 'workout' && st.ouvert === false && st.cible === null, js(st));
    t('N2V78-B212 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ B3. FERMER LA BIBLIOTHÈQUE OUVRE LE PREMIER EXERCICE AJOUTÉ (S15) ═══
  await section('B3', async () => {
    const setup = () => pg.evaluate(() => {
      document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
      S.programmes = []; S.sessions = []; S.customExercises = []; S.prs = {}; S.wkt = { date: today(), exs: [{ name: 'Développé Couché', sets: [{ kg: 60, reps: 8, type: 'N', done: false }] }] };
      _expandedEx = 0; persist(); goScreen('log', document.getElementById('nb-log')); renderExBlocks();
    });
    await setup();
    const r = await pg.evaluate(() => { openExPicker(); addExercise('Squat à la Barre'); addExercise('Tractions'); addExercise('Curl Biceps'); const pendant = _expandedEx; closeExPicker(); return { pendant, apres: _expandedEx, n: S.wkt.exs.length }; });
    t('N2V78-B301 ⭐⭐ ajouter trois exercices puis FERMER la bibliothèque : l\'exercice ouvert est le PREMIER des trois (index 1, Squat), pas le dernier (index 3)', r.n === 4 && r.apres === 1, js(r));
    const ouverts = await pg.evaluate(() => [...document.querySelectorAll('[id^="ex-block-"]')].filter(e => !e.classList.contains('ex-mini')).map(e => e.id));   // un bloc REPLIÉ porte `ex-mini`, le bloc OUVERT ne la porte pas
    t('N2V78-B302 ⭐ ce que l\'écran montre : le bloc du 1ᵉʳ exercice ajouté est le seul ouvert (le dernier ajouté est replié)', ouverts.join(',') === 'ex-block-1', js(ouverts));
    // un seul ajout : inchangé
    await setup();
    const r1 = await pg.evaluate(() => { openExPicker(); addExercise('Tractions'); closeExPicker(); return _expandedEx; });
    t('N2V78-B303 ⛔ UN seul exercice ajouté : c\'est lui qui s\'ouvre (comportement d\'avant, inchangé)', r1 === 1, js(r1));
    // aucun ajout : l'exercice ouvert ne bouge pas
    await setup();
    const r0 = await pg.evaluate(() => { _expandedEx = 0; openExPicker(); closeExPicker(); return _expandedEx; });
    t('N2V78-B304 ⛔ ouvrir puis fermer la bibliothèque SANS rien ajouter : l\'exercice ouvert ne bouge pas', r0 === 0, js(r0));
    // le repère ne survit pas à la fermeture : une 2ᵉ ouverture repart de zéro
    const r2 = await pg.evaluate(() => { openExPicker(); addExercise('Rowing Barre'); closeExPicker(); const a = _expandedEx; openExPicker(); addExercise('Dips'); addExercise('Pompes'); closeExPicker(); return { a, b: _expandedEx, n: S.wkt.exs.length }; });
    t('N2V78-B305 ⭐ le repère ne survit pas à la fermeture : à la 2ᵉ ouverture, c\'est le 1ᵉʳ des deux NOUVEAUX exercices qui s\'ouvre (pas le 1ᵉʳ de la fois d\'avant)', r2.b === r2.n - 2, js(r2));
    // l'ajout à l'éditeur de programme n'est pas concerné (mode « prog ») : aucun exercice de la séance ne s'ouvre
    await setup();
    const rp = await pg.evaluate(() => { S.wkt.exs.push({ name: 'Tractions', sets: [{ kg: 0, reps: 5, type: 'N', done: false }] }, { name: 'Curl Biceps', sets: [{ kg: 10, reps: 8, type: 'N', done: false }] }); _expandedEx = 0; S.programmes = [{ id: 'pB3', name: 'B3', days: [{ id: 'd', label: 'J', exs: [{ name: 'Rowing Barre', sets: [{ kg: null, reps: 10, type: 'N' }] }] }] }]; persist(); editProg(0); const a = _expandedEx; _openExPickerForProg(0); addExercise('Dips'); addExercise('Pompes'); closeExPicker(); return { a, b: _expandedEx, n: _editProgData.days[0].exs.length }; });
    t('N2V78-B306 ⛔ l\'éditeur de programme (mode « prog ») ajoute ses exercices comme avant (3 au total) et ne déplace pas l\'exercice ouvert de la séance', rp.n === 3 && rp.a === rp.b, js(rp));
    t('N2V78-B307 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  // ═══ B4. « PRESCRIT PAR MILO » : LA MENTION DISENT D'OÙ VIENT UNE CHARGE QUE MILO A ÉCRITE ═══
  await section('B4', async () => {
    const N_INC = 'Développé Incliné Haltères';
    const MS = (kg, reps, extra) => Object.assign({ kg, reps, type: 'N', rest: 60, maxi: false }, extra || {});
    const ANC = (jours, nom, sets) => ({ progLabel: 'Séance libre', date: '@' + jours, exs: [{ name: nom, sets: sets.map(([kg, reps]) => ({ kg, reps, type: 'N', done: true })) }], volume: 1, synced: true, uniConv: 1 });
    const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const setup = (hist) => pg.evaluate(([h, isoS]) => {
      document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
      S.customExercises = []; S.prs = {}; S.exRestPref = {}; S.defRest = 130; S.bw = 80; S.programmes = [];
      S.sessions = h.map(s => { const j = +String(s.date).slice(1); return Object.assign({}, s, { date: new Date(Date.now() - j * 864e5).toISOString().slice(0, 10), ts: Date.now() - j * 864e5, id: Date.now() - j * 864e5 }); });
      S.wkt = null; _expandedEx = null; _exPickerMode = 'workout'; persist(); goScreen('log', document.getElementById('nb-log'));
    }, [hist, null]);
    const milo = (nom, sets) => pg.evaluate(([n, ss]) => { _pendingMiloSessions = [{ label: 'Séance fictive', exs: [{ name: n, sets: ss }] }]; _miloPendingIdx = 0; _miloPendingBtn = null; S.wkt = null; _startSessionFromMilo(0, null); }, [nom, sets]);
    const mention = () => pg.evaluate(() => { _expandedEx = 0; goScreen('log', document.getElementById('nb-log')); renderExBlocks(); const el = document.querySelector('#ex-block-0 .ex-prov'); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; });
    const kg = () => pg.evaluate(() => S.wkt.exs[0].sets.map(s => s.kg).join(','));
    const cycle = (ei, si) => pg.evaluate(([e, s]) => { cycleType(e, s); }, [ei, si]);

    await setup([ANC(3, N_INC, [[14, 5], [18, 5], [24, 5]])]); await milo(N_INC, [MS(50, 5), MS(52, 5), MS(0, 5)]);
    let m = await mention();
    t('N2V78-B401 ⭐⭐ Milo prescrit 50 et 52 kg : la carte le DIT — « Charges : prescrit par Milo (séries 1-2) · dernière fois : jj/mm (séance libre) (série 3) » (la 3ᵉ vient de l\'historique)',
      /^Charges : prescrit par Milo \(séries 1-2\) · dernière fois : \d\d\/\d\d \(séance libre\) \(série 3\)$/.test(m), js(m));
    t('N2V78-B402 ⛔ la mention ne CHANGE aucune valeur : 50 · 52 · 24 (la 3ᵉ, de l\'historique)', (await kg()) === '50,52,24', await kg());
    await cycle(0, 0);
    t('N2V78-B403 ⭐⭐ ⛔ après un changement de type, les charges ÉCRITES par Milo (50 · 52) ne sont JAMAIS réécrites ; seule celle de l\'historique suit sa référence (18)', (await kg()) === '50,52,18', await kg());
    await pg.evaluate(() => { upSet(0, 0, 'kg', '55'); });
    m = await mention();
    t('N2V78-B404 ⭐ une charge de Milo que la personne CHANGE (55) n\'est plus « prescrite par Milo » : la mention ne cite plus que la série 2', /prescrit par Milo \(série 2\)/.test(m) && !/séries? 1/.test(m.split('·')[0]), js(m));
    await setup([]); await milo(N_INC, [MS(40, 5), MS(40, 5), MS(40, 5)]);
    m = await mention();
    t('N2V78-B405 ⭐ Milo écrit toutes les charges, aucun historique : « Charges : prescrit par Milo (séries 1-3) »', m === 'Charges : prescrit par Milo (séries 1-3)', js(m));
    await setup([ANC(3, N_INC, [[14, 5], [18, 5], [24, 5]])]); await milo(N_INC, [MS(0, 5, { vide: true, ecrit: true }), MS(0, 5), MS(0, 5)]);
    m = await mention();
    t('N2V78-B406 ⛔ un « à vide » ÉCRIT par Milo n\'est pas une charge en kilos : la mention ne le cite pas (« prescrit par Milo » absent), les séries 2-3 disent « dernière fois »', !/prescrit par Milo/.test(m) && /dernière fois/.test(m), js(m));
    await setup([]); await milo('Zorglub Presse Quantique', [MS(0, 8), MS(0, 8), MS(0, 8)]);
    m = await mention();
    t('N2V78-B407 ⛔ Milo ne précise AUCUNE charge et il n\'y a aucun historique : aucune mention (jamais « prescrit par Milo » sur une charge inconnue)', m === '' && (await kg()) === ',,', js({ m, kg: await kg() }));
    t('N2V78-B408 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });
  await cx.close();
};
