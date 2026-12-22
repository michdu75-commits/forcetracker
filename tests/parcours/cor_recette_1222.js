/* CORRECTIFS DE LA RECETTE iPHONE DU 22/12/2026 (clone TEST 0864e157, candidat ft-v1279) — périmètre VALIDÉ par Michel le 22/12/2026 (relayé par N°1) : COR-01 à COR-07, un commit par correction, sur la base commune dc7b1066.
   Préfixe d'identité, jamais renommé : B-COR22. Chaque COR a sa section ; un témoin protège un INVARIANT (« la barre cardio est là dès le 1er exercice »), pas une implémentation, et doit ROUGIR sous mutation (tools/mut_cor_recette_1222.py).
   COR-01 = T1-A1 + T5 : la barre « ＋ Cardio avant / après » est redessinée dès le 1er exercice, sans changer d'écran.
   NE COUVRE PAS : le doigt, le clavier et le zoom d'un vrai iPhone (Chromium ne les prouve pas) — recette iPhone sur le clone TEST. */
const J = (x) => JSON.stringify(x);
const attendre = (pg, ms) => pg.waitForTimeout(ms || 250);

async function ouvrir(b, PORT, drapeau) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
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
};
