/* ═════════════════════════════════════════════════════════════════════════════════════
   🗑️ F2-B · SERVEUR — une suppression voulue de séance est un FAIT ENREGISTRÉ, et elle est prioritaire à toute synchro normale (19/12/2026, option B de Michel)
   Bloc : B-F2BS (S = serveur ; B-F2B reste au client de N°2). Banc : tools/banc_f2b_serveur.js · contrôle négatif : tools/mut_f2b_serveur.py
   Contrat (Claude N°2, `S.sessSupprimees`) : registre [{i, d, r?}] ; supprimée ssi d > r ; fusion par identité = plus grand d ET plus grand r ; identité = `id` sinon `ts`, `^[0-9A-Za-z_-]{1,64}$`.

   CONDUIT : le VRAI Code.js exécuté en local (vm Node, `serveur()` de nut_secu_p1.js) par sa vraie porte `doPost` (saveProfile) et `doGet` (loadProfile).
   OBSERVE : la liste des séances et le registre tels que STOCKÉS (après décompression réelle), chaque réponse brute, le journal `Logger`.
   SIMULÉ : les services Google (propriétés en mémoire, compression réelle).
   NE COUVRE PAS : le vrai déploiement Apps Script, le CLIENT (state.js de N°2 : ce banc ne l'exécute pas ; l'alignement de l'identité est vérifié par des cas écrits ici d'après son code, pas par son exécution),
     la restauration administrateur d'un fichier (`handleAdminRestore_`, non modifiée), la concurrence entre vrais processus (le verrou de `saveProfile` est celui de F2-A′, déjà éprouvé par B-F2A section F).
   ⛔⛔ DONNÉES INVENTÉES SEULEMENT : adresses du domaine réservé example.test (RFC 2606), séances de chiffres fabriqués.
   ═════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const path = require('path');
const P1 = require('./nut_secu_p1.js');
const AIDE = require('../../tools/aide_restauration_v4.js');
const fs = require('fs');
const { execFileSync } = require('child_process');
const F2B_AVANT = require('./f2b_avant.js');
const RACINE = path.join(__dirname, '..', '..');
const serveurQ = (o) => AIDE.envelopper(P1.serveur(o));
const J = JSON.stringify;
const copie = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const SECT = process.env.F2B_SEULEMENT || '';
const voulu = (x) => !SECT || SECT.split(',').indexOf(x) >= 0;

const JOUR = 86400000, T0 = Date.UTC(2026, 7, 1);
const dateDe = (i) => new Date(T0 + i * JOUR).toISOString().slice(0, 10);
const seance = (i, p, o) => Object.assign({ id: (p || 's') + String(i).padStart(4, '0'), date: dateDe(i), ts: T0 + i * JOUR, startHour: 18, duration: 3600, volume: 500 + i,
  exs: [{ name: 'Développé couché', sets: [{ kg: 60 + (i % 20), reps: 8, done: true, type: 'normal' }] }], synced: true }, o || {});
const seances = (a, b, p) => { const l = []; for (let i = a; i <= b; i++) l.push(seance(i, p)); return l; };
const idsDe = (l) => (l || []).filter((s) => s && typeof s === 'object').map((s) => s.id);

let _n = 0;
const mailDe = (tag) => 'f2b-' + (tag || 'x') + '-' + (++_n) + '@example.test';
const compteAvec = (X, mail, sessions, extra) => X.ctx.saveUserData_(mail, Object.assign({ email: mail, profile: { name: 'N' }, prs: {}, sessions: copie(sessions) }, extra || {}));
const envoyer = (X, mail, sessions, champs) => { const r = X.envoi(mail, Object.assign(sessions === undefined ? {} : { sessions: copie(sessions) }, champs || {})); return (r && r.j) || r || {}; };   // la réponse JSON déjà lue
const compte = (X, mail) => X.lireCompte(mail) || {};
const lire = (X, mail) => compte(X, mail).sessions;
const registre = (X, mail) => compte(X, mail).sessSupprimees;
const CODE = '4242';
const poserCode = (X, mail) => { const sel = 'f2bsel01'; X.props['auth_' + mail] = sel + '$' + X.ctx._sha256hex_(sel + '|' + CODE); };   // loadProfile n'est lisible que par son propriétaire : un code posé, comme B-F2A
const lireProfil = (X, mail) => { poserCode(X, mail); return X.get({ action: 'loadProfile', email: mail, authCode: CODE }); };
const MAINT = () => Date.now();

/** L'ORACLE du contrat, écrit À PART (boucles naïves, pas de tables) : la liste d'identités que le registre déclare supprimées. */
const identiteClient = (s) => { if (!s || typeof s !== 'object') return ''; const v = (s.id != null && s.id !== '') ? s.id : s.ts; if (v == null || v === '') return ''; const i = String(v); return /^[0-9A-Za-z_-]{1,64}$/.test(i) ? i : ''; };
const supprimeeSelon = (reg, i) => { if (!i) return false; for (let k = 0; k < reg.length; k++) if (reg[k].i === i) return (+reg[k].d || 0) > (+reg[k].r || 0); return false; };
const fusionOracle = (a, b) => { const m = {}; a.concat(b).forEach((e) => { const o = m[e.i] || (m[e.i] = { i: e.i, d: 0, r: 0 }); if ((+e.d || 0) > o.d) o.d = +e.d; if ((+e.r || 0) > o.r) o.r = +e.r; }); return Object.keys(m).sort().map((i) => { const e = { i, d: m[i].d }; if (m[i].r) e.r = m[i].r; return e; }); };

/** Un générateur pseudo-aléatoire reproductible (aucune dépendance à l'horloge). */
function prng(graine) { let s = graine >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ═══════════════════════════ Z — les fonctions pures : le contrat, éprouvé SANS séance ═══════════════════════════ */
function sectionZ(t) {
  console.log('\n── Z · le registre : normalisation, fusion (commutative · associative · idempotente), identité, supprimée ssi d > r ──');
  const X = serveurQ(), C = X.ctx, now = MAINT();
  const f = (a, b) => C._sessSupprFusion_(a, b).liste;
  const A = [{ i: 's1', d: now - 5000 }, { i: 's2', d: now - 4000, r: now - 1000 }];
  const B = [{ i: 's1', d: now - 3000, r: now - 2000 }, { i: 's3', d: now - 100 }];
  t('F2B-Z01 · la fusion = plus grand d ET plus grand r par identité (oracle écrit à part)', J(f(A, B)) === J(fusionOracle(A, B)), J(f(A, B)));
  t('F2B-Z02 · COMMUTATIVE : fusion(A,B) = fusion(B,A)', J(f(A, B)) === J(f(B, A)));
  const Cc = [{ i: 's2', d: now - 50 }, { i: 's4', d: now - 10, r: now - 5 }];
  t('F2B-Z03 · ASSOCIATIVE : (A∪B)∪C = A∪(B∪C)', J(f(f(A, B), Cc)) === J(f(A, f(B, Cc))));
  t('F2B-Z04 · IDEMPOTENTE : fusion(A,A) = fusion(A,[])', J(f(A, A)) === J(f(A, [])));
  /* au hasard : 200 triplets de registres (graine fixe) — l'ordre des appareils ne change JAMAIS le résultat */
  const rnd = prng(20261219); let mauvais = 0;
  for (let n = 0; n < 200; n++) {
    const gen = () => { const l = []; for (let k = 0; k < 1 + Math.floor(rnd() * 6); k++) { const e = { i: 's' + Math.floor(rnd() * 5), d: now - Math.floor(rnd() * 100000) }; if (rnd() < 0.5) e.r = now - Math.floor(rnd() * 100000); l.push(e); } return l; };
    const a = gen(), b = gen(), c = gen();
    const g1 = J(f(f(a, b), c)), g2 = J(f(c, f(b, a))), g3 = J(f(a, f(c, b)));
    if (g1 !== g2 || g1 !== g3 || g1 !== J(fusionOracle(fusionOracle(a, b), c))) mauvais++;
  }
  t('F2B-Z05 · 200 triplets tirés au hasard : tous les ordres donnent le même registre ET le même que l\'oracle', mauvais === 0, mauvais + ' écarts');
  const sale = [null, 7, 'x', [], { i: 's9' }, { i: 's9', d: 0 }, { i: 's9', d: -3 }, { i: 's9', d: 'abc' }, { i: 'a b', d: now - 1 }, { i: '', d: now - 1 }, { i: 'é', d: now - 1 }, { i: 'x'.repeat(65), d: now - 1 },
    { i: { a: 1 }, d: now - 1 }, { i: ['s'], d: now - 1 }, { i: 's9', d: now + 3 * JOUR }, { i: 's9', d: Infinity }, { i: 's9', d: NaN }];
  t('F2B-Z06 · entrées illisibles ou hors contrat ignorées (identité hors `^[0-9A-Za-z_-]{1,64}$`, instant nul/négatif/absurde/dans plus de 24 h)', f([], sale).length === 0, J(f([], sale)));
  t('F2B-Z07 · une entrée avec SEULEMENT un r valide est gardée (le registre ne perd pas un rétablissement)', J(f([], [{ i: 's5', r: now - 10 }])) === J([{ i: 's5', d: 0, r: now - 10 }]) || J(f([], [{ i: 's5', r: now - 10 }])) === J([{ i: 's5', d: 0, r: now - 10 }]));
  t('F2B-Z08 · un numéro et sa chaîne sont la MÊME identité (123 / "123")', J(f([{ i: 123, d: now - 9 }], [{ i: '123', d: now - 8 }])) === J([{ i: '123', d: now - 8 }]), J(f([{ i: 123, d: now - 9 }], [{ i: '123', d: now - 8 }])));
  t('F2B-Z08b · un numéro SEUL est une identité valide (le client peut envoyer i:123) : conservé en chaîne', J(f([], [{ i: 123, d: now - 9 }])) === J([{ i: '123', d: now - 9 }]) && J(f([{ i: 456, d: now - 7 }], [])) === J([{ i: '456', d: now - 7 }]), J(f([], [{ i: 123, d: now - 9 }])));
  t('F2B-Z09 · registre non liste (chaîne, objet, nombre, null) : rien n\'est lu, rien n\'est effacé', ['x', {}, 5, null, undefined].every((v) => J(f(A, v)) === J(f(A, []))));
  /* supprimée ssi d > r (égalité = PAS supprimée) */
  const reg = [{ i: 'a', d: 10, r: 10 }, { i: 'b', d: 11, r: 10 }, { i: 'c', d: 10, r: 11 }, { i: 'd', d: 10 }];
  t('F2B-Z10 · supprimée ssi d > r : égalité = non, d>r = oui, r>d = non, r absent = oui', ['a', 'b', 'c', 'd'].map((i) => C._sessSupprActive_(reg, i)).join() === 'false,true,false,true');
  t('F2B-Z11 · identité inconnue ou vide : jamais supprimée', !C._sessSupprActive_(reg, 'zz') && !C._sessSupprActive_(reg, '') && !C._sessSupprActive_(null, 'a'));
  /* l'identité de suppression = celle du CLIENT (state.js `_sessIdentite`) : id d'abord, ts à défaut, jamais de repli si l'id est invalide */
  const cas = [{ id: 1731000000010, ts: 1731000000099 }, { ts: 1731000000020 }, { date: '2026-01-01' }, { id: '', ts: 55 }, { id: 'a b', ts: 55 }, { id: 0, ts: 55 }, { id: 'ok_1-A' }, null, [], 'x', { id: 'x'.repeat(65) }, { id: { a: 1 }, ts: 4 }];
  t('F2B-Z12 · l\'identité serveur = l\'identité du client sur 12 cas (id d\'abord, ts à défaut, id invalide ⇒ AUCUNE identité)', cas.every((s) => C._sessSupprId_(s) === identiteClient(s)), cas.map((s) => C._sessSupprId_(s) + '/' + identiteClient(s)).join(' | '));
  const retire = C._sessSupprAppliquer_([seance(1), seance(2), { date: 'sans identité' }, 'pas un objet', null, seance(3)], [{ i: 's0001', d: now - 5 }, { i: 's0003', d: now - 5, r: now - 1 }, { i: 'undefined', d: now - 5 }, { i: 'null', d: now - 5 }]);
  const egal = C._sessSupprAppliquer_([seance(1), seance(2)], [{ i: 's0001', d: now - 5, r: now - 5 }, { i: 's0002', d: now - 5, r: now - 6 }]);
  t('F2B-Z13b · égalité d = r : la séance n\'est PAS retirée (supprimée ssi d > r, strictement) ; d > r : retirée', J(idsDe(egal.liste)) === J(['s0001']) && egal.retirees === 1, J(egal));
  t('F2B-Z13 · le retrait ne touche QUE les identités supprimées : s0001 part ; s0003 (rétablie), la séance sans identité, l\'entrée non-objet et null restent', J(idsDe(retire.liste).filter((x) => x)) === J(['s0002', 's0003']) && retire.liste.length === 5 && retire.retirees === 1, J(retire));
  /* Z14 — « le serveur d'AVANT F2-B » est EXACTEMENT celui de master : c'est ce qui autorise le banc B-F2A à reconstruire les serveurs plus anciens malgré F2-B */
  if (process.env.F2B_SANS_Z14 === '1') return;   // contrôle négatif : les mutants doivent être tués par le COMPORTEMENT, pas par la comparaison d'octets
  const courant = fs.readFileSync(path.join(RACINE, 'Code.js'), 'utf8');
  const sans = F2B_AVANT.retablirF2B(courant);
  let avant = null;
  try { avant = execFileSync('git', ['show', 'd94cb722:Code.js'], { cwd: process.env.F2B_RACINE_GIT || RACINE, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { avant = null; }
  if (avant === null) console.log('   INFO  git indisponible ou commit absent de cette copie : Z14 NON VÉRIFIABLE ici (jamais compté comme un succès)');
  t('F2B-Z14 · retirer les six morceaux de F2-B redonne EXACTEMENT le Code.js de master d94cb722 (octet pour octet)' + (avant === null ? ' — NON VÉRIFIABLE (git absent)' : ''), avant !== null && sans === avant, sans === null ? 'repère introuvable' : (avant === null ? 'git absent' : 'écart de ' + Math.abs(sans.length - avant.length) + ' octets'));
  t('F2B-Z15 · …et les six morceaux sont tous présents dans le Code.js courant (retirer est possible, donc F2-B est bien là)', sans !== null && sans !== courant);
}

/* ═══════════════════════════ A — saveProfile / loadProfile : le vrai Code.js ═══════════════════════════ */
function sectionA(t) {
  console.log('\n── A · saveProfile / loadProfile : la suppression voulue est prioritaire, rien d\'autre n\'est retiré ──');
  const X = serveurQ(), base = seances(1, 60), now = MAINT();
  /* A1 — A supprime ; B périmé renvoie tout ; un nouvel appareil ne la revoit pas */
  let mail = mailDe('a1'); compteAvec(X, mail, base);
  const r1 = envoyer(X, mail, base.filter((s) => s.id !== 's0030'), { sessSupprimees: [{ i: 's0030', d: now - 1000 }] });
  t('F2B-A01 · A supprime s0030 : le serveur la RETIRE (59) et l\'accusé le dit (retenues 1, retirées 1, refusées 0, capacité annoncée)',
    lire(X, mail).length === 59 && idsDe(lire(X, mail)).indexOf('s0030') < 0 && r1.sessSupprimeesRetenues === 1 && r1.sessSupprimeesRetirees === 1 && r1.sessSupprimeesRefusees === 0 && r1.capSessSupprimees === true && r1.fusionSeances === true, J(r1).slice(0, 300));
  envoyer(X, mail, base);                                       // B, resté sur sa liste périmée : renvoie les 60 SANS registre
  t('F2B-A02 · B périmé renvoie les 60 séances sans registre : s0030 ne revient PAS (option B : la suppression est prioritaire à la synchro normale)', lire(X, mail).length === 59 && idsDe(lire(X, mail)).indexOf('s0030') < 0, lire(X, mail).length);
  const lp = lireProfil(X, mail);
  t('F2B-A03 · loadProfile (nouvel appareil) : s0030 absente, registre rendu, capacité annoncée', lp.j.sessions.length === 59 && idsDe(lp.j.sessions).indexOf('s0030') < 0 && J(lp.j.sessSupprimees) === J([{ i: 's0030', d: now - 1000 }]) && lp.j.capSessSupprimees === true, lp.t.slice(0, 200));
  /* A4 — un envoi plus court SANS registre ne supprime rien (D-157) */
  mail = mailDe('a4'); compteAvec(X, mail, base); envoyer(X, mail, base.slice(0, 50));
  t('F2B-A04 · D-157 : un envoi de 50 séances SANS registre ne retire rien (60)', lire(X, mail).length === 60 && registre(X, mail) === undefined);
  /* A5 — ancien client : aucune clé créée */
  mail = mailDe('a5'); compteAvec(X, mail, base.slice(0, 10)); const r5 = envoyer(X, mail, base.slice(0, 20));
  t('F2B-A05 · ancien client (sans champ) : comportement F2-A′ inchangé (20), aucune clé `sessSupprimees` créée dans le compte', lire(X, mail).length === 20 && !('sessSupprimees' in compte(X, mail)) && r5.sessSupprimeesRetenues === 0, J(Object.keys(compte(X, mail))));
  /* A6 — restauration explicite (r > d), puis nouvelle suppression */
  mail = mailDe('a6'); compteAvec(X, mail, base);
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0010', d: now - 5000 }] });
  t('F2B-A06a · s0010 supprimée (59)', lire(X, mail).length === 59);
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0010', d: now - 5000, r: now - 3000 }] });
  t('F2B-A06b · RESTAURATION EXPLICITE (r > d) : le client renvoie la séance avec son registre → elle est de nouveau acceptée (60)', lire(X, mail).length === 60 && idsDe(lire(X, mail)).indexOf('s0010') >= 0, lire(X, mail).length);
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0010', d: now - 1000, r: now - 3000 }] });
  t('F2B-A06c · …et une NOUVELLE suppression (d plus récent que r) la retire encore (59) : le dernier geste gagne', lire(X, mail).length === 59 && idsDe(lire(X, mail)).indexOf('s0010') < 0);
  /* A7 — un registre ANCIEN (d plus petit) arrivé après n'annule rien */
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0010', d: now - 9000 }] });
  t('F2B-A07 · un registre plus ANCIEN arrivé en retard n\'annule pas la suppression (le plus grand d est gardé)', lire(X, mail).length === 59 && J(registre(X, mail)) === J([{ i: 's0010', d: now - 1000, r: now - 3000 }]), J(registre(X, mail)));
  /* A8 — registre illisible : n'efface rien */
  mail = mailDe('a8'); compteAvec(X, mail, base, { sessSupprimees: [{ i: 's0001', d: now - 100 }] });
  const avant = J(registre(X, mail));
  ['texte', 12, { i: 's0002', d: now }, [null, 3, 'x', { i: '!!', d: 4 }], true].forEach((v) => envoyer(X, mail, base, { sessSupprimees: v }));
  t('F2B-A08 · registre reçu illisible (texte, nombre, objet, liste hors contrat) : le registre du serveur est INTACT et rien d\'autre n\'est retiré',
    J(registre(X, mail)) === avant && lire(X, mail).length === 59 && idsDe(lire(X, mail)).indexOf('s0001') < 0 && idsDe(lire(X, mail)).indexOf('s0002') >= 0, lire(X, mail).length);
  /* A9 — registre seul (pas de séances dans l'envoi) : filtre quand même */
  mail = mailDe('a9'); compteAvec(X, mail, base);
  envoyer(X, mail, undefined, { sessSupprimees: [{ i: 's0005', d: now - 10 }, { i: 's0006', d: now - 10 }] });
  t('F2B-A09 · un envoi SANS séances mais AVEC registre retire quand même les séances supprimées (58)', lire(X, mail).length === 58);
  /* A10 — rejeu idempotent */
  const apres = J(compte(X, mail).sessions) + J(registre(X, mail));
  envoyer(X, mail, undefined, { sessSupprimees: [{ i: 's0005', d: now - 10 }, { i: 's0006', d: now - 10 }] });
  t('F2B-A10 · rejouer le même envoi ne change plus rien (séances ET registre)', J(compte(X, mail).sessions) + J(registre(X, mail)) === apres);
  /* A11 — identités : numérique/chaîne, ts sans id, sans identité, pièges de chaîne */
  mail = mailDe('a11');
  const mixte = [{ id: 123, date: '2026-01-01', exs: [] }, { ts: 777, date: '2026-01-02', exs: [] }, { date: '2026-01-03', exs: [] }, { id: 'ab', date: '2026-01-04', exs: [] }, { id: 'a b', ts: 888, date: '2026-01-05', exs: [] }];
  compteAvec(X, mail, mixte);
  envoyer(X, mail, undefined, { sessSupprimees: [{ i: '123', d: now - 1 }, { i: '777', d: now - 1 }, { i: 'undefined', d: now - 1 }, { i: 'null', d: now - 1 }, { i: '888', d: now - 1 }, { i: 'a b', d: now - 1 }] });
  const rest = lire(X, mail);
  t('F2B-A11 · id numérique 123 = "123" (retirée) ; séance sans id mais avec ts 777 (retirée) ; séance SANS identité jamais retirée (même avec i="undefined"/"null") ; id invalide "a b" : pas de repli sur son ts 888 (gardée)',
    rest.length === 3 && rest.some((s) => !s.id && !s.ts) && rest.some((s) => s.id === 'ab') && rest.some((s) => s.id === 'a b'), J(rest.map((s) => s.id || s.ts || s.date)));
  /* A12 — défense en profondeur : une séance supprimée déjà présente dans la base n'est jamais RENDUE */
  mail = mailDe('a12'); compteAvec(X, mail, base, { sessSupprimees: [{ i: 's0020', d: now - 10 }] });
  const lp12 = lireProfil(X, mail);
  t('F2B-A12 · loadProfile ne rend JAMAIS une séance supprimée au registre, même si la base la contient encore (59) — la base, elle, n\'est pas touchée par une lecture', lp12.j.sessions.length === 59 && lire(X, mail).length === 60, lp12.j.sessions.length + '/' + lire(X, mail).length);
  /* A12b — le MÊME filtre sur la voie POST de loadProfile (deux sites dans Code.js : doGet et doPost) */
  const lp12b = X.post({ action: 'loadProfile', email: mail, authCode: CODE });
  t('F2B-A12b · loadProfile par la voie POST : mêmes garanties (séance supprimée jamais rendue, registre rendu, capacité annoncée)', lp12b.j && Array.isArray(lp12b.j.sessions) && lp12b.j.sessions.length === 59 && J(lp12b.j.sessSupprimees) === J([{ i: 's0020', d: now - 10 }]) && lp12b.j.capSessSupprimees === true, (lp12b.t || '').slice(0, 200));
  /* A13 — ordre des appareils : le résultat final ne dépend pas de l'ordre d'arrivée */
  const pA = [{ i: 's0001', d: now - 300 }, { i: 's0002', d: now - 200, r: now - 100 }], pB = [{ i: 's0001', d: now - 250, r: now - 240 }, { i: 's0003', d: now - 90 }];
  const finaux = [[pA, pB], [pB, pA], [pA, pB, pA]].map((ordre) => { const m = mailDe('a13'); compteAvec(X, m, base); ordre.forEach((p) => envoyer(X, m, base, { sessSupprimees: p })); return J(registre(X, m)) + '|' + J(idsDe(lire(X, m)).sort()); });
  t('F2B-A13 · deux appareils, trois ordres d\'arrivée (A,B · B,A · A,B,A) : MÊME registre et MÊME liste de séances', finaux[0] === finaux[1] && finaux[1] === finaux[2], finaux.join('\n'));
  /* A14 — instant absurde : la séance RESTE (sûreté d'abord) */
  mail = mailDe('a14'); compteAvec(X, mail, base);
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0040', d: now + 3 * JOUR }, { i: 's0041', d: 'hier' }, { i: 's0042', d: -5 }] });
  t('F2B-A14 · instants illisibles ou à plus de 24 h dans le futur : AUCUNE suppression enregistrée, les 60 séances restent (une suppression qu\'on ne sait pas dater ne coûte jamais une séance)', lire(X, mail).length === 60 && registre(X, mail) === undefined, J(registre(X, mail)));
  /* A15 — borne : aucune purge silencieuse */
  mail = mailDe('a15'); compteAvec(X, mail, base);
  const gros = []; for (let k = 0; k < 5003; k++) gros.push({ i: 'g' + k, d: now - 1000 });
  const r15 = envoyer(X, mail, base, { sessSupprimees: gros });
  t('F2B-A15a · borne à 5 000 entrées : 5 000 retenues, 3 identités neuves REFUSÉES et comptées dans l\'accusé, aucune entrée purgée', r15.sessSupprimeesRetenues === 5000 && r15.sessSupprimeesRefusees === 3 && registre(X, mail).length === 5000, J({ a: r15.sessSupprimeesRetenues, b: r15.sessSupprimeesRefusees }));
  const r15b = envoyer(X, mail, base, { sessSupprimees: [{ i: 'g0', d: now - 10 }, { i: 'g0', d: now - 500, r: now - 20 }, { i: 'neuve', d: now - 1 }] });
  const g0 = registre(X, mail).find((e) => e.i === 'g0');
  t('F2B-A15b · une fois la borne atteinte, une identité DÉJÀ connue continue de se mettre à jour (g0 : d et r), une neuve est refusée', g0 && g0.d === now - 10 && g0.r === now - 20 && r15b.sessSupprimeesRefusees === 1 && registre(X, mail).length === 5000, J(g0));
  /* A16 — un envoi qui retire des séances ne touche pas au reste du compte */
  mail = mailDe('a16'); compteAvec(X, mail, base, { weightLog: [{ date: '2026-08-01', kg: 80 }], prs: { Squat: { rm1: 100 } } });
  envoyer(X, mail, base, { sessSupprimees: [{ i: 's0030', d: now - 10 }] });
  const c16 = compte(X, mail);
  t('F2B-A16 · le reste du compte (pesées, records) est intact après une suppression', J(c16.weightLog) === J([{ date: '2026-08-01', kg: 80 }]) && J(c16.prs) === J({ Squat: { rm1: 100 } }));
  /* A18 — des identités qui ressemblent à des noms de l'objet JavaScript (valides pour le contrat) : ce sont des identités comme les autres */
  mail = mailDe('a18');
  const piege = [{ id: 'constructor', date: '2026-02-01', exs: [] }, { id: '__proto__', date: '2026-02-02', exs: [] }, { id: 'toString', date: '2026-02-03', exs: [] }, { id: 'hasOwnProperty', date: '2026-02-04', exs: [] }, { id: 'normale', date: '2026-02-05', exs: [] }];
  compteAvec(X, mail, piege);
  envoyer(X, mail, piege, { sessSupprimees: [{ i: 'constructor', d: now - 9 }, { i: '__proto__', d: now - 9 }, { i: 'toString', d: now - 9 }] });
  t('F2B-A18 · « constructor », « __proto__ », « toString » sont des identités ordinaires : retirées quand elles sont supprimées, « hasOwnProperty » et « normale » restent, rien ne plante', J(idsDe(lire(X, mail))) === J(['hasOwnProperty', 'normale']) && registre(X, mail).length === 3, J(idsDe(lire(X, mail))));
  /* A17 — la réponse d'erreur et de verrou garde la capacité (enveloppe unique) */
  const src = X.ctx._saveProfileRep_({ status: 'ok' }, 'RID');
  t('F2B-A17 · l\'enveloppe UNIQUE des réponses de saveProfile porte la capacité (`capSessSupprimees`) et `fusionSeances`', J(src).indexOf('capSessSupprimees') >= 0 && J(src).indexOf('fusionSeances') >= 0, J(src).slice(0, 200));
}

async function jouer(t, opts) {
  if (opts && opts.sansZ14) process.env.F2B_SANS_Z14 = '1';   // le runner D-031 ne dépend pas de git : Z14 (octets d'avant) reste dans tools/banc_f2b_serveur.js
  console.log('\n═══ B-F2BS. F2-B serveur — suppressions voulues de séances (le vrai Code.js) ═══');
  const garde = async (nom, f) => { try { await f(); } catch (e) { t('F2B-' + nom + '-PLANTAGE · la section ' + nom + ' s\'est arrêtée sur une erreur (ne prouve rien)', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); } };
  if (voulu('Z')) await garde('Z', () => sectionZ(t));
  if (voulu('A')) await garde('A', () => sectionA(t));
}
/* Point d'entrée du runner D-031 : même forme à 3 arguments que les modules stockage_* (le découpeur n'accepte que celle-là), préfixe d'identité `B-F2BS · ` jamais renommé. Z14 (octets d'avant, git) reste dans tools/banc_f2b_serveur.js : le runner ne dépend pas de git. */
async function tout(t, b, PORT) {
  process.env.F2B_SANS_Z14 = '1';
  await jouer((nom, ok, detail) => t('B-F2BS · ' + nom, ok, detail));
}
module.exports = { jouer, tout };
