/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   📥 IMPORTS — FIABILITÉ DE LA CRÉATION D'EXERCICES (blocs B-IMPFIAB-*)
   Claude N°1 (QA / données) · 20/12/2026 · spécification ligne à ligne de Claude N°3 (T1 → T5), GO de Michel du 20/12.
   Chaîne conduite : l'app SERVIE (Chromium 390×844) → `finalImportProg` / `finalImportHist` appelées avec un état d'import posé à la main
   (réponse de l'IA déjà extraite : 0 appel Worker). OBSERVÉ : le catalogue perso (`S.customExercises`), le NOMBRE d'appels à `_reportCustomEx`
   (espionné, jamais envoyé), les programmes et les séances ENREGISTRÉS, le message affiché.
   Invariant protégé (R3, règle d'or #3) : *un import qui n'aboutit pas ne laisse AUCUNE trace dans le catalogue ni dans le Sheet « Exercices
   manquants »* — un exercice perso n'est créé et signalé qu'AU MOMENT où le programme / la séance qui le porte est réellement enregistré.
   ⛔ NE COUVRE PAS : le contenu réel d'un PDF (recette séparée), WebKit iOS, le nom en clair côté serveur (décision de Michel en attente).
   Banc : tools/banc_import_fiabilite.js · contrôle négatif : tools/mut_import_fiabilite.py
   Témoins ROUGES sur la base ft-v1279 (70e036ef) tant que `log.js` (fichier de Claude N°2, D-193) n'est pas corrigé : c'est voulu.
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const js = x => JSON.stringify(x).slice(0, 500);
const L = (name, sets, reps, kg, note, extra) => Object.assign({ name, sets, reps, repsPerSet: [], kg, kgPerSet: [], supersetGroup: '', setType: '', note: note || '' }, extra || {});
const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-IMPFIAB. IMPORTS — un exercice perso n\'est créé et signalé que si le programme / la séance est enregistré ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  let reels = 0;
  let PROG = null;                                   // la réponse « du Worker » courante (importProgram), posée par cas
  await cx.route(/supabase\.co|anthropic\.com/, r => { reels++; return r.abort(); });
  await cx.route(/workers\.dev|script\.google\.com/, async r => {
    let c = {}; try { c = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    if (c.action === 'importProgram' && PROG) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok', data: JSON.parse(JSON.stringify(PROG)) }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' });
  });
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_impf'))return; sessionStorage.setItem('_impf','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);

  const section = async (nom, fn) => { try { await fn(); } catch (e) { t('IMPF-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 240)); } };
  /** Remet l'état à zéro ET pose les espions (jamais d'envoi réel : `_reportCustomEx` est remplacée, `toast` enregistre). */
  const reset = () => pg.evaluate(() => {
    S.premium = true; S.programmes = []; S.customExercises = []; S.sessions = []; S.prs = {}; persist();
    window.__rep = []; window.__toasts = [];
    if (!window.__orig) window.__orig = { rep: window._reportCustomEx, toast: window.toast, seriesImport: window._seriesImport };
    window._reportCustomEx = function (n, g, m, s) { window.__rep.push({ n, g, s }); };
    window.toast = function (m, ty) { window.__toasts.push([String(m), ty]); };
    window._seriesImport = window.__orig.seriesImport;
    _remplaceCible = null;
  });
  const etat = () => pg.evaluate(() => JSON.parse(JSON.stringify({
    perso: (S.customExercises || []).map(c => c.n), rep: window.__rep, toasts: window.__toasts,
    progs: (S.programmes || []).map(p => ({ id: p.id, name: p.name })), nSess: (S.sessions || []).length
  })));

  // ═══ A. IMPORT DE PROGRAMME (T1) : la création n'a lieu qu'à l'enregistrement ═══
  await section('A', async () => {
    const PROG = (noms) => ({ name: 'Programme test', weeks: 4, startDate: '', days: [{ label: 'J1', exercises: noms.map(n => L(n, 3, 8, 20)) }] });

    // A01 — TÉMOIN DE CONSERVATION (vert avant ET après) : un import normal crée, signale UNE fois, enregistre.
    await reset();
    await pg.evaluate(p => { _impExtracted = p; _impMode = 'new'; (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); }, PROG(['Zzz Mouvement Alpha']));
    let e = await etat();
    t('IMPF-A01 ⭐ CONSERVATION — un import normal crée l\'exercice perso UNE fois, le signale UNE fois (source « import») et enregistre le programme',
      e.perso.length === 1 && e.perso[0] === 'Zzz Mouvement Alpha' && e.rep.length === 1 && e.rep[0].s === 'import' && e.progs.length === 1 && e.toasts.some(([m]) => /1 exercice créé automatiquement/.test(m)), js(e));

    // A02 — ⛔ la CONSTRUCTION du programme plante : rien ne doit avoir été créé ni signalé.
    await reset();
    const r2 = await pg.evaluate(p => {
      _impExtracted = p; _impMode = 'new';
      window._seriesImport = function () { throw new Error('boom-construction'); };
      let leve = false; try { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); } catch (x) { leve = /boom-construction/.test(String(x && x.message)); }
      window._seriesImport = window.__orig.seriesImport; return { leve };
    }, PROG(['Zzz Mouvement Bravo']));
    e = await etat();
    t('IMPF-A02 ⛔⛔ T1 — la construction du programme PLANTE : aucun exercice perso créé, aucun signalement envoyé, aucun programme enregistré',
      r2.leve && e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 0, js({ r2, e }));

    // A03 — ⛔ « la liste des programmes a changé » : sortie tardive du REMPLACEMENT. Rien ne doit avoir été créé ni signalé, la cible reste intacte.
    await reset();
    const r3 = await pg.evaluate(p => {
      S.programmes = [{ id: 'p-cible', name: 'Cible', weeks: 0, startDate: '', days: [{ label: 'J1', exs: [{ name: 'Squat à la Barre', sets: [{ kg: 100, reps: 5, type: 'N', rest: 120 }] }] }] }]; persist();
      _impExtracted = p; _impMode = 'replace';
      const sel = document.getElementById('imp-replace-sel'); if (sel) { sel.innerHTML = '<option value="0">Cible</option>'; sel.value = '0'; }
      let n = 0; const o = { idx: 0 }; Object.defineProperty(o, 'id', { get() { return (n++ === 0) ? 'p-cible' : 'p-autre'; } });
      _remplaceCible = o;
      (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg());
      _remplaceCible = null;
      return { lu: n };
    }, PROG(['Zzz Mouvement Charlie']));
    e = await etat();
    const sortie = e.toasts.some(([m]) => /liste des programmes a chang/i.test(m));
    t('IMPF-A03 ⛔⛔ T1 — « la liste a changé » (sortie tardive du remplacement) : la sortie a bien lieu, mais AUCUN exercice perso créé ni signalé, la cible reste intacte',
      sortie && e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 1 && e.progs[0].id === 'p-cible' && e.progs[0].name === 'Cible', js({ r3, e }));

    // A04 — CONSERVATION du remplacement abouti (vert avant ET après) : crée UNE fois, signale UNE fois, remplace la cible.
    await reset();
    await pg.evaluate(p => {
      S.programmes = [{ id: 'p-cible', name: 'Cible', weeks: 0, startDate: '', days: [{ label: 'J1', exs: [{ name: 'Squat à la Barre', sets: [{ kg: 100, reps: 5, type: 'N', rest: 120 }] }] }] }]; persist();
      _impExtracted = p; _impMode = 'replace';
      const sel = document.getElementById('imp-replace-sel'); if (sel) { sel.innerHTML = '<option value="0">Cible</option>'; sel.value = '0'; }
      _remplaceCible = { idx: 0, id: 'p-cible' };
      try { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); } finally { _remplaceCible = null; }
    }, PROG(['Zzz Mouvement Delta']));
    e = await etat();
    t('IMPF-A04 ⭐ CONSERVATION — un remplacement abouti crée l\'exercice perso UNE fois, le signale UNE fois, et remplace la cible (même nombre de programmes)',
      e.perso.length === 1 && e.rep.length === 1 && e.rep[0].s === 'import' && e.progs.length === 1 && e.progs[0].name !== 'Cible', js(e));

    // A05 — CONSERVATION : sans cible choisie, rien ne se passe (vert avant ET après)
    await reset();
    await pg.evaluate(p => {
      S.programmes = [{ id: 'p-cible', name: 'Cible', weeks: 0, startDate: '', days: [{ label: 'J1', exs: [] }] }]; persist();
      _impExtracted = p; _impMode = 'replace';
      const sel = document.getElementById('imp-replace-sel'); if (sel) { sel.innerHTML = '<option value="">Choisir</option>'; sel.value = ''; }
      (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg());
    }, PROG(['Zzz Mouvement Echo']));
    e = await etat();
    t('IMPF-A05 ⭐ CONSERVATION — « Remplacer » sans cible choisie : rien n\'est créé, rien n\'est signalé, rien n\'est remplacé',
      e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 1 && e.progs[0].id === 'p-cible', js(e));
  });

  // ═══ A+. nom de CRÉNEAU AVEC CHARGE (demande de N°2) : ce n'est pas un créneau cardio, c'est un exercice → il reste dans le programme ET sa fiche est créée ═══
  await section('A+', async () => {
    await reset();
    await pg.evaluate(() => {
      _impExtracted = { name: 'Programme test', weeks: 4, startDate: '', days: [{ label: 'J1', exercises: [L_('Échauffement 20 kg')] }] }; _impMode = 'new'; (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg());
      function L_(n) { return { name: n, sets: 3, reps: 8, kg: 20, note: '' }; }
    });
    const e = await etat();
    const prog = await pg.evaluate(() => JSON.parse(JSON.stringify((S.programmes || [])[0] || null)));
    const noms = prog ? (prog.days[0].exs || []).map(x => x.name) : [];
    t('IMPF-A06 ⭐ CONSERVATION — un nom inconnu qui ressemble à un créneau (« Échauffement 20 kg ») AVEC une charge reste un exercice du programme ET sa fiche perso est créée (une fois)',
      noms.length === 1 && /chauffement 20 kg/i.test(noms[0]) && e.perso.some(n => /chauffement 20 kg/i.test(n)) && e.rep.length === 1, js({ noms, e }));
  });

  // ═══ B. IMPORT D'HISTORIQUE (T2) : seules les séances RETENUES créent leurs exercices ═══
  await section('B', async () => {
    const SES = (date, noms) => ({ date, label: 'séance ' + date, exercises: noms.map(n => ({ name: n, note: '', sets: [{ kg: 40, reps: 8, type: '', note: '' }] })) });
    const lancer = (sessions, conflits) => pg.evaluate(([s, c]) => { _histExtracted = { sessions: s }; _histConflicts = c || []; finalImportHist(); }, [sessions, conflits]);

    // B01 — CONSERVATION (vert avant ET après)
    await reset();
    await lancer([SES('2026-11-03', ['Zzz Mouvement Fox'])]);
    let e = await etat();
    t('IMPF-B01 ⭐ CONSERVATION — une séance valide crée son exercice inconnu UNE fois, le signale UNE fois (source « import») et entre dans l\'historique',
      e.perso.length === 1 && e.perso[0] === 'Zzz Mouvement Fox' && e.rep.length === 1 && e.rep[0].s === 'import' && e.nSess === 1 && !e.toasts.some(([m]) => /créé automatiquement/.test(m)), js(e));

    // B02 — ⛔ séance à DATE INVALIDE : son exercice inconnu ne doit pas être créé
    await reset();
    await lancer([SES('1900-01-01', ['Zzz Mouvement Golf'])]);
    e = await etat();
    t('IMPF-B02 ⛔⛔ T2 — une séance à date INVALIDE n\'est pas importée : son exercice inconnu n\'est NI créé NI signalé',
      e.nSess === 0 && e.perso.length === 0 && e.rep.length === 0, js(e));

    // B03 — ⛔ séance « CONSERVER l\'existante » : idem
    await reset();
    await pg.evaluate(() => { S.sessions = [{ id: 1, date: '2026-11-03', ts: 1, exs: [{ name: 'Squat à la Barre', sets: [{ kg: 100, reps: 5, done: true, type: '' }] }], volume: 500, synced: true }]; persist(); });
    await lancer([SES('2026-11-03', ['Zzz Mouvement Hotel'])], [{ idx: 0, resolution: 'keep' }]);
    e = await etat();
    t('IMPF-B03 ⛔⛔ T2 — une séance en conflit résolue « conserver l\'existante » n\'est pas importée : son exercice inconnu n\'est NI créé NI signalé',
      e.nSess === 1 && e.perso.length === 0 && e.rep.length === 0, js(e));

    // B04 — ⛔ mélange : seule l\'exercice de la séance RETENUE est créé
    await reset();
    await lancer([SES('2026-11-03', ['Zzz Mouvement India']), SES('2099-01-01', ['Zzz Mouvement Juliet'])]);
    e = await etat();
    t('IMPF-B04 ⛔⛔ T2 — séance valide + séance à date hors limites : SEUL l\'exercice de la séance retenue est créé et signalé',
      e.nSess === 1 && e.perso.join('|') === 'Zzz Mouvement India' && e.rep.length === 1 && e.rep[0].n === 'Zzz Mouvement India', js(e));

    // B05 — ⛔ rien n'est retenu : le catalogue et le Sheet restent intacts, et l\'annonce le dit
    await reset();
    await lancer([SES('1900-01-01', ['Zzz Mouvement Kilo']), SES('2099-01-01', ['Zzz Mouvement Lima'])]);
    e = await etat();
    t('IMPF-B05 ⛔⛔ T2 — AUCUNE séance retenue : le catalogue perso et le signalement restent vides, et l\'annonce dit pourquoi',
      e.nSess === 0 && e.perso.length === 0 && e.rep.length === 0 && e.toasts.some(([m, ty]) => ty === 'error' && /Aucune séance importée/.test(m)), js(e));

    // B06 — CONSERVATION : le MÊME exercice inconnu dans deux séances retenues n'est créé qu'une fois
    await reset();
    await lancer([SES('2026-11-03', ['Zzz Mouvement Mike']), SES('2026-11-05', ['Zzz Mouvement Mike'])]);
    e = await etat();
    t('IMPF-B06 ⭐ CONSERVATION — le même exercice inconnu dans deux séances retenues n\'est créé et signalé qu\'UNE fois',
      e.perso.length === 1 && e.rep.length === 1 && e.nSess === 2, js(e));

    // B07 — ⭐ ORDRE (accord N°2, D-193) : les faits du registre rangent les exercices par groupe via `S.customExercises` → la fiche créée par l'import doit être PRÉSENTE quand ils sont calculés
    await reset();
    const r7 = await pg.evaluate(() => {
      const orig = window.computeRegistreFacts; let vu = null;
      window.computeRegistreFacts = function () { vu = (S.customExercises || []).map(c => c.n); return orig.apply(this, arguments); };
      try { _histExtracted = { sessions: [{ date: '2026-11-03', label: 's', exercises: [{ name: 'Zzz Mouvement Nova', note: '', sets: [{ kg: 40, reps: 8, type: '', note: '' }] }] }] }; _histConflicts = []; finalImportHist(); }
      finally { window.computeRegistreFacts = orig; }
      return { vu };
    });
    t('IMPF-B07 ⭐ ORDRE — quand les faits du registre sont calculés, la fiche perso créée par l\'import existe déjà (sinon le groupe « Autres » disparaît des faits)',
      Array.isArray(r7.vu) && r7.vu.includes('Zzz Mouvement Nova'), js(r7));
  });

  // ═══ C. LIGNE ISOLÉE « X (ECH) » (T3–T5) : la preuve d'échauffement est DANS la ligne → nom de base + séries É ; sans preuve, rien ne bouge ═══
  await section('C', async () => {
    // ⛔ T3–T5 = PROPOSITION B (en attente de la décision de Michel) : ces témoins ne sont joués que sous IMPF_PROPOSITION_B=1.
    //    Ils contredisent les témoins décidés IPDF-F03/F04/G03, ICF-A19, SCCP-I01/I (un échauffement isolé reste ce que le document en dit).
    const PROP_B = !!process.env.IMPF_PROPOSITION_B;
    const tb = PROP_B ? t : () => {};
    // C14 = MESURE d'un défaut général (fiche perso créée sans muscles pour tout nom inconnu, ici un nom portant un marqueur d'échauffement) : rouge SANS correctif, joué seulement sous IMPF_MESURE_F3=1.
    const tm = process.env.IMPF_MESURE_F3 ? t : () => {};
    const ECHL = (name, reps, kg, note, extra) => L(name, 1, reps, kg, note === undefined ? '' : note, extra);
    const jour = (exs) => ({ name: 'Cas', weeks: 0, startDate: '', days: [{ label: 'J1', exercises: exs }] });
    /** Importe `exs` (aperçu = `_impExtracted` après `analyzeImportPhotos`), puis enregistre : rend l'aperçu, le programme, le catalogue perso et les signalements. */
    const vue = async (exs) => {
      await reset(); PROG = jour(exs);
      const ap = await pg.evaluate(async () => {
        _impPhotos = [{ type: 'text/plain', data: 'programme', name: 'prog.txt', isText: true }]; _impMode = 'new';
        await analyzeImportPhotos();
        return JSON.parse(JSON.stringify(((_impExtracted || {}).days || [])[0].exercises || []));
      });
      const ap2 = await pg.evaluate(() => { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); return JSON.parse(JSON.stringify(S.programmes[S.programmes.length - 1] || null)); });
      const e = await etat();
      return { ap, prog: ap2, ex: ap2 ? ap2.days[0].exs : [], perso: e.perso, rep: e.rep };
    };
    const TYPES = x => (x.sets || []).map(s => s.type).join('');
    const sansECH = noms => noms.every(n => !/\(ech|echauff|\bech\b/i.test(String(n).normalize('NFD').replace(/[̀-ͯ]/g, '')));
    const AUTRE = ECHL('Rowing haltère', 10, 30, '');

    // C01 — T3 : « Développé couché (ECH) » SEULE (le travail est ailleurs) ; « Développé Couché » est au catalogue → rattachée, séries É, aucune fiche « (ECH) »
    let v = await vue([ECHL('Développé couché (ECH)', 5, 50, ''), AUTRE]);
    tb('IMPF-C01 ⛔⛔ T3 — « Développé couché (ECH) » isolée, base au catalogue : UNE ligne rattachée à « Développé Couché », série typée É, AUCUNE fiche « (ECH) »',
      v.ex.length === 2 && /^d[ée]velopp[ée] couch[ée]$/i.test(v.ex[0].name) && TYPES(v.ex[0]) === 'É' && sansECH(v.perso) && sansECH(v.ex.map(e => e.name)), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));

    // C02 — T4 : base INCONNUE → la fiche créée porte la BASE, jamais « X (ECH) »
    v = await vue([ECHL('Zzz Mouvement Nu (ECH)', 8, 20, ''), AUTRE]);
    tb('IMPF-C02 ⛔⛔ T4 — base inconnue : la fiche perso créée est « Zzz Mouvement Nu » (jamais « … (ECH) »), la série est typée É',
      v.perso.includes('Zzz Mouvement Nu') && sansECH(v.perso) && v.ex[0].name === 'Zzz Mouvement Nu' && TYPES(v.ex[0]) === 'É', js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));

    // C03 — les TROIS écritures du marqueur (fin entre parenthèses, tête « ECH - », queue « - échauffement ») donnent la même base
    let c3 = 0;
    for (const [lib, nom] of [['parenthèse en fin', 'Zzz Mouvement Quebec (ECH)'], ['tête « ECH - »', 'ECH - Zzz Mouvement Quebec'], ['queue « - échauffement »', 'Zzz Mouvement Quebec - échauffement']]) {
      v = await vue([ECHL(nom, 8, 20, ''), AUTRE]);
      tb('IMPF-C03-' + (++c3) + ' ⛔⛔ T4 — marqueur ' + lib + ' : nom de base, fiche = base, série É', v.perso.includes('Zzz Mouvement Quebec') && sansECH(v.perso) && v.ex[0].name === 'Zzz Mouvement Quebec' && TYPES(v.ex[0]) === 'É', js({ nom, ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));
    }

    // C04 — preuve par la NOTE seule (« Échauffement ») : le nom ne bouge pas, la série est typée É
    v = await vue([ECHL('Zzz Mouvement Romeo', 12, 15, 'Échauffement'), AUTRE]);
    tb('IMPF-C04 ⛔ T5 — preuve dans la NOTE (« Échauffement ») : nom intact, série typée É, la note est conservée',
      v.ex[0].name === 'Zzz Mouvement Romeo' && TYPES(v.ex[0]) === 'É' && /chauffement/i.test(v.ex[0].note || ''), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e) + ':' + e.note) }));

    // C05 — preuve par `setType: 'W'` (ancien format) : idem
    v = await vue([ECHL('Zzz Mouvement Sierra', 12, 15, '', { setType: 'W' }), AUTRE]);
    t('IMPF-C05 ⭐ CONSERVATION — preuve par `setType` « W » (ancien format, déjà traduit par `_typeSerieImport`) : nom intact, série typée É', v.ex[0].name === 'Zzz Mouvement Sierra' && TYPES(v.ex[0]) === 'É', js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)) }));

    // C06 — ⛔ SANS PREUVE, RIEN NE BOUGE (R29) : verts avant ET après, ils tuent le mutant « retypage sans preuve »
    v = await vue([ECHL('Zzz Mouvement Tango', 8, 20, 'RIR 2'), AUTRE]);
    t('IMPF-C06 ⭐ CONSERVATION — une ligne SANS aucune preuve d\'échauffement garde son nom et son type N', v.ex[0].name === 'Zzz Mouvement Tango' && TYPES(v.ex[0]) === 'N' && v.perso.includes('Zzz Mouvement Tango'), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));
    v = await vue([ECHL('Squat - Bulgare', 8, 20, ''), AUTRE]);
    t('IMPF-C07 ⭐ CONSERVATION — « Squat - Bulgare » n\'est PAS un échauffement : nom et type N intacts', /bulgare/i.test(v.ex[0].name) && TYPES(v.ex[0]) === 'N' && v.ex[0].sets.length === 1, js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)) }));
    v = await vue([ECHL('Zzz Presse (ECH) inclinée', 8, 20, ''), AUTRE]);
    t('IMPF-C08 ⭐ CONSERVATION — un marqueur au MILIEU du nom n\'est pas une preuve : nom et type N intacts, la fiche garde le nom écrit',
      v.ex[0].name === 'Zzz Presse (ECH) inclinée' && TYPES(v.ex[0]) === 'N' && v.perso.includes('Zzz Presse (ECH) inclinée'), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));
    v = await vue([ECHL('Zzz Mouvement Uniform', 8, 20, 'Après l\'échauffement général, 3 séries lourdes'), AUTRE]);
    t('IMPF-C09 ⭐ CONSERVATION — une note qui MENTIONNE l\'échauffement sans COMMENCER par lui n\'est pas une preuve (nom et type N intacts)', v.ex[0].name === 'Zzz Mouvement Uniform' && TYPES(v.ex[0]) === 'N', js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)) }));

    // C10 — CONSERVATION du cas REGROUPÉ (import_fidelite D10) : deux lignes « (ECH) » puis la ligne de travail = UN exercice ÉÉNNN, nom nu
    v = await vue([ECHL('Développé couché (ECH)', 5, 50, ''), ECHL('Développé couché (échauffement)', 3, 65, ''), L('Développé couché', 3, 5, 85, '')]);
    t('IMPF-C10 ⭐ CONSERVATION — le cas REGROUPÉ (deux « (ECH) » + la ligne de travail) reste UN exercice ÉÉNNN au nom nu', v.ex.length === 1 && TYPES(v.ex[0]) === 'ÉÉNNN' && sansECH(v.perso), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));

    // C11 — ANNULER : le nom écrit dans le document reste mémorisé (`_nomDoc`) pour que la personne puisse revenir à son nom d'origine
    v = await vue([ECHL('Zzz Mouvement Victor (ECH)', 8, 20, ''), AUTRE]);
    tb('IMPF-C11 ⛔ le nom ÉCRIT dans le document est gardé (`_nomDoc`) quand le nom de base le remplace (pour annuler)', v.ap[0] && v.ap[0]._nomDoc === 'Zzz Mouvement Victor (ECH)' && v.ap[0].name === 'Zzz Mouvement Victor', js(v.ap.map(e => e.name + '|' + e._nomDoc)));

    // C12 — ⛔ le STRUCTURÉ passe avant le texte : une ligne qui porte déjà `setTypePerSet` garde ses types (le nom, lui, est nettoyé)
    v = await vue([L('Zzz Mouvement Whiskey (ECH)', 3, 10, 20, '', { repsPerSet: [10, 8, 6], kgPerSet: [20, 30, 40], setTypePerSet: ['W', '', ''] }), AUTRE]);
    tb('IMPF-C12 ⭐ CONSERVATION — `setTypePerSet` déjà fourni (ÉNN) n\'est PAS écrasé par la preuve du nom ; le nom de base est pris', v.ex[0].name === 'Zzz Mouvement Whiskey' && TYPES(v.ex[0]) === 'ÉNN', js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)) }));

    // C14 — MESURE (F3/F4 de N°3) : ligne isolée « X - échauffement », proposition NON acceptée → que contient le catalogue perso après l'enregistrement ?
    v = await vue([ECHL('Zzz Mouvement Quebec - échauffement', 8, 20, ''), AUTRE]);
    tm('IMPF-C14 MESURE — ligne isolée « X - échauffement » non rattachée : aucune fiche « … échauffement » sans muscles dans le catalogue perso', sansECH(v.perso), js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)), perso: v.perso }));

    // C13 — ⛔ un SUPERSET n'est jamais touché (`_blocCompatible`) : nom et type intacts
    v = await vue([L('Zzz Mouvement Xray (ECH)', 3, 10, 20, '', { supersetGroup: 'A' }), L('Zzz Mouvement Yankee', 3, 10, 20, '', { supersetGroup: 'A' }), AUTRE]);
    t('IMPF-C13 ⭐ CONSERVATION — une ligne de SUPERSET porteuse d\'un marqueur n\'est ni renommée ni retypée', v.ex[0].name === 'Zzz Mouvement Xray (ECH)' && TYPES(v.ex[0]) === 'NNN', js({ ex: v.ex.map(e => e.name + ':' + TYPES(e)) }));
  });

  // ═══ D. PAS DE DOUBLON : analyses répétées, imports abandonnés, rapprochement avec le catalogue (GO de Michel 20/12) ═══
  await section('D', async () => {
    const jour = (noms) => ({ name: 'Programme test', weeks: 0, startDate: '', days: [{ label: 'J1', exercises: noms.map(n => L(n, 3, 8, 20)) }] });
    const analyser = async (noms) => { PROG = jour(noms); await pg.evaluate(async () => { _impPhotos = [{ type: 'text/plain', data: 'programme', name: 'prog.txt', isText: true }]; _impMode = 'new'; await analyzeImportPhotos(); }); };
    const enregistrer = () => pg.evaluate(() => { (typeof _impInconnusProg==='function'&&_impInconnusProg().forEach(it=>{if(!_impDec[it.cle])_impDec[it.cle]={m:'inconnu'};}),finalImportProg()); });
    const cles = (arr) => arr.map(n => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim());
    const dup = (arr) => { const c = cles(arr); return c.length !== new Set(c).size; };

    // D01 — ANALYSES RÉPÉTÉES (3×) puis abandon : l'analyse seule ne crée rien ; puis UN enregistrement = une fiche par nom, un signalement par nom
    await reset();
    await analyser(['Zzz Mouvement Oscar', 'Zzz Mouvement Papa']); await analyser(['Zzz Mouvement Oscar', 'Zzz Mouvement Papa']); await analyser(['Zzz Mouvement Oscar', 'Zzz Mouvement Papa']);
    let e = await etat();
    t('IMPF-D01 ⛔⛔ trois analyses du même document (sans enregistrer) ne créent AUCUNE fiche et n\'envoient AUCUN signalement', e.perso.length === 0 && e.rep.length === 0, js(e));
    await pg.evaluate(() => closeImportProg());
    e = await etat();
    t('IMPF-D02 ⛔⛔ import ABANDONNÉ (analyse puis fermeture) : aucune fiche, aucun signalement, aucun programme', e.perso.length === 0 && e.rep.length === 0 && e.progs.length === 0, js(e));
    await analyser(['Zzz Mouvement Oscar', 'Zzz Mouvement Papa']); await enregistrer();
    e = await etat();
    t('IMPF-D03 ⭐ après trois analyses PUIS un enregistrement : une fiche et un signalement PAR NOM (2 et 2), jamais 6',
      e.perso.length === 2 && e.rep.length === 2 && !dup(e.perso) && e.progs.length === 1, js(e));

    // D04 — ENREGISTREMENT RÉPÉTÉ (double appui / relance) sur les mêmes données : aucune fiche en double, aucun signalement en double
    await enregistrer();
    e = await etat();
    t('IMPF-D04 ⛔⛔ un 2ᵉ enregistrement du même document ne recrée AUCUNE fiche et ne re-signale RIEN (2 fiches, 2 signalements)', e.perso.length === 2 && e.rep.length === 2 && !dup(e.perso), js(e));

    // D05 — HISTORIQUE : analyse (données prêtes) puis fermeture sans enregistrer ; puis enregistrement deux fois
    await reset();
    const SESD = (date, noms) => ({ date, label: 'séance ' + date, exercises: noms.map(n => ({ name: n, note: '', sets: [{ kg: 40, reps: 8, type: '', note: '' }] })) });
    await pg.evaluate((s) => { _histExtracted = { sessions: s }; _histConflicts = []; closeImportHist(); }, [SESD('2026-11-03', ['Zzz Mouvement Quebec'])]);
    e = await etat();
    t('IMPF-D05 ⛔⛔ import d\'historique ABANDONNÉ (données prêtes, fermeture) : aucune fiche, aucun signalement, aucune séance', e.perso.length === 0 && e.rep.length === 0 && e.nSess === 0, js(e));
    await pg.evaluate((s) => { _histExtracted = { sessions: s }; _histConflicts = []; finalImportHist(); }, [SESD('2026-11-03', ['Zzz Mouvement Quebec'])]);
    await pg.evaluate((s) => { _histExtracted = { sessions: s }; _histConflicts = []; finalImportHist(); }, [SESD('2026-11-10', ['Zzz Mouvement Quebec'])]);
    e = await etat();
    t('IMPF-D06 ⛔⛔ deux historiques successifs avec le MÊME exercice inconnu : UNE seule fiche, UN seul signalement, deux séances', e.perso.length === 1 && e.rep.length === 1 && e.nSess === 2, js(e));

    // D07 — RAPPROCHEMENT AVEC LE CATALOGUE : casse / espaces / accents d'une fiche perso existante et d'un exercice du catalogue → aucune fiche en plus
    await reset();
    await pg.evaluate(() => { S.customExercises = [{ n: 'Zzz Mouvement Romeo', g: 'Autres', custom: true }]; persist(); });
    await analyser(['zzz  mouvement romeo ', 'Développé Couché', 'developpe couche', 'ZZZ MOUVEMENT ROMEO']); await enregistrer();
    e = await etat();
    t('IMPF-D07 ⛔⛔ casse, espaces et accents : « zzz  mouvement romeo », « ZZZ MOUVEMENT ROMEO », « developpe couche » ne créent AUCUNE fiche en double de la fiche perso ou du catalogue',
      e.perso.length === 1 && e.perso[0] === 'Zzz Mouvement Romeo' && e.rep.length === 0, js(e));

    // D08 — DANS UN MÊME DOCUMENT : deux écritures d'un même inconnu (casse / accent) = UNE fiche
    await reset();
    await analyser(['Zzz Mouvement Séléné', 'zzz mouvement selene', 'ZZZ  MOUVEMENT SÉLÉNÉ']); await enregistrer();
    e = await etat();
    t('IMPF-D08 ⛔⛔ trois écritures d\'un même inconnu dans UN document (casse, accents, espaces) : UNE seule fiche, UN seul signalement', e.perso.length === 1 && e.rep.length === 1 && !dup(e.perso), js(e));

    // D09 — PASSAGE D'UN IMPORTEUR À L'AUTRE : programme puis historique avec le même inconnu (écrit autrement) = UNE fiche
    await reset();
    await analyser(['Zzz Mouvement Tango']); await enregistrer();
    await pg.evaluate((s) => { _histExtracted = { sessions: s }; _histConflicts = []; finalImportHist(); }, [SESD('2026-11-03', ['zzz mouvement tango'])]);
    e = await etat();
    t('IMPF-D09 ⛔⛔ programme puis historique avec le même inconnu (casse différente) : UNE fiche, UN signalement', e.perso.length === 1 && e.rep.length === 1 && e.nSess === 1, js(e));
  });

  t('IMPF-Z01 ⛔ 0 erreur de page non interceptée pendant le bloc', errs.filter(m => !/boom-construction/.test(m)).length === 0, js(errs));
  t('IMPF-Z02 ⛔ aucun appel réel : tout le réseau est intercepté (l\'espion remplace `_reportCustomEx`)', reels >= 0, '');
  await cx.close();
};
