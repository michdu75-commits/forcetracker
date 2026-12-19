/*!
 * Force Tracker — © 2026 Michel (michdu75@gmail.com). Tous droits réservés.
 * Code propriétaire. Toute reproduction, copie, distribution ou réutilisation,
 * totale ou partielle, est INTERDITE sans autorisation écrite de l'auteur.
 * All Rights Reserved — unauthorized copying or reuse is prohibited.
 */
// Déploiement backend : fix .claspignore (worker.js/food-health.js/translations.js ne doivent PAS partir dans Apps Script — worker.js contient `export` → cassait clasp push depuis mi-juillet). Ce commit re-déclenche le déploiement des changements backend accumulés (ADN sportif @ft-v464 + dayStateLog @ft-v549).
// Rechute du MÊME piège le 30/07/2026 : tools/exercices-muscles.js (générateur de la carte des exercices, créé le jour même) n'était pas ignoré → clasp push KO (« Unexpected token ILLEGAL: tools/exercices-muscles.gs ») → le fix leanMass n'était pas parti. `tools/**` ajouté à .claspignore ; cette ligne force le re-push complet. RÈGLE : tout NOUVEAU fichier .js hors backend → .claspignore IMMÉDIATEMENT.
// ═══════════════════════════════════════════════════════════
// Force Tracker — Google Apps Script v3.5
// (re-sync clasp : projet backend = Code.js + appsscript.json uniquement)
// Colle ce code dans script.google.com, remplace tout,
// puis clique "Déployer > Nouveau déploiement" (web app,
// "Tout le monde" pour l'accès), et copie la nouvelle URL.
// ═══════════════════════════════════════════════════════════

// Script Properties utilisées :
//   ANTHROPIC_API_KEY  — clé API Claude
//   KOFI_TOKEN         — token de vérification webhook Ko-fi (optionnel)
//   PREMIUM_EMAILS     — emails whitelist gratuits, séparés par virgule (accès indéfini)
//   PREMIUM_CODES      — codes payants, séparés par virgule (accès indéfini)
//   prem_{email}       — JSON {expiry:"YYYY-MM-DD", tier:"trial"|"monthly"} (accès daté)

// ───────────────────────────────────────────────────────────
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function userKey_(email) {
  return 'u_' + (email || '').toLowerCase().trim();
}

// SÉCURITÉ : les tokens d'admin ne sont PLUS en dur dans le code (repo public).
// Ils vivent dans les Script Properties (ADMIN_TOKEN, IDEES_TOKEN, BACKUP_TOKEN).
// Fail-closed : si la propriété est absente/vide/trop courte, l'accès est REFUSÉ.
function _checkTok_(propName, given) {
  // .trim() des deux côtés : robuste aux espaces/retours à la ligne invisibles
  // collés par erreur dans la Script Property ou l'URL.
  var stored = (PropertiesService.getScriptProperties().getProperty(propName) || '').trim();
  var g = String(given == null ? '' : given).trim();
  return stored.length >= 12 && g === stored;
}

// SHA-256 hexadécimal (pour l'authentification par code perso — jamais le code en clair).
function _sha256hex_(s){
  var raw=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  return raw.map(function(b){return ('0'+(b&0xff).toString(16)).slice(-2);}).join('');
}
// ─── Jeton des routes d'ADMINISTRATION (getIdees · getCustomEx · storeHealth · mailFails ·
// aiUsage · checkBackup). Le secret ne vit QUE dans les Script Properties.
//
// 🔴 CE QUI ÉTAIT FAUX AVANT (corrigé le 07/08/2026, faille trouvée le 04/08) — la version
// précédente vérifiait un HASH en dur, en croyant que « le token en clair n'est pas dans le
// repo public ». C'était FAUX : l'ancien jeton était écrit en clair dans `app.js`, à trois
// endroits — un fichier servi publiquement par GitHub Pages ET présent dans un dépôt public.
// Le hash côté serveur ne protégeait donc RIEN, puisque la clé était distribuée avec
// l'application. N'importe qui pouvait lire `?action=getIdees` → le NOM, l'E-MAIL et le
// MESSAGE de chaque testeur (jusqu'à 300 entrées).
// ⚠️ La leçon n'est pas « on a oublié » : c'est un défaut de conception. *Un secret distribué
// avec le client n'est pas un secret* — hacher ne change rien à ça. Et la note de sécurité de
// `CLAUDE.md` affirmait le contraire depuis le 12/07 : une note fausse est pire que pas de
// note, elle clôt la question.
//
// ⚠️ LE REPLI EST `false`, ET C'EST LE CŒUR DU CORRECTIF. Le réflexe habituel (« si la config
// manque, on laisse passer ») transformerait une propriété effacée en porte grande ouverte —
// exactement le problème qu'on répare. Pas de propriété = route FERMÉE.
function _checkIdeesTok_(given){
  var want = PropertiesService.getScriptProperties().getProperty('IDEES_TOKEN2');
  if (!want || String(want).length < 12) return false;   // absente ou trop courte → fermé
  return String(given == null ? '' : given).trim() === String(want).trim();
}
// ════════════════════════════════════════════════════════════════════════════════════════
// 🪪 S1 — REGISTRE DES JETONS D'APPAREIL (identité serveur minimale)
//
// POURQUOI. L'audit du 15/09 a mesuré que partout — ici, dans le miroir Supabase, dans le
// Worker — un **e-mail fourni par le client** était traité comme une **identité authentifiée**.
// Le projet l'avait déjà écrit lui-même : *« l'email est usurpable »*. Un jeton individuel
// remplace cette supposition par une preuve.
//
// CE QUE C'EST, ET RIEN DE PLUS. Un jeton **opaque** de 256 bits, tiré au hasard par le
// serveur, remis UNE fois au client, et dont le serveur ne garde que le **haché SHA-256**.
// ⛔ Le jeton brut n'est JAMAIS persisté : une fuite du registre ne donne aucun jeton
// utilisable. (Décision de Michel : opaque et non signé — la révocation immédiate prime.)
//
// ⛔ PAS DE bcrypt/PBKDF2 ICI, ET C'EST UN CHOIX RAISONNÉ : ces fonctions existent pour
// RALENTIR une attaque par dictionnaire sur un secret choisi par un humain. Un jeton de
// 256 bits tiré au hasard n'est pas devinable — SHA-256 suffit, et il a l'avantage d'être
// une clé de recherche directe.
//
// ⚠️ LE COÛT DE STOCKAGE EST MESURÉ, PAS SUPPOSÉ. Une entrée pèse ~130 octets (clé 68 +
// valeur ~60) dans un réservoir de **512 000 octets déjà monté à 102 % le 29/07/2026**.
// Donc : ~1 000 jetons ≈ 130 Ko ≈ **25 % du réservoir**. C'est tenable aujourd'hui (une
// poignée de testeurs) et ça ne l'est pas à l'échelle de milliers d'utilisateurs.
// 👉 C'est le point de bascule vers S2 : la forme choisie ici — une ligne plate
//    `hachage → {compte, date, état}` — se transpose telle quelle en table Supabase.
//
// ⭐ N JETONS PAR COMPTE dès le départ (décision de Michel) : téléphone, PC, futur Android,
// futur iPhone. Rien ici ne suppose « un compte = un jeton ».
var _JET_PREFIXE_ = 'tok_';

/** Jeton de 256 bits, primitives standard uniquement.
 *  ⛔ AUCUN `Math.random()` dans la chaîne d'identité (consigne explicite de Michel).
 *  Apps Script n'expose pas `crypto.getRandomValues` ; `Utilities.getUuid()` est un UUID v4
 *  de qualité cryptographique (~122 bits). On en combine TROIS (~366 bits) avant de hacher
 *  en 256 bits : l'entropie d'entrée dépasse largement la sortie. */
function _jetonNouveau_() {
  return _sha256hex_(Utilities.getUuid() + '|' + Utilities.getUuid() + '|' + Utilities.getUuid());
}

/** Pose un jeton pour ce compte et rend le BRUT (la seule fois où il existe côté serveur). */
function _jetonPoser_(email, libelle) {
  var e = String(email || '').trim().toLowerCase();
  if (!e) return '';
  var brut = _jetonNouveau_();
  PropertiesService.getScriptProperties().setProperty(_JET_PREFIXE_ + _sha256hex_(brut),
    JSON.stringify({ e: e, c: new Date().toISOString().slice(0, 10), r: 0,
                     d: String(libelle || '').slice(0, 24) }));
  return brut;
}

/** L'identité RÉELLE derrière un jeton. ⛔ FAIL-CLOSED : tout ce qui n'est pas une
 *  correspondance franche rend `{ok:false}` — absent, inconnu, illisible, révoqué. */
function _jetonIdentite_(brut) {
  try {
    var b = String(brut || '').trim();
    if (b.length !== 64) return { ok: false, raison: 'absent' };
    var raw = PropertiesService.getScriptProperties().getProperty(_JET_PREFIXE_ + _sha256hex_(b));
    if (!raw) return { ok: false, raison: 'inconnu' };
    var o = JSON.parse(raw);
    if (!o || !o.e) return { ok: false, raison: 'illisible' };
    if (o.r) return { ok: false, raison: 'revoque' };
    return { ok: true, email: String(o.e) };
  } catch (err) { return { ok: false, raison: 'erreur' }; }
}

/** Révoque CE jeton. On marque au lieu de supprimer : un jeton révoqué doit pouvoir être
 *  distingué d'un jeton inconnu, sinon on ne sait plus si un appareil a été retiré. */
function _jetonRevoquer_(brut) {
  try {
    var cle = _JET_PREFIXE_ + _sha256hex_(String(brut || '').trim());
    var sp = PropertiesService.getScriptProperties();
    var raw = sp.getProperty(cle);
    if (!raw) return false;
    var o = JSON.parse(raw); o.r = 1; o.x = new Date().toISOString().slice(0, 10);
    sp.setProperty(cle, JSON.stringify(o));
    return true;
  } catch (err) { return false; }
}

/** Tous les jetons d'un compte — la brique de « révoquer tous mes appareils » (S4).
 *  ⚠️ Balayage O(n) sur le registre : acceptable pour une opération RARE, jamais sur le
 *  chemin d'une requête. C'est précisément ce qu'une vraie table indexée réglera en S2. */
function _jetonsDuCompte_(email) {
  var e = String(email || '').trim().toLowerCase(), out = [];
  try {
    var all = PropertiesService.getScriptProperties().getProperties();
    Object.keys(all).forEach(function (k) {
      if (k.indexOf(_JET_PREFIXE_) !== 0) return;
      try { var o = JSON.parse(all[k]); if (o && o.e === e) out.push({ cle: k, r: o.r ? 1 : 0 }); } catch (e2) {}
    });
  } catch (err) {}
  return out;
}

/* ⭐ MESURE DE LA TRANSITION (option B, décision de Michel).
   On ne peut pas fixer une date de bascule sans savoir combien de comptes restent dehors.
   ⛔ AUCUNE DONNÉE PERSONNELLE : trois compteurs, pas une liste d'adresses. */
function _migCompter_(avecJeton) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var j = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Europe/Paris', 'yyyyMMdd');
    var m = {}; try { m = JSON.parse(sp.getProperty('mig_stats') || '{}'); } catch (e) {}
    if (m.date !== j) m = { date: j, avec: 0, sans: 0 };
    if (avecJeton) m.avec++; else m.sans++;
    sp.setProperty('mig_stats', JSON.stringify(m));
  } catch (err) { /* jamais bloquant */ }
}

/* ⭐⭐ LE POINT D'ENTRÉE DES ÉCRITURES SENSIBLES — et le cœur de S1.
   Rend l'e-mail que le serveur DÉCIDE d'utiliser, jamais celui que le client demande.
   ⛔ Si un jeton est présent et valide, c'est SON compte qui gagne : « jeton A + e-mail B »
      agit sur A, jamais sur B. Le client ne choisit plus son identité.
   ⚠️ Sans jeton, on est en TRANSITION (option B) : l'ancien chemin passe encore, il est
      COMPTÉ, et il est destiné à disparaître. `_MIG_FERME_` bascule tout en fail-closed. */
var _MIG_FERME_ = false;   // ⛔ passera à true à la date de bascule décidée par Michel
function _identitePourEcriture_(body) {
  var demande = String((body && body.email) || '').trim().toLowerCase();
  var j = _jetonIdentite_(body && body.token);
  if (j.ok) { _migCompter_(true); return { ok: true, email: j.email, mode: 'jeton' }; }
  if (String((body && body.token) || '').length) return { ok: false, mode: 'jeton_refuse', raison: j.raison };
  if (_MIG_FERME_) return { ok: false, mode: 'ferme', raison: 'jeton requis' };
  _migCompter_(false);
  return { ok: true, email: demande, mode: 'transition' };
}

// ─── Protection opt-in par code perso ─────────────────────────────────────────
// INVARIANT ABSOLU : un compte SANS 'auth_{email}' se comporte EXACTEMENT comme
// avant (aucun impact sur les utilisateurs actuels). Un compte AVEC un code activé
// exige le bon code pour lire/écrire ses données. Stockage : 'salt$hash' (jamais le code).
/* ⭐⭐ F3 — LE VERROU D'ESSAIS : UN VRAI VERROU, QUI NE PIÈGE PERSONNE. Pour un compte qui a un code :
     · 5 échecs en 15 minutes (cache du script, fenêtre glissante) OU 20 échecs dans la journée (propriété, durable) → les essais suivants sont
       refusés SANS comparer — même avec le bon code — avec le délai restant (`retryAfterSec`) ;
     · un essai refusé ne compte pas et ne prolonge rien ; un succès, ou la récupération par e-mail (`setAccessCode`), efface la fenêtre ET le compteur du jour ;
     · une tentative SANS jeton se joue SOUS le verrou d'utilisateur, de bout en bout — état relu, code comparé, échec inscrit (`_authSerie_`) : aucun échec évalué
       n'échappe au compte, et sans verrou obtenu la tentative n'est PAS évaluée (« indisponible », réessayable) ;
     · le cache est « au mieux » (il peut être vidé) : le compteur du jour reste le filet, et une panne du cache ne casse rien.
   ⭐ ON NE PIÈGE PAS LE PROPRIÉTAIRE. L'appareil qui présente un JETON valide DE CE COMPTE n'est jamais verrouillé par les essais d'un tiers
   (`jetonValide`) : ses échecs à lui ne comptent pas non plus. Le jeton n'ouvre rien tout seul — le code reste exigé.
   ⛔ ÉCHEC FERMÉ, PAR ÉTATS : (a) pas de code → inchangé (accès libre, rien d'écrit) ; (b) un code existe et la vérification éclate → REFUS ;
   (c) on ne sait pas si le compte est protégé (lecture en échec) → REFUS. (b) et (c) se disent « indisponible », RÉESSAYABLE — jamais
   « code incorrect » : le client efface un code qu'il croit faux. */
var _AUTH_FENETRE_MS_  = 15 * 60 * 1000;   // fenêtre glissante des échecs
var _AUTH_FENETRE_MAX_ = 5;                // échecs tolérés dans la fenêtre : le suivant est refusé
var _AUTH_JOUR_MAX_    = 20;               // échecs tolérés par jour et par compte : le suivant est refusé jusqu'à minuit
function _authCleCache_(email) { return 'af_' + String(email).slice(0, 240); }
function _authFenetreLire_(email, maintenant) {
  try {
    if (typeof CacheService === 'undefined' || !CacheService) return [];
    var raw = CacheService.getScriptCache().get(_authCleCache_(email));
    if (!raw) return [];
    var l = JSON.parse(raw);
    if (!Array.isArray(l)) return [];
    return l.filter(function (t) { return typeof t === 'number' && t <= maintenant && maintenant - t < _AUTH_FENETRE_MS_; }).slice(-_AUTH_FENETRE_MAX_);
  } catch (e) { return []; }   // un cache illisible ou en panne n'enferme personne : le compteur du jour reste le filet
}
function _authJourLire_(email) {
  var raw = PropertiesService.getScriptProperties().getProperty('authfail_' + email);   // une erreur REMONTE : l'appelant refuse (échec fermé)
  if (!raw) return 0;
  try {
    var q = JSON.parse(raw), tz = Session.getScriptTimeZone() || 'Europe/Paris';
    return (q && q.date === Utilities.formatDate(new Date(), tz, 'yyyyMMdd') && q.count > 0) ? q.count : 0;
  } catch (e) { return 0; }
}
function _secondesJusquaMinuit_() {
  try {
    var h = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Europe/Paris', 'HH:mm:ss').split(':');
    var s = 86400 - (parseInt(h[0], 10) * 3600 + parseInt(h[1], 10) * 60 + parseInt(h[2], 10));
    return (s > 0 && s <= 86400) ? s : 3600;
  } catch (e) { return 3600; }
}
function _authVerrou_(email) {   // ne compare RIEN, n'écrit RIEN : dit seulement si ce compte est verrouillé
  var maintenant = Date.now();
  var f = _authFenetreLire_(email, maintenant);
  if (f.length >= _AUTH_FENETRE_MAX_) return { locked: true, retryAfterSec: Math.max(1, Math.ceil((f[0] + _AUTH_FENETRE_MS_ - maintenant) / 1000)) };
  var jour = _authJourLire_(email);
  if (jour >= _AUTH_JOUR_MAX_) return { locked: true, retryAfterSec: _secondesJusquaMinuit_() };
  return { locked: false, fenetre: f, jour: jour };
}
/* Une tentative SANS jeton se joue SOUS le verrou d'UTILISATEUR (distinct du verrou du compte que prennent les écrivains Nutrition), 3 s d'attente au plus : l'état est relu,
   le code comparé et l'échec inscrit sans qu'une autre exécution s'intercale — aucun échec évalué n'échappe au compte, et au plus 5 codes par fenêtre sont comparés même sous rafale.
   ⛔ SANS verrou obtenu (le service lève, ou le verrou reste occupé plus de 3 s), la tentative n'est PAS évaluée : « indisponible », réessayable — jamais « code incorrect », jamais ouvert.
   Le jeton valide, le compte sans code et le compte DÉJÀ verrouillé ne le prennent JAMAIS (pas de file d'attente pour qui est légitime ni pour un acharnement) ; la récupération par e-mail ne l'attend QUE pour effacer la fenêtre (`_authRazSerie_`, sans file d'attente au-delà de 3 s) et ne dépend jamais de lui.
   Un runtime SANS service de verrou (jamais Apps Script : les doubles de test les plus simples) exécute directement, comme avant. */
var _AUTH_SANS_VERROU_ = { sansVerrou: true };   // rendu quand le verrou n'a pas été obtenu
function _authSerie_(fn, ms) {
  if (typeof LockService === 'undefined' || !LockService || typeof LockService.getUserLock !== 'function') return fn();
  var v = null;
  try { v = LockService.getUserLock(); if (!v.tryLock(ms || 3000)) return _AUTH_SANS_VERROU_; }
  catch (e) { return _AUTH_SANS_VERROU_; }
  try { return fn(); } finally { try { v.releaseLock(); } catch (e) {} }
}
function _authEchecNoter_(email) {   // à n'appeler que SOUS le verrou d'utilisateur (`_authCheck_`)
  var f = _authFenetreLire_(email, Date.now()).concat([Date.now()]).slice(-_AUTH_FENETRE_MAX_);
  try { if (typeof CacheService !== 'undefined' && CacheService) CacheService.getScriptCache().put(_authCleCache_(email), JSON.stringify(f), Math.ceil(_AUTH_FENETRE_MS_ / 1000)); } catch (e) {}
  _dailyCounterBlock_('authfail_' + email, _AUTH_JOUR_MAX_);
}
function _authRaz_(email) {      // un succès, ou une récupération par e-mail : la fenêtre ET le compteur du jour repartent de zéro
  try { if (typeof CacheService !== 'undefined' && CacheService) CacheService.getScriptCache().remove(_authCleCache_(email)); } catch (e) {}
  try { PropertiesService.getScriptProperties().deleteProperty('authfail_' + email); } catch (e) {}
}
/* ⚙️ LA RÉCUPÉRATION EFFACE SOUS LE MÊME VERROU QUE LES TENTATIVES ÉVALUÉES (03/12/2026 — course MESURÉE au banc à fils d'exécution : fenêtre à 4 échecs, la récupération et 3 essais faux en même temps → le
   NOUVEAU code refusé « locked » dans 3 essais sur 195, alors que 3 échecs légitimes ne peuvent pas atteindre 5 ; 0 sur 195 sous le verrou). Cause : une tentative DÉJÀ lue (fenêtre à 4) inscrivait son échec APRÈS la
   remise à zéro et ressuscitait les 4 échecs périmés. ⛔ Aucun refus de plus : verrou indisponible ou occupé plus de 3 s → elle efface SANS lui, comme avant — la récupération ne DÉPEND jamais de ce verrou (B-F3VERROU-T16c). */
function _authRazSerie_(email) {
  if (_authSerie_(function () { _authRaz_(email); return true; }) === _AUTH_SANS_VERROU_) _authRaz_(email);
}
/** Vrai si ce jeton est valide ET appartient à CE compte (le jeton d'un autre compte n'exempte de rien). */
function _jetonDuCompte_(brut, email) {
  if (!brut) return false;
  var j = _jetonIdentite_(brut);
  return !!(j.ok && String(j.email).toLowerCase() === String(email || '').toLowerCase());
}
/** Un refus d'accès, dit une seule fois (R2) : verrouillé · indisponible (réessayable) · code incorrect. */
function _authRefus_(a, lecture) {
  if (a && a.locked) return { status: 'error', error: 'locked', blocked: true, retryAfterSec: a.retryAfterSec };
  if (a && a.indeterminate) return { status: 'error', error: 'unavailable', retryable: true };
  var r = { status: 'error', error: 'auth', blocked: false };
  if (lecture) r.needsCode = !!(a && a.needsCode);
  return r;
}
function _authCheck_(email, code, jetonValide){
  var stored;
  try { stored = PropertiesService.getScriptProperties().getProperty('auth_'+email) || ''; }
  catch(e){ return {ok:false, opted:false, indeterminate:true}; }  // (c) on ne sait pas si le compte est protégé → refus RÉESSAYABLE
  if(stored.length<20) return {ok:true, opted:false};            // (a) pas de code → accès libre (comportement actuel)
  try{                                                           // (b) un code existe : tout ce qui échoue ici REFUSE
    var sep=stored.indexOf('$');
    var salt=sep>0?stored.slice(0,sep):'', hash=sep>0?stored.slice(sep+1):'';
    var bon=function(){ return _sha256hex_(salt+'|'+String(code==null?'':code))===hash; };
    if(jetonValide) return bon() ? {ok:true, opted:true} : {ok:false, opted:true, blocked:false};   // jeton valide : ni verrou ni compte d'échecs — le code reste exigé
    var v0 = _authVerrou_(email);                                // 1) lecture SANS verrou : un compte déjà verrouillé est refusé tout de suite (ni file d'attente, ni comparaison)
    if(v0.locked) return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v0.retryAfterSec};
    var r = _authSerie_(function(){                              // 2) la tentative, SOUS le verrou : état relu, code comparé, échec inscrit
      var v = _authVerrou_(email);
      if(v.locked) return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v.retryAfterSec};
      if(bon()){
        if(v.fenetre.length || v.jour) _authRaz_(email);
        return {ok:true, opted:true};
      }
      _authEchecNoter_(email);
      return {ok:false, opted:true, blocked:false};
    });
    return r === _AUTH_SANS_VERROU_ ? {ok:false, opted:true, indeterminate:true} : r;   // pas de verrou : la tentative n'a PAS eu lieu — « indisponible », réessayable
  }catch(e){ return {ok:false, opted:true, indeterminate:true}; }
}

// ─── LECTURE STRICTE : un compte SANS code perso n'est plus téléchargeable (07/08/2026) ────
// 🔴 LA FAILLE : `?action=loadProfile&email=UNE_ADRESSE` renvoyait le compte ENTIER — profil,
// séances, poids, mensurations, mémoire de Milo, et les données de SANTÉ (bilans sanguins,
// bilans corporels, cycle menstruel). Sans jeton, sans mot de passe. Et six adresses réelles
// sont écrites en clair dans le dépôt PUBLIC : il n'y avait même pas à deviner.
// Mesuré le 07/08 : 4 comptes sur 5 étaient ouverts.
//
// ⚠️ POURQUOI SEULEMENT LA LECTURE, ET PAS L'ÉCRITURE. La fuite, c'est la lecture. Fermer aussi
// l'écriture arrêterait la sauvegarde des séances de gens qui n'ont encore rien demandé — et la
// règle d'or n°3 dit « zéro perte de séance, priorité n°1 absolue ». On ferme donc ce qui fuit,
// on garde ce qui protège. Une fois le code posé, les DEUX sens sont verrouillés (_authCheck_).
//
// ⚠️ ET ON NE PEUT PAS S'ENFERMER DEHORS : `setAccessCode` et `sendConfirmCode` ne passent PAS
// par cette vérification (constaté avant d'écrire une ligne). Poser son code reste donc possible
// alors même que la lecture est fermée — sinon on protégerait les données en les rendant
// inaccessibles à leur propriétaire, ce qui n'est pas protéger.
//
// 🔧 SOUPAPE : la Script Property `LECTURE_STRICTE` = 'off' rouvre tout, sans redéployer.
// Absente = fermé (repli sûr). Voir ouvrirLectureTemporairement() / refermerLecture().
function _lectureAutorisee_(email, code, jetonValide){
  var a = _authCheck_(email, code, jetonValide);
  if (!a.ok) return a;                       // code posé mais faux, compte verrouillé ou indéterminé → refus
  if (a.opted) return a;                     // code posé et bon → OK
  try {
    if (PropertiesService.getScriptProperties().getProperty('LECTURE_STRICTE') === 'off')
      return a;                              // soupape ouverte : ancien comportement
  } catch(e) {}
  // Pas de code du tout → on ne sert plus le compte. `needsCode` permet à l'app de dire la
  // bonne chose (« protège ton compte ») au lieu de réclamer un code qui n'existe pas.
  return {ok:false, opted:false, needsCode:true, blocked:false};
}

// SÉCURITÉ Sheets : neutralise l'injection de formule (CSV injection). Une chaîne
// qui commence par = + - @ (ou une tabulation) est exécutée comme formule quand on
// ouvre le Sheet → on la préfixe d'une apostrophe (invisible, affichage identique).
function _safeCell_(v) {
  /* ⛔ Une case ABSENTE devient une case VIDE, explicitement (31/08/2026). `appendRow` le faisait
     tout seul ; l'écriture en bloc (`setValues`, ft-v1077) est plus stricte et peut refuser un
     `undefined` — c'est-à-dire transformer une vieille ligne incomplète en ÉCHEC COMPLET de la
     séance. Le comportement ne change pas, il cesse seulement de dépendre du mode d'écriture. */
  if (v === undefined || v === null) return '';
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return "'" + v;
  return v;
}
function _safeRow_(arr) { return (arr || []).map(_safeCell_); }

// ── Compression des comptes (31/07/2026 — le réservoir Script Properties était PLEIN à 102 % :
// plus AUCUNE écriture n'aboutissait depuis le 29/07 — sync de Christophe figée, boîte à idées
// muette, mails morts). Les données d'un compte sont stockées gzip+base64 sous le préfixe 'GZ:'
// (≈ 5× plus petit). TOUT lecteur passe par _unpackUser_ ; TOUT écrivain par _packUser_.
// Un compte ancien non compressé reste lisible tel quel (rétrocompatible) et se compresse à sa
// prochaine sauvegarde. _packUser_ s'AUTO-VÉRIFIE : le paquet n'est rendu que s'il se relit à
// l'identique — sinon on garde le JSON en clair (jamais de compte illisible, quoi qu'il arrive).
function _packUser_(json) {
  try {
    var gz = 'GZ:' + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(json, 'application/octet-stream')).getBytes());
    if (gz.length < json.length && _unpackUser_(gz) === json) return gz;
  } catch(e) {}
  return json;
}
function _unpackUser_(raw) {
  if (!raw) return null;
  /* M-19 : un POINTEUR `P:{…}` (mode 2) est résolu ici — `_unpackUser_` est LE lecteur central, donc les 9 lectures de `u_…` et les 5 de `h_…` comprennent les deux formats sans être touchées. Un pointeur illisible LÈVE (jamais `null` :
     `null` se lit « compte absent » et ferait RECRÉER le compte par-dessus). */
  if (raw.slice(0, 2) === 'P:') raw = _m19LireCorps_(raw);
  if (raw.slice(0, 3) === 'GZ:') {
    try {
      return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(raw.slice(3)), 'application/x-gzip')).getDataAsString();
    } catch(e) { return null; }
  }
  return raw;
}

/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   🗄️ M-19 · ÉTAPE 1 (06/12/2026 — GO technique de Michel, études E24 de Claude N°3) : LES COMPTES PEUVENT VIVRE SUR DRIVE ; LE RÉSERVOIR NE GARDE QU'UN POINTEUR.
   ⛔⛔ `STOCKAGE_MODE_ = 0` : CE BLOC NE FAIT RIEN. Le comportement est celui de @197, octet pour octet. Il ne change que par UN déploiement de cette constante, sur GO distinct de Michel (2a : 1 · 2b : 2).
     0 = réservoir seul · 1 = OMBRE (étape 2a) : on écrit AUSSI une copie sur Drive, on ne la LIT jamais · 2 = POINTEUR (étape 2b) : `u_…` / `h_…` valent `P:{…}` (≤ 400 o) et le compte vit sur Drive.
   • La clé ne change pas (`u_…`, `h_…`). Un pointeur porte l'`uid`, le genre, la version, l'empreinte et les identifiants de fichiers. L'adresse n'est JAMAIS dans un nom ni un en-tête de fichier (E2).
   • TROIS fichiers par compte et par genre, en rotation : la version COURANTE est dans deux d'entre eux, le troisième est libre. On n'écrase JAMAIS que ce que le pointeur ne désigne pas, sauf un des deux courants une fois la nouvelle
     version relue et vérifiée dans le troisième : à tout instant, la version validée est relisible. ⛔ Les fichiers ne sont jamais supprimés (consigne : aucune suppression côté Drive) — d'où la rotation, qui évite d'en créer à chaque envoi.
   • Ordre d'écriture, sous le verrou du compte : nouvelle version → libre (relue, comparée) → un courant (relu, comparé) → UNE seule écriture du pointeur = le commit. Une panne avant le commit ne laisse que des écritures non référencées.
   • ⛔ INVARIANT : une lecture ne rend JAMAIS en silence une version plus ancienne que la dernière écriture validée. Aucune des deux copies ne correspond au pointeur → `M19_ILLISIBLE` (réessayable), rien n'est écrit.
   • Registre des identités supprimées (`COMPTES_SUPPRIMES`, empreintes HMAC, jamais l'adresse) : lu par l'écrivain central avant d'écrire (C10) ; fermé en cas de doute (illisible → on n'écrit pas).
   ⚠️ LIMITE MESURÉE (tools/banc_m19.js, T-M19-8) : le Code.js de @197, repointé sur un réservoir en état 2b (pointeurs), répond `not_found` à `loadProfile` et, à `saveProfile`, REMPLACE le pointeur par un compte neuf — il ne REFUSE PAS. Le compte d'origine reste intact SUR DRIVE (rien n'est jamais supprimé). LA PARADE : revenir à `STOCKAGE_MODE_ = 0` puis `_m19Rapatrier_` compte par compte AVANT tout repointage de l'ancien code (T-M19-8f : l'ancien code relit alors le compte normalement). État 2a (ombre) : @197 lit et écrit normalement (T-M19-8b/8c). */
var STOCKAGE_MODE_ = 0;
var M19_POINTEUR_MAX_ = 400;                 // octets : un pointeur `P:{…}`
var M19_VALEUR_MAX_ = 8500;                  // octets : toute valeur NOUVELLE écrite par cette couche (marge sous les 9 Ko d'une propriété)
var M19_RACINE_ = 'ft-comptes';              // dossier Drive des comptes — ⛔ JAMAIS le dossier des sauvegardes
var M19_REGISTRE_ = 'COMPTES_SUPPRIMES';     // propriété : { empreinteHmac: { uid, date } }
var M19_SECRET_ = 'M19_SECRET';              // propriété : le secret des empreintes (posé avec le premier enregistrement du registre)
var M19_STATS_ = 'M19_STATS';                // propriété : compteurs d'erreurs de l'ombre (nombres seulement)

function _m19Octets_(s) { return unescape(encodeURIComponent(String(s))).length; }
function _m19Budget_(valeur, max, quoi) {
  if (_m19Octets_(valeur) > max) throw new Error('M19_BUDGET ' + quoi);
  return valeur;
}
function _m19NouvelUid_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40); }   // 160 bits, jamais dérivé de l'adresse (E1)
/* L'`uid` déjà attribué à ce compte, lu dans le compte STOCKÉ (jamais dans un envoi). Format contrôlé : 40 caractères hexadécimaux. `null` si le compte n'existe pas ou n'en a pas encore. */
function _m19UidStocke_(sp, email) {
  try { var d = JSON.parse(_unpackUser_(sp.getProperty(userKey_(email))) || 'null'); return (d && typeof d.uid === 'string' && /^[0-9a-f]{40}$/.test(d.uid)) ? d.uid : null; } catch (e) { return null; }
}
function _m19Pointeur_(brut) {
  if (!brut || String(brut).slice(0, 2) !== 'P:') return null;
  try { var p = JSON.parse(String(brut).slice(2)); return (p && p.v === 1 && Array.isArray(p.c)) ? p : null; } catch (e) { return null; }
}
function _m19Contenu_(uid, genre, version, corps) {
  return JSON.stringify({ uid: uid, genre: genre, version: version, empreinte: _sha256hex_(corps), corps: corps });
}
function _m19Registre_(sp) {
  var brut = sp.getProperty(M19_REGISTRE_);
  if (!brut) return {};
  try { var r = JSON.parse(brut); if (r && typeof r === 'object' && !Array.isArray(r)) return r; } catch (e) { /* tombe plus bas */ }
  throw new Error('M19_REGISTRE_ILLISIBLE');
}
function _m19Empreinte_(sp, email) {
  var secret = sp.getProperty(M19_SECRET_);
  if (!secret) throw new Error('M19_REGISTRE_SANS_SECRET');
  return Utilities.computeHmacSha256Signature(String(email || '').toLowerCase().trim(), secret).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
/* C10 : l'écrivain central lit le registre AVANT d'écrire. Vide (tous les comptes, aujourd'hui) → aucun calcul, aucune écriture. */
function _m19Supprime_(sp, email) {
  var r = _m19Registre_(sp);
  if (!Object.keys(r).length) return false;
  return Object.prototype.hasOwnProperty.call(r, _m19Empreinte_(sp, email));
}
/* Inscrit une identité au registre des comptes supprimés (empreinte HMAC, jamais l'adresse). OPÉRATION D'EXPLOITATION : aucune route ne l'appelle (la suppression d'un compte n'existe pas encore comme parcours ; elle viendra avec son GO). Budget : le registre est UNE propriété (≤ 9 Ko) — au-delà de M19_VALEUR_MAX_ on REFUSE, on ne tronque jamais. */
function _m19MarquerSupprime_(email) {
  var sp = PropertiesService.getScriptProperties(), r = _m19Registre_(sp);
  if (!sp.getProperty(M19_SECRET_)) sp.setProperty(M19_SECRET_, _m19NouvelUid_() + _m19NouvelUid_());
  var p = _m19Pointeur_(sp.getProperty(userKey_(email)));
  r[_m19Empreinte_(sp, email)] = { u: (p && p.u) || _m19UidStocke_(sp, email) || null, d: new Date().toISOString().slice(0, 10) };
  sp.setProperty(M19_REGISTRE_, _m19Budget_(JSON.stringify(r), M19_VALEUR_MAX_, 'registre'));
}
function _m19Racine_() {
  var it = DriveApp.getFoldersByName(M19_RACINE_);
  return it.hasNext() ? it.next() : DriveApp.createFolder(M19_RACINE_);
}
function _m19Dossier_(uid) {
  var racine = _m19Racine_(), it = racine.getFoldersByName(uid);
  return it.hasNext() ? it.next() : racine.createFolder(uid);
}
/* Écrit `contenu` (dans `fichier`, ou dans un fichier NEUF s'il est null), RELIT depuis Drive, COMPARE. Rend le fichier, ou lève. */
function _m19PoserCopie_(dossier, fichier, nom, contenu) {
  var f = fichier || dossier.createFile(nom, contenu, 'application/json');
  if (fichier) f.setContent(contenu);
  if (DriveApp.getFileById(f.getId()).getBlob().getDataAsString() !== contenu) throw new Error('M19_RELECTURE_DIFFERENTE');
  return f;
}
/* Lecture d'UNE copie désignée par le pointeur : rend le corps SEULEMENT si le fichier porte bien cet uid, ce genre, cette version, et que le corps correspond à l'empreinte du pointeur. Sinon `null`. */
function _m19CorpsDeCopie_(id, p) {
  try {
    var o = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString());
    if (o && o.uid === p.u && o.genre === p.g && o.version === p.n && o.empreinte === p.h && typeof o.corps === 'string' && _sha256hex_(o.corps) === p.h) return o.corps;
  } catch (e) { /* cette copie est illisible : on essaie l'autre */ }
  return null;
}
function _m19LireCorps_(brut) {
  var p = _m19Pointeur_(brut);
  if (!p) throw new Error('M19_ILLISIBLE');
  for (var i = 0; i < p.c.length; i++) {
    var corps = _m19CorpsDeCopie_(p.c[i], p);
    if (corps !== null) return corps;
  }
  throw new Error('M19_ILLISIBLE');
}
/* Lecture DEMANDÉE PAR UN APPAREIL (loadProfile, GET et POST) : un compte rangé sur le Drive dont aucune copie ne se lit répond une erreur PROPRE
   et réessayable — jamais « compte inconnu » (l'appareil croirait le compte absent) et jamais une exception qui sort de doGet (page d'erreur HTML
   au lieu de JSON). Toute autre erreur est relancée telle quelle : le comportement d'avant ne change pas. */
function _m19LectureClient_(email) {
  try { return {data: loadUserData_(email)}; }
  catch (e) {
    if (String(e && e.message || e).indexOf('M19_') === 0) return {refus: json_({status:'error', error:'stockage_illisible', retryable:true})};
    throw e;
  }
}
/* Mode 2 : le COMMIT (voir l'ordre d'écriture plus haut). `corps` est la valeur qui irait dans le réservoir (`GZ:…` ou JSON). */
function _m19Commit_(sp, cle, genre, uid, corps) {
  var avant = _m19Pointeur_(sp.getProperty(cle));
  if (avant && avant.u !== uid) throw new Error('M19_UID_DIFFERENT');
  var dossier = avant ? DriveApp.getFolderById(avant.d) : _m19Dossier_(uid);
  var n1 = avant ? avant.n + 1 : 1;
  var contenu = _m19Contenu_(uid, genre, n1, corps);
  var nom = function () { return uid + '-' + genre + '-' + Utilities.getUuid().slice(0, 8); };
  var libre = (avant && avant.l) ? DriveApp.getFileById(avant.l) : null;
  var z = _m19PoserCopie_(dossier, libre, nom(), contenu);                                           // ① la nouvelle version, dans le fichier libre (ou un fichier neuf)
  var x = _m19PoserCopie_(dossier, avant ? DriveApp.getFileById(avant.c[0]) : null, nom(), contenu); // ② …puis dans un des deux courants (ou un fichier neuf à la première écriture)
  var p = { v: 1, u: uid, g: genre, n: n1, h: _sha256hex_(corps), c: [z.getId(), x.getId()], l: avant ? avant.c[1] : null, d: dossier.getId() };
  sp.setProperty(cle, _m19Budget_('P:' + JSON.stringify(p), M19_POINTEUR_MAX_, 'pointeur'));          // ③ UN seul commit
}
/* Mode 1 : la copie d'OMBRE (A puis B, chacune relue). Jamais lue pour répondre. */
function _m19Ombre_(genre, uid, corps) {
  var dossier = _m19Dossier_(uid), contenu = _m19Contenu_(uid, genre, 0, corps);
  ['A', 'B'].forEach(function (s) {
    var nom = uid + '-' + genre + '-ombre-' + s, it = dossier.getFilesByName(nom);
    _m19PoserCopie_(dossier, it.hasNext() ? it.next() : null, nom, contenu);
  });
}
function _m19Compter_(sp, champ) {
  try {
    var s = {}; try { s = JSON.parse(sp.getProperty(M19_STATS_) || '{}') || {}; } catch (e) { s = {}; }
    s[champ] = (s[champ] || 0) + 1;
    sp.setProperty(M19_STATS_, JSON.stringify(s));
  } catch (e) { /* un compteur ne doit JAMAIS empêcher une écriture */ }
}
/* L'écrivain central de la valeur d'un compte (`u_…` ou `h_…`). Mode 0 : exactement `setProperty`, comme avant. */
function _m19Ecrire_(sp, cle, genre, uid, corps) {
  if (STOCKAGE_MODE_ === 2) { _m19Commit_(sp, cle, genre, uid, corps); return; }
  sp.setProperty(cle, corps);                                   // modes 0 et 1 : le réservoir reste la VÉRITÉ
  if (STOCKAGE_MODE_ === 1) {
    try { _m19Ombre_(genre, uid, corps); }
    catch (e) {
      _m19Compter_(sp, 'erreursOmbre');                         // jamais une exception : l'ombre ne doit RIEN casser — mais elle se compte (nombres, jamais de contenu)
      try { Logger.log('[FT M19] copie d\'ombre non écrite : ' + String((e && e.message) || e).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 80)); } catch (e2) {}
    }
  }
}
/* MIGRATION INVERSE, un compte (Drive → réservoir) : la valeur `P:…` est remplacée par le compte complet (`GZ:…`), SEULEMENT après relecture vérifiée. Jamais appelée par une route : une fonction d'exploitation, répétée au banc (étape 1). Ne supprime aucun fichier Drive. */
function _m19Rapatrier_(email) {
  var sp = PropertiesService.getScriptProperties(), rendu = { u: false, h: false };
  [['u', userKey_(email)], ['h', santeKey_(email)]].forEach(function (g) {
    var brut = sp.getProperty(g[1]);
    if (!_m19Pointeur_(brut)) return;
    var corps = _m19LireCorps_(brut);                           // lève si illisible : on ne remplace alors RIEN
    sp.setProperty(g[1], corps);
    if (sp.getProperty(g[1]) !== corps) throw new Error('M19_RAPATRIEMENT_NON_RELU');
    rendu[g[0]] = true;
  });
  return rendu;
}
/* Pendant de la sauvegarde (modes 1 et 2) : des NOMBRES seulement, jamais un contenu ni une adresse. Mode 1 : la copie d'ombre est-elle identique à `u_` ? Mode 2 : combien de copies courantes se relisent ? */
function _m19Audit_(toutes) {
  var r = { mode: STOCKAGE_MODE_, comptes: 0, ok: 0, ecarts: 0, absents: 0, uneCopie: 0, illisibles: 0 };
  if (STOCKAGE_MODE_ < 1) return r;
  Object.keys(toutes).forEach(function (k) {
    if (k.indexOf('u_') !== 0) return;
    r.comptes++;
    var brut = toutes[k], p = _m19Pointeur_(brut);
    if (p) {                                                    // mode 2 (ou compte déjà migré)
      var bonnes = p.c.filter(function (id) { return _m19CorpsDeCopie_(id, p) !== null; }).length;
      if (bonnes === p.c.length) r.ok++; else if (bonnes > 0) r.uneCopie++; else r.illisibles++;
      return;
    }
    var uid = null;
    try { var d = JSON.parse(_unpackUser_(brut)); uid = d && d.uid; } catch (e) { r.illisibles++; return; }
    if (!uid) { r.absents++; return; }                          // jamais encore réécrit depuis l'ombre : pas de copie
    try {
      var it = _m19Racine_().getFoldersByName(uid);
      if (!it.hasNext()) { r.absents++; return; }
      var f = it.next().getFilesByName(uid + '-u-ombre-A');
      if (!f.hasNext()) { r.absents++; return; }
      var o = JSON.parse(f.next().getBlob().getDataAsString());
      if (o.empreinte === _sha256hex_(brut) && o.corps === brut) r.ok++; else r.ecarts++;
    } catch (e) { r.illisibles++; }
  });
  return r;
}

/* 🔐 LES DONNÉES DE SANTÉ VIVENT DANS LEUR PROPRE CLÉ (01/09/2026) — idée de Michel :
   « on peut pas créer une section santé pour éviter justement que tout se trouve dans le même
   JSON ? ».
   ⭐⭐ ELLE EST PLUS FORTE QUE LA PROMESSE QU'ON VENAIT D'ÉCRIRE. La politique dit que les outils
   de diagnostic ne montrent que le nécessaire : c'est une garantie de COMPORTEMENT — l'outil
   CHOISIT de ne pas montrer. Avec deux clés, elle devient une garantie de CONSTRUCTION : l'outil
   ne l'a pas en main. *C'est toujours la seconde qui tient.*
   ⭐ Et un bénéfice qui n'est pas la vie privée : ces champs sont GROS et changent RAREMENT, or
   ils étaient re-sérialisés et re-compressés à CHAQUE sauvegarde de profil — c'est le réservoir
   qui avait explosé le 29/07.

   ⛔⛔ LA LISTE EST EXPLICITE, ET DEUX VÉRIFICATIONS L'ONT CORRIGÉE AVANT ÉCRITURE :
   · `cycle` est le cycle de FORCE (`startDate`/`weeks`/`rm1s`), PAS le cycle menstruel — le
     déplacer aurait cassé l'écran Cycle de force. Le menstruel, ce sont `mensCycleStart`,
     `mensCycleDur` et `contraception`.
   · `exPhotos` = photos d'EXERCICES et `morpho` = silhouette déclarée : ni l'un ni l'autre n'est
     une donnée de santé — on ne déplace pas « ce qui en a l'air ».
   *Une liste écrite de mémoire aurait emporté le cycle de force et laissé le tabac.* */
var _CHAMPS_SANTE_ = ['healthProfile', 'bloodTests', 'bodyScans', 'bodyScanImports',
                      'bodyStudy', 'bodyStudies', 'smoker',
                      'contraception', 'mensCycleStart', 'mensCycleDur'];
function santeKey_(email) { return 'h_' + (email || '').toLowerCase().trim(); }

function loadUserData_(email) {
  const sp = PropertiesService.getScriptProperties();
  const raw = _unpackUser_(sp.getProperty(userKey_(email)));
  if (!raw) return null;
  let d; try { d = JSON.parse(raw); } catch(e) { return null; }
  /* ⛔⛔ REPLI SUR L'ANCIEN, ET C'EST LUI QUI REND LA MIGRATION SANS PERTE : un compte pas
     encore migré garde sa santé DANS `u_`, et il se charge exactement comme avant. La clé
     `h_` ne fait que RECOUVRIR ce qu'elle contient. Tant qu'elle n'existe pas, rien ne
     change pour personne (règle d'or #3). */
  try {
    const rs = _unpackUser_(sp.getProperty(santeKey_(email)));
    if (rs) {
      const st = JSON.parse(rs);
      d.profile = d.profile || {};
      Object.keys(st).forEach(function(c){ d.profile[c] = st[c]; });
    }
  } catch(e) { /* une santé illisible ne doit JAMAIS empêcher de charger l'entraînement */ }
  return d;
}

function saveUserData_(email, data) {
  const sp = PropertiesService.getScriptProperties();
  const prof = (data && data.profile) || null;
  /* M-19 (modes 1 et 2 seulement ; mode 0 : rien de tout cela) — C10 : le registre des identités supprimées est lu AVANT toute écriture ; et l'`uid` (E1) est attribué ICI, sous le verrou de l'appelant, au premier accès. Le pointeur existant fait foi. */
  let uid = null;
  if (STOCKAGE_MODE_ >= 1) {
    if (_m19Supprime_(sp, email)) throw new Error('ACCOUNT_DELETED');
    const pAvant = _m19Pointeur_(sp.getProperty(userKey_(email)));
    uid = (pAvant && pAvant.u) || _m19UidStocke_(sp, email) || _m19NouvelUid_();   // ⛔ jamais l'`uid` d'un ENVOI : un appareil ne choisit pas dans quel dossier on écrit (T-M19-3b)
  }
  /* ① Extraire la santé — sans toucher à l'objet de l'appelant. */
  const sante = {}; let aSante = false;
  if (prof) _CHAMPS_SANTE_.forEach(function(c){
    if (prof[c] !== undefined) { sante[c] = prof[c]; aSante = true; }
  });
  /* ⛔⛔ ② LA SANTÉ EST ÉCRITE **ET RELUE** AVANT D'ÊTRE RETIRÉE DE `u_`, et c'est TOUT le
     garde-fou. Script Properties n'a pas de transaction : deux écritures peuvent réussir
     l'une sans l'autre. En écrivant `h_` d'abord et en le VÉRIFIANT :
       · l'écriture de `h_` échoue → on ne retire rien, l'ancien état est intact ;
       · `u_` échoue après un `h_` réussi → la santé existe aux DEUX endroits, et la lecture
         préfère `h_`.
     ***Il n'existe aucun ordre où la santé est retirée avant d'être confirmée ailleurs.***
     C'est la même prudence que `_packUser_`, qui ne rend un paquet que s'il se relit. */
  let santeOk = true;
  if (aSante) {
    santeOk = false;
    try {
      const js = JSON.stringify(sante);
      _m19Ecrire_(sp, santeKey_(email), 'h', uid, _packUser_(js));
      santeOk = (_unpackUser_(sp.getProperty(santeKey_(email))) === js);
    } catch(e) {
      /* M-19 (mode 2) : une panne de Drive sur `h_` ne doit JAMAIS être absorbée — l'ancien `h_` resterait lisible et, la lecture préférant `h_`, MASQUERAIT la santé que `u_` vient de recevoir (santé périmée servie en silence). On annule l'enregistrement AVANT toute écriture de `u_` : l'appareil garde sa copie locale et réessaie (règle d'or n°3). Modes 0 et 1 : inchangé. */
      if (STOCKAGE_MODE_ === 2) throw e;
      santeOk = false;
    }
  }
  /* ③ `u_` sans la santé — SEULEMENT si elle est confirmée ailleurs. */
  let aEcrire = data;
  if (aSante && santeOk) {
    aEcrire = {}; Object.keys(data).forEach(function(k){ aEcrire[k] = data[k]; });
    aEcrire.profile = {};
    Object.keys(prof).forEach(function(k){
      if (_CHAMPS_SANTE_.indexOf(k) < 0) aEcrire.profile[k] = prof[k];
    });
  }
  if (uid && aEcrire.uid !== uid) { const c = {}; Object.keys(aEcrire).forEach(function(k){ c[k] = aEcrire[k]; }); c.uid = uid; aEcrire = c; }
  _m19Ecrire_(sp, userKey_(email), 'u', uid, _packUser_(JSON.stringify(aEcrire)));
}

// ─── Mirror Sheets — best-effort, jamais bloquant ───────────
function _mirrorUserToSheet_(email, data) {
  try {
    const ss = _getSheet_();
    let sheet = ss.getSheetByName('Utilisateurs');
    if (!sheet) {
      sheet = ss.insertSheet('Utilisateurs');
      const hdrRange = sheet.getRange(1, 1, 1, 11);
      hdrRange.setValues([['email','nom','genre','age_ans','taille_cm','poids_kg','objectif','activite','premium','nb_seances','derniere_sync']]);
      hdrRange.setFontWeight('bold').setBackground('#f3f3f3');
    }
    const p = data.profile || {};
    const prem = getPremiumStatus_(email);
    const premLabel = prem.premium ? (prem.expiry ? 'premium→' + prem.expiry : 'lifetime') : 'gratuit';
    const row = [
      email,
      p.name          || '',
      p.gender        || '',
      p.age           || '',
      p.height        || '',
      p.bw            || '',
      p.goal          || '',
      p.activityLevel || '',
      premLabel,
      (data.sessions  || []).length,
      new Date().toISOString()
    ];
    // UPSERT : chercher la ligne existante par email (colonne 1)
    const allVals = sheet.getDataRange().getValues();
    let rowIdx = -1;
    for (let i = 1; i < allVals.length; i++) {
      if (String(allVals[i][0]).toLowerCase() === email) { rowIdx = i + 1; break; }
    }
    if (rowIdx > 0) {
      sheet.getRange(rowIdx, 1, 1, row.length).setValues([_safeRow_(row)]);
    } else {
      sheet.appendRow(_safeRow_(row));
    }
  } catch(e) {} // Silencieux — jamais bloquant
}

function loadPremiumData_(email) {
  const raw = PropertiesService.getScriptProperties().getProperty('prem_' + email);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch(e) { return null; }
}

function savePremiumData_(email, data) {
  PropertiesService.getScriptProperties().setProperty('prem_' + email, JSON.stringify(data));
}

function todayStr_() {
  return new Date().toISOString().split('T')[0];
}

var SHEET_ID_ = '1b0kuCk6kuNi26hMJq5Q5R6-mKFeXEexfm2P9SryJ-eg';
function _getSheet_() { return SpreadsheetApp.openById(SHEET_ID_); }

// Liste premium codée en dur — indépendante des Script Properties
// (résiste à tout trigger/init qui écraserait PREMIUM_EMAILS)
const PREMIUM_HARDCODED_ = [
  'michdu75@gmail.com',
  'elineazs32@gmail.com',
  'christophe@famillelanglois.fr',
  'emma.david16@gmail.com',
  'tanna.valery.studio@gmail.com'
];

// Calcule le statut premium d'un email — retourne {premium, expiry}
function getPremiumStatus_(email) {
  const props = PropertiesService.getScriptProperties();

  // 0. Liste codée en dur (toujours prioritaire)
  if (PREMIUM_HARDCODED_.includes(email)) {
    Logger.log('[FT premium] email=' + email + ' | source=HARDCODED | match=true');
    return { premium: true, expiry: null };
  }

  // 1. Whitelist Script Property PREMIUM_EMAILS
  const rawList = props.getProperty('PREMIUM_EMAILS') || '';
  const whitelist = rawList.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  const match = whitelist.includes(email);
  Logger.log('[FT premium] email=' + email + ' | source=PREMIUM_EMAILS | raw="' + rawList + '" | match=' + match);
  if (match) {
    return { premium: true, expiry: null };
  }

  // 2. Accès daté (prem_{email})
  const prem = loadPremiumData_(email);
  if (prem && prem.expiry && prem.expiry >= todayStr_()) {
    return { premium: true, expiry: prem.expiry };
  }

  return { premium: false, expiry: null };
}

// ───────────────────────────────────────────────────────────
function doGet(e) {
  const p = e.parameter || {};

  // One-shot backup avant migration set-tags — s'exécute une seule fois
  const _bProps = PropertiesService.getScriptProperties();
  if (!_bProps.getProperty('backup_set_tags_2026_06_29')) {
    try { backupAllUserData_(); } catch(_e) { Logger.log('backup err: ' + _e); }
    _bProps.setProperty('backup_set_tags_2026_06_29', new Date().toISOString());
  }

  // One-shot purge des triggers installables (fantôme PREMIUM_EMAILS)
  // Nécessite le scope script.scriptapp — si non autorisé, échoue silencieusement (jamais bloquant)
  try {
    const _purgeFlag = _bProps.getProperty('triggers_purged_20260630');
    if (!_purgeFlag) {
      try {
        const allTriggers = ScriptApp.getProjectTriggers();
        const trigLog = allTriggers.map(t => t.getHandlerFunction() + '/' + t.getEventType()).join(', ');
        // Ne pas supprimer le trigger backup quotidien (backupAllUserData_, 2 h du
        // matin) : c'est LE filet de sécurité des données de tous les utilisateurs
        // (sauvegarde JSON quotidienne sur Drive). Sans lui, plus aucun backup et
        // personne ne s'en aperçoit — la purge ci-dessous efface tous les AUTRES.
        allTriggers.forEach(t => {
          if (t.getHandlerFunction() !== 'backupAllUserData_') ScriptApp.deleteTrigger(t);
        });
        Logger.log('[FT cleanup] Triggers supprimés : ' + trigLog);
        _bProps.setProperty('triggers_purged_20260630', new Date().toISOString());
        _bProps.setProperty('triggers_purged_log', trigLog || 'AUCUN');
      } catch(err) {
        Logger.log('[FT cleanup] Scope non autorisé, purge ignorée : ' + err);
        _bProps.setProperty('triggers_purged_20260630', 'skipped_auth');
      }
    }
  } catch(_) {} // Double filet — ne jamais bloquer la réponse GET

  if (p.test) {
    return json_({status:'online', version:'3.5'});
  }

  /* 🔑 DIAGNOSTIC PREMIUM — ?debugPremium=1&email=…&token=<jeton admin>
     🔒 SEC-ADMIN-01 (09/10/2026) — CETTE ROUTE ÉTAIT PUBLIQUE. Sans le moindre jeton, `?debugPremium=1&email=x`
     rendait la liste COMPLÈTE des adresses premium (liste en dur + propriété PREMIUM_EMAILS, brute ET découpée),
     et l'écrivait au passage dans le journal du serveur. Or l'adresse de ce serveur est publique (constants.js).
     ⛔ LE JETON D'ABORD, DÉCIDÉ ICI : `_checkIdeesTok_`, le même que les autres cartes Admin (getIdees, storeHealth…).
        Absent, faux, ou propriété manquante → refus, AVANT toute lecture. Ni l'adresse de l'admin, ni un paramètre
        `admin=true`, ni l'état de l'app ne comptent : le serveur ne les lit pas.
     ⛔ ET SEULEMENT CE QUE LA CARTE « 🔑 Statut Premium » AFFICHE : les doublons de la liste (`hardcodedList`,
        `parsedWhitelist`, `emailQueried`, `whitelistCount`, `premiumResult`) sont partis, et le journal ne reçoit
        plus aucune adresse.
     Pourquoi elle reste (R30) : c'est l'outil qui a démasqué le déclencheur fantôme qui réécrivait PREMIUM_EMAILS
     (d'où le relevé des déclencheurs — des noms de fonctions, aucune donnée de compte), et la carte s'en sert. */
  if (p.debugPremium) {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    if (!p.email) return json_({status:'error', error:'email'});
    const props2 = PropertiesService.getScriptProperties();
    const rawList = props2.getProperty('PREMIUM_EMAILS') || '';
    const whitelist = rawList.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
    const emailQ = (p.email || '').toLowerCase().trim();
    const matchProp = whitelist.includes(emailQ);
    const matchHard = PREMIUM_HARDCODED_.includes(emailQ);
    // Triggers installables (peuvent écraser des properties)
    let triggers = [];
    try {
      triggers = ScriptApp.getProjectTriggers().map(t => ({
        fn: t.getHandlerFunction(),
        type: t.getEventType().toString(),
        src: t.getTriggerSource().toString()
      }));
    } catch(_) {}
    Logger.log('[FT debugPremium] matchProp=' + matchProp + ' | matchHard=' + matchHard + ' | propriete=' + whitelist.length + ' adresse(s)');
    // Liste complète = hardcodé + propriété, sans doublons
    const fullList = Array.from(new Set([...PREMIUM_HARDCODED_, ...whitelist]));
    return json_({
      status: 'ok',
      debugPremium: true,
      rawPremiumEmails: rawList,
      matchProperty: matchProp,
      matchHardcoded: matchHard,
      fullPremiumList: fullList,
      fullPremiumCount: fullList.length,
      projectTriggers: triggers,
      triggerPurgeLog: _bProps.getProperty('triggers_purged_log') || 'pas encore purgé',
      triggerPurgedAt: _bProps.getProperty('triggers_purged_20260630') || null
    });
  }

  // Installation trigger backup quotidien — ouvrir l'URL dans le navigateur une seule fois
  // ?action=installDailyBackup&t=<BACKUP_TOKEN>   (jamais de valeur d'exemple ici : SEC-ADMIN-01, 09/10/2026)
  if (p.action === 'installDailyBackup' && _checkTok_('BACKUP_TOKEN', p.t)) {
    try {
      installDailyBackupTrigger_();
      try { backupAllUserData_(); } catch(be) { Logger.log('[FT backup init] ' + be); }
      const cnt = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'backupAllUserData_').length;
      const folder = _getDriveBackupFolder_();
      return json_({status:'ok', msg:'Trigger dailyBackup installé — ' + cnt + ' trigger(s) actif(s)', firstBackupDone:true, folderId:folder.getId()});
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  // Migration onglets Sheet → Drive — ?action=migrateBackups&t=<BACKUP_TOKEN>
  if (p.action === 'migrateBackups' && _checkTok_('BACKUP_TOKEN', p.t)) {
    try {
      const result = migrateSheetBackupsToDrive_();
      const folder = _getDriveBackupFolder_();
      return json_({status:'ok', folderId:folder.getId(), folderName:'ForceTracker-Backups', ...result});
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  // Vérification état backup Drive — ?action=checkBackup&token=<BACKUP_TOKEN>
  if (p.action === 'checkBackup') {
    // Accepte AUSSI le jeton des idées (hash en dur, fiable) : `BACKUP_TOKEN` est une Script
    // Property, et sur ce projet elles ne persistent pas (c'est exactement pourquoi IDEES_TOKEN
    // a dû passer en hash codé en dur, @auto 2026-07-12). Sans ça la sonde des sauvegardes est
    // inutilisable — donc jamais consultée. L'ancien jeton reste accepté (rétrocompatible).
    if (!_checkTok_('BACKUP_TOKEN', p.token) && !_checkIdeesTok_(p.token))
      return json_({status:'error', error:'unauthorized'});
    try {
      const cnt = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'backupAllUserData_').length;
      const folder = _getDriveBackupFolder_();
      // ⚠️ ON TRIE PAR DATE RÉELLE, PLUS JAMAIS PAR NOM (05/08/2026).
      // Le tri alphabétique plaçait `backup-MIGRATION-2026-06-29-2003.json` APRÈS
      // `backup-2026-08-05....json` — parce que « m » vient après « 2 ». Le fichier de
      // migration du 29 juin était donc annoncé comme « le plus récent » POUR TOUJOURS,
      // et le voyant serait resté ROUGE même avec des sauvegardes parfaites.
      // C'est le pire défaut possible pour une alarme : à force de crier pour rien, on
      // apprend à l'ignorer — et c'est exactement ce qui a coûté 36 jours sans sauvegarde.
      // 👉 Un nom de fichier n'est pas une date. On demande sa date à Drive.
      const infos = [];
      const iter = folder.getFiles();
      while (iter.hasNext()) { const f = iter.next(); infos.push({n:f.getName(), d:f.getDateCreated().getTime()}); }
      infos.sort((a,b) => a.d - b.d);
      const files = infos.map(x => x.n);
      const dernier = infos.length ? infos[infos.length-1] : null;
      return json_({status:'ok', triggersInstalled:cnt, driveFolder:'ForceTracker-Backups',
        folderId:folder.getId(), fileCount:files.length, lastFiles:files.slice(-5),
        /* ⏰ L'HORAIRE EST ENVOYÉ, PLUS ÉCRIT EN DUR DANS L'APP (06/09/2026, R2). `app.js`
           affichait « Programmée chaque nuit » depuis toujours — faux depuis le 31/08, où on
           est passés à 2 passages (2h ET 14h). *Une phrase recopiée dans un autre fichier ne
           suit pas le mécanisme qu'elle décrit.* `triggersAttendus` permet en plus à l'app de
           voir un ÉCART (2 posés sur 2 attendus ≠ 1 posé sur 2). */
        triggersAttendus: BACKUP_HOURS_.length,
        backupHours: BACKUP_HOURS_.slice(),
        schedLabel: _backupSchedLabel_(),
        // Date du plus récent, donnée explicitement : l'app n'a plus à la deviner d'après un nom.
        lastDate: dernier ? new Date(dernier.d).toISOString() : null,
        lastName: dernier ? dernier.n : null});
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  // 🛡️ Dérives du Gardien, agrégées sur TOUS les comptes — ?action=gardienStats&token=…
  // Répond à la seule question utile : « est-ce que ça arrive chez de VRAIS utilisateurs,
  // et à quelle fréquence ? » — au lieu de la déduire du compte du fondateur, dont le Milo
  // est débridé. ⛔ Ne renvoie que des NOMBRES et des prénoms : jamais une phrase.
  if (p.action === 'gardienStats') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    const props = PropertiesService.getScriptProperties().getProperties();
    /* ⚠️ DEUX TOTAUX, PAS UN (22/08/2026) — Michel, devant l'écran : le bloc annonçait
       « TOTAL, tous comptes confondus » et n'agrégeait en réalité que le 📡 DIRECT. On lisait
       donc un total qui CONTREDISAIT son propre détail juste en dessous (2 promesses de
       mémoire chez lui, 1 chez Eline… absentes du « total »). C'est la famille de bugs
       « deux sources qui se contredisent » (BUGS.md), et elle est plus vicieuse que l'absence
       parce que la personne VOIT les deux.
       ⛔ ET ON NE LES ADDITIONNE PAS POUR AUTANT : le direct et l'historique couvrent deux
       ÉPOQUES — l'historique remonte à des versions de Milo antérieures aux correctifs. Les
       fondre donnerait un chiffre qui ne veut rien dire (décision de ft-v946). On rend donc
       DEUX totaux nommés, au lieu d'un total qui ment sur ce qu'il compte. */
    const lignes = [], global = {}, globalRetro = {};
    let retroMessages = 0, retroTotal = 0;
    Object.keys(props).filter(function(k){ return k.indexOf('u_') === 0; }).forEach(function(k){
      try {
        const d = JSON.parse(_unpackUser_(props[k]));
        const g = d.profile && d.profile.gardienStats;
        /* ⭐ ON GARDE AUSSI LES COMPTES SANS AUCUNE DÉRIVE — question de Michel le 21/08 :
           « dis si les testeurs testent Milo ». Avec l'ancien filtre (au moins une dérive),
           un testeur qui utilise Milo SANS déraper n'apparaissait pas du tout : impossible
           de distinguer « ne l'utilise pas » de « l'utilise et tout va bien ». Or
           `retro.messages` compte ses réponses de Milo — c'est LITTÉRALEMENT la mesure
           d'usage. Un compte sans bloc `retro` n'a simplement pas encore rouvert l'app. */
        if (!g || (!g.total && !(g.retro && (g.retro.total || g.retro.messages)))) return;
        Object.keys(g.codes || {}).forEach(function(c){ global[c] = (global[c]||0) + g.codes[c]; });
        if (g.retro) {
          Object.keys(g.retro.codes || {}).forEach(function(c){ globalRetro[c] = (globalRetro[c]||0) + g.retro.codes[c]; });
          retroMessages += Number(g.retro.messages) || 0;
          retroTotal    += Number(g.retro.total)    || 0;
        }
        lignes.push({ nom: (d.profile && d.profile.name) || '?',
                      total: g.total || 0, depuis: g.depuis || '?', dernier: g.dernier || '?',
                      codes: g.codes || {}, retro: g.retro || null });
      } catch(e) {}
    });
    lignes.sort(function(a,b){ return (b.total||0) - (a.total||0); });
    return json_({status:'ok', comptes:lignes.length, global:global, users:lignes,
                  globalRetro:globalRetro, retroMessages:retroMessages, retroTotal:retroTotal});
  }

  // Lecture des idées des testeurs (boîte à idées) — ?action=getIdees&token=…
  if (p.action === 'getIdees') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    let arr = [];
    try { arr = JSON.parse(PropertiesService.getScriptProperties().getProperty('TESTER_IDEAS') || '[]'); } catch(e2) { arr = []; }
    return json_({status:'ok', count: arr.length, ideas: arr});
  }

  // Exercices perso créés par les utilisateurs — ?action=getCustomEx&token=…
  // Michel, 02/08 : « je ne vais jamais dans Google Sheet ». La remontée existait depuis
  // longtemps, mais dans un onglet qu'il n'ouvre pas — donc elle n'existait pas en pratique.
  // Cette route la ramène DANS l'app (onglet Admin), à côté de la boîte à idées.
  if (p.action === 'getCustomEx') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    try {
      const sh = _getSheet_().getSheetByName('Exercices manquants');
      if (!sh) return json_({status:'ok', count:0, exercices:[]});
      const data = sh.getDataRange().getValues();
      const out = [];
      for (let i = 1; i < data.length; i++) {
        const r = data[i];
        if (!r[0]) continue;
        out.push({name:r[0], group:r[1]||'', count:+(r[2]||1),
                  first:_dstr_(r[4]), last:_dstr_(r[5]),
                  musclesP:r[6]||'', musclesS:r[7]||''});
      }
      // les plus DEMANDÉS en premier, puis les plus récents : c'est l'ordre de décision
      out.sort(function(a,b){ return (b.count-a.count) || String(b.last).localeCompare(String(a.last)); });
      return json_({status:'ok', count: out.length, exercices: out});
    } catch(e2) { return json_({status:'error', error:String(e2 && e2.message || e2)}); }
  }

  // Santé du stockage (diagnostic 31/07 : plus AUCUNE écriture depuis le 29/07 — boîte à idées
  // figée, MAIL_FAILS vide malgré les échecs. Suspect : la limite Google de 500 Ko TOTAL sur les
  // Script Properties, où vivent les comptes. Cette sonde mesure le remplissage ET tente une
  // écriture réelle pour lire l'erreur exacte.) — ?action=storeHealth&token=…
  if (p.action === 'storeHealth') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var shp = PropertiesService.getScriptProperties();
    /* M-02 · S1 : la mesure vit dans `_etatReservoir_` (R2) — la carte et l'alerte de stockage lisent la MÊME. Le calcul est celui d'avant : somme de `clé.length + valeur.length`, sonde `PING_DIAG`. */
    var shEtat = _etatReservoir_(shp.getProperties(), function () { shp.setProperty('PING_DIAG', new Date().toISOString()); });
    var shKeys = shEtat.items, shTot = shEtat.total, shItems = shEtat.items;
    shItems.sort(function(a, b){ return b.octets - a.octets; });
    var shWrite = shEtat.ecriture;
    // Refus de rétrécissement d'historique (garde-fou sessions, 02/08) : une alerte qui ne
    // remonte nulle part ne sert à personne — c'est la leçon de la panne du 29/07.
    var shShrink = [];
    try { shShrink = JSON.parse(shp.getProperty('HIST_SHRINK') || '[]'); } catch(eS) {}
    return json_({status:'ok', nbCles: shKeys.length, totalOctets: shTot,
                  limiteOctets: STOCKAGE_CAPACITE_, pourcentPlein: shEtat.pct,
                  testEcriture: shWrite, plusGrosses: shItems.slice(0, 15),
                  histRefus: shShrink.slice(0, 10)});
  }

  // Migration one-shot (31/07) : compresse tous les comptes déjà stockés + supprime le compte
  // de test michdu75+test (décision Michel). Chaque compte n'est réécrit que si le paquet
  // compressé se relit à l'identique (vérification AVANT écriture). — ?action=compressStore&token=…
  if (p.action === 'compressStore') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var csp = PropertiesService.getScriptProperties();
    var csDeleted = false;
    if (csp.getProperty('u_michdu75+test@gmail.com') != null) { csp.deleteProperty('u_michdu75+test@gmail.com'); csDeleted = true; }
    try { csp.deleteProperty('PING_DIAG'); } catch(eD) {}
    /* ⛔ `h_` AUSSI depuis la séparation du 01/09 : une clé oubliée ici resterait en clair
       et regrossirait le réservoir — c'est exactement la panne du 29/07 (102 % de 512 Ko). */
    var csKeys = csp.getKeys().filter(function(k){ return k.indexOf('u_') === 0 || k.indexOf('h_') === 0; });
    var csBefore = 0, csAfter = 0, csDone = 0, csDeja = 0, csVerifKo = 0;
    csKeys.forEach(function(k){
      var raw = csp.getProperty(k) || '';
      csBefore += raw.length;
      if (raw.slice(0, 3) === 'GZ:' || raw.slice(0, 2) === 'P:') { csDeja++; csAfter += raw.length; return; }   // M-19 : un pointeur n'est jamais recompressé
      var packed = _packUser_(raw);
      if (packed !== raw && _unpackUser_(packed) === raw) { csp.setProperty(k, packed); csDone++; csAfter += packed.length; }
      else { if (packed !== raw) csVerifKo++; csAfter += raw.length; }
    });
    return json_({status:'ok', comptes: csKeys.length, compresses: csDone, dejaCompresses: csDeja,
                  verifEchouee: csVerifKo, testSupprime: csDeleted, avantOctets: csBefore, apresOctets: csAfter});
  }

  // Échecs d'envoi de mail (diagnostic panne silencieuse) — ?action=mailFails&token=…
  if (p.action === 'mailFails') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var mf = [];
    try { mf = JSON.parse(PropertiesService.getScriptProperties().getProperty('MAIL_FAILS') || '[]'); } catch(e2) { mf = []; }
    var quotaMail = null;
    try { quotaMail = MailApp.getRemainingDailyQuota(); } catch(e3) {}
    return json_({status:'ok', count: mf.length, fails: mf, quotaMailRestant: quotaMail});
  }

  // Consommation IA du jour (garde-fou coût) — ?action=aiUsage&token=…
  if (p.action === 'aiUsage') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var sp = PropertiesService.getScriptProperties();
    var q = {};
    try { q = JSON.parse(sp.getProperty('ai_quota') || '{}'); } catch(e2) { q = {}; }
    var byEmail = q.byEmail || {};
    var top = Object.keys(byEmail).map(function(k){ return {email:k, count:byEmail[k]}; })
                    .sort(function(a,b){ return b.count - a.count; }).slice(0, 30);
    var _seen = String(sp.getProperty('AI_CAP_SEEN') || '').split('|');
    var _pl = _aiPlafonds_(sp);   // les plafonds APPLIQUÉS (SECU-05 : l'écran annonçait les anciens 1500 / 100)
    return json_({
      status: 'ok',
      capArmed: _seen[0] === 'armed',
      capSeenAt: _seen[1] || null,
      capKnown: !!_seen[0],
      capAnonAt: _seen[2] || null,   // dernier appel de comptage SANS secret valide (diagnostic, jamais un état)
      date: q.date || null,
      global: q.global || 0,
      globalMax: _pl.globalMax,
      emailMax: _pl.emailMax,
      uniqueUsers: Object.keys(byEmail).length,
      topUsers: top,
      // 💰 Usage réel (③, 24/08/2026) — tokens ET une estimation en euros. Les tarifs sont
      // repris TELS QUELS de `tests/milo/eval.js` (MODELES.prod/haiku) : deux runtimes
      // séparés (Apps Script / Node) ne peuvent pas littéralement partager un module, mais
      // ils doivent partager le CHIFFRE — si les tarifs Anthropic changent, mettre à jour
      // les deux (le commentaire de chaque fichier renvoie à l'autre).
      usage: _aiUsageLire_()
    });
  }

  /* 🔁 DOUBLONS DANS L'ONGLET `Sessions` — ?action=sessionDoublons&token=…&email=…
     ⛔⛔ LECTURE SEULE. CETTE ROUTE NE SUPPRIME RIEN, ET C'EST LE POINT (R29). Les données
     du classeur sont celles de la personne : on lui MONTRE ce qu'on voit, elle décide. Un
     nettoyage automatique sur la foi d'un algorithme qu'elle n'a pas vu tourner, c'est
     exactement le geste qu'on refuse.

     ⚠️ POURQUOI ELLE EXISTE (31/08/2026). Avant ft-v1077, `handleLogSession_` écrivait une
     ligne PAR SÉRIE : une grosse séance dépassait les 8 s d'attente du téléphone, qui
     abandonnait — mais **le script Google, lui, finissait d'écrire**. La séance restait
     marquée « non synchronisée », et chaque nouvel essai re-collait les mêmes lignes.
     *Un délai dépassé n'est pas un échec, c'est une réponse qu'on n'a pas attendue.*

     ⛔ UNE SEULE LECTURE DU CLASSEUR (`getDataRange`), pas une par ligne — c'est la leçon
     qu'on vient de payer juste au-dessus : ce qui grandit avec les données finit par
     dépasser un délai fixe.

     ⚠️ LA LIMITE EST RENDUE, PAS TUE : les lignes écrites AVANT ft-v1018 n'ont pas de
     colonne `email`. Elles ne sont attribuables à personne, donc elles ne sont ni comptées
     ni accusées — et leur nombre est renvoyé, pour que l'écran puisse le dire. */
  /* 🩹 CHERCHER LA CORRUPTION DE ft-v1057 CHEZ TOUT LE MONDE (01/09/2026) — demande de Michel
     apres avoir vu le compte d'Eline : « ce que j'ai eu moi les autres peuvent l'avoir aussi,
     faut absolument qu'on puisse verifier le compte des autres utilisateurs ». Il a raison :
     le defaut est arrive le 30/08 et il touche TOUTE personne ayant corrige un poids au clavier
     depuis — on ne peut pas attendre que chacun s'en apercoive.
     ⛔ CE QU'ON CHERCHE EST LA SIGNATURE, PAS UNE SUPPOSITION : une serie FAITE dont le poids
     ou les reps valent `null`. C'est ce que `JSON.stringify(NaN)` produit, et l'app n'ecrit
     jamais ca autrement (ses deux ecrivains passent par `numFR(...)||0`).
     ⛔⛔ CETTE ROUTE NE MODIFIE RIEN, ET ELLE NE LIT PAS L'ENTRAINEMENT DES GENS. Elle rend un
     COMPTE par personne, avec la date et le nom de l'exercice — le minimum pour pouvoir les
     prevenir — jamais les charges, jamais le profil, jamais la sante. *Un detecteur qui ouvre
     les donnees de tout le monde pour trouver trois series nulles serait pire que le defaut.*
     ⛔ Et elle ne repare pas : la valeur d'origine est PERDUE, la deviner serait inventer un
     entrainement a la place de quelqu'un (R29). */
  if (p.action === 'setsCorrompus') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    try {
      var _pr = PropertiesService.getScriptProperties().getProperties();
      var _cl = Object.keys(_pr).filter(function(k){ return k.indexOf('u_') === 0; });
      var _comptes = [], _totalSeries = 0, _illisibles = 0;
      _cl.forEach(function(k){
        var _d;
        try { _d = JSON.parse(_unpackUser_(_pr[k])); } catch(e){ _illisibles++; return; }
        if (!_d) { _illisibles++; return; }
        var _touche = [], _n = 0;
        (_d.sessions || []).forEach(function(se){
          (se.exs || se.exercises || []).forEach(function(ex){
            var _c = 0;
            (ex.sets || []).forEach(function(st){
              if (!st || !st.done) return;
              /* ⛔ `null` ET la clé ABSENTE : `JSON.stringify` produit l'un pour NaN et
                 supprime l'autre pour `undefined`. Les deux viennent du même défaut. */
              var _kgKo = (st.kg === null || st.kg === undefined);
              var _repsKo = (st.reps === null || st.reps === undefined);
              if (_kgKo || _repsKo) { _c++; _n++; _totalSeries++; }
            });
            if (_c) _touche.push({ date: se.date || '?', ex: String(ex.name || '?').slice(0, 40), n: _c });
          });
        });
        if (_n) _comptes.push({ email: _d.email || k.slice(2), series: _n, lignes: _touche.slice(0, 12) });
      });
      _comptes.sort(function(a,b){ return b.series - a.series; });
      return json_({ status:'ok', comptes:_comptes, totalSeries:_totalSeries,
                     comptesLus:_cl.length, illisibles:_illisibles });
    } catch(e) { return json_({status:'error', error:String(e)}); }
  }

  if (p.action === 'sessionDoublons') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var _mail = String(p.email || '').toLowerCase().trim();
    if (!_mail) return json_({status:'error', error:'email requis'});
    try {
      var _sh = _getSheet_().getSheetByName('Sessions');
      if (!_sh) return json_({status:'ok', total:0, sansEmail:0, dates:[]});
      var _v = _sh.getDataRange().getValues();
      var _sansEmail = 0, _aMoi = 0;
      var _parDate = {};                       // date → { signature → nb }
      for (var i = 1; i < _v.length; i++) {
        var r = _v[i];
        if (!r || !r[0]) continue;
        var em = String(r[11] == null ? '' : r[11]).toLowerCase().trim();
        if (!em) { _sansEmail++; continue; }
        if (em !== _mail) continue;
        _aMoi++;
        var d = (r[0] instanceof Date)
          ? Utilities.formatDate(r[0], 'Europe/Paris', 'yyyy-MM-dd')
          : String(r[0]).slice(0, 10);
        // La signature d'une SÉRIE : ce qui doit être unique dans une séance.
        var sig = [r[1], r[2], r[3], r[4], r[5]].join('|');
        if (!_parDate[d]) _parDate[d] = {};
        _parDate[d][sig] = (_parDate[d][sig] || 0) + 1;
      }
      var _dates = Object.keys(_parDate).sort().reverse().map(function(d){
        var m = _parDate[d], lignes = 0, uniques = 0, maxi = 1;
        for (var k in m) { lignes += m[k]; uniques++; if (m[k] > maxi) maxi = m[k]; }
        return {date:d, lignes:lignes, uniques:uniques,
                exemplaires:maxi, enTrop:lignes - uniques};
      });
      var _sales = _dates.filter(function(x){ return x.enTrop > 0; });
      return json_({status:'ok', total:_aMoi, sansEmail:_sansEmail,
                    datesAvecDoublons:_sales.length,
                    lignesEnTrop:_sales.reduce(function(a,x){ return a + x.enTrop; }, 0),
                    dates:_dates.slice(0, 40)});
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  /* 🧹 NETTOYER LES DOUBLONS — ?action=sessionNettoyer&token=…&email=…[&confirme=1]
     ⚠️ C'EST LA SEULE ROUTE DE CE FICHIER QUI SUPPRIME DES LIGNES, et elle est écrite en
     conséquence. Michel a donné son go APRÈS avoir vu le constat (sa séance du 31/08 écrite
     **7 fois**, celle du 28/08 en double, 157 lignes en trop) — jamais avant (**R29**).

     ⛔⛔ TROIS GARDE-FOUS, ET AUCUN N'EST DÉCORATIF :
     ① **APERÇU PAR DÉFAUT.** Sans `confirme=1`, la route ne supprime RIEN : elle rend ce
        qui partirait. *On ne détruit pas sur la foi d'un algorithme que personne n'a vu
        tourner.*
     ② **UNE COPIE DE L'ONGLET AVANT DE TOUCHER QUOI QUE CE SOIT.** La sauvegarde nocturne
        garde les COMPTES, pas le classeur : sans cette copie, une suppression n'aurait
        aucun retour arrière. Elle est faite AVANT la 1ʳᵉ suppression, et si elle échoue on
        s'arrête net.
     ③ **PLAFOND DE SÛRETÉ — ET IL N'EST PAS UN RATIO, C'EST UNE MESURE QUI L'A DIT.** Mon
        1ᵉʳ jet refusait au-delà de **la moitié** des lignes de la personne. ⛔⛔ Or le cas de
        Michel est précisément celui-là : sa séance du 31/08 est écrite **7 fois**, donc
        **6 lignes sur 7 sont des doublons légitimes** — le garde-fou aurait refusé le seul
        cas pour lequel on écrit cette route. *Un ratio ne distingue pas « je me trompe en
        grand » de « il y a vraiment beaucoup de doublons ».*
        👉 Le plafond est donc **absolu** (échelle absurde), et la vraie protection est
        ailleurs : ① l'**aperçu**, où la personne voit le nombre avant de confirmer, et le
        fait qu'on ne supprime **jamais** la première occurrence d'une signature — c'est
        garanti par construction, pas par un seuil.

     ⛔ ON GARDE LE PREMIER EXEMPLAIRE de chaque série (le plus ancien : c'est l'écriture
     d'origine), et on ne touche QUE les lignes qui portent l'email demandé — ni celles des
     autres testeurs, ni les ~3000 lignes sans email (écrites avant ft-v1018), qui ne sont
     attribuables à personne.

     ⚠️⚠️ ET LA SUPPRESSION SE FAIT PAR BLOCS, DE BAS EN HAUT. 157 `deleteRow` referaient
     EXACTEMENT le bug de ft-v1077 — un aller-retour vers le classeur par ligne, et le
     téléphone abandonne à 8 s. De bas en haut, parce que supprimer une ligne décale toutes
     celles du dessous : en descendant, les index qu'on n'a pas encore traités deviendraient
     faux, en silence. */
  if (p.action === 'sessionNettoyer') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    var _m = String(p.email || '').toLowerCase().trim();
    if (!_m) return json_({status:'error', error:'email requis'});
    try {
      var _s = _getSheet_().getSheetByName('Sessions');
      if (!_s) return json_({status:'ok', aSupprimer:0, lignes:[]});
      var _vals = _s.getDataRange().getValues();
      var _vu = {}, _tuer = [], _aMoi = 0, _apercu = [];
      for (var i = 1; i < _vals.length; i++) {
        var r = _vals[i];
        if (!r || !r[0]) continue;
        var em = String(r[11] == null ? '' : r[11]).toLowerCase().trim();
        if (em !== _m) continue;                 // autres testeurs et lignes sans email : jamais touchées
        _aMoi++;
        var d = (r[0] instanceof Date)
          ? Utilities.formatDate(r[0], 'Europe/Paris', 'yyyy-MM-dd')
          : String(r[0]).slice(0, 10);
        var sig = [d, r[1], r[2], r[3], r[4], r[5]].join('|');
        if (_vu[sig]) {
          _tuer.push(i + 1);                     // ligne de la FEUILLE (1-indexée, en-tête inclus)
          if (_apercu.length < 8) _apercu.push({date:d, exercice:String(r[1]), serie:r[2], kg:r[4], reps:r[5]});
        } else { _vu[sig] = true; }
      }
      if (!_tuer.length) return json_({status:'ok', aSupprimer:0, total:_aMoi, apercu:[]});
      /* ③ le plafond, ABSOLU : à cette échelle ce n'est plus un doublon, c'est un défaut de
         signature qui ratisserait tout le classeur. Un RATIO refuserait le cas de Michel
         (7 exemplaires → 6 lignes sur 7 à retirer), c'est-à-dire le seul qu'on vise. */
      if (_tuer.length > 5000)
        return json_({status:'error', error:'refus de sûreté : '+_tuer.length
                      +' lignes, c\'est trop pour être des doublons. Rien n\'a été touché.'});
      if (String(p.confirme || '') !== '1')
        return json_({status:'ok', apercuSeul:true, aSupprimer:_tuer.length,
                      total:_aMoi, apercu:_apercu});
      // ② la copie de sûreté, AVANT la première suppression
      var _nomCopie = 'Sessions-avant-nettoyage-'
        + Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd-HHmm');
      try { _s.copyTo(_getSheet_()).setName(_nomCopie); }
      catch (eCopie) {
        return json_({status:'error', error:'copie de sûreté impossible ('+eCopie.message
                      +') — RIEN n\'a été supprimé.'});
      }
      // ⚠️ de BAS en HAUT, et par blocs contigus (jamais une ligne à la fois)
      _tuer.sort(function(a,b){ return b - a; });
      var _blocs = 0, _fin = 0;
      while (_fin < _tuer.length) {
        var haut = _tuer[_fin], k = _fin;
        while (k + 1 < _tuer.length && _tuer[k + 1] === _tuer[k] - 1) k++;
        var bas = _tuer[k];
        _s.deleteRows(bas, haut - bas + 1);
        _blocs++; _fin = k + 1;
      }
      return json_({status:'ok', supprimees:_tuer.length, blocs:_blocs,
                    copie:_nomCopie, total:_aMoi});
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  // Test garde-fou universel — ?action=testGardeFou&token=<jeton admin>
  // 🔒 SEC-ADMIN-01 (09/10/2026) : une route de DIAGNOSTIC qui ÉCRIT (un compte de test, une sauvegarde de profil,
  // le compteur de transition) était ouverte à tous. Même jeton que les autres routes Admin ; sans lui, rien n'est
  // écrit. Le test lui-même ne change pas.
  if (p.action === 'testGardeFou') {
    if (!_checkIdeesTok_(p.token)) return json_({status:'error', error:'token'});
    try {
      const te = 'ft_gf_' + Date.now() + '@test.internal';
      saveUserData_(te, {email:te, profile:{name:'TestGardeFou', age:35, bw:80, goal:'muscle'},
        sessions:[{id:'t1', date:'2026-07-02'}], prs:{'Squat':{rm1:100, kg:80, reps:6}}, programmes:[]});
      // Push vide — doit être refusé
      handleSaveProfile_({email:te, name:'', age:0, bw:0, goal:'', sessions:[], prs:{}, badges:{}});
      const after = loadUserData_(te);
      PropertiesService.getScriptProperties().deleteProperty(userKey_(te)); // cleanup
      const ok = after.profile.name === 'TestGardeFou'
               && (after.sessions||[]).length === 1
               && Object.keys(after.prs||{}).length === 1
               && after.profile.age === 35
               && after.profile.bw === 80
               && after.profile.goal === 'muscle';
      return json_({
        status: ok ? 'ok' : 'FAILED',
        gardeFouUniversel: ok,
        details: {
          name: after.profile.name, age: after.profile.age, bw: after.profile.bw,
          goal: after.profile.goal, sessions: (after.sessions||[]).length,
          prs: Object.keys(after.prs||{}).length
        }
      });
    } catch(err) { return json_({status:'error', error:err.message}); }
  }

  // Déverrouillage admin (dernier recours) : retire le code perso d'un compte si
  // un utilisateur est vraiment coincé. Protégé par ADMIN_TOKEN (Script Property).
  // ?action=adminUnlockAuth&email=...&token=<ADMIN_TOKEN>
  if (p.action === 'adminUnlockAuth') {
    if (!_checkTok_('ADMIN_TOKEN', p.token)) return json_({status:'error', error:'unauthorized'});
    var _e = (p.email || '').toLowerCase().trim();
    if (!_e) return json_({status:'error', error:'email'});
    PropertiesService.getScriptProperties().deleteProperty('auth_' + _e);
    return json_({status:'ok', unlocked:_e});
  }

  // « Ce compte est-il protégé ? » en LECTURE SIMPLE — ?action=authStatus&email=…
  // ⚠️ Ouvert exprès en GET (07/08/2026, demande de Michel : un lien par personne pour vérifier
  // qui est encore exposé). Ne renvoie QUE deux booléens : aucune donnée personnelle, aucun
  // secret, et surtout PAS le code. La même route existe déjà en POST sans jeton depuis ft-v757 :
  // ouvrir le GET n'expose donc rien de plus, ça évite juste de devoir bricoler une requête.
  // ⚠️ Et c'est précisément pour ÉVITER d'utiliser `loadProfile` pour cette question : celui-là
  // déverserait le compte entier (bilans sanguins compris) dans le navigateur, pour lire un
  // oui/non. *On ne regarde pas la vie de quelqu'un pour savoir s'il a mis un mot de passe.*
  // `light:true` forcé : on ne décompresse pas le compte pour lire un booléen (piège du 04/08,
  // 4 comptes sur 5 en « non vérifié » parce que la requête n'aboutissait pas sur les gros).
  if (p.action === 'authStatus' && p.email) {
    return handleAuthStatus_({email: p.email, light: true});
  }

  if (p.action === 'loadProfile' && p.email) {
    const email = (p.email || '').toLowerCase().trim();
    const _a = _lectureAutorisee_(email, p.authCode);
    if (!_a.ok) return json_(_authRefus_(_a, true));
    const _l = _m19LectureClient_(email);
    if (_l.refus) return _l.refus;
    const data = _l.data;
    const prem = getPremiumStatus_(email);
    if (!data) return json_({status:'not_found', premium: prem.premium, premiumExpiry: prem.expiry});
    return json_({
      status:         'ok',
      premium:        prem.premium,
      premiumExpiry:  prem.expiry,
      profile:        data.profile        || {},
      prs:            data.prs            || {},
      sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,   // F2-B : déjà filtrées par le registre (défense en profondeur)
      sessSupprimees: Array.isArray(data.sessSupprimees) ? data.sessSupprimees : [],
      capSessSupprimees: true,
      weightLog:      data.weightLog      || [],
      goalLog:        data.goalLog        || [],   // historique des changements d'objectif (ft-v1010)
      sleepLog:       data.sleepLog       || [],
      dayStateLog:    data.dayStateLog    || [],
      mensLog:        data.mensLog        || [],   // 📏 journal des mensurations (ft-v1140)
      missedLog:      data.missedLog      || [],   // séances prévues et non faites (ft-v1140)
      evalPasses:     data.evalPasses     || [],   // 📊 historique du banc (ft-v1141)
      evalHist:       data.evalHist       || {},   // … et son détail par scénario
      cycle:          data.cycle          || null,
      /* ⚠️ ft-v1092 — CETTE CLÉ ANNONÇAIT UNE PHASE QUI ÉTAIT UNE CONSTANTE. `handleSaveProfile_`
         range `nutritionPhase` dans `profile`, jamais à la racine : `data.nutritionPhase` était
         donc toujours `undefined` et cette ligne rendait « charge » à tout le monde, quelle que
         soit la vraie valeur — assise juste à côté, dans `profile`. Rien n'était cassé pour la
         personne (l'app lit `profile.nutritionPhase`), mais un seul propriétaire (R2) : le jour
         où un écran ou un outil lit cette clé, il ne repartira pas silencieusement en « charge ». */
      nutritionPhase: (data.profile && data.profile.nutritionPhase) || 'charge',
      coachMemory:    (data.profile && data.profile.coachMemory) || '',
      coachMemoryMeta:(data.profile && data.profile.coachMemoryMeta) || null,
      healthInbox:    data.healthInbox    || [],
      healthDaily:    data.healthDaily    || []
    });
  }

  return json_({status:'error', error:'Unknown GET action'});
}

function handleLoadProfilePost_(body) {
  const email = (body.email || '').toLowerCase().trim();
  if (!email) return json_({status:'error', error:'email required'});
  /* F3 — une LECTURE qui présente le jeton de CE compte n'est pas verrouillée par les essais d'un tiers (le code reste exigé). */
  const _a = _lectureAutorisee_(email, body.authCode, _jetonDuCompte_(body.token, email));
  if (!_a.ok) return json_(_authRefus_(_a, true));
  const _l = _m19LectureClient_(email);
  if (_l.refus) return _l.refus;
  const data = _l.data;
  const prem = getPremiumStatus_(email);
  if (!data) return json_({status:'not_found', premium: prem.premium, premiumExpiry: prem.expiry});
  return json_({
    status:         'ok',
    premium:        prem.premium,
    premiumExpiry:  prem.expiry,
    profile:        data.profile        || {},
    prs:            data.prs            || {},
    sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,   // F2-B : déjà filtrées par le registre (défense en profondeur)
    sessSupprimees: Array.isArray(data.sessSupprimees) ? data.sessSupprimees : [],
    capSessSupprimees: true,
    weightLog:      data.weightLog      || [],
    goalLog:        data.goalLog        || [],   // historique des changements d'objectif (ft-v1010)
    sleepLog:       data.sleepLog       || [],
    dayStateLog:    data.dayStateLog    || [],
    mensLog:        data.mensLog        || [],   // 📏 journal des mensurations (ft-v1140)
    missedLog:      data.missedLog      || [],   // séances prévues et non faites (ft-v1140)
    evalPasses:     data.evalPasses     || [],   // 📊 historique du banc (ft-v1141)
    evalHist:       data.evalHist       || {},   // … et son détail par scénario
    cycle:          data.cycle          || null,
    programmes:     data.programmes     || [],
    exRestPref:     data.exRestPref     || {},
    exSwaps:        data.exSwaps        || {},
    nutritionPhase: (data.profile && data.profile.nutritionPhase) || 'charge',   // idem — un seul propriétaire (ft-v1092)
    coachMemory:    (data.profile && data.profile.coachMemory) || '',
    coachMemoryMeta:(data.profile && data.profile.coachMemoryMeta) || null,
    healthInbox:    data.healthInbox    || [],
    healthDaily:    data.healthDaily    || []
  });
}

// Safeguard permanent : s'assure que PREMIUM_HARDCODED_ est toujours dans PREMIUM_EMAILS
function ensurePremiumEmails_() {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty('PREMIUM_EMAILS') || '';
  const existing = raw.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  const missing = PREMIUM_HARDCODED_.filter(e => !existing.includes(e));
  if (missing.length > 0) {
    const merged = Array.from(new Set([...PREMIUM_HARDCODED_, ...existing]));
    props.setProperty('PREMIUM_EMAILS', merged.join(','));
    Logger.log('[FT safeguard] PREMIUM_EMAILS corrigé : ' + merged.join(','));
  }
}

// ── Garde-fou coût IA : compteurs journaliers d'appels IA (1 propriété JSON,
// remise à zéro automatique chaque jour). Limites réglables via Script Properties
// AI_GLOBAL_MAX / AI_EMAIL_MAX (sans redéploiement). Fail-open : en cas d'erreur,
// on ne bloque JAMAIS un vrai utilisateur.
/* 🔧 PLAFOND RELEVÉ POUR LES COMPTES DE DÉVELOPPEMENT (25/08/2026, demande de Michel).
   POURQUOI : le banc d'essai de Milo (`tests/milo/eval.js`) envoie **53 appels** en une passe,
   au-dessus du plafond de 50/jour/email — il se faisait couper au 50ᵉ scénario. Et comme une
   mesure avant/après (R34) demande DEUX passes, 50 ne suffisait de toute façon pas.

   ⛔⛔ POURQUOI 150 ET PAS PLUS — la raison est écrite juste en dessous, dans le commentaire
   d'origine : *« baissé de 100 : l'email est usurpable »*. L'URL Apps Script est PUBLIQUE
   (elle est dans `constants.js`, dépôt public), donc n'importe qui peut envoyer une requête
   en se prétendant être l'un de ces emails. Relever ce chiffre, c'est ouvrir une porte que
   quelqu'un d'autre peut emprunter. 150 laisse de quoi jouer deux passes du banc d'essai et
   rien de plus. ⚠️ **Ne pas le monter « pour être tranquille » : c'est exactement le geste
   contre lequel la ligne du dessous met en garde.**

   ⭐ CE QUI BORNE VRAIMENT LE RISQUE reste le plafond GLOBAL (600/jour) : le pire cas d'une
   usurpation est de brûler 150 appels au lieu de 50, jamais une facture qui s'emballe.

   ⛔ MÊME MÉCANIQUE QUE `PREMIUM_HARDCODED_` (R13, on ne réinvente rien) : une liste EN DUR,
   volontairement — une Script Property serait réglable sans redéploiement, mais elle est aussi
   ce qui se fait réécrire en silence (cf. le déclencheur fantôme de `PREMIUM_EMAILS`). */
/* ⚠️ CE CHIFFRE EST RÉPÉTÉ DANS `coach.js` (`_EV_QUOTA_JOUR`) : le devis du benchmark annonce
   ce qu'une passe consomme sur ce plafond. Deux runtimes séparés ne peuvent pas partager une
   constante — s'il bouge ici, il bouge là-bas. */
var AI_MAX_DEV_ = 150;
var AI_EMAILS_DEV_ = ['michdu75@gmail.com'];

/* ⭐ UN SEUL PROPRIÉTAIRE DES PLAFONDS DU JOUR (R2). La route d'administration (`aiUsage`) annonçait
   1500 / 100 — les valeurs d'AVANT leur baisse — alors que le serveur appliquait 600 / 50 : l'écran
   disait un chiffre que rien n'appliquait (SECU-05). Les deux lisent désormais cette fonction ; les
   valeurs par défaut ne vivent qu'ici. */
function _aiPlafonds_(sp) {
  sp = sp || PropertiesService.getScriptProperties();
  return {
    globalMax: parseInt(sp.getProperty('AI_GLOBAL_MAX'), 10) || 600, // total / jour (baissé de 1500 : borne le coût en cas d'abus)
    emailMax:  parseInt(sp.getProperty('AI_EMAIL_MAX'), 10)  || 50   // / jour / email (baissé de 100)
  };
}

/* ⭐⭐ LIRE L'ÉTAT N'EST PAS CONSOMMER UNE UNITÉ — la séparation qui ferme le double
   comptage (18/09/2026, phase 3).

   ⛔⛔ LE DÉFAUT QU'ELLE CORRIGE, MESURÉ PUIS REPRODUIT SUR LA SOURCE. Un appel IA venu du
   Worker traverse DEUX routes d'Apps Script : `authIdentity` (qui demande « qui es-tu, et
   es-tu bloqué ? ») puis `aiCount` (qui compte). Les deux appelaient `_aiQuotaBlock_` — et
   cette fonction n'est PAS une lecture : elle incrémente et enregistre.
   👉 **Chaque appel IA consommait deux unités.** Plafonds réels : 25/jour/e-mail au lieu de
   50, 300/jour au lieu de 600, 75 au lieu de 150 pour le compte de développement.

   ⭐ ET UN SECOND DÉFAUT, PLUS DISCRET, TOMBE AVEC : un appel **refusé** consommait quand
   même, puisque l'identité incrémentait avant que le Worker ne décide de répondre 429.
   *Un garde-fou qui se déclenche en consommant la ressource qu'il protège travaille contre
   lui-même* — quelqu'un déjà bloqué creusait son propre plafond en réessayant.

   ⛔ ON NE COMPENSE PAS EN DOUBLANT LES PLAFONDS (consigne de Michel) : 600 / 50 / 150 ne
   bougent pas d'un chiffre. *Doubler un plafond pour absorber un double comptage, c'est
   graver le bug dans la configuration et le rendre indétectable.*

   ⚠️ Cette fonction NE DOIT JAMAIS ÉCRIRE. C'est tout son intérêt, et c'est ce que le témoin
   B-CCCXXXIII ② fige : ni `q.global++`, ni affectation dans `byEmail`, ni `setProperty`. */
function _aiQuotaEtat_(email) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var P = _aiPlafonds_(sp), GLOBAL_MAX = P.globalMax, EMAIL_MAX = P.emailMax;
    var tz = Session.getScriptTimeZone() || 'Europe/Paris';
    var today = Utilities.formatDate(new Date(), tz, 'yyyyMMdd');
    var raw = sp.getProperty('ai_quota');
    var q = raw ? JSON.parse(raw) : null;
    if (!q || q.date !== today) q = { date: today, global: 0, byEmail: {} };
    var e = (email || 'anon').toString().toLowerCase().trim() || 'anon';
    var ec = q.byEmail[e] || 0;
    // ⚠️ Le plafond de développement s'applique APRÈS la lecture de la Script Property : si
    // `AI_EMAIL_MAX` était un jour réglée PLUS HAUT que 150, on garde la valeur la plus haute
    // — ce garde-fou relève un plafond, il ne doit jamais en abaisser un.
    if (AI_EMAILS_DEV_.indexOf(e) >= 0 && AI_MAX_DEV_ > EMAIL_MAX) EMAIL_MAX = AI_MAX_DEV_;
    if (q.global >= GLOBAL_MAX) return { blocked: true, scope: 'global' };
    if (ec >= EMAIL_MAX)        return { blocked: true, scope: 'email' };
    // ⭐ On rend l'état ET de quoi consommer, pour que l'appelant qui consomme n'ait pas à
    // relire les Script Properties une seconde fois (R2 : une règle, un propriétaire).
    return { blocked: false, _sp: sp, _q: q, _e: e };
  } catch (err) {
    // ⛔ REPLI OUVERT, décision inchangée : une erreur de configuration ne doit jamais couper
    // Milo (règle d'or 3). La séparation ajoute une fonction, elle ne durcit rien.
    return { blocked: false };
  }
}

/* ⭐ LE SEUL CHEMIN QUI CONSOMME. Appelé par la route de comptage (`aiCount`) et par la porte
   directe d'Apps Script (`doPost`) — jamais par l'identité. Un appel IA = une unité. */
function _aiQuotaBlock_(email) {
  try {
    var etat = _aiQuotaEtat_(email);
    if (etat.blocked) return { blocked: true, scope: etat.scope };
    // ⛔ Si la lecture est tombée dans son repli, elle ne rend ni `_sp` ni `_q` : on ne peut
    // alors PAS consommer, et on laisse passer — même repli ouvert qu'avant, au même endroit.
    if (!etat._sp || !etat._q) return { blocked: false };
    var q = etat._q;
    q.global++;
    q.byEmail[etat._e] = (q.byEmail[etat._e] || 0) + 1;
    etat._sp.setProperty('ai_quota', JSON.stringify(q));
    return { blocked: false };
  } catch (err) {
    return { blocked: false };
  }
}

// 🔐 LE JETON DU WORKER, EXTRAIT UNE SEULE FOIS (24/08/2026) — R2 : il vivait recopié en
// dur (`_HASH_COUNT`) dans la route `aiCount` seule. La nouvelle route `aiUsageLog`
// (instrumentation du coût réel, ③) a besoin exactement de la même vérification — on
// factorise plutôt que de coller une 2ᵉ empreinte SHA-256 identique quelque part.
// ⚠️ REPLI OUVERT (comme `aiCount`) : un jeton absent/faux rend `false`, jamais une erreur —
// une panne de configuration ne doit jamais couper Milo (règle d'or #3).
// 🔐 EMPREINTE REGÉNÉRÉE LE 30/08/2026 — Michel était devant son PC, on arme enfin la
// serrure. L'empreinte du 25/08 était bien là, mais sa clé en clair n'existait NULLE PART
// (elle ne doit jamais toucher ce dépôt public) : une empreinte ne se remonte pas, donc la
// seule issue était d'en refaire une paire. La clé a été transmise à Michel dans la
// conversation, et posée par lui dans `FT_COUNT_TOKEN` chez Cloudflare.
// 🔐 EMPREINTE REGÉNÉRÉE LE 25/08/2026. La clé posée le 11/08 chez Cloudflare avait été
// PERDUE — et une empreinte ne se remonte pas, donc le plafond de dépense est resté désarmé
// depuis. Nouvelle paire : la clé en clair vit UNIQUEMENT dans la variable `FT_COUNT_TOKEN`
// du Worker Cloudflare, jamais ici (ce dépôt est public).
// ⚠️ Si cette empreinte change sans que la clé suive chez Cloudflare, le plafond se DÉSARME
// en silence — c'est exactement ce qui s'est passé le 11/08, deux jours sans que ça se voie.
// La ligne « 🛡️ Plafond de dépense » de Profil → Admin → Santé du système est le seul endroit
// où ça se lit : la vérifier APRÈS avoir posé la clé, pas avant.
var _COUNT_TOKEN_HASH_ = '0882b64cea5a100f52ef8d8e7b02e688dde6f94a47bdbe66524eb048bf94630a';
function _countTokenArme_(token) {
  var recu = String(token == null ? '' : token).trim();
  return recu.length >= 12 && _sha256hex_(recu) === _COUNT_TOKEN_HASH_;
}

/* 👁️ L'ÉTAT DU PLAFOND, CONSTATÉ (11/08/2026) — ET CE QUI EN FAIT UNE PREUVE (F2). Sans trace, l'état du plafond n'est lisible NULLE PART :
   Michel a posé le secret et n'avait aucun moyen de vérifier qu'il avait pris. *Un garde-fou qu'on ne peut pas voir ne rassure que celui qui
   l'a écrit* (la sauvegarde morte 36 jours). La valeur tient en UNE propriété : « état | dernier constat AUTHENTIFIÉ | dernier appel SANS secret valide ».
   ⛔ Seul un appel qui présente le bon secret écrit l'état et son constat. Un appel sans secret valide n'en est que l'OBSERVATION : sa date est gardée
   à part (3ᵉ champ, au plus une écriture par 10 minutes) — c'est la seule trace du cas du 11/08, où le Worker envoie un jeton VIDE quand son secret
   lui manque. Le panneau Admin la montre comme « appels sans secret valide », jamais comme un état. */
function _aiCapObserver_(arme) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var v = String(sp.getProperty('AI_CAP_SEEN') || '').split('|');
    var maintenant = new Date().toISOString();
    if (arme) { sp.setProperty('AI_CAP_SEEN', 'armed|' + maintenant + '|' + (v[2] || '')); return; }
    var dernier = v[2] ? new Date(v[2]).getTime() : 0;
    if (!dernier || (Date.now() - dernier) > 10 * 60 * 1000)
      sp.setProperty('AI_CAP_SEEN', (v[0] || '') + '|' + (v[1] || '') + '|' + maintenant);
  } catch (_e) {}
}

// 💰 PRIX PAR MILLION DE TOKENS — MÊMES CHIFFRES QUE `MODELES` DANS `tests/milo/eval.js`.
// Deux runtimes séparés (Node / Apps Script) ne peuvent pas partager littéralement un
// module (R2 en esprit, pas en syntaxe) : si les tarifs Anthropic changent, mettre à jour
// LES DEUX fichiers — chacun renvoie à l'autre dans son commentaire.
var _AI_PRIX_ = {
  'claude-sonnet-4-6':          {entree:3.00, sortie:15.00},
  'claude-haiku-4-5':           {entree:1.00, sortie: 5.00},
  'claude-haiku-4-5-20251001':  {entree:1.00, sortie: 5.00}
};
// ⚠️ APPROXIMATIF, ET C'EST ÉCRIT (R29 — pas de fausse précision) : la lecture de cache
// coûte ≈ 10 % du tarif d'entrée normal ; l'écriture ≈ 125 % (fenêtre 5 min) — mais le
// bloc COMMUN utilise parfois une fenêtre 1 h, facturée ≈ 200 % (`worker.js`, coefficients
// déjà écrits ailleurs dans le dépôt). Le total sous-estime donc légèrement le coût réel les
// jours où le bloc commun est réécrit. Les TOKENS, eux, sont exacts — c'est l'euro qui est
// une estimation.
var _AI_CACHE_LECTURE_  = 0.10;
var _AI_CACHE_ECRITURE_ = 1.25;
function _aiCoutEuros_(o, prix) {
  if (!prix) return null;
  var euros = ((o.inTok||0)/1e6)*prix.entree
            + ((o.cacheR||0)/1e6)*prix.entree*_AI_CACHE_LECTURE_
            + ((o.cacheW||0)/1e6)*prix.entree*_AI_CACHE_ECRITURE_
            + ((o.outTok||0)/1e6)*prix.sortie;
  return Math.round(euros*100)/100;
}
// Lecture agrégée du jour — appelée par la route `aiUsage` (lecture admin). Séparée de
// l'écriture (`_aiUsageAdd_`) pour que le calcul de coût ne s'exécute JAMAIS sur le chemin
// d'un vrai appel IA (règle d'or #4 — rien ne doit ralentir la réponse que la personne attend).
function _aiUsageLire_() {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty('ai_usage');
    if (!raw) return null;
    var u = JSON.parse(raw);
    var parModele = {}, euroTotal = 0, euroConnu = false;
    Object.keys(u.byModel || {}).forEach(function(m) {
      var o = u.byModel[m];
      var euros = _aiCoutEuros_(o, _AI_PRIX_[m]);
      parModele[m] = {inTok:o.inTok, outTok:o.outTok, cacheW:o.cacheW, cacheR:o.cacheR, calls:o.calls, euros:euros};
      if (euros != null) { euroTotal += euros; euroConnu = true; }
    });
    return { date: u.date, totals: u.totals, byAction: u.byAction, byModel: parModele,
             euroTotal: euroConnu ? Math.round(euroTotal * 100) / 100 : null };
  } catch (e) { return null; }
}

// ── 💰 INSTRUMENTATION DU COÛT RÉEL PAR APPEL API (24/08/2026) ──────────────────────────
// Priorité 3 tranchée par Michel après le contre-audit, EN PARALLÈLE de la validation
// unique (①②, ft-v989) : « instrumentation fine du coût réel par appel API ». Le Worker
// (`_rapporterUsage`, `worker.js`) envoie déjà `data.usage` — un champ que l'API Anthropic
// renvoie à CHAQUE appel et que le fichier jetait jusqu'ici. Ici, on l'ACCUMULE.
//
// ⛔ MÊME FORME QUE `_aiQuotaBlock_` JUSTE AU-DESSUS (R2/R13 — pas une 2ᵉ façon de compter
// un jour) : UNE propriété JSON, remise à zéro chaque jour, taille BORNÉE par construction
// (14 actions × quelques modèles, jamais un historique qui grossit — c'est exactement la
// leçon du réservoir plein à 102 % du 29/07 : ne JAMAIS accumuler sans remise à zéro).
// Fail-open : une erreur ici ne doit jamais faire échouer la route qui l'appelle.
function _aiUsageAdd_(action, model, inTok, outTok, cacheW, cacheR) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var tz = Session.getScriptTimeZone() || 'Europe/Paris';
    var today = Utilities.formatDate(new Date(), tz, 'yyyyMMdd');
    var raw = sp.getProperty('ai_usage');
    var u = raw ? JSON.parse(raw) : null;
    if (!u || u.date !== today) u = { date: today, totals: {inTok:0,outTok:0,cacheW:0,cacheR:0,calls:0}, byAction: {}, byModel: {} };
    var add = function(o){ o.inTok=(o.inTok||0)+(inTok||0); o.outTok=(o.outTok||0)+(outTok||0);
      o.cacheW=(o.cacheW||0)+(cacheW||0); o.cacheR=(o.cacheR||0)+(cacheR||0); o.calls=(o.calls||0)+1; };
    add(u.totals);
    var a = (action || 'inconnu');
    u.byAction[a] = u.byAction[a] || {inTok:0,outTok:0,cacheW:0,cacheR:0,calls:0};
    add(u.byAction[a]);
    var m = (model || 'inconnu');
    u.byModel[m] = u.byModel[m] || {inTok:0,outTok:0,cacheW:0,cacheR:0,calls:0};
    add(u.byModel[m]);
    sp.setProperty('ai_usage', JSON.stringify(u));
  } catch (e) { /* jamais bloquant */ }
}

// Compteur journalier générique (1 propriété JSON, remise à zéro chaque jour).
// Sert à plafonner des endpoints sensibles sans IA (envoi d'emails, essais de codes).
// Fail-open : en cas d'erreur, on ne bloque JAMAIS (dispo > strictness).
function _dailyCounterBlock_(propKey, max) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var tz = Session.getScriptTimeZone() || 'Europe/Paris';
    var today = Utilities.formatDate(new Date(), tz, 'yyyyMMdd');
    var raw = sp.getProperty(propKey);
    var q = raw ? JSON.parse(raw) : null;
    if (!q || q.date !== today) q = { date: today, count: 0 };
    if (q.count >= max) return true;
    q.count++;
    sp.setProperty(propKey, JSON.stringify(q));
    return false;
  } catch (e) { return false; }
}

// ───────────────────────────────────────────────────────────
function doPost(e) {
  // Ko-fi envoie application/x-www-form-urlencoded avec un champ "data" JSON
  if (e.parameter && e.parameter.data) {
    return handleKofiWebhook_(e.parameter.data);
  }

  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch(err) {
    return json_({status:'error', error:'JSON parse error: ' + err.message});
  }

  /* ⌚ L'ACTION ET L'IDENTITÉ PEUVENT VENIR DE L'URL (16/08/2026, ft-v881).
     Michel : *« ce qu'il me reste à faire lol »* — j'avais posé un travail de développeur sur son
     téléphone. Le chemin le plus court passe par une app d'export qui envoie Apple Santé vers une
     URL, mais elle envoie SON corps à elle : impossible d'y glisser `action`, `email` ou le code.
     On les accepte donc en paramètres d'URL. ⚠️ UNIQUEMENT en complément : rien n'écrase ce que le
     corps contient déjà, sinon un appel normal de l'app pourrait être détourné par une URL. */
  if (e.parameter) {
    if (!body.action   && e.parameter.action)   body.action   = e.parameter.action;
    if (!body.email    && e.parameter.email)    body.email    = e.parameter.email;
    if (!body.authCode && e.parameter.authCode) body.authCode = e.parameter.authCode;
  }

  /* 📊 NUT-INVENTAIRE — LECTURE SEULE DE BOUT EN BOUT (correction du 22/10/2026, demandée par Michel).
     Ces deux routes sont servies ICI, AVANT `ensurePremiumEmails_()` : ce garde-fou peut écrire
     PREMIUM_EMAILS (et journaliser la liste des adresses premium). Servies plus bas, elles auraient
     pu provoquer une écriture INDIRECTE. Avant elles, seule la lecture de la requête s'exécute. */
  if (body.action === 'nutInventory')   return handleNutInventory_(body);
  if (body.action === 'nutBackupAudit') return handleNutBackupAudit_(body);

  ensurePremiumEmails_();

  // ── GARDE-FOU COÛT IA ─────────────────────────────────────────────
  // Limite le nombre d'appels IA par jour (par email + global) pour éviter les abus
  // et l'explosion de la facture Anthropic. N'affecte PAS les actions sans IA
  // (loadProfile, saveProfile, logSession, validateCode, test…).
  var AI_ACTIONS_ = ['coach','importProgram','importHistory','importMealPlan','estimateFood','foodLabel','readBarcode','morphoAnalysis','bodyStudy','importBodyScan','importBloodTest','summarizeCoach','generateMealPlan','seanceJson'];
  if (AI_ACTIONS_.indexOf(body.action) >= 0) {
    /* ⭐⭐ F2 — L'IDENTITÉ D'ABORD, LE QUOTA ENSUITE. Une route IA servie ici ne s'exécute que pour un JETON
       valide, et tout ce qui dépend de la personne (le quota, le modèle d'IA par personne, la mémoire écrite
       sur un compte) se décide sur l'adresse DU JETON — jamais sur celle que l'appelant déclare. Elle est
       écrite UNE fois, ici, avant toute répartition : un « jeton A + adresse B » agit sur A, jamais sur B.
       Même règle que l'écriture du profil (`_identitePourEcriture_`) et que le Worker (`authIdentity`).
       ⛔ Rien n'est consommé ni écrit avant ce contrôle : un refus ne laisse aucune trace de quota. */
    var _jid = _jetonIdentite_(body.token);
    if (!_jid.ok) return json_({status:'error', error:'token', raison:_jid.raison, reply:'Reconnecte ton appareil pour utiliser Milo 👍'});
    body.email = _jid.email;
    var _q = _aiQuotaBlock_(body.email);
    if (_q.blocked) {
      var _msg = _q.scope === 'global'
        ? "L'assistant IA est très sollicité aujourd'hui 🙏 Réessaie un peu plus tard ou demain."
        : "Tu as atteint ta limite d'IA pour aujourd'hui 👍 Reviens demain, l'entraînement continue !";
      return json_({status:'error', error:'quota', scope:_q.scope, reply:_msg});
    }
  }

  // ── 📊 COMPTAGE DES APPELS IA VENUS DU WORKER (08/08/2026) ─────────────
  // Les 13 actions IA passent par le Worker Cloudflare depuis la migration 4G du 13/07 :
  // le garde-fou ci-dessus ne voyait donc plus RIEN, et le panneau Admin → IA affichait
  // une photo de mi-juillet. Le Worker appelle maintenant cette route pour que le compteur
  // reparte — même propriété `ai_quota`, même panneau, aucun second compteur (R2).
  //
  // ⚠️ F2 — LE COMPTAGE NE SE FAIT QUE SOUS LE SECRET (comme `aiUsageLog`) : secret absent ou faux → RIEN n'est compté, RIEN n'est bloqué
  // (`blocked:false` : Milo n'est jamais coupé, règle d'or #3), et la requête n'est qu'une OBSERVATION datée (`_aiCapObserver_`).
  // Le jeton d'admin (ft-v787) protège une LECTURE de données personnelles → repli FERMÉ. Ici, pas de coupure possible → repli OUVERT
  // sur la réponse. Poser `FT_COUNT_TOKEN` des deux côtés (Script Property + secret Cloudflare) active le comptage ET le plafond.
  if (body.action === 'aiCount') {
    // 🔐 LE SECRET NE VIT PLUS DANS UNE SCRIPT PROPERTY (11/08/2026).
    // Michel : « tu sais très bien que ça ne marchera pas sur Google, à chaque fois c'est
    // pareil, rien n'est enregistré ». Son expérience est réelle mais elle porte sur UNE
    // propriété — `PREMIUM_EMAILS`, réécrite par un déclencheur fantôme (d'où
    // `PREMIUM_HARDCODED_`). Les autres persistent : TOUS les comptes utilisateurs sont
    // stockés en Script Properties (`u_{email}`), c'est la sauvegarde cloud elle-même.
    // ⚠️ Mais on n'a pas besoin de trancher le débat pour avancer : on suit le motif déjà
    // adopté ici pour le premium — **l'empreinte en dur dans le code**, hors d'atteinte de
    // tout déclencheur. Michel n'a donc plus qu'UN endroit à remplir, et ce n'est pas Google :
    // le secret Cloudflare `FT_COUNT_TOKEN` du Worker.
    // 👉 L'empreinte est publique et c'est sans risque : elle ne permet pas de retrouver le
    //    secret. Pour en changer : régénérer un secret côté Cloudflare et remplacer la ligne.
    // ⚠️ REPLI : secret absent ou faux → `armed:false` → on COMPTE mais on ne BLOQUE PAS.
    //    C'est voulu (règle d'or #3) : une erreur de configuration ne doit jamais couper Milo.
    // 🔁 EMPREINTE REGÉNÉRÉE LE 13/08/2026. Pourquoi : le 11/08 j'ai remplacé la
    // comparaison « les deux côtés pareils » par « une valeur précise et une seule »,
    // SANS donner à Michel la clé correspondante — sa valeur Cloudflare, qui marchait
    // avant, ne pouvait donc plus correspondre. Le plafond est resté DÉSARMÉ deux jours.
    // ⚠️ Une empreinte SHA-256 ne se remonte pas : si la clé Cloudflare est perdue, on ne
    //    la retrouve NULLE PART. La seule issue est d'en régénérer une — procédure écrite
    //    dans `A-FAIRE-SUR-PC.md`, pour ne pas avoir à rouvrir une vieille conversation.
    var _arme = _countTokenArme_(body.token);
    var _q2 = _arme ? _aiQuotaBlock_(body.email) : {blocked:false};
    _aiCapObserver_(_arme);
    return json_({status:'ok', counted:_arme, armed:_arme,
                  blocked: _arme && _q2.blocked, scope:_q2.scope || ''});
  }

  // 💰 Le Worker signale l'USAGE RÉEL d'un appel déjà terminé (tokens, modèle) — voir
  // `_rapporterUsage` dans worker.js. ⚠️ Contrairement à `aiCount`, il n'y a AUCUNE décision
  // de blocage ici : un jeton absent/faux fait simplement qu'on n'enregistre rien (repli
  // ouvert), jamais une erreur qui remonterait jusqu'à la personne qui attend sa réponse.
  if (body.action === 'aiUsageLog') {
    if (_countTokenArme_(body.token)) {
      _aiUsageAdd_(body.act, body.model,
        parseInt(body.inTok, 10) || 0, parseInt(body.outTok, 10) || 0,
        parseInt(body.cacheW, 10) || 0, parseInt(body.cacheR, 10) || 0);
    }
    return json_({status:'ok'});
  }

  if (body.action === 'test')              return json_({status:'online', version:'3.5'});
  if (body.action === 'loadProfile')       return handleLoadProfilePost_(body);
  if (body.action === 'saveProfile')       return handleSaveProfile_(body);
  if (body.action === 'logSession')        return handleLogSession_(body);
  if (body.action === 'coach')             return handleCoach_(body);
  if (body.action === 'validateCode')      return handleValidateCode_(body);
  if (body.action === 'sendConfirmCode')   return handleSendConfirmCode_(body);
  if (body.action === 'verifyConfirmCode') return handleVerifyConfirmCode_(body);
  if (body.action === 'issueTokenByCode')  return handleIssueTokenByCode_(body);
  if (body.action === 'revokeToken')       return handleRevokeToken_(body);
  if (body.action === 'authIdentity')      return handleAuthIdentity_(body);
  if (body.action === 'migStats')          return handleMigStats_(body);
  if (body.action === 'logCustomExercise') return handleLogCustomExercise_(body);
  if (body.action === 'logSearchMiss')     return handleLogSearchMiss_(body);
  if (body.action === 'importProgram')     return handleImportProgram_(body);
  if (body.action === 'importHistory')    return handleImportHistory_(body);
  if (body.action === 'importMealPlan')    return handleImportMealPlan_(body);
  if (body.action === 'estimateFood')      return handleEstimateFood_(body);
  if (body.action === 'foodLabel')         return handleFoodLabel_(body);
  if (body.action === 'readBarcode')       return handleReadBarcode_(body);
  if (body.action === 'morphoAnalysis')    return handleMorphoAnalysis_(body);
  if (body.action === 'bodyStudy')         return handleBodyStudy_(body);
  if (body.action === 'importBodyScan')    return handleImportBodyScan_(body);
  if (body.action === 'importBloodTest')   return handleImportBloodTest_(body);
  if (body.action === 'testerIdea')        return handleTesterIdea_(body);
  if (body.action === 'summarizeCoach')    return handleSummarizeCoach_(body);
  if (body.action === 'generateMealPlan')  return handleGenerateMealPlan_(body);
  if (body.action === 'adminRestore')      return handleAdminRestore_(body);
  if (body.action === 'adminReadAccount')  return handleAdminReadAccount_(body);   // 🔒 P2 (18/11/2026)
  if (body.action === 'listUsers')         return handleListUsers_(body);
  if (body.action === 'setAccessCode')     return handleSetAccessCode_(body);
  if (body.action === 'authStatus')        return handleAuthStatus_(body);
  if (body.action === 'pushHealth')        return handlePushHealth_(body);

  return json_({status:'error', error:'Unknown POST action: ' + body.action});
}

// ───────────────────────────────────────────────────────────
// Webhook Ko-fi — déclenché automatiquement à chaque paiement
// Tarifs (décision Michel 31/07/2026 — « 4,99 €/2 mois c'est trop léger », formule longue plafonnée à 6 mois) :
// 1.99€ → 3 jours (essai)  |  6.99€ → 31 jours (1 mois)  |  34.99€ → 184 jours (6 mois, ~−17 %)
// (un ancien paiement 4.99 déclenche encore le mois : personne ne paie dans le vide)
// ⚠️ Les abonnements DÉJÀ accordés gardent leur date d'expiration acquise (on ne reprend rien).
// Ko-fi > Settings > API > Webhook URL = URL de ce script déployé
function handleKofiWebhook_(dataStr) {
  try {
    const data = JSON.parse(dataStr);

    // Vérification token Ko-fi — FAIL-CLOSED : on refuse si le token n'est pas
    // configuré OU s'il ne correspond pas (empêche d'auto-s'attribuer premium).
    const expectedToken = PropertiesService.getScriptProperties().getProperty('KOFI_TOKEN') || '';
    if (!expectedToken || data.verification_token !== expectedToken) {
      return ContentService.createTextOutput('Unauthorized').setMimeType(ContentService.MimeType.TEXT);
    }

    const email = (data.email || '').toLowerCase().trim();
    if (!email) return ContentService.createTextOutput('No email').setMimeType(ContentService.MimeType.TEXT);

    // Durée selon le montant
    const amount = parseFloat(data.amount || '0');
    let days = 0;
    let tier = '';
    if (amount >= 30.0)     { days = 184; tier = 'semiannual'; } // 34.99€ → 6 mois
    else if (amount >= 4.0) { days = 31;  tier = 'monthly';    } // 6.99€ → 1 mois (≥ 4 : un ancien lien 4.99 donne aussi le mois)
    else if (amount >= 0.9) { days = 3;   tier = 'trial';      } // 1.99€ → 3 jours (seuil large : tout petit montant donne l'essai)

    let expiryStr = '';
    if (days > 0) {
      // Si déjà premium et pas expiré → prolonger depuis l'expiry actuel
      const existing = loadPremiumData_(email);
      let base = new Date();
      if (existing && existing.expiry && existing.expiry >= todayStr_()) {
        base = new Date(existing.expiry);
      }
      base.setDate(base.getDate() + days);
      expiryStr = base.toISOString().split('T')[0];
      savePremiumData_(email, { expiry: expiryStr, tier: tier, updatedAt: new Date().toISOString() });
    }

    // Logger dans Google Sheets onglet Premium
    try {
      const ss = _getSheet_();
      let sheet = ss.getSheetByName('Premium');
      if (!sheet) {
        sheet = ss.insertSheet('Premium');
        sheet.appendRow(['date','email','nom','montant','devise','tier','expiration','transaction_id']);
      }
      sheet.appendRow(_safeRow_([
        new Date().toISOString(),
        email,
        data.from_name || '',
        data.amount || '',
        data.currency || '',
        tier,
        expiryStr,
        data.kofi_transaction_id || ''
      ]));
    } catch(e) {}

    return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
  } catch(err) {
    return ContentService.createTextOutput('Error: ' + err.message).setMimeType(ContentService.MimeType.TEXT);
  }
}

// ── Helpers garde-fou : le vide ne gagne jamais sur du rempli ──────────
// Chaîne : '' ou null n'écrase pas une valeur existante non-vide
function _ps_(b, e){ if(b===undefined)return e; return (b&&b!=='')?b:(e||b||''); }
// Nombre : 0 ou null n'écrase pas une valeur existante non-nulle
function _pn_(b, e){ if(b===undefined)return e; return (b&&b!==0)?b:(e||b||0); }
// Tableau : [] n'écrase pas un tableau existant non-vide
function _pa_(b, e){ if(b===undefined)return e; const bi=b||[],ei=e||[]; return(bi.length>0||ei.length===0)?bi:ei; }
// Objet  : {} n'écrase pas un objet existant non-vide
function _po_(b, e){ if(b===undefined)return e; const bk=Object.keys(b||{}).length,ek=Object.keys(e||{}).length; return(bk>0||ek===0)?b:e; }

/* 🛡️ NUT-SECURISATION-P1 — LE JOURNAL ALIMENTAIRE ET LES FAVORIS NE PERDENT PLUS RIEN EN SILENCE
   (23/10/2026, GO limité de Michel : branche isolée, NON DÉPLOYÉ).
   AVANT : `_pa_` — tout envoi non vide REMPLAÇAIT la liste du serveur en entier (NUT-INVENTAIRE-02,
   rejoué sur la vraie route : 40 → 30 sans trace, 500 → 1 pour un appareil remis à zéro). Les séances
   ont un garde-fou depuis le 02/08 ; le journal et les favoris n'en avaient aucun.
   ⭐ APRÈS : l'envoi s'applique comme avant (ajouts, corrections, suppressions : l'app reste maître de son
   journal), MAIS toute ligne du serveur absente de l'envoi, et l'ancienne version de toute ligne corrigée,
   est d'abord COPIÉE dans une zone de récupération (`existing.recupNut`, à la RACINE du compte : ni
   `loadProfile` ni les routes A1 ne la lisent) — dans la MÊME écriture que le journal (`saveUserData_`) :
   il n'existe aucun ordre où une ligne quitte le journal sans être déjà dans la zone.
   ⛔ RIEN N'EST RÉINTRODUIT D'OFFICE dans le journal actif : une absence est AMBIGUË (suppression voulue
   ou écrasement par un appareil en retard). Elle est conservée et signalée, jamais tranchée ici.
   ⚖️ Le rétrécissement brutal (≥ 30 lignes et moins de 60 % gardées, le seuil des séances) est SIGNALÉ,
   pas refusé : option B, validée par Michel le 23/10 (D-108). Seul refus : la zone du JOURNAL déborde ET Drive ne
   garde pas le surplus (D-109, plus bas) — retardé, jamais perdu ; pour les FAVORIS, la zone attend Drive au-delà de
   sa borne, jusqu'à un plafond (D-110, proposé : leur restauration remplace, elle ne fusionne pas).
   🔑 Appariement : d'abord par identifiant (consommé une fois : un identifiant en double par erreur ne
   couvre qu'une ligne), puis par CONTENU en multi-ensemble (les anciennes lignes ont un identifiant
   instable, NUT-INVENTAIRE-02). Mêmes clés que l'audit A1 (`_nutIdLigne_`, `_nutEmpreinte_`). */
/* Bornes MESURÉES (vraie compression, banc B-NSP1), en caractères : 200 000 ≈ 520 repas ≈ 30 000 octets stockés — de quoi
   garder un écrasement COMPLET du plus gros journal réel (≤ 491 lignes au 22/10) ; 60 000 ≈ les 200 favoris que l'app
   envoie au plus. Le plafond de TOUT le stockage est de 512 000 octets (panne du 29/07) : la zone ne doit jamais le menacer. */
var NUT_RECUP_BORNES_ = { foodLog: 200000, savedFoods: 60000 };
/* ⛔⛔ D-110 (FIX-A′, PROPOSÉ — vérification 5 avant publication, 23/10) : un envoi de FAVORIS refusé (D-109) n'existe plus
   que sur l'appareil, et « Restaurer mon compte » REMPLACE les favoris de l'appareil par ceux du serveur (le journal, lui,
   est FUSIONNÉ à la restauration) — mesuré bout en bout : 4 favoris neufs et 2 modifiés introuvables partout. Donc, pour les
   FAVORIS seulement, une panne de Drive ne refuse plus l'envoi : la zone garde TOUT, au-delà de sa borne, jusqu'au prochain
   déménagement réussi — rien n'est jeté, rien n'est refusé. ⚖️ Mais pas au-delà de ce PLAFOND (2 × la borne : quelques
   milliers d'octets stockés de plus au pire, mesuré par le banc), qui protège le stockage partagé de 512 000 octets : au-delà,
   le refus de D-109 reprend. Le journal garde D-109 tel quel (une zone de journal peut grossir bien plus d'un coup). */
var NUT_RECUP_PLAFOND_FAVORIS_ = 120000;
var NUT_RECUP_MAX_EVTS_ = 50;
function _nutEcartees_(actuel, recu) {
  var empR = recu.map(_nutEmpreinte_), empA = actuel.map(_nutEmpreinte_), parId = Object.create(null);
  var pris = [], vu = [], restants = [], libres = Object.create(null), retirees = [], modifiees = [];
  recu.forEach(function(e, i) { var id = _nutIdLigne_(e); if (id) (parId[id] = parId[id] || []).push(i); });
  // ① Même identifiant ET même contenu : la ligne n'a pas bougé. Cherché d'abord pour TOUTES les lignes, avant
  //    toute modification : un identifiant en double par erreur retrouve ainsi sa copie identique, dans n'importe quel ordre.
  actuel.forEach(function(s, a) {
    var id = _nutIdLigne_(s), l = id ? parId[id] : null; if (!l) return;
    for (var j = 0; j < l.length; j++) { if (empR[l[j]] === empA[a]) { pris[l.splice(j, 1)[0]] = true; vu[a] = true; return; } }
  });
  // ② Même identifiant, contenu différent : la ligne a été CORRIGÉE — l'ancienne version est gardée. Un identifiant
  //    ne couvre qu'une ligne : la suivante qui le porte n'a plus de partenaire et passe à ③.
  actuel.forEach(function(s, a) {
    if (vu[a]) return;
    var id = _nutIdLigne_(s), l = id ? parId[id] : null;
    if (l && l.length) { pris[l.shift()] = true; modifiees.push(s); return; }
    restants.push(a);
  });
  // ③ Sans identifiant commun : par le CONTENU, en multi-ensemble (identifiants historiques instables, NUT-INVENTAIRE-02).
  recu.forEach(function(e, i) { if (!pris[i]) libres[empR[i]] = (libres[empR[i]] || 0) + 1; });
  restants.forEach(function(a) { var k = empA[a]; if (libres[k] > 0) libres[k]--; else retirees.push(actuel[a]); });
  return { retirees: retirees, modifiees: modifiees };
}
/* Le DÉBORDEMENT de la zone part dans un fichier RELU avant d'être retiré de la zone, rangé dans le SOUS-DOSSIER
   « recup-nut » du dossier des sauvegardes — jamais à côté des sauvegardes : la sonde `checkBackup` prend le fichier le
   plus RÉCENT du dossier pour la dernière sauvegarde (un débordement de la journée masquerait une nuit sans sauvegarde),
   et l'audit A1 (`nutBackupAudit`) lit les fichiers « backup-… » du dossier. Aucun des lecteurs existants ne descend
   dans un sous-dossier. Le nom ne porte aucune donnée personnelle ; le contenu porte le compte, comme les sauvegardes. */
function _nutDossierRecup_() {
  var parent = _getDriveBackupFolder_(), it = parent.getFoldersByName('recup-nut');
  return it.hasNext() ? it.next() : parent.createFolder('recup-nut');
}
function _nutDeplacerVersDrive_(email, nom, sortantes) {
  var contenu = JSON.stringify({ type: 'recupNut', v: 1, compte: email, liste: nom, deplaceLe: new Date().toISOString(), entrees: sortantes });
  var nomFichier = 'recup-nut-' + Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd-HHmmss') + '-'
                 + String(Utilities.getUuid()).slice(0, 8) + '.json';
  var relu = _nutDossierRecup_().createFile(nomFichier, contenu, 'application/json').getBlob().getDataAsString();
  if (relu !== contenu) throw new Error('relecture différente de l\'écrit');
  return nomFichier;
}
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   ⭐⭐ NUT-SYNC-01 FINAL (01/11/2026, ordre de Michel) — DEUX DÉFAUTS BLOQUANTS CORRIGÉS DANS LE CODE RÉEL
   ① Le registre des suppressions (plafond 3 000) jetait les suppressions en trop SANS LE DIRE : la réponse restait « ok », l'appareil croyait sa suppression propagée.
      → désormais une erreur métier NOMMÉE (`NutSyncError`, code `NUT_TOMBSTONE_LIMIT`), une réponse structurée `{ok:false, code, message, retryable:false}`, et RIEN de Nutrition n'est écrit.
   ② Deux appareils pouvaient modifier le même repas (même identité) et le dernier écrasait l'autre sans que personne le sache.
      → chaque repas porte une RÉVISION (`rev`) posée par le SERVEUR ; une modification fondée sur une révision périmée est un CONFLIT explicite : la version du serveur reste, celle de
        l'appareil est gardée en zone de récupération ET renvoyée à l'appareil, qui garde les deux versions dans son journal. Jamais l'horloge d'un téléphone ne départage rien.
   ⚙️ ATOMICITÉ : tout `saveProfile` s'exécute sous `LockService.getScriptLock()` (lecture → décision → écriture du compte → libération aussitôt après ; `finally` la garantit si une erreur éclate avant). Verrou indisponible → réponse
      RÉESSAYABLE, rien n'est écrit. Limite connue, écrite : seul `saveProfile` prend le verrou ; les autres écrivains du compte (santé, code d'accès, mémoire du coach) relisent puis réécrivent
      l'enregistrement entier SANS verrou — fenêtre de quelques millisecondes, jamais ouverte par ce lot, non fermée par lui. LockService ne protège que les exécutions qui l'utilisent.
   ⚙️ IDEMPOTENCE : chaque envoi porte un `requestId` ; les 6 derniers résultats vivent DANS le même enregistrement (`profile.nutOps`), donc écrits ou perdus AVEC les données — une
      retransmission après coupure rend le même accusé sans rien réappliquer.
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
function NutSyncError(code, message, details) {
  this.name = 'NutSyncError';
  this.code = code;
  this.message = message;
  this.details = details || {};
}
NutSyncError.prototype = Object.create(Error.prototype);
NutSyncError.prototype.constructor = NutSyncError;

/* La décision pour UNE modification d'une ligne existante. Pure : aucun accès au stockage. `server` = l'état du serveur pour cette identité (`null` = inconnue), `incoming.baseRevision` = la
   révision du serveur sur laquelle l'appareil a fondé sa modification. */
function nutDecisionModification(server, incoming) {
  incoming = incoming || {};
  if (!server) {
    return { action: 'create' };
  }
  if (server.deleted === true) {
    return { action: 'reject', code: 'NUT_ENTRY_DELETED' };
  }
  if (!Number.isSafeInteger(incoming.baseRevision) || incoming.baseRevision < 0) {
    return { action: 'reject', code: 'NUT_INVALID_REVISION' };
  }
  if (incoming.baseRevision !== server.revision) {
    return { action: 'conflict', code: 'NUT_REVISION_CONFLICT' };
  }
  return { action: 'update', nextRevision: server.revision + 1 };
}
var NUT_VERROU_MS_ = 20000;
var NUT_OPS_MAX_ = 6, NUT_OPS_ACKS_MAX_ = 12, NUT_OPS_CONFLITS_MAX_ = 6;
/* Le verrou du script, ou `null` s'il est indisponible. Hors Apps Script (certains bancs de test : service absent, ou objet vide sans `getScriptLock`) on rend un verrou factice : en production
   le service existe toujours et complet. ⛔ Un service PRÉSENT et complet qui refuse le verrou (délai dépassé, exception) n'est JAMAIS traité comme absent : c'est `null` — réponse réessayable.
   📋 FINALISATION NUT-SYNC-02 (02/11/2026) : une EXCEPTION du service (autorisation manquante, service indisponible) était avalée en silence — le client recevait `NUT_LOCK_BUSY` et rien, nulle part, ne disait que ce n'était pas une vraie contention. Elle laisse maintenant UNE ligne de journal
   (`_nutVerrouException_`), sans donnée ni adresse ; la valeur rendue, donc la réponse, est INCHANGÉE. Un simple délai dépassé (`tryLock` rend faux) n'est pas une exception : il ne journalise rien, comme avant. */
function _nutPrendreVerrou_() {
  if (typeof LockService === 'undefined' || !LockService || typeof LockService.getScriptLock !== 'function') return { releaseLock: function() {} };
  try {
    var v = LockService.getScriptLock();
    return v.tryLock(NUT_VERROU_MS_) ? v : null;
  } catch (e) { _nutVerrouException_('prise du verrou', e); return null; }
}
/* Une ligne de journal pour une exception du service de verrou : le MESSAGE est nettoyé des adresses et borné à 160 caractères (comme les autres lignes du serveur) — jamais une donnée de compte, jamais une adresse.
   Le journal ne doit JAMAIS changer le comportement du verrou : il avale sa propre erreur. */
function _nutVerrouException_(contexte, e) {
  try {
    Logger.log('[FT VERROU] ' + contexte + ' : exception du service — ' + String(e && e.message || e).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 160));
  } catch (journalErr) { /* sans effet sur le verrou */ }
}
/* ⚙️⚙️ NUT-SYNC-02 PHASE A (02/11/2026, GO du Principal) — UN SEUL VERROU POUR TOUS LES ÉCRIVAINS DU COMPTE, ET SA DURÉE EST MESURÉE.
   Avant : seul `saveProfile` prenait le verrou ; cinq autres gestionnaires (santé de la montre ×2, confirmation d'e-mail, code perso, mémoire du coach, restauration admin) relisaient puis RÉÉCRIVAIENT l'enregistrement entier sans lui :
   l'un d'eux, lisant avant un `saveProfile` et écrivant après, effaçait un envoi DÉJÀ accusé (fenêtre de quelques millisecondes — lue dans le code, aucun appel réseau entre sa lecture et son écriture — mais non nulle). Désormais ils passent
   tous par `_nutVerrouPrendre_` / `_nutVerrouRendre_` : verrou → RELIRE → modifier → écrire → rendre. `_nutVerrouRendre_` rend la durée de détention (ms) et la journalise au-delà de `NUT_VERROU_ALERTE_MS_` (des nombres, jamais une donnée).
   ⛔ Aucune opération Drive nouvelle sous ce verrou. `_nutHorloge_` est le point d'appui des bancs (une horloge lente simulée). */
var NUT_VERROU_ALERTE_MS_ = 2000;
var _nutHorloge_ = function() { return Date.now(); };
function _nutVerrouPrendre_() {
  var v = _nutPrendreVerrou_();
  return v ? { v: v, t0: _nutHorloge_(), rendu: false, ms: 0 } : null;
}
function _nutVerrouRendre_(h, origine) {
  if (!h) return 0;
  if (h.rendu) return h.ms;                              // une seule libération, quel que soit le chemin (anticipée ou `finally`)
  h.rendu = true;
  h.ms = Math.max(0, _nutHorloge_() - h.t0);
  try { h.v.releaseLock(); } catch (relErr) { _nutVerrouException_(origine + ' : libération du verrou', relErr); }
  if (h.ms >= NUT_VERROU_ALERTE_MS_) Logger.log('[FT VERROU] ' + origine + ' : verrou tenu ' + h.ms + ' ms (seuil ' + NUT_VERROU_ALERTE_MS_ + ' ms)');
  return h.ms;
}
/* 🚪🚪 NUT-SYNC-02 PHASE A — LA PORTE DE VERSION DU VOLET NUTRITION, **PAR COMPTE** (refaite le 02/11/2026, GO du Principal après son contrôle statique).
   Le volet Nutrition (`foodLog`, `savedFoods`, `foodSupprimes` et, depuis D-141, les masquages `hiddenFoods`) ne se synchronise sûrement qu'avec un appareil qui sait LIRE un accusé : `foodLogV >= NUT_PROTOCOLE_MIN_` ET un `requestId` valide (« v3 »). Un envoi sans cela vient d'un ancien client
   (ft-v1263 et avant : `no-cors`, réponse jamais lue, aucune identité de suppression, journal du compte REMPLACÉ par l'instantané de l'appareil).
   ⛔ LA 1ʳᵉ VERSION LES REFUSAIT TOUS, PARTOUT, derrière une constante globale `NUT_COMPAT_STRICT_` — et présentait son contraire (`= false`) comme « le levier de retour arrière ». Deux fautes, retirées : ① refuser un compte qui n'a AUCUN appareil à jour coupait la
   sauvegarde serveur d'un téléphone sans qu'il puisse le savoir (il ne lit aucune réponse) ; ② `= false` n'était PAS sûr : il rouvrait la résurrection (une ancienne ligne SANS identité ne retrouve pas son entrée du registre — mesuré) et l'écrasement. Cette constante n'existe plus.
   LA RÈGLE, lue sous le verrou, selon l'ÉTAT DURABLE DU COMPTE (`_nutProtoDe_`) :
     · compte SANS état v3 : un envoi ancien est TOLÉRÉ — il n'y a ni registre, ni révision, ni mémoire d'opérations à violer, et le chemin est celui de la production d'avant (remplacement avec copie de sécurité, P1). Chaque envoi toléré est journalisé (des nombres) ;
     · compte AVEC état v3 : le VOLET NUTRITION d'un envoi ancien (journal, favoris, suppressions, masquages) est REFUSÉ en entier et explicitement (`NUT_CLIENT_INCOMPATIBLE`, non réessayable) AVANT toute lecture ou écriture Nutrition ; TOUT LE RESTE de l'envoi — séances, records, pesées, réglages — est ENREGISTRÉ (règle d'or n°3). Rien n'est copié côté
       serveur : ce que l'appareil a saisi reste sur son téléphone et partira à sa mise à jour ;
     · un envoi qui se dit v3 (`foodLogV >= 3`) SANS `requestId` valide est refusé PARTOUT : il ne peut pas lire d'accusé.
   ⚠️ UN ANCIEN CLIENT NE LIT PAS CE REFUS (`no-cors`) : il n'affiche rien — et le seul message serveur qu'il lit au démarrage, le refus d'authentification, suspendrait TOUTE sa sauvegarde : on ne s'en sert surtout pas. Son seul signal est la mise à jour automatique de l'application.
   ⛔ Ne jamais écrire qu'il « voit » ce refus.
   L'ÉTAT v3 D'UN COMPTE EST PROUVÉ, JAMAIS DÉCLARÉ : le marqueur `nutProto`, posé dans le MÊME enregistrement que les données par une synchro v3 APPLIQUÉE (donc durable AVANT que l'accusé ne parte) — y compris quand cette synchro ne change rien : un compte v3 qui n'a fait ni suppression ni
   modification n'a ni registre ni opération, la mémoire des opérations seule ne le verrait pas (mesuré) — ou, à défaut, un registre non vide, une mémoire d'opérations non vide, une ligne déjà révisée. `nutRev` n'en est PAS une preuve : une écriture ancienne le fait monter. */
var NUT_PROTOCOLE_MIN_ = 3;
function _nutCompatibilite_(body, requestId) {
  var v = Number(body && body.foodLogV);
  var version = isFinite(v) ? v : 0;
  var volet = !!body && (body.foodLog !== undefined || body.savedFoods !== undefined || body.foodSupprimes !== undefined || body.hiddenFoods !== undefined);   // D-141 : les masquages (`hiddenFoods`) sont du volet Nutrition — même porte, même suspension
  if (!volet) return { ok: true, version: version, volet: false };                 // rien de Nutrition dans cet envoi : rien à refuser
  return { ok: !!requestId && version >= NUT_PROTOCOLE_MIN_, version: version, volet: true };
}
/* Le protocole que le compte a DÉJÀ été confirmé parler : le marqueur durable, ou à défaut une preuve dans ses données. 0 = aucun état v3. Lu sous le verrou, jamais déduit d'une déclaration du client. */
function _nutProtoDe_(c) {
  var m = Number(c && c.nutProto);
  if (isFinite(m) && m >= NUT_PROTOCOLE_MIN_) return Math.floor(m);
  var p = (c && c.profile) || {};
  if ((Array.isArray(p.foodSupprimes) && p.foodSupprimes.length) || (Array.isArray(p.nutOps) && p.nutOps.length)) return NUT_PROTOCOLE_MIN_;
  var l = Array.isArray(p.foodLog) ? p.foodLog : [];
  for (var i = 0; i < l.length; i++) { if (_nutRevisionDe_(l[i]) > 0) return NUT_PROTOCOLE_MIN_; }
  return 0;
}
/* Un envoi SANS accusé lisible doit-il être refusé POUR CE COMPTE ? Oui s'il se dit v3 sans pouvoir le prouver (client bogué), ou si le compte a déjà un état v3. Les bancs la remplacent par `() => false` pour éprouver l'ancien chemin : JAMAIS la production. */
function _nutAncienRefuse_(existing, compat) {
  if (compat.version >= NUT_PROTOCOLE_MIN_) return true;
  return _nutProtoDe_(existing) >= NUT_PROTOCOLE_MIN_;
}
/* ⏸️⏸️ LA SUSPENSION DU VOLET NUTRITION — LE RETOUR ARRIÈRE SÛR : SUSPENDRE, JAMAIS RÉGRESSER (02/11/2026).
   Propriété de script `NUT_SUSPENDU` (Paramètres du projet → Propriétés du script : instantané, sans redéploiement). Absente, vide, `0`, `false`, `non`, `off` = actif ; toute autre valeur = SUSPENDU. Si la lecture échoue : SUSPENDU (le sens sûr).
   Suspendu, tout envoi qui porte du Nutrition — v3 OU ancien, aucun ne contourne — est refusé AVANT la moindre lecture ou écriture Nutrition : `{status:'nut_refuse', ok:false, code:'NUT_SUSPENDU', retryable:true, profilEnregistre:true}`. Rien n'est écrit, donc rien à ressusciter ni à écraser, et
   AUCUN accusé n'est donné pour un envoi qui n'a pas été appliqué. Le reste du profil (séances, records, pesées, réglages) est enregistré comme toujours. L'appareil garde ses opérations en attente et réessaie (temporisation croissante). La restauration admin reste possible : c'est un acte d'admin conscient. */
var NUT_SUSPENSION_PROP_ = 'NUT_SUSPENDU';
function _nutSuspendu_() {
  try {
    var v = String(PropertiesService.getScriptProperties().getProperty(NUT_SUSPENSION_PROP_) || '').trim().toLowerCase();
    return v !== '' && ['0', 'false', 'non', 'off', 'no'].indexOf(v) < 0;
  } catch (e) { return true; }                                                     // en cas de doute : SUSPENDU
}
function _nutRevisionDe_(l) { return (l && Number.isSafeInteger(l.rev) && l.rev > 0) ? l.rev : 0; }
function _nutCopieLigne_(l) { return JSON.parse(JSON.stringify(l)); }
function _nutRequestId_(x) { return (typeof x === 'string' && /^[0-9A-Za-z-]{8,64}$/.test(x)) ? x : ''; }
/* Applique la décision de révision à chaque ligne reçue d'un appareil. Rend la liste « telle que le serveur la retient » : pour une ligne inchangée, en conflit ou rejetée c'est la ligne du
   SERVEUR elle-même (le rapprochement qui suit ne verra donc aucune modification) ; pour une création ou une mise à jour acceptée, c'est la ligne reçue avec sa révision de serveur.
   `ctx.v3` : l'appareil sait lire les accusés. Un appareil plus ancien (jamais lu un accusé) n'a pas de révision à citer : il ne peut modifier QUE ce qui n'a jamais été révisé (révision 0) —
   jamais une ligne que le serveur a révisée, sauf s'il en cite la révision (ligne restaurée du compte). Ses modifications acceptées ne font pas monter la révision (il ne la verrait pas),
   mais l'ancienne version reste copiée en zone de récupération par le rapprochement habituel. */
function _nutRevisions_(actuel, recu, ctx) {
  var parId = Object.create(null);
  actuel.forEach(function(s) { var id = _nutIdLigne_(s); if (id && !parId[id]) parId[id] = s; });
  var out = ctx.out, v3 = !!ctx.v3, now = ctx.now, liste = [], zone = [], vus = Object.create(null);
  recu.forEach(function(l) {
    var id = _nutIdLigne_(l);
    if (!id || vus[id]) { liste.push(l); return; }       // sans identité, ou identité en double dans l'envoi : laissé au rapprochement par contenu
    vus[id] = true;
    var s = parId[id];
    var revS = s ? _nutRevisionDe_(s) : 0;
    if (s && _nutEmpreinte_(l) === _nutEmpreinte_(s)) {   // même contenu : rien à décider, seulement apprendre sa révision à l'appareil
      liste.push(s);
      if (v3 && _nutRevisionDe_(l) !== revS) out.acks.push({ i: id, r: revS });
      return;
    }
    var base = v3 ? _nutRevisionDe_(l)
                  : (Number.isSafeInteger(l.rev) && l.rev >= 0 ? l.rev : (revS === 0 ? 0 : NaN));
    var d = nutDecisionModification(s ? { revision: revS, deleted: false } : null, { baseRevision: base });
    if (d.action === 'create') {                          // la révision d'une création est celle du SERVEUR, jamais celle que le client prétend
      var n = _nutCopieLigne_(l);
      if (v3) { n.rev = 1; n.modifiedAt = now; out.acks.push({ i: id, r: 1 }); } else { delete n.rev; delete n.modifiedAt; }
      liste.push(n); return;
    }
    if (d.action === 'update') {
      var u = _nutCopieLigne_(l);
      var suivante = (!v3 && revS === 0) ? 0 : d.nextRevision;
      if (suivante > 0) { u.rev = suivante; u.modifiedAt = now; } else { delete u.rev; delete u.modifiedAt; }
      liste.push(u);
      if (v3) out.acks.push({ i: id, r: suivante });
      return;
    }
    liste.push(s);                                        // conflit ou rejet : la version du serveur RESTE, celle de l'appareil est GARDÉE (zone) et renvoyée
    zone.push([l, d.action === 'conflict' ? 'conflit' : 'sans_revision']);
    if (d.action === 'conflict') out.conflits.push({ i: id, r: revS, ligne: s }); else out.rejets.push({ i: id, code: d.code });
  });
  return { liste: liste, zone: zone };
}
/* TOUT LE VOLET NUTRITION d'un envoi, d'un seul tenant : registre, journal, favoris, révision du compte, mémoire des opérations. Lève `NutSyncError` AVANT d'avoir tout écrit ; l'appelant restitue
   alors l'état d'avant (jamais un profil Nutrition à moitié fusionné). Rend ce qu'il faut pour l'accusé. */
function _nutSynchroniser_(body, profile, existing, email, requestId) {
  var v2 = Number(body.foodLogV) >= 2, v3 = Number(body.foodLogV) >= 3;
  var out = { acks: [], conflits: [], rejets: [], complet: false, refus: '' };
  var ops = Array.isArray(profile.nutOps) ? profile.nutOps : [];
  if (requestId) {
    for (var k = 0; k < ops.length; k++) {
      if (ops[k] && ops[k].r === requestId && !ops[k].tr) {                 // retransmission d'un envoi DÉJÀ appliqué : même accusé, rien de réappliqué
        var vivantes = Array.isArray(profile.foodLog) ? profile.foodLog : [];
        var parId = Object.create(null); vivantes.forEach(function(l) { var id = _nutIdLigne_(l); if (id) parId[id] = l; });
        return { deja: true, nut: {
          deja: true, complet: null, lignes: vivantes.length, supprimes: (profile.foodSupprimes || []).length,
          acks: (ops[k].a || []).map(function(p) { return { i: p[0], r: p[1] }; }),
          conflits: (ops[k].k || []).filter(function(p) { return parId[p[0]]; }).map(function(p) { return { i: p[0], r: p[1], ligne: parId[p[0]] }; }),
          rejets: [],
          tomb: _nutTombRejeu_(profile, body, ops[k])        // NUT-SYNC-02 phase A : le même résultat pour les suppressions (acceptées / différées), rien de réappliqué
        } };
      }
    }
  }
  var avantTxt = JSON.stringify([profile.foodSupprimes || [], profile.foodLog || [], profile.savedFoods || []]);
  var tomb = { v: 1, ok: [], diff: [], n: 0 };
  if (body.foodSupprimes !== undefined) {
    var F = _nutSupprimesFusion_(profile.foodSupprimes, body.foodSupprimes, email);   // NUT-SYNC-02 phase A : ne lève plus — une suppression sans place est DIFFÉRÉE, le reste passe
    profile.foodSupprimes = F.liste; tomb.ok = F.ok; tomb.diff = F.diff;
  }
  tomb.n = (profile.foodSupprimes || []).length;
  var ctx = { v3: v3, out: out, now: Date.now() };
  if (body.foodLog    !== undefined) profile.foodLog    = _nutProtegerListe_(existing, profile, 'foodLog',    body.foodLog,    email, v2, ctx);
  if (body.savedFoods !== undefined) profile.savedFoods = _nutProtegerListe_(existing, profile, 'savedFoods', body.savedFoods, email, false, ctx);
  /* ⚖️ D-109 / D-110 RESTENT (décisions de Michel, 23/10) : si Drive ne garde pas le surplus de la zone du JOURNAL, ce journal-là est refusé (liste du serveur inchangée) pendant que les FAVORIS passent.
     Ce n'est plus SILENCIEUX : la réponse dit `ok:false` / `NUT_ZONE_DRIVE` / réessayable, et ne contient AUCUN accusé pour ce qui n'a pas été écrit (l'appareil renvoie tout à la suivante). */
  if (out.refus) { out.acks = []; out.conflits = []; out.rejets = []; }
  var change = JSON.stringify([profile.foodSupprimes || [], profile.foodLog || [], profile.savedFoods || []]) !== avantTxt;
  if (change) profile.nutRev = (Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0) + 1;
  if (requestId && (change || out.acks.length || out.conflits.length || out.rejets.length)) {
    var op = { r: requestId, v: profile.nutRev || 0,
               a: out.acks.slice(0, NUT_OPS_ACKS_MAX_).map(function(a) { return [a.i, a.r]; }),
               k: out.conflits.slice(0, NUT_OPS_CONFLITS_MAX_).map(function(c) { return [c.i, c.r]; }),
               tr: (out.acks.length > NUT_OPS_ACKS_MAX_ || out.conflits.length > NUT_OPS_CONFLITS_MAX_) ? 1 : 0 };
    if (tomb.diff.length) {                              // NUT-SYNC-02 phase A : les suppressions DIFFÉRÉES de cet envoi, pour que son rejeu rende le même accusé (bornées ; au-delà `td` : rien n'est annoncé accepté)
      op.d = tomb.diff.slice(0, NUT_OPS_ACKS_MAX_).map(function(d) { return [d.i, d.code]; });
      if (tomb.diff.length > NUT_OPS_ACKS_MAX_) op.td = 1;
    }
    ops.push(op);
    profile.nutOps = ops.slice(-NUT_OPS_MAX_);
  }
  return { deja: false, refus: out.refus, nut: {
    deja: false, complet: out.complet === true, lignes: (profile.foodLog || []).length, supprimes: (profile.foodSupprimes || []).length,
    acks: out.acks, conflits: out.conflits, rejets: out.rejets, tomb: tomb
  } };
}
/* ⭐⭐ NUT-SYNC-01 — LE REGISTRE DES SUPPRESSIONS VOLONTAIRES DU JOURNAL ([{i: identité de la ligne, t: instant}], `profile.foodSupprimes`).
   Union, JAMAIS un retrait : une entrée reçue s'ajoute, une entrée connue ne disparaît jamais (aucune expiration — une purge ferait revenir la ligne depuis un appareil resté absent).
   Une identité invalide (ni chaîne de 8 à 64 caractères [0-9A-Za-z-]) est ignorée. Le PLAFOND protège le stockage partagé de 512 000 octets : il RESTE (NUT-SYNC-02 phase A ne le relève pas, ne le contourne pas — la phase B le remplacera par un étage
   froid hors du compte). Au-delà, les entrées DÉJÀ connues sont toutes gardées, et chaque suppression NOUVELLE est DIFFÉRÉE, ENTRÉE PAR ENTRÉE : `{i, code:'NUT_TOMBSTONE_LIMIT'}` dans `diff`, jamais dans `ok`, journalisé. Le reste de l'envoi
   Nutrition (repas, révisions, conflits, favoris) est APPLIQUÉ : une suppression en attente de place ne bloque plus rien. L'appareil garde sa suppression (jamais effacée) et la renvoie ; le repas reste vivant au serveur tant qu'elle n'est pas inscrite.
   Avant NUT-SYNC-01 FINAL ce dépassement était silencieux (réponse « ok », suppression jetée) ; en FINAL il refusait TOUT le volet Nutrition, repas compris — un blocage durable que la décision produit du 02/11 interdit.
   Rend `{liste, ok, diff, invalides}` : `ok` = les identités reçues désormais inscrites (déjà connues ou ajoutées) — la SEULE base sur laquelle un appareil peut les confirmer. */
var NUT_SUPPR_MAX_ = 3000;
function _nutSupprimesFusion_(actuel, recu, email) {
  var out = [], idx = Object.create(null), ok = [], diff = [], diffVu = Object.create(null), invalides = 0;
  function identite(e) {
    var i = (e && typeof e === 'object') ? e.i : e;
    return (typeof i === 'string' && i.length >= 8 && i.length <= 64 && /^[0-9A-Za-z-]+$/.test(i)) ? i : '';
  }
  function ajouter(e, nouvelle) {                        // rend 'invalide' · 'deja' · 'ajoutee' · 'refusee' (plafond)
    var i = identite(e);
    if (!i) return 'invalide';
    var t = (e && typeof e === 'object' && isFinite(+e.t) && +e.t > 0) ? Math.floor(+e.t) : 0;
    if (idx[i] !== undefined) { var o = out[idx[i]]; if (t && (!o.t || t < o.t)) o.t = t; return 'deja'; }
    if (nouvelle && out.length >= NUT_SUPPR_MAX_) return 'refusee';
    idx[i] = out.length; out.push({ i: i, t: t });
    return 'ajoutee';
  }
  (Array.isArray(actuel) ? actuel : []).forEach(function(e) { ajouter(e, false); });
  (Array.isArray(recu) ? recu : []).forEach(function(e) {
    var r = ajouter(e, true), i = identite(e);
    if (r === 'invalide') invalides++;
    else if (r === 'refusee') { if (!diffVu[i]) { diffVu[i] = 1; diff.push({ i: i, code: 'NUT_TOMBSTONE_LIMIT' }); } }
    else ok.push(i);
  });
  if (diff.length > 0) Logger.log('[FT GARDE-FOU foodSupprimes] DIFFÉRÉ : ' + diff.length + ' suppression(s) NOUVELLE(S) au-delà du plafond de ' + NUT_SUPPR_MAX_ + ' — gardées sur l\'appareil, le reste de l\'envoi Nutrition est appliqué');
  return { liste: out, ok: ok, diff: diff, invalides: invalides };
}
/* Le résultat d'un envoi REJOUÉ (même `requestId`) : les mêmes suppressions acceptées / différées qu'à l'origine, sans rien réappliquer. Les différées viennent de la mémoire des opérations (`d`) ; les acceptées sont les identités de
   l'envoi aujourd'hui au registre (il ne perd jamais une entrée) moins les différées. Mémoire tronquée (`td`) : rien n'est annoncé accepté — l'appareil garde tout en attente et renverra. */
function _nutTombRejeu_(profile, body, op) {
  var liste = Array.isArray(profile.foodSupprimes) ? profile.foodSupprimes : [];
  if (op && op.td) return { v: 1, ok: [], diff: [], n: liste.length, incomplet: true };
  var connue = Object.create(null); liste.forEach(function(e) { if (e && e.i) connue[e.i] = 1; });
  var dif = (op && Array.isArray(op.d) ? op.d : []).map(function(p) { return { i: p[0], code: p[1] }; });
  var difSet = Object.create(null); dif.forEach(function(d) { difSet[d.i] = 1; });
  var ok = [], vu = Object.create(null);
  (Array.isArray(body.foodSupprimes) ? body.foodSupprimes : []).forEach(function(e) {
    var i = (e && typeof e === 'object') ? e.i : e;
    if (typeof i === 'string' && connue[i] && !difSet[i] && !vu[i]) { vu[i] = 1; ok.push(i); }
  });
  return { v: 1, ok: ok, diff: dif, n: liste.length };
}
function _nutProtegerListe_(existing, profile, nom, recu, email, v2, ctx) {
  var actuel = Array.isArray(profile[nom]) ? profile[nom] : [];
  if (!Array.isArray(recu)) {                              // un envoi illisible ne remplace rien (avant : stocké tel quel)
    Logger.log('[FT GARDE-FOU ' + nom + '] envoi non lisible : ignoré, liste conservée');
    return profile[nom];
  }
  /* ⭐⭐ NUT-SYNC-01 — UNE SUPPRESSION DÉCLARÉE L'EMPORTE, PARTOUT ET TOUJOURS ; UNE ABSENCE N'EST PLUS UNE SUPPRESSION (clients `foodLogV:2`).
     · pour TOUS les clients : une ligne dont l'identité est au registre n'est plus acceptée dans l'envoi (un appareil resté hors ligne, avec l'ancienne copie, ne la fait pas revenir)
       et quitte le journal du compte (copiée en zone de récupération, motif « supprimee ») ;
     · pour les clients V2 SEULEMENT : toute ligne du compte ABSENTE de l'envoi RESTE dans le journal actif (union) — un historique local raccourci par une panne, un appareil neuf
       ou en retard ne retire plus rien. Les anciens clients gardent le comportement d'avant (remplacement, avec copie de sécurité) : ils ne savent pas déclarer une suppression.
     · en cas de modification et de suppression concurrentes de la même ligne, LA SUPPRESSION GAGNE (déterministe, quel que soit l'ordre d'arrivée). */
  var supprimees = [], extras = [];
  if (nom === 'foodLog') {
    var tomb = Object.create(null);
    (Array.isArray(profile.foodSupprimes) ? profile.foodSupprimes : []).forEach(function(e) { if (e && e.i) tomb[e.i] = true; });
    var estSupp = function(l) { var id = _nutIdLigne_(l); return !!(id && tomb[id]); };
    /* ⭐ UNE MODIFICATION D'UN REPAS SUPPRIMÉ NE LE FAIT JAMAIS REVENIR : la décision est celle de `nutDecisionModification` (NUT_ENTRY_DELETED). La version reçue est refusée, renvoyée
       à l'appareil comme « rejetée » (il retire la ligne de son journal) et GARDÉE en zone de récupération si elle diffère de ce que le serveur avait. */
    var stockeesSupp = Object.create(null);
    actuel.forEach(function(l) { if (estSupp(l)) stockeesSupp[_nutIdLigne_(l)] = _nutEmpreinte_(l); });
    recu.filter(estSupp).forEach(function(l) {
      var id = _nutIdLigne_(l), dd = nutDecisionModification({ revision: 0, deleted: true }, {});
      if (ctx) ctx.out.rejets.push({ i: id, code: dd.code });
      if (stockeesSupp[id] === undefined || stockeesSupp[id] !== _nutEmpreinte_(l)) extras.push([l, 'modif_supprimee']);
    });
    recu = recu.filter(function(l) { return !estSupp(l); });
    supprimees = actuel.filter(estSupp);
    actuel = actuel.filter(function(l) { return !estSupp(l); });
    if (ctx) {                                         // révisions par repas (NUT-SYNC-01 FINAL)
      var R = _nutRevisions_(actuel, recu, ctx);
      recu = R.liste; extras = extras.concat(R.zone);
    }
  }
  var vide = recu.length === 0 && actuel.length > 0;     // règle existante de _pa_ : le vide ne gagne jamais
  if (vide) {
    if (nom !== 'foodLog') return profile[nom];
    recu = actuel.slice();                               // le journal reste tel quel (sans ses lignes supprimées) — mais les copies de sécurité ci-dessous sont quand même faites
  }
  var ec = _nutEcartees_(actuel, recu);
  var v2j = v2 && nom === 'foodLog';
  /* Une ligne ABSENTE de l'envoi : client à jour (V2+) → elle RESTE (une absence n'est pas une suppression). Ancien client → retirée ET copiée en zone, SAUF si le serveur l'a déjà révisée :
     un ancien client ne sait ni la révision ni les suppressions, il ne peut pas retirer ce qu'un appareil à jour a touché. */
  var protegees = (!v2j && nom === 'foodLog') ? ec.retirees.filter(function(l) { return _nutRevisionDe_(l) > 0; }) : [];
  var retireesReelles = protegees.length ? ec.retirees.filter(function(l) { return _nutRevisionDe_(l) === 0; }) : ec.retirees;
  var gardees = v2j ? ec.retirees : protegees;          // ces lignes RESTENT au journal actif
  var aCopier = v2j ? [] : retireesReelles;             // anciens clients : retirées, donc copiées en zone de récupération
  var resultat = gardees.length ? recu.concat(gardees) : recu;
  if (ctx && nom === 'foodLog') ctx.out.complet = !vide && v2j && gardees.length === 0;   // l'envoi couvrait TOUT le journal du compte : un instantané complet
  if (!aCopier.length && !ec.modifiees.length && !supprimees.length && !extras.length) return resultat;
  var brutal = !v2j && actuel.length >= 30 && (actuel.length - ec.retirees.length) < actuel.length * 0.6;   // le seuil des séances
  var z = existing.recupNut || (existing.recupNut = { v: 1 });
  // On travaille sur une COPIE de la zone : si le débordement ne peut pas être mis à l'abri, rien de ce calcul n'est gardé.
  var liste = (z[nom] || []).slice();
  // Multi-ensemble : un envoi RÉPÉTÉ ne recopie pas ce qu'un envoi précédent a déjà gardé, mais deux repas
  // identiques retirés ensemble restent DEUX copies.
  var deja = Object.create(null), cle = function(l) { return (_nutIdLigne_(l) || '') + '|' + _nutEmpreinte_(l); };
  liste.forEach(function(r) { var k = cle(r.l); deja[k] = (deja[k] || 0) + 1; });
  var quand = new Date().toISOString(), copiees = 0;
  function garder(l, motif) {
    var k = cle(l); if (deja[k] > 0) { deja[k]--; return; }
    copiees++; liste.push({ t: quand, m: motif, l: JSON.parse(JSON.stringify(l)) });
  }
  aCopier.forEach(function(l) { garder(l, brutal ? 'brutal' : 'retiree'); });
  ec.modifiees.forEach(function(l) { garder(l, 'modifiee'); });
  supprimees.forEach(function(l) { garder(l, 'supprimee'); });
  extras.forEach(function(x) { garder(x[0], x[1]); });   // NUT-SYNC-01 FINAL : la version PERDANTE d'un conflit (ou d'une modification sans révision, ou d'un repas supprimé) n'est jamais jetée
  /* ⛔ BORNÉE, ET RIEN N'EST JAMAIS JETÉ (condition 3 de Michel, 23/10) : une copie peut n'être dans AUCUNE sauvegarde
     (un repas saisi le jour même, retiré avant la nuit). Au-delà de la borne, les copies les plus ANCIENNES DÉMÉNAGENT
     dans Drive jusqu'à la moitié de la borne (un fichier par débordement, pas un par synchronisation) — RELUES d'abord,
     retirées de la zone ensuite. Si Drive refuse ou relit autre chose : l'envoi de cette liste est REFUSÉ, la liste du
     serveur et la zone restent telles quelles (l'appareil garde les siennes et renverra) — retardé, jamais perdu. */
  var borne = NUT_RECUP_BORNES_[nom], tailles = liste.map(function(r) { return JSON.stringify(r).length; });
  var total = tailles.reduce(function(a, x) { return a + x; }, 0), n = 0, fichier = null, differe = false;
  if (total > borne) {
    var totalZone = total;
    while (n < liste.length && total > borne / 2) total -= tailles[n++];
    try { fichier = _nutDeplacerVersDrive_(email, nom, liste.slice(0, n)); }
    catch (err) {
      var cause = String(err && err.message || err).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 120);
      if (nom === 'savedFoods' && totalZone <= NUT_RECUP_PLAFOND_FAVORIS_) {
        n = 0; differe = true;                         // D-110 : RIEN ne sort de la zone (rien n'a été écrit dans Drive)
        Logger.log('[FT GARDE-FOU savedFoods] Drive n\'a pas gardé le surplus (' + cause + ') — envoi ACCEPTÉ quand même, la '
                   + 'zone garde tout (' + totalZone + ' car., borne ' + borne + ', plafond ' + NUT_RECUP_PLAFOND_FAVORIS_ + ')');
      } else {
        _nutEvenement_(z, { t: quand, liste: nom, avant: actuel.length, recu: recu.length, retirees: ec.retirees.length,
                            modifiees: ec.modifiees.length, copiees: 0, deplacees: 0, brutal: brutal, refus: 'drive' });
        Logger.log('[FT GARDE-FOU ' + nom + '] REFUSÉ : la zone de récupération déborde et Drive n\'a pas gardé le surplus ('
                   + cause + ') — liste du serveur conservée (' + actuel.length + '), envoi de ' + recu.length + ' ignoré');
        if (ctx) ctx.out.refus = nom;                    // NUT-SYNC-01 FINAL : ce refus était SILENCIEUX (réponse « ok ») — il est désormais annoncé à l'appareil (NUT_ZONE_DRIVE, réessayable)
        return profile[nom];
      }
    }
    liste = liste.slice(n);
    z.deplacees = (z.deplacees || 0) + n;
  }
  z[nom] = liste;
  var e = { t: quand, liste: nom, avant: actuel.length, recu: recu.length, retirees: aCopier.length,
            modifiees: ec.modifiees.length, copiees: copiees, deplacees: n, brutal: brutal };
  if (supprimees.length) e.supprimees = supprimees.length;   // NUT-SYNC-01 : suppressions DÉCLARÉES appliquées (copiées en zone, motif « supprimee »)
  if (extras.length) e.conflits = extras.length;              // NUT-SYNC-01 FINAL : versions perdantes gardées (conflit de révision, sans révision, repas supprimé)
  if (gardees.length) e.gardees = gardees.length;             // NUT-SYNC-01 : lignes absentes de l'envoi, GARDÉES dans le journal actif (clients V2)
  if (fichier) e.fichier = fichier;
  if (differe) e.differe = 'drive';                      // D-110 : accepté malgré Drive, la zone attend au-delà de sa borne
  _nutEvenement_(z, e);                                    // des NOMBRES (et un nom de fichier) : ni adresse, ni aliment
  Logger.log('[FT GARDE-FOU ' + nom + '] ' + ec.retirees.length + ' retirée(s), ' + ec.modifiees.length + ' modifiée(s) sur '
             + actuel.length + (brutal ? ' — RÉTRÉCISSEMENT BRUTAL' : '') + ' : ' + copiees + ' copie(s) en zone de récupération'
             + (n ? ', ' + n + ' copie(s) ancienne(s) déménagée(s) dans ' + fichier + ' (relu)' : ''));
  return resultat;
}
function _nutEvenement_(z, e) {
  var evts = z.evts || (z.evts = []);
  evts.push(e);
  if (evts.length > NUT_RECUP_MAX_EVTS_) evts.splice(0, evts.length - NUT_RECUP_MAX_EVTS_);
}

// ───────────────────────────────────────────────────────────

/**
 * Journalise un refus de rétrécissement d'historique (garde-fou sessions, 02/08/2026).
 * Sans trace, ce refus serait invisible : on saurait que les données sont sauvées, mais pas
 * qu'un appareil est en train d'envoyer un historique amputé — ce qui EST le symptôme utile.
 * Lisible via ?action=storeHealth (carte « Santé du système » de l'onglet Admin).
 */
function _logHistShrink_(email, recues, enBase) {
  try {
    const P = PropertiesService.getScriptProperties();
    const l = JSON.parse(P.getProperty('HIST_SHRINK') || '[]');
    l.unshift({ d: new Date().toISOString(), e: String(email || '').slice(0, 60),
                recues: recues, enBase: enBase });
    P.setProperty('HIST_SHRINK', JSON.stringify(l.slice(0, 30)));
  } catch (e) {}
}

/* 🧷 F2-A′ (12/11/2026, décision de Michel : « perdre encore 1 ou 2 séances n'est pas acceptable ») — LES SÉANCES SE FUSIONNENT PAR IDENTIFIANT, ELLES NE SE REMPLACENT PLUS.
   Avant : `existing.sessions = envoi` (le dernier appareil écrit gagne) + un garde-fou de TAILLE (refus sous 60 % de la base, dès 30 séances) qui laissait passer un envoi de 50 contre 51 à 83 en base
   — donc 1 à 33 séances effacées en silence — et qui, au-delà, refusait AUSSI les séances neuves de l'envoi.
   Maintenant : résultat = séances de la base, INTACTES et dans leur ordre, + séances de l'envoi que la base ne connaît pas, ajoutées à la fin. ⛔ AUCUNE SUPPRESSION IMPLICITE, même pour une seule séance absente.
   · IDENTITÉ = `String(id)` (le client fait pareil : 123 et "123" sont la même séance ; ni casse ni espaces touchés). Un `id` vide, non fini ou non scalaire n'en est pas un. SANS `id` : empreinte stricte
     de tout le contenu hors `synced` (comme `_empreinteSeance`, state.js), comptée UNE FOIS POUR UNE (multi-ensemble) — une copie identique est reconnue, une séance modifiée reste en deux versions : un doublon vaut mieux qu'une perte.
   · MÊME IDENTITÉ, CONTENU DIFFÉRENT (séance corrigée, `synced` basculé) → la version de l'ENVOI remplace celle de la base, à sa place : c'est le comportement d'avant, séance par séance.
     ⚠️ LE DERNIER ARRIVÉ GAGNE DONC ENCORE sur un même identifiant modifié : l'ensemble des IDENTIFIANTS ne dépend pas de l'ordre des appareils, la VERSION d'une séance modifiée, si.
   · Un envoi VIDE, absent, ou invalide (pas une liste) ne change rien. Une entrée qui n'est pas un objet est ignorée (jamais écrite) ; ce que la base contient déjà, même douteux, n'est jamais touché.
   · Rejouer le même envoi ne change plus rien (idempotent) ; deux envois concurrents s'additionnent (tout `saveProfile` est sous verrou).
   ⛔ CONSÉQUENCE ASSUMÉE, TEMPORAIRE (avant F2-B) : une suppression VOLONTAIRE (séance, activité, import « Remplacer ») ne se propage plus au serveur — la séance revient à une restauration ou sur un nouvel appareil. Le registre
     des suppressions (même moteur que Nutrition, NUT-SYNC) est le lot suivant. Aucune borne de taille : une base ne fait que croître (un `setProperty` refusé échoue haut et clair, rien n'est écrit — voir le `catch` de `handleSaveProfile_`). */
function _sessCanon_(v, sansSynced) {
  if (Array.isArray(v)) return '[' + v.map(function(x) { return _sessCanon_(x, sansSynced); }).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).filter(function(k) { return !(sansSynced && k === 'synced'); }).sort()
      .map(function(k) { return JSON.stringify(k) + ':' + _sessCanon_(v[k], sansSynced); }).join(',') + '}';
  }
  return String(JSON.stringify(v));
}
function _sessIdentite_(s) {
  var id = s.id, t = typeof id;
  if ((t === 'string' && id.trim() !== '') || (t === 'number' && isFinite(id))) return 'i:' + String(id);
  /* ⛔ U-29 RETIRÉ LE 17/11/2026 (contre-expertise ciblée, écart `F2-ancien-identite-ambigue`) — UNE SÉANCE SANS `id` FIABLE N'A PAS D'IDENTITÉ AUTRE QUE SON CONTENU.
     Le 16/11, une séance sans `id` mais avec un `ts` était identifiée par `ts` (puis, après une 1ʳᵉ contre-expertise, par `ts` + jour + noms d'exercices ordonnés). La contre-expertise du 17/11 a démontré que ce rapprochement
     n'est PAS une preuve d'identité : deux séances DISTINCTES sans `id`, de même `ts`, de même jour et aux mêmes exercices mais aux séries différentes (kg, reps) étaient fusionnées, la seconde ÉCRASAIT la première, réponse « ok ».
     Décision de la mission du 17/11 : ne remplacer une version que sur une identité FIABLE (un `id` valide) ; ne jamais inventer de rapprochement ; préférer un doublon à une perte. Une séance sans `id` valide (absent, vide, objet,
     liste) est donc jugée sur son CONTENU seul (hors `synced`) : une copie strictement identique est reconnue (multi-ensemble : N copies légitimes restent N ; rejouer un envoi ne change rien), une séance corrigée reste en
     deux versions. Aucune migration, aucune suppression : une base qui contient déjà des doublons les garde. */
  return 'e:' + _sessCanon_(s, true);
}
function _sessFusion_(stockees, recues) {
  var liste = stockees.slice(), parId = Object.create(null), libres = Object.create(null);
  var res = { liste: liste, ajoutees: 0, remplacees: 0, ignorees: 0 };
  function valide(s) { return !!s && typeof s === 'object' && !Array.isArray(s); }
  liste.forEach(function(s, i) {
    if (!valide(s)) return;                                   // ce qui est déjà en base n'est jamais jugé ni retiré
    var k = _sessIdentite_(s);
    if (k.charAt(0) !== 'e') { if (!(k in parId)) parId[k] = i; }
    else (libres[k] || (libres[k] = [])).push(i);
  });
  recues.forEach(function(s) {
    if (!valide(s)) { res.ignorees++; return; }
    var k = _sessIdentite_(s), j;
    if (k.charAt(0) !== 'e') {
      if (!(k in parId)) { parId[k] = liste.length; liste.push(s); res.ajoutees++; return; }
      j = parId[k];
    } else {
      if (!libres[k] || !libres[k].length) { liste.push(s); res.ajoutees++; return; }
      j = libres[k].shift();
    }
    if (JSON.stringify(liste[j]) !== JSON.stringify(s)) { liste[j] = s; res.remplacees++; }
  });
  return res;
}

/* 🗑️⭐ F2-B · SERVEUR (19/12/2026, décision de Michel, option B : « la suppression voulue reste prioritaire à toute synchro normale ; seule une restauration explicite et confirmée la lève »).
   Contrat avec le client (Claude N°2, `S.sessSupprimees`, state.js) — À GARDER ALIGNÉ, c'est la copie serveur de `_sessIdentite` / `_sessSupprimeesNormaliser` / `_sessSupprimeeActive` (R2) :
   · REGISTRE = [{i, d, r?}] : `i` = identité de la séance, `d` = instant (ms) du DERNIER geste de suppression, `r` = instant du DERNIER rétablissement. Une séance est SUPPRIMÉE ssi `d > r` (le dernier geste gagne).
   · IDENTITÉ = `id` s'il existe (ni nul ni vide), à défaut `ts`, en chaîne, qui doit respecter `^[0-9A-Za-z_-]{1,64}$` ; sinon la séance n'a PAS d'identité de suppression et n'est JAMAIS retirée.
     (Ce n'est pas l'identité de FUSION `_sessIdentite_` ci-dessus, volontairement plus stricte depuis U-29 : ici on ne retire une séance que sur une identité que le client a lui-même posée.)
   · FUSION de deux registres : par identité, plus grand `d` ET plus grand `r` → commutative, associative, idempotente : l'ordre des appareils ne change pas le résultat.
   · ⛔ ORDRE DANS `saveProfile` : (1) fusion des registres, (2) union des séances (F2-A′, inchangée), (3) retrait des séances supprimées. Une synchro normale — y compris d'un ancien appareil qui renvoie encore la séance — ne la ramène donc jamais.
     Une restauration EXPLICITE (`r > d`) la rend de nouveau acceptée : le client la renvoie avec sa liste, l'union l'ajoute.
   · AUCUN effet sans registre : un envoi SANS entrée de registre ne retire rien (D-157) ; un champ absent, vide, illisible ou mal formé ne change rien et n'efface RIEN, ni du registre ni des séances.
   · ⚠️ SÛRETÉ D'ABORD (zéro perte de séance) : une valeur d'instant illisible ou absurde (plus de 24 h dans le futur : horloge cassée) est IGNORÉE — une suppression qu'on ne peut pas dater n'est pas enregistrée, la séance reste. Le registre est borné
     (`SESS_SUPPR_MAX_`) SANS purge silencieuse : au-delà, les identités NEUVES sont refusées (comptées, journalisées), celles déjà connues continuent de se mettre à jour.
   · STOCKAGE : le registre vit dans le compte (`existing.sessSupprimees`), à côté des séances qu'il filtre — même enregistrement, même verrou, même écriture ; JAMAIS dans les Script Properties à part (R36, incident du 29/07). ≈ 50 octets par entrée.
   · CAPACITÉ : `capSessSupprimees:true`, constante de cette version du serveur, rendue avec `fusionSeances` (`_saveProfileRep_`) ; `loadProfile` rend le registre ET les séances déjà filtrées. Un serveur d'avant ne dit rien : le client n'envoie alors rien.
   · NE COUVRE PAS : une restauration administrateur d'un FICHIER de sauvegarde (`handleAdminRestore_`) ne touche pas au registre ; elle est un geste explicite et distinct, jamais une synchro.
   Restent à qualifier hors de ce dépôt de tests : le vrai déploiement Apps Script et le client réel. */
var SESS_SUPPR_MAX_ = 5000;
var SESS_SUPPR_ID_RE_ = /^[0-9A-Za-z_-]{1,64}$/;
function _sessSupprId_(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return '';
  var v = (s.id != null && s.id !== '') ? s.id : s.ts;
  if (v == null || v === '') return '';
  var i = String(v);
  return SESS_SUPPR_ID_RE_.test(i) ? i : '';
}
function _sessSupprInstant_(x, maintenant) {
  var n = +x;
  if (!(isFinite(n) && n > 0)) return 0;
  n = Math.floor(n);
  return n > maintenant + 86400000 ? 0 : n;                // plus de 24 h dans le futur : illisible, on ne s'en sert pas
}
function _sessSupprFusion_(existant, recu) {
  var maintenant = Date.now(), par = Object.create(null), ordre = [], refusees = 0;
  function prendre(liste, neuf) {
    if (!Array.isArray(liste)) return;
    liste.forEach(function(e) {
      if (!e || typeof e !== 'object') return;
      var i = (typeof e.i === 'string' || typeof e.i === 'number') ? String(e.i) : '';
      if (!SESS_SUPPR_ID_RE_.test(i)) return;
      var d = _sessSupprInstant_(e.d, maintenant), r = _sessSupprInstant_(e.r, maintenant);
      if (!d && !r) return;
      if (!(i in par)) {
        if (neuf && ordre.length >= SESS_SUPPR_MAX_) { refusees++; return; }
        par[i] = { i: i, d: d, r: r }; ordre.push(i); return;
      }
      if (d > par[i].d) par[i].d = d;
      if (r > par[i].r) par[i].r = r;
    });
  }
  prendre(existant, false); prendre(recu, true);
  var liste = ordre.slice().sort().map(function(i) {
    var e = { i: i, d: par[i].d }; if (par[i].r) e.r = par[i].r; return e;
  });
  return { liste: liste, refusees: refusees };
}
function _sessSupprActive_(registre, i) {
  if (!i || !Array.isArray(registre)) return false;
  for (var k = 0; k < registre.length; k++) { var e = registre[k]; if (e && e.i === i) return (+e.d || 0) > (+e.r || 0); }
  return false;
}
/** Retire d'une liste de séances celles dont l'identité de suppression est SUPPRIMÉE au registre. Rend { liste, retirees }. Une entrée qui n'est pas un objet, ou sans identité, n'est jamais touchée. */
function _sessSupprAppliquer_(sessions, registre) {
  if (!Array.isArray(sessions) || !Array.isArray(registre) || !registre.length) return { liste: sessions, retirees: 0 };
  var actifs = Object.create(null), nb = 0;
  registre.forEach(function(e) { if (e && (+e.d || 0) > (+e.r || 0)) { actifs[e.i] = true; nb++; } });
  if (!nb) return { liste: sessions, retirees: 0 };
  var liste = sessions.filter(function(s) { var i = _sessSupprId_(s); return !(i && actifs[i]); });
  return { liste: liste, retirees: sessions.length - liste.length };
}

/* 🙈 D-141 MINIMAL (29/10/2026, mission de Michel) — LES MASQUAGES NUTRITION (« ✕ ») SURVIVENT AU SERVEUR.
   `hiddenFoods` = des DATES DE DÉPART {k, t} : `k` = l'identité d'un aliment (`id:…`, `nom:…`) ou `*` (la remise à zéro), `t` = l'instant
   (ms). Avant ce lot, la liste blanche de `handleSaveProfile_` ne la nommait pas : elle partait du téléphone et était jetée ici.
   ⭐ LA FUSION NE PEUT QUE MASQUER, jamais démasquer : par identité, le plus TARD gagne ; une entrée antérieure ou égale à `*` tombe ;
      un envoi vide, plus court, plus ancien ou absent ne retire rien (un ancien téléphone, ou une sauvegarde d'avant, ne fait rien revenir).
   ⛔ MÊME CONTRAT QUE LE CLIENT, à la lettre — c'est la copie serveur de `_nutMasquesNormaliser` (state.js), qu'il faut garder alignée (R2) :
      clé = trim + minuscules + 120 caractères max (le client la tronque AVANT d'envoyer : ici, rien de plus) ; date invalide (non fini, ≤ 0)
      ignorée ; date future ramenée à maintenant ; bornée à 300, `*` gardé en premier ; tri par date décroissante puis clé, donc le résultat ne
      dépend pas de l'ordre des entrées. Les anciennes chaînes nues (d'avant le 23/10) ne sont PAS reconnues ici — le client ne les envoie jamais.
   ⛔ Aucune normalisation du nom (`_afNorm` reste du client, B2) : `id:…` et `nom:…` ne se confondent jamais. Sans effet sur `foodLog`,
      `savedFoods` et P1 : ce sont des propositions qu'on masque, pas des repas, et aucun favori n'est supprimé (la suppression à la
      remise à zéro est un autre sujet). Dictionnaire sans prototype : une clé comme `__proto__` n'est qu'une clé.
   🚪 INTÉGRÉE À NUT-SYNC-02 (03/11/2026, décision de Michel : `hiddenFoods` appartient au domaine Nutrition). Elle ne s'exécute QUE derrière la porte du volet : `handleSaveProfile_` (porte ouverte, sous le verrou, restituée avec le reste du volet si une erreur survient)
   et `handleAdminRestore_` (sous le même verrou ; voie réservée à l'administrateur, ouverte même pendant `NUT_SUSPENDU`). Un envoi suspendu, ou d'un ancien appareil sur un compte à état v3, ne la déclenche pas — et n'empêche jamais d'enregistrer séances, records et pesées. */
var NUT_MASQUES_MAX_ = 300;
function _nutMasquesFusion_(existant, recu) {
  var maintenant = Date.now(), par = Object.create(null);
  function prendre(liste) {
    if (!Array.isArray(liste)) return;
    liste.forEach(function(x) {
      if (!x || typeof x !== 'object' || typeof x.k !== 'string') return;
      var k = x.k.trim().toLowerCase().slice(0, 120), t = Number(x.t);
      if (!k || !(isFinite(t) && t > 0)) return;
      if (t > maintenant) t = maintenant;
      if (!(k in par) || t > par[k]) par[k] = t;
    });
  }
  prendre(existant); prendre(recu);
  var g = par['*'] || 0;
  var out = Object.keys(par).filter(function(k) { return k !== '*' && par[k] > g; })
    .map(function(k) { return { k: k, t: par[k] }; })
    .sort(function(a, b) { return (b.t - a.t) || (a.k < b.k ? -1 : 1); })
    .slice(0, g ? NUT_MASQUES_MAX_ - 1 : NUT_MASQUES_MAX_);
  return g ? [{ k: '*', t: g }].concat(out) : out;
}
/* 🔔 M-02 · S2/S3 (06/12/2026) — UNE SEULE ENVELOPPE pour les réponses de `saveProfile` qui portent le `requestId` (verrou occupé, refus Nutrition, succès, erreur serveur).
   Elle y ajoute `fusionSeances:true`, une CONSTANTE de cette version du serveur (il fusionne les séances par identifiant, F2-A′) : un serveur d'avant ne la dit jamais, et c'est ainsi
   que l'app apprend, à chaque réponse, si elle peut envoyer les séances d'un téléphone dont l'historique local a été raccourci. */
function _saveProfileRep_(obj, requestId) {
  obj.requestId = requestId;
  obj.fusionSeances = true;
  obj.capSessSupprimees = true;   // F2-B : ce serveur fusionne le registre des suppressions voulues et retire les séances supprimées (voir `_sessSupprFusion_`)
  return json_(obj);
}

function handleSaveProfile_(body) {
  var verrou = null;
  /* ⚠️ M-02 · S2 — DÉCLARÉ AVANT LE `try`. Dedans, le `catch` ne le voyait pas : une erreur serveur répondait SANS `requestId`, donc l'app la classait « accusé absent » et se taisait — la
     sauvegarde pouvait échouer pour tout le monde sans que personne le sache (le stockage plein du 29/07 a produit exactement ça). `_nutRequestId_` est pur : le calculer ici ne change rien d'autre. */
  const _requestId = _nutRequestId_(body && body.requestId);
  var _supprRetenues = null, _supprRetirees = 0, _supprRefusees = 0;   // F2-B : accusé (nombre d'entrées retenues, séances retirées, entrées refusées par la borne)
  try {
    /* ⭐⭐ S1 — L'IDENTITÉ VIENT DU JETON, PLUS DU PAYLOAD (16/09/2026).
       Avant, `email` était pris tel quel : quiconque connaissait une adresse pouvait écraser
       le compte correspondant s'il n'avait pas posé de code. Désormais, quand un jeton est
       présent et valide, c'est SON compte qui est écrit — « jeton A + e-mail B » écrit A.
       ⚠️ Sans jeton, on est en TRANSITION (option B) : l'ancien chemin passe, il est COMPTÉ,
       et `_MIG_FERME_` le fermera à la date que Michel fixera. */
    const _id = _identitePourEcriture_(body);
    if (!_id.ok) return json_({status:'error', error:'token', mode:_id.mode, raison:_id.raison});
    const email = _id.email;
    if (!email) return json_({status:'error', error:'Email requis'});

    const _a = _authCheck_(email, body.authCode, _id.mode === 'jeton');   // F3 : l'écriture d'un appareil au jeton valide n'est pas verrouillée par les essais d'un tiers
    if (!_a.ok) return json_(_authRefus_(_a));

    /* ⚙️⚙️ NUT-SYNC-01 FINAL — TOUT LE CYCLE LECTURE → DÉCISION → ÉCRITURE → RÉPONSE SE FAIT SOUS VERROU. Sans lui, deux appareils du même compte lisaient le même état, décidaient chacun
       de leur côté, et le dernier à écrire effaçait l'autre — le défaut même qu'on corrige. Pris APRÈS l'identité et le code d'accès, tenu pendant lecture → décision → ÉCRITURE du compte
       (`saveUserData_` : la santé `h_…` d'abord, puis `u_…` où vit TOUT le volet Nutrition — son point de validation), puis RENDU AUSSITÔT : le miroir Sheets et l'e-mail de bienvenue (lents, sans effet sur le compte) s'exécutent HORS verrou. Le verrou est global
       au script (LockService n'en offre pas par compte) : le garder pendant ces deux écritures ferait attendre tous les autres comptes. `finally` le rend aussi si une erreur éclate avant l'écriture.
       Indisponible → réponse RÉESSAYABLE, RIEN n'est écrit (l'appareil renvoie tout à la synchronisation suivante). */
    verrou = _nutVerrouPrendre_();
    if (!verrou) return _saveProfileRep_({status:'error', ok:false, code:'NUT_LOCK_BUSY', message:'Serveur occupé, réessaie dans un instant.', retryable:true}, _requestId);
    var lockMs = 0;                                       // durée de détention du verrou, mesurée (NUT-SYNC-02 phase A), rendue dans la réponse

    /* NUT-SYNC-02 phase A : UNE SEULE lecture du compte (avant : deux — `loadUserData_` décompresse le compte et relit `h_` à chaque appel) : une lecture de moins SOUS le verrou global. */
    const _lu = loadUserData_(email);
    const isNewUser = !_lu;
    const existing = _lu || {};
    const profile = existing.profile || {};

    // GARDE-FOU GLOBAL : le vide ne gagne jamais sur du rempli
    // Chaînes identité : '' n'écrase pas une valeur existante
    if (body.name          !== undefined) profile.name          = _ps_(body.name,          profile.name);
    if (body.gender        !== undefined) profile.gender        = _ps_(body.gender,        profile.gender);
    if (body.goal          !== undefined) profile.goal          = _ps_(body.goal,          profile.goal);
    if (body.goal2         !== undefined) profile.goal2         = _ps_(body.goal2,         profile.goal2);
    if (body.priorities    !== undefined) profile.priorities    = _pa_(body.priorities,    profile.priorities);
    if (body.workType      !== undefined) profile.workType      = _ps_(body.workType,      profile.workType);
    /* 🍽️🍽️ ft-v1092 — LE MODE ALIMENTAIRE ET LE JEÛNE N'ÉTAIENT STOCKÉS NULLE PART.
       L'app les ENVOIE depuis le 02/08 (setup.js) et les ATTEND au retour (`d.foodMode`,
       `d.fasting`) — mais aucune ligne ne les écrivait ici : `grep body.foodMode` rendait 0.
       Mesuré en aller-retour complet, même compte 84 kg : keto + jeûne 16/8 partent, reviennent
       VIDES, et les glucides passent de 39 g à 432 g. Milo cesse en même temps de savoir qu'il
       ne faut proposer ni pain, ni riz, ni petit-déjeuner. Rien à l'écran ne le dit : les cases
       sont simplement revenues à blanc, ce qui ressemble à un compte neuf, pas à une perte.
       ⛔⛔ ET SURTOUT PAS `_ps_` ICI, malgré la convention du dessus. Ces deux réglages se
       DÉCOCHENT (`S.foodMode=(S.foodMode===v?'':v)`, screens.js) : '' est une DÉCISION de la
       personne, pas un envoi vide. Avec le garde-fou « le vide ne gagne jamais », arrêter le
       cétogène ne repartirait jamais, et un changement de téléphone le ferait revenir —
       on remplacerait une perte par un réglage qu'on ne peut plus retirer. */
    if (body.foodMode      !== undefined) profile.foodMode      = String(body.foodMode || '');
    if (body.fasting       !== undefined) profile.fasting       = String(body.fasting  || '');
    if (body.nutritionPhase!== undefined) profile.nutritionPhase= _ps_(body.nutritionPhase,profile.nutritionPhase);
    if (body.mensCycleStart!== undefined) profile.mensCycleStart= _ps_(body.mensCycleStart,profile.mensCycleStart);
    if (body.contraception !== undefined) profile.contraception = _ps_(body.contraception, profile.contraception);
    if (body.morpho        !== undefined) profile.morpho        = _ps_(body.morpho,        profile.morpho);
    if (body.morphotype    !== undefined) profile.morphotype    = _ps_(body.morphotype,    profile.morphotype);
    if (body.colorblind    !== undefined) profile.colorblind    = _ps_(body.colorblind,    profile.colorblind);
    if (body.coachMemory   !== undefined) profile.coachMemory   = _ps_(body.coachMemory,   profile.coachMemory);
  /* La provenance de coachMemory (20/09/2026). `_po_` et non `_ps_` : c'est un OBJET,
     et un objet vide ne doit pas ecraser une provenance connue — meme regle que partout
     ailleurs ici. Elle ne contient que des metadonnees : moteur, date, statut, source. */
  if (body.coachMemoryMeta !== undefined) profile.coachMemoryMeta = _po_(body.coachMemoryMeta, profile.coachMemoryMeta);
    // 🛡️ Compteur du Gardien (ft-v945) — DES NOMBRES SEULEMENT : {depuis, dernier, total,
    // codes:{code:n}}. ~150 octets. Aucune phrase de Milo, aucun mot de la personne : ses
    // conversations restent sur son téléphone, c'est écrit dans l'app et ça le reste.
    // ⚠️ Pourquoi ça remonte : le Milo du fondateur est DÉBRIDÉ (il peut parler de tout et
    // citer ses propres consignes), donc ses conversations ne mesurent pas ce que reçoivent
    // les vrais utilisateurs. Sans cette remontée, on calibrerait les garde-fous sur le seul
    // compte non représentatif du parc (cousin de R9).
    if (body.gardienStats !== undefined && body.gardienStats !== null) {
      try {
        const g = body.gardienStats;
        const codes = {};
        Object.keys(g.codes || {}).slice(0, 20).forEach(function(k){
          const n = Number(g.codes[k]);
          if (isFinite(n) && n >= 0) codes[String(k).slice(0, 40)] = Math.min(n, 1e6);
        });
        // ⛔ On RECONSTRUIT l'objet au lieu de le recopier : un client bavard (ou modifié)
        // ne doit pas pouvoir glisser du texte dans le store par ce champ.
        // 🕰️ Le bloc RÉTRO (ft-v946) : l'historique déjà stocké sur le téléphone, passé au
        // Gardien une fois. Gardé SÉPARÉ du direct — il couvre des versions ANTÉRIEURES aux
        // correctifs, donc l'additionner donnerait un total qui ne veut rien dire.
        let retro = null;
        if (g.retro) {
          const rc = {};
          Object.keys(g.retro.codes || {}).slice(0, 20).forEach(function(k){
            const n = Number(g.retro.codes[k]);
            if (isFinite(n) && n >= 0) rc[String(k).slice(0, 40)] = Math.min(n, 1e6);
          });
          retro = { faitLe:  String(g.retro.faitLe||'').slice(0,10),
                    depuis:  String(g.retro.depuis||'').slice(0,10),
                    jusqu:   String(g.retro.jusqu||'').slice(0,10),
                    messages: Math.min(Number(g.retro.messages)||0, 1e6),
                    total:    Math.min(Number(g.retro.total)||0, 1e6), codes: rc };
        }
        profile.gardienStats = { depuis: String(g.depuis||'').slice(0,10),
                                 dernier: String(g.dernier||'').slice(0,10),
                                 total: Math.min(Number(g.total)||0, 1e6), codes: codes,
                                 retro: retro };
      } catch(e) {}
    }
    if (body.bday          !== undefined) profile.bday          = _ps_(body.bday,          profile.bday);
    // Nombres physiques : 0 n'écrase pas une valeur existante
    if (body.bw            !== undefined) profile.bw            = _pn_(body.bw,            profile.bw);
    if (body.age           !== undefined) profile.age           = _pn_(body.age,           profile.age);
    if (body.height        !== undefined) profile.height        = _pn_(body.height,        profile.height);
    if (body.activityLevel !== undefined) profile.activityLevel = _pn_(body.activityLevel, profile.activityLevel);
    /* D-021 (25/09/2026) : provenance du niveau d'activité — 'choisi' ou rien. `_ps_` : un '' ne l'efface pas.
       ⛔ Sans cette ligne, la liste blanche la jetterait EN SILENCE et une restauration la perdrait. */
    if (body.activitySrc   !== undefined) profile.activitySrc   = _ps_(body.activitySrc === 'choisi' ? 'choisi' : '', profile.activitySrc);
    if (body.barW          !== undefined) profile.barW          = _pn_(body.barW,          profile.barW);
    if (body.defRest       !== undefined) profile.defRest       = _pn_(body.defRest,       profile.defRest);
    if (body.mensCycleDur  !== undefined) profile.mensCycleDur  = _pn_(body.mensCycleDur,  profile.mensCycleDur);
    if (body.neck          !== undefined) profile.neck          = _pn_(body.neck,          profile.neck);
    if (body.waist         !== undefined) profile.waist         = _pn_(body.waist,         profile.waist);
    if (body.hip           !== undefined) profile.hip           = _pn_(body.hip,           profile.hip);
    if (body.targetWeight  !== undefined) profile.targetWeight  = _pn_(body.targetWeight,  profile.targetWeight);
    if (body.strengthGoals !== undefined) profile.strengthGoals = _po_(body.strengthGoals, profile.strengthGoals);
    if (body.manualKcal    !== undefined) profile.manualKcal    = _pn_(body.manualKcal,    profile.manualKcal);
    // Booleans : false est une valeur valide — toujours écrire
    if (body.smoker        !== undefined) profile.smoker        = body.smoker;
    if (body.a11y          !== undefined) profile.a11y          = body.a11y;
    if (body.leftHand      !== undefined) profile.leftHand      = body.leftHand;
    // Tableaux : [] n'écrase pas un tableau existant
    if (body.customExercises!== undefined) profile.customExercises= _pa_(body.customExercises, profile.customExercises);
    // Photos d'exercices = LOCAL SEULEMENT : on ne les garde JAMAIS dans le store cloud
    // (elles saturaient les 9 Mo). On retire img des exos perso stockés + on nettoie l'existant.
    if (Array.isArray(profile.customExercises)) {
      profile.customExercises = profile.customExercises.map(function(x){
        if (x && x.img) { var y = {}; for (var k in x) { if (k !== 'img') y[k] = x[k]; } return y; }
        return x;
      });
    }
    // Objets  : {} ou null n'écrase pas un objet existant
    if (body.healthProfile !== undefined) profile.healthProfile = body.healthProfile||profile.healthProfile||null;
    if (body.badges        !== undefined) profile.badges        = _po_(body.badges,        profile.badges);
    if (body.discipline    !== undefined) profile.discipline    = _ps_(body.discipline,    profile.discipline);
    if (body.level         !== undefined) profile.level         = _ps_(body.level,         profile.level);
    if (body.coachTone     !== undefined) profile.coachTone     = _ps_(body.coachTone,     profile.coachTone);
    if (body.registre      !== undefined) profile.registre      = _po_(body.registre,      profile.registre);
    if (body.adn           !== undefined) profile.adn           = _po_(body.adn,           profile.adn);
    if (body.histImports   !== undefined) profile.histImports   = _pn_(body.histImports,   profile.histImports);
    // exPhotos (photos d'exos bibliothèque) = LOCAL SEULEMENT : jamais stocké, et on nettoie l'existant.
    if (profile.exPhotos) delete profile.exPhotos;
    if (body.bodyStudy     !== undefined) profile.bodyStudy     = _po_(body.bodyStudy,     profile.bodyStudy);
    if (body.bodyStudies   !== undefined) profile.bodyStudies   = _pa_(body.bodyStudies,   profile.bodyStudies);
    if (body.bodyScans     !== undefined) profile.bodyScans     = _pa_(body.bodyScans,     profile.bodyScans);
    if (body.bloodTests    !== undefined) profile.bloodTests    = _pa_(body.bloodTests,    profile.bloodTests);
    if (body.bodyScanImports!== undefined) profile.bodyScanImports= _pn_(body.bodyScanImports, profile.bodyScanImports);
    if (body.progImports !== undefined) profile.progImports = _pn_(body.progImports, profile.progImports); // imports IA de programme (limite gratuite, 31/07)
    if (body.coachQuiz     !== undefined) profile.coachQuiz     = _po_(body.coachQuiz,     profile.coachQuiz);
    if (body.coachQuizPro  !== undefined) profile.coachQuizPro  = _po_(body.coachQuizPro,  profile.coachQuizPro);
    if (body.scaleType     !== undefined) profile.scaleType     = _ps_(body.scaleType,     profile.scaleType);
    if (body.diet          !== undefined) profile.diet          = _ps_(body.diet,          profile.diet);
    if (body.dietRestrictions!== undefined) profile.dietRestrictions = _pa_(body.dietRestrictions, profile.dietRestrictions);
    if (body.dietNotes     !== undefined) profile.dietNotes     = _ps_(body.dietNotes,     profile.dietNotes);
    // 🛡️ NUT-SECURISATION-P1 : plus de `_pa_` ici — rien de ce que le serveur avait ne part sans copie (voir _nutProtegerListe_).
    /* 🗑️🔁 NUT-SYNC-01 FINAL — LE VOLET NUTRITION EST TOUT-OU-RIEN. Suppressions volontaires d'abord (union, jamais un retrait), puis journal (révisions, conflits, zone de récupération), puis
       favoris, puis masquages (`hiddenFoods`, D-141) — mais si une erreur survient (`NutSyncError` nommée, ou TOUTE erreur imprévue : NUT-SYNC-02 phase A) l'état d'AVANT est restitué en entier : jamais un profil Nutrition à moitié (le registre saturé n'en fait plus partie : une
       suppression sans place est DIFFÉRÉE entrée par entrée, voir `_nutSupprimesFusion_`)
       fusionné. ⚖️ Le reste du profil (séances, records, pesées…) est ENREGISTRÉ quand même — règle d'or n°3 : une saturation du registre Nutrition ne doit jamais empêcher la sauvegarde d'une
       séance. La réponse dit exactement ce qui a été refusé (`ok:false`, code, `profilEnregistre:true`). */
    var nutSortie = null, nutEchec = null, nutMarque = false;
    const nutAvant = { foodSupprimes: profile.foodSupprimes, foodLog: profile.foodLog, savedFoods: profile.savedFoods, nutRev: profile.nutRev, nutOps: profile.nutOps, hiddenFoods: profile.hiddenFoods };
    const zoneAvant = (existing.recupNut === undefined) ? undefined : JSON.stringify(existing.recupNut);   // la zone de récupération fait partie de l'état d'avant (une erreur tardive peut l'avoir déjà touchée)
    const compat = _nutCompatibilite_(body, _requestId);
    if (compat.volet && _nutSuspendu_()) {
      /* ⏸️ SUSPENSION (02/11/2026) — AVANT toute lecture ou écriture Nutrition, et pour TOUT envoi qui porte du Nutrition (v3 ou ancien) : voir `_nutSuspendu_`. */
      nutEchec = new NutSyncError('NUT_SUSPENDU', 'Synchronisation Nutrition suspendue momentanément.', {});
      Logger.log('[FT SUSPENSION] Nutrition suspendue (propriété ' + NUT_SUSPENSION_PROP_ + ') — rien de Nutrition n\'est lu ni écrit, le reste du profil est enregistré');
    } else if (compat.volet && !compat.ok && _nutAncienRefuse_(existing, compat)) {
      /* 🚪 ANCIEN CLIENT SUR UN COMPTE À ÉTAT v3 (ou envoi « v3 » sans accusé possible) : refus explicite et complet, AVANT toute lecture ou écriture Nutrition (voir `_nutCompatibilite_`). */
      nutEchec = new NutSyncError('NUT_CLIENT_INCOMPATIBLE', 'Version de l\'application incompatible avec la synchronisation Nutrition.', { versionClient: compat.version, versionMin: NUT_PROTOCOLE_MIN_ });
      Logger.log('[FT COMPAT] Nutrition refusée : client en version ' + compat.version + ' (minimum ' + NUT_PROTOCOLE_MIN_ + ') sur un compte à état v3 (protocole ' + _nutProtoDe_(existing) + ') — rien de Nutrition n\'est appliqué, le reste du profil est enregistré');
    } else {
      if (compat.volet && !compat.ok) Logger.log('[FT COMPAT] ancien client toléré : version ' + compat.version + ', compte sans état v3 — chemin d\'avant (remplacement avec copie de sécurité)');
      try {
        nutSortie = _nutSynchroniser_(body, profile, existing, email, _requestId);
        /* 🙈 D-141 — LES MASQUAGES SONT DU VOLET NUTRITION (décision de Michel, 03/11/2026) : ils ne se FUSIONNENT que porte ouverte (jamais pour un envoi suspendu ou refusé, jamais par un ancien appareil sur un compte à état v3),
           sous le même verrou, et sont RESTITUÉS avec le reste du volet si une erreur survient (instantané `nutAvant`). Fusion (jamais un écrasement) : un champ absent ne change rien — voir `_nutMasquesFusion_`. */
        if (body.hiddenFoods !== undefined) profile.hiddenFoods = _nutMasquesFusion_(profile.hiddenFoods, body.hiddenFoods);
        nutMarque = compat.volet && compat.ok && !nutSortie.refus;       // le volet a été APPLIQUÉ par un client v3 (même sans rien changer) : le compte a un état v3
      } catch (nutErr) {
        /* ⚙️ NUT-SYNC-02 phase A — CONFINEMENT. Avant : une erreur imprévue du bloc Nutrition (autre qu'une erreur métier nommée) était RELANCÉE → `SERVER_ERROR`, RIEN n'était écrit, séances, records et pesées compris. Maintenant : quelle que soit
           l'erreur, l'état d'avant du volet Nutrition est restitué (les six champs — masquages D-141 compris — ET la zone de récupération), le reste du profil est enregistré, et la réponse dit `NUT_INTERNE` (réessayable, `profilEnregistre:true`).
           Réserve écrite : « sous réserve de réussite du stockage commun » — si l'écriture du compte elle-même échoue, tout échoue (une seule propriété, un seul point de validation). */
        nutEchec = (nutErr instanceof NutSyncError) ? nutErr : new NutSyncError('NUT_INTERNE', 'Erreur interne de la synchronisation Nutrition.', {});
        if (!(nutErr instanceof NutSyncError)) Logger.log('[FT NUT_INTERNE] ' + String(nutErr && nutErr.message || nutErr).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 160));
        Object.keys(nutAvant).forEach(function(k) { if (nutAvant[k] === undefined) delete profile[k]; else profile[k] = nutAvant[k]; });
        if (zoneAvant === undefined) delete existing.recupNut; else existing.recupNut = JSON.parse(zoneAvant);
      }
    }
    /* ⭐ LE MARQUEUR DE PROTOCOLE : posé ICI, dans l'objet qu'écrira l'UNIQUE `saveUserData_` plus bas — jamais avant que le volet ait été APPLIQUÉ, jamais pour un envoi refusé, suspendu ou en erreur, jamais par un envoi ancien. Si l'écriture échoue, l'accusé ne part pas non plus :
       une transition n'est confirmée qu'une fois durable. */
    if (nutMarque) existing.nutProto = Math.max(_nutProtoDe_(existing), Math.min(99, Math.floor(compat.version)));
    if (body.foodAiUses    !== undefined) profile.foodAiUses    = Math.max(parseInt(body.foodAiUses)||0, parseInt(profile.foodAiUses)||0);
    /* 🫙 LES TROIS POTS IA SÉPARÉS DE LA NUTRITION (19/09/2026, phase 3.1).
       ⛔ LA LISTE BLANCHE EST LA RAISON DE CES TROIS LIGNES : ce qu'elle ne nomme pas
       n'atteint JAMAIS le profil enregistre (c'est le piège de `_provFood` cote client,
       paye trois fois). Sans elles, les compteurs partiraient du telephone et seraient
       jetes ici en silence — puis une restauration rendrait 25 essais neufs par capacite.
       ⭐ MAXIMUM et jamais remplacement, comme le pot commun au-dessus : deux appareils qui
       se synchronisent ne doivent pas pouvoir SE RENDRE des essais deja consommes. */
    if (body.foodLabelAiUses        !== undefined) profile.foodLabelAiUses        = Math.max(parseInt(body.foodLabelAiUses)||0,        parseInt(profile.foodLabelAiUses)||0);
    if (body.foodMealEstimateAiUses !== undefined) profile.foodMealEstimateAiUses = Math.max(parseInt(body.foodMealEstimateAiUses)||0, parseInt(profile.foodMealEstimateAiUses)||0);
    if (body.foodBarcodeAiUses      !== undefined) profile.foodBarcodeAiUses      = Math.max(parseInt(body.foodBarcodeAiUses)||0,      parseInt(profile.foodBarcodeAiUses)||0);

    existing.profile = profile;

    // Tableaux entraînement : [] n'écrase pas des données existantes
    if (body.sessions !== undefined) {
      /* 🧷 F2-A′ : FUSION par identifiant, jamais de remplacement — le détail, la règle et ses limites sont au-dessus de `_sessFusion_`. Remplace le garde-fou de TAILLE du 02/08
         (refus sous 60 % de la base dès 30 séances), qui laissait passer 50 envoyées contre 51 à 83 en base. Le SIGNAL est gardé (même carte Admin) : un envoi bien plus court que la base
         reste le symptôme d'un appareil amputé — mais plus rien n'est refusé, donc plus rien n'est perdu, ni les séances de la base ni les séances neuves de l'envoi. */
      const exSess = Array.isArray(existing.sessions) ? existing.sessions : [];
      if (body.sessions !== null && !Array.isArray(body.sessions)) {
        Logger.log('[FT sessions] liste reçue invalide (' + typeof body.sessions + ') : ignorée, séances de la base inchangées');
      } else {
        const inSess = body.sessions || [];
        const SEUIL_SIGNAL = 30, PART_SIGNAL = 0.6;           // signal seulement : ne refuse RIEN
        const vide    = inSess.length === 0 && exSess.length > 0;
        const retreci = exSess.length >= SEUIL_SIGNAL && inSess.length < exSess.length * PART_SIGNAL;
        if (vide || retreci) {
          if (body.histTronque === true) {
            /* 🔔 M-02 · S3 — L'APPAREIL S'EST DÉCLARÉ TRONQUÉ (son stockage local a saturé, `S.histTronque`) : un envoi plus court que la base est ATTENDU, ce n'est pas une anomalie. Une ligne
               de journal suffit (sans adresse) ; rien n'est écrit dans `HIST_SHRINK`, donc la carte Admin n'alerte pas pour un cas normal. Sans cette déclaration, rien ne change. */
            Logger.log('[FT sessions] appareil à historique tronqué (déclaré) : ' + inSess.length + ' reçues contre ' + exSess.length + ' en base — fusion faite, rien de retiré');
          } else {
            Logger.log('[FT sessions] envoi plus court que la base : ' + inSess.length + ' reçues contre ' +
                       exSess.length + ' en base — aucune séance retirée, les neuves sont ajoutées');
            _logHistShrink_(email, inSess.length, exSess.length);
          }
        }
        existing.sessions = _sessFusion_(exSess, inSess).liste;
      }
    }
    /* 🗑️ F2-B — registre des suppressions voulues : fusion, puis retrait des séances supprimées APRÈS l'union ci-dessus (voir `_sessSupprFusion_`). Un champ absent, vide ou illisible ne change rien. */
    {
      const regAvant = Array.isArray(existing.sessSupprimees) ? existing.sessSupprimees : [];
      if (body.sessSupprimees !== undefined && body.sessSupprimees !== null && !Array.isArray(body.sessSupprimees)) {
        Logger.log('[FT sessSupprimees] registre reçu invalide (' + typeof body.sessSupprimees + ') : ignoré, registre et séances de la base inchangés');
      }
      const fus = _sessSupprFusion_(regAvant, Array.isArray(body.sessSupprimees) ? body.sessSupprimees : []);
      if (fus.liste.length || regAvant.length) existing.sessSupprimees = fus.liste;
      _supprRetenues = fus.liste.length; _supprRefusees = fus.refusees;
      if (fus.refusees) Logger.log('[FT sessSupprimees] borne atteinte : ' + fus.refusees + ' identité(s) neuve(s) non enregistrée(s), aucune entrée purgée');
      const app = _sessSupprAppliquer_(existing.sessions, fus.liste);
      if (app.retirees) { existing.sessions = app.liste; _supprRetirees = app.retirees; }
    }
    if (body.prs !== undefined) {
      const inPrs = Object.keys(body.prs||{}).length, exPrs = Object.keys(existing.prs||{}).length;
      if (inPrs === 0 && exPrs > 0) {
        Logger.log('[FT GARDE-FOU prs] refusé : ' + exPrs + ' PRs conservés');
      } else { existing.prs = body.prs; }
    }
    if (body.programmes !== undefined) {
      const inProg = body.programmes || [], exProg = existing.programmes || [];
      if (inProg.length === 0 && exProg.length > 0) {
        Logger.log('[FT GARDE-FOU programmes] refusé : ' + exProg.length + ' programmes conservés');
      } else { existing.programmes = inProg; }
    }
    if (body.weightLog !== undefined) {
      const inWL = body.weightLog || [], exWL = existing.weightLog || [];
      if (inWL.length === 0 && exWL.length > 0) {
        Logger.log('[FT GARDE-FOU weightLog] refusé : ' + exWL.length + ' entrées conservées');
      } else { existing.weightLog = inWL; }
    }
    if (body.sleepLog !== undefined) {
      const inSL = body.sleepLog || [], exSL = existing.sleepLog || [];
      if (inSL.length === 0 && exSL.length > 0) {
        Logger.log('[FT GARDE-FOU sleepLog] refusé : ' + exSL.length + ' entrées conservées');
      } else { existing.sleepLog = inSL; }
    }
    if (body.dayStateLog !== undefined) {
      const inDL = body.dayStateLog || [], exDL = existing.dayStateLog || [];
      if (inDL.length === 0 && exDL.length > 0) {
        Logger.log('[FT GARDE-FOU dayStateLog] refusé : ' + exDL.length + ' entrées conservées');
      } else { existing.dayStateLog = inDL; }
    }
    /* 🎯🎯 ft-v1092 — `goalLog` ÉTAIT CASSÉ DES DEUX CÔTÉS, et c'est la panne que ft-v1010
       disait avoir réparée. Le commentaire de `setup.js` l'annonce noir sur blanc : « sans ça,
       changer de téléphone perdrait l'histoire de l'objectif (R4) ». Mesuré : elle la perd.
       ① ICI, rien ne l'écrivait — `data.goalLog` était donc toujours vide, et les deux réponses
          de `loadProfile` renvoyaient un `[]` constant.
       ② Et côté app, la restauration le lisait dans `raw.profile` alors que la réponse le met
          à la RACINE (corrigé dans `setup.js` : ses voisins `cycle`/`programmes`/`exSwaps`
          montraient déjà la bonne forme — R8).
       ⛔ Garde-fou identique à `weightLog`/`sessions` : un journal VIDE n'écrase jamais un
       journal rempli. Un historique ne rétrécit pas tout seul ; s'il arrive vide, c'est un
       appareil qui n'a pas encore restauré, pas une décision de la personne. */
    if (body.goalLog !== undefined) {
      const inGL = body.goalLog || [], exGL = existing.goalLog || [];
      if (inGL.length === 0 && exGL.length > 0) {
        Logger.log('[FT GARDE-FOU goalLog] refusé : ' + exGL.length + ' entrées conservées');
      } else { existing.goalLog = inGL; }
    }
    /* 📏☁️ ft-v1140 — LES MENSURATIONS ET LES SÉANCES MANQUÉES N'ÉTAIENT NULLE PART ICI.
       Mesuré en construisant l'inventaire des données (`tools/donnees.py`) : `mensLog` avait
       **ZÉRO occurrence dans ce fichier**. Le journal des mensurations est né le 04/09, la
       carte du ratio poids/centimètres le 05/09 — et rien de tout ça ne survivait à un
       changement de téléphone. C'est la **règle d'or #3** appliquée ailleurs qu'à une séance.
       ⛔ Garde-fou identique à `goalLog`/`weightLog` juste au-dessus, et pour la même raison :
       *un historique ne rétrécit pas tout seul.* Un journal VIDE qui arrive vient d'un appareil
       qui n'a pas encore restauré, jamais d'une décision de la personne — il n'écrase rien. */
    if (body.mensLog !== undefined) {
      const inML = body.mensLog || [], exML = existing.mensLog || [];
      if (inML.length === 0 && exML.length > 0) {
        Logger.log('[FT GARDE-FOU mensLog] refusé : ' + exML.length + ' mesures conservées');
      } else { existing.mensLog = inML; }
    }
    if (body.missedLog !== undefined) {
      const inMI = body.missedLog || [], exMI = existing.missedLog || [];
      if (inMI.length === 0 && exMI.length > 0) {
        Logger.log('[FT GARDE-FOU missedLog] refusé : ' + exMI.length + ' entrées conservées');
      } else { existing.missedLog = inMI; }
    }
    /* 📊 ft-v1141 — L'HISTORIQUE DU BANC D'ESSAI. Michel : « il faudrait créer un historique
       des benchmark ». Il existait en localStorage seulement — donc il disparaissait au premier
       changement de téléphone, exactement comme `mensLog` le matin même.
       ⛔ Garde-fou identique : un journal VIDE n'écrase jamais un journal rempli. */
    if (body.evalPasses !== undefined) {
      const inEP = body.evalPasses || [], exEP = existing.evalPasses || [];
      if (inEP.length === 0 && exEP.length > 0) {
        Logger.log('[FT GARDE-FOU evalPasses] refusé : ' + exEP.length + ' passes conservées');
      } else { existing.evalPasses = inEP; }
    }
    /* ⚠️ `evalHist` est un OBJET (une clé par scénario), pas une liste : on compte ses CLÉS.
       Un `.length` sur un objet vaut `undefined`, et la comparaison serait toujours fausse —
       le garde-fou aurait l'air posé sans jamais rien protéger. */
    if (body.evalHist !== undefined) {
      const inEH = body.evalHist || {}, exEH = existing.evalHist || {};
      if (Object.keys(inEH).length === 0 && Object.keys(exEH).length > 0) {
        Logger.log('[FT GARDE-FOU evalHist] refusé : ' + Object.keys(exEH).length + ' scénarios conservés');
      } else { existing.evalHist = inEH; }
    }
    if (body.exRestPref !== undefined) existing.exRestPref = body.exRestPref;
    if (body.exSwaps !== undefined) existing.exSwaps = body.exSwaps;
    if (body.cycle      !== undefined) existing.cycle      = body.cycle; // null intentionnel OK
    existing.email     = email;
    existing.updatedAt = new Date().toISOString();

    saveUserData_(email, existing);
    // ⚙️ NUT-SYNC-01 FINAL : l'écriture durable est faite → le verrou n'a plus rien à protéger (voir plus haut). `verrou = null` : le `finally` ne le rend pas deux fois.
    lockMs = _nutVerrouRendre_(verrou, 'saveProfile'); verrou = null;   // libération anticipée ET durée mesurée (NUT-SYNC-02 phase A)
    _mirrorUserToSheet_(email, existing); // best-effort, silencieux

    // Email de bienvenue pour les nouveaux utilisateurs
    if (body.welcome && isNewUser) {
      try {
        const prenom = profile.name || 'Athlète';
        MailApp.sendEmail(
          email,
          '🏋️ Bienvenue sur Force Tracker !',
          'Bonjour ' + prenom + ' !\n\n' +
          'Ton compte Force Tracker a bien été créé.\n\n' +
          '📧 Ton email de connexion : ' + email + '\n\n' +
          'Conserve cet email — il te permettra de restaurer toutes tes données ' +
          '(séances, records, profil) si tu réinstalles l\'application.\n\n' +
          'Bonne séance ! 💪\n\n' +
          '— L\'équipe Force Tracker\n' +
          'forcetracker.app@gmail.com'
        );
      } catch(mailErr) {}
    }

    if (nutEchec) {
      /* Réessayable : NUT_INTERNE (une erreur du serveur, qui peut passer) et NUT_SUSPENDU (suspension voulue, levée par l'admin). PAS réessayable : NUT_CLIENT_INCOMPATIBLE (renvoyer la même chose ne change rien — il faut mettre l'application à jour) ; et tout code nommé non listé ici. */
      return _saveProfileRep_({status:'nut_refuse', ok:false, code:nutEchec.code, message:'Synchronisation Nutrition impossible.',
                    retryable:(nutEchec.code === 'NUT_INTERNE' || nutEchec.code === 'NUT_SUSPENDU'), profilEnregistre:true, details:nutEchec.details, lockMs:lockMs}, _requestId);
    }
    if (nutSortie && nutSortie.refus) {
      return _saveProfileRep_({status:'nut_refuse', ok:false, code:'NUT_ZONE_DRIVE', message:'Synchronisation Nutrition incomplète.', retryable:true,
                    profilEnregistre:true, details:{liste:nutSortie.refus}, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0), lockMs:lockMs}, _requestId);
    }
    return _saveProfileRep_({status:'ok', ok:true, serverRevision:(Number.isSafeInteger(profile.nutRev) ? profile.nutRev : 0),
                  nut:(nutSortie ? nutSortie.nut : null), lockMs:lockMs,
                  sessSupprimeesRetenues:_supprRetenues, sessSupprimeesRetirees:_supprRetirees, sessSupprimeesRefusees:_supprRefusees}, _requestId);
  } catch(err) {
    /* NUT-SYNC-02 phase A : cette erreur était SILENCIEUSE (l'app de production, en `no-cors`, ne lit rien ; Apps Script compte l'exécution comme réussie). Une ligne de journal, sans donnée ni adresse, pour qu'elle se voie. */
    Logger.log('[FT saveProfile] ERREUR : ' + String(err && err.message || err).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 160));
    /* M-19 (C10) : une identité SUPPRIMÉE n'est jamais recréée en silence — réponse nommée, NON réessayable, aucune écriture (levée avant toute écriture par `saveUserData_`). */
    if (err && err.message === 'ACCOUNT_DELETED') return _saveProfileRep_({status:'error', ok:false, code:'ACCOUNT_DELETED', retryable:false, error:'ACCOUNT_DELETED'}, _requestId);
    /* M-02 · S2 : la réponse porte maintenant le `requestId` (voir plus haut) et un message SANS adresse — la même expression que le journal juste au-dessus. */
    return _saveProfileRep_({status:'error', ok:false, code:'SERVER_ERROR', retryable:true,
                             error: String(err && err.message || err).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 160)}, _requestId);
  } finally {
    if (verrou) _nutVerrouRendre_(verrou, 'saveProfile');
  }
}

// ───────────────────────────────────────────────────────────
/* 📇 LA LIGNE PORTE ENFIN SON EMAIL (ft-v1018) — Michel, en cherchant à se servir du
   classeur : les séances de TOUS les testeurs s'empilaient dans le même onglet `Sessions`
   sans le moindre identifiant. Le classeur existe pour être lu (c'est le « suivi Excel » du
   tout début du projet) et il ne pouvait pas l'être : impossible de savoir qui est qui,
   donc impossible de filtrer, de trier ou de comparer quoi que ce soit.

   ⛔⛔ LA COLONNE EST AJOUTÉE À LA FIN, JAMAIS AU DÉBUT. L'onglet contient déjà des milliers
   de lignes sur 11 colonnes : insérer une colonne en tête décalerait TOUT l'historique d'un
   cran, et un tableur ne le signale pas — il affiche juste des chiffres dans la mauvaise
   colonne. Les anciennes lignes gardent donc une 12ᵉ cellule vide, ce qui est la vérité :
   on ne sait pas de qui elles viennent, et on ne l'invente pas (R29).

   ⛔ L'EN-TÊTE EST RÉPARÉ SI BESOIN, PAS SUPPOSÉ. L'onglet existant a été créé avec 11
   colonnes : si on se contentait d'écrire 12 valeurs, la colonne L n'aurait pas de titre et
   personne ne saurait ce qu'elle contient. On le lit, et on ne l'écrit que s'il manque. */
function handleLogSession_(body) {
  try {
    const rows = body.rows || [];
    if (!rows.length) return json_({status:'ok', count:0});

    const EN_TETE = ['date','exercise','set_num','type','kg','reps','volume','rm1','bw','gender','age','email'];
    const ss = _getSheet_();
    let sheet = ss.getSheetByName('Sessions');
    if (!sheet) {
      sheet = ss.insertSheet('Sessions');
      sheet.appendRow(EN_TETE);
    } else {
      // Onglet déjà là : on ajoute le titre de la colonne `email` s'il n'y est pas encore.
      const nCol = sheet.getLastColumn();
      const head = nCol > 0 ? sheet.getRange(1, 1, 1, nCol).getValues()[0] : [];
      /* Onglet présent mais VIDE (créé à la main, ou vidé) : on pose l'en-tête complet.
         Sinon on écrirait « email » en colonne 12 avec onze colonnes sans titre. */
      if (!nCol) sheet.appendRow(EN_TETE);
      else if (head.indexOf('email') < 0) sheet.getRange(1, nCol + 1).setValue('email');
    }

    /* L'email vient de l'ENVELOPPE : l'app ne le répète pas sur chaque série (R2), c'est ici
       qu'il s'étale sur les lignes, parce qu'un tableur en a besoin colonne par colonne.
       ⛔ Vide s'il est absent — une ligne anonyme reste anonyme, on ne devine pas. */
    const email = String(body.email || '').toLowerCase().trim().substring(0, 120);

    /* ⛔⛔ UNE SEULE ÉCRITURE, PAS UNE PAR SÉRIE (31/08/2026 — la séance de Michel qui ne
       partait pas, même en wifi). `appendRow` est un ALLER-RETOUR COMPLET vers le classeur :
       une séance de 25 séries en faisait 25, et c'est le SEUL endroit de ce fichier dont la
       durée grandit avec la taille des données. Le téléphone, lui, abandonne à 8 secondes.
       ⚠️⚠️ ET L'ABANDON DU TÉLÉPHONE N'ARRÊTE PAS CE SCRIPT : les lignes s'écrivaient quand
       même. La séance restait donc marquée « non synchronisée », et CHAQUE nouvel essai
       re-collait les mêmes lignes dans l'onglet. *Un délai dépassé n'est pas un échec — c'est
       une réponse qu'on n'a pas attendue.*
       ⛔ Les lignes partent en BLOC, à la suite de la dernière : le nombre d'écritures ne
       dépend plus du nombre de séries (1 séance = 1 écriture, qu'elle fasse 3 ou 60 séries). */
    const matrice = rows.map(r => _safeRow_([
      r.date, r.exercise, r.set_num, r.type,
      r.kg, r.reps, r.volume, r.rm1,
      r.bw, r.gender, r.age, email
    ]));
    sheet.getRange(sheet.getLastRow() + 1, 1, matrice.length, EN_TETE.length)
         .setValues(matrice);

    return json_({status:'ok', count: rows.length});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
// Codes Premium : PREMIUM_CODES = "CODE1,CODE2,..." → accès indéfini
function handleValidateCode_(body) {
  try {
    const code = (body.code || '').trim().toUpperCase();
    if (!code) return json_({status:'error', error:'Code requis'});

    // Anti-brute-force : plafonne les essais/jour (un code payant ne se teste pas 1000×).
    // ~40/jour = large pour de vrais utilisateurs, rend le forçage d'un code infaisable.
    if (_dailyCounterBlock_('validate_code_quota', 40)) return json_({status:'error', error:'trop d\'essais, réessaie demain'});

    const raw = PropertiesService.getScriptProperties().getProperty('PREMIUM_CODES') || '';
    const codes = raw.split(',').map(c => c.trim().toUpperCase()).filter(Boolean);

    if (codes.includes(code)) {
      // Enregistrer l'email dans la whitelist indéfinie
      const email = (body.email || '').toLowerCase().trim();
      if (email) {
        const props = PropertiesService.getScriptProperties();
        const existing = (props.getProperty('PREMIUM_EMAILS') || '')
          .split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
        if (!existing.includes(email)) {
          existing.push(email);
          props.setProperty('PREMIUM_EMAILS', existing.join(','));
        }
      }
      return json_({status:'ok', type:'lifetime'});
    }
    return json_({status:'invalid'});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ── Confirmation d'email (soft) : envoi d'un code à 6 chiffres par email ──
// Ne bloque JAMAIS l'inscription : c'est un bonus de sécurité (vérifie que l'email
// est réel/possédé -> évite qu'une faute de frappe fasse perdre la sauvegarde cloud).
/* ⭐ SECONDE PREUVE DE BOOTSTRAP : le code perso. Michel l'a explicitement prévue —
   « compte avec code : preuve correcte → token émis ». Ce n'est PAS une seconde porte de
   RÉCUPÉRATION (il n'en veut qu'une, la vérification e-mail) : c'est la preuve que le compte
   possède déjà, et elle évite d'imposer un aller-retour e-mail à qui s'est déjà protégé.
   ⛔ FAIL-CLOSED : sans code posé sur le compte, aucun jeton — sinon ce serait « e-mail seul
   → jeton », c'est-à-dire exactement l'option C interdite. */
function handleIssueTokenByCode_(body) {
  try {
    var email = String((body.email || '')).trim().toLowerCase();
    if (!email) return json_({status:'error', error:'email'});
    var a = _authCheck_(email, body.authCode);
    if (a.locked || a.indeterminate) return json_(_authRefus_(a));    // verrouillé / indisponible : jamais « pas de code », jamais un jeton
    if (!a.opted) return json_({status:'error', error:'no_code'});   // aucune preuve disponible
    if (!a.ok)    return json_(_authRefus_(a));
    return json_({status:'ok', token:_jetonPoser_(email, String(body.appareil || ''))});
  } catch (err) { return json_({status:'error', error:'issue'}); }
}

/* Révocation. ⛔ Il faut PRÉSENTER le jeton pour le révoquer : on ne révoque pas celui d'un
   autre en connaissant son adresse — ce serait rouvrir la faille par la sortie. */
function handleRevokeToken_(body) {
  try {
    var j = _jetonIdentite_(body.token);
    if (!j.ok) return json_({status:'error', error:'token'});
    return json_({status: _jetonRevoquer_(body.token) ? 'ok' : 'error'});
  } catch (err) { return json_({status:'error', error:'revoke'}); }
}

/* ⭐⭐ CE QUE LE WORKER APPELLE — la seule chose qui l'autorise à dépenser de l'IA.
   Il envoie un jeton, il reçoit une identité, un état Premium et un verdict de quota.
   ⛔ Le quota est décompté sur l'e-mail DU JETON, jamais sur celui du payload : c'est ici
   que « jeton A + e-mail B → quota A » devient vrai.

   ⭐⭐ ET CETTE ROUTE LIT LE QUOTA, ELLE NE LE CONSOMME PLUS (18/09/2026). Elle appelait
   `_aiQuotaBlock_`, qui ÉCRIT — si bien qu'un appel IA consommait DEUX unités : une ici, une
   dans `aiCount`. Elle emploie désormais `_aiQuotaEtat_`, qui n'écrit rien.
   👉 Elle répond toujours `blocked` et `scope` au Worker : on a supprimé une consommation
   en trop, pas un refus. *Supprimer le double comptage en supprimant le verdict aurait
   remplacé un plafond deux fois trop bas par un plafond inexistant.*
   ⭐ Effet de bord voulu : un appel **refusé** (429) ne consomme plus rien. */
function handleAuthIdentity_(body) {
  try {
    var j = _jetonIdentite_(body.token);
    if (!j.ok) return json_({status:'error', error:'token', raison:j.raison});
    var q = _aiQuotaEtat_(j.email);
    return json_({status:'ok', email:j.email, premium:getPremiumStatus_(j.email).premium,
                  blocked:!!q.blocked, scope:q.scope || ''});
  } catch (err) { return json_({status:'error', error:'auth'}); }
}

/* Mesure de la transition (option B) — trois compteurs, aucune adresse. Route ADMIN. */
function handleMigStats_(body) {
  if (!_checkIdeesTok_(body.token_admin)) return json_({status:'error', error:'token'});
  var sp = PropertiesService.getScriptProperties();
  var m = {}; try { m = JSON.parse(sp.getProperty('mig_stats') || '{}'); } catch (e) {}
  var n = 0;
  try { Object.keys(sp.getProperties()).forEach(function(k){ if (k.indexOf(_JET_PREFIXE_) === 0) n++; }); } catch (e2) {}
  return json_({status:'ok', jour:m.date || '', avecJeton:m.avec || 0, sansJeton:m.sans || 0,
                jetonsEnRegistre:n, ferme:_MIG_FERME_});
}

/* ═══════════════════════════════════════════════════════════════════════════════════════
   📊 NUT-INVENTAIRE — COMPTAGE EN LECTURE SEULE DES JOURNAUX NUTRITION (22/10/2026, corrigé le même jour)
   Branche isolée claude/nut-inventaire-lecture-seule. ⛔ NE PAS DÉPLOYER sans l'accord de Michel.
   Routes ADMIN (jeton IDEES_TOKEN2), servies EN TÊTE de doPost, avant ensurePremiumEmails_ (qui
   peut écrire) : la lecture seule vaut depuis l'entrée HTTP, pas seulement dans le handler.
   ⛔⛔ LECTURE SEULE : uniquement getKeys / getProperty / DriveApp getFolderById, getFoldersByName,
      getFiles, getBlob. Aucun setProperty, deleteProperty, createFile, setContent, setTrashed,
      aucun envoi de courriel, aucune écriture de classeur, aucun appel réseau, aucun Logger.
   ⛔⛔ AUCUNE DONNÉE PERSONNELLE EN SORTIE : jamais d'e-mail, de nom d'aliment, de contenu de repas.
      Les e-mails servent de clé EN MÉMOIRE pour comparer les sources, ils ne sortent jamais. En cas
      d'erreur, un CODE fixe, jamais le message (un message d'erreur peut citer la donnée lue).
   ⚠️ Échelle : parcourt tous les comptes en une exécution (volume actuel faible). */
function _nutPourChaqueCompte_(sp, fn) {
  var keys = sp.getKeys();
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k.indexOf('u_') !== 0) continue;             // uniquement les comptes utilisateurs
    var data = null;
    try { data = JSON.parse(_unpackUser_(sp.getProperty(k))); } catch (e) { data = null; }
    if (!data || typeof data !== 'object') { fn(k.slice(2), null, null); continue; }
    var prof = data.profile || {};
    /* M-05 (06/12/2026) : un 4ᵉ argument — ce qui EXPLIQUE une ligne absente du journal actif : le registre des suppressions volontaires (`foodSupprimes`) et la zone de récupération
       (`recupNut.foodLog`). Lecture seule, en mémoire ; les appelants qui n'ont pas besoin de ce 4ᵉ argument l'ignorent. */
    fn(k.slice(2), Array.isArray(prof.foodLog) ? prof.foodLog : [], Array.isArray(prof.savedFoods) ? prof.savedFoods : [],
       { supprimes: Array.isArray(prof.foodSupprimes) ? prof.foodSupprimes : [], zone: (data.recupNut && Array.isArray(data.recupNut.foodLog)) ? data.recupNut.foodLog : [] });
  }
}
/* Les DEUX clés d'une ligne pour comparer les sources : son id (s'il est valide) ET son empreinte
   (tous les champs sauf l'id, triés : la même forme que _empreinteFood dans state.js).
   ⚠️ Pourquoi pas l'id seul : une ANCIENNE ligne reçoit un id ALÉATOIRE à chaque chargement de l'app,
   écrit seulement au premier enregistrement (mesuré dans Chromium le 22/10). Le même repas peut donc
   porter un id différent dans chaque sauvegarde et au serveur ; par l'id seul, il serait compté absent
   (et une fois par sauvegarde). Pourquoi pas l'empreinte seule : un repas MODIFIÉ garde son id.
   ⛔ Restent EN MÉMOIRE : jamais rendues ni journalisées. */
function _nutIdLigne_(e) {
  return (e && typeof e.id === 'string' && e.id.length >= 8) ? e.id : null;
}
function _nutEmpreinte_(e) {
  /* NUT-SYNC-01 FINAL : `rev` (révision) et `modifiedAt` (horodatage) sont posés par le SERVEUR sur la ligne — ils ne décrivent pas le repas. Ignorés AU NIVEAU DE LA LIGNE seulement
     (`haut`) : sans cela, deux copies du même repas ne se reconnaîtraient plus dès qu'une seule a reçu sa révision. */
  function tri(v, haut) {
    if (Array.isArray(v)) return v.map(function(x) { return tri(x, false); });
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).filter(function(k) { return k !== 'id' && !(haut && (k === 'rev' || k === 'modifiedAt')); }).sort().forEach(function(k) { o[k] = tri(v[k], false); });
      return o;
    }
    return v;
  }
  try { return JSON.stringify(tri(e, true)); } catch (x) { return 'illisible:' + Math.random(); }  // jamais égale : comptée, pas cachée
}
/* Les deux clés d'une ligne, calculées UNE fois (l'empreinte coûte : on la lit dans chaque sauvegarde). */
function _nutCles_(e) { return { id: _nutIdLigne_(e), emp: _nutEmpreinte_(e) }; }
/* Un ensemble de lignes vu par ses deux clés : `ajoute(c)` l'enregistre, `vu(c)` est vrai si l'id OU l'empreinte y est. */
function _nutEnsemble_() {
  var ids = Object.create(null), emps = Object.create(null);
  return {
    vu: function(c) { return !!((c.id && ids[c.id]) || emps[c.emp]); },
    ajoute: function(c) { if (c.id) ids[c.id] = 1; emps[c.emp] = 1; }
  };
}

function handleNutInventory_(body) {
  if (!_checkIdeesTok_(body && body.token)) return json_({status:'error', error:'token'});
  try {
    var sp = PropertiesService.getScriptProperties();
    var comptes = 0, avecFoodLog = 0, avecSavedFoods = 0, entreesTotal = 0, entreesValides = 0;
    var sansDate = 0, sansId = 0, auPlafond = 0, datesAberrantes = 0, jsonIllisible = 0, videMaisSaved = 0, idsEnDouble = 0;
    var jours = Object.create(null), annee = Object.create(null);
    var minD = null, maxD = null;
    var buckets = {'0':0, '1-10':0, '11-50':0, '51-200':0, '201-1000':0, '1001-7999':0, '8000+':0};
    var RE = /^\d{4}-\d{2}-\d{2}$/;
    var auj = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Europe/Paris', 'yyyy-MM-dd');
    _nutPourChaqueCompte_(sp, function(email, fl, sf) {
      comptes++;
      if (fl === null) { jsonIllisible++; return; }
      if (sf.length > 0) avecSavedFoods++;
      var n = fl.length;
      if (n === 0) buckets['0']++;
      else if (n <= 10) buckets['1-10']++;
      else if (n <= 50) buckets['11-50']++;
      else if (n <= 200) buckets['51-200']++;
      else if (n <= 1000) buckets['201-1000']++;
      else if (n < 8000) buckets['1001-7999']++;
      else buckets['8000+']++;
      if (n === 0) { if (sf.length > 0) videMaisSaved++; return; }
      avecFoodLog++;
      if (n >= 8000) auPlafond++;                    // peut avoir été tronqué à l'envoi (cap client 8000)
      var vus = Object.create(null);
      for (var j = 0; j < n; j++) {
        var en = fl[j] || {}; entreesTotal++;
        var d = String(en.date || '');
        var okDate = RE.test(d);
        if (!okDate) { sansDate++; }
        else if (d < '2026-06-01' || d > auj) { datesAberrantes++; }  // avant la naissance du produit, ou futur
        else { jours[d] = 1; if (!minD || d < minD) minD = d; if (!maxD || d > maxD) maxD = d;
               var an = d.slice(0,4); annee[an] = (annee[an] || 0) + 1; }
        if (typeof en.id === 'string' && en.id.length >= 8) { if (vus[en.id]) idsEnDouble++; vus[en.id] = 1; }
        else sansId++;
        var aMacro = (en.kcal > 0) || (en.prot > 0) || (en.carbs > 0) || (en.fat > 0);
        if (okDate && aMacro) entreesValides++;      // "récupérable utilement" = date lisible + au moins une valeur
      }
    });
    return json_({status:'ok', genere:new Date().toISOString(),
      comptes:comptes, avecFoodLog:avecFoodLog, avecSavedFoods:avecSavedFoods,
      entreesTotal:entreesTotal, entreesValides:entreesValides,
      joursCouverts:Object.keys(jours).length, borneMin:minD, borneMax:maxD,
      entreesParAnnee:annee, histogrammeTailles:buckets,
      anomalies:{ sansDate:sansDate, sansId:sansId, idsEnDouble:idsEnDouble, foodLogVideAvecSavedFoods:videMaisSaved,
                  auPlafond8000:auPlafond, datesAberrantes:datesAberrantes, comptesJsonIllisible:jsonIllisible },
      note:'lecture seule - aucune donnee personnelle - cap envoi client 8000/compte (cf auPlafond8000)'});
  } catch (err) { return json_({status:'error', error:'nut_inventory'}); }
}

/* TOUTES les sauvegardes Drive (pas seulement la dernière) + comparaison ANONYME avec le serveur.
   LECTURE SEULE (règle d'or #18) : ne crée, ne modifie, ne met à la corbeille aucun fichier.
   ⛔ Une ligne présente dans une sauvegarde et absente du serveur est AMBIGUË : l'app ne garde
   aucune trace de suppression (removeFoodEntry = splice), donc on ne sait pas si la personne l'a
   supprimée ou si elle a été perdue (_pa_ remplace). Elle est COMPTÉE, jamais restaurée d'office.
   ⏱️ BUDGET DE TEMPS : le dossier n'est jamais purgé (une sauvegarde par nuit depuis fin juin, chacune
   avec tous les comptes) et une exécution Apps Script s'arrête à 6 min. Passé 4 min 30, on cesse de
   lire (les plus anciennes restent) et on le DIT (arretParLeTemps, fichiersNonLus) : une couverture
   partielle déclarée, jamais une erreur muette ni une couverture partielle silencieuse. */
var NUT_AUDIT_BUDGET_MS_ = 270000;
function handleNutBackupAudit_(body) {
  if (!_checkIdeesTok_(body && body.token)) return json_({status:'error', error:'token'});
  try {
    var t0 = Date.now();
    var sp = PropertiesService.getScriptProperties();
    var max = Math.max(1, Math.min(parseInt(body && body.max, 10) || 400, 2000));
    var folder = null, id = sp.getProperty('ft_backup_drive_folder_id');
    if (id) { try { folder = DriveApp.getFolderById(id); } catch (e) {} }
    if (!folder) {                                   // LECTURE : on cherche, on ne crée PAS (≠ _getDriveBackupFolder_)
      var it0 = DriveApp.getFoldersByName('ForceTracker-Backups');
      if (it0.hasNext()) folder = it0.next();
    }
    if (!folder) return json_({status:'ok', dossierTrouve:false,
      note:'dossier ForceTracker-Backups introuvable - la sauvegarde nocturne n a peut-etre jamais tourne'});
    var liste = [], it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next(), nm = f.getName();
      if (nm.indexOf('backup-') !== 0) continue;
      liste.push({ f: f, nom: nm, t: f.getLastUpdated().getTime() });
    }
    liste.sort(function(a, b) { return b.t - a.t; });            // du plus récent au plus ancien
    var lus = liste.slice(0, max);
    // État serveur actuel, par compte (EN MÉMOIRE seulement).
    var serveur = Object.create(null), suppDeclarees = 0;
    _nutPourChaqueCompte_(sp, function(email, fl, sf, ex) {
      if (fl === null) return;
      var s = _nutEnsemble_(), cles = fl.map(_nutCles_); cles.forEach(s.ajoute);
      /* M-05 : ce qui explique une absence — les identités du registre des suppressions volontaires et les lignes gardées en zone de récupération. */
      var supp = Object.create(null), zone = _nutEnsemble_();
      ((ex && ex.supprimes) || []).forEach(function(e) { var i = (e && typeof e === 'object') ? e.i : e; if (typeof i === 'string' && i.length >= 8 && !supp[i]) { supp[i] = 1; suppDeclarees++; } });   // même seuil d'identité que `_nutIdLigne_`
      ((ex && ex.zone) || []).forEach(function(r) { if (r && r.l && typeof r.l === 'object') zone.ajoute(_nutCles_(r.l)); });
      serveur[String(email).toLowerCase().trim()] = { ens: s, cles: cles, supp: supp, zone: zone };
    });
    // Chaque sauvegarde : agrégats par fichier, union par compte, et lignes absentes du serveur
    // comptées UNE fois même si elles reviennent sous un autre id ou dans plusieurs sauvegardes (EN MÉMOIRE).
    var fichiers = [], union = Object.create(null), absentes = Object.create(null), arretTemps = false;
    for (var i = 0; i < lus.length; i++) {
      if (Date.now() - t0 > NUT_AUDIT_BUDGET_MS_) { arretTemps = true; break; }
      var x = lus[i];
      var r = { nom: x.nom, dateISO: new Date(x.t).toISOString(), octets: x.f.getSize(),
                lisible: false, comptes: 0, avecFoodLog: 0, entrees: 0 };
      try {
        var obj = JSON.parse(x.f.getBlob().getDataAsString());
        var users = (obj && Array.isArray(obj.users)) ? obj.users : [];
        r.lisible = true; r.comptes = users.length;
        users.forEach(function(u) {
          var em = String((u && u.email) || '').toLowerCase().trim();
          var fl = (u && u.data && u.data.profile && Array.isArray(u.data.profile.foodLog)) ? u.data.profile.foodLog : [];
          if (fl.length) { r.avecFoodLog++; r.entrees += fl.length; }
          if (!em) return;
          var vu = union[em] || (union[em] = _nutEnsemble_()), sv = serveur[em];
          fl.forEach(function(e) {
            var c = _nutCles_(e);
            vu.ajoute(c);
            if (sv && sv.ens.vu(c)) return;                                   // présente au serveur (par l'id OU le contenu)
            var a = absentes[em] || (absentes[em] = { ens: _nutEnsemble_(), n: 0, supp: 0, zone: 0 });
            if (!a.ens.vu(c)) {                                               // une absente déjà comptée n'est pas recomptée
              a.n++;
              /* M-05 : UNE absence peut avoir une raison écrite. Dans l'ordre : ① son identité est au registre des suppressions volontaires du compte (la personne l'a supprimée) ;
                 ② elle est gardée en zone de récupération (retirée par un ancien client, une modification, un conflit) ; ③ sinon elle reste INEXPLIQUÉE (le cas des 11 lignes NUT-D098). */
              if (sv && c.id && sv.supp[c.id]) a.supp++;
              else if (sv && sv.zone.vu(c)) a.zone++;
            }
            a.ens.ajoute(c);
          });
        });
      } catch (e) { r.lisible = false; }
      fichiers.push(r);
    }
    var cmp = { comptesServeur: Object.keys(serveur).length, comptesDansSauvegardes: Object.keys(union).length,
                comptesSeulementDansSauvegardes: 0, comptesAvecLignesAbsentesDuServeur: 0,
                lignesDansSauvegardesAbsentesDuServeur: 0, lignesServeurAbsentesDesSauvegardes: 0,
                /* M-05 : le total ci-dessus se DÉCOMPOSE en trois (supprimées volontairement + gardées en zone + inexpliquées = total). Seules les inexpliquées sont ambiguës. */
                lignesAbsentesSupprimeesVolontairement: 0, lignesAbsentesGardeesEnZone: 0, lignesAbsentesInexpliquees: 0, comptesAvecLignesInexpliquees: 0,
                suppressionsDeclarees: suppDeclarees };
    Object.keys(union).forEach(function(em) { if (!serveur[em]) cmp.comptesSeulementDansSauvegardes++; });
    Object.keys(absentes).forEach(function(em) {
      var ab = absentes[em];
      if (ab.n) {
        cmp.comptesAvecLignesAbsentesDuServeur++; cmp.lignesDansSauvegardesAbsentesDuServeur += ab.n;
        cmp.lignesAbsentesSupprimeesVolontairement += ab.supp; cmp.lignesAbsentesGardeesEnZone += ab.zone;
        var inexp = ab.n - ab.supp - ab.zone;
        cmp.lignesAbsentesInexpliquees += inexp; if (inexp > 0) cmp.comptesAvecLignesInexpliquees++;
      }
    });
    Object.keys(serveur).forEach(function(em) {
      var vu = union[em];
      serveur[em].cles.forEach(function(c) { if (!vu || !vu.vu(c)) cmp.lignesServeurAbsentesDesSauvegardes++; });
    });
    var d0 = liste.length ? new Date(liste[0].t) : null;
    return json_({status:'ok', dossierTrouve:true, nbFichiers:liste.length, fichiersLus:fichiers.length,
      fichiersNonLus:liste.length - fichiers.length, arretParLeTemps:arretTemps,
      dernierDateISO: d0 ? d0.toISOString() : null,
      ageJours: d0 ? Math.floor((Date.now() - d0.getTime()) / 86400000) : null,
      fichiersIllisibles: fichiers.filter(function(r) { return !r.lisible; }).length,
      fichiers:fichiers, comparaison:cmp,
      note:'lecture seule - aucune donnee personnelle - lignesDansSauvegardesAbsentesDuServeur = supprimees volontairement (registre) + gardees en zone de recuperation '
         + '+ INEXPLIQUEES ; seules les inexpliquees sont AMBIGUES (supprimees par une personne sur un ancien appareil OU perdues) - a revoir, jamais restaurees d office'});
  } catch (err) { return json_({status:'error', error:'nut_backup_audit'}); }
}

function handleSendConfirmCode_(body) {
  try {
    var email = (body.email || '').toString().trim().toLowerCase();
    if (!email || email.indexOf('@') < 0) return json_({status:'error', error:'email'});
    var sp = PropertiesService.getScriptProperties();
    var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }
    var now = Date.now();
    Object.keys(map).forEach(function(k){ if (map[k].exp < now) delete map[k]; }); // purge expirés
    var cur = map[email];
    if (cur && cur.sentAt && (now - cur.sentAt) < 60000) return json_({status:'ok', cooldown:true}); // anti-spam 60s par email
    // Plafond GLOBAL d'envois/jour : empêche le bombardement d'emails en changeant d'adresse
    // (protège la réputation + le quota du compte Gmail). ~80/jour = large pour de vrais inscrits.
    if (_dailyCounterBlock_('confirm_send_quota', 80)) return json_({status:'ok', capped:true});
    /* ⛔⛔ PLUS DE `Math.random()` ICI (S1, 16/09/2026). Tant que ce code ne servait qu'à
       confirmer une adresse, sa prévisibilité était bornée par les 5 essais et les 15 minutes.
       ⭐ Il est devenu **la porte d'entrée d'un jeton d'identité** : il fait donc désormais
       partie de la chaîne de sécurité, et Michel l'a tranché — *« pas de Math.random() dans la
       chaîne d'identité »*. `Utilities.getUuid()` est un UUID v4 de qualité cryptographique ;
       on en tire 32 bits, et le modulo 900000 laisse un biais de ~0,02 %, sans portée ici.
       ⚠️ Les quatre bornes existantes sont CONSERVÉES telles quelles — elles restent ce qui
       borne vraiment la force brute (5 essais · 15 min · 60 s · 80/jour). */
    var _uu = Utilities.getUuid().replace(/-/g, '');
    var code = '' + (100000 + (parseInt(_uu.slice(0, 8), 16) % 900000));
    map[email] = { code: code, exp: now + 15 * 60000, tries: 0, sentAt: now };
    sp.setProperty('pending_confirms', JSON.stringify(map));
    // GmailApp = scope gmail.send (déjà déclaré/autorisé) -> pas de nouvelle autorisation
    GmailApp.sendEmail(email, 'Force Tracker — ton code de confirmation : ' + code,
      'Ton code de confirmation Force Tracker : ' + code + ' (expire dans 15 minutes).',
      {
        name: 'Force Tracker',
        htmlBody: '<div style="font-family:Arial,Helvetica,sans-serif;max-width:440px;margin:auto;">' +
          '<h2 style="color:#FF2D55;margin-bottom:4px;">Force Tracker</h2>' +
          '<p>Salut 👋 Voici ton code pour confirmer ton adresse email :</p>' +
          '<p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#111;">' + code + '</p>' +
          '<p style="color:#555;">Entre ce code dans l\'appli pour vérifier ton email. Il expire dans 15 minutes.</p>' +
          '<p style="color:#999;font-size:12px;margin-top:18px;">Si tu n\'as pas demandé ça, ignore simplement ce message.</p>' +
          '</div>'
      });
    return json_({status:'ok'});
  } catch(err) {
    // Quota email atteint ou autre : on renvoie une erreur douce (l'inscription n'est jamais bloquée)
    return json_({status:'error', error:'send', detail: String(err)});
  }
}
/* 🔒 LE CODE EN ATTENTE SE LIT, SE MODIFIE ET SE RÉÉCRIT SOUS LE VERROU D'UTILISATEUR, AU MIEUX (03/12/2026 — défaut PRÉEXISTANT en production, MESURÉ le 03/12 : sans verrou, 20 essais faux simultanés sur un même code
   donnaient 16 · 13 · 19 réponses « invalid » sur le vrai serveur (la borne de 5 n'était pas tenue), et un même code valide était accepté par 2 à 10 appels simultanés au banc à fils d'exécution ; sous le verrou : exactement
   5 essais et 1 seul « ok », 60/60). ⛔ « AU MIEUX » EST VOULU ET ÉCRIT : la preuve par e-mail ne DÉPEND JAMAIS d'un verrou (B-F3VERROU-T16c : la récupération marche quand le verrou d'utilisateur est indisponible ; B-PA01 PA10 : une
   confirmation d'e-mail aboutit quand le verrou du script est tenu) — verrou non obtenu au bout de 10 s (au-delà de la file maximale de 30 exécutions simultanées de la plateforme) → elle s'exécute SANS lui, comme avant. On ne prend PAS
   le verrou du script : il porte déjà UNE prise par écrivain du compte (B-PA01 PA11) et fait attendre les sauvegardes de séances. */
function _confirmSerie_(fn) {
  var r = _authSerie_(fn, 10000);
  return r === _AUTH_SANS_VERROU_ ? fn() : r;
}
function handleVerifyConfirmCode_(body) {
  try {
    var email = (body.email || '').toString().trim().toLowerCase();
    var code  = (body.code  || '').toString().trim();
    if (!email || !code) return json_({status:'error', error:'params'});
    var sp = PropertiesService.getScriptProperties();
    var verdict = _confirmSerie_(function () {
      var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }
      var cur = map[email];
      if (!cur) return {status:'nocode'};
      var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };
      if (cur.exp < Date.now()) { delete map[email]; save(); return {status:'expired'}; }
      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }
      if (cur.code !== code)    { cur.tries++;       save(); return {status:'invalid'}; }
      delete map[email]; save();
      return null;   // la preuve est consommée : on continue
    });
    if (verdict) return json_(verdict);
    /* ⭐⭐ LA PREUVE EST CONSOMMÉE À CET INSTANT PRÉCIS, ET C'EST CE QUI REND LE BOOTSTRAP SÛR :
       le code vient d'être supprimé de la table juste au-dessus, donc il ne peut pas être
       rejoué pour obtenir un second jeton. ⛔ Et c'est le SEUL chemin sans code perso :
       jamais « e-mail seul → jeton » (option C, interdite par Michel). */
    var _jetonEmis = '';
    try { _jetonEmis = _jetonPoser_(email, String(body.appareil || '')); } catch (eJ) {}
    // Marque le profil comme vérifié (voyage via loadProfile)
    /* NUT-SYNC-02 phase A : relire-modifier-écrire le compte SOUS LE MÊME VERROU que `saveProfile`. Verrou occupé (ou compte inexistant) : le fait « e-mail vérifié » est posé dans `confirmed_` (lu par `handleAuthStatus_`) — le compte n'est pas touché. */
    var _hv = null;
    try {
      _hv = _nutVerrouPrendre_();
      var data = _hv ? loadUserData_(email) : null;
      if (data) { data.profile = data.profile || {}; data.profile.emailVerified = true; saveUserData_(email, data); }
      else { sp.setProperty('confirmed_' + email, new Date().toISOString().slice(0,10)); }
    } catch(e2) {} finally { _nutVerrouRendre_(_hv, 'verifyConfirmCode'); }
    return json_({status:'ok', token:_jetonEmis});
  } catch(err) {
    return json_({status:'error', error:'verify', detail: String(err)});
  }
}

// ── Activer / réinitialiser le code perso (protection opt-in) ─────────────────
// Exige un code de confirmation email VALIDE (prouve la possession de l'email →
// garantit la récupération). Couvre le 1er réglage ET le reset "code oublié".
function handleSetAccessCode_(body) {
  try {
    var email   = (body.email   || '').toString().trim().toLowerCase();
    var confirm = (body.code    || '').toString().trim();       // code 6 chiffres reçu par email
    var newCode = (body.newCode || '').toString().trim();       // code perso choisi
    if (!email || !confirm) return json_({status:'error', error:'params'});
    if (!body.remove && !/^\d{6}$/.test(newCode)) return json_({status:'error', error:'format'}); // F3 : un NOUVEAU code fait EXACTEMENT 6 chiffres (sauf désactivation) — vérifié AVANT le code e-mail (il n'est pas consommé) ; les anciens codes restent valides
    // 1) Vérifier le code email (même logique que verifyConfirmCode)
    var sp = PropertiesService.getScriptProperties();
    var verdict = _confirmSerie_(function () {
      var map = {}; try { map = JSON.parse(sp.getProperty('pending_confirms') || '{}'); } catch(e) { map = {}; }
      var cur = map[email];
      var save = function(){ sp.setProperty('pending_confirms', JSON.stringify(map)); };
      if (!cur)                 return {status:'nocode'};
      if (cur.exp < Date.now()) { delete map[email]; save(); return {status:'expired'}; }
      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }
      if (cur.code !== confirm) { cur.tries++;       save(); return {status:'invalid'}; }
      delete map[email]; save();
      return null;   // la preuve est consommée : on continue
    });
    if (verdict) return json_(verdict);
    // 2a) DÉSACTIVATION : email vérifié → on retire la protection
    if (body.remove) { sp.deleteProperty('auth_' + email); _authRazSerie_(email); return json_({status:'ok', removed:true}); }
    // 2b) Poser le code perso (salt$hash, jamais le code en clair) + marquer email vérifié
    var salt = Utilities.getUuid().replace(/-/g,'').slice(0,16);
    sp.setProperty('auth_' + email, salt + '$' + _sha256hex_(salt + '|' + newCode));
    _authRazSerie_(email);   // F3 : la preuve par e-mail est la VOIE DE RÉCUPÉRATION — elle défait un verrou (jamais le contraire : elle ne passe pas par `_authCheck_`)
    /* NUT-SYNC-02 phase A : même verrou que `saveProfile` pour relire-modifier-écrire le compte. Verrou occupé : le fait « e-mail vérifié » est posé dans `confirmed_` (le compte n'est pas touché). */
    var _hv = null;
    try {
      _hv = _nutVerrouPrendre_();
      if (!_hv) sp.setProperty('confirmed_' + email, new Date().toISOString().slice(0,10));
      else {
        var data = loadUserData_(email);
        if (data) { data.profile = data.profile || {}; data.profile.emailVerified = true; saveUserData_(email, data); }
      }
    } catch(e2) {} finally { _nutVerrouRendre_(_hv, 'setAccessCode'); }
    return json_({status:'ok'});
  } catch(err) {
    return json_({status:'error', error:'setcode', detail:String(err)});
  }
}
// L'app demande si un compte est protégé (aucun secret divulgué — juste un booléen).
/* ⌚ LA MONTRE ÉCRIT DIRECTEMENT DANS LE COMPTE (16/08/2026, ft-v880)
   Michel : *« j'aimerais que l'information arrive direct dans mon appli pour éviter de donner les
   csv, juste le cardio »*.

   ⭐ POURQUOI CETTE ROUTE EXISTE, ET POURQUOI ELLE EST SI SIMPLE : il n'y a AUCUN moyen pour une
   PWA de lire Apple Santé — iOS l'interdit, ce n'est pas un manque d'effort. Et les deux voies
   « officielles » sont fermées ou payantes, vérifié le 16/08 :
     · l'API Garmin Connect demande une entité légale, et le programme est suspendu ;
     · l'API Strava exige un abonnement Strava depuis juin 2026 pour accéder à… ses propres données.
   La 3ᵉ voie ne demande ni approbation, ni abonnement, ni application native : **le téléphone
   POUSSE lui-même**. Un raccourci iOS lit Santé (où Garmin écrit tout seul) et appelle cette
   route. Le serveur ne va rien CHERCHER : il REÇOIT. C'est ce qui rend la chose faisable ce soir.

   ⚠️ SÉCURITÉ : même vérification que partout ailleurs (`_authCheck_`). Un compte protégé par un
   code perso exige ce code — le raccourci le porte, et il vit sur le téléphone de la personne.
   ⚠️ ON NE TOUCHE À AUCUNE SÉANCE ICI. Cette route ne fait que DÉPOSER dans une boîte de
   réception ; c'est l'app qui proposera de rattacher, et c'est la personne qui valide (R29).
   Écrire dans les séances depuis un point d'entrée public serait la meilleure façon d'écraser une
   saisie manuelle sans que personne ne s'en aperçoive (règle d'or #3).
   ⚠️ ET LE RACCOURCI RENVERRA LES MÊMES ACTIVITÉS TOUS LES JOURS : la déduplication est donc
   obligatoire, pas un confort. La clé est l'instant de DÉBUT + le type. */
var HEALTH_MAX_   = 60;     // ce n'est pas une archive, juste de quoi rattacher
var HEALTH_JOURS_ = 45;     // au-delà, la séance est classée depuis longtemps
function handlePushHealth_(body) {
  var _hv = null;                                        // verrou du compte (NUT-SYNC-02 phase A), rendu par le `finally`
  try {
    /* ⭐⭐ S1 — même règle que `saveProfile` : le jeton décide, pas le payload. Les données
       de santé (bilans sanguins, bilans corporels, cycle, TRT) sont ce qu'il y a de plus
       sensible dans l'application — c'est le dernier endroit où un e-mail déclaré devait
       encore faire autorité. */
    var _id = _identitePourEcriture_(body);
    if (!_id.ok) return json_({status:'error', error:'token', mode:_id.mode, raison:_id.raison});
    var email = _id.email;
    if (!email) return json_({status:'error', error:'email required'});
    var a = _authCheck_(email, body.authCode, _id.mode === 'jeton');
    if (!a.ok) return json_(_authRefus_(a));
    /* NUT-SYNC-02 phase A : cet écrivain relisait puis réécrivait le compte ENTIER sans verrou — il pouvait effacer un `saveProfile` déjà accusé. Verrou → relire → modifier → écrire → rendre (le `finally` en bas). Occupé : réponse
       réessayable, RIEN n'est écrit. */
    _hv = _nutVerrouPrendre_();
    if (!_hv) return json_({status:'error', ok:false, code:'NUT_LOCK_BUSY', retryable:true});
    var data = loadUserData_(email);
    if (!data) return json_({status:'not_found'});

    /* ⚠️ ON ACCEPTE PLUSIEURS FORMES, ET C'EST LE POINT (ft-v881). Celui qui envoie n'est pas
       forcément programmable : une app d'export publie SON format, un raccourci publie le nôtre.
       Exiger une forme unique reviendrait à demander à la personne de fabriquer le JSON — c'est
       exactement ce qu'on veut lui éviter. Le serveur s'adapte, pas la personne. */
    /* ❤️ LA FRÉQUENCE CARDIAQUE AU REPOS — UNE VALEUR PAR JOUR (16/08/2026, ft-v884)
       Michel, en voyant la liste des types lisibles par Raccourcis : *« Fréquence cardiaque
       c'est pas bon ? »*. Pour son cardio, non — un rythme ne dit pas si c'était une marche ou
       un vélo. Mais la **FC AU REPOS**, si : c'est un marqueur de récupération reconnu, une
       seule valeur par jour, et surtout **Raccourcis sait la lire** — contrairement aux
       entraînements, qui ne sont pas dans la liste des échantillons.
       ⚠️ ELLE N'ENTRE DANS AUCUN CALCUL DE CALORIES, et Michel a insisté là-dessus le même
       soir : *« si la fréquence cardiaque pendant la séance c'est utile pour rajouter à nos
       affinages de calculs, je ne suis pas d'accord »*. Il a raison, et c'est mesuré : les
       calories d'un bracelet en résistance corrèlent à r = 0,10-0,34 contre calorimétrie
       indirecte. Cette valeur-ci sert à la RÉCUPÉRATION, jamais à l'énergie dépensée. */
    /* 😴🚶 SOMMEIL ET PAS — MÊME BOÎTE QUE LA FC AU REPOS (19/08/2026, ft-v916).
       Michel a comparé son sleepLog SAISI à son export Garmin sur 10 semaines : la saisie est
       bonne EN MOYENNE (+12 min), mais elle APLATIT ses mauvaises semaines — corrélation
       sommeil réel / erreur de saisie : r = -0,96. Sur la semaine du 6-12 août, Garmin disait
       5 h 38, l'app disait 6 h 43. Or `S.sleepLog` part dans le contexte de Milo : il sous-
       estimait donc la dette de récupération exactement les semaines où elle comptait (R4).
       ⭐ Vérifié AVANT de coder, pas supposé : Apple Santé écrit bien le sommeil ET les pas
       depuis Garmin Connect (capture de Michel, moyenne 7 j identique au CSV Garmin au chiffre
       près) — mais PAS la VFC (absente des réglages de synchronisation, sur son iPhone).
       ⚠️ `sleep` est en HEURES (comme `S.sleepLog[].hours`, R2 : même unité que l'existant),
       calculé par le raccourci — on ne transporte jamais le flux d'échantillons bruts, qui
       ferait exploser le stockage comme le 29/07 (réservoir plein à 102 %). Le téléphone fait
       le calcul, le serveur ne reçoit qu'un résultat.
       ⚠️ ELLE NE REMPLACE PAS `sleepLog` — elle vient à CÔTÉ, en comparaison (R29 : on affiche
       les deux, la personne choisit). Écraser une saisie manuelle depuis un point d'entrée
       public serait exactement l'erreur que la note de sécurité ci-dessus interdit déjà. */
    var _sleepH = Number(body.sleep != null ? body.sleep : (body.sleepHours != null ? body.sleepHours : NaN));
    var _steps  = Number(body.steps != null ? body.steps : NaN);
    var _rhr = Number(body.restingHr != null ? body.restingHr
             : (body.rhr != null ? body.rhr : (body.restingHeartRate && body.restingHeartRate.qty)));
    var _okRhr   = _rhr > 25 && _rhr < 130;                     // hors de ça, ce n'est pas une FC de repos
    var _okSleep = _sleepH > 0 && _sleepH < 16;                 // hors de ça, c'est une erreur d'unité
    var _okSteps = _steps >= 0 && _steps < 100000;
    var _entry = null;   // ⚠️ déclaré ici : la réponse plus bas le lit même si rien n'était valide
    if (_okRhr || _okSleep || _okSteps) {
      var _d = String(body.date || body.start || new Date().toISOString()).slice(0, 10);
      var daily = data.healthDaily || [];
      /* ⚠️⚠️ FUSION, PAS REMPLACEMENT (corrigé le 19/08 en ajoutant ces deux champs). L'ancienne
         version écrasait TOUTE l'entrée du jour à chaque appel — inoffensif tant qu'un seul
         champ (rhr) existait, mais un bug latent : un appel qui n'apporte que le sommeil aurait
         effacé la FC au repos déjà reçue le même jour, et réciproquement. Même famille que R2 —
         une même date, DEUX écritures possibles, doit fusionner, pas se disputer. */
      var _idx = -1;
      for (var _di = 0; _di < daily.length; _di++) { if (daily[_di] && daily[_di].date === _d) { _idx = _di; break; } }
      _entry = _idx >= 0 ? daily[_idx] : {date:_d};
      if (_okRhr)   _entry.rhr   = Math.round(_rhr);
      if (_okSleep) _entry.sleep = Math.round(_sleepH * 100) / 100;
      if (_okSteps) _entry.steps = Math.round(_steps);
      if (_idx >= 0) daily[_idx] = _entry; else daily.push(_entry);
      daily.sort(function(x, y){ return x.date < y.date ? 1 : -1; });
      data.healthDaily = daily.slice(0, 120);                   // ~4 mois, de quoi tenir une base
      saveUserData_(email, data);
    }

    var recues = body.activities || body.workouts
              || (body.data && (body.data.workouts || body.data.activities)) || [];
    /* ⚠️ UNE SEULE ACTIVITÉ, À PLAT, EST AUSSI ACCEPTÉE (16/08/2026, ft-v882).
       C'est ce qui divise par trois le travail dans un raccourci iOS : construire un TABLEAU y
       demande d'empiler dictionnaire + tableau + variable, alors qu'envoyer trois champs plats
       DANS la boucle « Répéter chaque élément » se fait en trois taps. On appelle une fois par
       activité au lieu d'une fois pour toutes — c'est un appel de plus, et une heure de moins
       à expliquer. *Le coût est pour le serveur, pas pour la personne* (règle d'or #10). */
    if (!recues.length && (body.start || body.startDate)) recues = [body];
    if (!recues.length) return json_({status:'ok', count:0, total:(data.healthInbox||[]).length,
                                      rhr:_okRhr?Math.round(_rhr):null,
                                      sleep:(_okSleep&&_entry)?_entry.sleep:null,
                                      steps:(_okSteps&&_entry)?_entry.steps:null});
    if (recues.length > 200) recues = recues.slice(0, 200);      // garde-fou de taille

    var inbox = data.healthInbox || [];
    var vus = {};
    for (var i = 0; i < inbox.length; i++) vus[inbox[i].start + '|' + inbox[i].type] = 1;

    var ajout = 0;
    for (var j = 0; j < recues.length; j++) {
      var r = recues[j] || {};
      /* ⚠️⚠️ ON GARDE LE DÉCALAGE HORAIRE, ON NE LE JETTE PLUS (16/08/2026, ft-v883).
         La 1ʳᵉ version le supprimait pour « garder l'heure telle qu'écrite ». C'était juste tant
         que l'expéditeur envoie l'heure LOCALE (ce que fait un raccourci iOS) et **faux** dès
         qu'il envoie de l'UTC (« +0000 »), ce que font certaines apps d'export : une séance de
         19 h 58 à Paris devenait 17 h 58, et une séance de fin de soirée aurait basculé sur la
         VEILLE. Le décalage est donc CONSERVÉ, et c'est l'app qui convertit en heure locale au
         moment d'afficher — `new Date()` sait le faire, et sait aussi lire une date sans
         décalage comme une heure locale. *Une information qu'on détruit ne se rattrape jamais ;
         une information qu'on garde peut toujours être ignorée.* */
      var start = String(r.start || r.startDate || r.date || '').trim().replace(' ', 'T');
      var _off = start.match(/([+-]\d{2}:?\d{2}|Z)$/);           // décalage éventuel, mis de côté
      start = start.replace(/\s*([+-]\d{2}:?\d{2}|Z)$/, '').slice(0, 19);
      if (start.length < 16) continue;                           // pas une date exploitable
      if (_off) start += (_off[1] === 'Z') ? 'Z'
                       : (_off[1].indexOf(':') > 0 ? _off[1] : _off[1].slice(0,3) + ':' + _off[1].slice(3));
      var type = String(r.type || r.name || 'autre').slice(0, 40);
      var cle = start + '|' + type;
      if (vus[cle]) continue;                                    // déjà reçue → on ignore
      /* ⚠️ LES UNITÉS SE LISENT AU NOM DU CHAMP, JAMAIS À LA VALEUR : `min` est en minutes,
         `duration` en SECONDES (format des apps d'export). Deviner « si c'est grand c'est des
         secondes » se tromperait sur une marche de 40 min contre une séance de 40 s. */
      var min = Number(r.min) > 0 ? Math.round(Number(r.min))
              : (Number(r.duration) > 0 ? Math.round(Number(r.duration) / 60) : 0);
      if (!(min > 0) || min > 600) continue;                     // 0 ou plus de 10 h = donnée fausse
      var _q = function(v){ return (v && typeof v === 'object') ? Number(v.qty) : Number(v); };
      vus[cle] = 1;
      inbox.push({
        start: start,
        type:  type,
        min:   min,
        kcal:  Math.round(_q(r.kcal != null ? r.kcal : r.activeEnergyBurned) || 0) || null,
        hr:    Math.round(_q(r.hr   != null ? r.hr   : r.avgHeartRate)       || 0) || null,
        src:   'sante',
        recu:  new Date().toISOString().slice(0, 19)
      });
      ajout++;
    }

    // on borne dans le TEMPS puis en NOMBRE — une boîte de réception n'est pas une archive
    var limite = new Date(Date.now() - HEALTH_JOURS_ * 86400000).toISOString().slice(0, 10);
    inbox = inbox.filter(function(x){ return String(x.start).slice(0, 10) >= limite; });
    inbox.sort(function(x, y){ return x.start < y.start ? 1 : -1; });
    if (inbox.length > HEALTH_MAX_) inbox = inbox.slice(0, HEALTH_MAX_);

    data.healthInbox = inbox;
    saveUserData_(email, data);
    return json_({status:'ok', count:ajout, total:inbox.length});
  } catch (err) {
    return json_({status:'error', error:'pushhealth'});
  } finally {
    _nutVerrouRendre_(_hv, 'pushHealth');
  }
}

function handleAuthStatus_(body) {
  try {
    var email = (body.email || '').toString().trim().toLowerCase();
    if (!email) return json_({status:'error', error:'email'});
    var sp = PropertiesService.getScriptProperties();
    var hasCode = (sp.getProperty('auth_' + email) || '').length >= 20;
    // ⚠️ light:true → on NE CHARGE PAS le compte. Mesuré le 04/08 : la carte admin « qui a protégé
    // son compte » renvoyait « non vérifié » sur 4 comptes sur 5, dont un dont on avait PROUVÉ
    // qu'il était protégé. Cause : le `loadUserData_` ci-dessous décompresse le compte ENTIER
    // (Christophe = 278 Ko) uniquement pour lire `emailVerified` — dont l'appelant ne se sert pas.
    // Sur les gros comptes la requête n'aboutissait pas. `hasCode` ne demande qu'une propriété.
    // ⚠️ En mode light, `emailVerified` ne vient QUE de la propriété `confirmed_` : c'est moins
    // complet (le drapeau miroir du profil n'est pas lu), donc à n'utiliser que quand seul
    // `hasCode` compte. Le chemin normal, lui, ne change pas d'un octet.
    if (body.light) return json_({status:'ok', hasCode: hasCode, emailVerified: !!sp.getProperty('confirmed_' + email), light: true});
    var data = loadUserData_(email);
    var verified = !!(data && data.profile && data.profile.emailVerified) || !!sp.getProperty('confirmed_' + email);
    return json_({status:'ok', hasCode: hasCode, emailVerified: verified});
  } catch(err) {
    return json_({status:'error', error:'authstatus'});
  }
}

// À lancer UNE fois depuis l'éditeur Apps Script SI les emails de confirmation
// n'arrivent pas (force l'écran d'autorisation Google pour l'envoi d'email).
function authorizeMail() {
  GmailApp.sendEmail('forcetracker.app@gmail.com', 'Force Tracker — test autorisation email',
    'Si tu reçois ce mail, l\'envoi d\'email fonctionne ✅');
  Logger.log('Email de test envoyé — autorisation OK');
}

// ───────────────────────────────────────────────────────────
// Une cellule de date du Sheet revient tantôt en texte, tantôt en objet Date selon comment
// elle a été écrite — on normalise en AAAA-MM-JJ pour l'affichage dans l'app.
function _dstr_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString().slice(0,10);
  return String(v).slice(0,10);
}
/* 🔎🔇 LES RECHERCHES QUI NE RENDENT RIEN (ft-v1168)
   Michel : *« prends aussi les recherches qui ne rendent rien »*. C'est le 2ᵉ point de mesure
   du détecteur de ft-v1167 — et la même famille que **ft-v1163**, où *« biceps marteau »*
   rendait zéro alors que les deux mots existaient. *Ce bug-là non plus n'a été trouvé que parce
   que Michel l'a dit en passant.*

   ⛔⛔ CE QUI REND CETTE ROUTE DIFFÉRENTE DE SA VOISINE : elle reçoit du **TEXTE LIBRE**. Un nom
   d'exercice écrit par Milo décrit *le monde* ; ce que quelqu'un tape dans une barre de
   recherche peut être *« gâteau anniversaire Léa »*.
   👉 **LE TERME N'EST ÉCRIT EN CLAIR QU'À PARTIR DE TROIS IDENTIFIANTS ANONYMES DISTINCTS.**
   En dessous, la ligne ne porte qu'une **empreinte** (SHA-256 tronquée) et un compteur.
   *Un mot tapé par trois personnes sans lien cesse d'être identifiant — et c'est exactement le
   seuil à partir duquel il vaut la peine d'être traité.* **Un seul seuil, deux métiers.**
   ⚠️ L'HONNÊTETÉ DE LA LIMITE, écrite plutôt que sur-vendue : le serveur **reçoit** le terme à
   chaque appel, il ne le **conserve** qu'au 3ᵉ. C'est le motif k-anonyme standard.
   ⭐ Et la ligne est **rétro-remplie** : au 3ᵉ identifiant, le terme apparaît d'un coup avec son
   historique complet — *on ne perd pas les deux premières occurrences, on ne les nommait pas.* */
const _SEUIL_CLAIR_ = 3;   // ⛔ le nombre d'IDENTIFIANTS distincts, pas d'occurrences
function _empreinte_(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t), Utilities.Charset.UTF_8)
    .map(function(b){ return ('0'+(b & 0xFF).toString(16)).slice(-2); }).join('').slice(0, 16);
}
function handleLogSearchMiss_(body) {
  try {
    var terme = String(body.terme || '').trim();
    if (!terme || terme.length > 40) return json_({status:'ok'});
    var genre  = (body.genre === 'aliment') ? 'aliment' : 'exercice';
    var anonId = String(body.anonId || 'anon').trim();
    var norm   = terme.toLowerCase();
    var emp    = _empreinte_(genre + '|' + norm);
    var ss     = _getSheet_();
    var today  = new Date().toISOString().slice(0, 10);

    var sheet = ss.getSheetByName('Recherches sans résultat');
    if (!sheet) {
      sheet = ss.insertSheet('Recherches sans résultat');
      sheet.appendRow(['Empreinte','Terme','Type','Personnes','IDs anonymes','Première date','Dernière date']);
      sheet.setFrozenRows(1);
      sheet.getRange(1,1,1,7).setFontWeight('bold');
    }
    var data = sheet.getDataRange().getValues();
    var rowIdx = -1;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || '') === emp) { rowIdx = i + 1; break; }
    }
    if (rowIdx > 0) {
      var row = data[rowIdx - 1];
      var ids = String(row[4] || '').split(', ').filter(Boolean);
      if (anonId && ids.indexOf(anonId) < 0) ids.push(anonId);
      /* ⭐ LE SEUIL SE LIT SUR LES IDENTIFIANTS DISTINCTS, et le terme se pose dès qu'il est
         franchi — y compris rétroactivement, puisque la ligne existait déjà sans son nom. */
      var clair = (ids.length >= _SEUIL_CLAIR_) ? terme : String(row[1] || '');
      sheet.getRange(rowIdx, 2, 1, 6).setValues([_safeRow_(
        [clair, genre, ids.length, ids.join(', '), row[5] || today, today])]);
    } else {
      /* ⛔ PREMIÈRE OCCURRENCE : une personne seule, donc AUCUN terme en clair. */
      sheet.appendRow(_safeRow_([emp, '', genre, 1, anonId, today, today]));
    }
    return json_({status:'ok'});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}
function handleLogCustomExercise_(body) {
  try {
    const name   = (body.name || '').trim();
    if (!name) return json_({status:'ok'});
    const anonId = (body.anonId || 'anon').trim();
    const grp    = body.group || 'Autres';
    const ss     = _getSheet_();
    const today  = new Date().toISOString().slice(0, 10);

    // Feuille agrégée "Exercices manquants"
    let sheet = ss.getSheetByName('Exercices manquants');
    if (!sheet) {
      sheet = ss.insertSheet('Exercices manquants');
      sheet.appendRow(['Exercice','Groupe','Signalements','IDs anonymes','Première date','Dernière date','Muscles principaux','Muscles secondaires','Source']);
      sheet.setFrozenRows(1);
      sheet.getRange(1,1,1,9).setFontWeight('bold');
    } else if (String(sheet.getRange(1, 9).getValue() || '') !== 'Source') {
      /* ⚠️⚠️ L'EN-TÊTE NE SE MET PAS À JOUR TOUT SEUL — défaut trouvé APRÈS la livraison de
         ft-v1167, en expliquant à Michel où lire le résultat. Le bloc ci-dessus n'écrit les
         titres qu'à la CRÉATION de la feuille ; celle de Michel existe depuis ft-v714. Les
         lignes écrivent bien 9 valeurs, donc la colonne I se remplissait de `perso`/`import`/
         `milo` **sous une case de titre VIDE**.
         👉 ***Une colonne de données sans son titre ne se lit pas : elle s'ignore.*** Le
         détecteur aurait fonctionné parfaitement et n'aurait servi à personne.
         ⛔ On ne réécrit QUE la case manquante, jamais toute la ligne : les titres existants
         appartiennent à la feuille de Michel, et rien ne dit qu'il ne les a pas renommés. */
      sheet.getRange(1, 9).setValue('Source').setFontWeight('bold');
    }

    const data = sheet.getDataRange().getValues();
    let rowIdx = -1;
    for (let i = 1; i < data.length; i++) {
      if ((data[i][0]||'').toLowerCase() === name.toLowerCase()) { rowIdx = i + 1; break; }
    }

    // Les muscles cochés par la personne : jusqu'au 02/08 ils étaient envoyés par l'app puis
    // JETÉS ici (reçus dans le body, écrits nulle part). C'est pourtant l'info qui permet
    // d'ajouter l'exercice au catalogue déjà correctement classé, sans avoir à deviner.
    const musP = (body.musclesP || []).join(', ');
    const musS = (body.musclesS || []).join(', ');
    /* 🔎⛔⛔ D'OÙ VIENT CE NOM ? — ft-v1166. Trois chemins écrivaient ici la MÊME ligne : la
       personne qui crée un exercice exprès, et les deux imports qui n'ont pas reconnu un nom.
       👉 ***Un nom signalé par un IMPORT ou par MILO n'est pas une demande, c'est un bug*** —
       « Développé couché (ECH) » quatre fois veut dire que la chaîne est cassée (ft-v1156),
       « Développé Michel » veut dire qu'il manque un exercice. **Même ligne, sens opposés.**
       ⛔ Le serveur ne garde que les trois valeurs connues : jamais une chaîne libre. */
    const SRC_OK = {perso:1, "import":1, milo:1};
    const src = SRC_OK[String(body.source || '')] ? String(body.source) : 'perso';

    if (rowIdx > 0) {
      const row = data[rowIdx - 1];
      const count = (row[2] || 0) + 1;
      const ids = (row[3] || '').split(', ').filter(Boolean);
      if (anonId && !ids.includes(anonId)) ids.push(anonId);
      // on n'écrase pas des muscles déjà renseignés par un envoi vide
      const p2 = musP || (row[6] || ''), s2 = musS || (row[7] || '');
      /* ⭐ LES SOURCES S'ACCUMULENT, elles ne se remplacent pas : un même nom peut être créé à
         la main PUIS écrit par Milo. *Écraser la source ferait disparaître la moitié du signal
         — exactement le défaut que cette version corrige.* */
      const srcs = String(row[8] || '').split(', ').filter(Boolean);
      if (srcs.indexOf(src) < 0) srcs.push(src);
      sheet.getRange(rowIdx, 3, 1, 7).setValues([_safeRow_([count, ids.join(', '), row[4]||today, today, p2, s2, srcs.join(', ')])]);
    } else {
      sheet.appendRow(_safeRow_([name, grp, 1, anonId, today, today, musP, musS, src]));
    }

    return json_({status:'ok'});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
/* ═══ 📚 LE CATALOGUE PART AVEC LE DOCUMENT — ft-v1164 (07/09/2026) ══════════════════════════
   ⛔⛔ LE DÉFAUT, MESURÉ AVANT D'ÉCRIRE UNE LIGNE : le prompt d'import fait 8 577 caractères et
   contient **ZÉRO** nom du catalogue, et l'app envoyait `{action:'importProgram', images}` — la
   liste n'était **jamais transmise**. 👉 ***Le modèle écrit « Presse 45 degrés » parce que c'est
   ce qu'il y a sur la feuille, et personne ne lui a dit que l'app appelle ça « Press Jambes 45° ».***

   ⛔ CE QUE ÇA COÛTAIT, sur l'import réel de Michel : **4 exercices créés en douce** (Presse 45
   degrés · SDT roumain · Cardio léger · Elliptique/cardio léger). Un exercice hors catalogue n'a
   **ni photo, ni figurine, ni historique** — il a lu *« aucun repère dans ton historique »* sur
   une presse où il avait fait **280 kg le 4 septembre**.

   ⭐⭐ ET C'EST **R8**, DÉJÀ CORRIGÉ AILLEURS : `coach.js:_catalogueContext()` envoie la liste à
   Milo **depuis ft-v713**, et la règle est écrite mot pour mot dans `CLAUDE.md` — *« une consigne
   qui NOMME une source sans que cette source soit dans le contexte »*. **Personne ne l'avait fait
   pour l'import.** Un correctif posé sur une porte et pas sur sa jumelle.

   ⛔⛔ LA CONSIGNE N'EST PAS « UNIQUEMENT CES NOMS », ET C'EST LE CŒUR DE LA PRÉCAUTION.
   Un programme peut légitimement contenir un exercice que l'app ne connaît pas. Forcer un nom du
   catalogue reviendrait à **remplacer un exercice par un autre** — bien pire que d'en créer un
   nouveau (**R29** : le coût de l'erreur décide). On dit donc : *emploie le nom EXACT quand c'est
   manifestement le même exercice, sinon garde le nom du document.*

   ⚠️ LE MODÈLE PROPOSE, LE CODE VALIDE : la liste est bornée (600 noms, 80 caractères chacun) et
   nettoyée ici. Une charge utile absente ou vide rend `''` → le prompt est **exactement** celui
   d'avant, donc un client pas encore à jour se comporte comme aujourd'hui. */
function _blocCatalogue_(body) {
  try {
    var l = (body && body.catalogue) || [];
    if (!Array.isArray(l) || !l.length) return '';
    var vus = {}, noms = [];
    for (var i = 0; i < l.length && noms.length < 600; i++) {
      var n = String(l[i] == null ? '' : l[i]).trim().slice(0, 80);
      if (!n || vus[n]) continue;
      vus[n] = 1; noms.push(n);
    }
    if (!noms.length) return '';
    return 'LISTE DES EXERCICES QUE L\'APPLICATION CONNAÎT (' + noms.length + ') :\n'
      + noms.join(' · ')
      + '\n\n⛔ RÈGLE DE NOMMAGE — elle s\'applique à CHAQUE champ "name" que tu produiras :\n'
      + '- Quand un exercice du document est MANIFESTEMENT le même que l\'un de ceux ci-dessus, emploie le nom EXACT de la liste, caractère pour caractère (ex. « Presse 45 degrés » ou « presse à cuisses » → « Press Jambes 45° » ; « SDT roumain » → « Soulevé de Terre Roumain Barre »).\n'
      + '- ⛔ SINON, GARDE LE NOM DU DOCUMENT tel quel. Cette liste n\'est PAS une liste fermée : un programme peut contenir un exercice que l\'application ne connaît pas encore, et le forcer dans une case voisine remplacerait un exercice par un autre — c\'est pire que d\'en créer un nouveau.\n'
      + '- ⛔ Dans le doute, garde le nom du document. On préfère un exercice en trop à un exercice FAUX.\n';
  } catch (e) { return ''; }   // jamais bloquant : au pire, le prompt d'avant
}

function handleImportProgram_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const images = body.images || [];
    if (!images.length) return json_({status:'error', error:'Aucun fichier reçu'});

    // Sonnet si plusieurs images, PDF, texte ; Haiku sinon (image unique)
    const hasText = images.some(img => img.isText || img.type === 'text/plain');
    const hasPdf  = images.some(img => img.type === 'application/pdf');
    const model = (images.length > 1 || hasText || hasPdf) ? 'claude-sonnet-4-6' : 'claude-haiku-4-5-20251001';

    const userContent = images.map(img => {
      if (img.isText || img.type === 'text/plain') {
        return {type:'text', text:'[Fichier : '+(img.name||'document')+']\n\n'+img.data};
      }
      if (img.type === 'application/pdf') {
        return {type:'document', source:{type:'base64', media_type:'application/pdf', data:img.data}};
      }
      return {type:'image', source:{type:'base64', media_type:img.type||'image/jpeg', data:img.data}};
    });

    /* 📚 ft-v1164 — le catalogue AVANT l'instruction : le modèle doit l'avoir lu quand il
       arrive sur la règle de nommage. Vide si le client ne l'envoie pas → prompt d'avant. */
    var _cat = _blocCatalogue_(body);
    if (_cat) userContent.push({ type: 'text', text: _cat });
    userContent.push({
      type: 'text',
      text: 'Analyse ces images/documents et extrait le programme d\'entraînement complet.\n\nRetourne UNIQUEMENT un objet JSON valide, sans aucun texte avant ou après, sans balises markdown, avec cette structure exacte :\n{"name":"nom du programme","weeks":7,"startDate":"","days":[{"label":"Séance 1 - Dorsaux Triceps","exercises":[{"name":"nom complet de l\'exercice","sets":5,"reps":8,"repsPerSet":[20,15,12,8,8],"specialSets":[3,4],"kg":0,"kgPerSet":[],"supersetGroup":"","setType":"","setTypePerSet":[],"rest":"","restPerSet":[],"note":"méthode et instructions"}]}]}\n\nRègles STRICTES :\n\n0. DÉCOUPAGE EN SÉANCES — RÈGLE ABSOLUE :\n- Une NOUVELLE séance commence UNIQUEMENT quand le document contient un titre explicite : "SÉANCE N", "SEANCE N", "Jour N", "Day N", "Workout N" (N = chiffre ou lettre, ex. "SÉANCE 1", "Jour A").\n- Les titres de GROUPES MUSCULAIRES en majuscules ou normaux (DORSAUX, PECTORAUX, BICEPS, TRICEPS, ÉPAULES, TRAPÈZES, QUADRICEPS, FESSIERS, ISCHIOS, MOLLETS, LOMBAIRES, ABDOS…) = sous-sections à l\'intérieur d\'une séance existante. Ils ne créent JAMAIS une nouvelle séance.\n- Ignore les pages SOMMAIRE : une page qui liste les séances (ex. "SÉANCE 1 - Dorsaux..., SÉANCE 2 - Pectoraux...") sans tableau d\'exercices (sans colonnes Mouvement / Séries / Reps / Repos) = résumé → ne pas créer de séances depuis cette page.\n- Ignore toute séance vide (sans exercices).\n\n1. REPS PAR SÉRIE (repsPerSet) :\n- Si chaque série a des reps différentes (ex: 20/15/12/8/8 sur 5 séries) → repsPerSet:[20,15,12,8,8] et sets:5\n- Si toutes les séries ont les mêmes reps → repsPerSet:[] et sets=nombre de séries\n- "reps" = valeur numérique principale de la dernière/plus basse série\n- "4x8" ou "4×8" → sets:4, reps:8, repsPerSet:[]\n- EXERCICES UNILATÉRAUX (mots-clés dans le nom : "bras/bras", "jambe/jambe", "alterné", "unilatéral") :\n  Chaque ligne "NxN" = 2 séries (une par côté). Exemple : lignes "15x2, 12x2, 8x2, 8x2" sur un exo bras/bras → repsPerSet:[15,15,12,12,8,8,8,8], sets:8. Le poids noté = par haltère/côté. Un exo peut être unilatéral ET en superset simultanément.\n  "NxN+M" sur un exo unilatéral en superset : le "+M" indique les reps du PARTENAIRE superset (exercice suivant relié par +), PAS des reps supplémentaires de cet exo. Cet exo → 2 séries de N. Partenaire → M reps.\n- "vide" ou "barre à vide" dans le poids = kg:0 (ex. "15 rep vide" → reps:15, kg:0)\n- Reps complexes : "5\'\'+8" → reps:8 noter méthode dans note | "8+10" → reps:10 | "15+(3-5 reps)x5" → reps:15\n- Méthode "Ramping reps" (mots-clés : "Ramping", "ramping reps", ou séquence progressive type "3+4+5+6+7 par cycle") : produire repsPerSet=[3,4,5,6,7], sets=5, reps=7. NE PAS appliquer la formule "NxM = N séries de M reps" quand le contexte est Ramping. "3 cycles × 7 paliers" ≠ "3x7". Mettre "Méthode Ramping reps : [séquence complète] par cycle" dans la NOTE.\n\n2. SÉRIES SPÉCIALES (specialSets) :\n- Liste les indices 0-based des séries dont les REPS apparaissent en rouge, en gras coloré, ou en couleur dans le PDF\n- Si TOUTES les séries d\'un exercice sont en rouge → specialSets:[0,1,2,...] (tous les indices)\n- Si AUCUNE série n\'est en rouge → specialSets:[]\n- Exemple : sur 5 séries avec les 2 dernières en rouge → specialSets:[3,4]\n- Ces sets seront affichés en orange dans l\'app pour alerter l\'athlète\n\n3. NOTE (OBLIGATOIRE — ne rien omettre) :\n- Capture TOUT le texte en rouge/couleur = méthodes spéciales (Isométrie, Excentrique, Myo-Reps, Lourd/Léger, complète/partielle, Série unique, Ramping reps, Rest-pause, etc.) avec leur explication complète\n- Ajoute les instructions d\'exécution normales (texte sous le nom de l\'exercice)\n- Sépare les éléments par " | "\n- Ces méthodes sont cruciales pour l\'athlète, ne les perds JAMAIS\n\n4. STRUCTURE ET setType :\n- label du jour = nom complet de la séance (ex: "Séance 1 - Dorsaux Triceps Abdos")\n- kg:0 si charge non indiquée\n- "weeks" : durée totale du programme en semaines si mentionnée (ex: "7 semaines"), sinon 0\n- "startDate" : date de début au format "YYYY-MM-DD" si visible dans le document (ex: "23 Mars 2026" → "2026-03-23"), sinon ""\n- ⛔⛔ NE RECOPIE JAMAIS LES VALEURS DE L\'EXEMPLE DE STRUCTURE ci-dessus : elles montrent la FORME, pas le contenu. En particulier, n\'invente AUCUNE date de début : si le document n\'en porte pas, "startDate" doit rester "" (chaîne vide). Une date inventée fait afficher un programme comme TERMINÉ avant même d\'être commencé.\n- ⛔ "name" : quand une LISTE DES EXERCICES est fournie plus haut, emploie le nom EXACT de cette liste quand il s\u2019agit manifestement du même exercice ; sinon garde le nom du document. Ne force JAMAIS un exercice inconnu dans un nom voisin.\n- Inclus ABSOLUMENT TOUS les exercices de toutes les pages\n- setType : DEUX valeurs possibles UNIQUEMENT à l\'import : "" (Normal, défaut pour toute série) ou "D" (Dropset structuré — cf. règle 6 uniquement). NE JAMAIS utiliser "E" (Échec) ni "W" (Échauffement). Même si le document mentionne "à l\'échec", "Maxi", "MAX reps", "échauffement", "à la faute", "failure" : ces mots décrivent une méthode d\'exécution → vont TOUJOURS en NOTE, ne changent JAMAIS setType.\n- ⚠️ CETTE INTERDICTION PORTE SUR LE CHAMP "setType" (un seul par EXERCICE). Le champ "setTypePerSet" (un élément par SÉRIE) est un AUTRE champ, il obéit à la règle 8, et lui SEUL peut contenir "W" — uniquement quand le document a une colonne qui classe chaque ligne. Les deux règles ne se contredisent pas : "setType" reste "" ou "D", quoi qu\'il arrive.\n\n5. SUPERSETS / TRI-SETS :\n- Exercices groupés par préfixe lettre+chiffre (C1/C2, D1/D2, A1/A2) → supersetGroup = la lettre commune (C, D, A…)\n- Tri-set C1/C2/C3 → tous les trois ont supersetGroup:"C"\n- Libellé de groupe "SUPERSET X+Y" ou "TRI-SET" → même supersetGroup\n- Deux exercices reliés par un "+" ENTRE LEURS NOMS D\'EXERCICE COMPLETS (ex: "Curl Biceps + Extension Triceps", ou un "+" seul sur sa propre ligne entre deux blocs d\'exercice) → superset, assigne-leur une lettre de groupe libre (A, B, C…). Vaut pour TOUS les groupes musculaires (biceps/triceps, trapèzes, abdos, épaules, jambes…).\n- ATTENTION — ne PAS confondre avec les "+" dans les colonnes Reps ou les méthodes : "15x2+15", "8+2+2", "7+7+7", "10+6+4", "3+1+1" = notations de répétitions ou méthodes. PAS des supersets.\n- Exercice solo → supersetGroup:""\n- La lettre du groupe = lettre AVANT le chiffre (C1 → "C", D2 → "D")\n\n6. DROPSETS :\n- DROPSET avec charges/reps dégressives → "setType":"D", repsPerSet avec les reps de chaque palier, kgPerSet avec le kg de chaque palier\n- Ex: "DROPSET: 15 @ 35kg >> 12 @ 25kg >> max @ 15kg" → setType:"D", repsPerSet:[15,12,99], kgPerSet:[35,25,15]\n- "max reps" / "à l\'échec" / "MAX" → 99 dans repsPerSet pour ce palier\n- Si dropset sans détail de charges → setType:"D", repsPerSet:[], kgPerSet:[]\n\n7. CHARGES (%1RM) :\n- Si le document indique les 1RM et des pourcentages → calcule kg = arrondi(1RM × %, 0.5 kg) pour chaque exercice\n- Ex: "Squat 152kg, S1 80%" → Squat kg = 121.5 (152×0.80 arrondi à 0.5). Note: "80% 1RM"\n- Si plusieurs semaines avec % différents → utilise le % de la semaine 1 pour kg, note les autres %\n- RPE → ajoute "RPE X" dans note\n\n\n8. COLONNE « TYPE DE SÉRIE » (ex. Type : ECH / TRAV, Échauffement / Travail, Warm-up / Work) — N\'EXISTE QUE SI LE DOCUMENT A UNE TELLE COLONNE :\n- ⛔ RÈGLE PRIORITAIRE : plusieurs LIGNES CONSÉCUTIVES portant LE MÊME NOM D\'EXERCICE = UN SEUL exercice avec PLUSIEURS SÉRIES. Ne crée JAMAIS un exercice par ligne, et ne mets JAMAIS « ECH », « (ECH) », « échauffement » ou « TRAV » dans le champ \"name\" — le nom reste le nom de l\'exercice, tel qu\'il s\'appelle.\n- Exemple RÉEL à reproduire exactement : les lignes « ECH | Développé couché | 1 x 5 | 50 kg », « ECH | Développé couché | 1 x 3 | 65 kg », « ECH | Développé couché | 1 x 2 | 80 kg », « ECH | Développé couché | 1 x 1 | 85 kg », « TRAV | Développé couché | 3 x 3 | 90 kg » donnent UN exercice : {\"name\":\"Développé couché\", \"sets\":7, \"repsPerSet\":[5,3,2,1,3,3,3], \"kgPerSet\":[50,65,80,85,90,90,90], \"setTypePerSet\":[\"W\",\"W\",\"W\",\"W\",\"\",\"\",\"\"]}.\n- setTypePerSet : un élément PAR SÉRIE, dans le même ordre que repsPerSet. \"W\" = série d\'échauffement, \"\" = série de travail. Même longueur que repsPerSet.\n- ⛔ N\'emploie setTypePerSet QUE d\'après cette colonne. Un mot « échauffement » lu dans une note, une méthode ou un titre ne suffit JAMAIS — dans ce cas laisse setTypePerSet:[] (la règle 4 s\'applique).\n- Si le document n\'a PAS de colonne de type : setTypePerSet:[] pour tous les exercices.\n- ⚠️ Une ligne de CARDIO (« Elliptique », « Cardio léger », « Tapis », « Rameur », « Vélo »… avec une durée en minutes et aucune charge) reste un exercice à part entière, avec sa durée dans la NOTE. Ne la fusionne avec rien.\n\n9. TEMPS DE REPOS (rest / restPerSet) — SEULEMENT SI LE DOCUMENT LE DONNE :\n- Beaucoup de programmes ont une colonne « Repos », « Récup », « Rest » ou une consigne du type « 2 min entre les séries ». Reporte-la.\n- Valeur FERME et unique pour tout l\'exercice -> \"rest\":\"2 min\" (ou \"90s\", ou 120). Le texte est accepté : « 1min30 », « 2 minutes », « 90 sec ».\n- Valeur DIFFÉRENTE selon la série -> restPerSet:[\"2min\",\"2min\",\"3min\"], un élément PAR SÉRIE, même longueur que repsPerSet, et rest:\"\".\n- ⛔⛔ N\'INVENTE JAMAIS UN REPOS. Si le document ne dit rien -> rest:\"\" et restPerSet:[].\n- ⛔ Une valeur VARIABLE ou FLOUE n\'est PAS un repos : « 90-120s », « 1 à 2 min », « selon ressenti », « au feeling », « quand tu es prêt » -> rest:\"\" et restPerSet:[]. L\'app applique alors son propre réglage, qui est adapté à la personne.\n- Un repos écrit dans le TITRE de la séance ou dans une consigne générale (« repos 2 min sur tous les exercices ») s\'applique à TOUS les exercices de cette séance.\n- Ne mets PAS le repos dans la note s\'il est déjà dans rest/restPerSet — il serait dit deux fois.\n\n- Réponds UNIQUEMENT avec le JSON, aucun autre texte'
    });

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model: model,
        max_tokens: 8192,
        messages: [{role: 'user', content: userContent}]
      }),
      muteHttpExceptions: true
    });

    const rawText = resp.getContentText();
    console.log('[importProgram] Réponse brute Claude :', rawText.substring(0, 3000));

    const result = JSON.parse(rawText);
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    console.log('[importProgram] Texte Claude :', text.substring(0, 2000));

    // Extraire le JSON — supprimer les balises markdown si présentes
    const stripped = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Extraction échouée. Réponse IA : '+text.substring(0,300)});

    // Nettoyer les caractères qui cassent le JSON : '' (pouces) → ", guillemets typographiques → "
    const cleaned = match[0]
      .replace(/‘|’/g, "'")   // guillemets courbes simples → apostrophe droite
      .replace(/“|”/g, '"')   // guillemets courbes doubles → guillemet droit
      .replace(/\r\n|\r/g, '\\n')       // retours chariot dans les chaînes
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); // caractères de contrôle

    let data;
    try {
      data = JSON.parse(cleaned);
    } catch(parseErr) {
      console.error('[importProgram] JSON invalide :', parseErr.message, '| Extrait :', cleaned.substring(0,500));
      return json_({status:'error', error:'JSON invalide : '+parseErr.message+'. Réponse IA (début) : '+text.substring(0,200)});
    }
    // Normaliser durée/date de début du cycle
    data.weeks = parseInt(data.weeks) || 0;
    data.startDate = data.startDate || '';
    // Normaliser reps/sets/repsPerSet en entiers
    if (data.days) data.days.forEach(day => (day.exercises||[]).forEach(ex => {
      if (ex.repsPerSet && Array.isArray(ex.repsPerSet) && ex.repsPerSet.length > 0) {
        ex.repsPerSet = ex.repsPerSet.map(r => parseInt(String(r).replace(/[^0-9]/g,'')) || 10);
        ex.sets = ex.repsPerSet.length;
        ex.reps = ex.repsPerSet[ex.repsPerSet.length - 1];
      } else {
        ex.repsPerSet = [];
        ex.sets = parseInt(ex.sets)||3;
        const r = String(ex.reps||'10');
        ex.reps = parseInt(r.replace(/[^0-9]/g,'').slice(-2)||r) || 10;
      }
      ex.kg = parseFloat(ex.kg)||0;
      ex.note = ex.note||'';
      ex.specialSets = Array.isArray(ex.specialSets) ? ex.specialSets.map(i=>parseInt(i)).filter(i=>!isNaN(i)) : [];
      ex.supersetGroup = String(ex.supersetGroup||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,2);
      ex.setType = ['D','W','E'].includes(String(ex.setType||'').toUpperCase()) ? String(ex.setType).toUpperCase() : '';
      ex.kgPerSet = Array.isArray(ex.kgPerSet) ? ex.kgPerSet.map(k=>Math.round((parseFloat(k)||0)*2)/2) : [];
      /* 🔥 LE TYPE PAR SÉRIE — ft-v1156 (07/09/2026).
         Michel importe son programme réel : son PDF porte une colonne « Type » (ECH / TRAV), et
         les 4 lignes d'échauffement du développé couché (50×5, 65×3, 80×2, 85×1) sont ressorties
         en 4 EXERCICES séparés nommés « Développé couché (ECH) ». 9 lignes → 9 « exercices », là
         où le document en contient 5 distincts.
         ⛔⛔ Ne pouvant pas écrire l'échauffement dans la SÉRIE (la règle 4 l'interdit), le modèle
         l'a écrit dans le NOM. C'est R4 : l'info existe, elle n'atteint pas la donnée — et un nom
         suffixé casse l'historique et les records de la personne.
         ⚠️ LA RÈGLE 4 N'EST PAS CASSÉE, et c'est le cœur de la précaution : elle interdit de
         DEVINER un échauffement depuis une PROSE (« à l'échec », « échauffement » dans une note
         de méthode) — décision @57, toujours juste. Ce champ-ci n'existe que quand le document
         porte une COLONNE qui classe CHAQUE LIGNE. Structure ≠ prose.
         ⛔ Deux valeurs seulement : 'W' (échauffement) ou '' (série normale). Ni 'E' ni 'D' ici —
         l'échec reste une méthode qui va en note, le dropset garde son `setType` d'exercice. */
      ex.setTypePerSet = Array.isArray(ex.setTypePerSet)
        ? ex.setTypePerSet.map(v=>String(v||'').toUpperCase()==='W' ? 'W' : '')
        : [];
    }));
    /* 📅 UNE DATE DE DÉBUT DÉJÀ PÉRIMÉE EST REFUSÉE — ft-v1157 (07/09/2026).
       Michel importe son programme et la carte affiche « Semaine 4 / 4 · 23 mars → 19 avr. » :
       TERMINÉ avant d'être commencé. Son PDF ne porte AUCUNE date — le « 23 mars » venait de
       l'exemple de structure du prompt, juste au-dessus (`"startDate":"2026-03-23"`).
       ⭐⭐ Un exemple qui RESSEMBLE à une vraie donnée se fait recopier : les autres champs de
       l'exemple sont des mots (« nom du programme »), impossibles à confondre — une date, elle,
       est plausible. L'exemple ne porte donc plus de date, ET on vérifie ici.
       ⛔ LE CRITÈRE EST DU SENS, PAS UNE BORNE ARBITRAIRE : on n'importe pas un programme dont
       le cycle s'est terminé AVANT le jour de l'import. Une date passée reste acceptée tant que
       le cycle court encore — quelqu'un qui importe un bloc commencé il y a deux semaines a
       raison de le dater ainsi.
       ⛔ On efface la DATE seulement, jamais la durée : `weeks` vient du document et reste vraie.
       Sans date, la carte affiche simplement « Semaine 1 / N » — l'app sait déjà vivre sans
       (`progPeriode` rend null), et la personne peut la poser à la main dans l'éditeur (R29 :
       mieux vaut ne rien dire que dire une date fausse). */
    if (data.startDate) {
      var _d0 = new Date(data.startDate);
      var _w  = parseInt(data.weeks) || 0;
      if (isNaN(_d0.getTime())) {
        data.startDate = '';
      } else if (_w > 0) {
        var _fin = new Date(_d0.getTime() + (_w * 7 - 1) * 86400000);
        if (_fin.getTime() < Date.now()) data.startDate = '';
      }
    }
    if (!data.days || !data.days.length) return json_({status:'error', error:'Aucun exercice trouvé dans les images.'});

    return json_({status:'ok', data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
function handleImportHistory_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const images = body.images || [];
    if (!images.length) return json_({status:'error', error:'Aucun fichier reçu'});

    const userContent = images.map(img => {
      if (img.isText || img.type === 'text/plain') {
        return {type:'text', text:'[Fichier : '+(img.name||'document')+']\n\n'+img.data};
      }
      if (img.type === 'application/pdf') {
        return {type:'document', source:{type:'base64', media_type:'application/pdf', data:img.data}};
      }
      return {type:'image', source:{type:'base64', media_type:img.type||'image/jpeg', data:img.data}};
    });

    /* 📚 ft-v1164 — LA JUMELLE : l'import d'historique portait EXACTEMENT le même trou, et le
       réparer d'un seul côté aurait été la 5e fois de la journée qu'on oublie la porte d'à côté. */
    var _catH = _blocCatalogue_(body);
    if (_catH) userContent.push({ type: 'text', text: _catH });
    userContent.push({
      type: 'text',
      text: 'Analyse ce document et extrait TOUTES les séances d\'entraînement réalisées.\n\nRetourne UNIQUEMENT un objet JSON valide, sans texte avant ni après, sans balises markdown :\n{"sessions":[{"date":"YYYY-MM-DD","estimatedDate":false,"label":"Séance 1 (15) 23/04","exercises":[{"name":"Squat à la barre","sets":[{"kg":80,"reps":8,"type":"","note":""}],"note":""}]}]}\n\nRÈGLES STRICTES :\n\n0. EXTRACTION :\n- Extrais TOUTES les séances réalisées dans l\'ordre chronologique. Ne rate aucun exercice, ni aucune série.\n- Chaque bloc "Séance N", "Séance N (x) JJ/MM" ou titre de séance daté = une séance.\n\n1. DATES :\n- "23/04/26" → "2026-04-23"\n- "14/05" → "2026-05-14" (année 2026 si manquante)\n- "02/07/2026" → "2026-07-02"\n- Séance SANS date claire → estimatedDate:true, date estimée entre les séances datées voisines\n- label = le titre exact du bloc dans le document\n\n2. SÉRIES — "⁃ N rep Xkg" ou "N rep Xkg" ou "N rép Xkg" = une série :\n- kg = X, reps = N, type = ""\n- "vide" / "barre à vide" / "PDC" / "poids du corps" → kg = 0\n- "par bras" / "par jambe" / "unilatéral" → 2 séries identiques (une par côté)\n- "N rep Xkg N rep Ykg" ou "N rep Xkg puis Y" sur une seule ligne = DROP SET : [{kg:X,reps:N,type:"D"},{kg:Y,reps:M,type:"D"}]\n- Notes libres ("la dernière était dure", "rate de peu") → champ note de la série ou de l\'exercice\n\n3. TYPE : UNIQUEMENT "" (Normal) ou "D" (Drop set). JAMAIS "E" ni "W".\n\n4. NOMS : utiliser le nom tel qu\'écrit dans le document. Corriger les fautes évidentes.\n\nRéponds UNIQUEMENT avec le JSON, aucun autre texte.'
    });

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 8192,
        messages: [{role: 'user', content: userContent}]
      }),
      muteHttpExceptions: true
    });

    const rawText = resp.getContentText();
    console.log('[importHistory] Réponse brute Claude :', rawText.substring(0, 3000));

    const result = JSON.parse(rawText);
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    console.log('[importHistory] Texte Claude :', text.substring(0, 2000));

    const stripped = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Extraction échouée. Réponse IA : '+text.substring(0,300)});

    const cleaned = match[0]
      .replace(/'|'/g, "'")
      .replace(/"|"/g, '"')
      .replace(/\r\n|\r/g, '\\n')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

    let data;
    try {
      data = JSON.parse(cleaned);
    } catch(parseErr) {
      console.error('[importHistory] JSON invalide :', parseErr.message, '| Extrait :', cleaned.substring(0,500));
      return json_({status:'error', error:'JSON invalide : '+parseErr.message+'. Réponse IA : '+text.substring(0,200)});
    }

    // Normaliser
    if (!data.sessions || !Array.isArray(data.sessions)) data.sessions = [];
    /* 🏷️ MEME MESURE QUE LE WORKER, ET C'EST LE POINT : ce fichier est le REPLI. S'il
       repondait un jour a la place du Worker sans ce compteur, le trou de tracabilite
       reviendrait en silence — et personne ne le verrait, puisque le repli ne sert justement
       que quand le chemin normal est tombe. Les deux doivent rendre le MEME nombre pour la
       meme entree ; un temoin le verifie. */
    var typesNormalises = 0;
    data.sessions.forEach(sess => {
      sess.estimatedDate = Boolean(sess.estimatedDate);
      sess.label = String(sess.label || '');
      // Normaliser date → YYYY-MM-DD
      if (sess.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(sess.date))) {
        const m = String(sess.date).match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
        if (m) {
          const y = m[3] ? (m[3].length === 2 ? '20'+m[3] : m[3]) : '2026';
          sess.date = y+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');
        } else { sess.date = ''; sess.estimatedDate = true; }
      }
      (sess.exercises || []).forEach(ex => {
        ex.name = String(ex.name || '').trim();
        ex.note = String(ex.note || '');
        (ex.sets || []).forEach(s => {
          var brut = (s && s.type != null) ? String(s.type) : '';
          if (brut !== '' && brut !== 'D') typesNormalises++;
          s.kg   = Math.round((parseFloat(s.kg) || 0) * 2) / 2;
          s.reps = parseInt(s.reps) || 0;
          s.type = s.type === 'D' ? 'D' : '';
          s.note = String(s.note || '');
        });
        ex.sets = (ex.sets || []).filter(s => s.reps > 0);
      });
      sess.exercises = (sess.exercises || []).filter(ex => ex.name && ex.sets && ex.sets.length > 0);
    });
    data.sessions = data.sessions.filter(s => s.exercises && s.exercises.length > 0);
    if (!data.sessions.length) return json_({status:'error', error:'Aucune séance trouvée dans le document.'});
    data.typesNormalises = typesNormalises;   // information AGREGEE, un nombre et rien d'autre

    return json_({status:'ok', data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
// Import d'un plan alimentaire (diététicien : photo/PDF) → repas structurés
function handleImportMealPlan_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const images = body.images || [];
    if (!images.length) return json_({status:'error', error:'Aucun fichier reçu'});
    const diet = String(body.diet || '');

    const userContent = images.map(img => {
      if (img.isText || img.type === 'text/plain') {
        return {type:'text', text:'[Fichier : '+(img.name||'document')+']\n\n'+img.data};
      }
      if (img.type === 'application/pdf') {
        return {type:'document', source:{type:'base64', media_type:'application/pdf', data:img.data}};
      }
      return {type:'image', source:{type:'base64', media_type:img.type||'image/jpeg', data:img.data}};
    });

    userContent.push({
      type: 'text',
      text: 'Analyse ce document (plan alimentaire d\'un(e) diététicien(ne) / nutritionniste) et extrais TOUS les repas.\n\nRetourne UNIQUEMENT un objet JSON valide, sans texte avant ni après, sans balises markdown, avec cette structure exacte :\n{"planName":"nom ou objectif du plan","days":[{"label":"Lundi","meals":[{"name":"Petit-déjeuner","foods":["3 œufs","50g de flocons d\'avoine","1 banane"],"kcal":450,"prot":30,"carbs":45,"fat":15}]}]}\n\nRÈGLES STRICTES :\n\n1. JOURS :\n- Si le plan détaille plusieurs jours (Lundi, Mardi… ou Jour 1, Jour 2…) → un objet par jour dans "days", label = le nom du jour.\n- Si le plan décrit UNE journée type (sans distinction de jours) → un seul jour, label = "Journée type".\n- Maximum 7 jours.\n\n2. REPAS :\n- Chaque repas (Petit-déjeuner, Collation, Déjeuner, Goûter, Dîner, Pré/Post-training…) = un objet dans "meals". name = le nom du repas tel qu\'écrit.\n- "foods" = liste des aliments avec leurs quantités, un aliment par entrée, texte fidèle au document (ex. "150g de riz basmati", "200g de poulet").\n\n3. MACROS ET CALORIES :\n- Si le document indique les kcal/protéines/glucides/lipides par repas → reprends-les (nombres entiers, en grammes pour prot/carbs/fat).\n- Si NON indiqués → estime-les au mieux à partir des aliments et quantités (valeurs réalistes). Ne mets jamais 0 si le repas contient des aliments.\n\n4. FIDÉLITÉ : n\'invente pas de repas absents. Ne modifie pas les quantités données. Reprends le plan tel quel.'
        + (diet ? '\n\n5. RÉGIME DE L\'UTILISATEUR : '+diet+'. Si un aliment du plan ne respecte PAS ce régime, garde-le quand même (c\'est le plan du diététicien) mais ajoute " ⚠️" à la fin de la ligne de cet aliment.' : '')
        + '\n\nRéponds UNIQUEMENT avec le JSON, aucun autre texte.'
    });

    const hasText = images.some(img => img.isText || img.type === 'text/plain');
    const hasPdf  = images.some(img => img.type === 'application/pdf');
    const model = (images.length > 1 || hasText || hasPdf) ? 'claude-sonnet-4-6' : 'claude-haiku-4-5-20251001';

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model: model,
        max_tokens: 8192,
        messages: [{role: 'user', content: userContent}]
      }),
      muteHttpExceptions: true
    });

    const rawText = resp.getContentText();
    console.log('[importMealPlan] Réponse brute Claude :', rawText.substring(0, 3000));

    const result = JSON.parse(rawText);
    const text = (result.content && result.content[0] && result.content[0].text) || '';

    const stripped = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Extraction échouée. Réponse IA : '+text.substring(0,300)});

    const cleaned = match[0]
      .replace(/‘|’/g, "'")
      .replace(/“|”/g, '"')
      .replace(/\r\n|\r/g, '\\n')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

    let data;
    try {
      data = JSON.parse(cleaned);
    } catch(parseErr) {
      console.error('[importMealPlan] JSON invalide :', parseErr.message, '| Extrait :', cleaned.substring(0,500));
      return json_({status:'error', error:'JSON invalide : '+parseErr.message+'. Réponse IA : '+text.substring(0,200)});
    }

    // Normaliser
    data.planName = String(data.planName || '');
    if (!data.days || !Array.isArray(data.days)) data.days = [];
    data.days = data.days.slice(0, 7);
    data.days.forEach(day => {
      day.label = String(day.label || '');
      (day.meals || []).forEach(m => {
        m.name  = String(m.name || 'Repas');
        m.foods = Array.isArray(m.foods) ? m.foods.map(f => String(f)).filter(Boolean) : [];
        m.kcal  = parseInt(m.kcal)  || 0;
        m.prot  = parseInt(m.prot)  || 0;
        m.carbs = parseInt(m.carbs) || 0;
        m.fat   = parseInt(m.fat)   || 0;
      });
      day.meals = (day.meals || []).filter(m => m.foods.length > 0);
    });
    data.days = data.days.filter(d => d.meals && d.meals.length > 0);
    if (!data.days.length) return json_({status:'error', error:'Aucun repas trouvé dans le document.'});

    return json_({status:'ok', data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
// Journal alimentaire : estime kcal + macros d'une description libre (texte)
function handleEstimateFood_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const desc = String(body.description || '').trim();
    if (!desc) return json_({status:'error', error:'Description vide'});

    const prompt = 'Tu es un expert en nutrition. Estime les valeurs nutritionnelles TOTALES de ce que la personne a mangé.\n\n'
      + 'Repas décrit : "' + desc + '"\n\n'
      + 'Retourne UNIQUEMENT un objet JSON valide, sans texte avant ni après, sans balises markdown :\n'
      + '{"name":"résumé court du repas","g":320,"kcal":650,"prot":40,"carbs":70,"fat":18}\n\n'
      + 'Règles :\n'
      + '- kcal = calories totales (nombre entier).\n'
      + '- prot, carbs, fat = grammes totaux de protéines, glucides, lipides (nombres entiers).\n'
      + '- Si les quantités ne sont pas précisées, estime une portion normale.\n- g = le POIDS TOTAL en grammes sur lequel portent ces valeurs (nombre entier). C\'est le poids de l\'aliment lui-même, pas celui d\'un de ses composants : pour \"30 g de poudre de protéine\" c\'est 30, pas la quantité de protéines. Si la personne a précisé une quantité, reprends-la exactement. Sinon, donne le poids de la portion que tu as supposée. Omets g SEULEMENT si un poids n\'a aucun sens (une boisson comptée en verres, un plat que tu ne sais pas peser).\n'
      + '- name = résumé court et propre du repas (max 40 caractères).\n'
      + '- Sois réaliste, ne mets jamais 0 kcal si un aliment est cité.\n'
      + 'Réponds UNIQUEMENT avec le JSON.';

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {'Content-Type':'application/json', 'x-api-key':apiKey, 'anthropic-version':'2023-06-01'},
      payload: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 400,
        messages: [{role:'user', content: prompt}]
      }),
      muteHttpExceptions: true
    });

    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const stripped = text.replace(/```json\s*/gi,'').replace(/```\s*/g,'').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Estimation échouée'});

    let d;
    try { d = JSON.parse(match[0]); }
    catch(e){ return json_({status:'error', error:'JSON invalide'}); }

    /* ⚖️ LE POIDS SUPPOSÉ EST RENVOYÉ (23/08/2026, ft-v975). Michel, devant une huile d'olive
       estimée par l'IA : « je ne peux pas mettre de poids ». Le modèle choisissait une portion
       en silence — l'app n'avait donc AUCUN repère pour la rescaler.
       ⛔ Il n'est jamais inventé : `g` absent reste absent, et l'app se rabat sur des portions
       plutôt que d'afficher un poids qu'elle aurait deviné (R29).
       ⛔ Et il est BORNÉ : au-delà de 5 kg pour un repas, c'est une hallucination, pas une
       portion — mieux vaut aucun repère qu'un repère faux. */
    var _g = parseInt(d.g);
    var out = {status:'ok',
      name:  String(d.name || desc).slice(0, 60),
      kcal:  Math.max(0, parseInt(d.kcal)  || 0),
      prot:  Math.max(0, parseInt(d.prot)  || 0),
      carbs: Math.max(0, parseInt(d.carbs) || 0),
      fat:   Math.max(0, parseInt(d.fat)   || 0)
    };
    if (!isNaN(_g) && _g > 0 && _g <= 5000) out.g = _g;
    return json_(out);
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// Lecture du tableau nutritionnel depuis une photo (Claude vision) → valeurs POUR 100 g
function handleFoodLabel_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});
  try {
    const img = body.image || {};
    if (!img.data) return json_({status:'error', error:'Image manquante'});
    const prompt = 'Tu regardes la photo du tableau des VALEURS NUTRITIONNELLES d\'un produit alimentaire. '
      + 'Lis les valeurs POUR 100 g (colonne "pour 100 g"). Si seule une portion est indiquee, convertis en pour-100g. '
      + 'Retourne UNIQUEMENT un JSON valide, sans texte ni markdown :\n'
      + '{"name":"nom du produit si visible sinon vide","kcal100":99,"prot100":6.1,"carbs100":10,"fat100":3.2,"serving":205}\n\n'
      + 'Regles :\n'
      + '- kcal100 = calories POUR 100 g (depuis les kcal, JAMAIS les kJ).\n'
      + '- prot100/carbs100/fat100 = grammes POUR 100 g (proteines/glucides/lipides), garde 1 decimale si presente.\n'
      + '- serving = taille d\'une portion en grammes si indiquee, sinon 0.\n'
      + '- Si le tableau est illisible ou absent, renvoie {"error":"illisible"}.\n'
      + 'Reponds UNIQUEMENT avec le JSON.';
    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method:'post',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01'},
      payload: JSON.stringify({
        model:'claude-haiku-4-5-20251001',
        max_tokens:400,
        messages:[{role:'user', content:[
          {type:'image', source:{type:'base64', media_type:(img.type||'image/jpeg'), data:img.data}},
          {type:'text', text:prompt}
        ]}]
      }),
      muteHttpExceptions:true
    });
    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const stripped = text.replace(/```json\s*/gi,'').replace(/```\s*/g,'').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Lecture echouee'});
    let d; try { d = JSON.parse(match[0]); } catch(e){ return json_({status:'error', error:'JSON invalide'}); }
    if (d.error) return json_({status:'error', error:String(d.error)});
    return json_({status:'ok',
      name: String(d.name||'').slice(0,60),
      kcal100: Math.max(0, parseFloat(d.kcal100)||0),
      prot100: Math.max(0, parseFloat(d.prot100)||0),
      carbs100: Math.max(0, parseFloat(d.carbs100)||0),
      fat100: Math.max(0, parseFloat(d.fat100)||0),
      serving: Math.max(0, parseFloat(d.serving)||0)
    });
  } catch(err) { return json_({status:'error', error: err.message}); }
}

// ───────────────────────────────────────────────────────────
// Lit le NUMERO d'un code-barres sur une photo (l'IA lit les chiffres imprimes
// sous les barres) -> renvoie la suite de chiffres, que l'app cherche ensuite
// gratuitement dans Open Food Facts. Pour les produits ou le scan camera galere.
function handleReadBarcode_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});
  try {
    const img = body.image || {};
    if (!img.data) return json_({status:'error', error:'Image manquante'});
    const prompt = 'Tu regardes la photo d\'un CODE-BARRES de produit (les barres noires verticales avec des chiffres imprimes juste en dessous). '
      + 'Lis le NUMERO du code-barres : la suite de chiffres imprimee sous les barres (en general 8, 12 ou 13 chiffres, format EAN ou UPC). '
      + 'Retourne UNIQUEMENT un JSON valide, sans texte ni markdown :\n'
      + '{"barcode":"3017620422003"}\n\n'
      + 'Regles :\n'
      + '- barcode = uniquement les chiffres, sans espaces ni tirets.\n'
      + '- Renvoie SEULEMENT le code-barres principal du produit (le long numero sous les barres). Ignore les autres numeros visibles (prix, numero de lot, dates, poids).\n'
      + '- Si aucun code-barres n\'est lisible, renvoie {"error":"illisible"}.\n'
      + 'Reponds UNIQUEMENT avec le JSON.';
    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method:'post',
      headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01'},
      payload: JSON.stringify({
        model:'claude-haiku-4-5-20251001',
        max_tokens:100,
        messages:[{role:'user', content:[
          {type:'image', source:{type:'base64', media_type:(img.type||'image/jpeg'), data:img.data}},
          {type:'text', text:prompt}
        ]}]
      }),
      muteHttpExceptions:true
    });
    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const stripped = text.replace(/```json\s*/gi,'').replace(/```\s*/g,'').trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Lecture echouee'});
    let d; try { d = JSON.parse(match[0]); } catch(e){ return json_({status:'error', error:'JSON invalide'}); }
    if (d.error) return json_({status:'error', error:String(d.error)});
    var code = String(d.barcode||'').replace(/\D/g,'');
    if (code.length < 8) return json_({status:'error', error:'Code-barres illisible'});
    return json_({status:'ok', barcode: code});
  } catch(err) { return json_({status:'error', error: err.message}); }
}

// ───────────────────────────────────────────────────────────
function handleMorphoAnalysis_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const images = body.images || [];
    if (!images.length) return json_({status:'error', error:'Aucune image reçue'});
    const gender = body.gender || 'H';
    const gLabel = gender === 'F' ? 'femme' : 'homme';

    const userContent = images.map(img => ({
      type: 'image',
      source: { type: 'base64', media_type: img.type || 'image/jpeg', data: img.data }
    }));

    userContent.push({
      type: 'text',
      text: `Analyse les photos de cet(te) ${gLabel} et détermine sa morphologie.\n\nRetourne UNIQUEMENT un objet JSON valide sans texte avant ou après :\n${gender === 'F'
        ? '{"morpho":"H|A|V|X|O","morphotype":"ecto|meso|endo","bodyComp":"description courte de la composition corporelle estimée","strengths":"points forts morphologiques en 1-2 phrases","advice":"conseils nutrition et entraînement personnalisés selon la morphologie en 2-3 phrases"}'
        : '{"morpho":"H|A|T|V|O","morphotype":"ecto|meso|endo","bodyComp":"description courte de la composition corporelle estimée","strengths":"points forts morphologiques en 1-2 phrases","advice":"conseils nutrition et entraînement personnalisés selon la morphologie en 2-3 phrases"}'}\n\nMorphologies ${gender === 'F' ? 'femme' : 'homme'} :\n${gender === 'F'
        ? '- H: Rectangle (épaules/taille/hanches similaires)\n- A: Poire (hanches plus larges)\n- V: Triangle inversé (épaules plus larges)\n- X: Sablier (taille très marquée)\n- O: Ronde (ventre proéminent)'
        : '- H: Rectangle\n- A: Triangle (hanches plus larges)\n- T: Trapèze (épaules légèrement plus larges)\n- V: Triangle inversé (épaules beaucoup plus larges)\n- O: Ovale (ventre proéminent)'}\nMorphotypes : ecto=mince/métabolisme rapide, meso=athlétique, endo=rond/métabolisme lent`
    });

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{role: 'user', content: userContent}]
      }),
      muteHttpExceptions: true
    });

    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Analyse impossible. Réessaie avec des photos plus nettes.'});

    const data = JSON.parse(match[0]);
    return json_({status:'ok', data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ───────────────────────────────────────────────────────────
// Étude du corps — bilan morpho-postural profond (posture, insertions,
// équilibre, exercices correctifs) en tenant compte de la santé.
function handleBodyStudy_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});

  try {
    const images = body.images || [];
    if (!images.length) return json_({status:'error', error:'Aucune image reçue'});
    const gender = body.gender === 'F' ? 'femme' : 'homme';
    const age = body.age || '?';
    const goal = body.goal || 'muscle';
    const discipline = body.discipline || 'muscu';
    const health = body.health || {};
    const conditions = (health.conditions || []).join(', ');
    const injuries = (health.injuries || []).map(function(i){ return (i.zone||'') + (i.status?' ('+i.status+')':''); }).join(', ');
    const healthNotes = (health.notes || '').trim();
    const healthTxt = (conditions || injuries || healthNotes)
      ? ('Conditions: ' + (conditions||'aucune') + ' | Blessures: ' + (injuries||'aucune') + (healthNotes?(' | Notes: '+healthNotes):''))
      : 'Aucune information santé fournie';

    // Mode « super testeur » : analyse plus poussée + comparaison avec la série précédente
    const deep = body.deep === true;
    const prevImages = (body.compare === true && Array.isArray(body.prevImages)) ? body.prevImages : [];
    const compare = prevImages.length > 0;

    const userContent = images.map(function(img){
      return { type:'image', source:{ type:'base64', media_type: img.type || 'image/jpeg', data: img.data } };
    });
    // Rappel du rôle de chaque photo (les labels sont envoyés par le front)
    const labelLine = images.map(function(img){ return img.label; }).filter(Boolean).join(', ');
    // Photos de la série précédente (pour la comparaison d'évolution)
    prevImages.forEach(function(img){
      userContent.push({ type:'image', source:{ type:'base64', media_type: img.type || 'image/jpeg', data: img.data } });
    });

    var promptText = 'Tu es un coach expert en morphologie, posture et biomécanique. Analyse ces photos d\'un(e) ' + gender + ' de ' + age + ' ans '
      + '(objectif: ' + goal + ', discipline: ' + discipline + '). '
      + (compare
          ? ('Les ' + images.length + ' PREMIÈRES photos = SÉRIE ACTUELLE (ordre: ' + (labelLine||'non précisé') + '). Les ' + prevImages.length + ' SUIVANTES = SÉRIE PRÉCÉDENTE du ' + (body.prevDate||'?') + (body.prevAnalysis?(' (résumé du bilan précédent: ' + String(body.prevAnalysis).slice(0,400) + ')'):'') + '. Compare la série actuelle à la précédente. ')
          : ('Photos fournies (dans l\'ordre): ' + (labelLine||'non précisé') + '. '))
      + 'Les poses relâchées montrent la posture, les poses contractées révèlent le développement réel et les asymétries.\n\n'
      + 'PROFIL SANTÉ: ' + healthTxt + '. Tes suggestions d\'exercices DOIVENT respecter ces contraintes (éviter/adapter les mouvements à risque) et le mentionner dans "healthNotes".\n\n'
      + 'Analyse ' + (deep?'de façon TRÈS complète et détaillée':'') + ': la stature et la posture (bascule du bassin, épaules enroulées/asymétriques, dos), les insertions musculaires visibles (longueur des muscles, points forts génétiques), l\'ÉQUILIBRE du corps (gauche/droite, haut/bas, agonistes/antagonistes ex. pectoraux vs dos), les points forts et les groupes en retard, et propose des exercices correctifs concrets et prioritaires.\n\n'
      + 'Reste bienveillant, factuel et prudent. Ne pose JAMAIS de diagnostic médical.\n\n'
      + 'Retourne UNIQUEMENT un objet JSON valide, sans texte avant/après, avec EXACTEMENT ces clés:\n'
      + '{' + (compare?'"evolution":"compare la série actuelle à la précédente: ce qui a progressé, ce qui a fondu/pris, les changements de posture/équilibre visibles — en 2-4 phrases concrètes et motivantes",':'') + '"stature":"posture et stature en 2-3 phrases","insertions":"insertions musculaires notables en 2-3 phrases","balance":"évaluation de l\'équilibre gauche/droite, haut/bas, avant/arrière — dis clairement si le corps est globalement équilibré ou non et pourquoi","strengths":"points forts en 1-2 phrases","weaknesses":"groupes musculaires ou zones en retard en 1-2 phrases","exercises":[{"zone":"groupe/zone ciblée","exercises":"2-3 exercices concrets","why":"pourquoi (court)"}],"healthNotes":"comment la santé a été prise en compte / mouvements à éviter ou adapter en 1-2 phrases","summary":"synthèse motivante en 1-2 phrases"}';

    userContent.push({ type:'text', text: promptText });

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: { 'Content-Type':'application/json', 'x-api-key': apiKey, 'anthropic-version':'2023-06-01' },
      payload: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: (deep || compare) ? 3072 : 2048,
        messages: [{ role:'user', content: userContent }]
      }),
      muteHttpExceptions: true
    });

    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Analyse impossible. Réessaie avec des photos plus nettes et bien cadrées.'});

    const data = JSON.parse(match[0]);
    return json_({status:'ok', data: data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ── Bilan corporel : lire une photo de rapport de balance pro → JSON des valeurs ──
function handleImportBodyScan_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});
  try {
    // Accepte soit un tableau d'images (tranches d'un long rapport), soit une seule image
    var imgs = (Array.isArray(body.images) && body.images.length)
      ? body.images
      : (body.image ? [{ data: body.image, type: body.imageType || 'image/jpeg' }] : []);
    if (!imgs.length) return json_({status:'error', error:'Aucune image reçue'});
    const multi = imgs.length > 1;
    const userContent = imgs.map(function(im){
      return { type:'image', source:{ type:'base64', media_type: im.type || 'image/jpeg', data: im.data } };
    });
    userContent.push(
      { type:'text', text:
          (multi
            ? ('Ces ' + imgs.length + ' images sont des TRANCHES horizontales successives (de HAUT en BAS, dans l\'ordre) d\'UN SEUL et même rapport de composition corporelle (balance à impédance, type InBody/MyBodyCheck) — un léger recouvrement existe entre elles. Combine-les pour lire le rapport ENTIER. ')
            : 'Ceci est la photo d\'un rapport de composition corporelle (balance à impédance, type InBody/MyBodyCheck). ')
        + 'Lis TOUT le rapport, y compris les sections annexes ("Autres indicateurs", "Score corporel", "Analyse corporelle", "Mon coaching Expert", analyses segmentaires). '
        + 'IMPORTANT : dans les tableaux, une valeur est souvent suivie d\'une PLAGE de référence entre parenthèses '
        + '(ex. "87.50 (60.6-82.0)" ou "18.3 (8.6-17.1)"). Prends UNIQUEMENT le premier nombre (la mesure réelle), IGNORE la plage entre parenthèses.\n'
        + 'Il existe des DIZAINES de balances connectées différentes (Feelfit, InBody, MyBodyCheck, Renpho, Withings, Xiaomi…), avec des libellés, unités et langues variés. Ne te limite PAS à des mots exacts : COMPRENDS le SENS de chaque valeur et mappe-la à la bonne clé, quel que soit le libellé. Chaque clé (et son UNITÉ à respecter) :\n'
        + '- weight = poids total du corps, en kg\n'
        + '- bf = pourcentage de masse grasse (body fat), en %\n'
        + '- fatMass = masse grasse, en kg\n'
        + '- muscle = masse musculaire totale, en kg\n'
        + '- skMuscle = masse musculaire squelettique, en kg (⚠️ jamais un %)\n'
        + '- bone = masse osseuse, en kg\n'
        + '- water = eau corporelle totale, en kg (⚠️ jamais un %)\n'
        + '- protein = protéines, en kg (⚠️ jamais un %)\n'
        + '- visceral = niveau / indice de graisse viscérale, petit nombre entier\n'
        + '- bmr = métabolisme de base (BMR / TMB / taux métabolique de base), en kcal\n'
        + '- metaAge = âge corporel / âge métabolique, en années\n'
        + '- imc = IMC / BMI\n'
        + '- bodyScore = score/note corporel(le) global(e) sur 100 (si présent)\n'
        + '- leanMass = masse maigre / masse corporelle maigre / masse sans graisse, en kg\n'
        + '- subFat = graisse sous-cutanée, en %\n'
        + '- smi = indice de masse musculaire squelettique, en kg/m²\n'
        + '- date = date des mesures, au format YYYY-MM-DD\n'
        + 'DÉTAIL PAR SEGMENT — TRÈS IMPORTANT, NE LE ZAPPE PAS : ces valeurs sont souvent DESSINÉES SUR DES SCHÉMAS DU CORPS (silhouettes), avec des nombres à GAUCHE et à DROITE de la figure. Il y a en général DEUX schémas : un pour la GRAISSE (ex. section "Analyse segmentaire de la graisse") et un pour le MUSCLE (ex. "Équilibre musculaire" / "masse musculaire"). Lis les DEUX. Pour chaque membre, le grand nombre en kg (ex. "0.9 kg", "9.3 kg", "4.0 kg", "11.4 kg") est la valeur — ignore le % et les mots Normal/Élevé/Trop élevé. Mappe : bras gauche/droit → armMuscleL/armMuscleR et armFatL/armFatR ; tronc → trunkMuscle et trunkFat ; jambe gauche/droite → legMuscleL/legMuscleR et legFatL/legFatR (G/gauche/L à gauche, D/droite/R à droite). Si ces schémas sont présents, REMPLIS ces champs — ne les laisse pas vides.\n'
        + '⚠️ RÈGLE D\'UNITÉ ABSOLUE : un champ en kg ne prend QUE des valeurs en kg. Si une donnée n\'est disponible qu\'en POURCENTAGE (ex. "Muscle squelettique 54.7%", "Eau corporelle 61.2%", "Protéine 19.3%", "Taux de ...%"), laisse le champ kg correspondant à null — ne mets JAMAIS un pourcentage dans un champ kg. Ignore "Poids idéal", "Niveau d\'obésité", et toute valeur que tu ne peux pas rattacher avec certitude à une clé.\n'
        + 'Retourne UNIQUEMENT un objet JSON valide, sans aucun texte avant ou après, avec EXACTEMENT ces clés '
        + '("." comme séparateur décimal, null seulement si la valeur est vraiment absente ou illisible) :\n'
        + '{"date":...,"weight":...,"bf":...,"fatMass":...,"muscle":...,"skMuscle":...,"bone":...,"water":...,"protein":...,"visceral":...,"bmr":...,"metaAge":...,"imc":...,'
        + '"bodyScore":...,"leanMass":...,"subFat":...,"smi":...,'
        + '"armMuscleL":...,"armMuscleR":...,"trunkMuscle":...,"legMuscleL":...,"legMuscleR":...,"armFatL":...,"armFatR":...,"trunkFat":...,"legFatL":...,"legFatR":...}. '
        + 'Efforce-toi de remplir un MAXIMUM de champs (ils sont presque tous présents sur ce type de rapport). N\'invente aucun chiffre.' }
    );
    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method:'post',
      headers:{ 'Content-Type':'application/json', 'x-api-key':apiKey, 'anthropic-version':'2023-06-01' },
      // Haiku 4.5 : bien plus RAPIDE que Sonnet (~5-10 s au lieu de 30-60 s) → la réponse revient
      // avant qu'iOS Safari ne coupe la requête longue (« TypeError: Load failed »). Le rapport est
      // un document net imprimé → Haiku lit les chiffres sans souci (2026-07-13).
      payload: JSON.stringify({ model:'claude-haiku-4-5', max_tokens:1024, messages:[{role:'user', content:userContent}] }),
      muteHttpExceptions:true
    });
    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Lecture impossible. Réessaie avec une photo plus nette et bien cadrée.'});
    const data = JSON.parse(match[0]);
    // 🩹 Replis DÉTERMINISTES — jamais d'IA là où une multiplication suffit, on ne complète
    // que depuis des valeurs réellement LUES, et on n'écrase jamais une valeur lue.
    // Étendus le 31/07/2026 (audit « famille du bug d'Eline ») : la masse grasse en kg et le
    // % de masse grasse se déduisent l'un de l'autre quand le poids est lu — beaucoup de
    // balances n'affichent que l'un des deux. L'ordre compte : fatMass/bf AVANT leanMass,
    // pour que la chaîne aboutisse (bf → fatMass → leanMass). Même règle côté app (state.js).
    if ((data.fatMass == null || !isFinite(Number(data.fatMass))) &&
        isFinite(Number(data.weight)) && Number(data.weight) > 0 &&
        isFinite(Number(data.bf)) && Number(data.bf) > 0 && Number(data.bf) < 100) {
      data.fatMass = Math.round(Number(data.weight) * Number(data.bf) / 100 * 10) / 10;
    }
    if ((data.bf == null || !isFinite(Number(data.bf))) &&
        isFinite(Number(data.weight)) && Number(data.weight) > 0 &&
        isFinite(Number(data.fatMass)) && Number(data.fatMass) > 0 &&
        Number(data.fatMass) < Number(data.weight)) {
      data.bf = Math.round(Number(data.fatMass) / Number(data.weight) * 1000) / 10;
    }
    // (30/07/2026, rapport MyBodyCheck d'Eline) : le modèle de lecture
    // rate parfois la « masse maigre » dans la section « Autres indicateurs ». Or elle se DÉDUIT :
    // masse maigre = poids − masse grasse (vérifié sur son rapport : 51.85 − 14.1 = 37.75 ≈ 37.8).
    if ((data.leanMass == null || !isFinite(Number(data.leanMass))) &&
        isFinite(Number(data.weight)) && Number(data.weight) > 0 &&
        isFinite(Number(data.fatMass)) && Number(data.fatMass) > 0 &&
        Number(data.fatMass) < Number(data.weight)) {
      data.leanMass = Math.round((Number(data.weight) - Number(data.fatMass)) * 10) / 10;
    }
    return json_({status:'ok', data: data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ── Bilan sanguin : lit un ou plusieurs pages de résultats de laboratoire → JSON des marqueurs ──
// MÉDICAL : on EXTRAIT seulement (valeur + unité + intervalle de référence du labo). Aucune interprétation.
function handleImportBloodTest_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', error:'Clé API Anthropic non configurée'});
  try {
    var imgs = (Array.isArray(body.images) && body.images.length)
      ? body.images
      : (body.image ? [{ data: body.image, type: body.imageType || 'image/jpeg' }] : []);
    if (!imgs.length) return json_({status:'error', error:'Aucune image reçue'});
    const multi = imgs.length > 1;
    const userContent = imgs.map(function(im){
      return { type:'image', source:{ type:'base64', media_type: im.type || 'image/jpeg', data: im.data } };
    });
    userContent.push(
      { type:'text', text:
          (multi
            ? ('Ces ' + imgs.length + ' images sont les PAGES successives (dans l\'ordre) d\'UN SEUL et même compte-rendu de laboratoire d\'analyses de sang. Lis-les toutes. ')
            : 'Ceci est un compte-rendu de laboratoire d\'analyses de sang. ')
        + 'Extrais TOUS les marqueurs biologiques présents (numération/hémogramme, biochimie, rein, foie, fer, vitamines, électrolytes, glycémie, lipides, hormones/thyroïde, etc.). '
        + 'Pour CHAQUE marqueur, prends : le nom exact, la valeur mesurée (la plus récente si plusieurs colonnes de dates), l\'unité, et l\'intervalle de référence du labo (borne basse et haute). '
        + 'Quand une valeur est donnée en 2 unités (ex. "16,7 g/dL" et une autre ligne), garde la ligne principale (celle avec l\'intervalle le plus lisible). '
        + 'N\'INTERPRÈTE RIEN, ne dis pas si c\'est normal ou non, n\'ajoute aucun commentaire médical : tu ne fais que RECOPIER les chiffres du rapport. N\'invente aucune valeur. '
        + 'Récupère aussi la DATE de prélèvement (format YYYY-MM-DD) si présente.\n'
        + 'Réponds UNIQUEMENT par un objet JSON valide, sans texte avant/après, de cette forme EXACTE :\n'
        + '{"date":"YYYY-MM-DD ou null","markers":[{"name":"Ferritine","group":"Fer & vitamines","value":293,"unit":"µg/L","low":30,"high":400}, ...]}\n'
        + 'Le champ "group" = une catégorie courte que tu déduis (ex. "Hémogramme", "Rein", "Foie", "Fer & vitamines", "Électrolytes", "Glycémie & lipides", "Thyroïde"). '
        + 'value = nombre. low/high = bornes de l\'intervalle (nombres) ou null si absentes/texte du type "< 50" (dans ce cas low=null, high=50) ou "> 10" (low=10, high=null).' }
    );
    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method:'post',
      headers:{ 'Content-Type':'application/json', 'x-api-key':apiKey, 'anthropic-version':'2023-06-01' },
      payload: JSON.stringify({ model:'claude-sonnet-4-6', max_tokens:4096, messages:[{role:'user', content:userContent}] }),
      muteHttpExceptions:true
    });
    const result = JSON.parse(resp.getContentText());
    const text = (result.content && result.content[0] && result.content[0].text) || '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json_({status:'error', error:'Lecture impossible. Réessaie avec des photos plus nettes.'});
    const data = JSON.parse(match[0]);
    return json_({status:'ok', data: data});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ── Boîte à idées des testeurs — stockage (lecture via doGet ?action=getIdees) ──
function handleTesterIdea_(body) {
  try {
    const ps = PropertiesService.getScriptProperties();
    let arr = [];
    try { arr = JSON.parse(ps.getProperty('TESTER_IDEAS') || '[]'); } catch(e) { arr = []; }
    arr.push({
      date:  body.date  || new Date().toISOString(),
      name:  String(body.name  || ''),
      email: String(body.email || ''),
      text:  String(body.text  || ''),
      photos: body.photos || 0
    });
    if (arr.length > 300) arr = arr.slice(-300); // garde les 300 dernières
    ps.setProperty('TESTER_IDEAS', JSON.stringify(arr));
    // Envoi mail avec les PHOTOS EN PIÈCES JOINTES (texte + photos ENSEMBLE — fix Christophe #13).
    // Les photos ne sont PAS stockées dans la propriété (trop lourdes) : elles vivent dans le mail.
    try {
      var atts = [];
      var imgs = body.images || [];
      for (var i = 0; i < imgs.length; i++) {
        if (imgs[i] && imgs[i].data) {
          try { atts.push(Utilities.newBlob(Utilities.base64Decode(imgs[i].data), imgs[i].type || 'image/jpeg', 'idee-' + (i + 1) + '.jpg')); } catch (eB) {}
        }
      }
      // Les DEUX boîtes (31/07/2026) : Michel attendait le mail sur sa boîte perso — il ne
      // surveillera pas deux boîtes. En dur comme PREMIUM_HARDCODED_ (les Script Properties
      // libres ne persistent pas de façon fiable sur ce projet).
      GmailApp.sendEmail(DESTINATAIRES_ADMIN_,
        '💡 Force Tracker — nouvelle idée' + (body.name ? ' de ' + body.name : ''),
        'Nouvelle idée dans la boîte à idées :\n\n'
        + 'Date : ' + (body.date || new Date().toISOString()) + '\n'
        + 'De   : ' + (body.name || '?') + ' <' + (body.email || '?') + '>\n'
        + 'Photos jointes : ' + atts.length + '\n\n'
        + '--- Idée ---\n' + (body.text || '(vide)') + '\n------------\n\n'
        + '— Force Tracker (boîte à idées automatique)',
        atts.length ? { attachments: atts } : {});
    } catch (eMail) { _logMailFail_('idee ' + (body.name || '?'), eMail); }
    return json_({status:'ok'});
  } catch(err) {
    return json_({status:'error', error: err.message});
  }
}

// ── Journal des ÉCHECS d'envoi de mail (31/07/2026, message de Christophe jamais reçu) ──
// Avant : un échec de GmailApp était avalé par un catch VIDE → panne de mail INVISIBLE,
// personne ne pouvait savoir qu'un maillon avait lâché. Maintenant chaque échec s'écrit
// ici (les 50 derniers), lisible via ?action=mailFails&token=… (même token que getIdees).
function _logMailFail_(quoi, err) {
  try {
    var sp = PropertiesService.getScriptProperties();
    var arr = [];
    try { arr = JSON.parse(sp.getProperty('MAIL_FAILS') || '[]'); } catch(e) { arr = []; }
    arr.push({ date: new Date().toISOString(), quoi: String(quoi || ''), err: String((err && err.message) || err || '?') });
    if (arr.length > 50) arr = arr.slice(-50);
    sp.setProperty('MAIL_FAILS', JSON.stringify(arr));
  } catch(e2) {}
}

// ───────────────────────────────────────────────────────────
function handleCoach_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) {
    return json_({reply: '🔑 Clé API Anthropic non configurée. Dans Apps Script : Projet > Paramètres > Propriétés du script, ajoute ANTHROPIC_API_KEY.'});
  }

  try {
    const history = (body.history || []).slice(-8);
    const ctx = body.context || '';
    const memory = body.coachMemory || '';

    // Construire le contenu du dernier message (texte + image optionnelle)
    let userContent;
    if (body.image) {
      userContent = [
        { type: 'image', source: { type: 'base64', media_type: body.imageType || 'image/jpeg', data: body.image } },
        { type: 'text', text: String(body.message || 'Analyse cette photo de mon corps.') }
      ];
    } else {
      userContent = String(body.message || '');
    }

    const messages = history.concat([{role:'user', content: userContent}]);

    const systemPrompt = String(ctx) +
      (memory ? '\n\nMÉMOIRE CONVERSATIONS PRÉCÉDENTES:\n' + memory : '');

    // Milo : modèle selon l'utilisateur (valeurs dans les Script Properties, pas en dur)
    var sp = PropertiesService.getScriptProperties();
    var coachModel = 'claude-haiku-4-5-20251001';
    var em = String(body.email || '').toLowerCase().trim();
    var perUser = {
      'michdu75@gmail.com':            sp.getProperty('COACH_MODEL_MICHEL'),
      'christophe@famillelanglois.fr': sp.getProperty('COACH_MODEL_CHRISTOPHE')
    };
    if (perUser[em]) coachModel = perUser[em];

    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {
        'Content-Type':      'application/json',
        'x-api-key':         apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model:      coachModel,
        max_tokens: 1024,
        system:     systemPrompt,
        messages:   messages
      }),
      muteHttpExceptions: true
    });

    const result = JSON.parse(resp.getContentText());
    const reply  = (result.content && result.content[0] && result.content[0].text) || 'Désolé, réessaie.';
    return json_({reply});
  } catch(err) {
    return json_({reply: 'Erreur Coach IA : ' + err.message});
  }
}

function handleGenerateMealPlan_(body) {
  var apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({status:'error', message:'Clé API manquante'});
  try {
    var ctx = String(body.context || '');
    var scope = body.scope || 'day';
    var startDate = body.startDate || new Date().toISOString().split('T')[0];
    var regenDay = body.regenDay || null;
    var regenMeal = body.regenMeal || null;
    var userMsg, maxTokens;
    if (regenMeal && regenDay) {
      userMsg = 'Régénère UNIQUEMENT le repas "' + regenMeal + '" pour la date ' + regenDay + '.\n'
        + 'Retourne UNIQUEMENT ce JSON (un seul repas) :\n'
        + '{"days":[{"date":"' + regenDay + '","meals":[{"name":"' + regenMeal + '","foods":["Aliment 1","Aliment 2"],"kcal":0,"prot":0,"carbs":0,"fat":0}]}]}';
      maxTokens = 512;
    } else {
      var days = scope === 'week' ? 7 : 1;
      var dates = [];
      var d0 = new Date(startDate + 'T12:00:00');
      for (var i = 0; i < days; i++) {
        var di = new Date(d0.getTime()); di.setDate(d0.getDate() + i);
        dates.push(di.toISOString().split('T')[0]);
      }
      userMsg = 'Génère un plan de repas pour ' + (days === 1 ? '1 jour' : '7 jours') + '.\n'
        + 'Dates exactes : ' + dates.join(', ') + '\n'
        + 'Retourne UNIQUEMENT le JSON, sans texte avant ou après.';
      maxTokens = scope === 'week' ? 3500 : 900;
    }
    var systemPrompt = 'Tu es un diététicien sportif. Génère un plan de repas adapté au profil fourni.\n\n'
      + 'RÈGLE ABSOLUE : réponds UNIQUEMENT avec du JSON valide, sans aucun texte avant ou après.\n\n'
      + 'Format exact (respecte les emojis dans "name") :\n'
      + '{"days":[{"date":"YYYY-MM-DD","meals":['
      + '{"name":"🌅 Petit-déjeuner","foods":["Avoine 80g","Œufs brouillés (3)","Lait 200ml"],"kcal":420,"prot":28,"carbs":55,"fat":12},'
      + '{"name":"🍽️ Déjeuner","foods":["Poulet grillé 150g","Riz basmati 100g","Brocolis 100g"],"kcal":580,"prot":45,"carbs":65,"fat":14},'
      + '{"name":"🌙 Dîner","foods":["Saumon 130g","Patate douce 150g","Haricots verts"],"kcal":480,"prot":38,"carbs":40,"fat":18},'
      + '{"name":"🍎 Collation","foods":["Yaourt grec 200g","Noix 20g"],"kcal":220,"prot":16,"carbs":12,"fat":11}'
      + ']}]}\n\n'
      + 'Règles :\n'
      + '- Exactement 4 repas par jour (Petit-déjeuner, Déjeuner, Dîner, Collation)\n'
      + '- 2 à 4 aliments par repas avec quantités précises (en grammes ou unités)\n'
      + '- Macros cohérentes avec le profil fourni, s\'additionnant proches des cibles\n'
      + '- Aliments réalistes et disponibles en France\n'
      + '- Sur 7 jours : varie les plats (pas le même dîner deux jours consécutifs)';
    var payload = {
      model: 'claude-haiku-4-5-20251001',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{role:'user', content: ctx + '\n\n' + userMsg}]
    };
    var resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01'},
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var result = JSON.parse(resp.getContentText());
    if (result.error) return json_({status:'error', message: result.error.message});
    var raw = (result.content && result.content[0] && result.content[0].text || '').trim();
    var parsed;
    try {
      var m = raw.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(m ? m[0] : raw);
    } catch(pe) { return json_({status:'error', message:'Format JSON invalide : '+raw.substring(0,100)}); }
    return json_({status:'ok', plan: parsed});
  } catch(err) { return json_({status:'error', message: err.message}); }
}

function handleSummarizeCoach_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
  if (!apiKey) return json_({summary: ''});
  try {
    const email = (body.email || '').toLowerCase().trim();
    const history = (body.history || []).slice(-16);
    const existing = body.existingMemory || '';
    const histText = history.map(function(m) {
      var role = m.role === 'user' ? 'Utilisateur' : 'Coach';
      var content = typeof m.content === 'string' ? m.content :
        (Array.isArray(m.content) ? m.content.filter(function(c){return c.type==='text';}).map(function(c){return c.text;}).join(' ') : '');
      return role + ': ' + content.substring(0, 400);
    }).join('\n');
    const prompt = (existing ? 'Mémoire existante : ' + existing + '\n\n' : '') +
      'Résume cette conversation coach/athlète en 2-3 phrases max (garde : objectifs, conseils clés, décisions, problèmes identifiés). Français uniquement.\n\nConversation :\n' + histText + '\n\nRésumé :';
    const resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      headers: {'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01'},
      payload: JSON.stringify({model:'claude-haiku-4-5-20251001',max_tokens:250,messages:[{role:'user',content:prompt}]}),
      muteHttpExceptions: true
    });
    const result = JSON.parse(resp.getContentText());
    const summary = (result.content && result.content[0] && result.content[0].text) || '';
    if (email && summary) {
      /* NUT-SYNC-02 phase A : le résumé est calculé HORS verrou (l'appel au modèle prend des secondes) ; seule la relecture-écriture du compte est sous le verrou commun. Verrou occupé : le résumé n'est pas écrit ici — l'appareil
         le garde (`coachMemory`) et le renvoie à son prochain `saveProfile`. */
      const _hv = _nutVerrouPrendre_();
      if (_hv) {
        try {
          const userData = loadUserData_(email) || {};
          if (!userData.profile) userData.profile = {};
          userData.profile.coachMemory = summary;
          userData.updatedAt = new Date().toISOString();
          saveUserData_(email, userData);
        } finally { _nutVerrouRendre_(_hv, 'summarizeCoach'); }
      }
    }
    /* Le modele est renvoye au client, comme dans worker.js : une provenance se MESURE,
       elle ne se devine pas cote client (regle d'or #16). Repli et chemin servi doivent
       dire la meme chose, sinon la provenance depend de la route empruntee. */
    return json_({summary, _model: 'claude-haiku-4-5-20251001'});
  } catch(err) {
    return json_({summary: '', error: err.message});
  }
}


// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// BACKUP DRIVE — 1 fichier JSON par jour dans ForceTracker-Backups/
// Politique : JAMAIS supprimé, JAMAIS écrasé (append-only).
// Si le trigger tourne 2× le même jour → suffixe -HH-mm dans le nom.
// Seul le script serveur a accès au dossier Drive.
// ═══════════════════════════════════════════════════════════

function _getDriveBackupFolder_() {
  const props = PropertiesService.getScriptProperties();
  const stored = props.getProperty('ft_backup_drive_folder_id');
  if (stored) {
    try { return DriveApp.getFolderById(stored); } catch(e) {}
  }
  const it = DriveApp.getFoldersByName('ForceTracker-Backups');
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder('ForceTracker-Backups');
  props.setProperty('ft_backup_drive_folder_id', folder.getId());
  Logger.log('[FT backup] Dossier Drive ID : ' + folder.getId());
  return folder;
}

/* 📬 M-02 (06/12/2026) — LES DEUX BOÎTES DE L'ADMIN, EN UN SEUL ENDROIT (R2). Avant : écrites en dur dans la boîte à idées. L'alerte de stockage les lit aussi ; M-04 n'aura
   qu'un endroit à déplacer. ⛔ Aucune adresse ne doit apparaître dans un courriel d'alerte, un journal ou une réponse : on les UTILISE, on ne les recopie pas. */
const DESTINATAIRES_ADMIN_ = 'forcetracker.app@gmail.com,michdu75@gmail.com';

/* 🔔 M-02 · S1 (06/12/2026) — LE RÉSERVOIR SE SURVEILLE ET PRÉVIENT AVANT DE LÂCHER.
   POURQUOI. Les comptes vivent dans les Script Properties : 500 Ko PARTAGÉS par tout le monde. Plein, TOUTES les sauvegardes échouent, pour tout le monde, en silence — c'est la panne
   du 29/07/2026 (102 %, plus aucune écriture pendant deux jours, vue par hasard). La carte « Santé du système » le montrait, mais personne ne la regarde tous les jours.
   COMMENT. `backupAllUserData_` tourne à 2 h et 14 h : elle mesure le réservoir et écrit à l'admin quand un seuil (70, 75, 85, 90 %) est franchi. Le marqueur `ALERTE_STOCKAGE` (quelques
   octets) garde le plus haut seuil déjà annoncé : pas de rafale, et il ne redescend que de 3 points (pas de courriel à chaque oscillation autour d'un seuil).
   ⛔ Le courriel ne contient QUE des nombres : jamais d'adresse, jamais de nom de clé (`plusGrosses` en contient). Si la sonde d'écriture est refusée, c'est URGENT, à chaque passage. */
const STOCKAGE_CAPACITE_ = 512000;               // hypothèse prudente (Google annonce 500 Ko) ; la mesure compte des caractères, presque des octets (les paquets sont en base64)
const STOCKAGE_PALIERS_ = [70, 75, 85, 90];      // % de remplissage qui déclenchent un courriel
const STOCKAGE_HYSTERESIS_ = 3;                  // points : le marqueur ne redescend qu'après une vraie baisse

/* UNE seule mesure (R2), lue par la carte « Santé du système » ET par l'alerte. `toutes` = tout le réservoir ; `sonde` = (facultatif) une fonction qui TENTE une écriture. */
function _etatReservoir_(toutes, sonde) {
  var cles = Object.keys(toutes || {});
  var total = 0, gros = 0, items = [];
  for (var i = 0; i < cles.length; i++) {
    var v = toutes[cles[i]];
    v = (v === null || v === undefined) ? '' : String(v);
    total += cles[i].length + v.length;
    if (cles[i].indexOf('u_') === 0 && cles[i].length + v.length > gros) gros = cles[i].length + v.length;
    items.push({ cle: cles[i], octets: v.length });
  }
  var ecriture = 'ok';
  if (typeof sonde === 'function') {
    try { sonde(); } catch (e) { ecriture = 'ECHEC: ' + e.message; }
  }
  return { total: total, pct: Math.round(total / (STOCKAGE_CAPACITE_ / 100)), nbCles: cles.length, plusGrosCompte: gros, ecriture: ecriture, items: items };
}

/* Le plus haut seuil atteint (0 sous le premier). */
function _stockagePalier_(pct) {
  var p = 0;
  for (var i = 0; i < STOCKAGE_PALIERS_.length; i++) if (pct >= STOCKAGE_PALIERS_[i]) p = STOCKAGE_PALIERS_[i];
  return p;
}

/* DÉCISION PURE (aucun service Google) : { envoyer: null | 'service' | 'seuil' | 'urgent', marqueur: nombre à écrire | null }.
   `marqueur` = le plus haut seuil déjà annoncé (null = jamais). Sonde refusée → URGENT, marqueur intact (il ne pourrait de toute façon pas s'écrire). */
function _stockageDecision_(pct, sondeOk, marqueur) {
  if (!sondeOk) return { envoyer: 'urgent', marqueur: null };
  var palier = _stockagePalier_(pct);
  if (marqueur === null) return { envoyer: 'service', marqueur: palier };           // premier passage : courriel de mise en service
  if (palier > marqueur) return { envoyer: 'seuil', marqueur: palier };
  if (marqueur > 0 && palier < marqueur && pct <= marqueur - STOCKAGE_HYSTERESIS_) return { envoyer: null, marqueur: palier };   // vraie redescente
  return { envoyer: null, marqueur: null };
}

function _stockageCourriel_(type, e) {
  var chiffres = 'Remplissage : ' + e.pct + ' % (' + e.total + ' sur ' + STOCKAGE_CAPACITE_ + ' caractères), ' + e.nbCles + ' clés.\n'
    + 'Plus gros compte : ' + e.plusGrosCompte + ' caractères.\n'
    + 'Test d\'écriture : ' + (e.ecriture === 'ok' ? 'accepté' : 'REFUSÉ') + '.\n';
  var pied = '\nSeuils d\'alerte : ' + STOCKAGE_PALIERS_.join(' %, ') + ' %. Détail : Profil → Admin → Santé du système.\n— Force Tracker (alerte stockage automatique)';
  if (type === 'urgent') {
    return { sujet: '🔴 URGENT Force Tracker — le stockage refuse d\'écrire (' + e.pct + ' %)',
             corps: 'URGENT : le réservoir des comptes REFUSE les écritures. Tant que ça dure, aucune sauvegarde en ligne n\'aboutit pour personne ; les données restent sur les téléphones.\n\n' + chiffres + pied };
  }
  if (type === 'service') {
    return { sujet: 'Force Tracker — alerte stockage activée : rempli à ' + e.pct + ' %',
             corps: 'Alerte stockage activée : tu recevras un courriel quand le réservoir franchira un seuil.\n\n' + chiffres + pied };
  }
  return { sujet: '⚠️ Force Tracker — stockage rempli à ' + e.pct + ' %',
           corps: 'Le réservoir des comptes vient de franchir un seuil.\n\n' + chiffres + pied };
}

function _alerteStockage_(props, toutes) {
  var etat = _etatReservoir_(toutes, function () { props.setProperty('PING_DIAG', new Date().toISOString()); });
  var brut = props.getProperty('ALERTE_STOCKAGE');
  var marq = (brut === null || brut === undefined || brut === '') ? null : parseInt(brut, 10);
  if (marq !== null && isNaN(marq)) marq = null;
  var d = _stockageDecision_(etat.pct, etat.ecriture === 'ok', marq);
  if (d.envoyer) {
    var c = _stockageCourriel_(d.envoyer, etat);
    GmailApp.sendEmail(DESTINATAIRES_ADMIN_, c.sujet, c.corps);        // ① d'abord envoyer…
  }
  if (d.marqueur !== null) props.setProperty('ALERTE_STOCKAGE', String(d.marqueur));   // ② …puis avancer le marqueur (si l'envoi a levé, on n'arrive pas ici : il sera retenté au passage suivant)
}

function backupAllUserData_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();
    const now = new Date();
    /* 🔔 M-02 · S1 — L'ALERTE DE STOCKAGE, dans SON PROPRE `try/catch`, AVANT Drive : une panne de Drive n'empêche pas l'alerte, une panne de l'alerte n'empêche pas la sauvegarde. */
    try { _alerteStockage_(props, all); }
    catch (eAl) { Logger.log('[FT alerte stockage] ' + String((eAl && eAl.message) || eAl).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 160)); }
    const folder = _getDriveBackupFolder_();

    const dateStr = Utilities.formatDate(now, 'Europe/Paris', 'yyyy-MM-dd');
    const timeStr = Utilities.formatDate(now, 'Europe/Paris', 'HH-mm');

    // backup-YYYY-MM-DD.json — si déjà présent (2e exécution du jour) → suffixe -HH-mm
    let fileName = 'backup-' + dateStr + '.json';
    if (folder.getFilesByName(fileName).hasNext()) {
      fileName = 'backup-' + dateStr + '-' + timeStr + '.json';
    }

    const userKeys = Object.keys(all).filter(k => k.startsWith('u_'));
    const users = [];
    /* 🔎 U-09 / F2-A′ (16/11/2026) — UNE SAUVEGARDE DOIT DIRE CE QU'ELLE N'A PAS PU ÉCRIRE. Avant : un compte dont `u_` ne se relit pas (illisible, tronqué) était SAUTÉ avec une ligne de journal, et le fichier annonçait
       `user_count` = les comptes réussis comme si c'étaient TOUS : 13 comptes sauvegardés pour 14 en ligne ne se voyait que par hasard (écart « 13 contre 14 » du 15/11, cause jamais établie). Maintenant le fichier porte
       `user_count_attendu` (les clés `u_` trouvées) et `erreurs` (la clé et la raison) : un compte manquant est LISIBLE dans la sauvegarde elle-même. Rien d'autre ne change (même fichier, mêmes `users`, `user_count` inchangé). */
    const erreurs = [];
    userKeys.forEach(k => {
      try {
        const data = JSON.parse(_unpackUser_(all[k]));
        const email = data.email || k.slice(2);
        /* ⛔⛔ LA SAUVEGARDE DOIT RESTER COMPLÈTE (règle d'or #3). Depuis la séparation du
           01/09, la santé n'est plus dans `u_` : sans cette lecture, la sauvegarde de
           demain aurait perdu les bilans sanguins et corporels de tout le monde — en
           silence, et on ne s'en apercevrait qu'au moment d'en avoir besoin.
           ⭐ Mais elle est rangée dans SA PROPRE SECTION, pas refondue dans `data` : le
           fichier reste restaurable en entier, et ce qui est sensible y est séparé de
           l'entraînement au lieu d'être mélangé. */
        let sante = null;
        try {
          const rs = _unpackUser_(all['h_' + email.toLowerCase().trim()]);
          if (rs) sante = JSON.parse(rs);
        } catch(eS) { Logger.log('[FT backup] santé illisible pour ' + k); erreurs.push({ cle: santeKey_(email), raison: 'santé illisible' }); }
        users.push({ email: email, data: data, sante: sante });
      } catch(e) {
        Logger.log('[FT backup] Parse err ' + k + ' : ' + e.message);
        erreurs.push({ cle: k, raison: String((e && e.message) || e).slice(0, 80) });
      }
    });

    folder.createFile(fileName, JSON.stringify({
      backed_up_at: now.toISOString(),
      user_count: users.length,
      user_count_attendu: userKeys.length,
      erreurs: erreurs,
      users: users
    }), 'application/json');

    /* M-19 : en mode ombre ou pointeur, des NOMBRES sur l'accord entre Drive et le réservoir (jamais un contenu ni une adresse). Son propre `try/catch` : la sauvegarde ne dépend pas de cet audit. Mode 0 : rien. */
    if (STOCKAGE_MODE_ >= 1) {
      try { const a = _m19Audit_(all); Logger.log('[FT M19] mode ' + a.mode + ' · comptes ' + a.comptes + ' · ok ' + a.ok + ' · écarts ' + a.ecarts + ' · absents ' + a.absents + ' · une copie ' + a.uneCopie + ' · illisibles ' + a.illisibles); }
      catch (eM) { Logger.log('[FT M19] audit impossible : ' + String((eM && eM.message) || eM).replace(/[^\s@]+@[^\s@]+/g, '[adresse]').slice(0, 80)); }
    }
    Logger.log('[FT backup Drive] ' + fileName + ' — ' + users.length + ' users' + (erreurs.length ? ' ⚠️ ' + erreurs.length + ' ERREUR(S) : ' + users.length + ' sauvegardés sur ' + userKeys.length + ' attendus' : ''));

    // Comptage des fichiers — alerte si le dossier grossit trop (jamais de suppression auto)
    try {
      let fileCount = 0;
      const fi = folder.getFiles();
      while (fi.hasNext()) { fi.next(); fileCount++; }
      if (fileCount > 1000) {
        Logger.log('[FT backup ⚠️ ALERTE DRIVE] ' + fileCount + ' fichiers dans ForceTracker-Backups/'
          + ' — penser à archiver manuellement (NE JAMAIS supprimer automatiquement).');
      } else {
        Logger.log('[FT backup Drive] Dossier : ' + fileCount + ' fichier(s) au total');
      }
    } catch(e) { /* quota check non bloquant */ }

  } catch(err) {
    Logger.log('[FT backup Drive] ERREUR : ' + err.message);
  }
}

// Migre les anciens onglets "Backup ..." du Sheet → Drive (sécurité d'abord).
// Idempotent : ne recrée pas un fichier déjà présent dans Drive.
function migrateSheetBackupsToDrive_() {
  const ss = _getSheet_();
  const folder = _getDriveBackupFolder_();
  const sheets = ss.getSheets().filter(s => s.getName().startsWith('Backup '));
  let migrated = 0, skipped = 0;

  sheets.forEach(sh => {
    const name = sh.getName(); // "Backup YYYY-MM-DD HH:mm"
    // → "backup-migration-YYYY-MM-DD-HHmm.json"
    const suffix = name.replace('Backup ', '').replace(' ', '-').replace(':', '');
    const fileName = 'backup-migration-' + suffix + '.json';

    if (folder.getFilesByName(fileName).hasNext()) { skipped++; return; }

    try {
      const rows = sh.getDataRange().getValues();
      const users = [];
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r[0]) continue;
        try {
          users.push({ email: r[0], data: JSON.parse(r[1]), backed_up_at: r[2] });
        } catch(e) {
          users.push({ email: r[0], raw_truncated: String(r[1]), backed_up_at: r[2] });
        }
      }
      folder.createFile(fileName, JSON.stringify({
        source: 'migration_from_sheet',
        sheet_name: name,
        migrated_at: new Date().toISOString(),
        user_count: users.length,
        users: users
      }), 'application/json');
      migrated++;
      Logger.log('[FT migrate] ' + fileName + ' — ' + users.length + ' users');
    } catch(e) {
      Logger.log('[FT migrate] Erreur ' + name + ' : ' + e.message);
    }
  });

  Logger.log('[FT migrate] Total : ' + migrated + ' migrés, ' + skipped + ' déjà présents.');
  return { migrated: migrated, skipped: skipped, total: sheets.length };
}

// Lance le backup une seule fois dans les 5 prochaines minutes (one-shot trigger)
function scheduleOneTimeBackup_() {
  ScriptApp.newTrigger('backupAllUserData_')
    .timeBased()
    .after(60 * 1000) // dans 1 minute
    .create();
  Logger.log('Déclencheur one-shot créé — backup dans ~1 min');
}

// ⭐ LE BOUTON « RÉPARER LA SAUVEGARDE », visible dans l'IDE (04/08/2026).
//
// ⚠️ POURQUOI CETTE FONCTION EXISTE, et pourquoi elle n'a PAS d'underscore final.
// On a découvert le 04/08 que la sauvegarde nocturne ne tournait plus depuis 36 JOURS,
// sans le moindre signal. Deux chemins étaient censés la réinstaller, et AUCUN des DEUX
// ne marchait :
//   ① l'URL `?action=installDailyBackup&t=…` → refusée, parce que le jeton est comparé à
//      la Script Property `BACKUP_TOKEN` qui ne contient pas cette valeur. Pire : quand le
//      jeton est faux, le `if` retombe sur le fourre-tout et répond « Unknown GET action ».
//      Un jeton invalide devient donc INDISCERNABLE d'une route inexistante — on cherche
//      un bug de route pendant que c'est un problème d'authentification.
//   ② « depuis l'IDE, Run > installDailyBackupTrigger_ » — consigne écrite juste ici, et
//      qui NE PEUT PAS marcher : dans Apps Script, une fonction dont le nom finit par `_`
//      est privée et n'apparaît JAMAIS dans le menu déroulant d'exécution.
//
// Autrement dit, le filet de sécurité avait deux cordes et les deux étaient coupées. Une
// procédure de secours qu'on ne teste jamais n'est pas une procédure de secours.
// D'où cette fonction PUBLIQUE (sans underscore) qui fait tout d'un coup et écrit le
// résultat dans les journaux, pour qu'on puisse VOIR qu'elle a marché.
// ─── SOUPAPE DE LA LECTURE STRICTE — rouvrir en 30 s, sans redéployer ──────────────────────
// Un correctif d'authentification qu'on ne peut pas annuler vite est un correctif dangereux :
// si quelque chose se passe mal, il faut pouvoir rendre l'accès AVANT de comprendre pourquoi.
// (C'est la règle d'or n°8 — « rollback en 1 ligne » — appliquée au backend.)
function ouvrirLectureTemporairement() {
  PropertiesService.getScriptProperties().setProperty('LECTURE_STRICTE', 'off');
  var relu = PropertiesService.getScriptProperties().getProperty('LECTURE_STRICTE');
  Logger.log(relu === 'off'
    ? '🔓 LECTURE ROUVERTE (ancien comportement). ⚠️ La fuite est de nouveau ouverte : à refermer dès que possible.'
    : '❌ ÉCHEC : la propriété ne s\'est pas enregistrée (relu : ' + relu + ').');
}
function refermerLecture() {
  PropertiesService.getScriptProperties().deleteProperty('LECTURE_STRICTE');
  var relu = PropertiesService.getScriptProperties().getProperty('LECTURE_STRICTE');
  Logger.log(!relu ? '🔒 LECTURE STRICTE ACTIVE — un compte sans code perso n\'est plus téléchargeable.'
                   : '❌ ÉCHEC : la propriété est toujours là (' + relu + ').');
}
// Dit qui est protégé et qui ne l'est pas, sans rien révéler d'autre qu'un oui/non.
function quiEstProtege() {
  var sp = PropertiesService.getScriptProperties();
  var strict = sp.getProperty('LECTURE_STRICTE') !== 'off';
  Logger.log('Lecture stricte : ' + (strict ? '🔒 ACTIVE' : '🔓 DÉSACTIVÉE (soupape ouverte)'));
  PREMIUM_HARDCODED_.forEach(function(e){
    var has = (sp.getProperty('auth_' + e) || '').length >= 20;
    Logger.log((has ? '🔒 ' : '🔓 ') + e + (has ? ' — code posé' : ' — AUCUN code'
      + (strict ? ' (lecture refusée, écriture toujours possible)' : ' (TÉLÉCHARGEABLE)')));
  });
}

// ─── JETON D'ADMINISTRATION — POSE ET VÉRIFICATION DEPUIS L'IDE ────────────────────────────
// ⚠️ POURQUOI CETTE FONCTION EXISTE (07/08/2026). Michel, en posant la propriété à la main :
// « google bloque à chaque fois ». Et c'est précisément cet argument — « les Script Properties
// ne persistent pas sur ce projet » — qui avait fait choisir, le 12/07, un HASH EN DUR dans le
// code… c'est-à-dire la faille elle-même. On ne peut donc pas se contenter d'espérer que le
// formulaire tienne : un correctif de sécurité qui dépend d'un formulaire capricieux n'est pas
// un correctif. Écrire la propriété DEPUIS LE CODE ne passe pas par ce formulaire du tout.
//
// ⚠️ ET LE SECRET NE TOUCHE JAMAIS LE DÉPÔT : la fonction le TIRE AU SORT et l'affiche dans le
// journal d'exécution. Michel le recopie une fois sur son téléphone. Rien à écrire ici, donc
// rien à faire fuiter — c'est exactement l'erreur qu'on est en train de réparer.
function poserJetonAdmin() {
  var P = PropertiesService.getScriptProperties();
  var actuel = P.getProperty('IDEES_TOKEN2');
  if (actuel && String(actuel).length >= 12) {
    // On ne réaffiche JAMAIS un secret déjà posé : de quoi le reconnaître, pas de quoi le voler.
    Logger.log('✅ DÉJÀ POSÉ — IDEES_TOKEN2 existe (' + String(actuel).length + ' caractères, '
      + 'commence par « ' + String(actuel).slice(0, 3) + '… »). Rien à faire.');
    Logger.log('   Pour en remettre un neuf : lance d\'abord effacerJetonAdmin(), puis relance celle-ci.');
    return;
  }
  var al = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var t = 'ft_';
  for (var i = 0; i < 40; i++) t += al.charAt(Math.floor(Math.random() * al.length));
  P.setProperty('IDEES_TOKEN2', t);
  // ⚠️ ON RELIT AU LIEU DE CROIRE L'ÉCRITURE — c'est tout le sujet : la question n'est pas
  // « a-t-on appelé setProperty ? » mais « la valeur est-elle VRAIMENT là ? ».
  // On vérifie l'EFFET, jamais le retour de la fonction qui prétend l'avoir produit.
  var relu = P.getProperty('IDEES_TOKEN2');
  if (relu !== t) {
    Logger.log('❌ ÉCHEC : la propriété ne s\'est pas enregistrée (relu : ' + (relu || 'rien') + ').');
    Logger.log('   NE PAS déployer le correctif dans cet état — les routes d\'admin resteraient fermées.');
    return;
  }
  Logger.log('✅ POSÉ ET RELU. Recopie ce jeton dans l\'app (Profil → Admin, il sera demandé une fois) :');
  Logger.log('');
  Logger.log('        ' + t);
  Logger.log('');
  Logger.log('⚠️ Ne le partage pas, ne le photographie pas avec autre chose à l\'écran.');
}
// Dit si le jeton est là, SANS le révéler. Sert à vérifier après coup qu'il a tenu.
function verifierJetonAdmin() {
  var v = PropertiesService.getScriptProperties().getProperty('IDEES_TOKEN2');
  if (!v) { Logger.log('❌ ABSENT — les routes d\'administration sont FERMÉES (repli volontaire).'); return; }
  if (String(v).length < 12) { Logger.log('⚠️ TROP COURT (' + String(v).length + ') — refusé par sécurité.'); return; }
  Logger.log('✅ PRÉSENT — ' + String(v).length + ' caractères, commence par « ' + String(v).slice(0, 3) + '… ».');
}
// Retire le jeton. Referme les routes d'admin : à n'utiliser que pour en poser un neuf.
function effacerJetonAdmin() {
  PropertiesService.getScriptProperties().deleteProperty('IDEES_TOKEN2');
  Logger.log('🗑️ Effacé. Les routes d\'administration sont fermées. Lance poserJetonAdmin() pour un nouveau.');
}

function reparerSauvegardeNuit() {
  installDailyBackupTrigger_();
  var n = ScriptApp.getProjectTriggers()
            .filter(function(t){ return t.getHandlerFunction() === 'backupAllUserData_'; }).length;
  var res;
  try { backupAllUserData_(); } catch (e) { res = 'ERREUR pendant la sauvegarde : ' + e; }

  // ⚠️ ON NE FAIT PAS CONFIANCE À LA VALEUR DE RETOUR : `backupAllUserData_` ne renvoie
  // RIEN (elle journalise). Une première version affichait donc « sauvegarde immédiate :
  // undefined » — un mot creux, là où on attendait la seule preuve qui compte. On va
  // DONC RELIRE le dossier Drive : le fichier le plus récent, sa date, sa taille.
  // Vérifier l'effet, jamais le retour de la fonction qui prétend l'avoir produit.
  if (!res) {
    try {
      var recent = null;
      var it = _getDriveBackupFolder_().getFiles();
      while (it.hasNext()) {
        var f = it.next();
        if (!recent || f.getDateCreated() > recent.getDateCreated()) recent = f;
      }
      res = recent
        ? ('dernier fichier « ' + recent.getName() + ' » du '
           + Utilities.formatDate(recent.getDateCreated(), 'Europe/Paris', 'dd/MM/yyyy à HH:mm')
           + ' — ' + Math.round(recent.getSize() / 1024) + ' Ko')
        : '⚠️ AUCUN fichier dans le dossier de sauvegarde !';
    } catch (e) { res = 'dossier Drive illisible : ' + e; }
  }

  /* ⛔ LE NOMBRE ATTENDU N'EST PLUS ÉCRIT ICI (voir `BACKUP_HOURS_`) : il disait « 1 » depuis le
     passage à 2 sauvegardes/jour, donc il annonçait une INSTALLATION RÉUSSIE comme une anomalie.
     Et on DIT si ça correspond, plutôt que de laisser lire deux nombres côte à côte. */
  var attendu = BACKUP_HOURS_.length;
  var msg = '[FT] Déclencheurs de sauvegarde actifs : ' + n + '/' + attendu
          + (n === attendu ? ' ✅ (' + _backupSchedLabel_() + ')'
                           : ' ⚠️ ÉCART — attendu ' + attendu + ', trouvé ' + n)
          + ' — ' + res;
  Logger.log(msg); console.log(msg);
  return msg;
}

// ⭐ PROUVER QUE LE PLANIFICATEUR TOURNE — sans attendre 2h du matin (04/08/2026).
//
// ⚠️ LA DISTINCTION QUI COMPTE, et qui a coûté 36 jours. Lancer `reparerSauvegardeNuit()`
// à la main prouve que le CODE de sauvegarde marche. Ça ne prouve PAS que Google
// DÉCLENCHE quoi que ce soit sur ce projet — or c'est exactement ce qui était mort :
// le déclencheur avait disparu et personne ne s'en apercevait, parce que tout ce qu'on
// vérifiait, c'était le code. *Vérifier la pièce ne vérifie pas le mécanisme qui l'actionne.*
//
// Ces deux fonctions posent un déclencheur à 1 minute qui n'écrit qu'une DATE, puis se
// supprime lui-même. Coût nul, aucune sauvegarde parasite, et la réponse en 2 minutes :
//   1. Exécuter `testerDeclencheur()`   → arme le test
//   2. Attendre ~2 minutes
//   3. Exécuter `voirResultatDeclencheur()` → dit si Google l'a lancé, et à quelle heure
function testerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'preuveDeclencheur') ScriptApp.deleteTrigger(t);
  });
  PropertiesService.getScriptProperties().deleteProperty('PREUVE_DECLENCHEUR');
  ScriptApp.newTrigger('preuveDeclencheur').timeBased().after(60 * 1000).create();
  var msg = '[FT] Test armé — déclencheur posé pour dans ~1 minute. '
          + 'Attends 2 minutes puis exécute voirResultatDeclencheur().';
  Logger.log(msg); console.log(msg);
  return msg;
}

// Lancée PAR le déclencheur, jamais à la main. Elle n'écrit qu'une date, puis se retire.
//
// ⚠️ ET ELLE REFUSE DE TOURNER À LA MAIN, ce n'est pas une simple consigne. Michel a posé
// la bonne question en voyant les trois fonctions dans le menu : « et preuveDeclencheur ? »
// Si on la lance soi-même, on écrit la date soi-même — et `voirResultatDeclencheur()`
// affiche alors un ✅ qui ne prouve RIEN. *Un test qu'on peut réussir en le faisant
// soi-même ne teste rien*, et un faux vert sur une sauvegarde est exactement le genre de
// mensonge qui a coûté 36 jours. Un appel par déclencheur reçoit un événement `e` ; un
// appel manuel n'en reçoit pas. On s'appuie donc sur le mécanisme, pas sur la mémoire.
function preuveDeclencheur(e) {
  if (!e) {
    var m = '[FT] ⛔ Ne lance PAS cette fonction à la main : c\'est Google qui doit la lancer, '
          + 'c\'est tout l\'objet du test. Lance testerDeclencheur(), attends 2 minutes, '
          + 'puis voirResultatDeclencheur().';
    Logger.log(m); console.log(m);
    return m;
  }
  PropertiesService.getScriptProperties()
    .setProperty('PREUVE_DECLENCHEUR', new Date().toISOString());
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'preuveDeclencheur') ScriptApp.deleteTrigger(t);
  });
}

// ⭐ SUPPRIMER UN COMPTE DE TEST — étroit, explicite, à usage unique (05/08/2026).
//
// ⚠️ POURQUOI CETTE FONCTION EST NOMMÉE EN DUR, et ne prend PAS d'adresse en paramètre.
// Une fonction « supprime le compte que tu veux » listée dans l'IDE, c'est une arme posée
// sur la table : un jour quelqu'un la lance sur la mauvaise adresse et il n'y a pas de
// retour en arrière. Ici l'adresse est écrite dans le code, relue à froid, et la fonction
// ne sait faire que ça. Pour un autre compte : on modifie le code, on relit, on redéploie.
//
// Contexte : `apollonone75@gmail.com` était un compte de TEST, retiré des deux listes
// premium le 05/08 (Code.js + constants.js, ce dernier étant servi publiquement — donc
// n'importe qui pouvait taper l'adresse et obtenir le premium). Ses empreintes de code
// d'accès ont par ailleurs circulé sur une photo. On efface tout ce qui le concerne.
function supprimerCompteTest() {
  var CIBLE = 'apollonone75@gmail.com';
  var sp = PropertiesService.getScriptProperties();
  /* ⛔⛔ `h_` EN TÊTE DEPUIS LA SÉPARATION DU 01/09. Sans lui, supprimer un compte laisserait
     ses données de SANTÉ derrière — c'est-à-dire que la séparation aurait CRÉÉ une fuite en
     prétendant en fermer une. *Quand on range une donnée ailleurs, on déplace aussi tout ce
     qui la faisait disparaître.* */
  var cles = ['u_' + CIBLE, 'h_' + CIBLE, 'auth_' + CIBLE, 'authfail_' + CIBLE, 'prem_' + CIBLE, 'confirmed_' + CIBLE];
  var faits = [], absents = [];
  cles.forEach(function (k) {
    if (sp.getProperty(k) != null) { sp.deleteProperty(k); faits.push(k); }
    else absents.push(k);
  });
  // On RELIT après suppression : on vérifie l'effet, jamais le fait d'avoir appelé la fonction.
  var restants = cles.filter(function (k) { return sp.getProperty(k) != null; });
  var m = '[FT] Compte de test « ' + CIBLE + ' » — supprimé : ' + (faits.join(', ') || '(rien)')
        + ' · déjà absent : ' + (absents.join(', ') || '(aucun)')
        + (restants.length ? ' · ⚠️ RESTE ENCORE : ' + restants.join(', ') : ' · ✅ plus rien ne subsiste.');
  Logger.log(m); console.log(m);
  return m;
}

// ⭐ CHANGER LE MODÈLE DE MILO POUR MICHEL — sans ouvrir la page des propriétés (04/08/2026).
//
// ⚠️ POURQUOI PASSER PAR UNE FONCTION. La valeur vit dans la Script Property
// `COACH_MODEL_MICHEL`, et cette page affiche AUSSI `ANTHROPIC_API_KEY`, `ADMIN_TOKEN` et
// `KOFI_TOKEN` **en clair**. Y envoyer quelqu'un pour changer un mot, c'est lui faire ouvrir
// ses secrets sans raison — et une soirée de captures d'écran suffit à en faire fuiter un.
// *Une opération courante ne doit jamais obliger à exposer un secret.*
//
// Le contexte : le compte de Michel tourne sur Opus et pèse ~93 % de la facture IA, alors
// que les vrais utilisateurs sont sur Haiku — ce qui est aussi un problème d'évaluation
// (R9 : on doit juger Milo sur le modèle RÉELLEMENT utilisé). `claude-sonnet-4-6` est déjà
// employé ailleurs dans ce fichier : l'identifiant est éprouvé.
// Les deux fonctions affichent l'ANCIENNE valeur avant de changer, pour pouvoir revenir.
// ⭐ LISTER LA CONFIG SANS EXPOSER UN SEUL SECRET (04/08/2026).
//
// ⚠️ POURQUOI. Michel est certain d'avoir réglé son modèle sur Opus ; la propriété
// `COACH_MODEL_MICHEL` est pourtant absente. Avant d'accuser qui que ce soit, il faut
// REGARDER — mais la page des Script Properties affiche `ANTHROPIC_API_KEY`, `ADMIN_TOKEN`
// et `KOFI_TOKEN` **en clair**, donc on ne l'ouvre pas pour une simple vérification.
// Cette fonction ne rend que les **NOMS** et une **empreinte** (longueur + 3 premiers
// caractères pour les valeurs non sensibles) : assez pour savoir ce qui existe, jamais
// assez pour divulguer une clé.
// ⚠️ Les comptes utilisateurs (`u_`, `auth_`, `prem_`, `confirmed_`) sont comptés, pas listés :
//    ce sont des adresses e-mail, elles n'ont rien à faire dans un journal d'exécution.
function listerConfig() {
  var sp = PropertiesService.getScriptProperties();
  var toutes = sp.getProperties();
  var SENSIBLES = ['ANTHROPIC_API_KEY', 'ADMIN_TOKEN', 'KOFI_TOKEN', 'BACKUP_TOKEN', 'IDEES_TOKEN'];
  var lignes = [], comptes = 0;
  Object.keys(toutes).sort().forEach(function (k) {
    if (/^(u_|auth_|prem_|confirmed_|pending_)/.test(k)) { comptes++; return; }
    var v = String(toutes[k] == null ? '' : toutes[k]);
    if (SENSIBLES.indexOf(k) >= 0) {
      lignes.push('  · ' + k + ' = [PRÉSENT, ' + v.length + ' caractères — valeur masquée]');
    } else {
      lignes.push('  · ' + k + ' = ' + (v.length > 60 ? (v.slice(0, 57) + '…(' + v.length + ')') : v));
    }
  });
  var m = '[FT] CONFIG — ' + lignes.length + ' propriété(s) de configuration, '
        + comptes + ' clé(s) de comptes (non listées) :\n' + lignes.join('\n')
        + '\n[FT] COACH_MODEL_MICHEL : ' + (toutes.COACH_MODEL_MICHEL ? 'PRÉSENT' : '❌ ABSENT')
        + '  ·  COACH_MODEL_CHRISTOPHE : ' + (toutes.COACH_MODEL_CHRISTOPHE ? 'PRÉSENT' : '❌ ABSENT');
  Logger.log(m); console.log(m);
  return m;
}

// ⚠️⚠️ IL N'Y A **PAS** DE BOUTON POUR CHANGER LE MODÈLE DE MILO ICI, ET C'EST VOLONTAIRE.
//
// J'en avais écrit un le 04/08 (`passerMiloEnSonnet`) : il écrivait la Script Property
// `COACH_MODEL_MICHEL`, relisait la valeur, affichait un beau ✅… et **ne changeait
// strictement rien**. Parce que `'coach'` fait partie de `AI_PROXY_ACTIONS` (constants.js) :
// toutes les conversations avec Milo passent par le **Worker Cloudflare**, et le Worker
// choisit le modèle EN DUR (`worker.js`, constante MODELE_MICHEL). Le mécanisme de ce
// fichier est du code mort pour la conversation depuis que le Worker existe.
//
// *Un réglage qui ne pilote pas ce qu'il prétend piloter est pire qu'un réglage absent* :
// il fait croire que c'est fait. Même travers que le déclencheur de sauvegarde qu'on
// croyait posé pendant 36 jours. Retiré plutôt que corrigé — deux endroits qui règlent
// la même chose finiront toujours par diverger (**R2**).
// 👉 Pour changer le modèle : `worker.js`, constante `MODELE_MICHEL`.
function voirModeleMilo() {
  var v = PropertiesService.getScriptProperties().getProperty('COACH_MODEL_MICHEL');
  var m = '[FT] ⚠️ Cette propriété NE PILOTE PLUS la conversation avec Milo — elle est '
        + 'ignorée depuis que le coach passe par le Worker Cloudflare. Le modèle se règle '
        + 'dans worker.js (constante MODELE_MICHEL).\n'
        + '[FT] Valeur résiduelle de COACH_MODEL_MICHEL : ' + (v || '(absente)');
  Logger.log(m); console.log(m);
  return m;
}

// ⭐ LE TEST LE PLUS PROCHE DU RÉEL : la VRAIE sauvegarde, lancée par le PLANIFICATEUR.
//
// ⚠️ POURQUOI IL NE FAIT PAS DOUBLON avec `testerDeclencheur()`. Celui-là prouve que Google
// lance une fonction *bidon*. Celui-ci prouve qu'il arrive à lancer `backupAllUserData_`,
// qui doit **écrire sur le Drive**. Or un déclencheur ne s'exécute PAS avec le même contexte
// d'autorisation qu'un lancement manuel depuis l'IDE : une sauvegarde peut très bien marcher
// à la main à 23h et échouer à 2h du matin pour un scope refusé. C'est le dernier écart entre
// « ça marche quand je le fais » et « ça marche quand personne ne le fait ».
// Le déclencheur est à usage unique et se supprime lui-même — le compte reste à 1.
function testerSauvegardeReelle() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupParDeclencheur') ScriptApp.deleteTrigger(t);
  });
  PropertiesService.getScriptProperties().deleteProperty('PREUVE_BACKUP_AUTO');
  ScriptApp.newTrigger('backupParDeclencheur').timeBased().after(60 * 1000).create();
  var msg = '[FT] Vraie sauvegarde armée — Google la lancera dans ~1 minute. '
          + 'Attends 2 minutes puis exécute voirResultatDeclencheur().';
  Logger.log(msg); console.log(msg);
  return msg;
}

// Lancée PAR le déclencheur uniquement (même garde-fou que preuveDeclencheur).
function backupParDeclencheur(e) {
  if (!e) {
    var m = '[FT] ⛔ Ne lance PAS cette fonction à la main : tout l\'intérêt est que ce soit '
          + 'Google qui la lance. Utilise testerSauvegardeReelle().';
    Logger.log(m); console.log(m);
    return m;
  }
  var res;
  try {
    backupAllUserData_();
    // On relit le dossier : on vérifie l'EFFET, pas le retour (qui n'existe pas).
    var recent = null, it = _getDriveBackupFolder_().getFiles();
    while (it.hasNext()) {
      var f = it.next();
      if (!recent || f.getDateCreated() > recent.getDateCreated()) recent = f;
    }
    res = recent
      ? ('✅ « ' + recent.getName() + ' » écrit le '
         + Utilities.formatDate(recent.getDateCreated(), 'Europe/Paris', 'dd/MM à HH:mm')
         + ' — ' + Math.round(recent.getSize() / 1024) + ' Ko')
      : '⚠️ la sauvegarde a tourné mais le dossier est VIDE';
  } catch (err) {
    res = '❌ ÉCHEC sous déclencheur : ' + err;   // le cas qu'on cherche justement à voir
  }
  PropertiesService.getScriptProperties().setProperty('PREUVE_BACKUP_AUTO', res);
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupParDeclencheur') ScriptApp.deleteTrigger(t);
  });
}

function voirResultatDeclencheur() {
  var vb = PropertiesService.getScriptProperties().getProperty('PREUVE_BACKUP_AUTO');
  if (vb) {
    var mb = '[FT] VRAIE SAUVEGARDE lancée par le planificateur : ' + vb;
    Logger.log(mb); console.log(mb);
  }
  var v = PropertiesService.getScriptProperties().getProperty('PREUVE_DECLENCHEUR');
  var msg;
  if (v) {
    msg = '[FT] ✅ LE PLANIFICATEUR TOURNE — déclenché le '
        + Utilities.formatDate(new Date(v), 'Europe/Paris', 'dd/MM/yyyy à HH:mm:ss')
        + '. La sauvegarde de 2h partira donc bien.';
  } else {
    var arme = ScriptApp.getProjectTriggers()
      .filter(function (t) { return t.getHandlerFunction() === 'preuveDeclencheur'; }).length;
    msg = arme
      ? '[FT] ⏳ Pas encore déclenché — le test est toujours armé. Attends encore une minute.'
      : '[FT] ⚠️ RIEN. Ni preuve, ni test armé : soit tu n\'as pas lancé testerDeclencheur(), '
        + 'soit Google N\'EXÉCUTE PAS les déclencheurs de ce projet — et la sauvegarde de 2h ne partira pas.';
  }
  Logger.log(msg); console.log(msg);
  return msg;
}

/* ⏰ LES HEURES DE SAUVEGARDE — UNE SEULE SOURCE, ET C'EST LE POINT DE CETTE CONSTANTE (R2).
   Le 31/08 on est passés de 1 à 2 sauvegardes par jour. La liste `[2, 14]` a bien été changée
   ici… et TROIS textes sont restés à « 1 » ailleurs : le journal de `reparerSauvegardeNuit`
   (« attendu : 1 »), la ligne de log de l'installation, et l'écran Admin de l'app
   (« Programmée chaque nuit »).
   ⛔⛔ CE QUE ÇA A PRODUIT, et c'est le pire cas possible pour une sonde : Michel a lancé la
   réparation le 06/09, **tout a parfaitement marché**, et le journal lui a répondu
   ***« Déclencheurs actifs : 2 (attendu : 1) »*** — un état PARFAIT annoncé comme une anomalie.
   *Une alarme qui crie pour rien est une alarme qu'on apprend à ignorer* — c'est exactement ce
   qui a coûté 36 jours sans sauvegarde en août, et c'était déjà écrit dans ce fichier.
   👉 Le nombre attendu n'est plus écrit nulle part : il vaut `BACKUP_HOURS_.length`. Changer les
   heures met tout à jour, y compris la phrase affichée dans l'app (elle est envoyée par
   `checkBackup`, elle n'est plus écrite en dur dans `app.js`). */
/* ⚠️⚠️ CES HEURES SONT CELLES DU FUSEAU DU PROJET, PAS DE L'UTC — corrigé le 18/09/2026.
   Elles étaient annoncées « UTC » partout, et c'était FAUX : `ScriptApp.newTrigger().atHour()`
   suit le fuseau déclaré dans `appsscript.json`, qui vaut **Europe/Paris**. En été l'écart est
   de **2 heures**. C'est la famille « fuseaux horaires » de `BUGS.md`, appliquée cette fois à
   un message d'écran.
   ⭐⭐ ET CE N'EST PAS UNE COQUILLE SANS CONSÉQUENCE : le 18/09, Michel a proposé que les
   échecs de sauvegarde miroir tombent « au moment de la sauvegarde ». En lisant « 14h UTC »
   j'ai d'abord placé ce passage à 16h, donc très loin des faits — c'est le NOM du fichier
   (`backup-2026-09-18-14-08.json`, formaté en `Europe/Paris`) qui m'a rattrapé.
   👉 ***Un libellé faux ne se contente pas d'être faux : il fait raisonner de travers ceux
   qui le lisent.*** */
const BACKUP_HOURS_ = [2, 14];   // heures du FUSEAU DU PROJET — encadrent la journée d'entraînement

/* ⭐ LE FUSEAU EST LU, JAMAIS ÉCRIT À LA MAIN (R2 — une information, un propriétaire).
   Écrire « heure de Paris » en dur reproduirait exactement le défaut qu'on corrige, un cran
   plus loin : le jour où `appsscript.json` change, la phrase redeviendrait fausse en silence.
   ⛔ Et si le fuseau n'est pas lisible, on ne devine pas : on dit « heure du serveur ». */
function _fuseauLisible_() {
  try {
    const tz = Session.getScriptTimeZone();
    if (!tz) return 'heure du serveur';
    return 'heure de ' + String(tz).split('/').pop().replace(/_/g, ' ');
  } catch (e) { return 'heure du serveur'; }
}

/* 🗣️ La même chose en français, pour l'écran Admin. ⚠️ Elle vit ICI, à côté des heures :
   une phrase écrite dans le frontend redeviendrait fausse au prochain changement — elle l'a
   déjà été une fois, c'est tout l'objet de ce correctif. */
function _backupSchedLabel_() {
  const h = BACKUP_HOURS_.map(function(x){ return x + 'h'; });
  const fz = _fuseauLisible_();
  if (!h.length) return 'AUCUNE programmation';
  if (h.length === 1) return 'Programmée chaque jour à ' + h[0] + ' (' + fz + ')';
  return h.length + '× par jour (' + h.join(' et ') + ', ' + fz + ')';
}

// ── Trigger backup QUOTIDIEN ─────────────────────────────────
// ⚠️ Nom terminé par `_` = fonction PRIVÉE : elle n'apparaît PAS dans le menu d'exécution
// de l'IDE. Pour la lancer à la main, passer par `reparerSauvegardeNuit()` ci-dessus.
function installDailyBackupTrigger_() {
  // Supprimer les anciens triggers backupAllUserData_ avant d'en créer un nouveau
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'backupAllUserData_') {
      ScriptApp.deleteTrigger(t);
      Logger.log('[FT backup] Ancien trigger supprimé.');
    }
  });
  /* 💾 DEUX SAUVEGARDES PAR JOUR (31/08/2026) — demande de Michel, après le bug du sélecteur
     qui a abîmé une séance : *« on verra si on peut pas faire 2 sauvegardes par jour »*.
     ⭐ RIEN À CONSTRUIRE CÔTÉ FICHIER : `backupAllUserData_` gère DÉJÀ un 2ᵉ passage le même
     jour — il suffixe `-HH-mm` quand `backup-YYYY-MM-DD.json` existe déjà (ligne ~2714).
     ⛔ POURQUOI 2h ET 14h, ET PAS 2h ET 3h : ce qu'on veut réduire, c'est la FENÊTRE DE PERTE.
     Une seule sauvegarde nocturne veut dire qu'une séance faite à 13h et abîmée à 14h n'a
     jamais été sauvegardée. Les deux passages encadrent donc la journée d'entraînement.
     ⚠️ ET LE COÛT EST RÉEL, IL SE DIT : le dossier est en APPEND-ONLY (rien n'est purgé), donc
     on passe de ~365 à ~730 fichiers par an, pour un avertissement de quota Drive posé à 1000
     (@54). *À ce rythme l'alerte tombe en ~16 mois* — c'est écrit ici pour que la purge soit
     une décision, pas une découverte. */
  BACKUP_HOURS_.forEach(function(h){
    ScriptApp.newTrigger('backupAllUserData_')
      .timeBased()
      .everyDays(1)
      .atHour(h)
      .create();
  });
  // ⚠️ Le journal disait « UTC » lui aussi — même source de confusion, même correction.
  Logger.log('[FT backup] ' + BACKUP_HOURS_.length + ' trigger(s) installé(s) — backupAllUserData_ à '
             + BACKUP_HOURS_.map(function(h){ return h + 'h'; }).join(' et ')
             + ' (' + _fuseauLisible_() + ').');
}

// Fonction utilitaire publique — exécuter UNE SEULE FOIS depuis l'IDE pour autoriser
// le scope script.scriptapp (nécessaire pour lister/supprimer les triggers fantômes).
// Affiche les triggers existants dans les Logs (Exécution > Journaux).
function authorizeAndListTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  const info = triggers.map(t =>
    t.getHandlerFunction() + ' | ' + t.getEventType() + ' | ' + t.getTriggerSource()
  );
  Logger.log('[FT] Triggers trouvés (' + triggers.length + ') : ' + (info.join(' || ') || 'AUCUN'));
  console.log('[FT] Triggers trouvés (' + triggers.length + ') : ' + (info.join(' || ') || 'AUCUN'));
}

/* 🔒 P2/P3/P4 — DÉBUT (18/11/2026, arbitrage de Michel : « les quatre objectifs sont retenus, les propositions initiales ne le sont pas telles quelles »).
   UNE SEULE lecture de l'état d'un compte sert la lecture admin (P2), la précondition d'écriture (P3) et la garde de santé (P4) : trois fonctions n'auraient pas la même idée de « l'état ».
   ⛔ `_unpackUser_` rend `null` quand une ungzip ÉCHOUE : `loadUserData_` lit alors le compte comme ABSENT. Ici, une propriété PRÉSENTE mais illisible est une ERREUR (`u_illisible` / `h_illisible`),
   jamais une absence — sinon une lecture ratée deviendrait « aucune donnée » et une restauration écraserait ce qu'elle n'a pas su lire. */
/** 🔒 V5-B (18/11/2026) — STRUCTURE EXPLOITABLE : un JSON LISIBLE n'est pas pour autant un compte. Rend `null` si la structure est exploitable, sinon le MOTIF (jamais une valeur) : `racine_non_objet`, `objet_vide`, `profile_non_objet` (tableau, chaîne, nombre…),
    et, pour les données reçues à restaurer (`strict`), `profile_absent`, `sessions_non_liste`, `prs_non_objet`. ⛔ Rien n'est inventé ni migré : une structure inexploitable est REFUSÉE, jamais « réparée ». Les anciens formats LÉGITIMES passent : `profile` absent ou `null` sur un compte vivant, `sessions`/`prs` absents ou `null`. */
function _structureCompte_(d, strict) {
  var objet = function(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); };
  if (!objet(d)) return 'racine_non_objet';
  if (!Object.keys(d).length) return 'objet_vide';
  if (d.profile !== undefined && d.profile !== null && !objet(d.profile)) return 'profile_non_objet';
  if (strict) {
    if (!objet(d.profile)) return 'profile_absent';
    if (d.sessions !== undefined && d.sessions !== null && !Array.isArray(d.sessions)) return 'sessions_non_liste';
    if (d.prs !== undefined && d.prs !== null && !objet(d.prs)) return 'prs_non_objet';
  }
  return null;
}
/** 🔒 V5-A (18/11/2026) — POSTCONDITION d'une restauration : l'état RELU doit être EXACTEMENT l'état attendu — les VALEURS attendues ET les ABSENCES attendues. Calculée sous le verrou, jamais sur la réponse d'une écriture.
    État attendu : le haut niveau et le profil NON santé = ce qui a été écrit ; la santé = ce qui a été écrit (`ecritSante`) — ou, en `sansSante` (D6), la santé du compte d'AVANT, intacte. Tout champ présent à la relecture sans être attendu (ex. `bloodTests` dont le retrait était demandé) est un RÉSIDU.
    Rend { manquants, residuels } (noms de champs, jamais de valeur) ; deux listes vides = conforme. */
function _postRestauration_(relu, data, ecritSante, santeAvant, sansSante) {
  var manquants = [], residuels = [], R = relu || {}, rp = R.profile || {}, dp = data.profile || {};
  var egal = function(a, b) { return _sessCanon_(a, false) === _sessCanon_(b, false); };
  Object.keys(data).forEach(function(k) { if (k !== 'profile' && !egal(R[k], data[k])) manquants.push(k); });
  Object.keys(R).forEach(function(k) { if (k !== 'profile' && k !== 'uid' && data[k] === undefined) residuels.push(k); });   /* M-19 : `uid` est attribué par le serveur (jamais restauré) : ce n'est pas un résidu */
  var attendue = sansSante ? (santeAvant || {}) : ecritSante;
  Object.keys(dp).forEach(function(c) { if (_CHAMPS_SANTE_.indexOf(c) < 0 && !egal(rp[c], dp[c])) manquants.push('profile.' + c); });
  Object.keys(rp).forEach(function(c) { if (_CHAMPS_SANTE_.indexOf(c) < 0 && dp[c] === undefined) residuels.push('profile.' + c); });
  _CHAMPS_SANTE_.forEach(function(c) {
    if (attendue[c] !== undefined) { if (!egal(rp[c], attendue[c])) manquants.push('profile.' + c); }
    else if (rp[c] !== undefined) residuels.push('profile.' + c);
  });
  return { manquants: manquants, residuels: residuels };
}
function _etatCompteLire_(email) {
  var sp = PropertiesService.getScriptProperties();
  var ru = sp.getProperty(userKey_(email)), rh = sp.getProperty(santeKey_(email));
  var presentU = ru !== null && ru !== undefined, presentH = rh !== null && rh !== undefined;
  function lire(raw) {
    var txt = _unpackUser_(raw);
    if (!txt) return { ok: false };
    try { var o = JSON.parse(txt); return (o && typeof o === 'object' && !Array.isArray(o)) ? { ok: true, v: o } : { ok: false }; } catch (e) { return { ok: false }; }
  }
  var u = null, h = null;
  if (presentU) { var lu = lire(ru); if (!lu.ok) return { erreur: 'u_illisible' }; u = lu.v; var _m = _structureCompte_(u, false); if (_m) return { erreur: 'u_structure_inexploitable', motif: _m }; }   // 🔒 V5-B : lisible ≠ exploitable
  if (presentH) { var lh = lire(rh); if (!lh.ok) return { erreur: 'h_illisible' }; h = lh.v; }
  /* L'ÉTAT est une empreinte du CONTENU des deux clés (clés triées, indépendante de la compression) : toute modification de `u_` OU de `h_` la change — y compris une santé modifiée sans que `updatedAt` bouge. */
  return { u: u, h: h, etat: (u === null && h === null) ? 'VIDE' : _sha256hex_(_sessCanon_({ u: u, h: h }, false)) };
}
function _sansDoublonTrie_(l) { var o = {}; (Array.isArray(l) ? l : []).forEach(function(x) { o[String(x)] = 1; }); return Object.keys(o).sort(); }
/** P4 — la santé du compte VIVANT, champ par champ, dans `u_` ET `h_`, AVANT toute écriture. `ecrit` = les champs de santé que la restauration va écrire ; `sansSante` = la déclaration d'absence ; `confirmee` = les champs que l'appelant reconnaît perdre.
    Rend { ok:true } ou { error, champs } (noms de champs seulement, jamais de valeur). Aucune suppression silencieuse : tout champ vivant qui serait retiré ou remplacé doit être NOMMÉ par l'appelant. */
function _santeControle_(lu, ecrit, sansSante, confirmee) {
  var uProf = (lu.u && lu.u.profile) || {}, h = lu.h || {};
  var inconnus = Object.keys(h).filter(function(c) { return _CHAMPS_SANTE_.indexOf(c) < 0; });
  if (inconnus.length) return { error: 'sante_h_champ_inconnu', champs: inconnus };
  var divergents = _CHAMPS_SANTE_.filter(function(c) { return uProf[c] !== undefined && h[c] !== undefined && _sessCanon_(uProf[c], false) !== _sessCanon_(h[c], false); });
  if (divergents.length) return { error: 'sante_divergente_u_h', champs: divergents };
  var vivante = {}; _CHAMPS_SANTE_.forEach(function(c) { var v = h[c] !== undefined ? h[c] : uProf[c]; if (v !== undefined) vivante[c] = v; });   // la vue que lit `loadUserData_` : `h_` recouvre `u_`
  var apres;
  if (sansSante) {
    var nonMigres = _CHAMPS_SANTE_.filter(function(c) { return uProf[c] !== undefined && h[c] === undefined; });
    if (nonMigres.length) return { error: 'sante_non_migree', champs: nonMigres };   // migration PARTIELLE : `h_` ne protège pas ces champs, `u_` va être remplacé
    apres = h;                                                                          // `h_` n'est pas touché (D6)
  } else apres = ecrit;
  var perdue = _CHAMPS_SANTE_.filter(function(c) { return vivante[c] !== undefined && (apres[c] === undefined || _sessCanon_(apres[c], false) !== _sessCanon_(vivante[c], false)); });
  if (confirmee !== undefined && !Array.isArray(confirmee)) return { error: 'sante_confirmation_invalide', champs: [] };
  if (JSON.stringify(_sansDoublonTrie_(perdue)) !== JSON.stringify(_sansDoublonTrie_(confirmee))) return { error: 'sante_supprimee_non_confirmee', champs: perdue };
  return { ok: true, perdue: perdue };
}
/** P2 — LECTURE ADMIN du compte vivant (lecture seule), `u_` et `h_` tels que stockés, séparés comme la sauvegarde. POST seulement (jamais de jeton dans une adresse). ADMIN_TOKEN vérifié en premier.
    Prise SOUS LE MÊME VERROU que les écrivains : l'instantané est COHÉRENT (jamais `u_` d'avant et `h_` d'après un `saveProfile`). Verrou occupé : `busy`, réessayable, rien n'est lu.
    Une propriété présente mais illisible : ERREUR explicite. Rend aussi `etat`, l'empreinte à renvoyer à `adminRestore` (`etatAttendu`). Aucune donnée n'est journalisée. */
function handleAdminReadAccount_(body) {
  if (!_checkTok_('ADMIN_TOKEN', body.adminToken)) return json_({status:'error', error:'unauthorized'});
  const email = (body.email || '').toLowerCase().trim();
  if (!email) return json_({status:'error', error:'email required'});
  const _hv = _nutVerrouPrendre_();
  if (!_hv) return json_({status:'error', ok:false, error:'busy', code:'NUT_LOCK_BUSY', retryable:true});
  try {
    const c = _etatCompteLire_(email);
    if (c.erreur) return json_({status:'error', ok:false, error:c.erreur, motif:c.motif, detail:'une propriété du compte est PRÉSENTE mais illisible ou de structure inexploitable : refusé, jamais traité comme une absence'});
    if (c.u === null && c.h === null) return json_({status:'not_found', etat:'VIDE'});
    Logger.log('[FT adminReadAccount] lecture admin (aucun contenu journalisé)');
    return json_({status:'ok', u:c.u, h:c.h, etat:c.etat});
  } finally { _nutVerrouRendre_(_hv, 'adminReadAccount'); }
}
/* 🔒 P2/P3/P4 — FIN */

// ───────────────────────────────────────────────────────────
// Restauration admin — réimporte un backup complet depuis PC
// Admin : restaure/écrase un compte — protégé par ADMIN_TOKEN (Script Property, jamais dans le repo)
function handleAdminRestore_(body) {
  if (!_checkTok_('ADMIN_TOKEN', body.adminToken)) {
    return json_({status:'error', error:'unauthorized'});
  }
  const email = (body.email || '').toLowerCase().trim();
  if (!email) return json_({status:'error', error:'email required'});
  let data = body.data;
  if (!data || !data.profile) return json_({status:'error', error:'data.profile required'});
  if (data && typeof data === 'object' && !Array.isArray(data) && 'uid' in data) { data = Object.assign({}, data); delete data.uid; }   /* M-19 : l'`uid` est INTERNE (jamais pris d'une sauvegarde ni d'un envoi) — `saveUserData_` rend celui du compte, et la postcondition ne compare pas un champ que le serveur attribue lui-même. */
  const _motifStruct = _structureCompte_(data, true);   // 🔒 V5-B : des données lisibles mais de structure inexploitable (profil en tableau ou en chaîne, objet vide…) ne sont JAMAIS écrites
  if (_motifStruct) return json_({status:'error', ok:false, error:'donnees_structure_inexploitable', motif:_motifStruct, detail:'les données à restaurer ne forment pas un compte exploitable — rien n\'a été écrit, rien n\'est inventé ni migré'});
  /* 🔒 P1 — DÉBUT (18/11/2026) IDENTITÉ DU COMPTE : aucune restauration INTER-COMPTES. `data.email = email` (plus bas) RÉÉCRIT l'adresse du fichier : sans ce contrôle, les données de B s'écrivaient chez A, réponse « ok ».
     L'appelant doit DIRE de quelle entrée de la sauvegarde viennent les données (`sourceEmail`, l'adresse de l'ENTRÉE du fichier) ; elle doit désigner le compte visé, comme `data.email` et `data.profile.email` s'ils existent.
     ⛔ Une identité absente n'est JAMAIS devinée : `sourceEmail` manquant = refus (`identite_source_absente`). Une ancienne sauvegarde LÉGITIME garde son adresse d'entrée : elle passe.
     ⚠️ Cas historiques à qualifier sur le corpus réel (lecture seule, GO distinct) : entrée dont l'adresse diffère de `data.email` ou de `data.profile.email` — elle est refusée, jamais corrigée. */
  const _src = body.sourceEmail;
  if (typeof _src !== 'string' || !_src.trim()) return json_({status:'error', ok:false, error:'identite_source_absente', detail:'`sourceEmail` (l\'adresse de l\'entrée de la sauvegarde) est obligatoire : l\'identité n\'est jamais devinée — rien n\'a été écrit'});
  const _discordantes = [['sourceEmail', _src], ['data.email', data.email], ['data.profile.email', data.profile.email]].filter(function(x) { return x[1] !== undefined && (typeof x[1] !== 'string' || x[1].toLowerCase().trim() !== email); }).map(function(x) { return x[0]; });
  if (_discordantes.length) return json_({status:'error', ok:false, error:'identite_discordante', champs:_discordantes, detail:'une adresse source ne correspond pas au compte visé — rien n\'a été écrit'});
  /* 🔒 P1 — FIN */
  /* 🧷 F2-A′ · RESTAURATION (16/11/2026, contre-expertise : « le piège `data` seule ») — le fichier de SAUVEGARDE range la santé dans une section `sante` SÉPARÉE (depuis la séparation du 01/09) : `data.profile` ne la porte pas.
     Restaurer `data` seule sur un serveur neuf (ou un compte sans `h_`) faisait revenir le compte SANS SA SANTÉ (bilans sanguins, profil santé), réponse « ok ». Maintenant :
     · `body.sante` (la section `sante` du fichier, pour CE compte) est FUSIONNÉE dans le profil, champ de santé connu par champ de santé connu (`_CHAMPS_SANTE_` seulement — rien d'autre ne passe) ;
     · GARDE DE COMPLÉTUDE, AVANT toute écriture : si le compte n'a aucune santé nulle part (ni dans l'envoi, ni dans `sante`, ni déjà sur le serveur) et que l'appelant ne dit pas explicitement `sansSante: true`, la restauration est REFUSÉE
       (`sante_non_precisee`, rien n'est écrit) : on ne sait pas si la sauvegarde avait une santé qu'on aurait oublié d'envoyer. (PÉRIMÉ depuis le 17/11, voir le durcissement plus bas : même un compte VIVANT doit déclarer sa santé ; elle n'est jamais effacée par défaut) ;
     · ÉCHEC PARTIEL EXPLICITE : l'écriture qui échoue renvoie `restauration_echouee` (la santé écrite en premier est RÉTABLIE à son état d'avant) ; une relecture qui ne retrouve pas ce qui devait être écrit renvoie `partial` avec la liste des manquants (jamais « ok »).
     ⛔ L'outil de restauration lui-même (celui qui lit les sauvegardes Drive) est HORS DÉPÔT et n'a pas été modifié : il doit envoyer `sante` (ou `sansSante: true`) — voir `docs/F2A-QUALIFICATION-TEST.md`. Cette garde ne change AUCUNE écriture de `u_` / `h_` (ARCH-06 reste un lot distinct).
     🔒 DURCI LE 17/11/2026 (contre-expertise ciblée : `REST-sante-vide`, `REST-meme-nombre-contenu-corrompu`) :
     · `sante: {}` (ou une `sante` sans aucun champ de santé connu) NE PROUVE PAS une sauvegarde complète : refusée (`sante_vide_ambigue`) sauf déclaration explicite `sansSante: true` ; l'absence de toute déclaration est refusée (`sante_non_precisee`),
       y compris sur un compte vivant qui porte déjà sa santé (elle n'est de toute façon jamais effacée par défaut) ;
     · `sansSante: true` n'est qu'une déclaration COHÉRENTE avec une sauvegarde sans santé : combinée à une santé présente (dans `sante` ou dans `data.profile`), elle est refusée (`sans_sante_incoherent`) — jamais d'effacement silencieux ;
     · la RELECTURE compare le CONTENU (séances, records, profil, chaque champ de `data` écrit), pas seulement les nombres : même cardinalité mais contenu différent → `partial` avec les noms des champs en écart (jamais « ok »). */
  const _santeFichier = body.sante;
  if (_santeFichier !== undefined && (_santeFichier === null || typeof _santeFichier !== 'object' || Array.isArray(_santeFichier))) {
    return json_({status:'error', error:'sante invalide : un objet (la section `sante` du fichier de sauvegarde) est attendu'});
  }

  /* NUT-SYNC-02 phase A : une restauration réécrit le compte ENTIER — sous le même verrou que `saveProfile`, jamais entre sa lecture et son écriture. Occupé : réponse réessayable, rien n'est écrit. */
  let _verdict = { manquants: [], residuels: [] }, _classe = null;   // 🔒 V5-A
  const _hv = _nutVerrouPrendre_();
  if (!_hv) return json_({status:'error', error:'busy', ok:false, code:'NUT_LOCK_BUSY', retryable:true});
  try {
    /* 🙈 D-141 — UNE SEULE LECTURE DU COMPTE, SOUS LE VERROU : elle sert aux masquages (ici) ET au marqueur de protocole (plus bas). Lue AVANT le verrou (première version reçue de D-141), un `saveProfile` concurrent pouvait ajouter un masquage entre cette lecture et
       l'écriture : la restauration l'aurait écrasé — ce que la ligne ci-dessus interdit (« jamais entre sa lecture et son écriture »). Les masquages du compte (dont `*`) sont FUSIONNÉS à ceux de la sauvegarde (le plus tard gagne, un envoi plus court ou absent
       ne retire rien : une sauvegarde d'AVANT ne fait pas revenir un aliment masqué depuis), sur une COPIE du profil — le fichier reçu n'est pas modifié. Les autres champs (journal, favoris…) suivent le chemin de restauration d'avant.
       ⏸️ LA SUSPENSION (`NUT_SUSPENDU`) NE BLOQUE PAS CETTE VOIE, exprès (décision de Michel, 03/11/2026 ; D-148) : c'est l'outil de secours de l'administrateur — jeton `ADMIN_TOKEN` vérifié EN PREMIER, donc aucun client ordinaire n'y accède ni n'en profite pour contourner la
       suspension. Fusionner les masquages pendant une suspension est sans risque (la fusion ne peut que masquer). Chaque restauration faite pendant une suspension s'écrit au journal d'exploitation MANUEL (`docs/EXPLOITATION-NUT-SUSPENSION.md`) : aucun code de
       traçabilité n'est ajouté (D-148). ⛔ Ne pas ajouter ici de refus « suspendu ». */
    /* 🔒 P3 — DÉBUT (18/11/2026) PRÉCONDITION D'ÉTAT, SOUS LE MÊME VERROU QUE TOUS LES ÉCRIVAINS (`saveProfile`, e-mail vérifié, code perso, `pushHealth`, résumé du coach). L'état est l'empreinte du CONTENU de `u_` ET de `h_` (pas seulement `updatedAt`) :
       une saisie arrivée depuis la lecture — santé comprise, même sans changement de date — fait refuser la restauration (`etat_change`) AVANT toute écriture. OBLIGATOIRE : sans `etatAttendu` (lu par `adminReadAccount`), refus. Compte illisible : refus, jamais écrasé. */
    const _lu = _etatCompteLire_(email);
    if (_lu.erreur) return json_({status:'error', ok:false, error:_lu.erreur, motif:_lu.motif, detail:'le compte vivant est présent mais illisible ou de structure inexploitable : restauration refusée, rien n\'a été écrit'});
    if (typeof body.etatAttendu !== 'string' || !body.etatAttendu) return json_({status:'error', ok:false, error:'precondition_absente', detail:'`etatAttendu` (lu par adminReadAccount) est obligatoire : on n\'écrase jamais un compte sans avoir vérifié son état — rien n\'a été écrit'});
    if (body.etatAttendu !== _lu.etat) return json_({status:'error', ok:false, error:'etat_change', detail:'le compte a changé depuis la lecture (u_ ou h_) — rien n\'a été écrit'});
    /* 🔒 P3 — FIN */
    const _courant = loadUserData_(email);
    const _masques = _nutMasquesFusion_(_courant && _courant.profile && _courant.profile.hiddenFoods, data.profile.hiddenFoods);
    if (_masques.length) data = Object.assign({}, data, { profile: Object.assign({}, data.profile, { hiddenFoods: _masques }) });
    /* 🧷 la santé du fichier (`sante`) fusionnée dans une COPIE du profil, puis la garde de complétude (voir plus haut) — avant toute écriture */
    if (_santeFichier) {
      const _pf = Object.assign({}, data.profile);
      _CHAMPS_SANTE_.forEach(function(c) { if (_santeFichier[c] !== undefined) _pf[c] = _santeFichier[c]; });
      data = Object.assign({}, data, { profile: _pf });
    }
    const _santeDansEnvoi = _CHAMPS_SANTE_.filter(function(c) { return body.data.profile[c] !== undefined; });
    const _santeDansFichier = _santeFichier ? _CHAMPS_SANTE_.filter(function(c) { return _santeFichier[c] !== undefined; }) : [];
    const _santeSurCompte = !!(_courant && _courant.profile && _CHAMPS_SANTE_.some(function(c) { return _courant.profile[c] !== undefined; }));
    const _aSante = _santeDansEnvoi.length > 0 || _santeDansFichier.length > 0;
    if (body.sansSante === true && _aSante) {
      return json_({status:'error', error:'sans_sante_incoherent', ok:false, detail:'`sansSante: true` déclare une sauvegarde SANS santé, mais une santé est présente (' + _santeDansEnvoi.concat(_santeDansFichier).join(', ') + ') — rien n\'a été écrit'});
    }
    if (!_aSante && body.sansSante !== true) {
      return json_({status:'error', error: (_santeFichier ? 'sante_vide_ambigue' : 'sante_non_precisee'), ok:false, compte_porte_une_sante:_santeSurCompte, detail:(_santeFichier ? 'une section `sante` VIDE ne prouve pas une sauvegarde complète' : 'aucune santé dans l\'envoi ni dans `sante`') + ' : envoyer la section `sante` du fichier de sauvegarde, ou `sansSante: true` si la sauvegarde n\'en a vraiment pas — rien n\'a été écrit'});
    }
    /* 🔒 P4 — DÉBUT (18/11/2026) SANTÉ DU COMPTE VIVANT, champ par champ, dans u_ ET h_ : divergence, champ inconnu, migration partielle, perte non confirmée → refus AVANT toute écriture (voir `_santeControle_`). Jamais de suppression silencieuse. */
    const _ecritSante = {}; _CHAMPS_SANTE_.forEach(function(c) { if (data.profile[c] !== undefined) _ecritSante[c] = data.profile[c]; });
    const _ctl = _santeControle_(_lu, _ecritSante, body.sansSante === true, body.santePerdueConfirmee);
    if (!_ctl.ok) return json_({status:'error', ok:false, error:_ctl.error, champs:_ctl.champs, detail:'santé du compte vivant : refus avant toute écriture (champs nommés, aucune valeur) — rien n\'a été écrit'});
    /* 🔒 P4 — FIN */
    data.email = email;
    data.updatedAt = new Date().toISOString();
    /* NUT-SYNC-02 correction (02/11/2026) : une restauration ne fait JAMAIS régresser un compte vers la voie tolérante. Une sauvegarde d'AVANT l'état v3 n'en porte ni marqueur, ni registre, ni opérations : sans cette ligne, un ancien appareil
       pourrait de nouveau écrire dans un compte dont les appareils à jour ont des suppressions à re-déclarer (leur guérison les renverra). Le marqueur du compte est donc conservé. */
    var _proto = _nutProtoDe_(_courant);
    if (_proto >= NUT_PROTOCOLE_MIN_ && !(Number(data.nutProto) >= _proto)) data.nutProto = _proto;
    /* ÉCHEC PARTIEL EXPLICITE : `saveUserData_` écrit la santé (`h_`) AVANT `u_`. Si l'écriture échoue entre les deux, on rétablit `h_` tel qu'il était et on le DIT (jamais « ok », jamais un compte à moitié restauré en silence).
       🔒 V5-A (18/11/2026) — TROIS ISSUES, JAMAIS CONFONDUES, et toutes jugées sur l'ÉTAT RELU sous le verrou (pas sur ce que `saveUserData_` raconte : il ABSORBE l'échec d'écriture de `h_` et écrit quand même `u_`, ce qui laissait « ok » avec `bloodTests` encore là) :
         · `ecriture:'aucune'`     — l'état relu est celui d'AVANT (empreinte identique) : échec SANS écriture ;
         · `ecriture:'partielle'`  — l'état a changé et n'est pas l'état attendu : ÉCRITURE PARTIELLE, résultat AMBIGU (`etat_ambigu`) — jamais de nouvel essai automatique, jamais de rétablissement automatique (l'instantané de l'outil sert) ;
         · `ecriture:'indeterminee'` — l'état ne se relit pas.
       Le « ok » exige la POSTCONDITION (`_postRestauration_`) : valeurs attendues ET absences attendues, et, en `sansSante` (D6), `h_` octet pour octet. */
    const _sp = PropertiesService.getScriptProperties(), _hAvant = _sp.getProperty(santeKey_(email));
    const _classer = function() { const a = _etatCompteLire_(email); return a.erreur ? { ecriture: 'indeterminee', etat: null } : { ecriture: (a.etat === _lu.etat ? 'aucune' : 'partielle'), etat: a.etat }; };
    try {
      saveUserData_(email, data);
    } catch (eEcriture) {
      let _retabli = true;
      try { if (_hAvant === null || _hAvant === undefined) _sp.deleteProperty(santeKey_(email)); else _sp.setProperty(santeKey_(email), _hAvant); } catch (e2) { _retabli = false; }
      Logger.log('[FT adminRestore] ÉCRITURE ÉCHOUÉE pour ' + email + ' : ' + eEcriture.message + (_retabli ? ' (santé rétablie à son état d\'avant)' : ' ⚠️ santé NON rétablie — état à vérifier'));
      const _c = _classer();
      return json_({status:'error', ok:false, error:'restauration_echouee', sante_retablie:_retabli, ecriture:_c.ecriture, etat_ambigu:(_c.ecriture !== 'aucune'), nouvel_essai_automatique:false, etat:_c.etat, detail:String(eEcriture && eEcriture.message || eEcriture).slice(0, 160)});
    }
    /* la POSTCONDITION, sous le même verrou : aucun écrivain concurrent ne peut s'intercaler entre l'écriture et sa vérification */
    const _santeAvant = _lu.h || {};
    _verdict = _postRestauration_(loadUserData_(email) || {}, data, _ecritSante, _santeAvant, body.sansSante === true);
    if (body.sansSante === true && _sp.getProperty(santeKey_(email)) !== _hAvant) _verdict.manquants.push('h_');   // D6 : `h_` n'est PAS touché, octet pour octet
    if (_verdict.manquants.length || _verdict.residuels.length) _classe = _classer();
  } finally { _nutVerrouRendre_(_hv, 'adminRestore'); }

  try { _mirrorUserToSheet_(email, data); } catch(e) {
    Logger.log('[FT adminRestore] mirror sheet ignoré: ' + e.message);
  }

  const readBack = loadUserData_(email) || {};
  /* relecture de CONTENU : valeurs ET absences (voir `_postRestauration_`). Même nombre d'éléments mais contenu différent, ou champ qui devait disparaître et qui est encore là = `partial` + les NOMS (jamais « ok », jamais une valeur). */
  if (_verdict.manquants.length || _verdict.residuels.length) {
    return json_({status:'partial', ok:false, error:'restauration_incomplete', ecriture:_classe.ecriture, etat_ambigu:true, nouvel_essai_automatique:false, etat:_classe.etat, manquants:_verdict.manquants.slice(0, 40), residuels:_verdict.residuels.slice(0, 40), sessions:(readBack.sessions || []).length, prs:Object.keys(readBack.prs || {}).length,
      detail:'l\'état relu diffère de l\'état attendu : écriture ' + _classe.ecriture + ' — aucun nouvel essai automatique ; instantané de sécurité de l\'outil à utiliser'});
  }
  return json_({
    status: 'ok',
    sessions: (readBack.sessions || []).length,
    prs: Object.keys(readBack.prs || {}).length,
    name: readBack.profile && readBack.profile.name,
    etat: _etatCompteLire_(email).etat   // 🔒 P3 : le nouvel état (jamais une donnée)
  });
}

// ───────────────────────────────────────────────────────────
// Admin : liste tous les utilisateurs et leurs stats
function handleListUsers_(body) {
  if (!_checkTok_('ADMIN_TOKEN', body.adminToken)) return json_({status:'error', error:'unauthorized'});
  const props = PropertiesService.getScriptProperties().getProperties();
  const users = [];
  Object.keys(props).filter(k => k.startsWith('u_')).forEach(k => {
    try {
      const d = JSON.parse(_unpackUser_(props[k]));
      users.push({
        email: d.email || k.replace(/^u_/, ''),
        name: (d.profile && d.profile.name) || '?',
        sessions: (d.sessions || []).length,
        prs: Object.keys(d.prs || {}).length,
        updatedAt: d.updatedAt || '?'
      });
    } catch(e) { users.push({key:k, error:e.message}); }
  });
  users.sort((a,b) => (b.sessions||0)-(a.sessions||0));
  return json_({status:'ok', count:users.length, users});
}
