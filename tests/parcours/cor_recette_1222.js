/* CORRECTIFS DE LA RECETTE iPHONE DU 22/12/2026 (clone TEST 0864e157, candidat ft-v1279) — périmètre VALIDÉ par Michel le 22/12/2026 (relayé par N°1) : COR-01 à COR-07, un commit par correction, sur la base commune dc7b1066.
   Préfixe d'identité, jamais renommé : B-COR22. Chaque COR a sa section ; un témoin protège un INVARIANT (« la barre cardio est là dès le 1er exercice »), pas une implémentation, et doit ROUGIR sous mutation (tools/mut_cor_recette_1222.py).
   COR-01 = T1-A1 + T5 : la barre « ＋ Cardio avant / après » est redessinée dès le 1er exercice, sans changer d'écran.
   COR-08 = choix A de Michel (22/12, ajouté ensuite, commit séparé) : charges préremplies et passage en échauffement, dans les deux sens (détail en tête de sa section).
   NE COUVRE PAS : le doigt, le clavier et le zoom d'un vrai iPhone (Chromium ne les prouve pas) — recette iPhone sur le clone TEST. */
const J = (x) => JSON.stringify(x);
const attendre = (pg, ms) => pg.waitForTimeout(ms || 250);

async function ouvrir(b, PORT, drapeau) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
  pg.setDefaultTimeout(5000);   // un élément absent rend vite la main : c'est un témoin rouge, pas une attente
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript((d) => { if (sessionStorage.getItem(d)) return; sessionStorage.setItem(d, '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); }, drapeau);
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  return { cx, pg, erreurs };
}

/* ce que la personne VOIT dans la barre cardio : les boutons « avant » / « après » (ou la carte solo) */
const BARRE = `(() => { const b = document.getElementById('log-cardio-bar'); if (!b) return { absente: true };
  const r = b.getBoundingClientRect(); return { classe: b.className, boutons: Array.from(b.querySelectorAll('button')).map((e) => e.getAttribute('data-cardio-m')), visibles: Array.from(b.querySelectorAll('button')).every((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; }), haut: Math.round(r.top) }; })()`;
/* ajouter UN exercice comme la personne le fait : sélecteur ouvert, exercice choisi, sélecteur fermé */
const AJOUTER = (nom) => `(async () => { openExPicker(); await new Promise((r) => setTimeout(r, 250)); addExercise(${J(nom)}); closeExPicker(); await new Promise((r) => setTimeout(r, 450)); return true; })()`;
const REPARTIR = `(async () => { S.wkt = null; S.sessions = []; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 350)); return true; })()`;
const OK = `(async () => { confirmOk(); await new Promise((r) => setTimeout(r, 450)); return true; })()`;
const DEUX = J(['avant', 'apres']);

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-COR22. Correctifs de la recette iPhone du 22/12/2026 (COR-01 à COR-07) --');
  /* chaque COR est une section ISOLÉE : une section qui ne peut pas aller au bout devient un témoin ROUGE (jamais un plantage qui masquerait le verdict des autres — constaté au contrôle négatif du 22/12) */
  const section = async (nom, fn) => { try { await fn(); } catch (e) { t('B-COR22 ' + nom + 'z0 ⛔ la section ' + nom + ' n\'a pas pu aller au bout', false, String(e && e.message || e).slice(0, 220)); } };

  await section('COR-01', async () => {
  /* ═══════════ COR-01 — la barre cardio dès le 1er exercice (T1-A1 + T5) ═══════════ */
  const X = await ouvrir(b, PORT, '__cor22a');
  const { pg } = X;
  await pg.evaluate(REPARTIR);
  const vide = await pg.evaluate(BARRE);
  t('B-COR22 COR-01a ⭐ AVANT toute séance la barre cardio est VIDE (aucun bouton « avant / après » devant le choix de départ) : le correctif ne l\'affiche pas d\'office',
    !vide.absente && J(vide.boutons) === J([]), J(vide));

  await pg.evaluate(AJOUTER('Développé Couché'));
  const premier = await pg.evaluate(BARRE);
  t('B-COR22 COR-01b ⭐⭐⭐ 1ʳᵉ séance libre, 1ᵉʳ exercice : les boutons « Cardio avant » et « Cardio après » sont PRÉSENTS et visibles, sans changer d\'écran (T1-A1 : ils n\'apparaissaient qu\'après un détour par l\'Accueil)',
    !premier.absente && J(premier.boutons) === DEUX && premier.visibles === true, J(premier));

  await pg.evaluate(AJOUTER('Squat à la Barre'));
  const second = await pg.evaluate(BARRE);
  t('B-COR22 COR-01c un 2ᵉ exercice ajouté ne fait ni disparaître ni doubler la barre (deux boutons, toujours visibles)',
    J(second.boutons) === DEUX && second.visibles === true, J(second));

  /* T5 — annulation puis nouvelle séance puis 1er exercice */
  await pg.evaluate(`(async () => { clearWkt(); await new Promise((r) => setTimeout(r, 200)); return true; })()`);
  await pg.evaluate(OK);
  const apresAnnul = await pg.evaluate(BARRE);
  await pg.evaluate(AJOUTER('Développé Couché'));
  const apresNouvelle = await pg.evaluate(BARRE);
  t('B-COR22 COR-01d ⭐⭐⭐ T5 : annulation de la séance → nouvelle séance → 1ᵉʳ exercice : les boutons cardio sont PRÉSENTS sans détour par l\'Accueil, et la barre était vide juste après l\'annulation (aucun résidu)',
    J(apresAnnul.boutons) === J([]) && J(apresNouvelle.boutons) === DEUX && apresNouvelle.visibles === true, J({ apresAnnul, apresNouvelle }));

  /* retrait du dernier exercice (barre vide : aucun cardio noté) puis ré-ajout */
  await pg.evaluate(`(async () => { rmEx(0); await new Promise((r) => setTimeout(r, 200)); return true; })()`);
  await pg.evaluate(OK);
  const retrait = await pg.evaluate(BARRE);
  t('B-COR22 COR-01e le retrait du DERNIER exercice vide la barre cardio (une séance sans exercice n\'a pas de « cardio avant / après » — R24) : le correctif ne la laisse pas affichée sur une séance vide',
    J(retrait.boutons) === J([]), J(retrait));
  await pg.evaluate(AJOUTER('Rowing Barre'));
  const reajout = await pg.evaluate(BARRE);
  t('B-COR22 COR-01f ré-ajouter un exercice après ce retrait rend la barre (deux boutons)', J(reajout.boutons) === DEUX, J(reajout));

  /* remplacement d'un exercice : la barre reste */
  await pg.evaluate(`(async () => { _replaceExInWorkout('Squat à la Barre'); await new Promise((r) => setTimeout(r, 450)); return true; })()`);
  const remplace = await pg.evaluate(BARRE);
  t('B-COR22 COR-01g le REMPLACEMENT d\'un exercice garde la barre cardio (deux boutons, visibles)', J(remplace.boutons) === DEUX && remplace.visibles === true, J(remplace));

  /* vidage de la séance (« Vider ») : la séance reste ouverte, la barre se vide ; puis nouvel ajout */
  await pg.evaluate(`(async () => { clearAllEx(); await new Promise((r) => setTimeout(r, 200)); return true; })()`);
  await pg.evaluate(OK);
  const vidage = await pg.evaluate(BARRE);
  await pg.evaluate(AJOUTER('Curl Barre'));
  const apresVidage = await pg.evaluate(BARRE);
  t('B-COR22 COR-01h vidage de la séance : la barre se vide, puis le 1ᵉʳ exercice ajouté la redessine (deux boutons) — sans détour par un autre écran',
    J(vidage.boutons) === J([]) && J(apresVidage.boutons) === DEUX, J({ vidage, apresVidage }));

  /* navigation : Accueil / Progrès / Nutrition / Coach / Profil puis retour à la Séance */
  const nav = [];
  for (const ecran of ['home', 'progress', 'nutrition', 'coach', 'setup']) {
    await pg.evaluate(`(async () => { goScreen(${J(ecran)}); await new Promise((r) => setTimeout(r, 250)); goScreen('log'); await new Promise((r) => setTimeout(r, 350)); return true; })()`);
    nav.push(((await pg.evaluate(BARRE)).boutons || []).join('+'));
  }
  t('B-COR22 COR-01i après un aller-retour par Accueil, Progrès, Nutrition, Coach et Profil, la barre est toujours là (deux boutons, à chaque retour)',
    nav.every((x) => x === 'avant+apres'), J(nav));

  /* programme : un jour de programme chargé donne la barre sans changer d'écran */
  await pg.evaluate(`(async () => { S.wkt = null; S.sessions = []; const SR = () => [{ kg: 60, reps: 8, type: 'N' }, { kg: 60, reps: 8, type: 'N' }, { kg: 60, reps: 8, type: 'N' }]; S.programmes = [{ name: 'Prog COR22', days: [{ label: 'Jour A', exs: [{ name: 'Squat à la Barre', sets: SR() }, { name: 'Développé Couché', sets: SR() }] }] }]; persist(); goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 300)); try { loadProgDay(0, 0); } catch (e) { window.__e = String(e); } await new Promise((r) => setTimeout(r, 600)); return true; })()`);
  const prog = await pg.evaluate(`(() => { const o = ${BARRE}; return { barre: o, exs: (S.wkt && S.wkt.exs || []).length }; })()`);
  t('B-COR22 COR-01j séance PROGRAMMÉE : le jour chargé (2 exercices) affiche la barre cardio avant / après sans changer d\'écran',
    prog.exs === 2 && J(prog.barre.boutons) === DEUX, J(prog));

  /* reprise après fermeture : l'app rouverte avec une séance en cours dessine la barre */
  await pg.evaluate(`persist()`);
  await pg.reload(); await attendre(pg, 1500);
  const reprise = await pg.evaluate(`(async () => { goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 400)); const o = ${BARRE}; return { barre: o, exs: (S.wkt && S.wkt.exs || []).length }; })()`);
  t('B-COR22 COR-01k reprise : l\'app rouverte avec une séance en cours (2 exercices) redessine la barre cardio',
    reprise.exs === 2 && J(reprise.barre.boutons) === DEUX, J(reprise));

  t('B-COR22 COR-01z aucune erreur JavaScript pendant ces parcours', X.erreurs.length === 0, J(X.erreurs));
  await X.cx.close();
  });

  await section('COR-02', async () => {
  /* ═══════════ COR-02 — cohérence calorique de la feuille cardio (T1-A2) ═══════════
     Parcours de MICHEL (22/12) : tuile Cardio · Tapis · Modéré · 20 min · fermer · « Modifier » · 25 min → « 183 kcal » dans le résumé contre « 147 » dans l'estimation. Les ZONES lues sont toutes celles que la feuille montre : le résumé du titre, le badge du volet,
     « Estimation FT », « Retenu » ; puis la valeur ENREGISTRÉE et le détail d'historique. L'attendu est calculé ICI, à la main, d'après la table de MET (jamais en rappelant la fonction qui affiche). */
  const Y = await ouvrir(b, PORT, '__cor22b');
  const py = Y.pg;
  const attendu = (t_, i_, d_) => py.evaluate(`Math.round(CARDIO_MET[${J(t_)}][${J(i_)}] * (S.bw > 0 ? S.bw : 80) * ${d_} / 60)`);
  const ZONES = `(() => { const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
    const f = document.getElementById('log-cardio'); const txt = norm(f ? f.innerText : '');
    const res = document.getElementById('cardio-summary'); const rt = norm(res ? res.textContent : '');
    const row = f ? f.querySelector('div[style*="align-items:baseline"]') : null; const bt = norm(row ? row.innerText : '');
    const premier = (re, s) => { const m = re.exec(s); return m ? +m[1] : null; };
    return { resume: premier(/~\\s*(\\d+)\\s*kcal/, rt), badge: premier(/(?:~\\s*)?(\\d+)\\s*kcal/, bt), est: premier(/Estimation FT ≈ (\\d+) kcal/, txt), ret: premier(/Retenu (\\d+) kcal/, txt),
      duree: (() => { const i = f ? f.querySelector('input[oninput*="duration"]') : null; return i ? i.value : null; })(), focus: (() => { const a = document.activeElement; return !!(a && a.getAttribute && /duration/.test(a.getAttribute('oninput') || '')); })() }; })()`;
  const ouvrirSeul = async () => { await py.evaluate(`(async () => { S.wkt = null; S.sessions = []; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 350)); return true; })()`);
    await py.locator('#la-cardio').click({ timeout: 3000 }); await attendre(py, 400); };
  const choisir = async (txt) => { await py.locator('#log-cardio button', { hasText: new RegExp('^' + txt + '$', 'i') }).first().click({ timeout: 2500 }); await attendre(py, 150); };
  const duree = async (n) => { await py.locator('#log-cardio input[oninput*="duration"]').first().fill(String(n)); await attendre(py, 250); };
  const tout = (z, v) => z.resume === v && z.badge === v && z.est === v && z.ret === v;

  /* ① le parcours EXACT de Michel */
  await ouvrirSeul(); await choisir('Tapis'); await choisir('Modéré'); await duree(20);
  const e25 = await attendu('tapis', 'modere', 25);
  const z20 = await py.evaluate(ZONES);
  await py.evaluate(`closeCardioSheet()`); await attendre(py, 300);
  await py.locator('#log-cardio-bar [data-cardio-m="seul"]').click({ timeout: 3000 }); await attendre(py, 400);   // « Modifier »
  await duree(25);
  const z25 = await py.evaluate(ZONES);
  t('B-COR22 COR-02a ⭐⭐⭐ PARCOURS DE MICHEL (tapis, modéré, 20 min → « Modifier » → 25 min) : le résumé, le badge, « Estimation FT » et « Retenu » disent TOUS la même valeur, celle de 25 min (attendu calculé à la main d\'après la table de MET) — avant : 183 contre 147',
    z20.resume === (await attendu('tapis', 'modere', 20)) && tout(z25, e25), J({ z20, z25, e25 }));

  /* ② l'intensité et le type, puis la durée */
  await choisir('Intense'); const zi = await py.evaluate(ZONES); const ei = await attendu('tapis', 'intense', 25);
  await duree(40); const zi2 = await py.evaluate(ZONES); const ei2 = await attendu('tapis', 'intense', 40);
  await choisir('Vélo'); await duree(30); const zv = await py.evaluate(ZONES); const ev = await attendu('velo', 'intense', 30);
  t('B-COR22 COR-02b ⭐⭐ intensité PUIS durée, activité PUIS durée : à chaque étape toutes les zones suivent (intense 25 → intense 40 → vélo intense 30)',
    tout(zi, ei) && tout(zi2, ei2) && tout(zv, ev), J({ zi, ei, zi2, ei2, zv, ev }));

  /* ③ la valeur de la montre : elle REMPLACE l'estimation (résumé, badge, retenu) ; l'estimation, elle, suit la durée */
  const montre = async (v) => { const i = py.locator('#log-cardio .kcal-ed input').first(); try { await i.fill(v, { timeout: 2500 }); await i.blur({ timeout: 2500 }); } catch (e) { /* éditeur absent : le témoin le dira, jamais un plantage */ } await attendre(py, 350); };
  await montre('300');
  await duree(45); const zm = await py.evaluate(ZONES); const em = await attendu('velo', 'intense', 45);
  t('B-COR22 COR-02c ⭐⭐⭐ avec une valeur de montre de 300 kcal, puis la durée changée à 45 min : le résumé, le badge et « Retenu » restent à 300 (la montre remplace l\'estimation) et « Estimation FT » passe à la valeur de 45 min — avant : elle restait figée à l\'ancienne durée',
    zm.resume === 300 && zm.badge === 300 && zm.ret === 300 && zm.est === em, J({ zm, em }));
  await montre('');
  const zr = await py.evaluate(ZONES);
  t('B-COR22 COR-02d valeur de montre effacée : retour à l\'estimation de 45 min dans TOUTES les zones', tout(zr, em), J({ zr, em }));

  /* ④ la frappe chiffre par chiffre garde le focus et ne perd rien (la zone remplacée est HORS du champ de durée) ; la durée vide retire l'éditeur, la retaper le fait réapparaître */
  const champ = py.locator('#log-cardio input[oninput*="duration"]').first();
  await champ.fill(''); await attendre(py, 200);
  const zvide = await py.evaluate(ZONES + `.ret === null`);
  await champ.click(); await py.keyboard.type('2'); await attendre(py, 150); const f1 = await py.evaluate(ZONES);
  await py.keyboard.type('5'); await attendre(py, 150); const f2 = await py.evaluate(ZONES); const ef2 = await attendu('velo', 'intense', 25);
  t('B-COR22 COR-02e ⭐⭐ durée vidée : plus d\'éditeur de calories ; retapée chiffre par chiffre (« 2 » puis « 5 »), le focus reste dans le champ à chaque frappe, rien n\'est perdu, et l\'estimation de 25 min apparaît dans toutes les zones',
    zvide === true && f1.focus === true && f1.duree === '2' && f2.focus === true && f2.duree === '25' && tout(f2, ef2), J({ zvide, f1, f2, ef2 }));

  /* ⑤ la valeur ENREGISTRÉE et le détail d'historique */
  await py.locator('#cardio-save-btn').click({ timeout: 2500 }); await attendre(py, 1100);
  const sauve = await py.evaluate(`(() => { const s = S.sessions[0] || {}; return { n: S.sessions.length, calories: s.calories, total: s.calData && s.calData.total, est: s.cardio && s.cardio.kcalEst, duree: s.cardio && s.cardio.duration, id: s.ts || s.id }; })()`);
  t('B-COR22 COR-02f ⭐⭐ la séance cardio ENREGISTRÉE porte la valeur affichée (vélo intense 25 min) : calories, total des calories et estimation figée du bloc sont identiques',
    sauve.n === 1 && sauve.duree === 25 && sauve.calories === ef2 && sauve.total === ef2 && sauve.est === ef2, J({ sauve, ef2 }));
  await py.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  await py.evaluate(`(async () => { goScreen('progress'); await new Promise((r) => setTimeout(r, 300)); openSessDetail(${J(sauve.id)}); await new Promise((r) => setTimeout(r, 600)); return true; })()`);
  const detail = await py.evaluate(`(() => { const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim(); const el = document.getElementById('sd-content') || document.querySelector('#ov-sess .modal') || document.body; const txt = norm(el.innerText);
    const p = (re) => { const m = re.exec(txt); return m ? +m[1] : null; }; return { total: p(/~(\\d+) kcal au total/), est: p(/Estimation FT ≈ (\\d+) kcal/), ret: p(/Retenu (\\d+) kcal/) }; })()`);
  t('B-COR22 COR-02g le détail d\'historique de cette séance dit la même chose : total, « Estimation FT » et « Retenu » = la valeur enregistrée', detail.total === ef2 && detail.est === ef2 && detail.ret === ef2, J({ detail, ef2 }));
  /* modification depuis l'historique : la durée change, toutes les zones du détail suivent (ce chemin redessine déjà : garde de non-régression) */
  await py.evaluate(`(async () => { const i = document.querySelector(${J('input[onchange*="duration"][onchange*="\'apres\'"]')}); if (i) { i.value = '35'; i.dispatchEvent(new Event('change', { bubbles: true })); } await new Promise((r) => setTimeout(r, 400)); return true; })()`);
  const detail2 = await py.evaluate(`(() => { const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim(); const el = document.getElementById('sd-content') || document.querySelector('#ov-sess .modal') || document.body; const txt = norm(el.innerText);
    const p = (re) => { const m = re.exec(txt); return m ? +m[1] : null; }; return { total: p(/~(\\d+) kcal au total/), est: p(/Estimation FT ≈ (\\d+) kcal/), ret: p(/Retenu (\\d+) kcal/) }; })()`);
  const ev35 = await attendu('velo', 'intense', 35);
  t('B-COR22 COR-02h modification de la durée DEPUIS L\'HISTORIQUE (25 → 35 min) : total, « Estimation FT » et « Retenu » du détail passent à la valeur de 35 min', detail2.total === ev35 && detail2.est === ev35 && detail2.ret === ev35, J({ detail2, ev35 }));

  /* ⑥ cardio dans une séance de MUSCULATION (« avant » 10 min + « après » 15 → 20 min) : le total du résumé est la somme, l'éditeur du moment ouvert suit sa durée */
  await py.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  await py.evaluate(`(async () => { S.sessions = []; S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 900000, exs: [{ name: 'Squat à la Barre', sets: [{ kg: 60, reps: 8, type: 'N', done: true, at: 90 }] }] }; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 450)); return true; })()`);
  await py.locator('#log-cardio-bar [data-cardio-m="avant"]').click({ timeout: 3000 }); await attendre(py, 350);
  await choisir('Tapis'); await choisir('Modéré'); await duree(10);
  await py.evaluate(`closeCardioSheet()`); await attendre(py, 250);
  await py.locator('#log-cardio-bar [data-cardio-m="apres"]').click({ timeout: 3000 }); await attendre(py, 350);
  await choisir('Tapis'); await choisir('Modéré'); await duree(15); await duree(20);
  const zma = await py.evaluate(ZONES); const ea = await attendu('tapis', 'modere', 20), eb = await attendu('tapis', 'modere', 10);
  t('B-COR22 COR-02i ⭐⭐ séance de musculation, cardio « avant » 10 min + « après » 15 → 20 min : le résumé du titre est la SOMME des deux moments, « Estimation FT » et « Retenu » du moment ouvert sont ceux de 20 min — avant : le détail restait à la valeur de 15 min',
    zma.resume === ea + eb && zma.est === ea && zma.ret === ea && zma.badge === ea, J({ zma, ea, eb }));

  t('B-COR22 COR-02z aucune erreur JavaScript pendant ces parcours', Y.erreurs.length === 0, J(Y.erreurs));
  await Y.cx.close();
  });

  await section('COR-03', async () => {
  /* ═══════════ COR-03 — sélection complète au toucher des champs durée et calories de montre (T1-A3) ═══════════
     Le geste est celui des charges (`_peSel`, ft-v1278) : toucher le champ SÉLECTIONNE sa valeur, la frappe suivante la REMPLACE ; ⛔ puis les frappes suivantes S'AJOUTENT (A09 : la sélection ne se rejoue pas à chaque chiffre — « 4 » puis « 5 » = « 45 »).
     NE COUVRE PAS : le geste réel d'un iPhone (long appui, loupe, clavier) — Chromium ne prouve pas ce que WebKit fait de `select()` ; à vérifier à la recette sur le clone. */
  const Z = await ouvrir(b, PORT, '__cor22c');
  const pz = Z.pg;
  /* `focus()` et non `tap()` : Chromium replace le curseur à la levée du doigt (le défaut que le 2ᵉ `select()` du geste corrige sur iPhone) — ce que WebKit en fait ne se prouve pas ici, voir la limite en tête de section */
  const taper = async (loc, chiffres) => { try { await loc.focus({ timeout: 2500 }); await attendre(pz, 120); for (const c of chiffres) { await pz.keyboard.type(c); await attendre(pz, 40); } } catch (e) { /* champ absent : le témoin le dira, jamais un plantage */ } await attendre(pz, 150); };
  await pz.evaluate(`(async () => { S.wkt = null; S.sessions = []; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 350)); return true; })()`);
  await pz.locator('#la-cardio').click({ timeout: 3000 }); await attendre(pz, 400);
  await pz.locator('#log-cardio button', { hasText: /^Tapis$/ }).first().click(); await pz.locator('#log-cardio button', { hasText: /^Modéré$/ }).first().click();
  await pz.locator('#log-cardio input[oninput*="duration"]').first().fill('20'); await attendre(pz, 250);
  const dur = pz.locator('#log-cardio input[oninput*="duration"]').first();
  await dur.blur(); await attendre(pz, 150);   // `fill` laisse le focus dans le champ : on le quitte pour que le toucher SUIVANT soit un vrai « focus »
  await taper(dur, '45');
  const v45 = await pz.evaluate(`document.querySelector('#log-cardio input[oninput*="duration"]').value`);
  t('B-COR22 COR-03a ⭐⭐⭐ DURÉE : toucher le champ (20 min) sélectionne tout — taper « 4 » puis « 5 » donne « 45 » (la valeur est REMPLACÉE par le 1ᵉʳ chiffre, le 2ᵉ s\'AJOUTE : pas de « 2045 », pas de « 5 »)',
    v45 === '45', J({ v45 }));
  await pz.locator('#log-cardio .kcal-ed input').first().fill('300'); await pz.locator('#log-cardio .kcal-ed input').first().blur(); await attendre(pz, 350);
  const champM = pz.locator('#log-cardio .kcal-ed input').first();
  await taper(champM, '250'); await champM.blur(); await attendre(pz, 350);
  const vm = await pz.evaluate(`({ champ: document.querySelector('#log-cardio .kcal-ed input').value, retenu: S.wkt.cardio.kcalMan })`);
  t('B-COR22 COR-03b ⭐⭐⭐ CALORIES DE MONTRE : toucher le champ (300) sélectionne tout — taper « 250 » donne « 250 » enregistré (pas « 300250 »)', vm.champ === '250' && vm.retenu === 250, J(vm));
  /* une saisie EN COURS n'est jamais perdue : un champ touché sans rien taper garde sa valeur, et la sortie du champ n'écrit rien de plus */
  const avant = await pz.evaluate(`JSON.stringify(S.wkt.cardio)`);
  await champM.tap({ timeout: 2500 }); await attendre(pz, 150); await champM.blur(); await attendre(pz, 250); await dur.tap({ timeout: 2500 }); await attendre(pz, 150); await dur.blur(); await attendre(pz, 250);
  const apres = await pz.evaluate(`JSON.stringify(S.wkt.cardio)`);
  t('B-COR22 COR-03c ⭐⭐ ZÉRO PERTE : toucher puis quitter les deux champs sans rien taper ne change AUCUNE donnée du cardio (durée, intensité, calories de montre, estimation) — la sélection n\'écrit rien', avant === apres, J({ avant, apres }));
  /* depuis l'HISTORIQUE : la durée d'un cardio enregistré */
  await pz.locator('#cardio-save-btn').click({ timeout: 2500 }); await attendre(pz, 1100);
  const id = await pz.evaluate(`(S.sessions[0] || {}).ts || (S.sessions[0] || {}).id`);
  await pz.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  await pz.evaluate(`(async () => { goScreen('progress'); await new Promise((r) => setTimeout(r, 300)); openSessDetail(${J(id)}); await new Promise((r) => setTimeout(r, 600)); return true; })()`);
  const hist = pz.locator(`input[onchange*="duration"][onchange*="'apres'"]`).first();
  await taper(hist, '30'); try { await hist.blur({ timeout: 1500 }); } catch (e) {} await attendre(pz, 450);
  const h30 = await pz.evaluate(`(() => { const s = S.sessions.find((x) => (x.ts || x.id) === ${J(id)}); const i = document.querySelector('input[onchange*="duration"][onchange*="\\'apres\\'"]'); return { champ: i ? i.value : null, modifie: !!(s && s.cardio && s.cardio.duration) }; })()`);
  t('B-COR22 COR-03d DEPUIS L\'HISTORIQUE : toucher la durée du cardio enregistré (45 min) sélectionne tout — taper « 30 » donne « 30 » dans le champ du détail (pas « 4530 »)', h30.champ === '30', J(h30));
  t('B-COR22 COR-03z aucune erreur JavaScript pendant ces parcours', Z.erreurs.length === 0, J(Z.erreurs));
  await Z.cx.close();
  });

  await section('COR-04', async () => {
  /* ═══════════ COR-04 — PDC, lest et assistance : le montant est INTÉGRALEMENT visible (T9) ═══════════
     Recette de Michel : « valeurs saisies mais masquées après fermeture du clavier » (la mention « PDC+ » sans le nombre). Mesuré : à 16 px (focus, B5-Z1) « PDC+10 » fait 61 px pour un champ de 50 px ; « PDC+12.5 » déborde DÉJÀ à 12 px en production.
     ⛔ CONTRAINTES : 16 px au focus CONSERVÉS (protection contre le zoom iOS) · aucune modification de la valeur STOCKÉE ni de sa précision · le bouton central « + » ne bouge pas (règle d'or n°9).
     NE COUVRE PAS : le clavier d'un vrai iPhone (focus qui reste après sa fermeture : hypothèse cohérente, non mesurable en Chromium) ni le rendu WebKit — recette iPhone sur le clone. */
  const HISTO_PDC = `(() => { const d = new Date(Date.now() - 3 * 864e5); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const sets = (l) => l.map((x) => Object.assign({ kg: 0, done: true }, x));
    S.sessions = [{ id: 5, ts: Date.now() - 3 * 864e5, date: iso, synced: true, uniConv: 1, volume: 1, exs: [
      { name: 'Tractions (Pull-up)', sets: sets([{ pdc: 12.5, reps: 10, type: 'É', rir: 2 }, { pdc: -20, reps: 12, type: 'X' }, { pdc: 12.5, reps: 10, type: 'N', rir: 2 }, { pdc: 100, reps: 8, type: 'N', rir: 1 }, { pdc: -112.5, reps: 12, type: 'N', rir: 1 }, { pdc: 0, reps: 15, type: 'N', rir: 3 }]) },
      { name: 'Dips', sets: sets([{ pdc: 10, reps: 12, type: 'N' }, { pdc: -20, reps: 12, type: 'X' }]) },
      { name: 'Développé Couché', sets: [{ kg: 142.5, reps: 10, type: 'N', done: true, rir: 2 }] }] }]; })()`;
  const SEANCE_PDC = `(() => { const s = (l) => l.map((x) => Object.assign({ reps: 8, type: 'N', done: false }, x));
    S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 600000, exs: [
      { name: 'Tractions (Pull-up)', sets: s([12.5, -20, -112.5, 0, 100, 2.25].map((p, i) => Object.assign({ kg: 0, pdc: p }, i === 4 ? { reps: 100 } : (i === 5 ? { reps: 15 } : {})))) },
      { name: 'Dips', sets: s([{ kg: 10 }, { kg: 12.5 }]) },
      { name: 'Développé Couché', sets: s([{ kg: 142.5 }]) },
      { name: 'Traction', dropset: { pct: 20, direction: 'down', paliers: 2 }, sets: s([{ kg: 0, pdc: 10 }, { kg: 0, pdc: 12.5, type: 'D' }, { kg: 0, pdc: -20, type: 'D' }]) }] }; })()`;
  /* dans la page : la pire intersection du TEXTE de « Précédent » avec une AUTRE cellule de sa ligne (et le débordement de ligne), l'en-tête, la disposition */
  const GEO = `(bi) => { const bloc = document.getElementById('ex-block-' + bi); if (!bloc) return null; let chev = 0, deborde = false, memeLigne = null, repW = null;
    const inter = (a, z) => { const ix = Math.min(a.right, z.right) - Math.max(a.left, z.left), iy = Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top); return (ix > 0.5 && iy > 1) ? ix : 0; };
    const textes = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); const dot = el.querySelector('.sprev-pt'); const dr = dot ? dot.getBoundingClientRect() : null;
      return Array.from(rg.getClientRects()).filter((q) => q.width > 0.5 && q.height > 0.5 && !(dr && Math.abs(q.left - dr.left) < 1 && Math.abs(q.top - dr.top) < 1)); };
    bloc.querySelectorAll('.set-row').forEach((row) => { const sp = row.querySelector('.sprev'), lab = row.querySelector('.ds-lbl');
      const porteur = sp || lab; if (!porteur) return;
      const autres = Array.from(row.children).filter((c) => c !== porteur).map((c) => c.getBoundingClientRect()).filter((q) => q.width > 0.5);
      textes(porteur).forEach((a) => autres.forEach((z) => { chev = Math.max(chev, inter(a, z)); }));
      const rr = row.getBoundingClientRect(); textes(porteur).forEach((a) => { chev = Math.max(chev, a.right - rr.right, rr.left - a.left); });
      if (row.scrollWidth > row.clientWidth + 1) deborde = true;
      if (sp && memeLigne === null) { const rep = row.children[3].getBoundingClientRect(), p = sp.getBoundingClientRect(); memeLigne = Math.abs((p.top + p.height / 2) - (rep.top + rep.height / 2)) < 12; repW = Math.round(rep.width); } });
    const hdr = bloc.querySelector('.sets-hdr'), hb = hdr.querySelector('.sprev-h') || hdr.querySelector('.sprev-hw'); let entete = null;
    if (hb) { const hr = hb.getBoundingClientRect(); entete = { coupe: hb.scrollWidth > hb.clientWidth + 1, sur: Math.max(0, ...Array.from(hdr.children).filter((c) => c !== hb && c !== hb.parentElement).map((c) => inter(hr, c.getBoundingClientRect()))) }; }
    /* les colonnes REPS et KG des lignes restent sous leurs titres */
    const titres = Array.from(hdr.querySelectorAll('span')).filter((x) => /^(Reps|KG)$/.test(x.textContent.trim())), cx = (e) => { const q = e.getBoundingClientRect(); return q.left + q.width / 2; }; let aligne = titres.length === 2;
    bloc.querySelectorAll('.set-row').forEach((row) => { const k = row.querySelector('.ds-lbl') ? 2 : 3, rep = row.children[k], kgc = row.children[k + 1]; if (aligne && rep && kgc && (Math.abs(cx(rep) - cx(titres[0])) > 2 || Math.abs(cx(kgc) - cx(titres[1])) > 2)) aligne = false; });
    const fab = document.querySelector('.nb-plus').getBoundingClientRect();
    return { chev: Math.round(chev), deborde, memeLigne, repW, entete, aligne, classe: bloc.className.indexOf('ex-pdc') >= 0, fab: [Math.round(fab.x * 10) / 10, Math.round(fab.y * 10) / 10] }; }`;
  const W = await ouvrir(b, PORT, '__cor22d');
  const pw = W.pg;
  const MONTANTS = [10, -20, 0, 12.5, -12.5, 100, -112.5, 2.25];
  await pw.evaluate(`(async () => { ${HISTO_PDC}; S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 600000, exs: [
    { name: 'Tractions (Pull-up)', sets: ${J(MONTANTS)}.map((p) => ({ kg: 0, pdc: p, reps: 8, type: 'N', done: false })) },
    { name: 'Développé Couché', sets: [{ kg: 60, reps: 8, type: 'N', done: false }, { kg: 62.5, reps: 8, type: 'N', done: false }] }] };
    _expandedEx = 0; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 600)); return true; })()`);
  const photo = `JSON.stringify(S.wkt.exs.map((e) => e.sets.map((s) => [s.kg, s.pdc, s.reps, s.type, s.done])))`;
  const avantStock = await pw.evaluate(photo);
  const mesurer = (etat) => pw.evaluate(`Array.from(document.querySelectorAll('#ex-block-0 input.sinp-pdc')).map((e, i) => ({ i, v: e.value, police: getComputedStyle(e).fontSize, w: e.clientWidth, sw: e.scrollWidth, coupe: e.scrollWidth > e.clientWidth, etat: ${J(etat)} }))`);
  const repos = await mesurer('repos');
  const nbChamps = repos.length;
  const focus = [];
  for (let i = 0; i < nbChamps; i++) {
    await pw.evaluate(`(() => { const e = document.querySelectorAll('#ex-block-0 input.sinp-pdc')[${i}]; e.focus(); })()`); await attendre(pw, 120);
    focus.push(await pw.evaluate(`(() => { const e = document.activeElement; return { v: e.value, police: getComputedStyle(e).fontSize, w: e.clientWidth, sw: e.scrollWidth, coupe: e.scrollWidth > e.clientWidth }; })()`));
  }
  await pw.evaluate(`document.activeElement && document.activeElement.blur()`); await attendre(pw, 200);
  const apresStock = await pw.evaluate(photo);
  t('B-COR22 COR-04a ⭐⭐⭐ AU REPOS : les 8 montants (PDC+10 · PDC−20 · PDC · PDC+12.5 · PDC−12.5 · PDC+100 · PDC−112.5 · PDC+2.25) tiennent TOUS dans leur champ (aucun texte coupé) — « PDC+12.5 » débordait déjà en production',
    nbChamps === MONTANTS.length && repos.every((x) => x.coupe === false), J(repos.filter((x) => x.coupe)));
  t('B-COR22 COR-04b ⭐⭐⭐ PENDANT LA SAISIE (focus, et un clavier fermé qui laisse le focus) : les 8 montants tiennent TOUS dans leur champ à 16 px (aucun texte coupé) — avant : « PDC+10 » 61 px, « PDC−20 » 63 px, « PDC+12.5 » 74 px pour 50 px',
    focus.length === MONTANTS.length && focus.every((x) => x.coupe === false), J(focus.filter((x) => x.coupe)));
  t('B-COR22 COR-04c ⭐⭐⭐ LA PROTECTION CONTRE LE ZOOM iOS EST CONSERVÉE : 16 px exactement sur les 8 champs, au focus COMME au repos (depuis le 23/12, minimum 16 px partout : le correctif ne rend pas le texte plus petit pour qu\'il tienne)',
    focus.every((x) => x.police === '16px') && repos.every((x) => x.police === '16px'), J({ focus: focus.map((x) => x.police), repos: repos.map((x) => x.police) }));
  t('B-COR22 COR-04d ⭐⭐⭐ ZÉRO PERTE : la valeur STOCKÉE et sa précision ne changent pas (charges, PDC « 12.5 », « −112.5 », « 2.25 », répétitions, types), et le texte affiché est le montant exact',
    avantStock === apresStock && repos.map((x) => x.v).join('|') === ['PDC+10', 'PDC−20', 'PDC', 'PDC+12.5', 'PDC−12.5', 'PDC+100', 'PDC−112.5', 'PDC+2.25'].join('|'), J({ avantStock, apresStock, v: repos.map((x) => x.v) }));
  /* la mise en page : l'en-tête et les lignes restent alignés, rien ne déborde, le « Précédent » reste lisible, les exercices SANS PDC gardent leur largeur */
  const mise = await pw.evaluate(`(() => { const bloc = document.getElementById('ex-block-0'); const hdr = bloc.querySelector('.sets-hdr'); const rows = Array.from(bloc.querySelectorAll('.set-row'));
    const kgH = hdr.querySelectorAll('span')[4].getBoundingClientRect(), kgR = rows.map((r) => r.querySelector('input.sinp-pdc').getBoundingClientRect());
    const alignes = kgR.every((q) => Math.abs((q.left + q.width / 2) - (kgH.left + kgH.width / 2)) <= 1.5);
    const deborde = rows.some((r) => r.scrollWidth > r.clientWidth + 1) || document.getElementById('s-log').scrollWidth > document.getElementById('s-log').clientWidth + 1;
    const prev = rows.map((r) => r.querySelector('.sprev') ? Math.round(r.querySelector('.sprev').getBoundingClientRect().width) : null);
    return { alignes, deborde, prevMin: Math.min.apply(null, prev.filter((x) => x != null)) }; })()`);
  mise.histo = await pw.evaluate(`(${GEO})(0)`);
  mise.largeurKgSansPdc = await pw.evaluate(`(async () => { _expandedEx = 1; renderExBlocks(); await new Promise((r) => setTimeout(r, 400)); const b2 = document.getElementById('ex-block-1'); const kg2 = b2 ? b2.querySelector('input.sinp[inputmode="decimal"]') : null; return kg2 ? Math.round(kg2.getBoundingClientRect().width) : null; })()`);
  t('B-COR22 COR-04e ⭐⭐ MISE EN PAGE : la colonne KG de l\'en-tête et celle des lignes restent alignées, aucune ligne ne déborde de l\'écran, la colonne « Précédent » garde au moins 60 px, son TEXTE (historique PDC+12.5 et PDC+100) ne passe sur aucun champ, et un exercice SANS PDC garde sa colonne KG d\'avant (54 px) — mesuré',
    mise.alignes === true && mise.deborde === false && mise.prevMin >= 60 && mise.largeurKgSansPdc === 54 && mise.histo && mise.histo.chev <= 0 && mise.histo.classe === true, J(mise));
  const fabP = await pw.evaluate(`(() => { const r = document.querySelector('.nb-plus').getBoundingClientRect(); return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  t('B-COR22 COR-04f ⭐⭐⭐ RÈGLE D\'OR n°9 — pendant une séance avec des séries au poids du corps, le bouton central « + » est EXACTEMENT à sa place (144,8 ; 792 ; 44 × 44) — mesuré, pas regardé',
    Math.abs(fabP.x - 144.8) < 1 && Math.abs(fabP.y - 792) < 1 && fabP.w === 44 && fabP.h === 44, J(fabP));
  /* ↪️ CONTRE-LECTURE DE N°3 (22/12) : la 1ʳᵉ version du correctif (tout sur une ligne, colonne KG élargie) faisait passer « Précédent » PAR-DESSUS le champ REPS au poids du corps. Le témoin géométrique regarde le TEXTE de « Précédent » (pas la largeur de colonne), à 320 · 360 · 375 · 390 · 430 px,
     avec un HISTORIQUE au poids du corps (le pire mesuré : « 12×PDC−112.5 ·1r », un marqueur X) — un banc sans historique ne voit rien (colonne « — »). */
  const LARGEURS = [320, 360, 375, 390, 430];
  const R = {};
  for (const L of LARGEURS) {
    await pw.setViewportSize({ width: L, height: 844 });
    await pw.evaluate(`(async () => { ${HISTO_PDC}; S.wkt = null; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 250)); return true; })()`);
    const fabVide = await pw.evaluate(`(() => { const f = document.querySelector('.nb-plus').getBoundingClientRect(); return [Math.round(f.x * 10) / 10, Math.round(f.y * 10) / 10]; })()`);
    await pw.evaluate(`(async () => { ${SEANCE_PDC}; _expandedEx = 0; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 400)); if (document.fonts) await document.fonts.ready; return true; })()`);
    const bloc = async (bi) => pw.evaluate(`(async () => { _expandedEx = ${bi}; renderExBlocks(); await new Promise((r) => setTimeout(r, 200)); return (${GEO})(${bi}); })()`);
    const pdc = await bloc(0), histo = await bloc(1), kg = await bloc(2), drop = await bloc(3);
    const amt = await pw.evaluate(`(async () => { _expandedEx = 0; renderExBlocks(); await new Promise((r) => setTimeout(r, 200)); const coupe = []; const tous = () => Array.from(document.querySelectorAll('#ex-block-0 input.sinp-pdc'));
      tous().forEach((e) => { if (e.scrollWidth > e.clientWidth) coupe.push('repos ' + e.value); });
      const n = tous().length; for (let i = 0; i < n; i++) { const e = tous()[i]; e.focus(); await new Promise((r) => setTimeout(r, 40)); if (getComputedStyle(e).fontSize !== '16px') coupe.push('police ' + e.value); if (e.scrollWidth > e.clientWidth) coupe.push('focus ' + e.value); e.blur(); }
      return { n, coupe }; })()`);
    const gros = await pw.evaluate(`(async () => { S.a11y = true; _applyA11y(); _expandedEx = 0; renderExBlocks(); await new Promise((r) => setTimeout(r, 250)); const g = (${GEO})(0); const coupe = [];
      const champs = Array.from(document.querySelectorAll('#ex-block-0 input.sinp'));
      champs.forEach((e) => { if (e.scrollWidth > e.clientWidth) coupe.push('repos ' + e.value); });
      for (const e of Array.from(document.querySelectorAll('#ex-block-0 input.sinp-pdc'))) { e.focus(); await new Promise((r) => setTimeout(r, 30)); if (e.scrollWidth > e.clientWidth) coupe.push('focus ' + e.value); e.blur(); }
      const police = getComputedStyle(document.querySelector('#ex-block-0 input.sinp-pdc')).fontSize; S.a11y = false; _applyA11y(); return { g, coupe, police, n: champs.length }; })()`);
    R[L] = { pdc, histo, kg, drop, amt, fabVide, gros };
  }
  await pw.setViewportSize({ width: 390, height: 844 });
  const vues = LARGEURS.map((l) => R[l]);
  const resume = (f) => J(Object.fromEntries(LARGEURS.map((l) => [l, f(R[l])])));
  t('B-COR22 COR-04g ⭐⭐⭐ AU POIDS DU CORPS, à 320 · 360 · 375 · 390 · 430 px : le TEXTE de « Précédent » (historique « 12×PDC−112.5 ·1r », marqueur X) ne passe par-dessus AUCUN champ et aucune ligne ne déborde — avant : 50 à 122 px sur le champ REPS',
    vues.every((v) => v.pdc && v.pdc.classe === true && v.pdc.chev <= 0 && v.pdc.deborde === false && v.pdc.aligne === true), resume((v) => v.pdc && [v.pdc.chev, v.pdc.deborde, v.pdc.classe, v.pdc.aligne]));
  t('B-COR22 COR-04h ⭐⭐ à ces cinq largeurs, l\'en-tête « Précédent ▾ » n\'est ni tronqué ni posé sur une autre colonne', vues.every((v) => v.pdc && v.pdc.entete && v.pdc.entete.coupe === false && v.pdc.entete.sur === 0), resume((v) => v.pdc && v.pdc.entete));
  t('B-COR22 COR-04i ⭐⭐⭐ à ces cinq largeurs, les 6 montants restent ENTIERS dans leur champ, au repos et au focus à 16 px (les trois exigences tiennent ensemble)', vues.every((v) => v.amt.n === 6 && v.amt.coupe.length === 0), resume((v) => v.amt.coupe.slice(0, 4)));
  t('B-COR22 COR-04j ⭐⭐⭐ RÈGLE D\'OR n°9 — à chaque largeur, le bouton central « + » est au MÊME endroit avec la séance au poids du corps qu\'avec l\'écran vide', vues.every((v) => v.pdc && J(v.pdc.fab) === J(v.fabVide)), resume((v) => v.pdc && [v.fabVide, v.pdc.fab]));
  t('B-COR22 COR-04k ⛔ un exercice en KILOS (historique « 10×142.5 ») garde sa ligne unique (Précédent à côté des champs, pas de gabarit du poids du corps) : la disposition ne s\'étend pas à toute la séance', vues.every((v) => v.kg && v.kg.classe === false && v.kg.memeLigne === true && v.kg.repW === 50), resume((v) => v.kg && [v.kg.classe, v.kg.memeLigne, v.kg.repW]));
  t('B-COR22 COR-04l ⭐⭐ séries du jour en KILOS mais « Précédent » au poids du corps : la même disposition s\'applique, aucun chevauchement', vues.every((v) => v.histo && v.histo.classe === true && v.histo.chev <= 0 && v.histo.deborde === false), resume((v) => v.histo && [v.histo.classe, v.histo.chev]));
  t('B-COR22 COR-04m DROPSET au poids du corps : ni le libellé du palier ni « Précédent » ne passent sur un champ, aucune ligne ne déborde, REPS et KG restent sous leurs titres', vues.every((v) => v.drop && v.drop.chev <= 0 && v.drop.deborde === false && v.drop.aligne === true), resume((v) => v.drop && [v.drop.chev, v.drop.deborde, v.drop.aligne]));
  t('B-COR22 COR-04n ⭐⭐ « GRANDS CARACTÈRES » (champs à 19 px), aux cinq largeurs : tous les montants (PDC+12.5 · −20 · −112.5 · +100 · +2.25) et les répétitions (100, 15) restent entiers au repos et au focus, « Précédent » ne passe sur aucun champ, l\'en-tête reste entier, le bouton « + » ne bouge pas — avant : 88 à 96 px demandés pour 82 disponibles',
    vues.every((v) => v.gros.police === '19px' && v.gros.n === 12 && v.gros.coupe.length === 0 && v.gros.g.chev <= 0 && v.gros.g.deborde === false && v.gros.g.entete.coupe === false && J(v.gros.g.fab) === J(v.fabVide)), resume((v) => [v.gros.police, v.gros.n, v.gros.coupe.slice(0, 3), v.gros.g.chev]));
  t('B-COR22 COR-04z aucune erreur JavaScript pendant ces parcours', W.erreurs.length === 0, J(W.erreurs));
  await W.cx.close();
  });

  await section('COR-05', async () => {
  /* ═══════════ COR-05 — aucun échauffement imposé (D-205, T12) : séance libre, programmes, import, Milo, remplacement, types, saisies ═══════════
     Décision de Michel (22/12) : « aucun échauffement ajouté arbitrairement, mais conservation des échauffements explicitement prévus (utilisateur, programme importé, Milo) » ; exception : la montée en charge de sécurité de Milo. Aucune réécriture rétroactive.
     NE COUVRE PAS : ce que Milo DÉCIDE de prescrire (réponse du modèle) ; l'import PDF réel (la lecture du document) — le chemin testé ici est le CHARGEMENT d'un jour de programme qui porte des séries « É » écrites. */
  const V = await ouvrir(b, PORT, '__cor22e');
  const pv = V.pg;
  const DC = 'Développé Couché', SQ = 'Squat à la Barre', NEUF = 'Exercice fictif COR22';
  const SEANCE = (id, jours, exs) => `({ id: ${id}, ts: Date.now() - ${jours} * 864e5, date: (() => { const d = new Date(Date.now() - ${jours} * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(), exs: ${J(exs)}, volume: 1, synced: true, uniConv: 1 })`;
  const S3 = (kg, reps, type) => [0, 1, 2].map(() => ({ kg, reps, type: type || 'N', done: true }));
  const raz = (hist) => pv.evaluate(`(async () => { S.sessions = [${hist.join(',')}]; S.programmes = []; S.prs = {}; S.wkt = null; _expandedEx = null; _exPickerMode = 'workout'; persist(); goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 300)); return true; })()`);
  const lu = (i) => pv.evaluate(`(() => { const e = S.wkt && S.wkt.exs[${i || 0}]; return e ? { t: e.sets.map((s) => s.type).join(','), kg: e.sets.map((s) => s.kg).join(','), reps: e.sets.map((s) => s.reps).join(',') } : null; })()`);
  const ajouter = (nom) => pv.evaluate(AJOUTER(nom));
  const appui = (ei, si) => pv.evaluate(`cycleType(${ei}, ${si})`);

  await raz([SEANCE(1, 3, [{ name: DC, sets: S3(60, 10) }])]);
  await ajouter(DC);
  const a = await lu(0);
  t('B-COR22 COR-05a ⭐⭐⭐ PARCOURS DE MICHEL — développé couché avec un précédent de 10 × 60 : l\'ajout donne TROIS séries de travail (N N N) qui reprennent 10 × 60 ; aucune série « É » ajoutée, aucune série à 5 répétitions sans charge',
    a && a.t === 'N,N,N' && a.kg === '60,60,60' && a.reps === '10,10,10', J(a));

  await raz([SEANCE(2, 3, [{ name: DC, sets: [{ kg: 40, reps: 8, type: 'É', done: true }].concat(S3(60, 10)) }])]);
  await ajouter(DC);
  const h = await lu(0);
  t('B-COR22 COR-05b ⭐⭐ un échauffement de la DERNIÈRE FOIS n\'est pas rejoué d\'office : l\'ajout donne trois séries de travail à 10 × 60 (jamais le 40 × 8 de l\'échauffement comme série de travail)',
    h && h.t === 'N,N,N' && h.kg === '60,60,60' && h.reps === '10,10,10', J(h));
  await appui(0, 0);
  const h1 = await lu(0);
  await appui(0, 0); await appui(0, 0);
  const h2 = await lu(0);
  t('B-COR22 COR-05c ⭐⭐⭐ la personne passe la 1ʳᵉ série en ÉCHAUFFEMENT (N → É) : les valeurs suivent la référence d\'échauffement enregistrée (8 × 40) ; et retour à une série de travail (É → X → N) : 10 × 60 — les valeurs automatiques sont cohérentes avec le type dans les DEUX sens',
    h1 && h1.t === 'É,N,N' && h1.kg === '40,60,60' && h1.reps === '8,10,10' && h2.t === 'N,N,N' && h2.kg === '60,60,60' && h2.reps === '10,10,10', J({ h1, h2 }));

  await raz([]);
  await ajouter(NEUF);
  const n = await lu(0);
  t('B-COR22 COR-05d un exercice jamais fait : trois séries de travail, 5 répétitions de départ et charge INCONNUE (`null`), jamais un nombre inventé ni un zéro', n && n.t === 'N,N,N' && n.kg === ',,' && n.reps === '5,5,5', J(n));
  await appui(0, 0); await appui(0, 0); await appui(0, 0);
  const n2 = await lu(0);
  t('B-COR22 COR-05e sans aucune donnée admissible, les changements de type (N → É → X → N) n\'inventent rien : charges toujours inconnues, répétitions de départ', n2 && n2.t === 'N,N,N' && n2.kg === ',,' && n2.reps === '5,5,5', J(n2));
  await pv.evaluate(`addSet(0)`); const n3 = await lu(0);
  t('B-COR22 COR-05f « + série » ajoute une série de TRAVAIL (N), jamais un échauffement', n3 && n3.t === 'N,N,N,N', J(n3));

  /* saisies manuelles (dont « 0 ») : jamais écrasées par un changement de type, dans les deux sens */
  await raz([SEANCE(3, 3, [{ name: DC, sets: [{ kg: 40, reps: 8, type: 'É', done: true }].concat(S3(60, 10)) }])]);
  await ajouter(DC);
  await pv.evaluate(`(() => { upSet(0, 0, 'kg', '72.5'); upSet(0, 0, 'reps', '6'); upSet(0, 1, 'kg', '0'); })()`);
  await appui(0, 0); const m1 = await lu(0); await appui(0, 0); await appui(0, 0); const m2 = await lu(0);
  t('B-COR22 COR-05g ⭐⭐⭐ SAISIES MANUELLES : une charge tapée (72,5 · 6 reps) reste intacte en échauffement puis en travail ; un « 0 » tapé reste 0 (une valeur écrite) — aucun écrasement silencieux',
    m1 && m1.kg.split(',')[0] === '72.5' && m1.reps.split(',')[0] === '6' && m1.kg.split(',')[1] === '0' && m2.kg.split(',')[0] === '72.5' && m2.reps.split(',')[0] === '6' && m2.kg.split(',')[1] === '0', J({ m1, m2 }));

  /* programme (créé, importé ou de Milo : même chargement d'un jour) : un « É » ÉCRIT est conservé, un exercice sans « É » n'en reçoit pas, même avec un historique */
  await raz([SEANCE(4, 3, [{ name: DC, sets: [{ kg: 40, reps: 8, type: 'É', done: true }].concat(S3(60, 10)) }, { name: SQ, sets: S3(80, 5) }])]);
  await pv.evaluate(`(async () => { S.programmes = [{ id: 'pcor22', name: 'Prog COR22', prescrit: true, weeks: 0, startDate: '', days: [{ label: 'Jour A', exs: [
      { name: ${J(DC)}, sets: [{ kg: 40, reps: 8, type: 'É' }, { kg: 60, reps: 10, type: 'N' }, { kg: 60, reps: 10, type: 'N' }] },
      { name: ${J(SQ)}, sets: [{ kg: 80, reps: 5, type: 'N' }, { kg: 80, reps: 5, type: 'N' }] } ] }] }]; persist(); S.wkt = null; loadProgDay(0, 0); await new Promise((r) => setTimeout(r, 500)); return true; })()`);
  const p0 = await lu(0), p1 = await lu(1);
  t('B-COR22 COR-05h ⭐⭐⭐ un jour de PROGRAMME (créé, importé ou proposé par Milo) : l\'échauffement ÉCRIT est conservé (É N N, 40 × 8 puis 60 × 10) et l\'exercice écrit sans échauffement n\'en reçoit AUCUN (N N, 80 × 5) malgré un historique',
    p0 && p0.t === 'É,N,N' && p0.kg === '40,60,60' && p1 && p1.t === 'N,N' && p1.kg === '80,80', J({ p0, p1 }));

  /* remplacement : la structure de l'exercice remplacé (celle de la personne) reste ; aucune n'est inventée */
  await raz([SEANCE(5, 3, [{ name: DC, sets: [{ kg: 40, reps: 8, type: 'É', done: true }].concat(S3(60, 10)) }])]);
  const rp = await pv.evaluate(`(() => { S.wkt = { date: today(), exs: [{ name: ${J(SQ)}, sets: [{ kg: 50, reps: 8, type: 'É', done: false }, { kg: 80, reps: 5, type: 'N', done: false }] }, { name: ${J(SQ)}, sets: [{ kg: 80, reps: 5, type: 'N', done: false }, { kg: 80, reps: 5, type: 'N', done: false }] }] }; renderLog();
      _replaceEi = 0; _replaceExInWorkout(${J(DC)}); _replaceEi = 1; _replaceExInWorkout(${J(DC)}); return S.wkt.exs.map((e) => e.sets.map((s) => s.type).join(',')); })()`);
  t('B-COR22 COR-05i REMPLACEMENT : l\'échauffement posé sur l\'exercice remplacé suit le remplaçant (É N) ; un exercice remplacé sans échauffement n\'en reçoit aucun (N N), même si le remplaçant a une dernière fois avec échauffement',
    J(rp) === J(['É,N', 'N,N']), J(rp));

  /* Milo : la montée en charge de sécurité reste (exception écrite à D-205) ; un É prescrit par Milo reste */
  const mo = await pv.evaluate(`(() => { const sess = { exs: [{ name: ${J(SQ)}, sets: [{ kg: 120, reps: 5, type: 'N' }, { kg: 120, reps: 5, type: 'N' }, { kg: 120, reps: 5, type: 'N' }] }] };
      const r = _completerMonteeEnCharge(sess); const e = r.exs[0].sets; return { ajoutes: e.filter((s) => s.type === 'É').length, types: e.map((s) => s.type).join(','), travail: e.filter((s) => s.type === 'N').length }; })()`);
  t('B-COR22 COR-05j ⭐⭐⭐ EXCEPTION ÉCRITE : la montée en charge de SÉCURITÉ que l\'app complète sur un exercice lourd d\'une séance de Milo (3 × 5 à 120 kg) reste en place (séries « É » ajoutées avant les 3 séries de travail) — fonctionnement inchangé',
    mo.ajoutes >= 1 && mo.travail === 3, J(mo));

  /* aucune réécriture rétroactive : une séance en cours, des séances et un programme enregistrés AVANT gardent leur « É » */
  const retro = await pv.evaluate(`(async () => { const s = [${SEANCE(6, 9, [{ name: DC, sets: [{ kg: 40, reps: 8, type: 'É', done: true }] }])}]; S.sessions = s; S.programmes = [{ id: 'pv', name: 'Vieux', days: [{ label: 'A', exs: [{ name: ${J(DC)}, sets: [{ kg: null, reps: 5, type: 'É' }] }] }] }]; S.wkt = { date: today(), exs: [{ name: ${J(DC)}, sets: [{ kg: null, reps: 5, type: 'É', done: false }, { kg: 60, reps: 10, type: 'N', done: false }] }] }; persist();
      const avant = JSON.stringify({ s: S.sessions, p: S.programmes, w: S.wkt }); goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 400)); goScreen('home'); goScreen('log'); await new Promise((r) => setTimeout(r, 300)); return { egal: avant === JSON.stringify({ s: S.sessions, p: S.programmes, w: S.wkt }), t: S.wkt.exs[0].sets[0].type }; })()`);
  t('B-COR22 COR-05k ⛔ AUCUNE RÉÉCRITURE RÉTROACTIVE : une séance en cours créée par une version d\'avant (1ʳᵉ série « É »), une séance enregistrée et un programme gardent leur « É » à l\'octet après affichage et navigation', retro.egal === true && retro.t === 'É', J(retro));
  /* R23 : un texte d'aide qui promet l'ancien comportement redevient un bug. La fiche « Tags de série » disait « Précède automatiquement la 1ère série si tu as un historique ». */
  const aide = await pv.evaluate(`((document.getElementById('ov-type-help') || {}).textContent || '').replace(/\\s+/g, ' ')`);
  t('B-COR22 COR-05l ⭐ l\'aide « Tags de série » ne dit plus que l\'échauffement précède automatiquement la 1ʳᵉ série quand on a un historique : elle dit qu\'il n\'est jamais ajouté d\'office (D-205)',
    !/pr[ée]c[èe]de automatiquement|si tu as un historique/i.test(aide) && /jamais ajouté d.office/i.test(aide), aide.slice(0, 300));
  t('B-COR22 COR-05z aucune erreur JavaScript pendant ces parcours', V.erreurs.length === 0, J(V.erreurs));
  await V.cx.close();
  });

  await section('COR-08', async () => {
  /* ═══════════ COR-08 — CHOIX A de Michel (22/12, relayé par N°1) : au passage en ÉCHAUFFEMENT, une charge préremplie AUTOMATIQUEMENT peut être effacée ; au retour, la référence de travail revient ; une saisie manuelle n'est JAMAIS écrasée ═══════════
     Ses mots : « Une charge préremplie automatiquement peut être effacée lors du passage en échauffement, mais aucune saisie manuelle ne doit être écrasée. Au retour en série normale, reprendre la référence pertinente sans écraser une valeur personnelle. Vérifier également la cohérence des répétitions et des charges dans les deux sens. »
     Remplace l'« option A » de REC-A (la série devenue échauffement gardait sa charge quand aucune référence d'échauffement n'existe). « Automatique » = provenance certaine (écrite par l'app depuis la dernière fois), valeur inchangée, série non faite, jamais touchée à la main.
     NE COUVRE PAS : le doigt sur un vrai iPhone ; les charges prescrites (programme, Milo), la provenance perdue (app relancée) et la séance « avant la mise à jour » ne sont pas concernées (rien n'est fait, témoins 08i / 08j). */
  const X = await ouvrir(b, PORT, '__cor22h');
  const px = X.pg;
  const DC = 'Développé Couché', TR = 'Tractions (Pull-up)';
  const SEANCE = (exs, jours) => `({ id: ${jours || 3}, ts: Date.now() - ${jours || 3} * 864e5, date: (() => { const d = new Date(Date.now() - ${jours || 3} * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(), exs: ${J(exs)}, volume: 1, synced: true, uniConv: 1 })`;
  const NB = (n, o) => Array.from({ length: n }, () => Object.assign({ done: true, type: 'N' }, o));
  const raz = (seance) => px.evaluate(`(async () => { S.sessions = [${seance}]; S.programmes = []; S.prs = {}; S.wkt = null; _expandedEx = null; _exPickerMode = 'workout'; persist(); goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 300)); return true; })()`);
  const ajouter = (nom) => px.evaluate(AJOUTER(nom));
  const appui = (si, n) => px.evaluate(`(() => { for (let k = 0; k < ${n || 1}; k++) cycleType(0, ${si}); })()`);
  /* toucher un champ puis LAISSER PASSER la sélection différée de `_peSel` (`setTimeout 0`) avant de taper : sans cela, sous charge, elle reprend la 1re touche et « 30 » devient « 0 » (course mesurée le 22/12, à la vitesse d'une machine, pas d'un doigt) */
  const ouvrirChamp = async (sel) => { await px.focus(sel); await px.evaluate(() => new Promise((r) => setTimeout(r, 50))); };
  /* « type:charge[/pdcN][/vide]xreps[!] » ; « nul » = inconnu (jamais 0, jamais PDC seul) ; « ! » = série faite */
  const vue = () => px.evaluate(`S.wkt.exs[0].sets.map((s) => s.type + ':' + (s.kg === null ? 'nul' : s.kg) + (s.pdc !== undefined ? '/pdc' + s.pdc : '') + (s.vide ? '/vide' : '') + 'x' + (s.reps === null ? 'nul' : s.reps) + (s.done ? '!' : '')).join(' ')`);
  const champs = (si) => px.evaluate(`(() => { _expandedEx = 0; renderExBlocks(); const r = document.getElementById('sr-0-${si}'); const i = r.querySelectorAll('.sinp'); return { reps: i[0].value, repsPh: i[0].placeholder, kg: i[1].value, kgPh: i[1].placeholder }; })()`);
  const carte = () => px.evaluate(`(() => { _expandedEx = 0; renderExBlocks(); const b = document.getElementById('ex-block-0'); return { prov: ((b.querySelector('.ex-prov') || {}).textContent || ''), bandeau: ((b.querySelector('.reps-nr-hint') || {}).textContent || '') }; })()`);

  /* a, b : le parcours de Michel, sans référence d'échauffement, dans les deux sens */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await appui(0);
  const a = await vue(), ac = await champs(0), at = await carte();
  t('B-COR22 COR-08a ⭐⭐⭐ N → É sans référence d\'échauffement : la charge et les répétitions préremplies automatiquement sont VIDÉES (inconnues, jamais 0, jamais « à vide » ni PDC), les champs sont vides (« ? » en répétitions), les autres séries gardent 10 × 60',
    a === 'É:nulxnul N:60x10 N:60x10' && ac.reps === '' && ac.repsPh === '?' && ac.kg === '' && ac.kgPh === '', J({ a, ac }));
  t('B-COR22 COR-08k la ligne « Charges : … » ne cite plus la série vidée, et aucun bandeau n\'accuse le « programme » (séance libre)', /^Charges : dernière fois : \d\d\/\d\d \(séance libre\) \(séries 2-3\)$/.test(at.prov) && at.bandeau === '', J(at));
  await appui(0); const b1 = await vue(); await appui(0); const b2 = await vue();
  t('B-COR22 COR-08b ⭐⭐⭐ RETOUR (É → X, puis X → N) : la référence de travail revient dans les champs vidés (10 × 60), et un tour complet rend l\'état de départ', b1 === 'X:60x10 N:60x10 N:60x10' && b2 === 'N:60x10 N:60x10 N:60x10', J({ b1, b2 }));

  /* c : références progressives — le retour reprend la référence PERTINENTE (par rang de série de travail) */
  await raz(SEANCE([{ name: DC, sets: [{ kg: 80, reps: 10, type: 'N', done: true }, { kg: 85, reps: 8, type: 'N', done: true }, { kg: 90, reps: 6, type: 'N', done: true }] }]));
  await ajouter(DC);
  const c0 = await vue(); await appui(0); const c1 = await vue(); await appui(0); const c2 = await vue();
  t('B-COR22 COR-08c ⭐⭐ références 10×80 · 8×85 · 6×90 : en échauffement, la 1ʳᵉ est vidée et les suivantes prennent leur nouveau rang (10×80 · 8×85) ; au retour chaque série retrouve SA référence (10×80 · 8×85 · 6×90)',
    c0 === 'N:80x10 N:85x8 N:90x6' && c1 === 'É:nulxnul N:80x10 N:85x8' && c2 === 'X:80x10 N:85x8 N:90x6', J({ c0, c1, c2 }));

  /* d, e : les saisies personnelles */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await px.evaluate(`(() => { upSet(0, 0, 'kg', '72.5'); upSet(0, 1, 'kg', '60'); })()`);
  await appui(0); await appui(1); const d1 = await vue(); await appui(0, 2); await appui(1, 2); const d2 = await vue();
  t('B-COR22 COR-08d ⭐⭐⭐ SAISIES PERSONNELLES : une charge tapée (72,5) et une charge tapée IDENTIQUE à l\'automatique (60) restent intactes en échauffement puis en travail (aucun effacement, aucun écrasement)',
    d1 === 'É:72.5x10 É:60x10 N:60x10' && d2 === 'N:72.5x10 N:60x10 N:60x10', J({ d1, d2 }));
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await appui(0); await px.evaluate(`upSet(0, 0, 'reps', '12')`); await appui(0); const e1 = await vue();
  await appui(1); await px.evaluate(`upSet(0, 1, 'kg', '30')`); await appui(1); const e2 = await vue();
  await raz(SEANCE([{ name: DC, sets: [{ kg: null, reps: 8, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0); await px.evaluate(`upSet(0, 0, 'reps', '8')`); await appui(0); const e3 = await vue();
  t('B-COR22 COR-08e ⭐⭐⭐ une valeur tapée APRÈS l\'effacement (répétitions 12, ou charge 30, ou le MÊME chiffre 8) reste au retour ; seul le champ resté tel que l\'app l\'a laissé reprend sa référence (60 kg, ou 10 répétitions)',
    e1 === 'X:60x12 N:60x10 N:60x10' && e2.split(' ')[1] === 'X:30x10' && e3.startsWith('X:60x8 '), J({ e1, e2, e3 }));

  /* f : série faite, et validation d'une série vidée */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await appui(0); await px.evaluate(`(() => { toggleSet(0, 0); })()`); const f0 = await vue();
  await px.evaluate(`(() => { upSet(0, 0, 'reps', '8'); toggleSet(0, 0); })()`); const f1 = await vue(); await appui(0); const f2 = await vue();
  t('B-COR22 COR-08f ⭐⭐ une série vidée ne se valide pas sans répétitions ; validée avec 8 répétitions elle garde une charge INCONNUE (jamais 0) ; une série FAITE n\'est plus modifiée par un changement de type',
    f0.startsWith('É:nulxnul ') && f1.startsWith('É:nulx8! ') && f2.startsWith('X:nulx8! '), J({ f0, f1, f2 }));

  /* g : références d'échauffement enregistrées */
  await raz(SEANCE([{ name: DC, sets: [{ kg: null, reps: 8, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0); const g1 = await vue(); await appui(0); const g2 = await vue();
  await raz(SEANCE([{ name: DC, sets: [{ kg: 60, reps: 5, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0); const g3 = await vue(); await appui(0); const g4 = await vue();
  await raz(SEANCE([{ name: DC, sets: [{ kg: 0, reps: 8, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0); const g5 = await vue(), g5c = await champs(0);
  await px.evaluate(`(() => { toggleSet(0, 0); })()`); const g6 = await vue();
  t('B-COR22 COR-08g ⭐⭐ avec une référence d\'échauffement : sans charge → charge vidée et répétitions de la référence (8) ; un « 0 » sans marqueur ne devient pas une charge (ni écrit, ni en gris, ni par ✓ : jamais 0) ; même charge que le travail → les répétitions suivent quand même (5) ; retour à 10 × 60',
    g1.startsWith('É:nulx8 ') && g2.startsWith('X:60x10 ') && g3.startsWith('É:60x5 ') && g4.startsWith('X:60x10 ') && g5.startsWith('É:nulx8 ') && g5c.kg === '' && g5c.kgPh === '' && g6.startsWith('É:nulx8! '), J({ g1, g2, g3, g4, g5, g5c, g6 }));

  /* u : une référence d'échauffement sans charge NI répétitions (historique importé) — après la saisie d'une charge, aucun gris « null » ne s'installe dans les répétitions */
  await raz(SEANCE([{ name: DC, sets: [{ kg: null, reps: null, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0); const u1 = await vue(); await px.evaluate(`upSet(0, 0, 'kg', '20')`); const u2c = await champs(0);
  t('B-COR22 COR-08u ⭐⭐ référence d\'échauffement sans charge ni répétitions : les deux sont vidées ; une charge tapée ensuite (20) ne fait pas apparaître de gris dans les répétitions (« ? » reste)',
    u1.startsWith('É:nulxnul ') && u2c.kg === '20' && u2c.repsPh === '?', J({ u1, u2c }));

  /* h : lest / assistance au poids du corps et « à vide » préremplis */
  await raz(SEANCE([{ name: TR, sets: NB(3, { kg: 0, pdc: 10, reps: 8 }) }]));
  await ajouter(TR);
  const h0 = await vue(); await appui(0); const h1 = await vue(), h1c = await champs(0); await appui(0); const h2 = await vue();
  await raz(SEANCE([{ name: TR, sets: NB(3, { kg: 0, pdc: -20, reps: 8 }) }]));
  await ajouter(TR); await appui(0); const h3 = await vue();
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 0, vide: true, reps: 10 }) }]));
  await ajouter(DC);
  const h4 = await vue(); await appui(0); const h5 = await vue(); await appui(0); const h6 = await vue();
  t('B-COR22 COR-08h ⭐⭐⭐ un LEST (PDC+10), une ASSISTANCE (PDC−20) ou « à vide » préremplis : vidés en échauffement (ni PDC seul, ni 0, ni « à vide »), rendus au retour',
    h0 === 'N:0/pdc10x8 N:0/pdc10x8 N:0/pdc10x8' && h1.startsWith('É:nulxnul ') && h1c.kg === '' && h2.startsWith('X:0/pdc10x8 ') && h3.startsWith('É:nulxnul ') && h4.startsWith('N:0/videx10 ') && h5.startsWith('É:nulxnul ') && h6.startsWith('X:0/videx10 '), J({ h0, h1, h1c, h2, h3, h4, h5, h6 }));
  /* h bis : un choix PDC fait à la main, même identique à l'automatique, reste à la personne */
  await raz(SEANCE([{ name: TR, sets: NB(3, { kg: 0, pdc: 0, reps: 8 }) }]));
  await ajouter(TR);
  await px.evaluate(`(() => { setPdcMode(0, 0, '0'); setPdcMode(0, 0, '0'); })()`);
  await appui(0); await appui(1); const h7 = await vue();
  t('B-COR22 COR-08l ⭐⭐ un « PDC » choisi à la main (même identique à la reprise) n\'est pas effacé ; un « PDC » seul repris automatiquement l\'est (champ inconnu)',
    h7 === 'É:0/pdc0x8 É:nulxnul N:0/pdc0x8', h7);

  /* i : charges prescrites par un programme */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 80, reps: 8 }) }]));
  await px.evaluate(`(async () => { S.programmes = [{ id: 'pcor8', name: 'Prog COR8', prescrit: true, weeks: 0, startDate: '', days: [{ label: 'Jour A', exs: [{ name: ${J(DC)}, sets: [{ kg: 60, reps: 10, type: 'N' }, { kg: 60, reps: 10, type: 'N' }] }] }] }]; persist(); S.wkt = null; loadProgDay(0, 0); await new Promise((r) => setTimeout(r, 500)); return true; })()`);
  await appui(0); const i1 = await vue();
  t('B-COR22 COR-08i ⛔ une charge PRESCRITE par le programme (60 × 10) n\'est ni vidée ni réécrite par un changement de type', i1 === 'É:60x10 N:60x10', i1);

  /* j : provenance perdue (app relancée) */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await px.evaluate(`(() => { persist(); })()`);
  await px.reload(); await px.waitForTimeout(1800);
  await px.evaluate(`(() => { goScreen('log', document.getElementById('nb-log')); })()`);
  await appui(0); const j1 = await vue();
  t('B-COR22 COR-08j ⛔ après une RELANCE de l\'app (la provenance, en mémoire seulement, a disparu) le changement de type ne vide ni ne réécrit rien', j1 === 'É:60x10 N:60x10 N:60x10', j1);

  /* m : au CLAVIER, le même chiffre retapé sur une valeur écrite par l'app (aucun « change » n'est émis) reste à la personne */
  await raz(SEANCE([{ name: DC, sets: [{ kg: null, reps: 8, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(0);
  await px.evaluate(`(() => { _expandedEx = 0; renderExBlocks(); })()`);
  await ouvrirChamp('#sr-0-0 .sinp >> nth=0');
  await px.keyboard.type('8');
  await appui(0); const m3 = await vue();
  t('B-COR22 COR-08m ⭐⭐ au CLAVIER, le chiffre IDENTIQUE retapé sur les répétitions mises par l\'app (8) reste à la personne au retour (8, pas 10) ; la charge vidée, elle, revient (60)', m3.startsWith('X:60x8 '), m3);

  /* n : une valeur tapée mais pas encore validée n'est pas perdue au changement de type */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await appui(0);
  await px.evaluate(`(() => { _expandedEx = 0; renderExBlocks(); })()`);
  await ouvrirChamp('#sr-0-0 .sinp >> nth=1');
  await px.keyboard.type('30');
  /* le navigateur de test émet « change » quand le redessin retire le champ encore actif, ce qui enregistrerait la frappe tout seul : on le coupe PENDANT le redessin (un navigateur qui ne l'émet pas la perdrait) — la frappe doit être enregistrée AVANT */
  await px.evaluate(`(() => { const r = window.renderExBlocks; window.__ftRendu = false; window.renderExBlocks = function () { window.__ftRendu = true; try { return r.apply(this, arguments); } finally { window.__ftRendu = false; } }; window.addEventListener('change', (e) => { if (window.__ftRendu) e.stopImmediatePropagation(); }, true); })()`);
  await appui(0); const n1 = await vue();
  t('B-COR22 COR-08n ⭐⭐ une charge tapée (30) dans le champ encore actif survit au changement de type (jamais remplacée par la référence), même si le navigateur n\'émet rien au retrait du champ', n1.startsWith('X:30x10 '), n1);

  /* o : en séance de programme, la série change de rôle mais garde son identité : sa dernière fois est une série de TRAVAIL, pas une référence d'échauffement */
  await raz('');
  await px.evaluate(`(async () => { const d = new Date(Date.now() - 3 * 864e5), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    S.programmes = [{ id: 'pid8', name: 'Prog sid', prescrit: true, weeks: 0, startDate: '', days: [{ id: 'j8', label: 'Jour A', exs: [{ exId: 'e8', name: ${J(DC)}, sets: [{ sid: 's81', kg: null, reps: 10, type: 'N' }, { sid: 's82', kg: null, reps: 10, type: 'N' }] }] }] }];
    S.sessions = [{ id: 81, ts: d.getTime(), date: iso, progId: 'pid8', progDayId: 'j8', progLabel: 'Jour A', volume: 1, synced: true, uniConv: 1, exs: [{ exId: 'e8', name: ${J(DC)}, sets: [{ sid: 's81', kg: 60, reps: 10, type: 'N', done: true }, { sid: 's82', kg: 62.5, reps: 10, type: 'N', done: true }] }] }];
    persist(); S.wkt = null; loadProgDay(0, 0); await new Promise((r) => setTimeout(r, 500)); return true; })()`);
  const o0 = await vue(); await appui(0); const o1 = await vue(), o1c = await champs(0), o1k = await carte();
  await px.evaluate(`(() => { toggleSet(0, 0); })()`); const o2 = await vue();
  t('B-COR22 COR-08o ⭐⭐⭐ séance de PROGRAMME, historique du même jour : au passage en échauffement, la charge reprise est vidée (les répétitions PRESCRITES restent), aucune suggestion grise de travail n\'est posée, ✓ la valide sans charge (jamais 60) ; au retour elle revient',
    o0.startsWith('N:60x10 ') && o1.startsWith('É:nulx10 ') && o1c.kg === '' && o1c.kgPh === '' && o2.startsWith('É:nulx10! '), J({ o0, o1, o1c, o1k, o2 }));
  await px.evaluate(`(() => { toggleSet(0, 0); })()`); await appui(0); const o3 = await vue();
  t('B-COR22 COR-08p au retour en série de travail (après décocher) la charge de référence revient (60)', o3.startsWith('X:60x10 '), o3);

  /* o2 : même chose, mais le programme n'écrit PAS les répétitions (elles viennent de l'historique, donc « automatiques ») : elles sont vidées elles aussi, et une charge tapée ensuite ne les fait pas revenir en gris */
  await raz('');
  await px.evaluate(`(async () => { const d = new Date(Date.now() - 3 * 864e5), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    S.programmes = [{ id: 'pid9', name: 'Prog sid sans reps', prescrit: true, weeks: 0, startDate: '', days: [{ id: 'j9', label: 'Jour A', exs: [{ exId: 'e9', name: ${J(DC)}, sets: [{ sid: 's91', kg: null, reps: null, type: 'N' }, { sid: 's92', kg: null, reps: null, type: 'N' }] }] }] }];
    S.sessions = [{ id: 91, ts: d.getTime(), date: iso, progId: 'pid9', progDayId: 'j9', progLabel: 'Jour A', volume: 1, synced: true, uniConv: 1, exs: [{ exId: 'e9', name: ${J(DC)}, sets: [{ sid: 's91', kg: 60, reps: 10, type: 'N', done: true }, { sid: 's92', kg: 62.5, reps: 10, type: 'N', done: true }] }] }];
    persist(); S.wkt = null; loadProgDay(0, 0); await new Promise((r) => setTimeout(r, 500)); return true; })()`);
  const s0 = await vue(); await appui(0); const s1 = await vue(), s1c = await champs(0);
  await px.evaluate(`upSet(0, 0, 'kg', '20')`); const s2c = await champs(0);
  await px.evaluate(`(() => { toggleSet(0, 0); })()`); const s3 = await vue();
  t('B-COR22 COR-08r ⭐⭐⭐ programme SANS répétitions écrites : charge et répétitions reprises sont vidées au passage en échauffement ; une charge tapée ensuite (20) ne ramène pas les répétitions de travail en gris, et ✓ n\'en prend aucune (la série n\'est pas validée)',
    s0.startsWith('N:60x10 ') && s1.startsWith('É:nulxnul ') && s1c.repsPh === '?' && s2c.kg === '20' && s2c.repsPh === '?' && s3.startsWith('É:20xnul '), J({ s0, s1, s1c, s2c, s3 }));

  /* t : un échauffement DÉJÀ prérempli ne perd pas sa charge quand le changement d'une AUTRE série décale l'alignement (« au passage » seulement) */
  await raz(SEANCE([{ name: DC, sets: [{ kg: 20, reps: 12, type: 'É', done: true }, { kg: 60, reps: 10, type: 'N', done: true }, { kg: 62.5, reps: 10, type: 'N', done: true }, { kg: 65, reps: 10, type: 'N', done: true }] }]));
  await ajouter(DC);
  await appui(2); const w1 = await vue(); await appui(0); const w2 = await vue();
  /* le décalage donne à l'échauffement déjà en place la 2ᵉ référence d'échauffement, SANS charge : elle ne doit pas le vider */
  await raz(SEANCE([{ name: DC, sets: [{ kg: 20, reps: 12, type: 'É', done: true }, { kg: null, reps: 8, type: 'É', done: true }].concat(NB(3, { kg: 60, reps: 10 })) }]));
  await ajouter(DC);
  await appui(2); const w3 = await vue(); await appui(0); const w4 = await vue();
  t('B-COR22 COR-08t ⭐⭐⭐ un échauffement DÉJÀ prérempli (20 × 12) n\'est pas vidé quand on passe une AUTRE série en échauffement : seule la série qui passe est concernée, même quand le décalage lui donne une référence d\'échauffement sans charge ; les séries de travail suivent leur référence',
    w1 === 'N:60x10 N:62.5x10 É:20x12' && w2 === 'É:20x12 N:60x10 É:20x12' && w3 === 'N:60x10 N:60x10 É:20x12' && w4 === 'É:20x12 N:60x10 É:20x12', J({ w1, w2, w3, w4 }));

  /* s : l'aide « Tags de série » dit ce que la charge va faire (elle disparaît à l'écran : sans explication, on la croirait perdue) */
  const aide = await px.evaluate(`(document.getElementById('ov-type-help') || {}).textContent || ''`);
  t('B-COR22 COR-08s l\'aide « Tags de série » dit que les valeurs reprises s\'adaptent (ou s\'effacent) au passage en échauffement, reviennent en série normale et que la saisie reste', /effacées/.test(aide) && /reviennent en série normale/.test(aide) && /ce que tu as saisi reste/.test(aide), aide.slice(0, 500));

  /* q : provenance perdue en séance libre, le bandeau ne parle pas d'un « programme » */
  await raz(SEANCE([{ name: DC, sets: NB(3, { kg: 60, reps: 10 }) }]));
  await ajouter(DC);
  await appui(0);
  await px.evaluate(`(() => { persist(); })()`);
  await px.reload(); await px.waitForTimeout(1800);
  await px.evaluate(`(() => { goScreen('log', document.getElementById('nb-log')); })()`);
  const q = await carte(), q1 = await vue();
  t('B-COR22 COR-08q après une relance, la série vidée le reste (aucune valeur inventée) et le bandeau invite à saisir sans accuser un « programme »', q1.startsWith('É:nulxnul ') && /^Non renseign/.test(q.bandeau) && !/programme/.test(q.bandeau), J({ q, q1 }));
  t('B-COR22 COR-08z aucune erreur JavaScript pendant ces parcours', X.erreurs.length === 0, J(X.erreurs));
  await X.cx.close();
  });

  await section('COR-06', async () => {
  /* ═══════════ COR-06 — « PLUS DE SÉRIE PRÉVUE » dès le début du repos qui suit la dernière série (T11) ═══════════
     « Dernière série prévue » = plus aucune série à faire dans TOUTE la séance (`_nextSetInfo` null). Affichage seul : le chrono, le RIR, l'ajout d'une série et la finalisation MANUELLE ne changent pas ; rien n'est terminé tout seul.
     NE COUVRE PAS : le décompte plein écran des 10 dernières secondes (déjà éprouvé par `b5_ergonomie`) ; le rendu et les vibrations d'un vrai iPhone. */
  const U = await ouvrir(b, PORT, '__cor22f');
  const pu = U.pg;
  const prep = (rest, exs) => pu.evaluate(`(async () => { stopRest(); S.sessions = []; S.defRest = ${rest}; S.exRestPref = {}; S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 600000, exs: ${J(exs)} }; _expandedEx = 0; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 400)); return true; })()`);
  const EXS2 = [{ name: 'Développé Couché', sets: [{ kg: 60, reps: 8, type: 'N', done: false }, { kg: 60, reps: 8, type: 'N', done: false }] }, { name: 'Développé Militaire', sets: [{ kg: 30, reps: 8, type: 'N', done: false }] }];
  const etat = () => pu.evaluate(`(() => { const z = document.getElementById('rest-fin'), bar = document.getElementById('rest-bar'); const r = z ? z.getBoundingClientRect() : null;
    return { txt: z ? z.textContent : null, vu: !!(z && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && bar.classList.contains('show')), rest: typeof restTot === 'number' ? restTot : null, chrono: !!restIv, seances: S.sessions.length, ouverte: !!(S.wkt && S.wkt.exs && S.wkt.exs.length), rir: (document.getElementById('rest-rir').textContent || '').length > 0 }; })()`);
  const valider = async (ei, si) => { await pu.evaluate(`toggleSet(${ei}, ${si})`); await attendre(pu, 120); return await etat(); };

  await prep(5, EXS2);
  const u1 = await valider(0, 0);
  t('B-COR22 COR-06a après une série qui n\'est PAS la dernière (repos de 5 s), le message n\'apparaît pas et le chrono tourne', u1.txt === '' && u1.vu === false && u1.chrono === true, J(u1));
  const u2 = await valider(0, 1);
  t('B-COR22 COR-06b après la dernière série d\'UN exercice alors qu\'un autre reste à faire, le message n\'apparaît toujours pas (« dernière série prévue » = de toute la séance)', u2.txt === '', J(u2));
  await pu.evaluate(`_expandedEx = 1; renderExBlocks()`); await attendre(pu, 150);
  const u3 = await valider(1, 0);
  t('B-COR22 COR-06c ⭐⭐⭐ après la TOUTE dernière série, « PLUS DE SÉRIE PRÉVUE » s\'affiche DÈS LE DÉBUT du repos, même d\'un repos de 5 s (≤ 10 s : le décompte plein écran ne s\'ouvrira jamais) — visible à l\'écran, avec le chrono qui tourne et la question du RIR',
    u3.txt === 'PLUS DE SÉRIE PRÉVUE' && u3.vu === true && u3.rest === 5 && u3.chrono === true && u3.rir === true, J(u3));
  t('B-COR22 COR-06d ⭐⭐⭐ RIEN n\'est terminé tout seul : la séance reste ouverte et rien n\'est enregistré (la finalisation est manuelle)', u3.seances === 0 && u3.ouverte === true, J(u3));
  await pu.evaluate(`try { addSet(1); } catch (e) {}`); await attendre(pu, 450);
  const u4 = await etat();
  t('B-COR22 COR-06e la personne peut ajouter une série : le message disparaît dès qu\'il reste une série à faire', u4.txt === '' && u4.chrono === true, J(u4));
  await pu.evaluate(`try { rmLastSet(1); } catch (e) {}`); await attendre(pu, 450);
  const u5 = await etat();
  t('B-COR22 COR-06f la série ajoutée retirée, le message revient (plus rien à faire)', u5.txt === 'PLUS DE SÉRIE PRÉVUE', J(u5));

  /* le cas qu'une lecture « l'exercice ouvert est fini » manquerait : le DERNIER exercice terminé d'abord, un autre exercice reste à faire */
  await prep(5, EXS2);
  await pu.evaluate(`_expandedEx = 1; renderExBlocks()`); await attendre(pu, 150);
  const u5b = await valider(1, 0);
  t('B-COR22 COR-06f2 le dernier exercice de la liste terminé EN PREMIER (un autre exercice reste à faire) : pas de message — « dernière série » se lit sur toute la séance, pas sur l\'exercice ouvert', u5b.txt === '', J(u5b));

  await prep(90, EXS2);
  await valider(0, 0); await valider(0, 1); await pu.evaluate(`_expandedEx = 1; renderExBlocks()`); await attendre(pu, 150);
  const u6 = await valider(1, 0);
  t('B-COR22 COR-06g ⭐⭐ même chose avec un repos long (90 s) : le message est là tout de suite, 80 s avant le décompte plein écran', u6.txt === 'PLUS DE SÉRIE PRÉVUE' && u6.rest === 90 && u6.vu === true, J(u6));
  /* la mise en page : le bouton « Terminer » du bas reste atteignable au-dessus du dock, le bouton central ne bouge pas */
  const geo = await pu.evaluate(`(async () => { const sc = document.getElementById('s-log'); sc.scrollTop = sc.scrollHeight; await new Promise((r) => setTimeout(r, 250)); const bar = document.getElementById('rest-bar').getBoundingClientRect();
    const fin = sc.querySelector('[onclick*="terminerSeance"]'); const f = fin ? fin.getBoundingClientRect() : null; const fab = document.querySelector('.nb-plus').getBoundingClientRect();
    return { fin: !!fin, libre: f ? f.bottom <= bar.top + 1 : null, fab: [Math.round(fab.x * 10) / 10, Math.round(fab.y * 10) / 10, Math.round(fab.width), Math.round(fab.height)] }; })()`);
  t('B-COR22 COR-06h ⭐⭐ le bouton « Terminer » du bas de la séance reste atteignable au-dessus du dock (rien ne le cache) et le bouton central « + » ne bouge pas (144,8 ; 792 ; 44 × 44) — règle d\'or n°9',
    geo.fin === true && geo.libre === true && Math.abs(geo.fab[0] - 144.8) < 1 && Math.abs(geo.fab[1] - 792) < 1 && geo.fab[2] === 44 && geo.fab[3] === 44, J(geo));
  await pu.evaluate(`(async () => { skipRest(); await new Promise((r) => setTimeout(r, 200)); return true; })()`);
  const u7 = await etat();
  t('B-COR22 COR-06i « Passer » efface le dock et le message avec lui', u7.txt === '' && u7.chrono === false, J(u7));
  await pu.evaluate(`(async () => { terminerSeance(); await new Promise((r) => setTimeout(r, 900)); return true; })()`);
  const u8 = await pu.evaluate(`({ seances: S.sessions.length, series: S.sessions[0] ? S.sessions[0].exs.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0) : null })`);
  t('B-COR22 COR-06j la finalisation MANUELLE enregistre la séance avec ses 3 séries', u8.seances === 1 && u8.series === 3, J(u8));
  t('B-COR22 COR-06z aucune erreur JavaScript pendant ces parcours', U.erreurs.length === 0, J(U.erreurs));
  await U.cx.close();
  });

  await section('COR-07', async () => {
  /* ═══════════ COR-07 — D-151 : aucun forfait fictif sur un NOUVEAU cardio autonome (total, durées, affichage) ═══════════
     D-151 (Michel, 08/11) : « plus de forfait d'échauffement fictif pour les NOUVEAUX cardios seuls ». Mesuré avant correctif : le total enregistré ne le compte pas, mais `calData.warmupMin` 5 et `totalMin` 30 (pour 25 min) sont rangés, et le bilan / l'historique annoncent « dont environ 23 kcal de forfait ».
     ⛔ AUCUNE DONNÉE DÉJÀ RANGÉE N'EST MODIFIÉE. Une séance de musculation (et un très ancien cardio dont le total comprend le forfait) gardent leur mention : elle y est vraie. */
  const T = await ouvrir(b, PORT, '__cor22g');
  const pt = T.pg;
  await pt.evaluate(`(async () => { S.wkt = null; S.sessions = []; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 350)); return true; })()`);
  await pt.locator('#la-cardio').click({ timeout: 3000 }); await attendre(pt, 400);
  await pt.locator('#log-cardio button', { hasText: /^Tapis$/ }).first().click(); await pt.locator('#log-cardio button', { hasText: /^Modéré$/ }).first().click();
  await pt.locator('#log-cardio input[oninput*="duration"]').first().fill('25'); await attendre(pt, 250);
  await pt.locator('#cardio-save-btn').click({ timeout: 2500 }); await attendre(pt, 1500);
  const neuf = await pt.evaluate(`(() => { const s = S.sessions[0] || {}; const bilan = (document.getElementById('ov-session-end') || {}).innerText || ''; return { cal: s.calories, total: s.calData && s.calData.total, cardio: s.calData && s.calData.cardio, w: s.calData && s.calData.warmupMin, tm: s.calData && s.calData.totalMin, forfaitBilan: /forfait/i.test(bilan), bilan: bilan.replace(/\\s+/g, ' ').slice(0, 260), id: s.ts || s.id }; })()`);
  const att = await pt.evaluate(`Math.round(CARDIO_MET.tapis.modere * (S.bw > 0 ? S.bw : 80) * 25 / 60)`);
  t('B-COR22 COR-07a ⭐⭐⭐ NOUVEAU cardio autonome (tapis modéré 25 min) : calories = total = cardio seul ; AUCUN forfait rangé (`warmupMin` 0) et durée = les 25 min du cardio (`totalMin` 25, pas 30)',
    neuf.cal === att && neuf.total === att && neuf.cardio === att && neuf.w === 0 && neuf.tm === 25, J({ neuf, att }));
  t('B-COR22 COR-07b ⭐⭐⭐ le BILAN de fin de séance n\'annonce aucun forfait d\'échauffement', neuf.forfaitBilan === false && /kcal/i.test(neuf.bilan), J(neuf.bilan));
  await pt.evaluate(`document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'))`);
  const entete = async (id) => pt.evaluate(`(async () => { goScreen('progress'); await new Promise((r) => setTimeout(r, 300)); openSessDetail(${J(id)}); await new Promise((r) => setTimeout(r, 600)); const x = document.getElementById('sd-title').closest('.overlay, .modal, .screen').innerText.replace(/\\s+/g, ' '); document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); return x.slice(0, 500); })()`);   /* la feuille du détail de séance, pas tout le corps de page */
  const d1 = await entete(neuf.id);
  t('B-COR22 COR-07c ⭐⭐ le DÉTAIL D\'HISTORIQUE de cette séance n\'annonce aucun forfait', /kcal/i.test(d1) && !/échauffement et le retour au calme/i.test(d1) && !/forfait/i.test(d1), d1);
  /* un enregistrement du candidat d'avant ce correctif (warmupMin 5 rangé, total SANS forfait) : la donnée reste intacte, l'affichage cesse de mentir */
  const vieux = await pt.evaluate(`(() => { const s = { id: 111, ts: 111, date: today(), exs: [], cardio: { type: 'tapis', intensity: 'modere', duration: 25, kcalEst: ${att}, kcalPoids: 80 }, calories: ${att}, calData: { total: ${att}, cardio: ${att}, warmupMin: 5, totalMin: 30 }, volume: 0, synced: true };
      S.sessions = [s]; persist(); return JSON.stringify(S.sessions); })()`);
  const d2 = await entete(111);
  const range2 = await pt.evaluate(`JSON.stringify(S.sessions)`);
  t('B-COR22 COR-07d ⛔ AUCUNE RÉÉCRITURE : un cardio déjà rangé avec `warmupMin` 5 garde ses données À L\'OCTET, et son détail n\'annonce plus un forfait que son total ne contient pas',
    vieux === range2 && !/forfait|échauffement et le retour au calme/i.test(d2), J({ d2: d2.slice(0, 200), egal: vieux === range2 }));
  /* un TRÈS ancien cardio (sans estimation figée) dont le total COMPREND le forfait : la mention y est vraie, elle reste */
  await pt.evaluate(`(() => { S.sessions = [{ id: 222, ts: 222, date: today(), exs: [], cardio: { type: 'tapis', intensity: 'modere', duration: 25 }, calories: 220, calData: { total: 220, cardio: 183, warmupMin: 5, totalMin: 30 }, volume: 0, synced: true }]; persist(); })()`);
  const d3 = await entete(222);
  t('B-COR22 COR-07e un très ancien cardio dont le total COMPREND le forfait (aucune estimation figée) garde sa mention : elle y est vraie', /échauffement et le retour au calme/i.test(d3), d3.slice(0, 200));
  /* la musculation n'est pas concernée : sans cardio « avant », le forfait d'échauffement reste compté et dit */
  await pt.evaluate(`(async () => { S.sessions = []; S.wkt = { date: today(), startHour: 10, startTs: Date.now() - 900000, exs: [{ name: 'Squat à la Barre', sets: [{ kg: 60, reps: 8, type: 'N', done: true, at: 90 }] }], cardio: { type: 'tapis', intensity: 'modere', duration: 10, kcalEst: 73, kcalPoids: 80 } }; goScreen('log'); renderLog(); await new Promise((r) => setTimeout(r, 300)); terminerSeance(); await new Promise((r) => setTimeout(r, 1500)); return true; })()`);
  const muscu = await pt.evaluate(`(() => { const s = S.sessions[0] || {}; const bilan = (document.getElementById('ov-session-end') || {}).innerText || ''; return { w: s.calData && s.calData.warmupMin, forfait: /forfait/i.test(bilan) }; })()`);
  t('B-COR22 COR-07f une séance de MUSCULATION (+ cardio « après » 10 min, pas de cardio « avant ») garde son forfait d\'échauffement de 5 min, dit comme tel au bilan (inchangé)', muscu.w === 5 && muscu.forfait === true, J(muscu));
  t('B-COR22 COR-07z aucune erreur JavaScript pendant ces parcours', T.erreurs.length === 0, J(T.erreurs));
  await T.cx.close();
  });
};
