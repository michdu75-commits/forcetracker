/* 🧪 CLONE DE TEST — garde posée par tools/clone_build.py : sans isolement VÉRIFIÉ, ce script ne démarre pas. */
if(!window.__FT_CLONE_ISOLE__){try{if(window.__FT_CLONE__){document.documentElement.innerHTML='<body style="font:16px system-ui,sans-serif;padding:24px;background:#111;color:#fff"><h3>Clone de test : isolation non garantie sur ce navigateur</h3><p>'+String(window.__FT_CLONE_ECHECS__||'')+'</p><p>Le clone ne démarre pas : tes vraies données ne sont pas touchées.</p></body>';}else{document.documentElement.innerHTML='';location.replace('../');}}catch(e){}throw new Error('clone : isolation absente');}
/*!
 * Force Tracker — © 2026 Michel (michdu75@gmail.com). Tous droits réservés.
 * Code propriétaire. Toute reproduction, copie, distribution ou réutilisation,
 * totale ou partielle, est INTERDITE sans autorisation écrite de l'auteur.
 * All Rights Reserved — unauthorized copying or reuse is prohibited.
 */
// ─── SUPPLÉMENTS & PROTÉINES ──────────────────────────────────
/* 💊 LE DÉFAUT EST L'ENTRETIEN, PLUS LA CHARGE (19/08/2026).
   Découvert grâce à une revue UX extérieure : mes trois captures « entretien / dose à 8 g /
   charge » étaient IDENTIQUES, et c'est en cherchant pourquoi que le défaut est apparu — la
   fiche s'ouvrait sur la phase de CHARGE, donc l'app recommandait **20 g/jour, 4 × 5 g** à
   quiconque ouvrait simplement l'onglet.
   ⚠️⚠️ ET ÇA CONTREDISAIT L'APP ELLE-MÊME : depuis ft-v910 elle AVERTIT au-delà de 5 g — elle
   affichait donc par défaut quatre fois la dose qu'elle signale quand on la règle à la main
   (R2 : deux endroits qui disent l'inverse l'un de l'autre).
   ⚠️ La charge n'est pas retirée : elle reste à un appui. C'est le DÉFAUT qui change, et il n'a
   jamais eu de raison d'être la dose la plus haute — la charge n'a jamais fait mieux que
   l'entretien, seulement plus vite (Hultman 1996). */
let creatPhase = 'maintenance';

// ⚠️ Les 5 fonctions suppléments (renderSupplements, renderCreatine, renderWhey,
// setCreatPhase, updateProteinBar) vivent PLUS BAS dans ce fichier (une seule
// définition chacune). Un premier jeu de définitions vivait ici : il était MORT
// (écrasé silencieusement par le second) — retiré le 31/07/2026 (ft-v686), sinon
// on éditait la version fantôme sans effet.

// ─── CARDIO ───────────────────────────────────────────────────
const CARDIO_MET={
  elliptique:{leger:4.0,modere:6.0,intense:8.5},
  tapis:     {leger:3.5,modere:5.5,intense:9.5},
  velo:      {leger:4.0,modere:6.8,intense:10.0},
  rameur:    {leger:4.5,modere:7.0,intense:10.5},
  corde:     {leger:6.0,modere:9.0,intense:12.0},
  autre:     {leger:3.5,modere:5.5,intense:8.0},
};
const CARDIO_LABELS={elliptique:'Elliptique',tapis:'Tapis',velo:'Vélo',rameur:'Rameur',corde:'Corde',autre:'Autre'};
/* ⛔ 04/09/2026 — LES TROIS INTENSITÉS ONT UN NOM, ET UN SEUL PROPRIÉTAIRE (R2).
   Elles étaient écrites en clair DANS le rendu des boutons, et nulle part ailleurs : partout où
   l'app reparlait de ce cardio (l'historique, le contexte de Milo), c'est la CLÉ qui sortait —
   « Tapis 45 min (modere) », sans accent. *Une valeur technique affichée telle quelle se
   remarque le jour où on la met en évidence, pas avant.* */
const CARDIO_INTENSITES={leger:'Léger',modere:'Modéré',intense:'Intense'};

function calcCardioKcal(c){
  if(!c||!c.duration)return 0;
  const met=(CARDIO_MET[c.type||'elliptique']||CARDIO_MET.autre)[c.intensity||'modere'];
  return Math.round(met*(S.bw||80)*(c.duration/60));
}

/* ═══ 🔥 CALORIES D'UNE ACTIVITÉ — ESTIMÉE · SAISIE · RETENUE (05/11/2026, mission de Michel — `docs/AUTRE-ACTIVITE-CALORIES.md`) ═══
   LA RÈGLE, UNE SEULE POUR LE CARDIO ET POUR « AUTRE ACTIVITÉ » : l'app ESTIME ; la personne peut SAISIR la valeur de sa montre
   (calories d'ACTIVITÉ seulement — le métabolisme de repos n'en fait pas partie) ; cette valeur REMPLACE l'estimation, elle ne s'y ajoute
   JAMAIS. Une seule valeur est RETENUE, et c'est elle que tous les écrans, bilans et Milo lisent (`calories`, `calData.cardio|autre`).
   Sur un bloc (`cardio`, `cardioAvant`, `autre`) :
     · kcalEst   — l'estimation FT, FIGÉE. Elle ne change que si la personne change le type, l'intensité ou la durée : jamais parce que le poids
                   a changé, jamais parce qu'on rouvre et réenregistre (même principe que F21, `setup.js`) ;
     · kcalPoids — le poids (kg) avec lequel elle a été calculée : c'est LUI, et non le poids du jour, qui sert à la recalculer ;
     · kcalMode  — comment elle a été calculée (`met1` = MET × poids × durée) ;
     · kcalMan   — la valeur SAISIE ; absente tant que rien n'est saisi. ⛔ 0 est une saisie : `kcalMan===0` existe et se lit 0 (≠ absent).
   Un bloc ANCIEN n'a aucun de ces champs : il se lit exactement comme avant (`calcCardioKcal`) tant qu'on n'y saisit rien.
   ⛔ Le moteur de la musculation n'est PAS touché (`calcSessionCalories` reste gelé, consigne de Michel) : il est seulement APPELÉ. */
const KCAL_MAN_MAX=10000;   // borne d'une valeur saisie (kcal) : au-delà, c'est une faute de frappe (12 h de course à 11 MET et 150 kg ≈ 19 800 — hors usage)
const KCAL_MODE='met1';     // « MET × poids × durée » : le mode d'estimation d'aujourd'hui (un autre mode aurait sa propre étiquette)
/* Le barème des « autres activités » — Compendium of Physical Activities, édition 2024 (valeurs lues dans des extraits du site, qui n'est pas joignable
   depuis le conteneur : À VALIDER par Michel, décision E1 de `docs/AUTRE-ACTIVITE-CALORIES.md`). Léger / modéré / intense, comme `CARDIO_MET`.
   marche 2,5 mph = 3,0 · 2,8-3,4 mph = 3,8 · 3,5-3,9 mph = 4,8 ; marche sportive 3,5-3,9 = 4,8 · 4,0-4,4 = 5,5 · 4,5-4,9 = 7,0 ;
   randonnée « hiking, cross country » = 6,0 ; balade <2 mph = 2,0 · 2,5 mph = 3,0 · « walking for pleasure » = 3,5 ;
   vélo de loisir 5,5 mph = 3,5 · <10 mph = 4,0 · 10-11,9 mph = 6,8 ; vélo sportif 10-11,9 = 6,8 · 12-13,9 = 8,0 · 14-15,9 = 10,0 ;
   course 4-4,2 mph = 6,5 · 5-5,2 mph = 8,5 · 7 mph = 11,0.
   ⛔ `CARDIO_MET` n'est pas modifié (aucun correctif MET sans décision de Michel) ; « Autre » réutilise SON barème — pas un deuxième barème générique. */
const AUTRE_MET={
  marche:         {leger:3.0, modere:3.8, intense:4.8},
  marche_sportive:{leger:4.8, modere:5.5, intense:7.0},
  randonnee:      {leger:4.8, modere:6.0, intense:7.0},
  balade:         {leger:2.0, modere:3.0, intense:3.5},
  velo_loisir:    {leger:3.5, modere:4.0, intense:6.8},
  velo_sportif:   {leger:6.8, modere:8.0, intense:10.0},
  course:         {leger:6.5, modere:8.5, intense:11.0},
  autre:          CARDIO_MET.autre,
};
/* Les types proposés, dans l'ordre d'affichage : [clé, libellé, icône]. La liste est OUVERTE : un nouveau type = une ligne ici et une ligne dans AUTRE_MET. */
const AUTRE_TYPES=[['marche','Marche','🚶'],['marche_sportive','Marche sportive','⚡'],['randonnee','Randonnée','🥾'],['balade','Balade','🌳'],
  ['velo_loisir','Vélo loisir','🚲'],['velo_sportif','Vélo sportif','🚴'],['course','Course à pied','🏃'],['autre','Autre','✨']];
function autreLabel(a){
  if(!a)return 'Activité';
  if(a.type==='autre'&&a.libelle&&String(a.libelle).trim())return String(a.libelle).trim();
  const t=AUTRE_TYPES.find(x=>x[0]===a.type); return t?t[1]:'Activité';
}
function autreIcone(a){ const t=AUTRE_TYPES.find(x=>x[0]===(a&&a.type)); return t?t[2]:'✨'; }
// Le MET d'un bloc selon sa famille : une intensité inconnue retombe sur « modéré » (jamais NaN).
function _metBloc(famille,b){
  const t=famille==='autre'
    ? (AUTRE_MET[b.type]||AUTRE_MET.autre)
    : (CARDIO_MET[b.type||'elliptique']||CARDIO_MET.autre);
  const v=t[b.intensity||'modere'];
  return (typeof v==='number')?v:t.modere;
}
// L'estimation FT d'un bloc (kcal entiers) : MET × poids × durée. `poids` absent → poids actuel, 80 kg à défaut (comme `calcCardioKcal`).
function kcalEstimerBloc(b,famille,poids){
  if(!b||!(+b.duration>0))return 0;
  const w=(+poids>0)?+poids:((+S.bw>0)?+S.bw:80);
  return Math.round(_metBloc(famille,b)*w*(+b.duration/60));
}
// Valide ce que la personne a tapé. Vide = pas de valeur saisie ; « 0 » = une saisie (valide) ; virgule décimale acceptée ; arrondi au kcal.
function kcalSaisieValide(txt){
  const t=String(txt==null?'':txt).trim().replace(',','.');
  if(t==='')return{etat:'vide'};
  if(!/^\d+(\.\d+)?$/.test(t))return{etat:'invalide',raison:'Entre un nombre de kcal (ex. 255)'};
  const n=Math.round(parseFloat(t));
  if(!isFinite(n)||n>KCAL_MAN_MAX)return{etat:'invalide',raison:'Valeur trop grande (maximum '+KCAL_MAN_MAX+' kcal)'};
  return{etat:'ok',valeur:n};
}
/* L'UNIQUE LECTEUR de « quelles calories pour ce bloc ? » (R2). Rend l'estimation, la saisie, la valeur RETENUE, son origine et si elle remplace.
   Un bloc ancien (sans `kcalEst`) : estimation = `calcCardioKcal` (poids actuel) — exactement l'ancien comportement. */
function kcalBloc(b){
  const vide={estimee:0,manuelle:null,retenue:0,origine:'estimee',remplacee:false,ancien:false,mode:null,poids:null};
  if(!b||!(+b.duration>0))return vide;
  const ancien=!(typeof b.kcalEst==='number'&&isFinite(b.kcalEst));
  const man=(typeof b.kcalMan==='number'&&isFinite(b.kcalMan)&&b.kcalMan>=0)?b.kcalMan:null;
  const est=ancien?calcCardioKcal(b):b.kcalEst;
  return{estimee:est,manuelle:man,retenue:man!=null?man:est,origine:man!=null?'manuelle':'estimee',remplacee:man!=null,
         ancien,mode:b.kcalMode||null,poids:(+b.kcalPoids>0)?+b.kcalPoids:null};
}
/* (Re)fige l'ESTIMATION d'un bloc. À appeler quand le type, l'intensité ou la durée CHANGENT — jamais pour un simple réenregistrement.
   `poids` : celui d'une séance en cours (le poids du jour). Absent → le poids déjà rangé sur le bloc, à défaut le poids actuel.
   Durée nulle : plus d'estimation à figer ; la valeur saisie, elle, est gardée (elle appartient à la personne). */
function kcalPoserEstimation(b,famille,poids){
  if(!b)return;
  if(!(+b.duration>0)){ delete b.kcalEst; delete b.kcalPoids; delete b.kcalMode; return; }
  const w=(+poids>0)?+poids:((+b.kcalPoids>0)?+b.kcalPoids:((+S.bw>0)?+S.bw:80));
  b.kcalPoids=Math.round(w*1000)/1000;
  b.kcalEst=kcalEstimerBloc(b,famille,b.kcalPoids);
  b.kcalMode=KCAL_MODE;
}
// Pose (ou retire, si vide) la valeur saisie. Rend {ok:true,etat:'saisie'|'estimation'} ou {ok:false,raison}. Une saisie invalide ne touche à rien.
function kcalPoserManuelle(b,txt){
  if(!b)return{ok:false,raison:'Rien à modifier'};
  const v=kcalSaisieValide(txt);
  if(v.etat==='invalide')return{ok:false,raison:v.raison};
  if(v.etat==='vide'){ delete b.kcalMan; return{ok:true,etat:'estimation'}; }
  b.kcalMan=v.valeur; return{ok:true,etat:'saisie'};
}
/* Les calories RETENUES des blocs cardio d'un enregistrement DÉJÀ RANGÉ, pour l'AFFICHAGE — jamais un recalcul au poids du jour.
   Un bloc ancien n'a pas d'estimation figée : sa part est celle que `calData.cardio` a rangée à l'enregistrement, répartie au prorata de l'effort
   (les estimations sont proportionnelles au poids : la répartition ne dépend pas du poids d'aujourd'hui). `original` = l'enregistrement tel qu'il est
   rangé quand `sess` est une copie en cours de modification : la part suit alors la VARIATION d'effort, comme la règle F21 (`_kcalApresEdition`). */
function kcalCardioAffichage(sess,original){
  const out={avant:null,apres:null,total:0,reconstitue:false};
  if(!sess)return out;
  const bl=[['avant',sess.cardioAvant],['apres',sess.cardio]].filter(([,b])=>b&&+b.duration>0);
  const anc=bl.filter(([,b])=>typeof b.kcalEst!=='number');
  const orig=original||sess;
  const rangee=+((orig.calData&&orig.calData.cardio)||0);
  const eCur={}; let sCur=0; anc.forEach(([m,b])=>{ eCur[m]=calcCardioKcal(b); sCur+=eCur[m]; });
  const oAnc=[orig.cardioAvant,orig.cardio].filter(b=>b&&+b.duration>0&&typeof b.kcalEst!=='number');
  const sOrig=oAnc.reduce((a,b)=>a+calcCardioKcal(b),0);
  const totalAnc=(rangee>0&&sOrig>0)?Math.round(rangee*sCur/sOrig):null;
  let reste=totalAnc, n=anc.length;
  bl.forEach(([m,b])=>{
    const kb=kcalBloc(b);
    if(kb.ancien){
      let part;
      if(totalAnc==null||!(sCur>0)){ part=kb.estimee; out.reconstitue=true; }   // rien de rangé : le seul chiffre disponible est celui d'aujourd'hui — et on le dit
      else { n--; part=(n>0)?Math.round(totalAnc*eCur[m]/sCur):reste; reste-=part; }
      out[m]=Object.assign({},kb,{estimee:part,retenue:kb.remplacee?kb.retenue:part});
    }else out[m]=kb;
    out.total+=out[m].retenue;
  });
  return out;
}
/* Donne à CHAQUE bloc cardio d'un enregistrement ancien son estimation figée (ce que `kcalCardioAffichage` montre) et le poids IMPLICITE qui la
   reproduit — jamais le poids du jour. À appeler AVANT de poser une première valeur saisie sur un enregistrement ancien : après, tous ses blocs sont
   des blocs « à valeurs figées », et le total se reconstruit par parties (`_kcalApresEdition`). Sans effet sur un enregistrement déjà normalisé. */
function kcalNormaliserSeance(sess,original){
  if(!sess)return false;
  const aff=kcalCardioAffichage(sess,original);
  let fait=false;
  [['avant',sess.cardioAvant],['apres',sess.cardio]].forEach(([m,b])=>{
    if(!b||!(+b.duration>0)||typeof b.kcalEst==='number'||!aff[m])return;
    const brut=_metBloc('cardio',b)*(+b.duration/60);
    b.kcalEst=aff[m].estimee;
    b.kcalPoids=(brut>0)?Math.round(1000*b.kcalEst/brut)/1000:((+S.bw>0)?+S.bw:80);
    b.kcalMode=aff.reconstitue?'reconstitue':KCAL_MODE;
    fait=true;
  });
  return fait;
}
// Un enregistrement porte-t-il des calories de bloc figées ou saisies ? (sinon : l'ancienne règle, à l'octet)
function _kcalAvecSaisie(s){
  return !!s&&[s.cardio,s.cardioAvant].some(b=>b&&+b.duration>0&&typeof b.kcalEst==='number');
}
/* L'éditeur de calories, UN SEUL pour les trois endroits (séance en cours, détail d'une séance, formulaire d'activité) — R2.
   o.k = `kcalBloc(...)` ou son équivalent d'affichage ; o.onSaisie = code d'un champ (`this.value`) ; o.onRetour = code du bouton « revenir ». */
function _kcalEditeurHtml(o){
  const k=o&&o.k; if(!k||!(k.estimee>0||k.remplacee))return '';
  const man=(k.manuelle!=null)?k.manuelle:'';
  return `<div class="kcal-ed" data-origine="${k.origine}" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--bg3);">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
      <span style="font-size:11.5px;color:var(--t3);">Estimation FT <b style="color:var(--t2);">≈ ${k.estimee} kcal</b></span>
      <span style="font-size:12px;color:var(--t2);">Retenu <b data-kcal-retenu style="color:var(--green);font-size:14px;">${k.retenue} kcal</b> <span style="font-size:10.5px;color:var(--t3);">${k.remplacee?'· valeur saisie':'· estimation'}</span></span>
    </div>
    <div style="display:flex;align-items:center;gap:6px;margin-top:6px;">
      <span style="font-size:11.5px;color:var(--t2);flex:1;line-height:1.3;">Calories de ta montre <span style="color:var(--t3);">(activité seule, sans le repos)</span></span>
      <input type="text" inputmode="decimal" autocomplete="off" value="${man}" data-kcal-man="${man}" placeholder="—" aria-label="Calories de ta montre pour cette activité, en kcal" onchange="${o.onSaisie}" style="width:74px;padding:6px 8px;border-radius:8px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:14px;font-weight:700;font-family:var(--font);text-align:center;">
      <span style="font-size:11.5px;color:var(--t3);">kcal</span>
    </div>
    ${k.remplacee?`<button type="button" class="btn btn-bg2" style="margin-top:6px;padding:5px 10px;font-size:11.5px;" onclick="${o.onRetour}">↩︎ Revenir à l'estimation</button>`:''}
  </div>`;
}
/* Une valeur de montre TAPÉE mais pas encore « validée » : le champ n'a pas perdu le focus (un bouton touché ne retire pas toujours le focus sur iPhone), donc `change` n'a pas eu lieu et le
   geste d'enregistrer lirait l'ANCIENNE valeur. On la lit AVANT d'enregistrer en rejouant le `change` du champ — le même code que la validation normale, jamais une seconde copie (R2).
   Rend `false` si la valeur tapée est invalide (le propriétaire du champ a déjà dit pourquoi) : on n'enregistre pas en l'ignorant. */
function kcalValiderChampsEnAttente(racine){
  let ok=true;
  try{
    const r=(typeof racine==='string')?document.querySelector(racine):racine; if(!r)return true;
    r.querySelectorAll('.kcal-ed input').forEach(i=>{
      /* ⛔ On compare à la valeur ENREGISTRÉE (`data-kcal-man`, posée au rendu), JAMAIS à `defaultValue` : l'app aligne `defaultValue` sur chaque frappe (« trick iOS » : plus de boîte
         « annuler la saisie ? », app.js, écouteur global `input`), donc `defaultValue` vaut toujours ce qui vient d'être tapé. */
      if(i.value.trim()===String(i.getAttribute('data-kcal-man')||'').trim())return;
      if(kcalSaisieValide(i.value).etat==='invalide')ok=false;
      i.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }catch(e){}
  return ok;
}
/* ═══ 🚶 AUTRE ACTIVITÉ — créer · consulter · modifier · supprimer (05/11/2026, mission de Michel — `docs/AUTRE-ACTIVITE-CALORIES.md`) ═══
   Une activité hors musculation (marche, randonnée, vélo, course…) est un ENREGISTREMENT de `S.sessions` portant un bloc `autre` — pas un tableau à part
   (le Code.js déployé jette tout champ racine inconnu ; il garde tel quel ce qui est DANS une séance). Aucune série, aucune répétition, aucun volume.
   Ses calories suivent la règle commune (`kcalBloc`) : estimation figée, valeur de la montre qui la remplace, une seule valeur retenue.
   Le formulaire travaille sur un BROUILLON (`_au`) : rien n'est écrit tant que « Enregistrer » n'est pas pressé, et un refus d'écriture (stockage plein)
   rend la main avec tout ce qui a été tapé. */
let _au=null, _auDelConfirm=false, _auDelTimer=null;
const AU_DUREE_MAX=1440;    // minutes (24 h)
const AU_DIST_MAX=1000;     // km
function _auPad(n){ return (n<10?'0':'')+n; }
function _auHeureMaintenant(){ const d=new Date(); return _auPad(d.getHours())+':'+_auPad(d.getMinutes()); }
// L'instant (ms) d'une activité : sa date et son heure LOCALES ; midi à défaut d'heure. Jamais d'UTC (une activité de 00 h 30 est du jour local).
function _auTs(date,heure){
  const [y,m,d]=String(date).split('-').map(Number);
  const [hh,mm]=(heure&&/^\d{2}:\d{2}$/.test(heure))?heure.split(':').map(Number):[12,0];
  return new Date(y,m-1,d,hh,mm,0,0).getTime();
}
// `ts` et `id` d'un enregistrement sont UN même nombre, unique : l'interface, le débrief, la fusion d'onglets et la restauration s'en servent chacun à sa façon.
function _auTsUnique(ts,sauf){
  let t=ts; const pris=x=>(S.sessions||[]).some(s=>s&&(s.ts===x||s.id===x)&&(s.ts||s.id)!==sauf);
  while(pris(t)) t++;
  return t;
}
function _auDateValide(d){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d||'')))return false;
  const [y,m,j]=d.split('-').map(Number), x=new Date(y,m-1,j);
  return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===j;
}
function _auNouveau(){
  return{id:null,type:'marche',intensity:'',dureeTxt:'',kcalEst:0,kcalPoids:(+S.bw>0?+S.bw:80),kcalMode:KCAL_MODE,kcalMan:undefined,
         date:today(),heure:_auHeureMaintenant(),distTxt:'',libelle:'',notes:''};
}
function _auDepuis(s){
  const a=s.autre||{};
  const man=(typeof a.kcalMan==='number'&&isFinite(a.kcalMan))?a.kcalMan:undefined;
  let est, poids=(+a.kcalPoids>0?+a.kcalPoids:(+S.bw>0?+S.bw:80));
  if(typeof a.kcalEst==='number'&&isFinite(a.kcalEst)) est=a.kcalEst;
  else{
    /* Un enregistrement venu d'AILLEURS (autre appareil, autre version) sans estimation figée ni valeur saisie : la valeur RANGÉE (`calories`) fait foi. On la garde telle quelle — c'est
       l'estimation, au poids implicite qui la reproduit — et jamais un recalcul au poids du jour : rouvrir puis réenregistrer ne doit pas la changer en silence. */
    const brut=_metBloc('autre',a)*((+a.duration||0)/60);
    if(man===undefined&&typeof s.calories==='number'&&isFinite(s.calories)&&s.calories>=0&&brut>0){ est=s.calories; poids=Math.round(1000*est/brut)/1000; }
    else est=kcalEstimerBloc(a,'autre',poids);
  }
  return{id:(s.ts||s.id),type:a.type||'autre',intensity:a.intensity||'',dureeTxt:String(a.duration||''),
         kcalEst:est,kcalPoids:poids,kcalMode:a.kcalMode||KCAL_MODE,kcalMan:man,
         date:s.date||today(),heure:a.heure||'',distTxt:(a.distance!=null?String(a.distance).replace('.',','):''),libelle:a.libelle||'',notes:a.notes||''};
}
function _auDuree(){ const d=parseInt(_au&&_au.dureeTxt,10); return d>0?d:0; }
// L'estimation suit le type, l'intensité et la durée — avec le poids RANGÉ dans le brouillon (celui de la création, jamais celui du jour pour une activité déjà enregistrée).
function _auRecalcul(){
  const d=_auDuree();
  _au.kcalEst=d>0?kcalEstimerBloc({type:_au.type,intensity:_au.intensity||undefined,duration:d},'autre',_au.kcalPoids):0;
}
function _auBloc(){ return{duration:_auDuree(),kcalEst:_au.kcalEst,kcalMan:_au.kcalMan,kcalPoids:_au.kcalPoids,kcalMode:_au.kcalMode}; }
function _auErr(msg){
  const e=document.getElementById('au-err'); if(!e)return;
  e.textContent=msg||''; e.style.display=msg?'block':'none';
}
function _auChip(actif,txt,onclick,extra){
  return `<button type="button" onclick="${onclick}" style="flex-shrink:0;padding:6px 12px;border-radius:20px;border:none;font-size:12.5px;font-family:var(--font);cursor:pointer;touch-action:manipulation;background:${actif?'var(--red)':'var(--bg3)'};color:${actif?'#fff':'var(--t2)'};${extra||''}">${txt}</button>`;
}
// Les morceaux qui changent avec les choix (jamais les champs de saisie : on ne les redessine pas sous les doigts).
function _auMaj(){
  if(!_au)return;
  const t=document.getElementById('au-types');
  if(t)t.innerHTML=AUTRE_TYPES.map(x=>_auChip(_au.type===x[0],x[2]+' '+x[1],"_auType('"+x[0]+"')")).join('');
  const lw=document.getElementById('au-libelle-wrap'); if(lw)lw.style.display=(_au.type==='autre')?'block':'none';
  const it=document.getElementById('au-int');
  if(it)it.innerHTML=['leger','modere','intense'].map(k=>_auChip(_au.intensity===k,CARDIO_INTENSITES[k],"_auInt('"+k+"')",'flex:1;')).join('');
  _auMajKcal();
  const del=document.getElementById('au-del-btn'); if(del)del.style.display=(_au.id!=null)?'block':'none';
}
function _auMajKcal(){
  const el=document.getElementById('au-kcal'); if(!el||!_au)return;
  if(!(_auDuree()>0)){ el.innerHTML='<div style="font-size:12px;color:var(--t3);padding:8px 2px;">Entre la durée : l\'estimation des calories apparaît ici.</div>'; return; }
  el.innerHTML=_kcalEditeurHtml({k:kcalBloc(_auBloc()),onSaisie:"_auSaisieKcal(this.value)",onRetour:"_auSaisieKcal('')"});
}
function _auType(k){ _au.type=k; _auRecalcul(); _auMaj(); }
function _auInt(k){ _au.intensity=(_au.intensity===k)?'':k; _auRecalcul(); _auMaj(); }   // facultative : retaper la même efface
function _auSurDuree(v){ _au.dureeTxt=v; _auRecalcul(); _auMajKcal(); }
function _auSaisieKcal(v){
  const r=kcalSaisieValide(v);
  if(r.etat==='invalide'){ _auErr(r.raison); _auMajKcal(); return; }
  _auErr('');
  _au.kcalMan=(r.etat==='ok')?r.valeur:undefined;
  _auMajKcal();
}
function openAutreActivite(id){
  const s=(id!=null)?(S.sessions||[]).find(x=>x&&(x.ts||x.id)===id&&_estAutre(x)):null;
  _au=s?_auDepuis(s):_auNouveau();
  _auDelConfirm=false; if(_auDelTimer){clearTimeout(_auDelTimer);_auDelTimer=null;}
  const set=(i,v)=>{ const e=document.getElementById(i); if(e)e.value=v; };
  set('au-date',_au.date); set('au-heure',_au.heure); set('au-duree',_au.dureeTxt); set('au-dist',_au.distTxt); set('au-libelle',_au.libelle); set('au-notes',_au.notes);
  const d=document.getElementById('au-date'); if(d)d.max=today();
  const ti=document.getElementById('au-title'); if(ti)ti.textContent=s?'Modifier l\'activité':'Autre activité';
  const su=document.getElementById('au-sub'); if(su)su.textContent=s?(autreIcone(s.autre)+' '+autreLabel(s.autre)):'Marche, vélo, randonnée, course…';
  const db=document.getElementById('au-del-btn'); if(db){db.textContent='🗑️ Supprimer';db.style.color='var(--red)';}
  _auErr(''); _auMaj();
  const ov=document.getElementById('ov-autre'); if(ov)ov.classList.add('open');
}
function closeAutreActivite(){
  const ov=document.getElementById('ov-autre'); if(ov)ov.classList.remove('open');
  _au=null; _auDelConfirm=false; if(_auDelTimer){clearTimeout(_auDelTimer);_auDelTimer=null;}
}
// Ce que la personne a tapé → des valeurs vérifiées, ou la raison du refus (rien n'est écrit tant que tout n'est pas bon).
function _auValider(){
  const lire=i=>{ const e=document.getElementById(i); return e?String(e.value||'').trim():''; };
  const date=lire('au-date'), heure=lire('au-heure');
  if(!_auDateValide(date))return{ok:false,raison:'Choisis la date de l\'activité'};
  if(date>today())return{ok:false,raison:'La date ne peut pas être dans le futur'};
  if(heure&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(heure))return{ok:false,raison:'Heure invalide (ex. 14:30)'};
  const duration=parseInt(_au.dureeTxt,10);
  if(!(duration>=1)||duration>AU_DUREE_MAX||!/^\d+$/.test(String(_au.dureeTxt).trim()))return{ok:false,raison:'Entre une durée en minutes (1 à '+AU_DUREE_MAX+')'};
  let distance=null; const dt=lire('au-dist').replace(',','.');
  if(dt!==''){ if(!/^\d+(\.\d+)?$/.test(dt)||!(parseFloat(dt)>0)||parseFloat(dt)>AU_DIST_MAX)return{ok:false,raison:'Distance invalide (km, de 0,1 à '+AU_DIST_MAX+')'}; distance=Math.round(parseFloat(dt)*100)/100; }
  return{ok:true,v:{date,heure:heure||'',duration,distance,type:_au.type,intensity:_au.intensity||'',
                    libelle:(_au.type==='autre')?lire('au-libelle').slice(0,40):'',notes:lire('au-notes').slice(0,500)}};
}
// Construit (ou met à jour) l'enregistrement. L'identité (`id` = `ts`) ne change JAMAIS après la création : seule la date/l'heure métier bouge.
function _auConstruire(v,ancien){
  const a={type:v.type,duration:v.duration};
  if(v.distance!=null)a.distance=v.distance;
  if(v.intensity)a.intensity=v.intensity;
  if(v.heure)a.heure=v.heure;
  if(v.libelle)a.libelle=v.libelle;
  if(v.notes)a.notes=v.notes;
  a.kcalEst=_au.kcalEst; a.kcalPoids=_au.kcalPoids; a.kcalMode=_au.kcalMode;
  if(typeof _au.kcalMan==='number')a.kcalMan=_au.kcalMan;
  const retenue=kcalBloc(a).retenue;
  const id=ancien?(ancien.ts||ancien.id):_auTsUnique(_auTs(v.date,v.heure));
  const rec=Object.assign({},ancien||{},{id:ancien?ancien.id:id,ts:ancien?ancien.ts:id,date:v.date,exs:[],exercises:[],volume:0,uniConv:1,
    duration:v.duration*60,progLabel:'',calories:retenue,calData:{total:retenue,autre:retenue},autre:a});
  if(v.heure)rec.startHour=+v.heure.slice(0,2); else delete rec.startHour;
  if(!ancien)rec.synced=true;   // rien à envoyer au classeur Google (pas de série) : la file de rattrapage n'a rien à reprendre
  return rec;
}
/* L'écriture, LOCAL D'ABORD (règle d'or #3) : si le téléphone refuse (stockage plein), tout est remis comme avant et le formulaire reste ouvert avec ce qui a été tapé.
   Puis la sauvegarde normale (`persist`) et le cloud (non bloquant). */
function _auPersister(retour){
  try{ localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500))); }
  catch(e){ try{ retour(); }catch(e2){} toast('Stockage plein : rien n\'a été enregistré. Fais de la place puis réessaie.','error'); return false; }
  persist();
  try{ if(typeof _cloudSyncSessions==='function')_cloudSyncSessions(); }catch(e){}
  return true;
}
// Rafraîchit ce qui montre des activités (liste de Progrès, Accueil) ; la navigation reconstruit les autres écrans à l'arrivée.
function _auRafraichir(){
  try{ if(document.getElementById('sess-list')&&typeof renderSessions==='function')renderSessions(); }catch(e){}
  try{ if(typeof renderHome==='function')renderHome(); }catch(e){}
}
/* Le filet multi-onglets de `state.js` (`_ftAutreOnglet`) ne couvre que `persist()`. Nos écritures « locales d'abord » (`_auPersister`) passent AVANT lui : un onglet resté ouvert
   avec une liste périmée aurait écrasé ce qu'un autre onglet venait d'enregistrer. On absorbe donc d'abord ce qui est sur le disque (union par identité, la mémoire gagne à égalité),
   PUIS on applique le geste — jamais l'inverse : fusionner après une suppression la ressusciterait. */
function _auAbsorberAutreOnglet(){
  try{ if(typeof _ftAutreOnglet!=='undefined'&&_ftAutreOnglet&&typeof _fusionnerAvecLeDisque==='function'){ _ftAutreOnglet=false; _fusionnerAvecLeDisque(); } }catch(e){}
}
function autreEnregistrer(){
  if(!_au)return;
  if(!kcalValiderChampsEnAttente('#ov-autre'))return;   // la valeur de la montre tapée à l'instant compte ; une valeur invalide n'est jamais ignorée en silence
  const r=_auValider(); if(!r.ok){ _auErr(r.raison); return; }
  _auErr('');
  _auAbsorberAutreOnglet();
  const idx=(_au.id!=null)?(S.sessions||[]).findIndex(x=>x&&(x.ts||x.id)===_au.id&&_estAutre(x)):-1;
  const ancien=(idx>=0)?S.sessions[idx]:null;
  if(_au.id!=null&&!ancien){ _auErr('Cette activité n\'existe plus (supprimée sur un autre appareil ?). Ferme et recommence.'); return; }
  const rec=_auConstruire(r.v,ancien);
  let retour;
  if(ancien){ const copie=ancien; S.sessions[idx]=rec; retour=()=>{ S.sessions[idx]=copie; }; }
  else{ S.sessions.unshift(rec); retour=()=>{ const i=S.sessions.indexOf(rec); if(i>=0)S.sessions.splice(i,1); }; }
  _trierSeances(S.sessions);
  if(!_auPersister(retour))return;
  const nouvelle=!ancien;
  closeAutreActivite(); _auRafraichir();
  toast(nouvelle?'Activité enregistrée ✓ — '+rec.calories+' kcal':'Activité mise à jour ✓ — '+rec.calories+' kcal','success');
}
function autreSupprimerOuConfirmer(){
  if(!_au||_au.id==null)return;
  const btn=document.getElementById('au-del-btn');
  if(!_auDelConfirm){
    _auDelConfirm=true;
    if(btn){ btn.textContent='⚠️ Confirmer ?'; btn.style.color='#FF9500'; }
    _auDelTimer=setTimeout(()=>{ _auDelConfirm=false; const b=document.getElementById('au-del-btn'); if(b){ b.textContent='🗑️ Supprimer'; b.style.color='var(--red)'; } },3000);
    return;
  }
  if(_auDelTimer){clearTimeout(_auDelTimer);_auDelTimer=null;}
  _auAbsorberAutreOnglet();
  const id=_au.id, avant=S.sessions.slice();
  S.sessions=S.sessions.filter(s=>!(s&&_estAutre(s)&&(s.ts||s.id)===id));
  if(S.sessions.length===avant.length){ closeAutreActivite(); return; }
  if(!_auPersister(()=>{ S.sessions=avant; }))return;
  closeAutreActivite(); _auRafraichir();
  toast('Activité supprimée','info');
}

// Deux moments de cardio (02/08) : l'échauffement AVANT et le cardio APRÈS la muscu ne sont
// pas la même chose — ni la même intention, ni la même durée. `cardio` = APRÈS (champ
// historique, inchangé pour toutes les séances déjà enregistrées) · `cardioAvant` = nouveau.
const _CK={avant:'cardioAvant', apres:'cardio'};
function _cardioObj(moment,creer){
  const k=_CK[moment]||'cardio';
  if(!S.wkt)return null;
  if(!S.wkt[k]&&creer)S.wkt[k]={type:'elliptique',intensity:'modere',duration:0};
  return S.wkt[k]||null;
}
function setCardioField(field,val,moment){
  if(!S.wkt)return;
  const c=_cardioObj(moment||'apres',true);
  c[field]=field==='duration'?Math.max(0,Math.min(300,parseInt(val)||0)):val;
  kcalPoserEstimation(c,'cardio',S.bw);   // 🔥 l'estimation figée suit le type, l'intensité et la durée — au poids du jour : la séance n'est pas encore enregistrée
  persist();
  // Durée : NE PAS re-render (sinon l'input est détruit à chaque chiffre → focus perdu sur mobile → saisie impossible).
  // On met juste à jour le résumé ; les boutons type/intensité, eux, re-render pour refléter la sélection.
  if(field==='duration')_updateCardioSummary();
  else renderCardioBlock();
  if(typeof renderLogFinish==='function')renderLogFinish(); // le cardio seul suffit pour valider → afficher/màj le bouton
}
/* 🔥 La valeur de la montre, saisie sur un moment du cardio d'une séance EN COURS. Vide = retour à l'estimation ; invalide = rien ne bouge, on le dit. */
function setCardioKcalMan(val,moment){
  if(!S.wkt)return;
  const c=_cardioObj(moment||'apres',false); if(!c)return;
  const r=kcalPoserManuelle(c,val);
  if(!r.ok){ toast(r.raison,'error'); renderCardioBlock(); return; }
  persist(); renderCardioBlock(); _updateCardioSummary();
  if(typeof renderLogFinish==='function')renderLogFinish();
}
function retourEstimationCardio(moment){ setCardioKcalMan('',moment); }
// Total des deux moments — utilisé partout où l'on parle des calories du cardio.
// 🔥 C'est le total des calories RETENUES (`kcalBloc` : la valeur saisie remplace l'estimation, jamais ne s'y ajoute). Sur un bloc sans valeur figée ni
// saisie, c'est exactement l'ancien `calcCardioKcal`.
function calcCardioKcalTotal(src){
  const o=src||S.wkt||{};
  return kcalBloc(o.cardioAvant||null).retenue+kcalBloc(o.cardio||null).retenue;
}
function _cardioResume(){
  const a=S.wkt&&S.wkt.cardioAvant, b=S.wkt&&S.wkt.cardio;
  const bout=[];
  if(a&&a.duration)bout.push(`avant ${a.duration}min`);
  if(b&&b.duration)bout.push(`après ${b.duration}min`);
  if(!bout.length)return 'optionnel';
  return bout.join(' · ')+` · ~${calcCardioKcalTotal()}kcal`;
}
// « Y a-t-il un cardio saisi ? » — UNE seule définition, lue par le rendu ET par la mise à jour
// en direct (R2 : deux endroits qui répondent à la même question finissent par diverger).
// ⚠️ Couvre les DEUX moments (avant + après) : le total suffit, ne pas regarder un seul objet.
function _aUnCardio(){
  /* 🔥 Par les MINUTES (`_cardioNoteMin`, log.js — le propriétaire de la question), pas par les kcal : une valeur saisie de 0 kcal n'efface pas un cardio de 30 min. */
  return (typeof _cardioNoteMin==='function')?_cardioNoteMin()>0:calcCardioKcalTotal()>0;
}
function _updateCardioSummary(){
  const el=document.getElementById('cardio-summary');
  const oui=_aUnCardio();
  if(el){
    el.textContent=_cardioResume();
    el.style.color=oui?'var(--green)':'var(--t3)';
  }
  // Bouton « Enregistrer le cardio » : visible dès qu'une durée est saisie (sans re-render → focus gardé)
  // ⚠️ ft-v785 — ici on lisait `c.duration`, une variable qui n'existe PAS dans cette fonction
  // (reste d'un remaniement, ft-v670). Chaque chiffre tapé dans la durée levait donc une erreur,
  // qui interrompait la suite de setCardioField() : `renderLogFinish()` n'était jamais appelé, et
  // le bouton « terminer la séance » n'apparaissait pas alors que le cardio seul suffit à valider.
  // Silencieux à l'écran, visible seulement dans le journal d'erreurs de l'Admin.
  const btn=document.getElementById('cardio-save-btn');
  if(btn)btn.style.display=oui?'block':'none';
}
let _cardioOpen=false;
function toggleCardio(){_cardioOpen=!_cardioOpen;renderCardioBlock();}
function renderCardioBlock(){
  const el=document.getElementById('log-cardio');if(!el)return;
  if(!S.wkt){el.innerHTML='';return;}
  const types=Object.keys(CARDIO_LABELS);
  // Un sous-bloc par MOMENT. L'échauffement est présenté en premier parce que c'est l'ordre
  // dans lequel ça se passe — et son libellé dit à quoi il sert, pour ne pas le confondre
  // avec le cardio de fin de séance.
  const volet=(moment,titre,aide)=>{
    const c=_cardioObj(moment,false)||{type:'elliptique',intensity:'modere',duration:0};
    const kb=kcalBloc(c.duration?c:null);   // 🔥 retenu = valeur saisie si elle existe, sinon estimation
    const k=kb.retenue;
    return `<div style="margin-top:10px;">
      <div style="display:flex;align-items:baseline;gap:7px;margin-bottom:6px;">
        <span style="font-size:12.5px;font-weight:700;color:var(--t1);">${titre}</span>
        <span style="font-size:11px;color:var(--t3);flex:1;">${aide}</span>
        ${(k||kb.remplacee)?`<span style="font-size:11.5px;color:var(--green);font-weight:700;">${kb.remplacee?'':'~'}${k} kcal${kb.remplacee?' ✎':''}</span>`:''}
      </div>
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch;scrollbar-width:none;">
        ${types.map(t=>`<button onclick="setCardioField('type','${t}','${moment}')" style="flex-shrink:0;padding:5px 11px;border-radius:20px;border:none;font-size:12px;font-family:var(--font);cursor:pointer;background:${c.type===t?'var(--red)':'var(--bg2)'};color:${c.type===t?'#fff':'var(--t2)'};">${CARDIO_LABELS[t]}</button>`).join('')}
      </div>
      <div style="display:flex;gap:5px;align-items:center;margin-top:8px;">
        ${['leger','modere','intense'].map(iv=>{const lbl=CARDIO_INTENSITES[iv];return`<button onclick="setCardioField('intensity','${iv}','${moment}')" style="flex:1;padding:6px 0;border-radius:8px;border:none;font-size:12px;font-family:var(--font);cursor:pointer;background:${c.intensity===iv?'var(--red)':'var(--bg2)'};color:${c.intensity===iv?'#fff':'var(--t2)'};">${lbl}</button>`;}).join('')}
        <div style="display:flex;align-items:center;gap:6px;margin-left:6px;">
          <label style="font-size:12px;color:var(--t2);white-space:nowrap;">Durée</label>
          <input type="number" inputmode="numeric" min="0" max="300" value="${c.duration||''}" placeholder="0" oninput="setCardioField('duration',this.value,'${moment}')" style="width:52px;padding:5px 8px;border-radius:8px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:14px;font-weight:700;font-family:var(--font);text-align:center;">
          <span style="font-size:12px;color:var(--t3);">min</span>
        </div>
      </div>
      ${c.duration?_kcalEditeurHtml({k:kb,onSaisie:"setCardioKcalMan(this.value,'"+moment+"')",onRetour:"retourEstimationCardio('"+moment+"')"}):''}
    </div>`;
  };
  const aUnCardio=_aUnCardio();   // même définition que la mise à jour en direct (R2)
  el.innerHTML=`<div style="background:var(--bg2);border-radius:12px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);">
  <div onclick="toggleCardio()" style="display:flex;align-items:center;gap:13px;padding:12px 16px;cursor:pointer;touch-action:manipulation;">
    <div class="home-row-ic" style="background:rgba(255,138,114,.12);"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M10 12L8 20"/><path d="M10 12L13 17L16 12"/><path d="M6 12L8 10L12 12L16 10L18 12"/></svg></div>
    <span class="home-row-ttl" style="flex:1;">Cardio</span>
    <span id="cardio-summary" style="font-size:12px;color:${aUnCardio?'var(--green)':'var(--t3)'};">${_cardioResume()}</span>
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--t3);transition:transform .2s;transform:rotate(${_cardioOpen?-90:0}deg);flex-shrink:0;"><polyline points="6 9 12 15 18 9"/></svg>
  </div>
  ${_cardioOpen?`<div style="padding:0 12px 12px;border-top:1px solid var(--sep);padding-top:4px;">
    ${volet('avant','🔥 Avant la séance','échauffement')}
    ${volet('apres','🧊 Après la séance','cardio de fin')}
    <button id="cardio-save-btn" class="btn ft-press" onclick="saveCardioEntry()" style="width:100%;margin-top:12px;padding:10px;font-size:14px;background:var(--bg3);color:var(--t1);border:1px solid var(--sep);display:${aUnCardio?'block':'none'};">✓ C'est noté</button>
  </div>`:''}
</div>`;
}
/* ⛔⛔ CE BOUTON DISAIT « ENREGISTRER » ET N'ENREGISTRAIT RIEN (corrigé le 04/09/2026).
   Michel, deux retours le même jour : *« j'ai fait 45 min de tapis et ma récup n'a pas bougé »*
   puis *« on me dit que j'ai pas fait le cardio hier »*. **Un seul défaut derrière les deux.**
   Il s'appelait « ✓ Enregistrer le cardio » et affichait « Cardio enregistré ✅ » — alors qu'il
   ne fait que **replier le bloc**. Le bouton qui enregistre pour de vrai est celui du BAS de
   l'écran, et il s'appelle… « 🏁 Enregistrer le cardio ». *Deux boutons, presque les mêmes mots,
   un seul enregistre.* Rien dans l'app ne permettait de les distinguer.
   👉 Celui-ci dit maintenant ce qu'il fait (**noter**) et NOMME le geste qui reste — en lisant le
   vrai libellé du bouton du bas (`_labelFinSeance`, R2) plutôt qu'en le recopiant. */
function saveCardioEntry(){
  if(!kcalValiderChampsEnAttente('#log-cardio'))return;   // une valeur de montre tapée à l'instant est lue avant de replier le bloc
  if(!S.wkt||!_aUnCardio()){toast('Entre une durée de cardio','info');return;}
  _cardioOpen=false;persist();renderCardioBlock();
  if(typeof renderLogFinish==='function')renderLogFinish();
  const btn=(typeof _labelFinSeance==='function')?_labelFinSeance():'🏁 Enregistrer le cardio';
  toast('Cardio noté — appuie sur « '+btn+' » en bas pour l\'enregistrer','info');
}

// ─── CALORIES BRÛLÉES ─────────────────────────────────────────
const MET_LOWER = 6.5;  // Squat, Deadlift, Hip Thrust, Leg Press
const MET_UPPER = 5.5;  // Bench, OHP, Rowing, Pull-ups
const MET_OLYMPIC = 8.0; // Arraché, Épaulé-jeté
const MET_CARDIO  = 8.0; // Corde à sauter, burpees, air bike… (voir CARDIO_KW plus bas)
const MET_ISO = 4.0;    // Isolation: curl, extension...
/* 🛋️ ENTRE LES SÉRIES — 1,5 ET PLUS 2,0 (16/08/2026, ft-v875)
   Le 2,0 n'était ancré nulle part : il dépassait TOUTES les postures publiées du Compendium
   2024 — assis 1,0 (07021) · debout tranquille 1,3 (07040) · **debout en bougeant un peu 1,5
   (07041)**. Or entre deux séries on est exactement là : debout, on range un disque, on boit,
   on regarde son téléphone. 2,0 correspond à de la marche lente, ce qu'on ne fait pas.
   ⚠️⚠️ ET C'EST LE 2ᵉ TEMPS D'UNE SÉQUENCE QUI NE POUVAIT PAS S'INVERSER. Livré AVANT la durée
   (ft-v874), ce changement aurait retiré ~23 kcal à un chiffre déjà 39 % sous la montre — on
   aurait dégradé le résultat visible pour améliorer l'ancrage, et personne n'aurait compris.
   Maintenant que le temps de repos est RÉEL, l'effet est presque deux fois plus fort (~43 kcal
   médians) parce qu'il y a bien plus de minutes de repos qu'avant. *La bonne correction au
   mauvais moment est une mauvaise correction.*
   ⚠️ ET ON NE LE CHOISIT PAS POUR LE SCORE — il DÉGRADE le résultat visible, c'est mesuré :
   sur 27 séances chronométrées à la montre, biais **−5,1 % → −15,8 %**, ±20 % **17 → 16**,
   **−36 kcal** par séance en médiane. On le fait quand même parce qu'une montre n'est pas une
   référence métabolique en résistance (r = 0,10-0,34 contre calorimétrie indirecte) alors que
   le Compendium en est une. *La physiologie ne se règle pas sur un bracelet.*

   ⏭️⏭️ MAIS ÇA REND VISIBLE LE VRAI TROU, ET IL N'EST PAS ICI. Le repos occupe ~80 % du temps,
   donc le MET de SÉANCE que ce modèle produit vaut `0,2 × met_exercice + 0,8 × MET_REST` :
   **2,74 avant, 2,36 après** — contre **3,5** publié pour « resistance training, moderate »
   (Compendium 02054), qui est une valeur de séance, repos compris. On s'en éloigne donc.
   La cause n'est PAS `MET_REST` : ce sont les **30 s par série en dur**, qui ne comptent ni
   l'installation, ni le déchargement, ni les séries longues. C'est le prochain chantier, et il
   se mesurera sur les horodatages — pas au jugé. NE PAS « corriger » ça en remontant `MET_REST`,
   ce serait remettre un chiffre faux pour compenser un autre chiffre faux. */
/* 🫀 3,0 ET PLUS 1,5 — ENTRE DEUX SÉRIES LOURDES, LE CORPS NE REVIENT PAS AU REPOS (16/08/2026)
   Michel : *« oui pour le MET »*, après qu'on ait posé le calcul ensemble.

   ⭐⭐ CE QUI A CHANGÉ D'AVIS, C'EST UNE ARITHMÉTIQUE, PAS UNE INTUITION. Le 1,5 de ft-v875 était
   correctement ancré — Compendium 07041, « debout, activité légère ». Mais il décrit **quelqu'un
   qui ne fait rien**, et pas **quelqu'un qui récupère d'un triple à 130 kg**. Deux états
   différents, et on avait pris le mauvais.
   LA DÉMONSTRATION, en une ligne : le Compendium publie **3,5** pour une séance de musculation
   modérée — et c'est une valeur de SÉANCE, repos compris. Sur la séance du 16/08, le temps actif
   ne pèse que **19 %**, à ~5,1 MET. Pour que le total fasse 3,5 :
       0,19 × 5,1  +  0,81 × x  =  3,5   →   **x ≈ 3,1**
   *La valeur publiée implique donc que le temps entre les séries coûte environ 3 MET.* Décomposer
   une valeur de séance en y remettant une posture de repos, c'est la « double dilution » — on
   retire deux fois le même repos.
   ⚠️ ET UNE 2ᵉ ROUTE, INDÉPENDANTE, TOMBE AU MÊME ENDROIT : la consommation d'oxygène pendant les
   intervalles de récupération en résistance reste à ~50 % de l'écart à l'effort. Avec un exercice
   à 5,5 MET : 1,0 + 0,5 × (5,5 − 1,0) = **3,25**. Deux raisonnements sans rapport, ~3,0-3,2.
   ⚠️ CONSÉQUENCE ASSUMÉE : ce taux rejoint celui du temps de TRANSITION (ft-v876). Les deux états
   coûtent désormais pareil, et la distinction ne survit que dans le RELEVÉ (`transitionMin` reste
   mesuré à part). On garde deux constantes parce qu'elles sont ancrées sur des sources
   différentes et peuvent diverger demain — pas pour faire joli.
   ⛔ NE PAS remonter au-delà de 3,0 pour se rapprocher d'une montre : au-dessus, le total dépasse
   la valeur publiée, et on aurait calé la physiologie sur un bracelet (r = 0,10-0,34 en
   résistance). Le plafond de ce raisonnement, c'est le Compendium, pas Garmin. */
const MET_REST = 3.0;   // récupération entre séries — voir la démonstration ci-dessus

/* 🔄 LE TEMPS ENTRE DEUX EXERCICES N'EST PAS DU REPOS (16/08/2026, ft-v876)
   Michel, et c'est une vraie nuance que le modèle ne faisait pas : *« des fois entre chaque
   série il y a 1 min 30 de repos, c'est à peine le temps pour charger une machine. Par contre
   quand je fais un soulevé de terre à 140 kg, le temps de décharger la barre et d'aller à
   l'autre exercice, ça peut prendre 5 à 7 minutes. Et là ce n'est PAS du repos. »*

   ⭐ IL A RAISON, ET ÇA EXPLIQUE LE TROU QU'ON AVAIT LAISSÉ OUVERT EN ft-v875. Le modèle n'avait
   que **deux** états — on soulève, ou on est debout à 1,5 MET. Or il y en a **trois** :
     ① la série ....................... le MET de l'exercice
     ② le repos ENTRE deux séries ..... 1,5 (debout, on souffle) — c'est bien ce qu'on fait
     ③ le passage d'un exercice à l'autre : on décharge 140 kg de disques, on les range, on
        traverse la salle, on recharge. **C'est du port de charge, pas du repos.**
   Le ③ était compté comme du ② ou dilué dans la moyenne. C'est précisément pour ça que le MET de
   séance produit tombait à 2,4 quand la valeur publiée d'une séance est 3,5 : *on créditait du
   travail au tarif de quelqu'un qui ne fait rien.*

   ⚠️ 3,0 ET PAS PLUS : c'est la famille « marche lente / porter une charge légère » du Compendium
   2024 — au-dessus de debout (1,3-1,5), en dessous d'une série (5,5-8,0). On reste volontairement
   au BAS de cette famille : tout ce temps n'est pas passé à porter des disques, il y a aussi les
   files d'attente et les discussions. *Mieux vaut sous-estimer une transition que la facturer au
   prix d'un squat.*
   ⚠️ ET ON NE DEVINE PAS SA DURÉE : elle n'est ni saisie ni mesurable série par série. C'est le
   RESTE — la durée réelle de la séance moins ce qu'on a modélisé. Ce reste existait déjà, il
   était simplement réparti au prorata sur tout le monde ; il a maintenant son propre tarif. */
const MET_TRANSITION = 3.0;   // Compendium 2024 · marche lente / port de charge légère

/* 🏷️ LA VERSION DU MOTEUR DE CALORIES, STOCKÉE SUR CHAQUE SÉANCE (17/08/2026).
   ⚠️ POURQUOI — deux audits extérieurs ont passé une journée à démontrer que l'historique avait
   « changé sous l'analyse », et ils avaient raison sur le fait : les séances d'avant le 13/08 ont
   été recalculées le 12/08 (bouton « Recaler mes anciennes séances », marqué `calSource:'recale'`).
   Rien n'était FAUX — la valeur d'origine est conservée dans `caloriesAvant`, le geste était
   explicite et réversible — mais **rien ne disait avec quel modèle un chiffre avait été produit**.
   Un chiffre sans version ne peut pas être comparé à un autre chiffre, ni rejoué.
   ⚠️ À N'INCRÉMENTER QUE QUAND LE MODÈLE CHANGE, jamais à chaque release (ce serait `sw.js`).
     1 — avant ft-v874 : durée FABRIQUÉE (n × 30 s + repos réglé), MET_REST 2,0
     2 — ft-v874→885   : durée mesurée (horodatage/chrono), 3 temps, MET_REST 1,5 puis 3,0
     3 — depuis ft-v886 : + facteur de charge par série, MET_REST 3,0, plafond des écarts revu
   ⚠️ Les séances DÉJÀ enregistrées n'en portent pas : on ne réécrit pas l'historique pour poser
   une étiquette (c'est précisément ce qu'on nous reprochait). Leur version se lit autrement —
   `calSource:'recale'` pour les migrées, la présence de `warmupMin` pour les natives de la v2+. */
const CAL_ENGINE = 3;

// ⚠️ L'INTENSITÉ SE DÉDUIT DES MUSCLES, PLUS D'UNE 2ᵉ LISTE DE MOTS-CLÉS (ft-v668).
// Avant : `LOWER_KW`/`UPPER_KW`, une liste de 16 mots-clés **parallèle** à `_MEX` — donc
// condamnée à divergter. Mesuré le 29/07/2026 : **142 exercices sur 249 (57 %)** tombaient
// sur la valeur par défaut « isolation », dont **56 gros mouvements** manifestement faux
// (toutes les fentes, toutes les presses à jambes, kettlebell swing, hyperextensions,
// good morning, pompes, Meadows/Seal row, thruster…). 4.0 au lieu de 6.5 = **38 % de
// calories en moins** sur une séance de fentes. Retour Michel : « le calcul des calories
// est bien respecté avec les anciens et nouveaux exercices ? » — non.
// MAINTENANT : une seule source de vérité, la table des muscles (R2).
//   · polyarticulaire = **3 muscles ou plus** sollicités (le développé couché en a 3,
//     un curl en a 2) — c'est ça qui distingue un gros mouvement d'un exercice d'isolation ;
//   · la région dominante décide ensuite entre bas du corps (6.5) et haut (5.5).
// L'haltérophilie garde sa liste de mots : ce qui la définit est le caractère EXPLOSIF
// du mouvement, pas les muscles qu'il utilise.
const OLYMPIC_KW = ['Arraché','Épaulé','Jeté','Snatch','Clean','Jerk','Thruster','Turkish','Get-Up'];
// ⚠️ LE CARDIO AUSSI garde sa liste, et pour la MÊME raison que l'haltérophilie : ce qui le
// définit n'est pas le nombre de muscles mais le caractère CONTINU et essoufflant.
// Mesuré à l'audit du 02/08 : « Sauts à la Corde » n'active que 2 muscles (mollets, quadriceps)
// → moins de 3 → il tombait sur MET_ISO = 4.0, **la valeur la plus basse du barème**, à égalité
// avec un curl biceps. C'est le même piège qu'en ft-v668, sur une autre famille : la règle
// « 3 muscles ou plus » distingue bien un polyarticulaire d'une isolation, mais elle ne sait
// rien de l'ESSOUFFLEMENT. Un burpee et une corde à sauter coûtent cher avec peu de muscles.
const CARDIO_KW = ['Corde à Sauter','Sauts à la Corde','Air Bike','Assault','Ski Erg','Ergomètre',
  'Burpee','Jumping Jack','Bear Crawl','Marche de l\'Ours','Mountain Climber','Grimpeur',
  'Battle Rope','Box Jump','Wall Ball','Rameur','Tapis','Elliptique'];
// Le CHARIOT (sled) n'est PAS dans cette liste, volontairement : c'est de la force-endurance
// lourde, déjà bien servie par la déduction (6,5 = bas du corps). Le bac « Cardio » du sélecteur
// répond à « où le trouver ? » ; le MET répond à « combien ça coûte ? » — deux questions.
const _MET_REGIONS = {
  bas: ['quads','hamstrings','glutes','calves','soleus','hip-flexors','adductors','tibialis'],
  haut:['pec','front-delt','side-delt','triceps','lats','traps','rear-delt','biceps','forearms','forearm-ext']
};
function getExerciseMET(name) {
  const n = name || '';
  if (OLYMPIC_KW.some(k => n.toLowerCase().includes(k.toLowerCase()))) return MET_OLYMPIC;
  if (CARDIO_KW.some(k => n.toLowerCase().includes(k.toLowerCase()))) return MET_CARDIO;
  // ⚠️ Les PORTÉS (farmer's walk & co) : le MET se déduit de la région des muscles, or on a
  // corrigé le 02/08 le farmer's walk en « avant-bras + trapèzes » (c'est la PRISE qui lâche,
  // pas les jambes). Effet de bord : il serait passé de 6,5 à 5,5 — alors que marcher chargé
  // reste une dépense de tout le corps. On le fixe donc explicitement, au lieu de laisser la
  // correction musculaire déplacer les calories sans qu'on l'ait voulu.
  if (/farmer|fermier|\bcarry\b|porte lourd|suitcase carry/i.test(n)) return MET_LOWER;
  try {
    if (typeof _mscScores === 'function') {
      const sc = (_mscScores([{name:n, sets:[{done:true}]}]) || {}).sc || {};
      const noms = Object.keys(sc);
      // moins de 3 muscles sollicités → exercice d'isolation
      if (noms.length < 3) return MET_ISO;
      // ⚠️ UNE CHARNIÈRE DE HANCHE EST UN MOUVEMENT DU BAS DU CORPS, par définition — soulevés,
      // roumains, good morning, rack pull. Sans cette ligne, la déduction par région se trompe :
      // `lower-back` n'appartient à AUCUNE des deux régions ci-dessous, donc il gonfle le
      // dénominateur sans jamais compter côté « bas » et tire la moyenne vers le haut du corps.
      // Mesuré le 02/08 : en retirant le quadriceps du soulevé ROUMAIN (il n'y travaille pas,
      // les genoux restent tendus), les 6 roumains basculaient de 6,5 à 5,5 — le coût d'un
      // développé couché pour l'exercice de chaîne postérieure le plus lourd du catalogue.
      // Une correction ANATOMIQUE ne doit pas déplacer les calories par effet de bord (même
      // leçon que le farmer's walk, ft-v730). Touche exactement 7 exercices, tous des hinges.
      if (typeof _movPattern === 'function' && _movPattern(n) === 'hip-hinge') return MET_LOWER;
      let bas = 0, tot = 0;
      for (const m of noms) { tot += sc[m]; if (_MET_REGIONS.bas.indexOf(m) >= 0) bas += sc[m]; }
      return (tot > 0 && bas / tot >= 0.5) ? MET_LOWER : MET_UPPER;
    }
  } catch (e) {}
  return MET_ISO;   // exercice inconnu du moteur : on n'invente pas une grosse dépense
}

// ─── TEMPS EFFECTIF D'UNE SÉANCE, lu sur les horodatages de séries (12/08/2026) ─────
// Répond à l'objection de Michel : « si la personne n'arrête pas sa séance les calories
// continuent de monter ; ça m'arrive de prendre plus de temps de récupération ».
//
// ⭐ CE QUI RÈGLE LE « TERMINER » OUBLIÉ : on ne regarde PAS le bouton. La fenêtre va de la
// PREMIÈRE à la DERNIÈRE série validée — si on ferme l'app deux heures plus tard, ça ne change
// rien, parce que l'horloge s'est arrêtée à la dernière série. C'est gratuit et c'est le cas
// le plus grave, celui qui produirait un chiffre absurde.
//
// ⭐ CE QUI RÈGLE LE REPOS RALLONGÉ : chaque écart entre deux séries est PLAFONNÉ. Un repos de
// 3 min compte 3 min ; un appel téléphonique de 20 min compte le plafond. On ne jette pas
// l'écart, on le tronque — la personne était bien là, debout, en train de récupérer.
//
// ⚠️ LE PLAFOND EST UN JUGEMENT, et il est écrit comme tel : `max(5 min, 2× le repos réglé)`.
// Le plancher de 5 minutes protège un vrai repos de série lourde (squat, soulevé) — quelqu'un
// qui règle 90 s de repos par défaut fait quand même 4-5 min entre deux séries maximales, et
// le lui tronquer serait le punir de s'entraîner lourd.
//
// ⚠️ CE QU'ELLE NE MESURE PAS, et il faut le savoir avant de s'en servir : l'exécution de la
// PREMIÈRE série (l'horodatage est posé quand on coche, donc après l'effort) et tout ce qui
// précède (mise en place, échauffement non noté). C'est volontairement conservateur : mieux
// vaut un temps effectif un peu court qu'un temps gonflé par ce qu'on n'a pas vu.
//
// ⚠️ NE CHANGE AUCUN CALCUL AUJOURD'HUI. Elle sert à MESURER, pour départager les 3 approches
// de `docs/CALORIES-SOURCES.md` §13.6 sur 10 séances. Le barème se choisit après, pas avant.
/* ── LE SCHÉMA DE SÉRIES DIT LA PHASE (14/08/2026, consigne de Michel) ─────────────────
   *« l'app doit comprendre quand on est en cycle lourd, 3×3, 5×3 ou 5×5 »*. Ses repos réels :
   lourd 3-5 min · série normale 1 min 15-1 min 45 · abdos 30 s-1 min.
   ⭐ POURQUOI LE SCHÉMA ET NON L'EXERCICE : Michel l'a démontré en une phrase — *« et si on
   fait un squat avec 2 minutes de repos ? »*. C'est alors un squat **3×10**, pas un **5×3**.
   Même exercice, deux séances différentes : le NOM ne peut pas les distinguer, le schéma si. */
function _classeRepos(reps){
  const r=+reps||0;
  if(r>0&&r<=5)  return {k:'lourd',  defaut:300}; // 3×3, 5×3, 5×5 → 3 à 5 min
  if(r>0&&r<=12) return {k:'normal', defaut:180}; // 4×8, 3×10, 3×12 → 1 min 15 à 1 min 45
  return          {k:'court',  defaut:120};       // 15+ et abdos → 30 s à 1 min
}
function _mediane(a){
  if(!a.length)return 0;
  const t=a.slice().sort((x,y)=>x-y), m=t.length>>1;
  return t.length%2 ? t[m] : (t[m-1]+t[m])/2;
}
function _dureeEffective(session){
  try{
    /* ⚠️ ON GARDE LES REPS AVEC L'HEURE : le plafond dépend du type de série qu'on vient de
       terminer, pas d'un réglage global. Sans ça, une séance qui mélange squat 5×3 et abdos
       3×20 recevrait le même plafond partout — trop lâche pour l'un, trop serré pour l'autre. */
    /* ⚠️ ON GARDE AUSSI LE TYPE DE SÉRIE ET L'EXERCICE (16/08/2026, ft-v885) — voir plus bas :
       le plafond se calait sur des repos d'ÉCHAUFFEMENT, et le passage d'un exercice à l'autre
       était traité comme un repos entre séries. */
    const pts=[]; let _ei=0;
    for(const ex of (session&&(session.exs||session.exercises))||[]){
      for(const s of (ex.sets||[]))
        if(s&&s.done&&typeof s.at==='number'&&isFinite(s.at)&&s.at>=0)
          pts.push({at:s.at, reps:+s.reps||0, ei:_ei, ech:(s.type==='É'||s.type==='W')});
      _ei++;
    }
    if(pts.length<2) return null;          // 0 ou 1 série horodatée → on ne sait rien, on le dit
    pts.sort((a,b)=>a.at-b.at);
    const ats=pts.map(p=>p.at);
    /* ── LE PLAFOND S'ADAPTE À CE QUI A ÉTÉ FAIT CE JOUR-LÀ ────────────────────────────
       Objection de Michel : un plafond fixe de 5 min sur le squat, c'est son PIRE jour, pas
       son jour normal — il laisserait passer 5 min de téléphone sur une séance faite à 2 min
       de repos. On se cale donc sur ses écarts RÉELS, par classe de série.
       ⚠️ MÉDIANE, PAS MOYENNE : une seule interruption démolit une moyenne (l'anomalie qu'on
       veut écarter servirait à fixer la règle) ; la médiane ne bouge pas.
       ⚠️ Il faut au moins 3 écarts dans la classe pour que la médiane tienne — en dessous on
       retombe sur les repères métier de Michel. Une règle ne sert qu'à défaut de mesure. */
    /* ⚠️⚠️ LE PLAFOND NE SE CALE PLUS SUR LES ÉCHAUFFEMENTS (16/08/2026, ft-v885).
       Michel, sur sa séance du 16/08 : *« c'est quoi encore cette différence de calories, je
       trouve ça énorme »*. Mesuré : l'app retenait **56,6 min** quand sa montre en relevait
       **63,8**. Le plafond appliqué valait **239 s**, et il a coupé des repos de **284, 316 et
       265 s** ENTRE SES SÉRIES DE SOULEVÉ DE TERRE À 130 kg — c'est-à-dire des repos de 4 à
       5 minutes, parfaitement normaux et même recommandés à cette charge.
       ⭐ LA CAUSE : la médiane qui fixe le plafond était calculée sur TOUS les écarts de la
       classe, et la classe « lourd » (≤ 5 reps) mélange les **paliers d'échauffement** — 56 s,
       68 s, 83 s, expédiés — avec les **vraies séries de travail** — 284 s, 316 s. Les
       échauffements tirent la médiane vers le bas, donc le plafond se referme sur les repos qui
       comptent. *Deux animaux différents dans le même sac, depuis que l'app ajoute elle-même
       des paliers d'échauffement (ft-v858).*
       ⚠️ ON N'ÉLARGIT PAS LE PLAFOND, ON CORRIGE CE QU'IL MESURE : seules les séries de TRAVAIL
       fixent la référence. Les échauffements restent plafonnés comme avant — c'est bien eux qu'on
       veut borner, ils n'ont aucune raison de durer 5 minutes.
       ⚠️ ET LE PASSAGE D'UN EXERCICE À L'AUTRE N'EST PAS UN REPOS (Michel, ft-v876 : *« décharger
       la barre et aller à l'autre exercice, ça peut prendre 5 à 7 minutes, et là ce n'est pas du
       repos »*). Il reçoit donc le plafond MAXIMUM, pas celui d'un repos entre deux séries. */
    const parClasse={};
    for(let i=1;i<pts.length;i++){
      if(pts[i-1].ech) continue;                 // un palier d'échauffement ne fixe pas la règle
      if(pts[i].ei!==pts[i-1].ei) continue;      // ni un changement d'exercice
      const c=_classeRepos(pts[i-1].reps).k;
      (parClasse[c]=parClasse[c]||[]).push(pts[i].at-pts[i-1].at);
    }
    const PLAFOND_MAX=600;   // 10 min : au-delà ce ne sont plus 2 séries, ce sont 2 séances
    const PLAFOND_MIN=60;    // en dessous, on tronquerait des repos parfaitement normaux
    const plafondDe=(reps,transition)=>{
      if(transition) return PLAFOND_MAX;         // décharger, ranger, traverser : autre nature
      const cl=_classeRepos(reps), obs=parClasse[cl.k]||[];
      const base=obs.length>=3 ? 2*_mediane(obs) : cl.defaut;
      return Math.max(PLAFOND_MIN,Math.min(PLAFOND_MAX,Math.round(base)));
    };
    let actif=0, coupe=0, plafond=0;
    for(let i=1;i<pts.length;i++){
      const ecart=pts[i].at-pts[i-1].at, p=plafondDe(pts[i-1].reps, pts[i].ei!==pts[i-1].ei);
      plafond=Math.max(plafond,p);
      actif+=Math.min(ecart,p);
      if(ecart>p) coupe+=ecart-p;
    }
    const span=ats[ats.length-1]-ats[0];
    return {
      n:ats.length,                        // séries horodatées
      spanSec:span,                        // 1ʳᵉ → dernière série, brut
      actifSec:actif,                      // idem, chaque écart plafonné
      coupeSec:coupe,                      // ce que le plafond a retiré
      plafondSec:plafond,
      // densité = séries par minute effective. C'est l'axe qui distingue « repos longs » (< 0,25)
      // d'un circuit (> 0,65), et il se déduit — on ne demande rien à la personne.
      densite: actif>0 ? +(ats.length/(actif/60)).toFixed(3) : null
    };
  }catch(e){ return null; }
}

/* ── L'ESTIMATION « TEMPS RÉEL » — AFFICHÉE, PAS BRANCHÉE (14/08/2026) ─────────────────
   Michel : *« comme ça je peux voir si je me rapproche de ma montre »*. On calcule ce que
   donnerait la séance si on comptait le TEMPS EFFECTIVEMENT PASSÉ, et on l'affiche À CÔTÉ du
   chiffre actuel — sans rien changer à `sess.calories`, ni au suivi nutrition.
   ⚠️ POURQUOI ON NE BRANCHE PAS TOUT DE SUITE : mesuré sur 6 séances, le calcul actuel crédite
   1,2 à 2,1 MET pour de la musculation lourde (1 MET = au repos allongé, 2 = debout immobile),
   et son total ne dépend PAS de la durée — 2 h 20 rendent 231 kcal quand 1 h 30 en rendent 260.
   Le correctif fera monter les calories d'environ 70 % : autant qu'il soit juste du premier coup
   plutôt que rectifié trois fois sur le suivi nutrition de quelqu'un.
   LE MET : 3,5 = « resistance training, moderate effort » du Compendium 2024 — une valeur
   PUBLIÉE et citable, pas un chiffre ajusté sur les 6 séances de Michel (ce serait se noter
   soi-même). Ses relevés Garmin donnent 2,8 à 4,2 : 3,5 tombe au milieu, ce qui est encourageant
   mais ne prouve rien tant qu'on ne l'a pas vérifié sur des séances horodatées.
   ⚠️ Musculation SEULE : le cardio noté a son propre calcul et n'entre pas ici. */
const MET_MUSCU_MODERE=3.5;
function _estimCalTempsReel(session){
  const d=(typeof _dureeEffective==='function')?_dureeEffective(session):null;
  if(!d||!(d.actifSec>60))return null;
  const bw=+S.bw||80;
  return {kcal:Math.round(MET_MUSCU_MODERE*bw*(d.actifSec/3600)), min:Math.round(d.actifSec/60)};
}

/* ⏱️ LA DURÉE D'UNE SÉANCE — MESURÉE D'ABORD, ESTIMÉE ENSUITE, TOUJOURS BORNÉE (16/08/2026)
   Michel : *« fais la durée, par contre toujours un garde-fou sur des durées extrêmes ou très
   courtes, et celles qui n'ont pas d'horodatage on met un max estimé par rapport à ma montre et
   on extrapole pour les autres »*.

   ⭐⭐ LE PROBLÈME, ÉTABLI PAR DEUX ANALYSES INDÉPENDANTES : la durée n'était pas mesurée, elle
   était FABRIQUÉE — `n × 30 s + (n − nb_exercices) × repos_réglé`. Corrélation avec la vraie
   durée : **r = −0,105**. L'app ne sous-estimait pas le temps : elle ne le regardait pas.
   Une séance d'1 h 51 était comptée 28 minutes.
   ⭐ ET LE MET, LUI, ÉTAIT DÉJÀ JUSTE : facteur médian **1,005** entre le MET de séance de l'app
   et celui relevé à la montre sur 27 séances. On ne touche donc PAS au MET — seulement au temps.

   LA CASCADE, du plus fiable au moins fiable :
     ① les HORODATAGES de séries (depuis ft-v835) → durée réelle, ±2 % vérifié
     ② le CHRONO stocké de la séance
     ③ sinon, la RÈGLE GÉNÉRALE `n × (30 s + repos réglé)` — elle n'utilise QUE le réglage de la
        personne, aucune donnée d'une montre, aucune calibration personnelle.
   ⚠️ ET CHACUN DES TROIS PASSE PAR `borne()`, sans exception — c'est le « toujours » de Michel.

   MESURÉ contre 27 séances chronométrées à la montre (le seul juge disponible) :
     formule actuelle ............................. biais **−38,9 %**  ·  2 séances / 27 à ±20 %
     **cascade complète** ......................... biais **−5,1 %**   ·  17 séances / 27

   ⚠️⚠️ ET LE CHRONO DOUTEUX EST ÉCARTÉ PAR **LA MÊME FONCTION QUI MET LE ⚠️ À L'ÉCRAN**
   (`_dureeDouteuse`, setup.js, ft-v868/869). C'est le choix qui compte ici, et il n'est pas fait
   sur le score : *bornER* un chrono aberrant au lieu de l'écarter donnait **18/27** contre 17 —
   un écart d'une séance sur 27, c'est-à-dire rien. Mais l'app aurait alors AFFICHÉ « durée
   douteuse » sur une séance **et** s'en serait servie pour calculer ses calories. Deux sources
   qui se contredisent, la famille de bugs la plus vicieuse du projet (**R2**). La règle tient en
   une ligne vérifiable : *si l'app met un ⚠️ sur une durée, elle ne s'en sert pas.*
   ⚠️ ET UNE DURÉE SAISIE À LA MAIN (ft-v852) EST CRUE SUR PAROLE, hors bornes comprises — c'est
   la personne qui sait, pas l'app. `_dureeDouteuse` le dit déjà ; on hérite du même arbitrage
   plutôt que de le réécrire ici.

   ⚠️ LE GARDE-FOU S'APPLIQUE AUX DEUX BOUTS : entre **1,5 et 10 minutes par série** (au-delà de
   6 séries) et **3 h maximum**.
     · le plancher 1,5 est **PHYSIQUE** — une série plus le repos minimal ne descend pas en dessous.
       Il attrape la séance RESSAISIE après coup (ft-v869/870 : 19 min pour 16 séries).
     · le plafond 10 est une **BORNE DE VRAISEMBLANCE, pas un réglage**. Sur les 27 séances
       chronométrées, le maximum réellement observé est **7,4 min/série** (jambes lourdes) et la
       médiane 3,7. On laisse volontairement de la marge au-dessus : quelqu'un de plus lent que
       Michel existe, et **rogner une durée vraie coûte plus cher que laisser passer une durée
       douteuse** (R29) — la durée douteuse est déjà SIGNALÉE à l'écran (ft-v868/869), et la
       personne peut la corriger à la main (ft-v852).
   ⚠️ SOUS 6 SÉRIES ON NE BORNE PAS PAR SÉRIE : une séance de 2 ou 3 séries expédiée existe.
   ⚠️ ET ON NE TOUCHE À RIEN D'AUTRE : le MET reste celui de l'app, les constantes aussi. */
function _dureeSeanceMin(session, nSets, dureeFormuleMin){
  const MIN_PAR_SERIE=1.5, MAX_PAR_SERIE=10, MAX_MIN=180;
  const borne = m => {
    if(!(m>0)) return 0;
    if(nSets>=6) m = Math.min(Math.max(m, nSets*MIN_PAR_SERIE), nSets*MAX_PAR_SERIE);
    return Math.min(m, MAX_MIN);
  };
  // ⓪ la durée SAISIE À LA MAIN passe avant tout, y compris avant les horodatages : c'est une
  //    correction explicite de la personne, et elle sait ce que l'app ne saura jamais (R29).
  if(session && session.durationDite && +session.duration>0)
    return {min:(+session.duration)/60, src:'saisie'};
  /* ⚠️⚠️ J'AI ESSAYÉ DE PRENDRE LE PLUS GRAND DES DEUX, ET LA MESURE L'A REFUSÉ (16/08/2026).
     Le raisonnement semblait imparable : les horodatages ne voient rien avant la 1ʳᵉ série ni
     après la dernière, alors que le chrono couvre toute la séance — donc le chrono, quand il est
     plus grand, serait « plus complet ». Sur la séance du 16/08 ça marchait (59,0 → 63,1 min,
     montre 63,8). **Sur les 27 séances chronométrées, non** : le 13/08, le chrono dit 103 min
     quand la montre en relève 86,6 et les horodatages 74,6. Résultat global : ±20 % 15/27 → 14/27.
     Un chrono peut déborder sans franchir le seuil du « douteux » ; les horodatages, eux, ne
     débordent jamais — ils ne peuvent que manquer. *Entre une mesure qui sous-estime et une qui
     peut déborder, on garde celle qui sous-estime* (R29). L'idée est écrite ici pour qu'on ne la
     retente pas dans six mois en croyant l'avoir trouvée.
     ① mesuré — les horodatages de séries, la seule vraie mesure dont l'app dispose */
  try{
    const eff = (typeof _dureeEffective==='function') ? _dureeEffective(session) : null;
    if(eff && eff.actifSec > 0) return {min:borne(eff.actifSec/60), src:'horodatage'};
  }catch(e){}
  // ② le chrono de la séance — sauf si l'app le juge douteux (LA MÊME règle qu'à l'écran, R2)
  const ch = (+session.duration||0)/60;
  if(ch > 0){
    const douteuse = (typeof _dureeDouteuse==='function') ? _dureeDouteuse(session) : (nSets>=6 && (ch/nSets<1.5 || ch/nSets>MAX_PAR_SERIE)) || ch>MAX_MIN;
    if(!douteuse) return {min:borne(ch), src:'chrono'};
  }
  // ③ estimation — le réglage de repos de la personne, rien d'autre
  const rest = reposDefaut();                          // ⏱️ un seul propriétaire (state.js, ft-v1195)
  const est = borne(nSets*(30+rest)/60);
  return {min: est || dureeFormuleMin, src: est ? 'estimee' : 'formule'};
}

/* ⏱️➕ LA DURÉE **TOTALE** — LA MUSCU MESURÉE, PLUS LE CARDIO QUI N'Y ÉTAIT PAS (18/08/2026)
   Michel, en pleine séance : *« je viens de commencer la séance mais la séance n'a pas commencé.
   Je n'ai rentré aucune valeur de musculation mais je fais du cardio avant, il faut que ce soit
   pris en compte dans la durée totale »*. Il a raison, et le trou est réel : ses 20 minutes de
   vélo n'apparaissaient **nulle part** dans la durée de sa séance.

   ⚠️⚠️ LE POURQUOI, ET IL EST ENTIÈREMENT DANS UNE DÉCISION ANTÉRIEURE : depuis le 14/08, le
   chrono démarre à la **1ʳᵉ SÉRIE VALIDÉE**, plus à l'ouverture de l'écran (log.js). C'était une
   très bonne décision — elle a corrigé la plus grosse erreur mesurée du projet (254 min stockées
   pour 96 réelles) — mais elle a un effet de bord que personne n'avait suivi jusqu'ici : **tout
   ce qui se passe AVANT la 1ʳᵉ série est désormais hors du chrono**, y compris un vrai cardio.

   👉 ON NE TOUCHE PAS AU CHRONO — c'est la MESURE de la musculation, et le moteur de calories
   s'appuie dessus. On ajoute par-dessus les minutes de cardio **DÉCLARÉES**, et seulement celles
   qui ne sont pas déjà dedans. Une durée, un propriétaire (R2) : `sess.duration` reste la muscu,
   cette fonction est la seule à dire le total, et tout ce qui l'affiche passe par elle.

   ⚠️ CE QUI EST DÉJÀ DEDANS DÉPEND DE LA SOURCE — c'est tout le raisonnement :
     · `saisie`      → la personne a donné SA durée, elle sait ce qu'elle y a mis. On n'ajoute RIEN
                       (R29 : on ne corrige pas quelqu'un qui a saisi son propre chiffre).
     · `horodatage`  → l'écart entre deux séries validées. Ni l'avant ni l'après n'y ont jamais
                       été → on ajoute les deux.
     · `chrono`      → démarre à la 1ʳᵉ série et court jusqu'à « Terminer » : le cardio d'APRÈS
                       est dedans (on le note en revenant du tapis, avant de terminer), celui
                       d'AVANT n'y est pas → on n'ajoute que l'avant.
     · `estimee` / `formule` → déduites des séries seules → on ajoute les deux.
   ⚠️ SI LA RÈGLE DU CHRONO CHANGE (retour à un démarrage à l'ouverture), la ligne `chrono`
   ci-dessous devient FAUSSE et compte le cardio d'avant deux fois. Elle est testée pour ça. */
function _dureeTotaleMin(session, nSets, dureeFormuleMin){
  const base = _dureeSeanceMin(session, nSets, dureeFormuleMin);
  const min0 = +session?.cardioAvant?.duration || 0;
  const min1 = +session?.cardio?.duration || 0;
  let ajout = 0;
  if(base.src==='chrono') ajout = min0;
  else if(base.src!=='saisie') ajout = min0 + min1;
  return {min: base.min + ajout, muscuMin: base.min, cardioMin: ajout, src: base.src};
}

/* ⏱️ LE TEMPS D'UNE SÉRIE — DÉDUIT DES RÉPÉTITIONS, PLUS UN FORFAIT DE 30 s (16/08/2026)
   Michel : *« fais les 30 secondes par série maintenant »*.

   ⭐ LE PROBLÈME : `30 s` était écrit EN DUR pour toutes les séries, depuis toujours. Or une
   série de **3** répétitions lourdes et une série de **20** au curl ne durent évidemment pas
   pareil — et l'app connaît les répétitions, elle les a sous la main. C'était **R8 à l'envers** :
   la donnée était là, le calcul ne la regardait pas.
   ⚠️⚠️ ET CE N'EST PAS QU'UNE QUESTION DE PRÉCISION : depuis ft-v874 le total est mis à l'échelle
   de la durée RÉELLE, donc la part active/repos ne change plus la durée — elle change le **MET de
   séance**, c'est-à-dire l'intensité. Une séance de powerlifting (3 reps, repos longs) et une
   séance d'hypertrophie (12 reps, repos courts) rendaient exactement la même intensité. *Deux
   pratiques différentes, un seul chiffre : c'est ça qu'on corrige.*

   LES DEUX CONSTANTES, et d'où elles viennent :
     · **10 s d'installation** — dégager la barre, se placer, la reposer. Ne dépend pas des reps.
     · **3 s par répétition** — le tempo courant en musculation (~1 s concentrique + ~2 s
       excentrique). C'est la fourchette publiée sur le temps sous tension (20-40 s pour une série
       de 8-12), pas un chiffre ajusté sur les séances de quelqu'un.
   ⚠️ PLAFOND À 3 MIN : une série notée à 100 répétitions (gainage compté en secondes, faute de
   frappe) ne doit pas engloutir la séance.
   ⚠️ SANS RÉPÉTITIONS NOTÉES ON GARDE LES 30 s : on ne devine pas, on retombe sur l'ancien
   comportement — c'est le seul cas où l'app ne sait rien (R29).

   ⛔ CE QUE ÇA NE FAIT PAS, ET IL FAUT LE DIRE : le MET de séance produit reste sous les 3,5
   publiés (Compendium 02054). Le modèle à deux états — effort au MET de l'exercice, repos à 1,5 —
   ne PEUT PAS reproduire une valeur de séance, parce qu'entre deux séries lourdes la
   consommation d'oxygène reste élevée au lieu de retomber à « debout tranquille ». Ce trou-là
   ne se bouche ni en gonflant les secondes par série, ni en remontant `MET_REST` : il demande
   un modèle de récupération, et ça se mesure — ce n'est pas pour ce soir. */
const SEC_INSTALLATION = 10;   // dégager/reposer la barre, se placer
const SEC_PAR_REP      = 3;    // tempo courant ~1 s concentrique + ~2 s excentrique
const SEC_SERIE_MAX    = 180;  // garde-fou : une série ne dure pas 10 min
const SEC_SERIE_DEFAUT = 30;   // aucune répétition notée → l'ancien forfait, inchangé

/* 🐢 LE TEMPO DESCEND JUSQU'À LA DONNÉE (26/08/2026, ft-v1028)
   Vient des 6 programmes écrits par la coach de Michel (2023, `docs/NUTRITION-PROGRAMMES-REELS.md`
   §3bis) : le **tempo y est une COLONNE** — *« 3 sec descente, 2 sec contraction »*, *« monte 3 sec,
   bloque 3 sec, descends 3 sec »*.

   ⚠️ J'AI D'ABORD DIT « le tempo n'existe nulle part » — c'est FAUX, et la mesure le dit : la
   consigne libre par exercice (`ex.note`) existe, s'affiche pendant la séance (`log.js`) et part
   dans le contexte de Milo (`[note: …]`). **On PEUT écrire un tempo depuis longtemps.**
   ⛔⛔ LE TROU EST AILLEURS, ET C'EST R4 DANS SA FORME LA PLUS PURE : le tempo est de la PROSE
   dans une note, et une CONSTANTE (`SEC_PAR_REP = 3`) dans le calcul — dont le commentaire dit
   lui-même *« le tempo courant »*. **Les deux ne se rencontrent jamais.** Une série de 10 reps à
   « 3 s descente + 2 s contraction » dure 50 s de travail, pas 30 : l'app le lisait à l'écran et
   comptait autre chose.

   ⛔ ON N'INVENTE RIEN, ET LE SILENCE EST LA RÈGLE (R29) : sans motif chiffrable → `null`, et
   `_secSerie` retombe **exactement** sur son ancien comportement. *Non-chiffrable n'est pas
   « 3 par défaut », c'est « je ne sais pas »* — même règle que l'extraction du cadre en ft-v1026.

   ⚠️ LE PIÈGE EST LE REPOS, PAS LE TEMPO. `45 sec max` et `repos 90 sec` sont des secondes qui
   n'ont RIEN à voir avec la manière de bouger — et la coach écrit littéralement « 45 sec max »
   dans sa colonne *Repos maximum*. D'où DEUX garde-fous : ① le texte doit parler du MOUVEMENT
   (descente, montée, blocage, contraction, excentrique…), sinon on ne lit rien ; ② les secondes
   annoncées comme du repos sont retirées avant de compter.
   ⚠️ ET LA BORNE RATTRAPE LE RESTE : hors de 1 à 15 s par répétition, on rend `null` plutôt qu'un
   chiffre douteux. Conséquence assumée et écrite : « descente 3 sec, repos 90 sec » (si « repos »
   est écrit autrement) sort de la borne et **on se tait**, ce qui vaut mieux qu'une série comptée
   à 15 minutes.

   ⛔ ET MILO NE REÇOIT RIEN DE PLUS (R2) : il a déjà la note en toutes lettres. Lui envoyer en
   plus « 5 s/rep » serait la même information deux fois, avec deux propriétaires. */
const TEMPO_MIN = 1, TEMPO_MAX = 15;   // secondes par répétition — hors bornes = on ne sait pas
const _TEMPO_MOUVEMENT = /tempo|descen|montée|montee|monte\b|remont|excentri|concentri|bloqu|contract|isom|négati|negati|lente|lentement/i;
const _TEMPO_REPOS     = /(?:repos|récup|recup)[^.;,\n]{0,14}?\d+(?:[.,]\d+)?\s*(?:s|sec|secs|secondes?)\b/gi;
const _TEMPO_SECONDES  = /(\d+(?:[.,]\d+)?)\s*(?:s|sec|secs|secondes?)\b/gi;
function _tempoSec(txt){
  const t = String(txt == null ? '' : txt);
  if(!t || !_TEMPO_MOUVEMENT.test(t)) return null;
  const propre = t.replace(_TEMPO_REPOS, ' ');
  let somme = 0, m;
  _TEMPO_SECONDES.lastIndex = 0;
  while((m = _TEMPO_SECONDES.exec(propre)) !== null) somme += parseFloat(m[1].replace(',', '.')) || 0;
  if(!(somme >= TEMPO_MIN && somme <= TEMPO_MAX)) return null;
  return Math.round(somme * 10) / 10;
}

/* ⚠️ `ex` est OPTIONNEL, exprès : appelée sans lui, la fonction rend ce qu'elle rendait avant.
   C'est ce qui rend le changement sûr — même discipline que `calcRecoveryDetail(refTs)`. */
function _secSerie(set, ex){
  const r = +(set && set.reps) || 0;
  if(!(r > 0)) return SEC_SERIE_DEFAUT;
  const tempo = (ex && ex.note) ? _tempoSec(ex.note) : null;
  return Math.min(SEC_INSTALLATION + r*(tempo || SEC_PAR_REP), SEC_SERIE_MAX);
}
/* 🏋️ LA CHARGE RELATIVE MODULE L'INTENSITÉ (16/08/2026, ft-v879)
   Michel : *« fais le MET qui tient compte du % de la charge max »* — et il ajoute, sur ce que
   je lui avais dit du tonnage : *« je suis moyennement d'accord »*. **Il a raison, et c'est
   mesuré sur ses 27 séances appariées à la montre :**
     tonnage brut ↔ calories .................... r = +0,076   (rien — la durée écrase tout)
     **tonnage par minute ↔ calories par minute ... r = +0,537**  (un vrai signal)
   *Le tonnage ne prédit pas le TOTAL d'une séance, mais sa DENSITÉ prédit son intensité.* Ma
   formulation d'avant (« le tonnage ne compte pas ») était trop catégorique : elle était vraie
   pour le total et fausse pour l'intensité.

   ⚠️ POURQUOI LE % DU MAX ET PAS LE TONNAGE : un tonnage est un chiffre absolu — 3 000 kg ne
   veulent pas dire la même chose chez Michel et chez sa fille. Le **pourcentage de SON maximum**
   est la même échelle pour tout le monde, et c'est celle que la physiologie utilise (recrutement
   des unités motrices, part anaérobie). L'app le connaît déjà : `S.prs[exercice].rm1`.

   ⚠️ L'AMPLEUR EST BORNÉE, ET SA BORNE EST PUBLIÉE : le Compendium 2024 distingue la musculation
   « light or moderate effort » (02052 → 3,5) de « vigorous effort » (02053 → 6,0), soit un
   facteur **1,71**. Notre modulation va de **0,85 à 1,30**, soit 1,53 — volontairement À
   L'INTÉRIEUR de cet écart, jamais au-delà. Le point neutre est à **72 %** du max, l'intensité
   d'une série de travail courante : c'est là que les METs publiés ont été mesurés.
   ⚠️ PAS DE MAXIMUM CONNU = PAS DE MODULATION. On rend 1, on ne devine pas (R29). Un exercice
   jamais chargé, un premier passage, une machine sans repère : le calcul reste celui d'avant.
   ⚠️ ET ÇA MARCHE DANS LES DEUX SENS : les paliers d'échauffement, légers, descendent à 0,85 —
   ils coûtaient jusqu'ici autant qu'une série de travail. */
const CHARGE_NEUTRE = 0.72;   // % du max où les METs publiés ont été mesurés
const CHARGE_PENTE  = 1.07;   // pente, calée pour atteindre 1,30 à 100 % du max
const CHARGE_MIN    = 0.85, CHARGE_MAX = 1.30;
function _facteurCharge(kg, rm1){
  const k=+kg||0, m=+rm1||0;
  if(!(k>0) || !(m>0)) return 1;                       // pas de repère → aucune modulation
  const pct = k/m;
  if(!(pct>0) || pct>2) return 1;                      // donnée aberrante → on ne module pas
  return Math.max(CHARGE_MIN, Math.min(CHARGE_MAX, 1 + CHARGE_PENTE*(pct-CHARGE_NEUTRE)));
}
function calcSessionCalories(session) {
  const bw = S.bw || 80;
  const restSec = reposDefaut();                       // ⏱️ un seul propriétaire (state.js, ft-v1195)
  const exs = session.exs || session.exercises || [];
  
  let totalCals = 0;
  let totalSets = 0;
  let totalActiveMin = 0;
  let totalRestMin = 0;
  const breakdown = {};

  exs.forEach(ex => {
    const doneSets = (ex.sets || []).filter(s => s.done);
    if (!doneSets.length) return;

    const met = getExerciseMET(ex.name);
    const n = doneSets.length;
    totalSets += n;

    // ⏱️ voir `_secSerie` — l'exercice est passé pour que son TEMPO écrit soit lu (ft-v1028)
    const activeSec = doneSets.reduce((a,st)=>a+_secSerie(st, ex), 0);
    const activeHours = activeSec / 3600;
    const restHours = Math.max(0,n-1) * restSec / 3600;

    /* 🏋️ CHAQUE SÉRIE PAYE SON PROPRE TARIF — voir `_facteurCharge`. On ne peut pas appliquer un
       facteur moyen à l'exercice : dans un même exercice, un palier d'échauffement à 40 % et une
       série de travail à 90 % n'ont rien à voir. C'est justement ce que le forfait unique
       masquait. Le repère est le meilleur maximum connu SUR CET EXERCICE. */
    const _rm1 = (S.prs && S.prs[ex.name] && +S.prs[ex.name].rm1) || 0;
    const calsActive = doneSets.reduce((a,st)=>
      a + met * _facteurCharge(st.kg, _rm1) * bw * (_secSerie(st, ex)/3600), 0);
    const calsRest   = MET_REST * bw * restHours;
    const exCals = calsActive + calsRest;

    totalCals += exCals;
    totalActiveMin += activeSec / 60;
    totalRestMin += Math.max(0,n-1) * restSec / 60;
    /* 🔁 ON ADDITIONNE, ON N'ÉCRASE PAS (17/08/2026) — le détail est rangé par NOM d'exercice, et
       un même exercice peut apparaître DEUX FOIS dans une séance (un 2ᵉ bloc plus tard, un ajout
       après coup). Avec une affectation simple, la 2ᵉ occurrence effaçait la 1ʳᵉ : `totalCals`
       restait juste, mais le détail perdait des calories réellement dépensées.
       ⚠️ MESURÉ sur l'historique de Michel, c'est exactement l'écart que deux audits extérieurs
       n'arrivaient pas à expliquer : le 28/06 « Soulevé de Terre » ×2 (7 puis 3 séries) n'affichait
       que 23 kcal — les 3 dernières — d'où +59 kcal manquants ; le 07/07 « Leg Curl Unilatéral
       Debout » ×2 (4 et 4) en affichait 32, d'où +31. Ce sont les 2 seules séances sur 32 dont
       le résidu ne s'expliquait pas par le forfait d'échauffement.
       ⚠️ Ce correctif ne change AUCUN total : `totalCals` accumulait déjà correctement. Il ne
       répare que le détail — donc l'invariant `total = Σdétail + cardio + échauffement`. */
    breakdown[ex.name] = (breakdown[ex.name] || 0) + Math.round(exCals);
  });

  /* ⏱️ LA VRAIE DURÉE, ET CE QU'ON EN FAIT (16/08/2026, revu ft-v876) — voir `_dureeSeanceMin`.
     Le modèle explique deux morceaux de la séance : le temps des SÉRIES et le repos ENTRE les
     séries d'un même exercice. Le RESTE — décharger la barre, ranger les disques, traverser la
     salle, attendre une machine — n'est ni l'un ni l'autre, et il est loin d'être négligeable
     (Michel : *« 5 à 7 minutes après un soulevé de terre à 140 kg »*).
     ⚠️ DEUX CAS, ET ILS NE SE TRAITENT PAS PAREIL :
       · le modèle tient DANS la durée réelle → le reste est du **temps de transition**, crédité
         à `MET_TRANSITION` (voir sa définition). C'est le cas normal.
       · le modèle DÉPASSE la durée réelle → le réglage de repos était plus généreux que la
         réalité ; on ramène tout à l'échelle, comme avant. On ne peut pas inventer du temps.
     ⚠️ ET LE DÉTAIL PAR EXERCICE REÇOIT SA PART DE TRANSITION, au prorata : ces minutes-là sont
     bien CAUSÉES par les exercices (c'est leur matériel qu'on range). Sans ça, la somme du détail
     ne ferait plus le total affiché — deux chiffres à l'écran qui se contredisent (R2). */
  const _dFormule = totalActiveMin + totalRestMin;
  const _d = _dureeSeanceMin(session, totalSets, _dFormule);
  let _dureeSrc = _d.src, _dureeMin = _d.min, _transitionMin = 0;
  if(_dFormule > 0 && _dureeMin > 0){
    if(_dureeMin < _dFormule){
      const f = _dureeMin / _dFormule;
      totalCals *= f;
      Object.keys(breakdown).forEach(k => { breakdown[k] = Math.round(breakdown[k]*f); });
      totalActiveMin *= f; totalRestMin *= f;
    }else{
      _transitionMin = _dureeMin - _dFormule;
      const calsTransit = MET_TRANSITION * bw * (_transitionMin/60);
      const base = totalCals || 1;
      Object.keys(breakdown).forEach(k => {
        breakdown[k] = Math.round(breakdown[k] + calsTransit*(breakdown[k]/base));
      });
      totalCals += calsTransit;
    }
  }

  // ── Échauffement / retour au calme ESTIMÉ (forfait 10 min à 3.5 MET) ──────────────
  // ⚠️⚠️ CE FORFAIT NE S'APPLIQUE QU'AUX MOMENTS QUI N'ONT PAS ÉTÉ MESURÉS (11/08/2026).
  // Le bug : le forfait était ajouté SANS CONDITION, puis `finishWorkout` (log.js) ajoutait
  // par-dessus le cardio réellement noté → **les mêmes minutes étaient payées deux fois**.
  // Mesuré à 84 kg sur une séance de 7 séries avec 10 min de tapis en échauffement :
  // 58 (séries) + 49 (forfait) + 77 (tapis réel) = 184 kcal, dont **126 pour 10 minutes**.
  // Le forfait couvre DEUX moments (avant + après) → on le compte 5 min par moment, et on
  // retire la moitié correspondante dès qu'un cardio réel est enregistré pour ce moment-là.
  // Une mesure chasse toujours une estimation, jamais l'inverse (R1 : une seule source).
  // ⚠️ Une séance sans aucun cardio noté est INCHANGÉE (10 min, comme avant) : on corrige le
  // double comptage, on ne touche pas au modèle de la musculation — ce chantier-là est ouvert
  // et documenté dans `docs/CALORIES-SOURCES.md` §12, il attend les 10 séances de relevé.
  const _duree = m => { const c = session[m]; return (c && +c.duration > 0) ? +c.duration : 0; };
  let warmupMin = 0;
  if (!_duree('cardioAvant')) warmupMin += 5;   // échauffement non mesuré → estimé
  if (!_duree('cardio'))      warmupMin += 5;   // retour au calme non mesuré → estimé
  const warmupCals = 3.5 * bw * (warmupMin/60);
  totalCals += warmupCals;

  // ⚠️ Les minutes de cardio RÉELLES entrent dans la durée (leurs calories, elles, sont ajoutées
  // par `finishWorkout`/`_saveSessEdits` via `calcCardioKcal` — ne PAS les compter ici aussi,
  // c'est exactement le double comptage qu'on vient de supprimer). Sans cette ligne, noter un
  // cardio RACCOURCIRAIT la séance de 5 min, ce qui n'a aucun sens.
  const cardioMin = _duree('cardioAvant') + _duree('cardio');

  return {
    total: Math.round(totalCals),
    totalSets,
    activeMin: Math.round(totalActiveMin),
    restMin: Math.round(totalRestMin),
    totalMin: Math.round(totalActiveMin + totalRestMin + warmupMin + cardioMin),
    warmupMin,
    dureeMin: Math.round(_dureeMin),      // la durée RETENUE pour le calcul
    dureeSrc: _dureeSrc,                  // 'saisie' | 'horodatage' | 'chrono' | 'estimee' | 'formule'
    engineVersion: CAL_ENGINE,            // 🏷️ avec quel modèle ce chiffre a été produit — voir CAL_ENGINE
    transitionMin: Math.round(_transitionMin),  // 🔄 décharger, ranger, traverser la salle
    breakdown
  };
}

function renderCalorieBreakdown(calData) {
  const entries = Object.entries(calData.breakdown);
  if (!entries.length) return '';
  return entries.map(([ex, kcal]) =>
    `<div class="cal-item"><span>${ex}</span><strong>${kcal} kcal</strong></div>`
  ).join('');
}


// ⏸️ MODE JOUR EN PAUSE — décision Michel, 27/07/2026 (ft-v638).
// RIEN n'est supprimé : tout le CSS `.light-mode` reste dans style.css, les fonctions
// ci-dessous restent entières, et le sélecteur Nuit/Jour est seulement MASQUÉ dans
// index.html (#appr-theme). Pour le remettre : passer ce drapeau à false + retirer le
// `display:none` du bloc #appr-theme. Rien d'autre à refaire.
// ⚠️ On n'efface JAMAIS la clé `ft4_theme` : quelqu'un qui était en mode jour retrouvera
// son réglage tel quel le jour où on rouvrira — on force juste l'affichage en nuit.
const LIGHT_MODE_PAUSED = true;

function toggleTheme(btn) {
  if (LIGHT_MODE_PAUSED) return;
  const root = document.getElementById('root');
  const isLight = root.classList.toggle('light-mode');
  document.documentElement.classList.toggle('light-mode', isLight);
  localStorage.setItem('ft4_theme', isLight ? 'light' : 'dark');
  if (btn) btn.innerHTML = isLight ? '🌙 Mode Nuit' : '☀️ Mode Jour';
}

function applyTheme() {
  const saved = localStorage.getItem('ft4_theme');
  const btn = document.getElementById('theme-toggle-btn');
  if (LIGHT_MODE_PAUSED) {
    // Quelqu'un qui était en mode jour repasse en nuit au prochain lancement,
    // sans que son choix soit perdu (la clé reste en place).
    const r = document.getElementById('root');
    if (r) r.classList.remove('light-mode');
    document.documentElement.classList.remove('light-mode');
    return;
  }
  if (saved === 'light') {
    document.getElementById('root').classList.add('light-mode');
    document.documentElement.classList.add('light-mode');
    if (btn) btn.innerHTML = '🌙 Mode Nuit';
  }
}

// -- Apparence : halo (couleur au choix) ou fond uni + theme Jour/Nuit --
function setHalo(mode){        // 'none' = fond uni ; sinon = halo active (garde la couleur courante)
  S.halo = (mode==='none') ? 'none' : 'on';
  try{ localStorage.setItem('ft4_halo', S.halo); }catch(e){}
  persist();
  _applyHalo();
  toast(S.halo==='none' ? 'Apparence : Fond uni' : 'Apparence : Halo active ✨', 'info');
}
function setHaloColor(rgb){    // couleur de la palette -> active le halo avec cette couleur
  S.halo='on'; S.haloColor=rgb;
  try{ localStorage.setItem('ft4_halo','on'); localStorage.setItem('ft4_haloColor',rgb); }catch(e){}
  persist();
  _applyHalo();
}
function setHaloDir(dir){      // 'top' (normal) | 'bottom' (inverse)
  S.haloDir = (dir==='bottom') ? 'bottom' : 'top';
  try{ localStorage.setItem('ft4_haloDir', S.haloDir); }catch(e){}
  persist();
  _applyHalo();
}
function _applyHalo(){
  const root=document.getElementById('root');
  document.documentElement.classList.toggle('no-halo', S.halo==='none');
  if(root){
    root.style.setProperty('--halo-rgb', S.haloColor||'59,130,246');
    if(S.haloDir==='bottom'){
      root.style.setProperty('--halo-y','100%');
      root.style.setProperty('--halo-h','118%');
      root.style.setProperty('--halo-stop','82%');
    }else{
      root.style.setProperty('--halo-y','0%');
      root.style.setProperty('--halo-h','92%');
      root.style.setProperty('--halo-stop','66%');
    }
  }
  const n=document.getElementById('appr-none');
  if(n) n.classList.toggle('active', S.halo==='none');
  const dn=document.getElementById('appr-dir-normal'), di=document.getElementById('appr-dir-invert');
  if(dn) dn.classList.toggle('active', S.haloDir!=='bottom');
  if(di) di.classList.toggle('active', S.haloDir==='bottom');
  document.querySelectorAll('.appr-color').forEach(function(el){
    el.classList.toggle('active', S.halo!=='none' && el.getAttribute('data-rgb')===S.haloColor);
  });
}
function setTheme(mode){
  if (LIGHT_MODE_PAUSED && mode==='light') return;   // mode jour en pause (voir applyTheme)
  const isLight = mode==='light';
  const root=document.getElementById('root');
  root.classList.toggle('light-mode', isLight);
  document.documentElement.classList.toggle('light-mode', isLight);
  try{ localStorage.setItem('ft4_theme', isLight?'light':'dark'); }catch(e){}
  _applyThemeBtns();
  const tb=document.getElementById('theme-toggle-btn'); if(tb) tb.innerHTML = isLight?'🌙 Mode Nuit':'☀️ Mode Jour';
}
// ── Apparence de la carte récup : 'anneau' (défaut) | 'moniteur' (ft-v645) ──
// Deux mises en forme des MÊMES données. Le défaut ne change pour personne :
// il faut venir le choisir dans Menu → Apparence.
function setRingStyle(mode){
  S.ringStyle = (mode==='moniteur') ? 'moniteur' : 'anneau';
  try{ localStorage.setItem('ft4_ringstyle', S.ringStyle); }catch(e){}
  persist();
  _applyRingBtns();
  try{ if(typeof _renderHomeHero==='function') _renderHomeHero(); }catch(e){}
  toast(S.ringStyle==='moniteur' ? 'Récup : style Moniteur 💚' : 'Récup : style Anneau ⭕', 'info');
}
function setEcgStill(v){
  S.ecgStill = !!v;
  try{ localStorage.setItem('ft4_ecgstill', S.ecgStill?'1':'0'); }catch(e){}
  persist();
  _applyRingBtns();
  try{ if(typeof _renderHomeHero==='function') _renderHomeHero(); }catch(e){}
  toast(S.ecgStill ? 'Tracé figé 🩺' : 'Tracé animé 💚', 'info');
}
function _applyRingBtns(){
  const a=document.getElementById('appr-ring-anneau'), m=document.getElementById('appr-ring-moniteur');
  if(a) a.classList.toggle('active', S.ringStyle!=='moniteur');
  if(m) m.classList.toggle('active', S.ringStyle==='moniteur');
  const e=document.getElementById('appr-ecg');
  if(e){ e.classList.toggle('active', !!S.ecgStill);
         e.style.display = (S.ringStyle==='moniteur') ? '' : 'none'; }   // sans objet en style anneau
}
function _applyThemeBtns(){
  const isLight=document.getElementById('root') && document.getElementById('root').classList.contains('light-mode');
  const j=document.getElementById('appr-jour'), n=document.getElementById('appr-nuit');
  if(j) j.classList.toggle('active', !!isLight);
  if(n) n.classList.toggle('active', !isLight);
}



function switchNuTab(tab, btn) {
  ['macros','journal','suppl'].forEach(t => {
    const el = document.getElementById('nu-' + t);
    if (el) el.style.display = t === tab ? 'flex' : 'none';
  });
  document.querySelectorAll('.nu-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (tab === 'suppl') renderSupplements();
  if (tab === 'journal') renderFoodJournal();
  /* ⚠️ L'ONGLET MACROS SE RE-RENDU AUSSI (18/08/2026) — sinon la carte « Où tu en es » reste
     figée sur l'état qu'elle avait en arrivant. Constaté en jouant le vrai parcours : on appuie
     sur « Noter mon premier repas », on note son shaker, on revient sur Macros… et la carte dit
     toujours « note ton premier repas ». *La donnée avait changé, l'écran ne le savait pas.*
     Les deux autres onglets se re-rendaient déjà ; celui-là avait été oublié parce qu'il ne
     contenait, jusqu'à ft-v909, que des chiffres qui ne bougent pas dans la journée. */
  if (tab === 'macros' && typeof renderNutrition === 'function') { try{ renderNutrition(); }catch(e){} }
}

// ─── JOURNAL ALIMENTAIRE ──────────────────────────────────────
/* 🍎 DEUX COLLATIONS, ET L'ORDRE EST CELUI DE LA JOURNÉE (23/08/2026) — Michel : *« pouvoir
   rajouter une collation aussi, il y en a qui prennent une collation le matin et le soir »*.
   ⭐ L'ORDRE A CHANGÉ EXPRÈS : la liste était `petit-déj · déjeuner · collation · dîner`, elle
   suit maintenant la journée réelle. C'est cet ordre qui range les sections du Journal — une
   collation affichée après le dîner se lirait comme une erreur de tri.
   ⛔ `collation` GARDE SA CLÉ : renommer aurait orphelin toutes les entrées déjà notées, qui
   seraient tombées dans le repas par défaut sans que rien ne le signale.
   ⚠️ ET LES LIBELLÉS RESTENT NEUTRES (« Collation 2 », pas « Collation du soir ») : on ne sait
   pas à quelle heure la personne la prend, et l'étiqueter à sa place serait un faux-précis (R29).
   Michel dit « matin et soir », d'autres prendront un goûter à 16 h — les deux doivent tenir. */
const FOOD_MEALS = [
  {k:'petitdej',  ic:'🌅', lbl:'Petit-déj'},
  {k:'collation', ic:'🍎', lbl:'Collation'},
  {k:'dejeuner',  ic:'🍽️', lbl:'Déjeuner'},
  {k:'collation2',ic:'🥜', lbl:'Collation 2'},
  {k:'diner',     ic:'🌙', lbl:'Dîner'}
];
/* ⭐ `null` = la personne n'a RIEN choisi. Le repas réellement employé se lit par
   `_afMealActif()`, jamais par cette variable brute (R2). */
let _afMeal=null;
const FOOD_AI_FREE_LIMIT=25; // ~ une semaine de notes IA en gratuit (illimité en Premium)
/* ⚠️ LE REPLI EST NOMMÉ, PAS POSITIONNEL (23/08/2026). Il valait `FOOD_MEALS[1]`, qui DÉSIGNAIT
   le déjeuner — jusqu'à ce que l'ordre passe en ordre de journée : l'index 1 est devenu la
   collation, et une entrée au repas inconnu serait silencieusement devenue une collation.
   *Un index qui dépend de l'ordre d'un tableau devient faux le jour où on trie ce tableau* (R14). */
function _foodMealInfo(k){return FOOD_MEALS.find(m=>m.k===k)||FOOD_MEALS.find(m=>m.k==='dejeuner');}
/* ═══ 🍽️ LE REPAS ACTIF — LE CHOIX DE LA PERSONNE BAT LA SUGGESTION DE L'HORLOGE ═══════════
   (19/09/2026, cas réel de Michel : *« je rentre ma journée en retard, je choisis Dîner, et
   l'app revient toute seule sur Petit-déjeuner »*.)

   ⛔⛔ CE N'ÉTAIT PAS UNE GÊNE D'AFFICHAGE, LA DONNÉE PARTAIT AILLEURS. Mesuré en conduisant
   l'app, horloge gelée à 09 h : le 1ᵉʳ aliment tombe bien dans `dejeuner`, le 2ᵉ et le 3ᵉ
   dans `petitdej`. Même forme à 16 h (`collation`) et à 21 h (`diner`). *Une personne qui
   remplit sa journée après coup voyait ses aliments s'éparpiller dans des repas qu'elle
   n'avait jamais choisis.*

   ⭐⭐ LA CAUSE TIENT EN UNE LIGNE, ET ELLE EST DANS `openAddFood` : elle RECALCULAIT
   `_afMeal` depuis l'heure **à chaque ouverture** de l'écran d'ajout. Or on rouvre cet écran
   pour CHAQUE aliment. Le choix manuel ne survivait donc jamais au premier ajout.

   ⭐ LE SIGNAL EST L'ABSENCE, PAS UN DRAPEAU. `_afMeal` ne porte plus que le choix EXPLICITE :
   `null` veut dire « la personne n'a rien choisi », et c'est la seule information dont on a
   besoin. ⛔ Pas de booléen « aChoisi », pas de timer, pas d'exception écran par écran —
   c'est la consigne de Michel, et c'est aussi ce qui rend la règle lisible : *l'heure décide
   du défaut, jamais de ce qui a été décidé.*

   ⛔ UN SEUL PROPRIÉTAIRE (R2) : `_afMealActif()` est le seul endroit qui répond à « dans quel
   repas écrit-on ? ». Ses quatre lecteurs — les puces, les deux écrivains du journal et le
   message de confirmation — passent tous par lui. Sans ça, une porte continuerait de lire la
   variable brute et écrirait `null` dans le journal, ce qui est exactement le genre de défaut
   silencieux que ce fichier recense.

   ⚠️ CE QUI N'EST PAS DÉCIDÉ ICI, ET QUI NE DOIT PAS L'ÊTRE PAR DÉFAUT : faut-il oublier le
   choix quand on change de JOUR dans le journal ? Le besoin certain de Michel ne le dit pas,
   donc on n'invente pas de remise à zéro (règle d'or 15). Le choix vit tant que l'app est
   ouverte, et un rechargement complet repart sur la suggestion horaire — comportement actuel,
   inchangé. */
/* ⭐ « À CETTE HEURE-LÀ, DE QUEL REPAS S'AGIRAIT-IL ? » — UN SEUL PROPRIÉTAIRE (R2).
   ⛔⛔ LE PARAMÈTRE EST STRICTEMENT ADDITIF (22/09/2026) : appelée SANS argument, elle rend
   exactement ce qu'elle rendait — l'heure d'aujourd'hui, pour la suggestion du repas actif.
   *Aucun comportement du repas actif ne change*, un témoin le fige.
   👉 Il existe parce que la carte « ce que l'app a appris » doit poser la même question sur une
   heure PASSÉE, et que **recopier cette table ailleurs serait la duplication que ce projet paie
   le plus cher** (R2). Une information, un propriétaire — y compris quand c'est un barème. */
function _afMealDefautHoraire(heure){
  const h=(heure===undefined||heure===null||!isFinite(+heure))?new Date().getHours():+heure;
  return h<11?'petitdej' : h<15?'dejeuner' : h<18?'collation' : 'diner';
}
function _afMealActif(){
  /* ⛔ On vérifie que le choix est une clé RÉELLE : un `_afMeal` bricolé de l'extérieur ne doit
     pas pouvoir faire écrire un repas qui n'existe pas dans `FOOD_MEALS`. On échoue alors sur
     la suggestion horaire, jamais sur une valeur inventée. */
  if(_afMeal && FOOD_MEALS.some(m=>m.k===_afMeal)) return _afMeal;
  return _afMealDefautHoraire();
}
/* ═══ 🫙 TROIS POTS SÉPARÉS, UN SEUL NOMBRE (19/09/2026, phase 3.1) ═══════════════════════
   Michel : *« OUI, séparer le pot `S.foodAiUses`. Les trois capacités sont désormais
   indépendantes. »* — étiquette FREEMIUM 25 · repas décrit FREEMIUM 25 · repli code-barres
   PREMIUM (quota gratuit 0).

   ⭐⭐ POURQUOI UN SEUL COMPTEUR ÉTAIT UN DÉFAUT, ET PAS UN RACCOURCI. Tant que les trois
   capacités partagent `S.foodAiUses`, elles **ne peuvent pas** recevoir trois politiques
   distinctes : lire une étiquette retire un essai au repas décrit, qui n'a rien demandé.
   *Un compteur commun n'est pas une simplification, c'est une politique implicite* — celle
   qui dit « ces trois choses sont la même », ce que la phase 2 a mesuré comme faux.

   ⛔ LE NOMBRE RESTE UNIQUE, ET C'EST LA CONSIGNE (§10) : *« ne crée surtout pas
   FOOD_LABEL_LIMIT = 25 / FOOD_MEAL_LIMIT = 25 dans dix fichiers différents »*. Il y a donc
   UN `FOOD_AI_FREE_LIMIT` et UNE table qui dit quel champ porte quel pot. Trois `25` écrits
   séparément auraient divergé — la seule question aurait été quand (R2).

   ⚠️ LE REPLI CODE-BARRES GARDE UN POT DE 25 ALORS QUE SA POLITIQUE EST « PREMIUM, 0 ».
   Ce n'est pas une demi-mesure, c'est le seul état sûr aujourd'hui : le verrou Premium réel
   appartient à la phase serveur (Michel : *« ne construis pas ici une fausse sécurité
   uniquement client »*), et lui retirer son pot **sans** poser ce verrou l'aurait rendu
   ILLIMITÉ ET GRATUIT — l'exact contraire de la décision. Il a donc son compteur propre :
   la SÉPARATION est faite, l'écart est écrit dans le registre, le verrou viendra.

   ⛔ UNE CAPACITÉ INCONNUE NE REÇOIT PAS DE POT PAR DÉFAUT : `_foodAiLeft` rend 0 et
   `_foodAiEpuise` rend `true`. On échoue FERMÉ — un identifiant mal tapé doit se voir tout
   de suite, pas ouvrir un robinet silencieux (R29). */
const FOOD_AI_POTS={
  'nutrition.label.ai':           'foodLabelAiUses',
  'nutrition.mealEstimate.ai':    'foodMealEstimateAiUses',
  'nutrition.barcode.aiFallback': 'foodBarcodeAiUses'
};
function _foodAiChamp(cap){
  return Object.prototype.hasOwnProperty.call(FOOD_AI_POTS,cap)?FOOD_AI_POTS[cap]:null;
}
function _foodAiLeft(cap){
  const ch=_foodAiChamp(cap); if(!ch)return 0;
  return Math.max(0,FOOD_AI_FREE_LIMIT-(parseInt(S[ch],10)||0));
}
function _foodAiEpuise(cap){ return _foodAiLeft(cap)<=0; }
/* ⭐ UN SEUL PROPRIÉTAIRE DE L'ÉCRITURE (R2, et la leçon du quota serveur de ft-v1224) :
   lire l'état et consommer une unité sont deux gestes différents, et un seul écrit. */
function _foodAiConsomme(cap){
  const ch=_foodAiChamp(cap); if(!ch)return;
  if(S.premium)return;                       // ⛔ le Premium ne consomme aucun pot gratuit
  S[ch]=(parseInt(S[ch],10)||0)+1;
  persist();
  if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  if(typeof _renderAfAiNote==='function')_renderAfAiNote();
}
function showFoodWall(){const el=document.getElementById('ov-food-wall');if(el)el.classList.add('open');}
function closeFoodWall(){const el=document.getElementById('ov-food-wall');if(el)el.classList.remove('open');}

// ─── SCAN CODE-BARRES (ZXing local + Open Food Facts) ─────────
let _bcNutr=null; // {name, kcal100, prot100, carbs100, fat100}

/* ═══ 📦 LE POIDS DU PAQUET — DEMANDÉ À OPEN FOOD FACTS DEPUIS TOUJOURS, JAMAIS LU (08/09/2026)
   Michel : *« mais normalement le code-barres donne le poids avec non ? »*
   ⭐⭐ IL AVAIT RAISON, ET C'ÉTAIT PIRE QUE ÇA : le champ `quantity` est **déjà** dans la liste
   des champs demandés à OFF, à **DEUX** endroits (`_offFetchProduct` et `_offRechercher`) — et
   **ZÉRO ligne du fichier ne le lisait**. Le seul poids employé était `serving_quantity`, la
   *portion* déclarée, qui est souvent absente : on retombait alors sur **100 g par défaut**.
   *On payait la bande passante d'une donnée qu'on jetait à l'arrivée.*

   ⛔⛔ ET ON NE LE PRÉ-REMPLIT PAS, C'EST LA DÉCISION QUI TIENT TOUT LE RESTE. `quantity` est le
   poids **DU PAQUET**, pas de ce qui a été mangé :
     · une boîte de ratatouille qu'on vide dans l'assiette → c'est le bon chiffre ;
     · un pot d'isolat de **1 kg** → personne n'en mange 1 kg.
   👉 *Un chiffre pré-rempli qu'on n'a pas choisi est un chiffre faux présenté comme un fait*
   (**R29**) — c'est mot pour mot la raison écrite deux fois ailleurs dans ce fichier. On PROPOSE
   donc une pastille tapable, sur le patron exact de `_bcProposerDerniere` (**R13**).

   ⚠️ LIMITE DITE PLUTÔT QUE MASQUÉE : je n'ai pas pu interroger Open Food Facts (réseau bloqué
   depuis le conteneur de développement), donc **la couverture réelle du champ n'est pas mesurée**.
   Les témoins portent sur le PARSEUR et sur le CHEMIN, jamais sur un taux de remplissage. */
const _PAQUET_MIN_G=1, _PAQUET_MAX_G=5000;
function _offPoidsPaquet(txt){
  const t=String(txt==null?'':txt).trim().toLowerCase().replace(',','.');
  if(!t) return 0;
  /* ⛔ LES VOLUMES SONT EXCLUS EXPRÈS (R30 : un retrait volontaire s'écrit, sinon il redevient un
     bug). « 1 L » n'est pas « 1000 g » : ça dépend de la densité — 1,0 pour l'eau, 0,92 pour
     l'huile, 1,4 pour le miel. *Convertir reviendrait à inventer une densité qu'on ne connaît
     pas*, et l'app afficherait un poids crédible et faux. Le sujet est noté, pas pris.

     ⛔⛔ ET LES LOTS SONT REFUSÉS PAR L'ANCRAGE, PAS PAR UNE GARDE — c'est le contrôle négatif
     qui me l'a appris. J'avais écrit un `if(/[x×*]/.test(t)) return 0;` au-dessus, avec sa
     justification (« 6 x 125 g » vaut 750 g en paquet et 125 g en unité, donc ambigu). **La
     mutation qui le retirait ne faisait rougir personne** : l'expression ci-dessous est ancrée
     `^…$` sur *un* nombre et *une* unité, donc aucun lot ne peut la traverser de toute façon.
     👉 *Une garde qu'aucun témoin ne peut faire rougir n'est pas une sécurité, c'est de la
     décoration* — et elle laisse croire que le sujet est traité. Elle est donc retirée, et c'est
     le TÉMOIN (« 6 x 125 g » et « 6 × 125 g » rendent 0) qui fige la règle : si quelqu'un
     desserre un jour cet ancrage, il rougira. */
  const m=t.match(/^([0-9]+(?:\.[0-9]+)?)\s*(kg|kilogrammes?|g|gr|grammes?)\s*e?$/);
  if(!m) return 0;
  let g=parseFloat(m[1]); if(!(g>0)) return 0;
  if(m[2][0]==='k') g*=1000;
  /* ⛔ BORNES : au-delà de 5 kg ce n'est plus une référence de portion (sac, format restauration),
     et en dessous du gramme c'est une coquille. On se tait dans les deux cas. */
  if(g<_PAQUET_MIN_G || g>_PAQUET_MAX_G) return 0;
  return Math.round(g*10)/10;
}
/* ⛔ DEUX VARIABLES, DEUX MÉTIERS (R2) — et la seconde n'existe que pour UN chemin.
   `_bcPaquetG` = le poids en grammes du produit À L'ÉCRAN ; son propriétaire unique est
   `_offRemplirFormulaire`, que TOUS les remplissages traversent (scan, recherche par nom,
   CIQUAL, marque, étiquette) — donc il ne peut jamais rester périmé d'un aliment à l'autre.
   `_bcPaquetTxt` = le texte brut renvoyé par OFF, mis de côté par `_lookupBarcode`. Il existe
   pour le cas de ft-v1165 : une fiche TROUVÉE mais SANS valeurs part au calibrage, où l'objet
   produit n'existe plus — sans cette réserve, c'est exactement le produit de Michel qui
   perdrait son poids, celui-là même qui en a le plus besoin. */
let _bcPaquetG=0, _bcPaquetTxt='';

/* ═══ BRIQUE 0 — LA PROVENANCE DE CHAQUE LIGNE DU JOURNAL (18/08/2026) ══════════════════════
   Jusqu'ici une entrée du journal alimentaire s'écrivait :
       { date, meal, name, kcal, prot, carbs, fat, ts }
   — soit un RÉSULTAT sans aucune trace de son origine. Ni la quantité mangée, ni la source du
   chiffre, ni la façon dont il a été saisi, ni l'état de l'aliment (cru/cuit).

   ⚠️⚠️ POURQUOI C'EST LA PREMIÈRE BRIQUE ET PAS UNE AUTRE : c'est la seule qui ne se rattrape
   JAMAIS. Tout le reste (base d'aliments, générateur, niveaux de précision) peut se construire
   dans six mois sur les données existantes. Une entrée écrite sans ces champs, elle, ne les
   retrouvera pas — chaque jour qui passe en fabrique d'autres.

   ⚠️ ET LE CHAMP LE PLUS COÛTEUX N'EST PAS LA SOURCE, C'EST LA QUANTITÉ. Aujourd'hui une ligne
   dit « 380 kcal » sans dire « 250 g de X » : même en connaissant plus tard la bonne valeur au
   100 g, on ne peut RIEN recalculer. Le scan et l'étiquette CONNAISSENT le poids (champ
   `af-bc-grams`) — ils ne l'enregistraient simplement pas.

   ⚠️ DEUX AXES, PAS UN (corrigé par le contre-audit du 18/08) : `saisie` dit COMMENT c'est
   entré, `origine` dit D'OÙ VIENT LE CHIFFRE. Les confondre perd l'information dans les deux
   sens — « manuel » finirait par désigner deux choses différentes selon le contexte.
       code-barres scanné (caméra)  → saisie:'camera-code-local'  origine:'off'
       code-barres lu par l'IA      → saisie:'photo-code-ia'      origine:'off'
       code-barres TAPÉ à la main   → saisie:'code-tape'          origine:'off'
     ⚠️ DEUX NOMS NE SONT PLUS PRODUITS MAIS RESTENT LISIBLES (ft-v1210) :
       'scan' ......... l'ancien nom du décodage caméra, renommé `camera-code-local` à la
                        demande de Michel (*« ne laisse pas cette provenance dépendre d'une
                        valeur par défaut »*) — des lignes déjà enregistrées le portent.
       'photo-code' ... le décodage LOCAL d'une photo, retiré avec `onBarcodeFile` : orphelin
                        depuis ft-v388, et « Capturer » fait mieux (il lit la frame visée).
     *Une provenance qu'on ne sait plus lire est pire qu'une provenance qu'on ne produit plus.*
       aliment tapé à la main → saisie:'manuel'  origine:'utilisateur'
       photo d'étiquette    → saisie:'photo-ia'  origine:'etiquette'
       phrase estimée par l'IA → saisie:'ia-texte' origine:'ia'

   ⚠️⚠️ LES QUATRE CHEMINS DE CODE-BARRES ONT ÉTÉ SÉPARÉS LE 23/08/2026 — ils s'enregistraient
   tous en `'scan'`. Michel : *« ce n'était pas un scan, j'ai rentré le code-barre manuellement »*.
   **Il avait raison, et ce commentaire-ci se contredisait lui-même** (« `saisie` dit COMMENT
   c'est entré »). Mesuré : ses « 6 scans » comptaient en réalité des saisies clavier.
   ⭐ Ce n'est pas cosmétique — les quatre n'ont pas la même fiabilité : `scan` et `photo-code`
   sont décodés par ZXing, qui VÉRIFIE la clé de contrôle ; `photo-code-ia` et `code-tape` sont
   des chiffres non vérifiés, d'où `_eanValide()` et le drapeau `codeDouteux`.
   ⚠️ RÉTROCOMPATIBLE : les entrées existantes gardent `'scan'`. On ne réécrit pas le passé —
   on saura seulement que, avant cette date, `'scan'` couvrait les quatre.

   ⚠️ ON N'INVENTE RIEN : ce qu'on ne sait pas reste `null`. Un `etat` (cru/cuit) ne pourra être
   rempli qu'à partir de la base d'aliments (brique 1) — le champ existe dès maintenant pour que
   les entrées de demain puissent le porter, pas pour être deviné aujourd'hui (R29).
   ⚠️ RÉTROCOMPATIBLE : une entrée sans `v` est une entrée d'avant. On ne la réécrit pas et on
   ne lui suppose aucune provenance — on saura simplement qu'on ne sait pas. */
const FOOD_LOG_V=1;
let _afSrc=null;   // provenance de ce qui remplit ACTUELLEMENT le formulaire (null = saisie main)
function _afSetSrc(o){ _afSrc=o||null; }
/* 🔬 LE VERDICT DU RÉSOLVEUR QUAND IL N'Y A PAS DE POUR-100 g POUR LE PORTER (ft-v1232).
   ⛔ CE N'EST PAS UNE 2ᵉ SOURCE DE VÉRITÉ (R2) : `_bcNutr.fiab` reste prioritaire et fait
   autorité partout où il existe. Celui-ci n'existe QUE pour le seul chemin qui ne peut pas
   avoir de `_bcNutr` — un repas décrit dont l'IA n'a supposé aucun poids. *Sans lui, le
   verdict resterait à l'écran et n'atteindrait jamais la donnée* — le défaut R4 que ce
   chantier ferme. Il se vide dans `_afOublierAliment`, comme tous les autres marqueurs. */
let _afFiab=null;
/* ⚖️ LE PIÈGE DU ×2,7 — UN PAQUET DE PÂTES SCANNÉ PUIS PESÉ CUIT (19/08/2026).
   Open Food Facts donne les valeurs « TELLES QUE VENDUES » : le paquet de pâtes annonce 350
   kcal/100 g, ce sont des pâtes SÈCHES. Quelqu'un qui scanne son paquet puis pèse 200 g de pâtes
   CUITES enregistre 700 kcal au lieu de 260 — un facteur 2,7, tous les jours, dans le même sens.
   ⭐ C'est la même famille que le mélange cru/cuit du plan de repas : un biais SYSTÉMATIQUE, donc
   il survit au moyennage hebdomadaire. C'est la seule classe d'erreur que « cohérence avant
   réactivité » ne peut pas absorber.
   ⛔ ON NE CONVERTIT RIEN, ON PRÉVIENT. Le ratio d'absorption d'eau dépend de la cuisson de
   chacun : le calculer serait inventer un chiffre (R29). Et on ne bloque pas la saisie (R24) —
   une note suffit, la personne sait ce qu'elle a dans son assiette, pas nous.
   ⚠️ LA LISTE EST VOLONTAIREMENT COURTE : uniquement les aliments qui GONFLENT franchement à la
   cuisson et qu'on achète secs. Un aliment dont le poids ne bouge pas (yaourt, fromage, huile)
   n'a rien à faire ici — une note qui s'affiche pour tout n'est plus lue (R24). */
const _SECS_QUI_GONFLENT=/p[âa]tes|spaghetti|macaroni|penne|tagliatelle|coquillettes|riz\b|basmati|quinoa|semoule|couscous|boulgour|lentille|pois cass|pois chiche|haricot sec|flageolet|avoine|floconn/i;
/* ⚖️⛔⛔ ft-v1191 — « LENTILLES CUISINÉES » ÉTAIT CLASSÉ SEC PARCE QUE LE MOT « lentille » EST
   DEDANS, ET RIEN D'AUTRE. Michel, sur sa boîte de Raynal & Roquelaure : *« pour une boîte de
   lentilles cuisinées prête à consommer, cet avertissement semble faux »*. **Il avait raison.**
   ⛔ La règle au-dessus est testée sur le NOM seul, et **elle ne contient aucun mot de cuisson** —
   elle ne pouvait donc pas voir le « Cuisinées » écrit juste à côté. Mesuré, ce n'était pas isolé :
   *riz cuit en sachet* · *poêlée de lentilles cuisinées* · *soupe de lentilles corail* · *salade de
   pois chiches* · *pâtes fraîches cuites* sortaient **tous** en SEC.
   👉 C'est la famille n°1 du dépôt, ***le premier match gagnant*** (`BUGS.md`, ≥ 12 fois) : un mot
   suffit, et le contexte qui l'annule n'est jamais lu.

   ⭐⭐ DEUX SOURCES, DANS CET ORDRE — décision de Michel : *« je préfère ne pas rester sur une
   simple liste de mots »*. La **catégorie** d'Open Food Facts tranche quand elle parle ; le **nom**
   reste le filet quand elle se tait — et elle se tait souvent, `categories_tags` n'étant pas
   toujours renseigné. *Garder le nom n'est pas une faiblesse assumée : c'est le seul recours des
   produits que la base connaît mal.*
   ⚠️ **LIMITE DITE** : `openfoodfacts.org` est injoignable depuis le conteneur de développement
   (403 au CONNECT, vérifié), donc **ces étiquettes n'ont pas pu être confrontées à la vraie base**.
   Elles sont volontairement LARGES, et le repli par le nom couvre à lui seul les huit cas de
   Michel — si une étiquette se révélait fausse, le filet tient quand même. */
const _CAT_PRET=/plats?-|prepared|ready-|canned|conserve|soupe|soup|salade|salad|couscous-prepar|cuisine/i;
const _NOM_CUISINE=/cuisin|\bcuit|\bcuite|conserve|bo[iî]te|pr[êe]t[se]?[- ]?[àa]?[- ]?(consommer|manger)?|soupe|potage|salade|po[êe]l[ée]e|mijot|\bfra[îi]ch/i;
/* ⛔ `_bcCategories` se rend comme la provenance et le poids de paquet (R15) : sans ça, la
   catégorie du produit précédent déciderait pour le suivant — exactement le défaut que
   `_afOublierAliment` existe pour empêcher. */
let _bcCategories='';
function _afNoteEtat(nom){
  const el=document.getElementById('af-etat-note'); if(!el) return;
  /* ⚠️ UN MESSAGE DIRECT PASSE TEL QUEL (ft-v1114) : cette zone était réservée à un seul cas
     (les féculents secs, détectés sur le NOM). Un produit de marque signalé comme douteux a
     besoin de la même place — c'est le dernier écran avant « Ajouter ». ⛔ On étend le
     propriétaire existant plutôt que d'ouvrir une 2ᵉ zone de note, qui finirait par afficher
     deux avertissements à deux endroits pour la même ligne (R2). */
  if(nom && String(nom).indexOf('⚠️')===0){
    el.textContent=String(nom); el.style.display='block'; return;
  }
  /* ⛔⛔ LE PRODUIT EST-IL DÉJÀ PRÊT ? On regarde la CATÉGORIE d'abord, puis le NOM. Les deux
     répondent à la même question — *ce que j'ai dans la main est-il déjà cuit ?* — et une seule
     réponse « oui » suffit à faire taire l'avertissement.
     ⭐ L'asymétrie est voulue et elle se mesure au coût de l'erreur (R29) : se taire à tort sur un
     vrai paquet sec coûte une erreur de facteur 2 à 3 **que la personne peut encore voir** (les
     chiffres sont à l'écran) ; crier à tort sur une conserve coûte la **crédibilité de tous les
     avertissements**, y compris les vrais. *Un message qui se trompe cesse d'être lu, et on perd
     alors les deux.* */
  const pret = (_bcCategories && _CAT_PRET.test(String(_bcCategories)))
            || (nom && _NOM_CUISINE.test(String(nom)));
  if(nom && !pret && _SECS_QUI_GONFLENT.test(String(nom))){
    el.textContent='⚖️ Les valeurs du paquet sont pour le produit SEC. Si tu pèses après cuisson, '
      +'note le poids SEC (une portion cuite pèse 2 à 3 fois plus, et le compte serait faux d\'autant).';
    el.style.display='block';
  } else { el.style.display='none'; }
}
/* ═══ 🥗 LE PONT NUTRITION V2 — jalon 4 (22/10/2026) ═══════════════════════════════════════════════════════
   Décisions : D-096 (Michel : reconstruire le cœur Nutrition) · D-099 (Michel : grammes et ml d'abord ; une
   portion nommée seulement quand son poids est connu, jamais imposée par défaut) · consignes du 22/10 :
   *« le nouveau moteur doit être la seule référence pour le calcul des calories et des macros »*,
   *« aucun ancien journal utilisateur ne doit être modifié automatiquement »*, *« aucune valeur nutritionnelle
   inventée pour compléter un champ manquant »*. Cadre : `docs/NUTRITION-V2-ARCHITECTURE.md` §14.

   Le moteur (`nutrition-v2.js`, `NUT2`) CALCULE, ÉCRIT et LIT. Ce pont fait deux choses, et seulement elles :
     ① traduire l'état d'un écran en objets COMPLETS pour le moteur (fiche, quantité, provenance, corrections) ;
     ② montrer ce que le moteur rend.
   ⛔ Il ne calcule rien lui-même : aucune multiplication de valeurs nutritionnelles n'est écrite ici.
   ⛔ Il ne réécrit jamais une ligne existante sans un geste de la personne (« Enregistrer » d'une modification). */
const _N2_CHAMPS=['kcal','prot','carbs','fat'];

/* La table CIQUAL embarquée vue par le moteur — la seule base qui permette de VÉRIFIER une ancienne ligne.
   ⭐ Pas encore chargée → aucune ancienne ligne n'est « vérifiée » : c'est le repli sûr, jamais l'inverse. */
let _n2CiqIdx=null;
function _n2Ctx(){
  if(!_n2CiqIdx && typeof _ciqual==='object' && _ciqual && Array.isArray(_ciqual.a)){
    const ix={}; _ciqual.a.forEach(r=>{ ix[String(r[0])]={kcal:r[3],prot:r[4],carbs:r[5],fat:r[6],nom:r[1]}; }); _n2CiqIdx=ix;
  }
  return {ciqual:(code)=>(_n2CiqIdx && _n2CiqIdx[String(code)])||null};
}
/* ═══ 🛡️ NUT-REF-HIST-01 (30/10/2026, ordre de Michel) — UNE ANCIENNE FICHE ERRONÉE NE SERT PLUS À RECALCULER UNE NOUVELLE SAISIE ═══
   `fiab:'source'` est la provenance DÉCLARÉE d'une ancienne ligne, pas la preuve que son pour-100 g est juste (mesuré : 65 kcal pour 20 g de
   protéines et 4 g de lipides, « fiable », rendue comme fiche d'identité d'un code-barres et utilisée pour recalculer et pour juger d'autres saisies).
   · `_n2ControlerReference(fiche, preuveSource)` rend {etat:'suspect'|'non_verifiee'|'admissible', raison}. SUSPECT = démontré impossible : valeur
     négative / non finie, énergie sous le plancher 4×P + 9×L (même tolérance, dérivée de la précision des chiffres, que le résolveur : `_nrjPlancher`),
     masse qui ne tient pas dans 100 g (`_masseImpossibleVals`). ⛔ Jamais « suspect » parce que les calories s'écartent de 4P + 4G + 9L : fibres, polyols,
     alcool et règles d'étiquetage l'expliquent — cette formule est indicative, pas une preuve. ⛔ Cohérent ne veut PAS dire exact : sans preuve de source,
     le meilleur état est `non_verifiee`.
   · `preuveSource` vient d'une vérification INDÉPENDANTE fournie par l'appelant (`_n2PreuveSource` : la table CIQUAL, par identifiant) — jamais de
     `fiche.fiab`, de `n2.f`, d'une autre ligne ni d'un favori de même `sourceId` : plusieurs copies de la même erreur ne font pas plusieurs preuves.
     Une source indépendante fait foi sur l'arithmétique (l'entrée « Cola sans sucres » de la table CIQUAL, 0 kcal pour 0,1 g de P et de L, serait sinon
     « suspecte » : 1 entrée sur 3 484).
   · `_n2Reprise(ligne)` est l'UNIQUE lecteur de la fiche d'une ancienne ligne : une fiche suspecte n'est jamais rendue (`fiche:null`, `ficheSuspecte`), la
     ligne et ses valeurs enregistrées restent telles quelles, simplement elles ne servent plus à recalculer. Toutes les portes (reprise, « + Ajouter »,
     repas habituel, favori, « Modifier ») passent par lui : aucune ne contourne les autres.
   · La fiche COHÉRENTE de la propre ligne continue de servir à cette ligne (« Modifier » la quantité d'une ligne OFF, hors ligne) — mais ne passe JAMAIS
     d'une ligne à l'autre sans preuve indépendante (`_n2FicheIdentite`, `_n2FichesVerifiees`). */
const _N2_REF_SUSPECTE='Ancienne fiche non vérifiée. Les valeurs enregistrées sont conservées, mais ne peuvent pas servir à recalculer une nouvelle quantité.';
function _n2ControlerReference(fiche, preuveSource){
  const p=fiche && fiche.p100;
  if(!p || typeof p!=='object') return {etat:'suspect', raison:'fiche_absente'};
  let n=0;
  for(const c of _N2_CHAMPS){
    const x=p[c]; if(x===undefined || x===null) continue;
    if(typeof x!=='number' || !isFinite(x) || x<0) return {etat:'suspect', raison:'valeur_invalide'};
    n++;
  }
  if(!n) return {etat:'suspect', raison:'fiche_absente'};
  if(typeof p.kcal!=='number') return {etat:'non_verifiee', raison:'energie_absente'};   // des calories absentes ne sont pas un zéro
  if(!preuveSource){
    const k=p.kcal, pr=(typeof p.prot==='number')?p.prot:0, f=(typeof p.fat==='number')?p.fat:0;
    if(k>0){ if(_nrjPlancher(k, pr, f)) return {etat:'suspect', raison:'energie_impossible'}; }
    else if(pr>0 || f>0){   // 0 kcal est un vrai zéro seulement sans protéines ni lipides
      const tol=_nrjPrecision(k)+4*_nrjPrecision(pr)+9*_nrjPrecision(f);
      if(k+tol<4*pr+9*f) return {etat:'suspect', raison:'energie_impossible'};
    }
    if(fiche.base==='g' && ['prot','carbs','fat'].every(c=>typeof p[c]==='number') && _masseImpossibleVals(100, p.prot, p.carbs, p.fat))
      return {etat:'suspect', raison:'masse_impossible'};
    return {etat:'non_verifiee', raison:'source_non_confirmee'};
  }
  return {etat:'admissible'};
}
/* LA RÉFÉRENCE INDÉPENDANTE D'UN IDENTIFIANT : la ligne de la table LOCALE qui porte cet identifiant (`ciqual:NNNN` → la table CIQUAL ; `marque:Enseigne:Nom` → la
   base d'enseignes). Rend null si la table n'est pas chargée (hors ligne : aucune preuve n'est fabriquée), si l'identifiant est inconnu ou AMBIGU (deux lignes
   pour le même identifiant tronqué à 32 car. : ce n'est pas une preuve). Open Food Facts n'a pas de copie locale : sa preuve est la réponse EN LIGNE du code-barres. */
let _n2MarqueIdx=null, _n2MarqueIdxDe=null;
/* UNE seule façon de construire la fiche d'une enseigne (R2) : la proposition « marque » ET la preuve de la table passent ici — jamais deux copies de la même loi (`_ref100`, une porte). */
function _n2MarqueRef(a){ return _ref100(a[1]+' · '+a[0], a[3], a[4], a[5], a[6], {origine:'marque'}); }
function _n2RefTable(sid){
  sid=String(sid||'').trim();
  const m=/^ciqual:(\d+)$/.exec(sid);
  if(m){ const r=_n2Ctx().ciqual(m[1]); return r ? {type:'ciqual', p100:{kcal:r.kcal, prot:r.prot, carbs:r.carbs, fat:r.fat}, nom:String(r.nom||'')} : null; }
  if(sid.indexOf('marque:')===0 && typeof _marques==='object' && _marques && Array.isArray(_marques.a)){
    if(_n2MarqueIdxDe!==_marques){
      const ix=Object.create(null); _marques.a.forEach(a=>{ const k=('marque:'+a[0]+':'+a[1]).slice(0,32); (ix[k]=ix[k]||[]).push(a); });
      _n2MarqueIdx=ix; _n2MarqueIdxDe=_marques;
    }
    const l=_n2MarqueIdx[sid]; if(!l || l.length!==1) return null;
    const a=l[0];
    /* les valeurs telles que l'app les enregistre pour une fiche d'enseigne (le même constructeur que `_afSuggPrendreMarque`, énergie dérivée comprise) */
    return {type:'marque', p100:_per100De(_n2MarqueRef(a)), nom:a[1]+' · '+a[0]};
  }
  return null;
}
function _n2MemesValeurs(p100, ref){
  return _N2_CHAMPS.every(c=>{
    const a=p100 && p100[c], b=ref && ref[c], ta=(typeof a==='number' && isFinite(a)), tb=(typeof b==='number' && isFinite(b) && b>=0);
    return ta===tb && (!ta || a===b);
  });
}
/* La preuve INDÉPENDANTE d'une fiche d'ancienne ligne : sa table locale, par identifiant, redonne EXACTEMENT ses valeurs. */
function _n2PreuveSource(fiche, sid){
  if(!fiche || !fiche.p100) return false;
  const ref=_n2RefTable(sid);
  return !!ref && _n2MemesValeurs(fiche.p100, ref.p100);
}
/* La table, elle, DIT autre chose que la copie : une copie cohérente avec elle-même ne devient pas fiable pour autant (NUT-REF-HIST-01, B). */
function _n2Contredite(fiche, sid){
  if(!fiche || !fiche.p100) return false;
  const ref=_n2RefTable(sid);
  return !!ref && !_n2MemesValeurs(fiche.p100, ref.p100);
}
function _n2Reprise(l){
  const N=(typeof NUT2==='object'&&NUT2)?NUT2:null; if(!N) return null;
  const R=N.reprise(l, _n2Ctx());
  if(!R || !R.ok || !R.fiche) return R;
  const c=_n2ControlerReference(R.fiche, _n2PreuveSource(R.fiche, l && l.sourceId));
  if(c.etat==='suspect')
    return Object.assign({}, R, {fiche:null, statut:'non-verifiee', corrections:[], ficheSuspecte:{raison:c.raison}, controleReference:c});
  /* `controleReference` : le verdict du contrôle, EN MÉMOIRE seulement (jamais écrit : aucun champ persistant, `R.statut` et la ligne ne bougent pas).
     `non_verifiee` garde `R.fiche` — elle sert à l'unique exception (« Modifier » la quantité de SA PROPRE ligne) — mais ne crée jamais une
     nouvelle ligne : voir `_n2FicheNonVerifiee`. `contredite` : la TABLE locale (CIQUAL, enseigne) dit autre chose que la copie. */
  const ctl=_n2Contredite(R.fiche, l && l.sourceId) ? Object.assign({}, c, {contredite:true}) : c;
  return Object.assign({}, R, {controleReference:ctl});
}
/* ⛔ LA FRONTIÈRE (correctif final de NUT-REF-HIST-01, Michel, 30/10) — une ancienne fiche OFFEN FOOD FACTS cohérente mais SANS preuve
   indépendante (`non_verifiee`) ne crée JAMAIS une ligne automatiquement : ni « + Ajouter », ni repas habituel, ni favori, ni reprise à
   l'écran (qui n'hydrate pas le bloc « Quantité » avec elle). Elle sert à UNE chose : modifier la quantité de SA PROPRE ligne
   (`saveEditFood`), avec avertissement visible, sans acquérir de statut vérifié.
   La frontière vise la source `off` — la seule dont la copie du journal est une copie d'une base EN LIGNE qu'on peut retrouver (le code-barres) ;
   une fiche DÉCLARÉE par la personne, une fiche d'ENSEIGNE (table livrée avec l'app) et une fiche CIQUAL (table locale, preuve = la table) n'en
   relèvent pas. */
const _N2_REF_NON_VERIFIEE='Ancienne fiche non vérifiée. Retrouve le produit en ligne avant de le réutiliser, ou saisis personnellement ses valeurs.';
function _n2FicheNonVerifiee(R){
  if(!(R && R.fiche && R.controleReference)) return false;
  /* ① une fiche OFF sans preuve indépendante ; ② une copie que la TABLE locale (CIQUAL, enseigne) contredit — cohérente avec elle-même, mais pas la source */
  return (R.fiche.source==='off' && R.controleReference.etat==='non_verifiee') || R.controleReference.contredite===true;
}
/* ⭐ NUT-CIQ-HL-01 (Claude Principal, 25/10 soir — sa sonde C2k) — POURQUOI une ancienne ligne ne se recalcule pas. Une ligne
   CIQUAL (`ciqual:…`) dont la TABLE n'a pas pu être chargée (hors ligne : `data/ciqual.json` se télécharge à la demande, il n'est
   pas dans le cache — R30) n'est pas « sans fiche » : c'est sa RÉFÉRENCE qui manque, pour l'instant. L'écran disait « cet ancien
   aliment n'a pas de fiche vérifiée » — faux. ⛔ Le refus d'une autre quantité reste (D-101 ⑨ : sans la table, rien ne se
   recalcule) : seule la PHRASE change, dans l'ajout et dans « Modifier ». Lecture seule. */
function _n2CiqualAbsente(sid){
  return /^ciqual:/.test(String(sid||'').trim()) && !(typeof _ciqual==='object' && _ciqual && Array.isArray(_ciqual.a));
}
/* ⛔⛔ …MAIS LA TABLE N'ÉTAIT CHARGÉE QU'À LA PREMIÈRE RECHERCHE (mesuré le 22/10) : avant toute recherche, « Mes
   aliments », « + » et « Modifier » traitaient une ancienne ligne CIQUAL parfaitement vérifiable en NON vérifiée —
   le même aliment se recalculait ou non selon un geste fait avant, invisible. Une reprise qui en a besoin ATTEND
   donc la table (locale, `_ciqualCharger`), UNE fois par session ; si elle ne vient pas (hors ligne, jamais
   chargée), la ligne reste non vérifiée — le repli sûr, jamais l'inverse. */
let _n2CiqTente=false;
function _n2BesoinCiqual(l, avecCand){
  return !_n2CiqTente && !(typeof _ciqual==='object' && _ciqual) && typeof _ciqualCharger==='function'
    && !!l && (
      (!(l.n2 && l.n2.s===1 && l.n2.m==='p') && typeof l.sourceId==='string' && /^ciqual:/.test(l.sourceId))   // NV2-FIAB : une copie déclarée garde aussi son identité
      /* NIDT : une ligne SANS identité dont le nom est celui de lignes CIQUAL du journal (`avecCand`, seulement les deux portes qui
         ouvrent l'écran) : la table d'abord, pour que le candidat s'affiche avec sa fiche (ses kcal/100 g) au lieu d'un « à charger ». */
      || (!!avecCand && !(typeof l.sourceId==='string' && l.sourceId.trim()) && _n2Candidats(l).some(c=>_N2_ID_CIQUAL.test(c.sid))));
}
function _n2Apres(lignes, suite, avecCand){
  if(!(lignes||[]).some(l=>_n2BesoinCiqual(l, avecCand))) return suite();
  _ciqualCharger().then(()=>{ _n2CiqTente=true; suite(); });
}

/* Une référence d'écran (« ces valeurs valent pour `ref` g — ou ml ») → une fiche du moteur, pour 100.
   ⭐ Une référence de 100 se recopie TELLE QUELLE (aucune opération, donc aucun bruit de virgule).
   ⛔ Un champ absent (`null`, vide, illisible) reste ABSENT — jamais 0. */
function _n2Fiche(vals, ref, unite, prov){
  const p100={};
  _N2_CHAMPS.forEach(c=>{
    const x=(vals||{})[c];
    if(x===undefined || x===null || x==='' || !isFinite(+x)) return;
    p100[c]=(ref===100)?(+x):(+x)*100/ref;
  });
  return Object.assign({base:(unite==='ml')?'ml':'g', p100:p100}, prov||{});
}

/* D'où vient une fiche, et quelle confiance lui accorder — selon la porte qui l'a posée.
   ⭐ Seule une BASE (Open Food Facts, CIQUAL, fiche d'enseigne) est « source » ; ce que l'IA a lu ou estimé est
   « estimé » ; ce que la personne a recopié ou tapé est « déclaré ». ⛔ Une énergie que le résolveur a dû
   recalculer ou n'a pas su trancher n'est plus celle de la source : la fiche descend à « estimée ». */
function _n2SourceFiche(src, ref){
  const s=src||{}, z=ref&&ref.fiab;
  let o;
  if(s.n2f) o={source:s.n2f.source, fiab:s.n2f.fiab, version:s.n2f.version||null};
  else if(s.origine==='ciqual') o={source:'ciqual', fiab:'source', version:'CIQUAL-'+((typeof _ciqual==='object'&&_ciqual&&_ciqual.version)||'2025')};
  else if(s.origine==='off' || s.origine==='marque') o={source:s.origine, fiab:'source'};
  else if(s.origine==='etiquette') o={source:'etiquette', fiab:(s.saisie==='photo-ia')?'estimee':'declaree'};
  else if(s.origine==='ia') o={source:'ia', fiab:'estimee'};
  else o={source:'utilisateur', fiab:'declaree'};
  if(z && (z.etat==='DERIVE_ESTIMABLE' || z.etat==='NON_RESOLU') && o.fiab==='source') o.fiab='estimee';
  return o;
}

/* La fiche du bloc « Quantité » (un pour-100 g ou ml connu) : scan, CIQUAL, enseigne, étiquette, calibrage,
   estimation IA qui annonce son poids, reprise d'une fiche de confiance. */
function _n2FicheBc(){
  if(typeof _bcNutr!=='object' || !_bcNutr) return null;
  const ab=_bcNutr.absents||[], v={};
  _N2_CHAMPS.forEach(c=>{ if(ab.indexOf(c)<0) v[c]=_bcNutr[c+'100']; });
  return _n2Fiche(v, 100, _bcNutr.base, Object.assign(_n2SourceFiche(_afSrc, _bcNutr),
    {cle:(_afSrc&&_afSrc.sourceId)?String(_afSrc.sourceId).slice(0,32):null,
     etat:(_afSrc&&_afSrc.etat)||null, libelle:String(_bcNutr.name||'')}));
}

/* 🔒 NUT-VERROU-01 (29/10/2026, décision de Michel) — UNE FICHE IDENTIFIÉE (CIQUAL, Open Food Facts, enseigne) EST VERROUILLÉE : seule la
   quantité change, les calories et macros se recalculent TOUJOURS depuis la fiche. Le verrou vit à QUATRE niveaux : (1) ici, l'écran —
   champs en lecture seule ; (2) les anciennes fonctions de correction (`_afSaisieValeur`, `_efSaisieValeur`, `_afCorrigerKcal`,
   `_efCorrigerKcal`), qui ne font plus rien sur une fiche verrouillée même appelées sans bouton ; (3) le moteur, qui REFUSE toute
   correction (`FICHE_VERROUILLEE`, nutrition-v2.js) ; (4) les reprises (favori, repas habituel, ajout rapide), dont le moteur ne reprend
   plus les anciennes corrections. ⛔ Une fiche déclarée (tapée) ou estimée (IA) n'est PAS identifiée : son parcours est inchangé.
   `pre` = 'af' (écran d'ajout : la fiche du bloc « Quantité ») ou 'ef' (modification : la fiche de la ligne). */
function _n2VerrouEcran(pre){
  const N=(typeof NUT2==='object'&&NUT2)?NUT2:null; if(!N || typeof N.verrouillee!=='function') return false;
  try{
    if(pre==='af') return !!(typeof _bcNutr==='object' && _bcNutr && N.verrouillee(_n2FicheBc()));
    if(pre==='ef') return !!(_efR && ((_efR.fiche && N.verrouillee(_efR.fiche)) || _efR.ficheSuspecte));   // NUT-REF-HIST-01 : une fiche suspecte verrouille aussi (seul le repas se change)
  }catch(e){}
  return false;
}
/* Les quatre champs en lecture seule tant que la fiche est verrouillée (et redevenus libres sinon) ; la valeur montrée est gardée pour
   la rendre si un appel direct tente de la changer. */
function _n2VerrouChamps(pre){
  const v=_n2VerrouEcran(pre);
  _N2_CHAMPS.forEach(c=>{
    const el=document.getElementById(pre+'-'+c); if(!el) return;
    el.readOnly=v; el.style.opacity=v?'0.78':'';
    if(v) el.dataset.ref=el.value; else delete el.dataset.ref;
  });
  /* FINALISATION : le NOM du produit identifié est verrouillé aussi (le repas, non : il appartient à la ligne du journal). */
  const nm=(pre==='ef') ? document.getElementById('ef-name') : null;
  if(nm){ nm.readOnly=v; nm.style.opacity=v?'0.78':''; }
  return v;
}
/* Un appel direct (sans bouton) a tenté de changer un champ verrouillé : le champ retrouve ce que la fiche donne. */
function _n2VerrouRendre(el){ if(el && el.dataset && el.dataset.ref!==undefined) el.value=el.dataset.ref; }

/* Montrer dans les 4 champs ce que le moteur a calculé.
   ⛔ Un champ absent s'affiche VIDE (« ? »), jamais 0 ; ⛔ un champ corrigé à la main garde sa correction (CR-2). */
function _n2Afficher(pre, r, corr){
  _N2_CHAMPS.forEach(c=>{
    const el=document.getElementById(pre+'-'+c); if(!el) return;
    if(corr && corr[c]) { el.value=corr[c].v; return; }
    el.value=(r && r.ok && (c in r.valeurs)) ? r.valeurs[c] : '';
  });
  _n2VerrouChamps(pre);   // NUT-VERROU-01 : lecture seule si la fiche est identifiée (redevient libre sinon)
}
/* Lire les 4 champs : vide = INCONNU (clé absente), jamais 0. */
function _n2LireChamps(pre){
  const o={};
  _N2_CHAMPS.forEach(c=>{
    const s=String((document.getElementById(pre+'-'+c)||{}).value||'').trim();
    if(s==='') return;
    const v=parseInt(s,10);
    if(isFinite(v) && v>=0) o[c]=v;
  });
  return o;
}

/* ⭐ L'ÉCRIVAIN UNIQUE. Toutes les portes passent ici : ajout, ajout rapide, repas habituel, modification.
   Le moteur construit la ligne (ou refuse) ; la douane l'OBSERVE sous le nom historique de sa porte (gel du
   13/09 : ses règles, son carnet et son format ne bougent pas, elle ne bloque rien) ; puis la ligne entre au
   journal — à la fin, ou À LA PLACE d'elle-même pour une modification (même `id`).
   ⛔ Rien n'est écrit si le moteur refuse : pas de ligne à moitié, pas de valeur de repli. */
function _n2Enregistrer(entree, porte){
  const N=(typeof NUT2==='object'&&NUT2)?NUT2:null;
  if(!N) return {ok:false, erreur:'MOTEUR_ABSENT'};
  /* ⭐ NUT-REF-HIST-02 (arbitrage CTO, 30/10) — L'ÉCRIVAIN UNIQUE ACCEPTE AUSSI UN GROUPE (un tableau d'entrées), et c'est ce qui rend « tout ou rien »
     démontrable sans retour arrière. Trois temps, dans cet ordre, et le premier est le seul qui peut échouer :
       ① VALIDER TOUT — chaque entrée passe par le moteur (`NUT2.ligneNouvelle`, pur) ; une seule entrée refusée et la fonction RENDS SANS AVOIR RIEN FAIT :
         ni douane, ni carnet, ni journal. Un groupe n'accepte ni `repasSeul`, ni `remplace` (ce sont des modifications, pas des ajouts) ni un identifiant déjà
         présent au journal ou répété dans le groupe (un double appui rejoue les mêmes identités : refusé ici, au niveau de l'écrivain, pas seulement à l'écran) ;
       ② LA DOUANE, seulement quand tout est validé (elle compte dans son carnet : aucun compteur ne bouge pour un groupe refusé) ;
       ③ UNE SEULE insertion dans le journal — un seul appel, après lequel il ne reste rien qui puisse échouer.
     Une entrée seule suit EXACTEMENT le même chemin (un groupe de un) : le comportement des trois appelants d'origine ne bouge pas.
     ⛔ Ce n'est PAS une transaction distribuée : `persist()` et la synchronisation distante se font APRÈS, par l'appelant, et ne sont pas atomiques avec elle. */
  const groupe=Array.isArray(entree), entrees=groupe?entree:[entree];
  if(!entrees.length) return {ok:false, erreur:'GROUPE_VIDE'};
  const vus=groupe ? new Set((S.foodLog||[]).map(l=>l&&l.id)) : null;
  const rs=[];
  for(let k=0;k<entrees.length;k++){
    const e=entrees[k];
    if(groupe){
      if(!e || e.repasSeul || e.remplace) return {ok:false, erreur:'GROUPE_INVALIDE', rang:k};
      if(vus.has(e.id)) return {ok:false, erreur:'ID_EXISTANT', rang:k};
      vus.add(e.id);
    }
    /* FINALISATION : ne changer QUE le repas d'une fiche identifiée ne recalcule rien — le moteur rend la ligne d'avant, son repas en plus. */
    const r=e.repasSeul ? N.changerRepas(e.remplace, e.repas) : N.ligneNouvelle(e);
    if(!r.ok) return groupe ? Object.assign({}, r, {rang:k}) : r;
    rs.push(r);
  }
  rs.forEach((r,k)=>{ if(!entrees[k].repasSeul){ try{ _douaneLigne(r.ligne, porte); }catch(e){} } });
  if(!S.foodLog) S.foodLog=[];
  if(!groupe && entree.remplace){
    const i=S.foodLog.indexOf(entree.remplace);
    if(i<0) return {ok:false, erreur:'LIGNE_INTROUVABLE'};
    /* 🔁 NUT-SYNC-01 FINAL — LA RÉVISION SUIT LA LIGNE. Le moteur reconstruit la ligne et ne connaît pas `rev` (posée par le serveur) : sans cette recopie, la modification suivante partirait sans
       révision de base et le serveur y verrait un FAUX conflit avec elle-même (trouvé par le banc : « modifier un repas déjà synchronisé » donnait deux repas). La révision de base est celle de
       la ligne REMPLACÉE ; le serveur seul la fait avancer. */
    const _r=entree.remplace;
    if(_r && Number.isSafeInteger(_r.rev) && rs[0].ligne && typeof rs[0].ligne==='object'){ rs[0].ligne.rev=_r.rev; if(_r.modifiedAt) rs[0].ligne.modifiedAt=_r.modifiedAt; }
    S.foodLog[i]=rs[0].ligne;
  }else S.foodLog.push(...rs.map(r=>r.ligne));
  return groupe ? {ok:true, lignes:rs.map(r=>r.ligne)} : rs[0];
}

/* Ce que la personne lit quand le moteur refuse — une phrase par cause, jamais un code. */
function _n2Message(r){
  const e=r&&r.erreur;
  const M={
    QUANTITE_INVALIDE:'Combien en as-tu mangé ? Indique une quantité en grammes (ou en ml) — rien n\'a été ajouté.',
    PORTION_SANS_POIDS:'Une portion doit avoir son poids : indique le poids d\'une portion, ou passe en grammes — rien n\'a été ajouté.',
    PORTION_SANS_LIBELLE:'Dis ce qu\'est une portion (steak, part, bol…), ou passe en grammes — rien n\'a été ajouté.',
    UNITE_INCOMPATIBLE:'Cette fiche est donnée pour 100 g : indique la quantité en grammes — rien n\'a été ajouté.',
    REPAS_ABSENT:'Choisis le repas — rien n\'a été ajouté.',
    NOM_ABSENT:'Donne un nom à l\'aliment.',
    DECLARE_INVALIDE:'Renseigne au moins les calories.',
    FICHE_INVALIDE:'Cette fiche n\'a aucune valeur utilisable — recopie l\'étiquette pour 100 g.',
    FICHE_VERROUILLEE:'Les valeurs de cette fiche sont verrouillées : seule la quantité se modifie — rien n\'a été ajouté.',
    NOM_VERROUILLE:'Le nom d\'un produit identifié ne change pas : seuls la quantité et le repas se modifient — rien n\'a été ajouté.',
    ID_EXISTANT:'Ces aliments viennent déjà d\'être ajoutés — rien n\'a été ajouté une deuxième fois.',
    HISTORIQUE_PLEIN:'L\'historique des anciennes corrections de cette ligne est plein : aucune trace n\'est effacée, donc rien n\'a été ajouté. Pour repartir de la fiche, supprime la ligne puis ajoute-la de nouveau.'
  };
  return M[e] || ('Enregistrement refusé ('+(e||'?')+') — rien n\'a été ajouté.');
}

/* ⭐⭐ NUT-REF-HIST-02 (3B) — SAUVEGARDER LE JOURNAL, ET SAVOIR SI ÇA A ÉCRIT.
   Les écrivains du journal (« + Ajouter », « + » d'« Mes aliments », « Modifier », la croix, « Tes repas habituels ») appelaient `persist()` puis annonçaient « ✅ » : `persist()`
   ne rend rien (voir `state.js`), donc une panne du stockage passait pour un succès et le repas disparaissait au redémarrage. `_journalPersister` rend le STATUT de l'écrivain
   dédié du journal (`_ecrireJournalLocal`) pour CETTE sauvegarde : `true` seulement si la clé a été écrite (ou en mode démo, qui n'écrit rien par conception) ; « non tentée »
   (une exception avant le journal) vaut « non confirmée ». Le contrat de `persist()` n'a pas changé, Séance non plus.
   ⛔ Trois choses qu'on ne confond pas : la modification EN MÉMOIRE (déjà faite quand on arrive ici et JAMAIS défaite), la sauvegarde LOCALE (ce que dit cette fonction) et la
   synchro CLOUD (différée par `persist()`, sans accusé : elle n'est jamais annoncée comme faite). */
function _journalPersister(){
  const avant=_journalEtat().seq;
  try{ persist(); }catch(e){ try{ console.warn('[FT journal] persist() a levé',e); }catch(_){} }
  if(window._demoMode) return true;
  const a=_journalEtat();
  return a.seq>avant && a.ok===true;
}
/* Le seul message d'échec de sauvegarde du journal : un FAIT et la marche à suivre — jamais « touche de nouveau le repas » (ce serait un deuxième ajout). */
const _N_MSG_JOURNAL='Pas enregistré sur le téléphone (stockage plein ?) : c\'est à l\'écran mais ce sera PERDU si tu fermes l\'application. Fais de la place, puis touche « Réessayer l\'enregistrement » en haut du journal — ne le ressaisis pas.';
/* NUT-SYNC-01 — les deux messages de la suppression. 1) le registre n'a pas pu être écrit : RIEN n'a changé, la ligne est conservée. 2) le registre est écrit (la suppression est
   DÉFINITIVE, elle ne reviendra pas) mais le journal n'a pas pu être réécrit : on le dit, sans parler de perte pour la ligne supprimée. */
const _N_MSG_SUPPRESSION='Suppression NON enregistrée (stockage plein ?) : le repas est conservé. Fais de la place, puis réessaie.';
const _N_MSG_SUPPR_JOURNAL='Suppression bien enregistrée, mais le journal n\'a pas pu être réécrit sur le téléphone (stockage plein ?). Fais de la place, puis touche « Réessayer l\'enregistrement » en haut du journal.';
/* Le bandeau du journal tant que la dernière sauvegarde a échoué (`ok===false`) : il disparaît dès qu'une sauvegarde réussit (aucune donnée de plus, rien à nettoyer). */
function _journalBandeau(){
  if(_journalEtat().ok!==false) return '';
  return '<div role="alert" style="margin-bottom:10px;padding:10px 12px;border-radius:10px;background:var(--bg3);border:1px solid var(--red);">'
    +'<div style="font-size:12.5px;color:var(--t1);line-height:1.4;">⚠️ Ces ajouts ne sont <b>pas enregistrés sur le téléphone</b> (stockage plein ?). Ils seront perdus si tu fermes l\'application.</div>'
    +'<button type="button" onclick="_journalReessayer()" style="display:block;width:100%;min-height:44px;margin-top:8px;padding:10px 12px;border-radius:9px;border:1px solid var(--red);background:var(--red);color:#fff;font-size:13px;font-weight:700;font-family:var(--font);cursor:pointer;touch-action:manipulation;">Réessayer l\'enregistrement</button>'
    +'</div>';
}
/* « Réessayer l\'enregistrement » : on RÉÉCRIT ce qui est déjà en mémoire — aucune ligne créée, aucune ligne retirée, donc aucun doublon possible. */
function _journalReessayer(){
  const ok=_journalPersister();
  try{ renderFoodJournal(); }catch(e){}
  try{ if(typeof renderNutrition==='function')renderNutrition(); }catch(e){}
  toast(ok ? 'Enregistré sur le téléphone ✅' : _N_MSG_JOURNAL, ok ? 'success' : 'error');
}

/* ── L'état V2 de l'écran d'ajout (et de la modification) ──
   `_afCalc` : les valeurs que le moteur vient de calculer (null s'il n'y a pas de calcul en cours) ;
   `_afCorr` : les valeurs retouchées À LA MAIN sur un calcul, {champ:{v, avant, le}} — gardées et tracées (CR-2) ;
   `_afValeursTapees` : la personne a tapé ses propres valeurs (elles sont DÉCLARÉES, pas estimées) ;
   `_afPropPose` / `_afPropOrigine` : une quantité a été POSÉE par un geste dans le bloc sous les valeurs
   (frappe ou pastille) — le jumeau exact de `_bcQtyPose` (garde-fou large du 10/09) ;
   `_bcQtyOrigine` : d'où vient la quantité du bloc « Quantité » (frappe ou pastille). */
let _afCalc=null, _afCorr={}, _efCalc=null, _efCorr={};
let _afValeursTapees=false, _afPropPose=false, _afPropOrigine='tapee', _bcQtyOrigine='tapee';
/* D-103 : la pastille « ↩ 3 portions (450 g) (la dernière fois) » — proposée (`_bcDernPortion`), puis prise (`_bcPortionPrise`). */
let _bcDernPortion=null, _bcPortionPrise=null;

/* Les valeurs présentes d'un jeu (un champ vide ou absent n'y est pas) — sans aucune opération. */
function _n2Presentes(v){
  const o={};
  _N2_CHAMPS.forEach(c=>{ const x=(v||{})[c]; if(x!==undefined && x!==null && x!=='' && isFinite(+x)) o[c]=+x; });
  return o;
}
/* Les valeurs de `n` portions, PAR LE MOTEUR — et seulement si le poids d'UNE portion est connu (D-099).
   ⛔ Sans ce poids : les valeurs d'une portion, telles qu'écrites, et rien d'autre (aucune multiplication). */
function _n2Portion(pre, base, n, libelle, poids){
  if(!(+poids>0) || !(+n>0) || +n===1){
    _n2Afficher(pre, {ok:true, valeurs:_n2Presentes(base)}, null);
  }else{
    const r=NUT2.calcule(_n2Fiche(base, +poids, 'g'),
      {val:+n, unite:'portion', portion:{libelle:String(libelle||'').trim()||'portion', poids:+poids, unite:'g'}});
    _n2Afficher(pre, r, null);
  }
  const coh=(pre==='af')?_afCoherence:_efCoherence;
  if(typeof coh==='function') coh();
}
/* Une PROPOSITION de quantité : un toucher la pose, rien ne s'enregistre tant qu'on n'a rien choisi (option A). */
function _n2Pastille(id, v, u, src, fn){
  return '<button id="'+id+'" type="button" data-q="'+(+v)+'" onclick="'+fn+'()" style="margin-top:8px;padding:7px 11px;'
    +'border-radius:9px;border:1px dashed var(--sep);background:transparent;color:var(--t3);font-size:12px;font-weight:700;'
    +'font-family:var(--font);cursor:pointer;touch-action:manipulation;">⚖️ '+_nbFR(+v)+' '+u+' ('+src+')</button>';
}
/* La quantité du bloc sous les valeurs est POSÉE : par une frappe, ou par la pastille. */
function _afPropPoser(origine){
  _afPropPose=true; _afPropOrigine=(origine==='proposee')?'proposee':'tapee';
  _afApplyProp();
}
function _afPrendreAncre(){
  const b=document.getElementById('af-prop-pastille'), f=document.getElementById('af-prop');
  const q=b?parseFloat(b.dataset.q):0; if(!(q>0) || !f) return;
  f.value=q; _afPropPoser('proposee');
  b.style.display='none';                 // proposition consommée — elle ne repropose pas
}
function _afQtePosee(u){
  const v=numFR((document.getElementById('af-prop')||{}).value);
  if(!(_afPropPose && v>0)) return null;
  return {val:v, unite:(u==='ml')?'ml':'g', origine:(_afPropOrigine==='proposee')?'proposee':'tapee'};
}

/* Une valeur retouchée À LA MAIN. Sur une fiche (bloc « Quantité ») c'est une CORRECTION du calcul : elle est
   gardée quand la quantité change, montrée, et tracée dans la ligne (CR-2). Ailleurs ce sont les valeurs de la
   personne : elle les DÉCLARE (la fiche qui en sort est « déclarée », jamais « estimée » ni « source »). */
function _afSaisieValeur(el){
  const c=(el && el.id) ? el.id.replace(/^af-/,'') : '';
  /* 🔒 NUT-VERROU-01 : sur une fiche identifiée, une frappe (ou un appel direct) ne corrige rien et ne déclare rien. */
  if(_N2_CHAMPS.indexOf(c)>=0 && _n2VerrouEcran('af')){ _n2VerrouRendre(el); _afCorr={}; _afMontrerCorr(); _afCoherence(); return; }
  if(_N2_CHAMPS.indexOf(c)>=0){
    if(typeof _bcNutr==='object' && _bcNutr && _afCalc){
      const s=String(el.value||'').trim(), v=parseInt(s,10);
      if(s==='' || !isFinite(v) || v<0 || v===_afCalc[c]) delete _afCorr[c];
      else _afCorr[c]={v:v, avant:(c in _afCalc)?_afCalc[c]:null, le:Date.now()};
      _afMontrerCorr();
    }else _afValeursTapees=true;
  }
  _afCoherence();
}
function _afMontrerCorr(){
  const el=document.getElementById('af-corr'); if(!el) return;
  const ks=Object.keys(_afCorr||{});
  if(!ks.length){ el.style.display='none'; el.innerHTML=''; return; }
  const L={kcal:'kcal', prot:'g de protéines', carbs:'g de glucides', fat:'g de lipides'};
  el.innerHTML='✏️ Corrigé à la main : '+ks.map(c=>'<b>'+_afCorr[c].v+' '+L[c]+'</b>'
      +((_afCalc && (c in _afCalc)) ? ' (calcul : '+_afCalc[c]+')' : '')).join(' · ')
    +' <button type="button" onclick="_afRevenirAuCalcul()" style="margin-left:4px;padding:4px 9px;border-radius:8px;'
    +'border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:11.5px;font-weight:700;font-family:var(--font);'
    +'cursor:pointer;touch-action:manipulation;">↺ Revenir au calcul</button>';
  el.style.display='block';
}
function _afRevenirAuCalcul(){ _afCorr={}; if(typeof _bcApplyGrams==='function') _bcApplyGrams(); _afMontrerCorr(); }
function _n2CorrectionsEcran(m){
  const out=[];
  Object.keys(m||{}).forEach(c=>{ const x=m[c];
    if(x && isFinite(x.v)) out.push(Object.assign({c:c, v:x.v, le:x.le||Date.now()}, (x.avant===undefined)?{}:{avant:x.avant})); });
  return out;
}

/* La provenance de CETTE saisie (la porte franchie), exigée par le moteur.
   ⭐ Une saisie sans aucune porte (rien n'a été repris d'une source) est, par construction, tapée à la main ;
   ⛔ une porte qui oublie sa saisie ou son origine n'est PAS complétée ici : le moteur la refuse, et ça se voit. */
function _n2Provenance(){
  if(!_afSrc) return {saisie:'manuel', origine:'utilisateur'};
  return {saisie:_afSrc.saisie, origine:_afSrc.origine};
}
/* La fiche d'une référence SOUS les valeurs (estimation de l'IA, poids indiqué, portion pesée). */
function _n2SourceFicheProp(){
  if(!_afValeursTapees && _afSrc && _afSrc.origine==='ia') return {source:'ia', fiab:'estimee'};
  /* NV2-FIAB (24/10) : une reprise sans quantité garde l'identité de son produit (code-barres, CIQUAL) — la fiche reste « déclarée ». */
  const o={source:'utilisateur', fiab:'declaree'};
  if(_afSrc && _afSrc.origine==='reprise' && typeof _afSrc.sourceId==='string' && _afSrc.sourceId) o.cle=String(_afSrc.sourceId).slice(0,32);
  return o;
}
/* Ce que V1 portait déjà et que la ligne garde : la trace du résolveur d'énergie, les signaux de la saisie. */
function _n2Extras(){
  const o={};
  const z=(typeof _bcNutr==='object' && _bcNutr && _bcNutr.fiab) ? _bcNutr.fiab
        : ((typeof _afFiab==='object' && _afFiab) ? _afFiab : null);
  if(z && z.etat && z.etat!=='COHERENT'){
    o.trace={etat:z.etat, methode:z.methode, raison:z.raison, brut:z.brut, retenu:z.kcal,
             champ:z.champ, champSource:z.champSource, confiance:z.confiance, origine:z.origine};
  }
  const s=_afSrc||{}, sg={};
  if(s.codeDouteux===true) sg.codeDouteux=true;
  if(s.kcalDerivee===true) sg.kcalDerivee=true;
  if(s.doute) sg.doute=String(s.doute);
  if(Object.keys(sg).length) o.signaux=sg;
  return o;
}

/* ⭐ L'ENTRÉE COMPLÈTE DE L'ÉCRAN D'AJOUT, au moment du geste « Ajouter au journal ». C'est la SEULE porte qui lit
   l'écran (D-094) — et elle le lit une fois, pour en faire un objet complet que le moteur valide.
   Rend {ok, entree} ou {ok:false, message} : ⛔ rien n'est deviné, la personne lit ce qui manque. */
function _n2EntreeEcran(nom, vals, bcActif){
  const id=_foodLineId();
  if(!id) return {ok:false, message:'Identifiant indisponible sur cet appareil — rien n\'a été ajouté.'};
  const e=Object.assign({id:id, ts:Date.now(), date:_journalJourActif(), repas:_afMealActif(), nom:nom,
                         origine:_n2Provenance()}, _n2Extras());
  const COMBIEN='Combien en as-tu mangé ? Touche la pastille ou tape la quantité.';
  if(bcActif){   // ① une fiche pour 100 g (ou ml) et une quantité POSÉE par un geste
    const v=numFR((document.getElementById('af-bc-grams')||{}).value);
    /* ⭐ D-103 : la pastille « ↩ 3 portions (450 g) » prise TELLE QUELLE (le champ n'a pas été retouché) reste des
       portions — la forme qu'écrivent « + Ajouter » et « Tes repas habituels » pour la même ligne. Le moteur fait la
       conversion (portion → masse par le poids d'UNE portion) : les valeurs sont celles des 450 g. Tapé ou retouché,
       c'est une quantité en grammes, comme avant. */
    /* 🔒 FINALISATION : le NOM d'un produit identifié ne change pas (même règle que la modification). Le champ du haut sert aussi à chercher :
       un autre texte n'est donc pas écrit en silence sous le nom d'un autre produit — l'écran le dit, et rien n'est construit. */
    if(_n2VerrouEcran('af')){
      const nf=String(_bcNutr.name||'').trim();
      if(nf){
        if(_afNorm(nom).slice(0,60)!==_afNorm(nf).slice(0,60))
          return {ok:false, message:'Le nom d\'un produit identifié ne change pas (« '+nf+' »). Garde ce nom, ou choisis un autre produit dans la recherche — rien n\'a été ajouté.'};
        if(nf.length<60) e.nom=nf;
      }
    }
    const P=_bcPortionPrise, prise=!!(P && _bcQtyOrigine==='proposee' && v===P.masse);
    const quantite=prise
      ? {val:P.q.val, unite:'portion', origine:'proposee', portion:Object.assign({}, P.q.portion)}
      : {val:v, unite:(_bcNutr.base==='ml')?'ml':'g', origine:(_bcQtyOrigine==='proposee')?'proposee':'tapee'};
    /* `pastillePortions` : la quantité vient de la pastille, aucun poids de portion n'a été DONNÉ — l'appelant ne s'en sert pas
       pour redéfinir un favori (relecture adverse du 22/10 : un toucher réécrivait le poids d'un favori sans ses valeurs). */
    return {ok:true, pastillePortions:prise, entree:Object.assign(e, {mode:'pesee', fiche:_n2FicheBc(), quantite:quantite,
      corrections:_n2VerrouEcran('af') ? [] : _n2CorrectionsEcran(_afCorr)})};
  }
  const R=_afRef;
  if(R && R.fige){   // ② une reprise sans fiche de confiance : les valeurs telles quelles, une quantité posée
    const q=_afQtePoseeFige(); if(!q) return {ok:false, message:COMBIEN};
    /* ⛔ Les valeurs reprises valent pour la quantité NOTÉE, et rien ne les recalcule ici (pas de fiche vérifiée) :
       une AUTRE quantité avec ces valeurs enregistrerait des chiffres qui ne lui correspondent pas. La personne
       les corrige, ou retrouve l'aliment par la recherche (ou le scan) pour qu'elles se calculent. */
    if(R.qte && !_afValeursTapees && !(q.unite===R.qte.unite && q.val===R.qte.val))
      return {ok:false, message:'Ces valeurs valent pour '+_n2QteTexte(R.qte, false)+' : corrige-les pour ta quantité, ou retrouve l\'aliment par la recherche (ou scanne-le) pour qu\'elles se calculent — rien n\'a été ajouté.'};
    return {ok:true, entree:Object.assign(e, {mode:'declaree', declare:vals, quantite:q}, R.notes?{notes:R.notes.slice()}:{},
      R.cle?{cle:R.cle, etat:R.etat||''}:{})};   // NV2-FIAB : l'identité du produit suit (jamais une fiche)
  }
  if(R && (R.u==='g' || R.u==='ml') && R.q>0){   // ③ des valeurs qui valent pour un poids (ou un volume) connu
    const q=_afQtePosee(R.u); if(!q) return {ok:false, message:COMBIEN};
    return {ok:true, entree:Object.assign(e, {mode:'pesee', fiche:_n2Fiche(R.base, R.q, R.u, _n2SourceFicheProp()), quantite:q})};
  }
  if(R && _afUnite==='portion'){   // ④ des portions — D-099 : avec leur nom ET leur poids, sinon ce n'est pas une quantité
    if(!_afPortionPose) return {ok:false, message:'Choisis le nombre de portions (×1, ×2…), ou passe en grammes.'};
    if(!(+_afPortionPoids>0)) return {ok:false, message:'Indique le poids d\'une portion — sans lui, ce n\'est pas une quantité. Ou passe en grammes.'};
    if(!String(_afPortionLabel||'').trim()) return {ok:false, message:'Dis ce qu\'est une portion (steak, part, bol…), ou passe en grammes.'};
    return {ok:true, entree:Object.assign(e, {mode:'pesee', fiche:_n2Fiche(R.base, +_afPortionPoids, 'g', _n2SourceFicheProp()),
      quantite:{val:+_afPortions, unite:'portion', origine:'portion',
                portion:{libelle:String(_afPortionLabel).trim(), poids:+_afPortionPoids, unite:'g'}}})};
  }
  if(_afRepriseVide && _afRepriseVide.nom===String(nom||'').trim() && !_N2_CHAMPS.some(c=>(+vals[c])>0))
    return {ok:false, message:_N2_VIDE+' Rien n\'a été ajouté.'};
  return {ok:false, message:'Combien pesait ce que tu as mangé ? Indique le poids en grammes (ou le volume en ml).'};
}

/* 🥛 La fiche d'un produit vendu au VOLUME est pour 100 ml (un liquide s'étiquette pour 100 ml).
   ⭐ On lit l'unité déclarée par la fiche produit ; ⛔ on ne convertit jamais ml ↔ g sans densité (contrat V2). */
function _offBase(p){
  const u=String((p&&p.product_quantity_unit)||'').toLowerCase();
  if(u==='ml' || u==='cl' || u==='l') return 'ml';
  if(u==='g' || u==='kg') return 'g';
  const q=String((p&&p.quantity)||'').toLowerCase().replace(',','.');
  return /^\s*\d+(\.\d+)?\s*(ml|cl|l)\b/.test(q) ? 'ml' : 'g';
}
/* L'unité du bloc « Quantité » : celle de la fiche, dite à côté du champ et sur chaque pastille. */
function _bcUnite(){ return (typeof _bcNutr==='object' && _bcNutr && _bcNutr.base==='ml') ? 'ml' : 'g'; }
function _bcMajUnite(){ const s=document.getElementById('af-bc-unite'); if(s) s.textContent=_bcUnite(); }

/* ═══ 🥗 V2 — REPRENDRE, RE-NOTER, MODIFIER (jalon 4) ═══════════════════════════════════════════════════════
   Une ligne déjà notée n'est que LUE (`NUT2.reprise`) : rien n'y est écrit, ni maintenant ni plus tard — sauf par
   le geste « Enregistrer » d'une modification, qui la REMPLACE par une ligne V2 (même `id`) en gardant sa copie
   d'origine (`n2.av`). Ce qu'une ligne prête dépend de ce qu'elle vaut :
     · une fiche de CONFIANCE (ligne V2 pesée, ou ancienne ligne retrouvée à l'identique dans CIQUAL) → la
       quantité recalcule les valeurs, par le moteur ;
     · sinon → son nom et ses valeurs TELLES QUELLES ; sa quantité notée peut être reprise AVEC elles, mais rien
       n'est recalculé (pas de pour-100 g fabriqué — M1) et la nouvelle ligne le dit (`reprise-non-verifiee`).
   ⛔ Une quantité absente n'est JAMAIS complétée : la reprise ouvre l'écran et la demande. */

/* ⭐ Reprendre un aliment DANS l'écran d'ajout (« Mes aliments », la recherche dans ton journal). */
function _n2Reprendre(src, saisie, choixSid){
  const N=(typeof NUT2==='object'&&NUT2)?NUT2:null; if(!N) return false;
  /* ⭐ NV2-FIAB (24/10) : sans fiche de confiance, celle de son IDENTITÉ (CIQUAL, ou un scan de ce code-barres depuis V2) —
     la quantité se calcule alors comme pour un scan. ⛔ Rien n'est deviné ni emprunté à un aliment du même nom. */
  /* ⭐ NIDT (27/10) : `choixSid` = l'identité que la PERSONNE vient de choisir parmi les candidats de son journal (`_n2ChoisirCandidat`) —
     la fiche se charge alors à la SOURCE (table CIQUAL, ou fiche vérifiée / Open Food Facts du code-barres), jamais depuis les
     anciennes valeurs de la ligne. Sans choix, rien ne change. */
  const R=_n2RepriseIdentite(_n2Reprise(src), choixSid ? {sourceId:choixSid} : src, !!choixSid); if(!R.ok) return false;
  const _sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : '', _ean=/^\d{8,14}$/.test(_sid) ? _sid : '';
  const _eanChoisi=(choixSid && /^\d{8,14}$/.test(choixSid)) ? choixSid : '';   // NIDT : la fiche du code-barres choisi se cherche en ligne
  const _jeton=++_n2RechJeton;
  const set=(id,v)=>{const el=document.getElementById(id); if(el) el.value=v;};
  set('af-desc', R.nom||'');
  /* NUT-REF-HIST-01 : une fiche SUSPECTE, ou OFF `non_verifiee` (la frontière), n'hydrate PAS le bloc « Quantité » : écran de saisie personnelle. */
  const bloquee=!!R.ficheSuspecte || _n2FicheNonVerifiee(R);
  _N2_CHAMPS.forEach(c=>set('af-'+c, (c in R.valeurs && !bloquee)?R.valeurs[c]:''));   // les macros d'une fiche bloquée ne sont pas recopiées
  const row=document.getElementById('af-bc-row');
  const q=R.quantite;
  if(R.fiche && !bloquee){
    const f=R.fiche, p=f.p100;
    /* Le pour-100 g de la fiche passe par le constructeur unique (`_ref100`) : recopié TEL QUEL (`normaliser:false`),
       avec une origine de la personne — le résolveur ne réécrit jamais une reprise, il la classe seulement. */
    /* ⚠️ Deux appels écrits en clair, pas un ternaire sur `origine` : la liste FERMÉE des origines passées à `_ref100` se
       lit dans le code (témoin CCCV ㉒ — une porte débranchée ou une origine inventée doit s'y voir). */
    _bcNutr=(saisie==='historique')
      ? _ref100(R.nom, p.kcal, p.prot, p.carbs, p.fat, {normaliser:false, origine:'historique'})
      : _ref100(R.nom, p.kcal, p.prot, p.carbs, p.fat, {normaliser:false, origine:'reprise'});
    _bcNutr.base=f.base;
    _afSetSrc({saisie:saisie, origine:'reprise', sourceId:f.cle||null, etat:f.etat||null,
               n2f:{source:f.source, fiab:f.fiab, version:f.version||null}});
    const g=document.getElementById('af-bc-grams'); if(g) g.value='';
    _bcQtyPose=false;
    /* Une valeur corrigée à la main reste corrigée à la reprise — la jumelle de « Modifier » (`openEditFood`) et de « + Ajouter »
       (`_n2Reajouter`) : sans elle, l'écran recalculait 360 kcal où les deux autres portes en écrivent 300 (relecture du 22/10). */
    _afCorr={}; (R.corrections||[]).forEach(x=>{ if(R.valeurs[x.c]===x.v) _afCorr[x.c]={v:x.v, avant:x.avant, le:x.le}; });
    if(typeof _afMontrerCorr==='function') _afMontrerCorr();
    /* La quantité de la dernière fois, en PASTILLE (ft-v1051 : proposée, jamais imposée) — dans l'unité de la fiche.
       ⭐ D-103 : des portions FIABLES se proposent « ↩ 3 portions (450 g) » et, prises telles quelles, restent des
       portions (la ligne neuve est celle qu'écrit « + Ajouter » — la même forme par toutes les portes). ⛔ Une portion
       dont le poids n'est pas fiable ne propose aucune masse : la personne tape ses grammes (rien de deviné). */
    const pFiable=_n2PortionFiable(R);
    const qDer=!q ? 0 : ((q.unite===f.base) ? q.val
              : ((q.unite==='portion' && q.portion && q.portion.unite===f.base && pFiable) ? q.val*q.portion.poids : 0));
    _bcProposerDerniere(qDer, (qDer>0 && q.unite==='portion') ? q : null);
    const nm=document.getElementById('af-bc-name');
    /* ⭐ INCIDENT DU 23/10 — une fiche dont les valeurs enregistrées ne se redonnent plus (favori redéfini après coup) le dit
       ici aussi : l'écran recalcule par la fiche, et la personne sait que la liste affichait autre chose. */
    const apR=_n2Apercu(src);
    /* NV2-FIAB : une fiche retrouvée par l'identité se NOMME — et si ta saisie disait autre chose pour la même quantité, l'écran le dit. */
    let _dit=' (ta dernière saisie)';
    if(R.parIdentite){
      _dit=(f.source==='ciqual') ? ' (fiche CIQUAL retrouvée par son identifiant)' : ' (fiche du produit retrouvée par son code-barres)';
      if(R.parChoix) _dit=(f.source==='ciqual') ? ' (fiche CIQUAL choisie par toi)' : ' (fiche du produit choisie par toi)';
      const _c=q ? NUT2.calcule(f, q) : null, _v=R.valeurs;
      if(_c && _c.ok && _N2_CHAMPS.some(k=>(k in _v) && (k in _c.valeurs) && _v[k]!==_c.valeurs[k]))
        _dit+=' — ta saisie disait '+_n2Val(_v.kcal)+' kcal · P '+_n2Val(_v.prot)+' pour '+_n2QteTexte(q, false);
    }
    if(nm) nm.textContent=R.nom+' · '+_nbFR(_bcNutr.kcal100)+' kcal/100'+(f.base==='ml'?'ml':'g')+_dit   // NV2-FIAB (§6) : la référence, à la française, comme partout
      +((apR.ok && apR.raison) ? ' — ⚠️ à vérifier : '+apR.raison.texte : '');
    _bcMajUnite();
    if(row) row.style.display='block';
    _bcQsrc(null);
    _bcMontrerTotal(0);
  }else if(!q || bloquee){
    /* Sans quantité utilisable (aucune, ou une portion sans poids), il n'y a pas de couple « valeurs / quantité » à
       garder : l'écran redevient une saisie à la main PRÉ-REMPLIE. La personne dit pour quel poids valent ces valeurs
       (l'app ne le devine pas), puis ce qu'elle a mangé — et le moteur calcule (ft-v1051 « il faut que je puisse mettre
       les grammes », D-099). ⛔ Accepter une quantité tapée avec ces valeurs telles quelles affirmerait, en silence,
       qu'elles valaient pour elle. */
    _bcNutr=null; if(row) row.style.display='none'; _bcQsrc(null); _bcMontrerTotal(0);
    _afSetSrc({saisie:saisie, origine:'reprise'});
    _afRef=null;
    /* Retour de Claude Principal (25/10) : sans aucune valeur non plus, l'écran le dit et donne les issues (`_afMajVide`). */
    /* NUT-REF-HIST-01 : une fiche SUSPECTE donne le même écran qu'une saisie vide — la phrase de la règle, les trois issues (retrouver, scanner,
       étiquette), des champs libres pour une saisie PERSONNELLE : ni ses macros douteuses ni son identité n'y entrent. */
    _afRepriseVide=bloquee ? {nom:String(R.nom||'').trim(), etat:'', texte:R.ficheSuspecte
        ? _N2_REF_SUSPECTE+' Tape tes propres valeurs, ou retrouve le produit (recherche, scan) quand la connexion revient.'
        : _N2_REF_NON_VERIFIEE, bloquee:true}   // NUT-REF-HIST-02 : `bloquee` — l'ancienne saisie A des valeurs, mais on ne les recopie pas (le message ne dit plus le contraire)
      : (_N2_CHAMPS.some(c=>(+R.valeurs[c])>0) ? null : {nom:String(R.nom||'').trim(), etat:''});
    _afMajAncre(true);
    if(_sid && _afSrc && !bloquee) _afSrc.sourceId=_sid.slice(0,32);   // NV2-FIAB : l'identité du produit suit (jamais une fiche)
    /* l'ancienne quantité est PROPOSÉE (jamais posée) et l'écart avec l'ancienne saisie est dit si la fiche en ligne diffère */
    if(_ean || _eanChoisi) _n2RetrouverEnLigne(_ean || _eanChoisi, _jeton, saisie, (q && (q.unite==='g' || q.unite==='ml')) ? q.val : 0, R.nom||'', q && q.unite, R.valeurs);
  }else{
    _bcNutr=null; if(row) row.style.display='none'; _bcQsrc(null); _bcMontrerTotal(0);
    _afSetSrc({saisie:saisie, origine:'reprise'});
    _afRef={base:R.valeurs, q:q.val, u:q.unite, src:'la dernière fois', fige:true, qte:q, nom:R.nom||'',
            notes:(R.statut==='non-verifiee')?['reprise-non-verifiee']:null,
            raison:_n2Incoherence(src, R, null)};    // ⭐ incident du 23/10 : dit À L'ÉCRAN pourquoi elle est « à vérifier »
    Object.assign(_afRef, {cle:_sid||null, etat:(src && src.etat) ? String(src.etat) : null, ean:_ean});   // NV2-FIAB : l'identité du produit
    _afMajFige();
    /* ⭐ NV2-FIAB (24/10) — LE CAS FIGÉ N'EST PLUS UNE IMPASSE : un produit qui a un code-barres retrouve sa fiche en ligne,
       comme un scan (Open Food Facts) ; hors ligne, l'écran propose de le retrouver, de le scanner ou de saisir l'étiquette. */
    if(_ean || _eanChoisi) _n2RetrouverEnLigne(_ean || _eanChoisi, _jeton, saisie, (q.unite==='g' || q.unite==='ml') ? q.val : 0, R.nom||'', q.unite, R.valeurs);
  }
  /* ⭐ NIDT (27/10) — UNE REPRISE SANS FICHE SOURCE ET SANS IDENTITÉ PROPOSE LES PRODUITS IDENTIFIÉS DE MÊME NOM, JAMAIS UNE ASSOCIATION
     EN SILENCE : le nom exact d'une ligne de ton journal qui porte déjà un code CIQUAL ou un code-barres. La personne confirme (un
     bouton, ou un choix explicite s'il y en a plusieurs) ; la fiche vient alors de la source ; rien ne s'écrit avant « Ajouter ». */
  _n2Cand=null;
  if(!(R.fiche && R.fiche.fiab==='source')){
    const _cs=_n2Candidats(src);
    if(_cs.length) _n2Cand={src:src, saisie:saisie, nom:String(R.nom||'').trim(), liste:_cs};
  }
  _n2CandRendre();
  _afCoherence();          // une ancienne entrée fausse se signale au moment où on la reprend
  _afNoteEtat(R.nom||'');
  return true;
}
/* ⭐ D-103 (Michel, 22/10 — tranche D-101 ⑯) : UNE quantité se dit d'UNE façon, partout où l'app la montre (texte brut,
   à échapper pour l'écran) : « 150 g », « 250 ml » ; une portion dont le poids est connu ET FIABLE, « 3 portions (450 g) »
   — le total entre parenthèses est DÉRIVÉ à l'affichage (nombre × poids d'UNE portion, la conversion du moteur), jamais
   stocké, jamais recalculé dans la ligne. ⛔ Une portion dont le poids n'est pas fiable se dit « 3 portions », SANS
   grammes : on ne présente pas comme un fait un poids qu'on ne peut pas prouver (« jamais de poids inventé »).
   ⚠️ Avant D-103, trois écritures coexistaient (« 3 × part », « 3 × part (150 g) » — le poids d'UNE portion entre
   parenthèses —, « ↩ 450 g »). La parenthèse avait deux sens : elle n'en a plus qu'un, le TOTAL (R2). */
function _n2PortionsMot(n){ return _nbFR(n)+' '+((+n>=2)?'portions':'portion'); }
function _n2QteTexte(q, fiable){
  if(!q) return '';
  if(q.unite!=='portion') return _nbFR(q.val)+' '+q.unite;
  const p=q.portion;
  return (fiable && p && +p.poids>0) ? _n2PortionsMot(q.val)+' ('+_nbFR(q.val*p.poids)+' '+p.unite+')' : _n2PortionsMot(q.val);
}
/* « Connue et fiable » (D-103), vérifiable par le code — sur ce que rend `NUT2.reprise` :
   ① une ligne écrite par V2 en PESÉE (`n2.m==='p'`) : le poids d'UNE portion y a été TAPÉ par la personne dans l'écran
      d'ajout (la seule porte qui crée un poids, D-099), et sa fiche pour 100 g en découle ;
   ② et la fiche redonne, pour cette quantité, EXACTEMENT les valeurs enregistrées (hors valeurs corrigées à la main) —
      ce qui écarte une définition réécrite après coup (un favori dont le poids a changé sans ses valeurs).
   ⛔ Jamais fiable : une ancienne ligne (V1 — le poids peut être hérité de l'écran, M6, BUGS §90 ; aucun critère ne les
   distingue), une ligne « déclarée » (son poids est une copie d'ancienne ligne), une portion sans poids. Rien n'est écrit. */
function _n2PortionFiable(R){
  if(!R || !R.ok || R.statut!=='v2' || R.mode!=='p' || !R.fiche) return false;
  const q=R.quantite; if(!q || q.unite!=='portion') return false;
  const c=NUT2.calcule(R.fiche, q); if(!c.ok) return false;
  const corr=(R.corrections||[]).map(x=>x.c);
  return NUT2.CHAMPS.every(k=>corr.indexOf(k)>=0
    || ((k in c.valeurs)===(k in R.valeurs) && (!(k in c.valeurs) || c.valeurs[k]===R.valeurs[k])));
}
/* Le bloc sous les valeurs d'une reprise SANS fiche de confiance : la quantité se choisit, les valeurs ne suivent pas. */
function _afMajFige(){
  const el=document.getElementById('af-prop-row'); if(!el || !_afRef || !_afRef.fige) return;
  const q=_afRef.qte, u=(q && q.unite!=='portion') ? q.unite : (q ? 'portions' : 'g');
  const style='width:100%;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--sep);color:var(--t1);font-size:15px;font-family:var(--font);';
  /* D-103 : une reprise figée n'a pas de fiche de confiance — sa portion n'est jamais « fiable », elle se dit sans grammes. */
  const qTxt=_escFood(_n2QteTexte(q, false));
  /* ⛔ REDESSINER N'EFFACE PAS CE QUI EST TAPÉ (ft-v1159) : retoucher une valeur rappelle `_afMajAncre(true)`, donc ce
     bloc — mesuré le 22/10, la quantité tapée disparaissait et « Ajouter » ne trouvait plus rien. Elle est gardée,
     et une pastille déjà prise ne revient pas. */
  const avant=document.getElementById('af-prop');
  const garde=(_afPropPose && avant) ? String(avant.value||'') : '';
  const prise=_afPropPose && _afPropOrigine==='proposee';
  const pastille=!q ? '' : '<button id="af-prop-pastille" type="button" data-q="'+(+q.val)+'" onclick="_afPrendreFige()" style="margin-top:8px;padding:7px 11px;'
    +'border-radius:9px;border:1px dashed var(--sep);background:transparent;color:var(--t3);font-size:12px;font-weight:700;'
    +'font-family:var(--font);cursor:pointer;touch-action:manipulation;">↩ '+qTxt+' (la dernière fois)</button>';
  el.innerHTML='<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Combien en as-tu mangé ? ('+u+')</div>'
    +'<input id="af-prop" type="text" inputmode="decimal" step="any" placeholder="quantité en '+u+'" oninput="_afPropPoserFige(\'tapee\')" style="'+style+'">'
    +pastille
    +'<div style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">Valeurs de ta dernière saisie'+(q?' (pour '+qTxt+')':'')
    +'. ⚠️ '+(_n2CiqualAbsente(_afRef.cle)
      ? 'Elles ne se recalculent pas pour l\'instant : sa référence CIQUAL n\'est pas disponible (la table n\'a pas pu être chargée — hors ligne ?).'
        +' Une fois connecté, « 🔎 Retrouver l\'aliment » la chargera, et elles se calculeront pour ta quantité ; d\'ici là, pour une autre quantité, corrige-les.'
      : 'Elles ne se recalculent pas (cet ancien aliment n\'a pas de fiche vérifiée) : pour une autre quantité, corrige-les'
        +' — ou retrouve sa fiche ci-dessous (recherche, scan, étiquette), et elles se calculeront.')+'</div>'
    +(_afRef.raison ? '<div style="font-size:11.5px;color:var(--orange);margin-top:6px;line-height:1.4;">⚠️ À vérifier : '
      +_escFood(_afRef.raison.texte)+'. Vérifie-les avant d\'ajouter — ou retrouve sa fiche ci-dessous.</div>' : '')
    +_n2IssuesHtml(_afRef.etatRecherche);
  const f=document.getElementById('af-prop'); if(f && garde) f.value=garde;
  const p=document.getElementById('af-prop-pastille'); if(p && prise) p.style.display='none';
  el.style.display='block';
}
/* ⭐ NV2-FIAB (24/10, mission de Michel) — LE CAS FIGÉ N'EST PLUS UNE IMPASSE : trois issues, écrites en boutons (avant, une
   phrase sans aucun bouton), et l'état de la recherche de la fiche par son code-barres quand il en a un.
   ⚖️ UN SEUL PROPRIÉTAIRE (R2) : le cas figé (`_afMajFige`) et l'ancienne saisie sans quantité ni valeurs (`_afMajVide`)
   écrivent les MÊMES issues, d'ici. */
function _n2IssuesHtml(etat){
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">'
    +[['🔎 Retrouver l\'aliment','_n2RetrouverRecherche()'],['📷 Scanner le code-barres','scanBarcode()'],['🏷️ Saisir l\'étiquette (pour 100 g)','_n2EtiquetteFige()']]
      .map(b=>'<button type="button" onclick="'+b[1]+'" style="min-height:44px;padding:7px 12px;border-radius:9px;border:1px solid var(--sep);background:var(--bg2);'
        +'color:var(--t1);font-size:12px;font-weight:700;font-family:var(--font);cursor:pointer;touch-action:manipulation;">'+b[0]+'</button>').join('')
    +'</div><div id="af-retrouver-etat" style="display:'+(etat?'block':'none')+';font-size:11px;color:var(--t3);margin-top:6px;line-height:1.4;">'
    +_escFood(etat||'')+'</div>';
}
/* ⭐ RETOUR DE CLAUDE PRINCIPAL (25/10) — UNE ANCIENNE SAISIE SANS QUANTITÉ NI VALEURS (`kcal:0 … q:null, per100:null`) N'EST PLUS
   UNE IMPASSE. Mesuré : reprise (« Mes aliments », « + Ajouter », « Déjà noté par toi »), l'écran montrait 0 · 0 · 0 · 0 sans
   aucun champ ni issue, et « Ajouter » demandait « Combien pesait… » sans endroit où le dire. Rien ne s'écrivait (sûr), mais on
   ne pouvait pas en sortir. Elle a maintenant les issues d'une reprise sans fiche (`_n2IssuesHtml`), et ses valeurs se tapent.
   ⛔ AUCUN CHAMP « QUANTITÉ » ICI, EXPRÈS : il n'y a pas de couple « valeurs / quantité » à garder — accepter une quantité avec
   ces 0 affirmerait, en silence, qu'ils valaient pour elle (la même raison que la reprise sans quantité, `_n2Reprendre`).
   `_afRepriseVide` = {nom, etat} tant que l'écran montre CETTE reprise ; il meurt avec l'aliment (`_afOublierAliment`, R15),
   et un autre nom n'en hérite pas (`_afMajAncre`). En mémoire seulement : rien n'est stocké. */
let _afRepriseVide=null;
const _N2_VIDE='Cette ancienne saisie n\'a ni quantité ni valeurs : rien ne se calcule à partir d\'elle. Retrouve l\'aliment, scanne son code-barres ou saisis son étiquette — ou tape ses valeurs.';
function _afMajVide(){
  const el=document.getElementById('af-prop-row'); if(!el || !_afRepriseVide) return;
  el.innerHTML='<div style="font-size:11.5px;color:var(--t2);line-height:1.45;">'+_escFood(_afRepriseVide.texte||_N2_VIDE)+'</div>'+_n2IssuesHtml(_afRepriseVide.etat);
  el.style.display='block';
}
function _afPropPoserFige(origine){
  _afPropPose=true; _afPropOrigine=(origine==='proposee')?'proposee':'tapee';
  /* ⛔ La quantité vient d'être posée : le contrôle « tient-ce dans la portion ? » (ft-v1103/1104) la lit — sinon une
     valeur fausse reprise de son journal se recopierait EN SILENCE, ce que ft-v1104 avait fermé. */
  _afCoherence();
}
function _afPrendreFige(){
  const b=document.getElementById('af-prop-pastille'), f=document.getElementById('af-prop');
  const q=b?parseFloat(b.dataset.q):0; if(!(q>0) || !f) return;
  f.value=q; _afPropPoserFige('proposee'); b.style.display='none';
}
function _afQtePoseeFige(){
  const R=_afRef, v=numFR((document.getElementById('af-prop')||{}).value);
  if(!R || !(_afPropPose && v>0)) return null;
  const o=(_afPropOrigine==='proposee')?'proposee':'tapee';
  if(R.qte && R.qte.unite==='portion') return {val:v, unite:'portion', origine:o, portion:Object.assign({}, R.qte.portion)};
  return {val:v, unite:(R.u==='ml')?'ml':'g', origine:o};
}
/* ⭐ NUT-QTY-02 — LA QUANTITÉ POSÉE SUR L'ÉCRAN D'UNE REPRISE, QUEL QUE SOIT SON ÉTAT, quand sa fiche arrive en ligne
   (`_n2RetrouverEnLigne`). Les deux reprises sans fiche de confiance ont chacune leur champ : la reprise FIGÉE (`#af-prop`) et
   la reprise SANS quantité (« poids de ce que tu as mangé », `#af-poids` puis `#af-prop`, ou des portions). Mesuré (sonde du
   25/10 soir, la jumelle de la sonde C7a) : dans les deux, la fiche arrivée vidait le champ. Lecture seule ; rien de posé → null.
   ⛔ Elle ne lit que des GESTES (`_afPropPose`, `_afPortionPose`) : un nombre proposé et pas pris n'est rien.
   ⚖️ Les lecteurs de l'écriture (`_n2EntreeEcran` ② ③ ④, R2) ; un seul ajout : le poids tapé AVANT la sortie du champ, que
   `_afDeclarePoids` a déjà posé et que `_afMajAncre` n'a pas encore redessiné. */
function _afQtePoseeReprise(){
  const R=_afRef;
  if(R && R.fige) return _afQtePoseeFige();
  if(_afUnite==='portion'){
    if(!(_afPortionPose && +_afPortions>0)) return null;
    return {val:+_afPortions, unite:'portion', origine:'tapee',
            portion:{libelle:String(_afPortionLabel||'').trim(), poids:(+_afPortionPoids>0)?+_afPortionPoids:0, unite:'g'}};
  }
  if(R && (R.u==='g' || R.u==='ml') && R.q>0) return _afQtePosee(R.u);
  if(_afPropPose && _afPoidsDeclare>0 && (_afUnite==='g' || _afUnite==='ml')) return {val:_afPoidsDeclare, unite:_afUnite, origine:'tapee'};
  return null;
}
/* ═══ NV2-FIAB (24/10/2026, mission de Michel) — RETROUVER LA FICHE D'UN ALIMENT REPRIS ═══════════════════════════════════
   *« Si une ancienne saisie ne possède réellement aucune fiche fiable, ne pas fabriquer de valeurs. Proposer clairement de
   retrouver l'aliment, de rescanner son code-barres ou de saisir son étiquette. Le cas figé ne doit plus constituer une
   impasse. »* Trois issues, et une automatique :
     · la fiche de son code-barres, lue en ligne (Open Food Facts) par le MÊME chemin qu'un scan (`_offAppliquerProduit`) — la
       quantité de la dernière fois revient en pastille (même unité seulement), rien n'est pré-rempli ;
     · « 🔎 Retrouver l'aliment » : la recherche (CIQUAL, produits, ton journal) sur son nom — on choisit une fiche ;
     · « 📷 Scanner » ; « 🏷️ Saisir l'étiquette » : le calibrage pour 100 g, qui garde le code-barres du produit.
   ⛔ Un résultat qui arrive APRÈS que l'écran a changé d'aliment (un autre choisi, le nom changé, l'écran fermé) est ignoré :
   il ne s'applique jamais à autre chose que ce qu'il cherchait (`_n2RechJeton`, rendu par `_afOublierAliment`). */
let _n2RechJeton=0;
function _n2EtatRetrouver(texte){
  if(_afRef && _afRef.fige) _afRef.etatRecherche=texte;
  else if(_afRepriseVide) _afRepriseVide.etat=texte;
  const el=document.getElementById('af-retrouver-etat');
  if(el){ el.textContent=texte; el.style.display=texte?'block':'none'; }
}
/* ⭐ D-101 ⑧/⑨ (Michel, 26/10) — LA QUANTITÉ POSÉE SUR UNE REPRISE SURVIT À LA FICHE, par quelque porte qu'elle arrive : la
   fiche retrouvée en ligne (`_n2RetrouverEnLigne`) ET la fiche CHOISIE dans la recherche (`_afSuggPrendreCiqual`, `_afSuggPrendreOff`).
   Mesuré le 26/10 : 180 tapé sur une ancienne ligne CIQUAL (130 g) hors ligne, puis « Retrouver l'aliment » → la fiche 9811 choisie
   → le champ revenait VIDE et l'écran montrait les valeurs POUR 100 g (167·7·31·1) sans quantité. Un seul propriétaire de « reposer »
   (R2) : la quantité relevée AVANT la sortie de l'aliment d'avant se repose dans le champ de la fiche, par le même calcul que la saisie.
   ⛔ Seulement dans l'unité de la fiche (g ou ml) : rien n'est converti. Rend la phrase à dire (vide si rien n'était posé). */
function _n2QteRepriseAvantFiche(){
  return (_afRef && _afRef.fige) || _afRepriseVide ? _afQtePoseeReprise() : null;
}
function _n2ReposerQte(qPose){
  if(!(qPose && _bcNutr)) return '';
  let dit='';
  const u=(_bcNutr.base==='ml') ? 'ml' : 'g';
  {
    if(qPose.unite===u){
      const g=document.getElementById('af-bc-grams'); if(g) g.value=qPose.val;
      _bcPortionPrise=null;
      _bcQtyPose=true; _bcQtyOrigine=qPose.origine;   // le geste d'avant, tel quel (une frappe, ou une pastille touchée)
      _bcApplyGrams();                                // R2 : le même calcul que la saisie à la main
      const b=document.getElementById('af-bc-last');  // la pastille déjà prise ne se repropose pas
      if(b && qPose.origine==='proposee' && parseFloat(b.dataset.q)===qPose.val) b.style.display='none';
      dit+=' — ta quantité ('+_n2QteTexte(qPose, false)+') est gardée';
    }else dit+=' — tu avais indiqué '+_n2QteTexte(qPose, false)+' : cette fiche compte en '+u+', tape ta quantité en '+u;
  }
  return dit;
}
async function _n2RetrouverEnLigne(ean, jeton, saisie, qDer, nom, uDer, vAnc){
  if(typeof _offFetchProduct!=='function') return false;
  _n2EtatRetrouver('🔎 Recherche de la fiche de ce produit (code-barres '+ean+')…');
  let p=null; try{ p=await _offFetchProduct(ean); }catch(e){ p=null; }
  const ov=document.getElementById('ov-add-food');
  if(jeton!==_n2RechJeton || (ov && !ov.classList.contains('open')) || _afNomCourant()!==String(nom||'').trim()) return false;
  /* NUT-REF-HIST-01 : la réponse doit être celle de CE code-barres — jamais une fiche d'un autre produit appliquée à la reprise. */
  if(p && p.code && String(p.code).replace(/^0+/,'')!==String(ean).replace(/^0+/,'')){
    _n2EtatRetrouver('Le produit trouvé ne correspond pas à ce code-barres : scanne-le, retrouve-le, ou saisis ta propre fiche.');
    return false;
  }
  const n=(p && p.nutriments) || {}, num=x=>typeof x==='number' && isFinite(x);
  if(!p || !['energy-kcal_100g','energy_100g','proteins_100g','carbohydrates_100g','fat_100g'].some(k=>num(n[k]))){
    _n2EtatRetrouver(p ? 'La fiche de ce produit n\'a aucune valeur : saisis son étiquette (pour 100 g).'
                       : 'Fiche introuvable pour l\'instant (hors ligne, ou produit inconnu) : scanne-le, retrouve-le, ou saisis son étiquette.');
    return false;
  }
  /* ⭐ NUT-QTY-02 (Claude Principal, 25/10 soir — sa sonde C7a, Open Food Facts en 1,5 s) — LA QUANTITÉ POSÉE PENDANT LA RECHERCHE
     SURVIT À LA FICHE. Mesuré : 180 tapé dans l'écran figé AVANT la réponse ; la fiche arrivait par le chemin du scan, qui oublie
     l'aliment d'avant (`_afOublierAliment`) et vide le champ (`_afPreparerEcran`) — le bloc « Quantité » s'affichait VIDE et
     « Ajouter » répondait « Combien en as-tu mangé ? » : rien d'écrit, 180 perdu. Elle est relevée ICI (après les contrôles
     ci-dessus : jamais pour un autre aliment) et reposée plus bas, telle quelle — tapée, ou prise sur la pastille.
     ⭐ Et par les DEUX reprises qui arrivent ici (R8, la jumelle mesurée le même soir) : la figée, et celle d'un ancien scan
     SANS quantité, dont le poids tapé dans « poids de ce que tu as mangé » se perdait de la même façon (`_afQtePoseeReprise`). */
  const qPose=_afQtePoseeReprise();
  _offAppliquerProduit(p, ean, saisie, false);
  /* La quantité de la dernière fois, PROPOSÉE (jamais posée) — et seulement dans l'unité de la fiche trouvée (g ou ml). */
  if(qDer>0 && typeof _bcNutr==='object' && _bcNutr && (uDer||'g')===(_bcNutr.base||'g')) _bcProposerDerniere(qDer);
  /* L'écran se NOMME, et si ta saisie disait autre chose pour la même quantité, il le dit (même phrase que la fiche retrouvée en local). */
  let dit=' (fiche retrouvée par son code-barres)';
  if(vAnc && qDer>0 && _bcNutr && (uDer||'g')===(_bcNutr.base||'g')){
    const c=NUT2.calcule(_n2FicheBc(), {val:qDer, unite:_bcNutr.base||'g'});
    if(c.ok && _N2_CHAMPS.some(k=>(k in vAnc) && (k in c.valeurs) && vAnc[k]!==c.valeurs[k]))
      dit+=' — ta saisie disait '+_n2Val(vAnc.kcal)+' kcal · P '+_n2Val(vAnc.prot)+' pour '+_nbFR(qDer)+' '+(_bcNutr.base||'g');
  }
  /* NUT-QTY-02 : la quantité relevée se repose, et l'écran le dit. ⛔ Seulement dans l'unité de la fiche (g ou ml) : des grammes ne
     deviennent jamais des ml, ni des portions des grammes — rien n'est converti ni deviné ; sinon l'écran dit de la retaper. */
  dit+=_n2ReposerQte(qPose);
  const nm=document.getElementById('af-bc-name'); if(nm && _bcNutr) nm.textContent+=dit;
  return true;
}
function _n2RetrouverRecherche(){
  const d=document.getElementById('af-desc'); if(!d) return;
  if(_afRef && _afRef.nom) d.value=_afRef.nom;
  try{ _afSuggInput(); }catch(e){}
  try{ d.focus(); _amenerALaVue(document.getElementById('af-sugg')); }catch(e){}
  toast('Choisis l\'aliment dans la liste (CIQUAL, produits) : ses valeurs se calculeront pour ta quantité.','info');
}
function _n2EtiquetteFige(){
  const row=document.getElementById('af-cal-row');
  if(row && row.style.display==='none' && typeof _calOuvrir==='function') _calOuvrir();
  try{ _amenerALaVue(row); }catch(e){}
}

/* ⭐ RE-NOTER TEL QUEL un aliment déjà noté (ajout rapide, repas habituel) — sans ouvrir ni lire l'écran (D-094).
   RETOURS (un seul sens chacun — les appelants testent `aCompleter` AVANT `incoherente`, ne jamais poser les deux) :
     · {ok:true, ligne}                         écrite (ou, avec `apercu`, {ok:true, ligne, R, raison:null} : ce qui SERAIT écrit) ;
     · {ok:true, ligne:null, R, raison}         APERÇU seulement : ne peut pas être re-notée telle quelle — aucune ligne fabriquée, « à vérifier » ;
     · {ok:false, aCompleter:true}              pas de quantité valide : l'écran s'ouvre et la demande ;
     · {ok:false, incoherente:true, raison}     ne peut pas être re-notée TELLE QU'ELLE S'AFFICHE, rien d'écrit — `raison` = {code, texte},
                                                code ∈ perime · impossible · fiche · differe · contredit · suspecte · source_non_confirmee ;
     · {ok:false, erreur}                       refus du moteur.
   ⭐⭐ INCIDENT DU 23/10 (mission de Michel : *« les valeurs affichées avant l'ajout doivent être exactement celles
   enregistrées »*) — avec `apercu`, la MÊME entrée passe au moteur SANS être enregistrée : c'est ce que « Mes aliments »,
   « Déjà noté par toi » et la carte d'une habitude AFFICHENT (`_n2Apercu`). Une construction, deux usages : l'affichage et
   l'écriture ne peuvent plus diverger (R2 — mesuré le 23/10 : un favori affiché 400 kcal et re-noté 480, deux calculs).
   ⛔ Une référence qui ne peut pas être re-notée TELLE QU'ELLE S'AFFICHE (`_n2Incoherence`) n'est jamais re-notée en
   silence : l'appelant ouvre l'écran (« + Ajouter ») ou la nomme (« Tes repas habituels »). */
function _n2Reajouter(src, repas, date, porte, apercu){
  const N=(typeof NUT2==='object'&&NUT2)?NUT2:null; if(!N) return {ok:false, erreur:'MOTEUR_ABSENT'};
  /* ⛔ NV2-FIAB (24/10) : AUCUNE fiche d'identité ici — la règle A de D-111 (Michel, 24/10 : « conserver la règle A ») : une
     référence qui contredit la fiche vérifiée de son produit se dit « à vérifier », et « + Ajouter » / « Tes repas habituels »
     ne la recalculent pas en silence. La fiche retrouvée par l'identité ne sert QUE dans l'écran (`_n2Reprendre`), où la
     personne voit les valeurs et confirme par « Ajouter ». */
  /* ⭐ NUT-REF-HIST-02 — UN GROUPE (tableau) : « le repas habituel, tout ou rien ». Chaque aliment est PRÉPARÉ par ce même chemin (mode `preparer` : l'entrée complète,
     identité réelle, rien d'écrit), puis l'ensemble n'est remis à l'écrivain unique qu'à une condition : AUCUN aliment bloqué, incomplet ou refusé. Sinon rien n'est
     écrit et le détail est rendu (`refus`). Le contrôle est refait ICI, au moment d'écrire : un état qui a changé depuis l'écran se voit, il n'est pas supposé. */
  if(Array.isArray(src)){
    if(apercu) return {ok:false, erreur:'GROUPE_SANS_APERCU'};
    if(!src.length) return {ok:false, erreur:'GROUPE_VIDE'};
    const vf=_n2FichesVerifiees(), prets=[], refus=[], t0=Date.now();
    src.forEach((s1,k)=>{
      const p=_n2Reajouter(s1, repas, date, porte, {verifiees:vf, preparer:true});
      if(p && p.ok && !p.raison && p.entree){ p.entree.ts=t0+k; prets.push(p.entree); }   // `ts` distincts : deux lignes d'un même geste ne se confondent pas
      else refus.push({k:k, nom:String((s1&&s1.name)||''), res:p});
    });
    if(refus.length) return {ok:false, groupe:true, refus:refus};
    return _n2Enregistrer(prets, porte);
  }
  const R=_n2Reprise(src);
  if(!R || !R.ok) return R || {ok:false, erreur:'REPRISE_INVALIDE'};
  /* ⛔ LA FRONTIÈRE `non_verifiee` : avant tout identifiant, toute ligne, toute écriture. L'aperçu garde sa signalisation « à vérifier »
     (`ligne:null` : aucune ligne fabriquée, aucune calorie comptée dans les totaux d'une carte). */
  if(_n2FicheNonVerifiee(R)){
    const raison={code:'source_non_confirmee', texte:_N2_REF_NON_VERIFIEE};
    return apercu ? {ok:true, ligne:null, R:R, raison:raison} : {ok:false, incoherente:true, raison:raison};
  }
  if(!R.quantite) return {ok:false, aCompleter:true};
  const id=(apercu && !apercu.preparer) ? 'apercu-00000000' : _foodLineId(); if(!id) return {ok:false, erreur:'ID_INVALIDE'};
  const e={id:id, ts:Date.now(), date:date, repas:repas, nom:String(R.nom||'').slice(0,80),
           origine:{saisie:'liste', origine:'reprise'}, quantite:Object.assign({}, R.quantite, {origine:'proposee'})};
  if(R.fiche){
    e.mode='pesee'; e.fiche=R.fiche;
    if(R.corrections.length) e.corrections=R.corrections.map(x=>({c:x.c, v:x.v, le:Date.now(), avant:x.avant}));
  }else{
    e.mode='declaree'; e.declare=R.valeurs;
    /* ⛔ NV2-FIAB (24/10) : la recopie GARDE l'identité du produit — avant, elle écrivait `sourceId:null` et le produit scanné
       redevenait un simple nom, impossible à retrouver ensuite (sonde du 24/10). Ce n'est pas une fiche : rien n'est calculé avec. */
    const _sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : '';
    if(_sid){ e.cle=_sid; if(src.etat) e.etat=String(src.etat); }
    if(R.statut==='non-verifiee') e.notes=['reprise-non-verifiee'];
  }
  const L=N.ligneNouvelle(e); if(!L.ok) return L;
  const raison=_n2Incoherence(src, R, L.ligne, apercu && apercu.verifiees);
  if(apercu) return apercu.preparer ? {ok:true, ligne:L.ligne, R:R, raison:raison, entree:e} : {ok:true, ligne:L.ligne, R:R, raison:raison};
  if(raison) return {ok:false, incoherente:true, raison:raison};
  return _n2Enregistrer(e, porte);
}
/* Ce que « + Ajouter » écrirait pour cette référence, et s'il peut l'écrire — SANS rien écrire. `verifiees` : les fiches
   vérifiées du journal (`_n2FichesVerifiees`), calculées une fois pour toute une liste. */
function _n2Apercu(src, verifiees){ return _n2Reajouter(src, 'apercu', today(), 'apercu', {verifiees:verifiees}); }
/* ⭐ NUT-CA-FAA'C (07/11) — UNE référence peut-elle nourrir une IDÉE (« Ce qu'il te reste, en vrai ») ? Le MÊME verdict que « + Ajouter » (`_n2Apercu`) : une
   fiche que le moteur refuse de re-noter ne sert pas non plus à conseiller. ⚠️ Une quantité inconnue (`aCompleter`, d'anciennes lignes) n'est PAS un refus de
   FICHE — le moteur contrôle la fiche AVANT la quantité — : la ligne reste proposable. Lecture seule : rien n'est écrit, rien n'est recalculé. */
function _n2PeutNourrirIdee(src, verifiees){ try{ const a=_n2Apercu(src, verifiees); return a.ok ? !a.raison : !!a.aCompleter; }catch(e){ return false; } }   // un aperçu qui échoue = refus (le repli sûr) : il ne casse jamais l'écran
/* « Vérifiée » : re-notée par une fiche SOURCE (Open Food Facts, CIQUAL, enseigne), et rien à redire. */
function _n2Verifiee(a){ return !!(a && a.ok && !a.raison && a.R && a.R.fiche && a.R.fiche.fiab==='source' && a.R.controleReference && a.R.controleReference.etat==='admissible'); }   // NUT-REF-HIST-01 : `fiab:'source'` seul n'est pas une preuve
/* Ce que la liste dit d'une référence, à côté de ses valeurs : l'étiquette que porterait la ligne écrite (`_n2Badge`), ou
   « ⚠️ à vérifier » si elle ne peut pas être re-notée telle qu'elle s'affiche. */
function _n2Marque(a){ return (!a || !a.ok) ? '' : (a.raison ? ' · ⚠️ à vérifier' : _n2Badge(a.ligne)); }
/* ⭐⭐ INCIDENT DU 23/10 — L'IDENTITÉ D'UN ALIMENT : son identifiant de produit (code-barres, `ciqual:…`) quand il en a un,
   sinon son nom. ⛔ Mission de Michel : *« ne jamais identifier deux produits uniquement par leur nom lorsqu'ils peuvent être
   différents »* — deux lignes du même nom et de deux codes-barres sont DEUX aliments ; une ligne SANS code-barres et une
   ligne AVEC ne sont jamais déclarées le même (rien ne le prouve). Le nom ne relie que ce qui n'a pas d'identifiant ; `norm`
   garde la normalisation propre à chaque lecteur (la recherche dans le journal ignore les accents, la liste non). */
function _n2Cle(x, norm){
  const s=(x && typeof x.sourceId==='string') ? x.sourceId.trim() : '', n=String((x && x.name)||'');
  return s ? 'id:'+s : 'nom:'+(norm ? norm(n) : n.trim().toLowerCase());
}
/* ⭐ B2 (29/10/2026) — LA CLÉ DE LECTURE : celle qui REGROUPE les propositions. `_n2Cle` (sans `norm`) reste la clé d'ÉCRITURE et de
   masquage — le format enregistré dans `hiddenFoods`, qui ne change pas (même format, plafond de 300 inchangé, aucune migration).
   Les deux listes (« Déjà noté par toi », « Mes aliments ») regroupent désormais avec la même règle : le nom d'un aliment SANS identifiant
   est normalisé par `_afNorm` (accents, apostrophes, ponctuation, espaces) — « Crème fraîche » et « Creme fraiche » ne font qu'une
   proposition. ⛔ L'identifiant (`id:…`, code-barres ou `ciqual:…`) reste comparé à l'identique : deux produits ne se confondent jamais par un
   nom (D-111). `_afNorm` garde les chiffres : 5 % et 15 % restent deux aliments. Sans `_afNorm` (démarrage), on retombe sur `_n2Cle`. */
function _n2CleLue(x){ return _n2Cle(x, (typeof _afNorm==='function') ? _afNorm : undefined); }
/* Les fiches VÉRIFIÉES du journal, une par identifiant de produit — la plus récente : ce à quoi une référence non vérifiée
   du MÊME produit se compare (`_n2Incoherence`, cause « differe »). Lecture seule. */
function _n2FichesVerifiees(){
  const o={}, N=(typeof NUT2==='object'&&NUT2)?NUT2:null;
  /* NV2-FIAB (24/10) : au passage, les références de chaque identité (journal et favoris) — ce à quoi une référence non
     vérifiée se compare (`_n2Contradiction`). Une propriété cachée : les lecteurs existants ne lisent que `o[sid]`.
     ⭐ E2b · NUT-VERIFY-01 (25/10) : seulement celles qui sont encore PROPOSÉES (`_n2Propose`). Une saisie que la remise à zéro
     ou « ✕ » a retirée des propositions ne juge plus une saisie notée ensuite — mesuré : deux anciennes saisies fausses (65 kcal
     pour 100 g) faisaient dire « à vérifier » à une saisie juste (129), et en bloquaient « + Ajouter » et le repas habituel.
     ⛔ Le journal n'est pas touché ; ⛔ les fiches vérifiées par la SOURCE (`o[sid]`) restent toutes : elles décrivent le produit,
     pas une proposition (D-136). */
  const refs={}; Object.defineProperty(o, '_refs', {value:refs, enumerable:false});
  if(!N) return o;
  const ranger=(x, fav)=>{ const sid=(x && typeof x.sourceId==='string') ? x.sourceId.trim() : '';
    if(sid && _n2Propose(x, fav ? x.t : x.ts)) (refs[sid]=refs[sid]||[]).push({x:x, fav:fav}); return sid; };
  (S.foodLog||[]).forEach(l=>{
    const sid=ranger(l, false); if(!sid) return;
    const R=_n2Reprise(l); if(!R.ok || !R.fiche || R.fiche.fiab!=='source') return;   // NUT-REF-HIST-01 : une fiche suspecte n'est jamais « vérifiée »
    const preuve=_n2PreuveSource(R.fiche, sid), ts=+l.ts||0;
    /* NUT-REF-HIST-01 (C) : une fiche AVEC preuve passe toujours avant une fiche sans preuve, même plus récente ; à preuve égale, la plus récente. `preuve:false` = une simple copie du journal. */
    if(!o[sid] || (preuve && !o[sid].preuve) || (preuve===o[sid].preuve && ts>o[sid].ts)) o[sid]={fiche:R.fiche, ts:ts, date:l.date, id:l.id, preuve:preuve};
  });
  (S.savedFoods||[]).forEach(f=>ranger(f, true));
  return o;
}
/* ⭐⭐ NV2-FIAB (24/10, mission de Michel : *« retrouver la fiche d'origine si une identité fiable permet de le faire »*) — LA FICHE
   D'UN ALIMENT RETROUVÉE PAR SON IDENTITÉ, jamais par son nom. Avant, une reprise ne recalculait qu'avec la fiche NOTÉE dans la
   ligne, et seule une ligne CIQUAL pouvait la faire vérifier : tout produit scanné avant V2 restait FIGÉ à vie (mesuré, sonde du
   24/10 : l'isolat à 156 · 35 · 1 · 1 pour 35 g comme pour 50 g, « Ajouter » refusé, aucune issue à l'écran).
     · `ciqual:NNNN` → la fiche CIQUAL embarquée elle-même (la source, pas la copie notée — qui a pu être fabriquée, M1) ;
     · un code-barres → la fiche VÉRIFIÉE la plus récente de ce code-barres dans le journal (un scan fait depuis V2).
   ⛔ Rend null sinon : aucune fiche n'est inventée, déduite des valeurs, ou empruntée à un aliment du même nom. */
function _n2FicheIdentite(src){
  const sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : ''; if(!sid) return null;
  const m=/^ciqual:(\d+)$/.exec(sid);
  if(m){
    const r=_n2Ctx().ciqual(m[1]); if(!r) return null;
    const p100={}; _N2_CHAMPS.forEach(c=>{ const x=r[c]; if(typeof x==='number' && isFinite(x) && x>=0) p100[c]=x; });
    if(!Object.keys(p100).length) return null;
    const F={base:'g', p100:p100, cle:sid, source:'ciqual', fiab:'source', etat:null, libelle:String(r.nom||''),
             version:'CIQUAL-'+((typeof _ciqual==='object'&&_ciqual&&_ciqual.version)||'2025')};
    return _n2ControlerReference(F, true).etat==='suspect' ? null : F;   // la table fait foi (preuve) ; seule une valeur invalide l'écarte
  }
  /* NUT-REF-HIST-01 : un code-barres ne retrouve plus sa fiche dans le JOURNAL — une autre ligne de même `sourceId` n'est pas une preuve
     indépendante (plusieurs copies de la même erreur ne font pas plusieurs preuves). Sa fiche vient d'Open Food Facts, en ligne
     (`_n2RetrouverEnLigne`) ; hors ligne l'ancienne ligne reste telle quelle. */
  if(sid.indexOf('marque:')===0){   // une fiche d'enseigne : la base locale, par identifiant (jamais une autre ligne)
    const ref=_n2RefTable(sid); if(!ref) return null;
    const F={base:'g', p100:ref.p100, cle:sid, source:'marque', fiab:'source', etat:null, libelle:ref.nom};
    return _n2ControlerReference(F, true).etat==='suspect' ? null : F;
  }
  const v=_n2FichesVerifiees()[sid];
  return (v && v.preuve) ? v.fiche : null;
}
/* La reprise d'un aliment DANS L'ÉCRAN, complétée par la fiche de son IDENTITÉ quand il n'en a pas de confiance — la personne
   voit les valeurs recalculées, l'écran dit ce que disait sa saisie, et rien ne s'écrit sans « Ajouter ». ⛔ Jamais hors de
   l'écran : la règle A de D-111 (Michel, 24/10) y tient (`_n2Reajouter`). Sa quantité ne suit que si la fiche sait la calculer
   en GRAMMES ou en ML : le poids d'une portion d'avant V2 n'est jamais fiable (D-103), la quantité se redemande. Lecture seule. */
function _n2RepriseIdentite(R0, src, choix){
  /* NIDT : `choix` = l'identité vient d'un CHOIX de la personne (`_n2ChoisirCandidat`) — elle remplace alors même une fiche seulement
     déclarée / estimée de la ligne (celle-ci n'est pas la source), jamais une fiche de confiance posée par l'écrivain V2 d'un scan. */
  if(!R0 || !R0.ok || (R0.fiche && !choix && !(R0.controleReference && R0.controleReference.contredite))) return R0;   // NUT-REF-HIST-01 : une copie contredite par la table est remplacée par la table
  const F=_n2FicheIdentite(src); if(!F) return R0;
  const q=R0.quantite, qOK=!!q && (q.unite==='g' || q.unite==='ml') && NUT2.calcule(F, q).ok;
  return Object.assign({}, R0, {fiche:F, parIdentite:true, parChoix:!!choix, corrections:[], quantite:qOK ? q : null,
                                controleReference:_n2ControlerReference(F, F.source==='ciqual' || F.source==='marque')});   // la fiche d'identité vient de la table (preuve), jamais d'une copie
}

/* ═══ 🔗 NIDT (27/10/2026, GO de Michel) — RÉUTILISER UN ANCIEN ALIMENT QUI A PERDU SON IDENTITÉ : LE MÊME NOM, DÉJÀ IDENTIFIÉ DANS TON JOURNAL ═══
   Mesuré sur l'export réel du 27/10 (564 lignes) : 270 n'ont aucun `source_id` (47,9 %) — les 210 reprises d'avant la V2 l'ont TOUTES
   perdu — et 240 d'entre elles portent le nom exact d'une ligne identifiée de leur propre journal (CIQUAL ou code-barres), pour UNE
   seule identité. Leur pour-100 g n'est qu'une reformulation de leurs calories (137 sur 142) : on ne s'en sert jamais.
   ⭐ Le NOM sert de SUGGESTION, jamais de preuve : (1) nom EXACT (casse, espaces et apostrophes typographiques mis à part — pas d'accents
   effacés, pas de « ressemble à ») ; (2) parmi les lignes qui portent DÉJÀ une identité (`ciqual:NNN` ou code-barres) et que l'app propose
   encore (ni « ✕ », ni remise à zéro : `_n2Propose`) ; (3) la personne
   CONFIRME — un bouton s'il n'y a qu'un candidat, un choix explicite (aucun pré-sélectionné) s'il y en a plusieurs ; (4) la fiche se charge
   alors à la SOURCE (table CIQUAL ; fiche vérifiée du journal ou Open Food Facts pour un code-barres) et le calcul ne part QUE d'elle ;
   (5) rien ne s'écrit avant « Ajouter », qui écrit une ligne NEUVE avec son identité et son pour-100 g — les anciennes restent intactes ;
   (6) sans fiche retrouvée (hors ligne, produit inconnu), le blocage de recalcul reste (D-101 ⑧).
   ⛔ Aucune table d'associations : la confirmation vit dans la ligne neuve que l'app écrit (elle voyage avec le journal, la synchro,
   la restauration et l'export). ⛔ Pas de masquage des doublons ici (mission séparée). */
let _n2Cand=null;   // {src, saisie, nom, liste:[{sid,n,derniere}]} tant que l'écran montre CETTE reprise ; meurt avec l'aliment (`_afOublierAliment`, R15)
function _n2NomCle(s){
  return String(s||'').normalize('NFC').toLowerCase().replace(/[\u2018\u2019\u02bc`´]/g,"'").replace(/\s+/g,' ').trim();
}
const _N2_ID_CIQUAL=/^ciqual:\d+$/, _N2_ID_EAN=/^\d{8,14}$/;
/* Les identités (CIQUAL ou code-barres) que le journal associe déjà à CE nom exact. Rend [] si la ligne a déjà une identité (c'est elle
   qui parle, `_n2RepriseIdentite`), si le nom est trop court / générique, ou si rien ne correspond. Lecture seule. */
function _n2Candidats(src){
  const sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : ''; if(sid) return [];
  const cle=_n2NomCle(src && src.name); if(cle.length<3 || cle==='produit') return [];
  const par=Object.create(null);
  (S.foodLog||[]).forEach(l=>{
    if(!l || typeof l!=='object' || typeof l.sourceId!=='string') return;
    const s=l.sourceId.trim(); if(!(_N2_ID_CIQUAL.test(s) || _N2_ID_EAN.test(s))) return;
    if(_n2NomCle(l.name)!==cle) return;
    if(!_n2Propose(l, l.ts)) return;   // ce que « ✕ » ou la remise à zéro ont écarté ne revient pas par ce panneau (D-140 ②) ; ce qui est noté APRÈS revient de lui-même
    const c=par[s] || (par[s]={sid:s, n:0, derniere:''});
    c.n++; if(String(l.date||'')>c.derniere) c.derniere=String(l.date||'');
  });
  return Object.keys(par).map(k=>par[k]).sort((a,b)=>(b.n-a.n) || (a.derniere<b.derniere?1:(a.derniere>b.derniere?-1:0)) || (a.sid<b.sid?-1:1));
}
/* L'identité d'une ligne MODIFIÉE (`saveEditFood`, branche sans fiche) : celle qu'elle avait, si le nom n'a pas changé — ou si le nouveau nom
   est celui d'une AUTRE ligne du journal qui porte déjà cette identité (corriger « Riz thaï ou 90basmati » en « Riz thaï ou basmati »). */
function _n2IdentiteQuiSuit(e, nom){
  const sid=(e && typeof e.sourceId==='string') ? e.sourceId.trim() : ''; if(!sid) return '';
  if(_n2NomCle(nom)===_n2NomCle(e.name)) return sid;
  const cle=_n2NomCle(nom);
  return (S.foodLog||[]).some(l=>l && l!==e && typeof l.sourceId==='string' && l.sourceId.trim()===sid && _n2NomCle(l.name)===cle) ? sid : '';
}
/* Ce qu'on peut dire d'un candidat À CET INSTANT (la table CIQUAL peut arriver après) : sa fiche source est-elle là, et combien de kcal/100. */
function _n2CandDecrire(c){
  const m=/^ciqual:(\d+)$/.exec(c.sid);
  if(m){
    const tableOK=!!(typeof _ciqual==='object' && _ciqual && Array.isArray(_ciqual.a)), r=tableOK ? _n2Ctx().ciqual(m[1]) : null;
    return {type:'ciqual', code:m[1], tableOK:tableOK, dispo:!!r, nomFiche:r ? String(r.nom||'') : '', kcal:r ? r.kcal : null};
  }
  const v=_n2FichesVerifiees()[c.sid], ok=!!(v && v.preuve), p=(ok && v.fiche && v.fiche.p100) || null;   // NUT-REF-HIST-01 : la copie d'une ligne n'est pas annoncée comme la fiche du produit
  return {type:'ean', code:c.sid, tableOK:true, dispo:ok, nomFiche:'', kcal:p ? p.kcal : null};
}
function _n2CandRendre(){
  const el=document.getElementById('af-cand-row'); if(!el) return;
  const C=_n2Cand;
  if(!C || !C.liste || !C.liste.length || C.nom!==_afNomCourant()){ el.style.display='none'; el.innerHTML=''; return; }
  const lignes=[];
  C.liste.forEach((c,i)=>{
    const d=_n2CandDecrire(c);
    if(d.type==='ciqual' && d.tableOK && !d.dispo) return;   // un code que la table CIQUAL n'a pas ne donne aucune fiche : il n'est pas proposé
    const lib=d.type==='ciqual'
      ? 'Fiche CIQUAL '+d.code+(d.nomFiche ? ' — '+d.nomFiche : '')+(d.kcal!=null ? ' · '+_nbFR(d.kcal)+' kcal/100 g' : (d.tableOK ? '' : ' · table à charger (connexion)'))
      : 'Produit code-barres '+d.code+(d.kcal!=null ? ' · '+_nbFR(d.kcal)+' kcal/100 g' : ' · fiche à récupérer en ligne');
    const vu='noté '+c.n+' fois'+(c.derniere ? ', dernier le '+c.derniere.split('-').reverse().join('/') : '');
    lignes.push('<button type="button" onclick="_n2ChoisirCandidat('+i+')" style="display:block;width:100%;text-align:left;min-height:44px;padding:8px 11px;margin-top:6px;'
      +'border-radius:9px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:12.5px;font-weight:700;font-family:var(--font);cursor:pointer;touch-action:manipulation;">'
      +'✅ '+_escFood(lib)+'<span style="display:block;font-size:11px;font-weight:600;color:var(--t3);margin-top:2px;">'+_escFood(vu)+'</span></button>');
  });
  if(!lignes.length){ el.style.display='none'; el.innerHTML=''; return; }
  const un=lignes.length===1;
  el.innerHTML='<div style="font-size:12px;font-weight:800;color:var(--t1);margin-bottom:3px;">🔗 '+(un ? 'Même aliment déjà identifié dans ton journal ?' : 'Plusieurs fiches identifiées portent ce nom dans ton journal')+'</div>'
    +'<div style="font-size:11.5px;color:var(--t2);line-height:1.45;">'+(un
      ? '« '+_escFood(C.nom)+' » existe dans ton journal avec cette fiche. Si c\'est le même, prends-la :'
      : 'Choisis la bonne pour « '+_escFood(C.nom)+' » — rien n\'est choisi à ta place :')+'</div>'
    +lignes.join('')
    +'<div style="font-size:11px;color:var(--t3);margin-top:7px;line-height:1.4;">Les valeurs viendront de cette fiche, pas de tes anciennes saisies. Rien n\'est enregistré tant que tu n\'as pas touché « Ajouter ».</div>';
  el.style.display='block';
}
/* La quantité déjà posée quand la personne choisit : dans l'écran figé / sans quantité (`_n2QteRepriseAvantFiche`) ou dans le bloc
   « Quantité » d'une fiche seulement déclarée. Lecture seule ; rien de posé → null. */
function _n2QteAvantChoix(){
  if(_bcNutr){
    if(!_bcQtyPose) return null;
    const v=numFR((document.getElementById('af-bc-grams')||{}).value); if(!(v>0)) return null;
    return {val:v, unite:_bcUnite(), origine:(_bcQtyOrigine==='proposee')?'proposee':'tapee'};
  }
  return _n2QteRepriseAvantFiche();
}
function _n2ChoisirCandidat(i){
  const C=_n2Cand, c=C && C.liste && C.liste[i]; if(!c) return;
  const qPose=_n2QteAvantChoix();   // D-101 ⑧/⑨ : la quantité déjà tapée survit au choix
  const go=()=>{
    if(_n2Cand!==C) return;         // l'écran a changé d'aliment pendant le chargement de la table : ce choix ne vaut plus
    const fav=(_afFavSource===C.src) ? C.src : null;   // un favori repris peut se corriger : choisir sa fiche ne le fait pas oublier
    try{ _afOublierAliment(); }catch(e){}
    if(!_n2Reprendre(C.src, C.saisie, c.sid)) return;
    if(fav){ _afFavSource=fav; try{ _afFavMontrer(); }catch(e){} }
    if(_bcNutr){   // la fiche source est là : la quantité déjà tapée se repose, et l'écran le dit
      const dit=_n2ReposerQte(qPose), nm=document.getElementById('af-bc-name');
      if(dit && nm) nm.textContent+=dit;
      toast(dit ? 'Fiche prise — ta quantité est gardée ✅' : 'Fiche prise — choisis la quantité ✅','success');
    }else{          // code-barres : la fiche se cherche en ligne ; en attendant, la quantité tapée reste dans son champ
      if(qPose && qPose.unite!=='portion'){ const f=document.getElementById('af-prop'); if(f){ f.value=qPose.val; _afPropPoserFige(qPose.origine); } }
      toast('Recherche de la fiche de ce produit…','info');
    }
  };
  if(/^ciqual:/.test(c.sid) && !(typeof _ciqual==='object' && _ciqual && Array.isArray(_ciqual.a))){
    _n2EtatRetrouver('🔎 Chargement de la base CIQUAL…');
    _ciqualCharger().then(tab=>{
      if(_n2Cand!==C) return;
      if(tab) return go();
      _n2EtatRetrouver('La base CIQUAL n\'est pas disponible pour l\'instant (hors ligne ?) : rien n\'a été pris, le recalcul reste bloqué.');
    });
    return;
  }
  go();
}
/* ⭐ NV2-FIAB (24/10) — DEUX SAISIES DU MÊME PRODUIT QUI NE PEUVENT PAS ÊTRE VRAIES ENSEMBLE : même identité (code-barres,
   `ciqual:…` — jamais le seul nom, D-111), et des valeurs qui, ramenées à 100 g (ou 100 ml), s'écartent au-delà de l'arrondi de
   l'app et de 2 %. Mesuré sur le vrai journal (21/10) : le steak haché scanné à 129 kcal pour 100 g le 23/08, puis noté à 65
   pendant sept semaines (un pour-100 g FABRIQUÉ le 01/09, M1) ; l'isolat à 35 g de protéines pour 40 g, à côté d'un favori à 26.
   ⛔ Rien n'est tranché — on ne sait pas laquelle est juste : la référence affichée se dit « à vérifier », et l'écran dit comment
   trancher (retrouver la fiche, scanner, l'étiquette). ⛔ Une valeur corrigée à la main n'entre pas dans la comparaison (CR-2) ;
   une portion n'est une masse que sur une ligne V2 pesée (son poids a été tapé, D-099). Lecture seule. */
function _n2Contradiction(src, v, vf){
  const sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : ''; if(!sid) return null;
  const masse=x=>{ if(!x || !(+x.q>0)) return null;
    if(x.u==='g' || x.u==='ml') return {m:+x.q, u:x.u};
    if(x.u==='portion' && x.n2 && x.n2.s===1 && x.n2.m==='p' && +x.portionWeightG>0) return {m:+x.q*(+x.portionWeightG), u:'g'};
    return null; };
  const corr=x=>(x && x.n2 && Array.isArray(x.n2.corr)) ? x.n2.corr.map(c=>c && c.c) : [];
  const ms=masse(src); if(!ms) return null;
  const refs=((vf || _n2FichesVerifiees())._refs || {})[sid] || [], cs=corr(src);
  const L={kcal:' kcal', prot:' g de protéines', carbs:' g de glucides', fat:' g de lipides'};
  for(const a of refs){
    const o=a.x; if(!o || o===src || (o.id && src.id && o.id===src.id)) continue;
    const mo=masse(o); if(!mo || mo.u!==ms.u) continue;
    const co=corr(o);
    for(const c of _N2_CHAMPS){
      if(cs.indexOf(c)>=0 || co.indexOf(c)>=0) continue;
      const vs=v && v[c], vo=o[c];
      if(typeof vs!=='number' || typeof vo!=='number' || !isFinite(vs) || !isFinite(vo)) continue;
      const rs=vs/ms.m, ro=vo/mo.m;
      if(Math.abs(rs-ro) > 0.5/ms.m+0.5/mo.m+0.02*Math.max(rs,ro)+1e-9){
        const ou=a.fav ? 'dans ton favori' : ('le '+String(o.date||'').split('-').reverse().slice(0,2).join('/'));
        return 'tes saisies de ce produit ne concordent pas : '+_nbFR(rs*100)+L[c]+' pour 100 '+ms.u+' ici, '+_nbFR(ro*100)+' '+ou;
      }
    }
  }
  return null;
}
/* ⭐⭐ INCIDENT DU 23/10 — CE QUI NE PEUT PAS ÊTRE RE-NOTÉ TEL QU'IL S'AFFICHE. Lecture seule (rien n'est écrit, rien n'est
   « réparé ») ; rend `null` — rien à dire — ou {code, texte}. Quatre causes, chacune vue sur le vrai journal (audit du 19/10,
   517 lignes) et chacune DÉMONTRÉE (une fiche ou une loi physique), jamais un seuil deviné :
     perime     — une FICHE qui ne redonne plus les valeurs enregistrées pour sa quantité (un favori dont la définition a été
                  réécrite après coup, ft-v1186 ⑤ : affiché 400 kcal, re-noté 480) ;
     impossible — des valeurs qui ne tiennent pas dans leur quantité (les lois de ft-v1103 et ft-v1162 : 28 g de macros dans 5 g) ;
     fiche      — des valeurs qui ne découlent pas du pour-100 g noté AVEC elles (une correction partielle, M4 : 26 g de
                  protéines pour 40 g d'une fiche à 88 g/100 g) — tolérance = l'arrondi de l'app (entier, et la décimale gardée
                  du pour-100 g), comme la vérification CIQUAL du moteur ;
     differe    — une fiche VÉRIFIÉE du MÊME produit (même code-barres, même identifiant CIQUAL — jamais le seul nom) donne
                  d'autres valeurs pour cette quantité (une copie qui a survécu à un scan juste, M3).
   ⛔ Une valeur corrigée à la main sur une fiche n'est pas une incohérence : elle fait partie de la ligne (CR-2). ⛔ Une ligne
   sans fiche ni code-barres n'est pas « incohérente » faute de preuve : elle est « non vérifiée », et le dit (`_n2Badge`). */
function _n2Incoherence(src, R, L, verifiees){
  const N=NUT2, C=N.CHAMPS, v=R.valeurs, q=R.quantite;
  if(R.ficheSuspecte) return {code:'suspecte', texte:_N2_REF_SUSPECTE};   // NUT-REF-HIST-01 : posé AVANT tout retour anticipé (« une fiche existe »)
  if(!q) return null;
  const qt=_n2QteTexte(q, false);
  if(R.fiche){
    const d=!!L && C.some(c=>(c in L)!==(c in v) || ((c in L) && L[c]!==v[c]));
    return d ? {code:'perime', texte:'ses valeurs enregistrées ne correspondent plus à sa fiche pour '+qt} : null;
  }
  const mG=(q.unite==='g') ? q.val : ((q.unite==='portion' && q.portion.unite==='g') ? q.val*q.portion.poids : 0);
  if(mG>0 && (_masseImpossibleVals(mG, v.prot, v.carbs, v.fat) || _kcalImpossibleVals(mG, v.kcal, v.prot, v.carbs, v.fat)))
    return {code:'impossible', texte:'ses valeurs ne peuvent pas tenir dans '+qt};
  const m=(q.unite==='portion') ? q.val*q.portion.poids : q.val;
  const ecart=p=>C.some(c=>(c in v) && !!p && typeof p[c]==='number' && isFinite(p[c]) && Math.abs(v[c]-m*p[c]/100)>0.5+m*0.05/100+1e-9);
  if(src && src.per100 && typeof src.per100==='object' && ecart(src.per100))
    return {code:'fiche', texte:'ses valeurs ne correspondent pas à la fiche pour 100 g notée avec elles'};
  const sid=(src && typeof src.sourceId==='string') ? src.sourceId.trim() : '';
  const fv=sid ? (verifiees || _n2FichesVerifiees())[sid] : null;
  if(fv && fv.preuve===true && fv.id!==src.id && N.calcule(fv.fiche, q).ok && ecart(fv.fiche.p100))   // NUT-REF-HIST-01 : une simple copie du journal ne juge jamais une autre saisie
    return {code:'differe', texte:'ta fiche vérifiée de ce produit (du '+String(fv.date||'').split('-').reverse().slice(0,2).join('/')+') donne d\'autres valeurs pour '+qt};
  const contr=_n2Contradiction(src, v, verifiees);       // NV2-FIAB (24/10) : deux saisies du même produit qui se contredisent
  if(contr) return {code:'contredit', texte:contr};
  return null;
}

/* ── L'écran « Modifier l'aliment » ── */
let _efR=null, _efUniteDecl='g';
/* La jumelle de `_afValeursTapees` : la personne a retouché les valeurs d'une ligne SANS fiche (elles redeviennent les siennes). */
let _efValeursTapees=false;
/* Une valeur retouchée dans la modification : sur une fiche, une correction gardée et tracée ; sinon, déclarée. */
function _efSaisieValeur(el){
  const c=(el && el.id) ? el.id.replace(/^ef-/,'') : '';
  /* 🔒 NUT-VERROU-01 : idem — rien n'est corrigé ni déclaré sur une fiche identifiée. */
  if(_N2_CHAMPS.indexOf(c)>=0 && _n2VerrouEcran('ef')){ _n2VerrouRendre(el); _efCorr={}; _efCoherence(); return; }
  if(_N2_CHAMPS.indexOf(c)>=0 && _efR && _efR.fiche && _efCalc){
    const s=String(el.value||'').trim(), v=parseInt(s,10);
    if(s==='' || !isFinite(v) || v<0 || v===_efCalc[c]) delete _efCorr[c];
    else _efCorr[c]={v:v, avant:(c in _efCalc)?_efCalc[c]:null, le:Date.now()};
  }else if(_N2_CHAMPS.indexOf(c)>=0) _efValeursTapees=true;
  _efCoherence();
}
/* La quantité de l'écran de modification : par la fiche (g, ml ou portions) ou déclarée (sans recalcul). */
function _efQteFiche(R, e){
  const q=R.quantite, f=R.fiche;
  if(q && q.unite==='portion'){
    const n=numFR((document.getElementById('ef-prop')||{}).value);
    return n>0 ? {val:n, unite:'portion', origine:(q.val===n) ? ((e && e.n2 && e.n2.qo) || 'proposee') : 'tapee',
                  portion:Object.assign({}, q.portion)} : null;
  }
  const v=numFR((document.getElementById('ef-grams')||{}).value);
  if(!(v>0)) return null;
  const meme=!!(q && q.unite===f.base && q.val===v);
  return {val:v, unite:f.base, origine:meme ? ((e && e.n2 && e.n2.qo) || 'proposee') : 'tapee'};
}
function _efQteDeclaree(R, e){
  const v=numFR((document.getElementById('ef-q')||{}).value);
  if(!(v>0)) return null;
  /* Gardée telle quelle, la quantité garde SON origine (la jumelle de `_efQteFiche`) ; changée, elle est tapée. */
  const q0=R.quantite, u=(_efUniteDecl==='portion') ? 'portion' : ((_efUniteDecl==='ml')?'ml':'g');
  const origine=(q0 && q0.unite===u && q0.val===v) ? ((e && e.n2 && e.n2.qo) || 'proposee') : 'tapee';
  if(u==='portion'){
    const p=q0 && q0.portion; if(!p) return null;
    return {val:v, unite:'portion', origine:origine, portion:Object.assign({}, p)};
  }
  return {val:v, unite:u, origine:origine};
}
function _efSetUniteDecl(u){ _efUniteDecl=u; _efQtyRender(); }
/* Les valeurs d'une fiche pour la quantité de l'écran de modification — par le moteur. */
function _efApplyFiche(){
  if(!_efR || !_efR.fiche) return;
  const f=_efR.fiche, q=_efR.quantite;
  if(q && q.unite==='portion'){
    const n=numFR((document.getElementById('ef-prop')||{}).value), nq=(n>0?n:q.val);
    const r=NUT2.calcule(f, {val:nq, unite:'portion', portion:q.portion});
    const pq=document.getElementById('ef-pqte');   // D-103 : la quantité dite suit le CALCUL (le nombre tapé, ou celui d'origine)
    if(pq) pq.innerHTML='<b>'+_escFood(_n2QteTexte({val:nq, unite:'portion', portion:q.portion}, true))+'</b>';
    _n2Afficher('ef', r, _efCorr); _efCalc=r.ok?r.valeurs:null; _efCoherence(); _efLigneTelleQuelle(); return;
  }
  _qtyRescale('ef', f.p100, 100, (document.getElementById('ef-grams')||{}).value, f.base, _N2_CHAMPS.filter(c=>!(c in f.p100)));
  _efLigneTelleQuelle();
}

/* 🔒 FINALISATION (29/10, décision de Michel) — UNE FICHE IDENTIFIÉE : LA LIGNE TELLE QU'ENREGISTRÉE TANT QUE LA QUANTITÉ NE CHANGE PAS.
   · quantité d'origine → l'écran montre les valeurs ENREGISTRÉES (jamais recalculées en silence ; une ancienne correction à la main reste ce
     qu'elle est) ; si la ligne en porte une, une note le dit ;
   · autre quantité → la FICHE × cette quantité (ce que « Enregistrer » écrira) ; si cela change les chiffres enregistrés parce qu'une ancienne
     correction est abandonnée, la note le dit AVANT, avec les chiffres, et « Enregistrer » demande une confirmation (`saveEditFood`).
   Rien d'autre qu'un affichage : aucune écriture ici. */
let _efAbandonVu='';
function _efQteIdentique(R, q){
  const q0=R && R.quantite; if(!q0 || !q) return false;
  if(q.unite!==q0.unite || q.val!==q0.val) return false;
  return q.unite!=='portion' || !!(q.portion && q0.portion && q.portion.poids===q0.portion.poids);
}
function _efLigneTelleQuelle(){
  const nt=document.getElementById('ef-abandon'), bt=document.getElementById('ef-save');
  const dire=h=>{ if(nt){ nt.innerHTML=h; nt.style.display=h?'block':'none'; nt.style.outline=''; } };
  _efAbandonVu=''; if(bt) bt.textContent='✅ Enregistrer';
  const R=_efR, e=(S.foodLog||[]).find(x=>x&&x.id===_editFoodId);
  if(R && R.ficheSuspecte && e){ dire('⚠️ <b>'+_escFood(_N2_REF_SUSPECTE)+'</b> Seul le repas se change ; pour une autre quantité, retrouve le produit (recherche, scan) ou crée ta propre saisie.'); return; }
  if(!R || !R.fiche || !e || !_n2VerrouEcran('ef')){ dire(''); return; }
  const q=_efQteFiche(R, e), corriges=R.correctionsEcartees>0;
  const calc=(q && NUT2.calcule(R.fiche, q)) || {ok:false};
  const f=x=>Number.isFinite(x)?x:'?';
  /* ⚠️ L'EXCEPTION DE LA FRONTIÈRE (Michel, 30/10) : une ancienne fiche OFF `non_verifiee` ne sert qu'à modifier la quantité de SA PROPRE ligne — et le dit,
     en tête de ce qu'on lit, dans l'élément existant (aucune fenêtre). Le texte de la règle est EXACT. */
  const nv=_n2FicheNonVerifiee(R);
  const dit=(h, change)=>dire(nv ? (change ? _N2_NV_QTE : _N2_NV_GARDE)+(h ? ' '+h : '') : h);
  if(q && _efQteIdentique(R, q)){
    _N2_CHAMPS.forEach(c=>{ const el=document.getElementById('ef-'+c); if(el) el.value=Number.isFinite(e[c])?e[c]:''; });
    _n2VerrouChamps('ef'); _efCoherence();
    const ref=(calc.ok && calc.valeurs)?calc.valeurs.kcal:null;
    dit(corriges ? '🔒 Cette ligne avait été <b>corrigée à la main</b> avant le verrouillage : <b>'+f(e.kcal)+' kcal</b> enregistrées'
      +(Number.isFinite(ref)?' au lieu de <b>'+ref+' kcal</b> avec la fiche':'')+'. Rien n\'est recalculé tant que la quantité ne change pas ; si tu la changes, la ligne repart de la fiche '
      +'(l\'ancienne correction reste dans son historique).' : '', false);
    return;
  }
  if(!corriges || !calc.ok){ dit('', true); return; }
  if(!_N2_CHAMPS.some(c=>(Number.isFinite(e[c])?e[c]:null)!==(c in calc.valeurs?calc.valeurs[c]:null))){ dit('', true); return; }
  dit('⚠️ Cette ligne avait été <b>corrigée à la main</b>. Avec cette quantité, elle repart de la fiche : <b>'+f(e.kcal)+' → '+f(calc.valeurs.kcal)+' kcal</b>'
    +' (P '+f(e.prot)+' → '+f(calc.valeurs.prot)+' · G '+f(e.carbs)+' → '+f(calc.valeurs.carbs)+' · L '+f(e.fat)+' → '+f(calc.valeurs.fat)+'). '
    +'L\'ancienne correction est <b>abandonnée</b> — elle reste gardée dans l\'historique de la ligne. Il te sera demandé de confirmer.', true);
}
const _N2_NV_QTE='⚠️ <b>Fiche nutritionnelle non vérifiée.</b> Ce recalcul utilise les anciennes valeurs de cet aliment, qui peuvent être incorrectes. Il modifiera uniquement cette ligne de ton journal. Les valeurs ne seront pas considérées comme vérifiées et ne pourront pas être réutilisées automatiquement ailleurs.';
const _N2_NV_GARDE='⚠️ Ancienne fiche nutritionnelle non vérifiée. Ses valeurs sont conservées.';

/* ── Le journal : une valeur inconnue se dit « ? », et la ligne dit d'où viennent ses chiffres ── */
function _n2Val(x){ return (x===undefined || x===null || x==='') ? '?' : x; }
function _n2TotalPartiel(tot){
  const m=tot && tot.manque; if(!m) return '';
  const L={kcal:'les calories', prot:'les protéines', carbs:'les glucides', fat:'les lipides'};
  const k=Object.keys(L).filter(c=>m[c]>0); if(!k.length) return '';
  const n=Math.max.apply(null, k.map(c=>m[c]));
  return '<div style="font-size:11.5px;color:var(--t3);margin-top:6px;line-height:1.4;">⚠️ Total partiel : '+n+' aliment'+(n>1?'s':'')
    +' sans valeur connue pour '+k.map(c=>L[c]).join(', ')+' — non compté'+(n>1?'s':'')+', jamais remplacé par 0.</div>';
}
/* ⭐ NV2-FIAB (24/10, demande de Michel) — UNE SEULE FAÇON D'ÉCRIRE LES VALEURS D'UNE PROPOSITION : calories → quantité →
   protéines → glucides → lipides, et la quantité DIT à quoi valent les chiffres : « pour 100 g » (une RÉFÉRENCE : CIQUAL, un
   produit, une enseigne) ou « pour 200 g » (ce qui a été NOTÉ — ce que « + Ajouter » écrira). Avant : « 200 g · 130 kcal ·
   P 22 » sous « Déjà noté par toi », « 130 kcal/100 g · P 21.9 » sous CIQUAL — deux ordres, et rien ne disait que l'un était
   mangé et l'autre une référence (le steak du 24/10 : 130 kcal des deux côtés, pour 200 g et pour 100 g).
   ⛔ Purement VISUEL : rien n'est calculé ici, les valeurs sont celles qu'on lui donne. Une valeur inconnue s'écrit « ? ».
   `ref` = une référence (décimales gardées, virgule française) ; sinon des valeurs notées (entières). */
function _n2LigneValeurs(v, pour, ref){
  const f=x=>(x===undefined || x===null || x==='' || !isFinite(+x)) ? '?' : (ref ? _nbFR(+x) : String(x));
  v=v||{};
  return f(v.kcal)+' kcal · '+pour+' · P '+f(v.prot)+' · G '+f(v.carbs)+' · L '+f(v.fat);
}
/* La ligne d'une proposition tirée de ton journal ou de tes favoris : ce que « + Ajouter » ÉCRIRAIT (l'aperçu) quand il le peut,
   sinon ce qui a été noté — avec sa quantité et son état. ⭐ NV2-FIAB : une fiche retrouvée par l'identité du produit le dit.
   La quantité est celle qu'un « + Ajouter » reprendrait, par le formateur unique (D-103 : « 3 portions (450 g) » seulement si le
   poids d'une portion est fiable). Elle remplace `_n2QteListe`, qui disait la même chose pour les deux mêmes listes (R2). */
function _n2TexteProposition(src, a){
  const R=(a && a.R) || _n2Reprise(src);
  const q=R && R.ok && R.quantite;
  const v=(a && a.ok && !a.raison && a.ligne) ? a.ligne : (src||{});
  const pour=q ? 'pour '+_escFood(_n2QteTexte(q, _n2PortionFiable(R))) : 'quantité à préciser';
  /* Une référence d'avant V2 sans quantité n'a pas d'aperçu : elle se dit quand même « non vérifié » (Michel, 24/10 : *« les données
     historiques sans référence fiable doivent être identifiées comme non vérifiées »*). */
  const nv=(!(a && a.ok) && R && R.ok && R.statut==='non-verifiee') ? ' · non vérifié' : '';
  return _n2LigneValeurs(v, pour, false)+_n2Marque(a)+nv;
}
function _n2Badge(e){
  const n2=e && e.n2; if(!n2 || n2.s!==1) return '';
  const m=[];
  /* ⭐ INCIDENT DU 23/10 — une ligne recopiée d'une référence NON VÉRIFIÉE le dit en clair : « déclaré » laissait croire que la
     personne avait tapé ces chiffres, alors qu'ils viennent d'une ancienne ligne qu'aucune fiche ne confirme (D-101 ⑩). */
  if(Array.isArray(n2.no) && n2.no.indexOf('reprise-non-verifiee')>=0) m.push('non vérifié');
  else if(n2.st==='estimee') m.push('≈ estimé');
  else if(n2.st==='declaree') m.push('déclaré');
  if(Array.isArray(n2.corr) && n2.corr.length) m.push('✏️ corrigé');
  if(Array.isArray(n2.no) && n2.no.indexOf('correction-a-revoir')>=0) m.push('à revoir');
  if(Array.isArray(n2.no) && n2.no.indexOf('correction-ecartee')>=0) m.push('ancienne correction écartée');   // 🔒 NUT-VERROU-01 : gardée dans n2.hc
  return m.length ? ' · '+m.join(' · ') : '';
}
/* Ce qu'apporte une quantité d'un aliment de confiance, pour une macro — par le moteur (les idées « pour le reste »). */
function _n2Apport(fiche, g, macro){
  if(!fiche || !(g>0)) return 0;
  const r=NUT2.calcule(fiche, {val:g, unite:'g'});
  return (r.ok && (macro in r.valeurs)) ? r.valeurs[macro] : 0;
}

/* 🗑️ `_provFood` (V1, ft-v1037 → NUT-M6-REJEU-01) EST RETIRÉ AU JALON 4 DE NUTRITION V2 (22/10/2026) — R30 : la raison
   est écrite là où il vivait. Il CONSTRUISAIT la provenance d'une ligne en LISANT l'écran d'ajout au moment de
   l'écriture (quatre lectures : bloc grammes, ancre en grammes, portions, trace de fiabilité) et devinait `q`, `u`,
   `per100` — d'où M6 (une reprise héritait de l'aliment affiché) et M1 (un pour-100 g dérivé des valeurs devenait
   une fiche). ⭐ Il est remplacé par le pont V2 (`_n2EntreeEcran` pour l'écran, `_n2Reajouter` hors écran,
   `saveEditFood`) : l'appelant donne au moteur un objet COMPLET, et seul le moteur construit la ligne.
   ⛔ Ne pas le « réparer » : ce qu'il faisait est fait, autrement, par `NUT2.ligneNouvelle`. */
function _loadZXing(){
  return new Promise((res,rej)=>{
    if(window.ZXing&&window.ZXing.BrowserMultiFormatReader){res();return;}
    const s=document.createElement('script');
    s.src='./lib/zxing.min.js';
    s.onload=()=>{(window.ZXing&&window.ZXing.BrowserMultiFormatReader)?res():rej(new Error('ZXing indisponible'));};
    s.onerror=()=>rej(new Error('Lecteur code-barres non chargé'));
    document.head.appendChild(s);
  });
}

/* ═══════════ LE BANC IPHONE — LE MOTEUR DEVIENT INTERCHANGEABLE, RIEN D'AUTRE ═══════════
 * Michel, 14/09/2026 : le banc synthétique a tranché (zxing-wasm 86,2 % contre 77,5 % au
 * ZXing servi ; + Quagga2 cadré sur capture fixe = 91,3 %), mais ⛔ **Safari/iOS, l'autofocus
 * réel et le comportement WebAssembly n'ont PAS pu être éprouvés depuis un conteneur**.
 *
 * ⭐⭐ LE CHOIX QUI DÉCIDE DE TOUT : CE N'EST PAS UN SECOND CHEMIN.
 * Seul le DÉCODEUR devient un paramètre. La machine à états, `_bcPrendreLaMain`,
 * `_bcTraiterCode`, `_bcFusionnerCandidats`, `_eanValide` et le lookup produit restent
 * EXACTEMENT ceux de la production. *Un mode test qui n'emprunte pas le chemin de production
 * valide le mode test, pas la production.*
 *
 * ⛔⛔ AUCUN REPLI MOTEUR SILENCIEUX. `_bcChargerMoteur` RAPPORTE ce qui tourne vraiment :
 * si zxing-wasm ne charge pas sur Safari, l'écran écrit « demandé : zxing-wasm / actif :
 * ZXing-js » + la cause. *Croire qu'on teste WASM alors que c'est ZXing-js qui tourne est
 * pire que ne pas tester du tout.* */
const _BC_MOTEURS = ['zxing-js','zxing-wasm','quagga-cadre'];
let _bcMoteurDemande='zxing-js', _bcMoteurActif='zxing-js', _bcMoteurCause='';
let _bcBanc=false;                      // true = ouvert depuis Profil → Admin
let _bcDiag=null;                       // le journal du banc (jamais persisté)

function _bcDiagNeuf(){
  return {ouvert:Date.now(), demande:'', actif:'', cause:'', msCharge:0, msPret:0,
          lectures:[], camera:null, wasmCharge:false, quaggaCharge:false,
          appelsIA:0, lookups:0};
}
function _bcDiagNote(o){ if(_bcDiag) _bcDiag.lectures.push(Object.assign({t:Date.now()},o||{})); _bcRenduDiag(); }

/* Charge le décodeur demandé. ⛔ Ne ment JAMAIS : rend {actif, cause}. */
function _bcChargerMoteur(nom){
  const t0=Date.now();
  const script=(src,pret)=>new Promise((res,rej)=>{
    if(pret()){res();return;}
    const s=document.createElement('script'); s.src=src;
    s.onload=()=>pret()?res():rej(new Error('chargé mais absent de window'));
    s.onerror=()=>rej(new Error('fichier non chargé'));
    document.head.appendChild(s);
  });
  const fini=(actif,cause)=>{ _bcMoteurActif=actif; _bcMoteurCause=cause||'';
    if(_bcDiag){ _bcDiag.demande=nom; _bcDiag.actif=actif; _bcDiag.cause=cause||'';
      _bcDiag.msCharge=Date.now()-t0;
      _bcDiag.wasmCharge=!!(window.ZXingWASM&&window.ZXingWASM.readBarcodesFromImageData);
      _bcDiag.quaggaCharge=!!window.Quagga; }
    return {actif, cause:cause||''}; };
  _bcMoteurDemande=nom;
  if(nom==='zxing-wasm'){
    return script('./lib/zxing-wasm.js', ()=>window.ZXingWASM&&window.ZXingWASM.readBarcodesFromImageData)
      .then(()=>{
        ZXingWASM.prepareZXingModule({
          overrides:{ locateFile:(p,pre)=> String(p).endsWith('.wasm') ? './lib/zxing_reader.wasm' : pre+p },
          fireImmediately:true });
        return ZXingWASM.getZXingModule();
      })
      .then(()=>fini('zxing-wasm',''))
      /* ⛔ Le repli existe (sans lui le banc ne pourrait rien lire du tout sur un Safari
         récalcitrant) — mais il est ANNONCÉ, jamais silencieux. C'est la consigne §21. */
      .catch(e=>_loadZXing().then(()=>fini('zxing-js','zxing-wasm indisponible : '+(e&&e.message||e)))
                            .catch(e2=>fini('aucun','zxing-wasm ET zxing-js indisponibles : '+(e2&&e2.message||e2))));
  }
  if(nom==='quagga-cadre'){
    return script('./lib/quagga.min.js', ()=>!!window.Quagga)
      .then(()=>fini('quagga-cadre',''))
      .catch(e=>_loadZXing().then(()=>fini('zxing-js','Quagga2 indisponible : '+(e&&e.message||e)))
                            .catch(e2=>fini('aucun',String(e2&&e2.message||e2))));
  }
  return _loadZXing().then(()=>fini('zxing-js','')).catch(e=>fini('aucun',String(e&&e.message||e)));
}

/* Décode UNE image (canvas) avec le moteur ACTIF. Rend {code, moteur, ms}.
 * ⛔ Aucun prétraitement : le banc a mesuré que le recadrage central détruit tout (il mange la
 * zone de silence), que la netteté artificielle fait PERDRE 12 et 26 cas aux deux meilleurs
 * moteurs, et que gris/binarisation/redressement n'apportent rien. *Bonne image + bonne mise
 * au point + bon moteur* — le reste est une usine à gaz mesurée comme nuisible. */
async function _bcDecoderImage(canvas){
  const t0=Date.now();
  const rendu=(code)=>({code:code||'', moteur:_bcMoteurActif, ms:Date.now()-t0});
  try{
    if(_bcMoteurActif==='zxing-wasm'){
      const x=canvas.getContext('2d',{willReadFrequently:true});
      const d=x.getImageData(0,0,canvas.width,canvas.height);
      const r=await ZXingWASM.readBarcodesFromImageData(d,{
        tryHarder:true, tryRotate:true, tryInvert:true,
        formats:['EAN-13','EAN-8','UPC-A','UPC-E'], maxNumberOfSymbols:1});
      return rendu(r&&r[0]&&r[0].text);
    }
    if(_bcMoteurActif==='quagga-cadre'){
      /* ⛔⛔ MODE CADRE (`locate:false`) ET JAMAIS MODE SCÈNE. Mesuré au banc : en mode scène,
         Quagga2 lit un EAN-8 de clé de contrôle PARFAITEMENT VALIDE à l'INTÉRIEUR d'un EAN-13
         (3083681011791 → 11151791, 12 occurrences). *Un code faux dont la clé est juste ne peut
         être attrapé par RIEN en aval.* Michel : « interdiction de mettre Quagga2 mode scène
         dans le chemin candidat ». Un témoin permanent le fige. */
      const url=canvas.toDataURL('image/png');
      const r=await new Promise(res=>{
        Quagga.decodeSingle({src:url, numOfWorkers:0, locate:false,
          inputStream:{size:Math.max(canvas.width,800)},
          decoder:{readers:['ean_reader','ean_8_reader','upc_reader','upc_e_reader']}}, d=>res(d));
      });
      return rendu(r&&r.codeResult&&r.codeResult.code);
    }
    const rd=new ZXing.BrowserMultiFormatReader(_bcHints());
    const res=await rd.decodeFromImageUrl(canvas.toDataURL('image/jpeg',0.95));
    try{ rd.reset(); }catch(e){}
    return rendu(res&&res.getText&&res.getText());
  }catch(e){ return rendu(''); }
}
// Le bouton « Scanner un code-barres » ouvre le scanner EN DIRECT (façon Yuka).
// ⛔ AUCUN BOUTON UTILISATEUR NE L'APPELLE — voir le commentaire d'index.html (R30).
/* ⭐⭐ LA PORTE UTILISATEUR DEMANDE `zxing-wasm`, ET C'EST LE POINT QUI DECIDE DU CHANTIER.
   Le banc de ft-v1212 a mesure, meme image pour tous, 414 lectures par moteur :
   ZXing-js **77,5 %** · zxing-wasm **86,2 %** et **25x plus rapide** · et zxing-wasm lit le
   **portrait a 90°** que l'ancien ne lit pas du tout. Le verdict ecrit disait deja
   *« le ZXing a garder n'est pas celui d'aujourd'hui »* — or cette ligne demandait encore
   l'ancien. ⚠️ *Rouvrir la porte sans changer ce mot aurait servi le moins bon des quatre, et
   personne ne l'aurait vu : ca marche, juste moins bien.*
   ⛔ `_bcLiveActif=false` : voir le bloc du live dans `openBarcodeScanner`. */
function scanBarcode(){ _bcBanc=false; _bcLiveActif=false; _bcMoteurDemande='zxing-wasm'; _bcDiag=null; openBarcodeScanner(); }

/* ═══ L'UNIQUE PORTE DU BANC IPHONE — Profil → Admin, rien d'autre ═══
 * ⛔⛔ R13 : aucun mécanisme nouveau. `_isAdminUnlocked()` garde déjà 16 outils de
 * diagnostic, et l'onglet Admin s'ouvre par 5 taps sur le logo. *Construire un système de
 * drapeaux pour un test de deux semaines coûterait plus cher que le test.* */
let _bcReplinCadre=true;
/* ⛔ LA VOIE LIVE : eteinte par defaut, rallumee UNIQUEMENT par le banc Admin. Le banc est un
   outil de MESURE — lui retirer le live l'empecherait de mesurer precisement ce qui a produit
   le faux EAN. *On ne desarme pas l'instrument qui a trouve le defaut.* */
let _bcLiveActif=false;
function ouvrirBancScanner(moteur, avecQuagga){
  if(typeof _isAdminUnlocked==='function' && !_isAdminUnlocked()){
    toast('Réservé à l\'admin','error'); return;
  }
  _bcBanc=true;
  _bcLiveActif=true;          /* ⭐ le banc mesure AUSSI le live : c'est son metier */
  _bcMoteurDemande=(_BC_MOTEURS.indexOf(moteur)>=0?moteur:'zxing-wasm');
  _bcReplinCadre=(avecQuagga!==false);
  _bcDiag=_bcDiagNeuf();
  openBarcodeScanner();
}
/* ⛔ RETIRÉS EN ft-v1210 — `scanBarcodePhoto` et `_bcPhotoFallback` (R30, écrit plutôt que
   silencieux). Ils ouvraient l'élément `af-bc-input`, **supprimé avec ft-v388** : le bouton
   « 🖼️ Prendre une photo à la place » fermait l'écran et ne faisait RIEN — 0 appel mesuré.
   Michel : *« je ne veux aucun bouton mort »*. Et il n'y avait rien à réparer : le bouton
   « 📸 Capturer » du scanner fait déjà mieux — il décode **la frame que la personne est en train
   de viser**, sans lui demander de reprendre une photo.
   ⛔ `onBarcodeFile` (décodage LOCAL d'une photo, provenance `photo-code`) part avec eux, pour
   la même raison : orpheline depuis ft-v388, et « Capturer » couvre son métier.
   ⚠️ La provenance `photo-code` reste NOMMÉE dans la table ci-dessous : des lignes déjà
   enregistrées peuvent la porter, et une provenance qu'on ne sait plus lire est pire qu'une
   provenance qu'on ne produit plus. */

// ─── SCANNER CODE-BARRES EN DIRECT (caméra live + ZXing continu) ─────────────
/* ⛔⛔ UN SEUL PROPRIÉTAIRE DE L'ÉTAT (ft-v1210, demande de Michel : *« pas plusieurs booléens
   indépendants impossibles à raisonner »*).
   AVANT : un booléen `_bcScanning`, posé par DEUX lecteurs — le décodage continu et le bouton
   « Capturer ». Mesuré le 14/09 devant une caméra factice : les deux lisaient le même code à
   **28 ms d'intervalle** et tiraient CHACUN son `_lookupBarcode` → **deux requêtes produit pour
   un seul scan**. La cause : `_bcCaptureFrame` ne désarmait qu'APRÈS son `await` de décodage
   (~500 ms), pendant lesquelles le continu restait armé.
   ⭐⭐ ET CETTE COURSE EST NÉE AVEC LE CORRECTIF CENSÉ SAUVER LE SCANNER : le bouton
   « Capturer » est arrivé en **ft-v378, le 11/07/2026 à 15:40**, et le scanner a été retiré
   **1 h 30 plus tard** pour « trop capricieux iPhone ». *Deux « Recherche du produit… » et un
   formulaire rempli deux fois ressemblent beaucoup à « capricieux ».* Mécanisme mesuré, cause
   non prouvée — mais il n'existe plus.
   👉 LA PROPRIÉTÉ GARANTIE : **un code accepté = AU PLUS un traitement produit.** Le premier
   lecteur qui arrive prend la main ; le second trouve la porte fermée et ne fait rien. */
const _BC_ETATS=['IDLE','SCANNING','CODE_TROUVE','LOOKUP','TERMINE'];
let _bcReader=null, _bcEtat='IDLE', _bcDernierCode='', _bcT0=0;
function _bcSetEtat(e){ if(_BC_ETATS.indexOf(e)<0) return; _bcEtat=e; }
/* ⭐ LE VERROU, ET IL EST LE SEUL : tout code décodé passe par ici, d'où qu'il vienne.
   Il rend `true` si ce lecteur a pris la main, `false` s'il arrive trop tard — et un `false`
   n'est pas une erreur, c'est le fonctionnement normal de la course. */
function _bcPrendreLaMain(code){
  if(_bcEtat!=='SCANNING') return false;          // quelqu'un est déjà passé
  if(!code) return false;
  _bcSetEtat('CODE_TROUVE');
  _bcDernierCode=String(code);
  return true;
}
/* ⭐⭐ §16 DE MICHEL : *« si le produit n'est pas trouvé, cela ne signifie PAS que le scanner n'a
   pas lu le code »*. On SÉPARE donc les deux étapes, et le numéro lu est écrit dans le champ de
   saisie AVANT la recherche : même si la base ne connaît pas le produit, la personne VOIT que son
   code a été lu, et elle peut le relancer ou le corriger.
   *C'est l'erreur de juillet rendue impossible à refaire : « je n'ai pas lu le code » et « j'ai lu
   le code mais la base ne le connaît pas » ne se ressemblent plus.* */
/* ═══ LE PROPRIÉTAIRE DU « QUEL CODE PART À LA RECHERCHE ? » (§7 de Michel) ═══
 * Cible posée par Michel : MOTEUR(S) → candidat EAN → validation → déduplication
 * → UN SEUL `_lookupBarcode`. ⛔ Aucun moteur ne décide, aucun n'appelle la
 * recherche produit lui-même, aucun ne possède la moindre logique nutrition :
 * chacun PROPOSE, celui-ci tranche.
 *
 * ⭐ Il ne réécrit pas la clé de contrôle : `_eanValide` existait déjà et reste
 * le seul endroit qui la connaît (R2 — une règle, un propriétaire).
 *
 * ⛔⛔ LES TROIS ÉTATS, ET LE TROISIÈME EST CELUI QUI COMPTE :
 *   'aucun'   — personne n'a lu           → 0 recherche
 *   'valide'  — un seul code, validé      → 1 recherche
 *   'conflit' — deux codes VALIDES et DIFFÉRENTS → ⛔ 0 recherche
 * Michel, 14/09 : « jamais prendre le premier et continuer. Aucune invention. »
 * La déduplication passe AVANT le conflit : deux moteurs qui lisent le MÊME
 * code ne se contredisent pas, ils se confirment.
 *
 * ⚠️ Aujourd'hui un seul moteur alimente cette fonction (ZXing), donc elle rend
 * toujours 'aucun' ou 'valide' — le 'conflit' est inatteignable en production.
 * Il est écrit et éprouvé MAINTENANT, pas plus tard : c'est le garde-fou qui
 * doit exister AVANT qu'un second moteur arrive, jamais après. Mesuré au banc
 * d'essai du 14/09 : les seuls désaccords observés produisaient un EAN-8 de
 * clé PARFAITEMENT VALIDE lu à l'intérieur d'un EAN-13 — c'est-à-dire un code
 * que rien, en aval, n'aurait pu reconnaître comme faux. */
function _bcFusionnerCandidats(props){
  const valides=[];
  (props||[]).forEach(p=>{
    const brut=String((p&&p.code!=null?p.code:p)||'').replace(/\D/g,'');
    if(_eanValide(brut)===true) valides.push({code:brut, moteur:(p&&p.moteur)||'?'});
  });
  if(!valides.length) return {etat:'aucun', code:null, recherches:0};
  const distincts=valides.map(v=>v.code).filter((c,i,a)=>a.indexOf(c)===i);
  if(distincts.length>1)
    return {etat:'conflit', code:null, recherches:0, candidats:distincts,
            moteurs:valides.map(v=>v.moteur+':'+v.code)};
  return {etat:'valide', code:distincts[0], recherches:1,
          confirme:valides.length, moteurs:valides.map(v=>v.moteur)};
}

async function _bcTraiterCode(code){
  if(!_bcPrendreLaMain(code)) return false;
  const st=document.getElementById('bc-scan-status');
  /* Le candidat passe par le propriétaire même quand il est SEUL : un chemin qui
     ne serait juste que parce qu'il n'y a qu'un moteur serait juste par accident
     (`BUGS.md` §62), et il faudrait s'en souvenir le jour où on en ajoute un. */
  const f=_bcFusionnerCandidats([{code:code, moteur:_bcMoteurActif}]);
  if(_bcDiag && _bcDiag.lectures.length){
    const der=_bcDiag.lectures[_bcDiag.lectures.length-1];
    der.fusion=f.etat+(f.etat==='conflit'?' ('+(f.candidats||[]).join(' vs ')+')':'')
              +' · recherches='+f.recherches;
  }
  if(f.etat==='conflit'){
    if(st) st.textContent='⚠️ Deux lectures différentes — vise à nouveau le code.';
    _bcSetEtat('SCANNING'); _bcRenduDiag();
    return false;
  }
  if(f.etat!=='valide'){
    if(st) st.textContent='⚠️ Code illisible — rapproche-toi un peu et réessaie.';
    _bcSetEtat('SCANNING'); _bcRenduDiag();
    return false;
  }
  if(_bcDiag) _bcDiag.lookups++;
  /* ⭐⭐ LE BANC S'ARRÊTE AVANT LA NUTRITION. Michel : « scanner = code, Nutrition = produit ».
     Dans le banc, le chemin s'arrête sur l'EAN validé — le but du test est de comparer le
     NUMÉRO LU au numéro imprimé, pas d'enregistrer des repas pendant un essai. En production
     (banc fermé), la ligne d'après part vers le chemin produit existant, inchangé. */
  if(_bcBanc){
    if(st) st.textContent='✅ Code lu : '+f.code;
    _bcSetEtat('SCANNING');                 // on reste ouvert pour enchaîner les essais
    _bcDernierCode=''; _bcRenduDiag();
    return true;
  }
  if(st) st.textContent='✅ Code lu : '+f.code+' — recherche du produit…';
  const inp=document.getElementById('af-bc-manual'); if(inp) inp.value=f.code;
  closeBarcodeScanner();
  _bcSetEtat('LOOKUP');
  try{ await _lookupBarcode(f.code, 'camera-code-local'); }
  finally{ _bcSetEtat('TERMINE'); }
  return true;
}
function _bcHints(){
  /* ⭐ LES DEUX RÉGLAGES SE COMPLÈTENT, ET C'EST MESURÉ (14/09/2026, sur de vrais EAN-13) :
       · TRY_HARDER seul ......... lit le paysage, mais 436 ms par frame ratée
       · les 4 formats seuls ..... 8 ms par frame ratée, mais NE LIT PAS le paysage
       · les deux ensemble ....... lit le paysage pour 140 ms par frame ratée
     👉 *La liste de formats n'est pas un caprice : c'est elle qui rend TRY_HARDER abordable*
     — elle divise par 3 le coût d'un échec, soit ~7 tentatives par seconde en lecture continue.
     ⛔ Et on n'en ajoute pas d'autres : les codes alimentaires sont EAN-13 (Europe), EAN-8
     (petits emballages), UPC-A/E (produits américains). Tout format en plus rallonge chaque
     frame ratée sans rien lire de nouveau. */
  try{
    const h=new Map();
    h.set(ZXing.DecodeHintType.TRY_HARDER,true);
    h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.EAN_8,ZXing.BarcodeFormat.UPC_A,ZXing.BarcodeFormat.UPC_E]);
    return h;
  }catch(e){ return undefined; }
}
async function openBarcodeScanner(){
  let ov=document.getElementById('ov-bc-scan');
  if(!ov){ov=document.createElement('div');ov.id='ov-bc-scan';ov.className='overlay';ov.style.zIndex='600';document.body.appendChild(ov);}
  ov.innerHTML='<div class="modal" style="max-width:94vw;padding:14px;text-align:center;">'
    +'<div style="font-weight:800;font-size:15px;color:var(--t1);margin-bottom:4px;">📷 Scanne le code-barres</div>'
    +'<div style="font-size:12px;color:var(--t3);margin-bottom:10px;">Cadre le code-barres dans le rectangle rouge, bien net, puis appuie sur « Capturer » (ou attends, ça se lit tout seul).</div>'
    +'<div style="position:relative;width:100%;aspect-ratio:3/4;max-height:56vh;background:#000;border-radius:12px;overflow:hidden;">'
      +'<video id="bc-video" autoplay muted playsinline webkit-playsinline style="width:100%;height:100%;object-fit:cover;"></video>'
      +'<div style="position:absolute;left:6%;right:6%;top:40%;height:20%;border:3px solid rgba(255,45,85,.95);border-radius:8px;pointer-events:none;"></div>'
    +'</div>'
    +'<div id="bc-scan-status" style="font-size:12px;color:var(--t3);margin-top:8px;min-height:16px;">Démarrage de la caméra…</div>'
    /* ⛔ LE PANNEAU DE DIAGNOSTIC N'EXISTE QUE DANS LE BANC : en usage normal il n'est même
       pas dans le HTML, donc rien à cacher par CSS et rien qui puisse fuiter. */
    +(_bcBanc?'<div id="bc-diag" style="margin-top:10px;padding:8px;border-radius:10px;'
      +'background:var(--bg2);border:1px solid var(--sep);text-align:left;max-height:34vh;overflow:auto;">'
      +'<div style="color:var(--t3);font-size:12px;">Initialisation…</div></div>':'')
    +'<button id="bc-capture-btn" class="btn" style="width:100%;margin-top:10px;background:var(--red);color:#fff;font-weight:700;" onclick="_bcCaptureFrame()">📸 Capturer le code</button>'
    /* ⛔⛔ LE REPLI IA EST UN BOUTON, JAMAIS UN BASCULEMENT (consigne de Michel, §6) :
       *« un appel payant doit nécessiter un geste utilisateur »*. Aucun minuteur, aucun compteur
       d'échecs, aucun déclenchement « parce que le code est flou » ne l'appelle — et un témoin
       permanent le vérifie. *Le local d'abord, l'IA en secours.* */
    +'<button class="btn btn-bg2" style="width:100%;margin-top:8px;" onclick="_bcReplIA()">📸 Prendre une photo avec l\'IA</button>'
    +'<button class="btn btn-bg2" style="width:100%;margin-top:8px;" onclick="closeBarcodeScanner()">Annuler</button>'
    +'</div>';
  ov.classList.add('open');
  _bcT0=Date.now(); _bcDernierCode='';
  try{
    const ch=await _bcChargerMoteur(_bcMoteurDemande);
    /* ⭐⭐ LE MOTEUR LIVE : zxing-wasm n'a pas de lecture continue à lui, donc le FLUX reste
       piloté par ZXing-js (qui sait décoder une vidéo), et chaque frame est ensuite remise au
       moteur ACTIF. ⚠️ Dit plutôt que masqué : quand le moteur actif est zxing-wasm, le
       « live » est donc un ZXing-js qui déclenche, et zxing-wasm qui tranche — le diagnostic
       l'affiche, et c'est précisément la capture fixe qui éprouve zxing-wasm seul. */
    if(ch.actif!=='zxing-js' && ch.actif!=='aucun') await _loadZXing();
    _bcReader=new ZXing.BrowserMultiFormatReader(_bcHints());
    const video=document.getElementById('bc-video');
    _bcSetEtat('SCANNING');
    // Haute résolution → le code-barres a assez de pixels pour être décodé (sinon « caméra ouverte mais ne lit pas »)
    await _bcReader.decodeFromConstraints({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},advanced:[{focusMode:'continuous'}]}}, video, (result)=>{
      // ⭐ le verrou décide : si « Capturer » est déjà passé, cet appel ne fait rien
      if(result){
        const c=result.getText&&result.getText();
        if(_bcDiag) _bcDiagNote({voie:'live', moteur:_bcMoteurActif, code:c||'', ms:Date.now()-_bcT0});
        /* ⛔⛔ LE LIVE NE DECIDE PLUS DE RIEN HORS DU BANC — decision de Michel, 17/09.
           Sur le SEUL essai iPhone reel (15/09), la voie live a fait **0 lecture juste et
           1 code FAUX** : `3122632363883`, jamais presente, lu sur du tissu flou en mouvement.
           Les deux lectures justes de la session venaient des CAPTURES.
           👉 *Un code-barres faux est pire qu'une absence de lecture* : sa cle de controle est
           valide, donc RIEN en aval ne peut le rattraper — ni `_eanValide`, ni la recherche
           produit, qui rendra « inconnu » ou **un autre produit**.
           ⭐ Le flux video reste ouvert (il sert a cadrer et a capturer) et le diagnostic
           continue de NOTER ce que le live aurait lu : on eteint la DECISION, pas la mesure.
           ⚠️ Dit plutot que masque : le decodage continu tourne donc encore et coute du CPU
           pour rien hors banc. Le supprimer demande de remplacer `decodeFromConstraints` par
           un `getUserMedia` direct — plus gros, et hors du perimetre de cette passe. */
        if(_bcLiveActif) _bcTraiterCode(c);
      }
      // erreur "NotFound" entre les frames = normal, on ignore
    });
    try{ const v=document.getElementById('bc-video'); if(v&&v.play)v.play().catch(()=>{}); }catch(e){}
    if(_bcDiag){ _bcDiag.msPret=Date.now()-_bcT0; _bcDiag.camera=_bcCapacitesCamera(); _bcRenduDiag(); }
    const st=document.getElementById('bc-scan-status');
    if(st&&_bcEtat==='SCANNING')st.textContent='Vise le code-barres… ou appuie sur « Capturer ».';
  }catch(e){
    /* ⚠️ Permission refusée, caméra indisponible, ZXing qui ne charge pas : trois causes, un seul
       message utile — et l'écran RESTE ouvert avec ses deux sorties (l'IA et « Annuler »). */
    _bcSetEtat('IDLE');
    const st=document.getElementById('bc-scan-status');
    if(st)st.textContent='Caméra indisponible — autorise l\'accès, ou utilise la photo IA, ou tape le code à la main.';
  }
}
// Capture manuelle : lit l'image en direct de la caméra (déjà cadrée + focalisée) → décodage ZXing.
async function _bcCaptureFrame(){
  const video=document.getElementById('bc-video');
  const st=document.getElementById('bc-scan-status');
  if(_bcEtat!=='SCANNING'){ return; }          // ⭐ un code est déjà pris en charge
  if(!video||!video.videoWidth){ if(st)st.textContent='Caméra pas encore prête, réessaie dans 1 s…'; return; }
  if(st)st.textContent='Lecture…';
  try{
    const c=document.createElement('canvas');
    c.width=video.videoWidth; c.height=video.videoHeight;
    c.getContext('2d',{willReadFrequently:true}).drawImage(video,0,0,c.width,c.height);
    let code='', parQui='';
    /* ⭐ LA CAPTURE FIXE : c'est ICI que le banc synthétique dit que tout se joue. Mesuré, une
       image NETTE se lit à 1 pixel par module, un flou léger en exige 3, un flou franc 6 —
       *le flou coûte 3 à 6 fois la résolution*. Donc une capture prise APRÈS la mise au point
       bat le décodage continu d'un flux flou. */
    const r1=await _bcDecoderImage(c);
    code=r1.code; parQui=r1.moteur;
    /* ⭐⭐ LE REPLI LOCAL DU §2, ET IL EST *LOCAL* : si le moteur principal échoue sur la
       capture, Quagga2 EN MODE CADRE tente sa chance sur LA MÊME image. Mesuré au banc : il
       rattrape « flou + reflet », que les trois moteurs de la famille ZXing ratent tous.
       ⛔ Il ne tourne QUE sur la capture, jamais en continu (16× le CPU pour un gain qui
       n'existe que sur les images ratées par le premier), et ⛔ il n'appelle aucune IA. */
    if(!code && _bcBanc && _bcReplinCadre){
      const av=_bcMoteurActif;
      const ch=await _bcChargerMoteur('quagga-cadre');
      if(ch.actif==='quagga-cadre'){
        const r2=await _bcDecoderImage(c);
        if(r2.code){ code=r2.code; parQui='quagga-cadre'; }
      }
      _bcMoteurActif=av;                                  // on rend la main au principal
    }
    if(_bcDiag) _bcDiagNote({voie:'capture', moteur:parQui||_bcMoteurActif, code:code||'', ms:r1.ms,
                             px:c.width+'x'+c.height});
    /* ⭐⭐ LE VERROU TRANCHE ICI, ET C'EST TOUT CE QUI A CHANGÉ : pendant les ~500 ms de décodage
       ci-dessus, le décodage continu a pu lire le même code. `_bcTraiterCode` rend alors `false`
       et on ne fait RIEN — au lieu de tirer un second lookup. */
    if(code){ await _bcTraiterCode(code); }
    else if(st&&_bcEtat==='SCANNING'){ st.textContent='Pas lu — recule un peu (~15-20 cm), attends la mise au point, remplis le cadre rouge, puis recapture. Ou utilise la photo IA.'; }
  }catch(e){ if(st&&_bcEtat==='SCANNING')st.textContent='Souci de capture — réessaie, ou utilise la photo IA.'; }
}
/* ⭐ LE SEUL CHEMIN VERS L'IA DEPUIS LE SCANNER — et il part d'un tap.
   ⚠️ `scanBarcodeIA()` fait un `input.click()` : sur iOS il doit rester dans la MÊME tâche que le
   geste de l'utilisateur, donc on l'appelle en direct, sans `setTimeout` (leçon ft-v871). */
function _bcReplIA(){ closeBarcodeScanner(); if(typeof scanBarcodeIA==='function') scanBarcodeIA(); }

/* ═══ CE QUE LA CAMÉRA DIT VRAIMENT — ET « NON OBSERVABLE » QUAND ELLE NE DIT RIEN ═══
 * ⛔⛔ LE DÉFAUT QUE CETTE FONCTION EXISTE POUR RENDRE VISIBLE : `openBarcodeScanner` demande
 * `advanced:[{focusMode:'continuous'}]` — et une contrainte `advanced` est IGNORÉE EN SILENCE
 * si le navigateur ne la supporte pas. Mesuré le 14/09 : ni `getCapabilities()` ni
 * `getSettings()` n'existaient nulle part dans le code servi. 👉 *On demandait l'autofocus
 * continu sans jamais savoir s'il était appliqué.*
 *
 * ⛔ Michel : « si Safari ne permet pas de savoir réellement l'état autofocus, dis-le.
 * N'invente pas un état focus = OK. » Donc chaque champ que l'API ne fournit pas sort
 * littéralement `non observable` — jamais une valeur par défaut rassurante. */
function _bcCapacitesCamera(){
  const NO='non observable';
  const o={objectif:NO, largeur:NO, hauteur:NO, cadence:NO, focus:NO, focusDemande:'continuous',
           zoom:NO, torche:NO, contraintesSupportees:NO, piste:NO};
  try{
    const v=document.getElementById('bc-video');
    const tr=v&&v.srcObject&&v.srcObject.getVideoTracks&&v.srcObject.getVideoTracks()[0];
    if(!tr) return o;
    o.piste=tr.label||NO;
    try{
      const s=tr.getSettings?tr.getSettings():null;
      if(s){
        if(s.facingMode) o.objectif=s.facingMode;
        if(s.width) o.largeur=String(s.width);
        if(s.height) o.hauteur=String(s.height);
        if(s.frameRate) o.cadence=String(Math.round(s.frameRate))+' img/s';
        /* ⭐ `focusMode` n'est PAS dans les réglages standard : s'il est absent, on ne
           prétend pas qu'il vaut « continuous » parce qu'on l'a demandé. */
        if(s.focusMode) o.focus=String(s.focusMode)+' (confirmé par le navigateur)';
      }
    }catch(e){}
    try{
      const c=tr.getCapabilities?tr.getCapabilities():null;
      if(c){
        if(c.focusMode) o.focus=(o.focus===NO?'exposé, valeur non lue':o.focus)+' · possibles : '+[].concat(c.focusMode).join('/');
        if(c.zoom) o.zoom=(c.zoom.min!=null?c.zoom.min+'→'+c.zoom.max:'exposé');
        if(c.torch!=null) o.torche=String(c.torch);
        if(o.largeur===NO && c.width) o.largeur='max '+c.width.max;
      } else { o.focus=NO; }
    }catch(e){}
    try{
      const sup=navigator.mediaDevices&&navigator.mediaDevices.getSupportedConstraints
        ? navigator.mediaDevices.getSupportedConstraints() : null;
      if(sup) o.contraintesSupportees=Object.keys(sup).filter(k=>sup[k]).join(', ')||NO;
    }catch(e){}
  }catch(e){}
  return o;
}

/* Le panneau de diagnostic — ⛔ il n'existe QUE dans le banc Admin. */
function _bcRenduDiag(){
  const b=document.getElementById('bc-diag'); if(!b||!_bcDiag) return;
  const d=_bcDiag, c=d.camera||{}, NO='non observable';
  const li=(k,v,fort)=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0;">'
    +'<span style="color:var(--t3);">'+k+'</span><span style="color:'+(fort?'var(--red)':'var(--t1)')
    +';font-weight:'+(fort?'800':'600')+';text-align:right;word-break:break-all;">'+v+'</span></div>';
  const menteur = d.demande && d.actif && d.demande!==d.actif;
  let h='<div style="font-size:12px;line-height:1.5;">';
  h+=li('Moteur demandé', d.demande||'—');
  h+=li('Moteur réellement actif', d.actif||'—', menteur);
  if(menteur) h+=li('Cause du repli', d.cause||'—', true);
  h+=li('zxing-wasm chargé', d.wasmCharge?'OUI':'NON');
  h+=li('Quagga2 chargé', d.quaggaCharge?'OUI':'NON');
  h+=li('Chargement moteur', d.msCharge+' ms');
  h+=li('Caméra prête', d.msPret?d.msPret+' ms':'—');
  h+='<div style="height:6px;"></div>';
  h+=li('Objectif', c.objectif||NO);
  h+=li('Résolution réelle', (c.largeur&&c.hauteur&&c.largeur!==NO)?(c.largeur+'×'+c.hauteur):NO);
  h+=li('Cadence', c.cadence||NO);
  h+=li('Autofocus demandé', c.focusDemande||'—');
  h+=li('Autofocus observé', c.focus||NO, (c.focus||NO)===NO);
  h+=li('Zoom', c.zoom||NO);
  h+=li('Piste', (c.piste||NO).slice(0,40));
  h+='<div style="height:6px;"></div>';
  h+=li('Appels IA', String(d.appelsIA), d.appelsIA>0);
  h+=li('Lookups produit', String(d.lookups), d.lookups>1);
  if(d.lectures.length){
    h+='<div style="height:6px;border-top:1px solid var(--sep);margin-top:6px;padding-top:6px;"></div>';
    d.lectures.slice(-6).forEach((l,i)=>{
      h+='<div style="padding:3px 0;border-bottom:1px dotted var(--sep);">'
        +'<b style="color:var(--t1);">'+(l.voie||'?')+'</b> · '+(l.moteur||'?')+' · '+(l.ms||0)+' ms'
        /* ⭐⭐ LE NUMÉRO COMPLET, JAMAIS « produit trouvé » : c'est le PREMIER critère du test
           réel, parce qu'un moteur peut rendre un EAN faux dont la clé est juste. */
        +'<div style="font-family:monospace;font-size:14px;font-weight:800;color:'
        +(l.code?'var(--t1)':'var(--t3)')+';letter-spacing:1px;">'+(l.code||'— rien lu —')+'</div>'
        +(l.fusion?'<div style="color:var(--t3);">fusion : '+l.fusion+'</div>':'')
        +'</div>';
    });
  }
  h+='</div>';
  b.innerHTML=h;
}
function closeBarcodeScanner(){
  /* ⛔ NE REMET PAS L'ÉTAT À `IDLE` : quand un code vient d'être accepté, la fermeture fait partie
     du traitement (`CODE_TROUVE` → `LOOKUP`). Écraser l'état ici rouvrirait la porte au second
     lecteur — c'est-à-dire ré-ouvrirait exactement la course qu'on vient de fermer. */
  if(_bcEtat==='SCANNING') _bcSetEtat('IDLE');
  try{ if(_bcReader)_bcReader.reset(); }catch(e){}
  try{ if(_bcReader&&_bcReader.stopStreams)_bcReader.stopStreams(); }catch(e){}
  _bcReader=null;
  /* ⚠️ CEINTURE ET BRETELLES SUR LE FLUX : `reset()` appelle bien `stopStreams()`, mais si le
     lecteur a été remplacé entre-temps, la balise vidéo peut encore tenir un flux. On coupe donc
     ce que la vidéo porte, pas seulement ce que le lecteur croit tenir. *Une caméra qui reste
     allumée ne se voit que sur le téléphone de quelqu'un.* */
  try{
    const v=document.getElementById('bc-video');
    if(v&&v.srcObject&&v.srcObject.getTracks){ v.srcObject.getTracks().forEach(t=>{try{t.stop();}catch(e){}}); v.srcObject=null; }
  }catch(e){}
  const ov=document.getElementById('ov-bc-scan'); if(ov)ov.classList.remove('open');
}
/* ⛔ `onBarcodeFile` RETIRÉE en ft-v1210 (R30, avec sa raison plutôt qu'en silence).
   Elle décodait LOCALEMENT une photo de code-barres (provenance `photo-code`) — donc sans IA et
   avec vérification de la clé de contrôle, ce qui en faisait un bon chemin. **Mais elle était
   orpheline depuis ft-v388** : son seul déclencheur, l'élément `af-bc-input`, avait été supprimé
   avec le bouton du scanner. Michel, 14/09 : *« je ne veux aucun bouton mort »*.
   👉 Et il n'y avait rien à rebrancher : le bouton « 📸 Capturer » du scanner fait **le même
   travail en mieux** — il décode la frame que la personne est en train de viser, au lieu de lui
   demander de reprendre une photo. *On ne garde pas deux portes pour un seul métier.* */
// Récupère un produit Open Food Facts — essaie l'API v2 (champs) PUIS v0 (repli).
// ⚠️ Tolérant sur le champ « status » : v2 ne renvoie pas toujours status===1 pour un produit trouvé
// (ancien bug : le produit existait mais était rejeté « introuvable »). On considère « trouvé » dès que
// l'objet product contient de vraies données (nom, marque ou nutriments).
async function _offFetchProduct(ean){
  const urls=[
    'https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(ean)+'.json?fields=product_name,product_name_fr,generic_name,generic_name_fr,brands,quantity,product_quantity_unit,nutriments,serving_quantity,nutriscore_grade,nova_group,additives_n,labels_tags,categories_tags,image_front_small_url',
    'https://world.openfoodfacts.org/api/v0/product/'+encodeURIComponent(ean)+'.json'
  ];
  for(let i=0;i<urls.length;i++){
    try{
      const r=await fetch(urls[i],{headers:{'Accept':'application/json'}});
      if(!r.ok)continue;
      const d=await r.json();
      const p=d&&d.product;
      const notFound = !p || (typeof p==='object'&&!Object.keys(p).length) || d.status===0 || d.status==='failure' || d.status_verbose==='product not found';
      if(!notFound && p && (p.product_name||p.product_name_fr||p.generic_name||p.generic_name_fr||p.brands||(p.nutriments&&Object.keys(p.nutriments).length))) return p;
    }catch(e){ /* essaie l'URL suivante */ }
  }
  return null;
}
/* 🔢 LA CLÉ DE CONTRÔLE D'UN CODE-BARRES — de l'arithmétique, aucun réseau (23/08/2026).
   Un EAN-8/12/13 porte un dernier chiffre CALCULÉ à partir des autres. Une faute de frappe sur
   un seul chiffre casse la clé ~9 fois sur 10.
   ⭐⭐ POURQUOI ÇA COMPTE ICI, ET SEULEMENT ICI : le seul mode d'échec de ce chemin est
   SILENCIEUX. Un chiffre faux ne donne pas « introuvable » — il donne **le produit de
   quelqu'un d'autre**, avec un vrai nom, de vraies calories, et rien qui cloche à l'écran.
   *Une erreur qui ressemble à un succès ne se voit jamais.*
   ⛔ ON NE BLOQUE PAS (R24) : les codes internes de magasin et certains courts ne respectent
   pas la norme. On prévient, on cherche quand même, et on garde la trace dans la provenance.
   ⚠️ Une longueur non normalisée rend `null` — « je ne sais pas » n'est pas « c'est faux ». */
function _eanValide(code){
  const c=String(code||'').replace(/\D/g,'');
  if(c.length!==8 && c.length!==12 && c.length!==13) return null;
  let s=0;
  for(let i=c.length-2;i>=0;i--) s += (+c[i]) * (((c.length-2-i)%2===0)?3:1);
  return ((10-(s%10))%10) === (+c[c.length-1]);
}
// Saisie manuelle du code-barres (repli quand le scan galère + test facile)
function _manualBarcode(){
  const inp=document.getElementById('af-bc-manual');
  const code=inp?(inp.value||'').replace(/\D/g,''):'';
  if(code.length<8){toast('Tape le code-barres complet (au moins 8 chiffres)','error');return;}
  /* ⚠️ LE MESSAGE REMPLACE LE « Recherche du produit… », il ne s'empile pas dessus — sinon il
     serait écrasé en une demi-seconde et personne ne le lirait. C'est la leçon de ft-v985 :
     un avertissement qu'on ne peut pas voir n'existe pas. */
  const douteux = (_eanValide(code)===false);
  if(douteux) toast('⚠️ Ce code semble mal tapé — je cherche quand même, vérifie bien le nom du produit','info');
  _lookupBarcode(code, 'code-tape', douteux);
}
/* ⚠️ `saisie` DIT COMMENT C'EST ENTRÉ — et jusqu'au 23/08/2026 les QUATRE chemins de code-barres
   s'enregistraient tous en `'scan'`. Michel : *« ce n'était pas un scan, j'ai rentré le code-barre
   manuellement »*. **Il a raison, et c'est le contrat que ce fichier s'était donné lui-même**
   (voir la table de provenance plus haut). Mesuré sur ses 23 entrées : « scan 6 » comptait en
   réalité des saisies clavier — donc la donnée censée servir à trancher les questions produit
   était fausse.
   ⭐ ET CE N'EST PAS DE LA PÉDANTERIE : les quatre chemins n'ont pas la même FIABILITÉ.
     · `scan` / `photo-code`  → décodés par ZXing, qui VÉRIFIE la clé de contrôle → sûrs
     · `photo-code-ia`        → des chiffres lus par un modèle → non vérifiés
     · `code-tape`            → des chiffres tapés par un humain → non vérifiés
   C'est l'échelle des sources de **R33**, appliquée à un seul champ. */
/* ═══ 🔢 UNE SEULE PRÉCISION POUR LE POUR-100 g (ft-v1112, R2) ═══════════════════════════════
   Michel, après le calibrage à la main : « ça va être comme ça sur tous les produits, c'est
   chiant ? ». La réponse est non — mais la vérification a trouvé bien pire que sa question.
   ⛔⛔ SIX ENDROITS construisent `_bcNutr`, et QUATRE arrondissaient à l'entier : le code-barres
   Open Food Facts, la recherche Open Food Facts, la base CIQUAL, et les calories de la photo
   d'étiquette. Seuls le calibrage à la main (ft-v1111) et les macros de la photo gardaient la
   décimale. *Six écritures de la même idée, quatre comportements différents — la seule question
   était quand on s'en apercevrait.*
   ⛔⛔ ET LE PLUS COÛTEUX EST LA BASE EMBARQUÉE, celle qui sert le plus : `data/ciqual.json`
   CONTIENT les décimales, et l'app les jetait à la lecture. Mesuré : **3 298 aliments sur
   3 484** portent au moins une décimale, et **1 159 ont une macro entre 0 et 1 g/100 g** —
   arrondie, elle devient 0 ou 1, soit **100 % d'erreur sur cette macro**.
   ⭐ ET ÇA NE CHANGE RIEN À L'ÉCRAN : `_qtyRescale` arrondit déjà les 4 champs à l'entier au
   moment de les écrire. La décimale ne sert qu'à ce qui est CONSERVÉ et re-multiplié.
   ⚠️ C'est R8 (la jumelle) pour la 5ᵉ fois cette semaine : le correctif de la veille avait été
   posé sur 1 endroit des 6, et pas sur le plus utilisé. */
function _per100d1(x){ const v=+x||0; return Math.round(v*10)/10; }
/* ═══════════ UN SEUL CONSTRUCTEUR DE POUR-100 g (11/09/2026, étape 1a du plan) ═══════════
   Michel, après la cartographie : *« éviter que les 13 portes reconstruisent chacune leur propre
   forme d'aliment »*. **HUIT** portes écrivaient `_bcNutr={name, kcal100, prot100, carbs100,
   fat100}` à la main, et **QUATRE** d'entre elles recopiaient ensuite, mot pour mot :
   `per100:{kcal:_bcNutr.kcal100, prot:_bcNutr.prot100, carbs:_bcNutr.carbs100, fat:_bcNutr.fat100}`
   — quatre lignes **identiques au caractère près**, pour traduire un nom de champ en un autre.

   ⛔⛔ C'EST UNE EXTRACTION, PAS UNE UNIFORMISATION — et la nuance est tout le contrat de
   l'étape. **Deux portes sur huit n'arrondissent PAS** (les reprises : « Mes aliments » et la
   recherche dans le journal, qui recopient un pour-100 g déjà stocké). Leur faire traverser
   `_per100d1` changerait une valeur enregistrée : ce serait une DÉCISION, pas un rangement.
   D'où `{normaliser:false}` — *on extrait ce qui existe, on ne redresse rien au passage*.

   ⚠️⚠️ ET LE PLAN DISAIT « UN OBJET QUI PORTE LES DEUX FACES » — LA MESURE A DIT NON.
   Poser `per100` **dans** `_bcNutr` aurait ajouté un champ à un objet que l'instantané sérialise,
   donc le critère de réussite de l'étape (*identique octet pour octet*) aurait été violé **par
   construction** : impossible de distinguer « rien n'a changé » de « tout a changé un peu ».
   👉 Deux petites fonctions au lieu d'une maligne. *Un critère qu'on est obligé d'assouplir pour
   faire passer son propre code n'est plus un critère.*

   ⚠️ `maxNom` existe parce que les portes ne coupent pas toutes pareil : 60 partout, **80** pour
   l'étiquette recopiée à la main. Ce n'est pas une coquille à harmoniser ici — c'est un écart
   qu'on TRANSPORTE tel quel, pour que l'instantané ne bouge pas. */
/* ⭐ LES AUTRES VALEURS ÉNERGÉTIQUES DU MÊME PAYLOAD — un seul propriétaire, deux appelants
   (le code-barres et la recherche Open Food Facts). C'est ce qui permet au résolveur de
   préférer une seconde valeur de la SOURCE plutôt que d'estimer, et c'est aussi ce qui
   ENREGISTRE quel champ a servi : la question « d'où vient le 48,3 ? » devient mesurable au
   prochain scan au lieu de rester une supposition. */
function _nrjCandidats(n){
  const o = n || {}, out = [];
  if(+o['energy-kcal_100g'] > 0) out.push({kcal:+o['energy-kcal_100g'], champ:'energy-kcal_100g'});
  if(+o['energy-kj_100g'] > 0)   out.push({kcal:+o['energy-kj_100g']/4.184, champ:'energy-kj_100g'});
  if(+o['energy_100g'] > 0)      out.push({kcal:+o['energy_100g']/4.184, champ:'energy_100g'});
  return out;
}
/* ⭐ Et le champ RÉELLEMENT utilisé pour la valeur principale — la moitié de la réponse à la
   question de Michel. ⛔ Il reproduit l'ordre de `_lookupBarcode`/`_afSuggKcal100`, il ne le
   décide pas : changer l'ordre ici sans changer là-bas ferait mentir la trace. */
function _nrjChampPrincipal(n){
  const o = n || {};
  return (+o['energy-kcal_100g'] > 0) ? 'energy-kcal_100g'
       : (+o['energy_100g'] > 0) ? 'energy_100g(kJ→kcal)' : 'aucun';
}
/* 🔬⭐⭐ ft-v1207 — LA FIABILITÉ ÉNERGIE / MACROS EN ENTRÉE : UN SEUL RÉSOLVEUR, 8 ORIGINES.

   Michel, sur les lentilles Raynal (3021690201123, 48,3 kcal/100 g pour 6,1 P / 10 G / 3,2 L) :
   ⛔ *« je ne veux pas un correctif spécifique aux lentilles — je veux que le problème soit traité
   pour TOUS les aliments et toutes les sources »*, et ⛔ *« la douane reste une dernière barrière
   d'observation, je ne veux PAS la transformer en moteur de correction »*.

   ⭐⭐ LE POINT COMMUN EXISTAIT DÉJÀ : `_ref100`. C'est le normaliseur du pour-100 g, il a
   **8 appelants** (code-barres · calibrage étiquette · Mes aliments · photo d'étiquette · marques ·
   CIQUAL · journal local · recherche OFF), et sa sortie `_bcNutr` est *exactement* ce que l'écran
   affiche et ce que `_bcApplyGrams` multiplie. **Résoudre là, c'est résoudre partout** — et c'est
   la seule façon de ne pas repartir dans un patch porte par porte.

   ⭐⭐ LA LOI, PAS UN SEUIL — c'est la règle de ce fichier depuis ft-v1162, et elle s'applique ici.
   Le Règlement UE 1169/2011 (annexe XIV) fixe les facteurs : **protéines 4 kcal/g, lipides 9**.
   Tous les autres contributeurs sont **positifs ou nuls** : glucides 4 · polyols 2,4 ·
   érythritol 0 · fibres 2 · alcool 7 · acides organiques 3. Donc, quelle que soit la composition
   du reste :

       ⭐ E ≥ 4·P + 9·L        ← un PLANCHER PHYSIQUE, pas une comparaison approximative

   👉 C'est exactement l'argument que Michel demandait : *les composants énergétiques
   supplémentaires ne peuvent pas expliquer une énergie PLUS BASSE.* Rien ne retire d'énergie.

   ⭐ LA TOLÉRANCE EST DÉRIVÉE DE LA PRÉCISION REÇUE, PAS CHOISIE (R29, et le voisin
   `_kcalImpossibleVals` fait pareil) : une valeur écrite « 6,1 » est connue à ±0,05 ; une valeur
   écrite « 6 » à ±0,5. La tolérance vaut donc `4·p(P) + 9·p(L) + p(kcal)` — elle s'élargit toute
   seule quand la source est moins précise, au lieu de prétendre à une exactitude qu'elle n'a pas.

   ⛔⛔ MESURÉ AVANT D'ÊTRE ÉCRIT, sur les deux tables que l'app embarque : **0 faux positif sur
   3 607 aliments** (CIQUAL 3 484 + `marques.json` 123) — le protocole exact de ft-v1162.
   Sur Raynal : plancher **53,2 kcal**, tolérance **0,7**, il en **manque 4,9**. *Même si les 10 g
   de glucides ne valaient RIEN, les protéines et les lipides seuls dépassent déjà les 48,3.*

   ⚠️ ET LA LIMITE EST DITE : avec une source en **entiers** (6 / 3), la tolérance monte à 7 kcal et
   la loi ne mord plus. **La force de la loi dépend de la précision de la source** — c'est une
   propriété de la donnée, pas un défaut du contrôle.

   ⛔⛔ CE QUE LE RÉSOLVEUR NE FAIT PAS : il ne touche **jamais** à une valeur que la personne a
   saisie ou reprise elle-même (`manuel` · `reprise` · `historique`) — il la CLASSE, il ne la
   réécrit pas. *Une donnée qu'on a tapée soi-même n'est pas une donnée externe* (consigne de
   Michel). Et il n'écrase **jamais** la source : la valeur brute, le champ d'origine, la méthode
   et la raison partent avec la ligne. */
const NRJ_PROT = 4, NRJ_LIP = 9;          /* UE 1169/2011 annexe XIV — facteurs FIXES */
const NRJ_GLU = 4;                        /* pour l'estimation Atwater, pas pour le plancher */
/* Les origines dont la valeur vient de la PERSONNE : on observe, on ne réécrit pas. */
const NRJ_ORIGINES_UTILISATEUR = ['manuel', 'reprise', 'historique'];
/* ⭐ Demi-unité du dernier chiffre significatif de la valeur TELLE QU'ELLE EST DONNÉE.
   `48.3` → 0,05 · `48` → 0,5. C'est ce qui rend la tolérance dérivée plutôt que choisie. */
function _nrjPrecision(x){
  const v = +x;
  if(!isFinite(v)) return 0.5;
  const s = String(Math.abs(v));
  const i = s.indexOf('.');
  if(i < 0) return 0.5;
  const d = s.length - i - 1;
  return d > 3 ? 0.0005 : 0.5 * Math.pow(10, -d);   /* un flottant long vient d'un calcul, pas d'une étiquette */
}
/* ⛔ Rend `null` s'il n'y a rien à dire, sinon le détail de l'IMPOSSIBILITÉ. Jamais un booléen
   nu : le rapport à la personne et la trace ont besoin des trois nombres. */
function _nrjPlancher(kcal, prot, fat){
  const k = +kcal, p = +prot || 0, f = +fat || 0;
  if(!(k > 0)) return null;
  if(!(p > 0) && !(f > 0)) return null;             /* sans protéine ni lipide, le plancher vaut 0 */
  const sol = NRJ_PROT * p + NRJ_LIP * f;
  const tol = NRJ_PROT * _nrjPrecision(prot) + NRJ_LIP * _nrjPrecision(fat) + _nrjPrecision(kcal);
  if(k >= sol - tol) return null;
  return { kcal: k, plancher: Math.round(sol * 10) / 10, tol: Math.round(tol * 100) / 100,
           manque: Math.round((sol - k) * 10) / 10 };
}
/* L'estimation Atwater. ⚠️ Elle n'est PAS la loi : elle sert à choisir entre des candidats et à
   proposer une valeur dérivée, jamais à décider qu'une donnée est fausse. */
function _nrjAtwater(prot, carbs, fat){
  return NRJ_PROT * (+prot || 0) + NRJ_GLU * (+carbs || 0) + NRJ_LIP * (+fat || 0);
}
/* ⭐⭐ LE RÉSOLVEUR — UN SEUL PROPRIÉTAIRE DE CETTE DÉCISION.
   Rend TOUJOURS un objet complet, même quand il ne change rien : c'est ce qui permet de
   reconstruire après coup ce qui s'est passé (demande explicite de Michel).
     { kcal, etat, methode, raison, brut, champ, confiance }
   États : COHERENT · ALTERNATIVE_FIABLE · DERIVE_ESTIMABLE · NON_RESOLU */
function _resoudreNutrition(brut, opts){
  const o = opts || {};
  const origine = String(o.origine || 'inconnue');
  const k = +brut.kcal, p = brut.prot, c = brut.carbs, f = brut.fat;
  /* ⛔ La présence vient de l'appelant, qui l'a lue sur les valeurs BRUTES. Sans elle, une macro
     absente devenue `0` par normalisation passerait pour une vraie valeur. */
  const pr = o.presents || {};
  const dit_ = (v, x) => (v === undefined) ? (x !== undefined && x !== null && x !== '' && isFinite(+x)) : !!v;
  const aK = dit_(pr.kcal, brut.kcal), aP = dit_(pr.prot, p), aC = dit_(pr.carbs, c), aF = dit_(pr.fat, f);
  const complet = aP && aC && aF;
  /* ⛔⛔ ft-v1208 — `champSource` NE SE RÉÉCRIT JAMAIS, ET C'EST UN VRAI DÉFAUT CORRIGÉ.
     `champ` dit *« d'où vient la valeur RETENUE »* — il est donc écrasé par `'P/G/L'` quand on
     dérive, et par le nom de l'autre champ quand on prend une alternative. ⚠️ Résultat mesuré à
     la trace runtime : dans le cas qui a déclenché tout ce chantier (`DERIVE_ESTIMABLE`), le nom
     du champ qui portait la valeur douteuse était **jeté** — *le code calculait l'information,
     la transportait, puis la perdait exactement là où on la cherchait*.
     👉 `champSource` dit *« d'où venait la valeur BRUTE »*, et il survit à toutes les branches :
     c'est lui qui rendra enfin mesurable « d'où vient le 48,3 » au prochain scan. */
  const res = { kcal: (+k || 0), etat: 'COHERENT', methode: 'source', raison: '',
                brut: (+k || 0), champ: String(o.champ || ''),
                champSource: String(o.champ || ''), confiance: 'source',
                origine: origine };

  const viol = _nrjPlancher(k, p, f);
  /* ⭐ L'ÉNERGIE ABSENTE EST UN CAS À PART, et Michel l'a demandé nommément : elle n'est pas
     « incohérente », elle MANQUE. Si les trois macros sont là, on peut l'estimer ; sinon on ne
     sait pas, et on le dit. ⛔ Une valeur saisie par la personne n'est jamais complétée d'office. */
  if(!aK || !(k > 0)){
    if(NRJ_ORIGINES_UTILISATEUR.indexOf(origine) >= 0) return res;
    if(complet && _nrjAtwater(p, c, f) > 0){
      res.kcal = Math.round(_nrjAtwater(p, c, f) * 10) / 10;
      res.etat = 'DERIVE_ESTIMABLE'; res.methode = 'derive_macros';
      res.raison = 'energie_absente'; res.champ = 'P/G/L'; res.confiance = 'derivee';
    }
    return res;
  }
  if(!viol) return res;                              /* la loi ne dit rien : on garde la source */

  res.raison = 'plancher_energetique';
  res.detail = viol;

  /* ⛔ UNE DONNÉE SAISIE OU REPRISE PAR LA PERSONNE N'EST JAMAIS RÉÉCRITE.
     On la classe — donc l'écran peut le dire et la douane le compter — mais la valeur reste la
     sienne. *Réécrire ce que quelqu'un a tapé, c'est lui retirer la main sur sa propre donnée.* */
  if(NRJ_ORIGINES_UTILISATEUR.indexOf(origine) >= 0){
    res.etat = 'NON_RESOLU'; res.methode = 'observation'; res.confiance = 'utilisateur';
    return res;
  }

  /* ① UNE AUTRE VALEUR ÉNERGÉTIQUE DU MÊME PAYLOAD EST-ELLE, ELLE, TENABLE ?
     ⭐ C'est ce qui répond à la question « d'où vient le 48,3 » : le champ retenu est enregistré,
     donc au prochain scan on saura si la source portait une seconde valeur cohérente. */
  const cands = Array.isArray(o.candidats) ? o.candidats : [];
  for(let i = 0; i < cands.length; i++){
    const cand = cands[i];
    if(!cand || !(+cand.kcal > 0)) continue;
    if(Math.abs(+cand.kcal - (+k || 0)) < 0.51) continue;      /* c'est la même valeur */
    if(_nrjPlancher(cand.kcal, p, f)) continue;                 /* elle viole aussi la loi */
    if(complet){
      const att = _nrjAtwater(p, c, f);
      if(att > 0 && Math.abs(+cand.kcal - att) / att > 0.30) continue;   /* pas plus crédible */
    }
    res.kcal = Math.round(+cand.kcal * 10) / 10;
    res.etat = 'ALTERNATIVE_FIABLE'; res.methode = 'autre_champ_source';
    res.champ = String(cand.champ || '?'); res.confiance = 'source';
    return res;
  }

  /* ② LES MACROS SONT-ELLES COMPLÈTES AU POINT DE PORTER UNE ESTIMATION ?
     ⛔ « complètes » veut dire PRÉSENTES, pas « supérieures à zéro » : une huile a 0 g de
     glucides, et c'est une vraie valeur (R29 — on ne confond pas absent et zéro légitime). */
  if(complet){
    const att = _nrjAtwater(p, c, f);
    if(att > 0){
      res.kcal = Math.round(att * 10) / 10;
      res.etat = 'DERIVE_ESTIMABLE'; res.methode = 'derive_macros';
      res.champ = 'P/G/L'; res.confiance = 'derivee';
      return res;
    }
  }

  /* ③ SINON ON NE SAIT PAS, ET ON LE DIT. ⛔ Aucune invention silencieuse : la valeur douteuse
     reste affichée telle quelle, mais elle est marquée — l'écran demandera l'étiquette. */
  res.etat = 'NON_RESOLU'; res.methode = 'aucune'; res.confiance = 'inconnue';
  return res;
}
function _ref100(nom, kcal, prot, carbs, fat, opts){
  const n = (opts && opts.normaliser===false) ? (x=>+x||0) : _per100d1;
  const f = { name:String(nom==null?'':nom).slice(0, (opts && opts.maxNom) || 60),
              kcal100:n(kcal), prot100:n(prot), carbs100:n(carbs), fat100:n(fat) };
  /* 🔬 ft-v1207 — LE RÉSOLVEUR DE FIABILITÉ, ICI ET NULLE PART AILLEURS.
     C'est le seul endroit qui voit passer les 8 origines APRÈS normalisation et AVANT que
     l'écran n'affiche quoi que ce soit. ⛔ On résout sur les valeurs NORMALISÉES : la précision
     dont la tolérance est dérivée doit être celle qui sera affichée, pas celle d'un flottant
     intermédiaire. */
  /* ⛔⛔ LA PRÉSENCE SE MESURE SUR LES ARGUMENTS **BRUTS**, JAMAIS APRÈS NORMALISATION.
     Défaut trouvé à la mesure, pas à la relecture : `_per100d1` transforme `undefined` en `0`,
     donc une macro ABSENTE arrivait au résolveur comme un zéro et il dérivait quand même. C'est
     exactement la distinction que Michel a demandée — *valeur absente, 0 légitime, valeur
     invalide sont trois choses différentes* (R29). Une huile a vraiment 0 g de glucides ; une
     fiche sans glucides n'a rien du tout. */
  const _pres = (x) => (x !== undefined && x !== null && x !== '' && isFinite(+x));
  f.fiab = _resoudreNutrition({ kcal:f.kcal100, prot:f.prot100, carbs:f.carbs100, fat:f.fat100 },
                              { origine:(opts && opts.origine) || 'inconnue',
                                champ:(opts && opts.champ) || '',
                                candidats:(opts && opts.candidats) || [],
                                presents:{ kcal:_pres(kcal), prot:_pres(prot),
                                           carbs:_pres(carbs), fat:_pres(fat) } });
  if(f.fiab.etat==='ALTERNATIVE_FIABLE' || f.fiab.etat==='DERIVE_ESTIMABLE') f.kcal100 = f.fiab.kcal;
  /* 🥗 V2 (jalon 4) — CE QUI EST ABSENT LE RESTE. `kcal100…` gardent leur 0 pour le code de V1 qui les lit ;
     `absents` dit au moteur lesquels ne sont PAS des zéros (« aucune valeur inventée pour compléter un champ
     manquant », Michel, 22/10). ⭐ Une énergie que le résolveur a calculée n'est pas absente : elle est
     estimée, et la fiche le dit (`_n2SourceFiche`). */
  const _brut={kcal:kcal, prot:prot, carbs:carbs, fat:fat};
  f.absents=['kcal','prot','carbs','fat'].filter(c=>!_pres(_brut[c])
    && !(c==='kcal' && (f.fiab.etat==='ALTERNATIVE_FIABLE' || f.fiab.etat==='DERIVE_ESTIMABLE')));
  return f;
}
/* La traduction `kcal100…` → `per100.kcal…`, à un seul endroit. ⛔ Elle ne CALCULE rien : si elle
   se mettait à arrondir ou à compléter, elle cesserait d'être une traduction et deviendrait une
   seconde source de vérité (R2) — exactement ce que cette étape supprime. */
function _per100De(r){
  return r ? {kcal:r.kcal100, prot:r.prot100, carbs:r.carbs100, fat:r.fat100} : null;
}
/* ⛔ RETIRÉES AU JALON 4 DE NUTRITION V2 (22/10/2026), ET C'EST ÉCRIT POUR QU'ON NE LES « RÉPARE » PAS (R30).
   `_per100Derive` (étape 2) · `_srcRepriseQ` (1b-i) · `_qReprenable` (3-i) · `_srcProvenance` (1b-ii) · `_qGrammes` (3-ii) ·
   `_afReprendreGrammes` (3-iii) · `_afReprendreDefPortion` (3-v) — et, plus bas, `_per100SuitLaPortion`.
   Elles servaient l'ancien écrivain `_provFood` et les deux reprises à l'écran de V1 : dériver un pour-100 g des totaux
   d'une ligne, décider si sa quantité était « reprenable », recopier sa provenance et sa définition de portion.
   👉 Le moteur V2 les remplace (`NUT2.reprise` → `_n2Reprendre` à l'écran, `_n2Reajouter` sans écran) : une reprise ne
   fabrique plus de pour-100 g d'une ligne non vérifiée (M1), une quantité absente n'est jamais complétée, et la seule
   dérivation d'un pour-100 g qui reste est celle d'une référence tapée à l'écran (`_n2Fiche`, sans arrondi).
   ⚖️ Les quatre écarts que ces aides TRANSPORTAIENT (`docs/SOUS-ETAPES-1B-3.md` §3) prennent fin avec l'écrivain unique :
   c'est D-101 ⑩, PROPOSÉ — décision de Michel attendue avant toute publication. Les témoins qui les figeaient sont
   retirés avec leur raison ; les garanties encore vivantes sont portées par les bancs V2 (B-NV2P, B-NM6). */
/* 📷⛔⛔ LE SCAN TROUVE LE PRODUIT, N'A AUCUNE VALEUR, ET LAISSE LA PERSONNE LÀ (ft-v1163)
   Michel, après trois versions passées sur la même ligne : *« c'est super chiant en fait, même
   la ratatouille ne change pas les valeurs sur l'onglet poids. Et même par portion, ça dépend de
   la boîte d'origine : si je mets 1 comme portion je ne connais pas la valeur en gramme de
   départ »*, puis ***« c'est surtout que c'est chiant de mettre ses aliments, alors si ça
   fonctionne pas »***, et la précision qui a tout recadré : ***« je l'ai rentré avec le
   code-barres »***.

   ⭐⭐ REPRODUIT PAR LE VRAI CHEMIN (fiche Open Food Facts avec un nom, une marque et
   `nutriments:{}`) — et l'app jetait TROIS choses qu'elle avait déjà :
     ① **le NOM du produit** — « Ratatouille cuisinée (Bonduelle) » était construit, puis perdu :
        le champ restait VIDE et il fallait le retaper ;
     ② ⛔⛔ **`_bcNutr` restait posé avec des ZÉROS** — donc `_afMajAncre` croyait qu'un pour-100 g
        était connu (`if(_bcNutr){ _afPropCacher(); return; }`) et **cachait tout le bloc
        quantité**, pendant que `af-bc-row` restait masqué faute de `_offRemplirFormulaire`.
        *Résultat mesuré : ni grammes, ni portions, aucun réglage — et pas la moindre erreur.*
        👉 ***Un pour-100 g de zéros n'est pas un pour-100 g : c'est une absence qui se fait
        passer pour une valeur.***
     ③ **le bouton « ⚖️ Saisir les valeurs pour 100 g »**, à trois centimètres, jamais proposé.

   ⛔ ET LE CUL-DE-SAC EST DÉFINITIF, PAS UNE GÊNE : la personne tape ses macros pour une
   quantité inconnue → l'entrée part avec `per100:null` ET `q:null` → plus rien ne peut la
   rescaler, ni ce jour-là ni jamais. C'est exactement ce que décrivent les commentaires de
   ft-v1104 et ft-v1110 (*« fiche incomplète, très fréquent sur les produits de marque : Steak
   haché (U), Iso zero protein (ASL) »*) — **le même défaut que sa protéine ET que sa ratatouille**.

   ⭐ R13 — LA PORTE MANQUAIT, PAS LA FONCTIONNALITÉ. Le calibrage de ft-v1110 fait exactement ce
   qu'il faut et **calibre le produit pour toujours** (le pour-100 g est enregistré, donc la fois
   d'après le champ en grammes s'ouvre tout seul). C'est mot pour mot le diagnostic de ft-v1155 :
   *zéro logique neuve, on rappelle ce qui existe, au moment où on en a besoin.*

   ⛔ ON N'INVENTE TOUJOURS AUCUNE VALEUR (R29) : on ne devine ni un poids ni un pour-100 g. On
   pose ce que le code-barres a réellement identifié — le **nom** et la **provenance** — et on
   ouvre le champ où la personne, elle, sait lire son étiquette.

   ⛔⛔ ET LA JUMELLE A ÉTÉ TROUVÉE PAR MICHEL, PAS PAR MOI (R8). Pendant que j'écrivais ce
   correctif : *« mais donc ça risque de merder aussi pour le scan du code-barres ou l'étiquette
   c'est pareil. Si je mets des options et ça ne fonctionne pas ça en devient ridicule »*.
   **Vérifié : `onFoodLabelFile` porte la ligne à l'identique** — même test des quatre zéros,
   même `return`, même `_bcNutr` laissé posé, même nom jeté (et là c'est un nom lu par l'IA).
   👉 *Une porte de sortie posée sur un seul des deux chemins n'est pas un correctif, c'est un
   piège de plus* : il y a **un seul propriétaire** ici, et **deux appelants**. */
function _bcSansValeurs(nom, opts){
  opts=opts||{};
  /* 🧹 ft-v1180 — porte a part entiere : elle pose un nouveau nom et une nouvelle
     provenance. Idempotent quand l'appelant (scan, photo d'etiquette) l'a deja appelee.
     📦 `garderPaquet` : on ne change PAS d'aliment ici, on poursuit celui dont la fiche est
     vide — son poids de paquet doit traverser jusqu'au calibrage (ft-v1174). */
  try{ _afOublierAliment({garderPaquet:true}); }catch(e){}
  /* ⛔⛔ D'ABORD ON RETIRE LE MENSONGE : sans ça, tout le reste est inutile (mutation M2). */
  _bcNutr=null;
  /* ⚖️⛔⛔ ft-v1179 — ET LE BLOC QUI VA AVEC SE CACHE. C'était le SEUL des quatre endroits qui
     éteignent `_bcNutr` à ne pas le faire : `openAddFood`, `quickFillFood` et
     `_afSuggPrendreLocale` cachent tous `af-bc-row` dans la foulée. *Un correctif posé sur
     trois portes sur quatre n'est pas un correctif* (R8) — et la quatrième est justement celle
     qu'on emprunte quand une fiche n'a pas de valeurs, c'est-à-dire le cas de la ratatouille.
     ⛔ CE QUE ÇA COÛTAIT, mesuré par de vrais gestes : deux scans dans la MÊME ouverture (un
     produit complet, puis un produit sans valeurs) laissaient le bloc du PREMIER affiché, avec
     son champ à 100. La personne tapait alors ses macros dans les onglets ⚖️/🍽️ — et
     `_provFood` mariait ses 274 kcal aux **100 g hérités du produit d'avant**. L'entrée partait
     en `q:100, u:'g'`, sans pour-100 g, et se relisait pour toujours comme « 274 kcal = 100 g ».
     👉 Le champ, lui, porte `value="100"` **en dur dans `index.html`** : il n'est jamais vide,
     donc un bloc resté visible n'est pas un bloc inerte, c'est un bloc qui RÉPOND.
     ⭐ UNE SEULE LIGNE SUFFIT, ET C'EST MESURÉ : la provenance (`af-bc-qsrc`), le total vert
     (`af-bc-total`), la pastille « la dernière fois » (`af-bc-last`) et celle du paquet
     (`af-bc-paquet`) vivent TOUTES à l'intérieur de `af-bc-row` — les rendre une par une ici
     serait du code qu'aucun témoin ne pourrait faire rougir (la garde morte de ft-v1174). */
  const bcRow=document.getElementById('af-bc-row'); if(bcRow) bcRow.style.display='none';
  /* ⛔ « Produit » est le mot par défaut quand rien n'a été lu — ce n'est pas un nom, on ne le
     pose pas. Et on n'écrase jamais ce que la personne a déjà tapé (R29 : on complète, on ne
     décide pas). */
  const d=document.getElementById('af-desc');
  if(d && !d.value && nom && nom!=='Produit') d.value=nom;
  /* ⭐ LA PROVENANCE EST VRAIE ET UTILE : le chemin a bien identifié CE produit, seules ses
     valeurs manquent. ⛔ Aucun `per100` n'est posé — on ne sait pas, et on ne fait pas semblant.
     Si la personne calibre, `_calAppliquer` réécrit tout proprement par-dessus. */
  if(typeof _afSetSrc==='function') _afSetSrc({saisie:opts.saisie||'camera-code-local', origine:opts.origine||'off',   // 🥗 V2 : « scan » est une valeur ANCIENNE (lue, plus écrite — le moteur la refuse) ; son nouveau nom est le repli
    sourceId:opts.sourceId?String(opts.sourceId).slice(0,32):null, etat:null,
    ...(opts.codeDouteux?{codeDouteux:true}:{})});
  /* ⛔ `_calOuvrir` est une BASCULE : l'appeler sur un bloc déjà ouvert le refermerait — c'est-à-dire
     que le scan fermerait la porte au lieu de l'ouvrir. On ne l'appelle que s'il est fermé. */
  const row=document.getElementById('af-cal-row');
  if(row && row.style.display==='none' && typeof _calOuvrir==='function') _calOuvrir();
  /* ⭐ ET ON DIT POURQUOI, avec ce qu'on y gagne — sinon recopier une étiquette ressemble à une
     corvée de plus au lieu d'un réglage qui ne se refait jamais (R24 : informer, pas bloquer). */
  toast((opts.cause||'Valeurs introuvables.')+' Recopie l\'étiquette pour 100 g : une fois, et ce produit sera juste pour toujours.','info');
}
async function _lookupBarcode(ean, saisie, codeDouteux){
  if(!codeDouteux) toast('Recherche du produit…','info');
  let p=null;
  try{ p=await _offFetchProduct(ean); }
  catch(e){ toast('Réseau indisponible pour la recherche produit','error'); return; }
  if(!p){ toast('Produit introuvable dans la base (code '+ean+') — saisis à la main','error'); return; }
  _offAppliquerProduit(p, ean, saisie, codeDouteux);
}
/* 🔀 NV2-FIAB (24/10) — SORTI DE `_lookupBarcode` : poser un produit Open Food Facts DÉJÀ LU sur l'écran d'ajout. Deux appelants,
   un seul chemin (R2) : le scan, et la reprise d'un aliment dont la fiche se retrouve par son code-barres (`_n2RetrouverEnLigne`).
   ⛔ Rien n'y change : c'est le corps de `_lookupBarcode` après la lecture, au caractère près. */
function _offAppliquerProduit(p, ean, saisie, codeDouteux){
  /* 📦 ft-v1174 — MIS DE CÔTÉ **AVANT** LE BRANCHEMENT « aucune valeur », et c'est le point.
     Une fiche sans tableau nutritionnel part au calibrage (ft-v1165) et l'objet produit
     disparaît avec elle — or c'est précisément ce produit-là qui a le plus besoin de son poids. */
  /* ⚠️⚠️ ON PREND, ON OUBLIE, ON REPOSE — ET C'EST MA PHASE 0a QUI A RENDU CE DÉPLACEMENT
     NÉCESSAIRE (11/09/2026). Cette ligne posait `_bcPaquetTxt` **avant** `_afOublierAliment()`,
     et ça marchait uniquement parce que personne ne nettoyait cette variable-là : elle était
     protégée **par accident**, pas par conception. Le jour où `_afOublierAliment` a enfin remis
     le poids de paquet à zéro (c'était le but : la pastille « 410 g » survivait à l'aliment
     suivant), la ratatouille sans valeurs a perdu son « 250 g » en partant au calibrage — soit
     exactement le défaut que ft-v1174 avait corrigé.
     ⛔⛔ LE CONTRÔLE L'A ATTRAPÉ, PAS LA RELECTURE : deux témoins de ft-v1174 (bloc CCLXXII ⑧ et
     ⑨) sont devenus rouges en passe complète. *Un correctif juste peut casser ce qui ne tenait
     que par l'absence de ménage.*
     ⭐ Et le patron était déjà écrit quatre lignes plus bas pour `_bcCategories`, dans les mêmes
     termes : on met de côté, on oublie, on repose. On l'applique, on n'en invente pas un autre. */
  const _paquetLu = String((p&&p.quantity)||'');
  /* ⚖️ ft-v1191 — LA CATÉGORIE EST MISE DE CÔTÉ ICI, pour la même raison que le poids de paquet
     juste au-dessus : une fiche sans tableau nutritionnel part au calibrage et l'objet produit
     disparaît avec elle. ⛔ Et elle est posée **avant** `_afOublierAliment`, qui la remet à zéro —
     donc l'ordre compte : on prend d'abord, on oublie, on repose. */
  const _catLue = Array.isArray(p&&p.categories_tags) ? p.categories_tags.join(' ')
                                                     : String((p&&p.categories_tags)||'');
  const n=p.nutriments||{};
  const kcal100=_afSuggKcal100(p);   // NV2-FIAB : un seul propriétaire de l'énergie pour 100 g d'un produit (scan = recherche)
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (scan code-barres). */
  try{ _afOublierAliment(); }catch(e){}
  _bcCategories=_catLue;          // ⬅ APRES l'oubli, sinon elle serait effacee aussitot
  _bcPaquetTxt=_paquetLu;         // ⬅ idem depuis la phase 0a (voir le commentaire plus haut)
  _bcNutr=_ref100((p.product_name_fr||p.product_name||p.generic_name_fr||p.generic_name||'Produit')
                    +(p.brands?' ('+String(p.brands).split(',')[0].trim()+')':''),
                  kcal100, n['proteins_100g'], n['carbohydrates_100g'], n['fat_100g'],
                  {origine:'barcode', champ:_nrjChampPrincipal(n), candidats:_nrjCandidats(n)});
  _bcNutr.base=_offBase(p);   // 🥗 V2 : pour 100 g ou pour 100 ml, selon ce que dit la fiche produit
  if(!_bcNutr.kcal100&&!_bcNutr.prot100&&!_bcNutr.carbs100&&!_bcNutr.fat100)
    return _bcSansValeurs(_bcNutr.name, {saisie:saisie||'camera-code-local', origine:'off', sourceId:ean,
      codeDouteux:codeDouteux===true, cause:'« '+_bcNutr.name+' » trouvé, mais sa fiche n\'a aucune valeur.'});
  _offRemplirFormulaire(p, ean, saisie||'camera-code-local', codeDouteux===true);
  toast('Produit trouvé ✅ — ajuste la quantité','success');
}
/* 🍽️ REMPLIR LE FORMULAIRE À PARTIR D'UN PRODUIT OPEN FOOD FACTS (22/08/2026).
   ⭐ SORTI DE `_lookupBarcode` parce que la RECHERCHE PAR NOM doit suivre EXACTEMENT le même
   chemin : mêmes grammes, même provenance, même avertissement cru/cuit, même score santé.
   Deux chemins séparés finiraient par diverger — et c'est l'avertissement du ×2,7 (le paquet
   de pâtes scanné puis pesé cuit) qui serait perdu d'un côté sans que personne ne le voie (R2). */
/* ⚠️ `origine` EST UN PARAMÈTRE DEPUIS ft-v1110, ET LE DÉFAUT NE CHANGE RIEN : les quatre
   appelants existants n'en passent pas et gardent donc `'off'`, au caractère près. Il existe
   pour le calibrage à la main, qui doit s'enregistrer comme « étiquette » et surtout PAS comme
   une fiche Open Food Facts — *une provenance fausse est pire que pas de provenance* (R33). */
/* 🔀⭐ ft-v1204 — ÉTAPE 4, LE HUB : LE NOYAU COMMUN DE PRÉPARATION DE L'ÉCRAN D'AJOUT.
   Feu vert de Michel après la clôture de 1b/3 : *« faire converger les portes d'entrée Nutrition
   vers un chemin commun de préparation d'un aliment, SANS modifier ce qui est enregistré »*.

   ⭐ CE QU'IL POSSÈDE — et uniquement ça : les **8 gestes strictement communs** mesurés entre
   `_offRemplirFormulaire` (5 portes derrière lui) et `onFoodLabelFile` (qui les recopiait à la
   main, son propre commentaire disait déjà *« c'est exactement ce que faisait
   `_offRemplirFormulaire` »*) — vider le champ · retomber `_bcQtyPose` · proposer la portion ·
   écrire d'où vient ce nombre · poser le nom · montrer la ligne · poser la description ·
   recalculer.

   ⛔⛔ CE QU'IL NE POSSÈDE PAS, ET CE N'EST PAS UN OUBLI : `_bcProposerDerniere` · le **paquet**
   (`_bcPaquetG`/`_bcProposerPaquet`) · `_afNoteEtat` · la **carte santé** · et surtout
   `_afSetSrc`. Mesuré : `onFoodLabelFile` **ne fait aucun de ces cinq gestes**. Les absorber
   changerait son comportement — *un hub qui fait plus que le noyau commun n'est plus un
   chemin commun, c'est une porte qui en avale une autre.*

   ⛔⛔ ET IL NE DÉCIDE RIEN. Il ne juge pas si la ligne est valide, ne corrige aucune valeur, ne
   bloque aucun enregistrement, ne touche ni à la quantité, ni à l'unité, ni au pour-100 g, ni à
   la provenance, ni à la portion, ni à `S.foodLog`. ***Le hub PRÉPARE ; la douane validera plus
   tard*** — consigne explicite de Michel, et un témoin de source le fige.

   ⚠️ LES TROIS LIBELLÉS SONT DES PARAMÈTRES, PAS DES RÈGLES : chaque porte nomme *d'où vient*
   le nombre qu'elle propose (« portion fabricant » / « lu sur l'étiquette »…). C'est une
   DONNÉE propre à la porte — la fondre en une formule unique ferait dire à l'écran d'où vient
   un nombre qu'il ne sait pas. */
function _afPreparerEcran(nut, portion, etiquettePortion, sourcePortion, suffixeNom){
  const g = parseFloat(portion) > 0 ? parseFloat(portion) : 0;
  const gramsEl = document.getElementById('af-bc-grams'); if(gramsEl) gramsEl.value = '';
  _bcQtyPose = false;   // ⛔ remplir depuis une fiche n'est pas un choix — le drapeau retombe ici
  _bcProposerPortion(g, etiquettePortion);
  _bcQsrc(g, sourcePortion);
  const nameEl = document.getElementById('af-bc-name');
  if(nameEl) nameEl.textContent = nut.name + ' · ' + _nbFR(nut.kcal100) + ' kcal/100' + (nut.base==='ml'?'ml':'g') + (suffixeNom || '');   // NV2-FIAB (§6) : virgule française
  _bcMajUnite();   // 🥗 V2 : le champ dit son unité (celle de la fiche)
  const row = document.getElementById('af-bc-row'); if(row) row.style.display = 'block';
  const descEl = document.getElementById('af-desc'); if(descEl) descEl.value = nut.name;
  _bcApplyGrams();
}
function _offRemplirFormulaire(p, sourceId, saisie, codeDouteux, origine){
  /* ⚖️⛔⛔ LE CHAMP RESTE VIDE, LA PORTION DEVIENT UNE PASTILLE (option A, décision de Michel).
     ⛔ AVANT : `const g = serv>0 ? serv : 100;` puis `gramsEl.value=g;` — et cette valeur
     descendait jusqu'à `S.foodLog` sans qu'aucun geste n'ait eu lieu.
     ⭐ CE N'EST PAS UN RETRAIT, C'EST UN DÉPLACEMENT : le nombre ne disparaît pas, il change de
     statut — il passe de *valeur inscrite* à *proposition à accepter*. C'est mot pour mot ce que
     ft-v1051 avait fait pour « la dernière fois », et ce que ft-v1174 avait fait pour le paquet.
     ⚠️ ft-v1105 disait ⛔ *« on ne retire pas le pré-remplissage : sans lui on retombe à 100 g,
     ce qui est pire »*. **Sa raison est satisfaite** — on ne retombe pas à 100, la portion reste
     à UN clic — et son propre commentaire nommait déjà la jumelle qu'il n'avait pas faite.
     ⛔ ET LE REPLI À 100 DISPARAÎT AVEC : un produit sans portion déclarée n'a **aucune** quantité
     à proposer, donc on n'en propose aucune (R29). */
  const serv=parseFloat(p.serving_quantity)||0;
  /* 🔀 ft-v1204 — PREMIÈRE PORTE MIGRÉE SUR LE HUB. Les 8 gestes communs vivent désormais dans
     `_afPreparerEcran` ; ce qui reste ici est ce que cette porte-là fait EN PLUS.
     ⛔ LE NOMBRE GARDE SA SOURCE ÉCRITE À CÔTÉ (ft-v1105) — et pour un produit de marque, la
     source est l'ENSEIGNE, pas « la fiche produit » : c'est elle qui publie ce poids. C'est une
     DONNÉE propre à cette porte, donc elle passe en paramètre et ne migre pas dans le hub. */
  const deMarque = (origine==='marque' && _bcNutr && _bcNutr.name && _bcNutr.name.indexOf(' · ')>0);
  _afPreparerEcran(_bcNutr, serv,
                   deMarque ? _bcNutr.name.split(' · ').pop() : 'portion fabricant',
                   deMarque ? _bcNutr.name.split(' · ').pop() : 'la fiche produit');
  /* ⛔ Un scan NEUF n'a pas de « dernière fois » : la pastille d'un aliment précédent doit
     disparaître, sinon elle proposerait le poids de quelqu'un d'autre que le produit affiché.
     ⛔⛔ ELLE NE MIGRE PAS DANS LE HUB : `onFoodLabelFile` ne la fait pas. L'y mettre changerait
     SON comportement — et un hub qui fait plus que le noyau commun avale une porte au lieu de
     la faire converger. */
  if(typeof _bcProposerDerniere==='function') _bcProposerDerniere(0);
  /* 📦 ft-v1174 — LE PROPRIÉTAIRE UNIQUE DU POIDS DE PAQUET (R2). Tous les remplissages passent
     ici, y compris ceux qui n'ont PAS de produit OFF (CIQUAL, marque, étiquette recopiée) : ils
     posent donc 0, et la pastille du produit précédent ne peut pas survivre.
     ⛔⛔ NE MIGRE PAS NON PLUS, pour la même raison mesurée : `onFoodLabelFile` n'a pas de
     produit OFF, donc aucun poids de paquet à lire. */
  _bcPaquetG = (typeof _offPoidsPaquet==='function') ? _offPoidsPaquet(p&&p.quantity) : 0;
  if(typeof _bcProposerPaquet==='function') _bcProposerPaquet();
  // ⚠️ Les valeurs d'Open Food Facts sont « TELLES QUE VENDUES » : un paquet de pâtes scanné
  //    donne les valeurs SÈCHES. On enregistre donc `per100` et l'`origine` — c'est ce qui
  //    permettra, quand la base d'aliments existera, de rattraper l'état sans re-demander.
  /* ⚠️ `codeDouteux` N'EST POSÉ QUE S'IL EST VRAI — on n'écrit pas `false` partout. Un champ
     absent veut dire « rien à signaler » ; le poser à false sur des millions d'entrées
     donnerait l'illusion d'une vérification qui n'a pas eu lieu sur les chemins décodés. */
  _afSetSrc({saisie:saisie||'camera-code-local',origine:origine||'off',sourceId:sourceId?String(sourceId).slice(0,32):null,
    etat:'tel-que-vendu',
    ...(codeDouteux?{codeDouteux:true}:{}),
    per100:_per100De(_bcNutr),
    attendu:_afLuFormulaire()});
  _afNoteEtat(_bcNutr.name);
  /* Score santé indicatif (Nutri-Score + NOVA + additifs) — module food-health.js.
     ⚠️ Seulement pour un VRAI produit Open Food Facts : un aliment brut CIQUAL n'a ni
     Nutri-Score ni groupe NOVA, et afficher une carte vide laisserait croire à une absence
     de score alors qu'il n'y en a simplement pas pour une banane. */
  const hc=document.getElementById('af-health-card');
  if(p && p.nutriments && Object.keys(p.nutriments).length){
    try{ if(window.FoodHealth)FoodHealth.renderCard(p,'#af-health-card'); }catch(e){}
  } else if(hc){ hc.innerHTML=''; }
}
/* ═══ ⚖️ CALIBRER UN PRODUIT À LA MAIN (ft-v1110) ═══════════════════════════════════════════
   Michel, 4ᵉ passe sur le même pot d'isolat : « il y a toujours le problème avec ma prot…
   comment on peut résoudre ce problème ».
   ⛔⛔ LA CAUSE, MESURÉE : sa ligne porte `per100 = null`, et AUCUN champ de l'app ne permettait
   d'en saisir un à la main — ce chiffre n'arrivait que d'un scan ou de CIQUAL. Un produit dont
   la fiche est incomplète était donc **incalibrable à vie**, et sa vieille ligne fausse revenait
   en tête des propositions : un tap, et l'erreur recommençait.
   👉 *Les trois versions précédentes ont ajouté des ALERTES ; aucune n'a rendu la personne
   capable de RÉPARER le produit.* Un garde-fou dit que c'est faux, il ne corrige pas.
   ⭐⭐ ZÉRO NOUVEAU CALCUL (R13/R2) : on rejoint le chemin de CIQUAL, qui appelle déjà
   `_offRemplirFormulaire` avec un produit vide. Le bloc quantité, le recalcul, l'enregistrement
   du `per100` — tout existe et ne bouge pas. */
function _calOuvrir(){
  const row=document.getElementById('af-cal-row'), btn=document.getElementById('af-cal-btn');
  if(!row) return;
  const ouvert=row.style.display!=='none';
  row.style.display=ouvert?'none':'block';
  if(btn) btn.textContent=ouvert?'⚖️ Saisir les valeurs pour 100 g (étiquette)':'⚖️ Masquer la saisie pour 100 g';
  if(!ouvert){
    /* ⭐ On pré-remplit avec ce qui est DÉJÀ à l'écran seulement si la quantité affichée vaut
       100 g : dans ce cas les 4 champs SONT un pour-100 g, et le retaper serait absurde. Sinon
       on laisse vide — proposer les valeurs d'une dose de 30 g comme un « pour 100 g » serait
       exactement l'erreur qu'on essaie de réparer (R29). */
    const q=_qtyGrammesEcran('af');
    if(q===100){ ['kcal','prot','carbs','fat'].forEach(k=>{
      const src=document.getElementById('af-'+k), dst=document.getElementById('af-cal-'+k);
      if(src&&dst&&!dst.value) dst.value=src.value; }); }
    const err=document.getElementById('af-cal-err'); if(err) err.style.display='none';
  }
}
function _calAppliquer(){
  const lu=k=>numFR((document.getElementById('af-cal-'+k)||{}).value)||0;
  const kcal=lu('kcal'), prot=lu('prot'), carbs=lu('carbs'), fat=lu('fat');
  const err=document.getElementById('af-cal-err');
  const dire=m=>{ if(err){err.textContent=m; err.style.display='block';} };
  if(err) err.style.display='none';
  /* ⛔ On refuse le vide plutôt que d'enregistrer un produit « calibré » à zéro : ce serait une
     fausse certitude, et elle se propagerait à tous les repas suivants. */
  if(!(kcal>0 || prot>0 || carbs>0 || fat>0)){ dire('Recopie au moins une valeur du tableau.'); return; }
  /* ⛔⛔ LA MÊME RÈGLE PHYSIQUE QU'À LA SAISIE (ft-v1103, propriétaire unique) : dans 100 g de
     produit il ne peut pas y avoir plus de 100 g de matière. C'est ce qui attrape la colonne
     « par portion » recopiée dans la colonne « pour 100 g » — l'erreur la plus probable ici. */
  const imp=_masseImpossibleVals(100, prot, carbs, fat);
  if(imp){ dire('⚖️ '+imp.somme+' g de macros pour 100 g de produit : impossible. Tu as peut-être recopié la colonne « par portion » — reprends celle qui dit « pour 100 g ».'); return; }
  /* ⚡ ET LE PLAFOND PHYSIQUE DES CALORIES, AU MÊME ENDROIT (ft-v1162) — c'est ici qu'entre une
     étiquette recopiée à la main, donc c'est ici que se glisse une ligne lue de travers. La
     règle de masse attrape « la colonne par portion dans la colonne pour 100 g » ; celle-ci
     attrape la **ligne des calories** prise sur la mauvaise colonne, que la masse laisse passer. */
  const kimp=_kcalImpossibleVals(100, kcal, prot, carbs, fat);
  if(kimp){ dire('⚡ '+kimp.kcal+' kcal pour 100 g : impossible avec ces macros. Elles valent '+kimp.theo+' kcal, et les '+kimp.libre+' g restants ne peuvent pas dépasser '+kimp.plafond+' kcal au total. Vérifie la ligne des calories — elle vient peut-être d\'une autre colonne.'); return; }
  const nom=String((document.getElementById('af-desc')||{}).value||'').trim();
  if(!nom){ dire('Donne d\'abord un nom à l\'aliment, au-dessus.'); return; }
  /* ⛔⛔ UNE DÉCIMALE GARDÉE, ET CE N'EST PAS DU ZÈLE (ft-v1111). Mesuré sur le vrai pot de
     Michel : son étiquette dit **2,8 g de glucides et 3,3 g de lipides pour 100 g**, et
     l'arrondi à l'entier les rangeait tous les deux à **3**. Sur une poudre de protéine ça ne
     se voit pas ; sur une huile à **0,4 g/100 g**, la valeur qu'il a lue deviendrait **0** —
     l'app effacerait un chiffre qu'il vient de recopier.
     👉 *On transcrit ce que la personne a lu, on ne l'arrondit pas à sa place* (la leçon de
     ft-v1100 : transcrire, pas décider).
     ⭐ Et ça ne change rien à l'affichage : `_qtyRescale` arrondit déjà les 4 champs à l'entier
     au moment de les écrire. La décimale ne sert qu'à ce qui est CONSERVÉ. */
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (calibrage d'etiquette). */
  /* ⚠️⚠️ MÊME PATRON QUE `_lookupBarcode`, ET IL A FALLU DEUX TOURS POUR LE VOIR (11/09/2026).
     Depuis la phase 0a, `_afOublierAliment()` remet le poids du paquet à zéro — or le poids que
     cette fonction veut réutiliser n'appartient PAS à l'aliment précédent : c'est celui du
     produit qu'on est en train de calibrer (la ratatouille trouvée par son code-barres, dont la
     fiche n'a aucune valeur). ⛔ Corriger `_lookupBarcode` seul ne suffisait donc pas : les
     témoins ⑧ et ⑨ de CCLXXII sont restés rouges, parce que le `_bcPaquetTxt` lu plus bas était
     effacé ICI, dans une porte que je n'avais pas regardée.
     👉 *C'est la porte jumelle (R8), à l'intérieur même du correctif censé fermer une fuite.*
     On met de côté, on oublie, on repose — comme partout ailleurs dans ce fichier. */
  /* NV2-FIAB (24/10) : l'étiquette d'un produit REPRIS (son code-barres connu) reste celle de ce produit — l'identité suit. */
  const _sidCal=(_afRef && _afRef.fige && _afRef.cle) ? _afRef.cle : ((_afSrc && _afSrc.origine==='reprise' && _afSrc.sourceId) ? _afSrc.sourceId : null);
  try{ _afOublierAliment({garderPaquet:true}); }catch(e){}   // on calibre CE produit, pas un autre
  _bcNutr=_ref100(nom, kcal, prot, carbs, fat, {maxNom:80, origine:'manuel'});
  /* ⭐ LE CHEMIN DE CIQUAL, MOT POUR MOT — produit vide, pas de portion déclarée (donc 100 g
     par défaut, que la personne remplace par sa dose), et une provenance qui dit la vérité. */
  /* 📦 ft-v1174 — LE POIDS DU PAQUET TRAVERSE LE CALIBRAGE, et c'est LE cas de Michel. Sa
     ratatouille était **trouvée** par le code-barres mais sa fiche n'avait aucune valeur : elle
     part donc ici (ft-v1165), et l'objet produit d'Open Food Facts n'existe plus. Sans ce
     report, le produit qui a le PLUS besoin de son poids serait justement le seul à le perdre.
     ⛔ Et c'est bien le texte BRUT qu'on repasse, pas des grammes : `_offRemplirFormulaire`
     reste le seul endroit qui interprète (R2). */
  _offRemplirFormulaire({serving_quantity:0, quantity:_bcPaquetTxt, nutriments:{}}, _sidCal, 'etiquette-main', false, 'etiquette');
  _calOuvrir();   // on referme : le bloc quantité prend le relais juste au-dessus
  toast('Produit calibré ⚖️ — tape ta quantité','success');
}
// Lit les 4 macros telles qu'elles sont dans le formulaire À CET INSTANT (pour détecter, à
// l'enregistrement, si la personne les a retouchées après un remplissage automatique).
function _afLuFormulaire(){
  const g=id=>parseInt((document.getElementById(id)||{}).value)||0;
  return {kcal:g('af-kcal'),prot:g('af-prot'),carbs:g('af-carbs'),fat:g('af-fat')};
}
/* ═══════════ UN SEUL PROPRIÉTAIRE DE « COMBIEN J'EN AI PRIS ? » (ft-v1067) ═══════════
   Michel : *« que ce soit le code-barres, manuel, avec l'IA ou avec l'étiquette, il faut qu'il y
   ait une COHÉRENCE quand on change la dose, peu importe le produit — même s'il faut qu'on crée
   un algorithme exprès »*.

   ⭐⭐ L'ALGORITHME EXISTAIT DÉJÀ — QUATRE FOIS, ET C'EST BIEN LE PROBLÈME.
   `valeurs = base × (saisie / référence)`. **Un pour-100 g n'est pas un autre calcul : c'est CE
   calcul avec une référence de 100.** Quatre écritures de la même formule, sur deux écrans, avec
   des comportements qui ont divergé sans que personne ne le décide.

   ⛔⛔ CE QUI ÉTAIT MESURÉ AVANT CE CORRECTIF — le MÊME geste (vider le champ), 3 résultats :
     · `_bcApplyGrams` (code-barres, étiquette)  → **les 4 valeurs tombent à ZÉRO**
     · `_efApplyGrams` (modifier, pour-100 g)     → **zéro aussi, et le contrôle de cohérence ne
                                                    se rafraîchissait même pas**
     · `_afApplyProp`  (IA, phrase, poids déclaré)→ retour à la référence (corrigé en ft-v1061)
     · `_efApplyProp`  (modifier, proportion)     → **valeurs ORPHELINES** — le défaut de ft-v1061,
                                                    toujours vivant ici : 4ᵉ fois de la journée
                                                    qu'un correctif était posé d'un seul côté (R8).
   *Zéro est un mensonge (personne n'a mangé zéro), et une valeur orpheline en est un autre.*

   👉 **UNE SEULE RÈGLE, QUATRE ROUTES** : le champ vidé ramène à la RÉFÉRENCE — c'est-à-dire au
   seul nombre encore écrit à l'écran. Même arrondi, même lecture de la virgule (`numFR`), même
   rafraîchissement du contrôle de cohérence. R2 : la quantité a **un** propriétaire. */
function _qtyRescale(pre, base, ref, saisie, unite, absents){
  if(!(ref>0)) return null;
  const v=numFR(saisie);
  /* ⛔ Champ vidé ou illisible → facteur 1, donc les valeurs de la RÉFÉRENCE. Jamais 0. */
  /* 🥗 V2 (jalon 4) — LE CALCUL EST CELUI DU MOTEUR, ET DE PERSONNE D'AUTRE (consigne de Michel, 22/10).
     Cette fonction ne multiplie plus rien : elle donne au moteur la référence (« `base` vaut pour `ref` g ou
     ml ») et la quantité, puis affiche ce qu'il rend. ⛔ Une valeur absente de la référence s'affiche vide
     (« ? »), jamais 0 ; ⛔ une valeur corrigée à la main garde sa correction (CR-2). */
  const _u=(unite==='ml')?'ml':'g', _vals={};
  ['kcal','prot','carbs','fat'].forEach(c=>{ if(!(absents && absents.indexOf(c)>=0)) _vals[c]=(base||{})[c]; });
  const _r=(typeof NUT2==='object' && NUT2) ? NUT2.calcule(_n2Fiche(_vals, ref, _u), {val:(v>0? v : ref), unite:_u}) : {ok:false};
  _n2Afficher(pre, _r, (pre==='af')?_afCorr:((pre==='ef')?_efCorr:null));
  if(pre==='af') _afCalc=_r.ok?_r.valeurs:null; else if(pre==='ef') _efCalc=_r.ok?_r.valeurs:null;
  /* ⭐ Le contrôle de cohérence suit TOUJOURS : les macros viennent de changer, donc l'écart
     kcal/macros a pu apparaître ou disparaître. Il ne suivait que sur 2 routes sur 4. */
  const coh=(pre==='af')?_afCoherence:_efCoherence;
  if(typeof coh==='function') coh();
  /* ⛔⛔ ON REND LA QUANTITÉ **TAPÉE**, PAS LE REPLI — et la nuance est tout l'arbitrage de
     ft-v966, qu'un témoin a rattrapé ici. Les 4 VALEURS peuvent revenir à la référence : elles
     doivent bien correspondre à quelque chose, et « 100 g » est écrit juste au-dessus. Mais la
     ligne verte, elle, dit « pour **TES** n g » — annoncer un total pour une quantité que
     personne n'a tapée serait le voisinage muet retourné dans l'autre sens.
     👉 *Les valeurs se replient, la phrase se tait.* */
  return v>0? v : 0;
}
function _bcApplyGrams(){
  if(!_bcNutr)return;
  /* ⭐ UN POUR-100 G EST UNE RÉFÉRENCE DE 100 — même moteur que toutes les autres routes.
     D-103 : les portions de la dernière fois prises TELLES QUELLES (le champ dit « 49,9 », arrondi au dixième) se calculent sur
     la masse EXACTE que le moteur enregistrera (1,5 × 33,3 = 49,95 g) — sinon l'écran annonce des valeurs que la ligne n'aura
     pas (relecture adverse du 22/10 : 4 g de protéines à l'écran, 5 dans la ligne). */
  const s=(document.getElementById('af-bc-grams')||{}).value, P=_bcPortionPrise;
  const saisie=(P && _bcQtyOrigine==='proposee' && numFR(s)===P.masse) ? P.q.val*P.q.portion.poids : s;
  const g=_qtyRescale('af', {kcal:_bcNutr.kcal100,prot:_bcNutr.prot100,carbs:_bcNutr.carbs100,fat:_bcNutr.fat100},
                      100, saisie, _bcNutr.base, _bcNutr.absents);
  _bcMontrerTotal(g||0);
  _afMontrerCorr();
}
/* ⭐ CE QUE ÇA FAIT POUR TA QUANTITÉ (ft-v966) — Michel a lu « 88 g de protéines » sur la carte
   produit (titrée « Valeurs pour 100 g ») et a cru que c'était son apport. **L'app avait raison** :
   ses vrais chiffres étaient 117 kcal / 26 g, mais tout en bas de l'écran.
   ⛔ DEUX NOMBRES DE PROTÉINES SUR LE MÊME ÉCRAN, et rien ne disait lequel était le sien. *Aucun
   des deux n'est faux — c'est leur VOISINAGE MUET qui trompe*, ce qui est plus vicieux qu'une
   erreur : il n'y a rien à corriger, donc rien ne se signale.
   ⭐⭐ R2 — CETTE LIGNE NE CALCULE RIEN. Elle RELIT les champs que `_bcApplyGrams` vient d'écrire :
   deux calculs du même nombre finiraient par diverger, et on ne saurait plus lequel croire. */
/* ⚖️ « LA DERNIÈRE FOIS » : PROPOSÉ, JAMAIS IMPOSÉ (ft-v1051) — décision de Michel :
   *« oui c'est mieux comme ça, on donne le choix et pas imposer »*.
   ⛔ UN SEUL ENDROIT POSE LA PASTILLE, pour les DEUX chemins de reprise (« Mes aliments » et
   le journal) : sans ça, l'un des deux garderait le pré-remplissage et on aurait de nouveau
   deux comportements pour la même question (R2/R8 — le correctif posé d'un seul côté est le
   défaut le plus fréquent de ce fichier).
   ⚠️ ET LE CHEMIN DU SCAN NEUF NE CHANGE PAS, exprès : là, le champ à 100 g n'est pas une
   affirmation sur ce qu'on a mangé — les 4 valeurs affichées SONT les valeurs pour 100 g, la
   quantité et les chiffres se correspondent. Ce qui était faux, c'est de re-servir la quantité
   d'un REPAS passé comme si elle décrivait celui d'aujourd'hui (R30 : on ne modifie pas en
   silence une décision qu'on n'a pas prise). */
/* ⚖️⛔⛔ D'OÙ VIENT LE NOMBRE PRÉ-REMPLI DANS « Quantité » (ft-v1105)
   Michel, étiquette du pot à l'appui : « c'est cette prot là, toujours le même souci ».
   ⛔⛔ LE CHAMP SE REMPLIT AVEC LA PORTION DÉCLARÉE PAR LA SOURCE — `serving_quantity` côté
   fiche produit, `serving` côté photo d'étiquette — **pas la dosette qu'on a dans la main**.
   Le commentaire de `_bcProposerDerniere` le dit déjà en toutes lettres (« la portion du
   fabricant ») et **l'écran n'en disait rien**.
   ⭐ MESURÉ : une fiche annonçant une dosette de **40 g** produit **156 kcal et 35 g de
   protéines** sur un pot titré 88 g/100 g — des valeurs *parfaitement justes pour une portion
   que personne n'a mangée*. C'est exactement le couple de chiffres de sa capture.
   👉 ***Un nombre qui a l'air d'un fait alors que c'est l'hypothèse d'un tiers*** (R32/R33 :
   ce qui est repris garde d'où il vient).
   ⛔ ON NE RETIRE PAS LE PRÉ-REMPLISSAGE : sans lui on retombe à 100 g, ce qui est pire, et le
   chemin rapide disparaît. *On ne cache pas le nombre, on lui rend sa source.* C'est la même
   décision qu'en ft-v1051 — « on donne le choix et pas imposer » — prise alors pour la quantité
   de la DERNIÈRE FOIS, et pas pour celle-ci (R8, la jumelle).
   ⛔ UN SEUL PROPRIÉTAIRE (R2), qui AFFICHE et EFFACE : sinon une provenance orpheline resterait
   au-dessus d'un autre aliment — le défaut exact de ft-v1042, deux lignes plus haut. */
function _bcQsrc(serv, source){
  const qs=document.getElementById('af-bc-qsrc'); if(!qs) return;
  if(serv===null){ qs.style.display='none'; qs.innerHTML=''; return; }
  const src=source||'la fiche produit';
  /* ⚠️⚠️ « VÉRIFIE TA DOSETTE » DEVENAIT ABSURDE SUR UN BIG MAC (ft-v1114). Cette phrase a été
     écrite en ft-v1105 pour la poudre de protéine, où la dosette du pot et la portion de la
     fiche diffèrent vraiment. Recopiée telle quelle sur un produit de fast-food, elle demandait
     de vérifier à la dosette le poids d'un sandwich. 👉 *Un comportement copié d'un contexte à
     un autre peut devenir faux* (**R14**) — et il ne s'agit pas d'un détail de style : la
     phrase invitait à corriger un nombre qui, ici, est le bon.
     ⭐ La nuance qui décide : sur un produit de MARQUE, la portion publiée EST le produit
     entier — il n'y a rien à doser. On l'annonce comme un fait, et on laisse la porte ouverte
     (« si tu n'as pas tout mangé, mets ton poids ») sans réclamer de vérification. */
  const marque = /^(McDonald|Burger King|KFC|Quick|Domino|Subway)/i.test(src) || src==='son enseigne';
  /* ⚖️⛔⛔ CETTE PHRASE A CHANGÉ DE MÉTIER LE 10/09/2026, ET C'EST LE CŒUR DE L'OPTION A.
     Elle JUSTIFIAIT un nombre déjà inscrit (« 205 g est la portion déclarée par… ») ; le champ
     est désormais VIDE, donc elle POSE LA QUESTION. *Garder l'ancienne formulation à côté d'un
     champ vide aurait été le pire des deux mondes : un écran qui affirme là où il demande.*
     ⛔ Et le cas « aucune portion » ne dit plus « 100 g par défaut » — il n'y a plus de défaut,
     et annoncer un repli qui n'existe pas serait un mensonge d'écran (R24 : informer, pas décorer). */
  qs.innerHTML = (+serv>0)
    ? (marque
        ? '<b>Combien en as-tu mangé&nbsp;?</b> ' + src + ' publie une portion de <b>'+(+serv)+'&nbsp;g</b> — touche la pastille, ou tape ton poids.'
        : '<b>Combien en as-tu mangé&nbsp;?</b> ' + src + ' déclare une portion de <b>'+(+serv)+'&nbsp;g</b> — touche la pastille si ça correspond, sinon tape ton poids.')
    : '<b>Combien en as-tu mangé&nbsp;?</b> Aucune portion déclarée par '+src+' — tape ton poids en grammes.';
  qs.style.display='block';
}
/* ⚖️⛔⛔ LE DRAPEAU QUI MANQUAIT AU BLOC DU SCAN (10/09/2026) — décision de Michel, option A :
   *« Force Tracker peut proposer une quantité. Il ne doit jamais décider à ma place combien j'ai
   mangé. »*
   ⛔⛔ CE QUI SE PASSAIT, MESURÉ SUR TROIS VRAIS PRODUITS (Raynal 205 g · Thon 140 g ·
   Cassegrain 187,5 g) : on scanne, **on ne touche à rien**, on enregistre — et la ligne partait
   avec `q:205, u:'g'` ET les 4 macros calculées sur ces 205 g. *Une journée comptait 193 kcal que
   personne n'avait décidé de manger.*
   ⭐ LA VALEUR VENAIT DE `serving_quantity` (la portion du FABRICANT), et le **187,5** le prouve :
   aucun calcul de l'app ne produit une décimale — ce n'est pas « la boîte de 410 g / 2 ».
   ⛔⛔ ET C'ÉTAIT PIRE QUE « les produits qui déclarent une portion » : SANS portion déclarée,
   l'app écrivait quand même **`q:100`** — le `value="100"` du HTML, que personne n'a jamais choisi.
   ⭐⭐ LA CAUSE TIENT EN UNE LIGNE, ET CE N'EST PAS UNE IDÉE QUI MANQUAIT : `_provFood` demandait
   *« le bloc est-il visible ? »* et *« le champ contient-il un nombre ? »*, **jamais *« y a-t-il eu
   un geste ? »***. Or l'app possède DÉJÀ ce drapeau deux fois — `_afPoidsPose` et `_afPortionPose`.
   *Le bloc du scan était le seul des trois à ne pas savoir distinguer « rempli par la fiche » de
   « choisi par la personne ».* R8, la jumelle, pour la 10ᵉ fois recensée ici.
   ⭐ CELUI-CI EST LEUR COPIE EXACTE : seul un **clic sur une pastille** ou une **frappe dans le
   champ** peut le lever, et il retombe dès qu'on change d'aliment. */
let _bcQtyPose=false;
/* 🏷️ LA PASTILLE DE LA PORTION FABRICANT (option A) — jumelle mot pour mot de `_bcProposerPaquet`.
   ⛔ Elle ne vide pas le champ non plus : c'est `_offRemplirFormulaire` qui le laisse vide, et
   les trois pastilles cohabitent alors sans se voler la place (R2 : un seul videur). */
function _bcProposerPortion(q, src){
  const b=document.getElementById('af-bc-portion'); if(!b) return;
  const v=+q||0;
  if(!(v>0)){ b.style.display='none'; b.textContent=''; delete b.dataset.q; return; }
  b.dataset.q=String(v);
  b.textContent='⚖️ '+v+' '+_bcUnite()+' ('+(src||'portion fabricant')+')';
  b.style.display='inline-block';
}
function _bcReprendrePortion(){
  const b=document.getElementById('af-bc-portion'); if(!b) return;
  const q=parseFloat(b.dataset.q)||0; if(!(q>0)) return;
  const g=document.getElementById('af-bc-grams'); if(g) g.value=q;
  _bcPortionPrise=null;                   // D-103 : une autre pastille n'est pas « les portions de la dernière fois »
  _bcQtyPose=true; _bcQtyOrigine='proposee';   // ⭐ un clic EST un geste (sur une proposition)
  _bcApplyGrams();                        // R2 : le même calcul que la saisie à la main
  b.style.display='none';                 // proposition consommée — elle ne repropose pas
}
/* D-103 — la pastille « la dernière fois » d'une quantité en PORTIONS fiables : ce qu'elle propose (`_bcDernPortion`) et,
   une fois touchée, ce qui a été pris (`_bcPortionPrise`). ⛔ Mémoire de l'écran seulement : remise à zéro à chaque
   nouvel aliment (`_bcProposerDerniere` est appelée par chaque reprise, le scan neuf et l'oubli de l'aliment) et par les
   deux autres pastilles ; jamais écrite dans une ligne. */
/* (déclarées avec `_bcQtyOrigine`, en tête de fichier : lues par `_n2EntreeEcran`, écrites ici) */
function _bcProposerDerniere(q, portion){
  const b=document.getElementById('af-bc-last'); if(!b) return;
  const g=document.getElementById('af-bc-grams');
  _bcDernPortion=null; _bcPortionPrise=null;
  /* ⛔ q<=0 → ON CACHE SEULEMENT, on ne touche PAS au champ. C'est ce qui permet d'appeler
     cette fonction depuis le scan neuf (qui pose 100 g ou la portion du fabricant) sans effacer
     sa valeur. *Une fonction qui nettoie plus que son sujet finit par effacer celui d'un autre.* */
  if(!(+q>0)){ b.style.display='none'; b.textContent=''; delete b.dataset.q; return; }
  if(g) g.value='';                       // ⛔ rien de pré-rempli : la personne choisit
  /* La masse de portions se pose au dixième (« 187,5 », jamais « 99.89999999999999 ») — c'est elle qui va dans le champ. */
  const v=portion ? Math.round(+q*10)/10 : +q;
  if(portion) _bcDernPortion={q:portion, masse:v};
  b.dataset.q=String(v);
  b.textContent='↩ '+_n2QteTexte(portion || {val:v, unite:_bcUnite()}, true)+' (la dernière fois)';
  b.style.display='inline-block';
}
/* 📦 ft-v1174 — LA PASTILLE DU PAQUET. Jumelle de `_bcProposerDerniere`, à une différence près
   et elle est volontaire : ⛔ **celle-ci ne VIDE PAS le champ**. « La dernière fois » remplace
   une proposition par une autre ; le poids du paquet s'AJOUTE à ce qui est déjà là (la portion
   du fabricant, ou les 100 g par défaut) — *effacer le champ retirerait un repli valable pour le
   remplacer par une proposition qui n'a pas encore été acceptée*. */
function _bcProposerPaquet(){
  const b=document.getElementById('af-bc-paquet'); if(!b) return;
  /* 🥗 ⛔ Le poids du paquet est en GRAMMES : sur une fiche pour 100 ml, il n'est pas proposé (pas de conversion). */
  const g=(_bcUnite()==='g') ? (+_bcPaquetG||0) : 0;
  if(!(g>0)){ b.style.display='none'; b.textContent=''; delete b.dataset.q; return; }
  b.dataset.q=String(g);
  b.textContent='📦 '+g+' g (le paquet entier)';
  b.style.display='inline-block';
}
function _bcReprendrePaquet(){
  const b=document.getElementById('af-bc-paquet'); if(!b) return;
  const q=parseFloat(b.dataset.q)||0; if(!(q>0)) return;
  const g=document.getElementById('af-bc-grams'); if(g) g.value=q;
  _bcPortionPrise=null;                   // D-103 : une autre pastille n'est pas « les portions de la dernière fois »
  _bcQtyPose=true; _bcQtyOrigine='proposee';   // ⭐ un clic EST un geste (sur une proposition)
  _bcApplyGrams();                        // R2 : le même calcul que la saisie à la main
  b.style.display='none';                 // proposition consommée — elle ne repropose pas
}
function _bcReprendreDerniere(){
  const b=document.getElementById('af-bc-last'); if(!b) return;
  const q=parseFloat(b.dataset.q)||0; if(!(q>0)) return;
  const g=document.getElementById('af-bc-grams'); if(g) g.value=q;
  _bcPortionPrise=_bcDernPortion;         // D-103 : prise telle quelle, elle reste des portions (`_n2EntreeEcran` ①)
  _bcQtyPose=true; _bcQtyOrigine='proposee';   // ⭐ un clic EST un geste (sur une proposition)
  _bcApplyGrams();                        // R2 : le même calcul que la saisie à la main
  b.style.display='none';                 // proposition consommée — elle ne repropose pas
}
function _bcMontrerTotal(g){
  const el=document.getElementById('af-bc-total'); if(!el) return;
  /* 🥗 V2 : une valeur inconnue se dit « ? », jamais 0 ; l'unité est celle de la fiche (g ou ml). */
  const lu=id=>{const s=String((document.getElementById(id)||{}).value||'').trim(); return s===''?'?':(parseInt(s,10)||0);};
  if(!(g>0)){ el.style.display='none'; el.textContent=''; return; }
  /* D-103 : la quantité se dit par le formateur unique — « 450 g », ou « 3 portions (450 g) » si ce sont les portions de
     la dernière fois, prises telles quelles (ce que la ligne enregistrera). */
  const P=_bcPortionPrise, qte=(P && _bcQtyOrigine==='proposee' && Math.round(g*10)/10===P.masse) ? _n2QteTexte(P.q, true)
        : _n2QteTexte({val:Math.round(g*10)/10, unite:_bcUnite()});
  el.textContent='→ pour tes '+qte+' : '+lu('af-kcal')+' kcal · '
    +lu('af-prot')+' g de protéines · '+lu('af-carbs')+' g de glucides · '+lu('af-fat')+' g de lipides';
  el.style.display='block';
}
/* ═══ « TES REPAS HABITUELS » — UN APPUI, ZÉRO FORMULAIRE (18/08/2026) ═════════════════════
   Michel, en décrivant sa vraie journée : *« le matin je prends mon shaker de prot, je prends une
   banane ; le midi deux steaks hachés 5 %, 300 g de viande rouge, 200 g de riz et de la
   ratatouille ; le soir à peu près la même chose »*.
   ⭐ Quelqu'un qui mange ça tous les jours n'a pas besoin d'un formulaire à cinq champs, trois
   fois par jour. Il a besoin de **retrouver ce qu'il a déjà noté** et d'appuyer une fois.
   ⚠️ ET ÇA N'INVENTE AUCUNE DONNÉE : un « repas habituel » n'est pas déclaré, il est **observé**
   dans le journal — les aliments notés ensemble, le même jour, sur le même repas. Rien de neuf
   n'est stocké : ni liste à gérer, ni bouton « enregistrer ce repas » de plus.
   ⚠️ **AU MOINS DEUX FOIS** pour être proposé : une fois, c'est un repas ; deux fois, c'est une
   habitude. Proposer dès la première ferait de l'écran une liste de tout ce qu'on a mangé (R24).
   ⚠️ Michel a lui-même posé la limite de cette lecture : *« ça c'est moi qui le fais, les autres
   peut-être pas »*. D'où le repli silencieux — quelqu'un qui mange différemment chaque jour ne
   voit **rien du tout**, pas une section vide. */
function _repasHabituels(){
  const par={}, norm=n=>String(n||'').toLowerCase().trim();
  (S.foodLog||[]).forEach(e=>{
    if(!e||!e.date||!e.name)return;
    /* NV2-FIAB (24/10, décision de Michel) : la remise à zéro vide aussi les repas habituels — ils renaissent des repas notés
       ENSUITE — et un aliment masqué (« ✕ ») n'y entre plus. ⛔ Le journal, lui, ne bouge pas. */
    if(!_n2Propose(e, e.ts))return;
    const k=e.date+'|'+(e.meal||'');
    (par[k]=par[k]||[]).push(e);
  });
  const sigs={};
  Object.keys(par).forEach(k=>{
    const [date,meal]=k.split('|');
    const items=par[k];
    const sig=meal+'::'+items.map(e=>norm(e.name)).sort().join('+');
    const s=sigs[sig]=sigs[sig]||{sig,meal,n:0,dernier:'',items:null};
    s.n++;
    if(date>s.dernier){ s.dernier=date; s.items=items; }   // la version la plus RÉCENTE fait foi
  });
  const td=today();
  const vivants=Object.values(sigs)
    .filter(s=>s.n>=2 && s.dernier!==td && s.items && s.items.length);
  /* ⛔⛔ ON FUSIONNE LES VARIANTES DU MÊME REPAS (ft-v1062) — Michel, capture à l'appui :
     *« j'ai 2 fois la même prot »*. Son shaker est noté **6 fois en Collation 2** et **2 fois en
     Petit-déj** : deux signatures, donc deux lignes rigoureusement identiques à l'écran.
     ⚠️ **C'est une régression de ft-v1056, la mienne.** Tant que la carte APPLIQUAIT le moment,
     il faisait partie de l'identité de ce qu'on rejoue — deux lignes, deux résultats différents.
     Depuis que le moment **se demande au tap**, les deux lignes font exactement la même chose.
     *Un critère de regroupement qui survit à la disparition de son motif fabrique des doublons.*
     ⛔ ET LE COÛT N'EST PAS QUE VISUEL : la liste est bornée à 3, donc une variante en double
     **chasse une vraie autre habitude** de l'écran.
     ⭐ ON FILTRE AVANT DE FUSIONNER, ET C'EST CE QUI PRÉSERVE SON USAGE RÉEL : il prend ce même
     shaker le matin ET l'après-midi. Fusionner d'abord ferait disparaître l'habitude entière dès
     qu'il l'a noté une fois dans la journée — il perdrait le tap pour son 2ᵉ shaker. En filtrant
     variante par variante, celle de l'après-midi survit à celle du matin. */
  /* ⚠️ LE COMPTE (« noté X fois ») SE FAIT SUR **TOUTES** LES VARIANTES, y compris celles
     écartées parce que notées aujourd'hui — sinon il MENT. Mon propre témoin l'a attrapé :
     shaker noté 6 fois en Collation 2 et 3 fois en Petit-déj dont une ce matin, la variante du
     matin est écartée du choix… et son compte partait avec, affichant « noté 6 fois » pour
     quelque chose qui a été noté 9 fois. *Le filtre décide de ce qu'on PROPOSE, jamais de ce
     qu'on a COMPTÉ.* Idem pour le moment proposé : il décrit l'habitude entière. */
  const total={}, momentTot={};
  Object.values(sigs).forEach(s=>{
    const cle=s.sig.split('::')[1]||s.sig;
    total[cle]=(total[cle]||0)+s.n;
    (momentTot[cle]=momentTot[cle]||{})[s.meal]=((momentTot[cle]||{})[s.meal]||0)+s.n;
  });
  const parRepas={};
  vivants.forEach(s=>{
    const cle=s.sig.split('::')[1]||s.sig;      // la signature SANS le moment
    const g=parRepas[cle]=parRepas[cle]||{sig:cle,meal:'',n:total[cle]||s.n,dernier:'',items:null,_m:momentTot[cle]||{}};
    if(s.dernier>g.dernier){ g.dernier=s.dernier; g.items=s.items; }
  });
  /* ⭐ Le moment PROPOSÉ (celui entouré « d'habitude ») est le plus FRÉQUENT, pas le plus récent :
     c'est ce qui décrit son habitude, pas son dernier écart. Rien n'est appliqué sans son tap. */
  Object.values(parRepas).forEach(g=>{
    g.meal=Object.keys(g._m).sort((x,y)=>(g._m[y]-g._m[x])||x.localeCompare(y))[0]||'';
    delete g._m;
  });
  return Object.values(parRepas)
    .sort((a,b)=>(b.n-a.n)||b.dernier.localeCompare(a.dernier))
    .slice(0,3);
}
/* ⭐⭐ INCIDENT DU 23/10 — CE QUE LA CARTE D'UNE HABITUDE ANNONCE EST CE QUE SON « + » ÉCRIT : les totaux de ce qui sera re-noté,
   par le MÊME aperçu que « + Ajouter » (`_n2Apercu`) ; une valeur inconnue n'est jamais comptée 0 (le total se dit partiel) ;
   ce qui ne sera PAS re-noté se compte à part (« à vérifier », « à compléter »). Avant : la somme des valeurs enregistrées,
   un inconnu compté 0, et un aliment non ajouté compté quand même. */
function _habApercu(r, vf){
  const o={kcal:0, prot:0, nk:0, np:0, n:0, partiel:false, aVerifier:0, aCompleter:0};
  ((r && r.items) || []).forEach(e=>{
    const a=_n2Apercu(e, vf);
    if(!a.ok){ o.aCompleter++; return; }
    if(a.raison){ o.aVerifier++; return; }
    o.n++;
    const L=a.ligne;
    if(typeof L.kcal==='number'){ o.kcal+=L.kcal; o.nk++; } else o.partiel=true;
    if(typeof L.prot==='number'){ o.prot+=L.prot; o.np++; } else o.partiel=true;
  });
  return o;
}
/* 🛃⭐ ft-v1205 — ÉTAPE 5, LA DOUANE DU JOURNAL ALIMENTAIRE : UN SEUL POINT D'OBSERVATION,
   POSÉ JUSTE AVANT L'ÉCRITURE FINALE DANS `S.foodLog`.

   Feu vert de Michel après validation du hub : *« créer un point unique de contrôle juste avant
   l'écriture finale dans `S.foodLog`, afin que toutes les lignes qui vont réellement être
   enregistrées puissent être observées avec les mêmes règles »*.

   ⛔⛔ PREMIÈRE VERSION = OBSERVATION UNIQUEMENT, ET C'EST UNE CONSIGNE, PAS UNE PRUDENCE :
   *« je ne veux pas encore de correction automatique ni de blocage utilisateur »*.
   `OK` → écriture normale · `WARN` → écriture normale · **`INVALID` → écriture normale aussi**.
   ⭐ *« Le but est d'abord de MESURER ce qui sortirait rouge avant de décider quelles règles
   deviennent réellement bloquantes. »* Rendre une règle bloquante demande un feu vert séparé.

   ⛔⛔ CE QU'ELLE NE FAIT PAS, ET CHAQUE POINT EST FIGÉ PAR UN TÉMOIN : elle ne corrige pas `q`,
   ne choisit pas d'unité, ne convertit pas une portion en grammes, ne crée ni ne modifie un
   `per100`, ne tranche pas entre les calories et les macros, ne devine pas un poids de portion,
   ne touche pas à la provenance, ne normalise rien en silence, n'écrit pas dans `S.foodLog`,
   n'affiche aucun `toast`, ne touche ni au hub `_afPreparerEcran` ni aux propriétaires de 1b/3.
   ⭐ **Elle LIT la forme finale. Elle ne la reconstruit pas** — sinon elle deviendrait un second
   hub, et le calcul existerait à deux endroits (R2).

   ⚠️ LES RÈGLES N'ONT PAS ÉTÉ RECOPIÉES D'UNE LISTE, ELLES ONT ÉTÉ MESURÉES.
   Michel : *« ne transforme pas automatiquement cette liste en règles ; mesure d'abord ce qui
   existe réellement dans les données »*. Les 21 ci-dessous ont été passées sur les **29 lignes
   réellement écrites** par les 4 écrivains sur 8 formes réelles, AVANT d'être écrites ici — et
   deux candidates ont été jetées à la mesure : *« une portion sans étiquette »* (ce n'est pas une
   incohérence, juste un nom absent) et un seuil énergétique purement relatif, qui mordait sur un
   café à 2 kcal. Le seuil retenu est **relatif ET absolu**.

   ⛔ LE CAS QUE MICHEL A NOMMÉ RESTE UN AVERTISSEMENT : *« une incohérence énergétique comme
   48 kcal/100 g avec des macros incompatibles doit rester un WARN tant qu'aucune règle produit
   n'a décidé quelle source a raison »*. La douane dit qu'il y a désaccord ; elle ne dit pas qui a
   raison, et elle ne choisit pas.

   ⚠️ ET ELLE DISTINGUE TROIS CHOSES QUE LE CODE CONFOND SOUVENT (consigne de Michel) :
   une valeur **absente** (`undefined`/`null`), un **0 légitime** (l'eau fait 0 kcal, et c'est
   vrai), et une valeur **invalide** (`NaN`, `Infinity`, un négatif). Seule la troisième est
   structurelle ; le 0 n'est jamais une erreur en soi. */
const DOUANE_V = 1;
/* Le catalogue des noms de règles, rempli par `dit()` au premier appel — jamais écrit à la main. */
const DOUANE_REGLES = [];
function _douaneLigne(ligne, ecrivain){
  const l = ligne || {};
  const fini = x => (typeof x === 'number' && isFinite(x));
  const pos  = x => fini(x) && x > 0;
  const MACROS = ['kcal','prot','carbs','fat'];
  const regles = [];
  /* ⭐ `dit` RENSEIGNE AUSSI LE CATALOGUE (ft-v1206) : le rapport d'observation a besoin de
     savoir quelles règles n'ont JAMAIS mordu, et recopier leur liste ailleurs l'aurait fait
     diverger le jour où quelqu'un en ajoute une (R2). Ici, elle se remplit toute seule au
     premier appel — toutes les règles sont évaluées à chaque fois, seul leur booléen diffère. */
  const dit = (nom, grave, vrai) => {
    if(DOUANE_REGLES.indexOf(nom) < 0) DOUANE_REGLES.push(nom);
    if(vrai) regles.push({r:nom, g:grave});
  };

  /* ── ① STRUCTURE : la ligne ne peut pas être interprétée du tout ────────────────────── */
  dit('nom_absent',        'INVALID', !(typeof l.name === 'string' && l.name.trim().length > 0));
  dit('date_absente',      'INVALID', !(typeof l.date === 'string' && l.date.length > 0));
  dit('repas_absent',      'INVALID', !(typeof l.meal === 'string' && l.meal.length > 0));
  dit('horodatage_absent', 'INVALID', !pos(+l.ts));
  /* ⚠️ `undefined` n'est PAS invalide ici : une macro absente est une macro absente. Ce qui est
     invalide, c'est une macro PRÉSENTE et non lisible (NaN, Infinity, chaîne). */
  dit('macro_non_finie',   'INVALID', MACROS.some(k => l[k] !== undefined && l[k] !== null && !fini(l[k])));
  dit('macro_negative',    'INVALID', MACROS.some(k => fini(l[k]) && l[k] < 0));
  dit('quantite_non_finie','INVALID', l.q !== undefined && l.q !== null && !fini(l.q));
  dit('quantite_negative', 'INVALID', fini(l.q) && l.q < 0);
  dit('per100_non_fini',   'INVALID', !!l.per100 && MACROS.some(k =>
        l.per100[k] !== undefined && l.per100[k] !== null && !fini(l.per100[k])));

  /* ── ② COHÉRENCE : la ligne s'interprète, mais quelque chose ne va pas ensemble ─────── */
  dit('unite_sans_quantite', 'WARN', !!l.u && !pos(+l.q));
  dit('quantite_sans_unite', 'WARN', pos(+l.q) && !l.u);
  dit('unite_inconnue',      'WARN', !!l.u && ['g','ml','portion'].indexOf(l.u) < 0);
  /* ⚠️ `ml` n'est PAS invalide — l'app l'enregistre vraiment aujourd'hui. Il est seulement
     inexploitable pour remettre une quantité : sans densité, un volume ne dit pas ce que
     l'aliment PÈSE, et on n'invente pas une densité (R29). */
  dit('unite_non_reprenable','WARN', l.u === 'ml');
  dit('portion_sans_poids',  'WARN', l.u === 'portion' && !pos(+l.portionWeightG));
  dit('grammes_sans_per100', 'WARN', l.u === 'g' && pos(+l.q) && !l.per100);
  /* ⛔ « aucune valeur » ≠ « des zéros » : l'eau à 0 kcal est légitime. La règle dit seulement
     qu'AUCUNE des quatre n'est strictement positive — mesuré, c'est exactement ce que l'écran
     d'ajout refuse déjà de sa propre initiative, pendant que les trois autres écrivains
     l'acceptent. La douane ne tranche pas ce désaccord, elle le rend visible. */
  dit('aucune_valeur',       'WARN', !MACROS.some(k => pos(+l[k])));
  dit('tracabilite_absente', 'WARN', l.v === undefined || l.saisie === undefined);
  dit('provenance_orpheline','WARN', !!l.sourceId && !l.origine);

  /* ── ③ ARITHMÉTIQUE : deux nombres de la même ligne se contredisent ─────────────────── */
  /* Seuil RELATIF ET ABSOLU. Le relatif seul mord sur les petites valeurs (un café à 2 kcal,
     une macro arrondie à l'entier par l'écran d'édition) ; l'absolu seul rate les gros écarts
     proportionnels. Mesuré : ce couple ne mord que sur le cas volontairement incohérent. */
  const ecarte = (a, b) => { const d = Math.abs(a - b); return b > 0 && d >= 25 && d / b > 0.30; };
  const _k = +l.kcal || 0, _p = +l.prot || 0, _c = +l.carbs || 0, _f = +l.fat || 0;
  dit('energie_incoherente', 'WARN',
      _k > 0 && (_p > 0 || _c > 0 || _f > 0) && ecarte(_k, 4*_p + 4*_c + 9*_f));
  dit('portion_masse_incoherente', 'WARN',
      l.u === 'portion' && pos(+l.q) && pos(+l.portionWeightG) && !!l.per100 && _k > 0 &&
      ecarte(_k, (+l.per100.kcal || 0) * (+l.q) * (+l.portionWeightG) / 100));
  dit('per100_incoherent_avec_ligne', 'WARN',
      l.u === 'g' && pos(+l.q) && !!l.per100 && _k > 0 &&
      ecarte(_k, (+l.per100.kcal || 0) * (+l.q) / 100));

  const etat = regles.some(x => x.g === 'INVALID') ? 'INVALID'
             : regles.length ? 'WARN' : 'OK';
  const res = { v: DOUANE_V, etat: etat, regles: regles.map(x => x.r),
                ecrivain: String(ecrivain || '?') };
  /* ⛔ ON NE GARDE QUE DE LA STRUCTURE : ni la ligne, ni son nom, ni ses valeurs. La douane
     observe la FORME, elle ne collecte pas ce que la personne mange (Constitution P3 · R36 :
     ce qui décrit la personne reste chez elle).
     ⭐ ft-v1206 : les 50 derniers verdicts en mémoire sont devenus des COMPTEURS AGRÉGÉS, pour
     que l'observation survive au redémarrage de l'app — une liste volatile ne pouvait rien dire
     d'un usage réel sur plusieurs jours. La liste et les compteurs auraient été deux mémoires du
     même fait (R2) : il n'en reste qu'une. */
  try{ _douaneCompter(res, l); }catch(e){}
  return res;
}
/* 📊⭐ ft-v1206 — ÉTAPE 6 : L'OBSERVATION RÉELLE, ET ELLE NE GARDE QUE DE LA STRUCTURE.

   Michel valide le mode observation et demande de le faire tourner pour de vrai :
   *« faire tourner `_douaneLigne(...)` sur les vraies lignes réellement produites par
   l'application et obtenir un rapport agrégé des WARN / INVALID rencontrés en usage réel,
   SANS STOCKER le contenu des repas ni les valeurs nutritionnelles personnelles »*.

   ⛔⛔ RIEN NE CHANGE À LA DOUANE. Les 21 règles sont intactes, aucune ne devient bloquante,
   aucune ligne n'est corrigée. Ce bloc ne fait que COMPTER ce que la douane a déjà dit.

   ⭐⭐ CE QUI EST GARDÉ — et la liste est fermée, pas « à peu près » :
     · l'ÉCRIVAIN (4 valeurs possibles, du vocabulaire fixe)
     · le VERDICT (OK / WARN / INVALID)
     · les NOMS des règles qui ont mordu (vocabulaire fixe, 21 valeurs)
     · la FORME (`grammes` · `portion` · `ml` · `sans_quantite` · `autre`)
     · un booléen « la ligne portait-elle un identifiant de source » — le BOOLÉEN, jamais l'id
     · des COMPTEURS
   ⛔⛔ CE QUI N'EST JAMAIS GARDÉ : le nom de l'aliment · la quantité réelle · les calories ·
   les protéines · les glucides · les lipides · un commentaire · une description de repas ·
   l'identifiant source · la date d'un repas. **Rien qui permette de reconstruire ce que la
   personne a mangé.**

   👉 C'est **R36** appliqué à notre propre diagnostic : *ce qui décrit LE MONDE se compte, ce
   qui décrit LA PERSONNE reste chez elle* (Constitution **P3**).

   ⛔ ET LE CARNET VIT DANS SA PROPRE CLÉ, HORS DE `S` : il n'est donc dans aucune sauvegarde,
   aucune synchronisation cloud, aucun export. Rien ne sort du téléphone. Un témoin le vérifie
   en conduisant les vrais écrivains avec un CANARI (un nom et des valeurs reconnaissables) puis
   en cherchant ce canari dans ce qui a été stocké — *une promesse de confidentialité qu'aucun
   test ne peut faire rougir n'est qu'une intention.* */
const DOUANE_OBS_CLE = 'ft4_douane_obs';
const DOUANE_OBS_V = 1;
const DOUANE_COMBOS_MAX = 40;   /* borne dure : le carnet ne peut pas grossir sans fin */
function _douaneCarnet(){
  try{
    const brut = localStorage.getItem(DOUANE_OBS_CLE);
    const o = brut ? JSON.parse(brut) : null;
    if(o && o.v === DOUANE_OBS_V) return o;
  }catch(e){}
  return { v: DOUANE_OBS_V, depuis: null, maj: null, n: 0,
           etats: { OK:0, WARN:0, INVALID:0 }, ecrivains: {}, regles: {}, combos: {},
           catalogue: [] };
}
/* ⚠️ LA FORME EST DÉDUITE DE `u` ET `q` SEULS — jamais du nom, jamais des valeurs.
   Elle répond à *« de quelle façon la quantité est-elle exprimée ? »*, pas à *« qu'est-ce que
   c'était ? »*. C'est précisément la frontière que Michel a tracée. */
function _douaneForme(l){
  const q = +(l && l.q), u = (l && l.u) || '';
  if(!(q > 0)) return 'sans_quantite';
  if(u === 'g') return 'grammes';
  if(u === 'portion') return 'portion';
  if(u === 'ml') return 'ml';
  return 'autre';
}
function _douaneCompter(res, ligne){
  let c;
  try{ c = _douaneCarnet(); }catch(e){ return; }
  /* le jour, pas l'heure : savoir « depuis quand on observe » n'exige pas de savoir à quelle
     heure la personne mange (R36 — la granularité fait partie de la donnée). */
  const jour = (new Date()).toISOString().slice(0, 10);
  if(!c.depuis) c.depuis = jour;
  c.maj = jour;
  c.n++;
  if(c.etats[res.etat] === undefined) c.etats[res.etat] = 0;
  c.etats[res.etat]++;
  const e = String(res.ecrivain || '?').slice(0, 24);
  const E = c.ecrivains[e] || (c.ecrivains[e] = { n:0, OK:0, WARN:0, INVALID:0,
                                                  formes:{}, avecSource:0, sansSource:0 });
  E.n++; if(E[res.etat] === undefined) E[res.etat] = 0; E[res.etat]++;
  const f = _douaneForme(ligne);
  E.formes[f] = (E.formes[f] || 0) + 1;
  /* ⛔ LE BOOLÉEN, PAS L'IDENTIFIANT. Il sert à suivre la divergence mesurée en ft-v1205
     (`rejouerRepas` perd `sourceId` là où `quickAddFood` le garde) sans jamais permettre de
     retrouver l'aliment. */
  if(ligne && ligne.sourceId) E.avecSource++; else E.sansSource++;
  (res.regles || []).forEach(r => { c.regles[r] = (c.regles[r] || 0) + 1; });
  if((res.regles || []).length){
    const k = res.regles.slice().sort().join('+');
    if(c.combos[k] !== undefined) c.combos[k]++;
    else if(Object.keys(c.combos).length < DOUANE_COMBOS_MAX) c.combos[k] = 1;
    else c.combos['(autres)'] = (c.combos['(autres)'] || 0) + 1;
  }
  /* le catalogue est du vocabulaire fixe (21 noms de règles), pas une donnée de repas */
  c.catalogue = (typeof DOUANE_REGLES !== 'undefined') ? DOUANE_REGLES.slice() : [];
  try{ localStorage.setItem(DOUANE_OBS_CLE, JSON.stringify(c)); }catch(e){}
}
/* 📋 LE RAPPORT — du texte, lisible, et construit UNIQUEMENT depuis les compteurs.
   ⭐ Il est écrit pour répondre aux trois questions produit de Michel, et il les pose
   explicitement au lieu d'y répondre à sa place :
     ① quelles règles ne mordent JAMAIS sur de vraies lignes ?
     ② lesquelles signalent du réel mais doivent RESTER des avertissements ?
     ③ lesquelles pourraient devenir bloquantes sans casser un usage légitime ?
   ⛔ Aucune de ces trois questions n'est tranchée ici : le rapport donne les chiffres. */
function _douaneRapport(){
  const c = _douaneCarnet();
  const L = [];
  const pct = (x) => c.n ? ' (' + Math.round(x * 100 / c.n) + ' %)' : '';
  L.push('DOUANE — OBSERVATION RÉELLE (aucun blocage, aucune correction)');
  if(!c.n) return L.concat(['', 'Aucune ligne observée pour l\'instant.',
                            'Le compteur démarre au prochain aliment enregistré.']).join('\n');
  L.push('Du ' + c.depuis + ' au ' + c.maj + ' — ' + c.n + ' ligne' + (c.n > 1 ? 's' : '') + ' observée' + (c.n > 1 ? 's' : ''));
  L.push('');
  L.push('VERDICTS');
  ['OK','WARN','INVALID'].forEach(k => L.push('  ' + k.padEnd(8) + String(c.etats[k] || 0).padStart(5) + pct(c.etats[k] || 0)));
  L.push('');
  L.push('PAR ÉCRIVAIN');
  Object.keys(c.ecrivains).sort().forEach(k => {
    const E = c.ecrivains[k];
    L.push('  ' + k);
    L.push('      ' + E.n + ' ligne(s) — OK ' + (E.OK||0) + ' · WARN ' + (E.WARN||0) + ' · INVALID ' + (E.INVALID||0));
    const fs = Object.keys(E.formes).sort().map(f => f + ' ' + E.formes[f]).join(' · ');
    if(fs) L.push('      formes : ' + fs);
    L.push('      identifiant de source : ' + E.avecSource + ' avec · ' + E.sansSource + ' sans');
  });
  L.push('');
  L.push('RÈGLES QUI ONT MORDU');
  const vues = Object.keys(c.regles).sort((a,b) => c.regles[b] - c.regles[a]);
  if(!vues.length) L.push('  aucune — toutes les lignes observées sont sorties OK');
  vues.forEach(r => L.push('  ' + String(c.regles[r]).padStart(5) + '  ' + r + pct(c.regles[r])));
  L.push('');
  L.push('RÈGLES QUI N\'ONT JAMAIS MORDU  (question ① : purement théoriques ?)');
  /* ⭐ LE CATALOGUE DES 21 RÈGLES N'EST PAS RECOPIÉ ICI : il est RENSEIGNÉ par `dit()` au premier
     appel de la douane, puis rangé dans le carnet. Une règle ajoutée, retirée ou renommée suit
     donc toute seule — *une liste recopiée aurait divergé le jour où quelqu'un touche aux règles*
     (R2). Et comme il est rangé avec les compteurs, il survit au redémarrage de l'app. */
  const jamais = (c.catalogue || []).filter(r => !c.regles[r]);
  if(!jamais.length) L.push('  aucune — les ' + (c.catalogue||[]).length +
                            ' règles ont toutes mordu au moins une fois');
  jamais.forEach(r => L.push('  ' + r));
  L.push('');
  L.push('COMBINAISONS LES PLUS FRÉQUENTES');
  const cb = Object.keys(c.combos).sort((a,b) => c.combos[b] - c.combos[a]).slice(0, 10);
  if(!cb.length) L.push('  aucune');
  cb.forEach(k => L.push('  ' + String(c.combos[k]).padStart(5) + '  ' + k));
  L.push('');
  L.push('À DÉCIDER (questions ② et ③) — ce rapport donne les chiffres, pas la décision :');
  L.push('  ② une règle fréquente sur un usage LÉGITIME doit rester un avertissement ;');
  L.push('  ③ une règle rare, ou qui ne mord que sur des lignes vraiment cassées,');
  L.push('     pourrait devenir bloquante sans gêner personne.');
  L.push('  ⛔ Aucune règle n\'est bloquante aujourd\'hui, et aucune ne le deviendra sans');
  L.push('     un feu vert explicite.');
  L.push('');
  L.push('CE QUI N\'EST PAS DANS CE RAPPORT, PAR CONSTRUCTION : aucun nom d\'aliment, aucune');
  L.push('quantité réelle, aucune calorie, aucune macro, aucun identifiant de source, aucune');
  L.push('date de repas. Le carnet ne quitte pas le téléphone.');
  return L.join('\n');
}
/* 📊 L'AFFICHAGE DU RAPPORT — Profil → Admin. Il n'y a pas d'autre façon pour Michel de LIRE
   ce que la douane observe sur son propre téléphone : le carnet ne sort pas de l'appareil, donc
   aucun outil d'ici ne peut le lire. *Une mesure qu'on ne peut pas consulter n'existe pas* —
   c'est la leçon du Google Sheet (ft-v715) et des 4 sondes de diagnostic (ft-v716).
   ⛔ Lecture seule : ce bouton n'écrit rien, ne corrige rien, ne bloque rien. */
/* ═══ 🍽️ MESURE DES CANDIDATS « HABITUDE » — LECTURE SEULE (17/09/2026) ═══
 * ⛔⛔ POURQUOI CET OUTIL EXISTE PLUTÔT QU'UN SEUIL ÉCRIT DIRECTEMENT DANS LE CODE : la règle
 * actuelle est `s.n >= 2`, sans horizon ni dénominateur. Pour la remplacer, il faut savoir à
 * quoi ressemblent les vraies données — et elles sont dans le localStorage de Michel, que le
 * conteneur ne peut pas lire. *Un seuil inventé sur une intuition serait exactement la faute
 * qu'on reproche à la règle actuelle.*
 *
 * ⛔ IL N'ÉCRIT RIEN, N'ENVOIE RIEN, ET NE MONTRE AUCUN SECRET. Il ne recopie pas le journal :
 * il rend des AGRÉGATS par repas répété. Aucun jeton, aucun code perso, aucune adresse.
 *
 * ⭐ LA MESURE QUI MANQUE LE PLUS, ET C'EST ELLE QUI TRANCHERA : les JOURS DISTINCTS et les
 * SEMAINES distinctes. Trois pizzas sur deux jours et huit shakers sur huit jours ont le même
 * ordre de grandeur en compteur brut, et n'ont rien à voir comme comportement.
 * ⭐ ET LE DÉNOMINATEUR : les jours réellement RENSEIGNÉS, pas les jours du calendrier — sinon
 * quelqu'un qui note une semaine sur deux voit toutes ses habitudes diluées par son propre
 * silence (§ 8 de la demande, test H8).
 */
function _mesureHabitudes(){
  const par = {}, norm = n => String(n||'').toLowerCase().trim();
  const joursNotes = {};
  (S.foodLog||[]).forEach(e=>{
    if(!e || !e.date || !e.name) return;
    joursNotes[e.date] = 1;
    const k = e.date + '|' + (e.meal||'');
    (par[k] = par[k] || []).push(e);
  });
  /* la signature SANS le moment : c'est le repas, pas l'heure à laquelle il a été pris */
  const sigs = {};
  Object.keys(par).forEach(k=>{
    const date = k.split('|')[0];
    const sig = par[k].map(e=>norm(e.name)).sort().join(' + ');
    const s = sigs[sig] = sigs[sig] || {sig:sig, n:0, jours:{}, semaines:{}, dates:[]};
    s.n++; s.jours[date] = 1; s.dates.push(date);
    /* semaine ISO approchée : le lundi de la semaine de cette date. Suffisant pour compter
       des semaines DISTINCTES, et ça évite d'embarquer un calcul ISO complet pour ça. */
    const d = new Date(date + 'T12:00:00');
    const lundi = new Date(d); lundi.setDate(d.getDate() - ((d.getDay()+6)%7));
    s.semaines[lundi.toISOString().slice(0,10)] = 1;
  });
  const auj = (typeof today==='function') ? today() : new Date().toISOString().slice(0,10);
  const ilYA = n => new Date(new Date(auj+'T12:00:00').getTime() - n*864e5).toISOString().slice(0,10);
  const b14 = ilYA(14), b28 = ilYA(28), b56 = ilYA(56);
  const notesDans = b => Object.keys(joursNotes).filter(d=>d >= b).length;
  const out = Object.values(sigs).map(s=>{
    const jours = Object.keys(s.jours).sort();
    return {
      repas: s.sig,
      total: s.n,
      joursDistincts: jours.length,
      semainesDistinctes: Object.keys(s.semaines).length,
      premiere: jours[0] || '',
      derniere: jours[jours.length-1] || '',
      sur14: s.dates.filter(d=>d >= b14).length,
      sur28: s.dates.filter(d=>d >= b28).length,
      sur56: s.dates.filter(d=>d >= b56).length,
    };
  }).filter(x=>x.total >= 2)
    .sort((a,b)=>(b.joursDistincts-a.joursDistincts) || (b.total-a.total));
  return {
    candidats: out,
    joursRenseignes: { total: Object.keys(joursNotes).length,
                       sur14: notesDans(b14), sur28: notesDans(b28), sur56: notesDans(b56) },
    aujourdhui: auj,
  };
}

function loadHabitudesAdmin(){
  const el = document.getElementById('admin-habitudes'); if(!el) return;
  const m = _mesureHabitudes();
  if(!m.candidats.length){
    el.innerHTML = '<div style="font-size:12.5px;color:var(--t2);">Aucun repas noté au moins deux fois : rien à mesurer pour l\'instant.</div>';
    return;
  }
  const j = m.joursRenseignes;
  const lgn = c => '<tr>'
    + '<td style="padding:3px 5px;color:var(--t1);">' + (typeof _escNote==='function'?_escNote(c.repas):c.repas).slice(0,46) + '</td>'
    + '<td style="padding:3px 5px;text-align:right;font-weight:700;">' + c.total + '</td>'
    + '<td style="padding:3px 5px;text-align:right;font-weight:700;color:var(--green);">' + c.joursDistincts + '</td>'
    + '<td style="padding:3px 5px;text-align:right;">' + c.semainesDistinctes + '</td>'
    + '<td style="padding:3px 5px;text-align:right;">' + c.sur14 + '</td>'
    + '<td style="padding:3px 5px;text-align:right;">' + c.sur28 + '</td>'
    + '<td style="padding:3px 5px;text-align:right;">' + c.sur56 + '</td>'
    + '<td style="padding:3px 5px;color:var(--t3);white-space:nowrap;">' + c.premiere + ' → ' + c.derniere + '</td>'
    + '</tr>';
  el.innerHTML =
      '<div style="font-size:12px;color:var(--t2);margin-bottom:6px;line-height:1.5;">'
    + 'Jours alimentaires <strong>renseignés</strong> : <strong>' + j.total + '</strong> en tout · '
    + j.sur14 + ' sur 14 j · ' + j.sur28 + ' sur 28 j · ' + j.sur56 + ' sur 56 j.<br/>'
    + '<span style="color:var(--t3);">C\'est le dénominateur : un aliment vu 8 fois sur ' + j.sur28
    + ' jours notés n\'a pas le même sens que 8 fois sur 28.</span></div>'
    + '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:11.5px;">'
    + '<tr style="color:var(--t3);text-align:left;">'
    + '<th style="padding:3px 5px;">repas</th><th style="padding:3px 5px;text-align:right;">tot</th>'
    + '<th style="padding:3px 5px;text-align:right;">jours</th><th style="padding:3px 5px;text-align:right;">sem.</th>'
    + '<th style="padding:3px 5px;text-align:right;">14j</th><th style="padding:3px 5px;text-align:right;">28j</th>'
    + '<th style="padding:3px 5px;text-align:right;">56j</th><th style="padding:3px 5px;">période</th></tr>'
    + m.candidats.slice(0,25).map(lgn).join('')
    + '</table></div>'
    + '<div style="font-size:11px;color:var(--t3);margin-top:6px;line-height:1.5;">'
    + 'Trié par <strong>jours distincts</strong> — pas par total, justement parce que c\'est le '
    + 'total seul qui fait entrer un repas occasionnel aujourd\'hui.</div>';
}

function loadDouaneAdmin(){
  const el = document.getElementById('admin-douane'); if(!el) return;
  let txt = '';
  try{ txt = _douaneRapport(); }catch(e){ txt = 'Rapport indisponible : ' + (e && e.message || e); }
  el.innerHTML = '<pre id="douane-rapport" style="white-space:pre-wrap;word-break:break-word;'
    + 'font-size:11.5px;line-height:1.5;color:var(--t2);background:var(--bg3);border-radius:8px;'
    + 'padding:10px 12px;margin:0;font-family:\'SF Mono\',ui-monospace,monospace;"></pre>'
    + '<div style="display:flex;gap:8px;margin-top:8px;">'
    + '<button class="btn btn-bg2" onclick="_douaneCopier()" style="flex:1;padding:10px;font-size:13px;">📋 Copier</button>'
    + '<button class="btn btn-bg2" onclick="_douaneVider()" style="flex:1;padding:10px;font-size:13px;color:var(--red);">↺ Repartir de zéro</button>'
    + '</div>';
  document.getElementById('douane-rapport').textContent = txt;   /* textContent : rien n'est interprété */
}
function _douaneCopier(){
  const p = document.getElementById('douane-rapport'); if(!p) return;
  try{ navigator.clipboard.writeText(p.textContent||''); toast('Rapport copié 📋','success'); }
  catch(e){ toast('Copie impossible sur ce navigateur','error'); }
}
function _douaneVider(){
  showConfirm('Repartir de zéro ?',
    'Les compteurs d\'observation sont remis à zéro. ⛔ Ton journal alimentaire n\'est pas touché : '
    + 'ce carnet ne contient que des compteurs, aucun aliment.',
    () => { _douaneRemiseAZero(); loadDouaneAdmin(); toast('Compteurs remis à zéro','success'); },
    'Remettre à zéro');
}
function _douaneRemiseAZero(){
  try{ localStorage.removeItem(DOUANE_OBS_CLE); }catch(e){}
}
/* Rejoue un repas : ses aliments sont ajoutés à AUJOURD'HUI, sur le même moment de la journée.
   ⚠️ La provenance dit « reprise » (brique 0) — ce n'est ni une mesure fraîche ni une saisie
   manuelle, et l'écrire évite qu'un chiffre repris passe un jour pour une mesure. */
/* ⏰ LE MOMENT DE LA JOURNÉE SE DEMANDE, IL NE SE DEVINE PLUS (ft-v1052)
   Michel, capture à l'appui : *« il y a les favoris c'est bien, mais il catégorise direct en
   collation ou dîner ou peu importe. C'est un bon principe, mais on doit donner le choix : on
   clique sur le favori et on demande à quel moment de la journée. »*
   ⛔ CE QUI ÉTAIT FAUX N'EST PAS LA SUGGESTION, C'EST QU'ELLE S'APPLIQUE SANS ÊTRE VALIDÉE.
   Un repas habituel est OBSERVÉ (les mêmes aliments notés ensemble deux fois) — donc le moment
   observé est un bon PARI, pas un fait sur aujourd'hui. Le même shaker peut être un petit-déj
   un jour et une collation le lendemain. *L'app propose ce qu'elle a vu, la personne tranche*
   (R29 — quand l'erreur touche la personne, on demande).
   ⭐ R13 : `meal` est un argument OPTIONNEL, comme `refTs` en ft-v1017. Sans lui, le
   comportement d'origine est intact — donc aucun appelant existant ne change de sens. */
/* ═══ NUT-REF-HIST-02 (30/10/2026, arbitrage CTO) — « TES REPAS HABITUELS » : TOUT OU RIEN, ET UN CHOIX EXPLICITE ═══
   Avant : chaque aliment était re-noté l'un après l'autre ; un aliment bloqué (ancienne fiche non vérifiée, suspecte, ou sans quantité) était laissé de côté et
   les autres AJOUTÉS — un repas partiel que personne n'avait demandé, et, sur une panne technique entre deux aliments, des lignes déjà poussées.
   Maintenant, trois temps :
     ① PRÉPARER, en lecture seule (`_n2Apercu`, pur : il n'écrit rien, ne compte rien à la douane, ne touche pas au journal) ;
     ② si tout est admissible → ÉCRIRE ; sinon AUCUNE ÉCRITURE : un panneau pose le choix (réparer · ajouter seulement les admissibles · annuler) ;
     ③ ÉCRIRE par `_n2Reajouter` sur un GROUPE : il re-prépare chaque aliment (un état qui a changé depuis l'écran se voit), puis remet l'ensemble à l'écrivain
        unique en UN SEUL appel — validation intégrale d'abord, douane ensuite, une seule insertion. `persist()` et la synchro se font APRÈS, et ne sont pas
        atomiques avec elle (la sauvegarde distante n'est pas présentée comme telle).
   `choix` : `'autres'` = la personne a choisi d'ajouter SEULEMENT les aliments admissibles (l'ajout partiel est devenu un geste, plus un effet de bord). */
let _habEnCours=0;   // l'instant du dernier rejeu lancé : le chargement CIQUAL est asynchrone, un double appui ne doit pas lancer deux ajouts (périme au bout de 15 s)
let _habDernier={cle:'', t:0};   // le dernier ajout RÉUSSI (repas · moment · choix) : le même geste répété dans la même seconde est un double appui, pas un deuxième repas
/* ⭐ NUT-REF-HIST-02 (3B) — TROIS ÉTATS QU'ON NE CONFOND PLUS, parce que le message n'est pas le même :
     ① AVANT l'insertion (préparation, écriture refusée ou en panne) : aucune ligne n'existe → « Rien n'a été ajouté » est vrai ;
     ② l'insertion est CONSTATÉE (`_n2Reajouter` a rendu `ok` avec ses lignes — ou, si une exception est tombée, le journal a grandi) : les lignes EXISTENT ;
        plus jamais « Rien n'a été ajouté » à partir d'ici, quoi qu'il arrive ensuite, et jamais de nouvelle insertion automatique, jamais de suppression ;
     ③ APRÈS l'insertion (`_habApresInsertion`) : la sauvegarde locale, le rendu et la synchro sont des étapes séparées. Le STATUT de la sauvegarde locale est
        celui de l'écrivain dédié du journal (`_journalPersister`, `state.js`) : plus de relecture du stockage ni de table d'attente — l'écrivain DIT s'il a écrit.
   La synchro distante est différée (`persist()` la programme) et n'est jamais présentée comme faite. */
function rejouerRepas(sig, meal, choix){
  const hab=_repasHabituels(), idx=hab.findIndex(x=>x.sig===sig), r=hab[idx];
  if(!r){toast('Repas introuvable','error');return;}
  if(_habEnCours && Date.now()-_habEnCours<15000) return;
  /* Le moment choisi d'abord ; à défaut celui où le repas est habituellement noté. */
  const ok=(typeof FOOD_MEALS!=='undefined') && FOOD_MEALS.some(m=>m.k===meal);
  const moment=ok?meal:r.meal;
  const cle=sig+'|'+moment+'|'+(choix||'');
  if(_habDernier.cle===cle && Date.now()-_habDernier.t<900) return;   // double appui : déjà fait
  _habEnCours=Date.now();
  /* 🥗 V2 (jalon 4) — chaque aliment est RE-NOTÉ par le moteur, depuis SA ligne d'origine, jamais depuis l'écran d'ajout
     (D-094, NUT-M6-REJEU-01 : le défaut M6 est fermé par construction — aucune lecture d'écran ici). */
  _n2Apres(r.items, ()=>{
    const journal0=S.foodLog, n0=(journal0||[]).length, bloques=[];
    let inserees=null;   // posé UNIQUEMENT quand l'insertion est constatée
    try{
      const court=n=>String(n||'').slice(0,30);
      /* ① PRÉPARER — lecture seule. */
      const vf=_n2FichesVerifiees(), bons=[];
      r.items.forEach(e=>{
        const a=_n2Apercu(e, vf);
        if(a.ok && !a.raison && a.ligne) bons.push(e); else bloques.push({nom:String((e&&e.name)||''), a:a});
      });
      /* ② UN ALIMENT BLOQUÉ : RIEN N'EST ÉCRIT sans une décision. */
      if(bloques.length && choix!=='autres'){ _habChoix(idx, r, moment, bons, bloques); return; }
      const aEcrire=bloques.length ? bons : r.items;
      if(!aEcrire.length){ toast('Rien n\'a été ajouté.','info'); return; }
      /* ③ ÉCRIRE — le groupe entier ou rien. `ok` avec ses lignes = l'INSERTION EST CONFIRMÉE. */
      const x=_n2Reajouter(aEcrire, moment, _journalJourActif(), 'rejouerRepas');
      if(!x.ok){
        toast(x.groupe ? 'Rien n\'a été ajouté — ce repas a changé depuis l\'écran (à vérifier : '+x.refus.map(f=>court(f.nom)).join(', ')+'). Touche-le de nouveau.' : _n2Message(x),'info');
        return;
      }
      inserees=x.lignes;
    }catch(err){
      /* Une exception : on REGARDE le journal, on ne suppose pas. Il a grandi → les lignes existent (on ne dira pas le contraire) ; sinon rien n'a été inséré. */
      if(S.foodLog===journal0 && (S.foodLog||[]).length>n0) inserees=S.foodLog.slice(n0);
      if(!inserees) toast('Rien n\'a été ajouté (erreur technique) — réessaie.','error');
    }finally{ _habEnCours=0; }
    if(inserees) _habApresInsertion(cle, inserees, moment, bloques);
  });
}
/* Tout ce qui suit une insertion CONFIRMÉE : la sauvegarde locale (son statut vient de l'écrivain dédié du journal), le rendu et la carte « Où tu en es » — chaque étape dans son
   `try`, aucune ne peut défaire ni masquer l'ajout, aucune n'insère. La synchro distante part en différé (`persist()`), sans confirmation ici et sans être annoncée.
   ⛔ Le message de réussite n'est dit QUE si la sauvegarde locale a réussi ; sinon c'est le message d'échec (`_N_MSG_JOURNAL`), qui renvoie au bouton « Réessayer » du journal. */
function _habApresInsertion(cle, lignes, moment, bloques){
  const n=lignes.length, court=x=>String(x||'').slice(0,30);
  _habDernier={cle:cle, t:Date.now()};
  const sauve=_journalPersister();
  let rendu=true;
  try{ renderFoodJournal(); }catch(e){ rendu=false; }
  try{ if(typeof renderNutrition==='function')renderNutrition(); }catch(e){}
  if(!sauve){ toast(_N_MSG_JOURNAL,'error'); return; }
  const mi=(typeof _foodMealInfo==='function')?_foodMealInfo(moment):null;
  const quoi=n+' aliment'+(n>1?'s':'')+' ajouté'+(n>1?'s':'')+(mi&&mi.lbl?' — '+mi.lbl:'');
  if(!rendu){ toast(quoi+' et enregistré'+(n>1?'s':'')+', mais l\'affichage n\'a pas pu se rafraîchir : rouvre l\'écran.','info'); return; }
  toast(quoi+' 🍽️'+(bloques.length?' · non ajouté (à vérifier) : '+bloques.map(b=>court(b.nom)).join(', '):''), bloques.length?'info':'success');
}
/* Le conteneur de la carte du repas, retrouvé SANS lire un attribut `onclick` : `hab-m-<rang>` est l'identifiant que le rendu pose à chaque carte, le rang est celui du repas
   dans `_repasHabituels()` (le rendu et ce code lisent la MÊME fonction), et on VÉRIFIE avant de s'en servir — le conteneur existe, c'est bien un `.hab-moments`, et la
   carte qui le précède affiche bien les aliments de CE repas. Sinon : `null`, et l'appelant n'écrit rien. */
function _habConteneur(idx, r){
  if(!(idx>=0) || !r || !Array.isArray(r.items) || !r.items.length) return null;
  const c=document.getElementById('hab-m-'+idx);
  if(!c || !c.classList || !c.classList.contains('hab-moments')) return null;
  const carte=c.previousElementSibling, txt=carte ? String(carte.textContent||'') : '';
  return r.items.every(e=>txt.indexOf(String((e&&e.name)||''))>=0) ? c : null;
}
/* Le panneau de décision : rattaché au conteneur, créé par le DOM (aucun `onclick` en texte, aucune signature dans un attribut), jamais d'écriture à l'ouverture ni à la fermeture. */
function _habChoix(idx, r, moment, bons, bloques){
  const court=n=>String(n||'').slice(0,30), pl=bloques.length>1;
  const resume='Rien n\'a été ajouté. '+bloques.length+' aliment'+(pl?'s':'')+' de ce repas '+(pl?'sont':'est')+' à vérifier : '+bloques.map(b=>court(b.nom)).join(', ')+'.';
  const c=_habConteneur(idx, r);
  if(!c){ toast(resume+' Rouvre « Tes repas habituels » pour choisir.','info'); return; }
  c.querySelectorAll('.hab-choix').forEach(x=>x.remove());
  const box=document.createElement('div');
  box.className='hab-choix'; box.setAttribute('role','group');
  box.style.cssText='margin-top:9px;padding:10px;border-radius:10px;background:var(--bg3);border:1px solid var(--red);';
  const msg=document.createElement('div');
  msg.style.cssText='font-size:12.5px;color:var(--t1);line-height:1.4;margin-bottom:9px;';
  msg.textContent=resume+(bons.length ? ' '+bons.length+' autre'+(bons.length>1?'s peuvent':' peut')+' être ajouté'+(bons.length>1?'s':'')+' si tu le choisis.' : '');
  box.appendChild(msg);
  const bouton=(txt, action, rouge)=>{
    const b=document.createElement('button');
    b.type='button'; b.textContent=txt;
    b.style.cssText='display:block;width:100%;min-height:44px;margin-top:6px;padding:10px 12px;border-radius:9px;border:1px solid '+(rouge?'var(--red)':'var(--sep)')
      +';background:'+(rouge?'var(--red)':'var(--bg2)')+';color:'+(rouge?'#fff':'var(--t1)')+';font-size:13px;font-weight:700;font-family:var(--font);cursor:pointer;touch-action:manipulation;';
    b.addEventListener('click', ()=>{ box.querySelectorAll('button').forEach(x=>{ x.disabled=true; }); box.remove(); action(); });   // un seul appui possible
    box.appendChild(b);
  };
  bouton('🔧 Réparer « '+court(bloques[0].nom)+' »', ()=>_habReparer(r.sig, moment), true);
  if(bons.length) bouton('Ajouter seulement '+(bons.length>1?'les '+bons.length+' autres':'l\'autre'), ()=>rejouerRepas(r.sig, moment, 'autres'), false);
  bouton('Annuler', ()=>{}, false);
  c.appendChild(box);
  c.style.display='block';
}
/* « Réparer » : le parcours existant — l'écran d'ajout, la reprise du premier aliment bloqué (nom prérempli, valeurs et quantité à saisir, aucune ancienne valeur
   recopiée), puis les contrôles habituels. Rien n'est écrit ici, ni avant, ni en annulant l'écran. */
function _habReparer(sig, moment){
  const r=_repasHabituels().find(x=>x.sig===sig);
  if(!r){ toast('Repas introuvable','error'); return; }
  const vf=_n2FichesVerifiees();
  const e=r.items.find(it=>{ const a=_n2Apercu(it, vf); return !(a.ok && !a.raison && a.ligne); });
  if(!e){ toast('Plus rien à réparer : touche le repas pour l\'ajouter.','info'); return; }
  openAddFood();
  if(typeof setFoodMeal==='function' && typeof FOOD_MEALS!=='undefined' && FOOD_MEALS.some(m=>m.k===moment)) setFoodMeal(moment);
  try{ _afOublierAliment(); }catch(x){}
  _n2Apres([e], ()=>{
    if(!_n2Reprendre(e,'liste')) return;
    toast('Répare « '+String(e.name||'').slice(0,30)+' » : tape ses valeurs et sa quantité, puis « Ajouter ». Rien n\'a été ajouté — les autres aliments du repas non plus.','info');
  }, true);
}
/* ⏰ LE CHOIX DU MOMENT — un dépliage, pas une pop-up (ft-v1052).
   ⛔ PAS D'OVERLAY, exprès : une modale de plus imposerait un chemin de fermeture à déclarer
   dans `_OVERLAY_CLOSERS` (R15) pour une question à un tap. Le dépliage vit dans la carte,
   se referme en retapant, et n'attrape rien derrière lui (R24 — informer sans bloquer). */
function _habChoisirMoment(id){
  const el=document.getElementById(id); if(!el) return;
  const ouvert=el.style.display!=='none';
  /* ⛔ UN SEUL DÉPLIAGE OUVERT À LA FOIS : deux rangées de moments côte à côte, et on ne sait
     plus laquelle appartient à quel repas — le « voisinage muet » appliqué aux boutons. */
  document.querySelectorAll('.hab-moments').forEach(x=>{x.style.display='none';});
  if(!ouvert) el.style.display='block';
}
function _foodTotals(date){
  /* 🥗 V2 : une valeur INCONNUE n'est pas ajoutée (elle n'est pas 0) — et le total dit combien de lignes du jour
     l'ignorent (`manque`), pour que l'écran puisse l'écrire au lieu de laisser croire à un total complet. */
  const t={kcal:0,prot:0,carbs:0,fat:0}, manque={kcal:0,prot:0,carbs:0,fat:0};
  (S.foodLog||[]).forEach(e=>{ if(e && e.date===date){ ['kcal','prot','carbs','fat'].forEach(c=>{
    const x=e[c]; if(typeof x==='number' && isFinite(x)) t[c]+=x; else manque[c]++; }); } });
  Object.defineProperty(t, 'manque', {value:manque, enumerable:false});
  return t;
}
/* ═══ L'APP APPREND L'ALIMENTATION — 100 % LOCAL, ZÉRO APPEL API (26/08/2026, ft-v1021) ═══
   Michel : *« il faut que l'application (pas Milo) apprenne du sportif côté nutrition sans que
   ça me coûte un seul appel API »*. Et la veille, le constat qui l'a amené là : *« on connaît
   l'athlète sportivement en lui posant des questions, mais pas du tout en alimentation — alors
   que c'est 80 % au moins de l'évolution physique »*. Mesuré : **6 questions** sur
   l'entraînement, **ZÉRO** sur la nourriture.

   ⭐⭐ TOUT CE QUI SUIT EST DE L'ARITHMÉTIQUE SUR `S.foodLog`. Pas un octet de réseau, pas un
   modèle, pas de cervelet — donc **rien à payer, et ça marche hors ligne** (règle d'or #4).
   *La donnée était déjà là : ce qui manquait, c'est que quelqu'un la regarde.*

   ⛔⛔ CE QUE L'OBSERVATION NE PEUT PAS DONNER, ET QU'ON N'INVENTE PAS (R29). Une absence ne
   prouve RIEN : Michel n'a jamais noté de macadamia — *« j'en mange pas, et en plus c'est
   dégueulasse »* — mais quelqu'un d'autre peut simplement ne pas y avoir pensé. **On mesure ce
   qui EST là, jamais ce qui n'y est pas.** Les dégoûts, le budget, le temps de préparation
   devront être DEMANDÉS ; c'est écrit dans `IDEES-FUTURES.md`, ce n'est pas ce fichier-ci.

   ⛔ ET AUCUN SCORE DE FIABILITÉ INVENTÉ (R32) : des ÉTATS NOMMÉS. « 4 jours notés » n'autorise
   pas la même phrase que « 40 jours », et un « fiabilité 78 % » serait une fausse précision. */

const _PA_MIN_JOURS = 3;          // en dessous, on ne prétend rien observer
const _PA_SOLIDE    = 14;         // à partir de là, on parle d'habitudes
function _profilAlimentaire(){
  const fl = (Array.isArray(S.foodLog) ? S.foodLog : []).filter(e => e && typeof e === 'object');
  if(!fl.length) return null;
  const cleN = n => (n||'').trim().toLowerCase();

  /* ① Combien de jours sont RÉELLEMENT notés, et sur quelle fenêtre. C'est ce chiffre qui
     décide de ce qu'on a le droit de dire ensuite — il vient donc en premier. */
  const parJour = {};
  fl.forEach(e=>{ if(e && e.date) (parJour[e.date] = parJour[e.date] || []).push(e); });
  const jours = Object.keys(parJour).sort();
  const nbJours = jours.length;
  const etat = nbJours >= _PA_SOLIDE ? 'solide'
             : nbJours >= _PA_MIN_JOURS ? 'partiel'
             : 'insuffisant';
  /* ⚠️ La FENÊTRE compte autant que le nombre : 6 jours étalés sur huit semaines ne disent pas la
     même chose que 6 jours d'affilée. On donne les deux, on ne les mélange pas. */
  let etendue = 0;
  if(nbJours >= 2){
    const a = new Date(jours[0]+'T12:00:00'), b = new Date(jours[nbJours-1]+'T12:00:00');
    etendue = Math.round((b-a)/864e5) + 1;
  }

  /* ② Ses aliments, par MOMENT de la journée. C'est là qu'est l'information utile : « du riz »
     ne dit pas grand-chose, « du riz au déjeuner » se transpose directement dans un plan. */
  /* ⛔⛔ ON COMPTE EN **JOURS**, PLUS EN LIGNES (22/09/2026) — et ce n'est pas un détail de
     présentation. Deux Pom'Potes le même après-midi faisaient `n=2` et ressemblaient à deux
     occasions ; c'est **une** journée. *Une habitude se mesure en jours où l'on a fait la
     chose, pas en fois où on l'a tapée* — et toute la carte parle déjà en « jours notés ». */
  const parRepas = {}, global = {}, joursRepas = {};
  fl.forEach(e=>{
    const n = (e && e.name || '').trim(); if(!n) return;
    const k = cleN(n), m = e.meal || 'autre', d = e.date || '';
    (joursRepas[m] = joursRepas[m] || {})[d] = 1;
    (parRepas[m] = parRepas[m] || {});
    parRepas[m][k] = parRepas[m][k] || {nom:n, n:0, jours:{}};
    parRepas[m][k].n++;
    if(d) parRepas[m][k].jours[d] = 1;
    global[k] = global[k] || {nom:n, n:0, kcal:+e.kcal||0, prot:+e.prot||0, carbs:+e.carbs||0, fat:+e.fat||0};
    global[k].n++;
  });
  const top = (o, max) => Object.keys(o).map(k=>o[k]).sort((a,b)=>b.n-a.n).slice(0, max||3);

  /* ═══ ⛔⛔ CE QUI EST PRÉSENTÉ COMME UNE HABITUDE DOIT ÊTRE SOUTENU PAR LE JOURNAL ═══════
     (22/09/2026 — cas réel de Michel : *« Pom'Potes je l'ai prise 1 ou 2 fois »*, *« la prune
     2 fois »*, et pourtant les deux s'affichaient comme ce que l'app a « appris ».)

     ⛔⛔ REPRODUIT AVANT D'ÊTRE CORRIGÉ, sur un journal conduit dans l'app servie. La règle
     d'avant était `top(o, 3)` : **les 3 premiers par fréquence, sans aucun seuil**. Mesuré :

       diner       → saumon ×55 · **prune ×2**      ⛔ 2ᵉ d'un top-3, à côté d'un aliment 27× plus fréquent
       collation2  → **pom'potes ×2**               ⛔ seule candidate, donc affichée quoi qu'il arrive

     👉 ***Un « top 3 » ne demande jamais si le 2ᵉ et le 3ᵉ sont des habitudes — il demande
     seulement s'il existe un 2ᵉ et un 3ᵉ.*** C'est ça, le défaut : une place à remplir.

     ⭐⭐ ET LE FILTRE DÉCISIF N'EST PAS CELUI QU'ON CROIT — l'étude des seuils l'a dit, contre
     mon hypothèse de départ. Ce qui sort Pom'Potes, ce n'est pas un minimum par aliment :
     c'est que **« Collation 2 » n'a que 2 jours notés**. *On ne connaît pas les habitudes d'un
     repas qu'on a vu deux fois — quel que soit ce qu'on y a mangé.*

     ⛔ AUCUN SEUIL INVENTÉ (consigne §6). Le nombre employé est **`_PA_MIN_JOURS`**, déjà
     déclaré dix lignes plus haut et déjà appliqué **deux fois** dans ce fichier : c'est le
     seuil sous lequel la carte dit elle-même *« pas encore de quoi dégager une habitude »*, et
     c'est déjà le minimum des HORAIRES (`hs.length >= 3`). On applique la même barre au même
     endroit — *une règle qui existe déjà et qu'on étend coûte moins qu'une règle neuve* (R19).

     ⭐ Mesuré sur 10 aliments de fréquences variées : ce couple sort **Kebab (1 j)**, **Prune
     (2 j)** et **Pom'Potes (repas vu 2 j)**, et ne perd **aucune** habitude réelle — y compris
     la pizza tous les 11 jours, qu'un seuil en POURCENTAGE aurait éliminée. */
  const habitudes = {};
  Object.keys(parRepas).forEach(m=>{
    /* ① Le REPAS doit avoir été observé assez de jours pour qu'on prétende le connaître. */
    if(Object.keys(joursRepas[m]||{}).length < _PA_MIN_JOURS) return;
    const l = Object.keys(parRepas[m]).map(k=>{
      const a = parRepas[m][k];
      return {nom:a.nom, n:a.n, jours:Object.keys(a.jours).length};
    })
      /* ② …et l'ALIMENT doit revenir sur assez de jours DIFFÉRENTS. */
      .filter(a=>a.jours >= _PA_MIN_JOURS)
      /* ⛔ DÉPARTAGE DÉTERMINISTE : à égalité de jours, le NOM tranche. Sans lui, c'est
         l'ordre du tableau qui décidait — mesuré, inverser `S.foodLog` suffisait à
         intervertir « Flocons avoine » et « Banane ». *Un affichage qui dépend de l'ordre de
         stockage change sans que rien n'ait changé* — après une restauration, un import, une
         fusion (`BUGS.md`, la famille du `[0]` qui suppose un tri). */
      .sort((a,b)=> (b.jours-a.jours) || (b.n-a.n) || a.nom.localeCompare(b.nom,'fr'))
      .slice(0,3);
    if(l.length) habitudes[m] = l;
  });

  /* ③ ⛔⛔ SES HORAIRES — ET L'APP NE SAIT PAS QUAND IL A MANGÉ, ELLE SAIT QUAND IL A TAPÉ.
     C'est LA cause du *« Petit-déj ~12h »* de Michel, et elle est structurelle : `ts` vaut
     `Date.now()` **à l'enregistrement de la ligne**, et `FOOD_MEALS` ne porte aucune heure —
     le modèle n'a **nulle part** l'heure du repas. Quelqu'un qui rentre sa journée à midi (ce
     que Michel fait, c'est écrit dans ft-v1226) voit donc son petit-déjeuner daté de midi.
     👉 ***Présenter une heure de SAISIE comme une heure de REPAS est un fait faux sur la
     personne*** (R29), et aucune moyenne ni médiane ne le rattrape : la médiane de 55 saisies
     faites à midi vaut midi.

     ⭐⭐ ON NE FABRIQUE PAS DE TABLE D'HORAIRES POUR AUTANT — `_afMealDefautHoraire()` en est
     déjà une, servie et décidée (<11h petit-déj · <15h déjeuner · <18h collation · sinon
     dîner). On lui demande simplement : *« à cette heure-là, de quel repas s'agirait-il ? »*
     Si sa réponse n'est pas le repas observé, alors l'heure lue n'est pas une heure de repas —
     et on **n'affiche rien** plutôt qu'un chiffre faux. Michel : médiane 12 h sur `petitdej`,
     la règle répond `dejeuner`, donc l'heure disparaît. Quelqu'un qui note en direct à 7 h
     garde la sienne. *Échec fermé : dans le doute, pas de chiffre.*

     ⚠️ LA LIMITE EST DITE PLUTÔT QUE MASQUÉE : la règle existante n'a que **4 cases** pour
     **5 repas** — elle ne produit jamais `collation2`. Les deux collations partagent donc sa
     case `collation` ; `autre` n'en a aucune et n'affiche jamais d'heure. *On étend une règle
     décidée, on n'en invente pas une deuxième* (R2). */
  const _FAMILLE = {petitdej:'petitdej', dejeuner:'dejeuner',
                    collation:'collation', collation2:'collation', diner:'diner'};
  const heures = {};
  Object.keys(parRepas).forEach(m=>{
    const hs = fl.filter(e=>e && (e.meal||'autre')===m && e.ts)
                 .map(e=>new Date(e.ts).getHours()).sort((a,b)=>a-b);
    if(hs.length < 3) return;                                   // ⛔ 3 points minimum
    /* ⛔ ET LE MÊME REPAS DOIT AVOIR ASSEZ DE JOURS QUE SES ALIMENTS : sinon un repas noté
       UN seul jour mais en 5 lignes affichait une heure sans aucun aliment à côté —
       *deux règles différentes sur la même ligne de la carte, et rien ne le disait.* */
    if(Object.keys(joursRepas[m]||{}).length < _PA_MIN_JOURS) return;
    const h = hs[Math.floor(hs.length/2)];
    const attendu = _FAMILLE[m];
    if(!attendu) return;                                        // `autre` : aucune case
    if(typeof _afMealDefautHoraire !== 'function') return;       // ⛔ échec fermé
    if(_FAMILLE[_afMealDefautHoraire(h)] !== attendu) return;    // l'heure dit un autre repas
    heures[m] = h;
  });

  /* ④ Ce qu'il mange VRAIMENT en moyenne, sur les jours notés — à comparer à sa cible.
     ⛔ On divise par les jours NOTÉS, pas par les jours écoulés : sinon un oubli de saisie
     ressemblerait à un jour de jeûne, et la moyenne mentirait vers le bas. */
  const somme = {kcal:0, prot:0, carbs:0, fat:0};
  fl.forEach(e=>{ somme.kcal+=+e.kcal||0; somme.prot+=+e.prot||0; somme.carbs+=+e.carbs||0; somme.fat+=+e.fat||0; });
  const moy = {};
  ['kcal','prot','carbs','fat'].forEach(k=> moy[k] = nbJours ? Math.round(somme[k]/nbJours) : 0);

  return { nbJours:nbJours, etendue:etendue, etat:etat,
           habitudes:habitudes, favoris:top(global, 5), heures:heures, moyennes:moy,
           /* ⚠️ Le nombre de repas notés par jour dit s'il note TOUT ou seulement une partie —
              une moyenne de 1,2 entrée par jour ne décrit pas une journée. */
           entreesParJour: nbJours ? Math.round(fl.length/nbJours*10)/10 : 0 };
}

/* ═══ CE QU'IL TE RESTE À MANGER — ET CE QUE ÇA REPRÉSENTE (26/08/2026, ft-v1019) ═══════
   Michel : *« il faut montrer une estimation de ce qu'il nous reste à manger dans la journée
   (à 14h par exemple, il te reste 150 g de prot à manger, tu peux faire 1 shake de prot et
   150 g de poulet, pareil pour les glucides et pareil pour les lipides) »*.
   ⭐⭐ SA PRÉCISION EST TOUT LE SUJET, et elle change la nature de la chose : le chiffre
   « il te reste 150 g de protéines » EXISTE DÉJÀ à l'écran depuis longtemps — et il ne sert
   à rien, parce que personne ne sait à quoi ressemblent 150 g de protéines dans une assiette.
   *Ce qui manquait n'est pas la donnée, c'est sa TRADUCTION.* C'est le trou 3.3 de
   `docs/NUTRITION-MOTEUR.md` (« le Journal et le Plan ne se parlent pas »).

   ⛔⛔ LES ALIMENTS PROPOSÉS SONT LES SIENS, JAMAIS UNE BASE INVENTÉE (R29). On pioche dans ses
   FAVORIS et dans ce qu'il a réellement mangé — donc : des aliments qu'il aime, qu'il a sous la
   main, avec des macros QU'IL A LUI-MÊME enregistrées. ⭐ Et ça évite entièrement le trou 3.2
   (« aucune base d'aliments ») : on n'a pas besoin des 300 aliments `composable` pour ça.

   ⛔ ANTI-TCA — Constitution P21, `docs/NUTRITION-PHILOSOPHIE.md`. Trois garde-fous :
   ① AUJOURD'HUI SEULEMENT — jamais sur un jour passé : un « il te manquait 40 g » d'hier est un
      reproche sur une journée qu'on ne peut plus changer, et ça ne sert à rien.
   ② AUCUN REPROCHE quand la cible est dépassée : on n'affiche pas d'idée, et on ne commente pas.
   ③ C'EST UNE ILLUSTRATION, PAS UNE PRESCRIPTION — le texte dit « ça ressemble à », jamais
      « tu dois ». *La nutrition ne doit jamais devenir une source de stress supérieure au
      bénéfice qu'elle apporte.* */

/* Un seul propriétaire du « reste » (R2) : il lit `_foodTotals` et `calcMacros`, il ne
   recalcule NI l'un NI l'autre. Rend `null` si le profil ne permet pas de cible — on ne
   compare pas à un objectif qu'on n'a pas. */
function _resteDuJour(date){
  const d = date || ((typeof today==='function')?today():'');
  /* ⛔ 3ᵉ copie de « a-t-on de quoi calculer ? » ramenée à son propriétaire (R2, state.js).
     ⛔⛔ Sans repli qui réécrive la règle : *un repli qui la duplique est la divergence même
     qu'on ferme.* Si le propriétaire manquait, on refuse — on ne redevine pas. */
  if(typeof profilCaloriqueManquants!=='function' || profilCaloriqueManquants().length) return null;
  const cible = (typeof calcMacros==='function') ? calcMacros(S.nutritionPhase) : null;
  if(!cible || cible.indisponible || !cible.calories) return null;
  const tot = (typeof _foodTotals==='function') ? _foodTotals(d) : {kcal:0,prot:0,carbs:0,fat:0};
  const r = k => Math.round(k);
  return {
    date:d,
    rien: !(S.foodLog||[]).some(e=>e&&e.date===d),      // ⚠️ « rien noté » ≠ « rien mangé »
    kcal:  r(cible.calories - tot.kcal),
    prot:  r((cible.prot_g||0)  - tot.prot),
    carbs: r((cible.carbs_g||0) - tot.carbs),
    fat:   r((cible.fat_g||0)   - tot.fat),
    cible:cible, tot:tot
  };
}

/* Ses aliments à LUI : les favoris d'abord (il les a choisis), puis les plus récents du
   journal. Dédupliqués par nom, et on ne garde que ce qui porte de vraies macros. */
function _mesAliments(max){
  /* ⚠️⚠️ REMANIÉ LE 26/08 (ft-v1020) — Michel, devant la 1ʳᵉ version : *« il faut rester
     simple, tout le monde ne bouffe pas de flocons d'avoine, moi le premier »*.
     ⭐ Le classement d'origine prenait l'aliment le plus DENSE dans la macro manquante. Sur le
     papier c'est optimal ; en vrai ça sort l'aliment le plus riche, pas celui qu'on mange.
     👉 On classe désormais par **ce qu'il mange VRAIMENT** : un favori (il l'a choisi) passe
     devant, puis la FRÉQUENCE dans son journal. *Un aliment parfait qu'on ne mange jamais est
     un mauvais conseil.* La densité ne sert plus qu'à départager à fréquence égale. */
  const vus = {}, out = [];
  const cle = n => (n||'').trim().toLowerCase();
  /* On compte d'abord combien de fois chaque aliment revient dans le journal. */
  const freq = {};
  /* NUT-CA-FAA'C (07/11) : la fréquence ne compte que ce qui est encore PROPOSÉ (même règle que les propositions : ni masqué « ✕ », ni d'avant la
     remise à zéro) — sinon ce que la personne a masqué continuait de piloter le classement. ⛔ Le journal, lui, ne bouge pas. */
  (S.foodLog||[]).forEach(e=>{ if(!e || !_n2Propose(e, e.ts)) return; const k=cle(e.name); if(k) freq[k]=(freq[k]||0)+1; });
  const vf=_n2FichesVerifiees();   // une fois pour toute la liste : ce à quoi « + Ajouter » compare une référence
  const prendre = (e, fav) => {
    const n = (e && e.name || '').trim(); if(!n) return;
    const k = cle(n); if(vus[k]) return;
    const kcal=+e.kcal||0, prot=+e.prot||0, carbs=+e.carbs||0, fat=+e.fat||0;
    if(!(kcal>0 || prot>0 || carbs>0 || fat>0)) return;    // ⛔ rien à proposer sans macros
    /* 🥗 V2 : le pour-100 g d'une idée vient d'une fiche de CONFIANCE (moteur), jamais d'une fiche notée
       non vérifiée (M1 : un pour-100 g fabriqué ne doit plus nourrir aucun calcul). */
    const _R=_n2Reprise(e);
    const _f=(_R && _R.ok && _R.fiche && _R.fiche.base==='g') ? _R.fiche : null;
    /* ⭐⭐ NUT-CA-FAA'C (07/11, contre-audit) — A : UNE fiche que « + Ajouter » refuse (copie OFF sans preuve, copie contredite par la table, valeurs qui
       se contredisent) ne sert pas non plus à CONSEILLER : même verdict (`_n2PeutNourrirIdee`). A' : et un aliment sans fiche utilisable (un ancien
       favori, une copie refusée) ne prend plus la place, PAR SON NOM, du produit admissible du journal — `vus[k]` n'est posé qu'APRÈS l'admission, donc
       la ligne plus ancienne du même nom reste candidate. Sans fiche, aucune idée n'était possible de toute façon (`_portionRaisonnable` rend null). */
    if(!_f || !_n2PeutNourrirIdee(e, vf)) return;
    vus[k]=1;
    out.push({name:n, kcal:kcal, prot:prot, carbs:carbs, fat:fat,
              per100:_f.p100, _fiche:_f, _cle:_n2Cle(e), fav:!!fav, freq:(freq[k]||0)});
  };
  /* NV2-FIAB (24/10) : les idées aussi sont des propositions — un aliment masqué, ou d'avant la remise à zéro, n'en est plus une. */
  (S.savedFoods||[]).forEach(e=>{ if(_n2Propose(e, e && e.t)) prendre(e,true); });
  (S.foodLog||[]).filter(e=>e&&typeof e==='object').sort((a,b)=>(b.ts||0)-(a.ts||0)).forEach(e=>{ if(_n2Propose(e, e && e.ts)) prendre(e,false); });
  return out.slice(0, max||40);
}

/* ⚠️⚠️ PREMIÈRE VERSION JETÉE, ET LA MESURE L'A DIT TOUT DE SUITE : elle proposait UN seul
   aliment par macro, et rendait « 5,5 × Blanc de poulet » ou « 3,5 × Huile d'olive ».
   *Ce ne sont pas des idées, ce sont des absurdités* — personne ne mange 3 portions et demie
   d'huile d'olive. ⭐ ET L'EXEMPLE DE MICHEL DISAIT DÉJÀ POURQUOI : *« tu peux faire 1 shake de
   prot ET 150 g de poulet »* — une COMBINAISON, précisément parce qu'un seul aliment ne couvre
   pas un gros manque à dose raisonnable. Le défaut n'était pas dans le calcul, il était dans
   l'idée qu'un aliment suffit.

   ⛔ CE QUI BORNE UNE PORTION RAISONNABLE, et c'est ce qui rend la suggestion crédible :
   au plus 2 portions du même aliment, et au plus 250 g quand on connaît son pour-100 g.
   ⭐ ON DIT CE QUE LA COMBINAISON COUVRE VRAIMENT (« ≈ 160 g sur 167 ») plutôt que de faire
   croire qu'elle tombe juste — une fausse précision serait pire que l'approximation (R29). */

/* Une quantité RAISONNABLE d'un aliment, pour couvrir au plus `manque` de cette macro.
   Rend {texte, apport} ou null. Ne dépasse jamais les bornes ci-dessus. */
const _RESTE_MAX_PORTIONS = 2, _RESTE_MAX_G = 250;

/* ═══ LA BASCULE DU SOIR (27/08/2026, ft-v1029) ══════════════════════════════════════════
   Michel, devant la 1ʳᵉ version : *« alors à 22 h je vais pas bouffer de la ratatouille lol »*.
   ⛔⛔ LE DÉFAUT N'EST PAS LE CHIFFRE, C'EST LE VOLUME PROPOSÉ À UNE HEURE OÙ ON NE MANGE PLUS.
   Les bornes de ft-v1019 (2 portions / 250 g) sont justes à 14 h — il reste deux repas pour
   les caser — et absurdes à 21 h. *Une portion raisonnable ne l'est pas de la même façon
   selon l'heure qu'il est* : c'est la borne qui dépend de l'heure, jamais le calcul.

   ⭐ L'HEURE EST TRANCHÉE PAR MICHEL : **20 h**. Ce n'est pas une moyenne trouvée dans le code,
   c'est sa décision — on ne la déduit pas, on l'écrit (R29).

   ⛔⛔ ET LE VRAI GARDE-FOU EST ANTI-TCA (Constitution P21), pas ergonomique : à 21 h,
   « il te manque 200 g de protéines » n'est plus une information, c'est un **reproche sur une
   journée qu'on ne peut plus changer** — exactement ce que le garde-fou ② interdisait déjà sur
   un dépassement. 👉 Donc quand plus rien de LÉGER ne couvre une part utile du manque,
   **on se tait** : on n'affiche pas le manque tout seul « pour information ».

   ⚠️ L'HEURE EST UN ARGUMENT OPTIONNEL, comme `calcRecoveryDetail(refTs)` en ft-v1017 (R13) :
   sans lui on lit l'horloge, avec lui un témoin peut se placer à 21 h sans toucher au système.
   ⛔ Un SEUL propriétaire de la question « est-ce le soir ? » (R2) : le rendu et le calcul
   doivent répondre pareil, sinon le pied de bloc dirait « il est tard » sous une combinaison
   de 500 g. */
const _RESTE_HEURE_SOIR = 20;
const _RESTE_SOIR_MAX_PORTIONS = 1, _RESTE_SOIR_MAX_G = 150;
/* En dessous de ce quart, une idée légère n'aide plus : elle constate surtout le manque. */
const _RESTE_SOIR_COUV_MIN = 0.25;
function _estLeSoir(heure){
  const h = (heure==null) ? new Date().getHours() : +heure;
  return h >= _RESTE_HEURE_SOIR;
}

const cle = n => (n||'').trim().toLowerCase();
/* « 100 g de Amandes » — l'élision manquait. Ce n'est pas de la coquetterie : c'est du texte
   affiché à quelqu'un, et Michel l'a écrit lui-même (R31) — *plus on se rapproche d'une
   réalité, plus les gens ont confiance dans ce qu'on a fait.* */
/* ⚠️ Le « y » est EXCLU volontairement : on dit « de yaourt », pas « d'yaourt » — et le
   yaourt est bien plus fréquent dans un journal alimentaire que les yeux. Le « h » est
   GARDÉ pour la même raison inverse : « d'huile » est courant, « de homard » est rare. */
const _deNom = n => /^[aeiouàâäéèêëîïôöùûüœæh]/i.test((n||'').trim()) ? ("d'" + n) : ('de ' + n);
/* ═══ 🍽️ LA PORTION RÉELLEMENT OBSERVÉE — le propriétaire unique (17/09/2026) ═══
 * ⛔⛔ CE QUE CETTE FONCTION EXISTE POUR RÉPARER : la quantité proposée par « ce qu'il te reste,
 * en vrai » était `manque / densité`, bornée par UN PLAFOND UNIVERSEL EN GRAMMES (250 g, 150 g
 * le soir). Michel, capture à l'appui : *« 250 g de banane »* et *« 250 g de pâtes sèches »*.
 * 👉 Ce n'étaient pas deux calculs : c'était **deux fois le même plafond, atteint**. L'app avait
 * calculé plus et s'était arrêtée à la borne.
 * ⭐⭐ ET LE DÉFAUT DE CONCEPTION EST LÀ : un plafond unique en grammes traite tous les aliments
 * comme si une portion pesait pareil. 250 g de banane ≈ 2 bananes ; 250 g de pâtes SÈCHES ≈ 2
 * portions et demie une fois cuites. *Le même chiffre, deux réalités sans rapport.*
 *
 * ⭐ LA MÉDIANE, PAS LA MOYENNE (consigne explicite) : une grosse saisie isolée — le jour où l'on
 * pèse le plat entier — déplacerait la moyenne pour toujours. La médiane l'ignore.
 *
 * ⛔ CE QU'ELLE NE FAIT JAMAIS : inventer. Une quantité ABSENTE n'est pas un zéro (`q` vaut
 * `null` sur toutes les lignes créées par `quickAddFood` avant ft-v1176) ; elle est écartée, pas
 * comptée pour 0. Et on ne mélange pas les unités : une ligne « 2 portions » et une ligne
 * « 150 g » ne sont pas sur la même échelle, donc seules les lignes en grammes (ou ml) entrent
 * dans la médiane. *Une médiane calculée sur deux échelles est un nombre qui ne veut rien dire.*
 *
 * ⚖️ LES TROIS SEUILS, DITS PLUTÔT QUE CACHÉS (Michel §10 : « définir explicitement ») :
 *   ≥ 3 observations → portion PERSONNELLE : on peut dire « tes portions ».
 *   1 ou 2           → on s'en sert quand même comme référence — c'est déjà mieux qu'une
 *                      constante — mais `perso` reste faux : *on ne dit pas « tes habitudes »
 *                      sur une seule valeur* (R29, et §11 : aucune fausse personnalisation).
 *   0                → rien. L'appelant retombe sur le générique, et l'annonce comme générique.
 */
const _PORTION_MIN_OBS = 3;
/* ⭐⭐ NUT-CA-FAA'C (07/11, contre-audit) — LES PRISES QUI FONT UNE MÉDIANE sont celles d'UN seul aliment, dans UNE seule unité, et encore PROPOSÉES :
     · `unite` : l'échelle de la FICHE (« g » ou « ml ») — 40 g et 200 ml ne se moyennent pas (mesuré : médiane 120 → « 60 g de Shake » pour une prise de 40 g) ;
     · `ident` : l'identité du candidat (`_n2Cle` : son code-barres s'il en a un, sinon son nom) — deux produits de même nom ne se confondent pas (D-111) ;
     · `_n2Propose` : ni masquée (« ✕ »), ni d'avant la remise à zéro — la MÊME règle que les propositions (mesuré : une ancienne prise masquée de 500 g
       donnait « 600 g de Skyr »). ⛔ Lecture seule : aucune ligne n'est modifiée, supprimée ni recalculée ; elles ne sont simplement pas comptées ici. */
function _portionsNotees(nom, unite, ident){
  const k = cle(nom);
  const echelle = (unite || 'g');
  const out = [];
  (S.foodLog||[]).forEach(e=>{
    if(!e || cle(e.name) !== k) return;
    if(!_n2Propose(e, e.ts)) return;
    if(ident && _n2Cle(e) !== ident) return;
    const q = +e.q;
    /* ⛔ `e.q == null` → ABSENTE, pas nulle. `!(q>0)` attrape aussi NaN et les négatifs. */
    if(e.q == null || !(q > 0)) return;
    const u = String(e.u||'').toLowerCase();
    if(u !== echelle) return;                // une seule échelle à la fois : celle de la fiche
    out.push(q);
  });
  return out;
}
function _portionObservee(nom, unite, ident){
  const v = _portionsNotees(nom, unite, ident);
  if(!v.length) return null;
  v.sort((a,b)=>a-b);
  const m = v.length % 2
    ? v[(v.length-1)/2]
    : (v[v.length/2 - 1] + v[v.length/2]) / 2;
  return { grammes: m, n: v.length, perso: v.length >= _PORTION_MIN_OBS };
}

function _portionRaisonnable(al, macro, manque, soir){
  const parPortion = +al[macro] || 0;
  if(parPortion <= 0 || manque <= 0) return null;
  const maxG   = soir ? _RESTE_SOIR_MAX_G        : _RESTE_MAX_G;
  const maxPor = soir ? _RESTE_SOIR_MAX_PORTIONS : _RESTE_MAX_PORTIONS;
  const p100 = al.per100 && +al.per100[macro];
  if(p100 > 0){
    /* ⭐⭐ ON PART DE LA PORTION OBSERVÉE, PAS DU MANQUE (17/09/2026, décision de Michel).
       AVANT : `g = manque / p100 * 100` puis `Math.min(g, 250)` — la quantité était celle qu'il
       fallait pour annuler le déficit, et la seule limite était une constante commune à tous
       les aliments. D'où « 250 g de banane + 250 g de pâtes sèches » : le plafond, deux fois.
       APRÈS : la quantité est un MULTIPLE SIMPLE de ce que la personne note d'habitude —
       1, 1½ ou 2 portions (1 le soir). *On ne cherche plus le nombre qui fait tomber le reste
       à zéro ; on cherche la plus grande portion PLAUSIBLE qui s'en approche.*
       ⛔ Et le multiple est BORNÉ AVANT d'être arrondi : sans ça, l'arrondi au pas de 5 g
       pourrait faire repasser la borne. */
    const obs = _portionObservee(al.name, al._fiche && al._fiche.base, al._cle);   // NUT-CA-FAA'C : l'unité de la fiche et l'identité du candidat
    if(obs && obs.grammes > 0){
      const ideal = manque / p100 * 100;                     // le manque reste calculé EXACTEMENT
      const parts = [0.5, 1, 1.5, 2].filter(x => x <= (soir ? 1 : 2));
      /* le plus grand multiple qui ne dépasse pas le besoin, sinon le plus petit proposé */
      let mult = parts[0];
      for(const x of parts){ if(obs.grammes * x <= ideal) mult = x; }
      let g = Math.round(obs.grammes * mult / 5) * 5;
      if(g < 10) return null;
      return { texte: g + '\u00A0g ' + _deNom(al.name), apport: _n2Apport(al._fiche, g, macro),   // 🥗 V2 : le moteur
               perso: !!obs.perso, source: 'observee', mult: mult, obsN: obs.n };
    }
    /* ⛔ AUCUNE OBSERVATION EXPLOITABLE → on retombe sur le calcul générique, ET ON LE DIT :
       `perso:false`, `source:'generique'`. *Prétendre « selon tes habitudes » sans habitude
       observée serait une fausse personnalisation* (§11). Le plafond en grammes survit ICI et
       nulle part ailleurs : il n'est plus la logique principale, il est le garde-fou du cas
       où l'on ne sait rien. */
    let g = manque / p100 * 100;
    g = Math.min(g, maxG);
    g = Math.round(g/5)*5;                                   // pas de fausse précision
    if(g < 10) return null;
    /* ⛔ ESPACE INSÉCABLE entre le nombre et son unité (ft-v1031) : vu à la capture,
       « + 250 / g de Steak haché » — le 250 finissait une ligne et le « g » commençait la
       suivante. *Un nombre séparé de son unité se relit deux fois.* */
    return { texte: g + '\u00A0g ' + _deNom(al.name), apport: _n2Apport(al._fiche, g, macro),   // 🥗 V2 : le moteur
             perso: false, source: 'generique' };
  }
  /* 🥗⛔ V2 (jalon 4) — PLUS D'IDÉE « n × aliment » SANS POIDS. D-099 (Michel, 22/10) : une portion sans poids
     connu n'est pas une quantité ; et son apport se calculait hors du moteur (n × la ligne d'avant), ce que la
     consigne du 22/10 exclut. Un aliment sans fiche de confiance ne nourrit plus les idées — il les nourrira dès
     qu'il sera noté avec sa quantité (ou vérifié par la récupération de Claude Principal). */
  return null;
  let n = manque / parPortion;
  n = Math.min(n, maxPor);
  n = Math.round(n*2)/2;                                     // au demi près
  if(n < 0.5) return null;
  /* ⚠️ Cette branche s'applique aux aliments SANS `per100` : on ne connaît que « une portion »,
     pas son poids. Elle reste générique par construction — on ne peut pas observer une médiane
     en grammes sur quelque chose qui n'a pas de grammes. */
  return { texte: _portionLbl(n) + '\u00A0× ' + al.name, apport: n * parPortion,
           perso: false, source: 'portion-sans-poids' };
}

/* ½ UNE PORTION ET DEMIE S'ÉCRIT « 1½ », PAS « 1.5 » (ft-v1098) — trouvé à la CAPTURE.
   ⛔⛔ L'app écrivait les DEUX, à deux écrans d'écart : les boutons de quantité disent
   `½ · 1 · 1½ · 2 · 3`, et « ce qu'il te reste » sortait **« 1.5 × Amandes »** — un point
   décimal anglais, dans un écran qui écrit par ailleurs « 1 492 » et « ≈ 140 g ».
   *Deux écritures pour la même quantité, c'est une de trop* (**R2**), et celle-là se lit
   comme une coquille — exactement le défaut du séparateur de milliers de ft-v1027.
   ⛔ UN SEUL PROPRIÉTAIRE, lu par les trois endroits (ici et les deux rangées de boutons de
   quantité). Au-delà de 3, on retombe sur le nombre nu — avec la VIRGULE française —
   plutôt que d'inventer une notation : les demis s'arrêtent là où les boutons s'arrêtent. */
const _PORTION_LBL={0.5:'½',1:'1',1.5:'1½',2:'2',2.5:'2½',3:'3'};
function _portionLbl(n){ return _PORTION_LBL[n] || String(n).replace('.',','); }

/* 🍽️⛔ ft-v1183 — UNE PORTION NE S'AFFICHE JAMAIS SANS SA DÉFINITION (consigne de Michel).
   *« 2 portions » ne veut rien dire tout seul* : deux portions de QUOI ? L'écran doit dire à
   quoi une portion correspond, et **dire aussi ce qu'il ne sait pas** — ici le poids, qui est
   toujours inconnu dans cet état (dès qu'il est connu, l'app bascule en grammes et calcule un
   pour-100 g : mesuré, ce chemin marchait déjà). *Un manque nommé vaut mieux qu'un manque tu*
   (R29). ⭐ Un seul propriétaire du texte, lu par l'écran d'ajout ET par celui d'édition (R2) :
   deux copies finiraient par ne plus dire la même chose, et on ne saurait plus laquelle croire. */
/* 🏷️⚖️ ft-v1186 — LA DÉFINITION PORTE MAINTENANT LE NOM ET LE POIDS. Michel : *« 1 portion =
   300 kcal, poids inconnu » ne suffit pas — je veux savoir si c'est 1 steak, 1 yaourt, 1 dose*.
   ⛔ ON N'INVENTE NI L'UN NI L'AUTRE : sans nom, on écrit « portion (non définie) » ; sans poids,
   on écrit « poids inconnu ». *Un manque nommé vaut mieux qu'un manque comblé* (R29).
   ⭐ La masse totale est calculée ICI et nulle part ailleurs (`q × poids`) : c'est une VUE, elle
   ne descend jamais dans la donnée (R2, décision de Michel). */
function _portionDefTexte(base,n,label,poids){
  const b=base||{}, q=(+n>0)?+n:1, p=+poids||0;
  const nom=String(label||'').trim();
  const k=Math.round(+b.kcal||0);
  const val=(k>0) ? k+' kcal'
    : 'P '+Math.round(+b.prot||0)+' · G '+Math.round(+b.carbs||0)+' · L '+Math.round(+b.fat||0);
  /* « 1 portion = 1 steak (125 g) » · « 1 portion = 1 assiette, poids inconnu » ·
     « 1 portion (non définie) » quand la personne n'a rien nommé. */
  /* ⚠️ `_escFood` vit dans screens.js : on ne suppose pas l'ordre de chargement (R28). */
  const esc = (typeof _escFood==='function') ? _escFood(nom) : nom;
  const quoi = nom ? ('1 '+esc) : '<i>portion non définie</i>';
  const masse = (p>0) ? (' ('+_nbFR(p)+' g)') : ', poids inconnu';
  const def='1 portion = '+quoi+masse+' · '+val;
  /* ⭐ D-103 (Michel, 22/10) : la quantité se dit par le formateur unique — « 3 portions (450 g) » : le TOTAL en grammes
     n'apparaît que si le poids d'une portion est connu (tapé ici, donc fiable), DÉRIVÉ, jamais stocké. Avant D-103, une
     phrase à part (« Soit 450 g en tout ») le disait, arrondi à l'entier quand le reste de l'app arrondit au dixième. */
  const qte = _n2QteTexte({val:q, unite:'portion', portion:{poids:p, unite:'g'}}, p>0);
  const tete = (q===1) ? 'Les 4 valeurs ci-dessous sont <b>'+qte+'</b>'
                       : 'Tu notes <b>'+qte+'</b>';
  /* 🥗 D-099 (Michel, 22/10) : une portion sans poids n'est pas une quantité — l'écran le dit au lieu de multiplier. */
  const manque = (!(p>0)) ? ' ⚖️ <b>Indique le poids d\'une portion</b> : sans lui, rien ne se calcule ni ne s\'enregistre — ou passe en grammes.' : '';
  return tete+' — '+def+'.'+manque;
}
/* Un nombre lisible, sans décimale inutile : 125 et non 125,0 (R2 avec `_portionLbl`). */
function _nbFR(x){ const v=+x||0; return String(Math.round(v*10)/10).replace('.',','); }

/* Compose une idée pour UNE macro : jusqu'à 2 aliments à lui, à doses raisonnables.
   ⛔ Les aliments déjà employés pour une autre macro sont écartés — sinon la même ligne
   revient trois fois et l'idée n'en est plus une. */
function _ideePourMacro(al, macro, manque, pris, soir){
  /* ⭐ CLASSEMENT : ce qu'il mange, avant ce qui est optimal. Favori d'abord, puis fréquence,
     puis densité pour départager. (Michel, ft-v1020 : « rester simple ».) */
  /* ⛔⛔ D'ABORD LA PERTINENCE, ENSUITE SEULEMENT LES GOÛTS — mesuré, pas supposé.
     Mon 1ᵉʳ jet de ft-v1020 classait le FAVORI en tête, quelle que soit la macro : il a sorti
     « 2 × Shake protéiné » sur la ligne **GLUCIDES**. *Un shake protéiné pour des glucides, ça
     ne veut rien dire.* Le classement par ce qu'on mange était juste ; il manquait la condition
     d'entrée.
     ⭐ LE CRITÈRE EST PHYSIQUE, PAS ARBITRAIRE : la macro doit peser au moins 30 % des calories
     de l'aliment. Le riz est à 88 % de glucides, l'huile à 100 % de lipides, le shake à 83 % de
     protéines — et à 10 % de glucides, donc il ne sort JAMAIS sur cette ligne-là. */
  const KCAL = {prot:4, carbs:4, fat:9};
  const pertinent = a => {
    const k = +a.kcal || 0;
    const part = (+a[macro]||0) * KCAL[macro];
    return k > 0 ? (part / k) >= 0.30 : (+a[macro]||0) > 0;
  };
  const cand = al.filter(a => !pris[cle(a.name)] && (+a[macro]||0) > 0 && pertinent(a))
                 .sort((a,b) => (b.fav?1:0)-(a.fav?1:0)
                             || (b.freq||0)-(a.freq||0)
                             || (+b[macro]||0)-(+a[macro]||0));
  const parts = [];
  let reste = manque, couvert = 0;
  for(const a of cand){
    /* ⛔ UN SEUL ALIMENT PAR DÉFAUT. Un deuxième n'est ajouté QUE si le premier couvre moins
       de la moitié du manque — sinon la ligne devient une recette, et Michel a raison :
       « 250 g de riz + 160 g de flocons » ne se lit pas, ça se subit (R19). */
    if(parts.length >= 1 && couvert >= manque*0.5) break;
    /* ⛔ LE SOIR, JAMAIS DE COMBINAISON (ft-v1029). « 250 g de riz + 160 g de flocons » se
       subissait déjà à 14 h ; à 21 h ça ne se propose pas du tout. Une seule idée, ou rien. */
    if(parts.length >= (soir ? 1 : 2)) break;
    const q = _portionRaisonnable(a, macro, reste, soir);
    if(!q) continue;
    parts.push(q.texte); pris[cle(a.name)] = 1;
    couvert += q.apport; reste -= q.apport;
  }
  if(!parts.length) return null;
  return { texte: parts.join(' + '), couvert: Math.round(couvert) };
}

/* Les idées : une par macro qui manque VRAIMENT, en commençant par celle qui manque le plus.
   ⛔ Au plus 3 — au-delà ce n'est plus une idée, c'est une liste de courses (R19). */
const _RESTE_SEUILS = { prot:15, carbs:25, fat:8 };           // en dessous, ça ne vaut pas un conseil
function _ideesPourLeReste(reste, heure){
  if(!reste) return [];
  const al = _mesAliments(40);
  if(!al.length) return [];
  const soir = _estLeSoir(heure);
  const noms = { prot:'protéines', carbs:'glucides', fat:'lipides' };
  const manques = ['prot','carbs','fat']
    .filter(m => reste[m] >= _RESTE_SEUILS[m])
    .sort((a,b) => (reste[b]/_RESTE_SEUILS[b]) - (reste[a]/_RESTE_SEUILS[a]));
  const out = [], pris = {};
  manques.forEach(m=>{
    if(out.length >= 3) return;
    const idee = _ideePourMacro(al, m, reste[m], pris, soir);
    if(!idee) return;
    /* ⛔⛔ LE SOIR, ON SE TAIT PLUTÔT QUE DE CONSTATER LE MANQUE (anti-TCA, P21). Une idée
       légère qui ne couvre qu'un huitième du manque n'aide plus : ce qu'elle affiche vraiment,
       c'est le manque. *Et un manque qu'on ne peut plus combler ce soir est un reproche, pas
       une information* — même raison que le silence sur une cible dépassée. */
    if(soir && idee.couvert < reste[m]*_RESTE_SOIR_COUV_MIN) return;
    out.push({ macro:m, label:noms[m], manque:reste[m], idee:idee.texte, couvert:idee.couvert, soir:soir });
  });
  return out;
}

/* 🔍 Les raccourcis du Journal (ft-v871) — ils ouvrent la MÊME modale, au bon endroit.
   ⚠️ `readFoodLabel` déclenche un `input.click()` : il doit rester dans la MÊME tâche que le
   geste de l'utilisateur, sinon iOS refuse d'ouvrir la caméra. On l'appelle donc en direct,
   sans `setTimeout`. Les deux autres ne font que poser le curseur : là, un rAF est plus sûr
   (le champ n'est pas encore mesurable pendant l'ouverture de la modale). */
function addFoodVia(mode){
  openAddFood();
  try{
    if(mode==='label'){ if(typeof readFoodLabel==='function')readFoodLabel(); return; }
    const id = (mode==='bc') ? 'af-bc-manual' : 'af-desc';
    requestAnimationFrame(()=>{ const el=document.getElementById(id); if(!el)return;
      try{ el.scrollIntoView({block:'center',behavior:'smooth'}); }catch(e){}
      try{ el.focus(); }catch(e){} });
  }catch(e){}
}
function openAddFood(){
  /* ⛔⛔ CETTE FONCTION NE TOUCHE PLUS AU REPAS ACTIF (19/09/2026). Elle le recalculait
     depuis l'heure a CHAQUE ouverture — or on rouvre cet ecran pour chaque aliment, donc un
     choix manuel ne survivait jamais au premier ajout, et les aliments suivants partaient
     dans un autre repas. Le defaut horaire vit maintenant dans `_afMealActif`, qui ne parle
     que quand personne n'a choisi. */
  ['af-desc','af-kcal','af-prot','af-carbs','af-fat'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  /* 🧹 ft-v1180 — R2 : ouvrir l'ecran est le PREMIER « on change d'aliment ». Cette fonction
     faisait la remise a zero A LA MAIN ; elle passe par le proprietaire unique, comme les dix
     autres portes. Ce qui suit ci-dessous lui est PROPRE (provenance, note, suggestions,
     calibrage, poids de paquet) : un nouvel ECRAN oublie plus qu'un nouvel ALIMENT. */
  _afOublierAliment();
  /* ⚠️ REMISE À ZÉRO DE LA PROVENANCE À CHAQUE OUVERTURE — sans ça, un scan d'Open Food Facts
     laisserait sa provenance sur la saisie MANUELLE suivante, et le journal affirmerait une
     source qui n'a rien à voir. Une provenance fausse est pire que pas de provenance : elle se
     présente comme un fait vérifiable. */
  _afSetSrc(null);
  _afNoteEtat('');   // R15 : la note se rend comme la provenance, sinon elle survit au produit suivant
  /* R15 encore : les propositions se rendent AUSSI. Sans ça, la liste du produit précédent
     resterait affichée sous un champ vide — et un tap dessus remplirait un formulaire que la
     personne croyait neuf. */
  try{ if(_afSuggTimer) clearTimeout(_afSuggTimer); _afSuggVider(); }catch(e){}
  _bcQsrc(null);                      // ⛔ pas de provenance orpheline (ft-v1105)
  /* R15 : le poids supposé par l'IA et le bloc « Quantité » se rendent comme la provenance —
     sinon la référence du produit précédent piloterait la saisie suivante, en silence. */
  try{ _bcProposerDerniere(0); }catch(e){}   // ⛔ la pastille ne survit pas à l'aliment précédent
  /* 📦 ft-v1174 — MÊME RAISON POUR LA PASTILLE DU PAQUET, et pour sa RÉSERVE. `_bcPaquetTxt`
     n'est écrit que par `_lookupBarcode` : si on ouvre l'écran d'ajout sans scanner, il porterait
     encore le poids du produit d'AVANT et le calibrage le reproposerait. *Un réglage qui survit à
     son sujet est pire qu'un réglage absent : il a l'air d'un fait.* */
  _bcPaquetG=0; _bcPaquetTxt='';
  try{ _bcProposerPaquet(); }catch(e){}
  const coh=document.getElementById('af-coherence');if(coh){coh.style.display='none';coh.innerHTML='';}
  /* ⚖️⛔⛔ LE BLOC DE CALIBRAGE SE REND AUSSI (ft-v1163, R15) — et c'est un TÉMOIN qui l'a trouvé,
     pas une relecture. Tout ce qui précède se remet à zéro à chaque ouverture ; `af-cal-row`,
     lui, était le seul oublié. Le défaut existait avant, mais il était rare : il fallait ouvrir
     le bloc à la main. ⭐ Depuis que le scan sans valeurs l'ouvre TOUT SEUL, il devient courant —
     et le dégât est précis : on scanne un produit sans fiche, on renonce, on ajoute autre chose,
     et **l'étiquette du produit d'avant est encore à l'écran, prête à être appliquée au suivant**.
     *Un formulaire qui garde les chiffres de quelqu'un d'autre ne se voit pas : il se valide.* */
  const calRow=document.getElementById('af-cal-row');
  if(calRow) calRow.style.display='none';
  const calBtn=document.getElementById('af-cal-btn');
  if(calBtn) calBtn.textContent='⚖️ Saisir les valeurs pour 100 g (étiquette)';
  ['af-cal-kcal','af-cal-prot','af-cal-carbs','af-cal-fat'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.value='';});
  const calErr=document.getElementById('af-cal-err'); if(calErr) calErr.style.display='none';
  const hc=document.getElementById('af-health-card');if(hc)hc.innerHTML='';
  // Code-barres + score santé : GRATUIT pour tout le monde (client-side, 0 token).
  // Les fonctions IA (📸 étiquette, 🤖 estimation) restent freemium (25 essais puis Premium).
  const bb=document.getElementById('af-barcode-block');
  if(bb)bb.style.display='block';
  const mi=document.getElementById('af-bc-manual');if(mi)mi.value='';
  _renderAfMealChips();
  _renderAfAiNote();
  _renderFoodQuickList();
  document.getElementById('ov-add-food').classList.add('open');
}
function _renderAfAiNote(){
  const el=document.getElementById('af-ai-note');if(!el)return;
  if(S.premium){el.innerHTML='<span style="color:var(--gold);">⭐ Estimations IA illimitées</span>';return;}
  /* ⚠️ CETTE NOTE PARLE D'UN SEUL POT, ET C'EST DEPUIS LE 19/09 SON MÉRITE. Elle est posée
     juste sous « 🤖 Estimer les calories avec l'IA » (index.html) : elle décrit donc le pot
     du REPAS DÉCRIT, pas la somme des trois. *Un seul nombre pour trois pots séparés serait
     faux dans les trois cas* — et il l'aurait été en silence, puisqu'il resterait plausible. */
  const left=_foodAiLeft('nutrition.mealEstimate.ai');
  el.innerHTML=left>0
    ?`🆓 ${left} estimation${left>1?'s':''} IA restante${left>1?'s':''} · ou saisis à la main (gratuit, illimité)`
    :`Estimations IA gratuites épuisées · ⭐ Premium pour l'illimité · la saisie à la main reste gratuite`;
}
function closeAddFood(){document.getElementById('ov-add-food').classList.remove('open');}
// ─── Aliments récents / favoris — ré-ajout rapide sans re-scanner ────────────
let _afQuickItems=[];
/* ⛔⛔ `per100` (ET la dernière quantité) SURVIVENT JUSQU'ICI — ft-v1042, R4.
   Michel, 2 captures : « il faut absolument que je puisse mettre le poids sur les aliments
   réutilisés ». Cette fonction ne recopiait que `{name,kcal,prot,carbs,fat}` : le pour-100 g,
   pourtant présent dans l'entrée du journal, était **jeté au moment précis où il sert**.
   *L'information existait et n'atteignait pas l'écran* — le défaut n'était pas dans le calcul
   de quantité (qui marche depuis ft-v965), il était dans le transport. */
/* 📋 1b-iii (ft-v1198) — LE NOYAU D'UN ITEM DE LISTE « Mes aliments ».
   Neuf champs recopies a l'IDENTIQUE par les trois sites : la branche favoris et la branche
   recents de `_buildFoodQuickItems`, et le favori ecrit par `toggleFavFood`.

   ⛔⛔ `portionWeightG` ET `fav` NE SONT PAS DEDANS, ET C'EST LA COUPE.
   `portionWeightG` DIVERGE : les deux branches de la liste replient sur `0`, le favori sur
   `null`. Un `0` et un `null` ne se relisent pas pareil en aval (`+x>0` les traite pareil,
   `x===null` non), donc unifier changerait le contenu de `S.savedFoods` : c'est une DECISION
   PRODUIT (n°2 du §3 de docs/SOUS-ETAPES-1B-3.md), pas un rangement. `fav` vaut true, false,
   et n'existe pas chez le troisieme. Les deux restent ECRITS chez chaque appelant, ou l'ecart
   se lit a l'oeil nu.

   ⚠️ ET LE PLAN ANNONCAIT DEUX DIVERGENCES, IL N'Y EN A QU'UNE. Il disait que `q` valait `0`
   ici et `null` la ; mesure champ par champ, `q` vaut `+X.q>0?+X.q:0` aux TROIS sites. D'ou
   l'absence de parametre `{vide:...}` : on n'en a pas besoin pour un seul ecart, et un
   parametre inutile deplace l'ecart DANS le proprietaire au lieu de le laisser visible. */
/* ⛔⛔ INCIDENT DU 23/10 (D de la mission : *« ne pas convertir une valeur inconnue en zéro »*) — `s.kcal || 0` faisait d'une
   valeur INCONNUE un 0 : l'étoile sur une ligne sans protéines connues donnait un favori à « 0 g », et « + Ajouter » depuis lui
   écrivait 0 (mesuré, B-NV2P P15 ㉙ ㉚). Une valeur absente reste ABSENTE (pas de clé), comme dans le moteur (CR-4) ; l'écran
   l'écrit « ? » (`_n2Val`). Le noyau garde ses champs et leur ordre. */
function _itemListe(src){
  const s = src || {}, o = { name: s.name };
  _N2_CHAMPS.forEach(c => { const x = s[c]; if (typeof x === 'number' && isFinite(x) && x >= 0) o[c] = x; });
  o.per100 = s.per100 || null;
  o.q = +s.q > 0 ? +s.q : 0;
  o.u = s.u || null;
  o.portionLabel = s.portionLabel || null;
  return o;
}

function _buildFoodQuickItems(){
  /* 🥗 V2 : chaque élément garde SA source (`_src`, jamais enregistrée) — c'est elle que le moteur lit pour
     savoir ce qu'elle permet de reprendre. Favoris d'abord, puis les derniers aliments.
     ⭐⭐ INCIDENT DU 23/10 (mission de Michel) — UN ALIMENT N'EN CACHE UN AUTRE QUE S'IL EST LE MÊME, ET AU MOINS AUSSI
     FIABLE. Avant : « sans doublon de NOM » — mesuré : un favori d'avant V2 (26 g de protéines au lieu de 35) cachait le scan
     juste du même nom, une copie récente cachait la ligne vérifiée, et de deux yaourts du même nom (deux codes-barres) un seul
     existait. L'identité est maintenant celle du produit (`_n2Cle`), et une référence VÉRIFIÉE n'est jamais cachée derrière
     une autre qui ne l'est pas. Chaque élément porte son APERÇU (`_ap`) : ce que « + Ajouter » écrirait, et s'il le peut. */
  const vf=_n2FichesVerifiees(), ap=x=>_n2Apercu(x, vf);
  /* NV2-FIAB (24/10) : un favori masqué (« ✕ » ailleurs, sur un autre appareil) ou d'avant la remise à zéro n'est plus proposé. */
  /* NANC (26/10) : deux favoris IDENTIQUES (mêmes champs, seule la date `t` peut différer — une fusion de deux appareils) ne font
     qu'UNE proposition. Seul le doublon exact tombe : deux favoris de même identité mais de valeurs différentes restent tous les deux
     (l'un peut être le juste, M4) — c'est la personne qui tranche, jamais l'app. Rien n'est effacé de `S.savedFoods`. */
  const _favVus=new Set();
  const favs=(S.savedFoods||[]).filter(f=>_n2Propose(f, f && f.t)).filter(f=>{
    let e; try{ e=JSON.stringify(Object.assign({}, f, {t:0})); }catch(x){ return true; }
    if(_favVus.has(e)) return false; _favVus.add(e); return true;
  }).map(f=>Object.assign(_itemListe(f),
    {portionWeightG:+f.portionWeightG>0?+f.portionWeightG:0, fav:true, _src:f, _ap:ap(f)}));
  const vus={};   // identité → listée (true : par une référence vérifiée ; false : par une qui ne l'est pas)
  favs.forEach(f=>{ const k=_n2CleLue(f._src); vus[k]=(vus[k]===true) || _n2Verifiee(f._ap); });
  /* « ✕ » masque une IDENTITÉ depuis le 23/10 (`id:…`, `nom:…`) ; un NOM nu, écrit avant, masque encore tout ce qui le porte.
     NV2-FIAB (24/10) : c'est une date de départ (`_n2Propose`) — et la remise à zéro en est une, pour tout. */
  const recent=[], lignes=(S.foodLog||[]).filter(e=>e&&typeof e==='object').sort((a,b)=>b.ts-a.ts);
  for(let j=0; j<lignes.length && favs.length+recent.length<12; j++){
    const e=lignes[j], nom=String((e&&e.name)||'').toLowerCase(); if(!nom) continue;
    const k=_n2CleLue(e);
    if(!_n2Propose(e, e.ts) || vus[k]===true) continue;
    const a=ap(e), v=_n2Verifiee(a);
    if((k in vus) && !v) continue;         // déjà listé, et celle-ci n'est pas plus fiable
    vus[k]=v;
    recent.push(Object.assign(_itemListe(e),
      {portionWeightG:+e.portionWeightG>0?+e.portionWeightG:0,
       origine:e.origine||null, sourceId:e.sourceId||null, etat:e.etat||null, fav:false, _src:e, _ap:a}));
  }
  return favs.concat(recent).slice(0,12);
}
function _renderFoodQuickList(){
  const el=document.getElementById('af-quick-list'); if(!el)return;
  _afQuickItems=_buildFoodQuickItems();
  if(!_afQuickItems.length){el.innerHTML='';return;}
  el.innerHTML='<div style="font-size:12px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;font-weight:700;margin-bottom:8px;">Mes aliments (récents & favoris)</div>'
    +'<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;">'
    +_afQuickItems.map((it,i)=>'<div style="background:var(--bg2);border-radius:12px;padding:9px 12px;display:flex;align-items:center;gap:8px;box-shadow:inset 0 0 0 1px var(--sep);">'
      +'<button onclick="toggleFavFood('+i+')" title="Favori" style="background:none;border:none;font-size:16px;cursor:pointer;flex-shrink:0;padding:0;line-height:1;color:'+(it.fav?'var(--gold)':'var(--t3)')+';">'+(it.fav?'★':'☆')+'</button>'
      +'<div onclick="quickFillFood('+i+')" style="flex:1;min-width:0;cursor:pointer;">'
        +'<div style="font-size:13px;font-weight:600;color:var(--t1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+_escFood(it.name)+'</div>'
        +'<div style="font-size:11px;color:var(--t3);">'+_n2TexteProposition(it._src||it, it._ap)+'</div>'
      +'</div>'
      +'<button onclick="quickAddFood('+i+')" style="background:var(--bg3);border:none;border-radius:8px;color:var(--red);font-size:12px;font-weight:700;padding:7px 11px;cursor:pointer;flex-shrink:0;">+ Ajouter</button>'
      +'<button onclick="deleteQuickFood('+i+')" title="Supprimer" style="background:none;border:none;color:var(--t3);font-size:15px;cursor:pointer;flex-shrink:0;padding:2px 3px;line-height:1;">✕</button>'
    +'</div>').join('')
    +'</div>';
}
// Supprime un aliment de la liste (avec confirmation) : favori → retiré des favoris ; récent → masqué des suggestions
function deleteQuickFood(i){
  const it=_afQuickItems[i]; if(!it)return;
  const nm=it.name||'';
  const msg=it.fav?('« '+nm+' » sera retiré de tes favoris.'):('« '+nm+' » n\'apparaîtra plus dans tes aliments récents.');
  const doit=()=>{
    /* ⭐⭐ INCIDENT DU 23/10 — on retire CET élément, jamais tout ce qui porte son nom : un favori se retire lui-même, et ce
       qu'on masque est son IDENTITÉ (`_n2Cle` : son code-barres, ou le nom d'un aliment qui n'en a pas). Mesuré le 23/10 :
       « ✕ » sur un favori d'avant V2 masquait, par le nom, le scan juste du même nom (B-NV2P P15 ⑬, ㉒). */
    if(it.fav){ const fs=S.savedFoods||[]; let j=fs.indexOf(it._src);
      if(j<0){ const js=JSON.stringify(it._src); j=fs.findIndex(f=>JSON.stringify(f)===js); }
      if(j>=0) fs.splice(j,1); }
    if(!S.hiddenFoods)S.hiddenFoods=[];
    const cle=_n2Cle(it._src||it).toLowerCase();
    /* NV2-FIAB (24/10) — on masque une IDENTITÉ à partir de MAINTENANT (une date de départ, `_nutMasquesNormaliser`) : tout ce
       qui a été noté avant ne revient plus, ni par « Déjà noté par toi », ni par la synchro, ni par un autre appareil ; ce qui
       est noté après revient de lui-même (re-noter, c'est le vouloir). Masque aussi un ex-favori pour qu'il ne revienne pas en « récent ». */
    S.hiddenFoods=_nutMasquesFusion(S.hiddenFoods, [{k:cle, t:Date.now()}]);
    persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
    _renderFoodQuickList(); toast('Supprimé de la liste','info');
  };
  if(typeof showConfirm==='function') showConfirm('Supprimer de la liste ?',msg,doit,'Supprimer');
  else doit();
}
/* 🗑️ `_unhideFood` (né avec « ✕ », élargi aux identités par D-111) EST RETIRÉ LE 24/10 (NV2-FIAB) — R30 : la raison est écrite là où il vivait. Il RETIRAIT un
   masquage quand on re-notait l'aliment. Les masquages sont maintenant des DATES (`_nutDepart`) : une ligne notée après « ✕ » est
   plus récente que lui, elle revient d'elle-même — sans rien retirer, donc sans qu'un autre appareil puisse le « remasquer ».
   ⛔ Ne pas le « réparer ». */
/* Un aliment est-il encore PROPOSÉ ? `quand` = l'instant où il a été noté (une ligne : `ts`) ou mis en favori (`t`). */
function _n2Propose(x, quand){ const d=_nutDepart(S.hiddenFoods, _n2Cle(x), x && x.name); return !d || (+quand||0) > d; }
/* ⚖️ LA QUANTITÉ SUR UN ALIMENT REPRIS DE « MES ALIMENTS » (ft-v1042) — Michel, 2 captures :
   « il faut absolument que je puisse mettre le poids sur les aliments réutilisés, qu'ils soient
   rentrés avec le code-barre, ou à la main ou encore avec l'IA ».
   ⛔⛔ 5ᵉ FOIS LE MÊME OUBLI, ET LE CODE LE DIT DÉJÀ DE LUI-MÊME : *« le mécanisme existait,
   posé d'un seul côté »* (ft-v973, v975, v984, v999). La reprise depuis le JOURNAL gère la
   quantité depuis ft-v984/999 ; celle-ci remplissait les 4 champs de macros et s'arrêtait.
   ⭐ R13/R2 — RIEN N'EST RÉINVENTÉ : on emprunte exactement le chemin de la reprise du journal.
   `_bcNutr` + `af-bc-row` quand un pour-100 g existe (scan, recherche, CIQUAL) ; sinon
   `_afMajAncre()` prend le relais avec ses portions (½ · 1 · 1½ · 2 · 3), qui sont vraies
   quelle que soit la portion de départ. Les deux ne s'affichent jamais ensemble.
   ⛔ ET ON NE RECALCULE PAS LES MACROS EN ARRIVANT (même raison qu'en ft-v984) : elles sont
   déjà justes, et la personne a pu les corriger à la main. Le recalcul part au premier
   changement de quantité, quand elle le demande. */
function quickFillFood(i){
  /* 🥗 V2 (jalon 4) — la reprise passe par le moteur (`_n2Reprendre`) : une fiche de confiance remplit le bloc
     « Quantité » (la quantité d'avant en PASTILLE, ft-v1051) ; sinon le nom et les valeurs, telles quelles, et la
     quantité se choisit sans rien recalculer. ⛔ RESET puis HYDRATATION (ft-v1180) : l'aliment d'avant est oublié. */
  try{ _afOublierAliment(); }catch(e){}
  const it=_afQuickItems[i]; if(!it)return;
  _n2Apres([it._src||it], ()=>{
    if(!_n2Reprendre(it._src||it, 'liste')) return;
    _afFavSource=it.fav ? it._src : null; _afFavMontrer();   // NV2-FIAB : un favori repris peut se corriger
    /* D-101 ① / D-103 : rien n'est pré-rempli — la quantité se CHOISIT (« Pré-rempli » disait le contraire). */
    const pas=['af-bc-last','af-prop-pastille'].some(id=>{ const b=document.getElementById(id); return !!b && b.offsetParent!==null; });
    if(_afRepriseVide){ toast(_afRepriseVide.bloquee ? _afRepriseVide.texte : _N2_VIDE,'info'); return; }   // NUT-REF-HIST-02 : une fiche bloquée DIT sa vraie raison, pas « ni quantité ni valeurs »
    toast('Repris — choisis la quantité ('+(pas?'touche la pastille ou tape-la':'tape-la')+'), puis « Ajouter au journal » ✅','info');
  }, true);   // NIDT : la table CIQUAL d'abord si le nom a un candidat CIQUAL dans le journal
}
function quickAddFood(i){
  /* 🥗 V2 (jalon 4) — « + Ajouter » RE-NOTE l'aliment tel quel, par le moteur, sans lire l'écran (D-094) :
     une fiche de confiance recalcule depuis la fiche ; sinon nom, valeurs et quantité sont recopiés ENSEMBLE et la
     ligne le dit (`reprise-non-verifiee`). ⛔ Sans quantité valide (aucune, sans unité, portion sans poids), on
     ne complète rien : l'écran s'ouvre pré-rempli et demande la quantité. */
  try{ _afOublierAliment(); }catch(e){}
  const it=_afQuickItems[i]; if(!it)return;
  _n2Apres([it._src||it], ()=>{
    const r=_n2Reajouter(it._src||it, _afMealActif(), _journalJourActif(), 'quickAddFood');
    if(!r.ok && r.aCompleter){
      quickFillFood(i);
      toast(_afRepriseVide ? 'Rien n\'a été ajouté. '+_N2_VIDE
                           : 'Combien en as-tu mangé ? La quantité de la dernière fois n\'est pas connue — choisis-la, puis « Ajouter » ✅','info');
      return;
    }
    /* ⭐⭐ INCIDENT DU 23/10 — une référence qui ne peut pas être re-notée TELLE QU'ELLE S'AFFICHE ne l'est pas en silence
       (mesuré : un favori affiché 400 kcal écrivait 480 ; un favori à 26 g de protéines recopiait son erreur). L'écran s'ouvre
       sur elle : la personne y voit les valeurs, choisit, et confirme par « Ajouter » — rien n'est écrit sans ce geste. */
    if(!r.ok && r.incoherente){
      quickFillFood(i);
      toast('⚠️ À vérifier — « '+String(it.name||'').slice(0,40)+' » : '+String(r.raison.texte||'').replace(/[.\s]+$/,'')+'. Rien n\'a été ajouté : vérifie les valeurs (ou scanne le produit), puis « Ajouter ».','info');
      return;
    }
    if(!r.ok){ toast(_n2Message(r),'error'); return; }
    const _sauve=_journalPersister();   // NUT-REF-HIST-02 (3B) : le succès n'est dit que si le journal a été écrit sur le téléphone
    closeAddFood(); renderFoodJournal();
    try{ if(typeof renderNutrition==='function')renderNutrition(); }catch(e){}
    toast(_sauve ? _afToastAjout() : _N_MSG_JOURNAL, _sauve ? 'success' : 'error');
  });
}
function toggleFavFood(i){
  const it=_afQuickItems[i]; if(!it)return;
  if(!S.savedFoods)S.savedFoods=[];
  /* ⭐⭐ INCIDENT DU 23/10 — L'ÉTOILE AGIT SUR CET ÉLÉMENT, JAMAIS SUR UN NOM. Avant, elle cherchait un favori du même NOM et
     le RETIRAIT : mesuré, l'étoile d'un scan juste supprimait le favori faux du même nom sans créer le bon, et de deux
     yaourts du même nom (deux codes-barres) un seul pouvait être favori. Un favori se retire lui-même ; une ligne devient un
     favori — à côté d'un favori du même nom s'il y en a un (ils sont deux aliments, ou l'un vérifié et l'autre non). */
  if(it.fav){
    let idx=S.savedFoods.indexOf(it._src);
    if(idx<0){ const js=JSON.stringify(it._src); idx=S.savedFoods.findIndex(f=>JSON.stringify(f)===js); }
    if(idx>=0){
      /* NANC : un doublon exact (même favori, copie d'un autre appareil) est retiré avec lui — sinon l'étoile éteinte le ferait revenir. */
      const eq=f=>{ try{ return JSON.stringify(Object.assign({}, f, {t:0}))===JSON.stringify(Object.assign({}, it._src, {t:0})); }catch(x){ return false; } };
      S.savedFoods.splice(idx,1);
      for(let k=S.savedFoods.length-1;k>=0;k--) if(eq(S.savedFoods[k])) S.savedFoods.splice(k,1);
      toast('Retiré des favoris','info'); }
  }
  else {
    const s=it._src||it;
    const fav=_favDepuisLigne(s);
    /* NV2-FIAB (24/10) : l'instant où il devient favori — c'est ce qui le distingue des favoris d'avant une remise à zéro ou
       un « ✕ » (`_nutFavorisVivants`), sur cet appareil comme sur les autres. */
    fav.t=Date.now();
    S.savedFoods.push(fav);
    toast('Ajouté aux favoris ⭐','success');
  }
  persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  _renderFoodQuickList();
}
/* Le favori que devient une ligne (une ligne du journal, ou ce que l'écran vient de construire) — un seul constructeur (R2) :
   l'étoile, et la correction d'un favori (NV2-FIAB). */
function _favDepuisLigne(s){
  {   // ce bloc garde l'indentation d'origine de ces lignes (sorties de `toggleFavFood`) : des contrôles négatifs les ancrent
    const fav=Object.assign(_itemListe(s), {portionWeightG:+s.portionWeightG>0?+s.portionWeightG:null});
    /* L'identité du produit suit (son code-barres) : sans elle, le favori redeviendrait « un nom » (`_n2Cle`). */
    if(typeof s.sourceId==='string' && s.sourceId){ fav.sourceId=s.sourceId; fav.etat=s.etat||null; }
    /* 🥗 V2 : un favori pris sur une ligne V2 garde de quoi rester un MODÈLE de confiance (sa fiche, sa
       provenance, sa quantité) — copiés, jamais partagés avec la ligne. Un favori ancien reste tel qu'il était. */
    if(s && s.n2 && s.n2.s===1){
      fav.sourceId=s.sourceId||null; fav.etat=s.etat||null;
      const n2={s:1, m:s.n2.m};
      if(s.n2.f) n2.f=JSON.parse(JSON.stringify(s.n2.f));
      if(s.n2.pv) n2.pv=JSON.parse(JSON.stringify(s.n2.pv));
      /* D-103 : ses corrections aussi — sans elles, le favori d'une ligne corrigée n'était plus « fiable » (« 2 portions » sans
         gramme là où sa ligne dit « 2 portions (200 g) ») et « + Ajouter » réécrivait le calcul au lieu de la valeur corrigée. */
      if(Array.isArray(s.n2.corr) && s.n2.corr.length && !(s.n2.f && NUT2.verrouillee({source:s.n2.f.src, fiab:s.n2.f.fiab}))) n2.corr=JSON.parse(JSON.stringify(s.n2.corr));   // 🔒 NUT-VERROU-01 : jamais sur une fiche identifiée (source CIQUAL / Open Food Facts / enseigne, « estimée » comprise)
      fav.n2=n2;
    }
    return fav;
  }
}
/* ⭐ NV2-FIAB (24/10/2026) — CORRIGER UN FAVORI. Michel : *« une saisie personnelle doit pouvoir être corrigée ou retirée sans
   réécrire rétroactivement le journal »* ; Principal (N2) : *« un favori ne peut que s'étoiler ou se retirer, jamais se
   corriger »* — le favori à 26 g de protéines pour 156 kcal (M4) restait faux pour toujours.
   ⭐ Le favori repris dans l'écran d'ajout (`quickFillFood`) s'y corrige comme une saisie : on choisit une fiche (scan, recherche,
   étiquette) ou on retouche les valeurs, on pose la quantité — puis « ⭐ Corriger ce favori » le REMPLACE par ce que l'écran
   construit, par le MOTEUR (mêmes refus qu'« Ajouter » : pas de quantité, pas d'écriture).
   ⛔ Le journal n'est pas touché. ⛔ Les anciennes copies de ce favori (un autre téléphone, le serveur) ne reviennent pas : son
   identité est masquée à l'instant de la correction, et le favori corrigé est daté juste après (`_nutDepart`). */
let _afFavSource=null;   // le favori repris dans l'écran (null sinon) — rendu par `_afOublierAliment`
function _afFavMontrer(){ const b=document.getElementById('af-fav-maj'); if(b) b.style.display=_afFavSource?'block':'none'; }
function majFavoriDepuisEcran(){
  const fs=S.savedFoods||[], i=fs.indexOf(_afFavSource);
  if(!_afFavSource || i<0){ toast('Ce favori n\'existe plus — rien n\'a été changé.','error'); return false; }
  const name=String((document.getElementById('af-desc')||{}).value||'').trim(), vals=_n2LireChamps('af');
  if(!name){ toast('Donne un nom à l\'aliment','error'); return false; }
  if(!Object.keys(vals).length){ toast('Renseigne au moins les calories','error'); return false; }
  const row=document.getElementById('af-bc-row'), bc=!!(row && row.style.display!=='none' && _bcNutr);
  if(bc && !(_bcQtyPose && numFR((document.getElementById('af-bc-grams')||{}).value)>0)){
    toast('Combien en as-tu pour ce favori ? Touche une pastille ou tape ton poids.','error'); return false; }
  const en=_n2EntreeEcran(name, vals, bc); if(!en.ok){ toast(en.message,'error'); return false; }
  const r=NUT2.ligneNouvelle(en.entree); if(!r.ok){ toast(_n2Message(r),'error'); return false; }
  const t=Date.now(), ancien=fs[i], fav=_favDepuisLigne(r.ligne);
  fav.t=t+1;
  S.hiddenFoods=_nutMasquesFusion(S.hiddenFoods, [{k:_n2Cle(ancien).toLowerCase(), t:t}]);
  fs[i]=fav;
  _afFavSource=null; _afFavMontrer();
  persist(); if(typeof _cloudSyncDebounced==='function') _cloudSyncDebounced();
  _renderFoodQuickList();
  toast('Favori corrigé ⭐ — ton journal n\'a pas changé.','success');
  return true;
}
function _renderAfMealChips(){
  const el=document.getElementById('af-meal-chips');if(!el)return;
  el.innerHTML=FOOD_MEALS.map(m=>{
    const sel=m.k===_afMealActif();
    /* ⚠️ 64 px ET NON 70 (03/09/2026) — mesuré, pas ajusté à l'œil : sur un écran de 390 px il
       reste 358 px utiles, et 5 puces à 70 px plus leurs écarts en demandent 374. Elles se
       cassaient donc en 4 + 1, ce qui faisait une bande de 114 px au lieu de 56 — supportable
       tant qu'elle défilait, permanent depuis qu'elle est fixe. À 64 px les cinq tiennent sur
       une ligne (344 px). ⛔ Sur les grands iPhone rien ne change : `flex:1` répartit toute la
       largeur, la valeur minimale n'est jamais atteinte. */
    return`<button onclick="setFoodMeal('${m.k}')" style="flex:1;min-width:64px;padding:9px 6px;border-radius:12px;border:1px solid ${sel?'var(--red)':'var(--sep)'};background:${sel?'rgba(255,45,85,.12)':'var(--bg2)'};color:${sel?'var(--red)':'var(--t2)'};font-size:12px;font-weight:${sel?700:500};cursor:pointer;font-family:var(--font);touch-action:manipulation;">${m.ic}<br>${m.lbl}</button>`;
  }).join('');
}
function setFoodMeal(k){_afMeal=k;_renderAfMealChips();}
/* 🍽️⛔⛔ LA CONFIRMATION DIT DANS QUEL REPAS L'ALIMENT EST TOMBÉ (03/09/2026) — c'est la
   seconde moitié de la phrase de Michel : « pareil quand on rentre un aliment, quel est le
   jour de la journée choisi ».
   ⛔ CE N'ÉTAIT PAS UN DÉTAIL D'ÉCRITURE, parce que le repas est le plus souvent DEVINÉ :
   `_afMeal` est pré-réglé sur l'heure (avant 11 h → Petit-déj). L'app annonçait donc
   « Ajouté au journal » sur un rangement qu'elle avait choisi seule, sans jamais le nommer —
   et l'erreur se découvrait plus tard, dans le Journal, sans qu'on sache d'où elle venait.
   *Une supposition qu'on ne montre pas est une décision prise à la place de la personne* (R29).
   ⭐⭐ ET LA RÈGLE EXISTAIT DÉJÀ — POUR UN SEUL DES TROIS CHEMINS (R8, la jumelle). « Tes repas
   habituels » (`rejouerRepas`) nomme le moment depuis ft-v1052, avec ce commentaire : *« sans
   ça, on ne peut pas vérifier d'un coup d'œil que le tap a bien porté là où on voulait »*. Les
   deux autres chemins d'ajout — la reprise d'un favori et le formulaire — disaient toujours
   « Ajouté au journal ». *Une règle écrite pour un chemin et pas pour ses jumeaux est une règle
   à moitié appliquée*, et c'est la 4ᵉ fois cette semaine.
   ⛔ UN SEUL PROPRIÉTAIRE (R2) : on réutilise `_foodMealInfo`, déjà l'unique lecteur de
   `FOOD_MEALS` — on ne refait pas un `find` à côté, sinon « Collation 2 » finirait par
   s'appeler autrement ici que dans les puces et dans le Journal.
   ⚠️ Et la distinction « aujourd'hui / jour consulté » est GARDÉE : elle protège d'un aliment
   noté sur le mauvais JOUR, ce que le nom du repas ne dit pas. */
function _afToastAjout(){
  const mi=(typeof _foodMealInfo==='function')?_foodMealInfo(_afMealActif()):null;
  const ou=(mi&&mi.lbl)?mi.lbl:'journal';
  return (_journalJourActif()===today()) ? ('Ajouté · '+ou+' 🍽️')
                                         : ('Ajouté · '+ou+', jour consulté 🍽️');
}
// ─── LECTURE ÉTIQUETTE NUTRITIONNELLE PAR PHOTO (IA vision) ──────────────────
// Redimensionne un fichier image en base64 JPEG (sans le préfixe data:) — assez net pour lire les chiffres.
function _resizeToB64(file, maxPx, quality){
  return new Promise((res,rej)=>{
    const reader=new FileReader();
    reader.onload=e=>{
      const img=new Image();
      img.onload=()=>{
        try{
          const scale=Math.min(1, (maxPx||1100)/Math.max(img.width,img.height));
          const c=document.createElement('canvas');
          c.width=Math.round(img.width*scale); c.height=Math.round(img.height*scale);
          c.getContext('2d').drawImage(img,0,0,c.width,c.height);
          res(c.toDataURL('image/jpeg', quality||0.85).split(',')[1]);
        }catch(err){rej(err);}
      };
      img.onerror=rej; img.src=e.target.result;
    };
    reader.onerror=rej; reader.readAsDataURL(file);
  });
}
function readFoodLabel(){
  if(!S.url){toast('Connexion requise','error');return;}
  if(!S.premium){
    if(window._premiumPending){toast('Vérification premium en cours…','info');return;}
    if(_foodAiEpuise('nutrition.label.ai')){showFoodWall();return;}
  }
  const inp=document.getElementById('af-label-input'); if(inp){inp.value='';inp.click();}
}
async function onFoodLabelFile(input){
  const f=input.files&&input.files[0]; if(!f)return;
  if(!S.premium&&_foodAiEpuise('nutrition.label.ai')){showFoodWall();return;}
  toast('Lecture de l\'étiquette…','info');
  try{
    const b64=await _resizeToB64(f, 1100, 0.85);
    const r=await fetch(_aiUrl('foodLabel'),{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'foodLabel',image:{data:b64,type:'image/jpeg'},email:S.email||''})});
    const d=await r.json();
    if(!d||d.status!=='ok'){toast('Étiquette illisible — rapproche-toi, éclaire, ou saisis à la main','error');return;}
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (photo d'etiquette). */
  try{ _afOublierAliment(); }catch(e){}
    _bcNutr=_ref100(d.name||'Produit', d.kcal100, d.prot100, d.carbs100, d.fat100,
                    {origine:'etiquette'});
    /* ⛔⛔ LA JUMELLE (ft-v1163, R8) — même défaut, même correctif, un seul propriétaire.
       Michel : *« ça risque de merder aussi pour le scan du code-barres ou l'étiquette,
       c'est pareil »*. Il avait raison : cette ligne était le clone exacte de celle du
       code-barres. ⭐ Et ici la photo est DÉJÀ dans la main de la personne — lui proposer
       de recopier les valeurs pour 100 g est la suite la plus naturelle qui soit. */
    if(!_bcNutr.kcal100&&!_bcNutr.prot100&&!_bcNutr.carbs100&&!_bcNutr.fat100)
      return _bcSansValeurs(_bcNutr.name, {saisie:'photo-ia', origine:'etiquette',
        cause:'Les valeurs n\'ont pas été lues sur la photo.'});
    /* ⚖️⛔ LA PORTE JUMELLE (R8) — même défaut, même correctif, le même jour. La photo
       d'étiquette remplissait le champ avec `d.serving`, ou 100 par défaut : c'est exactement
       ce que faisait `_offRemplirFormulaire`. *Corriger une porte et pas sa jumelle est la faute
       que ce fichier recense dix fois.* */
    /* 🔀 ft-v1204 — DEUXIÈME PORTE MIGRÉE SUR LE HUB, et c'est celle que son propre commentaire
       dénonçait depuis ft-v1163 : *« c'est exactement ce que faisait `_offRemplirFormulaire` »*.
       Mesuré avant de toucher : elle recopiait **8 des 13 gestes** de l'autre porte, à
       l'identique, et en omettait 5 — d'où un hub qui ne prend QUE les 8.
       ⛔ Les trois libellés restent ICI : ils disent *d'où vient* le nombre proposé, et cette
       porte-là le sait (« lu sur l'étiquette »), le hub non. */
    _afPreparerEcran(_bcNutr, d.serving, 'lu sur l\'étiquette', 'l\'étiquette',
                     ' (lu sur l\'étiquette)');
    _afSetSrc({saisie:'photo-ia',origine:'etiquette',
      per100:_per100De(_bcNutr),
      attendu:_afLuFormulaire()});
    _foodAiConsomme('nutrition.label.ai');
    toast('Étiquette lue ✅ — ajuste la quantité','success');
  }catch(e){toast('Erreur : '+(e.message||e),'error');}
}
// ─── Photo du code-barres → l'IA lit les CHIFFRES → recherche produit (gratuite) ───
// Même logique que la lecture d'étiquette : 1 essai IA pour lire le numéro,
// puis la recherche produit + score santé sont gratuites (Open Food Facts).
function scanBarcodeIA(){
  if(!S.url){toast('Connexion requise','error');return;}
  if(!S.premium){
    if(window._premiumPending){toast('Vérification premium en cours…','info');return;}
    if(_foodAiEpuise('nutrition.barcode.aiFallback')){showFoodWall();return;}
  }
  const inp=document.getElementById('af-bc-photo-input'); if(inp){inp.value='';inp.click();}
}
async function onBarcodePhotoIA(input){
  const f=input.files&&input.files[0]; if(!f)return;
  if(!S.premium&&_foodAiEpuise('nutrition.barcode.aiFallback')){showFoodWall();return;}
  toast('Lecture du code-barres…','info');
  try{
    const b64=await _resizeToB64(f, 1100, 0.85);
    const r=await fetch(_aiUrl('readBarcode'),{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'readBarcode',image:{data:b64,type:'image/jpeg'},email:S.email||''})});
    const d=await r.json();
    if(!d||d.status!=='ok'||!d.barcode){toast('Code-barres illisible — rapproche-toi, éclaire bien, ou tape les chiffres','error');return;}
    /* L'IA a lu le numéro → décompte 1 essai sur SON pot, la recherche produit reste gratuite.
       ⛔ Depuis le 19/09 ce pot lui est PROPRE : lire un code-barres par l'IA ne retire plus
       rien à la lecture d'étiquette ni au repas décrit. */
    _foodAiConsomme('nutrition.barcode.aiFallback');
    const mi=document.getElementById('af-bc-manual');if(mi)mi.value=d.barcode;
    /* ⚠️ CE SONT DES CHIFFRES LUS PAR UN MODÈLE, PAS DÉCODÉS : aucune clé de contrôle n'a été
       vérifiée par le lecteur. On applique donc le même contrôle qu'à une saisie clavier —
       un « 8 » pris pour un « 6 » donnerait le produit de quelqu'un d'autre, en silence. */
    const _dout=(_eanValide(d.barcode)===false);
    if(_dout) toast('⚠️ Le numéro lu semble incomplet — vérifie bien le nom du produit trouvé','info');
    await _lookupBarcode(d.barcode, 'photo-code-ia', _dout);
  }catch(e){toast('Erreur : '+(e.message||e),'error');}
}
async function estimateFoodAI(){
  const desc=(document.getElementById('af-desc').value||'').trim();
  if(!desc){toast('Décris d\'abord ce que tu as mangé','error');return;}
  if(!S.url){toast('Connexion requise','error');return;}
  // Limite gratuit : ~1 semaine de notes IA. La saisie manuelle reste illimitée.
  if(!S.premium){
    if(window._premiumPending){toast('Vérification premium en cours…','info');return;}
    if(_foodAiEpuise('nutrition.mealEstimate.ai')){showFoodWall();return;}
  }
  const btn=document.getElementById('af-ai-btn');
  if(btn){btn.disabled=true;btn.textContent='⏳ Estimation…';}
  try{
    const r=await fetch(_aiUrl('estimateFood'),{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'estimateFood',description:desc,email:S.email||''})});
    const d=await r.json();
    if(!d||d.status!=='ok'){toast('Erreur IA : '+(d&&d.error||d&&d.message||'réessaie'),'error');return;}
    document.getElementById('af-kcal').value=d.kcal||0;
    document.getElementById('af-prot').value=d.prot||0;
    document.getElementById('af-carbs').value=d.carbs||0;
    document.getElementById('af-fat').value=d.fat||0;
    /* 🔬⭐⭐ ft-v1232 — LE REPAS DÉCRIT PASSE ENFIN PAR `_ref100`, LE RÉSOLVEUR DE ft-v1207.
       ⛔⛔ CE N'ÉTAIT PAS UN OUBLI : le commentaire d'origine justifiait l'exemption par
       *« l'IA ne donne PAS de valeur au 100 g … inventer un `per100` ici ferait passer une
       estimation pour une mesure »*. **La mesure a rendu cette raison caduque** : un `per100`
       est DÉJÀ écrit sur la ligne (par `_per100Derive`, en aval) dans 4 cas sur 6 — il ne
       manquait que le passage par le résolveur.
       👉 ***Le vrai défaut mesuré est R4 : l'avertissement existait à l'ÉCRAN et n'atteignait
       jamais la DONNÉE.*** Face à la même incohérence, un écrivain CIQUAL enregistre
       `DERIVE_ESTIMABLE · brut 60 · retenu 215 · plancher_energetique` ; le repas décrit
       enregistrait `fiab: null`, **6 fois sur 6**.
       ⛔ ON NE DUPLIQUE RIEN : `_ref100` reste le propriétaire unique, `_resoudreNutrition`
       n'est pas touché, et `origine:'ia'` n'est pas une origine utilisateur — un modèle qui
       propose un chiffre n'est pas la personne qui l'a tapé. */
    const _iaLa=x=>(x!==undefined&&x!==null&&x!==''&&isFinite(+x));
    const _iaG=(d.g>0&&d.g<=5000)?+d.g:0;
    /* ⛔⛔ L'ABSENCE SE TRANSPORTE, ELLE NE DEVIENT PAS UN ZÉRO — mesuré : une réponse sans
       glucides écrivait `0` dans le champ (`d.carbs||0`), et *une macro absente devenue 0 par
       défaut passe pour une vraie valeur* (R29, la distinction même que `presents` protège).
       On repart donc de la réponse BRUTE, jamais des champs qu'on vient de remplir. */
    const _iaV=x=>_iaLa(x)?(_iaG?_per100d1((+x)*100/_iaG):+x):undefined;
    const _iaRef=_ref100(d.name||desc, _iaV(d.kcal), _iaV(d.prot), _iaV(d.carbs), _iaV(d.fat),
                         {normaliser:false, origine:'ia', champ:'estimation-ia', maxNom:80});
    if(d.name)document.getElementById('af-desc').value=d.name;
    /* ⚖️ LE POIDS QUE L'IA A SUPPOSÉ (ft-v975) — Michel : « je ne peux pas mettre de poids ».
       ⛔ Jamais inventé : `g` absent laisse `_afIaGrammes` à 0, et le bloc se rabat sur des
       portions plutôt que d'afficher un poids que personne n'a donné (R29). */
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (estimation IA). */
  try{ _afOublierAliment(); }catch(e){}
    /* ⛔⛔ LA RÉFÉRENCE SE POSE **APRÈS** L'OUBLI, ET L'ORDRE EST TOUT — `_afOublierAliment()`
       remet `_bcNutr` et `_afFiab` à zéro : posée avant, la trace était effacée dans la
       milliseconde. *Un marqueur posé avant le nettoyage ne survit pas au nettoyage* (R15). */
    if(_iaG){
      /* ⭐ UN POIDS SUPPOSÉ PAR L'IA DONNE UN VRAI POUR-100 g : la porte se comporte alors
         exactement comme les 8 autres — `_bcNutr` est posé, l'écran explique par la branche
         🔬 de `_coherenceKcal`, et la trace part avec la ligne. */
      /* 🥗⛔ V2 (jalon 4) — PLUS DE `_bcNutr` POUR UNE ESTIMATION. Posé ici, il faisait disparaître le bloc de
         quantité (le bloc « Quantité » ne s'ouvrait pas, celui du dessous se cachait) : la ligne partait sans
         quantité. L'estimation reste ce qu'elle est — des valeurs POUR le poids supposé — et ce poids devient une
         pastille dans le bloc sous les valeurs. ⭐ Le verdict du résolveur, lui, part toujours avec la ligne
         (`_afFiab`, ft-v1232) ; une énergie substituée reste celle que l'écran montre. */
      _afFiab=_iaRef.fiab||null;
      if(_iaRef.fiab&&(_iaRef.fiab.etat==='ALTERNATIVE_FIABLE'||_iaRef.fiab.etat==='DERIVE_ESTIMABLE'))
        document.getElementById('af-kcal').value=Math.round(_iaRef.fiab.kcal*_iaG/100);
    }else{
      /* ⛔⛔ SANS POIDS, PAS DE POUR-100 g — et on n'en invente pas (la décision d'origine reste
         juste sur ce point). La LOI, elle, est invariante d'échelle : `E ≥ 4P + 9L` vaut sur un
         total de portion comme sur 100 g. On récolte donc le VERDICT et on le transporte…
         ⛔ …sans rien réécrire : la branche 🔬 qui explique une substitution lit `_bcNutr`, qui
         est absent ici. *Une correction qu'aucun écran n'explique est une correction
         silencieuse*, et c'est interdit (ft-v1207). On CLASSE, on ne remplace pas — exactement
         ce que le résolveur fait déjà pour `manuel`/`reprise`/`historique`. */
      /* ⛔⛔ ET LE VERDICT NE DOIT PAS MENTIR SUR CE QUI A ÉTÉ RETENU. Mesuré sur ma propre
         première version : la ligne gardait 120 kcal pendant que sa trace annonçait
         `retenu: 430`. *Une trace qui dit « on a retenu 430 » à côté d'une donnée à 120 est
         pire qu'une absence de trace* — elle rend la reconstruction fausse, et c'est
         exactement ce que `brut`/`retenu` existent pour empêcher.
         ⭐ On emploie donc le vocabulaire que le résolveur a DÉJÀ pour « classé, pas
         réécrit » — celui qu'il applique aux origines utilisateur : `NON_RESOLU` +
         `observation`, avec `retenu = brut`. */
      const _zf=(_iaRef&&_iaRef.fiab)||null;
      _afFiab=(_zf&&_zf.etat!=='COHERENT')
        /* ⚠️ `confiance` décrit la valeur RETENUE — et celle qu'on retient est celle de la
           source, pas une dérivée. Laisser `derivee` aurait décrit un calcul qu'on a
           justement refusé de faire. */
        ? Object.assign({}, _zf, {etat:'NON_RESOLU', methode:'observation',
                                  kcal:_zf.brut, confiance:'source'})
        : _zf;
    }
    _afCoherence();        // une estimation IA incohérente se voit tout de suite
    window._afIaGrammes=(d.g>0&&d.g<=5000)?d.g:0;
    window._afIaDesc=(document.getElementById('af-desc')||{}).value||'';
    _afMajAncre(true);   // estimation IA : la source change
    /* ⚠️ ON ENREGISTRE L'ORIGINE — et depuis ft-v1232, AUSSI LE VERDICT DU RÉSOLVEUR. La
       phrase d'avant (« inventer un `per100` ici ferait passer une estimation pour une
       mesure ») reste vraie et tient toujours quand l'IA ne donne pas de poids : c'est
       exactement pourquoi `_bcNutr` n'est posé que dans l'autre branche. */
    /* ⚠️⛔ LE POUR-100 g REPART PAR SON CANAL EXISTANT, ET C'EST UNE RÉGRESSION QUE J'AI
       INTRODUITE PUIS MESURÉE : en posant `_bcNutr`, l'ancre passe au bloc « grammes » et la
       branche `_afRef.u==='g'` de `_provFood` ne dérivait plus rien — la ligne perdait son
       `per100`, qu'elle portait avant ce chantier. `_afSrc.per100` est le canal prévu pour ça
       (R13), et la valeur transmise est celle RÉELLEMENT retenue par le résolveur. */
    _afSetSrc(Object.assign({saisie:'ia-texte',origine:'ia'},
      {attendu:_afLuFormulaire()}));
    _foodAiConsomme('nutrition.mealEstimate.ai');
    _renderAfAiNote();
    toast('Estimé ✅ — ajuste si besoin','success');
  }catch(e){toast('Erreur réseau : '+e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='🤖 Estimer les calories avec l\'IA';}}
}
/* ═══ 🔍 UN AUTRE COMPLÉMENT — identification, PAS un conseil (22/08/2026) ═════════════════
   Michel : « si tu veux, j'ai aussi les compléments alimentaires », après avoir fourni le
   registre officiel Compl'Alim (data.gouv.fr, 5 fichiers, 142 928 déclarations).
   ⛔⛔ APPROCHE VOLONTAIREMENT SIMPLIFIÉE, décidée avec Michel : *« je ne demande pas à ce que
   tout soit détaillé, mais peut-être simplifier l'approche »*. On ne garde QUE l'identification
   — nom, marque, catégorie déclarée. AUCUNE dose, AUCUNE mise en garde, AUCUNE composition :
   les afficher rapprocherait l'app du conseil sur des substances (seule la créatine a ce
   traitement aujourd'hui, avec des précautions écrites à la main et sourcées ANSES). C'est une
   fiche D'IDENTIFICATION — « est-ce le bon produit ? » — pas un moteur de recommandation.
   ⚠️ CE N'EST PAS UNE BASE NUTRITIONNELLE : Compl'Alim ne donne aucune valeur kcal/protéines/
   glucides/lipides (vérifié dans le fichier). Pour les valeurs nutritives d'un complément
   (whey, barre…), c'est Open Food Facts qu'il faut chercher — déjà branché (ft-v956).
   ⛔ ET CE N'EST QU'UNE RECHERCHE, PAS UN JOURNAL : rien n'est enregistré nulle part. Construire
   un suivi quotidien pour un complément arbitraire (dose, seuils, historique) est un tout autre
   chantier, non demandé — la créatine et la whey le font déjà pour ce qui est courant.
   ⛔⛔ CHARGÉE À LA DEMANDE, JAMAIS AU DÉMARRAGE — même règle que CIQUAL (règle d'or #4).
   ⚠️ SOURCE : Compl'Alim (déclarations officielles), data.gouv.fr. Licence à confirmer — la
   mention affichée le dit en l'état, sans citer un texte de licence que je n'ai pas pu vérifier
   depuis cette session (réseau bloqué). Conversion : `tools/complalim.py`. */
let _compl=null, _complEnCours=null, _complSuggTimer=null;
async function _complCharger(){
  if(_compl) return _compl;
  if(_complEnCours) return _complEnCours;
  _complEnCours=(async()=>{
    try{
      const r=await fetch('data/complalim.json',{headers:{'Accept':'application/json'}});
      if(!r.ok) throw new Error('HTTP '+r.status);
      const d=await r.json();
      if(!d||!Array.isArray(d.a)) throw new Error('format');
      _compl=d; return d;
    }catch(e){ _complEnCours=null; return null; }   // jamais bloquant
  })();
  return _complEnCours;
}
/* Même logique que `_ciqualChercher` (R13) : tous les mots tapés doivent être présents, dans
   n'importe quel ordre. */
function _complChercher(q, max, brut){
  if(!_compl) return [];
  if(!brut) return _afSinonAliment(q, x=>_complChercher(x, max, true));   // NUT-LOT-B : la quantité ne cache plus l'aliment
  const mots=_afMots(q);                      // R2 : un seul propriétaire (ft-v1119)
  if(!mots.length) return [];
  const out=[];
  for(const a of _compl.a){
    const n=_afNorm(a[0]+' '+(a[1]||''));
    // ⭐ R2 : même définition de « correspondre » que CIQUAL et que son journal (ft-v963).
    const r=_afRang(mots, n);
    if(!r) continue;
    out.push([r[0], r[1], a[0].length, a]);
    if(out.length>400) break;
  }
  out.sort((x,y)=> x[0]-y[0] || x[1]-y[1] || x[2]-y[2]);
  return out.slice(0, max||6).map(x=>x[3]);
}
function _complSuggRendu(liste){
  const el=document.getElementById('compl-sugg'); if(!el) return;
  if(!liste || !liste.length){ el.innerHTML=''; return; }
  let h='<div style="border:1px solid var(--sep);border-radius:12px;background:var(--bg2);overflow:hidden;">';
  liste.forEach(a=>{
    const cats=(a[2]||[]).join(' · ');
    h+='<div style="padding:9px 11px;border-bottom:1px solid var(--sep);">'
      +'<div style="font-size:13.5px;color:var(--t1);font-weight:600;">'+a[0]+'</div>'
      +(a[1]?'<div style="font-size:11.5px;color:var(--t3);">'+a[1]+'</div>':'')
      +(cats?'<div style="font-size:11px;color:var(--green);margin-top:2px;">'+cats+'</div>':'')
      +'</div>';
  });
  h+='<div style="font-size:10.5px;color:var(--t3);padding:6px 11px 8px;">Identification : Compl\'Alim — data.gouv.fr</div></div>';
  el.innerHTML=h;
}
function _complSuggInput(){
  const q=(document.getElementById('compl-desc')||{}).value||'';
  if(_afNorm(q).length<_AF_SUGG_MIN){ _complSuggRendu([]); return; }
  _complCharger().then(()=>{
    const enCours=(document.getElementById('compl-desc')||{}).value||'';
    if(_afNorm(enCours)!==_afNorm(q)) return;      // la frappe a continué : résultat périmé
    _complSuggRendu(_complChercher(q,6));
  });
}
/* ═══ 🥗 LA BASE CIQUAL — LES ALIMENTS GÉNÉRIQUES (22/08/2026) ════════════════════════════
   Michel a fourni `Table_Ciqual_2025_complete.xlsx` après ft-v956 : Open Food Facts ne rend que
   des PRODUITS DE MARQUE, jamais « banane » tout court. C'est la brique 1 du dossier nutrition.
   ⚠️ SOURCE : table Ciqual 2025, ANSES — Licence Ouverte / Etalab. La réutilisation est libre
   **à condition de citer la source** : la mention est affichée dans la liste, ce n'est pas
   optionnel. Conversion : `tools/ciqual.py` (les 4 formes de valeur y sont expliquées).
   ⛔⛔ CHARGÉE À LA DEMANDE, JAMAIS AU DÉMARRAGE — 250 Ko (68 Ko gzippés). La règle d'or #4 dit
   que l'app s'ouvre instantanément à la salle : elle n'attend aucune requête. Le fichier n'est
   demandé qu'à la PREMIÈRE frappe dans le champ d'aliment, puis gardé en mémoire.
   ⚠️ ET UN ÉCHEC N'EST JAMAIS BLOQUANT : hors ligne ou fichier absent, on garde les suggestions
   locales et Open Food Facts. La base est un PLUS, pas un pré-requis. */
let _ciqual=null, _ciqualEnCours=null;
async function _ciqualCharger(){
  if(_ciqual) return _ciqual;
  if(_ciqualEnCours) return _ciqualEnCours;           // une seule requête même si on tape vite
  _ciqualEnCours=(async()=>{
    try{
      const r=await fetch('data/ciqual.json',{headers:{'Accept':'application/json'}});
      if(!r.ok) throw new Error('HTTP '+r.status);
      const d=await r.json();
      if(!d||!Array.isArray(d.a)) throw new Error('format');
      _ciqual=d; return d;
    }catch(e){ _ciqualEnCours=null; return null; }     // jamais bloquant
  })();
  return _ciqualEnCours;
}
/* ═══ 🍔 LA BASE FAST-FOOD FRANCE (ft-v1114) ═════════════════════════════════════════════════
   Michel : « il faut que je puisse trouver les noms comme big Mac ou pizza 4 fromages », après
   avoir fourni lui-même le classeur — la source que ce conteneur ne pouvait pas atteindre.
   ⭐ R13/R2 : AUCUN nouveau mécanisme. Le chargeur, la recherche et le remplissage sont ceux de
   CIQUAL ; seule la table change. Une 4ᵉ source dans la liste de propositions, pas un 4ᵉ chemin.
   ⛔⛔ ET LA PROVENANCE EST LE CŒUR DU SUJET (R32/R33) : ces valeurs sont RELEVÉES sur les
   sources officielles des enseignes, pas mesurées par l'app. Chaque ligne enregistrée porte son
   enseigne, et l'écran l'affiche. *Un chiffre de marque qui ne dirait pas d'où il vient serait
   pire qu'absent.*
   ⚠️ CE QUI N'Y EST PAS, ET POURQUOI : `tools/marques.py` écarte ce qu'il ne peut pas garantir,
   avec la raison à l'écran de sa sortie. Sur les 27 lignes validées du classeur, 4 sont dehors —
   le Korean Whopper (752 kcal annoncées, 616 calculées depuis ses propres macros) et les 3
   lignes KFC en pièces (146, 77 puis 38 kcal par pièce : elles se divisent par deux, donc au
   moins deux sont fausses et on ne sait pas laquelle est juste). */
/* ═══ 🥗 LES MOTS QU'ON EMPLOIE → UN ALIMENT PRÉCIS (ft-v1115) ═══════════════════════════════
   Table produite par GPT à partir de l'export CSV de notre propre base, puis vérifiée ligne à
   ligne à l'import (`tools/alias.py`). ⭐⭐ AUCUNE VALEUR NUTRITIONNELLE N'EST CRÉÉE : un alias
   est une PORTE vers un code CIQUAL existant. Les 4 macros de chaque ligne ont été comparées aux
   nôtres — 0 écart sur 569.
   ⛔⛔ POURQUOI UN CODE ET NON UNE REQUÊTE, ce qui la distingue de `FOOD_SYNONYMES` : celle-là
   traduit une frappe en une autre frappe puis laisse le classement trier — parfait pour ouvrir
   une FAMILLE (« mcdo »), inutilisable pour désigner UN aliment. *C'est le classement par
   longueur de nom qui fait remonter « Veau, steak haché 15 % » avant le bœuf.* Un alias qui porte
   le CODE ne subit aucun classement. ⚠️ Un même mot ne peut pas être dans les deux tables :
   le générateur le refuse (R2).
   ⭐ CORRESPONDANCE SUR LA REQUÊTE ENTIÈRE, jamais sur un mot : « riz » est un alias, « riz au
   lait » n'en est pas un et suit la recherche normale. Sans ça, un alias détournerait des
   recherches qu'il n'a jamais visées.
   ⛔⛔ ET ON N'ENLÈVE RIEN : la cible de l'alias passe DEVANT, la recherche habituelle continue
   dessous. C'est la décision de Michel sur le cru/cuit — *« les deux, le cuit en premier »* :
   « riz » rend « Riz blanc, cuit » puis « Riz blanc, cru » juste en dessous, et personne ne perd
   son aliment. Informer sans décider (R29). */
let _alias=null, _aliasEnCours=null;
async function _aliasCharger(){
  if(_alias) return _alias;
  if(_aliasEnCours) return _aliasEnCours;
  _aliasEnCours=(async()=>{
    try{
      const r=await fetch('data/alias.json',{headers:{'Accept':'application/json'}});
      if(!r.ok) throw new Error('HTTP '+r.status);
      const d=await r.json();
      if(!d||!d.a||typeof d.a!=='object') throw new Error('format');
      _alias=d; return d;
    }catch(e){ _aliasEnCours=null; return null; }   // jamais bloquant (règle d'or #4)
  })();
  return _aliasEnCours;
}
/* Rend l'aliment CIQUAL visé par ce que la personne a tapé, ou `null`. */
function _aliasCible(q){
  if(!_ciqual) return null;
  const k=_aliasCle(q); if(!k) return null;
  const c=_alias.a[k.cle];
  for(const a of _ciqual.a) if(a[0]===c) return a;
  return null;
}
/* 🍽️ NUT-LOT-B : QUELLE clé de la table répond — la frappe telle que tapée D'ABORD (une clé connue ne change jamais de
   cible : B1), sinon sa PARTIE ALIMENTAIRE (« eau 1,5 l » → « eau », « 2 oeufs » → « oeufs », « coca 0 » → « coca zero »).
   Aucune clé nouvelle : seules celles de la table, contrôlées par son générateur (LOT-A), peuvent répondre. ⭐ C'est donc
   la TABLE qui dit où un « 0 » veut dire « zéro » (coca, fromage blanc, ice tea…) — et elle seule (D-075 ③, Michel) :
   ailleurs le « 0 » reste ignoré comme avant (« yaourt 0 »), et « compote 0% » n'est lu d'aucune façon. La famille lait a
   ses propres clés (« lait 0 », « lait 0% » → le lait écrémé, D-075 ①). */
function _aliasCle(q){
  if(!_alias) return null;
  const k=_afNorm(q).replace(/\s+/g,' ').trim();
  if(_alias.a[k]!=null) return {cle:k, aliment:false};
  const f=_afAliment(q), z=f.replace(/(^|\s)0%?(?=\s|$)/g,'$1zero');
  for(const c of [f, z]) if(c && c!==k && _alias.a[c]!=null) return {cle:c, aliment:true};
  return null;
}
let _marques=null, _marquesEnCours=null;
async function _marquesCharger(){
  if(_marques) return _marques;
  if(_marquesEnCours) return _marquesEnCours;
  _marquesEnCours=(async()=>{
    try{
      const r=await fetch('data/marques.json',{headers:{'Accept':'application/json'}});
      if(!r.ok) throw new Error('HTTP '+r.status);
      const d=await r.json();
      if(!d||!Array.isArray(d.a)) throw new Error('format');
      _marques=d; return d;
    }catch(e){ _marquesEnCours=null; return null; }      // jamais bloquant (règle d'or #4)
  })();
  return _marquesEnCours;
}
/* ⚠️ CE QU'ON DIT POUR NOMMER UNE ENSEIGNE : « mcdo » n'apparaît nulle part dans les données —
   elles disent « McDonald's ». Même problème que `coca`/`cola` en ft-v1113, même remède. */
const MARQUE_ALIAS={
  'mcdo':"mcdonald's", 'macdo':"mcdonald's", 'mac do':"mcdonald's", 'macdonald':"mcdonald's",
  'mcdonald':"mcdonald's", 'mcdonalds':"mcdonald's", 'mac donald':"mcdonald's",
  'mac donalds':"mcdonald's", 'mcdonald s':"mcdonald's",
  'bk':'burger king', 'burgerking':'burger king',
  'kfc':'kfc', 'dominos':"domino's", 'domino':"domino's", "domino s":"domino's",
  /* ⚠️ ET LES NOMS DE PRODUITS ÉCRITS SANS ESPACE — mesuré : « big mac » trouvait, « bigmac »
     ne trouvait RIEN. On ne devine pas les espaces manquants en général (ça ferait remonter
     n'importe quoi) : on nomme les cas qui arrivent. */
  'bigmac':'big mac', 'mcchicken':'mcchicken', 'babywhopper':'baby whopper',
  'whopperrings':'whopper rings', 'kentuckyfries':'kentucky fries',
  /* 🍽️ D-042 (Michel) — « Coca-Cola » est une MARQUE, « coca » un générique. Le nom complet de la marque se lit ici
     comme les autres noms de produit (même identité que « mcchicken ») ; « coca » seul n'y est pas, exprès. */
  'coca cola':'coca cola'
};
/* Recherche dans la base de marques. Les mots peuvent être dans le désordre, et ils sont
   cherchés dans « enseigne + nom » — donc « mcdo frite » et « frite mcdo » marchent tous deux. */
/* ⚠️ UN ÉCHAPPEUR LOCAL, ET C'EST ASSUMÉ. Le projet en compte DÉJÀ CINQ, sous cinq noms
   différents (`_escIdea`, `_escFood`, `_escNote`, `_souvEsc`, `_obsEsc`) — et trois vivent dans
   d'autres fichiers. En brancher un sixième par emprunt créerait une dépendance entre `app.js`
   et `screens.js` pour trois caractères. ⛔ Mon premier jet appelait `_esc`, qui n'existe pas :
   la liste de propositions plantait ENTIÈREMENT (« _esc is not defined »), donc plus AUCUN
   aliment ne s'affichait — et seule la mesure à l'écran l'a vu, la fonction de recherche étant
   parfaitement correcte. ⏭️ Le vrai sujet reste ouvert : cinq échappeurs pour un besoin est un
   défaut R2 à traiter d'un coup, pas au détour d'une version nutrition. */
function _marqueEsc(t){ return String(t==null?'':t).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _marquesChercher(q, max, brut){
  if(!_marques) return [];
  if(!brut) return _afSinonAliment(q, x=>_marquesChercher(x, max, true));   // NUT-LOT-B
  let n=_afNorm(q).replace(/[-_.]+/g,' ').replace(/\s+/g,' ').trim();
  if(MARQUE_ALIAS[n]) n=_afNorm(MARQUE_ALIAS[n]);
  else{
    /* mot à mot : « frites mcdo » doit devenir « frites mcdonald's » */
    n=n.split(' ').map(m=>MARQUE_ALIAS[m]?_afNorm(MARQUE_ALIAS[m]):m).join(' ');
  }
  const mots=_afMots(n);                      // R2 : un seul propriétaire (ft-v1119)
  if(!mots.length) return [];
  const out=[];
  for(let i=0;i<_marques.a.length;i++){
    const a=_marques.a[i];
    const nom=_afNorm(a[1]+' '+a[0]+' '+(a[2]||''));
    const r=_afRang(mots, nom);
    if(!r) continue;
    out.push([r[0], r[1], nom.length, i]);
  }
  out.sort((x,y)=> x[0]-y[0] || x[1]-y[1] || x[2]-y[2]);
  return out.slice(0, max||6).map(x=>x[3]);
}
/* ═══ 🍽️ D-042 (Michel, 03/10/2026, confirmée le 10/10) — L'INTENTION DE MARQUE ══════════════════════════════
   La requête NOMME-t-elle une marque ou un produit d'enseigne (« KFC », « Big Mac », « Whopper », « Coca-Cola »,
   « O'Tacos », « frites mcdo ») ? Alors le fast-food reste devant (`_afSuggRendu`). Sinon (« poulet », « coca »,
   « tenders », « tacos »), c'est une requête générique : l'aliment générique passe devant, quand il existe.
   ⭐ R2 — AUCUNE LISTE NOUVELLE : on lit les noms que le code connaît DÉJÀ comme marques — les enseignes de la base
   fast-food (`_marques.enseignes`), `MARQUE_ALIAS` (ce qu'on dit pour nommer une enseigne ou un produit), et la
   famille « restauration rapide » de `FOOD_SYNONYMES` (les produits d'enseigne tapés sans elle : big mac, whopper…).
   ⛔ En MOTS ENTIERS : « tacos » n'est pas « O'Tacos », « coca » n'est pas « coca cola ».
   ⛔ Le NOM d'un produit de la base n'est jamais lu comme une marque : « hamburger », « cheeseburger », « frites »
   sont des plats, même quand une enseigne les vend sous ce nom (mesuré : 3 enseignes vendent un « Hamburger »). */
function _afIntentionMarque(q){
  const n=' '+_afNorm(q).replace(/[-_.]+/g,' ').replace(/\s+/g,' ').trim()+' ';
  const noms=Object.keys(MARQUE_ALIAS).concat(Object.values(MARQUE_ALIAS),
    Object.keys(FOOD_SYNONYMES).filter(k=>FOOD_SYNONYMES[k].indexOf('restauration rapide')>=0),
    Object.keys((_marques&&_marques.enseignes)||{}));
  return noms.some(m=>{ const x=_afNorm(m).replace(/[-_.]+/g,' ').trim(); return !!x && n.indexOf(' '+x+' ')>=0; });
}
/* 🍽️ D-042 — LE GÉNÉRIQUE PASSE-T-IL DEVANT LE FAST-FOOD ? Trois conditions, et c'est toute la règle :
   ① la requête ne nomme ni une enseigne ni un produit d'enseigne (`_afIntentionMarque`) ;
   ② CIQUAL a répondu — on n'invente jamais un générique absent (« tenders », « tacos ») ;
   ③ son 1ᵉʳ aliment est RÉELLEMENT pertinent : la cible que la table d'alias a décidée (« mayo » → mayonnaise,
      « toast » → pain de mie), ou un aliment dont le nom porte chaque mot tapé EN ENTIER (le test de FS-01,
      `_fsMotsEntiers`), synonymes compris (« coca » → cola). Les mots de FORME (« séchée », « cru ») ne comptent
      pas ici : la forme se juge dans le classement CIQUAL, pas dans l'ordre des sections.
   ⛔ Mesuré le 11/10 sur 117 requêtes tirées des noms du fast-food : sans ③, « wings » mettait un chewing-gum
   devant les Hot Wings, « big » (en tapant « big mac ») un bigorneau devant le Big Mac — 27 fois un aliment qui ne
   porte même pas le mot tapé. Aucune liste, aucun score : la table d'alias et le test FS-01 existent déjà. */
function _afGeneriqueDevant(q, ciq){
  if(!ciq || !ciq.length || _afIntentionMarque(q)) return false;
  const a=ciq[0], c=(typeof _aliasCible==='function')?_aliasCible(q):null;
  if(c && c[0]===a[0]) return true;
  /* NUT-LOT-B : la pertinence se juge sur la frappe, PUIS sur sa partie alimentaire — l'ordre de `_afSinonAliment`. */
  return [q, _afAliment(q)].some(t=>t && _foodSynonymes(t).some(r=>{
    const m=_afMots(r), aliment=m.filter(x=>!_fsFormesDuTexte(x).length);
    return _fsMotsEntiers(aliment.length?aliment:m, a[1]);
  }));
}
/* ═══ ⛔⛔ LE PLURIEL — LE PLUS GROS TROU DE LA RECHERCHE (22/08/2026) ══════════════════════
   Michel : *« c'est comme j'ai cherché les pâtes, j'ai pas trouvé — enfin si, mais pas ce que je
   voulais trouver, et je n'ai plus la boîte pour le code-barre »*.
   ⚠️ **ET SA PROPRE EXPLICATION ÉTAIT FAUSSE** — il a ensuite pensé à l'accent (*« ah c'est pâtes
   et pas pates lol »*). **Vérifié : l'accent n'y est pour RIEN** — « pâtes » et « pates » rendent
   exactement la même liste depuis ft-v960 (`NFD` retire les accents). *Le croire aurait fermé le
   sujet sur un faux coupable, et le vrai serait resté* (R28 dans les deux sens).
   ⛔⛔ LE VRAI DÉFAUT, MESURÉ SUR TOUTE LA BASE : **CIQUAL nomme ses aliments au SINGULIER**
   (« Amande, grillée », « Lentille verte, sèche », « Tomate, crue »), et les gens tapent au
   **PLURIEL** — on mange « des amandes », pas « une amande ». Résultat : **97 % des 3 341 aliments
   sont inatteignables si on tape le pluriel**. Et ce n'est pas seulement « rien ne sort » : c'est
   pire, on tombe sur les PLATS composés qui, eux, emploient le pluriel — « amandes » rendait
   *Croissant aux amandes*, « lentilles » rendait *Soupe aux lentilles*. ⚠️ *Une recherche qui rend
   le mauvais aliment est plus coûteuse qu'une recherche vide : on l'enregistre sans se méfier.*
   ⛔ ET LA FORME DES PÂTES EST LE MÊME TROU, EN VOCABULAIRE : CIQUAL ne connaît que « Pâtes
   sèches, standard » — **penne, macaroni, coquillettes, fusilli, farfalle, rigatoni, conchiglie,
   linguine rendaient ZÉRO résultat**, et « spaghetti » rendait… **la courge spaghetti**. C'est
   très probablement ce que Michel a vu. ⚠️ Ce ne sont PAS des aliments différents : ce sont des
   formes de la même semoule de blé dur — on ne fabrique aucune valeur, on ouvre une porte vers
   celles de CIQUAL. La liste reste **courte et explicite** : elle dit une équivalence de forme,
   elle ne juge rien (R29).
   ⭐⭐ L'ORDRE DE PRÉFÉRENCE EST CE QUI ÉVITE LES DÉGÂTS, et il a fallu deux essais pour le
   trouver. Mon 1ᵉʳ jet retirait le « s » sans plus de façons : **« pâtes » rendait alors *Pâté
   breton*** (le « pate » dépluralisé) et **« pois » rendait *Poireau***. Deux régressions
   fabriquées en réparant. 👉 On classe donc : ① le nom **commence** par le mot · ② la forme
   **EXACTE** passe avant celle qu'on a dû déplurialiser ou traduire · ③ le nom le plus court.
   *Mesuré : 0 régression sur 50 requêtes courantes.*
   ⚠️ Le plafond de 400 reste tel quel : mesuré, il ne fausse qu'« eau » (*robinet* au lieu de
   *coco*), et les deux se valent — le relever changerait un résultat correct pour un autre. */
const _AF_FORMES_PATES=['spaghetti','penne','macaroni','coquillette','fusilli','farfalle',
  'rigatoni','conchiglie','linguine','linguini','tagliatelle','tortis'];
/* ⛔⛔ ET CES MOTS-LÀ NE S'ÉCRIVENT PAS (22/08/2026) — Michel, juste après : *« oui j'ai mis ça,
   après je voulais mettre coquilette »*. **Il l'écrit avec UN SEUL L**, et la liste ci-dessus a
   « coquillette » : sa graphie à lui ne trouvait donc RIEN. ⭐ Mesuré : 6 autres graphies
   plausibles échouaient aussi — *spagetti, tagliatele, farfale, fusili, linguini, pene*. Ce sont
   toutes des variantes de **consonne doublée** ou de **h muet**, c'est-à-dire exactement là où
   ces mots italiens se trompent. *Une liste de synonymes qui exige l'orthographe parfaite ne sert
   qu'à ceux qui n'en avaient pas besoin.*
   ⛔ LA TOLÉRANCE NE S'APPLIQUE QU'À CETTE LISTE FERMÉE DE 12 MOTS, jamais à la base : on compare
   la frappe aux 12 formes connues, donc aucun risque de rapprochement hasardeux sur 3 341 aliments.
   ⚠️⚠️ ET DEUX PIÈGES ONT ÉTÉ TROUVÉS EN LE MESURANT, pas en le relisant :
     ① Ma 1ʳᵉ version retirait aussi la **voyelle finale** — et « macaroni » devenait alors « macaron ».
        **La pâtisserie serait partie sur les pâtes.** Le retrait de la voyelle finale a donc sauté ;
        « linguini » (graphie anglaise) est simplement ajouté à la liste, ce qui est plus honnête
        qu'une règle qui rabote au hasard.
     ② **« torsade » est RETIRÉ de la liste** (**R30** — un retrait s'écrit) : CIQUAL l'emploie pour
        un **biscuit apéritif feuilleté**, et c'est un usage au moins aussi courant que la pâte.
        *Entre détourner un vrai aliment et rater une forme rare, on rate la forme rare.*
   ⭐ Vérifié sur les 2 261 mots distincts de CIQUAL : la seule collision restante est « spaghetti »
   (la COURGE), et elle est voulue — la courge garde sa correspondance EXACTE, donc elle reste
   trouvable ; on ajoute une porte, on n'en ferme aucune. */
function _afSqueeze(m){ return m.replace(/h/g,'').replace(/(.)\1+/g,'$1'); }
const _AF_FORMES_CLES=_AF_FORMES_PATES.map(_afSqueeze);
/* 🥛 NUT-FOOD-VARIANTS-01 (12/10/2026) — OÙ UN MOT TAPÉ SE TROUVE VRAIMENT DANS UN NOM. Deux occurrences ne
   comptent pas, et c'est la règle « un qualificatif demandé est respecté » (brief de Michel) :
   ① un TAUX collé à d'autres chiffres : « 5% » n'est pas dans « 15% », « 0% » pas dans « 10% », « 2% » pas dans
     « 1.2% » (mesuré : « steak haché 5% » proposait le 15 %, « petit suisse 0% » le 10 %) ;
   ② un mot NIÉ par le nom : « allege » dans « non allege », « sucre » dans « sans sucres » — sauf si la frappe le
     nie aussi (« sans sucre », lu d'un bloc par `_afRang`). Mesuré : « yaourt allégé » ne rendait QUE du « non
     allégé », « cola sans sucre » mettait « Cola, sucré, sans caféine » en tête. C'est la règle de FS-02 (« sans X
     n'est pas X »), appliquée au mot tapé et non plus seulement à la forme. */
function _afTrouve(n, t, mot){
  const nie=/^(sans|non) /.test(t);
  for(let i=n.indexOf(t); i>=0; i=n.indexOf(t, i+1)){
    if(/^[0-9]/.test(t) && /[0-9.]/.test(n[i-1]||'')) continue;
    if(mot && i>0 && !/[ -]/.test(n[i-1])) continue;          // `mot` : en début de mot (« caféine » n'est pas un mot de « décaféiné »)
    /* ⚠️ « OU NON » et « OU SANS » ne nient rien — mesuré sur la table (14 noms) : « avec ou sans poisson » (il PEUT y
       en avoir), « (allégé ou non), demi-sel » et « au chocolat ou non, enrichie » (la normalisation efface la
       ponctuation et colle « non » au mot suivant). */
    const avant=n.slice(Math.max(0,i-9), i);
    if(!nie && /(^|\s)(sans|non) $/.test(avant) && !/(^|\s)ou (sans|non) $/.test(avant)) continue;
    return i;
  }
  return -1;
}
/* Un mot tapé peut atteindre un nom par 3 chemins, du plus sûr au moins sûr. Rend `null` si
   aucun ne marche, sinon le texte réellement trouvé + s'il a fallu approximer. */
function _afMotDansNom(m, n){
  if(_afTrouve(n, m)>=0) return {t:m, approx:0};
  /* 🍽️ NUT-LOT-B : une QUANTITÉ lue d'un bloc (« 500ml », `_afRequete`) se retrouve écrite avec une espace dans un nom
     (« Coca-Cola 500 ml ») — le nom n'est jamais retouché (B2). */
  const qte=_AF_QTE_MOT.exec(m), esp=qte && new RegExp('(^|\\s)'+qte[1].replace('.','\\.')+' '+qte[2]+'(?![a-z0-9])').exec(n);
  if(esp) return {t:esp[0].trim(), approx:0};   // une quantité ENTIÈRE : ni « /100 g » (une teneur), ni « 100 gélules »
  const fin=m.slice(-1);
  const sg=(m.length>=4 && (fin==='s'||fin==='x')) ? m.slice(0,-1) : null;
  if(sg && _afTrouve(n, sg)>=0) return {t:sg, approx:1};
  /* 🥛 NUT-FOOD-VARIANTS-03 (décision de Michel, 12/10) — UN TAUX TAPÉ SE LIT DANS UNE FOURCHETTE QUI LE CONTIENT
     (« 2% » dans « 2-3% », « 15% » dans « 12 à 25% »), APRÈS la valeur exacte (`approx`). Bornes comprises ; une valeur
     hors de toute fourchette ne trouve rien. */
  const v=/^(\d+(?:\.\d+)?)%$/.exec(m), F=/(\d+(?:\.\d+)?) ?(?:-|a) ?(\d+(?:\.\d+)?)%/g;
  for(let f; v && (f=F.exec(n));)
    if((f.index===0 || !/[0-9.]/.test(n[f.index-1])) && +v[1]>=+f[1] && +v[1]<=+f[2]) return {t:f[0], approx:1};
  if(n.indexOf('pates')>=0){
    for(const c of [m, sg]){
      if(!c) continue;
      if(_AF_FORMES_PATES.indexOf(c)>=0 || _AF_FORMES_CLES.indexOf(_afSqueeze(c))>=0)
        return {t:'pates', approx:1};
    }
  }
  return null;
}
/* ⭐ R2 — UN SEUL PROPRIÉTAIRE DE « CE QUE VEUT DIRE CHERCHER ». Les trois recherches (CIQUAL,
   les compléments, et son propre journal) avaient le même défaut ; elles le corrigent donc au
   même endroit, sinon la prochaine correction n'en réparerait qu'une et personne ne le verrait.
   Rend `null` si le nom ne correspond pas, sinon [commence-par, a-dû-approximer]. */
function _afRang(mots, n, mot){
  let debut=1, approx=0;
  /* 🥛 NUT-FOOD-VARIANTS-03 : un mot SUIVI d'un autre a été tapé EN ENTIER — c'est un mot du nom, pas un morceau de
     mot (« cola zéro » ↛ « chocolat », « lait 2% » ↛ « spécialité laitière »). Seul le DERNIER mot peut être un début
     de mot ou un morceau (on est peut-être en train de le taper). Le mot qui suit « sans » / « non », un taux et une
     forme (cru, cuit, sec… — lus par FS-02) sont lus ailleurs.
     Table nationale seulement (`mot`) : « Déjà noté par toi » garde ses faux amis connus, figés par D-042. */
  if(mot && mots.length>1){
    const w=n.split(' ').concat(n.split(/[ -]/)), we=w.concat(w.filter(x=>/^[dlj][aeiouyh]/.test(x)).map(x=>x.slice(1)));
    for(let k=0;k<mots.length-1;k++){
      if(/^(sans|non)$/.test(mots[k])){ k++; continue; }
      if(/%$/.test(mots[k]) || _fsFormesDuTexte(mots[k]).length) continue;   // un taux, une forme (FS-02 : « sèche » → « sec »)
      /* 🔴 NUT-VARIANTS-03-RED-CLOSURE (13/10) : ce que `_afMotDansNom` a TROUVÉ compte aussi s'il est un mot entier du
         nom — une forme de pâtes tapée (« spaghetti cuit », « penne cuites ») vaut le mot « pâtes ». Sans ça la garde
         fermait ce chemin : la courge spaghetti seule, ou rien. */
      const r=we.some(x=>x===mots[k] || _fsSing(x)===_fsSing(mots[k])) || _afMotDansNom(mots[k], n);
      if(!r || (r!==true && !we.includes(r.t))) return null;
    }
  }
  for(let i=0;i<mots.length;i++){
    const premier=i===0;
    /* 🥛 NUT-FOOD-VARIANTS-01/02 : « sans X » / « non X » tapés se lisent D'UN BLOC — sinon « sans » et « sucre » se
       trouvent chacun ailleurs (« Cola, sucré, sans caféine »). Trois cas, sans aucune table :
       ① le nom le DIT (« sans X » ou « non X », l'un vaut l'autre) → trouvé ;
       ② le nom porte X en début de mot (« sucré », « iodé », « demi-sel ») → c'est le CONTRAIRE : écarté ;
       ③ le nom ne porte X qu'À L'INTÉRIEUR d'un mot (« décaféiné », « découenné ») → compatible, rang `approx` 1 ;
       ④ le nom n'en dit rien (« Yaourt, nature ») → compatible, rang `approx` 2 — après ① et ③.
       ⛔ Après « ou », ce n'est pas une négation (« instantané ou non ») : le mot se cherche seul (NUT-FOOD-VARIANTS-02). */
    if(/^(sans|non)$/.test(mots[i]) && i+1<mots.length && mots[i-1]!=='ou'){
      const x=mots[++i], xs=[x, _fsSing(x)], dit=_afMotDansNom('sans '+x, n)||_afMotDansNom('non '+x, n);
      if(dit){ if(dit.approx) approx=Math.max(approx, 1); if(premier && n.indexOf(dit.t)===0) debut=0; continue; }
      if(xs.some(t=>_afTrouve(n, t, true)>=0)) return null;
      approx=Math.max(approx, xs.some(t=>_afTrouve(n, t)>=0) ? 1 : 2); continue;
    }
    const m=mots[i];
    const h=_afMotDansNom(m, n);
    if(!h) return null;
    if(h.approx) approx=Math.max(approx, 1);
    if(premier && n.indexOf(h.t)===0) debut=0;
  }
  return [debut, approx];
}
/* ═══ 🍔 LES MOTS QU'ON DIT vs LES MOTS DE LA TABLE (ft-v1113) ═══════════════════════════════
   Michel : « il n'y a pas de fast food ? », puis « fais les synonymes et Mac Donald, avec les
   sandwichs qui vont avec ».
   ⛔⛔ MESURÉ DANS LA VRAIE RECHERCHE, et le constat est têtu : `coca` ne rendait **rien** alors
   que `Cola, sucré` est dans le fichier — **une lettre d'écart**. `soda` ne rendait rien alors
   que 94 « Boisson gazeuse… » y sont. `mcdo`, `macdo`, `fast food` ne rendaient rien alors que
   **6 aliments « de restauration rapide »** y sont. *La donnée est là, la porte n'existe pas.*
   ⚠️⚠️ ET LE TROU EST INVISIBLE AU BUREAU, BÉANT À LA SALLE : avec du réseau, la recherche
   Open Food Facts finit par rattraper le coup ; hors ligne ou en 4G faible, on n'a rien — alors
   que l'aliment est **dans le téléphone**. C'est la règle d'or #4 qui se joue ici, pas du
   confort.
   ⛔⛔ CE QUI N'EST PAS FAIT, ET LA RAISON A ÉTÉ MESURÉE (pas supposée) : aucun chiffre de
   marque n'est écrit. ⚠️ **J'avais d'abord dit « je n'ai pas accès à internet », et Michel m'a
   reprise : c'était faux.** La recherche web fonctionne ; ce qui est bloqué par le proxy (403
   vérifié) est `openfoodfacts.org`, `mcdonalds.fr`, `informationsnutritionnelles.fr` — donc je
   peux recevoir un RÉSUMÉ de recherche, jamais LIRE une table publiée.
   ⛔⛔ ET LE RÉSUMÉ NE TIENT PAS DEBOUT, mesuré en posant DEUX FOIS la même question :
     · 1ʳᵉ réponse : 510 kcal · 37 g de protéines · 41 g de glucides · 26 g de lipides
     · 2ᵉ réponse  : 580 kcal · 25 g de protéines · 45 g de glucides · 34 g de lipides
   — et la seconde se contredit elle-même (580 kcal pour 220 g, mais « 257 kcal/100 g » = 565).
   👉 *Un résumé de moteur de recherche n'est pas une source : c'est le bas de l'échelle de R33,
   et deux réponses incohérentes le prouvent mieux qu'un principe.* Les synonymes pointent donc
   vers les aliments RÉELS de la table nationale, **dont le nom dit lui-même « de restauration
   rapide »** : la personne voit ce qu'elle prend, et rien ne se fait passer pour un produit de
   marque (R32/R33). Pour l'exact, le calibrage à la main de ft-v1110 est là — les valeurs sont
   affichées en restaurant.
   ⛔ `tacos` N'EST PAS MAPPÉ, exprès : il n'est pas dans la table, et lui coller un kebab serait
   inventer. *On dit qu'on ne l'a pas plutôt que de servir autre chose.*
   ⭐ R2 : une seule table, un seul point d'entrée. La recherche ne change pas — c'est la
   REQUÊTE qu'on traduit avant de la lancer. */
const FOOD_SYNONYMES={
  /* Ce qu'on dit → ce que la table écrit. Chaque valeur est une LISTE de requêtes : « mcdo »
     doit sortir la famille (les sandwichs, les frites, les nuggets), pas un seul aliment. */
  'coca':['cola'], 'coca cola':['cola'], 'cocacola':['cola'], 'coke':['cola'],
  'soda':['boisson gazeuse'], 'sodas':['boisson gazeuse'], 'boisson gazeuse':['boisson gazeuse'],
  /* ⭐ « light » et « zéro » ne rendaient RIEN — mesuré : ces deux mots n'existent nulle part
     dans les 3 484 noms, alors que la table dit « avec édulcorants ». Les mapper est donc un
     gain sans contrepartie : on ne casse aucune recherche qui marchait. */
  'light':['edulcorants'], 'sans sucre':['sans sucres ajoutes'],
  /* 🥛 NUT-FOOD-VARIANTS-03 (12/10/2026) — « zéro » n'est PLUS « édulcorants » : hors ligne, « coca zéro » mettait le
     cola SUCRÉ aux édulcorants en tête et « fromage blanc zéro » un aromatisé. Il veut dire 0 % OU sans sucres : on joue
     les DEUX (une liste = des requêtes jouées ensemble), la table dit lequel existe (« cola 0% » ne rend rien). */
  'zero':['0%','sans sucres'],
  /* Des EXPRESSIONS que la table n'écrit pas (une expression qui ouvre la requête garde ce qui suit) : « 1/2 écrémé »
     = demi-écrémé ; « viande hachée » = steak haché (bœuf ET veau, rien d'imposé) ; « crème fraîche » = la famille
     des crèmes à taux de matière grasse du rayon frais (décision de Michel, 12/10) — jamais une crème dessert. */
  '1/2':['demi'], 'viande hachee':['steak hache'], 'creme fraiche':['creme mg rayon frais'],
  'mcdo':['restauration rapide','frites pommes de terre','nuggets'],
  'mac do':['restauration rapide','frites pommes de terre','nuggets'],
  'macdo':['restauration rapide','frites pommes de terre','nuggets'],
  'mcdonald':['restauration rapide','frites pommes de terre','nuggets'],
  'mcdonalds':['restauration rapide','frites pommes de terre','nuggets'],
  'mac donald':['restauration rapide','frites pommes de terre','nuggets'],
  'macdonald':['restauration rapide','frites pommes de terre','nuggets'],
  'mac donalds':['restauration rapide','frites pommes de terre','nuggets'],
  'fast food':['restauration rapide','frites pommes de terre','nuggets'],
  'fastfood':['restauration rapide','frites pommes de terre','nuggets'],
  'burger king':['restauration rapide'], 'quick':['restauration rapide'],
  'kfc':['nuggets','restauration rapide'],
  /* ⚠️ Un nom de produit de marque ne devient PAS un aliment précis : il ouvre la famille, et
     c'est la personne qui choisit. Le nom affiché dit « de restauration rapide », donc rien ne
     se fait passer pour le produit lui-même. */
  'big mac':['restauration rapide'], 'bigmac':['restauration rapide'],
  'whopper':['restauration rapide'], 'mcchicken':['restauration rapide'],
  'filet o fish':['restauration rapide'], 'royal cheese':['restauration rapide'],
  'menu best of':['restauration rapide'], 'happy meal':['restauration rapide']
};
/* Rend la LISTE de requêtes à jouer pour ce que la personne a tapé. Sans correspondance, on rend
   la requête telle quelle — le comportement d'avant, au caractère près. */
function _foodSynonymes(q){
  const n=_afNorm(q).replace(/[-_.]+/g,' ').replace(/\s+/g,' ').trim();
  if(FOOD_SYNONYMES[n]) return FOOD_SYNONYMES[n].slice();
  /* 🥛 NUT-FOOD-VARIANTS-03 : une EXPRESSION connue qui OUVRE la requête garde ce qui suit (« viande hachée 15 % »,
     « crème fraîche épaisse ») — seulement une expression à UNE traduction. */
  let tete=null;
  for(const k in FOOD_SYNONYMES)
    if(k.indexOf(' ')>0 && FOOD_SYNONYMES[k].length===1 && n.indexOf(k+' ')===0 && (!tete || k.length>tete.length)) tete=k;
  /* Sinon mot à mot : « un coca light » doit devenir « un cola light ». Un mot à PLUSIEURS traductions (« zéro ») les
     joue toutes — ⛔ jamais une enseigne (« frites mcdo », « poulet kfc » : l'intention de marque est D-042, R2). */
  let touche=!!tete, reqs=[tete?FOOD_SYNONYMES[tete][0]:''];
  for(const m of (tete?n.slice(tete.length+1):n).split(' ')){
    const syn=FOOD_SYNONYMES[m], alt=(syn && (syn.length===1 || !MARQUE_ALIAS[m])) ? syn : null;
    if(alt) touche=true;
    reqs=[].concat.apply([], reqs.map(r=>(alt||[m]).map(a=>(r?r+' ':'')+a)));
  }
  return touche ? reqs : [q];
}
/* Recherche par nom. Les mots peuvent être dans le DÉSORDRE : « riz cuit » doit retrouver
   « Riz blanc, cuit, sans sel ajouté ». On exige que TOUS les mots tapés soient présents —
   sinon « riz complet » remonterait tous les riz et tous les pains complets. */
function _ciqualChercher(q, max){
  if(!_ciqual) return [];
  /* 🥗 ft-v1115 — L'ALIAS PASSE DEVANT, IL NE REMPLACE PAS. On met la cible en tête puis on
     laisse la recherche habituelle remplir dessous, dédoublonnée. ⛔ Si la table n'est pas
     chargée (hors ligne au tout premier usage), `_aliasCible` rend `null` et le comportement
     est celui d'avant, au caractère près. */
  const cible=(typeof _aliasCible==='function')?_aliasCible(q):null;
  if(cible){
    const lim=max||6, tout=[cible];
    /* 🎯 FS-03 : l'alias a choisi le 1ᵉʳ résultat — la préférence par défaut ne le rechoisit pas (R2). */
    for(const a of _ciqualChercherSansAlias(q, lim, false)){
      if(tout.length>=lim) break;
      if(a[0]!==cible[0]) tout.push(a);
    }
    return tout;
  }
  return _ciqualChercherSansAlias(q, max);
}
/* ⭐ Le corps d'origine, inchangé — extrait pour que l'alias puisse l'appeler par-dessous sans
   dupliquer une ligne de la recherche (R2). */
function _ciqualChercherSansAlias(q, max, promouvoir, brut){
  if(!_ciqual) return [];
  if(!brut) return _afSinonAliment(q, x=>_ciqualChercherSansAlias(x, max, promouvoir, true));   // NUT-LOT-B
  /* 🍔 ft-v1113 — LA REQUÊTE EST TRADUITE AVANT D'ÊTRE JOUÉE, la recherche elle-même ne change
     pas d'une ligne. Plusieurs requêtes possibles (« mcdo » ouvre la famille), unies dans
     l'ordre : les sandwichs d'abord, puis les frites, puis les nuggets. */
  const reqs=(typeof _foodSynonymes==='function')?_foodSynonymes(q):[q];
  if(reqs.length>1 || reqs[0]!==q){
    /* ⛔⛔ ON RÉPARTIT, ON N'EMPILE PAS — et c'est mesuré, pas esthétique. En prenant les
       requêtes l'une après l'autre, « mcdo » rendait **six sandwichs** et coupait les frites et
       les nuggets à la limite d'affichage. Or qui tape « mcdo » compose un MENU. Un tour à la
       fois : un sandwich, des frites, des nuggets, puis on recommence. */
    const listes=reqs.map(r=>_ciqualChercherUne(r, max||6, promouvoir));
    const vus=new Set(), tout=[], lim=max||6;
    for(let i=0; tout.length<lim && listes.some(l=>i<l.length); i++){
      for(const l of listes){
        if(tout.length>=lim) break;
        const a=l[i]; if(!a || vus.has(a[0])) continue;
        vus.add(a[0]); tout.push(a);
      }
    }
    return tout;
  }
  return _ciqualChercherUne(q, max, promouvoir);
}
/* ═══ 🔎 FOOD SEMANTICS V1 — FS-01 : LE RÉSOLVEUR DÉTERMINISTE (02/10/2026, demande de Michel) ═══
   ⛔⛔ LE DÉFAUT, MESURÉ SUR MASTER f31dc234 : le classement CIQUAL tenait en trois clés —
   « commence par » · « a dû approximer » · « nom le plus court » — puis l'ORDRE DU FICHIER à égalité,
   et une coupure à 400 candidats qui dépendait elle aussi de cet ordre. Résultat : « café » →
   « Café, moulu », « thé » → « Thé, feuille », « fromage » → « Fromage de tête », « omelette » →
   « Omelette norvégienne », « crêpe » → « Crêpe dentelle », « gaufre » → « Gaufrette ». Un nom court
   n'est pas la forme qu'on mange.
   ⭐ LE CONTRAT (FS-01, minimal et extensible pour FS-02/FS-03) :
     ① `_fsIntention(q)` lit la requête : GÉNÉRIQUE (« café ») ou EXPLICITE (« café moulu ») — une
        forme nommée par la personne GAGNE TOUJOURS sur une préférence par défaut ;
     ② `_fsCle(a, intention)` rend une clé de tri EXPLICABLE, sans hasard ni ordre d'arrivée :
          [commence-par · forme non demandée · approximation · mot entier · nom de tête exact ·
           nom de tête au singulier · longueur · nom · code] ;
        ⚠️ l'APPROXIMATION vient JUSTE APRÈS la forme : la forme exacte tapée bat la forme dépluralisée
        (« pates » → « Pâtes sèches », jamais « Pâté » — mesuré : plus bas, « Pâté » remontait 2ᵉ), mais
        une forme non demandée descend d'abord (« haricots verts » → « Haricot vert », pas « Haricots
        verts, purée », dont le pluriel est pourtant exact) ;
     ③ même requête + même base + mêmes alias + même version = même résultat, même ordre.
   ⛔ LES FORMES (la taxonomie de FS-02 ci-dessous) : pour la PRÉFÉRENCE par défaut, elles se lisent en tête
   des QUALIFICATIFS de CIQUAL — ce qui suit la 1ʳᵉ virgule (« Pomme, sèche », « Thé, feuille », « Café,
   poudre soluble »). ⚠️ Jamais dans le 1ᵉʳ segment : « Pâtes sèches, standard, cuites » sont des pâtes
   CUITES, et « Purée de pommes » est une compote, pas un état. *Une forme se lit là où la table la range.*
   ⛔ Pas d'IA, pas de dictionnaire de synonymes, pas de préférences par historique : FS-04 → FS-07.
   ⚖️ D-036 (Michel) : l'ordre physique du fichier CIQUAL n'est JAMAIS un départage sémantique. */
/* ═══ 🧩 FS-02 — LA TAXONOMIE DES FORMES (02/10/2026, demande de Michel) ═══════════════════════════
   UNE table (`_FS_FORMES`), UNE fonction (`_fsFormesDuTexte`), lues par la requête ET par les candidats :
   *une forme ne se reconnaît pas d'une façon côté requête et d'une autre côté aliment* (R2).
   Trois notions SÉPARÉES, à ne jamais mélanger :
     ① les formes NOMMÉES dans la requête          → `_fsIntention(q).formes`
     ② les formes que PORTE un candidat            → `_fsFormesDuTexte(nom)`
     ③ la PRÉFÉRENCE par défaut (requête générique) → `_fsPreference` (FS-03, plus bas) — elle LIT la
        taxonomie, elle n'y écrit rien : `_FS_FORMES` reste purement DESCRIPTIVE.
   ⭐ Mesuré sur la vraie base (3 341 aliments proposables) avant d'écrire une ligne — les occurrences et
   les pièges sont dans `docs/FOOD-SEMANTICS.md` §9. Ce qui en est sorti, et qui gouverne la table :
   · on reconnaît des MOTS ENTIERS (découpés sur l'espace et la barre : « sauté/poêlé »), jamais une
     sous-chaîne — « grille-pain » n'est pas « grillé », « Gaufrette » n'est pas une gaufre ;
   · « sans X » n'est pas X : « Bette, côte (sans feuille) » ne porte pas de feuille ;
   · ⚠️ SEC et SÉCHÉ ne font qu'UNE forme (`seche`) : sans les accents ils sont indiscernables, et CIQUAL
     écrit « sèche » pour le fruit séché (« Pomme, sèche ») comme pour le légume sec (« Lentille, sèche »).
     La séparer serait inventer une distinction que la table ne porte pas ;
   · ⛔ aucune équivalence entre formes (« riz sec » ≠ « Riz blanc, cru ») : FS-02 dit ce que le libellé
     PORTE, il ne traduit pas ;
   · ⛔ volontairement NON reconnus (ambigus, mesurés) : « poêlée » (le plus souvent un PLAT : « Poêlée de
     légumes, surgelée, crue »), « rôti » (un MORCEAU : « Porc, rôti cru »), « plat » (« Haricot plat »),
     « déshydratée reconstituée » (une soupe prête : ni sèche, ni boisson), « précuit » (pas cuit). */
const _FS_VERSION=3;
const _FS_FORMES={
  /* forme : `suites` = mots (ou suites de mots) qui la portent, NORMALISÉS · `tete` = seulement en tête
     du NOM (après un petit mot) · `avec` = un mot qui doit AUSSI être dans le texte · `cherche` = ce
     qu'on cherche dans le nom quand la personne la nomme. L'ordre des clés est l'ordre de sortie. */
  cru:      {suites:[['cru'],['crue'],['crus'],['crues']]},
  cuit:     {suites:[['cuit'],['cuite'],['cuits'],['cuites'],['bouilli'],['bouillie'],['bouillis'],['bouillies'],
                     ['braise'],['braisee'],['braises'],['braisees'],['frit'],['frite'],['frits'],
                     ['grille'],['grillee'],['grilles'],['grillees'],['saute'],['sautee'],['sautes'],['sautees'],
                     ['poele'],['poeles'],['vapeur']]},
  seche:    {suites:[['sec'],['secs'],['seche'],['seches'],['sechee'],['sechees']], cherche:'sec'},
  poudre:   {suites:[['poudre'],['poudres'],['moulu'],['moulue'],['moulus'],['moulues'],['soluble'],['solubles']]},
  feuille:  {suites:[['feuille'],['feuilles']]},
  boisson:  {suites:[['boisson'],['boissons'],['pret','a','boire'],['prete','a','boire'],['prets','a','boire'],
                     ['infuse'],['infusee'],['infusion']]},
  puree:    {suites:[['puree'],['purees']]},
  /* une SAUCE est l'aliment lui-même : le mot OUVRE le nom (« Sauce au curry »). Mesuré : en tête d'un
     qualificatif, c'est un plat en sauce (« Ravioli au boeuf, sauce tomate », « Maquereau, …, en sauce »). */
  sauce:    {suites:[['sauce'],['sauces']], tete:true},
  prepare:  {suites:[['preemballe'],['preemballee'],['preemballes'],['preemballees'],['cuisine'],['cuisinee'],
                     ['cuisines'],['cuisinees'],['fait','maison'],['faite','maison'],['restauration','rapide']]},
  /* une PARTIE de l'aliment, selon la convention CIQUAL « Oeuf, blanc (blanc d'oeuf) » — le mot « blanc »
     seul ne suffit pas (« Riz blanc », « Fromage blanc ») : il faut l'œuf dans le même texte. */
  partie:   {suites:[['blanc'],['blancs'],['jaune'],['jaunes']], avec:['oeuf','oeufs','doeuf','doeufs']},
  surgele:  {suites:[['surgele'],['surgelee'],['surgeles'],['surgelees']]},
  conserve: {suites:[['appertise'],['appertisee'],['appertises'],['appertisees'],['conserve'],['conserves'],['semi-conserve']]}
};
const _FS_ORDRE=Object.keys(_FS_FORMES);
/* Le singulier d'un mot de recherche, par la MÊME règle que `_afMotDansNom` (R2). */
function _fsSing(m){ const f=m.slice(-1); return (m.length>=4&&(f==='s'||f==='x'))?m.slice(0,-1):m; }
/* ⭐ LA fonction canonique. `opt.qualificatifs` : seulement après la 1ʳᵉ virgule · `opt.debut` : la forme
   doit ouvrir son segment (éventuellement après un petit mot : « Oeuf, EN poudre »). Rend les formes
   dans l'ordre de la table — un tableau stable, sans doublon, qui ne dépend que du texte. */
function _fsFormesDuTexte(texte, opt){
  opt=opt||{};
  const segs=String(texte||'').split(',').map(s=>_afNorm(s).split(/[\s\/]+/).filter(Boolean));
  const tous=[].concat.apply([], segs);
  const trouve={};
  segs.slice(opt.qualificatifs?1:0).forEach(t=>{
    for(const f of _FS_ORDRE){
      const F=_FS_FORMES[f];
      if(trouve[f] || (F.avec && !tous.some(x=>F.avec.indexOf(x)>=0))) continue;
      for(const suite of F.suites){
        for(let i=0;i+suite.length<=t.length && !trouve[f];i++){
          if(!suite.every((m,k)=>t[i+k]===m)) continue;
          if(i>0 && t[i-1]==='sans') continue;                                   // « sans feuille »
          if((opt.debut||F.tete) && !t.slice(0,i).every(x=>_AF_OUTILS.has(x))) continue;  // R2 : les petits mots de `_afMots`
          if(F.tete && t!==segs[0]) continue;                                       // `tete` : le 1ᵉʳ segment seulement
          trouve[f]=true;
        }
        if(trouve[f]) break;
      }
    }
  });
  return _FS_ORDRE.filter(f=>trouve[f]);
}
/* ① L'INTENTION : quelles formes la personne a-t-elle NOMMÉES ? Aucune → requête générique. Les formes
   se lisent par la MÊME fonction que celles des aliments ; seul `cherche` réécrit un mot (« séchée » doit
   trouver « Pomme, sèche »). */
function _fsIntention(q){
  const formes=_fsFormesDuTexte(q);
  const recherche=_afMots(q).map(m=>{
    for(const f of _FS_ORDRE){
      const F=_FS_FORMES[f];
      if(F.cherche && F.suites.some(s=>s.length===1 && s[0]===m)) return F.cherche;
    }
    return m;
  });
  return {version:_FS_VERSION, mots:recherche, formes:formes, generique:formes.length===0};
}
/* Le nom de tête : 1ᵉʳ segment, sans « (aliment moyen) ». « Fromage (aliment moyen) » → « fromage » ;
   « Crêpe, nature, préemballée » → « crepe ». `sing` : au singulier (« crêpes » → « Crêpe, nature »). */
function _fsTete(nom, sing){
  const m=_afMots(String(nom||'').split(',')[0].replace(/\(aliment moyen\)/i,''));
  return (sing?m.map(_fsSing):m).join(' ');
}
/* ═══ 🎯 FS-03 — LES PRÉFÉRENCES PAR DÉFAUT (02/10/2026, demande de Michel) ═══════════════════════════════
   La question : *« quand la personne ne précise pas la forme, laquelle proposer en premier ? »*
   ⛔⛔ « Une préférence générique n'est JAMAIS une correction d'une requête explicite. » Une forme nommée
        n'est jamais évitée, et un profil ne s'applique qu'à une requête SANS forme.
   ⛔⛔ « Il n'existe pas de règle universelle cuit > cru. » Dans un journal alimentaire, on pèse cru OU cuit :
        une préférence de cuisson n'existe que là où elle est PROUVÉE sur la vraie base, aliment par aliment.
   Elle a deux étages, et c'est tout :
   ① ÉVITER, pour toute requête générique : un aliment qui porte une forme TRANSFORMÉE qu'on n'a pas nommée
     (poudre, feuille, sec/séché, purée, partie — la règle de FS-01 — et une SAUCE) descend. Une forme se lit
     en tête d'un segment ; un aliment SANS forme reconnue n'est jamais pénalisé (1 298 sur 3 341).
   ② PRÉFÉRER, pour quelques requêtes nommées — EXACTEMENT celles-là (« riz », pas « riz au lait » ; « pâtes »,
     pas « pâtes bolognaise ») — une forme précise, quand la base offre un choix PROPRE. Chaque profil dit
     pourquoi. ⚠️ La préférence choisit le PREMIER résultat, rien d'autre : elle remonte en tête le meilleur
     candidat qui porte la forme préférée et laisse le reste de la liste tel quel. Mesuré : appliquée à toute
     la liste, elle repoussait TOUT le cru sous le cuit, contre la décision de Michel du 03/09 (« les deux, le
     cuit en premier », ft-v1115 — le cru reste JUSTE DESSOUS). Et quand la table d'alias a déjà choisi le
     premier résultat, la préférence ne joue pas : deux mécanismes ne choisissent pas la même chose (R2). ⛔ Volontairement SANS profil : viandes, poissons, œufs (cru ou cuit selon ce qu'on pèse),
     courgette et légumes en général (aucune préférence prouvée), soupes (CIQUAL ne sépare pas une soupe
     en poudre d'une soupe prête : « déshydratée reconstituée » EST prête). */
const _FS_EVITE_GENERIQUE=['poudre','feuille','seche','puree','partie','sauce'];
const _FS_PREFS_GENERIQUES=[
  {requetes:['riz'], prefere:['cuit'],
   raison:'riz : la base sépare proprement cru et cuit (Riz blanc, cru / Riz blanc, cuit) — on mange du riz cuit ; « riz cru » et « riz sec » restent explicites'},
  {requetes:['pates'].concat(_AF_FORMES_PATES), prefere:['cuit'],                  // R2 : la liste des formes de pâtes
   raison:'pâtes : « Pâtes sèches, standard, crues » / « …, cuites » — même produit, deux états ; « pâte » (singulier) reste le pâté'},
  {requetes:['haricot vert'], prefere:['cuit'],
   raison:'haricots verts : « Haricot vert, cru » / « Haricot vert, cuit » — le légume se mange cuit ; cru, surgelé, purée restent explicites'},
  {requetes:['curry'], ambigu:true,
   raison:'curry : poudre, sauce ou plat — aucune préférence défendable ; le comportement de FS-01 est conservé (« Curry, poudre »)'}
];
/* Le profil d'une requête : seulement si elle est GÉNÉRIQUE et égale à l'une des requêtes du profil (au
   pluriel près, mot par mot : « haricots verts »). Jamais par préfixe. */
function _fsProfil(it){
  if(!it.generique) return null;
  const q=it.mots.join(' ');
  for(const p of _FS_PREFS_GENERIQUES)
    for(const r of p.requetes){
      const pluriel=r.split(' ').map(m=>/s$/.test(m)?m:m+'s').join(' ');
      if(q===r || q===pluriel) return p;
    }
  return null;
}
/* ⭐ LA couche canonique, en deux fonctions qui ne lisent QUE la taxonomie :
   ① `_fsPreference(it, nom)` : 1 = neutre · 2 = évité (une clé de tri) ;
   ② `_fsPromouvoir(it, out)` : remonte en tête le meilleur candidat qui porte la forme préférée. */
function _fsPreference(it, nom){
  const p=_fsProfil(it);
  if(p && p.ambigu) return 1;
  const evite=_FS_EVITE_GENERIQUE.filter(f=>it.formes.indexOf(f)<0);    // ⛔ une forme NOMMÉE n'est jamais évitée
  return _fsFormesDuTexte(nom, {debut:true}).some(f=>evite.indexOf(f)>=0) ? 2 : 1;
}
/* `out` est TRIÉ ({k, a}). On ne promeut qu'un candidat aussi bon que le premier sur ce qui compte avant
   la forme (il commence par le mot tapé) et qui n'est ni évité ni privé d'une forme nommée. */
function _fsPromouvoir(it, out){
  const p=_fsProfil(it);
  if(!p || !p.prefere || !out.length) return out;
  const i=out.findIndex(x=>x.k[0]===out[0].k[0] && x.k[1]===1
                         && _fsFormesDuTexte(x.a[1]).some(f=>p.prefere.indexOf(f)>=0));
  if(i>0) out.unshift(out.splice(i,1)[0]);
  return out;
}
/* ② LA CLÉ DE TRI — plus petite = plus haut. Chaque position se dit en une phrase. */
function _fsCle(a, it, r){
  const n=_afNorm(a[1]);
  /* FORME : 3 = il manque une forme NOMMÉE par la personne (lue partout dans le nom : « Lait en poudre ») —
     l'explicite passe AVANT toute préférence ; sinon la préférence par défaut (FS-03) : 2 évité · 1 neutre. */
  const manque = it.formes.some(f=>_fsFormesDuTexte(a[1]).indexOf(f)<0);
  const forme = manque ? 3 : _fsPreference(it, a[1]);
  /* nom de tête EXACT : ce qu'on a tapé est le nom même de l'aliment (« Fromage (aliment moyen) »,
     « Omelette au fromage, faite maison » pour « omelette fromage »). */
  const teteExacte = (_fsTete(a[1], false)===it.mots.join(' '))?0:1;
  /* ⛔ PAS DE PRÉFÉRENCE « ALIMENT MOYEN » DANS LE TRI — essayée, puis retirée sur mesure : elle
     faisait passer « Pâtes fraîches farcies (aliment moyen) » devant les pâtes et « Cola, sans
     précision » devant « Cola, sucré » (non-régression ft-v1113). L'aliment moyen reste le choix
     de la TABLE D'ALIAS, mot par mot, là où il se lit (« pomme », « tomate »). */
  /* nom de tête au SINGULIER : « crêpes » → « Crêpe, nature ». */
  const teteSing = (_fsTete(a[1], true)===it.mots.map(_fsSing).join(' '))?0:1;
  /* mot ENTIER : « gaufre » est un mot de « Gaufre bruxelloise », pas de « Gaufrette ». */
  const entier = _fsMotsEntiers(it.mots, a[1])?0:1;
  return [r[0], forme, r[1], entier, teteExacte, teteSing, n.length, n, a[0]];
}
/* Le test « mot ENTIER » de la clé, seul propriétaire (R2) : la clé de tri ci-dessus ET la pertinence de D-042
   (`_afGeneriqueDevant`) le lisent — deux copies divergeraient. Chaque mot tapé est un mot du nom, au singulier près. */
function _fsMotsEntiers(mots, nom){
  const w=_afNorm(nom).split(' ');
  return mots.every(m=>{ const s=_fsSing(m);
    return w.some(x=>x===m||x===s||_fsSing(x)===s); });
}
function _fsComparer(x, y){
  for(let i=0;i<x.length;i++){ if(x[i]<y[i]) return -1; if(x[i]>y[i]) return 1; }
  return 0;
}
function _ciqualChercherUne(q, max, promouvoir){
  if(!_ciqual) return [];
  const it=_fsIntention(q);                   // 🔎 FS-01 : l'intention, puis les mots à chercher
  const mots=it.mots;                         // R2 : découpage par `_afMots` (ft-v1119)
  if(!mots.length) return [];
  const out=[];
  for(const a of _ciqual.a){
    /* ⛔ ON ÉCARTE LES ALIMENTS SANS CALORIES DÉTERMINÉES (143 sur 3 484). Dans CIQUAL, « - »
       veut dire « non déterminé », PAS zéro — et `tools/ciqual.py` le garde exprès à `null`
       plutôt que d'inventer un 0. Mais un aliment dont on ne connaît pas les calories ne peut
       pas servir un journal alimentaire : le proposer serait offrir une ligne qu'on ne peut
       pas enregistrer. C'est un RETRAIT DÉCIDÉ, donc écrit (R30) — la donnée reste dans le
       fichier, c'est l'affichage qui la filtre. */
    if(a[3]===null||a[3]===undefined) continue;
    const n=_afNorm(a[1]);
    /* 🥛 NUT-FOOD-VARIANTS-03 : dans la table nationale, un mot SUIVI d'un autre est un mot ENTIER du nom (« cola zéro »
       ↛ « chocolat ») ; le dernier mot reste partiel (« cola » seul touche encore « chocolat » : dette nommée).
       ⛔ Seulement ici : « Déjà noté par toi » garde ses faux amis connus (œuf → Bœuf haché), figés par D-042. */
    const r=_afRang(mots, n, true);
    if(!r) continue;
    /* Un nom COURT qui commence par ce qu'on a tapé reste un critère — mais APRÈS la forme et le nom
       de tête (FS-01) : « Banane » avant « Banane plantain, crue, prélevée en Guadeloupe ». */
    out.push({k:_fsCle(a, it, r), a:a});
    /* ⛔ FS-01 : PLUS DE COUPURE À 400. Elle gardait les 400 PREMIERS du fichier, donc le résultat
       dépendait de l'ordre d'arrivée des candidats ; trier 3 484 lignes au plus coûte ~1 ms. */
  }
  out.sort((x,y)=>_fsComparer(x.k, y.k));
  if(promouvoir!==false) _fsPromouvoir(it, out);   // 🎯 FS-03 : le 1ᵉʳ résultat d'une requête générique
  return out.slice(0, max||6).map(x=>x.a);
}
/* ⭐ R2 : un aliment CIQUAL remplit le formulaire par le MÊME chemin que le code-barres et la
   recherche Open Food Facts — grammes, provenance, note d'état. Un 3ᵉ chemin de remplissage
   finirait par diverger des deux autres. */
/* 🍔 UN PRODUIT DE MARQUE REMPLIT LE FORMULAIRE PAR LE MÊME CHEMIN QUE TOUT LE RESTE (R2).
   ⭐ La PORTION est pré-remplie (232 g pour un Big Mac) : c'est ce qu'on mange, et le champ
   quantité dit d'où vient ce nombre depuis ft-v1105. Sans portion connue (cas Domino's, dont la
   source ne publie que du pour-100 g), on retombe sur 100 g et la personne met son poids —
   exactement comme un aliment de la table nationale. */
function _afSuggPrendreMarque(i){
  const idx=_afSuggMarq[i]; if(idx==null || !_marques) return;
  const a=_marques.a[idx];
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (proposition marque). */
  const qPose=_n2QteRepriseAvantFiche();   // D-101 ⑧/⑨ : relevée AVANT que l'aliment d'avant s'oublie
  try{ _afOublierAliment(); }catch(e){}
  _bcNutr=_n2MarqueRef(a);
  const sid=('marque:'+a[0]+':'+a[1]).slice(0,32);
  _offRemplirFormulaire({serving_quantity:a[7]||0, nutriments:{}}, sid, 'marque', false, 'marque');
  const dit=_n2ReposerQte(qPose);   // avant `attendu` : ce que l'écran montre, quantité comprise
  /* ⛔ LA PROVENANCE DIT CE QU'ELLE EST, y compris quand les kcal ont été DÉRIVÉES des macros
     (R32 : mesuré / estimé / propriétaire). On ne présente jamais un calcul comme une
     publication. */
  /* ⛔ LE DOUTE DESCEND JUSQU'À LA DONNÉE (R4) : il ne suffit pas de l'afficher dans la liste,
     il doit rester attaché à la ligne enregistrée — sinon on ne saura plus, dans trois mois,
     qu'un chiffre du journal était signalé comme douteux le jour où on l'a pris. */
  _afSetSrc({saisie:'marque', origine:'marque', sourceId:sid, etat:null,
             ...(a[9]? {doute:String(a[9]).slice(0,90)} : {}),
             ...(a[8]? {kcalDerivee:true} : {}),
             per100:_per100De(_bcNutr),
             attendu:_afLuFormulaire()});
  /* ⚠️ ET IL SE REDIT DANS LE FORMULAIRE, là où on appuie sur « Ajouter » : la liste défile,
     le formulaire est le dernier écran avant l'enregistrement. */
  _afNoteEtat(a[9] ? ('⚠️ '+String(a[9])+'. Valeur publiée par '+a[0]+' : à toi de juger.') : _bcNutr.name);
  _afSuggVider();
  if(dit){ const nm=document.getElementById('af-bc-name'); if(nm) nm.textContent+=dit; }
  toast(a[9] ? 'Valeur signalée — vérifie avant d\'ajouter ⚠️' : (dit ? 'Ta quantité est gardée ✅' : 'Ajuste la quantité ✅'), a[9]?'info':'success');
}
function _afSuggPrendreCiqual(i){
  const a=_afSuggCiq[i]; if(!a) return;
  /* ⛔⛔ LE PLUS COÛTEUX DES SIX : `data/ciqual.json` porte les décimales (3 298 aliments sur
     3 484), et on les jetait ici même, à la lecture. */
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (proposition CIQUAL). */
  const qPose=_n2QteRepriseAvantFiche();   // D-101 ⑧/⑨ : relevée AVANT que l'aliment d'avant s'oublie
  try{ _afOublierAliment(); }catch(e){}
  _bcNutr=_ref100(a[1], a[3], a[4], a[5], a[6], {origine:'ciqual'});
  /* ⚠️ PAS D'ÉTAT « tel-que-vendu » DANS LA PROVENANCE, et c'est une vraie différence avec
     Open Food Facts : un produit emballé donne toujours ses valeurs TELLES QUE VENDUES (donc
     sèches pour des pâtes), alors que CIQUAL dit l'état EN TOUTES LETTRES dans le nom — « Riz
     blanc, cuit, sans sel ajouté ». Marquer `tel-que-vendu` serait donc faux ici.
     ⭐ La NOTE d'avertissement, elle, continue de se lever (elle lit le nom) : c'est utile,
     puisqu'un « Riz blanc, cru » pèse bien 3 fois moins que le même riz cuit. */
  _offRemplirFormulaire({serving_quantity:0, nutriments:{}}, 'ciqual:'+a[0], 'ciqual');
  const dit=_n2ReposerQte(qPose);   // avant `attendu` : ce que l'écran montre, quantité comprise
  _afSetSrc({saisie:'ciqual', origine:'ciqual', sourceId:'ciqual:'+a[0], etat:null,
             per100:_per100De(_bcNutr),
             attendu:_afLuFormulaire()});
  _afSuggVider();
  if(dit){ const nm=document.getElementById('af-bc-name'); if(nm) nm.textContent+=dit; }
  toast(dit ? 'Ta quantité est gardée ✅' : 'Ajuste la quantité ✅','success');
}
/* ═══ 🔎 DES PROPOSITIONS QUAND ON TAPE UN ALIMENT (22/08/2026) ═══════════════════════════
   Michel, après son PREMIER vrai repas noté : *« pour rentrer les aliments il n'y a pas de choix
   de propositions donc je suis obligé de faire fonctionner l'IA »*.
   ⭐⭐ IL A RAISON, ET C'EST LE TROU N°1 DU DOSSIER NUTRITION. Le champ « à la main » était un
   texte VIDE : soit on connaît ses macros par cœur, soit on dépense une estimation IA — pour
   une banane. Le code-barres, lui, ne sert que si on a l'emballage sous la main.
   ⭐ DEUX SOURCES, ET AUCUNE INVENTÉE :
     ① CE QUE LA PERSONNE A DÉJÀ NOTÉ — instantané, hors ligne, ZÉRO invention : ce sont ses
        propres entrées, avec ses propres grammages. Au 3ᵉ jour, son petit-déjeuner se note en
        un tap. C'est aussi ce qui branche enfin la matière de « tes repas habituels ».
     ② LA RECHERCHE OPEN FOOD FACTS — l'app lui parle DÉJÀ pour les codes-barres : même serveur,
        gratuit, sans clé ni quota. De vraies valeurs, avec leur provenance enregistrée.
   ⛔ AUCUN APPEL IA N'EST CONSOMMÉ par ces deux chemins.
   ⛔ ET RIEN AU DÉMARRAGE : tout part d'une frappe, jamais de l'ouverture de l'app (règle d'or
      #4 — l'app doit s'ouvrir à la salle sans attendre le réseau).
   ⚠️ LIMITE ÉCRITE : Open Food Facts est une base de PRODUITS DE MARQUE. « Banane » y rend des
      bananes de marque, pas l'aliment générique — la base CIQUAL (3 484 aliments génériques)
      reste le bon outil pour ça, et elle n'est pas encore là. On ne fait pas semblant du
      contraire, et on n'invente surtout pas de valeurs génériques nous-mêmes (R29). */
let _afSuggTimer=null, _afSuggLoc=[], _afSuggOff=[], _afSuggCiq=[], _afSuggMarq=[];
const _AF_SUGG_MIN=2;          // en dessous, tout matche : la liste serait du bruit
const _AF_SUGG_DELAI=450;      // on ne part pas au réseau à chaque lettre

// Normalisation légère : accents et casse ne doivent pas empêcher de retrouver « pâtes ».
/* \u26a0\ufe0f LE BUG DU \u00ab BLANC D'\u0152UF \u00bb (22/08/2026) \u2014 Michel tape \u00ab poulet \u00bb et ne trouve rien ; en
   creusant sur un produit d'\u0153uf liquide, le vrai coupable \u00e9tait le \u018e LIGATURE. `normalize('NFD')`
   d\u00e9compose les ACCENTS (\u00e9 \u2192 e + accent), mais PAS les ligatures \u0153/\u00e6 \u2014 ce sont deux lettres
   fusionn\u00e9es en UNE, pas une lettre accentu\u00e9e. Or le clavier iPhone en fran\u00e7ais CORRIGE
   AUTOMATIQUEMENT \u00ab oeuf \u00bb en \u00ab \u0153uf \u00bb pendant la frappe, et CIQUAL \u00e9crit tous ses noms en
   \u00ab oe \u00bb s\u00e9par\u00e9 (\u00ab Oeuf, blanc\u2026 \u00bb). R\u00e9sultat mesur\u00e9 : taper \u00ab \u0153uf \u00bb ou \u00ab b\u0153uf \u00bb \u2014 donc
   quasiment toujours, sur iPhone \u2014 rendait Z\u00c9RO r\u00e9sultat, alors que l'aliment existe. Le
   \u00ab poulet \u00bb de Michel n'avait rien \u00e0 voir (juste une version pas encore rafra\u00eechie), mais ce
   bug-l\u00e0 est r\u00e9el et touche bien plus de monde : \u0153uf, b\u0153uf, s\u0153ur, c\u0153ur, n\u0153ud, v\u0153u\u2026 */
/* \u26a0\ufe0f SUITE DU BUG DE LA LIGATURE (22/08/2026) \u2014 Michel : \u00ab faut aller voir aussi avec les
   accents, le E tr\u00e9ma, tous les caract\u00e8res sp\u00e9ciaux \u00bb. V\u00e9rifi\u00e9 SYST\u00c9MATIQUEMENT sur les deux
   bases (CIQUAL + Compl'Alim, ~132 000 noms) plut\u00f4t que de deviner :
     \u00b7 accents (\u00e9, \u00e8, \u00ea, \u00e0\u2026), TR\u00c9MA (\u00eb, \u00ef, \u00fc) et C\u00c9DILLE (\u00e7) \u2192 d\u00e9j\u00e0 corrects, NFD les d\u00e9compose
       tous en lettre + accent, et la ligne suivante les retire ;
     \u00b7 APOSTROPHE : le clavier iPhone convertit AUTOMATIQUEMENT l'apostrophe droite (') tap\u00e9e
       en apostrophe COURBE (') pendant la frappe. 238 aliments CIQUAL en portent une
       (\u00ab Soupe \u00e0 l'oignon \u00bb, \u00ab Saut\u00e9 d'agneau \u00bb\u2026) \u2014 mesur\u00e9 : \u00ab aujourd'hui \u00bb (droite, tap\u00e9e) et
       \u00ab aujourd'hui \u00bb (courbe, stock\u00e9e) ne se reconnaissaient PAS comme le m\u00eame mot. On la
       retire purement et simplement (elle ne porte aucun sens pour la recherche), avec ses
       variantes \u2018 \u00b4 ` rencontr\u00e9es dans les donn\u00e9es (parfois des coquilles d'origine, ex.
       \u00ab PROBIO\u00b4DIET \u00bb, \u00ab l'acide hyaluronique \u00bb). */
/* ⛔⛔ LA PONCTUATION DEVIENT UN ESPACE (ft-v1119) — mesuré en auditant la base pour GPT :
   `Boulgour, cuit` ne rendait **RIEN**, parce que le mot cherché devenait `boulgour,` **avec sa
   virgule collée**, et qu'aucun nom ne contient ça. 4 cas sur 6. ⚠️ `Riz blanc, cuit` marchait —
   **par coïncidence** : la virgule tombait au même endroit dans le nom de la table.
   ⭐ UN ESPACE, ET NON RIEN : supprimer un séparateur recollerait deux mots qui n'ont rien à
   voir (« bouillie/cuite » deviendrait « bouilliecuite »).
   ⛔⛔ ET LA BARRE `/` EST VOLONTAIREMENT ABSENTE DE LA LISTE — mesuré, pas supposé. Elle n'est
   pas nécessaire : `Lentilles, cuites` se répare par la virgule seule, et « cuite » se trouve
   déjà comme sous-chaîne dans « bouillie/cuite ». ⚠️ Et l'espacer coûterait cher : la table
   d'alias porte une clé `lait 1/2 ecreme`, normalisée par `tools/alias.py` — l'app chercherait
   `lait 1 2 ecreme` et ne la trouverait plus. *Une règle qu'on ajoute « pour être complet »
   peut faire disparaître une entrée en silence.*
   ⛔ L'apostrophe reste SUPPRIMÉE (et non espacée) : « huile d'olive » → `huile dolive`, et le
   nom subit la même transformation — c'est ce qui les fait correspondre depuis toujours.
   ⚠️ CETTE FONCTION EST LE MIROIR DE `norm()` DANS `tools/alias.py` : les clés de la table
   d'alias sont normalisées là-bas. Toute règle ajoutée ici DOIT l'être là-bas, sinon une clé
   devient introuvable — mesuré sur `lait 1/2 ecreme`, la seule qui portait de la ponctuation. */
/* 🥛 NUT-FOOD-VARIANTS-01 (12/10/2026) — UN TAUX RESTE UN NOMBRE COLLÉ À SON « % ». « 5 % » (typographie
   française) et « 5% » s'écrivent pareil ; la virgule décimale D'UN TAUX (« 1,2% ») devient un point au lieu de couper
   le nombre en deux — seulement devant un « % » : une quantité (« eau 1,5 l ») reste un détail ignoré (NUT-FOOD-VARIANTS-02). Mesuré : « steak haché 5 % » perdait son 5 et son % (deux mots d'une lettre, que `_afMots` écarte),
   et « chocolat noir 70% » ne retrouvait pas « Chocolat noir 70 % de cacao ». Un seul propriétaire : la requête ET
   les noms passent ici (R2). */
function _afNorm(t){
  return String(t||'').toLowerCase().replace(/(\d),(\d+)\s*%/g,'$1.$2%').replace(/(\d)\s+%/g,'$1%').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\u0153/g,'oe').replace(/\u00e6/g,'ae')
    .replace(/['\u2019\u2018`\u00b4\u02bc]/g,'')
    .replace(/[,;:!?()\[\]{}\u00ab\u00bb"\u2013\u2014]+/g,' ')
    .replace(/\s+/g,' ').trim();
}
/* ═══ 🔍 UN SEUL PROPRIÉTAIRE DU DÉCOUPAGE D'UNE REQUÊTE (ft-v1119, R2) ══════════════════════
   Les QUATRE recherches — les aliments, les compléments, le fast-food et son propre journal —
   découpaient la frappe chacune de leur côté, à l'identique. *Le commentaire de `_afRang` disait
   déjà qu'elles avaient eu le même défaut et qu'elles devaient le corriger au même endroit.*
   ⛔⛔ LE 2ᵉ DÉFAUT MESURÉ : les MOTS-OUTILS étaient exigés comme sous-chaîne. `filet de bœuf`
   ne rendait **RIEN**, alors que `6116 · Boeuf, filet cru` existe — le mot `de` fait 2 lettres,
   donc il était conservé, et « boeuf, filet cru » ne contient aucun `de`.
   ⚠️⚠️ ET ÇA MARCHAIT 7 FOIS SUR 8 **PAR ACCIDENT** : le `de` se trouve dans « vian**de** »,
   « Pomme **de** terre », « à **la** grecque », « **au** naturel ». *Une règle qui ne marche que
   par accident marchera un jour de moins.*
   ⛔⛔ CE QU'ON NE JETTE JAMAIS, ET C'ÉTAIT NOMMÉ AVANT D'ÉCRIRE UNE LIGNE :
     · `sans` et `avec` — « coca sans sucre » deviendrait « coca sucre », **l'exact contraire** ;
     · `the` — c'est le THÉ une fois les accents retirés, un vrai aliment ;
     · tout ce qui n'est pas dans cette liste fermée : on ne devine pas ce qu'est un mot-outil.
   ⛔ ET SI TOUT ÉTAIT DES MOTS-OUTILS, ON GARDE LA FRAPPE TELLE QUELLE : quelqu'un qui tape
   « des » doit obtenir ce qu'il obtenait avant, pas le vide.
   ⚠️⚠️ ET LE FILTRE VIT ICI, PAS AVANT LA TABLE D'ALIAS — la mesure l'a dit avant le code :
   **99 clés d'alias contiennent un mot-outil** (`pomme de terre`, `blanc de poulet`, `fromage de
   chèvre`…). Les filtrer en amont cassait ces 99 alias, et `pomme de terre` retombait sur la
   version CRUE au lieu de la cuite. *On retire les mots-outils pour CHERCHER, jamais pour
   RECONNAÎTRE.* */
const _AF_OUTILS=new Set(['de','du','des','la','le','les','un','une','au','aux','en','et']);
function _afMots(q){
  const bruts=_afNorm(q).split(/\s+/).filter(m=>m.length>1);
  const gardes=bruts.filter(m=>!_AF_OUTILS.has(m));
  return gardes.length?gardes:bruts;          // jamais vide si la frappe ne l'était pas
}
/* ═══ 🍽️ NUT-LOT-B (13/10/2026, mission de Michel) — LA REQUÊTE DIT L'ALIMENT, PAS LA QUANTITÉ ═══════════════════════
   Mesuré sur la base : « riz 100g », « poulet 200g », « lait 250 ml », « riz. » (le point de la saisie mobile) ne rendaient
   RIEN ; « eau 1,5 l » et « 2 oeufs » perdaient leur alias (la table se lit sur la requête ENTIÈRE) ; « coca 0 » jetait le 0
   et mettait le cola SUCRÉ en tête (D-070) ; « magnésium 20 g » proposait du « 200 mg » (le « g » d'une lettre était jeté).
   ⭐ D2 (Michel) : une quantité tapée sert UNIQUEMENT à retrouver l'aliment — elle ne pré-remplit rien (garde LOT-C).
   UN propriétaire, deux lectures, TOUJOURS de la REQUÊTE (jamais d'un nom de la base — B2) :
   ① `_afRequete(q)` : la requête comme on la cherche — le point final de saisie retiré, une quantité lue d'un bloc
      (« 100 g » → « 100g », « 1,5 l » → « 1.5l ») ; `_afMotDansNom` la retrouve écrite avec une espace dans un nom
      (« Coca-Cola 500 ml »). Un TAUX n'en est pas une (« 20% » reste un taux : « fromage blanc 20% » ne rend toujours rien).
   ② `_afAliment(q)` : sa PARTIE ALIMENTAIRE — sans les quantités, sans un compte en tête (« 2 oeufs », « 30g de whey »).
      Elle sert la table d'alias (après la clé telle que tapée : B1 — `_aliasCle`) et le REPLI — une source qui ne trouve
      rien avec la frappe cherche l'aliment seul (`_afSinonAliment`). ⛔ Un « 0 » / « 0% » n'est lu « zéro » QUE pour
      consulter la table (`_aliasCle` : « coca 0 » → « coca zero », D-070) — jamais une règle universelle (D-075 ③, Michel).
      Une requête faite d'une quantité seule n'a pas d'aliment : elle ne devient jamais « tout le catalogue ». */
const _AF_UNITES='g|gr|grs|gramme|grammes|kg|kgs|kilo|kilos|ml|cl|dl|l|litre|litres';
const _AF_QTE=new RegExp('(^|\\s)(\\d+(?:\\.\\d+)?)\\s?('+_AF_UNITES+')(?=\\s|$)','g');
const _AF_QTE_MOT=new RegExp('^(\\d+(?:\\.\\d+)?)('+_AF_UNITES+')$');
function _afRequete(q){
  const t=String(q||'').toLowerCase().replace(new RegExp('(\\d),(\\d+)(?=\\s?(?:'+_AF_UNITES+')(?:\\s|$))','g'),'$1.$2');
  return _afNorm(t).replace(/[.\u2026]+$/,'').trim().replace(_AF_QTE, (x,a,nb,u)=>a+nb+u);
}
function _afAliment(q){
  return _afRequete(q)
    .replace(new RegExp('^\\d+(?:\\.\\d+)?(?:'+_AF_UNITES+')?\\s+(?:(?:de|du|des|d)\\s+)?'),'')   // en tête : « 30g de whey », « 2 oeufs »
    .replace(new RegExp('(^|\\s)\\d+(?:\\.\\d+)?(?:'+_AF_UNITES+')(?=\\s|$)','g'),'$1')       // ailleurs : « riz 100g »
    .replace(/\s+/g,' ').trim();
}
/* Ce qu'on cherche, en un seul endroit, pour les 4 sources : la PARTIE ALIMENTAIRE quand c'est elle que la table d'alias
   reconnaît (« coca 0 » → « coca zero » : la frappe, le « 0 » ignoré, remettrait le cola SUCRÉ — D-070) ; sinon la requête
   telle quelle, puis — si rien ne répond — sa partie alimentaire, sans aucune lecture du « 0 » (D-075 ③). */
function _afSinonAliment(q, chercher){
  const k=_aliasCle(q);
  if(k && k.aliment) return chercher(k.cle);
  const r=_afRequete(q), res=chercher(r);
  if(res.length) return res;
  const f=_afAliment(q);
  return (f && f!==r) ? chercher(f) : res;
}
/* ① CE QU'IL A DÉJÀ NOTÉ. Dédoublonné par nom, le plus RÉCENT gagne : si la quantité a changé,
   c'est la dernière qui reflète ce qu'il mange aujourd'hui. */
function _afSuggLocales(q, brut){
  if(!brut) return _afNorm(q).length<_AF_SUGG_MIN ? [] : _afSinonAliment(q, x=>_afSuggLocales(x, true));   // NUT-LOT-B
  const n=_afNorm(q); if(n.length<_AF_SUGG_MIN) return [];
  /* ⭐ R2 (ft-v963) : son journal se cherche comme le reste — sinon il serait la SEULE des trois
     recherches à ne pas retrouver « amandes » dans son propre « Amande grillée ». */
  const mots=_afMots(n);                      // R2 : un seul propriétaire (ft-v1119)
  /* ⭐⭐ INCIDENT DU 23/10 — LA RÈGLE DE « MES ALIMENTS » (`_buildFoodQuickItems`) : une proposition par PRODUIT (`_n2Cle`, le
     code-barres d'abord), et une ligne VÉRIFIÉE n'est jamais cachée derrière une copie plus récente du même produit. Avant :
     une par NOM, la plus récente — mesuré, la copie fausse d'hier cachait le scan juste, et de deux yaourts du même nom un
     seul était proposé (B-NV2P P15 ③, ⑰). */
  const vus={}, out=[], vf=_n2FichesVerifiees();
  (S.foodLog||[]).filter(e=>e&&typeof e==='object').sort((a,b)=>(b.ts||0)-(a.ts||0)).forEach(e=>{
    if(!e||!e.name||out.length>=5) return;
    /* ⛔ NV2-FIAB (24/10, N2 de Principal) : « ✕ » retirait l'aliment de « Mes aliments » mais « Déjà noté par toi » le proposait
       encore (cette recherche ignorait les masquages) — et la remise à zéro s'applique ici aussi. */
    if(!_n2Propose(e, e.ts)) return;
    const cle=_afNorm(e.name);
    if(!mots.length ? cle.indexOf(n)<0 : !_afRang(mots, cle)) return;
    const k=_n2CleLue(e); if(vus[k]===true) return;
    const v=_n2Verifiee(_n2Apercu(e, vf));
    if((k in vus) && !v) return;
    vus[k]=v; out.push(e);
  });
  return out;
}
/* ② LA RECHERCHE OPEN FOOD FACTS. Même serveur que le code-barres, gratuit et sans clé.
   ⚠️ On demande explicitement les champs utiles : sans `fields`, la réponse pèse des centaines
   de Ko par produit, sur la 4G de quelqu'un qui est à la salle. */
async function _offRechercher(q){
  const url='https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)
    +'&search_simple=1&action=process&json=1&page_size=6&sort_by=unique_scans_n'
    +'&fields=code,product_name,product_name_fr,generic_name,generic_name_fr,brands,quantity,product_quantity_unit,serving_quantity,nutriments,nutriscore_grade,nova_group,additives_n,labels_tags,categories_tags';
  try{
    const r=await fetch(url,{headers:{'Accept':'application/json'}});
    if(!r.ok) return [];
    const d=await r.json();
    return (d&&d.products||[]).filter(p=>{
      const nn=p&&p.nutriments||{};
      return (p.product_name_fr||p.product_name) && (nn['energy-kcal_100g']||nn['energy_100g']);
    }).slice(0,6);
  }catch(e){ return []; }   // hors ligne : on garde les suggestions locales, on ne bloque rien
}
function _afSuggNom(p){
  return ((p.product_name_fr||p.product_name||p.generic_name_fr||p.generic_name||'Produit')
    +(p.brands?' ('+String(p.brands).split(',')[0].trim()+')':'')).slice(0,60);
}
/* ⛔ NV2-FIAB (24/10) — L'ÉNERGIE POUR 100 g D'UN PRODUIT OPEN FOOD FACTS SE LIT D'UNE SEULE FAÇON (R2) : avec la décimale gardée par
   l'app (`_per100d1`), comme le scan. Avant, la RECHERCHE par nom l'arrondissait à l'entier : le même isolat (388,5 kcal pour 100 g)
   donnait 155 kcal pour 40 g scanné et 156 cherché par son nom — deux résultats pour une même fiche et une même quantité. */
function _afSuggKcal100(p){
  const n=p.nutriments||{};
  return _per100d1(n['energy-kcal_100g']||(n['energy_100g']?n['energy_100g']/4.184:0)||0);
}
function _afSuggRendu(){
  const el=document.getElementById('af-sugg'); if(!el) return;
  if(!_afSuggLoc.length && !_afSuggCiq.length && !_afSuggOff.length && !_afSuggMarq.length){
    el.innerHTML='';
    /* 🔎 ft-v1168 — LE POINT UNIQUE OÙ LA RECHERCHE D'ALIMENTS REND ZÉRO : les QUATRE sources
       sont vides (son journal · CIQUAL · les marques · Open Food Facts). ⭐ C'est là que se
       mesurent les mots que la table nationale n'a pas — l'aide en cite déjà quelques-uns de
       mémoire (*whey · créatine · naan · sirop d'agave*) ; on saura enfin lesquels comptent. */
    if(typeof _signalerRechercheVide==='function')
      _signalerRechercheVide((document.getElementById('af-desc')||{}).value||'','aliment');
    return;
  }
  const ligne=(ic,titre,detail,onclick)=>
    '<button onclick="'+onclick+'" style="width:100%;text-align:left;display:flex;gap:9px;align-items:baseline;'
    +'padding:9px 11px;border:none;border-bottom:1px solid var(--sep);background:none;cursor:pointer;'
    +'font-family:var(--font);-webkit-tap-highlight-color:transparent;touch-action:manipulation;">'
    +'<span style="flex:none;font-size:14px;">'+ic+'</span>'
    +'<span style="flex:1;min-width:0;"><span style="display:block;font-size:13.5px;color:var(--t1);font-weight:600;'
    +'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+titre+'</span>'
    +'<span style="display:block;font-size:11.5px;color:var(--t3);">'+detail+'</span></span></button>';
  let h='<div style="border:1px solid var(--sep);border-radius:12px;background:var(--bg2);overflow:hidden;margin-bottom:10px;">';
  if(_afSuggLoc.length){
    h+='<div style="font-size:11px;color:var(--t3);padding:7px 11px 4px;font-weight:700;">DÉJÀ NOTÉ PAR TOI</div>';
    /* ⭐ INCIDENT DU 23/10 — la même ligne que « Mes aliments » : la quantité, les valeurs (« ? » pour une inconnue, jamais 0)
       et l'état de la référence (« non vérifié », « ⚠️ à vérifier »…) — ce qu'on reprend se voit avant d'être repris. */
    const vf=_n2FichesVerifiees();
    _afSuggLoc.forEach((e,i)=>{ const a=_n2Apercu(e, vf); h+=ligne('🕘', e.name,
      _n2TexteProposition(e, a),
      '_afSuggPrendreLocale('+i+')'); });
  }
  /* ⭐⭐ D-042 (Michel, 03/10/2026, confirmée le 10/10) — L'ORDRE FAST-FOOD ↔ GÉNÉRIQUE DÉPEND DE L'INTENTION.
     ft-v1114 mettait le fast-food AU-DESSUS du générique pour TOUTE requête, pensé pour « big mac » : on y cherche CE
     produit-là, pas « un hamburger en général ». Mais « poulet » rendait 4 lignes KFC avant le poulet, « fromage »
     des pizzas Domino's, « coca » le Coca-Cola de Quick avant le cola.
     👉 Requête GÉNÉRIQUE → l'aliment générique (CIQUAL, classé par Food Semantics) passe DEVANT, s'il existe ET s'il
     est pertinent — on n'en invente jamais : sans résultat CIQUAL, le fast-food s'affiche seul (« tenders »). Requête
     qui NOMME une marque ou un produit d'enseigne → la marque reste devant, comme avant. La règle entière vit dans
     `_afGeneriqueDevant` ; ce rendu ne fait que la lire.
     ⛔ Rien d'autre ne bouge : « Déjà noté par toi » reste au-dessus de tout, Open Food Facts après CIQUAL, le
     plafond de 4 lignes fast-food, les lignes elles-mêmes. ⛔ Et chaque ligne dit son enseigne : le chiffre ne se
     présente jamais tout nu. */
  let ff='', ciq='';
  if(_afSuggMarq.length && _marques){
    ff+='<div style="font-size:11px;color:var(--t3);padding:7px 11px 4px;font-weight:700;">FAST-FOOD (SOURCES OFFICIELLES)</div>';
    _afSuggMarq.forEach((idx,i)=>{ const a=_marques.a[idx];
      const p=a[7];
      /* ⛔⛔ LE DOUTE S'AFFICHE, IL NE FAIT PAS DISPARAÎTRE LA LIGNE (03/09/2026). Michel :
         « il faut tout mettre, sinon autant rien mettre, c'est logique » — et il a raison :
         une ligne absente pousse vers l'estimation IA, qui est PIRE qu'une valeur publiée
         douteuse. *C'est le mécanisme qui a fabriqué son pot de protéine faux.*
         👉 On montre la valeur ET ce qui clochе, avec le chiffre qui permet de juger
         (« 38 kcal/pièce »). R29 : informer sans décider. */
      /* NV2-FIAB : même ordre que les autres sections ; la portion de l'enseigne est calculée par le MOTEUR (aucune multiplication ici). */
      const _pv={kcal:a[3], prot:a[4], carbs:a[5], fat:a[6]}, _fp=p ? NUT2.calcule(_n2Fiche(_pv, 100, 'g'), {val:+p, unite:'g'}) : null;
      ff+=ligne(a[9]?'⚠️':'🍔', a[1]+' <span style="color:var(--t3);font-weight:500;">· '+a[0]+'</span>',
        ((_fp && _fp.ok) ? _n2LigneValeurs(_fp.valeurs, 'pour la portion ('+p+' g)', false) : _n2LigneValeurs(_pv, 'pour 100 g', true))
        + (a[8]? ' · <span style="color:var(--orange);">kcal calculées</span>' : '')
        + (a[9]? '<br><span style="color:var(--orange);">⚠️ '+_marqueEsc(String(a[9]))+'</span>' : ''),
        '_afSuggPrendreMarque('+i+')'); });
  }
  /* ⭐ CIQUAL AVANT OPEN FOOD FACTS, et c'est un choix : quand on tape « banane », l'aliment
     GÉNÉRIQUE est presque toujours ce qu'on cherche — les bananes de marque viennent après. */
  if(_afSuggCiq.length){
    ciq+='<div style="font-size:11px;color:var(--t3);padding:7px 11px 4px;font-weight:700;">ALIMENTS (CIQUAL · ANSES)</div>';
    _afSuggCiq.forEach((a,i)=>{ ciq+=ligne('🥗', a[1],
      _n2LigneValeurs({kcal:a[3], prot:a[4], carbs:a[5], fat:a[6]}, 'pour 100 g', true),   // NV2-FIAB : une RÉFÉRENCE, et elle le dit
      '_afSuggPrendreCiqual('+i+')'); });
  }
  h+=_afGeneriqueDevant((document.getElementById('af-desc')||{}).value||'', _afSuggCiq) ? ciq+ff : ff+ciq;
  if(_afSuggOff.length){
    h+='<div style="font-size:11px;color:var(--t3);padding:7px 11px 4px;font-weight:700;">PRODUITS DE MARQUE (OPEN FOOD FACTS)</div>';
    _afSuggOff.forEach((p,i)=>{ const n=p.nutriments||{}, num=x=>(typeof x==='number' && isFinite(x)) ? x : null;
      /* NV2-FIAB : les macros de la fiche (elles manquaient) et l'unité de la fiche — 100 g ou 100 ml. */
      h+=ligne('🔎', _afSuggNom(p),
        _n2LigneValeurs({kcal:_afSuggKcal100(p), prot:num(n['proteins_100g']), carbs:num(n['carbohydrates_100g']), fat:num(n['fat_100g'])},
                        'pour 100 '+(_offBase(p)==='ml'?'ml':'g'), true), '_afSuggPrendreOff('+i+')'); });
  }
  /* ⚠️ LA MENTION DE LA SOURCE N'EST PAS DÉCORATIVE : la table Ciqual est publiée sous
     Licence Ouverte / Etalab, qui autorise la réutilisation À CONDITION de citer la source. */
  if(_afSuggCiq.length) h+='<div style="font-size:10.5px;color:var(--t3);padding:6px 11px 8px;line-height:1.4;">Données aliments : table Ciqual 2025 — ANSES</div>';
  el.innerHTML=h+'</div>';
}
/* 🔎⛔⛔ ft-v1182 — LES RÉSULTATS ÉTAIENT RENDUS, ILS TOMBAIENT SOUS L'ÉCRAN.
   Michel : *« dans l'écran Mes aliments, quand je tape coquillette, je n'ai aucun résultat »*.
   ⛔ MESURÉ, ET CE N'EST NI LA DONNÉE NI LA RECHERCHE : `coquillette` rend bien 9811 ·
   167 kcal · 6,7 · 31,4 · 1,1 — **6 lignes, 4 506 caractères de HTML**, posées à `top:1382`
   sur un écran de **844**. Elles étaient à **538 px sous le bas**, et rien n'y descendait.
   ⭐⭐ LE CONTRÔLE TRANCHE, et c'est lui qui nomme la cause : même code, même geste —
   liste « Mes aliments » **vide** → `suggVisible:true` · liste à **12 aliments (703 px)** →
   `suggVisible:false`. *C'est la liste qui pousse les résultats hors champ, pas la recherche.*
   ⚠️ ET C'EST POUR ÇA QUE JE NE LE VOYAIS PAS : mes sondes tournaient avec un journal VIDE.
   *Une sonde qui n'a pas les données de la personne ne mesure pas son écran.*
   ⛔ Rien de la recherche n'est touché : mêmes sources, même ordre, mêmes résultats. */
function _afQuickReplier(replier){
  const el=document.getElementById('af-quick-list'); if(!el) return;
  /* ⛔ ON CACHE, ON NE VIDE PAS : `_afQuickItems` et `S.savedFoods` restent intacts, donc
     aucun favori ne se perd et la liste revient telle quelle quand le champ est vidé. */
  el.style.display = replier ? 'none' : '';
}
/* ⚖️ ft-v1182 — ON NE FAIT DÉFILER QUE SI C'EST NÉCESSAIRE (la consigne de Michel).
   ⭐⭐ ET LA HAUTEUR VISIBLE SE LIT SUR `visualViewport`, PAS SUR `innerHeight` : sur iOS,
   `innerHeight` NE RÉTRÉCIT PAS quand le clavier s'ouvre — le bloc serait donc « visible »
   pour le code et caché sous le clavier pour la personne. *C'est exactement le cas de Michel :
   il tape, donc son clavier est ouvert.* Repli sur `innerHeight` là où l'API n'existe pas.
   ⛔ `block:'nearest'` : on amène le bloc au plus près, on ne recentre pas l'écran sous les
   doigts de quelqu'un qui est en train de taper.

   ⚖️⭐⭐ ft-v1191 — CETTE LOGIQUE EST SORTIE DE SA FONCTION, ELLE N'EST PAS RECOPIÉE.
   Elle était **enfermée** dans `_afSuggVoir`, qui ne sait amener qu'UN élément (`af-sugg`).
   Le contrôle de cohérence kcal/macros a exactement le même besoin — Michel : *« le mécanisme
   existe déjà ailleurs dans Force Tracker, il ne faut pas créer une nouvelle logique
   parallèle »*. 👉 On extrait **un propriétaire unique** (**R2**) et les deux l'appellent ;
   écrire un second `scrollIntoView` conditionnel aurait fabriqué deux règles de visibilité qui
   finiraient par diverger — et c'est *toujours* la seconde qui oublie `visualViewport`. */
function _amenerALaVue(el){
  if(!el) return false;
  const vh=(window.visualViewport && window.visualViewport.height) || window.innerHeight;
  const r=el.getBoundingClientRect();
  if(r.top < vh && r.bottom > 0) return false;    // déjà dans la zone visible : on ne bouge rien
  try{ el.scrollIntoView({behavior:'smooth', block:'nearest'}); }
  catch(e){ try{ el.scrollIntoView(); }catch(e2){} }
  return true;
}
function _afSuggVoir(){
  const el=document.getElementById('af-sugg');
  if(!el || !el.innerHTML) return;
  _amenerALaVue(el);
}
function _afSuggVider(){ _afSuggLoc=[]; _afSuggOff=[]; _afSuggCiq=[]; _afSuggMarq=[]; _afSuggRendu();
  _afQuickReplier(false);   // ⛔ la remise à zéro rend « Mes aliments » : `openAddFood` passe ici
}
/* Déclenché à la frappe. Les LOCALES sortent tout de suite (aucun réseau) ; la recherche
   distante attend une pause de frappe — sinon on interroge Open Food Facts à chaque lettre. */
function _afSuggInput(){
  const q=(document.getElementById('af-desc')||{}).value||'';
  /* 🔎 ft-v1182 — DÈS QUE LA SAISIE EST UTILE, « Mes aliments » SE REPLIE. Le même seuil que
     la recherche (`_AF_SUGG_MIN`, R2 : un seul nombre décide) — donc la liste se replie
     exactement quand des résultats arrivent, jamais avant. Champ vidé → elle revient. */
  _afQuickReplier(_afNorm(q).length>=_AF_SUGG_MIN);
  _afSuggLoc=_afSuggLocales(q);
  _afSuggOff=[]; _afSuggCiq=[]; _afSuggMarq=[];
  _afSuggRendu();
  /* CIQUAL est LOCAL une fois chargé — donc pas de délai, mais le tout PREMIER accès doit
     aller chercher le fichier. On le déclenche ici et jamais au démarrage (règle d'or #4). */
  if(_afNorm(q).length>=_AF_SUGG_MIN){
    /* 🥗 CIQUAL ET LA TABLE D'ALIAS (ft-v1115) : locales, chargées au premier besoin et jamais au
       démarrage (règle d'or #4). ⛔⛔ FS-01 (02/10/2026) — UN SEUL RENDU, QUAND LES DEUX SONT LÀ.
       Avant, chacune rendait de son côté : si CIQUAL arrivait d'abord, la liste s'affichait SANS
       alias (« riz » → « Riz blanc, CRU ») puis se reclassait sous le doigt (« Riz blanc, cuit »).
       Le 1ᵉʳ affichage et l'affichage stabilisé doivent être le MÊME. Les deux requêtes partent
       ensemble ; on attend la plus lente des deux (la table d'alias pèse ~4 Ko). ⚠️ Un échec reste
       non bloquant : `_aliasCharger` rend `null` hors ligne, et la liste sort sans alias, une fois. */
    /* 🍔 LA BASE DE MARQUES, MÊME RÉGIME (ft-v1114) : locale, chargée au premier besoin et jamais au démarrage ;
       son fichier est SÉPARÉ de CIQUAL exprès (deux sources, deux provenances). ⛔ 4 propositions et non 6 : occuper
       tout l'écran avec du fast-food quand on tape « poulet » serait un remède pire que le mal.
       ⛔⛔ D-042 (NUT-D042-01, 11/10/2026) — ELLE ENTRE DANS LE MÊME RENDU. Mesuré : à la 1ʳᵉ recherche, le petit
       fichier fast-food arrivait avant CIQUAL et s'affichait SEUL (« poulet » → les Tenders KFC), puis le générique
       s'insérait au-dessus : la liste sautait sous le doigt — exactement le défaut que FS-01 a fermé pour la table
       d'alias. Les trois chargeurs ne rejettent jamais (un échec rend `null`) : une source absente n'en bloque aucune. */
    Promise.all([_ciqualCharger(), _aliasCharger(), _marquesCharger()]).then(()=>{
      const enCours=(document.getElementById('af-desc')||{}).value||'';
      if(_afNorm(enCours)!==_afNorm(q)) return;    // la frappe a continué : résultat périmé
      _afSuggCiq=_ciqualChercher(q,6); _afSuggMarq=_marquesChercher(q,4); _afSuggRendu();
      _afSuggVoir();   // ⚖️ ft-v1182 — APRÈS le rendu : avant, le bloc est vide et n'a pas de hauteur
    });
  }
  if(_afSuggTimer) clearTimeout(_afSuggTimer);
  if(_afNorm(q).length<3) return;
  _afSuggTimer=setTimeout(async()=>{
    const enCours=(document.getElementById('af-desc')||{}).value||'';
    if(_afNorm(enCours)!==_afNorm(q)) return;      // la frappe a continué : ce résultat est périmé
    const res=await _offRechercher(q.trim());
    const apres=(document.getElementById('af-desc')||{}).value||'';
    if(_afNorm(apres)!==_afNorm(q)) return;        // ... et on re-vérifie APRÈS l'appel
    _afSuggOff=res; _afSuggRendu();
  }, _AF_SUGG_DELAI);
}
/* ① On reprend une entrée passée TELLE QUELLE : mêmes macros, même nom, même quantité.
   ⛔ La provenance dit `historique` et NON `utilisateur` : c'est la même personne, mais ce
   n'est pas une saisie neuve — sans ça, on ne pourrait plus distinguer ce qu'elle a tapé de
   ce qu'elle a re-cliqué (la brique 0 sépare exprès « comment c'est entré » et « d'où vient
   le chiffre »). */
function _afSuggPrendreLocale(i){
  /* 🥗 V2 (jalon 4) — un aliment retrouvé dans ton journal se reprend comme depuis « Mes aliments » : par le
     moteur, la ligne d'origine seulement LUE. ⛔ RESET puis HYDRATATION (ft-v1180). */
  try{ _afOublierAliment(); }catch(e){}
  const e=_afSuggLoc[i]; if(!e) return;
  _n2Apres([e], ()=>{
    if(!_n2Reprendre(e, 'historique')) return;
    _afSuggVider();
    toast('Repris de ton journal 👍','success');
  }, true);   // NIDT : idem
}
/* ② Un résultat de recherche est un produit Open Food Facts comme un autre : il passe par le
   MÊME chemin que le code-barres (grammes, provenance, avertissement cru/cuit, score santé). */
function _afSuggPrendreOff(i){
  const p=_afSuggOff[i]; if(!p) return;
  const n=p.nutriments||{};
  /* 🧹 ft-v1180 — RESET puis HYDRATATION : on oublie l'aliment PRÉCÉDENT avant de poser celui-ci (recherche Open Food Facts par nom). */
  const qPose=_n2QteRepriseAvantFiche();   // D-101 ⑧/⑨
  try{ _afOublierAliment(); }catch(e){}
  _bcNutr=_ref100(_afSuggNom(p), _afSuggKcal100(p),
                  n['proteins_100g'], n['carbohydrates_100g'], n['fat_100g'],
                  {origine:'off', champ:_nrjChampPrincipal(n), candidats:_nrjCandidats(n)});
  _bcNutr.base=_offBase(p);   // 🥗 V2 : pour 100 g ou pour 100 ml, selon ce que dit la fiche produit
  _offRemplirFormulaire(p, p.code||null, 'recherche');
  const dit=_n2ReposerQte(qPose);
  _afSuggVider();
  if(dit){ const nm=document.getElementById('af-bc-name'); if(nm) nm.textContent+=dit; }
  toast(dit ? 'Ta quantité est gardée ✅' : 'Ajuste la quantité ✅','success');
}
/* 🏷️⛔ ft-v1186 — LE FAVORI NE GARDE PAS UNE DÉFINITION PÉRIMÉE. Décision de Michel : *« ne pas
   laisser une ancienne copie de label/poids survivre silencieusement »*.
   ⭐ Le problème est réel et déjà vécu : `S.savedFoods` garde une **copie** du pour-100 g, et une
   copie fausse a déjà survécu à la correction de la ligne d'origine — invisible, et personne ne
   sait d'où elle vient. La définition d'une portion aurait exactement le même sort.
   ⛔⛔ ON NE TOUCHE QUE LA **DÉFINITION**, jamais les macros du favori : *« un steak pèse 125 g »*
   est un fait sur l'ALIMENT, alors que « j'en ai mangé 2 » est un fait sur CE repas-là. Écraser
   les macros ferait qu'un gros repas redéfinirait le favori pour toujours.
   ⛔ Et on n'efface jamais une définition existante avec du vide : seule une définition
   RENSEIGNÉE peut en remplacer une autre (R29). */
/* ⛔⛔ ET SI DEUX FAVORIS PORTAIENT LE MÊME NOM ? (10/09/2026, question de GPT)
   ⭐ MESURÉ PAR LA VRAIE PORTE, PAS DÉDUIT : `toggleFavFood` cherche `name.toLowerCase()` et
   **retire** au lieu d'ajouter quand il trouve — trois clics d'étoile d'affilée donnent 1 favori,
   puis 0, puis 1. *Le doublon de nom est impossible à créer*, casse comprise, et une restauration
   cloud REMPLACE la liste en bloc (`setup.js`) au lieu de concaténer. Le nom EST donc l'identité
   d'un favori dans cette app — par construction, pas par hasard. Et le favori ne porte AUCUN
   autre identifiant (mesuré : pas de `sourceId`), donc il n'y a rien de plus fiable à employer.
   ⛔ MAIS `.find()` REND LE PREMIER : si un tel état arrivait quand même (sauvegarde retouchée à
   la main, chemin futur), modifier A écrirait sur B — mesuré, 150 g atterrissaient sur le mauvais
   produit. On ne devine pas lequel : **on ne fait rien** (R29). *Ne pas agir sur une identité
   ambiguë vaut mieux qu'agir sur la mauvaise ligne* — et ça ne coûte pas un identifiant inventé
   pour un cas que l'app ne sait pas produire (R3).
   ⚠️⚠️ CE QUI PRÉCÈDE N'EST PLUS VRAI DEPUIS L'INCIDENT DU 23/10, ET C'ÉTAIT DÉJÀ FAUX POUR LE NOM SEUL : le nom n'était
   l'identité que parce que l'étoile ne savait rien d'autre — et « Modifier » un yaourt B (pot de 150 g) réécrivait le favori du
   yaourt A du MÊME NOM (125 → 150 g : affiché 100 kcal, re-noté 120 — mesuré, B-NV2P P15 ⑲ ⑳). L'identité est maintenant
   celle du PRODUIT (`_n2Cle` : le code-barres d'abord ; le nom seulement pour ce qui n'en a pas), l'étoile garde le code-barres,
   et deux favoris du même nom peuvent exister (deux produits). La règle de prudence tient : une identité portée par deux
   favoris, on ne touche à rien. ⛔ La décision ft-v1186 ⑤ ne change pas : la DÉFINITION suit, jamais les macros. */
function _majDefFavori(e){
  try{
    if(!e || e.u!=='portion' || !Array.isArray(S.savedFoods)) return;
    const k=_n2Cle(e); if(k==='nom:') return;
    const memes=S.savedFoods.filter(x=>_n2Cle(x)===k);
    if(memes.length!==1) return;
    const f=memes[0];
    if(e.portionLabel && f.portionLabel!==e.portionLabel) f.portionLabel=e.portionLabel;
    if(+e.portionWeightG>0 && +f.portionWeightG!==+e.portionWeightG) f.portionWeightG=+e.portionWeightG;
  }catch(err){}
}
function addFoodEntry(){
  const name=(document.getElementById('af-desc').value||'').trim();
  /* 🥗 V2 (jalon 4) : un champ vide est INCONNU, pas 0 — il n'entre pas dans la ligne. */
  const _vals=_n2LireChamps('af');
  if(!name){toast('Donne un nom à l\'aliment','error');return;}
  if(!Object.keys(_vals).length){toast('Renseigne au moins les calories','error');return;}
  /* ⚖️⛔⛔ UN PRODUIT SCANNÉ NE S'ENREGISTRE PAS SANS QUANTITÉ CHOISIE — ET CE GARDE-FOU EST NÉ
     D'UN TROU DANS MON PROPRE CORRECTIF, TROUVÉ PAR LA MESURE.
     Vider le champ suffisait à ne plus écrire `q`… mais l'écran retombait sur les valeurs POUR
     100 g, et enregistrer sans rien toucher partait avec **`kcal:94` sans quantité**. 👉 *On
     remplaçait une quantité inventée par des MACROS inventées* — c'est-à-dire exactement la
     dérive que GPT nomme au §8 de son état des lieux : *« totaux consommés sans quantité
     permettant de reconstruire leur origine »*.
     ⭐ R13 — ON N'INVENTE PAS DE MÉCANISME : les deux lignes au-dessus refusent déjà un aliment
     sans nom et un aliment sans valeur, avec un toast qui dit quoi faire. C'est la même porte,
     le même motif, un cas de plus.
     ⛔ CE N'EST PAS « INFORMER SANS BLOQUER » RETOURNÉ (R24) : on ne bloque pas une information,
     on refuse d'**inventer une donnée**. L'app refuse déjà de terminer une séance sans série
     cochée, pour la même raison. Et la sortie est à un doigt : trois pastilles et un champ.
     ⚠️⚠️ CE COMMENTAIRE DISAIT « N'IMPACTE QUE LE BLOC SCAN », ET C'ÉTAIT FAUX — MESURÉ.
     `_bcNutr` est posé par **HUIT** portes, pas une : `_lookupBarcode` (scan) · `_calAppliquer`
     (**l'estimation IA**, que ce commentaire citait comme NON concernée) · `onFoodLabelFile`
     (photo d'étiquette) · `quickFillFood` (reprise « Mes aliments ») · `_afSuggPrendreMarque` ·
     `_afSuggPrendreCiqual` · `_afSuggPrendreLocale` · `_afSuggPrendreOff`. Les huit rendent le
     bloc visible (cinq via `_offRemplirFormulaire`, trois en direct), donc les huit passent par
     ce refus. 👉 *Un commentaire qui annonce une portée plus étroite que le code est pire qu'un
     commentaire absent : il dispense le lecteur suivant d'aller vérifier* (R23 appliqué au code).
     ⭐ Et le cas de `_calAppliquer` retourne l'argument : cette porte pose `serving_quantity:0`
     et affiche déjà *« tape ta quantité »*. Le refus ne lui ajoute rien — il rend vraie une
     phrase qu'elle disait déjà.
     ⛔ CE QUI RESTE VRAIMENT HORS PORTÉE : un aliment tapé entièrement à la main, sans aucune
     fiche nutritionnelle posée — `_bcNutr` est nul, le bloc est masqué, rien ne change. */
  /* 🧮⛔ LE GESTE NE SUFFIT PAS, IL FAUT AUSSI UNE QUANTITÉ (NUT-JOURNAL-QTY-GUARD-01, audit de
     nuit du 12/10 confirmé par la contre-vérification Nutrition). Ce garde ne lisait que
     `_bcQtyPose` : taper « 5 » puis effacer (ou « 0 », « abc ») levait le drapeau, et la ligne
     partait avec les valeurs POUR 100 g et `q:null` — riz 155 kcal, Big Mac 228 kcal au lieu de
     530. Même refus, même toast : un nombre > 0 est exigé, comme pour le geste. */
  const _bcRow=document.getElementById('af-bc-row');
  if(_bcRow && _bcRow.style.display!=='none' && _bcNutr
     && !(_bcQtyPose && numFR((document.getElementById('af-bc-grams')||{}).value)>0)){
    toast('Combien en as-tu mangé ? Touche une pastille ou tape ton poids.','error'); return;
  }
  /* 🥗⛔ V2 (jalon 4) — L'ÉCRAN EST LU UNE FOIS, ET LE MOTEUR ÉCRIT. `_n2EntreeEcran` fait de l'écran un objet
     COMPLET (fiche, quantité posée, provenance, corrections) ; `_n2Enregistrer` le fait valider et construire par
     le moteur, puis l'observe à la douane sous le nom historique de cette porte. ⛔ Le moteur refuse ce qu'aucun
     écran ne doit laisser passer (pas de quantité, portion sans poids, provenance inconnue) : rien n'est écrit.
     🔑 Même contrat d'identité qu'avant : une ligne CRÉÉE reçoit une identité neuve (`_foodLineId`). */
  const _en=_n2EntreeEcran(name, _vals, !!(_bcRow && _bcRow.style.display!=='none' && _bcNutr));
  if(!_en.ok){ toast(_en.message,'error'); return; }
  const _rr=_n2Enregistrer(_en.entree,'addFoodEntry');
  if(!_rr.ok){ toast(_n2Message(_rr),'error'); return; }
  const _e=_rr.ligne;
  /* 🏷️ ft-v1186 — le favori ne garde pas une définition périmée (décision de Michel) ; ⛔ D-103 : sauf quand la quantité vient
     de la pastille « la dernière fois » — reprendre n'est pas redéfinir (les portes jumelles « + Ajouter » et « Tes repas
     habituels » ne touchent pas le favori non plus). */
  if(!_en.pastillePortions) _majDefFavori(_e);
  _afSetSrc(null);   // la provenance ne survit pas à l'enregistrement (R15 : le marqueur se pose et se rend)
  const _sauve=_journalPersister();   // NUT-REF-HIST-02 (3B) : le succès n'est dit que si le journal a été écrit sur le téléphone
  closeAddFood();
  renderFoodJournal();
  try{ if(typeof renderNutrition==='function')renderNutrition(); }catch(e){}   // la carte « Où tu en es » suit
  toast(_sauve ? _afToastAjout() : _N_MSG_JOURNAL, _sauve ? 'success' : 'error');
}
/* 🔑⛔⛔ LA SUPPRESSION RETIRE **UNE** LIGNE, ET C'EST STRUCTUREL (16/09/2026, bug T-01).
   Avant : `filter(e=>e.ts!==ts)` — avec un `ts` partagé par trois lignes rejouées, un clic sur
   la croix d'UNE ligne en effaçait TROIS. Mesuré 3 fois sur 3 par clics réels.
   ⭐ Le correctif n'est pas seulement « employer `id` au lieu de `ts` » : c'est aussi passer
   d'un `filter` à un retrait par INDEX. `filter` retire tout ce qui correspond — s'il existait
   un jour deux lignes de même identité, il en effacerait encore deux, en silence. Un
   `findIndex` + `splice` ne PEUT pas en retirer deux. *La leçon du bug est là : ne pas rendre
   la clé unique et garder l'outil qui suppose qu'elle ne l'est pas.* */
function removeFoodEntry(id){
  if(!S.foodLog)return;
  const i=S.foodLog.findIndex(e=>e&&e.id===id);
  if(i<0)return;
  /* ⭐ NUT-SYNC-01 — EN DEUX TEMPS, DANS CET ORDRE. ① La suppression est ENREGISTRÉE (le registre `ft4_food_supprimes`, son propre écrivain) : si elle ne l'est pas, la ligne reste, intacte, et
     la personne le sait — jamais « supprimé » à l'écran pour une ligne qui reviendra. ② Seulement alors la ligne quitte le journal. Si le journal ne peut pas être réécrit juste après, la
     suppression reste DÉFINITIVE (le registre fait foi au chargement) : le message le dit, sans parler de perte. La synchro envoie la suppression EXPLICITE — plus une simple absence. */
  if(!_foodSupprimer(id)){ renderFoodJournal(); toast(_N_MSG_SUPPRESSION,'error'); return; }
  S.foodLog.splice(i,1);   // `i` : l'index trouvé plus haut — le registre n'a pas touché au journal
  const _sauve=_journalPersister();   // NUT-REF-HIST-02 (3B) : le journal est réécrit ; son statut vient de l'écrivain dédié
  renderFoodJournal();
  if(!_sauve) toast(_N_MSG_SUPPR_JOURNAL,'error');
}
// Demande confirmation avant de retirer un aliment du journal
/* 🔑⭐⭐ L'ANNONCE ET L'ACTION EMPLOIENT LA MÊME CLÉ — c'est le fait le plus grave de T-01.
   Avant, cette fonction nommait la ligne avec `find(x=>x.ts===ts)` pendant que `removeFoodEntry`
   agissait avec `filter` : on cliquait la croix de « JUS », l'écran annonçait « PAIN sera
   retiré », et les trois lignes partaient. Les deux moitiés lisent désormais `id`, donc
   l'aliment nommé est exactement celui qui disparaît.
   ⛔ Ne jamais réparer l'une sans l'autre : un écran de confirmation qui annonce autre chose que
   ce qu'il fait est plus dangereux qu'une suppression sans confirmation — il fait valider en
   confiance. */
function confirmRemoveFood(id){
  const e=(S.foodLog||[]).find(x=>x&&x.id===id);
  const nm=e?e.name:'cet aliment';
  const doit=()=>{ const ov=document.getElementById('ov-edit-food'); if(ov)ov.classList.remove('open'); removeFoodEntry(id); toast('Aliment supprimé','info'); };
  if(typeof showConfirm==='function') showConfirm('Supprimer l\'aliment ?','« '+nm+' » sera retiré de ton journal.',doit,'Supprimer');
  else doit();
}
// ─── MODIFIER une entrée du journal (repas + nom + valeurs) ──────────────────
/* 📅 NAVIGUER DANS LE JOURNAL — voir et modifier un AUTRE jour (22/08/2026).
   Michel : « on ne sait pas ce que l'on a mangé dans la journée et on ne peut même pas le
   modifier de ce fait ». ⭐ VÉRIFIÉ AVANT DE CODER : le Journal était câblé en dur sur
   `today()`, sans aucune navigation — on ne pouvait ni VOIR ni MODIFIER un autre jour, ce qui
   est exactement ce qu'il décrit. ⛔ `null` = aujourd'hui (jamais figé en dur : le jour change
   tout seul à minuit). ⛔ ET ON NE VA JAMAIS DANS LE FUTUR : demain n'a encore rien à montrer,
   et y naviguer donnerait l'impression qu'on peut noter un repas à l'avance. */
let _journalJour=null;
/* 📋 L'ÉTAT PLIÉ/DÉPLIÉ DES SECTIONS DU JOURNAL (ft-v968) — il vit ICI et pas dans le DOM, parce
   que `renderFoodJournal()` reconstruit tout son HTML : sans mémoire, ajouter un aliment
   redéplierait tout ce que la personne vient de replier. ⛔ En mémoire seulement, pas dans
   `localStorage` : c'est un confort d'affichage, pas une donnée — le stockage a déjà saturé une
   fois (29/07) et on n'y écrit pas pour ça. */
let _journalReplie={};
function _journalPli(lbl,ouvert){ _journalReplie[lbl]=!ouvert; }
function _journalJourActif(){ return _journalJour || today(); }
/* 📅 UN SEUL POINT D'ENTRÉE POUR CHANGER DE JOUR (ft-v1004, R2). La bande des 7 jours et les
   flèches ‹ › mènent toutes les deux ici : deux façons de poser `_journalJour` finiraient par
   diverger (l'une oublierait la borne du futur, ou le re-rendu). */
function journalAllerA(ymd){
  if(!ymd || ymd>today()) return;                  // ⛔ jamais dans le futur
  _journalJour=(ymd===today())?null:ymd;
  renderFoodJournal();
}
function journalNav(dir){
  /* ⏰ MIDI, jamais minuit : une date lue à minuit bascule d'un jour selon le fuseau — famille
     « fuseaux horaires » de BUGS.md, qui a déjà fait rougir 6 fixtures le 23/08. */
  const d=new Date(_journalJourActif()+'T12:00:00');
  d.setDate(d.getDate()+dir);
  journalAllerA(d.toISOString().slice(0,10));
}
/* 🔑 LA MODALE D'ÉDITION RETIENT L'IDENTITÉ DE LA LIGNE, PLUS SON HORODATAGE (bug T-01).
   `_editFoodTs` a été renommé plutôt que réaffecté : un nom qui dit « ts » et qui contient un
   identifiant est exactement le genre de mensonge qui a produit ce bug. */
let _editFoodId=null, _editFoodMeal='dejeuner';
/* ⚖️ MODIFIER LE POIDS D'UNE ENTRÉE (22/08/2026) — Michel, sur un « Oeuf cru » : « on ne peut
   pas modifier le poids ». VRAI : la modale ne montrait que les 4 macros brutes — pour ajuster
   une portion il fallait recalculer les 4 chiffres à la main.
   ⭐ R13 (enrichir l'existant) : `_bcApplyGrams()` fait déjà exactement ça à l'AJOUT (scan/CIQUAL/
   recherche). On ne réinvente rien, on branche la MÊME logique ici, sur `e.per100` — le pour-100g
   que `_provFood` enregistre déjà depuis ft-v907/956/957.
   ⛔ SEULEMENT SI `per100` EXISTE : une entrée tapée à la main (`per100:null`) n'a pas de « pour
   100 g » à partir duquel recalculer — la modale reste identique à avant pour elle (R29 : on ne
   invente pas un pour-100g qui n'existe pas). */
function openEditFood(id){
  const e=(S.foodLog||[]).find(x=>x&&x.id===id); if(!e)return;
  if(_n2BesoinCiqual(e)){ _n2Apres([e], ()=>openEditFood(id)); return; }   // la table CIQUAL d'abord (voir `_n2Apres`)
  /* 🥗 V2 : un repas absent reste ABSENT (jamais rangé d'office en déjeuner, D-050) — la personne le choisit. */
  _editFoodId=id; _editFoodMeal=e.meal||null;
  /* 🥗 V2 (jalon 4) : ce que la ligne permet, lu par le moteur (fiche de confiance ou non, quantité valide ou non). */
  _efR=_n2Reprise(e); if(_efR && !_efR.ok) _efR=null;   // NUT-REF-HIST-01 : le lecteur unique (une fiche suspecte n'est jamais rendue)
  _efCorr={}; _efCalc=null; _efValeursTapees=false; _efAbandonVu='';
  if(_efR) _efR.corrections.forEach(x=>{ if(e[x.c]===x.v) _efCorr[x.c]={v:x.v, avant:x.avant, le:x.le}; });
  _efUniteDecl=(_efR && _efR.quantite) ? _efR.quantite.unite : 'g';
  let ov=document.getElementById('ov-edit-food');
  if(!ov){ov=document.createElement('div');ov.id='ov-edit-food';ov.className='overlay';ov.style.zIndex='500';ov.onclick=ev=>{if(ev.target===ov)ov.classList.remove('open');};document.body.appendChild(ov);}
  const fld=(id,lbl,val)=>'<div><div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">'+lbl+'</div><input id="'+id+'" type="number" inputmode="numeric" value="'+((val===undefined||val===null)?'':val)+'" placeholder="?" oninput="_efSaisieValeur(this)" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--sep);color:var(--t1);font-size:15px;font-family:var(--font);"></div>';
  /* ⚖️ LE CHAMP QUANTITÉ POUR TOUTES LES ENTRÉES (23/08/2026, ft-v972) — Michel, devant une ligne
     « 30g de protéines » : *« en fait on ne peut pas modifier le poids, je modifie le nom ça ne
     change pas la valeur. Il faut rajouter une ligne poids je pense, qui va modifier la valeur des
     calories et des autres lignes »*.
     ⭐ IL A RAISON, ET C'EST MA LIMITE DE ft-v962 QUI MORD : le champ n'apparaissait QUE si
     l'entrée portait un `per100` (scan, CIQUAL, recherche). Une ligne tapée à la main ou estimée
     par l'IA — donc **la sienne** — n'en a pas, et restait 4 chiffres à recalculer soi-même.
     ⭐⭐ LA SOLUTION NE DEMANDE AUCUN `per100` : on ne rescale pas depuis une composition, on
     rescale **par PROPORTION**. Si la ligne vaut X pour une quantité de référence Q, elle vaut
     X × (nouvelle/Q). *Il suffit de connaître Q, pas la composition pour 100 g.*
     👉 TROIS SOURCES POUR Q, DE LA PLUS SÛRE À LA MOINS SÛRE :
       ① `per100` connu → grammes absolus, comme avant (ft-v962, inchangé) ;
       ② `q` enregistré → c'est la quantité réellement saisie ;
       ③ ⭐ LE NOM LUI-MÊME — « 30g de protéines » porte son ancrage. On lit le nombre suivi de
          `g`/`ml`, et on s'en sert comme référence. *C'est là que Michel écrit déjà la quantité :
          on lit ce qu'il a mis au lieu de lui redemander.*
     ⛔ ET S'IL N'Y A AUCUN ANCRAGE, on ne devine pas un poids : on offre des **portions**
     (½ · 1½ · 2 ·…) qui multiplient les 4 macros sans jamais prétendre connaître des grammes.
     *Un « ×2 » est vrai quelle que soit la portion de départ ; un « 60 g » inventé serait faux.* */
  _efUnite='portion'; _efPoidsDeclare=0; _efPoidsPose=false; _efPortions=1; _efPortionPose=false;   // remis à zéro à chaque ouverture (comme l'écran d'ajout)
  /* 🏷️ …et la définition de la portion est HYDRATÉE depuis l'entrée (elle, on ne la remet pas à
     zéro : elle appartient à la ligne qu'on ouvre). Remise à zéro d'abord, donc aucune définition
     ne peut traverser d'un aliment au suivant — c'est l'acquis de ft-v1180, côté édition. */
  _efPortionLabel=String(e.portionLabel||'').slice(0,24);
  _efPortionPoids=(+e.portionWeightG>0)?+e.portionWeightG:0;
  /* ⛔⛔ ft-v1172 — LA RÉFÉRENCE AUSSI, et elle manquait DÉJÀ. `_efRef` survivait d'un aliment
     au suivant : la branche « pour-100 g » de `_efQtyRender` sort avant de le réécrire, donc
     ouvrir un produit emballé après un aliment saisi à la main laissait pointer sur le
     PRÉCÉDENT (`_efCorrigerKcal` écrivait alors dans la référence du mauvais aliment).
     👉 Inoffensif tant que `base` venait de l'entrée ; **fatal dès que la référence est
     préservée**. *Un réglage qui survit à son sujet est pire qu'un réglage absent : il a l'air
     d'un fait* — c'est mot pour mot ce que dit `_afPropCacher` pour l'unité, une porte plus loin. */
  _efRef=null;
  let gramsFld='<div id="ef-qty-row"></div>';
  const _mNom=String(e.name||'').match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i);
  ov.innerHTML='<div class="modal" style="max-width:94vw;width:400px;padding:16px;">'
    +'<div style="font-weight:800;font-size:16px;color:var(--t1);margin-bottom:12px;">Modifier l\'aliment</div>'
    +'<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Nom</div>'
    +'<input id="ef-name" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--sep);color:var(--t1);font-size:15px;font-family:var(--font);margin-bottom:12px;">'
    +'<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:6px;">Repas</div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">'+FOOD_MEALS.map(m=>'<button id="ef-meal-'+m.k+'" onclick="_setEditFoodMeal(\''+m.k+'\')" style="flex:1;min-width:70px;padding:9px 6px;border-radius:10px;border:none;font-size:12px;font-weight:700;font-family:var(--font);cursor:pointer;background:var(--bg3);color:var(--t2);">'+m.ic+'<br>'+m.lbl+'</button>').join('')+'</div>'
    +gramsFld
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">'+fld('ef-kcal','Calories (kcal)',e.kcal)+fld('ef-prot','Protéines (g)',e.prot)+fld('ef-carbs','Glucides (g)',e.carbs)+fld('ef-fat','Lipides (g)',e.fat)+'</div>'
    +'<div id="ef-coherence" style="display:none;font-size:12px;line-height:1.45;color:var(--orange);background:var(--bg3);border-radius:10px;padding:10px 11px;margin-bottom:14px;"></div>'
    +'<div id="ef-abandon" style="display:none;font-size:12px;line-height:1.45;color:var(--t2);background:var(--bg3);border-radius:10px;padding:10px 11px;margin-bottom:14px;"></div>'
    +'<button id="ef-save" class="btn btn-red" onclick="saveEditFood()" style="width:100%;padding:13px;font-size:15px;">✅ Enregistrer</button>'
    +'<button class="btn btn-bg2" onclick="confirmRemoveFood(\''+_foodIdAttr(id)+'\')" style="width:100%;margin-top:8px;color:var(--red);">🗑 Supprimer</button>'
    +'<button class="btn btn-bg2" onclick="document.getElementById(\'ov-edit-food\').classList.remove(\'open\')" style="width:100%;margin-top:8px;">Annuler</button>'
    +'</div>';
  document.getElementById('ef-name').value=e.name||''; // évite tout souci d'échappement dans l'attribut
  _efQtyRender();                     // ⚖️ le bloc quantité, re-rendable tout seul (ft-v1064)
  _renderEditFoodMeals();
  /* ⛔⛔ L'ORDRE COMPTE DEPUIS ft-v1104, ET C'EST UNE RÉGRESSION QUE J'AI FABRIQUÉE : le contrôle
     ne lit désormais que des champs VISIBLES (un champ caché porte encore sa valeur), donc
     l'appeler AVANT `.open` revenait à mesurer un écran qui n'est pas encore affiché — la
     quantité tombait à 0 et l'alerte ne partait jamais. *On ne peut pas lire ce qui est à
     l'écran avant qu'il y soit.* On ouvre, PUIS on mesure. */
  ov.classList.add('open');
  /* 🔒 NUT-VERROU-01 : sur une fiche identifiée l'écran montre la ligne TELLE QU'ENREGISTRÉE tant que la quantité ne change pas (rien n'est
     recalculé en silence, y compris une ancienne correction), et la FICHE × la nouvelle quantité dès qu'elle change (`_efLigneTelleQuelle`). */
  if(_n2VerrouEcran('ef')) _efApplyFiche();
  _efLigneTelleQuelle();              // NUT-REF-HIST-01 : une fiche suspecte le dit dès l'ouverture
  _efCoherence();                     // l'incohérence se voit À L'OUVERTURE, sans rien toucher
}
function _setEditFoodMeal(k){_editFoodMeal=k;_renderEditFoodMeals();}
function _renderEditFoodMeals(){FOOD_MEALS.forEach(m=>{const b=document.getElementById('ef-meal-'+m.k);if(!b)return;const sel=m.k===_editFoodMeal;b.style.background=sel?'var(--red)':'var(--bg3)';b.style.color=sel?'#fff':'var(--t2)';});}
/* ⚖️ RESCALER PAR PROPORTION quand on n'a pas de pour-100 g (ft-v972). `_efRef` garde les valeurs
   de DÉPART et la quantité de référence : on multiplie par (nouvelle / référence).
   ⛔ On repart TOUJOURS de `base`, jamais des champs affichés — sinon deux réglages successifs
   s'empileraient (30 → 60 → 90 donnerait ×2 puis ×1,5 = ×3 au lieu de ×3… et l'erreur grandirait
   à chaque frappe, chiffre par chiffre pendant la saisie). */
let _efRef=null;
/* ⚖️ LE CHOIX DE L'UNITÉ DANS « MODIFIER L'ALIMENT » (ft-v1064) — Michel, capture à l'appui :
   *« quand j'ajoute il ne me donne que le choix de la quantité »*. Son écran n'offrait que des
   multiplicateurs (½ · 1 · 1½ · 2 · 3) et un cul-de-sac : *« Cette ligne n'a pas de quantité
   connue — on ne peut pas inventer un poids. Mets la quantité dans le nom. »*
   ⛔⛔ CETTE PHRASE EST, À DEUX MOTS PRÈS, CELLE QUE ft-v1056 A SUPPRIMÉE DE L'ÉCRAN D'AJOUT.
   Le même refus, le même jour, sur l'autre écran — **le correctif avait été posé d'un seul côté**
   (R8, la jumelle). *Demander à quelqu'un de réécrire le NOM de son aliment pour pouvoir en
   changer le poids, c'est lui faire faire le travail de l'app.*
   ⭐ R13 : rien n'est réinventé, c'est le mécanisme de `_afMajAncre` transposé — deux onglets, un
   seul champ actif à la fois, et une fois le poids déclaré on retombe EXACTEMENT sur le champ
   proportionnel qui existait déjà ici depuis ft-v972. */
let _efUnite='portion', _efPoidsDeclare=0;
/* 🍽️ ft-v1183 — LA JUMELLE DE `_afPortions` (R8). L'écran d'édition avait EXACTEMENT le même
   trou : `_efApplyPortion` multipliait les 4 valeurs et `saveEditFood` ne lisait que `ef-grams`
   et `ef-prop` — deux champs qui n'existent pas dans l'état « portions ». Un « ×2 » y était donc
   affiché puis perdu, comme à l'ajout. *Corriger une seule des deux portes, c'est la faute que
   ce fichier recense six fois.* */
let _efPortions=1, _efPortionPose=false;
/* 🏷️ 10/09/2026 — LES JUMELLES DE `_afPortionLabel`/`_afPortionPoids` (R2 : même grandeur, même
   nom, un seul sens). ⛔ `_efPortionPoids` est le poids d'UNE portion — ce n'est PAS
   `_efPoidsDeclare`, qui est le poids de ce qui est affiché. */
let _efPortionLabel='', _efPortionPoids=0;
/* ⌨️ Ces deux-là ÉCRIVENT la variable et rafraîchissent la seule ligne de texte — jamais le bloc
   (ft-v1159 : un rendu à chaque frappe détruit le champ au premier chiffre). */
function _efMajDefPortion(){
  const el=document.getElementById('ef-pdef'); if(!el||!_efRef||!_efRef.base) return;
  const qRef=(+_efRef.q>0)?+_efRef.q:1;
  const b=_efRef.base;
  const une={kcal:(+b.kcal||0)/qRef, prot:(+b.prot||0)/qRef, carbs:(+b.carbs||0)/qRef, fat:(+b.fat||0)/qRef};
  const aff=numFR((document.getElementById('ef-prop')||{}).value);
  const q=(aff>0)?aff:qRef;   // ⛔ la masse totale annoncée suit le nombre AFFICHÉ, sinon elle ment
  el.innerHTML=_portionDefTexte(une,q,_efPortionLabel,_efPortionPoids)+' Les 4 valeurs suivent en proportion.';
}
function _efPortionNomSaisi(){
  _efPortionLabel=String((document.getElementById('ef-pnom')||{}).value||'').trim().slice(0,24);
  _efMajDefPortion();
}
function _efPortionPoidsSaisi(){
  const v=numFR((document.getElementById('ef-ppoids')||{}).value);
  _efPortionPoids=(v>0&&v<10000)?v:0;   // ⛔ NE RESCALE RIEN : savoir qu'un steak pèse 125 g ne change pas ce qu'on a mangé
  _efMajDefPortion();
}
/* ⚖️ ft-v1172 — la jumelle de `_afPoidsPose` (R2, même règle des deux côtés) : tant qu'aucun
   poids réel n'a été posé pour cet aliment, les 4 valeurs affichées SONT la référence ; dès
   qu'il y en a un, ft-v1061 reprend la main et la référence est préservée. */
let _efPoidsPose=false;
function _efSetUnite(u){
  if(u===_efUnite) return;
  _efUnite=(u==='g')?'g':'portion';
  /* ⛔ On ne rescale RIEN en changeant d'unité : ça ne change pas ce qu'on a mangé, ça change la
     façon de le compter. (Même décision qu'en ft-v1056.)
     ⛔⛔ ft-v1172 — LA JUMELLE DE `_afSetUnite` (R8), ET ELLE ÉTAIT SILENCIEUSE. Ici rien ne
     tombait à l'écran : c'est la RÉFÉRENCE qui se désappairait, et le rescale suivant divisait
     depuis la mauvaise base (50 g rendait 78 au lieu de 156). *Un défaut qui ne se voit pas est
     pire que celui qui se voit : personne ne peut le signaler.* */
  _efPoidsDeclare=0; _efQtyRender(!_efPoidsPose);
}
function _efDeclarePoids(){
  /* ⛔⛔ ft-v1159 — CETTE FONCTION NE REDESSINE PLUS RIEN, et c'est TOUT le correctif.
     Elle appelait `_efQtyRender()`, ce qui reconstruit le bloc et REMPLACE le champ : appelée à
     chaque frappe (le comportement qu'on veut), elle détruirait le champ au premier chiffre et
     on ne pourrait jamais taper le second. *Le correctif évident était le piège.*
     👉 Elle enregistre le poids et le DIT sous le champ. Le rendu, lui, attend le `blur`. */
  const v=numFR((document.getElementById('ef-poids')||{}).value);
  const aide=document.getElementById('ef-poids-aide');
  if(!(v>0)){                       // champ vidé ou illisible → on revient à la question
    _efPoidsDeclare=0;
    if(aide) aide.innerHTML=_AIDE_POIDS_EF;
    return;
  }
  _efPoidsDeclare=v;
  _efPoidsPose=true;   // ⚖️ ft-v1172 — à partir d'ici, la référence ne se relit plus à l'écran (ft-v1061)
  /* ⭐ LE RETOUR VISIBLE QUI MANQUAIT : avant, taper « 50 » ne changeait RIEN à l'écran — ni les
     4 valeurs (c'est normal, elles se calent), ni un mot. On ne pouvait pas savoir si l'app avait
     entendu. *Un champ qui ne répond pas ressemble à un champ cassé.* */
  if(aide) aide.innerHTML=_aidePoidsPose(v);
}
/* ⚖️ ft-v1159 — l'aide du champ de déclaration vit dans UNE constante : elle est écrite au
   rendu ET réécrite à la frappe par `_efDeclarePoids`. Deux copies auraient divergé (R2). */
/* ⭐ ft-v1159 — UNE SEULE PHRASE DE CONFIRMATION pour les deux écrans (R2). Je l'avais
   d'abord écrite deux fois ; c'est une mutation de contrôle qui me l'a fait voir (elle en a
   trouvé 2 là où elle en attendait 1). *Deux copies de la même phrase finissent par diverger,
   et c'est l'écran qui ment.* */
function _aidePoidsPose(v){ return '✅ <b>'+v+' g</b> — les 4 valeurs ci-dessous correspondent à ce poids. Change ce nombre et elles suivront.'; }
const _AIDE_POIDS_EF='Combien pèse ce que tu as noté ? <b>L\'app ne peut pas le deviner, toi si.</b> Indique-le : les 4 valeurs ci-dessous se calent dessus.';
/* ⚖️ ft-v1172 — la jumelle de `_afPropSetBase` : les 4 valeurs telles qu'elles sont À L'ÉCRAN. */
function _efPropSetBase(){
  /* 🥗 V2 : un champ vide est INCONNU, pas 0 (il n'entre pas dans la référence). */
  return _n2LireChamps('ef');
}
function _efQtyRender(){
  /* 🥗 V2 (jalon 4) — LE BLOC QUANTITÉ DE LA MODIFICATION, DÉCIDÉ PAR CE QUE LA LIGNE VAUT (`_efR`).
     · une fiche de confiance → la quantité RECALCULE les valeurs, par le moteur (une valeur corrigée à la main
       reste corrigée, CR-2) ;
     · sinon → les valeurs sont celles notées ; la quantité se corrige (g, ml — ou portions si la ligne en avait,
       avec leur poids), mais ne recalcule rien : pas de fiche vérifiée, pas de pour-100 g fabriqué (M1).
     ⛔ Plus de quantité DÉDUITE à l'ouverture (`kcal ÷ pour-100 g × 100`, V1) : une quantité absente reste vide.
     L'histoire de ce bloc en V1 (ft-v962, ft-v972, ft-v1064, ft-v1159, ft-v1183, ft-v1186) est dans le journal. */
  const el=document.getElementById('ef-qty-row'); if(!el) return;
  const e=(S.foodLog||[]).find(x=>x&&x.id===_editFoodId); if(!e || !_efR){ if(el) el.innerHTML=''; return; }
  const style='width:100%;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--sep);color:var(--t1);font-size:15px;font-family:var(--font);';
  const tete=(t,s)=>'<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">'+t+(s?' <span style="font-weight:400;">— '+s+'</span>':'')+'</div>';
  const note=t=>'<div style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">'+t+'</div>';
  const q=_efR.quantite, f=_efR.fiche;
  if(f){
    if(q && q.unite==='portion'){
      el.innerHTML='<div style="margin-bottom:12px;">'+tete('Quantité (portions)', 'recalcule les macros ci-dessous')
        +'<input id="ef-prop" type="text" inputmode="decimal" step="any" value="'+q.val+'" oninput="_efApplyFiche()" style="'+style+'">'
        +note(_efPortionNote(q, q.val))+'</div>';
    }else{
      const u=f.base;
      el.innerHTML='<div style="margin-bottom:12px;">'+tete('Quantité ('+u+')', 'recalcule les macros ci-dessous')
        +'<input id="ef-grams" type="text" inputmode="decimal" step="any" value="'+((q && q.unite===u)?q.val:'')+'" oninput="_efApplyFiche()" style="'+style+'"></div>';
    }
    /* le calcul de référence, sans rien afficher : c'est contre lui qu'une retouche devient une « correction » */
    const r0=NUT2.calcule(f, q || {val:100, unite:f.base});
    _efCalc=r0.ok?r0.valeurs:null;
    return;
  }
  const portionOk=!!(q && q.unite==='portion');
  const onglet=(u,l)=>'<button onclick="_efSetUniteDecl(\''+u+'\')" style="flex:1;padding:7px 4px;border-radius:9px;border:1px solid '
    +(_efUniteDecl===u?'var(--red)':'var(--sep)')+';background:'+(_efUniteDecl===u?'var(--bg3)':'var(--bg2)')
    +';color:'+(_efUniteDecl===u?'var(--t1)':'var(--t3)')+';font-size:12.5px;font-weight:'+(_efUniteDecl===u?'800':'700')
    +';font-family:var(--font);cursor:pointer;touch-action:manipulation;" aria-pressed="'+(_efUniteDecl===u?'true':'false')+'">'+l+'</button>';
  const val=(q && q.unite===_efUniteDecl) ? q.val : '';
  el.innerHTML='<div style="margin-bottom:12px;">'+tete('Quantité', 'indique combien tu en as mangé')
    +'<div style="display:flex;gap:6px;margin-bottom:7px;">'+onglet('g','⚖️ En grammes')+onglet('ml','🥛 En ml')+(portionOk?onglet('portion','🍽️ En portions'):'')+'</div>'
    +'<input id="ef-q" type="text" inputmode="decimal" step="any" value="'+val+'" placeholder="'+(_efUniteDecl==='portion'?'nombre de portions':'quantité en '+_efUniteDecl)+'"'+((_efR && _efR.ficheSuspecte)?' readonly':'')+' oninput="_efCoherence()" style="'+style+'">'
    +note((portionOk && _efUniteDecl==='portion' ? _efPortionNote(q, null)+' ' : '')
      +'Les valeurs sont celles notées : elles ne sont <b>pas recalculées</b> '+(_n2CiqualAbsente(e.sourceId)   // NUT-CIQ-HL-01
        ? 'pour l\'instant — sa référence CIQUAL n\'est pas disponible (la table n\'a pas pu être chargée : hors ligne ?). Si la quantité change, corrige-les.'
        : '(pas de fiche vérifiée). Si la quantité change, corrige-les.'))
    +'</div>';
}
/* D-103 — ce que vaut la quantité en portions de « Modifier », par le formateur unique. Fiable (fiche de confiance, poids
   tapé en V2) : « 3 portions (450 g) · 1 portion = 1 steak (150 g). », suivi à chaque frappe (`n`). ⛔ Sinon le nom
   seulement : « 1 portion = 1 steak — poids non vérifié. » — le poids noté reste dans la ligne (et dans l'export),
   mais l'écran ne l'affirme pas (« jamais de poids inventé » : une ancienne ligne peut l'avoir hérité de l'écran, M6). */
function _efPortionNote(q, n){
  const p=q && q.portion; if(!p) return '';
  const nom='1 portion = 1 '+_escFood(p.libelle);
  if(!(n>0) || !_n2PortionFiable(_efR)) return nom+' — poids non vérifié.';
  return '<span id="ef-pqte"><b>'+_escFood(_n2QteTexte({val:n, unite:'portion', portion:p}, true))+'</b></span> · '
    +nom+' ('+_nbFR(p.poids)+' '+p.unite+').';
}
function _efProp(f){
  if(!_efRef) return;
  /* 🥗 V2 (jalon 4) — même règle que `_afProp` : le moteur calcule ; une portion sans poids ne multiplie rien. */
  if((_efRef.u==='g' || _efRef.u==='ml') && _efRef.q>0){ _qtyRescale('ef', _efRef.base, _efRef.q, String(f*_efRef.q), _efRef.u); return; }
  _n2Portion('ef', _efRef.base, f, _efPortionLabel, _efPortionPoids);
}
function _efApplyProp(){ _efApplyFiche(); }   // 🥗 V2 : le même calcul, par le moteur (`_efApplyFiche`)
function _efApplyPortion(x){
  _efPortions=(+x>0)?+x:1;
  _efPortionPose=true;
  _efQtyRender();          // ⛔ SANS `srcChange` : on redessine, on ne relit pas l'écran (ft-v1061)
  _efProp(_efPortions);
}
/* ⛔⛔ LES CALORIES DOIVENT COLLER À LEURS PROPRES MACROS (ft-v972) — Michel, devant une ligne
   « 30g de protéines » à **1117 kcal** pour 26 P · 1 G · 1 L : *« putain je ne l'avais même pas vu,
   j'étais axé sur les calories »*. **4×26 + 4×1 + 9×1 = 117.** Il y a un « 1 » de trop, et cette
   seule ligne gonflait sa journée de **1 000 kcal**.
   ⚠️ ON NE SAIT PAS D'OÙ VIENT LE 1117 — frappe, ou estimation IA. *Et c'est justement pour ça
   que le contrôle doit exister* : il attrape les deux, sans avoir à trancher lequel.
   ⛔ ON NE CORRIGE JAMAIS TOUT SEUL : on montre l'écart et on propose. Réécrire un chiffre que la
   personne a saisi, c'est décider à sa place (**R29**) — et l'app peut se tromper (aliment très
   alcoolisé, fibres, polyols : l'alcool fait 7 kcal/g et n'a pas de champ ici).
   ⚠️ LE SEUIL EST LARGE EXPRÈS (25 % ET 60 kcal d'écart) : un contrôle qui crie pour un arrondi
   finit désactivé (**R19**). Ici l'écart est de 855 %. */
/* ⭐ R2 — UNE SEULE DÉFINITION DE « CES CALORIES SONT IMPOSSIBLES ». Le contrôle sert la modale de
   MODIFICATION (`ef-*`) et le formulaire d'AJOUT (`af-*`) : deux copies finiraient par ne plus
   avoir le même seuil, et on ne saurait plus lequel croire. `pfx` est le seul paramètre. */
/* ⛔⛔ L'ALCOOL FAIT 7 kcal/g ET N'A AUCUN CHAMP ICI (23/08/2026) — trouvé en testant les cas
   limites sur l'étiquette réelle de Michel, pas après coup : une bière (215 kcal pour 1,5 P /
   15 G / 0 L) affiche **69 % d'écart**, un verre de vin **87 %**. Ce sont de VRAIES valeurs, et
   l'alerte serait fausse à chaque fois.
   ⭐ *Un garde-fou qui se trompe sur la bière ne survit pas au premier apéro* (**R19**).
   ⚠️ LA LISTE EST COURTE ET EXPLICITE, et elle ne fait que SE TAIRE : elle n'invente aucune
   valeur, ne corrige rien, et un aliment mal nommé retombe simplement dans le cas général. */
const _KCAL_ALCOOL=/\b(bi[eè]re|vin\b|ros[eé]\b|champagne|cidre|whisky|vodka|rhum|gin\b|t[eé]quila|punch|mojito|ap[eé]ritif|ap[eé]ro|alcool|liqueur|porto|pastis|cocktail|spritz|sangria|kir\b|calvados|cognac|armagnac|hydromel|saké|sake)\b/i;
/* ⚖️⛔⛔ LES MACROS NE PEUVENT PAS PESER PLUS QUE LA PORTION (ft-v1103)
   Michel, capture à l'appui, sur une ligne « Iso zero protein (ASL) » : *« encore le souci avec
   la prot »*. **35 g de protéines + 1 g de glucides + 1 g de lipides = 37 g de matière dans une
   portion de 30 g.** C'est impossible — la masse ne se crée pas.

   ⛔⛔ ET LE CONTRÔLE QUI EXISTAIT NE POUVAIT PAS LE VOIR, sans être en faute : `_coherenceKcal`
   compare les **calories aux macros**, et ici elles collent parfaitement (4×35 + 4×1 + 9×1 = 153
   contre 156 affichées, soit 2 % d'écart). *Une valeur inventée peut être parfaitement cohérente
   avec elle-même* — c'est exactement la famille §34 de `BUGS.md`. Il manquait la **seconde**
   question : est-ce que ça TIENT dans la portion ?

   ⭐ REPRODUIT PAR LE VRAI CHEMIN avant d'écrire une ligne (§12quater — on ne déduit pas une
   cause d'un seul nombre) : la réponse du modèle entre telle quelle dans `S.foodLog`, sans une
   alerte. Une réponse à 150 P / 80 G / 70 L pour 100 g y entrait aussi — **300 g dans 100 g**.

   ⛔ SEULEMENT EN GRAMMES, et ce n'est pas un détail : 100 ml de miel pèsent ~140 g et portent
   ~116 g de glucides. Appliquer la règle aux millilitres ferait hurler l'app sur un sirop, un
   miel ou une huile — *un garde-fou qui se trompe sur le miel ne survit pas au petit-déjeuner*
   (R19, la leçon de la bière du contrôle voisin).

   ⛔ LA TOLÉRANCE EST DÉRIVÉE, PAS INVENTÉE (R29) : les quatre champs sont arrondis à l'entier
   (`Math.round` dans les deux rescalers), donc chacune des 3 macros peut être gonflée de moins
   de 0,5 g et la quantité rabotée d'autant — **2 g au pire**, et rien de plus. Mesuré : une
   huile (10 g pour 10 g de lipides) et du sucre (20 g pour 20 g de glucides) restent muettes,
   alors qu'elles sont à 100 % d'une seule macro. *La limite physique est l'égalité, pas un
   pourcentage qu'il faudrait choisir.*

   ⛔⛔ ET AUCUN BOUTON DE CORRECTION, CONTRAIREMENT AU CONTRÔLE DES CALORIES — c'est une
   décision, pas un oubli. Quand les calories ne collent pas, la valeur juste **se calcule**.
   Ici, l'app sait que l'un des deux est faux et **ne sait pas lequel** : soit la portion, soit
   les macros. Chez Michel c'est la portion qui est JUSTE (un dosette de 30 g d'isolat porte
   ~26 g de protéines) et les macros qui sont fausses — un bouton « mettre 37 g » aurait donc
   aggravé sa ligne au lieu de la réparer. *On montre, la personne tranche* (R29). */
function _qtyGrammesEcran(pfx){
  /* ⛔⛔ UN CHAMP INVISIBLE PORTE ENCORE SA VALEUR, ET C'EST UN FAUX NÉGATIF SILENCIEUX.
     `af-bc-grams` est écrit `value="100"` dans le HTML : quand son bloc est CACHÉ, il contient
     quand même « 100 ». Mon premier jet lisait donc une portion de 100 g qui n'est nulle part à
     l'écran — et 37 g de macros « tenaient » confortablement dedans. *Le contrôle ne rougissait
     pas : il mesurait un champ que personne ne voyait.* On ne lit que ce qui est AFFICHÉ. */
  const lu=id=>{const el=document.getElementById(pfx+'-'+id);
                if(!el || el.offsetParent===null) return 0;      // caché = pas une quantité
                return numFR(el.value);};
  /* ⛔⛔ LES DEUX NOMS DU MÊME CHAMP, ET C'EST UNE JUMELLE MANQUÉE (R8, corrigée le jour même) :
     la modale de modification l'appelle `ef-grams`, le formulaire d'ajout `af-bc-grams`. Mon
     premier jet ne lisait que le premier — donc le contrôle était **aveugle sur tout le chemin
     code-barres / étiquette de l'écran d'ajout**, c'est-à-dire précisément là où arrivent les
     valeurs d'un produit emballé. *J'ai écrit la règle de la jumelle dans le journal la veille,
     et je l'ai manquée le lendemain.*
     ⛔ Ces deux champs n'existent que sur un pour-100 g : ils sont TOUJOURS en grammes.
     `-prop` suit l'unité de son ancre — on ne la devine pas, on la lit. */
  const g=lu('grams')||lu('bc-grams'); if(g>0) return g;
  /* 🥗 V2 (jalon 4) — « Modifier » d'une ligne SANS fiche vérifiée : sa quantité se dit dans `ef-q`, dans l'unité
     choisie (`_efUniteDecl`). ⛔ Sans cette lecture le contrôle était AVEUGLE sur ce chemin — précisément celui de la
     ligne de Michel (35 g de protéines dans 30 g, ft-v1103). On ne la lit qu'en grammes (ml, portions : on se tait). */
  if(pfx==='ef' && typeof _efUniteDecl!=='undefined' && _efUniteDecl==='g'){ const d=lu('q'); if(d>0) return d; }
  /* 🥗 V2 (D-099) — une portion a maintenant son POIDS : n portions pèsent n × ce poids (en grammes seulement). Sans
     cette lecture, « 52 g de protéines dans une dose de 30 g » passait sans un mot sur le chemin des portions. */
  if(pfx==='af' && typeof _afUnite!=='undefined' && _afUnite==='portion' && _afPortionPoids>0 && _afPortions>0) return _afPortions*_afPortionPoids;
  if(pfx==='ef' && typeof _efR!=='undefined' && _efR && _efR.quantite && _efR.quantite.unite==='portion'
     && _efR.quantite.portion && _efR.quantite.portion.unite==='g' && _efR.quantite.portion.poids>0){
    const n=lu('prop')||((typeof _efUniteDecl!=='undefined' && _efUniteDecl==='portion') ? lu('q') : 0);
    if(n>0) return n*_efR.quantite.portion.poids;
  }
  const ref=(pfx==='af')?(typeof _afRef!=='undefined'&&_afRef):(typeof _efRef!=='undefined'&&_efRef);
  const prop=lu('prop');
  if(prop>0 && ref && (ref.u||'g')==='g' && ref.q>0) return prop;
  return 0;                       // ⛔ portions, millilitres, rien de déclaré : on se tait
}
/* ⭐ R2 — UNE SEULE DÉFINITION DE « CES MACROS NE TIENNENT PAS DANS CETTE PORTION », lue par
   l'estimation IA, le formulaire d'ajout et la modale de modification. Rend `null` quand il n'y
   a rien à dire : « je ne sais pas » est une réponse valide (R29). */
function _masseImpossible(pfx){
  const q=_qtyGrammesEcran(pfx); if(!(q>0)) return null;
  const lu=id=>numFR((document.getElementById(pfx+'-'+id)||{}).value)||0;
  return _masseImpossibleVals(q, lu('prot'), lu('carbs'), lu('fat'));
}
/* ⛔⛔ LA RÈGLE PHYSIQUE, SUR DES VALEURS ET NON SUR DES CHAMPS (ft-v1110, R2).
   Extraite telle quelle de `_masseImpossible` — pas une ligne de logique n'est changée — parce
   que le calibrage à la main a besoin de la MÊME règle sur des nombres qui ne sont pas encore
   dans les champs du formulaire. *Deux écritures de « ça ne tient pas dans la portion »
   auraient fini avec deux tolérances, et on ne saurait plus laquelle croire.* */
function _masseImpossibleVals(q, prot, carbs, fat){
  if(!(q>0)) return null;
  const somme=(+prot||0)+(+carbs||0)+(+fat||0);
  if(!(somme>0) || somme<=q+2) return null;      // +2 g : l'arrondi des 4 champs, rien de plus
  return {q:q, somme:Math.round(somme*10)/10};
}
/* ⚡⛔⛔ LES CALORIES NE PEUVENT PAS DÉPASSER CE QUE LA PORTION PEUT PORTER (ft-v1162)
   Michel, excédé, sur la MÊME ligne « Iso zero protein (ASL) » qu'en ft-v1103 et ft-v1104 :
   *« toujours ma prot ça déconne et le calcul est faux. Pour 30 grammes de poudre j'ai 26,7 de
   protéine et là ça me marque n'importe quoi. »*

   ⭐⭐ REPRODUIT PAR LE VRAI CHEMIN avant d'écrire une ligne : son entrée porte **156 kcal pour
   26 P / 1 G / 1 L**, alors que `4×26 + 4×1 + 9×1 = 117`. **39 kcal d'écart, un quart de la
   ligne — et `_coherenceKcal` reste MUET.**

   ⛔⛔ ET LE CONTRÔLE N'ÉTAIT PAS EN FAUTE, IL ÉTAIT AVEUGLE PAR CONSTRUCTION : son plancher
   absolu est `ecart<60`. 👉 ***Pour que le test des 25 % puisse mordre, il faut `0,25 × kcal ≥
   60`, c'est-à-dire une entrée d'au moins 240 kcal.*** En dessous, le plancher éteint le
   pourcentage — et « en dessous de 240 kcal », c'est un shake, un yaourt, un fruit, un œuf :
   *la majorité des lignes d'un journal alimentaire.*

   ⭐⭐ CE QU'ON AJOUTE N'EST PAS UN SEUIL, C'EST UNE LOI — et c'est tout l'intérêt. Une portion
   de `q` grammes dont `P+C+L` grammes sont déjà des macros n'a plus que `q−(P+C+L)` grammes de
   matière libre. ⛔ **Rien n'est plus dense que le lipide (9 kcal/g)** — donc :
       plafond = 4P + 4C + 9L + 9 × (q − P − C − L)
   Chez Michel : 28 g de macros dans 30 g → **2 g libres → 135 kcal au maximum**, et il en
   affiche 156. *Ce n'est plus « ça colle mal », c'est impossible.*

   ⭐ C'EST LE JUMEAU EXACT DE `_masseImpossible` (ft-v1103), volontairement : même précondition
   (une quantité **en grammes réellement affichée**), même refus d'inventer, et une **tolérance
   DÉRIVÉE et non choisie** (R29). Le plafond se simplifie en `9q − 5P − 5C` : au pire l'arrondi
   à l'entier rabote `q` de 0,5 g (−4,5 kcal), gonfle `P` et `C` de 0,5 g (−2,5 chacun) et gonfle
   `kcal` de 0,5 → **10 kcal, et rien de plus**. C'est l'équivalent du « +2 g » du voisin.

   ⭐⭐ MESURÉ AVANT DE CODER, SUR LES BASES QUE L'APP EMBARQUE : **0 faux positif sur les 3 217
   aliments exploitables de CIQUAL et les 123 produits de `marques.json`** — y compris les cas
   les plus tordus du contrôle voisin (huile, sucre, miel, beurre, blanc d'œuf).

   ⛔⛔ ET AUCUNE LISTE D'EXCEPTION N'EST NÉCESSAIRE, CONTRAIREMENT AU CONTRÔLE DES 25 % : sa
   liste `_KCAL_ALCOOL` existe parce que l'alcool apporte 7 kcal/g sans champ pour le dire. Ici
   c'est sans objet — **7 est en dessous de 9**, donc un alcool ne peut pas franchir ce plafond.
   *Une loi physique n'a pas besoin qu'on lui liste ses exceptions ; un pourcentage, si.*

   ⛔ CE QU'ON NE FAIT PAS (R30, écrit pour que personne ne le « complète » dans six mois) : **le
   plancher de 60 kcal ne bouge pas.** Mesuré : le descendre à 30 ne coûterait que **2 aliments
   sur 3 126** — il est donc quasi inerte, le vrai filtre étant les 25 %. Mais choisir 30 plutôt
   que 25 ou 40 serait un chiffre que je devrais défendre, quand le plafond physique, lui, se
   démontre. *On préfère une loi à un seuil.* */
const _KCAL_PAR_G_MAX=9;              // le lipide : la matière la plus dense qui existe
function _kcalImpossibleVals(q, kcal, prot, carbs, fat){
  if(!(q>0) || !(kcal>0)) return null;
  const p=+prot||0, c=+carbs||0, f=+fat||0, somme=p+c+f;
  /* ⛔ La masse ne tient déjà pas dans la portion : `_masseImpossible` a la parole, pas nous.
     Deux alertes pour un seul défaut, ce serait dire deux fois la même chose plus mal. */
  if(!(somme>0) || somme>q) return null;
  const theo=4*p+4*c+9*f;
  const plafond=theo+_KCAL_PAR_G_MAX*(q-somme);
  const tol=0.5+5*0.5+5*0.5+_KCAL_PAR_G_MAX*0.5;   // = 10 kcal, dérivé de l'arrondi (voir ci-dessus)
  if(kcal<=plafond+tol) return null;
  return {q:q, kcal:Math.round(kcal), plafond:Math.round(plafond),
          theo:Math.round(theo), libre:Math.round((q-somme)*10)/10};
}
/* ⭐ R2 — UNE SEULE DÉFINITION, deux lectures : celle-ci lit l'écran (les deux formulaires),
   `_kcalImpossibleVals` travaille sur des nombres pour le calibrage à la main. */
function _kcalImpossible(pfx){
  const q=_qtyGrammesEcran(pfx); if(!(q>0)) return null;
  const lu=id=>numFR((document.getElementById(pfx+'-'+id)||{}).value)||0;
  return _kcalImpossibleVals(q, lu('kcal'), lu('prot'), lu('carbs'), lu('fat'));
}
function _coherenceKcal(pfx, corrigeur){
  const el=document.getElementById(pfx+'-coherence'); if(!el) return;
  const _verr=_n2VerrouEcran(pfx);   // 🔒 NUT-VERROU-01 : sur une fiche identifiée, l'avertissement se lit, mais « Mettre X kcal » n'existe pas
  _n2VerrouChamps(pfx);
  if(pfx==='ef' && _efR && _efR.ficheSuspecte){ el.style.display='none'; el.innerHTML=''; return; }   // NUT-REF-HIST-01 : la note de l'écran dit déjà tout
  /* ⚖️⛔⛔ ft-v1191 — L'AVERTISSEMENT ÉTAIT JUSTE, ET À 1 132 px SOUS L'ÉCRAN.
     Mesuré sur le cas de Michel (lentilles Raynal, 410 g) : la fiche fait **1 907 px** pour
     **775 px visibles**, et cet encadré apparaît à `top 1734` — pendant que le geste qui le
     déclenche (la pastille « paquet entier ») est tout en HAUT. Il était atteignable en
     défilant. 👉 *Un avertissement qu'on ne voit qu'en défilant ne protège que ceux qui
     défilaient déjà.* C'est **ft-v1182 sur un autre bloc** : calculé, correct, hors champ.
     ⛔⛔ ET ON NE REMONTE QU'À L'APPARITION, JAMAIS À CHAQUE APPEL — c'est tout l'arbitrage.
     Cette fonction tourne à **chaque frappe** des quatre champs (`oninput`) : faire défiler à
     chaque appel arracherait l'écran sous les doigts de quelqu'un qui tape son chiffre, et
     **R24** dit qu'on informe sans se mettre en travers. On compare donc l'état AVANT : la
     remontée n'a lieu que sur la transition *caché → affiché*.
     ⭐ `_amenerALaVue` est le propriétaire unique, partagé avec les suggestions (**R2**) : il
     ne bouge rien si le bloc est déjà dans la zone visible, et il lit cette zone sur
     `visualViewport` — sur iOS le clavier ne rétrécit pas `innerHeight`, et la personne qui
     vient de taper une quantité a justement son clavier ouvert. */
  const etaitVu = el.style.display!=='none';
  /* ⛔⛔⛔ ET ON NE REMONTE PAS SOUS LES DOIGTS DE QUELQU'UN QUI TAPE — c'est LE CONTRÔLE NÉGATIF
     QUI L'A TROUVÉ, pas la relecture, et j'ai failli livrer le défaut.
     Mesuré : en tapant `200 / 20 / 20 / 4` (une ligne parfaitement cohérente à l'arrivée), la
     saisie traverse un état INTERMÉDIAIRE incohérent — après le 2ᵉ champ, 200 kcal face à
     80 kcal théoriques dépasse les deux seuils. L'alerte s'affichait donc une fraction de
     seconde, et **l'écran sautait au milieu de la frappe**, sur une ligne qui n'avait aucun
     problème. *Le pire des deux mondes : le défaut disparaît, le dégât reste.*
     ⭐ Le test ne devine rien : si le focus est dans l'un des quatre champs, la personne
     REGARDE son champ, pas l'avertissement. Elle le verra quand elle aura fini — et à ce
     moment-là, soit il a disparu, soit le prochain geste (une quantité, une pastille) le lui
     amènera. C'est **R24** : on informe, on ne se met pas en travers. */
  const _a=document.activeElement;
  const enTrainDeTaper = !!(_a && _a.id && new RegExp('^'+pfx+'-(kcal|prot|carbs|fat)$').test(_a.id));
  /* ⭐⭐ ft-v1207 — « APPARAÎTRE » NE VEUT PAS DIRE SEULEMENT « PASSER DE CACHÉ À VISIBLE ».
     ⛔⛔ C'EST UN VRAI DÉFAUT QUE J'AI INTRODUIT ET QUE LE BANC A ATTRAPÉ, sur le cas réel de
     Michel lui-même : l'avertissement de fiabilité s'affiche dès le scan, donc `etaitVu` était
     déjà vrai au clic « paquet entier » — et la garantie de ft-v1191 (*un avertissement qu'on
     ne voit qu'en défilant ne protège que ceux qui défilaient déjà*) tombait en silence.
     👉 On compare donc le MESSAGE, pas seulement la visibilité : un message qui change est une
     apparition. ⛔ Et les deux gardes de ft-v1191 tiennent entiers — on ne remonte pas à chaque
     appel (un message identique ne bouge rien) ni sous les doigts de quelqu'un qui tape. */
  const avantHTML = el.innerHTML;
  /* ⛔⛔ ET LA REMONTÉE SE CONFIRME UNE FOIS, PARCE QUE `scrollIntoView({smooth})` EST ASYNCHRONE.
     Mesuré sur le cas réel de Michel : au scan d'un code-barres, l'écran continue de se remplir
     APRÈS l'appel (pastilles, listes, note d'état) — le défilement en vol est perdu, et l'alerte
     restait à 1 284 px sous la zone visible en se croyant amenée. *Un défilement demandé n'est
     pas un défilement arrivé.* On repasse donc UNE fois, ~0,3 s plus tard ; `_amenerALaVue` ne
     bouge rien si l'élément est déjà à la vue, et le garde de frappe est réévalué à cet
     instant-là — quelqu'un qui s'est mis à taper entre-temps n'aura pas l'écran arraché. */
  const _remonter = ()=>{
    const a2=document.activeElement;
    if(a2 && a2.id && new RegExp('^'+pfx+'-(kcal|prot|carbs|fat)$').test(a2.id)) return;
    if(typeof _amenerALaVue==='function') _amenerALaVue(el);
  };
  const montrer = ()=>{ const aChange = el.innerHTML!==avantHTML;
                        el.style.display='block';
                        if((!etaitVu || aChange) && !enTrainDeTaper){
                          _remonter(); setTimeout(_remonter, 300);
                        } };
  const g=id=>numFR((document.getElementById(pfx+'-'+id)||{}).value)||0;
  const nom=String((document.getElementById(pfx+'-'+(pfx==='af'?'desc':'name'))||{}).value||'');
  const kcal=g('kcal'), theo=4*g('prot')+4*g('carbs')+9*g('fat');
  const ecart=Math.abs(kcal-theo);
  /* ⚖️ LA MASSE D'ABORD (ft-v1103) : quand les macros ne tiennent pas dans la portion, c'est le
     défaut le plus grave des deux — les calories peuvent coller parfaitement à des macros
     impossibles, et c'est précisément ce qui est arrivé (156 kcal pour 153 théoriques). */
  const masse=_masseImpossible(pfx);
  if(masse){
    el.innerHTML='⚠️ <b>'+masse.somme+' g</b> de protéines, glucides et lipides ne tiennent pas dans '
      +'<b>'+masse.q+' g</b>. Un aliment ne peut pas contenir plus de matière qu\'il ne pèse.'
      +'<div style="color:var(--t3);margin-top:6px;">Soit la quantité, soit une des trois valeurs '
      +'est à revoir — <b>l\'app ne peut pas savoir laquelle</b>, elle ne touche à rien.</div>';
    montrer(); return;
  }
  /* 🔬⭐⭐ ft-v1207 — PUIS LA FIABILITÉ DE LA SOURCE, ET ELLE NE PASSE PAS DEVANT LA MASSE.
     ⚠️ MA PREMIÈRE VERSION LA METTAIT EN TÊTE, ET C'ÉTAIT ÉCRASER UNE DÉCISION DÉJÀ PRISE :
     ft-v1103 dit « la masse d'abord, c'est le défaut le plus grave des deux », et cette
     décision n'était pas la mienne à renverser (R30). La masse parle de ce que la personne
     est en train de faire MAINTENANT ; la fiabilité parle de la fiche d'origine.
     ⛔ EN REVANCHE ELLE PASSE DEVANT LE PLAFOND ET DEVANT L'ÉCART : ces deux-là comparent des
     valeurs qui, à ce stade, ont DÉJÀ été résolues — expliquer l'origine du chiffre vaut mieux
     que commenter le chiffre corrigé. ⚠️ Conséquence assumée et dite : quand la source est
     signalée, le bouton « Mettre N kcal » de l'écart ne s'affiche pas. En `NON_RESOLU` c'est
     voulu — *« lis l'étiquette » vaut mieux qu'un bouton qui applique une supposition* ; dans
     les deux autres états l'écart a disparu de lui-même, puisque la valeur a été résolue.
     ⛔ On enrichit le propriétaire qui existe déjà (R13) : une deuxième boîte d'avertissement
     aurait fini par contredire celle-ci.
     ⚠️ Seulement sur l'écran d'AJOUT : `_bcNutr` n'existe pas dans la modale de modification. */
  /* 🥗 V2 (jalon 4) : une estimation IA AVEC un poids ne pose plus `_bcNutr` — son verdict vit dans `_afFiab`, et c'est
     lui qu'il faut expliquer (mesuré le 22/10 : 120 → 430 kcal s'affichait sans un mot, la correction silencieuse que
     ft-v1207 interdit). ⛔ Sans poids, rien n'est réécrit : l'écart reste dit plus bas, exactement comme avant. */
  const _zEcr=(pfx!=='af') ? null
    : ((typeof _bcNutr==='object' && _bcNutr && _bcNutr.fiab) ? _bcNutr.fiab
    : ((typeof _afFiab==='object' && _afFiab && +window._afIaGrammes>0) ? _afFiab : null));
  if(_zEcr && _zEcr.etat!=='COHERENT'){
    const z=_zEcr;
    const laRaison = (z.raison==='energie_absente')
      ? 'La fiche ne donne <b>pas de calories</b>.'
      : 'La fiche annonce <b>'+z.brut+' kcal/100 g</b>, mais ses protéines et ses lipides en '
        +'valent déjà <b>'+((z.detail&&z.detail.plancher)||'—')+'</b> à eux seuls — '
        +'<b>même si les glucides ne comptaient pour rien</b>.';
    if(z.etat==='NON_RESOLU'){
      el.innerHTML='🔬 '+laRaison+' <b>L\'app ne sait pas laquelle croire</b>, et elle ne touche '
        +'à rien.'+(_verr
          /* 🔒 FINALISATION : un produit identifié reste verrouillé même quand son énergie est douteuse — on le dit, et on dit la SORTIE. */
          ? '<div style="color:var(--t3);margin-top:6px;">Cette fiche est verrouillée : ses valeurs ne se modifient pas. Choisis un <b>autre produit</b>, ou ferme puis rouvre « Ajouter » '
            +'pour créer <b>ta propre saisie</b> (lis l\'étiquette et tape les valeurs pour 100 g).</div>'
          : '<div style="color:var(--t3);margin-top:6px;">Le plus sûr : lis l\'étiquette et '
            +'tape les valeurs pour 100 g.</div>');
    }else{
      /* ⚠️ `z.kcal` — PAS `z.retenu` : `retenu` est le nom que la TRACE porte dans `_provFood`,
         il n'existe pas sur l'objet du résolveur. *Le témoin ⑱ a attrapé ce défaut chez moi ;
         à l'écran il affichait « undefined kcal/100 g » sans lever la moindre erreur.* */
      el.innerHTML='🔬 '+laRaison+' L\'app utilise <b>'+z.kcal+' kcal/100 g</b>'
        +(z.etat==='ALTERNATIVE_FIABLE'
            ? ', l\'autre valeur de la fiche (<b>'+z.champ+'</b>).'
            : ', calculées depuis les macros.')
        +'<div style="color:var(--t3);margin-top:6px;">La valeur d\'origine ('+z.brut+') est '
        +'conservée avec la ligne. '+(_verr
          ? 'Cette fiche est verrouillée : pour d\'autres valeurs, choisis un autre produit ou crée ta propre saisie.'
          : 'Si tu as l\'étiquette, tu peux corriger.')+'</div>';
    }
    montrer(); return;
  }
  /* ⚡ PUIS LE PLAFOND PHYSIQUE (ft-v1162), AVANT l'heuristique — et l'ordre est le sujet :
     ce qui se DÉMONTRE passe devant ce qui s'estime. Les deux peuvent viser la même ligne ;
     alors c'est la phrase la plus solide qui doit s'afficher, pas la première écrite. */
  const plaf=_kcalImpossible(pfx);
  if(plaf){
    el.innerHTML='⚡ <b>'+plaf.kcal+' kcal</b> ne peuvent pas tenir dans <b>'+plaf.q+' g</b>. '
      +'Ces macros valent <b>'+plaf.theo+' kcal</b>, et les <b>'+plaf.libre+' g</b> qui restent ne peuvent pas '
      +'en apporter plus de '+Math.round(plaf.plafond-plaf.theo)+' — même si c\'était de l\'huile pure. '
      +'<b>'+plaf.plafond+' kcal au maximum.</b>'
      /* ⛔ On propose la valeur théorique, PAS le plafond : les grammes qui restent sont de l'eau
         dans l'immense majorité des aliments. C'est une proposition, elle se tape ou s'ignore. */
      +(_verr ? '<div style="color:var(--t3);margin-top:6px;">Cette fiche est verrouillée : seule la quantité se modifie.</div>' : '<button onclick="'+corrigeur+'('+plaf.theo+')" style="margin-top:6px;display:block;padding:7px 12px;border-radius:9px;border:1px solid var(--sep);background:var(--bg3);color:var(--t1);font-size:12.5px;font-weight:700;font-family:var(--font);cursor:pointer;">Mettre '+plaf.theo+' kcal</button>');
    montrer(); return;
  }
  /* ⚠️ DEUX SEUILS, DEUX MÉTIERS — et ce n'est pas une incohérence à « harmoniser » (mesuré
     le 03/09/2026, ft-v1114). Ici : 25 % et 60 kcal, parce que ce contrôle se déclenche à
     CHAQUE frappe d'une personne réelle et qu'un avertissement trop bavard ne se lit plus.
     `tools/marques.py` audite une table ENTIÈRE hors ligne, une fois : il peut se permettre
     15 %, et c'est ainsi qu'il attrape le Korean Whopper (752 publiées / 616 calculées, soit
     18 % — sous le seuil d'ici). *Un garde-fou de saisie et un audit de table ne cherchent pas
     la même chose : le premier protège une frappe, le second protège une base.* C'est pour ça
     que l'avertissement de la base s'affiche à part, dans la liste ET dans le formulaire. */
  if(!(kcal>0) || !(theo>0) || ecart<60 || ecart/Math.max(kcal,theo)<0.25
     || (kcal>theo && _KCAL_ALCOOL.test(nom))){   // ⛔ calories « en trop » sur une boisson alcoolisée : normal
    el.style.display='none'; el.innerHTML=''; return;
  }
  el.innerHTML='⚠️ <b>'+Math.round(kcal)+' kcal</b> ne colle pas à ces macros : '
    +g('prot')+' g de protéines, '+g('carbs')+' g de glucides et '+g('fat')+' g de lipides '
    +'donnent <b>'+Math.round(theo)+' kcal</b>. '
    +(_verr ? '<div style="color:var(--t3);margin-top:6px;">Cette fiche est verrouillée : seule la quantité se modifie.</div>' : '<button onclick="'+corrigeur+'('+Math.round(theo)+')" style="margin-top:6px;display:block;padding:7px 12px;border-radius:9px;border:1px solid var(--sep);background:var(--bg3);color:var(--t1);font-size:12.5px;font-weight:700;font-family:var(--font);cursor:pointer;">Mettre '+Math.round(theo)+' kcal</button>');
  montrer();
}
function _efCoherence(){ _coherenceKcal('ef','_efCorrigerKcal'); }
function _efCorrigerKcal(v){
  if(_n2VerrouEcran('ef')) return;   // 🔒 NUT-VERROU-01 : idem, dans la modification
  const el=document.getElementById('ef-kcal'); if(el)el.value=v;
  if(_efRef)_efRef.base.kcal=v;            // la référence suit, sinon un rescale la ferait revenir
  /* 🥗 V2 (jalon 4) — la jumelle de `_afCorrigerKcal` (R8) : sur une fiche, « Mettre X kcal » est une CORRECTION gardée
     et tracée (CR-2) — sinon l'écran montrerait X et la ligne enregistrerait le calcul. Sans fiche, c'est une retouche. */
  if(el) _efSaisieValeur(el); else _efCoherence();
}
/* ⛔⛔ ET EN DIRECT À LA SAISIE (ft-v972) — Michel : *« et en direct, pas au moment de
   l'enregistrer »*. Attraper le chiffre pendant qu'il est encore sous les yeux vaut mieux que de
   le retrouver le lendemain : sa journée était déjà faussée de 1 000 kcal quand il l'a vu. */
function _afCoherence(){ _coherenceKcal('af','_afCorrigerKcal'); }

/* ⚖️ LA QUANTITÉ À L'AJOUT, PAS SEULEMENT À LA MODIFICATION (23/08/2026, ft-v975)
   Michel, devant une huile d'olive estimée par l'IA : *« je ne peux pas mettre de poids »*.

   ⛔⛔ ET C'EST EXACTEMENT LE MOTIF DE ft-v973 : le mécanisme EXISTAIT, posé d'un seul côté.
   ft-v972 a donné le rescale par proportion à la modale « Modifier l'aliment » ; le formulaire
   d'AJOUT, lui, n'a de champ « Quantité » que si un `per100` est connu (scan, CIQUAL, recherche).
   Une phrase estimée par l'IA n'en a pas — donc aucun réglage, et 4 chiffres à recalculer à la
   main. *Une correction faite d'un côté et pas de l'autre est un oubli, pas un arbitrage* (R8).

   👉 TROIS SOURCES POUR LA RÉFÉRENCE, DE LA PLUS SÛRE À LA MOINS SÛRE :
     ① `per100` connu → grammes absolus (`af-bc-row`, ft-v965/966, inchangé) ;
     ② ⭐ LE POIDS QUE L'IA A SUPPOSÉ (`g`, ft-v975) — le modèle choisissait une portion en
        SILENCE ; il l'annonce désormais, et une estimation aveugle devient une estimation
        ANCRÉE. C'est ça qui rend la case « poids » possible sur une phrase libre ;
     ③ le nombre écrit dans la phrase (« 20 g d'huile d'olive »).
   ⛔ ET SANS AUCUN ANCRAGE, on n'invente pas un poids : des **portions** (½ · 1½ · ×2 · ×3),
   vraies quelle que soit la portion de départ. *Un « ×2 » est juste ; un « 60 g » deviné est faux.*

   ⚠️ LE POIDS DE L'IA RESTE UNE ESTIMATION, ET C'EST ÉCRIT À L'ÉCRAN (R32/R29) : on ne le
   présente pas comme une mesure, on dit d'où il vient. La personne le corrige, tout suit. */
let _afRef=null;          // {base:{kcal,prot,carbs,fat}, q, u, src}
function _afPropSetBase(){
  /* 🥗 V2 : un champ vide est INCONNU, pas 0 (il n'entre pas dans la référence). */
  return _n2LireChamps('af');
}
/* ⛔ On repart TOUJOURS de `base`, jamais des champs affichés — sinon deux réglages successifs
   s'empileraient, et l'erreur grandirait à chaque frappe (même piège qu'en ft-v972). */
function _afProp(f){
  if(!_afRef || _afRef.fige) return;   // 🥗⛔ une reprise figée n'est jamais recalculée (voir `_afApplyProp`)
  /* 🥗 V2 (jalon 4) — LE MOTEUR CALCULE, PAS CETTE FONCTION.
     · ancrée en g ou en ml : `f` fois la référence, par `_qtyRescale` (donc par le moteur) ;
     · en portions : ⛔ D-099 — sans le poids d'UNE portion il n'y a pas de quantité : les valeurs restent
       celles d'une portion, telles qu'écrites (rien n'est multiplié), et l'écran demande le poids. */
  if((_afRef.u==='g' || _afRef.u==='ml') && _afRef.q>0){ _qtyRescale('af', _afRef.base, _afRef.q, String(f*_afRef.q), _afRef.u); return; }
  _n2Portion('af', _afRef.base, f, _afPortionLabel, _afPortionPoids);
}
function _afApplyProp(){
  /* 🥗⛔ V2 (D-101 ③ ⑧) — UNE REPRISE FIGÉE N'EST JAMAIS RECALCULÉE, quel que soit le chemin : son couple valeurs /
     quantité n'est pas vérifiable (M6). Son champ ne fait que POSER la quantité (`_afPropPoserFige`). */
  if(!_afRef || _afRef.fige) return;
  _qtyRescale('af', _afRef.base, _afRef.q, (document.getElementById('af-prop')||{}).value);
}

/* 🍽️ ft-v1183 — LE CHOIX SE RETIENT **ET SE VOIT**. Deux moitiés, et la seconde n'est pas
   décorative : sans surbrillance, la personne enregistre « 2 portions » sans qu'aucun écran ne
   le lui confirme — *un choix invisible est un choix qu'on ne peut pas vérifier* (R24).
   ⛔ `_afMajAncre()` est appelée SANS `srcChange` : elle redessine, elle ne relit pas l'écran —
   sinon `base` deviendrait les valeurs déjà multipliées et l'erreur se figerait (ft-v1061). */
/* 🏷️ ft-v1186 — les mots qui reviennent, pour ne pas taper au clavier à chaque repas.
   ⛔ La liste est volontairement COURTE : au-delà, la rangée passe sur trois lignes et pousse
   les valeurs hors de l'écran — le défaut exact de ft-v1182. Le champ libre couvre le reste. */
const _AF_PORTION_MOTS=['steak','part','tranche','yaourt','dose','sachet','bol','assiette'];

/* Une puce : geste unique, donc on peut redessiner (il faut l'allumer). */
function _afPortionNom(m){
  const v=String(m||'').trim().slice(0,24);
  _afPortionLabel = (_afPortionLabel.toLowerCase()===v.toLowerCase()) ? '' : v;   // re-taper la puce active la retire
  _afPortionPose=true;                 // nommer une portion, c'est en choisir une (jumeau du multiplicateur)
  if(typeof _afMajAncre==='function') _afMajAncre();
  _afProp(_afPortions>0?_afPortions:1);
}
/* ⌨️⛔⛔ LA FRAPPE NE REDESSINE JAMAIS LE BLOC — leçon de ft-v1159, écrite deux fois dans ce
   fichier : reconstruire le bloc pendant qu'on tape dedans DÉTRUIT le champ au premier
   caractère. On écrit la variable, et on ne rafraîchit que la ligne de définition. */
function _afMajDefPortion(){
  const el=document.getElementById('af-pdef');
  if(el && _afRef && _afRef.base) el.innerHTML=_portionDefTexte(_afRef.base,_afPortions,_afPortionLabel,_afPortionPoids);
}
function _afPortionNomSaisi(){
  _afPortionLabel=String((document.getElementById('af-pnom')||{}).value||'').trim().slice(0,24);
  if(_afPortionLabel) _afPortionPose=true;
  _afMajDefPortion();
}
/* ⚖️⛔⛔ LE POIDS D'UNE PORTION NE RESCALE RIEN, ET C'EST TOUTE LA DIFFÉRENCE AVEC `af-poids`.
   Savoir qu'un steak pèse 125 g ne change pas ce qu'on a mangé : deux steaks restent deux
   steaks, et les 4 valeurs à l'écran ne bougent pas. Ce poids n'est qu'un **pont vers la
   masse** — il permet d'afficher « 250 g en tout » et de calculer un pour-100 g.
   ⛔ Et il ne bascule PAS l'unité : `_afUnite` reste 'portion' (demande n°2 de Michel, mot pour
   mot). Un témoin le fige. */
function _afPortionPoidsSaisi(){
  const v=numFR((document.getElementById('af-ppoids')||{}).value);
  _afPortionPoids=(v>0 && v<10000)?v:0;
  if(_afPortionPoids>0) _afPortionPose=true;
  _afMajDefPortion();
  /* 🥗 D-099 : sans poids, « ×2 » ne multipliait rien ; le poids connu, le moteur calcule. ⛔ Pas de redessin
     (la frappe ne reconstruit jamais le bloc, ft-v1159) : seules les 4 valeurs changent. */
  if(_afRef && _afUnite==='portion') _afProp(_afPortions>0?_afPortions:1);
}
function _afApplyPortion(x){
  _afPortions=(+x>0)?+x:1;
  _afPortionPose=true;   // ⭐ SEUL un clic sur un bouton peut l'affirmer (jumeau de `_afPoidsPose`)
  if(typeof _afMajAncre==='function') _afMajAncre();
  _afProp(_afPortions);
}
/* 🍽️ Reprise d'une ligne DÉJÀ notée en portions (ft-v1183). L'entrée porte les TOTAUX et `q` ;
   la référence d'une portion est donc `totaux ÷ q` — on ne l'invente pas, on la retrouve.
   ⭐ R13 : aucun état d'écran nouveau. On repose le bloc portions existant, avec le bon
   multiplicateur allumé, et `_afProp` remet à l'écran exactement les totaux d'origine. */
function _afReprendrePortions(n){
  const q=(+n>0)?+n:1;
  if(!_afRef||!_afRef.base) return;
  _afUnite='portion'; _afPoidsDeclare=0;   // ⛔ l'onglet doit être celui qu'on va dessiner
  const b=_afRef.base;
  _afRef.base={kcal:(+b.kcal||0)/q, prot:(+b.prot||0)/q, carbs:(+b.carbs||0)/q, fat:(+b.fat||0)/q};
  _afRef.q=1; _afRef.u=''; _afRef.src='portion';
  _afApplyPortion(q);
}
/* ⚖️ LE CHOIX DE L'UNITÉ (ft-v1051) — Michel, capture à l'appui : *« toujours ce problème de
   quantité, il faut que je puisse mettre les grammes »*, puis la précision qui a décidé de la
   forme : *« je ne prends pas toujours le même poids… tu prends la ratatouille, il y a
   différentes boîtes de différent poids »*.

   ⛔⛔ CE QUI BLOQUAIT N'ÉTAIT PAS UN MANQUE DE MÉCANISME, C'ÉTAIT UN REFUS. `_afMajAncre`
   IMPOSAIT l'un ou l'autre : champ en grammes si un poids était connu (phrase ou IA), portions
   sinon, avec un message de cul-de-sac — *« on ne peut pas inventer un poids »*. C'est vrai, et
   c'est à côté de la question : **l'app** ne peut pas l'inventer, **la personne** le connaît.
   *Il fallait le lui DEMANDER, pas refuser* (R29 : quand l'app ne sait pas, elle montre ce
   qu'elle a et laisse trancher).

   ⭐⭐ ET RIEN N'EST RÉINVENTÉ (R13) : le bloc « portion » posait DÉJÀ `_afRef={q:1}`, donc un
   « ×2 » est déjà un rescale de facteur 2/1. Grammes et portions sont **le même calcul avec une
   référence différente** — l'unité n'est qu'une étiquette. Un seul champ, un seul propriétaire
   de la quantité (R2) : on n'affiche jamais deux réglages concurrents.

   ⛔ CE QUI EST RETENU EST LE POUR-100 g, JAMAIS LA QUANTITÉ. 100 g de ratatouille est stable ;
   la boîte, non. Retenir « 250 g » comme si c'était l'aliment ferait re-servir la boîte d'hier. */
let _afUnite='g';              // 'g' | 'ml' | 'portion' — 🥗 D-099 (Michel, 22/10) : les grammes et les ml d'abord ; la portion, secondaire
let _afPoidsDeclare=0;         // le poids qu'elle a indiqué pour la portion affichée (g)
/* ⚖️⛔⛔ ft-v1172 — « UNE QUANTITÉ RÉELLE A-T-ELLE DÉJÀ ÉTÉ POSÉE POUR CET ALIMENT ? »
   Ce booléen départage DEUX cas que rien d'autre ne distingue, et le banc d'essai me l'a appris
   en refusant mon premier correctif :
     ⓐ **ft-v1061 (sa capture d'étiquette)** — une référence en GRAMMES existe (30 g → 117 kcal).
        L'écran montre alors les valeurs d'une AUTRE quantité (40 g → 156). Les reprendre comme
        nouvelle référence désappaire `base` et `q`, et 40 g finit par afficher 208 kcal.
     ⓑ **ft-v1172 (son enregistrement d'écran)** — aucune quantité n'a jamais été posée, la
        personne a seulement tapé `×2`. Les valeurs affichées sont **la seule expression** de ce
        qu'elle a mangé : les jeter, c'est jeter son choix.
   👉 ***On ne relit l'écran QUE tant qu'aucun poids réel n'a été posé.*** Dès qu'il y en a un,
   ft-v1061 reprend la main et la référence est préservée. *Le geste est le même, la question
   n'est pas « qu'a-t-elle touché ? » mais « l'app sait-elle déjà combien ça pèse ? »* */
let _afPoidsPose=false;
/* 🏷️⛔⛔ ft-v1180 — À QUEL ALIMENT CETTE QUANTITÉ APPARTIENT-ELLE ?
   `_afOublierAliment` couvre les dix portes où l'on SÉLECTIONNE un autre aliment. Il reste un
   chemin qu'aucune porte ne franchit, et il a été mesuré : **on efface le nom et on tape un
   aliment neuf entièrement à la main**. Aucune fonction n'est appelée, aucun scan, aucune
   reprise — et les 380 g de la ratatouille d'avant restaient dans `_afPoidsDeclare`. L'omelette
   partait en `q:380` avec un pour-100 g de 92 inventé.
   👉 On retient donc le NOM auquel la quantité se rapporte. C'est la forme la plus simple du
   jeton de révision demandé par le contre-audit : *une quantité liée à l'aliment A ne peut pas
   servir à l'aliment B.*
   ⚠️ LE COÛT EST ASSUMÉ, et c'est R29 : corriger une faute de frappe dans le nom après avoir
   déclaré un poids fera perdre ce poids. **Le retaper coûte trois secondes et ça se VOIT** ;
   garder une quantité qui ne décrit plus rien fabrique un pour-100 g faux, définitif, et
   silencieux. *Entre une gêne visible et une donnée fausse invisible, on choisit la gêne.* */
let _afQtyNom='';              // le nom de l'aliment auquel _afPoidsDeclare se rapporte
/* ⚖️⛔⛔ ft-v1181 — I4 : LA QUANTITÉ AFFICHÉE N'AVAIT AUCUN PROPRIÉTAIRE DANS L'ÉTAT.
   ⭐⭐ ET C'EST LE MIROIR EXACT DE ft-v1180 : là, le DOM se souvenait TROP (la quantité d'un
   aliment traversait jusqu'au suivant) ; ici il se souvient TROP PEU — il est la **seule**
   mémoire de la quantité affichée, et le simple fait de redessiner le bloc la détruit.
   *Même racine, deux symptômes opposés : la quantité affichée n'appartenait à personne.*

   ⛔ MESURÉ, geste par geste, avant d'écrire une ligne (l'étiquette d'isolat de Michel) :
     · on déclare 30 g  → `_afRef={base:117, q:30}`, champ `af-prop` = 30, écran 117
     · on tape 40       → `_afRef` NE BOUGE PAS (c'est l'invariant), champ = 40, écran **156**
     · 🍽️ portions      → `_afRef={base:117, q:1, u:''}` — **le `q:30` est jeté**
     · ⚖️ grammes       → champ `af-prop` **détruit**, `af-poids` vide, écran resté à 156
   👉 L'app affiche alors 156 kcal en n'ayant plus aucune idée de ce que ça pèse. Taper 110 g
   ensuite appariait 274 kcal à 110 g — le cas exact du journal de test.

   ⭐ CE QUI SURVIT ICI EST LE **COUPLE ENTIER**, pas `_afPoidsDeclare` : `base` ET `q` ensemble,
   plus la quantité affichée. C'est la consigne de Michel mot pour mot, et c'est ce qui rend le
   retour sûr — on ne recalcule rien, on **remet ce qui était là**.
   ⛔⛔ ET C'EST LA DIFFÉRENCE AVEC MON CORRECTIF D'HIER, QUE LE BANC AVAIT REFUSÉ : il ne
   restituait que `_afPoidsDeclare` (30), donc l'écran repassait à 30 g / 117 kcal et **le 40
   qu'elle venait de taper disparaissait**. *Réparer la donnée en cassant l'écran n'est pas un
   correctif, c'est un échange.* Ici l'écran est rendu **identique à ce qu'il était**.
   ⛔ `nom` est le même garde-fou qu'en ft-v1180 : une quantité mise de côté ne peut jamais
   revenir sur un AUTRE aliment. */
let _afQtyMemo=null;
/* 🍽️⛔⛔ ft-v1183 — LE MULTIPLICATEUR DE PORTIONS N'AVAIT AUCUN PROPRIÉTAIRE, ET C'EST TOUT LE BUG.
   Mesuré avant d'écrire une ligne : on saisit 300 kcal, on tape « ×2 », l'écran affiche bien 600 —
   et `_afApplyPortion` ne faisait QUE réécrire les 4 champs (`_afProp(x)`). `_afRef` restait
   `{base:300, q:1, u:''}`, `_provFood` n'a aucune branche pour `u===''`, et la ligne partait en
   **`q:null, u:null, per100:null`** avec 600 kcal. 👉 ***« 2 portions de 300 » se fossilisait en
   « 1 portion de 600 »*** — et plus rien ne pouvait la redimensionner.
   ⭐ EN GRAMMES, LA QUANTITÉ AFFICHÉE VIT DANS LE CHAMP `af-prop` ; EN PORTIONS, ELLE NE VIVAIT
   NULLE PART. Cette variable est son exacte jumelle (R2 : un propriétaire, un seul).
   ⛔ Elle se remet à 1 partout où l'écran redevient la référence — voir `_afMajAncre`. */
let _afPortions=1;
/* ⛔⛔⛔ ET LE DRAPEAU QUI VA AVEC — LA PASSE COMPLÈTE L'A EXIGÉ, PAS MOI.
   Mon premier correctif écrivait `q:1, u:'portion'` dès que le bloc portions était affiché.
   Le bloc CCLXXX était à 14/14 ; la passe complète a rendu **7 ROUGES** — ft-v1177, ft-v1179 et
   ft-v1180, tous des témoins qui disent *« on n'invente pas une quantité qu'elle n'a jamais
   eue »*, tous avec le même message : `q=1 u=portion` au lieu de `q=null`.
   👉 `_afPortions` vaut 1 par défaut : ***« jamais touché » et « ×1 choisi » étaient
   indiscernables***. Le bloc portions est l'état PAR DÉFAUT de l'écran — l'afficher ne prouve
   aucun choix. Écrire une unité que la personne n'a pas choisie, c'est exactement le reproche
   que je me faisais à moi-même deux fonctions plus haut, pour l'onglet grammes (R29).
   ⭐ R13 — le mécanisme existait : c'est `_afPoidsPose`, mot pour mot, pour les portions.
   ⛔ Ce n'est PAS un témoin qu'on desserre : c'est mon code qui était trop large. */
let _afPortionPose=false;
/* 🏷️⚖️ ft-v1186 — LA DÉFINITION D'UNE PORTION : SON NOM ET CE QU'ELLE PÈSE.
   Michel : *« je veux pouvoir savoir si la portion représente 1 steak, 1 yaourt, 1 dose… »* —
   *« 1 portion = 300 kcal, poids inconnu » ne suffit pas.* Il a raison, et **mon refus était mal
   fondé** : j'avais écrit que l'état « portion dont on connaît le poids » n'existe pas, ce qui
   était vrai du **comportement actuel** et faux du **besoin**. *Une mesure de ce que l'app FAIT
   ne justifie jamais un refus de ce qu'elle DOIT faire.*

   ⛔⛔⛔ `_afPortionPoids` N'EST **PAS** `_afPoidsDeclare`, ET LES CONFONDRE SERAIT LE BUG :
     · `_afPoidsDeclare` = **le poids de CE QUI EST AFFICHÉ** (le total) → onglet ⚖️ grammes ;
     · `_afPortionPoids` = **le poids d'UNE portion** → onglet 🍽️ portions.
   Deux notions, deux nombres, **jamais la même variable** — consigne écrite de Michel, et c'est
   la famille « deux sources qui se contredisent » de `BUGS.md`. La masse totale (`q × poids`)
   est **DÉRIVÉE**, jamais stockée : deux copies finiraient par ne plus dire pareil (R2). */
let _afPortionLabel='', _afPortionPoids=0;
function _afResetUnite(){ _afPropPose=false; _afPropOrigine='tapee'; _afUnite='g'; _afPoidsDeclare=0; _afPoidsPose=false; _afQtyNom=''; _afQtyMemo=null; _afPortions=1; _afPortionPose=false; _afPortionLabel=''; _afPortionPoids=0; }
/* Le nom courant, tel qu'il est A L'ÉCRAN — c'est lui l'identité de l'aliment affiché. */
function _afNomCourant(){ return String((document.getElementById('af-desc')||{}).value||'').trim(); }
function _afSetUnite(u){
  if(u===_afUnite) return;
  /* ⚖️ ft-v1181 — ON MET DE CÔTÉ AVANT DE CHANGER : le couple `base`/`q` tel qu'il est
     APPARIÉ à cet instant, plus la quantité réellement affichée dans le champ. Lire après
     l'affectation ci-dessous rendrait l'état de l'unité qu'on REJOINT (erreur commise hier,
     puis mesurée). */
  if((_afUnite==='g'||_afUnite==='ml') && _afPoidsDeclare>0 && _afRef && _afRef.base){
    const b=_afRef.base, qa=numFR((document.getElementById('af-prop')||{}).value);
    _afQtyMemo={ base:{kcal:b.kcal,prot:b.prot,carbs:b.carbs,fat:b.fat},
                 q:_afRef.q, u:_afRef.u||'g', src:_afRef.src||'que tu as indiqué',
                 qAff:(qa>0?qa:_afRef.q), nom:_afNomCourant() };
  }
  const _uAvant=_afUnite;
  _afUnite=(u==='g'||u==='ml')?u:'portion';   // 🥗 D-099 : g, ml, ou portions
  /* 🥗⛔ V2 (jalon 4) — LE POIDS D'UNE PORTION DÉCRIT « 1 PORTION » TELLE QU'ELLE ÉTAIT. En revenant aux portions, ce
     qu'on affiche comme « 1 portion » est la référence du moment (l'écran, ou les grammes posés) : l'ancien poids ne s'y
     colle PAS en silence, il est redemandé. Mesuré le 22/10 : dose 30 g ×2 → grammes (60 g) → retour → ×1 enregistrait
     « 1 dose (30 g) = 312 kcal », soit 173 g de protéines pour 100 g — sans un mot. */
  if(_afUnite==='portion' && _uAvant!=='portion') _afPortionPoids=0;
  /* ⛔ ON NE RESCALE RIEN EN CHANGEANT D'UNITÉ. Basculer de « portion » à « g » ne change pas
     ce qu'on a mangé — ça change la façon de le COMPTER. Les 4 valeurs affichées deviennent la
     nouvelle référence, quelle qu'elle soit.

     ⛔⛔ ft-v1172 — ET CETTE DERNIÈRE PHRASE ÉTAIT UNE INTENTION, PAS DU CODE. L'appel partait
     SANS `srcChange`, donc `_afMajAncre` préservait `_afRef.base` : les valeurs affichées étaient
     précisément celles que le commentaire promettait de reprendre, et c'est l'ANCIENNE référence
     qui gagnait. *Le commentaire disait vrai, le code ne le faisait pas.*
     ⭐⭐ MESURÉ SUR L'ENREGISTREMENT D'ÉCRAN DE MICHEL, image par image : un `×2` (312 kcal),
     un passage en grammes, « 100 » tapé — et l'app réaffiche **156**, *juste après avoir écrit
     « ✅ 100 g — les 4 valeurs ci-dessous correspondent à ce poids »*. Son choix de portions
     était jeté, et le nombre à l'écran ne bougeait pas : rien ne disait ce qui venait d'arriver.
     👉 CHANGER D'UNITÉ **EST** UN CHANGEMENT DE SOURCE — il n'avait jamais été classé comme tel.
     Le motif existait déjà à côté : `af-kcal` passe `true` depuis toujours (index.html).

     ⛔⛔ ET LE `!_afPoidsPose` N'EST PAS UNE PRÉCAUTION, C'EST LE BANC D'ESSAI QUI L'A IMPOSÉ.
     Mon premier correctif passait `true` sans condition — et il **rouvrait le bug de ft-v1061** :
     trois témoins de son ancienne capture d'étiquette sont repassés au rouge, dont *« 40 g redonne
     156 / 35, plus jamais les 208 / 47 »*. Voir `_afPoidsPose` pour les deux cas et leur
     départage. *Un correctif qui répare le cas qu'on regarde en cassant celui d'à côté n'est pas
     un correctif : c'est un échange.* */
  /* ⚖️⛔⛔ ft-v1180 — TROU CONNU, MESURÉ, VOLONTAIREMENT LAISSÉ OUVERT : un aller-retour
     d'onglet JETTE une déclaration de poids. On déclare 110 g à la main, on regarde l'onglet
     portions, on revient sur grammes — et `_afRef` passe de `{q:110,u:'g'}` à `{q:1,u:''}`.
     C'est l'invariant I4 du contre-audit, et il n'est PAS réparé ici.

     ⛔⛔ POURQUOI : j'avais écrit la restitution (remettre de côté le poids posé, le rendre au
     retour), et la PASSE COMPLÈTE l'a refusée — bloc CLXVIII, celui de ft-v1061. Mesuré sur les
     deux arbres, au même instant du même geste (déclarer 30 g, taper 40 dans la quantité,
     aller-retour d'onglet) :
       · sans restitution : l'écran garde 156/35 (les valeurs de 40 g) et PERD son ancre → `{q:1}`
       · avec restitution : l'ancre survit → `{q:30}`… mais l'écran repasse à 30 g / 117 kcal,
         c'est-à-dire que **son 40 disparaît tout seul**.
     👉 *Les deux versions font changer un chiffre sans que rien ne l'explique* — la seconde
     répare la donnée en cassant l'écran, exactement le reproche de ft-v1173. **Ce n'est pas un
     correctif, c'est un échange**, et un échange ne se livre pas sous couvert de P0.

     ⚠️ ET MA JUSTIFICATION ÉCRITE ÉTAIT FAUSSE, la mesure l'a dit : j'affirmais que
     `_afMajAncre` recale `_afPoidsDeclare` sur le champ, donc qu'on mémoriserait 40. Sondé :
     il reste à **30** après avoir tapé 40. La bonne restitution ne porte donc pas sur le poids
     déclaré mais sur la QUANTITÉ AFFICHÉE — ce qui touche au couple `base`/`q` que ft-v1061
     protège, et se décide avec une mesure des deux bouts, pas dans la foulée d'un P0.
     👉 Le trou est écrit dans `docs/JOURNAL-DE-TEST.md` avec sa sonde. */
  _afPoidsDeclare=0;
  /* ⚖️ ft-v1181 — ON REVIENT EN GRAMMES SUR LE MÊME ALIMENT → on remet ce qui était là.
     ⛔ `nom` d'abord : sans lui, la quantité d'un aliment reviendrait sur un autre — c'est
     exactement le défaut que ft-v1180 vient de fermer, et on ne le rouvre pas par la fenêtre. */
  const memo=((_afUnite==='g'||_afUnite==='ml') && _afQtyMemo && _afQtyMemo.q>0 && (_afQtyMemo.u||'g')===_afUnite
              && _afQtyMemo.nom===_afNomCourant()) ? _afQtyMemo : null;
  if(memo) _afPoidsDeclare=memo.q;      // pour que `_afMajAncre` redessine le bloc ANCRÉ
  _afMajAncre(!_afPoidsPose);
  if(memo){
    /* ⛔⛔ LE COUPLE EST REMIS TEL QUEL, PAS RECALCULÉ. `_afMajAncre` vient de le reconstruire
       à partir de l'écran (et pour un poids HÉRITÉ, `srcChange` valait `true`, donc `base` a été
       relue sur des valeurs peut-être déjà rescalées). On écrase par le couple mis de côté, qui
       est le seul dont on sache qu'il était apparié. */
    const m=memo.base;
    _afRef={base:{kcal:m.kcal,prot:m.prot,carbs:m.carbs,fat:m.fat}, q:memo.q, u:memo.u, src:memo.src};
    /* ⭐ ET L'ÉCRAN REDEVIENT CE QU'IL ÉTAIT : la quantité affichée, puis le rescale qui va avec.
       `_afApplyProp` divise par `_afRef.q` — le couple qu'on vient de remettre — donc il ne peut
       pas se désapparier. Sans ces deux lignes, on afficherait la référence (30 g) à la place de
       ce qu'elle avait tapé (40 g) : le correctif refusé hier. */
    const champ=document.getElementById('af-prop');
    if(champ && memo.qAff>0){ champ.value=memo.qAff; _afApplyProp(); }
  }
}
function _afDeclarePoids(){
  /* ⛔⛔ ft-v1159 — NE REDESSINE PLUS RIEN (jumelle de `_efDeclarePoids`). `_afMajAncre()`
     reconstruit le bloc et remplace le champ : appelée à chaque frappe, elle le détruirait au
     premier chiffre. Elle enregistre, elle DIT, et le rendu attend le `blur`. */
  const v=numFR((document.getElementById('af-poids')||{}).value);
  const aide=document.getElementById('af-poids-aide');
  if(!(v>0)){ _afPoidsDeclare=0; if(aide) aide.innerHTML=_AIDE_POIDS_AF; return; }
  _afPoidsDeclare=v;
  _afPoidsPose=true;   // ⚖️ ft-v1172 — à partir d'ici, la référence ne se relit plus à l'écran (ft-v1061)
  _afPropPose=true; _afPropOrigine='tapee';   // 🥗 V2 : un poids TAPÉ est une quantité réellement choisie
  _afQtyNom=_afNomCourant();   // 🏷️ ft-v1180 : ce poids decrit l'aliment nomme a l'ecran
  if(aide) aide.innerHTML=_aidePoidsPose(v);
}
function _afPropCacher(){
  _afRef=null;
  /* ⛔ L'UNITÉ SE REMET À ZÉRO AVEC LE BLOC (ft-v1051), sinon l'aliment SUIVANT hérite du
     choix du précédent — et pire, de son poids déclaré. *Un réglage qui survit à son sujet est
     pire qu'un réglage absent : il a l'air d'un fait.* (La même leçon que le poids de l'IA
     périmé, quelques lignes plus haut.) */
  if(typeof _afResetUnite==='function')_afResetUnite();
  const el=document.getElementById('af-prop-row');
  if(el){el.style.display='none';el.innerHTML='';}
}
/* 🧹⛔⛔ ft-v1180 — « ON CHANGE D'ALIMENT » EST UN GESTE, ET IL N'AVAIT AUCUN PROPRIÉTAIRE.
   Contre-audit externe, puis SIX cas remesurés ici dans un vrai navigateur. Point de départ
   commun : on reprend une ratatouille (380 g / 274 kcal, sans pour-100 g) depuis « Mes
   aliments », puis — SANS fermer l'écran — on touche un autre aliment :
     · un poulet SANS quantité repartait en `q:380`, avec un pour-100 g de 53 inventé ;
     · un steak AVEC sa propre quantité (150 g) se la faisait écraser par les 380 ;
     · une omelette tapée ENTIÈREMENT à la main héritait aussi des 380 ;
     · un poids DÉCLARÉ à la main (150 g) fuyait sur la boîte scannée juste après ;
     · et un calibrage d'étiquette laissait les DEUX blocs Quantité affichés ensemble.

   ⛔⛔ LA CAUSE TIENT EN DEUX LIGNES, ET AUCUNE N'EST UN CALCUL FAUX :
     ① `quickFillFood` pose `_afPoidsDeclare = it.q` quand l'aliment a une quantité — et n'a
        AUCUN `else` pour l'effacer quand il n'en a pas ;
     ② `_afMajAncre` relit ensuite la quantité **dans le champ du DOM** (`af-prop`), qui porte
        encore le nombre de l'aliment PRÉCÉDENT — et l'écrase même sur celle du nouveau.
   👉 *Le DOM servait de mémoire entre deux aliments.* Un champ qui affiche « 380 » ne veut pas
   dire « le nouvel aliment pèse 380 » : il veut dire « je n'ai pas été effacé ».

   ⭐⭐ ET LE MÉCANISME DE REMISE À ZÉRO EXISTAIT DÉJÀ — c'est `_afPropCacher` juste au-dessus,
   que `openAddFood` appelle depuis toujours. Il vide `_afRef`, l'unité, le poids déclaré, le
   drapeau, ET le contenu du bloc (donc le champ que `_afMajAncre` relisait). *Il n'était
   simplement jamais appelé quand on change d'aliment SANS changer d'écran.* On n'écrit donc pas
   un second mécanisme (R2/R13) : on lui ajoute la moitié pour-100 g et on lui donne un nom.

   ⛔ CE QUE CETTE FONCTION NE FAIT PAS, ET C'EST VOULU : elle n'efface ni le nom, ni les 4
   macros, ni la provenance. Chaque chemin les réécrit lui-même juste après, et les effacer ici
   ferait clignoter l'écran pour rien. *Elle oublie ce qui DÉCRIT une quantité, pas ce que la
   personne est en train de voir.*

   ⚠️ ORDRE OBLIGATOIRE — RESET puis HYDRATATION. Elle s'appelle AVANT que le nouvel aliment
   pose son `_bcNutr` : `_offRemplirFormulaire` LIT `_bcNutr` (elle affiche son nom), donc
   l'appeler depuis l'intérieur détruirait ce que l'appelant vient d'écrire. */
function _afOublierAliment(opts){
  /* ⛔ La moitié « pour-100 g » : le bloc et sa valeur ne décrivent plus rien. */
  _bcNutr=null;
  /* ⛔ ET LE VERDICT MEURT AVEC L'ALIMENT (R15, ft-v1232) : sans cette ligne, l'incohérence
     du repas décrit PRÉCÉDENT s'enregistrerait sur le suivant — le défaut exact de ft-v1180,
     transposé à la trace de fiabilité. *Tout chemin de fermeture pose son marqueur.* */
  try{ _afFiab=null; }catch(e){}
  const bc=document.getElementById('af-bc-row'); if(bc) bc.style.display='none';
  /* ⚖️⛔ ET LE GESTE MEURT AVEC L'ALIMENT (10/09/2026) — un clic fait sur le produit PRÉCÉDENT ne
     vaut pas choix sur celui-ci. Sans cette ligne, scanner A, cliquer sa pastille, puis scanner B
     ferait enregistrer B avec une quantité que personne n'a choisie POUR B : le défaut exact de
     ft-v1180, transposé au drapeau. ⭐ Posé ICI, donc sur les 13 portes d'un coup (R2). */
  try{ _bcQtyPose=false; }catch(e){}
  /* ⚖️ ft-v1191 — ET LA CATÉGORIE MEURT AVEC L'ALIMENT (R15) : sans cette ligne, la catégorie
     « plat cuisiné » du produit précédent ferait taire l'avertissement du paquet de pâtes
     suivant. C'est le défaut exact que cette fonction existe pour empêcher. */
  try{ _bcCategories=''; }catch(e){}
  /* 📦⛔⛔ LE POIDS DU PAQUET SE REND AUSSI (11/09/2026, phase 0a) — MESURÉ, PAS SUPPOSÉ.
     Sonde `tools/sonde_fuites_nutrition.js`, rejouable : on scanne une boîte de **410 g**, puis
     on reprend un « Yaourt nature » par « Mes aliments » **sans fermer l'écran** — et la pastille
     **« 📦 410 g (le paquet entier) »** est TOUJOURS là, sur le yaourt, avec `_bcPaquetG` à 410.
     ⛔ Deux raisons se cumulaient : `_bcPaquetG` n'était nettoyé que dans `openAddFood` (donc
     jamais ENTRE deux aliments d'une même ouverture), et la pastille n'est repeinte que par
     `_offRemplirFormulaire` — donc les trois portes qui ne passent pas par le hub (photo
     d'étiquette, « Mes aliments », reprise du journal) la laissaient telle quelle à l'écran.
     👉 ***C'est exactement le défaut `_bcCategories` de ft-v1191, sur une autre variable*** — et
     c'est la raison d'être de cette fonction (R15) : *tout ce qui décrit l'aliment affiché doit
     mourir avec lui*. Posé ICI, donc sur les 13 portes d'un coup (R2), pas porte par porte.
     ⚠️ `_bcProposerPaquet()` est appelée juste après : sans elle la variable serait propre et
     **l'écran mentirait encore** — c'est le bouton qu'on voit, pas la variable. */
  /* ⛔⛔ « OUBLIER L'ALIMENT » ET « REMETTRE L'ÉCRAN À PLAT POUR LE MÊME ALIMENT » SONT DEUX
     GESTES DIFFÉRENTS — et il a fallu trois tours de mesure pour le voir (11/09/2026).
     Sur les 13 appelants, DEUX poursuivent le produit courant au lieu d'en changer :
     `_bcSansValeurs` (la fiche est trouvée mais VIDE, on part au calibrage) et `_calAppliquer`
     (on calibre CE produit-là). Effacer leur poids de paquet fait perdre le « 250 g » de la
     ratatouille — le défaut exact que ft-v1174 avait corrigé, et que deux témoins protègent.
     ⚠️ MA PREMIÈRE RÉPONSE ÉTAIT DE RECOPIER « on prend, on oublie, on repose » CHEZ CHAQUE
     APPELANT. Posée deux fois, elle a raté la troisième porte et le témoin est resté rouge.
     👉 *Un patron qu'on recopie à chaque porte EST la duplication que cette étape supprime
     ailleurs.* Un paramètre nommé, sur le propriétaire unique, dit la distinction UNE fois. */
  try{ if(!(opts && opts.garderPaquet)){ _bcPaquetG=0; _bcPaquetTxt='';
         if(typeof _bcProposerPaquet==='function') _bcProposerPaquet(); } }catch(e){}
  /* ↩⛔⛔ ET LA PASTILLE « LA DERNIÈRE FOIS » MEURT AUSSI AVEC L'ALIMENT (12/09/2026).
     C'était la JUMELLE EXACTE du poids de paquet juste au-dessus, restée ouverte le jour même
     où on fermait sa sœur : ft-v1193 a donné à cette fonction le rendu de `_bcProposerPaquet`,
     et pas celui de `_bcProposerDerniere`. ***R8, la porte jumelle, à l'intérieur même du
     correctif censé fermer une fuite*** — le motif exact que ce fichier documente depuis
     `_bcCategories` (ft-v1191).
     ⛔ Mesuré à la sonde en ft-v1199, PUIS écrit dans `docs/JOURNAL-DE-TEST.md` sans être
     corrigé, parce qu'une sous-étape d'extraction ne change aucun comportement : reprendre un
     aliment à 150 g, puis en prendre un autre **en portions** sans fermer l'écran, laissait
     « ↩ 150 g (la dernière fois) » affiché **sur le mauvais aliment**.
     ⛔ Deux causes cumulées, les mêmes que pour le paquet : `_bcProposerDerniere(0)` n'était
     appelée que par `openAddFood` (donc à l'OUVERTURE, jamais ENTRE deux aliments) et par le
     hub `_offRemplirFormulaire` ; et le site qui la repose vit DANS un garde
     (`if(P && it.u!=='portion' && …)` où `P = it.per100`), donc un aliment en portions ou sans
     pour-100 g ne le franchit pas et ne touche à rien.

     ⛔⛔ ELLE N'EST PAS SOUS `garderPaquet`, ET C'EST LE POINT DE CONCEPTION — les deux drapeaux
     ne nomment pas la même chose. `garderPaquet` dit *« le poids vient du produit qu'on
     POURSUIT »* : ses 2 appelants (`_bcSansValeurs`, `_calAppliquer`) travaillent sur le produit
     SCANNÉ, dont le paquet vient de ce scan-là. Une pastille « la dernière fois », elle, ne peut
     venir que d'une **reprise antérieure** (`quickFillFood` / `_afSuggPrendreLocale` sont les
     deux seules à la poser) — donc sur ces portes-là c'est forcément un reliquat. *La mettre
     sous le drapeau reproduirait le bug sur les deux portes qu'on croit protéger*, et un témoin
     de source l'interdit.
     ⭐ Et l'appel est sans danger pour ce qui est tapé : à `q<=0`, `_bcProposerDerniere` cache
     seulement, elle ne touche pas au champ — c'est écrit dans son propre corps, et figé par un
     témoin de périmètre. */
  try{ if(typeof _bcProposerDerniere==='function') _bcProposerDerniere(0); }catch(e){}
  const bp=document.getElementById('af-bc-portion');
  if(bp){ bp.style.display='none'; bp.textContent=''; delete bp.dataset.q; }
  /* ⛔ La moitié « portions/grammes » — et c'est elle qui vidait le champ relu par `_afMajAncre`. */
  try{ _afPropCacher(); }catch(e){}
  /* ⛔ Le poids supposé par l'IA appartient à LA PHRASE qui a été estimée. Sur un autre aliment
     il est périmé, et l'écran l'attribuait à la personne (« que tu as indiqué ») — un nombre
     qu'elle n'a jamais tapé pour ce plat-là. `openAddFood` le remettait déjà à zéro ; il
     manquait entre deux aliments. */
  try{ window._afIaGrammes=0; window._afIaDesc=''; }catch(e){}
  /* 🥗 V2 : le calcul, les corrections à la main et « valeurs tapées » appartiennent à l'aliment d'AVANT. */
  _afCalc=null; _afCorr={}; _afValeursTapees=false;
  try{ _n2RechJeton++; }catch(e){}   // NV2-FIAB : la fiche cherchée pour l'aliment d'avant ne s'applique plus
  try{ _afFavSource=null; _afFavMontrer(); }catch(e){}   // NV2-FIAB : le favori repris appartient à l'aliment d'avant
  try{ _afRepriseVide=null; }catch(e){}   // la reprise sans quantité ni valeurs appartient à l'aliment d'avant
  try{ _n2Cand=null; _n2CandRendre(); }catch(e){}   // NIDT : les candidats d'identité appartiennent, eux aussi, à l'aliment d'avant (R15)
  try{ _afMontrerCorr(); _bcMajUnite(); }catch(e){}
  try{ _n2VerrouChamps('af'); }catch(e){}   // NUT-VERROU-01 : l'aliment d'avant n'est plus là, ses champs redeviennent libres
}
/* Décide de la source et (re)construit le bloc. ⚠️ Appelée seulement quand la SOURCE des valeurs
   change — estimation IA, ou sortie d'un champ (`onchange`, donc au blur). Jamais à chaque frappe :
   reconstruire le bloc pendant qu'on tape dedans ferait perdre le curseur. */
/* ⚖️ ft-v1159 — même raison que `_AIDE_POIDS_EF` : une seule copie, écrite au rendu et
   réécrite à la frappe. ⚠️ Le texte diffère de celui de l'édition et c'est VOULU — ici
   l'aliment est DEVANT la personne, là il est déjà noté. */
const _AIDE_POIDS_AF='Combien pèse ce que tu as devant toi ? <b>L\'app ne peut pas le deviner, toi si.</b> Indique-le : les 4 valeurs ci-dessous se calent dessus, et tu pourras ensuite mettre le poids que tu veux.';
function _afMajAncre(srcChange){
  const el=document.getElementById('af-prop-row'); if(!el) return;
  try{ _n2CandRendre(); }catch(e){}   // NIDT : le nom a-t-il changé ? la proposition d'identité tombe avec la reprise
  if(_bcNutr){ _afPropCacher(); return; }          // ① un pour-100 g est connu : `af-bc-row` s'en charge
  /* 🥗 V2 — une REPRISE sans fiche de confiance garde son bloc (la quantité se choisit, rien n'est recalculé) ;
     ⛔ mais si le nom a changé, ce n'est plus le même aliment : la reprise tombe (ft-v1180 appliqué à V2). */
  if(_afRef && _afRef.fige){
    if(String(_afRef.nom||'')===_afNomCourant()){ _afMajFige(); return; }
    _afRef=null; _afResetUnite();
  }
  /* ⛔⛔ ON NE RELIT L'ÉCRAN QUE SI LA SOURCE A CHANGÉ (ft-v1061) — c'est LE correctif.
     L'en-tête juste au-dessus le dit depuis toujours : *« appelée seulement quand la SOURCE des
     valeurs change »*. C'était vrai des intentions, pas du code : la fonction relisait les 4
     champs à CHAQUE appel, y compris quand elle était rappelée pour une simple reconstruction
     (changement d'unité, déclaration de poids). Or après un rescale, ces champs ne portent plus
     `base` — ils portent `base × facteur`. La référence redevenait donc une valeur dérivée
     d'elle-même, et l'erreur se figeait.
     👉 `srcChange` distingue les deux : **vrai** quand les valeurs viennent d'ailleurs (estimation
     IA, reprise d'un aliment, macro corrigée à la main) → on relit ; **faux/absent** quand on ne
     fait que redessiner → `base` est PRÉSERVÉE. */
  const relit=(srcChange||!_afRef||!_afRef.base);
  const base=relit?_afPropSetBase():_afRef.base;
  /* 🍽️⛔⛔ ft-v1183 — QUAND L'ÉCRAN REDEVIENT LA RÉFÉRENCE, LE MULTIPLICATEUR REPART À 1.
     C'est le même invariant que ft-v1061, appliqué aux portions : `base` et la quantité affichée
     vont toujours ensemble. Mesuré : on tape « ×2 » (écran 600), puis on corrige une macro à la
     main — `srcChange` relit l'écran, donc `base` DEVIENT 600. Garder `_afPortions=2` ferait
     enregistrer *« 2 portions »* pour des totaux qui sont déjà ceux de deux portions : la ligne
     vaudrait 300 la portion à l'écran et 600 dans la donnée.
     👉 Ce qui est affiché est, par définition, **une** portion de lui-même. */
  /* 🥗⛔ V2 : et si « 1 portion » devient ce qui était affiché pour PLUSIEURS portions, son poids ne vaut plus — redemandé. */
  if(relit){ if(_afPortions!==1) _afPortionPoids=0; _afPortions=1; _afPortionPose=false; }
  /* ⛔ « Y A-T-IL QUELQUE CHOSE À RESCALER ? » SE MESURE SUR LES QUATRE, PAS SUR LES CALORIES.
     Trouvé à la mesure (ft-v1065) : le garde testait `base.kcal>0`, donc mettre les calories à 0
     faisait DISPARAÎTRE tout le bloc quantité — alors que 35 g de protéines restaient à l'écran,
     parfaitement rescalables. Ça touche les cas réels (une boisson zéro, un aliment dont on ne
     connaît que les protéines) et surtout la frappe : on efface les calories pour les retaper,
     et le réglage de quantité s'évapore sous les doigts. *Un proxy commode — les calories pour
     « il y a des valeurs » — devient faux dès qu'une valeur légitime vaut zéro.* */
  if(!(base.kcal>0||base.prot>0||base.carbs>0||base.fat>0)){   // rien à rescaler tant qu'AUCUNE valeur n'est posée
    _afPropCacher();
    if(_afRepriseVide && _afRepriseVide.nom===_afNomCourant()) _afMajVide();   // …mais une reprise sans rien garde ses issues
    return;
  }
  /* ⛔⛔ L'INVARIANT DE TOUT CE BLOC (ft-v1061) : `_afRef.base` sont TOUJOURS les valeurs de
     `_afRef.q`. Or `base` vient d'être RELU À L'ÉCRAN — et l'écran, après un rescale, montre les
     valeurs de la quantité TAPÉE, pas celles de l'ancienne référence.
     👉 **La seule quantité à laquelle on a le droit d'appairer ces valeurs est celle AFFICHÉE.**
     Sans ça, `base` et `q` se désappairent, et tout le reste est faux d'un facteur constant —
     silencieusement, avec des nombres parfaitement crédibles. Mesuré sur l'étiquette de Michel :
     référence 30 g, il tape 40 (→ 156 kcal, juste), un geste rappelle `_afMajAncre` (toucher une
     macro, ou un aller-retour d'unité), `base` devient 156 pendant que `q` reste 30 — et 40 g
     affiche alors **208 kcal / 47 g** au lieu de 156 / 35, soit **1,33× son étiquette**.
     ⭐ C'est mot pour mot la leçon déjà écrite dans `_provFood` en ft-v1056 : *les valeurs
     affichées et la quantité affichée vont toujours ensemble — c'est le seul couple sur lequel on
     peut diviser sans se tromper.* Elle était posée d'un seul côté (R8, la jumelle). */
  /* 🏷️⛔⛔ ft-v1180 — UNE QUANTITÉ QUI NE DÉCRIT PLUS L'ALIMENT AFFICHÉ EST PÉRIMÉE.
     Mesuré : on reprend la ratatouille (380 g), on efface le nom, on tape « Omelette maison »
     à la main — aucune porte de sélection n'est franchie, donc `_afOublierAliment` ne peut pas
     se déclencher, et les 380 g restaient. L'omelette partait en `q:380`, `per100:92` inventé.
     👉 `af-desc` appelle DÉJÀ `_afMajAncre()` sur son `onchange` : le crochet existait, il ne
     manquait que la question. */
  if(_afPoidsDeclare>0 && _afQtyNom && _afQtyNom!==_afNomCourant()){
    _afPoidsDeclare=0; _afPoidsPose=false; _afQtyNom='';
  }
  const qAff=numFR((document.getElementById('af-prop')||{}).value);
  const nom=String((document.getElementById('af-desc')||{}).value||'');
  const m=nom.match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i);
  /* ⚠️ LE POIDS DE L'IA PASSE DEVANT LE NOMBRE LU DANS LA PHRASE, ET CE N'EST PAS UN DÉTAIL.
     Sur « 3 œufs et 200 g de riz », le nombre écrit ne désigne QU'UN COMPOSANT — le rescaler
     ferait comme si toute l'assiette pesait 200 g. Le poids de l'IA, lui, porte sur le total.
     ⛔ MAIS IL N'APPARTIENT QU'À LA PHRASE QUI A ÉTÉ ESTIMÉE : si la phrase a changé depuis,
     il est périmé et on ne s'en sert plus. *Une référence qui survit à son sujet est pire que
     pas de référence : elle a l'air d'un fait.* */
  const iaValide = window._afIaGrammes>0 && String(window._afIaDesc||'')===nom;
  const ancre = iaValide ? {v:window._afIaGrammes,u:'g',src:'poids estimé par l\'IA'}
              : (m ? {v:parseFloat(m[1].replace(',','.')),u:m[2].toLowerCase(),src:'lu dans ta phrase'} : null);
  const style='width:100%;box-sizing:border-box;padding:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--sep);color:var(--t1);font-size:15px;font-family:var(--font);';
  if(ancre && ancre.v>0){
    /* ⛔ La quantité affichée l'emporte sur l'ancre : si la personne l'a corrigée, ce sont SES
       valeurs qui sont à l'écran — et la source change avec, sinon l'écran attribuerait à l'IA
       un poids que la personne a tapé (R32 : on ne présente jamais une déclaration comme une mesure). */
    /* 🥗⛔ V2 (jalon 4) — LE POIDS SUPPOSÉ N'EST PLUS INSCRIT, IL EST PROPOSÉ. Garde-fou large du 10/09 (Michel :
       *« aucune ligne alimentaire ne peut être enregistrée sans une quantité réellement choisie par l'utilisateur,
       indépendamment de l'origine technique de l'aliment »*), option A, D-075 : le poids que l'IA a supposé ou le
       nombre lu dans la phrase devient une PASTILLE (un toucher) ; le champ reste vide tant que rien n'est posé,
       et les valeurs affichées restent celles de la référence. */
    const pose=(_afPropPose && qAff>0);
    const qR=pose?qAff:ancre.v;
    const sR=(pose&&qAff!==ancre.v)?'que tu as indiqué':ancre.src;
    _afRef={base:base,q:qR,u:ancre.u,src:sR};
    el.innerHTML='<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Combien en as-tu mangé ? ('+ancre.u+') <span style="font-weight:400;">— recalcule les 4 valeurs</span></div>'
      +'<input id="af-prop" type="text" inputmode="decimal" step="any" value="'+(pose?qAff:'')+'" placeholder="quantité en '+ancre.u+'" oninput="_afPropPoser(\'tapee\')" style="'+style+'">'
      +(pose?'':_n2Pastille('af-prop-pastille', ancre.v, ancre.u, ancre.src, '_afPrendreAncre'))
      +'<div style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">Les valeurs ci-dessus valent pour '+_nbFR(qR)+' '+ancre.u+' ('+sR+'). '+(pose?'Change ce nombre, les 4 valeurs suivent en proportion.':'Touche la pastille si c\'est ce que tu as mangé, sinon tape ta quantité.')+'</div>';
  }else{
    /* ⚖️ AUCUN POIDS TROUVÉ — on ne devine pas, ON DEMANDE (ft-v1051). Deux unités au choix,
       un seul champ actif à la fois : la quantité a un seul propriétaire (R2). */
    const onglet=(u,l)=>'<button onclick="_afSetUnite(\''+u+'\')" style="flex:1;padding:7px 4px;border-radius:9px;border:1px solid '
      +(_afUnite===u?'var(--red)':'var(--sep)')+';background:'+(_afUnite===u?'var(--bg3)':'var(--bg2)')
      +';color:'+(_afUnite===u?'var(--t1)':'var(--t3)')+';font-size:12.5px;font-weight:'+(_afUnite===u?'800':'700')
      +';font-family:var(--font);cursor:pointer;touch-action:manipulation;" aria-pressed="'+(_afUnite===u?'true':'false')+'">'+l+'</button>';
    /* 🥗 D-099 (Michel, 22/10) : les grammes et les millilitres d'abord ; les portions, secondaires, à droite. */
    const choix='<div style="display:flex;gap:6px;margin-bottom:7px;">'+onglet('g','⚖️ En grammes')+onglet('ml','🥛 En ml')+onglet('portion','🍽️ En portions')+'</div>';
    const _uM=(_afUnite==='ml')?'ml':'g';
    if((_afUnite==='g'||_afUnite==='ml')&&_afPoidsDeclare>0){
      /* ⭐ ANCRÉ PAR LA PERSONNE — à partir d'ici c'est EXACTEMENT le bloc « poids connu »
         au-dessus : même champ, même `_afApplyProp`, même calcul. Seule la source diffère, et
         elle est dite à l'écran (R32 : on ne présente jamais une déclaration comme une mesure). */
      /* ⛔ MÊME RÈGLE, ET C'EST LE CHEMIN DE LA CAPTURE DE MICHEL : les valeurs à l'écran sont
         celles de la quantité affichée. La référence la SUIT au lieu de rester sur l'ancienne —
         et comme elle est écrite en toutes lettres dessous, le changement se VOIT. */
      if(qAff>0) _afPoidsDeclare=qAff;
      _afRef={base:base,q:_afPoidsDeclare,u:_uM,src:'que tu as indiqué'};
      el.innerHTML='<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Quantité <span style="font-weight:400;">— recalcule les 4 valeurs</span></div>'
        +choix
        +'<input id="af-prop" type="text" inputmode="decimal" step="any" value="'+_afPoidsDeclare+'" oninput="_afPropPoser(\'tapee\')" style="'+style+'">'
        +'<div style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">Référence : '+_afPoidsDeclare+' '+_uM+' (que tu as indiqué). Change ce nombre à chaque fois que la quantité change — les 4 valeurs suivent.</div>';
    }else if(_afUnite==='g'||_afUnite==='ml'){
      /* ⛔ LE CHAMP EST VIDE, PAS PRÉ-REMPLI. Proposer « 100 » ferait enregistrer 100 g à qui
         valide sans regarder — *un chiffre pré-rempli qu'on n'a pas choisi est un chiffre faux
         présenté comme un fait* (R29). Tant que rien n'est indiqué, les 4 valeurs NE BOUGENT PAS. */
      _afRef={base:base,q:1,u:'',src:'portion'};
      /* ⌨️ ft-v1159 — LA JUMELLE (R8). Exactement le défaut de l'écran d'édition, au même
         endroit : `onchange` ne partait qu'à la fermeture du clavier, que le pavé décimal d'iOS
         ne sait pas déclencher. ⛔ Et le sous-titre promettait « recalcule les 4 valeurs »
         au-dessus d'un champ qui ne recalcule rien — il les CALE. *Un correctif posé d'un seul
         côté est la faute que ce fichier passe son temps à rattraper.* */
      el.innerHTML='<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Quantité <span style="font-weight:400;">— indique d\'abord combien ça pèse</span></div>'
        +choix
        +'<input id="af-poids" type="text" inputmode="decimal" step="any" placeholder="'+(_uM==='ml'?'volume':'poids')+' de ce que tu as mangé ('+_uM+')" oninput="_afDeclarePoids()" onblur="_afMajAncre()" style="'+style+'">'
        +'<div id="af-poids-aide" style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">'+_AIDE_POIDS_AF+'</div>';
    }else{
      _afRef={base:base,q:1,u:'',src:'portion'};
      /* 🍽️ ft-v1183 — LE BOUTON CHOISI SE VOIT (même repère visuel que les onglets d'unité, R13). */
      const b=(x,l)=>{const on=(_afPortions===x);
        return '<button onclick="_afApplyPortion('+x+')" aria-pressed="'+(on?'true':'false')+'" style="flex:1;padding:9px 4px;border-radius:10px;border:1px solid '
        +(on?'var(--red)':'var(--sep)')+';background:'+(on?'var(--bg3)':'var(--bg2)')+';color:'+(on?'var(--t1)':'var(--t2)')
        +';font-size:13px;font-weight:'+(on?'800':'700')+';font-family:var(--font);cursor:pointer;touch-action:manipulation;">'+l+'</button>';};
      /* 🏷️ ft-v1186 — LES PUCES NE SONT PAS DU CONFORT. Taper une étiquette au clavier à chaque
         repas sur un téléphone ne tiendrait pas trois jours, et *un champ qu'on ne remplit plus
         est pire qu'un champ absent : il donne l'illusion que l'information existe*. Le champ
         libre reste, pour tout ce que la liste n'a pas. */
      const puce=(m)=>{const on=(_afPortionLabel.toLowerCase()===m);
        return '<button onclick="_afPortionNom(\''+m+'\')" aria-pressed="'+(on?'true':'false')+'" style="padding:5px 9px;border-radius:8px;border:1px solid '
        +(on?'var(--red)':'var(--sep)')+';background:'+(on?'var(--bg3)':'var(--bg2)')+';color:'+(on?'var(--t1)':'var(--t3)')
        +';font-size:11.5px;font-weight:'+(on?'800':'600')+';font-family:var(--font);cursor:pointer;touch-action:manipulation;">'+m+'</button>';};
      el.innerHTML='<div style="font-size:11px;color:var(--t3);font-weight:700;margin-bottom:4px;">Quantité <span style="font-weight:400;">— le nombre de portions (avec le poids d\'une portion)</span></div>'
        +choix
        +'<div style="display:flex;gap:6px;">'+[0.5,1,1.5,2,3].map(x=>b(x,_portionLbl(x))).join('')+'</div>'
        +'<div style="font-size:11px;color:var(--t3);font-weight:700;margin:9px 0 4px;">Une portion, c\'est quoi ? <span style="font-weight:400;">— son nom et son poids, indispensables ; retenus pour la prochaine fois</span></div>'
        +'<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">'+_AF_PORTION_MOTS.map(puce).join('')+'</div>'
        +'<div style="display:flex;gap:6px;">'
          +'<input id="af-pnom" type="text" maxlength="24" placeholder="steak, part, bol…" value="'+String(_afPortionLabel||'').replace(/"/g,'&quot;')+'" oninput="_afPortionNomSaisi()" style="flex:2;'+style+'">'
          /* ⛔⛔ CE CHAMP N'EST PAS `af-poids` : celui-là déclare le poids de CE QUI EST AFFICHÉ
             (le total) ; celui-ci le poids d'UNE portion. Deux notions, deux champs, deux
             variables — consigne de Michel, et la famille de bugs « deux sources » l'exige. */
          +'<input id="af-ppoids" type="text" inputmode="decimal" placeholder="poids d\'1 portion (g)" value="'+(_afPortionPoids>0?_afPortionPoids:'')+'" oninput="_afPortionPoidsSaisi()" style="flex:1.4;'+style+'">'
        +'</div>'
        +'<div id="af-pdef" style="font-size:11px;color:var(--t3);margin-top:5px;line-height:1.4;">'+_portionDefTexte(base,_afPortions,_afPortionLabel,_afPortionPoids)+'</div>';
    }
  }
  el.style.display='block';
  /* ⛔ ET L'ÉCRAN SE REMET D'ACCORD AVEC LA RÉFÉRENCE QU'IL VIENT D'ÉCRIRE (ft-v1061).
     Sans cette ligne, `base` est bien préservée mais les 4 champs gardent les valeurs du rescale
     précédent : on afficherait « Référence : 30 g » au-dessus des chiffres de 40 g. *Le voisinage
     muet une fois de plus* — corriger le calcul sans rafraîchir l'affichage ne corrige rien de ce
     que la personne VOIT. `af-prop` n'existe que dans les deux états ancrés, et il porte
     exactement `_afRef.q` : le facteur vaut donc 1. */
  if(_afRef && _afRef.q>0 && document.getElementById('af-prop')) _afProp(1);
}

function _afCorrigerKcal(v){
  if(_n2VerrouEcran('af')) return;   // 🔒 NUT-VERROU-01 : « Mettre X kcal » ne modifie jamais la référence d'une fiche identifiée
  const el=document.getElementById('af-kcal'); if(el)el.value=v;
  if(_afRef)_afRef.base.kcal=v;   // la référence suit, sinon un rescale ferait revenir l'ancien chiffre
  /* 🥗 V2 : sur une fiche, c'est une correction du calcul — gardée et tracée comme une frappe (CR-2). */
  if(el) _afSaisieValeur(el); else _afCoherence();
}
// Même calcul que `_bcApplyGrams()` (R2) : pour-100g × grammes/100, appliqué aux 4 champs macro.
function _efApplyGrams(){ _efApplyFiche(); }   // 🥗 V2 : le même calcul, par le moteur (`_efApplyFiche`)
/* ⛔ `_per100SuitLaPortion` (10/09/2026) RETIRÉE AU JALON 4 (R30) — elle vérifiait si le pour-100 g d'une ligne V1
   « venait » de sa portion avant de le redériver à la modification. En V2, une modification recalcule par la FICHE
   (jamais un pour-100 g redérivé des totaux) et la confiance d'une ancienne ligne se décide dans le moteur
   (`NUT2.reprise` : ligne V2 pesée, ou ancienne ligne retrouvée à l'identique dans CIQUAL). Voir la note plus haut. */
function saveEditFood(){
  const e=(S.foodLog||[]).find(x=>x&&x.id===_editFoodId); if(!e){toast('Entrée introuvable','error');return;}
  /* 🥗 V2 (jalon 4) — UNE MODIFICATION EST UNE LIGNE NEUVE QUI PREND LA PLACE DE L'ANCIENNE, PAR LE MOTEUR.
     Même `id`, même `ts`, même jour : c'est la même ligne pour le journal. Une ANCIENNE ligne garde sa copie
     d'origine intégrale (`n2.av`), une ligne V2 ses corrections tracées (`n2.corr`) — rien n'est perdu.
     ⛔ Le moteur refuse ce qui ne tient pas (pas de quantité > 0, repas absent, portion sans poids) : la ligne
     n'est alors PAS modifiée (le garde de NUT-JOURNAL-QTY-GUARD-01 est gardé, et élargi à toutes les lignes). */
  const R=_efR || _n2Reprise(e);
  if(!R || !R.ok){ toast('Ligne illisible — elle n\'a pas été modifiée.','error'); return; }
  const verr=!!(R.fiche && NUT2.verrouillee(R.fiche));   // 🔒 NUT-VERROU-01 : une fiche identifiée (CIQUAL, Open Food Facts, enseigne)
  const nonVerifiee=_n2FicheNonVerifiee(R);                // ⚠️ NUT-REF-HIST-01 : la seule exception de la frontière (voir `_n2FicheNonVerifiee`)
  /* 🛡️ NUT-REF-HIST-01 — UNE LIGNE À FICHE SUSPECTE : ses valeurs enregistrées restent, rien n'en est recalculé ni retouché ; seul le repas se change. */
  if(R.ficheSuspecte){
    let _sauveS=true;   // NUT-REF-HIST-02 (3B) : « Modifié ✅ » seulement si la sauvegarde locale a réussi
    if(!_editFoodMeal){ toast('Choisis le repas — la ligne n\'a pas été modifiée.','error'); return; }
    if(_editFoodMeal!==e.meal){
      const rm=_n2Enregistrer({repasSeul:true, remplace:e, repas:_editFoodMeal},'saveEditFood');
      if(!rm.ok){ toast(_n2Message(rm).replace('rien n\'a été ajouté','la ligne n\'a pas été modifiée'),'error'); return; }
      _sauveS=_journalPersister();
    }
    const ovs=document.getElementById('ov-edit-food'); if(ovs)ovs.classList.remove('open');
    renderFoodJournal();
    if(!_sauveS) toast(_N_MSG_JOURNAL,'error');
    else toast(_editFoodMeal!==e.meal ? 'Modifié ✅' : _N2_REF_SUSPECTE,'info');
    return;
  }
  /* 🔒 FINALISATION — NE CHANGER QUE LE REPAS d'une fiche identifiée : la ligne reste telle quelle (valeurs enregistrées, ancienne correction
     comprise), seul le repas change. Rien n'est recalculé : le repas appartient à la ligne du journal, pas au produit. */
  if(verr){
    const q0=_efQteFiche(R, e);
    if(q0 && _efQteIdentique(R, q0)){
      let _sauveM=true;   // NUT-REF-HIST-02 (3B) : « Modifié ✅ » seulement si la sauvegarde locale a réussi
      if(!_editFoodMeal){ toast('Choisis le repas — la ligne n\'a pas été modifiée.','error'); return; }
      if(_editFoodMeal!==e.meal){
        const rm=_n2Enregistrer({repasSeul:true, remplace:e, repas:_editFoodMeal},'saveEditFood');
        if(!rm.ok){ toast(_n2Message(rm).replace('rien n\'a été ajouté','la ligne n\'a pas été modifiée'),'error'); return; }
        _sauveM=_journalPersister();
      }
      const ovm=document.getElementById('ov-edit-food'); if(ovm)ovm.classList.remove('open');
      renderFoodJournal();
      if(!_sauveM) toast(_N_MSG_JOURNAL,'error');
      else toast(_editFoodMeal!==e.meal ? 'Modifié ✅' : 'Rien n\'a changé','success');
      return;
    }
  }
  /* Le nom d'un produit identifié est verrouillé : c'est celui de la ligne, jamais le champ (qui est en lecture seule, et un appel direct n'y change rien). */
  const nom=(verr ? String(e.name||'') : (String((document.getElementById('ef-name')||{}).value||'').trim() || String(e.name||''))).slice(0,80);
  const vals=_n2LireChamps('ef');
  if(!Object.keys(vals).length){ toast('Renseigne au moins les calories — la ligne n\'a pas été modifiée.','error'); return; }
  const base={id:e.id, ts:Number.isFinite(e.ts) ? e.ts : Date.now(), date:e.date, repas:_editFoodMeal, nom:nom,
              remplace:e, origine:(R.statut==='v2') ? {saisie:e.saisie, origine:e.origine} : {saisie:'historique', origine:'reprise'}};
  /* La trace du résolveur et les signaux décrivent la DONNÉE d'origine : ils suivent la ligne. */
  if(e.fiab && typeof e.fiab==='object') base.trace=e.fiab;
  const sg={}; if(e.codeDouteux===true) sg.codeDouteux=true; if(e.kcalDerivee===true) sg.kcalDerivee=true; if(e.doute) sg.doute=String(e.doute);
  if(Object.keys(sg).length) base.signaux=sg;
  let entree;
  if(R.fiche){
    const q=_efQteFiche(R, e);
    if(!q){ toast('Combien en as-tu mangé ? Tape une quantité supérieure à 0 — la ligne n\'a pas été modifiée.','error'); return; }
    entree=Object.assign(base, {mode:'pesee', fiche:R.fiche, quantite:q, corrections:verr ? [] : _n2CorrectionsEcran(_efCorr)});
    /* ⚠️ La frontière : la ligne modifiée REMPLACE la même entrée (`remplace`, même id), garde la note que Nutrition V2 connaît déjà
       (`_n2Badge` dit « non vérifié ») et n'acquiert aucun statut de confiance. */
    if(nonVerifiee) entree.notes=['reprise-non-verifiee'];
    /* 🔒 FINALISATION — UNE ANCIENNE CORRECTION QU'ON ABANDONNE SE CONFIRME : si les chiffres enregistrés vont changer parce que la ligne repart de
       la fiche, la note (`_efLigneTelleQuelle`) les a déjà montrés ; le 1ᵉʳ « Enregistrer » ne fait que demander la confirmation, le 2ᵉ écrit. */
    if(verr && R.correctionsEcartees>0){
      const essai=NUT2.ligneNouvelle(entree);
      if(!essai.ok){ toast(_n2Message(essai).replace('rien n\'a été ajouté','la ligne n\'a pas été modifiée'),'error'); return; }
      const chg=_N2_CHAMPS.some(c=>(Number.isFinite(e[c])?e[c]:null)!==(Number.isFinite(essai.ligne[c])?essai.ligne[c]:null));
      const cle=JSON.stringify(_N2_CHAMPS.map(c=>Number.isFinite(essai.ligne[c])?essai.ligne[c]:null));
      if(chg && _efAbandonVu!==cle){
        _efAbandonVu=cle;
        const bt=document.getElementById('ef-save'), nt=document.getElementById('ef-abandon');
        if(bt) bt.textContent='✅ Confirmer : '+(Number.isFinite(essai.ligne.kcal)?essai.ligne.kcal:'?')+' kcal au lieu de '+(Number.isFinite(e.kcal)?e.kcal:'?');
        if(nt){ nt.style.outline='2px solid var(--orange)'; try{ _amenerALaVue(nt); }catch(x){} }
        toast('Cette ligne avait été corrigée à la main : vérifie les chiffres, puis confirme.','info');
        return;
      }
    }
  }else{
    const q=_efQteDeclaree(R, e);
    if(!q){ toast('Indique la quantité (en g ou en ml) — la ligne n\'a pas été modifiée.','error'); return; }
    /* ⛔ La jumelle de l'écran d'ajout (D-101 ⑧) : les valeurs notées valent pour la quantité NOTÉE, et rien ne les
       recalcule ici (pas de fiche vérifiée). Une AUTRE quantité avec ces valeurs telles quelles enregistrerait des chiffres
       qui ne lui correspondent pas : la personne les corrige, ou retrouve l'aliment par la recherche (ou le scan). */
    const q0=R.quantite;
    if(q0 && !_efValeursTapees && !(q.unite===q0.unite && q.val===q0.val
         && (q.unite!=='portion' || (q.portion && q0.portion && q.portion.poids===q0.portion.poids)))){
      toast('Ces valeurs valent pour '+_n2QteTexte(q0, _n2PortionFiable(R))+' : corrige-les pour ta quantité, ou retrouve l\'aliment par la recherche (ou scanne-le) — la ligne n\'a pas été modifiée.','error');
      return;
    }
    entree=Object.assign(base, {mode:'declaree', declare:vals, quantite:q}, (R.statut==='non-verifiee')?{notes:['reprise-non-verifiee']}:{});
    /* ⭐ NIDT (27/10, mission de Michel) — « MODIFIER » NE FAIT PLUS PERDRE SON IDENTITÉ À UNE LIGNE SANS FICHE. Mesuré sur ft-v1261
       (sonde du 27/10) : une ancienne copie d'un scan (code-barres + pour-100 g) devenait, après avoir seulement changé son nom,
       `sourceId:null` — le produit redevenait un simple nom, et l'on ne pouvait plus retrouver sa fiche. `_n2Reajouter` (« + Ajouter »)
       transmettait déjà `cle` ; cette branche l'oubliait (R8, la porte jumelle).
       ⛔ CE N'EST PAS UNE FICHE : la ligne reste « déclarée » et « non vérifiée », sans pour-100 g — celui d'une ancienne ligne n'est
       pas vérifiable (137 des 142 de l'export du 27/10 ne font que reformuler leurs propres calories) ; il reste intact, avec toute la
       ligne d'origine, dans `n2.av`. ⛔ L'identité ne suit que si le NOM est resté le même (ou devient celui d'une ligne du journal qui
       porte déjà cette identité) : renommer en « Riz » une ligne de pâtes ne lui donne pas le code CIQUAL des pâtes.
       ⛔ ET SEULEMENT SI LES VALEURS N'ONT PAS CHANGÉ (mesuré par le banc B-NV2P P8 ①, rouge sur ma 1ʳᵉ version) : des chiffres RETAPÉS
       disent autre chose que la fiche du produit — une ligne qui garderait son code-barres avec des valeurs corrigées à la main
       « contredirait » (D-131) toutes les autres saisies de ce produit, et la règle A bloquerait « + Ajouter » et « Tes repas habituels »
       pour lui. Comme avant, elle devient alors une ligne sans identité (l'originale, code compris, reste dans `n2.av`).
       La provenance d'origine (off, ciqual…) suit avec l'identité : mêmes chiffres, même source. */
    const _id=_n2IdentiteQuiSuit(e, nom);
    const _egal=['kcal','prot','carbs','fat'].every(c=>(Number.isFinite(e[c])?e[c]:null)===(Number.isFinite(vals[c])?vals[c]:null));
    if(_id && _egal){
      entree.cle=_id; if(e.etat) entree.etat=String(e.etat);
      if(R.statut!=='v2' && ['off','ciqual','marque'].indexOf(e.origine)>=0)
        entree.origine={saisie:'historique', origine:e.origine};
    }
  }
  if(!entree.repas){ toast('Choisis le repas — la ligne n\'a pas été modifiée.','error'); return; }
  const r=_n2Enregistrer(entree,'saveEditFood');
  if(!r.ok){ toast(_n2Message(r).replace('rien n\'a été ajouté','la ligne n\'a pas été modifiée'),'error'); return; }
  if(!nonVerifiee) _majDefFavori(r.ligne);   // 🏷️ ft-v1186 — le favori ne garde pas une définition périmée ; ⚠️ jamais depuis une fiche non vérifiée
  const _sauve=_journalPersister();   // NUT-REF-HIST-02 (3B) : « Modifié ✅ » seulement si la sauvegarde locale a réussi
  const ov=document.getElementById('ov-edit-food'); if(ov)ov.classList.remove('open');
  renderFoodJournal();
  toast(_sauve ? 'Modifié ✅' : _N_MSG_JOURNAL, _sauve ? 'success' : 'error');
}

function renderSupplements() {
  renderCreatine(); renderWhey(); updateProteinBar(); renderSupplCombos();
}

function renderSupplCombos() {
  const el = document.getElementById('suppl-combos');
  if (!el) return;

  const sectionTitle = '<div class="sec" style="margin-top:6px;">Combinaisons Premium</div>';

  if (!S.premium) {
    el.innerHTML = sectionTitle + `
    <div class="combo-gate">
      <div class="combo-gate-blur">
        <div style="display:flex;flex-direction:column;gap:8px;pointer-events:none;">
          <div class="combo-card" style="opacity:.7;"><div class="combo-card-hdr"><span class="combo-card-icon">💪</span><span class="combo-card-title">Prise de muscle</span></div></div>
          <div class="combo-card" style="opacity:.5;"><div class="combo-card-hdr"><span class="combo-card-icon">🏋️</span><span class="combo-card-title">Force maximale</span></div></div>
          <div class="combo-card" style="opacity:.3;"><div class="combo-card-hdr"><span class="combo-card-icon">🏃</span><span class="combo-card-title">Cardio / Endurance</span></div></div>
        </div>
      </div>
      <div style="font-size:28px;margin-bottom:2px;">🔒</div>
      <div style="font-family:var(--font-cond);font-size:18px;font-weight:700;color:var(--t1);">Combinaisons réservées aux membres Premium</div>
      <div style="font-size:13px;color:var(--t2);line-height:1.5;max-width:280px;">Stacks sur-mesure par objectif : dosages précis, timing optimal, synergies et contre-indications.</div>
      <button class="btn" style="background:linear-gradient(135deg,#FFB800,#FF6D00);color:#fff;font-weight:800;font-size:15px;padding:13px 26px;border-radius:14px;margin-top:4px;box-shadow:0 8px 22px -8px rgba(255,109,0,.5);" onclick="openPremiumInfo()">⭐ Débloquer Premium — 6,99 € / mois</button>
    </div>`;
    return;
  }

  const COMBOS = [
    {
      id:'muscle', icon:'💪', title:'Prise de muscle',
      items:[
        {name:'Créatine Monohydrate', dose:'3–5 g / jour', info:'Post-workout avec des glucides. Augmente la force de 5–15 % et le volume musculaire sur la durée. Incontournable.'},
        {name:'Whey Protéine', dose:'25–40 g post-workout', info:'Dans les 60 min après la séance. Comble les besoins protéiques si l\'alimentation est insuffisante. Vise 1,6–2 g de protéines/kg/jour au total.'},
        {name:'Caféine', dose:'200–400 mg pré-workout', info:'30–45 min avant la séance. Améliore la force, la puissance et la concentration. Effet ergogène prouvé.'},
        {name:'BCAA (ratio 2:1:1)', dose:'5–10 g inter-séance', info:'Utile si séance > 90 min à jeun. Limite le catabolisme musculaire. Superflu si apport protéique total suffisant.'},
        {name:'Magnésium glycinate', dose:'300–400 mg le soir', info:'Favorise la récupération musculaire, réduit les crampes et améliore la qualité du sommeil. Forme glycinate = meilleure absorption.'},
      ],
      /* 🔬 CETTE PHRASE ÉTAIT FAUSSE, ET ELLE IMPOSAIT UNE CONTRAINTE POUR RIEN (18/08/2026).
         Elle disait « la caféine réduit l'absorption de la créatine, espace-les de 2 h ».
         ⛔ L'absorption n'est PAS en cause : la caféine ne modifie ni la captation musculaire de
            créatine ni sa pharmacocinétique (Vandenberghe 1996 · Vanakoski 1998).
         ⚠️ Un antagonisme existe, mais ailleurs — sur le temps de relaxation musculaire (Hespel
            2002), et les travaux sont DISCORDANTS sur la perte de bénéfice (pour : Vandenberghe
            1996, Hespel 2002 ; contre : Doherty 2002, Trexler 2016).
         ⛔ Et l'espacement de 2 h n'a **jamais été testé** : les protocoles portent sur plusieurs
            jours de caféine quotidienne, pas sur un intervalle dans la journée. La demi-vie de la
            caféine est d'environ 5 h — décaler de 2 h ne change rien de toute façon.
         👉 On dit ce qui est mesuré, on dit ce qui est débattu, et on dit ce qui n'a pas été testé.
         *« Personne n'a mesuré ça » est une information* — c'est ce qui distingue l'app de celles
         qui comblent le vide par du plausible. Trouvé par le contre-audit v1.2, sources vérifiées. */
      warn:'☕ Créatine et caféine : l\'absorption n\'est pas en cause — la caféine ne modifie pas la captation musculaire de créatine. Un antagonisme a été mesuré sur la relaxation musculaire, mais les travaux divergent sur la perte de bénéfice. Espacer les prises dans la journée n\'a jamais été testé.'
    },
    {
      id:'force', icon:'🏋️', title:'Force maximale',
      items:[
        {name:'Créatine Monohydrate', dose:'5 g / jour', info:'Phase maintenance quotidienne. Principal complément validé scientifiquement pour augmenter la force maximale sur les lifts lourds.'},
        {name:'Caféine', dose:'200–400 mg pré-workout', info:'30–45 min avant. Améliore la force maximale de 5–8 % et le seuil de douleur. Particulièrement efficace pour les efforts courts et intenses.'},
        {name:'Bêta-Alanine', dose:'3,2–6,4 g / jour', info:'Fractionné en 4 prises pour limiter les fourmillements (paresthésie). Augmente les niveaux de carnosine musculaire, retarde la fatigue sur les séries longues.'},
        {name:'ZMA (Zinc + Magnésium + Vit B6)', dose:'1 dose le soir à jeun', info:'Alternative au magnésium seul. Soutient la production hormonale, la récupération nerveuse et la qualité du sommeil. Essentiel si déficit alimentaire en zinc.'},
        {name:'Vitamine D3 + K2', dose:'2 000–5 000 UI D3 + 100 µg K2', info:'Soutient la santé osseuse et tendineuse — critique sous charge lourde. Souvent carencé en Europe. La K2 oriente le calcium vers les os, pas les artères.'},
      ],
      warn:'⚠️ La caféine prise après 14h peut perturber ton sommeil et nuire à la récupération. Adapte l\'heure selon ta sensibilité.'
    },
    {
      id:'cardio', icon:'🏃', title:'Cardio / Endurance',
      items:[
        {name:'Caféine', dose:'200–300 mg pré-effort', info:'30–45 min avant. Améliore l\'endurance de 10–15 %, diminue la perception de l\'effort. Particulièrement efficace pour les efforts > 30 min.'},
        {name:'Bêta-Alanine', dose:'3,2 g / jour', info:'Retarde l\'acidose musculaire lors des efforts intenses de durée moyenne (1–4 min). Utile pour le HIIT, le trail et les courses à allure soutenue.'},
        {name:'BCAA', dose:'5–10 g pendant l\'effort', info:'Pour les efforts > 90 min. Préserve la masse musculaire et fournit un carburant d\'appoint en endurance prolongée. Mélange à ta boisson isotonique.'},
        {name:'Électrolytes', dose:'Sodium + Potassium + Magnésium', info:'Indispensable si sueur abondante ou effort > 60 min. Prévient les crampes et maintient la performance. Pertes estimées : 800–1 500 mg sodium/heure.'},
        {name:'Créatine', dose:'3–5 g / jour', info:'Moins efficace pour l\'endurance pure mais très utile si entraînement intermittent (HIIT, trail, natation). Améliore la récupération entre les sprints.'},
      ],
      warn:'⚠️ Ne teste jamais un nouveau complément le jour d\'une compétition ou d\'un test de performance. Introduis chaque nouveau produit séparément pour identifier d\'éventuelles intolérances.'
    },
    {
      id:'poids', icon:'🔥', title:'Perte de poids',
      items:[
        {name:'Whey Protéine', dose:'25–40 g post-workout', info:'Priorité absolue en déficit calorique. Préserve la masse musculaire et augmente la satiété. Un gramme de protéine = 4 kcal, fort effet thermique (25–30 %).'},
        {name:'Créatine', dose:'3–5 g / jour', info:'Maintient la force et la masse musculaire pendant la restriction calorique. Contre l\'effet catabolique du déficit. Peut causer une légère rétention d\'eau initiale (1–2 kg).'},
        {name:'Caféine', dose:'200–400 mg pré-workout', info:'Thermogenèse légère (+3–5 % métabolisme), lipolyse accrue et coupe-faim modéré. Améliore aussi les performances à l\'entraînement sous déficit.'},
        {name:'L-Carnitine', dose:'1–2 g avant cardio', info:'Facilite le transport des acides gras vers les mitochondries pour la production d\'énergie. Effet modeste mais synergique avec le cardio modéré. À jeun = meilleure efficacité.'},
        {name:'Oméga-3 (EPA + DHA)', dose:'2–3 g / jour', info:'Réduit l\'inflammation, améliore la sensibilité à l\'insuline et soutient la lipolyse. Anti-catabolique. 3 g d\'EPA+DHA minimum pour un effet métabolique significatif.'},
      ],
      warn:'⚠️ Aucun complément ne remplace un déficit calorique bien géré. L\'alimentation représente 90 % du résultat en perte de poids. Les compléments sont des alliés, pas des raccourcis.'
    }
  ];

  const cardsHtml = COMBOS.map(c => `
    <div class="combo-card" id="combo-${c.id}">
      <div class="combo-card-hdr" onclick="toggleComboCard('${c.id}')">
        <span class="combo-card-icon">${c.icon}</span>
        <span class="combo-card-title">${c.title}</span>
        <span class="combo-card-chev" id="combo-chev-${c.id}">▾</span>
      </div>
      <div class="combo-card-body" id="combo-body-${c.id}">
        ${c.items.map(it => `<div class="combo-item">
          <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
            <span class="combo-item-name">${it.name}</span>
            <span class="combo-item-dose">${it.dose}</span>
          </div>
          <div class="combo-item-info">${it.info}</div>
        </div>`).join('')}
        <div class="combo-warn">${c.warn}</div>
      </div>
    </div>`).join('');

  el.innerHTML = sectionTitle + `<div style="display:flex;flex-direction:column;gap:8px;">${cardsHtml}</div>`;
}

function toggleComboCard(id) {
  const body = document.getElementById('combo-body-' + id);
  const chev = document.getElementById('combo-chev-' + id);
  if (!body) return;
  const isOpen = body.classList.contains('open');
  body.classList.toggle('open', !isOpen);
  if (chev) chev.classList.toggle('open', !isOpen);
}

/* 🩺 LES CONTRE-INDICATIONS N'ÉTAIENT AFFICHÉES NULLE PART (18/08/2026, contre-audit v1.2).
   C'est le seul point de tout ce dossier qui relève vraiment de la SÉCURITÉ — et donc le seul
   qui mérite d'être signalé fermement. À distinguer du dépassement des 3 g, qui est
   **réglementaire** et appelle un ton neutre : mélanger les deux registres les affaiblit tous
   les deux (R11 — la hiérarchie compte plus que la présence).
   ⚠️ ON N'INTERDIT PAS, ON RENVOIE AU MÉDECIN : c'est la Constitution (aucun diagnostic, jamais
   de substitution à un professionnel de santé). Et ce n'est pas affiché en rouge : la nutrition
   ne doit jamais devenir une source de stress (P21).
   Sources : ANSES, avis 2023-SA-0216 (pathologies rénales) · avis 2016 sur les compléments pour
   sportifs, renouvelé en 2024 (risque cardiovasculaire, cardiopathie, atteinte hépatique,
   troubles neuropsychiatriques, mineurs, grossesse et allaitement). */
function _creatContreIndic(){
  return '<div class="tip-box txt-just" style="margin-top:6px;border-left:3px solid var(--gold);">'
    + '\u2695\uFE0F <strong>Avant d\'en prendre</strong> — l\'ANSES déconseille la créatine en cas de maladie rénale, '
    + 'de facteurs de risque cardiovasculaire, de cardiopathie, d\'atteinte du foie ou de troubles '
    + 'neuropsychiatriques, ainsi qu\'aux mineurs et aux femmes enceintes ou allaitantes. '
    + 'Elle recommande aussi de <strong>ne pas cumuler plusieurs sources de créatine</strong> et de choisir des '
    + 'produits conformes à la norme NF V 94-001 ou EN 17444:2021 (garantie sans substance dopante). '
    + 'Un doute sur ta situation : parles-en à ton médecin.</div>';
}
function renderCreatine() {
  const el = document.getElementById('creat-content');
  if (!el) return;
  const bw = S.bw || 80;
  if (creatPhase === 'charge') {
    el.innerHTML = '<div class="dose-row"><span class="dose-label">Dose quotidienne</span><span class="dose-val" style="color:var(--blue);">20g / jour</span></div><div class="dose-row"><span class="dose-label">Prises</span><span class="dose-val">4 × 5g</span></div><div class="dose-row"><span class="dose-label">Durée</span><span class="dose-val">5 à 7 jours</span></div><div class="tip-box">💡 Prends <strong>5g</strong> avec chaque repas principal. Après 5-7j passe en maintenance.</div>'+_creatContreIndic();
  } else {
    /* 💊 LA DOSE EST LIBRE, ET L'AVERTISSEMENT REMPLACE LE PLAFOND (18/08/2026, décision Michel :
       *« pour moi on laisse le champ libre et il n'y a pas de taux légal en France ; mais avec un
       avertissement au-delà de 3-5 grammes »*).
       ⚠️⚠️ ET IL A RAISON SUR LE FOND, J'AVAIS ÉCRIT FAUX : l'arrêté du 26/09/2016 fixe une dose
       journalière maximale de 3 g **pour les compléments alimentaires VENDUS en France** — ça
       engage le FABRICANT (ce qu'il a le droit de commercialiser et d'étiqueter), **pas le
       consommateur**. Personne n'est hors la loi en prenant 5 g. Parler de « maximum légal » pour
       la personne était une erreur de ma part, et elle aurait fait passer un repère de
       commercialisation pour une interdiction.
       👉 Donc : suggestion calculée, **champ modifiable**, et un repère factuel au-delà de 5 g —
       jamais un blocage (Constitution : on adapte, on n'interdit pas · P21 : pas de stress). */
    const _suggere = Math.min(5, Math.max(3, Math.round(bw * 0.05)));
    const dose = (typeof S.creatDose==='number' && S.creatDose>0) ? S.creatDose : _suggere;
    /* ⚠️ CE QUE L'APP AFFICHE DÉPASSE LA DOSE JOURNALIÈRE MAXIMALE FRANÇAISE (18/08/2026).
       La formule `0,05 g/kg plafonnée à 5 g` **n'apparaît dans aucune source** : c'est une
       troisième règle, inventée entre deux référentiels qui existent —
         · **3 000 mg/j** : dose journalière maximale en France (arrêté du 26/09/2016 ; ANSES,
           avis 2023-SA-0216). L'ANSES précise qu'au-delà, faute d'évaluation des risques, elle ne
           peut pas se prononcer : *c'est une évaluation absente, pas un risque démontré.*
         · **3 à 5 g/j** : dosages décrits par l'ISSN (Buford 2007 · Kreider 2017 · Antonio 2021).
       ⛔ LE CHIFFRE AFFICHÉ N'EST PAS CHANGÉ ICI, ET C'EST DÉLIBÉRÉ : baisser la recommandation
       par défaut de tout le monde est une décision produit ET de santé — elle appartient à Michel,
       pas à une correction de nuit (R29 + Constitution : on informe, on ne décide pas à sa place).
       👉 En attendant, on AFFICHE le repère réglementaire au lieu de le taire. Un chiffre sans son
       cadre laisse croire qu'il en est un. */
    /* ⚠️ DEUX SEUILS, DEUX TONS — ne pas les confondre (R11) :
         · au-dessus de 3 g  → simple REPÈRE, ton neutre : c'est une limite de commercialisation.
         · au-dessus de 5 g  → AVERTISSEMENT : on sort de ce que les sociétés savantes décrivent,
                               et les données au long cours y sont limitées. */
    const _reg = dose>5
      ? '<div class="tip-box" style="margin-top:6px;border-left:3px solid var(--orange);">⚠️ Au-delà de <strong>5 g/j</strong>, tu sors de ce que décrivent les sociétés savantes (3 à 5 g/j en entretien — ISSN). Les doses plus élevées documentées portent surtout sur des <strong>phases de charge</strong> ou des périodes définies de 4 à 12 semaines ; en entretien au long cours, les preuves directes sont limitées. Rien n\'indique un danger — c\'est une zone peu étudiée, pas un risque démontré.</div>'
      : (dose>3 ? '<div class="tip-box" style="margin-top:6px;">📋 Repère : les compléments vendus en France sont limités à <strong>3 g/j</strong> (arrêté du 26/09/2016) — c\'est une règle de commercialisation, pas une limite pour toi. Les sociétés savantes décrivent <strong>3 à 5 g/j</strong>.</div>' : '');
    el.innerHTML = '<div class="dose-row"><span class="dose-label">Dose quotidienne</span><span class="dose-val" style="color:var(--green);cursor:pointer;text-decoration:underline dotted;" onclick="openCreatDose()">'+dose+'g / jour</span></div>'
      + (S.creatDose ? '<div class="dose-row"><span class="dose-label" style="font-size:11px;">Tu l\'as réglée toi-même</span><span class="dose-val" style="font-size:11px;color:var(--t3);cursor:pointer;" onclick="setCreatDose(0)">revenir à '+_suggere+' g</span></div>' : '')
      + '<div class="dose-row"><span class="dose-label">Moment idéal</span><span class="dose-val">Post-workout</span></div><div class="tip-box">✅ Prends <strong>'+dose+'g</strong> chaque jour même sans entraînement. Constance = résultats.</div>'+_reg+_creatContreIndic();
  }
}

function renderWhey() {
  const el = document.getElementById('whey-content');
  if (!el) return;
  const dose = Math.round((S.bw || 80) * 0.4);
  const daily = calcMacros ? (calcMacros(S.nutritionPhase || 'charge').prot_g || 0) : 0;
  el.innerHTML = '<div class="dose-row"><span class="dose-label">Dose post-workout</span><span class="dose-val" style="color:var(--orange);">'+dose+'g</span></div><div class="dose-row"><span class="dose-label">Fenêtre</span><span class="dose-val">0-60 min</span></div><div class="tip-box">🥤 <strong>'+dose+'g de whey</strong> dans 300ml eau ou lait, 0-60 min après ta séance.</div>';
}

/* Réglage libre de la dose (décision Michel du 18/08). `0` ou vide = on revient à la suggestion.
   ⚠️ Bornes VOLONTAIREMENT LARGES (0,5 à 30 g) : elles n'existent que pour attraper une faute de
   frappe, pas pour brider un choix. 30 g/j sur 5 ans est une dose documentée comme tolérée chez
   des sujets sains (Kreider 2017) — l'app n'a pas à décider en dessous. */
function openCreatDose(){
  const cur=(typeof S.creatDose==='number'&&S.creatDose>0)?S.creatDose:'';
  const v=prompt('Ta dose quotidienne de créatine, en grammes ?\n\n(laisse vide pour revenir à la suggestion de l\'app)', cur);
  if(v===null)return;                                  // annulé : on ne touche à rien
  const n=parseFloat(String(v).replace(',','.'));
  if(!v.trim()||!(n>0)) return setCreatDose(0);
  setCreatDose(Math.min(30, Math.max(0.5, n)));
}
function setCreatDose(g){
  S.creatDose = (g>0) ? g : null;
  persist();
  if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  renderCreatine();
}
function setCreatPhase(phase, btn) {
  creatPhase = phase;
  document.querySelectorAll('.phase-toggle-small .ptbtn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCreatine();
}

function updateProteinBar() {
  const macros = calcMacros ? calcMacros(S.nutritionPhase || 'charge') : {prot_g: 0};
  const target = macros.prot_g || 0;
  /* 🍽️ LA BARRE LIT LE JOURNAL (18/08/2026) — jusqu'ici `prot-eaten` était une saisie
     MANUELLE que RIEN n'alimentait : quelqu'un qui tient son journal devait retaper son total
     ailleurs pour voir la barre bouger. Deux systèmes de suivi protéique dans la même app, dont
     un qui ignorait l'autre — **R2**, et **R4** (la donnée existait, elle n'atteignait pas
     l'écran). Trouvé par le contre-audit v1.2.
     ⚠️ LA SAISIE MANUELLE RESTE PRIORITAIRE quand elle est remplie : quelqu'un qui ne tient pas
     son journal doit pouvoir donner son chiffre, et on ne l'écrase pas (R29 — c'est le même
     arbitrage que `manualKcal`). Le journal ne sert que si le champ est vide. */
  const _saisi = document.getElementById('prot-eaten')?.value;
  const _duJournal = (typeof _foodTotals==='function') ? (_foodTotals(today()).prot||0) : 0;
  const eaten = (_saisi!==''&&_saisi!=null) ? (parseFloat(_saisi)||0) : _duJournal;
  /* ⚠️ LE PLAFOND NE VAUT QUE POUR LA LARGEUR DE LA BARRE (19/08/2026) — relevé par la revue
     UX extérieure. Le nombre affiché, lui, ne doit JAMAIS être plafonné : quelqu'un qui mange
     149 % de sa cible lisait « 100 % » et se croyait exactement dessus. Le cas le pire est le
     kéto, où les protéines sont contraintes et où le dépassement est justement l'information. */
  const pct = target > 0 ? Math.round(eaten / target * 100) : 0;
  const pctBarre = Math.min(100, pct);
  const remaining = Math.max(0, target - eaten);
  const bar = document.getElementById('prot-bar');
  const pctEl = document.getElementById('prot-pct-disp');
  const remEl = document.getElementById('prot-remaining');
  const targEl = document.getElementById('prot-target-disp');
  if (bar) { bar.style.width = pctBarre + '%'; bar.style.background = pct >= 100 ? 'var(--green)' : pct >= 70 ? 'var(--gold)' : 'var(--red)'; }
  if (pctEl) { pctEl.textContent = pct + '%'; pctEl.style.color = pct >= 100 ? 'var(--green)' : pct >= 70 ? 'var(--gold)' : 'var(--red)'; }
  if (remEl) remEl.textContent = (target > 0) ? (remaining + 'g') : '—';
  /* ⛔ Sans profil, la cible protéique n'existe pas : « 0g » se lirait comme un objectif de
     zéro gramme, ce qui est un fait faux et pas seulement une case vide (R29). */
  if (targEl) targEl.textContent = (target > 0) ? (target + 'g') : '—';
  /* ⭐ ON NOMME LA SOURCE (ft-v969) — Michel : *« sur cette image c'est la portion ou juste le
     nombre de protéine ? »*. **La question montrait le trou** : le champ ne dit pas QUI le
     remplit. Quand le Journal porte des protéines, le champ reste VIDE (placeholder « 0 »)
     pendant que la barre affiche le vrai total — *deux nombres qui se contredisent, et rien ne
     dit lequel commande*. Même famille que le « 88 g » de ft-v966.
     ⛔ CETTE LIGNE NE CALCULE RIEN : elle relit `eaten` et dit d'où il sort (R2). */
  const srcEl = document.getElementById('prot-src');
  if (srcEl) {
    if (_saisi!==''&&_saisi!=null) {
      srcEl.textContent = '✍️ Chiffre que tu as tapé — efface le champ pour reprendre ton Journal.';
      srcEl.style.display = 'block';
    } else if (_duJournal > 0) {
      srcEl.textContent = '🍽️ '+Math.round(_duJournal)+' g lus dans ton Journal du jour — tape un nombre ici pour le remplacer.';
      srcEl.style.display = 'block';
    } else {
      /* ⛔ RIEN NOTÉ : on ne dit pas « 0 g lus dans ton Journal », ce qui se lirait comme un
         constat alors que c'est simplement une journée qui commence (R24). */
      srcEl.textContent = 'Rien de noté aujourd\'hui — ça se remplit tout seul depuis le Journal, ou tape ton total ici. En grammes de protéines, pas en poids d\'aliment.';
      srcEl.style.display = 'block';
    }
  }
}

// ─── ONBOARDING ──────────────────────────────────────────────
/* ⛔ `_obGender` PART VIDE (ft-v1040) : une valeur par défaut rend la question invisible —
   on ne peut plus distinguer une réponse d'un silence. L'étape 3 bloque tant qu'elle n'est
   pas remplie, et les deux écritures vers `S.gender` sont gardées : une chaîne vide
   n'atteint JAMAIS l'état, sinon l'asymétrie de `state.js` deviendrait atteignable. */
let _obStep=1,_obGender='',_obGoal='muscle',_obLevel='',_obDataRestored=false;
let _obPlace='',_obTime='',_obFreq=''; // écran « Ton entraînement » (ft-v604) → écrit dans S.coachQuiz.answers
const _OB_GOALS={muscle:'ob-gm',perte:'ob-gp',recomp:'ob-gr',force:'ob-gf',equilibre:'ob-ge',endurance:'ob-gen'};
const _OB_LEVELS={debutant:'ob-lv-d',intermediaire:'ob-lv-i',confirme:'ob-lv-c'};

function _initOb0(){
  if(_isStandalone())return;
  if(_isIOSInApp())return; // navigateur in-app → géré par le banner
  if(_isFirefoxAndroid())return; // pas de prompt disponible
  const isIOS=_isIOS;
  const ios=document.getElementById('ob0-ios');
  const android=document.getElementById('ob0-android');
  if(ios)ios.style.display=isIOS?'flex':'none';
  if(android)android.style.display=isIOS?'none':'flex';
  const ob1=document.getElementById('ob-1');
  if(ob1)ob1.classList.remove('ob-active');
  const ob0=document.getElementById('ob-0');
  if(ob0)ob0.classList.add('ob-active');
  window._obInstallVu=true;   // l'invitation d'installation vient d'être montrée : pas de seconde à la fin
  _obStep=0;
  for(let i=1;i<=7;i++){const d=document.getElementById('od-'+i);if(d)d.classList.remove('ob-active');}
}

function ob0Install(){
  if(window._deferredInstall){
    window._deferredInstall.prompt();
    window._deferredInstall.userChoice.then(r=>{
      window._deferredInstall=null;
      if(r&&r.outcome==='accepted')obGoTo(1);
    });
  } else {
    const fb=document.getElementById('ob0-android-fallback');
    if(fb)fb.style.display='block';
    const btn=document.getElementById('ob0-install-btn');
    if(btn){btn.textContent='Voir les instructions ↑';btn.disabled=true;btn.style.opacity='.5';}
  }
}

function initOnboarding(){
  if(document.documentElement.classList.contains('ob-done'))return;
  // Objectif « Perte de gras + muscle » (recomposition) réservé aux testeurs pour l'instant
  const _obgr=document.getElementById('ob-gr');
  if(_obgr)_obgr.style.display=((typeof _isNutriBeta==='function')&&_isNutriBeta())?'':'none';
  const emailInp=document.getElementById('ob-email');
  if(emailInp){emailInp.setAttribute('enterkeyhint','done');emailInp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();obDoRestore();}});}
  // étape 3 « on se présente » : prénom → Continuer (le reste = collecte paresseuse)
  const nameInp=document.getElementById('ob-name');
  if(nameInp){
    nameInp.setAttribute('enterkeyhint','done');
    nameInp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); obNext(4); } });
  }
  const emailFinal=document.getElementById('ob-email-final');
  if(emailFinal){emailFinal.setAttribute('enterkeyhint','done');emailFinal.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();obCheckEmailAndFinish();}});}
  _initOb0();
}

function obGoTo(step){
  const prev=document.getElementById('ob-'+_obStep);
  if(prev){prev.classList.remove('ob-active');prev.classList.add('ob-prev');}
  setTimeout(()=>{if(prev)prev.classList.remove('ob-prev');},400);
  const next=document.getElementById('ob-'+step);
  if(next){next.classList.add('ob-active');}
  if(step===5){const ef=document.getElementById('ob-email-final');if(ef&&S.email)ef.value=S.email;}
  _obStep=step;
  // ordre : ob-1 (compte) → ob-3 (prénom+sexe) → ob-4 (objectif) → ob-2 (niveau) → ob-6 (blessure) → ob-7 (entraînement) → ob-5 (email)
  const dotMap={1:1,3:2,4:3,2:4,6:5,7:6,5:7};
  const dotNum=dotMap[step]||0;
  for(let i=1;i<=7;i++){const d=document.getElementById('od-'+i);if(d)d.classList.toggle('ob-active',dotNum>0&&i===dotNum);}
}

function obNext(step){
  if(_obStep===3){
    // On se présente : prénom + sexe seulement (âge/taille/poids → collecte paresseuse)
    const name=(document.getElementById('ob-name').value||'').trim();
    if(name){
      S.name=name;
      const cta=document.getElementById('ob-cta-title');
      if(cta)cta.textContent='C\'est parti, '+name+' !';
    }
    /* ⛔⛔ BLOQUANT (décision de Michel) : on ne passe pas sans avoir répondu. Sans ça,
       « ♂ Homme » pré-coché faisait passer un silence pour un choix — et une femme qui ne
       tape rien était calculée en homme, à 257 kcal/jour près. */
    if(!_obGender){
      const hint=document.getElementById('ob-gender-hint');
      if(hint)hint.style.display='';
      const row=document.querySelector('#ob-3 .ob-gbrow');
      if(row&&row.scrollIntoView)try{row.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}
      return;                                   // ⛔ on NE change pas d'étape
    }
    S.gender=_obGender;
  }else if(_obStep===2){
    // étape Niveau (son propre écran) — le niveau est déjà posé par obSetLevel
    if(_obLevel)S.level=_obLevel;
  }else if(_obStep===4){
    _goalSet(_obGoal,'inscription');   // ⛔ 'inscription' = pas un changement, rien n'est journalisé (ft-v1010)
  }else if(_obStep===6){
    // étape Blessure/zone fragile → Profil Santé (le Gardien la lira)
    _obApplyInjuries();
  }else if(_obStep===7){
    // étape « Ton entraînement » → questionnaire (Milo l'a d'emblée, ne redemande plus)
    _obApplyTraining();
  }
  if(step===5){
    const emailSec=document.getElementById('ob-email-section');
    if(emailSec)emailSec.style.display='';
  }
  obGoTo(step);
}
// Blessure à l'inscription (optionnel) : zones stockées dans S.healthProfile.notes → le Gardien les protège
const _OB_INJ_BTN={'épaule':'ob-inj-epaule','trapèze':'ob-inj-trapeze','nuque':'ob-inj-nuque','pectoraux':'ob-inj-pectoraux','coude':'ob-inj-coude','poignet':'ob-inj-poignet','bas du dos':'ob-inj-dos','abdos':'ob-inj-abdos','hanche':'ob-inj-hanche','fessier':'ob-inj-fessier','cuisse':'ob-inj-cuisse','ischio':'ob-inj-ischio','adducteur':'ob-inj-adducteur','genou':'ob-inj-genou','mollet':'ob-inj-mollet','cheville':'ob-inj-cheville'};
// Zones latérales (peuvent avoir un côté gauche/droite/les deux) — les centrales (nuque, bas du dos, abdos) n'en ont pas.
const _OB_INJ_LAT={'épaule':1,'trapèze':1,'pectoraux':1,'coude':1,'poignet':1,'hanche':1,'fessier':1,'cuisse':1,'ischio':1,'adducteur':1,'genou':1,'mollet':1,'cheville':1};
let _obInjuries=[];
let _obInjSide={}; // zone -> 'L'|'R'|'both'
function obToggleInjury(zone){
  let added=false;
  if(zone==='none'){_obInjuries=[];_obInjSide={};}
  else{const i=_obInjuries.indexOf(zone);if(i>=0){_obInjuries.splice(i,1);delete _obInjSide[zone];}else{_obInjuries.push(zone);added=true;if(_OB_INJ_LAT[zone])_obInjSide[zone]='both';}}
  const none=document.getElementById('ob-inj-none');if(none)none.classList.toggle('ob-sel',_obInjuries.length===0);
  Object.keys(_OB_INJ_BTN).forEach(z=>{const el=document.getElementById(_OB_INJ_BTN[z]);if(el)el.classList.toggle('ob-sel',_obInjuries.indexOf(z)>=0);});
  _obRenderInjSide();
  // Quand on sélectionne une zone latérale, amener le sélecteur G/D à l'écran (fini le « il faut descendre »).
  if(added&&_OB_INJ_LAT[zone]){try{setTimeout(()=>{const b=document.getElementById('ob-inj-side');if(b&&b.scrollIntoView)b.scrollIntoView({behavior:'smooth',block:'nearest'});},60);}catch(e){}}
}
function obSetInjSide(zone,side){_obInjSide[zone]=side;_obRenderInjSide();}
function _obRenderInjSide(){
  const box=document.getElementById('ob-inj-side');if(!box)return;
  const lat=_obInjuries.filter(z=>_OB_INJ_LAT[z]);
  if(!lat.length){box.innerHTML='';return;}
  const rows=lat.map(z=>{
    const cur=_obInjSide[z]||'both';
    const b=(val,lbl)=>'<button class="ds-side'+(cur===val?' on':'')+'" onclick="obSetInjSide(\''+z+'\',\''+val+'\')">'+lbl+'</button>';
    return '<div class="ds-siderow"><span class="ds-sidelbl" style="text-transform:capitalize;">'+z+'</span>'+b('L','G')+b('R','D')+b('both','Les 2')+'</div>';
  }).join('');
  box.innerHTML='<div class="ds-sub" style="margin-top:12px;text-align:left;">Un côté en particulier ?</div>'+rows;
}
function _obApplyInjuries(){
  if(!_obInjuries.length)return;
  S.healthProfile=S.healthProfile||{};
  const parts=_obInjuries.map(z=>{const s=_obInjSide[z];return z+(s==='L'?' (côté gauche)':s==='R'?' (côté droit)':'');});
  const txt='Zones fragiles : '+parts.join(', ')+'.';
  S.healthProfile.notes=S.healthProfile.notes?(S.healthProfile.notes+' '+txt):txt;
}

// Écran « Ton entraînement » (ft-v604) — lieu / durée / fréquence, boutons cliquables.
// On réutilise les questions EXISTANTES du questionnaire (place/time/freq) → Milo les lit
// déjà via _coachQuizContext. But : Milo a l'info d'emblée et ne redemande plus (fix structurel).
function _obTrainPick(kind,val,ids){
  if(kind==='place')_obPlace=(_obPlace===val?'':val);
  else if(kind==='time')_obTime=(_obTime===val?'':val);
  else if(kind==='freq')_obFreq=(_obFreq===val?'':val);
  const cur=kind==='place'?_obPlace:kind==='time'?_obTime:_obFreq;
  Object.entries(ids).forEach(([v,id])=>{const el=document.getElementById(id);if(el)el.classList.toggle('ob-sel',v===cur);});
}
function obSetPlace(v){_obTrainPick('place',v,{salle:'ob-pl-salle',basic:'ob-pl-basic',maison:'ob-pl-maison',pdc:'ob-pl-pdc'});}
function obSetTime(v){_obTrainPick('time',v,{'30':'ob-tm-30','45':'ob-tm-45','60':'ob-tm-60','90':'ob-tm-90'});}
function obSetFreq(v){_obTrainPick('freq',v,{'1':'ob-fr-1','3':'ob-fr-3','4':'ob-fr-4','5':'ob-fr-5'});}
function _obApplyTraining(){
  const ans={};
  if(_obPlace)ans.place=_obPlace;
  if(_obTime)ans.time=_obTime;
  if(_obFreq)ans.freq=_obFreq;
  if(!Object.keys(ans).length)return; // rien renseigné → on ne force rien (écran optionnel)
  S.coachQuiz=S.coachQuiz||{answers:{},done:false};
  S.coachQuiz.answers=Object.assign({},S.coachQuiz.answers||{},ans);
  if(!S.coachQuiz.date)S.coachQuiz.date=(typeof today==='function'?today():new Date().toISOString().slice(0,10));
  try{persist();}catch(e){}
}

function obSetGender(g){
  _obGender=g;
  const hint=document.getElementById('ob-gender-hint'); if(hint)hint.style.display='none';
  document.getElementById('ob-gt-h').classList.toggle('ob-sel',g==='H');
  document.getElementById('ob-gt-f').classList.toggle('ob-sel',g==='F');
}

function obSetGoal(g){
  _obGoal=g;
  Object.values(_OB_GOALS).forEach(id=>{const el=document.getElementById(id);if(el)el.classList.remove('ob-sel');});
  const el=document.getElementById(_OB_GOALS[g]);if(el)el.classList.add('ob-sel');
}

function obSetLevel(l){
  _obLevel=l;
  Object.values(_OB_LEVELS).forEach(id=>{const el=document.getElementById(id);if(el)el.classList.remove('ob-sel');});
  const el=document.getElementById(_OB_LEVELS[l]);if(el)el.classList.add('ob-sel');
}

function obShowRestore(){
  document.getElementById('ob-1-choice').style.display='none';
  const r=document.getElementById('ob-1-restore');
  r.style.display='flex';
  setTimeout(()=>{const e=document.getElementById('ob-email');if(e)e.focus();},120);
}

function obHideRestore(){
  document.getElementById('ob-1-restore').style.display='none';
  document.getElementById('ob-1-choice').style.display='flex';
}

async function obDoRestore(){
  const email=(document.getElementById('ob-email').value||'').trim();
  if(!email){toast('Entre ton adresse email','error');return;}
  if(!_obEmailValide(email)){toast('Cet email ne semble pas valide (exemple : prenom@gmail.com)','error');return;}
  if(!S.url){toast('URL Google Sheets manquante','error');return;}
  /* 🔐 AUTH-NEW-DEVICE-01 — l'email est posé AVANT la réponse (comme avant), donc l'attente de restauration aussi :
     tant que ce compte n'est ni récupéré ni déclaré introuvable, rien ne part vers le cloud à son nom. */
  S.email=email;_restauPoser();persist();
  toast('Restauration en cours…','info');
  try{
    const data=await _fetchRestoreRaw(email,_OB_DELAI_MS);   // ONBOARDING-QUICK-01 : borné, comme COMMENCER
    if(data&&data.error==='auth'){ const hadCode=!!_authCode(); if(hadCode)_setAuthCode(''); _obShowCodePrompt(hadCode&&!data.needsCode,!!data.needsCode); return; }
    if(data&&data.status==='not_found')_restauResolue();   // vraiment introuvable : l'absence est résolue
    if(!data||data.error||data.status==='not_found'){toast(data&&data.error?data.error:'Aucun profil trouvé pour cet email. Enregistre d\'abord ton profil depuis l\'appli.','error');return;}
    _obDataRestored=true;
    _applyRestoreData(data);
    _restauResolue();
    const cta=document.getElementById('ob-cta-title');
    if(cta)cta.textContent=S.name?'Content de te revoir, '+S.name+' ! 💪':'Content de te revoir ! 💪';
    const emailSec=document.getElementById('ob-email-section');
    if(emailSec)emailSec.style.display='none';
    obGoTo(5);
    toast('Profil restauré ✅','success');
  }catch(e){toast((e&&e.name==='AbortError')?'Le serveur ne répond pas — réessaie dans un instant.':e.message,'error');}
}

/* 🔐 AUTH-NEW-DEVICE-01 — LE COMPTE EXISTE MAIS N'A PAS DE CODE (`needsCode`). Lui réclamer « ton code perso », c'est
   l'envoyer chercher un code qui n'existe pas (impasse mesurée par l'audit du 06/10). On propose le parcours EXISTANT :
   « Protéger mon compte » (code reçu par email + code perso), puis la récupération se fait toute seule
   (`_reprendreApresProtection`). Aucun mécanisme nouveau. */
/* 🔐 AUTH-SIGNUP-STRICT-01 — ⛔ LE TEXTE NE DIT PLUS « CE COMPTE EXISTE DÉJÀ ». Mesuré sur le vrai Code.js : en lecture
   stricte (défaut quand `LECTURE_STRICTE` manque), `_lectureAutorisee_` passe AVANT la recherche du compte — un email INCONNU
   reçoit lui aussi `needsCode`. L'app ne peut donc pas savoir si le compte existe : elle demande la seule chose vraie dans les
   deux cas, la preuve que l'email est à la personne. Après cette preuve, le serveur sait répondre : profil → restauré,
   introuvable → compte neuf (`_reprendreApresProtection`). */
function _obTexteSansCode(){
  return '<div style="font-size:13.5px;color:var(--gold);font-weight:700;line-height:1.45;margin-bottom:6px;">🔒 Confirme cet e-mail pour continuer.</div>'
    +'<div style="font-size:13px;color:var(--t2);line-height:1.45;margin-bottom:8px;">Nouveau compte ou compte existant, on vérifie d\'abord que l\'e-mail est bien à toi : un code arrive par email, tu choisis ton code perso. Si un profil existe, il revient ; sinon ton compte est créé. Rien n\'est écrit d\'ici là.</div>'
    +'<button class="btn btn-red" onclick="openProtect()" style="width:100%;padding:14px;font-size:16px;">🔒 Confirmer mon e-mail et continuer</button>';
}
// Onboarding : compte protégé → demander le code perso et réessayer
function _obShowCodePrompt(wrong,sansCode){
  const host=document.getElementById('ob-1-restore');if(!host)return;
  let el=document.getElementById('ob-code-wrap');
  if(!el){el=document.createElement('div');el.id='ob-code-wrap';el.style.marginTop='10px';host.appendChild(el);}
  if(sansCode){ window._obProtectionDepuis='restaurer'; el.innerHTML=_obTexteSansCode(); return; }
  el.innerHTML='<div style="font-size:13px;color:var(--gold);font-weight:700;margin-bottom:6px;line-height:1.4;">'+(wrong?'❌ Code incorrect.':'🔒 Ce compte est protégé.')+' Entre ton code perso&nbsp;:</div>'
    +'<input class="ob-inp" id="ob-code-inp" type="password" inputmode="numeric" autocomplete="off" placeholder="Ton code" style="font-size:16px;">'
    +'<button class="btn btn-red" onclick="_obSubmitCode()" style="width:100%;margin-top:8px;padding:14px;font-size:16px;">Valider le code</button>';
  const c=document.getElementById('ob-code-inp');
  if(c){setTimeout(()=>c.focus(),120);c.addEventListener('keydown',e=>{if(e.key==='Enter')_obSubmitCode();});}
}
// AUTH-NEW-DEVICE-01 : même geste que _obSubmitCode, depuis l'écran « COMMENCER » (on revérifie, on ne suppose rien)
function _obCodeFinal(){
  const c=document.getElementById('ob-code-final');const code=(c?c.value:'').trim();
  if(!code){toast('Entre ton code','error');return;}
  _setAuthCode(code);_obEmailMsg('');obCheckEmailAndFinish();
}
function _obSubmitCode(){
  const c=document.getElementById('ob-code-inp');const code=(c?c.value:'').trim();
  if(!code){toast('Entre ton code','error');return;}
  _setAuthCode(code);obDoRestore();
}
/* 🚪 ONBOARDING-QUICK-01 — UN EMAIL MANIFESTEMENT FAUX EST REFUSÉ AVANT TOUT APPEL. Pas un validateur RFC : un
   « @ », un domaine avec un point, pas d'espace. L'email reste FACULTATIF (vide = accepté). */
function _obEmailValide(e){ return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(String(e||'').trim()); }
const _OB_DELAI_MS=7000;   // même famille que _silentCloudRestore (5 s) : au-delà, on rend la main
let _obEnvoi=false;        // un seul envoi, même avec un double tap ou la touche Entrée
function _obEmailMsg(html){ const m=document.getElementById('ob-email-msg'); if(!m)return; m.innerHTML=html||''; m.style.display=html?'':'none'; }
function obContinuerSansEmail(){
  const f=document.getElementById('ob-email-final'); if(f)f.value='';
  _obEmailMsg(''); finishOnboarding();
}
async function obCheckEmailAndFinish(){
  if(_obEnvoi)return;
  const emailFinal=(document.getElementById('ob-email-final')||{}).value.trim();
  if(!emailFinal){_obEnvoi=true;finishOnboarding();return;}
  if(!_obEmailValide(emailFinal)){
    _obEmailMsg('Cet email ne semble pas valide (exemple : prenom@gmail.com). Corrige-le, ou laisse le champ vide pour continuer sans sauvegarde.');
    return;
  }
  _obEmailMsg('');
  const btn=document.getElementById('ob-start-btn');
  _obEnvoi=true;
  btn.disabled=true;btn.textContent='Vérification…';
  try{
    const data=await _fetchRestoreRaw(emailFinal,_OB_DELAI_MS);
    if(data&&data.status==='ok'){
      // Compte existant → restauration automatique + entrée directe
      S.email=emailFinal;persist();
      _obDataRestored=true;
      _applyRestoreData(data);
      toast('Profil restauré ✅','success');
      finishOnboarding();
    }else if(data&&data.status==='not_found'){
      finishOnboarding();          // vraiment introuvable : nouveau compte, comme avant
    }else if(data&&data.error==='auth'){
      /* 🔐 AUTH-NEW-DEVICE-01 — ⛔ AVANT : ce refus tombait dans le `else` ci-dessus et l'inscription se terminait comme un
         COMPTE NEUF → `saveProfile` de bienvenue puis instantanés à l'email seul (transition S1 encore ouverte) : 20 séances
         en ligne → 1, mesuré sur le vrai Code.js. Le compte EXISTE : on le garde en attente (aucune écriture cloud, garde
         central COOKIE-PROFILE-01), on ne termine PAS l'inscription, et on propose la seule sortie qui le récupère. */
      S.email=emailFinal;_restauPoser();persist();
      _obEnvoi=false;btn.disabled=false;btn.textContent='⚡ COMMENCER';
      const hadCode=!!_authCode(); if(hadCode)_setAuthCode('');
      const autre=' — ou <span onclick="obContinuerSansEmail()" style="text-decoration:underline;cursor:pointer;">continue sans email</span>.';
      if(data.needsCode){ window._obProtectionDepuis='commencer'; _obEmailMsg(_obTexteSansCode()+'<div style="font-size:12.5px;margin-top:6px;color:var(--t2);">Ce n\'est pas ton e-mail ? Change-le'+autre+'</div>'); }
      else if(data.blocked) _obEmailMsg('Trop d\'essais sur ce compte — réessaie demain'+autre);
      else _obEmailMsg('🔒 '+(hadCode?'Code incorrect.':'Ce compte est protégé par un code perso.')+' Entre ton code&nbsp;:'
        +'<input class="ob-inp" id="ob-code-final" type="password" inputmode="numeric" autocomplete="off" placeholder="Ton code" style="font-size:16px;margin-top:6px;">'
        +'<button class="btn btn-red" onclick="_obCodeFinal()" style="width:100%;margin-top:8px;padding:14px;font-size:16px;">Valider le code</button>'
        +'<div style="font-size:12.5px;margin-top:6px;color:var(--t2);">Ce n\'est pas ton compte ? Change d\'email'+autre+'</div>');
    }else{
      throw new Error('réponse inattendue');   // erreur serveur : traitée comme le réseau, jamais comme « introuvable »
    }
  }catch(e){
    /* ⛔ AVANT : une erreur ou un réseau qui pend finissait l'inscription comme un PROFIL NEUF avec cet email — donc
       un `saveProfile` envoyé sans savoir si le compte existait déjà (et « Vérification… » pouvait rester affiché
       indéfiniment). Maintenant : on rend la main, on le DIT, et la personne choisit — réessayer, ou continuer
       sans email (aucune écriture cloud à l'aveugle). */
    _obEnvoi=false;
    btn.disabled=false;btn.textContent='⚡ COMMENCER';
    _obEmailMsg('Impossible de vérifier ton email pour l\'instant (réseau). <b>Réessaie</b> avec « COMMENCER », ou <span onclick="obContinuerSansEmail()" style="text-decoration:underline;cursor:pointer;">continue sans email</span> (pas de sauvegarde pour l\'instant — tu pourras l\'ajouter dans ton Profil).');
  }
}

function finishOnboarding(){
  const btn=document.getElementById('ob-start-btn');
  if(btn){btn.style.display='';btn.disabled=false;btn.textContent='⚡ COMMENCER';}
  /* ⛔ `if(_obGender)` : une chaîne vide n'atteint jamais `S.gender` (ft-v1040). L'étape 3
     bloque déjà, mais un futur chemin qui la contournerait ne doit pas poser une valeur que
     `state.js` interprète différemment selon l'endroit. */
  if(!_obDataRestored){_goalSet(_obGoal,'inscription');if(_obGender)S.gender=_obGender;}
  const emailFinal=(document.getElementById('ob-email-final')||{}).value||'';
  /* 🛡️ COOKIE-PROFILE-01 : l'inscription TRANCHE l'attente — soit l'email a été vérifié (restauré ou introuvable) par
     obCheckEmailAndFinish, soit la personne a vidé le champ : alors l'email venu du cookie ne reste PAS en douce. */
  if(typeof _restauAttendue==='function'&&_restauAttendue()){ if(!emailFinal.trim()){S.email='';_oublierEmailLocal();} _restauResolue(); }   // AUTH-CLOUD-CLOSURE-01 (D1) : l'ancien compte ne revient pas au rechargement
  if(emailFinal&&!S.email){S.email=emailFinal.trim();}
  else if(emailFinal){S.email=emailFinal.trim();}
  persist();
  if(S.email&&S.url&&!_obDataRestored){
    // Nouveau profil uniquement — si restauration depuis cloud, on ne réécrit JAMAIS le Sheet
    const p={action:'saveProfile',email:S.email,name:S.name,bw:S.bw,age:S.age,height:S.height,gender:S.gender,goal:S.goal,level:S.level||'',targetWeight:S.targetWeight||0,bday:S.bday||'',activityLevel:S.activityLevel,workType:S.workType,smoker:S.smoker,neck:S.neck,waist:S.waist,hip:S.hip,nutritionPhase:S.nutritionPhase,barW:S.barW,defRest:S.defRest,mensCycleStart:S.mensCycleStart,mensCycleDur:S.mensCycleDur,contraception:S.contraception||'',customExercises:S.customExercises,healthProfile:S.healthProfile,authCode:_authCode(),token:_ftToken(),welcome:true};
    fetch(S.url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p)}).catch(()=>{});
    // Confirmation d'email (soft) : on envoie un code en fond — l'inscription n'est JAMAIS bloquée
    if(!S.emailVerified){ try{ _sendEmailConfirm(true); }catch(e){} }
  }
  localStorage.setItem('ft4_ob2','1');
  _wnPremiereArrivee(true);   // nouvel inscrit ou compte restauré : l'historique des nouveautés ne lui est pas jeté au visage
  document.documentElement.classList.add('ob-done');
  const ob=document.getElementById('onboarding');
  if(ob){ob.style.transition='opacity .4s';ob.style.opacity='0';setTimeout(()=>{ob.style.display='none';ob.style.opacity='';ob.style.transition='';},400);}
  renderHome();renderNutrition();renderSetup();
  /* 🚪 ONBOARDING-QUICK-01 — LE GUIDE (≈ 50 diapos) NE S'OUVRE PLUS TOUT SEUL : il reste dans le Menu. Un nouvel
     arrivant qui vient de remplir l'inscription n'a pas à traverser l'historique de l'app (R24 : informer sans bloquer).
     ⛔ Et l'invitation d'installation ne revient pas si l'écran d'accueil de l'inscription l'a déjà montrée. */
  if(!window._obInstallVu) setTimeout(showInstallPrompt,1400);
}

// ── Confirmation d'email (soft) — bonus sécurité, ne bloque JAMAIS l'app ──
function _sendEmailConfirm(silent){
  if(!S.email||!S.url)return;
  fetch(S.url,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'sendConfirmCode',email:S.email})})
    .then(r=>r.json()).then(d=>{
      if(silent)return;
      if(d&&d.status==='ok')toast('📧 Code envoyé — regarde ta boîte mail','success');
      else toast('Envoi impossible pour l\'instant, réessaie plus tard','error');
    }).catch(()=>{ if(!silent)toast('Réseau indisponible','error'); });
}
function openEmailConfirm(){
  if(S.emailVerified){ if(typeof toast==='function')toast('Ton email est déjà confirmé ✅','info'); return; }
  if(!S.email){ if(typeof toast==='function')toast('Ajoute d\'abord ton email dans le profil','info'); return; }
  const em=document.getElementById('ec-email'); if(em)em.textContent=S.email;
  const inp=document.getElementById('ec-code'); if(inp)inp.value='';
  const ov=document.getElementById('ov-email-confirm'); if(ov)ov.classList.add('open');
  _sendEmailConfirm(true); // (re)envoie un code à l'ouverture (respecte le cooldown serveur)
}
function closeEmailConfirm(){ const ov=document.getElementById('ov-email-confirm'); if(ov)ov.classList.remove('open'); }
function resendEmailConfirm(){ _sendEmailConfirm(false); }
function verifyEmailCode(){
  const inp=document.getElementById('ec-code'); const code=(inp?inp.value:'').trim();
  if(!/^\d{6}$/.test(code)){ toast('Entre le code à 6 chiffres reçu par email','error'); return; }
  if(!S.url){ toast('Hors ligne — réessaie connecté','error'); return; }
  const btn=document.getElementById('ec-verify-btn'); if(btn){btn.disabled=true;btn.textContent='Vérification…';}
  const _compteVerifie=S.email;
  fetch(S.url,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'verifyConfirmCode',email:_compteVerifie,code:code})})
    .then(r=>r.json()).then(d=>{
      if(btn){btn.disabled=false;btn.textContent='Vérifier';}
      /* 🔐 AUTH-NEW-DEVICE-01 — le serveur rend un jeton d'appareil ici (S1, `handleVerifyConfirmCode_`) : c'est la
         2ᵉ preuve prévue par le dossier S1 (§3). Le client le JETAIT — un seul propriétaire, `_setFtToken`. */
      if(d&&d.status==='ok'){ if(d.token&&S.email===_compteVerifie)_setFtToken(d.token); S.emailVerified=true; persist(); closeEmailConfirm(); _renderEmailVerifyCard(); toast('✅ Email confirmé, merci !','success'); }
      else if(d&&d.status==='expired'){ toast('Code expiré — renvoie-en un nouveau','error'); }
      else if(d&&d.status==='toomany'){ toast('Trop d\'essais — renvoie un nouveau code','error'); }
      else if(d&&d.status==='nocode'){ toast('Aucun code en attente — clique « Renvoyer »','error'); }
      else { toast('Code incorrect, réessaie','error'); }
    }).catch(()=>{ if(btn){btn.disabled=false;btn.textContent='Vérifier';} toast('Réseau indisponible','error'); });
}
/* ⛔⛔ ft-v1091 — UN SEUL PROPRIÉTAIRE DE `#email-verify-card` (R2).
   DEUX fonctions écrivaient dans le même emplacement : celle-ci et
   `_renderAuthRefusCard()`. Or `renderSetup()` appelle celle-ci → **ouvrir
   l'onglet Profil effaçait le bandeau « Sauvegarde en ligne en pause »**,
   c'est-à-dire l'écran même où ce bandeau vit. Mesuré : peint au démarrage,
   puis remplacé par le bouton jaune « confirme ton e-mail » dès la navigation.
   ⚠️ Et le remplaçant est pire que rien : il envoie chercher au MAUVAIS endroit
   (confirmer un e-mail, quand le vrai problème est un code perso absent).
   👉 ft-v788 avait rendu le refus visible ; il redevenait silencieux au 1ᵉʳ
   changement d'écran. *Un avertissement qu'un autre rendu efface n'est pas un
   avertissement.* Le refus PASSE DEVANT : une copie en ligne à l'arrêt compte
   plus qu'un rappel d'e-mail. */
function _refusAuthEnCours(){
  /* ⭐ SE GUÉRIT TOUT SEUL : un appareil qui A le code n'est plus refusé.
     Sans cette garde, un drapeau périmé deviendrait un bandeau rouge PERMANENT —
     exactement le piège que ft-v788 nommait déjà (« enregistrer un code faux
     rendrait le bandeau permanent sans jamais rien débloquer »). */
  try{ if(typeof _authCode==='function' && _authCode()) return false; }catch(e){}
  if(window._ftAuthRefusee) return true;
  /* ⚠️ `ft4_auth_refus` était ÉCRIT depuis ft-v788 et relu par PERSONNE — une donnée
     morte (R5). Il existe pour survivre à un rechargement : au démarrage suivant,
     hors ligne ou avant que le serveur réponde, le refus doit encore se voir. */
  try{ return !!localStorage.getItem('ft4_auth_refus'); }catch(e){ return false; }
}
function _renderEmailVerifyCard(){
  const el=document.getElementById('email-verify-card'); if(!el)return;
  if(_refusAuthEnCours()){ try{ _renderAuthRefusCard(); }catch(e){} return; }
  if(!S.email){ el.innerHTML=''; return; }
  // Compte protégé (code perso) = email déjà vérifié → pas de prompt redondant.
  if(_authCode()){ el.innerHTML=''; return; }
  if(S.emailVerified){
    el.innerHTML='<div style="display:flex;align-items:center;gap:7px;justify-content:center;font-size:13px;color:var(--green);font-weight:700;padding:8px;">✅ Email confirmé</div>';
    return;
  }
  el.innerHTML='<button class="btn" onclick="openEmailConfirm()" style="width:100%;background:rgba(234,179,8,.10);border:1.5px solid rgba(234,179,8,.4);color:var(--gold);font-size:13.5px;font-weight:700;padding:13px;border-radius:14px;touch-action:manipulation;">📧 Confirme ton email — sécurise ta sauvegarde</button>';
}

// ─── LE REFUS D'AUTHENTIFICATION SE VOIT (ft-v788) ───────────────────────────────────────
// Le serveur refuse la lecture/écriture cloud quand le compte porte un code perso et que
// l'appareil ne l'a pas. Avant, ce refus tombait dans un `else` vide : rien à l'écran, synchro
// morte en silence. On réutilise l'emplacement de la carte « vérifier ton e-mail » (R13 :
// enrichir l'existant plutôt que créer un deuxième bandeau qui lui ferait concurrence).
// ⚠️ On ne touche à AUCUNE donnée locale : la séance du jour reste sur le téléphone, toujours
// (règle d'or #3). Ce qui est en pause, c'est la copie en ligne — et on le dit.
function _renderAuthRefusCard(){
  const el=document.getElementById('email-verify-card'); if(!el)return;
  // ⚠️ DEUX MESSAGES, PAS UN (ft-v789). Réclamer « ton code » à quelqu'un qui n'en a jamais posé,
  // c'est le laisser chercher un truc qui n'existe pas — la meilleure façon qu'il abandonne.
  /* ⚠️ ft-v1091 — APRÈS UN RECHARGEMENT, `window._ftAuthNeedsCode` n'existe plus.
     C'est précisément à ça que sert la valeur stockée (`'new'` ou `'1'`), écrite
     depuis ft-v788 et jamais relue : sans elle, on réclamerait « ton code » à
     quelqu'un qui n'en a jamais posé — le défaut que ft-v789 avait corrigé.
     ⚠️⚠️ ET MA 1ʳᵉ VERSION A FAIT ROUGIR UN TÉMOIN DE ft-v789 : j'avais mis `_ftAuthRefusee`
     en garde du choix, alors que ce drapeau dit *« y a-t-il un refus »*, pas *« de quel refus
     s'agit-il »*. Deux questions différentes, une seule variable pour les départager → le
     message « protège ton compte » disparaissait. La mémoire vive gagne dès qu'elle a été
     renseignée ; le stockage n'est le repli QUE lorsqu'il n'y a rien en mémoire. */
  const neuf = (window._ftAuthNeedsCode!==undefined) ? !!window._ftAuthNeedsCode
    : (function(){ try{ return localStorage.getItem('ft4_auth_refus')==='new'; }catch(e){ return false; } })();
  const action = neuf ? 'openProtect()' : '_saisirCodeResync()';
  const texte  = neuf
    ? 'Ta sauvegarde en ligne attend que tu protèges ton compte. Tes données restent sur ce téléphone — appuie pour le faire (2 min).'
    : 'Ce compte est protégé par un code. Tes données restent sur ce téléphone — appuie pour saisir le code.';
  el.innerHTML='<button class="btn" onclick="'+action+'" style="width:100%;background:rgba(239,68,68,.10);'
    +'border:1.5px solid rgba(239,68,68,.45);color:var(--red);font-size:13px;font-weight:700;padding:11px;text-align:left;line-height:1.45;">'
    +'🔒 Sauvegarde en ligne en pause<br><span style="font-weight:500;color:var(--t2);font-size:12px;">'
    +texte+'</span></button>';
}
// Saisie du code sur un appareil qui ne l'a pas. On le VÉRIFIE avant de l'enregistrer :
// enregistrer un code faux rendrait le bandeau permanent sans jamais rien débloquer.
async function _saisirCodeResync(){
  const c=(typeof prompt==='function')?(prompt('Ton code perso (celui qui protège ce compte)')||'').trim():'';
  if(!c)return;
  try{
    const r=await fetch(S.url,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'loadProfile',email:S.email,authCode:c})});
    const d=await r.json();
    if(d&&(d.status==='ok'||d.status==='not_found')){
      _setAuthCode(c);
      try{ localStorage.removeItem('ft4_auth_refus'); }catch(e){}
      window._ftAuthRefusee=false;
      toast('🔓 Code accepté — synchronisation rétablie','success');
      try{ _renderEmailVerifyCard(); }catch(e){}
      if(typeof _cloudSync==='function')_cloudSync();
    } else if(d&&d.blocked){ toast('Trop d\'essais — réessaie demain','error'); }
    else { toast('Code refusé — vérifie-le','error'); }
  }catch(e){ toast('Réseau indisponible — réessaie','error'); }
}

// ─── PROTÉGER MON COMPTE (code perso) ────────────────────────
let _protectStatus=null;
function _protectPost(payload){
  return fetch(S.url,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)}).then(r=>r.json());
}
function _protectErr(d){
  const m={nocode:'Demande d\'abord un code par email',expired:'Code expiré — redemande-en un',toomany:'Trop d\'essais — redemande un code',invalid:'Code email incorrect',court:'Ton code perso : au moins 4 chiffres',params:'Champs manquants'};
  return (d&&m[d.error])||'Une erreur est survenue';
}
// ⚠️ LE BOUTON DISAIT TOUJOURS LA MÊME CHOSE (ft-v790). Michel, capture à l'appui : « je n'ai pas
// retiré mon code perso » — parce que le bouton affichait « Protéger mon compte avec un code »
// alors que son compte ÉTAIT protégé (le serveur l'avait prouvé une heure plus tôt en refusant).
// Le libellé était écrit EN DUR dans index.html et n'était jamais mis à jour : l'état réel ne se
// voyait qu'en ouvrant la fenêtre. *Un écran qui n'affiche pas l'état fait douter de l'état* — et
// sur une protection, douter revient à ne pas s'en servir.
// On se fie au code présent SUR L'APPAREIL, puis à la réponse du serveur si on l'a déjà : aucun
// appel réseau ajouté (règle d'or #4 — l'écran ne doit attendre personne).
function _majBoutonProtect(){
  const b=document.getElementById('btn-protect-account'); if(!b)return;
  const protege = (typeof _protectStatus==='object'&&_protectStatus&&typeof _protectStatus.hasCode==='boolean')
    ? _protectStatus.hasCode : !!(typeof _authCode==='function'&&_authCode());
  b.textContent = protege ? '🔒 Compte protégé — gérer mon code'
                          : '🔒 Protéger mon compte avec un code';
}
function openProtect(){
  if(!S.email){toast('Ajoute d\'abord ton email dans le Profil','info');return;}
  const ov=document.getElementById('ov-protect');if(!ov)return;
  ov.classList.add('open');
  const b=document.getElementById('protect-body');
  if(b)b.innerHTML='<div style="text-align:center;color:var(--t3);padding:24px 0;">Chargement…</div>';
  _protectPost({action:'authStatus',email:S.email})
    .then(d=>{_protectStatus=d&&d.status==='ok'?d:{hasCode:!!_authCode(),emailVerified:!!S.emailVerified};_renderProtect();_majBoutonProtect();})
    .catch(()=>{_protectStatus={hasCode:!!_authCode(),emailVerified:!!S.emailVerified};_renderProtect();_majBoutonProtect();});
}
function closeProtect(){const ov=document.getElementById('ov-protect');if(ov)ov.classList.remove('open');}
/* 🔐 AUTH-NEW-DEVICE-01 — LE CODE VIENT D'ÊTRE POSÉ : L'APPAREIL LE SAIT TOUT DE SUITE, SANS REDÉMARRAGE.
   ① le jeton d'appareil (propriétaire existant `_ftBootstrapJeton`, preuve = le code) → Milo et le miroir le voient ;
   ② le refus d'authentification affiché s'éteint ;
   ③ si ce compte attendait d'être RÉCUPÉRÉ sur cet appareil (`_restauAttendue`), on le récupère maintenant, par les
      chemins de restauration existants — jamais d'envoi avant ; sinon (appareil qui a déjà ses données), sync. */
async function _reprendreApresProtection(){
  try{ await _ftBootstrapJeton(); }catch(e){}
  try{ localStorage.removeItem('ft4_auth_refus'); }catch(e){}
  window._ftAuthRefusee=false;
  if(!(typeof _restauAttendue==='function'&&_restauAttendue())){ if(typeof _cloudSync==='function')_cloudSync(); return; }
  closeProtect();
  if(!localStorage.getItem('ft4_ob2')){
    const e=document.getElementById('ob-email'); if(e)e.value=S.email||'';
    if(window._obProtectionDepuis!=='commencer'){ const f=document.getElementById('ob-email-final'); if(f)f.value=''; }
    try{_obEmailMsg('');}catch(e2){}
    const w=document.getElementById('ob-code-wrap'); if(w)w.innerHTML='';
    /* 🔐 AUTH-SIGNUP-STRICT-01 — venu de « COMMENCER » : la preuve est faite (code posé), on RELIT par le même chemin
       (`obCheckEmailAndFinish`, qui envoie le code) : profil trouvé → restauré et inscription faite ; « introuvable » →
       maintenant une absence EXPLICITE (le serveur a vérifié le code) → inscription neuve terminée, sans 2ᵉ appui.
       ⛔ needsCode / erreur / réseau gardent leur sens : jamais de compte neuf (aucune branche de cette fonction ne change). */
    if(window._obProtectionDepuis==='commencer'){
      window._obProtectionDepuis='';
      const f2=document.getElementById('ob-email-final'); if(f2)f2.value=S.email||'';
      _obEnvoi=false;
      return obCheckEmailAndFinish();
    }
    return obDoRestore();
  }
  if(typeof openRestoreAccount==='function'){ openRestoreAccount(); return doRestoreAccount(); }
}
function _renderProtect(mode){
  const b=document.getElementById('protect-body');if(!b)return;
  const st=_protectStatus||{};
  const inpS='width:100%;box-sizing:border-box;padding:11px 12px;border:1.5px solid var(--sep);border-radius:10px;background:var(--bg2);color:var(--t1);font-size:16px;margin-top:8px;';
  const btnR='width:100%;padding:13px;border:none;border-radius:11px;background:var(--red);color:#fff;font-weight:800;font-size:15px;cursor:pointer;margin-top:12px;touch-action:manipulation;';
  const btnG='width:100%;padding:12px;border:1.5px solid var(--sep);border-radius:11px;background:var(--bg3);color:var(--t2);font-weight:700;font-size:14px;cursor:pointer;margin-top:8px;touch-action:manipulation;';
  // Vue "déjà protégé"
  if(st.hasCode && mode!=='change' && mode!=='disable'){
    b.innerHTML='<div style="background:rgba(48,209,88,.08);border:1px solid rgba(48,209,88,.3);border-radius:12px;padding:14px;text-align:center;color:var(--green);font-weight:700;font-size:15px;">✅ Ton compte est protégé par un code perso.</div>'
      +'<div style="font-size:13px;color:var(--t2);line-height:1.5;margin-top:12px;">Sur un nouveau téléphone, on te demandera ce code pour récupérer tes données. Personne d\'autre ne peut y accéder.</div>'
      +'<button onclick="_renderProtect(\'change\')" style="'+btnG+'">🔑 Changer mon code</button>'
      +'<button onclick="_renderProtect(\'disable\')" style="'+btnG+'color:var(--red);border-color:rgba(255,45,85,.3);">🔓 Désactiver la protection</button>';
    return;
  }
  const isDisable=(mode==='disable');
  const isChange=(mode==='change');
  const title=isDisable?'Désactiver la protection':(isChange?'Changer ton code':'Activer la protection');
  const intro=isDisable
    ?'Pour désactiver, on vérifie que c\'est bien toi : reçois un code par email, puis confirme.'
    :'Pour '+(isChange?'changer ton code':'protéger ton compte')+', on vérifie d\'abord ton email (pour pouvoir te dépanner si tu oublies ton code un jour).';
  b.innerHTML='<div style="font-weight:800;font-size:15px;color:var(--t1);margin-bottom:6px;">'+title+'</div>'
    +'<div style="font-size:13px;color:var(--t2);line-height:1.5;">'+intro+'</div>'
    +'<div style="font-size:12px;color:var(--t3);margin-top:10px;">📧 '+(_escNote(S.email||''))+'</div>'
    +'<button id="protect-send-btn" onclick="protectSendEmail()" style="'+btnG+'">📩 Recevoir le code par email</button>'
    +'<div style="font-size:11px;color:var(--t3);margin-top:6px;text-align:center;">💡 Le code est dans l\'<b>objet du mail</b> — tu peux le lire depuis la notification, <b>sans ouvrir ta boîte</b>.<br>Pas reçu ? Regarde tes <b>spams</b> et marque « non-spam ».</div>'
    +'<div style="font-weight:700;font-size:13px;color:var(--t1);margin-top:14px;">1️⃣ Le code reçu par email</div>'
    +'<div style="font-size:11.5px;color:var(--t3);margin-top:1px;">Les 6 chiffres du mail — temporaire, juste pour vérifier que c\'est toi.</div>'
    +'<input id="protect-emailcode" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="Ex : 483920" style="'+inpS+'">'
    +(isDisable?''
      :'<div style="font-weight:700;font-size:13px;color:var(--t1);margin-top:14px;">2️⃣ TON code perso</div>'
       +'<div style="font-size:11.5px;color:var(--t3);margin-top:1px;">Celui que tu inventes et que tu retiendras (min 4 chiffres).</div>'
       +'<input id="protect-newcode" type="password" inputmode="numeric" autocomplete="new-password" placeholder="Choisis ton code" style="'+inpS+'">'
       // ⚠️ « C'est chiant à faire » (Michel, sur le téléphone de Tatiana, 07/08). On ne touche
       // PAS à la vérification par mail — c'est elle qui empêche quelqu'un de prendre le compte
       // d'un autre en tapant juste son adresse. On enlève seulement ce qui fait RÉFLÉCHIR :
       // inventer un code, et retaper 6 chiffres qu'on vient de lire.
       +'<div style="display:flex;gap:8px;margin-top:8px;">'
       +'<button onclick="_protectCollerCode()" style="flex:1;padding:10px;border:1.5px solid var(--sep);border-radius:10px;background:var(--bg3);color:var(--t2);font-weight:700;font-size:12.5px;cursor:pointer;">📋 Coller le code du mail</button>'
       +'<button onclick="_protectProposerCode()" style="flex:1;padding:10px;border:1.5px solid var(--sep);border-radius:10px;background:var(--bg3);color:var(--t2);font-weight:700;font-size:12.5px;cursor:pointer;">🎲 M\'en proposer un</button>'
       +'</div>')
    +'<button id="protect-activate-btn" onclick="'+(isDisable?'protectDisable()':'protectActivate()')+'" style="'+btnR+(isDisable?'background:var(--red);':'')+'">'+(isDisable?'🔓 Désactiver':(isChange?'✅ Changer mon code':'✅ Activer la protection'))+'</button>'
    +(st.hasCode?'<button onclick="_renderProtect()" style="'+btnG+'">‹ Retour</button>':'');
}
// Colle les 6 chiffres du presse-papier dans le champ « code reçu par email ».
// ⚠️ On EXTRAIT les 6 chiffres au lieu de coller tel quel : on copie souvent la ligne entière
// de l'objet du mail (« Force Tracker — ton code de confirmation : 483920 »).
async function _protectCollerCode(){
  try{
    const t=await navigator.clipboard.readText();
    const m=String(t||'').match(/\d{6}/);
    if(!m){ toast('Pas de code à 6 chiffres dans le presse-papier','info'); return; }
    const inp=document.getElementById('protect-emailcode');
    if(inp){ inp.value=m[0]; toast('Code collé ✅','success'); }
  }catch(e){ toast('Copie le code, puis réessaie','info'); }
}
// Propose un code perso au hasard et l'AFFICHE en clair : celui qui doit le retenir doit
// pouvoir le lire. On ne l'impose pas — le champ reste modifiable.
function _protectProposerCode(){
  let c=''; for(let i=0;i<4;i++) c+=Math.floor(Math.random()*10);
  const inp=document.getElementById('protect-newcode');
  if(!inp)return;
  inp.type='text'; inp.value=c;   // en clair : un code qu'on ne voit pas ne se retient pas
  toast('Ton code : '+c+' — note-le','info');
}
function protectSendEmail(){
  const btn=document.getElementById('protect-send-btn');
  if(btn){btn.disabled=true;btn.textContent='Envoi…';}
  _protectPost({action:'sendConfirmCode',email:S.email})
    .then(d=>{
      if(d&&d.cooldown)toast('Patiente 1 min avant un nouvel envoi','info');
      else toast('Code envoyé 📩 (checke tes spams)','success');
      if(btn){btn.disabled=false;btn.textContent='📩 Renvoyer le code';}
    })
    .catch(()=>{toast('Envoi impossible, réessaie','error');if(btn){btn.disabled=false;btn.textContent='📩 1. Recevoir le code par email';}});
}
function protectActivate(){
  const ec=((document.getElementById('protect-emailcode')||{}).value||'').trim();
  const nc=((document.getElementById('protect-newcode')||{}).value||'').trim();
  if(!ec){toast('Entre le code reçu par email','error');return;}
  if(nc.length<4){toast('Ton code perso : au moins 4 chiffres','error');return;}
  const btn=document.getElementById('protect-activate-btn');
  if(btn){btn.disabled=true;btn.textContent='Activation…';}
  _protectPost({action:'setAccessCode',email:S.email,code:ec,newCode:nc})
    .then(d=>{
      if(d&&d.status==='ok'){
        _setAuthCode(nc);S.emailVerified=true;persist();
        try{_renderEmailVerifyCard();}catch(e){}
        _protectStatus={hasCode:true,emailVerified:true};_renderProtect();
        toast('Compte protégé ✅','success');
        _reprendreApresProtection();
      }else{toast(_protectErr(d),'error');if(btn){btn.disabled=false;btn.textContent='✅ Activer la protection';}}
    })
    .catch(()=>{toast('Erreur réseau, réessaie','error');if(btn){btn.disabled=false;btn.textContent='✅ Activer la protection';}});
}
function protectDisable(){
  const ec=((document.getElementById('protect-emailcode')||{}).value||'').trim();
  if(!ec){toast('Entre le code reçu par email','error');return;}
  const btn=document.getElementById('protect-activate-btn');
  if(btn){btn.disabled=true;btn.textContent='Désactivation…';}
  _protectPost({action:'setAccessCode',email:S.email,code:ec,remove:true})
    .then(d=>{
      if(d&&d.status==='ok'){
        _setAuthCode('');
        _protectStatus={hasCode:false,emailVerified:true};_renderProtect();
        toast('Protection désactivée','info');
      }else{toast(_protectErr(d),'error');if(btn){btn.disabled=false;btn.textContent='🔓 Désactiver';}}
    })
    .catch(()=>{toast('Erreur réseau, réessaie','error');if(btn){btn.disabled=false;btn.textContent='🔓 Désactiver';}});
}

// ─── PWA INSTALL ─────────────────────────────────────────────
// _isIOS : const booléen déclaré dans log.js (top-level, partagé)
// E23 : « installée » = `standalone` OU `fullscreen` (le manifeste demande le plein écran, repli `standalone`). Même définition dans index.html (détection précoce).
function _isStandalone(){return window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches||!!navigator.standalone;}
function _isIOSInApp(){
  if(!_isIOS) return false;
  const ua = navigator.userAgent;
  // Navigateurs in-app connus sur iOS
  if(/FBAN|FBAV|Instagram|Twitter|Snapchat|TikTok|Musical\.ly|Line\/|LinkedIn|Pinterest|Threads/.test(ua)) return true;
  // Chrome iOS, Firefox iOS, Edge iOS, Google App — ne supportent pas l'install PWA
  if(/CriOS|FxiOS|OPiOS|EdgiOS|GSA/.test(ua)) return true;
  // WebView générique iOS : pas de "Safari" dans le UA
  if(!/Safari/i.test(ua)) return true;
  return false;
}

function _isFirefoxAndroid(){
  const ua = navigator.userAgent;
  return /Android/i.test(ua) && /Firefox/i.test(ua);
}

const APP_URL = 'https://michdu75-commits.github.io/forcetracker/';

function tryOpenSafari(){
  // La seule méthode fiable : Web Share API → feuille de partage iOS → "Ouvrir dans Safari"
  if(navigator.share){
    navigator.share({title:'Force Tracker',url:APP_URL}).catch(()=>{});
  } else {
    // Fallback : copier le lien + instruction
    copyAppLink('safari');
    toast('Lien copié — ouvre Safari et colle dans la barre d\'adresse','info');
  }
}

function tryOpenChrome(){
  if(navigator.share){
    navigator.share({title:'Force Tracker',url:APP_URL}).catch(()=>{});
  } else {
    copyAppLink('chrome');
    toast('Lien copié — ouvre Chrome et colle dans la barre d\'adresse','info');
  }
}

/* ⚠️ LE BOUTON « COPIER » NE DISAIT RIEN QUAND IL ÉCHOUAIT (13/08/2026) ────────────────
   Michel : *« seconde qui ne fonctionne pas d'ailleurs je crois »*. Il avait raison, et le
   défaut est le même que celui du débrief corrigé le matin même : un échec SILENCIEUX.
   ① `writeText()` n'avait **aucun `.catch()`** — sur iOS, l'écriture dans le presse-papier
      est refusée dès que l'appel n'est pas jugé assez proche du geste de l'utilisateur. La
      promesse partait en erreur et il ne se passait **rien** : pas de toast, pas de repli,
      aucun message. De l'autre côté de l'écran, ça s'appelle « le bouton ne marche pas ».
   ② Le repli `execCommand` existait mais était **inatteignable** : il ne servait que si
      `navigator.clipboard` était ABSENT, jamais s'il ÉCHOUAIT. Or sur iOS l'objet existe.
      Du code de secours qui ne peut jamais s'exécuter n'est pas un secours.
   On reprend le motif déjà en place pour la copie d'une réponse de Milo (coach.js) :
   presse-papier → repli → et si les deux tombent, **on le DIT** (R13, R2). */
function copyAppLink(target){
  const msg = target==='safari' ? 'Lien copié — colle-le dans Safari' : target==='chrome' ? 'Lien copié — colle-le dans Chrome' : 'Lien copié !';
  const _secours=()=>{
    try{
      const t=document.createElement('textarea');
      t.value=APP_URL; t.style.position='fixed'; t.style.opacity='0';
      document.body.appendChild(t); t.focus(); t.select();
      const ok=document.execCommand('copy');
      document.body.removeChild(t);
      if(ok){ toast(msg,'success'); return true; }
    }catch(e){}
    return false;
  };
  // Le lien est de toute façon écrit en clair sous le QR code : on renvoie la personne
  // vers quelque chose de FAISABLE plutôt que de la laisser devant un bouton muet.
  const _echec=()=>toast('Copie impossible — le lien est écrit sous le QR code','info');
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(APP_URL)
      .then(()=>toast(msg,'success'))
      .catch(()=>{ if(!_secours()) _echec(); });
    return;
  }
  if(!_secours()) _echec();
}

function closeBanner(){
  const b=document.getElementById('install-banner');
  if(b)b.classList.add('hidden');
}

function openShareModal(){
  document.getElementById('mod-share').classList.add('open');
}
function closeShareModal(){
  document.getElementById('mod-share').classList.remove('open');
}
function shareAppNative(){
  if(navigator.share){
    navigator.share({title:'Force Tracker',text:'Suis ta progression en musculation 💪',url:APP_URL}).catch(()=>{});
  } else {
    copyAppLink('share');
  }
}

function _showInstallBanner(title, desc, openAction, copyTarget){
  const b=document.getElementById('install-banner');
  if(!b)return;
  document.getElementById('ib-title').textContent=title;
  document.getElementById('ib-desc').textContent=desc;
  document.getElementById('ib-btn-open').onclick=openAction;
  document.getElementById('ib-btn-copy').onclick=()=>copyAppLink(copyTarget);
  const qr=document.getElementById('ib-qr-img');
  if(qr&&!qr.src.includes('qrserver')){
    qr.src='https://api.qrserver.com/v1/create-qr-code/?size=60x60&data='+encodeURIComponent(APP_URL);
  }
  b.classList.remove('hidden');
}

// Alias maintenu pour compatibilité avec le code de détection précoce
function _showInAppOverlay(icon, title, desc, btnLabel, btnAction, copyTarget){
  const descPlain=desc.replace(/<[^>]+>/g,'');
  _showInstallBanner(title, descPlain, btnAction, copyTarget);
}

function showInstallPrompt(){
  if(_isStandalone())return;
  if(_isIOSInApp()){
    _showInstallBanner(
      'Installer sur iPhone',
      'Ouvre dans Safari → ⬆️ Partager → Sur l\'écran d\'accueil',
      tryOpenSafari, 'safari');
    return;
  }
  if(_isIOS){
    document.getElementById('install-popup').classList.remove('hidden');
    return;
  }
  if(_isFirefoxAndroid()){
    _showInstallBanner(
      'Installer sur Android',
      'Ouvre dans Chrome → ⋮ Menu → Ajouter à l\'écran d\'accueil',
      tryOpenChrome, 'chrome');
    return;
  }
  if(window._deferredInstall){
    window._deferredInstall.prompt();
    window._deferredInstall.userChoice.then(()=>{window._deferredInstall=null;});
  }
}

function closeInstall(){
  const el=document.getElementById('install-popup');
  if(el){el.style.transition='opacity .3s';el.style.opacity='0';setTimeout(()=>{el.classList.add('hidden');el.style.opacity='';el.style.transition='';},300);}
}

// ─── ADMIN MODE ──────────────────────────────────────────────
// _adminMode : initialisé sur window dans <head> de index.html (window._adminMode=false)
var _adminTaps=0,_adminTimer=null;
// L'appareil est-il autorisé à ouvrir l'admin ? (email admin OU déverrouillé une fois par code)
function _isAdminEmail(){
  const e=(S.email||'').trim().toLowerCase();
  return (typeof ADMIN_EMAILS!=='undefined'?ADMIN_EMAILS:['michdu75@gmail.com']).indexOf(e)>=0;
}
function _isAdminUnlocked(){
  try{ if(localStorage.getItem('ft4_admin_ok')==='1')return true; }catch(e){}
  return _isAdminEmail();
}
function onLogoTap(){
  _adminTaps++;
  clearTimeout(_adminTimer);
  if(_adminTaps>=5){
    _adminTaps=0;
    if(!_isAdminUnlocked()){ _promptAdminCode(); return; } // ni email admin ni code → demander le code
    _toggleAdminMode();
    return;
  }
  _adminTimer=setTimeout(()=>{_adminTaps=0;},1500);
}
function _toggleAdminMode(){
  window._adminMode=!window._adminMode;
  const bar=document.getElementById('setup-tabs-bar');
  if(bar)bar.style.display=window._adminMode?'flex':'none';
  if(window._adminMode){
    /* 🔒 SEC-ADMIN-01 (09/10/2026) — LE MODE ADMIN NE CHANGE PLUS L'IDENTITÉ. Il écrivait l'adresse de l'admin dans
       S.email (puis persist) sur tout appareil SANS e-mail : quiconque déverrouillait l'interface admin — son code
       est dans le JS public — faisait partir les données de CET appareil au nom de l'admin (synchro, journal des
       séances). Refusé côté serveur seulement parce que ce compte a un code perso. Un verrou d'interface ne choisit
       pas le compte : l'adresse se tape (ou se restaure) comme pour tout le monde. */
    const eInp=document.getElementById('email-inp');
    if(eInp)eInp.value=S.email||'';
    goScreen('setup',document.getElementById('nb-setup'));
    switchSetupTab('connexion',document.getElementById('stab-connexion'));
  }else{
    switchSetupTab('profil',document.getElementById('stab-profil'));
  }
  toast(window._adminMode?'🔧 Mode admin activé':'Mode admin désactivé','info');
}

// ── MODE DÉMO (super admin) ──────────────────────────────────
// Montrer les fonctions à quelqu'un SANS toucher son compte : gèle toute sauvegarde
// (local + cloud). En quittant, on recharge les vraies données depuis localStorage.
function enterDemoMode(){
  if(!_isAdminUnlocked()){toast('Réservé à l\'admin','error');return;}
  if(window._demoMode)return;
  // S'assurer que le localStorage contient bien les vraies données à jour AVANT de geler
  try{persist();}catch(e){}
  window._demoMode=true;
  const rt=document.getElementById('root');if(rt)rt.classList.add('demo-on');
  toast('🎬 Mode démo activé — rien ne sera enregistré','info');
}
function exitDemoMode(){
  if(!window._demoMode)return;
  window._demoMode=false;
  // Recharge les vraies données depuis localStorage → annule tout ce qui a été fait en démo
  try{load();}catch(e){}
  const rt=document.getElementById('root');if(rt)rt.classList.remove('demo-on');
  try{renderHome();}catch(e){}
  try{renderNutrition();}catch(e){}
  try{renderSetup();}catch(e){}
  try{renderLog();}catch(e){}
  try{goScreen('home',document.getElementById('nb-home'));}catch(e){}
  toast('✅ Tes vraies données sont de retour','success');
}
// ── GUIDE DE L'APPLICATION (diaporama, Menu → L'application) ────────
// Guide-film : chaque slide = un vrai écran de l'app (guide/*.jpg) + un doigt animé (tap) + une phrase.
const APP_GUIDE_SLIDES=[
  /* ⏭️ DIAPO DU GUIDE (règle d'or #11, point 5 — S2, ft-v1269, 24/11/2026), SANS IMAGE exprès : une capture montrerait la séance de quelqu'un d'autre. Elle ne répète pas le point rouge (qui ANNONCE) : elle dit OÙ et ce qui reste à ta main (R25). */
  {icon:'⏭️', t:'Le mouvement suivant s\'ouvre tout seul', cap:'<b>Tu valides ta dernière série d\'un exercice : l\'écran ouvre le suivant, avant le repos.</b> En <b>superset</b> aussi — même si un exercice a plus de séries que l\'autre.<br><br>Une série en plus ? Pendant le repos, <b>＋ Série sur…</b> te ramène sur l\'exercice terminé. <b>« Terminer » reste ton geste</b> : la séance ne se termine jamais toute seule. Si tu fermes l\'app, tu retrouves <b>l\'exercice où tu étais</b>.'},
  /* 🏋️ DIAPO DU GUIDE (règle d'or #11, point 5 — SÉANCE V4, 22/11/2026), SANS IMAGE exprès : une capture montrerait la séance de quelqu'un d'autre (ses exercices, ses charges), et le bandeau de mise à jour
     n'existe que quand une version est prête. Elle ne répète pas la pop-up : celle-ci ANNONCE que les mises à jour se proposent ; la diapo dit OÙ et ce que la séance reprend ou ne reprend pas (R25). */
  {icon:'🏋️', t:'Tes séances, sans surprise', cap:'<b>Ton jour de programme se recharge depuis ta dernière séance de CE jour</b> — jamais celle d\'un autre programme ; si l\'exercice n\'y était pas, tu retrouves sa prescription.<br><br><b>Charge vide ≠ zéro</b> : rien ne s\'invente. Une charge non renseignée reste vide ; au poids du corps tu choisis <b>PDC</b>, <b>PDC + lest</b> ou <b>PDC − assistance</b>.<br><br><b>Les mises à jour te sont proposées</b> sur l\'Accueil (« Mettre à jour » / « Plus tard ») : jamais pendant une séance, un enregistrement ou un briefing.'},
  /* 📋 DIAPO DU GUIDE (règle d'or #11, point 5), SANS IMAGE exprès : une capture de l'aperçu d'import montrerait le programme de quelqu'un d'autre (ses exercices, ses charges), jamais celui du lecteur.
     ⛔ Elle ne répète pas le point rouge : celui-ci ANNONCE ; la diapo dit OÙ et ce que l'aperçu fait de ton document (R25). Les REPOS lus dans le document n'y sont PAS : ils n'arrivent qu'avec le Worker (publication séparée). */
  {icon:'📋', t:'Ton programme importé, tel que tu l\'as écrit', cap:'<b>Séance → Programme → « 📷 Importer un programme »</b> : photo ou PDF. Dans l\'aperçu, un <b>échauffement</b> écrit à part est rangé <b>avec son exercice</b> (séries <b>É</b> puis <b>N</b>), et ce que l\'IA ne trouve pas reste « <b>Non renseigné</b> » — jamais un chiffre inventé.<br><br>⛔ <b>8 pages au maximum</b> : au-delà, l\'import est refusé, pour ne pas perdre la fin sans te le dire. Et <b>« Remplacer »</b> demande d\'abord de confirmer, en nommant le programme visé.'},
  /* 🚶 DIAPO DU GUIDE (règle d'or #11, point 5), SANS IMAGE : la capture de l'écran Séance dépend de l'état (avant / pendant une séance) et des tuiles qui s'y ajoutent ;
     Michel fournit les captures du Guide. Elle dit ce que la pop-up ne dit pas : OÙ la retrouver, et que les calories de la montre REMPLACENT l'estimation. */
  {icon:'🚶', t:'Une marche n\'est pas une séance', cap:'<b>Séance → « Autre activité »</b>, juste sous « Programme » : marche, randonnée, vélo, course… <b>sans série ni volume</b>. Tu notes la durée ; l\'app <b>estime</b> les calories. Ta montre dit autre chose ? Tape sa valeur : elle <b>remplace</b> l\'estimation, jamais additionnée.<br><br>Retrouve-la dans le <b>calendrier de l\'Accueil</b> et dans <b>Progrès → Séances</b> (modifier, supprimer). Elle a sa ligne dans les <b>bilans</b> de la semaine et du mois.'},
  /* 🛡️ SESSION-INTEGRITY-01 — DIAPO DU GUIDE (règle d'or #11, point 5), SANS IMAGE : une capture montrerait
     un débrief qui n'est pas celui du lecteur. Elle dit ce que la pop-up ne dit pas : OÙ le retrouver. */
  {icon:'💬', t:'Chaque séance garde son débrief', cap:'À la fin d\'une séance, tes chiffres s\'affichent tout de suite ; l\'avis de Milo se <b>demande</b> : <b>« ✨ Analyser cette séance avec Milo »</b> (rien ne part sans ce geste). Son débrief est alors <b>rangé avec la séance</b>. Retrouve-le quand tu veux : <b>Progrès → Séances → « 💬 Voir le débrief Milo »</b> — sans réseau, sans appel. À l\'export, c\'est toi qui choisis : <b>avec</b> ou <b>sans</b> les débriefs.'},
  /* 🏃 DIAPO DU GUIDE (règle d'or #11, point 5), et **SANS IMAGE exprès** : une capture
     figerait DEUX libellés qui changent selon l'état de la séance — le bouton du bas dit
     « Terminer la séance » ou « Enregistrer le cardio » selon qu'une série a été validée ou
     non. *Montrer l'un des deux ferait chercher un bouton qui ne s'appelle pas comme ça.*
     ⛔ Elle ne répète pas la pop-up : celle-ci ANNONCE que le bouton a changé ; la diapo dit
     ce qu'une séance de cardio seul VAUT dans l'app, ce qu'aucune autre surface ne dit (R25). */
  {icon:'🏃', t:'Un cardio seul est une vraie séance', cap:'Tu peux ouvrir une séance et ne faire <b>que</b> du cardio — 45 min de tapis, rien d\'autre. Elle compte : elle a sa <b>durée</b>, ses <b>calories</b>, elle apparaît dans ton <b>calendrier</b> et <b>Milo la voit</b>.<br><br>⭐ <b>Deux boutons, un seul enregistre.</b> Dans le bloc Cardio, « ✓ C\'est noté » range ta saisie et replie le bloc. C\'est le <b>gros bouton bleu du bas</b> (le même que « Terminer » en haut) qui inscrit la séance dans ton historique — un seul bouton enregistre, et c\'est toujours celui-là.<br><br>💡 Tant qu\'une séance attend d\'être enregistrée, l\'Accueil te le dit : le bouton affiche <b>« ↩ Reprendre la séance »</b> au lieu de « Commencer une séance ».'},
  /* 📉 DIAPO DU GUIDE (règle d'or #11, point 5), et **SANS IMAGE exprès** — pour deux raisons
     distinctes, et les deux comptent :
     ① une capture de la carte du jour montrerait des **grammes qui ne sont pas ceux du
        lecteur**, donc la diapo se lirait comme une recommandation de macros (même raison
        qu'en ft-v1035 et que pour la diapo 🔭 ci-dessous) ;
     ② et surtout, une capture de « Ton évolution » montrerait **UN de ses quatre états** — or
        celui que le lecteur verra dépend de ce qu'il a noté. *Montrer l'état « tu progresses »
        à quelqu'un qui ouvrira l'app sur « pas encore assez de données » fabrique exactement
        l'incompréhension que la diapo devait éviter.*
     ⛔ Elle ne répète pas la pop-up : celle-ci ANNONCE que le chiffre a bougé ; la diapo dit ce
     que la carte FAIT, et pourquoi elle se tait parfois (R25). */
  {icon:'📉', t:'Ta journée d\'abord, ton évolution ensuite', cap:'⛔ <b>« X kcal restantes » n\'a pas été supprimé</b> : le calcul est le même, mais le reste est maintenant traduit en <b>aliments que tu manges déjà</b> (« 150 g de blanc de poulet »). Un nombre de calories ne se mange pas.<br><br>📈 <b>Une carte « Ton évolution »</b> croise ton <b>poids</b>, tes <b>charges</b> et tes <b>repas notés</b> sur <b>14 jours</b>, et te dit si tout va dans le sens de ton objectif.<br><br>⭐ Elle est calculée <b>sur ton téléphone</b> : elle marche <b>hors ligne</b> et ne coûte <b>aucune question à Milo</b>.<br><br>⛔ <b>Et quand elle n\'a pas assez de données, elle le dit et s\'arrête là</b> — pas de flèche, pas de pourcentage. <b>Une flèche est déjà une conclusion.</b>'},
  /* 🔭 DIAPO DU GUIDE (règle d'or #11, point 5), et **SANS IMAGE exprès** : une capture
     montrerait une cible chiffrée — donc des grammes qui ne sont pas ceux du lecteur — et la
     diapo se lirait comme une recommandation de macros. C'est la même raison qu'en ft-v1035.
     ⛔ Elle ne répète aucune pop-up : il n'y en a pas (rien à faire, aucun repère déplacé). */
  {icon:'🔭', t:'Ta cible bouge selon le jour, et c\'est normal', cap:'Les jours o\u00f9 tu <b>t\'entra\u00eenes</b>, l\'app te donne <b>plus de glucides</b> \u2014 le carburant de l\'effort \u2014 et <b>moins de lipides</b>. Les jours de <b>repos</b>, l\'inverse.<br><br>\u2b50 <b>Tes calories ne changent pas</b> : on \u00e9change, on n\'ajoute pas. Et <b>sur la semaine, le total est le m\u00eame</b>.<br><br>\u{1F449} La carte du jour te dit o\u00f9 tu en es (\u00ab \u{1F35A} Jour de s\u00e9ance \u00bb / \u00ab \u{1F634} Jour de repos \u00bb), et <b>les deux chiffres</b> sont dans \u00ab Comment c\'est calcul\u00e9 \u00bb \u2014 tu peux pr\u00e9voir ton jour de repos sans attendre qu\'il arrive.<br><br>\u26d4 <b>Les prot\u00e9ines ne bougent jamais</b> : elles se calculent sur ton poids, pas sur ta s\u00e9ance.'},
  /* 📤 DIAPO DU GUIDE (règle d'or #11, point 5). ⛔ Elle ne répète pas la pop-up — il n'y en
     a pas : ces exports ont un point rouge et de l'aide, pas d'interruption (R25). Elle est ici
     parce que le Guide se lit d'une traite par quelqu'un qui découvre l'app, et « je peux
     ressortir mes données » est une chose qu'on veut savoir AVANT d'y mettre six mois de
     séances, pas le jour où on veut partir. */
  {icon:'📤', t:'Tes données ressortent quand tu veux', cap:'Trois <b>exports en tableur (CSV)</b>, ouvrables dans Excel, Numbers ou Google Sheets :<br><br>🏋️ <b>tes séances</b> — Profil → Exporter<br>⚖️ <b>tes pesées</b> — Progrès → Corps &amp; santé<br>🍽️ <b>ton journal alimentaire</b> — onglet Nutrition<br><br>⭐ Le fichier porte <b>la date du jour</b>, donc deux exports ne s\'écrasent pas. Celui de la nutrition dit même <b>d\'où vient chaque valeur</b> (scannée, tapée, ou estimée), et laisse <b>vide</b> une valeur inconnue — jamais 0.<br><br>⚠️ <b>Rien n\'est envoyé nulle part</b> : le fichier reste sur ton téléphone, et c\'est toi qui choisis quoi en faire.'},
  {icon:'📷', t:'Ton bilan de balance, lu sur ton téléphone', cap:'La <b>photo</b> de ton rapport d\'impédancemètre (<b>Profil → Bilan corporel</b>) est lue <b>directement sur ton téléphone</b> : <b>gratuit</b>, <b>sans réseau</b>, et l\'image ne part nulle part. Et l\'app <b>vérifie ce qu\'elle a lu</b> avant de te le montrer — si les chiffres ne se recoupent pas entre eux, elle préfère <b>ne rien proposer</b>. Relis toujours avant d\'enregistrer.'},
  {icon:'🚶', t:'Tes pas comptent — mais pas deux fois', cap:'Si ta montre envoie tes <b>pas</b> à Santé, une <b>randonnée</b> ou une longue journée debout s\'ajoute à ta dépense du jour.<br><br>⭐ <b>Seulement ce qui dépasse ton habitude</b>, jamais le total : ton niveau d\'activité contient déjà la marche d\'une journée normale. 6 000 pas d\'habitude, 15 000 aujourd\'hui → <b>+290 kcal</b>.<br><br>Un tapis que tu fais chaque semaine est <b>dans</b> ton habitude : rien n\'est compté deux fois.<br><br>📈 <b>Où les voir</b> : <b>Progrès → Corps &amp; santé → « Tes pas »</b>. Le trait vert est ton habitude, les barres vertes sont les journées qui la dépassent.'},
  {icon:'🧭', t:'Tu ne repars jamais de zéro', cap:'Chaque séance, chaque record, chaque sensation s\'inscrit dans <b>ton histoire</b>. Force Tracker s\'en souvient pour toi — et <b>plus tu l\'utilises, plus il t\'aide à progresser</b>. Ce n\'est pas une appli de muscu de plus : c\'est <b>ta mémoire sportive</b>.'},
  {icon:'🤖', t:'Un coach qui te connaît vraiment', cap:'<b>Milo</b> répond à tes questions, te fait des programmes, des conseils — en tenant compte de <b>TOI</b> (ton profil, tes séances, ton ressenti) et de <b>ta vie</b>. Sa règle : <b>t\'aider à continuer, jamais te bloquer</b>. Il protège tes zones fragiles, et plus tu l\'utilises, mieux il te connaît.'},
  {icon:'🔒', t:'Ton histoire t\'appartient', cap:'Force Tracker ne garde pas juste des chiffres : il construit <b>ton histoire sportive</b>. Et elle est <b>à toi</b> — tes séances, tes progrès, tes infos restent <b>privés</b>, utilisés seulement pour t\'aider à progresser. Tu peux même <b>protéger ton compte avec un code perso</b>.'},
  {img:'guide/home.jpg',       tap:[.5,.945],  t:'Ton accueil',            cap:'Tes stats du mois et ta <b>récup du jour</b> d\'un coup d\'œil. Juste en dessous, note ton <b>sommeil</b> (et son <b>historique</b>). Le gros <b>+</b> démarre une séance.'},
  {img:'guide/calendrier.jpg', tap:[.65,.46], t:'Ton mois d\'un coup d\'œil 📅', cap:'Sur l\'Accueil, le calendrier raconte ton mois <b>sans rien ouvrir</b> : plus une case est <b>foncée</b>, plus tu as soulevé lourd ce jour-là. Le <b>trait</b> sous le chiffre dit ce que tu as travaillé (rouge = haut, bleu = dos, violet = bas, orange = tronc, vert = full body) et l\'<b>étoile ⭐</b> marque un record. À gauche, le <b>n° de semaine</b> avec ton tonnage. <b>Tape un jour</b> : son détail s\'ouvre dessous.'},
  {img:'guide/recup-moniteur.jpg', t:'Ta récup, deux styles 💚', cap:'<b>Menu → Apparence → Carte récup</b> : garde l\'<b>anneau</b>, ou passe au <b>moniteur</b> — ton score en gros, une jauge où le <b>rouge</b> est ce qu\'il te reste à récupérer et le <b>vert</b> ce que tu as récupéré, avec un vrai tracé de cœur qui défile. Mêmes données, à toi de choisir.'},
  {img:'guide/etat-du-jour.jpg',tap:[.5,.38],  t:'Comment tu te sens aujourd\'hui ?', cap:'En 1-2 taps sur l\'Accueil : ton <b>énergie</b>, ton <b>moral</b> (😔 → 😄) et une éventuelle <b>gêne/douleur</b> (tape la zone). <b>Milo</b> adapte ses conseils du jour — il protège une zone qui fait mal, et si ton moral est bas il se fait plus <b>doux</b> (jamais un psy). Optionnel, ça repart à zéro chaque jour.'},
  {img:'guide/profil.jpg',     tap:[.5,.60],   t:'Remplis bien ton profil ⭐', cap:'<b>Le plus important !</b> Plus ton profil est complet, plus <b>Milo, ton coach IA</b>, est précis et personnalisé (récup et calories aussi). Un <b>% de remplissage</b> t\'aide à ne rien oublier.'},
  /* 🏋️ UX SÉANCE (16/10/2026) — capture refaite : l'en-tête « Séance en cours » remplace la barre du logo pendant la séance,
     et le doigt montre la coche de la série EN COURS (celle que l'écran met en avant). Profil de démonstration fictif. */
  {img:'guide/seance.jpg',     tap:[.895,.48],t:'Ta séance',              cap:'Note tes séries — <b>poids × reps</b> — et coche : le <b>repos</b> démarre en bas. En haut, « <b>Séance en cours</b> » : ton chrono, tes séries de travail, <b>⋯</b> et <b>Terminer</b>. Tes <b>records</b> se calculent tout seuls.'},
  {icon:'⏳', t:'Ton repos est un MAXIMUM ⏳', cap:'Le temps de repos n\'est pas un compte à rebours qu\'il faut attendre : c\'est une <b>borne à ne pas dépasser</b>. <b>Tu peux repartir avant, c\'est permis</b> — c\'est ainsi que les coachs écrivent leurs programmes (« repos maximum : 1 à 2 min »). Le chrono ne s\'arrête donc plus à zéro : il continue en <b>+0:12</b>, <b>+0:45</b>… ⚠️ Ce n\'est <b>pas un reproche</b> — un repos plus long est parfois exactement ce qu\'il faut. C\'est simplement une information que tu n\'avais pas : sur de vraies séances, le repos pris vaut <b>2 à 3 fois</b> le repos réglé. Et si l\'app se ferme pendant un repos, il <b>t\'attend</b> : tu le retrouves à l\'heure réelle (15 min après la fin, il s\'arrête seul). Ton <b>repos par défaut</b> se règle pendant la séance : <b>⋯ → « Repos par défaut »</b>.'},
  // ⚠️ Diapo SANS image (format `icon:`, comme les 3 premières) : il n'existe pas de capture
  // du bloc cardio, et une diapo utile vaut mieux qu'une diapo repoussée en attendant la photo.
  {icon:'⚡', t:'Quand le temps manque', cap:'Milo connaît ton <b>rythme réel</b> et la <b>durée vraie</b> de tes séances (l\'app les chronomètre). Si ce qu\'il te propose ne rentre pas, il te le <b>dit avec le calcul</b> au lieu de promettre — et il peut <b>grouper deux accessoires en superset</b> pour te rendre des minutes. 🚫 Jamais sur tes mouvements lourds : là, la fatigue coûte des kilos.'},
  {icon:'🔥', t:'Tes calories de séance', cap:'Note ton <b>cardio</b> — 🔥 avant (l\'échauffement) et 🧊 après — et ses calories s\'ajoutent à ta séance. Si tu ne notes rien, l\'app <b>estime</b> 10 min d\'échauffement et de retour au calme ; dès que tu en <b>mesures</b> un, ta mesure remplace l\'estimation, jamais l\'inverse. ⚠️ Le compte de la partie muscu reste <b>approximatif</b> : prends-le comme un ordre de grandeur, pas comme une vérité à la calorie près.'},
  /* 🧠 LES TROIS DIAPOS « MÉTHODE » (15/08/2026) — demande de Michel : *« on sait que perdre du
     poids ou construire de la masse musculaire ne se fait pas pendant la séance de musculation
     mais pendant le repos, la nourriture et le sommeil, comment on pourrait informer
     l'utilisateur sur ça »*.
     ⭐ LE GUIDE ÉTAIT UNE VISITE GUIDÉE : 23 diapos qui disent OÙ sont les choses, et aucune qui
     dise COMMENT ça marche. C'est le manque qu'il désigne aussi en disant que le Guide est
     « trop simpliste ». On le comble là où la question se pose — juste après les calories de
     séance, au moment exact où l'on se demande à quoi tout cet effort sert.
     ⚠️⚠️ ET ON NE DIT PAS QUE LA SÉANCE NE COMPTE PAS. Le raccourci « le muscle se construit au
     repos » est vrai à moitié, et la moitié fausse est dangereuse : sans la tension mécanique de
     la séance, il n'y a **aucun** signal à nourrir, et en déficit on perd du muscle. La séance
     DÉCLENCHE, le reste CONSTRUIT. Écrire l'un sans l'autre pousserait quelqu'un à s'entraîner
     moins en croyant bien faire (R29 : le coût de l'erreur n'est pas symétrique).
     ⚠️ Trois diapos courtes plutôt qu'une longue : la diapo ANNONCE, elle n'est pas un cours
     (R25). Sources : revue narrative hypertrophie (PubMed 42099260) · protéines avant le sommeil
     (Journal of Nutrition / PMC5188418) · compensation énergétique à l'exercice (PMC3696411). */
  {icon:'🌱', t:'Le muscle se construit APRÈS', cap:'Ta séance ne fabrique pas de muscle : elle envoie le <b>signal</b>. La construction, elle, se fait dans les heures et les jours qui suivent — et elle a besoin de <b>matériaux</b> (protéines) et de <b>temps</b>. C\'est pour ça qu\'une séance parfaite suivie de trois nuits de 5 h ne donne rien.<br><br>⚠️ Mais sans la séance, il n\'y a <b>aucun signal à nourrir</b>. Les trois vont ensemble.'},
  {icon:'🍽️', t:'Perdre du gras : l\'assiette décide', cap:'Une séance brûle <b>250 à 450 kcal</b> — l\'équivalent d\'un sandwich. Et le corps <b>compense</b> : après l\'effort on mange un peu plus, on bouge un peu moins sans s\'en rendre compte. C\'est mesuré, et c\'est pour ça que le sport <b>seul</b> fait moins maigrir qu\'on ne l\'espère.<br><br>⚠️ Ça ne veut pas dire qu\'il ne sert à rien : c\'est lui qui te fait perdre du <b>gras</b> et pas du <b>muscle</b>.'},
  {icon:'😴', t:'Le sommeil, le levier oublié', cap:'<b>7 à 9 h</b>. Le sommeil ne fabrique pas le muscle directement, mais il installe les <b>conditions</b> — hormones, récupération nerveuse — sans lesquelles rien ne se répare. C\'est le levier le plus efficace… et le seul qui soit <b>gratuit</b>.<br><br>Note tes nuits dans l\'app : Milo en tient compte quand il juge ta récup.<br><br>⭐ Et si ta <b>montre</b> envoie ton sommeil à Santé, c\'est la <b>durée mesurée</b> qui est utilisée — la saisie à la main <b>lisse les mauvaises semaines</b>, et c\'est justement là que la récup compte. La <b>qualité</b> de la nuit, elle, reste la tienne.'},
  /* 🍽️ L'ONGLET NUTRITION, APRÈS SON RANGEMENT (ft-v1025, 26/08/2026) — règle d'or #11, point 5.
     ⚠️ SANS IMAGE, exprès (format `icon:`) : les captures du Guide dorment dans `guide/*.jpg` et
     celle de la Nutrition montrerait l'ANCIEN ordre. *Une diapo qui montre un écran qui n'existe
     plus est pire qu'une diapo sans image* — on décrit, on ne ment pas.
     ⏭️ À remplacer par `guide/nutrition.jpg` quand la capture sera refaite. */
  /* 🥗 RÈGLE D'OR #11, POINT 5 — NUTRITION V2 (jalon 4 : D-099, D-101 ; D-103, Michel, 22/10/2026). SANS IMAGE, comme sa
     voisine : aucune capture de l'écran d'ajout V2 n'existe (elle se refera avec la capture Nutrition). Titre « Ta nutrition… » :
     le banc des aides exclut les aides Nutrition par leur titre (décision de Michel du 20/10). */
  {icon:'⚖️', t:'Ta nutrition : combien tu en as mangé', cap:'<b>Les grammes d\'abord</b> (les <b>ml</b> juste à côté — une boisson scannée se compte en ml) : <b>sans quantité, rien ne s\'enregistre</b> — l\'app ne devine pas ce que tu as mangé.<br><br>🍽️ <b>Une portion</b> (« 2 steaks ») se note avec son <b>nom</b> et le <b>poids d\'UNE portion</b>. Quand ce poids est connu, l\'app dit les deux : « <b>3 portions (450 g)</b> » — les grammes restent la base du calcul.<br><br>👆 <b>Rien n\'est pré-rempli</b> : poids estimé, paquet, « ↩ la dernière fois » sont des <b>pastilles</b>, un toucher suffit.<br><br>❓ Une valeur inconnue s\'affiche « <b>?</b> » sur la ligne de l\'aliment, jamais 0, et le jour dit « <b>Total partiel</b> ».<br><br>⚠️ <b>«&nbsp;à vérifier&nbsp;»</b> : un aliment dont les valeurs se contredisent ne se recopie plus en silence — «&nbsp;+&nbsp;Ajouter&nbsp;» ouvre l\'écran, et rien ne s\'écrit sans «&nbsp;Ajouter&nbsp;». Deux produits du même nom (deux codes-barres) restent <b>deux aliments</b>.<br><br>🔎 Un produit scanné avant se recalcule par <b>la fiche de son code-barres</b> ; <b>✕</b> retire un aliment de tes propositions, sur tous tes appareils, sans toucher à ton journal.<br><br>🔗 <b>Un ancien aliment retrouve sa fiche.</b> Quand tu reprends un aliment noté avant, sans son code-barres ni son code CIQUAL, et qu\'un produit du <b>même nom</b> est déjà identifié dans ton journal, l\'écran te le <b>propose</b> : tu choisis (rien n\'est choisi à ta place), les valeurs viennent de <b>sa fiche</b>, et rien n\'est enregistré avant « Ajouter ». ✏️ <b>Modifier</b> garde le produit d\'une ligne dont tu ne changes que le nom ou le repas.<br><br>🛡️ <b>Un ancien produit scanné ne se recopie plus sans preuve</b> : l\'app <b>retrouve sa fiche en ligne</b> par son code-barres, te dit l\'écart avec ton ancienne saisie, et <b>tu décides</b> — rien n\'est enregistré avant « Ajouter ». Hors ligne, tu saisis tes valeurs toi-même.<br><br>🔄 <b>Ton journal se synchronise plus sûrement</b> : un repas supprimé <b>reste supprimé</b> sur tes autres appareils, et si la sauvegarde du journal échoue sur ton téléphone, un bandeau <b>« Réessayer »</b> te le dit.'},
  {icon:'🍽️', t:'Ta nutrition, de haut en bas', cap:'L\'onglet <b>Macros</b> va du <b>jour</b> vers le <b>durable</b>. En haut, ta journée : ce que tu as mangé, <b>trois anneaux</b> (protéines · glucides · lipides) et <b>« ce qu\'il te reste, en vrai »</b> — traduit en <b>tes</b> aliments, pas en grammes abstraits. Dessous, le bouton pour <b>noter</b>, ta séance du jour, ce que l\'app a appris de ton alimentation, ta semaine. <b>Tout en bas, deux lignes repliées</b> : « Comment c\'est calculé » (BMR, TDEE, répartition, charge/décharge) et « Mes réglages alimentaires » (mode, jeûne, régime, allergies). Un appui les ouvre — leur titre te dit déjà l\'essentiel. 🏃 <b>Ton niveau d\'activité doit venir de toi</b> : sans lui, pas de plan inventé ; s\'il date d\'avant, une carte te demande de le <b>confirmer ou le changer</b>.'},
  {img:'guide/programmes.jpg', tap:[.5,.42],   t:'Tes programmes',         cap:'Tape <b>Programme</b> : tout part de là. <b>📷 Importer</b> (photo ou PDF — l\'IA le lit et <b>garde tes jours</b> : Push, Pull, Legs…), <b>🏗️ Générer</b> avec Milo, <b>+ Créer</b> le tien, ou <b>💾 sauvegarder</b> la séance en cours. ⚠️ Plusieurs jours ? <b>Passe par l\'import</b> : un programme créé à la main est forcément une séance unique. \u26a0\ufe0f L\'aper\u00e7u d\'import <b>marque en orange</b> les exercices qu\'il ne conna\u00eet pas et qui vont \u00eatre <b>cr\u00e9\u00e9s</b>. Un exercice cr\u00e9\u00e9 n\'a <b>ni photo, ni figurine, ni historique</b> \u2014 le bouton <b>\u00ab \ud83d\udd17 Rattacher \u00bb</b> le relie \u00e0 celui de ton catalogue et tout revient. <i>Exemple : \u00ab Presse 45 degr\u00e9s \u00bb \u2192 <b>Press Jambes 45\u00b0</b>.</i> \ud83c\udfc3 <b>Le cardio d\'un programme va dans le bloc Cardio</b>, plus dans la liste des exercices. Une ligne du genre \u00ab Cardio l\u00e9ger \u2014 8 minutes \u00bb n\'est pas un exercice : elle n\'a ni charge ni figurine, et elle faussait ton tonnage. \u2b50 \u00c7a marche AUSSI sur les programmes d\u00e9j\u00e0 import\u00e9s, au moment de les charger \u2014 rien \u00e0 r\u00e9importer. \u26d4 Deux limites : un cardio au MILIEU de la s\u00e9ance reste un exercice, et un exercice qui porte une CHARGE n\'est jamais d\u00e9plac\u00e9, m\u00eame si sa note parle de minutes. Le bouton <b>✏️</b> modifie un programme enregistré : reps, <b>temps de repos</b> série par série, et un <b>💬 commentaire</b> par exercice (consigne, réglage machine…). Débutant ? Un parcours guidé t\'attend.'},
  /* 🗂️ PROGRES-SEANCES-INTEGRATION-01 (14/10) : capture refaite — l'ancienne montrait 3 onglets avec « Exercices » actif.
     Profil de démonstration (séances de la fixture B-PS01), aucune donnée réelle. Le doigt montre l'onglet Séances. */
  {img:'guide/progres.jpg',    tap:[.15,.17],  t:'Tes progrès',            cap:'Progrès s\'ouvre sur <b>Séances</b> : tout ton <b>historique</b>, par année et par mois (le mois en cours déjà ouvert). Puis <b>Exercices</b> (tes <b>records</b> et ta progression) et <b>Corps &amp; santé</b> (poids, masse grasse). Tes <b>badges</b> sont dans le <b>Menu</b> ☰.'},
  {img:'guide/bilan.jpg',      tap:[.5,.72],   t:'Ton bilan corporel',     cap:'Balance pro (impédance) ? Enregistre tes chiffres — <b>📷 photo</b>, à la main ou code. Poids, graisse, muscle, métabolisme… Tu suis l\'<b>évolution</b> et <b>Milo s\'en sert</b>.'},
  {img:'guide/coach.jpg',      tap:[.5,.86],   t:'Milo, ton coach IA',     cap:'Une <b>question</b> ? Besoin d\'un <b>conseil</b> ou d\'un guide ? Milo répond à tout — il connaît ton profil.'},
  {img:'guide/milo-direct.jpg',                t:'Milo va droit au but',   cap:'Dis-lui ton objectif (« je veux faire de la force ») et Milo t\'<b>aide direct</b> : dès son 1er message il te propose un <b>vrai plan</b> (structure, exercices), adapté à ce qu\'il sait déjà de toi ET à tes <b>zones fragiles</b> — il te montre <b>comment</b> il les protège (« amplitude contrôlée pour ton épaule »). Puis, au plus, <b>UNE</b> question — parfois avec des <b>boutons</b> de réponse rapide. Plus d\'interrogatoire.'},
  /* ⭐ ft-v1053 — CETTE DIAPO EST ENRICHIE, PAS DOUBLÉE (R2/R25). Elle porte déjà exactement ce
     sujet : en écrire une 39ᵉ à côté aurait créé deux diapos qui racontent la même chose et qui
     divergeraient à la première retouche. ⚠️ L'image reste celle d'avant, et c'est assumé : elle
     montre le bouton rouge, qui n'a pas bougé — seule la question au-dessus est nouvelle, et le
     texte la nomme. */
  {img:'guide/milo-seance.jpg',tap:[.5,.45],   t:'Milo démarre ta séance ⚡', cap:'Dis à Milo ta <b>séance du jour</b> (« Développé Couché 4×8, Rowing 4×10… ») ou demande-lui quoi faire maintenant. Il te répond <b>« Cette séance te convient ? »</b> : <b>« Oui, on démarre »</b> l\'ouvre <b>direct dans l\'onglet Séance</b>, poids <b>pré-remplis</b> — et <b>« Non, retravaille »</b> te laisse dire en un tap ce qui cloche (trop lourd, trop long, pas les bons exercices). De la discussion à la barre, en un clic.'},
  {img:'guide/milo-completer.jpg', tap:[.28,.34], t:'Milo te pose de petites questions', cap:'De temps en temps, sur l\'Accueil, Milo te demande <b>une</b> chose pour mieux te conseiller : où tu t\'entraînes, combien de temps, si tu fais <b>un autre sport</b>… Tu réponds <b>en 1 tap</b>, ou tu tapes « Plus tard ». <b>Jamais un questionnaire</b> : une seule question, et au plus une par semaine.'},
  {img:'guide/milo-frequence.jpg', tap:[.28,.53], t:'Il remarque ce que tu fais VRAIMENT', cap:'Milo compare ce que tu as <b>déclaré</b> et ce que tu fais <b>réellement</b> (ta fréquence, ton style d\'entraînement). S\'il voit un écart <b>durable</b>, il te le dit et te <b>propose</b> d\'ajuster — <b>il ne change jamais rien tout seul</b>, c\'est toi qui décides. Et il attend une vraie tendance, jamais une seule séance.'},
  {img:'guide/milo-apprend.jpg', t:'Tu vois tout ce qu\'il a appris', cap:'<b>Menu → « Ce que Milo sait de toi »</b> : une phrase te dit à quel point il peut te conseiller (elle <b>monte</b> et ne redescend jamais), et <b>« 🧠 Milo a appris récemment »</b> liste ses dernières découvertes, la plus récente en haut. Tout est <b>effaçable</b> d\'un tap. 🔒 Privé.'},
  {img:'guide/milo-memoire.jpg',tap:[.26,.63], t:'Milo retient ce que tu lui confies 🧠', cap:'Confie un truc <b>durable</b> à Milo en discutant (« je m\'entraîne le matin », « j\'ai que des haltères »…). Il te propose de le <b>retenir</b> : <b>« 🧠 Je retiens : … ? »</b> → tape <b>Oui, retiens</b> et il s\'en souvient dans toutes vos discussions. Rien sans ton accord ; tu revois tout dans <b>Menu → « Ce que Milo sait de toi »</b>.'},
  {secure:true, t:'Protège ton compte 🔒', cap:'Ajoute un <b>code perso</b> pour que <b>toi seul</b> accèdes à tes données — même depuis un autre téléphone. Va dans <b>Profil → 🔒 Protéger mon compte</b> : on vérifie ton email une fois (pense à tes spams), puis tu choisis ton code. Ça protège tes séances, ton poids et tes infos.'},
  /* ⛔ SANS IMAGE, exprès : une capture montrerait un exercice précis avec une charge précise,
     que le lecteur n'a pas — et la diapo se lirait comme une recommandation de charge. */
  {icon:'📍', t:'Un chiffre qui ne vient de nulle part le dit', cap:'Quand <b>Milo</b> propose une charge sur un exercice que <b>tu n\'as jamais noté dans l\'app</b>, il n\'a <b>aucun repère dans ton historique</b> — même si tu le pratiques depuis des années. L\'app te le dit au lieu de laisser le chiffre passer pour une mesure : <b>c\'est un point de départ à ajuster</b>. Dès ta première série notée, elle a son repère — et le message disparaît.'},
  /* ⛔ SANS IMAGE : une capture montrerait une charge et un exercice précis, que le lecteur
     n'a pas — et la diapo se lirait comme une recommandation d'intensité. */
  {icon:'💪', t:'À quel point tu as forcé', cap:'Après une série, la barre de repos te demande <b>« il t\'en restait combien ? »</b>. Un tap — <b>Échec, 0, 1, 2, 3, 4+</b> — et c\'est <b>facultatif</b>. <b>0</b> = ta dernière répétition est passée ; <b>Échec</b> = une répétition n\'est pas passée (la série passe en X). Tu le <b>revois la fois d\'après</b> pour savoir s\'il faut monter, et <b>Milo</b> peut enfin vérifier le cadre de ta discipline au lieu de le supposer.'},
  /* 📋 D-093 — règle d'or #11, point 5. ⛔ SANS IMAGE : une capture montrerait les séries et les charges de quelqu'un d'autre,
     et se lirait comme une progression à imiter — or la feuille, justement, ne juge rien. */
  {icon:'📋', t:'Tes 4 dernières séances, côte à côte', cap:'En séance, touche <b>« Précédent ▾ »</b> en haut de la colonne (ou <b>⋯ → 4 dernières séances</b>) : les 4 dernières fois où tu as fait l\'exercice, <b>série par série</b>, avec ta réserve, tes échecs et tes notes. « — » = pas de série à ce rang ; les échauffements sont à part. <b>Aucun verdict</b> : tu lis, tu décides.'},
  /* ⛔ SANS IMAGE : la carte n'apparaît que quand il y a un souvenir à relier — une capture
     montrerait un cas qui n'est pas celui du lecteur, et laisserait croire qu'elle est permanente. */
  {icon:'🕰️', t:'Il se souvient de ce que tu as vécu', cap:'Chaque check-in que tu remplis reste. Quand tu notes une douleur que tu avais <b>déjà eue il y a longtemps</b>, l\'Accueil te rappelle <b>quand</b> et <b>combien de temps</b> elle avait duré. Il <b>décrit</b> ce que tu avais noté — il ne prédit rien.'},
  /* ⛔ SANS IMAGE : les constantes dépendent de l'historique du lecteur — une capture
     montrerait des chiffres qui ne sont pas les siens. */
  {icon:'🔭', t:'Ce que ton histoire t\'apprend', cap:'Dans <b>Progrès → Séances</b>, l\'app dégage des <b>constantes</b> de tout ton historique : ton rythme réel, ce qui revient le plus, ce que tes séances travaillent le plus souvent. Des <b>faits</b>, jamais des conseils — <b>à toi d\'en tirer ce que tu veux</b>.'},
  /* ⛔ SANS IMAGE : une capture montrerait une charge et un repos précis, donc elle se lirait
     comme une recommandation d'intensité — or ce qui est vrai ici dépend de la discipline. */
  {icon:'🎽', t:'Ton cadre décide, pas une moyenne', cap:'L\'avertissement « <b>repos trop court pour du lourd</b> » suit désormais <b>ta discipline</b>. En force athlétique on te dira « viser <b>3 à 5 min</b> », parce que c\'est ce que dit ton propre cadre — pas un chiffre unique pour tout le monde. ⚠️ Il ne se <b>relâche</b> jamais : il resserre seulement là où ton cadre est plus exigeant.'},
  /* ⛔ SANS IMAGE : les chiffres dépendent de l'historique du lecteur — une capture montrerait
     des séries qui ne sont pas les siennes, et un « objectif » qu'on refuse justement d'afficher. */
  /* ⛔ SANS IMAGE EXPRÈS : une capture montrerait l'historique de quelqu'un d'autre, et le
     repli se comprend en une phrase. */
  {icon:'🗂️', t:'Progrès : Séances d\'abord', cap:'<b>Séances</b> passe en premier : ce que ton histoire montre, ce que tu travailles, et <b>tout ton historique</b> — rangé par <b>année</b> puis par <b>mois</b>, plus seulement les 20 dernières séances. Puis <b>Exercices</b> (la progression d\'un exercice) et <b>Corps &amp; santé</b> ; tes <b>Badges</b> sont dans le <b>Menu</b> ☰ → <b>Ton suivi</b>. ⭐ « Séances ce mois » (Accueil) et « Revoir la séance » (calendrier) t\'y amènent directement. 🔎 <b>Filtrer les séances</b> : un tap l\'ouvre, coche <b>un ou plusieurs</b> muscles (l\'un <b>ou</b> l\'autre).'},
  {icon:'📊', t:'Ce que tu travailles, par semaine', cap:'Dans <b>Progrès → Séances</b>, tes <b>séries de travail par groupe musculaire</b>, en <b>moyenne par semaine</b>, sur <b>28 jours</b> (ou 14, au choix). ⭐ Plusieurs semaines, parce qu\'une seule est trop courte pour dire quoi que ce soit — mais le chiffre reste <b>par semaine</b>. ⚠️ <b>Sans objectif affiché</b> : en milieu de semaine, être « en dessous » ne veut rien dire. 👉 <b>Milo</b>, lui, reçoit ces chiffres — il connaissait la règle de ta discipline sans jamais savoir combien tu en faisais.'},
  /* ⛔ SANS IMAGE : la capture montrerait UNE des deux échelles, donc elle serait fausse pour
     la moitié des lecteurs — et c'est précisément le sujet de la diapo. */
  {icon:'🎚️', t:'RIR ou RPE, comme tu veux', cap:'Si tu travailles en <b>RPE</b>, dis-le à l\'app : <b>Profil → Échelle d\'effort</b>. La question posée après chaque série, la colonne « précédent » et <b>Milo</b> passent en RPE. ⛔ C\'est la <b>même mesure</b> dite dans l\'autre sens (<i>RPE = 10 − RIR</i>) : rien n\'est converti, rien n\'est perdu, et tu peux revenir.'},
  /* \u26d4 SANS IMAGE, EXPR\u00c8S : une capture montrerait la s\u00e9ance manqu\u00e9e de QUELQU'UN
     D'AUTRE, \u00e0 une date qui n'est pas celle du lecteur \u2014 et la carte est justement celle qui
     ne doit pas ressembler \u00e0 un relev\u00e9 de fautes. */
  {icon:'\ud83d\udcc5', t:'On te demande, on ne te reproche rien', cap:'Tu avais annonc\u00e9 une s\u00e9ance et elle ne s\'est pas faite ? L\'app te demande simplement <b>ce qui s\'est pass\u00e9</b> \u2014 fatigue, boulot, emp\u00each\u00e9, douleur, flemme \u2014 et un tap suffit. \u26d4 <b>Jamais de rattrapage propos\u00e9, jamais de total affich\u00e9</b> : une s\u00e9ance loup\u00e9e n\'est pas grave \u00e0 l\'\u00e9chelle d\'une semaine. \u2b50 Si la m\u00eame raison revient souvent, Milo peut proposer d\'<b>adapter ton planning</b> \u00e0 ta vraie vie.'},
  /* ⛔ SANS IMAGE : une capture montrerait l'historique de quelqu'un d'autre, avec des
     charges et des dates qui ne sont pas celles du lecteur. */
  {icon:'📤', t:'Ton historique, en tableur ou en PDF', cap:'Dans <b>Progrès → Séances</b>, à côté de « Historique séances » : <b>📤 Exporter</b>. <b>CSV</b> pour Excel ou Numbers (une ligne par série), <b>PDF</b> pour un document lisible à montrer à un coach. ⛔ <b>Aucune donnée de santé</b> dedans : ni poids de corps, ni âge, ni sexe.'},
  /* ⛔ SANS IMAGE : une capture montrerait une charge et un repos précis — donc elle se lirait
     comme une recommandation d'intensité, or ce qui est vrai ici dépend de TON maximum. */
  {icon:'🎽', t:'Le repos suit la charge', cap:'Quand une série est <b>lourde</b> (dès 80 % de ton max), elle demande <b>3 min de repos minimum</b> — quel que soit ton objectif. Milo le sait maintenant, et si un repos trop court passe quand même, <b>l\'avertissement s\'affiche sous sa séance dans le chat</b>, avant que tu la lances. ⚠️ Il informe, il ne bloque pas : la charge ne bouge pas, c\'est toi qui décides.'},
  /* 👎 ft-v1059 — DIAPO SANS IMAGE, EXPRÈS. Une capture montrerait une réponse de Milo, donc
     un conseil que le lecteur n'a pas demandé, sous un bouton qui dit « à côté » — l'image
     laisserait croire que c'est CETTE réponse-là qui était mauvaise. Le texte se suffit. */
  {icon:'\u{1F44E}', t:'Dis-le quand Milo répond à côté', cap:'Sous chaque réponse de Milo : <b>« 👎 à côté »</b>. Un tap, quatre motifs — <b>à côté</b>, <b>trop vague</b>, <b>faux</b>, <b>il a oublié</b>. ⛔ <b>Rien de ta conversation n\'est envoyé</b> : le motif est compté sur ton téléphone. Tu peux <b>en plus</b> joindre l\'échange si tu veux que Michel le corrige — la case est <b>décochée par défaut</b>. ⭐ Chaque signalement devient un <b>test permanent</b> : c\'est comme ça que Milo s\'améliore pour de bon.'},
  /* 🔥 ft-v1082 — DIAPO SANS IMAGE, EXPRÈS. Une capture montrerait une montée précise (des kilos,
     un chrono à 2:00) : elle se lirait comme une recommandation de charge, or tout ce qui est
     dit ici est RELATIF au maximum du lecteur. Même raison que la diapo « Le repos suit la
     charge » juste au-dessus. */
  {icon:'🔥', t:'Ton échauffement se dose à ta charge', cap:'Deux choses ont changé dans ta montée en charge.<br><br>⏱️ <b>LE REPOS ENTRE PALIERS SUIT LA CHARGE.</b> Il restait à <b>45 s</b> quel que soit le poids — tu passais donc au palier le plus lourd 45 secondes après le précédent. Maintenant : <b>45 s</b> tant que c\'est léger, <b>90 s</b> à partir de 75 % de ta charge de travail, <b>2 min</b> à partir de 85 %. La barre affiche « <b>palier lourd</b> » pour que tu saches pourquoi.<br><br>⛔ <b>Jamais plus que ton propre repos de travail</b> : si tu l\'as réglé court, un palier lourd le respecte. ⏳ Et c\'est toujours un <b>maximum</b> — tu peux repartir avant.<br><br>📉 <b>MOINS DE PALIERS SUR LES CHARGES LÉGÈRES.</b> L\'app en ajoutait jusqu\'à <b>5 quelle que soit la charge</b> : un squat à 60 kg recevait le protocole d\'un squat à 150. Elle en met désormais autant que la charge le demande.<br><br>⛔ <b>Elle n\'enlève jamais un palier que Milo t\'a écrit</b> — elle arrête seulement d\'en rajouter.'},
  /* 🍔 ft-v1114 — POINT 5 DE LA RÈGLE #11. ⛔ SANS IMAGE, exprès : une capture montrerait
     des produits d'une enseigne précise et des grammes qui ne sont pas ceux du lecteur, et
     surtout elle figerait une liste de 27 produits qui va grandir. */
  {icon:'🍔', t:'Le fast-food par son nom', cap:'Tape <b>big mac</b>, <b>whopper</b>, <b>tenders kfc</b> ou <b>frites mcdo</b> dans « Ajouter un aliment » : le produit sort avec son <b>enseigne</b>, et le <b>poids de sa portion</b> t\'est proposé : un toucher suffit.<br><br>⭐ <b>D\'OÙ VIENNENT CES CHIFFRES.</b> Des <b>sources officielles des enseignes</b>, relevées puis vérifiées — pas de valeurs inventées par l\'app. C\'est pour ça que chaque ligne <b>affiche sa marque</b> : un chiffre qui ne dit pas d\'où il vient serait pire qu\'absent.<br><br>⚠️ <b>ET CERTAINES LIGNES PORTENT UN AVERTISSEMENT.</b> Quand une enseigne publie des calories qui ne collent pas aux macros de sa propre fiche, l\'app <b>te le dit</b> et te montre le chiffre qui permet de juger — au lieu de faire disparaître la ligne.<br><br>👉 <b>Pourquoi on ne la cache pas :</b> une ligne absente te pousse vers l\'estimation automatique, <b>moins fiable</b> qu\'une valeur publiée douteuse. Mieux vaut un chiffre discutable que tu peux juger qu\'une estimation que tu crois.<br><br>⛔ Si ton produit n\'y est pas : le <b>code-barres</b> ou la <b>photo de l\'étiquette</b> restent les chemins les plus sûrs.'},
  /* 🥗 ft-v1115 — POINT 5 DE LA RÈGLE #11. ⛔ SANS IMAGE : une capture montrerait une liste de
     résultats qui dépend de ce que le lecteur tape, et figerait des chiffres. */
  {icon:'🥗', t:'Tes mots trouvent ton aliment', cap:'<b>tortiglioni</b>, <b>fettuccine</b>, <b>riz jasmin</b>, <b>sticky rice</b> ne rendaient <b>rien</b> — l\'aliment était pourtant déjà dans ton téléphone. Plusieurs centaines de mots de tous les jours ouvrent maintenant la bonne porte.<br><br>⭐ <b>AUCUNE VALEUR N\'A ÉTÉ INVENTÉE.</b> Un mot ne fabrique pas une fiche : il désigne un aliment qui existait déjà dans la table officielle française, avec ses chiffres à lui.<br><br>⚠️ <b>UN CHIFFRE CHANGE, ET IL EST GROS.</b> <b>riz</b> et <b>pâtes</b> proposent maintenant la version <b>CUITE</b> en premier (155 et 167 kcal/100 g) au lieu de la crue (350 et 364). C\'est ce qu\'on a dans l\'assiette — mais c\'est <b>du simple au double</b>.<br><br>⛔ <b>La version crue n\'a pas disparu</b> : elle est <b>juste en dessous</b>. Si tu pèses tes pâtes sèches avant cuisson, prends-la.<br><br>👉 <b>Le repère qui ne trompe pas :</b> le nom le dit toujours — « cuit », « crue », « sans sel ajouté ». Un coup d\'œil avant de valider.'},
  {premium:true, t:'Passe au niveau supérieur ⭐', cap:'Avec <b>Premium</b> : Milo en <b>illimité</b> + les <b>analyses photo</b> (morphologie, étude du corps) pour un vrai coaching perso.'},
];
let _agIdx=0,_agSwipeInit=false;
function openAppGuide(){
  try{if(typeof closeMenuDrawer==='function')closeMenuDrawer();}catch(e){}
  try{if(typeof _markAnchorSeen==='function')_markAnchorSeen('menu-row-appguide');}catch(e){}
  _agIdx=0;_renderAppGuide();
  const ov=document.getElementById('ov-appguide');if(ov)ov.classList.add('open');
  if(!_agSwipeInit){
    const sl=document.getElementById('ag-slide');
    if(sl){
      let x0=null;
      sl.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;},{passive:true});
      sl.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>45)_agGo(dx<0?1:-1);},{passive:true});
    }
    _agSwipeInit=true;
  }
}
function closeAppGuide(){
  const ov=document.getElementById('ov-appguide');if(ov)ov.classList.remove('open');
  // Callback à la fermeture (ex. nouvel inscrit : enchaîner le prompt d'installation)
  if(window._afterAppGuide){const f=window._afterAppGuide;window._afterAppGuide=null;try{f();}catch(e){}}
}
function _agGo(d){
  const n=_agIdx+d;
  if(n<0)return;
  if(n>=APP_GUIDE_SLIDES.length){closeAppGuide();return;}
  _agIdx=n;_renderAppGuide();
}
function _renderAppGuide(){
  const s=APP_GUIDE_SLIDES[_agIdx];if(!s)return;
  const set=(id,html,prop)=>{const el=document.getElementById(id);if(el)el[prop||'textContent']=html;};
  const phone=document.getElementById('ag-phone'),prem=document.getElementById('ag-premium');
  const img=document.getElementById('ag-img'),tap=document.getElementById('ag-tap');
  if(s.premium||s.secure||s.icon){
    if(phone)phone.style.display='none';
    if(prem){prem.style.display='flex';prem.textContent=s.icon?s.icon:(s.secure?'🔒':'⭐');}
  } else {
    if(prem)prem.style.display='none';
    if(phone)phone.style.display='block';
    if(img&&s.img&&img.getAttribute('src')!==s.img){img.style.opacity='0';img.onload=function(){img.style.opacity='1';};img.src=s.img;}
    if(tap){
      // re-trigger l'animation du doigt à chaque slide
      if(s.tap){tap.style.display='block';tap.style.left=(s.tap[0]*100)+'%';tap.style.top=(s.tap[1]*100)+'%';tap.classList.remove('on');void tap.offsetWidth;tap.classList.add('on');}
      else tap.style.display='none';
    }
  }
  set('ag-title',s.t);set('ag-cap',s.cap,'innerHTML');
  set('ag-count',(_agIdx+1)+' / '+APP_GUIDE_SLIDES.length);
  const dots=document.getElementById('ag-dots');
  if(dots)dots.innerHTML=APP_GUIDE_SLIDES.map((_,i)=>'<span class="ag-dot'+(i===_agIdx?' on':'')+'"></span>').join('');
  const prev=document.getElementById('ag-prev');if(prev)prev.style.visibility=_agIdx===0?'hidden':'visible';
  const next=document.getElementById('ag-next');
  if(next){
    if(s.premium){next.textContent='⭐ Voir le Premium';next.onclick=_agPremiumCta;}
    else if(_agIdx===APP_GUIDE_SLIDES.length-1){next.textContent='Terminer ✓';next.onclick=function(){_agGo(1);};}
    else {next.textContent='Suivant →';next.onclick=function(){_agGo(1);};}
  }
}
// Fin du guide → emmène l'utilisateur vers Milo (Coach IA) où se trouve l'accès Premium.
function _agPremiumCta(){
  closeAppGuide();
  try{goScreen('coach',document.getElementById('nb-coach'));}catch(e){}
}

/* ── OUTILS CLONE DE TEST — ⚠️ LE CLONE A ÉTÉ RETIRÉ LE 23/08/2026 (ft-v976) ───────────────
   Décision de Michel : *« plus besoin des clones, ça permettra de gagner du temps »*.
   MESURÉ avant de couper : sur les 60 dernières versions, `clone/` a changé à chaque fois et
   **zéro fois tout seul** — il ne servait plus de bac à sable, il recopiait la prod. Il coûtait
   8 fichiers à dupliquer par version, et il a failli coûter cher le jour même (91 lignes du shim
   d'isolation effacées par un `cp` trop rapide, restaurées de justesse).

   ⛔⛔ CES GARDES `window.__FT_CLONE__` SONT VOLONTAIREMENT CONSERVÉES, ET CE N'EST PAS UN OUBLI
   (R30 — un retrait s'écrit, sinon le suivant « répare » une décision). Les retirer changerait
   des COMPORTEMENTS, pas seulement du code mort : plusieurs essais vivent derrière ces gardes et
   les débrancher les rendrait soit universels, soit perdus. On a supprimé le clone, pas arbitré
   ses expériences — c'est une décision séparée, listée dans le journal de ft-v976.
   👉 Si un bac à sable redevient nécessaire, il se refabrique depuis la prod : c'est exactement
   comme ça qu'il est né le 04/07/2026. Ces gardes rendent la reconstruction immédiate.
   ────────────────────────────────────────────────────────────────────────────────────────── */
// Affiche les éléments réservés au clone (le clone pose window.__FT_CLONE__=true dans son shim).
function _initCloneTools(){
  if(!window.__FT_CLONE__)return;
  try{document.documentElement.classList.add('is-clone');}catch(e){} // marqueur pour les éléments en test clone-only (ex. .ob-clone-only)
  const c=document.getElementById('admin-clone-reset-card');
  if(c)c.style.display='flex';
  const u=document.getElementById('admin-clone-unlimited-card');
  if(u)u.style.display='flex';
  _syncCloneUnlimBtn();
}
// Bouton admin (clone) : bascule le mode illimité des questions Milo (localStorage 'ftCloneUnlimited', préfixé cl_)
function _syncCloneUnlimBtn(){
  const b=document.getElementById('admin-clone-unlim-btn');if(!b)return;
  let on=false;try{on=localStorage.getItem('ftCloneUnlimited')==='1';}catch(e){}
  b.textContent = on ? '🔒 Repasser en 10 questions (réaliste)' : '♾️ Passer en illimité';
}
function toggleCloneUnlimited(){
  if(!window.__FT_CLONE__){toast('Réservé au clone de test','error');return;}
  let on=false;try{on=localStorage.getItem('ftCloneUnlimited')==='1';}catch(e){}
  try{ if(on) localStorage.removeItem('ftCloneUnlimited'); else localStorage.setItem('ftCloneUnlimited','1'); }catch(e){}
  _syncCloneUnlimBtn();
  if(typeof updateCoachHeader==='function')updateCoachHeader();
  toast(on?'Clone repassé en 10 questions (réaliste)':'Clone en illimité (test long)','success');
}
// Efface les données de CE clone et relance l'inscription depuis zéro (comme un nouvel inscrit, sans email).
function resetOnboardingTest(){
  if(!window.__FT_CLONE__){toast('Réservé au clone de test','error');return;}
  showConfirm('Refaire l\'inscription ?','Les données de ce clone vont être effacées et l\'inscription repartira de zéro (comme un nouvel inscrit).',()=>{
    try{localStorage.clear();}catch(e){}   // dans le clone : n'efface que les clés cl_ (stockage isolé)
    try{document.documentElement.classList.remove('ob-done');}catch(e){}
    location.reload();
  },'Recommencer');
}
// Demande le code de secours (appareil sans email admin) — overlay simple
function _promptAdminCode(){
  let ov=document.getElementById('ov-admin-code');
  if(!ov){
    ov=document.createElement('div');ov.className='overlay';ov.id='ov-admin-code';
    ov.onclick=e=>{if(e.target===ov)ov.classList.remove('open');};
    document.body.appendChild(ov);
  }
  ov.innerHTML='<div class="modal" style="max-width:340px;padding:22px 18px;">'
    +'<div style="font-size:17px;font-weight:800;color:var(--t1);margin-bottom:6px;">🔒 Accès admin</div>'
    +'<div style="font-size:13px;color:var(--t2);line-height:1.5;margin-bottom:16px;">Réservé au propriétaire. Entre le code d\'accès.</div>'
    +'<input type="password" id="admin-code-inp" inputmode="numeric" autocomplete="off" placeholder="Code" style="width:100%;box-sizing:border-box;margin-bottom:14px;" onkeydown="if(event.key===\'Enter\')_submitAdminCode()">'
    +'<button class="btn btn-red" style="width:100%;" onclick="_submitAdminCode()">Déverrouiller</button>'
    +'<button class="btn btn-bg2" style="width:100%;margin-top:8px;" onclick="document.getElementById(\'ov-admin-code\').classList.remove(\'open\')">Annuler</button>'
    +'</div>';
  ov.classList.add('open');
  setTimeout(()=>{const i=document.getElementById('admin-code-inp');if(i)i.focus();},80);
}
function _submitAdminCode(){
  const inp=document.getElementById('admin-code-inp');
  const val=inp?inp.value:'';
  const code=(typeof ADMIN_CODE!=='undefined')?ADMIN_CODE:'';
  if(val&&code&&val===code){
    try{localStorage.setItem('ft4_admin_ok','1');}catch(e){}
    document.getElementById('ov-admin-code')?.classList.remove('open');
    _toggleAdminMode();
  }else{
    toast('Code incorrect','error');
    if(inp){inp.value='';inp.focus();}
  }
}

function switchSetupTab(tab,btn){
  const cx=document.getElementById('setup-connexion');
  const pr=document.getElementById('setup-profil');
  if(tab==='connexion'){
    if(pr)pr.style.display='none';
    if(cx){cx.style.display='flex';cx.style.flexDirection='column';cx.style.gap='12px';}
    if(typeof _showAdminPremiumStatic==='function')_showAdminPremiumStatic();
    if(typeof renderErrLog==='function')renderErrLog();
  } else {
    if(cx)cx.style.display='none';
    if(pr){pr.style.display='flex';pr.style.flexDirection='column';}
  }
  document.querySelectorAll('.setup-tab').forEach(b=>b.classList.remove('active'));
  if(btn)btn.classList.add('active');
}

// ─── BADGES ──────────────────────────────────────────────────
const BADGES=[
  {id:'first_session',icon:'🏋️',name:'Premier soulevé',desc:'Première séance enregistrée',cat:'evolution'},
  {id:'fire',icon:'🔥',name:'En feu',desc:'3 séances dans la même semaine',cat:'evolution'},
  {id:'regular_10',icon:'💪',name:'Régulier',desc:'10 séances au total',cat:'evolution'},
  {id:'assidu_25',icon:'⚡',name:'Assidu',desc:'25 séances au total',cat:'evolution'},
  {id:'veteran_50',icon:'🏆',name:'Vétéran',desc:'50 séances au total',cat:'evolution'},
  {id:'legend_100',icon:'💎',name:'Légende',desc:'100 séances au total',cat:'evolution'},
  {id:'first_pr',icon:'🎯',name:'Premier PR',desc:'Premier record personnel battu',cat:'perf'},
  /* ⛔⛔ LE LIBELLÉ DISAIT « BATTUS », LE CODE COMPTE AUTRE CHOSE (corrigé ft-v1099).
     `prCount = Object.keys(S.prs).length` = le nombre d'EXERCICES qui ont un record, pas le
     nombre de records BATTUS. Mesuré : **une seule séance** avec 5 exercices différents, zéro
     record amélioré → le badge « 5 PRs battus » tombe quand même.
     ⭐⭐ ON CORRIGE LE TEXTE, PAS LE CODE, ET C'EST UN ARBITRAGE (R29) : durcir la condition
     RETIRERAIT le badge à tous ceux qui l'ont déjà. *Reprendre une récompense obtenue coûte
     plus cher qu'un libellé imprécis* — et le code, lui, mesure quelque chose de vrai et
     d'utile : la variété travaillée. On lui donne son vrai nom. */
  {id:'prog_5',icon:'📈',name:'En progression',desc:'5 exercices avec un record',cat:'perf'},
  {id:'machine_20',icon:'🚀',name:'Machine',desc:'20 exercices avec un record',cat:'perf'},
  {id:'club_100',icon:'💯',name:'Club des 100kg',desc:'Squat ou Développé Couché à 100kg',cat:'perf'},
  {id:'club_140',icon:'🔱',name:'Club des 140kg',desc:'Soulevé de Terre à 140kg',cat:'perf'},
  {id:'streak_7',icon:'📅',name:'Streak 7 jours',desc:'7 jours consécutifs d\'entraînement',cat:'streak'},
  {id:'streak_30',icon:'🌟',name:'Streak 30 jours',desc:'30 jours consécutifs',cat:'streak'},
  {id:'streak_90',icon:'🎖️',name:'Streak 90 jours',desc:'90 jours consécutifs',cat:'streak'},
  {id:'early_bird',icon:'🌅',name:'Lève-tôt',desc:'Séance avant 7h du matin',cat:'special'},
  {id:'night_owl',icon:'🌙',name:'Noctambule',desc:'Séance après 22h',cat:'special'},
  {id:'birthday',icon:'🎂',name:'Bon anniversaire',desc:'Séance le jour de ton anniversaire',cat:'special'},
  {id:'premium_badge',icon:'👑',name:'Premium',desc:'Badge doré pour les utilisateurs Premium',cat:'special'},
  {id:'super_admin',icon:'🦸',name:'Super Admin',desc:'Le boss de Force Tracker 😎',cat:'special'},
];

function _getMaxStreak(){
  /* 🚶 Les badges parlent d'ENTRAÎNEMENT : sans les activités (`_estAutre`, state.js) — une marche ne débloque ni « Premier soulevé » ni « En feu »,
     et ne prolonge pas une série de jours d'entraînement. Mêmes sorties qu'avant tant qu'aucune activité n'est enregistrée. */
  const _tr=_seancesTrain();
  if(!_tr.length)return 0;
  const dates=[...new Set(_tr.map(s=>s.date).filter(Boolean))].sort();
  if(!dates.length)return 0;
  let max=1,cur=1;
  for(let i=1;i<dates.length;i++){
    const diff=(new Date(dates[i]+'T12:00:00')-new Date(dates[i-1]+'T12:00:00'))/(864e5);
    if(Math.round(diff)===1){cur++;if(cur>max)max=cur;}else if(diff>1)cur=1;
  }
  return max;
}

function _checkBadgeCond(badge){
  const prCount=Object.keys(S.prs||{}).length;
  switch(badge.id){
    case 'first_session':return _seancesTrain().length>=1;
    case 'fire':{
      const wk={};
      _seancesTrain().forEach(sess=>{
        const d=new Date((sess.date||'')+'T12:00:00');if(isNaN(d))return;
        const m=new Date(d);m.setDate(d.getDate()-((d.getDay()+6)%7));
        const k=m.toISOString().slice(0,10);wk[k]=(wk[k]||0)+1;
      });
      return Object.values(wk).some(c=>c>=3);
    }
    case 'regular_10':return _seancesTrain().length>=10;
    case 'assidu_25':return _seancesTrain().length>=25;
    case 'veteran_50':return _seancesTrain().length>=50;
    case 'legend_100':return _seancesTrain().length>=100;
    case 'first_pr':return prCount>=1;
    case 'prog_5':return prCount>=5;
    case 'machine_20':return prCount>=20;
    case 'club_100':{
      const sq=S.prs['Squat à la Barre'],bp=S.prs['Développé Couché'];
      return !!(sq&&sq.kg>=100)||(bp&&bp.kg>=100);
    }
    case 'club_140':{const dl=S.prs['Soulevé de Terre'];return !!(dl&&dl.kg>=140);}
    case 'streak_7':return _getMaxStreak()>=7;
    case 'streak_30':return _getMaxStreak()>=30;
    case 'streak_90':return _getMaxStreak()>=90;
    case 'early_bird':return _seancesTrain().some(s=>{const h=typeof s.startHour==='number'?s.startHour:(s.ts||s.id?new Date(s.ts||s.id).getHours():-1);return h>=0&&h<7;});
    case 'night_owl':return _seancesTrain().some(s=>{const h=typeof s.startHour==='number'?s.startHour:(s.ts||s.id?new Date(s.ts||s.id).getHours():-1);return h>=22;});
    case 'birthday':{
      if(!S.bday)return false;
      const parts=(S.bday||'').split('/');if(parts.length<2)return false;
      const bd=parseInt(parts[0]),bm=parseInt(parts[1]);
      return _seancesTrain().some(sess=>{
        if(!sess.date)return false;
        const dt=new Date(sess.date+'T12:00:00');
        return dt.getDate()===bd&&(dt.getMonth()+1)===bm;
      });
    }
    case 'premium_badge':return !!S.premium;
    case 'super_admin':return typeof _isAdminUnlocked==='function' && _isAdminUnlocked();
    default:return false;
  }
}

// Progression vers un badge verrouillé (compteur + barre). null = badge sans progression (booléen).
function _badgeProgress(badge){
  const nS=_seancesTrain().length;
  const prCount=Object.keys(S.prs||{}).length;
  switch(badge.id){
    case 'first_session':return {cur:Math.min(nS,1),target:1};
    case 'regular_10':  return {cur:nS,target:10};
    case 'assidu_25':   return {cur:nS,target:25};
    case 'veteran_50':  return {cur:nS,target:50};
    case 'legend_100':  return {cur:nS,target:100};
    case 'first_pr':    return {cur:Math.min(prCount,1),target:1};
    case 'prog_5':      return {cur:prCount,target:5};
    case 'machine_20':  return {cur:prCount,target:20};
    case 'streak_7':    return {cur:_getMaxStreak(),target:7};
    case 'streak_30':   return {cur:_getMaxStreak(),target:30};
    case 'streak_90':   return {cur:_getMaxStreak(),target:90};
    case 'fire':{
      const wk={};_seancesTrain().forEach(sess=>{const d=new Date((sess.date||'')+'T12:00:00');if(isNaN(d))return;const m=new Date(d);m.setDate(d.getDate()-((d.getDay()+6)%7));const k=m.toISOString().slice(0,10);wk[k]=(wk[k]||0)+1;});
      const best=Object.values(wk).reduce((a,c)=>Math.max(a,c),0);
      return {cur:Math.min(best,3),target:3};
    }
    case 'club_100':{
      const sq=S.prs['Squat à la Barre'],bp=S.prs['Développé Couché'];
      return {cur:Math.round(Math.max(sq?sq.kg||0:0, bp?bp.kg||0:0)),target:100,unit:' kg'};
    }
    case 'club_140':{const dl=S.prs['Soulevé de Terre'];return {cur:Math.round(dl?dl.kg||0:0),target:140,unit:' kg'};}
    default:return null; // lève-tôt, noctambule, anniversaire, premium, super admin
  }
}

function checkBadges(silent){
  if(!S.badges)S.badges={};
  const newOnes=[];
  BADGES.forEach(b=>{
    if(S.badges[b.id])return;
    try{if(_checkBadgeCond(b)){S.badges[b.id]={unlockedAt:today()};newOnes.push(b);}}catch(e){}
  });
  if(newOnes.length)persist();
  if(!silent&&newOnes.length){
    newOnes.forEach((b,i)=>setTimeout(()=>toast(`${b.icon} Badge débloqué : ${b.name} !`,'success'),i*1000));
  }
}

function renderBadges(){
  const grid=document.getElementById('badge-grid');
  if(!grid)return;
  if(!S.badges)S.badges={};
  grid.innerHTML=BADGES.map(b=>{
    const unlocked=!!S.badges[b.id];
    const d=unlocked?S.badges[b.id].unlockedAt:'';
    let progHtml='';
    if(!unlocked){
      const p=(typeof _badgeProgress==='function')?_badgeProgress(b):null;
      if(p&&p.target>1){
        const cur=Math.max(0,Math.min(p.cur,p.target));
        const pct=Math.round(cur/p.target*100);
        progHtml=`<div class="badge-prog"><div class="badge-prog-bar"><div class="badge-prog-fill" style="width:${pct}%"></div></div><div class="badge-prog-txt">${cur}/${p.target}${p.unit||''}</div></div>`;
      }
    }
    return `<div class="badge-card ${unlocked?'unlocked':'locked'}">
      ${unlocked?'<div class="badge-glow"></div>':''}
      <div class="badge-icon">${b.icon}</div>
      <div class="badge-name">${b.name}</div>
      <div class="badge-desc">${b.desc}</div>
      ${d?`<div class="badge-date">${fmtD(d)}</div>`:''}
      ${progHtml}
    </div>`;
  }).join('');
}

function showPrCongrats(pr){
  if(!pr||!pr.newRm)return;
  document.getElementById('pr-name-txt').textContent=S.name||'Champion';
  document.getElementById('pr-ex-txt').textContent='Nouveau record sur '+pr.ex+' !';
  document.getElementById('pr-old-txt').textContent=pr.oldRm>0?fmt(pr.oldRm)+'kg':'–';
  document.getElementById('pr-new-txt').textContent=fmt(pr.newRm)+'kg';
  const delta=pr.oldRm>0?' (+'+fmt(pr.newRm-pr.oldRm)+'kg)':'';
  document.getElementById('pr-delta-txt').textContent='1RM estimé'+delta;
  const lvlEl=document.getElementById('pr-lvl-txt');if(lvlEl)lvlEl.style.display='none';
  document.getElementById('ov-pr-congrats').classList.add('open');
}

function fmtBday(el){
  const prev=el.value;
  let digits=prev.replace(/\D/g,'');
  if(digits.length>4)digits=digits.slice(0,4);
  let out=digits;
  if(digits.length>2)out=digits.slice(0,2)+'/'+digits.slice(2);
  if(out!==prev)el.value=out;
  saveBday(out);
}
function saveBday(val){
  S.bday=val;persist();
  checkBadges();
}

/* 📊 L'AGRÉGAT D'UNE PÉRIODE — UNE SEULE DÉFINITION pour le bilan de la semaine, celui du mois et leur comparaison (R2) (05/11/2026, mission de Michel).
   ⛔ LE DÉFAUT QU'IL RÉPARE, MESURÉ : le bilan comptait tout enregistrement comme « une séance » et additionnait `calories` — cardio compris. Le mois de référence disait
   « 4 séances · 3 jours · 49 séries · 26 005 kg · 1 457 kcal » : 3 séances de musculation et 1 séance de cardio mélangées sous le mot « séances ».
   Ce que l'agrégat sépare, et comment (les mots sont définis, pas laissés à l'intuition) :
     · séances de musculation (`nMuscu`) — les enregistrements de genre 'muscu' ; seules elles ont des séries, un volume (`_genreSeance`, state.js) ;
     · activités cardio (`nCardio`) — le nombre de BLOCS de cardio notés (un cardio seul = 1 ; un échauffement + un cardio de fin sur la même séance = 2) ;
     · autres activités (`nAutre`) — les enregistrements de genre 'autre' ;
     · jours actifs (`jours`) — les jours DISTINCTS qui portent au moins une séance OU une activité ; `joursMuscu` — ceux qui portent une séance de musculation ;
     · calories par catégorie — d'après les calories RETENUES et rangées (`calories`, `calData.cardio`) : jamais recalculées (le poids du jour n'y entre pas). Une séance de
       musculation avec cardio rend sa part cardio (`calData.cardio`) à la catégorie cardio ; un cardio seul et une activité valent leurs `calories`. La somme des trois
       catégories EST le total (`kcal.total` = Σ `calories`) : rien n'est compté deux fois, rien ne se perd.
     · ⚠️ un ANCIEN enregistrement de musculation qui porte un bloc cardio mais pas de part cardio rangée (`calData.cardio` absent) : la part ne peut pas être séparée sans
       l'inventer — il reste en musculation et il est COMPTÉ à part (`cardioNonRepartie`), pour le dire. */
function _agregatPeriode(list){
  const r={nMuscu:0,nCardioSeul:0,nCardio:0,nAutre:0,nEnreg:0,jours:0,joursMuscu:0,series:0,vol:0,
           kcal:{muscu:0,cardio:0,autre:0,total:0},cardioNonRepartie:0};
  const jours=new Set(), joursM=new Set();
  (list||[]).forEach(s=>{
    if(!s)return;
    r.nEnreg++;
    if(s.date)jours.add(s.date);
    const g=_genreSeance(s), cal=+s.calories||0;
    r.kcal.total+=cal;
    const blocs=[s.cardioAvant,s.cardio].filter(b=>b&&+b.duration>0).length;
    if(g==='autre'){ r.nAutre++; r.kcal.autre+=cal; return; }
    if(g==='cardio'){ r.nCardioSeul++; r.nCardio+=blocs; r.kcal.cardio+=cal; return; }
    r.nMuscu++; if(s.date)joursM.add(s.date);
    r.vol+=(typeof _workVol==='function'?_workVol(s):0)||s.volume||0;
    (s.exs||[]).forEach(e=>(e.sets||[]).forEach(x=>{ if(x&&x.done&&x.type!=='É'&&x.type!=='W')r.series++; }));
    r.nCardio+=blocs;
    const rangee=s.calData&&typeof s.calData.cardio==='number';
    if(blocs&&!rangee){ r.cardioNonRepartie++; r.kcal.muscu+=cal; }
    else{ const c=Math.min(cal,Math.max(0,+((s.calData&&s.calData.cardio)||0))); r.kcal.cardio+=c; r.kcal.muscu+=cal-c; }
  });
  r.jours=jours.size; r.joursMuscu=joursM.size;
  r.muscuSeul=!(r.nCardio||r.nAutre||r.nCardioSeul);   // vrai pour toute période d'avant : le bilan garde alors exactement son ancien texte
  return r;
}
const _fmtKcal=n=>Math.round(n).toLocaleString('fr-FR');
// Les lignes « calories par catégorie » (sous la ligne du total) — seulement les catégories non vides.
function _bilanKcalDetail(a){
  const p=[]; if(a.kcal.muscu>0)p.push('musculation '+_fmtKcal(a.kcal.muscu)); if(a.kcal.cardio>0)p.push('cardio '+_fmtKcal(a.kcal.cardio)); if(a.kcal.autre>0)p.push('autres '+_fmtKcal(a.kcal.autre));
  return p;
}
let _weekSumText='';
// Badge « ✅ Application mise à jour » : affiché une fois au reboot qui suit une mise à jour du code
// (le flag ft4_just_updated est posé juste avant le reload de MAJ). Pas au tout 1er install (on se
// base sur la présence d'un compte existant pour distinguer install ≠ mise à jour).
function checkJustUpdated(){
  try{
    const isUpdate=localStorage.getItem('ft4_just_updated')==='1';
    const existing=localStorage.getItem('ft4_app_seen')==='1'||!!localStorage.getItem('ft4_name');
    if(isUpdate){
      localStorage.removeItem('ft4_just_updated');
      if(existing)setTimeout(()=>{ if(typeof toast==='function')toast('✅ Application mise à jour','success'); },800);
    }
    localStorage.setItem('ft4_app_seen','1');
  }catch(e){}
}
function checkWeeklySummary(){
  const now=new Date();
  if(now.getDay()!==1)return; // lundi seulement
  const thisMonday=today();
  if(S.lastWeekSummary===thisMonday)return;
  // Semaine précédente : lundi-dimanche
  // fenêtre ancrée sur today() (midi local) : un lundi entre minuit et 2 h, l'ancienne version
  // faisait glisser la semaine résumée d'un jour (dimanche→samedi au lieu de lundi→dimanche)
  const noon=new Date(thisMonday+'T12:00:00');
  const prevMon=new Date(noon);prevMon.setDate(noon.getDate()-7);
  const prevSun=new Date(noon);prevSun.setDate(noon.getDate()-1);
  const ws=prevMon.toISOString().slice(0,10);
  const we=prevSun.toISOString().slice(0,10);
  const lastWeekSess=(S.sessions||[]).filter(s=>s.date&&s.date>=ws&&s.date<=we);
  if(!lastWeekSess.length)return;
  S.lastWeekSummary=thisMonday;persist();
  const AG=_agregatPeriode(lastWeekSess);   // 📊 une seule définition des catégories (voir `_agregatPeriode`)
  const sessCount=AG.nMuscu;                // les SÉANCES de musculation — pas tout ce qui a une date
  const totalVol=AG.vol;
  const totalCal=AG.kcal.total;
  const newBadges=Object.entries(S.badges||{})
    .filter(([,v])=>v.unlockedAt&&v.unlockedAt>=ws&&v.unlockedAt<=we)
    .map(([id])=>BADGES.find(b=>b.id===id)).filter(Boolean);
  const el=document.getElementById('week-sum-content');if(!el)return;
  const ligneW=(l,v)=>`<div class="week-sum-row"><span class="week-sum-lbl">${l}</span><span class="week-sum-val">${v}</span></div>`;
  if(AG.muscuSeul){   // semaine de musculation seule : le gabarit d'AVANT, mot pour mot (espaces et retours à la ligne compris — un témoin le compare à la version publiée)
    el.innerHTML=`
    <div style="font-size:13px;color:var(--t3);font-weight:700;margin-bottom:4px;">Semaine du ${fmtD(ws)} au ${fmtD(we)}</div>
    <div class="week-sum-row"><span class="week-sum-lbl">🏋️ Séances</span><span class="week-sum-val">${sessCount}</span></div>
    <div class="week-sum-row"><span class="week-sum-lbl">📦 Volume total</span><span class="week-sum-val">${Math.round(totalVol)} kg</span></div>
    ${totalCal?`<div class="week-sum-row"><span class="week-sum-lbl">🔥 Calories</span><span class="week-sum-val">${totalCal} kcal</span></div>`:''}
    ${newBadges.length?`<div class="week-badge-pill">🏅 ${newBadges.map(b=>b.icon+' '+b.name).join(' · ')}</div>`:''}
  `;
  }else{              // 🚶 musculation · cardio · autres activités, séparés ; calories par catégorie ET total ; les séries et le volume ne parlent que de la musculation
    const det=_bilanKcalDetail(AG);
    const rows=(AG.nMuscu?ligneW('🏋️ Séances de musculation',AG.nMuscu):'')
        +(AG.nCardio?ligneW('🏃 Activités cardio',AG.nCardio):'')
        +(AG.nAutre?ligneW('🚶 Autres activités',AG.nAutre):'')
        +ligneW('📅 Jours actifs',AG.jours)
        +(AG.nMuscu?ligneW('📦 Volume total (musculation)',Math.round(totalVol)+' kg'):'')
        +(totalCal?ligneW('🔥 Calories dépensées',_fmtKcal(totalCal)+' kcal')
          +(det.length>1?'<div data-kcal-detail style="font-size:11.5px;color:var(--t3);text-align:right;margin:-2px 0 4px;">dont '+det.join(' · ')+'</div>':''):'')
        +'<div style="font-size:11px;color:var(--t3);margin-top:6px;">Jours actifs : jours avec au moins une séance ou une activité.'
        +(AG.cardioNonRepartie?' '+AG.cardioNonRepartie+' ancienne'+(AG.cardioNonRepartie>1?'s':'')+' séance'+(AG.cardioNonRepartie>1?'s':'')+' avec cardio : sa part de cardio n\'est pas séparable (comptée en musculation).':'')+'</div>';
    el.innerHTML=`
    <div style="font-size:13px;color:var(--t3);font-weight:700;margin-bottom:4px;">Semaine du ${fmtD(ws)} au ${fmtD(we)}</div>
    ${rows}
    ${newBadges.length?`<div class="week-badge-pill">🏅 ${newBadges.map(b=>b.icon+' '+b.name).join(' · ')}</div>`:''}
  `;
  }
  _weekSumText=AG.muscuSeul
    ? `Force Tracker — Semaine du ${fmtD(ws)}\n🏋️ ${sessCount} séance${sessCount>1?'s':''}\n📦 Volume : ${Math.round(totalVol)} kg\n${totalCal?'🔥 Calories : '+totalCal+' kcal\n':''}${newBadges.length?'🏅 Badges : '+newBadges.map(b=>b.icon+' '+b.name).join(', ')+'\n':''}💪 Force Tracker`
    : `Force Tracker — Semaine du ${fmtD(ws)}\n`+(AG.nMuscu?`🏋️ ${AG.nMuscu} séance${AG.nMuscu>1?'s':''} de musculation\n`:'')+(AG.nCardio?`🏃 ${AG.nCardio} activité${AG.nCardio>1?'s':''} cardio\n`:'')+(AG.nAutre?`🚶 ${AG.nAutre} autre${AG.nAutre>1?'s':''} activité${AG.nAutre>1?'s':''}\n`:'')+`📅 ${AG.jours} jour${AG.jours>1?'s':''} actif${AG.jours>1?'s':''}\n`+(AG.nMuscu?`📦 Volume : ${Math.round(totalVol)} kg\n`:'')+(totalCal?`🔥 Calories : ${totalCal} kcal (${_bilanKcalDetail(AG).join(' · ')})\n`:'')+`${newBadges.length?'🏅 Badges : '+newBadges.map(b=>b.icon+' '+b.name).join(', ')+'\n':''}💪 Force Tracker`;
  setTimeout(()=>document.getElementById('ov-week-summary').classList.add('open'),1500);
}

/* 📅 LE BILAN DE FIN DE MOIS — CALCULÉ À LA VOLÉE, JAMAIS FIGÉ (15/08/2026)
   Michel : *« on a la pop-up en début de semaine pour savoir ce que l'on a fait, j'aimerais celle
   de fin de mois et qui est archivée sur l'application quelque part et être revue »*.

   ⭐⭐ LE CHOIX QUI COMPTE : on n'ARCHIVE PAS un instantané, on RECALCULE depuis les séances.
   Un bilan figé au 1ᵉʳ du mois se serait mis à mentir dès qu'on touche à l'historique — et ça
   vient d'arriver le soir même : le recalage des calories (ft-v867) a changé 29 séances d'un
   coup. Un instantané aurait gardé les anciens chiffres et se serait contredit avec l'écran
   Progrès, sans que rien ne le signale. *Deux sources qui se contredisent, la famille de bugs la
   plus vicieuse du projet* (R1/R2 : une information a UN propriétaire, ici `S.sessions`).
   👉 On ne mémorise donc qu'UNE chose : le dernier mois ANNONCÉ (`S.lastMonthSummary`), pour ne
   pas répéter la pop-up. Tout le reste se relit.
   ⚠️ Et le mois se compare au précédent : c'est ce qu'un bilan mensuel apporte de plus que
   l'hebdo — pas un chiffre de plus, une TENDANCE (R12 : raisonner sur des tendances). */
const _MOIS_FR=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function _moisLisible(ym){
  const [a,m]=String(ym||'').split('-');
  return (_MOIS_FR[(+m||1)-1]||'?')+' '+a;
}
// Le mois précédent d'un 'YYYY-MM'
function _moisAvant(ym){
  let [a,m]=String(ym).split('-').map(Number);
  m--; if(m<1){m=12;a--;}
  return a+'-'+String(m).padStart(2,'0');
}
// Les mois qui contiennent au moins une séance, du plus récent au plus ancien
function _moisAvecSeances(){
  const v={};
  (S.sessions||[]).forEach(s=>{ if(s&&s.date) v[String(s.date).slice(0,7)]=1; });
  return Object.keys(v).sort().reverse();
}
/** Le bilan d'un mois, recalculé depuis les séances. Rend null si le mois est vide. */
function _bilanMois(ym){
  const sess=(S.sessions||[]).filter(s=>s&&s.date&&String(s.date).slice(0,7)===ym);
  if(!sess.length) return null;
  const A=_agregatPeriode(sess);   // 📊 UNE définition des catégories, partagée avec le bilan de la semaine (voir `_agregatPeriode`)
  const vol=A.vol, kcal=A.kcal.total, series=A.series, jours=A.jours;
  // Records battus DANS le mois (la date du PR fait foi)
  const prs=Object.entries(S.prs||{})
    .filter(([,v])=>v&&v.date&&!v.premiere&&String(v.date).slice(0,7)===ym)   // D-045 : une 1ʳᵉ fois n'est pas un record battu
    .map(([nom,v])=>({nom, kg:v.kg, reps:v.reps}));
  const badges=Object.entries(S.badges||{})
    .filter(([,v])=>v&&v.unlockedAt&&String(v.unlockedAt).slice(0,7)===ym)
    .map(([id])=>(typeof BADGES!=='undefined'?BADGES.find(b=>b.id===id):null)).filter(Boolean);
  // Poids de corps : première et dernière pesée du mois
  const pesees=(S.weightLog||[]).filter(w=>w&&w.date&&String(w.date).slice(0,7)===ym)
    .sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  /* ⛔ LE MÊME `bw` FAUX QU'EN state.js, ET IL N'AVAIT PAS ÉTÉ VU (corrigé ft-v981).
     La ligne « ⚖️ Poids de corps 85 → 84 kg » du bilan mensuel ne s'affichait donc JAMAIS :
     `debut`/`fin` valaient `undefined`, et le test d'affichage plus bas échouait en silence.
     ⚠️ *Une clé fausse ne se trouve jamais toute seule* — quand on en trouve une, il faut
     chercher ses jumelles (R8). Celle-ci était protégée par sa propre fixture fausse. */
  const _pKg = w => (w && w.kg!=null) ? w.kg : (w?w.bw:undefined);
  const bw = pesees.length ? {debut:_pKg(pesees[0]), fin:_pKg(pesees[pesees.length-1])} : null;
  // ⚠️ La comparaison n'a de sens que si le mois précédent existe VRAIMENT dans l'historique.
  // Comparer à un mois où l'app n'était pas encore installée annoncerait « −100 % » à quelqu'un
  // qui n'a rien manqué du tout (R29 : le coût d'un chiffre faux n'est pas nul).
  const av=(S.sessions||[]).filter(s=>s&&s.date&&String(s.date).slice(0,7)===_moisAvant(ym));
  let comp=null;
  if(av.length){
    const P=_agregatPeriode(av);   // le mois d'avant, avec les MÊMES définitions : on compare des séances de musculation à des séances de musculation
    const volAv=P.vol;
    comp={nSess:P.nMuscu, vol:volAv,
          dSess:A.nMuscu-P.nMuscu,
          dVol:volAv?Math.round((vol-volAv)/volAv*100):null};
  }
  return {ym, label:_moisLisible(ym), nSess:A.nMuscu, vol:Math.round(vol), kcal, series, jours,
          prs, badges, bw, comp,
          nCardio:A.nCardio, nCardioSeul:A.nCardioSeul, nAutre:A.nAutre, joursMuscu:A.joursMuscu,
          kcalMuscu:A.kcal.muscu, kcalCardio:A.kcal.cardio, kcalAutre:A.kcal.autre, cardioNonRepartie:A.cardioNonRepartie, muscuSeul:A.muscuSeul};
}
let _moisVu='';
function _renderBilanMois(ym){
  const b=_bilanMois(ym); const el=document.getElementById('month-sum-content');
  if(!el) return;
  _moisVu=ym;
  if(!b){ el.innerHTML='<div style="color:var(--t3);font-size:13px;">Aucune séance ce mois-là.</div>'; return; }
  const fl=(n)=>n>0?('+'+n):String(n);
  const ligne=(l,v)=>`<div class="week-sum-row"><span class="week-sum-lbl">${l}</span><span class="week-sum-val">${v}</span></div>`;
  let h=`<div style="font-size:13px;color:var(--t3);font-weight:700;margin-bottom:4px;text-transform:capitalize;">${b.label}</div>`;
  const dS=b.comp?` <span style="font-size:11px;color:${b.comp.dSess>=0?'var(--green)':'var(--gold)'};">${fl(b.comp.dSess)}</span>`:'';
  const vV=Math.round(b.vol).toLocaleString('fr-FR')+' kg'+(b.comp&&b.comp.dVol!==null?` <span style="font-size:11px;color:${b.comp.dVol>=0?'var(--green)':'var(--gold)'};">${fl(b.comp.dVol)} %</span>`:'');
  if(b.muscuSeul){   // un mois de musculation seule : exactement l'affichage d'avant
    h+=ligne('🏋️ Séances', b.nSess+dS);
    h+=ligne('📅 Jours d\'entraînement', b.jours);
    h+=ligne('🔢 Séries de travail', b.series);
    h+=ligne('📦 Volume', vV);
    if(b.kcal) h+=ligne('🔥 Calories', b.kcal.toLocaleString('fr-FR')+' kcal');
  }else{             // 🚶 musculation · cardio · autres activités, séparés ; les séries et le volume ne parlent que de la musculation ; calories par catégorie ET total
    const det=_bilanKcalDetail({kcal:{muscu:b.kcalMuscu,cardio:b.kcalCardio,autre:b.kcalAutre}});
    if(b.nSess) h+=ligne('🏋️ Séances de musculation', b.nSess+dS);
    if(b.nCardio) h+=ligne('🏃 Activités cardio', b.nCardio);
    if(b.nAutre) h+=ligne('🚶 Autres activités', b.nAutre);
    h+=ligne('📅 Jours actifs', b.jours+(b.nSess&&b.joursMuscu!==b.jours?` <span style="font-size:11px;color:var(--t3);">(dont ${b.joursMuscu} de musculation)</span>`:''));
    if(b.nSess){ h+=ligne('🔢 Séries de travail', b.series); h+=ligne('📦 Volume', vV); }
    if(b.kcal){ h+=ligne('🔥 Calories dépensées', b.kcal.toLocaleString('fr-FR')+' kcal');
      if(det.length>1) h+=`<div data-kcal-detail style="font-size:11.5px;color:var(--t3);text-align:right;margin:-2px 0 4px;">dont ${det.join(' · ')}</div>`; }
    h+='<div style="font-size:11px;color:var(--t3);margin-top:6px;">Jours actifs : jours avec au moins une séance ou une activité.'
      +(b.cardioNonRepartie?' '+b.cardioNonRepartie+' ancienne'+(b.cardioNonRepartie>1?'s':'')+' séance'+(b.cardioNonRepartie>1?'s':'')+' avec cardio : sa part de cardio n\'est pas séparable (comptée en musculation).':'')+'</div>';
  }
  if(b.bw && b.bw.debut!=null && b.bw.fin!=null && b.bw.debut!==b.bw.fin){
    const d=Math.round((b.bw.fin-b.bw.debut)*10)/10;
    h+=ligne('⚖️ Poids de corps', b.bw.debut+' → '+b.bw.fin+' kg <span style="font-size:11px;color:var(--t3);">('+fl(d)+')</span>');
  }
  if(b.prs.length){
    h+=`<div class="week-badge-pill" style="margin-top:8px;">🏆 ${b.prs.length} record${b.prs.length>1?'s':''} — `
      +b.prs.slice(0,3).map(p=>_escNote?_escNote(p.nom):p.nom).join(' · ')
      +(b.prs.length>3?` +${b.prs.length-3}`:'')+`</div>`;
  }
  if(b.badges.length){
    h+=`<div class="week-badge-pill">🏅 ${b.badges.map(x=>x.icon+' '+x.name).join(' · ')}</div>`;
  }
  if(!b.comp) h+=`<div style="font-size:11.5px;color:var(--t3);margin-top:8px;">Pas de mois précédent dans ton historique — rien à comparer pour l\'instant.</div>`;
  el.innerHTML=h;
  // le sélecteur de mois
  const sel=document.getElementById('month-sum-pick');
  if(sel){
    const mois=_moisAvecSeances();
    sel.innerHTML=mois.map(m=>`<button class="btn ${m===ym?'btn-red':'btn-bg2'}" style="width:auto;flex:0 0 auto;padding:7px 12px;font-size:12px;text-transform:capitalize;" onclick="_renderBilanMois('${m}')">${_moisLisible(m)}</button>`).join('');
  }
}
/** Ouvre les bilans mensuels — sur le mois demandé, sinon le plus récent qui a des séances. */
function openMonthReports(ym){
  const mois=_moisAvecSeances();
  if(!mois.length){ if(typeof toast==='function')toast('Aucune séance enregistrée pour l\'instant','info'); return; }
  _renderBilanMois(ym&&mois.indexOf(ym)>=0?ym:mois[0]);
  const ov=document.getElementById('ov-month-summary'); if(ov)ov.classList.add('open');
}
/** Au 1ᵉʳ passage d'un nouveau mois : on annonce le bilan du mois écoulé, UNE fois. */
function checkMonthlySummary(){
  try{
    const t=(typeof today==='function')?today():new Date().toISOString().slice(0,10);
    const moisCourant=t.slice(0,7);
    const moisEcoule=_moisAvant(moisCourant);
    if(S.lastMonthSummary===moisEcoule) return;      // déjà annoncé
    if(!_bilanMois(moisEcoule)) return;              // rien à raconter
    S.lastMonthSummary=moisEcoule; persist();
    setTimeout(()=>openMonthReports(moisEcoule), 2200);   // après le bilan hebdo, pas en même temps
  }catch(e){ console.warn('[bilan mensuel]',e); }
}
function copyMonthSummary(){
  const b=_bilanMois(_moisVu); if(!b) return;
  const txt=b.muscuSeul
    ? `Force Tracker — ${b.label}\n🏋️ ${b.nSess} séance${b.nSess>1?'s':''}\n📦 Volume : ${Math.round(b.vol).toLocaleString('fr-FR')} kg`
      +(b.kcal?`\n🔥 ${b.kcal.toLocaleString('fr-FR')} kcal`:'')
      +(b.prs.length?`\n🏆 ${b.prs.length} record${b.prs.length>1?'s':''}`:'')
    : `Force Tracker — ${b.label}`
      +(b.nSess?`\n🏋️ ${b.nSess} séance${b.nSess>1?'s':''} de musculation`:'')
      +(b.nCardio?`\n🏃 ${b.nCardio} activité${b.nCardio>1?'s':''} cardio`:'')
      +(b.nAutre?`\n🚶 ${b.nAutre} autre${b.nAutre>1?'s':''} activité${b.nAutre>1?'s':''}`:'')
      +`\n📅 ${b.jours} jour${b.jours>1?'s':''} actif${b.jours>1?'s':''}`
      +(b.nSess?`\n📦 Volume : ${Math.round(b.vol).toLocaleString('fr-FR')} kg`:'')
      +(b.kcal?`\n🔥 ${b.kcal.toLocaleString('fr-FR')} kcal (${_bilanKcalDetail({kcal:{muscu:b.kcalMuscu,cardio:b.kcalCardio,autre:b.kcalAutre}}).join(' · ')})`:'')
      +(b.prs.length?`\n🏆 ${b.prs.length} record${b.prs.length>1?'s':''}`:'');
  navigator.clipboard.writeText(txt).then(()=>toast('Bilan copié !','success')).catch(()=>toast('Copie impossible','error'));
}
function copyWeekSummary(){
  navigator.clipboard.writeText(_weekSumText).then(()=>toast('Résumé copié !','success')).catch(()=>toast('Copie impossible','error'));
  document.getElementById('ov-week-summary').classList.remove('open');
}

// ─── PLAN DE REPAS IA ────────────────────────────────────────
// ── Régime alimentaire + restrictions (végé, halal, allergies…) ──
function _renderDietCard(){
  const el=document.getElementById('diet-card'); if(!el)return;
  const diet=S.diet||'';
  const dietBtn=(v,l)=>`<button onclick="setDiet('${v}')" class="btn ${diet===v?'btn-red':'btn-bg2'}" style="font-size:13px;padding:10px 6px;letter-spacing:0;">${l}</button>`;
  const restr=S.dietRestrictions||[];
  const rBtn=(k,l)=>`<button onclick="toggleDietRestriction('${k}')" class="btn ${restr.includes(k)?'btn-red':'btn-bg2'}" style="width:auto;flex:0 0 auto;font-size:12px;padding:8px 12px;border-radius:20px;">${l}</button>`;
  el.innerHTML=`<div class="card cp" style="display:flex;flex-direction:column;gap:13px;">
    <div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:6px;">Type d'alimentation</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">${dietBtn('omnivore','Omnivore')}${dietBtn('vegetarien','Végétarien')}${dietBtn('vegan','Végan')}${dietBtn('pescetarien','Pescétarien')}</div>
    </div>
    <div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:6px;">Restrictions (plusieurs possibles)</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">${rBtn('halal','🕌 Halal')}${rBtn('casher','✡️ Casher')}${rBtn('sansporc','Sans porc')}${rBtn('sansboeuf','Sans bœuf')}${rBtn('sansalcool','Sans alcool')}${rBtn('sanslactose','Sans lactose')}${rBtn('sansgluten','Sans gluten')}</div>
    </div>
    <div>
      <div style="font-size:12px;color:var(--t3);margin-bottom:6px;">Allergies / aliments à éviter</div>
      <input id="diet-notes-inp" type="text" value="${(S.dietNotes||'').replace(/"/g,'&quot;')}" oninput="saveDietNotes(this.value)" placeholder="ex. fruits à coque, fruits de mer…" style="width:100%;padding:10px;border-radius:10px;border:1.5px solid var(--sep);background:var(--bg2);color:var(--t1);font-family:var(--font);font-size:13.5px;box-sizing:border-box;">
    </div>
    <div style="font-size:11px;color:var(--t3);line-height:1.45;">🥗 Milo et le plan de repas respectent tout ça — jamais un aliment que tu ne manges pas.</div>
    ${S.foodMode?`<div style="font-size:11.5px;color:var(--green);line-height:1.45;">✅ Ton mode <b>${(typeof FOOD_MODE_LABELS!=='undefined'&&FOOD_MODE_LABELS[S.foodMode])||S.foodMode}</b> est actif — ces réglages s'appliquent <b>en plus</b> : tes repas sont d'abord adaptés au mode, puis à ton type d'alimentation et à tes restrictions.</div>`:''}
    ${diet==='vegan'?'<div style="font-size:11.5px;color:var(--gold);line-height:1.45;">💊 Végan : protéine végétale (pois/riz) au lieu de la whey · pense B12, oméga-3 (algues), vitamine D, fer.</div>':diet==='vegetarien'?'<div style="font-size:11.5px;color:var(--gold);line-height:1.45;">💊 Végétarien : whey/œufs OK · surveille le fer et la B12.</div>':''}
  </div>`;
}
function setDiet(v){ S.diet=(S.diet===v?'':v); if(typeof persist==='function')persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced(); _renderDietCard(); }
function toggleDietRestriction(k){
  const a=(S.dietRestrictions||[]).slice(); const i=a.indexOf(k);
  if(i>=0)a.splice(i,1); else a.push(k);
  S.dietRestrictions=a; if(typeof persist==='function')persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced(); _renderDietCard();
}
let _dietNotesT=null;
function saveDietNotes(v){ S.dietNotes=v; if(_dietNotesT)clearTimeout(_dietNotesT); _dietNotesT=setTimeout(function(){ if(typeof persist==='function')persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced(); },600); }

async function generateMealPlan(regenDay,regenMeal){
  if(!S.url){toast('Connexion requise','error');return;}
  /* ⛔ 4ᵉ copie de « a-t-on de quoi calculer ? » ramenée à son propriétaire (R2, state.js).
     ⭐ Le message NOMME désormais ce qui manque vraiment, au lieu de réciter les trois champs :
     on ne demande pas sa taille à quelqu'un qui l'a déjà donnée. */
  {const _mq=profilCaloriqueManquants();
   if(_mq.length){toast('Complète ton profil d\'abord — il manque '+_etManquants(_mq),'error');return;}}
  const isPrem=S.premium,td=today();
  const isRegen=!!(regenDay&&regenMeal);
  if(isRegen&&!isPrem){
    if(S.mealPlan&&S.mealPlan.regenDate===td&&(S.mealPlan.regenCount||0)>=1){
      toast('1 régénération/jour en gratuit · Premium = illimité ⭐','info');return;
    }
  }
  const btn=isRegen?null:document.getElementById('mp-gen-btn');
  if(btn){btn.disabled=true;btn.textContent='⏳ Génération...';}
  const macros=calcMacros(S.nutritionPhase);
  const cp=getMensCyclePhase();
  const _diet=(typeof dietSummary==='function')?dietSummary():'';
  const ctx=`Profil: ${S.gender==='H'?'Homme':'Femme'}, ${S.age} ans, ${S.bw}kg, objectif: ${GOAL_LABELS[S.goal]||S.goal}, phase: ${S.nutritionPhase}`
    +`\nMacros/jour: ${macros.calories} kcal · P ${macros.prot_g}g · G ${macros.carbs_g}g · L ${macros.fat_g}g`
    +(cp&&cp.phase?`\nCycle: phase ${cp.phase} (jour ${cp.day}/${S.mensCycleDur})`:'')
    +(S.morphotype?` · Morphotype: ${S.morphotype}`:'')
    +(_diet?`\n⚠️ RÉGIME À RESPECTER ABSOLUMENT: ${_diet}. N'inclus AUCUN aliment interdit ni non conforme.`:'');
  try{
    const body={action:'generateMealPlan',context:ctx,scope:isPrem?'week':'day',startDate:td};
    if(isRegen){body.regenDay=regenDay;body.regenMeal=regenMeal;}
    const resp=await fetch(_aiUrl('generateMealPlan'),{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});
    const data=await resp.json();
    if(!data||data.status!=='ok'||!data.plan){toast('Erreur IA : '+(data&&data.message||'réessaie'),'error');return;}
    if(isRegen){
      if(!S.mealPlan)S.mealPlan={days:[],generatedAt:td,regenDate:null,regenCount:0};
      const newDay=data.plan.days&&data.plan.days[0];
      if(newDay){
        const ex=S.mealPlan.days.find(d=>d.date===regenDay);
        if(ex){const nm=newDay.meals&&newDay.meals[0];if(nm){const idx=ex.meals.findIndex(m=>m.name===regenMeal);if(idx>=0)ex.meals[idx]=nm;else ex.meals.push(nm);}}
      }
      if(!isPrem){if(S.mealPlan.regenDate!==td){S.mealPlan.regenDate=td;S.mealPlan.regenCount=0;}S.mealPlan.regenCount=(S.mealPlan.regenCount||0)+1;}
      toast('Repas régénéré ✅','success');
    }else{
      /* ⛔⛔ UNE GÉNÉRATION COMPLÈTE NE REMET PLUS LE COMPTEUR DU JOUR À ZÉRO (19/09/2026).
         Le plafond « 1 régénération/jour en gratuit » vit DANS `S.mealPlan` — que cette
         ligne réécrivait en entier avec `regenCount:0`. 👉 *Le plafond se levait en appuyant
         sur le bouton d'à côté*, qui n'a lui aucun plafond : une génération complète, et la
         régénération redevenait disponible, autant de fois qu'on voulait.
         ⭐ On REPORTE le compteur du jour au lieu de l'effacer. Un jour différent repart
         bien à zéro — c'est le sens de « par jour », pas une exception.
         ⚠️ Correctif LOCAL et CLIENT : il ne dépend d'aucun verrou serveur (consigne de
         Michel). Le vrai verrou reste à poser côté serveur, et l'écart est écrit dans le
         registre — ici on ferme seulement la porte qui rendait la règle décorative. */
      const _rgD=(S.mealPlan&&S.mealPlan.regenDate)||null;
      const _rgN=(_rgD===td)?(parseInt(S.mealPlan.regenCount,10)||0):0;
      S.mealPlan={days:data.plan.days||[],generatedAt:td,
                  regenDate:(_rgD===td?td:null),regenCount:_rgN};
      toast(isPrem?'Semaine générée ✅':'Repas du jour généré ✅','success');
    }
    persist();renderMealPlanIA();
  }catch(e){toast('Erreur réseau : '+e.message,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='🍽️ Générer'+(isPrem?' ma semaine':' mon repas du jour');}}
}

// ─── IMPORT PLAN ALIMENTAIRE (photo/PDF d'un diététicien) ──────────────
let _mealImpPhotos=[],_mealImpExtracted=null;
/* 📷 ft-v1178 — LE 3ᵉ IMPORT, celui que Michel n'avait PAS signalé. Trouvé par l'audit qu'il a
   demandé avant de coder : il portait le défaut à l'identique (extraction issue d'un appel IA,
   effacée à la réouverture, overlay sans `data-no-dismiss`). Même propriétaire (`_scanEnCours`,
   log.js) — *un audit qui ne cherche que le cas signalé n'est pas un audit*. */
function openImportMeal(){
  if(typeof _scanEnCours==='function' && _scanEnCours(_mealImpPhotos,_mealImpExtracted)){
    if(typeof _bandeauReprise==='function')_bandeauReprise('mimp-reprise', mealImpRecommencer);
    if(_mealImpExtracted){ mealImpGoStep(4); if(typeof _renderMealImpConfirm==='function')_renderMealImpConfirm(); }
    else { mealImpGoStep(2); if(typeof _renderMealImpThumbs==='function')_renderMealImpThumbs(); }
  }else{
    mealImpRecommencer(true);
  }
  document.getElementById('ov-import-meal').classList.add('open');
}
function mealImpRecommencer(silencieux){
  _mealImpPhotos=[];_mealImpExtracted=null;
  if(typeof _cacheReprise==='function')_cacheReprise('mimp-reprise');
  mealImpGoStep(1);
  if(!silencieux && typeof toast==='function')toast('Nouveau scan','info');
}
function closeImportMeal(){document.getElementById('ov-import-meal').classList.remove('open');}
function mealImpGoStep(n){
  [1,2,3,4].forEach(i=>{
    const s=document.getElementById('mimp-s'+i);if(s)s.style.display='none';
    const dot=document.getElementById('mimp-dot-'+i);if(dot)dot.classList.toggle('active',i===n);
  });
  const s=document.getElementById('mimp-s'+n);
  if(s)s.style.display=(n===1||n===4)?'block':'flex';
  if(n===1)['mimp-cam-inp','mimp-gal-inp','mimp-file-inp','mimp-more-inp','mimp-more-file-inp'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
}
function addMealImportPhoto(input){
  const files=[...input.files];if(!files.length)return;
  const loadFile=f=>new Promise(res=>{
    const img=new Image(),url=URL.createObjectURL(f);
    img.onload=()=>{
      const max=1200,canvas=document.createElement('canvas');
      let w=img.width,h=img.height;
      if(w>max||h>max){const r=Math.min(max/w,max/h);w=Math.round(w*r);h=Math.round(h*r);}
      canvas.width=w;canvas.height=h;
      const c2d=canvas.getContext('2d');
      if(!c2d){URL.revokeObjectURL(url);res(null);return;}
      c2d.drawImage(img,0,0,w,h);URL.revokeObjectURL(url);
      res({data:canvas.toDataURL('image/jpeg',0.82).split(',')[1],type:'image/jpeg'});
    };
    img.src=url;
  });
  Promise.all(files.map(loadFile)).then(results=>{
    _mealImpPhotos.push(...results.filter(Boolean));
    _renderMealImpThumbs();mealImpGoStep(2);
  });
}
async function addMealImportFile(input){
  const files=[...input.files];if(!files.length)return;
  const MAX_MB=15,results=[];
  for(const f of files){
    if(f.size>MAX_MB*1024*1024){toast('Fichier trop volumineux (max '+MAX_MB+' MB)','error');continue;}
    const name=(f.name||'').toLowerCase();
    if(f.type==='application/pdf'||name.endsWith('.pdf')){
      try{
        toast('Lecture du PDF…','info');
        const pages=await _pdfToImages(f);
        if(!pages.length){toast('PDF vide ou illisible','error');continue;}
        results.push(...pages);
      }catch(e){toast('Erreur PDF : '+(e.message||e),'error');}
    }
  }
  if(results.length){_mealImpPhotos.push(...results);_renderMealImpThumbs();mealImpGoStep(2);}
}
function _renderMealImpThumbs(){
  const el=document.getElementById('mimp-thumbs');if(!el)return;
  el.innerHTML=_mealImpPhotos.map((p,i)=>{
    const isDoc=p.type==='application/pdf'||p.isText;
    const thumb=isDoc
      ?`<div style="width:72px;height:72px;border-radius:8px;border:2px solid var(--sep);background:var(--bg3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;"><span style="font-size:24px;">📄</span><span style="font-size:9px;color:var(--t3);max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.name||'Page'}</span></div>`
      :`<img src="data:${p.type};base64,${p.data}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;border:2px solid var(--sep);">`;
    return`<div style="position:relative;display:inline-block;">${thumb}<button onclick="removeMealImpPhoto(${i})" style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:10px;background:var(--red);color:#fff;border:none;font-size:11px;line-height:1;cursor:pointer;padding:0;font-family:var(--font);">✕</button></div>`;
  }).join('');
}
function removeMealImpPhoto(i){
  _mealImpPhotos.splice(i,1);
  if(!_mealImpPhotos.length){mealImpGoStep(1);return;}
  _renderMealImpThumbs();
}
async function analyzeMealImport(){
  if(!_mealImpPhotos.length){toast('Ajoute au moins une photo','error');return;}
  if(!S.url){toast('Connexion Apps Script requise','error');return;}
  mealImpGoStep(3);
  let raw='';
  try{
    const diet=(typeof dietSummary==='function')?dietSummary():'';
    const r=await fetch(_aiUrl('importMealPlan'),{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'importMealPlan',images:_mealImpPhotos,diet})});
    raw=await r.text();
    console.log('[ImportMeal] Réponse brute :',raw);
    const d=JSON.parse(raw);
    if(d.status!=='ok'||!d.data)throw new Error(d.error||'Extraction échouée');
    _mealImpExtracted=d.data;
    _renderMealImpConfirm();
    mealImpGoStep(4);
  }catch(e){
    console.error('[ImportMeal] Erreur :',e.message,'| Brut :',raw);
    mealImpGoStep(2);
    toast('Erreur analyse : '+e.message,'error');
  }
}
function _renderMealImpConfirm(){
  const d=_mealImpExtracted;if(!d)return;
  const nameEl=document.getElementById('mimp-plan-name');
  if(nameEl)nameEl.textContent=d.planName||'Plan alimentaire importé';
  const el=document.getElementById('mimp-preview');if(!el)return;
  el.innerHTML=(d.days||[]).map((day,di)=>`
    <div style="background:var(--bg3);border-radius:10px;padding:10px 12px;">
      <div style="font-weight:700;font-size:13px;color:var(--red);margin-bottom:8px;text-transform:uppercase;letter-spacing:.05em;">${_escNote(day.label||'Jour '+(di+1))}</div>
      ${(day.meals||[]).map(m=>`
        <div style="background:var(--bg2);border-radius:8px;padding:8px 10px;margin-bottom:5px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div style="font-size:13px;font-weight:600;">${_escNote(m.name)}</div>
            <span style="font-size:12px;font-weight:700;color:var(--red);">${m.kcal||0} kcal</span>
          </div>
          <ul style="margin:4px 0 0;padding:0 0 0 16px;">${(m.foods||[]).map(f=>`<li style="font-size:12px;color:var(--t2);">${_escNote(f)}</li>`).join('')}</ul>
          <div style="font-size:11px;color:var(--t3);margin-top:4px;">P ${m.prot||0}g · G ${m.carbs||0}g · L ${m.fat||0}g</div>
        </div>`).join('')}
    </div>`).join('');
}
function finalImportMeal(){
  const d=_mealImpExtracted;
  if(!d||!(d.days||[]).length){toast('Aucun repas à importer','error');return;}
  const td=today();
  const days=d.days.map((day,i)=>{
    // ancré sur today() (midi local) : à 00 h 30, l'ancien calcul faisait démarrer le plan « hier »
    const dt=new Date(td+'T12:00:00');dt.setDate(dt.getDate()+i);
    const date=dt.toISOString().slice(0,10);
    return{date,label:day.label||'',meals:(day.meals||[]).map(m=>({
      name:m.name||'Repas',foods:m.foods||[],kcal:m.kcal||0,prot:m.prot||0,carbs:m.carbs||0,fat:m.fat||0
    }))};
  });
  S.mealPlan={days,generatedAt:td,regenDate:null,regenCount:0,imported:true,planName:d.planName||''};
  persist();
  mealImpRecommencer(true);                              // ft-v1178 : scan consommé → on le vide
  closeImportMeal();
  if(typeof renderMealPlanIA==='function')renderMealPlanIA();
  toast('Plan alimentaire importé ! 🍽️','success');
}

// ─── AUTO-RESTAURATION ───────────────────────────────────────
let _lastSavedEmail='';
function _saveEmailRedundant(email){
  if(!email||email===_lastSavedEmail)return;
  _lastSavedEmail=email;
  try{document.cookie='ft_email='+encodeURIComponent(email)+';max-age=31536000;samesite=strict;path=/';}catch(e){}
  if(S.sessions&&S.sessions.length>0){try{document.cookie='ft_had_data=1;max-age=31536000;samesite=strict;path=/';}catch(e){}}
  try{
    var req=indexedDB.open('ft_meta',1);
    req.onupgradeneeded=function(e){e.target.result.createObjectStore('meta',{keyPath:'key'});};
    req.onsuccess=function(e){try{e.target.result.transaction('meta','readwrite').objectStore('meta').put({key:'email',value:email});}catch(e2){}};
  }catch(e){}
}
/* 🔐 AUTH-CLOUD-CLOSURE-01 — OUBLIER UN EMAIL, C'EST L'OUBLIER PARTOUT OÙ IL EST RANGÉ (D1).
   L'email vit à TROIS endroits (`ft4_email`, le cookie `ft_email`, IndexedDB `ft_meta`) — c'est voulu, pour survivre à
   une purge iOS. ⛔ Mais « continuer sans email » ne vidait que `S.email` : au rechargement, `index.html` réinjectait le
   cookie (un `ft4_email` vide vaut absence), le compte A était restauré PAR-DESSUS le nouveau profil local, puis pesées et
   séances partaient vers A (mesuré : 3 profils, 3 miroirs, 2 séances). Un seul propriétaire de l'oubli, ici. */
function _oublierEmailLocal(){
  try{localStorage.removeItem('ft4_email');}catch(e){}
  try{document.cookie='ft_email=;max-age=0;samesite=strict;path=/';}catch(e){}
  _lastSavedEmail='';
  try{
    var req=indexedDB.open('ft_meta',1);
    req.onupgradeneeded=function(e){e.target.result.createObjectStore('meta',{keyPath:'key'});};
    req.onsuccess=function(e){try{e.target.result.transaction('meta','readwrite').objectStore('meta').delete('email');}catch(e2){}};
  }catch(e){}
}
async function _getEmailFromIDB(){
  return new Promise(function(resolve){
    try{
      var req=indexedDB.open('ft_meta',1);
      req.onupgradeneeded=function(e){e.target.result.createObjectStore('meta',{keyPath:'key'});};
      req.onsuccess=function(e){
        try{var g=e.target.result.transaction('meta','readonly').objectStore('meta').get('email');g.onsuccess=function(r){resolve(r.result?r.result.value:null);};g.onerror=function(){resolve(null);};}catch(e2){resolve(null);}
      };
      req.onerror=function(){resolve(null);};
      setTimeout(function(){resolve(null);},600);
    }catch(e){resolve(null);}
  });
}
async function _silentCloudRestore(email){
  if(!S.url)return false;
  try{
    const ctrl=new AbortController();const tId=setTimeout(()=>ctrl.abort(),5000);
    const r=await fetch(S.url,{method:'POST',redirect:'follow',signal:ctrl.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'loadProfile',email,authCode:_authCode()})});
    clearTimeout(tId);const d=await r.json();
    /* 🛡️ COOKIE-PROFILE-01 : « introuvable » est une RÉPONSE — l'indice (IndexedDB) ne vaut rien, on l'oublie. Un profil
       trouvé SANS séance est un vrai profil (avant, il était ignoré et l'app repartait d'un profil par défaut). */
    if(d.status==='not_found'&&typeof _restauAttendue==='function'&&_restauAttendue()){
      S.email='';try{localStorage.removeItem('ft4_email');}catch(e){} _restauResolue(); return false; }
    if(d.status!=='ok'||!d.profile)return false;
    S.email=email;
    try{localStorage.setItem('ft4_email',email);localStorage.setItem('ft4_ob2','1');document.documentElement.classList.add('ob-done');}catch(e){}
    _wnPremiereArrivee(false);   // appareil neuf d'un compte existant : pas l'historique des nouveautés
    _applyRestoreData(d);
    if(typeof _restauResolue==='function')_restauResolue();   // COOKIE-PROFILE-01 : profil réellement récupéré
    _saveEmailRedundant(email);
    try{document.getElementById('ov-reconnect')?.classList.remove('open');}catch(e){}
    toast('✅ Données resynchronisées','success');
    try{renderHome();}catch(e){}try{if(typeof renderSetup==='function')renderSetup();}catch(e){}
    return true;
  }catch(e){console.warn('[FT auto-restore]',e.message);return false;}
}
function _showReconnectOverlay(){
  const ov=document.getElementById('ov-reconnect');if(ov)ov.classList.add('open');
}
window.doReconnect=async function(){
  const inp=document.getElementById('reconnect-email-inp');if(!inp)return;
  const email=inp.value.trim().toLowerCase();
  if(!email||!email.includes('@')){toast('Email invalide','error');return;}
  const btn=document.getElementById('reconnect-btn');const st=document.getElementById('reconnect-status');
  if(btn){btn.disabled=true;btn.textContent='🔄 Recherche…';}
  if(st){st.style.display='block';st.textContent='Connexion en cours…';}
  const ok=await _silentCloudRestore(email);
  if(!ok){if(st){st.style.display='block';st.textContent='❌ Aucun compte trouvé pour cet email.';}toast('Aucun compte trouvé','error');}
  if(btn){btn.disabled=false;btn.textContent='🔄 Retrouver mes données';}
};
window.closeReconnect=function(){try{document.getElementById('ov-reconnect')?.classList.remove('open');}catch(e){}};

// ─── INIT ────────────────────────────────────────────────────
load();
// ─ Récupération brouillon après crash de finishWorkout ────────
/* 🗂️ LOT 3C (28/09/2026) — CE BROUILLON EST-IL UNE SÉANCE DÉJÀ ENREGISTRÉE ? Par son IDENTITÉ,
   jamais par un indice.
   ⛔ Historique, pour ne pas le refaire : master regardait `S.sessions[0]` (même date, assez
   d'exercices) — perte d'un brouillon jamais enregistré dès qu'une autre séance du jour avait
   assez d'exercices, doublon depuis le nouvel ordre du Lot 3. Le Lot 3B reliait le brouillon par
   son horloge (`startTs`/`duration`) — réfuté : une séance d'un autre appareil apportée par
   « Restaurer » pouvait la satisfaire et faire jeter un brouillon réel.
   ⭐ Règle : un brouillon est « déjà enregistré » SI ET SEULEMENT SI une séance porte exactement
   son `runId` (`_assurerRunIdSeance`, state.js ; recopié par `finishWorkout`). Sinon — `runId`
   inconnu, ou brouillon ancien sans `runId` — on RÉCUPÈRE : un doublon possible vaut mieux
   qu'un entraînement perdu. Aucune date, durée, heure ni contenu n'entre dans la décision. */
function _brouillonDejaEnregistre(draft){
  const r=draft&&draft.runId;
  if(!r) return false;
  return ((typeof S!=='undefined'&&Array.isArray(S.sessions))?S.sessions:[]).some(s=>s&&s.runId===r);
}
(function _recoverDraft(){
  try{
    const draftStr=localStorage.getItem('ft4_wkt_draft');
    if(!draftStr||draftStr==='null')return;
    const draft=JSON.parse(draftStr);
    if(!draft||!draft.exs||!draft.exs.length)return;
    // Si S.wkt est null mais que le brouillon existe → finishWorkout a crashé
    // Déjà enregistrée ? Seulement si une séance porte SON identité (`runId`) — LOT 3C.
    if(_brouillonDejaEnregistre(draft)){localStorage.removeItem('ft4_wkt_draft');return;}
    // Restaurer S.wkt depuis le brouillon si pas déjà actif
    if(!S.wkt||!S.wkt.exs||!S.wkt.exs.length){
      S.wkt=draft;
      try{localStorage.setItem('ft4_wkt',draftStr);}catch(e){}
    }
  }catch(e){}
})();
/* 🔄 LA VERSION AFFICHÉE EST CELLE DU CODE QUI TOURNE — PAS CELLE DU CACHE (MAJV, lot E, 15/11/2026).
   ⛔⛔ LE DÉFAUT (démontré par rejeu le 14/11 ; banc `tests/parcours/maj_version.js`) : ce libellé lisait la CLÉ DU CACHE du service worker
   (`caches.keys()`). Or une mise à jour installe le NOUVEAU cache, supprime l'ancien — et la page, elle, GARDE l'ancien code en mémoire jusqu'à
   ce qu'elle se recharge, ce qui n'arrive que sur l'Accueil (ft-v1184 : on n'arrache jamais l'écran). Une app restée ouverte sur Séance ou
   Profil affichait donc « ft-v1267 » pendant que l'ancien code `ft-v1266` tournait encore (import non regroupé, éditeur sans « Aujourd'hui »).
   *Un numéro qui ne dit pas ce qui tourne est pire qu'un numéro absent : il fait chercher le défaut dans le mauvais code.*
   👉 La seule chose qui sait quel code est en mémoire, c'est le code lui-même : `APP_BUILD`. Il doit valoir EXACTEMENT `const CACHE` de `sw.js`.
   Deux endroits qui portent le même nombre (R2), donc un GARDE : `tools/check_regles.py` (contrôle « version du code ») et le banc
   `tests/parcours/maj_version.js` (MAJV-D2) REFUSENT la livraison s'ils divergent. ⛔ Le nouveau numéro se pose aux DEUX endroits, dans le même
   mouvement (règle d'or #5) — oublier celui-ci ne casse rien en silence : c'est le garde qui rougit, pas l'écran d'un utilisateur.
   ⚠️ Déclarée AVANT la ligne de démarrage plus bas : une `const` lue avant sa ligne est une ReferenceError (TDZ) — la famille de pannes de
   Safari de ft-v144 → v153 (docs/GALERES-ET-LECONS.md).
   Ce que dit le CACHE, lui, se dit À PART : la version plus récente qu'un service worker neuf a installée (`.app-maj`, voir `_majRefresh`).
   `.app-ver` ne porte JAMAIS que le numéro du code qui tourne : l'export (`_ecrireExport`) et le banc de Milo le recopient tel quel. */
const APP_BUILD='ft-v1269';
// Remplit les libellés de version : `.app-ver` = le code qui TOURNE (APP_BUILD) ; `.app-maj` = « mise à jour ft-vNNNN prête » quand un service worker neuf l'attend (vide sinon).
// `data-pre` : le séparateur propre à chaque endroit (le pied du Menu écrit « ft-v1266 · mise à jour ft-v1267 prête », le badge d'« À propos » l'écrit seul sur sa ligne).
function _setAppVersionEls(){
  const maj=(window._swReloadPending&&window._majVersion)?window._majVersion:'';
  document.querySelectorAll('.app-ver').forEach(el=>{ if(el.textContent!==APP_BUILD)el.textContent=APP_BUILD; });
  document.querySelectorAll('.app-maj').forEach(el=>{ const x=maj?(el.getAttribute('data-pre')||'')+'mise à jour '+maj+' prête':''; if(el.textContent!==x)el.textContent=x; });
}
(async()=>{let cv='?';try{const ks=await caches.keys();cv=ks.find(k=>k.startsWith('ft-v'))||'?';}catch(e){}try{_setAppVersionEls();}catch(e){}console.log('[FT] boot',cv,'— _adminMode=',window._adminMode,'_curScreen=',window._curScreen,'_premiumPending=',window._premiumPending,'openRestoreAccount=',typeof openRestoreAccount);})();
/* ⏱️ SEANCE-REPOS-01 (22/10/2026, décisions de Michel — docs/SEANCE-REPOS-01.md) : LE REPOS EN COURS SURVIT À UN REDÉMARRAGE.
   `_reposReprendre()` (log.js) le reprend à l'heure réelle s'il est rangé dans la séance active et pas expiré ; sinon il fait
   exactement ce que faisait la ligne d'avant (`stopRest()` : l'écran du repos remis à zéro) et efface ce qui traînait.
   ⛔⛔ R30 — CE QUI VIVAIT ICI, ET POURQUOI IL EST PARTI. Depuis ft-v144 (01/07/2026, commit e3367525, « séance coincée au
   redémarrage ») : « Garantie : le timer de repos ne survit jamais à un redémarrage ni à un retour au premier plan » —
   `stopRest()` au démarrage, et un écouteur qui coupait le repos au retour au premier plan dès 5 s de dépassement.
   · Le repos n'a JAMAIS été enregistré (vérifié à ft-v143 comme à ft-v1258) : au démarrage, `stopRest()` ne faisait que
     remettre l'écran à zéro. Cette part est gardée, dans `_reposReprendre`.
   · La panne « séance coincée » avait une autre cause, trouvée ensuite : des erreurs propres à Safari (TDZ, ft-v144 → v153,
     `docs/GALERES-ET-LECONS.md`). La garantie était un correctif à l'aveugle posé pendant la panne.
   · La coupure à −5 s datait du dépassement clignotant (« overtime », retiré en ft-v166). Depuis ft-v1030 / ft-v1075, le
     dépassement est une information voulue ; cette coupure le cachait justement au retour dans l'app — le moment où il sert.
   👉 Remplacée par la décision de Michel : reprise à l'heure réelle, dépassement affiché en négatif, abandon 15 min après la
   fin théorique (`REST_DEPASSEMENT_MAX`, log.js — le même seuil app ouverte, au retour et au redémarrage). Au retour au
   premier plan, l'écouteur de log.js (`_restTick`) applique ce seuil : un second écouteur ici en ferait deux règles (R2). */
_reposReprendre();
// ⚠️ Élément optionnel. ⚠️ CE COMMENTAIRE DISAIT « app.js est aussi chargé par dashboard.html » —
// c'est FAUX depuis que le tableau de bord a retiré ce chargement (voir dashboard.html, qui écrit
// la décision et sa raison). La garde reste utile telle quelle, mais sa justification était
// périmée : un commentaire qu'on ne relit pas fait raisonner de travers celui qui le lit (R23).
// La version ordinateur, elle, n'a pas la barre du haut de l'app. Sans cette garde, la page lève une
// erreur et la fin du fichier ne s'exécute pas. Une brique partagée ne doit jamais supposer
// que TOUS les éléments d'un écran existent (constaté le 04/08).
{ const _tbd=document.getElementById('tb-date');
  if(_tbd)_tbd.textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}); }
applyTheme();
if(typeof _applyHalo==='function')_applyHalo();
if(typeof _applyThemeBtns==='function')_applyThemeBtns();
if(typeof _applyRingBtns==='function')_applyRingBtns();
if(typeof _applyA11y==='function')_applyA11y();
if(typeof _applyColorblind==='function')_applyColorblind();
if(typeof _applyLeftHand==='function')_applyLeftHand();
filterEx();
goScreen('home', document.getElementById('nb-home'));
if(typeof window._ftSplashPret==='function') window._ftSplashPret();   // E23 : l'Accueil est dessiné, fin de l'écran de lancement (index.html, script de tête)
/* Notifier l'utilisateur s'il y a une séance en cours non terminée.
   ⛔ 04/09/2026 — 3ᵉ endroit qui lisait « des exercices » au lieu de « une séance ouverte » :
   quelqu'un qui rouvrait l'app avec 45 min de cardio non enregistrées n'était prévenu par
   RIEN (ni ici, ni par le bouton de l'Accueil, ni par le rappel ⏰). `_seanceOuverte()` (R2). */
if((typeof _seanceOuverte==='function')?_seanceOuverte():!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length)){
  const nEx=(S.wkt.exs||[]).length;
  const nDone=(S.wkt.exs||[]).reduce((a,ex)=>a+(ex.sets||[]).filter(s=>s.done).length,0);
  const cMin=(typeof _cardioNoteMin==='function')?_cardioNoteMin():0;
  // Ce qu'on annonce doit décrire ce qui est VRAIMENT en attente : une séance de cardio seul
  // n'a pas d'exercice, et « 0 exercice » se lirait comme une panne.
  const quoi=nEx?(nEx+' exercice'+(nEx>1?'s':'')+(nDone?' · '+nDone+' séries validées':'')+(cMin?' · '+cMin+' min de cardio':''))
                :(cMin+' min de cardio en attente');
  // D-085 : une séance chargée sans aucune série n'est pas « en cours », elle est « prête » (affichage seul).
  const etat=(typeof _seancePrete==='function'&&_seancePrete())?'Séance prête':'Séance en cours';
  setTimeout(()=>toast(etat+' — '+quoi+' · Appuie sur Reprendre','info'),1000);
}
_initSwipe();
_blockEdgeBackSwipe(); // iOS : neutralise le geste "retour" bord gauche (page blanche)
_initPullToDismiss();
// Bouton retour Android / navigateur → ferme overlay ou revient à l'écran précédent
history.pushState(null,'',location.href);
window.addEventListener('popstate',()=>{
  // Blur l'input actif avant tout — évite le dialog iOS "annuler la saisie ?"
  if(document.activeElement&&(document.activeElement.tagName==='INPUT'||document.activeElement.tagName==='TEXTAREA'))document.activeElement.blur();
  history.pushState(null,'',location.href);
  /* 🔴🔴 ft-v1092 — LE BOUTON RETOUR ÉTAIT LA 3ᵉ PORTE, ET ELLE N'AVAIT JAMAIS ÉTÉ FERMÉE.
     ft-v1091 a fermé le glissement du doigt en faisant passer les fermetures par
     `_closeOverlayProper` (qui appelle le vrai `close…()` de l'écran : il coupe la caméra,
     pose le marqueur « déjà vu », arrête les minuteurs). Cette ligne-ci, elle, faisait
     `classList.remove('open')` en direct — donc, MESURÉ dans un navigateur :
       ① `closeBarcodeScanner` appelée 0 fois → LA CAMÉRA RESTE ALLUMÉE. Sur Android, le
          bouton/geste retour EST le geste de fermeture : c'est la porte la plus empruntée
          de toutes, et c'était la seule encore ouverte.
       ② `ft4_guide_shown` toujours `null` après fermeture → les 18 écrans à marqueur (pop-ups
          « une seule fois », guides, messages testeurs) reviennent à chaque démarrage — le
          bug de ft-v629, rejoué par une autre porte (R15).
       ③ les 3 écrans `data-no-dismiss` se fermaient quand même — dont « analyse en cours »,
          marqué non-fermable EXPRÈS, dont le minuteur continue ensuite de repeindre un écran
          caché pour le reste de la session.
       ④ et il fermait le MAUVAIS écran (voir `_overlayDuDessus`).
     ⛔ Un écran `data-no-dismiss` ne se ferme PAS au retour, et on ne ferme rien d'autre à sa
     place : l'attribut promet que l'écran bloque, il doit bloquer aussi ce geste-là. */
  const ov=(typeof _overlayDuDessus==='function')?_overlayDuDessus():[...document.querySelectorAll('.overlay.open')].pop();
  if(ov){
    if(ov.hasAttribute('data-no-dismiss'))return;
    if(typeof _closeOverlayProper==='function')_closeOverlayProper(ov); else ov.classList.remove('open');
    return;
  }
  if(window._curScreen!=='home')navBack();
});
// Trick iOS Safari : garde les inputs "propres" → plus de dialog "Voulez-vous annuler la saisie ?"
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.tagName==='INPUT'||el.tagName==='TEXTAREA')el.defaultValue=el.value;
},true);
_updateNewBadges();
checkBadges(true); // check silencieux au démarrage
checkWeeklySummary(); // résumé lundi matin
// Bilan du mois écoulé — annoncé UNE fois, au premier passage du nouveau mois (ft-v872).
if(typeof checkMonthlySummary==='function')checkMonthlySummary();
checkJustUpdated();   // badge « Application mise à jour » après un reboot de mise à jour
checkSuperTesterWelcome(); // message « super testeur » une seule fois (Christophe)
checkEmmaWelcome(); // pop perso Emma : bienvenue Espace Testeur + boîte à idées (une seule fois)
checkTesterGuide(); // guide testeuses (Eline, Emma, Tanna) : tour de l'app + boîte à idées (une seule fois)
checkAnnouncements(); // pop perso Christophe + « Quoi de neuf » pour tous (une seule fois)
checkTesterEq();      // pop testeurs : différenciation des types de matériel (test, une seule fois)
checkTester3B();      // pop testeurs : état du jour (brique 3B) — informer + demander un retour (une seule fois)
// checkBirthdayDedication(); // 🗄️ Anniversaire Eline archivé (passé) — code + overlay #ov-bday conservés, réactiver en décommentant
initCoachInput();
initOnboarding();
_initCloneTools(); // affiche les outils réservés au clone de test (bouton « Refaire l'inscription »)
// ─── ESPACE SUPER TESTEUR (Christophe) — analyse photos + boîte à idées ──
let _testerIdeaFiles=[];
function checkSuperTesterWelcome(){
  try{
    // Le message « Michel te remercie » est réservé aux vrais testeurs récompensés (pas à Michel lui-même).
    if(!_isSuperTester()||!(typeof _isTester==='function'&&_isTester()))return;
    if(_isEmma())return; // Emma a son propre message perso (checkEmmaWelcome)
    if(localStorage.getItem('ft4_super_welcome_v1'))return;
    setTimeout(showSuperWelcome,900);
  }catch(e){}
}
function showSuperWelcome(){const o=document.getElementById('ov-super-welcome');if(o)o.classList.add('open');}
function closeSuperWelcome(){try{localStorage.setItem('ft4_super_welcome_v1','1');}catch(e){}const o=document.getElementById('ov-super-welcome');if(o)o.classList.remove('open');}
// ─── Pop-up perso Emma : bienvenue Espace Testeur + boîte à idées (une seule fois) ──
// ⚠️ Remplacé par le guide testeuses unifié (checkTesterGuide) : Emma est une « guided tester »,
//    donc son ancienne pop perso ne se déclenche plus (le guide la couvre).
function _isEmma(){return (S.email||'').trim().toLowerCase()==='emma.david16@gmail.com';}
function checkEmmaWelcome(){
  try{
    if(_isGuidedTester())return; // le guide testeuses unifié couvre Emma
    if(!_isEmma())return;
    if(localStorage.getItem('ft4_emma_welcome_v1'))return;
    setTimeout(function(){const o=document.getElementById('ov-emma-welcome');if(o)o.classList.add('open');},1000);
  }catch(e){}
}
function closeEmmaWelcome(){try{localStorage.setItem('ft4_emma_welcome_v1','1');}catch(e){}const o=document.getElementById('ov-emma-welcome');if(o)o.classList.remove('open');}
// ─── Guide testeuses (Eline, Emma, Tanna) : bienvenue + tour de l'app + boîte à idées (une seule fois) ──
function _isGuidedTester(){
  var e=(S.email||'').trim().toLowerCase();
  return ['elineazs32@gmail.com','emma.david16@gmail.com','tanna.valery.studio@gmail.com'].indexOf(e)>=0;
}
function checkTesterGuide(){
  try{
    if(!_isGuidedTester())return;
    if(localStorage.getItem('ft4_tester_guide_v1'))return;
    setTimeout(showTesterGuide,1100);
  }catch(e){}
}
function showTesterGuide(){
  // Ne pas s'empiler sur une autre pop-up de démarrage : on réessaie un peu plus tard
  var busy=['ov-whatsnew','ov-super-welcome','ov-emma-welcome','ov-billoute','ov-bday','ov-tester-eq','ov-tester-3b'].some(function(id){var el=document.getElementById(id);return el&&el.classList.contains('open');});
  if(busy){setTimeout(showTesterGuide,2500);return;}
  var span=document.getElementById('tguide-name');
  if(span){var f=((S.name||'').trim().split(/\s+/)[0]||'').replace(/[<>&]/g,'');span.textContent=f?(', '+f):'';}
  var o=document.getElementById('ov-tester-guide');if(o)o.classList.add('open');
}
function closeTesterGuide(){
  try{localStorage.setItem('ft4_tester_guide_v1','1');localStorage.setItem('ft4_emma_welcome_v1','1');}catch(e){}
  var o=document.getElementById('ov-tester-guide');if(o)o.classList.remove('open');
}
// ─── Annonces : pop-up perso Christophe + « Quoi de neuf » pour tous (une seule fois) ──
function _isChristophe(){return (S.email||'').trim().toLowerCase()==='christophe@famillelanglois.fr';}
/* 🚪 ONBOARDING-QUICK-01 — LA PREMIÈRE ARRIVÉE SUR CET APPAREIL. Les nouveautés DÉJÀ publiées sont considérées vues
   (plafond `ft4_wn_seen` au maximum actuel) et les points rouges de nouveautés aussi : un nouvel arrivant découvre
   l'app, pas son historique. Seules les nouveautés publiées APRÈS cette arrivée s'afficheront.
   ⚠️ Les entrées CONDITIONNELLES (`si`) ne sont PAS touchées : elles se suivent par identifiant et ne s'affichent que
   le jour où leur condition devient vraie pour cette personne (ft-v1072).
   `force` : à la fin de l'inscription (y compris compte restauré). Sinon, seulement si cet appareil n'a encore AUCUN
   repère — on n'écrase jamais l'état d'un utilisateur existant. */
function _wnPremiereArrivee(force){
  try{
    /* ⚠️ LE REPÈRE DE « PREMIÈRE ARRIVÉE » EST `ft4_wn_seen` ABSENT, pas `ft4_seen_ft` : l'écran d'Accueil écrit déjà
       `ft4_seen_ft` au démarrage (il marque ses propres nouveautés), même chez un nouvel arrivant — mesuré : 15 sur 151. */
    if(!force && localStorage.getItem('ft4_wn_seen')!==null) return;   // un appareil qui a déjà un repère : on n'y touche pas
    localStorage.setItem('ft4_whatsnew_v2','1');
    localStorage.setItem('ft4_wn_seen',String(typeof WHATS_NEW_MAX==='number'?WHATS_NEW_MAX:0));
    const ids=(typeof NEW_FEATURES!=='undefined'?NEW_FEATURES:[]).map(f=>f.id);
    S.seenFeatures=Array.from(new Set([...(S.seenFeatures||[]),...ids]));
    localStorage.setItem('ft4_seen_ft',JSON.stringify(S.seenFeatures));
    try{ if(typeof _updateNewBadges==='function')_updateNewBadges(); if(typeof _updateMenuDots==='function')_updateMenuDots(); }catch(e){}
  }catch(e){}
}
function checkAnnouncements(){
  try{
    // ⛔ Rien par-dessus l'inscription : tant qu'elle n'est pas finie, aucune annonce (finishOnboarding pose le repère).
    if(!localStorage.getItem('ft4_ob2'))return;
    // Navigateur neuf d'un compte existant (inscription sautée grâce au cookie) : c'est aussi une première arrivée.
    if(window._emailRestoredFromCookie){ _wnPremiereArrivee(false); }
    // Testeuses (Eline/Emma/Tanna) : leur guide passe en priorité — pas de « Quoi de neuf » par-dessus tant qu'elles ne l'ont pas vu.
    if(_isGuidedTester()&&!localStorage.getItem('ft4_tester_guide_v1'))return;
    // Christophe : son pop perso « billoute » d'abord ; une fois vu, il reçoit les annonces générales comme tout le monde.
    if(_isChristophe()&&!localStorage.getItem('ft4_billoute_v3')){
      setTimeout(showBilloute,1000);
      return;
    }
    // Christophe : pop perso « supprimer une série photo » (une seule fois, après le billoute)
    if(_isChristophe()&&!localStorage.getItem('ft4_christophe_photodel_v1')){
      setTimeout(showChristophePhotos,1000);
      return;
    }
    // Boîte à idées traitée (31/07, demande Michel : annoncer à Christophe et Eline SEULEMENT) :
    // navigation entre pesées (idée Christophe, ft-v676) + masse maigre (retour Eline, ft-v677)
    if(_isChristophe()&&!localStorage.getItem('ft4_pesee_nav_c_v1')){
      setTimeout(showPeseeNavC,1000);
      return;
    }
    if(_isEline()&&!localStorage.getItem('ft4_pesee_nav_e_v1')){
      setTimeout(showPeseeNavE,1000);
      return;
    }
    // ⚠️ EN DERNIER parmi les pop-ups perso : une annonce déjà en attente passe AVANT la
    // nouvelle (sinon on double la file et l'ancienne est repoussée d'un lancement).
    // Attrapé le 03/08 par le test « Christophe voit SON annonce », qui est passé rouge.
    if(_isChristophe()&&!localStorage.getItem('ft4_memoire_c_v1')){
      setTimeout(showMemoireC,1000);
      return;
    }
    if(_whatsNewUnseen().length) setTimeout(showWhatsNew,1000);
  }catch(e){}
}
function showMemoireC(){const o=document.getElementById('ov-memoire-c');if(o)o.classList.add('open');}
function closeMemoireC(){try{localStorage.setItem('ft4_memoire_c_v1','1');}catch(e){}const o=document.getElementById('ov-memoire-c');if(o)o.classList.remove('open');}
// ── ADMIN : la copie miroir Supabase (04/08) ──────────────────────────────────────
// On ÉCRIT vraiment plutôt que d'afficher un voyant : la sauvegarde nocturne s'était
// arrêtée 36 jours sans que rien ne l'indique. Un indicateur qui ne teste pas ce qu'il
// annonce finit toujours par mentir.
async function loadSbAdmin(){
  const box=document.getElementById('admin-sb');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  /* 🔀 S2-B PHASE 4 (18/09/2026) — CETTE CARTE NE DÉCLENCHE PLUS L'ANCIENNE VOIE.
     ⛔⛔ Elle appelait `sbTest()`, qui écrit une ligne de test via l'ANCIEN RPC `ft_miroir`
     avec une adresse choisie par le navigateur. L'ouvrir pendant la mesure de la bascule
     aurait donc emprunté le chemin qu'on cherche justement à prouver inutilisé — *un
     instrument qui modifie l'état qu'il mesure ne mesure plus rien*.
     ⭐ `sbTestVoie()` éprouve la NOUVELLE route et n'écrit RIEN : elle présente un jeton
     factice et attend un refus. `sbTest` reste définie dans `supabase.js`, disponible pour
     vérifier l'ancienne voie si Michel le demande — mais plus rien ne l'appelle tout seul. */
  if(typeof sbTestVoie!=='function'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">supabase.js non chargé.</div>'; return; }
  box.innerHTML='<div style="font-size:12.5px;color:var(--t2);">Test de la route (sans écriture)…</div>';
  const r=await sbTestVoie();
  let etat=null; try{ etat=sbEtat(); }catch(e){}
  box.innerHTML='<div style="font-size:12.5px;line-height:1.6;color:'+(r.ok?'var(--t1)':'var(--red)')+';white-space:pre-wrap;">'
    +_escIdea(r.texte)+'</div>'
    +(etat?'<div style="font-size:11.5px;color:var(--t2);margin-top:8px;line-height:1.5;white-space:pre-wrap;">'+_escIdea(etat.texte)+'</div>':'');
}
// ── ADMIN : 🔁 DOUBLONS DANS LE CLASSEUR (31/08/2026) ────────────────────────────
// ⚠️ POURQUOI. Avant ft-v1077, `handleLogSession_` écrivait UNE ligne par série : une
// grosse séance dépassait les 8 s d'attente du téléphone, qui abandonnait — pendant que
// le script Google, lui, finissait d'écrire. Chaque nouvel essai re-collait donc les
// mêmes lignes. *Un délai dépassé n'est pas un échec, c'est une réponse qu'on n'a pas
// attendue.* La cause est corrigée ; ce qui a déjà été écrit, non.
//
// ⛔⛔ ET CETTE CARTE NE SUPPRIME RIEN, C'EST DÉLIBÉRÉ (R29). Le classeur porte les données
// de la personne : on lui MONTRE ce qu'on voit, elle décide ensuite. Nettoyer d'office sur
// la foi d'un algorithme qu'elle n'a pas vu tourner serait exactement le geste qu'on refuse
// — le même que « réparer » sa séance sans lui demander.
//
// ⛔ ET ON DIT CE QU'ON NE PEUT PAS VOIR : les lignes écrites avant ft-v1018 n'ont pas de
// colonne `email`. Elles ne sont attribuables à personne, donc elles ne sont ni comptées ni
// accusées — mais leur nombre est AFFICHÉ, sinon un total qui ne colle pas passerait pour
// une erreur de l'outil.
/* 🩹 LES SÉRIES ABÎMÉES PAR LA VIRGULE, CHEZ TOUT LE MONDE (01/09/2026) — Michel, après avoir
   vu le compte d'Eline : « ce que j'ai eu moi les autres peuvent l'avoir aussi, faut absolument
   qu'on puisse vérifier le compte des autres utilisateurs ».
   ⛔⛔ IL A RAISON, ET LA RAISON EST UNE DATE : le défaut est né le **30/08** (ft-v1057 passe le
   champ en `type="text"` sans changer `+this.value`) et il a duré jusqu'au correctif. Toute
   personne ayant corrigé un poids **avec une virgule** dans le détail d'une séance passée a
   perdu cette valeur. *Personne ne peut le remarquer tout seul : le champ affiche « null », ce
   qui ressemble à un bug d'affichage, pas à une donnée détruite.*
   ⛔ ON REGARDE, ON NE RÉPARE PAS. La valeur d'origine n'existe plus ; seule la personne la
   connaît (**R29**). Et on ne lit ni ses charges ni son profil — un détecteur qui ouvrirait les
   données de tout le monde pour trouver trois séries nulles serait pire que le défaut. */
async function loadSetsCorrompusAdmin(){
  const box=document.getElementById('admin-corrompus');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  if(!S.url){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Pas d\'URL serveur.</div>'; return; }
  box.innerHTML='<div style="font-size:12.5px;color:var(--t2);">Lecture des comptes…</div>';
  try{
    const url=S.url+'?action=setsCorrompus&token='+encodeURIComponent(_adminTok());
    const r=await fetch(url,{method:'GET'});
    const d=await r.json();
    if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return; }
    if(!d||d.status!=='ok'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">'+_escIdea((d&&d.error)||'réponse inattendue')+'</div>'; return; }
    let h='';
    if(!d.totalSeries){
      h='<div style="font-size:13px;color:var(--green);font-weight:700;">✅ Aucune série abîmée — '
        +d.comptesLus+' compte'+(d.comptesLus>1?'s':'')+' lu'+(d.comptesLus>1?'s':'')+'.</div>';
    }else{
      h='<div style="font-size:13px;color:var(--gold);font-weight:700;">🩹 '
        +d.totalSeries+' série'+(d.totalSeries>1?'s':'')+' abîmée'+(d.totalSeries>1?'s':'')
        +', sur '+d.comptes.length+' compte'+(d.comptes.length>1?'s':'')+'.</div>'
        +'<div style="font-size:11.5px;color:var(--t3);margin-top:4px;">Rien n\'a été modifié. La valeur d\'origine est <b>perdue</b> — seule la personne la connaît.</div>';
      h+='<div style="font-size:12px;color:var(--t2);margin-top:8px;line-height:1.8;">';
      d.comptes.slice(0,12).forEach(c=>{
        h+='<div style="margin-top:6px;"><b>'+_escIdea(c.email)+'</b> — '+c.series+' série'+(c.series>1?'s':'')+'</div>';
        (c.lignes||[]).slice(0,6).forEach(l=>{
          h+='<div style="font-size:11.5px;color:var(--t3);font-family:\'SF Mono\',ui-monospace,monospace;">'
            +_escIdea(l.date)+' · '+_escIdea(l.ex)+' · '+l.n+'</div>';
        });
      });
      h+='</div>';
      h+='<div style="font-size:11.5px;color:var(--t2);margin-top:10px;line-height:1.5;">👉 À leur dire : ouvrir la séance, retaper le poids. <b>Le champ marche maintenant</b>, virgule comprise.</div>';
    }
    /* ⛔ ON DIT CE QU'ON N'A PAS PU LIRE : un compte illisible n'est pas un compte sain. */
    if(d.illisibles){
      h+='<div style="font-size:11.5px;color:var(--red);margin-top:8px;line-height:1.5;">⚠️ '
        +d.illisibles+' compte'+(d.illisibles>1?'s':'')+' illisible'+(d.illisibles>1?'s':'')
        +' — non vérifié'+(d.illisibles>1?'s':'')+', donc pas déclaré'+(d.illisibles>1?'s':'')+' sain'+(d.illisibles>1?'s':'')+'.</div>';
    }
    box.innerHTML=h;
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(String(e.message||e))+'</div>';
  }
}

async function loadDoublonsAdmin(){
  const box=document.getElementById('admin-doublons');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  if(!S.url||!S.email){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Pas d\'email ou pas d\'URL.</div>'; return; }
  box.innerHTML='<div style="font-size:12.5px;color:var(--t2);">Lecture du classeur…</div>';
  try{
    const url=S.url+'?action=sessionDoublons&token='+encodeURIComponent(_adminTok())
             +'&email='+encodeURIComponent(S.email);
    const r=await fetch(url,{method:'GET'});
    const d=await r.json();
    if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return; }
    if(!d||d.status!=='ok'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">'+_escIdea((d&&d.error)||'réponse inattendue')+'</div>'; return; }
    let h='';
    if(!d.total){
      h='<div style="font-size:12.5px;color:var(--t2);">Aucune ligne à ton nom dans le classeur.</div>';
    }else if(!d.lignesEnTrop){
      h='<div style="font-size:13px;color:var(--green);font-weight:700;">✅ Aucun doublon — '
        +d.total+' ligne'+(d.total>1?'s':'')+' à ton nom.</div>';
    }else{
      /* ⛔ On annonce le CONSTAT, jamais une action : la personne lit, puis décide. */
      h='<div style="font-size:13px;color:var(--gold);font-weight:700;">🔁 '
        +d.lignesEnTrop+' ligne'+(d.lignesEnTrop>1?'s':'')+' en trop, sur '
        +d.datesAvecDoublons+' séance'+(d.datesAvecDoublons>1?'s':'')+'.</div>'
        +'<div style="font-size:11.5px;color:var(--t3);margin-top:4px;">Rien n\'a été supprimé. Voici ce qu\'on voit :</div>';
      h+='<div style="font-size:12px;color:var(--t2);margin-top:8px;line-height:1.8;font-family:\'SF Mono\',ui-monospace,monospace;">';
      d.dates.filter(x=>x.enTrop>0).slice(0,12).forEach(x=>{
        h+='<div>'+_escIdea(x.date)+' · '+x.lignes+' lignes pour '+x.uniques
          +' série'+(x.uniques>1?'s':'')+' → <b>écrite '+x.exemplaires+' fois</b></div>';
      });
      h+='</div>';
    }
    if(d.sansEmail){
      h+='<div style="font-size:11.5px;color:var(--t3);margin-top:10px;line-height:1.5;">⚠️ '
        +d.sansEmail+' ligne'+(d.sansEmail>1?'s':'')
        +' du classeur n\'ont pas d\'email (écrites avant le 26/08) : elles ne sont attribuables à personne, donc elles ne sont pas comptées ici.</div>';
    }
    box.innerHTML=h;
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(String(e&&e.message||e))+'</div>';
  }
}

// ── ADMIN : 🧹 NETTOYER LES DOUBLONS, EN DEUX TEMPS (31/08/2026) ─────────────────
// ⛔⛔ LE BOUTON QUI SUPPRIME N'EXISTE PAS TANT QU'ON N'A PAS VU CE QUI PARTIRAIT. C'est le
// seul endroit de l'app qui efface des données déjà écrites : il se mérite en deux gestes,
// et le premier ne touche à rien. *On ne détruit pas sur la foi d'un algorithme que
// personne n'a vu tourner* (R29) — Michel a donné son go APRÈS avoir vu le constat.
// ⛔ Et le serveur copie l'onglet AVANT la première suppression : la sauvegarde nocturne
// garde les COMPTES, pas le classeur. Sans cette copie, il n'y aurait aucun retour arrière.
async function apercuNettoyageAdmin(){
  const box=document.getElementById('admin-nettoyage');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  if(!S.url||!S.email){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Pas d\'email ou pas d\'URL.</div>'; return; }
  box.innerHTML='<div style="font-size:12.5px;color:var(--t2);">Calcul de l\'aperçu…</div>';
  try{
    const d=await _nettoyageAppel(false);
    if(!d) return;
    if(!d.aSupprimer){
      box.innerHTML='<div style="font-size:13px;color:var(--green);font-weight:700;">✅ Rien à nettoyer.</div>';
      return;
    }
    let h='<div style="font-size:13px;color:var(--gold);font-weight:700;">🧹 '
      +d.aSupprimer+' ligne'+(d.aSupprimer>1?'s':'')+' partiraient, sur '+d.total+' à ton nom.</div>'
      +'<div style="font-size:11.5px;color:var(--t3);margin-top:4px;line-height:1.5;">On garde <b>un</b> exemplaire de chaque série (le plus ancien). Rien n\'est touché chez les autres testeurs, ni dans les lignes sans email. Une <b>copie de l\'onglet</b> est faite avant.</div>'
      +'<div style="font-size:12px;color:var(--t2);margin-top:8px;line-height:1.8;font-family:\'SF Mono\',ui-monospace,monospace;">';
    (d.apercu||[]).forEach(x=>{
      h+='<div>'+_escIdea(x.date)+' · '+_escIdea(String(x.exercice))+' · série '+x.serie
        +' · '+x.kg+' kg × '+x.reps+'</div>';
    });
    if(d.aSupprimer>(d.apercu||[]).length)
      h+='<div style="color:var(--t3);">… et '+(d.aSupprimer-(d.apercu||[]).length)+' autres</div>';
    h+='</div>'
      +'<button class="btn btn-red" style="width:100%;padding:12px;margin-top:10px;font-size:14px;" onclick="confirmerNettoyageAdmin('+d.aSupprimer+')">🗑️ Supprimer ces '+d.aSupprimer+' lignes</button>';
    box.innerHTML=h;
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(String(e&&e.message||e))+'</div>';
  }
}
function confirmerNettoyageAdmin(n){
  const box=document.getElementById('admin-nettoyage');
  if(!box)return;
  /* ⛔ Une 2ᵉ confirmation EXPLICITE avant d'effacer — et le libellé du bouton dit ce qu'il FAIT
     (la leçon de ft-v1006 : « Supprimer » ne doit jamais s'afficher sur un geste anodin,
     et l'inverse est vrai aussi). */
  /* ⚠️ `showConfirm` prend un CALLBACK, pas une promesse — vérifié dans `log.js`, pas supposé.
     Un `await` dessus aurait rendu `undefined`, donc « annulé » quoi qu'il arrive : le bouton
     n'aurait JAMAIS supprimé, et rien ne l'aurait dit. */
  showConfirm('Supprimer '+n+' ligne'+(n>1?'s':'')+' du classeur ?',
    'Une copie de l\'onglet « Sessions » est faite avant. Un exemplaire de chaque série est gardé.',
    async ()=>{
      box.innerHTML='<div style="font-size:12.5px;color:var(--t2);">Copie de sûreté puis suppression…</div>';
      try{
        const d=await _nettoyageAppel(true);
        if(!d) return;
        box.innerHTML='<div style="font-size:13px;color:var(--green);font-weight:700;">✅ '
          +d.supprimees+' ligne'+(d.supprimees>1?'s':'')+' supprimée'+(d.supprimees>1?'s':'')
          +' en '+d.blocs+' bloc'+(d.blocs>1?'s':'')+'.</div>'
          +'<div style="font-size:11.5px;color:var(--t2);margin-top:6px;line-height:1.5;">Copie de sûreté : <b>'
          +_escIdea(d.copie||'—')+'</b> — un onglet de ton classeur, à supprimer quand tu auras vérifié.</div>';
      }catch(e){
        box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(String(e&&e.message||e))+'</div>';
      }
    }, 'Supprimer');
}
/* ⛔ UN SEUL PROPRIÉTAIRE DE L'APPEL (R2) : l'aperçu et la suppression ne diffèrent QUE par
   `confirme`. Deux fonctions d'appel séparées finiraient par ne plus viser la même chose —
   et ici, « ne plus viser la même chose » voudrait dire supprimer autre chose que ce qui a
   été montré. */
async function _nettoyageAppel(confirme){
  const box=document.getElementById('admin-nettoyage');
  const url=S.url+'?action=sessionNettoyer&token='+encodeURIComponent(_adminTok())
           +'&email='+encodeURIComponent(S.email)+(confirme?'&confirme=1':'');
  const r=await fetch(url,{method:'GET'});
  const d=await r.json();
  if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return null; }
  if(!d||d.status!=='ok'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">'+_escIdea((d&&d.error)||'réponse inattendue')+'</div>'; return null; }
  return d;
}

// ── ADMIN : qui a POSÉ un code d'accès perso (04/08) ──────────────────────────────
// Né de la découverte du 04/08 : `loadProfile` sert un compte ENTIER quand la personne
// n'a pas de code perso (`_authCheck_` renvoie ok:true dans ce cas — invariant de
// rétrocompatibilité). Il fallait donc savoir QUI est protégé, sans avoir à ouvrir les
// Script Properties (qui affichent aussi ANTHROPIC_API_KEY et les autres secrets en clair).
// ⚠️ La route `authStatus` ne renvoie QUE {hasCode, emailVerified} : elle n'ouvre ni le code, ni le profil, ni
// les séances. ⚠️ MAIS L'ADRESSE E-MAIL de chaque compte part au serveur et s'affiche — c'est une donnée
// personnelle (SEC-ADMIN-01, 09/10/2026 : le libellé de la carte affirmait le contraire).
// ⛔ Et cette carte ne donne AUCUN droit : la liste vient de constants.js (public) et `authStatus` est ouverte à
// tous (décision du 07/08, et l'écran de connexion en a besoin). `_isAdminUnlocked()` n'est ici qu'un verrou
// d'INTERFACE ; aucune donnée réservée à l'admin ne passe par cette carte.
async function loadAuthStatusAdmin(){
  const box=document.getElementById('admin-auth-list');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  const liste=[...new Set([].concat(
    (typeof TESTER_EMAILS!=='undefined'?TESTER_EMAILS:[]),
    (S.email?[S.email]:[])
  ).map(e=>String(e||'').trim().toLowerCase()).filter(Boolean))];
  box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Vérification…</div>';
  const lignes=[];
  for(const em of liste){
    // ⚠️ 2 ESSAIS. Mesuré le 04/08 sur capture : 4 comptes sur 5 en « non vérifié », dont un dont
    // on avait PROUVÉ qu'il était protégé. Cause : `authStatus` charge tout le compte côté serveur
    // (loadUserData_) juste pour lire un booléen dont on ne se sert pas ici — les gros comptes
    // n'aboutissent pas. Le 2ᵉ essai rattrape le transitoire ; le vrai correctif est côté serveur.
    let d=null;
    for(let essai=0; essai<2 && !d; essai++){
      try{ d=await _protectPost({action:'authStatus',email:em,light:true}); }catch(e){ d=null; }
    }
    const ok=!!(d&&d.status==='ok');
    const prot=ok&&d.hasCode;
    // ⚠️ On distingue « pas protégé » de « on n'a pas pu vérifier » : afficher un ✅ ou un ❌
    // à la place d'une panne réseau serait pire que ne rien afficher (on agirait sur du faux).
    lignes.push('<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--sep);font-size:13px;">'
      +'<span style="font-size:15px;">'+(!ok?'⚠️':(prot?'🔒':'🔓'))+'</span>'
      +'<span style="flex:1;color:var(--t1);word-break:break-all;">'+_escIdea(em)+'</span>'
      +'<span style="font-size:11.5px;color:'+(!ok?'var(--t3)':(prot?'var(--green,#2ecc71)':'var(--red)'))+';font-weight:700;">'
      +(!ok?'non vérifié':(prot?'protégé':'OUVERT'))+'</span></div>');
  }
  const nbOuv=lignes.filter(l=>l.includes('OUVERT')).length;
  const nbInc=lignes.filter(l=>l.includes('non vérifié')).length;
  // ⚠️ Le résumé doit dire les DEUX chiffres. « 1 compte sans code » à côté de 4 inconnus laisse
  // croire que le reste est protégé — c'est exactement l'erreur qu'un « je ne sais pas » évite.
  box.innerHTML=lignes.join('')
    +'<div style="font-size:12px;color:var(--t2);margin-top:9px;line-height:1.5;">'
    +(nbOuv?('🔓 <strong>'+nbOuv+' compte'+(nbOuv>1?'s':'')+' sans code</strong> — '+(nbOuv>1?'protégés seulement par leur':'protégé seulement par son')+' adresse e-mail. Demande-leur : Profil → « protéger mon compte ».')
           :(nbInc?'':'🔒 Tous les comptes ont un code perso.'))
    +(nbInc?('<br>⚠️ <strong>'+nbInc+' non vérifié'+(nbInc>1?'s':'')+'</strong> — le serveur n\'a pas répondu. <b>On ne sait pas</b> s\'ils sont protégés : relance la vérification, ne conclus rien.'):'')
    +'</div>';
}
function showBilloute(){const o=document.getElementById('ov-billoute');if(o)o.classList.add('open');}
function closeBilloute(){try{localStorage.setItem('ft4_billoute_v3','1');}catch(e){}const o=document.getElementById('ov-billoute');if(o)o.classList.remove('open');}
function showChristophePhotos(){const o=document.getElementById('ov-christophe-photos');if(o)o.classList.add('open');}
function closeChristophePhotos(){try{localStorage.setItem('ft4_christophe_photodel_v1','1');}catch(e){}const o=document.getElementById('ov-christophe-photos');if(o)o.classList.remove('open');}
function _isEline(){return (S.email||'').trim().toLowerCase()==='elineazs32@gmail.com';}
function showPeseeNavC(){const o=document.getElementById('ov-pesee-nav-c');if(o)o.classList.add('open');}
function closePeseeNavC(){try{localStorage.setItem('ft4_pesee_nav_c_v1','1');}catch(e){}const o=document.getElementById('ov-pesee-nav-c');if(o)o.classList.remove('open');}
function showPeseeNavE(){const o=document.getElementById('ov-pesee-nav-e');if(o)o.classList.add('open');}
function closePeseeNavE(){try{localStorage.setItem('ft4_pesee_nav_e_v1','1');}catch(e){}const o=document.getElementById('ov-pesee-nav-e');if(o)o.classList.remove('open');}
// ─── « Quoi de neuf » versionné : montre toutes les nouveautés non vues d'un coup ──
function _whatsNewSeen(){
  try{
    var s=localStorage.getItem('ft4_wn_seen');
    if(s!==null&&s!=='') return parseInt(s)||0;
    // Migration : l'ancien flag ft4_whatsnew_v2 = a déjà vu le lot Nutrition (v≤4)
    if(localStorage.getItem('ft4_whatsnew_v2')) return 4;
  }catch(e){}
  return 0;
}
/* 🔒 LES ENTRÉES CONDITIONNELLES SE SUIVENT PAR ID, PAS PAR NUMÉRO (ft-v1072).
   ⚠️⚠️ LE PIÈGE, ET IL EST SUBTIL : `ft4_wn_seen` est un **plafond numérique** — le fermer
   marque vues TOUTES les entrées jusqu'à `WHATS_NEW_MAX`. Une entrée conditionnelle **jamais
   affichée** (parce que la personne n'avait pas encore de montre) serait donc **enterrée pour
   toujours** : le jour où elle branche son raccourci, elle ne verrait jamais l'annonce.
   👉 Les conditionnelles sont donc suivies **une par une**, comme les points rouges de
   `NEW_FEATURES` — le plafond ne les concerne pas. */
function _wnCondVues(){
  try{ var v=JSON.parse(localStorage.getItem('ft4_wn_cond')||'[]'); return Array.isArray(v)?v:[]; }
  catch(e){ return []; }
}
function _whatsNewUnseen(){
  if(typeof WHATS_NEW==='undefined') return [];
  var seen=_whatsNewSeen();
  var cond=_wnCondVues();
  var list=WHATS_NEW.filter(function(f){
    /* ⛔ « cette personne peut-elle s'en servir ? » — même propriétaire que les points rouges */
    if(typeof _featSi==='function' && !_featSi(f)) return false;
    if(f.si) return cond.indexOf(f.v)<0;          // conditionnelle : suivie par son numéro à elle
    return f.v>seen;                              // ordinaire : le plafond, comme avant
  });
  /* ⛔⛔ 04/09/2026 — LE PLAFOND D'AFFICHAGE RE-ENTERRAIT CE QUE ft-v1072 AVAIT DÉTERRÉ.
     Ce jour-là on avait retiré les conditionnelles du plafond NUMÉRIQUE (`ft4_wn_seen`) pour
     qu'une annonce jamais montrée ne soit pas perdue. Mais il restait un second plafond, celui
     du NOMBRE affiché d'un coup : la liste part de la plus récente, et une conditionnelle
     ancienne tombe hors des 6 dès qu'une nouveauté ordinaire s'ajoute.
     ⭐ Mesuré : en ajoutant la pop-up de ft-v1121, la conditionnelle **v64** passait en 7ᵉ
     position et disparaissait — un témoin l'a attrapé (« avec la montre, les 2 pop-ups
     reviennent » : il n'en revenait qu'une).
     👉 Les conditionnelles passent DEVANT quand il faut trancher. Elles s'adressent à une
     situation précise qui vient de se produire (« tu as branché ta montre ») : ce sont
     justement celles qu'il ne faut pas remettre à plus tard. */
  if(typeof WHATS_NEW_SHOW_MAX==='number' && list.length>WHATS_NEW_SHOW_MAX){
    list=list.filter(function(f){return !!f.si;})
             .concat(list.filter(function(f){return !f.si;}))
             .slice(0,WHATS_NEW_SHOW_MAX);
  }
  return list;
}
// ── « Quoi de neuf » en CARROUSEL (ft-v630, idée de Christophe) ────────────────
// Avant : toutes les nouveautés empilées dans une seule pop-up → il fallait scroller
// jusqu'en bas, et personne ne lisait. Maintenant : UNE nouveauté par écran, on
// avance avec « Suivant » (ou en glissant du doigt) jusqu'à « C'est parti 💪 ».
// Même composant que le Guide de l'appli (_agGo/_renderAppGuide) : dots + nav.
var _wnItems=[],_wnIdx=0,_wnSwipeInit=false;
function showWhatsNew(){
  var items=_whatsNewUnseen();
  if(!items.length){_whatsNewMarkSeen();return;}
  _wnHistory=false;
  _wnItems=items;_wnIdx=0;_renderWhatsNew();
  _wnOpen();
}
function _wnOpen(){
  var o=document.getElementById('ov-whatsnew');if(o)o.classList.add('open');
  if(_wnSwipeInit)return;
  var sl=document.getElementById('whatsnew-list');
  if(sl){
    var x0=null;
    sl.addEventListener('touchstart',function(e){x0=e.touches[0].clientX;},{passive:true});
    sl.addEventListener('touchend',function(e){
      if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;
      if(Math.abs(dx)>45)_wnGo(dx<0?1:-1);
    },{passive:true});
  }
  _wnSwipeInit=true;
}
// Menu → « Nouveautés » : l'HISTORIQUE complet, consultable quand on veut (ft-v633).
// C'est ce qui rend « Passer » honnête : on ne perd rien, on lit plus tard.
// _wnHistory=true → aucun marqueur « vu » n'est posé (on ne consulte pas, on relit).
var _wnHistory=false;
function openWhatsNewHistory(){
  if(typeof WHATS_NEW==='undefined'||!WHATS_NEW.length)return;
  try{if(typeof _markAnchorSeen==='function')_markAnchorSeen('menu-row-whatsnew');}catch(e){}
  _wnHistory=true;
  _wnItems=WHATS_NEW.slice().sort(function(a,b){return b.v-a.v;});   // la plus récente d'abord
  _wnIdx=0;_renderWhatsNew();
  _wnOpen();
}
function _wnGo(d){
  var n=_wnIdx+d;
  if(n<0)return;
  if(n>=_wnItems.length){closeWhatsNew();return;}   // dernière diapo → on entre dans l'app
  _wnIdx=n;_renderWhatsNew();
}
function _renderWhatsNew(){
  var f=_wnItems[_wnIdx];if(!f)return;
  var multi=_wnItems.length>1;
  var box=document.getElementById('whatsnew-list');
  // .sw-solo : la carte est seule à l'écran → elle a la place d'expliquer (ft-v631)
  if(box) box.innerHTML='<div class="sw-feat sw-solo"><span>'+f.ic+'</span><div><b>'+f.t+'</b><small>'+f.d+'</small></div></div>';
  var sub=document.getElementById('whatsnew-sub');
  if(sub) sub.textContent=_wnHistory
    ? ('Toutes les nouveautés — '+(_wnIdx+1)+' sur '+_wnItems.length)
    : (multi?('Nouveauté '+(_wnIdx+1)+' sur '+_wnItems.length+' 👇'):'Une nouveauté pour toi 👇');
  var ttl=document.getElementById('whatsnew-title');
  if(ttl) ttl.textContent=_wnHistory?'Nouveautés':'Quoi de neuf ?';
  // « Passer » : seulement à l'annonce, et seulement s'il y a plusieurs cartes
  // (une seule carte = « C'est parti » est déjà un seul tap). Jamais dans l'historique.
  var skip=document.getElementById('wn-skip');
  if(skip) skip.style.display=(!_wnHistory&&multi)?'':'none';
  var dots=document.getElementById('wn-dots');
  if(dots) dots.innerHTML=multi?_wnItems.map(function(_,i){return '<span class="ag-dot'+(i===_wnIdx?' on':'')+'"></span>';}).join(''):'';
  var prev=document.getElementById('wn-prev');
  if(prev){prev.style.display=multi?'':'none';prev.style.visibility=_wnIdx===0?'hidden':'visible';}
  var next=document.getElementById('wn-next');
  if(next) next.textContent=(_wnIdx===_wnItems.length-1)?(_wnHistory?'Fermer':"C'est parti 💪"):'Suivant →';
}
function _whatsNewMarkSeen(){try{
  localStorage.setItem('ft4_wn_seen',String(typeof WHATS_NEW_MAX==='number'?WHATS_NEW_MAX:0));
  localStorage.setItem('ft4_whatsnew_v2','1');
  /* ⛔ ON NE MARQUE QUE LES CONDITIONNELLES RÉELLEMENT MONTRÉES (`_wnItems`), jamais toutes :
     sinon le plafond reviendrait par la fenêtre et enterrerait celles qu'on vient d'épargner. */
  var vues=_wnCondVues();
  (_wnItems||[]).forEach(function(f){ if(f&&f.si&&vues.indexOf(f.v)<0) vues.push(f.v); });
  localStorage.setItem('ft4_wn_cond',JSON.stringify(vues));
}catch(e){}}
function closeWhatsNew(){
  if(!_wnHistory)_whatsNewMarkSeen();   // historique = simple consultation, aucun marqueur
  _wnHistory=false;
  const o=document.getElementById('ov-whatsnew');if(o)o.classList.remove('open');
}
// ─── Pop testeurs : différenciation des types de matériel (test, une seule fois) ──
function checkTesterEq(){
  /* ⛔ RETIRÉE (ONBOARDING-QUICK-01, R30). Elle annonçait « 🧪 Test testeurs — Types de matériel » à des testeurs ;
     depuis l'ouverture à tous du 02/08/2026, `_eqTestOn()` vaut `true` pour tout le monde, donc chaque NOUVEL
     utilisateur recevait une pop-up de test qui ne le concerne pas. La fonctionnalité est générale : il n'y a plus
     rien à tester ni à annoncer. `showTesterEq`/`closeTesterEq` et l'overlay restent (fermeture propre, R15). */
  return;
  try{
    if(!(typeof _eqTestOn==='function'&&_eqTestOn()))return;      // testeurs + Michel uniquement
    if(localStorage.getItem('ft4_tester_eq_v1'))return;           // déjà vu
    setTimeout(showTesterEq,1400);
  }catch(e){}
}
function showTesterEq(){
  // Ne pas s'empiler sur une autre pop-up de démarrage : on réessaie un peu plus tard
  const busy=['ov-whatsnew','ov-super-welcome','ov-emma-welcome','ov-tester-guide','ov-billoute','ov-bday','ov-tester-3b'].some(function(id){var el=document.getElementById(id);return el&&el.classList.contains('open');});
  if(busy){setTimeout(showTesterEq,2500);return;}
  const o=document.getElementById('ov-tester-eq');if(o)o.classList.add('open');
}
function closeTesterEq(){try{localStorage.setItem('ft4_tester_eq_v1','1');}catch(e){}const o=document.getElementById('ov-tester-eq');if(o)o.classList.remove('open');}
// ─── Pop testeurs : état du jour (brique 3B) — informer + demander un retour (une seule fois) ──
function checkTester3B(){
  try{
    if(!(typeof _isTester==='function'&&_isTester()))return;       // testeurs récompensés uniquement
    if(localStorage.getItem('ft4_tester_3b_v1'))return;            // déjà vu
    setTimeout(showTester3B,1600);
  }catch(e){}
}
function showTester3B(){
  // Ne pas s'empiler sur une autre pop-up de démarrage : on réessaie un peu plus tard
  const busy=['ov-whatsnew','ov-super-welcome','ov-emma-welcome','ov-tester-guide','ov-tester-eq','ov-billoute','ov-christophe-photos','ov-memoire-c','ov-pesee-nav-c','ov-pesee-nav-e','ov-bday'].some(function(id){var el=document.getElementById(id);return el&&el.classList.contains('open');});
  if(busy){setTimeout(showTester3B,2500);return;}
  const o=document.getElementById('ov-tester-3b');if(o)o.classList.add('open');
}
function closeTester3B(){try{localStorage.setItem('ft4_tester_3b_v1','1');}catch(e){}const o=document.getElementById('ov-tester-3b');if(o)o.classList.remove('open');}
function openTesterSpace(){
  // L'Espace Testeur (dont la boîte à idées) est ouvert à TOUS les testeurs récompensés.
  // Le suivi photos n'est plus ici : il vit dans le menu photos du Profil (super testeurs).
  // Michel a le suivi photos via le panneau Admin.
  const isTester=(typeof _isTester==='function'&&_isTester());
  if(!isTester&&!(typeof _isSuperTester==='function'&&_isSuperTester())){toast('Espace réservé aux testeurs','info');return;}
  _renderTesterSpace();const o=document.getElementById('ov-tester-space');if(o)o.classList.add('open');}
function closeTesterSpace(){const o=document.getElementById('ov-tester-space');if(o)o.classList.remove('open');}
function _renderTesterSpace(){
  const body=document.getElementById('tester-space-body');if(!body)return;
  const esc=(t)=>(typeof _escNote==='function'?_escNote(t):(t||'')).replace(/\n/g,'<br>');
  const ideas=(S.testerIdeas||[]).slice().reverse();
  const ideasHtml=ideas.length?ideas.map(it=>'<div class="tsp-idea">'+esc(it.text)+'<span class="tsp-idea-date">'+(it.date||'')+(it.photos?' · '+it.photos+' photo'+(it.photos>1?'s':''):'')+(it.sent?' · envoyée ✓':'')+'</span></div>').join(''):'';
  // La carte « Analyse approfondie de tes photos » a été RETIRÉE d'ici le 31/07/2026
  // (décision Michel : « ça n'a plus lieu d'être ») : son discours « en avant-première rien
  // que pour toi » datait d'avant l'Étude du corps Premium. Le suivi photos des super
  // testeurs vit maintenant dans le menu photos du Profil (setup.js _renderPhotoMenu).
  body.innerHTML=
    '<div class="tsp-card">'
    +'<h4>💡 Ta boîte à idées</h4>'
    +'<p>Écris ce que tu aimerais, joins des photos ou des captures d’écran. Ça remonte direct à Michel.</p>'
    +'<textarea id="tester-idea-input" placeholder="Ton idée, une remarque, un bug, un truc qui te manque…" style="width:100%;min-height:72px;background:var(--bg2);border:1px solid var(--sep);border-radius:10px;padding:10px;color:var(--t1);font-family:var(--font);font-size:13.5px;resize:vertical;box-sizing:border-box;"></textarea>'
    +'<div id="tester-idea-thumbs" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;"></div>'
    +'<div style="display:flex;gap:8px;margin-top:8px;">'
    +'<button class="btn btn-bg2" onclick="document.getElementById(\'tester-idea-photos\').click()" style="width:auto;flex:none;padding:11px 14px;font-size:14px;">📎 Photo</button>'
    +'<button class="btn btn-red" onclick="sendTesterIdea()" style="width:auto;flex:1;padding:11px;font-size:14px;">📩 Envoyer à Michel</button>'
    +'</div>'
    +'<input type="file" id="tester-idea-photos" accept="image/*" multiple style="display:none;" onchange="onTesterIdeaPhotos(this)">'
    +(ideas.length?'<div style="font-size:11px;color:var(--t3);text-transform:uppercase;letter-spacing:.06em;margin:16px 0 8px;font-weight:700;">Tes idées envoyées</div>'+ideasHtml:'')
    +'</div>';
  _renderTesterIdeaThumbs();
}
function onTesterIdeaPhotos(input){
  [...(input.files||[])].forEach(f=>{if(f&&f.type&&f.type.indexOf('image')===0)_testerIdeaFiles.push(f);});
  input.value='';
  _renderTesterIdeaThumbs();
}
function _renderTesterIdeaThumbs(){
  const el=document.getElementById('tester-idea-thumbs');if(!el)return;
  const thumbs=_testerIdeaFiles.map((f,i)=>{
    const url=URL.createObjectURL(f);
    return '<div style="position:relative;width:58px;height:58px;border-radius:9px;overflow:hidden;border:1px solid var(--sep);"><img src="'+url+'" style="width:100%;height:100%;object-fit:cover;"><button onclick="removeTesterIdeaPhoto('+i+')" style="position:absolute;top:1px;right:1px;width:18px;height:18px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;border:none;font-size:12px;line-height:1;cursor:pointer;padding:0;">×</button></div>';
  }).join('');
  // Plus de bouton de partage séparé : les photos partent AVEC l'idée (bouton « Envoyer »).
  el.innerHTML=thumbs;
}
function removeTesterIdeaPhoto(i){_testerIdeaFiles.splice(i,1);_renderTesterIdeaThumbs();}
let _sendingIdea=false; // 🛡️ anti double-envoi : 2 idées de Christophe sont parties EN DOUBLE (taps à 2 s
// et 18 s d'écart) — pendant le redimensionnement des photos + l'envoi, un 2ᵉ tap relançait tout.
async function sendTesterIdea(){
  const inp=document.getElementById('tester-idea-input');
  const txt=inp?(inp.value||'').trim():'';
  if(!txt&&!_testerIdeaFiles.length){toast('Écris ton idée ou joins une photo 🙂','info');return;}
  if(_sendingIdea){toast('Envoi déjà en cours…','info');return;}
  _sendingIdea=true;
  try{
  const who=(S.name||'Testeur');
  const nPhotos=_testerIdeaFiles.length;
  toast(nPhotos?'Envoi de ton idée + photos…':'Envoi de ton idée…','info');
  // Photos → base64 (comme l'import de programme) pour partir AVEC le texte, en 1 seul envoi
  let images=[];
  try{ images=await Promise.all(_testerIdeaFiles.map(f=>_resizeToB64(f,1100,0.82).then(data=>({data,type:'image/jpeg'})))); }
  catch(e){ images=[]; }
  // Trace locale
  S.testerIdeas=S.testerIdeas||[];
  S.testerIdeas.push({text:txt||'(photos jointes)',date:new Date().toLocaleDateString('fr-FR'),photos:nPhotos,sent:true});
  persist();
  // Envoi serveur en NO-CORS (fiable comme _cloudSync — passe en wifi ET en 4G/5G) : texte + photos
  // ENSEMBLE, en 1 seul envoi. ⚠️ Bug Christophe : avant, un fetch CORS lisait la réponse et
  // échouait sur certains réseaux → repli `mailto` qui NE PEUT PAS joindre de pièce jointe (photos
  // absentes du mail). En no-cors, le backend reçoit bien les images et les met en pièces jointes.
  let sent=false;
  try{
    await fetch(S.url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'testerIdea',email:S.email||'',name:who,text:txt||'(photos jointes)',photos:images.length,images,date:new Date().toISOString()})});
    sent=true;
  }catch(e){ sent=false; }
  _testerIdeaFiles=[];
  if(inp)inp.value=''; _renderTesterSpace();
  if(sent){
    toast(nPhotos?('Idée + '+nPhotos+' photo'+(nPhotos>1?'s':'')+' envoyées à Michel ✅'):'Idée envoyée à Michel ✅','success');
  }else{
    // Réseau totalement HS → repli mail TEXTE (le mailto ne peut pas porter les photos).
    _testerIdeaMailto('💡 Idée Force Tracker — '+who,'Idée de '+who+' ('+(S.email||'')+') :\n\n'+(txt||'(voir photos)')+'\n\n— boîte à idées Force Tracker',nPhotos);
    toast('Réseau injoignable — idée envoyée par mail (texte, ajoute la photo à la main)','info');
  }
  }finally{_sendingIdea=false;} // le verrou saute TOUJOURS, même si l'envoi plante (sinon la boîte serait morte)
}
// Partage optionnel des photos/captures (bouton séparé) — l'utilisateur choisit Mail/Messages.
function shareTesterPhotos(){
  if(!_testerIdeaFiles.length){toast('Ajoute d’abord une photo 🙂','info');return;}
  const who=(S.name||'Testeur');
  if(navigator.share&&navigator.canShare&&navigator.canShare({files:_testerIdeaFiles})){
    navigator.share({files:_testerIdeaFiles.slice(),text:'Photos pour Michel (Force Tracker)'})
      .then(()=>{ _testerIdeaFiles=[]; _renderTesterSpace(); toast('Photos partagées ✅','success'); })
      .catch(err=>{ if(!(err&&err.name==='AbortError'))toast('Partage impossible sur cet appareil','error'); });
  } else { toast('Le partage de photos n’est pas dispo sur cet appareil','info'); }
}
function _testerIdeaMailto(subject,bodyM,nPhotos){
  let b=bodyM; if(nPhotos)b+='\n\n('+nPhotos+' photo'+(nPhotos>1?'s':'')+' à joindre depuis ta galerie)';
  const mail='mailto:'+TESTER_FEEDBACK_EMAIL+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(b);
  try{window.location.href=mail;}catch(e){}
}
// ── ADMIN : lecteur d'idées reçues (Michel lit tout le texte SANS ouvrir ses mails) ──
// Les photos NE SONT PAS stockées côté serveur (seulement leur nombre) → elles restent
// dans la boîte forcetracker.app@gmail.com. Le lecteur affiche le texte + « 📎 N photo(s) → mail ».
function _escIdea(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
// ─── JETON ADMIN — AUCUN SECRET NE VIT DANS LE FRONTEND (07/08/2026) ──────────────────────
// 🔴 Avant, le jeton l'ancien jeton était écrit EN CLAIR ici, à trois endroits. Or ce fichier
// est servi publiquement par GitHub Pages ET présent dans un dépôt public : le secret était
// donc distribué avec l'application, et `?action=getIdees` livrait le NOM, l'E-MAIL et le
// MESSAGE de chaque testeur à qui prenait la peine de lire `app.js`.
// *Un secret livré avec le client n'est pas un secret* — le hacher côté serveur n'y change rien.
// Le jeton se tape maintenant UNE fois et reste sur l'appareil de Michel. Il n'est plus nulle
// part dans le code, donc plus rien à faire fuiter (un test refuse d'ailleurs son retour).
function _adminTok(){
  let t=''; try{ t=localStorage.getItem('ft4_admin_tok')||''; }catch(e){}
  if(!t && typeof prompt==='function'){
    t=(prompt('Jeton admin (une seule fois sur cet appareil)')||'').trim();
    if(t){ try{ localStorage.setItem('ft4_admin_tok',t); }catch(e){} }
  }
  return t;
}
// ⚠️ Jeton refusé → on l'OUBLIE. Sans ça, une faute de frappe verrouillerait l'admin pour
// toujours sur cet appareil, sans aucun moyen de se rattraper (R29 : on laisse toujours la
// porte de sortie ouverte quand l'erreur est probable).
function _adminTokRefuse(d){
  if(d && d.error==='token'){ try{ localStorage.removeItem('ft4_admin_tok'); }catch(e){} return true; }
  return false;
}
/* ═══════════════════════════════════════════════════════════════════════════════════════
   🔑 L'IDENTITÉ S1 DU BANC D'ESSAI (20/09/2026)
   ═══════════════════════════════════════════════════════════════════════════════════════
   ⛔⛔ CE QUE CET OUTIL N'EST PAS : une porte dérobée. Il appelle la route EXISTANTE
   `issueTokenByCode` — exactement celle que `_ftBootstrapJeton` utilise déjà sur le
   téléphone de chacun. Aucun « mode benchmark », aucune exception dans le Worker, aucune
   route neuve. Le jeton produit est un jeton S1 ORDINAIRE : le Worker le vérifiera comme
   les autres, et il se révoque comme les autres.
   ⭐ La seule différence est son ÉTIQUETTE (`banc-milo`), qui le rend reconnaissable et
   révocable **seul** — sans toucher aux appareils réels.

   ⚠️ POURQUOI ON L'AFFICHE UNE SEULE FOIS. Le serveur ne garde qu'une empreinte
   (`sha256`) : le jeton brut n'existe qu'à l'instant où il est rendu (`_jetonPoser_`).
   ⛔ On ne le range donc NULLE PART côté client — ni dans `localStorage`, ni dans l'état,
   ni dans un journal. *Un secret rangé « pour le retrouver plus tard » est un secret de
   plus à protéger.* S'il est perdu, on en refait un et on révoque l'ancien.
   ⚠️⚠️ ET IL NE DOIT JAMAIS ATTERRIR DANS UN JOURNAL PUBLIC : c'est pour cela qu'il se
   copie d'ici, jamais depuis la sortie d'un workflow. */
async function creerJetonBanc(){
  const z=document.getElementById('admin-banc-jeton'); if(!z) return;
  if(!S.url||!S.email){ z.innerHTML='<div style="color:var(--red);font-size:13px;">Il faut être connecté avec ton compte.</div>'; return; }
  /* ⛔ FAIL-CLOSED, ET ON LE DIT AVANT D'APPELER : sans code perso sur le compte, le serveur
     refusera (`no_code`). Le dire ici évite un aller-retour et un message obscur. */
  if(typeof _authCode==='function' && !_authCode()){
    z.innerHTML='<div style="color:var(--red);font-size:13px;">Ton compte n\'a pas encore de <strong>code perso</strong> — c\'est lui qui prouve que le compte est à toi. Pose-le d\'abord dans « protéger mon compte ».</div>'; return;
  }
  z.innerHTML='<div style="font-size:13px;color:var(--t2);">Fabrication…</div>';
  /* ⛔⛔ CHAQUE ÉTAPE DIT LAQUELLE A ÉCHOUÉ — et ce n'est pas du confort.
     1ʳᵉ version : un seul `try` autour de TOUT, et un seul message, « Réseau indisponible ».
     Michel l'a eu, et il ne disait rien : l'envoi, la lecture de la réponse et l'analyse du
     JSON tombaient dans le même sac. 👉 ***C'est exactement le défaut corrigé le matin même
     dans `tests/_playwright.js`*** — un `catch` qui avale le diagnostic fait chercher au
     mauvais endroit. On nomme donc l'étape, et on montre le début de ce que le serveur a
     vraiment répondu quand ce n'est pas du JSON (une page d'erreur Apps Script, par exemple).
     ⛔ Jamais le jeton, jamais le code perso. */
  let r=null, brut='';
  try{
    r=await fetch(S.url,{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'issueTokenByCode',email:S.email,authCode:_authCode(),
                           appareil:'banc-milo'})});
  }catch(e){
    z.innerHTML='<div style="color:var(--red);font-size:13px;">L\'envoi n\'est pas parti (étape 1/3).<br><span style="font-size:11.5px;">'+_echapJetonBanc(String(e&&e.message||e))+'</span><br><span style="font-size:11.5px;color:var(--t2);">Le serveur n\'a pas été joint du tout : réseau, ou appel bloqué par le navigateur.</span></div>';
    return;
  }
  try{ brut=await r.text(); }
  catch(e){
    z.innerHTML='<div style="color:var(--red);font-size:13px;">Réponse illisible (étape 2/3) — HTTP '+r.status+'.</div>'; return;
  }
  let d=null;
  try{ d=JSON.parse(brut); }
  catch(e){
    /* ⭐ LE CAS LE PLUS INSTRUCTIF : le serveur a répondu, mais pas en JSON. Sans cet extrait,
       une page d'erreur Google ressemblait à une panne de réseau. */
    z.innerHTML='<div style="color:var(--red);font-size:13px;">Le serveur a répondu, mais pas en JSON (étape 3/3) — HTTP '+r.status+'.<br><span style="font-size:11.5px;font-family:monospace;word-break:break-all;">'+_echapJetonBanc(brut.slice(0,160))+'</span></div>';
    return;
  }
  try{
    if(!d||d.status!=='ok'||!d.token){
      const pq=(d&&d.error==='no_code')?'ton compte n\'a pas de code perso'
              :(d&&d.error==='auth')?'le code perso n\'a pas été accepté':'refus du serveur';
      z.innerHTML='<div style="color:var(--red);font-size:13px;">Impossible : '+pq+'.</div>'; return;
    }
    /* ⭐ AFFICHÉ, PAS ENREGISTRÉ. Et la marche à suivre est écrite ICI, à côté de la valeur,
       parce que c'est le seul moment où les deux sont réunies. */
    z.innerHTML='<div style="border:1px solid var(--bd);border-radius:10px;padding:10px;background:var(--bg2);">'
      +'<div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin-bottom:7px;">⚠️ <strong>Il ne réapparaîtra plus.</strong> Copie-le, colle-le dans GitHub, puis referme.</div>'
      +'<div id="banc-jeton-val" style="font-family:monospace;font-size:11.5px;word-break:break-all;color:var(--t1);background:var(--bg);padding:8px;border-radius:7px;">'+d.token+'</div>'
      +'<button class="btn btn-bg2" style="margin-top:8px;padding:9px;font-size:13px;" onclick="copierJetonBanc()">📋 Copier</button>'
      +'<div style="font-size:12.5px;color:var(--t2);line-height:1.6;margin-top:9px;">'
      +'<strong>Où le coller :</strong><br>1. GitHub → le dépôt → <strong>Settings</strong><br>'
      +'2. <strong>Secrets and variables</strong> → <strong>Actions</strong><br>'
      +'3. <strong>New repository secret</strong><br>'
      +'4. Nom : <strong>FT_BANC_TOKEN</strong><br>5. Valeur : ce qui est au-dessus → <strong>Add secret</strong></div>'
      +'</div>';
  }catch(e){ z.innerHTML='<div style="color:var(--red);font-size:13px;">Affichage impossible : '+_echapJetonBanc(String(e&&e.message||e))+'</div>'; }
}

/* ⛔ Le texte du serveur est INSÉRÉ DANS LA PAGE : on l'échappe. Une page d'erreur contient
   du HTML, et l'afficher brut l'exécuterait. */
function _echapJetonBanc(t){
  return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function copierJetonBanc(){
  try{
    const v=(document.getElementById('banc-jeton-val')||{}).textContent||'';
    if(!v) return;
    navigator.clipboard.writeText(v).then(()=>toast('Jeton copié','success'))
      .catch(()=>toast('Copie impossible — sélectionne-le à la main','info'));
  }catch(e){}
}

/* ⛔ LA RÉVOCATION EXIGE DE PRÉSENTER LE JETON — c'est la règle du serveur
   (`handleRevokeToken_`), et elle est saine : on ne révoque pas celui d'un autre en
   connaissant son adresse, ce serait rouvrir la faille par la sortie. */
async function revoquerJetonBanc(){
  const z=document.getElementById('admin-banc-jeton');
  const i=document.getElementById('banc-jeton-revoke');
  if(!z||!i) return;
  const tok=String(i.value||'').trim();
  if(tok.length!==64){ z.innerHTML='<div style="color:var(--red);font-size:13px;">Un jeton fait 64 caractères — celui-ci en fait '+tok.length+'.</div>'; return; }
  z.innerHTML='<div style="font-size:13px;color:var(--t2);">Révocation…</div>';
  try{
    const r=await fetch(S.url,{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'revokeToken',token:tok})});
    const d=await r.json();
    i.value='';
    z.innerHTML=(d&&d.status==='ok')
      ? '<div style="color:var(--grn,#4caf50);font-size:13px;">✅ Révoqué. Le prochain lancement du banc échouera proprement, sans rien dépenser.</div>'
      : '<div style="color:var(--red);font-size:13px;">Refusé : jeton inconnu ou déjà révoqué.</div>';
  }catch(e){ z.innerHTML='<div style="color:var(--red);font-size:13px;">La révocation n\'est pas partie : '+_echapJetonBanc(String(e&&e.message||e))+'</div>'; }
}

async function loadTesterIdeasAdmin(){
  const box=document.getElementById('admin-ideas-list');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Chargement des idées…</div>';
  try{
    const url=S.url+'?action=getIdees&token='+encodeURIComponent(_adminTok());
    const r=await fetch(url,{method:'GET'});
    const d=await r.json();
    if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return; }
    if(!d||d.status!=='ok'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(d&&d.error||'inconnue')+' — réessaie.</div>'; return; }
    const arr=(d.ideas||[]).slice().reverse(); // plus récentes en haut
    if(!arr.length){ box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Aucune idée reçue pour l\'instant.</div>'; return; }
    let h='<div style="font-size:11.5px;color:var(--t3);margin:2px 0 8px;">'+arr.length+' idée'+(arr.length>1?'s':'')+' — la plus récente en haut</div>';
    arr.forEach(it=>{
      const nph=+(it.photos||0);
      h+='<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:10px 12px;margin-bottom:8px;">'
        +'<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">'
        +'<div style="font-weight:700;color:var(--t1);font-size:13px;">'+_escIdea(it.name||'Testeur')+'</div>'
        +'<div style="font-size:11px;color:var(--t3);white-space:nowrap;">'+_escIdea(it.date||'')+'</div>'
        +'</div>'
        +(it.email?'<div style="font-size:11px;color:var(--t3);margin-top:1px;">'+_escIdea(it.email)+'</div>':'')
        +'<div style="font-size:13px;color:var(--t2);line-height:1.5;margin-top:6px;white-space:pre-wrap;">'+_escIdea(it.text||'')+'</div>'
        +(nph>0?'<div style="font-size:11.5px;color:var(--gold);margin-top:6px;">📎 '+nph+' photo'+(nph>1?'s':'')+' → voir dans forcetracker.app@gmail.com</div>':'')
        +'</div>';
    });
    box.innerHTML=h;
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réseau injoignable — réessaie (les idées restent lisibles dans ta boîte mail).</div>';
  }
}

// ─── EXERCICES CRÉÉS PAR LES UTILISATEURS (admin) ────────────
// La remontée existe depuis longtemps (`_reportCustomEx` → onglet « Exercices manquants » du
// Sheet), mais Michel (02/08) : « je ne vais jamais dans Google Sheet ». Une donnée rangée où
// personne ne va n'existe pas — c'est le pendant de « une règle noyée dans un fichier qu'on ne
// lit plus n'est plus une règle ». On la ramène DANS l'app, à côté de la boîte à idées (R13).
async function loadCustomExAdmin(){
  const box=document.getElementById('admin-cex-list');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Chargement…</div>';
  try{
    const r=await fetch(S.url+'?action=getCustomEx&token='+encodeURIComponent(_adminTok()),{method:'GET'});
    const d=await r.json();
    if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return; }
    if(!d||d.status!=='ok'){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Erreur : '+_escIdea(d&&d.error||'inconnue')+' — réessaie.</div>'; return; }
    const arr=d.exercices||[];
    if(!arr.length){ box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Personne n\'a encore créé d\'exercice perso.</div>'; return; }
    const nPlus=arr.filter(e=>e.count>1).length;
    let h='<div style="font-size:11.5px;color:var(--t3);margin:2px 0 8px;">'+arr.length+' exercice'+(arr.length>1?'s':'')
      +(nPlus?' — dont <b style="color:var(--gold);">'+nPlus+' demandé'+(nPlus>1?'s':'')+' par plusieurs personnes</b>':'')+'</div>';
    arr.forEach(e=>{
      const plusieurs=e.count>1;
      const mus=[e.musclesP,e.musclesS].filter(Boolean).join(' · ');
      h+='<div style="background:var(--bg2);border:1px solid '+(plusieurs?'var(--gold)':'var(--sep)')+';border-radius:12px;padding:10px 12px;margin-bottom:8px;">'
        +'<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">'
        +'<div style="font-weight:700;color:var(--t1);font-size:13px;">'+_escIdea(e.name||'')+'</div>'
        +'<div style="font-size:11px;font-weight:700;white-space:nowrap;color:'+(plusieurs?'var(--gold)':'var(--t3)')+';">'
        +e.count+'×</div></div>'
        +'<div style="font-size:11.5px;color:var(--t3);margin-top:2px;">'+_escIdea(e.group||'—')
        +(e.last?' · vu le '+_escIdea(e.last):'')+'</div>'
        // Les muscles cochés par la personne : c'est ce qui permet de l'ajouter DÉJÀ classé.
        +(mus?'<div style="font-size:12px;color:var(--t2);margin-top:5px;">💪 '+_escIdea(mus)+'</div>'
             :'<div style="font-size:11.5px;color:var(--t3);margin-top:5px;font-style:italic;">muscles non renseignés</div>')
        +'</div>';
    });
    box.innerHTML=h;
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réseau injoignable — réessaie.</div>';
  }
}

// ─── SANTÉ DU SYSTÈME (admin) ────────────────────────────────
// Les 4 sondes existaient depuis longtemps côté serveur, mais il fallait taper une URL avec un
// jeton à la main : donc personne ne les consultait. La panne du 29/07 — réservoir de stockage
// plein à 102 %, plus AUCUNE écriture pendant 2 jours (sync figée, boîte à idées muette, mails
// morts) — était lisible par `storeHealth` dès le premier jour. Elle a été vue 2 jours plus tard.
// Même leçon que le Google Sheet : *une donnée rangée où personne ne va n'existe pas.*
function _healthRow(icone,titre,etat,detail){
  const c={ok:'var(--green)',warn:'var(--gold)',ko:'var(--red)'}[etat]||'var(--t3)';
  const pastille={ok:'🟢',warn:'🟠',ko:'🔴'}[etat]||'⚪';
  return '<div style="display:flex;gap:9px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--sep);">'
    +'<div style="font-size:14px;line-height:1.3;">'+pastille+'</div><div style="flex:1;min-width:0;">'
    +'<div style="font-weight:700;color:var(--t1);font-size:13px;">'+icone+' '+titre+'</div>'
    +'<div style="font-size:12px;color:'+c+';margin-top:2px;line-height:1.45;">'+detail+'</div></div></div>';
}
// Les deux déploiements qui font vivre l'app. Un échec ici est TOTALEMENT silencieux — et c'est
// déjà arrivé deux fois : le site bloqué plusieurs versions en arrière (ft-v600, ft-v619) et le
// backend qui ne partait plus depuis mi-juillet (rechute worker.js, vue seulement le 21/07).
const _DEPLOYS=[
  {path:'.github/workflows/deploy-pages.yml',      lbl:'Dernière mise en ligne de l\'app'},
  // ⚠️ Libellés au PASSÉ et explicites : ces lignes disent qu'un déploiement s'est bien
  //    passé, PAS que le service tourne aujourd'hui. La confusion entre les deux a fait
  //    afficher « serveur OK » pendant qu'un appel échouait (13/08). L'état du jour, c'est
  //    la ligne « Le serveur répond » juste au-dessus.
  {path:'.github/workflows/deploy-appsscript.yml', lbl:'Dernière mise en ligne du serveur'}
];
/* ─── LE SERVEUR RÉPOND-IL MAINTENANT ? (13/08/2026) ───────────────────────────────────
   Michel, capture à l'appui : la carte affichait « Le serveur (Milo, sync, premium) : ✅ OK
   — 11/08 16:26 » **à la seconde même** où un appel au backend échouait sous ses yeux
   (« Réseau injoignable » sur les exercices demandés).
   ⚠️ LES DEUX NE DISENT PAS LA MÊME CHOSE, et c'est tout le défaut : `_healthDeploys` lit
   l'historique GitHub — donc « le dernier DÉPLOIEMENT s'est bien passé », avant-hier. Ça ne
   dit rien de l'état du serveur AUJOURD'HUI. *Un indicateur qui rassure sans rien mesurer est
   pire qu'un indicateur absent* : c'est précisément ce que cette carte existe pour éviter.
   On appelle donc `?test=1` — l'adresse prévue pour ça depuis toujours, et que la carte
   n'appelait jamais. Elle porte sur Apps Script (sauvegarde cloud, premium, synchro) ; Milo,
   lui, passe par le Worker Cloudflare : deux chemins, on ne prétend pas que l'un prouve
   l'autre. */
async function _healthServeur(){
  const t0=Date.now();
  try{
    const ctl=('AbortController' in window)?new AbortController():null;
    const to=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}},20000);
    const r=await fetch((S.url||DEFAULT_URL)+'?test=1',{method:'GET',redirect:'follow',...(ctl?{signal:ctl.signal}:{})});
    clearTimeout(to);
    if(!r.ok) throw new Error('HTTP '+r.status);
    const d=await r.json();
    const ms=Date.now()-t0;
    if(d&&d.status==='online'){
      // Lent mais vivant : on le dit sans crier. Au-delà de 8 s, l'app paraît figée à l'usage.
      return _healthRow('📡','Le serveur répond', ms>8000?'warn':'ok',
        '<b>En ligne</b> · version '+_escIdea(String(d.version||'?'))+' · répondu en '+(ms/1000).toFixed(1)+' s'
        +(ms>8000?'<br>⚠️ Très lent — la sauvegarde et le premium peuvent sembler bloqués.':''));
    }
    throw new Error('réponse inattendue');
  }catch(e){
    const q=(e&&e.name==='AbortError')?'trop lent (>20 s)':_escIdea(String(e&&e.message||e));
    return _healthRow('📡','Le serveur répond','ko',
      '<b>INJOIGNABLE</b> ('+q+')<br>⚠️ Tant que c\'est rouge : pas de sauvegarde cloud, pas de vérification premium, pas de synchro des séances. '
      +'Tes séances restent en sécurité <b>sur le téléphone</b>.');
  }
}
async function _healthDeploys(){
  try{
    const r=await fetch('https://api.github.com/repos/michdu75-commits/forcetracker/actions/runs?per_page=30&branch=master');
    if(!r.ok) throw new Error('HTTP '+r.status);
    const d=await r.json();
    const runs=d.workflow_runs||[];
    let pire='ok', lignes=[];
    _DEPLOYS.forEach(w=>{
      const run=runs.find(x=>x&&x.path===w.path);
      if(!run){ lignes.push('· '+w.lbl+' : <b>aucun déploiement trouvé</b>'); if(pire==='ok')pire='warn'; return; }
      const enCours=run.status!=='completed';
      const ok=run.conclusion==='success';
      if(!ok&&!enCours) pire='ko'; else if(enCours&&pire==='ok') pire='warn';
      const quand=run.created_at?new Date(run.created_at).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
      lignes.push('· '+w.lbl+' : '+(enCours?'⏳ en cours':(ok?'✅ OK':'<b>❌ ÉCHEC</b>'))+(quand?' — '+quand:''));
    });
    return _healthRow('🚀','Mises en ligne', pire,
      lignes.join('<br>')
      +(pire==='ko'?'<br>⚠️ Tant que c\'est rouge, <b>tes changements ne partent pas</b> — l\'app reste sur l\'ancienne version.':''));
  }catch(e){
    // Dépôt passé en privé, coupure réseau, ou plafond GitHub atteint : on le dit, on n'invente pas.
    return _healthRow('🚀','Mises en ligne','warn','État non lisible ('+_escIdea(String(e&&e.message||e))+') — à vérifier sur l\'onglet Actions de GitHub.');
  }
}
/* 🍽️ INVENTAIRE NUTRITION — CARTE ADMIN (22/10/2026, GO limité A2 de Michel : PRÉPARÉ, NON PUBLIÉ).
   Lit les deux routes de diagnostic déployées en A1 (`nutInventory`, `nutBackupAudit`, Code.js),
   en lecture seule de bout en bout côté serveur (docs/NUT-INVENTAIRE-LECTURE-SEULE.md).
   ⛔ LE JETON PART DANS LE CORPS D'UN POST, JAMAIS DANS L'ADRESSE (consigne de Michel du 22/10) — à la
   différence des cartes voisines, qui l'envoient en GET. Même jeton et même mémoire (`_adminTok`), même
   oubli s'il est refusé (`_adminTokRefuse`) : rien de neuf n'est rangé sur l'appareil, pas même le résultat.
   ⛔ QUE DES NOMBRES : on n'affiche qu'une LISTE BLANCHE de champs, jamais « tout ce que le serveur rend »,
   et ce qui en vient s'échappe quand même. */
const _NUT_INV_DELAI={nutInventory:60000, nutBackupAudit:330000};   // la 2ᵉ s'arrête seule à 4 min 30 côté serveur
function _nutInvN(v){ const n=Number(v); return Number.isFinite(n)?n.toLocaleString('fr-FR'):'?'; }
async function _nutInvAppel(action,tok){
  try{
    const ctl=('AbortController' in window)?new AbortController():null;
    const to=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}},_NUT_INV_DELAI[action]);
    const r=await fetch(S.url,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:action,token:tok}),...(ctl?{signal:ctl.signal}:{})});
    clearTimeout(to);
    return await r.json();
  }catch(e){ return {status:'error',error:(e&&e.name==='AbortError')?'trop lent':'réseau'}; }
}
function _nutInvRendu(d){
  const N=_nutInvN, a=d.anomalies||{}, h=d.histogrammeTailles||{};
  const ANOM=[['sansDate','sans date lisible'],['datesAberrantes','datées hors période'],['sansId','sans identifiant'],
    ['idsEnDouble','identifiants en double'],['auPlafond8000','compte(s) à 8 000 lignes (peut-être tronqué(s) à l\'envoi)'],
    ['foodLogVideAvecSavedFoods','compte(s) sans journal mais avec des favoris'],['comptesJsonIllisible','compte(s) illisible(s)']];
  const vues=ANOM.filter(x=>+a[x[0]]>0);
  const TAILLES=['0','1-10','11-50','51-200','201-1000','1001-7999','8000+'];
  return _healthRow('👥','Comptes','ok',N(d.comptes)+' comptes · <b>'+N(d.avecFoodLog)+' avec un journal</b> · '+N(d.avecSavedFoods)+' avec des favoris')
    +_healthRow('🍽️','Entrées','ok',N(d.entreesTotal)+' lignes, dont '+N(d.entreesValides)+' utilisables (date + au moins une valeur) · '
      +N(d.joursCouverts)+' jours couverts'+(d.borneMin?' · du '+_escIdea(d.borneMin)+' au '+_escIdea(d.borneMax):''))
    +_healthRow('📊','Taille des journaux','ok',TAILLES.map(k=>k+' lignes : '+N(h[k]||0)).join(' · '))
    +_healthRow('⚠️','Anomalies',vues.length?'warn':'ok',vues.length?vues.map(x=>N(a[x[0]])+' '+x[1]).join(' · '):'aucune')
    +'<div style="font-size:11px;color:var(--t3);margin-top:6px;">Lecture seule, que des nombres'+(d.genere?' — '+_escIdea(String(d.genere).slice(0,16).replace('T',' '))+' UTC':'')+'.</div>';
}
function _nutAuditRendu(d){
  const N=_nutInvN;
  if(d.dossierTrouve===false) return _healthRow('🗄️','Sauvegardes','ko','Dossier des sauvegardes introuvable — la sauvegarde de la nuit n\'a peut-être jamais tourné.');
  const c=d.comparaison||{}, partiel=!!d.arretParLeTemps||(+d.fichiersNonLus>0);
  const vieux=+d.ageJours>1;
  let h=_healthRow('🗄️','Sauvegardes',(partiel||vieux||+d.fichiersIllisibles>0)?'warn':'ok',
    N(d.nbFichiers)+' fichiers · '+N(d.fichiersLus)+' lus · '+N(d.fichiersNonLus)+' non lus'
    +(d.arretParLeTemps?'<br>⏱️ <b>Arrêt après 4 min 30 : couverture PARTIELLE</b> (les plus anciennes n\'ont pas été lues).':'')
    +(+d.fichiersIllisibles>0?'<br>'+N(d.fichiersIllisibles)+' fichier(s) illisible(s).':'')
    +(d.dernierDateISO?'<br>Dernière : '+_escIdea(String(d.dernierDateISO).slice(0,10))+' (il y a '+N(d.ageJours)+' j)':''));
  const amb=+c.lignesDansSauvegardesAbsentesDuServeur>0;
  h+=_healthRow('🔍','Comparaison avec le serveur',amb?'warn':'ok',
    N(c.comptesServeur)+' comptes au serveur · '+N(c.comptesDansSauvegardes)+' dans les sauvegardes · '+N(c.comptesSeulementDansSauvegardes)+' seulement dans les sauvegardes'
    +'<br><b>'+N(c.lignesDansSauvegardesAbsentesDuServeur)+' ligne(s) des sauvegardes absente(s) du serveur</b> ('+N(c.comptesAvecLignesAbsentesDuServeur)+' compte(s))'
    +(amb?' — ambiguës : supprimées par la personne OU perdues. À revoir, <b>jamais restaurées d\'office</b>.':'')
    +'<br>'+N(c.lignesServeurAbsentesDesSauvegardes)+' ligne(s) du serveur dans aucune sauvegarde (récentes, en général).');
  return h+'<div style="font-size:11px;color:var(--t3);margin-top:6px;">Lecture seule, que des nombres. Aucun fichier n\'est créé ni modifié.</div>';
}
async function loadNutInventaireAdmin(action){
  const box=document.getElementById('admin-nutinv');
  if(!box||!_NUT_INV_DELAI[action])return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  const tok=_adminTok();
  if(!tok){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton admin requis.</div>'; return; }
  box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">'+(action==='nutBackupAudit'?'Lecture des sauvegardes… (jusqu\'à 5 minutes)':'Comptage…')+'</div>';
  const d=await _nutInvAppel(action,tok);
  if(_adminTokRefuse(d)){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Jeton refusé — relance, il te sera redemandé.</div>'; return; }
  if(!d||d.status!=='ok'){ box.innerHTML=_healthRow('🍽️','Inventaire Nutrition','ko','Pas de réponse exploitable ('+_escIdea((d&&d.error)||'?')+'). Rien n\'a été modifié.'); return; }
  box.innerHTML=action==='nutBackupAudit'?_nutAuditRendu(d):_nutInvRendu(d);
}
/* ═══ 🧹 NV2-FIAB (24/10/2026) — LA REMISE À ZÉRO DES PROPOSITIONS NUTRITION : PRÉPARÉE, JAMAIS AUTOMATIQUE ═══════════════════════
   Décision de Michel (24/10, Q14 → Q17) : *« repartir avec des propositions alimentaires propres »* — les favoris, « Déjà noté par
   toi », les récents, les repas habituels (et les idées, qui en découlent). ⛔⛔ *« Ne pas supprimer le journal daté de mes repas
   consommés »* : il n'est JAMAIS touché ici, ses totaux non plus. ⛔ *« Son exécution sur mes données réelles nécessite encore mon
   GO explicite »* : rien ne se déclenche seul — trois gestes, dans cet ordre, réservés à l'admin :
     ① « Voir le périmètre exact » (ce qui disparaîtra, ce qui reste) ; ② « Télécharger la sauvegarde » (les favoris et les
     masquages, rétablissables par ④) ; ③ « Remettre à zéro… » — refusé sans ②, puis une confirmation qui redit les chiffres.
   ⭐ Le mécanisme est UNE date de départ (`k:'*'`, `_nutMasquesNormaliser`) : synchronisée, fusionnée par le max, elle s'applique
   au démarrage des autres appareils (`autoConnect`) et à chaque « Restaurer » — aucune réapparition, sans liste qui grossit (Q14).
   ⭐ D-141 (Michel, 25/10 : *« suppression réelle des anciennes listes personnelles, côté serveur ET sur les appareils »*) : les
   favoris d'avant sont SUPPRIMÉS ici, sur ce téléphone ; le serveur les supprime à son tour à l'envoi qui suit (`_nutRazFavoris_`,
   Code.js — par la protection P1 : copiés d'abord dans sa zone de récupération, jamais renvoyée à l'app), puis chaque autre
   appareil à sa connexion. La date reste la garantie de l'app :
   tant qu'un serveur pas encore à jour, ou une vieille sauvegarde, en renverrait un, il est écarté (« Restaurer », démarrage).
   « Déjà noté par toi », les récents et les repas habituels ne sont pas des listes enregistrées : ils naissent du journal, qui
   reste intact — la date les fait renaître de ce qui sera noté ensuite. */
let _nutRazSauve=null;   // la sauvegarde téléchargée dans CETTE session : sans elle, pas d'exécution
function _nutRazEmpreinte(x){ const s=JSON.stringify(x===undefined?null:x); let h=5381; for(let i=0;i<s.length;i++) h=((h*33)^s.charCodeAt(i))>>>0; return h.toString(16)+'/'+s.length; }
function _nutRazPerimetre(){
  const favs=_nutFavorisVivants(S.savedFoods, S.hiddenFoods, _n2Cle), ids=new Set();
  (S.foodLog||[]).forEach(l=>{ if(l && l.name && _n2Propose(l, l.ts)) ids.add(_n2CleLue(l).toLowerCase()); });
  let hab=0; try{ hab=_repasHabituels().length; }catch(e){}
  return {favoris:favs.length, aliments:ids.size, repas:hab, journal:(S.foodLog||[]).length, empreinteJournal:_nutRazEmpreinte(S.foodLog||[])};
}
function _nutRazDire(html){ const b=document.getElementById('admin-nutraz'); if(b) b.innerHTML=html; }
function nutRazPerimetre(){
  if(!_isAdminUnlocked()){ _nutRazDire('<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'); return null; }
  const P=_nutRazPerimetre();
  _nutRazDire(_healthRow('🧹','Sera supprimé','warn',P.favoris+' favori(s) — de ce téléphone, du serveur (après une copie gardée à part, jamais reproposée) et de tes autres appareils')
    +_healthRow('🧹','Ne sera plus proposé','warn',P.aliments+' aliment(s) proposé(s) par « Déjà noté par toi » et les récents · '
      +P.repas+' repas habituel(s) proposé(s)')
    +_healthRow('📓','Reste intact','ok','ton journal daté : <b>'+P.journal+' ligne(s)</b>, leurs valeurs et les totaux de chaque jour — rien n\'y est écrit ni retiré')
    +'<div style="font-size:11px;color:var(--t3);margin-top:6px;">Rien n\'a été modifié. Ensuite : 💾 la sauvegarde, puis 🧹.</div>');
  return P;
}
async function nutRazSauvegarder(){
  if(!_isAdminUnlocked()){ _nutRazDire('<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'); return; }
  const P=_nutRazPerimetre(), le=new Date().toISOString();
  const contenu=JSON.stringify({type:'ft-nutrition-propositions', v:1, le:le, perimetre:P,
    savedFoods:JSON.parse(JSON.stringify(S.savedFoods||[])), hiddenFoods:_nutMasquesNormaliser(S.hiddenFoods)}, null, 1);
  const favsSauves=_nutRazEmpreinte(S.savedFoods||[]);   // ce que le fichier contient — comparé au moment d'exécuter
  const nom='forcetracker-propositions-'+le.slice(0,10)+'.json';
  const r=(typeof _donnerFichier==='function') ? await _donnerFichier(contenu, nom, 'application/json') : 'echec';
  /* ⛔ Un partage annulé ou impossible n'est pas une sauvegarde ; un résultat incertain (iPhone) se fait CONFIRMER. */
  const marquer=()=>{ _nutRazSauve={le:le, nom:nom, empreinte:_nutRazEmpreinte(contenu), favs:favsSauves};
    _nutRazDire(_healthRow('💾','Sauvegarde','ok','« '+_escFood(nom)+' » — '+P.favoris+' favori(s). Tu peux maintenant remettre à zéro.')); };
  if(r==='ok') return marquer();
  if(r==='inconnu' && typeof showConfirm==='function')
    return showConfirm('As-tu bien reçu le fichier ?','« '+nom+' » — vérifie qu\'il est dans tes fichiers avant de continuer.', marquer, 'Oui, je l\'ai');
  _nutRazDire(_healthRow('💾','Sauvegarde','ko','Pas de fichier ('+r+') — la remise à zéro reste bloquée.'));
}
function nutRazExecuter(){
  if(!_isAdminUnlocked()){ _nutRazDire('<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'); return false; }
  if(!_nutRazSauve){ _nutRazDire(_healthRow('🧹','Remise à zéro','ko','Télécharge d\'abord la sauvegarde (💾) : la remise à zéro ne part pas sans elle.')); return false; }
  /* ⛔ UNE SAUVEGARDE PÉRIMÉE N'EN EST PAS UNE : un favori posé (ou retiré) après le fichier n'y serait pas — il disparaîtrait sans
     rien pour le rétablir. Les masquages, eux, ne font que cacher : la remise à zéro les englobe. */
  if(_nutRazSauve.favs!==_nutRazEmpreinte(S.savedFoods||[])){ _nutRazDire(_healthRow('🧹','Remise à zéro','ko','Tes favoris ont changé depuis la sauvegarde : refais-la (💾) avant de remettre à zéro.')); return false; }
  const P=_nutRazPerimetre();
  const go=()=>{
    const avant=_nutRazEmpreinte(S.foodLog||[]);
    S.hiddenFoods=_nutMasquesFusion(S.hiddenFoods, [{k:'*', t:Date.now()}]);
    S.savedFoods=_nutFavorisVivants(S.savedFoods, S.hiddenFoods, _n2Cle);
    persist();
    try{ clearTimeout(_syncTimer); }catch(e){}
    if(typeof _cloudSync==='function') try{ _cloudSync(); }catch(e){}
    const apres=_nutRazPerimetre(), intact=(_nutRazEmpreinte(S.foodLog||[])===avant) && apres.journal===P.journal;
    _nutRazDire(_healthRow('🧹','Remise à zéro', intact?'ok':'ko', (intact?'Faite.':'⚠️ CONTRÔLE : le journal a changé — signale-le.')
      +' Favoris : '+P.favoris+' → '+apres.favoris+' · aliments proposés : '+P.aliments+' → '+apres.aliments+' · repas habituels : '+P.repas+' → '+apres.repas
      +' · journal : '+apres.journal+' ligne(s), '+(intact?'identique':'DIFFÉRENT')+'.'));
    try{ if(typeof _renderFoodQuickList==='function') _renderFoodQuickList(); renderFoodJournal(); }catch(e){}
  };
  if(typeof showConfirm==='function')
    showConfirm('Remettre à zéro les propositions ?', P.favoris+' favori(s) seront SUPPRIMÉS (ce téléphone, le serveur, tes autres appareils) ; '+P.aliments+' aliment(s) proposé(s) et '+P.repas
      +' repas habituel(s) ne seront plus proposés. Ton journal ('+P.journal+' lignes) n\'est pas touché. Sauvegarde : « '+_nutRazSauve.nom+' ».', go, 'Remettre à zéro');
  else go();
  return true;
}
/* ④ Rétablir les favoris d'une sauvegarde : ils redeviennent des favoris d'AUJOURD'HUI (postérieurs à la remise à zéro), sans
   doublon d'identité ; ⛔ les masquages et le journal ne sont pas touchés. */
function nutRazRetablir(input){
  const f=input && input.files && input.files[0]; if(!f) return;
  const rd=new FileReader();
  rd.onload=()=>{
    let d=null; try{ d=JSON.parse(String(rd.result||'')); }catch(e){}
    if(!d || d.type!=='ft-nutrition-propositions' || !Array.isArray(d.savedFoods)){ _nutRazDire(_healthRow('♻️','Rétablir','ko','Ce fichier n\'est pas une sauvegarde des propositions.')); return; }
    const vus=new Set((S.savedFoods||[]).map(x=>_n2Cle(x)+'|'+_nutRazEmpreinte([x.kcal,x.prot,x.carbs,x.fat,x.q,x.u])));
    let n=0; const t=Date.now();
    d.savedFoods.forEach((x,i)=>{ if(!x || typeof x!=='object' || !x.name) return;
      const k=_n2Cle(x)+'|'+_nutRazEmpreinte([x.kcal,x.prot,x.carbs,x.fat,x.q,x.u]); if(vus.has(k)) return; vus.add(k);
      if(!S.savedFoods) S.savedFoods=[];
      S.savedFoods.push(Object.assign(JSON.parse(JSON.stringify(x)), {t:t+i})); n++; });
    persist(); if(typeof _cloudSyncDebounced==='function') _cloudSyncDebounced();
    _nutRazDire(_healthRow('♻️','Rétablir','ok',n+' favori(s) rétabli(s) depuis « '+_escFood(f.name)+' ».'));
  };
  rd.readAsText(f);
  try{ input.value=''; }catch(e){}
}
async function loadHealthAdmin(){
  const box=document.getElementById('admin-health');
  if(!box)return;
  if(!_isAdminUnlocked()){ box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réservé à l\'admin.</div>'; return; }
  box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Vérification…</div>';
  const TOK=_adminTok();
  // ⚠️ EN SÉRIE, pas en parallèle (constaté le 02/08 sur le téléphone de Michel : 3 sondes sur 5
  // en « réseau »). Google Apps Script traite les requêtes d'un MÊME compte une par une : lancer
  // les 4 d'un coup fait attendre les suivantes jusqu'au délai d'expiration. C'est plus lent
  // (quelques secondes) mais ça répond vraiment — et un diagnostic qui ne répond pas ne sert à rien.
  const get=async a=>{
    try{
      const ctl=('AbortController' in window)?new AbortController():null;
      const to=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}},25000);
      const r=await fetch(S.url+'?action='+a+'&token='+encodeURIComponent(TOK),{method:'GET',...(ctl?{signal:ctl.signal}:{})});
      clearTimeout(to);
      const d=await r.json();
      _adminTokRefuse(d);   // jeton mauvais → oublié, il sera redemandé au prochain passage
      return d;
    }catch(e){ return {status:'error',error:(e&&e.name==='AbortError')?'trop lent (>25 s)':'réseau'}; }
  };
  try{
    box.innerHTML='<div style="color:var(--t3);font-size:12.5px;padding:6px 0;">Vérification… (4 contrôles, quelques secondes)</div>';
    const st=await get('storeHealth');
    const bk=await get('checkBackup');
    const mf=await get('mailFails');
    const ai=await get('aiUsage');
    let h='';
    // ① Stockage — c'est CE réservoir qui a lâché le 29/07 (512 Ko partagés par tous les comptes)
    if(st&&st.status==='ok'){
      const pct=+st.pourcentPlein||0;
      const et=pct>=90?'ko':(pct>=75?'warn':'ok');
      const ecr=(st.testEcriture==='ok');
      h+=_healthRow('💾','Stockage des comptes',
        (!ecr?'ko':et),
        'Rempli à <b>'+pct+' %</b> ('+Math.round((st.totalOctets||0)/1024)+' Ko sur 500) · '+(st.nbCles||0)+' clés'
        +(ecr?' · écriture OK':' · <b>ÉCRITURE IMPOSSIBLE</b> — plus rien ne se sauvegarde')
        +(pct>=75?'<br>⚠️ Au-delà de 100 %, toutes les sauvegardes s\'arrêtent en silence (c\'est ce qui est arrivé le 29/07).':''));
    } else h+=_healthRow('💾','Stockage des comptes','ko','Sonde injoignable : '+_escIdea((st&&st.error)||'?'));
    // ①bis Historiques protégés — le garde-fou du 02/08. Une alerte qui ne remonte nulle part
    // ne sert à personne : si un appareil envoie un historique amputé, ça doit se VOIR ici.
    if(st&&st.status==='ok'){
      const refus=st.histRefus||[];
      h+=_healthRow('🛡️','Historiques protégés', refus.length?'warn':'ok',
        refus.length
          ? '<b>'+refus.length+' sauvegarde(s) refusée(s)</b> parce qu\'elles auraient réduit un historique :<br>'
            + refus.slice(0,4).map(r=>'· '+_escIdea(String(r.e||'?'))+' — '+r.recues+' séances envoyées contre <b>'+r.enBase+'</b> en base ('+String(r.d||'').slice(0,10)+')').join('<br>')
            + '<br>Rien n\'est perdu : le serveur a gardé la version complète. L\'appareil concerné doit faire « Restaurer ».'
          : 'Aucun rétrécissement d\'historique refusé — les sauvegardes de séances sont cohérentes.');
    }
    // ② Sauvegardes de la nuit
    if(bk&&bk.status==='ok'){
      // ⚠️ LA DATE VIENT DU SERVEUR, PLUS DU NOM DU FICHIER (05/08/2026).
      // Deux bugs se cumulaient : le serveur triait les fichiers par NOM (« backup-MIGRATION-
      // 2026-06-29 » passait après « backup-2026-08-05 », car « m » > « 2 »), et l'app lisait
      // ensuite la date DANS ce nom. Résultat : le fichier de migration du 29 juin était
      // annoncé « le plus récent » pour toujours, et le voyant serait resté ROUGE même avec
      // des sauvegardes parfaites — l'alarme qui crie pour rien, celle qu'on finit par ignorer.
      // `lastDate`/`lastName` sont désormais fournis par le serveur (date Drive réelle) ;
      // le repli sur le nom ne sert qu'aux appareils qui parlent à un backend pas encore à jour.
      const dernier=bk.lastName||((bk.lastFiles&&bk.lastFiles.length)?bk.lastFiles[bk.lastFiles.length-1]:'');
      const m=bk.lastDate?[null,String(bk.lastDate).slice(0,10)]:dernier.match(/(\d{4}-\d{2}-\d{2})/);
      // La date du jour vient de `today()` — celle du TÉLÉPHONE, jamais celle de Greenwich :
      // c'est la règle du projet née du bug ft-v655, et un test permanent la fait respecter.
      // (Le nom du fichier est écrit côté serveur en UTC : dans la fenêtre minuit → 2 h du matin
      // à Paris, l'écart peut donc afficher un jour de plus. Assumé — mieux vaut ce décalage
      // cosmétique qu'une exception à une règle née d'un vrai bug de dates.)
      const jours=m?Math.round((Date.parse(today()+'T00:00:00Z')-Date.parse(m[1]+'T00:00:00Z'))/86400000):null;
      /* ⏰ L'HORAIRE VIENT DU SERVEUR (06/09/2026, R2) — il était écrit ICI, en dur, et disait
         « Programmée chaque nuit » alors qu'on est passés à DEUX passages le 31/08 (2h et 14h,
         la 2ᵉ existe exprès pour couvrir les séances de la journée). *Une phrase recopiée dans
         un autre fichier ne suit pas le mécanisme qu'elle décrit.* Repli sur l'ancien texte si
         un serveur pas encore redéployé ne l'envoie pas — jamais de ligne vide. */
      const sched=bk.schedLabel||'Programmée automatiquement';
      /* ⚠️ ET ON VOIT MAINTENANT UN ÉCART : 1 déclencheur posé sur 2 attendus n'est PAS un état
         sain, et l'ancien test (`!bk.triggersInstalled`) le trouvait parfaitement normal —
         il ne rougissait qu'à ZÉRO. *Une sauvegarde sur deux qui disparaît ne se voyait pas.* */
      const att=+bk.triggersAttendus||0, pose=+bk.triggersInstalled||0;
      const manque=att>0 && pose>0 && pose<att;
      const et=(!bk.triggersInstalled||jours===null||jours>2)?'ko':((jours>1||manque)?'warn':'ok');
      h+=_healthRow('🌙','Sauvegardes automatiques', et,
        (bk.triggersInstalled
          ? _escIdea(sched)+(manque?' — <b>⚠️ '+pose+' programmation sur '+att+'</b>':'')
          : '<b>AUCUNE programmation</b> — plus de sauvegarde !')
        +' · '+(bk.fileCount||0)+' fichiers'
        +(dernier?'<br>Dernière : <b>'+_escIdea(dernier)+'</b>'+(jours===null?'':(jours<=0?' (aujourd\'hui)':(jours===1?' (hier)':' (il y a '+jours+' j)'))):'<br><b>Aucune sauvegarde trouvée</b>'));
    } else h+=_healthRow('🌙','Sauvegardes automatiques','ko','Sonde injoignable : '+_escIdea((bk&&bk.error)||'?'));
    // ③ Mails — c'est ce qui a fait perdre le message de Christophe
    if(mf&&mf.status==='ok'){
      const n=(mf.fails&&mf.fails.length)||mf.count||0;
      const reste=(mf.quotaRestant!==undefined)?mf.quotaRestant:null;
      h+=_healthRow('✉️','Envoi des mails', n>0?'ko':'ok',
        n>0?('<b>'+n+' échec'+(n>1?'s':'')+'</b> — des messages de testeurs ont pu se perdre')
           :('Aucun échec'+(reste!==null?' · quota restant : '+reste:'')));
    } else h+=_healthRow('✉️','Envoi des mails','warn','Sonde injoignable : '+_escIdea((mf&&mf.error)||'?'));
    // ④ Consommation IA (le coût)
    if(ai&&ai.status==='ok'){
      const u=ai.used!==undefined?ai.used:(ai.count!==undefined?ai.count:null);
      h+=_healthRow('🤖','Consommation IA','ok', u!==null?('<b>'+u+'</b> appels comptés'+(ai.limit?' (plafond '+ai.limit+')':'')):'Compteur lu, rien d\'anormal');
      // 💰 LE COÛT RÉEL (③, 24/08/2026) — les tokens que le compteur ci-dessus ne dit pas.
      // `ai.usage` vient de `_aiUsageLire_()` (Code.js), alimenté par le Worker à CHAQUE
      // appel (`_rapporterUsage`, worker.js) — jamais estimé en caractères, toujours lu sur
      // le vrai champ `usage` que renvoie l'API Anthropic.
      if(ai.usage && ai.usage.totals){
        const t=ai.usage.totals;
        const parAction=Object.keys(ai.usage.byAction||{})
          .sort((a,b)=>(ai.usage.byAction[b].calls||0)-(ai.usage.byAction[a].calls||0))
          .slice(0,6)
          .map(k=>k+' <span style="color:var(--t3)">('+ai.usage.byAction[k].calls+')</span>')
          .join(' · ');
        /* ⛔⛔ ON DIT DE QUEL JOUR, ET CE N'EST PAS DE LA DÉCORATION (04/09/2026).
           Michel, capture à l'appui : *« on ne sait pas si c'est dans la journée ou depuis
           1 mois »*. Le titre disait « du jour » — exact, mais **rien ne le prouvait à
           l'écran**, et un total de 1,02 € ne se lit pas pareil selon qu'il couvre une
           journée ou un mois. 👉 ***Un chiffre sans sa période n'est pas un chiffre, c'est
           une impression.***
           ⭐ RIEN À CONSTRUIRE : `_aiUsageAdd_` (Code.js) remet le compteur à zéro dès que la
           date change, et `_aiUsageLire_` **renvoyait déjà `u.date`** — l'app la recevait et
           la jetait. C'est **R5** (une donnée produite, transmise, jamais montrée), le même
           défaut que `topUsers` en ft-v1058.
           ⚠️ La date vient du SERVEUR (fuseau du script), pas du téléphone : on l'affiche
           telle qu'elle est comptée, sinon on mentirait sur la période à cheval sur minuit —
           c'est la famille « fuseaux horaires » de `BUGS.md`, appliquée à un affichage. */
        /* ⚠️⚠️ ON FORMATE ICI, ON N'APPELLE PAS `_dateLisible` : elle existe bien dans le
           projet, mais c'est une **const LOCALE à une fonction de `coach.js`** — l'appeler
           d'ici lèverait `_dateLisible is not defined` et **ferait disparaître tout le
           panneau Santé**, pas seulement cette ligne. *C'est exactement le `_esc is not
           defined` de ft-v1114, qui avait vidé la liste des aliments entière.*
           ⛔ Vérifié avant d'écrire l'appel, pas après l'avoir livré. */
        const _d=String(ai.usage.date||'');
        let jourCompte = null;
        if(/^\d{8}$/.test(_d)){
          /* ⚠️ Date construite en LOCAL (`new Date(a, m-1, j)`) et non depuis une chaîne ISO :
             `new Date('2026-09-04')` est interprétée en UTC et peut afficher la veille à
             l'ouest de Greenwich. Famille « fuseaux horaires » de `BUGS.md`. */
          const dt=new Date(+_d.slice(0,4), +_d.slice(4,6)-1, +_d.slice(6,8));
          jourCompte = isNaN(dt) ? null
            : dt.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
        }
        h+=_healthRow('💰','Coût réel du jour','ok',
          '<b>'+(t.calls||0)+'</b> appel(s) · '+(t.inTok||0).toLocaleString('fr-FR')+' tokens entrée · '
          +(t.outTok||0).toLocaleString('fr-FR')+' sortie · '+(t.cacheR||0).toLocaleString('fr-FR')+' lus en cache'
          +(ai.usage.euroTotal!=null?' · <b>≈ '+ai.usage.euroTotal.toFixed(2).replace('.',',')+' €</b> (estimation)':'')
          +'<br><span style="font-size:11.5px;color:var(--t2);">📅 '
            +(jourCompte?('journée du <b>'+_escIdea(jourCompte)+'</b>'):'journée en cours')
            +' seulement — remis à zéro chaque nuit, rien n\'est cumulé.</span>'
          +(parAction?'<br><span style="font-size:11.5px;color:var(--t2);">'+parAction+'</span>':''));
      } else if(ai.usage===null){
        h+=_healthRow('💰','Coût réel du jour','warn','Aucun appel enregistré aujourd\'hui pour l\'instant.');
      }
      /* 👥 QUI APPELLE MILO AUJOURD'HUI (ft-v1058) — Michel : *« est-il possible de savoir qui
         utilise Milo ou autre appel API sur l'application ? »*.
         ⭐⭐ IL N'Y AVAIT RIEN À CONSTRUIRE : `ai_quota.byEmail` compte déjà les appels par
         personne — c'est ce qui fait respecter le plafond de 50/jour — et la route `aiUsage`
         renvoyait DÉJÀ `topUsers` trié, `uniqueUsers` et `global`. Mesuré avant d'écrire une
         ligne : **zéro occurrence de `topUsers` dans ce fichier**. *La donnée arrivait dans
         l'app et se perdait à chaque ouverture* — R5, une donnée produite, exploitée pour une
         seule chose, jamais montrée.
         ⛔ CE QU'ON NE PEUT PAS DIRE, ET C'EST ÉCRIT À L'ÉCRAN : `ai_quota` compte des APPELS,
         pas des tokens. L'instrumentation des euros (`ai_usage`) ne porte PAS l'email. On peut
         donc afficher « christophe : 31 appels », **jamais** « christophe : 0,40 € » — le dire
         serait une fausse précision (R29).
         ⛔ ET ON N'AFFICHE QUE LA PARTIE AVANT L'ARROBASE. Michel a besoin de reconnaître ses
         testeurs, pas d'une liste d'adresses complètes recopiable. *Le strict nécessaire pour
         répondre à la question posée* — et sa question était « qui », jamais « quoi ».
         ⚠️ La ligne se tait s'il n'y a eu aucun appel : une liste vide se lirait comme une
         panne, alors que c'est une journée calme. */
      if(ai.topUsers && ai.topUsers.length){
        const _court=e=>String(e||'').split('@')[0].slice(0,18);
        const _liste=ai.topUsers.slice(0,8)
          .map(u=>(typeof _obsEsc==='function'?_obsEsc(_court(u.email)):_court(u.email))+' <b>'+(u.count||0)+'</b>').join(' · ');
        /* ⛔⛔ « anon » N'EST PAS UNE PERSONNE, ET LE COMPTER COMME TELLE MENT (04/09/2026).
           Michel : *« c'est qui anon ? il faut que je sache qui utilise Milo »*. **Mesuré sur
           sa journée, et l'arithmétique ferme exactement** : 25 appels, dont 9 en `anon` —
           5 `seanceJson` + 4 de la passe A/B. **Les deux étaient LUI.** L'écran annonçait
           donc *« 2 personnes »* pour une seule.
           ⭐⭐ ET `seanceJson` A RAISON DE NE PAS ENVOYER D'E-MAIL : c'est le **cervelet**, et
           le critère qui le définit est *« ça n'a pas besoin de savoir QUI est la personne »*.
           Un témoin permanent fige son appel à **exactement 2 clés** (`action` + `texte`).
           👉 ***Ce n'est donc pas un trou à boucher, c'est une garantie à EXPLIQUER*** — la
           « réparer » casserait l'architecture (**R30/R28** : chercher la décision avant de
           réparer ce qui ressemble à un oubli).
           ⛔ On retire donc `anon` du COMPTE de personnes, et on dit ce qu'il est. */
        const _anon=ai.topUsers.filter(u=>String(u.email||'').toLowerCase()==='anon')
                               .reduce((s,u)=>s+(u.count||0),0);
        const _nBrut=ai.uniqueUsers||ai.topUsers.length;
        const _n=Math.max(0, _nBrut-(_anon?1:0));          // `anon` n'est pas quelqu'un
        const _plaf=(ai.global!=null&&ai.globalMax)?(' · <span style="color:var(--t3)">'+ai.global+' sur '+ai.globalMax+' pour tout le monde</span>'):'';
        h+=_healthRow('👥','Qui a appelé Milo aujourd\'hui','ok',
          '<b>'+_n+'</b> personne'+(_n>1?'s':'')+(_anon?' identifiée'+(_n>1?'s':''):'')+_plaf
          +'<br><span style="font-size:11.5px;color:var(--t2);">'+_liste+'</span>'
          +(_anon?'<br><span style="font-size:11px;color:var(--t3);">⚠️ <b>anon</b> = '+_anon
             +' appel'+(_anon>1?'s':'')+' <b>sans e-mail</b>, pas forcément quelqu\'un d\'autre : '
             +'la lecture de séance (le « cervelet ») n\'en envoie jamais, <b>exprès</b> — elle n\'a pas '
             +'à savoir qui tu es.</span>':'')
          +'<br><span style="font-size:11px;color:var(--t3);">Des APPELS, pas des euros — le coût par personne n\'est pas mesuré.</span>');
      } else if(ai.topUsers){
        h+=_healthRow('👥','Qui a appelé Milo aujourd\'hui','ok','Personne pour l\'instant — journée calme.');
      }
      // 🛡️ LE PLAFOND EST-IL ARMÉ ? (11/08/2026) — il ne l'est que si le secret partagé est posé
      // côté Cloudflare. Avant cette ligne, l'information n'était affichée NULLE PART : on posait
      // le secret sans aucun moyen de vérifier qu'il avait pris. *Un garde-fou qu'on ne peut pas
      // voir ne rassure que celui qui l'a écrit* (leçon de la sauvegarde morte 36 jours).
      // ⚠️ On affiche ce qui a été CONSTATÉ au dernier appel réel, avec sa date — pas une
      // intention. Tant qu'aucun appel IA n'a eu lieu depuis, l'état est « pas encore constaté ».
      if(ai.capKnown===false){
        h+=_healthRow('🛡️','Plafond de dépense','warn',
          'État <b>pas encore constaté</b> — pose une question à Milo, puis rouvre cette page.');
      } else {
        const _q=ai.capSeenAt?new Date(ai.capSeenAt):null;
        const _qd=(_q&&!isNaN(_q))?(' · constaté le '+_q.toLocaleDateString('fr-FR')+' à '+_q.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})):'';
        /* ⚠️ UN CONSTAT PÉRIMÉ NE DOIT PAS AVOIR L'AIR ACTUEL (14/08/2026) ─────────────────
           L'état du plafond n'est relevé QUE lorsqu'un appel à Milo passe par le Worker. Sans
           question posée, la carte réaffiche indéfiniment le DERNIER constat connu — Michel a
           lu « DÉSARMÉ » sur une capture, alors que le constat datait de la veille et
           n'incluait pas la clé qu'il venait de poser.
           C'est la famille de défaut corrigée deux fois le 13/08 (la carte qui disait « serveur
           OK » sans interroger le serveur) : *un indicateur qui a l'air actuel alors qu'il ne
           l'est pas*. Au-delà de 6 h, on le DIT et on donne le geste qui rafraîchit. */
        const _vieuxH=_q&&!isNaN(_q)?Math.floor((Date.now()-_q.getTime())/3600000):null;
        const _perime=(_vieuxH!==null&&_vieuxH>=6)
          ? '<br>⏳ Ce constat date de <b>'+(_vieuxH>=24?Math.floor(_vieuxH/24)+' j':_vieuxH+' h')
            +'</b> — il ne se met à jour qu\'en posant une question à Milo. Fais-le, puis relance la vérification.'
          : '';
        h+=_healthRow('🛡️','Plafond de dépense', ai.capArmed?'ok':(_perime?'warn':'ko'),
          ai.capArmed
            ? ('<b>ARMÉ</b> — au-delà du plafond, les appels sont refusés'+_qd+_perime)
            : ('<b>DÉSARMÉ</b> — les appels sont comptés mais <b>jamais bloqués</b>'+_qd
               +'<br>⚠️ Il manque le secret <code>FT_COUNT_TOKEN</code> dans le Worker Cloudflare.'+_perime));
      }
    } else h+=_healthRow('🤖','Consommation IA','warn','Sonde injoignable : '+_escIdea((ai&&ai.error)||'?'));
    // ⑤ Les DÉPLOIEMENTS — le silence le plus coûteux du projet : un déploiement rouge ne
    // prévient personne. En juillet, le backend a échoué à partir depuis MI-JUILLET sans que
    // personne le voie (rechute `worker.js`) : les changements s'accumulaient sans jamais
    // arriver en ligne. Lu via l'API PUBLIQUE de GitHub — le dépôt est public, donc aucun jeton
    // n'est nécessaire (et il ne faut JAMAIS en mettre ici). Plafond : 60 appels/h par IP,
    // largement suffisant pour un bouton qu'on presse de temps en temps.
    // ⑤ LE SERVEUR RÉPOND-IL MAINTENANT — la question que la carte ne posait jamais.
    h+=await _healthServeur();
    h+=await _healthDeploys();
    box.innerHTML=h+'<div style="font-size:11px;color:var(--t3);margin-top:8px;">Vérifié le '+new Date().toLocaleString('fr-FR')+'</div>';
  }catch(e){
    box.innerHTML='<div style="color:var(--red);font-size:12.5px;">Réseau injoignable — réessaie.</div>';
  }
}

// ─── DÉDICACE ANNIVERSAIRE — Eline (2 juillet) ───────────────
let _bdayCandlesLeft=19;
const _bdayCandles=[];

function checkBirthdayDedication(){
  if(!S.email||S.email.toLowerCase()!=='elineazs32@gmail.com')return;
  if(localStorage.getItem('ft4_bday_eline_2026'))return;
  const now=new Date();
  const m=now.getMonth()+1,d=now.getDate();
  // Fenêtre : 2–5 juillet (jour J + 3 jours de rattrapage si app pas ouverte le jour J)
  if(!(m===7&&d>=2&&d<=5))return;
  setTimeout(showBirthdayScreen,600);
}

function showBirthdayScreen(){
  const el=document.getElementById('ov-bday');
  if(!el)return;
  el.style.display='block';
  el.style.opacity='0';
  el.style.transition='opacity .7s ease';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.opacity='1';}));
  _spawnBdayParticles();
  _initBdayCandles();
}

function closeBirthdayScreen(){
  const btn=document.getElementById('bday-btn');
  if(btn&&btn.disabled)return; // bouton verrouillé = bougies pas encore toutes soufflées
  localStorage.setItem('ft4_bday_eline_2026','1');
  const el=document.getElementById('ov-bday');
  if(!el)return;
  el.style.transition='opacity .5s ease';
  el.style.opacity='0';
  setTimeout(()=>{el.style.display='none';},530);
}

function _spawnBdayParticles(){
  const c=document.getElementById('bday-particles');
  if(!c)return;
  c.innerHTML='';
  // Étoiles scintillantes
  for(let i=0;i<55;i++){
    const s=document.createElement('div');
    const sz=1+Math.random()*2.5;
    s.style.cssText='position:absolute;width:'+sz+'px;height:'+sz+'px;background:#fff;border-radius:50%;'
      +'left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;'
      +'animation:bday-twinkle '+(1.2+Math.random()*2.4)+'s '+(Math.random()*2.5)+'s ease-in-out infinite;';
    c.appendChild(s);
  }
  // Confettis qui tombent
  const cols=['#ffd700','#ff6b9d','#00d4ff','#7bed9f','#ff4757','#a29bfe','#ff9f43','#fff','#fd79a8'];
  for(let i=0;i<65;i++){
    const cf=document.createElement('div');
    const w=5+Math.random()*8,h=w*(0.3+Math.random()*.35);
    cf.style.cssText='position:absolute;width:'+w+'px;height:'+h+'px;'
      +'background:'+cols[Math.floor(Math.random()*cols.length)]+';border-radius:2px;'
      +'left:'+Math.random()*100+'%;top:-20px;'
      +'animation:bday-fall '+(3.5+Math.random()*4.5)+'s '+(Math.random()*4)+'s linear infinite;'
      +'transform:rotate('+Math.floor(Math.random()*360)+'deg);opacity:'+(0.55+Math.random()*0.45)+';';
    c.appendChild(cf);
  }
  // Ballons qui montent
  const emojis=['🎈','🎈','🎈','🎀','🎊','🎉'];
  for(let i=0;i<6;i++){
    const b=document.createElement('div');
    b.textContent=emojis[Math.floor(Math.random()*emojis.length)];
    b.style.cssText='position:absolute;font-size:'+(18+Math.random()*16)+'px;pointer-events:none;'
      +'left:'+(4+Math.random()*92)+'%;bottom:-60px;'
      +'animation:bday-rise '+(5+Math.random()*6)+'s '+(Math.random()*5)+'s ease-in infinite;';
    c.appendChild(b);
  }
}

function _initBdayCandles(){
  const container=document.getElementById('bday-candles');
  const sparkleZone=document.getElementById('bday-sparkle-zone');
  if(!container)return;
  container.innerHTML='';
  if(sparkleZone)sparkleZone.innerHTML='';
  _bdayCandlesLeft=19;
  _bdayCandles.length=0;
  const colors=['#ff6b6b','#ffd700','#74b9ff','#ff9f43','#7bed9f','#a29bfe','#fd79a8','#fdcb6e','#55efc4','#fd79a8','#ffd700','#6c5ce7','#f9ca24','#00cec9','#e17055','#4bcffa','#f53b57','#0be881','#fd9644'];
  for(let i=0;i<19;i++){
    const wrap=document.createElement('div');
    wrap.className='bday-candle';
    wrap.dataset.idx=String(i);
    wrap.style.cssText='position:relative;flex:1;max-width:14px;display:flex;flex-direction:column;align-items:center;';
    // Flamme
    const flame=document.createElement('div');
    flame.className='bday-flame';
    const dur=(0.28+Math.random()*.32).toFixed(2),del=(Math.random()*.5).toFixed(2);
    flame.style.cssText='width:10px;height:16px;flex-shrink:0;border-radius:50% 50% 35% 35%;'
      +'background:radial-gradient(ellipse at bottom,#fffbe0 0%,#ffe566 28%,#ff9900 65%,rgba(255,60,0,.1) 100%);'
      +'box-shadow:0 0 7px 2px rgba(255,190,0,.55);'
      +'animation:bday-flicker '+dur+'s '+del+'s ease-in-out infinite alternate;';
    // Corps de la bougie
    const body=document.createElement('div');
    const h=38+Math.round(Math.random()*18);
    body.style.cssText='width:8px;height:'+h+'px;flex-shrink:0;border-radius:3px 3px 2px 2px;'
      +'background:linear-gradient(to right,'+colors[i]+'cc,'+colors[i]+','+colors[i]+'cc);';
    // Fumée (cachée tant que la bougie est allumée)
    const smoke=document.createElement('div');
    smoke.className='bday-smoke-el';
    smoke.style.cssText='position:absolute;top:-4px;left:50%;transform:translateX(-50%);'
      +'width:8px;height:24px;opacity:0;pointer-events:none;'
      +'background:radial-gradient(ellipse at bottom,rgba(200,200,200,.65) 0%,transparent 80%);border-radius:50%;';
    wrap.appendChild(flame);
    wrap.appendChild(body);
    wrap.appendChild(smoke);
    container.appendChild(wrap);
    // Étincelle dorée dans la zone au-dessus
    let sparkle=null;
    if(sparkleZone){
      sparkle=document.createElement('div');
      const sz=1.5+Math.random()*2.5;
      const pct=((i+0.5)/19*100).toFixed(1);
      sparkle.style.cssText='position:absolute;width:'+sz+'px;height:'+sz+'px;background:#ffd700;border-radius:50%;'
        +'left:'+pct+'%;top:'+(8+Math.random()*72)+'%;pointer-events:none;'
        +'animation:bday-sparkle '+(0.4+Math.random()*.7)+'s '+(Math.random()*.5)+'s ease-in-out infinite;';
      sparkleZone.appendChild(sparkle);
    }
    _bdayCandles.push({wrap,flame,smoke,sparkle,lit:true});
  }
}

// Détection du passage du doigt sur les bougies
function _bdayTouch(e){
  e.preventDefault();
  const touches=e.changedTouches||e.touches;
  for(let i=0;i<touches.length;i++){
    const t=touches[i];
    let el=document.elementFromPoint(t.clientX,t.clientY);
    // Remonter jusqu'au conteneur .bday-candle
    while(el&&!el.classList.contains('bday-candle'))el=el.parentElement;
    if(!el||!el.classList.contains('bday-candle'))continue;
    const idx=parseInt(el.dataset.idx);
    if(isNaN(idx)||idx<0||idx>=_bdayCandles.length||!_bdayCandles[idx].lit)continue;
    _blowCandle(idx);
  }
}

function _blowCandle(idx){
  const c=_bdayCandles[idx];
  if(!c||!c.lit)return;
  c.lit=false;
  c.flame.style.display='none';
  if(c.sparkle)c.sparkle.style.display='none';
  c.smoke.style.opacity='1';
  c.smoke.style.animation='bday-smoke 1.4s ease-out forwards';
  _bdayCandlesLeft--;
  if(navigator.vibrate)navigator.vibrate(18);
  const n=document.getElementById('bday-n');
  if(n)n.textContent=_bdayCandlesLeft;
  if(_bdayCandlesLeft===0){
    const instr=document.getElementById('bday-instr-txt');
    if(instr)instr.textContent='✨ Bravo ! Toutes soufflées !';
    const nb=document.getElementById('bday-n');if(nb)nb.style.display='none';
    const wrap=document.getElementById('bday-instr-wrap');if(wrap)wrap.style.color='#7bed9f';
    setTimeout(()=>{
      const btn=document.getElementById('bday-btn');
      if(!btn)return;
      btn.disabled=false;
      btn.style.cssText='width:100%;max-width:270px;padding:16px 20px;border:none;border-radius:50px;'
        +'background:linear-gradient(135deg,#FF2D55,#ff6b8a);color:#fff;font-size:15px;font-weight:800;'
        +'cursor:pointer;font-family:system-ui,sans-serif;touch-action:manipulation;letter-spacing:.02em;'
        +'box-shadow:0 6px 24px rgba(255,45,85,.4);animation:bday-btn-pop .5s cubic-bezier(.25,.46,.45,.94);'
        +'-webkit-tap-highlight-color:transparent;';
      btn.textContent='✨ Bravo ! Entrer dans l\'appli';
    },700);
  }
}

// _premiumPending : initialisé sur window dans <head> de index.html — accessible depuis coach.js sans TDZ
window._premiumPending=!!S.email;
// Ping silencieux — fire-and-forget (no-cors peut bloquer sur iOS Safari PWA)
/* ════════════════════════════════════════════════════════════════════════════════════════
   🪪 S1 — BOOTSTRAP SILENCIEUX *AVEC PREUVE* (16/09/2026)

   ⛔⛔ CE N'EST PAS L'OPTION C. Michel a interdit « e-mail seul → jeton », et ce n'est pas ce
   qui se passe ici : on ne demande un jeton QUE si l'appareil détient déjà une preuve réelle,
   à savoir le **code perso** que la personne a posé. Sans code, aucun jeton n'est demandé —
   il faudra passer par la vérification e-mail, qui est la seule autre preuve.

   POURQUOI C'EST NÉCESSAIRE. Le Worker refuse désormais les appels IA sans jeton. Sans ce
   rattrapage, quelqu'un qui a déjà protégé son compte verrait Milo se fermer alors qu'il
   possède la preuve dans sa poche — on lui demanderait un geste pour rien.

   ⚠️ NE BLOQUE JAMAIS LE DÉMARRAGE (règle d'or #4) : lancé sans `await`, toute erreur est
   avalée, et l'application s'ouvre exactement comme avant. */
async function _ftBootstrapJeton(){
  try{
    if(_ftToken()) return;                       // déjà un jeton sur cet appareil
    if(!S.url||!S.email||!_authCode()) return;   // aucune preuve disponible : on ne demande rien
    const _compte=S.email;   // AUTH-CLOUD-CLOSURE-01 : le jeton n'est rangé que si le compte est encore celui de la DEMANDE
    const r=await fetch(S.url,{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'issueTokenByCode',email:_compte,authCode:_authCode(),
                           appareil:(navigator.platform||'appareil').slice(0,24)})});
    const d=await r.json();
    if(d&&d.status==='ok'&&d.token&&S.email===_compte) _setFtToken(d.token);   // compte changé pendant la requête → jeton ignoré (il n'est pas le sien)
  }catch(e){ /* silencieux : l'absence de jeton se verra à l'usage, pas au démarrage */ }
}

(async function autoConnect(){
  if(!S.url)return;
  try{ _ftBootstrapJeton(); }catch(e){}
  // Ping non-bloquant : n'attend pas la réponse pour continuer
  fetch(S.url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'test'})})
    .then(()=>{if(!S.connected){S.connected=true;persist();updatePill();}})
    .catch(()=>{});
  // Vérif premium + sync au démarrage — timeout 3s pour ne pas bloquer sur réseau faible
  if(S.email){
    try{
      const _ctrl=new AbortController();
      const _tId=setTimeout(()=>_ctrl.abort(),3000);
      const r2=await fetch(S.url,{method:'POST',redirect:'follow',signal:_ctrl.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'loadProfile',email:S.email,authCode:_authCode()})});
      clearTimeout(_tId);
      const d2=await r2.json();
      console.log('[FT premium check]',{email:S.email,status:d2.status,premium:d2.premium,expiry:d2.premiumExpiry});
      if(d2.status==='ok'||d2.status==='not_found'){
        /* ⭐ ft-v1091 — LA GUÉRISON, ET ELLE EST AUSSI IMPORTANTE QUE L'ALERTE.
           Le serveur vient d'accepter : il n'y a plus aucun refus à afficher. Sans
           cette ligne, `ft4_auth_refus` — qui devient LU à partir d'aujourd'hui —
           resterait posé et le bandeau rouge deviendrait permanent chez quelqu'un
           dont tout remarche. *Rendre un drapeau visible oblige à écrire comment il
           s'éteint*, sinon on remplace un silence par un cri qui ne s'arrête plus. */
        try{ localStorage.removeItem('ft4_auth_refus'); }catch(e){}
        window._ftAuthRefusee=false;
        const wasPremium=S.premium;
        S.premium=(d2.premium===true)||(typeof _isClientPremium==='function'&&_isClientPremium());
        S.premiumExpiry=d2.premiumExpiry||'';
        if(d2.profile&&d2.profile.emailVerified)S.emailVerified=true; // confirmé côté cloud
        /* ⌚ LA BOÎTE DE RÉCEPTION DE LA MONTRE (ft-v880). Elle arrive avec le profil : aucun
           appel réseau en plus, donc aucun risque pour l'ouverture instantanée (règle d'or #4).
           ⚠️ ON ÉCRASE LA LOCALE SANS ÉTAT D'ÂME, et c'est volontaire : le serveur est la SEULE
           source de cette donnée (c'est le téléphone qui l'y dépose, jamais l'app). Un local plus
           récent n'existe pas — contrairement aux séances, où l'inverse serait une perte. */
        if(Array.isArray(d2.healthInbox)) S.healthInbox=d2.healthInbox;
        if(Array.isArray(d2.healthDaily)) S.healthDaily=d2.healthDaily;
        /* 🙈 NV2-FIAB (24/10) — UN « ✕ » OU UNE REMISE À ZÉRO FAITS SUR UN AUTRE APPAREIL ARRIVENT ICI, avec le profil déjà chargé
           (aucun appel en plus, règle d'or #4). Ils ne font que MASQUER : on ajoute des dates de départ (le plus tard gagne), puis
           les favoris qui en datent d'avant sortent — rien n'est jamais ajouté ni démasqué par ce chemin. */
        try{ const _m=d2.profile&&d2.profile.hiddenFoods;
          if(Array.isArray(_m)&&_m.length){ S.hiddenFoods=_nutMasquesFusion(S.hiddenFoods,_m); S.savedFoods=_nutFavorisVivants(S.savedFoods,S.hiddenFoods,_n2Cle); } }catch(e){}
        /* 🗑️ NUT-SYNC-01 — UNE SUPPRESSION FAITE SUR UN AUTRE APPAREIL ARRIVE ICI, avec le profil déjà chargé (aucun appel en plus, règle d'or #4) : le registre s'ADDITIONNE au nôtre
           (union, jamais un retrait), puis les lignes concernées quittent le journal local. La suppression gagne sur toute version de la ligne. */
        try{ const _s=d2.profile&&d2.profile.foodSupprimes;
          if(Array.isArray(_s)&&_s.length){ S.foodSupprimes=_foodSupprimesFusion(S.foodSupprimes,_s,true); _foodAppliquerSuppressions(); } }catch(e){}   // venues du COMPTE : déjà confirmées
        persist();
        /* NUT-SYNC-01 FINAL — la REPRISE des suppressions pas encore confirmées ne demande aucun code ici : le `persist()` qui suit déclenche déjà la synchronisation différée (`_cloudSyncDebounced`, fin de
           `persist()`), et c'est elle qui les renvoie. Une ligne qui l'aurait redoublée a été retirée : une mutation (K43) a prouvé qu'elle ne servait à rien. Le témoin E12 (réseau coupé : le serveur n'a jamais reçu la suppression) garde le comportement. */
        try{if(typeof _renderEmailVerifyCard==='function')_renderEmailVerifyCard();}catch(e){}
        window._premiumPending=false;
        updateCoachHeader();
        if(S.premium&&!wasPremium){
          toast('🎉 Accès Premium activé !','success');
          const wall=document.getElementById('coach-wall');
          if(wall)wall.style.display='none';
        }
        // Mur différé : si non-premium confirmé et quota dépassé, afficher maintenant
        if(!S.premium&&(S.coachFree||0)>=COACH_FREE_LIMIT){
          if(typeof showPremiumWall==='function')showPremiumWall();
        }
        console.log('[FT premium]',S.premium?'activé':'désactivé','(was:',wasPremium,')');
        // Auto-restauration silencieuse — local-first : ne pull que si local VRAIMENT vide
        // (sessions + prs + programmes tous à 0 → purge totale confirmée)
        const _localEmpty=(!S.sessions||S.sessions.length===0)&&(!S.prs||!Object.keys(S.prs).length)&&(!S.programmes||S.programmes.length===0);
        /* 🛡️ COOKIE-PROFILE-01 — LE COMPTE N'ÉTAIT QU'UN INDICE (cookie / IndexedDB) : c'est CETTE réponse qui tranche.
           · profil trouvé (même SANS séance — une femme en perte de gras avec 0 séance est un vrai profil) et rien en local
             → on le restaure, l'inscription est faite, la synchro redevient possible ;
           · « introuvable » explicite → l'indice ne vaut rien : on oublie l'email (gardé pour pré-remplir l'inscription)
             et l'inscription normale reprend — aucun profil par défaut n'est créé pour ce compte ;
           · des données locales SANS email + un compte trouvé → on ne tranche pas seul (deux personnes possibles) :
             l'attente reste, et rien ne part. */
        if(typeof _restauAttendue==='function'&&_restauAttendue()){
          if(d2.status==='ok'&&d2.profile&&_localEmpty){
            _applyRestoreData(d2);_restauResolue();
            try{localStorage.setItem('ft4_ob2','1');document.documentElement.classList.add('ob-done');const _ob=document.getElementById('onboarding');if(_ob)_ob.style.display='none';}catch(e){}
            try{if(typeof _wnPremiereArrivee==='function')_wnPremiereArrivee(false);}catch(e){}
            _saveEmailRedundant(S.email);
            toast('✅ Profil retrouvé','success');
            try{renderHome();}catch(e){}try{if(typeof renderSetup==='function')renderSetup();}catch(e){}
          }else if(d2.status==='not_found'){
            const _indice=S.email;
            S.email='';_oublierEmailLocal();   // cookie + IndexedDB + ft4_email (AUTH-CLOUD-CLOSURE-01 : IndexedDB n'était pas vidé)
            _restauResolue();
            try{['ob-email','ob-email-final'].forEach(id=>{const f=document.getElementById(id);if(f&&!f.value)f.value=_indice;});}catch(e){}
          }
        }else
        if(d2.status==='ok'&&d2.sessions&&d2.sessions.length>0&&_localEmpty){
          console.log('[FT auto-restore] local vide, cloud a',d2.sessions.length,'séances — restauration');
          _applyRestoreData(d2);_saveEmailRedundant(S.email);
          toast('✅ Données resynchronisées','success');
          try{renderHome();}catch(e){}try{if(typeof renderSetup==='function')renderSetup();}catch(e){}
        }
        // Réseau disponible → tenter la resynchro des séances en attente
        if(typeof _retrySheetQueue==='function')setTimeout(_retrySheetQueue,1500);
      }else if(d2.status==='error'&&d2.error==='auth'){
        // ⚠️ LE REFUS NE DOIT JAMAIS ÊTRE SILENCIEUX (ft-v788). Avant, ce cas tombait dans un
        // `else` vide : le serveur refusait, et l'app n'affichait RIEN. La synchro mourait sans
        // un mot — exactement la famille de pannes qu'on traque depuis le 27/07.
        // ⚠️ ET C'EST LE SEUL ENDROIT QUI PEUT LE VOIR : `_cloudSync` envoie en `no-cors`, donc
        // elle est AVEUGLE par construction et ne verra jamais un refus. Ce contrôle-ci tourne à
        // CHAQUE ouverture : c'est notre unique canari.
        window._premiumPending=false;
        window._ftAuthRefusee=true;
        window._ftAuthNeedsCode=!!d2.needsCode;
        try{ localStorage.setItem('ft4_auth_refus', d2.needsCode?'new':'1'); }catch(e){}
        // ⚠️ LE PREMIUM NE DOIT PAS TOMBER AVEC LA LECTURE (ft-v789) : le serveur ne répond plus,
        // donc on retombe sur la liste client — sinon quelqu'un de premium perdrait son accès
        // Coach juste parce qu'il n'a pas encore posé de code. On ne punit pas deux fois.
        try{ if(typeof _isClientPremium==='function'&&_isClientPremium()){ S.premium=true; persist(); } }catch(e){}
        try{ if(typeof checkPremiumExpiry==='function') checkPremiumExpiry(); }catch(e){}
        try{ if(typeof updateCoachHeader==='function') updateCoachHeader(); }catch(e){}
        // Local d'abord (règle d'or #3) : on ne touche à AUCUNE donnée locale, on prévient.
        // Deux cas RADICALEMENT différents, et les confondre serait absurde :
        //   · needsCode → le compte n'a AUCUN code : lui en réclamer un n'aurait aucun sens.
        //   · sinon     → un code existe, cet appareil ne l'a pas.
        const _msg = d2.blocked ? 'Trop d\'essais — réessaie demain.'
          : (d2.needsCode ? 'Protège ton compte pour réactiver la sauvegarde en ligne'
                          : 'Compte protégé : saisis ton code pour resynchroniser');
        try{ toast('🔒 '+_msg,'error'); }catch(e){}
        try{ if(typeof _renderAuthRefusCard==='function') _renderAuthRefusCard(); }catch(e){}
      }else{window._premiumPending=false;}
    }catch(e){
      console.warn('[FT premium check] échec réseau (timeout ou panne):',e.message);
      window._premiumPending=false;
      checkPremiumExpiry();
      // En cas d'erreur réseau : si l'état local dit non-premium et quota dépassé, afficher le mur
      if(!S.premium&&(S.coachFree||0)>=COACH_FREE_LIMIT){
        if(typeof showPremiumWall==='function')showPremiumWall();
      }
    }
  } else {
    window._premiumPending=false;
    checkPremiumExpiry();
  }
})();
// Fallback IDB — si localStorage ET cookie vidés mais IDB survit (iOS purge complète localstorage/cookie)
(async function _autoRestoreFromIDB(){
  if(window.__FT_CLONE__)return; // clone de test : jamais hériter de l'identité/données de la prod (cookie + IDB partagés par origine)
  if(S.email||(S.sessions&&S.sessions.length>0))return; // email dispo ou données intactes
  const email=await _getEmailFromIDB();
  if(!email){
    // Aucun email nulle part — montrer overlay reconnect si on sait qu'il y avait des données
    const hadData=document.cookie.includes('ft_had_data=1')||localStorage.getItem('ft4_had_data')==='1';
    if(hadData)setTimeout(_showReconnectOverlay,600);
    return;
  }
  console.log('[FT auto-restore] email récupéré depuis IDB:',email);
  if(typeof _restauPoser==='function')_restauPoser();   // COOKIE-PROFILE-01 : un indice, pas une preuve — rien n'écrit avant la réponse
  localStorage.setItem('ft4_email',email);S.email=email;
  const ok=await _silentCloudRestore(email);
  if(!ok){const hadData=document.cookie.includes('ft_had_data=1');if(hadData)_showReconnectOverlay();}
})();
document.addEventListener('pointerdown',function(e){
  const btn=e.target.closest('button');
  if(!btn||btn.disabled)return;
  const r=btn.getBoundingClientRect();
  const w=document.createElement('span');
  w.className='btn-ripple';
  w.style.left=(e.clientX-r.left)+'px';
  w.style.top=(e.clientY-r.top)+'px';
  btn.appendChild(w);
  setTimeout(()=>w.remove(),520);
});

// ─── ORIENTATION ─────────────────────────────────────────────
if(screen.orientation&&screen.orientation.lock){screen.orientation.lock('portrait').catch(()=>{});}

// ─── GESTIONNAIRE D'ERREURS GLOBAL ───────────────────────────
// ⚠️ On ENREGISTRE les erreurs, on ne se contente pas de les signaler.
// Sans ça, une erreur qui n'arrive que sur le téléphone de quelqu'un est
// impossible à diagnostiquer : le bandeau rouge dit qu'il y a un problème,
// jamais lequel. Les 8 dernières sont lisibles dans Profil → Admin.
function _logErr(o){
  try{
    const l=JSON.parse(localStorage.getItem('ft4_errlog')||'[]');
    // heure LOCALE (ft-v655) : une erreur horodatée à l'heure de Greenwich est illisible
    const _d=new Date(); const _t=new Date(_d.getTime()-_d.getTimezoneOffset()*6e4).toISOString().slice(0,19).replace('T',' ');
    l.unshift(Object.assign({t:_t},o));
    localStorage.setItem('ft4_errlog', JSON.stringify(l.slice(0,8)));
  }catch(e){}
}
window.addEventListener('error',e=>{
  // Ignore les erreurs d'assets externes (images, scripts tiers)
  if(e.filename&&!e.filename.includes(location.hostname))return;
  console.error('[FT] Erreur JS non rattrapée:',e.message,'@',e.filename,e.lineno);
  _logErr({m:String(e.message||'?').slice(0,180),
           f:String(e.filename||'').split('/').pop().slice(0,40), l:e.lineno||0});
  if(typeof toast==='function')toast('Erreur — si l\'appli ne répond plus, rechargez la page','error');
});
window.addEventListener('unhandledrejection',e=>{
  console.error('[FT] Promise rejetée:',e.reason);
  _logErr({m:'[promesse] '+String((e.reason&&e.reason.message)||e.reason||'?').slice(0,180),f:'',l:0});
});
// Affiche le journal dans l'onglet Admin (Profil → 🔧 Admin)
function renderErrLog(){
  const b=document.getElementById('admin-errlog'); if(!b)return;
  let l=[]; try{ l=JSON.parse(localStorage.getItem('ft4_errlog')||'[]'); }catch(e){}
  b.innerHTML = l.length
    ? l.map(x=>'<div style="padding:6px 0;border-bottom:1px solid var(--sep);">'
        +'<span style="color:var(--t3);">'+x.t+'</span><br>'
        +'<span style="color:var(--red);">'+String(x.m).replace(/</g,'&lt;')+'</span>'
        +(x.f?'<br><span style="color:var(--t3);">'+x.f+':'+x.l+'</span>':'')+'</div>').join('')
    : '<span style="color:var(--t3);">Aucune erreur enregistrée ✅</span>';
}
function clearErrLog(){ try{localStorage.removeItem('ft4_errlog');}catch(e){} renderErrLog();
  if(typeof toast==='function')toast('Journal vidé','info'); }

// ─── SERVICE WORKER ──────────────────────────────────────────
// Ne jamais recharger l'appli en pleine séance (perte de saisie / interruption d'un superset).
// Si une séance est en cours, on reporte le rechargement — persist() (state.js) le déclenchera
// dès que S.wkt redevient vide (fin de séance ou annulation).
window._swReloadPending=false;
window._majVersion=null;   // la version PLUS RÉCENTE que le code qui tourne, quand un service worker neuf l'a installée (null = rien de neuf à dire) — voir `_majLireVersion`
window._majFerme=null;     // la version pour laquelle la personne a dit « Plus tard » : EN MÉMOIRE SEULEMENT, aucun stockage (un redémarrage repart de zéro, et c'est voulu)
/* 🛑 UNE MISE À JOUR NE COUPE JAMAIS QUELQU'UN EN PLEIN TRAVAIL (15/08/2026)
   Michel, en rentrant de la salle : *« putain la mise à jour s'est faite au moment où j'ai terminé
   ma séance, donc j'ai pas vu mon récapitulatif »*.
   LA CAUSE : le garde-fou existait — « ne jamais recharger EN PLEINE SÉANCE » — et il se relâchait
   à la milliseconde exacte où `S.wkt` se vide. Or `finishWorkout()` vide la séance **puis** ouvre
   le récapitulatif : records battus, volume, durée, calories, la question du ressenti, et le
   débrief de Milo qui arrive quelques secondes plus tard. Le `persist()` de la fin de séance
   déclenchait donc le rechargement **pile sur cet écran-là**.
   ⚠️ *La séance ne se termine pas quand la donnée est écrite : elle se termine quand la personne
   a vu ce qu'elle a fait.* Le garde-fou protégeait la SAISIE et pas la RESTITUTION — R4, encore.
   ⚠️ Et le même défaut existait ailleurs, en silence : sans séance en cours, `_reloadForUpdate`
   rechargeait **tout de suite**, où qu'on soit — en pleine conversation avec Milo, au milieu d'un
   graphique, dans un formulaire de profil.
   LA RÈGLE, une seule et vérifiable : **on n'applique la mise à jour que sur l'ACCUEIL**, sans
   séance en cours et sans récapitulatif ouvert. L'accueil est le seul endroit où l'on n'est en
   train de rien faire. Le reste du temps elle attend — le nouveau Service Worker est déjà
   installé, rien n'est perdu, et elle s'applique dès le retour à l'accueil ou à la prochaine
   ouverture de l'app. */
/* ⚠️⚠️ « SÉANCE EN COURS » NE SE MESURE PLUS AU NOMBRE D'EXERCICES (18/08/2026).
   Michel : *« faut éviter de faire une mise à jour quand je suis en séance, ça me nique mon bilan
   de fin de séance »* — la 2ᵉ fois qu'il le dit (la 1ʳᵉ, le 15/08, a créé ce garde-fou).
   LE TROU : la condition lisait `S.wkt.exs.length`. Une séance **commencée mais sans exercice
   encore saisi** — typiquement 20 min de vélo AVANT la musculation, exactement sa séance de ce
   matin — ne comptait donc pas comme une séance. Le seul rempart restant était « on n'applique
   que sur l'Accueil » : un aller-retour par l'accueil pendant le cardio, et la mise à jour
   tombait au milieu.
   👉 On lit maintenant `_seanceOuverte()` (log.js), la MÊME définition que le verrou d'écran —
   démarrée, ou avec des exercices, ou avec un cardio noté. Et **pause comprise** : une séance en
   pause n'est pas une séance finie. */
/* 🔄 MAJV (15/11/2026) — la PERSONNE demande la mise à jour (« Mettre à jour », ex « Redémarrer maintenant »). L'ÉCRAN affiché n'est plus un obstacle (c'est elle qui a choisi le moment ; lot M, 17/11 : le paramètre
   `ecranLibre` n'existe plus, la décision ne lit plus l'écran). Tout le reste tient pour elle aussi — jamais
   pendant une séance (pause comprise), une fin de séance, un récapitulatif, un banc payant : *la demande explicite n'ouvre aucune de ces portes*.
   Le même appel, `_majPeutSAppliquer()`, dit si l'avis a le droit de s'afficher (R2 : une seule décision). */
/* 🔒 D-170 (16/11/2026, Michel) — AUCUN REDÉMARRAGE PENDANT : la séance · son enregistrement · la GÉNÉRATION du briefing de Milo · sa CONSULTATION.
   Ordre voulu : terminer → enregistrer → générer et montrer le briefing → la personne le lit et le FERMER → alors seulement la mise à jour SE PROPOSE (bandeau sur tous les écrans ;
   lot M, 17/11/2026 : l'application automatique sur l'Accueil est supprimée, la mise à jour ne part que du choix « Mettre à jour »). ⛔ Toutes les raisons d'attendre vivent dans `_majPeutSAppliquer` (R2) :
   `_reloadForUpdate`, `controllerchange`, `persist()` et le retour à l'Accueil ne font que MONTRER le bandeau ; « Mettre à jour » passe par `_appliquerMaj`, le SEUL `location.reload` de la mise à jour.
   ⚠️ Un verrou qui ne se lève pas est PIRE que pas de verrou (il éteindrait toutes les mises à jour en silence) : chacun se lève à la FIN de son opération — réponse, échec, exception.
   ⛔⛔ CE LOT M (16/11/2026, contre-expertise U02 / U06 / U07) : IL NE SE LÈVE JAMAIS « AU BOUT D'UN DÉLAI ». Le « dernier filet » de 120 s qui existait ici levait le verrou d'une opération
   ENCORE ACTIVE (une fin de séance dont la réponse du serveur ne finit pas de venir, une analyse encore en vol) et la page se rechargeait par-dessus : récapitulatif perdu, requête annulée.
   Ce qui garantit qu'aucun verrou ne reste posé pour toujours, c'est que chaque opération qu'il protège SE TERMINE : leurs attentes réseau sont BORNÉES de bout en bout, corps de la réponse
   compris (`_fetchBorne`, tracking.js : annulation réelle de la requête + abandon de l'attente) ; leur issue est dite (toast / « Réessayer ») et la séance reste enregistrée en local. */
function _majPeutSAppliquer(){
  if(!window._swReloadPending) return false;
  if(typeof _seanceOuverte==='function' ? _seanceOuverte()
     : (S.wkt&&S.wkt.exs&&S.wkt.exs.length)) return false;             // séance non terminée
  /* ⛔⛔ ft-v1184 — LA FIN DE SÉANCE EST UNE FENÊTRE, PAS UN INSTANT. C'est MICHEL qui a trouvé
     la cause : *« il n'y a pas de mise à jour pendant une séance mais dès qu'on fait terminé la
     mise à jour se fait et donc on ne voit pas le débrief »*.
     ⭐⭐ REPRODUIT — au moment où le rechargement part, les trois gardes ci-dessous tombent EN
     MÊME TEMPS : `écran=home · séance ouverte=false · récap ouvert=false`. Parce que
     `finishWorkout` vide `S.wkt`, fait `goScreen('home')` (« évite le double-tap sur DOM stale »),
     puis **attend `syncSheets` pendant plusieurs SECONDES**, et n'ouvre l'écran de fin qu'après.
     👉 ***Le garde `ov-session-end` juste en dessous arrive trop tard : il protège une fenêtre qui
     n'est pas encore ouverte*** — et chaque `persist()` de cette zone rappelle `_appliquerMaj()`.
     ⚠️ Le commentaire du haut de ce bloc disait DÉJÀ la règle juste — *« la séance ne se termine
     pas quand la donnée est écrite : elle se termine quand la personne a vu ce qu'elle a fait »* —
     mais le code ne la tenait que sur une partie du chemin. *Le commentaire dit vrai, le code ne
     le fait pas* (`BUGS.md` §54).
     ⭐ R13 — ON N'INVENTE PAS DE VERROU : `_finishing` (log.js) existe, il est posé au tout début
     de `finishWorkout` et **levé sur ses 5 sorties**, y compris les trois refus (pas de séance,
     pas d'exercice, pas de série validée). Il manquait **un lecteur**, pas un mécanisme.
     ⛔ Et `typeof` est indispensable : `_finishing` vit dans un AUTRE fichier, chargé après. */
  if(typeof _finishing!=='undefined' && _finishing) return false;      // fin de séance en cours — levé par la FIN de `finishWorkout` (`finally`), jamais par l'écoulement d'un délai (lot M)
  const ov=document.getElementById('ov-session-end');
  if(ov&&ov.classList.contains('open')) return false;                  // récapitulatif à l'écran
  /* D-170 : le briefing de Milo en cours de GÉNÉRATION (même quand la personne a déjà quitté le récapitulatif : un rechargement annulerait la requête), sa
     CONSULTATION depuis Progrès, et les bilans de semaine / de mois qui s'ouvrent tout seuls (ils sont déjà marqués « annoncés » : refermés par un rechargement, ils ne reviennent pas). */
  if(typeof _dbfAnalyseVive==='function' && _dbfAnalyseVive()) return false;
  if(['ov-debrief-milo','ov-week-summary','ov-month-summary'].some(id=>{ const o=document.getElementById(id); return !!(o&&o.classList.contains('open')); })) return false;
  /* ⛔⛔ LE BANC D'ESSAI EST LA SEULE CHOSE DE L'APP QUI COÛTE DE L'ARGENT (01/09/2026).
     Trouvé en vérifiant s'il était prudent de déployer pendant que Michel lançait une passe :
     l'écran Admin le protégeait par hasard (`_curScreen !== 'home'`), mais **une passe lancée
     depuis l'Accueil aurait été tuée par une mise à jour**, à mi-parcours et déjà facturée.
     *Un garde-fou qui protège par effet de bord ne protège pas : il se contente de ne pas
     avoir échoué encore.* */
  if(typeof _evRunning!=='undefined' && _evRunning) return false;      // passe payante en cours
  /* D-170 (lot M, 17/11/2026) : l'ÉCRAN affiché n'est plus une raison d'attendre — la mise à jour ne part plus toute seule, c'est la PERSONNE qui la demande, au moment qu'elle choisit. */
  return true;
}
/* ⛔⛔ D-170 (lot M, 17/11/2026, Michel) : AUCUN RECHARGEMENT AUTOMATIQUE, MÊME SUR L'ACCUEIL. `_appliquerMaj` n'est appelée QUE par `majRedemarrer` (le bouton « Mettre à jour » du bandeau) :
   l'arrivée d'une nouvelle version (`controllerchange`, `SW_UPDATED`), `persist()` et le retour à l'Accueil ne font plus que MONTRER / mettre à jour le bandeau (`_majRefresh`). C'est le SEUL rechargement de la mise à jour (la ligne ci-dessous). */
function _appliquerMaj(){
  if(!_majPeutSAppliquer()){ _majRefresh(); return false; }              // une opération est en cours : on le DIT (bandeau, toast), on ne recharge pas
  window._swReloadPending=false;
  try{localStorage.setItem('ft4_just_updated','1');}catch(e){} // → badge « Application mise à jour » au reboot
  window.location.reload();
  return true;
}
/* 🔄 UNE MISE À JOUR EN ATTENTE SE VOIT — ET ELLE NE S'IMPOSE JAMAIS (MAJV, lot E, 15/11/2026).
   LE TROU (mesuré par rejeu, voir `_setAppVersionEls`) : hors séance, une mise à jour reportée ne disait RIEN — le toast ci-dessous n'existe
   que pendant une séance. Michel, sur l'écran Séance ou Profil, ne pouvait pas savoir que l'ancien code tournait encore.
   LA RÈGLE (R24, informer sans bloquer) : un bandeau EN FLUX, comme celui du mode démo — il pousse le contenu, il ne le recouvre pas, il ne
   déplace pas le bouton central (la barre du bas est ancrée en bas, règle d'or #9 : mesuré, banc MAJV-F). Une SORTIE visible (« Plus tard »).
   · il n'existe que si une version PLUS RÉCENTE attend (`_majVersion`) ; la toute 1ʳᵉ installation n'est pas une mise à jour (rien de plus
     récent que le code qui tourne) ; il se tait pendant une séance, un récap, un banc payant (`_majPeutSAppliquer()`) ; lot M (D-170) : sur TOUS les écrans, l'Accueil compris, dès
     qu'elle est disponible ET sûre — et rien ne se recharge tout seul nulle part (le « s'applique toute seule sur l'Accueil » de ft-v1184 est SUPPRIMÉ, décision de Michel du 17/11/2026) ;
   · « Plus tard » ne vaut que pour CETTE version, en mémoire, SANS minuteur : aucune relance automatique. La proposition revient au prochain lancement, ou au retour à l'Accueil depuis un autre écran
     (`_majRepropose`) — sans recharger ; une version plus récente rouvre aussi l'avis (R15 : un seul chemin de fermeture, un seul marqueur) ;
   · « Mettre à jour » ENREGISTRE d'abord (`persist()`), puis recharge — et seulement si rien n'interdit : jamais de séance coupée. */
function _majRefresh(){
  try{
    const rt=document.getElementById('root'); if(!rt) return;
    if(!window._swReloadPending&&!rt.classList.contains('maj-on')) return;   // rien à dire, rien à éteindre : `persist()` passe ici à chaque enregistrement
    _setAppVersionEls();                                                  // l'étiquette : ce qui TOURNE ; ce qui attend, À PART (`.app-maj`)
    const voir=!!(window._swReloadPending&&window._majVersion)&&_majPeutSAppliquer()&&window._majFerme!==window._majVersion;
    rt.classList.toggle('maj-on',voir);
    const x=document.getElementById('maj-txt'); if(x&&voir)x.textContent='🔄 Mise à jour '+window._majVersion+' prête';
  }catch(e){}
}
// La version qui ATTEND : le cache que le service worker neuf a installé (l'ancien est supprimé à son activation). Rien de plus récent que le code → null.
function _majLireVersion(){
  try{
    if(!('caches' in window)) return;
    caches.keys().then(ks=>{
      window._majVersion=(ks||[]).filter(k=>k&&k.indexOf('ft-v')===0&&k!==APP_BUILD).pop()||null;
      _majRefresh();
    }).catch(()=>{});
  }catch(e){}
}
/* DEUX VERROUS, EXPRÈS : celui-ci dit POURQUOI (le toast — sans lui la personne appuie et ne sait pas pourquoi rien ne se passe) ; celui de `_appliquerMaj()` est le filet,
   parce qu'un rechargement ne se rattrape pas. Les retirer tous les deux est la mutation M33 du banc (`tools/mut_maj_version.py`). */
function majRedemarrer(){
  if(!window._swReloadPending) return false;                             // rien n'attend : rien à redémarrer (le bloc « on appuie sur tous les boutons » l'appelle à vide)
  if(!_majPeutSAppliquer()){
    if(typeof toast==='function') toast('Pas maintenant — la mise à jour se propose après ta séance ou ton enregistrement','info');
    _majRefresh(); return false;
  }
  try{persist();}catch(e){}                                              // on enregistre D'ABORD : le rechargement ne doit rien emporter
  return _appliquerMaj();
}
function majPlusTard(){
  window._majFerme=window._majVersion;
  _majRefresh();
}
// Retour à l'Accueil depuis un autre écran : « Plus tard » ne vaut plus, la proposition peut revenir (sans recharger, sans minuteur). Appelée par `_applyScreen` (screens.js).
function _majRepropose(){
  window._majFerme=null;
  _majRefresh();
}
function _reloadForUpdate(){
  window._swReloadPending=true;                      // D-170 : la nouvelle version est arrivée — on ne recharge RIEN ici, on la DIT
  _majLireVersion();                                 // cherche la version qui attend et montre le bandeau (`_majRefresh`) si rien ne l'interdit
  // Une opération en cours (séance, enregistrement, briefing…) : le bandeau se tait, le toast dit quand elle sera proposée. Même décision que partout (R2).
  if(!_majPeutSAppliquer()&&typeof toast==='function')
    toast('Mise à jour disponible — elle te sera proposée après ta séance ou ton enregistrement','info');
}
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    // updateViaCache:'none' → le navigateur NE met JAMAIS le fichier sw.js en cache HTTP
    // pour les vérifs de mise à jour. Corrige le bug iOS « app collée à l'ancienne version »
    // (GitHub Pages cachait sw.js ~10 min → les updates n'étaient pas détectées tout de suite).
    // ⚠️ CHAQUE appel doit avaler son échec. Une vérification de mise à jour qui n'aboutit pas
    // (réseau faible, 4G dans le métro, Pages momentanément indisponible) n'est PAS une erreur :
    // c'est le fonctionnement normal d'une app local-first, qui continue depuis son cache
    // (règle d'or #4). Sans `catch`, la promesse rejetée remontait dans `unhandledrejection`
    // et s'écrivait dans le journal d'erreurs de l'Admin.
    // Constaté le 04/08 sur la capture de Michel : « Script …/sw.js load failed » répété à
    // 14:22, 15:08, et la veille à 18:06 — soit le rythme des re-vérifications (5 min + retour
    // sur l'app + retour réseau). ⚠️ LE VRAI DÉGÂT N'EST PAS L'ERREUR, C'EST LE BRUIT :
    // un journal de diagnostic rempli d'événements attendus rend les vraies pannes invisibles.
    const _swMaj=reg=>{ try{ const p=reg.update(); if(p&&p.catch)p.catch(()=>{}); }catch(e){} };
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
      if(!reg)return; // garde-fou : certains contextes résolvent sans registration
      _swMaj(reg); // vérification immédiate au démarrage (PWA standalone inclus)
      setInterval(()=>_swMaj(reg), 5*60*1000); // re-vérif toutes les 5 min
      document.addEventListener('visibilitychange',()=>{
        if(document.visibilityState==='visible')_swMaj(reg);
      });
      window.addEventListener('online',()=>{
        _swMaj(reg); // vérifie si nouveau SW disponible
        // Retour réseau → retry des séances non synchronisées (délai 1s pour stabilisation)
        setTimeout(()=>{if(typeof _retrySheetQueue==='function')_retrySheetQueue();},1000);
      });
    }).catch(()=>{
      // L'enregistrement lui-même a échoué : l'app fonctionne quand même (elle est déjà en
      // cache, ou elle ira au réseau). On ne pollue pas le journal avec ça.
    });
    navigator.serviceWorker.addEventListener('controllerchange',_reloadForUpdate);
    navigator.serviceWorker.addEventListener('message',e=>{
      if(!e.data)return;
      if(e.data.type==='SW_UPDATED')_reloadForUpdate();
      else if(e.data.type==='PRECACHE_PROGRESS')_showInstallProgress(e.data.done,e.data.total);
      else if(e.data.type==='PRECACHE_DONE')_hideInstallProgress();
    });
    // Auto-réparation : si le cache a été vidé (bouton, vidage navigateur, ou iOS qui purge
    // tout seul sous pression mémoire), on redemande au SW de réinstaller les figurines.
    navigator.serviceWorker.ready.then(reg=>{
      if(reg&&reg.active)reg.active.postMessage({type:'ENSURE_PRECACHE'});
    }).catch(()=>{});
  });
}
// Demande au Service Worker de réinstaller tous les fichiers (figurines incluses)
function _reprecacheSW(){
  if(!('serviceWorker' in navigator))return;
  navigator.serviceWorker.ready.then(reg=>{
    const sw=reg.active||navigator.serviceWorker.controller;
    if(sw)sw.postMessage({type:'REPRECACHE'});
  }).catch(()=>{});
}
// Affiche la place occupée par l'appli sur le téléphone (dans « À propos »)
function _fillStorageInfo(){
  const el=document.getElementById('_about-storage');if(!el)return;
  if(navigator.storage&&navigator.storage.estimate){
    navigator.storage.estimate().then(est=>{
      const mb=(est.usage||0)/1048576;
      el.textContent=mb>=1?mb.toFixed(0)+' Mo':Math.max(1,Math.round((est.usage||0)/1024))+' Ko';
    }).catch(()=>{el.textContent='—';});
  } else { el.textContent='—'; }
}
// Vide le cache des fichiers de l'appli (PAS les données) puis réinstalle les figurines
function clearAppCache(){
  const go=async()=>{
    try{
      if('caches' in window){ const keys=await caches.keys(); await Promise.all(keys.map(k=>caches.delete(k))); }
    }catch(e){}
    // Relance la réinstallation → la barre de progression réapparaît via les messages SW
    _reprecacheSW();
    if(typeof toast==='function')toast('Cache vidé — réinstallation des figurines…','info');
    setTimeout(_fillStorageInfo,1500);
  };
  if(typeof showConfirm==='function'){
    showConfirm('Vider le cache ?','Ça libère de la place et réinstalle les figurines. Tes séances, records et réglages ne sont PAS touchés.',go,'Vider');
  } else go();
}
// Barre d'installation : se remplit pendant que le Service Worker met les fichiers en cache (1re visite / mise à jour)
function _showInstallProgress(done,total){
  if(!total)return;
  const pct=Math.max(1,Math.round(done/total*100));
  let el=document.getElementById('install-progress');
  if(!el){
    el=document.createElement('div');el.id='install-progress';
    el.innerHTML='<div class="ip-label">📦 Installation de l\'appli… <span id="ip-pct">0%</span></div><div class="ip-track"><div id="ip-bar" class="ip-bar"></div></div>';
    document.body.appendChild(el);
    requestAnimationFrame(()=>el.classList.add('show'));
  }
  const bar=document.getElementById('ip-bar');if(bar)bar.style.width=pct+'%';
  const p=document.getElementById('ip-pct');if(p)p.textContent=pct+'%';
}
function _hideInstallProgress(){
  const el=document.getElementById('install-progress');if(!el)return;
  const bar=document.getElementById('ip-bar');if(bar)bar.style.width='100%';
  const p=document.getElementById('ip-pct');if(p)p.textContent='100%';
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{if(el.parentNode)el.remove();},400);},600);
}

// ─── ⛔ `_positionFab()` RETIRÉ LE 11/08/2026 (décision de Michel) ──────────────────────
// Elle positionnait un bouton FLOTTANT `#fab-session` au-dessus de la barre, par rapport à
// `#nb-log`, avec 4 écouteurs (DOMContentLoaded, load, load+300 ms, resize).
// **Ce bouton n'existe plus** : il a été redessiné pour être DOCKÉ DANS la barre (voir le
// commentaire de `style.css` : « Bouton central « + » — docké DANS la barre (fini le flottant
// #fab-session) »). La fonction sortait donc immédiatement — elle ne faisait plus rien depuis
// ce redesign, tout comme les 4 écouteurs et l'appel `requestAnimationFrame` de `log.js`.
//
// ⚠️ CE QUI LA REMPLACE, et ce n'est pas rien : le bouton central reste le repère le plus
// sensible de l'écran Séance. La règle d'or #9 le protège toujours — mais **par la MESURE**
// (relever `getBoundingClientRect(#nb-log)` avant/après et exiger l'égalité), avec un témoin
// permanent dans les tests de parcours depuis ft-v825. Vérifié le 11/08 : le bouton est un
// enfant du `<nav>`, en `position:relative`, 3ᵉ de 6, immobile au défilement.
//
// 👉 SI LE BOUTON FLOTTANT REVENAIT UN JOUR, il faudrait réécrire ce positionnement — mais
// alors il faudrait surtout relire `docs/GALERES-ET-LECONS.md` : le flottant recouvrait les
// séries et gênait le swipe. C'est une « fausse bonne idée » documentée, pas un oubli.
window.addEventListener('load',()=>{try{if(typeof _initSheetHandles==='function')_initSheetHandles();}catch(e){}}); // poignée glissable sur les overlays de contenu (reco UX GPT, ft-v550)

