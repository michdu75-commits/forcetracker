/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🏷️ D3 — AUCUNE ÉTIQUETTE DE PROVENANCE SUR UNE CHARGE À ZÉRO DONT LE SENS RESTE INDÉTERMINÉ — blocs B-D3Z-*
   Claude N°2 (Séance), 21/12/2026 — GO de Michel (« candidat minimal P1 + D3 + A09 ») ; cadrage v2 contre-lu par Claude N°3.
   LE DÉFAUT (mesuré sur l'export réel de Michel, 21/12) : un 0 écrit SANS marqueur (ni « à vide », ni PDC, ni retouche) s'ouvrait avec la mention « Charges : prescrites (séries 1-3) » — alors que personne n'a prescrit « 0 kg » à une machine : la mention mentait.
   LA RÈGLE (décision de Michel : « aucune étiquette trompeuse pour une charge à zéro dont le sens reste indéterminé, y compris « document du… » ») : une série dont la charge vaut 0 sans marqueur ne reçoit AUCUNE étiquette de provenance, quelle que soit la source
   (« prescrites », « document du… », « comme le … », « séance du …, avant la mise à jour », « dernière fois »…). Inchangé : une charge > 0 prescrite / du document / de la dernière séance ; « à vide » ; un PDC ; « ta retouche du … » (un `ed.kg` est une VOLONTÉ).
   ⛔ Affichage seul : aucune donnée, aucune valeur n'est changée. Un seul propriétaire : `_noterProv` (log.js). Données 100 % INVENTÉES ; 0 appel réel.
   Banc : tools/banc_seance_d3.js · contrôle négatif : tools/mut_seance_d3.py
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const BASE_LS = { ft4_ob2: '1', ft4_name: 'Testeur', ft4_premium: 'true', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_rest: '130' };
const js = x => String(JSON.stringify(x)).slice(0, 700);
const ID_APRES = 'p1795600000000';               // un programme RÉCENT : P1 n'y touche pas (ces témoins mesurent D3 seul)
const SE = (kg, reps, type, extra) => Object.assign({ kg, reps, type: type || 'N', rest: 0 }, extra || {});
const EXO = (name, sets, extra) => Object.assign({ name, note: '', sets }, extra || {});
const N_PEC = 'Pec Deck', N_OIS = 'Machine Oiseau', N_MAR = 'Marteau', N_PRESSE = 'Presse à Cuisses 45°', N_LEG = 'Leg Curl Assis Machine';
const Z3 = r => [SE(0, r), SE(0, r), SE(0, r)];
const N3 = r => [SE(null, r), SE(null, r), SE(null, r)];
const ANC = (jours, libelle, exs, extra) => Object.assign({ id: 1700000000000 + jours, ts: 1700000000000 + jours, date: '@' + jours, progLabel: libelle,
  exs: exs.map(([n, ss]) => ({ name: n, sets: ss.map(([kg, reps, type]) => ({ kg, reps, type: type || 'N', done: true })) })), volume: 1, synced: true, uniConv: 1 }, extra || {});
const kgDe = (w, nom) => { const e = w.exs.find(x => x.name === nom); return e ? e.sets.map(s => s.kg).join(',') : '∅'; };

module.exports.ecran = async function (t, b, PORT) {
  console.log('\n═══ B-D3Z. AUCUNE ÉTIQUETTE TROMPEUSE SUR UN 0 DONT LE SENS EST INDÉTERMINÉ — D3 (l\'app conduite) ═══');
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await cx.route(/supabase\.co|anthropic\.com|workers\.dev|script\.google\.com/, r => r.abort());
  const pg = await cx.newPage(); const errs = []; pg.on('pageerror', x => errs.push(x.message));
  pg.setDefaultTimeout(8000);
  await pg.addInitScript(`(()=>{try{ if(sessionStorage.getItem('_d3z'))return; sessionStorage.setItem('_d3z','1'); localStorage.clear();
    const D=${JSON.stringify(BASE_LS)}; Object.keys(D).forEach(k=>localStorage.setItem(k,D[k]));}catch(e){}})();`);
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(2500);
  const section = async (nom, fn) => { console.log('\n─── B-D3Z-' + nom + ' ───'); try { await fn(); } catch (e) { t('D3Z-' + nom + ' ⛔ la section n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 300)); } };

  await pg.evaluate(() => {
    const iso = d => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.H = {
      raz(progs, hist) {
        document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
        S.customExercises = []; S.sessions = (hist || []).map(s => Object.assign({}, s, { date: iso(+String(s.date).slice(1)), ts: Date.now() - (+String(s.date).slice(1)) * 864e5, id: Date.now() - (+String(s.date).slice(1)) * 864e5 }));
        S.programmes = (progs || []).map(p => Object.assign({}, p));
        S.wkt = null; S.prs = {}; S.exRestPref = {}; S.defRest = 130;
        const tj = today(), pm = new Date(Date.UTC(+tj.slice(0, 4), +tj.slice(5, 7) - 2, 15));
        S.lastWeekSummary = tj; S.lastMonthSummary = pm.getUTCFullYear() + '-' + String(pm.getUTCMonth() + 1).padStart(2, '0');
        persist();
      },
      charge(i, j) { S.wkt = null; _loadProgDayVraiment(i, j || 0); const w = JSON.parse(JSON.stringify(S.wkt));
        const lignes = {}; S.wkt.exs.forEach(e => { lignes[e.name] = String(_provLigne(e) || '').replace(/<[^>]+>/g, ''); }); return { w, lignes }; }
    };
  });
  const raz = (progs, hist) => pg.evaluate(([p, h]) => { H.raz(p, h); }, [progs || [], hist || []]);
  const chargeL = (i, j) => pg.evaluate(([i, j]) => H.charge(i, j), [i, j || 0]);
  const PROG = (jours, extra) => Object.assign({ id: ID_APRES, name: 'Programme fictif', weeks: 0, startDate: '', days: jours }, extra || {});
  const JOUR = (exs, id) => Object.assign({ label: 'HAUT MACHINES', exs }, id ? { id } : {});

  await section('A', async () => {
    /* A01 — « prescrites » : un 0 écrit sans marqueur, premier usage, aucune source */
    await raz([PROG([JOUR([EXO(N_PEC, Z3(10)), EXO(N_OIS, Z3(12))])])], []);
    let r = await chargeL(0, 0);
    t('D3Z-A01 ⭐⭐ un 0 écrit SANS marqueur au programme (premier usage, aucune source) : AUCUNE mention — jamais « Charges : prescrites (séries 1-3) » (personne n\'a prescrit « 0 kg » à une machine)',
      kgDe(r.w, N_PEC) === '0,0,0' && r.lignes[N_PEC] === '' && r.lignes[N_OIS] === '', js(r.lignes));
    /* A02 — branche « jour » : la dernière séance de CE jour a enregistré 0 */
    await raz([PROG([JOUR([EXO(N_PEC, Z3(10)), EXO(N_OIS, Z3(12))], 'jmach1')])],
      [ANC(3, 'HAUT MACHINES', [[N_PEC, [[0, 10], [0, 10], [0, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]]], { progId: ID_APRES, progDayId: 'jmach1' })]);
    r = await chargeL(0, 0);
    t('D3Z-A02 ⭐⭐ branche « jour » : la dernière séance de ce jour a validé le Pec Deck à 0 (un ✓ sans saisie) : la ligne ne dit PAS « comme le … » pour ce 0 ; la Machine Oiseau (54 · 61 · 63,5) garde « comme le … (même jour) »',
      kgDe(r.w, N_PEC) === '0,0,0' && r.lignes[N_PEC] === '' && /comme le \d\d\/\d\d \(même jour\)/.test(r.lignes[N_OIS]) && kgDe(r.w, N_OIS) === '54,61,63.5', js({ kg: kgDe(r.w, N_PEC), lignes: r.lignes }));
    /* A03 — branche « document » : le programme a été importé / remplacé (prescritLe) */
    await raz([PROG([JOUR([EXO(N_PEC, Z3(10)), EXO(N_LEG, [SE(75, 10), SE(82, 10), SE(0, 10)])])], { prescritLe: Date.now() - 2 * 864e5 })], []);
    r = await chargeL(0, 0);
    t('D3Z-A03 ⭐⭐ branche « document » : un programme importé / remplacé (`prescritLe`) dont le Pec Deck vaut 0 : AUCUNE mention « document du … » pour ce 0 ; Leg Curl 75 · 82 gardent « document du … (séries 1-2) », jamais la 3ᵉ',
      kgDe(r.w, N_PEC) === '0,0,0' && r.lignes[N_PEC] === '' && /document du \d\d\/\d\d \(séries 1-2\)/.test(r.lignes[N_LEG]), js(r.lignes));
    /* A04 — une charge > 0 PRESCRITE garde « prescrites » */
    await raz([PROG([JOUR([EXO(N_PRESSE, [SE(330, 8), SE(330, 8)]), EXO(N_LEG, [SE(75, 10), SE(82, 10), SE(0, 10)])])])], []);
    r = await chargeL(0, 0);
    t('D3Z-A04 ⭐ les VRAIES charges prescrites gardent « prescrites » : Presse 330 ×2 → « prescrites (séries 1-2) » ; Leg Curl [75 · 82 · 0] → « prescrites (séries 1-2) » (la 3ᵉ série, à 0, n\'y figure pas)',
      kgDe(r.w, N_PRESSE) === '330,330' && /prescrites \(séries 1-2\)/.test(r.lignes[N_PRESSE]) && /prescrites \(séries 1-2\)/.test(r.lignes[N_LEG]) && !/série 3|séries 1-3/.test(r.lignes[N_LEG]), js(r.lignes));
    /* A05 — la retouche volontaire garde « ta retouche du … » même à 0 */
    await raz([PROG([JOUR([EXO(N_PEC, [SE(0, 10), SE(0, 10, 'N', { ed: { kg: Date.now() - 864e5 } }), SE(0, 10)])])])], []);
    r = await chargeL(0, 0);
    t('D3Z-A05 ⭐ une retouche volontaire (`ed.kg`) est une VOLONTÉ : la série retouchée à 0 garde « ta retouche du … (série 2) » ; ses voisines à 0 n\'ont aucune mention',
      /ta retouche du \d\d\/\d\d \(série 2\)/.test(r.lignes[N_PEC]) && !/prescrit/.test(r.lignes[N_PEC]), js(r.lignes));
    /* A06 — « à vide » et PDC : inchangés */
    await raz([PROG([JOUR([EXO(N_PEC, [SE(0, 10, 'N', { vide: true }), SE(0, 10, 'N', { vide: true })]), EXO(N_OIS, [SE(0, 10, 'N', { pdc: -20 }), SE(0, 10, 'N', { pdc: -20 })])])])], []);
    r = await chargeL(0, 0);
    t('D3Z-A06 ⛔ « à vide » et un PDC écrit ne sont PAS un 0 indéterminé (la personne l\'a voulu) : leur mention reste « prescrites (séries 1-2) », comme avant',
      /prescrites \(séries 1-2\)/.test(r.lignes[N_PEC]) && /prescrites \(séries 1-2\)/.test(r.lignes[N_OIS]), js(r.lignes));
    /* A07 — étape 2 : une source (séance ancienne) qui a enregistré 0 remplit le champ vide — sans étiquette */
    await raz([PROG([JOUR([EXO(N_PEC, N3(10)), EXO(N_OIS, N3(12)), EXO(N_MAR, N3(10))])])],
      [ANC(13, 'HAUT MACHINES', [[N_PEC, [[0, 10], [0, 10], [0, 10]]], [N_OIS, [[54, 12], [61, 12], [63.5, 10]]], [N_MAR, [[36, 10], [36, 10], [36, 10]]]])]);
    r = await chargeL(0, 0);
    t('D3Z-A07 ⭐ étape 2 : une séance ancienne qui a noté 0 pour le Pec Deck le remplit à 0 (comportement existant) SANS aucune mention « séance du … » ; la Machine Oiseau (54 · 61 · 63,5) garde sa mention « avant la mise à jour »',
      kgDe(r.w, N_PEC) === '0,0,0' && r.lignes[N_PEC] === '' && kgDe(r.w, N_OIS) === '54,61,63.5' && /avant la mise à jour/.test(r.lignes[N_OIS]), js({ kg: kgDe(r.w, N_PEC), lignes: r.lignes }));
    t('D3Z-A08 0 erreur de page pendant toute la section', errs.length === 0, errs.join(' | ').slice(0, 300));
  });

  await cx.close();
};
