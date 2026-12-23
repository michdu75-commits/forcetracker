#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : tout nouveau banc se garde lui-même)
/* PRÉPARATION DU CHANTIER CARDIO (GO de Michel du 20/12/2026 : « préparer le chantier cardio : visibilité du cardio pendant la séance, parcours des séances exclusivement cardio ou autres activités ») — TÉMOINS ÉCRITS AVANT TOUT CODE.
   ⛔ AUCUN correctif ici et AUCUN changement de comportement : ce banc MESURE l'état actuel (mesures réelles, 390 × 844) :
     · « CIBLE » = rouge ATTENDU avant le code. Les cibles décrivent la PROPOSITION A de N°1 (maquette Drive Drive privé : une tuile « Cardio » + des repères toujours visibles) ;
       ⚠️ elles ne valent QUE si Michel retient A — avec B, les cibles T1/T2 changent de forme (une seule tuile « Cardio & activités ») et sont à réécrire AVANT le code (D-193, R15) ;
     · « GARDE » = vert avant ET après : ce que le chantier ne doit jamais défaire.
   Ce que ça NE COUVRE PAS : le doigt sur un vrai iPhone (clavier, défilement, zone sûre) — recette iPhone ; le calcul des calories (moteur gelé, C-KCAL) ; la durée totale (lot B6).
   Usage : node tools/banc_cardio_prepa.js   · code de sortie 0 tant que SEULES les cibles sont rouges.
   ⛔ OBSOLÈTE depuis le lot cardio (proposition A, 20/12/2026) — documenté le 22/12/2026, GO de Michel, SANS refonte : c'est un banc de MESURE de la phase de préparation, jamais enregistré dans le runner ni dans le registre. Il appelle `toggleCardio()` (ligne ~53),
   retirée du code applicatif par ce lot (R30 : la rangée « Cardio · optionnel » du bas n'existe plus) : REJOUÉ, il PLANTERAIT à cette ligne. Il est conservé tel quel comme TRACE de l'état d'avant (les mesures CARD-M2 « sous le pli » ont servi à décider).
   Les témoins vivants du cardio sont `tests/parcours/cardio_autonome.js` (banc : tools/banc_cardio_autonome.js) et `tests/parcours/cardio_synchro.js`. */
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.dirname(__dirname);
let ok = 0, garde = 0; const cibles = [], ko = [];
const t = (nom, cond, det, cible) => {
  if (cond) { ok++; console.log('   OK  ' + nom); }
  else if (cible) { cibles.push(nom); console.log('🎯 CIBLE (rouge attendu avant le code) ' + nom + (det ? '  >> ' + det : '')); }
  else { garde++; ko.push(nom); console.log('❌ ROUGE ' + nom + (det ? '  >> ' + det : '')); }
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const J = (x) => JSON.stringify(x);

(async () => {
  await new Promise((r) => srv.listen(0, r)); const PORT = srv.address().port;
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const cx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pg = await cx.newPage(); const erreurs = [];
  pg.on('pageerror', (e) => erreurs.push(String(e && e.message || e).slice(0, 160))); pg.on('dialog', (d) => d.accept());
  await pg.addInitScript(() => { if (sessionStorage.getItem('__cp')) return; sessionStorage.setItem('__cp', '1'); localStorage.clear(); localStorage.setItem('ft4_ob2', '1'); localStorage.setItem('ft4_guide_shown', '1'); localStorage.setItem('ft4_wn_seen', '99'); });
  await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.waitForTimeout(1300);
  const haut = (sel) => `(() => { const e = document.querySelector(${J(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; })()`;
  const pli = 844 - 70;   // le bas de l'écran moins la barre de navigation (~70 px) : ce qui est RÉELLEMENT visible sans défiler

  /* ① AVANT LA SÉANCE : où est l'accès au cardio ? */
  await pg.evaluate(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 500)); });
  const tuiles = await pg.evaluate(`Array.from(document.querySelectorAll('.la-go button')).map((e) => (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 30))`);
  const cardioAvant = await pg.evaluate(haut('#log-cardio'));
  t('CARD-T2 « Cardio » est une TUILE de l\'écran Séance, au même niveau que « Séance libre », « Programme » et « Autre activité » (proposition A : un tap = on est dans le cardio)', tuiles.some((x) => /^Cardio\b/i.test(x)), J({ tuiles }), true);
  t('CARD-M1 MESURE (avant la séance) : l\'accès actuel « Cardio · optionnel » est sous « Autres options », sous les cartes de types de séance (y = ' + (cardioAvant && cardioAvant.top) + ' px sur 844)', !!cardioAvant && cardioAvant.top > 400, J({ cardioAvant }));

  /* ② PENDANT UNE SÉANCE DE 4 EXERCICES : le cardio est-il visible sans défiler ? */
  await pg.evaluate(async () => {
    const sets = (n) => Array.from({ length: n }, () => ({ kg: 60, reps: 8, type: 'N' }));
    S.wkt = { date: today(), startHour: 10, progLabel: 'C', startTs: Date.now() - 600000, exs: [{ name: 'Squat à la Barre', sets: sets(4) }, { name: 'Développé Couché', sets: sets(4) }, { name: 'Tractions (Pull-up)', sets: sets(3) }, { name: 'Curl Barre', sets: sets(3) }] };
    _expandedEx = 0; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 500)); });
  const cardioPendant = await pg.evaluate(haut('#log-cardio'));
  t('CARD-T1 ⭐ PENDANT une séance de 4 exercices, un accès au cardio est VISIBLE sans défiler (proposition A : « ＋ Cardio avant » en haut, « ＋ Cardio après » juste sous les exercices)', !!cardioPendant && cardioPendant.bottom <= pli, J({ cardioPendant, pli }), true);
  t('CARD-M2 MESURE (pendant la séance) : la rangée « Cardio · optionnel » est sous le pli (y = ' + (cardioPendant && cardioPendant.top) + ' px pour un écran de 844)', !!cardioPendant && cardioPendant.top > 780, J({ cardioPendant }));

  /* ③ CARDIO SEUL : saisie puis enregistrement — où est le bouton qui ENREGISTRE ? */
  await pg.evaluate(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 300)); toggleCardio(); await new Promise((r) => setTimeout(r, 150)); setCardioField('type', 'tapis', 'apres'); setCardioField('duration', '30', 'apres'); await new Promise((r) => setTimeout(r, 400)); });
  const bout = await pg.evaluate(`Array.from(document.querySelectorAll('#s-log button')).filter((e) => /Enregistrer le cardio|C.est noté|Terminer/.test(e.innerText || '')).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 30), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })`);
  const vrai = bout.find((x) => /Enregistrer le cardio/.test(x.t));
  t('CARD-T3 ⭐ CARDIO SEUL : le bouton qui ENREGISTRE vraiment est visible sans défiler une fois la durée saisie', !!vrai && vrai.bottom <= pli, J({ bout, pli }), true);
  t('CARD-T4 ⭐ CARDIO SEUL : UN SEUL bouton d\'enregistrement (aujourd\'hui « ✓ C\'est noté » replie seulement, « 🏁 Enregistrer le cardio » enregistre : deux boutons proches)', bout.length === 1, J({ bout }), true);
  t('CARD-M3 MESURE : le cardio seul ouvre l\'état « séance ouverte » sans exercice (S.wkt.exs = []) et le bouton qui enregistre existe', !!vrai && (await pg.evaluate(`(() => !!S.wkt && Array.isArray(S.wkt.exs) && S.wkt.exs.length === 0 && !!S.wkt.cardio && S.wkt.cardio.duration === 30)()`)), J({ vrai }));

  /* ④ GARDES : ce que le chantier ne doit jamais défaire */
  const fin = await pg.evaluate(async () => { try { await finishWorkout(); } catch (e) { return { err: String(e && e.message || e) }; }
    const s = (S.sessions || [])[0]; return { n: (S.sessions || []).length, exs: s && (s.exs || s.exercises || []).length, cardio: !!(s && (s.cardio || s.cardioAvant)), genre: s && typeof _genreSeance === 'function' ? _genreSeance(s) : null, autre: !!(s && s.autre) }; });
  t('CARD-G1 GARDE : un cardio SEUL enregistré est UNE séance (exs vide, bloc cardio présent, pas une « autre activité »)', fin && fin.n === 1 && fin.exs === 0 && fin.cardio === true && fin.autre === false, J(fin));
  await pg.evaluate(async () => { S.wkt = null; goScreen('log'); try { renderLog(); } catch (e) {} await new Promise((r) => setTimeout(r, 300)); openAutreActivite(); await new Promise((r) => setTimeout(r, 500)); });
  const autre = await pg.evaluate(`(() => { const s = document.getElementById('au-save-btn'); if (!s) return null; const r = s.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), types: document.querySelectorAll('#au-types button, [onclick*="auChoisirType"]').length }; })()`);
  t('CARD-G2 GARDE : dans « Autre activité », le bouton Enregistrer est VISIBLE sans défiler dès l\'ouverture de la fiche', !!autre && autre.bottom <= 844, J({ autre }));
  const sessAvant = await pg.evaluate(`(S.sessions || []).length`);
  const requis = await pg.evaluate(async () => { const c = Array.from(document.querySelectorAll('#ov-autre button')).find((e) => /^\s*🚶\s*Marche\s*$/.test(e.innerText || '')); if (c) c.click(); await new Promise((r) => setTimeout(r, 150));
    const d = document.getElementById('au-duree'); const vide = d ? d.value === '' : null; const s = document.getElementById('au-save-btn'); if (s) s.click(); await new Promise((r) => setTimeout(r, 300));
    const err = (document.getElementById('au-err') || {}).innerText || ''; return { dureeVide: vide, erreur: err }; });
  t('CARD-M4 MESURE : « Autre activité » exige une DURÉE (aucune valeur par défaut, 1 à 1440 min) : 4 gestes au minimum — tuile, type, durée, Enregistrer', requis.dureeVide === true && /dur[ée]e/i.test(requis.erreur), J(requis));
  await pg.evaluate(async () => { const d = document.getElementById('au-duree'); d.value = '30'; d.dispatchEvent(new Event('input', { bubbles: true })); const s = document.getElementById('au-save-btn'); s.click(); await new Promise((r) => setTimeout(r, 400)); });
  const apres = await pg.evaluate(`(() => { const l = S.sessions || []; const a = l.find((s) => s && s.autre); return { n: l.length, autre: !!a, genre: a && typeof _genreSeance === 'function' ? _genreSeance(a) : null, trainCompte: typeof _seancesTrain === 'function' ? _seancesTrain(l).length : null }; })()`);
  t('CARD-G3 GARDE : une « Autre activité » enregistrée est une ACTIVITÉ, jamais une séance d\'entraînement (ne compte pas dans `_seancesTrain`, ne nourrit ni la récupération ni les bilans de séance)', apres.autre === true && apres.n === sessAvant + 1 && apres.trainCompte === 1, J({ sessAvant, apres }));
  t('CARD-E aucune erreur JavaScript pendant tout le parcours', erreurs.length === 0, J(erreurs));

  await b.close(); srv.close();
  console.log('\n──── ' + ok + ' OK / ' + garde + ' ROUGE(S) NON ATTENDU(S) / ' + cibles.length + ' CIBLE(S) rouge(s) attendue(s) avant le code ────');
  ko.forEach((k) => console.log('  rouge : ' + k));
  process.exit(garde ? 1 : 0);
})().catch((e) => { console.error('CRASH : ' + (e && e.stack || e)); console.log('\n0 OK / 1 rouge'); try { srv.close(); } catch (x) {} process.exit(2); });
