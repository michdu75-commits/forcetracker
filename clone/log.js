/* 🧪 CLONE DE TEST — garde posée par tools/clone_build.py : sans isolement VÉRIFIÉ, ce script ne démarre pas. */
if(!window.__FT_CLONE_ISOLE__){try{if(window.__FT_CLONE__){document.documentElement.innerHTML='<body style="font:16px system-ui,sans-serif;padding:24px;background:#111;color:#fff"><h3>Clone de test : isolation non garantie sur ce navigateur</h3><p>'+String(window.__FT_CLONE_ECHECS__||'')+'</p><p>Le clone ne démarre pas : tes vraies données ne sont pas touchées.</p></body>';}else{document.documentElement.innerHTML='';location.replace('../');}}catch(e){}throw new Error('clone : isolation absente');}
/*!
 * Force Tracker — © 2026 Michel (michdu75@gmail.com). Tous droits réservés.
 * Code propriétaire. Toute reproduction, copie, distribution ou réutilisation,
 * totale ou partielle, est INTERDITE sans autorisation écrite de l'auteur.
 * All Rights Reserved — unauthorized copying or reuse is prohibited.
 */
// ─── WORKOUT ─────────────────────────────────────────────────
let _wakeLock=null;
/* 🔆 L'ÉCRAN RESTE ALLUMÉ TANT QU'UNE SÉANCE TOURNE — PAS TANT QU'ON REGARDE L'ÉCRAN SÉANCE
   (18/08/2026). Michel, en pleine séance : *« l'écran s'éteint pendant la séance »*.
   ⚠️⚠️ LA CAUSE N'EST PAS LE VERROU, C'EST CE À QUOI IL ÉTAIT ATTACHÉ : `goScreen` le relâchait
   pour TOUT écran autre que `log`. Or pendant une séance on va justement ailleurs — parler à
   **Milo**, regarder ses records, noter une pesée. On revenait donc à un écran éteint au milieu
   d'un repos, exactement quand on a les mains occupées.
   👉 Le verrou appartient à l'ÉTAT « une séance est en cours », pas à l'écran affiché (R2 : une
   information, un propriétaire — et ici l'information est « je m'entraîne », pas « je regarde »).
   ⚠️ ET IL SE RELÂCHE QUAND LA SÉANCE EST EN PAUSE : une séance en pause n'est pas un
   entraînement, et laisser l'écran d'un téléphone allumé sans raison se paie en batterie. */
/* ⚠️⚠️ DEUX QUESTIONS VOISINES, ET IL NE FAUT PAS LES CONFONDRE (18/08/2026) :
     · `_seanceOuverte()` → « y a-t-il une séance NON TERMINÉE ? » — pause comprise. C'est ce
       qui doit retenir une **mise à jour** : une séance en pause est une séance qu'on n'a pas
       finie, et la recharger coûterait le récapitulatif de fin.
     · `_wktEnCours()`    → « est-ce que je m'entraîne LÀ, maintenant ? » — pause exclue. C'est
       ce qui doit tenir l'**écran allumé** : en pause, on n'a aucune raison de brûler la
       batterie.
   ⚠️ ET « OUVERTE » NE VEUT PAS DIRE « `S.wkt` EXISTE » : `renderLog()` crée un objet vide dès
   qu'on affiche l'écran Séance. Une vraie séance a démarré (`startTs`), porte des exercices, ou
   porte un cardio noté — c'est cette définition-là, et une seule, que tout le monde lit (R2). */
function _seanceOuverte(){
  if(typeof S==='undefined'||!S.wkt)return false;
  return !!(S.wkt.startTs || (S.wkt.exs&&S.wkt.exs.length) || _cardioNoteMin()>0);
}
function _wktEnCours(){
  return _seanceOuverte() && !S.wkt.pausedAt;          // en pause → ce n'est plus un entraînement
}
async function _acquireWakeLock(){
  if(!('wakeLock' in navigator))return;
  if(_wakeLock)return;                                 // déjà tenu : ne pas en empiler un 2ᵉ
  try{
    _wakeLock=await navigator.wakeLock.request('screen');
    /* ⚠️ LE SYSTÈME LE REPREND SANS PRÉVENIR (écran verrouillé, appli en arrière-plan) et il ne
       revient JAMAIS tout seul. Sans ce marqueur, `_wakeLock` resterait un objet mort et le
       garde ci-dessus empêcherait toute reprise — l'écran s'éteindrait pour de bon au 1ᵉʳ
       passage en arrière-plan. */
    _wakeLock.addEventListener('release',()=>{_wakeLock=null;});
  }catch(e){}
}
function _releaseWakeLock(){
  if(_wakeLock){try{_wakeLock.release();}catch(e){} _wakeLock=null;}
}
// Le seul point de décision : on tient l'écran si — et seulement si — une séance tourne,
// ou si on est en train de regarder l'écran Séance.
function _syncWakeLock(){
  if(_wktEnCours()||window._curScreen==='log') _acquireWakeLock();
  else _releaseWakeLock();
}

// ─── CHRONO DURÉE SÉANCE ─────────────────────────────────────
let _wktChronoIv=null;
// Temps écoulé réel (ms), en retirant le temps passé EN PAUSE.
// pausedTotal = pauses déjà cumulées ; pausedAt = timestamp de la pause en cours (ou null).
function _wktElapsedMs(){
  if(!S.wkt||!S.wkt.startTs)return 0;
  const paused=S.wkt.pausedTotal||0;
  const end=S.wkt.pausedAt||Date.now(); // en pause → on fige au moment de la pause
  return Math.max(0,end-S.wkt.startTs-paused);
}
function _isWktPaused(){return!!(S.wkt&&S.wkt.pausedAt);}
/* ⏰ DEPUIS COMBIEN DE TEMPS LA DERNIÈRE SÉRIE A-T-ELLE ÉTÉ VALIDÉE ? (14/08/2026)
   Michel : *« il faut faire penser à l'utilisateur qu'il arrête absolument sa séance à la
   fin »*. Une séance laissée ouverte ne fausse PAS la mesure — l'horloge s'arrête à la
   dernière série validée (ft-v835) et un témoin le fige. Mais elle gêne pour de vrai :
   le chrono tourne à l'écran, la séance suivante s'y ajoute, la synchro attend.
   ⚠️ On mesure depuis la DERNIÈRE SÉRIE, pas depuis le début : une séance de 2 h en cours
   n'est pas un oubli, une séance sans rien depuis 2 h en est un.
   Rend `null` quand on ne peut pas savoir (aucune série horodatée) — jamais un faux signal. */
function _wktInactifMin(){
  if(!S.wkt||!S.wkt.startTs)return null;
  let last=null;
  for(const ex of (S.wkt.exs||[]))
    for(const st of (ex.sets||[]))
      if(st&&st.done&&typeof st.at==='number'&&(last===null||st.at>last)) last=st.at;
  if(last===null)return null;
  return Math.floor((_wktElapsedMs()/1000-last)/60);
}
/* ⏱️ CE QUE LE CHRONO AFFICHE **AVANT** LA 1ʳᵉ SÉRIE (18/08/2026)
   Michel : *« je viens de commencer la séance mais la séance n'a pas commencé »* — il était sur
   son cardio d'avant, et l'écran lui montrait `0:00`, ce qui se lit comme une panne.
   ⚠️ ON NE FAIT PAS DÉMARRER LE CHRONO POUR AUTANT : la règle du 14/08 (il part à la 1ʳᵉ série
   validée) a corrigé la plus grosse erreur de durée du projet, et noter « 20 min » n'est pas la
   preuve qu'on vient de les faire — on peut le saisir avant comme après (R29 : on ne devine pas
   ce qu'on ne mesure pas). On AFFICHE donc ce qui est déjà acquis, et le chrono prend le relais.
   Ces minutes-là sont bien comptées à l'arrivée, par `_dureeTotaleMin` (app.js). */
function _cardioNoteMin(){
  if(!S.wkt)return 0;
  return (+S.wkt.cardioAvant?.duration||0)+(+S.wkt.cardio?.duration||0);
}
/* 🧱 LOT 2 / F01 + F02 (27/09/2026) — « Y A-T-IL DÉJÀ DU TRAVAIL QU'UN REMPLACEMENT FERAIT PERDRE ? »
   UNE seule réponse, lue par les deux portes qui remplacent la séance en cours : la carte de
   Milo (`_startSessionFromMilo`) et le programme (`loadProg`/`loadProgDay`, via `_travailAPerdre`).
   Mesuré par l'écran sur master e1dcb91c : 20 min de cardio ou 10 min d'échauffement notés, puis
   « Oui, on démarre » ou « ▶ Charger » → effacés sans une question, en mémoire ET sur le disque.
   La porte de Milo regardait les EXERCICES, celle du programme les SÉRIES FAITES — aucune le cardio.
     'RIEN'        · ni exercice, ni cardio noté ;
     'PREPARATION' · des exercices, aucune série faite, aucun cardio noté ;
     'TRAVAIL'     · au moins une série faite, OU des minutes de cardio / d'échauffement notées.
   ⛔ Le cardio compte par ses MINUTES (`_cardioNoteMin`, déjà le propriétaire), jamais par la
   seule présence de l'objet : le bloc cardio crée `{duration:0}` dès qu'on touche un bouton de
   type ou d'intensité — ce n'est pas un travail, et le compter ferait poser une question pour rien.
   ⚖️ Ce que chaque porte fait d'un état reste SA décision : Milo questionne dès PREPARATION (il
   propose d'ajouter), le programme remplace une PREPARATION sans rien demander (ft-v1099, voulu). */
function _etatTravailWkt(){
  if(typeof S==='undefined'||!S.wkt) return 'RIEN';
  const exs=Array.isArray(S.wkt.exs)?S.wkt.exs:[];
  if(_cardioNoteMin()>0 || exs.some(e=>e&&(e.sets||[]).some(s=>s&&s.done))) return 'TRAVAIL';
  return exs.length?'PREPARATION':'RIEN';
}
/* 🏋️ UX SÉANCE (16/10/2026, décision ① de Michel) — « N / M séries » ET « IL RESTE N SÉRIES » COMPTENT LES SÉRIES
   DE TRAVAIL. ⛔ AUCUNE RÈGLE NOUVELLE : c'est celle que `toggleSet` emploie depuis le 25/08 pour dire qu'un exercice
   est fini (« il n'y reste aucune série de travail »), sortie ici dans UN propriétaire pour que l'en-tête de séance,
   la confirmation de fin et la carte « terminée » ne la recopient pas (R2).
   Un palier d'échauffement (`É`, ou l'ancien `W` qu'une vieille sauvegarde peut ramener) ne compte pas ; un échec
   (`X`) COMPTE — c'est une série faite pour de vrai.
   ⚠️ CE N'EST PAS `_serieDeTravail` (plus bas) : celle-là répond à « cette série a-t-elle une réserve à déclarer ? »
   et exclut donc aussi `X`. Deux questions, deux propriétaires — les fusionner changerait l'une des deux. */
function _estPalierEch(s){ return !!(s && (s.type==='É' || s.type==='W')); }
function _bilanTravailEx(ex){
  let total=0, faites=0;
  for(const s of ((ex&&ex.sets)||[])){ if(!s||_estPalierEch(s)) continue; total++; if(s.done) faites++; }
  return {total, faites, restantes:total-faites};
}
function _bilanTravailWkt(){
  let total=0, faites=0;
  for(const ex of ((typeof S!=='undefined'&&S.wkt&&S.wkt.exs)||[])){ const b=_bilanTravailEx(ex); total+=b.total; faites+=b.faites; }
  return {total, faites, restantes:total-faites};
}
// « Exercice terminé » : plus aucune série de travail à faire, et au moins une faite (sans travail validé, rien ne
// dit qu'on en a fini — R29). Lu par `toggleSet` (avance au suivant) ET par la carte repliée (marque « terminé »).
function _exTermine(ex){ const b=_bilanTravailEx(ex); return b.restantes===0 && b.faites>0; }
/* 🧭 S2 (ft-v1269, 24/11/2026, arbitrages de Michel) — UN SEUL PROPRIÉTAIRE DE « OÙ VA-T-ON APRÈS CETTE SÉRIE ? », pour l'exercice ordinaire ET le superset.
   Avant : deux logiques qui ne se parlaient pas — l'exercice ordinaire armait une avance EN DIFFÉRÉ (`_restDoneCb`, posée après `startRest`, jamais relue :
   « + Série » ou une dévalidation pendant le repos ne l'annulait pas, mesuré le 24/11) et le superset choisissait son partenaire PAR POSITION, sans regarder ce qu'il
   lui restait (3+2 : A3 renvoyait sur B terminé, sans chrono ; 2+3 : B2 renvoyait sur A terminé ; aucune sortie du groupe). Maintenant : la règle est relue à CHAQUE
   validation, sur les séries RÉELLEMENT présentes, et le passage se fait AVANT le chronomètre — il n'y a donc plus de passage en différé à invalider.
   ⛔ « À FAIRE » = la définition de l'en-tête « N / M séries » et de « Terminer » (`_bilanTravailEx`, décision ① de Michel du 16/10) : un échauffement non validé ne
   bloque JAMAIS le passage, et en valider un n'en déclenche jamais (arbitrage du 24/11). Seules les séries de TRAVAIL — prévues ou ajoutées — décident.
   ⚠️ Un exercice qui n'aurait QUE des paliers (aucune série de travail) : ses lignes comptent, sinon il serait sauté sans jamais être fait.
   Rend { kind, idx } : 'meme' (on reste sur l'exercice : il reste du travail, ou il est seul à en avoir) · 'membre' (le partenaire à faire dans le superset, idx) ·
   'sortie' (le groupe ou l'exercice est terminé, idx = le prochain exercice À FAIRE, jamais en arrière — R29) · 'fin' (plus rien à faire : on ne termine JAMAIS la
   séance tout seule). Les groupes `drop` / `pyramid-*` restent EXACTEMENT comme avant (aucune sortie, voir le test B-S2NAV-NR-6/7/8). */
function _resteAFaireEx(ex){
  if(!ex||!Array.isArray(ex.sets)) return false;
  const b=_bilanTravailEx(ex);
  if(b.total>0) return b.restantes>0;
  return ex.sets.some(s=>s&&!s.done);
}
function _prochainMouvement(ei){
  const exs=(S.wkt&&S.wkt.exs)||[], ex=exs[ei];
  if(!ex) return {kind:'meme',idx:null};
  const apresCe=(debut)=>{ for(let k=debut;k<exs.length;k++) if(_resteAFaireEx(exs[k])) return {kind:'sortie',idx:k}; return {kind:'fin',idx:null}; };
  if(ex.group){
    if((ex.groupType||'super')!=='super') return {kind:'meme',idx:null};         // drop / pyramide : comportement d'avant, géré par l'ancien code
    const m=_ssMembers(ex.group).map(x=>x.i), pos=m.indexOf(ei);
    if(pos<0) return {kind:'meme',idx:null};
    for(let d=1;d<=m.length;d++){                                                // ordre circulaire, soi-même en dernier
      const k=m[(pos+d)%m.length];
      if(_resteAFaireEx(exs[k])) return k===ei?{kind:'meme',idx:ei}:{kind:'membre',idx:k};
    }
    return apresCe(Math.max.apply(null,m)+1);                                    // le groupe est terminé : après son dernier membre
  }
  return _exTermine(ex)?apresCe(ei+1):{kind:'meme',idx:ei};
}
function _fmtElapsed(){
  if(!S.wkt||!S.wkt.startTs){
    const c=_cardioNoteMin();
    return c>0 ? '🚴 '+c+' min' : '0:00';
  }
  const sec=Math.floor(_wktElapsedMs()/1000);
  const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;
  if(h>0)return h+':'+(m<10?'0':'')+m+':'+(s<10?'0':'')+s;
  return m+':'+(s<10?'0':'')+s;
}
function _startWktChrono(){
  if(_wktChronoIv)clearInterval(_wktChronoIv);
  if(_isWktPaused())return; // en pause : pas de tick (le chrono reste figé)
  _wktChronoIv=setInterval(()=>{
    const el=document.getElementById('wkt-chrono');
    if(!el){clearInterval(_wktChronoIv);_wktChronoIv=null;return;}
    el.textContent=_fmtElapsed();
  },1000);
}
function _stopWktChrono(){if(_wktChronoIv){clearInterval(_wktChronoIv);_wktChronoIv=null;}}
// Bouton Pause/Reprendre (affiché tant que la séance tourne, avec ou sans exos)
/* 🏋️ UX SÉANCE (16/10/2026, décision ② de Michel) — L'EN-TÊTE DE LA SÉANCE OUVERTE VIT DANS LA BARRE HAUTE.
   Pendant une séance, la barre de marque (logo, aide « ? », partage, Sheets) laisse la place à ce qui sert À LA
   SALLE : l'état (en cours / en pause), le chrono, « N / M séries » de TRAVAIL, le menu ⋯ et « Terminer ». Les
   autres écrans gardent la barre de marque (la règle CSS ne joue que sur `#root.on-log.seance-on`).
   ⛔ AUCUN ÉTAT NOUVEAU : tout se lit sur `S.wkt` par les propriétaires existants (`_seanceOuverte`,
   `_isWktPaused`, `_fmtElapsed`, `_bilanTravailWkt`, `_contenuFinSeance`). Le seul ajout est une CLASSE
   d'affichage (`#root.seance-on`), recalculée à chaque rendu — jamais stockée.
   ⭐ Et c'est ce même rendu qui tient le bouton central à jour (pastille + libellé, décision ⑤) : une séance
   ouverte = UNE vérité, lue à un seul endroit.
   R30 : l'ancien en-tête de l'écran (« Séance » + chrono + Pause ✕ Vider Changer) n'est pas perdu, il est RANGÉ :
   le chrono est ici, Pause / Vider / Abandonner / Programmes sont dans le menu ⋯ (`openWktMenu`), la reprise
   d'une pause est ici (bouton ▶). Chaque action garde son propriétaire. */
/* 🏷️ « SÉANCE PRÊTE » (décision M de Michel, 17/10/2026 — D-085). Un programme chargé dont aucune série n'est faite
   n'est pas « en cours » : on le DIT « prête ». ⛔ AFFICHAGE SEUL — `_seanceOuverte()` (la règle métier lue par
   l'Accueil, la Nutrition, la reprise et le point du « + ») ne change pas : une séance prête reste OUVERTE.
   Prête = ouverte, chrono pas encore parti (`startTs` se pose à la 1ʳᵉ série validée), rien à enregistrer (aucune
   série faite, aucun cardio noté) — les propriétaires existants répondent, rien n'est stocké. */
function _seancePrete(){
  if(!_seanceOuverte()||S.wkt.startTs) return false;
  const c=(typeof _contenuFinSeance==='function')?_contenuFinSeance():{fait:false,cardio:false};
  return !c.fait && !c.cardio && !(_cardioNoteMin()>0);
}
function _renderEnteteSeance(){
  const ouverte=_seanceOuverte();
  const root=document.getElementById('root'); if(root) root.classList.toggle('seance-on',ouverte);
  const nb=document.getElementById('nb-log'); if(nb) nb.setAttribute('aria-label',ouverte?'Revenir à ta séance':'Démarrer une séance');
  const el=document.getElementById('tb-seance'); if(!el) return;
  if(!ouverte){ el.innerHTML=''; return; }
  const p=_isWktPaused(), b=_bilanTravailWkt(), c=_contenuFinSeance(), exs=S.wkt.exs||[], pret=_seancePrete();
  const lbl=S.wkt.progLabel||((!exs.length&&_cardioNoteMin()>0)?'Cardio':'Séance libre');
  const esc=t=>String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // L'unité et le libellé sont dans LEUR élément : la traduction (translations.js) ne remplace qu'un texte EXACT.
  // ⚠️ Ce dictionnaire n'est chargé par AUCUNE page aujourd'hui (mesuré le 16/10 ; connu depuis 348556e1) : sans effet visible.
  const progres=b.total?(b.faites+' / '+b.total+' <span>'+(b.total>1?'séries':'série')+'</span>'):'';
  const ic=(d,f)=>'<svg viewBox="0 0 24 24" aria-hidden="true" '+(f?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"')+'>'+d+'</svg>';
  const segs=exs.map(ex=>{ const x=_bilanTravailEx(ex), pct=x.total?Math.round(x.faites/x.total*100):0;
    return '<i'+(_exTermine(ex)?' class="ok"':'')+'><b style="width:'+pct+'%"></b></i>'; }).join('');
  el.innerHTML='<div class="tbs-r'+(p?' tbs-pause':'')+(pret?' tbs-pret':'')+'">'
    +'<div class="tbs-meta"><b class="tbs-etat"><span class="tbs-live" aria-hidden="true"></span>'+(p?'Séance en pause':pret?'Séance prête':'Séance en cours')+'</b>'
    +(pret
      // prête : « Push · 0 / 7 séries » — pas de chrono (il n'est pas parti) ; l'élément reste là, caché, pour son propriétaire
      ?'<span class="tbs-l2"><span id="wkt-chrono" class="tbs-chrono" hidden>'+_fmtElapsed()+'</span><span>'+esc(lbl)+'</span>'+(progres?' · '+progres:'')+'</span></div>'
      :'<span class="tbs-l2"><span id="wkt-chrono" class="tbs-chrono">'+_fmtElapsed()+'</span>'+(progres?' · '+progres:'')+' · <span>'+esc(lbl)+'</span></span></div>')
    +(p?'<button id="wkt-pause-btn" class="tbs-btn tbs-rep" onclick="toggleWktPause()" aria-label="Reprendre la séance" title="Reprendre">'+ic('<path d="M7 4l13 8-13 8z"/>',1)+'</button>':'')
    +'<button class="tbs-btn" onclick="openWktMenu()" aria-label="Plus d\'actions sur la séance" aria-haspopup="dialog">'+ic('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',1)+'</button>'
    +((c.fait||c.cardio)?'<button class="tbs-fin" onclick="terminerSeance()">'+ic('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>')+'Terminer</button>':'')
    +'</div>'
    +(exs.length?'<div id="tbs-segs" class="tbs-segs" role="img" aria-label="Progression : '+b.faites+' série'+(b.faites>1?'s':'')+' de travail sur '+b.total+'">'+segs+'</div>':'');
}
/* ⌨️ CLAVIER OUVERT PENDANT LA SAISIE D'UNE SÉRIE (décision H de Michel, 17/10/2026 — D-085).
   Pendant qu'on tape des reps ou une charge, la barre du bas se MASQUE (elle revient à la fermeture du clavier) et la
   ligne en cours est ramenée au-dessus du clavier. ⛔ Affichage seul : une classe sur `#root` (`kbd-serie`), posée par le
   focus d'un champ de série de l'écran Séance et retirée quand plus aucun ne l'a — rien n'est stocké, aucune donnée ne
   change. ⚠️ Sur iOS le clavier ne rétrécit pas `innerHeight` : la hauteur visible se lit sur `visualViewport` (même
   règle que app.js). Le vrai clavier iPhone n'est pas reproductible ici : recette iPhone obligatoire. */
function _estChampSerie(el){ return !!(el&&el.classList&&el.classList.contains('sinp')&&el.closest&&el.closest('#s-log')); }
function _garderLigneVisible(el){
  try{
    const row=el.closest('.set-row')||el, scr=el.closest('.screen'); if(!scr) return;
    const vh=(window.visualViewport&&window.visualViewport.height)||window.innerHeight;
    const r=row.getBoundingClientRect(), bas=vh-16, tb=document.querySelector('#root.on-log.seance-on .topbar'), hr=tb?tb.getBoundingClientRect():null, haut=hr&&hr.height>0?hr.bottom+17:96;   // sous l'en-tête de séance, à son VRAI bas + 17 (la marge d'avant : 96 = 79 + 17) ; 96 si absent / masqué / hauteur 0 (E23 : la zone sûre l'agrandit sur iPhone)
    if(r.bottom>bas) scr.scrollTop+=r.bottom-bas;
    else if(r.top<haut) scr.scrollTop-=haut-r.top;
  }catch(e){}
}
function _clavierSerie(on,el){
  const root=document.getElementById('root'); if(!root) return;
  root.classList.toggle('kbd-serie',!!on);
  if(on&&el){ _garderLigneVisible(el); setTimeout(()=>{ if(document.activeElement===el) _garderLigneVisible(el); },320); }
}
document.addEventListener('focusin',e=>{ if(_estChampSerie(e.target)) _clavierSerie(true,e.target); });
document.addEventListener('focusout',e=>{
  if(!_estChampSerie(e.target)) return;
  // le focus passe souvent d'un champ au suivant (reps → kg) : on attend de savoir où il va avant de rendre la barre
  setTimeout(()=>{ if(!_estChampSerie(document.activeElement)) _clavierSerie(false); },60);
});
if(window.visualViewport) window.visualViewport.addEventListener('resize',()=>{
  const a=document.activeElement; if(_estChampSerie(a)) _garderLigneVisible(a);
});
// Rafraîchit l'en-tête après une pause / une reprise (le chrono, l'état et le bouton ▶ vivent au même endroit).
function _syncWktPauseUI(){ _renderEnteteSeance(); }
// Met la séance en pause ou la reprend — fige/relance le chrono de durée.
// Le temps en pause n'est PAS compté dans la durée finale de la séance.
function toggleWktPause(){
  if(!S.wkt||!S.wkt.startTs)return;
  if(_isWktPaused()){
    // Reprendre : cumule la pause qui vient de se terminer
    S.wkt.pausedTotal=(S.wkt.pausedTotal||0)+(Date.now()-S.wkt.pausedAt);
    S.wkt.pausedAt=null;
    persist();
  _startWktChrono();
    _syncWktPauseUI();
    _syncWakeLock();                 // on reprend l'entraînement → on retient l'écran
    toast('Séance reprise','info');
  }else{
    // Pause : fige le chrono + coupe un éventuel repos en cours
    S.wkt.pausedAt=Date.now();
    _stopWktChrono();
    if(typeof stopRest==='function')stopRest();
    persist();
    _syncWktPauseUI();
    _syncWakeLock();                 // en pause, on n'a plus de raison de tenir l'écran allumé
    toast('Séance en pause ⏸','info');
  }
}

// Ré-acquérir + resync des deux chronos au retour au premier plan
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  _syncWakeLock();   // le système reprend TOUJOURS le verrou en arrière-plan : on le redemande ici
  if(window._curScreen==='log'){
    // Wkt chrono : mise à jour immédiate (ne pas attendre le prochain tick)
    const chronoEl=document.getElementById('wkt-chrono');
    if(chronoEl)chronoEl.textContent=_fmtElapsed();
    _startWktChrono();
  }
  /* ⚠️ LE REPOS SE RESYNCHRONISE SUR TOUS LES ÉCRANS (15/08/2026) — ce contrôle était enfermé
     dans le `if` de l'écran Séance, alors que le décompte final, lui, est VOLONTAIREMENT plein
     écran et global (« le décompte manquait quand on discute avec Milo »). Donc revenir dans
     l'app depuis l'écran Coach ou Accueil ne rattrapait rien, et il fallait attendre le tick
     suivant — jusqu'à 250 ms de trop, mais surtout : c'est ce même chemin qui ouvre désormais
     le décompte quand les minuteurs ont été gelés. */
  if(restIv)_restTick();
});

/* ⏱️ LE CHRONO DÉMARRE À LA 1ʳᵉ SÉRIE VALIDÉE, PLUS À L'OUVERTURE (14/08/2026) ──────────
   Michel : *« quand on incorpore une séance il démarre déjà le chrono et ça c'est chiant ;
   pour moi le chrono devrait démarrer à partir du moment où il commence sa séance, c'est-à-dire
   à partir du moment où il a rentré sa première série »*.
   ⚠️ CE N'EST PAS UN CONFORT, C'EST LA PLUS GROSSE SOURCE D'ERREUR MESURÉE : `startTs` était posé
   à l'OUVERTURE de l'écran, donc il tournait pendant le chargement du programme, l'échauffement,
   la discussion. Croisé avec la Garmin (CALORIES-SOURCES.md §15.5), sa séance du 12/07 affichait
   **254 min pour 96 réelles**. La durée effective partait déjà de la 1ʳᵉ série ; c'est le chrono
   AFFICHÉ et `sess.duration` qui traînaient derrière. Les trois sont maintenant alignés (R1/R2).
   ⚠️ On ne CRÉE plus `startTs` ici — mais on le GARDE s'il existe déjà : une séance en cours au
   moment de la mise à jour ne doit pas voir son chrono repartir de zéro. */
/* ⛔⛔ 04/09/2026 — CE BOUTON EFFAÇAIT UN CARDIO NOTÉ, EN SILENCE.
   La condition lisait « pas d'exercices » et concluait « rien à garder ». Or une séance de
   cardio SEUL n'a **aucun** exercice : 45 min de tapis notées, un aller-retour par l'Accueil
   (où le bouton disait encore « Commencer une séance », faute de la même définition), un tap,
   et `S.wkt` repartait à neuf — **sans confirmation, sans message, sans trace**. Mesuré : le
   cardio disparaissait pour de bon. C'est la règle d'or #3 (zéro perte) prise à revers par un
   test de trois mots.
   👉 On lit `_seanceOuverte()`, qui est **déjà** le propriétaire unique de « y a-t-il une
   séance non terminée ? » (R2) et qui, lui, compte le cardio depuis le 02/08. */
function startWorkout(){
  const ouverte=(typeof _seanceOuverte==='function')?_seanceOuverte():!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length);
  if(!ouverte) S.wkt={date:today(),exs:[],startHour:new Date().getHours()};
  else if(!S.wkt.exs) S.wkt.exs=[];      // un brouillon cardio peut n'avoir jamais eu le tableau
  persist(); goScreen('log',document.getElementById('nb-log'));
  _syncWakeLock();
}
function _fmtWktDate(d){
  // UX SÉANCE (16/10) : le jour même, la puce de date dit « Aujourd'hui » (cible validée) ; sinon la date longue.
  if(d===today()) return 'Aujourd\'hui';
  const dt=new Date(d+'T12:00:00');
  return dt.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
}
/* 🏋️ UX SÉANCE (16/10/2026, cadrage validé par Michel) — AVANT LA SÉANCE : « Séance libre », puis « Programme »,
   puis le contexte du jour (récup + dernière séance, SECONDAIRE), puis les types de séance, et seulement ensuite le
   cardio et l'import. Les boutons sont dans la page (index.html, `#log-avant`) ; ce rendu ne remplit que ce qui
   dépend des données. ⛔ Rien d'inventé : la récup vient de `calcRecoveryScore`/`getRecoveryInfo` (Accueil), le nom
   de la dernière séance de `_calSessLabel` (calendrier), sa figurine de `_mscSVGmini(_mscScoresVus(…))` (Progrès). */
function _renderAvantSeance(){
  const esc=t=>String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const sub=document.getElementById('la-prog-sub');
  if(sub){ const pr=(S.programmes||[]).filter(p=>p&&p.name);
    sub.textContent=pr.length?(pr.length+' programme'+(pr.length>1?'s':'')+' · '+pr.slice(0,3).map(p=>p.name).join(', ')):'Crée ou importe ton programme'; }
  const ctx=document.getElementById('la-ctx'); if(!ctx) return;
  if(_seanceOuverte()){ ctx.innerHTML=''; return; }
  let html='';
  try{
    const der=_seancesTrain()[0]||null;            // la plus récente SÉANCE (sans les activités, `_estAutre`) : `_trierSeances` range S.sessions (state.js)
    let score=null, _sansS=false; try{ if(typeof calcRecoveryDetail==='function'){ const _d=calcRecoveryDetail(); score=_d.score; _sansS=!!_d.sansSommeil; } }catch(e){ score=null; }
    const info=(score!==null&&typeof getRecoveryInfo==='function')?getRecoveryInfo(score,_sansS):null;   // F19
    const parts=[];
    if(info) parts.push('<span class="la-recup" style="--c:'+info.color+'"><i></i>Récup '+score+' · '+esc(info.label)+'</span>');
    if(der&&der.date){
      const nom=(typeof _calSessLabel==='function')?_calSessLabel(der):(der.progLabel||'Séance');
      const quand=new Date(der.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
      parts.push('<span class="la-der">Dernière séance : <b>'+esc(nom)+'</b> · '+esc(quand)+'</span>');
    }
    let fig='';
    if(der&&typeof _mscSVGmini==='function'&&typeof _mscScores==='function'){
      try{ fig=_mscSVGmini(_mscScoresVus(der.exs||der.exercises||[])).replace('width:32px','width:28px'); }catch(e){ fig=''; }
    }
    if(parts.length) html='<div class="la-ctx">'+(fig?'<div class="la-fig" role="img" aria-label="Muscles travaillés à la dernière séance">'+fig+'</div>':'')
      +'<div class="la-ctx-t">'+parts.join('')+'</div></div>';
  }catch(e){ html=''; }
  ctx.innerHTML=html;
}
/* 🏁 UX SÉANCE (16/10/2026, cadrage validé — « Terminer intelligent ») — LA porte de fin de séance.
   Le « Terminer » de l'en-tête, le « 🏁 Terminer la séance » du bas et le « 🔄 Réessayer » après un stockage plein
   passent TOUS ici (un propriétaire, R2), et c'est toujours `finishWorkout()` qui enregistre — inchangé.
   ⭐ La question ne se pose que si elle a un sens : 0 série de TRAVAIL restante (échauffements sautés compris,
   décision ①) → on enregistre tout de suite ; sinon « Il reste N séries à faire · Terminer quand même ? ».
   ⛔ « Continuer la séance » ne touche à RIEN. Une séance de cardio seul n'a aucune série : elle s'enregistre. */
function terminerSeance(){
  if(!S.wkt) return;
  const n=_bilanTravailWkt().restantes;
  if(n<=0) return finishWorkout();
  showConfirm('Il reste '+n+' série'+(n>1?'s':'')+' à faire','Terminer quand même ?',()=>finishWorkout(),'Terminer quand même','Continuer la séance');
  document.getElementById('ov-confirm').classList.add('cf-seance');   // D-085 (décision B) : Terminer = Cobalt
}
/* ⋯ UX SÉANCE (16/10/2026, cadrage validé) — LE MENU DE LA SÉANCE. Il RANGE les actions rares qui encombraient
   l'écran ; chaque ligne appelle le propriétaire EXISTANT, rien n'est réécrit : pause → `toggleWktPause`, date →
   le champ `#s-date` (même étiquette qu'avant la séance), tout dérouler → `toggleExpandAll`, grouper →
   `toggleGroupMode`, programmes → `openProgModal`, aide → `showHelp`, vider → `clearAllEx`, abandonner →
   `clearWkt` (ces deux-là gardent leur propre confirmation). Les actions à risque sont séparées, en bas.
   ⛔ Fermer le menu n'a aucun effet de bord (pas de marqueur à poser) : le repli générique suffit (R15). */
function openWktMenu(){
  if(!_seanceOuverte()) return;
  let ov=document.getElementById('ov-wkt-menu');
  if(!ov){
    ov=document.createElement('div');ov.className='overlay';ov.id='ov-wkt-menu';
    ov.style.alignItems='flex-end';
    ov.onclick=e=>{if(e.target===ov)closeWktMenu();};
    document.body.appendChild(ov);
  }
  const exs=(S.wkt&&S.wkt.exs)||[], p=_isWktPaused();
  const ic=d=>'<span class="wm-ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg></span>';
  const ligne=(icone,titre,sous,action,cls)=>'<button class="wm-row'+(cls?' '+cls:'')+'" onclick="'+action+'">'+icone
    +'<span class="wm-t"><b>'+titre+'</b>'+(sous?'<small>'+sous+'</small>':'')+'</span></button>';
  const quand=_fmtWktDate(S.wkt.date||today());
  const min=S.wkt.startTs?Math.floor(_wktElapsedMs()/60000):null;
  const meta=[S.wkt.progLabel||'',quand,min!==null?min+' min':''].filter(Boolean).join(' · ');
  let g1='';
  if(S.wkt.startTs) g1+=ligne(ic(p?'<path d="M7 4l13 8-13 8z"/>':'<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'),
    p?'Reprendre la séance':'Mettre en pause', p?'Le chrono repart d\'où il s\'était arrêté':'Le chrono s\'arrête, rien n\'est perdu','closeWktMenu();toggleWktPause()');
  g1+='<label class="wm-row" for="s-date" onclick="closeWktMenu()">'+ic('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>')
    +'<span class="wm-t"><b>Date de la séance</b></span><span class="wm-v">'+quand+'</span></label>';
  /* ⏱️ Mission Séance du 24/10/2026 : le repos par défaut se change SANS quitter la séance — c'est la même préférence
     que Profil → « Repos défaut » (voir `choisirReposDefaut`), pas un réglage de plus. */
  g1+='<button class="wm-row" id="wm-repos" onclick="openWktMenuRepos()">'+ic('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9.5 2h5"/>')
    +'<span class="wm-t"><b>Repos par défaut</b><small>Le même réglage que dans ton Profil</small></span><span class="wm-v">'+_fmtRepos(reposDefaut())+'</span></button>';
  if(exs.length>=2){
    g1+=ligne(ic(S.expandAll?'<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>':'<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'),
      S.expandAll?'Un exercice à la fois':'Tout dérouler', S.expandAll?'Seul l\'exercice en cours reste ouvert':'Voir les séries de tous les exercices','closeWktMenu();toggleExpandAll()');
    g1+=ligne(ic('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),'Grouper des exercices','Superset ou circuit','closeWktMenu();toggleGroupMode()');
  }
  g1+=ligne(ic('<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/>'),
    'Programmes','Charger un programme, ou enregistrer celle-ci','closeWktMenu();openProgModal()');
  /* 📥 Brief « D-088 » (décision de Michel, 18/10) — IMPORTER UN HISTORIQUE PENDANT LA SÉANCE. L'ancien écran le permettait (la
     ligne « J'ai déjà un programme ou un historique » restait visible pendant la séance) ; D-085 l'a rangée dans l'écran d'avant
     séance seulement. ⛔ Même moteur, aucun second : `openImportHist`, la porte de l'ancien bouton. Les séances importées vont dans
     l'HISTORIQUE (`S.sessions`) — `finalImportHist` n'écrit ni `S.wkt` ni son brouillon (banc B-D088). Le programme garde sa porte
     (« Programmes » → « Importer un programme »). Icône « import » et non le calendrier de l'ancien bouton : « Date de la séance »
     le porte déjà dans ce menu. Sous-titre sur UNE ligne comme les autres : l'ancien (« Séances déjà réalisées → historique + stats +
     PRs aux bonnes dates ») passait sur deux lignes jusqu'à 390 px et allongeait la feuille (mesuré). */
  g1+=ligne(ic('<path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 21h14"/>'),
    'Importer un historique','Séances passées → historique, stats et records','closeWktMenu();openImportHist()');
  g1+=ligne(ic('<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),'Aide de l\'écran Séance','','closeWktMenu();showHelp()');
  let g2='';
  if(exs.length) g2+=ligne(ic('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
    'Vider la séance','Retire les exercices, la séance reste ouverte','closeWktMenu();clearAllEx()','wm-danger');
  g2+=ligne(ic('<circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'),
    'Abandonner la séance','Rien ne sera enregistré','closeWktMenu();clearWkt()','wm-danger');
  ov.innerHTML='<div class="wm-sheet" role="dialog" aria-label="Menu de la séance"><div class="wm-grab" aria-hidden="true"></div>'
    +'<div class="wm-h"><b>'+(p?'Séance en pause':_seancePrete()?'Séance prête':'Séance en cours')+'</b>'+(meta?'<span>'+meta.replace(/</g,'&lt;')+'</span>':'')+'</div>'
    +'<div class="wm-g">'+g1+'</div><div class="wm-g">'+g2+'</div>'
    +'<button class="wm-x" onclick="closeWktMenu()">Fermer</button></div>';
  ov.classList.add('open');
}
function closeWktMenu(){const ov=document.getElementById('ov-wkt-menu');if(ov)ov.classList.remove('open');}
/* ⏱️ LE REPOS PAR DÉFAUT — UNE SEULE VALEUR, DEUX PORTES (mission Séance de Michel du 24/10/2026 : « une seule source de
   vérité entre Profil et Séance »). La valeur reste `S.defRest` (lue par `reposDefaut`, state.js) ; Profil (« Enregistrer »)
   et le menu ⋯ de la séance l'écrivent par `choisirReposDefaut`, et proposent la même liste (`reposDefautChoix`).
   ⛔⛔ 130 s est dans la liste parce que c'est la valeur de l'installation (`REPOS_DEFAUT`) : le sélecteur du Profil ne
   proposait que 60 / 90 / 120 / 180 / 300 et s'affichait VIDE pour tous ceux qui n'avaient jamais rien réglé — mesuré le
   24/10, alors que le chrono appliquait bien 130 s. Une valeur hors liste (restaurée d'un ancien appareil : `_reposValide`
   accepte 10 → 900 s) est montrée telle quelle, jamais remplacée.
   ⛔ Le réglage d'une SÉANCE reste distinct : ni le repos en cours, ni la durée qu'un exercice a reçue pendant un repos
   (« Régler », préréglages → `S.exRestPref`) ne changent ; le menu le dit quand des exercices de la séance en ont une.
   ⛔ Pas de poids de barre ici : son réglage est parti avec le calculateur de plaques, retiré par Michel (ft-v726, R30),
   et `S.barW` ne sert plus à aucun calcul. */
const REPOS_DEFAUT_CHOIX=[60,90,120,130,180,300];
function reposDefautChoix(){
  const v=reposDefaut();
  return REPOS_DEFAUT_CHOIX.indexOf(v)<0 ? REPOS_DEFAUT_CHOIX.concat([v]).sort((a,b)=>a-b) : REPOS_DEFAUT_CHOIX.slice();
}
function choisirReposDefaut(sec){ const v=parseInt(sec,10); if(!_reposValide(v)) return false; S.defRest=v; return true; }
const _fmtRepos=v=>v<60?v+' s':Math.floor(v/60)+':'+String(v%60).padStart(2,'0');   // comme les préréglages : « 45 s », « 2:10 »
function openWktMenuRepos(choix){
  const ov=document.getElementById('ov-wkt-menu'); if(!ov) return;
  if(choix!==undefined){
    if(!choisirReposDefaut(choix)) return;
    persist(); try{ if(typeof _cloudSyncDebounced==='function') _cloudSyncDebounced(); }catch(e){}
    closeWktMenu();
    if(typeof toast==='function') toast('Repos par défaut : '+_fmtRepos(reposDefaut())+' — le même dans ton Profil','success');
    return;
  }
  const cur=reposDefaut();
  const propres=[...new Set(((S.wkt&&S.wkt.exs)||[]).map(e=>e&&e.name).filter(n=>n&&S.exRestPref&&S.exRestPref[n]))].length;
  ov.innerHTML='<div class="wm-sheet" role="dialog" aria-label="Repos par défaut"><div class="wm-grab" aria-hidden="true"></div>'
    +'<div class="wm-h"><b>Repos par défaut</b><span>Pour toutes tes séances · le même réglage que dans ton Profil</span></div>'
    +'<div class="wm-g">'+reposDefautChoix().map(v=>'<button class="wm-row'+(v===cur?' wm-on':'')+'" aria-pressed="'+(v===cur)+'" onclick="openWktMenuRepos('+v+')">'
      +'<span class="wm-t"><b>'+_fmtRepos(v)+'</b></span>'+(v===cur?'<span class="wm-v">✓</span>':'')+'</button>').join('')+'</div>'
    +(propres?'<p class="wm-note">'+propres+' exercice'+(propres>1?'s':'')+' de cette séance '+(propres>1?'gardent leur':'garde sa')+' propre durée, réglée pendant un repos.</p>':'')
    +'<button class="wm-x" onclick="openWktMenu()">Retour</button></div>';
  ov.classList.add('open');
}
function _setLogDate(d,auto){
  if(S.wkt){S.wkt.date=d;if(!auto)_wktDateChoisie=S.wkt;persist();}
  const txt=document.getElementById('s-date-txt');if(txt)txt.textContent=_fmtWktDate(d);
  const inp=document.getElementById('s-date');if(inp)inp.value=d;
}
/* 📅 S-01 « DATE JUSTE » (16/10/2026, brief de Michel, P1) — UNE SÉANCE PREND LA DATE DU JOUR OÙ ELLE DEVIENT RÉELLE.
   L'écran Séance (et le « + » sans rien noter) laisse un objet VIDE daté du jour où il est né, et il peut dormir des
   jours. Le « + » le renouvelle (`startWorkout`) ; le balayage, l'app restée ouverte et le rechargement, non : le 1er
   exercice ajouté le 15/10 enregistrait une séance au 01/10 (audit Séance ft-v1255/1256, reproduit : B-S01-A1).
   👉 Au moment où elle devient réelle (1er exercice, carte « type de séance »), une séance PAS ENCORE COMMENCÉE prend
   la date du jour. « Pas encore commencée » = `_seanceOuverte()` faux — la seule définition (R2), aucune 2ᵉ.
   ⛔ Une séance RÉELLEMENT commencée garde sa date (reprise J1 → J2 : J1, B-S01-N1) : c'est la garde de tête.
   ⛔ Une date CHOISIE par la personne sur la séance vide (sélecteur, pour noter une séance passée) est gardée :
      `_wktDateChoisie` retient l'objet dont elle a choisi la date — en MÉMOIRE seulement, aucune clé, rien de
      persisté. Limite écrite : un rechargement entre ce choix et le 1er exercice fait reprendre la date du jour.
   ⏭️ Hors S-01 (consigné, brief : cardio exclu) : un cardio noté sur une séance vide (`setCardioField`) n'y passe pas. */
let _wktDateChoisie=null;
function _dateSeanceReelle(){
  if(typeof S==='undefined'||!S.wkt||_seanceOuverte()||_wktDateChoisie===S.wkt)return;
  const d=today();
  if(S.wkt.date!==d)_setLogDate(d,true);
}
function resetToday(){_setLogDate(today());}
// ⚠️ « Hier » s'ancre sur today() (l'heure du téléphone) et JAMAIS sur l'heure de Greenwich :
// entre minuit et 2 h, l'ancien calcul datait la séance d'AVANT-HIER — pile le cas d'usage du
// bouton (on rentre de la salle après minuit et on date la séance de la veille). Audit 30/07.
function setLogYesterday(){const d=new Date(today()+'T12:00:00');d.setDate(d.getDate()-1);_setLogDate(d.toISOString().split('T')[0]);}
/* ══ ⑤ « SCANNER » ET « IMPORTER UN JOURNAL » : RANGÉS, PAS RETIRÉS (ft-v1024) ═══════════
   5ᵉ et dernière brique du chantier écran Séance (`docs/SEANCE-DESSAI.md` §8).
   ⛔⛔ MESURÉ AVANT DE TOUCHER AU CODE : ces deux boutons prenaient **200 px pleine largeur**,
   contre ~110 px sur une DEMI-rangée pour « + Créer ma séance ». *La place visuelle disait
   exactement l'inverse de la fréquence d'usage* — l'un sert une fois dans une vie, l'autre à
   chaque séance.
   ⛔ ILS NE SONT PAS SUPPRIMÉS (R30) : un retrait silencieux ressemble à un oubli, et ils
   restent le chemin le plus rapide pour qui arrive d'une autre app ou d'un carnet papier.
   ⭐⭐ ET LE RANGEMENT SUIT L'USAGE, il n'est pas uniforme : quelqu'un de VRAIMENT nouveau
   (aucun programme ET aucune séance) les voit dépliés — c'est sa meilleure porte d'entrée, et
   les replier lui cacherait précisément ce dont il a besoin. Tous les autres ont une ligne
   discrète. *On adapte à ce qu'on SAIT, on ne décide pas pareil pour tout le monde* (R29).
   ⚠️ L'état n'est PAS persisté, comme `_checkinOpen` : c'est un confort de session, pas une
   préférence. Une préférence qu'on n'a jamais demandée est une préférence inventée. */
let _impOuvert=false;
function _renderImportRow(){
  const box=document.getElementById('log-import');
  const tog=document.getElementById('log-import-toggle');
  if(!box||!tog)return;
  const vierge = !((S.programmes||[]).length) && !(_seancesTrain().length);   // 🚶 une activité seule ne fait pas un historique de séances
  if(vierge){                       // rien à lui montrer d'autre : on laisse ouvert, sans ligne
    tog.style.display='none';
    box.style.display='flex';
    return;
  }
  tog.style.display='flex';
  box.style.display=_impOuvert?'flex':'none';
  const ch=document.getElementById('log-import-chev');
  if(ch)ch.style.transform='rotate('+(_impOuvert?90:0)+'deg)';
  const lb=document.getElementById('log-import-lbl');
  if(lb)lb.textContent=_impOuvert?'📷 Importer un programme ou un historique':'📷 J\'ai déjà un programme ou un historique';
}
function _toggleImport(){_impOuvert=!_impOuvert;_renderImportRow();}
/* ══ 🏋️ LES TYPES DE SÉANCES SUR L'ÉCRAN VIDE (ft-v1026) ══════════════════════════════
   §2.1 du parcours de découverte. Michel, en voyant l'écran : *« quand on arrive c'est vide »* —
   et ranger les imports (ft-v1024) l'a mécaniquement agrandi. On le remplit enfin.

   ⛔ AUCUNE NOUVELLE LISTE DE TYPES (R2) : les 5 viennent de `DISC_LABELS`, leur cadre de
   `DISC_CADRE`, leurs exercices de `DISC_SEANCE`. Une 2ᵉ liste divergerait, et Milo lirait
   l'une pendant que l'écran afficherait l'autre — le doc de cadrage l'interdit nommément.

   ⭐⭐ MICHEL A TRANCHÉ « LES 2 CARRÉMENT » entre deux options : (a) un tap → la séance, et
   (c) un écran qui explique le cadre avant. La carte porte donc **la ligne courte du cadre**
   (reps · charge · repos) — l'information de (c) — et le tap crée la séance — le geste de (a).
   Le cadre COMPLET reste à un tap du « ⓘ » : *la pop-up annonce, l'aide explique* (R25).

   ⛔ ET ON N'ÉCRASE JAMAIS UNE SÉANCE EN COURS. Quelqu'un qui a déjà 3 exercices posés et qui
   tape un type par curiosité perdrait son travail — c'est la règle d'or #3 (zéro perte). Les
   cartes ne s'affichent donc QUE sur un écran vide, et c'est aussi ce qui les empêche de
   gêner : elles disparaissent dès qu'on commence (R24, jamais en travers). */
function _typeSeanceHtml(){
  try{
    if(typeof DISC_SEANCE==='undefined'||typeof DISC_CADRE==='undefined') return '';
    const ordre=['muscu','bodybuilding','powerbuilding','powerlifting','haltero'];
    /* 🎨 D-085 (décision E de Michel, 17/10) : les petits emojis des types (🏋️ 💪 ⚡ 🥇 🤸) sont RETIRÉS — cartes en
       TEXTE SEUL, sobres : le titre, le cadre reps / repos et la hiérarchie typographique suffisent (R30 : retrait écrit).
       ⛔ Rien à voir avec la silhouette musculaire de Force Tracker, qui reste (contexte, « Ta séance jusqu'ici »). */
    const esc=t=>String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    /* ⭐ LA LIGNE COURTE SE DÉDUIT DU CADRE, elle ne se réécrit pas : `DISC_CADRE` est la
       source. Réécrire « 1-5 reps » à la main créerait une 2ᵉ vérité qui se périmerait (R2).
       ⚠️⚠️ MAIS ON N'EN TRONQUE PLUS LA PROSE — mon 1ᵉʳ jet coupait à 42 caractères et la
       capture a montré le résultat : « jusqu'à 15- » et « repos 3 à 5 min après un mouvement
       lourd, 90 à 1 ». *Une phrase coupée en plein milieu n'est pas une information courte,
       c'est une information FAUSSE* — « jusqu'à 15- » ne veut rien dire.
       👉 On extrait donc le MOTIF CHIFFRÉ (« 8-12 », « 90 à 150 s »), qui est exact quelle que
       soit la longueur de la phrase autour. Et si aucun chiffre n'est trouvable, on se tait
       plutôt que d'afficher un moignon de phrase (R29). */
    const nb=t=>{ const m=String(t||'').match(/\d+\s*(?:[-–]|\s+à\s+)\s*\d+/); return m?m[0].replace(/\s+à\s+/,'-').replace(/\s+/g,''):''; };
    const unite=t=>/min/.test(String(t||''))?' min':(/\bs\b/.test(String(t||''))?' s':'');
    const cartes=ordre.filter(d=>DISC_SEANCE[d]&&DISC_CADRE[d]).map(d=>{
      const c=DISC_CADRE[d], lbl=(typeof DISC_LABELS!=='undefined'&&DISC_LABELS[d])||d;
      const nEx=(DISC_SEANCE[d]||[]).length;
      const actif=(S.discipline||'muscu')===d;
      return '<button class="ts-carte'+(actif?' ts-actif':'')+'" onclick="lancerTypeSeance(\''+d+'\')">'
        +'<div class="ts-h">'
        +'<span class="ts-nom">'+esc(lbl)+'</span>'
        +(actif?'<span class="ts-tag">la tienne</span>':'')
        +'<span class="ts-info" onclick="event.stopPropagation();ouvrirCadreType(\''+d+'\')" '
        +'role="button" aria-label="Voir le cadre complet">ⓘ</span></div>'
        +(function(){ const r=nb(c.reps), q=nb(c.repos);
            if(!r&&!q) return '';                       // rien de chiffrable → on se tait
            return '<div class="ts-cadre">'
              + (r?('<b>'+esc(r)+'</b> reps'):'')
              + (r&&q?' · ':'')
              + (q?('repos <b>'+esc(q)+esc(unite(c.repos))+'</b>'):'')
              + '</div>'; })()
        +'<div class="ts-exs">'+nEx+' exercices · '
        +esc((DISC_SEANCE[d]||[]).slice(0,2).map(x=>x.n).join(' · '))+'…</div>'
        +'</button>';
    }).join('');
    return '<div class="ts-bloc"><div class="ts-titre">Ou pars d\'un type de séance</div>'
      +'<div class="ts-liste">'+cartes+'</div></div>';
  }catch(e){ return ''; }
}
/* Monte la séance du type demandé. ⛔ Rien n'est écrasé : la fonction n'est atteignable que
   depuis l'écran VIDE, et elle le revérifie — un garde-fou qui ne coûte rien contre un appel
   depuis la console ou un futur appelant qui oublierait la condition. */
function lancerTypeSeance(d){
  try{
    const modele=(typeof DISC_SEANCE!=='undefined')?DISC_SEANCE[d]:null;
    if(!modele||!modele.length) return;
    if(S.wkt&&S.wkt.exs&&S.wkt.exs.length){ if(typeof toast==='function')toast('Une séance est déjà commencée','info'); return; }
    if(!S.wkt) S.wkt={date:today(),exs:[]};
    _dateSeanceReelle();                       // S-01 : une séance vide d'un autre jour prend la date du jour
    S.wkt.exs=modele.map(function(x){
      const sets=[];
      for(let i=0;i<(x.sets||3);i++) sets.push({kg:null,reps:x.reps||10,type:'N',rest:x.rest||120});   // 18/11/2026 (lot Z) : la carte « type de séance » ne connaît AUCUNE charge → inconnue (`null`), plus un « 0 écrit »
      /* ⚠️ Le nom passe par le résolveur (ft-v996) : si un exercice est renommé au catalogue,
         la séance générée suit au lieu de porter un nom périmé (la dette de ft-v1023). */
      return {name:(typeof exNomCatalogue==='function')?exNomCatalogue(x.n):x.n, sets:sets};
    });
    S.wkt.progLabel=(typeof DISC_LABELS!=='undefined'&&DISC_LABELS[d])||d;
    persist();
    if(typeof renderLog==='function')renderLog();
    if(typeof toast==='function')toast(S.wkt.progLabel+' — '+S.wkt.exs.length+' exercices prêts 💪','success');
  }catch(e){}
}
/* Le cadre COMPLET — option (c). ⭐ Il emprunte le MÊME rendu que l'écran Profil (R2) :
   deux mises en forme du même cadre finiraient par se contredire. */
function ouvrirCadreType(d){
  try{
    const ov=document.getElementById('ov-cadre-type'), b=document.getElementById('cadre-type-body');
    const t=document.getElementById('cadre-type-titre');
    if(!ov||!b) return;
    if(t)t.textContent=((typeof DISC_LABELS!=='undefined'&&DISC_LABELS[d])||d);
    b.innerHTML=(typeof _cadreHtml==='function')?_cadreHtml(d):'';
    b.innerHTML+='<button class="btn btn-red ft-press" style="width:100%;margin-top:14px;padding:14px;font-size:15px;" '
      +'onclick="fermerCadreType();lancerTypeSeance(\''+d+'\')">Créer cette séance 💪</button>';
    ov.classList.add('open');
  }catch(e){}
}
function fermerCadreType(){const o=document.getElementById('ov-cadre-type');if(o)o.classList.remove('open');}
function renderLog(){
  if(!S.wkt) S.wkt={date:today(),exs:[]};
  const d=S.wkt.date||today();
  const txt=document.getElementById('s-date-txt');if(txt)txt.textContent=_fmtWktDate(d);
  const inp=document.getElementById('s-date');
  if(inp){inp.value=d;inp.onchange=()=>{if(inp.value)_setLogDate(inp.value);};}
  /* ⑤ la ligne « Scanner / Importer » suit l'usage (ft-v1024) — voir `_renderImportRow`. */
  try{_renderImportRow();}catch(e){}
  /* 🏋️ Les types de séances : SEULEMENT avant la séance (ft-v1026). Dès qu'une séance est ouverte, ils
     disparaissent — ils proposent un départ, ils ne commentent pas un travail en cours (R24 : jamais en travers).
     ⚠️ UX SÉANCE (16/10) : « avant la séance » se lit désormais sur `_seanceOuverte()` (la définition unique, R2)
     et plus sur « aucun exercice » : un cardio noté OUVRE la séance (décision ④ : la séance existe, on ajoute). */
  try{
    const _tz=document.getElementById('log-types');
    if(_tz) _tz.innerHTML=_seanceOuverte()?'':( (typeof _typeSeanceHtml==='function')?_typeSeanceHtml():'' );
  }catch(e){}
  /* 🏋️ UX SÉANCE (16/10/2026) — l'ancien en-tête de l'écran (« Séance » + chrono + Pause ✕ Vider Changer) n'est plus
     écrit ici : avant la séance, le titre et la date sont dans la page (`#log-hdr`, index.html) ; pendant, l'en-tête
     vit dans la barre haute (`_renderEnteteSeance`) et les actions rares dans le menu ⋯ (`openWktMenu`). */
  _renderAvantSeance();
  _renderEnteteSeance();
  _startWktChrono();
  // Refresh immédiat des timers au retour sur l'écran (ne pas attendre le prochain tick)
  if(restIv)_restTick();
  renderCardioBlock();
  renderExBlocks();
}
// ─── SUPERSETS ────────────────────────────────────────────────
function _ssMembers(gid){return S.wkt.exs.map((e,i)=>({e,i})).filter(({e})=>e.group===gid).sort((a,b)=>a.i-b.i);}
function _nextInGroup(ei){const ex=S.wkt.exs[ei];if(!ex||!ex.group)return null;const m=_ssMembers(ex.group);const pos=m.findIndex(({i})=>i===ei);return(pos>=0&&pos<m.length-1)?m[pos+1].i:null;}
function _firstUndoneMember(gid){const m=_ssMembers(gid);for(const {e,i} of m){if(e.sets.some(s=>!s.done))return i;}return null;}
function toggleGroupMode(){_groupMode=!_groupMode;_selectedGroupExs.clear();renderExBlocks();}
function toggleGroupSelect(ei){if(!_groupMode)return;if(_selectedGroupExs.has(ei))_selectedGroupExs.delete(ei);else _selectedGroupExs.add(ei);renderExBlocks();}
function createSuperset(){
  if(_selectedGroupExs.size<2)return;
  const gid='ss'+Date.now();
  _selectedGroupExs.forEach(ei=>{S.wkt.exs[ei].group=gid;S.wkt.exs[ei].groupType='super';});
  const members=_ssMembers(gid);
  if(members.length)_expandedEx=members[0].i;
  _groupMode=false;_selectedGroupExs.clear();
  persist();renderExBlocks();toast('Super Set créé ⚡','success');
}
function dissolveGroup(gid){
  S.wkt.exs.forEach(ex=>{if(ex.group===gid){delete ex.group;delete ex.groupType;}});
  persist();renderExBlocks();toast('Groupe dissous','info');
}
function _roundToGym(kg){return Math.round(kg/2.5)*2.5;}
/* 🧩 LOT 6 / ML-B (extension, 29/09/2026) — UNE CRÉATION N'EST VALIDÉE QU'À DEUX MEMBRES LIÉS.
   Mesuré avant : le tap sur « ⚡ Super » écrivait `group`/`groupType` sur l'exercice ET les
   ENREGISTRAIT (persist) avant même d'ouvrir le sélecteur. Abandonner le choix du 2ᵉ exercice
   (« Fermer », retour, glisser, ou app quittée) laissait donc un groupe à 1 membre, affiché
   « ⚡ Circuit (1) » et relu au rechargement : `closeExPicker` ne connaît pas ce mode.
   👉 On ne pose plus rien ici : l'exercice attend son partenaire dans `_superSource`, et le groupe
   naît dans `_doAddToGroup`, au moment où le 2ᵉ membre existe. Tout abandon ne laisse rien. */
function createSupersetFrom(ei){
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei];if(!ex)return;
  _superSource=ex;
  _expandedEx=ei;
  _addToGroupGid=null;
  openExPicker('addToGroup');
  toast('Choisis le 2ᵉ exercice de la supersérie','info');
}
// Lie l'exercice avec CELUI DU DESSUS en superset (demande Christophe : « glisser sur le
// précédent »). Ne touche QUE la séance en cours (S.wkt), jamais le programme sauvegardé.
function supersetWithPrev(ei){
  if(!S.wkt||!S.wkt.exs||ei<=0){toast('Aucun exercice au-dessus','info');return;}
  const cur=S.wkt.exs[ei], prev=S.wkt.exs[ei-1];
  if(!cur||!prev)return;
  if(cur.dropset||prev.dropset){toast('Impossible avec un dropset','info');return;}
  // Réutilise le superset du dessus s'il existe (→ tri-set), sinon en crée un neuf.
  let gid=(prev.group&&prev.groupType==='super')?prev.group:null;
  if(!gid){gid='ss'+Date.now();prev.group=gid;prev.groupType='super';}
  cur.group=gid;cur.groupType='super';
  _expandedEx=ei-1;
  persist();renderExBlocks();
  toast('Superset créé ⚡','success');
}
// ─── Superset par GLISSER-DÉPOSER (demande Christophe) ───────────────────────
// On glisse un exercice (via la poignée ⠿) sur un autre → superset entre les deux.
// Ne démarre QUE depuis la poignée (touch-action:none) → n'affecte ni le scroll,
// ni le swipe entre onglets, ni les champs de saisie.
function _dropSuperset(dragEi, targetEi){
  if(!S.wkt||!S.wkt.exs||dragEi===targetEi)return;
  const exs=S.wkt.exs, drag=exs[dragEi], target=exs[targetEi];
  if(!drag||!target)return;
  if(drag.dropset||target.dropset){toast('Impossible avec un dropset','info');return;}
  if(drag.group&&drag.group===target.group){toast('Déjà en superset ensemble','info');return;}
  // Groupe : réutilise celui de la cible si c'est déjà un superset, sinon en crée un neuf
  let gid=(target.group&&target.groupType==='super')?target.group:null;
  if(!gid){gid='ss'+Date.now();target.group=gid;target.groupType='super';}
  drag.group=gid;drag.groupType='super';
  // Rendre contigu : retirer le dragué puis le réinsérer après le dernier membre du groupe
  exs.splice(dragEi,1);
  let insertAt=exs.indexOf(target)+1;
  while(insertAt<exs.length&&exs[insertAt].group===gid)insertAt++;
  exs.splice(insertAt,0,drag);
  _expandedEx=null;
  persist();renderExBlocks();
  if(navigator.vibrate)navigator.vibrate(30);
  toast('Superset créé ⚡','success');
}
// Poignée de glissement (icône SVG 6 points — visible partout, contrairement au braille)
function _gripHtml(ei){
  return `<span class="ex-grip" title="Glisser sur un autre exercice pour créer un superset" ontouchstart="_exDragStart(event,${ei})" onmousedown="_exDragStart(event,${ei})" onclick="event.stopPropagation()"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" style="display:block;pointer-events:none;"><circle cx="5.5" cy="3.5" r="1.5"/><circle cx="10.5" cy="3.5" r="1.5"/><circle cx="5.5" cy="8" r="1.5"/><circle cx="10.5" cy="8" r="1.5"/><circle cx="5.5" cy="12.5" r="1.5"/><circle cx="10.5" cy="12.5" r="1.5"/></svg></span>`;
}
let _dragEx=null; // { ei, ghost, overEi }
function _exDragStart(e,ei){
  if(_groupMode)return;
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei];
  if(!ex||ex.dropset)return;
  e.preventDefault();e.stopPropagation();
  const pt=e.touches?e.touches[0]:e;
  const ghost=document.createElement('div');
  ghost.className='ex-drag-ghost';ghost.textContent=ex.name;
  document.body.appendChild(ghost);
  _dragEx={ei,ghost,overEi:null};
  _exDragMoveTo(pt.clientX,pt.clientY);
  document.addEventListener('touchmove',_exDragMove,{passive:false});
  document.addEventListener('touchend',_exDragEnd);
  document.addEventListener('touchcancel',_exDragEnd);
  document.addEventListener('mousemove',_exDragMove);
  document.addEventListener('mouseup',_exDragEnd);
  if(navigator.vibrate)navigator.vibrate(15);
}
function _exDragMoveTo(x,y){
  if(!_dragEx)return;
  _dragEx.ghost.style.left=x+'px';_dragEx.ghost.style.top=y+'px';
  // elementsFromPoint (pluriel) : robuste si un élément flottant recouvre le bloc
  let block=null;
  const stack=document.elementsFromPoint(x,y);
  for(let s=0;s<stack.length;s++){const c=stack[s].closest?stack[s].closest('.ex-block'):null;if(c){block=c;break;}}
  document.querySelectorAll('.ex-block.drag-over').forEach(b=>b.classList.remove('drag-over'));
  let overEi=null;
  if(block&&block.id&&block.id.indexOf('ex-block-')===0){
    const tei=parseInt(block.id.slice(9));
    if(!isNaN(tei)&&tei!==_dragEx.ei){block.classList.add('drag-over');overEi=tei;}
  }
  _dragEx.overEi=overEi;
}
function _exDragMove(e){
  if(!_dragEx)return;
  e.preventDefault();
  const pt=e.touches?e.touches[0]:e;
  _exDragMoveTo(pt.clientX,pt.clientY);
}
function _exDragEnd(){
  if(!_dragEx)return;
  const over=_dragEx.overEi, dragEi=_dragEx.ei, ghost=_dragEx.ghost;
  document.removeEventListener('touchmove',_exDragMove);
  document.removeEventListener('touchend',_exDragEnd);
  document.removeEventListener('touchcancel',_exDragEnd);
  document.removeEventListener('mousemove',_exDragMove);
  document.removeEventListener('mouseup',_exDragEnd);
  if(ghost&&ghost.parentNode)ghost.parentNode.removeChild(ghost);
  document.querySelectorAll('.ex-block.drag-over').forEach(b=>b.classList.remove('drag-over'));
  _dragEx=null;
  if(over!==null&&over!==dragEi)_dropSuperset(dragEi,over);
}
let _addToGroupGid=null;
let _superSource=null;   // ML-B : l'exercice qui attend son partenaire après « ⚡ Super » (rien n'est écrit avant)
// ─── DROPSET / PYRAMIDE ─────────────────────────────────────────────────────
let _dropCfgEi=null,_dropCfgPaliers=3,_dropCfgPct=20,_dropCfgDir='down';
function openDropsetConfig(ei,dir){
  dir=dir||'down';
  _dropCfgEi=ei;_dropCfgDir=dir;_dropCfgPaliers=3;_dropCfgPct=dir==='up'?10:20;
  let ov=document.getElementById('ov-drop-cfg');
  if(!ov){ov=document.createElement('div');ov.className='overlay';ov.id='ov-drop-cfg';ov.onclick=function(e){if(e.target===ov)closeDropCfg();};document.body.appendChild(ov);}
  _renderDropCfg(ov);ov.classList.add('open');
}
function _renderDropCfg(ov){
  const isDown=_dropCfgDir==='down';
  const pctOpts=isDown?[10,15,20,25,30]:[5,10,15,20];
  const bStyle=(sel)=>`flex:1;padding:10px 2px;border-radius:10px;border:2px solid ${sel?'var(--orange)':'var(--sep)'};background:${sel?'rgba(255,109,0,.12)':'var(--bg3)'};color:${sel?'var(--orange)':'var(--t2)'};font-weight:800;font-size:14px;cursor:pointer;transition:.1s;touch-action:manipulation;`;
  ov.innerHTML=`<div class="modal" style="width:min(400px,94vw);padding:20px 16px;">`
    +`<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">`
    +`<span style="font-weight:800;font-size:16px;color:var(--t1);">${isDown?'📉 Dropset':'📈 Pyramide +'}</span>`
    +`<button onclick="closeDropCfg()" style="background:var(--bg3);border:none;width:30px;height:30px;border-radius:50%;font-size:15px;cursor:pointer;color:var(--t2);display:flex;align-items:center;justify-content:center;flex-shrink:0;touch-action:manipulation;">✕</button>`
    +`</div>`
    +`<div style="font-size:12px;color:var(--t2);margin-bottom:14px;line-height:1.5;">${isDown?'Baisse le poids à chaque palier sans repos — repos unique après le dernier drop.':'Monte le poids à chaque palier avec repos normal entre les séries.'}</div>`
    +`<div style="font-size:13px;font-weight:700;color:var(--t1);margin-bottom:8px;">Nombre de paliers</div>`
    +`<div style="display:flex;gap:8px;margin-bottom:16px;">`
    +[2,3,4,5].map(n=>`<button style="${bStyle(_dropCfgPaliers===n)}" onclick="_dropCfgPaliers=${n};_renderDropCfg(document.getElementById('ov-drop-cfg'))">${n}</button>`).join('')
    +`</div>`
    +`<div style="font-size:13px;font-weight:700;color:var(--t1);margin-bottom:8px;">${isDown?'Baisse par palier':'Hausse par palier'}</div>`
    +`<div style="display:flex;gap:6px;margin-bottom:20px;">`
    +pctOpts.map(p=>`<button style="${bStyle(_dropCfgPct===p)}" onclick="_dropCfgPct=${p};_renderDropCfg(document.getElementById('ov-drop-cfg'))">${isDown?'−':'+'}${p}%</button>`).join('')
    +`</div>`
    +`<button onclick="applyDropset()" style="width:100%;padding:14px;border-radius:12px;background:var(--red);border:none;color:#fff;font-size:15px;font-weight:800;cursor:pointer;touch-action:manipulation;">Créer le ${isDown?'dropset':'pyramide'}</button>`
    +`</div>`;
}
function closeDropCfg(){const ov=document.getElementById('ov-drop-cfg');if(ov)ov.classList.remove('open');}
/* 🛡️ CC-01 (16/10/2026, décisions de Michel) — UNE SÉRIE VALIDÉE EST DU PASSÉ.
   Mesuré sur master 1717edc4 : `applyDropset` remplaçait TOUTE la liste (`ex.sets=newSets`) → « 📉 Drop »,
   « 📈 +% » et « ⚙️ Modifier paliers » effaçaient les séries déjà validées ; `removeDropset` les remplaçait
   par une série vide. 👉 Tout ce qui précède la DERNIÈRE série validée (`set.done`) reste tel quel, à sa
   place, mêmes objets ; seule la suite (le futur) est remplacée ou retirée.
   Les paliers d'un dropset sont toujours ses DERNIÈRES séries (`ex.dropset.paliers`, posé ici seulement) :
   ce qui les précède est une série normale faite avant la méthode. Ancien format, ou nombre incohérent :
   toutes les séries sont des paliers (affichage d'avant). Aucune donnée nouvelle. */
function _dropDebut(ex){
  const n=(ex&&ex.sets||[]).length, p=ex&&ex.dropset?Math.round(+ex.dropset.paliers)||0:-1;
  return p<0?n:((p>0&&p<=n)?n-p:0);
}
function applyDropset(){
  closeDropCfg();
  const ei=_dropCfgEi;
  if(ei===null||!S.wkt?.exs[ei])return;
  const ex=S.wkt.exs[ei];
  const fait=ex.sets.map(s=>!!(s&&s.done)).lastIndexOf(true);   // dernière série validée (-1 : aucune)
  const p0=_dropDebut(ex), suite=!!ex.dropset&&fait>=p0;        // « Modifier paliers » après un palier fait
  const derniere=fait>=0?ex.sets[fait]:null, prochaine=ex.sets[fait+1]||null;
  /* ⚖️ 18/11/2026 (lot Z, contre-sonde 4 + applyDropset) — LA BASE DES PALIERS SUIT LES CINQ ÉTATS D'UNE CHARGE : inconnue (`null`) · ZÉRO ÉCRIT · kilos · PDC / lest / assistance · « à vide ». Avant : `a.kg||b.kg||0` faisait passer un zéro écrit DERRIÈRE l'historique (`0||50`)
     et fabriquait un `0` quand rien n'était connu. Maintenant : la 1ʳᵉ série qui a une charge CONNUE (zéro compris) fait la base ; sinon la base reste INCONNUE (`null`) et les paliers aussi — on n'invente rien. `ancre` = la série dont la base vient : son PDC / « à vide » se recopie. */
  const kgDe=s=>(s&&_kgConnu(s.kg)&&isFinite(+s.kg))?+s.kg:null;
  let ancre,baseReps;
  if(!derniere){                                                 // rien de fait : le départ d'avant — de la source ADMISSIBLE seulement (`_reprise`, 17/11/2026 lot C), jamais la dernière fois d'un autre programme
    const h=(_reprise(ex)||{sets:[]}).sets[0];
    ancre=(kgDe(ex.sets[0])===null&&kgDe(h)!==null)?h:ex.sets[0];  // la série du jour d'abord (zéro écrit compris) ; sinon la source admissible
    baseReps=ex.sets[0]?.reps||h?.reps||8;
  }else{                                                         // la prochaine série prévue, sinon la dernière faite
    const ref=(suite||!prochaine)?derniere:prochaine;
    ancre=kgDe(ref)===null?derniere:ref;
    baseReps=+(prochaine||derniere).reps||+derniere.reps||8;
  }
  const baseKg=kgDe(ancre);
  const f=_dropCfgPct/100;const dir=_dropCfgDir;
  const newSets=[];let kg=baseKg;
  for(let i=0;i<_dropCfgPaliers;i++){
    if((i>0||suite)&&kg!==null)kg=_roundToGym(dir==='down'?kg*(1-f):kg*(1+f));   // la suite repart de la dernière charge faite ; une charge inconnue le reste
    newSets.push({kg:kg===null?null:(kg||0),reps:baseReps,done:false,type:'N',..._pdcVideDe(ancre)});
  }
  const garde=ex.sets.slice(0,fait+1);                           // le passé : intact, à sa place
  ex.sets=garde.concat(newSets);ex.dropset={paliers:(suite?garde.length-p0:0)+_dropCfgPaliers,pct:_dropCfgPct,direction:dir};
  delete ex.group;delete ex.groupType;
  _expandedEx=ei;persist();renderExBlocks();
  toast((dir==='down'?'Dropset':'Pyramide')+' créé ✓','success');
}
function removeDropset(ei){
  const ex=S.wkt.exs[ei];if(!ex||!ex.dropset)return;
  const fait=ex.sets.map(s=>!!(s&&s.done)).lastIndexOf(true);
  /* ⚖️ 18/11/2026 (lot Z, contre-sonde 4) — la série qui reste prend la 1ʳᵉ série TELLE QU'ELLE EST : charge inconnue (`null`) inconnue, zéro écrit 0, PDC / lest / « à vide » recopiés (avant : `kg||0` fabriquait un zéro). */
  const s0=ex.sets[0]||null, depart={kg:(s0&&_kgConnu(s0.kg))?s0.kg:null,reps:(s0&&s0.reps)||8,done:false,type:'N',..._pdcVideDe(s0)};   // même forme qu'avant (mêmes champs, même ordre)
  ex.sets=fait>=0?ex.sets.slice(0,fait+1)                         // CC-01 : seule la partie non faite part
    :[depart];
  delete ex.dropset;persist();renderExBlocks();toast('Dropset supprimé','info');
}
/* 🧩 LOT 6 / ML-B — UN GROUPEMENT N'EXISTE QU'À PARTIR DE DEUX MEMBRES (29/09/2026).
   Mesuré avant correction : « ↩ Retirer » sur un superset de 2 laissait le survivant seul dans
   son groupe (le test était `left.length<1`, jamais vrai quand on filtre des membres restants) →
   l'écran affichait « ⚡ Circuit (1) », valider une série annonçait « ⚡ Tour suivant » et
   sautait le passage à l'exercice suivant, et l'orphelin survivait au rechargement. `rmEx`
   dissolvait bien, mais laissait `groupType` sur le survivant.
   👉 Un seul propriétaire de la règle pour la séance : à 0 ou 1 membre, le groupe `gid` est
   dissous. ⛔ On retire la RELATION (group, groupType) et rien d'autre : l'objet n'est jamais
   reconstruit, séries, charges, repos, note, dropset et champs inconnus restent tels quels.
   Ciblé sur `gid` : les autres groupes ne sont pas touchés. */
function _dissoudreGroupeOrphelin(exs,gid){
  if(!exs||!gid)return;
  const reste=exs.filter(e=>e&&e.group===gid);
  if(reste.length<2)reste.forEach(e=>{delete e.group;delete e.groupType;});
}
function removeFromGroup(ei){
  const gid=S.wkt.exs[ei]?.group;if(!gid)return;
  delete S.wkt.exs[ei].group;delete S.wkt.exs[ei].groupType;
  _dissoudreGroupeOrphelin(S.wkt.exs,gid);
  persist();renderExBlocks();toast('Retiré du groupe','info');
}
function moveInGroup(ei,dir){
  const gid=S.wkt.exs[ei]?.group;if(!gid)return;
  const members=_ssMembers(gid);
  const pos=members.findIndex(({i})=>i===ei);
  const swapPos=pos+dir;
  if(swapPos<0||swapPos>=members.length)return;
  const swapEi=members[swapPos].i;
  [S.wkt.exs[ei],S.wkt.exs[swapEi]]=[S.wkt.exs[swapEi],S.wkt.exs[ei]];
  persist();renderExBlocks();
}
// Déplace un exercice (ou tout son superset) vers le haut/bas dans la séance — change l'ordre d'exécution.
// N'affecte QUE la séance en cours (copie) : le programme sauvegardé n'est pas touché.
function moveExBlock(ei,dir){
  if(!S.wkt||!S.wkt.exs)return;
  const exs=S.wkt.exs;
  // Reconstruit les blocs comme le rendu (un superset = un bloc)
  const seen=new Set();const parts=[];
  exs.forEach((ex,i)=>{
    if(seen.has(i))return;
    if(ex.group&&ex.groupType==='super'){const m=_ssMembers(ex.group).map(o=>o.i);m.forEach(x=>seen.add(x));parts.push(m);}
    else{seen.add(i);parts.push([i]);}
  });
  const pIdx=parts.findIndex(p=>p.indexOf(ei)>=0);
  const tgt=pIdx+dir;
  if(pIdx<0||tgt<0||tgt>=parts.length)return; // déjà en haut/bas
  const expandedEx=(_expandedEx!=null&&_expandedEx>=0)?exs[_expandedEx]:null;
  [parts[pIdx],parts[tgt]]=[parts[tgt],parts[pIdx]];
  const newExs=[];parts.forEach(p=>p.forEach(i=>newExs.push(exs[i])));
  S.wkt.exs=newExs;
  if(expandedEx){const ni=newExs.indexOf(expandedEx);if(ni>=0)_expandedEx=ni;} // garde le même exo ouvert
  persist();renderExBlocks();
}
function _groupStatusMeta(ex,pos,total){
  const gt=ex.groupType||'super';
  const done=ex.sets.filter(s=>s.done).length;
  const all=ex.sets.length;
  if(gt==='drop'){
    const stepLbl=pos===0?'Charge de départ':'Drop −20 %';
    let status;
    if(done>=all)status='✓';
    else if(done>0)status='En cours';
    else status=pos<total-1?'À suivre · sans repos':'À suivre';
    const kg=ex.sets[0]?.kg||null;
    return stepLbl+' · '+status+(kg?' · '+kg+'kg':'');
  }
  let status;
  if(done>=all)status='✓ Terminé';
  else if(done>0)status='En cours ('+done+'/'+all+')';
  else status='À suivre';
  const kg=ex.sets[0]?.kg,reps=ex.sets[0]?.reps;
  return status+(kg&&reps?' · '+reps+'×'+kg:'');
}
function addToGroup(gid){
  const members=_ssMembers(gid);if(!members.length)return;
  const gt=members[0].e.groupType||'super';
  if(gt==='super'){_exPickerMode='addToGroup';_addToGroupGid=gid;openExPicker();return;}
  const last=members[members.length-1];
  /* ⚖️ 18/11/2026 (lot Z) — les cinq états d'une charge se lisent, ils ne se fabriquent pas : une charge INCONNUE le reste (`null`, avant : `kg||0` = 0), un zéro écrit reste 0, un PDC / lest / « à vide » se recopie ; seul un nombre > 0 prend le facteur. */
  const lastSet=last.e.sets.slice(-1)[0], lastKg=(lastSet&&_kgConnu(lastSet.kg)&&isFinite(+lastSet.kg))?+lastSet.kg:null;
  const factor=(gt==='drop'||gt==='pyramid-down')?0.9:1.1;
  const newKg=lastKg===null?null:(lastKg>0?_roundToGym(lastKg*factor):0);
  const t=gt==='drop'?'D':'N';
  const clone={name:last.e.name,sets:[{kg:newKg,reps:last.e.sets[0]?.reps||8,done:false,type:t,..._pdcVideDe(lastSet)}],group:gid,groupType:gt};
  S.wkt.exs.splice(last.i+1,0,clone);
  persist();renderExBlocks();
}
function _doAddToGroup(name){
  let gid=_addToGroupGid;_addToGroupGid=null;
  const src=_superSource;_superSource=null;
  // ML-B : création depuis « ⚡ Super » — le groupe ne naît qu'ici, quand le 2ᵉ membre est choisi.
  if(!gid&&src&&S.wkt&&S.wkt.exs.indexOf(src)>=0&&!src.group){gid='ss'+Date.now();src.group=gid;src.groupType='super';}
  const members=_ssMembers(gid);if(!members.length)return;
  const last=members[members.length-1];
  const newEx={name,sets:[_serieDepuis(null,{reps:5},'N')],group:gid,groupType:'super'};   // 18/11/2026 (lot Z) : sans source, la charge est INCONNUE (`null`), plus un « 0 écrit »
  S.wkt.exs.splice(last.i+1,0,newEx);
  persist();renderExBlocks();toast(name+' ajouté à la supersérie','success');
}
function _renderGroupHtml(gid,members){
  const gt=members[0]?.e?.groupType||'super';
  const count=members.length;
  let label,icon,color,connColor,bgColor;
  if(gt==='drop'){
    icon='📉';label='Série Dégressive';color='#BF5AF2';connColor='rgba(191,90,242,.35)';bgColor='rgba(191,90,242,.07)';
  }else if(gt==='pyramid-up'){
    icon='📈';label='Pyramide +';color='var(--green)';connColor='rgba(0,230,118,.3)';bgColor='rgba(0,230,118,.06)';
  }else if(gt==='pyramid-down'){
    icon='📉';label='Pyramide −';color='var(--gold)';connColor='rgba(255,214,0,.3)';bgColor='rgba(255,214,0,.06)';
  }else{
    icon='⚡';label=count===2?'Super Set':count===3?'Tri-set':'Circuit ('+count+')';color='var(--orange)';connColor='rgba(255,109,0,.3)';bgColor='rgba(255,109,0,.07)';
  }

  // ── Progression / tour ───────────────────────────────────────
  let tourInfo='',dotHtml='',bannerHtml='',progressBarHtml='';
  if(gt==='super'){
    const totalTours=Math.max(...members.map(({e})=>e.sets.length),1);
    let completedTours=0;
    for(let t=0;t<totalTours;t++){
      if(members.every(({e})=>e.sets[t]?.done))completedTours=t+1; else break;
    }
    const curTour=Math.min(completedTours+1,totalTours);
    const doneThisTour=members.filter(({e})=>e.sets[completedTours]?.done).length;
    const dotsMax=Math.min(totalTours,10);
    let dots='';
    for(let t=0;t<dotsMax;t++){
      if(t<completedTours)dots+=`<span style="color:#34D399;font-size:7px;line-height:1;">●</span>`;
      else if(t===completedTours)dots+=`<span style="color:${color};font-size:7px;line-height:1;">●</span>`;
      else dots+=`<span style="color:var(--sep);font-size:7px;line-height:1;">●</span>`;
    }
    if(totalTours>10)dots+=`<span style="font-size:9px;color:var(--t3);">+${totalTours-10}</span>`;
    dotHtml=`<div style="display:flex;align-items:center;gap:2px;">${dots}</div>`;
    tourInfo=`<div style="font-size:12px;color:var(--t2);margin-top:2px;">Tour ${curTour} sur ${totalTours} · ${count} exercice${count>1?'s':''}${doneThisTour>0?' · '+doneThisTour+'/'+count+' fait ce tour':''}</div>`;
    const lastName=members[members.length-1].e.name;
    const shortLast=lastName.length>22?lastName.slice(0,20)+'…':lastName;
    bannerHtml=`<div style="display:flex;align-items:flex-start;gap:8px;padding:10px 12px;background:${bgColor};border-top:1px solid ${connColor};border-radius:0 0 10px 10px;">`
      +`<span style="font-size:13px;flex-shrink:0;">⚡</span>`
      +`<span style="font-size:12px;color:var(--t2);line-height:1.4;">Enchaîne les ${count} sans repos — le chrono démarre après <strong style="color:var(--t1);">${shortLast}</strong>.</span>`
      +`</div>`;
    // ── Barre de progression à segments ─────────────────────────
    const nbSegs=Math.min(totalTours,20);
    let segs='';
    for(let t=0;t<nbSegs;t++){
      if(t<completedTours){
        segs+=`<div style="flex:1;height:6px;border-radius:3px;background:#35D08A;"></div>`;
      }else if(t===completedTours){
        const pct=count>0?Math.round(doneThisTour/count*100):0;
        segs+=`<div style="flex:1;height:6px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.10);">`
          +`<div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#35D08A,var(--red));"></div>`
          +`</div>`;
      }else{
        segs+=`<div style="flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.10);"></div>`;
      }
    }
    progressBarHtml=`<div style="display:flex;gap:3px;padding:5px 10px 4px;background:rgba(255,109,0,.04);">${segs}</div>`;
  }else if(gt==='drop'){
    const doneSteps=members.filter(({e})=>e.sets.some(s=>s.done)).length;
    let dots='';
    members.forEach(({e},i)=>{
      const done=e.sets.some(s=>s.done);
      const isCur=!done&&members.slice(0,i).every(({e:pe})=>pe.sets.some(s=>s.done));
      if(done)dots+=`<span style="color:#34D399;font-size:7px;line-height:1;">●</span>`;
      else if(isCur)dots+=`<span style="color:${color};font-size:7px;line-height:1;">●</span>`;
      else dots+=`<span style="color:var(--sep);font-size:7px;line-height:1;">●</span>`;
    });
    dotHtml=`<div style="display:flex;align-items:center;gap:2px;">${dots}</div>`;
    tourInfo=`<div style="font-size:12px;color:var(--t2);margin-top:2px;">Palier ${Math.min(doneSteps+1,count)} sur ${count}</div>`;
    bannerHtml=`<div style="display:flex;align-items:flex-start;gap:8px;padding:10px 12px;background:${bgColor};border-top:1px solid ${connColor};border-radius:0 0 10px 10px;">`
      +`<span style="font-size:13px;flex-shrink:0;">⬇️</span>`
      +`<span style="font-size:12px;color:var(--t2);line-height:1.4;">Baisse le poids sans repos — le chrono démarre après le <strong style="color:var(--t1);">dernier drop</strong>.</span>`
      +`</div>`;
  }

  const body=members.map(({e,i},pos)=>{
    const conn=pos<members.length-1
      ?`<div style="height:12px;display:flex;align-items:center;padding:0 20px;"><div style="flex:1;border-top:1px dashed ${connColor};"></div><span style="margin:0 6px;font-size:11px;color:${connColor};line-height:1;">↓</span><div style="flex:1;border-top:1px dashed ${connColor};"></div></div>`:`` ;
    return _renderExHtml(i,true,pos,members.length)+conn;
  }).join('');

  const addLabel=gt==='super'?'+ Exo':'+ Step';
  return`<div class="ss-group">`
    +`<div class="ss-grp-hdr">`
    +`<div style="flex:1;min-width:0;">`
    +`<div style="display:flex;align-items:center;gap:6px;">`
    +`<span style="font-size:11px;font-weight:800;color:${color};letter-spacing:.05em;text-transform:uppercase;">${icon} ${label}</span>`
    +dotHtml
    +`</div>`+tourInfo
    +`</div>`
    +`<div style="display:flex;gap:4px;flex-shrink:0;">`
    +`<button class="btn-xs" style="color:${color};font-size:11px;" onclick="addToGroup('${gid}')">${addLabel}</button>`
    +`<button class="btn-xs" style="color:var(--t3);font-size:11px;" onclick="dissolveGroup('${gid}')">Dégrouper</button>`
    +`</div></div>`
    +progressBarHtml
    +`<div style="padding:6px 6px 0;">${body}</div>`
    +bannerHtml
    +`</div>`;
}
function _renderExHtml(ei,inGroup,posInGroup,groupSize,blockIdx,blockCount){
  if(posInGroup===undefined)posInGroup=0;
  if(groupSize===undefined)groupSize=1;
  const ex=S.wkt.exs[ei];
  const exCount=S.wkt.exs.length;
  const prev=getPrev(ex.name);
  /* rapprochement PAR RÔLE (voir _prevAligneDetail). ⛔ D-093 : la colonne n'affiche que la série EXACTE de la dernière
     fois (`exact`) — au-delà, « — ». Le repli (la dernière série répétée) ne sert plus qu'aux suggestions grises des champs. */
  const prevDet=_prevAligneDetail(prev, ex.sets), prevAl=prevDet.map(d=>d.p);
  /* ⛔ D-164 (arbitrage du 17/11/2026) — LA SUGGESTION GRISE DU CHAMP DE CHARGE ET DE RÉPÉTITIONS N'EST QUE CELLE D'UNE SOURCE ADMISSIBLE (18/11 : les répétitions suivent la même règle que la charge) : ✓ sur un champ vide la reprend (`toggleSet` lit ce que le champ
     affiche), donc ce que le champ affiche ne doit jamais venir d'un AUTRE programme ni d'un autre jour. La colonne « Précédent » (`prevAl`), elle, montre toujours la dernière fois : c'est une comparaison, pas une valeur reprise. */
  const _vs=_reprise(ex), _sugDet=_vs?_prevAligneDetail(_vs.sets, ex.sets):[];   // la source ADMISSIBLE (ou rien) : le propriétaire unique `_reprise`, lu aussi par l'ajout d'un exercice / d'une série
  const doneSets=ex.sets.filter(s=>s.done);
  // ⚠️ Même règle que le tonnage de la séance : un unilatéral compte double (la série se
  // refait de l'autre côté). Si ce chiffre-ci ne doublait pas, l'exercice et la séance
  // afficheraient deux tonnages différents pour le même travail — et c'est toujours celui
  // qu'on ne comprend pas qui fait douter du reste.
  const _uni=(typeof estUnilateral==='function')&&estUnilateral(ex.name);
  const vol=doneSets.reduce((a,s)=>a+_chargeTonnage(s)*(s.reps||0),0)*(_uni?2:1);   // D-164 : un lest compte, comme dans le volume de la séance (`_chargeTonnage`, un seul propriétaire)
  const _uniTag=_uni?`<span class="uni-tag" onclick="event.stopPropagation();openUniHelp('${_escAttrJs(ex.name)}')">🔀 ${uniLabel(ex.name)}</span>`:'';
  const maxRM=doneSets.filter(s=>s.kg&&s.reps).reduce((b,s)=>Math.max(b,bz(s.kg,s.reps)),0);
  const _cThumb=_exImg(ex.name); // vignette repliée : la photo ou l'animation, sinon « Aucune illustration disponible » (24/10/2026)
  const _cThumbHtml=(!_groupMode&&!inGroup)?(_cThumb?`<img src="${_cThumb}" draggable="false" onclick="toggleExGif(${ei},'${_escAttrJs(ex.name)}');event.stopPropagation()" style="width:40px;height:40px;object-fit:cover;border-radius:8px;flex-shrink:0;border:1px solid var(--sep);margin-right:9px;cursor:pointer;" loading="lazy">`
    :_vignetteSansIllu(40,ei,ex.name,'margin-right:9px;')):'';
  // En mode sélection, tout apparaît replié pour faciliter les taps
  // S.expandAll (option « tout dérouler », retour Emma) : tous les exercices ouverts en même temps
  const isExpanded=!_groupMode&&(S.expandAll||ei===_expandedEx||exCount===1);
  const isSelected=_groupMode&&_selectedGroupExs.has(ei);
  const nextEi=ex.group?_nextInGroup(ei):null;
  const nextExName=nextEi!==null?S.wkt.exs[nextEi].name:null;

  /* ⚡ LE BANDEAU D'INTENSITÉ — il doit être lisible AU MOMENT de faire l'exercice, pas
     seulement au chargement de la séance : un toast disparaît avant la 1ʳᵉ série.
     ⛔ ET IL DIT LE CALCUL, PAS UN VERDICT. « 88 % de ton 1RM » se vérifie ; « attention,
     c'est trop lourd » ne se vérifie pas et se lit comme un ordre (R29 : informer sans
     décider). La personne a tout ce qu'il faut pour trancher elle-même. */
  const _intensiteBandeau=(ex)=>{
    // 🛡️ ft-v989 : `seanceWarn` (blessures/exclusions/doublons, la validation unique) se lit
    // ICI AUSSI — même mécanique que `intensiteWarn`, pas un 2ᵉ bandeau (R2/R13). Les lignes
    // de `seanceWarn` portent déjà leur icône (🚫/🛡️/🔁), pas de préfixe supplémentaire.
    const d1=(ex&&Array.isArray(ex.intensiteWarn))?ex.intensiteWarn.map(t=>'⚡ '+t):[];
    const d2=(ex&&Array.isArray(ex.seanceWarn))?ex.seanceWarn:[];
    const d=d1.concat(d2);
    if(!d.length) return '';
    const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return `<div style="font-size:11.5px;color:var(--orange);line-height:1.45;padding:0 10px 7px;word-break:break-word;" onclick="event.stopPropagation()">${d.map(esc).join('<br>')}</div>`;
  };
  // Vue réduite
  if(!isExpanded){
    const _dsLbl=(ex.dropset&&!_dropDebut(ex))?'palier':'série';
    const summary=`${doneSets.length}/${ex.sets.length} ${_dsLbl}${ex.sets.length>1?'s':''}${ex.dropset?' · '+ex.dropset.paliers+'P '+(ex.dropset.direction==='down'?'⬇':'⬆'):''}${vol>0?' · '+Math.round(vol)+'kg':''}${maxRM>0?' · ~'+fmt(maxRM)+'kg 1RM':''}`;
    /* ⚠️⚠️ LES PARENTHÈSES NE SONT PAS COSMÉTIQUES — elles corrigent un vrai défaut (ft-v1028).
       C'était écrit `ex.note ? '…' : '' + _intensiteBandeau(ex)`, que JavaScript lit
       `ex.note ? '…' : ('' + _intensiteBandeau(ex))`. 👉 **Un exercice qui portait une consigne
       PERDAIT son bandeau** — or ce bandeau ne porte pas que l'intensité : `seanceWarn` y met les
       🚫 exclusions et les 🛡️ blessures, c'est-à-dire la sortie du Gardien au niveau de la séance.
       Et ce sont précisément les exercices venus d'un PROGRAMME qui ont une consigne : l'avertissement
       disparaissait donc là où il était le plus attendu. Rien ne le signalait — pas d'erreur, juste
       un bloc absent. */
    const notePreview=(ex.note?`<div style="font-size:11.5px;color:var(--gold);font-style:italic;line-height:1.4;padding:0 10px 7px;word-break:break-word;" onclick="event.stopPropagation()">💬 ${(ex.note||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}${_tempoChip(ex)}</div>`:'')
      + _intensiteBandeau(ex);
    /* 🏋️ UX SÉANCE (16/10/2026, cadrage validé) — UNE CARTE REPLIÉE SE LIT, ELLE NE S'ENCOMBRE PLUS.
       Elle dit le nom, les séries faites et ce que ça représente ; un exercice FINI (plus aucune série de travail à
       faire, au moins une faite — `_exTermine`, la règle qui fait déjà avancer au suivant) porte la marque « terminé ».
       R30 — rien n'est retiré, tout est RANGÉ : ↑ ↓ sont dans le menu ⋯ de l'exercice (« Monter » / « Descendre »),
       📊 y est déjà (« Statistiques »), ✕ aussi (« Supprimer l'exercice », appui maintenu) ; ⚡ Super / 📉 Drop /
       📈 +% restent sur la carte OUVERTE, au moment où on fait l'exercice ; la poignée de glisser-déposer aussi.
       Une carte repliée n'est plus grisée (`opacity:.75`) : « les autres restent lisibles » (cadrage). */
    const _fini=!_groupMode&&!inGroup&&_exTermine(ex);
    const selStyle=isSelected?'box-shadow:inset 0 0 0 2px var(--orange);':'';
    const clickAttr=_groupMode
      ?` onclick="toggleGroupSelect(${ei})" style="cursor:pointer;${selStyle}"`
      :` onclick="toggleExBlock(${ei})" style="cursor:pointer;${selStyle}"`;
    return`<div class="ex-block ex-mini${_fini?' ex-fini':''}${inGroup?(isExpanded?' ss-active':' ss-inactive'):''}" id="ex-block-${ei}"${clickAttr}>`
      +`<div class="ex-hdr" style="pointer-events:${_groupMode||inGroup?'none':'all'};align-items:center;">`
      +_cThumbHtml
      +`<div style="flex:1;min-width:0;">`
      +`<div class="ex-name" style="font-size:14px">${_escNote(ex.name)}${_uniTag} <span style="color:${isSelected?'var(--orange)':'var(--t3)'};font-weight:400;font-size:13px">${_groupMode?(isSelected?'✓':'○'):'▸'}</span></div>`
      +`<div class="ex-meta">${inGroup?_groupStatusMeta(ex,posInGroup,groupSize):(summary||'0 série')}</div>`
      +`</div>`
      +(_fini?`<span class="ex-fini-b" data-fini="1" role="img" aria-label="Exercice terminé"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></span>`:'')
      +`</div>`
      +notePreview
      +`</div>`;
  }

  // Vue développée
  const _recLest=_recordLest(ex.name);   // D-164 : le record de lest (dérivé de l'historique, jamais mêlé aux records de charge), dit à côté du 1RM — seulement s'il existe
  const _exImgSrc=_exImg(ex.name);const hasLocalGif=!!_exImgSrc;
  // la vignette : la photo ou l'animation, sinon « Aucune illustration disponible » (24/10/2026) — plus de muscle deviné
  const _curSi=ex.sets.findIndex(x=>x&&!x.done);   // UX SÉANCE : la série à faire maintenant (affichage seul)
  const _notesPrev=_notesPrecedentes(ex);            // D-086 : commentaire de la dernière fois, SEULEMENT sur sa série exacte
  const _noteExPrev=_noteExPrecedente(ex);           // D-087 : la note générale de l'exercice la dernière fois (ou null)
  const _rowsHtml=ex.sets.map((set,si)=>{
    const p=prevAl[si], pv=(prevDet[si]&&prevDet[si].exact)?p:null;   // pv : ce qu'on AFFICHE ; p : la suggestion grise
    const _pk=_sugDet[si]?_sugDet[si].p:null;                         // la suggestion de CHARGE : seulement d'une source admissible (D-164, voir `_reprise`)
    const liveRM=set.kg&&set.reps?fmt(bz(set.kg,set.reps)):null;
    const _tt=set.type||'N', _tl=SET_TYPE_LABELS[set.type]||'Normal', _pn=_notesPrev[si];
    return`<div id="sr-wrap-${ei}-${si}">`
      +`<div class="set-row${set.done?' done-row':''}${si===_curSi?' set-cur':''}" id="sr-${ei}-${si}">`
      /* 🎨 D-086 (recette iPhone de Michel, 18/10) — LE TYPE A SA COLONNE, VISIBLE SUR CHAQUE SÉRIE.
         D-085 (décision G) l'avait posé en petit badge sur le numéro : une série normale n'affichait rien, et rien ne
         disait qu'on pouvait le changer — Michel ne l'a pas trouvé. Maintenant le numéro est du texte, puis une
         PASTILLE « N » / « É » / « X » sur chaque ligne, dans une cible d'appui de 44 × 44.
         ⛔ Même action qu'avant (`cycleType`, inchangé, avec son toast) ; mêmes ids (`tbtn-…`, `trm-…`) que lisent
         `updateRMLive` et les bancs. La pastille porte `.tbtn` + le type : ses couleurs et les modes daltoniens
         existants s'appliquent tels quels. Le 1RM garde SA colonne (D-085). */
      +`<div class="snum">${si+1}</div>`
      +`<button class="stype" onclick="cycleType(${ei},${si})" id="tbtn-${ei}-${si}" title="${_tl} — appuie pour changer le type" aria-label="Série ${si+1} : ${_tl} — appuie pour changer le type"><span class="tbtn ${_tt}">${_tt}</span></button>`
      /* D-086 — un commentaire de la dernière fois n'est plus écrit en petit dans la case (il s'y tassait sur 3-4
         lignes, et le REPLI de `_prevAligne` le recopiait sur les lignes en trop) : un point bleu le signale, l'appui
         sur « Précédent » l'affiche avec sa date et sa série (`openSetNote`). Rien n'est enregistré de plus. */
      +`<div class="sprev${_pn?' a-note':''}" onclick="openSetNote(${ei},${si})" style="cursor:pointer;" title="${_pn?'Commentaire de la dernière fois — touche pour le lire':'Ajouter une note'}">${pv?`<div class="sprev-v"><span class="sprev-n">${pv.reps}×${_pdcDe(pv)!==null?_pdcTxt(pv.pdc):(_kgConnu(pv.kg)?pv.kg:'?')}</span><wbr>${_prevTypeBadge(pv)}<wbr>${_prevRirBadge(pv)}</div>`:'<div class="sprev-v">—</div>'}${_setPrevNote(set,p)}${_pn?'<span class="sprev-pt" aria-hidden="true"></span>':''}</div>`
      +`<input class="sinp${set.reps===null?' sinp-nr':''}" type="number" value="${set.reps||''}" placeholder="${set.maxi?'max':(_pk?_pk.reps:(set.reps===null?'?':''))}"${set.reps===null?` title="${REPS_NON_RENSEIGNE} — saisis les répétitions"`:''} inputmode="numeric" step="1" enterkeyhint="next" onchange="upSet(${ei},${si},'reps',this.value)" oninput="_onRepsInput(this,${ei},${si})" onfocus="this.select();clearTimeout(_afTimer)" onkeydown="if(event.key==='Enter'){event.preventDefault();clearTimeout(_afTimer);const n=this.nextElementSibling;n.focus();n.select&&n.select();}">`
      +`<input class="sinp${_pdcDe(set)!==null?' sinp-pdc':''}" type="text" value="${_pdcDe(set)!==null?_pdcTxt(set.pdc):(set.kg||'')}" placeholder="${set.vide?'à vide':(_pk&&_pdcDe(_pk)!==null?_pdcTxt(_pk.pdc):(_pk&&_kgConnu(_pk.kg)?_pk.kg:''))}" inputmode="decimal" step="0.5" enterkeyhint="done" onchange="upSet(${ei},${si},'kg',this.value)" oninput="updateRMLive(${ei},${si})" onfocus="this.select()" onblur="_pdcFin(${ei},${si})" onkeydown="if(event.key==='Enter'){event.preventDefault();confirmSetAndNext(${ei},${si});}">`
      +`<div class="srm" id="trm-${ei}-${si}">${set.done&&set.rm1?'~'+fmt(set.rm1):liveRM?'~'+liveRM:''}</div>`
      +`<button class="chk${set.done?' done':''}" onclick="toggleSet(${ei},${si})">${set.done?'✓':''}</button>`
      +`</div>${_pdcStripHtml(ei,si,set)}</div>`;
  });
  const rows=_rowsHtml.join('');

  // ─── Override rendu si dropset actif ───────────────────────────────────────
  let useSetsHdr,useRows,useDropBanner='';
  if(ex.dropset){
    const {pct,direction}=ex.dropset;
    const isDown=direction==='down';
    const p0=_dropDebut(ex);                         // CC-01 : avant p0, des séries normales faites avant le dropset
    const curPi=ex.sets.findIndex((s,i)=>i>=p0&&!s.done);
    // D-086 : la ligne a 7 colonnes (le type a la sienne) — le libellé du palier couvre « Type » + « Précédent ».
    useSetsHdr=`<div class="sets-hdr"><span>#</span><span class="ds-lbl">Palier</span><span>Reps</span><span>KG</span><span></span><span>✓</span></div>`;
    useRows=ex.sets.map((set,si)=>{
      if(si<p0)return _rowsHtml[si];                // une série normale reste une série normale
      const isDone=set.done;
      const isCur=!isDone&&si===curPi;
      const label=si===p0?'Charge de départ':(isDown?`Drop −${pct}%`:`+${pct}%`);
      const isLast=si===ex.sets.length-1;
      const p=prevAl[si], _pk=_sugDet[si]?_sugDet[si].p:null;        // D-164 : la suggestion de CHARGE, d'une source admissible seulement (comme les autres lignes)
      if(isCur){
        return`<div id="sr-wrap-${ei}-${si}"><div class="set-row" id="sr-${ei}-${si}" style="background:rgba(255,109,0,.06);">`
          +`<div class="snum" style="color:var(--orange);font-weight:800;">${si+1}</div>`
          +`<div class="ds-lbl" style="font-size:10px;color:var(--orange);font-weight:700;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</div>`
          +`<input class="sinp" type="number" value="${set.reps||''}" placeholder="${_pk?_pk.reps:''}" inputmode="numeric" step="1" onchange="upSet(${ei},${si},'reps',this.value)" oninput="_onRepsInput(this,${ei},${si})" onfocus="this.select();clearTimeout(_afTimer)">`
          +`<input class="sinp${_pdcDe(set)!==null?' sinp-pdc':''}" type="text" value="${_pdcDe(set)!==null?_pdcTxt(set.pdc):(set.kg||'')}" placeholder="${set.vide?'à vide':(_pk&&_pdcDe(_pk)!==null?_pdcTxt(_pk.pdc):(_pk&&_kgConnu(_pk.kg)?_pk.kg:''))}" inputmode="decimal" step="0.5" onchange="upSet(${ei},${si},'kg',this.value)" oninput="updateRMLive(${ei},${si})" onfocus="this.select()">`   // D-164 : un palier dont la série porte un PDC (repris du programme ou de la dernière fois) le DIT, comme une série ordinaire
          +`<div></div>`
          +`<button class="chk" onclick="toggleSet(${ei},${si})"></button>`
          +`</div></div>`;
      }else{
        return`<div id="sr-wrap-${ei}-${si}"><div class="set-row${isDone?' done-row':''}" id="sr-${ei}-${si}" style="${!isDone?'opacity:.55;':''}">`
          +`<div class="snum">${si+1}</div>`
          +`<div class="ds-lbl" style="font-size:10px;color:${isDone?'#34D399':'var(--t3)'};flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</div>`
          +`<div style="text-align:center;font-size:13px;color:${isDone?'var(--t2)':'var(--t3)'};">${set.reps||'?'}</div>`
          +`<div style="text-align:center;font-size:14px;font-weight:700;color:${isDone?'var(--t1)':'var(--t3)'};">${_pdcDe(set)!==null?_pdcTxt(set.pdc):(set.kg||'—')}</div>`
          +`<div></div>`
          +`<div style="text-align:center;font-size:${isDone?'14':'10'}px;color:${isDone?'#34D399':'var(--t3)'};">${isDone?'✓':(isLast?'repos':'')}</div>`
          +`</div></div>`;
      }
    }).join('');
    useDropBanner=`<div style="display:flex;align-items:flex-start;gap:6px;padding:8px 10px;background:${isDown?'rgba(191,90,242,.07)':'rgba(0,230,118,.06)'};border-top:1px solid ${isDown?'rgba(191,90,242,.18)':'rgba(0,230,118,.18)'};">`
      +`<span style="font-size:12px;flex-shrink:0;">${isDown?'⬇️':'⬆️'}</span>`
      +`<span style="font-size:11px;color:var(--t2);line-height:1.4;">${isDown?'Baisse le poids sans repos — repos unique après le dernier drop.':'Monte le poids — repos normal entre les séries.'}</span>`
      +`</div>`;
  }else{
    /* 📋 D-093 — « Précédent ▾ » : un geste DISTINCT de la note de série (la case, elle, ouvre toujours la note). Seulement
       quand l'exercice a une dernière fois : sans historique, l'en-tête reste un simple titre. */
    const _pH=prev.length?`<span class="sprev-hw"><button class="sprev-h" onclick="event.stopPropagation();openDernieresSeances(${ei})" aria-label="Précédent — comparer les 4 dernières séances de l'exercice">Précédent ▾</button></span>`:'<span>Précédent</span>';
    useSetsHdr=`<div class="sets-hdr"><span>#</span><span>Type</span>${_pH}<span>Reps</span><span>KG</span><span>1RM</span><span>✓</span></div>`;
    useRows=rows;
  }

  // Bandeau "Suite" pour les exos dans un groupe
  const gt=ex.groupType||'super';
  const suiteColor=gt==='drop'?'#BF5AF2':gt==='pyramid-up'?'var(--green)':gt==='pyramid-down'?'var(--gold)':'var(--orange)';
  const suiteIcon=gt==='drop'?'📉':gt==='pyramid-up'?'📈':'→';
  const isLastInSuper=ex.group&&gt==='super'&&nextEi===null;
  const loopTgt=isLastInSuper?_firstUndoneMember(ex.group):null;
  const hasLoop=loopTgt!==null&&loopTgt!==ei;
  const suiteText=nextExName?`${suiteIcon} ${nextExName.length>24?nextExName.slice(0,22)+'…':nextExName}`:hasLoop?'↩ Tour suivant ⏱️':null;
  const suiteBanner=(ex.group&&suiteText)
    ?`<div style="display:flex;align-items:center;gap:6px;padding:5px 10px 2px;font-size:12px;font-weight:700;color:${suiteColor};">`
     +`<span>${suiteText}</span>`
     +`</div>`:`` ;

  return`<div class="ex-block${(!inGroup&&ei===_expandedEx)?' ex-actif':''}${inGroup?' ss-active':''}" id="ex-block-${ei}">`
    +`<div class="ex-hdr">`
    +(hasLocalGif?`<img src="${_exImgSrc}" draggable="false" onclick="toggleExGif(${ei},'${_escAttrJs(ex.name)}');event.stopPropagation()" style="width:48px;height:48px;object-fit:cover;border-radius:8px;flex-shrink:0;cursor:pointer;border:1px solid var(--sep);" loading="lazy">`:_vignetteSansIllu(48,ei,ex.name,''))
    +`<div style="flex:1;min-width:0;">`
    +`<div class="ex-name">${_escNote(ex.name)}${_uniTag} <span style="color:var(--t3);font-weight:400;font-size:13px">▾</span></div>`
    +``
    +`<div class="ex-meta">${doneSets.length}/${ex.sets.length} ${(ex.dropset&&!_dropDebut(ex))?'palier':'série'}${ex.sets.length>1?'s':''}${ex.dropset?' · '+(ex.dropset.direction==='down'?'⬇':'⬆')+ex.dropset.pct+'%':''}${vol>0?' · '+Math.round(vol)+'kg':''}${maxRM>0?' · 1RM ~'+fmt(maxRM)+'kg':''}${_recLest?' · lest max +'+fmt(_recLest.lest)+' kg':''}</div>`
    +`</div>`
    +`<div style="pointer-events:auto;flex-shrink:0;display:flex;align-items:center;gap:4px;" onclick="event.stopPropagation()">`
    +((!inGroup&&!ex.dropset&&exCount>1)?_gripHtml(ei):'')
    +`<button onclick="openExMenu(${ei},${hasLocalGif})" style="width:34px;height:34px;border-radius:10px;background:var(--bg3);border:1px solid var(--sep);font-size:18px;color:var(--t2);cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;letter-spacing:2px;line-height:1;">⋯</button>`
    +`</div></div>`
    +`<div id="ex-gif-${ei}" style="display:none;" data-open="0" data-loaded="0"></div>`
    +_intensiteBandeau(ex)          // ⚡ le calcul reste visible aussi dans la carte dépliée
    +_repsNrBandeau(ex)             // 🔢 correction D : « Non renseigné » — le programme n'écrit pas les reps, la personne les saisit
    +useSetsHdr
    +useRows
    +suiteBanner+useDropBanner
    +(()=>{
      const footBtn=ex.dropset
        ?`<button class="btn btn-bg2 btn-sm" style="flex:1;" onclick="openDropsetConfig(${ei},'${ex.dropset.direction}')">⚙️ Modifier paliers</button>`
        :`<button class="btn btn-bg2 btn-sm" style="flex:1;" onclick="addSet(${ei})">+ Série</button>${ex.sets.length>1?`<button class="btn-xs" style="color:var(--t3);transition:opacity .1s,transform .1s;" ontouchstart="_rmSetHoldStart(this,${ei});event.preventDefault()" ontouchend="_rmSetHoldEnd(this)" ontouchcancel="_rmSetHoldEnd(this)" onmousedown="_rmSetHoldStart(this,${ei})" onmouseup="_rmSetHoldEnd(this)" onmouseleave="_rmSetHoldEnd(this)">−</button>`:''}`;
      return`<div class="ex-foot">${footBtn}</div>`;
    })()
    +`<div style="display:flex;align-items:flex-start;gap:6px;padding:4px 8px 6px;border-top:1px solid var(--sep);" onclick="event.stopPropagation()">`
    +(_noteExPrev
      ?`<button class="exn-prev" id="exn-prev-${ei}" onclick="openExNotePrev(${ei})" title="Note de la dernière séance (${_dateNoteFR(_noteExPrev.date)}) — touche pour la lire" aria-label="Note de la dernière séance, du ${_dateNoteFR(_noteExPrev.date)} — touche pour la lire">💬<span class="exn-pt" aria-hidden="true"></span></button>`
      :`<span style="font-size:14px;color:var(--t3);padding-top:5px;flex-shrink:0;">💬</span>`)
    +`<textarea id="ex-note-${ei}" rows="1" placeholder="Note perso (trop léger, fatigue, douleur…)" oninput="saveExNote(${ei},this.value);this.style.height='auto';this.style.height=this.scrollHeight+'px'" style="flex:1;resize:none;overflow:hidden;border:none;background:transparent;color:var(--t2);font-size:12px;font-family:inherit;padding:4px 2px;line-height:1.4;min-height:26px;outline:none;caret-color:var(--red);">${(ex.note||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</textarea>`
    +_tempoChip(ex)   // 🐢 ce que l'app a COMPRIS de la consigne, à côté de la consigne elle-même
    +`</div>`
    +(!inGroup?(ex.dropset
      ?`<div style="display:flex;gap:5px;padding:2px 8px 8px;">`
        +`<button class="btn-xs" style="font-size:10.5px;color:var(--t3);border-color:var(--sep);padding:3px 8px;" onclick="removeDropset(${ei})">✕ Retirer dropset</button>`
        +`</div>`
      :`<div style="display:flex;gap:5px;padding:2px 8px 8px;">`
        +`<button class="btn-xs" style="font-size:10.5px;color:var(--orange);border-color:rgba(255,109,0,.3);padding:3px 8px;" onclick="createSupersetFrom(${ei})">⚡ Super</button>`
        +`<button class="btn-xs" style="font-size:10.5px;color:#BF5AF2;border-color:rgba(191,90,242,.3);padding:3px 8px;" onclick="openDropsetConfig(${ei},'down')">📉 Drop</button>`
        +`<button class="btn-xs" style="font-size:10.5px;color:var(--green);border-color:rgba(0,230,118,.3);padding:3px 8px;" onclick="openDropsetConfig(${ei},'up')">📈 +%</button>`
        +`</div>`)
      :`<div style="display:flex;align-items:center;gap:4px;padding:2px 8px 8px;">`
        +`<button class="btn-xs" style="font-size:11px;padding:3px 7px;${posInGroup===0?'opacity:.3;':''}" onclick="if(${posInGroup}>0)moveInGroup(${ei},-1)">↑</button>`
        +`<button class="btn-xs" style="font-size:11px;padding:3px 7px;${posInGroup===groupSize-1?'opacity:.3;':''}" onclick="if(${posInGroup}<${groupSize-1})moveInGroup(${ei},1)">↓</button>`
        +`<button class="btn-xs" style="font-size:10.5px;color:var(--t3);padding:3px 8px;" onclick="removeFromGroup(${ei})">↩ Retirer</button>`
        +`</div>`)
    +`</div>`;
}
// ─── HISTORIQUE EXERCICE ─────────────────────────────────────
function _getExHistory(name,n){
  const out=[];
  for(const sess of S.sessions){
    const ex=(sess.exs||sess.exercises||[]).find(e=>e.name===name);
    if(!ex)continue;
    const done=(ex.sets||[]).filter(s=>s.done!==false&&(s.kg||0)>0);
    if(!done.length)continue;
    out.push({date:sess.date||'',kg:Math.max(...done.map(s=>s.kg||0))});
    if(out.length>=n)break;
  }
  return out.reverse();
}
function _buildExHistChart(data){
  const W=320,H=110,PX=24,PT=22,PB=20;
  const kgs=data.map(d=>d.kg);
  const lo=Math.min(...kgs),hi=Math.max(...kgs);
  const range=hi===lo?Math.max(hi*0.1,5):hi-lo;
  const loAdj=hi===lo?lo-range/2:lo;
  const n=data.length;
  const px=i=>PX+(n>1?i*(W-2*PX)/(n-1):W/2-PX);
  const py=k=>PT+(1-(k-loAdj)/range)*(H-PT-PB);
  let s=`<svg width="100%" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible;">`;
  if(n>1){
    const area=`M${px(0)},${py(data[0].kg)} `+data.slice(1).map((d,i)=>`L${px(i+1)},${py(d.kg)}`).join(' ')+` L${px(n-1)},${H-PB} L${px(0)},${H-PB} Z`;
    s+=`<path d="${area}" fill="rgba(242,243,245,.06)"/>`;   // D-085 (décision J) : courbe de progression neutre
    const line=data.map((d,i)=>`${i===0?'M':'L'}${px(i)},${py(d.kg)}`).join(' ');
    s+=`<path d="${line}" fill="none" stroke="var(--t1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  data.forEach((d,i)=>{
    const cx=px(i),cy=py(d.kg);
    s+=`<circle cx="${cx}" cy="${cy}" r="4" fill="var(--t1)" stroke="var(--bg2)" stroke-width="2"/>`;
    const above=cy>PT+16;
    s+=`<text x="${cx}" y="${above?cy-9:cy+16}" text-anchor="middle" font-size="11" fill="var(--t1)" font-weight="700" font-family="system-ui,sans-serif">${d.kg}kg</text>`;
    const dl=d.date?d.date.split('-').slice(1).reverse().join('/'):'';
    s+=`<text x="${cx}" y="${H-3}" text-anchor="middle" font-size="10" fill="var(--t3)" font-family="system-ui,sans-serif">${dl}</text>`;
  });
  return s+'</svg>';
}
// ─── MENU CONTEXTUEL EXERCICE (⋯) ────────────────────────────────────────────
let _exMenuCtx=null;
// La feuille du bas partagée par le menu ⋯ d'un exercice et par « Supprimer une série » (D-173) : créée une fois, vidée et remplie par chacun.
function _ovExMenu(){
  let ov=document.getElementById('ov-ex-menu');
  if(!ov){
    ov=document.createElement('div');ov.className='overlay';ov.id='ov-ex-menu';
    ov.style.alignItems='flex-end';
    ov.onclick=e=>{if(e.target===ov)closeExMenu();};
    document.body.appendChild(ov);
  }
  return ov;
}
function openExMenu(ei,hasGif){
  const ex=S.wkt.exs[ei];if(!ex)return;
  _exMenuCtx={ei,nm:ex.name,hasGif:!!hasGif};
  const ov=_ovExMenu();
  const {nm}=_exMenuCtx;
  const safeNm=_escAttrJs(nm);
  const isCustom=(S.customExercises||[]).some(e=>e.n===nm);
  const hasUserPhoto=_hasUserPhoto(nm);
  const mRow=(icon,lbl,action)=>`<button onclick="${action}" style="display:flex;align-items:center;gap:14px;width:100%;padding:13px 18px;background:none;border:none;border-top:1px solid var(--sep);text-align:left;cursor:pointer;touch-action:manipulation;">`
    +`<span style="font-size:19px;width:26px;text-align:center;flex-shrink:0;">${icon}</span>`
    +`<span style="font-size:15px;color:var(--t1);font-weight:500;">${lbl}</span>`
    +`</button>`;
  ov.innerHTML=`<div style="width:100%;max-width:430px;background:var(--bg2);border-radius:16px 16px 0 0;padding-bottom:calc(8px + env(safe-area-inset-bottom,0px));box-shadow:0 -4px 30px rgba(0,0,0,.5);">`
    +`<div style="text-align:center;font-size:13px;font-weight:600;color:var(--t2);padding:13px 16px 11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-bottom:1px solid var(--sep);">${_escNote(nm)}</div>`
    +mRow('🔄','Remplacer l\'exercice',`openExPickerForReplace(${ei})`)
    +((ei>0 && !ex.group && !ex.dropset)?mRow('⚡','Superset avec l\'exercice du dessus',`closeExMenu();supersetWithPrev(${ei})`):'')
    /* 🏋️ UX SÉANCE (16/10) — ↑ ↓ quittent la carte repliée et viennent ICI (cadrage validé) : même propriétaire,
       `moveExBlock`, qui déplace le bloc entier (un superset reste d'un seul tenant) et ne fait rien en bord de liste.
       Les membres d'un superset gardent leurs flèches DANS le groupe (`moveInGroup`, carte ouverte). */
    +((!ex.group && ei>0)?mRow('⬆️','Monter',`closeExMenu();moveExBlock(${ei},-1)`):'')
    +((!ex.group && ei<S.wkt.exs.length-1)?mRow('⬇️','Descendre',`closeExMenu();moveExBlock(${ei},1)`):'')
    +(hasGif?mRow('🎬','Vidéo / Animation',`closeExMenu();toggleExGif(${ei},'${safeNm}')`):'')
    +(isCustom?mRow('✏️','Modifier l\'exercice',`closeExMenu();openEditCustomEx('${safeNm}')`):'')
    +mRow('📷',hasUserPhoto?'Changer la photo':'Ajouter une photo',`closeExMenu();changeExImg('${safeNm}')`)
    +(hasUserPhoto?mRow('🖼️','Voir la photo',`closeExMenu();_viewExPhoto('${safeNm}')`):'')
    +(hasUserPhoto?mRow('🗑️','Retirer la photo',`closeExMenu();removeExImg('${safeNm}')`):'')
    +mRow('📊','Statistiques',`closeExMenu();openExHistory('${safeNm}')`)
    +mRow('📋','4 dernières séances',`closeExMenu();openDernieresSeances(${ei})`)   // D-093 : la comparaison série par série
    +(_serieSupprimable(ex)?mRow('🧹','Supprimer une série…',`openSerieSuppr(${ei})`):'')   // D-173 : LA série choisie, pas la dernière
    +mRow('ℹ️','Types de série','closeExMenu();openTypeHelp()')
    +`<button ontouchstart="_rmHoldStart(this,${ei});event.preventDefault()" ontouchmove="event.preventDefault()" ontouchend="_rmHoldEnd(this)" ontouchcancel="_rmHoldEnd(this)" onmousedown="_rmHoldStart(this,${ei})" onmouseup="_rmHoldEnd(this)" onmouseleave="_rmHoldEnd(this)" style="display:flex;align-items:center;gap:14px;width:100%;padding:13px 18px;background:none;border:none;border-top:1px solid var(--sep);text-align:left;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;">`
    +`<span style="font-size:19px;width:26px;text-align:center;flex-shrink:0;">🗑️</span>`
    +`<div style="flex:1;"><div style="font-size:15px;color:var(--red);font-weight:500;">Supprimer l'exercice</div><div style="font-size:11px;color:var(--t3);margin-top:2px;">Maintenir appuyé pour confirmer</div></div>`
    +`</button>`
    +`<button onclick="closeExMenu()" style="display:flex;align-items:center;justify-content:center;width:calc(100% - 32px);margin:10px 16px 0;padding:12px;border-radius:12px;background:var(--bg3);border:none;font-size:15px;font-weight:700;color:var(--t2);cursor:pointer;touch-action:manipulation;">Annuler</button>`
    +`</div>`;
  ov.classList.add('open');
}
function closeExMenu(){const ov=document.getElementById('ov-ex-menu');if(ov)ov.classList.remove('open');}

/* 📊 ft-v1189 — LE GRAPHIQUE CONTREDISAIT L'ÉCRAN, ET MICHEL A CRU À UNE PERTE D'HISTORIQUE.
   Son message, capture à l'appui : « On a une perte d'historique. » ⛔ MESURÉ DANS SON PROPRE
   EXPORT : rien n'était perdu — ses 2 séries de 61 kg × 10 du 09/09 y étaient, intactes, sous
   l'ancien nom. Il venait de taper le 🔄 sans avoir encore tapé 💾 Enregistrer.
   ⭐⭐ LA CAUSE EST UNE SOURCE, PAS UN CALCUL : `_getExHistory` lit `S.sessions` — l'état
   ENREGISTRÉ — alors que la carte qu'il regardait vit dans `_sessEdits`, l'état EN COURS
   D'ÉDITION. Le 📊 ouvert depuis cette carte montrait donc les 5 dernières séances SANS celle
   qu'il avait sous les yeux. *Un chiffre qui contredit l'écran est indiscernable d'une perte de
   données* — et c'est bien ce qu'il a conclu, à juste titre.
   ⛔ ON NE MÉLANGE PAS LES DEUX SOURCES : afficher l'édition non enregistrée dans une courbe
   d'historique fabriquerait un point qui n'existe pas encore (R2 — un propriétaire par état).
   👉 On DIT ce qui manque au lieu de le deviner (R29 : informer sans décider). */
function _histSeanceNonEnregistree(name){
  try{
    if(typeof _sessEdits==='undefined'||!_sessEdits)return null;
    if(typeof _sessId==='undefined'||_sessId===null)return null;
    if(!(_sessEdits.exs||[]).some(e=>e.name===name))return null;      // pas cet exercice-là
    const sauv=(S.sessions||[]).find(s=>(s.ts||s.id)===_sessId);
    if(!sauv)return null;
    // La séance ENREGISTRÉE porte-t-elle déjà ce nom ? Si oui, la courbe est complète.
    if((sauv.exs||sauv.exercises||[]).some(e=>e.name===name))return null;
    return _sessEdits.date||'';
  }catch(e){ return null; }
}
function openExHistory(name){
  const data=_getExHistory(name,5);
  let el=document.getElementById('ov-ex-hist');
  if(!el){
    el=document.createElement('div');el.className='overlay';el.id='ov-ex-hist';
    el.style.alignItems='flex-end';
    el.onclick=e=>{if(e.target===el)closeExHistory();};
    document.body.appendChild(el);
  }
  const inner=data.length>=2?_buildExHistChart(data)
    :`<div style="text-align:center;padding:20px 0;color:var(--t3);font-size:13px;">Pas encore assez d'historique —<br>reviens après 2 séances !</div>`;
  // Progression des charges en % (1re → dernière séance affichée)
  let progHtml='';
  if(data.length>=2){
    const first=data[0].kg,last=data[data.length-1].kg;
    const diff=Math.round((last-first)*10)/10;
    const pct=first>0?Math.round((last-first)/first*1000)/10:0;
    const col=diff>0?'var(--green)':diff<0?'var(--red)':'var(--t2)';
    const arrow=diff>0?'📈':diff<0?'📉':'➖';
    progHtml=`<div style="text-align:center;margin:-2px 0 12px;font-size:13px;color:var(--t3);line-height:1.5;">`
      +`<b style="color:var(--t1)">${first} kg</b> → <b style="color:var(--t1)">${last} kg</b><br>`
      +`<span style="font-weight:800;color:${col};font-size:14px;">${arrow} ${diff>=0?'+':''}${diff} kg (${pct>=0?'+':''}${pct}%)</span> <span style="font-size:12px;">sur ${data.length} séances</span>`
      +`</div>`;
  }
  el.innerHTML=`<div style="width:100%;max-width:430px;background:var(--bg2);border-radius:16px 16px 0 0;padding:16px 16px 18px;box-shadow:0 -4px 30px rgba(0,0,0,.5);">`
    +`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">`
    +`<div style="font-weight:800;font-size:15px;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80%;">${_escNote(name)}</div>`
    +`<button onclick="closeExHistory()" style="width:30px;height:30px;border-radius:50%;background:var(--bg3);border:none;font-size:15px;color:var(--t2);cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;touch-action:manipulation;">✕</button>`
    +`</div>${_histBandeauNonEnregistre(name)}${progHtml}${inner}`
    +`<div style="font-size:11px;color:var(--t3);text-align:center;margin-top:6px;">Poids max · 5 dernières séances</div>`
    +`</div>`;
  el.classList.add('open');
}
function closeExHistory(){const el=document.getElementById('ov-ex-hist');if(el)el.classList.remove('open');}
/* 📋 « 4 DERNIÈRES SÉANCES » (brief « Séance » du 19/10/2026, D-093) — comparer sans quitter la séance.
   Michel, en recette : « Précédent » ne montre que la dernière fois ; il veut voir les 4 dernières séances où l'exercice a
   été fait, série par série. ⛔ LECTURE SEULE : ouvrir et fermer n'écrit rien (ni séance, ni historique, ni stockage).
   ⭐ CE QUI EST COMPARÉ : les séries de TRAVAIL, par RANG (la 1ʳᵉ avec la 1ʳᵉ…), chaque séance dans sa colonne, de la plus
   ancienne à la plus récente. Une série absente à ce rang = « — » : jamais une série répétée ni empruntée à une autre
   séance. Les échauffements restent consultables, À PART — ils ne se comparent pas au travail (même partage que
   `_prevAligneDetail`, R2). Deux séances du même jour = deux colonnes (« 1ʳᵉ », « 2ᵉ », dans l'ordre d'enregistrement,
   avec l'heure de début quand elle est connue). ⛔ AUCUN VERDICT : ni flèche, ni écart, ni pourcentage — 5 × 100 puis
   10 × 80 ne disent pas à eux seuls qui progresse (le format de répétitions a changé). La courbe des charges reste dans
   « Statistiques », qui ne change pas. */
const _P4_MAX = 4;
function _p4Serie(s){
  const n=(s.reps!==undefined&&s.reps!==null&&s.reps!=='')?s.reps:'?';
  return _escNote(String(n))+' × '+_escNote(_pdcDe(s)!==null?_pdcTxt(s.pdc):String((s.kg!==undefined&&s.kg!==null&&s.kg!=='')?s.kg:0));
}
function openDernieresSeances(ei){
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]; if(!ex) return;
  const liste=_seancesExercice(ex.name,_P4_MAX).slice().sort((a,b)=>_cmpSeances(b.sess,a.sess));   // la plus ancienne à gauche
  let ov=document.getElementById('ov-prev4');
  if(!ov){
    ov=document.createElement('div');ov.className='overlay';ov.id='ov-prev4';
    ov.style.alignItems='flex-end';
    ov.onclick=e=>{if(e.target===ov)closeDernieresSeances();};
    document.body.appendChild(ov);
  }
  const ech=_estPalierEch;   // R2 : « est-ce un palier d'échauffement ? » a déjà son propriétaire
  const nb=liste.length;
  const titre=nb>=2?nb+' dernières séances':(nb===1?'La dernière séance':_P4_MAX+' dernières séances');
  // Les en-têtes : la date ; le même jour, le rang d'enregistrement (1ʳᵉ, 2ᵉ…) et l'heure de début quand elle est connue.
  const parJour={}; liste.forEach(v=>{const d=String(v.sess.date||'');(parJour[d]=parJour[d]||[]).push(v);});
  const dateCourte=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?m[3]+'/'+m[2]:'?';};
  const libelle=v=>{const d=String(v.sess.date||''), memes=parJour[d]||[];
    if(memes.length<2) return {date:dateCourte(d), rang:'', h:''};
    const k=memes.indexOf(v)+1, h=v.sess.startHour;
    return {date:dateCourte(d), rang:k===1?'1ʳᵉ':k+'ᵉ', h:(h!==undefined&&h!==null&&h!==''&&!isNaN(+h))?(+h)+' h':''};};
  const cols=liste.map(v=>({v, l:libelle(v), trav:v.sets.filter(s=>!ech(s)), echs:v.sets.filter(ech)}));
  const nRangs=cols.reduce((m,c)=>Math.max(m,c.trav.length),0);
  let corps='';
  if(!nb){
    corps='<div class="p4-vide">Pas encore de séance avec cet exercice — elle apparaîtra ici après ta première séance.</div>';
  }else{
    const th=cols.map(c=>`<th class="p4-h" data-cle="${_escNote(String(c.v.sess.ts||c.v.sess.id||''))}"><span class="p4-d">${c.l.date}</span>${c.l.rang?`<span class="p4-rg">${c.l.rang}${c.l.h?' · '+c.l.h:''}</span>`:''}</th>`).join('');
    const cellule=s=>{
      const t=s.type||'N', x=(t!=='N'&&!ech(s))?`<span class="p4-t p4-t-${t==='X'?'x':'o'}">${_escNote(t)}</span>`:'';
      const r=_reserveHistoTxt(s);
      return `<td class="p4-c"><span class="p4-s">${_p4Serie(s)}</span>${x}${r?`<span class="p4-rir">${_escNote(r)}</span>`:''}${(s.note&&String(s.note).trim())?'<span class="p4-n" title="Note de série">💬</span>':''}</td>`;
    };
    const vide='<td class="p4-c" data-vide="1">—</td>';
    let lignes='';
    for(let k=0;k<nRangs;k++) lignes+=`<tr class="p4-r" data-rang="${k+1}"><th class="p4-k">${k+1}</th>${cols.map(c=>c.trav[k]?cellule(c.trav[k]):vide).join('')}</tr>`;
    const echRow=`<tr class="p4-ech"><th class="p4-k" title="Échauffements">É</th>${cols.map(c=>c.echs.length?`<td class="p4-ech-c">${c.echs.map(_p4Serie).join('<br>')}</td>`:'<td class="p4-ech-c" data-vide="1">—</td>').join('')}</tr>`;
    // Les notes, en lecture seule, chacune avec SA séance (et son rang le même jour) : notes de série puis note de l'exercice.
    const notes=[];
    cols.forEach(c=>{
      const ou=c.l.date+(c.l.rang?' ('+c.l.rang+')':'');
      c.trav.forEach((s,k)=>{const t=(s.note&&String(s.note).trim())||'';if(t)notes.push(`<div class="p4-note"><b>${ou}</b> · série de travail ${k+1} : « ${_escNote(t)} »</div>`);});
      c.echs.forEach((s,k)=>{const t=(s.note&&String(s.note).trim())||'';if(t)notes.push(`<div class="p4-note"><b>${ou}</b> · échauffement ${k+1} : « ${_escNote(t)} »</div>`);});
      const ne=(typeof c.v.ex.note==='string')?c.v.ex.note.trim():'';
      if(ne) notes.push(`<div class="p4-note"><b>${ou}</b> · note de l'exercice : « ${_escNote(ne)} »</div>`);
    });
    corps=`<div class="p4-wrap"><table class="p4-grille"><thead><tr><th class="p4-k"></th>${th}</tr></thead><tbody>${lignes}${echRow}</tbody></table></div>`
      +(notes.length?`<div class="p4-notes">${notes.join('')}</div>`:'')
      +'<div class="p4-leg">Une ligne = un rang de série de travail (1ʳᵉ, 2ᵉ…), de la séance la plus ancienne à la plus récente. « — » = pas de série à ce rang. Les échauffements sont à part (ligne É). X = échec ; « 0 ou échec » = noté avant la mise à jour du 19/10. 💬 = une note sur la série. Lecture seule.</div>';
  }
  ov.innerHTML=`<div class="p4-sheet">`
    +`<div class="p4-top"><div class="p4-tt"><div class="p4-titre">${titre}</div><div class="p4-ex">${_escNote(ex.name)}</div></div>`
    +`<button class="p4-fermer" onclick="closeDernieresSeances()" aria-label="Fermer">✕</button></div>`
    +corps+`</div>`;
  ov.classList.add('open');
}
function closeDernieresSeances(){const el=document.getElementById('ov-prev4');if(el)el.classList.remove('open');}
// Le bandeau qui explique le trou. ⛔ Il ne se montre QUE quand la courbe est réellement
// incomplète — pas « à chaque fois qu'une fenêtre est ouverte » : un avertissement permanent
// cesse d'être lu (R24/R25). Il NOMME la date, sinon on ne sait pas de quelle séance il parle.
function _histBandeauNonEnregistre(name){
  const d=_histSeanceNonEnregistree(name);
  if(d===null)return '';
  const jour=(typeof fmtD==='function'&&d)?fmtD(d):'';
  return `<div style="display:flex;gap:8px;align-items:flex-start;padding:9px 11px;margin-bottom:10px;border-radius:var(--r-sm);background:rgba(255,159,10,.10);border:1px solid rgba(255,159,10,.35);font-size:12.5px;color:var(--t2);font-weight:600;line-height:1.4;">`
    +`<span style="flex-shrink:0">⚠️</span><span>Ta séance${jour?' du '+jour:''} n'est <b>pas encore enregistrée</b> — elle n'apparaît donc pas dans cette courbe. Tape <b>💾 Enregistrer</b> pour l'y voir.</span></div>`;
}

/* 🐢 LA PASTILLE DE TEMPO — ce que l'app a COMPRIS, montré à côté de ce qui l'a produit.
   Pourquoi elle existe : `_tempoSec` (app.js) change désormais la durée et l'intensité comptées
   pour la série. **Un calcul qui change sans que rien ne le dise est indiscernable d'un bug** —
   et surtout, la personne ne pourrait pas corriger sa consigne si elle a été mal lue. C'est la
   doctrine du profil vivant appliquée ici : *ce qu'on ne montre pas ne peut pas être corrigé.*
   ⛔ UN SEUL RENDU pour les deux vues (repliée et dépliée) — deux copies divergeraient (R2).
   ⛔ ET ELLE SE TAIT quand rien n'est chiffrable : pas de pastille « — », pas de « 3 s/rep par
   défaut ». Une pastille absente veut dire « je n'ai rien lu », et c'est la vérité (R29). */
function _tempoChip(ex){
  const t=(typeof _tempoSec==='function'&&ex&&ex.note)?_tempoSec(ex.note):null;
  if(!t)return '';
  const v=(Math.round(t*10)%10===0)?String(Math.round(t)):String(t).replace('.',',');
  return `<div class="tempo-chip" title="Lu dans ta consigne — sert à estimer la durée et l'intensité de la série." onclick="event.stopPropagation()">🐢 ${v} s/rép</div>`;
}
// ── Note par série (dans la colonne « précédent ») ──
function _escNote(t){return (t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
// Échappe une valeur destinée à un '…' JS DANS un attribut "…" (ex. onclick="f('${_escAttrJs(nom)}')").
// D'abord échappement JS (backslash + apostrophe), puis échappement HTML d'attribut ("<>&) → aucune évasion possible.
function _escAttrJs(s){return String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
/* ⛔ D-086 (18/10/2026) — R30 : LA NOTE DE LA DERNIÈRE FOIS N'EST PLUS ÉCRITE ICI. Cette fonction l'affichait en
   italique 9,5 px sous la valeur « Précédent » (`p.note`) : elle s'y tassait sur 3 ou 4 lignes, et surtout le REPLI de
   `_prevAligne` (plus de séries qu'avant → on répète la dernière) la recopiait sur des lignes qui n'étaient PAS sa
   série — mesuré : la note de la 4ᵉ série d'avant s'affichait aussi sur la 5ᵉ ligne. Elle est maintenant signalée par
   un point bleu, sur sa série EXACTE seulement (`_notesPrecedentes`), et se lit dans `openSetNote` avec son origine.
   Reste ici la note que la personne écrit AUJOURD'HUI sur cette série (or), inchangée. */
function _setPrevNote(set,p){
  if(set&&set.note)return `<div style="font-size:9.5px;color:var(--gold);line-height:1.2;margin-top:2px;word-break:break-word;">💬 ${_escNote(set.note)}</div>`;
  return '';
}
/* 💬 D-086 — LE COMMENTAIRE DE LA DERNIÈRE FOIS, SÉRIE PAR SÉRIE, SANS JAMAIS LE PRÊTER À UNE AUTRE.
   Les commentaires vivent à deux niveaux (mesuré dans le code) : la note d'une SÉRIE (`set.note`, écrite par
   `saveSetNote`) et la note de l'EXERCICE (`ex.note`, le champ « Note perso »). Seule la première désigne une série ;
   la seconde n'est JAMAIS rattachée à une ligne ici (décision de Michel attendue sur où l'afficher).
   ⛔ Même séance que la colonne « Précédent » (`_prevSeance`), même rapprochement par rôle (`_prevAligneDetail`) — et
   seulement quand la série d'avant correspond EXACTEMENT : sur une ligne obtenue par repli, la valeur reste affichée
   comme avant, mais aucune note n'y est attachée. Lecture seule : rien n'est enregistré.
   Rend, par série d'aujourd'hui, `{texte, date, num, nom}` ou `null`. */
function _notesPrecedentes(ex){
  const v=ex&&_prevSeance(ex.name); if(!v) return (ex&&ex.sets||[]).map(()=>null);
  return _prevAligneDetail(v.sets, ex.sets).map(d=>{
    const t=(d.exact&&d.p&&typeof d.p.note==='string')?d.p.note.trim():'';
    if(!t) return null;
    return {texte:t, date:String(v.sess&&v.sess.date||''), num:(v.ex.sets||[]).indexOf(d.p)+1, nom:String(v.ex.name||'')};
  });
}
/* 💬 D-087 (décision de Michel, 18/10) — LA NOTE GÉNÉRALE DE L'EXERCICE LA DERNIÈRE FOIS, À CÔTÉ DE « NOTE PERSO ».
   Elle appartient à l'EXERCICE d'une séance (« Matériel Fitness Park », « pivot différent, charges non comparables »),
   jamais à une série : elle ne se mélange ni aux commentaires de série (`_notesPrecedentes`) ni au type N / É / X.
   ⛔ Même séance que la colonne « Précédent » (`_prevSeance`, R2) : la note explique les chiffres qu'on a sous les yeux.
   ⛔ LECTURE SEULE : rien n'est recopié, prérempli ni modifié dans la note du jour (`ex.note` de la séance en cours).
   ⚠️ Mesuré dans le code : le champ porte aussi la consigne d'un programme ou de Milo, recopiée au chargement
   (`_loadProgDayVraiment`, `_applyMiloSession`…) — c'est donc LA note de l'exercice telle qu'elle a été enregistrée.
   Rend `{texte, date, nom}` ou `null` (aucune note la dernière fois → aucun indicateur).
   🏷️ Brief « D-088 » (Michel, 18/10) : la fenêtre dit « Note de la dernière séance » — un nom NEUTRE, parce que ce texte peut être
   une observation personnelle, une indication de matériel, une consigne de programme ou de Milo, et qu'on ne devine PAS l'origine
   d'un texte en le lisant. Aucune provenance fiable n'existe pour la note elle-même (`_milo`, `progLabel` disent d'où vient
   l'EXERCICE, pas qui a écrit la note, que la personne peut avoir réécrite). ⛔ Le point reste même si le texte est identique à
   celui du champ du jour (la proposition de le masquer est écartée). */
function _noteExPrecedente(ex){
  const v=ex&&_prevSeance(ex.name);
  const t=(v&&v.ex&&typeof v.ex.note==='string')?v.ex.note.trim():'';
  return t?{texte:t, date:String(v.sess&&v.sess.date||''), nom:String(v.ex.name||'')}:null;
}
function openExNotePrev(ei){
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]; const np=ex&&_noteExPrecedente(ex); if(!np)return;
  let ov=document.getElementById('ov-ex-note-prev');
  if(!ov){ov=document.createElement('div');ov.className='overlay';ov.id='ov-ex-note-prev';ov.onclick=e=>{if(e.target===ov)closeExNotePrev();};document.body.appendChild(ov);}
  ov.innerHTML=`<div class="modal" style="max-width:360px;">
    <div class="modal-handle"></div>
    <div class="sn-prev" id="exn-prev-fiche"><div class="sn-prev-t">💬 Note de la dernière séance</div><div class="sn-prev-o">Séance du ${_dateNoteFR(np.date)} · ${_escNote(np.nom)}</div><div class="sn-prev-x" style="white-space:pre-wrap;">« ${_escNote(np.texte)} »</div></div>
    <div style="font-size:12px;color:var(--t3);text-align:center;margin-bottom:12px;">Lecture seule : ta note d'aujourd'hui ne change pas.</div>
    <button class="btn btn-bg2" style="width:100%;" onclick="closeExNotePrev()">Fermer</button>
  </div>`;
  ov.classList.add('open');
}
function closeExNotePrev(){const ov=document.getElementById('ov-ex-note-prev');if(ov)ov.classList.remove('open');}
// « 2026-10-16 » → « 16/10/2026 » ; une date illisible n'est pas réinventée.
function _dateNoteFR(d){ const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||'')); return m?m[3]+'/'+m[2]+'/'+m[1]:'date inconnue'; }
let _setNoteCtx=null;
function openSetNote(ei,si){
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si];if(!set)return;
  _setNoteCtx={ei,si};
  const _np=_notesPrecedentes(S.wkt.exs[ei])[si];   // D-086 : le commentaire de la dernière fois, s'il est à CETTE série
  let ov=document.getElementById('ov-set-note');
  if(!ov){ov=document.createElement('div');ov.className='overlay';ov.id='ov-set-note';ov.onclick=e=>{if(e.target===ov)closeSetNote();};document.body.appendChild(ov);}
  ov.innerHTML=`<div class="modal" style="max-width:360px;">
    <div class="modal-handle"></div>
    <div style="font-weight:800;font-size:16px;margin-bottom:3px;text-align:center;">💬 Note — série ${si+1}</div>
    <div style="font-size:12px;color:var(--t3);text-align:center;margin-bottom:12px;">Une info à retrouver la prochaine fois (réglage machine, sensation, technique…). Elle s'affichera dans « précédent ».</div>
    ${_np?`<div class="sn-prev" id="sn-prev"><div class="sn-prev-t">💬 Commentaire de la dernière fois</div><div class="sn-prev-o">Séance du ${_dateNoteFR(_np.date)} · série ${_np.num} · ${_escNote(_np.nom)}</div><div class="sn-prev-x">« ${_escNote(_np.texte)} »</div></div>`:''}
    <textarea id="set-note-ta" rows="3" style="width:100%;border-radius:10px;border:1px solid var(--sep);background:var(--bg3);color:var(--t1);padding:10px;font-size:15px;font-family:var(--font);resize:none;box-sizing:border-box;outline:none;" placeholder="Ex: cran 4 sur la machine, prise serrée, dos bien calé…">${_escNote(set.note)}</textarea>
    <div style="margin-top:12px;display:flex;gap:8px;">
      ${set.note?`<button class="btn btn-bg2" style="flex:1;color:var(--red);" onclick="deleteSetNote()">🗑 Retirer</button>`:''}
      <button class="btn btn-red" style="flex:2;" onclick="saveSetNote()">Enregistrer</button>
    </div>
  </div>`;
  ov.classList.add('open');
  setTimeout(()=>{const ta=document.getElementById('set-note-ta');if(ta)ta.focus();},80);
}
function closeSetNote(){const ov=document.getElementById('ov-set-note');if(ov)ov.classList.remove('open');_setNoteCtx=null;}
function saveSetNote(){
  if(!_setNoteCtx)return;const {ei,si}=_setNoteCtx;
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si];if(!set){closeSetNote();return;}
  const ta=document.getElementById('set-note-ta');const v=ta?ta.value.trim():'';
  if(v)set.note=v;else delete set.note;
  persist();closeSetNote();renderExBlocks();
  toast('Note enregistrée 💬','success');
}
function deleteSetNote(){
  if(!_setNoteCtx)return;const {ei,si}=_setNoteCtx;
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si];if(set)delete set.note;
  persist();closeSetNote();renderExBlocks();
  toast('Note retirée','info');
}

/* 🧭 S2 — LA VUE : L'EXERCICE OUVERT SURVIT À LA FERMETURE (arbitrage de Michel, 24/11/2026 ; réserve « la reprise ne doit pas se baser uniquement sur la dernière série validée »).
   Mesuré avant : à la réouverture l'exercice ouvert était TOUJOURS le dernier de la liste (`_expandedEx` n'était pas enregistré), même quand la personne était au milieu du 2ᵉ.
   ⭐ UNE SEULE DONNÉE, `S.wkt.vue = { i, n }` (rang + nom de l'exercice ouvert), dans la clé `ft4_wkt` EXISTANTE : aucune clé de stockage neuve, jamais envoyée au cloud (l'état de
   la séance en cours n'y part pas), absente de la séance enregistrée (`finishWorkout` choisit ses champs), disparue avec la séance. Un SEUL écrivain (`_vueMemoriser`, appelé par
   `renderExBlocks`, le passage obligé de tout chemin qui change l'exercice ouvert) ; calqué sur `_reposMemoriser` (SEANCE-REPOS-01) : il n'écrit QUE ce champ dans la séance du disque,
   seulement si c'est la MÊME séance (`runId`, sinon départ et date — un autre onglet qui a fini ou remplacé la séance n'est jamais écrasé), jamais `persist()` (qui relancerait la synchronisation
   à chaque carte ouverte), jamais en mode démo, et seulement quand la valeur CHANGE — jamais au 1ᵉʳ rendu d'une séance (afficher n'est pas modifier : une séance qu'on ne fait que regarder reste octet pour octet ce qu'elle était).
   Lecture (`_vueLire`, au 1ᵉʳ rendu seulement) : ① `vue` valide = le rang existe ET porte le même nom (un exercice supprimé ou déplacé invalide le pointeur plutôt que d'en viser un autre) →
   on rouvre CET exercice, tel que laissé ; ② sinon (séance commencée avant ft-v1269, pointeur périmé) → REPLI DÉRIVÉ : l'exercice de la série validée la plus récente (`set.at`), puis, s'il est
   terminé, le prochain à faire (jamais en arrière) ; ③ sinon le dernier exercice, comme avant. ⛔ AUCUN passage automatique à la reprise : on rouvre ce que la personne avait choisi. */
let _vuePremiere=true;
function _vueLire(){
  try{
    const w=S&&S.wkt, exs=w&&w.exs; if(!Array.isArray(exs)||!exs.length) return null;
    const v=w.vue;
    if(v&&typeof v==='object'&&Number.isInteger(v.i)&&exs[v.i]&&String(exs[v.i].name||'')===String(v.n||'')) return v.i;
    let bi=-1, best=-1;
    exs.forEach((e,i)=>(e&&e.sets||[]).forEach(s=>{ if(s&&s.done&&typeof s.at==='number'&&s.at>=best){ best=s.at; bi=i; } }));
    if(bi<0) exs.forEach((e,i)=>{ if(e&&(e.sets||[]).some(s=>s&&s.done)) bi=i; });          // séries sans horodatage : la dernière qui en a une de faite
    if(bi<0) return null;
    if(_resteAFaireEx(exs[bi])) return bi;
    for(let k=bi+1;k<exs.length;k++) if(_resteAFaireEx(exs[k])) return k;
    return bi;
  }catch(e){ return null; }
}
let _vueBase=null;   // la vue du PREMIER rendu de cette séance dans cette page : on l'AFFICHE, on ne l'écrit pas — afficher n'est pas modifier la séance (bancs « l'aide ne touche à RIEN », « abandon inchangé »)
function _vueMemoriser(){
  try{
    const w=(typeof S!=='undefined')?S.wkt:null; if(!w||!Array.isArray(w.exs)||!w.exs.length) return;
    const ex=w.exs[_expandedEx]; if(!ex) return;
    const v={i:_expandedEx,n:String(ex.name||'')};
    if(!_vueBase||_vueBase.w!==w){ _vueBase={w,i:v.i,n:v.n}; return; }   // 1ᵉʳ rendu de cette séance : rien n'est écrit
    if(_vueBase.i===v.i&&_vueBase.n===v.n) return;                // la vue n'a pas bougé depuis le dernier rendu
    _vueBase.i=v.i; _vueBase.n=v.n;
    if(w.vue&&w.vue.i===v.i&&w.vue.n===v.n) return;               // déjà rangée : aucune écriture
    w.vue=v;
    if(window._demoMode) return;                                  // personas de test : « plus aucune écriture locale », comme `persist()`
    const d=JSON.parse(localStorage.getItem('ft4_wkt')||'null');
    const meme=!!(d&&typeof d==='object'&&(d.runId&&w.runId?d.runId===w.runId:(d.startTs===w.startTs&&d.date===w.date)));
    if(!meme) return;                                             // une autre séance, ou plus de séance : on ne touche à rien
    d.vue=v; localStorage.setItem('ft4_wkt',JSON.stringify(d));
  }catch(e){}
}
function renderExBlocks(){
  const c=document.getElementById('wkt-exs');
  if(!S.wkt||!S.wkt.exs||!S.wkt.exs.length){
    /* ⚠️ CE MESSAGE DÉSIGNAIT UN BOUTON QUI NE S'APPELAIT PAS COMME ÇA (corrigé le 25/08) :
       il disait « + Ajouter un exercice » alors que le bouton portait « + Ajouter ». Michel :
       *« même le bouton ajouter n'est pas top, plutôt créer sa séance »*. Les deux disent
       désormais la même chose — et ils la disent en termes de ce qu'on VIENT FAIRE (créer une
       séance), pas de la mécanique (ajouter une ligne). */
    /* ⚠️ CE MESSAGE A DÛ ÊTRE RELU (ft-v1026) — il désignait « + Créer ma séance » comme LE
       chemin, alors qu'il y en a maintenant sept : le programme, les 5 types de séance, et
       lui. *Quand on ouvre une porte, on relit ce que disent les panneaux* — la même leçon
       qu'en ft-v1012, où le message envoyait faire un détour juste au-dessus du raccourci.
       ⛔ Et il RÉTRÉCIT : avec les cartes en dessous, l'écran n'est plus vide — un gros bloc
       de texte au milieu du rien était la réponse à un problème qui n'existe plus. */
    /* 🏋️ UX SÉANCE (16/10/2026) — PLUS DE MESSAGE ICI : avant la séance, l'écran porte « Séance libre » et
       « Programme » (index.html, `#log-avant`) — un 3ᵉ texte qui renverrait vers eux serait un panneau de plus à tenir
       juste (ft-v1012/ft-v1026 : deux fois, ce message a désigné un bouton qui n'existait plus). */
    c.innerHTML='';
    if(typeof renderLogFinish==='function')renderLogFinish(); // vide le bloc "Terminer la séance" (sinon fantôme après suppression/vidage)
    _renderEnteteSeance();return;
  }
  const exCount=S.wkt.exs.length;
  /* 🧭 S2 — LA REPRISE ROUVRE L'ÉCRAN TEL QU'ON L'A LAISSÉ (voir `_vueLire`). Seulement au PREMIER rendu d'une page ; tous les autres chemins qui vident `_expandedEx`
     (glisser-déposer, séance vidée…) gardent leur comportement d'avant (le dernier exercice). */
  if(_expandedEx===null&&_vuePremiere){ const r=_vueLire(); if(r!==null)_expandedEx=r; }
  _vuePremiere=false;
  if(_expandedEx===null||_expandedEx>=exCount)_expandedEx=exCount-1;
  _vueMemoriser();

  // Construire l'ordre de rendu (groupes = un seul bloc)
  const seen=new Set();
  const parts=[];
  S.wkt.exs.forEach((ex,ei)=>{
    if(seen.has(ei))return;
    if(ex.group && ex.groupType==='super'){
      const members=_ssMembers(ex.group);
      members.forEach(({i})=>seen.add(i));
      parts.push({type:'group',gid:ex.group,members});
    }else{seen.add(ei);parts.push({type:'single',ei});}
  });

  // Barre de contrôle
  const selCount=_selectedGroupExs.size;
  let topBar='';
  if(_groupMode){
    topBar=`<div style="display:flex;gap:8px;padding:0 0 10px;">`
      +`<button class="btn btn-bg2 btn-sm" style="flex:1;" onclick="toggleGroupMode()">Annuler</button>`
      +(selCount>=2
        ?`<button class="btn btn-sm ft-press" style="flex:2;background:var(--orange);border-color:var(--orange);color:#fff;" onclick="createSuperset()">⚡ Lier en supersérie (${selCount})</button>`
        :`<button class="btn btn-bg2 btn-sm" style="flex:2;opacity:.45;" disabled>Sélectionne 2+ exos</button>`)
      +`</div>`;
  }
  /* UX SÉANCE (16/10) — « ⊞ Tout dérouler » et « ⚡ Grouper » ont quitté cette rangée pour le menu ⋯ de la séance
     (`openWktMenu`, mêmes propriétaires `toggleExpandAll` / `toggleGroupMode`). La barre du MODE groupe, elle, reste
     ici : une fois le mode lancé, « Annuler » et « Lier » doivent être sous les yeux, à côté des cartes à cocher. */

  c.innerHTML=topBar+parts.map((part,pIdx)=>{
    if(part.type==='single') return _renderExHtml(part.ei,false,undefined,undefined,pIdx,parts.length);
    return _renderGroupHtml(part.gid,part.members,pIdx,parts.length);
  }).join('');
  // Notes d'exercice affichées EN ENTIER dès le départ (sinon tronquées à 1 ligne jusqu'au 1er tap)
  c.querySelectorAll('textarea[id^="ex-note-"]').forEach(ta=>{ta.style.height='auto';ta.style.height=ta.scrollHeight+'px';});
  renderLogFinish();
  _renderEnteteSeance();
}
// ⚠️ LA COLONNE « PRÉCÉDENT » DISAIT « 5×70 » SANS DIRE QUE C'ÉTAIT UN ÉCHAUFFEMENT (ft-v827).
// Retour de Michel, capture à l'appui : « là il n'y a rien de marqué, on ne sait pas si c'est de
// l'échauffement ou un exercice normal ». Et c'est le seul repère qu'on a EN SÉANCE pour savoir
// quoi charger : sans le type, « 5×70 » peut être une série de travail comme une mise en route,
// et on ne peut rien en déduire.
// ⭐ L'INFORMATION ÉTAIT DÉJÀ LÀ : `getPrev` rend les séries COMPLÈTES, avec leur `type`. Le rendu
// n'en gardait que `reps×kg`. Encore une fois, la donnée existait et n'atteignait pas l'écran.
// Le badge reprend la couleur du bouton Type de la même ligne, pour qu'on lise la même chose des
// deux côtés.
function _prevTypeBadge(p){
  const t=p&&p.type;
  if(!t||t==='N') return '';                                  // série normale → rien, pas de bruit
  const col={'É':'var(--blue)','W':'var(--blue)','X':'var(--red)','E':'var(--red)','D':'#BF5AF2'}[t]||'var(--t3)';
  // D-086 : marqueur plus lisible (11 px au lieu de 9) — même lettre, même couleur (`var(--blue)` / `var(--red)`).
  return `<sup style="font-size:11px;font-weight:800;color:${col};margin-left:2px;line-height:0;">${t}</sup>`;
}

/* 💪 CE QUE LE RIR SERT VRAIMENT : le revoir LA FOIS D'APRÈS (ft-v1038).
   Noter « il m'en restait 2 » n'a aucune valeur sur le moment — la valeur est de le RELIRE
   avant de refaire la série : *« la dernière fois, 8×80 avec 2 en réserve »* dit s'il faut
   monter, et de combien. C'est la promesse du produit appliquée à une série (`VISION`).
   ⛔ Un `X` porte DÉJÀ son badge rouge via `_prevTypeBadge` : on ne réécrit pas « échec » à
   côté, ce serait la même information deux fois sur la même ligne (R2/R19). */
/* 4 = « 4 ou plus » — au-delà, la précision n'apporte rien. En RPE, ce cran devient « ≤6 ».
   ⛔ Déclaré AVANT ses usages : `_prevRirBadge` et `_rirDeSet` le lisent tous les deux. */
const RIR_MAX = 4;
function _prevRirBadge(p){
  const n=_rirDeSet(p);
  if(n===null||(p&&p.type==='X')) return '';
  /* D-093 : un ancien 0 (tapé sur l'ancien bouton « échec ») se lit « 0/X » — « 0 ou échec », en court. */
  if(_rir0Ambigu(p)) return `<span class="prev-rir" title="0 ou échec — noté avant la mise à jour du 19/10">·${_estRpe()?'@10':'0'}/X</span>`;
  return `<span class="prev-rir">·${_reserveBadgeTxt(n)}</span>`;
}

/* 💪 LE RIR — « il t'en restait combien ? » (27/08/2026, ft-v1038)
   Demande de Michel après la discussion sur le « lourd » : *« on ajoute le RIR alors »*.

   ⛔⛔ POURQUOI C'ÉTAIT UN TROU, ET IL EST MESURÉ : `DISC_CADRE.echec` dit la règle **par
   discipline** — *« JAMAIS à l'échec »* en force athlétique, *« 1 à 3 répétitions en réserve »*
   en musculation, *« 0 à 2 sur les dernières séries »* en bodybuilding — et **Milo la reçoit**.
   Mais **RIR et RPE n'existaient nulle part dans l'app** : zéro occurrence. *On lui demandait de
   juger une réserve qu'on ne mesure jamais.* C'est **R8** dans sa forme la plus pure — une
   consigne qui NOMME une source absente du contexte.

   ⭐⭐ ET LE DEMI-SYSTÈME EXISTAIT DÉJÀ : le tag **`X` = Échec** (`SET_TYPE_LABELS`) dit
   « cette série est allée à l'échec ». Il pilote déjà le repos (240 s) et les avertissements.
   ⚠️⚠️ **CETTE LIGNE DISAIT « c'est-à-dire RIR 0 » — C'EST FAUX, corrigé en ft-v1154** (Michel :
   *« X et RIR 0 ne doivent surtout pas être considérés comme la même donnée »*). Gardée ici avec
   sa correction plutôt que réécrite : c'est cette phrase-là qui s'est propagée dans le prompt de
   Milo, dans l'aide et dans l'export CSV pendant dix jours. ⛔ On n'écrit donc PAS un second système à côté : `X`
   reste le tag, `rir` est la graduation, et **une seule fonction répond à la question** — sans
   quoi les deux diraient un jour des choses différentes sur la même série (R2).

   ⛔ RIEN N'EST OBLIGATOIRE : `null` veut dire « je n'ai pas noté », et ce n'est PAS 0. Un RIR
   absent ne doit jamais être compté comme un échec (R29 : on ne devine pas ce qui touche la
   personne — ici, ça changerait ce que Milo lui dit de son entraînement). */
/* ⛔⛔ CORRECTION DE FOND (06/09/2026, ft-v1154) — UN `X` N'EST PLUS UN RIR DE 0.
   Décision de Michel, mot pour mot : *« X et RIR 0 ne doivent surtout pas être considérés comme
   la même donnée. Le RIR 0 est une série RÉUSSIE à la limite ; le X indique qu'une répétition
   prévue/tentée a effectivement ÉCHOUÉ. »*
   ⭐ Son exemple, à garder : *95 kg × 3 au développé couché. Tu réussis la 3ᵉ mais tu sais que la
   4ᵉ ne passerait pas → 95×3 @ RIR 0. Si tu TENTES la 4ᵉ et qu'elle ne passe pas → c'est un X.*
   👉 ***Le X est donc un cran AU-DELÀ de RIR 0*** — un « RIR −1 » qui n'existe pas dans l'échelle
   (0 à 4). Le faire retomber sur 0 écrasait la différence dans la donnée elle-même.
   ⛔ ET LE FAIRE RENDRE `null` NE PERD RIEN, parce que la question n'est pas la même et qu'elle a
   déjà son propriétaire : « combien en réserve ? » appartient à `rir`, « la série est-elle allée
   à l'échec ? » appartient au TAG `type==='X'` (R2 — deux questions, deux propriétaires).
   ⚠️ CE QUI SERAIT FAUX : lire ce `null` comme « effort inconnu ». Un X est au contraire l'effort
   le MIEUX connu — c'est `_effortConnu()` qui répond à cette question-là, pas celle-ci.
   ⚠️ ft-v1038 disait l'inverse (« l'échec EST un RIR de 0 ») et c'était écrit ici, dans le prompt
   de Milo et dans l'aide : les trois sont corrigés ensemble, sinon le suivant lit la version
   périmée et la « répare » (R23). */
/* 🏋️ « CETTE SÉRIE EST-ELLE UNE VRAIE SÉRIE DE TRAVAIL ? » — un propriétaire, créé le 14/09/2026.
   ⛔⛔ IL N'EN EXISTAIT AUCUN, ET C'EST MESURÉ : le test `type==='É'||type==='W'` est retapé
   **18 fois dans 4 fichiers** (`log.js`, `coach.js`, `setup.js`, `state.js`). *Une règle écrite
   dix-huit fois n'est pas une règle, c'est dix-huit occasions de diverger* (**R2**).
   ⚠️ ⛔ ET ON NE REBRANCHE PAS LES 18 : hors périmètre de ce chantier. Ce propriétaire ne sert
   pour l'instant qu'au RIR. *Créer le propriétaire coûte une fonction ; refactorer 18 sites au
   milieu d'un correctif ciblé coûte un diff qu'on ne sait plus relire.* Les autres viendront
   quand ils auront leur propre raison de bouger.

   ⭐⭐ LE CAS `'E'` (SANS ACCENT) EST LE PLUS INTÉRESSANT, ET IL SE RÉSOUT SANS ÊTRE TRANCHÉ.
   Mesuré : ce type a **trois lectures contradictoires** dans le code servi — migré en `X`
   (`state.js`), ignoré **comme un échauffement** (`state.js`, `coach.js`), et reposé **comme un
   `X`** (`log.js`, 240 s). 👉 *Or pour la question posée ici, l'ambiguïté ne change RIEN* :
   échauffement **ou** échec, dans les deux cas ce n'est pas une série de travail analysable.
   ⛔ On l'exclut donc **sans prétendre résoudre sa sémantique** — ce serait un autre chantier,
   et le trancher ici serait décider à la place de Michel sur une donnée qu'on n'a pas mesurée.

   ⚠️ ET `'W'`/`'E'` SONT TOUJOURS ATTEIGNABLES, ce n'est pas de la prudence décorative : la
   migration `W→É, E→X, D→N` est **one-time** (drapeau `ft4_stmig1`). Une restauration cloud d'un
   vieux compte réintroduit donc ces valeurs **après** que le drapeau soit posé. ⛔ On ne touche
   pas à la migration (hors périmètre, décision ft-v1209) : on lit défensivement.

   ⛔ LE CARDIO N'EST PAS LISTÉ ICI, ET C'EST VOLONTAIRE : il n'est **pas une série**. Il vit dans
   `S.wkt.cardio` / `S.wkt.cardioAvant`, jamais dans `exs[].sets[]` — il ne peut donc pas
   atteindre cette fonction. *Ajouter un garde contre un cas qui ne peut pas se produire ferait
   croire au suivant qu'il le peut.* (Le `type:'CARDIO'` qu'on voit dans l'export CSV est un
   LIBELLÉ fabriqué pour la ligne, pas un type stocké.) */
function _serieDeTravail(set){
  if(!set) return false;
  const t=set.type;
  return t!=='É' && t!=='W' && t!=='E' && t!=='X';
}
/* 💪 COMBIEN EN RÉSERVE ? — et depuis le 14/09/2026 la réponse est `null` dès que la série n'est
   pas une vraie série de travail.
   ⛔⛔ LE DÉFAUT CORRIGÉ EST REPRODUCTIBLE EN DEUX GESTES, il n'est pas théorique : on note un RIR
   sur une série `N` (la barre de repos le demande), puis on tape la pastille de type — `cycleType`
   change le type et **ne touche pas au `rir`**. La série devient `É` en gardant `rir:2`, et ce 2
   partait dans le contexte de Milo (`É 60×10 RIR2`) **et** dans l'export CSV.
   👉 *Le RIR d'un échauffement n'a aucun sens pour l'analyse* — et c'est ici que ça se règle,
   parce qu'un seul endroit lit cette donnée pour tout le monde.
   ⭐ CE QUI EST GRATUIT AU PASSAGE : l'export (`setup.js`) appelle déjà ce propriétaire, donc il
   cesse d'exposer le RIR sur un `É` **sans qu'une ligne de `setup.js` ne bouge**. *C'est
   exactement ce qu'achète un propriétaire.*
   ⛔ ON N'EFFACE PAS LA VALEUR STOCKÉE, et c'est une décision : `cycleType` reste intact. Effacer
   serait une perte SILENCIEUSE — quelqu'un qui bascule `N → É → N` pour corriger une erreur de
   frappe retrouverait son RIR ; avec un effacement, il l'aurait perdu sans jamais l'apprendre
   (**R29** : le coût de l'erreur n'est pas symétrique). La lecture suffit à fermer la fuite. */
function _rirDeSet(set){
  if(!set) return null;
  if(!_serieDeTravail(set)) return null;  // ⛔ PAS 0 : le tag `X` porte l'échec, `rir` la réserve
  const v=set.rir;
  if(v===null||v===undefined||v==='') return null;
  const n=Math.round(+v);
  return (n>=0&&n<=RIR_MAX)?n:null;
}
/* ⭐ « SAIT-ON CE QUE CETTE SÉRIE A COÛTÉ ? » — ft-v1154, et c'est une question DIFFÉRENTE de
   « combien en réserve ? ». Deux façons de le savoir : un RIR noté, ou le tag `X` (échec).
   ⛔ Un seul propriétaire (R2) : sans lui, chaque appelant réécrirait `_rirDeSet(x)!==null ||
   x.type==='X'` et l'un d'eux finirait par oublier la moitié `X` — c'est-à-dire par sous-compter
   exactement les séries les plus dures, celles dont l'effort est le mieux connu. */
function _effortConnu(set){
  if(!set) return false;
  if(set.type==='X') return true;
  return _rirDeSet(set)!==null;
}

/* 🎚️ LE RPE — UN CHANGEMENT DE VOCABULAIRE, PAS UN 2ᵉ SYSTÈME (28/08/2026, ft-v1046)
   Michel avait différé le RPE le 27/08, avec son critère : *« pour le RPE en général, c'est des
   gens qui connaissent bien qui connaissent le RPE et ils utilisent bien »*. Donc **optionnel et
   discret** — jamais une question posée à quelqu'un qui n'a pas demandé.

   ⛔⛔ ET LA DÉCISION QUI TIENT TOUT : **RIEN N'EST STOCKÉ EN PLUS.** RPE et RIR sont la même
   mesure inversée (`RPE = 10 − RIR`), donc `set.rir` reste le **seul propriétaire** et le RPE
   n'est qu'un **affichage**. Deux champs finiraient par se contredire sur la même série, et on
   ne saurait plus lequel croire (**R2**). *Changer d'échelle ne change pas ce qui a été mesuré :
   quelqu'un qui bascule retrouve son historique traduit, pas effacé.*

   ⚠️ LIMITE ÉCRITE PLUTÔT QUE TUE : notre réserve est **entière** (0 à 4), donc le RPE va de
   **6 à 10 sans demi-points**. Les 9,5 du barème existent bel et bien — mais on ne les **mesure**
   pas, et les afficher serait une fausse précision (**R29**). Descendre le stockage au demi-point
   abîmerait le RIR pour tout le monde ; si ça manque un jour, c'est un arbitrage de Michel.

   ⛔ L'ORDRE DES BOUTONS S'INVERSE, ET C'EST VOULU : en RIR on va de l'échec vers la réserve
   (0 → 4), en RPE on va du plus léger vers le maximum (6 → 10), parce que **c'est comme ça que
   le barème se lit**. Quelqu'un qui a choisi le RPE le lit dans ce sens-là ; lui imposer l'ordre
   de l'autre échelle annulerait le bénéfice d'avoir choisi. */
function _echelleReserve(){ return (S.echelleReserve==='rpe')?'rpe':'rir'; }
function _estRpe(){ return _echelleReserve()==='rpe'; }
/* ⭐ LA CONVERSION N'A QU'UN SEUL ENDROIT. Elle est triviale, et c'est justement pour ça qu'elle
   serait recopiée partout si on ne la nommait pas — puis un jour l'une des copies dirait 9. */
function _rpeDeRir(n){ return (n===null||n===undefined)?null:(10-n); }

/* Le libellé COURT d'un cran (les boutons de la barre de repos).
   ⛔ UN CRAN QUI N'EN EST PAS UN NE PRODUIT RIEN. Avant ft-v1195, `null` sortait « 10 » en RPE —
   c'est-à-dire l'affirmation « série à l'échec » pour une série que PERSONNE n'a notée, la
   confusion exacte que ft-v1154 a corrigée partout ailleurs. Un blanc se voit ; un chiffre
   crédible et faux ne se voit pas (R29). Inatteignable aujourd'hui (les appelants bornent n),
   d'où le choix de le rendre inoffensif plutôt que de compter sur eux pour toujours. */
/* ⛔⛔ D-093 (recette iPhone de Michel, 19/10/2026) — R30 : LE BOUTON « 0 » NE S'APPELLE PLUS « échec ».
   Il écrivait `rir:0` sous le mot « échec » : un RIR 0 RÉUSSI et un vrai échec se notaient par le MÊME geste, alors que
   ft-v1154 avait tranché que ce sont deux données (le tag `X` porte l'échec, `rir` la réserve). L'échec a maintenant
   SON bouton, « Échec », qui pose le tag `X` (décision de Michel : une seule donnée pour l'échec) ; « 0 » dit 0. */
function _reserveBoutonTxt(n){
  const rpe=_rpeDeRir(n);
  if(rpe===null) return '';
  if(_estRpe()) return (n>=RIR_MAX?'≤'+_rpeDeRir(RIR_MAX):String(rpe));
  return (n>=RIR_MAX?RIR_MAX+'+':String(n));
}
/* 🏷️ D-093 — « QUELLE QUESTION LA RÉPONSE A-T-ELLE EUE ? » `rirV:2` = réponse donnée au sélecteur à six choix
   (Échec | 0 | 1 | 2 | 3 | 4+), où « 0 » ne peut plus vouloir dire « échec ». Sans lui, un 0 ne se distingue pas d'un 0
   tapé sur l'ancien bouton « échec ». ⛔ Les anciennes réponses ne sont NI réécrites NI reclassées (décision de Michel) :
   un ancien 0 se lit « 0 ou échec » — l'app ne devine pas lequel des deux c'était (R29). */
const RIR_V = 2;
function _rirReponseNouvelle(set){ return !!(set && (+set.rirV)>=RIR_V); }
function _rir0Ambigu(set){ return _rirDeSet(set)===0 && !_rirReponseNouvelle(set); }
/* Le libellé LONG d'une réserve dans un historique (détail d'une séance, « 4 dernières séances ») : « RIR 2 », « RIR 4+ »,
   « 0 ou échec » pour un ancien 0 ; en RPE « RPE 8 », « RPE ≤6 », « RPE 10 ou échec ». Rien pour un `X` (son type le dit),
   un échauffement ou une série non notée — jamais un chiffre inventé. Un seul propriétaire pour tous les historiques (R2). */
function _reserveHistoTxt(set){
  const n=_rirDeSet(set);
  if(n===null) return '';
  if(_estRpe()) return 'RPE '+(n>=RIR_MAX?'≤'+_rpeDeRir(RIR_MAX):String(_rpeDeRir(n)))+(_rir0Ambigu(set)?' ou échec':'');
  if(_rir0Ambigu(set)) return '0 ou échec';
  return 'RIR '+(n>=RIR_MAX?RIR_MAX+'+':String(n));
}
/* La question posée dans la barre de repos. ⛔ Elle NOMME l'échelle : sans ça, « 8 » veut dire
   deux choses opposées selon le réglage, et personne ne peut savoir laquelle. */
function _reserveQuestion(){
  return _estRpe()?'C\'était quel RPE ?':'Il t\'en restait combien ?';
}
function _reserveEchecTxt(){
  /* ⛔ ft-v1154 : plus de « 0 en réserve » ni de « RPE 10 » — une répétition a été TENTÉE et n'est
     pas passée, ce qui est au-delà de RIR 0 (donc au-delà de RPE 10). Dire le fait, pas un chiffre
     qui serait faux d'un cran. */
  return 'Série à l\'échec — une répétition n\'est pas passée';
}
/* Le badge de la colonne « précédent ». ⭐ `@8` est la notation standard du RPE (« 80×8 @8 ») —
   on emprunte la convention du milieu plutôt que d'en inventer une. */
function _reserveBadgeTxt(n){
  const rpe=_rpeDeRir(n);
  if(rpe===null) return '';
  if(_estRpe()) return '@'+(n>=RIR_MAX?'≤'+_rpeDeRir(RIR_MAX):String(rpe));
  return (n>=RIR_MAX?RIR_MAX+'+':String(n))+'r';
}
/* ⛔⛔ `_rirTxt` A ÉTÉ RETIRÉE ICI LE 12/09/2026 (ft-v1195) — R30 : un retrait s'écrit avec sa
   raison, sinon quelqu'un le « répare » dans six mois.
   Elle donnait le libellé LONG d'un cran (« 2 en réserve », « RPE 10 (échec) »). Mesuré : elle
   n'a JAMAIS été appelée par l'app — née sans appelant en ft-v1038, et `10-n` n'apparaissait dans
   aucun écran. Son seul lecteur était un témoin du banc, qui croyait vérifier le libellé d'échec
   affiché en RPE alors que l'écran passe par `_reserveEchecTxt()` (`BUGS.md` §58).
   ⛔ ET ELLE ÉTAIT PÉRIMÉE DEUX FOIS : elle rendait « échec » pour un RIR 0 et « RPE 10 (échec) »
   en RPE — précisément ce que ft-v1154 a corrigé (*« X et RIR 0 ne doivent surtout pas être
   considérés comme la même donnée »*). Une fonction morte ne se met pas à jour : elle attend
   qu'on la rebranche pour dire une chose fausse. */
/* 🎯 « PRÉCÉDENT » SE LIT PAR RÔLE, PAS PAR POSITION (15/08/2026)
   Capture de Michel, en séance : *« regarde y'a pas une couille là ? »*. Sur ses 6 lignes, les 3
   premières sont une MONTÉE EN CHARGE que l'app venait d'ajouter (5×27,5 · 3×37,5 · 2×50), et la
   colonne Précédent y affichait « 10×52 · 10×56 · 10×60 » — c'est-à-dire ses vraies SÉRIES DE
   TRAVAIL de la dernière fois, collées en face d'un échauffement.
   ⚠️ ET LE PIRE EST PLUS BAS : en insérant 3 lignes en haut, l'app décale TOUT. Sa 1ʳᵉ série de
   travail du jour (8×58) était comparée à la 4ᵉ série d'avant (10×60) au lieu de la 1ʳᵉ (10×52) —
   soit **8 kg d'écart sur le repère qui sert justement à décider quoi charger**.
   *C'est l'app elle-même qui provoque le décalage, en ajoutant les paliers qu'on lui a demandé
   d'ajouter.* R14 : un comportement juste dans un contexte (les séries se suivaient) devient faux
   dans l'autre (on en insère au début). Le rapprochement se fait donc sur le RÔLE de la série :
   échauffement ↔ échauffement, travail ↔ travail, chacun dans son ordre.
   ⚠️ Et si la dernière fois ne contient aucun échauffement (le cas le plus courant — presque
   personne ne les note), la ligne reste VIDE : mieux vaut un tiret qu'un repère faux (R29). */
/* D-086 — UN SEUL PROPRIÉTAIRE DU RAPPROCHEMENT (R2) : `_prevAligneDetail` dit en plus, pour chaque ligne, si la série
   d'avant lui correspond EXACTEMENT (`exact`) ou si elle vient du REPLI (la dernière, répétée). La colonne « Précédent »
   garde ses valeurs telles quelles (`_prevAligne`, mêmes 8 appelants) ; seul le commentaire exige `exact`. */
function _prevAligneDetail(prev, sets){
  const ech = s => !!(s && (s.type==='É' || s.type==='W'));
  const pe=[], pt=[];
  (prev||[]).forEach(s=>{ (ech(s)?pe:pt).push(s); });
  let ie=0, it=0;
  const base=(sets||[]).map(s=>{
    if(ech(s)){ const x = pe[ie]; const p = x || pe[pe.length-1] || null; ie++; return {p, exact:!!x}; }
    const x = pt[it]; const p = x || pt[pt.length-1] || null; it++; return {p, exact:!!x};
  });
  /* 🧵 D-163 × D-171 × D-173 (assemblage, 16/11/2026) — UNE SÉRIE RETROUVE SA SÉRIE D'AVANT PAR IDENTITÉ (`sid`) quand la séance d'avant en porte, jamais par sa seule position.
     Le chargement d'un jour (`_seriesAvant`) le fait déjà pour les VALEURS ; cette fonction, elle, rapprochait encore par RÔLE et par ORDRE : après qu'une série a été déplacée dans l'éditeur (D-171) ou qu'une
     série du milieu a été supprimée (D-173), la colonne « Précédent », la suggestion grise du champ de charge et le « commentaire de la dernière fois » montraient ceux de la VOISINE — et valider une série à charge
     vide REPRENAIT cette suggestion : un zéro écrit devenait « PDC−20 », celui d'une autre série (D-164 : un PDC n'est jamais attribué que par un choix). Même source de vérité (R2) que `_seriesAvant`.
     ⛔ Seules les séries qui portent un `sid` (celles d'un jour de programme) sont concernées ; une série ajoutée en séance, ou une séance d'avant sans identités, garde le rapprochement par rôle d'avant (à l'octet).
     Une série identifiée SANS correspondante garde le rapprochement par rôle, SAUF si la série qu'il lui donnerait est déjà celle d'une AUTRE ligne par identité : « mieux vaut un tiret qu'un repère faux » (R29). */
  if(!(prev||[]).some(x=>x&&x.sid)) return base;
  const ident=(sets||[]).map(s=>_serieParIdentite(prev,s));
  const prises=new Set(ident.filter(Boolean));
  return base.map((d,i)=>ident[i]?{p:ident[i],exact:true}:((sets[i]&&sets[i].sid&&d.p&&prises.has(d.p))?{p:null,exact:false}:d));
}
function _prevAligne(prev, sets){ return _prevAligneDetail(prev, sets).map(d=>d.p); }
/* D-086 — la séance « dernière fois » d'un exercice, avec sa date : la même que lit `getPrev` (R2), qui n'en garde que
   les séries. La 1ʳᵉ séance (la plus récente) où l'exercice a au moins une série faite. */
/* 📋 D-093 — et les N dernières : `_seancesExercice` est le PROPRIÉTAIRE (R2). La colonne « Précédent » et la feuille
   « 4 dernières séances » lisent donc la même règle — sa dernière colonne EST la séance de « Précédent ». Même ordre que tout
   l'historique (`S.sessions`, rangée par `_cmpSeances` au chargement, en fin de séance, à l'import et après restauration),
   et l'on s'arrête dès qu'on en a N : la colonne est recalculée à chaque rendu. Une séance où l'exercice n'a aucune série
   faite ne compte pas. ⚠️ Limite gardée telle quelle : si l'exercice figure deux fois dans une séance, seul le 1ᵉʳ bloc est lu. */
function _seancesExercice(name, n){
  const out=[];
  for(const s of (S.sessions||[])){
    const ex=(s&&(s.exs||s.exercises)||[]).find(e=>e&&e.name===name);
    if(!ex) continue;
    const sets=(ex.sets||[]).filter(x=>x&&x.done!==false);
    if(!sets.length) continue;
    out.push({sess:s,ex,sets});
    if(n&&out.length>=n) break;
  }
  return out;
}
function _prevSeance(name){ return _seancesExercice(name,1)[0]||null; }
function getPrev(name){ const v=_prevSeance(name); return v?v.sets:[]; }
/* ⏱️ D-086 (recette de Michel, 18/10) — LES DURÉES PROPOSÉES DANS « RÉGLER » : 30 s et 45 s rejoignent 1:00 / 1:30 / 2:00.
   Une seule liste (R2) : les boutons `rp-*` du panneau, leur surbrillance et les 4 endroits de `toggleSet` qui la posent
   la lisent ici. ⛔ Le moteur ne change pas : `setRestPreset` règle le repos en cours et mémorise la durée de
   l'exercice dans `S.exRestPref` (clé existante `ft4_exRp`) — c'est elle que la série suivante reprend.
   ⛔ Déclarée AVANT ses usages (`toggleSet`, `_highlightRestPreset`), comme `RIR_MAX`. */
const _REPOS_PRESETS=[30,45,60,90,120];
/* 🔢 ft-v1057 : `numFR` et pas `parseFloat` — la valeur arrive du HTML en ARGUMENT
   (`this.value`), donc elle echappait a la recherche sur `.value`. C'est le champ le
   PLUS utilise de l'app : `parseFloat('62,5')` y rendait 62, la moitie du poids. */
/* 🔢 IMPORT-IA-FIDELITE-01 (correction D, 02/11/2026) — DES RÉPÉTITIONS QUE LE PROGRAMME N'ÉCRIT PAS (`reps: null`, « Non renseigné »).
   Un programme importé dont le document n'écrit pas les répétitions garde `null` jusqu'à la séance (avant : un 10 inventé, puis signalé). À la
   séance, la série affiche un champ VIDE à compléter (`.sinp-nr`) et un bandeau le dit ; `toggleSet` refuse de la valider sans nombre.
   ⛔ Rien n'est jamais enregistré à la place de la personne : ni dans le programme, ni dans la série tant qu'elle n'a pas validé. Une valeur
   suggérée (la dernière fois, grise dans le champ) n'est reprise que par SON appui sur ✓ — le mécanisme de toutes les séries.
   `0` (programmes d'AVANT, séries « maxi ») garde son ancien comportement : on ne réécrit pas l'existant. */
/* ⛔ D4 (nuit du 15 au 16/11) — UNE CHARGE PRÉCÉDENTE INCONNUE NE S'ÉCRIT JAMAIS COMME UN MOT. Un champ vidé dans le détail d'une séance passée enregistre `null` (« je ne sais pas ») — et un poids tapé avec une virgule avant le correctif du 01/09/2026 s'est enregistré NaN, devenu `null` par `JSON.stringify` : de vraies histoires en portent. `_champNum`
   (setup.js, 01/09/2026 : « null » DANS LE CHAMP KG) en avait protégé le détail ; la colonne « Précédent » et le grisé du champ de charge, eux, écrivaient `p.kg` tel quel : « 8×null » et « null » à l'écran (mesuré). La jumelle (R8) existait, elle n'était pas traitée.
   Inconnue → « ? » dans « Précédent » (le même signe que l'aperçu et que Milo), et AUCUNE suggestion dans le champ. Un `0` reste un `0` (une série validée sans charge) : ce n'est pas à l'affichage d'en décider. */
function _kgConnu(kg){ return kg!==null&&kg!==undefined&&kg!==''&&!(typeof kg==='number'&&!isFinite(kg)); }
/* ⚖️ D-164 (Michel, 16/11/2026) — LE POIDS DU CORPS (PDC) EST UN CHOIX DE LA PERSONNE, JAMAIS UNE DÉDUCTION.
   Une série porte, SI ET SEULEMENT SI la personne l'a choisi sur le pavé de charge, un champ facultatif `pdc` : un nombre signé — `0` = « PDC »,
   `+10` = « PDC + lest 10 kg », `-20` = « PDC − assistance 20 kg ». ⛔ Le champ est ADDITIF : `kg` reste `0` (la valeur qu'une charge inconnue ou un exercice au poids du
   corps avait déjà), donc le tonnage, les records / 1RM, les calories (MET), les statistiques et le CSV lisent exactement ce qu'ils lisaient — rien n'est
   converti en kilos (le poids de corps change, une série passée ne se recalcule JAMAIS), et rien n'est tiré du NOM ou du type de l'exercice (aucune liste, aucune devinette :
   `pdc` n'est posé que par le geste de la personne, ou repris tel quel de SA série d'avant — la même règle que `kg`). Cinq états ne se confondent jamais :
   charge inconnue (`kg` absent / `null`, « ? ») · zéro écrit (`kg:0`) · barre à vide (`vide:true`) · charge en kilos (`kg>0`) · poids du corps (`pdc` numérique). */
function _pdcDe(s){ return (s&&typeof s.pdc==='number'&&isFinite(s.pdc))?s.pdc:null; }
function _pdcTxt(n,unite){ const a=Math.abs(n), v=String(Math.round(a*100)/100); return n===0?'PDC':('PDC'+(n>0?'+':'−')+v+(unite?' kg':'')); }
/* L'inverse, pour la suggestion grise (placeholder) : « PDC » · « PDC+10 » · « PDC−20 » → 0 · 10 · −20 ; tout autre texte → null (jamais un nombre tiré d'un mot). */
function _pdcLire(txt){ const m=/^PDC(?:([+−-])(\d+(?:[.,]\d+)?))?(?:\s*kg)?$/i.exec(String(txt==null?'':txt).trim()); return !m?null:(m[1]?((m[1]==='+'?1:-1)*numFR(m[2])):0); }
/* La charge d'une série telle que Milo la lit : « PDC » · « PDC+10kg » · « PDC−20kg » pour une série choisie au poids du corps, sinon les kilos, ou « ? » quand ils sont inconnus (jamais « 0 » inventé). */
/* ⚖️ D-164 (mission corrective du 16/11/2026, sondes P01/P02) — LES CINQ ÉTATS SE LISENT, ILS NE SE CONFONDENT PAS : charge INCONNUE (`null` / absent / vide) → « ? » · ZÉRO écrit (`0`) → `0` (avant : `x.kg||'?'` le lisait « ? » : un zéro
   passait pour « je ne sais pas ») · barre « à vide » → « à vide » · poids du corps → « PDC… » · kilos → le nombre. Une charge en kilos qui a pris la place de « à vide » (`vide` resté sur la série) gagne : elle est lue comme des kilos. */
function _kgTxtSerie(x){ const n=_pdcDe(x); if(n!==null)return _pdcTxt(n,true).replace(' ',''); if(x.vide&&!(+x.kg>0))return 'à vide'; return _kgConnu(x.kg)?x.kg:'?'; }
/* La série de la dernière fois dit PDC → la nouvelle série le dit aussi (« reprise telle quelle », comme `kg`) ; sinon rien. */
function _pdcRepris(pp){ const n=_pdcDe(pp); return n===null?{}:{pdc:n}; }
function _repsNrBandeau(ex){
  const n=((ex&&ex.sets)||[]).filter(s=>s&&!s.done&&s.reps===null).length;
  return n?`<div class="reps-nr-hint">${REPS_NON_RENSEIGNE} dans le programme : saisis les répétitions${n>1?' de chaque série':''} pour valider.</div>`:'';
}
/* ⚖️ D-164 — LE PAVÉ DE CHARGE : trois choix MANUELS (« PDC » · « PDC + lest » · « PDC − assistance »), posés SEULEMENT par un appui. Le montant (lest ou
   assistance) se tape dans le même champ de charge. `_pdcAtt` = le sens choisi quand le montant n'est pas encore tapé : de la mémoire de l'écran, jamais enregistrée. */
let _pdcAtt=null;                                   // {ei,si,sg:'+'|'-'} ou null
function _pdcAttendu(ei,si){ return !!(_pdcAtt&&_pdcAtt.ei===ei&&_pdcAtt.si===si); }
function _pdcModeDe(ei,si,set){ if(_pdcAttendu(ei,si))return _pdcAtt.sg; const n=_pdcDe(set); return n===null?null:(n===0?'0':(n>0?'+':'-')); }
/* Ce que le champ de charge AFFICHE : le texte du PDC, ou rien tant que le montant attend d'être tapé. */
function _pdcChampTxt(ei,si,set){ return _pdcAttendu(ei,si)?'':(_pdcDe(set)!==null?_pdcTxt(set.pdc):''); }
function _pdcStripHtml(ei,si,set){
  const m=_pdcModeDe(ei,si,set), b=(k,txt)=>`<button type="button" class="kgm-b${m===k?' on':''}" data-m="${k}" aria-pressed="${m===k?'true':'false'}" onmousedown="event.preventDefault()" onclick="setPdcMode(${ei},${si},'${k}')">${txt}</button>`;
  return `<div class="kgm" id="kgm-${ei}-${si}" role="group" aria-label="Charge au poids du corps — série ${si+1}">${b('0','PDC')}${b('+','PDC + lest')}${b('-','PDC − assistance')}</div>`;
}
/* Met à jour la ligne SANS la redessiner (le focus reste dans le champ) : texte, indice, couleur, boutons, 1RM vide. */
function _pdcMajChamp(ei,si){
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si], row=document.getElementById(`sr-${ei}-${si}`); if(!set||!row)return;
  const inp=row.querySelectorAll('.sinp')[1], att=_pdcAttendu(ei,si), n=_pdcDe(set);
  if(inp){
    inp.value=_pdcChampTxt(ei,si,set);
    inp.placeholder=att?(_pdcAtt.sg==='+'?'lest kg':'assist. kg'):(n!==null?'':(set.vide?'à vide':'kg'));
    inp.classList.toggle('sinp-pdc',n!==null||att);
    if(att)inp.focus();
    if(document.activeElement===inp)inp.select&&inp.select();           // le doigt est sur le champ : la frappe suivante REMPLACE le texte (« PDC−10 » → le montant tapé)
  }
  const strip=document.getElementById(`kgm-${ei}-${si}`), m=_pdcModeDe(ei,si,set);
  if(strip)strip.querySelectorAll('.kgm-b').forEach(x=>{ const on=x.getAttribute('data-m')===m; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on?'true':'false'); });
  const trm=document.getElementById(`trm-${ei}-${si}`); if(trm&&(att||n!==null))trm.textContent='';   // aucun 1RM inventé pour une charge au poids du corps
}
function _pdcFin(ei,si){ if(_pdcAttendu(ei,si)){ _pdcAtt=null; _pdcMajChamp(ei,si); } }   // le champ est quitté sans montant : le sens attendu est oublié, la série reste « PDC »
function setPdcMode(ei,si,m){
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si]; if(!set)return;
  const courant=_pdcModeDe(ei,si,set), cur=_pdcDe(set);
  if(courant===m){ delete set.pdc; _pdcAtt=null; }                  // le même choix une 2ᵉ fois = retour à une charge en kilos (aucun 4ᵉ bouton)
  else{
    set.kg=0; delete set.rm1; delete set.vide;                      // `kg` reste 0 : aucun calcul existant ne bouge ; D-164 (sonde P10) : « PDC » et « à vide » sont deux CHOIX contradictoires — le dernier geste gagne, jamais les deux sur une série
    if(m==='0'){ set.pdc=0; _pdcAtt=null; }
    else if(cur&&Math.abs(cur)>0){ set.pdc=(m==='+'?1:-1)*Math.abs(cur); _pdcAtt=null; }   // changer le SENS garde le montant déjà tapé
    else{ if(cur===null)set.pdc=0; _pdcAtt={ei,si,sg:m}; }
  }
  persist(); _pdcMajChamp(ei,si);
}
/* Le montant tapé dans le champ d'une série au poids du corps. Un montant SANS sens (série « PDC » seul, rien choisi) est ambigu : on ne devine pas (R29), on le dit. */
function _pdcSaisie(ei,si,v){
  const s=S.wkt.exs[ei].sets[si], t=String(v==null?'':v).replace(/PDC|kg/ig,'').replace(/\s/g,''), cur=_pdcDe(s), att=_pdcAttendu(ei,si)?_pdcAtt.sg:null;
  const n=Math.abs(numFR(t.replace(/^[+\-−–]/,'')));
  if(!(n>0)){ if(!att)s.pdc=0; }                                    // champ vidé : plus de montant (le sens choisi attend encore)
  else{
    const sg=/^[-−–]/.test(t)?'-':(/^\+/.test(t)?'+':(att||(cur>0?'+':(cur<0?'-':null))));
    if(!sg){ toast('Choisis « PDC + lest » ou « PDC − assistance » pour donner un montant','info'); _pdcMajChamp(ei,si); return; }
    s.pdc=(sg==='-'?-1:1)*Math.round(n*100)/100; _pdcAtt=null;
  }
  s.kg=0; delete s.rm1; delete s.vide; persist(); _pdcMajChamp(ei,si);   // D-164 : un PDC écrit exclut « à vide » (voir `setPdcMode`)
}
function upSet(ei,si,f,v){
  if(f==='kg'&&(_pdcDe(S.wkt.exs[ei].sets[si])!==null||_pdcAttendu(ei,si))){ _pdcSaisie(ei,si,v); return; }   // D-164 : le montant d'une charge au poids du corps ne passe jamais pour des kilos
  const s=S.wkt.exs[ei].sets[si], n=numFR(v)||0;
  s[f]=(f==='reps'&&s.reps===null&&!(n>0))?null:n;      // « Non renseigné » le reste tant qu'aucun nombre n'est saisi (effacer un champ vide ne l'invente pas à 0)
  if(s.kg&&s.reps)s.rm1=bz(s.kg,s.reps);persist();
}
/* 🛡️ S4 (ft-v1269, GO de Michel du 27/11/2026, finalisé le 27/11) — UN SECOND APPUI TROP RAPIDE NE VALIDE PAS L'EXERCICE QUE LE PASSAGE VIENT D'OUVRIR.
   Constat (recette iPhone du 25/11, enregistrement d'écran) : la dernière série d'un exercice est validée, le passage automatique ouvre l'exercice suivant
   DE FAÇON SYNCHRONE (`renderExBlocks` remplace le DOM avant que le doigt n'ait quitté l'écran) ; un second appui ~167 ms plus tard tombe donc sur la case
   du nouvel exercice et la valide (+ le dock de transition est effacé, + `_rirPending` est écrasé : la question du RIR de la série précédente est perdue).
   ⭐ LA PROTECTION (P1, décisions de Michel) : au moment EFFECTIF où le passage change l'exercice ouvert, on retient « quel exercice, à quel instant »
   (`_gardeArmer`). Pendant `GARDE_PASSAGE_MS`, la VALIDATION d'une série de CET exercice, déclenchée par un geste de la personne, est ignorée en silence
   (aucun toast, aucune vibration). Rien d'autre n'est touché : la dévalidation, les autres exercices, les séries d'un même exercice, les paliers d'un
   dropset (pas de passage), la navigation manuelle (ouvrir une carte désarme), le chrono, le RIR, les charges et les compteurs.
   ⛔ Ce n'est ni un verrou global, ni un retard du passage : le passage se fait comme avant, au même instant.
   ⛔ AUCUNE DONNÉE PERSISTÉE : l'état ne vit qu'en mémoire (il disparaît à la relance, S13 n'est pas concerné).
   ⏱️ RÉFÉRENCE MONOTONE : `performance.now()` (jamais `Date.now()`, qui peut reculer). L'instant du second appui est celui du GESTE (`event.timeStamp`, même
   horloge), pas celui où son gestionnaire s'exécute : si le premier gestionnaire occupe le fil 400 ms, le second clic — arrivé physiquement à +167 ms —
   est traité à +400 ms et sortirait de la fenêtre. Si `event.timeStamp` n'est pas dans la même horloge (anciens Safari : horodatage d'époque), on retombe
   sur `performance.now()` — jamais pire que sans cette précaution.
   ⛔ PAS DE BORNE BASSE : un geste né AVANT l'armement ne peut pas viser une vue qui n'existait pas encore (cas d'un horodatage matériel comparé à un armement pris à
   l'exécution du gestionnaire, en retard) — il est refusé quel que soit son retard. Seule la plausibilité (`GARDE_AGE_MAX_MS`) écarte un horodatage d'une autre horloge.
   👆 SEUL UN GESTE IDENTIFIÉ PEUT ÊTRE REFUSÉ (`_gardeGeste`) : `window.event` doit être un clic, ou la touche Entrée, dont la CIBLE est dans la ligne de la série visée
   (`#sr-ei-si`). Un appel sans événement (tests, code interne), un événement d'un autre type ou d'une autre ligne n'est JAMAIS refusé : une identification manquée laisse
   passer, elle ne bloque jamais. `isTrusted` n'est PAS exigé (décision de Michel, 27/11 : les témoins envoient des événements synthétiques). Le gabarit du bouton
   (`onclick="toggleSet(ei,si)"`) n'a pas changé.
   📴 L'armement est levé quand la page passe en arrière-plan (`visibilitychange` masqué) : l'horloge d'un appareil endormi n'est pas fiable.
   ⛔ AUCUN écouteur `pagehide` ici (retiré le 27/11, mesuré) : enregistré avant celui de `coach.js`, il faisait effacer « en vol » d'une analyse de débrief au rechargement (`OD-07`, `T4`) ; `visibilitychange` couvre déjà le départ de la page.
   ⚠️ LIMITE ÉCRITE : un second appui si rapide qu'il part AVANT le redessin vise encore l'ancienne case (la même) et la dévalide (double appui sur une même
   case = comportement d'avant, décision produit séparée). Durée initiale 300 ms, à ajuster après la recette iPhone. */
const GARDE_PASSAGE_MS=300;
const GARDE_AGE_MAX_MS=5000;   // un horodatage de geste plus vieux que ça (ou dans le futur) n'est pas dans la même horloge : repli sur `performance.now()`
let _garde=null;   // { ex: l'OBJET exercice ouvert par le passage (pas son rang : un rang peut bouger), t: performance.now() }
function _gardeInstant(ev){
  const maintenant=performance.now();
  const ts=ev&&typeof ev.timeStamp==='number'?ev.timeStamp:NaN;
  return (Number.isFinite(ts)&&ts>0&&ts<=maintenant+1&&maintenant-ts<GARDE_AGE_MAX_MS)?ts:maintenant;   // même horloge que `performance.now()`, sinon repli
}
function _gardeGeste(ev,ei,si){   // l'événement en cours, SEULEMENT si c'est un clic ou Entrée sur la ligne de cette série ; sinon null (jamais refusé)
  try{
    if(!ev||typeof ev.type!=='string'||!ev.target) return null;
    if(ev.type!=='click'&&!(ev.type==='keydown'&&ev.key==='Enter')) return null;
    const ligne=document.getElementById('sr-'+ei+'-'+si);
    return (ligne&&ligne.contains(ev.target))?ev:null;
  }catch(e){ return null; }
}
function _gardeArmer(idx){   // appelé AU MOMENT où `_expandedEx` change par un passage automatique, avant le redessin
  try{ const ex=S.wkt&&Array.isArray(S.wkt.exs)?S.wkt.exs[idx]:null; _garde=ex?{ex,t:performance.now()}:null; }catch(e){ _garde=null; }
}
function _gardeDesarmer(){ _garde=null; }
function _gardeRefuse(ex,ev){
  if(!_garde||!ev||_garde.ex!==ex) return false;                       // pas de geste, ou pas l'exercice que le passage vient d'ouvrir
  return (_gardeInstant(ev)-_garde.t)<GARDE_PASSAGE_MS;                 // aucune borne basse : un geste né avant l'armement est refusé (voir l'en-tête)
}
try{
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') _gardeDesarmer(); });   // en arrière-plan : on ne se fie plus à l'horloge
}catch(e){}
function toggleSet(ei,si){
  const set=S.wkt.exs[ei].sets[si];
  if(set&&!set.done&&_gardeRefuse(S.wkt.exs[ei],_gardeGeste((typeof window!=='undefined')?window.event:undefined,ei,si))) return;   // S4 : AVANT toute mutation (le RIR en attente, le dock et les compteurs restent tels quels)
  const row=document.getElementById(`sr-${ei}-${si}`);
  /* 🔢 Une série « Non renseigné » ne se valide pas sans nombre : ni 0 inventé, ni 10 d'office. Le nombre saisi dans le champ (ou la suggestion
     grise qu'il affiche — la dernière fois, comme pour toute série) est repris à CET appui. Sinon : rien ne change, le champ est ramené sous le doigt. */
  if(set.reps===null&&!set.done){
    const inp=row&&row.querySelector('.sinp'), lu=parseInt(inp?(inp.value||inp.placeholder):'');
    if(!(lu>0)){ toast('Saisis les répétitions pour valider cette série','info'); if(inp){ inp.focus(); inp.select&&inp.select(); } return; }
    set.reps=lu;
  }
  /* ⚖️ D-164 — un montant tapé puis « Entrée » / ✓ sans quitter le champ : il est lu ICI, avec son sens (le champ d'une charge au poids du corps n'est jamais lu comme des kilos). */
  if(row&&!set.done&&(_pdcDe(set)!==null||_pdcAttendu(ei,si))){ const _ki=row.querySelectorAll('.sinp')[1]; if(_ki&&_ki.value!==_pdcChampTxt(ei,si,set))_pdcSaisie(ei,si,_ki.value); }
  /* ⚖️ 17/11/2026 — la suggestion grise de CHARGE lue ci-dessous n'est JAMAIS celle d'un autre programme : le champ n'affiche que la dernière fois d'une source admissible (`_reprise`, dessiné par `_renderExHtml`) ; sinon il est vide et ✓ n'importe rien. */
  if(row){const inps=row.querySelectorAll('.sinp');if(!set.reps&&inps[0])set.reps=parseInt(inps[0].value||inps[0].placeholder)||0;
    if(!set.kg&&inps[1]&&_pdcDe(set)===null){ const _pd=inps[1].value?null:_pdcLire(inps[1].placeholder);   // la suggestion grise « PDC+10 » (la dernière fois) se reprend telle quelle, jamais lue comme 10 kg
      /* ⚖️ D-164 — une charge INCONNUE (`null`) validée sans qu'on ait rien tapé ni de suggestion à reprendre RESTE inconnue : valider une série n'invente pas un zéro (un « 0 » tapé, lui, est un zéro écrit). */
      if(_pd!==null)set.pdc=_pd; else if(set.kg===null&&String(inps[1].value||'').trim()===''&&!(numFR(inps[1].placeholder)>0)){ /* reste `null` */ } else set.kg=numFR(inps[1].value||inps[1].placeholder)||0; }}
  set.done=!set.done;if(set.kg&&set.reps)set.rm1=bz(set.kg,set.reps);
  // ── HORODATAGE DE LA SÉRIE (12/08/2026) ────────────────────────────────────────────
  // ⚠️ POURQUOI : jusqu'ici on écrivait `done=true` et RIEN d'autre — l'app ne savait pas
  // QUAND une série avait été faite. Conséquence : elle ne peut pas distinguer 3 minutes de
  // repos d'un appel téléphonique de 20 minutes, ni s'apercevoir qu'on a oublié d'appuyer
  // sur « Terminer ». Aucune formule ne rattrape une donnée absente (R8) — d'où ce champ.
  // ⚠️ ON STOCKE LA LECTURE DU CHRONO, PAS L'HEURE. Trois raisons, toutes vérifiées :
  //   · `_wktElapsedMs()` retire déjà le temps EN PAUSE → c'est exactement la même horloge
  //     que `sess.duration`, donc les deux ne peuvent pas se contredire (R1/R2) ;
  //   · un entier de secondes (`at:1234`) pèse ~4× moins qu'un horodatage absolu — sur 1500
  //     séances × 20 séries, ce n'est pas un détail (le stockage a déjà saturé le 29/07) ;
  //   · aucune histoire de fuseau horaire ni d'horloge qui recule.
  // ⚠️ Et on ne le pose QUE si un chrono tourne : l'édition d'une séance passée (setup.js) et
  // l'import d'historique créent aussi des séries `done` — leur mettre un `at` inventerait une
  // mesure. Pas de mesure → pas de champ, et la lecture doit savoir s'en passer.
  if(set.done){
    // ⏱️ LA 1ʳᵉ SÉRIE VALIDÉE DÉMARRE LE CHRONO (14/08/2026, règle de Michel). Avant, il
    //    partait à l'ouverture de l'écran — voir le commentaire de `startWorkout`.
    if(S.wkt&&!S.wkt.startTs){ S.wkt.startTs=Date.now(); S.wkt.startHour=new Date().getHours(); }
    if(S.wkt&&S.wkt.startTs) set.at=Math.round(_wktElapsedMs()/1000);
  } else { delete set.at;   // dévalidée → l'horodatage ET la question du RIR de CETTE série n'ont plus d'objet
    _rirPending=Array.isArray(_rirPending)?_rirPending.filter(p=>!(p.ei===ei&&p.si===si)):null; }
  persist();
  if(set.done){
    /* 💪 ft-v1038 : la série qu'on vient de valider est la cible de la question du RIR. On la
       DÉPOSE (voir `_rirPending`) ; c'est `startRest` qui la prendra, quel que soit celui des
       cinq chemins qui s'exécute. ⛔ Et on l'efface plus bas si la série est dévalidée. */
    /* 🔗 ET EN SUPERSET, LES SÉRIES ENCHAÎNÉES S'ACCUMULENT (24/09/2026) — retour de Michel : le RIR
       n'était jamais proposé sur la Machine Oiseau, 1ᵉʳ exercice de son superset avec le Marteau.
       ⭐ MESURÉ : le superset avance SANS repos après l'Oiseau (c'est sa définition, on n'y touche
       pas), donc aucune barre de repos ne s'ouvre ; la série du Marteau remplaçait ensuite la
       cible, et le repos du tour ne demandait que le Marteau. *La réserve de l'Oiseau n'avait
       nulle part où être dite.* 👉 Les séries du MÊME superset attendent ensemble, et le repos du
       tour pose la question pour chacune. ⛔ Hors superset (et pour un dropset ou une pyramide),
       rien ne change : une seule série, la dernière validée. */
    const _grpR=S.wkt.exs[ei].group, _enSS=!!(_grpR&&(S.wkt.exs[ei].groupType||'super')==='super');
    _rirPending=(_enSS&&Array.isArray(_rirPending)
      ? _rirPending.filter(p=>!(p.ei===ei&&p.si===si)&&S.wkt.exs[p.ei]&&S.wkt.exs[p.ei].group===_grpR)
      : []).concat([{ei,si}]);
    const exName=S.wkt.exs[ei].name;
    const isAbdo=EXLIB.some(e=>e.n===exName&&e.g==='Abdominaux');
    const savedPref=(S.exRestPref||{})[exName];
    /* ⚠️⚠️ LE RÉGLAGE « REPOS PAR DÉFAUT » NE SERVAIT À RIEN (trouvé le 17/08/2026)
       Le repli était **90 s EN DUR**, alors que la personne règle son repos par défaut dans son
       Profil (`S.defRest`, 130 s à l'installation). Quelqu'un qui met 180 s voyait donc toujours
       90 s au chrono — *un réglage qui ne produit aucun comportement observable* (R3).
       ⚠️⚠️ ET C'ÉTAIT PIRE QUE ÇA : `S.defRest` est bel et bien lu ailleurs — par le calcul des
       CALORIES (`calcSessionCalories`, app.js) et par le rythme de séance envoyé à MILO
       (`_rythmeSeance`, coach.js). Donc l'app comptait ses calories et construisait ses séances
       en croyant un repos que le chrono n'appliquait pas. *Deux sources pour la même information,
       qui se contredisent* — la famille de bugs la plus vicieuse du projet (R2).
       ⚠️ L'ORDRE COMPTE : une préférence posée sur CET exercice gagne (elle est plus précise),
       puis le réglage de la personne, puis 90 s seulement si elle n'a jamais rien réglé. */
    const defForEx=isAbdo?30:(savedPref||reposDefaut());
    const restByType={N:defForEx,É:45,X:240,W:45,E:240};
    const restLabels={É:'Échauffement',X:'Récup. à l\'échec',W:'Échauffement',E:'Récup. à l\'échec'};
    const lbl=document.getElementById('rest-label');
    if(lbl)lbl.textContent=restLabels[set.type]||(isAbdo?'Abdos':'');
    _restStep=isAbdo?5:15;
    _restEx=isAbdo?null:exName;
    const mb=document.getElementById('rest-btn-minus');const pb=document.getElementById('rest-btn-plus');
    if(mb)mb.textContent=`−${_restStep}\u00a0s`;if(pb)pb.textContent=`+${_restStep}\u00a0s`;   // D-086 : « −15 s » (espace insécable)
    /* ⏱️ LE REPOS REGARDE CE QUI VIENT APRÈS, PAS SEULEMENT CE QU'ON VIENT DE FAIRE (17/08/2026)
       Michel, pendant sa séance du 16/08 : *« si je supprime un échauffement, le temps de repos ne
       sera pas bon entre les deux »*. Il a raison, et c'est structurel : le repos se lisait sur le
       type de la série qu'on vient de VALIDER — un palier d'échauffement donne 45 s. Or dès que le
       dernier palier est suivi de la première SÉRIE DE TRAVAIL (parce qu'on en a supprimé un, ou
       parce que la montée n'en comptait qu'un), ces 45 s tombent juste avant la série la plus
       lourde de l'exercice. *On enchaîne 130 kg 45 secondes après un palier à 110.*
       👉 Entre deux paliers d'échauffement, 45 s restent justes — on est léger, on veut monter vite.
       Avant une série de TRAVAIL, c'est le repos de travail qui s'applique, quel que soit le type
       de la série qu'on vient de faire.
       ⚠️ On ne touche à rien d'autre : un repos écrit EXPRÈS sur la série (`set.rest`) gagne
       toujours — c'est une décision explicite, elle passe avant toute déduction (R29). Et on ne
       RACCOURCIT jamais : on prend le plus long des deux, donc une récup à l'échec (240 s) suivie
       d'une série de travail garde ses 240 s. */
    const _suite=(S.wkt.exs[ei].sets||[]).slice(si+1).filter(x=>x&&!x.done)[0];
    const _versTravail=!!(_suite && _suite.type!=='É' && _suite.type!=='W');
    let _base=(restByType[set.type]||defForEx);
    /* 🔥 ENTRE DEUX PALIERS, LE REPOS SUIT LA CHARGE DE CELUI QUI VIENT (31/08/2026)
       Prolongement direct de la règle du 17/08 juste au-dessus — *le repos regarde ce qui vient
       APRÈS* — appliqué au cas qu'elle ne couvrait pas : le palier suivant n'est pas une série de
       travail, mais il est déjà lourd. Mesuré avant correctif sur son soulevé de terre à 130 kg :
       `100×2 → 115×1` rendait **45 s** pour un palier à 88 % de la charge du jour.
       ⚠️ ON NE RACCOURCIT JAMAIS (le `Math.max` sur `_base`, qui vaut 45 s), et on ne dépasse
       jamais le repos de travail de la personne (le `Math.min` sur `defForEx`) : se reposer plus
       entre deux échauffements qu'entre deux séries lourdes serait absurde, et un profil réglé
       très court (30 s) ne doit pas se voir imposer 120 s au milieu de sa montée.
       ⚠️ Un repos écrit EXPRÈS sur la série (`set.rest`) gagne toujours — inchangé. */
    let _palierLbl='';
    if(!_versTravail && _suite && (set.type==='É'||set.type==='W')){
      const _kgT=_kgTravailEx(S.wkt.exs[ei]);
      const _prop=Math.min(_reposPalier(+_suite.kg||0, _kgT), defForEx);
      if(_prop>_base){ _base=_prop; _palierLbl=_LABEL_PALIER[_zonePalier(+_suite.kg||0, _kgT)]||''; }
    }
    const sec=(set.rest>0?set.rest:(_versTravail?Math.max(_base,defForEx):_base));
    // ─── Dropset : avance entre paliers ─────────────────────────────────────
    /* 📉 IMPORT-IA-FIDELITE-01 (correction C, 02/11/2026) — UN DROPSET IMPORTÉ S'ENCHAÎNE SUR UN MARQUAGE ÉCRIT, JAMAIS PAR DÉDUCTION.
       Un dropset importé n'a pas d'objet `ex.dropset` (celui-là n'est posé que par l'outil de la séance) : ses paliers sont des séries
       de type « D », avec leurs charges et leurs reps. Le premier jet de ce lot DÉDUISAIT l'enchaînement du seul type « D » + repos absent.
       ⛔ C'était une régression sur les données anciennes : l'ancien import écrivait déjà des paliers « D » (avec ou sans repos), et leur
       chrono changeait en silence — un repos ENTIER entre deux paliers devenait « aucun repos », sans que la personne ait rien demandé.
       ⛔ Une donnée ancienne ne reçoit JAMAIS un comportement nouveau par simple déduction (décision de Michel, 02/11).
       👉 L'enchaînement est donc un fait ÉCRIT : `ex.dropChaine === true`, posé par l'import — et par lui seul, après ce correctif — quand
       le document décrit un dropset (`_impDropEnchaine`), puis recopié avec l'exercice (`_recopierDropset`). SANS ce marqueur, rien ne
       change : chaque palier garde son repos (`set.rest`, sinon le repos par défaut), exactement comme avant ce lot. AVEC lui, même
       règle que l'outil (`direction:'down'`) : pas de repos ENTRE deux paliers — sauf si le programme en a écrit un pour CE palier
       (`set.rest > 0` gagne toujours) —, le repos de la série (celui du document) à la fin du dernier palier. */
    const _exD=S.wkt.exs[ei], _suivD=_exD.sets[si+1];
    const _dsImporte=(_exD.dropChaine===true&&!_exD.dropset&&set.type==='D'&&!(set.rest>0)&&_suivD&&_suivD.type==='D'&&!_suivD.done)?{direction:'down'}:null;
    if(_exD.dropset||_dsImporte){
      const ds=_exD.dropset||_dsImporte;
      if(ds.direction==='down'){
        // Pas de repos entre paliers : on passe direct au suivant
        const nextSi=S.wkt.exs[ei].sets.findIndex((s,i)=>i>si&&!s.done);
        if(nextSi!==-1){
          if(navigator.vibrate)navigator.vibrate([30]);
          renderExBlocks();
          setTimeout(()=>{const row=document.getElementById(`sr-${ei}-${nextSi}`);const inp=row&&row.querySelector('.sinp');if(inp){inp.focus();inp.select&&inp.select();}},100);
          return;
        }
        // Dernier palier → repos
        if(lbl)lbl.textContent='📉 Série dégressive terminée';
        startRest(sec);
        if(!isAbdo&&_REPOS_PRESETS.includes(sec))_highlightRestPreset(sec);else _highlightRestPreset(-1);
        if(navigator.vibrate)navigator.vibrate([50]);
        renderExBlocks();return;
      }
      // Pyramide ↑ : repos normal (fall-through vers logique standard ci-dessous)
    }
    // Groupe (super set)
    const groupType=S.wkt.exs[ei].groupType||'super';
    const _scrollTo=idx=>setTimeout(()=>{const el=document.getElementById('ex-block-'+idx);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});},60);
    /* 🧭 S2 — LE SUPERSET CHOISIT SON PARTENAIRE PAR CE QU'IL LUI RESTE À FAIRE, JAMAIS PAR POSITION (`_prochainMouvement`, plus haut).
       Les groupes `drop` / `pyramid-*` gardent exactement leur code d'avant (`_ssNext` positionnel, ci-dessous) : aucune sortie, aucun libellé changé.
       ⚠️ Valider un ÉCHAUFFEMENT ne déclenche jamais de SORTIE (arbitrage du 24/11) — mais l'alternance entre partenaires reste celle d'avant. */
    const _grpSuper=!!(S.wkt.exs[ei].group&&groupType==='super');
    let _mouv=_prochainMouvement(ei);
    if((set.type==='É'||set.type==='W')&&(_mouv.kind==='sortie'||_mouv.kind==='fin'))_mouv={kind:'meme',idx:ei};
    const _ssNext=_grpSuper?null:_nextInGroup(ei);
    if(_grpSuper&&_mouv.kind==='membre'){
      if(navigator.vibrate)navigator.vibrate([30]);
      if(_mouv.idx>ei){
        // Alternance A → B : avance immédiate SANS repos (la définition du superset, inchangée)
        _gardeArmer(_mouv.idx);_expandedEx=_mouv.idx;renderExBlocks();_scrollTo(_mouv.idx);return;
      }
      // Retour à un partenaire d'avant (tour suivant) : AVEC repos, l'écran est déjà sur lui avant que le chrono démarre
      const firstIdx=_mouv.idx;
      _gardeArmer(firstIdx);_expandedEx=firstIdx;renderExBlocks();
      setTimeout(()=>{const el=document.getElementById('ex-block-'+firstIdx);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});},80);
      startRest(sec);   // ⚠️ la consigne d'avance se pose APRÈS (startRest efface _restDoneCb)
      _restDoneCb=()=>{const el=document.getElementById('ex-block-'+firstIdx);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});};
      if(lbl)lbl.textContent='⚡ Tour suivant';
      if(!isAbdo&&_REPOS_PRESETS.includes(sec))_highlightRestPreset(sec);else _highlightRestPreset(-1);
      if(navigator.vibrate)navigator.vibrate([50]);
      return;
    }
    if(_ssNext!==null){
      if(navigator.vibrate)navigator.vibrate([30]);
      // Pre-fill poids suivant pour drop/pyramide
      if(groupType!=='super'){
        const lastKg=S.wkt.exs[ei].sets.filter(s=>s.done).slice(-1)[0]?.kg||0;
        if(lastKg&&S.wkt.exs[_ssNext]){
          const factor=groupType==='pyramid-up'?1.1:0.9;
          const newKg=_roundToGym(lastKg*factor);
          S.wkt.exs[_ssNext].sets.forEach(s=>{if(!s.done)s.kg=newKg;});
          persist();
        }
      }
      if(groupType==='super'||groupType==='drop'){
        // Avance immédiate sans repos (super : tour suivant, drop : palier suivant)
        _gardeArmer(_ssNext);_expandedEx=_ssNext;renderExBlocks();_scrollTo(_ssNext);return;   // S4 : groupe « drop » hérité — même défaut (vue redessinée sous le doigt) ; un refus à tort coûte un nouvel appui, un appui accepté à tort valide la mauvaise série
      }
      // Pyramide : repos + auto-avance
      // ⚠️ APRÈS `startRest`, jamais avant : `startRest()` appelle `stopRest()`, qui remet
      // `_restDoneCb` à null. Posée avant, la consigne d'avance était effacée aussitôt —
      // ce passage automatique n'a donc JAMAIS fonctionné (trouvé le 11/08 en l'ajoutant
      // pour l'exercice ordinaire). Même correctif aux 3 endroits.
      startRest(sec);
      _restDoneCb=()=>{_gardeArmer(_ssNext);_expandedEx=_ssNext;renderExBlocks();_scrollTo(_ssNext);};   // S4 : pyramide héritée — l'avance différée change l'exercice ouvert au moment effectif (fin du repos ou « Passer »)
      const lbl=document.getElementById('rest-label');
      if(lbl)lbl.textContent=groupType==='pyramid-up'?'📈 Pyramide +':'📉 Pyramide −';
      if(!isAbdo&&_REPOS_PRESETS.includes(sec))_highlightRestPreset(sec);else _highlightRestPreset(-1);
      if(navigator.vibrate)navigator.vibrate([50]);
      return;
    } else if(groupType==='drop'&&S.wkt.exs[ei].group){
      // Dernier palier : repos complet
      const lbl=document.getElementById('rest-label');
      if(lbl)lbl.textContent='📉 Série dégressive terminée';
    }
    /* 🧭 S2 : l'ancien bloc « dernier exo du tour → retour au 1er exercice du groupe » est parti dans le bloc `_grpSuper` ci-dessus (retour au partenaire QUI A DU TRAVAIL,
       plus « le premier par position »). Groupe terminé ou un seul membre à faire : repos normal, puis la SORTIE ci-dessous. */
    // ⏭️ PASSAGE AUTOMATIQUE À L'EXERCICE SUIVANT (ft-v825) — retour de Michel, séance du 10/08 :
    // « quand on finit le premier exercice, ça ne bascule pas automatiquement sur le deuxième ;
    //   là par exemple j'ai fait des soulevés de terre et à la dernière série je suis obligé de
    //   cliquer sur l'exercice suivant ».
    // ⚠️ Le mécanisme EXISTAIT DÉJÀ — mais seulement pour les supersets, les dropsets et les
    // pyramides. L'exercice ordinaire, le cas le plus fréquent de tous, était le seul oublié.
    // On réutilise `_restDoneCb`, le même chemin que la pyramide (R2/R13) plutôt que d'inventer
    // un second mécanisme d'avance qui finirait par diverger de celui-ci.
    // 👉 [ft-v825 → RÉVISÉ le 24/11/2026, S2] On avançait À LA FIN DU REPOS (choix de construction : « replier sous ses yeux la série qu'on vient de valider est
    //    déroutant »). Michel l'a retourné : le passage se fait AVANT le chronomètre (voir le bloc S2 plus bas) ; l'avance différée n'existe plus.
    /* ⚠️⚠️ « TERMINÉ » NE VEUT PAS DIRE « TOUTES LES LIGNES COCHÉES » (18/08/2026).
       Michel : *« quand je valide ma dernière série de couché, ça devrait se réduire et
       l'exercice d'épaules s'ouvrir en grand »* — et *« je n'ai pas vu le message »* non plus.
       ⭐ REPRODUIT AVANT DE TOUCHER À QUOI QUE CE SOIT : avec toutes les lignes cochées, ça
       marche (message + ouverture du suivant) ; en laissant **les paliers d'ÉCHAUFFEMENT non
       cochés**, `every(s=>s.done)` est faux → aucun message, aucune avance. Or depuis ft-v887
       l'app AJOUTE elle-même ces paliers : quelqu'un qui attaque directement à sa charge de
       travail, ou qui échauffe sans le noter, laisse forcément des lignes vides.
       *C'est l'app qui crée les lignes qui l'empêchent ensuite de conclure.*
       👉 On regarde donc les SÉRIES DE TRAVAIL, pas les lignes : l'exercice est fini quand il
       n'en reste aucune à faire. C'est déjà la définition que le reste de l'app emploie —
       `finishWorkout` exclut É et W du décompte comme des records.
       ⚠️ UNE SÉRIE DE TRAVAIL non cochée bloque toujours (elle peut encore être faite), et un
       exercice qui n'aurait QUE des paliers n'avance pas non plus : sans série de travail
       validée, rien ne dit qu'on en a fini avec lui (R29 — le coût de l'erreur décide). */
    // UX SÉANCE (16/10) : la règle n'a pas changé, elle a quitté ce bloc pour son propriétaire (`_exTermine`, R2).
    /* 🧭 S2 (ft-v1269, 24/11/2026) — LE PASSAGE SE FAIT AVANT LE CHRONOMÈTRE, ET IL N'EST PLUS EN DIFFÉRÉ.
       Avant : `_restDoneCb` armé APRÈS `startRest`, exécuté à la fin du repos — jamais relu : ajouter une série, dévalider ou « Passer » pendant le repos
       déplaçait l'écran quand même (mesuré), et l'avance se perdait si iOS fermait l'app. Maintenant : `_prochainMouvement` relit les séries RÉELLEMENT présentes,
       l'écran passe au mouvement suivant, PUIS le repos démarre (même tick, même durée : `sec` et les libellés ci-dessus viennent de la série validée).
       ⛔ Le repos reste celui de l'exercice qu'on vient de TERMINER (`_restEx`, ses −15/+15 s) : le dock le DIT (« Repos · … ») et offre « ＋ Série sur … ».
       ⚠️ On n'enroule PAS vers le début, et on ne termine JAMAIS la séance tout seule (R29). */
    const _versSuite=(_mouv.kind==='sortie'&&_mouv.idx!=null)?_mouv.idx:null;
    if(_versSuite!==null) _gardeArmer(_versSuite);   // S4 : armé AU MOMENT effectif du changement d'exercice, dans le même tick, juste avant le redessin
    if(_versSuite!==null){ _expandedEx=_versSuite; renderExBlocks(); _scrollTo(_versSuite); }
    startRest(sec);
    /* 🗣️ ON DIT POURQUOI LE CHRONO A CHANGÉ, sinon 2 min au lieu de 45 s se lit comme un bug
       (R30 appliqué à l'écran).
       ⚠️⚠️ ET C'EST POSÉ **APRÈS** `startRest`, PAS AVANT — trouvé en vérifiant à l'écran, pas
       en relisant : `startRest()` appelle `stopRest()`, qui VIDE `#rest-label`. Mesuré des deux
       côtés, l'étiquette écrite ~150 lignes plus haut (« Échauffement », « Récup. à l'échec »,
       « Abdos ») sort **vide** sur ce chemin, et c'est le cas depuis toujours — ma 1ʳᵉ version
       s'était posée au même endroit mort. *Le code était juste, l'endroit ne l'était pas.*
       ⛔ ON NE RESTAURE PAS l'étiquette générale au passage, et c'est délibéré : le voisin
       « ⏭️ Ensuite : … » ne s'écrit que si le libellé est VIDE — la remplir ici le ferait
       disparaître. On ne corrige que ce qu'on est venu corriger (R30) ; le libellé mort est
       noté dans le journal plutôt que réparé au milieu d'un autre chantier.
       ⚠️ Aucun conflit possible avec « ⏭️ Ensuite » : celui-là exige que TOUTES les séries de
       l'exercice soient faites, ce qui ne peut pas arriver quand un palier plus lourd suit. */
    if(_palierLbl){
      const _lp=document.getElementById('rest-label');
      if(_lp) _lp.textContent=_palierLbl;
    }
    if(_versSuite!==null) _restSuiteMontrer(S.wkt.exs[ei], S.wkt.exs[_versSuite]);   // « Repos · [exercice] », « ⏭️ Ensuite : … », « ＋ Série sur … »
    if(!isAbdo&&_REPOS_PRESETS.includes(sec))_highlightRestPreset(sec);else _highlightRestPreset(-1);
    if(navigator.vibrate)navigator.vibrate([50]);
  }
  renderExBlocks();
}
function cycleType(ei,si){
  const s=S.wkt.exs[ei].sets[si];
  const cur=SET_TYPES.indexOf(s.type);
  s.type=SET_TYPES[(cur===-1?0:cur+1)%SET_TYPES.length];
  toast(SET_TYPE_LABELS[s.type],'info');persist();renderExBlocks();
}
function openTypeHelp(){document.getElementById('ov-type-help').classList.add('open');}
function closeTypeHelp(){document.getElementById('ov-type-help').classList.remove('open');}
// Aide « exercice unilatéral » — ouverte en tapant la pastille 🔀 d'un exercice.
// Elle répond à la SEULE question qui se pose en salle : quel poids je tape ?
function openUniHelp(nom){
  const s=document.getElementById('uni-help-ex');
  if(s)s.textContent=nom?nom+' — '+(uniLabel(nom)||'par côté'):'';
  document.getElementById('ov-uni-help').classList.add('open');
}
function closeUniHelp(){document.getElementById('ov-uni-help').classList.remove('open');}
let _confirmCb=null,_confirmAltCb=null;
function showConfirm(title,msg,cb,okLabel,altLabel,altCb){
  document.getElementById('ov-confirm').classList.remove('cf-seance');   // D-085 : bouton rouge par défaut (seule la fin de séance le passe en Cobalt)
  document.getElementById('confirm-title').textContent=title;
  document.getElementById('confirm-msg').textContent=msg;
  _confirmCb=cb;_confirmAltCb=altCb||null;
  document.getElementById('confirm-ok').textContent=okLabel||'Supprimer';
  document.getElementById('confirm-cancel').textContent=altLabel||'Annuler';
  document.getElementById('ov-confirm').classList.add('open');
}
function closeConfirm(){document.getElementById('ov-confirm').classList.remove('open');_confirmCb=null;_confirmAltCb=null;document.getElementById('confirm-ok').textContent='Supprimer';document.getElementById('confirm-cancel').textContent='Annuler';}
function confirmOk(){const cb=_confirmCb;closeConfirm();if(cb)cb();}
function confirmCancel(){const cb=_confirmAltCb;closeConfirm();if(cb)cb();}
// Fuzzy matching pour la détection de doublons d'exercices
function _normEx(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,' ').replace(/\s+/g,' ').trim();}
function _lev(a,b){if(a===b)return 0;const la=a.length,lb=b.length;if(!la)return lb;if(!lb)return la;let row=[...Array(lb+1).keys()];for(let i=1;i<=la;i++){let prev=row[0];row[0]=i;for(let j=1;j<=lb;j++){const t=row[j];row[j]=a[i-1]===b[j-1]?prev:1+Math.min(prev,row[j],row[j-1]);prev=t;}}return row[lb];}
function _findSimilar(name,all){const na=_normEx(name);let best=null,bestD=Infinity;all.forEach(ex=>{const nb=_normEx(ex.n);if(nb===na){best=ex.n;bestD=0;return;}const minL=Math.min(na.length,nb.length);if(minL<5)return;const d=_lev(na,nb);if(d<=1&&d<bestD){best=ex.n;bestD=d;}});return best;}

// ═══ VM — Reconnaissance d'exercices (LOCAL d'abord) ═══════════════════════════
// Rattache un nom d'exercice (importé, mal nommé, marque, variante) à un exercice
// EXLIB existant, SANS IA quand c'est possible : exact → synonyme EN → équivalence
// connue → recouvrement de mots (avec garde-fou sur les modificateurs qui CHANGENT
// le mouvement). Renvoie {match, score, via} ou {match:null} (= exercice nouveau).
// L'IA n'intervient QUE sur les cas ambigus (score dans la zone grise) — pas ici.
const _EX_STOP=new Set(['de','du','des','la','le','les','a','au','aux','en','avec','sur','et','l','d','the','with','on','machine','exercice','musculation','barre','bar','barbell','poulie','cable','halteres','haltere','dumbbell','dumbbells','poids','gym',
  // Bruit COMMERCIAL & marques (noms de salle : « Chest Press Evolution X900 », « Pendulum Elite »…) —
  // ignorés pour la reconnaissance. Vérifié : aucun de ces mots n'apparaît dans un vrai nom EXLIB.
  'evolution','ultra','deluxe','elite','infinite','signature','nitro','extreme','eagle','panther','smartline','station','master','motion','axis','smart','series','edition','plus','pro','max','evo','xt','dual','iso','super',
  'technogym','life','fitness','panatta','matrix','cybex','nautilus','atlantis','watson','rhino','prime','hammerstrength']);
// Groupes de modificateurs MUTUELLEMENT EXCLUSIFS : si deux noms portent chacun un
// membre DIFFÉRENT du même groupe → mouvements distincts → JAMAIS fusionner auto.
const _EX_MODGROUPS=[
  ['incline','inclinee','decline','declinee','couche','couchee','plat','horizontal','horizontale','vertical','verticale','45'], // inclinaison du banc/mouvement
  ['pronation','supination','neutre','marteau','hammer','serree','serre','large','inversee','inverse'], // prise
  ['assis','debout','allonge','genou'],                                 // position du corps
  ['haute','basse','high','low'],                                       // hauteur (poulie / barre) : haute ≠ basse (GPT)
  ['sumo','roumain','conventionnel','conventionnelle','deficit','bulgare','hack','front','arriere','nuque','unilateral','unilaterale','pistol','cossack','sissy','belt','safety','overhead','pendulum'] // variante lourde
];
// Léger : retire un 's' final (pluriel). Symétrique (appliqué des 2 côtés) → ne casse jamais un match.
function _exStem(t){return (t.length>=4 && t.endsWith('s'))?t.slice(0,-1):t;}
// Filtre aussi les CODES MODÈLES (x900, v4, evo9…) — 1-3 lettres suivies de chiffres. Les
// nombres seuls (« 45 ») sont GARDÉS (le 45° du Press Jambes 45° est signifiant).
function _exTokens(s){return _normEx(s).split(' ').filter(t=>t&&!_EX_STOP.has(t)&&!/^[a-z]{1,3}\d+$/.test(t)).map(_exStem);}
const _EX_MODS_ALL=new Set(_EX_MODGROUPS.reduce((a,g)=>a.concat(g),[]));
// Conflit si un membre d'un groupe est présent d'UN seul côté (mouvements distincts).
function _exModConflict(a,b){ for(const grp of _EX_MODGROUPS){ for(const m of grp){ if(a.has(m)!==b.has(m))return true; } } return false; }
// Jaccard entre 2 ensembles de tokens. 0 si conflit de modificateurs, OU si le seul
// recoupement porte sur des modificateurs (il faut au moins un mot CŒUR commun — sinon
// « supination » ferait matcher deux mouvements distincts qui partagent juste la prise).
function _exJac(qset,cset){ if(!cset.size)return 0; if(_exModConflict(qset,cset))return 0;
  let inter=0,core=0; qset.forEach(t=>{if(cset.has(t)){inter++; if(!_EX_MODS_ALL.has(t))core++;}});
  if(!core)return 0; const uni=new Set([...qset,...cset]).size; return uni?inter/uni:0; }

// ─── Taxonomie biomécanique (couche « ontologie du mouvement », GPT) ──────────
// Niveau 1 = SCHÉMA MOTEUR (poussée/tirage vertical/horizontal, squat, hip hinge…),
// dérivé du NOM (0 migration, additif). Sert de garde-fou VM (2 mouvements de
// schémas DIFFÉRENTS ne se fusionnent jamais) et prépare l'analyse « par famille ».
// Niveau 3 = résistance (indicatif). Niveaux 2/4/5 = modificateurs / marques / alias
// (déjà couverts par _EX_MODGROUPS et _EX_EQUIV). Ordre = du + spécifique au + générique.
const _MOV_PATTERNS=[
  {id:'elevation-epaules',label:'Élévation / rotation épaule',kw:['elevation laterale','elevation frontale','oiseau','face pull','tirage visage','y raise','around the world','rotation externe','rotation interne','tirage menton','upright row','haussement','shrug','croix de fer','passage d epaule','passage epaule','wall slide','glissement au mur']},
  {id:'flexion-genou',label:'Flexion de genou (ischios)',kw:['leg curl','curl ischio','ischio','nordic']}, // AVANT curl-biceps (« leg curl » ≠ curl de bras)
  // ⚠️ « jefferson » exclu le 02/08 : le Jefferson Curl est une flexion vertébrale chargée
  // (fessiers + lombaires), pas un curl de bras — le mot-clé « curl » l'attrapait. Trouvé
  // par le croisement schéma × muscles, dès le premier lancement de la famille.
  // ⚠️ `poignet`/`wrist` exclus le 02/08 : « Curl Poignet Barre » était classé en FLEXION DU
  //    COUDE parce que le mot « curl » arrive avant la règle du poignet (premier match gagnant),
  //    alors que « Extension Poignet Barre », lui, était bien rangé. Même partie du corps, deux
  //    schémas. ⭐ La même exclusion avait déjà été posée dans `_MEX` (les muscles) en ft-v669 —
  //    mais pas dans cette table-ci. Un correctif appliqué à une table et pas à sa jumelle.
  {id:'curl-biceps',label:'Flexion du coude (biceps)',kw:['marteau','curl','preacher','biceps'],non:['jefferson','leg curl','ischio','poignet','wrist']},
  // ⚠️ `dips` EXCLU (03/08) : un dips est une POUSSÉE, jamais une extension isolée du coude.
  // Le mot-clé large « triceps » l'attrapait depuis que « Dips Parallèles » a été renommé
  // « Dips Triceps (Buste Droit) » la veille — ajouter un mot dans un nom avait changé son
  // schéma EN SILENCE, et le contrôle de l'empreinte ne l'a pas vu parce qu'un renommage s'y
  // lit comme « un exercice disparu + un nouveau ». C'est EXACTEMENT le défaut qui a motivé
  // l'identifiant stable (le nom ne doit pas piloter les calculs) — pris la main dans le sac.
  {id:'extension-triceps',label:'Extension du coude (triceps)',kw:['extension triceps','barre au front','skull crusher','kickback','pushdown','extension nuque','triceps','tate press'],non:['dips','dip ']},
  {id:'mollets',label:'Extension de cheville (mollets)',kw:['mollet','calf','soleus','tibialis','tib raise']},
  {id:'extension-genou',label:'Extension de genou (quadriceps)',kw:['leg extension','extension quadriceps','quad extension','quad ext','sissy squat']},
  // ⚠️ PAS de mot-clé pour le L-Sit : « l sit » attraperait « wa·ll sit » (Chaise / Wall Sit),
  // qui est un SQUAT isométrique. Même piège que `t.?bar` → « poignet barre » (ft-v669) : la
  // recherche teste aussi SANS bornes, donc un mot-clé de 1-2 lettres est intenable ici. Le
  // L-Sit reste sans schéma — il est de toute façon « accessoire », ce qui est juste.
  // ⚠️ Le SUPERMAN est passé de « charnière de hanche » à « gainage » le 02/08 : on est allongé
  //    à plat ventre, la hanche ne se plie pas — c'est un MAINTIEN en extension, l'équivalent
  //    postérieur de la planche. Il gonflait le compte des charnières dans l'équilibre de séance.
  //    Rangé avec le Bird Dog, qui est exactement de la même nature.
  {id:'gainage-abdos',label:'Gainage / abdominaux',kw:['hollow body','windshield','drapeau','dragon flag','grimpeur','mountain climber','chaise romaine','rotation obliques','rotation machine obliques','gainage','planche','plank','crunch','abdo','releve de jambe','releve de genou','russian twist','sit up','vacuum','roue abdo','ab wheel','bird dog','superman']},
  {id:'hip-hinge',label:'Charnière de hanche (hip hinge)',kw:['tirage en rack','rack pull','souleve de terre','deadlift','good morning','hip thrust','poussee de hanche','glute bridge','pont fessier','roumain','romanian','kettlebell swing','swing','pull through','jefferson','hyperextension','extension lombaire','ghd','glute ham']},
  {id:'fente',label:'Fente',kw:['fente','lunge','split squat','bulgare','montee sur box','step up','cossack']},
  {id:'squat',label:'Squat (flexion hanche+genou)',kw:['squat','press jambe','leg press','hack','pendulum','belt squat','presse a cuisse','wall sit','sled']},
  {id:'poussee-verticale',label:'Poussée verticale (au-dessus de la tête)',kw:['developpe haltere assis','developpe assis','developpe landmine','developpe militaire','militaire','developpe epaule','shoulder press','overhead press','developpe nuque','arnold','developpe assis machine','landmine press','thruster','handstand']},
  {id:'poussee-horizontale',label:'Poussée horizontale (pectoraux)',kw:['developpe couche','bench press','couche','chest press','ecarte','pec deck','pompe','push up','dips','croise poulie','crossover','decline','incline','hex press','svend']},
  {id:'tirage-vertical',label:'Tirage vertical',kw:['tirage poulie haute','tirage vertical','pulldown','lat pull','traction','pull up','tirage nuque','tirage poitrine','rocky pull','muscle up','dead hang','suspension passive']},
  {id:'tirage-horizontal',label:'Tirage horizontal',kw:['tirage iso','iso lateral','rowing','tirage horizontal','tirage poulie basse','seal row','meadows','yates','renegade','bent over','bucheron','pull over','pullover','chariot']},
  // ── Deux schémas ajoutés le 29/07/2026 (ft-v670), sur demande de Michel et d'après la
  // taxonomie de référence (pousser · tirer · flexion de genou · charnière de hanche ·
  // ROTATION · PORTER). Il manquait « porter » et l'explosif : 6 exercices n'avaient
  // AUCUN schéma, donc Milo les appelait « accessoire » par défaut et le garde-fou
  // anti-fusion de l'import était désactivé pour eux.
  {id:'hanche-laterale',label:'Abduction / adduction de hanche',kw:['abduction','adduction','abducteur','adducteur']}, // n'avaient AUCUN schéma → invisibles à l'équilibre de séance (audit 02/08)
  {id:'poignet',label:'Flexion / rotation du poignet',kw:['curl poignet','extension poignet','wrist','pronation','supination','avant-bras','avant bras']},
  {id:'porte',label:'Porté (carry)',kw:['farmer','fermier','porte','carry','yoke','valise','suitcase','overhead carry']},
  // Cardio machines et déplacements : ce ne sont pas des schémas de FORCE, mais les laisser sans
  // schéma les rendait invisibles à l'équilibre de séance (mesuré au dump du 01/08).
  {id:'cardio',label:'Cardio / conditionnement',kw:['air bike','assault bike','ski erg','ergometre de ski','bear crawl','marche de l ours','rameur','tapis','elliptique','velo','battle rope','corde ondulatoire']},
  // ⚠️ Les mouvements EXPLOSIFS sont séparés des sauts : l'arraché et l'épaulé-jeté sont
  // des mouvements PRINCIPAUX (voir _EX_ANCRE_PATTERNS), un burpee ou un box jump est du
  // conditionnement — les mélanger ferait bâtir une séance autour d'un burpee.
  {id:'halterophilie',label:'Haltérophilie (explosif)',kw:['arrache','snatch','epaule jete','epaule barre','clean and jerk','clean jerk','clean','jerk','turkish','get up','thruster']},
  // ⚠️ La CORDE ONDULATOIRE (battle rope) est passée de « saut / pliométrie » à « cardio »
  //    le 02/08 : on n'y saute pas, les pieds ne quittent jamais le sol. C'est le croisement
  //    ⑤ (schéma ⟷ muscles) qui l'a signalé, en voyant un schéma de saut sur un exercice
  //    dont les muscles sont les épaules et le gainage.
  {id:'saut-plyo',label:'Saut / pliométrie',kw:['box jump','saut sur box','burpee','saut a la corde','corde a sauter','jump','plyo','sprint','jumping jack','wall ball']}
];
// Stemme les pluriels MAIS garde tous les mots (ne PAS retirer les mots vides ici :
// sinon un mot-clé « curl haltère » se réduirait à « curl » et matcherait « leg curl »).
function _movNorm(s){return _normEx(s).split(' ').filter(Boolean).map(_exStem).join(' ');}
// ─── 🔥 LA MONTÉE EN CHARGE — CALCULÉE PAR LE CODE (10/08/2026) ───────────────────────────
// Michel, après une vraie séance : Milo lui propose « 70×5 (É) → 130×3 ». Il signale le trou,
// Milo répond « t'as raison, j'ai zappé » — et repropose EXACTEMENT LA MÊME CHOSE. Il a fallu
// que Michel écrive « 60 kg d'un coup » pour qu'il corrige.
//
// ⚠️ MILO N'AVAIT RIEN ZAPPÉ : il a suivi la consigne à la lettre. Elle disait
// « échauffement (mobilité + **1-2 séries légères** de montée en charge) ». Une série légère à
// 70, puis le travail — c'est littéralement ce qui était demandé. *Le problème n'était pas le
// modèle, c'était la consigne* : « 1-2 séries » ne veut rien dire sans la charge. Pour 60 kg
// une suffit ; pour 130 kg il en faut quatre. Un NOMBRE FIXE là où il faut une PROGRESSION.
// Michel : « c'est plus un manque d'informations, donc c'est quelque chose qui manque dans le Code. »
//
// 👉 MÊME MOTIF QUE `_dateAnnoncee` : Milo peut produire un résultat PLAUSIBLE MAIS FAUX que
// l'app enregistre sans pouvoir s'en apercevoir. Quand un calcul est déterministe, il revient
// au CODE, pas au modèle. Ici l'erreur ne coûte pas une date fausse — elle coûte une blessure.
//
// 📚 LES RÈGLES, cherchées et croisées (Starting Strength · Bay Strength · Ironside · Hevy ·
//    Wendler 5/3/1), parce qu'inventer des pourcentages sur un sujet de blessure n'est pas une
//    option — c'est Michel qui a demandé la vérification, et il avait raison :
//    · échauffer avec LE MÊME mouvement ;
//    · partir de 40-50 % de la charge du jour ;
//    · monter par paliers de 10-15 % de cette charge ;
//    · dernier palier à 5-10 % SOUS la charge de travail ;
//    · reps décroissantes (5 → 3 → 2 → 1) ;
//    · 2-3 paliers si léger, 4-5 si lourd — au-delà de 5 on fatigue au lieu de préparer ;
//    · au-delà de 85-90 % de la charge, ce n'est plus un échauffement mais une série de TRAVAIL.
const _MONTEE_SEUIL_KG = 40;
/* ⚖️ LE DÉPART DE LA MONTÉE : 62 % DE LA CHARGE (relevé de 55 % le 15/08/2026)
   Michel : *« c'est normal qu'il me chauffe sur le développé couché, mais en même temps il y a
   beaucoup d'échauffement »*. Le seuil de 55 % était la cause d'un palier de trop : Milo proposait
   50 → 65 → 75 → 83 pour 85 kg (une montée en 4 paliers, 11 répétitions, parfaitement dans les
   clous de la littérature : 3 à 5 paliers, 10 à 25 répétitions). Comme 50 kg vaut **59 %** de 85,
   l'app préposait un 5ᵉ palier à 35 kg.
   ⚠️ AUCUNE SOURCE NE RÉCLAME UN POINT DE DÉPART PRÉCIS. Elles parlent d'écarts de 15-20 % de la
   charge de travail entre paliers — et cet écart-là est déjà contrôlé, séparément, par la règle du
   trou. Le départ ne sert qu'à empêcher qu'on attaque la séance à deux tiers de sa charge, articu-
   lation froide. 62 % accepte une montée qui démarre à 59 % (celles de Milo) et refuse un
   démarrage à 70 %. ⚠️ C'est un JUGEMENT, comme le plancher de 15 kg de la règle du trou — il est
   écrit ici pour qu'on sache quoi rouvrir si un jour il gêne.
   ⚠️ Une seule constante pour les DEUX usages (le reproche et l'insertion d'un palier) : ils
   divergeraient sinon, et l'app jugerait selon une règle qu'elle n'applique pas (R2). */
const _MONTEE_DEPART_MAX = 0.62;          // en dessous, une montée en 4 paliers n'a aucun sens
// ⚠️ On réutilise `_movPattern` plutôt que d'écrire une seconde liste d'exercices (R2/R13) :
// deux listes du même métier finiraient par diverger. Seuls les mouvements POLYARTICULAIRES
// méritent une montée — un curl ou une extension de triceps, non.
const _MOV_MONTEE = ['squat','hip-hinge','poussee-horizontale','poussee-verticale',
                     'tirage-horizontal','tirage-vertical','fente','halterophilie'];

/**
 * Construit la montée en charge pour une charge de travail donnée.
 * @param {number} kgTravail — la charge des séries de travail
 * @param {number} [pas=2.5] — l'arrondi (2,5 kg = disques de 1,25 kg de chaque côté)
 * @returns {Array<{kg:number,reps:number,type:'É'}>} — vide si la charge est trop légère
 */
/* ⚖️ LE PAS DE CHARGE DÉPEND DU MATÉRIEL — 27,5 kg EN HALTÈRES N'EXISTE PAS (15/08/2026)
   Michel : *« dans certaines séries il met 82,5 ; dans une salle c'est chiant de trouver les
   poids de 1,25, je perds du temps de fou. Ensuite les haltères : un poids de 27,5 n'existe pas
   tout simplement. Pareil pour les machines à poulies — donc ou on choisit moins ou plus. »*
   ⚠️ CE N'EST PAS UN DÉTAIL DE CONFORT : une charge impossible à charger, c'est du temps perdu à
   fouiller le râtelier au milieu d'une montée en charge, ou un palier sauté. L'app proposait un
   arrondi unique de **2,5 kg** pour tout le monde et tout le matériel.
   ⭐ LES PAS VIENNENT DE SES PROPRES DONNÉES, pas d'une supposition : sur 31 séances, TOUTES ses
   charges d'haltères à deux bras sont des multiples de **4** (Curl 32·40·44 · Couché 44·52·60·68 ·
   Incliné 36·44·48·52·56·60·64) — soit 2 kg par haltère, additionnés. Ses barres tournent à **5**
   (Squat 20·40·60·70·80·90 · SDT Roumain 40→100), ses machines à **5** aussi.
   ⚠️ ET ON ARRONDIT VERS LE BAS. Pour un ÉCHAUFFEMENT, plus léger n'est jamais un risque, tandis
   que plus lourd fatigue avant la série de travail (R29 : le coût de l'erreur n'est pas
   symétrique). C'est aussi ce que Michel demande : « ou on choisit moins ou plus ».
   ⚠️ Ne s'applique QU'AUX CHARGES QUE L'APP FABRIQUE. Une charge écrite par Milo ou saisie à la
   main n'est jamais retouchée : ce serait décider à sa place (PB-008).
   ⭐⭐ ET C'EST EXACTEMENT CE TROU QUI A FAIT REVENIR MICHEL LE 19/08 : *« il ne compte pas le
   déplacement dans la salle, quand il me met 82,5 faut le trouver les poids de 2,5 »*. La règle
   ci-dessus a bien arrêté les 82,5 dans les paliers que l'APP fabrique — mais **Milo, lui, n'a
   jamais reçu cette table**, donc il continuait d'écrire 82,5 et 27,5. `_pasCharge` n'apparaissait
   nulle part dans `coach.js` (vérifié : 0 occurrence).
   👉 Le correctif n'est PAS d'arrondir Milo après coup — ça, ce serait vraiment décider à sa
   place, et PB-008 tient toujours. C'est de lui DONNER la table pour qu'il écrive 80 ou 85 du
   premier coup (R4 : l'information doit descendre jusqu'à la donnée, ici jusqu'au prompt).
   ⚠️ UNE SEULE TABLE, lue par les deux (R2) : `_PAS_CHARGE_TABLE` ci-dessous. La dupliquer dans
   `coach.js` garantirait qu'un jour l'app arrondit à 4 kg pendant que Milo écrit des 2,5. */
const _PAS_CHARGE_TABLE = {
  libre_uni : 2,    // un seul haltère
  libre     : 4,    // haltères 2 bras : 2 kg par haltère, additionnés
  elast     : 2.5,  // élastiques / TRX / poids du corps : pas de disques, on reste fin
  trx       : 2.5,
  corps     : 2.5,
  autre     : 5     // barre, machine, poulie : 2,5 kg par côté, ou cran de 5
};
function _pasCharge(nom){
  let eq='autre'; try{ eq=_exEquip(nom); }catch(e){}
  let uni=false; try{ uni=(typeof estUnilateral==='function') && estUnilateral(nom); }catch(e){}
  const T=_PAS_CHARGE_TABLE;
  if(eq==='libre') return uni ? T.libre_uni : T.libre;
  if(eq==='elast'||eq==='trx'||eq==='corps') return T[eq];
  return T.autre;
}
/* 🔢 LES RÉPÉTITIONS D'UN PALIER SE LISENT SUR SA CHARGE, PAS SUR SA POSITION (17/08/2026)
   Michel, séance du 16/08, Tirage Poulie Haute : **5 · 3 · 5 · 3 · 3** répétitions en montant en
   charge. *Plus lourd et PLUS de répétitions* : ça ne se fait nulle part, et ça se voit au premier
   coup d'œil. La cause était un `reps:3` **en dur** sur chaque palier inséré, qui ne regardait ni
   la charge ni ses voisins.
   ⚠️⚠️ ET LA 1ʳᵉ CORRECTION ÉTAIT PIRE — mesurée, puis jetée (R30) : faire hériter le palier
   inséré des répétitions de son VOISIN donnait « 70 kg × 1 » au milieu d'une montée vers 130.
   *Un voisin n'est pas une raison ; la charge en est une.* Les sources décrivent une décroissance
   liée à l'INTENSITÉ (5 → 3 → 2 → 1 à mesure qu'on approche de la charge du jour), pas au rang du
   palier. Le résultat est décroissant par construction, quel que soit le nombre de paliers.
   ⚠️ UNE SEULE ÉCHELLE POUR LES DEUX USAGES (le barème complet et le palier inséré) : deux
   barèmes de répétitions finiraient par diverger, et l'app produirait une montée que son propre
   contrôleur juge mauvaise — c'est déjà arrivé le 10/08 sur les charges (R2).
   ⚠️ Le palier au-delà de 85 % rend 1 : c'est exactement ce que `_monteeDefauts` exige (« plus de
   2 reps à 85 % de la charge, c'est déjà une série de travail ») — la règle et le contrôle disent
   la même chose parce qu'ils sont écrits une seule fois. */
/* ⚖️ LES ZONES D'INTENSITÉ D'UNE MONTÉE — UN SEUL PROPRIÉTAIRE (31/08/2026)
   Les répétitions d'un palier ET son repos se lisent tous les deux sur la même chose : la part de
   la charge de travail que ce palier représente. Écrire 0,85 à deux endroits garantirait qu'un
   jour l'app compte 1 répétition sur un palier qu'elle juge « léger » côté repos (R2). */
const _PALIER_ZONES = { lourd:0.85, moyen:0.75, soutenu:0.60 };
function _repsPalier(kg, kgTravail){
  const T = +kgTravail || 0, k = +kg || 0;
  if(!(T > 0)) return 5;
  const pct = k/T;
  if(pct >= _PALIER_ZONES.lourd) return 1;
  if(pct >= _PALIER_ZONES.moyen) return 2;
  if(pct >= _PALIER_ZONES.soutenu) return 3;
  return 5;
}
/* ⏱️ LE REPOS D'UN PALIER SE LIT SUR SA CHARGE, PAS SUR SON TYPE (31/08/2026)
   Relevé dans une revue des séances de Michel, puis MESURÉ sur son soulevé de terre : les trois
   transitions d'échauffement rendaient **45 s à plat** — donc `100×2 → 115×1`, c'est-à-dire un
   passage à **88 % de la charge du jour**, 45 secondes après un palier à 77 %.
   ⚠️ LA MOITIÉ DU PROBLÈME ÉTAIT DÉJÀ RÉGLÉE, et il faut le dire pour ne pas la refaire : le
   dernier palier suivi d'une SÉRIE DE TRAVAIL prend déjà le repos de travail (règle du 17/08).
   Ce qui manquait, c'est le repos entre deux paliers *quand le second est déjà lourd*.
   👉 Ce sont les MÊMES zones que les répétitions (`_PALIER_ZONES`) : un palier qui mérite d'être
   fait en 1 répétition mérite d'être abordé reposé. *Une seule échelle d'intensité pour toute la
   montée* (R2) — deux barèmes finiraient par se contredire, comme le 10/08 sur les charges.
   ⛔ ON N'INVENTE PAS DE 4ᵉ CHIFFRE : 45 s est le repos d'échauffement existant, 90 s et 120 s
   sont les paliers déjà employés par les presets de la barre de repos.
   ⚠️ ET ÇA NE RACCOURCIT JAMAIS RIEN (appliqué chez l'appelant) : on ne descend jamais sous les
   45 s d'avant, et on ne dépasse jamais le repos que la personne a réglé pour ses séries de
   travail — se reposer plus entre deux échauffements qu'entre deux séries lourdes n'aurait
   aucun sens.
   ⭐ Rappel qui borne la portée de ce correctif : depuis `repos-maximum`, ce chrono est un
   MAXIMUM, jamais un compte à rebours à subir. On corrige une suggestion par défaut, on
   n'impose rien de plus qu'avant. */
const _REPOS_PALIER = { lourd:120, moyen:90, leger:45 };
/* ⚠️ L'ÉTIQUETTE SUIT LA ZONE RÉELLEMENT APPLIQUÉE — trouvé en regardant l'écran, pas le code.
   Ma 1ʳᵉ version écrivait « palier lourd » dès que le repos montait : à 77 % de la charge de
   travail, l'écran affirmait donc quelque chose de faux sur la série qui vient. *Une mesure juste
   peut produire une phrase fausse* (la leçon de ft-v1035). Un seul propriétaire des deux : la
   même fonction rend la zone, le repos et le mot. */
const _LABEL_PALIER = { lourd:'Échauffement · palier lourd',
                        moyen:'Échauffement · ça monte',
                        leger:'' };
function _zonePalier(kgSuivant, kgTravail){
  const T = +kgTravail || 0, k = +kgSuivant || 0;
  if(!(T > 0) || !(k > 0)) return 'leger';
  const pct = k/T;
  if(pct >= _PALIER_ZONES.lourd) return 'lourd';
  if(pct >= _PALIER_ZONES.moyen) return 'moyen';
  return 'leger';
}
function _reposPalier(kgSuivant, kgTravail){
  return _REPOS_PALIER[_zonePalier(kgSuivant, kgTravail)];
}
/* ⚖️ LA CHARGE DE TRAVAIL D'UN EXERCICE — un seul propriétaire (R2)
   `_completerMonteeEnCharge` la calculait chez elle ; le repos en a besoin aussi. Deux calculs du
   même chiffre divergeraient, et l'app appliquerait un repos calé sur une charge que sa propre
   montée ne reconnaît pas. */
function _kgTravailEx(ex){
  const sets = (ex && Array.isArray(ex.sets)) ? ex.sets : [];
  return sets.filter(s=>s && s.type!=='É' && s.type!=='W')
             .reduce((m,s)=>Math.max(m, +s.kg||0), 0);
}
/* 🎯 UNE CHARGE QU'ELLE A DÉJÀ CHARGÉE EXISTE FORCÉMENT (17/08/2026)
   Michel, le 15/08 : *« dans une salle c'est chiant de trouver les poids de 1,25, je perds du
   temps de fou »*, et le 16/08 sur son tirage à la poulie, des charges en 0,5 kg qui ne tombent
   sur aucun cran. Le pas par MATÉRIEL (`_pasCharge`) a réglé les haltères et les barres ; il
   suppose 5 kg pour toutes les machines, et beaucoup de piles ne sont pas sur des 5.
   👉 CE QU'ON FAIT : quand l'app FABRIQUE un palier, elle regarde si la personne a déjà chargé
   une valeur proche (±8 %) sur CET exercice, et prend celle-là. *Une charge qu'elle a déjà mise
   existe forcément sur cette machine* — c'est la preuve la plus solide qu'on puisse avoir, et
   elle ne demande aucune supposition.

   ⛔⛔ L'IDÉE ÉVIDENTE A ÉTÉ CONSTRUITE, MESURÉE SUR SES 31 SÉANCES, ET JETÉE (R30).
   Elle consistait à DÉDUIRE le cran de la machine (le plus petit écart entre deux charges déjà
   faites, validé si toutes les charges en sont des multiples). Sur ses vraies données elle
   répond **0,5 kg** pour le tirage poulie, **0,5** pour l'abduction, **1,0** pour le pec deck et
   **10** pour la presse à cuisses — c'est-à-dire du bruit de saisie manuelle pris pour une
   grille. *Une inférence fausse aurait produit des charges aussi impossibles qu'aujourd'hui,
   mais avec l'assurance en plus* (R29 : le droit de deviner dépend du coût de l'erreur, et ici
   l'erreur se paie devant le râtelier). On ne devine donc RIEN : on ne fait que reconnaître.

   ⚠️ ET LE RECALAGE NE PASSE QUE S'IL RESTE VALIDE : la montée recalée doit toujours satisfaire
   `_monteeSuffisante`, sinon on garde l'originale. Sans ce contrôle, un décalage de 8 % pourrait
   creuser un trou que l'app REPROCHERAIT ensuite à Milo — l'app produirait une montée que son
   propre contrôleur juge mauvaise, ce qui est arrivé le 10/08 (R2). */
let _chargesVues=null, _chargesVuesN=-1;
function _chargesDejaFaites(nom){
  const n=(S.sessions||[]).length;
  if(_chargesVues===null || _chargesVuesN!==n){
    _chargesVues={}; _chargesVuesN=n;
    (S.sessions||[]).forEach(function(se){ (se&&se.exs||[]).forEach(function(e){
      if(!e||!e.name) return;
      const a=_chargesVues[e.name]||(_chargesVues[e.name]=[]);
      (e.sets||[]).forEach(function(x){ const k=+((x||{}).kg)||0; if(k>0 && a.indexOf(k)<0) a.push(k); });
    });});
    for(const k in _chargesVues) _chargesVues[k].sort(function(x,y){return x-y;});
  }
  return _chargesVues[nom]||[];
}
function _snapCharge(nom, kg){
  const k=+kg||0; if(!(k>0)) return kg;
  const vues=_chargesDejaFaites(nom);
  if(vues.indexOf(k)>=0 || vues.length<3) return kg;
  let best=null, d=0.08*k;
  vues.forEach(function(c){ const e=Math.abs(c-k); if(e<=d){ d=e; best=c; } });
  return best===null ? kg : best;
}
/** Recale une montée sur les charges déjà faites — et ANNULE tout si le contrôleur n'est plus content. */
function _snapMontee(montee, nom, kgTravail){
  if(!montee||!montee.length) return montee;
  const out=montee.map(function(sx){
    if(sx && sx._fixe) return sx;                       // ce que Milo a écrit ne se recale pas
    const k=_snapCharge(nom, sx.kg);
    return (k===sx.kg) ? sx : Object.assign({}, sx, {kg:k});
  });
  for(let i=0;i<out.length;i++){
    if(!((+out[i].kg||0)>0) || (+out[i].kg||0)>=kgTravail) return montee;   // jamais au-dessus du travail
    if(i && (+out[i].kg||0)<=(+out[i-1].kg||0)) return montee;              // toujours croissant
  }
  return _monteeSuffisante(out, kgTravail) ? out : montee;
}
function _monteeEnCharge(kgTravail, pas, nom){
  pas = pas || 2.5;
  const T = +kgTravail || 0;
  if(!(T >= _MONTEE_SEUIL_KG)) return [];
  // ⚠️⚠️ LE GÉNÉRATEUR PASSE SON PROPRE CONTRÔLE (corrigé le 11/08) — et c'est tout l'intérêt.
  // La 1ʳᵉ version (10/08) portait trois plans écrits à la main : sous 60 kg elle sautait de
  // 50 % à 75 % de la charge, soit **25 %** d'un coup, quand la règle dit 10-15 %. Autrement dit
  // `_monteeSuffisante(_monteeEnCharge(80), 80)` répondait **false** : l'app produisait une
  // montée qu'elle jugeait elle-même mauvaise, et depuis ft-v823 elle l'aurait REPROCHÉE à Milo.
  // *Deux sources qui se contredisent, la famille de bugs la plus vicieuse du projet.*
  // Le test ne l'avait pas vu parce qu'il ne vérifiait la cohérence qu'à **130 kg**, le seul
  // poids où les plans écrits à la main tombaient juste.
  // 👉 On ne CHOISIT plus le nombre de paliers : on prend le plus PETIT qui satisfait la règle.
  // Une seule règle, écrite une seule fois (R2) — le barème ne peut plus diverger du contrôle.
  const depart = T < 60 ? 0.50 : 0.45;      // 40-50 % de la charge du jour
  for(let n=2; n<=5; n++){                  // n = nombre de paliers
    const out = [];
    for(let k=0; k<n; k++){
      /* ⚠️ VERS LE BAS, SAUF LE DERNIER PALIER. Arrondir tout vers le bas allège chaque marche,
         donc CREUSE l'écart avec la charge de travail — et le générateur ajoute alors un palier
         pour le combler. Mesuré : le développé épaules à 72 kg passait de 3 à 4 paliers, soit
         l'inverse de ce qu'on cherche. Le dernier palier a un autre rôle que les précédents : il
         doit être PROCHE de la charge de travail (5-10 % sous), pas léger. Il s'arrondit donc au
         plus proche ; sur 1-2 répétitions ça ne fatigue pas. */
      const arr = (k===n-1) ? Math.round : Math.floor;
      const kg = arr(T*(depart + k*(1-depart)/n)/pas)*pas;
      if(kg <= 0 || kg >= T) continue;                      // jamais au-dessus de la charge du jour
      if(out.length && kg <= out[out.length-1].kg) continue; // jamais deux paliers identiques
      out.push({kg:kg, reps:_repsPalier(kg, T), type:'É'});
    }
    if(out.length && _monteeSuffisante(out, T)) return nom ? _snapMontee(out, nom, T) : out;
  }
  return [];   // aucun découpage ne satisfait la règle → on se tait plutôt que de proposer faux
}

/**
 * La montée déjà présente est-elle acceptable ? Deux conditions, tirées des règles ci-dessus.
 * ⚠️ Le seul test « le dernier palier est proche de la charge » ne suffit PAS : la séance de
 * Michel du 10/08 le passait (115 → 130 = 11,5 %) alors qu'elle avait un trou de 23 % entre 70
 * et 100, et 3 reps à 88 % de la charge. On vérifie donc CHAQUE écart, et les reps du haut.
 */
function _monteeSuffisante(echauffements, kgTravail){
  return _monteeDefauts(echauffements, kgTravail).length === 0;
}

/**
 * Les DÉFAUTS de la montée, en clair. Même règle que ci-dessus — une seule fois écrite (R2) :
 * `_monteeSuffisante` n'est plus qu'un « aucun défaut ». Sert deux choses :
 *   ① décider s'il faut rectifier une séance proposée (`_completerMonteeEnCharge`) ;
 *   ② DIRE à Milo ce qui n'allait pas (coach.js) — sinon il ne voit que des charges brutes et
 *      écrit « la montée était propre » alors que l'app sait qu'elle ne l'était pas.
 *      C'est le motif R4 : l'app SAIT, mais l'info n'atteint jamais la donnée qu'on lui envoie.
 * @returns {string[]} — vide si la montée est bonne
 */
/* ⛔⛔ `kgPremiere` (24/09/2026) — LA SÉRIE QUI SUIT RÉELLEMENT LE DERNIER PALIER. Retour de Michel,
   capture à l'appui : Larsen 80×4 · 80×4 · 85×3 · 90×3, et Milo écrit « le saut 70→90 est un peu
   abrupt ». ⭐ MESURÉ : c'est l'APP qui le lui disait — `[saut de 22 % entre 70 et 90 kg]` — parce
   que la chaîne des échauffements était fermée par la charge MAXIMALE (90) au lieu de la série
   qui a VRAIMENT suivi le 70 (80). *Un saut entre deux charges qui ne se sont jamais suivies est
   un fait fabriqué, et Milo le répète comme un fait.*
   ⛔ LA RÈGLE NE CHANGE PAS : mêmes seuils (18 % ET 15 kg), mêmes pourcentages — toujours rapportés
   à la charge de travail `T`. Seul le DERNIER MAILLON de la chaîne devient la charge réellement
   soulevée ensuite. Sans `kgPremiere` (le générateur, qui raisonne sur une charge prévue),
   rien ne bouge. */
function _monteeDefauts(echauffements, kgTravail, kgPremiere){
  const T = +kgTravail || 0;
  const out = [];
  if(!(T > 0)) return out;
  const pct = k => Math.round(100*k/T);
  const paliers = (echauffements||[]).map(s=>+s.kg||0).filter(k=>k>0).sort((a,b)=>a-b);
  if(!paliers.length) return ['aucune montée en charge avant '+T+' kg'];
  if(paliers[0] > _MONTEE_DEPART_MAX*T){                     // on ne démarre pas assez bas
    out.push('démarrage à '+paliers[0]+' kg, soit '+pct(paliers[0])+' % de la charge (viser 40-50 %)');
  }
  const _P = +kgPremiere || 0;
  const suite = paliers.concat([(_P > 0 && _P <= T) ? _P : T]);
  for(let i=1;i<suite.length;i++){
    const dKg = suite[i]-suite[i-1];
    // Un trou = plus de 18 % de la charge **ET** plus de 15 kg d'un coup.
    // ⚠️ Le seuil en % vient des sources (paliers de 10-15 %) ; le plancher de 15 kg est un
    // JUGEMENT de notre part, et il faut savoir pourquoi il est là : sans lui, la règle en %
    // exige 4 paliers pour un mouvement à 50 kg (25 · 32,5 · 37,5 · 45), ce que personne ne
    // fait — et ça allonge une séance dont Michel dit déjà (10/08) qu'elle ne tient pas dans
    // l'heure. Un saut de 12 kg ne blesse pas ; un saut de 30 kg, si.
    // Sa séance du 10/08 reste bien signalée : 70 → 100, c'est 23 % **et** 30 kg.
    if(dKg/T > 0.18 && dKg > 15){
      out.push('saut de '+pct(dKg)+' % entre '+suite[i-1]+' et '+suite[i]+' kg (paliers de 10-15 %)');
    }
  }
  // au-delà de 85 % de la charge, plus de 2 reps ce n'est plus un échauffement (fatigue inutile)
  for(const s of (echauffements||[])){
    const k = +s.kg||0, r = +s.reps||0;
    if(k >= 0.85*T && r > 2){
      out.push(r+' reps à '+k+' kg = '+pct(k)+' % de la charge : c\'est déjà une série de travail');
    }
  }
  return out;
}

/* ═══ LE CONTRÔLE D'INTENSITÉ (ft-v980) ══════════════════════════════════════════════════
   Michel, 23/08/2026 : *« comment il a pu déduire que je pouvais faire 3 séries de 5 reps à
   95, c'est impossible je ne suis pas encore assez fort »*.

   ⭐⭐ ET LA DÉCOUVERTE EST QUE MILO NE L'AVAIT PAS DÉDUIT — IL L'AVAIT LUI-MÊME DÉMENTI.
   Questionné (« tu es sûr de toi ? »), il répond : *« ton record 105×2 → 1RM ~108 · 95×5 ≈
   88 %, très lourd pour 3 séries de 5, on vise 80-85 %, soit 85-90 kg. Je corrige : 3×5 à
   90 kg. »* Michel a dit « ne corrige pas », Milo a obéi — et c'est le bon comportement.
   👉 **Le défaut n'est donc PAS son jugement : c'est que son contrôle ne se déclenche que si
   on le questionne.** Il vérifie APRÈS, jamais AVANT.

   ⭐ LA RÉALITÉ A TRANCHÉ, ET ELLE EST DANS LES DONNÉES : ce jour-là, 95×**3** avec « pose de
   la barre à la rép. 2 », deux fois, puis **90×3**. *Michel avait raison (infaisable) et le
   90 corrigé de Milo est exactement là où il a fini.*

   ⛔⛔ POURQUOI EN CODE ET PAS DANS LE PROMPT — c'est **R7** au pied de la lettre. La question
   « 88 % du 1RM sur 3 séries de 5, est-ce tenable ? » est **arithmétique**. La confier à un
   modèle, c'est la faire dépendre d'un jour de fatigue ; et **R9** rappelle qu'on évalue sur
   le modèle des VRAIS utilisateurs, pas sur celui du fondateur. Durcir la consigne n'aurait
   fait que déplacer le problème d'un cran.

   ⭐⭐ ET LA FORMULE REPRODUIT LA CORRECTION DE MILO, INDÉPENDAMMENT — c'est ce qui la valide.
   On part de `bz()` (Brzycki, state.js) qu'on **inverse** : à partir du 1RM, quelle charge
   constitue une série MAXIMALE à R répétitions ? `1RM × (1,0278 − 0,0278·R)`. Pour Michel :
   108 × 0,889 = **96 kg** — donc son 95×5 est à 99 % de son maximum estimé **pour une seule
   série**. ⛔ Or trois séries ne sont pas une série : on applique un coefficient de tenue.
   108 × 0,889 × 0,93 = **89,3 kg**. *Milo, de son côté, avait dit 90.*
   ⚠️ **R2 : on n'écrit pas une deuxième formule de 1RM.** `bz` est le propriétaire, on ne
   fait que la retourner — sinon les deux divergeraient un jour et on ne saurait plus laquelle
   croire.

   ⚠️ LE COEFFICIENT 0,93 EST UN JUGEMENT, ET IL FAUT SAVOIR POURQUOI IL VAUT ÇA. Vérifié sur
   toute la plage contre les barèmes classiques : 3 reps → 88 % (barème 85-90) · 5 reps →
   83 % (barème 80-85, et c'est **le chiffre que Milo a cité lui-même**) · 8 reps → 75 %
   (barème 72-75). Il tient aux trois bouts ; s'il devait bouger, c'est cette ligne qu'on
   corrige, pas trois seuils dispersés.

   ⛔⛔ ON SIGNALE, ON NE CORRIGE JAMAIS TOUT SEUL (**R29**). Le cas de Michel le prouve : il
   VOULAIT ses 95 kg pour tester son max, et il avait le droit. Une app qui aurait réécrit 90
   à sa place aurait décidé de son entraînement. *On montre le calcul, la personne tranche.*

   ⛔ ET SI ON NE SAIT PAS, ON SE TAIT. Sans 1RM connu pour l'exercice, la fonction rend un
   tableau VIDE — jamais une estimation de repli. Inventer un 1RM à partir de rien, puis
   avertir sur cette base, serait un faux-précis (R29) et détruirait la confiance dans les
   avertissements qui, eux, sont fondés.                                                     */
const _INT_TENUE   = 0.93;   // une série maximale ≠ N séries : coefficient de tenue (voir ci-dessus)
const _INT_LOURD   = 0.80;   // au-delà de ce % du 1RM, on parle de charge lourde
const _INT_REPOS   = 150;    // secondes : PLANCHER, décidé par Michel — voir `_cadreReposLourd`

/* 🎽 LE REPOS EXIGÉ DÉPEND DE LA DISCIPLINE — ET IL SE LIT DANS LE CADRE (27/08/2026, ft-v1043)
   Relais de session-A du 26/08, qui l'avait qualifié du « trou le plus petit et le plus
   rentable », puis choisi par Michel.

   ⛔⛔ LE DÉFAUT, MESURÉ : `_intensiteDefauts(nom, sets)` ne portait **aucune** occurrence de
   `discipline` ni de `DISC_`. Il appliquait donc **un seul chiffre — 150 s — à tout le monde**,
   pendant que `DISC_CADRE.repos` dit à chacun autre chose : *« 3 à 5 min entre les séries
   lourdes »* en force athlétique, *« 60 à 120 s »* en bodybuilding. C'est **R4** : le cadre
   restait de la PROSE envoyée à Milo, jamais un nombre que l'app vérifie — et **R2** au passage,
   puisque l'app affichait à la personne un cadre que son propre contrôle ignorait.
   👉 Le cas qui échappait : un powerlifter à **160 s** entre deux séries à 88 % ne recevait
   **rien** (160 > 150), alors que le cadre qu'il a choisi lui demande 3 à 5 min.

   ⛔⛔ ET LE PLANCHER À 150 s RESTE, PARCE QUE C'EST UNE DÉCISION, PAS UN DÉFAUT. Il vient de
   Michel : *« un 3×5 avec 90 secondes de repos c'est IMPOSSIBLE »* — dit par celui qui soulève
   la barre, sur un cas réel. Or le bas de plage de `muscu` vaut 90 s et celui de `bodybuilding`
   60 s : lire le cadre **sans plancher** aurait rendu son propre cas SILENCIEUX.
   *Une valeur dérivée n'écrase pas une décision mesurée* — on prend donc `max(150, bas de
   plage)`, ce qui **ne peut que resserrer**, jamais relâcher. Un témoin l'épingle dans les
   deux sens.

   ⛔ ET LE CADRE NE COUVRE PAS LA MÊME CHOSE POUR TOUS : chez `muscu` et `bodybuilding`, la
   plage de repos décrit des séries de travail à **65-80 %**, pas une série à 88 %. Leur bas de
   plage n'a donc rien à dire sur le cas que ce contrôle examine — raison de plus pour que le
   plancher tienne. Chez `powerbuilding`, `powerlifting` et `haltero`, la 1ʳᵉ plage citée EST
   celle du lourd (vérifié phrase par phrase sur les 5).

   ⛔⛔ CE QUI A ÉTÉ VÉRIFIÉ PUIS **PAS** CONSTRUIT, et il faut le lire (R30) :
   ① **le plafond de charge ne bouge pas d'un gramme.** Brzycki est de la **physiologie**, pas
      de la doctrine : un powerlifter n'a pas un maximum plus élevé parce qu'il est powerlifter.
      Le moduler par discipline aurait été une fausse précision.
   ② **`_INT_LOURD = 0,80` reste tel quel** — vérifié contre `DISC_CADRE.charge` : 80 % est le
      HAUT de plage de `muscu`/`bodybuilding` (65-80) et le BAS de `powerlifting`/`powerbuilding`
      (80-95 / 80-90). Il est donc déjà juste pour les cinq. *On ne « corrige » pas ce qui marche.*
   ③ **on n'avertit PAS sur une charge au-dessus du cadre**, alors que c'était l'idée la plus
      évidente : `DISC_CADRE` l'interdit lui-même, noir sur blanc — *« Du lourd ponctuel reste
      utile et ne se reproche pas »* (bodybuilding), *« machines et isolation ont toute leur
      place en accessoire — ne le reproche jamais »* (powerlifting). L'app se serait contredite
      elle-même. */
function _cadreReposLourd(disc){
  const out={sec:_INT_REPOS, txt:'3 min', cadre:false};
  try{
    const c=(typeof DISC_CADRE!=='undefined')?DISC_CADRE[disc||'muscu']:null;
    if(!c||!c.repos) return out;
    /* ⭐ ON EXTRAIT LA 1ʳᵉ PLAGE CHIFFRÉE, on ne recopie pas un nombre à la main (R2) : le jour
       où quelqu'un modifie la prose du cadre, le contrôle suit au lieu de défendre l'ancienne
       valeur. ⛔ Et si rien n'est chiffrable, on garde le plancher — jamais de repli inventé. */
    const m=String(c.repos).match(/(\d+)\s*(?:à|-|–)\s*(\d+)\s*(min|mn|s|sec|secondes?)\b/i);
    if(!m) return out;
    const mult=/^m/i.test(m[3])?60:1;
    const bas=+m[1]*mult, haut=+m[2]*mult;
    if(!(bas>0)) return out;
    out.cadre=true;
    out.sec=Math.max(_INT_REPOS, bas);          // ⛔ ne peut que RESSERRER (voir ci-dessus)
    /* ⭐ ET LE CONSEIL NOMME LA PLAGE DU CADRE au lieu du « 3 min » écrit en dur pour tout le
       monde — MAIS SEULEMENT QUAND C'EST LE CADRE QUI A FIXÉ LE SEUIL.
       ⚠️⚠️ MON 1ᵉʳ JET CITAIT LA PLAGE DANS TOUS LES CAS, ET IL SE CONTREDISAIT LUI-MÊME :
       en `muscu`, le seuil vaut 150 s (le plancher) mais la plage est 90-150 s — donc quelqu'un
       averti à **100 s** se voyait conseiller *« viser 1,5 à 2,5 min »*, une fourchette qui
       CONTIENT son propre repos. *Un conseil qui englobe ce qu'on vient de reprocher n'est pas
       un conseil, c'est une contradiction.* Même chose en bodybuilding (110 s) et en haltero.
       👉 Quand le plancher gagne, le conseil reste celui de Michel — « 3 min » —, qui est
       cohérent avec le seuil de 150 s. Un témoin épingle la règle générale : *le minimum
       conseillé ne descend JAMAIS sous le seuil qui a déclenché l'avertissement.* */
    if(bas>_INT_REPOS){
      out.txt=(mult===60)?(m[1]+' à '+m[2]+' min')
            :(haut>=120?(Math.round(bas/60*10)/10+' à '+Math.round(haut/60*10)/10+' min')
                       :(m[1]+' à '+m[2]+' s'));
    }
  }catch(e){ /* jamais bloquant : c'est un avertissement, pas une fonctionnalité */ }
  return out;
}

/* ═══ 🔑 « QUEL EST SON RECORD POUR CE NOM ? » — UN SEUL PROPRIÉTAIRE (07/09/2026, ft-v1160) ═══
   ⛔⛔ LE DÉFAUT, ET C'EST LE COMPTEUR DE ft-v1146 QUI L'A RÉVÉLÉ EN MESURANT AUTRE CHOSE.
   Capture de Michel : **4 séances proposées par Milo, `0 JUGEABLE`** — c'est-à-dire que le
   contrôle d'intensité ne s'est **jamais déclenché**, alors qu'il a des records au couché, au
   squat et au soulevé de terre.

   ⭐⭐ EN CHERCHANT POURQUOI : **deux fonctions VOISINES répondaient à la même question, et pas
   de la même façon.** `_repereDefauts` (dix lignes plus bas) essaie **quatre variantes** du nom
   puis compare en **normalisé** — et son commentaire dit pourquoi, noir sur blanc : *« si Milo
   écrit un nom voisin du catalogue, la clé de `S.prs` ne tombe pas juste »*. `_intensiteDefauts`,
   lui, faisait `S.prs[nom]` **brut**… et commence par `if(!(rm1>0)) return`.
   👉 ***Aucun record trouvé = silence TOTAL du garde-fou.*** Un nom qui ne colle pas n'abîme pas
   l'affichage : **il éteint un contrôle**, sans la moindre erreur.

   ⛔⛔ ET LE COÛT EST DOUBLE, parce que le COMPTEUR faisait le même lookup brut : une séance dont
   le nom ne tombe pas pile était comptée *« non jugeable »*. 👉 ***On mesurait un SILENCE en
   croyant mesurer une ABSENCE DE CONFLIT*** — le piège du test qui ne peut pas rougir, appliqué
   à la mesure elle-même. Et tout le chantier « adaptation des séances » attend ce chiffre.

   ⭐ C'EST **R2** : une question, un propriétaire. La logique existait déjà, elle était
   **enfermée** dans `_repereDefauts` — on l'en sort, on ne la réécrit pas (**R13**).

   ⚠️ QUAND PLUSIEURS CLÉS CORRESPONDENT (des doublons de nom, comme les quatre de ft-v1148), on
   garde **le plus GRAND** `rm1`. Ce n'est pas arbitraire : un record est un **maximum**, donc la
   plus haute des clés est la meilleure estimation de ce dont la personne est capable. Prendre la
   plus basse ferait crier le contrôle sur des charges qu'elle tient réellement — *lui dire « trop
   lourd » sur ce qu'elle vient de soulever est un fait faux sur elle* (**R29**). */
function _cibleNoms(nom){
  const variantes=[];
  const push=v=>{ if(v&&variantes.indexOf(v)<0)variantes.push(v); };
  push(nom);
  if(typeof exNomCatalogue==='function') push(exNomCatalogue(nom));
  if(typeof exNomActuel==='function')    push(exNomActuel(nom));
  if(typeof exNomCatalogue==='function'&&typeof exNomActuel==='function')
    push(exNomActuel(exNomCatalogue(nom)));
  /* ⚠️ LA NORMALISATION EST INDISPENSABLE, le résolveur NE SUFFIT PAS — mesuré :
     `exNomCatalogue('Developpe Couche')` rend `'Developpe Couche'` tel quel. Il connaît les
     alias DÉCLARÉS, pas les variantes d'accent ou de ponctuation. */
  const nz=(typeof _normEx==='function')?_normEx:(s=>String(s||'').toLowerCase());
  return variantes.map(nz);
}
// « Ce nom-là désigne-t-il le même exercice ? » — employée pour les records ET pour l'historique.
function _memeExercice(nom){
  const cibles=_cibleNoms(nom);
  const nz=(typeof _normEx==='function')?_normEx:(s=>String(s||'').toLowerCase());
  return n=>cibles.indexOf(nz(n))>=0;
}
// Rend `{cle, pr, rm1}` — ou `null` quand il n'y a AUCUN record utilisable. Jamais 0, jamais {}.
function _recordPourNom(nom){
  try{
    const meme=_memeExercice(nom);
    const prs=(typeof S!=='undefined'&&S.prs)?S.prs:{};
    let best=null;
    Object.keys(prs).forEach(k=>{
      if(!meme(k)) return;
      const v=+((prs[k]||{}).rm1)||0;
      if(v>0 && (!best||v>best.rm1)) best={cle:k, pr:prs[k], rm1:v};
    });
    return best;
  }catch(e){ return null; }   // jamais bloquant : au pire, le comportement d'avant (silence)
}

/**
 * Les défauts d'INTENSITÉ d'un exercice, en clair. Même forme que `_monteeDefauts` (R13) et
 * même double usage : ① prévenir la personne quand une séance dictée arrive ; ② le DIRE à
 * Milo, pour qu'il corrige SA prescription au lieu de commenter des charges brutes (R4).
 * @param {string} nom   nom de l'exercice (sert à retrouver le 1RM)
 * @param {object[]} sets  séries telles qu'appliquées ({kg, reps, type, rest})
 * @returns {string[]} — vide si tout va bien, VIDE AUSSI si on ne sait pas (R29)
 */
/* 🛡️ SESSION-INTEGRITY-01 / N-G2 (constat MILO-GHOST-01, 04/10/2026) — UNE SÉANCE NE SE JUGE PAS
   CONTRE LE RECORD QU'ELLE VIENT DE CRÉER. `finishWorkout` met `S.prs` à jour AVANT l'écran de fin
   et avant le débrief : `_intensiteDefauts` lisait donc le record produit par la séance elle-même.
   Mesuré : une 1ʳᵉ fois à 3×10 à 40 kg crée un 1RM de 53,3 kg, et ses propres séries passaient
   « tenables sur UNE série max » — un reproche fabriqué par l'app (et transmis à Milo).
   👉 À la fin de séance, le record de référence de chaque exercice est FIGÉ tel qu'il était AVANT
   la séance (`sess.refAvant`, même propriétaire `_recordPourNom`) ; c'est lui que lisent l'écran de
   fin et le contexte de Milo pour CETTE séance. 0 = aucune référence avant → on se tait (R29).
   ⛔ Une séance enregistrée avant ce correctif n'a pas de `refAvant` : comportement d'avant
   (record actuel). Les séances PROPOSÉES gardent le record actuel — c'est la bonne référence. */
function _refAvantDe(sess, nom){
  const r=sess&&sess.refAvant;
  if(!r||typeof r!=='object'||!Object.prototype.hasOwnProperty.call(r,nom)) return undefined;
  const v=+r[nom]; return v>0?v:0;
}
function _intensiteDefauts(nom, sets, refRm1){
  const out=[];
  try{
    /* ⛔ LE LOOKUP PASSE PAR LE PROPRIÉTAIRE UNIQUE (ft-v1160) : `S.prs[nom]` brut éteignait ce
       contrôle dès que Milo écrivait un nom voisin — et le silence est indiscernable d'un « tout
       va bien ». Le voisin `_repereDefauts` le savait depuis des semaines, pas celui-ci. */
    const r=(typeof refRm1==='number')?null:((typeof _recordPourNom==='function')?_recordPourNom(nom):null);
    const rm1=(typeof refRm1==='number')?refRm1:(r?r.rm1:0);
    if(!(rm1>0)) return out;                       // aucun record : on se tait (R29)
    // Séries de TRAVAIL seulement — un échauffement lourd est déjà l'affaire de `_monteeDefauts`.
    const trav=(sets||[]).filter(s=>s&&s.type!=='É'&&(+s.kg>0)&&(+s.reps>0));
    if(!trav.length) return out;
    // On regroupe par (charge, reps) : « 3 séries de 5 à 95 » est un fait, « une série » en est
    // un autre. C'est le NOMBRE de séries à cette charge qui décide du coefficient de tenue.
    const paq={};
    trav.forEach(s=>{ const k=(+s.kg)+'×'+(+s.reps); (paq[k]=paq[k]||{kg:+s.kg,reps:+s.reps,n:0,rest:[]}).n++;
                      if(s.rest!=null) paq[k].rest.push(+s.rest||0); });
    Object.keys(paq).forEach(k=>{
      const p=paq[k];
      // ⚠️ `bz` INVERSÉE — le même 1,0278/0,0278, jamais recopié en dur ailleurs (R2).
      const maxUneSerie = rm1*(1.0278-0.0278*Math.min(p.reps,20));
      if(!(maxUneSerie>0)) return;
      const plafond = (p.n>=2) ? maxUneSerie*_INT_TENUE : maxUneSerie;
      const pct = Math.round(100*p.kg/rm1);
      if(p.kg > plafond*1.02){                     // 2 % de marge : on n'ergote pas sur un demi-kilo
        const conseil=Math.round(plafond*2)/2;     // arrondi au demi-kilo, comme les disques
        out.push(p.n+'×'+p.reps+' à '+p.kg+' kg = '+pct+' % de ton 1RM estimé ('+Math.round(rm1)+' kg)'
          +(p.n>=2?' — tenable sur UNE série max, pas sur '+p.n+' (viser ~'+conseil+' kg)'
                  :' — au-dessus de ton maximum estimé pour '+p.reps+' reps'));
      }
      // ⛔ LE REPOS QUI NE SUIT PAS L'INTENSITÉ — et c'est MICHEL qui a tranché, pas un barème :
      // « un 3×5 avec 90 secondes de repos c'est IMPOSSIBLE ». Ce n'est donc pas une
      // prescription discutable, c'est une prescription INEXÉCUTABLE — dit par celui qui
      // soulève la barre. ⚠️ Et ce n'est pas la charge seule qui pose problème : c'est le
      // couple charge × répétitions × repos.
      if(p.kg >= rm1*_INT_LOURD && p.rest.length){
        const r=Math.min.apply(null,p.rest);
        /* 🎽 ft-v1043 — le seuil et le conseil viennent du CADRE de la discipline, plus d'un
           nombre unique pour tout le monde (voir `_cadreReposLourd`). */
        const cad=_cadreReposLourd(S.discipline);
        if(r>0 && r<cad.sec){
          out.push('repos de '+r+' s à '+pct+' % du 1RM : trop court pour du lourd (viser '+cad.txt+')');
        }
      }
    });
  }catch(e){ /* jamais bloquant : c'est un avertissement, pas une fonctionnalité */ }
  return out;
}

/* 📍 UNE CHARGE PRESCRITE SANS REPÈRE LE DIT (27/08/2026, ft-v1035)
   Vient du critère donné par Michel : *« la coach savait que moi je m'y connais ; tout le monde
   ne connaît pas ce que représente le "lourd" »*. Elle écrit « lourd » parce qu'un **référentiel
   commun** existe entre eux — le mot ne se suffit jamais à lui-même. Milo, lui, parle à des gens
   dont il ne sait parfois rien.

   ⛔⛔ LE TROU EST DANS LE VOISIN, ET IL EST MESURÉ : `_intensiteDefauts` commence par
   `if(!(rm1>0)) return out;` — **aucun record, le contrôle se tait ENTIÈREMENT**. Ce silence est
   juste pour SA question (« est-ce trop lourd ? » n'a pas de réponse sans repère), mais il laisse
   passer l'autre : *« 4×8 à 60 kg »* sur un exercice jamais fait, sans un mot. C'est **ft-v980**
   privé de garde-fou — et un chiffre inventé est PIRE que pas de chiffre pour un débutant, qui
   n'a aucun moyen de savoir qu'il est faux.

   ⛔ ON NE RETIRE PAS LE NOMBRE (R24 : informer sans bloquer). Une charge pré-remplie fait gagner
   du temps en salle, c'est le cœur du produit. Ce qui est faux, ce n'est pas le nombre : c'est
   qu'il soit présenté comme s'il était calibré. **On le nomme pour ce qu'il est.**

   ⚠️⚠️ ET LE NOM EST RÉSOLU AVANT DE CONCLURE — sans ça, on dirait « tu n'as pas de repère » à
   quelqu'un qui en a un, c'est-à-dire **un fait faux sur la personne** (R29, le pire coût
   d'erreur). `_startSessionFromMilo` prend `e.name` **brut** : si Milo écrit un nom voisin du
   catalogue, la clé de `S.prs` ne tombe pas juste. On essaie donc les variantes.
   ⭐ Vérifié au passage : un renommage d'exercice MIGRE bien le record (`S.prs[n]=S.prs[o]`),
   donc ce chemin-là ne perd rien.

   ⛔ ET LE REPÈRE N'EST PAS QUE LE 1RM : quelqu'un qui a déjà FAIT l'exercice a une référence,
   même sans record estimé. On regarde donc aussi l'historique — sinon la phrase serait fausse
   pour lui. */
function _repereDefauts(nom, sets){
  const out=[];
  try{
    /* ⭐ CES DEUX LIGNES ÉTAIENT LES VINGT D'AVANT (ft-v1160). La reconnaissance de nom vivait
       ICI, en privé, pendant que le contrôle d'intensité d'à côté faisait un lookup brut et se
       taisait. Elle est maintenant à tout le monde — *une question, un propriétaire* (R2). */
    const memeEx = _memeExercice(nom);
    const aRecord = !!_recordPourNom(nom);
    /* ⛔ L'historique se lit ICI et pas via `getPrev`, qui compare le nom EXACTEMENT et sert
       ailleurs : le corriger changerait le comportement de tous ses appelants (R14). */
    const aHisto = (S.sessions||[]).some(s=>((s.exs||s.exercises||[])
      .some(e=>e&&memeEx(e.name)&&(e.sets||[]).some(x=>x&&x.done!==false))));
    if(aRecord||aHisto) return out;              // il y a un repère → ce n'est pas notre question
    // Séries de TRAVAIL seulement : un échauffement chiffré ne prétend rien (même règle que le voisin).
    const trav=(sets||[]).filter(s=>s&&s.type!=='É'&&(+s.kg>0));
    if(!trav.length) return out;                 // aucune charge chiffrée → rien à dire (R29)
    const kgs=trav.map(s=>+s.kg).filter(k=>k>0);
    const max=Math.max.apply(null,kgs), min=Math.min.apply(null,kgs);
    const combien=(max===min)?(max+' kg'):(min+' à '+max+' kg');
    /* ⛔⛔ LE MOT DIT OÙ EST L'ABSENCE — correction de Michel, et elle rendait ma 1re version
       FAUSSE. J'avais écrit « Pas encore de repère sur cet exercice », qui se lit *« tu n'as
       jamais fait cet exercice »*. Or quelqu'un qui soulève depuis dix ans et installe l'app
       hier n'a rien dans l'app : lui dire ça, c'est **affirmer un fait faux sur lui** (R29, le
       pire coût d'erreur). L'absence est dans **l'historique de l'app**, pas dans son expérience
       — et c'est exactement ce que le code mesure, ni plus ni moins.
       ⛔ Et on informe sans accuser, comme pour le dépassement de repos : « point de départ à
       ajuster » dit ce que c'est, sans reprocher quoi que ce soit. */
    out.push('📍 Aucun repère dans ton historique pour cet exercice — '+combien+' est un point de départ à ajuster, pas une mesure.');
  }catch(e){ /* jamais bloquant */ }
  return out;
}

/**
 * COMPLÈTE la montée de Milo — elle ne la REMPLACE jamais.
 *
 * ⚠️⚠️ RÉGRESSION DU 10/08, CORRIGÉE LE 11 : la 1ʳᵉ version écrasait les séries d'échauffement
 * de Milo par les siennes. Quand le barème de l'app en produisait MOINS (2 paliers sous 60 kg
 * contre les 3 de Milo), la personne lisait **6 séries** dans le chat et en trouvait **5** dans
 * l'app. Retour de Michel le soir même : *« il me donne 6 séries mais quand j'ajoute la séance
 * il ne m'en donne que 5 »*.
 * *Je m'étais protégé contre l'AJOUT invisible et pas contre le RETRAIT — or le retrait est pire :
 * il fait mentir ce que la personne vient de lire, et rien ne le signale.*
 *
 * L'INVARIANT, tenu par un témoin permanent : **le nombre de séries ne DIMINUE jamais.**
 * On insère les paliers manquants dans l'échelle de Milo, on n'en retire aucun.
 */
function _monteeCompletee(echauffements, kgTravail, pas, nom){
  pas = pas || 2.5;
  const T = +kgTravail || 0;
  const src = (echauffements||[]).filter(s=>s && (+s.kg||0) > 0 && (+s.kg||0) < T);
  if(!src.length) return _monteeEnCharge(T, pas, nom);       // rien à préserver → barème complet (même pas)
  // ⚠️ Les paliers de Milo sont marqués FIXES : le recalage ne touche que ce que l'app fabrique.
  const out = src.slice().sort((a,b)=>(+a.kg||0)-(+b.kg||0)).map(x=>Object.assign({}, x, {_fixe:true}));
  const ARR = k => Math.floor(k/pas)*pas;   // vers le BAS (voir _pasCharge)
  // ⚠️ Les répétitions d'un palier inséré viennent de sa CHARGE (`_repsPalier`), jamais d'un
  // forfait ni de ses voisins — voir la démonstration au-dessus de `_repsPalier`. Et on ne
  // touche JAMAIS aux répétitions que Milo a écrites (PB-008 : on ne décide pas à sa place).
  /* ⚠️ PLAFOND : au-delà on fatigue au lieu de préparer (règle des 5 sources). Donc on ne peut pas
     boucher tous les trous — on bouche les PLUS GROS d'abord.
     ⛔⛔ ET CE PLAFOND N'EST PLUS UN 5 FIXE (31/08/2026) — MESURÉ, IL RENDAIT 5 PARTOUT.
     Le barème qui fabrique une montée de zéro sait déjà doser : **2 paliers à 50 kg, 3 à 70,
     4 à 130, 5 à 110** (mesuré sur 13 charges). La complétion, elle, plafonnait à 5 *quelle que
     soit la charge* — et comme Milo écrit presque toujours 3 paliers avec des écarts de ~22 %,
     elle en insérait 2 à chaque fois. Résultat mesuré : **5 paliers et 19 répétitions
     d'échauffement de 60 kg à 150 kg**, identiques. *Un squat à 60 kg recevait le protocole d'un
     squat à 150.*
     👉 LE PLAFOND VAUT DONC CE QUE LE BARÈME PRODUIRAIT POUR CETTE CHARGE — un seul propriétaire
     de la question « combien de paliers cette charge mérite-t-elle ? » (R2). Deux réponses à la
     même question, c'était exactement le défaut.
     ⚠️ ET LE NOMBRE DE SÉRIES NE DIMINUE JAMAIS (invariant du 11/08) : le plafond ne descend
     jamais sous ce que Milo a écrit — `Math.max(out.length, …)`. On cesse d'AJOUTER, on ne
     retire rien.
     ⚠️ Repli sur 5 si le barème ne rend rien (charge sous le seuil) : on garde l'ancien
     comportement plutôt que de bloquer toute insertion. */
  const _bareme = (_monteeEnCharge(T, pas, nom)||[]).length;
  const MAX = Math.max(out.length, _bareme > 0 ? _bareme : 5);
  for(let garde=0; garde<4 && out.length<MAX; garde++){
    // ① démarrage trop haut → on prépose un palier bas
    if((+out[0].kg||0) > _MONTEE_DEPART_MAX*T){
      const kg = ARR(0.45*T);
      // le palier le plus bas : au moins autant de répétitions que celui qui le suit
      const r0 = Math.max(_repsPalier(kg, T), +out[0].reps || 0);
      if(kg > 0 && kg < (+out[0].kg||0)){ out.unshift({kg:kg, reps:r0, type:'É', _add:true}); continue; }
    }
    // ② le plus gros trou (paliers + la charge de travail en bout) au-dessus de 18 %
    const suite = out.map(s=>+s.kg||0).concat([T]);
    let iPire=-1, pire=0.18;
    for(let i=1;i<suite.length;i++){
      const e=(suite[i]-suite[i-1])/T;
      if(e>pire){ pire=e; iPire=i; }
    }
    if(iPire<0) break;
    const kg = ARR((suite[iPire]+suite[iPire-1])/2);
    if(!(kg>suite[iPire-1] && kg<suite[iPire])) break;       // pas de place pour un palier
    out.splice(iPire, 0, {kg:kg, reps:_repsPalier(kg, T), type:'É', _add:true});
  }
  /* 🛡️ FILET : la suite reste décroissante, quoi qu'ait écrit Milo — mais on ne corrige QUE nos
     propres paliers. Si Milo lui-même a écrit 3 puis 5, c'est son choix et on ne le réécrit pas
     (PB-008 : on ne décide pas à sa place) ; l'app se contente de ne pas EMPIRER la suite. */
  for(let i=1;i<out.length;i++){
    if(out[i]._add && (+out[i].reps||0) > (+out[i-1].reps||0)) out[i].reps = +out[i-1].reps || out[i].reps;
  }
  const fin = nom ? _snapMontee(out, nom, T) : out;
  fin.forEach(x=>{ delete x._fixe; });
  return fin;
}

/* 🔥 ON NE S'ÉCHAUFFE PAS CINQ FOIS DANS LA MÊME SÉANCE (15/08/2026)
   Michel, devant une séance Push proposée par Milo : *« il me met de l'échauffement partout
   c'est normal ? »*. **Non, et c'est mesurable** : sur cette séance, Milo annonçait **19 séries
   → ~88 min** (il avait fait le calcul avec son rythme réel de 4,6 min/série, à sa demande de
   tenir en 1 h 30). L'app en livrait **29** — soit **+10 séries, ~+46 min**. *L'app défaisait en
   silence exactement ce qu'il venait de demander.*
   DEUX CAUSES, et la 1ʳᵉ est une duplication (R2) :
   ① le filtre lisait `_MOV_MONTEE`, une SECONDE liste de schémas moteurs, alors que l'app a déjà
      `_exRole()` — le classement ancre/accessoire, qui sait précisément qu'un **Pec Deck** ou un
      **Tirage Visage** sont des isolations rangées dans un schéma de « poussée/tirage ». Le
      Pec Deck recevait donc 3 paliers d'échauffement (5×27,5 → 3×37,5 → 2×50) avant 3×12.
      *Le garde-fou existait, il était écrit deux fois, et c'est la mauvaise version qui servait.*
   ② rien ne regardait la SÉANCE, seulement l'exercice. Après un développé couché lourd (4 paliers
      + 3×5 @ 85 kg), le développé incliné qui suit n'a pas besoin d'une 2ᵉ montée : **on est déjà
      chaud sur ce mouvement-là**. Un exercice ne s'échauffe donc que si son schéma moteur n'a pas
      déjà été chargé lourd dans la même séance.
   ⚠️ SEUL UN ANCRE « CHAUFFE » SON SCHÉMA, jamais un accessoire : sinon un Pec Deck placé avant le
   développé couché supprimerait la montée du développé. *Une montée en trop coûte du temps ; une
   montée manquante sur une barre lourde coûte une épaule* (R29 : le droit de deviner dépend du
   coût de l'erreur — ici il n'est pas symétrique).
   ⚠️ RETRAIT VOLONTAIRE (R30) : `_MOV_MONTEE` n'est plus consultée. Elle contenait `fente`, que
   `_exRole` range en accessoire — donc les fentes ne reçoivent plus de montée en charge. C'est
   cohérent avec le vocabulaire de l'app, ce n'est pas un oubli. */
function _completerMonteeEnCharge(sess){
  try{
    if(!sess || !Array.isArray(sess.exs)) return sess;
    const chauffe = {};   // schémas moteurs déjà chargés lourd DANS CETTE SÉANCE
    let dejaChauffe = false;   // un ancre lourd a-t-il déjà été fait ? (→ on est chaud)
    sess.exs.forEach(function(ex){
      const sets = Array.isArray(ex.sets) ? ex.sets : [];
      const travail = sets.filter(s=>s && s.type!=='É' && s.type!=='W');
      if(!travail.length) return;
      const kgT = _kgTravailEx(ex);   // ⚠️ un seul propriétaire, partagé avec le repos (R2)
      if(!(kgT >= _MONTEE_SEUIL_KG)) return;
      let pat=null; try{ pat=_movPattern(ex.name); }catch(e){}
      let role='accessoire'; try{ role=_exRole(ex.name); }catch(e){}
      if(role !== 'ancre') return;                          // isolation / accessoire → on ne touche pas
      if(pat && chauffe[pat]) return;                       // ce mouvement a déjà été chauffé plus haut
      const premier = !dejaChauffe;                         // est-ce le PREMIER ancre lourd de la séance ?
      if(pat) chauffe[pat] = true;                          // seul un ancre lourd chauffe son schéma
      dejaChauffe = true;
      const ech = sets.filter(s=>s && (s.type==='É'||s.type==='W'));
      if(_monteeSuffisante(ech, kgT)) return;               // sa montée est bonne → on ne touche pas
      /* 🎯 UNE MONTÉE COMPLÈTE POUR LE PREMIER ANCRE, UNE SEULE SÉRIE D'APPROCHE POUR LES SUIVANTS
         (15/08/2026, décision de Michel après recherche)
         Michel : *« il m'a mis l'échauffement partout presque »* — et sur sa séance Push, le
         développé épaules (4ᵉ exercice, sur machine) recevait 3 paliers alors qu'il venait
         d'enchaîner tout un travail de poussée.
         ⭐ CE QUE DIT LA LITTÉRATURE : le mouvement composé déjà fait a augmenté le flux sanguin,
         préparé le neuromusculaire et élevé la température de la zone ; sur un mouvement nouveau,
         « quelques répétitions légères » suffisent — pas un protocole complet. Le protocole
         complet, lui, est celui de la PREMIÈRE série lourde de la séance.
         ⚠️ On ne descend jamais à ZÉRO palier sur un mouvement neuf : le schéma moteur change
         (pousser au-dessus de la tête n'est pas pousser devant soi), et une série d'approche à
         ~85 % coûte 1 minute quand une épaule coûte des mois (R29).
         ⚠️ Et si Milo avait DÉJÀ prévu un échauffement, on n'y touche pas : le nombre de séries
         ne diminue jamais (invariant du 11/08).

         ⭐⭐ LA RÈGLE ÉTAIT ÉCRITE ET COURT-CIRCUITÉE (corrigé le 17/08/2026)
         Michel, séance du 16/08 : *« voir aussi pourquoi il me propose autant d'échauffement…
         j'ai passé presque la moitié de ma séance sur des exercices d'échauffement »*. Mesuré
         sur sa séance : le **Tirage Poulie Haute**, 2ᵉ exercice, sur machine, après un soulevé
         de terre à 130 kg — **5 paliers** d'échauffement pour 3 séries de travail.
         LA CAUSE tient en un `||` : la condition `premier || ech.length` fait basculer dans la
         complétion COMPLÈTE dès que le programme contient déjà des paliers. Or c'est le cas
         normal — Milo en propose presque toujours. *La règle « une seule série d'approche pour
         les suivants », écrite le 15/08, ne s'appliquait donc qu'aux exercices pour lesquels
         Milo n'avait rien prévu du tout, c'est-à-dire presque jamais.*
         ⭐ CE QUE DIT LA LITTÉRATURE (vérifié, demande de Michel : *« voir sur internet si c'est
         réel et prouvé surtout »*) : sur une **2ᵉ grosse barre** on est déjà chaud, 2 à 4 paliers
         suffisent ; sur un **accessoire** 0 à 2 (souvent une seule « feeder set ») ; et sur une
         **machine**, moins encore — elle est moins technique, elle ne demande ni équilibre ni
         coordination. Le protocole complet est celui de la PREMIÈRE série lourde de la séance.
         👉 Un ancre qui n'est pas le premier et qui a DÉJÀ des paliers est donc laissé tel quel.
         On n'en retire aucun (invariant du 11/08), on n'en ajoute plus. Sa montée du 16/08 passe
         de 5 paliers à 3 — ce que Milo avait écrit, ni plus ni moins.
         ⚠️ Le soulevé de terre, lui, GARDE ses 4-5 paliers : c'est la première barre lourde, et
         là les sources sont unanimes. On ne raccourcit pas ce qui est justifié. */
      let montee;
      if(premier){
        montee = _monteeCompletee(ech, kgT, _pasCharge(ex.name), ex.name);
      }else if(ech.length){
        return;                                             // déjà chaud + déjà des paliers → on n'ajoute rien
      }else{
        // ⚠️ On reprend le DERNIER palier du générateur, pas un pourcentage inventé à côté : c'est
        // la même règle, donc l'écart avec la charge de travail reste celui que l'app juge sûr
        // (le contrôle du trou l'a déjà validé pour la montée complète) — R2.
        const complet = _monteeEnCharge(kgT, _pasCharge(ex.name), ex.name);
        if(!complet.length) return;
        const haut = complet[complet.length-1];
        montee = [{kg:haut.kg, reps:2, type:'É', _add:true}];
      }
      if(!montee.length) return;
      const ajoutes = montee.filter(s=>s._add).length;
      // 🛡️ GARDE-FOU DUR : on ne livre JAMAIS moins de séries que ce que la personne a lu.
      if(montee.length + travail.length < sets.length) return;
      ex.sets = montee.concat(travail);
      ex._montee = true;
      // Dire ce qu'on a fait, et le dire JUSTE : « complétée » quand on insère dans l'échelle
      // de Milo, « ajoutée » quand il n'en avait proposé aucune.
      const dit = ech.length
        ? '⚡ Montée en charge complétée par l\'app (+' + ajoutes + ' palier' + (ajoutes>1?'s':'') + ')'
        : '⚡ Montée en charge ajoutée par l\'app';
      ex.note = ex.note ? (String(ex.note).slice(0,90) + ' · ' + dit) : dit;
    });
  }catch(e){ console.warn('[montée en charge]', e); }
  return sess;
}

function _movPattern(name){ const q=' '+_movNorm(name)+' ';
  // Écarté/fly + penché/arrière/inverse = OISEAU (élévation d'épaule), jamais une poussée pectorale.
  // Les mots-clés simples ne savent pas l'exprimer (« Écarté Haltères Buste Penché » a un mot au
  // milieu) et le kw « ecarte » de la poussée horizontale l'attraperait — bug du 30/07 (capture).
  if(/(ecarte|\bfly\b)/.test(q)&&/(penche|arriere|inverse|reverse)/.test(q)) return 'elevation-epaules';
  // Un kickback de FESSIERS n'est pas une extension de triceps : le kw 'kickback' (triceps)
  // attrapait « Extension Fessiers Arrière », « Kickback Machine » et « Kickback Cable »
  // (machines fessiers du catalogue). Même règle que _MEX : sans « triceps » dans le nom,
  // un kickback est une extension de hanche (ft-v686).
  // ⚠️ « L-Sit » ne peut pas être un simple mot-clé : le matcheur teste aussi la SOUS-CHAÎNE,
  // et « l sit » se retrouve dans « waLL SIT » → la Chaise partait en gainage (audit 02/08).
  if(/(^| )l sit( |$)/.test(q)) return 'gainage-abdos';
  // ⚠️ LE CHARIOT DE PUISSANCE (sled) — trouvé le 02/08 en CROISANT le schéma avec les muscles.
  // Le mot-clé générique « chariot » rangeait TOUTE la famille en tirage horizontal, y compris
  // la POUSSÉE et le tirage d'ÉPAULES : l'app croyait qu'on avait tiré alors qu'on avait poussé,
  // et l'équilibre de séance s'en trouvait faussé. Idem « sled » côté squat, qui happait le
  // « Sled Pull ». Le geste est ÉCRIT dans le nom — on le lit au lieu de le deviner.
  if(/chariot|sled|traineau/.test(q)){
    if(/poussee|push/.test(q))   return 'squat';              // poussée entraînée par les jambes
    if(/epaule/.test(q))         return 'elevation-epaules';
    if(/jambe/.test(q))          return 'squat';
    if(/curl/.test(q))           return 'curl-biceps';
    if(/tricep/.test(q))         return 'extension-triceps';
    if(/fente/.test(q))          return 'fente';
    return 'tirage-horizontal';                                // tirage dos / de côté / en avançant
  }
  if(/kickback/.test(q)&&!/tricep/.test(q)) return 'hip-hinge'; // /tricep/ sans s : le stemming réduit « triceps » → « tricep »
  // Un TIRAGE n'est jamais une poussée : « Tirage Incliné Poulie Haute » contenait « incliné »
  // → attrapé par la poussée horizontale (kw 'incline'). Poulie haute → vertical, sinon horizontal (ft-v686).
  if(/(^| )tirage /.test(q)&&/(incline|decline)/.test(q)) return /poulie haute/.test(q)?'tirage-vertical':'tirage-horizontal';
  // ⚠️ La TRACTION AUSTRALIENNE porte le mot « traction » mais le corps est HORIZONTAL : c'est
  // un rowing, pas un tirage vertical. Trouvé le 02/08 en relisant les 52 exercices de dos —
  // le « Rowing Inversé sous une Table », qui est EXACTEMENT le même geste, était bien rangé
  // en horizontal. Deux fiches du même mouvement, deux schémas : c'est la contradiction qui
  // l'a rendu visible, jamais la lecture d'une fiche seule.
  if(/australien|inverted row|rowing inverse/.test(q)) return 'tirage-horizontal';
  for(const p of _MOV_PATTERNS){
    // `non` = mots qui DISQUALIFIENT le schéma (ex. « jefferson » pour le curl de biceps)
    if(p.non&&p.non.some(x=>q.indexOf(_movNorm(x))>=0)) continue;
    for(const k of p.kw){ if(q.indexOf(' '+_movNorm(k)+' ')>=0 || q.indexOf(_movNorm(k))>=0) return p.id; }
  } return null; }
function _movResist(name){ const q=_normEx(name);
  if(/kettlebell/.test(q))return'kettlebell'; if(/elastique|band/.test(q))return'elastique';
  if(/poulie|cable/.test(q))return'poulie'; if(/haltere|dumbbell/.test(q))return'halteres';
  if(/smith|hammer|machine|levier|convergent|leg press|press jambe|pec deck|presse/.test(q))return'machine';
  if(/traction|pompe|dips|gainage|planche|pull up/.test(q))return'poids-du-corps';
  if(/barre|barbell/.test(q))return'barre'; return null; }
function _exTaxo(name){ return {pattern:_movPattern(name), resistance:_movResist(name)}; }
// ─── ANCRE vs ACCESSOIRE (connaissance métier du « cerveau de Milo », brique) ──
// Rôle d'un exercice DANS un programme, dérivé du schéma moteur (0 IA, déterministe).
//  • ANCRE = grand mouvement polyarticulaire de BASE qui PORTE la progression
//    (squat, hip hinge, poussée horizontale/verticale, tirage horizontal/vertical) —
//    fait en 1er, lourd, peu de reps, progression de charge suivie.
//  • ACCESSOIRE = isolation OU mouvement secondaire (curls, extensions, élévations,
//    leg curl/extension, mollets, écarté/pec deck, fentes, gainage) — volume, cible
//    un muscle, complète l'ancre. Un exo inconnu → accessoire (choix prudent).
// Garde-fou : une isolation mono-articulaire rangée dans un schéma « poussée/tirage »
// (écarté, pec deck, croisé poulie, pull-over, face pull) reste un ACCESSOIRE.
// ⚠️ « halterophilie » ajoutée aux ANCRES (ft-v670) : un arraché ou un épaulé-jeté est un
// mouvement PRINCIPAL, jamais un accessoire. En revanche « porte » et « saut-plyo » n'y sont
// PAS : un farmer's walk ou un burpee est du conditionnement — en faire une ancre pousserait
// Milo à bâtir une séance autour. (R29 : le droit de deviner dépend du coût de l'erreur.)
const _EX_ANCRE_PATTERNS=['squat','hip-hinge','poussee-horizontale','poussee-verticale','tirage-horizontal','tirage-vertical','halterophilie'];
function _exRole(name){
  const q=_normEx(name||'');
  if(/ecarte|\bfly\b|pec deck|peck deck|croise poulie|crossover|butterfly|pull ?over|face pull|tirage visage/.test(q)) return 'accessoire';
  return _EX_ANCRE_PATTERNS.includes(_movPattern(name)) ? 'ancre' : 'accessoire';
}
// Table d'équivalences SÉMANTIQUES connues (ce que le lexical ne peut pas deviner).
// clé = forme normalisée d'entrée → nom EXLIB cible. À enrichir au fil des vrais imports.
const _EX_EQUIV={
  'pec deck':'Pec Deck','pec deck fly':'Pec Deck','peck deck':'Pec Deck','ecarte machine':'Pec Deck','ecarte assis machine':'Pec Deck','butterfly':'Pec Deck','pec dec':'Pec Deck',
  'presse a cuisses':'Press Jambes 45°','presse a cuisses 45':'Press Jambes 45°','presse jambes':'Press Jambes 45°','leg press':'Press Jambes 45°','presse a jambes':'Press Jambes 45°','presse cuisse':'Press Jambes 45°',
  'chest press hammer':'Chest Press Machine Horizontale','chest press pronation':'Chest Press Machine Horizontale','developpe convergent machine':'Chest Press Machine Horizontale','developpe convergent':'Chest Press Machine Horizontale',
  'chest incline':'Chest Press Machine Inclinée','chest press incline':'Chest Press Machine Inclinée','chest incline pronation':'Chest Press Machine Inclinée','developpe incline machine':'Chest Press Machine Inclinée',
  'chest decline':'Chest Press Machine Déclinée','chest press decline':'Chest Press Machine Déclinée',
  'tirage poitrine':'Tirage Poulie Haute (Lat Pulldown)','lat pulldown':'Tirage Poulie Haute (Lat Pulldown)','tirage vertical poitrine':'Tirage Poulie Haute (Lat Pulldown)',
  /* 🔎 ft-v1170 (08/09/2026) — LES JUMEAUX FRANÇAIS QUI MANQUAIENT. Michel importe son
     programme, et « Tirage vertical » ressort en « Tirage Vertical Alterné ÉLASTIQUE » à 50 %.
     ⭐⭐ MESURÉ : le rapprocheur n'est PAS en cause — le catalogue ne contient QU'UN SEUL
     exercice portant « tirage vertical », et c'est l'élastique. En salle, *tirage vertical* =
     lat pulldown = « Tirage Poulie Haute ».
     ⛔⛔ ET LA TABLE LE SAVAIT DÉJÀ À MOITIÉ : `lat pulldown` et `tirage vertical POITRINE`
     visent la bonne fiche depuis toujours — c'est la forme NUE, celle que les gens tapent,
     qui manquait. Le concept était là, le mot non.
     ⭐ Chiffré sur la table entière : 353 clés anglaises contre 55 françaises, et 81 cibles du
     catalogue ne sont atteignables QUE par un mot anglais. C'est R8 appliqué au vocabulaire.
     ⛔ ON N'AJOUTE QUE CE QUI EST MESURÉ SUR UN VRAI DOCUMENT (son PDF) — un synonyme FAUX
     redirige un exercice EN SILENCE et coupe un historique en deux, ce qui est bien pire qu'un
     synonyme manquant (R29). Les 81 autres sont notés dans IDEES-FUTURES.md, pas devinés. */
  'tirage vertical':'Tirage Poulie Haute (Lat Pulldown)',
  /* ⚠️ Les DEUX formes, parce que `_normEx` les rend différemment — mesuré, pas supposé :
     « Presse 45° » → `presse 45` (le ° tombe) et « Presse 45 degrés » → `presse 45 degres`. */
  'presse 45':'Press Jambes 45°','presse 45 degres':'Press Jambes 45°',
  /* ⚠️ `sdt` → « Soulevé de Terre » existe depuis longtemps, mais `sdt roumain` rendait 0 %.
     ⛔ Et on n'ajoute PAS « souleve de terre roumain » écrit en toutes lettres : mesuré, il
     tombe DÉJÀ juste à 100 %. Un synonyme qui double un cas qui marche est du bruit. */
  'sdt roumain':'Soulevé de Terre Roumain Barre',
  /* 🔎 ft-v1172 (08/09/2026) — LA RÉCOLTE, ET ELLE EST COURTE EXPRÈS. Michel : *« pk ne pas
     rentrer tous ces noms dans une base de données invisible pour faire directement le bon
     changement »*. La base existe (c'est celle-ci, 525 clés) ; la question est ce qu'on a le
     DROIT d'y mettre.
     ⭐⭐ MESURÉ sur du vocabulaire de salle réel, `_matchExercise` exécuté dans la page — et le
     résultat a réduit la liste, pas allongé : sur 24 formes testées, **4 seulement ont UNE seule
     réponse possible**. Chaque cible ci-dessous est vérifiée UNIQUE dans le catalogue (un seul
     « marteau », une seule « adduction », une seule « presse mollets »).
     ⛔⛔ CE QUI A ÉTÉ ÉCARTÉ, ET POURQUOI ÇA COMPTE PLUS QUE CE QUI EST AJOUTÉ :
       · `curl ischios` (33 %) et `poussee de hanche` (50 %) → **4 à 5 variantes** chacun
         (barre / haltère / machine / unilatéral). Un synonyme trancherait EN SILENCE.
       · `developpe epaules guide` (67 %) → c'est LE cas de Michel, et il est **ambigu par
         nature** : machine guidée ou haltères ? *Si l'expert hésite, on n'ajoute pas* (R29).
       · `tirage vertical nuque` → **6 exercices** portent « nuque ». Écarté pour la même raison.
       · `elliptique`, `velo`, `rameur`, `tapis de course` → ⛔ **surtout pas ici** : mesuré,
         `_estCreneauCardio` les rend TOUS `true` (ft-v1168). Ce ne sont pas des exercices, ce
         sont des créneaux de cardio. Les mettre dans cette table les transformerait en exercices
         de musculation — le défaut exact que ft-v1168 vient de réparer.
     ⭐ `adducteurs machine` est un cas R8 en miniature : `abducteurs machine` était là depuis
     toujours, **son jumeau non** — mesuré, l'un rendait 95 % et l'autre 0 %. */
  'biceps marteau':'Marteau',
  'adducteurs machine':'Adduction Cuisses (Leg Adduction)','assis adducteurs machine':'Adduction Cuisses (Leg Adduction)',
  'presse a mollets':'Presse Mollets (Leg Press)',
  /* ⛔⛔ ft-v1175 (08/09/2026) — LA CIBLE N'EXISTAIT PLUS, ET LE RAPPROCHEUR ÉTAIT SÛR À 95 %.
     Trouvé parce que Michel a contesté un classement (« curl ischios c'est leg curl ischios ») —
     il avait raison, et en vérifiant je suis tombé sur pire.
     ⭐⭐ MESURÉ DE BOUT EN BOUT sur un vrai import : « Leg curl » était rapproché en `auto` (95 %)
     vers « Curl Ischio-jambiers (Leg Curl) » — un nom RENOMMÉ depuis en « Leg Curl Couché Machine ». Résultat : un
     EXERCICE PERSO créé, sans photo ni figurine ni historique, et ⛔ **la marque orange de
     ft-v1166 ne se déclenche pas puisque c'est `auto`** : ça passe entièrement sous le radar.
     *L'app était sûre d'elle et elle avait tort — le pire des deux cas.*
     ⚠️ `exNomActuel` rattrapait bien le nom AILLEURS (recherche, records), mais `_matchExercise`
     rendait le nom mort tel quel, et c'est LUI que l'import écrit.
     ⛔ ON CORRIGE LA DONNÉE, PAS LE MOTEUR (la règle de ft-v1170) : les cibles pointent vers le
     nom actuel. La destination ne change pas — c'est déjà là qu'`exNomActuel` menait. */
  'leg curl':'Leg Curl Couché Machine','leg extension':'Extension Quadriceps (Leg Extension)',
  /* ⭐ LES JUMEAUX FRANÇAIS, le point de Michel : `leg curl` rendait 95 % en `auto` et
     `curl ischios` 33 % en `confirm` — *le même exercice, deux réponses différentes*. C'est
     `abducteurs`/`adducteurs` une 2ᵉ fois (R8 sur le vocabulaire). */
  'curl ischios':'Leg Curl Couché Machine','curl ischio':'Leg Curl Couché Machine','curl ischio jambiers':'Leg Curl Couché Machine',
  'leg curl ischios':'Leg Curl Couché Machine'   /* la forme exacte que Michel emploie ; sans elle, le recouvrement de mots l'envoyait sur « Leg Curl Haltère » à 67 % */
};
// Lookup équivalence tolérant au mot « machine » (et autres mots vides génériques) :
// on tente la forme complète, puis la forme réduite aux mots utiles (_exTokens) —
// « peck deck machine » → « peck deck » → Pec Deck. La forme complète gagne d'abord,
// donc « ecarte machine » (clé directe) n'est jamais réduit à tort en « ecarte ».
function _eqLookup(q,name){ if(_EX_EQUIV[q])return _EX_EQUIV[q];
  // Réduction : on enlève seulement les mots vides (dont « machine ») SANS stemmer
  // (« Leg press machine » → « leg press », pas « leg pres » qui corromprait la clé).
  const core=_normEx(name).split(' ').filter(t=>t&&!_EX_STOP.has(t)&&!/^[a-z]{1,3}\d+$/.test(t)).join(' ');
  return (core&&core!==q&&_EX_EQUIV[core])?_EX_EQUIV[core]:null; }
// ─── Enrichissement au fil du réel (stress-test programmes GPT, 20/07) : familles ratées + corrections ───
Object.assign(_EX_EQUIV,{
  // Famille leg press (était laissée « nouveau »)
  'lp45':'Press Jambes 45°','leg press 45':'Press Jambes 45°','leg press hammer':'Press Jambes 45°','presse hammer':'Press Jambes 45°',
  'horizontal leg press':'Press Jambes Horizontale','presse horizontale':'Press Jambes Horizontale',
  'presse inclinee':'Press Jambes Inclinée','vertical leg press':'Press Jambes Verticale',
  // Poulie croisée / écarté câble
  'cable cross':'Croisé Poulie (Cable Crossover)','cable crossover':'Croisé Poulie (Cable Crossover)','cable fly low':'Croisé Poulie (Cable Crossover)','pecfly':'Pec Deck','pec fly':'Pec Deck',
  // Dos poulie basse
  'low row':'Rowing Câble (Tirage Horizontal)',
  // Machine fessier (hip thrust machine)
  'booty builder':'Hip Thrust Machine (Poussée de Hanche)','glute drive':'Hip Thrust Machine (Poussée de Hanche)',
  // CORRECTIONS de mauvais matchs révélés par le stress-test
  'tirage devant':'Tirage Poulie Haute (Lat Pulldown)','lat pull':'Tirage Poulie Haute (Lat Pulldown)',
  'reverse pec fly':'Machine Oiseau','reverse fly':'Machine Oiseau','reverse pec deck':'Machine Oiseau','ecarte inverse machine':'Machine Oiseau',
  // « Butterfly inversé » — le nom que Michel emploie spontanément (08/08), et le seul qu'il
  // ait sous la main : *« son nom je ne le connais pas exactement »*. Nous, on l'appelle
  // « Machine Oiseau ». Si le mot de la salle ne mène nulle part, la personne crée un doublon
  // perso — c'est exactement ce qui vient de se passer avec « Butterfly ».
  // ── ABRÉVIATIONS DE SALLE FRANÇAISES (09/08) — Milo les emploie LUI-MÊME ─────────────
  // Trouvé en relisant ses vrais programmes : il écrit « SDT Sumo + SDJT » dans ses récaps.
  // Aucune ne résolvait. Dans un texte de résumé c'est sans conséquence ; dans un bloc de
  // séance, la ligne serait purement ABANDONNÉE (le montage n'accepte que l'exact).
  // ⚠️ « SDT Roumain » n'est PAS ajouté : le catalogue en a CINQ (barre, haltères, kettlebell,
  // landmine, unilatéral) — choisir à sa place ferait travailler sur un autre matériel (R29).
  'sdt':'Soulevé de Terre','sdt sumo':'Soulevé de Terre Sumo','sdjt':'Soulevé de Terre Jambes Tendues',
  'sdt jambes tendues':'Soulevé de Terre Jambes Tendues','sdt trap bar':'Soulevé de Terre Trap Bar',
  'sdt deficit':'Soulevé de Terre avec Déficit','sdt machine':'Soulevé de Terre Machine',
  // « Curl marteau » : l'exercice s'appelle juste « Marteau » au catalogue — personne ne l'écrit comme ça.
  'curl marteau':'Marteau','hammer curl':'Marteau','curl hammer':'Marteau',
  // « Élévations lat » tombait sur le LAT PULLDOWN (« lat » a gagné contre « latérales ») :
  // deux exercices sans rapport, muscles opposés. Le mot entier lève l'ambiguïté.
  'elevations lat':'Élévations Latérales (Lateral Raise)','elev lat':'Élévations Latérales (Lateral Raise)',
  'elevation lat':'Élévations Latérales (Lateral Raise)',
  'butterfly inverse':'Machine Oiseau','butterfly inversee':'Machine Oiseau','reverse butterfly':'Machine Oiseau',
  'butterfly arriere':'Machine Oiseau','butterfly epaules':'Machine Oiseau','butter fly inverse':'Machine Oiseau',
  'quad extension':'Extension Quadriceps (Leg Extension)',
  'standing soleus press':'Élévations Mollets Debout','soleus press':'Élévations Mollets Debout',
  // Stress-test « Niveau Expert » (2e vague GPT)
  'ischios assis':'Leg Curl Assis Machine','ischio assis':'Leg Curl Assis Machine',
  'hack':'Squat Hack (Hack Squat)','presse':'Press Jambes 45°',
  'high pulley':'Tirage Poulie Haute (Lat Pulldown)','pulley wide':'Tirage Poulie Haute (Lat Pulldown)','wide pulley':'Tirage Poulie Haute (Lat Pulldown)',
  // Abréviations « cas pièges » (Niveau Expert)
  'chest bb':'Développé Couché','hack sq':'Squat Hack (Hack Squat)','lp':'Press Jambes 45°',
  // 3e vague (rapport banc d'essai) : « nouveau » + confirm faux à rattacher
  'dual cable cross':'Croisé Poulie (Cable Crossover)',
  'high pulley close grip':'Tirage Poulie Haute Prise Serrée','close grip pulldown':'Tirage Poulie Haute Prise Serrée',
  'close grip bench':'Développé Couché','incl db press':'Développé Incliné Haltères','bench bb':'Développé Couché','leg ext':'Extension Quadriceps (Leg Extension)',
  'converging press':'Chest Press Machine Horizontale','converging chest press':'Chest Press Machine Horizontale','horizontal press':'Chest Press Machine Horizontale',
  'hammer incline':'Chest Press Machine Inclinée','hammer iso incline':'Chest Press Machine Inclinée',
  'high row':'Rowing Machine (Tirage Horizontal)',
  // 4e vague (rapport « Mon programme » HELL MODE) : abréviations + faux matchs
  'dc bb':'Développé Couché','dev couche':'Développé Couché','cg bench':'Développé Couché',
  'push down':'Triceps Poulie','tri rope':'Triceps Corde Poulie',
  'butter fly':'Pec Deck','butter fly machine':'Pec Deck','pec machine':'Pec Deck','fly machine':'Pec Deck',
  'lat machine':'Tirage Poulie Haute (Lat Pulldown)','lat pd':'Tirage Poulie Haute (Lat Pulldown)','row assis':'Rowing Câble (Tirage Horizontal)',
  // 5e vague (rapport HELL MODE v2, validé GPT) : squat profond + presse mollets
  'atg squat':'Squat à la Barre','mollet presse':'Presse Mollets (Leg Press)',
  // 6e vague (rapport TRX/poids du corps) : 3 suggestions absurdes corrigées (muscle faux)
  /* ⛔⛔ ft-v1175 — `trx ham curl` ET `nordic curl` RETIRÉS, ET C'EST UNE DÉCISION, PAS UN OUBLI
     (R30). Ils visaient le générique « Curl Ischio-jambiers (Leg Curl) » ; ce nom est mort, et son
     remplaçant est « Leg Curl Couché Machine » — une machine COUCHÉE. Or un nordic curl et un
     ham curl TRX sont au POIDS DU CORPS. ⛔ Les rediriger vers une machine serait exactement le
     « synonyme FAUX » qu'on refuse partout ailleurs : il fusionnerait en silence l'historique de
     deux exercices très différents. Vérifié : le catalogue n'a ni nordic curl ni ham curl TRX.
     👉 Ils redeviennent donc des exercices INCONNUS — c'est honnête, ça se voit (marque orange
     de ft-v1166), et la personne choisit. *Un synonyme manquant se voit, un synonyme faux non.* */
  'chin up':'Traction Prise Neutre',
  // 7e vague (rapport CrossFit/haltéro) : 5 suggestions absurdes corrigées (muscle/mouvement faux)
  'push press':'Développé Militaire','strict press':'Développé Militaire','push jerk':'Développé Militaire',
  'chest to bar':'Traction Lestée','wall ball':'Thruster',
  // 8e vague (rapport OLD SCHOOL — muscu classique, PRIORITAIRE)
  // abréviations FR de musclé (DC marchait déjà, ses cousins non)
  'di':'Développé Incliné','dd':'Développé Décliné','dm':'Développé Militaire','el':'Élévations Latérales (Lateral Raise)',
  'sdt jt':'Soulevé de Terre Roumain Barre',
  'incline bb':'Développé Incliné','incline bench':'Développé Incliné','decline bench':'Développé Décliné',
  // suggestions fausses corrigées
  'lat raise':'Élévations Latérales (Lateral Raise)',       // « lat » = latéral, PAS latissimus (≠ Lat Pull)
  'planche':'Gainage',                       // planche FR = plank, PAS Planche de Préhension (grip)
  'pec deck inverse':'Machine Oiseau','extension corde':'Triceps Corde Poulie','shoulder bb':'Développé Militaire',
  // corrects mais à fiabiliser (confirm → auto)
  'mollets presse':'Presse Mollets (Leg Press)','row poulie':'Rowing Câble (Tirage Horizontal)','cable row':'Rowing Câble (Tirage Horizontal)','t bar':'Rowing T-Bar Machine',
  // 9e vague (rapport FORCE/HALTÉRO — powerlifting classique)
  'bs':'Squat à la Barre','fs':'Squat Avant','ghr':'Glute Ham Raise (GHD)',
  'comp bench':'Développé Couché','paused bench':'Développé Couché',
  'pendlay row':'Rowing Barre (Tirage Horizontal)',               // row barre strict, PAS poulie
  'conventional dl':'Soulevé de Terre','block pull':'Tirage en Rack (Rack Pull)',
  // 10e vague (rapport PERTE DE POIDS FEMME — fitness/muscu, PRIORITAIRE) : 5 exos qu'on A mais ratés
  'abducteurs machine':'Abduction Cuisses (Leg Abduction)',   // la version DEBOUT est retirée (09/08) ; la machine assise reste
  'tirage horizontal poulie':'Rowing Câble (Tirage Horizontal)','tirage horizontal':'Rowing Câble (Tirage Horizontal)',
  'step ups':'Montée sur Box (Step-up)','step up':'Montée sur Box (Step-up)',
  'extension triceps corde':'Triceps Corde Poulie',
  'corde a sauter':'Sauts à la Corde',         // saut à la corde ≠ Triceps Corde (faux ami « corde »)
  // 11e vague (retour GPT prog femme) : un exo HALTÈRES ne doit pas tomber sur une MACHINE
  'developpe epaules halteres':'Développé Haltères Assis',
  'assis abducteurs machine':'Abduction Cuisses (Leg Abduction)'  // le « assis » (position) ne doit pas gagner sur « abducteurs » (muscle)
});
// ─── EXLIB v3 — alias d'import (dicts GPT, familles spéciales : Add/Abd hanche, Box Jump, Battle Rope, Farmer's) ───
Object.assign(_EX_EQUIV,{
  'cable hip abduction':'Abduction Cuisses (Leg Abduction)','standing hip abduction':'Abduction Cuisses (Leg Abduction)',
  'cable hip adduction':'Adduction Cuisses (Leg Adduction)','standing hip adduction':'Adduction Cuisses (Leg Adduction)',
  'alternating waves':'Battle Rope','battle rope waves':'Battle Rope','double waves':'Battle Rope',
});
// ─── EXLIB v3 — alias d'import (dicts GPT, familles 6-14 + spéciales) → nom canonique EXLIB ───
// Fentes, Quadriceps, Ischios, Mollets, Gainage/Abdos, Curl, Triceps, Épaules, Poussée verticale.
// Même principe : rattache un libellé importé au bon exo EXLIB, ne crée jamais d'exercice.
// ⛔ IMPORT-MAP-01B (10/10/2026) : un alias ne change JAMAIS le matériel écrit dans sa clé — il passe AVANT le garde-fou
// matériel de `_matchExercise`, donc il le contourne (« rowing halteres » → Rowing Barre donnait aux haltères la charge, les
// séances et le record de la barre). Une clé qui écrit un matériel vise une cible du MÊME matériel ; s'il n'en existe aucune,
// ou plusieurs plausibles, la clé est retirée (le moteur demande). Seule exception : « lat machine » (le poste de tirage EST
// la poulie haute). Témoin : B-IMAPB (tests/parcours/import_map_alias.js), vocabulaire db/bb/kb compris.
Object.assign(_EX_EQUIV,{
  'french press':'Barre au Front','lying triceps extension':'Barre au Front','skull crusher':'Barre au Front',
  'battle ropes':'Battle Rope','rope waves':'Battle Rope',
  'jump box':'Box Jump','plyo box jump':'Box Jump',
  'burpee':'Burpees','burpees conditioning':'Burpees',
  'cossack':'Cossack Squat','side squat':'Cossack Squat',
  'abdominal crunch':'Crunch','basic crunch':'Crunch','floor crunch':'Crunch',
  'ab crunch machine':'Crunch Machine','machine crunch':'Crunch Machine',
  'kneeling cable crunch':'Crunch Poulie',
  'spider curl':'Curl Araignée (Spider Curl)','spider db curl':'Curl Araignée (Spider Curl)',
  'arm curl machine':'Curl Pupitre Machine','barbell curl':'Curl Barre','bb curl':'Curl Barre','biceps curl machine':'Curl Pupitre Machine','machine curl':'Curl Pupitre Machine','standing barbell curl':'Curl Barre',
  'concentration curl':'Curl Concentré','concentration db curl':'Curl Concentré',
  // Le Bayesian Curl est retiré du catalogue (09/08) : on redirige vers le curl à la poulie, dont il est une variante.
  'bayesian cable curl':'Curl Poulie','bayesian curl':'Curl Poulie',
  'ez bar curl':'Curl EZ','ez curl':'Curl EZ',
  'db curl':'Curl Haltères','dumbbell curl':'Curl Haltères',
  'incline curl':'Curl Incliné','incline dumbbell curl':'Curl Incliné',
  // IMPORT-MAP-01B (R30) : 'cable leg curl', 'leg curl poulie', 'low cable leg curl' RETIRÉS — aucun leg curl à la poulie au catalogue.
  'cable curl':'Curl Poulie','standing cable curl':'Curl Poulie',
  'curl pupitre':'Curl Pupitre Machine','preacher curl':'Curl Pupitre Machine','preacher machine curl':'Curl Pupitre Machine','scott curl':'Curl Pupitre Machine',
  'dragon flag':'Drapeau (Dragon Flag)','dragon flag hold':'Drapeau (Dragon Flag)',
  'competition bench press':'Développé Couché','flat bench':'Développé Couché','powerlifting bench':'Développé Couché',
  'barbell overhead press':'Développé Militaire','developpe militaire barre':'Développé Militaire','machine overhead press':'Développé Épaules Machine','military press':'Développé Militaire','ohp':'Développé Militaire','overhead press':'Développé Militaire','overhead press machine':'Développé Épaules Machine','standing military press':'Développé Militaire',
  'db overhead press':'Développé Militaire Haltères','dumbbell shoulder press':'Développé Militaire Haltères',
  'machine shoulder press':'Développé Épaules Machine','seated shoulder press':'Développé Épaules Machine','shoulder press machine':'Développé Épaules Machine',
  'db overhead extension':'Extension Nuque Haltère','extension nuque poulie':'Extension Nuque Poulie Haute','overhead cable triceps extension':'Extension Nuque Poulie Haute','overhead dumbbell triceps extension':'Extension Nuque Haltère',
  // IMPORT-MAP-01B (R30) : 'low cable knee extension' RETIRÉ — aucune extension quadriceps à la poulie au catalogue.
  'cable leg extension':'Extension Quadriceps (Leg Extension)','leg extension machine':'Extension Quadriceps (Leg Extension)','leg extension poulie':'Extension Quadriceps (Leg Extension)','leg extension seated':'Extension Quadriceps (Leg Extension)','machine leg extension':'Extension Quadriceps (Leg Extension)','quadriceps extension':'Extension Quadriceps (Leg Extension)','seated leg extension':'Extension Quadriceps (Leg Extension)',
  /* ⛔ IMPORT-P0-2 (11/10/2026) : ces trois clés visaient « Extension Triceps » — l'extension verticale À L'HALTÈRE (son
     illustration et son nom anglais le disent). Un pushdown à la poulie importé reprenait alors ses charges, ses séances et
     son record, et l'import d'historique écrivait sous son nom. La cible juste existe : « Triceps Poulie ». Témoin :
     B-P02 (tests/parcours/p02_triceps.js). La corde reste « Triceps Corde Poulie » (clés corde / rope, inchangées). */
  'cable triceps pushdown':'Triceps Poulie','extension triceps poulie':'Triceps Poulie','triceps pushdown':'Triceps Poulie',
  // IMPORT-MAP-01B (R30) : 'cable kickback' RETIRÉ — la cible est le kickback aux haltères ; aucun kickback triceps à la poulie, et le
  // mot désigne aussi le kickback fessiers à la poulie : ambigu, le moteur demande.
  'db kickback':'Extension Triceps Arrière (Kickback)','kickback triceps':'Extension Triceps Arrière (Kickback)','triceps kickback':'Extension Triceps Arrière (Kickback)',
  'farmer carry':'Farmer\'s Walk','farmer walk':'Farmer\'s Walk','loaded carry':'Farmer\'s Walk',
  // IMPORT-MAP-01B (R30) : 'db lunge' RETIRÉ — « Fentes » est la fente à la barre (nom anglais du catalogue) ; aucune fente aux haltères.
  'barbell lunge':'Fentes','bb lunge':'Fentes','dumbbell lunge':'Fentes','fentes barre':'Fentes','fentes halteres':'Fentes','forward lunge':'Fentes','lunge':'Fentes','static lunge':'Fentes',
  'backward lunge':'Fentes Arrière','reverse lunge':'Fentes Arrière',
  'kb lunge':'Fentes Kettlebell','kettlebell lunge':'Fentes Kettlebell',
  'cossack lunge':'Fentes Latérales','lateral lunge':'Fentes Latérales','side lunge':'Fentes Latérales',
  'walking lunge':'Fentes Marchées','walking lunges':'Fentes Marchées','walking split squat':'Fentes Marchées',
  'mountain climber':'Grimpeur (Mountain Climber)','mountain climbers':'Grimpeur (Mountain Climber)',
  'jefferson curl mobility':'Jefferson Curl',
  'machine seated leg curl':'Leg Curl Assis Machine','seated hamstring curl':'Leg Curl Assis Machine','seated leg curl':'Leg Curl Assis Machine',
  'leg curl machine':'Leg Curl Couché Machine','lying hamstring curl':'Leg Curl Couché Machine','lying leg curl':'Leg Curl Couché Machine','prone leg curl':'Leg Curl Couché Machine',
  'db hamstring curl':'Leg Curl Haltère','dumbbell leg curl':'Leg Curl Haltère',
  'leg curl debout unilateral':'Leg Curl Unilatéral Debout','one leg standing curl':'Leg Curl Unilatéral Debout','single leg curl':'Leg Curl Unilatéral Debout','standing leg curl':'Leg Curl Unilatéral Debout',
  'band leg curl':'Leg Curl Élastique','resistance band leg curl':'Leg Curl Élastique',
  'calf raise machine':'Mollets Machine Debout','mollets debout machine':'Mollets Machine Debout','standing calf machine':'Mollets Machine Debout','standing calf raise':'Mollets Machine Debout',
  // IMPORT-MAP-01B (R30) : 'barbell step up', 'step up barre' RETIRÉS — aucune montée sur box à la barre au catalogue.
  'bench step up':'Montée sur Box Haltères','box step up':'Montée sur Box Haltères','db step up':'Montée sur Box Haltères','dumbbell step up':'Montée sur Box Haltères','step up':'Montée sur Box Haltères','step up halteres':'Montée sur Box Haltères',
  'bent over reverse fly':'Oiseau','rear delt fly':'Oiseau','reverse fly':'Oiseau',
  // Le Sit-up est retiré (09/08). « sit up » reste un mot de salle TRÈS courant : sans cible il
  // rendrait « Aucun résultat » et la personne créerait un doublon perso. Redirigé vers le Crunch.
  // ✅ VALIDÉ PAR MICHEL le 09/08, et sa formule vaut mieux que mon hésitation :
  //    « sit up c'est un crunch mais total ». Même mouvement, amplitude plus grande — la
  //    redirection est donc juste, ce n'est pas un pis-aller.
  'ab sit up':'Crunch','full sit up':'Crunch','sit up':'Crunch',
  'medicine ball twist':'Rotation Russe (Russian Twist)','russian twist':'Rotation Russe (Russian Twist)','weighted russian twist':'Rotation Russe (Russian Twist)',
  'jump rope':'Sauts à la Corde','rope skipping':'Sauts à la Corde','skipping rope':'Sauts à la Corde',
  'weighted sissy squat':'Sissy Squat',
  'ez bar skull crusher':'Skull Crusher Barre EZ','ez skull crusher':'Skull Crusher Barre EZ','skull crusher ez':'Skull Crusher Barre EZ',
  'backward sled drag':'Sled Pull','sled drag':'Sled Pull',
  'prowler push':'Sled Push','weighted sled push':'Sled Push',
  'fentes smith machine':'Smith Machine Fentes','smith machine lunge':'Smith Machine Fentes','smith split squat':'Smith Machine Fentes',
  'competition deadlift':'Soulevé de Terre','powerlifting deadlift':'Soulevé de Terre',
  'competition squat':'Squat à la Barre','powerlifting squat':'Squat à la Barre','squat':'Squat à la Barre',
  'barbell thruster':'Thruster','dumbbell thruster':'Thrusters Haltères','squat to press':'Thruster','thruster halteres':'Thrusters Haltères',
  'high pull upright':'Tirage Menton','rowing menton':'Tirage Menton','upright row':'Tirage Menton',
  'cable face pull':'Tirage Visage (Face Pull)','face pull':'Tirage Visage (Face Pull)','rope face pull':'Tirage Visage (Face Pull)',
  'machine triceps':'Triceps Machine','seated triceps machine':'Triceps Machine',
  // 'tgu' retiré le 09/08 avec l'exercice Turkish Get-Up (un synonyme sans cible = « Aucun résultat »)
  'db front raise':'Élévations Frontales','front raise':'Élévations Frontales',
  'db lateral raise':'Élévations Latérales (Lateral Raise)','lateral raise':'Élévations Latérales (Lateral Raise)',
  'donkey calf machine':'Élévations Mollets Penché (Donkey Calf Raise)','donkey calf raise':'Élévations Mollets Penché (Donkey Calf Raise)','donkey raise':'Élévations Mollets Penché (Donkey Calf Raise)',
});
// ─── EXLIB v3 — alias d'import (dicts GPT, 5 familles) → nom canonique EXLIB ───
// Généré depuis les fiches d'alias GPT (Poussées H, Tirages H/V, Squats, Hip Hinge).
// N'ajoute JAMAIS d'exercice : rattache un libellé importé au bon exo EXLIB (stats sur le canonique).
// La table curatée _EX_EQUIV reste prioritaire (ces clés en sont exclues).
Object.assign(_EX_EQUIV,{
  'hip belt squat':'Belt Squat','machine belt squat':'Belt Squat',
  'decline chest press':'Chest Press Machine Déclinée','decline machine press':'Chest Press Machine Déclinée',
  'chest press':'Chest Press Machine Horizontale','developpe machine':'Chest Press Machine Horizontale','hammer chest press':'Chest Press Machine Horizontale','horizontal chest press':'Chest Press Machine Horizontale','machine chest press':'Chest Press Machine Horizontale','machine pectoraux':'Chest Press Machine Horizontale','matrix chest press':'Chest Press Machine Horizontale','panatta chest press':'Chest Press Machine Horizontale','presse poitrine':'Chest Press Machine Horizontale','seated chest press':'Chest Press Machine Horizontale','technogym chest press':'Chest Press Machine Horizontale',
  'incline chest press':'Chest Press Machine Inclinée','incline hammer press':'Chest Press Machine Inclinée','incline machine press':'Chest Press Machine Inclinée','incline matrix press':'Chest Press Machine Inclinée',
  'cable crossover':'Croisé Poulie (Cable Crossover)','cross over':'Croisé Poulie (Cable Crossover)','high cable fly':'Croisé Poulie (Cable Crossover)','low cable fly':'Croisé Poulie (Cable Crossover)','vis a vis':'Croisé Poulie (Cable Crossover)',
  'bodyweight dips':'Dips','chest dips':'Dips','dips pectoraux':'Dips',
  'assisted dip':'Dips Machine Assistée','assisted dip machine':'Dips Machine Assistée','machine dips assistes':'Dips Machine Assistée',
  'barbell bench press':'Développé Couché','bb bench':'Développé Couché','bench':'Développé Couché','bench libre':'Développé Couché','bench press':'Développé Couché','dc':'Développé Couché','developpe barre':'Développé Couché','developpe couche barre':'Développé Couché','developpe poitrine barre':'Développé Couché','flat bench press':'Développé Couché',
  'db bench':'Développé Couché Haltères','db bench press':'Développé Couché Haltères','developpe halteres':'Développé Couché Haltères','developpe poitrine halteres':'Développé Couché Haltères','dumbbell bench press':'Développé Couché Haltères','flat dumbbell press':'Développé Couché Haltères',
  'decline barbell bench':'Développé Décliné','decline bench press':'Développé Décliné','developpe decline barre':'Développé Décliné',
  'decline db press':'Développé Décliné Haltères','decline dumbbell press':'Développé Décliné Haltères',
  'developpe incline barre':'Développé Incliné','incline barbell bench':'Développé Incliné','incline bench press':'Développé Incliné','incline bp':'Développé Incliné','incline press':'Développé Incliné',
  'incline db press':'Développé Incliné Haltères','incline dumbbell bench':'Développé Incliné Haltères','incline dumbbell press':'Développé Incliné Haltères',
  'barbell good morning':'Inclinaison Lombaire (Good Morning)','gm':'Inclinaison Lombaire (Good Morning)','good morning':'Inclinaison Lombaire (Good Morning)','good morning barbell':'Inclinaison Lombaire (Good Morning)',
  'american swing':'Kettlebell Swing','kb swing':'Kettlebell Swing','russian swing':'Kettlebell Swing',
  'landmine meadows row':'Meadows Row',
  'ohs':'Overhead Squat','olympic overhead squat':'Overhead Squat',
  'butterfly machine':'Pec Deck','chest fly machine':'Pec Deck','pec fly machine':'Pec Deck',
  'pendulum':'Pendulum Squat','pendulum machine squat':'Pendulum Squat',
  'diamond push up':'Pompes Diamant','diamond pushup':'Pompes Diamant',
  'pompes avec lest':'Pompes Lestées','weighted push up':'Pompes Lestées','weighted pushup':'Pompes Lestées',
  'bridge':'Pont Fessier (Glute Bridge)','floor bridge':'Pont Fessier (Glute Bridge)','glute bridge':'Pont Fessier (Glute Bridge)',
  'barbell hip thrust':'Hip Thrust Barre (Poussée de Hanche)','db hip thrust':'Hip Thrust Haltère (Poussée de Hanche)','dumbbell hip thrust':'Hip Thrust Haltère (Poussée de Hanche)','glute thrust':'Hip Thrust Barre (Poussée de Hanche)','hip thrust':'Hip Thrust Barre (Poussée de Hanche)','hip thrust barbell':'Hip Thrust Barre (Poussée de Hanche)','hip thrust halteres':'Hip Thrust Haltère (Poussée de Hanche)',
  'hip thrust machine':'Hip Thrust Machine (Poussée de Hanche)','machine hip thrust':'Hip Thrust Machine (Poussée de Hanche)',
  // ⚠️ CORRIGÉ le 25/08 — ces 4 équivalences pointaient vers « Pull-over » tout court, retiré du
  //    catalogue ce jour-là : un import les aurait rattachées à un exercice qui n'existe plus.
  //    ⭐ Et c'était DÉJÀ faux avant le retrait : les quatre décrivent la version POULIE (câble,
  //    bras tendus à la poulie haute). Le retrait n'a pas créé le défaut, il l'a rendu visible.
  //    Trouvé en cherchant les jumelles du retrait (R8), pas après coup.
  'cable pullover':'Pull-over Poulie','pullover poulie':'Pull-over Poulie','straight arm lat pulldown':'Pull-over Poulie','straight arm pulldown':'Pull-over Poulie',
  'machine pullover':'Pullover Machine','nautilus pullover':'Pullover Machine',
  'barbell bent over row':'Rowing Barre (Tirage Horizontal)','barbell row':'Rowing Barre (Tirage Horizontal)','bb row':'Rowing Barre (Tirage Horizontal)','bent over dumbbell row':'Rowing Haltères Buste Penché','bent over row':'Rowing Barre (Tirage Horizontal)','bent row':'Rowing Barre (Tirage Horizontal)','rowing barre pronation':'Rowing Barre (Tirage Horizontal)','rowing deux halteres':'Rowing Haltères Buste Penché',
  // IMPORT-MAP-01B (R30) : 'db row', 'dumbbell row', 'rowing halteres' RETIRÉS — un bras (Rowing Haltère) ou buste penché
  // (Rowing Haltères Buste Penché) : deux cibles plausibles, le moteur demande. Le choix est à Michel.
  'chest supported row machine':'Rowing Machine (Tirage Horizontal)','machine row':'Rowing Machine (Tirage Horizontal)','row machine':'Rowing Machine (Tirage Horizontal)','seated row machine':'Rowing Machine (Tirage Horizontal)',
  'chest supported t bar row':'Rowing T-Bar Machine','landmine row':'Rowing T-Bar Machine','rowing t bar':'Rowing T-Bar Machine','t bar row':'Rowing T-Bar Machine',
  'safety squat bar':'Safety Bar Squat','ssb squat':'Safety Bar Squat',
  'seal barbell row':'Seal Row','seal bench row':'Seal Row',
  'bodyweight sissy squat':'Sissy Squat',
  'bench smith':'Smith Machine Développé Couché','smith bench press':'Smith Machine Développé Couché','smith machine bench':'Smith Machine Développé Couché',
  'smith machine back squat':'Smith Machine Squat','smith squat':'Smith Machine Squat',
  'barbell deadlift':'Soulevé de Terre','conventional deadlift':'Soulevé de Terre','deadlift':'Soulevé de Terre','dl':'Soulevé de Terre','standard deadlift':'Soulevé de Terre',
  'sldl':'Soulevé de Terre Jambes Tendues','stiff leg deadlift':'Soulevé de Terre Jambes Tendues','straight leg deadlift':'Soulevé de Terre Jambes Tendues',
  'rdl':'Soulevé de Terre Roumain Barre','romanian barbell deadlift':'Soulevé de Terre Roumain Barre','romanian deadlift':'Soulevé de Terre Roumain Barre',
  'db rdl':'Soulevé de Terre Roumain Haltères','dumbbell romanian deadlift':'Soulevé de Terre Roumain Haltères','romanian dumbbell deadlift':'Soulevé de Terre Roumain Haltères',
  'one leg romanian deadlift':'Soulevé de Terre Roumain Unilatéral','single leg rdl':'Soulevé de Terre Roumain Unilatéral','single leg romanian deadlift':'Soulevé de Terre Roumain Unilatéral','sl rdl':'Soulevé de Terre Roumain Unilatéral',
  'sumo deadlift':'Soulevé de Terre Sumo','wide stance deadlift':'Soulevé de Terre Sumo',
  'hex bar deadlift':'Soulevé de Terre Trap Bar','trap bar deadlift':'Soulevé de Terre Trap Bar',
  'barbell front squat':'Squat Avant','front squat':'Squat Avant','olympic front squat':'Squat Avant',
  'dumbbell goblet squat':'Squat Gobelet (Goblet Squat)','goblet squat':'Squat Gobelet (Goblet Squat)','kettlebell goblet squat':'Squat Gobelet (Goblet Squat)',
  'hack squat':'Squat Hack (Hack Squat)','machine hack squat':'Squat Hack (Hack Squat)','plate loaded hack squat':'Squat Hack (Hack Squat)',
  'one leg squat':'Squat Pistol','pistol':'Squat Pistol','pistol squat':'Squat Pistol','single leg squat':'Squat Pistol',
  // ⛔ 'sumo squat' / 'wide stance squat' RETIRÉS le 25/08 : ils visaient « Squat Sumo »,
  //    sorti du catalogue ce jour-là. Aucune autre fiche ne décrit ce geste, donc on ne les
  //    redirige pas — un import « sumo squat » sera proposé comme exercice NOUVEAU, ce qui
  //    est honnête, plutôt que rattaché de force à un squat qui n'est pas le bon.
  'back squat':'Squat à la Barre','barbell back squat':'Squat à la Barre','bb squat':'Squat à la Barre','high bar squat':'Squat à la Barre','low bar squat':'Squat à la Barre',
  'behind neck lat pulldown':'Tirage Nuque','behind neck pulldown':'Tirage Nuque',
  'front lat pulldown':'Tirage Poulie Haute (Lat Pulldown)','front pulldown':'Tirage Poulie Haute (Lat Pulldown)','lat pull front':'Tirage Poulie Haute (Lat Pulldown)',
  'partial deadlift':'Tirage en Rack (Rack Pull)','pin pull':'Tirage en Rack (Rack Pull)','rack pull':'Tirage en Rack (Rack Pull)',
  'assisted chin up':'Traction Assistée','assisted pull up':'Traction Assistée','pull up machine':'Traction Assistée','tractions assistees':'Traction Assistée',
  'chest fly':'Écarté Haltères','db fly':'Écarté Haltères','dumbbell fly':'Écarté Haltères','ecarte poitrine halteres':'Écarté Haltères','pec fly':'Écarté Haltères',
  'cable chest fly':'Écarté Poulie','cable fly':'Écarté Poulie','poulie vis a vis':'Écarté Poulie','standing cable fly':'Écarté Poulie',
});
/* 🏷️ IMPORT-MAP-01 (10/10/2026) — LE MATÉRIEL ÉCRIT DANS UN NOM NE SE PERD PLUS AU RAPPROCHEMENT.
   `_EX_STOP` retire machine / barre / haltères / poulie / câble (ils y sont avec le bruit commercial) :
   mesuré sur master b280ea5d, « Squat machine » se réduisait à « squat » → « Squat à la Barre » (AUTO 95)
   et « Élévations latérales haltères » partageait tous ses mots utiles avec « …Câble » (AUTO 100). À l'import,
   la carte prenait alors les charges, les séances et le record d'un AUTRE exercice (140 kg du squat barre).
   ⭐ Le mot ÉCRIT décide (Smith › poulie/câble › machine/guidé › haltères › barre) : `_exEquip` fait passer
   la FAMILLE avant lui (« Chest Press barre » → guidé, mesuré), ce qui est juste pour ranger le catalogue
   mais pas pour respecter ce que le programme a écrit. Quand RIEN n'est écrit, le matériel est celui que
   `_exEquip` déduit (R13 : pas un 2ᵉ classement), et un guidé déduit reste « un guidé quelconque ».
   `ecritSeulement` : null si le nom n'écrit aucun matériel — côté source on ne déduit jamais une famille
   (« Pec deck », « Pendulum » ne disent rien). */
function _materielDe(nom, ecritSeulement){
  const s=' '+_normEx(nom)+' ';
  if(/ smith /.test(s)) return 'smith';
  if(/ (poulie|cable|cables) /.test(s)) return 'poulie';
  if(/ (machine|guide|guidee) /.test(s)) return 'machine';
  if(/ (haltere|halteres|dumbbell|dumbbells|kettlebell) /.test(s)) return 'libre';
  /* IMPORT-MAP-02 : la poulie écrite SANS le mot (pushdown, pulldown, corde, rope) — sauf élastique, et sauf corde de
     cardio. Mesuré : le Drive écrit « Triceps corde » ; le catalogue a aussi « Sauts à la Corde » et un pushdown élastique.
     Et une barre (ou EZ) en contexte de poulie est la POIGNÉE, pas la charge : « Tirage vertical barre » est une poulie
     haute (l'illustration du catalogue s'appelle elle-même `tirage-vertical-poitrine`). « tirage horizontal » (traduction
     de quatre rowings au catalogue) et « tirage menton » n'en sont PAS : décisions P.2 / P.4 de Michel. */
  const cable=!/ (elastique|elastiques|band|bands|bande|bandes|resistance) /.test(s)&&(/ (pushdown|pulldown)s? /.test(s)||(/ (corde|rope)s? /.test(s)&&!/ (sauter|sauts?|jump|battle|ondulatoires?|climb|grimper|montee) /.test(s)));
  if(/ (barre|barbell|ez) /.test(s)) return (cable||(/ tirage /.test(s)&&/ (verticale?|poitrine|nuque) /.test(s)))?'poulie':'barre';
  if(cable) return 'poulie';
  if(ecritSeulement) return null;
  const eq=_exEquip(nom);
  if(eq&&eq!=='autre') return eq;
  /* IMPORT-MAP-02 (T2) : une cible « Polyvalent » se lit dans le nom anglais du catalogue (« lateral raise dumbbell »),
     seulement là, et par les MOTS écrits (jamais `_exEquip` : « hammer » y vaut Hammer Strength). Le garde-fou ne
     peut que s'y RESTREINDRE. Jamais dans la lecture « écrite » ci-dessus, celle de D-053. Fentes n'écrit pas de
     matériel en anglais : multi-matériel, décision de Michel (« les 3 »). */
  const en=(typeof EX_EN!=='undefined'&&EX_EN[nom])||'';
  return en?_materielDe(en,true):null;
}
// tier : 'auto' (≥90 → rattacher direct) · 'confirm' (grise → demander à l'utilisateur) · 'new' (<seuil → créer).
function _matchExercise(name,opts){
  opts=opts||{}; const all=(typeof EXLIB!=='undefined')?EXLIB:[];
  const q=_normEx(name); if(!q)return{match:null,score:0,confidence:0,tier:'new',via:'vide'};
  // IMPORT-MAP-01 : le matériel ÉCRIT par la source contredit-il celui de la cible ? (machine/poulie/Smith
  // restent compatibles avec un guidé que la cible n'écrit pas : « Peck deck machine » → Pec Deck.)
  const matSrc=_materielDe(name,true);
  const contredit=cible=>{ if(!matSrc)return false; const c=_materielDe(cible,false);
    if(!c||c===matSrc)return false; return !(c==='guide'&&/^(machine|poulie|smith)$/.test(matSrc)); };
  // 1) exact (après normalisation accents/casse/ponctuation)
  for(const ex of all){ if(_normEx(ex.n)===q) return {match:ex.n,score:1,confidence:100,tier:'auto',via:'exact'}; }
  // 1bis) EXACT SUR LE NOM SANS SA PARENTHÈSE — 77 exercices du catalogue portent une
  // parenthèse EXPLICATIVE (« Rowing Machine (Tirage Horizontal) », « Tractions (Pull-up) »,
  // « Chaise (Wall Sit) »). Elle nomme la famille, elle ne distingue pas l'exercice.
  // ⚠️ POURQUOI C'EST NÉCESSAIRE (retour Michel, 09/08, sur un vrai programme de Milo) :
  // quand Milo écrit un récapitulatif compact, il abrège — « Rowing Machine » au lieu du nom
  // complet. Or le recouvrement de mots jette `machine`, `haltère`, `barre`, `poulie` (ils
  // avaient été mis dans les mots vides pour filtrer le bruit commercial type « Evolution
  // X900 »). « Rowing Machine » et « Rowing Haltère » se réduisaient donc tous deux à
  // « rowing » — la MÊME question — et tombaient sur « Rowing Smith Machine ».
  // Mesuré : **17 des 77 (22 %)** se rattachaient au mauvais exercice une fois abrégés,
  // dont 4 appliqués AUTOMATIQUEMENT à l'import (Élévations Latérales → …Câble,
  // Hip Thrust Haltère → Hip Thrust Barre, Hyperextension → …Machine, Montée sur Box → …Haltères).
  // ⚠️ VÉRIFIÉ AVANT D'ÉCRIRE CETTE RÈGLE : sur les 324 exercices, **zéro collision** — aucun
  // nom sans parenthèse n'égale le nom complet d'un autre exercice, et deux exercices ne
  // partagent jamais la même base. Sans cette vérification, la règle créerait des fusions.
  for(const ex of all){
    const base=_normEx(String(ex.n).replace(/\s*\([^)]*\)\s*$/,''));
    if(base && base!==_normEx(ex.n) && base===q)
      return {match:ex.n,score:1,confidence:100,tier:'auto',via:'exact (sans la parenthèse)'};
  }
  // 2) synonyme anglais EX_EN exact
  if(typeof EX_EN!=='undefined'){ for(const ex of all){ const en=EX_EN[ex.n]; if(en&&_normEx(en)===q) return {match:ex.n,score:.96,confidence:96,tier:'auto',via:'synonyme EN'}; } }
  // 3) équivalence sémantique connue (curatée → fiable), tolérante au mot « machine »
  const eq=_eqLookup(q,name);
  // IMPORT-MAP-01 : l'alias COMPLET déclaré reste souverain ; la forme RÉDUITE (mots vides retirés, dont le
  // matériel) ne s'applique pas contre le matériel écrit — on passe au recouvrement de mots, gardé pareil.
  if(eq&&(_EX_EQUIV[q]||!contredit(eq))){ return {match:eq,score:.95,confidence:95,tier:'auto',via:'équivalence connue'}; }
  // 4) recouvrement de mots (Jaccard) contre le NOM FR *et* le synonyme EN, + garde-fou modificateurs
  const qt=_exTokens(name); if(!qt.length)return{match:null,score:0,confidence:0,tier:'new',via:'aucun mot utile'};
  const qset=new Set(qt); let best=null,bestScore=0;
  const hasEN=(typeof EX_EN!=='undefined');
  const qPat=_movPattern(name);   // garde-fou taxonomie : schémas moteurs différents → jamais fusionner
  for(const ex of all){
    if(qPat){ const cPat=_movPattern(ex.n); if(cPat && cPat!==qPat) continue; }
    if(contredit(ex.n)) continue;   // IMPORT-MAP-01 : un autre matériel n'est jamais candidat
    const jN=_exJac(qset,new Set(_exTokens(ex.n)));                                   // vs nom français
    const jE=hasEN&&EX_EN[ex.n]?_exJac(qset,new Set(_exTokens(EX_EN[ex.n]))):0;       // vs synonyme anglais
    const jac=Math.max(jN,jE);
    if(jac>bestScore){ best=ex.n; bestScore=jac; }
  }
  const conf=Math.round(bestScore*100);
  const AUTO=(opts.auto!=null)?opts.auto:90, CONFIRM=(opts.confirm!=null)?opts.confirm:22;
  // IMPORT-MAP-01 (décision de Michel) : un nom qui n'écrit AUCUN matériel ne devient pas en silence une
  // variante qui en écrit un (« Développé épaules » → « …Machine ») : on demande. Les alias déclarés et les
  // identités exactes, plus haut, ne passent pas par ici.
  if(best && conf>=AUTO) return {match:best,score:+bestScore.toFixed(2),confidence:conf,tier:(!matSrc&&_materielDe(best,true))?'confirm':'auto',via:'mots'};
  if(best && conf>=CONFIRM) return {match:best,score:+bestScore.toFixed(2),confidence:conf,tier:'confirm',via:(conf>=34?'mots':'ambigu → IA')};
  return {match:null,score:+bestScore.toFixed(2),confidence:conf,tier:'new',via:'nouveau'};
}
// Valide le set et focus automatiquement le kg du prochain set non-done
function confirmSetAndNext(ei,si){
  const _s0=S.wkt.exs[ei].sets[si], _etaitFaite=!!_s0.done;
  toggleSet(ei,si);
  if(!_etaitFaite&&!_s0.done)return;   // refusée (série « Non renseigné » sans nombre, correction D) : le curseur reste sur elle, il ne saute pas à la suivante
  const exs=S.wkt.exs;
  for(let e=ei;e<exs.length;e++){
    for(let s=(e===ei?si+1:0);s<exs[e].sets.length;s++){
      if(!exs[e].sets[s].done){
        const row=document.getElementById(`sr-${e}-${s}`);
        const inp=row&&row.querySelector('.sinp');
        if(inp){inp.focus();inp.select&&inp.select();}
        return;
      }
    }
  }
}
// Enchaîne la touche Entrée entre une liste d'inputs
function chainInputs(ids,lastFn){
  ids.forEach((id,i)=>{
    const el=document.getElementById(id);
    if(!el)return;
    const isLast=i===ids.length-1;
    el.setAttribute('enterkeyhint',isLast?'done':'next');
    el.onkeydown=(e)=>{
      if(e.key!=='Enter')return;
      e.preventDefault();
      if(!isLast){const n=document.getElementById(ids[i+1]);if(n){n.focus();if(n.select)n.select();}}
      else if(lastFn)lastFn();
    };
  });
}
function addSet(ei){
  const ex=S.wkt.exs[ei];
  /* ⚖️ 17/11/2026 (lot C de la finale, arbitrage de Michel) — LA SÉRIE AJOUTÉE SUIT LES RÈGLES DE LA VALIDATION D'UNE SÉRIE : elle ne reprend la dernière fois que d'une source ADMISSIBLE (`_reprise` : ce jour de ce programme, ou la
     dernière séance libre), jamais « la dernière fois du même nom, tous programmes confondus ». ⚠️ PAR RÔLE, pas par position (voir _prevAligne) : la nouvelle série est une série de TRAVAIL, elle se compare aux séries de travail d'avant. */
  const p=_reprisesPour(ex, ex.sets.concat([{type:'N'}])).pop();
  /* Repli : une COPIE VOLONTAIRE de la DERNIÈRE série de CET exercice dans la séance en cours (une copie de séance, pas de l'historique : elle reste) → une nouvelle série ne repart jamais « à vide ».
     Une charge inconnue (`null`) se copie inconnue : jamais transformée en zéro (D-164). */
  const last=ex.sets.length?ex.sets[ex.sets.length-1]:null;
  const n=_serieDepuis(p||last,{kg:0,reps:8},'N');                 // D-164 : un PDC, un lest, une assistance, « à vide » suivent la série dont on part, comme son `kg`
  if(!p&&last)n.reps=last.reps===null?null:(last.reps||8);         // une série copiée d'une série « Non renseigné » l'est aussi (correction D)
  ex.sets.push(n);
  persist();renderExBlocks();
}
function rmLastSet(ei){const ex=S.wkt.exs[ei];if(ex.sets.length>1){ex.sets.pop();persist();renderExBlocks();}}
/* 🧹 D-173 (décision de Michel, 16/11/2026) — SUPPRIMER PRÉCISÉMENT LA SÉRIE CHOISIE, PAS LA DERNIÈRE.
   Avant : seul « − » (appui maintenu) retirait une série, et c'était TOUJOURS la dernière — 4 échauffements puis 3 séries de travail,
   impossible d'enlever le 4ᵉ échauffement sans toucher aux autres. Maintenant : menu ⋯ de l'exercice → « Supprimer une série… » → la liste
   des séries (numéro, type, charge × reps, ✓ si faite) → un appui sur la ligne voulue. ⭐ Ce n'est pas un 2ᵉ chemin : « − » reste, pour la dernière.
   ⭐ GÉNÉRIQUE : aucun nom d'exercice, aucune position codée — la série visée est repérée par son OBJET (`ex.sets.indexOf`), donc rien ne
   dépend d'un indice qui aurait pu bouger. Un superset est deux exercices ordinaires reliés par `group` : chaque exercice a sa liste.
   ⛔ Séance en cours SEULEMENT (`S.wkt`) : ni le programme d'origine (les séries sont copiées au chargement), ni les séances enregistrées.
   ⛔ Les autres séries ne sont pas touchées (mêmes objets : cases pointées, charges, reps, RIR, repos, notes, identités, ordre).
   ⛔ Les règles existantes sont gardées : jamais la dernière série restante (on supprime l'exercice, `rmEx`) ; les PALIERS d'un dropset gardent leur réglage
   « Modifier paliers » (le nombre de paliers y fait loi), mais ses séries NORMALES se suppriment comme les autres (CE lot M, voir plus bas). La précaution : une série DÉJÀ POINTÉE demande confirmation (elle
   compte dans le volume, les records et les calories) ; une série non pointée part tout de suite.
   🎯 Les indices portés par le repos qui court (la question du RIR : `_rirCible`, `_rirPending`) sont recalés, sinon la réponse irait
   à la série d'à côté. */
/* 🧹 D-173 (CE lot M, 16/11/2026) — LES STRUCTURES DÉGRESSIVES : SÉRIE COMPLÈTE ≠ PALIER. Un dropset posé par l'outil (`ex.dropset`) est une chaîne de PALIERS
   (ses DERNIÈRES séries, `_dropDebut`) précédée, éventuellement, de séries NORMALES faites avant la méthode. ⭐ Une série normale d'un dropset se supprime comme toute série
   (la chaîne et son réglage `ex.dropset` ne changent pas : `_dropDebut` se recalcule seul). ↪️ RÉVISÉ le 17/11/2026 (lot D, arbitrage de Michel) : UN PALIER ISOLÉ se supprime aussi, en recalant `ex.dropset.paliers` (jamais « 3 paliers » sur 2 lignes) ;
   seul le DERNIER palier restant reste verrouillé (sémantique non décidée), la feuille le DIT (ligne grisée + phrase) au lieu de le perdre en silence. Un dégressif IMPORTÉ (séries de type « D », sans `ex.dropset`) n'a aucun réglage à tenir : ses lignes sont des séries comme les autres. */
function _estPalierDrop(ex,si){ return !!(ex&&ex.dropset)&&si>=_dropDebut(ex); }
function _nbPaliers(ex){ return (ex&&ex.dropset&&Array.isArray(ex.sets))?ex.sets.length-_dropDebut(ex):0; }
/* 🧹 D-173 (lot D de fermeture, 17/11/2026, arbitrage de Michel) — UN PALIER ISOLÉ SE SUPPRIME, et le réglage suit : `ex.dropset.paliers` redevient le vrai nombre de paliers (jamais « 3 paliers » sur 2 lignes).
   ⛔ SAUF LE DERNIER RESTANT : le retirer laisserait un dropset SANS palier — ce que cela doit devenir (série normale ? dropset retiré ?) n'est PAS décidé : on ne tranche pas, la ligne reste (🔒) et la feuille le DIT. */
function _serieSupprimable(ex,si){
  if(!ex||!Array.isArray(ex.sets)||ex.sets.length<2) return false;                   // jamais la dernière série restante (on supprime l'exercice, `rmEx`)
  const ok=k=>!_estPalierDrop(ex,k)||_nbPaliers(ex)>=2;                              // un palier n'est supprimable que s'il en reste un autre
  return si===undefined ? ex.sets.some((_,k)=>ok(k)) : ok(si);                       // sans `si` : l'exercice a-t-il au moins UNE série supprimable ?
}
function openSerieSuppr(ei){
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]; if(!_serieSupprimable(ex)) return;
  const ov=_ovExMenu();
  const ligne=(set,si)=>{
    const tp=set&&SET_TYPE_LABELS[set.type]||'Normal';
    /* D-164 × D-173 (assemblage) : une série au poids du corps / « à vide » se dit comme partout (« PDC+12 », « à vide »), jamais « — kg » (ce serait la dire inconnue). */
    const reps=(set&&set.reps)?set.reps:(set&&set.reps===null?'?':'—'), kg=(set&&(_pdcDe(set)!==null||(set.vide&&!(+set.kg>0))))?String(_kgTxtSerie(set)):((set&&_kgConnu(set.kg)&&+set.kg>0)?set.kg+' kg':'— kg');
    if(_estPalierDrop(ex,si)&&!_serieSupprimable(ex,si)) return `<div style="display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:8px 18px;border-top:1px solid var(--sep);opacity:.55;box-sizing:border-box;">`
      +`<span style="font-size:15px;font-weight:800;color:var(--t2);width:22px;text-align:center;flex-shrink:0;">${si+1}</span>`
      +`<span style="flex:1;min-width:0;font-size:15px;color:var(--t1);">Palier · ${_escNote(String(reps))} × ${_escNote(String(kg))}${set&&set.done?' <span style="color:var(--green);font-weight:700;">✓ fait</span>':''}</span>`
      +`<span style="font-size:15px;flex-shrink:0;" aria-hidden="true">🔒</span></div>`;
    return `<button onclick="supprimerSerie(${ei},${si})" style="display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:8px 18px;background:none;border:none;border-top:1px solid var(--sep);text-align:left;cursor:pointer;touch-action:manipulation;">`
      +`<span style="font-size:15px;font-weight:800;color:var(--t2);width:22px;text-align:center;flex-shrink:0;">${si+1}</span>`
      +`<span style="flex:1;min-width:0;font-size:15px;color:var(--t1);">${_escNote(String(_estPalierDrop(ex,si)?'Palier':tp))} · ${_escNote(String(reps))} × ${_escNote(String(kg))}${set&&set.done?' <span style="color:var(--green);font-weight:700;">✓ faite</span>':''}</span>`
      +`<span style="font-size:18px;flex-shrink:0;" aria-hidden="true">🗑️</span></button>`;
  };
  ov.innerHTML=`<div style="width:100%;max-width:430px;background:var(--bg2);border-radius:16px 16px 0 0;padding-bottom:calc(8px + env(safe-area-inset-bottom,0px));box-shadow:0 -4px 30px rgba(0,0,0,.5);">`
    +`<div style="text-align:center;font-size:13px;font-weight:600;color:var(--t2);padding:13px 16px 11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Quelle série supprimer ? · ${_escNote(String(ex.name||''))}</div>`
    +`<div style="max-height:56vh;overflow-y:auto;">${ex.sets.map(ligne).join('')}</div>`
    +(ex.dropset&&ex.sets.some((_,k)=>_estPalierDrop(ex,k)&&!_serieSupprimable(ex,k))?`<div style="padding:8px 18px 0;font-size:12px;line-height:1.4;color:var(--t3);">🔒 Dernier palier du dropset : le retirer laisserait un dropset sans palier, rien n'est supprimé. « ⚙️ Modifier paliers » ou « ✕ Retirer dropset » règlent la structure.</div>`:'')
    +`<button onclick="closeExMenu()" style="display:flex;align-items:center;justify-content:center;width:calc(100% - 32px);margin:10px 16px 0;padding:12px;border-radius:12px;background:var(--bg3);border:none;font-size:15px;font-weight:700;color:var(--t2);cursor:pointer;touch-action:manipulation;">Annuler</button>`
    +`</div>`;
  ov.classList.add('open');
}
function supprimerSerie(ei,si){
  const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[ei], set=ex&&ex.sets&&ex.sets[si];
  closeExMenu();
  if(!_serieSupprimable(ex,si)||!set) return;
  const faire=()=>{
    const e=(S.wkt&&S.wkt.exs)?S.wkt.exs.indexOf(ex):-1, k=ex.sets.indexOf(set);     // la série visée, retrouvée par son OBJET
    if(e<0||k<0||!_serieSupprimable(ex,k)) return;
    if(_estPalierDrop(ex,k)) ex.dropset.paliers=_nbPaliers(ex)-1;                     // D-173 : le réglage suit — le nombre de paliers reste celui des lignes (calculé AVANT le retrait)
    ex.sets.splice(k,1);
    const recaler=c=>(c&&c.ei===e)?(c.si===k?null:(c.si>k?Object.assign({},c,{si:c.si-1}):c)):c;   // la question du RIR — et le sens PDC en attente (`_pdcAtt`, ses autres champs gardés) — suivent leur série (ou disparaissent avec elle)
    _pdcAtt=recaler(_pdcAtt)||null; const _attPdc=_pdcAtt;   // le redessin ci-dessous retire le champ du montant : `_pdcFin` (onblur) oublierait le sens attendu — c'est NOTRE redessin, pas la personne qui quitte le champ : on le rétablit après
    if(Array.isArray(_rirPending)) _rirPending=_rirPending.map(recaler).filter(Boolean); else _rirPending=recaler(_rirPending)||null;
    if(Array.isArray(_rirCible)){ _rirCible=_rirCible.map(recaler).filter(Boolean); if(!_rirCible.length) _rirCible=null; } else _rirCible=recaler(_rirCible)||null;
    persist();renderExBlocks();
    if(document.getElementById('rest-bar')&&document.getElementById('rest-bar').classList.contains('show')) _renderRirRow();
    if(_attPdc){ _pdcAtt=_attPdc; _pdcMajChamp(_attPdc.ei,_attPdc.si); }
  };
  if(set.done) showConfirm((_estPalierDrop(ex,si)?'Supprimer le palier ':'Supprimer la série ')+(si+1)+' ?','Elle est déjà validée : son volume, ses records et ses calories disparaîtront de cette séance.',faire);
  else faire();
}
function rmEx(ei){
  closeExMenu();
  const name=S.wkt.exs[ei]&&S.wkt.exs[ei].name||'cet exercice';
  showConfirm('Supprimer l\'exercice ?',`"${name}" et toutes ses séries seront supprimés de la séance.`,()=>{
    const gid=S.wkt.exs[ei]&&S.wkt.exs[ei].group;
    S.wkt.exs.splice(ei,1);
    _dissoudreGroupeOrphelin(S.wkt.exs,gid);   // ML-B : le survivant perd aussi `groupType`
    if(ei<_expandedEx)_expandedEx--;
    else if(_expandedEx>=S.wkt.exs.length)_expandedEx=Math.max(0,S.wkt.exs.length-1);
    persist();renderExBlocks();
  });
}
function clearWkt(){
  showConfirm('Annuler la séance ?','Tous les exercices et séries en cours seront perdus.',()=>{
    stopRest();
    S.wkt=null;
    try{localStorage.setItem('ft4_wkt','null');localStorage.removeItem('ft4_wkt_draft');}catch(e){}
    persist();
    _syncWakeLock();          // plus de séance → on rend l'écran (R15 : tout chemin de fermeture)
    renderLog();
    toast('Séance annulée','info');
  },'Abandonner');
}
// Tout effacer : vide les exercices mais GARDE la séance ouverte (ex. mauvais programme chargé).
// Ne touche PAS l'historique ni les records. Distinct de « ✕ Annuler la séance » (qui quitte).
function clearAllEx(){
  if(!(S.wkt&&S.wkt.exs&&S.wkt.exs.length))return;
  showConfirm('Vider la séance ?','Tous les exercices en cours seront retirés — pratique si tu as chargé le mauvais programme. La séance reste ouverte (tu pourras en charger une autre). Ton historique et tes records ne sont pas touchés.',()=>{
    stopRest();
    S.wkt.exs=[];
    _expandedEx=null;
    persist();
    renderLog();
    toast('Séance vidée','info');
  },'Vider');
}
/* ⛔ `_syncLogHdrBtns` RETIRÉE LE 16/10/2026 (UX SÉANCE, R30) : elle réécrivait la rangée « Pause ✕ Vider Changer »
   de l'ancien en-tête. Ces boutons sont rangés dans le menu ⋯ de la séance (`openWktMenu`) ; ses deux appels dans
   `renderExBlocks` appellent maintenant `_renderEnteteSeance` (en-tête de la barre haute + bouton central). */
// Appui maintenu 400ms requis pour déclencher la suppression (anti-effleurement)
let _rmHoldTimer=null;
function _rmHoldStart(btn,ei){
  _rmHoldTimer=setTimeout(()=>{_rmHoldTimer=null;btn.style.opacity='';btn.style.transform='';rmEx(ei);},400);
  btn.style.opacity='0.4';
  btn.style.transform='scale(0.88)';
}
function _rmHoldEnd(btn){
  if(_rmHoldTimer){clearTimeout(_rmHoldTimer);_rmHoldTimer=null;}
  btn.style.opacity='';btn.style.transform='';
}
let _rmSetHoldTimer=null;
function _rmSetHoldStart(btn,ei){
  _rmSetHoldTimer=setTimeout(()=>{_rmSetHoldTimer=null;btn.style.opacity='';btn.style.transform='';rmLastSet(ei);},400);
  btn.style.opacity='0.4';btn.style.transform='scale(0.88)';
}
function _rmSetHoldEnd(btn){
  if(_rmSetHoldTimer){clearTimeout(_rmSetHoldTimer);_rmSetHoldTimer=null;}
  btn.style.opacity='';btn.style.transform='';
}
let _expandedEx=null;
let _groupMode=false;let _selectedGroupExs=new Set();
let _exPickerMode='workout';
/* 🔤 UN ARGUMENT DANS UN `onclick=""` TRAVERSE **DEUX** COUCHES DE GUILLEMETS (31/08, ft-v1074)
   Michel : *« l'image quand je veux changer d'exercice a un beug »* — et son journal d'erreurs
   portait **4 × `SyntaxError: Unexpected token '}'`**, dont 3 en 11 secondes.

   ⛔⛔ LA CAUSE, REPRODUITE : `'onclick="f('+JSON.stringify(v)+')"'` rend
   `onclick="f("gene")"`. **L'attribut se referme au 1ᵉʳ guillemet double.** Le navigateur
   compile alors `function onclick(event){ f( }` — d'où l'accolade « inattendue » de son message.
   Le handler reçoit `undefined`, et rien n'est enregistré.
   👉 `JSON.stringify` échappe correctement pour **JavaScript**. Il ne sait rien de l'**HTML**,
   qui est la couche du dessus. *Deux couches, deux échappements — en oublier un ne casse pas le
   texte, ça casse le CODE.*

   ⭐ ET LE DÉPÔT CONTENAIT DÉJÀ LA BONNE RÉPONSE, à un seul endroit (`oublierExSwap`,
   setup.js) : `.replace(/"/g,'&quot;')`. **R13** — on fait ce que fait celui qui marche ; **R2** —
   un seul propriétaire, pour que le 4ᵉ site ne réinvente pas un 4ᵉ échappement.
   ⛔ Le nom est explicite EXPRÈS : `_argAttr` se lit « argument pour un attribut ». Un
   `_esc()` générique se serait fait employer là où il ne fallait pas. */
function _argAttr(v){ return JSON.stringify(v).replace(/"/g,'&quot;'); }
let _replaceEi=null; // index de l'exo à remplacer (menu ⋯ → Remplacer l'exercice)
let _editProgIdx=-1,_editProgData=null,_editDayIdx=0;
function addExercise(name){
  /* ⭐⭐ LE MODE « PROG » RESTE OUVERT LUI AUSSI (25/08) — et c'est ici que ça compte le plus.
     Le sélecteur avait été rendu persistant côté SÉANCE la version d'avant… mais l'éditeur de
     programme, lui, refermait encore à chaque exercice. Or c'est exactement là que Michel monte
     ses listes : *« je vais vouloir créer mon programme et il va falloir que ce soit rapide »*.
     Laisser ce chemin fermer aurait été corriger le symptôme du côté où il gênait le MOINS.
     ⛔ Le mode et le jour cible (`_editDayIdx`) sont CONSERVÉS tant qu'on n'a pas fermé — c'est
     `closeExPicker` qui repasse en 'workout', pas l'ajout. Sinon le 2ᵉ exercice partirait dans
     la séance au lieu du programme, en silence. */
  if(_exPickerMode==='prog'){
    _addExToProgEdit(name);
    const s=document.getElementById('ex-search'); if(s)s.value='';
    filterEx();
    _exAjoutes++; _majTitreExPicker();
    return;
  }
  if(_exPickerMode==='addToGroup'){
    closeExPicker();
    _doAddToGroup(name);
    _exPickerMode='workout';
    return;
  }
  if(_exPickerMode==='replace'){
    _exPickerMode='workout';       // avant closeExPicker (qui nullifie _replaceEi si mode==='replace')
    _replaceExInWorkout(name);     // lit _replaceEi (encore défini)
    closeExPicker();
    return;
  }
  if(_exPickerMode==='replaceSess'){ // remplacement dans une séance passée (setup.js)
    _exPickerMode='workout';
    if(typeof _replaceSessExPick==='function')_replaceSessExPick(name);
    closeExPicker();
    return;
  }
  if(_exPickerMode==='addSess'){ // ajout d'un exercice à une séance passée (setup.js)
    _exPickerMode='workout';
    if(typeof _addSessExPick==='function')_addSessExPick(name);
    closeExPicker();
    return;
  }
  if(_exPickerMode==='imp'){ // rattachement manuel depuis un aperçu d'import (ft-v1166)
    _exPickerMode='workout'; // AVANT closeExPicker, comme le mode 'replace' juste au-dessus
    if(typeof _impPickApply==='function')_impPickApply(name);
    closeExPicker();
    return;
  }
  if(!S.wkt)S.wkt={date:today(),exs:[]};
  _dateSeanceReelle();                         // S-01 : une séance vide d'un autre jour prend la date du jour
  const prev=getPrev(name);
  // Pré-remplissage PAR SÉRIE depuis la séance précédente (série i → prev[i], repli dernière série).
  const _mod=[0,1,2].map(i=>({type:i===0&&prev.length?'É':'N'}));
  /* ⚖️ 17/11/2026 (lot C de la finale, arbitrage de Michel) — LES VALEURS NE VIENNENT QUE D'UNE SOURCE ADMISSIBLE (`_reprise`), les mêmes règles que valider une série : ce jour de ce programme, ou la dernière séance libre — jamais « la dernière fois du même nom,
     tous programmes confondus ». Sans source admissible : les valeurs de départ (charge à saisir, 5 répétitions), jamais une valeur empruntée. (La structure — un échauffement en tête quand l'exercice a déjà une histoire — reste celle de `prev`.) */
  const _pa=_reprisesPour(name,_mod);   // par RÔLE : l'échauffement ne prend pas la 1ʳᵉ série de travail
  const sets=_mod.map((m,i)=>_serieDepuis(_pa[i],{kg:0,reps:5},m.type));
  S.wkt.exs.push({name,sets});
  _expandedEx=S.wkt.exs.length-1;
  persist();renderExBlocks();
  /* ⭐⭐ LE SÉLECTEUR RESTE OUVERT (25/08/2026) — c'est le goulot que Michel a senti en premier
     en préparant la création de programmes : *« il va falloir améliorer aussi l'accès aux
     exercices… et il va falloir que ce soit rapide »*.
     AVANT : `closeExPicker()` était appelé ici, à chaque ajout. Monter une séance de 6 exercices
     demandait donc **6 allers-retours** — rouvrir le sélecteur, retaper une recherche, six fois.
     ⛔ SEUL LE MODE « WORKOUT » RESTE OUVERT, et c'est la nuance qui compte : `replace`,
     `replaceSess`, `addSess`, `prog` et `addToGroup` désignent UNE place précise et se ferment
     donc tout seuls, plus haut dans cette fonction. Ils ne passent jamais ici (chacun rend avant).
     ⚠️ ET LE SCROLL A DÛ PARTIR AVEC : `scrollIntoView` faisait défiler l'écran DERRIÈRE la
     modale — un mouvement qu'on ne voit pas, sur une page qu'on ne regarde pas. Il est reporté
     à la fermeture (`closeExPicker`), au moment où l'écran redevient visible.
     ⛔ La sortie reste ÉVIDENTE (R24 : informer sans bloquer) : le bouton « Fermer », la poignée
     et le tap à l'extérieur marchent tous, et le titre dit combien on a ajouté. */
  const s=document.getElementById('ex-search'); if(s){s.value='';}
  filterEx();
  _exAjoutes++;
  _majTitreExPicker();
  if(s&&!('ontouchstart' in window))s.focus();   // ⚠️ pas sur mobile : le clavier masquerait la liste
  toast(name+' ajouté !','info');
}
/* Compteur de ce qui vient d'être ajouté SANS fermer — remis à zéro à chaque ouverture.
   Il sert à deux choses : voir sa progression, et se rappeler qu'on peut continuer. */
let _exAjoutes=0;
function _majTitreExPicker(){
  const h=document.querySelector('#mod-ex .modal h2');
  if(!h)return;
  h.textContent = _exAjoutes>0
    ? 'Choisir un exercice · '+_exAjoutes+' ajouté'+(_exAjoutes>1?'s':'')
    : 'Choisir un exercice';
}
// Remplacer un exercice de la séance en cours par un AUTRE exercice (menu ⋯ → Remplacer).
function openExPickerForReplace(ei){
  closeExMenu();
  _replaceEi=ei;
  openExPicker('replace');
  toast('Choisis le bon exercice','info');
}
/* 🛡️ SESSION-INTEGRITY-01 (04/10/2026) — UN REMPLACEMENT EST UN REMPLACEMENT, PLUS UN RENOMMAGE.
   Terrain de Michel, 03/10 : Presse 200×2 É · 240×10 ×3 → « Remplacer » par Rowing Hammer Strength
   → l'historique affiché était bien celui du Rowing, mais les séries courantes restaient
   200 / 240 / 240 / 240 ; même chose au 2ᵉ remplacement vers le Shoulder Press. Reproduit à
   l'identique (SESSION-MILO-E2E-01) : la fonction ne changeait QUE le nom. Validé sans corriger, la
   séance enregistrait « Shoulder Press 240×10 », un record à 240 kg et 7 200 kg de volume — séance,
   records, Progrès et contexte de Milo contaminés.
   ⭐ D'où venait ce comportement : ft-v296, « je me suis trompé de nom » (Développé Décliné noté au
   lieu du Couché) — corriger une ÉTIQUETTE. Michel a tranché le 04/10 : le menu « Remplacer » change
   d'EXERCICE. ⛔ Ce qui n'est pas perdu : corriger le nom d'une séance déjà enregistrée reste
   possible, explicitement, dans le détail de la séance (Progrès → 🔄, `replaceSessEx`).
   👉 LES DEUX INVARIANTS :
     ① le nouvel exercice ne reçoit RIEN de propre à l'ancien — ni charges, ni répétitions, ni repos
        prescrits, ni consigne, ni méthode, ni marqueur d'auteur `_milo`. Il est reconstruit depuis
        SES sources (sa dernière séance, comme un ajout normal) ;
     ② UNE SÉRIE VALIDÉE N'EST JAMAIS RÉÉTIQUETÉE : faite sur l'exercice A, elle reste à A. Seul le
        travail RESTANT passe à B, inséré juste après A.
   ⭐ Ce qui RESTE, parce que c'est vrai de la PLACE et pas de l'exercice : la position dans la séance,
   l'appartenance à un groupe (superset / circuit), et la STRUCTURE des séries — leur nombre et le
   rôle échauffement / travail. */
function _typeStructure(t){ return (t==='É'||t==='W')?t:'N'; }   // rôle seulement : une méthode (D, X…) appartient à l'ancien
function _exerciceRemplacant(name, modeleSets, ancien){
  const mod=((modeleSets&&modeleSets.length)?modeleSets:[{type:'N'},{type:'N'},{type:'N'}])
    .map(s=>({type:_typeStructure(s&&s.type)}));
  const pa=_reprisesPour(name,mod);   // par RÔLE, exactement comme `addExercise` (R13) — et la même source admissible (17/11/2026, lot C : `_reprise`), jamais la dernière fois de tous les programmes
  const sets=mod.map((m,i)=>_serieDepuis(pa[i],{kg:0,reps:5},m.type));
  const o={name,sets};
  if(ancien&&ancien.group){o.group=ancien.group;o.groupType=ancien.groupType||'super';}
  return o;
}
function _replaceExInWorkout(name){
  const ei=_replaceEi;_replaceEi=null;
  if(ei===null||!S.wkt||!S.wkt.exs[ei])return;
  const ex=S.wkt.exs[ei], old=ex.name;
  if(name===old){renderExBlocks();return;}
  const faites=(ex.sets||[]).filter(s=>s&&s.done);
  const restantes=(ex.sets||[]).filter(s=>s&&!s.done);
  const nouveau=_exerciceRemplacant(name, restantes.length?restantes:ex.sets, ex);
  if(!faites.length){
    S.wkt.exs[ei]=nouveau;                 // rien n'a été fait : B prend la place entière de A
    _expandedEx=ei;
  }else{
    /* ② Du travail a été fait sur A : il RESTE à A. A sort de son groupe (B y prend sa place, juste
       derrière lui) et ne garde que ses séries réellement faites. */
    ex.sets=faites;
    if(ex.group){delete ex.group;delete ex.groupType;}
    S.wkt.exs.splice(ei+1,0,nouveau);
    // Les repères tenus par INDEX qui pointent après A suivent le décalage.
    const dec=c=>{ if(c&&typeof c.ei==='number'&&c.ei>ei)c.ei++; };
    if(Array.isArray(_rirCible))_rirCible.forEach(dec); else dec(_rirCible);
    _expandedEx=ei+1;
  }
  persist();renderExBlocks();
  toast(faites.length
    ? 'Séries faites gardées sur '+old+' — '+name+' ajouté pour la suite'
    : 'Exercice remplacé par '+name,'success');
  _demanderPourquoiSwap(old, name);
}

/* 🔁 « POURQUOI J'AI CHANGÉ D'EXERCICE ? » — UN QCM, ZÉRO JETON (17/08/2026)
   Michel : *« peut-être qu'il demande par une question QCM (ça ne coûte rien en token) pourquoi
   j'ai changé d'exercice »*. Le cas qui l'a fait naître est le sien, séance du 16/08 : il a
   remplacé un rowing haltère par un rowing poitrine appuyée, et il avait DÉJÀ dit à Milo que
   l'exercice ne lui convenait pas — *« je lui ai déjà dit que cet exercice ne me convient pas,
   trop long »*. L'information avait été dite, comprise, et n'atteignait aucune DONNÉE : c'est
   R4 dans sa forme la plus pure, la famille de bugs la plus coûteuse du projet.
   ⚠️⚠️ ET LA DISTINCTION QUI FAIT TOUT LE TRAVAIL : « la machine était prise » n'est PAS une
   préférence. Si on rangeait les quatre réponses dans le même panier, Milo finirait par croire
   que la personne refuse la presse à cuisses parce qu'elle était occupée un mardi — et il
   arrêterait de la proposer, sans que personne comprenne pourquoi. Une raison de CIRCONSTANCE
   est comptée mais jamais transformée en goût (R29 : le coût de l'erreur n'est pas symétrique).
   ⚠️ ON NE DEVINE RIEN : sans réponse, rien n'est écrit. « Plus tard » et la fermeture au doigt
   sont strictement équivalents — la question n'a pas d'effet de bord, donc pas de marqueur à
   poser (R15 ne s'applique pas ici, et c'est voulu).
   ⚠️ ET ELLE NE SE POSE QUE PENDANT UNE SÉANCE EN COURS, une fois par exercice et par séance :
   une question qui revient à chaque manipulation devient du bruit, et le bruit se ferme sans
   lire (R24 : informer sans bloquer). */
const _EX_SWAP_RAISONS=[
  {r:'gene',  ico:'😬', txt:'Il me gêne / je le sens mal',        durable:true},
  {r:'long',  ico:'⏳', txt:'Trop long à installer ou à faire',   durable:true},
  {r:'pris',  ico:'🚧', txt:'Machine prise ou absente aujourd\'hui', durable:false},
  {r:'envie', ico:'🔄', txt:'J\'avais juste envie de varier',      durable:false}
];
let _exSwapPaire=null;                       // {de, vers} — la question en cours
const _exSwapDemande={};                     // déjà demandé pour cet exercice DANS cette séance
function _demanderPourquoiSwap(de, vers){
  try{
    if(!de||!vers||de===vers) return;
    if(!S.wkt) return;                                   // hors séance : on ne dérange pas
    if(_exSwapDemande[de]) return;                       // une seule fois par exercice et par séance
    _exSwapDemande[de]=true;
    _exSwapPaire={de:de, vers:vers};
    const sub=document.getElementById('ex-swap-sub');
    if(sub) sub.textContent=de+' → '+vers;
    const box=document.getElementById('ex-swap-btns');
    if(box) box.innerHTML=_EX_SWAP_RAISONS.map(o=>
      '<button class="btn btn-bg2" style="width:100%;text-align:left;padding:12px 14px;" '+
      'onclick="repondreExSwap('+_argAttr(o.r)+')">'+o.ico+'&nbsp; '+o.txt+'</button>').join('');
    const ov=document.getElementById('ov-ex-swap');
    if(ov) setTimeout(()=>ov.classList.add('open'), 420);  // après le toast, pas par-dessus
  }catch(e){ console.warn('[swap qcm]', e); }
}
function repondreExSwap(r){
  try{
    const paire=_exSwapPaire; _exSwapPaire=null;
    closeExSwap();
    if(!paire||!r) return;
    S.exSwaps=S.exSwaps||{};
    const av=S.exSwaps[paire.de]||{n:0};
    S.exSwaps[paire.de]={r:r, to:paire.vers, n:(+av.n||0)+1,
                         date:(typeof today==='function')?today():''};
    persist();
    const o=_EX_SWAP_RAISONS.filter(x=>x.r===r)[0];
    // ⚠️ On dit ce qu'on a compris, et on dit surtout ce qu'on N'EN FERA PAS quand la raison est
    // de circonstance — sinon la personne croit avoir posé une règle qui n'existe pas.
    toast(o&&o.durable ? 'C\'est noté : Milo en tiendra compte pour tes prochaines séances'
                       : 'C\'est noté — pour aujourd\'hui seulement, ça ne change pas tes séances',
          'success');
  }catch(e){ console.warn('[swap qcm]', e); }
}
function closeExSwap(){
  _exSwapPaire=null;
  const ov=document.getElementById('ov-ex-swap');
  if(ov) ov.classList.remove('open');
}
// Option « tout dérouler » vs « concentration » (retour Emma) : voir toutes les séries d'un coup
// ou un seul exercice à la fois. Persisté (ft4_expandall).
function toggleExpandAll(){
  S.expandAll=!S.expandAll;
  persist();
  renderExBlocks();
  if(typeof toast==='function')toast(S.expandAll?'Tous les exercices déroulés':'Mode concentration (un exercice à la fois)','info');
}
function toggleExBlock(ei){
  _gardeDesarmer();   // S4 : ouvrir une carte à la main est un choix de la personne — la protection du passage s'arrête
  _expandedEx=(_expandedEx===ei)?ei:ei;
  _expandedEx=ei;
  renderExBlocks();
  // Scroll vers le bloc ouvert
  setTimeout(()=>{const el=document.getElementById('ex-block-'+ei);if(el)el.scrollIntoView({behavior:'smooth',block:'nearest'});},80);
}
// ─── MUSCLE MAP ──────────────────────────────────────────────
// ⚠️ Les noms sont NORMALISÉS (accents retirés + minuscules) via _naz() dans _mscScores
// AVANT d'être testés ici. Donc TOUS les motifs ci-dessous doivent être SANS accent
// (developpe, ecarte, epaule, elevation, trapeze, releve…). Ne jamais remettre d'accent ici.
// Ordre important : premier motif qui matche gagne (break). Les mollets passent AVANT
// la presse (sinon « extension mollets sur presse » serait rangé en cuisses).
const _MEX=[
  // ⚠️ ROTATION RUSSE EN TOUT PREMIER : « Russian Twist Développé Épaules » est un exercice
  // d'ABDOS. Placée plus bas, la règle « développé épaules » gagnait et il sortait 100 % épaules,
  // sans le moindre abdominal (audit du 02/08). Le mouvement porte l'exercice, pas l'accessoire.
  {re:/russian twist|rotation russe/i,                                          p:['obliques','abs'],                   s:['hip-flexors','front-delt']},
  // Mollets (avant la presse, pour ne pas capter « presse mollets »)
  // ⚠️ ORDRE VOLONTAIRE (20/08/2026) : « mollets ASSIS » doit être testé AVANT la règle
  // générale des mollets, sinon elle gagne et le soléaire n'existe jamais — `_MEX` s'arrête au
  // PREMIER match. C'est la faute que j'ai commise le matin même sur les adducteurs.
  {re:/mollets?\s+(assis|machine assise)|seated calf|calf raise assis/i,       p:['soleus'],   s:['calves']},
  {re:/mollet|calf raise|talon|standing calf|extension mollet/i,                p:['calves'],                           s:[]},
  // Pectoraux — couché / chest press / peck deck / butterfly
  {re:/developpe couche|bench press|chest press|ecarte couche|pec dec|peck deck|butterfly/i, p:['pec'],                  s:['front-delt','triceps'],             i:['lats','biceps','abs','lower-back']},
  // Pectoraux — incliné (variantes d'écriture)
  {re:/^(?!.*(ecarte|tricep)).*(developpe incline|incline bench|incline press|incline halter|chest incline)/i, p:['pec'],            s:['front-delt','triceps']}, // sans « écarté » ni « triceps » : l'Écarté Incliné et l'Extension Triceps Banc Incliné ne sont PAS des développés (01/08 — 3e fois que cette règle attrape une isolation)
  {re:/hex press|svend|squeeze press/i,                                        p:['pec'],                              s:['triceps','front-delt']}, // hex/svend press : serrage de plaque ou haltères (ajout 01/08, les 14 du dossier Michel)
  // Pectoraux — décliné (variantes d'écriture)
  {re:/^(?!.*(ecarte|tricep)).*(developpe decline|decline barre|decline halter|chest decline|chest press decline)/i, p:['pec'],     s:['front-delt','triceps']}, // sans « écarté » ni « triceps » : idem incliné (Écarté Décliné · Extension Triceps Décliné Haltères)
  // ⚠️ Écarté/fly BUSTE PENCHÉ ou ARRIÈRE = un OISEAU (arrière d'épaule), JAMAIS des pectoraux.
  // Doit rester AVANT les règles « écarté → pec » : le 30/07, « Écarté Haltères Buste Penché »
  // (exercice perso, capture de la fille de Michel) affichait la figurine des PECTORAUX — la
  // règle de famille « ecarte » l'attrapait. « Écarté Arrière Élastique » (catalogue) avait le
  // même défaut depuis toujours. Même piège que « poigneT BARre » : un motif trop large, et la
  // règle précise placée APRÈS était morte.
  /* ⚠️ « PEC DECK INVERSE » : PAS DE RÈGLE ICI — RETRAIT VOLONTAIRE, ÉCRIT (R30, 17/08/2026)
     Michel : *« le inversé n'a pas de photo, il est en double avec machine oiseau »*. Le mot
     « inverse » était bien ignoré (la règle du dessous exige « écarté » ou « fly », absents de
     « pec deck inverse »), et j'ai commencé par ajouter un motif ici. **Le test des croisements
     l'a refusé** : il ne matchait AUCUN des 324 exercices du catalogue — donc une règle morte.
     👉 Et il avait raison sur le fond : ce nom-là est un **synonyme**, et les synonymes ont déjà
     leur propriétaire — `EX_IDS` (constants.js), où « Pec deck inverse » est désormais rangé
     derrière « Machine Oiseau ». Le nom est donc converti AVANT d'arriver ici, et un second motif
     n'aurait fait que dupliquer la table de renommage (R2 : une information, un seul propriétaire).
     ⚠️ Si un jour le catalogue accueille un vrai « Pec Deck Inversé » comme entrée à part, c'est
     là qu'il faudra une règle — pas avant. */
  {re:/(ecarte|\bfly\b).*(penche|arriere|inverse|reverse)|bent ?over.*\bfly\b/i, p:['rear-delt'],                      s:['traps','side-delt']},
  // Pectoraux — écartés / fly
  {re:/ecarte incline|cable fly|\bfly\b|pec deck/i,                             p:['pec'],                              s:['front-delt']},
  // Épaules — développé / press épaules
  {re:/developpe militaire|overhead press|press militaire|ohp|presse epaule|developpe epaule|epaules machine/i, p:['front-delt','side-delt','triceps'], s:['traps']},
  // Épaules — élévation frontale (front delt en priorité)
  {re:/elevation frontale|front raise|elevations frontales/i,                   p:['front-delt'],                       s:['side-delt']},
  // Épaules — latéral / arrière / oiseau / écarté inverse / around the world
  // ⚠️ « lateral raise » RETIRÉ d'ici le 02/08 : cette règle est celle du deltoïde ARRIÈRE
  // (face pull, oiseau, écarté inversé). Une élévation latérale simple est une isolation du
  // deltoïde MOYEN — elle a sa propre règle, plus bas et plus précise. Tant que les exercices
  // s'appelaient « Élévations Latérales », le français ne matchait pas ici et tout allait bien ;
  // en ajoutant la traduction « (Lateral Raise) » au nom, l'exercice s'est mis à tomber sur
  // CETTE règle-ci (première gagnante) et gagnait deltoïdes avant + arrière.
  // ⚠️ « elevation laterale » RETIRÉ d'ici le 02/08 (croisement) : cette règle est celle du
  // deltoïde ARRIÈRE. Elle donnait le deltoïde MOYEN en muscle principal aux oiseaux, écartés
  // inversés et face pull — or ce sont des mouvements d'arrière d'épaule (abduction
  // horizontale), pas de côté. Une règle précise `/ecarte arriere|reverse fly|oiseau/` existait
  // plus bas et n'était JAMAIS atteinte : elle était cachée derrière celle-ci.
  // Les élévations latérales, elles, tombent maintenant sur leur propre règle (deltoïde moyen).
  {re:/face pull|rear delt|oiseau|ecarte inverse|reverse fly|around the world/i, p:['rear-delt'], s:['traps','side-delt']},
  // Dos — verticaux / tractions
  {re:/superman/i,                                                              p:['lower-back','glutes'],              s:['hamstrings','rear-delt']}, // à plat VENTRE, bras/jambes levés : chaîne postérieure. Était happé par la règle « gainage|plank » → sortait en ABDOS (audit 02/08)
  {re:/chaise romaine|captain.?s chair/i,                                      p:['abs','hip-flexors'],                s:['obliques']}, // relevé de jambes suspendu. Était happé par la règle de la « Chaise (Wall Sit) » → sortait en QUADRICEPS (audit 02/08)
  {re:/chariot.*(tirage )?epaule|sled shoulder/i,                               p:['front-delt','side-delt'],           s:['traps','biceps']}, // chariot : tirage bras tendus vers le haut = épaules (mesuré en DORSAUX au dump 01/08)
  {re:/chariot.*(inverse|arriere).*jambe|sled reverse drag/i,                   p:['quads'],                            s:['glutes','calves']}, // marche ARRIÈRE en tirant = quadriceps (mesuré en dorsaux)
  {re:/chariot.*(poussee|push)/i,                                              p:['quads','glutes'],                   s:['calves','abs']}, // même chose que « Sled Push », que la règle plus bas ne reconnaissait pas sous « Chariot »
  {re:/air ?bike|assault bike|ski ?erg|ergometre de ski/i,                      p:['quads','front-delt'],               s:['lats','abs','hamstrings']}, // cardio machines bras+jambes — mesurées MUETTES au dump 01/08
  {re:/jumping ?jack|bear ?crawl|marche de l.ours|wall ?ball/i,                 p:['quads','front-delt'],               s:['glutes','abs','calves']}, // cardio poids du corps — mesurées MUETTES
  {re:/muscle.?up/i,                                                            p:['lats','biceps'],                    s:['triceps','pec','front-delt']}, // traction explosive + passage au-dessus de la barre — mesuré MUET au dump du 01/08
  {re:/dead ?hang|suspension passive/i,                                         p:['forearms','lats'],                  s:['traps']}, // suspension bras tendus : avant-bras + dorsaux (grip work)
  {re:/^(?!.*(upright|menton)).*(traction|pull.?up|chin.?up|tirage vertical|lat pulldown|tirage poulie haute)/i, p:['lats','biceps'],             s:['traps','rear-delt','forearms']}, // ⚠️ « Tirage Vertical (Upright Row) » = épaules/trapèzes, PAS un tirage dorsal — sa règle précise vit plus bas (ft-v686)
  // Dos — rowings / tirages horizontaux / bûcheron
  // ⚠️ `\bt[-\s]?bar` et NON `t.?bar` : sans la limite de mot, le motif attrapait
  // « poigne**t bar**re » — « Curl Poignet Barre » et « Extension Poignet Barre » étaient
  // classés en DORSAUX/TRAPÈZES au lieu d'avant-bras (bug trouvé le 29/07/2026 en auditant
  // les tables de classification). Les vrais « Rowing T-Bar » continuent de matcher.
  {re:/^(?!.*(upright|menton)).*(rowing|row barre|\brow\b|\bt[-\s]?bar|tirage horizontal|tirage bucheron|bucheron)/i, p:['lats','traps','rear-delt'],   s:['biceps','lower-back','forearms']}, // ⚠️ \brow\b attrapait « Upright ROW » (épaules/trapèzes, règle précise plus bas — ft-v686)
  // Dos — bras tendu / pull-over
  {re:/bras tendu|straight.?arm|pull.?over/i,                                   p:['lats'],                             s:['triceps','pec','serratus']},
  // Biceps
  {re:/^(?!.*(leg curl|ischio|jambier)).*(curl bicep|bicep curl|curl halter|preacher|curl marteau|hammer curl|curl biceps)/i, p:['biceps'],                s:['forearms']}, // ⚠️ exclusion : « Leg Curl Haltère » contient « curl halter » — un curl de JAMBE n'est pas un biceps (même maladie que poignet/leg curl, ft-v686)
  // Triceps
  {re:/planche inversee|reverse plank/i,                                       p:['glutes','lower-back'],              s:['abs','rear-delt','hamstrings']}, // planche INVERSÉE (face au plafond) : chaîne postérieure — mesuré MUET au dump du 01/08
  {re:/bird ?dog/i,                                                            p:['lower-back','abs'],                 s:['glutes','obliques']}, // quadrupédie bras/jambe opposés — mesuré sans schéma au dump
  {re:/tate press/i,                                                           p:['triceps'],                          s:['front-delt']}, // Tate press : haltères allongé, coudes ouverts — mesuré MUET au dump du 01/08
  {re:/tricep|skull crusher|extension tricep|barre front/i,                     p:['triceps'],                          s:['front-delt']},
  // Abducteurs / adducteurs (fessiers/hanche) — remplace l'ancien mapping erroné
  {re:/^(?!.*(epaule|shoulder|rotation)).*(abducteur|abduction)/i,              p:['glutes'],                           s:[]}, // ⚠️ « Rotation Externe Épaule Abduction » = coiffe des rotateurs, pas les fessiers (ft-v686)
  // ─── ADDUCTEURS vs ABDUCTEURS — deux mouvements OPPOSÉS (corrigé le 20/08/2026) ──
  // ⚠️ Michel : « Abducteur/Adducteur ce n'est pas pareil hein ». Cette règle disait
  // `glutes` + `quads` : l'ADDUCTION ramène la cuisse vers l'INTÉRIEUR — ce sont les
  // adducteurs (long, court, grand, gracile, pectiné), pas les fessiers. Elle n'était pas
  // négligente : le groupe `adductors` N'EXISTAIT PAS dans la figurine avant aujourd'hui,
  // et le commentaire du 02/08 le disait déjà en toutes lettres (constants.js, groupe Jambes).
  // ⚠️ ET ON CORRIGE ICI, on n'ajoute PAS une règle plus bas : `_MEX` s'arrête au PREMIER
  // match (`break`), donc une règle juste placée derrière une règle fausse ne sert à rien.
  // C'est la famille de bugs n°1 du projet — le « premier match gagnant », ≥12 fois (BUGS.md).
  {re:/adducteur|adduction/i,                                                   p:['adductors'],                        s:[]},
  // Jambes — presse (toutes variantes fr/en)
  {re:/leg press|presse cuisse|press jambe|presse jambe|presse horizontale|presse verticale/i, p:['quads','glutes'],   s:['hamstrings','calves']},
  // Jambes — squats (couvre hack/belt/bulgare/sauté/poulie)
  {re:/squat/i,                                                                 p:['quads','glutes'],                   s:['hamstrings','calves','lower-back']},
  // Jambes — fentes
  {re:/fente|lunge|split squat/i,                                               p:['quads','glutes'],                   s:['hamstrings']},
  // Jambes — leg extension (quadriceps)
  {re:/leg extension|extension quadricep|extensions? de jambe/i,                p:['quads'],                            s:[]},
  // Ischios — leg curl / RDL
  // ⚠️ Le LEG CURL a sa propre règle depuis le 02/08 : il partageait celle du soulevé roumain,
  // qui met les FESSIERS en muscle principal. Or une flexion de genou isole les ischios —
  // les fessiers ne font que stabiliser (NASM, BarBend). 7 exercices étaient sur-attribués.
  {re:/leg curl|curl ischio|curl des ischio|nordic/i,                           p:['hamstrings'],                       s:['glutes','calves']},
  {re:/romanian deadlift|rdl|good morning/i,                                   p:['hamstrings','glutes'],              s:['lower-back','calves']},
  // Fessiers — hip thrust / pont
  {re:/hip thrust|glute bridge|fessier|hip extension|pont fessier/i,            p:['glutes'],                           s:['hamstrings','lower-back']},
  // Soulevé de terre
  {re:/souleve de terre|deadlift/i,                                             p:['glutes','hamstrings','lower-back'], s:['quads','traps','lats','forearms']},
  // Dips assis machine (Seated Dip) : pecs primaire, triceps secondaire — AVANT la règle /dips/i générique
  {re:/dips assis|seated dip/i,                                                 p:['pec'],                              s:['triceps','front-delt']},
  // Dips
  {re:/dips/i,                                                                  p:['triceps','pec'],                    s:['front-delt']},
  // Trapèzes — shrug
  {re:/shrug|hausse|haussement|trapeze iso/i,                                   p:['traps'],                            s:['forearms']},
  // Abdos — gainage
  // ⚠️ La PLANCHE LATÉRALE sort du gainage générique (02/08) : le gainage de face travaille
  // les abdos, la version LATÉRALE travaille les OBLIQUES (EMG jusqu'à 107 % d'activation).
  // On les mettait en muscle secondaire — c'est pourtant l'exercice d'obliques par excellence.
  {re:/planche laterale|side plank|gainage lateral/i,                          p:['obliques'],                         s:['abs','glutes','front-delt','lower-back']},
  {re:/gainage|plank|superman|bird.?dog/i,                                      p:['abs','lower-back'],                 s:['obliques','front-delt','glutes']},
  // Abdos — crunch / relevés / twist
  {re:/crunch|abdos|sit.?up|hanging leg|releves? de jambe|releves? de genou|leg raise|twist/i, p:['abs'],               s:['obliques','hip-flexors']},
  // Avant-bras — grip / préhension (Farmer's Walk Grip, dead hang) : la préhension domine
  {re:/grip|prehension|dead ?hang/i,                                            p:['forearms'],                         s:['traps','quads']},
  // Jambes — farmer's walk / marche du fermier / portés : muscle principal = les cuisses (retour Michel)
  // ⚠️ 02/08 : le farmer's walk existait en DOUBLE, une fiche classée avant-bras et l'autre
  // cuisses — deux vérités contradictoires pour le même exercice. Les fiches sont fusionnées ;
  // ce qui limite un farmer's walk c'est la PRISE, pas les jambes (les sources sont unanimes).
  {re:/farmers?|fermier|portes|carry/i,                                         p:['forearms','traps'],                 s:['quads','glutes','abs']},

  // ══════════════════════════════════════════════════════════════════════════
  // RATTRAPAGE PAR FAMILLE DE MOUVEMENT — ft-v667
  // ⚠️ CES RÈGLES DOIVENT RESTER LES DERNIÈRES DE `_MEX`. Le moteur s'arrête au
  // PREMIER motif qui correspond (`break`) : tant qu'elles sont en fin de liste,
  // les règles précises au-dessus gagnent toujours → zéro régression possible.
  // ⚠️ NE JAMAIS insérer une nouvelle règle précise APRÈS ce bloc.
  //
  // Pourquoi ce bloc existe : le 29/07/2026, Michel demande « sur tous les mouvements
  // tu as vérifié ? ». Passage des 287 exercices → **86 (30 %) n'avaient AUCUNE
  // correspondance** : figurine vide, aucune région déduite, calendrier rouge par
  // défaut. Presque tous étaient des VARIANTES dont la version de base était mappée
  // (« Écarté Couché » marchait, « Écarté Haltères » non). Le correctif de ft-v169
  // avait traité les exercices d'ALORS ; le catalogue a grossi depuis.
  // ══════════════════════════════════════════════════════════════════════════

  // — Pectoraux : tout écarté / fly / crossover, et toutes les pompes
  {re:/ecarte|butterfly|\bfly\b|crossover|croise poulie/i,                     p:['pec'],                              s:['front-delt']},
  {re:/handstand|atr/i,                                                        p:['front-delt'],                       s:['triceps','traps']}, // ATR = développé militaire inversé : épaules d'abord, pas des pectoraux (mesuré au dump 01/08)
  {re:/pompe|push.?up|dips? entre|dips? banc/i,                                 p:['pec','triceps'],                    s:['front-delt','serratus']},
  // — Épaules : élévations latérales, tirage menton, rotations, développés restants
  //   ⚠️ « laterale » AVANT le développé générique (une élévation n'est pas un développé)
  {re:/elevation.? laterale|lateral raise|croix de fer/i,                       p:['side-delt'],                        s:['traps']},

  {re:/tirage menton|upright row/i,                                            p:['side-delt','traps'],                s:['biceps']},
  {re:/rotation.* epaule|rotation (interne|externe)|passage d.epaule|face pull|\by raise|\bw raise/i, p:['rear-delt'], s:['traps']},

  // — Biceps : tous les curls de BRAS. ⚠️ DEUX exclusions écrites noir sur blanc :
  //   · les curls de JAMBES (leg curl / ischio) → ce sont des ischio-jambiers ;
  //   · les curls de POIGNET → ce sont des avant-bras, pas du biceps.
  //   Sans elles, « Leg Curl » et « Curl Poignet Barre » seraient classés en biceps.
  {re:/^(?!.*(leg curl|ischio|jambier|poignet|wrist|jefferson)).*(curl|marteau|hammer curl|zottman)/i, p:['biceps'],               s:['forearms']}, // 'jefferson' exclu : le Jefferson Curl est une flexion de colonne (lombaires/ischios), sa règle vit plus bas (ft-v686)
  // — Triceps : barre au front, extensions nuque
  {re:/barre au front|skull ?crusher|extension nuque|extension triceps|french press/i, p:['triceps'],                    s:['front-delt']},
  // — Avant-bras
  // ⚠️ MÊME MOTIF QUE L'ADDUCTEUR : extension et curl de poignet sont OPPOSÉS et rendaient
  // tous deux `forearms:2`. La règle spécifique passe devant la générale (premier match gagnant).
  {re:/extension\s+poignet|wrist extension|curl invers|reverse curl/i,          p:['forearm-ext'], s:[]},
  {re:/pronation|supination|poignet|wrist/i,                                   p:['forearms'],                         s:[]},
  // — Dos : tous les tirages restants (poulie basse, nuque, machine, incliné)
  {re:/tirage en rack|rack pull/i,                                             p:['lower-back','traps'],               s:['lats','glutes','hamstrings']},
  {re:/tirage|pulldown|\brow\b|sled pull/i,                                    p:['lats'],                             s:['biceps','rear-delt','traps']},
  // — Chaîne postérieure : hyperextensions, GHD, Jefferson, kettlebell swing
  // ⚠️ Le GLUTE HAM RAISE sort de la règle des hyperextensions (02/08) : c'est L'exercice
  // d'ischio-jambiers (flexion de genou + extension de hanche en même temps), pas un
  // mouvement lombaire. On l'avait à l'envers : lombaires en principal, ischios en second.
  {re:/glute ham|\bghr\b|\bghd\b/i,                                              p:['hamstrings','glutes'],              s:['lower-back','calves']},
  {re:/hyperextension|back extension|reverse hyper|jefferson|extension lombaire/i, p:['lower-back','glutes'],           s:['hamstrings']},
  {re:/kettlebell swing|swing kettlebell/i,                                    p:['glutes','hamstrings'],              s:['lower-back','quads']},
  // — Fessiers : poussée de hanche et kickbacks restants
  {re:/kickback|extension fessier/i,                                           p:['glutes'],                           s:['hamstrings']},
  // — Jambes : montées sur box, chaise, presse restante, sled push, box jump
  {re:/montee sur box|step.?up|box jump|saut sur box/i,                         p:['quads','glutes'],                   s:['calves','hamstrings']},
  {re:/chaise|wall sit/i,                                                      p:['quads'],                            s:['glutes','abs']},
  {re:/presse a cuisse|leg press|hack/i,                                       p:['quads','glutes'],                   s:['hamstrings','calves']},
  {re:/sled push|pousse traineau/i,                                            p:['quads','glutes'],                   s:['calves','abs']},
  {re:/corde a sauter|sauts? a la corde|jump rope/i,                           p:['calves'],                           s:['quads']},
  // — Gainage / abdos : les mouvements de tronc restants
  {re:/hollow|l.?sit|windshield|obliques|chaise romaine|roue abdominale|ab ?wheel|dragon flag|drapeau|mountain climber|grimpeur/i,
                                                                               p:['abs','obliques'],                   s:['hip-flexors','front-delt']},
  // — Haltérophilie / full body : arraché, épaulé-jeté, thruster, burpees, TGU, battle rope
  {re:/thruster|burpee|arrache|snatch|clean|jerk|turkish|battle ?rope/i,        p:['quads','front-delt'],               s:['glutes','traps','abs','triceps']},
  // — DERNIER RECOURS : tout « développé » non attrapé plus haut est un développé d'ÉPAULES
  //   (Haltères Assis, Arnold, Nuque, Landmine). Les développés de PECS — couché, incliné,
  //   décliné, poitrine machine — ont déjà leur règle bien avant : rien de pectoral ne peut
  //   arriver jusqu'ici. ⚠️ Cette règle doit rester la TOUTE DERNIÈRE de `_MEX`.
  {re:/developpe|shoulder press|overhead press/i,                              p:['front-delt','side-delt','triceps'], s:['traps']},
];
const _MG={
  'pec': {paths:['front_pectoralis_upper_left','front_pectoralis_middle_left','front_pectoralis_lower_left','front_pectoralis_upper_right','front_pectoralis_middle_right','front_pectoralis_lower_right'], label:'Pectoraux'},
  'front-delt': {paths:['front_deltoid_anterior_left','front_deltoid_anterior_right'], label:'Deltoïdes ant.'},
  'side-delt': {paths:['front_deltoid_lateral_left','front_deltoid_lateral_right'], label:'Deltoïdes lat.'},
  'biceps': {paths:['front_biceps_left','front_brachialis_left','front_biceps_right','front_brachialis_right'], label:'Biceps'},
  // ⚠️ `forearms` = la PRISE (fléchisseurs + brachioradial). C'est ce que 93 fiches sur 334
  // désignent quand elles disent « avant-bras » : tenir une barre, un haltère, une poulie.
  'forearms': {paths:['front_forearm_flexor_left','front_forearm_flexor_right','back_forearm_flexor_left','back_forearm_flexor_right'], label:'Avant-bras (prise)'},
  // ─── ✋ EXTENSEURS DU POIGNET — sortis le 20/08/2026 ─────────────────────────────
  // MÊME BUG QUE L'ADDUCTEUR, mesuré : « Curl Poignet » et « Extension Poignet » sont deux
  // mouvements OPPOSÉS et rendaient tous les deux `forearms:2`. Le dessin les sépare pourtant
  // depuis toujours (`back_forearm_extensor_*`, étiquette « Avant-bras — extenseurs »).
  // ⚠️ La scission est PROPRE : les 93 autres fiches parlent de la PRISE, donc des fléchisseurs.
  // Elles ne bougent pas, et elles ont toujours raison sans les extenseurs.
  'forearm-ext': {paths:['back_forearm_extensor_left','back_forearm_extensor_right'], label:'Extenseurs poignet'},
  'abs': {paths:['front_rectus_abdominis_upper_left','front_rectus_abdominis_middle_left','front_rectus_abdominis_upper_right','front_rectus_abdominis_middle_right','front_rectus_abdominis_lower_left','front_rectus_abdominis_lower_right'], label:'Abdominaux'},
  'obliques': {paths:['front_oblique_external_left','front_oblique_internal_left','front_oblique_external_right','front_oblique_internal_right'], label:'Obliques'},
  // ─── 🫁 DENTELÉ ANTÉRIEUR — sorti des OBLIQUES le 20/08/2026 ─────────────────────
  // Ce n'était pas de l'imprécision, c'était un MAUVAIS RANGEMENT : le dentelé antérieur
  // n'est pas un oblique. Il plaque l'omoplate contre la cage (pompes, pull-over) ; les
  // obliques font tourner le tronc. Une rotation russe n'a jamais travaillé le dentelé.
  // ⚠️ Scission PROPRE : les 30 fiches d'obliques (rotations, gainage latéral) gardent leur
  // sens sans lui — c'est exactement ce qui rend la sortie sûre.
  'serratus': {paths:['front_serratus_anterior_left','front_serratus_anterior_right'], label:'Dentelé antérieur'},
  'hip-flexors': {paths:['front_hip_flexor_left','front_hip_flexor_right'], label:'Fléchisseurs'},
  // ─── 🦵 ADDUCTEURS — séparés des fléchisseurs de hanche le 20/08/2026 ─────────────
  // ⚠️ CE MANQUE ÉTAIT ÉCRIT, DATÉ, ET IL ATTENDAIT MICHEL. Le 02/08, la relecture des
  // 58 fiches Jambes s'était arrêtée sur cette limite, en toutes lettres dans constants.js :
  // « les ADDUCTEURS n'existent pas dans la figurine (17 muscles). Ils sont pourtant moteurs
  //   au squat sumo, au cossack, aux fentes latérales et à l'adduction de cuisses. On ne les
  //   invente pas ailleurs : la fiche reste honnête et le manque est nommé. ⏭️ Ajouter un
  //   muscle change ce que voit l'utilisateur, donc c'est l'arbitrage de Michel (R29). »
  // Michel a tranché le 20/08, en une phrase : « Abducteur/Adducteur ce n'est pas pareil hein ».
  //
  // ⚠️ ET LE DESSIN LES CONNAISSAIT DÉJÀ : `front_adductor_left/right` existent depuis
  // toujours, et l'étiquette au survol dit « Adducteurs ». Ils étaient simplement rattachés
  // au groupe « Fléchisseurs » — donc AUCUN exercice ne pouvait les allumer, et l'adduction
  // de cuisses colorait les FESSIERS. C'est **R31** : la figurine est le vocabulaire du
  // système, et un muscle absent du vocabulaire est un muscle dont aucun module ne peut parler.
  'adductors': {paths:['front_adductor_left','front_adductor_right'], label:'Adducteurs'},
  'quads': {paths:['front_vastus_lateralis_left','front_rectus_femoris_left','front_vastus_medialis_left','front_vastus_lateralis_right','front_rectus_femoris_right','front_vastus_medialis_right'], label:'Quadriceps'},
  'tibialis': {paths:['front_tibialis_anterior_left','front_tibialis_anterior_right'], label:'Tibialis'},
  'traps': {paths:['back_trapezius_upper_left','back_trapezius_middle_left','back_trapezius_lower_left','back_trapezius_upper_right','back_trapezius_middle_right','back_trapezius_lower_right'], label:'Trapèzes'},
  'lats': {paths:['back_rhomboid_left','back_rhomboid_right','back_latissimus_dorsi_upper_left','back_teres_major_left','back_latissimus_dorsi_middle_left','back_latissimus_dorsi_lower_left','back_latissimus_dorsi_upper_right','back_teres_major_right','back_latissimus_dorsi_middle_right','back_latissimus_dorsi_lower_right'], label:'Grand dorsal'},
  'rear-delt': {paths:['back_deltoid_posterior_left','back_deltoid_posterior_right'], label:'Deltoïdes post.'},
  'triceps': {paths:['back_triceps_long_left','back_triceps_lateral_left','back_triceps_long_right','back_triceps_lateral_right'], label:'Triceps'},
  'lower-back': {paths:['back_erector_spinae_left','back_quadratus_lumborum_left','back_erector_spinae_right','back_quadratus_lumborum_right'], label:'Bas du dos'},
  'glutes': {paths:['back_gluteus_medius_left','back_gluteus_maximus_left','back_gluteus_medius_right','back_gluteus_maximus_right'], label:'Fessiers'},
  'hamstrings': {paths:['back_hamstring_medial_left','back_hamstring_lateral_left','back_hamstring_medial_right','back_hamstring_lateral_right'], label:'Ischio-jambiers'},
  'calves': {paths:['back_gastrocnemius_medial_left','back_gastrocnemius_lateral_left','back_gastrocnemius_medial_right','back_gastrocnemius_lateral_right'], label:'Mollets (jumeaux)'},
  // ─── 🦵 SOLÉAIRE — sorti des MOLLETS le 20/08/2026 ──────────────────────────────
  // LE CAS D'ÉCOLE, et tout pratiquant le connaît : mollets DEBOUT = jumeaux (genou tendu),
  // mollets ASSIS = SOLÉAIRE (genou fléchi, les jumeaux sont relâchés). Mesuré avant de
  // toucher : « Élévations Mollets Debout » et « Élévations Mollets Assis » rendaient toutes
  // deux `calves:2` — deux exercices que personne ne confond, indistinguables pour l'app.
  // ⚠️ Le soléaire était DÉJÀ DESSINÉ (`back_soleus_*`), rangé avec les jumeaux.
  'soleus': {paths:['back_soleus_left','back_soleus_right'], label:'Soléaire'},
};
// Nom PRÉCIS de chaque tracé (ce que voit la personne quand elle tape un muscle).
const _MSC_LBL={
  'back_deltoid_posterior_left':'Deltoïde postérieur',
  'back_deltoid_posterior_right':'Deltoïde postérieur',
  'back_erector_spinae_left':'Érecteurs du rachis',
  'back_erector_spinae_right':'Érecteurs du rachis',
  'back_forearm_extensor_left':'Avant-bras — extenseurs',
  'back_forearm_extensor_right':'Avant-bras — extenseurs',
  'back_forearm_flexor_left':'Avant-bras — fléchisseurs',
  'back_forearm_flexor_right':'Avant-bras — fléchisseurs',
  'back_gastrocnemius_lateral_left':'Gastrocnémien latéral',
  'back_gastrocnemius_lateral_right':'Gastrocnémien latéral',
  'back_gastrocnemius_medial_left':'Gastrocnémien médial',
  'back_gastrocnemius_medial_right':'Gastrocnémien médial',
  'back_gluteus_maximus_left':'Grand fessier',
  'back_gluteus_maximus_right':'Grand fessier',
  'back_gluteus_medius_left':'Moyen fessier',
  'back_gluteus_medius_right':'Moyen fessier',
  'back_hamstring_lateral_left':'Ischio-jambiers — latéral',
  'back_hamstring_lateral_right':'Ischio-jambiers — latéral',
  'back_hamstring_medial_left':'Ischio-jambiers — médial',
  'back_hamstring_medial_right':'Ischio-jambiers — médial',
  'back_latissimus_dorsi_lower_left':'Grand dorsal — bas',
  'back_latissimus_dorsi_lower_right':'Grand dorsal — bas',
  'back_latissimus_dorsi_middle_left':'Grand dorsal — milieu',
  'back_latissimus_dorsi_middle_right':'Grand dorsal — milieu',
  'back_latissimus_dorsi_upper_left':'Grand dorsal — haut',
  'back_latissimus_dorsi_upper_right':'Grand dorsal — haut',
  'back_quadratus_lumborum_left':'Carré des lombes',
  'back_quadratus_lumborum_right':'Carré des lombes',
  'back_rhomboid_left':'Rhomboïdes',
  'back_rhomboid_right':'Rhomboïdes',
  'back_soleus_left':'Soléaire',
  'back_soleus_right':'Soléaire',
  'back_teres_major_left':'Grand rond',
  'back_teres_major_right':'Grand rond',
  'back_trapezius_lower_left':'Trapèze inférieur',
  'back_trapezius_lower_right':'Trapèze inférieur',
  'back_trapezius_middle_left':'Trapèze moyen',
  'back_trapezius_middle_right':'Trapèze moyen',
  'back_trapezius_upper_left':'Trapèze supérieur',
  'back_trapezius_upper_right':'Trapèze supérieur',
  'back_triceps_lateral_left':'Triceps — vaste latéral',
  'back_triceps_lateral_right':'Triceps — vaste latéral',
  'back_triceps_long_left':'Triceps — longue portion',
  'back_triceps_long_right':'Triceps — longue portion',
  'front_adductor_left':'Adducteurs',
  'front_adductor_right':'Adducteurs',
  'front_biceps_left':'Biceps brachial',
  'front_biceps_right':'Biceps brachial',
  'front_brachialis_left':'Brachial',
  'front_brachialis_right':'Brachial',
  'front_deltoid_anterior_left':'Deltoïde antérieur',
  'front_deltoid_anterior_right':'Deltoïde antérieur',
  'front_deltoid_lateral_left':'Deltoïde latéral',
  'front_deltoid_lateral_right':'Deltoïde latéral',
  'front_forearm_flexor_left':'Avant-bras — fléchisseurs',
  'front_forearm_flexor_right':'Avant-bras — fléchisseurs',
  'front_hip_flexor_left':'Fléchisseurs de hanche',
  'front_hip_flexor_right':'Fléchisseurs de hanche',
  'front_oblique_external_left':'Oblique externe',
  'front_oblique_external_right':'Oblique externe',
  'front_oblique_internal_left':'Oblique interne',
  'front_oblique_internal_right':'Oblique interne',
  'front_pectoralis_lower_left':'Pectoral inférieur',
  'front_pectoralis_lower_right':'Pectoral inférieur',
  'front_pectoralis_middle_left':'Pectoral moyen',
  'front_pectoralis_middle_right':'Pectoral moyen',
  'front_pectoralis_upper_left':'Pectoral supérieur',
  'front_pectoralis_upper_right':'Pectoral supérieur',
  'front_rectus_abdominis_lower_left':'Grand droit — bas',
  'front_rectus_abdominis_lower_right':'Grand droit — bas',
  'front_rectus_abdominis_middle_left':'Grand droit — milieu',
  'front_rectus_abdominis_middle_right':'Grand droit — milieu',
  'front_rectus_abdominis_upper_left':'Grand droit — haut',
  'front_rectus_abdominis_upper_right':'Grand droit — haut',
  'front_rectus_femoris_left':'Droit fémoral',
  'front_rectus_femoris_right':'Droit fémoral',
  'front_serratus_anterior_left':'Dentelé antérieur',
  'front_serratus_anterior_right':'Dentelé antérieur',
  'front_tibialis_anterior_left':'Tibial antérieur',
  'front_tibialis_anterior_right':'Tibial antérieur',
  'front_vastus_lateralis_left':'Vaste externe',
  'front_vastus_lateralis_right':'Vaste externe',
  'front_vastus_medialis_left':'Vaste interne',
  'front_vastus_medialis_right':'Vaste interne',
};
// ═══ LA FIGURINE — v2.1, livrée le 03/08/2026 ═══════════════════════════════════
// Le dessin passe de 18 zones nommées à **41 muscles**. Les adducteurs, le soléaire, le
// trapèze inférieur, la longue portion du triceps, les rhomboïdes, le grand rond, le
// pectoral en trois bandes et le quadriceps en trois faisceaux existent enfin comme
// tracés distincts. R31 : la finesse de la figurine est le PLAFOND de tout le reste.
//
// ⚠️ L'APPLICATION NE PILOTE ENCORE QUE 18 CODES. Plusieurs tracés partagent donc un même
// code et s'allument ensemble (les 3 pectoraux = `pec`). C'est voulu : le dessin a le droit
// de prendre de l'avance sur les données, l'inverse est impossible. Promouvoir un découpage
// en code distinct demande de rouvrir les fiches du catalogue concernées — un chantier par
// découpage, pas un réglage.
//
// Ce qui change POUR L'UTILISATEUR : la figurine est plus détaillée, et taper un muscle
// donne son vrai nom (« Pectoral supérieur ») au lieu du groupe (« Pectoraux »).
// ⚠️ Le ventre change d'aspect : l'ancien découpage haut/bas des abdos était en réalité
// médial/latéral (deux formes côte à côte, pas empilées).
const _FP=[
  ['','m 11.671635,6.3585449 -0.0482,-2.59085 4.20648,-2.46806 4.42769,2.95361 -0.0405,1.94408 0.24197,-3.34467 -2.03129,-2.31103 -2.84508,-0.51629 -2.20423,0.52915 -1.9363,2.63077 z'],
  ['','m 19.748825,6.7034949 0.0203,-2.20747 -3.96689,-2.7637 -3.74099,2.23559 -0.006,2.63528 -0.60741,0.0403 0.27408,1.82447 0.97635,0.33932 0.44244,2.18029 1.82222,2.06556 2.03518,-0.0607 1.79223,-1.94408 0.35957,-2.24066 0.97616,-0.33932 0.25159,-1.78416 z'],
  ['','m 13.304665,11.910505 1.64975,2.35202 0.74426,2.62159 -1.73486,-1.38354 -0.86649,-2.97104 z'],
  ['','m 18.385135,11.910505 -1.64975,2.35202 -0.74538,2.62234 1.73486,-1.38354 0.86649,-2.97104 z'],
  ['','m 21.404635,64.784375 0.1243,1.12295 -0.87118,1.08171 -0.29058,1.70599 -0.58116,0.24933 -0.49774,-2.57866 -0.33182,-0.91486 0.29058,-0.58247 z m -3.85853,0.0832 0.6224,1.74685 1.3273,2.57867 -0.33182,2.37095 -0.95423,-2.66209 -0.78738,-1.49734 z m 4.97811,-2.37039 -0.95423,5.11609 0.62241,-0.33295 0.49773,1.66381 z'],
  ['','m 10.284405,64.784375 -0.12448,1.12295 0.87118,1.08171 0.29058,1.70599 0.58116,0.24933 0.49774,-2.57866 0.33182,-0.91486 -0.29058,-0.58247 z m 3.85854,0.0832 -0.62241,1.74685 -1.32767,2.57867 0.33182,2.37095 0.95423,-2.66209 0.78832,-1.4964 z m -4.9786799,-2.37058 0.9542299,5.11609 -0.6223999,-0.33313 -0.49793,1.6638 z'],
  ['','m 17.255895,87.868445 0.1243,3.45228 0.28983,1.20638 h 0.87136 l 0.24897,-0.83181 0.29058,-0.0416 -0.0624,0.83181 1.09914,-0.33332 0.29058,-0.16629 1.24444,-0.27033 0.0416,-0.97748 -1.20319,-2.03743 -0.82974,-1.0399 -2.03294,-0.83181 z'],
  ['','m 14.433335,87.868265 -0.12448,3.45228 -0.29058,1.20637 h -0.87118 l -0.24877,-0.83181 -0.29059,-0.0416 0.0623,0.83181 -1.09934,-0.33333 -0.29058,-0.16629 -1.2448,-0.27033 -0.0412,-0.97747 1.2031899,-2.03781 0.82975,-1.04009 2.03294,-0.83181 z'],
  ['front_pectoralis_upper_left','m 20.337455,17.085495 1.72942,3.09103 1.890,0.94 -0.5,0.3 -6.8,-2.1 z'],
  ['front_pectoralis_middle_left','M 16.66,19.72 L 23.46,21.82 L 22.81,22.32 L 22.51,23.2 L 16.57,22.05 L 16.66,20.37 Z'],
  ['front_pectoralis_lower_left','M 16.57,22.05 L 22.51,23.2 L 21.904,24.958 L 19.804,25.823 L 16.459,24.168 Z'],
  ['front_pectoralis_upper_right','m 11.351215,17.085495 -1.7294199,3.09103 -1.890,0.94 0.5,0.3 6.8,-2.1 z'],
  ['front_pectoralis_middle_right','M 15.03,19.72 L 8.23,21.82 L 8.88,22.32 L 9.18,23.2 L 15.12,22.05 L 15.03,20.37 Z'],
  ['front_pectoralis_lower_right','M 15.12,22.05 L 9.18,23.2 L 9.786,24.958 L 11.886,25.823 L 15.231,24.168 Z'],
  ['front_deltoid_anterior_left','m 19.047795,13.248365 3.55748,1.97916 0.72653,-0.35074 z m -0.107,0.43288 -0.37119,1.73073 2.1846,0.53561 1.40116,-0.49436 z'],
  ['front_deltoid_lateral_left','m 22.922305,15.657195 0.75814,-0.41 2.40806,1.66799 1.17364,1.50707 0.62662,1.5626 -0.0464,3.70194 -1.3284,-1.72153 0.0407,-2.59376 -0.48842,-0.50049 c 0,0 -3.09778,-3.19058 -3.14371,-3.21401 z m -0.2409,0.10873 c -0.001,0.0525 3.32987,3.54733 3.32987,3.54733 l 0.10067,3.10396 -1.15426,-1.97782 -2.22547,-0.94804 -1.56576,-2.88481 z'],
  ['front_deltoid_anterior_right','m 12.624785,13.248365 -3.5574599,1.97916 -0.72653,-0.35074 z m 0.107,0.43288 0.37119,1.73073 -2.18459,0.53561 -1.4011499,-0.49436 z'],
  ['front_deltoid_lateral_right','m 8.7502951,15.657195 -0.75814,-0.41 -2.40806,1.66799 -1.17364,1.50707 -0.62662,1.56259 0.0464,3.70195 1.3284,-1.72153 -0.0407,-2.59376 0.48843,-0.5005 c 0,0 3.09777,-3.19057 3.1437,-3.214 z m 0.2409,0.10873 c 0.002,0.0525 -3.32987,3.54733 -3.32987,3.54733 l -0.10067,3.10396 1.15426,-1.97782 2.22547,-0.94804 1.5657499,-2.88481 z'],
  ['front_biceps_left','M 24.769,28.205 C 24.743,28.191 24.715,28.18 24.687,28.173 L 23.203,23.218 L 24.208,21.133 L 25.863,22.879 L 28.093,29.555 L 28.135,30.493 C 27.069,29.651 25.945,28.886 24.771,28.205 Z M 26.464,22.449 L 28.112,28.883 L 27.748,23.96 Z'],
  ['front_brachialis_left','M 27.622,30.815 L 27.283,32.52 L 25.464,29.976 L 24.801,28.707 Z'],
  ['front_biceps_right','M 6.921,28.205 C 6.947,28.191 6.975,28.18 7.003,28.173 L 8.487,23.218 L 7.482,21.133 L 5.827,22.879 L 3.597,29.555 L 3.555,30.493 C 4.621,29.651 5.745,28.886 6.919,28.205 Z M 5.226,22.449 L 3.578,28.883 L 3.942,23.96 Z'],
  ['front_brachialis_right','M 4.068,30.815 L 4.407,32.52 L 6.226,29.976 L 6.889,28.707 Z'],
  ['front_forearm_flexor_left','m 26.955425,32.969125 1.30083,10.28927 -1.10778,0.01 -1.89387,-7.99609 0.19174,-4.53719 z m 1.21978,-1.94971 -0.58729,2.58635 1.11876,9.15614 0.55849,-0.21663 0.2304,-6.77018 z'],
  ['front_forearm_flexor_right','m 4.5752651,32.969125 -1.30083,10.28927 1.10778,0.01 1.89387,-7.99609 -0.19174,-4.53719 z m -1.21978,-1.94971 0.58728,2.58635 -1.11875,9.15614 -0.55849,-0.21663 -0.2304,-6.77018 z'],
  ['front_rectus_abdominis_upper_left','M 16.674,35.158 L 18.858,34.083 L 21.455,33.343 L 21.613,35.176 L 22.11,36.094 L 16.674,38.158 Z'],
  ['front_rectus_abdominis_middle_left','M 16.674,38.158 L 22.11,36.094 L 22.899,37.55 L 21.656,39.267 L 16.428,41.251 Z'],
  ['front_rectus_abdominis_upper_right','M 15.016,35.158 L 12.832,34.083 L 10.235,33.343 L 10.077,35.176 L 9.58,36.094 L 15.016,38.158 Z'],
  ['front_rectus_abdominis_middle_right','M 15.016,38.158 L 9.58,36.094 L 8.791,37.55 L 10.034,39.267 L 15.262,41.251 Z'],
  ['front_rectus_abdominis_lower_left','M 16.428,41.251 L 21.656,39.267 L 20.919,40.286 L 19.105,41.113 L 16.052,44.919 Z'],
  ['front_rectus_abdominis_lower_right','M 15.262,41.251 L 10.034,39.267 L 10.771,40.286 L 12.585,41.113 L 15.638,44.919 Z'],
  ['front_oblique_external_left','M 18.791,29.025 l -0.0622,1.62387 -2.30308,-0.49961 -0.12448,-2.21722 z M 18.635,31.429 l 0.0311,1.99844 -2.20953,0.59391 -0.0311,-3.1227 z M 21.290,30.444 l -1.48383,1.03372 -0.20622,2.10905 1.64862,-1.32355 z'],
  ['front_oblique_internal_left','M 18.9,31.1 L 19.55,31.6 L 19.4,33.55 L 18.75,33.35 Z'],
  ['front_oblique_external_right','M 12.897,29.025 l 0.0623,1.62387 2.30327,-0.49961 0.12448,-2.21703 z M 13.053,31.430 l -0.0309,1.99844 2.20973,0.59353 0.0311,-3.1227 z M 10.398,30.445 l 1.48384,1.0339 0.20622,2.10905 -1.64975,-1.32355 z'],
  ['front_oblique_internal_right','M 12.79,31.1 L 12.14,31.6 L 12.29,33.55 L 12.94,33.35 Z'],
  ['front_serratus_anterior_left','M 19.289,26.152 l -3.11202,-1.40604 0.0937,2.27965 2.80119,1.43603 z M 21.224,27.820 l -1.29355,0.7212 0.14997,-1.70898 z M 20.171,26.183 l 2.47968,-1.03241 -0.9336,2.52093 z M 21.702,27.921 l -1.69005,1.03372 -0.28871,2.0678 1.64975,-1.07533 z'],
  ['front_serratus_anterior_right','m 12.399365,26.152365 3.11202,-1.40603 -0.0937,2.27965 -2.80138,1.4364 z m -1.93508,1.6685 1.29355,0.72139 -0.14997,-1.70899 z m 1.05303,-1.637 -2.4793099,-1.03259 0.93361,2.52148 z m -1.5316399,1.73729 1.6900499,1.03372 0.28871,2.06743 -1.64881,-1.07515 z'],
  ['front_hip_flexor_left','m 17.284025,45.040455 -0.0221,-0.0281 0.14867,-0.37926 3.10171,-3.40449 0.23246,-0.0825 -2.05843,5.3199 z m 1.17263,2.01795 -1.27706,3.29948 -0.42631,-4.04843 0.25197,-0.64303 z'],
  ['front_hip_flexor_right','m 14.404465,45.040075 0.0221,-0.0277 -0.14866,-0.37945 -3.10172,-3.40449 -0.23283,-0.0825 2.05918,5.32009 z m -1.17263,2.01833 1.27705,3.29948 0.42631,-4.04862 -0.25196,-0.64303 z'],
  ['front_adductor_left','m 22.063225,39.369605 v 4.21363 l -2.94574,5.82511 -1.86027,5.78349 0.19365,-4.0072 z m -3.24944,13.42596 -0.0649,0.15467 -1.21294,2.90207 0.78325,7.18803 1.23619,-0.66122 -1.0714,-6.69272 z'],
  ['front_adductor_right','m 9.6258251,39.369415 v 4.21363 l 2.9451699,5.8253 1.86028,5.78349 -0.19366,-4.0072 z m 3.2488699,13.42559 0.0647,0.15485 1.21294,2.90207 -0.78307,7.18803 -1.23618,-0.66102 1.0714,-6.69273 z'],
  ['front_vastus_lateralis_left','M 22.837,38.791 L 22.683,42.798 L 24.001,50.729 L 24.62,44.326 Z M 23.419,50.399 L 23.264,55.15 L 20.861,61.76 L 21.597,63.66 L 23.961,55.315 Z'],
  ['front_rectus_femoris_left','M 22.45,43.914 L 19.698,49.986 L 19.187,54.0 L 22.775,54.0 L 22.914,47.549 Z'],
  ['front_vastus_medialis_left','M 19.187,54.0 L 19.078,54.861 L 20.24,61.718 L 22.759,54.737 L 22.775,54.0 Z'],
  ['front_vastus_lateralis_right','M 8.853,38.791 L 9.007,42.798 L 7.689,50.729 L 7.07,44.326 Z M 8.271,50.399 L 8.426,55.15 L 10.829,61.76 L 10.093,63.66 L 7.729,55.315 Z'],
  ['front_rectus_femoris_right','M 9.24,43.914 L 11.992,49.986 L 12.503,54.0 L 8.915,54.0 L 8.776,47.549 Z'],
  ['front_vastus_medialis_right','M 12.503,54.0 L 12.612,54.861 L 11.45,61.718 L 8.931,54.737 L 8.915,54.0 Z'],
  ['front_tibialis_anterior_left','m 18.251375,70.441125 0.29058,0.91486 0.6224,3.8681 0.0829,5.15733 -0.87136,5.03304 0.0412,-6.44714 -0.91242,-2.57848 -0.12561,-2.82837 z m 1.9915,2.32915 -0.20753,7.73637 -1.65949,6.23904 1.80478,-0.853 3.00816,-10.83583 -1.03727,-6.82095 z'],
  ['front_tibialis_anterior_right','m 13.437675,70.440945 -0.29058,0.91486 -0.62241,3.86828 -0.0829,5.15733 0.87174,5.03304 -0.0418,-6.44714 0.91298,-2.57848 0.1243,-2.82837 z m -1.99151,2.32914 0.20735,7.73637 1.65968,6.23904 -1.80497,-0.85299 -3.0079799,-10.83584 1.03728,-6.82095 z'],
];
const _BP=[
  ['','m 48.157455,6.3585449 0.44208,-0.14964 0.16111,0.16427 1.48163,4.04751 2.32401,1.45118 2.39971,-1.52387 0.97577,-3.68969 0.52752,-0.55908 0.23367,0.0981 0.24198,-3.34467 -2.03129,-2.31103 -2.84509,-0.51629 -2.20422,0.52915 -1.93631,2.63077 z'],
  ['','m 52.369695,12.105075 -2.35767,-1.55045 -1.47119,-3.95143 -0.60741,0.0403 0.27409,1.82447 0.97635,0.33932 0.7613,2.21572 0.33017,1.06849 0.0895,2.14894 1.16448,0.008 0.10563,-0.70833 0.54716,-0.0606 z m 1.01793,1.47595 0.23768,0.64982 1.38107,-0.004 0.01,-2.38784 0.25971,-0.79061 0.57215,-2.1698 0.76359,-0.41018 0.25158,-1.78416 -0.62859,0.0193 -1.08488,3.89981 -2.39725,1.46684 0.2768,1.48507 z'],
  ['','m 51.733705,14.788555 0.53876,25.33066 0.48967,-0.0297 0.65658,-25.3387 -0.28147,-0.84188 -1.25059,-0.00049 z'],
  ['','m 51.176145,64.073985 -1.20605,3.01461 0.70738,0.26558 0.89754,3.51771 -0.55801,-4.01191 z m -5.08496,-3.15003 0.63355,1.8609 0.16813,2.03261 0.61314,1.93117 -0.90585,-0.0851 -0.28534,2.15982 z'],
  ['','m 54.019305,64.073985 1.20605,3.01461 -0.70737,0.26558 -0.89755,3.51771 0.55802,-4.01191 z m 5.08496,-3.15003 -0.63355,1.8609 -0.16813,2.03261 -0.61313,1.93117 0.90584,-0.0851 0.28534,2.15982 z'],
  ['','M 50.933115,88.340995 l 0.85194,1.3581 0.37189,0.79238 -0.15588,1.21774 -0.76984,0.74446 -1.51185,0.12543 -1.1299,-0.29192 -0.24225,-0.95894 0.80765,-1.30405 -0.22562,-0.85987 0.29679,-0.84153 -0.0194,-1.81524 1.53568,-0.54817 z'],
  ['','M 54.262335,88.340995 l -0.85194,1.3581 -0.37189,0.79238 0.15589,1.21774 0.76983,0.74446 1.51186,0.12543 1.12989,-0.29192 0.24225,-0.95894 -0.80765,-1.30405 0.22563,-0.85987 -0.29679,-0.84153 0.0194,-1.81524 -1.53568,-0.54817 z'],
  ['back_trapezius_upper_left','M 49.625,14.629 L 49.688,12.005 L 48.974,13.157 L 44.594,14.654 L 45.945,16.925 L 51.222,16.925 L 51.183,14.550 Z'],
  ['back_trapezius_middle_left','M 47.097,17.075 L 49.694,21.465 L 51.303,21.925 L 51.224,17.075 Z'],
  ['back_rhomboid_left','M 45.6,17.668 L 48.6,22.577 L 49.694,21.465 L 47.097,17.1 Z'],
  ['back_trapezius_lower_left','M 49.009,22.075 L 49.572,23.022 L 51.403,28.104 L 51.305,22.075 Z'],
  ['back_trapezius_upper_right','M 55.439,14.729 L 55.376,12.104 L 56.090,13.256 L 60.470,14.754 L 59.179,16.925 L 53.844,16.925 L 53.881,14.649 Z'],
  ['back_trapezius_middle_right','M 57.968,17.075 L 55.371,21.465 L 53.762,21.925 L 53.841,17.075 Z'],
  ['back_rhomboid_right','M 59.465,17.668 L 56.465,22.577 L 55.371,21.465 L 57.968,17.1 Z'],
  ['back_trapezius_lower_right','M 56.114,22.075 L 55.492,23.121 L 53.661,28.203 L 53.761,22.075 Z'],
  ['back_latissimus_dorsi_upper_left','M 44.144,15.285 L 39.888,20.286 L 39.426,22.749 L 41.263,21.510 L 44.025,20.355 L 45.663,23.400 L 49.103,23.400 Z M 43.506,16.035 L 44.953,17.266 L 43.25,19.267 L 41.803,18.036 Z'],
  ['back_teres_major_left','M 43.506,16.035 L 44.953,17.266 L 43.25,19.267 L 41.803,18.036 Z'],
  ['back_latissimus_dorsi_middle_left','M 45.771,23.600 L 45.872,23.789 L 47.009,29.286 L 47.023,30.400 L 51.080,30.400 L 51.053,28.314 L 49.185,23.600 Z'],
  ['back_latissimus_dorsi_lower_left','M 47.026,30.600 L 47.086,35.145 L 51.156,36.255 L 51.082,30.600 Z'],
  ['back_latissimus_dorsi_upper_right','M 60.921,15.384 L 65.176,20.385 L 65.290,22.849 L 63.801,21.609 L 61.039,20.454 L 59.455,23.400 L 56.022,23.400 Z M 61.559,16.035 L 60.112,17.266 L 61.815,19.267 L 63.262,18.036 Z'],
  ['back_teres_major_right','M 61.559,16.035 L 60.112,17.266 L 61.815,19.267 L 63.262,18.036 Z'],
  ['back_latissimus_dorsi_middle_right','M 59.347,23.600 L 59.192,23.888 L 58.055,29.385 L 58.042,30.400 L 53.986,30.400 L 54.012,28.413 L 55.918,23.600 Z'],
  ['back_latissimus_dorsi_lower_right','M 58.039,30.600 L 57.979,35.245 L 53.908,36.354 L 53.983,30.600 Z'],
  ['back_deltoid_posterior_left','M 42.201,16.586 L 40.626,18.152 L 39.736,20.156 L 43.992,15.155 Z'],
  ['back_deltoid_posterior_right','M 62.863,16.686 L 64.438,18.251 L 65.328,20.255 L 61.073,15.254 Z'],
  ['back_triceps_long_left','M 43.593,21.039 L 44.920,23.967 L 43.615,25.653 L 43.186,27.069 L 39.209,29.802 Z'],
  ['back_triceps_lateral_left','M 43.459,20.972 L 39.075,29.735 L 38.871,25.461 L 39.407,23.674 L 41.242,21.927 Z'],
  ['back_triceps_long_right','M 61.376,21.213 L 60.056,24.145 L 61.330,26.199 L 61.657,27.251 L 65.780,29.966 Z'],
  ['back_triceps_lateral_right','M 61.510,21.146 L 65.914,29.899 L 66.108,25.624 L 65.568,23.839 L 63.729,22.096 Z'],
  ['back_forearm_flexor_left','M 40.775,29.006 L 42.870,27.644 L 42.187,29.635 L 42.603,34.383 L 40.799,42.081 L 39.814,42.253 Z'],
  ['back_forearm_extensor_left','M 39.665,42.242 L 38.305,41.501 L 37.998,34.491 L 38.635,31.429 L 39.245,30.209 L 40.625,28.994 Z'],
  ['back_forearm_flexor_right','M 65.204,42.420 L 63.925,29.007 L 61.764,27.798 L 62.786,29.733 L 62.397,34.555 L 64.219,42.248 Z'],
  ['back_forearm_extensor_right','M 64.075,28.993 L 65.353,42.405 L 66.712,41.663 L 67.002,34.653 L 66.358,31.591 L 65.745,30.373 Z'],
  ['back_erector_spinae_left','M 52.100,37.310 L 49.537,36.465 L 50.244,40.788 L 52.200,42.030 L 52.200,40.270 L 52.150,40.280 Z'],
  ['back_quadratus_lumborum_left','M 49.389,36.490 L 46.240,35.460 L 44.720,39.420 L 50.096,40.812 Z'],
  ['back_erector_spinae_right','M 52.800,42.030 L 52.800,40.270 L 52.850,40.260 L 52.900,37.290 L 55.289,36.625 L 54.805,40.801 Z'],
  ['back_quadratus_lumborum_right','M 55.439,36.643 L 55.980,36.470 L 58.320,35.720 L 59.660,39.450 L 54.955,40.819 Z'],
  ['back_gluteus_medius_left','M 50.191,41.481 L 44.740,39.690 L 43.830,41.580 L 43.431,44.301 Z'],
  ['back_gluteus_maximus_left','M 50.249,41.619 L 43.489,44.439 L 44.410,50.520 L 47.180,51.030 L 51.620,49.090 L 52.200,49.480 L 52.200,42.880 Z'],
  ['back_gluteus_medius_right','M 55.274,41.079 L 61.354,45.519 L 60.640,42.150 L 59.740,39.860 Z'],
  ['back_gluteus_maximus_right','M 55.186,41.201 L 52.800,42.880 L 52.800,49.480 L 53.570,49.090 L 57.680,50.760 L 60.500,50.600 L 61.266,45.641 Z'],
  ['back_hamstring_medial_left','M 49.550,50.504 L 51.751,49.461 L 52.389,49.692 L 52.424,51.499 L 52.499,56.145 L 50.521,62.188 L 50.997,63.602 L 49.569,66.897 L 48.755,66.754 Z'],
  ['back_hamstring_lateral_left','M 49.400,50.496 L 48.605,66.746 L 47.803,66.596 L 47.302,64.480 L 47.133,62.723 L 44.712,54.565 L 44.369,50.918 L 47.200,51.500 Z'],
  ['back_hamstring_medial_right','M 57.425,51.196 L 56.565,66.806 L 55.759,66.965 L 54.331,63.670 L 54.807,62.256 L 52.829,56.213 L 52.904,51.567 L 52.956,49.769 L 53.520,49.498 Z'],
  ['back_hamstring_lateral_right','M 57.575,51.204 L 60.625,50.950 L 60.616,54.633 L 58.195,62.791 L 58.026,64.547 L 57.525,66.663 L 56.715,66.814 Z'],
  ['back_gastrocnemius_medial_left','M 50.568,67.512 L 51.669,72.509 L 51.379,75.532 L 51.292,76.825 L 48.983,76.825 Z'],
  ['back_gastrocnemius_lateral_left','M 50.218,67.512 L 48.633,76.825 L 46.283,76.825 L 45.533,74.263 L 46.783,67.088 Z'],
  ['back_soleus_left','M 46.386,77.175 L 51.269,77.175 L 50.701,85.598 L 49.037,86.233 Z'],
  ['back_gastrocnemius_medial_right','M 54.628,67.512 L 53.526,72.509 L 53.816,75.532 L 53.903,76.825 L 56.213,76.825 Z'],
  ['back_gastrocnemius_lateral_right','M 54.978,67.512 L 56.563,76.825 L 58.912,76.825 L 59.662,74.263 L 58.412,67.088 Z'],
  ['back_soleus_right','M 53.927,77.175 L 58.810,77.175 L 56.158,86.233 L 54.495,85.598 Z'],
];
const _DEAD_=[
  ['','M 13,2.5 C 11.5,2.5 10,3.8 10,5.5 C 10,7.5 11.5,9 13,9.5 C 14,9.8 14.5,10.5 14.8,11 L 18.2,11 C 18.5,10.5 19,9.8 20,9.5 C 21.5,9 23,7.5 23,5.5 C 23,3.8 21.5,2.5 20,2.5 C 19.3,2.5 18.7,3 18.2,3.5 C 17.6,3.1 16.5,2.5 13,2.5 Z'],
  ['','M 14.5,11.5 L 18.5,11.5 L 18.5,14.5 L 14.5,14.5 Z'],
  ['','M 12,14.5 Q 9.5,16 8,20 Q 7,24 7.5,30 L 8.5,37 L 10.5,41 L 11.5,37.5 L 10,31 L 9.5,24 Q 9.5,18.5 12,16 Z'],
  ['','M 21,14.5 Q 23.5,16 25,20 Q 26,24 25.5,30 L 24.5,37 L 22.5,41 L 21.5,37.5 L 23,31 L 23.5,24 Q 23.5,18.5 21,16 Z'],
  ['','M 12.5,62 L 11.5,73 L 11,83 L 12,89 L 15,90 L 15.5,83 L 15,73 L 14.5,62 Z'],
  ['','M 20.5,62 L 21.5,73 L 22,83 L 21,89 L 18,90 L 17.5,83 L 18,73 L 18.5,62 Z'],
  ['','M 12,89 L 10,92.5 L 9.5,93.5 L 14,93.5 L 15.5,91 L 15,89 Z'],
  ['','M 21,89 L 23,92.5 L 23.5,93.5 L 19,93.5 L 17.5,91 L 18,89 Z'],
  ['chest-upper-left', 'M 16.5,15.5 L 21.5,16.5 Q 24,18.5 24,22 Q 22,25.5 19,26 L 16.5,26 Z'],
  ['chest-upper-right','M 16.5,15.5 L 11.5,16.5 Q 9,18.5 9,22 Q 11,25.5 14,26 L 16.5,26 Z'],
  ['chest-lower-left', 'M 16.5,26 L 19,26 Q 22,25.5 24,22 L 24,27 Q 22,30 19,30.5 L 16.5,30 Z'],
  ['chest-lower-right','M 16.5,26 L 14,26 Q 11,25.5 9,22 L 9,27 Q 11,30 14,30.5 L 16.5,30 Z'],
  ['shoulder-front-left', 'M 20,14.5 L 23,16 L 24,20 L 21.5,20.5 L 20.5,17 Z'],
  ['shoulder-front-right','M 13,14.5 L 10,16 L 9,20 L 11.5,20.5 L 12.5,17 Z'],
  ['shoulder-side-left',  'M 23,16 L 25,18 L 26,22 L 24.5,22 L 24,19 Z'],
  ['shoulder-side-right', 'M 10,16 L 8,18 L 7,22 L 8.5,22 L 9,19 Z'],
  ['biceps-left', 'M 21.5,20.5 L 25,22 L 26,28.5 L 24,30 L 22.5,24.5 Z'],
  ['biceps-right','M 11.5,20.5 L 8,22 L 7,28.5 L 9,30 L 10.5,24.5 Z'],
  ['forearm-left', 'M 24,30 L 26,29.5 L 27,37 L 25,39.5 L 24,33 Z'],
  ['forearm-right','M 9,30 L 7,29.5 L 6,37 L 8,39.5 L 9,33 Z'],
  ['abs-upper-left', 'M 16.5,17 L 21.5,18 L 22,25.5 L 16.5,26 Z'],
  ['abs-upper-right','M 16.5,17 L 11.5,18 L 11,25.5 L 16.5,26 Z'],
  ['abs-lower-left', 'M 16.5,30 L 19.5,30.5 Q 22,31 22.5,31 L 22.5,36 L 16.5,36 Z'],
  ['abs-lower-right','M 16.5,30 L 13.5,30.5 Q 11,31 10.5,31 L 10.5,36 L 16.5,36 Z'],
  ['obliques-left',          'M 22,18 L 24.5,20.5 L 24,31 L 22,30 Z'],
  ['obliques-right',         'M 11,18 L 8.5,20.5 L 9,31 L 11,30 Z'],
  ['serratus-anterior-left', 'M 22,24 L 24.5,25 L 24.5,30 L 22,29 Z'],
  ['serratus-anterior-right','M 11,24 L 8.5,25 L 8.5,30 L 11,29 Z'],
  ['hip-flexor-left', 'M 16.5,36 L 23.5,36 Q 26,39.5 25,43 L 18.5,44 Z'],
  ['hip-flexor-right','M 16.5,36 L 9.5,36 Q 7,39.5 8,43 L 14.5,44 Z'],
  ['adductors-left',  'M 18.5,44 L 25,45 L 24.5,56 L 18.5,57 Z'],
  ['adductors-right', 'M 14.5,44 L 8,45 L 8.5,56 L 14.5,57 Z'],
  ['quads-left', 'M 18.5,57 L 24.5,56 L 24,63.5 L 21.5,65 L 19,62 Z'],
  ['quads-right','M 14.5,57 L 8.5,56 L 9,63.5 L 11.5,65 L 14,62 Z'],
  ['tibialis-anterior-left', 'M 20,64.5 L 23.5,65 L 23,77 L 21,80 L 20,72 Z'],
];
// ── Zones muscles féminins — image female-body.png (1325×1187, 3 vues)
// viewBox "0 0 200 269" : chaque vue = 100 unités. f=avant x0-100, b=arrière x0-100 (shift +100 en SVG)
const _MG_F_SHAPES={
  pec:          {f:`<ellipse cx="36" cy="68" rx="12" ry="10"/><ellipse cx="64" cy="68" rx="12" ry="10"/>`},
  'front-delt': {f:`<ellipse cx="21" cy="54" rx="8" ry="8"/><ellipse cx="79" cy="54" rx="8" ry="8"/>`},
  'side-delt':  {f:`<ellipse cx="16" cy="64" rx="7" ry="9"/><ellipse cx="84" cy="64" rx="7" ry="9"/>`},
  biceps:       {f:`<rect x="11" y="60" width="9" height="24" rx="4"/><rect x="80" y="60" width="9" height="24" rx="4"/>`},
  forearms:     {f:`<rect x="9"  y="86" width="9" height="26" rx="4"/><rect x="82" y="86" width="9" height="26" rx="4"/>`},
  abs:          {f:`<rect x="38" y="80" width="24" height="36" rx="5"/>`},
  obliques:     {f:`<rect x="26" y="78" width="12" height="38" rx="5"/><rect x="62" y="78" width="12" height="38" rx="5"/>`},
  'hip-flexors':{f:`<ellipse cx="37" cy="122" rx="12" ry="9"/><ellipse cx="63" cy="122" rx="12" ry="9"/>`},
  quads:        {f:`<rect x="29" y="132" width="18" height="65" rx="6"/><rect x="53" y="132" width="18" height="65" rx="6"/>`},
  tibialis:     {f:`<rect x="31" y="210" width="11" height="34" rx="4"/><rect x="58" y="210" width="11" height="34" rx="4"/>`},
  calves:       {f:`<rect x="30" y="210" width="12" height="34" rx="4"/><rect x="58" y="210" width="12" height="34" rx="4"/>`,
                 b:`<rect x="30" y="210" width="12" height="34" rx="4"/><rect x="58" y="210" width="12" height="34" rx="4"/>`},
  traps:        {b:`<ellipse cx="50" cy="58" rx="19" ry="10"/>`},
  'rear-delt':  {b:`<ellipse cx="22" cy="52" rx="8" ry="8"/><ellipse cx="78" cy="52" rx="8" ry="8"/>`},
  triceps:      {b:`<rect x="11" y="58" width="9" height="22" rx="4"/><rect x="80" y="58" width="9" height="22" rx="4"/>`},
  lats:         {b:`<ellipse cx="28" cy="92" rx="12" ry="18"/><ellipse cx="72" cy="92" rx="12" ry="18"/>`},
  'lower-back': {b:`<ellipse cx="50" cy="110" rx="15" ry="9"/>`},
  glutes:       {b:`<ellipse cx="36" cy="132" rx="18" ry="14"/><ellipse cx="64" cy="132" rx="18" ry="14"/>`},
  hamstrings:   {b:`<rect x="30" y="145" width="17" height="60" rx="6"/><rect x="53" y="145" width="17" height="60" rx="6"/>`},
};
function _mscSVG_F({sc,ind}){
  const isLight=document.getElementById('root')?.classList.contains('light-mode');
  let hlF='',hlB='';
  Object.entries(_MG_F_SHAPES).forEach(([g,s])=>{
    const v=sc[g]||0,isI=ind[g]&&!v;
    let c=null,op='0.42';
    if(v>=2){c='#FF2D55';op='0.50';}else if(v>=1){c='#FF9500';op='0.42';}else if(isI){c='#8FB4D8';op='0.32';}
    if(!c)return;
    if(s.f)hlF+=`<g fill="${c}" opacity="${op}">${s.f}</g>`;
    if(s.b)hlB+=`<g fill="${c}" opacity="${op}">${s.b}</g>`;
  });
  // <img> tag pour que filter:invert fonctionne sur iOS/WebKit (SVG <image> ne supporte pas CSS filter)
  // width:150% + overflow:hidden = montre 2/3 de l'image (avant+arrière, cache profil)
  // padding-bottom:134.5% = ratio 1187/(1325*2/3) pour hauteur responsive
  const imgF=isLight?'':'filter:invert(1)';
  return `<div style="position:relative;overflow:hidden;padding-bottom:134.5%;width:100%">
    <img src="female-body.png" style="position:absolute;top:0;left:0;width:150%;height:auto;${imgF}"/>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 269" style="position:absolute;top:0;left:0;width:100%;height:100%">
      ${hlF}<g transform="translate(100,0)">${hlB}</g>
      <text x="50" y="267" text-anchor="middle" font-size="7" fill="#888" font-family="system-ui,sans-serif">VUE AVANT</text>
      <text x="150" y="267" text-anchor="middle" font-size="7" fill="#888" font-family="system-ui,sans-serif">VUE ARRIÈRE</text>
    </svg>
  </div>`;
}
// Normalise un nom d'exercice : retire les accents + minuscules
// → « Développé Incliné » == « developpe incline » == « Developpe incline »
const _naz=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* 🧍 LES MUSCLES COCHÉS D'UN EXERCICE PERSO, ET LES MUSCLES ÉCRITS — UN SEUL ENDROIT (mission Séance de Michel du
   24/10/2026, F05). `_musclesCoches` : les muscles que la personne a cochés pour SON exercice perso (son choix explicite),
   ou `null` s'il n'en a aucun. `_musclesEcrits` : ces muscles cochés d'abord, puis la fiche du catalogue (`exMuscles`, nom
   résolu). Rien n'est deviné ici : les règles sur le nom (`_MEX`) restent l'affaire de `_mscScores`, pour ce qu'on ne
   connaît pas. Avant, la figurine passait les règles du NOM avant le choix de la personne — mesuré le 23/10 : un perso
   « Curl Maison Zorglub » coché quadriceps s'affichait biceps sur la figurine pendant que Progrès comptait des quadriceps.
   ⛔ Un perso sans muscle coché n'a pas de fiche : on retombe sur la suite (catalogue, puis règles). */
function _musclesCoches(nom){
  const cex=(typeof S!=='undefined'&&S.customExercises||[]).find(e=>e&&e.n===nom);
  const m=cex&&cex.muscles;
  return (m&&((m.p&&m.p.length)||(m.s&&m.s.length))) ? {p:m.p||[], s:m.s||[]} : null;
}
function _musclesEcrits(nom){
  return _musclesCoches(nom) || ((typeof exMuscles==='function')
    ? exMuscles((typeof exNomCatalogue==='function')?exNomCatalogue(nom):nom) : null);
}
function _mscScores(exs){
  const sc={},ind={};
  (exs||[]).forEach(ex=>{
    if(!(ex.sets||[]).some(s=>s.done))return;
    let matched=false;
    // ── LA DONNÉE ÉCRITE PASSE AVANT LES RÈGLES (02/08/2026) ──────────────────────────
    // Si l'exercice a ses muscles ÉCRITS dans `EX_MUSCLES`, on les prend et on s'arrête là.
    // Les règles ne sont même pas consultées : il n'y a donc plus d'ordre à se tromper, plus
    // de règle à masquer, plus de fragilité — pas parce qu'on les a corrigés, parce qu'ils
    // n'ont plus lieu d'être. Les règles restent pour ce qu'on ne connaît pas (exercices
    // créés par l'utilisateur, noms arrivés par import).
    // ⚠️ LE NOM EST RÉSOLU AVANT DE CHERCHER LA FICHE (24/08/2026, ft-v997). Sans ça, un nom
    // ABRÉGÉ (« Hip Thrust Barre » au lieu de « Hip Thrust Barre (Poussée de Hanche) ») rate la
    // DONNÉE ÉCRITE et retombe deux lignes plus bas sur les règles, qui DEVINENT — c'est-à-dire
    // exactement l'inverse de ce que ce bloc annonce. Mesuré : **55 des 77** abréviations
    // rendaient des muscles différents, et « Inclinaison Lombaire » n'en rendait AUCUN.
    // ⭐ L'exemple qui coûte : « Rowing Poitrine Appuyée » abrégé RECRÉDITAIT le bas du dos,
    // que la fiche du 02/08 avait retiré exprès (poitrine appuyée = colonne non chargée).
    // ⛔ Les deux lignes suivantes gardent le nom D'ORIGINE, exprès : les règles `_MEX` et les
    // exercices perso travaillent sur ce que la personne a écrit, pas sur le catalogue.
    const _ecrit=(typeof exMuscles==='function')
      ?exMuscles((typeof exNomCatalogue==='function')?exNomCatalogue(ex.name):ex.name):null;
    if(_ecrit){
      (_ecrit.p||[]).forEach(m=>{sc[m]=(sc[m]||0)+2;});
      (_ecrit.s||[]).forEach(m=>{sc[m]=(sc[m]||0)+1;});
      return;
    }
    const _nm=_naz(ex.name);
    for(const r of _MEX){if(r.re.test(_nm)){r.p.forEach(m=>{sc[m]=(sc[m]||0)+2;});r.s.forEach(m=>{sc[m]=(sc[m]||0)+1;});(r.i||[]).forEach(m=>{ind[m]=true;});matched=true;break;}}
    if(!matched){
      const cex=(S.customExercises||[]).find(e=>e.n===ex.name);
      if(cex&&cex.muscles){
        (cex.muscles.p||[]).forEach(m=>{sc[m]=(sc[m]||0)+2;});
        (cex.muscles.s||[]).forEach(m=>{sc[m]=(sc[m]||0)+1;});
      }
    }
  });
  return {sc,ind};
}
/* 🧍 CE QUE LES DESSINS ET LES LISTES MONTRENT (mission Séance de Michel du 24/10/2026, F04 · F05) — les muscles de
   `_mscScores`, avec deux corrections d'AFFICHAGE et sans rien changer au calcul des calories :
   · F05 — un exercice perso dont la personne a coché les muscles montre SES muscles (avant, les règles du nom passaient
     d'abord : un perso « Croisé Poulie » coché mollets montrait des pectoraux) ;
   · F04 — `prim` : les muscles MOTEURS, primaires dans au moins un exercice. Le score additionne (+2 primaire, +1
     secondaire) et un secondaire de DEUX exercices atteignait 2 : il passait pour un moteur (mesuré le 23/10 : triceps listé
     « Primaires », 8 zones rouges au lieu de 6). Le score lui-même ne change pas.
   ⛔⛔ `_mscScores` reste le moteur des CALORIES et il est GELÉ (`getExerciseMET` le lit ; docs/CHANTIER-NUTRITION-SEANCE.md
   §8.3) : il garde son ordre (fiche, règles du nom, puis muscles cochés). Étendre F05 aux calories change la dépense de
   certains persos — mesuré le 24/10 : de −6 à +4 kcal sur une séance d'une heure, 0 écart sur les 322 exercices du
   catalogue — et c'est une décision de Michel, à part (docs/SEANCE-CHIFFRES-2026-10-24.md). Rien n'est recopié : un
   exercice sans muscles cochés passe par `_mscScores` lui-même, et un exercice SEUL y vaut 2 sur ses moteurs. */
function _mscScoresVus(exs){
  const sc={},ind={},prim={};
  (exs||[]).forEach(ex=>{
    if(!ex||!(ex.sets||[]).some(s=>s.done))return;
    const c=_musclesCoches(ex.name);
    if(c){
      (c.p||[]).forEach(m=>{sc[m]=(sc[m]||0)+2;prim[m]=true;});
      (c.s||[]).forEach(m=>{sc[m]=(sc[m]||0)+1;});
      return;
    }
    const o=_mscScores([ex]);
    Object.keys(o.sc).forEach(m=>{ sc[m]=(sc[m]||0)+o.sc[m]; if(o.sc[m]>=2) prim[m]=true; });
    Object.keys(o.ind||{}).forEach(m=>{ ind[m]=true; });
  });
  return {sc,ind,prim};
}
/* Niveau d'un muscle pour les dessins et les listes (F04) : 2 = moteur, 1 = sollicité (secondaire, même plusieurs fois),
   0 = rien. ⛔ Sans `prim` (un objet construit à la main), l'ancienne lecture du score s'applique, à l'identique. */
function _mscNiveau(o, g){
  const v=((o&&o.sc)||{})[g]||0;
  if(o&&o.prim) return o.prim[g]?2:(v>=1?1:0);
  return v>=2?2:(v>=1?1:0);
}
/* 📊 LE VOLUME PAR GROUPE MUSCULAIRE ET PAR SEMAINE (28/08/2026, ft-v1045)
   Dernier morceau du relais de session-A : *« rien n'additionne les séries × muscle × semaine »*.

   ⛔⛔ POURQUOI C'ÉTAIT UN TROU, ET C'EST **R8** DANS SA FORME LA PLUS PURE.
   `DISC_CADRE.volume` dit *« 10 à 20 séries de travail par groupe musculaire et par semaine »*, et
   Milo le reçoit depuis toujours — mais **rien ne lui disait combien la personne en avait fait**.
   *Une consigne qui NOMME une source absente du contexte*, exactement comme le RIR avant ft-v1038.

   ⛔ RIEN DE NEUF N'EST INVENTÉ (R2 / R31). `_MG` porte déjà les ~22 **groupes** (pec, lats, quads,
   hamstrings…) — c'est le bon niveau, celui du frame, pas les 41 faisceaux du dessin. Et
   `exMuscles()` porte la donnée ÉCRITE (primaire / secondaire), relue à la main début août. Une
   2ᵉ façon de classer un exercice divergerait de la figurine, du calendrier et des calories.

   ⛔⛔ ON CRÉDITE LE MUSCLE **PRIMAIRE**, ET RIEN D'AUTRE — et c'est un choix, pas une facilité.
   Compter aussi le secondaire donnerait 4 séries de triceps pour un développé couché : le total
   exploserait et ne voudrait plus rien dire. Et une pondération fractionnaire (« ½ série pour le
   secondaire ») serait une **fausse précision** : aucune mesure ne la fonde ici (**R29**). Le
   choix est donc écrit à l'écran, pas seulement dans le code.

   ⛔ ÉCHAUFFEMENTS EXCLUS, SÉRIES NON FAITES EXCLUES. Le cadre dit « séries de TRAVAIL » ; une
   série cochée `É` n'en est pas une, et une série jamais validée n'a pas eu lieu. Même filtre que
   `_intensiteDefauts` (R2).

   ⛔ FENÊTRE GLISSANTE, ET ELLE SE NOMME. Une semaine *calendaire* remettrait le compteur à zéro
   le lundi : un mardi, tout le monde afficherait 2 séries et croirait avoir régressé. Et sans
   nommer la fenêtre, deux chiffres calculés sur des périodes différentes se contredisent à
   l'écran sans que rien ne le dise — le défaut de **ft-v1027**.

   ⭐⭐ LA FENÊTRE EST PASSÉE DE 7 À 14 JOURS LE 30/08/2026 (ft-v1057), SUR UNE MESURE DE MICHEL.
   Sa capture : *« c'est super mais ça ne serait pas mieux sur 2 semaines ? »* — et elle porte sa
   propre preuve. La carte du dessus dit **3,4 séances/semaine** sur 78 jours ; celle-ci en
   comptait **2**. *Les deux cartes parlaient du même bonhomme et n'en donnaient pas la même
   image* — non pas parce qu'un chiffre était faux, mais parce que **7 jours est un échantillon
   trop court pour un entraînement**. Une semaine chargée et une semaine creuse alternent
   normalement ; la fenêtre courte transformait ce va-et-vient en information.

   ⛔⛔ MAIS LES CHIFFRES BRUTS NE SONT PAS DOUBLÉS — et c'est TOUT l'arbitrage de cette version.
   `DISC_CADRE.volume` dit *« 10 à 20 séries par groupe musculaire ET PAR SEMAINE »*. Afficher 24
   sur 14 jours produirait un nombre **faux et crédible** en face d'un repère hebdomadaire : la
   personne (et Milo) le liraient comme un excès. 👉 **L'ÉCHANTILLON s'élargit, l'UNITÉ reste la
   semaine.** On divise par le nombre de semaines de la fenêtre — c'est la seule opération qui
   rende le nombre plus robuste SANS le rendre incomparable.
   ⚠️ Le prix est écrit, pas caché : une semaine à zéro **se noie** dans la moyenne. C'est pour ça
   que le nombre de séances reste affiché à côté — il dit ce que la moyenne ne dit pas.

   ⚠️ CE QUE CE COMPTEUR NE FAIT PAS, ET C'EST DÉLIBÉRÉ : il **ne juge pas**. Voir
   `_volumeSemaineHtml` (setup.js) pour la raison — un mercredi, tout le monde est sous son cadre. */
const VOL_FENETRE_JOURS = 14;          // ⛔ un seul propriétaire de la fenêtre PAR DÉFAUT — celle de Milo
/* 🗂️ PROGRES-SEANCES-01 (décision de Michel, 14/10/2026) — LA PÉRIODE DEVIENT UN PARAMÈTRE, PAS UNE COPIE.
   L'écran Progrès propose 14 jours | 28 jours (28 par défaut) ; Milo, lui, garde EXACTEMENT ce qu'il
   recevait (14 jours) : `_ctxVolumeMuscles` appelle toujours `_volumeParMuscle()` sans période.
   ⛔ Un seul moteur de calcul (R2) : on ne recopie pas cette fonction pour 28 jours, on lui passe la
   période. La moyenne reste « par semaine » : total / 2 sur 14 jours, total / 4 sur 28 jours.
   ⛔ Seules les périodes décidées sont acceptées ; toute autre valeur retombe sur la fenêtre par défaut. */
const VOL_PERIODES_JOURS = [14, 28];
function _volumeParMuscle(refTs, jours){
  /* ⚠️ `series` = séries de travail RATTACHÉES à au moins un muscle. Ce n'est PAS la somme de
     `liste` : un squat crédite quadriceps ET fessiers, donc la somme des lignes est plus grande.
     Deux chiffres qui se contredisent à l'écran, c'est le défaut de ft-v1027 — on ne les affiche
     jamais l'un à côté de l'autre, et le nom le dit. */
  /* ⚠️ `series` et `nonRattachees` restent des TOTAUX BRUTS sur la fenêtre : ce sont des comptes
     de contrôle (« combien de séries n'ont pu créditer personne »), pas des grandeurs à comparer
     au cadre. Seules les lignes de `liste` portent la moyenne hebdomadaire — et c'est le nom du
     champ qui le dit (`parSem`), pour qu'on ne puisse pas les confondre en les relisant. */
  const J=(VOL_PERIODES_JOURS.indexOf(jours)>=0)?jours:VOL_FENETRE_JOURS;
  const out={jours:J, semaines:J/7,
             series:0, nonRattachees:0, seances:0, liste:[], depuis:'', jusqu:''};
  try{
    const auj=(typeof today==='function')?today(refTs):null;
    if(!auj) return out;
    const fin=new Date(auj+'T12:00:00');
    const deb=new Date(fin.getTime()-(J-1)*864e5);                   // aujourd'hui compris
    const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
    out.depuis=iso(deb); out.jusqu=auj;
    const cnt={};
    _seancesTrain().forEach(s=>{   // 🚶 sans les activités (`_estAutre`) : « N séances sur la période » ne compte que des séances
      if(!s||!s.date||s.date<out.depuis||s.date>auj) return;
      out.seances++;
      (s.exs||s.exercises||[]).forEach(ex=>{
        if(!ex||!ex.name) return;
        /* ⛔ Séries de TRAVAIL réellement faites — cf. ci-dessus. ↪️ F03 (mission Séance du 24/10/2026) : les anciennes
           séries « W » (l'échauffement d'avant le tag É) sont exclues comme partout ailleurs (`_workVol`,
           `_serieFaitFoiPourPR`) — mesuré : 3 séries de pectoraux au lieu de 2, et Milo lisait 1,5 série/semaine au lieu de 1. */
        const n=(ex.sets||[]).filter(st=>st&&st.done&&st.type!=='É'&&st.type!=='W').length;
        if(!n) return;
        /* ⭐ LE NOM EST RÉSOLU AVANT DE CHERCHER LA FICHE — sans ça, un nom abrégé rate la
           donnée écrite et le muscle n'est pas crédité, EN SILENCE (la leçon de ft-v997). */
        /* ↪️ F05 (24/10/2026) : la même source écrite que la figurine (`_musclesEcrits` : les muscles cochés d'un perso
           d'abord, puis la fiche du catalogue) — sans les règles du nom, comme avant. */
        const fiche=_musclesEcrits(ex.name);
        const prim=(fiche&&fiche.p&&fiche.p.length)?fiche.p:null;
        /* ⛔⛔ ON NE DEVINE PAS — MAIS ON NE SE TAIT PAS NON PLUS (R29).
           Un nom qui ne résout pas (« Traction », « Presse à Cuisses » : des PRÉFIXES de plusieurs
           exercices du catalogue) ou un exercice perso sans muscles cochés ne peut créditer
           personne. Les ignorer en silence produirait un total **plus petit que la réalité, et
           présenté comme un fait** — quelqu'un qui recompte à la main trouverait autre chose et
           croirait à un bug. On les compte donc à part, et l'écran comme Milo le disent. */
        if(!prim||!prim.length){ out.nonRattachees+=n; return; }
        prim.forEach(m=>{ cnt[m]=(cnt[m]||0)+n; });
        out.series+=n;
      });
    });
    /* ⭐ LA MOYENNE HEBDOMADAIRE EST ARRONDIE AU DEMI, PAS AU DIXIÈME (R29 — fausse précision).
       « 4,5 séries/semaine » se lit ; « 4,3 » laisserait croire qu'on mesure au dixième de série
       alors qu'une série est un ENTIER qu'on a divisé par 2. ⛔ Et on trie sur la valeur BRUTE :
       trier sur l'arrondi mettrait deux muscles à égalité alors qu'ils ne le sont pas. */
    out.liste=Object.keys(cnt)
      .filter(m=>typeof _MG!=='undefined'&&_MG[m])       // ⛔ aucun code hors vocabulaire
      .map(m=>({code:m, label:_MG[m].label,
                series:cnt[m],                            // brut sur la fenêtre (contrôle)
                parSem:Math.round((cnt[m]/out.semaines)*2)/2}))
      .sort((a,b)=>b.series-a.series||a.label.localeCompare(b.label));
  }catch(e){ /* jamais bloquant : c'est une information, pas une fonctionnalité */ }
  return out;
}

/* 🎽 LE CADRE DIT-IL QUELQUE CHOSE SUR CE VOLUME-LÀ ? — et la réponse est NON pour 3 disciplines
   sur 5. C'est mesuré, phrase par phrase, pas supposé :
     · `muscu`         → « 10 à 20 séries de travail PAR GROUPE MUSCULAIRE ET PAR SEMAINE » ✅
     · `bodybuilding`  → « 12 à 22 séries … PAR GROUPE MUSCULAIRE ET PAR SEMAINE » ✅
     · `powerbuilding` → « 2 à 4 séries lourdes puis 8 à 14 d'accessoires PAR SÉANCE »   ⛔ autre chose
     · `powerlifting`  → « 3 à 6 séries de travail PAR MOUVEMENT »                        ⛔ autre chose
     · `haltero`       → « beaucoup de séries très courtes … »                            ⛔ rien de chiffrable
   ⛔ On ne compare donc QUE là où le cadre parle de la même grandeur. Rapprocher « 10-20 par
   muscle et par semaine » d'un cadre qui compte « par séance » produirait un chiffre faux et
   crédible — le pire des deux mondes (R29). */
function _cadreVolumeSemaine(disc){
  try{
    const c=(typeof DISC_CADRE!=='undefined')?DISC_CADRE[disc||'muscu']:null;
    if(!c||!c.volume) return null;
    const t=String(c.volume);
    if(!/par\s+groupe\s+musculaire/i.test(t)||!/par\s+semaine/i.test(t)) return null;
    const m=t.match(/(\d+)\s*(?:à|-|–)\s*(\d+)\s*séries/i);
    if(!m) return null;                                  // ⛔ rien de chiffrable → on se tait
    return {bas:+m[1], haut:+m[2], txt:m[1]+' à '+m[2]};
  }catch(e){ return null; }
}

function showMuscleName(label,evt){
  evt&&evt.stopPropagation();
  const el=document.getElementById('mm-clicked-label');
  if(!el)return;
  el.textContent=label;el.style.display='block';
  clearTimeout(el._t);el._t=setTimeout(()=>{el.style.display='none';},2500);
}
function _mscSVG(o){
  const sc=(o&&o.sc)||{}, ind=(o&&o.ind)||{};   // F04 : l'objet entier est gardé (son `prim` dit qui est moteur)
  const defs=`<defs>
    <linearGradient id="g-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E8A888"/><stop offset="100%" stop-color="#B86848"/></linearGradient>
    <linearGradient id="g-base" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#C87868"/><stop offset="100%" stop-color="#7A3828"/></linearGradient>
    <linearGradient id="g-prim" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FF6868"/><stop offset="100%" stop-color="#C00020"/></linearGradient>
    <linearGradient id="g-sec"  x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFB040"/><stop offset="100%" stop-color="#C05500"/></linearGradient>
    <linearGradient id="g-ind"  x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9DBBD6"/><stop offset="100%" stop-color="#6E8CA8"/></linearGradient>
    <filter id="f-sh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="0.5" stdDeviation="0.8" flood-color="rgba(0,0,0,0.55)"/></filter>
  </defs>`;
  const ps={};
  Object.entries(_MG).forEach(([g,d])=>{
    const v=sc[g]||0;const isI=ind[g]&&!v;const nv=_mscNiveau(o,g);   // F04 : moteur ≠ sollicité
    let gid,sk,filt='';
    if(nv>=2){gid='g-prim';sk='#880010';filt=' filter="url(#f-sh)"';}
    else if(nv>=1){gid='g-sec';sk='#884400';filt=' filter="url(#f-sh)"';}
    else if(isI){gid='g-ind';sk='#5B7C9E';filt=' opacity="0.5"';}
    else{gid='g-base';sk='#5A2818';}
    d.paths.forEach(id=>{ps[id]={gid,sk,filt,label:(typeof _MSC_LBL!=='undefined'&&_MSC_LBL[id])||d.label};});
  });
  const pt=([id,d])=>{
    if(!id)return `<path d="${d}" fill="url(#g-skin)" stroke="#9A5838" stroke-width="0.15" stroke-linejoin="round"/>`;
    const p=ps[id]||{gid:'g-base',sk:'#5A2818',filt:'',label:''};
    const click=p.label?` onclick="showMuscleName('${p.label}',event)" style="cursor:pointer"`:'';
    return `<path id="${id}" d="${d}" fill="url(#${p.gid})" stroke="${p.sk}" stroke-width="0.22" stroke-linejoin="round"${p.filt}${click}/>`;
  };
  return `<svg viewBox="-1 0 72 96" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block" stroke-linecap="round">${defs}${_FP.map(pt).join('')}${_BP.map(pt).join('')}<text x="17" y="94.5" text-anchor="middle" font-size="2.2" fill="#999" font-family="system-ui,sans-serif">VUE AVANT</text><text x="52" y="94.5" text-anchor="middle" font-size="2.2" fill="#999" font-family="system-ui,sans-serif">VUE ARRIÈRE</text></svg>`;
}
/* ─── FIGURINE VERSION PAPIER (13/08/2026) ────────────────────────────────────────────
   Idée venue d'une maquette externe, et c'est une bonne idée : la figurine est la marque
   de fabrique du produit (R31), elle dit d'un coup d'œil ce que le jour travaille — ce
   qu'aucune liste d'exercices ne fait aussi vite.
   ⚠️ MAIS ON NE PEUT PAS RÉUTILISER _mscSVGmini TEL QUEL, pour deux raisons :
   ① elle ne dessine que la VUE AVANT (`_FP`) — un jour « soulevé de terre » serait donc
      une figurine entièrement grise, c'est-à-dire un mensonge ;
   ② ses couleurs (#FF5555 primaire, #FF9500 secondaire) ont presque la MÊME luminance :
      86 et 88 sur 255 une fois converties en gris. Sur une imprimante noir et blanc —
      et beaucoup le sont — les deux teintes deviennent indiscernables.
   D'où une palette choisie sur la LUMINANCE, pas sur la teinte : rouge FT ≈ 87 · or FT
   ≈ 141 · non sollicité ≈ 225. Trois niveaux nettement séparés, qui restent lisibles en
   couleur ET en gris. C'est la même règle que les fonds : la couleur AJOUTE, elle ne
   porte jamais l'information toute seule. */
const _MSC_PRINT_COL={
  prim:['#D91843','#8E0F2C'],   // gris ≈ 87  — muscle principal
  sec :['#CC8800','#8A5C00'],   // gris ≈ 141 — muscle secondaire
  ind :['#C6C8D2','#8A8D99'],   // sollicité indirectement
  off :['#E8E8ED','#A8A8B4'],   // non sollicité — le trait garde la silhouette lisible
  skin:['#F4F4F7','#B0B0BC']
};
function _mscSVGprint(o){
  const sc=(o&&o.sc)||{}, ind=(o&&o.ind)||{}, pd={};
  Object.entries(_MG).forEach(([g,d])=>{
    const v=sc[g]||0, isI=ind[g]&&!v, nv=_mscNiveau(o,g);   // F04 : moteur ≠ sollicité
    const c=nv>=2?_MSC_PRINT_COL.prim:nv>=1?_MSC_PRINT_COL.sec:isI?_MSC_PRINT_COL.ind:_MSC_PRINT_COL.off;
    d.paths.forEach(id=>{pd[id]=c;});
  });
  const pt=([id,d])=>{
    const c=id?(pd[id]||_MSC_PRINT_COL.off):_MSC_PRINT_COL.skin;
    return '<path d="'+d+'" fill="'+c[0]+'" stroke="'+c[1]+'" stroke-width="'+(id?'0.3':'0.22')+'" stroke-linejoin="round"/>';
  };
  return '<svg viewBox="-1 0 72 94" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round">'+
         _FP.map(pt).join('')+_BP.map(pt).join('')+'</svg>';
}
/* Les muscles dominants d'un jour, en clair — sert la ligne « Travaille : … ».
   ⚠️ Rend une chaîne VIDE quand rien n'est reconnu, jamais un libellé inventé (R29) :
   un exercice créé à la main peut n'avoir aucun muscle renseigné, et annoncer un focus
   faux serait pire que de ne rien annoncer. */
function _mscFocus(o,max){
  const sc=(o&&o.sc)||{};
  return Object.keys(sc).filter(g=>_mscNiveau(o,g)>=2&&_MG[g])   // F04 : les MOTEURS, pas les sollicités cumulés
    .sort((a,b)=>sc[b]-sc[a]).slice(0,max||3)
    .map(g=>_MG[g].label).join(' · ');
}
/* Les exercices d'un jour de PROGRAMME ne sont pas « faits » : `_mscScores` exige un
   `sets[].done`. On lui présente donc le jour comme s'il était réalisé — c'est exactement
   ce que fait déjà la vignette du sélecteur d'exercices (log.js ~5710), on ne réinvente
   pas une 2ᵉ façon de calculer les muscles (R2/R13). */
function _mscScoresPlan(exs){
  return _mscScoresVus((exs||[]).map(e=>({name:e.name,sets:[{done:true}]})));
}

// ─── Figurine « douleur » : réutilise la vraie figurine anatomique (_mscSVG) pour
//     SÉLECTIONNER une zone qui fait mal. Tape un muscle → il devient rouge. (retour Michel, ft-v565)
const _GRP2PAIN={pec:'pectoraux','front-delt':'epaule','side-delt':'epaule','rear-delt':'epaule',traps:'trapeze',abs:'abdos',obliques:'abdos',serratus:'abdos',biceps:'biceps',triceps:'triceps',forearms:'avantbras','forearm-ext':'avantbras',lats:'dorsaux','hip-flexors':'hanche','adductors':'adducteur',quads:'cuisse',tibialis:'mollet','lower-back':'lombaires',glutes:'fessier',hamstrings:'ischio',calves:'mollet',soleus:'mollet'};
function _painFig(painSet){
  painSet=painSet||new Set();
  const p2z={};
  Object.entries(_MG).forEach(([g,d])=>{const z=_GRP2PAIN[g];if(z)d.paths.forEach(id=>{p2z[id]=z;});});
  // ⚠️ L'EXCEPTION MANUELLE A DISPARU (20/08/2026). Elle disait « les adducteurs sont dans le
  // groupe hip-flexors → on les sépare » : c'était un rattrapage à la main, pour un seul
  // usage, d'un manque connu depuis le 02/08. Les adducteurs sont maintenant un GROUPE, donc
  // `_GRP2PAIN` s'en charge tout seul — une information, un seul propriétaire (R2).
  const defs=`<defs>
    <linearGradient id="pg-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E8A888"/><stop offset="100%" stop-color="#B86848"/></linearGradient>
    <linearGradient id="pg-base" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#C87868"/><stop offset="100%" stop-color="#7A3828"/></linearGradient>
    <linearGradient id="pg-pain" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FF6868"/><stop offset="100%" stop-color="#C00020"/></linearGradient>
    <filter id="pg-sh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="0.4" stdDeviation="0.7" flood-color="rgba(255,45,85,0.65)"/></filter>
  </defs>`;
  const pt=([id,d])=>{
    if(!id)return `<path d="${d}" fill="url(#pg-skin)" stroke="#9A5838" stroke-width="0.15" stroke-linejoin="round"/>`;
    const z=p2z[id];const on=z&&painSet.has(z);
    const fill=on?'url(#pg-pain)':'url(#pg-base)';
    const sk=on?'#880010':'#5A2818';
    const filt=on?' filter="url(#pg-sh)"':'';
    const click=z?` onclick="toggleDayPain('${z}')" style="cursor:pointer"`:'';
    return `<path id="pn-${id}" d="${d}" fill="${fill}" stroke="${sk}" stroke-width="0.22" stroke-linejoin="round"${filt}${click}/>`;
  };
  return `<svg viewBox="-1 0 72 96" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block" stroke-linecap="round">${defs}${_FP.map(pt).join('')}${_BP.map(pt).join('')}<text x="17" y="94.5" text-anchor="middle" font-size="2.4" fill="var(--t3)" font-family="system-ui,sans-serif">VUE AVANT</text><text x="52" y="94.5" text-anchor="middle" font-size="2.4" fill="var(--t3)" font-family="system-ui,sans-serif">VUE ARRIÈRE</text></svg>`;
}
let _mmCb=null;
function showMuscleMap(exs,cb){
  const _o=_mscScoresVus(exs), {sc,ind}=_o;
  document.getElementById('mm-svg').innerHTML=_mscSVG(_o);
  /* F04 (24/10/2026) : « Primaires » = les muscles MOTEURS ; un muscle seulement secondaire reste « Secondaires », avec le
     nombre d'exercices qui le sollicitent quand il y en a plusieurs (« Triceps ×2 ») — il n'est plus promu primaire. */
  const pri=Object.entries(_MG).filter(([g])=>_mscNiveau(_o,g)>=2).map(([,d])=>d.label);
  const sec=Object.entries(_MG).filter(([g])=>_mscNiveau(_o,g)===1).map(([g,d])=>d.label+((sc[g]||0)>=2?' ×'+sc[g]:''));
  const indir=Object.entries(_MG).filter(([g])=>ind[g]&&!(sc[g]>=1)).map(([,d])=>d.label);
  const li=document.getElementById('mm-list');
  li.innerHTML=(pri.length?`<div><span style="color:#FF2D55;font-weight:600">● Primaires : </span>${pri.join(', ')}</div>`:'')+
               (sec.length?`<div style="margin-top:3px"><span style="color:#FF9500;font-weight:600">● Secondaires : </span>${sec.join(', ')}</div>`:'')+
               (indir.length?`<div style="margin-top:3px"><span style="color:#8FB4D8;font-weight:600">● Indirects : </span>${indir.join(', ')}</div>`:'');
  _mmCb=cb||null;
  // Flux (cb) → bouton d'action « Continuer → ». Standalone → pas de bouton : on ferme par la poignée (glisser) ou en tapant à l'extérieur (reco UX GPT).
  const mmBtn=document.getElementById('mm-btn');if(mmBtn){mmBtn.textContent=cb?'Continuer →':'Fermer';mmBtn.style.display=cb?'':'none';}
  document.getElementById('ov-mm').classList.add('open');
  _makeSheetDraggable(document.getElementById('mm-handle'),closeMuscleMap);
}
function closeMuscleMap(){
  document.getElementById('ov-mm').classList.remove('open');
  if(_mmCb){_mmCb();_mmCb=null;}
}
// Rend une feuille (bottom-sheet) glissable par sa poignée : suit le doigt, glisse vers le bas pour fermer (reco UX GPT). Réutilisable sur n'importe quel overlay ayant une .modal-handle. Idempotent.
function _makeSheetDraggable(handleEl,closeFn){
  if(!handleEl||handleEl._sheetBound)return;
  const sheet=handleEl.closest('.modal');if(!sheet)return;
  handleEl._sheetBound=true;
  let startY=0,dy=0,drag=false;
  const start=y=>{startY=y;dy=0;drag=true;sheet.style.transition='none';};
  const move=(y,ev)=>{if(!drag)return;dy=Math.max(0,y-startY);sheet.style.transform='translateY('+dy+'px)';sheet.style.opacity=String(Math.max(.45,1-dy/650));if(ev&&ev.cancelable)ev.preventDefault();};
  const end=()=>{if(!drag)return;drag=false;
    sheet.style.transition='transform .26s cubic-bezier(.32,.72,0,1),opacity .26s';
    if(dy>90){ // franchi le seuil → on ferme (glissement vers le bas)
      sheet.style.transform='translateY(110%)';sheet.style.opacity='0';
      setTimeout(()=>{if(closeFn)closeFn();sheet.style.transition='';sheet.style.transform='';sheet.style.opacity='';},230);
    }else{ // pas assez → retour en place
      sheet.style.transform='translateY(0)';sheet.style.opacity='1';
      setTimeout(()=>{sheet.style.transition='';sheet.style.transform='';sheet.style.opacity='';},270);
    }};
  handleEl.addEventListener('touchstart',e=>start(e.touches[0].clientY),{passive:true});
  handleEl.addEventListener('touchmove',e=>move(e.touches[0].clientY,e),{passive:false});
  handleEl.addEventListener('touchend',end);
  handleEl.addEventListener('touchcancel',end);
  handleEl.addEventListener('mousedown',e=>{start(e.clientY);const mm=ev=>move(ev.clientY,ev);const mu=()=>{end();document.removeEventListener('mousemove',mm);document.removeEventListener('mouseup',mu);};document.addEventListener('mousemove',mm);document.addEventListener('mouseup',mu);e.preventDefault();});
}
// Branche la poignée glissable sur les overlays de CONTENU sûrs (poignée déjà présente).
// ⚠️ Exclus volontairement : confirmations, inscription, murs premium, formulaires, imports, sélecteur d'exos → besoin d'un choix/geste explicite, pas d'un glissé.
function _initSheetHandles(){
  const map=[['ov-milo-knows','closeMiloKnows'],['mod-share','closeShareModal'],['ov-type-help','closeTypeHelp'],['ov-reco-why','closeRecoWhy']];
  map.forEach(([id,fn])=>{
    const el=document.querySelector('#'+id+' .modal-handle');
    if(el)_makeSheetDraggable(el,()=>{try{if(typeof window[fn]==='function')window[fn]();}catch(e){}});
  });
}

// Volume de travail : exclut É (échauffement) et W (legacy)
//
// ⚠️ UNILATÉRAL — le volume est DOUBLÉ (11/08/2026). On ne saisit que 3 séries alors que
// 6 sont réellement faites (3 à gauche, 3 à droite) : le tonnage saisi vaut donc la MOITIÉ
// du travail produit. C'est le TYPE de l'exercice qui porte l'information, pas la saisie.
//
// ⚠️⚠️ ET ÇA NE S'APPLIQUE QU'AUX SÉANCES ENREGISTRÉES APRÈS LA BASCULE (`uniConv`).
// Avant, la charge d'un unilatéral était notée EN TOTAL (le Curl Haltères de Michel est à
// 60 kg = 2 × 30). Doubler ce volume-là le rendrait QUADRUPLE de la vérité. Michel a dit
// « laisse pour l'instant » sur la correction de l'historique : on ne réécrit donc rien,
// et on ne recalcule pas non plus en douce ce qui a été noté sous l'ancienne convention.
// Une courbe qui change toute seule dans le passé est pire qu'une courbe imparfaite.
// → Le jour où on décidera de corriger l'historique, ce sera une migration explicite qui
//   pose `uniConv:1` sur les séances reprises, pas un changement de cette fonction.
//
// 🧮 D-092 (Michel, 19/10/2026) — `avecEchauffements` : le volume TOTAL de « Ta séance jusqu'ici » compte AUSSI les paliers
// d'échauffement. Une seule règle de volume (R2) : même filtre, même convention unilatérale, seul le tri des paliers change.
// ⛔ Sans ce 2ᵉ argument rien ne bouge : la séance enregistrée (`sess.volume`), Progrès, l'Accueil et les résumés de la
// semaine gardent le volume de TRAVAIL.
/* ×2 pour un exercice unilatéral d'une séance notée sous la convention unilatérale (`uniConv`), ×1 sinon. Un seul
   propriétaire : le volume d'une séance et chaque ligne de l'export le lisent ici (mission Séance du 24/10/2026). */
function _facteurUni(sess, nom){
  return (sess&&sess.uniConv&&typeof estUnilateral==='function'&&estUnilateral(nom))?2:1;
}
/* ⚖️ D-164 (arbitrage VALIDÉ par Michel, 16/11/2026) — UN LEST RÉELLEMENT AJOUTÉ PARTICIPE AU TONNAGE, SELON LA CONVENTION EXISTANTE (kilos × répétitions × facteur unilatéral) : 3 répétitions avec 10 kg de lest = 30 kg de volume.
   `_chargeTonnage` est le SEUL propriétaire de « combien de kilos cette série pèse dans le volume » (R2) — le volume de la séance (`_workVol`) et celui de la carte de l'exercice le lisent ici :
   · des KILOS (`kg`) → ces kilos ; un LEST (`pdc` > 0) → le montant du lest ; · « PDC » seul (0) ET une ASSISTANCE (`pdc` < 0) → 0 : ⛔ AUCUNE règle de tonnage pour l'assistance n'est inventée (décision en attente), et le poids de corps n'est JAMAIS
     ajouté (il change, une série passée ne se recalcule pas) ; · inconnue / zéro / « à vide » → 0, comme avant.
   ⛔ Rien d'autre ne bouge : les records / 1RM (`_serieFaitFoiPourPR` lit `kg`), les calories (le moteur lit ses propres champs), les séances SANS PDC (le même nombre qu'avant, à l'octet) ; le volume ENREGISTRÉ d'une séance passée n'est pas réécrit. */
function _chargeTonnage(s){ const n=_pdcDe(s); return n!==null?(n>0?n:0):(+s.kg||0); }
function _workVol(sess, avecEchauffements){
  let v=0;
  (sess.exs||sess.exercises||[]).forEach(ex=>{
    const k=_facteurUni(sess, ex.name);
    (ex.sets||[]).forEach(s=>{
      const c=_chargeTonnage(s);
      if(s.done&&(avecEchauffements||(s.type!=='É'&&s.type!=='W'))&&c>0&&(s.reps||0)>0)v+=c*s.reps*k;
    });
  });
  return v;
}
/* 🏋️ LE RECORD DE LEST — DÉRIVÉ des séances terminées (aucune donnée de plus, R17) et DISTINCT des charges ordinaires (`S.prs`), du PDC seul et de l'assistance (D-164, arbitrage de Michel : « des records spécifiques au lest »).
   Le meilleur lest d'un exercice = la plus lourde série de TRAVAIL faite avec un lest (`pdc` > 0), à répétitions égales celle qui en a le plus. ⛔ Aucun record d'assistance (aucune règle inventée) ; ⛔ jamais mêlé à `S.prs` ; ⛔ jamais converti en kilos.
   Même identité d'exercice que les records (`_memeExercice` : les alias comptent). `sansSess` : une séance à écarter (celle qu'on vient de finir, pour savoir si elle bat l'ancien). */
function _meilleurLest(exs){
  let best=null;
  (exs||[]).forEach(s=>{ const n=_pdcDe(s); if(!s||!s.done||!(n>0)||!(+s.reps>0)||s.type==='É'||s.type==='W')return;
    if(!best||n>best.lest||(n===best.lest&&+s.reps>best.reps))best={lest:n,reps:+s.reps}; });
  return best;
}
function _recordLest(nom, sansSess){
  const meme=_memeExercice(nom); let best=null;
  _seancesTrain().forEach(s=>{ if(!s||s===sansSess)return;
    (s.exs||s.exercises||[]).forEach(ex=>{ if(!ex||!meme(ex.name))return; const b=_meilleurLest(ex.sets);
      if(b&&(!best||b.lest>best.lest||(b.lest===best.lest&&b.reps>best.reps)))best=Object.assign({date:s.date},b); }); });
  return best;
}
/* Les exercices d'une séance dont le lest BAT le record d'avant (un 1ᵉʳ lest n'est pas un record : une référence, comme `premiere` pour `S.prs`). */
function _lestRecordsBattus(sess){
  const out=[];
  (sess&&(sess.exs||sess.exercises)||[]).forEach(ex=>{ if(!ex||!ex.name)return; const b=_meilleurLest(ex.sets), old=b?_recordLest(ex.name,sess):null;
    if(b&&old&&(b.lest>old.lest||(b.lest===old.lest&&b.reps>old.reps)))out.push({nom:ex.name,lest:b.lest,reps:b.reps}); });
  return out;
}

/* 🧮 LE VOLUME DE TRAVAIL D'UNE SÉANCE ENREGISTRÉE, TEL QUE TOUS LES ÉCRANS LE MONTRENT (mission Séance de Michel du
   24/10/2026 : F01 · F02 · F25 · Q5). ⛔ UNE SEULE RÈGLE, `_workVol` ci-dessus, celle de la fin de séance, avec la
   convention de la séance elle-même (`uniConv` : charge notée par côté, volume ×2 pour un exercice unilatéral ; une
   séance d'avant le 11/08 garde la sienne). Le calendrier, la tendance, la carte de l'historique, le détail, le tableau de
   bord et Milo la lisaient chacun à leur façon — mesuré le 23/10 : la même séance valait 1 100 kg enregistrés, 800 au
   calendrier, et 300 après une simple édition.
   ⭐ ON LIT LES SÉRIES, PAS LA COPIE RANGÉE : `sess.volume` n'est qu'une copie, et le défaut F02 l'a réduite de moitié sur
   des séances unilatérales éditées depuis le 11/08. Lire les séries montre le bon chiffre SANS réécrire la séance (Q5) :
   elle ne change que si la personne l'enregistre elle-même.
   ⛔ Repli sur la copie rangée seulement quand les séries ne donnent rien (anciennes séances sans série validée) : le même
   repli que le résumé de la semaine (`_workVol(s)||s.volume`, app.js) depuis toujours. */
function _volTravail(sess){
  if(!sess) return 0;
  const w=_workVol(sess);
  return Math.round(w>0 ? w : (+sess.volume||+sess.vol||0));
}

/* 🔥 LES CALORIES D'UNE SÉANCE, CARDIO COMPRIS — UN SEUL ENDROIT (mission Séance du 24/10/2026). La fin de séance et la
   modification d'une séance passée faisaient le même calcul chacune de leur côté (moteur + cardio d'avant + cardio
   d'après) : deux écritures d'une même règle finissent par diverger (R2). ⛔ Le moteur n'est pas touché : il est
   seulement APPELÉ (moteur calorique gelé, consigne de Michel). */
function _calDataSeance(sess){
  const calData=calcSessionCalories(sess);
  /* 🔥 Les calories RETENUES des blocs cardio (`kcalBloc`, app.js) : la valeur saisie remplace l'estimation, jamais ne s'y ajoute. Sur un bloc sans valeur
     figée ni saisie, c'est exactement l'ancien `calcCardioKcal` : même total qu'avant, à l'octet. */
  const kA=kcalBloc(sess.cardioAvant||null), kB=kcalBloc(sess.cardio||null);
  const cardioKcal=kA.retenue+kB.retenue;
  /* ⛔ 0 est une VALEUR (D-ACT-2) : un cardio saisi à 0 kcal sur une séance de musculation range quand même sa part (`calData.cardio` = 0, un nombre). Rangée « absente », le bilan de la semaine et du mois
     la lisait comme « ancienne séance dont la part de cardio n'est pas séparable » (`_agregatPeriode`) : un texte inexact, aucun chiffre faux (écart relevé le 08/11/2026). Seul un bloc qui porte une valeur
     saisie (`remplacee`) entre dans l'exception : un bloc sans valeur saisie garde l'ancien comportement à l'octet. */
  if(cardioKcal||kA.remplacee||kB.remplacee){calData.total+=cardioKcal;calData.cardio=cardioKcal;}
  /* 🔥 Un CARDIO SEUL dont les blocs portent des calories figées ou saisies (le nouveau mécanisme) VAUT LA SOMME DE SES BLOCS RETENUS : le forfait
     d'échauffement du moteur (≈ 24 kcal, mesuré — il n'appartient à aucune activité de la personne) n'y est pas ajouté. Sans cela, l'éditeur dirait
     « estimation 338 kcal » pendant que la carte dit 362, et une valeur de montre de 330 donnerait 354. Un enregistrement ANCIEN (blocs sans valeur figée)
     garde son total d'origine, forfait compris : c'est une valeur historique. Décision D-ACT-4 de `docs/AUTRE-ACTIVITE-CALORIES.md`, à confirmer. */
  if(!(sess.exs||sess.exercises||[]).length && _kcalAvecSaisie(sess)) calData.total=cardioKcal;
  return calData;
}

let _finishing=false;
/* 🏅 UN SEUL PROPRIÉTAIRE DE « CETTE SÉRIE PEUT-ELLE FAIRE UN RECORD ? » (01/09/2026).
   La règle était écrite ici, en fin de séance, et nulle part ailleurs. Le jour où un 2ᵉ endroit
   a eu besoin de la même question — le recalcul des records depuis l'historique — la recopier
   aurait garanti qu'elles divergent un jour (R2). Elle ne bouge PAS d'un caractère : séries
   faites, avec charge et répétitions, hors échauffement (É) et hors W. */
function _serieFaitFoiPourPR(s){
  return !!(s && s.done && s.kg && s.reps && s.type!=='É' && s.type!=='W');
}
async function finishWorkout(){
  if(typeof kcalValiderChampsEnAttente==='function'&&!kcalValiderChampsEnAttente('#log-cardio'))return;   // la valeur de la montre tapée à l'instant (champ pas encore quitté) est lue AVANT d'enregistrer
  if(_finishing)return;
  /* D-170 : `_finishing` est posé pour TOUTE la durée de l'opération et le `finally` en bas le lève sur TOUTE sortie, exception comprise : sans lui, une erreur après
     l'enregistrement laissait le verrou posé (plus de mise à jour, et « Terminer » ignoré à la séance suivante). ⛔ CE LOT M (16/11) : il NE se lève PLUS « au bout de 120 s »
     (il portait l'heure de pose pour cela) — un délai qui s'écoule ne dit pas que l'enregistrement est clos, et le rechargement qui suivait emportait le récapitulatif. Ce qui
     garantit qu'il se lève, c'est que l'attente réseau de cette fonction, `syncSheets`, est BORNÉE de bout en bout (`_fetchBorne`, tracking.js : 8 s, corps compris). */
  _finishing=true;
  try{
  _stopWktChrono();
  if(!S.wkt){_finishing=false;return;}
  const _hasCardio=!!((S.wkt.cardio&&S.wkt.cardio.duration)||(S.wkt.cardioAvant&&S.wkt.cardioAvant.duration));  // un échauffement SEUL suffit aussi à valider (02/08)
  const _hasExs=!!(S.wkt.exs&&S.wkt.exs.length);
  if(!_hasExs&&!_hasCardio){toast('Ajoute un exercice ou un cardio !','error');_finishing=false;return;}
  const hasDone=_hasExs&&S.wkt.exs.some(ex=>ex.sets.some(s=>s.done));
  if(!hasDone&&!_hasCardio){toast('Valide une série ou ajoute un cardio !','error');_finishing=false;return;}
  /* 🔆 LE VERROU D'ÉCRAN SE REND ICI, APRÈS LES CONTRÔLES — pas avant (18/08). Il était relâché
     dès l'entrée dans la fonction : appuyer sur « Terminer » avec une séance vide affichait le
     message d'erreur ET laissait l'écran s'éteindre, alors que la séance continuait. */
  _releaseWakeLock();
  const duration=Math.floor(_wktElapsedMs()/1000); // durée réelle, hors temps en pause
  /* 🔢 IMPORT-IA-FIDELITE-01 (correction D) — l'HISTORIQUE ne porte jamais `null`. Une série restée « Non renseigné » (non validée) s'enregistre
     à 0 — la valeur « vide » que tous les lecteurs de l'historique connaissent déjà (volume, records et 1RM l'ignorent). Une série validée
     ne peut pas en être là : `toggleSet` exige un nombre. ⛔ Ni 10 ni 5 : on n'écrit pas dans l'historique une répétition qui n'a pas eu lieu. */
  S.wkt.exs.forEach(ex=>(ex.sets||[]).forEach(s=>{ if(s&&s.reps===null)s.reps=0; }));
  // ⚠️ UNE SEULE règle de volume, et elle vit dans `_workVol` (R2). La copie qui était
  // écrite ici disait exactement la même chose… jusqu'au jour où l'unilatéral est arrivé :
  // deux calculs du même chiffre finissent toujours par diverger, la seule question est
  // quand. `uniConv:1` = « cette séance a été notée sous la convention unilatérale »
  // (charge par côté, volume ×2) — c'est ce qui protège l'historique d'avant.
  const vol=_workVol({exs:S.wkt.exs,uniConv:1});
  const sess={id:Date.now(),date:S.wkt.date||today(),exs:S.wkt.exs,volume:Math.round(vol),uniConv:1,synced:false,ts:Date.now(),startHour:S.wkt.startHour,duration,progLabel:S.wkt.progLabel||'',...(S.wkt.progId?{progId:S.wkt.progId}:{}),...(S.wkt.progDayId?{progDayId:S.wkt.progDayId}:{})};   // IMPORT PDF 15/11 : la séance sait de QUEL programme elle vient (progId) — c'est ce qui distingue « premier usage » de « programme déjà suivi » ; D-163 (16/11) : et de QUEL JOUR (progDayId, l'identité stable du jour — le libellé n'est qu'un repli)
  sess.exercises=sess.exs.map(ex=>({name:ex.name,sets:ex.sets}));
  if(S.wkt.runId) sess.runId=S.wkt.runId;   // LOT 3C : la séance enregistrée garde l'identité de la séance en cours (voir `_assurerRunIdSeance`)
  // Capturer les PRs avant mise à jour pour détecter les améliorations
  const _oldPrs={};Object.keys(S.prs||{}).forEach(k=>{_oldPrs[k]={...S.prs[k]};});
  // N-G2 : le record de référence de chaque exercice, FIGÉ avant que la séance ne le mette à jour.
  { const _ref={}; sess.exs.forEach(ex=>{ if(!ex||!ex.name||_ref.hasOwnProperty(ex.name)) return;
      const r=(typeof _recordPourNom==='function')?_recordPourNom(ex.name):null; _ref[ex.name]=r?Math.round(r.rm1*10)/10:0; });
    sess.refAvant=_ref; }
  /* 🛡️ SESSION-INTEGRITY-01 / D-045 (Michel) — UNE PREMIÈRE FOIS N'EST PAS UN RECORD.
     Terrain du 03/10 : Rowing Yates 40×10 RIR 4, fait pour la PREMIÈRE fois, annoncé « record
     personnel ». La cause était ici : `!old || rm>old.rm1` comptait l'absence de référence comme un
     record battu. 👉 Un record exige une référence ANTÉRIEURE comparable (même exercice, déjà dans
     `S.prs` avant cette séance) ET une performance strictement supérieure.
     ⭐ `S.prs` garde son rôle (la meilleure performance par exercice) : la 1ʳᵉ fois y crée la
     RÉFÉRENCE, marquée `premiere:true` — c'est ce marqueur que lisent l'écran de fin, le contexte de
     Milo et le bilan du mois pour ne pas l'annoncer comme un record. Il tombe tout seul dès que la
     référence est battue (l'objet est remplacé). ⛔ Les anciennes entrées, sans marqueur, restent
     des records : on ne devine pas après coup lesquelles étaient des premières fois. */
  sess.exs.forEach(ex=>ex.sets.forEach(s=>{
    if(!_serieFaitFoiPourPR(s))return;
    const rm=bz(s.kg,s.reps),cur=S.prs[ex.name];
    if(!cur||rm>cur.rm1)S.prs[ex.name]=_oldPrs[ex.name]
      ?{kg:s.kg,reps:s.reps,rm1:rm,date:sess.date}
      :{kg:s.kg,reps:s.reps,rm1:rm,date:sess.date,premiere:true};
  }));
  let _bestPr=null;const _prExs=new Set(),_refExs=new Set();
  sess.exs.forEach(ex=>ex.sets.forEach(s=>{
    if(!_serieFaitFoiPourPR(s))return;
    const rm=bz(s.kg,s.reps),old=_oldPrs[ex.name];
    if(!old){_refExs.add(ex.name);return;}          // première référence enregistrée — pas un record
    if(rm>old.rm1){
      _prExs.add(ex.name);
      const gain=rm-old.rm1;
      if(!_bestPr||gain>(_bestPr.newRm-(_bestPr.oldRm||0)))_bestPr={ex:ex.name,newRm:rm,oldRm:old.rm1};
    }
  }));
  const _prCount=_prExs.size;
  const _premieresRefs=[..._refExs];   // pour l'écran de fin — jamais écrit sur la séance enregistrée
  stopRest();
  // Deux moments possibles (02/08) : `cardio` = APRÈS (champ historique), `cardioAvant` = échauffement.
  if(S.wkt?.cardio?.duration) sess.cardio={...S.wkt.cardio};
  if(S.wkt?.cardioAvant?.duration) sess.cardioAvant={...S.wkt.cardioAvant};
  /* 🔥 Un bloc venu d'un brouillon d'AVANT la mise à jour n'a pas d'estimation figée : on la fige ici, au poids du jour de cette séance — même chiffre qu'avant. */
  [sess.cardio,sess.cardioAvant].forEach(b=>{ if(b&&typeof b.kcalEst!=='number') kcalPoserEstimation(b,'cardio',S.bw); });
  const calData=_calDataSeance(sess);   // le même calcul que la modification d'une séance passée (un seul endroit)
  sess.calories=calData.total;sess.calData=calData;

  // ── SAUVEGARDE LOCALE : séances d'abord, wkt effacé après confirmation ──
  S.sessions.unshift(sess);
  /* 🗂️ LOT 3 / F03b — une séance datée d'hier par le sélecteur de date passait en TÊTE du tableau :
     tous les lecteurs de « la dernière » la prenaient pour la plus récente. On range par le
     propriétaire unique de l'ordre (`_trierSeances`, state.js) avant d'écrire. */
  _trierSeances(S.sessions);
  let _savedOk=false;
  try{
    localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500)));
    localStorage.setItem('ft4_prs',JSON.stringify(S.prs||{}));
    _savedOk=true;
  }catch(e){
    try{
      localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,50)));
      localStorage.setItem('ft4_prs',JSON.stringify(S.prs||{}));
      _savedOk=true;
      toast('Stockage quasi-plein — historique allégé à 50 séances','info');
    }catch(e2){_savedOk=false;}
  }
  if(!_savedOk){
    // Annuler les mutations en mémoire et proposer le retry
    // LOT 3 : la séance n'est plus forcément en tête une fois rangée — on retire CELLE-LÀ, par référence.
    { const _i=S.sessions.indexOf(sess); if(_i>=0) S.sessions.splice(_i,1); }
    S.prs=_oldPrs;
    _finishing=false;
    _showSaveError();
    return;
  }
  // Séance confirmée en localStorage — on peut effacer le brouillon
  S.wkt=null;
  try{localStorage.setItem('ft4_wkt','null');localStorage.removeItem('ft4_wkt_draft');}catch(e){}
  // 🎯 DEBRIEF-ON-DEMAND-01 : la séance n'est plus mise en file pour un débrief automatique — Milo
  // n'analyse une séance que si on le lui demande (écran de fin ou Progrès). Voir coach.js.
  persist();
  // Registre Athlète (brique 2) : recalcule les faits mesurés après la séance.
  try{if(typeof computeRegistreFacts==='function'){computeRegistreFacts();persist();}}catch(e){}

  // Quitter l'écran séance immédiatement (évite double-tap sur DOM stale)
  goScreen('home',document.getElementById('nb-home'));
  renderLog();

  checkBadges();
  _checkLevelUp(!!_bestPr);
  _cloudSyncSessions();
  if(S.connected&&S.url){
    /* ⛔⛔ `syncSheets` REND UN OBJET, PAS UN BOOLÉEN (26/08/2026) — et un objet est TOUJOURS vrai.
       L'ancien `const ok=…; if(ok)` prenait donc `{ok:false,error:'Timeout (8s)'}` pour un succès.
       ⚠️ Deux dégâts, et le second est le vrai : ① le toast annonçait « Séance synchronisée ! »
       alors que rien n'était parti ; ② surtout, `synced=true` était posé — or la file de
       rattrapage (`_retrySheetQueue`) filtre `s.synced===false`. **Une séance perdue en route
       n'était donc JAMAIS reprise**, ni au retour du réseau, ni au démarrage suivant : le seul
       mécanisme de secours était désarmé par la ligne censée constater le succès.
       ⭐ L'autre appelant, `_retrySheetQueue` (tracking.js), lisait `res.ok` correctement depuis
       toujours : deux copies du même geste, une juste, une fausse (R2). C'est la copie posée sur
       le chemin le plus fréquent — la fin de séance — qui était la mauvaise.
       ⛔ Mesuré avant/après par le vrai chemin (seul `fetch` remplacé), pas relu. */
    const res=await syncSheets(sess);
    if(res&&res.ok){
      sess.synced=true;   // LOT 3 : la séance envoyée, pas « la première du tableau » (rangée par date, ce peut être une autre)
      /* ⛔ ft-v1092 — la jumelle de `_retrySheetQueue` (R8) : c'est le chemin le PLUS fréquent
         de l'app, et c'est celui où un drapeau non écrit coûte le plus cher. */
      if(_ecrireSessionsLocal())toast(`Séance synchronisée ! 🔥 ${calData.total} kcal`,'success');
      else toast(`Séance envoyée, mais non notée sur le téléphone (stockage plein ?) — fais de la place`,'error');
    }else if(res&&res.timeout) toast(`⏳ Réseau trop lent — ta séance est gardée, on réessaiera · 🔥 ${calData.total} kcal`,'info');   // D-170 : le délai (en-têtes ET corps, `_fetchBorne`) DIT l'issue : séance gardée, `synced:false`, la file de rattrapage la reprend
    else toast(`Séance sauvegardée ! 🔥 ${calData.total} kcal`,'success');
  }else{
    toast(`Séance terminée ! 🔥 ${calData.total} kcal brûlées`,'success');
  }
  // ÉCRAN DE FIN DE SÉANCE (le « moment signature ») — remplace les pop-ups éparses
  // (carte muscles + félicitations record + check-in) par UN écran cohérent :
  // exos + chiffres + débrief de Milo + « comment tu t'es senti ».
  _showSessionEnd(sess,_bestPr,_prCount,_premieresRefs);
  _finishing=false;
  }finally{ _finishing=false; }
}

// ─── ÉCRAN DE FIN DE SÉANCE (Étape 1) ─────────────────────────────
const _SE_ENERGY=['😴','😐','🙂','⚡'];
function _showSessionEnd(sess,bestPr,prCount,premieresRefs){
  const ov=document.getElementById('ov-session-end');if(!ov){goScreen('home',document.getElementById('nb-home'));return;}
  const sub=document.getElementById('se-sub');
  if(sub)sub.textContent=(sess.progLabel?sess.progLabel+' · ':'')+new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  _renderSeStats(sess,prCount||0,premieresRefs||[]);
  _renderSeExs(sess);
  _renderSeMood();
  ov.classList.add('open');
  /* 🎯 DEBRIEF-ON-DEMAND-01 : le socle chiffré (local) et le bouton « Analyser cette séance avec Milo ».
     ⛔ Aucun appel ici : l'analyse ne part que sur un clic. */
  _seDebriefVue(sess,prCount||0);
}
function _renderSeStats(sess,prCount,premieresRefs){
  const el=document.getElementById('se-stats');if(!el)return;
  let nSets=0, nValid=0;(sess.exs||[]).forEach(e=>(e.sets||[]).forEach(s=>{if(s.done){nValid++;if(s.type!=='É'&&s.type!=='W')nSets++;}}));
  /* 🧮 D-093 (recette iPhone du 19/10) — LA TUILE « VOLUME » DISAIT LE TRAVAIL SOUS UN NOM DE TOTAL : « 4200 kg » sous
     « Volume », juste après une carte qui annonçait « 5 600 kg · dont 4 200 kg de travail » (D-092). Elle dit maintenant le
     TOTAL, échauffements compris, et le travail à part — mêmes chiffres, même format que la carte (`_workVol`, R2).
     ⛔ La séance ENREGISTRÉE ne change pas : `sess.volume` reste le travail (Progrès, l'Accueil, Milo, l'export le lisent). */
  const _volTot=Math.round(_workVol(sess,true)), _volTrav=Math.round(sess.volume||0), _kg=n=>n.toLocaleString('fr-FR');
  /* ⏱️➕ LA TUILE « DURÉE » COMPTE LE CARDIO (18/08/2026) — une seule source, `_dureeTotaleMin`
     (app.js), qui sait ce qui est déjà dans le chrono et ce qui ne l'est pas. Le chrono démarre
     à la 1ʳᵉ série depuis le 14/08 : sans ça, une séance qui commence par 20 min de vélo affiche
     une durée amputée de ces 20 minutes — et une séance de cardio SEUL n'affichait aucune durée. */
  let dur=sess.duration?Math.max(1,Math.round(sess.duration/60)):null, durSub='Durée';
  if(typeof _dureeTotaleMin==='function'){
    const _t=_dureeTotaleMin(sess,nSets,0);
    if(_t&&_t.cardioMin>0){ dur=Math.max(1,Math.round(_t.min)); durSub='Durée · dont '+_t.cardioMin+' min cardio'; }
  }
  const tiles=[];
  if(prCount>0)tiles.push('<div class="se-stat pr" style="grid-column:1/3;"><div class="se-stat-v">🏆 '+prCount+' record'+(prCount>1?'s':'')+' battu'+(prCount>1?'s':'')+' !</div><div class="se-stat-l">nouveau max</div></div>');
  /* 🛡️ D-045 — une première fois se DIT, avec son vrai nom : « Première référence enregistrée ». */
  const _refs=(premieresRefs||[]).filter(Boolean);
  if(_refs.length){const _e=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    tiles.push('<div class="se-stat se-ref" style="grid-column:1/3;"><div class="se-stat-v" style="font-size:15px;">📌 Première référence enregistrée</div><div class="se-stat-l">'+_refs.map(_e).join(' · ')+'</div></div>');}
  /* 🏋️ D-164 — un record de LEST se dit à part (jamais mêlé aux records de charge ni au compteur 🏆) : « Record de lest » + l'exercice et le lest. Dérivé, rien n'est enregistré. */
  const _lestB=_lestRecordsBattus(sess);
  if(_lestB.length){const _e=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    tiles.push('<div class="se-stat pr" style="grid-column:1/3;"><div class="se-stat-v" style="font-size:15px;">🏋️ Record de lest'+(_lestB.length>1?'s':'')+'</div><div class="se-stat-l">'+_lestB.map(x=>_e(x.nom)+' +'+fmt(x.lest)+' kg × '+x.reps).join(' · ')+'</div></div>');}
  tiles.push('<div class="se-stat"><div class="se-stat-v">'+_kg(_volTot)+' kg</div><div class="se-stat-l">Volume total'+(_volTot!==_volTrav?' · dont '+_kg(_volTrav)+' kg de travail':'')+'</div></div>');
  tiles.push('<div class="se-stat"><div class="se-stat-v">'+nSets+'</div><div class="se-stat-l">Séries de travail'+(nValid!==nSets?' · '+nValid+' validées':'')+'</div></div>');
  if(dur)tiles.push('<div class="se-stat"><div class="se-stat-v">'+dur+' min</div><div class="se-stat-l">'+durSub+'</div></div>');
  if(sess.calories)tiles.push('<div class="se-stat"><div class="se-stat-v">'+sess.calories+'</div><div class="se-stat-l">kcal brûlées</div></div>');
  el.innerHTML=tiles.join('');
}
function _renderSeExs(sess){
  const el=document.getElementById('se-exs');if(!el)return;
  el.innerHTML=(sess.exs||[]).map(e=>{
    const done=(e.sets||[]).filter(s=>s.done&&s.type!=='É'&&s.type!=='W');
    let best=null;done.forEach(s=>{if(s.kg&&s.reps&&(!best||s.kg>best.kg||(s.kg===best.kg&&s.reps>best.reps)))best=s;});
    const _bl=(!best)?_meilleurLest(done):null;   // D-164 : une série au poids du corps avec un lest se dit « PDC+10 kg », pas rien
    const dt=done.length+' série'+(done.length>1?'s':'')+(best?' · top '+best.reps+'×'+best.kg+' kg':(_bl?' · top '+_bl.reps+'×PDC+'+fmt(_bl.lest)+' kg':''));
    const img=(typeof _exImg==='function')?_exImg(e.name):null;
    const thumb=img?'<img class="se-ex-img" src="'+img+'" alt="" draggable="false">':'<div class="se-ex-img"></div>';
    return '<div class="se-ex">'+thumb+'<div style="min-width:0;"><div class="se-ex-nm">'+_escNote(e.name)+'</div><div class="se-ex-dt">'+dt+'</div></div></div>';
  }).join('');
}
function _renderSeMood(){
  const el=document.getElementById('se-mood');if(!el)return;
  let cur=null;try{const d=(typeof _dayState==='function')?_dayState():null;cur=d?d.energy:null;}catch(e){}
  const btns=_SE_ENERGY.map((e,i)=>'<button class="se-mood-btn'+(cur===i?' on':'')+'" onclick="_seSetMood('+i+')">'+e+'</button>').join('');
  el.innerHTML='<div class="se-mood-q">Comment t\'es-tu senti aujourd\'hui ?</div><div class="se-mood-row">'+btns+'</div>';
}
function _seSetMood(v){ try{ if(typeof setDayEnergy==='function')setDayEnergy(v); }catch(e){} _renderSeMood(); }
function closeSessionEnd(dest){
  const ov=document.getElementById('ov-session-end');if(ov)ov.classList.remove('open');
  try{ if(dest==='coach'){goScreen('coach',document.getElementById('nb-coach'));} else {goScreen('home',document.getElementById('nb-home'));} }catch(e){}
  try{renderLog();}catch(e){}
  try{ if(typeof _majRefresh==='function') _majRefresh(); }catch(e){}   // D-170 : le récapitulatif est FERMÉ → c'est maintenant que la mise à jour se propose (bandeau hors Accueil ; l'Accueil, lui, l'applique déjà via goScreen)
}
// Débrief de Milo INLINE sur l'écran de fin (local d'abord : un résumé local s'affiche toujours,
// l'IA l'enrichit). Le débrief est POUSSÉ dans coachHistory (mémoire + visible dans le Coach).
// Le cardio RÉELLEMENT noté sur cette séance, en clair — vide s'il n'y en a pas.
// Même lecture que le contexte de Milo (coach.js) : deux moments, échauffement et après-séance.
/* 🏃 UN CARDIO EN CLAIR — « Tapis 45 min (modéré) ». UN SEUL propriétaire du libellé (R2).
   ⛔ Le MOMENT (« échauffement », « après séance ») est ajouté par l'appelant, il ne fait pas
   partie du libellé : sur une séance de CARDIO SEUL, « après séance » n'a aucun sens — il n'y a
   pas de séance avant. *Un texte copié d'un contexte à un autre peut devenir faux* (**R14**). */
function _cardioClair(c){
  try{
    const L=(typeof CARDIO_LABELS!=='undefined')?CARDIO_LABELS:{};
    const I=(typeof CARDIO_INTENSITES!=='undefined')?CARDIO_INTENSITES:{};
    const M=(typeof CARDIO_NOMS_MONTRE!=='undefined')?CARDIO_NOMS_MONTRE:{};   // F22 : marche, course, natation (montre)
    return (c&&c.duration)?`${L[c.type]||M[c.type]||c.type||'cardio'} ${c.duration} min${c.intensity?' ('+(I[c.intensity]||c.intensity)+')':''}`:'';
  }catch(e){ return ''; }
}
// Tout le cardio d'une séance, sans le moment — pour les endroits qui n'ont pas d'exercices
// à situer (la liste de l'historique). Vide s'il n'y en a pas.
function _cardioSeanceTxt(sess){
  return [_cardioClair(sess&&sess.cardioAvant), _cardioClair(sess&&sess.cardio)]
    .filter(Boolean).join(' + ');
}
function _seCardioTxt(sess){
  try{
    const av=_cardioClair(sess&&sess.cardioAvant), ap=_cardioClair(sess&&sess.cardio);
    return [av?'échauffement '+av:'', ap?'après séance '+ap:''].filter(Boolean).join(' + ');
  }catch(e){ return ''; }
}
/* ══ 📊 LE DÉBRIEF CHIFFRÉ, CALCULÉ EN LOCAL — TOUJOURS (ft-v1022) ═══════════════════════
   Brique ③ du chantier écran Séance (`docs/SEANCE-DESSAI.md` §4), et la décision qui la porte
   est de Michel : *« pas de réseau, il faut absolument que la personne puisse avoir un débrief »*
   et *« plus on code, moins on consomme d'API »*. ⭐ **Ce sont les deux faces d'une seule ligne
   de code** — c'est `ARCHITECTURE-CERVEAU-CERVELET` appliquée ici : *« est-ce que ça a besoin de
   savoir QUI est la personne ? »* Non → le code. Oui → Milo.

   ⛔⛔ LE DÉFAUT ÉTAIT SYMÉTRIQUE, ET FAUX DES DEUX CÔTÉS :
   · **hors ligne**, on ne rendait que « N exercices · N séries · N kg » — un mode dégradé
     *mutilé*, alors que le code sait calculer bien plus, gratuitement ;
   · **en ligne**, `slot.innerHTML=` **REMPLAÇAIT** ces chiffres par le texte de Milo — donc on
     recevait le jugement **sans les faits**.
   👉 Désormais : les faits en local **toujours**, Milo **ajoute** par-dessus. Personne n'est
   bloqué (règle d'or #3), personne n'est trompé.

   ⛔ RIEN N'EST CALCULÉ DE NEUF — tout est REBRANCHÉ (R13/R2). `_mscScores`/`_mscFocus` pour les
   muscles, `_calSessMix` pour la région et sa répartition, `_dureeTotaleMin` pour la durée
   cardio comprise, `_monteeDefauts` pour l'échauffement, `_intensiteDefauts` pour la charge,
   `DISC_CADRE` pour le repère de la discipline. Une 2ᵉ façon de calculer l'un d'eux
   divergerait, et c'est l'écran de fin qui mentirait.

   ⛔⛔ CE QU'ON N'UTILISE PAS, ET POURQUOI C'EST ÉCRIT : `_validationSeance` (doublons,
   exclusions, blessures) est listée dans le doc de cadrage — mais elle est écrite pour ce que
   Milo **PROPOSE** (son mode `add` compare à la séance EN COURS). L'employer sur une séance
   **FINIE**, ce serait **R14** : un comportement copié dans un contexte où il devient faux.
   *Un doublon peut être voulu ; un exercice « exclu » qu'on a quand même fait est un CHOIX ;
   et signaler après coup qu'on a travaillé une zone sensible est un reproche sans action
   possible.* Rien à en tirer d'actionnable → on se tait (R29).

   ⛔ LE TON NE JUGE PAS. Ce sont des OBSERVATIONS, jamais des reproches : « à regarder la
   prochaine fois », pas « tu as mal fait ». Le débrief d'une séance qu'on vient de finir est
   le pire moment pour culpabiliser quelqu'un (Constitution P13). */
/* ⚠️ `opts.chiffres:false` — LE BLOC ② SE TAIT QUAND L'ÉCRAN LES AFFICHE DÉJÀ. Trouvé en
   regardant la CAPTURE, pas le texte : sur l'écran de fin, les tuiles portent déjà volume,
   séries, durée, kcal et records — les réécrire 15 cm plus bas est un doublon (R25 : gagner
   de la place n'autorise pas à écrire plus long). ⛔ Mais la fonction les GARDE par défaut :
   elle doit rester complète pour les endroits qui n'ont pas de tuiles (la séance d'essai du
   §4). *On adapte l'AFFICHAGE, jamais le calcul.* */
function _debriefLocal(sess, prCount, opts){
  const H=[];
  try{
    const esc = t => String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    // ── ① CE QUE TU AS TRAVAILLÉ ──────────────────────────────────────────────────────
    let muscles='', region='';
    try{
      const o=(typeof _mscScoresVus==='function')?_mscScoresVus(sess.exs):null;
      if(o && typeof _mscFocus==='function') muscles=_mscFocus(o,3)||'';
    }catch(e){}
    try{
      const m=(typeof _calSessMix==='function')?_calSessMix(sess):null;
      if(m && m.reg){
        const L={haut:'haut du corps',bas:'bas du corps',dos:'dos',tronc:'tronc',full:'full body'};
        const pc=(m.pc&&m.pc[m.reg]!=null&&m.reg!=='full')?' ('+m.pc[m.reg]+' %)':'';
        region=(L[m.reg]||m.reg)+pc;
      }
    }catch(e){}
    if(muscles||region){
      H.push('<p><b>Ce que tu as travaillé</b> — '
        + [region, muscles].filter(Boolean).join(' · ') + '.</p>');
    }
    // ── ② LES CHIFFRES ────────────────────────────────────────────────────────────────
    const nExs=(sess.exs||[]).length;
    let nSets=0;(sess.exs||[]).forEach(e=>(e.sets||[]).forEach(x=>{if(x.done&&x.type!=='É'&&x.type!=='W')nSets++;}));
    const bouts=[nExs+' exercice'+(nExs>1?'s':''), nSets+' série'+(nSets>1?'s':''),
                 (sess.volume||0)+' kg de volume'];
    try{
      const t=(typeof _dureeTotaleMin==='function')?_dureeTotaleMin(sess,nSets,0):null;
      if(t && t.min>0) bouts.push(Math.max(1,Math.round(t.min))+' min'
        + (t.cardioMin>0?' (dont '+t.cardioMin+' de cardio)':''));
    }catch(e){}
    if(sess.calories) bouts.push(sess.calories+' kcal');
    if(!(opts && opts.chiffres===false)){
      H.push('<p>'+bouts.join(' · ')+'.'
        + (prCount>0 ? ' <b>'+prCount+' record'+(prCount>1?'s':'')+' battu'+(prCount>1?'s':'')+' 🏆</b>' : '')
        + '</p>');
    }
    // ── ③ CE QUI MÉRITE UN COUP D'ŒIL — mesuré, jamais deviné ─────────────────────────
    /* ⛔ Les deux détecteurs se taisent tout seuls quand ils ne savent pas : `_intensiteDefauts`
       rend [] sans record (R29), `_monteeDefauts` rend [] sans charge de travail. On ne les
       force jamais à parler. */
    const points=[];
    (sess.exs||[]).forEach(ex=>{
      const sets=ex.sets||[];
      const trav=sets.filter(x=>x&&x.done&&x.type!=='É'&&x.type!=='W'&&+x.kg>0);
      if(!trav.length) return;
      const kgMax=Math.max.apply(null,trav.map(x=>+x.kg));
      try{
        const ech=sets.filter(x=>x&&x.type==='É');
        /* la 1ʳᵉ série de travail RÉELLEMENT faite ferme la chaîne (voir `_monteeDefauts`) */
        (( typeof _monteeDefauts==='function')?_monteeDefauts(ech,kgMax,+trav[0].kg):[])
          .forEach(d=>points.push({ex:ex.name, txt:d, quoi:'échauffement'}));
      }catch(e){}
      try{
        (( typeof _intensiteDefauts==='function')?_intensiteDefauts(ex.name,sets,_refAvantDe(sess,ex.name)):[])   // N-G2
          .forEach(d=>points.push({ex:ex.name, txt:(typeof d==='string'?d:(d&&d.txt)||''), quoi:'charge'}));
      }catch(e){}
    });
    if(points.length){
      /* ⚠️ PLAFONNÉ À 3. Une liste de huit remarques après une séance n'est pas un débrief,
         c'est un procès-verbal — et on cesse de la lire (R19). */
      const l=points.filter(p=>p.txt).slice(0,3)
        .map(p=>'<li><b>'+esc(p.ex)+'</b> — '+esc(p.txt)+'</li>').join('');
      if(l) H.push('<p><b>À regarder la prochaine fois</b></p><ul class="se-dbf-pts">'+l+'</ul>');
    }
    // ── ④ LE REPÈRE DE TA DISCIPLINE — on informe, on ne note pas (R29) ───────────────
    /* ⛔ On AFFICHE le cadre, on ne dit PAS « tu l'as respecté » : `DISC_CADRE` est de la prose
       (« 8-12 répétitions », « 90 à 150 s »), pas des bornes calculables. Prétendre vérifier ce
       qu'on ne peut pas mesurer serait une fausse précision. */
    try{
      const d=(typeof DISC_CADRE!=='undefined')?DISC_CADRE[S.discipline||'muscu']:null;
      if(d && d.reps) H.push('<p class="se-dbf-cadre">Ton cadre <b>'
        + esc(((typeof DISC_LABELS!=='undefined')&&DISC_LABELS[S.discipline||'muscu'])||'musculation')
        + '</b> : ' + esc(d.reps) + ' · repos ' + esc(d.repos||'—') + '.</p>');
    }catch(e){}
  }catch(e){}
  return H.join('');
}
/* ⭐⭐ LE SOCLE CHIFFRÉ EST LE MÊME DANS TOUS LES CAS (ft-v1022) — local, sans réseau, affiché avant tout.
   🎯 DEBRIEF-ON-DEMAND-01 : c'est lui, et lui seul, que la fin de séance montre d'office. */
function _seDebriefChiffres(sess,prCount){
  const nExs=(sess.exs||[]).length;
  let nSets=0;(sess.exs||[]).forEach(e=>(e.sets||[]).forEach(s=>{if(s.done&&s.type!=='É'&&s.type!=='W')nSets++;}));
  return (typeof _debriefLocal==='function')
    ? _debriefLocal(sess, prCount||0, {chiffres:false})   // les tuiles de l'écran les portent déjà
    : ('<p>'+nExs+' exercice'+(nExs>1?'s':'')+' · '+nSets+' série'+(nSets>1?'s':'')+' · '+(sess.volume||0)+' kg de volume.'+(prCount>0?' Nouveau record 💪 bien joué !':' Séance bouclée, continue comme ça 👊')+'</p>');
}
/* 🎯 L'ÉTAT DE L'ANALYSE D'UNE SÉANCE, EN UNE LIGNE (fin de séance) — rien n'est appelé ici.
   Rangée → le texte · en cours (cette page) → l'attente · interrompue (rechargement) → le dire et
   proposer de relancer · sinon → « Analyser cette séance avec Milo ». Un cardio seul n'a pas d'analyse. */
function _dbfActionHtml(sess){
  const sid=_dbfCle(sess), arg=_argAttr(sid);
  const e=_dbfTexteDe(sid);
  if(e) return '<div class="se-dbf-milo">'+((typeof _coachFmtHtml==='function')?_coachFmtHtml(_escNote(e.texte)):'<p>'+_escNote(e.texte)+'</p>')+'</div>';
  if(!_dbfAnalysable(sess)) return '';
  if(_dbfEnVol(sid)) return '<p class="se-dbf-off"><span class="se-load">Milo analyse ta séance…</span></p>';
  if(_dbfInterrompue(sid)) return '<p class="se-dbf-off">⏸️ Analyse interrompue. <button class="se-dbf-retry" onclick="analyserSeanceMilo('+arg+',event)">Relancer l\'analyse</button></p>';
  return '<p class="se-dbf-off"><button class="se-dbf-retry se-dbf-go" onclick="analyserSeanceMilo('+arg+',event)">✨ Analyser cette séance avec Milo</button></p>';
}
/* La séance que montre l'écran de fin (pour que « Analyser » y écrive sa réponse, avec ses chiffres). */
let _seDbfLast=null;
function _seDebriefVue(sess,prCount){
  const slot=document.getElementById('se-debrief');if(!slot)return;
  _seDbfLast={sess:sess,prCount:prCount||0};
  slot.dataset.dbfSid=_dbfCle(sess);   // C1 : l'écran de fin dit quelle séance il montre
  /* Contre-audit : un cardio seul n'a pas de bouton d'analyse — le titre ne lui promet donc pas « l'avis de Milo ». */
  const titre=document.getElementById('se-debrief-titre');
  if(titre) titre.textContent=_dbfAnalysable(sess)?'Ta séance, et l\'avis de Milo si tu le veux':'Ta séance';
  slot.innerHTML=_seDebriefChiffres(sess,prCount)+_dbfActionHtml(sess);
}
/* 🎯 L'ANALYSE DEMANDÉE — LE SEUL CHEMIN QUI APPELLE MILO POUR UN DÉBRIEF (DEBRIEF-ON-DEMAND-01).
   Appelée par un clic (« Analyser cette séance avec Milo », « Relancer l'analyse », « Réessayer »),
   depuis l'écran de fin ou depuis Progrès. `slot` = où écrire la réponse.
   ⛔ Les gardes, dans l'ordre : ① un débrief déjà rangé → on le montre, on ne repaie pas ; ② une analyse
   de cette séance déjà en vol dans cette page → rien (double clic, deux écrans : une génération au plus) ;
   ③ hors ligne → on le dit. Puis « en vol » est posé PAR SÉANCE (E5) : la réponse d'une séance ne
   libère que la sienne.
   ⛔ Un échec (réseau, HTTP, `complete:false`, repli « Désolé, réessaie. ») n'enregistre RIEN et
   propose « Réessayer » — aucun nouvel essai ne part tout seul, ni maintenant ni plus tard. */
/* 🎯 C1 (contre-audit) : une zone d'affichage montre UNE séance (`data-dbf-sid`). Une réponse qui revient après
   que la personne a ouvert une autre séance est RANGÉE (magasin, mémoire) mais ne s'écrit pas sous l'autre séance :
   en revenant sur la sienne, « Voir le débrief » la montre. Ni minuteur, ni drapeau global — l'identifiant. */
function _dbfSlotEst(slot,sid){ return !!slot && (!slot.dataset || !slot.dataset.dbfSid || slot.dataset.dbfSid===String(sid)); }
async function _runSeDebrief(sess,prCount,slot){
  slot=slot||document.getElementById('se-debrief');if(!slot||!sess)return;
  const fin=(slot.id==='se-debrief');
  const chiffres=fin?_seDebriefChiffres(sess,prCount):'';
  const sid=_dbfCle(sess), arg=_argAttr(sid);
  if(slot.dataset && !slot.dataset.dbfSid) slot.dataset.dbfSid=sid;
  const avec=(msg,retry)=>chiffres+'<p class="se-dbf-off">'+msg
    +(retry?' <button class="se-dbf-retry" onclick="analyserSeanceMilo('+arg+',event)">Réessayer</button>':'')+'</p>';
  const range=_dbfTexteDe(sid);
  if(range){ slot.innerHTML=chiffres+_dbfActionHtml(sess); return; }
  if(_dbfEnVol(sid)){ slot.innerHTML=chiffres+'<p class="se-dbf-off"><span class="se-load">Milo analyse déjà cette séance…</span></p>'; return; }
  if(!S.url || (typeof navigator!=='undefined' && navigator.onLine===false)){
    slot.innerHTML=avec('📡 Hors ligne — Milo pourra analyser ta séance quand tu auras du réseau.',true); return; }
  /* D-170 (CE lot M) : `try` ouvert DÈS la pose du verrou « en vol » — tout ce qui suit (rendu, consigne, contexte, réseau) est l'opération, et le `finally` la clôt sur TOUTE sortie.
     Avant, la construction de la consigne se faisait AVANT le `try` : une exception là laissait l'analyse « en vol » pour toujours — et ce n'est plus un délai qui lève le verrou. */
  try{
  _dbfVolPoser(sid);
  // La carte de Progrès dit tout de suite « Milo analyse… » (sinon elle garde « Analyser » jusqu'à la réponse).
  try{ if(typeof renderSessions==='function' && document.getElementById('sess-list')) renderSessions(); }catch(e){}
  /* ⛔⛔ ON AFFICHE LES CHIFFRES AVANT MÊME D'APPELER MILO (règle d'or #3) : l'attente est une
     ATTENTE D'AVIS, pas une page vide. */
  slot.innerHTML=chiffres+'<p class="se-dbf-off"><span class="se-load">Milo analyse ta séance…</span></p>';
  const _des=(typeof _dbfDesignation==='function')?_dbfDesignation(sess):'';
  /* ⚠️ « Je viens de terminer » n'est vrai qu'à la fin de séance : depuis Progrès, la séance peut dater de
     plusieurs jours — un débrief qui ment sur le QUAND vaut moins que pas de débrief (R29). L'étiquette
     `[DÉBRIEF AUTO]` reste : d'autres endroits du code la reconnaissent pour cacher la consigne. */
  const instr='[DÉBRIEF AUTO] '+(fin?'Je viens de terminer ma séance.':'Analyse cette séance de mon historique, à ma demande.')+' ⛔ LA SÉANCE À DÉBRIEFER EST EXACTEMENT CELLE-CI : '
    +(_des?('**'+_des+'**'):'la plus récente dans mes dernières séances')
    +'. Ne débriefe aucune autre séance, même si une autre est plus récente dans la liste. '
    +'Débriefe-la MAINTENANT, directement : analyse-la (progression, stabilité, points d\'attention) '
    /* F1 (contre-audit) : « tu les as » est maintenant VRAI pour toute séance — son détail exact part dans le bloc
       « SÉANCE À ANALYSER » du contexte (`buildCoachContext(instr,{seanceCiblee:sess})`). Et la « douleur du jour »
       n'est nommée qu'en fin de séance : depuis Progrès, la douleur d'aujourd'hui n'est pas celle de cette séance. */
    +'en t\'appuyant sur ses charges et séries exactes (bloc « SÉANCE À ANALYSER » de ton contexte)'+(fin?', tiens compte d\'une éventuelle douleur du jour':'')+', et termine par UNE piste '
    +'pour la prochaine séance. ⚠️ Cette piste doit servir MON objectif : si tu connais mon objectif/mes priorités, aligne-toi dessus ; '
    +'si tu ne les connais PAS (profil pas rempli), ne me fixe pas une direction à ma place (ex. « rattrape ton haut du corps ») — '
    +'reflète ce que tu observes et demande-moi ma priorité. Court (4-6 phrases), direct, motivant. Ne me redemande JAMAIS mes charges.'
    /* 🏃 LE CARDIO DE LA SÉANCE EST NOMMÉ DANS LA CONSIGNE (15/08/2026)
       Michel : *« j'ai l'impression qu'il n'a pas tenu compte de mon cardio »*.
       ⚠️ LA DONNÉE ÉTAIT BIEN LÀ — elle est transmise depuis le 02/08 (`cardio:` en fin de ligne
       de séance). Le défaut est dans la CONSIGNE : elle dit « en t'appuyant sur mes CHARGES par
       exercice », nomme cette source-là et aucune autre, et réclame 4-6 phrases. Sur un débrief
       court, ce qui n'est pas nommé passe à la trappe. *C'est le miroir de R8 : d'habitude la
       consigne nomme une source ABSENTE du contexte ; ici la source est présente et la consigne
       ne la nomme pas.*
       ⚠️ ET ON NE L'AJOUTE QUE S'IL Y EN A UN. Une consigne permanente « parle du cardio »
       pousserait Milo à commenter une ABSENCE — donc à reprocher un cardio non fait, ou pire, à
       en inventer un. On ne parle que de ce qu'on a (R29). */
    +(_seCardioTxt(sess) ? ' J\'ai aussi fait du cardio sur cette séance ('+_seCardioTxt(sess)+') : tiens-en compte, c\'est du travail réel.' : '')
    +((typeof _DEBRIEF_CONTINUITY!=='undefined')?_DEBRIEF_CONTINUITY:'')
    +((typeof _DEBRIEF_MEM_TAIL!=='undefined')?_DEBRIEF_MEM_TAIL:'');
  /* D-170 : UN DÉLAI D'ATTENTE (`_DBF_DELAI_MS`, coach.js). `fetch` n'en a aucun : une requête suspendue laissait « Milo analyse ta séance… » à l'écran POUR TOUJOURS, sans issue
     dite — et, tant que l'analyse est « en vol », la mise à jour attend (`_dbfAnalyseVive`). Passé le délai : un ÉCHEC comme un autre (message + « Réessayer »).
     ⛔ CE LOT M : le délai couvre aussi la LECTURE du corps (`_fetchBorne`, tracking.js : annulation réelle de la requête + abandon de l'attente) — avant, il ne couvrait que les
     en-têtes, et c'est un autre délai (120 s) qui levait le verrou de la mise à jour : une analyse encore vivante était déclarée « morte » et la page rechargée par-dessus. */
    const payload={action:'coach',email:S.email||'',message:instr,context:buildCoachContext(instr,{seanceCiblee:sess}),history:(typeof _coachHistPayload==='function'?_coachHistPayload(8):coachHistory.slice(-8)),coachMemory:S.coachMemory||''};
    /* ⛔ UN SEUL ESSAI PAR CLIC (DEBRIEF-ON-DEMAND-01) : il y avait ici une boucle de 2 essais réseau, relancée
       toute seule 1,2 s plus tard — un nouvel essai CACHÉ, qui pouvait payer deux fois une requête arrivée
       au serveur. Un échec est un échec : « Réessayer » est un nouveau clic. */
    const {corps:data}=await _fetchBorne(_aiUrl('coach'),{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)},
      (typeof _DBF_DELAI_MS!=='undefined')?_DBF_DELAI_MS:90000,r=>{ if(!r.ok)throw new Error('HTTP '+r.status); return r.json(); });
    let reply=data.reply||'';
    if(!reply)throw new Error('vide');
    /* 🛡️ SESSION-INTEGRITY-01 — HTTP 200 ≠ débrief. Le Worker renvoie `complete:false` avec « Désolé,
       réessaie. » quand le modèle a échoué en amont : c'est un ÉCHEC (voir `_dbfReponseValide`). On
       part dans le `catch` AVANT tout « reçu » : jeton rendu, « Réessayer » affiché, rien d'écrit ni
       de résumé. */
    if(typeof _dbfReponseValide==='function' && !_dbfReponseValide(data))throw new Error('non confirmé');
    /* D-043 : le débrief est rangé avec SA séance à l'instant où il arrive — c'est le magasin qui fait foi. */
    _dbfEnregistrer(sid, reply, fin?'fin':'progres');
    const clean=(typeof _stripCoachTech==='function')?_stripCoachTech(reply):reply;
    /* ⛔⛔ MILO S'AJOUTE, IL NE REMPLACE PAS (ft-v1022) : les faits ET le jugement. */
    const _milo=(typeof _coachFmtHtml==='function')?_coachFmtHtml(clean):('<p>'+clean.replace(/</g,'&lt;')+'</p>');
    if(_dbfSlotEst(slot,sid)) slot.innerHTML=chiffres+'<div class="se-dbf-milo">'+_milo+'</div>';
    // Mémoire DURABLE : seulement pour un débrief DEMANDÉ et RÉUSSI (décision de Michel).
    try{ if(typeof _recordDebriefMemory==='function') _recordDebriefMemory(reply, sess); }catch(e){}
    /* Le débrief entre aussi dans le fil du Coach (la conversation continue avec Milo). `_saveCoachMemory`
       reste ici, hors du propriétaire : c'est un second appel payant, et seulement après un vrai débrief. */
    try{
      if(typeof _dbfPoserDansHistorique==='function') _dbfPoserDansHistorique(reply, instr);
      if(coachHistory.length>=4 && S.url && S.email && typeof _saveCoachMemory==='function')_saveCoachMemory();
    }catch(e){}
  }catch(e){
    if(typeof _dbfQuitte!=='undefined' && _dbfQuitte) return;   // la page s'en va : l'analyse est INTERROMPUE, pas ratée
    // Échec → rien n'est enregistré ; on le DIT et on propose un nouvel essai, qui sera un nouveau clic.
    /* D-170 : « Rien n'est enregistré » pouvait se lire « ta SÉANCE n'est pas enregistrée » — elle l'est, depuis la fin de séance ; c'est l'ANALYSE qui manque, on le dit. */
    if(_dbfSlotEst(slot,sid)) slot.innerHTML=avec('\u26a0\ufe0f Milo n\'a pas pu analyser ta séance. Ta séance, elle, est bien enregistrée.',true);
  }finally{
    _dbfActifs.delete(String(sid));   // D-170 (CE lot M) : l'opération est TERMINÉE (réponse, échec, délai, exception) — c'est CELA, et rien d'autre, qui rend la main à la mise à jour
    if(typeof _dbfQuitte!=='undefined' && _dbfQuitte) return;   // laisser « en vol » : la page suivante dira « interrompue »
    _dbfVolRetirer(sid);   // seulement CETTE séance (une autre peut être en vol, E5)
    try{ if(typeof renderSessions==='function' && document.getElementById('sess-list')) renderSessions(); }catch(e){}
    try{ if(typeof _majRefresh==='function') _majRefresh(); }catch(e){}   // D-170 : le verrou « briefing en cours » vient de se lever → l'avis de mise à jour peut paraître (hors Accueil, jamais sur le récapitulatif encore ouvert)
  }
}

// ── Niveau évolutif (débutant → intermédiaire → confirmé) ─────────────
// Promotion automatique selon le nombre de séances OU l'atteinte d'un standard de force.
// N'agit que si un niveau a été déclaré (onboarding ou profil) et pas déjà "confirmé".
function _checkLevelUp(hasPr){
  if(!S.level||S.level==='confirme')return;
  const bw=S.bw||0;
  const nSess=_seancesTrain().length;   // 🚶 sans les activités (`_estAutre`) : le niveau se juge sur l'entraînement
  const rm=n=>{const p=S.prs&&S.prs[n];return p&&p.rm1?p.rm1:0;};
  const sq=rm('Squat à la Barre'),dc=rm('Développé Couché'),sdt=rm('Soulevé de Terre');
  let target=null,from='';
  if(S.level==='debutant'){
    // → Intermédiaire : ~20 séances OU un Big 3 à ≥1× le poids de corps
    if(nSess>=20 || (bw>0 && (sq>=bw||dc>=bw||sdt>=bw))){target='intermediaire';from='débutant';}
  }else if(S.level==='intermediaire'){
    // → Confirmé : ~75 séances OU standard avancé (Squat 1.5× / DC 1.25× / SDT 1.75× le poids de corps)
    if(nSess>=75 || (bw>0 && (sq>=bw*1.5||dc>=bw*1.25||sdt>=bw*1.75))){target='confirme';from='intermédiaire';}
  }
  if(!target)return;
  S.level=target;S.levelAuto=true;persist();
  const lbl=target==='intermediaire'?'Intermédiaire':'Confirmé';
  // Message de félicitation, décalé pour ne pas se cumuler avec le toast de fin / le popup PR
  setTimeout(()=>toast(`🎉 Bravo ! Tu n'es plus ${from} — tu passes ${lbl} !`,'success'),hasPr?4400:1700);
}

function _showSaveError(){
  const el=document.getElementById('log-finish');if(!el)return;
  el.innerHTML=`<div style="margin-top:12px;background:rgba(255,45,85,.10);border:1.5px solid var(--red);border-radius:14px;padding:16px;">
    <div style="font-weight:700;color:var(--red);margin-bottom:6px;">⚠️ Impossible d'enregistrer la séance</div>
    <div style="font-size:13px;color:var(--t2);margin-bottom:12px;">Stockage plein. Ta séance est <strong>toujours là</strong> — libère de l'espace puis réessaie, ou note tes données avant de fermer.</div>
    <button class="btn btn-red" onclick="terminerSeance()" style="width:100%;">🔄 Réessayer</button>
    <button class="btn btn-bg2" onclick="this.closest('div[style]').remove();" style="width:100%;margin-top:8px;">Continuer la séance</button>
  </div>`;
}

// ─── REST TIMER ──────────────────────────────────────────────
// Source de vérité : restStartTs (timestamp) + restTot (durée)
let restIv=null,restTot=120,restStartTs=0;
let _pillIv=null; // interval dédié pill hors écran séance
let _restBeeped=false;
let _restDoneCb=null;
let _countdownSecs=new Set(); // secondes 5..1 déjà vibrées
let _cdownActive=false,_cdownAutoClose=null,_cdownColorTimer=null,_cdownPendingCb=null; // overlay décompte final
let _cdownBeepedSecs=new Set(),_cdownGoDone=false; // vibration overlay
const _isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);

function _restLeft(){
  if(!restStartTs)return 0;
  return restTot-Math.floor((Date.now()-restStartTs)/1000);
}
/* ⏹️ 15 MIN APRÈS LA FIN THÉORIQUE DU REPOS, IL EST ABANDONNÉ — APP OUVERTE OU FERMÉE (décision de Michel, 22/10/2026
   après-midi — SEANCE-REPOS-01, docs/SEANCE-REPOS-01.md).
   Repos de 2 min parti à 15 h 00 : décompte jusqu'à 15 h 02, dépassement affiché en négatif jusqu'à 15 h 17, abandonné et
   effacé à partir de 15 h 17 — compté depuis `restStartTs + restTot`, jamais depuis le dernier affichage.
   Un seul propriétaire pour ce nombre : `_restTick` (l'arrêt, app ouverte), `_updPill` (la pilule s'efface) et
   `_reposReprendre` (rien n'est repris au-delà, app rouverte) le lisent tous les trois — une seule règle, quel que soit le chemin.
   ⛔ Son histoire, gardée (R30) : 900 (15 min, ft-v1030, un choix de construction de Claude, app ouverte seulement) →
   300 (5 min, décision du 22/10 au matin, appliquée ouverte ET fermée) → 900 (15 min, nouvelle décision validée du 22/10
   après-midi, ouverte ET fermée). Ce nombre ne touche ni les durées de repos prévues (programmes, préréglages), ni les
   calories : le moteur calorique ne lit pas le chrono de repos (voir `calcSessionCalories`, app.js). */
const REST_DEPASSEMENT_MAX = 900;
/* « +15 s » ne fait jamais dépasser 10 min de restant. Un seul propriétaire pour ce nombre : `addRT` (le plafond) et
   `_reposReprendre` (un restant au-delà ne peut pas venir de l'app : la valeur est douteuse). */
const REST_PLUS_MAX = 600;

// ─── AUDIO : AUCUN ───────────────────────────────────────────
// ⚠️ Le timer est 100% SILENCIEUX (vibration + visuel uniquement).
// Ne JAMAIS créer d'AudioContext ni d'élément Audio ici : sur iPhone,
// la simple CRÉATION d'un contexte audio coupe la musique de fond de
// l'utilisateur (Spotify/Apple Music) sans jamais la relancer.
// Historique : bips synthétiques + countdown.wav retirés (ft-v166),
// tentative mp3 tick-tock/bell annulée (ft-v163→v165).

// ─── PILL FLOTTANTE ──────────────────────────────────────────
function _updPill(){
  const pill=document.getElementById('rest-pill');
  if(!pill)return;
  const active=!!restIv&&window._curScreen!=='log';
  pill.classList.toggle('show',active);
  if(!active)return;
  const left=_restLeft();
  const pillTime=document.getElementById('rest-pill-time');
  const pillFill=document.getElementById('rest-pill-fill');
  if(!pillTime||!pillFill)return;
  /* ⚠️ ELLE NE DISPARAÎT PLUS À ZÉRO (14/08/2026) — même raison que le chrono principal :
     le dépassement est précisément ce qu'on veut voir. Elle s'efface 15 min après la fin du
     repos (`REST_DEPASSEMENT_MAX`, décision de Michel du 22/10 après-midi — 15 min jusqu'au 22/10, puis 5 min le 22/10
     au matin, puis de nouveau 15 min, app ouverte ou fermée). */
  if(left<=-REST_DEPASSEMENT_MAX){pill.classList.remove('show');return;}
  const _dep=left<0, _abs=Math.abs(left);
  const m=Math.floor(_abs/60),s=_abs%60;
  pillTime.textContent=(_dep?'+':'')+`${m}:${s.toString().padStart(2,'0')}`;
  const pct=Math.max(0,Math.min(100,left/restTot*100));
  pillFill.style.width=pct+'%';
  const c=_dep?'var(--gold)':pct>50?'var(--sea)':pct>20?'var(--gold)':'var(--red)';   // D-085 : Cobalt pendant le repos
  pillFill.style.background=c;
  pill.style.borderColor=pct>50?'var(--sea-a2)':pct>20?'rgba(255,214,0,.4)':'rgba(255,106,115,.7)';
}

function _restTick(){
  const left=_restLeft();
  // Overlay décompte final : 10 dernières secondes (si repos > 10s).
  // Affiché sur TOUS les écrans (retour Michel : le décompte manquait quand on discute avec Milo)
  // — l'overlay est plein écran (z-index 9999), il couvre n'importe quel écran ; tap/Passer pour fermer.
  /* ⏱️ UNE FENÊTRE, PAS UNE ÉGALITÉ STRICTE (15/08/2026)
     Michel : *« si je ne suis pas dans l'application… je n'ai pas le chrono final de 10 à zéro,
     et donc je ne peux pas cliquer sur GO »*.
     LA CAUSE tenait à `left===10` : le décompte ne s'ouvrait QUE si un tick tombait exactement
     sur la 10ᵉ seconde. Dans l'app c'est garanti (le tick est à 250 ms, la valeur 10 passe quatre
     fois) — mais dès que l'app part en arrière-plan, **le navigateur gèle les minuteurs**. On sort
     à 40 s restantes, on revient à 6 : la valeur 10 n'est JAMAIS passée, l'overlay ne s'ouvre pas,
     et l'écran GET/GO n'existe donc pas. *Rien ne plante : le repos se termine en silence.*
     ⚠️ Et c'est précisément le moment où on a le plus besoin de l'écran — téléphone dans la poche
     ou dans la main sur autre chose, c'est le seul signal qui dit « c'est reparti ».
     LE REMÈDE : on ouvre le décompte dès qu'on se trouve DANS la fenêtre des 10 dernières
     secondes, quel que soit le tick qui nous y amène. `_cdownActive` empêche déjà la réouverture.
     ⚠️ On n'ouvre pas au-delà de 0 : un repos déjà terminé n'affiche pas un « GO » en retard —
     le dépassement se lit sur le chrono en négatif (ft-v851), qui est le bon repère. */
  if(left<=10&&left>0&&!_cdownActive&&restTot>10)_showRestCountdown();
  if(_cdownActive)_updateRestCountdown();
  // Décompte 5..1 : vibrations courtes (aucun son)
  if(left>0&&left<=5&&!_countdownSecs.has(left)){
    _countdownSecs.add(left);
    if(navigator.vibrate)navigator.vibrate(60);
  }
  /* ⏳⏳ LE REPOS EST UN MAXIMUM, PAS UN COMPTE À REBOURS (27/08/2026, ft-v1030)
     Décision de Michel : *« on peut repartir avant, c'est autorisé »*. Elle vient des 6
     programmes de sa coach, où la colonne s'intitule littéralement **« Repos maximum »** et
     porte des PLAGES (« 45 sec max », « 1 à 2 min »), jamais un chiffre à respecter.
     *« Reste 30 s » et « il te reste au plus 30 s » ne se lisent pas pareil : le second
     autorise à repartir avant, et il rend le DÉPASSEMENT informatif.*

     ⛔⛔ ON NE S'ARRÊTE PLUS À ZÉRO — et c'est enfin ce que ft-v851 voulait faire.
     ⚠️ MESURÉ AVANT DE TOUCHER AU CODE, sur les deux chemins (repos court sans overlay, repos
     long avec) : le chrono s'arrêtait bel et bien à 0:00, barre masquée, `restIv` vidé.
     👉 ft-v851 (14/08, idée de Michel) avait retiré les bornes `Math.max(0, …)` des DEUX
     fonctions d'AFFICHAGE (`updRest`, `_updPill`) **sans jamais toucher à ce `_restTick`**, qui
     appelait `stopRest()` ici même. *Les afficheurs savaient montrer du négatif ; plus personne
     ne les appelait.* La fonctionnalité n'a donc jamais tourné — famille « le correctif posé
     d'un seul côté » (`BUGS.md`). C'est le geste qui manquait, pas une idée neuve.

     ⛔ CE QUI NE CHANGE PAS, exprès : la vibration de fin, l'écran GO et son cycle de couleurs
     restent le signal « c'est reparti ». On ajoute une information, on n'enlève pas un repère.
     ⚠️ ET LE CALLBACK SUPERSET PART EXACTEMENT UNE FOIS — `_restBeeped` le garantit, et il est
     détaché (`_restDoneCb=null`) au moment où on le confie, pour qu'aucun autre chemin ne
     puisse le rejouer. Vérifié : aucun de ces callbacks ne relance un repos (ce sont des
     déplacements d'écran), donc l'ordre fermeture → callback est sans effet de bord. */
  if(left<=0&&!_restBeeped){
    _restBeeped=true;
    if(navigator.vibrate)navigator.vibrate([300,100,300,100,400]);
    if(_cdownActive){
      // Overlay GO visible : il reste affiché (vert persistant + cycle couleurs). Le callback
      // superset se déclenche à la FERMETURE (tap/Passer), pas automatiquement.
      _cdownPendingCb=_restDoneCb; _restDoneCb=null;
    }else if(_restDoneCb){
      const cb=_restDoneCb;_restDoneCb=null;setTimeout(cb,400);
    }
    // ⛔ AUCUN `return` ICI : le dépassement est précisément ce qu'on veut voir.
  }
  /* ⏹️ L'ARRÊT DE SÉCURITÉ, ET IL N'A QU'UN SEUL PROPRIÉTAIRE (R2) : au-delà de ce délai le repos
     est abandonné — un chrono qui tourne toute la nuit n'informe personne. `_updPill` employait déjà
     ce nombre en dur de son côté ; il le lit maintenant ici, pour que les deux ne puissent pas
     diverger. Depuis SEANCE-REPOS-01 il vaut 15 min (décision de Michel), et `stopRest()` efface
     aussi l'état rangé dans la séance (`_reposMemoriser`). */
  if(left<=-REST_DEPASSEMENT_MAX){ stopRest(); return; }
  updRest();
  _updPill();
}

function saveExNote(ei,val){if(S.wkt?.exs?.[ei]!==undefined){S.wkt.exs[ei].note=val||'';persist();}}

// ── OVERLAY DÉCOMPTE FINAL ────────────────────────────────────────────
// Format « N reps à X kg » (cohérent avec l'affichage reps→kg des programmes,
// demande Christophe). Gère les cas sans poids (poids du corps) / sans reps.
function _fmtNextSet(info){
  if(!info)return '';
  const r=info.reps, k=info.kg;
  if(r&&k) return r+' reps à '+k+' kg';
  if(r) return r+' reps';
  if(k) return k+' kg';
  return '';
}
function _nextSetInfo(){
  const exs=S.wkt&&S.wkt.exs;
  if(!exs||!exs.length)return null;
  const cur=_expandedEx;
  const _row=(ex,si)=>{const set=ex.sets[si];return{name:ex.name,num:si+1,kg:set.kg||'',reps:set.maxi?'max':(set.reps||'')};};
  // 1) Prochaine série NON faite dans l'exercice en cours
  if(exs[cur]){const si=exs[cur].sets.findIndex(s=>!s.done);if(si>=0)return _row(exs[cur],si);}
  // 2) Sinon (exercice terminé) → 1re série non faite de l'exercice suivant (puis n'importe lequel restant)
  const order=[];
  for(let i=(cur||0)+1;i<exs.length;i++)order.push(i);
  for(let i=0;i<exs.length;i++)if(i!==cur&&order.indexOf(i)<0)order.push(i);
  for(let k=0;k<order.length;k++){const ex=exs[order[k]];const si=ex.sets.findIndex(s=>!s.done);if(si>=0)return _row(ex,si);}
  return null;
}
// ─── Cadran à segments du décompte final (style timer digital) ───────
const _CDOWN_TICKS=44;
function _cdownTickColor(i){
  const t=i/(_CDOWN_TICKS-1); // 0 (haut) → 1 (fin) : vert → jaune → orange → rouge
  if(t<0.34) return '#28E070';
  if(t<0.58) return '#B7DE00';
  if(t<0.80) return '#FF9500';
  return '#FF3B30';
}
function _buildCdownTicks(){
  const svg=document.getElementById('rcd-svg');
  if(!svg||svg.getAttribute('data-ticks'))return;
  svg.setAttribute('data-ticks','1');
  while(svg.firstChild)svg.removeChild(svg.firstChild);
  const cx=100,cy=100,rI=64,rO=88,NS='http://www.w3.org/2000/svg';
  for(let i=0;i<_CDOWN_TICKS;i++){
    const a=(-90+i*(360/_CDOWN_TICKS))*Math.PI/180;
    const ln=document.createElementNS(NS,'line');
    ln.setAttribute('x1',(cx+rI*Math.cos(a)).toFixed(1));
    ln.setAttribute('y1',(cy+rI*Math.sin(a)).toFixed(1));
    ln.setAttribute('x2',(cx+rO*Math.cos(a)).toFixed(1));
    ln.setAttribute('y2',(cy+rO*Math.sin(a)).toFixed(1));
    ln.setAttribute('stroke-width','5.5');
    ln.setAttribute('stroke-linecap','round');
    ln.setAttribute('stroke','rgba(255,255,255,.09)');
    svg.appendChild(ln);
  }
}
function _paintCdownTicks(litCount){
  const svg=document.getElementById('rcd-svg');if(!svg)return;
  const ln=svg.querySelectorAll('line');
  for(let i=0;i<ln.length;i++) ln[i].setAttribute('stroke', i<litCount?_cdownTickColor(i):'rgba(255,255,255,.09)');
}
function _showRestCountdown(){
  if(_cdownActive)return;
  _cdownActive=true;
  _cdownBeepedSecs=new Set();_cdownGoDone=false;
  const ov=document.getElementById('ov-rest-countdown');
  if(!ov)return;
  const info=_nextSetInfo();
  const nameEl=document.getElementById('rcd-ex-name');
  const nextNumEl=document.getElementById('rcd-next-num');
  const nextDetailEl=document.getElementById('rcd-next-detail');
  if(nameEl)nameEl.textContent=info?info.name:'';
  if(nextNumEl)nextNumEl.textContent=info?'Série '+info.num:'';
  if(nextDetailEl)nextDetailEl.textContent=_fmtNextSet(info);
  // Fond sombre garanti à chaque ouverture (l'inline HTML #0e1016 avait pu être effacé par un GO précédent)
  ov.style.background='#0e1016';ov.style.transition='';ov.classList.remove('go-cycle');
  /* ⛔⛔ LE DÉPASSEMENT DU REPOS PRÉCÉDENT NE DOIT PAS SURVIVRE (ft-v1075), et mon témoin ⑤ a
     trouvé que SI. Je croyais le libellé repeint à chaque tick : il ne l'est que dans la branche
     `left<=0`. Un repos neuf (left>0) le laissait donc tel quel — « C'EST REPARTI · +2 min 15 »
     affiché sur un décompte qui vient de démarrer. *Exactement la famille du mode de sélecteur de
     ft-v1073 : un état qui survit à son geste ment sur le suivant.* On le remet ici, à côté du
     fond, qui est là pour la même raison. */
  const _lab=document.getElementById('rcd-label'); if(_lab)_lab.textContent='';
  ov.style.display='block';
  _updateRestCountdown();
}
/* ⏱️ « depuis combien de temps » — un seul propriétaire du format (R2) : l'écran GO et la
   pilule doivent dire la MÊME durée, sinon deux compteurs du même dépassement divergent. */
function _fmtDepassement(sec){
  const s=Math.max(0,Math.round(sec));
  if(s<60) return s+' s';
  const m=Math.floor(s/60), r=s%60;
  return m+' min'+(r?(' '+String(r).padStart(2,'0')):'');
}

function _updateRestCountdown(){
  if(!_cdownActive)return;
  const left=_restLeft();
  // Vibration seule : intense sur 3-2-1, GO final
  if(left>0&&left<=3&&!_cdownBeepedSecs.has(left)){
    _cdownBeepedSecs.add(left);
    if(navigator.vibrate)navigator.vibrate(80);
  }
  if(left<=0&&!_cdownGoDone){
    _cdownGoDone=true;
    if(navigator.vibrate)navigator.vibrate([200,60,200,60,300]);
    // Écran vert « GO » — reste vert jusqu'au tap (filet visuel mode silencieux)
    const _ov=document.getElementById('ov-rest-countdown');
    if(_ov){_ov.style.transition='background .22s';_ov.style.background='#00e676';}
    // Après 5 s sans tap : cycle de couleurs (attrape-l'œil, on rappelle que c'est reparti)
    if(_cdownColorTimer)clearTimeout(_cdownColorTimer);
    _cdownColorTimer=setTimeout(()=>{
      const o=document.getElementById('ov-rest-countdown');
      if(o&&_cdownActive){o.style.transition='';o.style.background='';o.classList.add('go-cycle');}
    },5000);
  }
  _buildCdownTicks();
  const numEl=document.getElementById('rcd-num');
  const labelEl=document.getElementById('rcd-label');
  if(left<=0){
    /* ⏱️ LE DÉPASSEMENT S'AFFICHE ICI, ET IL LE FAUT (31/08/2026, ft-v1075).
       Michel : *« le chrono négatif ne fonctionne pas »*.
       ⛔⛔ IL FONCTIONNAIT — mais cet écran le CACHAIT. L'overlay GO remplace le nombre par
       « GO » et **reste jusqu'au tap** (c'est voulu : c'est le filet visuel en mode silencieux).
       Résultat : téléphone dans la poche, on revient et on lit « GO » — *sans savoir si ça fait
       20 secondes ou 4 minutes*. Or c'est EXACTEMENT ce que le chrono négatif devait dire.
       👉 Le « GO » reste (c'est le signal qu'on cherche du coin de l'œil), et le dépassement
       s'écrit **dessous**, en petit. On ajoute une information, on n'en retire aucune.
       ⛔ RIEN PENDANT LA 1ʳᵉ SECONDE : afficher « +0 s » à l'instant du GO serait du bruit sur
       le seul moment où l'écran doit être lisible d'un coup d'œil. */
    if(labelEl){labelEl.textContent="C'EST REPARTI";labelEl.style.color='rgba(255,255,255,.9)';}
    if(numEl){numEl.textContent='GO';numEl.style.fontSize='80px';numEl.style.color='#fff';}
    /* ⚠️ IL VIT DANS LE LIBELLÉ, PAS DANS UN ÉLÉMENT À PART — trouvé À LA CAPTURE, invisible à
       tout test de chaîne : glissé après le « GO », il tombait **à gauche, par-dessus l'anneau**.
       Le texte était correct, sa POSITION ne l'était pas. Dans la ligne qui dit déjà « C'EST
       REPARTI », il est centré par construction et il se lit d'un trait. *Un élément de moins,
       c'est aussi une mise en page de moins à se tromper.* */
    const dep=-left;                                  // secondes écoulées depuis le GO
    if(labelEl) labelEl.textContent = dep>=1
      ? ("C'EST REPARTI · +"+_fmtDepassement(dep)) : "C'EST REPARTI";
    _paintCdownTicks(0);
    return;
  }
  // Cadran à segments : le nombre de traits allumés = temps restant (10s → plein)
  const litCount=Math.max(1,Math.round(left/10*_CDOWN_TICKS));
  _paintCdownTicks(litCount);
  const color=left<=3?'#FF3B30':left<=6?'#FF9500':'#28E070';
  // Police adaptée au nombre de chiffres : « 10 » (2 chiffres) plus petit pour
  // ne pas déborder sur l'anneau (retour Christophe) ; 1→9 restent bien gros.
  if(numEl){numEl.textContent=left;numEl.style.fontSize=(left>=10?'82px':'110px');numEl.style.color=color;}
}
// Tap sur l'overlay ou bouton Passer :
// - pendant le décompte (avant 0) → skip anticipé = fin immédiate du repos (timer + pastille effacés)
// - après le GO → simple fermeture de l'écran (timer déjà arrêté)
/* ⏹️ LE TAP ARRÊTE TOUT, DANS LES DEUX CAS (ft-v1030).
   Avant, la branche « GO déjà passé » ne fermait que l'overlay — c'était suffisant parce que
   `_restTick` avait DÉJÀ arrêté le chrono à zéro. Maintenant qu'il continue (le repos est un
   maximum), ne fermer que l'overlay laisserait le compteur tourner derrière.
   ⭐ `stopRest()` fait les deux dans le bon ordre : il ferme l'overlay — ce qui déclenche le
   callback superset mis de côté — puis coupe le chrono. */
function _cdownTap(){ stopRest(); }
function _closeRestCountdown(){
  if(!_cdownActive)return;
  _cdownActive=false;
  if(_cdownAutoClose){clearTimeout(_cdownAutoClose);_cdownAutoClose=null;}
  if(_cdownColorTimer){clearTimeout(_cdownColorTimer);_cdownColorTimer=null;}
  const ov=document.getElementById('ov-rest-countdown');
  if(ov){ov.style.display='none';ov.style.background='#0e1016';ov.style.transition='';ov.classList.remove('go-cycle');} // remet le fond sombre (jamais vide → jamais transparent)
  // reset pour la prochaine fois
  const labelEl=document.getElementById('rcd-label');
  const numEl=document.getElementById('rcd-num');
  if(labelEl){labelEl.textContent='REPRISE DANS';labelEl.style.color='';}
  if(numEl){numEl.style.fontSize='110px';numEl.style.color='#FF6C00';}
  // Callback superset différé (avance à l'exo suivant) — exécuté à la fermeture de l'écran GO
  const _cb=_cdownPendingCb;_cdownPendingCb=null;
  if(_cb)try{_cb();}catch(e){}
}
// ─────────────────────────────────────────────────────────────────────

function startRest(sec){
  stopRest();restTot=sec;restStartTs=Date.now();_restBeeped=false;
  _countdownSecs=new Set();
  const bar=document.getElementById('rest-bar');
  bar.classList.add('show');
  /* 💪 ft-v1038 : la cible déposée par `toggleSet` est consommée ICI — après le `stopRest()`
     ci-dessus, qui vient justement de vider `_rirCible`. Une seule fois : elle ne survit pas
     au repos suivant. */
  /* ⛔ LE CONTRAT D'ORIGINE EST GARDÉ : une seule série → l'objet `{ei,si}` comme avant ; une LISTE
     seulement quand plusieurs séries d'un superset attendent leur question (24/09/2026). */
  _rirCible=Array.isArray(_rirPending)?(_rirPending.length>1?_rirPending:(_rirPending[0]||null)):_rirPending;
  _rirPending=null;
  _restConsigneMontrer();        // IMPORT-IA-FIDELITE-01 : la consigne écrite (une plage) de la série dont le repos démarre
  updRest();_updPill();_renderRirRow();
  restIv=setInterval(_restTick,250);
  if(_pillIv)clearInterval(_pillIv);
  _pillIv=setInterval(_updPill,500);
  _reposMemoriser();             // SEANCE-REPOS-01 : le repos est rangé dans la séance active (il survit à une fermeture)
  setTimeout(_dockDegager,80);   // UX SÉANCE : affichage seul — la série suivante ne reste pas sous le dock
}
/* 🏋️ UX SÉANCE (16/10/2026, cadrage validé) — LE DOCK DE REPOS NE CACHE JAMAIS LA SÉRIE SUIVANTE.
   Le repos s'affiche en bas, au-dessus de la barre de navigation, SANS pousser la liste (la barre collante d'avant la
   décalait à chaque série). Le prix connu : il peut recouvrir le bas de l'écran. Donc, quand un repos démarre, si la
   prochaine série à faire de l'exercice ouvert tombe sous le dock, on fait défiler juste ce qu'il faut pour la poser
   au-dessus. ⛔ LECTURE SEULE DE L'ÉCRAN : ni `S.wkt`, ni le chrono (`restIv`/`restStartTs`) ne sont touchés.
   Lancé APRÈS le rendu (`toggleSet` redessine les cartes juste après `startRest`). */
function _dockDegager(){
  try{
    if(window._curScreen!=='log') return;
    const bar=document.getElementById('rest-bar'), sc=document.getElementById('s-log');
    if(!bar||!sc||!bar.classList.contains('show')) return;
    // La série SUIVANTE = la 1ʳᵉ non faite APRÈS celle qu'on vient de valider (la cible du RIR, posée par `toggleSet`).
    // Exercice fini → rien à faire ici : l'avance au suivant (fin du repos, `_restDoneCb`) fait défiler d'elle-même.
    const cib=Array.isArray(_rirCible)?_rirCible[_rirCible.length-1]:_rirCible; if(!cib) return;
    const ex=S.wkt&&S.wkt.exs&&S.wkt.exs[cib.ei]; if(!ex) return;
    const k=(ex.sets||[]).findIndex((x,i)=>i>cib.si&&x&&!x.done); if(k<0) return;
    const ligne=document.getElementById('sr-'+cib.ei+'-'+k); if(!ligne) return;
    const haut=bar.getBoundingClientRect().top-12, r=ligne.getBoundingClientRect();
    if(r.bottom>haut) sc.scrollTop+=Math.ceil(r.bottom-haut);
  }catch(e){}
}
/* 🔎 D-174 (bug iPhone du 16/11/2026) — APRÈS UN PINCH-ZOOM, LE DOCK (ET SON RIR) RESTE DANS LE BAS DE LA PAGE, HORS DE L'ÉCRAN.
   Mesuré en Chromium 390×844 (page agrandie ×2, `Emulation.setPageScaleFactor`) : le dock est en `position:fixed`, donc posé sur
   la page ENTIÈRE, pas sur la partie qu'on regarde. À ×2 la fenêtre visible ne couvre que 195×422 px de la page : le dock (y 590 → 760)
   est tout entier dehors, et le RIR — sa rangée la plus basse — est la dernière chose à y revenir (à ×1,3 la rangée du haut se voit
   encore, pas le RIR : c'est exactement ce que Michel décrit). ⛔ On NE DÉSACTIVE JAMAIS le zoom (`user-scalable`, `maximum-scale` :
   accessibilité) ; on fait suivre le dock à la fenêtre visible. Tant que le zoom est ×1, RIEN ne change (la classe n'est pas posée,
   aucun style en ligne) : le dock reste exactement où il était, le bouton central aussi (règle d'or #9).
   ⚠️ CE QUI N'EST PAS PROUVÉ : la cause exacte sur iPhone (le geste de défilement n'a pas pu être rejoué en Chromium — le pan tactile
   synthétique ne déplace pas la fenêtre visible, même sur une page témoin vide). La géométrie ci-dessus, elle, est mesurée. Le correctif
   ne dépend pas du geste : il place le dock DANS la fenêtre visible. Validation iPhone obligatoire avant clôture.
   ⛔ Affichage seul : aucun accès au moteur du repos (`startRest`/`updRest`/`restIv`), aucune donnée. Même dimension visuelle qu'à ×1
   (le dock est contre-échelonné de 1/zoom) : mêmes boutons, mêmes cibles tactiles. */
function _dockSuivreZoom(){
  try{
    const bar=document.getElementById('rest-bar'), v=window.visualViewport; if(!bar||!v) return;
    const z=!!(v.scale>1.02&&bar.classList.contains('show'));
    bar.classList.toggle('vv-zoom',z);
    if(!z){ bar.style.transform=''; return; }                      // ×1 : le style d'origine (CSS) reprend, comme avant
    const s=v.scale, w=bar.offsetWidth, h=bar.offsetHeight;        // tailles NON transformées
    bar.style.transform='translate('+(v.offsetLeft+(v.width-w/s)/2)+'px,'+(v.offsetTop+v.height-(h+12)/s)+'px) scale('+(1/s)+')';
  }catch(e){}
}
(function(){
  let t=0; const aller=()=>{ if(t) return; t=requestAnimationFrame(()=>{ t=0; _dockSuivreZoom(); }); };
  if(window.visualViewport){ window.visualViewport.addEventListener('resize',aller); window.visualViewport.addEventListener('scroll',aller); }
  const bar=document.getElementById('rest-bar');                    // le dock apparaît / change de hauteur (RIR) : on le replace
  if(bar&&typeof ResizeObserver!=='undefined') new ResizeObserver(aller).observe(bar);
})();

/* ── LE CHRONO CONTINUE EN NÉGATIF (14/08/2026, idée de Michel) ────────────────────────
   *« faudrait peut-être qu'il continue en chiffre négatif jusqu'à ce que la personne
   appuie »*. Il s'arrêtait à 0:00 (`Math.max(0, …)`) : le dépassement était invisible.
   ⭐ POURQUOI C'EST UTILE MAINTENANT : l'analyse croisée Garmin × app du 14/08 a montré que
   le repos RÉELLEMENT pris vaut 2 à 3 fois le repos RÉGLÉ (+35 min par séance en médiane).
   Le voir en direct, c'est reprendre la main dessus.
   ⚠️ ET ÇA NE CHANGE RIEN À LA MESURE : les calories ne s'appuient pas sur ce chrono mais sur
   l'heure de chaque série validée (`set.at`, ft-v835). C'est délibéré, et c'est Michel qui en
   a donné la raison : *« ça peut arriver qu'on démarre une série sans appuyer sur ce fameux
   chrono »*. Un système accroché au bouton serait à la merci de ça ; accroché à la série
   validée, il ne l'est pas. */
function updRest(){
  const bar=document.getElementById('rest-bar');
  const timeEl=document.getElementById('rest-time');
  const fillEl=document.getElementById('rest-fill');
  if(!timeEl||!fillEl)return;
  const reste=_restLeft();                 // peut être NÉGATIF : c'est tout l'intérêt
  const dep=reste<0;
  const abs=Math.abs(reste);
  const m=Math.floor(abs/60),s=abs%60;
  timeEl.textContent=(dep?'+':'')+`${m}:${s.toString().padStart(2,'0')}`;
  /* 🏷️ LE « + » DOIT DIRE CE QU'IL EST (ft-v1030) — sans libellé, un chrono qui repart à
     « +0:12 » se lit comme un bug, ou pire comme un retard qu'on serait en train de prendre.
     ⛔ ET LE MOT COMPTE : « au-delà de ton repos max » informe ; « tu as dépassé » accuse. On
     dit le fait, la personne conclut (R29 : informer sans décider — un repos plus long n'est
     pas une faute, c'est parfois exactement ce qu'il faut).
     ⛔ RIEN AVANT ZÉRO : une mention à chaque repos deviendrait du bruit qu'on ne lit plus
     (R19/R25). L'information n'apparaît qu'au moment où elle est nouvelle.
     ⛔⛔ ET ELLE A SON PROPRE EMPLACEMENT — j'ai failli l'écrire dans `#rest-label`, qui porte
     DÉJÀ « Échauffement », « Récup. à l'échec », « Abdos », « 📈 Pyramide + » et « ⏭️ Ensuite :
     … », posés par `startRest` et ses appelants. Comme `updRest` tourne à chaque tick, elle les
     aurait tous effacés — en silence, sans erreur. *Un élément d'écran a un propriétaire ; on
     n'écrit pas dans celui d'un autre* (R2). */
  const overEl=document.getElementById('rest-over');
  if(overEl) overEl.textContent = dep ? 'au-delà de ton repos max' : '';
  // La barre, elle, reste bornée à 0 : une largeur négative n'a pas de sens.
  const pct=Math.max(0,Math.min(100,reste/restTot*100));
  fillEl.style.width=pct+'%';
  /* 🎨 D-085 (Michel, 17/10) : le repos QUI COURT est en bleu séance (Cobalt) ; les paliers de fin (or, rouge) et le
     dépassement (or) sont inchangés — ils disent le temps qui reste, pas la séance. */
  const c=dep?'var(--gold)':pct>50?'var(--sea)':pct>20?'var(--gold)':'var(--red)';
  const bc=dep?'rgba(255,214,0,.45)':pct>50?'var(--sea-a2)':pct>20?'rgba(255,214,0,.3)':'rgba(255,45,85,.4)';
  timeEl.style.color=c;fillEl.style.background=c;if(bar)bar.style.borderColor=bc;
  /* 🏋️ UX SÉANCE (16/10) — le dock montre la même progression sur un ANNEAU, et le total réglé à côté de « Repos ».
     Affichage seul : mêmes `pct`, `c` et `restTot` que la barre ci-dessus (rien n'est recalculé ailleurs, R2). */
  const rg=document.getElementById('rest-ring');
  if(rg){ rg.style.strokeDashoffset=String(100-pct); rg.style.stroke=c; }
  const tt=document.getElementById('rest-tot');
  if(tt){ const a=Math.max(0,Math.round(restTot)||0); tt.textContent=' · '+Math.floor(a/60)+':'+String(a%60).padStart(2,'0'); }
}

// Arrête chrono + barre + pastille SANS fermer l'overlay décompte (utilisé au GO,
// où l'overlay doit rester affiché — GO + flash — jusqu'au tap/Passer)
/* 🧭 S2 — LE DOCK DIT DE QUEL EXERCICE EST LE REPOS (arbitrage de Michel, 24/11/2026). Quand le passage automatique a déjà ouvert le mouvement suivant, le repos qui court
   est celui de l'exercice qu'on vient de TERMINER (ses −15/+15 s et « Régler » s'écrivent dans SA préférence, `S.exRestPref[_restEx]`) : sans le dire, l'écran montrerait
   un exercice et le chrono parlerait d'un autre. Trois lignes, UN SEUL AUTEUR (`#rest-suite`, comme `#rest-rir` pour la question du RIR) :
   « Repos · [exercice] » · « ⏭️ Ensuite : [suivant] » · « ＋ Série sur [exercice] » (revenir ajouter une série sans perdre le passage automatique : l'ajout est une série de
   TRAVAIL, sa validation relance `_prochainMouvement`). On garde l'OBJET de l'exercice, pas son rang : un exercice supprimé ou déplacé pendant le repos n'envoie pas l'ajout ailleurs. */
let _restSuiteEx=null;
function _restSuiteNom(n){ n=String(n||''); return _escNote(n.length>26?n.slice(0,25).trim()+'…':n); }
function _restSuiteMontrer(exFini, exSuivant){
  _restSuiteEx=exFini||null;
  const z=document.getElementById('rest-suite'); if(!z||!exFini) return;
  z.innerHTML='<div class="rs-l1">Repos · <b>'+_restSuiteNom(exFini.name)+'</b></div>'
    +(exSuivant?'<div class="rs-l2">⏭️ Ensuite : '+_restSuiteNom(exSuivant.name)+'</div>':'')
    +'<button type="button" class="rbtn rs-add" onclick="ajouterSerieDepuisDock()">＋ Série sur '+_restSuiteNom(exFini.name)+'</button>';
}
function _restSuiteEffacer(){ _restSuiteEx=null; const z=document.getElementById('rest-suite'); if(z) z.innerHTML=''; }
function ajouterSerieDepuisDock(){
  const ex=_restSuiteEx, ei=(ex&&S.wkt&&Array.isArray(S.wkt.exs))?S.wkt.exs.indexOf(ex):-1;
  if(ei<0){ _restSuiteEffacer(); return; }
  _expandedEx=ei; addSet(ei); _restSuiteEffacer();                         // `addSet` : le propriétaire de l'ajout, inchangé (reprise admissible, copie de la dernière série)
  setTimeout(()=>{ const n=(S.wkt.exs[ei]&&S.wkt.exs[ei].sets.length)||0, l=document.getElementById('sr-'+ei+'-'+(n-1)); if(l) l.scrollIntoView({behavior:'smooth',block:'center'}); },90);
}
function _stopRestTimerOnly(){
  _restSuiteEffacer();
  clearInterval(restIv);restIv=null;
  clearInterval(_pillIv);_pillIv=null;
  restStartTs=0;
  _restBeeped=false;_restDoneCb=null;_countdownSecs=new Set();
  const bar=document.getElementById('rest-bar');
  if(bar){bar.classList.remove('show');bar.style.borderColor='';}
  const lbl=document.getElementById('rest-label');if(lbl)lbl.textContent='';
  const ov=document.getElementById('rest-over');if(ov)ov.textContent='';
  /* 💪 ft-v1038 : la question du RIR n'a plus d'objet une fois le repos fini — et surtout, la
     CIBLE doit disparaître, sinon le repos suivant (démarré autrement) rouvrirait la question
     sur une série déjà passée. */
  _rirCible=null;
  _restConsigne=null; { const rc=document.getElementById('rest-consigne'); if(rc){ rc.textContent=''; rc.style.display='none'; } }   // IMPORT-IA-FIDELITE-01
  const rz=document.getElementById('rest-rir');if(rz)rz.innerHTML='';
  _updPill();
}

function stopRest(){
  _closeRestCountdown();
  _stopRestTimerOnly();
  _reposMemoriser();             // SEANCE-REPOS-01 : un repos arrêté ne doit pas revenir au prochain démarrage
}
/* ⏱️ SEANCE-REPOS-01 — LE REPOS EN COURS SURVIT À LA FERMETURE DE L'APP (22/10/2026, décisions de Michel — docs/SEANCE-REPOS-01.md).
   iOS tue souvent une PWA restée en arrière-plan : le repos vivait en mémoire seulement (`restStartTs`, `restTot`), il
   repartait donc de zéro ou disparaissait. Il est maintenant rangé DANS la séance active, avec la structure fixée par
   Michel — `S.wkt.repos = {debut, total}` — et rien d'autre : ⛔ aucune clé de stockage nouvelle, il voyage avec `ft4_wkt`.
   ⭐ UN SEUL ÉCRIVAIN (R2) : `_reposMemoriser` recopie l'état du moteur (`restStartTs`, `restTot`) ; il est appelé là où cet
   état change — `startRest`, `stopRest` (donc « Passer », le tap sur GO, la fin, l'abandon, « Vider », la pause, l'arrêt à
   15 min), −15 s / +15 s, « Régler », les préréglages. Le moteur reste la source ; `repos` n'en est que le reflet sur le disque.
   ⚠️ IL N'ÉCRIT QUE `ft4_wkt`, et seulement quand la valeur change : pas `persist()` — qui écrirait toutes les clés et
   relancerait la synchronisation à chaque −15 s, pour une donnée qui ne part jamais au cloud. Jamais en mode démo (personas
   de test : « plus aucune écriture locale »), comme `persist()`.
   ⛔ LE BROUILLON DE SECOURS NE LE PORTE PAS (décision 3 de Michel) : `persist()` l'écrit sans ce champ (state.js), et
   `finishWorkout` choisit les champs de la séance enregistrée — `repos` n'y entre pas. Milo ne le lit pas non plus : le
   contexte prend les exercices et le libellé de la séance en cours, rien d'autre (témoin C-REP-H1).
   ⛔⛔ IL N'ÉCRIT QUE LE CHAMP `repos`, DANS LA SÉANCE DU DISQUE — JAMAIS LA SÉANCE QU'IL A EN MÉMOIRE (corrigé le 22/10
   après-midi, revue de l'avenant). Il s'exécute sans geste : à l'expiration (`_restTick` → `stopRest`), un onglet resté
   ouvert en arrière-plan écrivait SA séance, périmée, par-dessus `ft4_wkt` — une séance déjà terminée dans un autre onglet
   revenait (enregistrée deux fois : volume et calories comptés deux fois) ou des séries validées entre-temps disparaissaient
   (règle d'or #3). Le filet multi-onglets existant (`_ftAutreOnglet`, state.js) ne couvre que `persist()`, déclenché par un
   geste. Donc : ① on relit `ft4_wkt` ; ② ce n'est pas la MÊME séance (`runId`, sinon départ et date) ou il n'y en a plus
   → on ne touche à rien ; ③ effacer ne retire du disque que le repos que CET onglet y croyait (un repos plus récent posé
   par l'autre onglet reste). Témoins C-REP-K1 / K2. */
function _reposMemoriser(){
  try{
    if(typeof S==='undefined'||!S.wkt) return;
    const avant=S.wkt.repos;
    if(restStartTs) S.wkt.repos={debut:restStartTs,total:restTot};
    else if(S.wkt.repos!==undefined) delete S.wkt.repos;
    else return;                                       // rien n'a changé : pas d'écriture
    if(window._demoMode) return;
    const d=JSON.parse(localStorage.getItem('ft4_wkt')||'null'), w=S.wkt;
    const meme=!!(d&&typeof d==='object'&&(d.runId&&w.runId?d.runId===w.runId:(d.startTs===w.startTs&&d.date===w.date)));
    if(!meme) return;                                  // une autre séance, ou plus de séance : rien
    if(w.repos) d.repos=w.repos;
    else if(avant&&d.repos&&d.repos.debut===avant.debut&&d.repos.total===avant.total) delete d.repos;
    else return;                                       // le disque porte un autre repos (un autre onglet) : on le laisse
    localStorage.setItem('ft4_wkt',JSON.stringify(d));
  }catch(e){}
}
/* ⏱️ LA REPRISE, AU DÉMARRAGE (appelée par app.js à la place de l'ancien `stopRest()` — voir là-bas pourquoi).
   Le repos revient à l'heure RÉELLE, jamais redémarré (décision 2 de Michel) : le moteur reprend `debut` et `total` tels
   quels, et `_restLeft()` fait le reste — en négatif s'il est déjà dépassé (le fonctionnement existant, ft-v1030).
   ⛔ RIEN N'EST REPRIS, ET LA VALEUR EST EFFACÉE, quand : la séance n'est pas réellement active (`_wktEnCours` : ouverte et
   pas en pause — une séance en pause n'a jamais de repos, `toggleWktPause` l'arrête) · la valeur est douteuse (pas un
   nombre, durée nulle ou de plus d'une heure, restant que l'app ne peut pas produire — horloge reculée : on ne devine pas,
   R29 ; ⚠️ un départ dans le futur, lui, est normal après « +15 s », voir la garde) · le repos a
   expiré (15 min après la fin théorique, `REST_DEPASSEMENT_MAX`, le même seuil que l'app ouverte).
   ⛔ PAS DE FANTÔME : un repos déjà fini ne rejoue ni la vibration de fin ni l'écran GO (`_restBeeped`) ; un repos encore
   en cours finit comme un autre (décompte des 10 dernières secondes, GO).
   ⚠️ CE QUI NE REVIENT PAS — limites écrites, hors périmètre du lot : la question du RIR de la série qui venait d'être
   validée, l'étiquette (« ⏭️ Ensuite : … », « Échauffement »…), l'avance automatique du superset ou de l'exercice suivant
   (`_restDoneCb`, une fonction en mémoire), le pas de 5 s des abdos et la mémoire de durée par exercice (`_restEx`). */
function _reposReprendre(){
  const r=(typeof S!=='undefined'&&S.wkt)?S.wkt.repos:undefined;
  const debut=(r&&typeof r==='object')?r.debut:NaN, total=(r&&typeof r==='object')?r.total:NaN;
  /* ⚠️ « HORLOGE RECULÉE » SE JUGE SUR LE RESTANT, PAS SUR LE DÉPART (corrigé le 22/10 après-midi, revue de l'avenant) :
     « +15 s » tôt dans le repos range un départ équivalent dans le futur (`addRT`) — la 1ʳᵉ version refusait tout départ à
     plus de 5 s dans le futur, et EFFAÇAIT donc ce repos si l'app se fermait dans les secondes suivantes (C-REP-D1b). Ce que
     l'app ne produit jamais, c'est un RESTANT supérieur à la durée ou au plafond de « +15 s » (`REST_PLUS_MAX`) : au-delà
     (+5 s de tolérance), la valeur ne vient pas d'elle — horloge reculée ou donnée abîmée — et on ne devine pas (R29). */
  const lisible=typeof debut==='number'&&isFinite(debut)&&typeof total==='number'&&isFinite(total)
    &&total>0&&total<=3600&&debut+total*1000<=Date.now()+(Math.max(total,REST_PLUS_MAX)+5)*1000;
  if(!lisible||!_wktEnCours()){ stopRest(); return false; }     // efface aussi une valeur douteuse ou orpheline
  restTot=total; restStartTs=debut;
  if(_restLeft()<=-REST_DEPASSEMENT_MAX){ stopRest(); return false; }   // abandonné : 15 min après la fin théorique
  _restBeeped=_restLeft()<=0;                                   // déjà fini : ni vibration ni écran GO en retard
  _countdownSecs=new Set();
  const bar=document.getElementById('rest-bar'); if(bar) bar.classList.add('show');
  updRest(); _updPill();
  if(restIv)clearInterval(restIv);
  restIv=setInterval(_restTick,250);
  if(_pillIv)clearInterval(_pillIv);
  _pillIv=setInterval(_updPill,500);
  return true;
}
let _afTimer=null;
// Après saisie des reps (1re case), auto-focus la case KG (2e case) après un court délai.
function _onRepsInput(el,ei,si){
  updateRMLive(ei,si);
  clearTimeout(_afTimer);
  if(!el.value)return;
  _afTimer=setTimeout(()=>{
    if(document.activeElement!==el)return;
    const row=document.getElementById(`sr-${ei}-${si}`);
    if(!row)return;
    const kgInp=row.querySelectorAll('.sinp')[1];
    if(kgInp){kgInp.focus();kgInp.select&&kgInp.select();}
  },700);
}
function updateRMLive(ei,si){
  const row=document.getElementById(`sr-${ei}-${si}`);
  if(!row)return;
  const _s=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si];
  if(_s&&(_pdcDe(_s)!==null||_pdcAttendu(ei,si))){ const _t=document.getElementById(`trm-${ei}-${si}`); if(_t)_t.textContent=''; return; }   // D-164 : le montant d'un lest / d'une assistance n'est pas une charge en kilos : aucun 1RM
  const inps=row.querySelectorAll('.sinp');
  const reps=parseInt(inps[0]&&(inps[0].value||inps[0].placeholder))||0;
  const kg=numFR(inps[1]&&(inps[1].value||inps[1].placeholder))||0;
  const trmEl=document.getElementById(`trm-${ei}-${si}`);
  if(trmEl)trmEl.textContent=kg&&reps?'~'+fmt(bz(kg,reps)):'';
}
let _restStep=15;
let _restEx=null;

/* 💪 LA QUESTION DU RIR, POSÉE DANS LA BARRE DE REPOS (ft-v1038)
   ⛔ `_rirCible` dit DE QUELLE(S) SÉRIE(S) on parle. Sans lui, la barre poserait la question dans le
   vide dès qu'un repos démarre pour une autre raison (bouton repos seul, enchaînement). */
let _rirCible=null;                       // {ei, si}, null — ou une LISTE de {ei, si} quand un superset en attend plusieurs
/* ⛔⛔ ET UNE CIBLE « EN ATTENTE », parce que l'ordre m'a piégé une première fois : `startRest`
   COMMENCE par `stopRest()`, qui remet la cible à null. Poser la cible avant l'appel ne servait
   donc à rien — la question ne s'affichait jamais (mesuré : 0 bouton).
   ⭐ Et il y a **cinq** `startRest` dans `toggleSet` (paliers, superset, dernier palier, cas
   normal…). Plutôt que d'en patcher cinq, `toggleSet` DÉPOSE la cible et `startRest` la
   CONSOMME : un seul endroit décide, et un repos lancé autrement (bouton repos, enchaînement)
   trouve l'attente vide — donc ne pose aucune question sur une série qui n'existe pas. */
let _rirPending=null;
/* 📝 LA CONSIGNE DE REPOS ÉCRITE (IMPORT-IA-FIDELITE-01, 02/11/2026). Un programme importé dit parfois « 3-4 min » : c'est une
   PLAGE, pas une durée. ⛔ Elle n'est jamais convertie en nombre (consigne de Michel) — mais elle ne doit pas non plus disparaître :
   avant, le texte était perdu et le chrono prenait le réglage de la personne (90 s) devant un « 3-4 min » écrit. Maintenant le
   dock DIT la consigne et « Régler » propose ses deux bornes ; la personne décide, la séance n'attend personne.
   ⭐ Même mécanique que la cible du RIR (juste au-dessus) : `toggleSet` dépose la série (`_rirPending`), `startRest` la consomme ET
   lit sa consigne ici — un seul endroit, quel que soit celui des cinq `startRest` qui s'exécute. Un repos lancé autrement
   (« Régler » sans repos en cours) ne trouve rien et n'affiche rien. */
let _restConsigne=null;                   // { txt, min, max } (secondes) de la série dont le repos court ; null sinon
function _restConsigneMontrer(){
  _restConsigne=null;
  try{
    const c=Array.isArray(_rirCible)?_rirCible[_rirCible.length-1]:_rirCible;
    const ex=c&&S.wkt&&S.wkt.exs&&S.wkt.exs[c.ei], set=ex&&ex.sets&&ex.sets[c.si];
    /* ⚠️ MIS À JOUR LE 08/11/2026 (décision de Michel) : le chrono de la série est réglé sur la BORNE BASSE de la plage (`set.rest`, posé à l'import) ET la
       consigne d'origine reste AFFICHÉE (`set.restTxt`) — avant, elle n'apparaissait que si aucun repos chiffré n'existait. Un repos chiffré qui vient d'un
       choix de la personne (éditeur) n'a pas de `restTxt` si elle a remplacé la plage par un nombre à l'import : la consigne est alors dans la note. */
    if(set&&set.restTxt){ const r=_reposLire(set.restTxt); _restConsigne={txt:String(set.restTxt),min:r.min,max:r.max,reglee:set.rest>0?set.rest:0}; }
  }catch(e){}
  const el=document.getElementById('rest-consigne');
  if(el){
    if(_restConsigne){ el.textContent='Consigne du programme : '+_restConsigne.txt+(_restConsigne.reglee?' · chrono réglé sur '+_fmtMmSs(_restConsigne.reglee):'')+(_restConsigne.min?' · touche le temps pour choisir':''); el.style.display='block'; }
    else { el.textContent=''; el.style.display='none'; }
  }
}

/* ⛔ UN SEUL AUTEUR POUR `#rest-rir` (R2) — la leçon de `#rest-label`, ce matin : `updRest`
   tourne à chaque tick et aurait effacé ce que `startRest` y met. Ici, personne d'autre
   n'écrit dans cet élément, et le rendu ne dépend que de `_rirCible`. */
function _renderRirRow(){
  const z=document.getElementById('rest-rir');
  if(!z) return;
  /* ⛔ ON NE DEMANDE PAS SUR UN ÉCHAUFFEMENT : une série de chauffe n'a pas de réserve à
     déclarer, et poser la question à chaque palier serait du bruit (R19). */
  const cibles=(Array.isArray(_rirCible)?_rirCible:(_rirCible?[_rirCible]:[])).filter(c=>{
    const st=c&&S.wkt&&S.wkt.exs&&S.wkt.exs[c.ei]&&S.wkt.exs[c.ei].sets[c.si];
    return st&&st.type!=='É'&&st.type!=='W';
  });
  if(!cibles.length){ z.innerHTML=''; return; }
  /* ⭐ PLUSIEURS SÉRIES (superset) → chaque question dit DE QUEL EXERCICE elle parle, sinon on ne
     saurait pas à qui appartient la réserve. ⛔ Une seule série → exactement l'affichage d'avant. */
  /* 🧭 S2 : la question nomme l'exercice AUSSI quand il n'est plus celui qui est ouvert — le passage automatique a déjà ouvert le suivant avant le repos, « Il t'en restait
     combien ? » sous le mauvais exercice serait ambiguë. Les cibles sont des indices `{ei,si}` : le changement d'exercice ouvert ne les déplace pas, la réponse va à la bonne série. */
  const avecNom=cibles.length>1||cibles.some(c=>c.ei!==_expandedEx);
  z.innerHTML=cibles.map(c=>_rirQuestionHtml(c,avecNom)).join('');
}
function _rirQuestionHtml(c,avecNom){
  const set=S.wkt.exs[c.ei].sets[c.si];
  const cur=_rirDeSet(set), ancien0=_rir0Ambigu(set);
  /* ⭐ L'ÉCHEC EST DÉJÀ RÉPONDU : si la série porte le tag `X`, la question n'a plus lieu d'être
     et on le DIT au lieu de redemander (R2).
     ⛔ MAIS ON NE SURLIGNE PLUS « 0 » (ft-v1154) : depuis que `_rirDeSet` rend `null` sur un X,
     aucun bouton n'est coché — et c'est VOULU. Surligner le 0 afficherait « ta réserve était de
     0 » sur une série où une répétition a été TENTÉE et n'est pas passée : c'est un cran au-delà,
     pas la même donnée (décision de Michel). Le libellé, lui, dit bien l'échec. */
  const fige=(set.type==='X');
  /* ⭐ D-093 (décision de Michel, 19/10) — « Échec » EST le tag `X` : la même donnée que la pastille de la série, posée
     d'ici ou de là. Il est donc coché quand la série est en `X`, et les autres réponses restent possibles (changer d'avis
     repasse la série en `N`). ⛔ Un ancien 0 (sans `rirV`) ne coche RIEN : il peut avoir voulu dire « échec » — on le
     dit, on ne le reclasse pas. */
  const btn=n=>{
    const on=(!fige&&cur===n&&!(n===0&&ancien0));
    /* ⛔ LE LIBELLÉ VIENT DU VOCABULAIRE, PAS D'ICI : la VALEUR envoyée à `setRir` reste le RIR
       dans les deux échelles — c'est ce qui fait qu'on ne stocke jamais deux choses (R2). */
    return `<button class="rir-b${on?' on':''}" onclick="setRir(${c.ei},${c.si},${n})">${_reserveBoutonTxt(n)}</button>`;
  };
  const btnEchec=`<button class="rir-b rir-ech${fige?' on':''}" onclick="setRir(${c.ei},${c.si},'X')" title="Une répétition tentée n'est pas passée (tag X)">Échec</button>`;
  const nom=avecNom?('<b class="rir-nom">'+String(S.wkt.exs[c.ei].name||'').replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</b> — '):'';
  let html='<div class="rir-lbl">'+nom+(fige?_reserveEchecTxt():_reserveQuestion())
    +(ancien0?' <span class="rir-anc">· noté « 0 ou échec »</span>':'')+'</div><div class="rir-row">';
  /* ⛔ L'ORDRE S'INVERSE EN RPE, exprès : le barème se lit du plus léger au maximum (6 → 10),
     et quelqu'un qui a CHOISI le RPE le lit dans ce sens. En RIR on garde l'échec en tête ; en RPE il vient après 10
     (un cran AU-DELÀ du maximum, comme le `X` est un cran au-delà de RIR 0). */
  if(_estRpe()){ for(let n=RIR_MAX;n>=0;n--) html+=btn(n); html+=btnEchec; }
  else         { html+=btnEchec; for(let n=0;n<=RIR_MAX;n++) html+=btn(n); }
  /* ⛔ ET ON PEUT RETIRER SA RÉPONSE : sans ça, un tap par erreur deviendrait une mesure
     définitive. `null` n'est pas 0, il faut pouvoir y revenir (R29). Vaut aussi pour « Échec ». */
  if(cur!==null||fige) html+='<button class="rir-b rir-x" onclick="setRir('+c.ei+','+c.si+',null)" title="Retirer">✕</button>';
  return html+'</div>';
}
/* D-093 — UNE RÉPONSE À LA FOIS : « Échec » pose le tag `X` et retire la réserve ; un chiffre (0 à 4) repasse une série
   `X` en `N` et pose `rir` + `rirV` ; « ✕ » retire tout (une série `X` redevient `N`). ⛔ Jamais un RIR 0 transformé en
   échec, ni l'inverse : chaque bascule vient d'un tap. ⚠️ La pastille de type (`cycleType`) ne touche pas au `rir`, c'est
   voulu (ft-v1154) — sa valeur revient si la série repasse en `N` par la pastille. */
function setRir(ei,si,n){
  const set=S.wkt&&S.wkt.exs&&S.wkt.exs[ei]&&S.wkt.exs[ei].sets[si];
  if(!set) return;
  if(n==='X'){ set.type='X'; delete set.rir; delete set.rirV; }
  else if(n===null){ if(set.type==='X') set.type='N'; delete set.rir; delete set.rirV; }
  else{ if(set.type==='X') set.type='N'; set.rir=Math.max(0,Math.min(RIR_MAX,Math.round(+n)||0)); set.rirV=RIR_V; }
  persist(); _renderRirRow(); renderExBlocks();
  if(navigator.vibrate)navigator.vibrate(30);
}
let _cexMusclesP=[],_cexMusclesS=[],_cexImg=null,_editingCustomExName=null;
/* D-086 : la liste des durées proposées est `_REPOS_PRESETS` (déclarée avant `toggleSet`, qui la lit). */
function _highlightRestPreset(sec){
  _REPOS_PRESETS.forEach(v=>{const b=document.getElementById('rp-'+v);if(b)b.classList.toggle('rp-active',v===sec);});
}
function setRestPreset(sec){
  if(!restStartTs){startRest(sec);return;}
  const elapsed=Math.floor((Date.now()-restStartTs)/1000);
  if(elapsed>=sec){stopRest();return;}
  // Garde restStartTs (début du repos), change seulement la cible totale
  // → _restLeft() = sec - elapsed (temps restant = cible - déjà écoulé)
  restTot=sec;_restBeeped=false;_countdownSecs=new Set();
  _reposMemoriser();             // SEANCE-REPOS-01 : la nouvelle durée survit à une fermeture
  if(_restEx){S.exRestPref=S.exRestPref||{};S.exRestPref[_restEx]=sec;persist();}
  _highlightRestPreset(sec);updRest();_updPill();
}
function addRT(s){
  if(!restStartTs)return;
  // Recalcule restStartTs pour que _restLeft() reflète la nouvelle durée
  // ⚠️ Allongé TÔT dans le repos, le restant dépasse la durée : le départ équivalent est alors DANS LE FUTUR (c'est voulu,
  //    la barre garde sa durée). `_reposReprendre` doit l'accepter — voir sa garde.
  const newLeft=Math.max(5,Math.min(_restLeft()+s,REST_PLUS_MAX));
  restStartTs=Date.now()-(restTot-newLeft)*1000;
  _reposMemoriser();             // SEANCE-REPOS-01 : −15 s / +15 s survivent à une fermeture
  updRest();
}
// ⚠️ « Skip » doit HONORER l'avance en attente, pas la jeter (ft-v825). `stopRest()` remet
// `_restDoneCb` à null : quelqu'un qui écourte son repos restait donc bloqué sur l'exercice
// terminé — exactement le geste que ft-v825 vient de supprimer, et il revenait par la porte
// de derrière. Vaut aussi pour la pyramide et le superset, qui avaient le même trou.
function skipRest(){const cb=_restDoneCb;stopRest();if(cb)cb();}

// ─── Réglage manuel du temps de repos (retour Emma, ft-v438) ──────────────────
// Ouvre un mini-éditeur min:sec → règle la durée du repos en cours (avant, on ne pouvait
// qu'ajouter/retirer 15s à répétition). Mémorise aussi la préférence pour l'exercice.
function _fmtMmSs(sec){ sec=Math.max(0,Math.round(sec)); return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'); }
function openRestEdit(){
  // IMPORT-IA-FIDELITE-01 : la consigne écrite du programme (ex. « 3-4 min »), avec SES DEUX BORNES en un geste. Rien n'est choisi
  // pour la personne : les deux boutons passent par `setRestPreset`, le même chemin que les préréglages (même mémoire d'exercice).
  const rc=document.getElementById('re-consigne');
  if(rc){
    if(_restConsigne&&_restConsigne.min&&_restConsigne.max&&restStartTs){
      rc.innerHTML='<div class="re-perso">Consigne du programme</div><div class="re-cons-txt">'+_escNote(_restConsigne.txt)+'</div>'
        +'<div class="re-presets"><button class="rbtn" id="rc-min" onclick="setRestPreset('+_restConsigne.min+');closeRestEdit()">'+_fmtMmSs(_restConsigne.min)+'</button>'
        +'<button class="rbtn" id="rc-max" onclick="setRestPreset('+_restConsigne.max+');closeRestEdit()">'+_fmtMmSs(_restConsigne.max)+'</button></div>';
      rc.style.display='block';
    }else{ rc.innerHTML=''; rc.style.display='none'; }
  }
  const mi=document.getElementById('re-min'),se=document.getElementById('re-sec');
  const left=restStartTs?Math.max(5,_restLeft()):(restTot||reposDefaut());
  if(mi)mi.value=Math.floor(left/60);
  if(se)se.value=left%60;
  const ov=document.getElementById('ov-rest-edit');if(ov)ov.classList.add('open');
  setTimeout(()=>{if(mi){mi.focus();mi.select&&mi.select();}},60);
}
function closeRestEdit(){const ov=document.getElementById('ov-rest-edit');if(ov)ov.classList.remove('open');}
function applyRestEdit(){
  const mi=parseInt(document.getElementById('re-min')?.value)||0;
  const se=parseInt(document.getElementById('re-sec')?.value)||0;
  let total=mi*60+se;
  total=Math.max(5,Math.min(total,900)); // borne : 5 s … 15 min
  if(!restStartTs){startRest(total);}
  else{
    // repart du nouveau total (compte à rebours frais depuis la valeur saisie)
    restTot=total;restStartTs=Date.now();_restBeeped=false;_countdownSecs=new Set();
    _reposMemoriser();           // SEANCE-REPOS-01 : « Régler » survit à une fermeture
    _closeRestCountdown();
    updRest();_updPill();
  }
  if(_restEx){S.exRestPref=S.exRestPref||{};S.exRestPref[_restEx]=total;persist();}
  _highlightRestPreset(total);
  closeRestEdit();
  if(typeof toast==='function')toast('Repos réglé sur '+(mi?mi+' min ':'')+(se||!mi?se+' s':''),'info');
}

// ─── EXERCISE PICKER ─────────────────────────────────────────
const _IMG=n=>`<img src="muscles/${n}.svg" style="height:46px;width:auto">`;
/* 🖼️ SEANCE-UX-IMAGES (23/10/2026, demande de Michel — docs/SEANCE-UX-IMAGES.md) — LES VIGNETTES DES GROUPES DE « CHOISIR UN
   EXERCICE ». Les 7 images du paquet de Michel, copiées À L'OCTET (empreintes SHA-256 du manifeste, témoin C-VIG-S1) sous
   `muscles/vignettes/` — ⚠️ DES NOMS NOUVEAUX, EXPRÈS : les images vivent dans un cache du téléphone qui ne se vide jamais
   (`ft-images`, sw.js) ; une image remplacée sous le même nom resterait l'ancienne chez tout le monde.
   ⛔ La taille et le recadrage du cadre ont UN propriétaire : la classe `.ex-grp-vig` (style.css) — le conteneur de la tuile
   prend la taille de l'image. Le cadre masque le liseré du haut des vignettes (fond et bord de carte de la maquette, pris dans
   le découpage : 3 à 17 lignes selon l'image) sans étirer ni recolorer — l'image est ancrée en bas.
   ⛔ MOLLETS : SA VIGNETTE EST VENUE À PART (2ᵉ paquet de Michel, 23/10 matin, `08_mollets.png`). Le 1ᵉʳ paquet n'en avait pas,
   et sa 8ᵉ image, « Corps complet », n'est utilisée NULLE PART (aucun groupe « Corps complet » ici : ce serait une catégorie
   nouvelle). Le fichier livré était une carte arrondie posée sur un grand fond BLANC (2172 × 724) : tel quel, 21 % du cadre
   aurait été blanc. Le fichier du dépôt est cette image avec le fond blanc retiré — la carte seule, 996 × 724, chaque pixel
   conservé identique à l'original (témoin C-VIG-A6 ; provenance dans docs/SEANCE-UX-IMAGES.md) — et il est ancré à 35 % de
   sa hauteur (`.ex-grp-vig-mollets`) : aucun muscle ciblé coupé.
   ⛔ Ces vignettes ne servent QU'ICI (tuiles et en-tête d'un groupe ouvert) : les vignettes de mouvement des autres écrans
   viennent de `_MG_IMG`, inchangée ; le bouton « 🫀 Anatomie » lit `anatomy`, inchangé ; libellés et `tags` (donc les
   catégories, la recherche et la reconnaissance des exercices) inchangés. */
const EX_GROUPS=[
  {label:'Pectoraux',               tags:['Pectoraux'],           icon:`<img src="muscles/vignettes/01_pectoraux.png" alt="" class="ex-grp-vig">`,                  anatomy:'anatomy/pectoreaux/schema pectoreaux.png'},
  {label:'Dos / Dorsaux',           tags:['Dos'],                 icon:`<img src="muscles/vignettes/02_dos_dorsaux.png" alt="" class="ex-grp-vig">`,                anatomy:'anatomy/dos_dorsaux/schema dorsaux arriere + trapeze.png'},
  {label:'Épaules / Trapèzes',      tags:['Épaules','Trapèzes'],  icon:`<img src="muscles/vignettes/03_epaules_trapezes.png" alt="" class="ex-grp-vig">`,           anatomy:'anatomy/epaules/schéma epaule arriere.png'},
  {label:'Bras — Biceps / Triceps', tags:['Biceps','Triceps'],    icon:`<img src="muscles/vignettes/04_bras_biceps_triceps.png" alt="" class="ex-grp-vig">`,        anatomy:'anatomy/bras biceps triceps/schema muscles bras et avant bras.png'},
  {label:'Jambes',                  tags:['Jambes'],              icon:`<img src="muscles/vignettes/05_jambes.png" alt="" class="ex-grp-vig">`,                     anatomy:'anatomy/jambes/jambes avant/jambes face avant.png'},
  {label:'Fessiers / Ischios / Lombaires', tags:['Fessiers','Lombaires'], icon:`<img src="muscles/vignettes/06_fessiers_ischios_lombaires.png" alt="" class="ex-grp-vig">`, anatomy:'anatomy/fessiers lombaires/schema lombaires fessiers.png'},
  {label:'Abdominaux',              tags:['Abdominaux'],          icon:`<img src="muscles/vignettes/07_abdominaux.png" alt="" class="ex-grp-vig">`,                 anatomy:'anatomy/abdominaux/schema abdominaux.png'},
  {label:'Mollets',                 tags:['Mollets'],             icon:`<img src="muscles/vignettes/08_mollets.png" alt="" class="ex-grp-vig ex-grp-vig-mollets">`,   anatomy:'anatomy/jambes/jambes arrieres mollets/arriere cuisses mollets.png'},
];
let _exGrp=null;

// ─── TYPE DE MATÉRIEL (test testeurs) — deviné du nom de l'exercice ──────
const _EQ_META={
  cardio:{lbl:'Cardio',        ic:'🏃', c:'#F43F5E', bg:'rgba(244,63,94,.13)'},
  elast:{lbl:'Élastique',      ic:'🎗️', c:'#FBBF24', bg:'rgba(251,191,36,.13)'},
  trx:{lbl:'TRX / Sangles',    ic:'🪢', c:'#22D3EE', bg:'rgba(34,211,238,.13)'},
  barre:{lbl:'Barre',          ic:'🏋️', c:'#FF6C00', bg:'rgba(255,108,0,.13)'},
  libre:{lbl:'Poids libre',    ic:'💪', c:'#5BA8FF', bg:'rgba(91,168,255,.13)'},
  guide:{lbl:'Guidé',          ic:'⚙️', c:'#A855F7', bg:'rgba(168,85,247,.13)'},
  corps:{lbl:'Poids du corps', ic:'🤸', c:'#34D399', bg:'rgba(52,211,153,.13)'},
  autre:{lbl:'Polyvalent',     ic:'🔀', c:'#8A8F9C', bg:'rgba(255,255,255,.05)'} // ex-« À classer » : décision Michel 01/08 (« les 3 ») — les fentes se font barre, haltères OU poids du corps : pas UNE famille, un choix. Le bac est une catégorie assumée, plus un point d'interrogation.
};
/* ─── LE MATÉRIEL ÉCRIT PASSE AVANT LES RÈGLES (13/08/2026) ────────────────────────────
   Signalé par Michel sur une capture : *« le rowing poitrine appuyé, haltères et pas
   barre »*. Il avait raison, et **l'app se contredisait elle-même** — l'illustration
   qu'elle affiche pour cet exercice est `rowing-halteres-banc-incline-prise-neutre.webp`.
   LA CAUSE : la règle 4 traite `rowing` comme un mot de la famille BARRE, en repli. Un
   rowing qui ne dit ni « barre » ni « haltère » tombait donc en barre par DÉFAUT — et un
   défaut silencieux est indiscernable d'une décision.
   LE REMÈDE est celui qu'on a déjà adopté pour les muscles (`_mscScores` lit `EX_MUSCLES`
   avant de consulter la moindre règle) : ce qui est ÉCRIT gagne, et les règles ne servent
   plus qu'à ce qu'on n'a pas écrit — exercices créés par l'utilisateur, noms arrivés par
   import. Plus d'ordre de règles à se tromper (R13, et le motif « premier match gagnant »
   de `BUGS.md`).
   ⚠️ N'ENTRE ICI QUE CE QUI EST CERTAIN, c'est-à-dire les mouvements qui ne peuvent PAS se
   faire autrement. Un squat sumo illustré avec un haltère reste un mouvement de barre :
   ceux-là restent aux règles, et se tranchent avec Michel (R29). */
const _EQ_ECRIT={
  // Une planche inclinée soutient la poitrine, on tire deux haltères. La version machine
  // existe, mais elle porte « machine » dans son nom et la règle 1 l'attrape déjà.
  'Rowing Poitrine Appuyée (Chest Supported)':'libre',
  // Suspendu SOUS une table : aucun matériel. C'est LA version « je m'entraîne à la
  // maison » — la ranger en barre la cachait précisément à qui la cherche.
  'Rowing Inversé sous une Table':'corps',
  // Le mouvement est DÉFINI par la rotation poignet des haltères (supination → pronation).
  // Impossible avec une barre : ce n'est pas une préférence, c'est le mouvement.
  'Curl Zottman':'libre',
  // Un seul haltère, coude calé à l'intérieur de la cuisse. Une barre ne passe pas.
  'Curl Concentré':'libre',
  // Sur un banc incliné, les bras pendent le long du corps : une barre ne peut pas être
  // curlée depuis cette position (les cuisses et le banc sont dans le chemin). C'est le
  // même critère que les trois du dessus — le mouvement n'existe qu'aux haltères.
  'Curl Incliné':'libre',
  // ⛔ « Pull-over » tout court n'a plus de ligne ici : il a été RETIRÉ DU CHOIX le 25/08
  //    (décision Michel — voir constants.js et RETIRES_VOLONTAIREMENT). Le ranger n'a plus de
  //    sens puisqu'il n'apparaît plus au sélecteur ; son identifiant survit pour l'historique.
};
function _exEquip(name){
  const s=_naz(name);
  const ecrit=_EQ_ECRIT[name];
  if(ecrit)return ecrit;
  // 0) MATÉRIEL ÉCRIT DANS LE NOM — doit passer AVANT tout le reste (premier match gagnant) :
  //    sans ça « Squat TRX » retombe sur la règle « squat » → 🏋️ Barre (mesuré le 02/08).
  if(/trx|sangles|suspension/.test(s)) return 'trx';
  if(/elastique|bande elastique|bandes elastiques/.test(s)) return 'elast';
  // 0bis) CARDIO / conditionnement : ni charge ni série au sens muscu — un bac à part.
  /* ⛔⛔ LE `velo` MANQUAIT, ET LA RAISON EST UN PIÈGE QU'IL FAUT CONNAÎTRE (06/09/2026, ft-v1150).
     Le mot le plus banal du cardio était absent de cette liste — pas par oubli : ***`développé`
     désaccentué CONTIENT `velo`***. `_naz('Développé Couché')` = `developpe couche`, donc un
     `/velo/` nu classerait **TOUS LES DÉVELOPPÉS EN CARDIO**, en silence.
     👉 C'est « le premier match gagnant » de `BUGS.md` dans sa forme la plus vicieuse : *le motif
     juste est piégé par un mot beaucoup plus fréquent qui le contient.*
     ⭐ `\bvelo\b` lève le piège — vérifié : **aucun nom du catalogue** ne contient `velo` en mot
     entier. Les bornes sont posées pareil sur `bike` et `cycl`, par principe : un motif court
     sans bornes est une bombe à retardement dans une table de 340 noms. */
  if(/air ?bike|assault|ski ?erg|ergometre|corde a sauter|saut a la corde|sauts a la corde|burpee|jumping jack|bear crawl|marche de l ours|wall ball|battle rope|box jump|jump box|mountain climber|grimpeur|rameur|tapis|elliptique|chariot|sled|traineau|\bvelo\b|\bbike\b|\bcycl/.test(s)) return 'cardio';
  // 0ter) ⚠️ Un ROWING à la barre ou aux haltères est un POIDS LIBRE, pas une machine.
  //    Depuis qu'on écrit le nom français dans le nom (« Rowing Barre (Tirage Horizontal) »),
  //    le mot « tirage » de la TRADUCTION le faisait basculer en ⚙️ Guidé (mesuré le 02/08).
  //    Le matériel réel est dans le nom principal — la traduction ne doit pas le contredire.
  if(/rowing/.test(s)&&!/machine|poulie|smith|cable|hammer|landmine|t ?bar|assist/.test(s)){
    if(/haltere/.test(s)) return 'libre';
    if(/barre/.test(s))   return 'barre';
  }
  // 0quater) ⚠️ Un matériel ÉCRIT dans le nom prime sur la FAMILLE de l'exercice (croisement 02/08) :
  //    « Leg Curl Haltère » partait en ⚙️ Guidé (à cause de « leg curl ») et « Montée sur Box
  //    Haltères » en 🤸 Poids du corps (à cause de « box ») — alors que les deux disent « haltère ».
  if(/haltere|kettlebell/.test(s)&&!/machine|poulie|smith|guide|cable|convergent|hammer|levier|presse/.test(s)) return 'libre';
  // 1) Guidé / machine (le plus spécifique d'abord)
  if(/machine|poulie|smith|guide|pec ?deck|peck ?deck|presse|press[ -]?jambes|leg press|leg extension|extension quadriceps|leg curl|leg abduction|leg adduction|tirage|chest press|hack|convergent|hammer|cable|câble|vis-a-vis|crossover|croise poulie|assist|butterfly|pendulum|belt squat|sled|iso.?laterale?|convergente/.test(s)) return 'guide'; // + press jambes / extension quadriceps (01/08 : ils tombaient dans « à classer »)
  // 2) Poids du corps
  // ⚠️ « Squat Poids du Corps (Air Squat) » était rangé en 🏋️ BARRE — le mot « poids du corps »
  //    est pourtant ÉCRIT dans son nom, mais la règle « squat » (bac Barre) le happait avant.
  //    Conséquence concrète : quelqu'un qui filtre « je m'entraîne à la maison » ne voyait pas
  //    l'air squat. Même cas pour le squat sauté, le sissy squat et le cossack squat.
  //    (Les versions MACHINE restent guidées : la règle 1 passe avant celle-ci.)
  if(/traction|pull-?up|pull up|dips|pompe|push-?up|gainage|planche|plank|pistol|muscle-?up|chaise|wall sit|superman|l-sit|releve.*jambe|leg raise|crunch|russian twist|mountain climber|burpee|hollow|ghd|glute ham|nordic|box|montee|poids du corps|air squat|squat saute|jump squat|sissy|cossack|wall slide|glissement au mur/.test(s)) return 'corps';
  // 3) Poids libre (haltères / kettlebell)
  if(/haltere|dumbbell|kettlebell|goblet|landmine|croix de fer|farmer|marche du fermier|swing|arnold|renegade/.test(s)) return 'libre';
  // 4) Barre (classiques : couché/incliné, squat, soulevé, rowing, militaire, curl…)
  if(/barre|barbell|couche|incline|decline|squat|souleve|deadlift|rowing|militaire|curl|developpe|good morning|hip thrust|zercher|reeves|rack pull|shrug|thruster|meadows|seal row|pull-?over|overhead/.test(s)) return 'barre';
  return 'autre';
}
// Le test n'est visible que pour les testeurs + Michel (pas les utilisateurs normaux)
// ✅ OUVERT À TOUT LE MONDE le 02/08/2026 (décision Michel : « on ouvre à tlm »), après l'audit
// qui a donné au classement ses 3 bacs manquants (Élastique · TRX/Sangles · Cardio) et corrigé
// 59 rangements. C'était une expérimentation réservée aux testeurs depuis ft-v697.
// La fonction est GARDÉE (elle ne renvoie plus que `true`) pour ne pas avoir à chasser ses usages
// — même choix qu'à l'ouverture de la nutrition, `_isNutriBeta()` (ft-v623).
function _eqTestOn(){return true;}
let _eqHideBadge=false; // vrai pendant le rendu groupé : le titre de section porte déjà le type, pas besoin du badge par ligne
function _exEqBadge(name){
  if(_eqHideBadge||!_eqTestOn())return'';
  const m=_EQ_META[_exEquip(name)];
  return m?`<span class="ex-eq" style="color:${m.c};background:${m.bg};">${m.ic} ${m.lbl}</span>`:'';
}
// Rendu du sélecteur groupé par TYPE DE MATÉRIEL (titres de sous-sections colorés)
const _EQ_ORDER=['barre','libre','guide','corps','elast','trx','cardio','autre'];  // maison (élastique/TRX) et cardio en fin de liste : ce sont des familles à part, pas des variantes de charge
// `rangs` (optionnel) = tableau parallèle des rangs de pertinence, fourni pendant une RECHERCHE.
// ⚠️ Sans lui, le regroupement par matériel imposait son propre ordre et ANNULAIT le tri par
// pertinence : on avait beau classer « Pec Deck » premier, il repartait dans le bac ⚙️ Guidé,
// affiché après 🏋️ Barre. Mesuré le 02/08. Pendant une recherche, les BACS sont donc ordonnés
// par leur meilleur résultat ; hors recherche, l'ordre fixe habituel est conservé.
function _renderExGrouped(listArr, rangs){
  const buckets={};
  listArr.forEach((e,i)=>{const k=_exEquip(e.n);(buckets[k]=buckets[k]||[]).push(e);
    if(rangs){e.__r=rangs[i];}});
  let html='';
  _eqHideBadge=true; // les lignes n'affichent pas le badge (le titre de section le porte)
  let ordre=_EQ_ORDER;
  if(rangs){
    const best={}; Object.keys(buckets).forEach(k=>{
      best[k]=Math.min.apply(null,buckets[k].map(e=>e.__r==null?9:e.__r));
      buckets[k].sort((a,b)=>(a.__r==null?9:a.__r)-(b.__r==null?9:b.__r));
    });
    ordre=_EQ_ORDER.slice().sort((a,b)=>(best[a]==null?9:best[a])-(best[b]==null?9:best[b]));
  }
  ordre.forEach(k=>{
    const arr=buckets[k];if(!arr||!arr.length)return;
    const m=_EQ_META[k];
    html+=`<div class="ex-subhdr" style="color:${m.c};background:${m.bg};"><span>${m.ic} ${m.lbl}</span><span class="ex-subhdr-n">${arr.length}</span></div>`
      +arr.map(_exPickRow).join('');
  });
  _eqHideBadge=false;
  return html;
}
function _exPickRow(e){
  const safe=_escAttrJs(e.n);
  // Slot photo TOUJOURS réservé (30px) → toutes les lignes alignées, avec ou sans photo.
  // Tap sur la vignette = VOIR la photo en grand (n'ajoute PAS l'exercice).
  const src=_exImg(e.n);
  const thumb=src
    ?`<img src="${src}" onclick="event.stopPropagation();_viewExPhoto('${safe}')" style="width:30px;height:30px;object-fit:cover;border-radius:6px;flex-shrink:0;margin-right:8px;border:1px solid var(--sep);cursor:zoom-in;">`
    :`<span style="width:30px;flex-shrink:0;margin-right:8px;" aria-hidden="true"></span>`;
  const edit=e.custom?` <span onclick="event.stopPropagation();openEditCustomEx('${safe}')" title="Modifier" style="font-size:13px;color:var(--purp);cursor:pointer;padding:2px 6px;touch-action:manipulation;">✎</span>`:'';
  const fav=(_exFavSet&&_exFavSet.has(e.n))?'<span style="color:var(--gold);margin-right:4px;font-size:12px;" title="Tu l\'utilises souvent">★</span>':'';
  const eqBadge=_exEqBadge(e.n);
  const mid=eqBadge
    ?`<div class="ex-pick-mid"><span class="ex-pick-name">${fav}${_escNote(e.n)}${edit}</span>${eqBadge}</div>`
    :`<span class="ex-pick-name">${fav}${_escNote(e.n)}${edit}</span>`;
  return `<div class="ex-pick" onclick="addExercise('${safe}')" style="display:flex;align-items:center;">${thumb}${mid}<span class="ex-pick-grp">${e.g}</span></div>`;
}
/* 🔴 LE MODE EST IMPOSÉ PAR CELUI QUI OUVRE, JAMAIS HÉRITÉ (ft-v1073).
   ⛔⛔ AVANT, `openExPicker()` ne posait PAS le mode : il prenait celui qui traînait. Combiné à
   une fermeture qui ne passait pas par `closeExPicker` (R15, corrigé au-dessus), un « ajouter »
   devenait un « remplacer » — et l'app RENOMMAIT un exercice au lieu d'en ajouter un.
   👉 Le défaut de fond n'est pas la fermeture, c'est qu'un état pouvait SURVIVRE à son geste.
   Les deux correctifs sont posés ensemble exprès : le premier ferme le chemin connu, celui-ci
   ferme **tous les autres** — un mode oublié par n'importe quelle voie retombe sur « ajouter »,
   qui est le geste sans conséquence. *Quand un état se perd, il doit se perdre du bon côté.*
   ⛔ `_replaceEi` est vidé avec lui : un index d'exercice qui survit à son mode est une cible
   qui attend (R2 — l'index et le mode décrivent la MÊME intention, ils vivent et meurent ensemble). */
function openExPicker(mode){
  _exPickerMode = mode || 'workout';
  if(_exPickerMode!=='replace') _replaceEi=null;
  _exGrp=null;
  const s=document.getElementById('ex-search');if(s)s.value='';
  filterEx();
  _exAjoutes=0; _majTitreExPicker();   // le compteur repart à chaque ouverture
  document.getElementById('mod-ex').classList.add('open');
}
function closeExPicker(){document.getElementById('mod-ex').classList.remove('open');hideCustomExForm();_exGrp=null;if(_exPickerMode==='replace'||_exPickerMode==='replaceSess'||_exPickerMode==='addSess'||_exPickerMode==='prog'){_exPickerMode='workout';_replaceEi=null;}
  /* ⛔ On annule un rattachement en attente (ft-v1166) : fermer le sélecteur sans choisir ne
     doit rien rattacher plus tard, par surprise, sur une cible que personne ne regarde plus. */
  _impPickTarget=null;
  if(_exPickerMode==='imp')_exPickerMode='workout';
  /* ⚠️ LE SCROLL SE FAIT ICI, PAS À L'AJOUT (25/08). Tant que le sélecteur reste ouvert, faire
     défiler l'écran du dessous est un mouvement invisible — et à la fermeture on se retrouvait
     n'importe où. On amène donc la vue sur le dernier exercice ajouté au moment où l'écran
     redevient visible, et seulement si on a réellement ajouté quelque chose. */
  if(_exAjoutes>0){
    _exAjoutes=0; _majTitreExPicker();
    setTimeout(()=>{const el=document.getElementById('ex-block-'+_expandedEx);
      if(el)el.scrollIntoView({behavior:'smooth',block:'start'});},80);
  }}
// Favoris = exercices les plus utilisés (depuis l'historique) → remontés en tête de recherche + ★ (ft-v562)
let _exFavSet=new Set();
function _exUsageMap(){
  const u={};
  (S.sessions||[]).forEach(s=>{(s.exs||s.exercises||[]).forEach(e=>{if(e&&e.name)u[e.name]=(u[e.name]||0)+1;});});
  return u;
}
function _exDedup(arr){ const vu=new Set(); return arr.filter(e=>{ if(vu.has(e.n))return false; vu.add(e.n); return true; }); }
// ⚠️ LES ANCIENS NOMS RESTENT CHERCHABLES. Quand on renomme ou qu'on fusionne un exercice,
// son ancien nom disparaît de la liste — et quelqu'un qui l'a toujours en tête ne le trouve
// plus. Mesuré le 03/08 : après la fusion des doublons, taper « Triceps Haltère » ou
// « Dips Parallèles » ne rendait plus AUCUN résultat. La table d'identité garde pourtant tous
// les anciens noms ; il suffisait de les lire. Vaut pour tous les renommages, passés et à venir.
function _anciensNoms(nom){
  try{ const id=(typeof exId==='function')?exId(nom):null;
       return (id&&EX_IDS[id])?EX_IDS[id].slice(1):[]; }catch(e){ return []; }
}
function filterEx(){
  const q=(document.getElementById('ex-search').value||'').toLowerCase().trim();
  const all=[...EXLIB,...(S.customExercises||[])].sort((a,b)=>a.n.localeCompare(b.n,'fr'));
  const list=document.getElementById('ex-list');
  // Usage (fréquence) → set des favoris (≥3 utilisations) : ★ affichée partout dans le sélecteur
  const _usage=_exUsageMap();
  _exFavSet=new Set(Object.keys(_usage).filter(n=>_usage[n]>=3));
  // Recherche active → liste plate
  if(q){
    _exGrp=null;
    const qn=_normEx(q);
    // ── RECHERCHE PAR SCHÉMA DE MOUVEMENT (retour Tatiana, 02/08) ────────────────
    // Elle tape « Tirage horizontal » → « Aucun résultat ». Or l'app CONNAÎT ce terme :
    // c'est le nom d'un de ses schémas de mouvement (_MOV_PATTERNS), qui a même « tirage
    // horizontal » dans ses mots-clés. Le mot existait, il ne descendait pas jusqu'à la
    // recherche. On regarde donc aussi le SCHÉMA : taper « tirage horizontal » sort tous
    // les rowings, « poussée verticale » tous les développés épaules, etc.
    // C'est le vocabulaire de salle, celui qu'on emploie naturellement.
    let _patCible=null;
    try{
      if(typeof _MOV_PATTERNS!=='undefined' && qn.length>=4){
        // ⚠️ On n'élargit QUE sur le LIBELLÉ d'une famille (« tirage horizontal », « poussée
        // verticale »…), jamais sur un simple mot-clé. Correctif du 02/08 : les mots-clés
        // contiennent des noms d'exercices PRÉCIS (« svend », « pec deck », « yates »,
        // « meadows », « sled ») — taper l'un d'eux déclenchait l'élargissement et rendait
        // 45 résultats au lieu de 1. Le libellé, lui, EST une intention de famille.
        const p2=_MOV_PATTERNS.find(P=>{
          const lab=_normEx(P.label||'');
          return !!(lab&&(lab.indexOf(qn)>=0||qn.indexOf(lab)>=0));
        });
        if(p2)_patCible=p2.id;
      }
    }catch(e){}
    // ── RECHERCHE PAR SYNONYME DE SALLE (_EX_EQUIV) — retour Michel, 08/08 ───────────────
    // Il tape « Butterfly » → « Aucun résultat ». Il crée donc un exercice PERSO « Butterfly »
    // et le range dans Épaules — alors que c'est un exercice de PECTORAUX qui existe déjà au
    // catalogue sous le nom « Pec Deck ». Le coût n'est pas cosmétique : l'historique se coupe
    // en deux (l'ancien Pec Deck d'un côté, le Butterfly perso de l'autre), la figurine se
    // trompe de muscle, et une ligne de plus part dans la feuille « Exercices manquants ».
    // ⚠️ ET L'APP SAVAIT DÉJÀ : _EX_EQUIV contient 'butterfly' → 'Pec Deck' (et
    // 'pec deck inverse' → 'Machine Oiseau'). Cette table ne servait qu'aux IMPORTS
    // (_matchExercise) ; elle ne descendait pas jusqu'à la RECHERCHE. Mesuré le 08/08 :
    // **371 des 505 synonymes rendaient « Aucun résultat »** — 21 % seulement menaient au bon
    // exercice. C'est mot pour mot le cas Tatiana du 02/08 juste au-dessus (« tirage
    // horizontal ») : autre table, même cause — le mot existait, il n'atteignait pas l'écran.
    // ⚠️ DEUX NIVEAUX, et la distinction n'est pas cosmétique. En ajoutant « butterfly inversé »
    // (→ Machine Oiseau, un exercice d'ÉPAULES), taper « butterfly » s'est mis à sortir Machine
    // Oiseau EN PREMIER — alors que Michel venait précisément de prévenir : *« Butterfly c'est
    // les pecs attention »*. Le mot ENTIER doit donc toujours battre le mot EN COURS DE FRAPPE.
    let _synExact=null, _synDebut=null;
    try{
      if(typeof _EX_EQUIV!=='undefined' && qn.length>=2){
        const ex=new Set(), db=new Set();
        // ⚠️ La table PEUT viser un ANCIEN nom, d'où `exNomActuel` : sans lui un tel synonyme
        // viserait le vide, et le correctif serait mort en silence, sans erreur ni test rouge.
        // ⛔⛔ MAIS CE FILET N'A JAMAIS PROTÉGÉ L'IMPORT, et ça a coûté cher (ft-v1175) : il vit
        // ICI, dans la recherche. `_matchExercise` rendait le nom MORT tel quel, en `auto` à
        // 95 % — donc l'import écrivait un exercice fantôme sans rien demander. *Un rattrapage
        // posé sur un seul des deux lecteurs ressemble à un rattrapage.* Les 6 clés concernées
        // pointent désormais vers le nom actuel (mesuré : 0 cible périmée sur les 530), et un
        // témoin exige que le nom RENDU existe vraiment — pas seulement qu'il soit résoluble.
        const cibleDe=k=>{const v=_EX_EQUIV[k];return (typeof exNomActuel==='function')?exNomActuel(v):v;};
        for(const k in _EX_EQUIV){
          if(k===qn){ const c=cibleDe(k); if(c)ex.add(c); }
          // Le préfixe (frappe en cours) n'est ouvert qu'à partir de 3 caractères ; en dessous,
          // SEUL le mot entier compte. Sinon « dc » sortirait tout ce qui commence par « dc »…
          // mais les abréviations de salle à 2 lettres sont réelles et nombreuses (dc, lp, bs,
          // fs, gm, di, dd, dm) : les refuser toutes reviendrait à rater ce que les gens tapent
          // vraiment. On garde donc l'exact, on ferme l'à-peu-près.
          else if(qn.length>=3&&k.indexOf(qn)===0){ const c=cibleDe(k); if(c)db.add(c); }
        }
        ex.forEach(c=>db.delete(c));            // un exact ne redescend jamais au rang « début de mot »
        if(ex.size)_synExact=ex;
        if(db.size)_synDebut=db;
      }
    }catch(e){_synExact=null;_synDebut=null;}
    // ── LE RANG DE PERTINENCE (02/08, correctif d'une régression que j'avais créée) ──────
    // La recherche était un FILTRE (oui/non) affiché dans l'ordre ALPHABÉTIQUE, sans aucune
    // notion de « à quel point ça correspond ». Tant que le filtre était étroit, ça passait.
    // En l'élargissant (familles de mouvement, ft-v728), le bruit est devenu ingérable :
    // mesuré, taper « développé couché » rendait 45 résultats dont 8 seulement contenaient
    // ces mots, et « pec deck » ou « svend » — des noms d'exercices PRÉCIS — rendaient 45
    // résultats avec l'exercice cherché en DERNIÈRE position (ces mots sont aussi des
    // mots-clés de famille). Chaque élargissement du filtre aggravait le problème, faute
    // d'un tri pour le compenser.
    // On classe donc par pertinence décroissante ; l'élargissement par famille reste utile
    // mais passe APRÈS tout ce qui correspond vraiment au nom.
    /* 🔎 LE REPLI « TOUS LES MOTS » — ft-v1163 (07/09/2026). Rempli plus bas, et SEULEMENT si la
       recherche normale n'a rien rendu. Déclaré ici parce que `_rang` doit pouvoir le lire. */
    let _tousLesMots=null;
    const _rang=e=>{
      const nn=_normEx(e.n);
      if(nn===qn) return 0;                                   // le nom exact
      if(nn.indexOf(qn)===0) return 1;                        // le nom COMMENCE par la recherche
      if(nn.indexOf(qn)>=0) return 2;                         // le nom la CONTIENT
      if(_synExact&&_synExact.has(e.n)) return 3;              // synonyme de salle EXACT (« butterfly » → Pec Deck)
      const en=(typeof EX_EN!=='undefined'&&EX_EN[e.n])?_normEx(EX_EN[e.n]):'';
      if(en&&en.indexOf(qn)>=0) return 4;                     // le terme anglais
      if(_synDebut&&_synDebut.has(e.n)) return 5;             // synonyme dont la frappe n'est pas finie
      if(_anciensNoms(e.n).some(a=>_normEx(a).indexOf(qn)>=0)) return 6;  // un ANCIEN nom
      if(_normEx(e.g).indexOf(qn)>=0) return 7;               // le groupe musculaire
      /* ⚠️ 7,5 ET PAS UN ENTIER, EXPRÈS. La séparation « vrais » / « même famille » se lit
         `_rang(e)<8` et `_rang(e)===8` juste en dessous : un 8ᵉ rang décalerait la famille à 9 et
         il faudrait retoucher les deux tests. *On ne renumérote pas une échelle qui sert à autre
         chose pour y insérer un cran* — le demi-rang se trie exactement pareil et ne touche rien. */
      if(_tousLesMots&&_tousLesMots.has(e.n)) return 7.5;     // tous les mots trouvés, mais pas la phrase
      return 8;                                               // même famille de mouvement
    };
    let f=all.filter(e=>{
      if((_synExact&&_synExact.has(e.n))||(_synDebut&&_synDebut.has(e.n))) return true;
      if(_patCible){ try{ if(_movPattern(e.n)===_patCible) return true; }catch(x){} }
      // Cherche aussi dans les termes ANGLAIS (EX_EN) → « shoulder press », « bench press », « leg press »…
      // trouvent l'exercice même si son nom français ne contient pas le mot anglais.
      const en=(typeof EX_EN!=='undefined'&&EX_EN[e.n])?EX_EN[e.n].toLowerCase():'';
      return e.n.toLowerCase().includes(q)||_normEx(e.n).includes(qn)||e.g.toLowerCase().includes(q)||(en&&(en.includes(q)||_normEx(en).includes(qn)))
        ||_anciensNoms(e.n).some(a=>a.toLowerCase().includes(q)||_normEx(a).includes(qn));
    }).sort((a,b)=>_rang(a)-_rang(b));   // tri STABLE → l'ordre alphabétique est conservé à rang égal

    /* ═══ 🔎 LE REPLI « TOUS LES MOTS » (07/09/2026, ft-v1163) ═══════════════════════════════
       ⛔⛔ LE CAS RÉEL, ET IL EST MESURÉ. Michel : *« pour le biceps marteau je le trouve en
       marquant marteau, je précise »*. L'exercice s'appelle **« Marteau »** au catalogue, groupe
       **« Biceps »** — et tout ce qui précède cherche la requête **d'un seul bloc**
       (`nn.indexOf(qn)`). Or `« biceps marteau »` n'existe **nulle part** : ni dans le nom, ni
       dans le groupe. 👉 ***Chacun des deux mots marche seul ; les deux ensemble, non.***

       ⛔⛔ ET IL N'AGIT QU'À VIDE — c'est ce qui le rend sûr, pas un détail d'implémentation.
       Cette fonction porte déjà **quatre** élargissements successifs (familles de mouvement
       ft-v728 · synonymes de salle 08/08 · termes anglais · anciens noms) et un **rang de
       pertinence** né d'une régression que j'avais moi-même créée en l'élargissant : taper
       « pec deck » rendait 45 résultats avec l'exercice cherché en DERNIER. *On n'ouvre pas un
       cinquième chemin dans le flux principal — on pose un filet sous le vide.* Zéro résultat
       aujourd'hui = zéro régression possible.

       ⚠️ LES MOTS D'UNE SEULE LETTRE SONT IGNORÉS : ils se trouvent dans tout, donc les exiger
       ne filtrerait rien et les compter comme « trouvés » serait faux. On les laisse tomber,
       et s'il ne reste pas au moins **deux** mots, on ne fait rien. */
    if(!f.length){
      const mots=qn.split(/\s+/).filter(w=>w.length>=2);
      if(mots.length>=2){
        const _sac=e=>{
          const en=(typeof EX_EN!=='undefined'&&EX_EN[e.n])?_normEx(EX_EN[e.n]):'';
          return [_normEx(e.n), _normEx(e.g), en, _anciensNoms(e.n).map(_normEx).join(' ')].join(' ');
        };
        const trouve=all.filter(e=>{ const t=_sac(e); return mots.every(w=>t.indexOf(w)>=0); });
        if(trouve.length){
          _tousLesMots=new Set(trouve.map(e=>e.n));   // lu par `_rang` → 7,5, donc rangé en « vrai »
          f=trouve.slice();                            // l'ordre alphabétique de `all` est conservé
        }
      }
    }

    // Favoris/plus utilisés en PREMIER (tri stable → alpha conservé à usage égal)
    const fd=_exDedup(f);
    // ── LES « MÊME FAMILLE » PASSENT SOUS UNE LIGNE DE SÉPARATION (retour Michel, 09/08) ──
    // Mesuré : taper « squat » rendait **44 résultats, dont 12 sans le mot « squat »** — les
    // Press Jambes, les Presses à Cuisses, la Chaise, le Sled Push. Ils arrivent par FAMILLE
    // de mouvement, ce qui est juste anatomiquement (une presse à cuisses EST un squat guidé)
    // et parfois très utile — mais quelqu'un qui tape « squat » cherche un squat.
    // ⚠️ ON NE LES RETIRE PAS, on les RANGE : c'est l'élargissement qui a sauvé le retour de
    // Tatiana (« tirage horizontal » → aucun résultat). Le supprimer ferait revenir ce bug.
    // Ils gardent juste leur place — après, sous un titre qui dit ce qu'ils sont (R24 :
    // informer sans bloquer ; R26 : le format incite).
    const _vrais=fd.filter(e=>_rang(e)<8), _famille=fd.filter(e=>_rang(e)===8);
    let _html='';
    if(fd.length){
      // ⚠️ Si RIEN ne correspond au nom, c'est que la personne a tapé un nom de FAMILLE
      // (« poussée verticale », « hip hinge ») — la famille EST alors sa réponse, pas un
      // rattrapage. Dans ce cas on affiche normalement : un titre « même famille » posé
      // au-dessus de la seule liste présente ne dirait rien d'utile.
      const _queFamille = !_vrais.length;
      const _liste = _queFamille ? _famille : _vrais;
      _html = _eqTestOn()?_renderExGrouped(_liste,_liste.map(_rang)):_liste.map(_exPickRow).join('');
      if(_famille.length && !_queFamille){
        _html += `<div class="ex-subhdr" style="color:var(--t2);background:var(--bg3);margin-top:10px;">`
              +  `<span>↘ Même famille de mouvement</span><span class="ex-subhdr-n">${_famille.length}</span></div>`
              +  _famille.map(_exPickRow).join('');
      }
    }
    list.innerHTML=_html||'<div style="padding:20px;text-align:center;color:var(--t3);">Aucun résultat</div>';
    /* 🔎 ft-v1168 — LE POINT UNIQUE OÙ CETTE RECHERCHE REND ZÉRO. `_html` vide = aucune ligne
       affichée, tous les élargissements épuisés (familles, synonymes, anglais, anciens noms, et
       le repli à deux mots de ft-v1163). *Si même après tout ça il n'y a rien, le mot mérite
       d'être compté.* ⛔ L'anti-rebond vit dans `_signalerRechercheVide`, pas ici. */
    if(!_html && typeof _signalerRechercheVide==='function') _signalerRechercheVide(q,'exercice');
    return;
  }
  // Groupe sélectionné → exercices du groupe
  if(_exGrp!==null){
    const grp=EX_GROUPS[_exGrp];
    const f=_exDedup(all.filter(e=>grp.tags.includes(e.g)));  // un squat est listé dans Jambes ET Fessiers → une seule ligne
    const anatBtn=grp.anatomy
      ?`<button onclick="openAnatomyImg('${grp.anatomy.replace(/'/g,"\\'")}','${grp.label}')" style="background:rgba(255,45,85,.12);border:none;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:700;color:var(--red);cursor:pointer;display:flex;align-items:center;gap:5px;flex-shrink:0;">🫀 Anatomie</button>`
      :'';
    list.innerHTML=
      `<button class="ex-grp-back" onclick="_exGrp=null;filterEx();">‹ Groupes musculaires</button>`+
      `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div class="ex-grp-header" style="margin-bottom:0;">${grp.icon}<span class="ex-grp-header-label">${grp.label}</span></div>
        ${anatBtn}
      </div>`+
      (f.length?(_eqTestOn()?_renderExGrouped(f):f.map(_exPickRow).join('')):'<div style="padding:16px;text-align:center;color:var(--t3);">Aucun exercice — utilise "+ Créer"</div>');
    return;
  }
  // Vue par défaut → tuiles des groupes
  list.innerHTML=EX_GROUPS.map((grp,i)=>{
    return `<div class="ex-grp-tile" onclick="_exGrp=${i};filterEx();">
      <span class="ex-grp-icon">${grp.icon}</span>
      <div class="ex-grp-info"><div class="ex-grp-label">${grp.label}</div></div>
      <span class="ex-grp-arrow">›</span>
    </div>`;
  }).join('');
}
function _renderCexChips(){
  const muscles=Object.entries(_MG).map(([k,d])=>({k,l:d.label}));
  ['p','s'].forEach(type=>{
    const el=document.getElementById('cex-muscles-'+type);
    if(!el)return;
    const arr=type==='p'?_cexMusclesP:_cexMusclesS;
    el.innerHTML=muscles.map(({k,l})=>{
      const active=arr.includes(k);
      const col=type==='p'?'var(--red)':'var(--orange)';
      const bg=active?(type==='p'?'rgba(255,45,85,.85)':'rgba(255,149,0,.85)'):'rgba(255,255,255,.06)';
      return `<button onclick="toggleMuscleChip('${k}','${type}')" style="font-size:11px;padding:4px 8px;border-radius:12px;border:1px solid ${active?col:'var(--sep)'};background:${bg};color:${active?'#fff':'var(--t2)'};cursor:pointer;font-family:var(--font);font-weight:${active?700:400};transition:all .15s;">${l}</button>`;
    }).join('');
  });
}
function toggleMuscleChip(key,type){
  const other=type==='p'?'s':'p';
  const arrP=_cexMusclesP,arrS=_cexMusclesS;
  const arr=type==='p'?arrP:arrS;
  const arrOth=type==='p'?arrS:arrP;
  const othIdx=arrOth.indexOf(key);if(othIdx>-1)arrOth.splice(othIdx,1);
  const idx=arr.indexOf(key);
  if(idx>-1)arr.splice(idx,1);else arr.push(key);
  _renderCexChips();
}
function showCustomExForm(){
  _cexMusclesP=[];_cexMusclesS=[];_cexImg=null;_editingCustomExName=null;
  document.getElementById('custom-ex-form').style.display='flex';
  document.getElementById('custom-ex-add-btn').style.display='none';
  _renderCexChips();_renderCexImgPreview();_setCexFormMode(false);
}
function hideCustomExForm(){
  document.getElementById('custom-ex-form').style.display='none';
  document.getElementById('custom-ex-add-btn').style.display='';
  const n=document.getElementById('custom-ex-name');if(n)n.value='';
  _cexMusclesP=[];_cexMusclesS=[];_cexImg=null;_editingCustomExName=null;_renderCexImgPreview();_setCexFormMode(false);
}
// Bascule le libellé du formulaire perso entre « Créer » et « Enregistrer »
function _setCexFormMode(editing){
  const b=document.getElementById('cex-save-btn');if(b)b.textContent=editing?'Enregistrer':'Créer';
  const t=document.getElementById('cex-form-title');if(t)t.textContent=editing?'Modifier l\'exercice':'Nouvel exercice';
  _majCexRattacher();
}

/* 🔗 ft-v1187 (10/09/2026) — « TIRAGE VERTICAL » : L'APP SAVAIT LA RÉPONSE ET NE LA PROPOSAIT PAS.
   Michel, capture de sa séance du 9 sept : *« Tirage vertical c'est pas bon non plus »*.
   ⭐⭐ MESURÉ AVANT DE CODER, et le rapprocheur n'est PAS en cause : `_matchExercise('Tirage
   vertical')` rend « Tirage Poulie Haute (Lat Pulldown) » à **95 %, via « équivalence connue »**
   — c'est ft-v1170, livrée le 08/09. Son programme a été importé AVANT, donc le nom est figé
   dans son historique ; l'app ne réécrit pas le passé toute seule (R29).
   ⛔⛔ LE VRAI TROU EST DANS LA RÉPARATION, PAS DANS L'IMPORT. Le chemin de fusion existe depuis
   longtemps (`_saveCustomExEdit` → `_mergeCustomInto` → `_renameExEverywhere`, qui déplace
   séances + records + programmes + séance en cours), mais il n'est atteint que si le nom retapé
   **tombe pile** sur un nom du catalogue. Or `_normEx` aplatit la ponctuation SANS la supprimer :
   mesuré, « Tirage Poulie Haute » → `tirage poulie haute` ≠ `tirage poulie haute lat pulldown`.
   👉 Taper la forme naturelle ne fusionne RIEN : ça renomme le fantôme, et on en a DEUX.
   Sur un téléphone, avec un « (Lat Pulldown) » à écrire de mémoire.
   ⭐ ON N'INVENTE NI MÉCANISME NI SEUIL (R13/R2) : la fusion est celle qui existe, et « est-ce
   assez sûr ? » a déjà un propriétaire — le `tier` de `_matchExercise`. On propose EXACTEMENT
   quand l'import aurait rattaché tout seul (`tier==='auto'`), jamais dans la zone grise.
   ⚠️ Et la source de la fusion est TOUJOURS `_editingCustomExName`, pas ce qu'il y a dans le
   champ : c'est l'historique de l'exercice RÉEL qu'on déplace, pas celui d'un nom en cours de
   frappe. Le texte du bandeau nomme les deux côtés pour que la décision soit facile (R29). */
let _cexCible=null;                                       // la cible affichée par le bandeau
function _cexCibleCatalogue(nom){
  if(typeof _matchExercise!=='function')return null;
  const s=String(nom==null?'':nom).trim();
  if(!s)return null;
  let r=null; try{ r=_matchExercise(s); }catch(e){ return null; }
  if(!r||!r.match||r.tier!=='auto')return null;
  if(_cleNom(r.match)===_cleNom(s))return null;          // c'est déjà ce nom-là : rien à rattacher
  return r;
}
// Met à jour le bandeau orange sous le champ « Nom ». En MODIFICATION il porte le bouton qui
// fusionne ; en CRÉATION il informe seulement — il n'y a aucun historique à déplacer, et on
// n'empêche personne de créer son exercice (R24 : informer sans bloquer).
function _majCexRattacher(){
  const box=document.getElementById('cex-rattacher');if(!box)return;
  const txt=document.getElementById('cex-rattacher-txt');
  const btn=document.getElementById('cex-rattacher-btn');
  const ni=document.getElementById('custom-ex-name');
  const r=_cexCibleCatalogue(ni?ni.value:'');
  if(!r){box.style.display='none';if(btn)btn.style.display='none';_cexCible=null;return;}
  _cexCible=r.match;
  const enEdition=!!_editingCustomExName;
  box.style.display='flex';
  if(txt)txt.textContent=enEdition
    ? 'C\'est « '+r.match+' » du catalogue. Rattacher déplace l\'historique et les records de « '+_editingCustomExName+' », puis supprime le doublon.'
    : '« '+r.match+' » existe déjà dans le catalogue — inutile d\'en créer un deuxième.';
  if(btn)btn.style.display=enEdition?'':'none';
}
function _cexRattacherMaintenant(){
  const src=_editingCustomExName, cible=_cexCible;
  if(!src||!cible)return;
  if(typeof showConfirm!=='function'){_mergeCustomInto(src,cible);return;}
  showConfirm('Rattacher au catalogue',
    'Déplacer l\'historique et les records de « '+src+' » dans « '+cible+' », puis supprimer « '+src+' » ?',
    ()=>_mergeCustomInto(src,cible),'Rattacher');
}
// Ouvre le formulaire pré-rempli pour MODIFIER un exercice perso existant
function openEditCustomEx(name){
  const c=(S.customExercises||[]).find(e=>e.n===name);
  if(!c){toast('Seuls les exercices perso sont modifiables','info');return;}
  openExPicker();
  showCustomExForm();
  _editingCustomExName=name;
  const ni=document.getElementById('custom-ex-name');if(ni)ni.value=c.n;
  // ⚠️ Un groupe ABSENT de la liste est refusé EN SILENCE par le navigateur : `gs.value` ne
  // change pas, le menu reste sur l'option précédente… et la sauvegarde écrit CE groupe-là.
  // Modifier un exercice le reclassait donc sans rien dire. On ajoute l'option au besoin.
  const gs=document.getElementById('custom-ex-grp');
  if(gs){
    if(c.g && ![...gs.options].some(o=>o.value===c.g)){
      const o=document.createElement('option'); o.value=c.g; o.textContent=c.g; gs.appendChild(o);
    }
    gs.value=c.g;
  }
  _cexMusclesP=(c.muscles&&c.muscles.p)?[...c.muscles.p]:[];
  _cexMusclesS=(c.muscles&&c.muscles.s)?[...c.muscles.s]:[];
  _cexImg=c.img||null;
  _renderCexChips();_renderCexImgPreview();_setCexFormMode(true);
  setTimeout(()=>{document.getElementById('custom-ex-form')?.scrollIntoView({behavior:'smooth',block:'center'});},90);
}
// Renomme un exercice PARTOUT (historique, PRs, programmes, séance en cours) — pas de perte de données
function _renameExEverywhere(o,n){
  (S.sessions||[]).forEach(s=>{
    (s.exs||[]).forEach(ex=>{if(ex.name===o)ex.name=n;});
    (s.exercises||[]).forEach(ex=>{if(ex.name===o)ex.name=n;});
  });
  if((S.prs||{})[o]){
    if(!S.prs[n]||(S.prs[o].rm1||0)>(S.prs[n].rm1||0))S.prs[n]=S.prs[o];
    delete S.prs[o];
  }
  (S.programmes||[]).forEach(p=>{
    (p.days||[]).forEach(d=>(d.exs||[]).forEach(ex=>{if(ex.name===o)ex.name=n;}));
    (p.exs||[]).forEach(ex=>{if(ex.name===o)ex.name=n;});
  });
  if(S.wkt&&S.wkt.exs)S.wkt.exs.forEach(ex=>{if(ex.name===o)ex.name=n;});
}
// Enregistre les modifs d'un exercice perso existant
function _saveCustomExEdit(newName,grp){
  const oldName=_editingCustomExName;
  const c=(S.customExercises||[]).find(e=>e.n===oldName);
  if(!c){_editingCustomExName=null;hideCustomExForm();return;}
  /* 🔤 ft-v1172 — LA MÊME CLÉ QUE L'IMPORT (`_cleNom`), et ici ça se voit tout de suite.
     ⛔ MESURÉ AVANT : renommer « SDT roumain » en « Souleve de Terre Roumain Barre » (sans
     l'accent) ne déclenchait AUCUNE fusion — l'app renommait simplement le perso, et il fallait
     recommencer. Or c'est exactement le geste qu'on demande à quelqu'un qui répare un import :
     *retaper à la main le nom du catalogue*, sur un téléphone, avec des accents et un « ° ».
     👉 Une frappe qui manque un accent DOIT fusionner, comme celle qui l'a. Et un renommage qui
     ne change QUE l'accent reste un simple renommage (la garde ci-dessous compare les clés). */
  if(_cleNom(newName)!==_cleNom(oldName)){
    const all=[...EXLIB,...(S.customExercises||[])];
    const clash=all.find(e=>_cleNom(e.n)===_cleNom(newName));
    if(clash){
      // Nom déjà pris → proposer de FUSIONNER : déplacer l'historique dans l'exercice existant + supprimer le perso
      showConfirm('Fusionner les exercices',
        '« '+clash.n+' » existe déjà. Déplacer l\'historique et les records de « '+oldName+' » dans « '+clash.n+' », puis supprimer « '+oldName+' » ?',
        ()=>_mergeCustomInto(oldName,clash.n),'Fusionner');
      return;
    }
  }
  const muscles=(_cexMusclesP.length||_cexMusclesS.length)?{p:[..._cexMusclesP],s:[..._cexMusclesS]}:null;
  c.g=grp;
  if(muscles)c.muscles=muscles; else delete c.muscles;
  if(_cexImg)c.img=_cexImg; else delete c.img;
  if(newName!==oldName){c.n=newName;_renameExEverywhere(oldName,newName);}
  _editingCustomExName=null;
  persist();
  hideCustomExForm();
  if(document.getElementById('mod-ex')&&document.getElementById('mod-ex').classList.contains('open'))filterEx();
  if(S.wkt)renderExBlocks();
  toast('Exercice modifié ✅','success');
}
// Fusionne un exercice perso dans un autre exercice existant : déplace séances/PRs/programmes,
// TRANSFÈRE la photo sur la cible (si elle n'en a pas déjà une), puis supprime le perso.
function _mergeCustomInto(oldName,targetName){
  // Récupère la photo du perso (img du perso OU exPhotos) AVANT de le supprimer.
  const src=(S.customExercises||[]).find(e=>e.n===oldName);
  const srcImg=(src&&src.img)||(S.exPhotos&&S.exPhotos[oldName])||'';
  _renameExEverywhere(oldName,targetName);
  S.customExercises=(S.customExercises||[]).filter(e=>e.n!==oldName);
  if(S.exPhotos&&S.exPhotos[oldName])delete S.exPhotos[oldName];
  // Transfère la photo sur la cible si elle n'en a pas déjà une (on n'écrase jamais la photo de la cible).
  if(srcImg){
    const tc=(S.customExercises||[]).find(e=>e.n===targetName);
    if(tc){ if(!tc.img)tc.img=srcImg; }                 // cible = exo perso → champ img
    else { if(!S.exPhotos)S.exPhotos={}; if(!S.exPhotos[targetName])S.exPhotos[targetName]=srcImg; } // cible = biblio → exPhotos
  }
  _editingCustomExName=null;
  persist();
  hideCustomExForm();
  if(document.getElementById('mod-ex')&&document.getElementById('mod-ex').classList.contains('open'))filterEx();
  if(S.wkt)renderExBlocks();
  toast('Fusionné dans « '+targetName+' » ✅','success');
}
// ─── PHOTO D'EXERCICE PERSO ───────────────────────────────────
// Réduit une image (fichier) en vignette légère (max 420px, JPEG) → data URI via callback
function _resizeImgFile(file,cb){
  const reader=new FileReader();
  reader.onload=e=>{
    const img=new Image();
    img.onload=()=>{
      const max=420;let w=img.width,h=img.height;
      if(w>=h){if(w>max){h=Math.round(h*max/w);w=max;}}
      else{if(h>max){w=Math.round(w*max/h);h=max;}}
      const cv=document.createElement('canvas');cv.width=w;cv.height=h;
      cv.getContext('2d').drawImage(img,0,0,w,h);
      try{cb(cv.toDataURL('image/jpeg',0.72));}catch(err){if(typeof toast==='function')toast('Image trop grande','error');}
    };
    img.onerror=()=>{if(typeof toast==='function')toast('Image illisible','error');};
    img.src=e.target.result;
  };
  reader.readAsDataURL(file);
}
// Photo choisie dans le formulaire de création
function onCexImgSelected(input){
  const file=input.files&&input.files[0];input.value='';
  if(!file)return;
  _resizeImgFile(file,d=>{_cexImg=d;_renderCexImgPreview();});
}
function _renderCexImgPreview(){
  const el=document.getElementById('cex-img-preview');if(!el)return;
  if(_cexImg){
    el.innerHTML='<img src="'+_cexImg+'" style="width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--sep);">'
      +'<button onclick="_clearCexImg()" style="background:none;border:none;color:var(--red);font-size:12px;font-weight:700;cursor:pointer;font-family:var(--font);touch-action:manipulation;">Retirer</button>';
    el.style.display='flex';
  }else{el.innerHTML='';el.style.display='none';}
}
function _clearCexImg(){_cexImg=null;_renderCexImgPreview();}
// Ajouter/changer la photo de N'IMPORTE quel exercice (perso OU bibliothèque).
// Perso → stockée dans customExercises[].img (déjà synchro). Bibliothèque → dans S.exPhotos[name].
function changeExImg(name){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';
  inp.onchange=()=>{
    const file=inp.files&&inp.files[0];if(!file)return;
    _resizeImgFile(file,d=>{
      const c=(S.customExercises||[]).find(e=>e.n===name);
      if(c){c.img=d;}
      else{if(!S.exPhotos)S.exPhotos={};S.exPhotos[name]=d;}
      persist();
      if(S.wkt)renderExBlocks();
      const md=document.getElementById('mod-ex');if(md&&md.classList.contains('open'))filterEx();
      toast('Photo ajoutée ✅','success');
    });
  };
  inp.click();
}
// Alias rétro-compat
function changeCustomExImg(name){ changeExImg(name); }
// Retirer une photo perso (revient à l'image par défaut si l'exercice en a une)
function removeExImg(name){
  const c=(S.customExercises||[]).find(e=>e.n===name);
  if(c&&c.img)delete c.img;
  if(S.exPhotos&&S.exPhotos[name])delete S.exPhotos[name];
  persist();
  if(S.wkt)renderExBlocks();
  const md=document.getElementById('mod-ex');if(md&&md.classList.contains('open'))filterEx();
  toast('Photo retirée','info');
}
// Source image d'un exercice — priorité : photo perso (custom OU bibliothèque) > image par défaut EX_YT
function _exImg(name){
  const c=(S.customExercises||[]).find(e=>e.n===name);
  if(c&&c.img)return c.img;
  if(S.exPhotos&&S.exPhotos[name])return S.exPhotos[name];
  // ⚠️ Les deux lignes ci-dessus restent EXACTES, exprès : elles lisent ce que la personne a
  // rangé sous SON nom. Seul le catalogue est résolu (nom ancien ou abrégé → nom du catalogue).
  const y=EX_YT[exNomCatalogue(name)];if(y&&y.img)return y.img;
  return null;
}
// A-t-il une photo PERSO (pas juste le gif par défaut) ?
function _hasUserPhoto(name){
  const c=(S.customExercises||[]).find(e=>e.n===name);
  return !!((c&&c.img)||(S.exPhotos&&S.exPhotos[name]));
}
// Ouvre la photo d'un exercice en grand (tap sur la vignette) — n'ajoute PAS l'exercice
function _viewExPhoto(name){
  const src=_exImg(name);if(!src)return;
  let ov=document.getElementById('ov-ex-photo');
  if(!ov){ov=document.createElement('div');ov.id='ov-ex-photo';ov.className='overlay';ov.style.zIndex='500';ov.onclick=e=>{if(e.target===ov)ov.classList.remove('open');};document.body.appendChild(ov);}
  ov.innerHTML='<div class="modal" style="max-width:92vw;padding:14px;text-align:center;">'
    +'<div style="font-weight:800;font-size:15px;color:var(--t1);margin-bottom:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+name+'</div>'
    +'<img src="'+src+'" style="max-width:100%;max-height:68vh;border-radius:12px;display:block;margin:0 auto;">'
    +'<button class="btn btn-bg2" style="width:100%;margin-top:12px;" onclick="document.getElementById(\'ov-ex-photo\').classList.remove(\'open\')">Fermer</button>'
    +'</div>';
  ov.classList.add('open');
}
/* 🔎⛔⛔ D'OÙ VIENT CE NOM ? — LE DÉTECTEUR (ft-v1166)
   Michel, après avoir posé le principe *« tout sauvegarder et accessible du moment que ce n'est
   pas des données personnelles »* : ***« vas-y prends le détecteur de noms »***.

   ⭐⭐ CE QUI LE JUSTIFIE EST UNE MESURE, PAS UNE INTUITION : **cinq versions en une semaine** ont
   eu exactement la même cause — *un nom n'a pas retrouvé sa donnée* : **ft-v1147** (cardio) ·
   **ft-v1148** (doublons) · **ft-v1156** (l'import suffixait les noms en « (ECH) ») ·
   **ft-v1160** (le contrôle d'intensité muet faute de record) · **ft-v1163** (la recherche à deux
   mots). 👉 ***Les cinq ont été trouvées par hasard ou par Michel. Aucune par une mesure.***

   ⛔⛔ ET LE SIGNAL EXISTAIT DÉJÀ À MOITIÉ, C'EST ÇA LE PLUS INSTRUCTIF. Cette fonction est
   appelée depuis **trois** endroits : quand la personne crée un exercice **exprès**, et depuis
   les **deux** chemins d'import quand un nom lu dans un document ne correspond à rien. Les trois
   écrivaient **la même ligne**, sans dire d'où elle venait.
   👉 ***Or un nom signalé par un IMPORT ou par MILO n'est pas une demande d'exercice : c'est un
   bug.*** Quelqu'un qui tape « Développé Michel » veut un exercice de plus ; « Développé couché
   (ECH) » écrit quatre fois par un import veut dire que la chaîne est cassée. **Même ligne,
   sens opposés** — et c'est exactement pour ça que ft-v1156 est resté invisible jusqu'à ce que
   Michel envoie une capture.

   ⛔ ET LE CHEMIN DE MILO NE SIGNALAIT RIEN DU TOUT : `_nomMiloVersCatalogue` rend le nom brut
   quand il ne reconnaît rien, en silence. La famille de bugs la plus coûteuse du moment
   n'avait **aucun** compteur.

   ⭐ R13 — ON N'INVENTE RIEN : le mécanisme est éprouvé (dédoublonnage local · `no-cors`
   fire-and-forget, donc jamais bloquant · `anonId` seul · agrégation dans un onglet du Sheet).
   **Il lui manquait UN CHAMP.**

   ⛔ RIEN DE PERSONNEL NE PART, et c'est le critère de Michel : un nom d'exercice décrit **le
   monde**, pas la personne. Ni e-mail, ni date de séance, ni charge.

   ⚠️ LE DÉDOUBLONNAGE PORTE MAINTENANT SUR `nom|source` ET NON SUR LE NOM SEUL : sans ça, le
   **premier** chemin qui signale un nom empêcherait les autres de le faire — on ne saurait
   jamais que Milo écrit aussi ce nom-là. *Un dédoublonnage trop large ne réduit pas le bruit,
   il efface le signal.* Conséquence assumée : les noms déjà signalés sous l'ancienne clé
   repartent **une fois** chacun ; le serveur agrège, donc c'est sans dommage. */
const _SRC_NOM={perso:1, import:1, milo:1};
function _reportCustomEx(name,grp,muscles,source){
  if(!S.url)return;
  const src=_SRC_NOM[source]?source:'perso';   // ⛔ jamais une valeur libre : trois sources, pas plus
  if(!S.reportedCustomEx)S.reportedCustomEx=[];
  const cle=name+'|'+src;
  if(S.reportedCustomEx.includes(cle))return;
  S.reportedCustomEx.push(cle);
  localStorage.setItem('ft4_rep_cex',JSON.stringify(S.reportedCustomEx));
  const body={action:'logCustomExercise',anonId:S.anonId||'anon',name,group:grp||'Autres',source:src};
  if(muscles){body.musclesP=muscles.p||[];body.musclesS=muscles.s||[];}
  fetch(S.url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)}).catch(()=>{});
}
/* 🔎🔇 LES RECHERCHES QUI NE RENDENT RIEN (ft-v1168) — le 2ᵉ point de mesure du détecteur.
   Michel, dans la foulée de ft-v1167 : ***« prends aussi les recherches qui ne rendent rien »***.

   ⭐ C'EST LA MÊME FAMILLE QUE ft-v1163 : *« biceps marteau »* rendait **zéro** alors que
   l'exercice s'appelle « Marteau » dans le groupe « Biceps » — les deux mots existaient, pas
   ensemble. **Et ce bug-là non plus n'a été trouvé que parce que Michel l'a dit en passant.**

   ⚠️⚠️ LE RISQUE DE CONCEPTION N'EST PAS CELUI DU DÉTECTEUR DE NOMS, ET C'EST LUI QUI DÉCIDE DE
   TOUT : **une recherche se tape lettre par lettre.** « biceps marteau » produit `b`, `bi`,
   `bic`, `bice`… qui rendent **tous** zéro à un moment. 👉 ***Signaler à chaque frappe noierait
   le signal sous ses propres préfixes*** — on mesurerait la vitesse de frappe, pas les mots qui
   manquent. D'où **l'anti-rebond** : on n'envoie qu'après `_RECH_PAUSE` ms **sans frappe**, et
   seulement si la recherche est **encore** vide à ce moment-là.

   ⛔ TROIS AUTRES GARDES, chacune pour une raison mesurée :
   · **3 caractères minimum** — en dessous, tout le monde tape les mêmes préfixes ;
   · **40 caractères maximum** — au-delà ce n'est plus un mot, c'est une phrase (et une phrase
     est bien plus susceptible de contenir quelque chose de personnel) ;
   · **dédoublonnage local** par `terme|genre`, comme `_reportCustomEx` (R13).

   ⛔⛔ ET LA VIE PRIVÉE EST LE 2ᵉ SUJET, PARCE QU'UNE BARRE DE RECHERCHE EST DU **TEXTE LIBRE**.
   Un nom d'exercice écrit par Milo décrit *le monde* ; ce que quelqu'un tape peut être
   *« gâteau anniversaire Léa »*. 👉 **Le serveur n'écrit le terme EN CLAIR qu'à partir de TROIS
   identifiants anonymes distincts** ; en dessous il ne garde qu'une **empreinte** et un
   compteur. *Un mot tapé par trois personnes sans lien cesse d'être identifiant — et c'est
   exactement le seuil à partir duquel il vaut la peine d'être traité.* **Un seul seuil, deux
   métiers : l'anonymat ET la pertinence.**
   ⚠️ *L'honnêteté de la limite* : le serveur **reçoit** le terme à chaque fois, il ne le
   **conserve** qu'au 3ᵉ. C'est le motif k-anonyme standard, et il vaut d'être dit tel quel
   plutôt que sur-vendu. */
const _RECH_PAUSE=1200, _RECH_MIN=3, _RECH_MAX=40;
let _rechTimer=null;
function _signalerRechercheVide(terme, genre){
  try{
    if(_rechTimer){ clearTimeout(_rechTimer); _rechTimer=null; }
    const t=String(terme||'').trim();
    if(t.length<_RECH_MIN || t.length>_RECH_MAX) return;
    /* ⛔ On capture le terme MAINTENANT et on revérifie PLUS TARD : entre les deux, la personne
       a pu continuer à taper — auquel cas c'est le nouveau terme qui compte, pas celui-ci. */
    _rechTimer=setTimeout(()=>{
      _rechTimer=null;
      try{
        if(!S.url) return;
        /* ⛔⛔ LA RE-VÉRIFICATION EST LE CŒUR DE L'ANTI-REBOND : le champ doit porter ENCORE ce
           terme. Sans elle, un préfixe abandonné partirait quand même une seconde plus tard. */
        const champ=document.getElementById(genre==='aliment'?'af-desc':'ex-search');
        if(!champ || String(champ.value||'').trim().toLowerCase()!==t.toLowerCase()) return;
        if(!S.reportedRechVide) S.reportedRechVide=[];
        const cle=t.toLowerCase()+'|'+genre;
        if(S.reportedRechVide.includes(cle)) return;
        S.reportedRechVide.push(cle);
        try{ localStorage.setItem('ft4_rep_rech',JSON.stringify(S.reportedRechVide)); }catch(e){}
        fetch(S.url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},
          body:JSON.stringify({action:'logSearchMiss',anonId:S.anonId||'anon',terme:t,genre:genre})}).catch(()=>{});
      }catch(e){}
    }, _RECH_PAUSE);
  }catch(e){}   // ⛔ jamais bloquant : une recherche ne doit pas dépendre d'un compteur
}
/* 🔎 « CE NOM DÉSIGNE-T-IL UN EXERCICE CONNU ? » — un seul propriétaire (R2).
   ⛔ Un exercice PERSO compte comme connu : la personne l'a créé exprès, il n'y a rien à
   signaler. ⛔ Et en cas de doute (exception, catalogue pas encore chargé) on rend **vrai** :
   *un détecteur qui crie à tort finit par être ignoré* — c'est la panne de ft-v1145. */
function _nomConnuCatalogue(nom){
  try{
    const brut=String(nom||'').trim(); if(!brut) return true;
    /* ⛔⛔ ON PASSE PAR `_memeExercice`, ET C'EST TOUT LE SUJET — mon premier jet comparait
       `exId(exNomCatalogue(nom))`, donc **« Developpe Couche » sans accents ressortait INCONNU**
       alors que l'exercice existe. C'est **exactement** le défaut que ft-v1160 a corrigé dix
       lignes plus haut, et son commentaire le dit noir sur blanc : *« la normalisation est
       indispensable, le résolveur NE SUFFIT PAS — `exNomCatalogue('Developpe Couche')` rend
       `'Developpe Couche'` tel quel »*.
       👉 ***J'ai reproduit dans le détecteur la faute qu'il est censé détecter*** — et pour un
       détecteur c'est la pire : il aurait crié sur des noms parfaitement valides, et on aurait
       appris à l'ignorer (la panne de ft-v1145). *Trouvé par mon propre témoin, pas par une
       relecture.* On réemploie donc le propriétaire unique (R2), on n'en écrit pas un second. */
    const meme=(typeof _memeExercice==='function')?_memeExercice(brut):null;
    if(!meme) return true;                       // ⛔ pas de propriétaire → on se tait
    if(typeof EXLIB!=='undefined' && EXLIB.some(e=>e&&meme(e.n))) return true;
    return ((S&&S.customExercises)||[]).some(e=>e&&meme(e.n));
  }catch(e){ return true; }
}

function saveCustomEx(){
  const name=(document.getElementById('custom-ex-name').value||'').trim();
  const grp=document.getElementById('custom-ex-grp').value;
  if(!name){toast("Entre un nom d'exercice",'error');return;}
  if(_editingCustomExName){ _saveCustomExEdit(name,grp); return; } // mode édition
  const all=[...EXLIB,...(S.customExercises||[])];
  if(all.find(e=>e.n.toLowerCase()===name.toLowerCase())){toast('Exercice déjà existant','error');return;}
  const similar=_findSimilar(name,all);
  if(similar){
    const lbl=similar.length>22?similar.slice(0,22)+'…':similar;
    showConfirm(
      'Exercice similaire trouvé',
      '"'+similar+'" ressemble à "'+name+'". Utiliser l\'exercice existant ?',
      ()=>{hideCustomExForm();addExercise(similar);},
      'Utiliser "'+lbl+'"',
      'Créer quand même',
      ()=>_doCreateCustomEx(name,grp)
    );
    return;
  }
  if(_cexSeraitMuet(name)){
    showConfirm(
      'Ajoute ses muscles ?',
      `L'app ne reconnaît pas « ${name} », et aucun muscle n'est coché. Sans ça il ne comptera pas dans tes statistiques par muscle, ni dans les couleurs de ton calendrier, et ses calories seront sous-estimées.\n\nCoche les muscles travaillés juste au-dessus — ça prend 5 secondes.`,
      ()=>{},                       // « Je coche » → on referme, le formulaire est resté ouvert
      'Je coche les muscles',
      'Créer quand même',
      ()=>_doCreateCustomEx(name,grp)
    );
    return;
  }
  _doCreateCustomEx(name,grp);
}
// Un exercice perso dont le NOM n'est reconnu par aucune règle ET dont les muscles ne sont pas
// cochés est « muet » : figurine grise, absent du volume par muscle et des couleurs du calendrier,
// calories au minimum, et Milo ne sait pas ce que c'est. Mesuré le 02/08 (« Machin Bizarre » :
// aucun muscle, aucun schéma). Rien ne le signalait — la personne ne pouvait pas le deviner.
// ⚠️ On PRÉVIENT, on ne bloque pas (R24 « informer sans bloquer ») : elle peut créer quand même.
function _cexSeraitMuet(name){
  try{
    if(_cexMusclesP.length||_cexMusclesS.length)return false;   // elle a coché : rien à signaler
    // ↪️ F05 (24/10/2026) : `_mscScores` exprès, pas `_mscScoresVus` — la question est « le NOM seul donne-t-il des muscles ? »
    const sc=(_mscScores([{name:name,sets:[{done:true}]}])||{}).sc||{};
    return Object.keys(sc).length===0;
  }catch(e){return false;}
}
function _doCreateCustomEx(name,grp){
  if(!S.customExercises)S.customExercises=[];
  const muscles=(_cexMusclesP.length||_cexMusclesS.length)?{p:[..._cexMusclesP],s:[..._cexMusclesS]}:null;
  S.customExercises.push({n:name,g:grp,custom:true,...(muscles&&{muscles}),...(_cexImg&&{img:_cexImg})});
  persist();_reportCustomEx(name,grp,muscles,'perso');hideCustomExForm();filterEx();toast(name+' créé !','success');
}

// ─── IMPORT PROGRAMME PAR PHOTO ──────────────────────────────
let _impPhotos=[],_impExtracted=null,_impMode='new';
let _histPhotos=[],_histExtracted=null,_histConflicts=[];
/* 🔬 DIAGNOSTIC D'IMPORT — INSTRUMENTATION SEULE, aucune logique métier.
   ⛔⛔ CE QU'IL SERT À PROUVER N'EST PAS UNE VALEUR, C'EST UNE PRÉSENCE. Sur un vrai
   document, `typesNormalises` vaudra 0 (le prompt interdit au modèle d'émettre un type
   inconnu) — et le client retombe AUSSI sur 0 quand le champ est absent. *Les deux cas sont
   indiscernables par la valeur.* On enregistre donc la PRÉSENCE séparément, avec
   `hasOwnProperty` : ⛔ jamais déduite d'un `>0`, sinon on remesurerait le trou qu'on ferme.
   ⛔ AUCUNE DONNÉE DU DOCUMENT N'ENTRE ICI : deux compteurs de lots et un nombre.
   ⚠️ NON PERSISTÉ, exprès — il décrit L'IMPORT COURANT. Une valeur qui survivrait au
   rechargement se lirait comme appartenant à l'import qu'on vient de faire (**R29**). */
let _histDiag=null;

/* 🧬 L'EMPREINTE DES DONNÉES UTILISATEUR — UN SEUL PROPRIÉTAIRE, APPELÉ DEUX FOIS (R2).
   ⛔⛔ C'EST LE POINT DE CONCEPTION DE TOUTE LA VALIDATION NON DESTRUCTIVE, et il tient dans
   une phrase : *la capture et la comparaison doivent employer EXACTEMENT la même projection.*
   Si l'avant regardait les dates et l'après les volumes, la comparaison dirait « identique »
   sur deux états différents — et ce serait un vert qui ne peut pas rougir (ft-v994).
   ⭐ Pourquoi une empreinte et pas un simple compteur : *un import qui remplacerait une séance
   au lieu d'en ajouter une laisserait le NOMBRE inchangé.* Le compte seul ne prouve rien.
   ⚠️ Ce qu'elle couvre est dit : les séances (date · nb d'exercices · volume) et les records
   (nom · 1RM · date). Elle ne couvre PAS le contenu série par série — ce serait plus lourd à
   calculer sur un long historique pour une garantie que `finalImportHist` rend déjà inutile
   (toute écriture y est concentrée, mesuré par fermeture transitive sur 168 fonctions). */
function _empreinteDonnees(){
  const ses=(S.sessions||[]);
  let txt='';
  for(let i=0;i<ses.length;i++){
    const s=ses[i]||{};
    /* ⚠️ `vol` ET `volume` : les deux orthographes existent selon l'écrivain (la séance en
       direct pose `vol`, l'import pose `volume`). En regarder une seule rendrait l'empreinte
       aveugle à la moitié de l'historique. */
    txt+=(s.date||'')+'#'+((s.exs||[]).length)+'#'+(s.vol||s.volume||0)+'|';
  }
  const noms=Object.keys(S.prs||{}).sort();
  for(let i=0;i<noms.length;i++){
    const r=S.prs[noms[i]]||{};
    txt+=noms[i]+'#'+(r.rm1||0)+'#'+(r.date||'')+'|';
  }
  let h=0x811c9dc5;                       // FNV-1a 32 bits — pas de crypto ici, on compare
  for(let i=0;i<txt.length;i++){ h^=txt.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; }
  return {seances:ses.length, records:noms.length, sha:('0000000'+h.toString(16)).slice(-8)};
}

/* 📷 ft-v1178 — UN SCAN NE MEURT PLUS EN ROUVRANT LA FENÊTRE. R2 : un seul propriétaire pour
   les trois imports (programme, historique, repas).
   ⛔⛔ LE DÉFAUT, ET IL N'EST PAS OÙ ON LE CROIT. Michel : *« si on fait une mauvaise manip on
   sort de la fenêtre, et hop le scan est perdu et je dois recommencer »*. Mesuré : `close*()`
   ne détruit **RIEN** — il retire juste la classe `open`. C'est `open*()` qui remettait tout à
   zéro. 👉 ***Le scan survivait à la fermeture et mourait à la réouverture*** : entre les deux,
   les photos ET le programme extrait étaient encore en mémoire, personne n'allait les chercher.
   ⛔ ET LE CLIC À CÔTÉ FERME SANS RIEN DEMANDER (aucun `data-no-dismiss` sur les 3 overlays).
   Donc une mauvaise manip suffisait à jeter **un appel IA déjà payé**.
   ⭐ L'AUDIT (demandé par Michel avant de coder) a trouvé que ce sont **TROIS** imports, pas un :
   programme, historique **et repas** — les trois avec une extraction issue d'un appel IA.
   ⚠️ LA MOITIÉ QUI REND L'AUTRE SÛRE : il faut VIDER après un import réussi. Sans ça, on
   proposerait de reprendre un scan déjà importé — un piège pire que le défaut réparé. */
function _scanEnCours(photos, extrait){
  return (Array.isArray(photos) && photos.length>0) || !!extrait;
}
/* Affiche la bande « scan repris · Recommencer ». ⛔ R24 — on informe SANS BLOQUER : pas de
   pop-up qui se met en travers, mais une sortie **visible** (ft-v633), parce qu'on ne devine pas
   qu'un scan a été repris et on doit pouvoir en relancer un. */
function _bandeauReprise(id, onReset){
  const el=document.getElementById(id); if(!el) return;
  el.style.display='flex';
  el.onclick=e=>{ if(e.target && e.target.dataset && e.target.dataset.reset!==undefined){ onReset(); } };
}
function _cacheReprise(id){ const el=document.getElementById(id); if(el)el.style.display='none'; }

function openImportProg(){
  /* ⭐ On REPREND si un scan est en cours, sinon on repart de zéro comme avant. */
  if(_scanEnCours(_impPhotos,_impExtracted)){
    _bandeauReprise('imp-reprise', impRecommencer);
    if(_impExtracted){ impGoStep(4); if(typeof _renderImpConfirm==='function')_renderImpConfirm(); }
    else { impGoStep(2); if(typeof _renderImpThumbs==='function')_renderImpThumbs(); }
  }else{
    impRecommencer(true);
  }
  document.getElementById('ov-import-prog').classList.add('open');
}
/* Vide le scan. `silencieux` = appelé à l'ouverture d'un import neuf (rien à annoncer). */
function impRecommencer(silencieux){
  _impPhotos=[];_impExtracted=null;_impMode='new';
  _cacheReprise('imp-reprise');
  impGoStep(1);
  if(!silencieux && typeof toast==='function')toast('Nouveau scan','info');
}
function closeImportProg(){document.getElementById('ov-import-prog').classList.remove('open');}

function impGoStep(n){
  [1,2,3,4].forEach(i=>{
    const s=document.getElementById('imp-s'+i);
    if(s)s.style.display='none';
    const dot=document.getElementById('imp-dot-'+i);
    if(dot)dot.classList.toggle('active',i===n);
  });
  const s=document.getElementById('imp-s'+n);
  if(s)s.style.display=(n===1||n===4)?'block':'flex';
  if(n===1)['imp-cam-inp','imp-gal-inp','imp-more-inp'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
}

function addImportPhoto(input){
  const files=[...input.files];if(!files.length)return;
  const loadFile=f=>new Promise(res=>{
    const img=new Image(),url=URL.createObjectURL(f);
    img.onload=()=>{
      const max=1200,canvas=document.createElement('canvas');
      let w=img.width,h=img.height;
      if(w>max||h>max){const r=Math.min(max/w,max/h);w=Math.round(w*r);h=Math.round(h*r);}
      canvas.width=w;canvas.height=h;
      const _c2d=canvas.getContext('2d');
      if(!_c2d){URL.revokeObjectURL(url);res(null);return;}
      _c2d.drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url);
      res({data:canvas.toDataURL('image/jpeg',0.82).split(',')[1],type:'image/jpeg'});
    };
    img.src=url;
  });
  Promise.all(files.map(loadFile)).then(results=>{
    _impPhotos.push(...results.filter(Boolean));
    _renderImpThumbs();
    impGoStep(2);
  });
}

function _loadPDFJS(){
  return new Promise((res,rej)=>{
    if(window.pdfjsLib){res();return;}
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
    s.onload=()=>{
      pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      res();
    };
    s.onerror=()=>rej(new Error('Impossible de charger PDF.js'));
    document.head.appendChild(s);
  });
}
/* 🔐 OUVRIR UN PDF, MÊME PROTÉGÉ PAR MOT DE PASSE — Michel, 21/08 : « j'ai envie de mettre
   ma prise de sang mais c'est protégé par un mot de passe, je vais comment ? ». Les
   laboratoires livrent très souvent leurs bilans en PDF chiffré. Jusqu'ici l'app rendait
   « Souci lecture fichier » : un message qui dit qu'il y a un problème sans dire LEQUEL,
   donc sans dire quoi faire. La personne n'avait aucun moyen de deviner qu'il suffisait
   d'un mot de passe.
   ⭐ LE CORRECTIF VIT ICI, PAS DANS L'IMPORT DU BILAN (R2) : quatre imports lisent des PDF
   (bilan sanguin, programme, historique, repas). Un seul propriétaire de l'ouverture =
   les quatre héritent du même comportement et ne peuvent pas diverger.
   ⛔ LE MOT DE PASSE NE QUITTE JAMAIS LE TÉLÉPHONE. Il sert à déchiffrer le PDF EN LOCAL
   (pdf.js tourne dans le navigateur) ; ce sont les IMAGES rendues qui partent ensuite. Il
   n'est ni stocké, ni synchronisé, ni envoyé — cette fonction ne touche ni `S`, ni le
   réseau. ⚠️ Honnêteté : `prompt()` affiche ce qu'on tape en clair, ce n'est pas un champ
   masqué. Sur son propre téléphone, c'est acceptable ; le dire l'est aussi.
   ⚠️ ET ON NE DEMANDE UN MOT DE PASSE QUE SI C'EN EST UN. pdf.js signale le chiffrement par
   une exception NOMMÉE ; tout autre échec (fichier corrompu, pas un PDF) remonte tel quel.
   Sans cette distinction, un fichier abîmé ferait réclamer un mot de passe qui n'existe pas. */
const _PDF_ESSAIS_MAX = 3;
async function _pdfOuvrir(f){
  await _loadPDFJS();
  const buf=await f.arrayBuffer();
  let mdp;
  for(let essai=0; essai<_PDF_ESSAIS_MAX; essai++){
    try{
      // ⚠️ Une COPIE fraîche à chaque essai : pdf.js prend possession du tampon et le
      // détache. Le réutiliser tel quel ferait échouer la 2ᵉ tentative pour une raison
      // qui n'a rien à voir avec le mot de passe.
      // 🔒 SECU-01 : `isEvalSupported:false` vit DANS le littéral, donc à CHAQUE essai (mot de passe compris) — ne pas le
      // déplacer sous une condition. Témoin : tests/parcours/pdf_securite.js (B-F1PDFJS) ; dossier de la correction : privé (D-192).
      const opts={ data:new Uint8Array(buf.slice(0)), isEvalSupported:false };
      if(mdp!==undefined) opts.password=mdp;
      return await pdfjsLib.getDocument(opts).promise;
    }catch(e){
      const estMdp = !!(e && (e.name==='PasswordException' || e.code===1 || e.code===2));
      if(!estMdp) throw e;
      const rep = prompt(e.code===2
        ? 'Mot de passe incorrect. Réessaie :'
        : 'Ce PDF est protégé par un mot de passe.\n\nEntre-le (souvent ta date de naissance).\n\nIl reste sur ton téléphone : il sert à ouvrir le fichier ici, il n\'est jamais envoyé.');
      // ⛔ Renoncer est une réponse valable : on sort, on ne redemande pas en boucle.
      if(rep===null) throw new Error('mot de passe non saisi');
      mdp=rep;
    }
  }
  // ⛔ Sortie garantie : sans ce plafond, un mot de passe qu'on ne retrouve pas piégerait
  // la personne dans une suite de fenêtres sans fin.
  throw new Error('mot de passe refusé '+_PDF_ESSAIS_MAX+' fois');
}

async function _pdfToImages(f){
  const pdf=await _pdfOuvrir(f);
  const MAX_PAGES=8,MAX_DIM=1200;
  /* 🚫 PLUS DE 8 PAGES = REFUSÉ, JAMAIS TRONQUÉ (IMPORT PDF, 13/11/2026 — « GO correctif PDF supérieur à 8 pages » de Michel ; sa décision du 07/10 : « jamais silencieuse »).
     Avant : la boucle s'arrêtait à la 8ᵉ page SANS UN MOT — les pages suivantes disparaissaient et rien ne le disait (une page ignorée peut être la séance facultative d'un programme).
     Le refus se fait AVANT tout rendu : aucune page n'entre (jamais d'import partiel), aucun travail inutile. De 1 à 8 pages : strictement inchangé.
     ⚠️ Le message est lu derrière « Erreur PDF : » par les deux appelants (programme ET historique : une seule porte, R2) — il dit le nombre de pages, la limite, et que rien n'a été ajouté. */
  if(pdf.numPages>MAX_PAGES)throw new Error('ce PDF a '+pdf.numPages+' pages, la limite est de '+MAX_PAGES+' pages par import — rien n\'a été ajouté');
  const pages=[];
  for(let i=1;i<=pdf.numPages;i++){
    const page=await pdf.getPage(i);
    const vp0=page.getViewport({scale:1});
    const scale=Math.min(MAX_DIM/vp0.width,MAX_DIM/vp0.height,2);
    const vp=page.getViewport({scale});
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(vp.width);
    canvas.height=Math.round(vp.height);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    await page.render({canvasContext:ctx,viewport:vp}).promise;
    pages.push({
      data:canvas.toDataURL('image/jpeg',0.85).split(',')[1],
      type:'image/jpeg',
      name:f.name+(pdf.numPages>1?' p.'+i:'')
    });
  }
  return pages;
}
/* 📐 LE CONTRAT DE LECTURE — COMPLETE / PARTIAL / UNKNOWN (13/09/2026, décision de Michel)
   ⛔⛔ UNE LECTURE PARTIELLE N'EST PAS UN SUCCÈS, et ce n'est pas non plus une exception :
   c'est un ÉTAT, qui doit remonter jusqu'à l'appelant.
   MESURÉ LE 13/09 sur les vrais fichiers de Michel, avec la vraie bibliothèque : `_pdfToText`
   rendait **682 lignes d'un fichier de 22 pages SANS RIEN SIGNALER** (plafond `MAX_PAGES=15`,
   **31 % du contenu jamais lu**). *Une lecture partielle était indiscernable d'une lecture
   complète* — et pour une cascade de crans, c'est **un succès qui ment**, plus dangereux qu'un
   échec : le cran s'arrête sur un résultat incomplet et le cran suivant n'est jamais appelé.
   ⛔ `raison` est un CODE, jamais un message d'interface : un texte affichable ici serait un
   second propriétaire de ce que voit la personne, et les deux divergeraient (R2). L'affichage
   se décide CHEZ L'APPELANT. */
const LIRE_COMPLET = 'COMPLETE';   // tout le document a été lu
const LIRE_PARTIEL = 'PARTIAL';    // lu, mais pas en entier → ne JAMAIS traiter comme un succès
const LIRE_INCONNU = 'UNKNOWN';    // rien d'exploitable → on peut descendre d'un cran

// Extraction de la COUCHE TEXTE d'un PDF (100% local, 0 IA) — pour le Mode Test VM.
// Regroupe les fragments par ligne via leur coordonnée Y.
// Rend le contrat ci-dessus : {etat, lignes, pagesLues, pagesTotal, raison}.
async function _pdfToText(f){
  const pdf=await _pdfOuvrir(f);   // même porte d'entrée que _pdfToImages (R2)
  /* ⛔ MAX_PAGES NE BOUGE PAS DANS CE CHANTIER — consigne de Michel, mot pour mot : « pas de
     correction silencieuse du plafond de pages sans d'abord rendre la troncature observable ».
     Le relever, le supprimer ou découper le document est une DÉCISION SÉPARÉE, qui se prendra
     en VOYANT le chiffre (mémoire d'un vieil iPhone, durée de lecture, taille d'envoi). */
  const MAX_PAGES=15, lines=[];
  const pagesTotal=pdf.numPages;
  const pagesLues=Math.min(pagesTotal,MAX_PAGES);
  for(let i=1;i<=pagesLues;i++){
    const page=await pdf.getPage(i);
    const tc=await page.getTextContent();
    const rows=[];
    tc.items.forEach(it=>{
      const s=(it.str||''); if(!s.trim())return;
      const y=Math.round(it.transform[5]);
      let row=rows.find(r=>Math.abs(r.y-y)<=3);
      if(!row){ row={y,parts:[]}; rows.push(row); }
      row.parts.push({x:it.transform[4],s});
    });
    rows.sort((a,b)=>b.y-a.y);                        // haut → bas (Y décroissant en repère PDF)
    rows.forEach(r=>{
      r.parts.sort((a,b)=>a.x-b.x);
      const txt=r.parts.map(p=>p.s).join(' ').replace(/\s+/g,' ').trim();
      if(txt) lines.push(txt);
    });
  }
  /* ⭐ L'ORDRE DES TESTS EST UN CHOIX, PAS UN HASARD : « rien lu » l'emporte sur « tronqué ».
     Un document de 22 pages dont les 15 premières n'ont AUCUN texte doit rendre UNKNOWN, pas
     PARTIAL — parce que la seule chose utile à en faire est de DESCENDRE D'UN CRAN (l'OCR).
     Rendre PARTIAL annoncerait « lu en partie » avec zéro ligne : la cascade s'arrêterait sur
     un résultat vide en croyant avoir réussi à moitié. ⛔ Figé par un témoin, pour que ce choix
     ne soit pas « corrigé » par quelqu'un qui le lirait comme une inversion (R30). */
  if(!lines.length)        return {etat:LIRE_INCONNU, lignes:lines, pagesLues, pagesTotal, raison:'aucune_couche_texte'};
  if(pagesLues<pagesTotal) return {etat:LIRE_PARTIEL, lignes:lines, pagesLues, pagesTotal, raison:'plafond_pages'};
  return {etat:LIRE_COMPLET, lignes:lines, pagesLues, pagesTotal, raison:''};
}
async function addImportFile(input){
  const files=[...input.files];if(!files.length)return;
  const MAX_MB=15;
  const results=[];
  for(const f of files){
    if(f.size>MAX_MB*1024*1024){toast('Fichier trop volumineux (max '+MAX_MB+' MB)','error');continue;}
    const name=f.name.toLowerCase();
    if(f.type==='application/pdf'||name.endsWith('.pdf')){
      try{
        toast('Lecture du PDF…','info');
        const pages=await _pdfToImages(f);
        if(!pages.length){toast('PDF vide ou illisible','error');continue;}
        results.push(...pages);
      }catch(e){toast('Erreur PDF : '+(e.message||e),'error');}
    }
  }
  if(results.length){
    _impPhotos.push(...results);
    _renderImpThumbs();
    impGoStep(2);
  }
}

function _renderImpThumbs(){
  const el=document.getElementById('imp-thumbs');if(!el)return;
  el.innerHTML=_impPhotos.map((p,i)=>{
    const fileIcon=p.isXlsx?'📊':p.isText?'📝':'📄';
    const thumb=(p.isPdf||p.isText)
      ?`<div style="width:72px;height:72px;border-radius:8px;border:2px solid var(--sep);background:var(--bg3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;"><span style="font-size:24px;">${fileIcon}</span><span style="font-size:9px;color:var(--t3);max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escNote(p.name||'Fichier')}</span></div>`
      :`<img src="data:${p.type};base64,${p.data}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;border:2px solid var(--sep);">`;
    return`<div style="position:relative;display:inline-block;">${thumb}<button onclick="removeImpPhoto(${i})" style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:10px;background:var(--red);color:#fff;border:none;font-size:11px;line-height:1;cursor:pointer;padding:0;font-family:var(--font);">✕</button></div>`;
  }).join('');
}

function removeImpPhoto(i){
  _impPhotos.splice(i,1);
  if(!_impPhotos.length){impGoStep(1);return;}
  _renderImpThumbs();
}

// Décision Michel 31/07 : la lecture IA d'un programme utilise la clé API → 2 imports
// gratuits, ILLIMITÉ en Premium (« sinon les gens vont mettre 200 programmes »).
// Créer/éditer un programme À LA MAIN reste gratuit et illimité.
const PROG_FREE_LIMIT=2;
async function analyzeImportPhotos(){
  if(!_impPhotos.length){toast('Ajoute au moins une photo','error');return;}
  if(!S.url){toast('Connexion Apps Script requise','error');return;}
  if(!S.premium&&(S.progImports||0)>=PROG_FREE_LIMIT){
    if(window._premiumPending){toast('Vérification du statut premium…','info');return;}
    toast('Tes '+PROG_FREE_LIMIT+' imports gratuits de programme sont utilisés 🙂 Illimité en Premium.','info');
    if(typeof openPremiumInfo==='function')setTimeout(openPremiumInfo,600);
    return;
  }
  impGoStep(3);
  let _rawResp='';
  try{
    const r=await fetch(_aiUrl('importProgram'),{method:'POST',redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'importProgram',images:_impPhotos,catalogue:_catalogueImport()})});
    _rawResp=await r.text();
    console.log('[Import] Réponse brute Apps Script :', _rawResp);
    const d=JSON.parse(_rawResp);
    if(d.status!=='ok'||!d.data)throw new Error(d.error||'Extraction échouée');
    _impExtracted=d.data;
    _impLireCharges();     // IMPORT PDF 15/11 : les charges sont LUES une fois (forme canonique, fourchettes conservées en fin de note) — avant tout regroupement
    if(!S.premium){S.progImports=(S.progImports||0)+1;persist();if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();} // compte l'import réussi (limite gratuite)
    _mergeImportSeances(); // fusionne « Séance 1 - Dorsaux/Biceps/… » en UNE séance (groupes = sections internes)
    _mergeImportBlocsEch();      // ⛔ UN SEUL filet (IMPORT-IA-FIDELITE-01) : le regroupement échauffement + travail, AVANT le rattachement VM.
                                 // L'ordre compte : il rend au nom sa forme nue (« Développé couché »), et c'est CE nom-là que le catalogue sait
                                 // reconnaître. Après, on rattacherait « Développé couché (échauffement) » — c'est-à-dire rien.
    _impConserverSpeciales();    // les séries « en couleur » du document ne sont plus jetées en silence
    _vmMatchExtracted();   // VM : rattache aux références EXLIB (évite les doublons) AVANT l'aperçu
    _impCardioAConfirmer();      // D-167 : un échauffement d'un mouvement INCONNU avec une durée en note n'est jamais rangé au cardio sans un oui : l'aperçu demande (après le rattachement : on juge le nom FINAL)
    _impOuverts.clear(); _impRepos=null;   // un NOUVEAU scan repart d'un aperçu fermé (l'état d'écran d'avant ne le concerne plus)
    _renderImpConfirm();
    impGoStep(4);
  }catch(e){
    console.error('[Import] Erreur :', e.message, '| Réponse brute :', _rawResp);
    impGoStep(2);
    toast('Erreur analyse : '+e.message,'error');
  }
}

/* ═══ 📚 LA LISTE QUI PART AVEC LE DOCUMENT — ft-v1164 (07/09/2026) ══════════════════════════
   ⛔⛔ MESURÉ AVANT D'ÉCRIRE UNE LIGNE : le prompt d'import faisait 8 577 caractères et contenait
   **ZÉRO** nom du catalogue, et l'app envoyait `{action:'importProgram', images}` — la liste
   n'était **jamais transmise**. 👉 ***Le modèle écrivait « Presse 45 degrés » parce que c'est ce
   qu'il y a sur la feuille, et personne ne lui avait dit que l'app appelle ça « Press Jambes 45° ».***
   Sur l'import réel de Michel : **4 exercices créés en douce**, donc sans photo, sans figurine et
   sans historique — il a lu « aucun repère » sur une presse où il avait fait 280 kg.

   ⭐⭐ C'est **R8**, et elle est écrite dans `CLAUDE.md` : *une consigne qui NOMME une source sans
   que cette source soit dans le contexte*. `coach.js` l'envoie à **Milo depuis ft-v713** ; personne
   ne l'avait fait pour l'import. *Un correctif posé sur une porte et pas sur sa jumelle.*

   ⛔ LES EXERCICES PERSO EN FONT PARTIE, et ce n'est pas un détail : si la personne a déjà créé
   « Presse 45 degrés » à la main, le prochain import doit retomber sur LE SIEN et non en fabriquer
   un deuxième. C'est le même raisonnement que `_catalogueContext()` chez Milo (R13 : on reprend le
   patron du voisin, on n'en invente pas un autre). */
function _catalogueImport(){
  try{
    const noms=[];
    if(typeof EXLIB!=='undefined') EXLIB.forEach(e=>{ if(e&&e.n) noms.push(e.n); });
    (S.customExercises||[]).forEach(e=>{ if(e&&e.n) noms.push(e.n); });
    return [...new Set(noms)];          // EXLIB liste un squat 2× (Jambes + Fessiers)
  }catch(e){ return []; }               // jamais bloquant : sans liste, le serveur garde le prompt d'avant
}

// Fusionne les « jours » d'import qui partagent le MÊME numéro de séance : « Séance 1 - Dorsaux »
// + « Séance 1 - Biceps » + « Séance 1 - Triceps » = UNE séance (les groupes musculaires sont des
// sections INTERNES, pas des séances distinctes — Règle 0 du projet). Local & déterministe : ne
// dépend pas du modèle, qui découpe parfois à tort quand le doc met un en-tête par groupe.
function _seanceNum(label){ const m=String(label||'').match(/s[ée]ance\s*(\d+)|jour\s*(\d+)|\bday\s*(\d+)|workout\s*(\d+)/i); return m?(m[1]||m[2]||m[3]||m[4]):null; }
function _seanceKw(label){ const m=String(label||'').match(/(s[ée]ance|jour|day|workout)/i); const k=(m?m[1]:'séance').toLowerCase(); return k==='séance'||k==='seance'?'Séance':k.charAt(0).toUpperCase()+k.slice(1); }
function _mergeImportSeances(){
  if(!_impExtracted||!(_impExtracted.days||[]).length)return;
  const out=[]; let merged=0;
  _impExtracted.days.forEach(day=>{
    const n=_seanceNum(day.label), prev=out[out.length-1];
    /* 🅰️🅱️ IMPORT-IA-FIDELITE-01 : « Jour 3 … Semaine A » et « Jour 3 … Semaine B » sont deux VARIANTES d'un même jour, une
       semaine sur deux — jamais une seule séance. Sans ce garde, deux libellés « Jour 3 — Semaine A / B » portant le même
       numéro auraient été collés (les exercices de la A mêlés à ceux de la B). */
    const _va=prev?_varianteSemaine(prev.label):null, _vb=_varianteSemaine(day.label);
    const _ma=prev?_marqueSeance(prev.label):null, _mb=_marqueSeance(day.label);   // ⛔ une facultative / « bis » ne se colle JAMAIS à sa voisine (IMPORT PDF)
    if(prev && n!=null && _seanceNum(prev.label)===n && !(_va&&_vb&&_va!==_vb) && _ma===_mb){
      prev.exercises=(prev.exercises||[]).concat(day.exercises||[]);
      prev.label=_seanceKw(prev.label)+' '+n+(_ma==='facultative'?' (facultative)':(_ma==='bis'?' bis':''));   // « Séance N » propre (groupes musculaires = sections internes) — le mot « facultative » / « bis » reste dans le libellé
      merged++;
    } else out.push(day);
  });
  _impExtracted.days=out;
  if(merged)console.log('[Import] '+merged+' sous-séance(s) fusionnée(s) par numéro de séance');
}

/* 🔥🔥 LE FILET DÉTERMINISTE DES ÉCHAUFFEMENTS — ft-v1158 (07/09/2026).
   Jumeau de `_mergeImportSeances` juste au-dessus, et pour EXACTEMENT la même raison :
   le modèle découpe parfois à tort, et l'app ne doit pas en dépendre.

   ⛔⛔ LE CAS RÉEL, ET IL EST MESURÉ. Le document de Michel a une colonne « Type » (ECH /
   TRAV). Ses 4 lignes d'échauffement du développé couché (50×5, 65×3, 80×2, 85×1) sont
   ressorties en 4 EXERCICES nommés « Développé couché (ECH) ». ft-v1156 a ajouté au prompt
   le champ `setTypePerSet` pour que le modèle le dise proprement ; sur ses deux vidéos du
   07/09 à 11:06 — soit APRÈS le déploiement — le résultat est le même, seulement renommé
   « Développé couché (échauffement) ». 👉 ***Le modèle a relu la nouvelle règle et ne l'a
   pas suivie.*** Un prompt est probabiliste : tant que la correction vit uniquement là, on
   ne peut ni la prouver ni la garantir (R7 — le prompt est le DERNIER levier, pas le premier).

   ⭐ CE QU'ON FAIT ICI, SANS MODÈLE : plusieurs lignes CONSÉCUTIVES dont le nom se réduit au
   même nom de base une fois le marqueur d'échauffement retiré, SUIVIES d'une ligne portant ce
   nom de base nu = UN exercice, dont les premières séries sont des échauffements.

   ⛔ LA LIGNE DE TRAVAIL EST OBLIGATOIRE. Sans elle on ne fusionne rien, on ne renomme rien,
   on ne touche à rien : un échauffement isolé reste ce que le document en dit. *On ne devine
   pas à la place de quelqu'un quand on n'a pas de quoi trancher* (R29).

   ⛔ ET ÇA NE REMPLACE PAS `setTypePerSet` (ft-v1156), ça s'y AJOUTE. Si le backend renvoie le
   champ, les noms ne portent aucun marqueur et cette fonction ne trouve rien à faire. Les deux
   coexistent — *un correctif qui REMPLACE le filet au lieu de s'y ajouter devient une
   régression le jour où il ne s'applique pas* (leçon de ft-v1152).

   ⚠️ MIS À JOUR LE 02/11/2026 (IMPORT-IA-FIDELITE-01) — ÉCRIT POUR QUE PERSONNE NE LE « RÉPARE » (R30).
   `_mergeImportEchauffements` et `_fusionneEch` N'EXISTENT PLUS. Ce filet et `_mergeImportBlocsEch` répondaient à la même
   question (« ces lignes forment-elles UN exercice ? ») avec deux preuves, deux tests d'identité et deux fusions qui
   divergeaient. Il n'y en a plus qu'UNE : preuve = `_typesLigneImport`, identité = `_identiteBlocImport`, fusion =
   `_fusionneBlocImport`. Ce que ce filet faisait en plus — fusionner d'office une ligne de travail qui PROLONGE le nom
   (« X » puis « X / haltères ») — est devenu une PROPOSITION à confirmer : « guidé / haltères » peut désigner deux
   mouvements (consigne de Michel, 02/11). `_nomSansEch` reste (c'est une preuve d'échauffement). */
function _nomSansEch(name){
  const raw=String(name==null?'':name).trim();
  const m=raw.match(/^(.*?)\s*[([]([^)\]]*)[)\]]\s*$/);   // un parenthésé EN FIN de nom, et lui seul
  if(!m)return null;
  // ⛔ borné par \b : « echauffement leger » et « ech » comptent, « leg curl » ou « shoulder press » non
  if(!/^(ech|echauff\w*|warm[\s-]?up|warmup)\b/.test(_naz(m[2])))return null;
  const base=m[1].trim();
  return base||null;   // un nom qui ne serait QUE « (ECH) » n'a pas de base : on ne touche pas
}
/* ⭐⭐ « EST-CE LA LIGNE DE TRAVAIL DE CES ÉCHAUFFEMENTS ? » — et ce n'est PAS une simple égalité.
   MESURÉ sur la 2ᵉ vidéo de Michel : ses échauffements s'appellent « Développé épaules guide
   (échauffement léger / progressif) » et sa ligne de travail « **Développé épaules guide /
   haltères** ». Une égalité stricte n'aurait rien fusionné là — et lui aurait laissé deux faux
   exercices de plus. On accepte donc que la ligne de travail PROLONGE le nom de base.
   ⛔⛔ MAIS SEULEMENT DERRIÈRE UN SÉPARATEUR (` / `, `-`, `(`, `:`, `,`), JAMAIS UN SIMPLE MOT.
   *C'est ce garde-là qui décide de tout* : sans lui, « Squat (échauffement) » suivi de « Squat
   **Bulgare** » se fusionnerait — deux exercices différents, et les charges d'échauffement du
   squat classique se retrouveraient sur une fente. Un contre-test le fige (R29 : le coût de
   l'erreur décide de la méthode). */
function _estLaLigneDeTravail(nom,base){
  const n=_naz(String(nom==null?'':nom).trim());
  if(n===base)return true;
  if(n.indexOf(base)!==0)return false;
  return /^[\s]*[/\-(:,]/.test(n.slice(base.length));   // un séparateur, pas un mot de plus
}
/* ⏱️ LE REPOS BRUT D'UNE SÉRIE — UN SEUL PROPRIÉTAIRE (IMPORT-IA-FIDELITE-01, R2). Le texte du document, tel que l'IA
   l'a recopié (« 3 mins », « 60-90 s »), sans le lire : c'est `_reposLire` (constants.js) qui le lit. La valeur de LA série
   si elle en a une, sinon celle de l'exercice, sinon `null`. ⚠️ Une valeur par série VIDE (« ») compte pour absente :
   le contrat du Worker rend toujours `restPerSet` à la longueur des séries, avec « » là où la ligne n'a rien dit — la lire
   comme une valeur ferait taire le repos écrit au niveau de l'exercice. */
function _restBrut(ex,s){
  const plein=v=>v!=null&&String(v).trim()!=='';
  if(ex&&ex.restPerSet&&plein(ex.restPerSet[s]))return ex.restPerSet[s];
  return (ex&&plein(ex.rest))?ex.rest:null;
}
/* ⚖️ LES CHARGES D'UN EXERCICE IMPORTÉ — UN SEUL PROPRIÉTAIRE (R2) — IMPORT PDF, mission du 15/11/2026, correction A.
   ⛔⛔ LE DÉFAUT MESURÉ SUR UNE RECETTE iPHONE (exemples INVENTÉS, de la même forme). Un document écrivait un échauffement « Barre / 30 / 45 / 55 / 60 kg » (5 séries). Le modèle a rendu 4 charges (il a
   omis « Barre ») ; l'app posait ces 4 valeurs sur les 4 PREMIÈRES séries et comblait la 5ᵉ avec `kg` de l'exercice : la barre avait disparu, toutes les charges étaient
   décalées d'un cran et la dernière répétée, SANS un mot (aperçu : 30 × 10 · 45 × 5 · 55 × 3 · 60 × 1 · 60 × 1). Rejoué sur un équivalent fictif (banc B-ICF) : le défaut est
   DOUBLE — le modèle omet une charge ; l'app, elle, en FABRIQUE une et décale les autres.
   ⭐ LES RÈGLES. Aucune valeur n'est jamais inventée, même signalée (décision de Michel du 02/11 pour les reps, étendue aux charges) :
     · un tableau de la BONNE longueur se lit série par série ; un tableau de la MAUVAISE longueur n'est JAMAIS aligné (on ne sait pas QUELLE série manque) : toutes les charges de
       l'exercice restent « non renseignées » et les valeurs lues sont gardées à part (`_kgPartiel`) pour que l'aperçu le DISE ;
     · une charge écrite pour tout l'exercice (« 55 kg », pas de tableau) vaut pour chaque série ; `kg: 0` ou absent = non renseignée ;
     · « BARRE À VIDE » n'est PAS une charge non renseignée : un `0` dans un tableau qui contient au moins une charge positive, ou « barre » / « à vide » écrit en toutes lettres,
       est `'vide'` (explicite) ; un tableau de zéros SEULS est du remplissage (charges inconnues) ;
     · une valeur est un NOMBRE (« 137,5 », « 130 kg » → 137.5, 130) ; une fourchette (« 57-63 ») vaut sa BORNE BASSE (comme les repos, décision du 08/11) et son texte est conservé dans
       la note (`_impLireCharges`) ; un texte sans chiffre (« charge confortable ») ne devient jamais un nombre.
   Forme canonique d'un tableau de charges : nombre > 0 · `'vide'` · `null` (non renseignée), toujours de la longueur des séries. Lecture idempotente. */
const _KG_VIDE=/^(?:(?:la )?barre(?: (?:a vide|seule|vide))?|(?:a )?vide)$/;
function _kgLu(v){
  if(v==null||v==='')return {n:null,vide:false};
  if(typeof v==='number')return (isFinite(v)&&v>=0)?{n:v,vide:false}:{n:null,vide:false};
  const s=String(v).trim();
  if(_KG_VIDE.test(_naz(s)))return {n:0,vide:true};
  if(!/\d/.test(s))return {n:null,vide:false};
  if(/\d\s*[x×*]\s*\d/i.test(s))return {n:null,vide:false};             // « 2 x 30 kg » : deux haltères ou deux séries ? on ne devine pas (R29) — jamais « 2 kg »
  /* ⚖️ D-164 / D-166 (16/11/2026) — DEUX LECTURES QUI CONVERTISSAIENT EN SILENCE, mesurées : `parseFloat` s'arrête au premier mot, donc « 10 kg lest » valait 10 kg (c'est un
     LEST, pas une charge : le poids du corps n'y est pas) et « 2 haltères de 15 » valait 2 kg (deux haltères de 15 : 15 chacun ou 30 en tout ?). Aucune des deux n'est une charge
     lisible : le texte reste dans la note (« Charge non lue : … ») et la PERSONNE tranche. ⛔ Aucun nom d'exercice n'entre ici — seulement les MOTS DE LA CHARGE écrite. */
  if(/(?:^|[^a-z0-9])(?:pdc|bw|bodyweight|body weight|poids (?:du )?corps|lest\w*|assist\w*)(?![a-z0-9])/.test(_naz(s)))return {n:null,vide:false};
  if(!_PLAGE_TXT.test(s)&&/\d[^\d]*[A-Za-zÀ-ÿ][^\d]*\d/.test(s.replace(/kg/ig,'')))return {n:null,vide:false};   // deux nombres séparés par des MOTS (« kg » n'en est pas un ; fourchette « 57-63 kg » intacte) : ambigu
  const x=numFR(s.replace(/kg/ig,''));                                  // « 137,5 kg » → 137.5 ; « 57-63 » → 57 (parseFloat s'arrête au tiret : la BORNE BASSE)
  return (isFinite(x)&&x>=0)?{n:x,vide:false}:{n:null,vide:false};
}
function _kgCanon(ex,n){
  const brut=(ex&&Array.isArray(ex.kgPerSet))?ex.kgPerSet:[];
  if(brut.length){
    const lus=brut.map(_kgLu);
    if(brut.length!==n)                                                  // ⛔ jamais aligné : on ne sait pas QUELLE série manque
      return {kgs:Array(n).fill(null),partiel:lus.filter(x=>x.n>0||x.vide).map(x=>x.vide?'à vide':x.n)};
    const positif=lus.some(x=>x.n>0);
    return {kgs:lus.map(x=>x.n>0?x.n:((x.vide||(x.n===0&&positif))?'vide':null)),partiel:null};
  }
  const u=_kgLu(ex&&ex.kg);                                              // une charge pour tout l'exercice
  return {kgs:Array(n).fill(u.n>0?u.n:(u.vide?'vide':null)),partiel:null};
}
/* La forme CANONIQUE d'une lecture : ce que `_fusionneBlocImport` et `_impMaterialiser` réécrivent dans `kgPerSet` (le `0` et le `null` ne se confondent plus). */
function _kgPerSetDe(x){ return x.kgs.map((k,i)=>x.vides[i]?'vide':(k>0?k:null)); }
/* 📏 LES FOURCHETTES DU DOCUMENT (« 36-40 kg », « 6-8 », « 10–15 ») — la CONSIGNE D'ORIGINE se conserve, le NOMBRE est la borne basse. Appelée UNE FOIS, à la réception
   (avant tout regroupement : les notes sont ensuite recomposées). ⛔ À la FIN de la note, jamais au début : la preuve d'échauffement « note » ne reconnaît qu'une note qui COMMENCE
   par le mot. ⛔ Une seule fois (idempotent) et seulement quand le document a écrit une fourchette — jamais une phrase inventée. Le nombre, lui, est lu par `_kgLu` / `_seriesImport`. */
const _PLAGE_TXT=/^\s*\d+(?:[.,]\d+)?\s*(?:[-–—‐‑−]|à|a)\s*\d+(?:[.,]\d+)?\s*(?:kg)?\s*$/i;
function _impLireCharges(){
  ((_impExtracted&&_impExtracted.days)||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!ex)return;
    const n=(ex.repsPerSet&&ex.repsPerSet.length)?ex.repsPerSet.length:Math.max(1,parseInt(ex.sets)||1);
    const vus=[], texte=(v,lib)=>{ if(typeof v==='string'&&_PLAGE_TXT.test(v)){ const m=v.trim(); if(!vus.some(x=>x.m===m))vus.push({m,lib}); } };
    texte(ex.kg,'Charge'); (Array.isArray(ex.kgPerSet)?ex.kgPerSet:[]).forEach(v=>texte(v,'Charge'));          // les fourchettes ÉCRITES, lues AVANT la forme canonique
    texte(ex.reps,'Reps'); (Array.isArray(ex.repsPerSet)?ex.repsPerSet:[]).forEach(v=>texte(v,'Reps'));
    /* ⛔ D4 (nuit du 15 au 16/11) — « PRÉSERVER L'INFORMATION SOURCE » : une charge ÉCRITE mais qu'on ne sait pas lire (« 2 x 30 kg » : deux haltères ou deux séries ? · « Charge adaptée » · « confortable »)
       restait « non renseignée » SANS QUE RIEN NE LE DISE : le texte du document disparaissait, l'aperçu ne montrait ni charge ni raison. Le texte reste maintenant à la FIN de la note (une fois, jamais en double si la note
       le porte déjà) et l'aperçu le DIT ; aucun nombre n'est deviné (R29). Les fourchettes (ci-dessus) et les tableaux incomplets (ci-dessous) avaient déjà leur trace : c'était le seul cas sans. */
    const nonLus=[], illisible=v=>{ if(typeof v!=='string')return; const s=v.trim(); if(!s||!/[A-Za-zÀ-ÿ0-9]/.test(s)||!s.replace(/kg/ig,'').trim()||_PLAGE_TXT.test(s))return; const k=_kgLu(s); if(k.n===null&&!k.vide&&nonLus.indexOf(s)<0)nonLus.push(s); };
    illisible(ex.kg); (Array.isArray(ex.kgPerSet)?ex.kgPerSet:[]).forEach(illisible);
    const K=_kgCanon(ex,n);
    ex.kgPerSet=K.kgs;                                                   // la forme canonique, à la longueur des séries
    if(K.partiel)ex._kgPartiel=[{nom:ex.name,n,valeurs:K.partiel}]; else delete ex._kgPartiel;
    if(nonLus.length)ex._kgNonLue=nonLus;                                // transitoire (comme `_kgPartiel`) : l'aperçu le dit, jamais enregistré dans le programme
    vus.forEach(x=>{ const note=String(ex.note||''); if(note.indexOf(x.m)<0)ex.note=(note?note+' | ':'')+x.lib+' : '+x.m; });
    nonLus.forEach(m=>{ const note=String(ex.note||''); if(note.indexOf(m)<0)ex.note=(note?note+' | ':'')+'Charge non lue : '+m; });
    if(K.partiel&&K.partiel.length){      // les valeurs LUES d'une lecture incomplète restent écrites À LA FIN de la note, une fois : l'aperçu disparaît à « Enregistrer », la note non (R29 : on montre les éléments, la personne place)
      const note=String(ex.note||''), lues='Charges lues : '+K.partiel.join(' · ')+' ('+K.partiel.length+' pour '+n+' série'+(n>1?'s':'')+')';
      if(note.indexOf(lues)<0&&!/\d+ pour \d+ s[ée]ries?/i.test(note))ex.note=(note?note+' | ':'')+lues;   // le Worker préparé écrit déjà « (4 pour 5 séries) » : jamais deux fois
    }
  }));
}
// Déplie un exercice importé en séries : c'est la MÊME convention que `_buildProgDay`
// (repsPerSet s'il existe, sinon `sets` × `reps` uniformes) — R2, une seule règle de lecture.
function _seriesImport(ex){
  const n=(ex.repsPerSet&&ex.repsPerSet.length)?ex.repsPerSet.length:Math.max(1,parseInt(ex.sets)||1);
  const reps=[],kgs=[],vides=[],rests=[];
  const K=_kgCanon(ex,n);   // IMPORT PDF 15/11 : une charge manquante n'est JAMAIS fabriquée (ni `kg` de l'exercice, ni la dernière répétée) — voir plus haut
  for(let s=0;s<n;s++){
    /* Les reps d'une série : ce que le document écrit — sinon RIEN : `null`, « Non renseigné » (IMPORT-IA-FIDELITE-01, correction D, 02/11/2026).
       ⛔ Avant : un 10 était mis à la place (« la séance a besoin d'un nombre »), puis signalé dans la note. Un 10 que le document n'a pas écrit,
       enregistré dans le programme, passe tôt ou tard pour la prescription du coach : on n'invente jamais une donnée du document, même en la
       signalant (décision de Michel). La séance, elle, demande le nombre à la personne (champ à compléter, `toggleSet`) — l'absence n'est plus
       comblée à l'import, elle est COMPLÉTÉE par la personne, qui valide.
       Une seule lecture (R2) : l'aperçu et l'enregistrement passent tous deux ici.
       Une valeur déjà `null` dans `repsPerSet` (aperçu déjà matérialisé par `_impMaterialiser`) reste absente : elle ne retombe PAS sur les reps
       uniformes de l'exercice, qui ne parlaient pas de cette série. */
    const brut=(Array.isArray(ex.repsPerSet)&&s<ex.repsPerSet.length)?ex.repsPerSet[s]:ex.reps;
    const lu=parseInt(brut);
    reps.push(lu>0?lu:null);
    const c=K.kgs[s];                      // nombre > 0 · 'vide' · null — JAMAIS comblé (IMPORT PDF 15/11)
    kgs.push(c>0?c:(c==='vide'?0:null)); vides.push(c==='vide');   // D-164 (16/11, mission corrective) : une charge NON RENSEIGNÉE reste INCONNUE (`null`), elle ne devient plus un « zéro » ; « à vide » = 0 écrit (+ `vide`)
    rests.push(_restBrut(ex,s));          // `null` = rien d'écrit : le défaut de l'app s'applique, exactement comme avant
  }
  return {n,reps,kgs,vides,rests};
}
/* 📥 IMPORT-ECH-01 (06/10/2026) — LE MÊME FILET, QUAND LE NOM NE PORTE PLUS DE MARQUEUR.
   ⛔⛔ CE QUI A CHANGÉ, ET C'EST MESURÉ. Le filet ci-dessus ne reconnaît un échauffement qu'à un parenthésé EN FIN de
   nom (« Développé couché (ECH) »). Or l'import passe par le WORKER depuis ft-v433 (`importDoc`, `PROG_PROMPT`), dont la
   consigne est une copie ANCIENNE de celle d'Apps Script : elle n'a ni la règle 8 (lignes ECH/TRAV = un exercice,
   `setTypePerSet`) ni la liste du catalogue, et elle dit « "échauffement" → NOTE ». Le modèle rend donc une ligne = un
   exercice, au NOM NU, avec « échauffement » en note : 5 cartes « Développé Couché » d'une série chacune, puis « Déjà
   présent ailleurs dans cette séance » (iPhone, 06/10). Rien ici ne dépend du modèle : R7, le prompt est le DERNIER levier.
   ⭐ LA RÈGLE, ET ELLE NE FUSIONNE PAS « tout ce qui porte le même nom » : un BLOC CONTINU du même exercice CANONIQUE
   (même clé après rattachement catalogue `auto`, donc les alias aussi), qui COMMENCE par une PREUVE d'échauffement, et
   contient au moins une série de travail = UN exercice. Preuves admises : `setTypePerSet` W (structuré), `setType` W,
   marqueur dans le nom (fin « (ECH) » ou tête « ECH - »), note qui COMMENCE par ECH / échauffement / montée.
   ⛔ Sans preuve, rien ne bouge (deux lignes identiques peuvent être voulues — R29) ; un autre exercice entre deux lignes
   COUPE le bloc ; un échauffement APRÈS le travail ouvre un autre bloc ; superset et dropset ne sont jamais touchés.
   ⛔ Chaque série garde ses reps, sa charge, son type, son repos, et l'ordre du document. */
function _echNomTete(name){
  const m=String(name==null?'':name).trim().match(/^(?:ech|[ée]chauffement|warm[\s-]?up)\s*[-–—‐‑‒−:|]\s*(.+)$/i);   // IMPORT PDF 15/11 : + traits d'union typographiques U+2010 ‐ · U+2011 ‑ · U+2012 ‒ · U+2212 −
  return m&&m[1].trim()?m[1].trim():null;
}
/* ✂️ LE MARQUEUR À LA FIN DU NOM, APRÈS UN SÉPARATEUR — « Développé Couché - échauffement » (IMPORT PDF, 08/11/2026, « GO CORRECTIF IMPORT PDF »).
   ⛔⛔ LE CAS RÉEL, MESURÉ PAR LA LECTURE DU CODE ET LES CAPTURES DE MICHEL (iPhone, 08/11). Son programme écrit la ligne d'échauffement
   « Développé Couché - échauffement » (5 séries) puis « Développé Couché » (3 séries) — et idem pour le soulevé de terre et le squat. Les deux
   reconnaissances de marqueur dans un NOM n'admettaient que « X (ECH) » (parenthèse, en fin : `_nomSansEch`) et « ECH - X » (en TÊTE, avec
   séparateur : `_echNomTete`) : la forme « X - échauffement » n'était ni l'une ni l'autre. Résultat : deux cartes, et l'écran « ≈ Rattacher à
   Développé Couché ? » renommait la première SANS rien regrouper (le filet passe avant le rattachement, jamais après). Aucun témoin ne couvrait
   cette forme (0 occurrence dans les tests de master ni du lot).
   ⭐ LA RÈGLE, LA MÊME QUE POUR LES DEUX AUTRES FORMES : c'est une PREUVE d'échauffement, rien de plus — sans ligne de travail du même exercice
   juste derrière, rien n'est regroupé ni retypé (`_mergeImportBlocsEch`). Le nom de base est ce qui précède le DERNIER séparateur.
   ⛔ Le mot doit être TOUT ce qui suit le séparateur (avec, au plus, un qualificatif : « léger », « progressif », un numéro) : « Squat - Bulgare »,
   « Presse - Zeta » ou « Curl - échelle » ne sont jamais touchés (R29 : un faux regroupement mettrait les charges d'échauffement d'un exercice
   sur un autre). */
const _MARQUEUR_ECH_FIN=/^(?:ech|echauff\w*|warm[\s-]?up|warmup|mont[e]{1,2}s? en charge|montee|series? (?:longues? )?(?:de |d')?e?chauff\w*|chauffe)(?:\s+(?:leger|legere|legers|legeres|progressi[fv]e?s?|general|generale|specifique|series?|n\s?\d+|\d+))*$/;
function _echNomQueue(name){
  /* On parcourt les séparateurs de DROITE À GAUCHE et on garde le premier dont TOUT ce qui suit est le marqueur : « warm-up » contient lui-même un tiret
     (« Squat | warm-up », « Squat - warm-up »), donc couper au tout dernier séparateur ne laisserait que « up ». Mesuré au premier banc (IPDF-F01). */
  const s=String(name==null?'':name).trim(), re=/\s*[-–—‐‑‒−:|\/]\s*/g, seps=[];   // IMPORT PDF 15/11 : + traits d'union typographiques (U+2010 ‐, U+2011 ‑, U+2012 ‒, U+2212 −) — un PDF en produit, le Worker publié ne les normalise pas
  let m;
  while((m=re.exec(s))!==null)seps.push({deb:m.index,fin:m.index+m[0].length});
  for(let k=seps.length-1;k>=0;k--){
    const base=s.slice(0,seps[k].deb).trim();
    if(base&&_MARQUEUR_ECH_FIN.test(_naz(s.slice(seps[k].fin)).replace(/\s+/g,' ').trim()))return base;   // un nom qui ne serait QUE « - échauffement » n'a pas de base : on ne touche pas
  }
  return null;
}
// La NOTE ne prouve un échauffement que si elle COMMENCE par lui : « après l'échauffement général, 3 séries lourdes » est du travail.
function _noteEch(note){
  /* IMPORT-IA-FIDELITE-01 : « Montée en charge » ET « Monté en charge » (une faute courante :
     « monte » ≠ « montee », l'ancien motif ne la voyait pas), « Série de chauffe », « Série longue de
     chauffe », « Chauffe ». ⛔ TOUJOURS « au DÉBUT de la note » : « après l'échauffement général, 3 séries lourdes » est du
     travail. Et ce n'est qu'une PREUVE : sans ligne de travail du même exercice derrière, rien n'est regroupé ni retypé. */
  return /^(ech\b|echauff|warm[\s-]?up|montee\b|mont[e]{1,2}s? en charge|series? (longues? )?(de |d.)?e?chauff|chauffe\b)/.test(_naz(String(note||'').trim()));
}
function _typesLigneImport(ex){
  const n=_seriesImport(ex).n;
  if(Array.isArray(ex.setTypePerSet)&&ex.setTypePerSet.length)   // le structuré passe AVANT le texte
    return Array.from({length:n},(_,s)=>String(ex.setTypePerSet[s]||'').toUpperCase()==='W'?'W':'');
  /* 🔎 LA PREUVE VIENT DU NOM ÉCRIT DANS LE DOCUMENT, PAS DU NOM COURANT (IMPORT PDF, 13/11/2026, reprise — « distinction É/N »).
     Un rattachement catalogue, accepté d'un « ✓ Oui » ou fait tout seul, REMPLACE le nom par celui du catalogue (« Squats - échauffement » → « Squat à la Barre ») et le marqueur
     disparaît avec lui ; `_vmFrom` garde le nom ÉCRIT. Mesuré (sonde du 13/11) : « ✓ Oui » au rattachement PUIS « Regrouper » donnait UN exercice de 6 séries NNNNNN — les échauffements
     devenaient des séries de travail, sans un mot ; dans l'autre ordre (« Regrouper » puis « Oui »), ÉÉÉNNN. Le résultat ne dépend plus de l'ordre des gestes. */
  const nomDoc=ex._vmFrom||ex.name;
  const w=String(ex.setType||'').toUpperCase()==='W'||_nomSansEch(nomDoc)!==null||_echNomTete(nomDoc)!==null||_echNomQueue(nomDoc)!==null||_noteEch(ex.note);
  return Array(n).fill(w?'W':'');
}
function _wPuisTravail(T){ let trav=false; for(const v of T){ if(v!=='W')trav=true; else if(trav)return false; } return true; }
function _nomBlocImport(ex){ return _nomSansEch(ex.name)||_echNomTete(ex.name)||_echNomQueue(ex.name)||String(ex.name||'').trim(); }
function _cleBlocImport(ex){
  let nom=_nomBlocImport(ex);
  try{ const r=(typeof _matchExercise==='function')?_matchExercise(nom):null; if(r&&r.tier==='auto'&&r.match)nom=r.match; }catch(e){}
  return _naz(nom).replace(/\s+/g,' ').trim();
}
function _blocCompatible(ex){ return !!ex&&!ex.supersetGroup&&String(ex.setType||'').toUpperCase()!=='D'; }
function _fusionneBlocImport(lignes){
  const R=[],K=[],T=[],RE=[],SP=[],PK=[],NL=[];let nW=0,nLW=0;
  lignes.forEach(l=>{
    const x=_seriesImport(l),ty=_typesLigneImport(l),off=R.length;
    R.push(...x.reps);K.push(..._kgPerSetDe(x));RE.push(...x.rests);   // les charges restent CANONIQUES (barre « vide » ≠ non renseignée) et alignées ligne par ligne
    if(Array.isArray(l._kgPartiel))PK.push(...l._kgPartiel);          // une lecture incomplète d'UNE ligne reste signalée sur l'exercice regroupé
    if(Array.isArray(l._kgNonLue))l._kgNonLue.forEach(m=>{ if(NL.indexOf(m)<0)NL.push(m); });   // une charge écrite non lue d'UNE ligne aussi
    ty.forEach(v=>{T.push(v);if(v==='W')nW++;});
    if(ty.every(v=>v==='W'))nLW++;
    if(Array.isArray(l.specialSets))l.specialSets.forEach(k=>SP.push((parseInt(k)||0)+off));
  });
  const trav=lignes.filter(l=>_typesLigneImport(l).some(v=>v!=='W'));
  const base=trav[0]||lignes[0];                    // un bloc d'échauffements SEULS (aucune ligne de travail) a aussi un nom
  const o=Object.assign({},base);
  delete o._propGrp; delete o._propRole;            // une proposition en attente n'est jamais recopiée dans l'exercice fusionné
  o.name=_nomBlocImport(base);
  o.repsPerSet=R;o.kgPerSet=K;o.setTypePerSet=T;o.sets=R.length;
  if(PK.length)o._kgPartiel=PK; else delete o._kgPartiel;
  if(NL.length)o._kgNonLue=NL; else delete o._kgNonLue;
  /* Repos PAR SÉRIE, toujours à la longueur des séries : une ligne sans repos garde « rien » ('') — le repos du travail ne
     déborde JAMAIS sur l'échauffement. ⛔ Et `rest` (celui de l'exercice) est vidé : `_restBrut` le lirait comme repli pour
     chaque série vide, c'est-à-dire qu'il recouvrirait le repos d'échauffement par celui du travail. */
  if(RE.some(v=>v!=null&&v!=='')){o.restPerSet=RE.map(v=>v==null?'':v);}else delete o.restPerSet;
  o.rest='';
  if(SP.length)o.specialSets=SP;else delete o.specialSets;
  /* Les notes : celles du TRAVAIL d'abord (c'est elles qui portent la prescription : RIR cible, progression, consigne),
     à défaut la première des échauffements. ⭐ IMPORT-IA-FIDELITE-01 : une note d'échauffement qui dit AUTRE CHOSE que son
     marqueur (« Charge : léger », « progressif, sans fatigue ») est de l'information du document, pas du libellé : elle est
     gardée, étiquetée « Échauffement : … ». Seul le marqueur nu (« ECH », « Montée 2 ») n'apporte rien et n'est pas répété. */
  const notes=[...new Set(trav.map(l=>String(l.note||'').trim()).filter(Boolean))];
  const nu=n=>/^(ech|echauffement|warm[\s-]?up|montee( en charge)?( \d+)?|serie de chauffe|chauffe)\W*$/.test(_naz(n).trim());
  const echN=[...new Set(lignes.filter(l=>!trav.includes(l)).map(l=>String(l.note||'').trim()).filter(n=>n&&!nu(n)))];
  const lot=notes.slice();
  echN.forEach(n=>{ if(!lot.some(x=>x.indexOf(n)>=0)) lot.push((trav.length?'Échauffement : ':'')+n); });
  o.note=lot.length?lot.join(' | '):'';
  o._echFusion=nW;o._echLignes=nLW;o._blocLignes=lignes.length;
  return o;
}
/* 🎨 LES SÉRIES « EN COULEUR » DU DOCUMENT (`specialSets`, IMPORT-IA-FIDELITE-01). Le prompt demande à l'IA d'indiquer quelles séries ont leurs
   reps en rouge / en couleur dans le PDF (méthode, échec, consigne du coach…). L'app, elle, n'en faisait RIEN depuis ft-v292 (le champ n'était plus
   converti en « échec ») : l'indication disparaissait entre l'IA et le programme, sans un mot. Une donnée du document qu'on ne sait pas exécuter
   ne se jette pas : elle est CONSERVÉE dans la note de l'exercice, numérotée de 1 (« n° 2, 3 »), et donc visible dans l'aperçu et à la séance.
   ⛔ On ne devine pas ce que la couleur veut dire (échec ? méthode ?) : on dit seulement QUELLES séries. Appelée APRÈS les regroupements, quand les indices
   sont ceux de l'exercice final (`_fusionneBlocImport` les a décalés). */
function _impConserverSpeciales(){
  ((_impExtracted&&_impExtracted.days)||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!ex||!Array.isArray(ex.specialSets)||!ex.specialSets.length)return;
    const n=_seriesImport(ex).n;
    const idx=[...new Set(ex.specialSets.map(k=>parseInt(k)).filter(k=>k>=0&&k<n))].sort((a,b)=>a-b);
    delete ex.specialSets;
    if(!idx.length)return;
    if(String(ex.note||'').indexOf('Séries en couleur')<0)ex.note=(ex.note?ex.note+' | ':'')+'Séries en couleur dans le document : n° '+idx.map(k=>k+1).join(', ');
  }));
}
/* ❓ D-167 — LES LIGNES QUE L'APERÇU DOIT DEMANDER AVANT D'EN FAIRE DU CARDIO (voir `_creneauAConfirmer`). Une sonde `{name, note, sets}` est reconstruite depuis la lecture des séries (ici `ex.sets` est un NOMBRE : le garde « aucune charge » attend le tableau).
   Le drapeau `_cardioPropose` (la durée / le type lus) est TRANSITOIRE, comme `_kgPartiel` : il ne va jamais dans le programme enregistré. Rien n'est classé tant que la personne n'a pas répondu (`impCardioOui` / `impCardioNon`). */
function _impSondeCardio(ex){
  const x=_seriesImport(ex);
  return {name:ex.name,note:ex.note,_cardioOk:ex._cardioOk,sets:x.kgs.map((k,i)=>({kg:k,vide:x.vides[i]}))};
}
function _impCardioAConfirmer(){
  ((_impExtracted&&_impExtracted.days)||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!ex)return;
    if(ex._cardioOk===true){ delete ex._cardioPropose; return; }   // déjà répondu oui : la question ne revient pas
    const p=_impSondeCardio(ex);
    if(_creneauAConfirmer(p))ex._cardioPropose=_cardioDepuisEx(p); else delete ex._cardioPropose;
  }));
}
function impCardioOui(di,ei){ const ex=_impEx(di,ei); if(!ex)return; ex._cardioOk=true; delete ex._cardioPropose; _renderImpConfirm(); }
function impCardioNon(di,ei){ const ex=_impEx(di,ei); if(!ex)return; delete ex._cardioOk; delete ex._cardioPropose; _renderImpConfirm(); }   // « Garder comme exercice » : le comportement par défaut, la question ne revient pas
/* 🔟 DES REPS QUE LE DOCUMENT N'ÉCRIT PAS — RETRAIT ÉCRIT (IMPORT-IA-FIDELITE-01, correction D, 02/11/2026, R30).
   Le premier jet de ce lot mettait 10 à la place, puis le DISAIT dans la note de l'exercice (`_impSignalerRepsAbsentes`, « 10 proposées, à
   corriger »). Michel : on ne transforme jamais, même en le signalant, l'absence de répétitions en 10 — une valeur inventée enregistrée dans le
   programme finit par passer pour la prescription du coach. La fonction est donc RETIRÉE, avec sa note : `_seriesImport` rend `null` (« Non
   renseigné »), le programme garde ce `null`, l'aperçu et l'éditeur disent « Non renseigné », la séance demande le nombre (`toggleSet`).
   Cas constaté : une ligne qui n'écrit qu'un nom d'exercice et un repos (« Exercice X 1.30 mins »), ni séries ni reps. ⛔ Ne pas la remettre : un témoin
   (IIF-K05) fige que ni le 10 ni la note ne reviennent. */
/* ═══ L'IDENTITÉ D'UN EXERCICE IMPORTÉ — TROIS RÉPONSES, PAS DEUX (IMPORT-IA-FIDELITE-01, 02/11/2026) ═══════════════
   « Ces deux lignes désignent-elles le même mouvement ? » avait deux réponses (oui / non) et DEUX propriétaires qui ne se
   contredisaient pas par accident : l'un fusionnait d'office un nom qui en PROLONGE un autre (« X » → « X / haltères »),
   l'autre exigeait la même clé. Le cas constaté (une variante « B » d'un programme généré par une IA) tombe entre les deux : « Presse épaules guidée »
   (×2, échauffement) puis « Presse épaules guidée / haltères » (travail) = trois cartes, parce que la clé diffère.
   ⛔⛔ MAIS « guidé / haltères » PEUT désigner deux mouvements (la machine OU les haltères) : une simple ressemblance de nom
   n'autorise JAMAIS une fusion automatique (décision de Michel, 02/11). D'où la 3ᵉ réponse :
     · 'meme'        : même clé canonique (mêmes mots après retrait du marqueur, alias du catalogue compris) → regroupé d'office ;
     · 'a-verifier'  : mêmes mots utiles (le matériel est un mot vide), OU le nom de travail PROLONGE le nom de base derrière
                       un séparateur — et les matériels ÉCRITS ne se contredisent pas → une PROPOSITION, jamais une fusion ;
     · 'autre'       : tout le reste — « Squat » / « Squat Bulgare », barre / haltères : jamais regroupés, jamais proposés.
   Les matériels écrits : TOUS ceux du nom (« guidé / haltères » en écrit deux), pas seulement le premier — `_materielDe`
   (IMPORT-MAP-01) n'en rend qu'un, par priorité, et ne verrait pas qu'« haltères » est aussi écrit. Mêmes mots que lui. */
function _materielsEcrits(nom){
  /* 🛡️ `nom` peut être ABSENT : `_materielNoteContredit` lui passe `ex.note`, et le Worker PUBLIÉ ne garantit pas ce champ pour un programme (le modèle l'omet ou écrit `null`).
     Sans garde, `_normEx(undefined)` levait un TypeError et l'import ENTIER échouait (rouge `CCLXXIII` de la D-031, 13/11/2026 ; témoin IPDF-I01 / I02). Même convention que le reste du fichier : `String(x||'')`. */
  const s=' '+_normEx(String(nom||''))+' ', r=[];
  if(/ smith /.test(s)) r.push('smith');
  if(/ (poulie|cable|cables) /.test(s)) r.push('poulie');
  if(/ (machine|guide|guidee|guides|guidees) /.test(s)) r.push('machine');
  if(/ (haltere|halteres|dumbbell|dumbbells|kettlebell) /.test(s)) r.push('libre');
  if(/ (barre|barbell|ez) /.test(s)) r.push('barre');
  return r;
}
function _identiteBlocImport(a,b){
  if(_cleBlocImport(a)===_cleBlocImport(b)) return 'meme';
  const na=_nomBlocImport(a), nb=_nomBlocImport(b);
  const prolonge=_estLaLigneDeTravail(nb,_naz(na));
  const mots=x=>_exTokens(x).slice().sort().join('|');
  const memesMots=!!mots(na)&&mots(na)===mots(nb);
  if(!prolonge&&!memesMots) return 'autre';
  const ma=_materielsEcrits(na), mb=_materielsEcrits(nb);
  if(ma.length&&mb.length&&!ma.some(x=>mb.includes(x))) return 'autre';   // barre ≠ haltères : deux mouvements, point
  return 'a-verifier';
}
let _propSeq=0;
/* 📥 LE REGROUPEMENT ÉCHAUFFEMENT + TRAVAIL — UNE SEULE RÈGLE (IMPORT-ECH-01 → IMPORT-IA-FIDELITE-01).
   Un BLOC CONTINU d'un même exercice qui COMMENCE par une preuve d'échauffement (`_typesLigneImport` : type structuré,
   marqueur dans le nom, note qui COMMENCE par un marqueur) et contient au moins une série de travail = UN exercice.
   ⛔ Sans preuve, rien ne bouge (deux lignes identiques peuvent être voulues — R29) ; un autre exercice entre deux lignes
   COUPE le bloc ; un échauffement APRÈS le travail ouvre un autre bloc ; superset et dropset ne sont jamais touchés.
   ⛔ Chaque série garde ses reps, sa charge, son type, son repos, et l'ordre du document.
   ⭐ Des échauffements SEULS (≥ 2 lignes de même identité) sont regroupés eux aussi — sans perte — puis, si la ligne qui suit
   est « à vérifier » (`_identiteBlocImport`), les deux reçoivent une MARQUE de proposition (`_propGrp`/`_propRole`) :
   l'aperçu la montre, la personne tranche (`impGrouperEch` / `impGarderSepares`). Tant qu'elle n'a pas dit oui, RIEN n'est fusionné. */
function _mergeImportBlocsEch(){
  if(!_impExtracted||!(_impExtracted.days||[]).length)return;
  let fus=0,props=0;
  (_impExtracted.days||[]).forEach(day=>{
    const src=day.exercises||[],out=[];
    let i=0;
    while(i<src.length){
      const a=src[i],ta=_blocCompatible(a)?_typesLigneImport(a):[];
      if(!ta.length||ta[0]!=='W'||!_wPuisTravail(ta)){out.push(a);i++;continue;}   // un bloc COMMENCE par une preuve d'échauffement
      let j=i+1,travail=ta.some(v=>v!=='W');
      while(j<src.length){
        const b=src[j];
        if(!_blocCompatible(b)||_identiteBlocImport(a,b)!=='meme')break;   // un autre exercice (ou un superset, un dropset) coupe le bloc
        const tb=_typesLigneImport(b);
        if(!_wPuisTravail(tb)||(travail&&tb.some(v=>v==='W')))break;        // un échauffement APRÈS le travail ouvre un autre bloc
        if(tb.some(v=>v!=='W'))travail=true;
        j++;
      }
      const bloc=src.slice(i,j);
      if(travail){ out.push(bloc.length>=2?_fusionneBlocImport(bloc):a); if(bloc.length>=2)fus++; i=j; continue; }
      // des échauffements SEULS : regroupés s'ils sont plusieurs (même identité = sans perte), puis la ligne qui suit est examinée
      const ech=bloc.length>=2?_fusionneBlocImport(bloc):a;
      if(bloc.length>=2)fus++;
      const nxt=src[j];
      if(nxt&&_blocCompatible(nxt)){
        const tn=_typesLigneImport(nxt);
        if(tn.length&&tn[0]!=='W'&&tn.some(v=>v!=='W')&&_identiteBlocImport(a,nxt)==='a-verifier'){
          const pid='pg'+(++_propSeq);
          ech._propGrp=pid; ech._propRole='ech'; nxt._propGrp=pid; nxt._propRole='travail'; props++;
        }
      }
      out.push(ech); i=j;
    }
    day.exercises=out;
  });
  if(fus)console.log('[Import] '+fus+' bloc(s) échauffement + travail regroupé(s) en un exercice');
  if(props)console.log('[Import] '+props+' regroupement(s) proposé(s) à la personne (identité à vérifier)');
}
/* ✅ / ✋ LA PERSONNE TRANCHE — `ei` est l'index de l'exercice de TRAVAIL (celui qui porte la proposition). */
function impGrouperEch(di,ei){
  const day=_impExtracted&&_impExtracted.days&&_impExtracted.days[di]; if(!day)return;
  const ex=day.exercises[ei], prev=day.exercises[ei-1];
  if(!ex||ex._propRole!=='travail'||!prev||prev._propGrp!==ex._propGrp)return;
  /* D-167 (16/11/2026) — LES NUMÉROS DES SÉRIES « EN COULEUR » SUIVENT LA FUSION. La note « Séries en couleur dans le document : n° 2, 3 » de la ligne de TRAVAIL avait été écrite avec les rangs de CETTE ligne ; la fusion
     place l'échauffement devant, donc ces séries deviennent les (2 + n), (3 + n) de l'exercice regroupé (la fusion d'office, elle, décale avant d'écrire : « n° 3, 4 » juste). On décale le numéro, jamais le sens. */
  const _dec=_seriesImport(prev).n;
  ex.note=String(ex.note||'').replace(/(Séries en couleur dans le document : n° )([\d, ]+)/,(m,a,b)=>a+b.split(',').map(k=>(parseInt(k)||0)+_dec).join(', '));
  const m=_fusionneBlocImport([prev,ex]);
  day.exercises.splice(ei-1,2,m);
  _vmMatchEx(m);                      // seul l'exercice fusionné est ré-examiné : les rattachements des autres ne bougent pas
  _renderImpConfirm();
}
function impGarderSepares(di,ei){
  const day=_impExtracted&&_impExtracted.days&&_impExtracted.days[di]; if(!day)return;
  const ex=day.exercises[ei]; if(!ex||!ex._propGrp)return;
  const g=ex._propGrp;
  day.exercises.forEach(e=>{ if(e&&e._propGrp===g){ delete e._propGrp; delete e._propRole; } });
  _renderImpConfirm();
}
/* ⛔⛔ R2 — UN SEUL PROPRIÉTAIRE de la question « cet exercice sera-t-il CRÉÉ à l'import ? »
   (ft-v1166). Elle était calculée à DEUX endroits, avec DEUX comparaisons DIFFÉRENTES :
   `finalImportProg` faisait `allEx.includes(low)` sur un tableau, l'import d'historique un
   `Set.has(low)` — et surtout, l'APERÇU ne la posait NULLE PART.
   ⭐⭐ CE QUE ÇA COÛTAIT, mesuré sur les 13 noms du PDF de Michel en exécutant `_matchExercise` :
   8 reconnus tout seuls, 2 proposés, et **3 créés SANS UN MOT** (« Presse 45 degrés », « SDT
   roumain », « Biceps marteau »). À l'écran, un exercice INVENTÉ ressemblait EXACTEMENT à un
   exercice reconnu — le seul signal était un toast APRÈS coup, qui disparaît. L'app décidait,
   puis elle informait : c'est R29 à l'envers.
   👉 L'aperçu doit lire EXACTEMENT ce que la création lira. Deux façons de compter, c'est un
   avertissement qui annonce autre chose que ce qui se produit — pire que pas d'avertissement.
   ⛔ ON GARDE LA COMPARAISON LA PLUS PRUDENTE DES DEUX (celle de l'historique) : un nom VIDE
   n'est pas « à créer », il est ignoré. Côté programme, `''` fabriquait un exercice perso sans
   nom — divergence silencieuse, corrigée en passant par un propriétaire unique.
   ⚠️ ft-v1166 disait ici « on ne `trim()` PAS » — la crainte étant qu'un nom jugé sur sa version
   rognée soit dit « connu » puis enregistré AVEC son espace. ⭐ **ft-v1172 rend cette crainte
   sans objet, et c'est mesuré, pas supposé** : `_matchExercise('  Squat  ')` rend « Squat à la
   Barre » à **95 % en `auto`** — un nom du catalogue mal espacé est RATTACHÉ bien avant
   d'arriver ici, et `_memeExercice('  Squat  ')('Squat')` rend `true`, donc records et historique
   le retrouvent de toute façon. *Ce qui restait possible était l'inverse : créer un doublon dont
   le seul défaut est un espace.* La clé normalise donc, volontairement. */
/* 🔤 ft-v1172 — LA CLÉ D'UN NOM D'EXERCICE, ET ELLE ENLÈVE LES ACCENTS.
   ⛔⛔ LE DÉFAUT RÉPARÉ, MESURÉ SUR UN VRAI CAS : Michel importe son programme et se retrouve
   avec CINQ exercices perso pour UN seul mouvement d'épaules — dont **deux qui sont le même
   nom** : « Développé Épaules Guide / Haltères » et « Développé épaules guidé / haltères ».
   Le test « existe-t-il déjà ? » comparait en `toLowerCase()` SEUL → `guide` ≠ `guidé` → deux
   exercices créés pour un. *Et un doublon d'accent ne se voit pas : il se lit comme un vrai
   exercice, avec son propre historique, et coupe les charges en deux.*
   ⭐⭐ L'APP SAVAIT DÉJÀ LE FAIRE : `_normEx` (accents, ponctuation, espaces) rend le MÊME
   texte pour ces deux noms — mesuré. C'était **R2** : deux façons d'écrire la même question,
   celle qui décide de créer étant la moins fine des deux.
   ⛔ CE QUE ÇA NE FUSIONNE PAS, et c'est la garantie qui rend le changement sûr : mesuré sur
   les **322 noms du catalogue, ZÉRO collision** sous `_normEx` — deux exercices réellement
   différents ne peuvent donc pas se confondre. « Développé Épaules Guide (ECH) » reste bien
   un nom distinct.
   ⚠️ Repli sur `toLowerCase()` si `_normEx` manque : le comportement d'avant, jamais une
   exception (cette fonction décide d'une CRÉATION, elle ne doit jamais lever). */
function _cleNom(nom){
  const s=String(nom==null?'':nom);
  if(!s)return '';
  return (typeof _normEx==='function')?_normEx(s):s.toLowerCase();
}
function _catalogueConnu(){
  const m=new Set();
  try{
    if(typeof EXLIB!=='undefined')EXLIB.forEach(e=>{if(e&&e.n)m.add(_cleNom(e.n));});
    (S.customExercises||[]).forEach(e=>{if(e&&e.n)m.add(_cleNom(e.n));});
  }catch(e){}
  return m;
}
function _exerciceInconnu(nom,connus){
  const low=_cleNom(nom);
  if(!low)return false;
  return !(connus||_catalogueConnu()).has(low);
}
// VM → import : rattache chaque exercice importé à sa RÉFÉRENCE EXLIB (fini les doublons).
// Palier auto (confiance ≥90) = rattaché direct (nom remplacé, original gardé pour « annuler »).
// Palier confirm (zone grise) = proposé à l'utilisateur (« ≈ Rattacher à X ? »), nom inchangé
// tant qu'il n'a pas dit oui. Palier nouveau = laissé tel quel → exercice créé (comme avant).
/* 🏷️ LE MATÉRIEL ÉCRIT DANS LA NOTE (IMPORT-IA-FIDELITE-01). Les garde-fous IMPORT-MAP lisent le NOM : un « Hip Thrust » dont la note dit
   « Machine guidée » était rattaché d'office au « Hip Thrust Barre » — le programme enregistrait un autre mouvement, et l'historique de
   la barre recevait les charges de la machine (cas constaté à l'import d'un programme de coach). Le modèle range parfois le matériel dans la
   note plutôt que dans le nom ; on ne lui en veut pas, on le LIT. ⛔ Ce n'est jamais un refus : le rattachement d'office devient une
   PROPOSITION (« À confirmer »), la personne tranche (R29 : l'erreur touche ses records, donc on demande). Le nom qui dit DÉJÀ son matériel
   garde son propre garde-fou ; une cible non marquée est lue comme barre / poids du corps, que seule une note « Smith / machine / poulie /
   haltères » contredit (un « barre » en note ne la contredit pas). */
function _materielNoteContredit(ex,cible){
  const mn=_materielsEcrits(ex.note);
  if(!mn.length||_materielsEcrits(ex.name).length)return false;
  const mc=_materielsEcrits(cible);
  if(mc.length)return !mn.some(x=>mc.includes(x));
  return mn.some(x=>x!=='barre');
}
function _vmMatchEx(ex){
  if(typeof _matchExercise!=='function'||!ex||!ex.name)return;
  delete ex._vmFrom; delete ex._vmSuggest; delete ex._vmConf;
  let r; try{ r=_matchExercise(ex.name); }catch(e){ return; }
  if(!r||!r.match||r.match===ex.name)return; // rien à faire / déjà EXACTEMENT le nom canonique
  // (une simple différence de casse/accents « Pec deck » → « Pec Deck » est un rattachement utile :
  //  sinon l'exo importé ne partagerait ni stats ni figurine avec la référence EXLIB)
  if(r.tier==='auto'&&_materielNoteContredit(ex,r.match)){ ex._vmSuggest=r.match; ex._vmConf=r.confidence; return; }
  if(r.tier==='auto'){ ex._vmFrom=ex.name; ex._vmConf=r.confidence; ex.name=r.match; }
  else if(r.tier==='confirm'){ ex._vmSuggest=r.match; ex._vmConf=r.confidence; }
}
function _vmMatchExtracted(){
  if(typeof _matchExercise!=='function'||!_impExtracted)return;
  (_impExtracted.days||[]).forEach(day=>(day.exercises||[]).forEach(_vmMatchEx));
}
function _impSetDayLabel(di,val){
  if(_impExtracted&&_impExtracted.days[di]) _impExtracted.days[di].label=(val||'').trim()||('Jour '+(di+1));
}
function _setProgDayLabel(di,val){
  if(_editProgData&&_editProgData.days&&_editProgData.days[di]) _editProgData.days[di].label=(val||'').trim()||('Jour '+(di+1));
}
function impAcceptMatch(di,ei){
  const ex=_impExtracted&&_impExtracted.days[di]&&_impExtracted.days[di].exercises[ei];
  if(!ex||!ex._vmSuggest)return;
  ex._vmFrom=ex.name; ex.name=ex._vmSuggest; delete ex._vmSuggest;
  _renderImpConfirm();
}
function impUndoMatch(di,ei){
  const ex=_impExtracted&&_impExtracted.days[di]&&_impExtracted.days[di].exercises[ei];
  if(!ex||!ex._vmFrom)return;
  ex.name=ex._vmFrom; delete ex._vmFrom; delete ex._vmConf;
  _renderImpConfirm();
}
// Refus d'une suggestion (zone grise) → on garde le nom importé tel quel (exo à part).
function impRejectMatch(di,ei){
  const ex=_impExtracted&&_impExtracted.days[di]&&_impExtracted.days[di].exercises[ei];
  if(!ex)return;
  delete ex._vmSuggest; delete ex._vmConf;
  _renderImpConfirm();
}
// ── Confirm « en un geste » (étape 2 industrialisation) : montre la FIGURINE de l'exo
// proposé (gif/photo si dispo, sinon muscle deviné) + ✓ Oui / ✕ Non explicites. Pensé
// pour un sportif fatigué : décider d'un coup d'œil, aucun formulaire. Partagé programme+journal.
// acceptCall / rejectCall = chaînes d'appel déjà construites (évite l'imbrication de gabarits).
/* ⭐ LA LIGNE ORANGE — jumelle de `_vmConfirmRow` juste dessous, même forme, même endroit (R13).
   Elle dit ce que l'app va faire AVANT de le faire, et laisse la main : « 🔗 Rattacher ».
   ⛔ Elle N'INTERDIT RIEN (R24, informer sans bloquer) : un exercice réellement absent du
   catalogue a le droit d'exister, et le forcer dans une case voisine coûterait plus cher que
   d'en créer un (R29 — c'est exactement pour ça que le prompt de ft-v1164 ne dit jamais
   « uniquement ces noms »). */
function _vmNouveauRow(rattacherCall){
  return `<div style="display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">`
    +`<span style="font-size:11px;color:var(--orange);flex:1;min-width:130px;">⚠️ Pas dans ton catalogue — il sera <b>créé</b> (sans photo ni historique)</span>`
    +`<button onclick="${rattacherCall}" style="background:var(--bg3);border:1px solid var(--orange);color:var(--orange);border-radius:6px;padding:3px 12px;font-size:12px;font-weight:700;cursor:pointer;">🔗 Rattacher</button>`
    +`</div>`;
}
/* ⭐ Le bandeau de tête : le COMPTE, avant même de lire la liste. Sans lui, il faut parcourir
   tous les jours pour savoir combien d'exercices seront inventés. */
function _vmNouveauBandeau(n){
  if(!n)return'';
  return `<div style="background:rgba(255,138,114,.10);border:1px solid rgba(255,138,114,.30);border-radius:10px;padding:8px 11px;margin-bottom:8px;font-size:12px;color:var(--orange);line-height:1.45;">`
    +`<b>${n} exercice${n>1?'s':''}</b> ne ${n>1?'sont':'est'} pas dans ton catalogue et ${n>1?'seront créés':'sera créé'}.`
    +` <span style="color:var(--t2);">Repère-les en orange ci-dessous : « 🔗 Rattacher » les relie à un exercice existant (photo, figurine et historique retrouvés).</span>`
    +`</div>`;
}
/* ── RATTACHEMENT MANUEL depuis un aperçu d'import ──────────────────────────────────────────
   ⚠️⚠️ ICI J'AI CRU TROUVER UN PIÈGE, ET J'AI FABRIQUÉ UNE RÉGRESSION — c'est écrit pour que
   personne ne la refasse. J'avais lu `.overlay{z-index:200}` (style.css ligne 749) et conclu
   que TOUTES les modales étaient à 200 ; comme `#mod-ex` est déclaré AVANT les aperçus dans
   index.html (2122 contre 2348 et 2665), j'en ai déduit que le sélecteur s'ouvrirait DERRIÈRE
   et j'ai posé un `style.zIndex='260'` à l'ouverture.
   ⛔ MESURÉ : `#mod-ex{z-index:300;}` existe déjà, ligne 770 du MÊME fichier — posé exactement
   pour ça. Mon « correctif » DESCENDAIT le sélecteur de 300 à 260. Ça marchait encore (260 est
   au-dessus de 200), donc rien ne l'aurait signalé.
   👉 C'est R28 appliqué à moi-même : une règle générale lue sans chercher la règle PLUS
   SPÉCIFIQUE qui la surcharge. *Une limite qu'on n'a pas vérifiée devient une règle de
   conception silencieuse* — et ici elle m'a fait écrire du code qui n'avait aucune raison
   d'exister. Le contrôle négatif l'a trouvée : la mutation qui retirait le rehaussement ne
   faisait rougir AUCUN témoin.
   ⭐ LE TÉMOIN DE PLAN RESTE, mais il change de nature : il ne protège plus mon code, il fige
   la règle CSS. Il rougira le jour où quelqu'un retirera `#mod-ex{z-index:300}` ou déplacera
   les aperçus dans le DOM — et ce jour-là « Rattacher » n'ouvrirait rien, en silence. */
let _impPickTarget=null;
function _impPickOuvre(target){
  _impPickTarget=target;
  openExPicker('imp');
  toast('Choisis l\'exercice de ton catalogue','info');
}
function impRattacher(di,ei){ _impPickOuvre({di:di,ei:ei,hist:false}); }
function histRattacher(si,ei){ _impPickOuvre({si:si,ei:ei,hist:true}); }
function _impPickApply(name){
  const t=_impPickTarget; _impPickTarget=null;
  if(!t)return;
  const ex = t.hist
    ? (_histExtracted&&_histExtracted.sessions&&_histExtracted.sessions[t.si]&&(_histExtracted.sessions[t.si].exercises||[])[t.ei])
    : (_impExtracted&&_impExtracted.days&&_impExtracted.days[t.di]&&(_impExtracted.days[t.di].exercises||[])[t.ei]);
  if(!ex||!name||name===ex.name)return;
  /* ⛔⛔ ON RATTACHE TOUTES LES LIGNES QUI PORTENT CE NOM, PAS SEULEMENT CELLE-CI — et c'est la
     MESURE qui l'a imposé, pas une intuition. `finalImportProg` DÉDOUBLONNE par nom avant de
     créer : rattacher « Presse 45 degrés » au J1 sans toucher au J2 produisait un programme où
     LE MÊME exercice existe sous DEUX noms — le J1 sur la fiche du catalogue (avec son
     historique), le J2 sur un exercice inventé. 👉 Un demi-rattachement est PIRE que pas de
     rattachement : il coupe l'historique en deux au lieu de le laisser d'un seul côté.
     ⭐ Et c'est bien ce que la personne dit : elle ne corrige pas UNE LIGNE, elle dit « ce nom
     désigne cet exercice-là ». On l'applique donc partout dans CE document — et nulle part
     ailleurs : on ne touche ni à ses séances, ni à ses programmes déjà enregistrés (R29). */
  const vise=String(ex.name).toLowerCase();
  const touche=e=>{
    if(!e||!e.name||String(e.name).toLowerCase()!==vise)return 0;
    // ⭐ `_vmFrom` est posé comme par le rattachement AUTOMATIQUE : la ligne verte « ↔ reconnu
    //   depuis X · annuler » et `impUndoMatch`/`histUndoMatch` marchent alors SANS UNE LIGNE
    //   DE PLUS (R13) — on n'écrit aucun mécanisme d'annulation.
    e._vmFrom=e.name; e.name=name;
    delete e._vmSuggest; delete e._vmConf;
    return 1;
  };
  let n=0;
  if(t.hist){
    ((_histExtracted&&_histExtracted.sessions)||[]).forEach(sess=>(sess.exercises||[]).forEach(e=>{n+=touche(e);}));
    if(typeof _renderHistPreview==='function')_renderHistPreview();
  }else{
    ((_impExtracted&&_impExtracted.days)||[]).forEach(day=>(day.exercises||[]).forEach(e=>{n+=touche(e);}));
    if(typeof _renderImpConfirm==='function')_renderImpConfirm();
  }
  // ⭐ On DIT combien de lignes ont bougé : sinon l'écran change à un endroit qu'on ne regarde pas.
  toast(n>1?(n+' lignes rattachées à « '+name+' »'):('Rattaché à « '+name+' »'),'success');
}
function _vmConfirmRow(suggest, acceptCall, rejectCall, noThumb){
  let img='';
  if(!noThumb){ let thumb=''; try{ thumb=_exImg(suggest)||_exMuscleImg(suggest)||''; }catch(e){}
    img=thumb?`<img src="${thumb}" style="width:34px;height:34px;border-radius:7px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'">`:''; }
  return `<div style="display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">`
    +img
    +`<span style="font-size:11px;color:var(--gold);flex:1;min-width:110px;">≈ Rattacher à « <b>${_escNote(suggest)}</b> » ?</span>`
    +`<button onclick="${acceptCall}" style="background:var(--green);border:none;color:#fff;border-radius:6px;padding:3px 12px;font-size:12px;font-weight:700;cursor:pointer;">✓ Oui</button>`
    +`<button onclick="${rejectCall}" style="background:var(--bg3);border:1px solid var(--sep);color:var(--t2);border-radius:6px;padding:3px 12px;font-size:12px;font-weight:700;cursor:pointer;">✕ Non</button>`
    +`</div>`;
}
/* ═══ L'APERÇU D'IMPORT DIT CE QUI SERA ENREGISTRÉ — IMPORT-IA-FIDELITE-01 (02/11/2026) ═══════════════════════════════
   Avant : « 5×3 · 90 kg » — les 4 séries d'échauffement du développé couché, leurs charges et TOUS les repos disparaissaient
   de l'écran avant d'être enregistrés. Michel : *« l'aperçu doit rendre compréhensible le résultat de l'IA avant toute
   sauvegarde ».* Il montre maintenant, par exercice : le NOM, son STATUT de reconnaissance, sa VRAIE illustration (ou
   l'absence d'illustration, jamais une silhouette de muscle qui ferait croire à une reconnaissance), les séries d'échauffement
   et de travail avec leurs charges / reps / repos, la consigne, les ambiguïtés — et il laisse corriger (type, repos).
   ⭐ R2 : le type et le repos d'une série sont LUS PAR LES MÊMES FONCTIONS que `_buildProgDay` (celles ci-dessous) — l'aperçu
   ne peut pas annoncer autre chose que ce qui sera enregistré. */
function _typeSerieImport(ex,si){
  const v=(ex.setTypePerSet&&ex.setTypePerSet[si]!=null)?String(ex.setTypePerSet[si]).toUpperCase():'';
  /* ⛔ `setType:'W'` (l'ANCIEN format, accepté comme preuve d'échauffement par le regroupement) se traduisait seulement quand la ligne était regroupée : non regroupée, elle s'enregistrait avec la LETTRE « W » (hors N/É/X) et l'aperçu
     l'appelait « Travail » (mesuré par l'étude des échauffements, nuit du 15 au 16/11). Le mot du backend se traduit ICI, pour les deux champs — une seule fois (R33). */
  return (v==='W'||String(ex.setType||'').toUpperCase()==='W') ? 'É' : (ex.setType||'N');          // 'W' est le mot du backend, 'É' celui de l'app (R33 : traduit ICI, une fois)
}
/* 📉 Un dropset : le repos de l'EXERCICE vaut pour la FIN de la série dégressive, pas pour chaque palier (sinon 2 min entre deux
   paliers qui s'enchaînent). Un repos écrit pour un palier précis (`restPerSet`) reste à ce palier. */
function _restBrutSerieImport(ex,si){
  const n=_seriesImport(ex).n;
  const vide=v=>v==null||String(v).trim()==='';
  /* Un repos écrit pour un palier PRÉCIS reste à ce palier. Mais un `restPerSet` UNIFORME (la même valeur sur chaque série) ne dit rien de
     plus que le repos de l'exercice : c'est le modèle qui a recopié « 2 mins » sur chaque palier (constaté sur des programmes de
     coachs) — le document, lui, l'écrit UNE fois, au bout de la série dégressive. */
  const rp=ex.restPerSet||[];
  const uniforme=rp.length>1&&!vide(rp[0])&&rp.every(v=>!vide(v)&&String(v).trim()===String(rp[0]).trim());
  const proprio=!vide(rp[si])&&!uniforme;
  if((ex.setType||'N')==='D'&&!proprio&&si<n-1)return null;
  return _restBrut(ex,si);
}
function _reposSerieImport(ex,si){ return _reposLire(_restBrutSerieImport(ex,si)); }
/* 📉 UN DROPSET IMPORTÉ S'ENCHAÎNE-T-IL ? — LE MARQUAGE EXPLICITE (IMPORT-IA-FIDELITE-01, correction C, 02/11/2026).
   Un exercice que le document donne en dropset (`setType` D) et qui a au moins deux paliers reçoit `dropChaine: true` à l'enregistrement
   (`_buildProgDay`). C'est ce champ — et lui seul — qui autorise la séance à enchaîner les paliers sans repos (`toggleSet`) : un programme
   enregistré AVANT n'en porte pas, son chrono ne change donc pas. ⛔ Ne jamais déduire l'enchaînement du type « D » ni d'un repos absent :
   c'est exactement ce qui touchait les anciens programmes. Même test de type que `_typeSerieImport` (R2) : les paliers sont « D » si, et seulement si, ce test est vrai. */
function _impDropEnchaine(ex){
  return !!ex&&(ex.setType||'N')==='D'&&_seriesImport(ex).n>1;
}
function _impVueSeries(ex){
  const x=_seriesImport(ex);
  return Array.from({length:x.n},(_,si)=>({type:_typeSerieImport(ex,si),kg:+x.kgs[si]||0,vide:!!x.vides[si],reps:x.reps[si],repos:_reposSerieImport(ex,si)}));
}
// « 90 s », « 1 min 30 », « 2 min » — la durée telle qu'on la dit
function _fmtReposDit(sec){
  sec=Math.round(sec); if(sec<60)return sec+' s';
  const m=Math.floor(sec/60), r=sec%60; return r?(m+' min '+r):(m+' min');
}
function _impReposLib(r){
  if(r.sec)return _fmtReposDit(r.sec);
  if(r.prop)return _fmtReposDit(r.prop);  // une PLAGE : sa BORNE BASSE est proposée (décision de Michel, 08/11/2026) — le texte écrit reste affiché à côté (`_impReposEcrit`)
  if(r.txt)return r.txt;                  // un texte sans chiffre : tel qu'écrit dans le document, aucun chiffre appliqué
  return '—';
}
/* La CONSIGNE D'ORIGINE d'un repos écrit en plage (« 4-5 min »), ou '' : c'est elle qu'on affiche à côté du chiffre proposé, pour que la personne voie d'où il vient
   et puisse le changer. Un texte sans chiffre n'a pas de chiffre proposé : il s'affiche déjà tel quel (`_impReposLib`). */
function _impReposEcrit(r){ return (r&&r.txt&&r.prop)?r.txt:''; }
/* Le détail par série devient ÉDITABLE : avant toute correction, on écrit explicitement dans l'exercice ce que l'aperçu montre
   (type et repos de CHAQUE série), à la longueur des séries. Rien ne change à l'enregistrement : `_typeSerieImport` /
   `_restBrutSerieImport` relisent exactement les mêmes valeurs. ⛔ Le repos d'un palier de dropset non écrit reste « rien ». */
function _impMaterialiser(ex){
  const n=_seriesImport(ex).n;
  const types=Array.from({length:n},(_,si)=>_typeSerieImport(ex,si)==='É'?'W':'');
  const rests=Array.from({length:n},(_,si)=>{ const v=_restBrutSerieImport(ex,si); return v==null?'':String(v); });
  const x=_seriesImport(ex);
  ex.repsPerSet=x.reps.slice(); ex.kgPerSet=_kgPerSetDe(x); ex.sets=n;
  ex.setTypePerSet=types; ex.restPerSet=rests; ex.rest='';
}
function _impEx(di,ei){ return _impExtracted&&_impExtracted.days&&_impExtracted.days[di]&&(_impExtracted.days[di].exercises||[])[ei]; }
let _impOuverts=new Set();               // cartes dont le détail est déplié — la mémoire de l'écran seulement, jamais stockée
function impToggleDet(di,ei){ const k=di+'-'+ei; if(_impOuverts.has(k))_impOuverts.delete(k); else _impOuverts.add(k); _renderImpConfirm(); }
function impBasculerType(di,ei,si){
  const ex=_impEx(di,ei); if(!ex||(ex.setType||'')==='D')return;           // un palier de dropset n'est ni échauffement ni travail
  _impMaterialiser(ex);
  ex.setTypePerSet[si]=ex.setTypePerSet[si]==='W'?'':'W';
  delete ex._echFusion; delete ex._echLignes;                              // l'ancien décompte de lignes regroupées n'est plus vrai
  _renderImpConfirm();
}
let _impRepos=null;                       // { di, ei, si } — la série dont le repos est en cours de correction
function impEditRepos(di,ei,si){ _impRepos=(_impRepos&&_impRepos.di===di&&_impRepos.ei===ei&&_impRepos.si===si)?null:{di,ei,si}; _renderImpConfirm(); }
function impFixerRepos(di,ei,si,sec){
  const ex=_impEx(di,ei); if(!ex)return;
  _impMaterialiser(ex);
  // un repos CHOISI est un nombre ; la consigne écrite d'origine (une plage) reste dans la note de l'exercice : rien n'est perdu
  const ancien=_reposLire(ex.restPerSet[si]);
  if(ancien.txt&&sec&&String(ex.note||'').indexOf(ancien.txt)<0)ex.note=((ex.note?ex.note+' | ':'')+'Repos écrit : '+ancien.txt);
  ex.restPerSet[si]=sec?String(Math.round(sec)):'';
  _impRepos=null; _renderImpConfirm();
}
function impReposAutre(di,ei,si){
  const el=document.getElementById('imp-rp-autre'); const brut=el?String(el.value).trim():'';
  const v=_reposLire(/^\d+$/.test(brut)?brut+' s':brut);                    // des chiffres seuls, ici, sont des SECONDES
  if(v.sec)impFixerRepos(di,ei,si,v.sec); else toast('Durée illisible — ex. 90 s, 2 min','info');
}
// L'illustration : la VRAIE (photo perso, photo rangée, image du catalogue) ou l'aveu qu'il n'y en a pas.
// ⛔ Jamais une silhouette de muscle deviné : elle ressemble à une reconnaissance et n'en prouve aucune.
function _impIllu(name){
  let src=''; try{ src=_exImg(name)||''; }catch(e){}
  if(src)return `<img class="imp-ill" src="${src}" alt="" onerror="this.style.visibility='hidden'">`;
  return `<span class="ex-sans-illu imp-ill imp-ill-none" role="img" aria-label="${_SANS_ILLU}" title="${_SANS_ILLU}">${_ICO_HALTERE}</span>`;
}
function _impStatut(ex,connus){
  if(ex._vmSuggest)return {k:'conf',lib:'À confirmer'};
  if(_exerciceInconnu(ex.name,connus))return {k:'new',lib:'Sera créé · exercice perso'};
  if(ex._vmFrom)return {k:'ok',lib:'Reconnu'};
  const enPerso=(S.customExercises||[]).some(e=>e&&e.n&&_cleNom(e.n)===_cleNom(ex.name));
  const enCatalogue=typeof EXLIB!=='undefined'&&EXLIB.some(e=>e&&e.n&&_cleNom(e.n)===_cleNom(ex.name));
  return {k:'ok',lib:(enPerso&&!enCatalogue)?'Ton exercice perso':'Reconnu'};
}
function _impGroupesSeries(v){
  const g=[]; v.forEach(s=>{ const l=g[g.length-1]; if(l&&l.t===s.type)l.s.push(s); else g.push({t:s.type,s:[s]}); }); return g;
}
/* 🔢 « NON RENSEIGNÉ » — LE MOT D'UNE RÉPÉTITION QUE LE DOCUMENT N'ÉCRIT PAS (IMPORT-IA-FIDELITE-01, correction D, 02/11/2026).
   Le libellé a UNE source (`REPS_NON_RENSEIGNE`, constants.js — R2) : l'aperçu, l'éditeur de programme et la séance disent la même chose.
   `null` (ou absent) = le document ne l'écrit pas ; `0` n'est PAS cela — c'est l'ancienne valeur « vide » des programmes déjà enregistrés,
   qui garde son ancien comportement. */
function _repsHtml(r){ return (r==null)?`<span class="imp-nr">${REPS_NON_RENSEIGNE}</span>`:_escNote(String(r)); }
function _impLigneGroupe(g,avecLib){
  const s=g.s, n=s.length;
  const memes=s.every(x=>x.kg===s[0].kg&&!!x.vide===!!s[0].vide&&String(x.reps)===String(s[0].reps));
  const lib={'É':'Échauffement','N':'Travail','D':'Dropset'}[g.t]||'Travail';
  const kgTxt=s[0].vide?' · à vide':(s[0].kg?' @ '+s[0].kg+' kg':'');
  const avecCharges=s.some(x=>x.kg||x.vide);     // IMPORT PDF 15/11 : « à vide » s'écrit ; une charge manquante parmi des charges connues s'écrit « ? » (jamais une valeur voisine)
  const corps=memes
    ?(s[0].reps==null?_escNote(n+(n>1?' séries':' série')+' · reps ')+_repsHtml(null)+_escNote(kgTxt):_escNote(n+' × '+s[0].reps+' reps'+kgTxt))
    :s.slice(0,7).map(x=>_escNote(x.vide?'à vide × ':(x.kg?x.kg+' kg × ':(avecCharges?'? × ':'')))+_repsHtml(x.reps)).join(' · ')+(n>7?' …':'');
  const rp=[]; s.forEach(x=>{ const e=_impReposEcrit(x.repos); const l=_impReposLib(x.repos)+(e?' (écrit : '+e+')':''); if(!rp.includes(l))rp.push(l); });
  const repos=(rp.length===1&&rp[0]==='—')?'repos non précisé':'repos '+rp.filter(l=>l!=='—').join(' · ')+(rp.includes('—')?' · —':'');
  return `<div>${avecLib?`<b>${lib}</b> · `:''}${n>1&&!memes?n+' séries : ':''}${corps} <span style="color:var(--t3);">— ${_escNote(repos)}</span></div>`;
}
function _impDetailSeries(di,ei,v){
  return `<div class="imp-sets">${v.map((x,si)=>{
    const ouvert=_impRepos&&_impRepos.di===di&&_impRepos.ei===ei&&_impRepos.si===si;
    const ty=x.type==='É'?'É':(x.type==='D'?'D':'T'), cls=x.type==='É'?'ech':(x.type==='D'?'drop':'trav');
    const titre=x.type==='É'?'Échauffement — touche pour passer en travail':(x.type==='D'?'Palier de dropset':'Travail — touche pour passer en échauffement');
    const flag=!!x.repos.txt;                  // un repos écrit en plage ou en texte : marqué ⚑ (le chiffre proposé n'est PAS celui du document)
    let h=`<div class="imp-set"><button class="imp-ty imp-ty-${cls}" ${x.type==='D'?'disabled':`onclick="impBasculerType(${di},${ei},${si})"`} title="${titre}">${ty}</button>`
      +`<span class="imp-kr">${x.vide?'à vide':(x.kg?x.kg+' kg':'—')} × ${_repsHtml(x.reps)}</span>`
      +`<button class="imp-rp${flag?' imp-rp-flag':''}" onclick="impEditRepos(${di},${ei},${si})" title="${_impReposEcrit(x.repos)?'Écrit dans le document : '+_escNote(_impReposEcrit(x.repos))+' — touche pour corriger':'Corriger le repos'}">${flag?'⚑ ':''}${_escNote(_impReposLib(x.repos))}</button></div>`;
    if(ouvert){
      h+=`<div class="imp-rpe"><div class="imp-rpe-t">Repos de la série ${si+1}${x.repos.txt?` · écrit : « ${_escNote(x.repos.txt)} »`:''}</div><div class="imp-rpe-c">`
        +(x.repos.min?`<button class="imp-rpe-b" onclick="impFixerRepos(${di},${ei},${si},${x.repos.min})">${_fmtReposDit(x.repos.min)}</button><button class="imp-rpe-b" onclick="impFixerRepos(${di},${ei},${si},${x.repos.max})">${_fmtReposDit(x.repos.max)}</button>`:'')
        +[30,45,60,90,120,180,240,300].map(sec=>`<button onclick="impFixerRepos(${di},${ei},${si},${sec})">${_fmtReposDit(sec)}</button>`).join('')
        +`<button onclick="impFixerRepos(${di},${ei},${si},0)">Aucun</button></div>`
        +`<div class="imp-rpe-a"><input id="imp-rp-autre" inputmode="numeric" placeholder="autre : 100 s, 2 min…" enterkeyhint="done"><button onclick="impReposAutre(${di},${ei},${si})">OK</button></div></div>`;
    }
    return h;
  }).join('')}</div>`;
}
/* ⚠️ CE QUE LE SERVEUR A DÛ ÉCARTER (IMPORT-IA-FIDELITE-01). Le Worker valide la réponse du modèle et COMPTE ce qu'il ne peut pas garder
   (`data.normalisation` : des compteurs entiers, jamais un mot du document — Constitution P3). Ce qui disparaît du programme se DIT avant
   d'enregistrer, on ne le découvre pas à la salle : une séance sans aucun exercice lisible, une ligne illisible, une date de début refusée.
   ⛔ Les compteurs de simple CONSERVATION (plages de reps, charges « à calibrer ») ne sont PAS des pertes : leur texte est déjà dans la note.
   Une seule source (R2) : l'ancien serveur (Apps Script) ne sait pas compter → rien n'est dit, on n'invente pas un « tout va bien ». */
function _impPertes(d){
  const n=d&&d.normalisation; if(!n||typeof n!=='object')return '';
  const j=+n.joursEcartes||0, e=+n.exercicesIllisibles||0, dt=+n.startDateRefusee||0, p=[];
  if(j>0)p.push(j+(j>1?' séances sans exercice lisible ont été écartées':' séance sans exercice lisible a été écartée'));
  if(e>0)p.push(e+(e>1?' lignes illisibles ont été ignorées':' ligne illisible a été ignorée'));
  if(dt>0)p.push("la date de début écrite n'a pas été gardée (impossible, ou cycle déjà terminé)");
  return p.length?'Ce que l\'import n\'a pas pu garder : '+p.join(' · ')+'. Relis le document avant d\'enregistrer.':'';
}
function _renderImpConfirm(){
  const d=_impExtracted;if(!d)return;
  const nameEl=document.getElementById('imp-prog-name');
  if(nameEl)nameEl.textContent=d.name||'Programme importé';
  const el=document.getElementById('imp-preview');if(!el)return;
  /* ⭐ Un SEUL passage de comptage, réutilisé par le bandeau ET par chaque ligne : le compte
     annoncé en haut ne peut pas contredire les pastilles du dessous. */
  const _connus=_catalogueConnu();
  const _neuf=ex=>!!ex&&!ex._vmSuggest&&_exerciceInconnu(ex.name,_connus);
  /* ⚠️ ON COMPTE LES NOMS DISTINCTS, pas les lignes : `toCreate` DÉDOUBLONNE avant de créer.
     Le même exercice répété sur trois jours ne fait qu'UN exercice créé — annoncer « 3 » serait
     un chiffre qui contredit ce qui se passe, et c'est précisément le défaut qu'on répare. */
  const _vus=new Set();
  (d.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{ if(_neuf(ex))_vus.add(_cleNom(ex.name)); }));
  const _nbNeuf=_vus.size;
  let nEx=0,nSer=0,nEch=0,nPlage=0;
  (d.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{ nEx++; _impVueSeries(ex).forEach(x=>{ nSer++; if(x.type==='É')nEch++; if(x.repos.txt)nPlage++; }); }));
  const nj=(d.days||[]).length;
  const total=`<div style="font-size:12px;color:var(--t2);line-height:1.5;margin-bottom:8px;"><b style="color:var(--t1);">${nj} séance${nj>1?'s':''} · ${nEx} exercice${nEx>1?'s':''} · ${nSer} série${nSer>1?'s':''}</b> (dont ${nEch} d'échauffement)`
    +(nPlage?`<br>⚑ ${nPlage} repos écrit${nPlage>1?'s':''} en plage ou en texte : pour une plage (« 4-5 min »), la <b>borne basse</b> est proposée au chrono (4 min) et la consigne écrite est conservée ; un texte sans durée n'applique rien. Touche un repos pour le changer.`:'')
    +(_impPertes(d)?`<br><span class="imp-perte">⚠️ ${_escNote(_impPertes(d))}</span>`:'')+`</div>`;
  const carte=(di,ei)=>{
    const ex=d.days[di].exercises[ei], o=_impOuverts.has(di+'-'+ei);
    const v=_impVueSeries(ex), st=_impStatut(ex,_connus), g=_impGroupesSeries(v);
    const prec=ei>0?d.days[di].exercises[ei-1]:null;
    const prop=(ex._propRole==='travail'&&prec&&prec._propGrp===ex._propGrp)?prec:null;
    const nProp=prop?_impVueSeries(prop).length:0;
    return `
          <div class="imp-card" id="imp-ex-${di}-${ei}" data-statut="${st.k}" data-ech="${v.filter(x=>x.type==='É').length}" data-trav="${v.filter(x=>x.type!=='É').length}">
            <div class="imp-head">
              ${_impIllu(ex._vmSuggest||ex.name)}
              <div style="flex:1;min-width:0;">
                <div class="imp-nom">${_escNote(ex.name)}</div>
                <span class="imp-st imp-st-${st.k}">${st.lib}</span>
              </div>
              <button onclick="removeImpEx(${di},${ei})" class="imp-x" title="Retirer cet exercice" aria-label="Retirer cet exercice">✕</button>
            </div>
            <div class="imp-sum">${g.map(x=>_impLigneGroupe(x,g.length>1)).join('')}</div>
            ${ex._echFusion?`<div class="imp-info">🔥 dont ${ex._echFusion} série${ex._echFusion>1?'s':''} d'échauffement — ${ex._echLignes} ligne${ex._echLignes>1?'s':''} du document regroupée${ex._echLignes>1?'s':''} ici</div>`:''}
            ${v.some(x=>x.reps==null)?`<div class="imp-info">🔢 Répétitions non écrites dans le document : rien n'est inventé, tu les saisiras pendant la séance.</div>`:''}
            ${(ex._kgPartiel&&ex._kgPartiel.length)?`<div class="imp-info" style="color:var(--gold);">⚠️ Charges incomplètes dans la lecture du document : ${ex._kgPartiel.map(p=>_escNote(p.valeurs.length+' charge'+(p.valeurs.length>1?'s':'')+' lue'+(p.valeurs.length>1?'s':'')+' pour '+p.n+' série'+(p.n>1?'s':'')+(p.valeurs.length?' ('+p.valeurs.join(' · ')+')':''))).join(' · ')}. Rien n'est deviné ni décalé : les charges lues restent écrites dans la note de l'exercice, tu les placeras dans l'éditeur ou à la séance.</div>`:''}
            ${(ex._kgNonLue&&ex._kgNonLue.length)?`<div class="imp-info" style="color:var(--gold);">⚠️ Charge écrite non lue dans le document : « ${ex._kgNonLue.map(_escNote).join(' », « ')} ». Rien n'est deviné : le texte reste écrit dans la note de l'exercice, tu saisiras la charge dans l'éditeur ou à la séance.</div>`:''}
            ${prop?`<div class="imp-prop"><div>🔗 Les <b>${nProp} série${nProp>1?'s':''} d'échauffement</b> juste au-dessus (« ${_escNote(prop.name)} ») semblent faire partie de cet exercice. Le nom ou le matériel n'est pas identique dans le document : <b>à toi de dire</b>.</div>`
              +`<div class="imp-prop-b"><button class="imp-b-ok" onclick="impGrouperEch(${di},${ei})">Regrouper en un exercice</button><button onclick="impGarderSepares(${di},${ei})">Garder séparés</button></div></div>`:''}
            ${ex._cardioPropose?`<div class="imp-prop"><div>🏃 Cette ligne ressemble à un échauffement de <b>cardio</b> (${_escNote(String(ex._cardioPropose.duration))} min), mais son nom n'est pas un cardio connu : <b>à toi de dire</b>. Rien n'est rangé au cardio sans ton oui ; sans réponse, elle reste un exercice et ses séries sont gardées.</div>`
              +`<div class="imp-prop-b"><button class="imp-b-ok" onclick="impCardioOui(${di},${ei})">Mettre dans le cardio</button><button onclick="impCardioNon(${di},${ei})">Garder comme exercice</button></div></div>`:''}
            ${ex._cardioOk?`<div class="imp-info">🏃 Rangé dans le cardio du jour sur ta confirmation (ses séries ne sont pas gardées) · <span onclick="impCardioNon(${di},${ei})" style="color:var(--t3);cursor:pointer;text-decoration:underline;">annuler</span></div>`:''}
            ${ex._vmFrom?`<div class="imp-info" style="color:var(--green);">↔ reconnu depuis « ${_escNote(ex._vmFrom)} » · <span onclick="impUndoMatch(${di},${ei})" style="color:var(--t3);cursor:pointer;text-decoration:underline;">annuler</span></div>`:''}
            ${ex._vmSuggest?_vmConfirmRow(ex._vmSuggest,'impAcceptMatch('+di+','+ei+')','impRejectMatch('+di+','+ei+')',true):''}
            ${_neuf(ex)?_vmNouveauRow('impRattacher('+di+','+ei+')'):''}
            ${ex.note?`<div class="imp-note">📋 ${_escNote(ex.note)}</div>`:''}
            <button class="imp-det" onclick="impToggleDet(${di},${ei})">${o?'Masquer':'Voir / corriger'} les ${v.length} série${v.length>1?'s':''} ${o?'▴':'▾'}</button>
            ${o?_impDetailSeries(di,ei,v):''}
          </div>`;
  };
  const guillemet=String.fromCharCode(34);
  el.innerHTML=total+_vmNouveauBandeau(_nbNeuf)+(d.days||[]).map((day,di)=>`
    <div style="background:var(--bg3);border-radius:10px;padding:10px 12px;">
      <input value="${_escNote(day.label||'Jour '+(di+1)).split(guillemet).join('&quot;')}" onchange="_impSetDayLabel(${di},this.value)" title="Renomme la séance si besoin" style="width:100%;font-weight:700;font-size:13px;color:var(--red);margin-bottom:8px;text-transform:uppercase;letter-spacing:.05em;background:none;border:none;outline:none;font-family:var(--font);">
      <div id="imp-day-${di}">
        ${(day.exercises||[]).map((ex,ei)=>carte(di,ei)).join('')}
      </div>
    </div>`).join('');
}

function removeImpEx(di,ei){
  if(!_impExtracted||!_impExtracted.days[di])return;
  _impExtracted.days[di].exercises.splice(ei,1);
  if(!_impExtracted.days[di].exercises.length)_impExtracted.days.splice(di,1);
  if(!_impExtracted.days.length){toast('Plus aucun exercice','info');impGoStep(2);return;}
  _renderImpConfirm();
}

/* 🪪 DEUX PROGRAMMES PEUVENT PORTER LE MÊME NOM (rien ne l'interdit : réimporter le même document en crée un second). Ils doivent
   alors se DISTINGUER au moment de remplacer — nom, numéro technique, début, durée, nombre de séances — et on ne remplace jamais
   sur le seul nom (IMPORT-IA-FIDELITE-01). `n°` = les 6 derniers caractères de l'identifiant interne, assez pour les départager. */
function _descProg(p,i){
  if(!p)return '';
  const nj=(p.days&&p.days.length)||1;
  const duree=p.weeks>0?(p.weeks+' sem.'):'durée non précisée';
  const debut=p.startDate?('début '+new Date(p.startDate).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'})):'sans date de début';
  const n=String(p.id||('#'+(i+1))).slice(-6);
  return (p.name||'Programme')+' · '+duree+' · '+debut+' · '+nj+' séance'+(nj>1?'s':'')+' · n°'+n;
}
function _setImpMode(mode){
  _impMode=mode;
  const btnN=document.getElementById('imp-mode-new');
  const btnR=document.getElementById('imp-mode-replace');
  const sel=document.getElementById('imp-replace-sel');
  if(mode==='replace'){
    const progs=S.programmes||[];
    if(!progs.length){toast('Aucun programme existant à remplacer','info');_setImpMode('new');return;}
    /* IMPORT PDF 15/11 (correction F) : AUCUNE cible présélectionnée — le navigateur choisirait la 1ʳᵉ option ; l'import reste bloqué tant que la personne n'a pas choisi (`finalImportProg`). */
    sel.innerHTML='<option value="" selected disabled>Choisir le programme à remplacer</option>'+progs.map((p,i)=>`<option value="${i}">${_escNote(_descProg(p,i))}</option>`).join('');
    sel.value=''; sel.style.outline='';
    sel.style.display='block';
    if(btnN)btnN.className='btn btn-bg2';
    if(btnR)btnR.className='btn btn-red';
  } else {
    sel.style.display='none';
    if(btnN)btnN.className='btn btn-red';
    if(btnR)btnR.className='btn btn-bg2';
  }
}

/* 📅 LE FILET DE DATE, CÔTÉ APP — ft-v1168 (07/09/2026).
   Michel, sur son programme réel : « c'est quoi ce bordel de date, je l'ai mis ce matin », puis
   « euh oui mais on est pas en mars lol on est en septembre ». Sa carte affichait « Semaine 4 / 4
   · 23 mars → 19 avr. » : TERMINÉ avant d'être commencé.
   ⭐⭐ MESURÉ, PDF EN MAIN : 336 lignes, ZÉRO date — ni mois, ni année. Le « 23 mars » venait de
   l'exemple du prompt serveur. Corrigé DEUX FOIS ce matin (l'exemple vidé + un garde-fou serveur),
   et il en avait quand même une.
   ⛔⛔ POURQUOI : les DEUX correctifs vivent CÔTÉ SERVEUR, donc leur effet dépend de QUAND on
   importe. Son import précède le déploiement de 08:18 UTC (= 10h18 chez lui) — vérifié par les
   logs du run #109 et par l'ancêtre git du commit. C'est BUGS.md §46 : un correctif qu'on ne peut
   pas vérifier là où il s'applique n'en est pas un.
   👉 L'app applique donc le MÊME critère de sens, elle-même : un cycle déjà terminé le jour de
   l'import n'est pas une date. Quel que soit le backend qui répond, quel que soit le cache.
   ⛔ ON N'EFFACE QUE LA DATE, jamais `weeks` : la durée vient du document et reste vraie. Sans
   date, la carte affiche « Semaine 1 / N » et la personne peut la poser dans l'éditeur (R29 —
   mieux vaut ne rien dire que dire une date fausse).
   ⛔ ET UNE DATE PASSÉE DONT LE CYCLE COURT ENCORE EST ACCEPTÉE : quelqu'un qui importe un bloc
   commencé il y a deux semaines a RAISON de le dater ainsi. Le critère est du sens, pas une borne. */
/* ⚠️⚠️ CE NOM A ÉTÉ CHANGÉ APRÈS UNE COLLISION QUE J'AI CRÉÉE — écrit pour que personne ne la
   refasse. J'avais d'abord appelé cette fonction `_dateImportValide`. ⛔ CE NOM EXISTAIT DÉJÀ,
   dans `state.js` (ft-v1095), et `log.js` charge APRÈS : j'ai donc ÉCRASÉ un garde-fou vivant,
   silencieusement. Résultat MESURÉ : les dates `1900-01-01` et `2099-01-01` sont redevenues
   importables dans l'historique — le garde-fou de ft-v1095 était éteint, sans la moindre erreur.
   👉 Une collision de noms entre deux fichiers servis ne lève RIEN : le dernier chargé gagne.
   Seuls les témoins de ft-v1095 l'ont vue (bloc CCII) — après 16 minutes de passe complète.
   ⭐ D'où le CONTRÔLE 16 de `tools/check_regles.py`, né de cette erreur : il refait la même
   détection en une seconde, à chaque livraison. Mesuré en l'écrivant : 1 532 fonctions de premier
   niveau, 0 collision — il part d'un état propre, donc il ne peut rougir que sur une VRAIE.
   ⛔⛔ ET LES DEUX FONCTIONS NE FUSIONNENT PAS, malgré l'envie : `_dateImportValide` juge une
   date de SÉANCE (donc elle refuse le FUTUR — on ne s'est pas entraîné demain), celle-ci juge une
   date de DÉBUT DE PROGRAMME, et un programme peut parfaitement commencer lundi prochain.
   *Deux questions différentes, deux noms différents* (R2). */
function _dateProgValide(d, weeks){
  const s=String(d==null?'':d).trim();
  if(!s)return '';
  const d0=new Date(s);
  if(isNaN(d0.getTime()))return '';
  const w=parseInt(weeks)||0;
  if(w>0){
    const fin=new Date(d0.getTime()+(w*7-1)*86400000);
    if(fin.getTime()<Date.now())return '';       // cycle déjà fini le jour de l'import → on n'invente pas
  }
  return s;
}
/* 🏃 LE CARDIO D'UN JOUR DE PROGRAMME — ft-v1168 (07/09/2026).
   Michel, capture à l'appui : « Cardio léger », 1 série × 10 reps × 120 s de repos, AVEC UNE
   FIGURINE DE JAMBES, alors que sa note dit « Échauffement général - 8 minutes ». C'est le trou
   nommé en ft-v1156 (« la ligne de cardio reste un exercice — manque de MODÈLE ») et jamais comblé.
   ⭐⭐ R13 — ON NE CONSTRUIT AUCUN DÉTECTEUR : `_extraireCardioMilo` existe depuis ft-v1147/1150,
   mesuré sur 20 formulations sur 20, avec ses trois gardes (aucune charge · une durée réellement
   lisible · le nom n'est pas un exercice du catalogue). On l'APPELLE depuis un nouvel endroit.
   ⭐⭐ ET LE RATTRAPAGE SE FAIT AU CHARGEMENT, PAS PAR RÉÉCRITURE — c'est la décision qui compte,
   et elle vient de Michel : « si je remets mon programme je repars à 0 c'est n'importe quoi ».
   On ne touche à AUCUNE donnée enregistrée (R29) : un programme importé AVANT cette version est
   réparé au moment où on le charge, sans réimportation, sans bouton, sans migration.
   ⛔ ET ON NE RETOUCHE PAS L'AFFICHAGE DES PROGRAMMES ENREGISTRÉS : une date de cycle passée peut
   être VRAIE (un bloc réellement terminé). Après coup, rien ne distingue une date inventée d'une
   date vécue — on n'efface donc pas une information peut-être exacte (R29). */
function _cardioVersWkt(day){
  try{
    if(typeof S==='undefined'||!S.wkt)return;
    // ① Ce que l'import a DÉJÀ rangé (programmes importés à partir de ft-v1168).
    if(day&&day.cardioAvant&&!S.wkt.cardioAvant)S.wkt.cardioAvant=Object.assign({},day.cardioAvant);
    if(day&&day.cardio&&!S.wkt.cardio)          S.wkt.cardio     =Object.assign({},day.cardio);
    // ② Le RATTRAPAGE des programmes plus anciens, où le cardio est resté un exercice.
    if(typeof _extraireCardioMilo!=='function')return;
    const r=_extraireCardioMilo(S.wkt.exs||[]);
    S.wkt.exs=r.exs;
    if(r.avant&&!S.wkt.cardioAvant)S.wkt.cardioAvant=r.avant;
    if(r.apres&&!S.wkt.cardio)     S.wkt.cardio     =r.apres;
  }catch(e){}
}
let _remplaceCible=null;   // { idx, id } — la cible confirmée d'un remplacement
/* 📅 LE DÉBUT DE CYCLE APRÈS UN REMPLACEMENT — DIT, jamais perdu en silence (IMPORT PDF, mission du 15/11/2026, correction F).
   Avant : le programme remplaçant repartait avec la date écrite par le NOUVEAU document — le plus souvent aucune — et le cycle du programme remplacé (« Semaine 3 / 8 »)
   disparaissait sans un mot (« sans date de début : la semaine n'avance pas »). Maintenant, UNE règle (propriétaire unique, lue par la confirmation ET par l'enregistrement, R2) :
     · le document écrit une date de début valable → c'est elle ;
     · sinon, le programme remplacé en avait une et elle reste valable pour la durée du nouveau (`_dateProgValide`) → elle est CONSERVÉE ;
     · sinon → sans date (on n'invente rien : un cycle déjà fini n'est pas une date). */
function _debutRemplacement(cible){
  const doc=_dateProgValide(_impExtracted&&_impExtracted.startDate,_impExtracted&&_impExtracted.weeks);
  if(doc)return {date:doc,src:'document'};
  const old=cible&&cible.startDate?_dateProgValide(cible.startDate,(_impExtracted&&_impExtracted.weeks)||cible.weeks):'';
  return old?{date:old,src:'conserve'}:{date:'',src:'aucune'};
}
function _debutRemplacementTxt(cible){
  const d=_debutRemplacement(cible);
  const fr=x=>new Date(x).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
  if(d.src==='document')return 'Début du cycle : '+fr(d.date)+' (écrit dans le document).';
  if(d.src==='conserve')return 'Début du cycle conservé : '+fr(d.date)+' (celui du programme remplacé).';
  return cible&&cible.startDate?'Le début du cycle du programme remplacé ('+fr(cible.startDate)+') ne peut pas être gardé (cycle déjà terminé pour la nouvelle durée) : le nouveau programme sera sans date de début.':'Sans date de début.';
}
function finalImportProg(){
  if(!_impExtracted||!(_impExtracted.days||[]).length){toast('Aucun programme à importer','error');return;}
  if(!S.programmes)S.programmes=[];
  /* 🪪 REMPLACER = UNE CIBLE NOMMÉE ET CONFIRMÉE (IMPORT-IA-FIDELITE-01). Avant : le nom seul, dans une liste, et le remplacement partait au tap.
     ⛔ Placé AVANT tout effet de bord : la création des exercices perso plus bas ne doit pas avoir lieu si la personne annule. ⛔ Et la cible est
     revérifiée par son identifiant au moment d'agir : la liste a pu changer pendant que la fenêtre était ouverte. */
  if(_impMode==='replace'){
    const _sel=document.getElementById('imp-replace-sel');
    const idx=parseInt((_sel||{}).value);
    const cible=!isNaN(idx)?S.programmes[idx]:null;
    /* 🛑 AUCUNE CIBLE CHOISIE = RIEN NE SE PASSE (IMPORT PDF, mission du 15/11/2026, correction F). Avant : la liste PRÉSÉLECTIONNAIT le premier programme (le navigateur choisit la 1ʳᵉ
       option) — un « Remplacer » vite fait visait donc un programme que la personne n'avait pas choisi ; et sans cible lisible, le code retombait sur « enregistrer comme nouveau ».
       Maintenant la liste s'ouvre sur « Choisir le programme à remplacer » (aucune option choisie) et l'import est BLOQUÉ, avec la raison dite, tant qu'une cible n'est pas choisie explicitement. */
    if(!cible){
      toast('Choisis d\'abord le programme à remplacer','error');
      if(_sel){ _sel.style.display='block'; _sel.style.outline='2px solid var(--gold)'; try{ _sel.focus(); }catch(e){} }
      return;
    }
    if(!(_remplaceCible&&_remplaceCible.idx===idx&&_remplaceCible.id===cible.id)){
      const nEx=(_impExtracted.days||[]).reduce((k,dj)=>k+(dj.exercises||[]).length,0);
      showConfirm('Remplacer ce programme ?',
        'Cible : '+_descProg(cible,idx)+'. Il sera remplacé par « '+(_impExtracted.name||'ce programme')+' » ('+(_impExtracted.days||[]).length+' séance'+((_impExtracted.days||[]).length>1?'s':'')+', '+nEx+' exercice'+(nEx>1?'s':'')+'). '+_debutRemplacementTxt(cible)+' Tes séances déjà faites, tes records et tes autres programmes ne changent pas.',
        ()=>{ _remplaceCible={idx,id:cible.id}; try{ finalImportProg(); } finally { _remplaceCible=null; } }, 'Remplacer');
      return;
    }
  }
  const name=(_impExtracted.name||'Programme '+new Date().toLocaleDateString('fr-FR')).trim();
  /* ⛔ R2 — la MÊME fonction que l'aperçu (`_exerciceInconnu`, ft-v1166). Avant, ce test était
     écrit ici en `allEx.includes(low)` et une 2ᵉ fois dans l'import d'historique avec un `Set` :
     l'aperçu ne pouvait pas promettre ce que la création allait faire. */
  const connus=_catalogueConnu();
  const toCreate=[];
  _impExtracted.days.forEach(day=>(day.exercises||[]).forEach(ex=>{
    if(!_exerciceInconnu(ex.name,connus))return;
    /* 🏃 ft-v1168 — UNE LIGNE DE CARDIO NE DEVIENT PAS UN EXERCICE PERSO. Chez Michel, l'import
       fabriquait « Cardio léger » et « Elliptique / cardio léger » dans son catalogue, avec une
       figurine de jambes. Ce ne sont pas des exercices : ils partent dans le bloc Cardio du jour.
       ⚠️ ON RECONSTRUIT UNE SONDE AVEC `sets` EN TABLEAU : ici `ex.sets` est un NOMBRE (3), alors
       que `_estCreneauCardio` attend le tableau des séries pour son garde « aucune charge ». Lui
       passer l'objet brut rendrait ce garde AVEUGLE — il ne verrait jamais de charge, donc il
       dirait « cardio » d'une ligne de musculation dont la durée traîne dans la note. */
    try{
      if(typeof _estCreneauCardio==='function'
         && _estCreneauCardio(_impSondeCardio(ex)))return;   // D-167 : la sonde lit les VRAIES séries (et le oui de la personne, `_cardioOk`)
    }catch(e){}
    /* 🔤 ft-v1172 — le dédoublonnage passe par `_cleNom` : sans lui, « Développé Épaules Guide /
       Haltères » et « Développé épaules guidé / haltères » sont DEUX entrées de `toCreate`, donc
       deux exercices perso pour un seul mouvement. Mesuré sur le vrai import de Michel. */
    const low=_cleNom(ex.name);
    if(!toCreate.find(n=>_cleNom(n)===low))toCreate.push(ex.name);
  }));
  if(toCreate.length){
    if(!S.customExercises)S.customExercises=[];
    toCreate.forEach(n=>{S.customExercises.push({n,g:'Autres',custom:true});_reportCustomEx(n,'Autres',null,'import');});
    toast(toCreate.length+' exercice'+(toCreate.length>1?'s':'')+" créé"+(toCreate.length>1?'s':'')+" automatiquement",'info');
  }
  // Construire le programme avec groupes supersets et dropsets
  const _buildProgDay=(day,di)=>{
    const groupMap={};const gSeed=Date.now()+di;
    /* 🏃 ft-v1168 — le jour RANGE son cardio au lieu de le laisser dans la liste des exercices.
       ⭐ Même fonction que la séance de Milo (`_extraireCardioMilo`, R13/R2) : ce sont les BORNES
       de la partie musculation qui disent « avant » ou « après », on ne devine pas depuis le titre.
       ⛔ Un cardio au MILIEU reste un exercice — décision de ft-v995, non rouverte ici. */
    const _jour={
      label:day.label||'Jour '+(di+1),
      exs:(day.exercises||[]).map(ex=>{
        // Groupe superset/tri-set
        let group;
        if(ex.supersetGroup){
          if(!groupMap[ex.supersetGroup])groupMap[ex.supersetGroup]='ss'+gSeed+'_'+ex.supersetGroup;
          group=groupMap[ex.supersetGroup];
        }
        // Type de série (dropset D, méthode M, etc.)
        const baseType=ex.setType||'N';
        /* 🔥 LE TYPE PAR SÉRIE — ft-v1156 (07/09/2026). Le backend peut désormais renvoyer
           `setTypePerSet` (un élément par série) quand le document porte une COLONNE qui classe
           chaque ligne (ECH / TRAV). Sans lui, les 4 lignes d'échauffement du développé couché
           de Michel étaient devenues 4 EXERCICES nommés « Développé couché (ECH) ».
           ⛔ 'W' est le mot du backend, 'É' celui de l'app (`SET_TYPES`) : la traduction se fait
           ICI, une fois, à l'entrée — c'est R33 (le format du fournisseur ne devient jamais le
           format interne). Ailleurs dans l'app, seul 'É' existe.
           ⛔ Et l'absence de champ ne change RIEN : on retombe sur `baseType`, donc un import
           sans colonne de type se comporte exactement comme avant. */
        const _typeAt=si=>_typeSerieImport(ex,si);   // IMPORT-IA-FIDELITE-01 : la MÊME fonction que l'aperçu (R2)
        // Séries avec reps+kg par palier (dropsets) ou repsPerSet
        let sets;
        /* ⏱️ LE REPOS DE LA SÉRIE, LU UNE SEULE FOIS (IMPORT-IA-FIDELITE-01). `_restBrut` choisit le texte du document pour CETTE série
           (la sienne, sinon celle de l'exercice) ; `_reposLire` le lit : une valeur ferme devient `rest` (secondes) ; une PLAGE ou un
           texte (« 3-4 min », « selon ressenti ») : ⚠️ MIS À JOUR LE 08/11/2026 (décision de Michel, « GO CORRECTIF IMPORT PDF ») — une PLAGE devient sa BORNE
           BASSE (`r.prop` : « 4-5 min » → 240 s au chrono) ET son texte est CONSERVÉ dans `restTxt` (la séance l'affiche, « Régler » propose les deux
           bornes, l'éditeur permet de changer le chiffre) ; un texte SANS chiffre (« selon ressenti ») garde `rest` à 0 et son texte. Rien n'est
           supprimé ni inventé : le chiffre est celui du document (sa borne basse), pas un réglage deviné. */
        const _restAt=si=>_reposSerieImport(ex,si);  // IMPORT-IA-FIDELITE-01 : la MÊME fonction que l'aperçu (R2) — voir `_restBrutSerieImport`
        const _setDe=(si,kg,reps)=>{ const r=_restAt(si); const o={kg,reps,type:_typeAt(si) /* échec auto à l'import désactivé (ft-v292) — ex.specialSets plus converti en 'E' */,rest:r.prop}; if(r.txt)o.restTxt=r.txt; return o; };
        const _SI=_seriesImport(ex);        // IMPORT-IA-FIDELITE-01 : la MÊME lecture que l'aperçu (nombre de séries, reps, charges) — R2
        sets=_SI.reps.map((r,si)=>{ const o=_setDe(si,_SI.kgs[si],r); if(_SI.vides[si])o.vide=true; return o; });   // IMPORT PDF 15/11 : « à vide » (0 kg ÉCRIT) ≠ charge non renseignée (0 sans `vide`)
        const obj={name:ex.name,note:ex.note||'',sets};
        if(ex._cardioOk===true)obj._cardioOk=true;        // D-167 : le oui de la personne voyage jusqu'à `_extraireCardioMilo` (retiré juste après : jamais enregistré)
        if(group){obj.group=group;obj.groupType='super';} // FIX Emma : sans groupType='super' le superset importé n'était pas reconnu
        if(_impDropEnchaine(ex))obj.dropChaine=true;      // correction C : l'enchaînement des paliers est un fait ÉCRIT à l'import, pas une déduction (voir `toggleSet`)
        return obj;
      })
    };
    // 🏃 ft-v1168 — on range le cardio du jour (mêmes bornes que la séance de Milo).
    try{
      if(typeof _extraireCardioMilo==='function'){
        const _r=_extraireCardioMilo(_jour.exs);
        _jour.exs=_r.exs;
        _jour.exs.forEach(e=>{ delete e._cardioOk; });   // D-167 : transitoire — ce qui reste exercice n'en garde aucune trace
        if(_r.avant)_jour.cardioAvant=_r.avant;
        if(_r.apres)_jour.cardio     =_r.apres;
      }
    }catch(e){}
    return _jour;
  };
  const prog={id:'p'+Date.now(),name,prescrit:true,   // IMPORT PDF 15/11 : les valeurs écrites par le document font foi au 1ᵉʳ usage (voir `_loadProgDayVraiment`)
    weeks:_impExtracted.weeks||0,
    startDate:_dateProgValide(_impExtracted.startDate,_impExtracted.weeks),
    days:_impExtracted.days.map((day,di)=>_buildProgDay(day,di))
  };
  if(_impMode==='replace'){
    const idx=parseInt((document.getElementById('imp-replace-sel')||{}).value);
    if(!isNaN(idx)&&S.programmes[idx]){
      if(!(_remplaceCible&&_remplaceCible.idx===idx&&_remplaceCible.id===S.programmes[idx].id)){toast('La liste des programmes a changé — recommence le remplacement.','error');return;}
      const oldName=S.programmes[idx].name;
      prog.name=prog.name||oldName;
      prog.startDate=_debutRemplacement(S.programmes[idx]).date;   // IMPORT PDF 15/11 : le début de cycle suit le remplacement (document > conservé > aucun) — voir `_debutRemplacement`
      S.programmes[idx]=prog;
      persist();impRecommencer(true);closeImportProg();   // ft-v1178 : scan consommé → on le vide
      toast('"'+oldName+'" mis à jour ✅','success');
      openProgModal();return;
    }
  }
  S.programmes.push(prog);
  persist();
  impRecommencer(true);                                  // ft-v1178 : scan consommé → on le vide
  closeImportProg();
  toast('"'+name+'" importé ! 💪','success');
  openProgModal();
}

// ─── IMPORT HISTORIQUE (flow isolé — ne touche pas au flow programme) ─────────

/* 📷 ft-v1178 — LA JUMELLE (R8). Le poser d'un seul côté aurait été la 8ᵉ fois de la journée. */
function openImportHist(){
  if(_scanEnCours(_histPhotos,_histExtracted)){
    _bandeauReprise('hist-reprise', histRecommencer);
    if(_histExtracted){ histGoStep(4); if(typeof _renderHistPreview==='function')_renderHistPreview(); }
    else { histGoStep(2); if(typeof _renderHistThumbs==='function')_renderHistThumbs(); }
  }else{
    histRecommencer(true);
  }
  document.getElementById('ov-import-hist').classList.add('open');
}
function histRecommencer(silencieux){
  _histPhotos=[];_histExtracted=null;_histConflicts=[];
  _cacheReprise('hist-reprise');
  histGoStep(1);
  if(!silencieux && typeof toast==='function')toast('Nouveau scan','info');
}
function closeImportHist(){document.getElementById('ov-import-hist').classList.remove('open');}

function histGoStep(n){
  [1,2,3,4].forEach(i=>{
    const s=document.getElementById('hist-s'+i);
    if(s)s.style.display='none';
    const dot=document.getElementById('hist-dot-'+i);
    if(dot)dot.classList.toggle('active',i===n);
  });
  const s=document.getElementById('hist-s'+n);
  if(s)s.style.display=(n===1||n===4)?'block':'flex';
  if(n===1)['hist-cam-inp','hist-gal-inp','hist-more-inp'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
}

function addHistPhoto(input){
  const files=[...input.files];if(!files.length)return;
  const loadFile=f=>new Promise(res=>{
    const img=new Image(),url=URL.createObjectURL(f);
    img.onload=()=>{
      const max=1200,canvas=document.createElement('canvas');
      let w=img.width,h=img.height;
      if(w>max||h>max){const r=Math.min(max/w,max/h);w=Math.round(w*r);h=Math.round(h*r);}
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      if(!ctx){URL.revokeObjectURL(url);res(null);return;}
      ctx.drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url);
      res({data:canvas.toDataURL('image/jpeg',0.82).split(',')[1],type:'image/jpeg'});
    };
    img.src=url;
  });
  Promise.all(files.map(loadFile)).then(results=>{
    _histPhotos.push(...results.filter(Boolean));
    _renderHistThumbs();
    histGoStep(2);
  });
}

async function addHistFile(input){
  const files=[...input.files];if(!files.length)return;
  const MAX_MB=15;
  const results=[];
  for(const f of files){
    if(f.size>MAX_MB*1024*1024){toast('Fichier trop volumineux (max '+MAX_MB+' MB)','error');continue;}
    const name=f.name.toLowerCase();
    if(f.type==='application/pdf'||name.endsWith('.pdf')){
      try{
        toast('Lecture du PDF…','info');
        const pages=await _pdfToImages(f);
        if(!pages.length){toast('PDF vide ou illisible','error');continue;}
        results.push(...pages);
      }catch(e){toast('Erreur PDF : '+(e.message||e),'error');}
    }
  }
  if(results.length){
    _histPhotos.push(...results);
    _renderHistThumbs();
    histGoStep(2);
  }
}

function _renderHistThumbs(){
  const el=document.getElementById('hist-thumbs');if(!el)return;
  el.innerHTML=_histPhotos.map((p,i)=>{
    const thumb=(p.isPdf||p.isText)
      ?`<div style="width:72px;height:72px;border-radius:8px;border:2px solid var(--sep);background:var(--bg3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;"><span style="font-size:24px;">📄</span><span style="font-size:9px;color:var(--t3);max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escNote(p.name||'Page')}</span></div>`
      :`<img src="data:${p.type};base64,${p.data}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;border:2px solid var(--sep);">`;
    return`<div style="position:relative;display:inline-block;">${thumb}<button onclick="removeHistPhoto(${i})" style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:10px;background:var(--red);color:#fff;border:none;font-size:11px;line-height:1;cursor:pointer;padding:0;font-family:var(--font);">✕</button></div>`;
  }).join('');
}

function removeHistPhoto(i){
  _histPhotos.splice(i,1);
  if(!_histPhotos.length){histGoStep(1);return;}
  _renderHistThumbs();
}

// Analyse par LOTS de 3 pages max : la réponse IA a une taille limitée (8192 tokens
// côté backend @58) — un gros journal envoyé d'un coup rend un JSON tronqué/invalide.
// Chaque lot est analysé séparément, puis les séances de tous les lots sont fusionnées.
const _HIST_BATCH=3;
async function _histAnalyzeBatch(imgs){
  /* 🔬 LA DESTINATION SE RELÈVE ICI, AVANT L'APPEL — et c'est un VRAI TROU qui a été trouvé en
     auditant la validation, pas une coquetterie. `_aiUrl` RETOMBE sur Apps Script si
     `AI_PROXY_URL` est vide ou absente. Donc « le Worker a répondu » n'était pas prouvable : il
     était SUPPOSÉ. ⛔ *Un diagnostic qui ne dit pas QUI a répondu ne peut pas valider un
     déploiement de Worker* — c'est précisément la question que ce chantier doit fermer.
     ⚠️ Relevé AVANT le `fetch`, pas après : une tentative qui échoue doit dire où elle allait.
     Sinon un Worker injoignable serait indiscernable d'un Worker jamais appelé. */
  const _dest=_aiUrl('importHistory');
  if(_histDiag){
    _histDiag.appels++;
    if(typeof AI_PROXY_URL!=='undefined'&&AI_PROXY_URL&&_dest===AI_PROXY_URL)_histDiag.versWorker++;
    else _histDiag.versAutre++;
  }
  const r=await fetch(_dest,{method:'POST',redirect:'follow',
    headers:{'Content-Type':'text/plain;charset=utf-8'},
    body:JSON.stringify({action:'importHistory',images:imgs,catalogue:_catalogueImport()})});
  const raw=await r.text();
  console.log('[ImportHist] Réponse brute lot :', raw.slice(0,500));
  const d=JSON.parse(raw);
  if(d.status!=='ok'||!d.data)throw new Error(d.error||'Extraction échouée');
  /* ⛔ ft-v1095 — ON NORMALISE À L'ENTRÉE, UNE FOIS (R2). Mesuré : un `exercises` rendu comme
     une CHAÎNE faisait planter l'analyse avec « (sess.exercises || []).forEach is not a
     function » — une trace technique montrée à la personne. Il y a **une dizaine** de lecteurs
     de `sess.exercises` en aval ; les rustiner un par un, c'est en oublier un. Ce qui entre
     doit être de la bonne FORME, et ça se décide ici. */
  const brutes = Array.isArray(d.data.sessions) ? d.data.sessions : [];
  const sessions = brutes.filter(x=>x&&typeof x==='object').map(x=>Object.assign({}, x, {
    exercises: (Array.isArray(x.exercises)?x.exercises:[])
      .filter(e=>e&&typeof e==='object'&&e.name)
      .map(e=>Object.assign({}, e, {sets: Array.isArray(e.sets)?e.sets.filter(t=>t&&typeof t==='object'):[]}))
  }));
  /* 🔬 LA PRÉSENCE SE CONSTATE ICI, SUR L'OBJET REÇU — et par `hasOwnProperty`, jamais par la
     valeur : un backend pas encore déployé n'envoie pas le champ, un backend à jour l'envoie à 0,
     et ces deux cas doivent se distinguer à l'écran. */
  if(_histDiag){
    _histDiag.lots++;
    if(Object.prototype.hasOwnProperty.call(d.data,'typesNormalises')){
      _histDiag.lotsAvecChamp++;
      _histDiag.valeur+=(+d.data.typesNormalises>0)?+d.data.typesNormalises:0;
    }
  }
  /* 🏷️ LE COMPTE DU BACKEND VOYAGE AVEC LE LOT. ⛔ Un OBJET, pas un tableau avec des propriétés
     attachées : cette fonction n'a qu'UN appelant, donc la migration est complète et un appelant
     oublié serait impossible à rater. *La compatibilité parfaite serait ici le défaut* — c'est la
     leçon d'A1, appliquée d'avance.
     ⚠️ Un backend qui n'envoie pas le champ (version antérieure au déploiement) donne 0 : le
     comportement d'avant, à l'identique. */
  return {sessions, typesNormalises:(+d.data.typesNormalises>0)?+d.data.typesNormalises:0};
}
/* 🔬 L'AFFICHAGE DU DIAGNOSTIC — écran Admin. Il vit ICI, avec la donnée qu'il montre, et non
   dans `app.js` : un seul fichier produit et affiche cet état, et le chantier Nutrition (qui vit
   dans `app.js`) n'est approché à aucun moment.
   ⛔ IL N'AFFICHE QUE CE QU'IL A VU. Trois états, jamais confondus :
     · aucun import depuis le chargement  → on le DIT, on ne montre pas un vieux chiffre ;
     · champ reçu sur tous les lots       → OUI, avec la valeur ;
     · champ reçu sur une PARTIE des lots → PARTIEL, parce qu'un booléen cacherait ce cas.
   ⚠️ Le cas PARTIEL n'est pas de la coquetterie : avec plusieurs pages, un seul lot répondu par
   un backend non déployé suffirait à fausser le total, et un « OUI » le masquerait. */
function renderImportDiagAdmin(){
  const el=document.getElementById('admin-import-diag');
  if(!el)return;
  const L=(k,v,c)=>'<div style="display:flex;justify-content:space-between;gap:10px;">'
    +'<span style="color:var(--t3);">'+k+'</span>'
    +'<strong style="color:'+(c||'var(--t1)')+';">'+v+'</strong></div>';
  /* ⛔ LE SEUIL EST `appels`, PLUS `lots` — et la nuance est tout l'objet de la validation.
     `lots` compte les réponses BIEN FORMÉES ; un Worker injoignable en donne zéro. Se taire dans
     ce cas afficherait « aucun import observé » alors qu'un appel a bel et bien été tenté, et on
     conclurait à tort que rien n'est parti. *Une panne de transport ne doit pas ressembler à une
     absence de test.* */
  if(!_histDiag||!_histDiag.appels){
    el.innerHTML='<div style="font-size:12px;color:var(--t2);line-height:1.9;background:var(--bg3);'
      +'border-radius:8px;padding:10px 12px;font-family:\'SF Mono\',ui-monospace,monospace;">'
      +'Aucun import observé depuis le chargement de l\'app.</div>';
    return;
  }
  const VERT='var(--green,#30d158)', ORANGE='var(--orange,#ff9f0a)', ROUGE='var(--red)';
  /* 🔬 QUI A RÉPONDU. Trois cas, jamais fondus : le Worker seul, Apps Script (le repli), ou un
     mélange si les deux ont servi pendant la même analyse. */
  const dest=_histDiag.versAutre===0?'OUI':(_histDiag.versWorker===0?'NON (Apps Script)':'MIXTE');
  const destCoul=_histDiag.versAutre===0?VERT:(_histDiag.versWorker===0?ROUGE:ORANGE);
  /* ⛔ LA PRÉSENCE DU CHAMP NE SE LIT QUE SUR LES LOTS RÉELLEMENT REÇUS : la rapporter aux
     tentatives ferait passer une panne réseau pour un backend non déployé — deux causes
     opposées, deux correctifs opposés. */
  const tous=_histDiag.lots>0&&_histDiag.lotsAvecChamp===_histDiag.lots;
  const aucun=_histDiag.lotsAvecChamp===0;
  const etat=!_histDiag.lots?'—':(aucun?'NON':(tous?'OUI':'PARTIEL'));
  const coul=!_histDiag.lots?'var(--t3)':(aucun?ROUGE:(tous?VERT:ORANGE));
  /* 🧬 LA PREUVE DE NON-ÉCRITURE, RECALCULÉE MAINTENANT PAR LE MÊME PROPRIÉTAIRE.
     ⛔ Elle n'est pas un drapeau qu'on aurait posé en partant : un drapeau dit ce qu'on CROYAIT
     faire, une empreinte dit ce qui EST. */
  const apres=_empreinteDonnees(), av=_histDiag.avant||{};
  const intact=av.sha===apres.sha&&av.seances===apres.seances&&av.records===apres.records;
  el.innerHTML='<div style="font-size:12px;color:var(--t2);line-height:1.9;background:var(--bg3);'
    +'border-radius:8px;padding:10px 12px;font-family:\'SF Mono\',ui-monospace,monospace;">'
    +L('Worker réellement appelé', dest, destCoul)
    +L('Réponse reçue', _histDiag.lots+' / '+_histDiag.appels+' lot'+(_histDiag.appels>1?'s':''),
       _histDiag.lots===_histDiag.appels?VERT:ORANGE)
    +L('Compteur typesNormalises reçu', etat, coul)
    +L('Valeur', (!_histDiag.lots||aucun)?'—':String(_histDiag.valeur))
    +L('Lots avec le champ', _histDiag.lotsAvecChamp+' / '+_histDiag.lots)
    +L('Écriture dans S.sessions', intact?'NON':'⚠️ OUI', intact?VERT:ROUGE)
    +L('Séances / records', (intact?apres.seances+' / '+apres.records
         :av.seances+'→'+apres.seances+' / '+av.records+'→'+apres.records), intact?'var(--t1)':ROUGE)
    +L('Empreinte', intact?apres.sha:(av.sha||'?')+'→'+apres.sha, intact?'var(--t1)':ROUGE)
    +L('Import observé à', _histDiag.quand)
    +'</div>';
}
// Limite premium : import de journal gratuit = 1 seul au total (illimité en premium).
// ⚠️ Ne concerne QUE l'import de journal — l'import de PROGRAMME n'est pas limité.
const HIST_FREE_LIMIT=1;
function showHistWall(){const el=document.getElementById('ov-hist-wall');if(el)el.classList.add('open');}
function closeHistWall(){const el=document.getElementById('ov-hist-wall');if(el)el.classList.remove('open');}
async function analyzeHistPhotos(){
  if(!_histPhotos.length){toast('Ajoute au moins une photo ou un PDF','error');return;}
  if(!S.url){toast('Connexion Apps Script requise','error');return;}
  // Mur premium au 2e import d'un utilisateur gratuit → ne PAS lancer l'analyse
  if(!S.premium&&(S.histImports||0)>=HIST_FREE_LIMIT){
    if(window._premiumPending){toast('Vérification du statut premium…','info');return;}
    closeImportHist();
    showHistWall();
    return;
  }
  histGoStep(3);
  const statusEl=document.getElementById('hist-s3-status');
  const batches=[];
  for(let i=0;i<_histPhotos.length;i+=_HIST_BATCH)batches.push(_histPhotos.slice(i,i+_HIST_BATCH));
  /* ⛔ REMIS À ZÉRO AVANT le premier appel : sans ça, un import qui échoue laisserait le
     diagnostic du précédent à l'écran, et on le lirait comme celui d'aujourd'hui. */
  /* 🧬 L'ÉTAT UTILISATEUR EST CAPTURÉ ICI, AVANT LE PREMIER APPEL RÉSEAU — c'est ce qui rend la
     preuve « rien n'a été écrit » VÉRIFIABLE au lieu d'être affirmée. ⛔ Capturé au même endroit
     que la remise à zéro du diagnostic, exprès : les deux décrivent le même import, et les
     séparer laisserait un avant qui ne correspond pas à l'après. */
  _histDiag={lots:0, lotsAvecChamp:0, valeur:0, appels:0, versWorker:0, versAutre:0,
             avant:_empreinteDonnees(), quand:new Date().toISOString().slice(11,19)};
  const allSessions=[];
  let _histTypesNormalises=0;   // ⛔ remis à zéro à CHAQUE analyse : un reliquat compterait deux fois
  let failed=0,lastErr='';
  for(let b=0;b<batches.length;b++){
    if(statusEl)statusEl.textContent=batches.length>1
      ?`Analyse du lot ${b+1} / ${batches.length} (${batches[b].length} page${batches[b].length>1?'s':''})…`
      :'Milo extrait les séances et leurs dates depuis tes pages';
    try{
      const lot=await _histAnalyzeBatch(batches[b]);
      const sess=lot.sessions;
      _histTypesNormalises+=lot.typesNormalises;
      // Coupure de séance entre 2 lots (une séance à cheval sur 2 pages) :
      // même date en fin de lot précédent et début de lot suivant → fusion des exercices
      if(allSessions.length&&sess.length){
        const prev=allSessions[allSessions.length-1],next=sess[0];
        if(prev.date&&prev.date===next.date&&!next.estimatedDate){
          prev.exercises=(prev.exercises||[]).concat(next.exercises||[]);
          sess.shift();
        }
      }
      allSessions.push(...sess);
    }catch(e){
      failed++;lastErr=e.message||String(e);
      console.error('[ImportHist] Lot',b+1,'en échec :',lastErr);
    }
  }
  if(statusEl)statusEl.textContent='Milo extrait les séances et leurs dates depuis tes pages';
  if(!allSessions.length){
    histGoStep(2);
    const dense=/JSON invalide|tronqu/i.test(lastErr);
    /* ⛔ ft-v1095 — « Erreur analyse : » SUIVI DE RIEN. Depuis que la réponse est normalisée à
       l'entrée, une réponse bien formée mais SANS séance exploitable ne lève plus d'exception :
       `lastErr` reste vide et le message se terminait sur deux-points. *Un message tronqué se
       lit comme un bug de l'app alors que le problème est la page.* On distingue les deux. */
    toast(dense?'Pages trop denses pour l\'analyse — réessaie avec moins de pages à la fois'
      :(lastErr?'Erreur analyse : '+lastErr
              :'Aucune séance lisible sur cette page — vérifie qu\'on y voit bien les exercices, les charges et la date'),'error');
    return;
  }
  if(failed)toast(failed+' lot'+(failed>1?'s':'')+' non lu'+(failed>1?'s':'')+' — vérifie l\'aperçu, tu pourras réimporter les pages manquantes','info');
  _histExtracted={sessions:allSessions, typesNormalises:_histTypesNormalises};
  _vmMatchHist();   // VM : rattache les exos aux références EXLIB (mêmes stats, pas de doublon) AVANT l'aperçu
  _renderHistPreview();
  histGoStep(4);
}

// VM → import HISTORIQUE : même logique que _vmMatchExtracted (programme), mais sur
// _histExtracted.sessions[].exercises[]. Auto (≥90) = nom remplacé par la référence EXLIB
// (original gardé pour « annuler ») ; confirm (zone grise) = proposé ; nouveau = laissé tel quel.
// ⚠️ Câbler l'historique évite de fragmenter les stats/PRs (finalImportHist ne crée un exo perso
// que pour un nom absent d'EXLIB → un rattachement auto vers un nom EXLIB supprime le doublon).
function _vmMatchHist(){
  if(typeof _matchExercise!=='function'||!_histExtracted)return;
  (_histExtracted.sessions||[]).forEach(sess=>(sess.exercises||[]).forEach(ex=>{
    if(!ex||!ex.name)return;
    delete ex._vmFrom; delete ex._vmSuggest; delete ex._vmConf;
    let r; try{ r=_matchExercise(ex.name); }catch(e){ return; }
    if(!r||!r.match||r.match===ex.name)return;
    if(r.tier==='auto'){ ex._vmFrom=ex.name; ex._vmConf=r.confidence; ex.name=r.match; }
    else if(r.tier==='confirm'){ ex._vmSuggest=r.match; ex._vmConf=r.confidence; }
  }));
}
function histAcceptMatch(si,ei){
  const ex=_histExtracted&&_histExtracted.sessions[si]&&(_histExtracted.sessions[si].exercises||[])[ei];
  if(!ex||!ex._vmSuggest)return;
  ex._vmFrom=ex.name; ex.name=ex._vmSuggest; delete ex._vmSuggest;
  _renderHistPreview();
}
function histUndoMatch(si,ei){
  const ex=_histExtracted&&_histExtracted.sessions[si]&&(_histExtracted.sessions[si].exercises||[])[ei];
  if(!ex||!ex._vmFrom)return;
  ex.name=ex._vmFrom; delete ex._vmFrom; delete ex._vmConf;
  _renderHistPreview();
}
function histRejectMatch(si,ei){
  const ex=_histExtracted&&_histExtracted.sessions[si]&&(_histExtracted.sessions[si].exercises||[])[ei];
  if(!ex)return;
  delete ex._vmSuggest; delete ex._vmConf;
  _renderHistPreview();
}

function _renderHistPreview(){
  const sessions=(_histExtracted&&_histExtracted.sessions)||[];
  if(!sessions.length)return;

  // Détection conflits
  _histConflicts=[];
  sessions.forEach((sess,i)=>{
    const existing=_seancesTrain().find(s=>s.date===sess.date);   // 🚶 une activité du même jour n'est pas une séance en conflit (`_estAutre`)
    if(existing)_histConflicts.push({idx:i,existing,resolution:'add'});
  });

  // Résumé
  const dates=sessions.map(s=>s.date).filter(Boolean).sort();
  const from=dates.length?_histFmtDate(dates[0]):'?';
  const to=dates.length?_histFmtDate(dates[dates.length-1]):'?';
  const summEl=document.getElementById('hist-summary');
  if(summEl)summEl.textContent=sessions.length+' séance'+(sessions.length>1?'s':'')+' trouvée'+(sessions.length>1?'s':'')+' · '+from+' → '+to;

  // ⭐ Même propriétaire, même comptage unique que l'aperçu de programme (R2).
  const _connusH=_catalogueConnu();
  const _neufH=ex=>!!ex&&!ex._vmSuggest&&_exerciceInconnu(ex.name,_connusH);
  const _vusH=new Set();
  sessions.forEach(sess=>(sess.exercises||[]).forEach(ex=>{ if(_neufH(ex))_vusH.add(_cleNom(ex.name)); }));
  const _nbNeufH=_vusH.size;

  const el=document.getElementById('hist-preview');if(!el)return;
  el.innerHTML=_vmNouveauBandeau(_nbNeufH)+sessions.map((sess,i)=>{
    const conflict=_histConflicts.find(c=>c.idx===i);
    const dateLabel=sess.date?_histFmtDate(sess.date):'Date inconnue';
    const estBadge=sess.estimatedDate?'<span style="color:var(--gold);font-size:11px;margin-left:6px;">📅 estimée</span>':'';
    const exList=(sess.exercises||[]).slice(0,3).map(e=>e.name).join(', ')
      +((sess.exercises||[]).length>3?' +'+((sess.exercises||[]).length-3):'');
    // Rattachements VM (seulement les exos concernés → aperçu compact)
    const vmRows=(sess.exercises||[]).map((ex,ei)=>{
      if(ex._vmFrom)return`<div style="font-size:11px;color:var(--green);margin-top:3px;">↔ « ${_escNote(ex._vmFrom)} » → <b>${_escNote(ex.name)}</b> · <span onclick="histUndoMatch(${i},${ei})" style="color:var(--t3);cursor:pointer;text-decoration:underline;">annuler</span></div>`;
      if(ex._vmSuggest)return _vmConfirmRow(ex._vmSuggest,'histAcceptMatch('+i+','+ei+')','histRejectMatch('+i+','+ei+')');
      /* ⛔ LA JUMELLE (ft-v1166). L'import d'historique créait lui aussi des exercices en silence
         — et SANS MÊME LE TOAST que l'import de programme affichait. Le poser d'un seul côté
         aurait été la 5ᵉ fois de la journée (ft-v1160/1161/1163/1164) : un correctif sur une
         porte et pas sur sa jumelle. */
      if(_neufH(ex))return `<div style="font-size:11px;margin-top:3px;">${_escNote(ex.name)} —</div>`+_vmNouveauRow('histRattacher('+i+','+ei+')');
      return'';
    }).filter(Boolean).join('');
    const conflictHtml=conflict?`
      <div style="background:rgba(255,45,85,.08);border:1px solid rgba(255,45,85,.25);border-radius:8px;padding:8px 10px;margin-top:6px;">
        <div style="color:var(--red);font-weight:600;font-size:12px;margin-bottom:6px;">⚠️ Séance déjà existante ce jour</div>
        <div style="display:flex;gap:6px;">
          <button id="hist-cf-${i}-replace" class="btn btn-bg2" style="flex:1;padding:6px 4px;font-size:11px;" onclick="_setHistConflict(${i},'replace')">🔄 Remplacer</button>
          <button id="hist-cf-${i}-keep"    class="btn btn-bg2" style="flex:1;padding:6px 4px;font-size:11px;" onclick="_setHistConflict(${i},'keep')">✋ Garder</button>
          <button id="hist-cf-${i}-add"     class="btn btn-bg2" style="flex:1;padding:6px 4px;font-size:11px;" onclick="_setHistConflict(${i},'add')">➕ Les 2</button>
        </div>
        <div id="hist-conflict-status-${i}" style="font-size:11px;color:var(--gold);margin-top:4px;text-align:center;">➕ Ajouter les 2 (par défaut)</div>
      </div>`:'';
    return`<div style="background:var(--bg3);border-radius:10px;padding:10px 12px;margin-bottom:8px;">
      <div style="display:flex;align-items:center;margin-bottom:3px;">
        <span style="font-weight:700;font-size:14px;">${dateLabel}</span>${estBadge}
      </div>
      <div style="font-size:12px;color:var(--t2);">${sess.label||''}</div>
      <div style="font-size:12px;color:var(--t3);margin-top:2px;">${exList}</div>
      ${vmRows}
      ${conflictHtml}
    </div>`;
  }).join('');
}

function _histFmtDate(iso){
  if(!iso)return'?';
  const p=iso.split('-');
  return(p[2]||'?')+'/'+(p[1]||'?')+'/'+(p[0]||'');
}

function _setHistConflict(sessIdx,choice){
  const c=_histConflicts.find(x=>x.idx===sessIdx);
  if(c)c.resolution=choice;
  const lbl=document.getElementById('hist-conflict-status-'+sessIdx);
  if(lbl){
    const labels={replace:'🔄 Remplace la séance existante',keep:'✋ Séance existante conservée',add:'➕ Les 2 séances coexisteront'};
    lbl.textContent=labels[choice]||'';
  }
  ['replace','keep','add'].forEach(ch=>{
    const btn=document.getElementById('hist-cf-'+sessIdx+'-'+ch);
    if(!btn)return;
    btn.style.background=ch===choice?'var(--red)':'var(--bg3)';
    btn.style.color=ch===choice?'#fff':'var(--t1)';
  });
}

function finalImportHist(){
  const sessions=(_histExtracted&&_histExtracted.sessions)||[];
  if(!sessions.length){toast('Aucune séance à importer','error');return;}

  // Créer les exercices personnalisés manquants
  const connusH=_catalogueConnu();   // R2 — même propriétaire que l'aperçu et que le programme
  const toCreate=[];
  sessions.forEach(sess=>(Array.isArray(sess.exercises)?sess.exercises:[]).forEach(ex=>{
    if(!_exerciceInconnu(ex&&ex.name,connusH))return;
    const low=_cleNom(ex.name);   // 🔤 ft-v1172 — R8 : la MÊME clé que la porte jumelle (programme)
    if(!toCreate.find(n=>_cleNom(n)===low))toCreate.push(ex.name);
  }));
  if(toCreate.length){
    if(!S.customExercises)S.customExercises=[];
    toCreate.forEach(n=>{S.customExercises.push({n,g:'Autres',custom:true});_reportCustomEx(n,'Autres',null,'import');});
  }

  const now=Date.now();
  let addedCount=0;

  // Trier par date ASC pour insertion + calcul PRs chronologique
  const sessionsAsc=[...sessions].sort((a,b)=>(a.date||'').localeCompare(b.date||''));

  /* ⛔⛔ ft-v1095 — CE QUI ENTRE DANS L'HISTORIQUE EST VÉRIFIÉ. Mesuré en rendant à l'app ce
     qu'un modèle peut halluciner : `500 kg × 50 reps` posait un record de **1 060 kg de 1RM**,
     une charge négative un record de **−90 kg**, et les dates `1900-01-01`, `2099-01-01` ou
     même « le mardi » entraient telles quelles. *Un faux record vers le haut n'est jamais
     battu : il est éternel, et il sert de référence aux charges que Milo propose.*
     ⛔ ON ÉCARTE LA SÉRIE, PAS LA SÉANCE : une page mal lue sur une ligne ne doit pas faire
     perdre les neuf autres (**règle d'or #3**). Une date invalide, elle, écarte la séance —
     l'aperçu ne permet pas de la corriger, et une date fausse pollue durablement tous les
     graphes et le contexte de Milo.
     ⭐ ET ON LE DIT : un rejet silencieux est indiscernable d'un import réussi (**R29**). */
  let _seriesEcartees=0, _seancesDateKO=0, _seancesVides=0;
  /* 🏷️ LE PROPRIÉTAIRE UNIQUE DU TOTAL, ET IL EST EN DEUX COUCHES DISJOINTES.
     ① ce que le BACKEND a normalisé avant de nous l'envoyer (`typesNormalises`) — c'est le seul
        endroit où le type brut existait encore, et sans lui 5 valeurs inconnues sur 5
        disparaissaient sans trace sur le chemin vivant (mesuré) ;
     ② ce que le FILET CLIENT attrape lui-même, plus bas, sur ce qu'il a REÇU.
     ⛔⛔ AUCUN DOUBLE COMPTAGE, ET CE N'EST PAS UNE PRÉCAUTION MAIS UNE PROPRIÉTÉ : le backend
     rend `''` pour ce qu'il a compté, donc le filet client, qui ne regarde QUE ce qu'il reçoit,
     voit `''` et ne compte rien. Pour une même série, **au plus un** des deux compteurs monte.
     Le cas où le second monte est exactement celui où le premier n'a pas tourné — un
     fournisseur qui contourne la normalisation. *Les deux couches ne se recouvrent pas : elles
     se relaient.*
     ⚠️ Repli à 0 si le champ est absent (backend pas encore déployé) : comportement d'avant. */
  let _typesInconnus=(_histExtracted&&+_histExtracted.typesNormalises>0)?+_histExtracted.typesNormalises:0;
  sessionsAsc.forEach((sess,si)=>{
    const origIdx=sessions.indexOf(sess);
    const conflict=_histConflicts.find(c=>c.idx===origIdx);

    if(conflict&&conflict.resolution==='keep')return;
    if(typeof _dateImportValide==='function' && !_dateImportValide(sess.date)){ _seancesDateKO++; return; }
    // ⛔ une séance SANS aucun exercice est du bruit dans l'historique — et elle fausse le compte
    if(!(Array.isArray(sess.exercises)&&sess.exercises.length)){ _seancesVides++; return; }
    if(conflict&&conflict.resolution==='replace'){
      const idx=(S.sessions||[]).findIndex(s=>s.date===sess.date&&!_estAutre(s));   // 🚶 « Remplacer » ne supprime jamais une activité (`_estAutre`)
      if(idx>=0)S.sessions.splice(idx,1);
    }

    // Construire la séance au format attendu par l'app
    let vol=0;
    /* ⛔ ft-v1095 — `exercises` n'est pas forcément un TABLEAU : mesuré, une chaîne faisait
       planter l'import avec « (sess.exercises || []).forEach is not a function » montré à la
       personne. Un type inattendu doit produire un refus lisible, pas une trace technique. */
    const exs=(Array.isArray(sess.exercises)?sess.exercises:[]).map(ex=>{
      const sets=(ex.sets||[]).filter(s=>{
        // ⛔ ft-v1095 : hors bornes physiques → la série n'entre pas (voir `_serieValide`)
        if(typeof _serieValide!=='function') return true;
        const ok=_serieValide(s&&s.kg, s&&s.reps);
        if(!ok)_seriesEcartees++;
        return ok;
      }).map(s=>{
        const kg=s.kg||0,reps=s.reps||0;
        /* 🏷️ ÉTAPE 1 (13/09/2026) — L'INVENTION SILENCIEUSE S'ARRÊTE ICI.
           La ligne du dessous ramène TOUT ce qui n'est pas 'D' à '' — c'est le contrat serveur,
           recopié côté client comme dernier filet si le modèle désobéit à son prompt. ⛔ On ne
           la retire PAS : elle est mesurée identique à celle du Worker et à celle d'Apps Script
           sur tout le domaine (les 3 disent la même chose pour '', D, W, É, X, ECH, N, inconnu,
           absent et null). Ce qui manquait n'était pas la règle, c'était la TRACE.
           ⭐⭐ ET « CONSERVER LE TYPE BRUT » SERAIT PIRE, C'EST MESURÉ : `_serieFaitFoiPourPR`
           n'exclut que 'É' et 'W', donc un type inconnu gardé tel quel devient ÉLIGIBLE AU
           RECORD — y compris `'ECH'`, qui *signifie* échauffement. *Un type préservé mais
           incompris est plus dangereux qu'un type normalisé, parce qu'il a l'air d'avoir été
           préservé.*
           ⛔ On ne change donc RIEN à ce qui est stocké (aucun risque, aucune régression) : on
           COMPTE, et on le DIT dans l'annonce qui existe déjà (R13 — `_ecarts`). */
        const _brut=(s&&s.type!=null)?String(s.type):'';
        if(_brut!==''&&_brut!=='D')_typesInconnus++;
        const type=s.type==='D'?'D':'';
        // Volume : tout sauf Échauffement (W). Drop set D compte.
        if(type!=='W'&&type!=='É')vol+=kg*reps;
        return{kg,reps,done:true,type,rm1:bz(kg,reps),note:s.note||''};
      });
      return{name:ex.name,note:ex.note||'',sets};
    });

    const dateTs=sess.date?new Date(sess.date).getTime():now;
    const sessionObj={
      id:now+si,
      date:sess.date||today(),
      ts:dateTs+si,
      exs,
      volume:Math.round(vol),
      synced:false,
      startHour:null,
      duration:0,
      importedHistory:true
    };
    if(!S.sessions)S.sessions=[];
    S.sessions.push(sessionObj);
    addedCount++;
  });

  if(!addedCount){
    if(_seancesVides&&!_seancesDateKO)toast('Aucune séance importée — '+_seancesVides+' séance'+(_seancesVides>1?'s':'')+' sans exercice lisible. Vérifie la page.','error');
    else if(_seancesDateKO)toast('Aucune séance importée — '+_seancesDateKO+' date'+(_seancesDateKO>1?'s':'')+' illisible'+(_seancesDateKO>1?'s':'')+' ou hors limites. Vérifie la page.','error');
    else toast('Aucune séance importée (toutes conservées)','info');
    closeImportHist();
    return;
  }

  // Trier S.sessions par date DESC (plus récente en tête, comme finishWorkout)
  // LOT 3 : le comparateur local (`ts` d'abord) rangeait une séance rétroactive à la date de sa
  // SAISIE ; l'ordre a désormais un seul propriétaire (`_cmpSeances`, state.js).
  _trierSeances(S.sessions);

  // Recalculer les PRs depuis toutes les séances importées (chrono ASC, jamais écraser + élevé)
  if(!S.prs)S.prs={};
  const importedAsc=S.sessions.filter(s=>s.importedHistory).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  importedAsc.forEach(sess=>{
    (sess.exs||[]).forEach(ex=>{
      /* 🏅 C2 (13/09/2026) — LA DÉPENDANCE ACCIDENTELLE EST SUPPRIMÉE. Cette ligne disait
         `if(!s.done||!s.kg||!s.reps)return;` — **sans aucun filtre de type**. Elle n'était juste
         que parce que l'import ÉCRASE le type quelques lignes plus haut (`const type=s.type==='D'
         ?'D':'';`), donc aucun `'É'` ne pouvait l'atteindre. ⛔ *Un chemin qui n'est juste que
         grâce à une contrainte posée ailleurs n'est pas sûr : il est en sursis* (`BUGS.md` §62).
         ⚠️ AUCUN CHANGEMENT AUJOURD'HUI, et c'est mesuré : après l'écrasement les types valent
         `''` ou `'D'`, que le propriétaire accepte tous les deux — instantané identique.
         ⭐ CE QUE ÇA ACHÈTE : le jour où l'import saura lire une colonne de type (le serveur
         sait déjà l'envoyer), un échauffement sera refusé **par sa propre condition**, et non
         par la chance. */
      (ex.sets||[]).forEach(s=>{
        if(!_serieFaitFoiPourPR(s))return;
        const rm=bz(s.kg,s.reps);
        const cur=S.prs[ex.name];
        if(!cur||rm>cur.rm1)S.prs[ex.name]={kg:s.kg,reps:s.reps,rm1:rm,date:sess.date};
      });
    });
  });

  // Compte l'import journal réussi (limite premium : 1 gratuit au total)
  S.histImports=(S.histImports||0)+1;

  try{if(typeof computeRegistreFacts==='function')computeRegistreFacts();}catch(e){}
  persist();
  _cloudSyncSessions();
  checkBadges(true);
  histRecommencer(true);                                 // ft-v1178 : scan consommé → on le vide
  closeImportHist();
  /* ⭐ ft-v1095 — un rejet SILENCIEUX est indiscernable d'un import réussi : on dit ce qui
     n'est pas entré, et pourquoi, pour que la personne puisse vérifier sa page (R29). */
  const _ecarts=[];
  if(_seancesDateKO)_ecarts.push(_seancesDateKO+' séance'+(_seancesDateKO>1?'s':'')+' sans date lisible');
  if(_seancesVides)_ecarts.push(_seancesVides+' séance'+(_seancesVides>1?'s':'')+' sans exercice lisible');
  if(_seriesEcartees)_ecarts.push(_seriesEcartees+' série'+(_seriesEcartees>1?'s':'')+' hors limites (poids ou répétitions)');
  /* ⛔ ON NOMME CE QU'ON A FAIT, PAS CE QU'ON A JETÉ : ces séries sont bien importées, c'est
     leur TYPE qui n'a pas été reconnu et qui est devenu « normal ». Le dire est tout l'objet
     de l'étape 1 — *une normalisation annoncée n'est plus une invention* (R29). */
  if(_typesInconnus)_ecarts.push(_typesInconnus+' série'+(_typesInconnus>1?'s':'')+' au type non reconnu, importée'+(_typesInconnus>1?'s':'')+' en série'+(_typesInconnus>1?'s':'')+' normale'+(_typesInconnus>1?'s':''));
  toast(addedCount+' séance'+(addedCount>1?'s':'')+' importée'+(addedCount>1?'s':'')+' dans l\'historique ✅'
    +(_ecarts.length?' — '+_ecarts.join(', ')+' mise'+(_seancesDateKO+_seriesEcartees>1?'s':'')+' de côté':''),'success');
}

// ─── SÉLECTION DU JOUR ────────────────────────────────────────
let _daySelProgIdx=-1;

/* 🅰️🅱️ ft-v1192 (11/09/2026) — L'ALTERNANCE SEMAINE A / SEMAINE B.
   Michel, capture de son Powerbuilding (J3A « Semaine A » · J3B « Semaine B ») : *« est-ce que
   la semaine A/B sont en charge ? »*. ⛔ MESURÉ : NON — `openDaySel` listait les jours À PLAT,
   sans aucune notion de variante, et c'est lui qui devait se souvenir où il en était.
   ⭐⭐ ET L'INFO EXISTAIT DÉJÀ : `getProgCurrentWeek(prog)` calcule la semaine en cours, et elle
   s'affiche même en « Semaine 2 / 4 » sur la carte du programme. *Elle ne descendait simplement
   pas jusqu'à la DÉCISION* — R4 en miniature : une information qui reste dans un écran et
   n'atteint pas celui où l'on choisit n'existe pas pour la personne.
   ⛔⛔ ON MET EN AVANT, ON NE CHOISIT PAS. Le jour de l'autre variante reste **cliquable,
   au même endroit, avec la même apparence** : une semaine peut se décaler, on peut vouloir
   refaire la A (R24 : informer sans bloquer · R29 : on ne tranche pas à sa place).
   ⚠️ ET LA LIMITE EST DITE PLUTÔT QUE CACHÉE : l'app ne SAIT pas que « A » et « B » forment une
   paire, elle ne voit que des libellés — il faut le DEVINER. C'est acceptable ici parce que le
   coût d'une erreur est faible (un jour mis en avant à tort, on tape l'autre), et le garde-fou
   est l'APPARIEMENT : rien ne s'affiche tant qu'on n'a pas trouvé un A **et** un B portant le
   même numéro de jour. Un « J3A » solitaire ne déclenche rien. */
function _varianteSemaine(label){
  const s=String(label==null?'':label);
  if(!s)return null;
  let m=s.match(/\bsemaine\s*([AB])\b/i);        // « Semaine A », « - semaine b (Épaules) »
  if(m)return m[1].toUpperCase();
  m=s.match(/^\s*J\s*\d+\s*([AB])\b/i);          // « J3A », « J 3 B »
  return m?m[1].toUpperCase():null;
}
/* 🟡 UNE SÉANCE FACULTATIVE (OU « BIS ») N'EST JAMAIS COLLÉE À SA VOISINE DE MÊME NUMÉRO — IMPORT PDF, 08/11/2026 (« GO CORRECTIF IMPORT PDF » :
   « préserver les quatre séances du PDF, dont la quatrième facultative »). `_mergeImportSeances` colle deux jours consécutifs de même NUMÉRO
   (« Séance 1 - Dorsaux » + « Séance 1 - Biceps » = une séance) : « Séance 3 – facultative » ou « Séance 3 bis » après « Séance 3 » y aurait
   été fusionnée dans la 3, et la séance facultative aurait DISPARU sans un mot. Le mot qui la désigne est un MARQUEUR de variante, comme
   « Semaine A / B » (`_varianteSemaine`) : deux jours ne sont fusionnés que s'ils portent le MÊME marqueur (ou aucun).
   ⛔ Aucun nouveau champ : la séance facultative reste un jour ordinaire, son LIBELLÉ la dit (décision de Michel attendue G3, recommandation :
   libellé seul) — l'aperçu l'annonce (« N séances »), le sélecteur de jour l'affiche telle quelle. */
function _marqueSeance(label){
  const n=_naz(String(label==null?'':label));
  if(/\bfacultati[fv]e?s?\b|\boptionnel(?:le)?s?\b|\boptional\b|\ben option\b|\bbonus\b/.test(n))return 'facultative';
  if(/\bbis\b/.test(n))return 'bis';
  return null;
}
// La « base » d'un jour = son NUMÉRO (J3A et J3B partagent J3). C'est le seul appariement
// accepté : deux jours ne forment une paire que s'ils portent le même numéro.
// ⛔ Pas de base → pas de paire → l'app se tait (R29).
function _baseJour(label){
  const m=String(label==null?'':label).match(/^\s*J\s*(\d+)\s*[AB]?\b/i);
  return m?('J'+m[1]):null;
}
// Rend { J3:{A:2,B:3} } — uniquement les bases qui ont VRAIMENT les deux variantes.
function _pairesSemaineAB(days){
  const par={};
  (days||[]).forEach((d,i)=>{
    const v=_varianteSemaine(d&&d.label), b=_baseJour(d&&d.label);
    if(!v||!b)return;
    if(!par[b])par[b]={};
    if(par[b][v]==null)par[b][v]=i;              // le PREMIER de chaque variante fait foi
  });
  const out={};
  Object.keys(par).forEach(b=>{ if(par[b].A!=null&&par[b].B!=null)out[b]=par[b]; });
  return out;
}
/* Quelle variante cette semaine ? Semaine 1 → A, 2 → B, 3 → A…  (convention confirmée par
   Michel : « À et b ».)
   ⛔ SANS DATE DE DÉBUT NI NOMBRE DE SEMAINES, ON NE SAIT PAS — et on se TAIT. `getProgCurrentWeek`
   rend 1 par défaut dans ce cas : s'en servir afficherait « ta semaine A » avec l'aplomb d'un
   calcul, alors que ce serait une valeur de repli. Une fonction qui ne sait pas doit rendre
   `null`, et ce `null` ne se remplace jamais par un défaut (R29). */
function _varianteDeLaSemaine(prog){
  if(!prog||!prog.startDate||!(+prog.weeks>0))return null;
  const w=getProgCurrentWeek(prog);
  return (w%2===1)?'A':'B';
}

function openDaySel(progIdx){
  const prog=(S.programmes||[])[progIdx];if(!prog||!prog.days)return;
  _daySelProgIdx=progIdx;
  const nameEl=document.getElementById('day-sel-prog-name');
  if(nameEl)nameEl.textContent=prog.name;
  // 🅰️🅱️ Quelle variante cette semaine ? (null = on ne sait pas → aucun repère affiché)
  const _vSem=_varianteDeLaSemaine(prog);
  const _paires=_vSem?_pairesSemaineAB(prog.days):{};
  const _aMettreEnAvant={};
  Object.keys(_paires).forEach(b=>{ const idx=_paires[b][_vSem]; if(idx!=null)_aMettreEnAvant[idx]=true; });
  const _semTxt=_vSem?(' (semaine '+getProgCurrentWeek(prog)+' / '+prog.weeks+')'):'';
  const btns=document.getElementById('day-sel-btns');
  if(btns)btns.innerHTML=(prog.days||[]).map((d,i)=>`
    <button class="btn btn-bg2" style="padding:14px 16px;text-align:left;" onclick="loadProgDay(${progIdx},${i})">
      <div style="font-weight:700;font-size:14px;">${_escNote(d.label)}</div>
      <div style="font-size:12px;color:var(--t2);margin-top:3px;">${_escNote((d.exs||[]).slice(0,3).map(e=>e.name).join(', '))}${(d.exs||[]).length>3?' +'+((d.exs||[]).length-3):''}</div>
      ${_aMettreEnAvant[i]?`<div style="display:inline-block;margin-top:7px;padding:3px 9px;border-radius:999px;background:rgba(255,159,10,.14);border:1px solid rgba(255,159,10,.35);font-size:11px;font-weight:800;color:var(--t2);">👉 ta semaine ${_vSem}${_semTxt}</div>`:''}
    </button>`).join('');
  document.getElementById('ov-day-sel').classList.add('open');
}

function closeDaySel(){document.getElementById('ov-day-sel').classList.remove('open');}

// ─── SÉANCE DU JOUR proposée par Milo → injection directe dans S.wkt (demande Michel) ───
// _pendingMiloSessions est rempli côté coach.js ; ces 2 fonctions vivent ici pour accéder
// aux globals de la séance (getPrev, today, _expandedEx, renderExBlocks…).
/* ═══ 🔗 LE NOM DE MILO REJOINT CELUI DU CATALOGUE (06/09/2026, ft-v1147) ═══════════════════
   Michel, en salle : *« Perte de données. Dans précédent j'ai déjà fait cet exercice et
   l'historique a disparu. »* ⛔⛔ **Rien n'était perdu — son historique portait un AUTRE NOM.**

   ⭐⭐ MESURÉ SUR SES 44 SÉANCES, ET LE MOTIF EST UNIQUE : **4 doublons, tous le nom privé de
   son suffixe entre parenthèses.** `Abduction Cuisses` (1 séance) contre `… (Leg Abduction)`
   (6) · `Hip Thrust Barre` (2) contre `… (Poussée de Hanche)` (3) · `Rowing Poitrine Appuyée`
   (1) contre `… (Chest Supported)` (4) · `Développé Épaules Assis Machine` (1) contre
   `… (Shoulder Press)` (4). Dans les quatre cas le nom **complet vient d'abord**, le tronqué
   suit — et **jamais avant le 24 août**.

   ⛔⛔ POURQUOI ÇA A DURÉ DEUX SEMAINES SANS QUE PERSONNE NE VOIE RIEN — c'est le vrai
   enseignement, et il est dans le commentaire de **ft-v996** (24/08), écrit noir sur blanc :
   *« Les deux lignes ci-dessus restent EXACTES, exprès : elles lisent ce que la personne a
   rangé sous SON nom. Seul le catalogue est résolu. »* Le résolveur y a été branché sur
   **sept lectures d'AFFICHAGE** (animation, image de muscle, fiche, tutoriel, vidéo) et
   volontairement pas sur l'historique. 👉 ***Le doublon n'est pas devenu plus fréquent : il
   est devenu INVISIBLE.*** Avant, un nom tronqué n'avait ni animation ni muscles — ça se
   voyait au premier coup d'œil. Depuis, il a tout, et seul l'historique manque.
   *Un choix argumenté dont personne n'a mesuré la conséquence.*

   ⭐ ON BRANCHE ICI, ET PAS AILLEURS : ce normaliseur est le **SEUL écrivain** de
   `_pendingMiloSessions` en production, donc le seul point que les trois voies traversent
   (bloc caché · cervelet · repli par lecture du texte). ⚠️ **Et il faut que ce soit AVANT
   `_intensiteDefauts`** (`coach.js:_appendStartSessionBtn`) : ce contrôle cherche
   `S.prs[nom]` et **se tait sans record** — avec un nom tronqué il ne dit donc jamais rien.
   *Un nom qui ne colle pas ne casse pas que l'affichage : il éteint un garde-fou.*

   ⛔⛔ LE GARDE-FOU, NON NÉGOCIABLE. `exNomCatalogue` ne rapproche QUE sur un **suffixe entre
   parenthèses** (`_EX_BASE2NOM`, ft-v996), jamais sur une ressemblance — et elle refuse
   d'elle-même les bases ambiguës. `Développé Épaules Machine` et `Développé Épaules Assis
   Machine` restent deux machines différentes. *Afficher les charges de l'une sous l'autre
   serait pire que l'absence, parce qu'on le croirait* (R29 : le coût de l'erreur décide).

   ⛔ ET ON NE RÉSOUT QUE VERS UN NOM QUI EXISTE VRAIMENT : si la cible n'est pas au catalogue,
   on garde le texte de Milo **tel quel** — c'est la décision de `_seanceDepuisTexte`, et elle
   ne bouge pas (proposer un exercice DIFFÉRENT de celui annoncé serait le pire des deux).  */
function _nomMiloVersCatalogue(nom){
  try{
    const brut=String(nom||'').trim();
    if(!brut || typeof exNomCatalogue!=='function') return brut;
    const cible=exNomCatalogue(brut);
    /* 🔎⛔⛔ LE 4ᵉ APPELANT, CELUI QUI MANQUAIT (ft-v1166). Cette fonction rendait le nom BRUT
       quand elle ne reconnaissait rien — **en silence, et sans que personne ne le compte**.
       C'est pourtant le point exact où passent les noms écrits par Milo, et donc la famille de
       bugs ft-v1147/1148/1160. *Le seul endroit du code qui SAIT que le nom n'a pas été
       reconnu était aussi le seul à ne rien en dire.*
       ⛔ On ne change RIEN au comportement : on rend le même nom qu'avant, on le compte. */
    if(typeof _nomConnuCatalogue==='function' && !_nomConnuCatalogue(brut)
       && typeof _reportCustomEx==='function') _reportCustomEx(brut,'Autres',null,'milo');
    if(!cible || cible===brut) return brut;
    // ⛔ La cible doit être un exercice RÉEL — sinon on renommerait vers du vide.
    const existe=(typeof EXLIB!=='undefined') && EXLIB.some(e=>e && e.n===cible);
    return existe ? cible : brut;
  }catch(e){ return String(nom||'').trim(); }   // jamais bloquant : au pire, le comportement d'avant
}
/* ═══ 🏁 LE CARDIO SE DÉCLARE, IL NE SE DEVINE PLUS (06/09/2026, ft-v1152) ═══════════════════
   Michel, une heure après ft-v1150 : *« ça ne doit pas se reproduire »*. Je lui avais répondu
   honnêtement que je ne pouvais pas le promettre, **parce que l'app DEVINE** : Milo n'a aucun
   endroit où dire « ceci est du cardio », il écrit une phrase et l'app la décode. C'est **R4**
   dans sa forme pure — l'information reste dans le TEXTE et n'atteint jamais la DONNÉE.
   Sa réponse : *« prends le, ferme ça définitivement »*.

   ⭐⭐ CE QUI FERME, CE N'EST PAS UNE LISTE PLUS LONGUE, C'EST UN CHAMP. Le cervelet (`worker.js`,
   `seanceJson`) déclare désormais `cardio:{avant,apres}` et il lui est dit de ne JAMAIS mettre le
   cardio dans `exs`. *Celui qui SAIT où va le cardio le DIT, au lieu de laisser l'app le deviner.*

   ⛔ MAIS LE MODÈLE PROPOSE, LE CODE VALIDE — c'est la règle de sécurité de la 2ᵉ IA
   (`BRIEF-NUTRITION.md` §5), et elle n'a pas d'exception : un type hors liste retombe sur
   « autre », une intensité inconnue sur « modéré », et **une durée absente ou absurde ANNULE le
   cardio** plutôt que d'inventer un nombre de minutes (R29 : jamais de chiffre deviné).

   ⛔⛔ ET LA DEVINETTE DE ft-v1147/1150 RESTE, EN REPLI — elle n'est pas remplacée, elle passe
   en second. Les trois voies vers une séance ne produisent pas toutes ce champ : le repli par
   lecture du texte (`_seanceDepuisTexte`) n'a aucun moyen de le remplir, et un cervelet en panne
   ou un worker pas encore déployé n'en met pas non plus. *Un correctif qui remplace le filet au
   lieu de s'ajouter dessus transforme une amélioration en régression le jour où il ne s'applique
   pas.* Le champ déclaré GAGNE quand il est là ; sinon, on devine comme avant.

   ⛔ ON BRANCHE ICI parce que `_normalizeMiloSession` est le **SEUL écrivain** de
   `_pendingMiloSessions` en production — la leçon de `supersetGroup` (ft-v1130), payée deux
   fois : *un champ qu'un normaliseur ne recopie pas est un champ supprimé.* */
const _CARDIO_TYPES_OK={elliptique:1,tapis:1,velo:1,rameur:1,corde:1,autre:1};
const _CARDIO_INT_OK={leger:1,modere:1,intense:1};
function _cardioValide(c){
  try{
    if(!c||typeof c!=='object')return null;
    // ⛔ La durée décide : sans elle, il n'y a rien à mettre dans le bloc (mêmes bornes que
    //    `_cardioDepuisEx`, un seul repère pour les deux chemins — R2).
    const d=parseInt(c.duree!==undefined?c.duree:c.duration);
    if(!(d>0&&d<=180))return null;
    const nz=x=>String(x==null?'':x).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
    const t=nz(c.type)||'autre';
    const i=nz(c.intensite!==undefined?c.intensite:c.intensity)||'modere';
    // ⚠️ On rend la forme INTERNE de l'app (`intensity`/`duration`), pas celle du modèle : le
    //    format d'un producteur ne devient jamais le format interne (R33).
    return {type:_CARDIO_TYPES_OK[t]?t:'autre', intensity:_CARDIO_INT_OK[i]?i:'modere', duration:d};
  }catch(e){ return null; }
}
function _cardioDeclare(sess){
  try{
    const c=sess&&sess.cardio;
    if(!c||typeof c!=='object')return null;
    const av=_cardioValide(c.avant), ap=_cardioValide(c.apres);
    return (av||ap)?{avant:av,apres:ap}:null;
  }catch(e){ return null; }
}
function _normalizeMiloSession(sess){
  const T={N:1,'É':1,X:1,D:1,W:1}; // types de série valides
  const norm=ex=>({
    name:_nomMiloVersCatalogue(ex.name)||'Exercice',
    // 💬 ft-v628 : la CONSIGNE de Milo (cue technique : « omoplates serrées », « amplitude contrôlée »…)
    // devient la note de l'exercice — avant, elle était jetée (`note:''`) alors que Milo la donne dans le chat.
    note:String(ex.note||'').slice(0,300),
    /* 🔗 L'ÉTIQUETTE DE SUPERSET DOIT TRAVERSER (05/09/2026) — elle était JETÉE ICI, et c'est
       ce qui rendait le correctif du 12/08 inopérant depuis sa livraison. Ce normaliseur est
       le SEUL écrivain de `_pendingMiloSessions` en production (`coach.js:_appendStartSessionBtn`) :
       tout champ absent de cet objet n'existe pas pour la suite, quoi que le cervelet ait
       transcrit et quoi qu'on ait payé pour l'obtenir. *Un champ qu'un normaliseur ne recopie
       pas est un champ supprimé* — c'est R4 (l'info doit descendre jusqu'à la DONNÉE).
       ⛔ On la laisse BRUTE ("A", "B") : la transformation en identifiant unique appartient à
       `_appliqueMiloSession`, qui en est le propriétaire (R2). */
    supersetGroup:ex.supersetGroup,
    sets:(Array.isArray(ex.sets)?ex.sets:[]).map(s=>({
      // 0 = « Milo n'a rien précisé » (le repli sur l'historique se décide dans _startSessionFromMilo).
      // ⚠️ Ne PAS mettre 10 par défaut ici : on ne pourrait plus distinguer « Milo a dit 10 » de « Milo n'a rien dit ».
      reps:s.maxi?0:(parseInt(s.reps)||0),
      kg:parseFloat(s.kg)||0,
      maxi:!!s.maxi,
      type:(s&&T[s.type])?s.type:'N',
      rest:_secRepos(s.rest)
    }))
  });
  const out={
    label:String(sess.label||'Séance de Milo'),
    exs:(Array.isArray(sess.exs)?sess.exs:[]).filter(e=>e&&e.name).map(norm).filter(e=>e.sets.length)
  };
  // 🏁 ft-v1152 — le cardio DÉCLARÉ traverse (validé), quand il y en a un. Absent → la clé
  //    n'existe pas, et `_appliqueMiloSession` retombe sur la devinette de ft-v1147/1150.
  const _cd=_cardioDeclare(sess);
  if(_cd) out.cardio=_cd;
  return out;
}
function _startSessionFromMilo(idx,btn){
  const data=(typeof _pendingMiloSessions!=='undefined')?_pendingMiloSessions[idx]:null;
  if(!data){toast('Séance introuvable','error');return;}
  // 🐛 FIX ft-v625 (retour Michel) : CE QUE MILO DIT PRIME sur l'historique.
  // Avant, on copiait le pré-remplissage de loadProgDay (`pp ? pp.kg : s.kg`) → dès qu'une séance
  // précédente existait, elle ÉCRASAIT la proposition de Milo (il annonçait 4×6 à 60/70/80/85 kg
  // et l'écran Séance affichait l'ancienne séance). Or Milo choisit ses charges/reps EXPRÈS
  // (reprise après coupure, épaule à protéger, « pas de tentative 105 aujourd'hui »…).
  // Règle : si Milo a précisé une valeur → on la respecte ; sinon SEULEMENT, on reprend la dernière fois.
  // (Différent d'un PROGRAMME, qui dit « 4×8 » sans charge → là, le pré-remplissage garde tout son sens.)
  const buildEx=e=>{
    const _pa=_repriseMilo(e,data,'start');   // par RÔLE (voir _prevAligne) — 17/11/2026 (lot C) : la séance de Milo qui DÉMARRE est une séance LIBRE : « sinon la dernière fois » = la dernière séance LIBRE du même exercice (`_reprise`), jamais celle d'un programme
    /* 🏷️ ON GARDE L'AUTEUR DE LA SÉANCE (18/08/2026) — `_milo:true` dit « ces charges viennent
       d'une prescription de Milo, pas d'un choix de la personne ». Sans ce marqueur, le débrief
       lui reproche une montée en charge trop courte qu'il a lui-même écrite (arrivé le 18/08,
       après le même incident le 15/08 côté app). Il suit la séance jusque dans l'historique,
       puisque `sess.exs` est copié depuis `S.wkt.exs`. Lu par `_verdictMontee` (coach.js). */
    const _o={name:e.name,note:e.note||'',_milo:true,sets:(e.sets||[]).map((s,i)=>{
      const pp=_pa[i];
      const kg=(s.kg>0)?s.kg:(pp?pp.kg:null);                                // Milo d'abord, sinon la dernière fois ; sans source admissible : charge INCONNUE (`null`), jamais un zéro inventé (D-164, 18/11/2026)
      const reps=s.maxi?0:((s.reps>0)?s.reps:(pp?pp.reps:10));               // idem (série « maxi » = vide, à saisir)
      return {kg,reps,maxi:!!s.maxi,type:s.type||'N',done:false,rm1:0,rest:_secRepos(s.rest),...((s.kg>0)?{}:_pdcRepris(pp))};   // D-164 : Milo a donné des kilos → eux seuls ; sinon la dernière fois, PDC compris
    })};
    /* 🔗 L'étiquette de superset voyage AVEC l'exercice jusqu'au point de croisement.
       ⛔ On la transporte sur l'objet plutôt que de rezipper `data.exs` par INDICE plus bas :
       `_extraireCardioMilo` peut RETIRER des exercices de la liste, et un alignement par
       indice poserait alors le superset sur le mauvais mouvement — c'est-à-dire, au pire,
       sur un squat lourd. *Le coût d'une erreur décide de la méthode* (R29). */
    if(e.supersetGroup!=null) _o.supersetGroup=e.supersetGroup;
    return _o;
  };
  const newExs=(data.exs||[]).map(buildEx);
  if(!newExs.length){toast('Aucun exercice à ajouter','error');return;}
  /* 🧱 LOT 2 / F01 : « y a-t-il une séance à ne pas écraser ? » se lit chez `_etatTravailWkt` (R2).
     Avant, seuls les EXERCICES comptaient : un cardio ou un échauffement noté seul partait avec le
     mode « start », qui reconstruit `S.wkt` à neuf. Des exercices sans série (PREPARATION)
     continuent de poser la question, comme depuis ft-v750. */
  const active=_etatTravailWkt()!=='RIEN';
  // ─── SÉANCE DÉJÀ EN COURS → ON DEMANDE (ft-v750, retour de Michel EN PLEINE SÉANCE) ───
  // Avant : on AJOUTAIT toujours, sans rien demander. L'intention était bonne (règle d'or #3,
  // ne jamais écraser une séance en cours) mais elle rendait un cas impossible : quand on
  // demande à Milo de CHANGER un exercice, il renvoie la séance corrigée… qui venait s'empiler
  // sur l'ancienne. L'échange qu'il avait parfaitement compris n'atteignait jamais la donnée (R4).
  // Et le bouton disait « Commencer cette séance » alors qu'il ajoutait — une promesse fausse.
  // Désormais : c'est la personne qui tranche, avec sous les yeux ce qu'elle risque de perdre (R29).
  if(active){ _miloPendingIdx=idx; _miloPendingBtn=btn||null; _askMiloSeanceMode(newExs.length); return; }
  _appliqueMiloSession(newExs, data, 'start', btn);
}

let _miloPendingIdx=-1, _miloPendingBtn=null;

/** Ouvre la question « ajouter ou remplacer ? » en montrant l'état RÉEL de la séance en cours.
 *  On n'interdit rien : on AFFICHE ce qui est en jeu et la personne décide (R29 — informer sans
 *  décider). Une séance dont aucune série n'est validée ne se remplace pas au même prix qu'une
 *  séance où l'on a déjà travaillé 40 minutes. */
function _askMiloSeanceMode(nNew){
  const exs=(S.wkt&&S.wkt.exs)||[];
  let faites=0; exs.forEach(e=>(e.sets||[]).forEach(st=>{if(st.done)faites++;}));
  const et=document.getElementById('milo-seance-etat');
  const av=document.getElementById('milo-seance-avert');
  // 🧱 LOT 2 / F01 : un cardio noté fait partie de ce qui est en jeu — on le montre. Il n'est
  // retiré ni par « Ajouter » ni par « Remplacer » (ces deux modes ne touchent qu'aux exercices).
  const _min=(typeof _cardioNoteMin==='function')?_cardioNoteMin():0;
  const _cardioTxt=_min>0?'<b>'+_min+' min de cardio / échauffement</b>':'';
  if(et)et.innerHTML='Ta séance en cours a '
    +(exs.length?'<b>'+exs.length+' exercice'+(exs.length>1?'s':'')+'</b>':'')
    +(faites?' et <b>'+faites+' série'+(faites>1?'s':'')+' déjà validée'+(faites>1?'s':'')+'</b>':'')
    +(_cardioTxt?(exs.length?' et ':'')+_cardioTxt:'')
    +'.<br>Milo t\'en propose <b>'+nNew+'</b>.';
  // ⚠️ ON AVERTIT TOUJOURS, MÊME SANS SÉRIE VALIDÉE. L'ancien texte ne s'affichait que si
  // `faites > 0` — or « Remplacer » RETIRE les exercices dans tous les cas. Quelqu'un qui a
  // composé sa séance sans encore rien valider la perdait donc en silence.
  // ⚠️ Et on ne compte QUE les séries validées : les autres sont PRÉ-REMPLIES depuis la séance
  // précédente (kg et reps déjà renseignés, `done:false`). Les compter ferait annoncer « tu vas
  // perdre 12 séries » à quelqu'un qui n'a rien fait — et une alerte qui crie au loup finit par
  // ne plus être lue du tout.
  if(av){
    const s=faites>1?'s':'', e=exs.length>1?'s':'';
    av.textContent=(exs.length?('⚠️ « Remplacer » retire tes '+exs.length+' exercice'+e+' en cours'
      +(faites?(' et efface tes '+faites+' série'+s+' déjà validée'+s):'')+'.'):'')
      +(_min>0?((exs.length?' ':'')+'Ton cardio noté est gardé dans les deux cas.'):'');
  }
  // Ce que Michel cherchait vraiment le 08/08 : changer UN exercice, pas toute la séance. L'app
  // sait déjà le faire sans rien perdre (⋯ → « Remplacer l'exercice », qui garde les séries) —
  // mais rien ne le disait ICI, au moment précis où la question se pose.
  const as=document.getElementById('milo-seance-astuce');
  if(as)as.textContent='Pour changer un seul exercice sans rien perdre : ⋯ sur l\'exercice → « Remplacer l\'exercice ».';
  const ov=document.getElementById('ov-milo-seance'); if(ov)ov.classList.add('open');
}
function closeMiloSeance(){
  const ov=document.getElementById('ov-milo-seance'); if(ov)ov.classList.remove('open');
  _miloPendingIdx=-1; _miloPendingBtn=null;
}
// ─── SUPERSET : les mouvements qu'on ne groupe JAMAIS (12/08/2026) ──────────────────
// La méta-analyse (Sports Medicine 2025, 19 études) est nette : le superset ne fait pas
// gagner de muscle à volume égal — il fait gagner du TEMPS, au prix d'une performance
// dégradée sur le second exercice. Sur un squat ou un soulevé lourd, cette dégradation
// est exactement ce qu'on ne veut pas : c'est là que la charge et la technique comptent.
// Retour de Michel (powerlifting) : « je peux en faire ou pas ? » → sur les accessoires
// oui, sur les trois mouvements jamais.
// ⚠️ POURQUOI LE CODE ET PAS LE PROMPT : le prompt est probabiliste, ce refus ne doit pas
// dépendre d'un jour de fatigue du modèle (R7 — le prompt est le dernier levier). On
// RÉUTILISE `BIG4` et `_movPattern`, on ne recrée pas une 3ᵉ liste d'exercices (R2/R13).
function _supersetInterdit(name){
  if(!name) return false;
  if(typeof BIG4!=='undefined' && BIG4.indexOf(name)>=0) return true;
  try{ const p=(typeof _movPattern==='function')?_movPattern(name):null;
       return p==='squat'||p==='hip-hinge'; }catch(e){ return false; }
}

/* 🛡️ VALIDATION UNIQUE, DÉTERMINISTE, AVANT L'ACTIVATION D'UNE SÉANCE DE MILO (24/08/2026)
   PRIORITÉ 1 tranchée par Michel après le contre-audit du 24/08 : « une validation
   déterministe unique avant l'activation de la séance : blessures, exclusions, doublons ».

   ⛔⛔ POSÉE AU MÊME ENDROIT QUE LE CONTRÔLE D'INTENSITÉ (ft-v980), et pour la MÊME raison
   écrite juste en dessous, dans `_appliqueMiloSession` : c'est le SEUL point que les deux
   portes (`_startSessionFromMilo` — aucune séance en cours, le cas normal — et
   `_applyMiloSession` — une séance tourne déjà) traversent. La poser ailleurs la ferait
   manquer sur l'une des deux (R2 : un seul propriétaire par comportement — c'est exactement
   l'erreur que le contrôle d'intensité avait faite une première fois, le 23/08).

   ⚠️ ON SIGNALE, ON NE BLOQUE PAS (R24 — informer sans bloquer ; Constitution P13 — adapter,
   jamais interdire). La séance démarre normalement ; chaque avertissement reste attaché à
   l'exercice concerné, comme le fait déjà `intensiteWarn` — un toast seul aurait disparu
   avant la 1ʳᵉ série.

   ⛔ ET ELLE NE RÉINVENTE RIEN (R2/R13) : les trois catégories réutilisent chacune un
   mécanisme qui existe déjà ailleurs dans le dépôt pour un autre usage —
   · DOUBLONS   : comparaison directe des noms, rien d'externe ;
   · EXCLUSIONS : `S.exSwaps` + `_EX_SWAP_RAISONS` (log.js) — la case `durable` existe déjà,
     c'est la MÊME liste que `coach.js` filtre localement pour le contexte de Milo (`DUR`) ;
   · BLESSURES  : `_gardienZones()` + `_GARDIEN_CONSTRAINTS` (coach.js) — la mécanique qui
     construit déjà « dans sa séance du jour : … sollicite ton épaule » envoyée à Milo.
   ⚠️ Ces fonctions vivent dans `coach.js`, chargé APRÈS `log.js` dans `index.html` — un appel
   au chargement du script échouerait. Ici l'appel se fait au CLIC, bien après que tous les
   scripts sont chargés : `typeof X==='function'` protège seulement contre leur absence
   éventuelle, pas contre un ordre de chargement (même garde que partout ailleurs, R13). */
function _validationSeance(newExs, mode){
  const out={doublons:[], exclusions:[], blessures:[], charnieres:[]};
  try{
    // ── DOUBLONS : le même exercice cité deux fois dans ce que Milo propose ──
    // (mode 'add' : on compare AUSSI à ce qui tourne déjà, sinon on rate le cas le plus probable)
    const vus={};
    (newExs||[]).forEach(o=>{ const k=(o&&o.name||'').trim().toLowerCase(); if(k) vus[k]=(vus[k]||0)+1; });
    if(mode==='add' && S.wkt && Array.isArray(S.wkt.exs)){
      S.wkt.exs.forEach(e=>{ const k=(e&&e.name||'').trim().toLowerCase(); if(k) vus[k]=(vus[k]||0)+1; });
    }
    (newExs||[]).forEach(o=>{
      const k=(o&&o.name||'').trim().toLowerCase();
      if(k && vus[k]>1 && out.doublons.indexOf(o.name)<0) out.doublons.push(o.name);
    });

    // ── EXCLUSIONS DURABLES : un exercice déjà refusé pour une raison qui TIENT DANS LE TEMPS ──
    // ⚠️ Seules les raisons DURABLES comptent (« il me gêne », « trop long ») — pas « machine
    // prise » ni « envie de varier », sans quoi on avertirait pour un mardi où la salle était
    // pleine (même exclusion que le contexte de Milo, coach.js).
    const durables=(typeof _EX_SWAP_RAISONS!=='undefined')
      ? _EX_SWAP_RAISONS.filter(x=>x.durable).map(x=>x.r) : [];
    /* ⛔⛔ LE CONTRÔLE CHERCHAIT LE NOM EXACT — corrigé le 01/09/2026, et c'est le piège de
       ft-v1035 retrouvé ici. `sw[o.name]` est une correspondance de CHAÎNE : la moindre
       différence rate la règle, et l'app se tait exactement là où elle devait parler.
       Mesuré, avec un remplacement enregistré sur « Développé Couché » :
         « Développé Couché »     → 1 signalement ✅
         « Developpe Couche »     → 0  ❌   (les accents sautent souvent chez Milo)
         « développé couché »     → 0  ❌
         «   Développé Couché   » → 0  ❌   (copié-collé)
       ⭐ ON RÉUTILISE CE QUI EXISTE (R13) : `exNomCatalogue` résout les alias déclarés, `_normEx`
       enlève accents, casse et espaces. Les deux côtés passent par la MÊME clé — sinon on
       compare deux vocabulaires différents.
       ⚠️ Et la clé de stockage ne change pas : on normalise pour COMPARER, jamais pour écrire —
       ce que la personne a désigné reste écrit comme elle l'a désigné. */
    const sw=S.exSwaps||{};
    const _clefEx=n=>{
      const s=String(n||'').trim(); if(!s) return '';
      let base=s; try{ base=exNomCatalogue(s)||s; }catch(e){}
      try{ return _normEx(base); }catch(e){ return base.toLowerCase(); }
    };
    const swNorm={};
    Object.keys(sw).forEach(k=>{ const c=_clefEx(k); if(c && !swNorm[c]) swNorm[c]=sw[k]; });
    (newExs||[]).forEach(o=>{
      const info=swNorm[_clefEx(o&&o.name)];
      if(info && durables.indexOf(info.r)>=0) out.exclusions.push({nom:o.name, vers:info.to||''});
    });

    // ── BLESSURES : un exercice qui sollicite une zone ACTIVE ou douloureuse AUJOURD'HUI ──
    // ⚠️ Seul l'actif/aujourd'hui compte ici — une fragilité DURABLE mais calme reste couverte
    // par le Gardien de Milo dans la conversation ; la resignaler à chaque séance serait du
    // bruit qui finit par ne plus être lu (R19).
    if(typeof _gardienZones==='function' && typeof _GARDIEN_CONSTRAINTS!=='undefined' && typeof _gzNaz==='function'){
      const zones=_gardienZones();
      (newExs||[]).forEach(o=>{
        const nz=_gzNaz(o&&o.name);
        const touchees=[];
        _GARDIEN_CONSTRAINTS.forEach(c=>{
          if(!c.rx.test(nz)) return;
          c.zones.forEach(z=>{
            const info=zones[z];
            if(info && (info.active||info.today) && touchees.indexOf(z)<0) touchees.push(z);
          });
        });
        if(touchees.length){
          const lbl=(typeof _GARDIEN_ZLABEL!=='undefined')?_GARDIEN_ZLABEL:{};
          out.blessures.push({nom:o.name, zones:touchees.map(z=>lbl[z]||z)});
        }
      });
    }

    /* 🦴 DEUX MOUVEMENTS QUI CHARGENT LE BAS DU DOS DANS LA MÊME SÉANCE (ft-v1079)
       Michel : *« répare la séance bizarre de Milo — soulevé de terre, dos, puis soulevé de terre
       roumain »*. Milo proposait un **soulevé de terre** puis, après le dos, un **soulevé de terre
       roumain** : deux charnières de hanche lourdes, la seconde sur des lombaires déjà cuites.

       ⛔⛔ ET L'APP LE SAVAIT DÉJÀ — C'EST **R4** DANS SA FORME LA PLUS PURE. Mesuré avant d'écrire
       une ligne : `_movPattern()` rend **`hip-hinge`** pour les DEUX (elle sert au calcul des
       calories depuis toujours), et `_validationSeance` rendait pourtant **`doublons: []`**.
       *L'information existait, elle n'atteignait pas la validation* — qui ne comparait que des NOMS.

       ⛔⛔ MAIS « DEUX CHARNIÈRES » AURAIT CRIÉ AU LOUP. Mesuré sur le catalogue : **43 exercices**
       sont en `hip-hinge`, et la famille mélange le soulevé de terre avec le **Hip Thrust**, le
       **Pont Fessier** et les **Kickbacks**. Une séance fessiers parfaitement normale aurait été
       signalée — *et un avertissement qui se trompe souvent finit par ne plus être lu* (R19).

       ⭐⭐ LE DISCRIMINANT EST DANS LA DONNÉE, PAS DANS UNE LISTE ÉCRITE À LA MAIN (R13) : le muscle
       `lower-back` de `_mscScores`. Mesuré sur les 43 — **24 le chargent à 2** (toute la famille
       soulevé de terre, Good Morning, Rack Pull, Zercher, hyperextensions lestées) et **12 non**
       (Hip Thrust, Pont Fessier, Kickback, Cable Pull Through, Kettlebell Swing). *Une liste écrite
       de mémoire se périmerait au prochain exercice ajouté au catalogue ; celle-ci se recalcule.*

       ⛔ ON INFORME, ON NE BLOQUE PAS ET ON NE CORRIGE RIEN (R24/R29) : deux charnières lourdes
       peuvent être un choix — un soulevé de terre lourd puis un roumain léger en accessoire est un
       schéma classique. On NOMME le fait et l'autre exercice ; la personne tranche.
       ⛔ Et si c'est le MÊME nom deux fois, on se tait : `doublons` le dit déjà, mieux (R2). */
    if(typeof _movPattern==='function' && typeof _mscScores==='function'){
      const chargeLeDos=n=>{
        try{
          if(_movPattern(n)!=='hip-hinge') return false;
          // ↪️ F05 (24/10/2026) : `_mscScores` exprès — un avertissement de prudence ne s'éteint pas parce qu'un muscle n'a pas été coché
          const sc=(_mscScores([{name:n,sets:[{kg:60,reps:8,done:1}]}])||{}).sc||{};
          return (sc['lower-back']||0)>=2;
        }catch(e){ return false; }
      };
      /* ⚠️ Comme pour les doublons : en mode `add`, on compare AUSSI à ce qui tourne déjà —
         sinon on rate le cas le plus probable, l'ajout d'un roumain sur une séance en cours. */
      const enJeu=[];
      (newExs||[]).forEach(o=>{ const n=(o&&o.name||'').trim(); if(n) enJeu.push(n); });
      if(mode==='add' && S.wkt && Array.isArray(S.wkt.exs)){
        S.wkt.exs.forEach(e=>{ const n=(e&&e.name||'').trim(); if(n) enJeu.push(n); });
      }
      const lourds=[...new Set(enJeu.filter(chargeLeDos))];
      if(lourds.length>1){
        (newExs||[]).forEach(o=>{
          const n=(o&&o.name||'').trim();
          if(!n || lourds.indexOf(n)<0) return;
          const autres=lourds.filter(x=>x!==n);
          if(autres.length) out.charnieres.push({nom:n, avec:autres});
        });
      }
    }
  }catch(e){ console.warn('[FT validation séance]', e); }
  return out;
}

function _applyMiloSession(mode){
  const idx=_miloPendingIdx, btn=_miloPendingBtn;
  const data=(typeof _pendingMiloSessions!=='undefined')?_pendingMiloSessions[idx]:null;
  closeMiloSeance();
  if(!data){toast('Séance introuvable','error');return;}
  /* ── SUPERSETS DEMANDÉS PAR MILO — LE GROUPEMENT A DÉMÉNAGÉ (05/09/2026) ─────────────
     Il vivait ICI, c'est-à-dire sur UNE SEULE des deux portes. Il est maintenant dans
     `_appliqueMiloSession`, le seul point que les deux traversent — exactement la
     correction que le contrôle d'intensité (ft-v980) puis le cardio (ft-v995) ont déjà
     imposée, chacun après avoir été posé au même mauvais endroit. **Troisième fois.**
     ⛔ Ne pas le remettre ici : cette porte-ci n'est PAS le cas normal. */
  const newExs=(data.exs||[]).map(e=>{
    const _pa=_repriseMilo(e,data,mode);   // 18/11/2026 (lot S) : la même règle que l'autre porte, mais le CONTEXTE est celui de la séance EN COURS (jour de programme ou libre) — voir `_repriseMilo`
    /* ⛔ `_milo:true` MANQUAIT SUR CETTE PORTE (trouvé le 23/08 en branchant le contrôle
       d'intensité). `_startSessionFromMilo` le pose, `_applyMiloSession` ne le posait pas —
       donc une séance chargée en mode « remplacer » perdait son AUTEUR en route, et Milo
       reprochait ensuite à la personne des charges qu'il avait lui-même prescrites. C'est
       très exactement l'incident du 18/08, par une porte qu'on n'avait pas regardée.
       *Le même marqueur, deux portes, une seule équipée* — R8 encore. */
    const obj={name:e.name,note:e.note||'',_milo:true,sets:(e.sets||[]).map((s,i)=>{
      const pp=_pa[i];
      return {kg:(s.kg>0)?s.kg:(pp?pp.kg:null),   // sans source admissible : inconnue (`null`), jamais un zéro inventé (18/11/2026)
              reps:s.maxi?0:((s.reps>0)?s.reps:(pp?pp.reps:10)),
              maxi:!!s.maxi,type:s.type||'N',done:false,rm1:0,rest:_secRepos(s.rest),...((s.kg>0)?{}:_pdcRepris(pp))};   // D-164 : voir `_startSessionFromMilo`
    })};
    if(e.supersetGroup!=null) obj.supersetGroup=e.supersetGroup;   // l'étiquette voyage sur l'objet
    return obj;
  });
  _appliqueMiloSession(newExs, data, mode, btn);
}
/** L'écriture elle-même. `mode` : 'start' (aucune séance) · 'add' · 'replace'. */
/* 🏃 LE CARDIO DE MILO VA DANS LE BLOC CARDIO, PAS DANS LA LISTE DES EXERCICES (ft-v995).
   Michel, en salle le 24/08, capture à l'appui : « il me rajoute le vélo elliptique alors qu'on a
   un onglet exprès pour le cardio ». Sur sa séance : « Elliptique — 0/1 série », type É, note
   « 8 min léger » — posé comme un exercice de musculation, pendant que le bloc Cardio restait vide.
   ⭐⭐ SA RAISON, ET ELLE DÉCIDE DE TOUT : « si on fait une séance cardio toute seule, on veut
   qu'elle soit comptabilisée. Mais je ne veux pas que la course, le vélo elliptique ou peu importe
   arrive dans un exercice de musculation, ça n'a strictement rien à voir. » Le cardio a donc sa
   place dans l'app — dans SA fenêtre, celle de ft-v720, qui distingue AVANT et APRÈS.
   ⛔⛔ CE N'ÉTAIT PAS UN DÉFAUT DE JUGEMENT DE MILO : les deux bouts du chemin manquaient. Le
   prompt ne lui dit nulle part qu'un bloc cardio existe pour ce qu'il PROPOSE (il ne le lit que
   pour raconter le passé), et `_appliqueMiloSession` ne regardait jamais un champ cardio. Milo
   n'avait donc aucun moyen de faire autrement. Même forme que le pont blessure de ft-v982.
   ⭐ R13 — RIEN N'EST RÉINVENTÉ : `_exEquip()` range déjà elliptique, tapis, rameur, corde à
   sauter, air bike… dans un bac 'cardio' depuis ft-v712. On lui demande, on ne redevine pas.
   ⛔⛔ ET C'EST POSÉ ICI, dans `_appliqueMiloSession`, PARCE QUE C'EST LE SEUL POINT QUE LES DEUX
   PORTES TRAVERSENT — la correction que le témoin avait déjà imposée en ft-v980. Il y a deux
   chemins par lesquels une séance de Milo arrive : le bloc JSON (modèles capables) et le REPLI DE
   LECTURE DU TEXTE (modèles légers). *Corriger seulement le JSON n'aurait rien changé pour Eline* —
   c'est le biais R9 déjà vécu avec le bouton « Commencer cette séance », que Michel avait et sa
   fille jamais. Ici, on agit APRÈS les deux.
   ⚠️ AVANT **ET** APRÈS (précision de Michel le même soir) : « il peut y avoir une séance avec un
   cardio au tout début ET un cardio à la fin ». On tranche par POSITION — avant le 1ᵉʳ exercice de
   muscu → échauffement ; après le dernier → cardio de fin.
   ⛔ ET UN CARDIO AU MILIEU RESTE UN EXERCICE (R29) : on ne sait pas ce que la personne voulait, et
   deviner coûterait plus cher que ne rien faire. Idem sans durée lisible : jamais de durée inventée. */
const _CARDIO_TYPES=[[/elliptique|crosstrainer/,'elliptique'],[/tapis|course|courir|running|marche/,'tapis'],
  [/velo|bike|cycl|assault|air ?bike/,'velo'],[/rameur|rowerg|ergometre/,'rameur'],
  [/corde a sauter|saut a la corde|sauts a la corde/,'corde']];
function _cardioDepuisEx(o){
  // Ce qu'on sait lire : le TYPE (nom), la DURÉE et l'INTENSITÉ (note ou nom). Rien d'autre.
  const nom=(typeof _naz==='function')?_naz(o.name||''):String(o.name||'').toLowerCase();
  /* ⛔⛔ LA NOTE DOIT ÊTRE DÉSACCENTUÉE COMME LE NOM — mesuré, pas supposé. `_naz()` retire les
     accents du NOM, mais une note passée seulement en minuscules garde les siens : « 8 min léger »
     ne matchait donc PAS le motif `leger`, et l'intensité retombait sur « modéré » par défaut.
     ⚠️ Et ce n'est pas cosmétique : léger = 4,0 MET, modéré = 6,0 → **50 % d'écart sur les
     calories** de ce cardio. *Même famille que l'apostrophe courbe du banc d'essai : un caractère
     non normalisé rend un motif aveugle sans que rien ne le signale.* */
  const _sansAccent=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const txt=nom+' '+_sansAccent(o.note);
  const m=txt.match(/(\d{1,3})\s*(?:min|minutes?|')/);
  if(!m)return null;                                   // ⛔ pas de durée lisible → on ne devine pas
  const duration=+m[1];
  if(!(duration>0&&duration<=180))return null;         // hors bornes : ce n'est pas une durée
  /* ⛔⛔ LE TYPE SE CHERCHE D'ABORD DANS LE NOM, PUIS DANS LA NOTE (06/09/2026, ft-v1147).
     Il ne regardait QUE le nom. Or quand Milo suit son prompt à la lettre — l'exemple qu'on lui
     donne est *« Échauffement : 8 min d'elliptique en intensité légère »* — la MACHINE est dans
     la NOTE, et le type retombait sur « autre ». ⚠️ Ce n'est pas cosmétique : le type choisit le
     MET, donc les calories.
     ⛔ ET L'ORDRE EST UNE GARANTIE, PAS UN DÉTAIL : le nom reste PRIORITAIRE parce qu'il est la
     source sûre. Chercher dans « nom + note » d'un seul bloc ferait gagner le premier motif de la
     table, pas le plus juste — un « Rameur » dont la note dit « comme sur le tapis » deviendrait
     un tapis (`tapis` passe avant `rameur` dans `_CARDIO_TYPES`). *C'est « le premier match
     gagnant » de `BUGS.md`, retourné à notre avantage : on interroge la source fiable d'abord.* */
  let type='autre';
  for(const [re,t] of _CARDIO_TYPES){ if(re.test(nom)){ type=t; break; } }
  if(type==='autre') for(const [re,t] of _CARDIO_TYPES){ if(re.test(txt)){ type=t; break; } }
  const intensity=/intense|fort|rapide|hiit|sprint/.test(txt)?'intense'
                 :/leger|legere|tranquille|doux|facile|echauffement/.test(txt)?'leger':'modere';
  return {type,intensity,duration};
}
/* 🔥 QUAND LE NOM EST UN EMPLACEMENT, PAS UNE MACHINE (06/09/2026, ft-v1147)
   ═══════════════════════════════════════════════════════════════════════════════════════════
   Michel, capture à l'appui : *« Milo me propose un échauffement en début de séance, ça ne va
   pas du tout, pourquoi ça arrive »*. Sur son écran : un exercice **« Échauffement »**, 0/1
   série, 8 reps, note *« 8 min d'elliptique en intensité légère »* — pendant que le bloc Cardio
   juste au-dessus reste vide.

   ⛔⛔ MILO N'A RIEN FAIT DE MAL, ET C'EST TOUT LE SUJET. Son prompt lui dit *« ⛔ NE METS JAMAIS
   le cardio dans la liste des exercices »*… et lui donne pour exemple, mot pour mot :
   *« Échauffement : 8 min d'elliptique en intensité légère »*. **Il a obéi à la lettre.**
   👉 ***Le prompt met la machine dans la NOTE, le lecteur la cherchait dans le NOM.*** Les deux
   bouts de la chaîne ne parlaient pas du même endroit — la forme exacte de ft-v995, dont le
   correctif n'avait bouché qu'un côté.

   ⭐ MESURÉ, PAS LU : `_exEquip('Elliptique')` → `cardio` ✅ · `_exEquip('Échauffement')` →
   **`autre`** ❌. Et `_cardioDepuisEx` SAIT parfaitement lire cette ligne (il rend 8 min, léger) —
   **il n'était simplement jamais appelé**, le filtre l'ayant écarté d'entrée.

   ⛔⛔ LE GARDE SUR LA CHARGE EST CE QUI REND L'ÉLARGISSEMENT SÛR — sans lui, ce correctif
   SUPPRIMERAIT de vrais exercices. La ligne de PALIERS d'échauffement porte **le même nom** et un
   « repos 2 min » parfaitement lisible : « Échauffement : 40×5 → 55×3 → 70×2 — repos 2 min ».
   Sans garde, la montée en charge d'un squat partirait au bloc cardio et **disparaîtrait de la
   séance**. 👉 ***Retirer un exercice réel coûte infiniment plus cher que laisser un échauffement
   dans la liste*** (**R29**) : une entrée dont une série porte des kg n'est JAMAIS du cardio.

   ⚠️ LIMITE ÉCRITE PLUTÔT QUE DÉCOUVERTE : un « Échauffement épaules — 5 min » sans charge part
   lui aussi dans le bloc, avec le type « autre ». C'est assumé — c'est bien un échauffement sans
   charge, sa place est là, et l'erreur de calories est petite et dans le bon sens. */
const _RE_CRENEAU_CARDIO=/^(echauffement|echauffements|warm ?-? ?up|cardio|conditionnement|retour au calme|cool ?-? ?down|recuperation active|activation|mobilite|preparation)\b/;
/* ⛔⛔ ON NE DÉPEND PLUS DU NOM — ET C'EST TOUT L'OBJET DE ft-v1150 (06/09/2026).
   Michel, une heure après le correctif précédent : *« non mais pourquoi l'échauffement apparaît
   dans la séance, j'ai créé exprès le cardio avant et après, ça ne doit pas se reproduire »*.
   ⭐⭐ IL A RAISON, ET C'EST MESURÉ : ft-v1147 reconnaissait un cardio par une **liste de noms**,
   et une liste de noms a toujours des trous. Sur **20 formulations plausibles de Milo, 6 passaient
   encore** — `Warm-up` (le tiret !), `Mobilité`, `Activation`, `Préparation articulaire`,
   `Fin de séance`, et **`Vélo`**.
   👉 LA MACHINE EST LE SIGNAL FIABLE, PAS LE NOM DE L'EMPLACEMENT. Milo peut appeler son créneau
   comme il veut ; s'il écrit « 8 min d'elliptique », c'est du cardio, quel que soit le titre.
   ⛔ MAIS ÇA NE PEUT PAS ÊTRE UN BLANC-SEING — trois gardes, et chacun protège un vrai cas :
     ① aucune CHARGE (le garde de ft-v1147 : la ligne de paliers porte le même nom) ;
     ② une DURÉE réellement lisible (on n'invente jamais un nombre de minutes) ;
     ③ ⭐ et le nom NE DOIT PAS ÊTRE UN EXERCICE DU CATALOGUE — sans lui, un « Gainage » noté
        « 3 min, juste après le tapis » partirait au bloc cardio et **disparaîtrait de la séance**.
        *Un exercice que le catalogue connaît est un exercice, point.* */
function _nomEstUnExerciceConnu(nom){
  try{
    if(typeof _matchExercise!=='function')return false;   // pas de catalogue → on ne bloque pas
    const r=_matchExercise(nom);
    // ⛔ On n'accepte que la reconnaissance CERTAINE (`exact`) : un rapprochement « à peu près »
    //    ferait refuser des créneaux légitimes au premier nom qui ressemble vaguement.
    return !!(r && r.match && /^exact/.test(String(r.via||'')));
  }catch(e){ return false; }
}
/* ⛔ LE NOM DE BASE D'UNE LIGNE D'ÉCHAUFFEMENT (« Squat », « Bench Press », « Pull-up »), reconnu par la table d'ÉQUIVALENCES ou un synonyme anglais du catalogue, est un exercice de musculation — pas « exact », mais CERTAIN
   (nuit du 15 au 16/11 ; mesuré : « Warm-up - Squat » sans charge lisible et « 10 min tranquille » en note devenait du cardio et ses séries disparaissaient). Utilisé UNIQUEMENT pour le nom de base (le marqueur retiré) : le
   garde général `_nomEstUnExerciceConnu`, lui, reste strict (« exact ») pour ne pas refuser un créneau cardio légitime au premier nom qui ressemble vaguement. */
function _nomBaseEquivalentConnu(nom){
  try{
    if(typeof _matchExercise!=='function')return false;
    const r=_matchExercise(nom);
    return !!(r&&r.match&&/^(synonyme|équivalence)/.test(String(r.via||'')));
  }catch(e){ return false; }
}
/* ⚖️ D-167 (mission corrective du 16/11/2026, sonde E01) — UN ÉCHAUFFEMENT D'UN MOUVEMENT INCONNU N'EST JAMAIS CLASSÉ « CARDIO » SANS CONFIRMATION.
   ⛔⛔ LE DÉFAUT MESURÉ : « Échauffement - Zeta fictif », une série de type W sans charge et « 10 min tranquille » en note, devenait du CARDIO — sa série disparaissait de l'exercice (retirer un exercice réel coûte infiniment plus cher que le laisser, R29).
   Le nom n'était pas au catalogue (rien de plus qu'un exercice perso à créer) : le garde « nom de base connu » (1bis) ne le protégeait pas, la durée de la note faisait le reste.
   ⭐ LA RÈGLE (propriétaire unique, R2) : une ligne qui nomme un MOUVEMENT derrière un marqueur d'échauffement (« Échauffement - X », « X (ECH) », « X - échauffement »), sans charge, avec une durée lisible, dont le nom de base n'est NI un exercice connu, NI une machine de cardio,
   NI un libellé d'emplacement (« général », « mobilité »…), NI une durée → on ne sait pas si c'est du cardio : elle RESTE un exercice (ses séries intactes) et l'aperçu d'import DEMANDE (`_cardioPropose`, « Mettre dans le cardio » / « Garder comme exercice »).
   Seul un oui explicite (`_cardioOk`, transitoire : jamais enregistré) la range au cardio. ⛔ Aucun nom d'exercice codé en dur : des motifs de MACHINES de cardio et de libellés d'emplacement (déjà là), jamais une liste de mouvements.
   Un échauffement dont le nom est un simple créneau (« Échauffement », « Échauffement - 5 min », « Warm-up - vélo ») garde son comportement d'avant (E04). */
function _creneauAConfirmer(o){
  try{
    if(!o||!o.name)return false;
    const b=(typeof _nomSansEch==='function')?(_nomSansEch(o.name)||_echNomTete(o.name)||_echNomQueue(o.name)):null;
    if(!b)return false;                                                                    // pas de mouvement nommé derrière un marqueur : rien à demander (une charge, un mouvement CONNU : les gardes ① et 1bis de `_estCreneauCardio`, appliqués par `brut` ci-dessous)
    const nb=(typeof _naz==='function')?_naz(b):String(b).toLowerCase();
    if(_RE_CRENEAU_CARDIO.test(nb)||_CARDIO_TYPES.some(([re])=>re.test(nb))||/\d\s*(?:min|minutes?|')/.test(nb))return false;   // un libellé d'emplacement, une machine, une durée : pas un mouvement nommé
    if(typeof _exEquip==='function'&&_exEquip(b)==='cardio')return false;
    return _estCreneauCardio(o,true);                                                       // et c'est bien ce que l'ancienne décision aurait rangé au cardio (durée lisible, créneau) : sinon il n'y a rien à demander
  }catch(e){ return false; }
}
function _estCreneauCardio(o,brut){
  try{
    if(!o||!o.name)return false;
    if(!brut&&o._cardioOk!==true&&_creneauAConfirmer(o))return false;   // D-167 : pas de cardio sans confirmation explicite — la ligne reste un exercice, séries intactes (`brut` : la décision d'AVANT, pour savoir s'il y a quelque chose à demander)
    const nom=(typeof _naz==='function')?_naz(o.name):String(o.name).toLowerCase();
    // ⛔ GARDE ① — une charge au bout d'une série = de la musculation, jamais du cardio.
    const sets=Array.isArray(o.sets)?o.sets:[];
    /* ⛔ ET UNE BARRE « À VIDE » EST UNE CHARGE (nuit du 15 au 16/11, D4) : depuis qu'une charge non lue vaut 0, ce garde ne voyait plus « Barre / 40 / 60 » ni la barre seule — l'échauffement « Warm-up - Squat — 10 min tranquille »
       (barre à vide, durée dans la note) partait au bloc cardio et SES SÉRIES DISPARAISSAIENT du programme (mesuré par l'étude des échauffements : « retirer un exercice réel coûte infiniment plus cher… », R29). */
    if(sets.some(s=>s&&(s.vide||parseFloat(String(s.kg).replace(',','.'))>0)))return false;
    /* ⛔ GARDE ①bis — IMPORT PDF, mission du 15/11/2026 : « Développé Couché - échauffement » est l'échauffement D'UN EXERCICE DE MUSCULATION, jamais un créneau de cardio.
       Sans charge lisible (un tableau de charges incomplet laisse désormais les charges « non renseignées » au lieu de les inventer), la durée de la note (« 2-3 min sur 95 kg »)
       suffisait à faire passer la ligne pour « vélo léger 3 min » : l'échauffement sortait de la liste des exercices. Le nom de BASE (le marqueur d'échauffement retiré) est un exercice
       CONNU → c'est de la musculation. */
    try{
      const _b=(typeof _nomSansEch==='function')?(_nomSansEch(o.name)||_echNomTete(o.name)||_echNomQueue(o.name)):null;
      if(_b&&(_nomEstUnExerciceConnu(_b)||_nomBaseEquivalentConnu(_b)))return false;
    }catch(e){}
    // ⛔ GARDE ② — une durée réellement lisible (`_cardioDepuisEx` n'invente jamais un chiffre).
    const c=_cardioDepuisEx(o);
    if(!c)return false;
    // ⭐ VOIE 1 : le nom EST un libellé d'emplacement (« Échauffement », « Cardio », « Mobilité »…).
    if(_RE_CRENEAU_CARDIO.test(nom))return !_nomEstUnExerciceConnu(o.name);
    /* ⭐⭐ VOIE 2, CELLE QUI FERME LES TROUS : quel que soit le titre, une MACHINE cardio est
       nommée (dans le nom ou la note) et le nom n'est pas un exercice du catalogue. C'est ce qui
       attrape « Fin de séance — 10 min d'elliptique » sans qu'on ait à deviner le mot « fin ». */
    if(c.type!=='autre')return !_nomEstUnExerciceConnu(o.name);
    return false;
  }catch(e){ return false; }
}
function _extraireCardioMilo(newExs){
  const exs=Array.isArray(newExs)?newExs.slice():[];
  const out={exs:exs,avant:null,apres:null,restes:[]};
  if(!exs.length||typeof _exEquip!=='function')return out;
  /* ⚠️ DEUX FAÇONS D'ÊTRE UN CARDIO, et il fallait les deux : la machine est NOMMÉE
     (« Elliptique » — le chemin de ft-v995), ou le nom est un EMPLACEMENT et la machine vit
     dans la note (« Échauffement » — le cas de Michel, ci-dessus). */
  const estCardio=o=>{ try{
    return _exEquip(o&&o.name)==='cardio' || _estCreneauCardio(o);
  }catch(e){ return false; } };
  // Les BORNES de la partie musculation — c'est elles qui disent « avant » et « après ».
  let premierMuscu=-1, dernierMuscu=-1;
  exs.forEach((o,i)=>{ if(!estCardio(o)){ if(premierMuscu<0)premierMuscu=i; dernierMuscu=i; } });
  const garde=[];
  exs.forEach((o,i)=>{
    if(!estCardio(o)){ garde.push(o); return; }
    // ⚠️ Sans AUCUNE muscu, la séance est un cardio seul : tout part dans l'échauffement, et
    // c'est exactement le cas que Michel veut voir comptabilisé (« une séance cardio toute seule »).
    const avant = (premierMuscu<0) || (i<premierMuscu);
    const apres = (premierMuscu>=0) && (i>dernierMuscu);
    const c=_cardioDepuisEx(o);
    if(!c||(!avant&&!apres)){ garde.push(o); out.restes.push(o.name); return; }  // milieu, ou durée illisible
    if(avant&&!out.avant) out.avant=c;
    else if(apres&&!out.apres) out.apres=c;
    else { garde.push(o); out.restes.push(o.name); return; }   // 2ᵉ cardio du même côté : une seule place
  });
  out.exs=garde;
  return out;
}
function _appliqueMiloSession(newExs, data, mode, btn){
  /* ── 🔗 LES SUPERSETS DE MILO — POSÉS ICI, ET C'EST LA TROISIÈME FOIS QU'ON APPREND ÇA ──
     (05/09/2026) Le groupement vivait dans `_applyMiloSession`, c'est-à-dire sur la porte
     « une séance tourne déjà ». `_startSessionFromMilo` — **le cas normal**, aucune séance en
     cours — ne le faisait pas. ⭐⭐ Ce fichier porte DÉJÀ cette leçon deux fois, écrite en
     toutes lettres : le contrôle d'intensité (ft-v980) et le cardio (ft-v995) ont tous deux
     été posés sur cette même mauvaise porte, puis déplacés ICI parce que
     ***`_appliqueMiloSession` est le SEUL point que les deux portes traversent*** (R2).
     Le superset y avait échappé. *Une leçon écrite à côté du code qui la viole ne protège rien.*

     ⛔⛔ ET IL Y AVAIT UNE SECONDE COUCHE, mesurée le 05/09 : `_normalizeMiloSession` — seul
     écrivain de `_pendingMiloSessions` en production — ne recopiait pas `supersetGroup`. Donc
     même la porte qui savait le lire ne le recevait JAMAIS. **Le correctif du 12/08 n'a donc
     jamais fonctionné en production**, et le témoin du banc était vert parce qu'il écrivait à
     la main dans `_pendingMiloSessions` une forme que la production ne produit pas (§36).

     ⚠️ POSÉ AVANT L'EXTRACTION DU CARDIO, exprès : le délieur d'orphelins doit voir la liste
     ENTIÈRE. Un cardio retiré entre deux membres d'un même groupe ne change rien ici, mais
     si un jour il en retirait un, le survivant doit être délié — ce que la suite fait. */
  {
    const gMap={}, gSeed=Date.now(), bloque=[];
    (newExs||[]).forEach(o=>{
      const lbl=o&&o.supersetGroup;
      if(o) delete o.supersetGroup;                    // champ de transport, il ne va pas dans S.wkt
      if(!o||lbl==null||String(lbl).trim()==='') return;
      // ⛔ Refus dur sur les mouvements lourds : le superset fait gagner du TEMPS, pas du
      //    muscle, au prix de la performance du 2ᵉ exercice (méta-analyses, 12/08).
      if(typeof _supersetInterdit==='function'&&_supersetInterdit(o.name)){ bloque.push(o.name); return; }
      const k=String(lbl).trim();
      if(!gMap[k]) gMap[k]='ss'+gSeed+'_'+k;           // "A" → identifiant unique : deux séances
      o.group=gMap[k]; o.groupType='super';            // chargées à la suite ne se confondent pas
    });
    // ⚠️ UN GROUPE ORPHELIN N'EST PAS UN SUPERSET. Si le garde-fou (ou Milo) laisse un seul
    // exercice portant une étiquette, l'écran afficherait un « superset » d'un seul membre —
    // un bloc qui promet un enchaînement qui n'existe pas. On délie ce qui reste seul.
    const compte={};
    (newExs||[]).forEach(o=>{ if(o&&o.group) compte[o.group]=(compte[o.group]||0)+1; });
    (newExs||[]).forEach(o=>{ if(o&&o.group&&compte[o.group]<2){ delete o.group; delete o.groupType; } });
    // On le DIT, on ne le fait pas en douce (R24 : la personne doit comprendre ce qu'elle voit)
    if(bloque.length&&typeof toast==='function')
      toast('Superset retiré sur '+bloque.join(', ')+' — pas sur les mouvements lourds','info');
  }
  /* 🏃 LE CARDIO SORT DE LA LISTE AVANT TOUT LE RESTE (ft-v995) — avant le contrôle d'intensité
     et avant la validation, qui n'ont aucun sens sur un elliptique (il n'a ni charge ni 1RM). */
  {
    var cd=_extraireCardioMilo(newExs);
    if(cd.avant||cd.apres) newExs=cd.exs;
    /* 🏁 ft-v1152 — LE CHAMP DÉCLARÉ, s'il existe. ⛔ On le lit ICI mais on l'ÉCRIT plus bas,
       au même endroit que la devinette : en mode « start », `S.wkt` est reconstruit à neuf
       entre les deux et écraserait tout (la mesure de ft-v995, à ne pas repayer).
       ⛔ Et on revalide, même si `_normalizeMiloSession` l'a déjà fait : cette fonction est le
       point de passage des trois voies, elle ne suppose pas d'où vient son `data`. */
    var cdecl=(typeof _cardioDeclare==='function')?_cardioDeclare(data):null;
    /* ⚠️ ET CE QU'ON N'A PAS SU PLACER SE VOIT, il ne se perd pas en silence : un cardio au
       milieu de la séance, sans durée lisible, ou un 2ᵉ du même côté (le bloc n'a qu'UNE place
       par moment) reste un exercice — et on le dit, plutôt que de le déplacer au hasard (R29). */
    if(cd.restes.length&&typeof toast==='function')
      toast('🏃 '+cd.restes[0]+' est resté dans les exercices (place du bloc déjà prise, ou durée non précisée)','info');
  }

  /* ⚡ LE CONTRÔLE D'INTENSITÉ (ft-v980) — il se déclenche À LA PROPOSITION, c'est tout son
     intérêt. Milo sait faire ce calcul (il l'a fait dès que Michel a demandé) ; ce qu'il ne
     fait pas, c'est le faire de lui-même. Le code, lui, le fait à chaque fois.

     ⛔⛔ ET IL EST POSÉ **ICI**, PAS PLUS HAUT — un témoin me l'a fait corriger, et c'est
     exactement l'erreur de la semaine reproduite une 4ᵉ fois. Il y a **DEUX** portes vers une
     séance de Milo : `_startSessionFromMilo` (aucune séance en cours — **le cas normal**, celui
     de Michel) et `_applyMiloSession` (une séance tourne déjà, on a demandé remplacer/ajouter).
     Je l'avais mis sur la seconde seulement : le contrôle n'aurait jamais tourné dans le cas
     le plus fréquent. **`_appliqueMiloSession` est le seul point que les deux traversent** —
     donc le seul endroit juste (R2 : un propriétaire par comportement).

     ⛔ ON N'A RIEN CHANGÉ DANS `newExs` : les charges de Milo partent INTACTES. On ATTACHE un
     avertissement, la personne décide (R29). Michel voulait ses 95 kg — il les a eus. */
  /* 🛡️ ft-v1153 — LES AVERTISSEMENTS VIVENT DANS LEUR PROPRE FONCTION, parce que les
     PROGRAMMES en ont besoin aussi (définition juste sous cette fonction).
     ⚠️ UN SEUL toast, pas deux : `toast()` REMPLACE — les deux appels d'avant s'effaçaient l'un
     l'autre dès qu'ils tombaient ensemble. Rendre des messages répare ça au passage. */
  const _msgs=_avertissementsSeance(newExs, mode);
  if(_msgs.length&&typeof toast==='function') toast(_msgs.join(' · '),'info');
  if(mode==='add'){
    S.wkt.exs=S.wkt.exs.concat(newExs);
  }else if(mode==='replace'){
    // ⚠️ On remplace les EXERCICES, pas la séance : le chrono, l'heure de début et le cardio
    // déjà noté sont conservés. Quelqu'un qui échange un exercice au bout de 40 minutes ne
    // recommence pas sa séance à zéro.
    S.wkt.exs=newExs;
    if(data.label)S.wkt.progLabel=data.label;
    _expandedEx=0;
  }else{
    // ⏱️ pas de startTs : le chrono démarrera à la 1ʳᵉ série validée (règle du 14/08).
    S.wkt={date:today(),progLabel:data.label||'Séance de Milo',exs:newExs,startHour:new Date().getHours()};
    _expandedEx=0;
  }
  /* 🏃 ⛔⛔ LE CARDIO S'ÉCRIT **ICI**, PAS PLUS HAUT — et c'est la mesure qui l'a dit, pas ma
     relecture. Posé avant, il était perdu : en mode « start », `S.wkt` est RECONSTRUIT À NEUF
     quelques lignes au-dessus (`S.wkt={date,progLabel,exs,startHour}`), ce qui écrase tout ce
     qu'on y avait mis. Le cardio sortait donc bien de la liste des exercices… et n'arrivait
     nulle part. *C'est R4 dans sa forme la plus bête : l'information était calculée et
     n'atteignait pas la donnée.* Mesuré sur la capture de Michel : exercices ["Hip Thrust
     Barre"] (correct) mais cardioAvant `null`. */
  /* 🏁 ft-v1152 — LE DÉCLARÉ GAGNE, LA DEVINETTE RESTE EN REPLI, moment par moment. Les deux ne
     se contredisent pas quand les deux existent : le cervelet a déclaré son cardio ET l'a aussi
     laissé dans `exs`, donc la devinette l'a sorti de la liste (ce qu'on veut) et la valeur
     déclarée remplit le bloc (ce qu'on veut aussi). */
  const _cAv=(cdecl&&cdecl.avant)||(cd&&cd.avant)||null;
  const _cAp=(cdecl&&cdecl.apres)||(cd&&cd.apres)||null;
  if(_cAv||_cAp){
    /* ⛔ ON N'ÉCRASE JAMAIS UN CARDIO DÉJÀ NOTÉ par la personne : en mode « replace », le
       commentaire d'origine le dit — quelqu'un qui échange un exercice au bout de 40 minutes
       ne perd pas le vélo qu'il a vraiment fait. */
    if(_cAv&&!(S.wkt.cardioAvant&&+S.wkt.cardioAvant.duration)) S.wkt.cardioAvant=_cAv;
    if(_cAp&&!(S.wkt.cardio&&+S.wkt.cardio.duration))           S.wkt.cardio=_cAp;
    const _n=(_cAv?1:0)+(_cAp?1:0);
    if(typeof toast==='function')
      toast('🏃 '+(_n>1?'Cardio placé avant et après la séance':'Cardio placé dans son bloc')+' — pas dans les exercices','info');
  }
  persist();
  if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  if(btn){btn.textContent=(mode==='replace')?'✅ Séance remplacée':'✅ Ajouté à ta séance';btn.disabled=true;btn.style.opacity='.7';}
  goScreen('log',document.getElementById('nb-log'));
  if(typeof renderLog==='function')renderLog();else if(typeof renderExBlocks==='function')renderExBlocks();
  const n=newExs.length;
  toast(mode==='add'?(n+' exercice'+(n>1?'s':'')+' ajouté'+(n>1?'s':'')+' 💪')
       :mode==='replace'?'Séance remplacée — c\'est reparti ! 💪'
       :'Séance prête — c\'est parti ! 💪','success');
}


/* ═══ 🛡️ LES AVERTISSEMENTS DE SÉANCE — UNE SEULE FONCTION, DEUX APPELANTS (06/09/2026, ft-v1153)
   ═══════════════════════════════════════════════════════════════════════════════════════════
   Michel, en annonçant qu'il allait charger un programme : *« je n'ai jamais testé cet angle »*.
   ⛔⛔ **MESURÉ, ET LE TROU EST RÉEL** : `_loadProgDayVraiment` et `_loadProgVraiment` construisent
   `S.wkt` **en direct** — ils ne traversent **JAMAIS** `_appliqueMiloSession`. Donc un jour de
   programme n'avait ni **alerte blessure**, ni exercice écarté, ni doublon, ni charnière, ni
   contrôle d'intensité, ni « aucun repère » (ft-v980/989/1035/1079).

   ⭐⭐ ET C'EST `BUGS.md` FAMILLE 15 — *la règle juste, définie trop étroit*. Le commentaire de
   `_appliqueMiloSession` dit en toutes lettres *« le SEUL point que les DEUX portes traversent »*.
   C'est **vrai**… et **les deux portes sont celles de MILO**. Le programme est une **TROISIÈME
   porte** que personne n'a comptée. *Une phrase exacte peut cacher un trou : elle décrit bien son
   périmètre, elle ne dit pas que ce périmètre est le bon.*

   ⛔⛔ ON EXTRAIT, ON NE COPIE PAS (R2). Recopier ces trente lignes dans les deux chargeurs aurait
   « marché » ce soir et divergé dans trois semaines — *c'est exactement le mécanisme qui fabrique
   cette famille de bugs.* Un propriétaire, deux appelants.

   ⛔ DÉCISION DE MICHEL, ÉCRITE POUR NE PAS LA ROUVRIR (R30) : **les avertissements SEULEMENT.**
   Le cardio ne sort **PAS** de la liste sur un programme. *Chez Milo on corrige une machine qui a
   mal rangé ; dans un programme, la personne a écrit sa propre liste* — et déplacer ce qu'elle a
   écrit coûte plus cher que de l'y laisser (**R29**).

   ⚠️⚠️ ET ELLE REND UNE LISTE DE MESSAGES, PAS UN TOAST — correction mesurée, pas choix de style.
   `toast()` **REMPLACE** (un seul élément, `textContent`, `clearTimeout`) : deux appels d'affilée
   et le second **efface** le premier. 👉 ***Le toast d'intensité était donc déjà avalé par celui de
   la validation chaque fois que les deux tombaient ensemble.*** En rendant les messages, l'appelant
   en fait **UN** seul — ce qui répare le chemin de Milo au passage — et un programme peut l'afficher
   **APRÈS** son « chargé ! 💪 » au lieu d'être effacé par lui. */
function _avertissementsSeance(newExs, mode){
  const msgs=[];
  const alertes=[];
  (newExs||[]).forEach(o=>{
    const d=(typeof _intensiteDefauts==='function')?_intensiteDefauts(o.name,o.sets):[];
    if(d.length){ o.intensiteWarn=d; alertes.push(o.name); }
    /* 📍 ft-v1035 : et là où le contrôle d'intensité SE TAIT faute de repère, on dit qu'il n'y
       en a pas. Les deux ne se recouvrent jamais — `_repereDefauts` rend `[]` dès qu'un record
       ou un historique existe, `_intensiteDefauts` rend `[]` quand il n'y en a aucun.
       ⛔ Le message part dans `seanceWarn` et non `intensiteWarn` : il porte son propre 📍, et
       `intensiteWarn` est préfixé d'un ⚡ par `_intensiteBandeau`. Un seul propriétaire par
       forme d'affichage (R2). ⛔ Et on AJOUTE, on n'écrase pas : `_validationSeance` remplit ce
       même champ juste en dessous. */
    const r=(typeof _repereDefauts==='function')?_repereDefauts(o.name,o.sets):[];
    if(r.length) o.seanceWarn=(o.seanceWarn||[]).concat(r);
  });
  /* ⚠️ ON PRÉVIENT, ON NE BLOQUE PAS (R24 : informer sans bloquer). La séance démarre
     normalement ; l'avertissement reste attaché à l'exercice, donc lisible AU MOMENT de le
     faire — un toast seul aurait disparu avant la première série. */
  if(alertes.length)
    msgs.push('⚡ Charge élevée sur '+alertes[0]+(alertes.length>1?' (+'+(alertes.length-1)+')':'')+' — détail dans la séance');

  // 🛡️ LA VALIDATION UNIQUE (ft-v989) — même point, même philosophie que ci-dessus.
  const verdict=(typeof _validationSeance==='function')?_validationSeance(newExs,mode):{doublons:[],exclusions:[],blessures:[],charnieres:[]};
  (newExs||[]).forEach(o=>{
    const w=[];
    const excl=verdict.exclusions.find(x=>x.nom===o.name);
    if(excl) w.push('🚫 Tu avais écarté cet exercice'+(excl.vers?' — tu lui préfères « '+excl.vers+' »':'')+'.');
    const bl=verdict.blessures.find(x=>x.nom===o.name);
    if(bl) w.push('🛡️ Sollicite '+bl.zones.join(', ')+' — une zone que tu protèges en ce moment.');
    if(verdict.doublons.indexOf(o.name)>=0) w.push('🔁 Déjà présent ailleurs dans cette séance.');
    /* 🦴 ft-v1079 — on nomme l'AUTRE exercice : sans lui la phrase serait vraie et inutilisable. */
    const ch=(verdict.charnieres||[]).find(x=>x.nom===o.name);
    if(ch) w.push('🦴 Charge le bas du dos, comme « '+ch.avec.join(' » et « ')+' » dans cette séance.');
    /* ⚠️ ON CONCATÈNE, ON N'AFFECTE PAS (ft-v1035) — c'était `o.seanceWarn=w`, une affectation.
       Tant que ce bloc était le seul à écrire ici, c'était sans conséquence ; depuis que
       `_repereDefauts` y met sa ligne juste au-dessus, une affectation l'EFFACERAIT en silence.
       *Un champ partagé se remplit par ajout, jamais par remplacement* (R2). */
    if(w.length) o.seanceWarn=(o.seanceWarn||[]).concat(w);
  });
  const nAlerte=verdict.doublons.length+verdict.exclusions.length+verdict.blessures.length+(verdict.charnieres||[]).length;
  if(nAlerte)
    msgs.push('🛡️ '+nAlerte+' point'+(nAlerte>1?'s':'')+' à vérifier — détail sur l\'exercice concerné');
  return msgs;
}
function loadProgDay(progIdx,dayIdx){
  const prog=(S.programmes||[])[progIdx];
  if(!prog||!prog.days||!prog.days[dayIdx])return;
  /* ⛔ LA JUMELLE (R8) : un programme à plusieurs jours passe par ICI, pas par `loadProg`.
     Le même remplacement, donc la même question — et le même propriétaire (R2). */
  if(_travailAPerdre()){
    const _d=prog.days[dayIdx];
    return _confirmerRemplacementSeance('« '+(_d.label||('Jour '+(dayIdx+1)))+' »',
      ()=>_loadProgDayVraiment(progIdx,dayIdx));
  }
  return _loadProgDayVraiment(progIdx,dayIdx);
}
/* 🎯 UN PROGRAMME IMPORTÉ, À SON PREMIER USAGE, SE JOUE COMME LE DOCUMENT L'ÉCRIT — IMPORT PDF, mission du 15/11/2026, correction B.
   ⛔⛔ LE DÉFAUT MESURÉ SUR LA RECETTE iPHONE DE MICHEL. À l'ouverture d'une séance, la dernière séance de CHAQUE exercice (`getPrev(nom)`, tous programmes confondus) REMPLAÇAIT
   la charge ET les répétitions du programme (exemples INVENTÉS, de la même forme que ceux de la recette) : un développé couché prescrit « 100×2 puis 90×3 · 90×3 » s'ouvrait en « 90×2 » × 3 ; un squat prescrit « 120×3, 110×3, 110×3 »
   s'ouvrait en « 80 · 95 · 105 ×3 » (exactement la dernière séance enregistrée) ; des échauffements de soulevé de terre prescrits 70 et 90 s'ouvraient en 60 et 80. Le top set et les back-off
   étaient remplacés par une autre méthode, sans un mot. C'est R14 : un pré-remplissage juste pour un programme GÉNÉRIQUE (« 4×8 », sans charge) est faux pour des charges PRESCRITES.
   ⭐ LA RÈGLE (propriétaire unique : ici). ⚠️ MISE À JOUR LE 16/11/2026 (D-163, contre-expertise « lot 1 ») : elle vaut pour TOUS les programmes — anciens, créés à la main, importés, générés (débutant), de Milo —, plus seulement pour ceux qui
   portent `prescrit:true` (ce drapeau n'est plus LU : il reste écrit là où il l'était, il ne décide plus de rien). Avant, un programme d'avant la règle reprenait la dernière séance de CHAQUE exercice, tous programmes confondus (la charge 80 d'un AUTRE
   programme remplaçait la prescription 100 au 1ᵉʳ usage — sondes H02/H03) :
     · TANT QUE CE JOUR DU PROGRAMME N'A PAS ÉTÉ FAIT (aucune séance enregistrée avec le `progId` de ce programme et le libellé de ce jour) : les valeurs ÉCRITES par le document font
       foi. L'historique reste VISIBLE (colonne « Précédent », feuille « 4 dernières séances ») et propose, en grisé dans le champ, une valeur pour ce que le document ne prescrit PAS
       (charge « adaptée », répétitions non écrites) — reprise seulement par l'appui sur ✓ (le mécanisme de toutes les séries) ;
     · UNE FOIS CE JOUR FAIT, la dernière séance DE CE JOUR reprend la main, comme avant (les adaptations volontaires — des échauffements allégés, une charge qui a bougé — se reprennent) :
       jamais celle d'un AUTRE jour du programme (le développé couché lourd du jour 1 n'est pas le développé couché secondaire du jour 3) ni d'un autre programme ;
     · (RETIRÉ le 16/11 : « un programme d'AVANT garde son comportement » — c'était exactement le défaut H02/H03 : la règle de l'identité ne doit pas dépendre d'un drapeau que seuls les programmes récents portent.)
   ⛔ Aucun historique n'est modifié : `getPrev` et `_prevAligne` sont inchangés (la colonne « Précédent » garde son rapprochement par rôle) ; le chargement lit l'historique de CE jour, rien d'autre. */
/* ⛔ R2 (« Autre activité », `state.js::_estAutre`) : un lecteur de « séances » passe par `_seancesTrain()`, jamais par `S.sessions` brut — une marche y est une ligne comme une autre.
   Le témoin de SOURCE `C-ACT-J30` l'a fait rougir à la passe D-031 du 15/11 (« 83 lectures brutes trouvées, 82 connues ») : cette fonction ne s'était pas inscrite dans sa liste blanche. */
/* ⛔ L'IDENTITÉ D'UN JOUR N'EST QUE SON LIBELLÉ (aucun identifiant de jour n'est enregistré) — et deux jours d'UN MÊME programme peuvent porter le MÊME libellé (« HAUT DU CORPS » le lundi lourd et le jeudi léger).
   Mesuré (D1, nuit du 15 au 16/11) : faire l'un rendait l'AUTRE « déjà suivi », et le jeudi léger s'ouvrait avec les charges du lundi lourd — la prescription du document, remplacée sans un mot.
   ⭐ Quand l'identité est AMBIGUË on ne choisit pas à la place du document : aucun jour de ce libellé n'est « suivi », la PRESCRIPTION reste (l'historique reste visible, en « Précédent »).
   Aucune donnée n'est ajoutée : l'ambiguïté se lit dans le programme, jamais dans une clé enregistrée (R17). */
function _joursMemeLibelle(prog,label){ return (prog.days||[]).filter((d,i)=>(d&&d.label||('Jour '+(i+1)))===label).length; }
/* 🆔 D-163 (16/11/2026, décision de Michel) — L'IDENTITÉ STABLE D'UN JOUR. Chaque jour d'un programme reçoit un `id` à son 1ᵉʳ chargement (paresseusement : ni migration, ni écriture à l'import ni à la création), la séance
   enregistrée le copie (`progDayId`) : « le dernier jour fait » se reconnaît alors par cet identifiant, jamais par un libellé — deux jours homonymes (un lundi lourd, un jeudi léger « HAUT DU CORPS ») se distinguent,
   et un renommage ou une réorganisation des jours ne casse rien. REPLI (séances d'AVANT l'identifiant, sans `progDayId`) : le libellé, seulement s'il est UNIQUE dans le programme (la prudence de la nuit du 16/11 — on ne devine pas
   entre deux jours homonymes). Un programme à UN seul jour (`day` absent) : le programme EST le jour.
   ⭐ MÊME PRINCIPE, UN CRAN PLUS BAS (lot 1 du 16/11, homonymes H12 et déplacement de série D-171 × D-168) : un EXERCICE du programme porte `exId`, une SÉRIE `sid` — posés paresseusement au chargement du jour, copiés dans la séance
   enregistrée, jamais retouchés après. « Le bloc B » retrouve SON bloc de la séance précédente même si deux blocs portent le même nom et que le programme a été réorganisé ; une série DÉPLACÉE garde SON historique. Aucun nom d'exercice n'est lu.
   ⛔ Des identifiants courts (4 caractères) : ils ne servent qu'à reconnaître DANS un même jour / un même exercice (unicité vérifiée à la pose) ; deux identifiants en double (une copie de jour…) → le second est renouvelé, jamais deux fois le même. */
function _idStable(pre){ return pre+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function _idJour(){ return _idStable('j'); }
function _idCourt(pris){ let x; do{ x=Math.random().toString(36).slice(2,6); }while(!x||pris.has(x)); pris.add(x); return x; }
function _assurerIdentites(prog,day){
  if(!prog.id)prog.id=_idStable('p');   // un programme d'AVANT l'identifiant : il le reçoit ici, à son chargement (les séances d'avant ne lui sont pas rattachées — aucune valeur empruntée ailleurs)
  if(day){ const k=(prog.days||[]).indexOf(day); if(!day.id||(prog.days||[]).some((d,i)=>i<k&&d&&d.id===day.id))day.id=_idJour(); }
  const vusE=new Set();
  ((day?day.exs:prog.exs)||[]).forEach(e=>{
    if(!e)return;
    if(!e.exId||vusE.has(e.exId))e.exId=_idCourt(vusE); else vusE.add(e.exId);
    const vusS=new Set();
    (e.sets||[]).forEach(s=>{ if(!s)return; if(!s.sid||vusS.has(s.sid))s.sid=_idCourt(vusS); else vusS.add(s.sid); });
  });
}
/* D-163 — la liste des séances faites de CE jour, de la plus RÉCENTE à la plus ancienne selon la chronologie réelle (`_cmpSeances` : la date réalisée, puis l'ordre d'enregistrement), jamais selon l'ordre du tableau. */
function _seancesDuJour(prog,label,day){
  const unique=day&&_joursMemeLibelle(prog,label)===1;
  return _seancesTrain().filter(s=>s&&s.progId&&s.progId===prog.id&&(!day||(s.progDayId?(!!day.id&&s.progDayId===day.id):(unique&&s.progLabel===label)))).sort(_cmpSeances);
}
/* ⚖️ D-164 / D-163 (arbitrage du 17/11/2026) — LES SÉANCES D'AVANT DONT UNE VALEUR PEUT ÊTRE REPRISE PAR LA SÉANCE EN COURS `w` d'un JOUR DE PROGRAMME : les séances TERMINÉES de CE jour de CE programme, la plus récente d'abord
   (la même liste que le chargement du jour : `_seancesDuJour`, par identité). Un programme supprimé / un jour qu'on ne retrouve pas → AUCUNE (incertitude = rien). Jamais une séance d'un autre programme, d'un autre jour ou d'une séance libre.
   Un seul propriétaire (R2), lu par `_reprise` ; ne décide que de ce qui est SUGGÉRÉ ou repris : la colonne « Précédent » montre toujours la dernière fois. Rien n'est écrit. */
function _seancesDeCeJour(w){
  const prog=(S.programmes||[]).find(p=>p&&p.id===w.progId);
  if(!prog)return [];
  const jours=!!(prog.days&&prog.days.length), day=w.progDayId?(prog.days||[]).find(d=>d&&d.id===w.progDayId):null;
  if(jours&&!day)return [];
  return _seancesDuJour(prog,w.progLabel,day);
}
/* ⚖️ D-164 × D-163 (lot S de la V3, 18/11/2026 — contre-sondes 1, 2, 3 de la contre-expertise) — UN SEUL SÉLECTEUR DE « D'OÙ UNE VALEUR (CHARGE ET RÉPÉTITIONS) PEUT-ELLE ÊTRE REPRISE ? » (R2) : la suggestion grise du champ de charge ET de répétitions
   (donc ce que ✓ importe), l'AJOUT d'un exercice (`addExercise`) ou d'une série (`addSet`), le remplacement d'un exercice, la base d'un dropset et la séance de Milo lisent TOUS cette fonction — et elle lit EXACTEMENT ce que lit le CHARGEMENT du jour
   (`_prevDuJour` sur `_seancesDuJour`) : même source, même bloc, jamais « la dernière fois du même nom, tous programmes confondus ». Avant : le chargement lisait l'IDENTITÉ du bloc, cette fonction lisait le NOM → deux blocs homonymes se croisaient (17 au lieu de 63),
   un exercice absent de la dernière séance du jour reprenait une séance plus ancienne, un autre programme plus récent masquait la dernière séance de CE jour.
   `bloc` : le BLOC concerné (`{name, exId?}` — son identité `exId` quand il en a une ; une chaîne = un bloc ajouté sans identité) ; `exs` : les blocs de la séance (défaut : la séance en cours), pour savoir si le nom est ambigu ; `w` : la séance concernée
   (défaut : celle en cours ; `{}` = une séance libre à venir : le démarrage d'une séance de Milo). Rend `{sess,sets}` ou `null` : « rien d'admissible », jamais un zéro ni une valeur empruntée.
   · séance d'un JOUR DE PROGRAMME : la DERNIÈRE séance terminée de CE jour de CE programme, et seulement elle (si elle ne contient pas le bloc → rien, JAMAIS une séance plus ancienne) ; le bloc se désigne par son identité, sinon par son nom / commentaire NON ambigus, jamais par le rang ;
   · séance LIBRE (arbitrage « séance libre ») : la dernière séance LIBRE terminée où l'exercice figure — une séance de programme plus récente est SAUTÉE, pas lue ; même rapprochement du bloc, donc : plusieurs blocs de ce nom → on ne sait pas lequel est « le même » → rien.
   ⛔ Lecture seule : ni l'historique ni la séance ne sont modifiés. */
function _reprise(bloc,w,exs){
  const c=(w===undefined)?S.wkt:w, e=(typeof bloc==='string')?{name:bloc}:bloc;
  if(!c||!e||!e.name)return null;
  const base=exs||((w===undefined&&S.wkt&&S.wkt.exs)||[]), lst=base.indexOf(e)>=0?base:base.concat([e]);
  let jour;
  if(c.progId)jour=_seancesDeCeJour(c);
  else{ const v=_seancesExercice(e.name).find(x=>x&&x.sess&&!x.sess.progId); jour=v?[v.sess]:[]; }
  const h=_prevDuJour(jour,e,lst);
  return h.sets.length?{sess:jour[0],sets:h.sets}:null;
}
/* La série d'avant qui correspond à chaque série du MODÈLE (par rôle : échauffement ↔ échauffement, travail ↔ travail), ou `null` — le pré-remplissage d'un exercice ou d'une série qu'on AJOUTE (même rapprochement que « Précédent », source admissible seulement). */
function _reprisesPour(bloc,modele,w,exs){ const v=_reprise(bloc,w,exs); return v?_prevAligne(v.sets,modele):(modele||[]).map(()=>null); }
/* 🤖 LES DEUX PORTES D'UNE SÉANCE DE MILO LISENT LA MÊME RÈGLE (lot S, arbitrage de Michel du 18/11/2026) : Milo qui DÉMARRE une séance (`start`) la pose LIBRE — la dernière séance libre du même exercice ; Milo qui AJOUTE à une séance existante (`add`, ou la remplace)
   respecte le CONTEXTE DE DESTINATION : le jour / le programme de la séance EN COURS (`S.wkt`), comme si l'exercice y était ajouté à la main. `e` : l'exercice de Milo (`{name, sets}`, sans identité) ; `data` : la séance de Milo ; `mode` : 'start' · 'add' · 'replace'. */
function _repriseMilo(e,data,mode){
  const exs=(mode==='add'?S.wkt.exs:[]).concat(data.exs||[]);
  return _reprisesPour(e,e.sets||[],mode==='start'?{}:undefined,exs);
}
/* Les deux états qui accompagnent une charge « 0 » et se COPIENT tels quels avec elle : le PDC / lest / assistance (`pdc`) et la barre « à vide » (`vide`) — rien d'autre, jamais déduit. Un seul propriétaire (R2) : lu par `_serieDepuis`, `applyDropset`, `removeDropset`. */
function _pdcVideDe(pp){ return pp?{..._pdcRepris(pp),...((pp.vide&&!(+pp.kg>0)&&_pdcDe(pp)===null)?{vide:true}:{})}:{}; }
/* UNE SÉRIE NOUVELLE tirée d'UNE série source (`pp`, ou rien) : kilos, répétitions, PDC / lest / assistance, « à vide » — la charge inconnue (`null`) le reste, jamais un zéro (D-164).
   ⛔ SANS SOURCE, LA CHARGE EST INCONNUE (`null`), JAMAIS UN ZÉRO (18/11/2026, lot Z, contre-sonde 5) : `def` ne porte que les RÉPÉTITIONS par défaut (un défaut d'affichage du produit) ; un `def.kg` éventuel d'un appelant est ignoré, il fabriquait un « 0 écrit » sans source.
   Les 3 chemins d'ajout (`addExercise`, `addSet`, le remplacement d'un exercice) la construisent ici, une seule fois (R2). */
function _serieDepuis(pp,def,type){
  const n=pp?{kg:_kgConnu(pp.kg)?pp.kg:null,reps:pp.reps}:{kg:null,reps:def&&def.reps};
  return {kg:n.kg,reps:n.reps,type,done:false,rm1:0,..._pdcVideDe(pp)};
}
/* L'instant d'une séance enregistrée (le repère de D-168 : une édition manuelle PLUS RÉCENTE que cette séance reprend la main sur elle). */
function _tsSeance(s){ return +(s&&(s.ts||s.id))||Date.parse(s&&s.date)||0; }
/* La DERNIÈRE séance TERMINÉE de ce jour, et ce qu'elle dit de CET exercice du programme (`e`, parmi les exercices `exs` du jour) : ses séries faites ET l'instant de la séance.
   D-163 — L'EXERCICE SE RECONNAÎT PAR SON IDENTITÉ (`exId`), jamais par son nom ni par sa position : deux blocs de même nom (un top set puis un back-off listés à part) ne se croisent pas, même si le programme a été réorganisé (H12).
   ⛔⛔ UNE SEULE SÉANCE EST LUE (arbitrage de Michel, 17/11/2026 — H07) : la dernière. Si elle ne contient pas l'exercice, on rend « rien » et le chargement reprend la PRESCRIPTION, jamais une séance plus ancienne
      (l'ancien repli « une plus ancienne fournit la charge » est retiré : il donnait la valeur d'une séance que la personne n'avait plus refaite). Aucun retour à une recherche par nom dans tout l'historique.
   · séance ENREGISTRÉE AVEC identités (au moins un de ses exercices porte `exId`) : seul le bloc de même `exId` compte ;
   · bloc AJOUTÉ en séance (lot S, 18/11/2026 : il n'a pas d'`exId`, c'est `_reprise` qui le cherche) : le même rapprochement que ci-dessous — son nom, seulement s'il est unique des deux côtés ;
   · séance d'AVANT les identités (aucun `exId`) : rapprochement par le NOM, et par le commentaire (`note`) dès que le nom n'est pas unique — SEULEMENT s'il est NON AMBIGU (arbitrage du 17/11 : « y compris si les commentaires coïncident »).
     Deux blocs homonymes de même commentaire, d'un côté ou de l'autre, ne se départagent pas : le RANG n'est jamais lu (il donnait au 2ᵉ bloc la valeur du 2ᵉ d'avant, même après une permutation, une suppression ou une insertion) → la prescription.
   ⛔ L'historique n'est jamais modifié : cette fonction ne fait que lire. */
function _prevDuJour(seances,e,exs){
  const nom=e.name, memeNom=(exs||[]).filter(x=>x&&x.name===nom), note=x=>String(x&&x.note||'').trim();
  const s=(seances||[])[0];                                                       // la dernière séance terminée de CE jour (déjà triée, la plus récente d'abord, par `_seancesDuJour`)
  if(!s)return {sets:[],ts:0};
  const liste=(s.exs||s.exercises||[]).filter(Boolean);
  let ex=null;
  const ident=e.exId?liste.filter(x=>x.exId===e.exId):[];
  if(ident.length===1)ex=ident[0];
  else if(!ident.length&&(!e.exId||!liste.some(x=>x.exId))){                      // séance d'avant les identités — OU un bloc AJOUTÉ en séance (sans `exId`, rien à lire d'autre que son nom) : même rapprochement, seulement s'il est NON ambigu
    const cands=liste.filter(x=>x.name===nom);
    if(memeNom.length===1&&cands.length===1)ex=cands[0];                          // un seul bloc de ce nom de chaque côté : sans ambiguïté
    else if(cands.length){
      const freres=memeNom.filter(x=>note(x)===note(e)), pool=cands.filter(x=>note(x)===note(e));
      if(freres.length===1&&pool.length===1)ex=pool[0];                           // le commentaire est UNIQUE de chaque côté : il désigne ce bloc (jamais le rang)
    }
  }
  const sets=ex?(ex.sets||[]).filter(x=>x&&x.done!==false):[];
  return sets.length?{sets,ts:_tsSeance(s)}:{sets:[],ts:0};
}
/* D-163 / D-168 — LES SÉRIES D'AVANT, PAR IDENTITÉ. Quand la séance d'avant porte des identités de série (`sid`), chaque série du programme retrouve SA série (même `sid`, même rôle échauffement / travail) : une série déplacée garde son historique, une série
   ajoutée depuis n'en a pas (sa prescription reste). Sans identités (séance d'avant) : le rapprochement par RÔLE d'avant (`_prevAligne`), inchangé. */
function _seriesAvant(prev,sets){
  if(!(prev||[]).some(x=>x&&x.sid))return _prevAligne(prev,sets);
  return (sets||[]).map(s=>_serieParIdentite(prev,s));
}
/* 🧵 UN SEUL PROPRIÉTAIRE de « quelle série d'avant est LA MIENNE ? » (R2, assemblage du 17/11/2026) : la même identité `sid`, le même rôle (échauffement / travail), et UNE seule candidate. Lue par le chargement d'un jour
   (`_seriesAvant`) ET par la colonne « Précédent » / la suggestion grise / le commentaire de la dernière fois (`_prevAligneDetail`) — la copie qui y avait été recopiée pouvait diverger de la première. */
function _serieParIdentite(prev,s){
  const ech=x=>!!(x&&(x.type==='É'||x.type==='W'));
  const m=(s&&s.sid)?(prev||[]).filter(x=>x&&x.sid===s.sid):[];
  return (m.length===1&&ech(m[0])===ech(s))?m[0]:null;
}
/* 🧱 LA SÉANCE À PARTIR DES EXERCICES D'UN PROGRAMME — UN SEUL PROPRIÉTAIRE pour les programmes à plusieurs jours et à un seul jour (R2 ; avant : deux copies, l'une sans « à vide »).
   `jour` = les séances DÉJÀ FAITES de ce jour, de la plus récente à la plus ancienne (D-163, TOUS les programmes) ; absent → comme un jour jamais fait (jamais l'historique d'un autre contexte).
   · 1ᵉʳ usage (`jour` vide) : aucune reprise, les valeurs écrites par le programme font foi (l'historique reste visible en « Précédent » et en grisé).
   · usages suivants : par série, la série correspondante (par IDENTITÉ `sid`, sinon par RÔLE `_prevAligne` pour une séance d'avant) de la dernière séance terminée de CE jour — charge, répétitions ET repos.
   · D-168 : un champ ÉDITÉ À LA MAIN (`set.ed.kg` / `set.ed.reps` / `set.ed.rest`, l'instant de la retouche, posé par l'éditeur) PLUS RÉCENT que la séance qui le reprendrait garde la valeur du programme ; les autres séries ET les autres champs de la même
     série gardent leur progression. Le REPOS suit la même règle depuis le 16/11 (sondes H09/H10) : ce que la séance d'avant avait pour cette série, sauf retouche plus récente du repos ; un repos inconnu (0) dans l'historique laisse celui du programme.
   ⛔ Aucun nom d'exercice n'est lu pour décider (seulement pour départager, en dernier recours, des blocs d'AVANT les identités) : des séries, des types, des instants et des identifiants. */
function _exsDeProgramme(exs,jour,repsDef){
  return (exs||[]).map(e=>{
    const h=_prevDuJour(jour||[],e,exs), prev=h.sets, ts=h.ts;
    // Pré-remplissage PAR SÉRIE depuis la séance précédente (comme la colonne « Précédent » et addSet) — série i → sa série d'avant, sinon valeur du programme.
    const _pa=_seriesAvant(prev, e.sets||[]);
    const obj={name:e.name,note:e.note||'',...(e.exId?{exId:e.exId}:{}),sets:(e.sets||[]).map((s,i)=>{
      const pp=_pa[i], ed=s.ed||{};
      const ppKg=pp&&!(ed.kg>ts)?pp:null, ppReps=pp&&!(ed.reps>ts)?pp:null;   // D-168 : une édition manuelle plus récente que la séance reprend la main, champ par champ
      const ppRest=(pp&&pp.rest>0&&!(ed.rest>ts))?pp:null;
      /* ⚖️ D-164 (16/11, sondes P03 · P04) — LA CHARGE PRESCRITE SURVIT AU 1ᵉʳ CHARGEMENT, SA SÉMANTIQUE AUSSI : une charge INCONNUE (`null`) reste inconnue (avant : `s.kg||0` la rendait « zéro » ; un zéro écrit, lui, reste 0) ;
         un PDC / lest / assistance PRESCRIT (`s.pdc`, posé par la personne dans un programme) se reprend tel quel — sauf quand la dernière fois a pris une vraie charge en kilos (l'historique, plus récent, gagne : même règle que `kg`).
         ⛔ Jamais attribué d'après un nom ou un poids de corps : seul un `pdc` ÉCRIT (par la personne) passe. Et « PDC » et « à vide » ne coexistent jamais sur une série (deux choix contradictoires : le PDC, plus récent dans le geste, gagne). */
      const _pdcSerie=(ppKg&&_pdcDe(ppKg)!==null)?_pdcRepris(ppKg):((ppKg&&ppKg.kg>0)?{}:_pdcRepris(s));
      const _avecPdc=_pdcDe(_pdcSerie)!==null;
      return {
        kg:_avecPdc?0:(ppKg?(_kgConnu(ppKg.kg)?ppKg.kg:null):(_kgConnu(s.kg)?s.kg:null)),   // 18/11/2026 (lot Z) : une charge ABSENTE du programme est inconnue (`null`), jamais un 0 ; un zéro écrit reste 0
        reps:s.maxi?0:(ppReps?ppReps.reps:(s.reps===null?null:(s.reps||repsDef))), // série "maxi" : reps vide, elle saisit ce qu'elle a fait ; `null` = « Non renseigné » (correction D) : champ à compléter, jamais un 10 d'office
        maxi:!!s.maxi,
        type:s.type||'N',done:false,rm1:0,rest:_secRepos(ppRest?ppRest.rest:s.rest),
        ...(s.sid?{sid:s.sid}:{}),                         // D-163 : l'identité de la série suit la série (la séance enregistrée la garde)
        ...(s.note?{note:String(s.note)}:{}),              // D-171 : le commentaire PAR SÉRIE du programme devient le commentaire de la série (comme `ex.note` pour l'exercice)
        ..._pdcSerie,                                     // D-164 : la dernière fois disait « PDC » → la série le redit (comme `kg`, donc sous la même règle D-163 / D-168) ; sinon le PDC écrit par le programme
        ...((s.vide&&!_avecPdc&&!(ppKg&&ppKg.kg>0))?{vide:true}:{}),  // IMPORT PDF 15/11 : « à vide » suit la série (placeholder « à vide » : jamais la charge d'une autre série de l'historique) — sauf si la dernière fois a pris une vraie charge
        ...(s.restTxt?{restTxt:String(s.restTxt)}:{})   // IMPORT-IA-FIDELITE-01 : la consigne de repos écrite (une plage) suit la série
      };
    })};
    if(e.group){obj.group=e.group;obj.groupType=e.groupType||'super';} // propage le superset
    _recopierDropset(e,obj);                                              // LOT 6 / ML-A
    return obj;
  });
}
function _loadProgDayVraiment(progIdx,dayIdx){
  const prog=(S.programmes||[])[progIdx];
  if(!prog||!prog.days||!prog.days[dayIdx])return;
  const day=prog.days[dayIdx];
  const _lbl=day.label||('Jour '+(dayIdx+1));
  _assurerIdentites(prog,day);                                  // D-163 : les identités (programme · jour · exercices · séries) se posent ici, paresseusement (persistées par le `persist()` plus bas) — aucun autre champ n'est touché
  const _jour=_seancesDuJour(prog,_lbl,day);                    // D-163 : TOUS les programmes — les séances faites de CE jour de CE programme, la plus récente d'abord
  // D-163 : « précédent » = la dernière séance de CE JOUR du programme (par identifiant), jamais l'historique d'ailleurs (voir plus haut).
  S.wkt={date:today(),progLabel:_lbl,progId:prog.id,progDayId:day.id,exs:_exsDeProgramme(day.exs,_jour,10)};
  /* 🏃 ft-v1168 — LE CARDIO PART DANS SON BLOC, Y COMPRIS POUR UN PROGRAMME IMPORTÉ AVANT.
     ⛔⛔ POSÉ ICI, AVANT les avertissements : ceux-ci lisent `S.wkt.exs` et s'ATTACHENT aux
        exercices. Extraire APRÈS laisserait la ligne de cardio recevoir des avertissements de
        musculation, et l'écran afficherait encore un faux exercice le temps du rendu.
     ⭐ C'est aussi ce qui répare le programme que Michel a DÉJÀ : rien n'est réécrit dans son
        stockage — on interprète au chargement (R29, sa phrase « si je remets mon programme je
        repars à 0 »). */
  _cardioVersWkt(day);
  /* 🛡️ ft-v1153 — LES MÊMES AVERTISSEMENTS QUE SUR UNE SÉANCE DE MILO (une seule fonction, R2).
     ⛔ POSÉ ICI, entre la construction de `S.wkt` et le rendu : les avertissements s'ATTACHENT aux
        exercices, donc ils doivent exister AVANT `renderExBlocks()`, sinon l'écran n'en sait rien.
     ⛔⛔ ET LE TOAST PART EN DERNIER, APRÈS le « chargé ! 💪 » — `toast()` REMPLACE, donc l'annoncer
        avant reviendrait à le faire EFFACER par le message de succès. *Un avertissement invisible
        est pire qu'aucun avertissement : on croit être prévenu.*
     ⛔ Les charges du programme ne bougent PAS : on attache, la personne décide (R29). */
  var _av=(typeof _avertissementsSeance==='function')?_avertissementsSeance(S.wkt.exs,'start'):[];
  persist();closeDaySel();closeProgModal();
  _expandedEx=0;
  goScreen('log',document.getElementById('nb-log'));
  renderExBlocks();
  toast('"'+prog.name+' — '+day.label+'" chargé ! 💪','success');
  if(_av.length&&typeof toast==='function') setTimeout(()=>toast(_av.join(' · '),'info'),2200);
}

// ─── PARCOURS DÉBUTANT — Étape 1 « Découverte » (gratuit) ─────
// Programme adapté : choix de fréquence (2/3 séances) + style (Full Body / Split),
// nuance femme (un exo fessier en plus), machines guidées uniquement.
// Objectif = 3 semaines. Les mouvements techniques (squat/couché/soulevé) et les
// étapes suivantes (volume ↑, passage Intermédiaire) arrivent plus tard.
const BEGINNER_PHASE1_WEEKS=3;
/* ══ 🔀 MACHINES ↔ POIDS LIBRES — la 3ᵉ question du générateur (ft-v1023) ═══════════════
   Brique ④ du chantier écran Séance (`docs/SEANCE-DESSAI.md` §5) : *sortir le générateur du
   cadre « débutant »*.
   ⚠️ EN MESURANT, LE VERROU N'ÉTAIT PAS LA PORTE. Le bouton était déjà visible pour tout le
   monde ; ce qui enfermait le générateur, c'était **le vocabulaire** (« parcours débutant »,
   « Premiers pas »), **le contenu** — 100 % machines guidées — le **blocage one-shot**, et un
   `beginnerJourney` posé même pour un confirmé.
   ⛔⛔ OUVRIR LA PORTE SANS TOUCHER AU CONTENU AURAIT ÉTÉ PIRE QUE DE NE RIEN FAIRE : on aurait
   livré un programme tout-machines à quelqu'un qui squatte à la barre. *C'est la leçon du 3ᵉ cas
   de R30 — promouvoir un essai incomplet coûte plus cher que de le laisser fermé.*
   ⛔ TOUTES LES CIBLES SONT VÉRIFIÉES AU CATALOGUE (les 324 noms, depuis `export/`), pas écrites
   de mémoire : un nom inventé produirait un programme dont les exercices n'ont ni animation, ni
   muscles, ni MET — et personne ne le verrait avant la salle (R29).
   ⭐ Et `Curl Machine` est devenu `Curl Pupitre Machine` : l'ancien nom se résout encore
   (fusion du 09/08), mais écrire un nom PÉRIMÉ dans un programme NEUF est une dette gratuite. */
/* ⭐ UN SEUL PROPRIÉTAIRE POUR « EST-CE UN PARCOURS DÉBUTANT ? » (R2). Trois endroits en
   dépendent — le nom du programme, le drapeau `beginner`, et `S.beginnerJourney`. Trois
   copies de la même condition finiraient par diverger, et c'est la DONNÉE qui mentirait. */
function _bgEstParcoursDebutant(matos){
  return (S.level==='debutant' || !S.level) && (matos||'machines')==='machines';
}
/* Le nom SUIT le choix : « Premiers pas » est une promesse d'accompagnement, pas une étiquette
   décorative. Un confirmé qui génère un Push/Pull/Legs à la barre lit le nom de ce qu'il a
   demandé. */
function _bgNom(matos, structure){
  if(_bgEstParcoursDebutant(matos)) return 'Premiers pas — '+structure;
  return structure + ((matos||'machines')==='libre' ? ' — barres et haltères' : ' — machines');
}
const _EX_LIBRE={
  'Chest Press Machine Horizontale':'Développé Couché',
  'Chest Press Machine Inclinée':'Développé Incliné Haltères',
  'Pec Deck':'Écarté Haltères',
  'Développé Épaules Machine':'Développé Militaire Haltères',
  'Élévations Latérales Machine':'Élévations Latérales (Lateral Raise)',
  'Tirage Poulie Haute (Lat Pulldown)':'Traction Assistée',
  'Tirage Poulie Haute Prise Serrée':'Tirage Poulie Basse Prise Serrée',
  'Rowing Machine (Tirage Horizontal)':'Rowing Haltère (Tirage Horizontal)',
  'Curl Pupitre Machine':'Curl Haltères',
  'Triceps Machine':'Extension Triceps',
  'Press Jambes 45°':'Squat à la Barre',
  'Extension Quadriceps (Leg Extension)':'Fentes',
  'Leg Curl Assis Machine':'Soulevé de Terre Roumain Haltères',
  'Hip Thrust Machine (Poussée de Hanche)':'Hip Thrust Barre (Poussée de Hanche)',
  'Abduction Cuisses (Leg Abduction)':'Fentes Latérales',
  'Crunch Machine':'Crunch'
  /* ⛔ « Curl Incliné » et « Gainage » n'ont PAS d'entrée : ils sont déjà en poids libre / au
     poids du corps. Une équivalence vers eux-mêmes serait du bruit qu'il faudrait maintenir. */
};
/* 💪 CE QU'ELLE A DEMANDÉ PASSE AVANT CE QU'ON SUPPOSE D'ELLE (01/09/2026)
   Le générateur ajoutait une **abduction** et un **hip thrust** sur le seul test `gender==='F'`.
   ⛔⛔ C'est une supposition sur la personne, pas une mesure : *« tu es une femme, donc tu veux
   travailler tes fessiers »*. Et la donnée qui répondrait vraiment existe — `S.priorities`
   (Profil → Objectif, 2 muscles au plus) — elle part au cloud, **elle atteint même Milo**, et le
   générateur ne la lisait **nulle part** : **R4** dans sa forme habituelle.
   👉 Une priorité déclarée décide désormais, **quel que soit le sexe** : un homme qui coche
   « Fessiers » reçoit le hip thrust, ce qui n'arrivait jamais.
   ⚠️ ET ON NE RETIRE RIEN À CELLES QUI N'ONT RIEN DÉCLARÉ (R30/R29) : sans priorité, le
   comportement d'avant est conservé à l'identique. *Changer ce que reçoivent les femmes qui
   n'ont rien demandé serait décider à leur place dans l'autre sens* — et c'est un arbitrage
   produit, pas un correctif. Il est noté dans `IDEES-FUTURES.md` plutôt que tranché ici. */
function _beginnerProg(gender, style, freq, matos){
  const F = gender==='F';
  const _prio = m => {
    const p=(typeof S!=='undefined' && Array.isArray(S.priorities)) ? S.priorities : [];
    return p.indexOf(m)>=0;
  };
  /* Déclaré → ça décide. Rien de déclaré → on garde le défaut d'avant (le sexe).
     ⚠️ `_aDeclare` est défini AVANT `_veut` : l'inverse marcherait (l'appel vient plus bas) mais
     tiendrait à l'ordre d'exécution, pas à l'écriture — on ne laisse pas ce genre de piège. */
  const _aDeclare = () => !!((typeof S!=='undefined' && Array.isArray(S.priorities) && S.priorities.length));
  const _veut = m => _prio(m) || (_aDeclare() ? false : F);
  freq = (freq===2)?2:3;
  /* ⭐ UNE SEULE LISTE, TRADUITE À LA SORTIE (R2). Écrire deux catalogues parallèles — un
     « machines » et un « libre » — les ferait diverger : on corrigerait un déséquilibre d'un
     côté et pas de l'autre. La structure de la séance est la même, seul l'outil change. */
  const _tr = n => (matos==='libre' && _EX_LIBRE[n]) ? _EX_LIBRE[n] : n;
  const _s3=(reps)=>[{kg:null,reps,type:'N',rest:0},{kg:null,reps,type:'N',rest:0},{kg:null,reps,type:'N',rest:0}];   // 18/11/2026 (lot Z) : le générateur ne connaît AUCUNE charge → inconnue (`null`), plus un « 0 écrit » prescrit
  const ex=(name,reps)=>({name:_tr(name),sets:_s3(reps||12)}); // objet frais à chaque appel (pas de référence partagée)
  let days, name;
  if(style==='split'){
    if(freq===3){
      // Push / Pull / Legs
      name=_bgNom(matos,'Push/Pull/Legs');
      const legs=[ex('Press Jambes 45°'),ex('Leg Curl Assis Machine'),ex('Extension Quadriceps (Leg Extension)'),ex('Hip Thrust Machine (Poussée de Hanche)')];
      if(_veut('fessiers'))legs.push(ex('Abduction Cuisses (Leg Abduction)'));
      legs.push(ex('Gainage',30));
      days=[
        {label:'Poussée',exs:[ex('Chest Press Machine Horizontale'),ex('Pec Deck'),ex('Développé Épaules Machine'),ex('Élévations Latérales Machine'),ex('Triceps Machine')]},
        {label:'Tirage',exs:[ex('Tirage Poulie Haute (Lat Pulldown)'),ex('Rowing Machine (Tirage Horizontal)'),ex('Tirage Poulie Haute Prise Serrée'),ex('Curl Pupitre Machine'),ex('Curl Incliné')]},
        {label:'Jambes',exs:legs},
      ];
    }else{
      // Haut / Bas (2 jours)
      name=_bgNom(matos,'Haut/Bas');
      const bas=[ex('Press Jambes 45°'),ex('Leg Curl Assis Machine'),ex('Extension Quadriceps (Leg Extension)'),ex('Hip Thrust Machine (Poussée de Hanche)')];
      if(_veut('fessiers'))bas.push(ex('Abduction Cuisses (Leg Abduction)'));
      bas.push(ex('Gainage',30));
      days=[
        {label:'Haut du corps',exs:[ex('Chest Press Machine Horizontale'),ex('Tirage Poulie Haute (Lat Pulldown)'),ex('Développé Épaules Machine'),ex('Curl Pupitre Machine'),ex('Triceps Machine')]},
        {label:'Bas du corps',exs:bas},
      ];
    }
  }else{
    // Full Body (tout le corps à chaque séance)
    name=_bgNom(matos,'Full Body');
    const fb1=[ex('Press Jambes 45°'),ex('Chest Press Machine Horizontale'),ex('Tirage Poulie Haute (Lat Pulldown)'),ex('Développé Épaules Machine')];
    if(_veut('fessiers'))fb1.push(ex('Hip Thrust Machine (Poussée de Hanche)'));
    fb1.push(ex('Gainage',30));
    const fb2=[ex('Leg Curl Assis Machine'),ex('Pec Deck'),ex('Rowing Machine (Tirage Horizontal)'),ex('Curl Pupitre Machine'),ex('Crunch Machine',15)];
    const fb3=[ex('Extension Quadriceps (Leg Extension)'),ex('Chest Press Machine Inclinée'),ex('Tirage Poulie Haute Prise Serrée'),ex('Triceps Machine'),ex('Gainage',30)];
    days=(freq===2)?[{label:'Séance A',exs:fb1},{label:'Séance B',exs:fb2}]
                   :[{label:'Séance A',exs:fb1},{label:'Séance B',exs:fb2},{label:'Séance C',exs:fb3}];
  }
  /* ⛔ `beginner:true` NE SE POSE PLUS D'OFFICE (ft-v1023). Ce drapeau sert au parcours en
     12 semaines et à `_hasBeginnerProg` : le coller sur le programme d'un confirmé, c'est
     écrire un fait faux dans ses données — et il verrait apparaître un objectif d'étape 1
     qu'il n'a jamais demandé. */
  const prog={id:'p_beginner_'+Date.now(),name,bgStyle:style,bgFreq:freq,bgMatos:matos||'machines',days};
  if(_bgEstParcoursDebutant(matos)) prog.beginner=true;
  return prog;
}
function _hasBeginnerProg(){return (S.programmes||[]).some(p=>p&&(p.beginner||(p.name||'').indexOf('Premiers pas')===0));}

// ── Setup du parcours débutant (les 2 questions) ──
let _bgFreq=3,_bgStyle='fullbody',_bgMatos='machines';
function openBeginnerSetup(){
  /* ⛔ LE BLOCAGE ONE-SHOT A SAUTÉ (ft-v1023). Il rendait la main avec « Tu as déjà ton
     programme débutant » — vrai pour un parcours en 12 semaines, absurde pour un générateur :
     on change de salle, on passe des machines à la barre, on veut un 2ᵉ format. *Un outil
     qu'on ne peut utiliser qu'une fois n'est pas un outil, c'est une étape.* */
  _bgFreq=3; _bgStyle='fullbody';
  /* Le défaut de la 3ᵉ question suit le niveau DÉCLARÉ — on ne devine pas, on propose le plus
     sûr à qui débute et le plus probable aux autres. Elle reste modifiable en un tap. */
  _bgMatos=(S.level==='debutant'||!S.level)?'machines':'libre';
  _renderBeginnerSetup();
  document.getElementById('ov-beginner-setup').classList.add('open');
}
function _bgSetMatos(m){_bgMatos=(m==='libre')?'libre':'machines';_renderBeginnerSetup();}
function closeBeginnerSetup(){document.getElementById('ov-beginner-setup').classList.remove('open');}
function _bgSetFreq(n){_bgFreq=(n===2)?2:3;_renderBeginnerSetup();}
function _bgSetStyle(s){_bgStyle=(s==='split')?'split':'fullbody';_renderBeginnerSetup();}
function _renderBeginnerSetup(){
  const tg=(id,on)=>{const e=document.getElementById(id);if(e)e.classList.toggle('active',on);};
  tg('bg-freq-2',_bgFreq===2);tg('bg-freq-3',_bgFreq===3);
  tg('bg-style-fullbody',_bgStyle==='fullbody');tg('bg-style-split',_bgStyle==='split');
  tg('bg-matos-machines',_bgMatos==='machines');tg('bg-matos-libre',_bgMatos==='libre');
  /* Le titre DIT ce qui va être créé — sinon quelqu'un qui n'est pas débutant lit
     « Ton parcours débutant » et referme (R23 : un libellé qui ment fait fuir). */
  const ti=document.getElementById('bg-titre');
  if(ti)ti.textContent=_bgEstParcoursDebutant(_bgMatos)?'🌱 Ton parcours débutant':'🏗️ Créer un programme';
  const so=document.getElementById('bg-sous');
  if(so)so.textContent=_bgEstParcoursDebutant(_bgMatos)
    ? 'On te crée un programme sur mesure, sur machines (en sécurité). 3 petites questions 👇'
    : 'On te monte un programme complet et équilibré. 3 questions, aucune IA — c\'est instantané et ça marche hors ligne 👇';
  const md=document.getElementById('bg-matos-desc');
  if(md)md.textContent=_bgMatos==='machines'
    ? 'Machines guidées : le mouvement est tenu pour toi. Le plus sûr pour apprendre, et pour reprendre.'
    : 'Barres et haltères : plus de muscles stabilisateurs, plus de transfert — il faut maîtriser la technique.';
  const sl=document.getElementById('bg-style-split-lbl');if(sl)sl.textContent=_bgFreq===3?'Push / Pull / Legs':'Haut / Bas';
  const d=document.getElementById('bg-style-desc');
  if(d){
    d.textContent = _bgStyle==='fullbody'
      ? 'Tout le corps à chaque séance. Le plus simple pour débuter et bien apprendre les mouvements.'
      : (_bgFreq===3
          ? 'Une séance par zone : Poussée (pecs/épaules) · Tirage (dos/biceps) · Jambes. Facile à suivre.'
          : 'Une séance haut du corps, une séance bas du corps — bon compromis sur 2 jours.');
  }
}
function createBeginnerProg(){
  if(!S.programmes)S.programmes=[];
  const prog=_beginnerProg(S.gender,_bgStyle,_bgFreq,_bgMatos);
  S.programmes.push(prog);
  /* ⛔⛔ LE PARCOURS EN 12 SEMAINES NE SE POSE QUE S'IL EST DEMANDÉ (ft-v1023). Avant, cette
     ligne s'exécutait pour TOUT LE MONDE : un confirmé qui générait un programme se retrouvait
     inscrit en « phase 1 débutant », avec l'objectif d'étape affiché dans la modale. *C'est
     écrire un fait faux sur quelqu'un* (R29) — et il n'avait aucun moyen d'en sortir.
     ⛔ Et on n'écrase pas un parcours déjà commencé : il porte une date de départ. */
  if(_bgEstParcoursDebutant(_bgMatos) && !S.beginnerJourney)
    S.beginnerJourney={style:_bgStyle,freq:_bgFreq,startDate:today(),phase:1};
  persist();
  closeBeginnerSetup();
  openProgModal();
  toast('Ton programme est prêt ! '+(prog.beginner?'🌱 ':'')+_bgFreq+' séances/semaine','success');
}
// Ancien point d'entrée conservé (bouton) → ouvre désormais le setup
function addBeginnerProg(){openBeginnerSetup();}
// Objectif de fin d'étape 1, affiché dans le modal Programmes tant que le parcours est actif
function _beginnerGoalText(){
  const j=S.beginnerJourney;if(!j||j.phase!==1)return '';
  const start=j.startDate?new Date(j.startDate):null;
  let weekTxt='';
  if(start){const w=Math.floor((Date.now()-start.getTime())/(7*86400000))+1;weekTxt=' (semaine '+Math.min(w,BEGINNER_PHASE1_WEEKS)+' / '+BEGINNER_PHASE1_WEEKS+')';}
  return '🎯 Objectif '+BEGINNER_PHASE1_WEEKS+' semaines'+weekTxt+' : tiens tes '+j.freq+' séances/semaine et augmente les charges quand tu réussis tes séries (+2,5 kg haut du corps, +5 kg jambes). Après, Milo t\'ouvre la suite du parcours. 💪';
}

// ─── PROGRAMMES ──────────────────────────────────────────────
function openProgModal(){
  renderProgModal();
  document.getElementById('mod-prog').classList.add('open');
}
/* 📷 IMPORTER DEPUIS « MES PROGRAMMES » — ft-v1155 (07/09/2026).
   ⛔ ON FERME AVANT D'OUVRIR, et ce n'est pas cosmétique : empiler deux `.overlay` laisse la
   modale des programmes derrière celle de l'import, avec deux verrous de défilement posés sur
   la même page. Sur iOS c'est exactement le genre de superposition qui bloque le scroll sans
   lever la moindre erreur. Une seule modale ouverte à la fois.
   ⭐ R13 : `openImportProg()` fait déjà TOUT le travail (remise à zéro des photos, étape 1,
   ouverture) — on ne réécrit rien, on ouvre la même porte depuis un 2ᵉ endroit. */
function importProgDepuisProgrammes(){
  if(typeof closeProgModal==='function') closeProgModal();
  if(typeof openImportProg==='function') openImportProg();
}
function closeProgModal(){
  document.getElementById('mod-prog').classList.remove('open');
}
function renderProgModal(){
  if(!S.programmes)S.programmes=[];
  const progs=S.programmes;
  const begBtn=document.getElementById('prog-beginner-btn');
  /* ⛔ LE BOUTON NE DISPARAÎT PLUS (ft-v1023) : il s'effaçait dès qu'un programme « débutant »
     existait, ce qui fermait le générateur à vie. Son LIBELLÉ suit le contexte. */
  if(begBtn){
    begBtn.style.display='block';
    begBtn.textContent=_hasBeginnerProg()||!(S.level==='debutant'||!S.level)
      ? '🏗️ Générer un programme complet'
      : '🌱 Créer mon parcours débutant';
  }
  const begGoal=document.getElementById('prog-beginner-goal');
  if(begGoal){const g=_beginnerGoalText();begGoal.style.display=g?'block':'none';begGoal.textContent=g;}
  const list=document.getElementById('prog-list-modal');
  if(!progs.length){
    /* ⚠️ CE MESSAGE EST DEVENU FAUX LE JOUR OÙ LE BOUTON EST ARRIVÉ (25/08) : il disait
       « Crée une séance et utilise "Sauvegarder" » — c'était le SEUL chemin, il ne l'est plus.
       Le laisser aurait envoyé les gens faire le détour juste au-dessous du raccourci.
       *Quand on ouvre une porte, on relit ce que disent les panneaux.* */
    list.innerHTML='<div style="text-align:center;color:var(--t3);padding:14px 0;font-size:14px;">Aucun programme pour l\'instant.<br>Crée-en un ci-dessus, ou sauvegarde une séance en cours.</div>';
  }else{
    list.innerHTML=progs.map((p,i)=>{
      const isMulti=p.days&&p.days.length;
      let detail='';
      if(isMulti){
        detail=p.days.length+' jour'+(p.days.length>1?'s':'')+' · '+p.days.map(d=>d.label).join(' / ');
      }else{
        const exs=p.exs||[];
        const exNames=exs.slice(0,3).map(e=>e.name).join(', ')+(exs.length>3?' +'+(exs.length-3):'');
        detail=exs.length+' exercice'+(exs.length>1?'s':'')+' · '+exNames;
      }
      const hasCycle=p.weeks>0;
      const curW=hasCycle?getProgCurrentWeek(p):0;
      const pct=hasCycle?Math.round(curW/p.weeks*100):0;
      const fmt_d=s=>s?new Date(s).toLocaleDateString('fr-FR',{day:'numeric',month:'short'}):'';
      // La période vient de `progPeriode` — la même fonction que la feuille imprimée (R2).
      const _per=progPeriode(p);
      const endDate=_per?new Date(_per.end):null;
      const _sansDate=hasCycle&&!p.startDate;
      /* 📅 IMPORT-IA-FIDELITE-01 — SANS DATE DE DÉBUT, ON NE SAIT PAS À QUELLE SEMAINE ON EST, ET ON NE LE DIT PAS COMME SI. `getProgCurrentWeek`
         rend 1 par repli ; l'afficher en « Semaine 1 / 4 » avec sa barre à 25 % ressemblait à un calcul, et un programme utilisé depuis un
         mois y restait figé (Michel, 02/11). Ses jumeaux (`_varianteDeLaSemaine`, la feuille imprimée) ne s'en servaient déjà pas — la
         carte était le seul consommateur à fabriquer ce faux repère. ⛔ Aucune date n'est posée à la place de la personne : « Définir »
         ouvre l'éditeur (bouton « Aujourd'hui » explicite). */
      const cycleHtml=_sansDate?`<div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-size:12px;font-weight:700;color:var(--t2);">${p.weeks} semaine${p.weeks>1?'s':''} · <span class="prog-sans-date" style="color:var(--gold);">Date de début à définir</span></span>
        <button class="btn-xs" style="min-height:34px;padding:0 12px;" onclick="event.stopPropagation();editProg(${i})">📅 Définir</button>
      </div>`:hasCycle?`<div style="margin-top:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-size:12px;font-weight:700;color:var(--t1);">Semaine ${curW} / ${p.weeks}</span>
          <div style="display:flex;align-items:center;gap:5px;">
            ${p.startDate?`<span style="font-size:11px;color:var(--t3);">${fmt_d(p.startDate)}${endDate?' → '+fmt_d(endDate.toISOString().split('T')[0]):''}</span>`:''}
            <button onclick="event.stopPropagation();shiftProgStart(${i},-1)" style="width:22px;height:22px;border-radius:5px;border:1px solid var(--sep);background:var(--bg3);color:var(--t2);font-size:13px;cursor:pointer;padding:0;line-height:1;font-family:var(--font);">−</button>
            <button onclick="event.stopPropagation();shiftProgStart(${i},1)" style="width:22px;height:22px;border-radius:5px;border:1px solid var(--sep);background:var(--bg3);color:var(--t2);font-size:13px;cursor:pointer;padding:0;line-height:1;font-family:var(--font);">+</button>
          </div>
        </div>
        <div style="height:5px;background:var(--sep);border-radius:3px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:var(--red);border-radius:3px;"></div></div>
      </div>`:'';
      return `<div class="prog-card" style="flex-direction:column;align-items:stretch;">
        <div class="prog-card-name">${isMulti?'📅 ':'📋 '}${_escNote(p.name)}${(S.programmes||[]).filter(q=>q&&q.name===p.name).length>1?` <span class="prog-homonyme" style="font-size:11px;font-weight:600;color:var(--t3);">n°${_escNote(String(p.id||('#'+(i+1))).slice(-6))}</span>`:''}</div>
        <div class="prog-card-detail">${_escNote(detail)}</div>
        <div style="display:flex;gap:6px;margin-top:10px;align-items:center;">
          <button class="btn-xs" style="flex:1;background:rgba(255,45,85,.12);border-color:rgba(255,45,85,.4);color:var(--red);" onclick="loadProg(${i})">▶ Charger</button>
          <button class="btn-xs" style="color:var(--t2);" onclick="editProg(${i})" title="Modifier">✏️</button>
          <button class="btn-xs" style="color:var(--t2);" onclick="exportProgPdf(${i})" title="Exporter en PDF">📄 PDF</button>
          ${S.premium?`<button class="btn-xs" style="color:#AF52DE;" onclick="analyzeProgIa(${i})" title="Analyser avec le Coach IA">🤖</button>`:''}
          <button class="btn-xs" style="color:var(--red);border-color:rgba(255,45,85,.3);" onclick="deleteProg(${i})" title="Supprimer">✕</button>
        </div>
        ${cycleHtml}
      </div>`;
    }).join('');
  }
  // Affiche la section "Sauvegarder" seulement si une séance est en cours
  const saveSection=document.getElementById('prog-save-section');
  if(saveSection){
    const hasExs=S.wkt&&S.wkt.exs&&S.wkt.exs.length>0;
    saveSection.style.display=hasExs?'flex':'none';
    const inp=document.getElementById('prog-name-inp');
    if(inp&&!inp.value)inp.value='';
  }
}
/* 🧩 LOT 6 / ML-A — LE DROPSET TRAVERSE LE PROGRAMME (28/09/2026).
   ⛔ DÉFAUT MESURÉ (audit Lot 6, sonde locale) : un exercice portant `ex.dropset` (posé par
   `applyDropset`) le perdait à la sauvegarde en programme ; les deux chargeurs ne le recopiaient
   pas non plus. Rechargé, le dropset n'était plus affiché et les paliers redevenaient des séries
   normales, avec un repos entre chacun. Même famille que la note (ft-v… « elle manquait ICI
   seulement ») : une copie champ par champ supprime tout ce qu'elle ne nomme pas (R4).
   ⭐ UN SEUL PROPRIÉTAIRE pour les trois sites (`saveAsProg`, `_loadProgVraiment`,
   `_loadProgDayVraiment`) — sinon la même omission revient sur l'un des trois (R2).
   ⛔ Champ présent → recopié EN ENTIER (copie profonde : aucun alias entre programme et séance,
   aucun sous-champ trié). Champ absent → rien n'est créé. `ex.dropset` n'est PAS le futur modèle
   des méthodes (série par série à terme) : c'est seulement la représentation actuelle, qu'on
   empêche de perdre. Le type de série `D` et les `groupType` drop/pyramide ne sont pas touchés.
   ➕ IMPORT-IA-FIDELITE-01 (correction C) : le MARQUEUR d'enchaînement d'un dropset IMPORTÉ (`dropChaine`) voyage par le MÊME propriétaire —
   un second recopieur serait la même omission qui a déjà coûté trois fois (R2/R4). Posé seulement quand il vaut `true` : un programme
   enregistré avant n'a pas le champ, et n'en reçoit jamais un ici. */
function _recopierDropset(src,dst){
  if(!src||!dst)return dst;
  if(src.dropChaine===true)dst.dropChaine=true;
  if(src.dropset===undefined)return dst;
  dst.dropset=JSON.parse(JSON.stringify(src.dropset));
  return dst;
}
function saveAsProg(){
  const name=(document.getElementById('prog-name-inp').value||'').trim();
  if(!name){toast('Donne un nom au programme','error');return;}
  if(!S.wkt||!S.wkt.exs||!S.wkt.exs.length){toast('Aucun exercice dans la séance','error');return;}
  if(!S.programmes)S.programmes=[];
  const prog={
    id:'p'+Date.now(),name,prescrit:true,   // D-163 : idem — ce que la séance a fait devient la prescription du 1ᵉʳ usage
    exs:S.wkt.exs.map(ex=>{
      // note conservée : sous le MÊME nom, saveAsProg REMPLACE le programme — sans elle, la
      // consigne posée dans l'éditeur serait détruite au premier « Sauvegarder » (perte silencieuse).
      /* IMPORT PDF 15/11 : `saveAsProg` est le SEUL copieur de séries d'une séance vers un programme — un champ qu'il ne recopie pas est un champ SUPPRIMÉ (R4). `vide` (« barre à vide »)
         et `restTxt` (la consigne de repos écrite) voyagent donc ici ; et la consigne n'est plus coupée à 300 en silence (le plafond de sûreté est celui de l'éditeur, jamais en dessous du texte déjà là). */
      /* ⚖️ D-164 (16/11, sonde P05) — `saveAsProg` est le SEUL copieur de séries d'une séance vers un programme : la charge garde sa SÉMANTIQUE (inconnue `null` ≠ zéro `0` ≠ « à vide » ≠ PDC / lest / assistance, `pdc` recopié tel quel).
         Avant : `kg:s.kg||0` rendait « inconnue » = « zéro », et le PDC +12 d'une série disparaissait à l'enregistrement. Un PDC écrit exclut « à vide » (jamais les deux sur une même série). */
      const o={name:ex.name,sets:ex.sets.map(s=>({kg:(_pdcDe(s)!==null?0:(s.kg===null?null:(s.kg||0))),reps:(s.reps===null?null:(s.reps||5)),maxi:!!s.maxi,type:s.type||'N',rest:_secRepos(s.rest),...(s.vide&&_pdcDe(s)===null?{vide:true}:{}),..._pdcRepris(s),...(s.restTxt?{restTxt:String(s.restTxt)}:{}),...(s.note?{note:String(s.note)}:{})}))};   // D-171 : le commentaire de la série voyage aussi (un copieur qui ne le nomme pas le supprimerait — R4). `null` reste « Non renseigné » (correction D) : on ne l'enregistre pas en 5
      if(ex.note)o.note=String(ex.note).slice(0,Math.max(_NOTE_PROG_MAX,String(ex.note).length));
      if(ex.group){o.group=ex.group;o.groupType=ex.groupType||'super';} // conserve le superset
      _recopierDropset(ex,o);                                           // LOT 6 / ML-A
      return o;
    })
  };
  const idx=S.programmes.findIndex(p=>p.name.toLowerCase()===name.toLowerCase());
  if(idx>=0){S.programmes[idx]=prog;toast('"'+name+'" mis à jour ✅','success');}
  else{S.programmes.push(prog);toast('"'+name+'" sauvegardé ✅','success');}
  persist();
  renderProgModal();
}
/* ⛔⛔ LA TROISIÈME PORTE — LA SEULE QUI NE DEMANDAIT RIEN (ft-v1099).
   Charger un programme fait `S.wkt = {…}` : ça REMPLACE la séance en cours, en mémoire ET sur
   le disque, **sans une question**. Mesuré par les vraies fonctions : 3 séries faites sur 2
   exercices → **0**, et `ft4_wkt` réécrit. *Le rechargement ne les ramène pas.*
   ⭐⭐ ET LE TÉMOIN DE COMPARAISON EST DANS CE FICHIER, À QUINZE LIGNES : « Annuler la séance »
   et « Vider la séance » détruisent EXACTEMENT la même chose et **demandent toutes les deux**.
   Trois portes vers le même effacement, deux gardées — c'est **R8**, et le texte de « Vider »
   dit même *« pratique si tu as chargé le mauvais programme »* : *l'app avait prévu l'erreur
   sans empêcher sa version destructrice.*
   ⛔ ON NE DEMANDE QUE S'IL Y A QUELQUE CHOSE À PERDRE (R29/R24) : une séance ouverte mais
   vierge — le cas de tous les jours, on charge son programme et on commence — ne pose aucune
   question. *Un garde-fou qui parle tout le temps finit par ne plus être lu.*
   ⭐ Un seul propriétaire de « y a-t-il du travail à perdre ? » (R2) : `loadProg` et
   `loadProgDay` sont deux portes du même geste, elles ne doivent pas diverger. */
/* 🧱 LOT 2 / F02 : la question « y a-t-il du travail ? » n'est plus posée ici, elle est lue chez
   `_etatTravailWkt` (R2). Avant, on ne comptait que les séries faites : un cardio ou un
   échauffement noté seul était remplacé par le programme sans un mot. */
function _travailAPerdre(){
  return _etatTravailWkt()==='TRAVAIL';
}
function _confirmerRemplacementSeance(quoi, suite){
  if(!_travailAPerdre()) return suite();
  // Ce qui part vraiment : les séries faites ET les minutes de cardio notées (LOT 2 — sinon un
  // cardio seul aurait annoncé « 0 série déjà faite »).
  const n=(S.wkt&&S.wkt.exs||[]).reduce((k,e)=>k+((e&&e.sets||[]).filter(s=>s&&s.done).length),0);
  const min=_cardioNoteMin();
  const perdu=[];
  if(n) perdu.push(n+' série'+(n>1?'s':'')+' déjà faite'+(n>1?'s':''));
  if(min>0) perdu.push(min+' min de cardio / échauffement');
  const pl=perdu.length>1 || (n>1) || (!n && min>1);   // séries et minutes : accord au féminin
  showConfirm('Remplacer la séance en cours ?',
    perdu.join(' et ')+' ser'+(pl?'ont':'a')+' perdue'+(pl?'s':'')
    +' — '+quoi+' remplace ce qui est à l\'écran. ⚠️ Rien n\'est enregistré dans ton historique : '
    +'pour garder ce travail, termine la séance d\'abord.',
    suite, 'Remplacer');
}
function loadProg(idx){
  const prog=(S.programmes||[])[idx];
  if(!prog)return;
  if(_travailAPerdre() && !(prog.days&&prog.days.length)){
    return _confirmerRemplacementSeance('« '+(prog.name||'ce programme')+' »', ()=>_loadProgVraiment(idx));
  }
  return _loadProgVraiment(idx);
}
function _loadProgVraiment(idx){
  const prog=(S.programmes||[])[idx];
  if(!prog)return;
  if(prog.days&&prog.days.length){closeProgModal();openDaySel(idx);return;}
  /* D-163 : un programme à UN SEUL jour suit la même règle que les autres (`_exsDeProgramme`, une seule copie — avant, ce chargeur recopiait la construction des séries et perdait « à vide »).
     Le programme EST le jour : sa séance porte son `progId`, « déjà suivi » = une séance faite avec ce `progId`. note : recopiée comme dans loadProgDay (elle manquait ICI seulement — trouvé 01/08). */
  _assurerIdentites(prog,null);                                  // D-163 : programme sans identifiant (d'avant) et identités des exercices / séries — posées ici, paresseusement
  S.wkt={
    date:today(),
    progLabel:prog.name,
    progId:prog.id,
    exs:_exsDeProgramme(prog.exs,_seancesDuJour(prog,prog.name,null),5)
  };
  /* 🏃 ft-v1168 — LA JUMELLE DU CARDIO AUSSI (R8). Un programme à UN SEUL jour n'a pas d'objet
     `day` : c'est le programme lui-même qui porte ses exercices. On passe donc `prog`, et le
     rattrapage par extraction fait le reste — c'est lui qui compte pour les programmes existants. */
  _cardioVersWkt(prog);
  /* 🛡️ ft-v1153 — LA JUMELLE (R8). Un programme à UN SEUL jour passe par ici, pas par
     `loadProgDay` : même besoin, même fonction, même ordre. *Poser le correctif d'un seul côté
     est précisément la faute que ce fichier passe son temps à rattraper.* */
  var _av=(typeof _avertissementsSeance==='function')?_avertissementsSeance(S.wkt.exs,'start'):[];
  persist();
  closeProgModal();
  goScreen('log',document.getElementById('nb-log'));
  renderExBlocks();
  toast('"'+prog.name+'" chargé ! 💪','success');
  if(_av.length&&typeof toast==='function') setTimeout(()=>toast(_av.join(' · '),'info'),2200);
}
function deleteProg(idx){
  if(!S.programmes)return;
  const name=S.programmes[idx].name;
  S.programmes.splice(idx,1);
  persist();renderProgModal();
  toast('"'+name+'" supprimé','info');
}
/* 🔢 Les répétitions d'un exercice sur PAPIER (feuille imprimée et PDF) : un seul propriétaire (R2). Une série « Non renseigné » (`null`) s'écrit « ? »
   — jamais « null », jamais un nombre inventé (IMPORT-IA-FIDELITE-01, correction D). Le reste est inchangé : tous pareils → « 12 », sinon « 12/10/8 ». */
function _valRepsProg(sets){
  const reps=(sets||[]).map(x=>(x&&x.reps!=null)?x.reps:'?');
  return reps.every(r=>r===reps[0])?reps[0]:reps.join('/');
}
// Impression / export PDF d'un programme — génère une feuille propre puis window.print()
// (le navigateur propose « Imprimer » ou « Enregistrer en PDF » ; sur iPhone : Partager → Imprimer → PDF)
function printProg(idx){
  const p=(S.programmes||[])[idx];if(!p)return;
  const esc=_escNote;
  const days=(p.days&&p.days.length)?p.days:[{label:p.name||'Séance',exs:p.exs||[]}];
  const scheme=(sets)=>{
    const s=sets||[];if(!s.length)return '';
    return s.length+' × '+_valRepsProg(s);
  };
  // ── UNE CASE PAR SÉRIE, pas une seule colonne « Poids » (12/08/2026) ────────────────
  // Demande de Michel : « il faut créer aussi des lignes pour l'entraînement ». Une case
  // unique ne permet de noter qu'un chiffre, alors qu'on monte en charge série après série
  // (70 · 100 · 115 · 130). C'est la feuille de salle classique : une colonne par série.
  // ⚠️ BORNÉ À 6 : au-delà, les colonnes deviennent trop étroites pour qu'on écrive dedans
  // au stylo — une case illisible ne sert à rien. Les séries au-delà se notent dans la marge.
  const nCol=Math.min(6,Math.max(1,...days.map(d=>Math.max(1,...(d.exs||[]).map(e=>(e.sets||[]).length||1)))));
  const daysHtml=days.map(d=>{
    const exRows=(d.exs||[]).map(e=>{
      let sc=scheme(e.sets);
      if(sc&&/gainage|planche/i.test(e.name))sc=sc.replace(/(\d+)$/,'$1 s'); // gainage = secondes
      // LA CONSIGNE ÉCRITE À LA CRÉATION DU PROGRAMME S'IMPRIME (2ᵉ demande de Michel).
      // Elle existait dans l'éditeur (`prog-note-…`) et n'atteignait pas le papier — donc
      // elle n'existait pas là où on en a besoin : à la salle, la barre dans les mains.
      const note=e.note?'<div class="prt-note">'+esc(e.note)+'</div>':'';
      const n=Math.min(nCol,(e.sets||[]).length||1);
      const cases=Array.from({length:nCol},(_,i)=>'<td class="w'+(i<n?'':' off')+'"></td>').join('');
      return '<tr><td class="ex">'+esc(e.name)+note+'</td><td class="c">'+sc+'</td>'+cases+'</tr>';
    }).join('');
    const th=Array.from({length:nCol},(_,i)=>'<th class="w">'+(i+1)+'</th>').join('');
    // ── LA FIGURINE DU JOUR — ce que ce jour travaille, vu d'un coup d'œil ────────────
    // Le calcul est le nôtre (`_mscScores`), donc la feuille dit exactement ce que dit
    // l'app : pas de 2ᵉ vérité sur le papier (R1).
    // ⚠️ Silence si rien n'est reconnu : ni figurine grise, ni focus inventé (R29).
    let fig='',focus='';
    try{
      const _s=_mscScoresPlan(d.exs);
      if(Object.keys(_s.sc||{}).length){
        fig='<figure class="prt-fig">'+_mscSVGprint(_s)+'</figure>';
        const f=_mscFocus(_s,3);
        if(f)focus='<span class="prt-focus">'+esc(f)+'</span>';
      }
    }catch(e){}
    return '<section class="prt-day">'+
             '<div class="prt-dayh">'+fig+'<div class="prt-dayt"><h3>'+esc(d.label||'Séance')+'</h3>'+focus+'</div></div>'+
             '<table><thead><tr><th>Exercice</th><th class="c">Séries × Reps</th>'+th+'</tr></thead><tbody>'+exRows+'</tbody></table>'+
           '</section>';
  }).join('');
  // Légende du code couleur de la figurine. Elle explique la CONVENTION (principal /
  // secondaire), pas la liste des muscles — ceux-là sont déjà nommés jour par jour.
  /* ⚠️ LES PASTILLES SONT DES SVG, PAS DES FONDS CSS (13/08/2026).
     Constaté en produisant le rendu fonds coupés : la figurine, elle, garde ses couleurs
     — un `fill` SVG est du CONTENU, il s'imprime toujours. Des pastilles en `background`
     devenaient au contraire trois anneaux vides identiques : la légende mourait alors que
     ce qu'elle explique survivait. Elles reprennent donc exactement les couleurs de
     `_MSC_PRINT_COL`, sans les recopier (R2). */
  const past=c=>'<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="'+c[0]+'" stroke="'+c[1]+'" stroke-width="1.5"/></svg>';
  const legende='<div class="prt-leg">'+
    '<span>'+past(_MSC_PRINT_COL.prim)+'Muscle principal</span>'+
    '<span>'+past(_MSC_PRINT_COL.sec )+'Muscle secondaire</span>'+
    '<span>'+past(_MSC_PRINT_COL.off )+'Non sollicité</span></div>';
  // Les champs qu'on remplit au stylo en haut de la feuille — sans eux, deux tirages du
  // même programme sont indiscernables une fois posés sur le banc.
  /* ── LA PÉRIODE DU PROGRAMME S'IMPRIME (13/08/2026, demande de Michel) ───────────────
     « la date de début du programme et la date de fin avec le nombre de semaines ».
     ⚠️ CE QUE L'APP SAIT, ELLE L'ÉCRIT ; CE QU'ELLE NE SAIT PAS, ELLE LE LAISSE EN BLANC.
     Faire remplir au stylo une date que le programme connaît déjà serait absurde — et
     imprimer une échéance inventée pour un programme sans dates le serait plus encore
     (R29). Un programme sans période garde donc l'ancienne case « Semaine ___ / ___ ».
     La case « Date » du jour reste dans les deux cas : c'est la date de LA SÉANCE qu'on
     note (on tire la même feuille plusieurs fois), pas celle du bloc. */
  const per=progPeriode(p);
  const jm=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});};
  const bloc=per
    ? '<span class="prt-per"><b>Du '+jm(per.start)+' au '+jm(per.end)+'</b> · '+per.weeks+' semaine'+(per.weeks>1?'s':'')+'</span>'
    : '<span>Semaine <i class="s"></i> / <i class="s"></i></span>';
  const meta='<div class="prt-meta">'+bloc+'<span>Date <i></i></span><span>Poids du corps <i></i> kg</span></div>';
  const sub=p.beginner?('Parcours débutant — Étape 1'+(p.bgFreq?' · '+p.bgFreq+' séances/semaine':'')):'';
  const area=document.getElementById('print-area');if(!area)return;
  area.innerHTML='<div class="prt-doc">'+
    '<div class="prt-h"><span class="prt-logo">FORCE TRACKER</span><span class="prt-name">'+esc(p.name)+'</span></div>'+
    '<div class="prt-sub">'+(sub||'Programme d\'entraînement')+'</div>'+
    meta+
    daysHtml+
    // Les 3 blocs du bas. « Notes » manquait : à la salle on a toujours quelque chose à
    // noter (une douleur, un réglage de machine) et on l'écrivait dans la marge.
    '<div class="prt-bas">'+
      '<div class="prt-bloc"><h4>Règle de progression</h4>'+
        '<p>Quand tu réussis <b>toutes</b> tes séries proprement :</p>'+
        '<p><b>+2,5 kg</b> haut du corps &nbsp;·&nbsp; <b>+5 kg</b> jambes</p></div>'+
      '<div class="prt-bloc"><h4>Notes</h4><i></i><i></i><i></i></div>'+
      '<div class="prt-bloc"><h4>Légende</h4>'+legende+'</div>'+
    '</div>'+
    '<div class="prt-foot"><span>Une case par série : note la charge de chaque série au fur et à mesure.</span>'+
      '<span class="prt-contact">'+PDF_CONTACT.replace(' · ','<br>')+'</span></div>'+
    '</div>';
  window.print();
}

// ── Vrai PDF (jsPDF hébergé en local → marche hors-ligne) ──────
// Charge la lib à la demande depuis ./lib (précachée par le SW), génère un vrai
// fichier PDF, puis feuille de partage iPhone (navigator.share) ou téléchargement.
let _jspdfLoad=null;
function _loadJsPdf(){
  if(window.jspdf&&window.jspdf.jsPDF)return Promise.resolve();
  if(_jspdfLoad)return _jspdfLoad;
  const load=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));document.head.appendChild(s);});
  _jspdfLoad=load('./lib/jspdf.umd.min.js').then(()=>load('./lib/jspdf.plugin.autotable.min.js')).catch(e=>{_jspdfLoad=null;throw e;});
  return _jspdfLoad;
}
// Logo Force Tracker en dataURL (pour l'en-tête des PDF) — chargé une fois, échec silencieux.
let _logoDataUrl=null,_logoTried=false;
function _loadLogoDataURL(){
  if(_logoDataUrl||_logoTried)return Promise.resolve(_logoDataUrl);
  return new Promise(res=>{
    const img=new Image();
    img.onload=()=>{ _logoTried=true; try{
      const MAX=120,sc=Math.min(1,MAX/Math.max(img.naturalWidth||MAX,img.naturalHeight||MAX));
      const c=document.createElement('canvas');c.width=Math.round((img.naturalWidth||MAX)*sc);c.height=Math.round((img.naturalHeight||MAX)*sc);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);_logoDataUrl=c.toDataURL('image/png');
    }catch(e){_logoDataUrl=null;} res(_logoDataUrl); };
    img.onerror=()=>{ _logoTried=true; res(null); };
    img.src='./force-tracker-logo-final.png';
  });
}
// Contact affiché en pied de PDF
const PDF_CONTACT='forcetracker.app@gmail.com · michdu75-commits.github.io/forcetracker';

/* ─── IDENTITÉ DES PDF — UNE SEULE SOURCE (12/08/2026) ────────────────────────────────
   AVANT : les 4 exports (chat de Milo, étude du corps, rapport PT-001, programme)
   dessinaient CHACUN leur en-tête, avec les mêmes 6 lignes recopiées. Quatre copies de la
   même chose divergent toujours — la seule question est quand (R2). Elles partagent donc
   maintenant la palette, l'en-tête et le pied.
   Les couleurs sont celles du MODE CLAIR de l'app (--red #D91843, --gold #CC8800), les
   mêmes que la feuille d'impression de ft-v838 : un PDF de Force Tracker doit se
   reconnaître, qu'il sorte de l'imprimante ou de jsPDF. */
const PDF_COL={
  rouge:[217,24,67],      // --red (mode clair)
  or:[204,136,0],         // --gold
  encre:[18,18,30],       // --t1
  gris:[74,74,106],       // --t2
  pale:[136,136,170],     // --t3
  zebre:[246,246,249],    // --bg2 — fond des lignes alternées
  filet:[220,221,228]     // --bg3 — séparateurs de tableau
};
/* En-tête commun. Rend le Y où le contenu peut commencer.
   ⚠️ Le double filet (rouge épais + or fin) porte l'identité SANS aucun aplat : c'est la
   même règle qu'en ft-v838 — une bordure s'imprime toujours, un fond peut être désactivé. */
async function _pdfEntete(doc,{titre,sousTitre,droite,M}={}){
  const W=doc.internal.pageSize.getWidth(); M=M||44;
  let hx=M;
  try{ const logo=await _loadLogoDataURL();
       if(logo){ doc.addImage(logo,'PNG',M,22,34,34); hx=M+44; } }catch(e){}
  doc.setFont('helvetica','bold');doc.setFontSize(12.5);doc.setTextColor(...PDF_COL.rouge);
  doc.text('FORCE TRACKER',hx,40);
  if(sousTitre){ doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.setTextColor(...PDF_COL.gris);
                 doc.text(sousTitre,hx,54); }
  if(titre){ doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(...PDF_COL.encre);
             doc.text(titre,W-M,40,{align:'right'}); }
  if(droite){ doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(...PDF_COL.gris);
              doc.text(droite,W-M,titre?55:40,{align:'right'}); }
  const yF=sousTitre?64:60;
  doc.setLineWidth(1.8);doc.setDrawColor(...PDF_COL.rouge);doc.line(M,yF,W-M,yF);
  doc.setLineWidth(.8); doc.setDrawColor(...PDF_COL.or);   doc.line(M,yF+2.6,W-M,yF+2.6);
  return yF+22;
}
/* Pied commun, posé sur TOUTES les pages — à appeler en dernier, quand leur nombre est connu. */
function _pdfPied(doc,{M,mention}={}){
  const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(); M=M||44;
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);
    doc.setLineWidth(.8);doc.setDrawColor(...PDF_COL.or);doc.line(M,H-34,W-M,H-34);
    doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(...PDF_COL.pale);
    doc.text(PDF_CONTACT,M,H-23);
    doc.text('Page '+i+'/'+n,W-M,H-23,{align:'right'});
    if(mention){ doc.setFont('helvetica','italic');doc.setFontSize(7);
                 doc.text(mention,M,H-14); }
  }
}
async function exportProgPdf(idx){
  const p=(S.programmes||[])[idx];if(!p)return;
  toast('Génération du PDF…','info');
  try{ await _loadJsPdf(); }
  catch(e){ toast('PDF indisponible ici — on passe par l\'impression','info'); printProg(idx); return; }
  try{
    const {jsPDF}=window.jspdf;
    const doc=new jsPDF({unit:'pt',format:'a4'});
    const W=doc.internal.pageSize.getWidth(), M=40;
    const sub=p.beginner?('Parcours débutant — Étape 1'+(p.bgFreq?' · '+p.bgFreq+' séances/semaine':'')):'Programme d\'entraînement';
    let y=await _pdfEntete(doc,{titre:(p.name||'Programme'),sousTitre:sub,M});
    // Les champs à remplir au stylo — mêmes que la feuille d'impression (ft-v839).
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(...PDF_COL.gris);
    doc.text('Date',M,y); doc.text('Poids du corps',M+120,y); doc.text('Semaine',M+270,y);
    doc.setLineWidth(.6);doc.setDrawColor(...PDF_COL.pale);
    doc.line(M+26,y+2,M+110,y+2); doc.line(M+188,y+2,M+258,y+2); doc.line(M+318,y+2,M+392,y+2);
    y+=18;
    const days=(p.days&&p.days.length)?p.days:[{label:p.name||'Séance',exs:p.exs||[]}];
    // UNE COLONNE PAR SÉRIE (ft-v839) — voir la même décision dans `printProg` : on monte
    // en charge série après série, une case unique ne permettait d'en noter qu'une.
    const nCol=Math.min(6,Math.max(1,...days.map(d=>Math.max(1,...(d.exs||[]).map(e=>(e.sets||[]).length||1)))));
    days.forEach(d=>{
      const body=(d.exs||[]).map(e=>{
        const s=e.sets||[];
        let sc=s.length?(s.length+' × '+_valRepsProg(s)):'';
        if(sc&&/gainage|planche/i.test(e.name))sc=String(sc).replace(/(\d+)$/,'$1 s');
        // La consigne saisie dans l'éditeur de programme s'imprime SOUS le nom : elle sert
        // à la salle, pas dans l'app (2ᵉ demande de Michel, 12/08).
        const nom=e.note?(e.name+'\n'+e.note):e.name;
        return [nom,sc].concat(Array.from({length:nCol},()=>''));
      });
      const colStyles={1:{halign:'center',cellWidth:82}};
      for(let i=0;i<nCol;i++) colStyles[2+i]={halign:'center',cellWidth:34};
      doc.autoTable({
        startY:y, margin:{left:M,right:M},
        head:[
          [{content:(d.label||'Séance'),colSpan:2+nCol,styles:{halign:'left',fillColor:PDF_COL.zebre,textColor:PDF_COL.rouge,fontStyle:'bold',fontSize:11.5}}],
          ['Exercice','Séries × Reps'].concat(Array.from({length:nCol},(_,i)=>String(i+1)))
        ],
        body,
        styles:{fontSize:9.5,cellPadding:4.5,overflow:'linebreak',textColor:PDF_COL.encre,
                lineColor:PDF_COL.filet,lineWidth:{bottom:0.5}},
        headStyles:{fillColor:PDF_COL.zebre,textColor:PDF_COL.rouge,fontStyle:'bold',fontSize:8.5,
                    lineColor:PDF_COL.rouge,lineWidth:{bottom:1.2}},
        alternateRowStyles:{fillColor:[250,250,252]},
        columnStyles:colStyles,
        theme:'plain',                       // aucune cloison verticale (règle de ft-v838)
        // La consigne, 2ᵉ ligne de la cellule, en or et en italique — comme sur la feuille.
        didParseCell:h=>{ if(h.section==='body'&&h.column.index===0&&/\n/.test(h.cell.raw||'')) h.cell.styles.cellPadding={top:4.5,bottom:4.5,left:4.5,right:4.5}; },
        didDrawCell:h=>{
          if(h.section!=='body'||h.column.index<2) return;
          // le trait pointillé où l'on écrit la charge de CETTE série
          const ex=(d.exs||[])[h.row.index], n=ex?((ex.sets||[]).length||1):0;
          doc.setLineWidth(.7);
          if(h.column.index-2 < n){ doc.setDrawColor(139,141,160); doc.setLineDashPattern([1.6,1.6],0); }
          else { doc.setDrawColor(236,236,241); doc.setLineDashPattern([],0); }
          const yb=h.cell.y+h.cell.height-3.5;
          doc.line(h.cell.x+3,yb,h.cell.x+h.cell.width-3,yb);
          doc.setLineDashPattern([],0);
        }
      });
      y=doc.lastAutoTable.finalY+15;
    });
    doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(...PDF_COL.gris);
    doc.text(doc.splitTextToSize('Une case par série : note la charge de chaque série au fur et à mesure. Progression : quand tu réussis toutes tes séries proprement, ajoute +2,5 kg (haut du corps) ou +5 kg (jambes) la fois suivante.',W-2*M),M,y+6);
    _pdfPied(doc,{M});
    const fname=((p.name||'programme').replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,''))+'.pdf';
    const blob=doc.output('blob');
    const file=new File([blob],fname,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{ await navigator.share({files:[file]}); return; }
      catch(err){ if(err&&err.name==='AbortError')return; }
    }
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=fname;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1500);
    toast('PDF enregistré 📄','success');
  }catch(e){ console.warn('[FT pdf]',e); toast('Souci PDF — on passe par l\'impression','error'); printProg(idx); }
}
function editProg(idx){
  const prog=(S.programmes||[])[idx];
  if(!prog)return;
  _editProgIdx=idx;
  _editProgData=JSON.parse(JSON.stringify(prog));
  _renderProgEdit();
  _ouvrirProgEdit();
}
/* ✏️ LA FENÊTRE S'OUVRE PAR UN SEUL CHEMIN (mission « import PDF », 15/11/2026 — lot C).
   Les trois portes de l'éditeur (modifier un programme, en créer un, revenir du sélecteur d'exercices) ouvraient la fenêtre chacune de leur côté,
   APRÈS l'avoir dessinée. Or une fenêtre fermée (`display:none`) répond « 0 » à toute mesure : la hauteur des champs 💬 se réglait donc sur du
   vide — 24 px mesurés pour un commentaire qui en demande 294. ⛔ Le commentaire importé était alors lu sur UNE ligne, le reste caché.
   👉 La mesure se refait ICI, fenêtre ouverte : c'est le seul moment où `scrollHeight` dit la vérité (et le rendu la refait aussi, pour les
   re-dessins faits fenêtre ouverte : ajout d'une série, bascule, superset). */
function _ouvrirProgEdit(){
  document.getElementById('ov-prog-edit').classList.add('open');
  _ajusterNotesProg();
}
function _ajusterNotesProg(){
  const el=document.getElementById('prog-edit-content');if(!el)return;
  el.querySelectorAll('textarea[id^="prog-note-"],textarea[id^="prog-snote-"]').forEach(ta=>{ta.style.height='auto';ta.style.height=ta.scrollHeight+'px';});
}
/* ⭐⭐ CRÉER UN PROGRAMME DEPUIS ZÉRO (25/08/2026) — la porte qui manquait.
   AVANT, il n'existait AUCUN chemin pour créer un programme : la modale « Mes Programmes »
   ne proposait que « 💾 Sauvegarder comme programme », c'est-à-dire qu'il fallait d'abord
   monter une SÉANCE complète à la main pour obtenir un PROGRAMME. L'éditeur, lui, existait
   déjà en entier (`_renderProgEdit`) — mais il n'était atteignable que par le ✏️ d'un
   programme DÉJÀ créé. *Une porte manquait, pas une fonctionnalité* (R13 : on n'écrit pas
   un 2ᵉ éditeur, on ouvre celui qui est là).

   ⛔⛔ RIEN N'EST ÉCRIT TANT QU'ON N'A PAS SAUVEGARDÉ, et c'est ce qui rend l'annulation
   propre : on pointe `_editProgIdx` sur un index qui N'EXISTE PAS ENCORE (la longueur du
   tableau). `saveProgEdit` fait `S.programmes[_editProgIdx]=…` — sur cet index-là, ça AJOUTE.
   Si la personne ferme sans sauvegarder, `closeProgEdit` remet l'index à -1 et il ne reste
   RIEN : pas de programme fantôme à moitié rempli dans sa liste. */
function creerProgramme(){
  if(!S.programmes)S.programmes=[];
  closeProgModal();
  _editProgIdx=S.programmes.length;          // index encore libre → « sauvegarder » ajoutera
  _editProgData={id:'p'+Date.now(), name:'', prescrit:true, exs:[]};   // D-163 : un programme créé à la main suit la même règle qu'un programme importé (les valeurs écrites font foi au 1ᵉʳ usage)
  _renderProgEdit();
  _ouvrirProgEdit();
  // Le nom est le seul champ obligatoire : on y met le curseur, sauf sur mobile où le
  // clavier masquerait l'éditeur qu'on vient d'ouvrir (même raison qu'au sélecteur).
  const n=document.getElementById('prog-edit-name');
  if(n&&!('ontouchstart' in window))setTimeout(()=>n.focus(),120);
}
function _renderProgEdit(){
  const d=_editProgData;if(!d)return;
  const nameInp=document.getElementById('prog-edit-name');
  if(nameInp)nameInp.value=d.name;
  const el=document.getElementById('prog-edit-content');if(!el)return;
  const isMulti=d.days&&d.days.length;
  const cycleSection=`<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:14px;">
    <div style="font-size:11px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">📅 Cycle</div>
    <div style="display:flex;gap:8px;">
      <div style="flex:1;">
        <div style="font-size:12px;color:var(--t3);margin-bottom:4px;">Durée (sem.)</div>
        <input id="prog-edit-weeks" type="number" min="1" max="52" value="${d.weeks||''}" placeholder="ex: 7" style="width:100%;background:var(--bg2);border:1px solid var(--sep);border-radius:8px;padding:9px 6px;color:var(--t1);font-size:15px;font-weight:700;font-family:var(--font);outline:none;text-align:center;box-sizing:border-box;">
      </div>
      <div style="flex:2;">
        <div style="font-size:12px;color:var(--t3);margin-bottom:4px;">Date de début</div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="prog-edit-start" type="date" value="${d.startDate||''}" oninput="_progStartHint()" style="flex:1;min-width:0;background:var(--bg2);border:1px solid var(--sep);border-radius:8px;padding:9px 8px;color:var(--t1);font-size:14px;font-family:var(--font);outline:none;box-sizing:border-box;-webkit-appearance:none;">
          <button type="button" id="prog-edit-today" class="btn-xs" style="min-height:40px;padding:0 10px;white-space:nowrap;" onclick="_progStartAujourdhui()">Aujourd'hui</button>
        </div>
        <div id="prog-edit-start-hint" style="font-size:11px;color:var(--gold);margin-top:4px;line-height:1.35;">${d.startDate?'':'Sans date de début, la semaine n\'avance pas. Choisis une date, ou touche « Aujourd\'hui ».'}</div>
      </div>
    </div>
  </div>`;
  const _nbMaxi=(typeof _isNutriBeta==='function')&&_isNutriBeta(); // « maxi » reps réservé aux testeurs pour l'instant
  // un texte venu du document (consigne de repos, nom de type…) entre dans un ATTRIBUT : les guillemets aussi sont échappés (avant : seuls & < >)
  const _aq=x=>_escNote(String(x==null?'':x)).replace(/"/g,'&quot;');
  const exCard=(ex,di,ei)=>{
    const sets=ex.sets||[];
    const nextEx=_progEditEx(di,ei+1);
    const hasNext=!!nextEx;
    const linkedNext=hasNext&&ex.group&&ex.group===nextEx.group;
    const inSuper=!!ex.group;
    const _noteOuverte=sets.some(x=>x&&x.note)||_peNotes.has(di+'-'+ei);   // D-171 : les commentaires PAR SÉRIE se déplient à la demande — et restent dépliés dès qu'une série en porte un (jamais cachés)
    const dayLen=(_progDayExs(di)||[]).length;
    return`<div class="prog-ex-card" data-di="${di}" data-ei="${ei}" style="padding:9px 11px;background:var(--bg3);border-radius:10px;margin-bottom:${linkedNext?'2px':'6px'};${inSuper?'box-shadow:inset 3px 0 0 var(--orange);':''}">
    <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px;">
      ${dayLen>1?_progGripHtml(di,ei):''}
      ${_progExThumb(ex.name)}
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_escNote(ex.name)}</div>
        ${inSuper?'<div style="font-size:10px;color:var(--orange);font-weight:800;letter-spacing:.03em;">⚡ SUPERSET</div>':''}
      </div>
      <button onclick="_removeExFromProgEdit(${di},${ei})" style="background:none;border:none;color:var(--t3);font-size:20px;line-height:1;cursor:pointer;padding:2px 4px;flex-shrink:0;">×</button>
    </div>
    <div class="pe-hdr${_nbMaxi?'':' pe-nomax'}">
      <span data-h="num" title="Numéro de la série — touche le numéro d'une série (dès la 2ᵉ) pour la monter d'un cran">N°</span><span data-h="type" title="Type de série — touche la pastille d'une série pour le changer">Type</span><span data-h="kg" class="pe-h2">Charge kg</span><span data-h="reps"${_nbMaxi?' class="pe-h2"':''}>Reps</span><span data-h="rest" title="Repos en secondes">Repos s</span><span></span>
    </div>
    ${sets.some(s=>s&&s.reps===null)?`<div style="font-size:11px;line-height:1.35;color:var(--gold);padding:0 2px 5px;">${REPS_NON_RENSEIGNE} : le document n'écrit pas les répétitions — complète-les ici, ou à la séance.</div>`:''}
    ${sets.map((s,si)=>{
      /* ✏️ UNE LIGNE PAR SÉRIE, TOUTES SES PRESCRIPTIONS (mission « import PDF », 15/11/2026 — lot C) : N° · type · charge · « à vide » · reps · max · repos · ×.
         Le type et la charge existaient dans les données (`sets[i] = {kg, reps, type, rest, restTxt?, maxi?, vide?}`) mais l'éditeur ne les montrait pas : on les lisait
         à la séance, on ne pouvait ni les voir ni les corriger avant. ⭐ Le TYPE est la pastille de la séance (`.tbtn`, mêmes couleurs, mêmes modes daltoniens) ; la
         bascule « vide » est le jumeau de « max » (même classe `.pe-tg`, même code, R13). ⛔ Le rendu n'écrit RIEN dans les données : une série sans `type` s'affiche
         « N » sans se voir donner un type. */
      const ty=String(s.type||'N'), tl=ty==='D'?'Palier de dropset':(SET_TYPE_LABELS[ty]||ty);
      return `<div class="pe-row${_nbMaxi?'':' pe-nomax'}" data-si="${si}">
      ${si>0?`<button type="button" data-ch="num" class="pe-num pe-up" onclick="_moveProgSet(${di},${ei},${si})" title="Touche pour monter la série ${si+1} d'un cran" aria-label="Monter la série ${si+1} d'un cran">${si+1}</button>`:`<span data-ch="num" class="pe-num">${si+1}</span>`}
      <button type="button" data-ch="type" class="tbtn pe-ty ${/^[NÉXWEDM]$/.test(ty)?ty:''}" onclick="_setProgSetType(${di},${ei},${si})" title="${_aq(tl)} — touche pour changer le type" aria-label="Série ${si+1} : ${_aq(tl)} — touche pour changer le type">${_aq(ty.slice(0,2))}</button>
      <input data-ch="kg" class="pe-in" type="text" inputmode="decimal" step="0.5" value="${s.kg>0?s.kg:''}" placeholder="${_pdcDe(s)!==null?_pdcTxt(s.pdc):(s.vide?'à vide':'kg')}"${s.vide?' data-vide="1"':''} title="${_pdcDe(s)!==null?'Charge au poids du corps (choisie à la séance) : taper des kilos la remplace':'Charge en kg (virgule ou point) — vide : charge non renseignée'}" aria-label="Série ${si+1} : charge en kilos" onfocus="this.select()" onchange="_setProgSetKg(${di},${ei},${si},this.value,this)">
      <button type="button" data-ch="vide" class="pe-tg" aria-pressed="${s.vide?'true':'false'}" onclick="_toggleProgSetVide(${di},${ei},${si})" title="Charge « à vide » (barre à vide), comme le document l'écrit" aria-label="Série ${si+1} : à vide">vide</button>
      ${(_nbMaxi&&s.maxi)
        ? `<div data-ch="reps" class="pe-maxi" onclick="_toggleProgSetMaxi(${di},${ei},${si})" title="Répétitions au maximum — touche pour revenir à un nombre">maxi</div>`
        : `<input data-ch="reps" type="number" min="1" inputmode="numeric" value="${s.reps||''}" class="pe-in${s.reps===null?' reps-nr':''}"${s.reps===null?` placeholder="?" title="${REPS_NON_RENSEIGNE} — le document n'écrit pas les répétitions"`:''} aria-label="Série ${si+1} : répétitions" onchange="_setProgSetReps(${di},${ei},${si},this.value)">`}
      ${_nbMaxi?`<button type="button" data-ch="max" class="pe-tg" aria-pressed="${s.maxi?'true':'false'}" onclick="_toggleProgSetMaxi(${di},${ei},${si})" title="Nombre max de répétitions" aria-label="Série ${si+1} : maximum de répétitions">max</button>`:''}
      <input data-ch="rest" class="pe-in" type="number" min="0" step="5" inputmode="numeric" value="${s.rest||''}" placeholder="${s.restTxt&&!s.rest?_aq(s.restTxt):_defRestForType(s.type)}" title="Repos en secondes${s.rest>0?' ('+_fmtRest(s.rest)+')':''}${s.restTxt?' — consigne écrite : '+_aq(s.restTxt):''}" aria-label="Série ${si+1} : repos en secondes" onchange="_setProgSetRest(${di},${ei},${si},this.value)">
      <button type="button" data-ch="supprimer" class="pe-x" onclick="_removeProgSet(${di},${ei},${si})" title="Retirer la série" aria-label="Retirer la série ${si+1}">×</button>
    </div>${_hintReposEcrit(sets,si)}${_noteOuverte?`<div class="pe-snote" data-si="${si}"><span aria-hidden="true">💬</span><textarea id="prog-snote-${di}-${ei}-${si}" data-ch="note" rows="1" placeholder="Commentaire de la série ${si+1} (réglage, sensation, consigne…)" aria-label="Série ${si+1} : commentaire" oninput="_setProgSetNote(${di},${ei},${si},this.value);this.style.height='auto';this.style.height=this.scrollHeight+'px'">${_escNote(s.note||'')}</textarea></div>`:''}`;}).join('')}
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:5px;">
      <button onclick="_addProgSet(${di},${ei})" style="padding:5px 12px;background:transparent;border:1px dashed var(--sep);border-radius:8px;color:var(--t2);font-size:12px;cursor:pointer;">+ série</button>
      ${sets.some(x=>x&&x.note)?'':`<button type="button" data-ch="notes-serie" aria-pressed="${_noteOuverte?'true':'false'}" onclick="_togglePeNotes(${di},${ei})" style="padding:5px 12px;border-radius:8px;font-size:12px;cursor:pointer;background:${_noteOuverte?'var(--bg2)':'transparent'};border:1px ${_noteOuverte?'solid var(--sep)':'dashed var(--sep)'};color:var(--t2);">💬 ${_noteOuverte?'Masquer les commentaires de série':'Commentaire par série'}</button>`}
      ${hasNext?`<button onclick="_toggleProgSuperset(${di},${ei})" style="padding:5px 12px;border-radius:8px;font-size:12px;cursor:pointer;background:${linkedNext?'rgba(255,109,0,.14)':'transparent'};border:1px ${linkedNext?'solid var(--orange)':'dashed var(--sep)'};color:${linkedNext?'var(--orange)':'var(--t2)'};">⚡ ${linkedNext?'En superset ✓':'Superset avec le suivant'}</button>`:''}
    </div>
    <div style="display:flex;align-items:flex-start;gap:6px;margin-top:6px;padding-top:4px;border-top:1px dashed var(--sep);">
      <span style="font-size:13px;color:var(--t3);padding-top:5px;flex-shrink:0;">💬</span>
      <textarea id="prog-note-${di}-${ei}" rows="1" placeholder="Commentaire / consigne (ex : dos calé, cran 4, prise serrée…)" oninput="_setProgExNote(${di},${ei},this.value);this.style.height='auto';this.style.height=this.scrollHeight+'px'" style="flex:1;resize:none;overflow:hidden;border:none;background:transparent;color:var(--t2);font-size:12px;font-family:inherit;padding:4px 2px;line-height:1.4;min-height:24px;outline:none;caret-color:var(--red);">${(ex.note||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</textarea>
    </div>
  </div>`;};
  const addBtn=(di)=>`<button onclick="_openExPickerForProg(${di})" style="width:100%;padding:10px;background:transparent;border:1px dashed var(--sep);border-radius:10px;color:var(--t2);font-size:13px;cursor:pointer;margin-top:2px;">+ Ajouter un exercice</button>`;
  // Bouton « rattacher » (VM) — dans l'éditeur, pas sur la carte (évite d'empiler les boutons)
  const cleanupBtn=`<button onclick="_cleanProgEditExercises()" class="btn btn-bg2" style="width:100%;padding:10px;font-size:13px;margin-bottom:14px;">🧹 Rattacher les exercices reconnus (évite les doublons)</button>`;
  if(isMulti){
    el.innerHTML=cleanupBtn+cycleSection+d.days.map((day,di)=>`<div style="margin-bottom:16px;">
      <input value="${_escNote(day.label||'Jour '+(di+1)).replace(/"/g,'&quot;')}" onchange="_setProgDayLabel(${di},this.value)" title="Renomme la séance" style="width:100%;font-size:11px;font-weight:800;color:var(--red);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;background:transparent;border:none;border-bottom:1px dashed var(--sep);padding:2px 0;font-family:inherit;">
      ${(day.exs||[]).map((ex,ei)=>exCard(ex,di,ei)).join('')}
      ${addBtn(di)}
    </div>${di<d.days.length-1?'<hr style="border:none;border-top:1px solid var(--sep);margin:0 0 16px;">':''}`).join('');
  }else{
    el.innerHTML=cleanupBtn+cycleSection+(d.exs||[]).map((ex,ei)=>exCard(ex,0,ei)).join('')+addBtn(0);
  }
  // Un commentaire existant peut faire plusieurs lignes : ajuste la hauteur des champs 💬 au rendu — et à l'OUVERTURE de la fenêtre (`_ouvrirProgEdit`) : fermée, elle ne mesure rien
  _ajusterNotesProg();
}
// VM sur un programme DÉJÀ enregistré (dans l'éditeur) : rattache les exos aux références EXLIB
// (palier auto ≥90 uniquement → sûr). N'écrit que dans la copie d'édition → validé par « Enregistrer ».
function _cleanProgEditExercises(){
  if(!_editProgData||typeof _matchExercise!=='function'){toast('Indisponible','error');return;}
  let n=0;
  const doEx=ex=>{ if(!ex||!ex.name)return; let r; try{r=_matchExercise(ex.name);}catch(e){return;}
    if(r&&r.match&&r.tier==='auto'&&r.match!==ex.name){ ex.name=r.match; n++; } };
  if(_editProgData.days&&_editProgData.days.length) _editProgData.days.forEach(day=>(day.exs||[]).forEach(doEx));
  else (_editProgData.exs||[]).forEach(doEx);
  if(n){ _renderProgEdit(); toast(n+' exercice'+(n>1?'s':'')+' rattaché'+(n>1?'s':'')+' — 💾 enregistre pour valider','success'); }
  else toast('Aucun doublon évident à rattacher 👍','info');
}
/* 📝 LA CONSIGNE DE REPOS D'ORIGINE, VISIBLE DANS L'ÉDITEUR (IMPORT PDF, 08/11/2026 : « conserver la consigne d'origine et permettre sa modification »).
   Le chiffre proposé à l'import (la borne basse d'une plage) est dans le champ et se change ; le TEXTE du document (`restTxt`) reste lisible sous la série.
   Une seule ligne pour une suite de séries qui portent le même texte (« séries 6 à 8 »), pas une ligne par série. Affichage seul : rien n'est écrit. */
function _hintReposEcrit(sets,si){
  const t=sets&&sets[si]&&sets[si].restTxt;
  if(!t)return '';
  if(si>0&&sets[si-1]&&sets[si-1].restTxt===t)return '';         // la suite a déjà sa ligne
  let j=si; while(j+1<sets.length&&sets[j+1]&&sets[j+1].restTxt===t)j++;
  return `<div style="font-size:10.5px;line-height:1.35;color:var(--gold);padding:0 2px 4px 38px;">⚑ repos écrit dans le document : « ${_escNote(t)} »${j>si?' (séries '+(si+1)+' à '+(j+1)+')':''}${sets[si].rest>0?' · proposé : '+_fmtRest(sets[si].rest):''}</div>`;
}
// Repos par défaut selon le type de série (pour le placeholder de l'éditeur)
/* ⚠️ LA JUMELLE (R8, 31/08/2026) — ce placeholder de l'éditeur de programmes annonçait **90 s**
   pour une série normale, alors que la séance applique le repos RÉGLÉ par la personne (mesuré :
   130 s sur le profil de Michel). *Deux endroits pour la même règle, et ils avaient déjà divergé*
   (R2). Les autres valeurs sont bien celles de `restByType`.
   ⚠️ Le placeholder ne peut pas connaître la charge du palier (on édite un programme, pas une
   série en cours) : il annonce donc le repos d'échauffement de base, comme avant. */
function _defRestForType(type){
  const _n=reposDefaut();                              // ⏱️ un seul propriétaire (state.js, ft-v1195)
  return type==='É'||type==='W'?_REPOS_PALIER.leger:((type==='X'||type==='E')?240:(type==='D'?20:_n));
}
// Formate des secondes en 1'30 / 45s (affichage type PDF)
function _fmtRest(sec){sec=parseInt(sec)||0;if(sec<=0)return'';if(sec<60)return sec+'s';const m=Math.floor(sec/60),s=sec%60;return m+"'"+String(s).padStart(2,'0');}
// Retourne l'exercice ciblé dans l'éditeur (multi-jours ou à plat)
function _progEditEx(di,ei){
  const d=_editProgData;if(!d)return null;
  const exs=(d.days&&d.days.length)?(d.days[di]&&d.days[di].exs):d.exs;
  return exs&&exs[ei]?exs[ei]:null;
}
// Édite le repos (secondes) d'une série — pas de re-render (garde le focus)
function _setProgSetRest(di,ei,si,val){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const v=parseInt(val)||0;
  if(v!==(ex.sets[si].rest||0))_marquerEdition(ex.sets[si],'rest');   // D-168 : le repos retouché est prioritaire sur l'historique, pour cette série seulement (voir `_marquerEdition`)
  ex.sets[si].rest=v;
}
/* ✏️ LA CHARGE, LE TYPE ET « À VIDE » D'UNE SÉRIE (mission « import PDF », 15/11/2026 — lot C : « consulter et modifier réellement les prescriptions »).
   Trois setters sur le modèle des existants : ils écrivent dans la copie d'édition (`_editProgData`, validée par « Enregistrer »), sans redessiner quand c'est
   une SAISIE (le focus reste) et en redessinant quand c'est une TOUCHE (le type, la bascule : comme « max »).
   ⛔ Une valeur saisie n'est JAMAIS corrigée en silence : refusée → la valeur enregistrée ne bouge pas, le champ la redit, et un message le dit. */
/* ✍️ D-168 (16/11/2026, décision de Michel) — UNE MODIFICATION MANUELLE VOLONTAIRE D'UNE PRESCRIPTION EST PRIORITAIRE SUR L'HISTORIQUE, POUR LES SEULS CHAMPS TOUCHÉS.
   Quand la personne change dans l'éditeur la CHARGE ou les RÉPÉTITIONS d'une série, la série garde l'instant de la retouche (`ed.kg` / `ed.reps`, des nombres : rien d'autre) ; `_exsDeProgramme` compare cet instant à celui de la
   séance qui reprendrait la valeur : retouche PLUS RÉCENTE → la valeur du programme ; séance plus récente → la progression habituelle reprend (ce que la personne a vraiment fait la dernière fois). Les autres séries et les autres
   champs ne sont pas touchés. ⛔ Posé SEULEMENT quand la valeur CHANGE (retaper la même charge n'est pas une retouche) et SEULEMENT par un geste de l'éditeur : un import, une copie de série ou le regroupement n'en posent jamais.
   ⚠️ MIS À JOUR LE 16/11 (lot 1, sonde H09) : le REPOS a le sien (`ed.rest`) — il n'est plus lu « toujours du programme » : sans retouche, la série reprend le repos de la séance d'avant (la progression), comme la charge et les répétitions ; une retouche du repos
   (plus récente que cette séance) garde le repos du programme, pour CETTE série seulement. */
function _marquerEdition(s,champ){ s.ed=Object.assign(s.ed||{},{[champ]:Date.now()}); }
function _setProgSetKg(di,ei,si,val,el){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const s=ex.sets[si], txt=String(val==null?'':val).replace(/\s/g,'');   // `\s` couvre déjà les espaces insécables d'un « 1 500 » copié d'un tableur
  /* ⚖️ D-164 (16/11) — sur une série prescrite « PDC / lest / assistance » (`pdc`), le champ de kilos est VIDE par construction (l'indice dit « PDC+12 ») : le laisser vide n'efface PAS la prescription ; taper des kilos EST un autre choix
     (le PDC s'efface : jamais les deux — même règle que le détail d'une séance passée). Et vider une charge en kilos la rend INCONNUE (`null`), plus « zéro » : un zéro, lui, s'écrit « 0 ». */
  if(txt===''){ if(_pdcDe(s)!==null){ if(el)el.value=''; return true; } if(s.kg!==null)_marquerEdition(s,'kg'); s.kg=null; if(el)el.value=''; return true; }      // champ vidé : « charge non renseignée » (`vide` n'est pas touché : un champ « à vide » est déjà vide)
  const n=numFR(txt);                                           // la virgule comme le point (`numFR`, state.js) — la même lecture que le champ de la séance
  /* Un nombre, et lui seul : « 12abc » serait lu 12 par `parseFloat` — c'est une correction silencieuse. La borne physique d'une charge a UN propriétaire (`_serieValide`,
     ft-v1095 : 0 < charge ≤ 500 kg) ; 0 reste permis (« non renseignée »). */
  if(!/^(?:\d+[.,]?\d*|[.,]\d+)$/.test(txt)||!(n===0||_serieValide(n,1))){
    toast('Charge invalide : un nombre de 0 à 500 kg','error');
    if(el)el.value=s.kg>0?String(s.kg):'';                      // l'écran redit ce qui est ENREGISTRÉ
    return false;
  }
  if(n!==s.kg)_marquerEdition(s,'kg');                           // D-168 : la valeur CHANGE → retouche volontaire
  s.kg=n;
  if(n>0){ delete s.vide; delete s.pdc; }                        // saisir une charge efface « à vide » (jamais `vide:false` : la clé disparaît) ET le PDC (D-164 : deux choix contradictoires, jamais les deux)
  if(el){ el.value=n>0?String(n):''; _syncVideProg(el,s); }
  return true;
}
// Reflète « à vide » sur la ligne SANS la redessiner (le focus reste dans le champ que la personne vient de toucher) : indice, bordure et bascule.
function _syncVideProg(el,s){
  const row=el&&el.parentNode;if(!row)return;
  el.placeholder=s.vide?'à vide':'kg';
  if(s.vide)el.setAttribute('data-vide','1');else el.removeAttribute('data-vide');
  const b=row.querySelector('[data-ch="vide"]');
  if(b)b.setAttribute('aria-pressed',s.vide?'true':'false');
}
/* « À vide » : une série que le document écrit « barre à vide » est `{kg:0, vide:true}` — distincte d'une charge non renseignée (`{kg:0}`). Jumelle de « max » (R13).
   ⛔ Sur une série qui a une CHARGE, la bascule est REFUSÉE et dite : elle effacerait le 77,5 kg d'un faux appui à côté du champ. */
function _toggleProgSetVide(di,ei,si){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const s=ex.sets[si];
  if(s.vide){ delete s.vide; s.kg=null; }                        // D-164 : « à vide » retiré = plus de charge écrite = INCONNUE (pas un zéro inventé)
  else{
    if(s.kg>0){ toast('Efface d\'abord la charge pour la mettre « à vide »','info'); return false; }
    delete s.pdc;                                                // D-164 : « à vide » et « PDC » sont deux choix contradictoires — le dernier geste gagne
    s.kg=0; s.vide=true;
    _marquerEdition(s,'kg');                                     // D-168 : « à vide » est une valeur ÉCRITE de la charge (la barre seule) : la poser est une retouche ; la retirer ne prescrit rien
  }
  _renderProgEdit();
  return true;
}
/* Le TYPE d'une série : la touche PARCOURT les types existants, comme à la séance (`cycleType` : N → É → X → N, la table `SET_TYPES`, R2). Un palier de DROPSET est de type « D », qui
   n'est pas dans cette table : sans lui, un palier touché devenait « N » et ne revenait JAMAIS à « D » (le dropset se défaisait en silence). Pour un exercice qui est déjà un dropset
   (`dropChaine`, ou une série « D »), « D » rejoint donc le cycle — N → É → X → D → N : on peut toujours revenir. ⛔ Ne touche ni `dropChaine`, ni `group`, ni les autres séries. */
function _typesProgEx(ex){
  const drop=!!ex&&(ex.dropChaine===true||(ex.sets||[]).some(x=>x&&x.type==='D'));
  return drop?SET_TYPES.concat(['D']):SET_TYPES.slice();
}
function _setProgSetType(di,ei,si,t){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const liste=_typesProgEx(ex), s=ex.sets[si];
  if(t===undefined){ const cur=liste.indexOf(s.type||'N'); t=liste[(cur===-1?0:cur+1)%liste.length]; }   // un type d'avant sans lettre vaut « N » (c'est ce que l'écran affiche)
  else if(liste.indexOf(t)===-1){ toast('Type de série inconnu','error'); return false; }
  s.type=t;
  toast(t==='D'?'Palier de dropset':(SET_TYPE_LABELS[t]||t),'info');   // comme `cycleType` : la touche dit ce qu'elle vient de choisir
  _renderProgEdit();
  return true;
}
// Édite le commentaire/consigne d'un exercice du programme (retour Christophe + Michel, 01/08).
// Pas de re-render (garde le focus). Le commentaire suit l'exercice quand le programme est chargé en séance (recopié dans wkt.exs[].note).
const _NOTE_PROG_MAX=4000;
function _setProgExNote(di,ei,val){
  const ex=_progEditEx(di,ei);if(!ex)return;
  _noteBornee(ex,val,document.getElementById('prog-note-'+di+'-'+ei));
}
/* 💬 D-171 — LE COMMENTAIRE D'UNE SÉRIE (`set.note`, le champ que la séance connaît déjà : « Note — série 3 », affiché sous la série) s'écrit AUSSI dans l'éditeur du programme, avec la MÊME règle que le commentaire d'exercice (un seul propriétaire, R2) :
   aucune troncature silencieuse, plafond de sûreté dit, un texte déjà plus long jamais coupé. Facultatif : une série sans commentaire n'a pas la clé. Il voyage avec la série (déplacer, copier, enregistrer, charger, sauvegarder / restaurer). */
function _noteBornee(o,val,ta){
  const v=(val||'').trim();
  /* ⛔⛔ AUCUNE TRONCATURE SILENCIEUSE (mission « import PDF », 15/11/2026 : « les commentaires doivent être entièrement consultables et éditables sans troncature »).
     AVANT : 300 caractères pour un commentaire TAPÉ (2 000 si l'ancien était plus long) — la première frappe sur un commentaire importé de 509 caractères le ramenait à 300 en silence (ft-v1266,
     mesuré), et un commentaire tapé de 450 caractères perdait ses 150 derniers sans un mot. Le plafond qui reste est de SÛRETÉ, très au-delà d'un commentaire de coach (≈ 500 caractères
     mesurés) : 4 000 — il protège le stockage et la synchro d'un collage énorme par mégarde, pas la longueur d'un commentaire. Il se DIT (un message) et ce que l'écran montre est exactement
     ce qui est gardé : ⛔ pas de `maxlength` sur le champ — le navigateur couperait un collage SANS rien dire, et c'est exactement le défaut qu'on retire. ⛔ Un texte qui existait DÉJÀ plus
     long que le plafond n'est jamais coupé par une retouche (décision du 08/11 : on ne coupe jamais un texte plus long que son plafond). */
  const cap=Math.max(_NOTE_PROG_MAX,String(o.note||'').length);
  if(v.length>cap){
    toast('Commentaire limité à '+_NOTE_PROG_MAX+' caractères','info');
    o.note=v.slice(0,cap);
    if(ta&&ta.value!==o.note)ta.value=o.note;                  // l'écran redit ce qui est GARDÉ
    return;
  }
  if(v)o.note=v;else delete o.note;
}
const _peNotes=new Set();   // éditeur : les exercices dont les commentaires PAR SÉRIE sont dépliés (mémoire seulement : aucune clé, aucune donnée)
function _togglePeNotes(di,ei){ const k=di+'-'+ei; if(_peNotes.has(k))_peNotes.delete(k); else _peNotes.add(k); _renderProgEdit(); }
function _setProgSetNote(di,ei,si,val){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  _noteBornee(ex.sets[si],val,document.getElementById('prog-snote-'+di+'-'+ei+'-'+si));
}
// Édite les reps d'une série — pas de re-render (garde le focus)
/* 🔢 IMPORT-IA-FIDELITE-01 (correction D) : un champ VIDÉ (ou illisible) dans l'éditeur dit « Non renseigné » (`null`) — plus « 0 », que la séance
   remplaçait d'office par 10. Une série « maxi » garde son 0 (c'est son propre état, jamais touché ici). Les programmes d'AVANT, qui portent
   déjà des 0, ne sont pas réécrits : seule une série que la personne édite change. */
function _setProgSetReps(di,ei,si,val){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const n=parseInt(val), v=n>0?n:(ex.sets[si].maxi?0:null);
  if(v!==ex.sets[si].reps)_marquerEdition(ex.sets[si],'reps');   // D-168 : la valeur CHANGE → retouche volontaire
  ex.sets[si].reps=v;
  if(ex.sets[si].reps>0)ex.sets[si].maxi=false; // saisir un nombre annule le mode « maxi »
}
// Bascule une série en « maxi » (nombre max de répétitions) ou revient à un nombre — re-render
function _toggleProgSetMaxi(di,ei,si){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||!ex.sets[si])return;
  const s=ex.sets[si];
  s.maxi=!s.maxi;
  if(s.maxi)s.reps=0; // en mode maxi, pas de nombre cible
  else if(!(s.reps>0))s.reps=null;   // retour à « un nombre » sans nombre : « Non renseigné », pas un 0 que la séance transformerait en 10 (correction D)
  _renderProgEdit();
}
// Ajoute une série (copie la dernière) puis re-render
function _addProgSet(di,ei){
  const ex=_progEditEx(di,ei);if(!ex)return;
  if(!ex.sets)ex.sets=[];
  const l=ex.sets[ex.sets.length-1];
  ex.sets.push({kg:(l&&_kgConnu(l.kg))?l.kg:null,reps:l?(l.reps===null?null:(l.reps||10)):10,type:l?l.type||'N':'N',rest:l?l.rest||0:0,..._pdcRepris(l)});   // copier une série « Non renseigné » reste « Non renseigné » (correction D) ; D-164 : une charge inconnue le reste, un PDC prescrit se copie aussi
  _renderProgEdit();
}
/* ↕️ D-171 (16/11/2026) — DÉPLACER UNE SÉRIE : le numéro d'une série (dès la 2ᵉ) la MONTE d'un cran (elle échange sa place avec la précédente) ; remonter la suivante équivaut à descendre celle-ci.
   La série voyage ENTIÈRE (type, charge, « à vide », reps, repos et consigne écrite, retouches D-168) : aucune valeur n'est recopiée d'une série à l'autre ; rien n'est écrit tant qu'on n'a pas « Enregistré »
   (copie d'édition) ; l'historique n'est pas touché. */
function _moveProgSet(di,ei,si){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets||si<1||si>=ex.sets.length)return false;
  const t=ex.sets[si-1]; ex.sets[si-1]=ex.sets[si]; ex.sets[si]=t;
  _renderProgEdit();
  return true;
}
// Retire une série (garde au moins 1) puis re-render
function _removeProgSet(di,ei,si){
  const ex=_progEditEx(di,ei);if(!ex||!ex.sets)return;
  if(ex.sets.length<=1){toast('Au moins 1 série','info');return;}
  ex.sets.splice(si,1);
  _renderProgEdit();
}
// ── Supersets dans l'éditeur de programme ──
// Un superset = exercices consécutifs partageant le même `group`. On lie/délie un exo avec le suivant.
function _progDayExs(di){
  const d=_editProgData;if(!d)return null;
  return (d.days&&d.days.length)?(d.days[di]&&d.days[di].exs):d.exs;
}
function _rebuildProgGroups(exs,links){
  for(let k=0;k<exs.length;k++){delete exs[k].group;delete exs[k].groupType;}
  let gid=null;
  for(let k=0;k<exs.length-1;k++){
    if(links[k]){
      if(!gid)gid='sg'+Date.now().toString(36)+k;
      exs[k].group=gid;exs[k].groupType='super';
      exs[k+1].group=gid;exs[k+1].groupType='super';
    }else gid=null;
  }
}
// Retire les groupes qui ne comptent plus qu'un membre (après suppression d'un exo)
function _normalizeProgGroups(exs){
  if(!exs)return;
  const count={};exs.forEach(e=>{if(e.group)count[e.group]=(count[e.group]||0)+1;});
  exs.forEach(e=>{if(e.group&&count[e.group]<2){delete e.group;delete e.groupType;}});
}
function _toggleProgSuperset(di,ei){
  const exs=_progDayExs(di);if(!exs||ei>=exs.length-1)return;
  const links=[];
  for(let k=0;k<exs.length-1;k++)links[k]=!!(exs[k].group&&exs[k].group===exs[k+1].group);
  links[ei]=!links[ei];
  _rebuildProgGroups(exs,links);
  _renderProgEdit();
}
// ── Superset par GLISSER-DÉPOSER dans l'éditeur de programme (demande Christophe) ──
// Glisser une carte exercice sur une autre (même jour) → superset. Réutilise le
// modèle groupe consécutif (_rebuildProgGroups compatible : membres contigus + même group).
function _dropProgSuperset(di, dragEi, targetEi){
  const exs=_progDayExs(di); if(!exs||dragEi===targetEi)return;
  const drag=exs[dragEi], target=exs[targetEi];
  if(!drag||!target)return;
  if(drag.group&&drag.group===target.group){toast('Déjà en superset ensemble','info');return;}
  let gid=(target.group&&target.groupType==='super')?target.group:null;
  if(!gid){gid='sg'+Date.now().toString(36);target.group=gid;target.groupType='super';}
  drag.group=gid;drag.groupType='super';
  exs.splice(dragEi,1);
  let insertAt=exs.indexOf(target)+1;
  while(insertAt<exs.length&&exs[insertAt].group===gid)insertAt++;
  exs.splice(insertAt,0,drag);
  _renderProgEdit();
  if(navigator.vibrate)navigator.vibrate(30);
  toast('Superset créé ⚡','success');
}
function _progGripHtml(di,ei){
  return `<span class="ex-grip" title="Glisser sur un autre exercice pour créer un superset" ontouchstart="_progDragStart(event,${di},${ei})" onmousedown="_progDragStart(event,${di},${ei})" onclick="event.stopPropagation()"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" style="display:block;pointer-events:none;"><circle cx="5.5" cy="3.5" r="1.5"/><circle cx="10.5" cy="3.5" r="1.5"/><circle cx="5.5" cy="8" r="1.5"/><circle cx="10.5" cy="8" r="1.5"/><circle cx="5.5" cy="12.5" r="1.5"/><circle cx="10.5" cy="12.5" r="1.5"/></svg></span>`;
}
let _progDrag=null; // { di, ei, ghost, over:{di,ei}|null }
function _progDragStart(e,di,ei){
  const ex=_progEditEx(di,ei); if(!ex)return;
  e.preventDefault();e.stopPropagation();
  const pt=e.touches?e.touches[0]:e;
  const ghost=document.createElement('div'); ghost.className='ex-drag-ghost'; ghost.textContent=ex.name;
  document.body.appendChild(ghost);
  _progDrag={di,ei,ghost,over:null};
  _progDragMoveTo(pt.clientX,pt.clientY);
  document.addEventListener('touchmove',_progDragMove,{passive:false});
  document.addEventListener('touchend',_progDragEnd);
  document.addEventListener('touchcancel',_progDragEnd);
  document.addEventListener('mousemove',_progDragMove);
  document.addEventListener('mouseup',_progDragEnd);
  if(navigator.vibrate)navigator.vibrate(15);
}
function _progDragMoveTo(x,y){
  if(!_progDrag)return;
  _progDrag.ghost.style.left=x+'px';_progDrag.ghost.style.top=y+'px';
  // elementsFromPoint (pluriel) : robuste si un élément flottant recouvre la carte
  let card=null;
  const stack=document.elementsFromPoint(x,y);
  for(let s=0;s<stack.length;s++){const c=stack[s].closest?stack[s].closest('.prog-ex-card'):null;if(c){card=c;break;}}
  document.querySelectorAll('.prog-ex-card.drag-over').forEach(c=>c.classList.remove('drag-over'));
  let over=null;
  if(card){
    const di=parseInt(card.dataset.di), ei=parseInt(card.dataset.ei);
    if(!isNaN(di)&&!isNaN(ei)&&di===_progDrag.di&&ei!==_progDrag.ei){card.classList.add('drag-over');over={di,ei};}
  }
  _progDrag.over=over;
}
function _progDragMove(e){ if(!_progDrag)return; e.preventDefault(); const pt=e.touches?e.touches[0]:e; _progDragMoveTo(pt.clientX,pt.clientY); }
function _progDragEnd(){
  if(!_progDrag)return;
  const over=_progDrag.over, di=_progDrag.di, ei=_progDrag.ei, ghost=_progDrag.ghost;
  document.removeEventListener('touchmove',_progDragMove);
  document.removeEventListener('touchend',_progDragEnd);
  document.removeEventListener('touchcancel',_progDragEnd);
  document.removeEventListener('mousemove',_progDragMove);
  document.removeEventListener('mouseup',_progDragEnd);
  if(ghost&&ghost.parentNode)ghost.parentNode.removeChild(ghost);
  document.querySelectorAll('.prog-ex-card.drag-over').forEach(c=>c.classList.remove('drag-over'));
  _progDrag=null;
  if(over&&over.di===di&&over.ei!==ei)_dropProgSuperset(di,ei,over.ei);
}
function _openExPickerForProg(dayIdx){
  _editDayIdx=dayIdx;
  openExPicker('prog');
}
function _removeExFromProgEdit(dayIdx,exIdx){
  const d=_editProgData;if(!d)return;
  if(d.days&&d.days.length)(d.days[dayIdx].exs||[]).splice(exIdx,1);
  else(d.exs||[]).splice(exIdx,1);
  _normalizeProgGroups(_progDayExs(dayIdx)); // évite un superset orphelin (1 seul membre)
  _renderProgEdit();
}
function _addExToProgEdit(name){
  const d=_editProgData;if(!d)return;
  const newEx={name,sets:[{kg:null,reps:10,type:'N'},{kg:null,reps:10,type:'N'},{kg:null,reps:10,type:'N'}]};   // D-164 : aucune charge écrite = INCONNUE (null), jamais un zéro inventé
  if(d.days&&d.days.length){
    if(!d.days[_editDayIdx])return;
    if(!d.days[_editDayIdx].exs)d.days[_editDayIdx].exs=[];
    d.days[_editDayIdx].exs.push(newEx);
  }else{
    if(!d.exs)d.exs=[];
    d.exs.push(newEx);
  }
  _renderProgEdit();
  _ouvrirProgEdit();
  toast(name+' ajouté !','info');
}
function saveProgEdit(){
  if(!_editProgData||_editProgIdx<0)return;
  const nameInp=document.getElementById('prog-edit-name');
  if(nameInp&&nameInp.value.trim())_editProgData.name=nameInp.value.trim();
  /* ⚠️ LE NOM DEVIENT OBLIGATOIRE (25/08) — il ne l'était pas, et ça ne se voyait pas tant
     qu'on ne pouvait éditer QUE des programmes déjà nommés. Depuis qu'on peut en créer un de
     zéro (`creerProgramme`), un nom vide produirait une ligne SANS TITRE dans « Mes
     Programmes » — impossible à reconnaître, et impossible à distinguer d'un bug.
     ⛔ On prévient et on rend la main sur le champ, on ne détruit rien (R24). */
  if(!String(_editProgData.name||'').trim()){
    toast('Donne un nom à ton programme','error');
    if(nameInp)nameInp.focus();
    return;
  }
  const weeksInp=document.getElementById('prog-edit-weeks');
  const startInp=document.getElementById('prog-edit-start');
  if(weeksInp)_editProgData.weeks=parseInt(weeksInp.value)||0;
  if(startInp)_editProgData.startDate=startInp.value||'';
  S.programmes[_editProgIdx]=_editProgData;
  persist();
  closeProgEdit();
  toast('Programme mis à jour ✅','success');
  openProgModal();
}
function closeProgEdit(){
  document.getElementById('ov-prog-edit').classList.remove('open');
  _editProgIdx=-1;_editProgData=null;
}
function getProgCurrentWeek(prog){
  if(!prog.startDate||!prog.weeks)return 1;
  const days=Math.floor((new Date()-new Date(prog.startDate))/(86400000));
  return Math.max(1,Math.min(prog.weeks,Math.ceil((days+1)/7)));
}
/* ─── LA PÉRIODE D'UN PROGRAMME — UNE SEULE SOURCE (13/08/2026) ────────────────────────
   La date de fin se déduisait « à la volée » dans la carte du programme
   (`new Date(startDate) + weeks*7*86400000`). Au moment d'imprimer la même information
   sur la feuille, la recopier aurait fait DEUX formules pour une seule vérité — et deux
   copies divergent toujours, la seule question est quand (R2). Les deux lisent donc ceci.
   ⚠️ Rend `null` quand la date ou le nombre de semaines manque : un programme sans dates
   est parfaitement normal (on en fait souvent), et inventer une échéance serait pire que
   de n'en afficher aucune (R29). C'est à l'appelant de prévoir le cas. */
function progPeriode(prog){
  if(!prog)return null;
  const w=parseInt(prog.weeks)||0;
  if(!prog.startDate||!w)return null;
  const d0=new Date(prog.startDate);
  if(isNaN(d0))return null;
  // La fin, c'est le DERNIER JOUR de la dernière semaine, pas le lendemain : un bloc de
  // 6 semaines commencé un lundi finit le dimanche de la 6ᵉ, donc +6×7−1 jours.
  const d1=new Date(d0.getTime()+(w*7-1)*86400000);
  const iso=d=>d.toISOString().split('T')[0];
  return {weeks:w, start:iso(d0), end:iso(d1), semaine:getProgCurrentWeek(prog)};
}
// 📅 IMPORT-IA-FIDELITE-01 — la date du jour, posée par un GESTE de la personne (jamais d'office). Les navigateurs d'iPhone affichent parfois
// la date du jour dans un champ date VIDE : on le dit (le repère « sans date ») et on ne laisse pas croire qu'une date est enregistrée.
function _progStartAujourdhui(){
  const el=document.getElementById('prog-edit-start'); if(!el)return;
  el.value=today(); _progStartHint();
}
function _progStartHint(){
  const el=document.getElementById('prog-edit-start'), h=document.getElementById('prog-edit-start-hint'); if(!el||!h)return;
  h.textContent=el.value?'':'Sans date de début, la semaine n\'avance pas. Choisis une date, ou touche « Aujourd\'hui ».';
}
function shiftProgStart(idx,delta){
  const prog=(S.programmes||[])[idx];if(!prog)return;
  if(!prog.startDate)return;   // IMPORT-IA-FIDELITE-01 : sans date, rien ne se décale — la date du jour n'est JAMAIS posée à la place de la personne (« Définir » / « Aujourd'hui »)
  const d=new Date(prog.startDate);
  d.setDate(d.getDate()+delta*7);
  prog.startDate=d.toISOString().split('T')[0];
  persist();renderProgModal();
}
let _lastProgAnalysisProg=null,_lastProgAnalysisReply='';
let _lastProgAnalysisCoupee='';   // MILO-PDF1 : 'analyse' si la dernière analyse est restée coupée
function _formatProgForAnalysis(prog){
  if(prog.days&&prog.days.length){
    return prog.days.map(day=>{
      const exs=(day.exs||[]).map(ex=>{
        const sets=ex.sets?ex.sets.length:3;
        const reps=ex.sets&&ex.sets[0]?(ex.sets[0].reps!=null?ex.sets[0].reps:'?'):10;   // « Non renseigné » (null) reste « ? » pour Milo (correction D)
        const kg=ex.sets&&ex.sets[0]&&ex.sets[0].kg?' × '+ex.sets[0].kg+'kg':'';
        return '  - '+ex.name+' : '+sets+'×'+reps+kg;
      }).join('\n');
      return '📅 '+day.label+'\n'+exs;
    }).join('\n\n');
  }
  return (prog.exs||[]).map(ex=>{
    const sets=ex.sets?ex.sets.length:3;
    const reps=ex.sets&&ex.sets[0]?(ex.sets[0].reps!=null?ex.sets[0].reps:'?'):10;   // « Non renseigné » (null) reste « ? » pour Milo (correction D)
    const kg=ex.sets&&ex.sets[0]&&ex.sets[0].kg?' × '+ex.sets[0].kg+'kg':'';
    return '  - '+ex.name+' : '+sets+'×'+reps+kg;
  }).join('\n');
}
function _coachFmtHtml(text){
  let html=text
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/^- (.+)$/gm,'<li>$1</li>')
    .replace(/(<li>.*<\/li>)/s,'<ul>$1</ul>')
    .replace(/\n\n/g,'</p><p>')
    .replace(/\n/g,'<br>');
  if(!html.includes('<p>')&&!html.includes('<ul>'))html='<p>'+html+'</p>';
  return html;
}
async function analyzeProgIa(idx){
  if(!S.premium){toast('Fonctionnalité Premium ⭐','info');return;}
  const prog=(S.programmes||[])[idx];
  if(!prog){toast('Programme introuvable','error');return;}
  if(!S.url){toast('Configure ton URL Apps Script dans Profil','error');return;}
  const ov=document.getElementById('ov-prog-analysis');
  const content=document.getElementById('prog-analysis-content');
  const footer=document.getElementById('prog-analysis-footer');
  const titleEl=document.getElementById('prog-analysis-title');
  if(!ov||!content)return;
  if(titleEl)titleEl.textContent=prog.name;
  content.innerHTML='<div style="text-align:center;padding:32px 0;"><div style="font-size:32px;margin-bottom:12px;">🤖</div><div style="color:var(--t2);font-size:14px;">Analyse en cours…</div></div>';
  if(footer)footer.style.display='none';
  ov.classList.add('open');
  const progText=_formatProgForAnalysis(prog);
  const message='Analyse ce programme d\'entraînement en tant que coach expert. Réponds en 4 parties :\n\n🎯 VERDICT GLOBAL (1 phrase directe et honnête)\n✅ POINTS FORTS\n⚠️ POINTS À AMÉLIORER\n💡 RECOMMANDATIONS CONCRÈTES (actions à faire)\n\nSois direct, concret et personnalisé selon mon profil.\n\nProgramme : "'+prog.name+'"\n'+progText;
  _lastProgAnalysisCoupee='';
  try{
    /* 📄 MILO-PDF1 — `suite:true` : l'analyse est une demande EXPLICITEMENT LONGUE. Si Milo est
       coupé par la limite de longueur, le serveur lui demande UNE suite (jamais plus) et recolle
       les deux parties. ⛔ Le chat de tous les jours ne l'envoie pas (un seul appel). */
    const resp=await fetch(_aiUrl('coach'),{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'coach',message,context:buildCoachContext(message),history:[],suite:true})});
    /* 🩹 MILO-AUTH1 (25/09/2026) : on LIT la phrase du serveur, comme le chat (`_phraseServeur`).
       Avant, tout échec disait « Vérifie ta connexion » — y compris un vrai refus d'identité (401)
       et une panne de vérification côté serveur (503), où la connexion de la personne n'y est pour rien. */
    if(!resp.ok){
      let _m='';
      try{ const _d=await resp.clone().json(); _m=(typeof _phraseServeur==='function')?_phraseServeur((_d&&(_d.reply||_d.error))||''):''; }catch(_){}
      const _e=new Error(_m||('HTTP '+resp.status)); _e.duServeur=!!_m; throw _e;
    }
    const data=await resp.json();
    const reply=data.reply||'Erreur lors de l\'analyse.';
    /* 📄 MILO-PDF1 — si l'analyse est RESTÉE coupée (suite coupée à son tour, ou suite en échec),
       on le dit EN TÊTE, avant le texte : c'est ce qu'on lit en premier. Le marqueur suit
       l'analyse dans le Coach (`continueInCoach`), donc jusque dans le PDF. */
    /* 📄 MILO-PDF1B — fail-closed : seule une analyse CONFIRMÉE terminée passe sans marqueur. */
    { const _et=(typeof _miloEtatReponse==='function')?_miloEtatReponse(data):'non_confirmee';
      _lastProgAnalysisCoupee=(_et==='complete')?'':(_et==='coupee'?'analyse':'non_confirmee'); }
    _lastProgAnalysisReply=reply;_lastProgAnalysisProg=prog;
    const _bandeau=_lastProgAnalysisCoupee
      ?'<div class="coach-sante-rappel coach-coupee" style="margin:0 0 12px;">✂️ '+_coupeeLibelle(_lastProgAnalysisCoupee)+' — '+_coupeeCause(_lastProgAnalysisCoupee)+' Relance l\'analyse pour réessayer.</div>':'';
    content.innerHTML=_bandeau+'<div style="font-size:14px;line-height:1.7;color:var(--t1);">'+_coachFmtHtml(reply)+'</div>';
    if(footer)footer.style.display='block';
  }catch(e){
    const _txt=(e&&e.duServeur)?String(e.message).replace(/</g,'&lt;'):'Erreur de connexion. Vérifie ta connexion et réessaie.';
    content.innerHTML='<div style="color:var(--red);padding:20px;text-align:center;">'+_txt+'</div>';
  }
}
function continueInCoach(){
  document.getElementById('ov-prog-analysis').classList.remove('open');
  if(_lastProgAnalysisReply&&_lastProgAnalysisProg){
    // 📄 MILO-PDF1 : une analyse coupée reste marquée coupée dans le fil — donc dans le PDF.
    coachHistory=[
      {role:'user',content:'Analyse mon programme "'+_lastProgAnalysisProg.name+'".'},
      {role:'assistant',content:_lastProgAnalysisReply,...(_lastProgAnalysisCoupee?{coupee:_lastProgAnalysisCoupee}:{})}
    ];
    const msgs=document.getElementById('coach-msgs');
    if(msgs){
      msgs.innerHTML='';
      /* D-086 : ces deux messages entrent dans le fil SANS heure (enregistrement inchangé — proposition à part) :
         l'écran le dit (« Date indisponible ») plutôt que d'afficher l'heure d'ouverture du fil. */
      renderCoachMsg('user','Analyse mon programme "'+_lastProgAnalysisProg.name+'".',{ts:null});
      renderCoachMsg('coach',_lastProgAnalysisReply,{coupee:_lastProgAnalysisCoupee,ts:null});
    }
    const suggs=document.getElementById('coach-suggs');
    if(suggs)suggs.style.display='none';
  }
  goScreen('coach',document.getElementById('nb-coach'));
}

// ─── EXERCISE VIDEO / IMAGE ───────────────────────────────────
const gifCache={};

// ─── MUSCLE GROUP SVG TEMPLATES (fallback si aucune image trouvée) ───
const _MUSCLE_SVG=(function(){
  // Silhouette masculine — épaules larges, hanches étroites
  const BDY=`<g fill="var(--bg3)" stroke="var(--sep)" stroke-width="1.2">
<circle cx="50" cy="14" r="11"/>
<path d="M44 25 L56 25 L58 34 L42 34Z"/>
<path d="M24 38 Q50 33 76 38 L76 98 Q50 102 24 98Z"/>
<path d="M24 38 L16 40 L10 86 L22 88 L24 38Z"/>
<path d="M76 38 L84 40 L90 86 L78 88 L76 38Z"/>
<path d="M10 86 L22 88 L21 114 L9 112Z"/>
<path d="M90 86 L78 88 L79 114 L91 112Z"/>
<rect x="27" y="99" width="19" height="52" rx="6"/>
<rect x="54" y="99" width="19" height="52" rx="6"/>
<rect x="28" y="153" width="17" height="38" rx="6"/>
<rect x="55" y="153" width="17" height="38" rx="6"/>
</g>`;
  function t(hl,lbl,note){
    return `<svg viewBox="0 0 100 202" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:158px;display:block;margin:0 auto">${BDY}<g fill="#FF2D55" opacity="0.85">${hl}</g><text x="50" y="196" text-anchor="middle" font-size="10" fill="var(--t1)" font-weight="700" font-family="sans-serif">${lbl}</text>${note?`<text x="50" y="201" text-anchor="middle" font-size="7" fill="var(--t3)" font-family="sans-serif">${note}</text>`:''}</svg>`;
  }
  return {
    'Pectoraux': t(`<ellipse cx="37" cy="56" rx="13" ry="11"/><ellipse cx="63" cy="56" rx="13" ry="11"/>`,'Pectoraux'),
    'Dos':       t(`<ellipse cx="37" cy="64" rx="12" ry="14"/><ellipse cx="63" cy="64" rx="12" ry="14"/>`,'Dos','(vue dos)'),
    'Trapèzes':  t(`<path d="M34 29 Q50 23 66 29 L63 50 Q50 54 37 50Z"/>`,'Trapèzes','(vue dos)'),
    'Épaules':   t(`<ellipse cx="20" cy="45" rx="9" ry="8"/><ellipse cx="80" cy="45" rx="9" ry="8"/>`,'Épaules'),
    'Biceps':    t(`<rect x="13" y="46" width="10" height="22" rx="4"/><rect x="77" y="46" width="10" height="22" rx="4"/>`,'Biceps'),
    'Triceps':   t(`<rect x="13" y="46" width="10" height="22" rx="4"/><rect x="77" y="46" width="10" height="22" rx="4"/>`,'Triceps','(vue dos)'),
    'Avant-bras':t(`<rect x="11" y="70" width="10" height="26" rx="4"/><rect x="79" y="70" width="10" height="26" rx="4"/>`,'Avant-bras'),
    'Abdominaux':t(`<rect x="35" y="68" width="30" height="28" rx="5"/>`,'Abdominaux'),
    'Jambes':    t(`<rect x="28" y="100" width="18" height="50" rx="6"/><rect x="54" y="100" width="18" height="50" rx="6"/>`,'Jambes'),
    'Fessiers':  t(`<ellipse cx="38" cy="104" rx="14" ry="12"/><ellipse cx="62" cy="104" rx="14" ry="12"/>`,'Fessiers','(vue dos)'),
    'Mollets':   t(`<rect x="29" y="154" width="16" height="36" rx="5"/><rect x="55" y="154" width="16" height="36" rx="5"/>`,'Mollets'),
    'Full Body': t(`<ellipse cx="37" cy="56" rx="13" ry="11" opacity="0.55"/><ellipse cx="63" cy="56" rx="13" ry="11" opacity="0.55"/><ellipse cx="20" cy="45" rx="9" ry="8" opacity="0.55"/><ellipse cx="80" cy="45" rx="9" ry="8" opacity="0.55"/><rect x="28" y="100" width="18" height="50" rx="6" opacity="0.55"/><rect x="54" y="100" width="18" height="50" rx="6" opacity="0.55"/><rect x="13" y="46" width="10" height="22" rx="4" opacity="0.55"/><rect x="77" y="46" width="10" height="22" rx="4" opacity="0.55"/>`,'Full Body'),
  };
})();
const _MUSCLE_SVG_F=(function(){
  // Silhouette féminine — épaules étroites, taille marquée, hanches plus larges, suggestion poitrine
  const BDY=`<g fill="var(--bg3)" stroke="var(--sep)" stroke-width="1.2">
<circle cx="50" cy="13" r="10"/>
<path d="M45 23 L55 23 L56 31 L44 31Z"/>
<path d="M31 35 Q50 30 69 35 L68 54 Q61 59 57 62 Q53 66 50 64 Q47 66 43 62 Q39 59 32 54Z"/>
<path d="M32 54 Q23 69 22 93 L78 93 Q77 69 68 54 Q61 59 57 62 Q53 66 50 64 Q47 66 43 62 Q39 59 32 54Z"/>
<path d="M31 35 L22 38 L16 84 L26 86Z"/>
<path d="M69 35 L78 38 L84 84 L74 86Z"/>
<path d="M16 84 L26 86 L25 110 L15 108Z"/>
<path d="M84 84 L74 86 L75 110 L85 108Z"/>
<rect x="23" y="94" width="21" height="50" rx="7"/>
<rect x="56" y="94" width="21" height="50" rx="7"/>
<rect x="25" y="146" width="17" height="37" rx="6"/>
<rect x="58" y="146" width="17" height="37" rx="6"/>
</g>`;
  function t(hl,lbl,note){
    return `<svg viewBox="0 0 100 202" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:158px;display:block;margin:0 auto">${BDY}<g fill="#FF2D55" opacity="0.85">${hl}</g><text x="50" y="196" text-anchor="middle" font-size="10" fill="var(--t1)" font-weight="700" font-family="sans-serif">${lbl}</text>${note?`<text x="50" y="201" text-anchor="middle" font-size="7" fill="var(--t3)" font-family="sans-serif">${note}</text>`:''}</svg>`;
  }
  return {
    'Pectoraux': t(`<ellipse cx="37" cy="50" rx="11" ry="10"/><ellipse cx="63" cy="50" rx="11" ry="10"/>`,'Pectoraux'),
    'Dos':       t(`<ellipse cx="37" cy="65" rx="11" ry="13"/><ellipse cx="63" cy="65" rx="11" ry="13"/>`,'Dos','(vue dos)'),
    'Trapèzes':  t(`<path d="M36 27 Q50 21 64 27 L62 48 Q50 52 38 48Z"/>`,'Trapèzes','(vue dos)'),
    'Épaules':   t(`<ellipse cx="22" cy="43" rx="8" ry="7"/><ellipse cx="78" cy="43" rx="8" ry="7"/>`,'Épaules'),
    'Biceps':    t(`<rect x="15" y="45" width="9" height="21" rx="4"/><rect x="76" y="45" width="9" height="21" rx="4"/>`,'Biceps'),
    'Triceps':   t(`<rect x="15" y="45" width="9" height="21" rx="4"/><rect x="76" y="45" width="9" height="21" rx="4"/>`,'Triceps','(vue dos)'),
    'Avant-bras':t(`<rect x="13" y="68" width="9" height="24" rx="4"/><rect x="78" y="68" width="9" height="24" rx="4"/>`,'Avant-bras'),
    'Abdominaux':t(`<rect x="38" y="65" width="24" height="22" rx="4"/>`,'Abdominaux'),
    'Jambes':    t(`<rect x="24" y="95" width="19" height="48" rx="6"/><rect x="57" y="95" width="19" height="48" rx="6"/>`,'Jambes'),
    'Fessiers':  t(`<ellipse cx="36" cy="100" rx="16" ry="13"/><ellipse cx="64" cy="100" rx="16" ry="13"/>`,'Fessiers','(vue dos)'),
    'Mollets':   t(`<rect x="26" y="147" width="15" height="34" rx="5"/><rect x="59" y="147" width="15" height="34" rx="5"/>`,'Mollets'),
    'Full Body': t(`<ellipse cx="37" cy="50" rx="11" ry="10" opacity="0.55"/><ellipse cx="63" cy="50" rx="11" ry="10" opacity="0.55"/><ellipse cx="22" cy="43" rx="8" ry="7" opacity="0.55"/><ellipse cx="78" cy="43" rx="8" ry="7" opacity="0.55"/><rect x="24" y="95" width="19" height="48" rx="6" opacity="0.55"/><rect x="57" y="95" width="19" height="48" rx="6" opacity="0.55"/><rect x="15" y="45" width="9" height="21" rx="4" opacity="0.55"/><rect x="76" y="45" width="9" height="21" rx="4" opacity="0.55"/>`,'Full Body'),
  };
})();
function _groupTemplateSvg(name){
  const ex=EXLIB.find(e=>e.n===exNomCatalogue(name));
  const file=_MUSCLE_FILE[ex?.g]||'muscles/chest.svg';
  return `<div style="text-align:center;padding:6px 0;"><img src="${file}" style="width:140px;height:auto;display:block;margin:0 auto;"></div>`;
}
// Codes muscles (_MG) → image muscle réaliste (PNG anatomie de Michel)
const _MG_IMG={
  pec:'muscles/muscle pectoreaux.png',
  lats:'muscles/muscles dorsaux trapeze.png',
  traps:'muscles/epaule trapeze.png','front-delt':'muscles/epaule trapeze.png','side-delt':'muscles/epaule trapeze.png','rear-delt':'muscles/epaule trapeze.png',
  biceps:'muscles/muscle bras.png',triceps:'muscles/muscle bras.png',forearms:'muscles/muscle bras.png',
  quads:'muscles/muscle avant cuisse.png','hip-flexors':'muscles/muscle avant cuisse.png',
  glutes:'muscles/fessiers ischios.png',hamstrings:'muscles/fessiers ischios.png','lower-back':'muscles/fessiers ischios.png',
  abs:'muscles/muscle abdominaux.png',obliques:'muscles/muscle abdominaux.png',
  calves:'muscles/muscle mollet.png',tibialis:'muscles/muscle mollet.png',
};
/* 🖼️ « AUCUNE ILLUSTRATION DISPONIBLE » (mission Séance de Michel du 24/10/2026 ; cahier commun §2.3, F15) — un exercice sans
   photo ni animation (17 du catalogue, mesurés le 23/10, et tout exercice perso sans photo) ne montre plus, à sa place, une
   image de muscle DEVINÉE de son nom : la vignette de la séance (repliée et ouverte) montre l'haltère neutre — la même icône
   que l'exercice inconnu de `_progExThumb` — et la démonstration le dit en toutes lettres. ⛔ Rien n'est attribué à un
   exercice sans correspondance vérifiée ; les illustrations existantes ne changent pas. Toucher la vignette ouvre toujours la
   démonstration, où la personne peut ajouter la photo de sa machine. ⏭️ Hors de ce changement : les icônes des listes
   d'import et de l'éditeur de programme (`_exMuscleImg` y sert d'aide pour reconnaître une ligne). */
const _SANS_ILLU='Aucune illustration disponible';
const _ICO_HALTERE='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--t3)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9v6M9 7v10M15 7v10M18 9v6M9 12h6"/></svg>';
function _vignetteSansIllu(px, ei, name, marge){
  return `<span class="ex-sans-illu" role="img" aria-label="${_SANS_ILLU}" title="${_SANS_ILLU}" onclick="toggleExGif(${ei},'${_escAttrJs(name)}');event.stopPropagation()" style="width:${px}px;height:${px}px;${marge}">${_ICO_HALTERE}</span>`;
}
// SRC de secours quand un exo n'a pas d'image dédiée : devine le muscle principal depuis le nom
// (moteur _mscScores/_MEX) → image muscle réaliste (PNG anatomie) ; sinon silhouette du groupe.
// → une machine importée (« Chest press machine convergente… ») a TOUJOURS une figurine pertinente.
function _exMuscleImg(name){
  try{
    const {sc}=_mscScoresVus([{name,sets:[{done:true}]}]);
    const top=Object.entries(sc||{}).sort((a,b)=>b[1]-a[1])[0];
    if(top&&_MG_IMG[top[0]])return _MG_IMG[top[0]];
  }catch(e){}
  const ex=EXLIB.find(e=>e.n===exNomCatalogue(name));
  return _MUSCLE_FILE[ex&&ex.g]||'muscles/chest.svg';
}
// Vignette d'exercice : photo locale > image muscle réaliste (muscle deviné du nom) > figurine — 100% hors-ligne
function _progExThumb(name){
  const box='width:46px;height:46px;border-radius:8px;background:var(--bg2);border:1px solid var(--sep);flex-shrink:0;box-sizing:border-box;';
  const cimg=_exImg(name);
  if(cimg) return `<img src="${cimg}" onerror="this.style.visibility='hidden'" style="${box}object-fit:cover;">`;
  // Muscle principal deviné depuis le nom (_MEX, insensible aux accents) → image muscle réaliste
  let src='';
  try{
    const {sc}=_mscScoresVus([{name,sets:[{done:true}]}]);
    const top=Object.entries(sc||{}).sort((a,b)=>b[1]-a[1])[0];
    if(top)src=_MG_IMG[top[0]]||'';
  }catch(e){}
  if(src) return `<img src="${src}" onerror="this.style.visibility='hidden'" style="${box}object-fit:contain;padding:3px;">`;
  // Repli ultime : figurine anatomique colorée
  let fig='';
  try{if(typeof _mscSVGmini==='function')fig=_mscSVGmini(_mscScoresVus([{name,sets:[{done:true}]}])).replace('width:32px','width:38px');}catch(e){}
  return `<div style="${box}display:flex;align-items:center;justify-content:center;overflow:hidden;">${fig}</div>`;
}
function _genderGroupSvg(groupName){
  const svgSet=(S&&S.gender==='F')?_MUSCLE_SVG_F:_MUSCLE_SVG;
  const svg=svgSet[groupName];
  if(!svg)return '';
  return svg
    .replace('width:100%;max-height:158px','height:68px;width:auto;display:block;margin:0 auto')
    .replace(/<text[^>]*>[^<]*<\/text>/g,'');
}

// Vidéos YouTube Demic — {id, s:true si Short, s:false si vidéo normale}
// Images locales d'exercices (GIF/webp/png) — disponibles hors connexion
const EX_YT={
  'Curl Zottman':                  {img:'exercises/curl-zottman.webp'},
  'Curl Poulie':                   {img:'exercises/curl-poulie.webp'},
  'Curl Barre':                    {img:'exercises/curl-barre.webp'},
  'Smith Machine Développé Incliné': {img:'exercises/smith-machine-developpe-incline.webp'},
  'Battle Rope':                   {img:'exercises/battle-rope.webp'},
  'Hyperextension Inverse (Reverse Hyper)': {img:'exercises/hyperextension-inverse-reverse-hyper.webp'},
  'Développé Couché':              {img:'exercises/developpe-couche.webp'},
  'Développé Couché Haltères':     {img:'exercises/developpe-couche-halteres-exercice-musculation.webp'},
  'Smith Machine Développé Couché':{img:'exercises/developpe-couche-smith-machine.webp'},
  'Développé Décliné':             {img:'exercises/developpe-decline-barre.webp'},
  'Développé Incliné':             {img:'exercises/developpe-incline-barre.webp'},
  'Développé Incliné Haltères':    {img:'exercises/developpe-incline-halteres-exercice-musculation.webp'},
  'Écarté Poulie':                 {img:'exercises/ecarte-poulie-vis-a-vis-exercice-musculation-pectoraux.webp'},
  // ✅ REBRANCHÉ le 25/08 — et c'est le commentaire du 02/08 qui a dit quand le faire.
  // Il disait : « "Écarté Haltères" affichait l'animation de l'écarté DÉCLINÉ (les deux fiches
  // pointaient le même fichier). Aucune animation vaut mieux qu'une fausse ; à rebrancher le
  // jour où on a une vraie démo d'écarté à plat. » ⭐ Ce jour est arrivé : Michel a envoyé la
  // démo du couché à PLAT (25/08), vérifiée image par image avant de la rattacher — banc
  // horizontal, pas décliné. *Un retrait dont la condition de retour est ÉCRITE se referme
  // tout seul le jour venu ; sans cette phrase, on aurait cru à un oubli et remis n'importe
  // quoi* (R30).
  'Écarté Haltères':               {img:'exercises/ecarte-couche-halteres.webp'},
  'Croisé Poulie (Cable Crossover)':{img:'exercises/ecartes-poulie-vis-a-vis.webp'},
  'Pec Deck':                      {img:'exercises/pec-deck-butterfly-exercice-musculation.webp'},
  'Chest Press Machine Horizontale':{img:'exercises/developpe-machine-assis-pectoraux.webp'},
  'Chest Press Machine Inclinée':  {img:'exercises/developpe-incline-machine-convergente-exercice-musculation.webp'},
  'Dips':                          {img:'exercises/dips-pectoraux.webp'},
  'Pont Fessier (Glute Bridge)':   {img:'exercises/glute-bridge.webp'},
  'Press Jambes 45°':              {img:'exercises/presse-a-cuisse-exercice-musculation.webp'}, // animation (zip Michel 01/08) — remplace la photo fixe
  'Press Jambes Horizontale':      {img:'machine/press-jambes-2.jpg'},
  'Press Jambes Verticale':        {img:'exercises/presse-a-cuisses-verticale.webp'}, // animation (zip Michel 01/08)
  'Press Jambes Inclinée':         {img:'exercises/presse-a-cuisses-inclinee.webp'}, // animation (zip Michel 01/08)
  'Squat Hack (Hack Squat)':       {img:'exercises/hack-squat.webp'}, // animation (zip Michel 01/08)
  'Press Jambes Levier':           {img:'machine/press-jambes-6.jpg'},
  // ── Fessiers / Ischios / Jambes / Soulevés de terre (lot 2026-07-04) ──
  'Soulevé de Terre':              {img:'exercises/souleve-de-terre.webp'},
  'Soulevé de Terre Sumo':         {img:'exercises/souleve-de-terre-sumo.webp'},
  'Tirage en Rack (Rack Pull)':    {img:'exercises/rack-pull.webp'},
  'Inclinaison Lombaire (Good Morning)':{img:'exercises/good-morning-exercice.webp'},
  'Hyperextension (Back Extension)':{img:'exercises/extension-lombaire-au-banc-45.webp'},
  'Squat à la Barre':              {img:'exercises/homme-faisant-un-squat-avec-barre.webp'},
  'Squat Avant':                   {img:'exercises/squat-barre-devant-front.webp'}, // la vraie version BARRE (zip Michel 01/08 — avant : version haltères)
  'Squat Gobelet (Goblet Squat)':  {img:'exercises/squat-goblet-kettlebell.webp'},
  /* ⛔⛔ « Squat Sumo » N'EST PLUS AU CATALOGUE (25/08/2026, décision Michel : « squat sumo
     on supprime »). L'entrée d'image a donc disparu avec lui, et le fichier
     `exercises/squat-sumo-avec-haltere.webp` a été retiré du dépôt ET du cache du service
     worker — il y dormait depuis le 13/08 et était téléchargé par tout le monde pour rien.
     HISTORIQUE, pour ne pas le redécouvrir : le 13/08 l'image avait déjà été retirée parce
     qu'elle montrait un HALTÈRE entre les jambes, c'est-à-dire le geste du « Squat Gobelet »
     qui existe déjà. On attendait une figurine À LA BARRE ; elle n'est jamais venue, et au
     bout de 12 jours Michel a préféré retirer l'exercice. ⭐ Son identifiant `squat-sumo`
     survit dans EX_IDS : les séances déjà faites gardent tout. */
  'Fentes':                        {img:'exercises/fente-avant-barre-femme.webp'},
  'Leg Curl Couché Machine':       {img:'exercises/leg-curl-allonge.webp'},
  'Curl Ischio-jambiers (Leg Curl)':{img:'exercises/leg-curl-allonge.webp'},
  'Leg Curl Assis Machine':        {img:'exercises/leg-curl-assis-machine.webp'},
  // Nouveaux exercices (figurines fournies)
  'Soulevé de Terre Jambes Tendues':{img:'exercises/souleve-de-terre-jambes-tendues.webp'},
  'Soulevé de Terre Roumain Kettlebell':{img:'exercises/souleve-de-terre-roumain-kettlebell.webp'},
  'Soulevé de Terre Roumain Landmine':{img:'exercises/souleve-de-terre-roumain-landmine.webp'},
  'Soulevé de Terre Sumo Haltères':{img:'exercises/deadlift-sumo-halteres-exercice-jambes-fessiers.webp'},
  'Soulevé de Terre Sumo Kettlebell':{img:'exercises/souleve-de-terre-sumo-kettlebell.webp'},
  'Soulevé de Terre Sumo Landmine':{img:'exercises/souleve-de-terre-sumo-landmine.webp'},
  'Soulevé de Terre Trap Bar':     {img:'exercises/souleve-de-terre-a-la-trap-bar.webp'},
  'Soulevé de Terre avec Déficit': {img:'exercises/souleve-de-terre-avec-deficit.webp'},
  'Soulevé de Terre Machine':      {img:'exercises/souleve-de-terre-avec-machine.webp'},
  'Zercher Deadlift':              {img:'exercises/zercher-deadlift.webp'},
  'Reeves Deadlift':               {img:'exercises/reeves-deadlift.webp'},
  'Glute Ham Raise (GHD)':         {img:'exercises/glute-ham-developer-ghd.webp'},
  'Kettlebell Swing':              {img:'exercises/kettlebell-swing.webp'},
  'Squat Pistol':                  {img:'exercises/squat-pistol.webp'},
  'Squat Kettlebell':              {img:'exercises/kettlebell-back-squat.webp'},
  'Fentes Kettlebell':             {img:'exercises/fentes-avant-kettlebell.webp'},
  'Leg Curl Élastique':            {img:'exercises/leg-curl-avec-elastique-musculation.webp'},
  'Leg Curl Haltère':              {img:'exercises/leg-curl-decline-haltere.webp'},
  'Leg Curl Inversé':              {img:'exercises/leg-curl-inverse-machine-tirage-vertical.webp'},
  'Leg Curl Unilatéral Debout':    {img:'exercises/leg-curl-unilateral-debout-machine.webp'},
  // ── Dos / Trapèzes / Lombaires (lot 2026-07-04) ──
  'Rowing Barre (Tirage Horizontal)':                  {img:'exercises/rowing-barre.webp'},
  // Fourni par Michel le 08/08/2026 (GIF 700×700, 764 Ko) → converti en WebP animé 480 px, 111 Ko :
  // 85 % de moins, au format des 283 autres (médiane 96 Ko). Un GIF brut dans le dossier ferait
  // grossir le cache du service worker pour rien — l'app doit s'ouvrir vite, même en 4G (règle d'or #4).
  'Rowing Yates (Supination)':                         {img:'exercises/rowing-yates-barre.webp'},
  'Rowing Haltère (Tirage Horizontal)':                {img:'exercises/rowing-haltere-un-bras.webp'},
  'Rowing Câble (Tirage Horizontal)':                  {img:'exercises/tirage-horizontal-poulie.webp'},
  'Rowing Machine (Tirage Horizontal)':                {img:'exercises/rowing-assis-machine-prise-pronation.webp'},
  'Rowing Hammer Strength':        {img:'exercises/rowing-assis-machine-hammer-strenght.webp'},
  'Rowing Poitrine Appuyée (Chest Supported)':{img:'exercises/rowing-halteres-banc-incline-prise-neutre.webp'},
  'Tirage Poulie Haute (Lat Pulldown)':           {img:'exercises/tirage-vertical-poitrine.webp'},
  'Tirage Poulie Haute Prise Serrée':{img:'exercises/tirage-vertical-prise-serree.webp'},
  'Tirage Poulie Basse Prise Large':{img:'exercises/tirage-horizontal-prise-large.webp'},
  // ⚠️ NE PAS CONFONDRE AVEC `tirage-vertical-prise-serree.webp` (ligne au-dessus) : celui-là est
  // la poulie HAUTE. Ici c'est la poulie BASSE, assis, poignée en V — envoi Michel 25/08, il
  // l'appelle « tirage horizontal prise serrée ». Vérifié image par image avant de la rattacher :
  // montrer l'animation d'un AUTRE exercice est pire que n'en montrer aucune (R29).
  'Tirage Poulie Basse Prise Serrée':{img:'exercises/tirage-horizontal-poulie-prise-serree.webp'},
  // ⚠️ CORRIGÉ le 01/08 : cette ligne portait `traction-musculation-dos.webp`, qui montre une
  // traction CLASSIQUE sans lest. La cause : « Tractions (Pull-up) » n'existait pas au catalogue,
  // la démo de la traction de base s'était donc posée sur la variante lestée, faute de place.
  // Les deux ont maintenant chacune la leur (nouveau nom de fichier — cache d'images, ft-v437).
  'Traction Lestée':               {img:'exercises/traction-lestee-vraie.webp'},
  'Tractions (Pull-up)':           {img:'exercises/traction-musculation-dos.webp'},
  'Traction Assistée':             {img:'exercises/traction-assistee-machine.webp'},
  'Traction Prise Neutre':         {img:'exercises/traction-prise-neutre.webp'},
  'Pull-over Haltère':             {img:'exercises/pullover-haltere.webp'},
  'Pullover Machine':              {img:'exercises/musculation-pull-over-assis-machine.webp'},
  'Haussements d\'Épaules Barre':  {img:'exercises/shrug-barre.webp'},
  'Haussements d\'Épaules Haltères':{img:'exercises/shrugs-avec-halteres.webp'},
  'Haussements d\'Épaules Câble':  {img:'exercises/shrug-poulie-haussement-epaules.webp'},
  'Hyperextension Machine':        {img:'exercises/extension-lombaire-a-la-machine.webp'},
  // Nouveaux exercices Dos/Trapèzes/Lombaires
  'Rowing Smith Machine':          {img:'exercises/rowing-smith-machine.webp'},
  'Rowing T-Bar Machine':          {img:'exercises/rowing-t-bar-machine.webp'},
  'Rowing Landmine (T-Bar)':       {img:'exercises/rowing-barre-t-landmine.webp'},
  'Rowing Haltères Buste Penché':  {img:'exercises/bent-over-row-avec-halteres.webp'},
  'Meadows Row':                   {img:'exercises/rowing-unilateral-landmine-meadows-row.webp'},
  'Seal Row':                      {img:'exercises/seal-row-halteres.webp'},
  'Renegade Row':                  {img:'exercises/renegade-row.webp'},
  'Tirage Iso-Latéral Hammer Strength':{img:'exercises/tirage-avant-iso-laterale-hammer-strength.webp'},
  'Tirage Incliné Poulie Haute':   {img:'exercises/tirage-incline-poulie-haute.webp'},
  'Tirage Poulie Haute Prise Inversée':{img:'exercises/tirage-vertical-prise-inversee.webp'},
  'Traction Derrière la Nuque':    {img:'exercises/traction-barre-derriere-rear-oull-up.webp'},
  'Rocky Pull-up':                 {img:'exercises/rocky-pull-up.webp'},
  'Sled Pull':                     {img:'exercises/sled-pull.webp'},
  'Pull-over Barre':               {img:'exercises/pull-over-barre.webp'},
  'Pull-over Poulie':              {img:'exercises/pull-over-poulie.webp'},
  'Superman':                      {img:'exercises/superman.webp'},
  // Fournie en PNG FIXE et TRANSPARENT (08/08), avec les deux poses côte à côte. Trois corrections
  // avant intégration, chacune trouvée en mesurant l'existant plutôt qu'en supposant :
  //   ① fond APLATI sur blanc — les 296 autres images ont un fond blanc opaque, et l'app est sombre
  //      par défaut : laissée transparente, la figurine serait apparue sur fond noir, seule du lot ;
  //   ② rendue ANIMÉE (demande de Michel) — les deux poses découpées et alignées sur la marche, qui
  //      ne bouge donc pas d'une image à l'autre ;
  //   ③ recadrée en CARRÉ. La première version faisait 184×480 (rapport 0,38), la plus étroite des
  //      296 — or la vignette est un carré en `object-fit:cover` (ligne ~508) : elle aurait ROGNÉ
  //      la tête et la marche. La médiane des autres images est 1,00 : ce n'est pas un hasard.
  // 185 Ko → 16 Ko.
  'Jefferson Curl':                {img:'exercises/jefferson-curl.webp'},
  'Haussements d\'Épaules Overhead':{img:'exercises/overhead-shrug.webp'},
  // ── Cuisses / Quadriceps (lot 2026-07-04) ──
  'Squat Bulgare':                 {img:'exercises/squat-bulgare-halteres-exercice-musculation.webp'},
  'Smith Machine Squat':           {img:'exercises/squat-smith-machine-exercice-musculation.webp'},
  'Extension Quadriceps (Leg Extension)':{img:'exercises/leg-extension-exercice-musculation.webp'},
  'Fentes Marchées':               {img:'exercises/fentes-marchees-avec-sandbag.webp'},
  'Smith Machine Fentes':          {img:'exercises/split-squat-smith-machine.webp'},
  'Hip Thrust Machine (Poussée de Hanche)':     {img:'exercises/hip-thrust-a-la-machine.webp'},
  'Farmer\'s Walk':                {img:'exercises/marche-du-fermier-avec-kettlebells.webp'},
  // Nouveaux exercices cuisses
  'Extension Quadriceps Unilatérale':{img:'exercises/leg-extension-iso-lateral-unilateral-hammer-strenght.webp'},
  'Hack Squat Inversé':            {img:'exercises/hack-squat-inverse.webp'},
  'Pendulum Squat':                {img:'exercises/pendulum-squat.webp'},
  'Belt Squat':                    {img:'exercises/belt-squat.webp'},
  'Safety Bar Squat':              {img:'exercises/safety-bar-squat.webp'},
  'Overhead Squat':                {img:'exercises/overhead-squat.webp'},
  'Pin Squat':                     {img:'exercises/pin-squat.webp'},
  'Sissy Squat':                   {img:'exercises/sissy-squat.webp'},
  'Cossack Squat':                 {img:'exercises/cossack-squat.webp'},
  'Squat Bande Élastique':         {img:'exercises/squat-bande-elastique.webp'},
  'Chaise (Wall Sit)':             {img:'exercises/squat-statique-contre-mur-exercice-chaise.webp'},
  'Presse à Cuisses Iso-Latérale': {img:'exercises/presse-cuisse-iso-laterale-hammer-stenght.webp'},
  'Sled Push':                     {img:'exercises/sled-push-hyrox.webp'},
  'Croix de Fer Haltères':         {img:'exercises/croix-de-fer-halteres.webp'},
  // ⚠️ Fichiers -v2 (01/08/2026, l'œil de Michel en séance) : les DEUX animations d'origine
  // étaient INVERSÉES à la source (le fichier « abduction » montrait une adduction et vice
  // versa). Renommés en -v2 plutôt que permutés sur place : le cache d'images des téléphones
  // (ft-images, jamais vidé) aurait continué de servir l'ancienne image inversée à l'infini.
  'Abduction Cuisses (Leg Abduction)':{img:'exercises/leg-abduction-machine-v2.webp'},
  'Adduction Cuisses (Leg Adduction)':{img:'exercises/leg-adduction-machine-v2.webp'},
  'Chest Press Machine Déclinée':  {img:'exercises/chest-press-machine-declinee.webp'},
  'Dips Triceps (Buste Droit)':    {img:'exercises/dips-triceps-paralleles.webp'},
  'Montée sur Box (Step-up)':      {img:'exercises/montee-sur-box-barre.webp'}, // version barre (envoi Michel 01/08)
  'Montée sur Box Haltères':       {img:'exercises/montee-sur-box-halteres-classique.webp'}, // la montée CLASSIQUE remplace l'ancienne démo latérale (01/08)
  'Dips Machine Assistée':         {img:'exercises/dips-assiste-machine.webp'},
  'Dips Assis Machine (Seated Dip)':{img:'exercises/dips-assis-machine-avec-poids.webp'},
  'Développé Nuque':               {img:'exercises/developpe-nuque-barre-guidee.webp'},
  // ── Épaules + Trapèzes (lot 2026-07-06) ──
  'Développé Arnold (Arnold Press)':{img:'exercises/developpe-arnold-exercice-musculation.webp'},
  'Développé Militaire Haltères':{img:'exercises/developpe-epaule-halteres.webp'},
  'Développé Militaire':{img:'exercises/developpe-militaire-exercice-musculation.webp'},
  'Élévations Latérales Machine':{img:'exercises/elevation-laterale-machine.webp'},
  'Élévations Frontales':{img:'exercises/elevations-frontales-exercice-musculation.webp'},
  'Élévations Latérales (Lateral Raise)':{img:'exercises/elevations-laterales-exercice-musculation.webp'},
  'Élévations Latérales Câble':{img:'exercises/elevations-laterales-poulie.webp'},
  'Tirage Visage (Face Pull)':{img:'exercises/face-pull.webp'},
  'Machine Oiseau':{img:'exercises/pec-deck-inverse.webp'},
  'Développé Épaules Machine':{img:'exercises/presse-epaule-exercice-musculation.webp'},
  'Y Raise / W Raise':{img:'exercises/elevation-en-y-a-la-poulie.webp'},
  'Oiseau':{img:'exercises/oiseau-assis-sur-banc.webp'},
  'Tirage Menton':{img:'exercises/tirage-menton-machine-guidee.webp'},
  'Tirage Menton Kettlebell':{img:'exercises/tirage-menton-avec-kettlebell.webp'},
  'Développé Épaules Kettlebell':{img:'exercises/developpe-epaule-avec-kettlebell.webp'},
  'Développé Landmine (Épaules)':{img:'exercises/developpe-landmine.webp'},
  'Écarté Arrière Élastique':{img:'exercises/ecarte-arriere-elastique.webp'},
  'Élévation Frontale Allongée Barre':{img:'exercises/elevation-frontale-allongee-a-la-barre.webp'},
  'Élévation Latérale Poulie Inclinée':{img:'exercises/elevation-laterale-a-la-poulie-en-inclinaison.webp'},
  'Élévation Latérale Landmine':{img:'exercises/elevation-laterale-landmine-exercice-musculation.webp'},
  'Élévations Latérales Kettlebell':{img:'exercises/elevation-laterales-avec-kettlebell.webp'},
  'Rotation Interne Épaule Élastique':{img:'exercises/exercice-rotation-interne-epaule-elastique-renforcement-coiffe-rotateurs-prevention-blessures-musculation.webp'},
  'Face Pull Couché Poulie':{img:'exercises/face-pull-couche-a-la-poulie.webp'},
  'Oiseau Poulie 45°':{img:'exercises/oiseau-a-la-poulie-a-45.webp'},
  'Passage d\'Épaule Élastique':{img:'exercises/passage-depaule-avec-elastique.webp'},
  // Deux exercices qui n'avaient AUCUNE démo — trouvées dans le dossier source de Michel (01/08) :
  'Clean & Jerk':{img:'exercises/epaule-jete-halterophilie.webp'},
  // ⚠️ CORRIGÉ le 01/08 : cette ligne pointait sur `shrug-machine-mollets.webp` — une animation qui
  // montre un HAUSSEMENT D'ÉPAULES (trapèzes en rouge) fait SUR la machine à mollets, pas une
  // élévation de mollets. Le nom du fichier le disait déjà. Erreur posée en ft-v693, repérée en
  // vérifiant le contenu à l'arrivée du vrai fichier. L'ancien fichier reste sur le disque, débranché.
  // (Nouveau NOM de fichier obligatoire : le cache d'images des téléphones ne se vide jamais — ft-v437.)
  'Mollets Machine Debout':{img:'exercises/elevations-mollets-debout-machine.webp'},
  'Mollets Machine Assise':{img:'exercises/elevations-mollets-assis-machine.webp'},
  'Élévations Mollets Penché (Donkey Calf Raise)':{img:'exercises/elevations-mollets-donkey.webp'},
  'Presse Mollets (Leg Press)':{img:'exercises/elevations-mollets-presse-45.webp'},
  // Les 14 exercices AJOUTÉS au catalogue le 01/08 (animations du dossier source de Michel) :
  'Pompes (Push-up)':{img:'exercises/pompe-musculation.webp'},
  'Hip Thrust Barre (Poussée de Hanche)':{img:'exercises/hip-thrust-barre.webp'}, // la version BARRE (envoi Michel 01/08 — la machine, elle, vit sur « Poussée de Hanche Machine »)
  'Pompes Déficit (Deficit Push-up)':{img:'exercises/pompes-deficit.webp'},
  'Pompes Diamant':{img:'exercises/pompes-diamant.webp'},
  'Pompes Lestées':{img:'exercises/pompes-lestees.webp'},
  'Développé Couché avec Chaînes':{img:'exercises/developpe-couche-avec-chaines.webp'},
  'Développé Couché Larsen (Larsen Press)':{img:'exercises/developpe-couche-larsen.webp'},
  'Développé Couché Unilatéral Kettlebell':{img:'exercises/developpe-couche-unilateral-kettlebell.webp'},
  'Développé Incliné Poulie':{img:'exercises/developpe-incline-poulie.webp'},
  'Écarté Incliné Haltères':{img:'exercises/ecartes-incline-avec-halteres.webp'},
  'Écarté Décliné Haltères':{img:'exercises/ecartes-decline-avec-halteres.webp'},
  'Développé Décliné Haltères':{img:'exercises/developpe-decline-halteres.webp'},
  'Soulevé de Terre Roumain Barre':{img:'exercises/souleve-de-terre-roumain-barre.webp'},
  // Roumain Haltères : animation FABRIQUÉE (01/08) depuis l'infographie de Michel (2 poses + fondu)
  // — la vraie animation 12 images n'existe pas chez sa source ; à remplacer si elle apparaît un jour.
  'Soulevé de Terre Roumain Haltères':{img:'exercises/souleve-de-terre-roumain-halteres.webp'},
  'Soulevé de Terre Roumain Unilatéral':{img:'exercises/souleve-de-terre-roumain-unilateral.webp'}, // style vidéo sombre (seule dispo) — à remplacer si mieux un jour
  'Hip Thrust Unilatéral (Poussée de Hanche)':{img:'exercises/hip-thrust-barre-unilateral.webp'},
  // Lots « cardio » et « chariot » du 01/08 — dont 4 exercices du catalogue qui n'avaient AUCUNE
  // démo (Burpees, Sauts à la Corde, Grimpeur, Box Jump) : le cardio était le parent pauvre.
  'Burpees':{img:'exercises/burpees.webp'},
  'Sauts à la Corde':{img:'exercises/sauts-a-la-corde.webp'},
  'Grimpeur (Mountain Climber)':{img:'exercises/grimpeur-mountain-climber.webp'},
  // ─── Abdominaux illustrés le 08/08/2026 (archive fournie par Michel) ──────────────────────
  // Le groupe le plus démuni du catalogue : 16 exercices sur 19 sans démonstration, alors que
  // ce sont les mouvements des débutants. Chaque image a été VUE avant d'être inscrite (planche
  // de vignettes), jamais rattachée sur la foi du nom de fichier.
  // GIF 700×700 (~700 Ko) → WebP animé 480 px : 7,1 Mo devenus 902 Ko, −88 %, animation intacte
  // (règle d'or #4 : l'app doit s'ouvrir vite, même en 4G).
  'Crunch':                     {img:'exercises/crunch-au-sol.webp'},
  'Crunch Machine':             {img:'exercises/crunch-machine.webp'},
  'Crunch Poulie':              {img:'exercises/crunch-poulie-haute.webp'},
  'Drapeau (Dragon Flag)':      {img:'exercises/dragon-flag.webp'},
  'Gainage':                    {img:'exercises/planche-gainage.webp'},
  'Hollow Body':                {img:'exercises/hollow-hold.webp'},
  'Planche Latérale (Side Plank)':{img:'exercises/planche-laterale.webp'},
  'Roue Abdominale (Ab Wheel)': {img:'exercises/roue-abdominale.webp'},
  'Chaise Romaine':             {img:'exercises/chaise-romaine-releve-jambes.webp'},
  'Relevé de Jambes':           {img:'exercises/releve-de-jambes-suspendu.webp'},
  // ⚠️ Rattaché en DEUXIÈME lecture, après correction de Michel. À la vignette j'avais lu « rotation
  // assise sur un banc » et je l'avais écartée ; en zoomant, la personne est assise AU SOL, buste
  // incliné en arrière, **pieds bloqués sous les cales du banc**, un disque en main. Le banc ne sert
  // qu'à caler les pieds : c'est la rotation russe classique. Une vignette de 200 px ne suffit pas
  // toujours — quand un détail décide du rattachement, il faut zoomer.
  'Rotation Russe (Russian Twist)':{img:'exercises/rotation-russe.webp'},
  'Box Jump':{img:'exercises/box-jump.webp'},
  'Assault Air Bike':{img:'exercises/assault-air-bike.webp'},
  'Ergomètre de Ski (Ski Erg)':{img:'exercises/ergometre-de-ski.webp'},
  'Jumping Jack':{img:'exercises/jumping-jack.webp'},
  'Marche de l\'Ours (Bear Crawl)':{img:'exercises/marche-de-lours-bear-crawl.webp'},
  'Wall Ball':{img:'exercises/wall-ball.webp'},
  'Chariot de Puissance — Poussée':{img:'exercises/chariot-poussee.webp'},
  'Chariot de Puissance — Tirage en Avançant':{img:'exercises/chariot-tirage-avance.webp'},
  'Chariot de Puissance — Tirage Dos':{img:'exercises/chariot-tirage-dos.webp'},
  'Chariot de Puissance — Tirage de Côté':{img:'exercises/chariot-tirage-de-cote.webp'},
  'Chariot de Puissance — Tirage Inversé Jambes':{img:'exercises/chariot-tirage-inverse-jambes.webp'},
  'Chariot de Puissance — Tirage Épaules':{img:'exercises/chariot-tirage-epaules.webp'},
  'Chariot de Puissance — Fentes Arrière':{img:'exercises/chariot-fentes-arriere.webp'},
  'Chariot de Puissance — Curl Biceps':{img:'exercises/chariot-curl-biceps.webp'},
  'Chariot de Puissance — Extension Triceps':{img:'exercises/chariot-extension-triceps.webp'},
  // Lots « dos », « épaules » et « pecs » du 01/08 (fin de soirée) — beaucoup d'ÉLASTIQUE et de
  // TRX : le matériel est dans le nom, une vignette élastique sur l'exercice classique mentirait.
  'Traction Supination (Chin-up)':{img:'exercises/traction-supination-chin-up.webp'},
  'Muscle-up':{img:'exercises/muscle-up.webp'},
  'Tractions aux Anneaux':{img:'exercises/tractions-aux-anneaux.webp'},
  'Traction Australienne (Poids du Corps)':{img:'exercises/traction-australienne.webp'},
  'Traction Assistée avec Banc':{img:'exercises/traction-assistee-avec-banc.webp'},
  'Suspension Passive (Dead Hang)':{img:'exercises/suspension-passive-dead-hang.webp'},
  'Rowing Inversé sous une Table':{img:'exercises/rowing-inverse-sous-table.webp'},
  'Rowing Buste Penché Élastique':{img:'exercises/rowing-buste-penche-elastique.webp'},
  'Rowing Horizontal Élastique':{img:'exercises/rowing-horizontal-elastique.webp'},
  'Rowing Unilatéral Élastique':{img:'exercises/rowing-unilateral-elastique.webp'},
  'Tirage Vertical Alterné Élastique':{img:'exercises/tirage-vertical-alterne-elastique.webp'},
  'Rowing TRX (Sangles)':{img:'exercises/rowing-trx-sangles.webp'},
  'Traction Australienne TRX (Sangles)':{img:'exercises/traction-australienne-trx-sangles.webp'},
  'Bird Dog':{img:'exercises/bird-dog.webp'},
  'Extension Lombaire sur Ballon':{img:'exercises/extension-lombaire-ballon.webp'},
  'Planche Inversée':{img:'exercises/planche-inversee.webp'},
  'Développé Épaules Élastique':{img:'exercises/developpe-epaules-elastique.webp'},
  'Développé Épaules Assis Élastique':{img:'exercises/developpe-epaules-assis-elastique.webp'},
  'Développé Épaules Unilatéral Élastique':{img:'exercises/developpe-epaules-unilateral-elastique.webp'},
  'Élévations Latérales Unilatérale Poulie':{img:'exercises/elevations-laterales-unilaterale-poulie.webp'},
  'Oiseau Élastique':{img:'exercises/oiseau-elastique.webp'},
  'Oiseau Inversé TRX (Sangles)':{img:'exercises/oiseau-inverse-trx-sangles.webp'},
  'Rotation Externe Épaule Poulie':{img:'exercises/rotation-externe-epaule-poulie.webp'},
  'Handstand Push-up Suspendu (Sangles)':{img:'exercises/handstand-push-up-suspendu.webp'},
  'Développé Couché au Sol (Floor Press)':{img:'exercises/developpe-couche-au-sol-floor-press.webp'},
  'Développé Couché Élastique':{img:'exercises/developpe-couche-elastique.webp'},
  'Développé Décliné Élastique':{img:'exercises/developpe-decline-elastique.webp'},
  'Écarté Poulie Haute à Genoux':{img:'exercises/ecarte-poulie-haute-a-genoux.webp'},
  'Écarté Élastique':{img:'exercises/ecarte-elastique.webp'},
  'Écarté TRX (Sangles)':{img:'exercises/ecarte-trx-sangles.webp'},
  'Chest Press TRX (Sangles)':{img:'exercises/chest-press-trx-sangles.webp'},
  'Pompes Inclinées TRX (Sangles)':{img:'exercises/pompes-inclinees-trx-sangles.webp'},
  // Lot « triceps » du 01/08 — ① 11 exercices du catalogue qui n'avaient AUCUNE démo (le plus gros
  // rattrapage du soir : la famille triceps était presque entièrement muette) ; ② 11 nouveaux.
  // Restent volontairement SANS démo, faute de fichier correspondant : Dips Lestés · Skull Crusher
  // Barre EZ · Triceps Corde Poulie (pushdown à la corde) — mieux vaut aucune vignette qu'une fausse.
  'Bench Dips':{img:'exercises/bench-dips-sur-banc.webp'},
  'Extension Nuque Haltère':{img:'exercises/extension-nuque-haltere-assis.webp'},
  'Extension Nuque Poulie Haute':{img:'exercises/extension-nuque-poulie-haute-corde.webp'},
  'Extension Triceps':{img:'exercises/extension-triceps-verticale-haltere.webp'},
  'Extension Triceps Arrière (Kickback)':{img:'exercises/triceps-kickback-debout-halteres.webp'},
  'Extension Triceps Couché Haltères':{img:'exercises/extension-triceps-couche-halteres.webp'},
  'Triceps Poulie':{img:'exercises/triceps-poulie-haute-barre.webp'},
  'Triceps Machine':{img:'exercises/triceps-machine.webp'},
  'Triceps Poulie Basse':{img:'exercises/triceps-poulie-basse-verticale.webp'},
  'Dips aux Anneaux':{img:'exercises/dips-aux-anneaux.webp'},
  'Dips entre Deux Bancs':{img:'exercises/dips-entre-deux-bancs.webp'},
  'Tate Press':{img:'exercises/tate-press.webp'},
  'Handstand Push-up (ATR)':{img:'exercises/handstand-push-up.webp'},
  'Extension Triceps Banc Incliné Haltères':{img:'exercises/extension-triceps-banc-incline-halteres.webp'},
  'Extension Triceps Décliné Haltères':{img:'exercises/extension-triceps-decline-halteres.webp'},
  'Extension Triceps Concentrée Poulie':{img:'exercises/extension-triceps-concentree-poulie.webp'},
  'Extension Triceps Nuque Élastique':{img:'exercises/extension-triceps-nuque-elastique.webp'},
  'Extension Triceps Verticale Élastique':{img:'exercises/extension-triceps-verticale-elastique.webp'},
  'Extension Triceps TRX (Sangles)':{img:'exercises/extension-triceps-trx-sangles.webp'},
  'Extension Triceps Allongée TRX (Sangles)':{img:'exercises/extension-triceps-trx-allonge.webp'},
  // Lot « quadri » du 01/08 : 16 exercices qui ENTRENT au catalogue avec leur animation (8 vrais
  // manquants + 5 élastique + 3 TRX). Le matériel est dans le nom — une vignette élastique sur un
  // exercice classique mentirait sur l'exercice (leçon du curl incliné poulie, ft-v703).
  'Squat Poids du Corps (Air Squat)':{img:'exercises/squat-poids-du-corps-air-squat.webp'},
  'Fentes Croisées (Curtsy Lunge)':{img:'exercises/fentes-croisees-curtsy-lunge.webp'},
  'Jefferson Squat':{img:'exercises/jefferson-squat.webp'},
  'Soulevé de Terre Valise (Suitcase)':{img:'exercises/souleve-de-terre-valise.webp'},
  'Squat Sauté (Jump Squat)':{img:'exercises/squat-saute-jump-squat.webp'},
  'Squat avec Rotation du Tronc':{img:'exercises/squat-avec-rotation-du-tronc.webp'},
  'Sissy Squat Machine':{img:'exercises/sissy-squat-machine.webp'},
  'Extension Quadriceps Unilatérale Machine à Dips':{img:'exercises/extension-quadriceps-unilaterale-machine-dips.webp'},
  'Squat Bulgare Élastique':{img:'exercises/squat-bulgare-elastique.webp'},
  'Extension Quadriceps Élastique':{img:'exercises/extension-quadriceps-elastique.webp'},
  'Overhead Squat Élastique':{img:'exercises/overhead-squat-elastique.webp'},
  'Split Squat Élastique (Fente Statique)':{img:'exercises/split-squat-elastique.webp'},
  'Squat Barre avec Bandes Élastiques':{img:'exercises/squat-barre-avec-bandes-elastiques.webp'},
  'Squat TRX (Sangles)':{img:'exercises/squat-trx-sangles.webp'},
  'Split Squat TRX (Sangles)':{img:'exercises/split-squat-trx-sangles.webp'},
  'Squat Pistol TRX (Sangles)':{img:'exercises/squat-pistol-trx-sangles.webp'},
  // Lot mollets + triceps (01/08, envoi du soir) — chaque animation vérifiée AVANT branchement :
  // le « barre au front » est bien la version allongée au banc (skull crusher), et les deux mollets
  // sont les versions BARRE (debout sur les épaules / assis barre sur les genoux). Le mouvement est
  // le même que sur machine → branchés sur les exercices génériques existants, rien à créer.
  'Barre au Front':{img:'exercises/barre-au-front-triceps.webp'},
  'Élévations Mollets Debout':{img:'exercises/elevations-mollets-debout-barre.webp'},
  'Élévations Mollets Assis':{img:'exercises/elevations-mollets-assis-barre.webp'},
  // Lot biceps (01/08) : 6 branchements + 2 nouveaux exercices
  'Curl Haltères':{img:'exercises/curl-halteres-alterne.webp'},
  'Curl Incliné':{img:'exercises/curl-haltere-incline.webp'},
  'Curl Concentré':{img:'exercises/curl-concentre.webp'},
  'Curl Araignée (Spider Curl)':{img:'exercises/curl-araignee-spider.webp'},
  'Marteau':{img:'exercises/curl-marteau.webp'},
  'Curl Pupitre Machine':{img:'exercises/curl-pupitre-machine.webp'},
  'Curl Pupitre Barre EZ (Larry Scott)':{img:'exercises/curl-pupitre-barre-ez-larry-scott.webp'},
  'Waiter Curl':{img:'exercises/waiter-curl.webp'},
  'Écarté Hyght (Hyght Fly)':{img:'exercises/hyght-dumbell-fly.webp'},
  'Hex Press Smith Machine':{img:'exercises/hex-press-a-la-smith-machine.webp'},
  'Chest Press Poulie Assis':{img:'exercises/chest-press-poulie-assis.webp'},
  'Svend Press (Serrage de Plaque)':{img:'exercises/svend-press.webp'},
  'Presse à Cuisses sur le Côté':{img:'exercises/presse-a-cuisse-sur-le-cote.webp'},
  'Hack Squat Assis':{img:'exercises/hack-squat-assis.webp'},
  'Overhead Squat Haltères':{img:'exercises/overhead-squat-halteres.webp'},
  'Arraché Debout (Muscle Snatch)':{img:'exercises/muscle-snatch-halterophilie.webp'},
  'Rotation Externe Épaule Abduction':{img:'exercises/rotation-externe-de-epaule-en-abduction.webp'},
  'Rotation Externe Épaule Élastique':{img:'exercises/rotation-externe-epaule-exercice-renforcement-elastique.webp'},
  'Rotation Interne 90° Poulie':{img:'exercises/rotation-interne-a-90-a-la-poulie.webp'},
  // ── Épaules + Trapèzes — 2e partie (lot 2026-07-06) ──
  'Smith Machine Développé Militaire':{img:'exercises/developpe-epaules-smith-machine.webp'},
  'Élévations Frontales Câble':{img:'exercises/elevation-frontale-poulie-basse.webp'},
  'Élévation Frontale Banc Incliné':{img:'exercises/elevation-frontale-banc-incline.webp'},
  'Élévation Latérale Inclinée Haltère':{img:'exercises/elevation-laterale-incline-haltere.webp'},
  'Rotation Externe Épaule Haltère':{img:'exercises/rotation-externe-epaule-haltere.webp'},
  'Développé Épaules Assis Machine (Shoulder Press)':{img:'exercises/shoulder-press-machine.webp'},
  'Tirage Menton Élastique':{img:'exercises/tirage-menton-avec-elastique.webp'},
  'Thruster':{img:'exercises/thruster.webp'},
  'Thruster Kettlebell':{img:'exercises/thruster-kettlebell.webp'},
  'Russian Twist Développé Épaules':{img:'exercises/russian-twist-avec-developpe-epaule.webp'},
  'Développé Haltères Assis':{img:'exercises/developpe-halteres-assis.webp'},   // 2 poses animées — banc incliné, deltoïde ANTÉRIEUR en rouge (vérifié au zoom, 09/08)
  'Skull Crusher Barre EZ':{img:'exercises/skull-crusher-barre-ez.webp'},   // 2 poses animées — barre EZ, ondulation vérifiée au zoom (09/08)
  'Extension Fessiers Arrière (Kickback)':{img:'exercises/kickback-cable-fessiers.webp'},   // 2 poses CÔTE À CÔTE (pas animées : zooms et angles différents, la figurine sautait) · figurine féminine
  'Hip Thrust Haltère (Poussée de Hanche)':{img:'exercises/hip-thrust-haltere.webp'},   // 2 poses ANIMÉES (même cadrage, banc immobile → alignement propre) · figurine féminine (2ᵉ du catalogue)
};
// Mapping groupe musculaire → SVG local (hors connexion)
const _MUSCLE_FILE={
  'Pectoraux':'muscles/chest.svg','Dos':'muscles/back.svg','Trapèzes':'muscles/back.svg',
  'Épaules':'muscles/shoulders.svg','Biceps':'muscles/arms.svg','Triceps':'muscles/arms.svg',
  'Avant-bras':'muscles/arms.svg','Jambes':'muscles/legs.svg','Fessiers':'muscles/glutes.svg',
  'Abdominaux':'muscles/abs.svg','Mollets':'muscles/calves.svg','Full Body':'muscles/chest.svg',
};

const EX_EN={
  // Pectoraux
  'Développé Couché':'bench press barbell','Développé Couché Haltères':'bench press dumbbell',
  // — les 14 du 01/08/2026 —
  'Pompes (Push-up)':'push up','Développé Couché avec Chaînes':'bench press with chains',
  'Développé Couché Larsen (Larsen Press)':'larsen press','Développé Couché Unilatéral Kettlebell':'single arm kettlebell bench press',
  'Développé Incliné Poulie':'incline cable press','Écarté Incliné Haltères':'incline dumbbell fly',
  'Écarté Hyght (Hyght Fly)':'hyght dumbbell fly','Écarté Décliné Haltères':'decline dumbbell fly','Hip Thrust Unilatéral (Poussée de Hanche)':'single leg barbell hip thrust','Curl Pupitre Barre EZ (Larry Scott)':'ez bar preacher curl','Waiter Curl':'waiter curl dumbbell','Hex Press Smith Machine':'hex press smith machine',
  'Chest Press Poulie Assis':'seated cable chest press','Svend Press (Serrage de Plaque)':'svend press plate',
  'Presse à Cuisses sur le Côté':'side leg press machine','Hack Squat Assis':'seated hack squat machine',
  'Overhead Squat Haltères':'dumbbell overhead squat','Arraché Debout (Muscle Snatch)':'barbell muscle snatch',
  'Développé Incliné':'incline bench press','Développé Incliné Haltères':'incline bench press dumbbell',
  'Développé Décliné':'decline bench press','Développé Décliné Haltères':'decline bench press dumbbell',
  'Écarté Haltères':'dumbbell fly chest','Écarté Poulie':'cable fly chest',
  'Croisé Poulie (Cable Crossover)':'cable crossover',
  'Pec Deck':'pec deck fly','Chest Press Machine Horizontale':'chest press machine',
  'Chest Press Machine Inclinée':'incline chest press machine','Chest Press Machine Déclinée':'decline chest press machine',
  'Dips':'chest dips','Dips Triceps (Buste Droit)':'parallel bar dip','Dips Assis Machine (Seated Dip)':'seated dip machine',
  'Dips Machine Assistée':'assisted dip machine',
  'Pompes Lestées':'push up weighted','Pompes Déficit (Deficit Push-up)':'deficit push up','Pompes Diamant':'diamond push up',
  'Smith Machine Développé Couché':'smith machine bench press','Smith Machine Développé Incliné':'smith machine incline bench press',
  // Dos
  'Soulevé de Terre':'deadlift conventional','Soulevé de Terre Sumo':'sumo deadlift',
  'Tirage en Rack (Rack Pull)':'rack pull barbell',
  'Inclinaison Lombaire (Good Morning)':'good morning barbell',
  'Rowing Barre (Tirage Horizontal)':'barbell row bent over','Rowing Haltère (Tirage Horizontal)':'dumbbell row one arm','Rowing Câble (Tirage Horizontal)':'cable row seated',
  'Rowing Yates (Supination)':'yates row barbell',
  'Rowing Poitrine Appuyée (Chest Supported)':'chest supported row',
  'Rowing Machine (Tirage Horizontal)':'seated row machine','Rowing Hammer Strength':'hammer strength row',
  'Tirage Poulie Haute (Lat Pulldown)':'lat pulldown cable','Tirage Poulie Haute Prise Serrée':'lat pulldown close grip',
  'Tirage Nuque':'behind neck pulldown',
  'Tirage Poulie Basse Prise Large':'seated cable row wide grip','Tirage Poulie Basse Prise Serrée':'seated cable row close grip',
  'Traction Lestée':'pull-up weighted','Traction Assistée':'assisted pull up machine','Traction Prise Neutre':'neutral grip pull up',
  'Pull-over':'pullover barbell','Pull-over Haltère':'pullover dumbbell','Pullover Machine':'pullover machine',
  // Trapèzes
  'Haussements d\'Épaules (Shrugs)':'barbell shrug',
  'Haussements d\'Épaules Barre':'barbell shrug','Haussements d\'Épaules Haltères':'dumbbell shrug',
  'Haussements d\'Épaules Câble':'cable shrug','Tirage Menton':'upright row barbell',
  'Farmer\'s Walk':'farmers walk',
  // Épaules
  'Développé Militaire':'overhead press barbell','Développé Militaire Haltères':'overhead press dumbbell',
  'Développé Haltères Assis':'seated dumbbell press',
  'Développé Arnold (Arnold Press)':'arnold press','Développé Épaules Machine':'shoulder press machine',
  'Développé Épaules Assis Machine (Shoulder Press)':'seated machine shoulder press',
  'Smith Machine Développé Militaire':'smith machine overhead press',
  'Élévations Latérales (Lateral Raise)':'lateral raise dumbbell','Élévations Latérales Câble':'cable lateral raise',
  'Élévations Latérales Machine':'machine lateral raise',
  'Élévations Frontales':'front raise dumbbell','Élévations Frontales Câble':'cable front raise',
  'Élévations Frontales Machine':'machine front raise',
  'Oiseau':'rear delt fly dumbbell','Machine Oiseau':'rear delt fly machine',
  'Tirage Visage (Face Pull)':'face pull cable','Tirage Menton Kettlebell':'upright row kettlebell',
  'Y Raise / W Raise':'y raise band','Glissement au Mur (Wall Slide)':'wall slide scapular',
  // Biceps
  'Curl Barre':'barbell bicep curl','Curl Haltères':'dumbbell bicep curl',
  'Curl Poulie':'cable bicep curl','Curl EZ':'ez bar curl',
  'Curl Barre EZ Prise Large':'ez bar curl wide grip',
  'Curl Incliné':'incline dumbbell curl','Curl Concentré':'concentration curl',
  'Curl Câble en Croix (Bayesian Curl)':'bayesian curl cable','Curl Araignée (Spider Curl)':'spider curl',
  'Curl Zottman':'zottman curl','Marteau':'hammer curl',
  'Curl Machine':'bicep curl machine','Curl Pupitre Machine':'preacher curl machine',
  // Triceps
  'Dips Lestés':'dips weighted','Bench Dips':'bench dip',
  'Barre au Front':'skull crusher','Skull Crusher Barre EZ':'skull crusher ez bar',
  'Extension Triceps':'triceps extension overhead','Extension Triceps Couché Haltères':'lying triceps extension dumbbell',
  'Extension Nuque Haltère':'overhead triceps extension dumbbell',
  'Extension Nuque Poulie Haute':'overhead cable triceps extension',
  'Triceps Poulie':'triceps pushdown cable','Triceps Corde Poulie':'triceps rope pushdown',
  'Triceps Poulie Basse':'low cable triceps extension',
  'Extension Triceps Arrière (Kickback)':'triceps kickback dumbbell',
  'Triceps Machine':'triceps machine',
  // Jambes
  // — cardio + chariot (01/08) —
  'Assault Air Bike':'assault air bike','Ergomètre de Ski (Ski Erg)':'ski erg',
  'Jumping Jack':'jumping jack','Marche de l\'Ours (Bear Crawl)':'bear crawl','Wall Ball':'wall ball shot',
  'Chariot de Puissance — Poussée':'power sled push','Chariot de Puissance — Tirage en Avançant':'power sled pull forward',
  'Chariot de Puissance — Tirage Dos':'power sled row','Chariot de Puissance — Tirage de Côté':'power sled lateral pull',
  'Chariot de Puissance — Tirage Inversé Jambes':'power sled reverse drag','Chariot de Puissance — Tirage Épaules':'power sled shoulder raise',
  'Chariot de Puissance — Fentes Arrière':'power sled reverse lunge','Chariot de Puissance — Curl Biceps':'power sled biceps curl',
  'Chariot de Puissance — Extension Triceps':'power sled triceps extension',
  // — les 32 nouveaux des lots dos / épaules / pecs (01/08) —
  'Tractions (Pull-up)':'pull up','Traction Supination (Chin-up)':'chin up','Muscle-up':'muscle up bar',
  'Tractions aux Anneaux':'ring pull up','Traction Australienne (Poids du Corps)':'australian pull up',
  'Traction Assistée avec Banc':'assisted pull up bench','Suspension Passive (Dead Hang)':'dead hang',
  'Rowing Inversé sous une Table':'inverted row under table','Rowing Buste Penché Élastique':'bent over row resistance band',
  'Rowing Horizontal Élastique':'seated row resistance band','Rowing Unilatéral Élastique':'single arm row resistance band',
  'Tirage Vertical Alterné Élastique':'alternating lat pulldown resistance band','Rowing TRX (Sangles)':'trx row',
  'Traction Australienne TRX (Sangles)':'trx inverted row','Bird Dog':'bird dog exercise',
  'Extension Lombaire sur Ballon':'back extension stability ball','Planche Inversée':'reverse plank',
  'Développé Épaules Élastique':'shoulder press resistance band','Développé Épaules Assis Élastique':'seated shoulder press resistance band',
  'Développé Épaules Unilatéral Élastique':'single arm shoulder press resistance band',
  'Élévations Latérales Unilatérale Poulie':'single arm cable lateral raise','Oiseau Élastique':'reverse fly resistance band',
  'Oiseau Inversé TRX (Sangles)':'trx reverse fly','Rotation Externe Épaule Poulie':'cable external rotation',
  'Handstand Push-up Suspendu (Sangles)':'suspended handstand push up',
  'Développé Couché au Sol (Floor Press)':'floor press barbell','Développé Couché Élastique':'bench press resistance band',
  'Développé Décliné Élastique':'decline press resistance band','Écarté Poulie Haute à Genoux':'kneeling high cable fly',
  'Écarté Élastique':'chest fly resistance band','Écarté TRX (Sangles)':'trx chest fly',
  'Chest Press TRX (Sangles)':'trx chest press','Pompes Inclinées TRX (Sangles)':'trx incline push up',
  // — les 11 nouveaux du lot « triceps » (01/08) —
  'Dips aux Anneaux':'ring dips','Dips entre Deux Bancs':'bench dips between two benches',
  'Tate Press':'tate press dumbbell','Handstand Push-up (ATR)':'handstand push up',
  'Extension Triceps Banc Incliné Haltères':'incline dumbbell triceps extension',
  'Extension Triceps Décliné Haltères':'decline dumbbell triceps extension',
  'Extension Triceps Concentrée Poulie':'concentration cable triceps extension',
  'Extension Triceps Nuque Élastique':'overhead triceps extension resistance band',
  'Extension Triceps Verticale Élastique':'triceps pushdown resistance band',
  'Extension Triceps TRX (Sangles)':'trx triceps extension','Extension Triceps Allongée TRX (Sangles)':'trx lying triceps extension',
  // — les 16 du lot « quadri » (01/08) —
  'Squat Poids du Corps (Air Squat)':'air squat bodyweight','Fentes Croisées (Curtsy Lunge)':'curtsy lunge',
  'Jefferson Squat':'jefferson squat','Soulevé de Terre Valise (Suitcase)':'suitcase deadlift',
  'Squat Sauté (Jump Squat)':'jump squat','Squat avec Rotation du Tronc':'squat with torso rotation',
  'Sissy Squat Machine':'sissy squat machine','Extension Quadriceps Unilatérale Machine à Dips':'single leg extension assisted dip machine',
  'Squat Bulgare Élastique':'bulgarian split squat resistance band','Extension Quadriceps Élastique':'leg extension resistance band',
  'Overhead Squat Élastique':'overhead squat resistance band','Split Squat Élastique (Fente Statique)':'split squat resistance band',
  'Squat Barre avec Bandes Élastiques':'banded barbell squat',
  'Squat TRX (Sangles)':'trx squat','Split Squat TRX (Sangles)':'trx split squat','Squat Pistol TRX (Sangles)':'trx pistol squat',
  'Squat à la Barre':'squat barbell','Squat Avant':'front squat','Squat Bulgare':'bulgarian split squat',
  'Squat Gobelet (Goblet Squat)':'goblet squat',
  'Smith Machine Squat':'smith machine squat','Squat Hack (Hack Squat)':'hack squat',
  'Leg Press':'leg press machine',
  'Extension Quadriceps (Leg Extension)':'leg extension machine',
  'Leg Curl Couché Machine':'lying leg curl machine','Leg Curl Assis Machine':'seated leg curl machine',
  'Fentes':'lunge','Fentes Marchées':'walking lunge', // Fentes : « les 3 » (Michel, 01/08) — plus « lunge barbell » (IMPORT-MAP-02)
  'Fentes Arrière':'reverse lunge','Fentes Latérales':'lateral lunge',
  'Smith Machine Fentes':'smith machine lunge',
  'Montée sur Box (Step-up)':'box step up','Montée sur Box Haltères':'step up dumbbell',
  'Abduction Cuisses (Leg Abduction)':'hip abduction machine',
  'Adduction Cuisses (Leg Adduction)':'hip adduction machine',
  // Fessiers
  'Hip Thrust Barre (Poussée de Hanche)':'hip thrust barbell','Hip Thrust Haltère (Poussée de Hanche)':'hip thrust dumbbell',
  'Hip Thrust Machine (Poussée de Hanche)':'hip thrust machine',
  'Pont Fessier (Glute Bridge)':'glute bridge',
  'Extension Fessiers Arrière (Kickback)':'glute kickback cable',
  'Kickback Machine':'glute kickback machine',
  'Soulevé de Terre Roumain Barre':'romanian deadlift barbell',
  'Soulevé de Terre Roumain Haltères':'romanian deadlift dumbbell',
  'Soulevé de Terre Roumain Unilatéral':'single leg romanian deadlift',
  'Tirage Cable Fessiers (Cable Pull Through)':'cable pull through glute',
  'Curl Ischio-jambiers (Leg Curl)':'leg curl machine',
  'Abducteurs Machine Debout':'standing hip abduction machine',
  // Abdominaux
  'Gainage':'plank core','Planche Latérale (Side Plank)':'side plank',
  'Hollow Body':'hollow body hold','L-Sit':'l-sit',
  'Windshield Wiper':'windshield wiper ab',
  'Crunch':'crunch abdominal','Crunch Poulie':'cable crunch','Crunch Oblique':'oblique crunch',
  'Crunch Machine':'crunch machine',
  'Rotation Machine Obliques':'oblique twist machine',
  'Relevé de Jambes':'hanging leg raise','Relevé de Buste (Sit-up)':'sit up',
  'Chaise Romaine':'captain chair leg raise',
  'Roue Abdominale (Ab Wheel)':'ab wheel rollout',
  'Rotation Russe (Russian Twist)':'russian twist','Drapeau (Dragon Flag)':'dragon flag',
  'Grimpeur (Mountain Climber)':'mountain climber',
  // Mollets
  'Élévations Mollets Debout':'standing calf raise','Élévations Mollets Assis':'seated calf raise',
  'Élévations Mollets Unilatéral':'single leg calf raise',
  'Presse Mollets (Leg Press)':'calf press leg press','Élévations Mollets Penché (Donkey Calf Raise)':'donkey calf raise',
  'Mollets Machine Debout':'standing calf raise machine','Mollets Machine Assise':'seated calf raise machine',
  'Sauts à la Corde':'jump rope',
  // Avant-bras
  'Curl Poignet Barre':'wrist curl barbell','Extension Poignet Barre':'wrist extension barbell',
  'Pronation Supination Haltère':'forearm rotation dumbbell',
  'Farmer\'s Walk (Grip)':'farmers walk','Planche de Préhension':'dead hang grip',
  // Full Body
  'Burpees':'burpee','Kettlebell Swing':'kettlebell swing',
  'Arraché Haltère (Dumbbell Snatch)':'dumbbell snatch','Thrusters Haltères':'dumbbell thruster',
  'Clean & Jerk':'clean and jerk','Turkish Get-Up':'turkish get up',
  'Battle Rope':'battle rope waves','Box Jump':'box jump plyometric',
};

async function fetchExImage(name){
  if(gifCache[name]!==undefined)return gifCache[name];
  gifCache[name]=null;
  const term=EX_EN[name]||name;
  try{
    const r=await fetch(`https://wger.de/api/v2/exercisesearch/?term=${encodeURIComponent(term)}&language=2&format=json`,{signal:AbortSignal.timeout(5000)});
    if(!r.ok)return null;
    const d=await r.json();
    const first=d.suggestions&&d.suggestions[0];
    if(!first||!first.data)return null;
    const baseId=first.data.base_id;
    if(!baseId)return null;
    const r2=await fetch(`https://wger.de/api/v2/exerciseimage/?exercise_base=${baseId}&format=json`,{signal:AbortSignal.timeout(5000)});
    if(!r2.ok)return null;
    const d2=await r2.json();
    const imgs=d2.results||[];
    // Préférer l'image principale
    const main=imgs.find(i=>i.is_main)||imgs[0];
    if(main&&main.image){gifCache[name]=main.image;return main.image;}
  }catch(e){}
  return null;
}

function _ytSearchUrl(name){
  const term='Demic '+(EX_EN[exNomCatalogue(name)]||name);
  return 'https://www.youtube.com/results?search_query='+encodeURIComponent(term);
}

function _exVideoHtml(name){
  const v=EX_YT[exNomCatalogue(name)];
  if(v&&v.img){
    // Image locale
    return `<div>
      <img src="${v.img}" style="width:100%;border-radius:8px;display:block;margin-bottom:8px;" loading="lazy">
      <a href="${_ytSearchUrl(name)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#FF0000;color:#fff;border-radius:8px;padding:10px 14px;font-size:14px;font-weight:700;text-decoration:none;-webkit-tap-highlight-color:transparent;">▶&nbsp;Voir le tutoriel</a>
    </div>`;
  }
  if(v&&v.id){
    const watchUrl=v.s?'https://www.youtube.com/shorts/'+v.id:'https://www.youtube.com/watch?v='+v.id;
    const thumb='https://img.youtube.com/vi/'+v.id+'/mqdefault.jpg';
    return `<a href="${watchUrl}" target="_blank" rel="noopener" style="display:block;position:relative;border-radius:10px;overflow:hidden;text-decoration:none;-webkit-tap-highlight-color:transparent;">
      <img src="${thumb}" style="width:100%;display:block;" loading="lazy" onerror="this.src='https://img.youtube.com/vi/${v.id}/hqdefault.jpg'">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.28);">
        <div style="width:54px;height:54px;background:#FF0000;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px rgba(0,0,0,.4);">
          <div style="width:0;height:0;border-top:12px solid transparent;border-bottom:12px solid transparent;border-left:20px solid #fff;margin-left:5px;"></div>
        </div>
      </div>
    </a>`;
  }
  return `<a href="${_ytSearchUrl(name)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#FF0000;color:#fff;border-radius:8px;padding:11px 14px;font-size:14px;font-weight:700;text-decoration:none;-webkit-tap-highlight-color:transparent;">▶&nbsp;Voir le tutoriel</a>`;
}

function toggleExGif(ei,name){
  const panel=document.getElementById(`ex-gif-${ei}`);
  if(!panel)return;
  if(panel.dataset.open==='1'){panel.style.display='none';panel.dataset.open='0';return;}
  panel.style.display='block';panel.dataset.open='1';
  if(panel.dataset.loaded==='1')return;
  panel.dataset.loaded='1';

  const local=_exImg(name);
  let html='<div style="padding:10px;background:var(--bg3);border-radius:10px;">';
  if(local){
    // ⚠️ `contain`, JAMAIS `cover` — retour Michel 09/08 (« dommage problème de cadrage ») :
    // sur le Jefferson Curl, la TÊTE était coupée. Ce n'était pas l'image (son dessin s'arrête
    // à 8 px du bord) mais CETTE boîte : `width:100%` + `max-height:240px` donne un cadre de
    // ~340×240 (rapport 1,42) alors que la médiane des figurines est **1,00**. Avec `cover`,
    // une image carrée perdait **30 % de sa hauteur**, moitié en haut, moitié en bas.
    // Mesuré : **269 des 294 figurines (91 %)** étaient rognées — têtes et pieds compris.
    // C'est l'inverse du but d'une démonstration : on la montre pour voir le mouvement ENTIER.
    // Le fond blanc est explicite : toutes les figurines ont un fond blanc opaque, donc les
    // bandes latérales du `contain` se confondent avec l'image au lieu de faire des barres.
    // (La vignette 40/48 px garde `cover`, elle : sur un carré, une image carrée n'y perd rien.)
    html+=`<img src="${local}" style="width:100%;border-radius:8px;max-height:240px;object-fit:contain;background:#fff;display:block;" loading="lazy">`;
  } else {
    /* 🖼️ Pas de photo ni d'animation pour cet exercice → on le DIT (mission Séance du 24/10/2026, cahier commun §2.3). Avant :
       une grande image de muscle DEVINÉE du nom, présentée comme son illustration. Le groupe du catalogue, lui, est un fait. */
    const ex=EXLIB.find(e=>e.n===exNomCatalogue(name));
    html+=`<div class="ex-sans-illu-demo" role="img" aria-label="${_SANS_ILLU}">${_ICO_HALTERE.replace('width="20" height="20"','width="34" height="34"')}<b>${_SANS_ILLU}</b>${ex?`<span>${_escNote(ex.g)}</span>`:''}</div>`;
    // Machine importée sans image dédiée → proposer d'ajouter la vraie photo (deviendra la vignette + le grand format)
    html+=`<button class="btn btn-bg2" style="width:100%;margin-top:10px;font-size:13px;" onclick="event.stopPropagation();changeExImg(${_argAttr(name)})">📷 Ajouter la photo de ta machine</button>`;
  }
  html+='</div>';
  panel.innerHTML=html;
}

// ─── PLATE CALCULATOR ────────────────────────────────────────
let plateExIdx=null;
function openPlateCalc(kg,ei){plateExIdx=ei;document.getElementById('plate-kg').value=kg||'';document.getElementById('bar-disp').textContent=S.barW;document.getElementById('plate-apply').style.display=ei!==null&&ei!==undefined?'':'none';renderPlates();document.getElementById('mod-plate').classList.add('open');}
function closePlate(){document.getElementById('mod-plate').classList.remove('open');}
function calcPlatesArr(t,bar){const ps=[25,20,15,10,5,2.5,1.25,0.5];let r=(t-bar)/2;if(r<0)return null;const res=[];for(const p of ps){while(r>=p-.001){res.push(p);r=Math.round((r-p)*1000)/1000;}}return res;}
function plateCls(p){return p>=25?'p25':p>=20?'p20':p>=15?'p15':p>=10?'p10':p>=5?'p5':p>=2?'p2':'p1';}
function renderPlates(){
  const t=numFR(document.getElementById('plate-kg').value);
  const viz=document.getElementById('plate-viz'),res=document.getElementById('plate-result');
  if(!t||t<S.barW){viz.innerHTML='';res.textContent=t&&t<S.barW?`Min: ${S.barW}kg (barre seule)`:'';return;}
  const arr=calcPlatesArr(t,S.barW);
  if(!arr){viz.innerHTML='';res.textContent='Impossible';return;}
  viz.innerHTML=`<div class="plate-bar">${arr.map(p=>`<div class="plate ${plateCls(p)}">${p}</div>`).join('')}<div class="bar-shaft"></div>${[...arr].reverse().map(p=>`<div class="plate ${plateCls(p)}">${p}</div>`).join('')}</div>`;
  const total=S.barW+arr.reduce((a,b)=>a+b,0)*2;
  res.textContent=arr.length?`Chaque côté: ${arr.map(p=>p+'kg').join('+')} = ${fmt(total)}kg total`:`Barre seule = ${S.barW}kg`;
}
function applyPlate(){if(plateExIdx===null)return;const t=numFR(document.getElementById('plate-kg').value);if(!t)return;S.wkt.exs[plateExIdx].sets.forEach(s=>{if(!s.done)s.kg=t;});persist();closePlate();renderExBlocks();toast('Charge appliquée !','success');}

// (Déblocage audio supprimé — le timer est 100% silencieux, voir bloc AUDIO : AUCUN plus haut)

