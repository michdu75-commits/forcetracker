/*!
 * Force Tracker — © 2026 Michel (michdu75@gmail.com). Tous droits réservés.
 * Code propriétaire. Toute reproduction, copie, distribution ou réutilisation,
 * totale ou partielle, est INTERDITE sans autorisation écrite de l'auteur.
 * All Rights Reserved — unauthorized copying or reuse is prohibited.
 */
// ─── STATE ───────────────────────────────────────────────────
// Code perso de protection du compte (stocké UNIQUEMENT en local sur l'appareil,
// JAMAIS envoyé au cloud comme donnée — seulement joint aux requêtes pour prouver l'accès).
function _authCode(){ try{ return localStorage.getItem('ft4_authcode')||''; }catch(e){ return ''; } }
function _setAuthCode(c){ try{ if(c) localStorage.setItem('ft4_authcode',c); else localStorage.removeItem('ft4_authcode'); }catch(e){} }
let _chartPts=[];
/* ⏱️ LE REPOS PAR DÉFAUT — UN SEUL PROPRIÉTAIRE (12/09/2026, ft-v1195)
   Michel : *« vas-y corrige tout »*, sur le 3ᵉ constat de l'audit de l'onglet Séance.
   ⛔⛔ MESURÉ AVANT, site par site : la même question — *« combien de repos si la personne n'a
   rien réglé ? »* — avait TROIS réponses, et elles ne se répartissaient même pas par fichier :
     · **130** → ici (l'installation) · `coach.js` (`_rythmeSeance`) · `log.js` (la barre de repos)
     · **120** → `app.js` ×2 (`_dureeSeanceMin`, `calcSessionCalories`)
     · **90**  → `log.js` ×2 (`startRest`, `_defRestForType`)
   👉 **`log.js` se contredisait à lui-même** (130 dans la barre, 90 dans le chrono et l'éditeur),
   ce qui est le signe le plus net qu'il ne s'agissait pas d'un choix mais d'un oubli (R2).
   ⚠️ DORMANT, PAS INOFFENSIF : `load()` pose toujours `S.defRest`, donc les replis ne se
   déclenchent jamais — c'est pour ça que personne ne l'a vu. Mais la divergence a DÉJÀ mordu
   une fois, en ft-v1080 : l'éditeur de programme annonçait 90 s en placeholder quand la séance
   appliquait 130. *Une valeur en double finit toujours par être lue au mauvais endroit.*
   ⭐ Le propriétaire répond à la question complète (« son réglage, sinon le défaut »), et pas
   seulement au défaut : sinon chaque appelant réécrirait le `||` et on y reviendrait. */
const REPOS_DEFAUT = 130;
function reposDefaut(){
  const n = (typeof S!=='undefined') ? +S.defRest : NaN;
  return (n>0) ? n : REPOS_DEFAUT;
}
let S={
  bw:80,barW:20,defRest:REPOS_DEFAUT,
  gender:'H',age:30,height:175,activityLevel:null,   // ⛔ jamais 1.55 d'office (D-016 étendue, 24/09 — voir _activiteValide)
  activitySrc:null,   // D-021 : 'choisi' = choisi/confirmé par la personne ; null = inconnue — voir etatActivite()
  workType:null,smoker:false,halo:'on',haloColor:'59,130,246',haloDir:'top',
  mensCycleStart:'',mensCycleDur:28,contraception:'',morpho:'',morphotype:'',
  sessions:[],prs:{},wkt:null,programmes:[],progExos:null,seenFeatures:[],reportedCustomEx:[],
  url:DEFAULT_URL,email:'',connected:false,
  nutritionPhase:'charge',
  creatDose:null,        // dose de créatine réglée à la main (null = suggestion de l'app)
  customExercises:[],exPhotos:{},
  neck:0,waist:0,hip:0,
  goal:'muscle',
  goal2:'',
  priorities:[],
  sleepLog:[],
  weightLog:[],
  mensLog:[],       // 📏 journal des mensurations — [{d,k,v,s}] · voir MENS_DEFS + mensAjouter()
  evalPasses:[],    // 📊 journal des passes du banc — [{ts,d,n,v,r,a,c}] · voir _evPassesEcrire (coach.js)
  evalHist:{},      // 📊 … et le détail PAR SCÉNARIO ({id:[{d,e}]}) — propriétaire : _evHistEcrire
  goalLog:[],        // historique des CHANGEMENTS d'objectif — voir _goalSet()
  dayStateLog:[],
  healthInbox:[],   // ⌚ activités reçues du téléphone (raccourci iOS → Santé) — voir app.js `_majHealthInbox`
  healthDaily:[],   // ❤️😴🚶 une entrée par jour venue de Santé ({date, rhr, sleep, steps}) — FC au
                     // repos exploitée par tracking.js `_rhrEcart` ; sleep/steps reçus (ft-v916) mais
                     // pas encore affichés côté app — ils dorment dans le compte, prêts pour la
                     // comparaison avec `S.sleepLog` le jour où l'écran sera construit (R30 : pas un
                     // oubli, une étape suivante non codée).
  strengthGoals:{},
  name:'',
  coachFree:0,
  histImports:0,
  bodyScanImports:0,
  premium:false,
  premiumExpiry:'',
  exRestPref:{},
  /* 🔁 POURQUOI CETTE PERSONNE REMPLACE CET EXERCICE-LÀ (17/08/2026)
     Michel : *« peut-être qu'il demande par une question QCM (ça ne coûte rien en token) pourquoi
     j'ai changé d'exercice »*. Rangé PAR NOM D'EXERCICE, comme `exRestPref` — c'est la même
     nature d'information (une préférence attachée à un mouvement), et elle migre donc avec les
     renommages du catalogue par le même chemin (R2).
     { 'Nom de l'exercice remplacé': {r:'gene'|'long'|'pris'|'envie', to:'Nom choisi', n:2, date} } */
  exSwaps:{},
  mealPlan:null,
  foodLog:[],
  foodSupprimes:[],   // NUT-SYNC-01 : registre DURABLE des suppressions volontaires du journal [{i:id, t:instant}] — jamais purgé (voir _foodSupprimer)
  /* 🫙 L'ANCIEN POT COMMUN — GELÉ DEPUIS LE 19/09/2026 (phase 3.1).
     ⛔ Plus AUCUN code ne l'incrémente : les trois capacités IA de la Nutrition ont chacune
     le sien (ci-dessous). Il est GARDÉ, pas supprimé, pour trois raisons écrites :
       ① il sert de SOURCE à la migration, et une restauration cloud peut ramener un profil
          d'avant cette version des mois plus tard (leçon `ft4_stmig1`, ft-v1213/1218) ;
       ② un appareil resté sur l'ancienne version continue de l'écrire — le jeter ici
          perdrait sa consommation au lieu de la reprendre ;
       ③ supprimer une donnée persistée est un aller simple, et rien ne l'exige.
     ⚠️ Lecture seule, donc : s'il se remet à MONTER, c'est qu'un écrivain a été oublié. */
  foodAiUses:0,
  /* 🫙 LES TROIS POTS SÉPARÉS (19/09/2026) — un par capacité, cf. FOOD_AI_POTS (app.js). */
  foodLabelAiUses:0,
  foodMealEstimateAiUses:0,
  foodBarcodeAiUses:0,
  healthProfile:null,
  a11y:false,
  colorblind:'',
  leftHand:false
};

// 🛡️ Lecture JSON sécurisée (audit 27/07) : une clé localStorage corrompue rend SA valeur par défaut
// au lieu de faire échouer tout load() — l'app ne démarre plus jamais « vidée » à cause d'une seule clé.
function _lsJson(k,fb){
  try{
    const raw=localStorage.getItem(k);
    if(raw===null||raw===undefined)return fb;
    const v=JSON.parse(raw);
    return (v===null||v===undefined)?fb:v;
  }catch(e){try{console.warn('[FT load] clé illisible, valeur par défaut :',k,e);}catch(_){}return fb;}
}

/* ═══ 🔑 L'IDENTITÉ D'UNE LIGNE DU JOURNAL ALIMENTAIRE ═══════════════════════════════════
   ⛔⛔ CE BLOC EXISTE PARCE QUE `ts` JOUAIT DEUX RÔLES À LA FOIS, ET QUE ÇA A ÉTÉ MESURÉ.
   `rejouerRepas` écrit ses lignes dans une boucle SYNCHRONE : plusieurs `Date.now()` tombent
   dans la même milliseconde, donc plusieurs lignes portent le MÊME `ts` — 9 exécutions sur 9,
   jusqu'à 5 lignes sur 5. Or `ts` était la SEULE poignée de l'interface. Conséquences mesurées
   par clics réels (dossier `MESURE-T01-TS-REJOUER-REPAS`) :
     · cliquer « OEUF » ouvrait et modifiait « PAIN » (`find` rend la PREMIÈRE) ;
     · cliquer la croix de « JUS » annonçait « PAIN sera retiré » et supprimait LES TROIS
       (`confirmRemoveFood` employait `find`, `removeFoodEntry` employait `filter` —
       celle qui ANNONCE et celle qui AGIT n'étaient pas d'accord).

   ⭐⭐ LE CHOIX D'ARCHITECTURE : on ne « rend pas `ts` unique », on SÉPARE les deux notions.
   `ts` reste un HORODATAGE — et il en est vraiment un : `_profilAlimentaire` en lit l'HEURE
   (`new Date(e.ts).getHours()`) pour deviner les horaires de repas, et quatre tris s'appuient
   dessus. Un `ts` gonflé d'un compteur serait un horodatage qui ment. L'identité est donc un
   champ à part, `id`, qui ne prétend rien dire du temps.
   ⛔ Le nom `id` n'est pas choisi au hasard : c'est DÉJÀ la convention du projet pour
   l'identité d'un enregistrement (`S.sessions` porte `{id, ts}`, et ses lecteurs font
   `s.ts||s.id`). `sourceId`, lui, identifie le PRODUIT, pas la ligne — les deux cohabitent
   sans ambiguïté.

   ⛔ PAS de `Math.random()` (consigne explicite) : `crypto.randomUUID` quand il existe, sinon
   `crypto.getRandomValues`. Le repli n'est pas décoratif — `crypto.randomUUID` n'existe qu'à
   partir de Safari 15.4 ET seulement en contexte sécurisé ; `getRandomValues` est disponible
   partout et même en http. ⛔ Et s'il n'y a VRAIMENT aucune source aléatoire, on ne retombe
   pas sur l'horloge : on refuse d'inventer une identité, et l'appelant s'en aperçoit. */
function _foodLineId(){
  try{
    if(typeof crypto!=='undefined' && typeof crypto.randomUUID==='function') return crypto.randomUUID();
    if(typeof crypto!=='undefined' && typeof crypto.getRandomValues==='function'){
      const a=new Uint8Array(16); crypto.getRandomValues(a);
      return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){}
  return null;
}

/* 🔑 L'IDENTITÉ DANS UN ATTRIBUT HTML — LISTE BLANCHE, PAS ÉCHAPPEMENT.
   La poignée voyage dans `onclick="openEditFood('…')"`. `_escFood` traite `&`, `<` et `>` mais
   **pas l'apostrophe**, qui est justement ce qui refermerait l'attribut. Plutôt que d'ajouter un
   échappement de plus, on FILTRE : l'identité est fabriquée par nous et n'est faite que de
   caractères hexadécimaux et de tirets, donc tout le reste est retiré. ⭐ Un filtre ne peut pas
   produire une apostrophe ; un échappement mal choisi, si. Et si une valeur inattendue arrivait,
   la recherche échouerait simplement — on échoue FERMÉ, jamais en exécutant. */
function _foodIdAttr(id){ return String(id==null?'':id).replace(/[^0-9a-zA-Z-]/g,'').slice(0,64); }

/* ⭐⭐ LA COMPATIBILITÉ DES LIGNES HISTORIQUES — ET CE N'EST PAS UN DRAPEAU « MIGRATION FAITE ».
   Une restauration cloud réinjecte le journal TEL QU'IL A ÉTÉ SAUVÉ (`setup.js` fait
   `S.foodLog=d.foodLog`), donc des lignes sans `id`, et à `ts` déjà en double, peuvent revenir
   à n'importe quel moment — bien après une migration ponctuelle. Un drapeau one-time laisserait
   le défaut rentrer par la porte de service. *C'est exactement le piège de `ft4_stmig1` sur les
   types de série, écrit dans le journal de ft-v1213.*
   👉 Le mécanisme est donc IDEMPOTENT et REJOUABLE : on le passe à chaque chargement, à chaque
   fusion et avant chaque rendu du journal. Il ne coûte rien quand tout est déjà en règle.
   ⛔⛔ IL NE TOUCHE QU'À L'IDENTITÉ MANQUANTE. Aucune macro, aucune date, aucun repas, aucune
   quantité, aucune portion, aucun `per100`, aucune provenance ne bouge — une ancienne ligne
   gagne uniquement ce qui lui manquait. Rend le nombre de lignes enrichies (0 = rien à faire). */
/* 🔑⭐⭐ NUT-SYNC-01 — L'IDENTITÉ D'UNE ANCIENNE LIGNE EST DÉTERMINISTE, DONC STABLE.
   Avant : une ligne sans `id` recevait un identifiant ALÉATOIRE à chaque chargement, et rien ne l'enregistrait si la personne ne touchait à rien — « le prochain chargement en
   repose d'autres ». Conséquence : deux appareils (ou deux ouvertures) donnaient à la MÊME ancienne ligne deux identités différentes, donc aucune suppression ne pouvait la
   désigner de façon sûre.
   Maintenant : l'identité d'une ligne sans `id` est calculée À PARTIR DE TOUT SON CONTENU (`_empreinteFood` : tous les champs sauf `id`, `ts` compris) —
   `m1-` + 32 premiers caractères hexadécimaux du SHA-256 de cette empreinte. ⛔ Jamais le nom, les calories ou la date SEULS : deux repas voulus identiques ont des `ts` différents
   donc des empreintes différentes ; si deux lignes sont réellement indiscernables (même empreinte), elles reçoivent `…`, `…-2`, `…-3` selon leur rang — deux entrées DISTINCTES,
   jamais fusionnées — et deux appareils qui portent le même multi-ensemble leur donnent les mêmes identités.
   ⛔ Un `id` déjà présent n'est JAMAIS régénéré. Seule exception, indispensable à l'unicité : un `id` PORTÉ PAR PLUSIEURS lignes (donnée corrompue) n'est gardé que par UNE — celle dont
   l'empreinte est la plus petite (indépendant de l'ordre de la liste, donc identique sur tous les appareils) ; les autres reçoivent une identité déterministe.
   Idempotent et reprenable : rien n'est écrit ici (la sauvegarde suit au premier `persist()` naturel) ; si le chargement est interrompu, le suivant recalcule les MÊMES identités.
   ⛔⛔ IL NE TOUCHE QU'À L'IDENTITÉ MANQUANTE OU EN DOUBLE. Aucune macro, aucune date, aucun repas, aucune quantité, aucune portion, aucun `per100`, aucune provenance ne bouge.
   Rend le nombre de lignes dont l'identité a été posée (0 = rien à faire). */
function _sha256hex(msg){
  if(!_sha256hex.K){
    const K=[], H=[]; let n=2;
    const frac=x=>x-Math.floor(x);
    for(let c=0;c<64;n++){
      let premier=true; for(let d=2;d*d<=n;d++){ if(n%d===0){ premier=false; break; } }
      if(!premier) continue;
      if(c<8) H[c]=(frac(Math.sqrt(n))*4294967296)>>>0;
      K[c]=(frac(Math.cbrt(n))*4294967296)>>>0; c++;
    }
    _sha256hex.K=K; _sha256hex.H=H;
  }
  const K=_sha256hex.K, octets=new TextEncoder().encode(String(msg)), l=octets.length;
  const n=((l+9+63)>>6)<<6, m=new Uint8Array(n); m.set(octets); m[l]=0x80;
  const dv=new DataView(m.buffer); dv.setUint32(n-8, Math.floor(l/0x20000000)); dv.setUint32(n-4, (l<<3)>>>0);
  let h=_sha256hex.H.slice(); const w=new Uint32Array(64);
  for(let o=0;o<n;o+=64){
    for(let i=0;i<16;i++) w[i]=dv.getUint32(o+i*4);
    for(let i=16;i<64;i++){
      const x=w[i-15], y=w[i-2];
      const s0=((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3), s1=((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10);
      w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
    }
    let [a,b,c,d,e,f,g,hh]=h;
    for(let i=0;i<64;i++){
      const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)), ch=(e&f)^(~e&g);
      const t1=(hh+S1+ch+K[i]+w[i])>>>0;
      const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10)), maj=(a&b)^(a&c)^(b&c);
      const t2=(S0+maj)>>>0;
      hh=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
    }
    h=[(h[0]+a)>>>0,(h[1]+b)>>>0,(h[2]+c)>>>0,(h[3]+d)>>>0,(h[4]+e)>>>0,(h[5]+f)>>>0,(h[6]+g)>>>0,(h[7]+hh)>>>0];
  }
  return h.map(x=>x.toString(16).padStart(8,'0')).join('');
}
function _foodLogIdentifier(liste){
  if(!Array.isArray(liste)) return 0;
  const objet=l=>!!l && typeof l==='object';
  const valide=l=>typeof l.id==='string' && l.id.length>=8;
  const emp=l=>_empreinteFood(l);
  // ① un `id` porté par plusieurs lignes : une seule le garde (la plus petite empreinte), les autres sont à refaire
  const parId=Object.create(null), aRefaire=[];
  liste.forEach((l,i)=>{ if(objet(l) && valide(l)) (parId[l.id]=parId[l.id]||[]).push(i); });
  Object.keys(parId).forEach(id=>{
    const idx=parId[id]; if(idx.length<2) return;
    const e=idx.map(i=>[emp(liste[i]),i]).sort((x,y)=> x[0]<y[0]?-1 : x[0]>y[0]?1 : x[1]-y[1]);
    e.slice(1).forEach(x=>aRefaire.push(x[1]));
  });
  liste.forEach((l,i)=>{ if(objet(l) && !valide(l)) aRefaire.push(i); });
  if(!aRefaire.length) return 0;
  // ② les identités déjà prises (toutes les lignes qui gardent la leur)
  const redo=new Set(aRefaire), pris=new Set();
  liste.forEach((l,i)=>{ if(objet(l) && valide(l) && !redo.has(i)) pris.add(l.id); });
  // ③ identité = empreinte du contenu + rang parmi les lignes de MÊME empreinte (dans l'ordre de la liste)
  const rang=Object.create(null); let n=0;
  aRefaire.sort((x,y)=>x-y).forEach(i=>{
    const l=liste[i], h=_sha256hex(emp(l)).slice(0,32);
    let r=(rang[h]||0)+1, id;
    do{ id='m1-'+h+(r>1?'-'+r:''); r++; }while(pris.has(id));
    rang[h]=r-1; pris.add(id); l.id=id; n++;
  });
  return n;
}

/* 🗑️⭐⭐ NUT-SYNC-01 — UNE SUPPRESSION VOLONTAIRE EST UN FAIT ENREGISTRÉ, PAS UNE ABSENCE.
   Avant : retirer un repas, c'était l'ABSENCE d'une ligne dans le journal envoyé. Le serveur ne pouvait pas distinguer « la personne l'a supprimé » de « cet appareil n'a pas (ou
   plus) la ligne » — après une panne d'écriture, un historique local raccourci ou un appareil resté hors ligne, l'absence était lue comme une suppression, ou à l'inverse la
   ligne supprimée revenait avec l'ancienne copie d'un autre appareil.
   Maintenant : `S.foodSupprimes` = [{i:identité de la ligne, t:instant}], clé `ft4_food_supprimes`, écrite par SON écrivain (`_ecrireSuppressionsLocal`, qui dit s'il a écrit).
     · ⛔ ELLE S'ÉCRIT AVANT LA LIGNE : `_foodSupprimer(id)` ne rend `true` que si le registre est sur le téléphone. Sinon la ligne n'est PAS retirée et l'appelant le dit — jamais une
       réussite trompeuse, jamais une suppression « à moitié ».
     · Le registre fait foi sur la ligne : au chargement, à chaque fusion et à chaque restauration, une ligne dont l'identité y figure est retirée (`_foodAppliquerSuppressions`). Une
       panne qui empêche de réécrire le journal ne peut donc plus faire revenir une ligne supprimée.
     · Il ne s'efface JAMAIS (aucune expiration : une purge ferait revenir la ligne depuis un appareil resté absent) ; une entrée coûte une soixantaine d'octets.
     · Il VOYAGE avec la synchro (`setup.js`) et s'additionne partout (union) : la suppression gagne sur toute version de la ligne, modification comprise. */
function _foodSupprimesNormaliser(x){
  /* NUT-SYNC-01 FINAL — TROIS ÉTATS, JAMAIS CONFONDUS, lisibles sur l'entrée elle-même (aucune clé de stockage de plus) :
       · ni `c` ni `x`  = ENREGISTRÉE SUR CE TÉLÉPHONE, EN ATTENTE de la confirmation du serveur ;
       · `c` (instant)  = CONFIRMÉE : le serveur l'a écrite et l'a dit dans un accusé valide ;
       · `x` (code)     = REJETÉE : le serveur a répondu qu'il ne pouvait pas (ex. NUT_TOMBSTONE_LIMIT) — elle reste ici, et fait toujours loi sur ce téléphone.
     Une entrée n'est JAMAIS effacée, quel que soit son état. */
  const out=[], idx=Object.create(null);
  (Array.isArray(x)?x:[]).forEach(e=>{
    const i=(e && typeof e==='object') ? e.i : e;
    if(typeof i!=='string' || i.length<8 || i.length>64 || !/^[0-9A-Za-z-]+$/.test(i)) return;
    const o2=(e && typeof e==='object') ? e : {};
    const t=(isFinite(+o2.t) && +o2.t>0) ? Math.floor(+o2.t) : 0;
    const c=(isFinite(+o2.c) && +o2.c>0) ? Math.floor(+o2.c) : 0;
    const xx=(typeof o2.x==='string') ? o2.x.replace(/[^0-9A-Za-z_\-]/g,'').slice(0,40) : '';
    if(idx[i]!==undefined){
      const o=out[idx[i]];
      if(t && (!o.t || t<o.t)) o.t=t;
      if(c && (!o.c || c>o.c)) o.c=c;
      if(xx && !o.x) o.x=xx;
      if(o.c) delete o.x;
      return;
    }
    const n={i:i, t:t}; if(c) n.c=c; else if(xx) n.x=xx;
    idx[i]=out.length; out.push(n);
  });
  return out;
}
/* `deServeur` : la liste vient du COMPTE (profil chargé au démarrage, restauration) — ces entrées sont par définition déjà chez le serveur, donc confirmées. */
function _foodSupprimesFusion(a,b,deServeur){
  const dessus=(Array.isArray(b)?b:[]).map(e=>{
    if(!deServeur) return e;
    const o=(e && typeof e==='object') ? e : {i:e};
    return Object.assign({}, o, {c:Date.now()});
  });
  return _foodSupprimesNormaliser((Array.isArray(a)?a:[]).concat(dessus));
}
/* Ce qui part au serveur : l'identité et l'instant des suppressions NON CONFIRMÉES (en attente ou différées), jamais l'état local.
   ⚙️ NUT-SYNC-02 phase A : avant, le registre ENTIER partait à chaque synchro, confirmé ou non — 59 Ko à 1 000 entrées, 176 Ko à 3 000 (calculé), à chaque envoi. Une suppression CONFIRMÉE est chez le serveur : la renvoyer ne sert à rien tant
   que le serveur ne l'a pas perdue — ce que la guérison (`_nutTraiterReponse`) détecte (le serveur annonce MOINS d'entrées que l'appareil n'en a confirmé) et corrige en les remettant « en attente ». */
function _foodSupprimesPourEnvoi(){ return _foodSupprimesNormaliser(S.foodSupprimes).filter(e=>!e.c).map(e=>({i:e.i, t:e.t})); }
/* Le registre COMPLET, confirmé ou non — pour le miroir seulement (il REMPLACE son champ : jamais un sous-ensemble). */
function _foodSupprimesTous(){ return _foodSupprimesNormaliser(S.foodSupprimes).map(e=>({i:e.i, t:e.t})); }
/* Les suppressions que le serveur n'a PAS encore confirmées (en attente OU rejetées) : à renvoyer, à ne jamais perdre. */
function _foodSupprimesEnAttente(){ return _foodSupprimesNormaliser(S.foodSupprimes).filter(e=>!e.c); }
/* Un identifiant d'opération par envoi : le serveur l'écho, l'appareil ne croit un accusé que s'il porte le SIEN. */
function _nutNouvelIdOperation(){
  try{
    if(typeof crypto!=='undefined' && typeof crypto.randomUUID==='function') return crypto.randomUUID();
    if(typeof crypto!=='undefined' && typeof crypto.getRandomValues==='function'){
      const a=new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){}
  return 'op'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
}
/* Retire du journal (sur place) les lignes dont l'identité figure au registre. Rend le nombre de lignes retirées. */
function _foodAppliquerSuppressions(){
  const reg=S.foodSupprimes||[]; if(!reg.length || !Array.isArray(S.foodLog)) return 0;
  const m=Object.create(null); reg.forEach(e=>{ m[e.i]=1; });
  let n=0;
  for(let k=S.foodLog.length-1;k>=0;k--){ const l=S.foodLog[k]; if(l && typeof l.id==='string' && m[l.id]){ S.foodLog.splice(k,1); n++; } }
  return n;
}
/* L'écrivain du registre — le même geste que `_ecrireJournalLocal` : `true` seulement si la clé a été écrite (mode démo : rien n'est écrit par conception → `true`), jamais d'exception. */
function _ecrireSuppressionsLocal(){
  if(window._demoMode) return true;
  try{ localStorage.setItem('ft4_food_supprimes',JSON.stringify(S.foodSupprimes||[])); return true; }
  catch(e){ try{ console.warn('[FT suppressions] écriture locale refusée',e); }catch(_){} return false; }
}
/* Enregistre la suppression d'UNE ligne, DURABLEMENT. `true` = le registre est écrit (la ligne peut alors être retirée) ; `false` = rien n'a changé. Ne touche pas au journal. */
function _foodSupprimer(id){
  if(typeof id!=='string' || !id) return false;
  const avant=S.foodSupprimes||[];
  S.foodSupprimes=_foodSupprimesFusion(avant,[{i:id,t:Date.now()}]);
  if(!S.foodSupprimes.some(e=>e.i===id)){ S.foodSupprimes=avant; return false; }   // identité refusée par la normalisation
  if(!_ecrireSuppressionsLocal()){ S.foodSupprimes=avant; return false; }
  return true;
}

/* ☁️🍽️ NUT-FOODLOG-RESTORE-01 (01/10/2026, lot Nutrition 3) — LA RESTAURATION FAIT UNE UNION DU
   JOURNAL, ELLE NE CHOISIT PLUS UNE LISTE PAR SA LONGUEUR.
   ⛔ Mesuré sur master `1ca144ad` : `_applyRestoreData` remplaçait le journal du téléphone par celui
   du cloud dès qu'il avait AUTANT ou PLUS de lignes — une ligne locale jamais synchronisée
   disparaissait (mémoire ET disque), par « Restaurer » comme au démarrage automatique.
   ⭐ Même principe que les séances (`_fusionnerSeancesRestauration`, lot 3), décision de Michel :
     · toutes les lignes du TÉLÉPHONE restent, dans leur ordre ;
     · une ligne du cloud dont l'`id` (le même critère que `_foodLogIdentifier` : chaîne de 8
       caractères ou plus) est déjà sur le téléphone : la version du TÉLÉPHONE reste (aucune donnée
       locale n'est écrasée) — mais seulement pour UN exemplaire ; un 2ᵉ exemplaire distinct du même
       `id` est une collision, préservée (C7′, voir plus bas) ;
     · une ligne du cloud d'`id` inconnu est AJOUTÉE ; deux copies STRICTEMENT identiques du même
       `id` dans le cloud n'en font qu'une, deux contenus différents restent tous les deux
       (`_foodLogIdentifier` redonne alors un `id` neuf au second) ;
     · ligne du cloud SANS `id` (ancienne sauvegarde) : elle n'est reconnue que par une copie
       STRICTEMENT identique sur le téléphone — tous les champs enregistrés sauf `id`, puisque le
       téléphone a pu lui en poser un au chargement — et une fois pour une fois (multi-ensemble) :
       trois yaourts identiques d'un côté et deux de l'autre en laissent trois. Sinon elle est
       ajoutée. *Un doublon vaut mieux qu'une perte silencieuse.*
   ⛔ Aucune ressemblance approximative (nom, date, calories…) ne fait disparaître une ligne. */
function _empreinteFood(l){
  /* NUT-SYNC-01 FINAL : `rev` (révision) et `modifiedAt` sont posés par le SERVEUR sur la ligne, ils ne DÉCRIVENT pas le repas — ignorés AU NIVEAU DE LA LIGNE seulement (`haut`). Sans cela une ligne
     et sa copie identique ne se reconnaîtraient plus dès que l'une a reçu sa révision (restauration, identité des anciennes lignes). Une ancienne ligne n'a pas ces champs : son empreinte, donc
     l'identité déterministe qui en dérive, ne change pas d'un octet. */
  const tri=(v,haut)=>Array.isArray(v)?v.map(x=>tri(x,false)):(v&&typeof v==='object')
    ?Object.keys(v).filter(k=>k!=='id' && !(haut && (k==='rev'||k==='modifiedAt'))).sort().reduce((o,k)=>{o[k]=tri(v[k],false);return o;},{}):v;
  try{ return JSON.stringify(tri(l,true)); }catch(e){ return String(Math.random()); }
}
function _fusionnerFoodLogRestauration(local, cloud){
  const out=Array.isArray(local)?local.slice():[];
  const idValide=l=>(typeof l.id==='string' && l.id.length>=8);
  const parIdLocal=new Map(), libres=new Map(), cloudParId=new Map(), objLocal=new Map();
  out.forEach(l=>{
    if(!l||typeof l!=='object') return;
    if(idValide(l) && !parIdLocal.has(l.id)){ parIdLocal.set(l.id,_empreinteFood(l)); objLocal.set(l.id,l); }
    const e=_empreinteFood(l); libres.set(e,(libres.get(e)||0)+1);
  });
  const nuage=(Array.isArray(cloud)?cloud:[]).filter(c=>c&&typeof c==='object');
  /* C7′ (01/10/2026, décision de Michel) — UNE COLLISION D'ID NE FAIT PLUS PERDRE UNE LIGNE.
     Pour un `id` présent sur le téléphone, UN SEUL exemplaire du cloud est « sa » version (absorbée,
     le téléphone gagne) : celui qui lui est strictement identique s'il existe, sinon le premier. Les
     AUTRES exemplaires du même `id` au contenu distinct sont des collisions : préservées (id neuf
     posé par `_foodLogIdentifier`), sauf si le téléphone porte déjà ce contenu exact — c'est la
     collision préservée à une restauration précédente, et la reprendre la doublerait (idempotence). */
  const absorbe=new Set();
  parIdLocal.forEach((eLoc,id)=>{
    let premier=-1, identique=-1;
    nuage.forEach((c,k)=>{ if(c.id!==id) return; if(premier<0) premier=k; if(identique<0 && _empreinteFood(c)===eLoc) identique=k; });
    if(premier>=0) absorbe.add(identique>=0?identique:premier);
  });
  let ajoutees=0;
  nuage.forEach((c,k)=>{
    if(idValide(c)){
      const e=_empreinteFood(c), vus=cloudParId.get(c.id)||[];
      if(absorbe.has(k)){                                                        // la version de la ligne du téléphone : il garde la sienne
        vus.push(e); cloudParId.set(c.id,vus);
        /* NUT-SYNC-01 FINAL — il APPREND seulement la révision du serveur, et seulement si le contenu est identique (sa révision de base est alors vraie). Sinon il garde la sienne telle quelle :
           au prochain envoi le serveur dira « conflit » et les DEUX versions seront gardées. */
        const lo=objLocal.get(c.id);
        if(lo && Number.isSafeInteger(c.rev) && c.rev>(Number.isSafeInteger(lo.rev)?lo.rev:0) && _empreinteFood(lo)===e){ lo.rev=c.rev; if(c.modifiedAt) lo.modifiedAt=c.modifiedAt; }
        return;
      }
      if(vus.indexOf(e)>=0 || parIdLocal.get(c.id)===e) return;                 // copie strictement identique
      vus.push(e); cloudParId.set(c.id,vus);
      if(vus.length>1 || parIdLocal.has(c.id)){                                // un exemplaire SUPPLÉMENTAIRE de cet id
        const n=libres.get(e)||0;
        if(n>0){ libres.set(e,n-1); return; }                                  // déjà préservé sur le téléphone
      }
      out.push(c); ajoutees++; return;
    }
    const e=_empreinteFood(c), n=libres.get(e)||0;
    if(n>0){ libres.set(e,n-1); return; }                          // la même ancienne ligne, déjà sur le téléphone
    out.push(c); ajoutees++;
  });
  return {liste:out, ajoutees};
}

/* 🙈🧹 NV2-FIAB (24/10/2026, mission de Michel) — « ✕ » ET LA REMISE À ZÉRO SONT DES DATES DE DÉPART, SYNCHRONISÉES.
   `S.hiddenFoods` dit ce que les PROPOSITIONS (« Mes aliments », « Déjà noté par toi », les favoris, les repas habituels,
   les idées) ne montrent plus. ⛔ Jamais le journal : il reste intact, ses totaux aussi.
   ⭐ Une entrée = {k, t} : l'identité masquée (`id:…` = code-barres ou `ciqual:…` ; `nom:…` pour un aliment sans
      identifiant ; un nom nu pour un masquage d'avant le 23/10) et l'INSTANT du masquage. Ce qui a été noté (ou mis en
      favori) AVANT `t` n'est plus proposé ; ce qui est noté APRÈS revient de lui-même — re-noter, c'est le vouloir.
   ⭐ `k:'*'` = la REMISE À ZÉRO (décision de Michel du 24/10, Q14) : une seule date, pas une liste qui grossit.
   ⭐ Fusionner deux appareils est sans perte et sans ordre : par identité, le plus TARD gagne (max de `t`) ; une
      entrée antérieure à la remise à zéro n'a plus d'effet, elle tombe. C'est ce qui empêche toute réapparition par
      la synchro, la restauration ou un autre téléphone — chacun applique les mêmes dates.
   ⛔ Avant : des chaînes, locales, jamais synchronisées (Principal, N2 du 24/10), masquées « jusqu'à ce qu'on le
      re-note » — elles deviennent {k, t:maintenant}, le même sens dit en date. Une date future (horloge fausse) est
      ramenée à maintenant ; la liste est bornée, la remise à zéro n'en sort jamais. */
const _NUT_MASQUES_MAX=300;
function _nutMasquesNormaliser(liste, maintenant){
  const now=+maintenant||Date.now(), par=Object.create(null);
  (Array.isArray(liste)?liste:[]).forEach(x=>{
    let k='', t=0;
    if(typeof x==='string'){ k=x; t=now; }
    else if(x && typeof x==='object' && typeof x.k==='string'){ k=x.k; t=+x.t; }
    k=String(k||'').trim().toLowerCase().slice(0,120);
    if(!k || !(isFinite(t) && t>0)) return;
    if(t>now) t=now;
    if(!(k in par) || t>par[k]) par[k]=t;
  });
  const g=par['*']||0;
  const out=Object.keys(par).filter(k=>k!=='*' && par[k]>g).map(k=>({k:k, t:par[k]}))
    .sort((a,b)=>(b.t-a.t)||(a.k<b.k?-1:1)).slice(0, g ? _NUT_MASQUES_MAX-1 : _NUT_MASQUES_MAX);
  return g ? [{k:'*', t:g}].concat(out) : out;
}
function _nutMasquesFusion(a, b, maintenant){
  return _nutMasquesNormaliser([].concat(Array.isArray(a)?a:[], Array.isArray(b)?b:[]), maintenant);
}
/* La date de départ d'un aliment : la plus tardive de la remise à zéro, de son identité (`cle`, celle de `_n2Cle`)
   et — pour les masquages d'avant le 23/10 seulement — de son nom nu. ⛔ Un `nom:…` ne masque jamais un produit qui
   a un code-barres : deux produits ne se confondent pas par leur nom (D-111). */
function _nutDepart(masques, cle, nom){
  const c=String(cle||'').trim().toLowerCase(), n=String(nom||'').trim().toLowerCase();
  let t=0;
  (Array.isArray(masques)?masques:[]).forEach(e=>{
    if(e && typeof e==='object' && (e.k==='*' || e.k===c || (n && e.k===n))) t=Math.max(t, +e.t||0);
  });
  /* ⭐ B2 (29/10/2026) — LECTURE NORMALISÉE DES CLÉS `nom:…`, ET RIEN D'AUTRE. « Crème fraîche » masquée doit aussi masquer « Creme fraiche » :
     les deux listes regroupaient avec deux règles différentes (accents, apostrophes, ponctuation, espaces). On compare donc la clé `nom:` de
     l'aliment à celles qui sont ENREGISTRÉES, des deux côtés normalisées par `_afNorm` (le propriétaire, app.js).
     ⛔ LECTURE SEULEMENT : aucune clé enregistrée ne change (même format, plafond de 300 inchangé, aucune migration) — un appareil resté sur
        l'ancienne version lit et écrit la même liste. ⛔ Seules les clés `nom:…` sont normalisées : `id:…` (code-barres, `ciqual:…`), `*` et les
        anciens noms nus (avant le 23/10) restent comparés À L'IDENTIQUE (boucle ci-dessus) — deux produits ne se confondent jamais par un nom (D-111).
     ⛔ `_afNorm` vit dans app.js, chargé APRÈS ce fichier : s'il n'existe pas encore, on garde l'ancienne lecture (aucun effet au démarrage). */
  const nc=_nutNomNormalise(c);
  if(nc) t=Math.max(t, _nutMasquesNomIndex(masques)[nc]||0);
  return t;
}
/* 'nom:xxx' → 'nom:' + `_afNorm`(xxx) ; null si ce n'est pas une clé `nom:`, si `_afNorm` n'est pas encore là, ou si le nom normalisé est vide. */
function _nutNomNormalise(k){
  if(typeof k!=='string' || k.indexOf('nom:')!==0 || typeof _afNorm!=='function') return null;
  const r=_afNorm(k.slice(4));
  return r ? 'nom:'+r : null;
}
/* L'index de lecture des masquages `nom:` : clé normalisée → date la plus tardive. Calculé UNE fois par liste (la liste est remplacée, jamais
   modifiée sur place : `_nutMasquesFusion`) — `_n2Propose` est appelé une fois par ligne du journal, normaliser 300 clés à chaque appel serait trop lent. */
const _nutMasquesIdx=(typeof WeakMap==='function') ? new WeakMap() : null;
function _nutMasquesNomIndex(masques){
  const liste=Array.isArray(masques)?masques:[];
  let c=_nutMasquesIdx ? _nutMasquesIdx.get(liste) : null;
  if(c && c.n===liste.length) return c.idx;
  const idx=Object.create(null);
  liste.forEach(e=>{
    if(!e || typeof e!=='object') return;
    const k=_nutNomNormalise(e.k); if(!k) return;
    idx[k]=Math.max(idx[k]||0, +e.t||0);
  });
  if(_nutMasquesIdx && liste.length) _nutMasquesIdx.set(liste, {n:liste.length, idx:idx});
  return idx;
}
/* Les favoris qui restent proposés : un favori porte l'instant où il a été mis (`t`, depuis le 24/10) ; sans lui, il
   date d'avant — donc d'avant toute remise à zéro et tout « ✕ ». `cle` = la fonction d'identité de l'app (`_n2Cle`). */
function _nutFavorisVivants(favs, masques, cle){
  return (Array.isArray(favs)?favs:[]).filter(f=>{ if(!f) return false; const d=_nutDepart(masques, cle(f), f.name); return !d || (+f.t||0) > d; });
}

/* ═══ 🫙 LA MIGRATION DU POT COMMUN VERS LES TROIS POTS (19/09/2026, phase 3.1) ════════════
   Michel : *« Je veux une migration déterministe et prudente. […] Ne tente pas de
   reconstruire une répartition historique inexistante. »*

   ⭐⭐ LA RÈGLE EST VOLONTAIREMENT CONSERVATRICE, et c'est son seul mérite : chaque pot neuf
   hérite du TOTAL de l'ancien. Quelqu'un qui a consommé 10 essais du pot commun démarre donc
   à 10 sur CHAQUE capacité — pas à 0. ⛔ On ne sait pas comment ces 10 se répartissaient
   entre l'étiquette, le repas décrit et le code-barres : *l'information n'a jamais été
   enregistrée, donc elle n'existe pas, donc on ne l'invente pas* (règle d'or 15 + R29).
   👉 L'erreur qui reste est bornée et va dans le bon sens : on peut sur-compter, jamais
   offrir 25 essais neufs à quelqu'un qui en avait déjà consommé 20.

   ⛔⛔ CE N'EST PAS UN DRAPEAU « MIGRATION FAITE », ET C'EST LA DÉCISION CENTRALE. Une
   restauration cloud remplace l'état APRÈS le chargement, et peut ramener un profil
   d'AVANT cette version des mois plus tard — c'est mot pour mot le piège de `ft4_stmig1`
   (ft-v1213) et celui de l'identité des lignes du journal (ft-v1218). La migration est donc
   une RÈGLE rejouée à chaque chargement et après chaque restauration, et elle est
   idempotente par construction : un pot déjà numérique n'est jamais retouché.

   ⚠️ LE SIGNAL EST L'ABSENCE, PAS LA VALEUR. `_lsNombreOuNull` rend `null` quand la clé
   n'existe pas — si elle rendait 0, un pot jamais écrit serait indiscernable d'un pot
   légitimement à zéro, et la migration ne se déclencherait jamais. */
function _lsNombreOuNull(cle){
  try{
    const v=localStorage.getItem(cle);
    if(v===null||v===undefined||v==='')return null;   // ⛔ jamais écrit → on le DIT
    const n=parseInt(v,10);
    return (isFinite(n)&&n>=0)?n:null;                // illisible ou négatif → à re-dériver
  }catch(e){ return null; }
}
const FOOD_AI_POTS_CHAMPS=['foodLabelAiUses','foodMealEstimateAiUses','foodBarcodeAiUses'];
function _foodAiMigrer(){
  const anc=Math.max(0,parseInt(S.foodAiUses,10)||0);
  let n=0;
  for(let i=0;i<FOOD_AI_POTS_CHAMPS.length;i++){
    const ch=FOOD_AI_POTS_CHAMPS[i];
    const v=parseInt(S[ch],10);
    /* ⛔ Un pot valide n'est JAMAIS retouché : c'est ce qui rend la fonction idempotente et
       ce qui empêche un ancien pot remonté par une restauration de le faire remonter. */
    if(isFinite(v)&&v>=0){ S[ch]=v; continue; }
    S[ch]=anc; n++;
  }
  return n;                      // nombre de pots dérivés — lu par les témoins
}

/* ══════════════════════════════════════════════════════════════════════════════════════
   🧾 LA PROVENANCE DE `coachMemory` — arbitrage de Michel du 20/09/2026, OPTION B
   ══════════════════════════════════════════════════════════════════════════════════════
   ⛔⛔ CE QU'ON NE FAIT PAS, ET C'EST LA DÉCISION CENTRALE : `S.coachMemory` RESTE UNE
   CHAÎNE. Mesuré avant d'écrire une ligne — elle traverse **19 lignes de code** (32
   occurrences), dont le contrat
   réseau du Worker (`const memory = body.coachMemory || ''`, concaténé dans le prompt) et
   le nettoyeur de chaîne d'Apps Script (`_ps_`). *En faire un objet aurait injecté
   « [object Object] » dans le prompt de Milo* — exactement le recul que l'arbitrage
   interdit. La provenance vit donc **À CÔTÉ**, dans un champ neuf.

   ⭐ CE N'EST PAS UNE DUPLICATION (R2) : `coachMemory` porte le TEXTE, `coachMemoryMeta`
   porte D'OÙ IL VIENT. Deux informations différentes, deux propriétaires.

   ⚠️⚠️ ET LE STATUT N'EST **PAS** UNE VALIDATION — consigne explicite de Michel :
   *« ne donne surtout pas à coachMemory le statut `validated` simplement parce qu'elle
   existe »*. Un résumé produit par une IA n'est pas une vérité que la personne a
   confirmée : `registre.observations` a `validated` parce que quelqu'un a répondu OUI.
   👉 ***provenance ≠ validation.*** D'où deux valeurs seulement, et aucune qui prétende
   à l'accord de qui que ce soit :
     · `generated` — produite par le format actuel, on sait par quoi et quand ;
     · `legacy`    — elle existait avant le 20/09, **on ne sait pas**, et on l'écrit.

   ⛔ ON N'INVENTE JAMAIS UNE PROVENANCE. Pour une mémoire ancienne, le moteur, la date et
   la source valent `null` — pas une valeur plausible. *Une fausse précision est pire
   qu'un trou déclaré* (règle d'or #16).
   ══════════════════════════════════════════════════════════════════════════════════════ */
const COACH_MEM_META_CLE = 'ft4_coach_mem_meta';
const COACH_MEM_SCHEMA   = 1;   // change ⇒ prévoir la migration, comme `_GARDIEN_REGLE`

/* Le propriétaire UNIQUE de « cette mémoire a-t-elle une provenance ? ».
   ⚠️ IDEMPOTENTE PAR CONSTRUCTION, et rejouée au chargement **ET** après une restauration
   cloud — c'est la leçon de `ft4_stmig1` (ft-v1213) et des pots de ft-v1225 : une
   restauration remplace l'état APRÈS le chargement et peut ramener un profil d'avant des
   mois plus tard. Un drapeau « migration faite » serait donc faux le jour où ça arrive.
   ⛔ Une provenance DÉJÀ décrite n'est jamais retouchée : sans ça, une restauration
   rétrograderait en `legacy` une mémoire dont on connaissait le moteur. */
function _coachMemProvenance(){
  try{
    if(!S.coachMemory){ S.coachMemoryMeta=null; return 'vide'; }
    const m=S.coachMemoryMeta;
    if(m && typeof m==='object' && (m.statut==='generated'||m.statut==='legacy')) return 'inchangee';
    S.coachMemoryMeta={ v:COACH_MEM_SCHEMA, statut:'legacy', moteur:null, date:null, source:null };
    return 'legacy';
  }catch(e){ return 'erreur'; }
}

/* Appelée quand un résumé NEUF arrive. ⚠️ `moteur` vient de la réponse du serveur, il
   n'est pas deviné côté client : si le serveur ne le dit pas (Worker pas encore
   redéployé), on écrit `null` plutôt qu'un nom plausible. */
function _coachMemPoserProvenance(moteur){
  S.coachMemoryMeta={ v:COACH_MEM_SCHEMA, statut:'generated',
                      moteur:(typeof moteur==='string'&&moteur)?moteur:null,
                      date:new Date().toISOString(), source:'summarizeCoach' };
}

function load(){
  try{
    S.bw=parseFloat(localStorage.getItem('ft4_bw')||'0')||0;
    S.barW=parseFloat(localStorage.getItem('ft4_bar')||'20')||20;
    S.defRest=parseInt(localStorage.getItem('ft4_rest')||String(REPOS_DEFAUT))||REPOS_DEFAUT;
    S.expandAll=localStorage.getItem('ft4_expandall')==='1'; // option « tout dérouler » les exercices en séance (retour Emma)
    // MODE alimentaire — un seul à la fois : ils se contredisent (on n'est pas kéto ET low carb).
    // '' | keto | lowcarb | paleo | mediterraneen. ⚠️ RÉTROCOMPAT : les comptes qui avaient
    // l'ancien interrupteur `ft4_keto` basculent en mode 'keto' sans rien perdre.
    S.foodMode=localStorage.getItem('ft4_foodmode')||(localStorage.getItem('ft4_keto')==='1'?'keto':'');
    S.keto=(S.foodMode==='keto'); // alias conservé : plusieurs endroits le lisent encore
    // JEÛNE INTERMITTENT — indépendant du mode : c'est une question d'HORAIRES, pas de macros.
    // '' | 16-8 | 18-6 | 20-4 (heures de jeûne / fenêtre où l'on mange).
    S.fasting=localStorage.getItem('ft4_fasting')||'';
    S.gender=localStorage.getItem('ft4_gender')||'H';
    /* ⛔ B2 (24/09/2026) : ce qui est RELU passe par les MÊMES bornes que ce qui est SAISI —
       mesuré, un `ft4_ht` à `1e6` donnait un TDEE de 9,7 millions de kcal. Hors bornes = absent,
       donc « il manque ta taille », jamais un calcul sur une valeur impossible. */
    {const _a=parseInt(localStorage.getItem('ft4_age')||'0'); S.age=_ageValide(_a)?_a:0;}
    {const _h=parseFloat(localStorage.getItem('ft4_ht')||'0'); S.height=_tailleValide(_h)?_h:0;}
    /* ⛔⛔ B1 (décision Michel, 24/09/2026 — D-016 étendue à l'activité) : une activité JAMAIS
       CHOISIE n'est plus « Modéré (3-4j) ». Avant : `…||'1.55')||1.55` — l'absence de choix devenait
       en silence un multiplicateur qui fabriquait TDEE, macros et anneau « personnalisés ».
       Absent ou hors des 5 niveaux de l'écran → `null` → « il manque ton niveau d'activité ».
       ⚠️ LIMITE, écrite plutôt que cachée : `persist()` écrivait `ft4_act` à CHAQUE sauvegarde,
       donc un `1.55` déjà stocké ne dit pas s'il a été choisi. On le GARDE (on ne peut pas prouver
       qu'il ne l'a pas été) — la décision pour ces comptes-là revient à Michel. */
    S.activityLevel=_activiteValide(localStorage.getItem('ft4_act'));
    /* 🧾 D-021 (décision de Michel, 25/09) : la PROVENANCE du niveau d'activité. Une seule valeur
       écrite : 'choisi' (choisi ou confirmé par la personne, APRÈS cette version). Son absence
       veut dire « on ne sait pas » — jamais « choisi ». Sans niveau valide, pas de provenance. */
    S.activitySrc=(S.activityLevel!=null&&localStorage.getItem('ft4_act_src')==='choisi')?'choisi':null;
    /* 🧾 CONTRAT FT → MILO (25/09/2026) : plus de « bureau » par défaut. Un défaut silencieux se
       lisait comme un fait (Milo recevait « Bureau » pour un profil qui n'avait rien dit) et faisait
       sauter la question « métier » du questionnaire (elle se croyait déjà répondue). ⚖️ Aucun
       effet sur les calories : bureau et absent valent tous deux +0 kcal (`calcWorkExtra`). */
    {const _w=localStorage.getItem('ft4_work'); S.workType=(_w&&_TRAVAIL_VALIDES.indexOf(_w)>=0)?_w:null;}
    S.halo=localStorage.getItem('ft4_halo')||'on';
    if(S.halo==='blue')S.halo='on';                 // migration ancien nom
    if(S.halo!=='none'&&S.halo!=='on')S.halo='on';
    S.haloColor=localStorage.getItem('ft4_haloColor')||'59,130,246';
    // Apparence de la carte récup : 'anneau' (défaut, ft-v642) | 'moniteur' (ft-v645).
    // Défaut volontaire : personne ne change d'apparence sans l'avoir choisi.
    S.ringStyle=localStorage.getItem('ft4_ringstyle')==='moniteur'?'moniteur':'anneau';
    // Tracé d'ECG figé (style moniteur). Défaut : il défile.
    S.ecgStill=localStorage.getItem('ft4_ecgstill')==='1';
    S.haloDir=localStorage.getItem('ft4_haloDir')||'top';
    S.smoker=localStorage.getItem('ft4_smoker')==='1';
    S.mensCycleStart=localStorage.getItem('ft4_mcstart')||'';
    S.mensCycleDur=parseInt(localStorage.getItem('ft4_mcdur')||'28')||28;
    S.contraception=localStorage.getItem('ft4_contra')||'';
    S.morpho=localStorage.getItem('ft4_morpho')||'';
    S.morphotype=localStorage.getItem('ft4_morphot')||'';
    // 🛡️ Audit 27/07 : chaque GROSSE clé est lue dans son propre try (_lsJson) → une clé corrompue
    // ne court-circuite plus le chargement de tout le reste (l'app semblait « vidée » sans raison).
    S.sessions=_trierSeances(_lsJson('ft4_sessions',[]));   // LOT 3 : un historique écrit dans le désordre (F03b) est remis dans l'ordre des dates
    S.prs=_lsJson('ft4_prs',{});
    S.wkt=_lsJson('ft4_wkt',null); _ftNoterDisque(); _ftBaseWkt=JSON.stringify(S.wkt);   // §204 : ce que cette fenêtre a lu
    S.nextPlanned=_lsJson('ft4_nextplanned',null); // séance annoncée à Milo (ft-v601) : {date:'YYYY-MM-DD',label}
    S.missedLog=_lsJson('ft4_missed',[]); // séances prévues qui n'ont pas eu lieu (ft-v1050) : [{date,label,raison,repondu}]
    S.url=DEFAULT_URL;
    S.email=localStorage.getItem('ft4_email')||'';
    S.connected=localStorage.getItem('ft4_ok')==='1';
    S.cycle=_lsJson('ft4_cycle',null);
    S.nutritionPhase=localStorage.getItem('ft4_nphase')||'charge';
    S.creatDose=parseFloat(localStorage.getItem('ft4_creatdose'))||null;
    S.customExercises=_lsJson('ft4_cuex',[]);
    S.exPhotos=_lsJson('ft4_exphotos',{});
    S.neck=parseFloat(localStorage.getItem('ft4_neck')||'0')||0;
    S.waist=parseFloat(localStorage.getItem('ft4_waist')||'0')||0;
    S.hip=parseFloat(localStorage.getItem('ft4_hip')||'0')||0;
    S.targetWeight=parseFloat(localStorage.getItem('ft4_target')||'0')||0;
    S.manualKcal=_kcalManuelleValide(localStorage.getItem('ft4_manualkcal'))||0; // 0 = calories auto — B2 : `Infinity`, `1e9`, `-500` n'entrent plus
    S.goal=localStorage.getItem('ft4_goal')||'muscle';
    S.goal2=localStorage.getItem('ft4_goal2')||'';
    try{S.priorities=JSON.parse(localStorage.getItem('ft4_priorities')||'[]');}catch(e){S.priorities=[];}
    if(!Array.isArray(S.priorities))S.priorities=[];
    S.discipline=localStorage.getItem('ft4_discipline')||'muscu';
    /* 🎚️ ft-v1046 — l'échelle d'effort AFFICHÉE ('rir' par défaut · 'rpe').
       ⛔ Ce n'est PAS une donnée d'entraînement : la mesure reste `set.rir`, seul propriétaire
       (R2). Ceci ne dit que la LANGUE dans laquelle on la montre. */
    S.echelleReserve=(localStorage.getItem('ft4_echelle')==='rpe')?'rpe':'rir';
    S.level=localStorage.getItem('ft4_level')||''; // '' | 'debutant' | 'intermediaire' | 'confirme' (niveau déclaré, évolue avec les séances)
    S.coachTone=localStorage.getItem('ft4_coachtone')||''; // '' (défaut, comportement actuel) | 'cool' | 'classique' | 'dynamique' | 'scientifique' — ton de Milo (Dossier Athlète, brique 0)
    // Registre Athlète (Dossier Athlète, brique 1) : mémoire durable consultée par Milo.
    // facts = faits mesurés (brique 2, à venir) ; observations = observations validées (brique 5, à venir). Vide pour l'instant.
    S.registre=_lsJson('ft4_registre',null)||{facts:{},observations:[],updatedAt:''};
    // ADN sportif (Dossier Athlète, brique 4A) : portrait DURABLE déclaré par l'utilisateur, injecté dans le briefing de Milo.
    // Différent du profil (déclaré général), des faits (mesurés) et de l'état du jour (ponctuel). Tout optionnel, vide = comportement identique.
    S.adn=_lsJson('ft4_adn',null)||{motivation:'',lifestyle:'',preferences:'',experience:'',fragile:''};
    // État du jour (Dossier Athlète, brique 3B) : énergie + douleurs du JOUR (ponctuel, repart à zéro chaque jour). Optionnel.
    S.dayState=_lsJson('ft4_daystate',null);
    // Historique du check-in du jour (brique 7 « Ton histoire sportive ») : on GARDE chaque jour renseigné (énergie/moral/douleur) au lieu de l'effacer chaque nuit. [{date,energy,mood,pains,note}]
    S.dayStateLog=_lsJson('ft4_dayslog',[]);
    /* ⌚⚠️ CLÉ PROPRE — `ft4_healthbox`, PAS `ft4_health` (corrigé le 17/08/2026).
       ft-v880 a fait lire ET écrire la boîte de la montre dans `ft4_health`… la clé du PROFIL
       SANTÉ (blessures, conditions, notes), qui existe depuis des mois. Deux données, un seul
       propriétaire de clé : c'est **R2**, et ça ne lève aucune erreur.
       CE QUE ÇA FAISAIT, mesuré : dans `persist()`, la boîte est écrite ligne ~414 puis le profil
       santé RÉÉCRIT la même clé ligne ~444 — le dernier gagne. Donc **la boîte de la montre ne
       survivait à AUCUNE sauvegarde** : la fonctionnalité livrée hier ne pouvait pas marcher.
       Et au chargement, `S.healthInbox` recevait l'OBJET du profil santé au lieu d'un tableau.
       🛟 MIGRATION SANS PERTE : si l'ancienne clé contient un TABLEAU, c'est une boîte laissée par
       une version où elle avait gagné la course — on la récupère. Si c'est un objet, c'est le
       profil santé et on n'y touche pas. Le profil santé, lui, garde `ft4_health` : c'est le
       propriétaire historique, et déplacer une donnée de SANTÉ pour faire de la place à une boîte
       de réception serait l'inverse de la bonne priorité. */
    S.healthInbox=_lsJson('ft4_healthbox',null);
    if(!Array.isArray(S.healthInbox)){
      const _anc=_lsJson('ft4_health',null);
      S.healthInbox=Array.isArray(_anc)?_anc:[];
    }
    S.healthDaily=_lsJson('ft4_healthd',[]);
    S.levelAuto=localStorage.getItem('ft4_levelAuto')==='1'; // true si le niveau a été promu automatiquement (évite de re-fêter)
    S.beginnerJourney=_lsJson('ft4_bjourney',null); // parcours débutant : {style,freq,startDate,phase}
    S.sleepLog=_lsJson('ft4_sleep',[]);
    S.weightLog=_lsJson('ft4_wlog',[]);
    S.mensLog=_lsJson('ft4_mens',[]);
    /* 📊 ft-v1141 — les deux magasins du banc d'essai. Ils vivaient UNIQUEMENT en
       localStorage : un changement de téléphone effaçait tout l'historique des passes.
       Même défaut que `mensLog` corrigé le matin même (ft-v1140), même correctif. */
    S.evalPasses=_lsJson('ft4_evalPasses',[]);
    S.evalHist=_lsJson('ft4_evalHist',{})||{};
    S.goalLog=_lsJson('ft4_goallog',[]);
    S.strengthGoals=_lsJson('ft4_strgoals',{}); // objectif de 1RM par exercice {nom:kg}
    S.name=localStorage.getItem('ft4_name')||'';
    S.programmes=_lsJson('ft4_progs',[]); _ftNoterDisque(); _ftBaseProgs=JSON.stringify(S.programmes||[]);
    S.progExos=_lsJson('ft4_progexos',null)||[...BIG4];
    S.seenFeatures=JSON.parse(localStorage.getItem('ft4_seen_ft')||'[]');
    S.menuAck=JSON.parse(localStorage.getItem('ft4_menu_ack')||'[]'); // features setup « vues au niveau onglet Menu » (le point onglet s'éteint à l'ouverture du Menu ; les points de ligne restent)
    S.reportedCustomEx=JSON.parse(localStorage.getItem('ft4_rep_cex')||'[]');
    // ID anonyme persistant — jamais lié à l'email
    S.anonId=localStorage.getItem('ft4_auid')||(()=>{const id='u_'+Math.random().toString(36).slice(2,11);localStorage.setItem('ft4_auid',id);return id;})();
    S.coachFree=parseInt(localStorage.getItem('ft4_coachFree')||'0')||0;
    S.histImports=parseInt(localStorage.getItem('ft4_histImp')||'0')||0;
    S.bodyScanImports=parseInt(localStorage.getItem('ft4_bsimports')||'0')||0;
    S.progImports=parseInt(localStorage.getItem('ft4_progimports')||'0')||0; // imports IA de programme (limite gratuite, décision 31/07)
    S.coachMemory=localStorage.getItem('ft4_coach_mem')||'';
    try{ S.coachMemoryMeta=JSON.parse(localStorage.getItem(COACH_MEM_META_CLE)||'null'); }
    catch(e){ S.coachMemoryMeta=null; }
    _coachMemProvenance();      // règle idempotente — voir son propriétaire, plus bas
    /* 🛡️ Compteur du Gardien — DES NOMBRES, jamais une phrase (ft-v944/945). Écrit par
       `_gardienCompter` (coach.js), reflété ici pour partir avec la sauvegarde : c'est ce
       qui permet une mesure CONTINUE chez les vrais utilisateurs, et pas seulement chez le
       fondateur — dont le Milo est débridé, donc pas représentatif (cousin de R9). */
    try{ S.gardienStats=JSON.parse(localStorage.getItem('ft4_gardienStats')||'null'); }catch(e){ S.gardienStats=null; }
    try{S.coachConversations=JSON.parse(localStorage.getItem('ft4_coach_convs')||'[]')||[];}catch(e){S.coachConversations=[];}
    S.premium=localStorage.getItem('ft4_premium')==='1';
    // Fondateurs/testeurs premium à vie : premium accordé côté client (indépendant du serveur, cf. PREMIUM_CLIENT_EMAILS)
    if(typeof _isClientPremium==='function'&&_isClientPremium())S.premium=true;
    S.premiumExpiry=localStorage.getItem('ft4_premiumExp')||'';
    S.exRestPref=JSON.parse(localStorage.getItem('ft4_exRp')||'{}');
    S.exSwaps=JSON.parse(localStorage.getItem('ft4_exswaps')||'{}');
    // Drapeau « historique local incomplet » (posé quand le stockage du téléphone a saturé).
    // Il protège la sauvegarde cloud tant qu'on n'a pas restauré : voir persist() et _cloudSync().
    S.histTronque=localStorage.getItem('ft4_hist_tronque')==='1';
    // ── Renommages d'exercices (01/08/2026, Michel : « des noms chelou, c'est galère à retrouver ») ──
    // TOUT l'historique est rangé par NOM d'exercice : à chaque renommage du catalogue, les données
    // locales migrent ici (séances, records, programmes, brouillon, photos, repos préférés).
    // Le cloud suit à la prochaine sauvegarde.
    // ⚠️ Depuis le 02/08, la liste des anciens noms se tient dans `EX_IDS` (constants.js) et
    // NULLE PART AILLEURS : renommer un exercice = modifier son nom dans EX_IDS et pousser
    // l'ancien derrière. Cette boucle n'a plus rien à maintenir.
    (function(){
      // ⚠️ La table des renommages VIT DÉSORMAIS DANS `EX_IDS` (constants.js), rangée par
      // IDENTIFIANT : ['nom actuel', ...anciens noms]. Elle était ici en double, rangée par nom
      // — donc elle cassait au renommage suivant, et il fallait penser à la tenir à jour à deux
      // endroits (R2 : une information, un seul propriétaire). `exNomActuel` la lit pour nous ;
      // un exercice inconnu (perso) est rendu inchangé, jamais deviné.
      const ren=(typeof exNomActuel==='function')?exNomActuel:(function(n){return n;});
      const renKeys=o=>{if(!o)return o;const out={};Object.keys(o).forEach(k=>{out[ren(k)]=o[k];});return out;};
      try{
        (S.sessions||[]).forEach(sess=>(sess.exs||[]).forEach(e=>{if(e&&e.name)e.name=ren(e.name);}));
        S.prs=renKeys(S.prs);
        (S.programmes||[]).forEach(p=>{if(!p)return;
          (p.exs||[]).forEach(e=>{if(e&&e.name)e.name=ren(e.name);});
          (p.days||[]).forEach(d=>((d&&d.exs)||[]).forEach(e=>{if(e&&e.name)e.name=ren(e.name);}));});
        if(S.wkt&&S.wkt.exs)S.wkt.exs.forEach(e=>{if(e&&e.name)e.name=ren(e.name);});
        S.exPhotos=renKeys(S.exPhotos);
        S.exRestPref=renKeys(S.exRestPref);
        S.exSwaps=renKeys(S.exSwaps);
        /* 🧹 UN EXERCICE PERSO QUI PORTE UN NOM DU CATALOGUE EST UN DOUBLON (17/08/2026)
           Michel : *« le inversé n'a pas de photo, il est en double avec machine oiseau »* — puis
           *« comment je fais pour supprimer l'exercice, je ne peux pas »*. Il avait raison sur les
           deux points, et le second est le plus grave.
           ⭐ CE QU'IL A TROUVÉ : il avait créé « Butterfly » et « Pec deck inverse », qui sont les
           noms courants du **Pec Deck** et de la **Machine Oiseau** — déjà au catalogue, avec leurs
           photos et les bons muscles. Ses deux fiches perso, elles, portaient les muscles
           **PERMUTÉS** (l'ouverture arrière classée en deltoïde AVANT, le pec deck en ARRIÈRE).
           ⛔ ET AUCUN CHEMIN NE PERMETTAIT DE LES SUPPRIMER. `openEditCustomEx()` existe, complète
           et fonctionnelle — elle n'est appelée de NULLE PART. La seule porte vers la fusion est
           « Analyser les doublons », qui compare les noms à une lettre près : « Pec deck inverse »
           et « Machine Oiseau » n'ont pas un mot en commun, elle ne les trouvera jamais. Un outil
           qui existe, qui marche, et qu'on ne peut pas atteindre.
           👉 LA RÈGLE, ET ELLE EST GÉNÉRALE : dès qu'un exercice perso porte un nom que le
           catalogue connaît (ou un ancien nom d'un exercice du catalogue), c'est un doublon. La
           fiche du catalogue gagne — elle a les bons muscles, sa photo et son identifiant.
           ⚠️ RIEN N'EST PERDU : les séances, records, programmes et préférences viennent d'être
           renommés juste au-dessus, donc ils pointent déjà sur la bonne fiche. Et la PHOTO du perso
           est transférée si la cible n'en a pas — on n'écrase jamais celle de la cible.
           ⚠️ UN VRAI EXERCICE PERSO N'EST JAMAIS TOUCHÉ : `exId()` rend `null` sur un nom inconnu,
           donc « ISO latérale incline press » reste exactement où il est. */
        if(Array.isArray(S.customExercises) && typeof exId==='function'){
          S.customExercises=S.customExercises.filter(function(c){
            if(!c||!c.n) return true;
            const nom=ren(c.n);
            /* ⛔⛔ CET `exId` RESTE STRICT, ET C'EST VOLONTAIRE (24/08/2026, ft-v997).
               Ailleurs on résout les noms ABRÉGÉS (`exNomCatalogue`) pour retrouver la fiche
               du catalogue — ici il ne faut SURTOUT PAS. Cette ligne décide de SUPPRIMER un
               exercice perso en le fusionnant avec le catalogue : la résolution rendrait
               l'opération DESTRUCTRICE. Quelqu'un qui a créé son propre « Hip Thrust Barre »
               (avec sa photo, ses muscles à lui) le verrait disparaître au profit de la fiche
               du catalogue. Une lecture qui se trompe coûte une figurine ; une SUPPRESSION
               qui se trompe coûte le travail de la personne (R29). */
            if(!exId(nom)) return true;                 // inconnu du catalogue → vrai exo perso
            if(c.img){                                  // la photo suit, sans écraser la cible
              S.exPhotos=S.exPhotos||{};
              if(!S.exPhotos[nom]) S.exPhotos[nom]=c.img;
            }
            return false;                               // le catalogue gagne
          });
        }
      }catch(e){console.warn('[FT renames]',e);}
    })();
    S.badges=JSON.parse(localStorage.getItem('ft4_badges')||'{}');
    S.testerIdeas=JSON.parse(localStorage.getItem('ft4_tester_ideas')||'[]'); // boîte à idées (super testeur)
    S.miloRates=_lsJson('ft4_milo_rates',[]); // « Milo a répondu à côté » (ft-v1059) : [{ts,motif}]
    S.bodySeries=JSON.parse(localStorage.getItem('ft4_body_series')||'[]'); // séries photos (super testeur) — local uniquement (photos lourdes)
    S.bday=localStorage.getItem('ft4_bday')||'';
    S.lastWeekSummary=localStorage.getItem('ft4_lws')||'';
    S.lastMonthSummary=localStorage.getItem('ft4_lms')||'';   // dernier mois ANNONCÉ (ft-v872)
    S.mealPlan=JSON.parse(localStorage.getItem('ft4_mealplan')||'null');
    S.foodLog=JSON.parse(localStorage.getItem('ft4_foodlog')||'[]');
    /* 🔑 Toute ligne relue du disque reçoit l'identité qui lui manque (voir `_foodLogIdentifier`).
       ⛔ Pas de `persist()` ici : `load()` tourne avant que le reste de l'état soit monté, et
       réécrire tout le stockage depuis le chargement serait un effet de bord bien plus gros que
       le problème. Les identités neuves partent au premier enregistrement naturel — et si la
       personne ne touche à rien, le prochain chargement en repose d'autres : c'est sans
       conséquence, rien ne dépend d'un `id` stable d'une session à l'autre. */
    _foodLogIdentifier(S.foodLog);
    /* 🗑️ NUT-SYNC-01 — le registre des suppressions volontaires fait foi sur le journal : une ligne supprimée ne revient pas, même si le journal n'a pas pu être réécrit après. */
    try{ S.foodSupprimes=_foodSupprimesNormaliser(JSON.parse(localStorage.getItem('ft4_food_supprimes')||'[]')); }catch(e){ S.foodSupprimes=[]; }
    _foodAppliquerSuppressions();
    S.savedFoods=JSON.parse(localStorage.getItem('ft4_savedfoods')||'[]');
    S.hiddenFoods=_nutMasquesNormaliser(JSON.parse(localStorage.getItem('ft4_hiddenfoods')||'[]'));   // NV2-FIAB : des dates de départ
    S.foodAiUses=parseInt(localStorage.getItem('ft4_foodai')||'0')||0;
    /* 🫙 LES TROIS POTS SÉPARÉS + LEUR MIGRATION (19/09/2026, phase 3.1).
       ⚠️ `null` VOLONTAIRE quand la clé n'existe pas : c'est le signal « ce pot n'a jamais
       été écrit », et c'est lui que la migration lit. Mettre 0 ici effacerait l'information
       et donnerait 25 essais neufs à quelqu'un qui en avait déjà consommé 20. */
    S.foodLabelAiUses        = _lsNombreOuNull('ft4_foodai_label');
    S.foodMealEstimateAiUses = _lsNombreOuNull('ft4_foodai_meal');
    S.foodBarcodeAiUses      = _lsNombreOuNull('ft4_foodai_bc');
    _foodAiMigrer();
    /* ⚠️ UN TABLEAU N'EST PAS UN PROFIL SANTÉ (17/08/2026, ceinture et bretelles).
       Tant que `ft4_health` a été partagée avec la boîte de la montre (ft-v880 → ft-v895), la clé
       a pu se retrouver avec un TABLEAU dedans. Sans ce garde-fou, `S.healthProfile` deviendrait ce
       tableau, `hp.injuries` serait `undefined`, et `_gardienRules()` rendrait une chaîne vide :
       **le bloc de sécurité disparaîtrait en silence**. Ce n'est pas un cas théorique gratuit —
       c'est le seul endroit où une clé mal partagée pouvait coûter autre chose que des données. */
    S.healthProfile=(function(){ const v=JSON.parse(localStorage.getItem('ft4_health')||'null');
      return (v&&typeof v==='object'&&!Array.isArray(v))?v:null; })();
    S.bodyStudy=JSON.parse(localStorage.getItem('ft4_bodystudy')||'null');
    // Historique des études corporelles (le plus récent en tête). Migration : si pas encore
    // d'historique mais un dernier bilan existe, on l'initialise avec ce bilan.
    S.bodyStudies=JSON.parse(localStorage.getItem('ft4_bodystudies')||'null')||(S.bodyStudy?[S.bodyStudy]:[]);
    S.bodyScans=JSON.parse(localStorage.getItem('ft4_bodyscans')||'[]');
    // Migration 30/07/2026 (retour Eline, décision Michel : « si on peut le faire par calcul,
    // le faire de suite et sur les anciennes pesées ») : masse maigre = poids − masse grasse.
    // Complète les bilans DÉJÀ importés où le lecteur l'avait ratée — même formule que le
    // backend (repli déterministe @auto 30/07). On ne touche jamais une valeur déjà lue.
    (S.bodyScans||[]).forEach(sc=>{
      if(!sc)return;
      const W=Number(sc.weight);
      // Étendu 31/07/2026 (même famille que le bug d'Eline, audit) : la masse grasse en kg
      // et le % de masse grasse se déduisent l'un de l'autre quand le poids est lu — beaucoup
      // de balances n'affichent que l'un des deux. L'ordre compte : on complète fatMass/bf
      // AVANT la masse maigre, pour que la chaîne aboutisse (bf → fatMass → leanMass).
      if((sc.fatMass==null||!isFinite(Number(sc.fatMass)))
         &&isFinite(W)&&W>0
         &&isFinite(Number(sc.bf))&&Number(sc.bf)>0&&Number(sc.bf)<100){
        sc.fatMass=Math.round(W*Number(sc.bf)/100*10)/10;
      }
      if((sc.bf==null||!isFinite(Number(sc.bf)))
         &&isFinite(W)&&W>0
         &&isFinite(Number(sc.fatMass))&&Number(sc.fatMass)>0
         &&Number(sc.fatMass)<W){
        sc.bf=Math.round(Number(sc.fatMass)/W*1000)/10;
      }
      if((sc.leanMass==null||!isFinite(Number(sc.leanMass)))
         &&isFinite(W)&&W>0
         &&isFinite(Number(sc.fatMass))&&Number(sc.fatMass)>0
         &&Number(sc.fatMass)<W){
        sc.leanMass=Math.round((W-Number(sc.fatMass))*10)/10;
      }
    });
    S.bloodTests=JSON.parse(localStorage.getItem('ft4_bloodtests')||'[]');
    S.coachQuiz=JSON.parse(localStorage.getItem('ft4_coachquiz')||'null');
    S.coachQuizPro=JSON.parse(localStorage.getItem('ft4_coachquizpro')||'null');
    S.scaleType=localStorage.getItem('ft4_scaletype')||''; // '' | 'feet' | 'handsfeet'
    S.emailVerified=localStorage.getItem('ft4_email_verified')==='1';
    S.diet=localStorage.getItem('ft4_diet')||''; // '' | omnivore | vegetarien | vegan | pescetarien
    S.dietRestrictions=JSON.parse(localStorage.getItem('ft4_diet_restr')||'[]'); // halal, casher, sansporc, ...
    S.dietNotes=localStorage.getItem('ft4_diet_notes')||'';
    S.a11y=localStorage.getItem('ft4_a11y')==='1';
    S.colorblind=localStorage.getItem('ft4_cb')||'';
    S.leftHand=localStorage.getItem('ft4_lh')==='1';
    // Migration one-time : exercices EN → FR
    if(!localStorage.getItem('ft4_exmig2')){
      const _REN={'Rack Pull':'Tirage en Rack (Rack Pull)','Good Morning':'Inclinaison Lombaire (Good Morning)',
        'Rowing Chest Supported':'Rowing Poitrine Appuyée (Chest Supported)','Shrugs':'Haussements d\'Épaules (Shrugs)',
        'Arnold Press':'Développé Arnold (Arnold Press)','Face Pull':'Tirage Visage (Face Pull)',
        'Upright Row':'Tirage Menton Kettlebell','Kickback Triceps':'Extension Triceps Arrière (Kickback)',
        'Hack Squat':'Squat Hack (Hack Squat)','Step-up':'Montée sur Box (Step-up)',
        'Leg Extension':'Extension Quadriceps (Leg Extension)','Leg Abduction':'Abduction Cuisses (Leg Abduction)',
        'Leg Adduction':'Adduction Cuisses (Leg Adduction)','Hip Thrust':'Poussée de Hanche (Hip Thrust)',
        'Glute Bridge':'Pont Fessier (Glute Bridge)','Kickback Fessiers':'Extension Fessiers Arrière (Kickback)',
        'Leg Curl':'Curl Ischio-jambiers (Leg Curl)','Side Plank':'Planche Latérale (Side Plank)',
        'Ab Wheel':'Roue Abdominale (Ab Wheel)','Russian Twist':'Rotation Russe (Russian Twist)',
        'Dragon Flag':'Drapeau (Dragon Flag)','Mountain Climber':'Grimpeur (Mountain Climber)',
        'Leg Press Mollets':'Presse Mollets (Leg Press)','Donkey Calf Raise':'Élévations Mollets Penché (Donkey Calf Raise)'
      };
      Object.keys(_REN).forEach(old=>{if(S.prs[old]){S.prs[_REN[old]]=S.prs[old];delete S.prs[old];}});
      (S.sessions||[]).forEach(sess=>{(sess.exs||sess.exercises||[]).forEach(ex=>{if(_REN[ex.name])ex.name=_REN[ex.name];});});
      localStorage.setItem('ft4_exmig2','1');
      localStorage.setItem('ft4_prs',JSON.stringify(S.prs));
      localStorage.setItem('ft4_sessions',JSON.stringify(S.sessions));
    }
    // Migration one-time : « Press » (exo perso) → « Press Jambes 45° » (biblio) — sans perte de données
    if(!localStorage.getItem('ft4_pressmig1')){
      const _OLD='Press',_NEW='Press Jambes 45°';
      // PR : garder le plus élevé si les deux existent (jamais écraser à la baisse)
      if(S.prs&&S.prs[_OLD]){
        const cur=S.prs[_NEW];
        if(!cur||(S.prs[_OLD].rm1||0)>(cur.rm1||0))S.prs[_NEW]=S.prs[_OLD];
        delete S.prs[_OLD];
      }
      // Historique des séances
      (S.sessions||[]).forEach(sess=>(sess.exs||sess.exercises||[]).forEach(ex=>{if(ex.name===_OLD)ex.name=_NEW;}));
      // Programmes sauvegardés (structure à jours OU exs à plat)
      (S.programmes||[]).forEach(p=>{
        (p.exs||[]).forEach(ex=>{if(ex.name===_OLD)ex.name=_NEW;});
        (p.days||[]).forEach(d=>(d.exs||[]).forEach(ex=>{if(ex.name===_OLD)ex.name=_NEW;}));
      });
      // Retirer l'entrée perso « Press » (le nouvel exo est dans EXLIB)
      if(S.customExercises)S.customExercises=S.customExercises.filter(e=>e.n!==_OLD);
      localStorage.setItem('ft4_pressmig1','1');
      localStorage.setItem('ft4_prs',JSON.stringify(S.prs||{}));
      localStorage.setItem('ft4_sessions',JSON.stringify(S.sessions||[]));
      _ftEcrire('ft4_progs',JSON.stringify(S.programmes||[]));
      localStorage.setItem('ft4_cuex',JSON.stringify(S.customExercises||[]));
    }
    // Migration : « zones fragiles » déplacées de l'ADN sportif → Profil Santé (séparation ADN/Santé, cf. Gardien 6A).
    // Idempotente + robuste au cloud : tant qu'un ADN a un `fragile` rempli, on le bascule dans les notes Santé et on le vide.
    if(typeof _migrateFragileToHealth==='function')_migrateFragileToHealth();
    // Migration set-tags : W→É, E→X, D→N (one-time)
    if(!localStorage.getItem('ft4_stmig1')){
      const _migSet=s=>{if(s.type==='W')s.type='É';else if(s.type==='E')s.type='X';else if(s.type==='D')s.type='N';};
      (S.sessions||[]).forEach(sess=>(sess.exs||sess.exercises||[]).forEach(ex=>(ex.sets||[]).forEach(_migSet)));
      if(S.wkt&&S.wkt.exs)S.wkt.exs.forEach(ex=>(ex.sets||[]).forEach(_migSet));
      localStorage.setItem('ft4_stmig1','1');
      localStorage.setItem('ft4_sessions',JSON.stringify(S.sessions));
      if(S.wkt)_ftEcrire('ft4_wkt',JSON.stringify(S.wkt));
    }
    // Registre Athlète (brique 2) : recalcule les faits mesurés au démarrage.
    try{if(typeof computeRegistreFacts==='function')computeRegistreFacts();}catch(e){}
  }catch(e){}
}
// Bascule le champ « zones fragiles » de l'ADN sportif vers les notes du Profil Santé (séparation ADN/Santé).
// Idempotente : ne fait rien si l'ADN n'a pas de `fragile`. Appelée au load ET après une restauration cloud
// (robuste : même si le cloud renvoie un vieil ADN avec `fragile` rempli, on le déplace vers la Santé).
function _migrateFragileToHealth(){
  try{
    const frag=((S.adn&&S.adn.fragile)||'').trim();
    if(!frag){if(!localStorage.getItem('ft4_fragmig1'))localStorage.setItem('ft4_fragmig1','1');return;}
    const hp=S.healthProfile||{conditions:[],injuries:[],notes:''};
    hp.conditions=hp.conditions||[];hp.injuries=hp.injuries||[];
    const notes=(hp.notes||'').trim();
    if(notes.indexOf(frag)<0)hp.notes=(notes?notes+'\n':'')+'Zones fragiles : '+frag;
    S.healthProfile=hp;
    S.adn.fragile='';
    localStorage.setItem('ft4_health',JSON.stringify(S.healthProfile));
    localStorage.setItem('ft4_adn',JSON.stringify(S.adn));
    localStorage.setItem('ft4_fragmig1','1');
  }catch(e){console.warn('[FT fragmig]',e);}
}
/* ⛔⛔ ft-v1092 — POSER LE DRAPEAU « séance envoyée », ET SAVOIR SI L'ÉCRITURE A EU LIEU.
   Les DEUX endroits qui écrivent `synced=true` — la fin de séance (`log.js`) et la file de
   rattrapage (`tracking.js`) — faisaient `localStorage.setItem('ft4_sessions',…)` dans un
   `catch(e){}` **VIDE**. Si l'écriture échoue (stockage plein : ce projet l'a déjà vécu côté
   serveur, à 102 % de son réservoir), le drapeau ne vit plus qu'en MÉMOIRE :
     · l'app annonce « Séance synchronisée ! » — donc tout va bien, en apparence ;
     · au démarrage suivant, `S.sessions` est relu du disque avec `synced:false` ;
     · `_retrySheetQueue` renvoie la séance, et le classeur reçoit une DEUXIÈME ligne.
   👉 C'est un mécanisme de doublons distinct de celui de ft-v1077 (le délai de 8 s), et il est
   plus vicieux : celui-là se répète à CHAQUE lancement tant que le disque est plein.
   ⛔ Un seul propriétaire de cette écriture (R2), et elle DIT si elle a réussi — l'échec cesse
   d'être muet, ce qui est tout l'objet du correctif (le reste est une décision d'affichage). */
function _ecrireSessionsLocal(){
  if(window._demoMode)return true;
  /* ⛔ ARCH-DATA-02 (BUGS.md §142) — cette écriture a lieu parfois plusieurs secondes APRÈS la séance (marque « envoyée » une fois la synchro revenue, file de rattrapage) : un autre onglet a pu écrire
     entre-temps, et la liste en mémoire, périmée, l'aurait écrasé. On absorbe d'abord le disque (union par identité, la mémoire gagne à égalité) — même propriétaire que `autreEnregistrer` (R2). */
  if(typeof _auAbsorberAutreOnglet==='function')_auAbsorberAutreOnglet();
  _ftSuivreHistorique();
  try{ localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500))); _ftDisqueSess=localStorage.getItem('ft4_sessions'); return true; }
  catch(e){
    console.warn('[FT sessions] écriture locale refusée',e);
    try{ if(typeof _logErr==='function')_logErr({m:'ft4_sessions non écrit : '+String((e&&e.message)||e).slice(0,120)}); }catch(_){}
    return false;
  }
}
/* ⛔ ARCH-DATA-06 (fin de séance) — L'ÉCRITURE DES SÉANCES AVEC SON REPLI, ET LE REPLI NE TRONQUE JAMAIS SANS SA PROTECTION.
   Le bloc de `finishWorkout()` écrivait `ft4_sessions` ET `ft4_prs` dans un même `try`, puis — au moindre refus — réécrivait 50 séances SANS poser `ft4_hist_tronque`
   (le drapeau que `_persistRepli` pose, lui, AVANT : ARCH-04). Résultat : si le téléphone était tué entre ce repli et le `persist()` qui suit, l'app redémarrait
   avec 50 séances et sans drapeau, les renvoyait au serveur, et le cloud était écrasé. Et un refus de `ft4_prs` SEUL réduisait l'historique pour rien.
   👉 UN SEUL propriétaire de ce repli (R2), le même geste que `_persistRepli` : rend `'complet'` (tout est écrit) · `'reduit'` (50 séances écrites, le drapeau est
   posé ET la mémoire le sait) · `'echec'` (rien n'a été tronqué : le drapeau n'a pas pu être posé, ou même 50 séances ne tiennent pas). ⛔ Le drapeau s'écrit D'ABORD ;
   s'il est refusé, `ft4_sessions` n'est pas touché. S'il vient d'être posé par cet appel et que les 50 séances échouent aussi, on le RETIRE : rien n'a été tronqué, et un
   drapeau levé pour rien couperait l'envoi des séances au cloud. Ne lève jamais. Les records (`ft4_prs`) ne sont PAS ici : leur refus ne touche pas aux séances. */
function _ecrireSessionsAvecRepli(){
  if(window._demoMode)return 'complet';
  if(_ecrireSessionsLocal())return 'complet';
  let neuf=false;
  try{ const deja=localStorage.getItem('ft4_hist_tronque')==='1'; localStorage.setItem('ft4_hist_tronque','1'); neuf=!deja; }
  catch(eD){ try{console.warn('[FT séance] drapeau ft4_hist_tronque refusé : les séances ne sont PAS réduites',eD);}catch(_){} return 'echec'; }
  try{ localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,50))); S.histTronque=true; return 'reduit'; }
  catch(e2){ if(neuf){ try{localStorage.removeItem('ft4_hist_tronque');}catch(_){} } return 'echec'; }
}
/* ⛔⛔ NUT-REF-HIST-02 (3B) — LE JOURNAL ALIMENTAIRE A SON ÉCRIVAIN, ET IL DIT S'IL A ÉCRIT.
   MESURÉ (sondes du 30-31/10/2026, quota simulé) : `persist()` écrit ~98 clés dans UN SEUL `try`, sans valeur de retour, et
   `ft4_foodlog` y est la 77ᵉ. Trois conséquences, toutes silencieuses :
     · le journal échoue → le repli quota réécrit `ft4_sessions` à 50 séances et pose `ft4_hist_tronque`, alors que les
       séances avaient DÉJÀ été écrites en entier juste avant : une panne de la NUTRITION tronquait l'historique de SÉANCES
       sur le téléphone (et coupait leur envoi au cloud jusqu'à une restauration) ;
     · une clé antérieure échoue (photos d'exercices, par exemple) → le journal n'est JAMAIS essayé : la mémoire a le repas,
       le disque non, et personne n'en sait rien ;
     · tous les écrivains Nutrition annonçaient « ajouté ✅ » sans le savoir.
   👉 UN SEUL propriétaire de la clé (R2), qui rend un résultat EXPLICITE — le même geste que `_ecrireSessionsLocal` (ft-v1092) :
   `true` seulement si `setItem` a ABOUTI (une clé est atomique : elle porte l'ancienne valeur ou la nouvelle) ; `false` sinon,
   et alors le disque n'a PAS bougé. Elle ne lève jamais, n'écrit aucune autre clé, n'annonce rien (l'appelant parle) — et surtout
   elle NE DÉCLENCHE PAS le repli des séances : une panne du journal n'est pas une panne des séances.
   ⛔ Mode démo : on n'écrit rien PAR CONCEPTION, ce n'est pas une panne → `true`.
   `_journalSeq` compte les TENTATIVES et `_journalOk` garde la dernière issue : l'appelant compare avant/après, donc une issue
   ancienne ne peut jamais passer pour celle de CETTE sauvegarde (« non tentée » = « non confirmée »). */
let _journalSeq=0, _journalOk=null;
function _ecrireJournalLocal(){
  _journalSeq++;
  if(window._demoMode){ _journalOk=true; return true; }
  try{ localStorage.setItem('ft4_foodlog',JSON.stringify(S.foodLog||[])); _journalOk=true; return true; }
  catch(e){
    _journalOk=false;
    console.warn('[FT journal] écriture locale refusée',e);
    try{ if(typeof _logErr==='function')_logErr({m:'ft4_foodlog non écrit : '+String((e&&e.message)||e).slice(0,120)}); }catch(_){}
    return false;
  }
}
/* L'issue de la DERNIÈRE tentative d'écriture du journal : `{seq, ok}` (`ok` : true / false / null = jamais tenté). */
function _journalEtat(){ return {seq:_journalSeq, ok:_journalOk}; }
/* ⚙️⚙️ NUT-SYNC-02 phase A (02/11/2026) — LES CLÉS NUTRITION ANNEXES NE FONT PLUS JAMAIS RÉDUIRE LES SÉANCES.
   Le lot 3B a isolé le journal (`ft4_foodlog`) et le registre (`ft4_food_supprimes`). Il restait, DANS les deux `try` communs de `persist()`, les favoris (`ft4_savedfoods`), les masquages (`ft4_hiddenfoods`), le plan de repas (`ft4_mealplan`) et les
   quatre compteurs de l'IA nutritionnelle (`ft4_foodai*`) : le navigateur ne dit pas QUELLE clé a dépassé le quota, donc un échec de l'une d'elles déclenchait le repli (`_persistRepli`) — séances ramenées à 50. Même geste que le journal : chacune est
   écrite par CE helper, à sa place EXACTE (l'ordre des écritures est la priorité d'écriture — G2b l'épingle, octet pour octet), et son échec est avalé ici : il ne lève pas, n'atteint pas le `catch` commun, ne déclenche PAS le repli. `true` seulement si
   `setItem` a abouti. Les clés refusées sont gardées (`_nutClesRefusees`) : l'appelant et les bancs peuvent les lire.
   ⚠️ LIMITE ÉCRITE : les petites clés de réglage Nutrition (`ft4_diet*`, `ft4_foodmode`, `ft4_fasting`, `ft4_keto`, `ft4_nphase`) restent dans les blocs communs — quelques octets chacune, elles ne sont jamais la clé qui fait dépasser un quota. */
let _nutRefusees=[];
function _ecrireCleNutrition(cle,valeur){
  try{ localStorage.setItem(cle,valeur); return true; }
  catch(e){
    _nutRefusees.push(cle); if(_nutRefusees.length>40) _nutRefusees.shift();
    try{ console.warn('[FT nutrition] écriture locale refusée : '+cle,e); }catch(_){}
    try{ if(typeof _logErr==='function')_logErr({m:cle+' non écrit : '+String((e&&e.message)||e).slice(0,120)}); }catch(_){}
    return false;
  }
}
function _nutClesRefusees(){ return _nutRefusees.slice(); }
/* ⛔⛔ ft-v1094 — DEUX ONGLETS OUVERTS, ET LE DERNIER QUI ÉCRIT EFFACE L'AUTRE.
   `persist()` écrit **tout `S`** d'un coup, depuis la mémoire de l'onglet qui l'appelle. Or
   l'app est une PWA : elle est très souvent ouverte à DEUX endroits en même temps — l'icône
   de l'écran d'accueil **et** un onglet du navigateur, qui partagent le même stockage.
   MESURÉ, par les vraies fonctions, dans deux pages du même contexte :
     · l'onglet B termine une séance → 1 séance et ses records sur le disque ;
     · l'onglet A règle son temps de repos (le geste le plus banal qui soit) → `persist()` ;
     · résultat : **0 séance, 0 record**, et le rechargement ne les ramène pas.
   👉 ***Une séance terminée disparaît sans un mot*** — c'est la règle d'or #3 (« zéro perte de
   séance, priorité n°1 absolue ») mise en défaut par un geste ordinaire.
   ⚠️ Et rien ne protégeait : le dépôt n'a **aucun** écouteur `storage`, aucun `BroadcastChannel`.

   👉 LE CORRECTIF : quand un AUTRE onglet a écrit depuis notre dernière écriture, on ne
   remplace plus les collections — on prend l'**union** de ce qu'on a et de ce qui est sur le
   disque. Le navigateur nous le dit lui-même : l'événement `storage` ne se déclenche QUE dans
   les autres onglets, donc il est exactement le signal qu'il nous faut, sans sondage.
   ⛔ ET DANS LE CAS NORMAL — un seul onglet — `persist()` NE CHANGE PAS D'UN CARACTÈRE : le
   drapeau reste faux, aucune fusion n'a lieu. C'est la propriété qui rend ce correctif sûr,
   et un témoin l'épingle : on ne touche pas à la fonction la plus critique de l'app pour
   99,9 % des cas afin d'en réparer un.
   ⚠️ LIMITE ÉCRITE PLUTÔT QUE TUE : si on SUPPRIME volontairement une entrée pendant qu'un
   autre onglet écrit, la fusion peut la faire revenir. On échange une suppression rare et
   refaisable contre une séance perdue pour toujours — et le sens de l'échange est le bon
   (**R29** : le coût de l'erreur décide). */
let _ftAutreOnglet = false;
try{
  window.addEventListener('storage', e=>{
    if(e && typeof e.key==='string' && e.key.indexOf('ft4_')===0) _ftAutreOnglet = true;
    if(e && (e.key==='ft4_wkt'||e.key==='ft4_progs'||e.key==='ft4_sessions'||e.key==='ft4_prs')) setTimeout(_ftActualiser,0);   // §204 : l'écran d'une autre fenêtre suit
  });
}catch(e){}

/* 🪟 §204 — LA SÉANCE EN COURS ET LES PROGRAMMES NE S'ÉCRASENT PLUS ENTRE DEUX FENÊTRES (BUGS.md §204).
   `persist()` écrivait `ft4_wkt` et `ft4_progs` depuis la mémoire de SA fenêtre, même périmée. Désormais une fusion à TROIS
   sources : ce que la fenêtre avait au dernier échange (`base`), sa mémoire, et le disque. Ce qu'un seul côté a changé est
   gardé ; si les deux ont changé la MÊME chose, la mémoire de la fenêtre (le dernier geste) reste et la version du disque est
   mise de côté (`ft4_wkt_conflit` / `ft4_progs_conflit`) — rien n'est effacé sans trace.
   ⛔ La fusion modifie les objets EN PLACE : un geste en cours garde ses références (`const s=S.wkt.exs[i]…; persist()`).
   ⛔ Le repos (`repos`) d'une fenêtre dont le minuteur tourne reste le sien, et sa vue (`vue`) aussi : ce sont des réglages
   de fenêtre — reprendre ceux de l'autre faisait effacer son repos en cours (témoin C-REP-K2). */
let _ftBaseWkt=null, _ftDisqueWkt=null, _ftBaseProgs=null, _ftDisqueProgs=null, _ftEnAttente=false;
function _ftStable(v){
  const tri=x=>Array.isArray(x)?x.map(tri):(x&&typeof x==='object')?Object.keys(x).filter(k=>x[k]!==undefined).sort().reduce((o,k)=>{o[k]=tri(x[k]);return o;},{}):x;
  return JSON.stringify(tri(v===undefined?null:v));
}
const _ftCopie=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const _ftObjet=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/* En cas de désaccord, on garde le côté qui porte le plus de travail FAIT (à égalité, celui de la fenêtre) ; les deux
   versions sont rangées par l'appelant, rien n'est jeté. */
const _ftFaites=x=>Array.isArray(x)?x.reduce((n,y)=>n+_ftFaites(y),0):_ftObjet(x)?(x.done===true?1:0)+_ftFaites(x.sets)+_ftFaites(x.exs):0;
const _ftPreferee=(m,d)=>_ftFaites(d)>_ftFaites(m)?d:m;
/* ⛔ UNE SÉRIE SE PREND EN ENTIER : fusionner champ par champ fabriquait une série que personne n'a faite (les reps tapées
   d'un côté sur la charge validée de l'autre). Si les deux l'ont changée différemment : la faite d'abord, entière. */
function _ftBloc(b,m,d,etat){
  const sans=t=>_ftObjet(t)?_ftStable(Object.assign({},t,{at:undefined,rm1:undefined})):_ftStable(t);
  if(sans(m)===sans(d)) return m;
  if(_ftStable(m)===_ftStable(b)) return d;
  if(_ftStable(d)===_ftStable(b)) return m;
  etat.conflit=true; return _ftPreferee(m,d);
}
/* Fusion à trois sources. `etat.conflit` passe à vrai si les deux côtés ont changé la même chose différemment. */
function _ftFusion3(b,m,d,etat){
  if(_ftStable(m)===_ftStable(d)) return m;
  if(_ftStable(m)===_ftStable(b)) return d;
  if(_ftStable(d)===_ftStable(b)) return m;
  if(_ftObjet(b)&&_ftObjet(m)&&_ftObjet(d)){
    /* Un exercice REMPLACÉ d'un côté pendant que l'autre le modifiait : on ne verse pas ses séries dans le nouveau. */
    if(Array.isArray(b.sets)&&(m.name!==b.name||d.name!==b.name)&&m.name!==d.name){ etat.conflit=true; return _ftPreferee(m,d); }
    const r={};
    new Set([...Object.keys(b),...Object.keys(m),...Object.keys(d)]).forEach(k=>{
      const v=(k==='sets'&&Array.isArray(b[k])&&Array.isArray(m[k])&&Array.isArray(d[k]))?_ftFusionListe(b[k],m[k],d[k],etat,_ftBloc):_ftFusion3(b[k],m[k],d[k],etat);
      if(v!==undefined) r[k]=v; });
    return r;
  }
  if(Array.isArray(b)&&Array.isArray(m)&&Array.isArray(d)) return _ftFusionListe(b,m,d,etat,_ftFusion3);
  etat.conflit=true; return _ftPreferee(m,d);
}
function _ftFusionListe(b,m,d,etat,element){
  const lb=b.length, lm=m.length, ld=d.length;
  if(_ftStable(m)===_ftStable(d)) return m;
  if(_ftStable(m)===_ftStable(b)) return d;
  if(_ftStable(d)===_ftStable(b)) return m;
  if(lm===lb&&ld>=lb) return d.map((x,i)=>i<lb?element(b[i],m[i],x,etat):x);
  if(ld===lb&&lm>=lb) return m.map((x,i)=>i<lb?element(b[i],x,d[i],etat):x);
  if(lm>lb&&ld>lb){   // les deux ont AJOUTÉ (une série de chaque côté) : les deux ajouts sont gardés, sauf s'ils sont identiques
    const commun=b.map((x,i)=>element(x,m[i],d[i],etat)), ajoutsD=d.slice(lb), vus=new Set(ajoutsD.map(_ftStable));
    return commun.concat(ajoutsD, m.slice(lb).filter(x=>!vus.has(_ftStable(x))));
  }
  etat.conflit=true; return _ftPreferee(m,d);
}
function _ftAppliquer(cible,src){   // recopie `src` DANS `cible`, en gardant les objets existants
  if(Array.isArray(cible)&&Array.isArray(src)){
    src.forEach((x,i)=>{ const y=cible[i]; if((_ftObjet(x)&&_ftObjet(y))||(Array.isArray(x)&&Array.isArray(y))) _ftAppliquer(y,x); else cible[i]=x; });
    cible.length=src.length; return;
  }
  Object.keys(cible).forEach(k=>{ if(src[k]===undefined) delete cible[k]; });
  Object.keys(src).forEach(k=>{ const x=src[k], y=cible[k]; if((_ftObjet(x)&&_ftObjet(y))||(Array.isArray(x)&&Array.isArray(y))) _ftAppliquer(y,x); else cible[k]=x; });
}
/* 🪟 §206 — LA MÊME SÉANCE TERMINÉE DANS DEUX FENÊTRES. On compare TOUT ce que la personne peut modifier : date, ordre,
   noms, supersets, notes, séries (charge, reps, type, coche, réserve, note) et cardio ; pas les calculs (volume, calories,
   records, horodatages). */
function _seanceDejaSurDisque(runId){
  if(!runId) return null;
  try{ return (JSON.parse(localStorage.getItem('ft4_sessions')||'[]')||[]).find(x=>x&&x.runId===runId)||null; }catch(e){ return null; }
}
function _ftSeanceNormale(s){
  const c=_ftCopie({date:(s&&s.date)||today(),startHour:s&&s.startHour,progLabel:(s&&s.progLabel)||'',progId:s&&s.progId,progDayId:s&&s.progDayId,exs:(s&&s.exs)||[],cardio:s&&s.cardio,cardioAvant:s&&s.cardioAvant});
  ['cardio','cardioAvant'].forEach(k=>{ const b=c[k]; if(!b||!b.duration){ delete c[k]; return; } delete b.kcalEst; delete b.kcalPoids; });
  (c.exs||[]).forEach(e=>(e.sets||[]).forEach(t=>{ if(t.reps===null) t.reps=0; t.done=!!t.done; delete t.rm1; delete t.at; }));
  return c;
}
function _ftMemeSeance(a,b){ return _ftStable(_ftSeanceNormale(a))===_ftStable(_ftSeanceNormale(b)); }
/* `grand` contient-il tout ce que porte `petit` ? (même date, mêmes exercices dans le même ordre et avec les mêmes réglages,
   toutes les séries qui portent quelque chose, même cardio). */
function _ftCouvre(grand,petit){
  const G=_ftSeanceNormale(grand), P=_ftSeanceNormale(petit);
  if(G.date!==P.date) return false;
  if(['cardio','cardioAvant'].some(k=>P[k]&&_ftStable(P[k])!==_ftStable(G[k]))) return false;
  /* « Porte quelque chose » : faite, annotée ou notée. Une charge seulement prévue sur une série non cochée n'est pas réalisée (D-209). */
  const porte=t=>!!t.done||!!t.note||t.rir!=null||t.rpe!=null;
  const reglages=e=>_ftStable(Object.assign({},e,{sets:undefined}));
  let j=0;
  return (P.exs||[]).every(e=>{
    for(let k=j;k<(G.exs||[]).length;k++){
      const g=G.exs[k]; if(reglages(g)!==reglages(e)) continue;
      const reste=(g.sets||[]).map(_ftStable);
      if((e.sets||[]).filter(porte).every(t=>{ const i=reste.indexOf(_ftStable(t)); if(i<0) return false; reste.splice(i,1); return true; })){ j=k+1; return true; }
    }
    return false;
  });
}
/* Une séance « vide » (celle que l'écran Séance crée tout seul) vaut « pas de séance » : sinon elle écraserait celle d'à côté. */
const _ftSeanceVide=w=>!w||!(w.startTs||(w.exs&&w.exs.length)||(w.cardio&&w.cardio.duration)||(w.cardioAvant&&w.cardioAvant.duration));
/* 📂 Les versions mises de côté se voient et s'échangent dans Progrès → Séances (setup.js, `ouvrirDecote`). Elles
   appartiennent au compte du téléphone. ⛔ Rien ne s'efface sans un geste (décision de Michel, 26/12) : ni plafond, ni
   changement de compte — les listes d'un autre compte sont RANGÉES à son nom, invisibles, et reviennent avec lui. */
const _FT_DECOTE=['ft4_sessions_conflits','ft4_wkt_conflit','ft4_progs_conflit'];
/* Déplace une liste sans place supplémentaire ; si l'écriture échoue, elle reste où elle était. */
function _ftDecoteDeplacer(de,vers){
  const s=localStorage.getItem(de); if(s===null) return;
  const v=localStorage.getItem(vers);
  const neuf=v===null?s:JSON.stringify(JSON.parse(v).concat(JSON.parse(s)));
  localStorage.removeItem(de);
  try{ localStorage.setItem(vers,neuf); }catch(e){ localStorage.setItem(de,s); throw e; }
}
function _ftDecoteProprietaire(){
  try{
    const e=String((typeof _compteTelephone==='function'?_compteTelephone():S.email)||'').trim().toLowerCase(); if(!e) return;
    const o=localStorage.getItem('ft4_decote_compte');
    if(o!==e) _FT_DECOTE.forEach(k=>{ if(o) _ftDecoteDeplacer(k,k+'|'+o); _ftDecoteDeplacer(k+'|'+e,k); });
    if(o!==e&&_FT_DECOTE.some(k=>localStorage.getItem(k))) localStorage.setItem('ft4_decote_compte',e);
    else if(o&&o!==e) localStorage.removeItem('ft4_decote_compte');
  }catch(e){}
}
/* Range des versions perdantes [{quand, version}]. ⛔ On n'annonce que ce qui est réellement écrit (AUD-06), et une liste
   illisible n'est jamais écrasée (AUD-08). */
function _ftMettreDeCote(cle,versions){
  if(!versions||!versions.length) return true;
  _ftDecoteProprietaire();
  try{ const brut=localStorage.getItem(cle), l=brut?JSON.parse(brut):[]; if(!Array.isArray(l)) throw new Error('liste illisible');
    versions.forEach(v=>{ if(!l.some(x=>x&&_ftStable(x.version)===_ftStable(v))) l.push({quand:Date.now(),version:v}); });
    localStorage.setItem(cle,JSON.stringify(l));   // sans plafond : rien ne tombe sans un geste
  }catch(e){ try{ toast('Impossible de garder l\'autre version (stockage plein ?)','error'); }catch(_){} return false; }
  _ftDecoteProprietaire();
  try{ if(typeof toast==='function') toast('Deux versions différentes : une compte, l\'autre est à retrouver dans Progrès → Séances','info'); }catch(e){}
  return true;
}
function _ftNoterDisque(){ try{ _ftDisqueWkt=localStorage.getItem('ft4_wkt'); _ftDisqueProgs=localStorage.getItem('ft4_progs'); _ftNoterHistorique(); }catch(e){} }
/* 🗂️ Recette iPhone du 27/12 ② — séances et records changés à côté (échange, correction) sont repris ICI avant d'écrire : un
   onglet resté ouvert ne réécrit plus ses vieilles valeurs. Seulement ce que cette fenêtre n'a pas changé ; rien n'est
   ajouté ni retiré (la fusion s'en charge). `_ftDisqueSess/Prs` = le disque tel que cette fenêtre l'a vu la dernière fois. */
let _ftDisqueSess=null, _ftDisquePrs=null, _ftHistChange=false;
function _ftNoterHistorique(){ try{ _ftDisqueSess=localStorage.getItem('ft4_sessions'); _ftDisquePrs=localStorage.getItem('ft4_prs'); }catch(e){} }
function _ftSuivreHistorique(){
  if(window._demoMode) return;
  try{
    const dS=localStorage.getItem('ft4_sessions'), dP=localStorage.getItem('ft4_prs');
    if(dS!==null&&_ftDisqueSess!==null&&dS!==_ftDisqueSess){
      const cle=s=>String(s&&(s.ts||s.id)), par=l=>new Map((JSON.parse(l)||[]).map(s=>[cle(s),s]));
      const B=par(_ftDisqueSess), D=par(dS);
      (S.sessions||[]).forEach((m,i)=>{ const b=B.get(cle(m)), d=D.get(cle(m)); if(!b||!d) return;
        const sm=_empreinteSeance(m); if(sm===_empreinteSeance(b)&&sm!==_empreinteSeance(d)){ S.sessions[i]=d; _ftHistChange=true; } });   // « envoyée » ne compte pas
      _ftDisqueSess=dS;
    }
    if(dP!==null&&_ftDisquePrs!==null&&dP!==_ftDisquePrs){
      const b=JSON.parse(_ftDisquePrs)||{}, d=JSON.parse(dP)||{}, m=S.prs||{}, vu={};
      new Set(Object.keys(b).concat(Object.keys(d))).forEach(k=>{ const sm=_ftStable(m[k]), sb=_ftStable(b[k]), sd=_ftStable(d[k]);
        if(sm===sb&&sm!==sd){ if(d[k]===undefined) delete m[k]; else m[k]=d[k]; _ftHistChange=true; vu[k]=d[k]; }
        else vu[k]=(sm===sd||sb===sd)?d[k]:b[k];   // changé des DEUX côtés : on ne l'a pas « vu », la fusion tranche comme avant
      });
      _ftDisquePrs=JSON.stringify(vu);
    }
  }catch(e){ console.warn('[FT historique d\'une autre fenêtre]',e); }
}
/* ⛔ Toute écriture directe de `ft4_wkt` / `ft4_progs` par CETTE fenêtre passe ici. Sinon la synchro la prend pour celle d'une
   autre fenêtre : une séance abandonnée revient, une séance neuve est remplacée par l'ancienne. Si le disque portait déjà un
   changement pas encore lu, on ne note rien : la synchro doit encore le voir. */
function _ftEcrire(cle,str){
  const avant=localStorage.getItem(cle); localStorage.setItem(cle,str);
  if(cle==='ft4_wkt'){ if(avant===_ftDisqueWkt){ _ftDisqueWkt=str; _ftBaseWkt=str; } }
  else if(avant===_ftDisqueProgs){ _ftDisqueProgs=str; _ftBaseProgs=str; }
}
/* 👻 Recette iPhone du 27/12 ③ : une version identique à celle-ci a déjà été rangée (`ft4_sessions_conflits`) par la fenêtre
   qui l'a terminée — elle y reste, récupérable ; la garder « en cours » ici ferait un doublon à l'écran. */
function _ftDejaDeCote(m){
  try{ const l=JSON.parse(localStorage.getItem('ft4_sessions_conflits')||'[]'); return Array.isArray(l)&&l.some(x=>x&&x.runId===m.runId&&_ftMemeSeance(x,m)); }catch(e){ return false; }
}
/* ⏱️ LE REPOS SUIT LA SÉANCE d'une fenêtre à l'autre : démarré, réglé ou passé à côté → le minuteur d'ici suit ; séance
   abandonnée, terminée ou remplacée à côté → plus de repos ici (sinon un chronomètre sans aucune série validée). */
function _ftAlignerRepos(avant){
  if(typeof _stopRestTimerOnly!=='function'||typeof _reposReprendre!=='function') return;
  const r=(S.wkt&&!_ftSeanceVide(S.wkt))?S.wkt.repos:undefined, tourne=typeof restStartTs!=='undefined'&&!!restStartTs;
  if(r){ if((!tourne||r.debut!==restStartTs||r.total!==restTot)&&_ftStable(r)!==_ftStable(avant)) _reposReprendre(); }
  else if(avant&&tourne){ _closeRestCountdown(); _stopRestTimerOnly(); }
}
/* 👻 Recette iPhone du 27/12 (clone b31c31bf) — LA SÉANCE MONTRÉE ICI N'EXISTE PEUT-ÊTRE PLUS : abandonnée ou terminée
   dans une autre fenêtre, sans que l'événement soit arrivé (onglet en arrière-plan) ou pendant qu'une boîte est
   ouverte. Appelée par le battement du repos et par les boutons du dock AVANT d'agir : sinon le chrono restait fantôme, et un
   RIR touché réécrivait la séance abandonnée. La décision de la garder reste à `_ftSynchroniser` (§204, §206).
   Rend `true` si elle a été retirée d'ici : plus de repos, plus de RIR, rien d'écrit pour elle. */
function _ftSeanceRetiree(){
  if(window._demoMode||!S.wkt||_ftSeanceVide(S.wkt)) return false;
  let dW=null, d=null;
  try{ dW=localStorage.getItem('ft4_wkt'); if(dW===null||dW===_ftDisqueWkt) return false; d=JSON.parse(dW); }catch(e){ return false; }
  if(d&&!_ftSeanceVide(d)) return false;   // une séance y est (la même, ou une autre qui l'a remplacée) : la synchro habituelle s'en charge
  _ftSynchroniser();
  if(S.wkt&&!_ftSeanceVide(S.wkt)) return false;           // gardée (elle diffère de la version terminée) : inchangé
  if(typeof _closeRestCountdown==='function') _closeRestCountdown();
  if(typeof _stopRestTimerOnly==='function') _stopRestTimerOnly();
  try{ if(typeof closeExMenu==='function') closeExMenu(); if(window._curScreen==='log'&&typeof renderLog==='function') renderLog(); }catch(e){}
  return true;
}
function _ftSynchroniser(){
  if(window._demoMode) return;
  _ftSuivreHistorique();
  try{
    const dW=localStorage.getItem('ft4_wkt');
    if(dW!==null&&dW!==_ftDisqueWkt){
      const d=JSON.parse(dW), b=_ftBaseWkt?JSON.parse(_ftBaseWkt):null, m=_ftCopie(S.wkt===undefined?null:S.wkt);
      const vide=x=>_ftSeanceVide(x)?null:x, etat={conflit:false};
      /* La séance a été TERMINÉE ailleurs : on ne l'abandonne ici que si cette fenêtre n'a rien de différent à dire.
         Sinon on la garde — la terminer ici range la version la plus complète, l'autre à part (voir `finishWorkout`). */
      const deja=(vide(d)===null&&vide(m)!==null&&m.runId)?_seanceDejaSurDisque(m.runId):null;
      /* UNE AUTRE SÉANCE a pris la place (runId différent) : le disque porte la séance en cours, on ne la remplace jamais par
         l'ancienne. La nôtre, si elle avait quelque chose de plus, est rangée à part. */
      const autre=vide(m)!==null&&vide(d)!==null&&!!m.runId&&!!d.runId&&m.runId!==d.runId;
      let r;
      if(autre){
        const rangee=_seanceDejaSurDisque(m.runId);
        if(!(rangee&&_ftCouvre(rangee,m))&&_ftStable(m)!==_ftStable(b)){
          if(rangee&&typeof _rangerAPart==='function') _rangerAPart(m); else _ftMettreDeCote('ft4_wkt_conflit',[m]);
        }
        r=d;
      } else if(deja){
        const intact=_ftStable(m)===_ftStable(b);
        if(_ftMemeSeance(deja,m)||(intact&&_ftCouvre(deja,m))||_ftDejaDeCote(m)) r=d;   // ③ déjà mise de côté à côté : pas de séance fantôme
        else { r=m; try{ if(typeof toast==='function') toast('Terminée dans une autre fenêtre avec un contenu différent : termine-la ici pour garder ta version','info'); }catch(e){} }
      } else r=_ftFusion3(vide(b),vide(m),vide(d),etat);
      if(!r&&S.wkt&&_ftSeanceVide(S.wkt)) r=S.wkt;                          // rien à prendre : on garde l'objet vide de l'écran
      if(r&&m&&!autre){ const rb=b&&b.repos, repos=(d&&_ftStable(m.repos)===_ftStable(rb))?d.repos:m.repos;   // changé seulement à côté → le leur
        if(repos===undefined) delete r.repos; else r.repos=repos; }
      if(r&&m&&m.vue!==undefined) r.vue=m.vue;
      const reposAvant=m&&m.repos;
      if(r&&_ftObjet(S.wkt)) { if(r!==S.wkt) _ftAppliquer(S.wkt,r); }
      else S.wkt=r;
      _ftAlignerRepos(reposAvant);
      if(typeof _reposOrphelin==='function') _reposOrphelin();
      if(etat.conflit) _ftMettreDeCote('ft4_wkt_conflit',[m,d].filter(v=>v&&!_ftSeanceVide(v)&&!_ftMemeSeance(v,S.wkt)));
      _ftDisqueWkt=dW; _ftBaseWkt=dW;   // la base est le DISQUE : un changement d'ici pas encore écrit reste « le nôtre »
      /* La fusion a apporté autre chose que ce que l'écran montre (ex. une série prise entière) : on le redessine. */
      if(_ftStable(S.wkt)!==_ftStable(m)) setTimeout(()=>{ try{ if(window._curScreen==='log'&&typeof renderLog==='function'&&!_ftSaisieEnCours()) renderLog(); }catch(e){} },0);
    }
    const dP=localStorage.getItem('ft4_progs');
    if(dP!==null&&dP!==_ftDisqueProgs){
      const d=JSON.parse(dP)||[], b=_ftBaseProgs?JSON.parse(_ftBaseProgs):[], m=S.programmes||[];
      const cle=p=>String(p&&(p.id!=null?p.id:p.name));
      const par=l=>new Map((l||[]).map(p=>[cle(p),p]));
      const B=par(b),M=par(m),D=par(d), etat={conflit:false}, sortie=[], perdus=[];
      [...new Set([...M.keys(),...D.keys()])].forEach(k=>{
        const pb=B.get(k), pm=M.get(k), pd=D.get(k);
        let r;
        if(_ftStable(pm)===_ftStable(pd)) r=pm;
        else if(_ftStable(pm)===_ftStable(pb)) r=pd;                          // changé seulement à côté (ou supprimé à côté)
        else if(_ftStable(pd)===_ftStable(pb)) r=pm;                          // changé seulement ici
        else { etat.conflit=true; r=pm||pd; const perdu=r===pm?pd:pm; if(perdu) perdus.push(perdu); }   // des deux côtés : on garde, l'autre rangée
        if(r) sortie.push(r===pm?pm:r);
      });
      if(!Array.isArray(S.programmes)) S.programmes=[];
      S.programmes.length=0; sortie.forEach(p=>S.programmes.push(p));
      if(etat.conflit) _ftMettreDeCote('ft4_progs_conflit',perdus);
      _ftDisqueProgs=dP; _ftBaseProgs=dP;
    }
  }catch(e){ console.warn('[FT deux fenêtres]',e); }
}
/* L'écran d'une fenêtre qu'on n'utilise pas suit l'autre tout de suite. ⛔ Pas pendant une saisie commencée ni sous une boîte
   ouverte (la séance changerait sous elle) : on retente à la sortie du champ, à la fermeture de la boîte et au retour à
   l'écran. Un champ seulement sélectionné, sans rien de tapé, ne bloque pas. */
function _ftSaisieEnCours(){
  try{
    const f=document.activeElement;
    if(f&&/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)&&f.dataset&&f.dataset.ftModifie) return true;
    return !!document.querySelector('.overlay.open');
  }catch(e){ return false; }
}
function _ftActualiser(){
  if(window._demoMode) return;
  if(_ftSaisieEnCours()){ _ftEnAttente=true; return; }
  _ftEnAttente=false;
  const avant=_ftStable(S&&S.wkt);
  _ftSynchroniser();
  try{ if(_ftStable(S.wkt)!==avant&&window._curScreen==='log'&&typeof renderLog==='function') renderLog(); }catch(e){}
  if(_ftHistChange){ _ftHistChange=false;   // séances ou records repris d'une autre fenêtre : l'écran affiché suit
    try{ if(window._curScreen==='progress'){ if(typeof renderSessions==='function') renderSessions(); if(typeof renderChart==='function') renderChart(); }
      else if(window._curScreen==='home'&&typeof renderHome==='function') renderHome(); }catch(e){} }
}
try{
  document.addEventListener('input',e=>{ if(e.target&&e.target.dataset) e.target.dataset.ftModifie='1'; },true);
  document.addEventListener('change',e=>{ if(e.target&&e.target.dataset) delete e.target.dataset.ftModifie; },true);
  document.addEventListener('focusin',e=>{ if(e.target&&e.target.dataset) delete e.target.dataset.ftModifie; },true);
  const retenter=()=>{ if(_ftEnAttente) setTimeout(_ftActualiser,150); };
  document.addEventListener('focusout',retenter,true);
  document.addEventListener('click',retenter,true);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) setTimeout(_ftActualiser,0); });
  window.addEventListener('focus',()=>setTimeout(_ftActualiser,0));
  window.addEventListener('pageshow',()=>setTimeout(_ftActualiser,0));
}catch(e){}

/* 🗂️ LOT 3 / F03 + F03b (28/09/2026) — L'ORDRE TEMPOREL DES SÉANCES A UN SEUL PROPRIÉTAIRE.
   Mesuré par l'écran sur master b5069757 : la « dernière séance rattachée à un libellé » envoyée
   à Milo prenait `slice(-1)` d'une liste rangée du plus récent au plus ancien — donc la PLUS
   ANCIENNE (F03) ; et une séance datée d'hier par le sélecteur de date passait en TÊTE du
   tableau par `unshift` (F03b) : l'historique affiché, la liste envoyée à Milo et tous les
   lecteurs de `S.sessions[0]` la prenaient pour la dernière. Trois comparateurs vivaient à
   trois endroits (import : `ts` d'abord ; fusion d'onglets : date seule ; aucun à la fin de séance).
   ⭐ LE COMPARATEUR, décroissant (la plus récente d'abord) :
     1. la DATE MÉTIER réalisée (`date`, 'AAAA-MM-JJ'), jamais modifiée ; une date absente passe
        après toutes les datées — elle n'est JAMAIS remplacée par « aujourd'hui » ;
     2. le même jour, `ts` : c'est l'ORDRE D'ENREGISTREMENT (`Date.now()` à la fin de séance),
        pas l'heure réelle de l'effort — on le dit, on ne le présente pas comme une chronologie ;
        une séance sans `ts` passe après celles qui en ont, ce jour-là ;
     3. sinon l'ordre existant est gardé (le tri est stable) : on n'invente pas de chronologie.
   « La dernière séance » = la première de cet ordre. `S.sessions` est rangée dans cet ordre au
   chargement, à la fin d'une séance, à l'import et après une restauration. */
function _cmpSeances(a,b){
  const da=String(a&&a.date||''), db=String(b&&b.date||'');
  if(da!==db) return da<db?1:-1;
  return (+(b&&b.ts)||0)-(+(a&&a.ts)||0);
}
function _trierSeances(l){ if(Array.isArray(l)) l.sort(_cmpSeances); return l; }

/* 🚶 « AUTRE ACTIVITÉ » (05/11/2026, mission de Michel — `docs/AUTRE-ACTIVITE-CALORIES.md`) — LE PRÉDICAT EST ICI, ET IL N'Y EN A QU'UN (R2).
   Une activité hors musculation (marche, randonnée, vélo…) vit DANS `S.sessions` (bloc `autre`), pas dans un tableau à part :
   le Code.js déployé jette tout champ racine qu'il ne connaît pas (mesuré par exécution), alors qu'il garde tel quel ce qui est
   DANS une séance — cloud, restauration, sauvegarde Drive et export suivent sans redéploiement.
   ⛔ Conséquence à connaître : tout lecteur de `S.sessions` qui COMPTE « des séances » compterait une marche comme une séance
   (mesuré : 9 marches font passer les glucides de 377 à 371 g, proposent « Passer en Actif » et fabriquent une question de Milo).
   Les lecteurs « séance » passent donc par `_seancesTrain()` ; seuls l'historique, le calendrier, les bilans, Milo (bloc dédié)
   et les exports lisent les activités, et ils le disent. */
function _estAutre(s){ return !!(s && typeof s==='object' && s.autre && typeof s.autre==='object'); }
/* Le GENRE d'un enregistrement — DÉRIVÉ de sa structure, jamais stocké pour l'ancien (aucune migration) :
   'autre' (bloc `autre`) · 'cardio' (aucun exercice et au moins un bloc cardio de durée > 0 : le « cardio seul ») · 'muscu' (tout le reste,
   y compris un ancien enregistrement vide : défaut conservateur, il se compte comme avant). */
function _genreSeance(s){
  if(!s || typeof s!=='object') return 'muscu';
  if(_estAutre(s)) return 'autre';
  if(!(s.exs||s.exercises||[]).length){
    if((s.cardio && +s.cardio.duration>0) || (s.cardioAvant && +s.cardioAvant.duration>0)) return 'cardio';
  }
  return 'muscu';
}
/* Les séances d'ENTRAÎNEMENT (musculation + cardio) : la liste que lisent tous les compteurs et toutes les règles « séance ».
   Copie — jamais le tableau lui-même. Sans activité enregistrée, le résultat est identique à `S.sessions` (même contenu, même ordre). */
function _seancesTrain(){
  return ((typeof S!=='undefined'&&Array.isArray(S.sessions))?S.sessions:[]).filter(s=>!_estAutre(s));
}
/* Les N plus récentes (copie, jamais le tableau lui-même), éventuellement filtrées. ⛔ Sans les activités (voir `_estAutre`). */
function _seancesRecentes(n, filtre){
  const l=_seancesTrain().filter(x=>x&&(!filtre||filtre(x)));
  l.sort(_cmpSeances);
  return (n==null)?l:l.slice(0,n);
}
function _derniereSeance(filtre){ return _seancesRecentes(1, filtre)[0]||null; }

/* ☁️ LOT 3 / CL (28/09/2026) — LA RESTAURATION FAIT UNE UNION, ELLE NE CHOISIT PLUS UNE LISTE.
   Mesuré par l'écran « Restaurer » sur master b5069757 (serveur simulé) : la liste du cloud
   remplaçait la liste locale dès qu'elle était plus LONGUE — une séance jamais synchronisée
   disparaissait (R2), une correction locale était écrasée (R1, R4 : note, superset) ; et quand
   le cloud était plus court, ses séances à lui n'étaient jamais ajoutées (R3).
   ⛔ AUCUNE SIGNATURE APPROXIMATIVE (date, nombre d'exercices, premier exercice, nom…) ne peut
   faire disparaître une séance : deux vraies séances peuvent avoir tout cela en commun.
   ⭐ L'IDENTITÉ FORTE est `id` : posé une fois à la création (`Date.now()` en fin de séance,
   `now+i` à l'import), recopié tel quel à la correction et au cloud, jamais réécrit. `ts` n'en
   est PAS une : à l'import il vaut « minuit de la date + rang », deux imports du même jour peuvent
   donc le partager.
     · même `id`, même contenu → une seule ;
     · même `id`, contenu différent → la version du TÉLÉPHONE reste active, la version du cloud
       est GARDÉE à part (`ft4_sessions_conflits`) — aucun champ ne dit laquelle est la plus récente,
       donc on ne choisit pas en jetant l'autre ;
     · sans `id` (très anciennes séances) : seule une copie STRICTEMENT identique est reconnue, une
       fois pour une fois (multi-ensemble) — sinon les deux restent. *Un doublon temporaire vaut
       mieux qu'une perte silencieuse.*
   `synced` est ignoré dans la comparaison : c'est un drapeau de transport, pas le contenu. */
function _empreinteSeance(s){
  const tri=v=>Array.isArray(v)?v.map(tri):(v&&typeof v==='object')
    ?Object.keys(v).filter(k=>k!=='synced').sort().reduce((o,k)=>{o[k]=tri(v[k]);return o;},{}):v;
  try{ return JSON.stringify(tri(s)); }catch(e){ return String(Math.random()); }
}
function _fusionnerSeancesRestauration(local, cloud){
  const out=(Array.isArray(local)?local:[]).filter(x=>x&&typeof x==='object');
  const conflits=[]; let ajoutees=0;
  const parId=new Map(), libres=new Map();
  out.forEach(s=>{
    if(s.id!=null){ if(!parId.has(String(s.id))) parId.set(String(s.id),s); }
    else { const e=_empreinteSeance(s); libres.set(e,(libres.get(e)||0)+1); }
  });
  (Array.isArray(cloud)?cloud:[]).forEach(c=>{
    if(!c||typeof c!=='object') return;
    if(c.id!=null){
      const l=parId.get(String(c.id));
      if(!l){ out.push(c); parId.set(String(c.id),c); ajoutees++; return; }
      if(_empreinteSeance(l)!==_empreinteSeance(c)) conflits.push(c);
      return;
    }
    const e=_empreinteSeance(c), n=libres.get(e)||0;
    if(n>0){ libres.set(e,n-1); return; }
    out.push(c); ajoutees++;
  });
  return {liste:_trierSeances(out), ajoutees, conflits};
}

/* Union de deux listes d'entrées, par une SIGNATURE stable. En cas d'égalité, la mémoire de
   cet onglet gagne : on n'invente rien, on ne fait qu'ajouter ce qu'on ne connaissait pas. */
function _fusionListe(memoire, disque, cle){
  const out = Array.isArray(memoire) ? memoire.slice() : [];
  if(!Array.isArray(disque) || !disque.length) return out;
  const vus = new Set(out.map(cle));
  disque.forEach(e=>{ const k=cle(e); if(!vus.has(k)){ out.push(e); vus.add(k); } });
  return out;
}
/* ⛔⛔ CE QUE CETTE FUSION NE COUVRE PAS — LIMITE ASSUMÉE, PAS UN OUBLI (R30, ft-v1098).
   Signalée par l'autre session, **mesurée par elle** : un programme créé dans l'onglet A puis
   un `persist()` depuis l'onglet B, et « Prog B » est perdu.
   · **COUVERTES (5)** : `sessions`, `weightLog`, `sleepLog`, `foodLog`, `prs`.
   · **NON COUVERTES (8)** : `programmes`, `badges`, `customExercises`, `exSwaps`, `registre`,
     `coachMemory`, `goalLog`, `exRestPref`.
   ⚠️ **ET LA RAISON N'EST PAS LA PARESSE** : les cinq couvertes sont des **listes d'entrées
   DATÉES**, donc l'union se départage toute seule (à signature égale, on garde la plus
   récente). Les huit autres n'ont **aucune date par entrée** — il n'existe rien pour dire
   laquelle des deux versions est la bonne. *Étendre le mécanisme tel quel choisirait au
   hasard, ce qui est pire que de ne rien fusionner.*
   👉 C'est une **question de conception** (dater les entrées, ou versionner la collection),
   pas une rustine — et elle est écrite ici pour que le suivant la lise comme une décision
   ouverte, pas comme un trou qu'on aurait manqué. */
function _fusionnerAvecLeDisque(){
  const lire=(k,d)=>{ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } };
  try{
    /* ⛔⛔ L'IDENTITÉ D'UNE SÉANCE EST `ts || id`, PAS SON CONTENU (corrigé le 02/09/2026,
       trouvé en relisant ft-v1094 à la demande de Michel).
       La 1ʳᵉ version signait `date|nb exercices|volume` — or **corriger une charge change le
       volume**, donc la version corrigée et celle du disque avaient deux signatures
       différentes et l'union GARDAIT LES DEUX. Mesuré dans un vrai navigateur : même date →
       **2 séances**, volumes [1100, 1000]. 👉 ***Le correctif qui répare une perte de séance
       en fabriquait un DOUBLON*** — c'est-à-dire exactement ce que ft-v1083 venait de nettoyer
       dans le classeur, et le geste qui le déclenche est le plus banal : corriger un poids.
       ⭐ ET LE PROPRIÉTAIRE EXISTAIT DÉJÀ (R2) : `openSessDetail`, la suppression et la mise à
       jour identifient toutes une séance par `s.ts || s.id`. La signature en avait inventé un
       second — et deux propriétaires de la même question finissent toujours par diverger.
       ⚠️ LE REPLI, POUR LES SÉANCES SANS `ts`/`id` (importées avant que l'app en pose un) :
       date + nombre d'exercices + **nom du premier exercice**. ⛔ PAS le volume — c'est la seule
       part qui change quand on corrige une charge, donc c'est précisément elle qu'il fallait
       retirer. ⭐ Et le nom du 1ᵉʳ exercice est ajouté pour le RISQUE SYMÉTRIQUE, mesuré avant
       d'être écrit : sans lui, **deux vraies séances du même jour et de même taille
       fusionneraient en une** — on aurait échangé un doublon contre une perte, ce qui est le
       mauvais sens (**R29**). Mesuré : 2 séances distinctes restent 2.
       ⚠️ LIMITE ÉCRITE PLUTÔT QUE TUE : deux séances le même jour, toutes deux SANS identifiant,
       de même taille ET commençant par le même exercice, fusionneraient encore. Le cas suppose
       des séances d'avant les identifiants ET deux onglets ouverts ; le doublon qu'on répare,
       lui, se déclenche en corrigeant un poids. */
    const sigSess = s => String((s&&(s.ts||s.id))
      || ((s&&s.date||'')+'|'+((s&&s.exs||[]).length)+'|'+(((s&&s.exs||[])[0]||{}).name||'')));
    S.sessions   = _trierSeances(_fusionListe(S.sessions,   lire('ft4_sessions',[]), sigSess)).slice(0,1500);   // LOT 3 : le même ordre partout
    S.weightLog  = _fusionListe(S.weightLog,  lire('ft4_wlog',[]),  e=>String(e&&e.date||''));
    /* ⛔ SIGNATURE `date+clé`, PAS `date` : deux onglets qui notent le tour de cou ET le tour
       de taille le même jour produisent DEUX entrées légitimes. Une signature sur la seule
       date en garderait une et jetterait l'autre — silencieusement. */
    S.mensLog    = _fusionListe(S.mensLog,    lire('ft4_mens',[]), e=>String(e&&e.d||'')+'|'+String(e&&e.k||''));
    S.sleepLog   = _fusionListe(S.sleepLog,   lire('ft4_sleep',[]), e=>String(e&&e.date||''));
    /* ⛔ LA SIGNATURE DE FUSION N'EMPLOIE **PAS** `id`, ET C'EST VOLONTAIRE (16/09/2026).
       Deux onglets qui notent la même chose produisent deux lignes avec des `id` DIFFÉRENTS :
       une signature sur l'identité les garderait toutes les deux, donc créerait le doublon que
       cette fusion existe pour éviter. La signature reste ce qu'elle a toujours été — ce qui
       DÉCRIT la ligne, pas ce qui la nomme. *Ajouter une identité ne change donc rien ici, et
       c'est la preuve que le champ est bien une identité locale et pas une clé métier.* */
    S.foodLog    = _fusionListe(S.foodLog,    lire('ft4_foodlog',[]),
                     e=>String(e&&e.date||'')+'|'+String(e&&e.name||'')+'|'+String(e&&e.meal||'')+'|'+String(e&&e.kcal||''));
    /* 🔑 La fusion peut ramener des lignes de l'AUTRE onglet écrites avant cette version : elles
       repassent donc par le même propriétaire, qui réattribue aussi un `id` en double. */
    _foodLogIdentifier(S.foodLog);
    /* 🗑️ NUT-SYNC-01 — le registre des suppressions de l'AUTRE onglet s'ajoute au nôtre, puis fait foi : une ligne supprimée dans un onglet ne revient pas par l'autre (la fusion
       ci-dessus, par ressemblance, peut la ramener depuis le disque ; son identité — désormais déterministe — permet de la retirer).
       ⛔ La clé de fusion du journal reste la SIGNATURE (décision figée, témoin B-CCCXVI ⑪) : deux repas voulus identiques peuvent encore se confondre ENTRE DEUX ONGLETS — limite
       connue, hors de cette brique (voir le rapport NUT-SYNC-01). */
    S.foodSupprimes = _foodSupprimesFusion(S.foodSupprimes, lire('ft4_food_supprimes',[]));
    _foodAppliquerSuppressions();
    /* Les records sont un OBJET : pour un exercice connu des deux côtés, on garde le plus
       RÉCENT — sinon un onglet resté ouvert écraserait un record battu ailleurs par son
       ancienne valeur, ce qui est précisément la perte qu'on répare. */
    const dPrs = lire('ft4_prs',{}) || {};
    S.prs = S.prs || {};
    let vus={}; try{ vus=JSON.parse(_ftDisquePrs||'{}')||{}; }catch(e){}
    Object.keys(dPrs).forEach(k=>{
      /* Recette 27/12 ② : un record que personne n'a changé à côté reste le nôtre — sinon un record recalculé à la baisse
         ici revenait aussitôt (« le plus récent »). */
      if(vus[k]!==undefined&&_ftStable(vus[k])===_ftStable(dPrs[k])) return;
      const a=S.prs[k], b=dPrs[k];
      if(!a){ S.prs[k]=b; return; }
      const da=String(a&&a.date||''), db=String(b&&b.date||'');
      if(db>da) S.prs[k]=b;
    });
  }catch(e){ console.warn('[FT fusion onglets]',e); }
}

/* ⛔⛔ ft-v1095 — LES BORNES D'UNE SÉRIE ONT UN SEUL PROPRIÉTAIRE (R2).
   Elles existaient déjà dans `coach.js` (`kg>0 && kg<=500`, `reps>=1 && reps<=100`) pour lire
   les séries écrites dans une conversation — **et nulle part sur le chemin de l'IMPORT**.
   MESURÉ en rendant à l'app ce qu'un modèle peut halluciner : `500 kg × 50 reps` est accepté
   et pose un record de ***1 060 kg de 1RM***. Une charge NÉGATIVE passe aussi, et rend un
   record de **−90 kg**. 👉 Un faux record VERS LE HAUT n'est jamais battu, donc il est
   **éternel** — et il sert de référence aux charges que Milo propose (famille de ft-v1085).
   ⭐ Le même garde-fou sur un chemin et pas sur l'autre : c'est **R8**, et c'est la 3ᵉ fois
   cette semaine. On le sort donc de `coach.js` au lieu de le recopier. */
function _serieValide(kg, reps){
  const k=+kg, r=+reps;
  if(!(isFinite(k) && isFinite(r) && k>0 && k<=500 && r>=1 && r<=100)) return false;
  /* ⛔⛔ ET LE RÉSULTAT AUSSI, pas seulement les entrées — c'est ce que la mesure a appris.
     `500 kg × 50 reps` franchit les deux bornes ci-dessus (500 ≤ 500, 50 ≤ 100) et pose
     pourtant un record de **1 060 kg de 1RM** : `bz()` plafonne les répétitions à 20, donc
     toute charge × 20 vaut 2,1 fois elle-même. *Chaque valeur était plausible, la combinaison
     ne l'était pas.* On borne donc ce qui sort, à 600 kg — au-dessus de toute barre humaine,
     en gardant de la marge pour une presse à cuisses (240 × 20 = 509 passe encore). */
  return bz(k, r) <= 600;
}
/* ⛔⛔ ft-v1096 — LE POIDS AUSSI A UN SEUL PROPRIÉTAIRE, ET POUR LA MÊME RAISON.
   `saveWeightEntry` refuse depuis toujours hors **20–300 kg** (« Poids invalide »). Le bilan
   corporel, lui, ne vérifiait que `weight > 0` — et il écrit dans le MÊME `S.weightLog`.
   MESURÉ, témoin de comparaison à l'appui : le chiffre **3 000** est *refusé* quand on le TAPE
   et *accepté* quand un modèle le LIT. Conséquence mesurée : `S.bw = 3000`, et le **TDEE passe
   à 47 900 kcal** — donc toutes les cibles de l'onglet Nutrition deviennent absurdes, et Milo
   reçoit un poids de trois tonnes. Un poids de **2 kg** passait aussi (TDEE 1 431).
   👉 *Le même garde-fou sur un chemin et pas sur l'autre* : c'est **R8**, 4ᵉ fois cette semaine,
   et c'est toujours le chemin AUTOMATIQUE qui est le moins protégé — celui où personne ne
   relit. ⚠️ Les bornes ne sont pas inventées : ce sont **exactement** celles que l'app affiche
   déjà à qui saisit à la main. */
function _poidsValide(kg){ const k=+kg; return isFinite(k) && k>=20 && k<=300; }
/* ⚖️ LA DERNIÈRE PESÉE — UN SEUL PROPRIÉTAIRE, patron de `mensDerniere` et `bfDerniere` (24/09/2026).
   ⛔⛔ MESURÉ AVANT D'ÉCRIRE : trois écrivains (édition, suppression, bilan corporel) reposaient le
   poids courant par `S.bw = S.weightLog[0].kg`, **sans regarder ce que porte cette ligne**. Or une
   pesée peut ne porter qu'un % de gras, ou un `kg` à 0 venu d'un import : éditer une pesée écrivait
   alors **« undefined »** sur le disque, et le rechargement suivant rendait un profil sans poids.
   👉 On rend la pesée la plus RÉCENTE (tri par DATE — jamais l'ordre du tableau) dont le poids passe
   `_poidsValide`, et **`null`, jamais 0**, quand il n'y en a aucune (R29 : « je ne sais pas » et
   « zéro kilo » ne se lisent pas pareil).
   ⛔ Une date impossible ou future n'est pas la « dernière » pesée : mesuré, un CSV au format
   américain (`09/20/2026` → « 2026-20-09 ») passait EN TÊTE de tous les tris et fixait le poids
   courant pour toujours. On emploie la règle qui existe déjà pour ça (`_dateImportValide`).
   `avantJour` : la pesée précédente (strictement avant ce jour), pour l'écart affiché. */
function poidsDernier(avantJour){
  const l=(S.weightLog||[]).filter(w=>w&&w.date&&_poidsValide(numFR(w.kg))
      &&_dateImportValide(w.date)&&(!avantJour||String(w.date)<String(avantJour)))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return l.length?{date:l[0].date,kg:numFR(l[0].kg)}:null;
}
/* Le pourcentage de masse grasse suit la même logique : au-delà, ce n'est plus une mesure,
   c'est une ligne mal lue (mesuré : 300 % passait sans un mot). */
function _pctGrasValide(p){ const v=+p; return isFinite(v) && v>=3 && v<=70; }
/* ⛔⛔ L'ÂGE ET LA TAILLE, MÊME HISTOIRE — ET C'EST §35 POUR LA 5ᵉ FOIS (ft-v1099).
   `saveProfile` refuse depuis toujours un âge hors 14–99 et une taille hors 100–229, avec un
   message. La RESTAURATION, elle, écrivait `parseInt(d.age)` sans rien regarder.
   ⭐⭐ MESURÉ PAR LES DEUX CHEMINS, le même jeu de valeurs : à la main → **refusé**, le profil
   ne bouge pas ; restauré → **âge 500, taille 20 cm** acceptés, et le **TDEE tombe à −2 433
   kcal**. *Un TDEE négatif n'est pas une grosse erreur, c'est une valeur qui n'a plus de sens*
   — et Milo reçoit « 500 ans » comme un fait sur la personne.
   ⚠️⚠️ ET LE PLUS VICIEUX EST QUE ÇA NE SE VOIT PAS : le plancher de `calcMacros` ramène la
   cible affichée à 1 500 kcal. *L'écran montre un chiffre plausible au-dessus d'un calcul qui
   n'a plus aucun sens* — il n'y a donc rien à remarquer, jamais.
   ⛔ Les bornes ne sont pas inventées : ce sont EXACTEMENT celles que l'app affiche déjà à qui
   saisit à la main. Un seul propriétaire (R2), employé par les deux chemins. */
function _ageValide(a){ const v=+a; return isFinite(v) && v>13 && v<100; }
function _tailleValide(h){ const v=+h; return isFinite(v) && v>=100 && v<230; }
/* 🏃 LE NIVEAU D'ACTIVITÉ : un des CINQ niveaux de l'écran Profil (`#act-sel`), sinon `null`
   (B1/B2, décision Michel du 24/09/2026). ⛔ Ce n'est PAS une plage : 1,4 n'a jamais été proposé
   à personne, l'accepter serait valider une valeur que l'interface ne sait pas produire.
   ⛔ Les multiplicateurs ne bougent pas d'un chiffre (non calibrés, arbitrage à venir) — un
   témoin vérifie que cette liste et les options de l'écran disent la même chose (R2). */
/* ⛔ LECTURE STRICTE (nuit du 24→25/09, trouvé par les témoins B2 étendus) : `parseFloat` lit un
   PRÉFIXE — « 1.55abc » devenait en silence 1,55, et `+[1.55]` aussi. Exactement « une valeur
   invalide transformée silencieusement en activité personnelle ». Ici : un nombre, ou une chaîne
   qui n'est QU'UN nombre décimal (virgule acceptée, espaces autour tolérés) ; tout le reste → NaN. */
function _nombreStrict(v){
  if(typeof v==='number') return v;
  if(typeof v!=='string') return NaN;
  const t=v.trim().replace(',','.');
  return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)?Number(t):NaN;
}
function _activiteValide(v){
  const n=_nombreStrict(v);
  return (isFinite(n)&&[1.2,1.375,1.55,1.725,1.9].indexOf(n)>=0)?n:null;
}
/* 🧾 D-021 — L'ÉTAT DU NIVEAU D'ACTIVITÉ, UN SEUL PROPRIÉTAIRE (décision de Michel, 25/09/2026).
   ⛔ Le problème : avant B1, l'app écrivait `1.55` (« Modéré (3-4j) ») d'office, à chaque sauvegarde,
   et l'envoyait au cloud — un 1,55 ANCIEN ne dit donc pas si la personne l'a choisi. Michel : ni le
   tenir pour un choix, ni l'effacer → DEMANDER UNE FOIS.
     · 'absent'      — aucun niveau valide (B1 : « il manque ton niveau d'activité ») ;
     · 'choisi'      — choisi ou confirmé par la personne (`activitySrc === 'choisi'`) ;
     · 'a_confirmer' — un 1,55 sans provenance : l'ancien défaut possible → UNE confirmation ;
     · 'herite'      — un AUTRE niveau sans provenance. Mesuré dans l'historique disponible
       (depuis le 18/09) : aucun chemin automatique ne produisait 1,2 · 1,375 · 1,725 · 1,9 — seuls le
       sélecteur, la carte « passer à… » (un clic) et une restauration d'une telle valeur. ⚠️ Avant le
       18/09, l'historique git n'existe pas : on ne l'écrit PAS « choisi » (pas de provenance
       inventée), on l'utilise comme avant.
   ⛔ 'a_confirmer' reste CALCULABLE (les chiffres ne disparaissent pas du jour au lendemain) mais il
   est DIT à l'écran et à Milo : jamais présenté comme un choix de la personne. */
function etatActivite(){
  const a=_activiteValide(S.activityLevel);
  if(a==null) return 'absent';
  if(S.activitySrc==='choisi') return 'choisi';
  return a===1.55?'a_confirmer':'herite';
}
/* Le SEUL écrivain d'un niveau choisi par la personne : valeur ET provenance ensemble. */
function choisirActivite(v){
  const a=_activiteValide(v);
  if(a==null) return false;
  S.activityLevel=a; S.activitySrc='choisi';
  return true;
}
/* « Confirmer » : garde la valeur EXACTE, pose la provenance. Rien à confirmer sans niveau. */
function confirmerActivite(){
  const a=_activiteValide(S.activityLevel);
  if(a==null) return false;
  S.activitySrc='choisi';
  persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  if(typeof renderNutrition==='function')renderNutrition();
  return true;
}
/* 🍽️ LES CALORIES À LA MAIN : les bornes de `saveKcalEdit` (800-6000), un seul propriétaire.
   L'écran RAMÈNE dans la plage ce qui est tapé (et le dit par un toast) ; ce qui est RELU
   (stockage, cloud) et sort de la plage est REFUSÉ — personne n'est là pour voir la correction. */
function _kcalManuelleValide(v){
  const n=_nombreStrict(v);
  return (isFinite(n)&&n>=800&&n<=6000)?Math.round(n):null;
}
/* ⏳ Le repos par défaut : le sélecteur ne propose que des durées sensées, mais la restauration
   acceptait `999999` — soit un chrono de onze jours. 10 s à 15 min couvre du HIIT au force pure. */
function _reposValide(r){ const v=+r; return isFinite(v) && v>=10 && v<=900; }
/* ⛔ ET LA DATE : mesuré, `1900-01-01`, `2099-01-01` et même la chaîne « le mardi » entraient
   telles quelles dans l'historique. Une date au 22ᵉ siècle se place en tête de tous les tris,
   une date de 1900 étire chaque graphe sur 126 ans, et « le mardi » ne se compare à rien.
   ⚠️ La borne basse est un ARBITRAGE assumé : un import sert justement à récupérer un carnet
   ANTÉRIEUR à l'app, donc on ne refuse pas « vieux » — on refuse « impossible ». 1990 laisse
   trente-cinq ans de carnet et écarte ce qui ne peut être qu'une lecture ratée. Et rien dans
   le FUTUR : on ne s'est pas encore entraîné demain. */
function _dateImportValide(d){
  const s=String(d||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t=new Date(s+'T12:00:00').getTime();
  if(!isFinite(t)) return false;
  if(s.slice(0,4)<'1990') return false;
  return t <= Date.now()+864e5;          // tolérance d'un jour : fuseaux
}
/* 🗂️ LOT 3C (28/09/2026) — L'IDENTITÉ D'UNE SÉANCE EN COURS : `S.wkt.runId`.
   Le brouillon de secours (`ft4_wkt_draft`) doit pouvoir dire, au démarrage, « je suis déjà une
   séance enregistrée » SANS rien deviner. Le Lot 3B le reconnaissait à son horloge (`startTs`,
   durée) : la mini contre-vérification a construit, par le vrai bouton « Restaurer », une séance
   d'un autre appareil qui satisfaisait ce critère — un brouillon jamais enregistré était jeté.
   ⭐ `runId` est une identité, pas un indice : posé UNE fois sur la séance en cours, gardé tel quel
   au rechargement (il vit dans `ft4_wkt`), à la pause et à la reprise, recopié par `finishWorkout`
   dans la séance enregistrée. Une séance n'a le même `runId` qu'un brouillon que si elle EST ce
   brouillon terminé. Il ne remplace pas `id` (l'identité d'une séance d'historique) : il relie
   une séance en cours à la séance qu'elle devient.
   ⚠️ POSÉ ICI, dans `persist()`, et AVANT l'écriture de `ft4_wkt` : c'est le seul passage de
   toutes les écritures du brouillon, et le poser après `ft4_wkt` le ferait changer au
   rechargement. Seulement pour une séance OUVERTE (`_seanceOuverte`) : l'objet vide que l'écran
   Séance crée tout seul n'est pas une séance. Générateur : `_foodLineId()` (crypto, jamais
   l'horloge) — s'il n'y a aucune source aléatoire, pas de `runId`, et le brouillon sera récupéré
   au lieu d'être deviné. */
function _assurerRunIdSeance(){
  try{
    if(typeof S==='undefined'||!S.wkt||S.wkt.runId) return;
    const ouverte=(typeof _seanceOuverte==='function')?_seanceOuverte():!!(S.wkt.exs&&S.wkt.exs.length);
    if(!ouverte) return;
    const r=_foodLineId(); if(r) S.wkt.runId=r;
  }catch(e){}
}
/* 🛡️ COOKIE-PROFILE-01 — « RESTAURATION ATTENDUE » : UN SEUL PROPRIÉTAIRE.
   Un indice de compte (cookie `ft_email`, IndexedDB) n'est PAS la preuve qu'un profil a été récupéré. Tant que la question
   « ce compte existe-t-il, et qu'y a-t-il dedans ? » n'est pas tranchée par une VRAIE réponse du serveur, l'app n'écrit RIEN
   dans le cloud pour cet email : sinon un profil par défaut (sexe, objectif, réglages vierges) partait par-dessus le vrai.
   Posé par : le cookie (index.html), la restauration depuis IndexedDB. Retiré par : un profil réellement restauré, un
   « introuvable » explicite, une inscription terminée avec vérification. Jamais par une erreur réseau. */
function _restauAttendue(){ try{ return localStorage.getItem('ft4_restau_attendue')==='1'; }catch(e){ return false; } }
function _restauPoser(){ try{ localStorage.setItem('ft4_restau_attendue','1'); }catch(e){} }
function _restauResolue(){ try{ localStorage.removeItem('ft4_restau_attendue'); localStorage.removeItem('ft4_restau_compte'); }catch(e){} }
/* 🔒 PROT-A (A2) — pendant une récupération pas terminée, le compte visé reste celui de ce téléphone (sinon fermer la fenêtre suffisait à en
   laisser entrer un autre). La sortie « Ce n'est pas mon compte » libère (aucune donnée n'est effacée). Sans code, le serveur répond comme pour
   une adresse inconnue : elle n'est réservée que si le téléphone était encore vide (sur un téléphone plein, une faute de frappe ne bloque personne). */
function _restauCompte(){ try{ return _restauAttendue()?String(localStorage.getItem('ft4_restau_compte')||''):''; }catch(e){ return ''; } }
function _restauNoter(email, sansCode){
  try{ if(_restauAttendue()&&!(sansCode&&_telephoneRempli())) localStorage.setItem('ft4_restau_compte',String(email||'').trim().toLowerCase()); }catch(e){}
}
function persist(){
  // Mode démo : on ne sauvegarde RIEN (ni local, ni cloud) — les vraies données restent figées telles quelles
  if(window._demoMode)return;
  if(typeof _reposOrphelin==='function') _reposOrphelin();   // série qui portait le repos retirée → plus de repos
  // ⛔ un autre onglet a écrit depuis notre dernière sauvegarde → on ajoute, on n'écrase pas
  if(_ftAutreOnglet){ _ftAutreOnglet=false; _fusionnerAvecLeDisque(); }
  _ftSynchroniser();   // §204 : séance en cours et programmes écrits par une autre fenêtre (vérifié sur le disque, événement reçu ou non)
  _assurerRunIdSeance();   // LOT 3C : AVANT toute écriture de `ft4_wkt` et du brouillon
  const _rep={fait:false};   // le repli quota ne joue qu'UNE fois par appel, quelle que soit la phase qui échoue
  try{
    localStorage.setItem('ft4_bw',S.bw);localStorage.setItem('ft4_bar',S.barW);
    localStorage.setItem('ft4_rest',S.defRest);localStorage.setItem('ft4_expandall',S.expandAll?'1':'0');localStorage.setItem('ft4_keto',S.keto?'1':'0');localStorage.setItem('ft4_foodmode',S.foodMode||'');localStorage.setItem('ft4_fasting',S.fasting||'');localStorage.setItem('ft4_gender',S.gender);
    localStorage.setItem('ft4_age',S.age);localStorage.setItem('ft4_ht',S.height);
    /* B1 : pas de choix → pas de clé (écrire `null` fabriquerait une valeur relue plus tard). */
    if(_activiteValide(S.activityLevel)!=null) localStorage.setItem('ft4_act',S.activityLevel);
    else localStorage.removeItem('ft4_act');
    /* D-021 : la provenance n'existe qu'avec un niveau valide — elle ne survit jamais à sa valeur. */
    if(_activiteValide(S.activityLevel)!=null&&S.activitySrc==='choisi') localStorage.setItem('ft4_act_src','choisi');
    else localStorage.removeItem('ft4_act_src');
    localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500)));
    localStorage.setItem('ft4_prs',JSON.stringify(S.prs));
    _ftNoterHistorique();
    localStorage.setItem('ft4_wkt',JSON.stringify(S.wkt)); _ftDisqueWkt=localStorage.getItem('ft4_wkt'); _ftBaseWkt=_ftDisqueWkt;
    localStorage.setItem('ft4_nextplanned',JSON.stringify(S.nextPlanned||null)); // séance annoncée à Milo (ft-v601)
    /* ⛔ PLAFOND À 12, et ce n'est pas un garde-fou de taille — c'est un garde-fou de TON.
       Un historique sans fin des séances manquées deviendrait un registre de fautes, et
       personne n'a besoin de se voir rappeler un empêchement d'il y a huit mois (P21, P13). */
    localStorage.setItem('ft4_missed',JSON.stringify((S.missedLog||[]).slice(-12))); // ft-v1050
    localStorage.setItem('ft4_cycle',JSON.stringify(S.cycle||null)); // cycle de force : local-first (était lu mais jamais écrit)
    /* Brouillon de secours — effacé quand séance vide ou après sauvegarde dans finishWorkout().
       ⛔ 04/09/2026 — 4ᵉ endroit qui lisait « des exercices » : une séance de CARDIO SEUL n'avait
       aucune copie de secours, alors que c'est précisément ce qui rattrape un onglet fermé.
       `_seanceOuverte()` (log.js) est le propriétaire unique de la question (R2) ; le repli sert
       aux appels de `persist()` qui pourraient précéder le chargement de log.js. */
    if((typeof _seanceOuverte==='function')?_seanceOuverte():!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length)){
      /* ⏱️ SEANCE-REPOS-01 (22/10/2026, décision 3 de Michel — docs/SEANCE-REPOS-01.md) : le brouillon garde la SÉANCE, pas le repos en cours
         (`S.wkt.repos`, log.js) — il sert à ne pas perdre une séance, et un repos repris d'un brouillon serait un fantôme.
         Sans repos, le texte est identique à l'octet à `JSON.stringify(S.wkt)`. Coordonné avec Claude Principal (22/10). */
      localStorage.setItem('ft4_wkt_draft',JSON.stringify(Object.assign({},S.wkt,{repos:undefined})));
    }else{
      localStorage.removeItem('ft4_wkt_draft');
    }
    localStorage.setItem('ft4_email',S.email);localStorage.setItem('ft4_ok',S.connected?'1':'0');
    _ftDecoteProprietaire();   // changement de compte → les versions de côté du compte précédent sont rangées à son nom (rien d'effacé)
    // Stockage redondant email (cookie + IDB) — silencieux si _saveEmailRedundant pas encore chargé
    if(S.email&&typeof _saveEmailRedundant==='function')_saveEmailRedundant(S.email);
    // Flag "l'utilisateur a eu des données" — survit aux purges partielles
    if(S.sessions&&S.sessions.length>0){try{localStorage.setItem('ft4_had_data','1');}catch(e){}}
    localStorage.setItem('ft4_nphase',S.nutritionPhase);
    if(S.creatDose)localStorage.setItem('ft4_creatdose',String(S.creatDose));else localStorage.removeItem('ft4_creatdose');
    if(S.workType&&_TRAVAIL_VALIDES.indexOf(S.workType)>=0) localStorage.setItem('ft4_work',S.workType); else localStorage.removeItem('ft4_work');
    localStorage.setItem('ft4_halo',S.halo);
    localStorage.setItem('ft4_haloColor',S.haloColor);
    localStorage.setItem('ft4_haloDir',S.haloDir);
    localStorage.setItem('ft4_smoker',S.smoker?'1':'0');
    localStorage.setItem('ft4_mcstart',S.mensCycleStart);
    localStorage.setItem('ft4_mcdur',S.mensCycleDur);
    localStorage.setItem('ft4_contra',S.contraception||'');
    localStorage.setItem('ft4_morpho',S.morpho||'');
    localStorage.setItem('ft4_morphot',S.morphotype||'');
    localStorage.setItem('ft4_cuex',JSON.stringify(S.customExercises||[]));
    localStorage.setItem('ft4_exphotos',JSON.stringify(S.exPhotos||{}));
    localStorage.setItem('ft4_neck',S.neck||0);
    localStorage.setItem('ft4_waist',S.waist||0);
    localStorage.setItem('ft4_hip',S.hip||0);
    localStorage.setItem('ft4_target',S.targetWeight||0);
    localStorage.setItem('ft4_manualkcal',S.manualKcal||0);
    localStorage.setItem('ft4_goal',S.goal||'muscle');
    localStorage.setItem('ft4_goal2',S.goal2||'');
    localStorage.setItem('ft4_priorities',JSON.stringify(S.priorities||[]));
    localStorage.setItem('ft4_discipline',S.discipline||'muscu');
    localStorage.setItem('ft4_echelle',S.echelleReserve==='rpe'?'rpe':'rir');
    localStorage.setItem('ft4_level',S.level||'');
    localStorage.setItem('ft4_coachtone',S.coachTone||'');
    localStorage.setItem('ft4_registre',JSON.stringify(S.registre||{facts:{},observations:[],updatedAt:''}));
    localStorage.setItem('ft4_adn',JSON.stringify(S.adn||{motivation:'',lifestyle:'',preferences:'',experience:'',fragile:''}));
    localStorage.setItem('ft4_daystate',JSON.stringify(S.dayState||null));
    localStorage.setItem('ft4_dayslog',JSON.stringify(S.dayStateLog||[]));
    localStorage.setItem('ft4_healthbox',JSON.stringify(S.healthInbox||[]));   // ⌚ voir load() : PAS ft4_health
    localStorage.setItem('ft4_healthd',JSON.stringify(S.healthDaily||[]));
    localStorage.setItem('ft4_levelAuto',S.levelAuto?'1':'0');
    localStorage.setItem('ft4_bjourney',JSON.stringify(S.beginnerJourney||null));
    localStorage.setItem('ft4_sleep',JSON.stringify(S.sleepLog||[]));
    localStorage.setItem('ft4_wlog',JSON.stringify(S.weightLog||[]));
    localStorage.setItem('ft4_mens',JSON.stringify(S.mensLog||[]));
    localStorage.setItem('ft4_evalPasses',JSON.stringify(S.evalPasses||[]));
    /* ⛔ `evalHist` est écrit par `_evHistEcrire` (son propriétaire) directement dans
       localStorage ; ici on ne fait que RECOPIER ce que `S` porte, sans jamais écraser
       par un objet vide — sinon un `persist()` déclenché ailleurs effacerait l'historique. */
    if(S.evalHist && Object.keys(S.evalHist).length) localStorage.setItem('ft4_evalHist',JSON.stringify(S.evalHist));
    localStorage.setItem('ft4_goallog',JSON.stringify(S.goalLog||[]));
    localStorage.setItem('ft4_strgoals',JSON.stringify(S.strengthGoals||{}));
    localStorage.setItem('ft4_name',S.name||'');
    localStorage.setItem('ft4_progs',JSON.stringify(S.programmes||[])); _ftDisqueProgs=localStorage.getItem('ft4_progs'); _ftBaseProgs=_ftDisqueProgs;
    localStorage.setItem('ft4_tester_ideas',JSON.stringify(S.testerIdeas||[]));
    /* 👎 ft-v1059 — PLAFOND À 40, et c'est un garde-fou de TAILLE autant que de TON.
       Un registre sans fin des ratés de Milo grossirait pour rien (la leçon du réservoir
       plein du 29/07) — et il n'y a aucun usage à relire un « à côté » d'il y a six mois. */
    localStorage.setItem('ft4_milo_rates',JSON.stringify((S.miloRates||[]).slice(-40)));
    localStorage.setItem('ft4_body_series',JSON.stringify(S.bodySeries||[]));
    localStorage.setItem('ft4_progexos',JSON.stringify(S.progExos||BIG4));
    localStorage.setItem('ft4_coachFree',S.coachFree||0);
    localStorage.setItem('ft4_histImp',S.histImports||0);
    localStorage.setItem('ft4_bsimports',S.bodyScanImports||0);
    localStorage.setItem('ft4_progimports',S.progImports||0);
    localStorage.setItem('ft4_coach_mem',S.coachMemory||'');
    /* 🧾 La provenance part avec le texte, JAMAIS séparément : deux clés écrites à deux
       moments différents divergeraient (R2). Une mémoire vide n'a pas de provenance —
       on retire la clé plutôt que d'écrire `null`, pour qu'un compte neuf soit
       indiscernable d'un compte neuf. */
    try{
      if(S.coachMemoryMeta) localStorage.setItem(COACH_MEM_META_CLE,JSON.stringify(S.coachMemoryMeta));
      else localStorage.removeItem(COACH_MEM_META_CLE);
    }catch(e){}
    localStorage.setItem('ft4_exRp',JSON.stringify(S.exRestPref||{}));
    localStorage.setItem('ft4_exswaps',JSON.stringify(S.exSwaps||{}));
    localStorage.setItem('ft4_premium',S.premium?'1':'0');
    localStorage.setItem('ft4_premiumExp',S.premiumExpiry||'');
    localStorage.setItem('ft4_badges',JSON.stringify(S.badges||{}));
    localStorage.setItem('ft4_bday',S.bday||'');
    localStorage.setItem('ft4_lws',S.lastWeekSummary||'');
    localStorage.setItem('ft4_lms',S.lastMonthSummary||'');
    _ecrireCleNutrition('ft4_mealplan',JSON.stringify(S.mealPlan||null));   // NUT-SYNC-02 phase A : même rang, échec isolé (voir `_ecrireCleNutrition`)
  }catch(e){ _persistRepli(e, _rep); }
  /* ⭐ NUT-REF-HIST-02 (3B) — LE JOURNAL ICI, À SA PLACE D'AVANT (l'ordre des clés ne bouge pas : les séances, les records et la séance en
     cours passent toujours AVANT lui — la priorité d'écriture EST l'ordre), mais HORS du `try` commun : ni une clé qui a échoué plus tôt
     ne l'empêche d'être essayé, ni son propre échec n'interrompt les clés suivantes ou ne déclenche le repli des séances. */
  _ecrireSuppressionsLocal();   // NUT-SYNC-01 : le registre des suppressions AVANT le journal — si le journal est écrit, les suppressions qu'il suppose le sont aussi
  _ecrireJournalLocal();
  try{
    _ecrireCleNutrition('ft4_savedfoods',JSON.stringify(S.savedFoods||[]));      // NUT-SYNC-02 phase A : ces sept clés Nutrition gardent leur rang, leur échec est isolé
    _ecrireCleNutrition('ft4_hiddenfoods',JSON.stringify(S.hiddenFoods||[]));
    /* ⛔ L'ANCIEN POT EST TOUJOURS ÉCRIT, ET IL NE BOUGE PLUS : plus personne ne
       l'incrémente, mais le réécrire garde la valeur intacte pour un appareil resté sur
       l'ancienne version et pour la restauration. *On gèle une donnée, on ne l'efface pas.* */
    _ecrireCleNutrition('ft4_foodai',String(S.foodAiUses||0));
    _ecrireCleNutrition('ft4_foodai_label',String(S.foodLabelAiUses||0));
    _ecrireCleNutrition('ft4_foodai_meal', String(S.foodMealEstimateAiUses||0));
    _ecrireCleNutrition('ft4_foodai_bc',   String(S.foodBarcodeAiUses||0));
    localStorage.setItem('ft4_health',JSON.stringify(S.healthProfile||null));
    localStorage.setItem('ft4_bodystudy',JSON.stringify(S.bodyStudy||null));
    localStorage.setItem('ft4_bodystudies',JSON.stringify(S.bodyStudies||[]));
    localStorage.setItem('ft4_bodyscans',JSON.stringify(S.bodyScans||[]));
    localStorage.setItem('ft4_bloodtests',JSON.stringify(S.bloodTests||[]));
    localStorage.setItem('ft4_coachquiz',JSON.stringify(S.coachQuiz||null));
    localStorage.setItem('ft4_coachquizpro',JSON.stringify(S.coachQuizPro||null));
    localStorage.setItem('ft4_scaletype',S.scaleType||'');
    localStorage.setItem('ft4_email_verified',S.emailVerified?'1':'0');
    localStorage.setItem('ft4_diet',S.diet||'');
    localStorage.setItem('ft4_diet_restr',JSON.stringify(S.dietRestrictions||[]));
    localStorage.setItem('ft4_diet_notes',S.dietNotes||'');
    localStorage.setItem('ft4_a11y',S.a11y?'1':'0');
    localStorage.setItem('ft4_cb',S.colorblind||'');
    localStorage.setItem('ft4_lh',S.leftHand?'1':'0');
  }catch(e){ _persistRepli(e, _rep); }
  // Mise à jour en attente (app.js) : l'enregistrement ne la déclenche plus (D-170, lot M) — il met seulement le bandeau à jour (il peut paraître quand un verrou vient de se lever).
  // La mise à jour elle-même ne part que du choix « Mettre à jour » — voir `_majPeutSAppliquer`. Une seule décision, un seul endroit (R2).
  try{ if(typeof _majRefresh==='function')_majRefresh(); }catch(e){}
  _cloudSyncDebounced();
}

/* ⛔ LE REPLI QUOTA DES SÉANCES — DÉPLACÉ TEL QUEL hors de `persist()` (NUT-REF-HIST-02, 3B), pour que les DEUX phases de `persist()` l'appellent sans le recopier.
   Sa logique n'a pas bougé d'une ligne : stockage plein → les séances locales ramenées à 50 + `ft4_hist_tronque` (voir `_cloudSync`) + prs + wkt + message.
   Deux garanties de plus, et seulement elles :
     · UNE seule fois par appel de `persist()` (`rep.fait`) : un repli destructeur n'a pas à se rejouer parce que la 2ᵉ phase échoue aussi ;
     · il n'est JAMAIS appelé pour le journal alimentaire (`_ecrireJournalLocal` avale son propre échec) : une panne de la nutrition n'est pas une panne des séances.
   ⚠️ LIMITE ÉCRITE : il est toujours déclenché par une erreur de quota sur N'IMPORTE QUELLE autre clé (le navigateur ne dit pas laquelle) — comportement d'avant, hors du
   périmètre du journal. */
function _persistRepli(e, rep){
  if(e&&(e.name==='QuotaExceededError'||e.name==='NS_ERROR_DOM_QUOTA_REACHED'||e.code===22)){
    if(rep && rep.fait) return;
    if(rep) rep.fait=true;
    try{
      // Fallback : allège les sessions à 50 et réessaie les clés critiques
      // ⚠️ 02/08 : on POSE UN DRAPEAU. Sans lui, au redémarrage suivant l'app ne connaissait
      // plus que 50 séances, les renvoyait au serveur, et le cloud était écrasé par la version
      // tronquée — alors que le message ci-dessous promet l'inverse. Tant que ce drapeau est
      // levé, `_cloudSync` n'envoie PLUS les séances (règle d'or n°1 : zéro perte).
      /* ⛔ ARCH-04 (Séance V4, 22/11/2026) — LE DRAPEAU D'ABORD, ET SANS LUI ON NE TRONQUE PAS.
         L'ordre d'avant écrivait les 50 séances PUIS le drapeau. Or le stockage est plein : si c'est le drapeau (une toute petite clé) que le navigateur refuse, le
         disque porte 50 séances et RIEN ne le dit → au démarrage suivant l'app n'en connaît que 50, les renvoie au serveur, et le cloud est écrasé par la version
         tronquée (le défaut du 02/08, par une autre porte). Désormais : le drapeau s'écrit en premier ; s'il ne peut pas être enregistré, `ft4_sessions` n'est PAS
         touché (les séances restent entières sur le disque), la réduction n'a pas lieu et le drapeau mémoire n'est pas levé. Si c'est l'écriture des 50 séances qui échoue
         ensuite, le drapeau est resté levé alors que le disque est complet : c'est le côté sûr — `_cloudSync` n'envoie plus les séances (rien n'est écrasé), et seule une
         restauration (`setup.js`, « historique complet retrouvé ») le baisse. Pas de message de plus : « 50 dernières séances » ne se dit que quand c'est vrai. */
      let drapeau=false;
      try{ localStorage.setItem('ft4_hist_tronque','1'); S.histTronque=true; drapeau=true; }
      catch(eD){ try{console.warn('[FT persist] drapeau ft4_hist_tronque refusé : les séances ne sont PAS réduites',eD);}catch(_){} }
      if(drapeau) localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,50)));
      localStorage.setItem('ft4_prs',JSON.stringify(S.prs));
      _ftEcrire('ft4_wkt',JSON.stringify(S.wkt));
      if(drapeau&&typeof toast==='function')toast('⚠️ Stockage du téléphone plein — seules tes 50 dernières séances restent SUR LE TÉLÉPHONE. Ta sauvegarde en ligne est intacte et protégée : fais « Restaurer » dans Profil pour tout récupérer.','error');
    }catch(e2){}
  }else{
    // 🛡️ Audit 27/07 : une erreur NON-quota était 100 % silencieuse → au moins une trace console
    try{console.warn('[FT persist] échec de sauvegarde locale :',e);}catch(_){}
  }
}

// ─── UTILS ───────────────────────────────────────────────────
/* 🔢 LE LECTEUR DE NOMBRE TAPÉ PAR UN HUMAIN — UN SEUL PROPRIÉTAIRE (ft-v1057, R2)
   D'OÙ ÇA VIENT : **Eline**, la fille de Michel, dans la boîte à idées des testeurs —
   *« impossible de mettre la virgule pour les poids »*.

   ⛔⛔ MESURÉ, ET C'EST PIRE QUE « IMPOSSIBLE ». Dans un `<input type="number">`, taper
   `62,5` ne rend PAS une valeur vide : ça rend **`"625"`**. Le navigateur jette la virgule
   et garde les chiffres. Et `parseFloat('62,5')` rend **62**, pas 62,5.
   👉 Selon le clavier, la personne voit soit un refus (le cas d'Eline), soit
   ***62,5 kg enregistré en 625 kg***. Aucun message, aucune erreur, aucun test rouge.

   ⭐⭐ ET L'APP SAVAIT DÉJÀ FAIRE — à DIX endroits (`replace(',','.')`) : pour une phrase
   libre, pour un rapport de balance photographié, pour une réponse de Milo. **Jamais pour ce
   que la personne TAPE.** *Le mécanisme existait, posé d'un seul côté* — la famille de bugs
   la plus fréquente de ce projet, retrouvée sur le geste le plus banal qui soit.

   ⛔ POURQUOI UNE SEULE FONCTION (R2) : 20 champs décimaux liraient chacun leur nombre à leur
   façon, et le 21e oublierait la virgule. Une grandeur, un proprietaire, une lecture.
   ⚠️ Elle rend `NaN` sur ce qui n'est pas un nombre — c'est `parseFloat` qui décide, pas nous :
   les appelants ont déjà leurs garde-fous (`||0`, `>0`, bornes), on ne les double pas ici.
   ⚠️ Les espaces sont retirées d'abord : un « 1 500 » copié d'un tableur ne doit pas devenir
   un nombre à moitié lu. */
function numFR(v){
  if(v==null) return NaN;
  if(typeof v==='number') return v;
  return parseFloat(String(v).replace(/\s|\u00A0|\u202F/g,'').replace(',','.'));
}
const fmt=n=>Math.round(n*10)/10;
const bz=(kg,r)=>(!kg||!r||r<1)?0:(r===1?kg:fmt(kg/(1.0278-0.0278*Math.min(r,20))));
// ⚠️ LA DATE DU JOUR EST CELLE DU TÉLÉPHONE, JAMAIS CELLE DE GREENWICH (ft-v655).
// toISOString() renvoie la date UTC : en France (UTC+2 l'été), entre MINUIT et 2 H du matin
// il est encore « hier » à Greenwich → une séance finie à 00 h 30 était datée de la veille,
// et le check-in / le sommeil / les badges tombaient dans le mauvais jour. Bug SILENCIEUX :
// rien ne plante, la date est juste fausse. On décale de l'écart horaire local avant de couper.
// 🚫 Ne JAMAIS revenir à `new Date().toISOString()` pour obtenir un jour calendaire.
/* ⭐ `today(ts)` accepte un INSTANT optionnel (ft-v1017) — sans lui, `calcRecoveryDetail` ne
   pourrait pas se rejouer à une date passée, et l'historique du score de récup devrait
   recopier la règle « quel jour sommes-nous ? » ailleurs. Un seul propriétaire (R2), et
   l'argument est optionnel : tous les appels existants ne bougent pas d'un caractère.
   ⚠️ Le décalage se prend sur la date DEMANDÉE, pas sur aujourd'hui : l'heure d'été change
   dans l'année, et un `getTimezoneOffset()` pris maintenant décalerait les jours d'hiver
   d'une heure (famille « fuseaux horaires » de BUGS.md). */
const today=(ts)=>{const d=(ts==null)?new Date():new Date(ts);return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().split('T')[0];};

/* ═══ L'HISTORIQUE DE L'OBJECTIF — UN SEUL PROPRIÉTAIRE (25/08/2026, ft-v1010) ═══════════
   ⛔⛔ LE TROU QU'ON BOUCHE, ET IL ÉTAIT ÉCRIT DEPUIS 6 JOURS. Michel, le 19/08, à Milo :
   « As-tu vu que j'avais changé d'objectif ? » → « Non, je ne vois pas de changement d'objectif
   dans ce que j'ai sous la main. » Il a fallu qu'il écrive « j'étais en force max avant » pour
   que Milo réagisse.
   ⭐ MILO ÉTAIT HONNÊTE : mesuré dans son export du 25/08, `goal` valait `recomp` et la chaîne
   « force max » n'apparaissait NULLE PART ailleurs que dans la conversation elle-même. Aucun
   journal, rien dans le registre. L'app gardait la valeur du JOUR, jamais son histoire.
   C'est R8 dans sa forme la plus pure — un prompt ne compense jamais une donnée absente — donc
   le correctif est dans la DONNÉE, pas dans le prompt (R7 : le prompt est le dernier levier).
   ⛔ UN SEUL PROPRIÉTAIRE (R2) : plus personne n'écrit `S.goal` à la main pour un changement
   voulu par la personne. Deux écritures parallèles divergeraient — et c'est l'HISTORIQUE qui
   mentirait, ce qui est pire que pas d'historique du tout.
   ⛔ ON N'INVENTE AUCUN PASSÉ (R29) : les comptes existants démarrent avec un journal VIDE.
   Un objectif antérieur deviné ferait dire à Milo un fait FAUX sur la personne. */
const _GOAL_LOG_MAX = 20;   // borné : une mémoire, pas une archive (leçon du réservoir plein du 29/07)
function _goalSet(g, src){
  const avant = S.goal || '';
  if(!g) return false;
  S.goal = g;
  /* ⛔ L'INSCRIPTION N'EST PAS UN CHANGEMENT, c'est la PREMIÈRE déclaration. La journaliser
     fabriquerait un faux « passé de muscle à force » le jour de la création du compte, juste
     parce que `load()` pose « muscle » par défaut. */
  if(src === 'inscription' || !avant || avant === g) return false;
  S.goalLog = Array.isArray(S.goalLog) ? S.goalLog : [];
  S.goalLog.push({ date: today(), de: avant, vers: g, src: src || '' });
  if(S.goalLog.length > _GOAL_LOG_MAX) S.goalLog = S.goalLog.slice(-_GOAL_LOG_MAX);
  return true;
}
// Jour calendaire LOCAL d'un timestamp (même règle que today() : l'heure du téléphone, pas Greenwich).
// Sert aux replis « séance sans date » — un ts de 00 h 30 doit donner le jour d'aujourd'hui, pas la veille.
const dayOfTs=ts=>{const d=new Date(ts);return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().split('T')[0];};
const fmtD=d=>d?new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'}):'';

// ─── PROCHAINE SÉANCE ANNONCÉE — la règle « cette annonce tient-elle encore ? » (ft-v654) ───
// ⚠️ SOURCE DE VÉRITÉ UNIQUE (R2). L'Accueil ET le chat de Milo doivent répondre PAREIL :
// jusqu'à ft-v654 l'Accueil disait « séance prévue lundi, je m'en souviens » pendant que le
// chat n'avait jamais reçu l'info → Milo affirmait se souvenir de ce qu'il n'avait pas (R4a).
// PURE et SANS EFFET DE BORD : elle ne nettoie rien (c'est l'Accueil qui nettoie, lui seul écrit).
// Périmée = date passée, illisible, OU une séance déjà enregistrée le jour prévu ou après.
function plannedSession(){
  try{
    const np=S.nextPlanned;
    if(!np||!np.date)return null;
    const t=today();
    const days=Math.round((new Date(np.date+'T12:00:00')-new Date(t+'T12:00:00'))/864e5);
    if(isNaN(days)||days<0)return null;
    const sess=_seancesTrain().filter(s=>s.date);   // 🚶 sans les activités (`_estAutre`) : une marche n'honore pas une séance annoncée
    const lastDate=sess.length?sess.map(s=>s.date).sort().slice(-1)[0]:null;
    if(lastDate&&lastDate>=np.date)return null;   // annonce honorée : la séance a été faite
    return {date:np.date,label:String(np.label||''),days:days};
  }catch(e){return null;}
}

/* 📅 LA SÉANCE PRÉVUE QUI N'A PAS EU LIEU (ft-v1050)
   D'OÙ ÇA VIENT : la méthode de la coach de Michel, dans ses mots à lui — *« si elle est
   loupée elle est loupée. C'est pas grave, sur une semaine. Plutôt elle demande ce qui
   s'est passé — fatigue, travail, empêchement, ça peut arriver. »*
   ⭐⭐ SA RÉPONSE NOMME UN TROISIÈME COMPORTEMENT. Je cherchais entre *rattraper*
   (culpabilisant) et *ne rien dire* (indifférent) : elle faisait ni l'un ni l'autre, elle
   POSAIT UNE QUESTION — avec ses réponses déjà légitimées dans la question même.
   ⛔⛔ ET L'APP FAISAIT PIRE QUE « NE RIEN DIRE » : `plannedSession()` rend `null` dès que la
   date est passée, puis l'Accueil exécute `S.nextPlanned=null; persist()`. ***Elle effaçait
   la trace, en silence.*** Une annonce que la personne avait faite disparaissait sans qu'un
   mot soit dit — donc rien à quoi se raccrocher, et rien pour Milo (R5 : la donnée morte).
   ⛔ PURE ET SANS EFFET DE BORD, comme `plannedSession()` : elle ne nettoie rien, elle ne
   persiste rien. C'est l'Accueil qui écrit, lui seul — sinon deux propriétaires (R2).
   ⚠️ LA FENÊTRE EST BORNÉE À 14 JOURS, exprès. Quelqu'un qui rouvre l'app après un mois n'a
   pas besoin qu'on lui demande ce qui s'est passé un mardi qu'il ne se rappelle plus : la
   question serait sans réponse possible, donc sans intérêt — et elle sonnerait comme un
   reproche différé. Au-delà, l'annonce se nettoie sans rien demander (comme avant). */
const MISSED_FENETRE_JOURS = 14;
function seanceManquee(){
  try{
    const np=S.nextPlanned;
    if(!np||!np.date)return null;
    const t=today();
    const days=Math.round((new Date(t+'T12:00:00')-new Date(np.date+'T12:00:00'))/864e5);
    if(isNaN(days)||days<1)return null;                 // pas encore passée → ce n'est pas ce cas
    if(days>MISSED_FENETRE_JOURS)return null;           // trop vieux : on ne demande plus
    /* ⛔ « MANQUÉE » VEUT DIRE : AUCUNE SÉANCE LE JOUR PRÉVU NI DEPUIS. Si la personne s'est
       entraînée ce jour-là ou après, l'annonce est honorée — c'est exactement la règle que
       `plannedSession()` applique déjà, et elle ne doit exister qu'à un seul endroit (R2). */
    const sess=_seancesTrain().filter(s=>s&&s.date);   // 🚶 sans les activités (`_estAutre`)
    const lastDate=sess.length?sess.map(s=>s.date).sort().slice(-1)[0]:null;
    if(lastDate&&lastDate>=np.date)return null;
    /* ⛔ ON NE REDEMANDE JAMAIS DEUX FOIS POUR LA MÊME DATE. Une question qu'on ne peut pas
       faire taire devient une notification (R24) — et répétée, elle devient un reproche. */
    if((S.missedLog||[]).some(m=>m&&m.date===np.date))return null;
    return {date:np.date,label:String(np.label||''),days:days};
  }catch(e){return null;}
}
/* ⛔ LES RAISONS SONT UNE LISTE FERMÉE, ET C'EST VOLONTAIRE. Elles reprennent MOT POUR MOT
   celles que Michel a citées — *« fatigue, travail, empêchement »* — plus deux qu'il a
   nommées autrement : *« ça peut arriver »* (aucune raison à donner) et le corps.
   ⭐ Chacune est déjà LÉGITIME dans son libellé : la question ne demande pas de se justifier,
   elle propose des réponses qui sont toutes acceptables. C'est ce qui fait la différence entre
   « qu'est-ce qui s'est passé ? » et un interrogatoire (`docs/BUGS-DE-PHILOSOPHIE.md`).
   ⛔ AUCUNE N'EST « JE N'AVAIS PAS ENVIE » présentée comme un défaut : `flemme` est écrite
   *« pas la tête à ça »*, parce que c'est une raison comme une autre (P13 — adapter, jamais
   juger). Et `null` reste possible : fermer la carte sans répondre est une réponse.
   ⚠️ LES LIBELLÉS SONT COURTS PARCE QUE LA PASTILLE EST ÉTROITE — mesuré, pas estimé : à 5
   pastilles sur 390 px il reste ~47 px chacune, et `.ck-opt-l` est en `nowrap`. Mon 1ᵉʳ jet
   écrivait « Pas la tête », qui DÉBORDAIT par-dessus le bord de sa pastille — invisible dans
   le texte rendu, visible sur la capture. Un témoin mesure le débordement (scrollWidth). */
const MISSED_RAISONS=[
  {id:'fatigue',   emo:'😴', mot:'Fatigue',  phrase:'trop fatigué'},
  {id:'boulot',    emo:'💼', mot:'Boulot',   phrase:'le travail'},
  {id:'empeche',   emo:'📅', mot:'Empêché',  phrase:'un empêchement'},
  {id:'corps',     emo:'🤕', mot:'Douleur',  phrase:'une douleur ou une gêne'},
  {id:'flemme',    emo:'🤷', mot:'Flemme',   phrase:'la flemme'}
];
function missedRaisonPhrase(id){
  const r=MISSED_RAISONS.find(x=>x.id===id);
  return r?r.phrase:'';
}

// ─── NUTRITION CALCULATIONS ──────────────────────────────────
//
// ═══════════════════════════════════════════════════════════════════════════════════
// LE MÉTABOLISME DE BASE — deux formules, et on DIT laquelle on emploie (11/08/2026)
// ═══════════════════════════════════════════════════════════════════════════════════
// D'OÙ ÇA VIENT. Michel, après une nuit passée à chercher des sources sur les calories :
// « on tient compte dans l'appli de la valeur de base du métabolisme de la balance ? »
// Réponse honnête : NON. Le métabolisme lu sur sa balance à impédance était stocké,
// affiché dans le Bilan corporel, envoyé à Milo… et n'entrait dans AUCUN calcul.
// Une donnée gardée et jamais exploitée — exactement ce que R5 demande de chercher.
//
// ⚠️ POURQUOI ÇA COMPTE, et ce n'est pas un détail d'expert : Mifflin-St Jeor ne connaît
// que le POIDS TOTAL. Il traite 84 kg de muscle comme 84 kg de gras. Sur quelqu'un de
// musclé il SOUS-ESTIME — mesuré sur un gabarit 84 kg / 178 cm / 45 ans à 15 % de masse
// grasse : 1732 contre 1912, soit ~180 kcal PAR JOUR. Et le métabolisme de base pèse
//   ⚠️⚠️ CE GABARIT EST UN MANNEQUIN DE CALCUL, PAS MICHEL. C'est un jeu de valeurs rondes
//   choisi pour que l'écart entre les deux formules soit refaisable à la main par n'importe
//   qui. Michel n'a PAS 45 ans, et son âge ne doit jamais se lire ici : il vit dans `S.age`,
//   saisi dans son profil. Le 12/08/2026 j'ai fait exactement cette confusion en lui donnant
//   un conseil d'entraînement « à 45 ans » — il a dû me corriger (il en a 48). Un chiffre
//   d'exemple posé à côté d'un vrai calcul finit toujours par être pris pour une donnée.
// 60-70 % de la dépense totale : c'est le seul endroit où on peut gagner en précision
// sans montre, sans ceinture et sans API.
//
// ⚠️ ON N'AVALE PAS LE CHIFFRE DE LA BALANCE. Il sort d'une boîte noire propre au
// fabricant, invérifiable. On utilise à la place **KATCH-McARDLE** — formule publiée,
// citable, qu'on peut poser sur une table : BMR = 370 + 21,6 × masse maigre (kg).
// C'est le standard de sa question de la nuit : « scientifiquement prouvé ET prouvable ».
// La masse maigre, elle, on l'a déjà : la balance la donne, et l'app la complète toute
// seule depuis la correction du 30/07 (retour Eline).
//
// ⚠️⚠️ ET ON SE TAIT DÈS QUE LA MESURE N'EST PLUS « LA SIENNE D'AUJOURD'HUI » (R29) :
//   · plus de 90 jours → on retombe sur Mifflin. Une composition corporelle du printemps
//     n'est pas la sienne en août, et un chiffre faux présenté comme précis est pire
//     qu'un chiffre approximatif présenté comme tel ;
//   · plus de 5 % d'écart entre le poids du bilan et le poids d'aujourd'hui → Mifflin
//     aussi. On ne sait PAS si les 4 kg pris sont du muscle ou du gras ; extrapoler
//     reviendrait à inventer la seule chose qu'on cherchait à mesurer.
// Dans les deux cas l'app le DIT (voir `bmrMethode`), elle ne bascule jamais en silence.
const BMR_LM_JOURS = 90;     // fraîcheur maximale d'un bilan corporel pour servir au calcul
const BMR_LM_ECART = 0.05;   // écart de poids toléré entre le bilan et aujourd'hui (5 %)

/** La mesure de composition corporelle la PLUS RÉCENTE, d'où qu'elle vienne — ou `null`.
 *  Deux sources possibles (bilan de balance, ou une pesée où le % de gras a été noté) :
 *  on prend la plus récente des deux, jamais deux fois la même information (R2). */
function leanMassRecente(){
  const cand=[];
  (S.bodyScans||[]).forEach(sc=>{
    if(!sc||!sc.date)return;
    const lm=Number(sc.leanMass);
    /* 🏷️ `nature` DIT COMMENT CE CHIFFRE EXISTE — il ne suffit pas de transporter la valeur.
       `lmDeduite` est posé par tracking.js quand la masse maigre n'était PAS lisible sur le
       rapport et a été retrouvée par soustraction (poids − masse grasse, ft-v978). Sans ce
       transport, la nuance reste dans la donnée et n'atteint jamais Milo — R4 exactement. */
    if(isFinite(lm)&&lm>0)cand.push({date:sc.date,lm:lm,poids:Number(sc.weight)||null,
      src:'bilan corporel',nature:sc.lmDeduite?'deduite':'lue'});
  });
  (S.weightLog||[]).forEach(w=>{
    if(!w||!w.date)return;
    /* ⛔⛔ LA CLÉ EST `kg`, PAS `bw` (corrigé ft-v981) — et le test le disait faux depuis
       toujours. **Tous** les producteurs écrivent `kg` (tracking.js 421 · 668 · 729 · 938 ·
       1504), aucun n'écrit `bw` : cette branche ne s'est donc JAMAIS exécutée en production.
       ⚠️ Ce n'était pas un chiffre faux, c'était un meilleur calcul jamais activé : qui note
       son poids ET son % de gras restait sur Mifflin au lieu de Katch, sans que rien ne le
       signale. *Une donnée morte ne plante pas — elle appauvrit en silence* (R5).
       ⚠️ ET LA FIXTURE DU TEST ÉCRIVAIT `bw`, donc le témoin était vert sur une forme de
       donnée que l'app ne produit pas. **La fixture a été corrigée AVANT le code, et elle a
       rougi** — c'est ce rouge qui prouve le bug, pas ma lecture.
       ⚠️ On garde `bw` en REPLI : une sauvegarde cloud ancienne peut en porter, et perdre une
       mesure en corrigeant un bug serait un mauvais échange. */
    const bf=Number(w.bf), bw=Number(w.kg!=null?w.kg:w.bw);
    if(!(isFinite(bf)&&bf>0&&bf<=70&&isFinite(bw)&&bw>0))return;
    /* 🏷️ `nature:'saisie'` — sur ce chemin le % de gras a été TAPÉ AU CLAVIER par la personne.
       C'est le maillon le plus faible des trois, et c'est justement celui qui ressemblait le
       plus à une mesure d'appareil dans le prompt (« MASSE MAIGRE MESURÉE … pesée du … »). */
    cand.push({date:w.date,lm:Math.round(bw*(1-bf/100)*10)/10,poids:bw,src:'pesée',nature:'saisie'});
  });
  if(!cand.length)return null;
  cand.sort((a,b)=>b.date.localeCompare(a.date));
  return cand[0];
}

/** Le métabolisme de base AVEC sa provenance — pour que l'app puisse l'AFFICHER.
 *  `methode` vaut 'katch' ou 'mifflin' ; `raison` dit pourquoi quand on n'a pas pris Katch. */
/* ⚧ LE SEXE A UN SEUL PROPRIÉTAIRE (31/08→01/09/2026) — DEUX CONVENTIONS OPPOSÉES COEXISTAIENT
   Le BMR demandait `gender==='H'` (donc *tout ce qui n'est pas 'H'* était traité en FEMME) et le
   plancher calories demandait `gender==='F'` (donc *tout ce qui n'est pas 'F'* était traité en
   HOMME). Tant que la valeur vaut 'H' ou 'F' les deux tombent d'accord ; **dès qu'elle vaut autre
   chose, elles se contredisent**.
   ⛔⛔ ET CE N'EST PAS THÉORIQUE — le chemin est la RESTAURATION (`setup.js`), qui écrivait
   `S.gender = d.gender` **sans aucune garde**. Mesuré sur un profil de 60 kg / 165 cm / 40 ans :

     sexe stocké   TDEE   plancher   Mifflin voit   plancher voit
     "H"           1723   1500       homme          homme          ✅
     "F"           1524   1200       femme          femme          ✅
     "Homme"       1524   1500       FEMME          HOMME          ❌
     "M" · "" · absent : idem ❌

   *La personne est **calculée** en femme et **protégée** en homme.* Et « Homme » est exactement ce
   qu'un fichier de sauvegarde d'une autre source peut contenir.
   ⚠️ LE DÉFAUT PAR DÉFAUT N'EST PAS UN CHOIX NOUVEAU : `load()` écrit déjà `…||'H'` quand la clé
   est absente. Le bug n'était pas d'avoir un défaut, c'est que **deux lecteurs sur trois ne le
   suivaient pas**. On ne tranche donc rien ici — on fait gagner la règle qui existait déjà.
   ⚠️ ET C'EST LE PLUS PROTECTEUR DES DEUX (R29) : le plancher homme (1500) est plus haut que le
   plancher femme (1200), donc un sexe inconnu ne peut pas produire une cible trop basse. */
function sexeAthlete(){ return S.gender==='F' ? 'F' : 'H'; }

/* ═══ 🛡️ « A-T-ON DE QUOI CALCULER ? » — UN SEUL PROPRIÉTAIRE (21/09/2026) ═══════════════
   ⛔⛔ CE QUI L'A DÉCLENCHÉ EST MESURÉ DANS L'APP SERVIE, PAS DÉDUIT D'UN ÉCRAN. Sur un
   compte neuf : `bmrDetail` rend 0 → `calcTDEE` rend 0 → `autoKcal` rend **1 500** → l'onglet
   Nutrition affiche « CIBLE 1 500 KCAL » et « TDEE 0 ». Avec le poids seul :
   **1 500 kcal · 189 g P · 77 g L · 13 g G**, un plan parfaitement crédible bâti sur un
   métabolisme que personne n'a calculé.
   👉 ***Le 1 500 n'est PAS une valeur en dur : c'est `PLANCHER_KCAL.H`, le garde-fou de
   ft-v918.*** Il a été écrit pour empêcher l'app de PRESCRIRE une cible qu'elle signalerait
   elle-même comme dangereuse — c'est-à-dire comme **borne basse d'un vrai calcul**. Le défaut
   est qu'en l'absence de calcul, la borne devient le **résultat**. ⛔ On n'y touche donc pas
   d'un chiffre : on l'empêche seulement de s'appliquer à un calcul qui n'a pas eu lieu.

   ⭐⭐ ET LA RÈGLE ÉTAIT ÉCRITE QUATRE FOIS DANS LE CODE SERVI — `bmrDetail` ici,
   `hasProfile` dans `renderFoodJournal`, et deux gardes dans `app.js` (`_resteDuJour`,
   `generateMealPlan`). *Une information a un propriétaire* (**R2**) : c'est exactement
   pourquoi le journal alimentaire savait se taire pendant que l'onglet Nutrition affichait
   une cible. Les quatre lisent désormais cette fonction.

   ⚠️ ELLE EST STRICTE SUR LES NOMBRES, ET C'EST UN DÉFAUT MESURÉ QUI L'EXIGE : avec
   `S.bw='abc'`, l'ancien test `!S.bw` passait (une chaîne non vide est *truthy*) et les trois
   macros sortaient à **`NaN`**. *Un test d'existence ne dit rien de la calculabilité.*
   ⛔ Et elle rend les champs MANQUANTS, pas un booléen : l'écran doit pouvoir dire lesquels
   sans réécrire la règle une cinquième fois. */
const PROFIL_CALORIQUE=[['bw','ton poids'],['height','ta taille'],['age','ton âge']];
/* ⛔ B1 (24/09/2026) : le TDEE exige en plus un niveau d'activité CHOISI. Le BMR, lui, n'en a
   pas besoin — `bmrDetail` garde donc sa propre liste (celle ci-dessus), le reste lit celle-ci. */
function profilBmrManquants(){
  return PROFIL_CALORIQUE.filter(c=>_nbUtil(S[c[0]])==null).map(c=>c[1]);
}
function _nbUtil(v){ const n=(typeof v==='string')?parseFloat(v.replace(',','.')):+v;
                     return (isFinite(n)&&n>0)?n:null; }
function profilCaloriqueManquants(){
  const m=profilBmrManquants();
  if(_activiteValide(S.activityLevel)==null) m.push('ton niveau d\'activité');
  return m;
}
/* « ton poids, ta taille et ton âge » — la mise en phrase vit avec la liste, sinon chaque
   écran réinvente la sienne et elles finissent par ne plus nommer les mêmes champs. */
function _etManquants(l){
  const a=(l||[]).slice();
  if(!a.length) return '';
  return a.length===1?a[0]:(a.slice(0,-1).join(', ')+' et '+a[a.length-1]);
}
/* ⛔ COMMENT S'ÉCRIT UN NOMBRE QU'ON N'A PAS : « — », et nulle part ailleurs. Sans un
   propriétaire, chaque case choisit son signe (0, vide, « n/a »…) et l'écran finit par dire
   trois choses différentes de la même absence. `index.html` porte déjà ce tiret comme valeur
   par défaut de `nu-bmr` et `nu-tdee` — on ne fait que cesser de l'écraser (R13). */
function _nbAff(v){ return (v==null||!isFinite(v))?'—':(+v).toLocaleString('fr-FR'); }

function bmrDetail(){
  if(profilBmrManquants().length) return {kcal:0,methode:null,raison:'profil incomplet'};
  const base=10*S.bw+6.25*S.height-5*S.age;
  const mifflin=Math.round(sexeAthlete()==='H'?base+5:base-161);
  const fin=v=>S.smoker?Math.round(v*1.07):v;   // le +7 % fumeur est un effet du tabac sur le
                                                // métabolisme, pas un correctif de formule :
                                                // il s'applique donc AUX DEUX, sinon arrêter de
                                                // fumer ferait « sauter » 100 kcal en changeant
                                                // simplement de source de mesure.
  const lm=leanMassRecente();
  if(!lm) return {kcal:fin(mifflin),methode:'mifflin',raison:'aucune mesure de composition corporelle',mifflin:fin(mifflin)};
  const jours=Math.round((new Date(today()+'T12:00:00')-new Date(lm.date+'T12:00:00'))/864e5);
  if(!(jours>=0&&jours<=BMR_LM_JOURS))
    return {kcal:fin(mifflin),methode:'mifflin',raison:'dernier bilan trop ancien ('+(isNaN(jours)?'?':jours)+' j)',mifflin:fin(mifflin),lm:lm};
  if(lm.poids&&S.bw&&Math.abs(S.bw-lm.poids)/lm.poids>BMR_LM_ECART)
    return {kcal:fin(mifflin),methode:'mifflin',raison:'ton poids a changé de plus de 5 % depuis ce bilan',mifflin:fin(mifflin),lm:lm};
  const katch=Math.round(370+21.6*lm.lm);
  return {kcal:fin(katch),methode:'katch',raison:'',mifflin:fin(mifflin),lm:lm,jours:jours};
}

function calcBMR(){ return bmrDetail().kcal; }
const _TRAVAIL_VALIDES=['bureau','debout','actif','physique'];
function calcWorkExtra(){return{bureau:0,debout:200,actif:325,physique:450}[S.workType]||0;}
// AUTRE SPORT déclaré (profil vivant, « vélo/course/foot… ») → la dépense DESCEND dans le chiffre
// (audit 30/07, R4 : l'aide promettait « change tes calories » alors que rien ne bougeait).
// +150 kcal/j : moyenne prudente d'une pratique loisir (~2-3 fois/sem), soit une DEMI-marche du
// multiplicateur d'activité (~310 kcal). ⚠️ PAS de double comptage : à « Actif (5-6j) » ou
// « Très actif » (≥ 1.725), les jours d'entraînement déclarés couvrent déjà l'autre sport → +0.
// La RÉCUPÉRATION, elle, ne reçoit AUCUN malus aveugle : l'app ne sait pas QUAND la personne
// pratique — inventer une fatigue permanente serait faire semblant de savoir (Principe 18, R29).
// C'est Milo qui en tient compte dans ses conseils (il reçoit l'info dans son contexte).
function calcSportExtra(){
  const os=S.coachQuiz&&S.coachQuiz.answers&&S.coachQuiz.answers.othersport;
  if(!os||os==='aucun')return 0;
  /* B1 : sans activité choisie, pas de TDEE — donc rien à ajouter, et surtout pas « comme si
     c'était 1,55 ». La règle des niveaux choisis est inchangée. */
  const a=_activiteValide(S.activityLevel);
  if(a==null) return 0;
  return a>=1.725?0:150;
}
/* 🚶 LE 4ᵉ TERME : LE SURPLUS DE PAS (30/08/2026, ft-v1070).
   ⛔⛔ CE N'EST PAS « LES PAS DU JOUR », ET LA DISTINCTION EST TOUTE LA DÉCISION. Le
   multiplicateur `activityLevel` contient déjà la marche d'une journée ORDINAIRE — y ajouter le
   total des pas la facturerait deux fois, exactement comme la séance avant ft-v949. Seul entre
   ici ce qui DÉPASSE sa propre base : une randonnée, un déménagement, une journée de visite.
   ⛔ Et ça vaut 0 tant que l'app n'a pas 7 jours de mesures — pas de base, pas de surplus (R29).
   Le calcul, les bornes et le pourquoi vivent dans `_pasEcart` (tracking.js), propriétaire
   unique : le TDEE, l'écran et Milo lisent tous cette fonction (R2). */
function calcPasExtra(refTs){
  try{
    if(typeof _pasEcart!=='function')return 0;    // tracking.js pas encore chargé
    const e=_pasEcart(refTs);
    return (e&&e.kcal>0)?e.kcal:0;
  }catch(e){ return 0; }
}
/* ═══ 📏 LE JOURNAL DES MENSURATIONS — un seul propriétaire de l'écriture (ft-v1129) ═══════
   ⛔⛔ CE QUI L'A DÉCLENCHÉ EST UNE PERTE DE DONNÉES, REPRODUITE AVANT D'ÊTRE CORRIGÉE.
   Michel : *« je viens de rentrer une valeur et juste après ma pesée, ma mesure n'a pas été
   enregistrée »*. Mesuré dans un vrai navigateur sur `saveBodyFat` : taper **le cou SEUL** ou
   **la taille SEULE** rendait *« Entre un % ou tes mesures »* et **jetait les centimètres
   tapés**. La cause tient à l'ORDRE : le `return` qui refuse un % invalide était **AVANT** les
   lignes `S.neck=nk`.
   👉 ***Les centimètres n'étaient enregistrés qu'en effet de bord d'un % réussi*** — donc une
   saisie partielle (la moitié d'une mesure, un aller-retour vers la pesée) disparaissait en
   silence. C'est la **règle d'or #3** appliquée à autre chose qu'une séance : *ce que la
   personne a tapé ne se perd pas parce qu'un CALCUL n'a pas abouti.*
   ⭐ D'où cette fonction : **enregistrer une mensuration ne dépend plus de rien**. Le % de
   masse grasse redevient ce qu'il aurait toujours dû être — une CONSÉQUENCE, pas une
   condition. */
function mensAjouter(k,v,src){
  const def=(typeof MENS_PAR_CLE!=='undefined')?MENS_PAR_CLE[k]:null;
  if(!def) return false;
  const n=+v;
  /* ⛔ On refuse l'IMPOSSIBLE, jamais l'inhabituel : les bornes viennent de `MENS_DEFS`,
     par mesure. Une valeur hors bornes n'est pas enregistrée — et l'appelant le sait. */
  if(!isFinite(n)||n<def.min||n>def.max) return false;
  if(!Array.isArray(S.mensLog)) S.mensLog=[];
  const d=today(), val=Math.round(n*10)/10;
  /* ⭐ UNE MESURE PAR ZONE ET PAR JOUR : se remesurer le même jour CORRIGE, ça n'empile pas.
     *Deux valeurs du même tour de taille le même jour ne sont pas une tendance, c'est une
     hésitation* — et le graphique en ferait un pic. */
  const i=S.mensLog.findIndex(e=>e&&e.d===d&&e.k===k);
  const entree={d:d,k:k,v:val,s:src||'manuel'};
  if(i>=0) S.mensLog[i]=entree; else S.mensLog.unshift(entree);
  S.mensLog.sort((a,b)=>String(b.d).localeCompare(String(a.d)));
  if(S.mensLog.length>4000) S.mensLog.length=4000;
  /* ⭐⭐ LA VALEUR COURANTE RESTE OÙ ELLE EST (décision du 03/09, `NUTRITION-MOTEUR-TENDANCE`
     §10) : `S.neck`/`S.waist`/`S.hip` sont déjà lues par la composition corporelle, le profil
     et Milo. *Le journal s'AJOUTE, il ne déménage rien* — déplacer la valeur courante
     obligerait à retoucher tous ses lecteurs pour un gain nul. */
  if(def.bf) S[def.bf]=val;
  return true;
}
/* La dernière valeur connue d'une mensuration, ou null. ⛔ `null`, jamais 0 : *« je ne sais
   pas » et « zéro centimètre » ne se lisent pas pareil* (R29). */
function mensDerniere(k){
  const l=(S.mensLog||[]).filter(e=>e&&e.k===k)
    .sort((a,b)=>String(b.d).localeCompare(String(a.d)));
  return l.length?l[0].v:null;
}
/* ⛔⛔ `null`, JAMAIS UN NOMBRE, QUAND ON NE SAIT PAS — et la mesure dit pourquoi ça compte.
   L'addition ci-dessous a **quatre** termes, et trois d'entre eux ne dépendent pas du
   métabolisme de base. Mesuré sur un profil parfaitement vide avec un métier « physique » :
   `0 × 1.55 + 450 + 0 + 0` = ***TDEE 450***. 👉 *C'est pire qu'un zéro : un zéro a l'air
   cassé, 450 a l'air d'une dépense.* La maison écrit déjà `null` et jamais `0` partout où la
   réponse est « je ne sais pas » (`mensDerniere`, `bfDerniere`) — **R29**. */
function calcTDEE(refTs){
  if(profilCaloriqueManquants().length) return null;
  return Math.round(calcBMR()*S.activityLevel+calcWorkExtra()+calcSportExtra()+calcPasExtra(refTs));
}

/* 🏋️ LE NIVEAU D'ACTIVITÉ CONTIENT DÉJÀ L'ENTRAÎNEMENT — et il ne se mettait JAMAIS à jour
   (21/08/2026). Michel : « bon la nutrition lol ? ».
   ⭐⭐ J'AI D'ABORD ANNONCÉ L'INVERSE, ET LE CODE M'A CONTREDIT. Je lui ai dit « la nutrition
   ignore complètement l'entraînement ». C'est FAUX : l'écran Nutrition affichait déjà
   « Total = dépense + séance ». Le vrai défaut est le contraire — cette addition COMPTE LA
   SÉANCE DEUX FOIS. Le multiplicateur s'appelle littéralement « Modéré (3-4j) » : les 3-4
   séances par semaine sont DÉJÀ dedans, lissées sur la semaine. Y rajouter la séance du jour
   la facture une seconde fois. *Une vérification a retourné le diagnostic — c'est exactement
   pour ça que R28 existe : on ne code pas sur une limite qu'on n'a pas ouverte.*
   ⚠️⚠️ ET LE DÉFAUT DE FOND EST AILLEURS, IL EST PLUS GRAVE : `applyFreqContext` (tracking.js)
   demande à la personne « tu t'entraînes plutôt 5 fois maintenant, on met à jour ? », elle
   répond OUI… et ça n'écrit que `coachQuiz.answers.freq`. **`S.activityLevel` ne bouge pas.**
   Donc le TDEE, les macros et l'anneau restent calés sur une fréquence que la personne a
   elle-même corrigée. C'est **R4 dans sa forme la plus pure** : l'info est collectée, validée
   par la personne, stockée — et n'atteint jamais le calcul qui en a besoin. Doublé de **R2** :
   deux déclarations du MÊME fait (`coachQuiz.answers.freq` et `S.activityLevel`) qui peuvent
   diverger sans que rien ne le signale.
   ⛔ ON PROPOSE, ON N'APPLIQUE JAMAIS TOUT SEUL. Changer une cible calorique dans le dos de la
   personne est typiquement « l'erreur qui la touche » (**R29**) : on montre les chiffres, elle
   tranche. Même règle que `manualKcal`, qu'on ne relève jamais en douce. */
const _ACT_PAR_FREQ={'1':1.375,'3':1.55,'4':1.55,'5':1.725};
const ACT_LABELS={1.2:'Sédentaire',1.375:'Léger (1-2j)',1.55:'Modéré (3-4j)',1.725:'Actif (5-6j)',1.9:'Très actif'};   // 1.2 ajouté (D-021 : Milo et la carte nomment le niveau)
function ecartNiveauActivite(){
  try{
    // R2/R13 : on RÉUTILISE le comptage du détecteur de fréquence (tracking.js) au lieu d'en
    // écrire un second. Deux comptages de séances finiraient par ne plus dire la même chose.
    if(typeof _weeklyCounts!=='function'||typeof _freqBucketOf!=='function')return null;
    const wk=_weeklyCounts(4);
    if(wk.filter(c=>c>0).length<3)return null;      // pas assez d'historique pour juger (même seuil)
    /* ⚠️ LA COHÉRENCE AVANT LA RÉACTIVITÉ (R12) : il faut le MÊME rythme sur au moins 3 des 4
       semaines. Une semaine chargée, une coupure, des vacances ne doivent pas déplacer une
       cible calorique — sinon on change ce que la personne mange sur du bruit. */
    const cnt={};
    wk.forEach(c=>{ const b=_freqBucketOf(c); cnt[b]=(cnt[b]||0)+1; });
    const bucket=Object.keys(cnt).find(b=>cnt[b]>=3);
    const suggere=bucket?_ACT_PAR_FREQ[bucket]:null;
    if(!suggere)return null;
    /* B1 : sans niveau choisi, il n'y a pas d'« actuel » à comparer — on ne propose pas de
       « passer de Modéré à… » quelqu'un qui n'a jamais été Modéré. */
    const actuel=_activiteValide(S.activityLevel);
    if(actuel==null)return null;
    /* D-021 : un 1,55 à confirmer a SA carte (confirmer / modifier) — pas deux cartes en concurrence. */
    if(etatActivite()==='a_confirmer')return null;
    /* ⛔ « Très actif » (1.9) ne se redescend PAS sur un simple comptage de séances : c'est un
       profil (double séance, métier physique, sport à côté) que le nombre de séances de
       musculation ne mesure pas. On ne devine pas ce qu'on ne sait pas (R29). */
    if(actuel>=1.9||suggere===actuel)return null;
    /* ⛔ ANTI-HARCÈLEMENT : on ne repropose pas un niveau déjà REFUSÉ. Une carte qui revient
       après un « Garder » se lit comme une insistance, et un garde-fou qui insiste finit
       ignoré ou désactivé (R19/R24). Même mécanique que `registre.ctxFreq`. */
    const cx=S.registre&&S.registre.ctxAct;
    if(cx&&cx.result==='kept'&&+cx.niveau===suggere)return null;
    const moy=wk.reduce((a,b)=>a+b,0)/wk.length;
    return {actuel, suggere, moy:Math.round(moy*10)/10, semaines:wk,
            labelActuel:ACT_LABELS[actuel]||String(actuel), labelSuggere:ACT_LABELS[suggere]};
  }catch(e){ return null; }
}
/* Combien la bascule changerait la CIBLE — calculé, jamais annoncé au doigt mouillé : la
   personne décide sur ce chiffre, donc il doit être le vrai. */
function ecartNiveauKcal(ec){
  try{
    if(!ec)return 0;
    const av=autoKcal(S.nutritionPhase);
    const gard=S.activityLevel; S.activityLevel=ec.suggere;
    const ap=autoKcal(S.nutritionPhase);
    S.activityLevel=gard;                          // ⛔ on REMET, toujours : on simule, on n'applique pas
    /* ⛔ Sans cible calculable, l'écart n'existe pas — et `null - null` rendrait un 0 qui se
       lirait « bascule sans effet » au lieu de « on ne peut pas le dire » (R29). */
    if(av==null||ap==null) return 0;
    return ap-av;
  }catch(e){ try{ S.activityLevel=(ec&&ec.actuel)||S.activityLevel; }catch(e2){} return 0; }
}

// ── Régime alimentaire + restrictions (végé, halal, allergies…) ──
const DIET_LABELS={omnivore:'Omnivore',vegetarien:'Végétarien',vegan:'Végan',pescetarien:'Pescétarien'};
const DIET_RESTR_LABELS={halal:'Halal',casher:'Casher',sansporc:'Sans porc',sansboeuf:'Sans bœuf / viande rouge',sansalcool:'Sans alcool',sanslactose:'Sans lactose',sansgluten:'Sans gluten'};
// Résumé lisible du régime pour l'IA (plan de repas + Milo). Vide si rien de renseigné.
function dietSummary(){
  const parts=[];
  if(S.diet&&DIET_LABELS[S.diet])parts.push(DIET_LABELS[S.diet]);
  const rs=(S.dietRestrictions||[]).map(r=>DIET_RESTR_LABELS[r]||r).filter(Boolean);
  if(rs.length)parts.push(rs.join(', '));
  const n=(S.dietNotes||'').trim();
  if(n)parts.push('à éviter: '+n);
  return parts.join(' · ');
}

/* ⭐ `ts` optionnel (ft-v1017) : permet de rejouer la phase de cycle à une date passée, pour
   l'historique du score de récup. Aucun appel existant ne change. */
function getMensCyclePhase(ts){
  if(S.gender!=='F')return null;
  const hormonalContra=['pill-combo','pill-prog','implant','iud-hormonal'];
  if(hormonalContra.includes(S.contraception||'')){
    return{hormonal:true,phase:'Contraception hormonale',day:null,dur:null,icon:'💊',color:'var(--t2)',perf:null,
      nutrition:'Avec une contraception hormonale, les phases naturelles du cycle sont modifiées. Maintiens une alimentation équilibrée et écoute ton corps au quotidien.',
      training:'Les fluctuations hormonales liées au cycle naturel sont atténuées. Entraîne-toi selon ta forme du jour.'};
  }
  if(!S.mensCycleStart)return null;
  const elapsed=Math.floor(((ts==null?new Date():new Date(ts))-new Date(S.mensCycleStart+'T12:00:00'))/864e5);
  if(elapsed<0)return null;
  const dur=S.mensCycleDur||28;
  const day=(elapsed%dur)+1;
  const ovDay=Math.max(10,dur-14);
  const copper=S.contraception==='iud-copper';
  const copperNote=copper?' (Règles potentiellement plus abondantes avec DIU cuivre)':'';
  if(day<=5) return{phase:'Menstruation',day,dur,ovDay,icon:'🔴',color:'var(--red)',perf:'low',
    nutrition:'Privilégie le fer (viande rouge, légumineuses), magnésium et oméga-3 anti-inflammatoires. Réduis légèrement les glucides.'+copperNote,
    training:'Repos actif ou séances légères. Yoga, marche, mobilité. Évite les charges maximales et le surentraînement.'};
  if(day<ovDay) return{phase:'Folliculaire',day,dur,ovDay,icon:'🌱',color:'var(--green)',perf:'rising',
    nutrition:'Phase anabolique optimale. Augmente glucides complexes et protéines pour soutenir la progression musculaire.',
    training:'Période idéale pour les records et la progression. Corps en phase anabolique, récupération accélérée — pousse les charges.'};
  if(day<=ovDay+2) return{phase:'Ovulation',day,dur,ovDay,icon:'⚡',color:'var(--gold)',perf:'peak',
    nutrition:'Pic de performance. Maintiens les macros habituelles. Hydratation renforcée (+0.5L/j).',
    training:'Énergie et force au maximum. Séances intensives recommandées — c\'est le meilleur moment pour tenter des PRs.'};
  return{phase:'Lutéale',day,dur,ovDay,icon:'🌙',color:'var(--purp)',perf:'declining',
    nutrition:'+150 kcal/j appliqués automatiquement. Augmente protéines et magnésium pour réduire les symptômes prémenstruels.',
    training:'Fatigue accrue est normale. Privilégie volume modéré, exercices familiers et bonne récupération entre les séances.'};
}

// Protéines calées sur le profil (g/kg selon l'objectif), lipides = 25 % de la cible en modes
// standards (NUT-LIPIDES-25-01) ; les glucides complètent le total calorique. Sert au calcul auto
// ET à l'aperçu du réglage manuel.
const _LIPIDES_PART_STANDARD=0.25;   // part de la cible en lipides, modes standards (NUT-LIPIDES-25-01)
function macrosForKcal(kcal){
  const goal=S.goal||'muscle';
  // Régime cétogène (keto, retour Emma) : répartition par POURCENTAGES de calories au lieu du g/kg
  // — 5% glucides / 15% protéines / 80% lipides (standard keto, celui de sa nutritionniste).
  if(S.foodMode==='keto'||S.keto){
    const carbs_g=Math.max(0,Math.round(kcal*0.05/4));
    /* 🛡️ 15 % DE PROTÉINES PASSE SOUS LE SEUIL DU GARDIEN CHEZ QUELQU'UN DE LOURD (18/08/2026).
       Même défaut que le plancher calorique, sur un autre levier : le Gardien alerte sous
       **0,8 g/kg**, et une répartition kéto à 15 % descend en dessous dès que le poids est élevé
       par rapport aux calories — 100 kg à 1 950 kcal donne 73 g, soit 0,73 g/kg. *L'app générait
       la répartition qui déclenche sa propre alerte.* On remonte au plancher, et les LIPIDES
       absorbent la différence : ce sont eux la variable d'ajustement d'un régime cétogène, pas
       les glucides (5 % est la contrainte qui définit le régime, on n'y touche pas). */
    const protMini=Math.round((S.bw||0)*0.8);
    const prot_g =Math.max(0,Math.round(kcal*0.15/4),protMini);
    const reste  =kcal-prot_g*4-carbs_g*4;
    const fat_g  =Math.max(0,Math.round(reste/9));
    return{prot_g,fat_g,carbs_g};
  }
  // LOW CARB : glucides réduits SANS viser la cétose — 25 % glucides / 30 % protéines / 45 % lipides.
  // C'est le choix de ceux à qui le kéto est trop dur à tenir : on garde assez de glucides pour
  // l'entraînement en force, ce que 5 % ne permet pas confortablement.
  if(S.foodMode==='lowcarb'){
    const carbs_g=Math.max(0,Math.round(kcal*0.25/4));
    const prot_g =Math.max(0,Math.round(kcal*0.30/4));
    const fat_g  =Math.max(0,Math.round(kcal*0.45/9));
    return{prot_g,fat_g,carbs_g};
  }
  // PALÉO et MÉDITERRANÉEN ne fixent PAS de répartition de macros : ce sont des choix
  // d'ALIMENTS. On garde donc le calcul normal et on change seulement les repas suggérés —
  // inventer une répartition « paléo » serait un faux-précis (principe 5 de la philosophie).
  const cp=getMensCyclePhase();
  const lutealProt=cp&&cp.phase==='Lutéale'?0.2:0;
  const protRatio=({muscle:2.2,perte:2.5,recomp:2.6,force:2.0,equilibre:2.0,endurance:1.7}[goal]||2.2)+lutealProt;
  const prot_g=Math.round((S.bw||0)*protRatio);
  /* 🥑 NUT-LIPIDES-25-01 (02/10/2026, décision de Michel) — LES LIPIDES DES MODES STANDARDS SONT
     25 % DE LA CIBLE, PLUS UN g/kg DE POIDS TOTAL. Avant : `poids total × ratio de l'objectif`
     (0,9 / 0,8 / 0,85 / 1,0 / 0,85 / 0,75) — mesuré sur une grille de 14 400 profils, les lipides
     allaient de 4 % à 86 % des calories et montaient avec le poids total (75 kg → 68 g, 150 kg →
     135 g pour la MÊME cible). ⭐ C'est une CONVENTION PRODUIT documentée, pas une vérité
     scientifique universelle : les repères lipidiques retrouvés sont surtout exprimés en part de
     l'énergie. ⛔ Les protéines ne bougent pas (poids total × ratio, inchangé) ; les glucides
     restent le reste, jamais sous 0 ; kéto et low carb gardent leur propre règle (plus haut) ;
     et si protéines + lipides dépassent la cible, c'est D-034 qui le DIT — rien n'est ajusté. */
  const fat_g=Math.round(kcal*_LIPIDES_PART_STANDARD/9);
  const carbs_g=Math.max(0,Math.round((kcal-prot_g*4-fat_g*9)/4));
  return{prot_g,fat_g,carbs_g};
}
// Objectif calorique auto (TDEE + objectif + phase + cycle). Isolé pour l'aperçu « auto ».
// ⚠️ `autoKcal` = la cible RETENUE (plancher compris). `_autoKcalBrut` = le calcul nu, qui
//    n'existe que pour pouvoir DIRE de combien le plancher a relevé la cible. Une seule table
//    d'objectifs, lue par les deux — la recopier serait R2 dans sa forme la plus banale.
/* ⚖️ L'ÉCART CALORIQUE DE CHAQUE OBJECTIF — UN SEUL PROPRIÉTAIRE (ft-v981)
   ⛔⛔ LE BUG : la ligne s'écrivait `{…, equilibre:0, …}[goal]||350`. En JavaScript, **0 est
   considéré comme faux** — donc `0||350` rend **350**. Mesuré avant correction, sur un profil
   à 2 740 kcal de TDEE : l'objectif « équilibre » rendait **3 190 kcal**, c'est-à-dire
   *exactement* la valeur de « prise de muscle ». Quelqu'un qui choisit « maintien » recevait
   une cible de prise de masse — **+350 kcal par jour**, sans que rien ne le signale.
   ⚠️ ET LA TABLE ÉTAIT DUPLIQUÉE : la même ligne, mot pour mot, vivait aussi dans
   `screens.js` (bandeau Nutrition). Corriger une seule des deux aurait laissé l'écran annoncer
   un écart et le moteur en appliquer un autre — *deux sources qui se contredisent, la famille
   de bugs la plus vicieuse du projet* (**R2**). Elle vit donc ici, et ici seulement.
   ⛔ Le repli à 350 est CONSERVÉ pour un objectif inconnu (profil ancien, donnée abîmée) — on
   teste l'APPARTENANCE à la table, ce qui distingue « absent » de « vaut zéro ». */
const _GOAL_DELTA_KCAL={muscle:350,perte:-450,recomp:-250,force:200,equilibre:0,endurance:100};
function goalDeltaKcal(goal){
  const g=goal||'muscle';
  return Object.prototype.hasOwnProperty.call(_GOAL_DELTA_KCAL,g) ? _GOAL_DELTA_KCAL[g] : 350;
}
/* 📉 L'ÉVOLUTION DE POIDS ATTENDUE EN RECOMPOSITION — UN SEUL PROPRIÉTAIRE (R2)
   Lue à DEUX endroits : la carte « tendance » de l'écran Progrès (`tracking.js`) et le
   contexte envoyé à Milo (`coach.js`). Deux bornes écrites séparément auraient divergé —
   et c'est le pire cas possible ici : l'écran aurait dit « tu es dans la bonne direction »
   pendant que Milo, sur les mêmes kilos, écrivait « ⚠ à ajuster ».
   ⛔ `recomp` manquait des DEUX côtés : la carte tombait sur son repli « variable », et
   `onTrack` retombait sur `Math.abs(x)<0.2` — donc quelqu'un à −0.25 kg/sem, c'est-à-dire
   PILE dans sa cible, était annoncé à Milo comme « à ajuster ». Un fait faux sur la personne.
   ⚠️ LES BORNES SONT EN KG/SEMAINE, JAMAIS EN POURCENTAGE. Le repère de la littérature
   pour une PERTE DE GRAS s'exprime bien en % du poids de corps (0,5–1 %/sem, Helms 2014 ;
   0,7 %/sem préserve mieux la masse maigre que 1,4 %, Garthe 2011) — mais ① une
   recomposition n'est pas une phase de sèche, et ② personne ne lit « 0,6 % de mon poids ».
   La balance affiche des kilos, la carte parle en kilos.
   ⭐ D'OÙ VIENT LE CHIFFRE : du déficit que l'app applique ELLE-MÊME, pas d'une valeur
   importée — `_GOAL_DELTA_KCAL.recomp = -250` kcal/j, soit −1750 kcal/semaine, soit
   ≈ −0.23 kg si tout venait du gras (≈ 7700 kcal/kg). Le muscle pris en même temps réduit
   encore ce que la balance montre. La borne haute est donc 0, la basse −0.3.
   *Ainsi la carte ne peut pas contredire l'onglet Nutrition : si le déficit change, la
   raison de ces bornes change avec lui, au même endroit.*
   ⛔ LES 5 AUTRES OBJECTIFS GARDENT LEURS SEUILS ACTUELS, exprès : ils ont déjà un
   comportement livré, et le rectifier n'est pas le sujet de cette version (R30 — on ne
   modifie pas en silence une décision qu'on n'a pas prise). */
/* ⚖️⛔⛔ LES PLAGES DE POIDS ATTENDUES PAR OBJECTIF — UNE SEULE SOURCE (ft-v1100)
   ⛔⛔ CE QUI ÉTAIT CASSÉ, ET C'EST MESURÉ : une seule des six bornes était une DONNÉE
   (`_GOAL_TREND_RECOMP`). **Les cinq autres n'existaient qu'en PROSE**, dans la chaîne
   `goalDir` d'un affichage de `tracking.js` — et `coach.js` jugeait avec des seuils
   ÉCRITS AILLEURS (`> 0.05` pour `muscle`, `< -0.1` pour `perte`, `abs < 0.2` sinon).
   ⚠️ RÉSULTAT MESURÉ DANS UN NAVIGATEUR : **+1,6 kg/semaine en « prise de muscle » partait
   vers Milo comme « ✓ dans la bonne direction »**, pendant que l'écran affichait juste à
   côté que l'évolution attendue est « +0.1 à +0.3 kg/sem ». *Cinq fois la borne haute.*
   👉 C'est **R4** (l'info reste dans le TEXTE et n'atteint jamais la DONNÉE) doublé de
   **R2** (deux sources pour une même règle, qui ont divergé — la seule question était quand).
   ⛔ LES VALEURS NE SONT PAS INVENTÉES : ce sont **exactement celles que l'écran affiche
   déjà**, transcrites de la prose vers la donnée. Le texte est désormais **dérivé** de la
   table, jamais réécrit à côté — sinon on recréerait le défaut qu'on corrige.
   ⚠️ `force` et `endurance` ne portaient AUCUN chiffre (« légèrement positive », « stable
   ou légèrement positive »). On ne leur en invente pas : leur borne est celle, volontairement
   large, que `coach.js` appliquait déjà à tout objectif non nommé (±0.2), et `flou:true` le
   DIT — un juge qui ne sait pas doit pouvoir le dire (R29). */
const _GOAL_TREND={
  muscle:   {min: 0.1, max: 0.3, txt:'légèrement positive (+0.1–0.3 kg/sem)'},
  perte:    {min:-0.7, max:-0.3, txt:'négative (−0.3–0.7 kg/sem)'},
  recomp:   {min:-0.3, max: 0,   txt:'stable à légèrement négative (0 à −0.3 kg/sem)'},
  equilibre:{min:-0.1, max: 0.1, txt:'stable (±0.1 kg/sem)'},
  force:    {min:-0.2, max: 0.2, txt:'légèrement positive', flou:true},
  endurance:{min:-0.2, max: 0.2, txt:'stable ou légèrement positive', flou:true}
};
/* ⛔ RÉTROCOMPATIBILITÉ : `_GOAL_TREND_RECOMP` était lu par `tracking.js` ET `coach.js`.
   On ne le supprime pas, on le fait POINTER sur la table — une seule vérité, deux noms. */
const _GOAL_TREND_RECOMP=_GOAL_TREND.recomp;
/* ⛔ UN SEUL JUGE, lu par l'écran Progrès ET par le contexte de Milo (R2).
   ⚠️ Il rend `null` quand l'objectif est inconnu — et ce `null` ne se remplace JAMAIS par
   un verdict par défaut : *ne pas savoir est une réponse, se tromper n'en est pas une* (R29). */
function trendPourObjectif(goal){ return _GOAL_TREND[goal||'muscle']||null; }
function poidsDansLaPlage(kgParSemaine, goal){
  const t=trendPourObjectif(goal);
  if(!t||!isFinite(kgParSemaine)) return null;
  return kgParSemaine>=t.min && kgParSemaine<=t.max;
}
/* ⛔⛔ « HORS DE LA PLAGE » NE SUFFIT PAS : LES DEUX SENS NE SE VALENT PAS (ft-v1100).
   Trouvé parce qu'un témoin existant a rougi sur `perte` à −0,21 kg/sem. L'ancien code
   disait « ✓ » (son seuil était `< -0.1`) ; la plage affichée, elle, est −0.3 à −0.7. Donc
   −0,21 est bien HORS — mais **plus LENT** que prévu, ce qui n'a rien à voir avec **plus
   RAPIDE**. *Perdre moins vite que prévu n'est pas le même fait que fondre trop vite, et
   Milo ne doit pas les recevoir sous le même mot* (R29 : on donne le fait, il conclut). */
function positionDansLaPlage(kgParSemaine, goal){
  const t=trendPourObjectif(goal);
  if(!t||!isFinite(kgParSemaine)) return null;          // ⛔ « je ne sais pas » reste une réponse
  if(t.flou) return 'flou';                             // plage non chiffrée dans l'app : on ne juge pas
  if(kgParSemaine>t.max) return 'au-dessus';
  if(kgParSemaine<t.min) return 'en-dessous';
  return 'dans';
}
/* ⚖️⛔⛔ LE MOT DÉPEND DU SIGNE DE LA PLAGE — et j'ai écrit le contraire au 1ᵉʳ jet (ft-v1100).
   ⚠️ ATTRAPÉ PAR UN TÉMOIN, pas par une relecture : une perte à **−0,21 kg/sem** sortait
   « ⚠ PLUS RAPIDE que la plage attendue (−0.3–0.7) ». C'est **numériquement** exact —
   −0,21 est supérieur à −0,3 — et **factuellement faux** : perdre 0,21 kg par semaine, c'est
   perdre **plus LENTEMENT** que 0,3.
   👉 *Sur une plage négative, « au-dessus » veut dire « moins ».* Le mot ne se lit pas sur
   le nombre, il se lit sur le SENS de l'objectif — et c'est exactement le genre de phrase
   qu'on envoie ensuite à Milo comme un fait.
   ⛔ ET LA PLAGE « équilibre » TRAVERSE ZÉRO (−0.1 à +0.1) : ni « plus vite » ni « plus lent »
   n'y veulent dire quoi que ce soit. On y garde donc le vocabulaire géométrique, qui reste
   vrai : *au-dessus* / *en-dessous* de la plage. Un mot qu'on ne sait pas choisir ne
   s'invente pas (R29). */
function rythmeVsPlage(kgParSemaine, goal){
  const pos=positionDansLaPlage(kgParSemaine, goal);
  if(pos===null||pos==='flou'||pos==='dans') return pos;
  const t=trendPourObjectif(goal);
  const traverseZero = t.min<0 && t.max>0;
  if(traverseZero) return pos;                          // 'au-dessus' / 'en-dessous', tels quels
  /* ⛔⛔ 2ᵉ PIÈGE, TROUVÉ PAR LE MÊME TÉMOIN, UN CRAN PLUS PROFOND (ft-v1100).
     La plage de la RECOMPOSITION va de −0,3 à **0**. Une tendance de **+0,7 kg/sem** y est
     bien « au-dessus » — mais la personne **PREND** du poids, elle ne « perd pas plus
     lentement ». *Au-delà de zéro, on n'est plus sur le même axe : on va dans l'AUTRE sens.*
     \u{1F449} Le vocabulaire « plus vite / plus lent » n'a de sens que si la valeur reste **du
     même côté de zéro** que la plage. Sinon on garde le mot géométrique, qui reste vrai. */
  const memeCote = (kgParSemaine<=0 && t.max<=0) || (kgParSemaine>=0 && t.min>=0);
  if(!memeCote) return pos;
  const plagePositive = t.min>=0;                       // prise de poids attendue
  if(plagePositive) return pos==='au-dessus' ? 'plus rapide' : 'plus lent';
  return pos==='au-dessus' ? 'plus lent' : 'plus rapide';   // plage NÉGATIVE : le sens s'inverse
}
/* ⛔ PAS DE TDEE, PAS DE CIBLE AUTO — et surtout pas le plancher à la place. *Le plancher est
   une borne basse sur un calcul, pas un substitut de calcul* (voir `profilCaloriqueManquants`).
   ⚠️ `_autoKcalBrut` rend `null` lui aussi : sans ça, l'encadré « le plancher a relevé ta
   cible de X » annoncerait un relèvement par rapport à un calcul qui n'existe pas. */
function autoKcal(phase){ const b=_autoKcalBrut(phase); return b==null?null:_plancherKcal(b); }
function _autoKcalBrut(phase,detail){
  const tdee=calcTDEE();
  if(tdee==null) return null;
  const goal=S.goal||'muscle';
  const cp=getMensCyclePhase();
  const lutealBonus=cp&&cp.phase==='Lutéale'?150:0;
  // recomp (perte de gras + muscle) : léger déficit — le corps pioche dans le gras,
  // les protéines élevées (voir macrosForKcal) protègent le muscle → pas de « skinny fat ».
  const goalDelta=goalDeltaKcal(goal);
  const phaseAdj=phase==='charge'?100:-100;
  /* 🧮 CONTRAT FT → MILO (25/09/2026) : `detail`, facultatif, reçoit les composantes EXACTES de ce
     calcul — c'est `cibleDecomposition()` qui le lit. ⛔ Pas de 2ᵉ copie de la formule (R2) : Milo
     recevait « Phase: Charge (+100 kcal) » sans le delta d'objectif et reconstruisait
     « 2663 + 100 = 2963 » (R8). Les appelants sans 2ᵉ argument ne voient aucune différence. */
  if(detail&&typeof detail==='object') Object.assign(detail,{tdee,goal,goalDelta,phase,phaseAdj,lutealBonus});
  return tdee+goalDelta+phaseAdj+lutealBonus;
}
/* 🧮 LA CIBLE CALORIQUE, DÉCOMPOSÉE PAR FORCE TRACKER (contrat FT → Milo, 25/09/2026).
   « Force Tracker calcule, Milo explique » : quand la cible existe, Milo doit recevoir le calcul
   RÉELLEMENT fait (TDEE, objectif, phase, bonus, plancher, cible manuelle), pas des morceaux.
   Rend `null` quand il n'y a PAS de cible — et alors aucune composante n'est exposée (invariant :
   on n'envoie jamais de quoi reconstruire une valeur indisponible).
   ⛔ Rien n'est recalculé ici : tout vient de `_autoKcalBrut`, `_plancherKcal`, `calcMacros`,
   `calcBMR`, `calcWorkExtra`, `calcSportExtra`, `calcPasExtra` — et la somme est VÉRIFIÉE contre
   `calcMacros(phase).calories` : si elles divergent, on rend `null` plutôt qu'une fausse explication. */
function cibleDecomposition(phase){
  try{
    const m=calcMacros(phase);
    if(!m||m.calories==null) return null;
    if(m.isManual) return {manuelle:true,cible:m.calories,auto:m.autoCalories!=null?m.autoCalories:null};
    const d={}; const brut=_autoKcalBrut(phase,d);
    if(brut==null||d.tdee==null) return null;
    const cible=_plancherKcal(brut);
    if(cible!==m.calories) return null;
    const travail=calcWorkExtra(), sport=calcSportExtra(), pas=(typeof calcPasExtra==='function')?(calcPasExtra()||0):0;
    return {manuelle:false,cible,brut:Math.round(brut),plancher:cible>Math.round(brut)?cible:null,
            tdee:d.tdee,bmr:calcBMR(),act:S.activityLevel,base:d.tdee-travail-sport-pas,travail,sport,pas,
            goal:d.goal,goalDelta:d.goalDelta,phase:d.phase,phaseAdj:d.phaseAdj,lutealBonus:d.lutealBonus};
  }catch(e){ return null; }
}
/* 🛡️ L'APP NE PRESCRIT PLUS UNE CIBLE QU'ELLE QUALIFIERAIT D'ALERTE (18/08/2026)
   Trouvé par un contre-audit extérieur, **vérifié ici dans le code** : `autoKcal` était une
   addition sans plancher (TDEE + objectif + phase + cycle). Le Gardien de Milo, lui, alerte
   sous **1500 kcal/j chez un homme et 1200 chez une femme** (coach.js, GARDE-FOUS SANTÉ).
   Les deux ne se parlaient pas. Refait avec nos propres règles :
     · femme 55 kg / 160 cm / 45 ans, sédentaire, objectif perte → **947 kcal** affichés ;
     · la même en phase de décharge → **847 kcal**.
   *L'application prescrivait une cible qu'elle aurait signalée si la personne l'avait mangée.*
   ⚠️⚠️ ET L'ASYMÉTRIE EST PIRE QUE ÇA : le Gardien ne s'allume que si la personne TIENT son
   journal. Or le principe 4 assume qu'une bonne partie ne le tiendra pas — ceux-là voyaient la
   cible et n'avaient **aucun** garde-fou. Le Gardien protégeait la population qui en avait le
   moins besoin. C'est **R2** (deux sources pour la même règle de sécurité) doublé de **R4**.
   ⚠️ LE PLANCHER NE S'APPLIQUE QU'À CE QUE L'APP CALCULE, JAMAIS À `manualKcal` : un chiffre
   saisi à la main est celui de la personne, et le lui relever en douce serait décider à sa
   place (R29 + Constitution — on adapte, on n'interdit pas). Il est en revanche EXPLIQUÉ à
   l'écran, parce qu'une cible qui bouge sans raison visible est pire que pas de plancher. */
const PLANCHER_KCAL={H:1500,F:1200};
function _plancherKcal(k){
  const p=PLANCHER_KCAL[sexeAthlete()];
  return Math.max(Math.round(k), p);
}
// Le plancher a-t-il mordu ? (pour l'expliquer à l'écran — jamais un relèvement silencieux)
function plancherKcalActif(phase){
  const brut=_autoKcalBrut(phase);
  /* ⛔⛔ `null < 1500` VAUT `true` EN JAVASCRIPT (`null` se coerce en 0) — sans cette ligne,
     l'encadré annonçait « ton calcul donnait NaN kcal » à quelqu'un dont le calcul n'a jamais
     eu lieu. *Un plancher ne relève que ce qui a été calculé.* */
  if(brut==null) return null;
  const p=PLANCHER_KCAL[sexeAthlete()];
  return brut<p?{brut:Math.round(brut),plancher:p}:null;
}
/* 🍚 LES GLUCIDES PLUS HAUTS LES JOURS DE SÉANCE (21/08/2026) — Michel : « les glucides plus
   hauts les jours de séance et adaptés ».
   ⭐⭐ LE LEVIER N'EST PAS LES GLUCIDES, CE SONT LES LIPIDES. Dans le calcul standard, les
   protéines et les lipides sont fixés au **poids de corps** et les **glucides sont le RESTE**
   (`macrosForKcal`). Il n'y a donc rien à « ajouter » aux glucides : pour qu'ils montent à
   calories constantes, ce sont les lipides qui doivent descendre — et remonter les jours de
   repos. C'est aussi le bon geste physiologiquement : les glucides alimentent l'effort, les
   lipides sont le carburant des jours calmes.
   ⛔⛔ ET LE TOTAL DE LA SEMAINE NE BOUGE PAS D'UN GRAMME. C'est la condition, pas un détail :
   *monter les glucides des jours de séance sans les baisser ailleurs, ce n'est pas du cycling,
   c'est manger plus sans le dire* (**R29**). La compensation est calée sur la FRÉQUENCE réelle :
   sur `f` jours de séance et `7−f` de repos, on retire `D·(7−f)/7` de lipides les jours de
   séance et on en rajoute `D·f/7` les jours de repos — la somme sur la semaine vaut exactement
   zéro, quelle que soit `f`. Un témoin le vérifie sur plusieurs fréquences.
   ⛔ NI EN KÉTO NI EN LOW CARB. Là, le pourcentage de glucides **définit le régime** (5 % et
   25 %) : le faire varier avec l'entraînement, ce n'est plus adapter un plan, c'est sortir la
   personne de son régime sans le lui demander.
   ⚠️ ET LES CALORIES DU JOUR NE BOUGENT PAS NON PLUS : on échange des lipides contre des
   glucides à l'identique (9 kcal/g contre 4). L'anneau ne bouge pas, seule la répartition
   change — c'est « la cohérence avant la réactivité » (R12) appliquée à la cible elle-même.
   ⚠️ PLANCHER LIPIDIQUE : on ne descend jamais sous 0,6 g/kg. ⚠️ Et ce plancher est ÉCRIT ICI
   faute de mieux — contrairement aux calories et aux protéines, le Gardien de Milo n'a AUCUN
   seuil sur les lipides (vérifié). *Un seuil qu'on invente doit se dire, sinon il se relit un
   jour comme une règle établie.* Si le plancher mord, on réduit l'amplitude **des deux côtés**
   pour que la neutralité hebdomadaire tienne quand même. */
const _CYCLE_AMPLI=0.30;                 // part des lipides qu'on accepte de déplacer
const _CYCLE_FAT_MIN=0.6;                // g/kg — plancher, voir ci-dessus
/* « ET ADAPTÉS » : une séance de jambes ne vide pas les réserves comme une séance de bras.
   ⚠️ CES FACTEURS SONT UN CHOIX MODESTE, PAS UNE MESURE. On ne connaît pas le coût
   glycogénique exact d'une séance ; annoncer trois décimales serait un faux-précis (principe 5
   de la philosophie nutrition). Ils disent un ORDRE, et c'est tout ce qu'on prétend. */
const _CYCLE_REGION={bas:1.25, full:1.15, dos:1.0, haut:0.8, tronc:0.8};
function _facteurRegion(s){
  try{
    if(typeof _calSessRegion!=='function') return 1;
    const r=_calSessRegion(s);
    return (r&&_CYCLE_REGION[r])||1;
  }catch(e){ return 1; }
}
function cycleGlucides(m, kcal){
  try{
    if(!m) return m;
    if(S.foodMode==='keto'||S.keto||S.foodMode==='lowcarb') return m;   // le % EST le régime
    if(typeof _weeklyCounts!=='function') return m;
    const wk=_weeklyCounts(4);
    /* ⛔⛔ ON DIVISE PAR LES SEMAINES VÉCUES, PAS PAR 4 EN DUR (ft-v1098).
       Le détail et la mesure sont dans `_semainesVecues` (tracking.js) — un seul propriétaire
       de la question « depuis combien de temps cette personne est-elle là ? » (R2). */
    const nSem=(typeof _semainesVecues==='function')?_semainesVecues(wk.length):wk.length;
    if(!(nSem>0)) return m;                       // moins d'une semaine d'historique : on ne cycle pas
    const f=Math.round(wk.reduce((a,b)=>a+b,0)/nSem);
    /* ⛔ Aucun contraste à créer : 0 séance par semaine, ou 7 sur 7. Dans les deux cas il n'y a
       pas de « jour de repos » à compenser — on ne cycle pas, et on le dit. */
    if(!(f>0&&f<7)) return m;
    const js=jourSeance();
    /* r̄ = facteur de région MOYEN de SES séances récentes. C'est lui qui rend la neutralité
       exacte : les jours de repos rendent la moyenne de ce que les jours de séance ont pris. */
    const t=(typeof today==='function')?today():new Date().toISOString().slice(0,10);
    const recentes=_seancesTrain().filter(s=>{   // 🚶 sans les activités (`_estAutre`) : leur fréquence ne règle pas le cyclage
      if(!s||!s.date) return false;
      const d=Math.round((new Date(t+'T12:00:00')-new Date(s.date+'T12:00:00'))/864e5);
      return d>=0&&d<28;
    });
    const facteurs=recentes.map(_facteurRegion);
    const rMoy=facteurs.length?facteurs.reduce((a,b)=>a+b,0)/facteurs.length:1;
    const rJour=js.seance
      ? _facteurRegion(_seancesTrain().find(s=>s&&s.date===t)||S.wkt||null)
      : rMoy;
    // Amplitude, rabotée si le plancher lipidique mord un jour de séance (les deux côtés).
    let D=m.fat_g*_CYCLE_AMPLI;
    const plancher=(S.bw||0)*_CYCLE_FAT_MIN;
    const retraitMax=Math.max(0, m.fat_g-plancher);
    const retrait=(x)=>x*rJour*(7-f)/7;
    if(rJour>0 && retrait(D)>retraitMax) D=retraitMax/(rJour*(7-f)/7);
    if(!(D>0)) return m;
    const dFat = js.seance ? -(D*rJour*(7-f)/7) : +(D*rMoy*f/7);
    const fatExact=m.fat_g+dFat;
    const fat_g=Math.round(fatExact);
    /* Les glucides reprennent EXACTEMENT les calories libérées : on recalcule le reste comme
       `macrosForKcal` le fait, plutôt que de convertir à part — une deuxième formule de
       conversion finirait par ne plus donner le même total (R2).
       ⚠️ ET ON PART DE LA VALEUR NON ARRONDIE. Arrondir les lipides d'abord injecte jusqu'à
       0,5 g × 9 kcal ≈ 1 g de glucides d'erreur PAR JOUR — et comme le sens de l'arrondi n'est
       pas le même les jours de séance et de repos, l'erreur ne se compense pas : elle
       s'accumule sur la semaine (mesuré : jusqu'à 9 g d'écart, ce qui a fait rougir le témoin
       de neutralité). *Un arrondi appliqué trop tôt dans une compensation devient un biais.* */
    const carbs_g=Math.max(0,Math.round((kcal-m.prot_g*4-fatExact*9)/4));
    /* 🔭 L'AUTRE BOUT DE LA SEMAINE — calculé ICI, par la MÊME formule (ft-v1098).
       ⛔⛔ POURQUOI IL EXISTE : l'écran n'affichait qu'un POINT (« 478 g »), alors que le
       moteur prescrit à la même personne **368 à 478 g** selon le jour — 26 % d'écart sur les
       glucides, 38 % sur les lipides, mesurés. *Deux valeurs justes, une seule affichée, et
       rien ne disait que l'autre existait* — c'est le défaut de ft-v1027 sur un autre écran.
       ⛔ IL SE CALCULE ICI ET NULLE PART AILLEURS : l'écran qui refait la formule finirait par
       ne plus dire la même chose que le moteur (**R2**). Il lit, il ne dérive pas.
       ⚠️ ET SA LIMITE EST ÉCRITE : quand l'autre jour est un jour de SÉANCE, on ne sait pas
       LAQUELLE — donc on prend `rMoy`, la moyenne de ses séances récentes, pas le facteur
       d'une séance précise. C'est « un jour de séance typique », jamais « ta prochaine
       séance » ; l'écran doit le formuler ainsi (R29).
       ⚠️ Le plancher lipidique s'applique aussi de ce côté : `D` a été raboté avec `rJour`, et
       `rMoy` peut être plus grand — sans cette borne, l'autre bout pourrait annoncer une valeur
       que le moteur ne prescrirait jamais. */
    const autreDFat = js.seance ? +(D*rMoy*f/7) : -(D*rMoy*(7-f)/7);
    const autreFatExact = Math.max(plancher, m.fat_g+autreDFat);
    const autre = {jour: js.seance?'repos':'seance',
                   fat_g: Math.round(autreFatExact),
                   carbs_g: Math.max(0,Math.round((kcal-m.prot_g*4-autreFatExact*9)/4)),
                   estime: !js.seance};      // vrai quand l'autre bout est une séance : c'est une moyenne
    return {prot_g:m.prot_g, fat_g, carbs_g,
            cycle:{jour:js.seance?'seance':'repos', freq:f, dFat:Math.round(dFat),
                   dCarbs:carbs_g-m.carbs_g, region:js.seance?rJour:null, autre}};
  }catch(e){ return m; }
}
/* ═══ 📉 LE MOTEUR DE TENDANCE — 14 JOURS, DÉTERMINISTE, ZÉRO APPEL IA (ft-v1102) ═══════════
   ⛔⛔ AUCUN SEUIL N'EST INVENTÉ ICI, et c'est la contrainte qui a décidé de tout :
     · la fenêtre de 14 jours et les états `insuffisant/partiel/solide` existaient déjà
       (`_PA_MIN_JOURS` = 3, `_PA_SOLIDE` = 14, posés en ft-v1021, indépendamment) ;
     · le minimum de 3 pesées est celui que la carte de corrélations applique déjà
       (`pts.length < 3` → elle n'affiche rien) ;
     · les plages de poids par objectif viennent de `_GOAL_TREND` (ft-v1100) ;
     · et la force ne se compare **qu'à nombre de répétitions ÉGAL** — voir plus bas.
   ⛔ IL REND « JE NE SAIS PAS », ET CE VIDE NE SE REMPLACE JAMAIS PAR UN VERDICT (R29).
   ⛔ IL NE MODIFIE AUCUN APPORT. Il constate, il nomme, il se tait. */

/* ⭐⭐ LA FORCE SE COMPARE À NOMBRE DE RÉPÉTITIONS ÉGAL — mesuré, pas choisi (ft-v1102).
   ⛔⛔ Le e1RM (Brzycki) est **confondu par le format de séance** : à force RIGOUREUSEMENT
   identique, passer de `100 kg × 3` à `100 kg × 10` fait bouger la valeur de **+26 %**, quand
   une vraie progression vaut **+1,8 à +3,0 %** par pas (la charge bouge par 2,5 kg, les reps
   sont des entiers). *Le bruit est 3 à 6 fois plus grand que le signal.*
   👉 **Aucun seuil en pourcentage ne peut donc marcher** : assez grand pour rejeter un
   changement de format, il rejetterait toutes les vraies progressions. Mesuré, l'écart max
   introduit par la règle de comparaison elle-même : reps ÉGALES **0,0 %** · ±1 rep **4,0 %** ·
   bande 6-10 **16,0 %** · reps libres **36,1 %**. **Une seule règle passe sous le signal.**
   ⛔ D'où : on compare la meilleure CHARGE à reps égales, exercice par exercice, entre les deux
   moitiés de la fenêtre. C'est la mesure de progression la plus classique qui soit, et elle ne
   demande **aucun seuil**. S'il n'existe aucune paire comparable, on rend `null` — on ne
   fabrique pas une comparaison (R29). */
function _forceSurFenetre(jours){
  try{
    const j = jours||14;
    const t = today();
    const auJour = d => Math.round((new Date(t+'T12:00:00') - new Date(d+'T12:00:00'))/864e5);
    /* meilleure charge par [exercice, reps] et par MOITIÉ de fenêtre */
    const moitie = {0:{}, 1:{}};
    (S.sessions||[]).forEach(sess=>{
      const d = sess && (sess.date || (sess.ts ? dayOfTs(sess.ts) : null));
      if(!d) return;
      const k = auJour(d);
      if(!(k>=0 && k<j)) return;
      const m = k < j/2 ? 0 : 1;                 // 0 = la moitié RÉCENTE
      (sess.exs||[]).forEach(e=>{
        const nom = (typeof exNomCatalogue==='function') ? exNomCatalogue(e.name||'') : (e.name||'');
        (e.sets||[]).forEach(x=>{
          if(!x || x.done===false) return;
          const kg=+x.kg, r=+x.reps;
          if(!(kg>0 && r>0)) return;
          /* ⛔ les séries d'échauffement ne mesurent pas une progression de force */
          if(x.type==='W' || x.type==='E') return;
          const cle = nom+'|'+r;
          if(!moitie[m][cle] || kg>moitie[m][cle]) moitie[m][cle]=kg;
        });
      });
    });
    const paires=[];
    for(const cle in moitie[1]){
      if(moitie[0][cle]!=null) paires.push({cle, avant:moitie[1][cle], apres:moitie[0][cle]});
    }
    if(!paires.length) return null;              // ⛔ aucune comparaison possible : on se tait
    /* La progression est la MOYENNE des variations relatives, exercice par exercice — pas la
       somme des charges : un squat à 140 kg écraserait un curl à 12 kg. */
    const pct = paires.reduce((a,p)=>a + (p.apres-p.avant)/p.avant, 0) / paires.length * 100;
    return { pct: Math.round(pct*10)/10, paires: paires.length,
             /* ⛔ Le VOLUME sert de garde-fou de contexte : une baisse pendant une semaine à
                volume effondré est une DÉCHARGE, pas une régression. */
             detail: paires.slice(0,4) };
  }catch(e){ return null; }
}
/* Volume total (kg soulevés) par moitié de fenêtre — garde-fou de `_forceSurFenetre`. */
function _volumeParMoitie(jours){
  try{
    const j=jours||14, t=today();
    const v=[0,0];
    (S.sessions||[]).forEach(sess=>{
      const d = sess && (sess.date || (sess.ts ? dayOfTs(sess.ts) : null));
      if(!d) return;
      const k = Math.round((new Date(t+'T12:00:00') - new Date(d+'T12:00:00'))/864e5);
      if(!(k>=0 && k<j)) return;
      const m = k < j/2 ? 0 : 1;
      /* 🧮 F25 (mission Séance du 24/10/2026) — la règle unique du volume de travail (`_volTravail`, log.js) : sa copie ici
         ignorait la convention unilatérale de la séance ET comptait les échauffements (aucun filtre de type). */
      v[m]+= (typeof _volTravail==='function') ? _volTravail(sess) : 0;
    });
    return {recent:Math.round(v[0]), avant:Math.round(v[1])};
  }catch(e){ return null; }
}

const TENDANCE_FENETRE = 14;          // ⛔ la même que `_PA_SOLIDE` et que la carte de volume
const TENDANCE_MIN_PESEES = 3;        // ⛔ le minimum déjà appliqué par la carte de corrélations

/* 🍽️⛔⛔ CE JOUR EST-IL ASSEZ REMPLI POUR COMPTER ? (ft-v1107)
   ⛔⛔ LE DÉFAUT, MESURÉ : un « jour noté » est un jour qui a **au moins une entrée**. Une
   journée où seul le petit-déjeuner a été saisi compte donc comme une journée complète.
   Chiffré sur 6 jours à 4 repas + 1 jour à 1 repas : la moyenne affichée tombe à **1 798 kcal/j**
   au lieu de **2 067** — ***269 kcal/j d'erreur fabriqués par un seul oubli de saisie***, et
   l'écart à la cible passe de −1 085 à −1 354.
   ⭐⭐ ET LE PROBLÈME AVAIT DÉJÀ ÉTÉ VU : `entreesParJour` est calculé dans `_profilAlimentaire`
   depuis ft-v1021, avec ce commentaire — *« une moyenne de 1,2 entrée par jour ne décrit pas une
   journée »*. **Il n'est lu nulle part.** C'est une donnée morte au sens de **R5** : l'outil
   existait, il n'était pas branché.

   ⛔⛔ AUCUN SEUIL INVENTÉ, ET C'EST LE POINT DUR. « 3 repas », « 80 % des repas », « au moins
   1 500 kcal » sont tous des chiffres qu'il faudrait CHOISIR — et une personne qui mange deux
   fois par jour n'a pas tort. 👉 ***La barre est la personne elle-même*** : on compte, pour
   chaque jour, le nombre de MOMENTS distincts notés (petit-déj, déjeuner…), et on garde les
   jours qui atteignent **sa propre médiane**. La médiane ne se choisit pas, elle se constate —
   c'est la même logique que `_GOAL_TREND` en ft-v1100 (transcrire, pas décider).
   ⛔ MÉDIANE ET NON MOYENNE : un seul jour à 6 entrées ne doit pas relever la barre de tous les
   autres (même raison que pour les horaires de `_profilAlimentaire`).
   ⛔ ET ON NE JUGE PAS UN JOUR EN COURS : `today()` est exclu — il n'est pas incomplet, il n'est
   pas fini. C'est le même garde-fou que `_nutriJoursNotes(n, true)`.
   ⚠️ CE QUE ÇA NE SAIT PAS FAIRE, ÉCRIT PLUTÔT QUE TU : chez quelqu'un qui ne note QUE son
   petit-déjeuner, la médiane vaut 1 et tous ses jours « passent ». On ne peut alors pas
   distinguer un vrai jour bas d'un jour à moitié saisi — et c'est pour ça que l'appelant exige
   en plus un nombre minimum de jours (R29 : quand on ne sait pas, on ne conclut pas). */
function _joursAlimComplets(fenetre){
  try{
    const t=today();
    const dans = d => { const k=Math.round((new Date(t+'T12:00:00')-new Date(d+'T12:00:00'))/864e5);
                        return k>0 && k<fenetre; };          // ⛔ k>0 : le jour en cours est exclu
    const moments={};
    (S.foodLog||[]).forEach(e=>{
      if(!e||!e.date||!dans(e.date)) return;
      (moments[e.date]=moments[e.date]||{})[e.meal||'autre']=1;
    });
    const jours=Object.keys(moments);
    if(!jours.length) return {complets:[], ecartes:0, barre:0};
    const n=jours.map(d=>Object.keys(moments[d]).length).sort((a,b)=>a-b);
    /* ⛔⛔ DEUX TIERS DE LA MÉDIANE, PAS LA MÉDIANE (décision de Michel, ft-v1108).
       ⚠️ MA PREMIÈRE RÈGLE ÉTAIT LA MÉDIANE NUE, ET ELLE ÉTAIT FAUSSE — mesuré sur son vrai
       journal (11 jours à 4-5 moments) contre les 9 cas de GPT : **2 faux invalides**.
         · une VRAIE journée à 3 repas était **écartée** (médiane 4, jour à 3) ;
         · un **changement durable** 4 repas → 3 repas faisait écarter 4 jours sur 5, le temps
           que la médiane rattrape.
       👉 ***Une médiane exclut par construction ce qui est en dessous*** : elle ne distingue
       pas « un peu moins que d'habitude » de « manifestement pauvre ». Or c'est exactement la
       distinction demandée — *journée inhabituelle* ≠ *journée mal renseignée*.
       ⭐ MESURÉ SUR 5 FRACTIONS (1/3 · 1/2 · 2/3 · 3/4 · 1) : **toutes sauf la médiane nue
       donnent 0 faux valide ET 0 faux invalide** sur les 9 cas. Elles ne se distinguent QUE
       sur le cas ambigu — une journée à 2 repas / 402 kcal. **Michel a tranché : écartée.**
       ⛔ Et la fraction reste un CHOIX, pas une mesure — c'est le seul paramètre libre de la
       règle, et il est écrit ici pour qu'on sache quoi rouvrir si la décision change.
       ⛔ LE PLANCHER À 1 PROTÈGE L'OMAD : quelqu'un qui ne mange qu'une fois par jour a une
       médiane de 1 ; sans ce plancher la barre tomberait à 0 et la règle n'écarterait plus
       jamais rien chez lui. *Une règle relative doit rester vraie aux extrêmes.* */
    const barre=Math.max(1, Math.ceil(n[Math.floor(n.length/2)]*2/3));
    const complets=jours.filter(d=>Object.keys(moments[d]).length>=barre).sort();
    return {complets:complets, ecartes:jours.length-complets.length, barre:barre};
  }catch(e){ return {complets:[], ecartes:0, barre:0}; }
}
function tendance14j(){
  try{
    const t=today();
    const dans = d => { const k=Math.round((new Date(t+'T12:00:00')-new Date(d+'T12:00:00'))/864e5);
                        return k>=0 && k<TENDANCE_FENETRE; };
    const out={ fenetre:TENDANCE_FENETRE, manque:[], faits:[] };

    /* ① LE POIDS — la plage attendue vient de `_GOAL_TREND` (ft-v1100), jamais réécrite ici */
    const pts=(S.weightLog||[]).filter(w=>w&&w.date&&dans(w.date))
                .sort((a,b)=>a.date<b.date?-1:1).map(w=>({date:w.date,kg:+w.kg}));
    if(pts.length>=TENDANCE_MIN_PESEES && typeof penteKgParSemaine==='function'){
      const kgSem=penteKgParSemaine(pts,'kg');
      out.poids={ kgSem, n:pts.length,
                  dans:(typeof poidsDansLaPlage==='function')?poidsDansLaPlage(kgSem,S.goal):null,
                  rythme:(typeof rythmeVsPlage==='function')?rythmeVsPlage(kgSem,S.goal):null };
    } else {
      out.manque.push(pts.length ? (pts.length+' pesée'+(pts.length>1?'s':'')+' sur '+TENDANCE_FENETRE+' jours (il en faut '+TENDANCE_MIN_PESEES+')')
                                 : 'aucune pesée sur '+TENDANCE_FENETRE+' jours');
    }

    /* ② LA FORCE — à nombre de reps ÉGAL, avec le volume en garde-fou */
    const f=_forceSurFenetre(TENDANCE_FENETRE);
    if(f){
      const vol=_volumeParMoitie(TENDANCE_FENETRE);
      /* ⛔ Une baisse pendant une semaine à volume EFFONDRÉ n'est pas une régression : c'est
         une décharge, une semaine allégée, ou une semaine de vie. On ne conclut pas. */
      const dechargeProbable = !!(vol && vol.avant>0 && vol.recent < vol.avant*0.6 && f.pct<0);
      out.force={ pct:f.pct, paires:f.paires, decharge:dechargeProbable, vol };
    } else {
      out.manque.push('aucun exercice comparable à répétitions égales dans les deux moitiés');
    }

    /* ③ L'ALIMENTATION — on réutilise les états déjà en production (ft-v1021) */
    const joursAlim=Array.from(new Set((S.foodLog||[]).filter(e=>e&&e.date&&dans(e.date)).map(e=>e.date)));
    const nAlim=joursAlim.length;
    const solide=(typeof _PA_SOLIDE!=='undefined')?_PA_SOLIDE:14;
    const mini  =(typeof _PA_MIN_JOURS!=='undefined')?_PA_MIN_JOURS:3;
    out.alim={ jours:nAlim, etat: nAlim>=solide?'solide' : nAlim>=mini?'partiel' : 'insuffisant' };
    if(out.alim.etat==='insuffisant')
      out.manque.push(nAlim+' jour'+(nAlim>1?'s':'')+' de repas notés (il en faut '+mini+')');

    /* 🍽️⛔⛔ L'APPORT MOYEN — LE MAILLON QUI MANQUAIT (ft-v1107)
       Jusqu'ici ce moteur **comptait** les jours de repas et ne lisait **jamais** les calories :
       l'app savait dire « ton poids baisse plus vite que prévu » et « tu manges 1 354 kcal sous
       ta cible » **dans deux cartes différentes, sur deux fenêtres différentes**, sans jamais
       les rapprocher. C'est le seul trou réel de l'audit du 02/09.
       ⛔ MOYENNE SUR LES JOURS COMPLETS UNIQUEMENT, et le nombre d'écartés est RENDU pour que
       l'écran puisse le dire — *un jour mis de côté en silence est une moyenne truquée*.
       ⛔ ET ON EXIGE `_PA_MIN_JOURS` JOURS COMPLETS (R2 : le seuil existe déjà, on ne
       s'en invente pas un deuxième). En dessous, `kcal` reste absent : « je ne sais pas » est
       une réponse valide (R29), et c'est mieux qu'une moyenne bâtie sur deux jours.
       ⛔⛔ ET CE N'EST PAS UN SIGNAL JUGÉ : l'apport est un FAIT affiché à côté des autres, il
       n'entre pas dans le calcul « cohérente / ambiguë ». *Un apport sous la cible n'est pas un
       échec* (Constitution P21, anti-TCA) — et faire basculer l'état sur lui transformerait
       l'écran en jugement quotidien sur ce qu'on mange. Les 4 états restent inchangés. */
    const jc=_joursAlimComplets(TENDANCE_FENETRE);
    out.alim.ecartes=jc.ecartes; out.alim.barre=jc.barre;
    if(jc.complets.length>=mini && typeof _foodTotals==='function'){
      let somme=0; jc.complets.forEach(d=>{ somme+=(_foodTotals(d).kcal||0); });
      const moy=Math.round(somme/jc.complets.length);
      const cible=(typeof calcMacros==='function')?(calcMacros(S.nutritionPhase).calories||0):0;
      out.alim.kcal={ moy:moy, jours:jc.complets.length, cible:cible,
                      /* ⚠️ L'écart n'a de sens que si une cible existe. `null` se lit, `0` ment. */
                      ecart: cible>0 ? moy-cible : null };
    }

    /* ④ L'ÉTAT — quatre, pas cinq (décision produit) */
    const sources=[out.poids?1:0, out.force?1:0, out.alim.etat!=='insuffisant'?1:0]
                    .reduce((a,b)=>a+b,0);
    if(sources<2){ out.etat='insuffisante'; return out; }

    /* Le sens de chaque signal disponible, par rapport à l'OBJECTIF déclaré. */
    const signaux=[];
    if(out.poids) signaux.push({ q:'poids', ok: out.poids.dans===true, connu: out.poids.dans!==null });
    if(out.force) signaux.push({ q:'force', ok: out.force.pct>=0 || out.force.decharge, connu:true });
    const connus=signaux.filter(x=>x.connu);
    if(connus.length<2 || out.alim.etat==='partiel'){ out.etat='partielle'; return out; }
    out.etat = connus.every(x=>x.ok) ? 'coherente' : 'ambigue';
    if(out.etat==='ambigue') out.faits=connus.filter(x=>!x.ok).map(x=>x.q);
    return out;
  }catch(e){ return {etat:'insuffisante', fenetre:TENDANCE_FENETRE, manque:['erreur de calcul'], faits:[]}; }
}

/* ⛔⛔ CE QU'ON NE SAIT PAS CALCULER VAUT `null`, JAMAIS UN NOMBRE PLAUSIBLE (21/09/2026).
   ⭐ LES DEUX BESOINS SONT DISTINCTS, ET LA MESURE L'A IMPOSÉ :
     · les **calories** viennent soit du profil (poids + taille + âge), soit d'un réglage
       manuel — *un chiffre que la personne a tapé elle-même n'est pas fabriqué par l'app* ;
     · les **macros**, elles, se calculent en g/kg : elles ont besoin du **poids**, point.
   👉 D'où le cas mesuré qui interdit de traiter les deux ensemble : `manualKcal = 2 200` sur
   un compte sans poids rendait **2 200 kcal · 0 g P · 0 g L · 550 g G**. *Les calories
   étaient vraies et la répartition inventée* — et les glucides absorbaient tout le reste.
   ⛔ `indisponible` dit « ce n'est pas un plan personnalisé », `manquants` dit ce qui empêche
   de le calculer : l'écran n'a plus à redériver la règle (**R2**). */
function calcMacros(phase){
  const auto=autoKcal(phase);
  // Réglage manuel (comme MyFitnessPal) : si l'utilisateur a fixé ses calories à la main,
  // on les utilise ; les protéines/lipides restent sains, les glucides s'ajustent.
  const manual=(typeof S.manualKcal==='number'&&S.manualKcal>0)?Math.round(S.manualKcal):0;
  const manquants=profilCaloriqueManquants();
  const calories=manual||auto;
  /* Le poids est la seule entrée de `macrosForKcal` : sans lui (ou sans calories), on ne
     produit rien plutôt qu'un zéro qui se lirait comme un objectif. */
  const calculable=(calories!=null)&&(_nbUtil(S.bw)!=null);
  const m=calculable?cycleGlucides(macrosForKcal(calories), calories)
                    :{prot_g:null,fat_g:null,carbs_g:null,cycle:null};
  /* ⚖️ B3 : l'écart est calculé sur les macros RÉELLEMENT affichées — celles du jour, et l'autre bout
     du cycle séance/repos quand il existe. Aucune macro n'est modifiée pour le faire disparaître. */
  const inc=calculable?_cibleIncompatible(m.prot_g,m.fat_g,m.carbs_g,calories):null;
  const au=calculable&&m.cycle&&m.cycle.autre?_cibleIncompatible(m.prot_g,m.cycle.autre.fat_g,m.cycle.autre.carbs_g,calories):null;
  return{calories:calories!=null?calories:null,
         prot_g:m.prot_g,fat_g:m.fat_g,carbs_g:m.carbs_g,autoCalories:auto,
         isManual:!!manual, cycle:m.cycle||null,
         incompatible:(inc||au)?{ecart:inc?inc.ecart:0,macros:inc?inc.macros:null,ecrete:inc?inc.ecrete:null,
                                 autre:au?{jour:m.cycle.autre.jour,ecart:au.ecart,macros:au.macros,ecrete:au.ecrete}:null}:null,
         indisponible:manquants.length>0, manquants:manquants};
}
/* ⚖️ B3 — LA CIBLE EST-ELLE INCOMPATIBLE AVEC LES RÈGLES MACROS ACTUELLES ? (30/09/2026, lot Nutrition 1)
   ⛔⛔ LE DÉFAUT N'ÉTAIT PAS L'ÉCART, C'ÉTAIT LE SILENCE. P et L sont proportionnels au poids total, la
   cible ne l'est pas : quand 4P + 9L la dépasse, les glucides (le reste) sont écrêtés à 0 et les macros
   affichées dépassent la cible — 130 kg en perte et décharge : cible 1 932, macros 2 236 — sans que rien
   ne le dise. Le cycle séance/repos le produit aussi un jour de repos (lipides ajoutés, glucides déjà à 0).
   ⭐ DÉCISION DE MICHEL (30/09, après contre-vérification) : on ne CHANGE PAS les règles macros (pas de
   nouveau plancher, pas de réduction automatique) — on DIT l'écart, à l'écran et à Milo.
   ⛔ Deux conditions : une macro a été ÉCRÊTÉE à 0 (glucides ; lipides en kéto) ET la somme dépasse la
   cible de plus que 6 kcal. 6 kcal = l'arrondi maximal mesuré en mode standard, cycle séance/repos
   compris (−6 à +6 sur 233 280 profils), soit moins de 1,5 g de glucides.
   ⚠️ CE N'EST PAS UNE BORNE DE TOUT ARRONDI (corrigé le 30/09 après contre-vérification) : en LOW CARB,
   trois pourcentages arrondis séparément donnent jusqu'à +7 kcal (mesuré : 1 050 kcal → 66/79/53 g =
   1 057) sans que rien ne soit écrêté. C'est précisément pourquoi le seuil ne s'applique QU'AVEC un
   écrêtage : sans lui, l'écart n'est que de l'arrondi, et rien n'est signalé.
   Rend `null` si compatible, sinon `{ecart, macros, ecrete}` — `ecrete` nomme la macro RÉELLEMENT
   écrêtée (les glucides d'ordinaire ; les lipides en kéto), pour que les messages ne disent pas l'une
   pour l'autre. Un seul propriétaire, lu par l'écran, le réglage manuel et Milo (R2). */
const _ARRONDI_MACROS_KCAL=6;
function _cibleIncompatible(prot_g,fat_g,carbs_g,kcal){
  if(prot_g==null||fat_g==null||carbs_g==null||!(kcal>0)) return null;
  const somme=prot_g*4+fat_g*9+carbs_g*4, ecart=Math.round(somme-kcal);
  const ecrete=(carbs_g===0&&fat_g===0)?'glucides et lipides':(carbs_g===0?'glucides':(fat_g===0?'lipides':null));
  return (ecrete&&ecart>_ARRONDI_MACROS_KCAL)?{ecart,macros:Math.round(somme),ecrete}:null;
}

// ─── LES REPAS SUGGÉRÉS DOIVENT RESPECTER LE RÉGIME (02/08, retour Emma via Michel) ──────
// Mesuré avant correction : Emma est en KÉTO (18 g de glucides autorisés) et l'app lui proposait
// « pain complet », « légumineuses » et « quinoa » — 5 repas sur 6 contredisaient son régime.
// Un VÉGAN se voyait proposer œufs, yaourt et poulet (5 sur 6). L'app collectait le régime,
// calculait juste, le disait à Milo… et l'oubliait au moment de suggérer. C'est R4 : l'info doit
// descendre jusqu'au bout, sinon elle n'existe pas.
//
// Deux mécanismes, volontairement différents :
//  · le KÉTO a son PROPRE plan — substituer mot à mot donnerait « Œufs brouillés + œufs » ;
//  · les autres régimes gardent la structure du plan et changent l'ALIMENT (une source de
//    protéines reste une source de protéines) — c'est suffisant et ça reste maintenable.
const FOOD_MODE_LABELS={keto:'Cétogène (keto)',lowcarb:'Low carb',paleo:'Paléo',mediterraneen:'Méditerranéen'};
const FASTING_LABELS={'16-8':'16/8 (fenêtre de 8 h)','18-6':'18/6 (fenêtre de 6 h)','20-4':'20/4 (fenêtre de 4 h)'};
const KETO_MEALS=[
  [0.25,'🌅 Petit-déjeuner','Œufs brouillés au beurre + avocat — Démarrage sans glucides'],
  [0.10,'🥜 Collation','Amandes + fromage à pâte dure — Lipides et satiété'],
  [0.30,'🍽️ Déjeuner','Poulet à la crème + brocolis + huile d\'olive — Repas complet cétogène'],
  [0.10,'🧀 Collation 2','Yaourt grec entier + noix de macadamia'],
  [0.25,'🌙 Dîner','Saumon + épinards à la crème + avocat — Riche en oméga-3'],
];
// LOW CARB : moins strict que le kéto — les glucides restent, mais peu et bien placés
// (autour de l'entraînement, là où ils servent).
const LOWCARB_MEALS=[
  [0.25,'🌅 Petit-déjeuner','Œufs + avocat + quelques fruits rouges — Peu de glucides au réveil'],
  [0.10,'🥜 Collation','Fromage blanc + noix — Protéines et satiété'],
  [0.30,'🍽️ Déjeuner','Poulet + légumes verts + une portion de riz — Glucides mesurés'],
  [0.10,'⚡ Autour de la séance','Fruit + protéine — Les glucides là où ils servent'],
  [0.25,'🌙 Dîner','Poisson + légumes rôtis + huile d\'olive — Léger le soir'],
];
// PALÉO : ni céréales, ni laitages, ni produits transformés. Pas de répartition macro imposée —
// c'est une liste d'aliments, donc seuls les repas changent.
const PALEO_MEALS=[
  [0.25,'🌅 Petit-déjeuner','Œufs + patate douce + fruits — Sans céréales ni laitage'],
  [0.10,'🥜 Collation','Fruits à coque + fruit de saison'],
  [0.30,'🍽️ Déjeuner','Viande ou poisson + légumes + huile d\'olive — Aliments bruts'],
  [0.10,'🥑 Collation 2','Avocat + amandes'],
  [0.25,'🌙 Dîner','Poisson + légumes racines rôtis — Simple et non transformé'],
];
// MÉDITERRANÉEN : beaucoup de végétaux, poisson, huile d'olive. Le mieux documenté côté santé
// cardio-vasculaire — d'où sa place ici, sans en faire une promesse médicale.
const MEDITERRANEEN_MEALS=[
  [0.25,'🌅 Petit-déjeuner','Pain complet + huile d\'olive + tomates + fromage de brebis'],
  [0.10,'🍎 Collation','Fruits frais + une poignée de noix'],
  [0.30,'🍽️ Déjeuner','Poisson + légumes + pois chiches + huile d\'olive — Le cœur du modèle'],
  [0.10,'🫒 Collation 2','Yaourt nature + olives'],
  [0.25,'🌙 Dîner','Légumes farcis + lentilles + filet d\'huile d\'olive'],
];
const _MODE_MEALS={keto:KETO_MEALS,lowcarb:LOWCARB_MEALS,paleo:PALEO_MEALS,mediterraneen:MEDITERRANEEN_MEALS};
// [contrainte, ce qu'on remplace, par quoi]. Appliqué dans l'ordre : le premier qui matche gagne
// pour un aliment donné, donc on met les régimes les plus restrictifs en premier.
const _DIET_SWAPS=[
  // Végan : plus aucun produit animal
  // ⚠️ « Œufs brouillés » d'abord, sinon seul « Œufs » est remplacé et « brouillés » reste
  //    derrière : « Tofu brouillé brouillés » (vu au test croisé kéto + végan du 02/08).
  ['vegan',/Œufs brouillés/gi,'Tofu brouillé'],['vegan',/Œufs entiers|Œufs/gi,'Tofu'],['vegan',/Poulet\/thon|Poulet|Dinde/gi,'Tempeh'],
  ['vegan',/Saumon\/bœuf|Bœuf|Saumon|Poisson maigre|Poisson|Thon/gi,'Pois chiches'],
  ['vegan',/Whey|whey/gi,'protéine de pois'],['vegan',/Yaourt grec|Fromage blanc 0%|Fromage blanc/gi,'Yaourt de soja'],
  ['vegan',/lait entier/gi,'lait de soja'],
  // le miel est un produit animal : on le remplace par un sucre deja connu des tables
  ['vegan',/\bmiel\b/gi,'dattes'],
  // Les aliments du plan KÉTO (fromage, beurre, crème) : sans eux, le cas croisé kéto + végan
  // laissait passer « Amandes + fromage à pâte dure » — trouvé par le test croisé, pas à l'œil.
  ['vegan',/fromage à pâte dure/gi,'noix de cajou'],['vegan',/au beurre/gi,"à l'huile de coco"],
  ['vegan',/à la crème(?! de coco)/gi,'à la crème de coco'],
  ['sanslactose',/fromage à pâte dure/gi,'fromage affiné (sans lactose)'],
  ['sanslactose',/au beurre/gi,"à l'huile d'olive"],['sanslactose',/à la crème(?! de coco)/gi,'à la crème de coco'],
  // Végétarien : ni viande ni poisson, mais œufs et laitages restent
  ['vegetarien',/Poulet\/thon|Poulet|Dinde/gi,'Tofu'],['vegetarien',/Saumon\/bœuf|Bœuf|Saumon|Poisson maigre|Poisson|Thon/gi,'Œufs'],
  // Pescétarien : plus de viande, le poisson reste
  ['pescetarien',/Poulet\/thon|Poulet|Dinde/gi,'Poisson blanc'],['pescetarien',/Saumon\/bœuf|Bœuf/gi,'Saumon'],
  // Restrictions
  ['sansgluten',/pain complet|Pain complet/gi,'pain sans gluten'],['sansgluten',/Pâtes/gi,'Pâtes de riz'],
  ['sansgluten',/flocons d\'avoine|Avoine/gi,'Flocons de sarrasin'],['sansgluten',/céréale complète/gi,'riz complet'],
  ['sanslactose',/Yaourt grec|Fromage blanc 0%|Fromage blanc/gi,'Yaourt de soja'],
  ['sanslactose',/lait entier/gi,'lait sans lactose'],['sanslactose',/Whey|whey/gi,'protéine de pois'],
  ['sansporc',/Jambon/gi,'Blanc de dinde'],
  ['sansboeuf',/Saumon\/bœuf/gi,'Saumon'],['sansboeuf',/Bœuf/gi,'Poulet'],
];
// ─── ALIMENTS À ÉVITER (champ libre « Allergies / aliments à éviter ») ───────────────────
// Michel, 02/08 : « dans le profil aussi on met les aliments qu'on ne mange pas ». Mesuré :
// Emma déclarait « fruits à coque » et le plan kéto lui proposait « Amandes + fromage » puis
// « noix de macadamia » — 2 repas sur 5 contenaient précisément son allergène. Et la carte
// du profil PROMET juste en dessous : « jamais un aliment que tu ne manges pas ».
//
// ⚠️ Ici l'erreur peut être GRAVE (allergie) : on ne devine donc pas à sa place (R29).
//  · quand un remplacement évident existe, on l'applique ;
//  · dans TOUS les cas où l'aliment reste présent, on le SIGNALE au lieu de faire semblant.
// Une catégorie déclarée (« fruits à coque ») doit attraper ses membres (amandes, noix…) :
// sans ça, écrire la catégorie ne servirait à rien.
const _ALLERGENES={
  'fruits a coque':['amande','noix','noisette','macadamia','cajou','pistache','pecan'],
  'fruits de mer':['crevette','moule','huitre','crabe','homard','gambas','saint-jacques'],
  'arachide':['arachide','cacahuete'],
  'poisson':['saumon','thon','poisson','cabillaud','maquereau','sardine'],
  'oeuf':['oeuf','œuf'],
  'soja':['soja','tofu','tempeh','edamame'],
  'lactose':['lait','yaourt','fromage','whey','creme'],
  'gluten':['pain','pate','avoine','ble','seigle','orge','semoule','couscous'],
};
// Remplacements sûrs quand l'aliment évité apparaît dans NOS plans (jamais une invention :
// si on ne sait pas par quoi remplacer, on ne remplace pas — on signale).
const _EVIT_SWAPS=[
  [/amandes?/gi,'graines de courge'],[/noix de macadamia/gi,'olives'],[/noix de cajou/gi,'graines de tournesol'],
  [/\bnoix\b/gi,'graines de courge'],
];
function _normAli(t){return (t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();}
// Les termes réellement à éviter = ce que la personne a écrit + les membres des catégories.
function _termesAEviter(){
  const brut=_normAli(S.dietNotes||'').split(/[,;]/).map(x=>x.trim()).filter(x=>x.length>2);
  const out=[];
  brut.forEach(t=>{
    out.push(t);
    Object.keys(_ALLERGENES).forEach(cat=>{
      // « fruits à coque » écrit → on ajoute amande, noix, macadamia… ; et l'inverse marche aussi
      if(t.indexOf(cat)>=0||cat.indexOf(t)>=0) _ALLERGENES[cat].forEach(m=>out.push(m));
    });
  });
  return [...new Set(out)];
}
// Ce qui reste d'interdit dans une suggestion, APRÈS remplacement — sert à afficher l'alerte.
function mealAlertes(desc){
  const termes=_termesAEviter(); if(!termes.length)return [];
  const d=_normAli(desc);
  return termes.filter(t=>d.indexOf(t)>=0);
}
function _adaptMealDesc(desc){
  const actifs=[S.diet||'', ...(S.dietRestrictions||[])].filter(Boolean);
  let out=desc;
  // La casse du mot d'origine est conservée : « poulet » au milieu d'une phrase ne doit pas
  // devenir « Tofu » avec une majuscule parachutée.
  // Dans les DEUX sens : « poulet » ne doit pas devenir « Tofu » au milieu d'une phrase, et
  // « Amandes » en début de ligne ne doit pas devenir « graines de courge » en minuscule.
  const memeCasse=(orig,rempl)=>(/^[a-zàâäéèêëïîôöùûüç]/.test(orig)
    ? rempl.charAt(0).toLowerCase()+rempl.slice(1)
    : rempl.charAt(0).toUpperCase()+rempl.slice(1));
  _DIET_SWAPS.forEach(([contrainte,rx,par])=>{
    if(actifs.indexOf(contrainte)<0)return;
    out=out.replace(rx,m=>memeCasse(m,par));
  });
  // Aliments à éviter : on remplace SEULEMENT ce qu'on sait remplacer sans inventer.
  const evit=_termesAEviter();
  if(evit.length){
    _EVIT_SWAPS.forEach(([rx,par])=>{
      const test=_normAli(rx.source.replace(/\\b|\?|s\?/g,''));
      if(evit.some(t=>test.indexOf(t)>=0||t.indexOf(test.split(' ')[0])>=0))
        out=out.replace(rx,m=>memeCasse(m,par));
    });
  }
  return out;
}
/* ═══ LES PORTIONS DU PLAN DE REPAS (18/08/2026, retour Michel : « dans nutrition le plan
   alimentaire du jour il n'y a pas les proportions »).

   ⚠️⚠️ TOUT EN GRAMMES, JAMAIS EN NOMBRE DE PIÈCES — et ce n'est pas une préférence de style.
   Les descriptions passent par `_adaptMealDesc()`, qui REMPLACE des aliments (végan, sans
   gluten, allergies). « Œufs (3) » deviendrait « Tofu (3) » : trois tofus. Une quantité en
   grammes, elle, survit à la substitution ; c'est pourquoi les portions sont calculées
   APRÈS l'adaptation, sur l'aliment RÉELLEMENT affiché.

   ⚠️ ON N'INVENTE RIEN : un aliment absent de la table ne reçoit AUCUNE quantité (R29). Mieux
   vaut « + légumes » que « + légumes 137 g » sorti de nulle part. Et les bornes évitent
   l'absurde (« Avoine 12 g », « Riz 940 g ») quand les calories du repas sont extrêmes.

   Les grammes sont une SUGGESTION ; la ligne « P / G / L » du repas reste la référence. */
const _PORTIONS=[
  // [ motif , kcal/100 g , poids relatif , pas , mini , maxi , PORTION FIXE , liquide ]
  // ⚠️ La 7ᵉ colonne existe parce que répartir les calories AU PRORATA gonfle absurdement les
  //    aliments peu caloriques : un fruit à 60 kcal/100 g devait peser 280 g pour « prendre sa
  //    part » d'un petit-déjeuner. Les légumes et les fruits ont une portion STANDARD, et ce
  //    sont les aliments denses qui portent l'énergie du repas. (Mesuré, pas supposé.)
  // — féculents / céréales
  [/flocons de sarrasin|porridge|avoine/i,          370, 1.0, 10,  30, 150, 0, 0, 'cru'],
  [/p[âa]tes de riz|p[âa]tes compl[èe]tes|p[âa]tes/i,350, 1.1, 10,  40, 200, 0, 0, 'cru'],
  [/riz basmati|riz complet|riz blanc|riz/i,        350, 1.1, 10,  40, 200, 0, 0, 'cru'],
  [/quinoa/i,                                       368, 1.0, 10,  30, 150, 0, 0, 'cru'],
  [/semoule|couscous/i,                             360, 1.0, 10,  30, 150, 0, 0, 'cru'],
  [/pain sans gluten|pain complet|pain/i,           250, 0.8, 10,  30, 120, 0, 0, ''],
  [/patate douce/i,                                  86, 1.2, 10,  80, 350, 0, 0, 'cru'],
  [/pomme de terre/i,                                77, 1.2, 10,  80, 350, 0, 0, 'cru'],
  [/l[ée]gumineuses|lentilles|pois chiches|haricots rouges/i, 116, 1.0, 10, 50, 250, 0, 0, 'cuit'],
  [/barre c[ée]r[ée]ale maison|c[ée]r[ée]ale compl[èe]te/i, 350, 0.7, 10, 25, 120, 0, 0, ''],
  // — protéines animales
  [/blanc de dinde|dinde/i,                         110, 1.0, 10,  80, 250, 0, 0, 'cru'],
  [/poulet\/thon|poulet/i,                          120, 1.0, 10,  80, 250, 0, 0, 'cru'],
  [/b(œ|oe)uf/i,                                    180, 0.9, 10,  70, 220, 0, 0, 'cru'],   // ⚠️ « bœuf » = b+œ+u+f : `b[œo]euf` ne matchait JAMAIS
  [/saumon/i,                                       200, 0.9, 10,  70, 200, 0, 0, 'cru'],
  [/poisson blanc|poisson maigre|poisson|cabillaud|thon/i, 105, 1.0, 10, 80, 250, 0, 0, 'cru'],
  [/jambon/i,                                       120, 0.7, 10,  40, 150, 0, 0, ''],
  [/[œo]ufs? brouill[ée]s?|[œo]ufs? entiers?|[œo]ufs?/i,143, 0.9, 10, 50, 200, 0, 0, 'cru'],
  // — protéines végétales / substituts
  [/tofu brouill[ée]|tofu/i,                        145, 0.9, 10,  60, 250, 0, 0, ''],
  [/seitan/i,                                       140, 0.9, 10,  60, 200, 0, 0, ''],
  [/tempeh/i,                                       190, 0.9, 10,  50, 180, 0, 0, ''],
  // — laitages et poudres
  [/yaourt de soja|yaourt grec|yaourt/i,             90, 0.9, 10,  80, 300],
  [/fromage blanc 0%|fromage blanc/i,                75, 0.9, 10,  80, 350],
  [/fromage affin[ée][^,+]*|fromage [àa] p[âa]te dure|fromage/i, 380, 0.5, 5, 20, 80],
  [/prot[ée]ine de pois|whey shake|whey/i,          390, 0.6,  5,  15,  60],
  [/lait sans lactose|lait de soja|lait entier|lait/i, 62, 0.8, 10, 100, 400, 0, 1],
  // — lipides
  [/huile d'olive|huile de coco|huile olive|huile/i, 890, 0.25, 5,  5,  30, 0, 1],
  [/graines de courge|graines de tournesol/i,       560, 0.35, 5,  10,  50],
  [/noix de cajou|amandes?|noisettes?|\bnoix\b/i,   600, 0.35, 5,  10,  50],
  [/olives/i,                                       150, 0.4,  5,  20,  80],
  // — fruits et légumes
  [/banane/i,                                        90, 0.8, 10,  60, 250, 120],
  [/dattes/i,                                       280, 0.4,  5,  15,  80],
  [/fruits? secs?/i,                                300, 0.4,  5,  15,  80],
  [/jus de fruit/i,                                  45, 0.6, 10, 100, 400, 200, 1],
  [/miel/i,                                         320, 0.3,  5,  10,  50],
  [/fruits?/i,                                       60, 0.8, 10,  80, 300, 150],
  [/[ée]pinards|brocolis|haricots verts|concombre/i, 30, 0.7, 10, 100, 300, 150],
  [/l[ée]gumes? r[ôo]tis|l[ée]gumes? vapeur|l[ée]gumes? vari[ée]s|l[ée]gumes?/i, 35, 0.7, 10, 100, 350, 150],
];
/* Rend la description AVEC les portions. `desc` est déjà ADAPTÉE au régime : on quantifie
   donc ce que la personne verra vraiment, jamais l'aliment d'origine. */
function _portionner(desc, kcalRepas){
  if(!desc || !kcalRepas || kcalRepas<=0) return desc;
  const coupe=String(desc).split('—');
  const gauche=coupe[0], suffixe=coupe.slice(1).join('—');
  const items=gauche.split('+').map(x=>x.trim()).filter(Boolean);
  if(items.length<2) return desc;                     // une phrase, pas une liste d'aliments
  // on ne quantifie que ce qu'on CONNAÎT ; le reste passe tel quel
  const arrondi=(g,pas)=>Math.max(pas,Math.round(g/pas)*pas);
  const connus=items.map(txt=>{
    // ⚠️ Une quantité DÉJÀ ÉCRITE dans le plan a été posée exprès (« Amandes (20g) ») :
    //    on n'en superpose pas une seconde, on respecte la décision d'origine (R30).
    if(/\d\s*(g|ml|cl)\b|\(\s*\d/.test(txt)) return {txt,poids:0,fixe:0,dejaChiffre:true};
    const p=_PORTIONS.find(([rx])=>rx.test(txt));
    if(!p) return {txt,poids:0,fixe:0};
    const m=txt.match(p[0]);
    // ⚠️ « Saumon/bœuf » propose un CHOIX entre deux aliments : la quantité vaut pour les
    //    deux, elle se met donc AU BOUT (« Saumon/bœuf 70 g ») et jamais au milieu.
    const fin=/\//.test(txt) ? txt.length : m.index+m[0].length;
    return {txt,kcal100:p[1],poids:p[2],pas:p[3],min:p[4],max:p[5],fixe:p[6]||0,
            fin, liquide:!!p[7], etat:p[8]||''};
  });
  // les portions STANDARD (légumes, fruits) sont posées d'abord ; elles ne se disputent pas
  // les calories du repas, ce sont les aliments denses qui les portent
  let reste=kcalRepas;
  connus.forEach(c=>{ if(c.fixe){ c.g=c.fixe; reste-=c.fixe/100*c.kcal100; } });
  const total=connus.reduce((a,c)=>a+((c.fixe||c.dejaChiffre)?0:(c.poids||0)),0);
  if(!total && !connus.some(c=>c.g)) return desc;     // aucun aliment reconnu → on n'invente pas
  if(total>0){
    const dispo=Math.max(reste, kcalRepas*0.25);      // jamais moins d'un quart : sinon portions ridicules
    connus.forEach(c=>{
      if(c.fixe||c.dejaChiffre||!c.poids) return;
      const part=dispo*(c.poids/total);
      c.g=Math.min(c.max, Math.max(c.min, arrondi(part/c.kcal100*100, c.pas)));
    });
  }
  const out=connus.map(c=>{
    if(!c.g) return c.txt;                            // inconnu ou déjà chiffré : on laisse tel quel
    /* ⚠️ LA QUANTITÉ SE POSE JUSTE APRÈS L'ALIMENT, PAS À LA FIN DU MORCEAU. « Œufs brouillés
       à l'huile d'olive » est une PRÉPARATION : mettre « 200 g » au bout donnerait « …à
       l'huile d'olive 200 g », soit 200 g d'huile. Trouvé par le test croisé kéto + sans
       lactose, pas à l'œil. Et l'unité vient de la TABLE, jamais d'une relecture du texte :
       le mot « huile » apparaît dans cette phrase alors que l'aliment mesuré est l'œuf. */
    const unite=c.liquide?' ml':' g';
    /* ⚖️ L'ÉTAT EST ÉCRIT, JAMAIS CONVERTI (19/08/2026 — le défaut mesuré le 18/08).
       La table mélangeait le cru et le cuit SANS LE DIRE : riz 350 kcal/100 g (cru), pâtes 350
       (sèches), quinoa 368 (sec) — mais légumineuses 116 (**cuites**). Une ligne « Riz 80 g +
       lentilles 120 g » demandait donc de peser l'un cru et l'autre cuit, sans un mot.
       ⭐ ET CE N'EST PAS DU BRUIT QUI S'ANNULE SUR LA SEMAINE : c'est un biais SYSTÉMATIQUE,
       toujours dans le même sens — la seule classe d'erreur que « cohérence > réactivité » ne
       peut pas absorber. Des pâtes pesées cuites sur une valeur « sèche » comptent ×2,7.
       ⛔ ON NE CONVERTIT PAS, ON NOMME. Convertir supposerait un ratio d'absorption d'eau qu'on
       n'a pas (il dépend de la cuisson de chacun) — ce serait inventer un chiffre (R29). Écrire
       l'état coûte trois mots et rend la pesée reproductible.
       ⚠️ ET LA CONVENTION SUIT L'ALIMENT, PAS UNE RÈGLE GLOBALE : le riz s'achète sec et se pèse
       cru, les lentilles arrivent souvent cuites en boîte. Forcer une convention unique
       obligerait à mentir sur l'un des deux. Chaque ligne porte donc SON état, modifiable seule.
       ⚠️ « pesé cru / pesé cuit » est INVARIABLE, exprès : « (cuites) » pour les lentilles et
       « (cru) » pour le riz demanderait d'accorder en genre et en nombre un texte déjà passé par
       les substitutions de régime — un accord faux se verrait plus qu'il n'aiderait. Et la forme
       verbale dit l'ACTION à faire, pas seulement l'état de l'aliment. */
    const etat=c.etat?' ('+(c.etat==='cru'?'pesé cru':'pesé cuit')+')':'';
    return c.txt.slice(0,c.fin)+' '+c.g+unite+etat+c.txt.slice(c.fin);
  });
  return out.join(' + ')+(suffixe?' —'+suffixe:'');
}
/* ═══ LE PLAN CHANGE TOUS LES JOURS (18/08/2026, demande de Michel).

   ⚠️⚠️ AUCUN APPEL IA, et c'est un choix : ce bloc est calculé par l'app, HORS LIGNE et
   gratuitement. Le faire générer coûterait à chaque jour et ne marcherait plus à la salle
   sans réseau (règle d'or #4). Le « Plan de repas IA » existe déjà, séparément, pour ça.

   ⚠️⚠️ LES VARIANTES N'UTILISENT QUE DES ALIMENTS DÉJÀ PRÉSENTS DANS LES PLANS. C'est LA
   règle de sécurité de cette brique : chaque aliment doit être connu des tables de
   substitution (`_DIET_SWAPS`) ET d'allergènes (`_ALLERGENES`), sinon un végan voit de la
   viande ou quelqu'un qui a déclaré « fruits à coque » voit des amandes — c'est le bug
   d'Emma du 02/08. En n'introduisant AUCUN mot nouveau, le risque est nul par construction.
   ⛔ Deux pièges relevés en écrivant : « Thon » SEUL n'est couvert par aucune substitution
   (seul « Poulet/thon » l'est), et « Porridge » n'a pas d'équivalent sans gluten. Ne pas
   les employer dans une variante.

   La variante du jour est choisie par la DATE : elle change chaque jour, mais elle est
   stable toute la journée — sinon le plan changerait à chaque affichage. */
function _jourPlan(d){
  try{
    const s=d||((typeof today==='function')?today():new Date().toISOString().slice(0,10));
    const t=new Date(s+'T12:00:00');
    return Math.floor((t-new Date(t.getFullYear(),0,0))/864e5);   // quantième de l'année
  }catch(e){ return 0; }
}
/* Un repas peut porter UNE description (comportement d'origine) ou PLUSIEURS : on prend
   celle du jour. Les deux formes cohabitent — inutile de convertir tous les plans. */
function _varianteDuJour(desc, jour){
  if(!Array.isArray(desc)) return desc;
  if(!desc.length) return '';
  return desc[((jour%desc.length)+desc.length)%desc.length];
}
/* 🏋️ EST-CE UN JOUR DE SÉANCE, ET À QUELLE HEURE ? (21/08/2026) — Michel : « ok maintenant le
   plan de repas les jours de séance ».
   ⭐⭐ LE DÉFAUT EST DANS LES DEUX SENS, et c'est ce qui le rendait invisible :
     · les plans muscle / force / endurance affichent « ⚡ Pré-entraînement » et
       « 💪 Post-entraînement » **TOUS LES JOURS**, y compris un dimanche de repos — soit
       jusqu'à **40 % des calories du jour** (force : 15 % + 25 %) rangées autour d'une séance
       qui n'existe pas ;
     · le plan perte, lui, n'en a **AUCUN**, même un jour de squat lourd.
   *Un plan qui parle d'entraînement un jour de repos n'est pas juste inutile : il apprend à ne
   plus lire les intitulés.*
   ⛔ TROIS SOURCES, DANS L'ORDRE DE CERTITUDE : la séance FAITE (elle a eu lieu, on a l'heure)
   → la séance EN COURS → la séance ANNONCÉE (prévue, donc sans heure). On ne devine jamais un
   jour de séance à partir d'un jour de la semaine : ce serait supposer un rythme (R29).
   ⚠️ L'heure est lue avec le repli `startHour` → horodatage, comme ailleurs dans l'app. Deux
   variantes de ce repli existent déjà (app.js badges, tracking.js matin/soir) avec des nuances
   qui leur sont propres ; les unifier ici changerait leur comportement pour une version qui
   parle de repas — c'est exactement R14. On note la dette au lieu de la payer au mauvais
   moment : à traiter à part. */
function _heureSeance(s){
  try{
    if(!s) return null;
    if(typeof s.startHour==='number' && s.startHour>=0 && s.startHour<=23) return s.startHour;
    const t=s.ts||s.startTs||s.id;
    if(!t) return null;
    const h=new Date(t).getHours();
    return (h>=0&&h<=23)?h:null;
  }catch(e){ return null; }
}
function jourSeance(){
  try{
    const t=(typeof today==='function')?today():new Date().toISOString().slice(0,10);
    const faite=_seancesTrain().find(s=>s&&s.date===t);   // 🚶 sans les activités (`_estAutre`) : une marche n'est pas un « jour de séance »
    if(faite) return {seance:true, heure:_heureSeance(faite), source:'faite'};
    if(S.wkt && S.wkt.date===t) return {seance:true, heure:_heureSeance(S.wkt), source:'encours'};
    const pl=(typeof plannedSession==='function')?plannedSession():null;
    if(pl && pl.date===t) return {seance:true, heure:null, source:'annoncee'};
    return {seance:false, heure:null, source:'repos'};
  }catch(e){ return {seance:false, heure:null, source:'repos'}; }
}
/* ⛔ RETIRER UN REPAS NE RETIRE JAMAIS SES CALORIES — elles sont redistribuées sur les repas
   restants. Sinon on afficherait une journée incomplète, ce qui pousse à sous-manger : c'est
   déjà la règle écrite pour le jeûne intermittent, et il n'y a aucune raison qu'elle change
   selon la raison du retrait. Une seule fonction pour les deux usages (R2) : deux copies
   finiraient par ne plus redistribuer pareil, et personne ne le verrait. */
function _retirerRepas(plan, estAretirer){
  const restants=plan.filter(r=>!estAretirer(r));
  if(!restants.length) return plan;                 // on ne rend JAMAIS une journée vide
  const perdu=plan.filter(estAretirer).reduce((a,[p])=>a+p,0);
  if(!(perdu>0)) return restants;
  const bonus=perdu/restants.length;
  return restants.map(([p,nom,d])=>[p+bonus,nom,d]);
}
const _REPAS_SEANCE=/pré-entraînement|post-entraînement/i;
/* @param jourForce — n'existe QUE pour les tests : il leur permet de parcourir TOUTES les
   variantes. Sans lui, un test de régime ne vérifierait que la variante du jour où il
   tourne, et une variante dangereuse ne sortirait que certains jours. */
function getMeals(macros,phase,jourForce){
  const goal=S.goal||'muscle';
  const _jour=(jourForce==null)?_jourPlan():jourForce;
  const plans={
    muscle:[
      [0.20,'🌅 Petit-déjeuner',['Avoine + œufs + fruit — Glucides complexes',
        'Pain complet + œufs + banane — Départ rapide',
        'Yaourt grec + avoine + fruit — Frais et protéiné']],
      [0.10,'🍎 Collation matin',['Yaourt grec + noix — Protéines rapides',
        'Fromage blanc 0% + amandes — Satiété longue',
        'Whey + banane — Le plus rapide']],
      [0.25,'🍽️ Déjeuner',['Riz + poulet + légumes — Repas complet',
        'Pâtes + bœuf + légumes vapeur — Plus dense',
        'Quinoa + saumon + brocolis — Oméga 3']],
      [0.15,'⚡ Pré-entraînement',['Banane + flocons d\'avoine — Énergie maximale',
        'Pain complet + miel — Sucre disponible vite',
        'Riz blanc + dattes — Charge glycogène']],
      [0.20,'💪 Post-entraînement',['Whey + riz + banane — Récupération anabolique',
        'Poulet + patate douce + légumes — Vrai repas de récup',
        'Yaourt grec + fruit + miel — Léger et efficace']],
      [0.10,'🌙 Dîner',['Saumon/bœuf + légumes + patate douce',
        'Poisson maigre + haricots verts + quinoa',
        'Œufs + épinards + riz complet']],
    ],
    perte:[
      [0.25,'🌅 Petit-déjeuner',['Œufs entiers + épinards + pain complet — Rassasiant, riche en protéines',
        'Fromage blanc 0% + fruit + avoine — Volume et satiété',
        'Œufs + légumes + pain complet — Salé, tient au corps']],
      [0.10,'🍎 Collation',['Fromage blanc 0% + concombre — Volume sans calories',
        'Yaourt grec + fruit — Frais et léger',
        'Whey + concombre — Protéines pures']],
      [0.30,'🍽️ Déjeuner',['Poulet/thon + légumes vapeur + légumineuses — Satiété maximale',
        'Dinde + brocolis + quinoa — Léger et complet',
        'Poisson maigre + légumes + lentilles — Faible densité']],
      [0.10,'🍎 Collation 2',['Amandes (20g) + whey shake — Anti-fringales',
        'Yaourt grec + noix — Coupe-faim gras/protéines',
        'Fromage blanc 0% + fruit — Sucré sans excès']],
      [0.25,'🌙 Dîner',['Poisson maigre + légumes rôtis + quinoa — Faible IG',
        'Œufs + épinards + patate douce — Réconfortant',
        'Poulet + haricots verts + lentilles — Protéines et fibres']],
    ],
    force:[
      [0.20,'🌅 Petit-déjeuner',['Avoine + œufs + lait entier — Base énergétique dense',
        'Œufs + pain complet + lait entier — Simple et lourd',
        'Avoine + whey + banane — Rapide avant une grosse journée']],
      [0.15,'⚡ Pré-entraînement',['Riz blanc + bœuf + banane — Charge glycogène maximale',
        'Pâtes + poulet + miel — Carburant classique',
        'Riz blanc + dattes + whey — Léger sur l\'estomac']],
      [0.25,'🍽️ Déjeuner',['Pâtes + poulet + huile olive — Carburant pour les charges lourdes',
        'Riz + bœuf + légumes — Dense en protéines',
        'Patate douce + saumon + épinards — Récup et micronutriments']],
      [0.25,'💪 Post-entraînement',['Whey + riz blanc + dattes — Récupération rapide',
        'Poulet + riz + fruit — Vrai repas de récup',
        'Yaourt grec + avoine + miel — Facile à avaler']],
      [0.15,'🌙 Dîner',['Œufs + patate douce + légumes — Récupération nocturne',
        'Saumon/bœuf + quinoa + brocolis',
        'Dinde + riz + haricots verts']],
    ],
    equilibre:[
      [0.25,'🌅 Petit-déjeuner',['Œufs + avoine + fruits — Équilibre parfait macro/micro',
        'Yaourt grec + pain complet + fruit — Léger et complet',
        'Œufs + épinards + avoine — Salé, riche en fibres']],
      [0.30,'🍽️ Déjeuner',['Protéine + céréale complète + légumes variés — Coloré et complet',
        'Poulet + quinoa + légumes vapeur — Simple et net',
        'Poisson maigre + riz + brocolis — Digeste']],
      [0.15,'🍎 Collation',['Yaourt grec + noix ou fruit de saison',
        'Fromage blanc 0% + fruit',
        'Amandes (20g) + banane']],
      [0.30,'🌙 Dîner',['Poisson + légumes + riz complet ou lentilles',
        'Œufs + légumes rôtis + patate douce',
        'Dinde + haricots verts + quinoa']],
    ],
    endurance:[
      [0.25,'🌅 Petit-déjeuner',['Porridge + miel + banane + fruit sec — Réserve glycogène',
        'Avoine + lait entier + fruit sec — Même but, autre texture',
        'Pain complet + miel + banane — Rapide avant de partir']],
      [0.15,'⚡ Pré-entraînement',['Barre céréale maison + jus de fruit — Énergie rapide',
        'Banane + dattes — Le plus simple',
        'Pain complet + miel — Sucre disponible vite']],
      [0.25,'🍽️ Déjeuner',['Pâtes complètes + thon + légumes — Glucides dominants',
        'Riz + poulet + légumes vapeur — Digeste avant l\'effort',
        'Quinoa + saumon + épinards — Plus de micronutriments']],
      [0.20,'💪 Post-entraînement',['Boisson récup + banane + pain complet — Réhydratation',
        'Whey + riz + fruit — Reconstruction',
        'Yaourt grec + avoine + miel — Sucres et protéines']],
      [0.15,'🌙 Dîner',['Riz + poulet + légumes — Reconstruction musculaire nocturne',
        'Poisson maigre + patate douce + haricots verts',
        'Œufs + quinoa + légumes rôtis']],
    ],
  };
  // Le KÉTO prime sur l'objectif : sa structure de repas est dictée par les macros (5/15/80),
  // pas par le but recherché — un plan « force » plein de riz n'aurait aucun sens en cétogène.
  // Le MODE alimentaire prime sur l'objectif : un plan « force » plein de riz n'aurait aucun
  // sens en cétogène, ni un petit-déjeuner de céréales en paléo.
  const plan=_MODE_MEALS[S.foodMode]||(S.keto?KETO_MEALS:null)||(plans[goal]||(goal==='recomp'?plans.perte:plans.muscle)); // recomp → plan orienté satiété/perte de gras
  // ── JEÛNE INTERMITTENT : ce n'est PAS une question de macros mais d'HORAIRES. Les calories
  // de la journée ne changent pas — elles se concentrent dans la fenêtre où l'on mange. Le
  // petit-déjeuner disparaît donc, et ses calories sont redistribuées sur les repas restants
  // (sinon on afficherait une journée incomplète, ce qui pousserait à sous-manger).
  let plan2=plan;
  if(S.fasting){
    const FEN={'16-8':'12 h → 20 h','18-6':'13 h → 19 h','20-4':'15 h → 19 h'}[S.fasting]||'';
    const avant=plan2;
    plan2=_retirerRepas(plan2, ([,nom])=>/petit-déjeuner/i.test(nom));
    if(plan2!==avant) plan2=plan2.map(([p,nom,d],i)=>
      [p, (i===0?'⏳ Rupture du jeûne'+(FEN?' ('+FEN.split('→')[0].trim()+')':''):nom), d]);
  }
  /* 🏋️ LES REPAS D'ENTRAÎNEMENT N'EXISTENT QUE LES JOURS D'ENTRAÎNEMENT (21/08/2026).
     ⛔ ET LES CALORIES DU JOUR NE CHANGENT PAS D'UN KCAL : elles sont redistribuées, jamais
     retirées. *On corrige un intitulé qui ment, on ne modifie pas ce que quelqu'un mange* —
     changer un apport sans le dire est exactement l'erreur qui touche la personne (R29).
     ⚠️ PORTÉE HONNÊTE, à ne pas surestimer : les plans `perte` et `recomp` n'ont AUCUN repas
     pré/post, donc pour eux **rien ne change**, même un jour de séance. Leur en ajouter
     supposerait d'écrire du contenu nouveau (et de trancher s'il est pertinent en déficit) —
     c'est une autre décision, elle n'est pas prise ici.
     ⛔ ET ON NE RÉORDONNE PAS LA JOURNÉE selon l'heure : une séance à 7 h devrait logiquement
     placer le pré-entraînement avant le petit-déjeuner. C'est vrai, et ce n'est PAS fait —
     déplacer des repas dans la liste touche tous les plans, tous les régimes et le jeûne à la
     fois. Le retrait est écrit ici pour ne pas être relu comme un oubli (R30). */
  const _js=jourSeance();
  if(!_js.seance){
    plan2=_retirerRepas(plan2, ([,nom])=>_REPAS_SEANCE.test(nom));
  }else if(_js.heure!=null){
    /* ⭐ ON NOMME L'HEURE RÉELLE, ON N'EN INVENTE PAS UNE. Écrire « vers 17 h » pour un
       pré-entraînement supposerait de connaître la durée de la séance — on ne l'a pas au
       moment du plan, et pour une séance seulement ANNONCÉE on n'a même pas l'heure. Dire
       « avant ta séance de 18 h » est vrai dans tous les cas où on l'affiche. */
    const h=_js.heure+' h';
    plan2=plan2.map(([p,nom,d])=>{
      if(/pré-entraînement/i.test(nom))  return [p, nom+' — avant ta séance de '+h, d];
      if(/post-entraînement/i.test(nom)) return [p, nom+' — après ta séance de '+h, d];
      return [p,nom,d];
    });
  }
  return plan2.map(([pct,name,descBrut])=>{
    const desc0=_varianteDuJour(descBrut,_jour);
    const kcal=Math.round(macros.calories*pct);
    // ⚠️ ORDRE OBLIGATOIRE : on ADAPTE au régime, PUIS on quantifie. L'inverse collerait les
    // grammes sur l'aliment d'origine, et la substitution laisserait une quantité qui ne
    // correspond plus à ce qui est affiché.
    const desc=_portionner(_adaptMealDesc(desc0), kcal);
    const prot=Math.round(macros.prot_g*pct);
    const carbs=Math.round(macros.carbs_g*pct);
    const fat=Math.round(macros.fat_g*pct);
    return{name,desc,kcal,prot,carbs,fat};
  });
}

