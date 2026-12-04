/* ═══════════════════════════════════════════════════════════════════════════════════════════════
   ⏱️ L'HORLOGE VIRTUELLE DES PASSES (D-031 sans dépendance horaire — Lot 1, 30/11/2026 ; décisions D-196 → D-199)
   ═══════════════════════════════════════════════════════════════════════════════════════════════
   ⛔ POURQUOI : une passe jouée à 01 h 10, à 14 h ou à 22 h ne joue pas la même chose — les témoins lisent l'horloge
   RÉELLE (bascule du soir de 20 h, jour UTC ≠ jour de Paris, nuits de changement d'heure…). La règle d'exploitation a
   contourné ce défaut par un créneau ; ce fichier le SUPPRIME : le lanceur choisit UN décalage constant, et tout
   processus de la passe voit `Date.now() = temps réel + décalage`.

   ⭐ DÉCALER, JAMAIS FIGER, JAMAIS ACCÉLÉRER. Seul « maintenant » est décalé. Les minuteurs, `performance.now` et
   `process.hrtime` ne changent pas : un chronomètre qui ne compte plus, un repos qui dérive, une pause qui ne
   s'arrête pas rougissent EXACTEMENT comme avant. (Les « faux minuteurs » de Playwright ne sont pas la règle par
   défaut : ils restent réservés aux tests qui les demandent — et leur réglage s'applique APRÈS le nôtre.)

   ⭐ DEUX HEURES À NE JAMAIS CONFONDRE (précision de Michel, 30/11/2026) :
     · l'HEURE RÉELLE DE LANCEMENT (HRL) : l'horloge de la machine quand le lanceur démarre la passe. Seule la règle
       d'exploitation du créneau (docs/D031-ACCELEREE.md §5) en parle, et seulement tant que ce chantier n'est pas qualifié ;
     · l'HEURE VIRTUELLE DE RÉFÉRENCE (HVR) : ce que voient les tests au DÉPART — 08 h 00 de Paris par défaut, à la DATE
       RÉELLE du lancement (D-197). Variable `FT_HORLOGE_REF=HH:MM` (essais du soir, de la nuit, de l'après-midi).
   Dans le code : `lancementReelMs` (HRL, en ms réelles) et `ref` (HVR, « HH:MM » de Paris). Ne jamais les mélanger.

   ⭐ UNE SEULE SOURCE DE VÉRITÉ pour le calage (`calage`, sérialisable : aucune référence externe), TROIS points
   d'injection : le processus Node, chaque contexte `vm` (le backend Code.js simulé a son propre `Date`) et chaque
   contexte Playwright (script d'initialisation, posé par le garde réseau dans `installerContexte` — le même
   « point de passage unique » que le refus réseau). Chargé par le garde, donc par NODE_OPTIONS dans TOUT enfant.

   ⛔ CE QUE LA MESURE (Playwright 1.63.0, Chrome 158) A IMPOSÉ — chaque ligne a un témoin D031S-VIII et une mutation :
     · `Date.now` NON énumérable : Playwright recopie les propriétés énumérables de l'ancien `Date` sur le sien ; avec un
       calage naïf, `clock.install` + `fastForward` n'avancent plus (3 ms au lieu de 95 001) — le masquage même qu'on veut éviter ;
     · `Intl.DateTimeFormat#format()` et `#formatToParts()` SANS argument lisent l'heure réelle : recalés ;
     · `class X extends Date` perd son prototype avec un calage naïf : `Reflect.construct(…, new.target)` ;
     · le contexte `vm` d'un test peut recevoir le `Date` de l'hôte : marque `Symbol.for('ft.horloge')`, jamais de double décalage ;
     · tout code qui compare `Date.now()` à une horloge du SYSTÈME (date d'un fichier…) doit lire `__FT_HORLOGE.reel()`.
   NE COUVRE PAS : `Temporal` (Chrome ≥ 144), les `Worker`/`SharedWorker`, `performance.timeOrigin` — l'app n'en emploie aucun
   et D031S-VIII ⑦ le vérifie à chaque passe (une apparition fait rougir) ; un test qui lit l'heure par un autre canal.
   `FT_HORLOGE=reel` : interrupteur unique — ni décalage ni fuseau imposé (le comportement d'avant : créneau du §5 applicable).
   ═══════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';
const FUSEAU = 'Europe/Paris';
const REF_DEFAUT = '08:00';
const NATIF_NOW = Date.now.bind(Date);                       // l'horloge RÉELLE, capturée avant tout calage

/* Les BASCULES HORAIRES de l'application (heure de Paris) — relevé du 30/11/2026, à tenir à jour si un seuil apparaît :
   5 (période « nuit », coach) · 7 (badge early_bird) · 11 (repas par défaut : petit-déjeuner → déjeuner) · 12 (coach : matin → après-midi)
   · 15 (repas : déjeuner → collation) · 18 (repas : dîner ; coach : soirée ; tendance « du soir ») · 20 (`_estLeSoir`, bloc « Ce qu'il te reste »)
   · 22 (badge night_owl ; coach : nuit). Une passe doit rester DANS SON RÉGIME : entre deux bascules, l'app se comporte pareil. */
const SEUILS_APP = [5, 7, 11, 12, 15, 18, 20, 22];

// ── 1. le calcul du décalage : pur, sans effet de bord, testable à n'importe quelle HRL ──
function partiesParis(ms) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {}; for (const p of f.formatToParts(ms)) if (p.type !== 'literal') o[p.type] = +p.value;
  return o;
}
const ecartParis = (ms) => { const p = partiesParis(ms); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
function instantParis(a, m, j, h, mi) {                      // l'instant UTC du mur « jj/mm/aaaa hh:mi » à Paris
  const mur = Date.UTC(a, m - 1, j, h, mi, 0);
  let t = mur - ecartParis(mur);                             // 1ʳᵉ approximation
  t = mur - ecartParis(t);                                   // affinage : l'écart se lit à l'instant trouvé (changement d'heure)
  return t;
}
function analyseRef(s) {                                     // « 08:00 » → { h, mi } ; null si illisible
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s == null ? '' : s));
  return m && +m[1] < 24 && +m[2] < 60 ? { h: +m[1], mi: +m[2] } : null;
}
function decalageMs(lancementReelMs, ref) {                  // ref = { h, mi } = la HVR voulue AU DÉPART, à la date de Paris du lancement
  const p = partiesParis(lancementReelMs);
  return instantParis(p.year, p.month, p.day, ref.h, ref.mi) - lancementReelMs;
}
const minutesParis = (ms) => { const p = partiesParis(ms); return p.hour * 60 + p.minute; };
function regimeDe(minutes) {                                 // l'intervalle [bas, haut[ (en minutes de Paris) entre deux bascules de l'app
  let bas = 0, haut = 24 * 60;
  for (const h of SEUILS_APP) { if (h * 60 <= minutes) bas = h * 60; else { haut = h * 60; break; } }
  return { bas, haut };
}

// ── 2. le calage d'un « monde » JavaScript (processus, contexte vm, page) — sérialisable : AUCUNE référence externe ──
function calage(G, off) {
  const SYM = G.Symbol.for('ft.horloge');
  if (G.Date[SYM]) return;                                   // déjà calé : jamais de double décalage
  const N = G.Date;
  function D(...a) {
    if (!new.target) return new N(N.now() + off).toString();                              // `Date()` appelé en fonction
    return G.Reflect.construct(N, a.length ? a : [N.now() + off], new.target);            // un sous-classement `extends Date` garde son prototype
  }
  D.prototype = N.prototype; G.Object.setPrototypeOf(D, N);
  // [!] NON énumérable : Playwright recopie les propriétés énumérables de l'ancien Date sur le sien — sinon `install` + `fastForward` cessent d'avancer.
  G.Object.defineProperty(D, 'now', { value: () => N.now() + off, enumerable: false, writable: true, configurable: true });
  G.Object.defineProperty(D, 'name', { value: 'Date' });
  G.Object.defineProperty(D, SYM, { value: true });
  G.Object.defineProperty(N.prototype, 'constructor', { value: D, writable: true, configurable: true });
  G.Date = D;
  try {                                                      // `Intl.DateTimeFormat#format()` SANS argument lit l'heure RÉELLE : on le recale
    const P = G.Intl.DateTimeFormat.prototype, gf = G.Object.getOwnPropertyDescriptor(P, 'format'), ftp = P.formatToParts;
    G.Object.defineProperty(P, 'format', { configurable: true, get() { const f = gf.get.call(this); return (d) => f(d === undefined ? D.now() : d); } });
    G.Object.defineProperty(P, 'formatToParts', { configurable: true, writable: true, value: function (d) { return ftp.call(this, d === undefined ? D.now() : d); } });
  } catch (e) { /* Intl indisponible : rien à recaler */ }
}
const SOURCE = (off) => '(' + calage + ')(globalThis,' + off + ')';

// ── 3. ce que le lanceur a DÉCLARÉ (variables posées UNE fois, héritées par tous les enfants) ──
function lireEtat(env) {
  if (env.FT_HORLOGE === 'reel') return { mode: 'réelle-déclarée' };
  const decl = env.FT_HORLOGE_DECALAGE_MS;
  if (decl === undefined || decl === '') return { mode: 'réelle-implicite' };      // aucune déclaration : le comportement d'avant
  const off = Number(decl);
  if (!Number.isFinite(off)) return { mode: 'incohérente', raison: 'décalage non numérique (« ' + String(decl).slice(0, 30) + ' »)' };
  const lanc = env.FT_HORLOGE_LANCEMENT_REEL_MS === undefined || env.FT_HORLOGE_LANCEMENT_REEL_MS === '' ? null : Number(env.FT_HORLOGE_LANCEMENT_REEL_MS);
  return { mode: 'virtuelle', decalage: off, ref: env.FT_HORLOGE_REF || REF_DEFAUT, lancementReelMs: Number.isFinite(lanc) ? lanc : null };
}
const ETAT = lireEtat(process.env);
const actif = ETAT.mode === 'virtuelle';
if (actif) {
  calage(globalThis, ETAT.decalage);
  const vm = require('vm'), cc = vm.createContext;
  vm.createContext = function (o, opt) { const c = cc.call(this, o, opt); vm.runInContext(SOURCE(ETAT.decalage), c); return c; };     // le backend simulé voit LE MÊME « maintenant »
}
/* `__FT_HORLOGE` : ce que le code de l'INFRASTRUCTURE doit lire quand il compare l'heure à une horloge du système (date d'un fichier…). */
Object.defineProperty(globalThis, '__FT_HORLOGE', {
  value: { mode: ETAT.mode, actif, decalage: actif ? ETAT.decalage : 0, ref: actif ? ETAT.ref : null, lancementReelMs: actif ? ETAT.lancementReelMs : null, reel: NATIF_NOW },
  configurable: true,
});

// ── 4. ce que le lanceur exporte (pur : testable) ──
function exporter(ref, lancementReelMs) {
  const r = analyseRef(ref); if (!r) throw new Error('heure de référence illisible (attendu HH:MM) : ' + ref);
  return { FT_HORLOGE_DECALAGE_MS: String(decalageMs(lancementReelMs, r)), FT_HORLOGE_LANCEMENT_REEL_MS: String(lancementReelMs),
    FT_HORLOGE_REF: String(r.h).padStart(2, '0') + ':' + String(r.mi).padStart(2, '0'), TZ: FUSEAU };
}

module.exports = {
  FUSEAU, REF_DEFAUT, SEUILS_APP, etat: ETAT, actif, decalage: actif ? ETAT.decalage : 0, reel: NATIF_NOW,
  calage, SOURCE, partiesParis, instantParis, analyseRef, decalageMs, minutesParis, regimeDe, lireEtat, exporter,
  pourContexte: async (ctx) => { if (actif) await ctx.addInitScript(SOURCE(ETAT.decalage)); return actif; },     // appelé par le garde, à chaque contexte Playwright
};

if (require.main === module || (process.argv[1] && require('path').resolve(process.argv[1]) === __filename)) {
  /* CLI du lanceur : node tests/_horloge.js --export | --json | --etat [--heure HH:MM]
     ⛔ Reconnue à l'ARGUMENT du processus, pas à `require.main` : le garde réseau (NODE_OPTIONS) charge CE module avant le script, donc il est déjà en cache
        et `require.main` ne le désigne plus — la ligne de commande n'affichait RIEN, et un lanceur qui fait `eval "$(…)"` aurait lancé la passe à l'heure
        RÉELLE sans le dire (mesuré par tools/banc_horloge.js A5). Les lanceurs refusent en plus de démarrer si rien n'est déclaré.
     ⭐ IDEMPOTENT : si la passe a DÉJÀ déclaré son horloge (variables héritées d'un lanceur parent), il redonne CES valeurs — un décalage
        n'est calculé qu'UNE fois par passe, sinon deux processus ne verraient pas le même « maintenant ». */
  const arg = process.argv.slice(2), i = arg.indexOf('--heure');
  let sortie;
  if (process.env.FT_HORLOGE === 'reel') sortie = { FT_HORLOGE: 'reel' };
  else if (ETAT.mode === 'virtuelle') sortie = { FT_HORLOGE_DECALAGE_MS: process.env.FT_HORLOGE_DECALAGE_MS, FT_HORLOGE_LANCEMENT_REEL_MS: process.env.FT_HORLOGE_LANCEMENT_REEL_MS || '',
    FT_HORLOGE_REF: ETAT.ref, TZ: FUSEAU };
  else {
    const ref = i >= 0 ? arg[i + 1] : (process.env.FT_HORLOGE_REF || REF_DEFAUT);
    try { sortie = exporter(ref, NATIF_NOW()); } catch (e) { console.error(e.message); process.exit(2); }
  }
  if (arg.includes('--json')) console.log(JSON.stringify(sortie));
  else if (arg.includes('--etat')) console.log(JSON.stringify(Object.assign({ mode: ETAT.mode }, sortie)));
  else for (const k of Object.keys(sortie)) console.log('export ' + k + '=' + sortie[k]);
}
