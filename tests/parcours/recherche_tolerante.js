/* SEANCE-B4-RECHERCHE-01 — LA RECHERCHE D'EXERCICES TOLÈRE LES FAUTES DE FRAPPE, SANS JAMAIS CHOISIR À LA PLACE DE LA PERSONNE.
   (Décision de Michel du 18/12/2026 : « trust » ne retrouve pas « Hip Thrust » ; cahier des témoins de N°1, v2, contre-lu par N°3.)

   Le filet n'agit QUE sous le vide (ft-v1163 : « on n'ouvre pas un cinquième chemin dans le flux principal — on pose un filet sous le vide »). Il propose (bloc « Tu cherchais peut-être », 8 lignes au plus),
   il ne sélectionne rien, il ne touche pas au champ de saisie, « Créer un exercice » reste, et la récolte des recherches vides (ft-v1168) compte exactement ce qu'elle comptait.
     RT-T1  « trust » → Hip Thrust proposé ; RT-T2  14 fautes plausibles → au moins 11 retrouvées ; RT-T3  requêtes hors catalogue → au plus 1 fausse suggestion ;
     RT-T4  aucune sélection automatique ; RT-T5  dès qu'il y a une ligne, zéro effet ; RT-T6  « Créer un exercice » toujours là ; RT-T7  8 lignes au plus ;
     RT-T8  les variantes d'un même exercice sont TOUTES proposées (pas de dédoublonnage qui en cache) ; RT-T9  accents et casse : non-régression de la recherche normale ;
     RT-T10 requête collée et pluriel ; RT-T11 la récolte des recherches vides inchangée ; RT-T12 SECOND CORPUS (contre-lecture N°3) : fautes fabriquées mécaniquement sur le catalogue, jugées avec des seuils figés d'avance.
     (GO de Michel du 20/12/2026) RT-T13 les contrats du bloc CCLXI tiennent ; RT-T14 pluriels seuls (« thrusts », « abdos ») ; RT-T15 classement (« sqaut », « pomps », « roing », « tricpes ») ; RT-T16 synonymes FR/EN avec faute ;
     RT-T17 accents + faute ; RT-T18 départage par l'usage de la personne (le ★ existant).
   NE COUVRE PAS : deux fautes dans un mot de 5 à 8 lettres (« hip trsut » : dit, réglage figé), le ressenti à la frappe sur iPhone, les mots de 3 lettres (« pec dek » : dit), l'alimentation des synonymes par les recherches vides collectées (décision de Michel (c), non codée). */
const J = (x) => JSON.stringify(x);

async function ouvrir(b, PORT) {
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const erreurs = [];
  const pg = await cx.newPage();
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160)));
  pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { if (sessionStorage.getItem('__rt')) return; sessionStorage.setItem('__rt', '1'); localStorage.clear();
    localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pg.goto('http://localhost:' + PORT + '/index.html');
  await pg.waitForTimeout(1300);
  await pg.evaluate(`(() => { window.__vide = []; window._signalerRechercheVide = function (t, g) { window.__vide.push(String(t)); }; })()`);
  return { cx, pg, erreurs };
}

/* Tape une requête et rend l'état de la liste : lignes, présence du bloc, en-tête. */
const CHERCHER = (q) => `(() => { const inp = document.getElementById('ex-search'); inp.value = ${J(q)}; filterEx();
  const l = document.getElementById('ex-list'); const lignes = Array.from(l.querySelectorAll('.ex-row, .ex-pick, [data-ex], .exrow, .ex-item')).length;
  const noms = Array.from(l.querySelectorAll('[onclick]')).map((x) => (x.textContent || '').trim().replace(/\\s+/g, ' ')).filter(Boolean);
  return { bloc: !!document.getElementById('ex-sugg-hdr'), html: l.innerHTML.length, noms, aucun: /Aucun résultat<\\/div>/.test(l.innerHTML), champ: inp.value }; })()`;

const nomsBloc = (r) => r.bloc ? r.noms : [];

module.exports.ecran = async function ecran(t, b, PORT) {
  console.log('\n-- B-RT. Recherche d\'exercices : tolérance aux fautes de frappe, un filet sous le vide, jamais de sélection automatique --');
  const X = await ouvrir(b, PORT);
  const { pg } = X;

  const trust = await pg.evaluate(CHERCHER('trust'));
  const nbHip = await pg.evaluate(`(() => { const s = new Set(); EXLIB.forEach((e) => { if (/hip thrust/.test(_normEx(e.n))) s.add(e.n); }); return s.size; })()`);
  t('B-RT T1 ⭐⭐⭐ le cas réel de Michel : « trust » (zéro résultat jusqu\'ici) propose les Hip Thrust, dans un bloc « Tu cherchais peut-être »',
    trust.bloc && trust.noms.filter((n) => /Hip Thrust/i.test(n)).length >= 1, J(trust));

  t('B-RT T8 ⭐ les VARIANTES d\'un même exercice sont toutes proposées : « trust » donne TOUS les Hip Thrust du catalogue (' + 'plafond 8), aucun dédoublonnage ne les cache',
    trust.bloc && trust.noms.filter((n) => /Hip Thrust/i.test(n)).length === Math.min(nbHip, 8) && nbHip >= 2, J({ nbHip, trust: trust.noms }));

  /* T2 — 14 fautes plausibles (le corpus de l'étude du 18/12, VU) : au moins 11 retrouvées */
  const CAS = [['trust', 'Hip Thrust'], ['hip trust', 'Hip Thrust'], ['thrsut', 'Hip Thrust'], ['squatt', 'Squat'], ['dévelopé couché', 'Développé Couché'], ['develope couche', 'Développé Couché'],
    ['souleve de tere', 'Soulevé de Terre'], ['bicpes', 'Curl'], ['tractoin', 'Traction'], ['pec dek', 'Pec Deck'], ['lat pulldwon', 'Lat Pulldown'], ['romanian deadlfit', 'Roumain'], ['fente bulgare', 'Bulgare'], ['abdoo', 'Abdo']];
  let trouvees = 0; const detail = [];
  for (const [q, att] of CAS) {
    const r = await pg.evaluate(CHERCHER(q));
    const sansAccent = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const ok = r.noms.some((n) => sansAccent(n).includes(sansAccent(att).split(' ')[0]));   // « retrouvée » = la bonne ligne est à l’écran, par la recherche normale OU par le filet
    if (ok) trouvees++; detail.push((ok ? (r.bloc ? '✓ filet' : '✓ normale') : '✗') + ' ' + q);
  }
  t('B-RT T2 ⭐⭐ 14 fautes plausibles : au moins 11 ont la bonne ligne à l’écran (recherche normale ou filet) — corpus VU de l’étude du 18/12 ; voir T12 pour le second corpus, non vu', trouvees >= 11, J({ trouvees, detail }));

  /* T3 — requêtes hors catalogue : au plus 1 fausse suggestion */
  const HORS = ['yoga', 'pizza', 'marathon', 'xyz', 'mmmm', 'aaaa', 'lorem', 'cuisine', 'zumba', 'natation', 'boxe', 'tennis', 'velo', 'ski', 'golf'];
  const fausses = []; let vides = 0;
  for (const q of HORS) { const r = await pg.evaluate(CHERCHER(q)); if (r.aucun || r.bloc) { vides++; if (r.bloc) fausses.push(q + ' → ' + r.noms.slice(0, 2).join(' | ')); } }
  t('B-RT T3 ⭐⭐ requêtes HORS catalogue (' + HORS.length + ') : au plus 1 fausse suggestion (seuil strict ; un seuil large en donnait 2, « natation » → rotations)', fausses.length <= 1, J({ vides, fausses }));

  /* T13 — les contrats EXISTANTS du repli « tous les mots » (D-031, bloc CCLXI, ft-v1163) : une recherche qui ne correspond à RIEN reste VIDE, le filet n'invente rien */
  const r13 = [];
  for (const q of ['zzzz qqqq', 'biceps zzzz', 'zzzzzzz']) { const r = await pg.evaluate(CHERCHER(q)); r13.push({ q, bloc: r.bloc, nb: r.noms.length, aucun: r.aucun }); }
  t('B-RT T13 ⭐⭐ les contrats du bloc CCLXI (ft-v1163) tiennent : « zzzz qqqq », « biceps zzzz » et « zzzzzzz » restent VIDES (« Aucun résultat », aucune suggestion) — le filet n\'invente jamais une réponse plausible et fausse',
    r13.every((x) => !x.bloc && x.nb === 0 && x.aucun), J(r13));

  /* T4 — aucune sélection automatique */
  const avant = await pg.evaluate(`(() => ({ wkt: JSON.stringify(S.wkt || null), nbEx: ((S.wkt && S.wkt.exs) || []).length }))()`);
  const r4 = await pg.evaluate(CHERCHER('trust'));
  const apres = await pg.evaluate(`(() => ({ wkt: JSON.stringify(S.wkt || null), nbEx: ((S.wkt && S.wkt.exs) || []).length }))()`);
  t('B-RT T4 ⭐⭐ AUCUNE sélection automatique : taper « trust » ne change ni le champ (« trust » reste tel quel), ni la séance (aucun exercice ajouté), tant qu\'on ne touche pas une ligne',
    r4.champ === 'trust' && avant.wkt === apres.wkt && avant.nbEx === apres.nbEx, J({ avant, apres, champ: r4.champ }));

  /* T5 — dès qu'il y a au moins une ligne, zéro effet */
  const normaux = [];
  for (const q of ['squat', 'DÉVELOPPÉ COUCHÉ', 'developpe couche', 'hip thrust', 'curl', 'pec deck']) { const r = await pg.evaluate(CHERCHER(q)); normaux.push({ q, bloc: r.bloc, nb: r.noms.length }); }
  t('B-RT T5 ⭐⭐⭐ dès que la recherche normale rend UNE ligne, le filet n\'existe pas : 6 requêtes qui marchent (« squat », « DÉVELOPPÉ COUCHÉ », « developpe couche », « hip thrust », « curl », « pec deck ») n\'affichent aucun bloc de suggestions',
    normaux.every((x) => !x.bloc && x.nb > 0), J(normaux));
  const r9 = await pg.evaluate(CHERCHER('DÉVELOPPÉ COUCHÉ'));
  t('B-RT T9 ⭐ accents et casse : « DÉVELOPPÉ COUCHÉ » trouve « Développé Couché » comme avant (la normalisation existe déjà : `_normEx`), sans bloc de suggestions', !r9.bloc && r9.noms.some((n) => /Développé Couché/i.test(n)), J(r9.noms.slice(0, 3)));

  /* T6 — « Créer un exercice » toujours présent (sous une recherche qui propose des suggestions) */
  const creer = await pg.evaluate(`(() => { const e = Array.from(document.querySelectorAll('button, .btn, [onclick]')).find((x) => /Créer un exercice/.test(x.textContent || '')); return !!e; })()`);
  t('B-RT T6 ⭐ « Créer un exercice » reste disponible pendant que des suggestions sont affichées', creer === true && trust.bloc, J({ creer }));

  /* T7 — 8 lignes au plus */
  const r7 = await pg.evaluate(CHERCHER('presss'));
  t('B-RT T7 ⭐ la liste de suggestions est plafonnée à 8 lignes (« presss » → plusieurs dizaines de candidats « press » en théorie)', r7.bloc && r7.noms.length >= 1 && r7.noms.length <= 8, J({ nb: r7.noms.length, bloc: r7.bloc }));

  /* T10 — requête collée, pluriel */
  const colle = await pg.evaluate(CHERCHER('hipthrust'));
  const plur = await pg.evaluate(CHERCHER('squats bulgares'));
  const plurFaute = await pg.evaluate(CHERCHER('squats bulgaers'));          // un pluriel ET une transposition : distance 2 sans le pluriel neutralisé, 1 avec
  t('B-RT T10 ⭐ la requête COLLÉE (« hipthrust ») propose les Hip Thrust ; un PLURIEL (« squats bulgares ») retrouve « Squat Bulgare » ; un pluriel AVEC faute (« squats bulgaers ») aussi',
    (colle.bloc ? colle.noms : []).some((n) => /Hip Thrust/i.test(n)) && plur.noms.some((n) => /Squat Bulgare/i.test(n)) && plurFaute.noms.some((n) => /Squat Bulgare/i.test(n)),
    J({ colle: colle.noms.slice(0, 3), plur: plur.noms.slice(0, 3), plurFaute: plurFaute.noms.slice(0, 3) }));

  /* T11 — la récolte des recherches vides inchangée */
  await pg.evaluate(`window.__vide.length = 0`);
  await pg.evaluate(CHERCHER('trust')); await pg.evaluate(CHERCHER('squat')); await pg.evaluate(CHERCHER('yoga'));
  const vide = await pg.evaluate(`window.__vide.slice()`);
  t('B-RT T11 ⭐⭐ la récolte des recherches vides (ft-v1168) est INCHANGÉE : « trust » (même rattrapé par le filet) et « yoga » sont comptés comme vides, « squat » ne l\'est pas',
    J(vide) === J(['trust', 'yoga']), J(vide));

  /* T12 — SECOND CORPUS : fautes fabriquées mécaniquement, NON vues, seuils figés d'avance (contre-lecture de N°3) */
  const corpus = await pg.evaluate(`(() => {
    const noms = Array.from(new Set(EXLIB.map((e) => e.n))); const res = { total: 0, vus: 0, dans8: 0, mot: 0, trops: 0, echecs: [] };
    const swap = (w, i) => w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
    noms.forEach((n) => {
      const mots = _normEx(n).split(' ').filter((w) => w.length >= 5).sort((a, b) => b.length - a.length); if (!mots.length) return;
      const w = mots[0]; const i = Math.floor(w.length / 2); if (w[i] === w[i + 1]) return;
      const faute = swap(w, i);                                       // transposition de deux lettres voisines, au milieu du mot le plus long
      const inp = document.getElementById('ex-search'); inp.value = faute; filterEx();
      const l = document.getElementById('ex-list'); const bloc = !!document.getElementById('ex-sugg-hdr');
      const lignes = Array.from(l.querySelectorAll('[onclick]')).map((x) => (x.textContent || '').trim());
      res.total++;
      if (!bloc && /Aucun résultat/.test(l.innerHTML) === false) { res.vus++; return; }       // la recherche normale la trouvait déjà
      if (bloc) { if (lignes.some((x) => _normEx(x).indexOf(w) >= 0)) res.mot++; if (lignes.some((x) => _normEx(x).indexOf(_normEx(n)) >= 0)) res.dans8++; else res.echecs.push(faute + ' → ' + n); }
      else res.echecs.push(faute + ' (0) → ' + n);
    });
    return res; })()`);
  const eligibles = corpus.total - corpus.vus;
  const tauxMot = eligibles ? Math.round(100 * corpus.mot / eligibles) : 0, taux8 = eligibles ? Math.round(100 * corpus.dans8 / eligibles) : 0;
  t('B-RT T12a ⭐⭐ SECOND CORPUS (non vu : une transposition de deux lettres au milieu du mot le plus long de chaque exercice du catalogue) : le filet COMPREND le mot voulu — au moins une ligne proposée porte le mot d’origine — dans au moins 95 % des cas ; seuil FIGÉ d’avance, avant la mesure',
    eligibles >= 100 && tauxMot >= 95, J({ total: corpus.total, dejaTrouvees: corpus.vus, eligibles, motCompris: corpus.mot, tauxMotPourcent: tauxMot }));
  t('B-RT T12b ⭐ LIMITE DITE, PLANCHER MESURÉ : l’exercice EXACT dont on a dégradé le mot est dans les 8 lignes dans au moins 50 % des cas (mesuré 63 % le 19/12 ; l’écart vient du plafond de 8 quand le mot est commun — « développé », « haltères », « machine » —, jamais d’un mot mal compris) ; un plancher, pas un objectif',
    eligibles >= 100 && taux8 >= 50, J({ eligibles, exercicePropose: corpus.dans8, taux8Pourcent: taux8, echecsExemples: corpus.echecs.slice(0, 6) }));
  /* T14 — PLURIELS (GO Michel du 20/12) : un pluriel seul ne doit plus laisser la recherche vide */
  const thrusts = await pg.evaluate(CHERCHER('thrusts'));
  const abdos = await pg.evaluate(CHERCHER('abdos'));
  t('B-RT T14 ⭐⭐ un PLURIEL SEUL ne laisse plus la recherche vide : « thrusts » propose les Hip Thrust EN PREMIER (le mot entier « thrust » passe avant « Thruster »), « abdos » propose des exercices d’Abdominaux — la recherche normale rendait « Aucun résultat » pour les deux',
    thrusts.bloc && /Hip Thrust/i.test(thrusts.noms[0] || '') && abdos.bloc && abdos.noms.length >= 3 && abdos.noms.every((n) => /Abdominaux/.test(n)), J({ thrusts: thrusts.noms.slice(0, 3), abdos: abdos.noms.slice(0, 3) }));

  /* T15 — CLASSEMENT : la ligne que la personne cherche d’abord, pas la première par ordre alphabétique */
  const clas = {};
  for (const q of ['sqaut', 'pomps', 'roing', 'tricpes']) clas[q] = (await pg.evaluate(CHERCHER(q))).noms.slice(0, 2);
  t('B-RT T15 ⭐⭐ CLASSEMENT du filet : « sqaut » → « Squat… » avant « Sauts à la Corde » · « pomps » → « Pompes… » avant tout exercice qui n’y entre que par un synonyme · « roing » → « Rowing… » avant « Dips aux Anneaux » · « tricpes » → un exercice de Triceps en tête',
    /^Squat/.test(clas.sqaut[0] || '') && /^Pompes/.test(clas.pomps[0] || '') && /^Rowing/.test(clas.roing[0] || '') && /Triceps/i.test(clas.tricpes[0] || ''), J(clas));

  /* T16 — SYNONYMES FRANÇAIS / ANGLAIS, AVEC FAUTE : les tables qui existent déjà (EX_EN, _EX_EQUIV, anciens noms), aucun dictionnaire neuf */
  const SYN = [['benchpress', /Développé Couché/], ['dedlift', /Soulevé de Terre/], ['pullup', /Traction/], ['pushup', /Pompes \(Push-up\)/], ['facepull', /Face Pull/], ['lat pulldwon', /Lat Pulldown|Tirage Poulie Haute/]];
  const synOk = []; const synKo = [];
  for (const [q, re] of SYN) { const r = await pg.evaluate(CHERCHER(q)); (r.noms.some((n) => re.test(n)) ? synOk : synKo).push(q + ' → ' + r.noms.slice(0, 2).join(' | ')); }
  t('B-RT T16 ⭐⭐ synonymes FR/EN avec faute ou collage : « benchpress », « dedlift », « pullup », « pushup », « facepull », « lat pulldwon » mènent à l’exercice de salle voulu (tables EX_EN / _EX_EQUIV / anciens noms, déjà au catalogue — AUCUN dictionnaire neuf)', synKo.length === 0, J({ synOk: synOk.length, synKo }));

  /* T17 — ACCENTS + FAUTE ensemble (les accents sont déjà neutralisés par _normEx : la faute ne doit pas les réveiller) */
  const acc = [['dévelopé couché', /Développé Couché/], ['souléve de tère', /Soulevé de Terre/], ['élévations latéralles', /Élévations Latérales/], ['TRACTOIN', /Traction/]];
  const accKo = [];
  for (const [q, re] of acc) { const r = await pg.evaluate(CHERCHER(q)); if (!r.noms.some((n) => re.test(n))) accKo.push(q + ' → ' + r.noms.slice(0, 2).join(' | ')); }
  t('B-RT T17 ⭐ ACCENTS et MAJUSCULES mêlés à une faute (« dévelopé couché », « souléve de tère », « élévations latéralles », « TRACTOIN ») : la ligne voulue est à l’écran', accKo.length === 0, J(accKo));

  /* T18 — DERNIER DÉPARTAGE : ce que la personne utilise déjà (le même ★ que partout) passe en tête À ÉGALITÉ de tout le reste */
  await pg.evaluate(`window.__usageAvant = window._exUsageMap; window._exUsageMap = function () { return { 'Squat Bulgare': 9 }; }`);
  const usage = await pg.evaluate(CHERCHER('sqaut'));
  await pg.evaluate(`window._exUsageMap = window.__usageAvant`);
  const sansUsage = await pg.evaluate(CHERCHER('sqaut'));
  t('B-RT T18 ⭐ à égalité de fautes, de longueur et de place du mot, l’exercice que la personne UTILISE (ici « Squat Bulgare », usage simulé) passe en tête ; sans usage, l’ordre alphabétique d’avant est inchangé (« Squat à la Barre » en premier)',
    /^★?Squat Bulgare/.test(usage.noms[0] || '') && /^Squat à la Barre/.test(sansUsage.noms[0] || ''), J({ usage: usage.noms.slice(0, 2), sansUsage: sansUsage.noms.slice(0, 2) }));

  t('B-RT E aucune erreur JavaScript pendant tout le parcours', X.erreurs.length === 0, J(X.erreurs));
  await X.cx.close();
};
