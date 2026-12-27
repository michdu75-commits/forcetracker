/* ═══════════════════════════════════════════════════════════════════════════════════════
   📂 SEANCE-DECOTE-N2 — LES VERSIONS MISES DE CÔTÉ SE VOIENT ET S'ÉCHANGENT (décision de Michel, 26/12)
   Écran conduit, données fictives, réseau coupé. Les versions de côté sont produites par de vraies fenêtres en désaccord.
   Banc : tools/banc_seance_decote.js · contrôle négatif : tools/mut_seance_decote.py
   ═══════════════════════════════════════════════════════════════════════════════════════ */
const T0 = Date.parse('2026-12-26T15:00:00+01:00');
const SQ = 'Squat à la Barre', DC = 'Développé Couché';
const BASE = { ft4_bw: '80', ft4_age: '40', ft4_ht: '178', ft4_gender: 'H', ft4_goal: 'force', ft4_ob2: '1', ft4_name: 'Test',
  ft4_email: 'test@example.invalid', ft4_devtoken: 'f'.repeat(64), ft4_tester_eq_v1: '1', ft4_ok: '1', ft4_stmig1: '1',
  ft4_exmig2: '1', ft4_pressmig1: '1', ft4_fragmig1: '1', ft4_guide_shown: '1', ft4_wn_seen: '999', ft4_sessions: '[]' };
const serie = (kg, done) => ({ kg, reps: 5, type: 'N', done: !!done });
const WKT = () => ({ date: '2026-12-26', startHour: 15, startTs: T0 - 20 * 60000, runId: 'run-decote-1',
  exs: [{ name: DC, sets: [serie(100, 1), serie(101, 1), serie(102, 0)] }] });
const PROG = () => ({ id: 'p1', name: 'Force', date: '2026-12-01', days: [{ id: 'd1', name: 'Jour A', exs: [{ name: DC, sets: [] }] }] });
const det = o => JSON.stringify(o).slice(0, 320);

async function ecran(t, b, PORT) {
  console.log('\n═══ SEANCE-DECOTE-N2 — versions mises de côté : voir, échanger, supprimer ═══');
  const ouvrir = async (ls, theme) => {
    const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true });
    await cx.route(u => !/^http:\/\/localhost:/.test(String(u)), rt => rt.abort());
    const p0 = await cx.newPage(); await p0.goto('http://localhost:' + PORT + '/__vide__');
    await p0.evaluate(D => { localStorage.clear(); Object.keys(D).forEach(k => localStorage.setItem(k, D[k])); }, Object.assign({}, BASE, theme ? { ft4_theme: theme } : {}, ls || {}));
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
  const attendre = pg => pg.waitForTimeout(350);
  const geler = pg => pg.evaluate(() => { window._ftActualiser = function () {}; });
  const finir = pg => pg.evaluate(() => finishWorkout()).then(() => pg.waitForTimeout(600));
  const historique = async pg => { await pg.evaluate(() => { document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
    goScreen('progress', document.getElementById('nb-progress')); switchProgTab('seances', document.getElementById('ptab-seances')); }); await pg.waitForTimeout(350); };
  const ouvrirDecoteUI = async pg => { await historique(pg); await pg.click('#decote-bandeau'); await pg.waitForTimeout(300); };
  const bandeau = pg => pg.evaluate(() => (document.getElementById('decote-bandeau') || {}).innerText || '');
  const etat = pg => pg.evaluate(() => {
    const j = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return localStorage.getItem(k); } };
    const lignes = x => (x.exs || []).map(e => (e.sets || []).map(z => z.kg + (z.done ? '✓' : '✗')).join(' ')).join(' | ');
    const s = j('ft4_sessions') || [], c = j('ft4_sessions_conflits') || [], w = j('ft4_wkt'), wc = j('ft4_wkt_conflit') || [], p = j('ft4_progs') || [], pc = j('ft4_progs_conflit') || [];
    return { n: s.length, seances: s.map(lignes), vol: s.map(x => x.volume), ids: s.map(x => x.id), aPart: Array.isArray(c) ? c.map(lignes) : c, wkt: w && w.exs ? lignes(w) : null,
      wc: Array.isArray(wc) ? wc.map(x => lignes(x.version)) : wc, progs: p.map(x => x.name + ':' + (x.days || []).map(d => d.name).join('+')), pc: pc.map(x => x.version.name + ':' + (x.version.days || []).map(d => d.name).join('+')),
      prs: (j('ft4_prs') || {}) };
  });
  const fab = pg => pg.evaluate(() => { const r = document.getElementById('nb-log').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); });
  /* §206 : la vieille fenêtre (gelée) corrige la charge après la fin, puis termine → version de côté. */
  const divergence = async (kg, theme) => {
    const K = await ouvrir({ ft4_wkt: JSON.stringify(WKT()), ft4_wkt_draft: JSON.stringify(WKT()) }, theme);
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await finir(bonne); await attendre(vieille);
    await vieille.evaluate(k => { upSet(0, 1, 'kg', String(k)); }, kg); await finir(vieille);
    await vieille.close();
    return { K, pg: bonne };
  };

  {
    const { K, pg } = await divergence(187.5);
    // la version de côté porte SON identifiant (dans la vraie vie, la 2e fin a lieu plus tard) : l'échange ne doit pas le reprendre
    await pg.evaluate(() => { const l = JSON.parse(localStorage.getItem('ft4_sessions_conflits')); l[0].id = 111; l[0].ts = 111; localStorage.setItem('ft4_sessions_conflits', JSON.stringify(l)); });
    await pg.reload(); await pg.waitForTimeout(1200);
    const fab0 = await fab(pg);
    await historique(pg);
    const bn = await bandeau(pg), e0 = await etat(pg);
    t('D-1 la version de côté se voit dans Progrès → Séances (bandeau « 1 version »)', /1 version mise de côté/.test(bn), bn);
    const ctx0 = await pg.evaluate(() => buildCoachContext());
    t('D-2 Milo ne reçoit que la version comptée', !String(ctx0).includes('187.5') && !String(ctx0).includes('187,5'), '');
    const dbf = () => pg.evaluate(() => { const e = _dbfTexteDe(_dbfCle(S.sessions[0])); return e ? e.texte : null; });
    await pg.evaluate(() => _dbfEnregistrer(_dbfCle(S.sessions[0]), 'Analyse de la version d origine', 'test'));
    await pg.click('#decote-bandeau'); await pg.waitForTimeout(300);
    const txt = await pg.evaluate(() => (document.getElementById('ov-decote') || {}).innerText || '');
    t('D-3 l\'écran montre la version comptée et la version de côté', /Comptée aujourd'hui/i.test(txt) && /101 × 5/.test(txt) && /Mise de côté/i.test(txt) && /187\.5 × 5/.test(txt) && /rien n'est additionné/i.test(txt), det(txt));
    await pg.click('#ov-decote .decote-item button:has-text("Échanger")'); await pg.waitForTimeout(500);
    const e1 = await etat(pg);
    t('D-4 ⭐ échanger : la version de côté compte, la séance comptée passe de côté, aucune séance ajoutée', e1.n === e0.n && e1.seances[0] === '100✓ 187.5✓ 102✗' && e1.aPart[0] === '100✓ 101✓ 102✗', det([e0.seances, e0.aPart, e1.seances, e1.aPart]));
    t('D-5 même identité de séance, volume recalculé (une seule fois)', e1.ids[0] === e0.ids[0] && e1.vol[0] === Math.round(100 * 5 + 187.5 * 5), det([e0.ids, e1.ids, e1.vol]));
    t('D-6 le record suit la version comptée', e1.prs[DC] && e1.prs[DC].kg === 187.5, det(e1.prs));
    const ctx1 = await pg.evaluate(() => buildCoachContext());
    t('D-7 après l\'échange, Milo reçoit la nouvelle version comptée', /187[.,]5/.test(String(ctx1)), '');
    const courbe = await pg.evaluate(dc => { _progEx = dc; _progRange = 'all'; renderChart(); return (document.getElementById('chart-box') || {}).textContent || ''; }, DC);
    t('D-24 après l\'échange, la courbe de progression montre la version comptée', /187[.,]5/.test(courbe), det(courbe.slice(0, 200)));
    const d1 = await dbf();
    await ouvrirDecoteUI(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Échanger")'); await pg.waitForTimeout(500);
    const prop = await pg.evaluate(() => { const o = document.getElementById('ov-confirm'); return o && o.classList.contains('open') ? o.innerText : ''; });
    const e2 = await etat(pg);
    t('D-8 ⭐ le record qui ne venait que de la version écartée est recalculé SANS question (l\'historique le sait : aucun record avant)', !prop && e2.prs[DC] && e2.prs[DC].kg !== 187.5, det([prop, e2.prs]));
    t('D-8b le record est redescendu à la version comptée', e2.prs[DC] && e2.prs[DC].kg === 101, det(e2.prs));
    const d2 = await dbf();
    t('D-25 le débrief de Milo suit SA version : absent sur l\'autre (« Analyser »), revenu avec la première, jamais effacé', d1 === null && d2 === 'Analyse de la version d origine', det([d1, d2]));
    t('D-9 deux échanges ramènent exactement la version d\'origine, records compris', det([e2.seances, e2.aPart, e2.vol, e2.prs[DC] && e2.prs[DC].kg]) === det([e0.seances, e0.aPart, e0.vol, e0.prs[DC] && e0.prs[DC].kg]), det([e0, e2]));
    const fab1 = await fab(pg);
    t('D-10 le bouton central « + » n\'a pas bougé', fab0 === fab1, fab0 + ' / ' + fab1);
    await ouvrirDecoteUI(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Supprimer")'); await pg.waitForTimeout(150);
    const avant = await etat(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Confirmer")'); await pg.waitForTimeout(400);
    const e3 = await etat(pg), bn3 = await bandeau(pg);
    t('D-11 supprimer en deux tapes : la version de côté disparaît, la comptée reste', avant.aPart.length === 1 && e3.aPart.length === 0 && e3.seances[0] === e0.seances[0] && bn3 === '' && !K.errs.length, det([avant.aPart, e3, bn3, K.errs]));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await pg.reload(); await pg.waitForTimeout(1200);   // (une suppression juste après l'écriture d'une autre fenêtre peut revenir : F2-B, hors de ce témoin)
    await historique(pg);
    await pg.evaluate(() => { const id = S.sessions[0].ts || S.sessions[0].id; openSessDetail(id); deleteSessOrConfirm(); deleteSessOrConfirm(); });
    await pg.waitForTimeout(400);
    const e = await etat(pg);
    t('D-12 supprimer la séance comptée emporte ses versions de côté', e.n === 0 && e.aPart.length === 0, det(e));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await historique(pg);
    await pg.evaluate(() => { const l = JSON.parse(localStorage.getItem('ft4_sessions_conflits')); l.push(Object.assign({}, l[0], { runId: 'sans-comptee', id: 999 })); localStorage.setItem('ft4_sessions_conflits', JSON.stringify(l)); });
    await ouvrirDecoteUI(pg);
    const r = await pg.evaluate(() => [...document.querySelectorAll('#ov-decote .decote-item')].map(x => [/supprimée/.test(x.innerText), /Échanger/.test(x.innerText)]));
    t('D-13 sans séance comptée : pas d\'échange (on n\'ajoute jamais), seulement supprimer', r.length === 2 && r[0][1] === true && r[1][0] === true && r[1][1] === false, det(r));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await historique(pg);
    const e0 = await etat(pg);
    await pg.evaluate(() => { const si = Storage.prototype.setItem; window.__si = si; Storage.prototype.setItem = function (k, v) { if (k === 'ft4_sessions') throw new DOMException('plein', 'QuotaExceededError'); return si.apply(this, arguments); }; window.__msgs = []; window.toast = m => window.__msgs.push(String(m)); });
    await pg.evaluate(() => echangerDecote('ft4_sessions_conflits', 0)); await pg.waitForTimeout(500);
    const e1 = await etat(pg), msgs = await pg.evaluate(() => window.__msgs);
    t('D-14 écriture refusée : rien ne change et on ne l\'annonce pas fait (AUD-06)', det([e1.seances, e1.aPart]) === det([e0.seances, e0.aPart]) && !msgs.some(m => /Échange fait/.test(m)) && msgs.some(m => /rien n'a changé/.test(m)), det([e0, e1, msgs]));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await pg.evaluate(() => { _restauPoser(); S.email = 'autre@example.invalid'; persist(); });
    const e1 = await etat(pg);
    t('D-15 une adresse seulement en attente (faute de frappe) n\'efface rien', e1.aPart.length === 1, det(e1.aPart));
    await pg.evaluate(() => { _restauResolue(); S.email = 'autre@example.invalid'; localStorage.setItem('ft4_devtoken_compte', 'autre@example.invalid'); persist(); });
    const e2 = await etat(pg);
    const garde = () => pg.evaluate(() => (JSON.parse(localStorage.getItem('ft4_sessions_conflits|test@example.invalid') || '[]')).length);
    const g2 = await garde();
    t('D-16 changement de compte : les versions de côté du compte précédent ne sont plus visibles, mais rien n\'est effacé', e2.aPart.length === 0 && g2 === 1, det([e2.aPart, g2]));
    await pg.evaluate(() => { S.email = 'test@example.invalid'; localStorage.setItem('ft4_devtoken_compte', 'test@example.invalid'); persist(); _decoteItems(); });
    const e3 = await etat(pg), g3 = await garde();
    t('D-16b elles reviennent avec leur compte', e3.aPart.length === 1 && g3 === 0, det([e3.aPart, g3]));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_wkt: JSON.stringify(WKT()), ft4_wkt_draft: JSON.stringify(WKT()) });
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await bonne.evaluate(() => { upSet(0, 2, 'kg', '105'); }); await attendre(vieille);
    await vieille.evaluate(() => { upSet(0, 2, 'kg', '107'); }); await attendre(vieille);
    const e0 = await etat(vieille);
    await ouvrirDecoteUI(vieille);
    const txt = await vieille.evaluate(() => (document.getElementById('ov-decote') || {}).innerText || '');
    await vieille.click('#ov-decote .decote-item button:has-text("Échanger")'); await vieille.waitForTimeout(500);
    const e1 = await etat(vieille);
    t('D-17 séance en cours en désaccord : on voit et on échange les deux versions', e0.wc.length === 1 && /En cours/i.test(txt) && e1.wkt === e0.wc[0] && e1.wc[0] === e0.wkt && e1.n === 0, det([e0, e1]));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_progs: JSON.stringify([PROG()]) });
    const a = await K.page(), c = await K.page(); await geler(a);
    await a.evaluate(() => { S.programmes[0].days[0].name = 'Jour lourd'; });
    await c.evaluate(() => { S.programmes[0].days[0].name = 'Jour léger'; persist(); }); await attendre(a);
    await a.evaluate(() => persist()); await attendre(a);
    const e0 = await etat(a);
    await ouvrirDecoteUI(a);
    await a.click('#ov-decote .decote-item button:has-text("Échanger")'); await a.waitForTimeout(500);
    const e1 = await etat(a);
    t('D-18 programme en désaccord : on voit et on échange les deux versions', e0.pc.length === 1 && e1.progs[0] === e0.pc[0] && e1.pc[0] === e0.progs[0] && e1.progs.length === 1, det([e0.progs, e0.pc, e1.progs, e1.pc]));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_wkt: JSON.stringify(WKT()), ft4_wkt_conflit: 'illisible{' });
    const pg = await K.page(), bonne = await K.page(); await geler(pg);
    await bonne.evaluate(() => { upSet(0, 2, 'kg', '105'); }); await attendre(pg);
    await pg.evaluate(() => { upSet(0, 2, 'kg', '107'); }); await attendre(pg);
    const v = await pg.evaluate(() => localStorage.getItem('ft4_wkt_conflit'));
    t('D-19 une liste illisible n\'est jamais écrasée (AUD-08)', v === 'illisible{', String(v).slice(0, 80));
    await K.cx.close();
  }
  /* ── Records d'une version écartée (décision de Michel, 26/12) ───────────────────────────── */
  const ancien = kg => ({ kg, reps: 5, rm1: kg * 36 / 32, date: '2026-01-05' });   // importé : aucune séance ne le porte
  const ouverteConfirm = pg => pg.evaluate(() => { const o = document.getElementById('ov-confirm'); return !!(o && o.classList.contains('open')); });
  const echanger = async pg => { await ouvrirDecoteUI(pg); await pg.click('#ov-decote .decote-item button:has-text("Échanger")'); await pg.waitForTimeout(500); };
  const fenetres = async (ls, kg) => {
    const K = await ouvrir(Object.assign({ ft4_wkt: JSON.stringify(WKT()), ft4_wkt_draft: JSON.stringify(WKT()) }, ls));
    const vieille = await K.page(), pg = await K.page(); await geler(vieille);
    await finir(pg); await attendre(vieille);
    await vieille.evaluate(k => { upSet(0, 1, 'kg', String(k)); }, kg); await finir(vieille); await vieille.close();
    await pg.reload(); await pg.waitForTimeout(1200);
    return { K, pg };
  };
  {
    const { K, pg } = await fenetres({ ft4_prs: JSON.stringify({ [DC]: ancien(110) }) }, 187.5);
    await echanger(pg);
    const e1 = await etat(pg);
    await echanger(pg);
    const e2 = await etat(pg), c = await ouverteConfirm(pg);
    t('D-30 ⭐⭐⭐ record ancien HORS historique : battu par la version choisie, puis remis tel quel (kg, reps, date) quand elle est écartée', e1.prs[DC].kg === 187.5 && !c && e2.prs[DC].kg === 110 && e2.prs[DC].date === '2026-01-05' && e2.prs[DC].reps === 5, det([e1.prs, e2.prs, c]));
    await K.cx.close();
  }
  {
    const { K, pg } = await fenetres({ ft4_prs: JSON.stringify({ [DC]: ancien(100.5) }) }, 80);
    const e0 = await etat(pg);
    const note = await pg.evaluate(dc => { const s = JSON.parse(localStorage.getItem('ft4_sessions'))[0]; return s.recAvant && s.recAvant[dc]; }, DC);
    await echanger(pg);
    const e1 = await etat(pg), c = await ouverteConfirm(pg);
    t('D-31 ⭐⭐⭐ la fin de séance a noté l\'ancien record battu : il revient quand la version qui l\'avait battu est écartée', e0.prs[DC].kg === 101 && note && note.kg === 100.5 && note.date === '2026-01-05' && !c && e1.prs[DC].kg === 100.5 && e1.prs[DC].date === '2026-01-05', det([e0.prs, note, e1.prs, c]));
    await K.cx.close();
  }
  {
    const { K, pg } = await fenetres({ ft4_prs: JSON.stringify({ [DC]: ancien(100.5) }) }, 80);
    // séance terminée AVANT ce changement : aucune note, et l'historique ne porte pas l'ancien record
    await pg.evaluate(() => { const l = JSON.parse(localStorage.getItem('ft4_sessions')); delete l[0].refAvant; delete l[0].recAvant; localStorage.setItem('ft4_sessions', JSON.stringify(l)); });
    await pg.reload(); await pg.waitForTimeout(1200);
    await echanger(pg);
    const c = await ouverteConfirm(pg), e1 = await etat(pg);
    t('D-32 ⭐⭐ sans note ni historique sûr : la question reste, rien n\'est changé sans réponse', c && e1.prs[DC].kg === 101, det([c, e1.prs]));
    await K.cx.close();
  }
  {
    const tel = { id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'run-decote-1', volume: 1005,
      exs: [{ name: DC, sets: [serie(100, 1), serie(101, 1)] }] };
    const nuage = JSON.parse(JSON.stringify(tel)); nuage.exs[0].sets[1] = serie(187.5, 1); nuage.refAvant = { [DC]: 123.8 }; nuage.recAvant = { [DC]: ancien(110) };
    const K = await ouvrir({ ft4_sessions: JSON.stringify([tel]) });
    const pg = await K.page();
    await pg.evaluate(([s, dc]) => { _applyRestoreData({ profile: { name: 'Test', bw: 80 }, sessions: [s], prs: { [dc]: { kg: 187.5, reps: 5, rm1: 187.5 * 36 / 32, date: '2026-12-26' } } }); }, [nuage, DC]);
    await pg.waitForTimeout(500);
    const e = await etat(pg), c = await ouverteConfirm(pg);
    t('D-33 ⭐⭐⭐ restauration qui met une version de côté : son record ne reste pas, l\'ancien record revient', e.aPart.length === 1 && e.n === 1 && e.prs[DC] && e.prs[DC].kg === 110 && !c && !K.errs.length, det([e, c, K.errs]));
    await K.cx.close();
  }
  /* ── Les deux faux records trouvés par N°3, et leurs voisins ─────────────────────────────── */
  const seanceDe = (id, date, kg, extra) => Object.assign({ id, ts: id, date, startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'r' + id, volume: kg * 5,
    exs: [{ name: DC, sets: [serie(kg, 1)] }], exercises: [{ name: DC, sets: [serie(kg, 1)] }] }, extra || {});
  const pr = (kg, date) => ({ kg, reps: 5, rm1: kg * 36 / 32, date });
  {
    const base = seanceDe(3000, '2026-12-26', 110), v = kg => seanceDe(3000, '2026-12-26', kg);
    const K = await ouvrir({ ft4_sessions: JSON.stringify([base]), ft4_sessions_conflits: JSON.stringify([v(120), v(100)]), ft4_prs: JSON.stringify({ [DC]: pr(110, '2026-12-26') }) });
    const pg = await K.page(); await historique(pg);
    await pg.evaluate(() => echangerDecote('ft4_sessions_conflits', 0)); await pg.waitForTimeout(400);
    const notes = await pg.evaluate(dc => { const s = JSON.parse(localStorage.getItem('ft4_sessions'))[0]; return [s.refAvant && s.refAvant[dc], s.recAvant && s.recAvant[dc]]; }, DC);
    await pg.evaluate(() => echangerDecote('ft4_sessions_conflits', 1)); await pg.waitForTimeout(400);
    const e = await etat(pg), c = await ouverteConfirm(pg);
    t('D-34 ⭐⭐⭐ séance sans note, 3 versions : un record d\'une version écartée n\'est jamais remis sans question, ni noté « d\'avant »', e.seances[0] === '100✓' && c && e.prs[DC].kg !== 110 && notes[0] == null && notes[1] == null, det([e.seances, e.prs, c, notes]));
    await K.cx.close();
  }
  const paire = async geste => {   // 120 le 1er décembre, 130 aujourd'hui (qui a noté « 120 battu »), version de côté à 90
    const vieux = seanceDe(1000, '2026-12-01', 120), jour = seanceDe(2000, '2026-12-26', 130, { refAvant: { [DC]: Math.round(1350) / 10 }, recAvant: { [DC]: pr(120, '2026-12-01') } });
    const K = await ouvrir({ ft4_sessions: JSON.stringify([jour, vieux]), ft4_sessions_conflits: JSON.stringify([seanceDe(2000, '2026-12-26', 90)]), ft4_prs: JSON.stringify({ [DC]: pr(130, '2026-12-26') }) });
    const pg = await K.page(); await historique(pg);
    await geste(pg);
    await historique(pg);
    await pg.evaluate(() => echangerDecote('ft4_sessions_conflits', 0)); await pg.waitForTimeout(400);
    const r = { e: await etat(pg), c: await ouverteConfirm(pg), errs: K.errs.slice() };
    await K.cx.close(); return r;
  };
  {
    const r = await paire(async pg => { await pg.evaluate(() => { openSessDetail(1000); deleteSessOrConfirm(); deleteSessOrConfirm(); }); await pg.waitForTimeout(400); });
    t('D-35 ⭐⭐⭐ l\'ancien record noté venait d\'une séance SUPPRIMÉE : la question est posée, il ne revient pas seul', r.c && r.e.prs[DC].kg === 130 && !r.errs.length, det([r.e.prs, r.c, r.errs]));
  }
  {
    const r = await paire(async pg => { await pg.evaluate(() => { openSessDetail(1000); _sessEdits.exs[0].sets[0].kg = 80; saveSessEdits(); }); await pg.waitForTimeout(400); });
    t('D-36 ⭐⭐⭐ … d\'une séance CORRIGÉE : la question est posée', r.c && r.e.prs[DC].kg === 130 && !r.errs.length, det([r.e.prs, r.c, r.errs]));
  }
  {
    const r = await paire(async pg => {
      await pg.evaluate(([v]) => { const l = JSON.parse(localStorage.getItem('ft4_sessions_conflits')); l.push(v); localStorage.setItem('ft4_sessions_conflits', JSON.stringify(l)); echangerDecote('ft4_sessions_conflits', 1); }, [seanceDe(1000, '2026-12-01', 80)]); await pg.waitForTimeout(400); });
    t('D-37 ⭐⭐ … d\'une version ÉCARTÉE par un échange : la question est posée', r.c && r.e.prs[DC].kg === 130 && !r.errs.length, det([r.e.prs, r.c, r.errs]));
  }
  {
    const r = await paire(async () => {});
    t('D-38 la séance qui portait l\'ancien record est toujours là : il revient sans question', !r.c && r.e.prs[DC].kg === 120 && r.e.prs[DC].date === '2026-12-01', det([r.e.prs, r.c]));
  }
  {
    const K = await ouvrir({ ft4_wkt: JSON.stringify(WKT()), ft4_wkt_draft: JSON.stringify(WKT()) });
    const vieille = await K.page(), bonne = await K.page(); await geler(vieille);
    await finir(bonne); await attendre(vieille);
    /* Effacées en MÉMOIRE puis écrites : effacées sur le seul disque, un enregistrement tardif de `bonne` les rétablissait (échec 1 fois
       sur 7 sous charge, vu par N°3 le 26/12). Le second `persist()` force ce cas à chaque passe. */
    await bonne.evaluate(() => { delete S.sessions[0].refAvant; delete S.sessions[0].recAvant; persist(); });
    await bonne.evaluate(() => persist());
    await vieille.evaluate(() => { toggleSet(0, 2); }); await finir(vieille);
    const r = await vieille.evaluate(dc => { const s = JSON.parse(localStorage.getItem('ft4_sessions'))[0]; return { n: s.exs[0].sets.filter(x => x.done).length, ref: s.refAvant && s.refAvant[dc], rec: s.recAvant && s.recAvant[dc] }; }, DC);
    t('D-39 ⭐⭐ version plus complète qui remplace une séance sans note : le record de la version remplacée n\'est pas noté « d\'avant »', r.n === 3 && r.ref === undefined && !r.rec, det(r));
    await K.cx.close();
  }
  /* ── Recette 27/12 ③ (N°3) : jamais « Reprendre » un travail déjà compté ──────────────── */
  {
    const v = WKT(); v.runId = 'autre-identite'; v.exs[0].sets[0].at = 12; v.exs[0].sets[1].at = 99;
    const faite = { id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'run-decote-1', volume: 1005,
      exs: [{ name: DC, sets: [serie(100, 1), serie(101, 1)] }] };
    const K = await ouvrir({ ft4_sessions: JSON.stringify([faite]), ft4_wkt_conflit: JSON.stringify([{ quand: T0, version: v }]) });
    const pg = await K.page(); await pg.evaluate(() => { S.wkt = null; persist(); }); await ouvrirDecoteUI(pg);
    const txt = await pg.evaluate(() => document.getElementById('ov-decote').innerText);
    await pg.evaluate(() => echangerDecote('ft4_wkt_conflit', 0)); await pg.waitForTimeout(400);
    const e = await etat(pg);
    t('D-40 ⭐⭐⭐ travail déjà compté sous une autre identité : pas de « Reprendre », donc pas de double comptage', !/Reprendre\b|Échanger/.test(txt.replace(/« Échanger »/g, '')) && /déjà dans ton historique/.test(txt) && e.n === 1 && e.wkt === null && !K.errs.length, det([txt.slice(0, 200), e, K.errs]));
    await K.cx.close();
  }
  {
    const cardio = { type: 'velo', intensity: 'moderee', duration: 30 };
    const v = { date: '2026-12-26', startHour: 15, runId: 'autre-identite', exs: [], cardio };
    const faite = { id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1800, uniConv: 1, synced: true, runId: 'run-decote-1', volume: 0, exs: [], cardio };
    const K = await ouvrir({ ft4_sessions: JSON.stringify([faite]), ft4_wkt_conflit: JSON.stringify([{ quand: T0, version: v }]) });
    const pg = await K.page(); await pg.evaluate(() => { S.wkt = null; persist(); }); await ouvrirDecoteUI(pg);
    const txt = await pg.evaluate(() => document.getElementById('ov-decote').innerText);
    t('D-41 ⭐⭐ séance de cardio seul déjà comptée sous une autre identité : pas de « Reprendre »', !/↩ Reprendre/.test(txt) && /déjà dans ton historique/.test(txt) && !K.errs.length, det([txt.slice(0, 220), K.errs]));
    await K.cx.close();
  }
  {
    const avec = (counted, version, date) => async () => {
      const faite = Object.assign({ id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'run-decote-1', volume: 1005 }, counted);
      const v = Object.assign({ date: date || '2026-12-26', startHour: 15, runId: 'autre-identite' }, version);
      const K = await ouvrir({ ft4_sessions: JSON.stringify([faite]), ft4_wkt_conflit: JSON.stringify([{ quand: T0, version: v }]) });
      const pg = await K.page(); await pg.evaluate(() => { S.wkt = null; persist(); }); await ouvrirDecoteUI(pg);
      const txt = await pg.evaluate(() => document.getElementById('ov-decote').innerText);
      const r = { reprendre: /↩ Reprendre/.test(txt), errs: K.errs.slice() }; await K.cx.close(); return r;
    };
    const sets = [serie(100, 1), serie(101, 1)], squat = { name: SQ, sets: [serie(60, 1)] }, dc = { name: DC, sets };
    const car = { type: 'velo', intensity: 'moderee', duration: 10 };
    const r1 = await avec({ exs: [dc], cardioAvant: Object.assign({ kcalEst: 60, kcalPoids: 80, kcalMode: 'estime' }, car) }, { exs: [dc], cardioAvant: car })();
    const r2 = await avec({ exs: [squat, { name: DC, note: 'facile', sets: sets.map(s => Object.assign({ rir: 2, note: 'ok' }, s)) }], cardio: Object.assign({ kcalMan: 90 }, car) }, { exs: [dc, squat], cardio: car })();
    t('D-42 ⭐⭐⭐ même travail, avec calories du cardio, notes, réserve ou ordre différents : déjà compté, pas de « Reprendre »', !r1.reprendre && !r2.reprendre && !r1.errs.length && !r2.errs.length, det([r1, r2]));
    const at = (kg, a) => Object.assign({ at: a }, serie(kg, 1)), datees = [{ name: DC, sets: [at(100, 12), at(101, 99)] }];
    const g1 = await avec({ exs: [dc] }, { exs: [{ name: DC, sets: [serie(105, 1)] }] })();
    const g2 = await avec({ exs: [dc] }, { exs: [{ name: DC, sets: [serie(105, 1)] }] }, '2026-12-20')();
    const g3 = await avec({ exs: [dc] }, { exs: [squat] })();
    const g4 = await avec({ exs: datees }, { exs: [{ name: DC, sets: [at(100, 500), at(105, 600)] }] }, '2026-12-20')();
    t('D-43 aucune série commune (autre charge, autre exercice, ou autre séance d\'un autre jour) : « Reprendre » reste proposé', g1.reprendre && g2.reprendre && g3.reprendre && g4.reprendre, det([g1, g2, g3, g4]));
    /* « Reprendre » (27/12, exigence de Michel) : une seule série faite en commun suffit, date changée comprise. */
    const c1 = await avec({ exs: [dc] }, { exs: [{ name: DC, sets: [serie(100, 1), serie(105, 1)] }] })();
    const c2 = await avec({ exs: [dc] }, { exs: [dc] }, '2026-12-25')();
    const c3 = await avec({ exs: datees }, { exs: [{ name: DC, sets: [at(100, 12), at(107, 300)] }] }, '2026-12-20')();
    const c4 = await avec({ exs: datees }, { exs: [{ name: DC, sets: [at(100, 500), at(105, 600)] }] }, '2026-12-25')();
    const c5 = await avec({ exs: datees }, { exs: [{ name: DC, sets: [at(100, 500), at(101, 600)] }] }, '2026-12-20')();
    const c6 = await avec({ exs: [], cardio: car }, { exs: [], cardio: car }, '2026-12-25')();
    const bloques = [c1, c2, c3, c4, c5, c6];
    t('D-44 ⭐⭐⭐ une seule série faite en commun suffit (travail en plus, date changée) : pas de « Reprendre »', bloques.every(c => !c.reprendre && !c.errs.length), det(bloques));
  }
  /* Une version « en cours » rangée, alors que la séance est déjà terminée et comptée. */
  const comptee = () => ({ id: 1798290000000, ts: 1798290000000, date: '2026-12-26', startHour: 15, duration: 1200, uniConv: 1, synced: true, runId: 'run-decote-1', volume: 1005,
    exs: [{ name: DC, sets: [serie(100, 1), serie(101, 1)] }], exercises: [{ name: DC, sets: [serie(100, 1), serie(101, 1)] }] });
  const rangee = () => { const w = WKT(); w.exs[0].sets[2] = serie(120, 1); return [{ quand: T0, version: w }]; };
  {
    const K = await ouvrir({ ft4_sessions: JSON.stringify([comptee()]), ft4_wkt_conflit: JSON.stringify(rangee()) });
    const pg = await K.page();
    await ouvrirDecoteUI(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Échanger")'); await pg.waitForTimeout(500);
    const e = await etat(pg);
    t('D-20 « en cours » face à une séance déjà comptée : échange dans la séance, sans en ajouter', e.n === 1 && e.seances[0] === '100✓ 101✓ 120✓' && e.ids[0] === 1798290000000 && e.vol[0] === 1605 && e.aPart[0] === '100✓ 101✓' && e.wc.length === 0, det(e));
    await K.cx.close();
  }
  {
    const K = await ouvrir({ ft4_sessions: JSON.stringify([comptee()]), ft4_wkt_conflit: JSON.stringify(rangee()), ft4_sessions_conflits: 'illisible{' });
    const pg = await K.page();
    await historique(pg);
    await pg.evaluate(() => echangerDecote('ft4_wkt_conflit', 0)); await pg.waitForTimeout(400);
    const e = await etat(pg), v = await pg.evaluate(() => localStorage.getItem('ft4_sessions_conflits'));
    t('D-21 cet échange n\'écrase pas une liste illisible et ne change rien', v === 'illisible{' && e.seances[0] === '100✓ 101✓' && e.wc.length === 1, det([v, e]));
    await K.cx.close();
  }
  {
    const absent = Object.assign(PROG(), { id: 'p2', name: 'Ancien' });
    const K = await ouvrir({ ft4_wkt_conflit: JSON.stringify(rangee()), ft4_progs_conflit: JSON.stringify([{ quand: T0, version: absent }]) });
    const pg = await K.page();
    await pg.evaluate(() => { S.wkt = null; persist(); });
    await ouvrirDecoteUI(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Reprendre")'); await pg.waitForTimeout(500);
    await ouvrirDecoteUI(pg);
    await pg.click('#ov-decote .decote-item button:has-text("Remettre")'); await pg.waitForTimeout(500);
    const e = await etat(pg);
    t('D-22 sans rien en face : « Reprendre » la séance et « Remettre » le programme, rien de compté', e.wkt === '100✓ 101✓ 120✓' && e.n === 0 && e.progs.join() === 'Ancien:Jour A' && e.wc.length === 0 && e.pc.length === 0 && !K.errs.length, det([e, K.errs]));
    await K.cx.close();
  }
  {
    const autre = PROG(); autre.days[0].name = 'Jour B';
    const K = await ouvrir({ ft4_progs: JSON.stringify([PROG()]), ft4_progs_conflit: JSON.stringify([{ quand: T0, version: autre }]) });
    const pg = await K.page();
    await historique(pg);
    await pg.evaluate(() => { const si = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'ft4_progs') throw new DOMException('plein', 'QuotaExceededError'); return si.apply(this, arguments); }; window.__msgs = []; window.toast = m => window.__msgs.push(String(m)); });
    await pg.evaluate(() => echangerDecote('ft4_progs_conflit', 0)); await pg.waitForTimeout(400);
    const e = await etat(pg), r = await pg.evaluate(() => [window.__msgs, S.programmes[0].days[0].name]);
    t('D-23 programme, écriture refusée : rien ne change et on ne l\'annonce pas fait', e.progs[0] === 'Force:Jour A' && r[1] === 'Jour A' && e.pc[0] === 'Force:Jour B' && !r[0].some(m => /Échange fait/.test(m)), det([e.progs, e.pc, r]));
    await K.cx.close();
  }
  {
    const K = await ouvrir({});
    const pg = await K.page();
    const n = await pg.evaluate(() => { for (let i = 0; i < 12; i++) _ftMettreDeCote('ft4_progs_conflit', [{ id: 'p' + i, name: 'P' + i, days: [] }]);
      for (let i = 0; i < 52; i++) _rangerAPart({ id: 1000 + i, runId: 'r' + i, date: '2026-12-01', exs: [] });
      return [JSON.parse(localStorage.getItem('ft4_progs_conflit')).length, JSON.parse(localStorage.getItem('ft4_sessions_conflits')).length]; });
    t('D-26 aucun plafond : au-delà de 10 programmes et de 50 séances, aucune version ne tombe sans un geste', n[0] === 12 && n[1] === 52, det(n));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await pg.reload(); await pg.waitForTimeout(1200);
    await historique(pg);
    const r = await pg.evaluate(() => { const cle = _dbfCle(S.sessions[0]); _dbfEnregistrer(cle, 'A', 'test'); echangerDecote('ft4_sessions_conflits', 0);
      _dbfEnregistrer(cle, 'B', 'test'); const avant = localStorage.getItem('ft4_debriefs');
      const id = S.sessions[0].ts || S.sessions[0].id; openSessDetail(id); deleteSessOrConfirm(); deleteSessOrConfirm(); return { cle, avant }; });
    await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => JSON.parse(localStorage.getItem('ft4_debriefs') || '{}'));
    const restes = Object.keys(m.seances || {}).concat(Object.keys(m.aPart || {})).filter(k => k === r.cle || k.indexOf(r.cle + '|') === 0);
    t('D-27 supprimer la séance emporte ses débriefs, y compris ceux des versions de côté', /"A"/.test(r.avant) && /"B"/.test(r.avant) && restes.length === 0, det([r, restes]));
    await K.cx.close();
  }
  {
    const { K, pg } = await divergence(110);
    await pg.reload(); await pg.waitForTimeout(1200);
    await historique(pg);
    const lib = () => pg.evaluate(() => { openSessDetail(S.sessions[0].ts || S.sessions[0].id); deleteSessOrConfirm(); const x = document.getElementById('sd-del-btn').textContent; return x; });
    const avec = await lib();
    await pg.waitForTimeout(3200);   // la confirmation retombe
    await pg.evaluate(() => { closeSessDetail(); localStorage.removeItem('ft4_sessions_conflits'); });
    const sans = await lib();
    t('D-28 la confirmation de suppression dit que les versions de côté partent aussi (et seulement s\'il y en a)', /versions de côté aussi/.test(avec) && /Confirmer/.test(sans) && !/côté/.test(sans), det([avec, sans]));
    await K.cx.close();
  }
}
module.exports.ecran = ecran;
