/* ══════════════════════════════════════════════════════════════════════════════════════
   🍽️ IMPORT D'UN PLAN ALIMENTAIRE — LA CONFIRMATION FINALE, `finalImportMeal` (Claude N°1, 24/12/2026)
   Blocs B-IPR.

   POURQUOI : le sélecteur de recette refusait la publication de la v1279 — `finalImportMeal` n'avait
   aucun scénario et aucun banc ne l'exécutait. (Son corps n'a pas changé : le sélecteur lui attribue le
   bloc PROT-A écrit juste en dessous.) Le témoin protège ce qu'elle doit garantir : le plan confirmé est
   enregistré, daté à partir d'aujourd'hui ; le scan est consommé et la fenêtre fermée ; une liste vide
   n'écrit RIEN. Données fictives. Contrôle négatif : `tools/mut_import_plan_repas.py`.
   ══════════════════════════════════════════════════════════════════════════════════════ */

module.exports.ecran = async function (t, b, PORT) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' });
  await cx.addInitScript(() => { try { localStorage.setItem('ft4_ob2', '1'); } catch (e) {} });
  const pg = await cx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  try {
    await pg.goto('http://localhost:' + PORT + '/index.html');
    await pg.waitForFunction(() => typeof finalImportMeal === 'function' && typeof openImportMeal === 'function');
    await pg.waitForTimeout(1500);
    console.log('\n-- B-IPR. Import d\'un plan alimentaire : la confirmation finale --');

    const r = await pg.evaluate(() => {
      const ouverte = () => document.getElementById('ov-import-meal').classList.contains('open');
      S.mealPlan = null; persist();
      openImportMeal();
      _mealImpExtracted = { planName: 'Plan témoin', days: [
        { label: 'Jour A', meals: [{ name: 'Midi', foods: ['riz 80 g'], kcal: 520, prot: 31, carbs: 64, fat: 12 }] },
        { meals: [{}] },
      ] };
      const avant = ouverte();
      finalImportMeal();
      const d = new Date(today() + 'T12:00:00'); d.setDate(d.getDate() + 1);
      return { avant, apres: ouverte(), mp: JSON.parse(localStorage.getItem('ft4_mealplan') || 'null'),
               jour1: today(), jour2: d.toISOString().slice(0, 10), restant: _mealImpExtracted };
    });
    const mp = r.mp || {};
    const j = mp.days || [];
    const m0 = ((j[0] || {}).meals || [])[0] || {};
    t('B-IPR ① le plan confirmé est ENREGISTRÉ sur le téléphone, daté à partir d\'aujourd\'hui (jour 2 = demain), le repas repris tel quel',
      mp.imported === true && mp.planName === 'Plan témoin' && j.length === 2 && j[0].date === r.jour1 && j[1].date === r.jour2
      && m0.name === 'Midi' && m0.kcal === 520 && m0.prot === 31 && m0.carbs === 64 && m0.fat === 12 && (m0.foods || [])[0] === 'riz 80 g',
      JSON.stringify(r.mp));
    t('B-IPR ② un repas sans nom ne bloque rien (« Repas »), le scan est consommé et la fenêtre d\'import se ferme',
      (((j[1] || {}).meals || [])[0] || {}).name === 'Repas' && r.avant === true && r.apres === false && r.restant === null,
      JSON.stringify({ avant: r.avant, apres: r.apres, restant: r.restant }));

    const v = await pg.evaluate(() => {
      const avant = localStorage.getItem('ft4_mealplan');
      openImportMeal();
      _mealImpExtracted = { planName: 'Vide', days: [] };
      finalImportMeal();
      const ouverte = document.getElementById('ov-import-meal').classList.contains('open');
      closeImportMeal();
      return { identique: localStorage.getItem('ft4_mealplan') === avant, ouverte };
    });
    t('B-IPR ③ ⛔ une liste VIDE n\'écrit rien (le plan en place est intact) et la fenêtre reste ouverte', v.identique && v.ouverte, JSON.stringify(v));
    t('B-IPR ④ aucune erreur de page', errs.length === 0, errs.join(' | '));
  } finally { await cx.close(); }
};
