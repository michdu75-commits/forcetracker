/* ═══════════════════════════════════════════════════════════════════════════════════════
   🪟 SEANCE-FENETRES-N2 — DEUX FENÊTRES ET SÉRIE AJOUTÉE DANS L'HISTORIQUE (BUGS.md §204, §206, §207)
   Écran conduit, deux pages sur le même stockage, données fictives, réseau coupé.
   « Onglet gelé » = l'événement de stockage n'actualise pas l'écran (`_ftActualiser` neutralisé) : c'est le cas qui reste
   après la mise à jour automatique, et les filets (fusion à l'enregistrement, fin de séance) doivent tenir seuls.
   Banc : tools/banc_seance_fenetres.js · contrôle négatif : tools/mut_seance_fenetres.py
   ═══════════════════════════════════════════════════════════════════════════════════════ */
const T0 = Date.parse('2026-12-26T15:00:00+01:00');
const SQ = 'Squat à la Barre', DC = 'Développé Couché';
const BASE = { ft4_bw: '80', ft4_age: '40', ft4_ht: '178', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_name: 'Test',
  ft4_email: 'test@example.invalid', ft4_devtoken: 'f'.repeat(64), ft4_tester_eq_v1: '1', ft4_ok: '1', ft4_stmig1: '1',
  ft4_exmig2: '1', ft4_pressmig1: '1', ft4_fragmig1: '1', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_sessions: '[]' };
const serie = (kg, done, extra) => Object.assign({ kg, reps: 5, type: 'N', done: !!done }, extra || {});
const WKT = () => ({ date: '2026-12-26', startHour: 15, startTs: T0 - 20 * 60000, runId: 'run-fenetres-1',
  exs: [{ name: DC, sets: [serie(100, 1), serie(101, 1), serie(102, 0)] }] });
const PROG = n => ({ id: 'p' + n, name: 'P' + n, date: '2026-12-01', days: [{ id: 'd' + n, name: 'J1', exs: [] }] });
const det = o => JSON.stringify(o);

async function ecran(t, b, PORT) {
  console.log('\n═══ SEANCE-FENETRES-N2 — deux fenêtres (§204/§206) et série ajoutée (§207) ═══');
  const ouvrir = async (ls) => {
    const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true });
    await cx.route(u => !/^http:\/\/localhost:/.test(String(u)), rt => rt.abort());
    const p0 = await cx.newPage(); await p0.goto('http://localhost:' + PORT + '/__vide__');
    await p0.evaluate(D => { localStorage.clear(); Object.keys(D).forEach(k => localStorage.setItem(k, D[k])); }, Object.assign({}, BASE, ls || {}));
    await p0.close();
    const errs = [];
    const page = async () => {
      const pg = await cx.newPage(); pg.on('pageerror', x => errs.push(String(x.message).slice(0, 160)));
      await pg.clock.setFixedTime(new Date(T0)); await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(1200);
      await pg.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
        const ob = document.getElementById('onboarding'); if (ob) ob.style.display = 'none'; goScreen('log', document.getElementById('nb-log')); renderLog(); });
      await pg.waitForTimeout(150); return pg;
    };
    return { cx, errs, page };
  };
  const avecSeance = (extra) => Object.assign({ ft4_wkt: det(WKT()), ft4_wkt_draft: det(WKT()) }, extra || {});
  const attendre = pg => pg.waitForTimeout(350);
  const geler = pg => pg.evaluate(() => { window._ftActualiser = function () {}; });
  const disque = pg => pg.evaluate(() => {
    const j = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const w = j('ft4_wkt'), s = j('ft4_sessions') || [], c = j('ft4_sessions_conflits') || [], p = j('ft4_progs') || [];
    const lignes = x => (x.exs || []).map(e => (e.sets || []).map(z => z.kg + (z.done ? '✓' : '✗')).join(' ')).join(' | ');
    return { wkt: w && w.exs ? lignes(w) : null, progs: p.map(x => x.name).sort().join(','), seances: s.map(lignes), aPart: c.map(lignes),
      dates: s.map(x => x.date), datesAPart: c.map(x => x.date), notesAPart: c.map(x => (x.exs || []).map(e => e.note || '').join('/')),
      ordre: c.map(x => (x.exs || []).map(e => e.name).join(',')) };
  });
  const cocher = (pg, ei, si) => pg.evaluate(([ei, si]) => { toggleSet(ei, si); }, [ei, si]).then(() => attendre(pg));
  const finir = pg => pg.evaluate(() => finishWorkout()).then(() => pg.waitForTimeout(600));
  const champ = (pg, si) => pg.locator('#sr-0-' + si + ' input.sinp').last();
  const ouvrirEx = pg => pg.evaluate(() => { _expandedEx = 0; renderExBlocks(); }).then(() => pg.waitForTimeout(150));

  /* ── §204 ─────────────────────────────────────────────────────────────────────────── */
  {
    const K = await ouvrir({ ft4_progs: det([PROG(1)]) });
    const vieille = await K.page(), bonne = await K.page();
    await bonne.evaluate(([w, p]) => { S.wkt = w; S.programmes.push(p); persist(); }, [WKT(), PROG(2)]);
    await attendre(vieille);
    await vieille.evaluate(() => { S.weightLog.push({ date: '2026-12-26', kg: 80 }); persist(); });
    const d = await disque(vieille);
    t('F204-1 une saisie dans la vieille fenêtre n\'efface ni la séance en cours ni le programme écrits par l\'autre', d.wkt === '100✓ 101✓ 102✗' && d.progs === 'P1,P2' && !K.errs.length, det([d.wkt, d.progs, K.errs]));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_progs: det([PROG(1)]) });
    const a = await K.page(), c = await K.page();
    await geler(a);
    await a.evaluate(p => { S.programmes.push(p); }, PROG(3));
    await c.evaluate(p => { S.programmes.push(p); persist(); }, PROG(2));
    await attendre(a);
    await a.evaluate(() => persist());
    const d = await disque(a);
    t('F204-2 un programme écrit dans chaque fenêtre : aucun n\'est perdu', d.progs === 'P1,P2,P3', d.progs);
    await attendre(c);   // le stockage met quelques millisecondes à passer d'une fenêtre à l'autre
    await c.evaluate(() => { S.programmes = S.programmes.filter(p => p.name !== 'P1'); persist(); });
    await attendre(a);
    await a.evaluate(() => persist());
    const d2 = await disque(a);
    t('F204-3 un programme supprimé d\'un côté ne revient pas par l\'autre', d2.progs === 'P2,P3', d2.progs);
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const bonne = await K.page(), vieille = await K.page();
    await finir(bonne); await attendre(vieille);
    await vieille.evaluate(() => { S.weightLog.push({ date: '2026-12-26', kg: 80 }); persist(); });
    const d = await disque(vieille);
    t('F204-4 une séance terminée ne revient pas « en cours » par une vieille fenêtre', !d.wkt && d.seances.length === 1, det(d));
    const ecranVieille = await vieille.evaluate(() => !!(S.wkt && S.wkt.exs && S.wkt.exs.length));
    t('F204-5 la vieille fenêtre, sans saisie en cours, n\'affiche plus la séance terminée', !ecranVieille, det(ecranVieille));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page();
    await ouvrirEx(vieille);
    await champ(vieille, 2).click();                                   // champ sélectionné, rien de tapé
    await cocher(bonne, 0, 2); await attendre(vieille);
    const vu = await vieille.evaluate(() => S.wkt.exs[0].sets[2].done);
    t('F204-6 un champ seulement sélectionné n\'empêche pas la vieille fenêtre de suivre', vu === true, det(vu));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page();
    await ouvrirEx(vieille);
    await champ(vieille, 2).click(); await vieille.keyboard.press('Control+A'); await vieille.keyboard.type('107');   // saisie commencée
    await cocher(bonne, 0, 1);                                           // l'autre DÉCOCHE la 2ᵉ série
    await attendre(vieille);
    await vieille.keyboard.press('Tab'); await attendre(vieille);
    const d = await disque(vieille);
    t('F204-7 ⭐ saisie commencée puis terminée : les deux changements sont gardés', d.wkt === '100✓ 101✗ 107✗', det(d.wkt));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page();
    await vieille.evaluate(() => openWktMenu());                        // une boîte ouverte (menu de la séance)
    await cocher(bonne, 0, 2); await attendre(vieille);
    const sous = await vieille.evaluate(() => S.wkt.exs[0].sets[2].done);
    t('F204-8 sous une boîte ouverte, la séance ne change pas', sous === false, det(sous));
    await vieille.evaluate(() => document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open')));
    await vieille.mouse.click(5, 5); await attendre(vieille);
    const apres = await vieille.evaluate(() => S.wkt.exs[0].sets[2].done);
    t('F204-9 la boîte fermée, la fenêtre reprend ce qui a changé', apres === true, det(apres));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page();
    await geler(vieille);
    await cocher(bonne, 0, 2);
    await vieille.evaluate(() => addSet(0)); await attendre(vieille);
    const d = await disque(vieille);
    t('F204-10 onglet gelé : on reprend la séance dans la vieille fenêtre, la série cochée ailleurs reste', (d.wkt || '').startsWith('100✓ 101✓ 102✓') && d.wkt.split(' ').length === 4, det(d.wkt));
    await K.cx.close();
  }

  {
    const K = await ouvrir(avecSeance());
    const bonne = await K.page(), vieille = await K.page();
    await bonne.evaluate(() => clearWkt()); await bonne.waitForTimeout(200); await bonne.click('#confirm-ok'); await attendre(vieille);
    await vieille.evaluate(() => { S.weightLog.push({ date: '2026-12-26', kg: 80 }); persist(); });
    const d = await disque(vieille);
    t('F204-11 une séance abandonnée ne revient pas par une vieille fenêtre', !d.wkt && !d.seances.length, det(d));
    await K.cx.close();
  }

  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page();
    await ouvrirEx(vieille);
    await vieille.locator('#sr-0-2 input.sinp').first().click(); await vieille.keyboard.press('Control+A'); await vieille.keyboard.type('6');   // reps tapées, champ pas quitté
    await cocher(bonne, 0, 2); await attendre(vieille);                  // l'autre valide la même série : 102 × 5
    await vieille.keyboard.press('Tab'); await attendre(vieille);
    const r = await vieille.evaluate(() => ({ s: JSON.parse(localStorage.getItem('ft4_wkt')).exs[0].sets[2], c: localStorage.getItem('ft4_wkt_conflit') || '' }));
    t('F204-16 ⭐ une même série changée des deux côtés n\'est jamais recomposée : la série faite reste entière, l\'autre est gardée de côté',
      r.s.kg === 102 && r.s.reps === 5 && r.s.done === true && /\\?"reps\\?":6/.test(r.c), det(r).slice(0, 300));
    const vu = await vieille.locator('#sr-0-2 input.sinp').first().inputValue().catch(() => '');
    t('F204-17 l\'écran montre la série gardée, pas la saisie écartée', vu === '5' || vu === '', det(vu));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await cocher(bonne, 0, 2); await attendre(vieille);
    await vieille.evaluate(n => { S.wkt.exs[0].name = n; persist(); }, SQ); await attendre(vieille);   // remplacement ici
    const r = await vieille.evaluate(() => ({ e: JSON.parse(localStorage.getItem('ft4_wkt')).exs[0], c: localStorage.getItem('ft4_wkt_conflit') || '' }));
    t('F204-18 exercice remplacé ici pendant qu\'une série était validée ailleurs : le travail fait reste, le remplacement est gardé de côté',
      r.e.name === DC && r.e.sets[2].done === true && r.c.includes(SQ), det(r).slice(0, 300));
    await K.cx.close();
  }

  /* ── §206 ─────────────────────────────────────────────────────────────────────────── */
  const deux = async (prepare) => {
    const K = await ouvrir(avecSeance(prepare && prepare.ls));
    const vieille = await K.page(), bonne = await K.page();
    await geler(vieille);
    return { K, vieille, bonne };
  };
  {
    const { K, vieille, bonne } = await deux();
    await cocher(bonne, 0, 2); await finir(bonne); await attendre(vieille);
    await vieille.evaluate(() => { window.__msgs = []; window.toast = m => window.__msgs.push(String(m)); });
    await finir(vieille);
    const msgs = await vieille.evaluate(() => window.__msgs);
    t('F206-10 la fenêtre en retard le dit clairement (pas « ajoute un exercice »)', msgs.some(m => m.includes('déjà enregistrée')) && !msgs.some(m => m.includes('Ajoute un exercice')), det(msgs));
    const d = await disque(vieille);
    t('F206-1 onglet gelé et intact : la 2ᵉ fin n\'ajoute rien (1 séance, 3 séries)', det(d.seances) === det(['100✓ 101✓ 102✓']) && !d.aPart.length, det([d.seances, d.aPart]));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page(); await geler(bonne);
    await finir(vieille); await attendre(bonne); await cocher(bonne, 0, 2); await finir(bonne);
    const d = await disque(bonne);
    t('F206-2 ⭐ la vieille termine d\'abord : la version complète est comptée, l\'autre gardée à part, sans doublon', det(d.seances) === det(['100✓ 101✓ 102✓']) && det(d.aPart) === det(['100✓ 101✓ 102✗']), det([d.seances, d.aPart]));
    await K.cx.close();
  }
  const divergence = async (nom, geste, attendu, lire) => {
    const { K, vieille, bonne } = await deux(lire && lire.ls);
    await finir(bonne); await attendre(vieille);
    await vieille.evaluate(geste); await finir(vieille);
    const d = await disque(vieille);
    t(nom, d.seances.length === 1 && d.aPart.length === 1 && attendu(d), det(d));
    await K.cx.close();
  };
  await divergence('F206-3 charge corrigée après coup : gardée à part, non comptée deux fois', () => { upSet(0, 1, 'kg', '105'); }, d => d.aPart[0].includes('105✓') && d.seances[0].includes('101✓'));
  await divergence('F206-4 série supprimée après coup : la suppression n\'est pas jetée', () => { S.wkt.exs[0].sets.splice(1, 1); persist(); }, d => d.aPart[0] === '100✓ 102✗');
  await divergence('F206-5 date changée après coup : gardée à part', () => { S.wkt.date = '2026-12-25'; persist(); }, d => d.datesAPart[0] === '2026-12-25' && d.dates[0] === '2026-12-26');
  await divergence('F206-6 note d\'exercice après coup : gardée à part', () => { S.wkt.exs[0].note = 'coude sensible'; persist(); }, d => d.notesAPart[0] === 'coude sensible');
  {
    const w = WKT(); w.exs.push({ name: SQ, sets: [serie(120, 1)] });
    const K = await ouvrir({ ft4_wkt: det(w), ft4_wkt_draft: det(w) });
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await finir(bonne); await attendre(vieille);
    await vieille.evaluate(() => { S.wkt.exs.reverse(); persist(); }); await finir(vieille);
    const d = await disque(vieille);
    t('F206-7 ordre des exercices changé après coup : gardé à part', d.seances.length === 1 && d.aPart.length === 1 && d.ordre[0] === SQ + ',' + DC, det(d));
    await K.cx.close();
  }
  {
    const { K, vieille, bonne } = await deux();
    await finir(bonne); await attendre(vieille); await finir(vieille);
    const d = await disque(vieille);
    t('F206-8 même contenu des deux côtés : une seule séance, rien à part', d.seances.length === 1 && !d.aPart.length, det(d));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance());
    const a = await K.page(); await finir(a);
    const d = await disque(a);
    t('F206-9 une seule fenêtre : fin normale, rien à part', d.seances.length === 1 && !d.aPart.length && !d.wkt && !K.errs.length, det([d, K.errs]));
    await K.cx.close();
  }

  {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await bonne.evaluate(n => { S.wkt.exs[0].name = n; S.wkt.exs[0].sets[0].kg = 60; persist(); }, SQ); await attendre(vieille);
    await vieille.evaluate(() => { upSet(0, 2, 'kg', '107'); }); await attendre(vieille);
    const r = await vieille.evaluate(() => ({ w: JSON.parse(localStorage.getItem('ft4_wkt')).exs[0], c: localStorage.getItem('ft4_wkt_conflit') }));
    t('F204-15 exercice remplacé ailleurs pendant une saisie : les séries ne sont pas versées dans l\'autre, sa version est gardée de côté',
      r.w.name === DC && r.w.sets[0].kg === 100 && r.w.sets[2].kg === 107 && !!r.c && r.c.includes(SQ), det(r).slice(0, 300));
    await K.cx.close();
  }

  /* La bonne fenêtre a terminé puis commencé une AUTRE séance : la vieille ne doit ni l'écraser ni la fermer. */
  const AUTRE = () => ({ date: '2026-12-26', startHour: 16, startTs: T0, runId: 'run-fenetres-2', exs: [{ name: SQ, sets: [serie(140, 1)] }] });
  const apresNouvelle = async (nom, geste, ok) => {
    const K = await ouvrir(avecSeance());
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await finir(bonne); await bonne.evaluate(w => { S.wkt = w; persist(); }, AUTRE()); await attendre(vieille);
    await geste(vieille); await vieille.waitForTimeout(500);
    const d = await disque(vieille);
    t(nom, ok(d), det(d));
    await K.cx.close();
  };
  await apresNouvelle('F204-12 une nouvelle séance commencée ailleurs n\'est pas écrasée par une saisie dans la vieille', async v => { await v.evaluate(() => { S.weightLog.push({ date: '2026-12-26', kg: 80 }); persist(); }); }, d => d.wkt === '140✓' && d.seances.length === 1);
  await apresNouvelle('F204-14 ⭐ une saisie sur l\'ANCIENNE séance ne se mélange pas à la nouvelle', v => v.evaluate(() => { upSet(0, 2, 'kg', '107'); }), d => d.wkt === '140✓');
  await apresNouvelle('F206-11 « Terminer » dans la vieille ne termine pas la nouvelle à sa place', v => finir(v), d => d.wkt === '140✓' && d.seances.length === 1);
  await apresNouvelle('F204-13 abandonner l\'ancienne dans la vieille ne ferme pas la nouvelle', async v => { await v.evaluate(() => clearWkt()); await v.waitForTimeout(200); await v.click('#confirm-ok'); }, d => d.wkt === '140✓' && d.seances.length === 1);

  /* ── Une seule fenêtre : ses propres écritures directes (affichage, repos) ne sont pas celles d'une autre (trouvé par N°1). */
  const seul = async (nom, geste, suite, attendu) => {
    const w2 = WKT(); w2.exs.push({ name: 'Squat à la Barre', sets: [serie(120, 0)] });   // deux exercices : sans cela l'affichage ne s'écrit jamais
    const K = await ouvrir({ ft4_wkt: det(w2), ft4_wkt_draft: det(w2) });
    const pg = await K.page();
    const brut =() => pg.evaluate(() => localStorage.getItem('ft4_wkt'));
    const b0 = await brut(); await pg.evaluate(geste); await attendre(pg); const ecrit = (await brut()) !== b0;   // le geste a bien écrit
    await pg.evaluate(suite); await attendre(pg);
    const d = await disque(pg);
    t(nom, ecrit && attendu(d) && !K.errs.length, det([ecrit, d.wkt, d.aPart, K.errs]));
    await K.cx.close();
  };
  const vue = () => { renderExBlocks(); _expandedEx = _expandedEx === 1 ? 0 : 1; renderExBlocks(); };
  const repos = () => { startRest(120); };
  const neuve = () => { S.wkt = { date: '2026-12-26', startHour: 16, startTs: Date.now(), runId: 'run-2', exs: [{ name: 'Squat à la Barre', sets: [{ kg: 140, reps: 5, type: 'N', done: true }] }] }; persist(); };
  await seul('F204-19 ⭐⭐ après un changement d\'exercice affiché, une séance vidée ne revient pas', vue, () => { S.wkt = null; persist(); }, d => d.wkt === null);
  await seul('F204-20 ⭐⭐ après un repos, une séance vidée ne revient pas', repos, () => { S.wkt = null; persist(); }, d => d.wkt === null);
  await seul('F204-21 ⭐⭐⭐ après un changement d\'exercice affiché, une séance neuve n\'est pas remplacée par l\'ancienne', vue, neuve, d => d.wkt === '140✓');
  await seul('F204-22 ⭐⭐⭐ après un repos, une séance neuve n\'est pas remplacée par l\'ancienne', repos, neuve, d => d.wkt === '140✓');

  /* ── Recette iPhone du 27/12 ① : le repos suit la séance d'une fenêtre à l'autre ───── */
  const chrono = pg => pg.evaluate(() => ({ tourne: !!restStartTs, barre: document.getElementById('rest-bar').classList.contains('show') }));
  const duo = async () => { const K = await ouvrir(avecSeance()); const a = await K.page(), c = await K.page(); return { K, a, c }; };
  {
    const { K, a, c } = await duo();
    await cocher(a, 0, 2); await attendre(c);
    const r = await chrono(c);
    await a.evaluate(() => stopRest()); await attendre(c);
    const r2 = await chrono(c);
    t('R27-1 ⭐⭐⭐ un repos démarré dans une fenêtre tourne dans l\'autre ; passé, il s\'arrête aussi', r.tourne && r.barre && !r2.tourne && !r2.barre && !K.errs.length, det([r, r2, K.errs]));
    await K.cx.close();
  }
  {
    const { K, a, c } = await duo();
    await cocher(c, 0, 2); await attendre(a);
    await a.evaluate(() => clearWkt()); await a.waitForTimeout(200); await a.click('#confirm-ok'); await attendre(c);
    const r = await chrono(c);
    await a.evaluate(() => { startWorkout(); }).catch(() => {}); await attendre(c);
    const r2 = await chrono(c);
    t('R27-2 ⭐⭐⭐ séance abandonnée ailleurs : plus de chronomètre ici (jamais de chronomètre sans série validée)', !r.tourne && !r.barre && !r2.tourne && !K.errs.length, det([r, r2, K.errs]));
    await K.cx.close();
  }
  {
    const { K, a, c } = await duo();
    await cocher(c, 0, 2); await attendre(a);
    const avant = await c.evaluate(() => restStartTs);
    await a.evaluate(() => { upSet(0, 0, 'kg', '99'); }); await attendre(c);
    const r = await chrono(c), apres = await c.evaluate(() => restStartTs);
    t('R27-3 un autre changement de l\'autre fenêtre ne touche pas au repos en cours', r.tourne && avant === apres && !K.errs.length, det([r, avant, apres]));
    await K.cx.close();
  }

  /* ── Recette iPhone du 27/12 ② : échange et records vus par les deux fenêtres ─────── */
  const sd = (kg, extra) => Object.assign({ id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'r-ech', volume: kg * 5,
    exs: [{ name: DC, sets: [serie(kg, 1)] }], exercises: [{ name: DC, sets: [serie(kg, 1)] }] }, extra || {});
  const prDe = (kg, date) => ({ [DC]: { kg, reps: 5, rm1: kg * 36 / 32, date } });
  const hdisque = pg => pg.evaluate(dc => ({ s: JSON.parse(localStorage.getItem('ft4_sessions'))[0].exs[0].sets[0].kg, pr: (JSON.parse(localStorage.getItem('ft4_prs'))[dc] || {}).kg,
    c: JSON.parse(localStorage.getItem('ft4_sessions_conflits') || '[]').map(x => x.exs[0].sets[0].kg), ecran: ((document.getElementById('chart-box') || {}).textContent || '').match(/PR ([0-9.]+) kg/) }), DC);
  const progres = pg => pg.evaluate(dc => { goScreen('progress', document.getElementById('nb-progress')); switchProgTab('exo', document.getElementById('ptab-exo')); _progEx = dc; renderChart(); }, DC);
  {
    const K = await ouvrir({ ft4_sessions: det([sd(110, { refAvant: { [DC]: 0 } })]), ft4_sessions_conflits: det([sd(101)]), ft4_prs: det(prDe(110, '2026-12-26')) });
    const a = await K.page(), c = await K.page();
    await progres(a); await progres(c);
    await a.evaluate(() => echangerDecote('ft4_sessions_conflits', 0)); await a.waitForTimeout(600); await attendre(c);
    const ea = await hdisque(a), ec = await hdisque(c);
    t('R27-4 ⭐⭐⭐ après l\'échange, le record affiché suit tout de suite — dans la même fenêtre ET dans l\'autre', ea.pr === 101 && ea.ecran && ea.ecran[1] === '113.6' && ec.ecran && ec.ecran[1] === '113.6' && !K.errs.length, det([ea, ec, K.errs]));
    await c.evaluate(() => persist()); await c.waitForTimeout(300);
    const e2 = await hdisque(c);
    t('R27-5 ⭐⭐⭐ l\'autre fenêtre qui enregistre ensuite n\'annule pas l\'échange (séance, record, version de côté)', e2.s === 101 && e2.pr === 101 && e2.c.join() === '110', det(e2));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_sessions: det([sd(80)]), ft4_prs: det(prDe(110, '2026-12-26')) });
    const a = await K.page(), c = await K.page();
    await c.evaluate(() => { S.weightLog.push({ date: '2026-12-26', kg: 80 }); persist(); }); await attendre(a);
    await a.evaluate(p => { S.prs['Développé Couché'] = p; persist(); }, prDe(100, '2026-01-05')[DC]); await a.waitForTimeout(400);   // « Mettre à jour » à la baisse
    const e = await hdisque(a);
    t('R27-6 ⭐⭐ un record abaissé (« Mettre à jour ») n\'est pas remis par la fusion quand une autre fenêtre a écrit', e.pr === 100 && !K.errs.length, det([e, K.errs]));
    await K.cx.close();
  }

  /* ── Recette iPhone du 27/12 ③ : pas de séance fantôme après « mise de côté » ───────── */
  {
    const K = await ouvrir(avecSeance());
    const b0 = await K.page(), a = await K.page();
    await geler(b0); await finir(a); await a.evaluate(() => document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'))); await attendre(b0);
    await b0.evaluate(() => { upSet(0, 1, 'kg', '105'); persist(); }); await attendre(a);
    const reflet = await a.evaluate(() => !!(S.wkt && S.wkt.exs && S.wkt.exs.length));   // l'autre fenêtre reflète la séance restée ouverte
    await finir(b0); await attendre(a);
    const etat = await a.evaluate(() => ({ enCours: !_ftSeanceVide(S.wkt), disque: (JSON.parse(localStorage.getItem('ft4_wkt') || 'null') || {}).exs || null,
      n: JSON.parse(localStorage.getItem('ft4_sessions') || '[]').length, c: JSON.parse(localStorage.getItem('ft4_sessions_conflits') || '[]').length }));
    t('R27-7 ⭐⭐⭐ la séance mise de côté par l\'autre fenêtre ne reste pas « en cours » ici ; une seule comptée, une de côté', reflet && !etat.enCours && !etat.disque && etat.n === 1 && etat.c === 1 && !K.errs.length, det([reflet, etat, K.errs]));
    await K.cx.close();
  }

  /* ── ① dans une seule fenêtre (N°3) : série décochée ou retirée ─────────────────────── */
  {
    const K = await ouvrir(avecSeance()); const a = await K.page();
    const tourne = () => a.evaluate(() => !!restStartTs);
    await cocher(a, 0, 2); const r1 = await tourne(); await cocher(a, 0, 2); const r2 = await tourne();
    await cocher(a, 0, 2); await a.evaluate(() => rmLastSet(0)); await attendre(a); const r3 = await tourne();   // suppression : le repos continue (B-SCUI-S23)
    await a.evaluate(() => stopRest()); const c = await K.page(); await cocher(a, 0, 1); await attendre(a);
    await cocher(a, 0, 1); await attendre(c); const r4 = await c.evaluate(() => !!restStartTs); await cocher(c, 0, 1); await attendre(a); const r5 = await tourne();
    t('R27-8 ⭐⭐⭐ série décochée (ici ou dans l\'autre fenêtre) : le chronomètre s\'arrête ; série supprimée : il continue', r1 && !r2 && r3 && r4 && !r5 && !K.errs.length, det([r1, r2, r3, r4, r5, K.errs]));
    await K.cx.close();
  }
  {
    const K = await ouvrir(avecSeance()); const a = await K.page();
    const tourne = () => a.evaluate(() => !!restStartTs);
    await cocher(a, 0, 2); await cocher(a, 0, 0); const r1 = await tourne();
    await a.evaluate(() => startRest(60)); await attendre(a); await cocher(a, 0, 1); const r2 = await tourne();
    t('R27-9 décocher une série plus ancienne, ou un repos lancé à la main : le chronomètre continue', r1 && r2 && !K.errs.length, det([r1, r2, K.errs]));
    await K.cx.close();
  }

  {
    const w2 = WKT(); w2.exs = [{ name: 'Squat à la Barre', sets: [serie(60, 0), serie(60, 0)] }, w2.exs[0]];
    const K = await ouvrir({ ft4_wkt: det(w2), ft4_wkt_draft: det(w2) });
    const a = await K.page(), c = await K.page();
    const tourne = () => a.evaluate(() => !!restStartTs);
    await cocher(a, 1, 2); const r1 = await tourne(); await attendre(c);
    await c.evaluate(() => supprimerSerie(0, 0)); await c.waitForTimeout(200); await c.evaluate(() => { const b = document.getElementById('confirm-ok'); if (document.getElementById('ov-confirm').classList.contains('open')) b.click(); }); await attendre(a);
    const r2 = await tourne();
    await c.evaluate(() => rmEx(0)); await c.waitForTimeout(200); await c.click('#confirm-ok'); await attendre(a);
    const r3 = await tourne();
    t('R27-10 ⭐⭐⭐ l\'autre fenêtre supprime une série ou un exercice PLUS HAUT : le repos légitime continue', r1 && r2 && r3 && !K.errs.length, det([r1, r2, r3, K.errs]));
    await K.cx.close();
  }

  /* ── FANTÔME (recette iPhone du 27/12, b31c31bf) : B en arrière-plan ne reçoit RIEN ; la séance disparaît dans A ──── */
  {
    const fantome = async (fin, figer, geste) => {
      const K = await ouvrir(avecSeance());
      /* posé AVANT l'application (sinon son écouteur passe quand même) : `__fond` = l'onglet ne reçoit plus rien */
      await K.cx.addInitScript(() => { window.addEventListener('storage', e => { if (window.__fond) e.stopImmediatePropagation(); }, true); });
      const a = await K.page(), c = await K.page();
      await attendre(c); await cocher(c, 0, 2); await attendre(a);                       // B coche : chrono et question RIR dans B
      const avant = await c.evaluate(() => ({ t: !!restStartTs, rir: document.querySelectorAll('#rest-rir button').length }));
      await c.evaluate(f => { window.__fond = true; if (f) { clearInterval(restIv); clearInterval(_pillIv); } }, figer);
      await fin(a); await a.waitForTimeout(400);
      if (geste) await geste(c);
      await c.waitForTimeout(900);
      const r = await c.evaluate(() => ({ tourne: !!restStartTs && !!restIv, dock: document.getElementById('rest-bar').classList.contains('show'), rir: [...document.querySelectorAll('#rest-rir button')].filter(x => x.getBoundingClientRect().width).length, series: S.wkt ? (S.wkt.exs || []).length : 0, rirPose: !!(S.wkt && (S.wkt.exs || []).some(e => e.sets.some(s => s.rir != null))) }));
      const d = await disque(a); await a.evaluate(() => _ftActualiser()); await attendre(a);
      const ecranA = await a.evaluate(() => S.wkt ? (S.wkt.exs || []).length : 0);
      const errs = K.errs.slice(); await K.cx.close(); return { avant, r, wkt: d.wkt, seances: d.seances, aPart: d.aPart, ecranA, errs };
    };
    const abandonner = async p => { await p.evaluate(() => clearWkt()); await p.waitForTimeout(250); await p.click('#confirm-ok'); };
    const toucher = sel => async p => { await p.locator(sel).first().click({ timeout: 2500 }).catch(() => {}); };
    const net = x => !x.r.dock && !x.r.rir && !x.r.series && !x.wkt && !x.ecranA && !x.errs.length;
    const f1 = await fantome(abandonner, false, null);
    t('R27-11 ⭐⭐⭐ abandonnée ailleurs sans que B le sache : le chrono et la question RIR disparaissent de B', f1.avant.t && f1.avant.rir > 0 && net(f1) && !f1.r.tourne, det(f1));
    const f2 = await fantome(abandonner, true, toucher('#rest-rir button:has-text("2")'));
    t('R27-12 ⭐⭐⭐ toucher un RIR resté à l\'écran n\'écrit rien : la séance abandonnée ne revient ni sur le disque ni dans A', net(f2) && !f2.seances.length, det(f2));
    const f3 = await fantome(abandonner, true, toucher('#rest-bar button:has-text("+15")'));
    const f4 = await fantome(abandonner, true, toucher('#rest-bar button:has-text("Passer")'));
    t('R27-13 ⭐⭐ « +15 s » et « Passer » non plus : rien n\'est réécrit', net(f3) && net(f4), det([f3, f4]));
    const f5 = await fantome(async p => { await finir(p); }, false, null);
    t('R27-14 ⭐⭐ terminée ailleurs à l\'identique : plus de chrono dans B, une seule séance, rien de côté', f5.r.dock === false && !f5.r.rir && !f5.wkt && f5.seances.length === 1 && !f5.errs.length, det(f5));
    const f6 = await fantome(async p => { await cocher(p, 0, 1); }, false, toucher('#rest-rir button:has-text("2")'));
    t('R27-15 la même séance seulement modifiée ailleurs : rien n\'est bloqué, le RIR de B est enregistré et le chrono reste', f6.r.series === 1 && f6.r.dock === true && f6.r.rirPose && /✓/.test(String(f6.wkt)) && !f6.errs.length, det(f6));
  }

  /* ── §207 ─────────────────────────────────────────────────────────────────────────── */
  const hist = async (nom, exs, ajouts, attendu) => {
    const s = { id: 1766000000000, ts: 1766000000000, date: '2026-12-20', startHour: 18, duration: 3600, uniConv: 1, synced: true, exs, exercises: exs, volume: 0 };
    const K = await ouvrir({ ft4_sessions: det([s]) });
    const pg = await K.page();
    await pg.evaluate(([id, ajouts]) => { openSessDetail(id); ajouts.forEach(ei => addSessSet(ei)); saveSessEdits(); }, [s.ts, ajouts]);
    await pg.waitForTimeout(500);
    const r = await pg.evaluate(() => ({ exs: JSON.parse(localStorage.getItem('ft4_sessions'))[0].exs.map(e => e.sets.map(x => x.kg + (x.done === false ? '✗' : x.done ? '✓' : '·')).join(' ')), prs: JSON.parse(localStorage.getItem('ft4_prs') || '{}') }));
    t(nom, attendu(r) && !K.errs.length, det([r, K.errs]));
    await K.cx.close();
  };
  const nue = kg => ({ kg, reps: 5, type: 'N' });
  await hist('F207-1 séance d\'aujourd\'hui sans rien de coché : aucune charge recopiée, aucun record', [{ name: DC, sets: [serie(147, 0), serie(147, 0)] }], [0], r => r.exs[0] === '147✗ 147✗ 0✓' && !r.prs[DC]);
  await hist('F207-2 séance « type » d\'avant : 62 cochée, 147 saisie jamais cochée → 62', [{ name: DC, sets: [serie(62, 1), nue(147)] }], [0], r => r.exs[0].endsWith(' 62✓'));
  await hist('F207-3 même séance, exercice jamais coché à côté d\'un coché → aucune charge', [{ name: DC, sets: [nue(147)] }, { name: SQ, sets: [serie(120, 1)] }], [0], r => r.exs[0] === '147· 0✓');
  await hist('F207-4 très ancienne séance sans aucune marque → la dernière charge', [{ name: DC, sets: [nue(90), nue(95)] }], [0], r => r.exs[0] === '90· 95· 95✓');
  await hist('F207-5 80 cochée puis 147 non cochée → 80', [{ name: DC, sets: [serie(80, 1), serie(147, 0)] }], [0], r => r.exs[0].endsWith(' 80✓'));
  await hist('F207-6 les marques se comptent sur la séance ENREGISTRÉE (deux ajouts, deux exercices)', [{ name: DC, sets: [nue(95)] }, { name: SQ, sets: [nue(70)] }], [0, 1], r => r.exs[0] === '95· 95✓' && r.exs[1] === '70· 70✓');
}
module.exports.ecran = ecran;
