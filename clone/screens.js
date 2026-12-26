/* 🧪 CLONE DE TEST — garde posée par tools/clone_build.py : sans isolement VÉRIFIÉ, ce script ne démarre pas. */
if(!window.__FT_CLONE_ISOLE__){try{if(window.__FT_CLONE__){document.documentElement.innerHTML='<body style="font:16px system-ui,sans-serif;padding:24px;background:#111;color:#fff"><h3>Clone de test : isolation non garantie sur ce navigateur</h3><p>'+String(window.__FT_CLONE_ECHECS__||'')+'</p><p>Le clone ne démarre pas : tes vraies données ne sont pas touchées.</p></body>';}else{document.documentElement.innerHTML='';location.replace('../');}}catch(e){}throw new Error('clone : isolation absente');}
/*!
 * Force Tracker — © 2026 Michel (michdu75@gmail.com). Tous droits réservés.
 * Code propriétaire. Toute reproduction, copie, distribution ou réutilisation,
 * totale ou partielle, est INTERDITE sans autorisation écrite de l'auteur.
 * All Rights Reserved — unauthorized copying or reuse is prohibited.
 */
// ─── NAVIGATION ──────────────────────────────────────────────
// _curScreen : initialisé sur window dans <head> de index.html (window._curScreen='home')
function _closeAllPanels(){
  ['menu-drawer','menu-drawer-bd'].forEach(id=>{document.getElementById(id)?.classList.remove('open');});
  if(window._curScreen!=='setup')document.getElementById('nb-setup')?.classList.remove('active');
  document.getElementById('ov-drawer-cnt')?.classList.remove('open');
  document.getElementById('drawer')?.classList.remove('open');
  document.getElementById('drawer-backdrop')?.classList.remove('open');
}
/* 🔒 « CETTE PERSONNE PEUT-ELLE S'EN SERVIR ? » — le seul propriétaire (ft-v1072, R2).
   Michel : *« sauf que les pas ne sont que pour moi attention »*. Une annonce qui parle d'un
   raccourci iOS que la personne n'a pas installé est du bruit : elle cherche une fonctionnalité
   qu'elle ne peut pas avoir (R24). ⛔ SANS `si`, le comportement est EXACTEMENT celui d'avant —
   c'est ce qui rend le changement sûr : les 60+ entrées existantes ne bougent pas d'un pixel. */
function _featSi(f){
  try{
    if(!f||!f.si) return true;                    // pas de condition → visible, comme avant
    const fn=(typeof FEAT_SI!=='undefined')?FEAT_SI[f.si]:null;
    /* ⚠️ UN NOM INCONNU LAISSE PASSER, il ne cache pas. Une faute de frappe dans `si` doit
       produire l'ANCIEN comportement (trop d'annonces), jamais un silence que personne ne
       verrait — un bug visible se corrige, un bug muet se subit. */
    return fn ? !!fn() : true;
  }catch(e){ return true; }
}
function _featVisibles(){
  try{ return (typeof NEW_FEATURES!=='undefined'?NEW_FEATURES:[]).filter(_featSi); }
  catch(e){ return (typeof NEW_FEATURES!=='undefined'?NEW_FEATURES:[]); }
}

function _markScreenSeen(screen){
  // À l'ouverture d'un écran : on ne marque « vu » QUE les features SANS ancre ni spot.
  // - features ancrées (ex. Profil) : marquées à l'ouverture de leur item précis (menu).
  // - features « spot » (point rouge sur un élément de l'écran) : marquées quand on QUITTE
  //   l'écran (_markSpotSeen) → le point rouge reste visible tout le temps où l'utilisateur
  //   est sur l'écran, puis disparaît à la visite suivante.
  const unseen=_featVisibles().filter(f=>f.screen===screen&&!f.anchor&&!f.spot&&!(S.seenFeatures||[]).includes(f.id));
  if(!unseen.length)return;
  S.seenFeatures=[...(S.seenFeatures||[]),...unseen.map(f=>f.id)];
  localStorage.setItem('ft4_seen_ft',JSON.stringify(S.seenFeatures));
  _updateNewBadges();
}
// Marque « vues » les features « spot » d'un écran qu'on vient de quitter (le point a été montré).
function _markSpotSeen(screen){
  const ids=_featVisibles().filter(f=>f.screen===screen&&f.spot).map(f=>f.id);
  if(ids.length)_markFeatureSeen.apply(null,ids);
}
// Points rouges sur des éléments PRÉCIS d'un écran (onglet Progrès, carte Coach…) →
// montre OÙ est la nouveauté, pas juste sur l'onglet du bas.
function _updateScreenDots(screen){
  const seen=S.seenFeatures||[];
  document.querySelectorAll('.feat-dot').forEach(d=>d.remove());
  const done={};
  _featVisibles().forEach(f=>{
    if(f.screen!==screen||!f.spot||seen.includes(f.id)||done[f.spot])return;
    const el=document.getElementById(f.spot);if(!el)return;
    done[f.spot]=true;
    if(getComputedStyle(el).position==='static')el.style.position='relative';
    const dot=document.createElement('span');dot.className='feat-dot';el.appendChild(dot);
  });
}
// Marque des features précises comme vues (par id) — utilisé quand on ouvre l'item concerné
function _markFeatureSeen(){
  const ids=[].slice.call(arguments);
  const seen=S.seenFeatures||[];
  const add=ids.filter(id=>!seen.includes(id));
  if(!add.length)return;
  S.seenFeatures=[...seen,...add];
  localStorage.setItem('ft4_seen_ft',JSON.stringify(S.seenFeatures));
  _updateNewBadges();
  _updateMenuDots();
}
// Marque vues toutes les features ancrées à un élément (ex. ouvrir la carte Profil)
function _markAnchorSeen(anchorId){
  const ids=_featVisibles().filter(f=>f.anchor===anchorId).map(f=>f.id);
  if(ids.length)_markFeatureSeen.apply(null,ids);
}
function _updateNewBadges(){
  const seen=S.seenFeatures||[];
  const ack=S.menuAck||[];
  ['home','progress','log','nutrition','coach','setup'].forEach(sc=>{
    const btn=document.getElementById('nb-'+sc);if(!btn)return;
    // L'onglet Menu (setup) : le point s'éteint dès que l'utilisateur a OUVERT le Menu
    // (features déjà dans `menuAck`). Les points inline des lignes restent pour montrer OÙ.
    // Les autres onglets gardent le comportement d'origine (point tant qu'une feature de l'écran est non vue).
    const hasNew = sc==='setup'
      ? _featVisibles().some(f=>f.screen==='setup'&&!seen.includes(f.id)&&ack.indexOf(f.id)<0)
      : _featVisibles().some(f=>f.screen===sc&&!seen.includes(f.id));
    let dot=btn.querySelector('.new-dot');
    if(hasNew&&!dot){dot=document.createElement('span');dot.className='new-dot';btn.appendChild(dot);}
    else if(!hasNew&&dot)dot.remove();
  });
}
// Ouvrir le Menu = « j'ai vu qu'il y a du neuf » → éteint le point de l'onglet Menu
// (sans marquer les features « vues » : les points sur les lignes restent pour guider).
function _ackMenu(){
  const seen=S.seenFeatures||[];
  const cur=_featVisibles().filter(f=>f.screen==='setup'&&!seen.includes(f.id)).map(f=>f.id);
  const ack=S.menuAck||[];
  const add=cur.filter(id=>ack.indexOf(id)<0);
  if(add.length){S.menuAck=[...ack,...add];try{localStorage.setItem('ft4_menu_ack',JSON.stringify(S.menuAck));}catch(e){}}
  _updateNewBadges();
}
// Points rouges INLINE dans le menu-drawer : sur chaque ligne (anchor) qui contient une nouveauté non vue.
// Appelé à l'ouverture du menu → l'utilisateur voit OÙ est le neuf (Profil, etc.).
function _updateMenuDots(){
  const seen=S.seenFeatures||[];
  const anchors={};
  _featVisibles().forEach(f=>{if(f.anchor&&!seen.includes(f.id))anchors[f.anchor]=true;});
  // Retire d'abord tous les points existants (reset)
  document.querySelectorAll('.menu-new-dot').forEach(d=>d.remove());
  Object.keys(anchors).forEach(aid=>{
    const el=document.getElementById(aid);if(!el)return;
    const dot=document.createElement('span');
    dot.className='menu-new-dot';
    // Insère juste avant la flèche (dernier <svg> de la ligne) pour un placement propre
    const arrow=el.querySelector(':scope > svg:last-of-type');
    if(arrow)el.insertBefore(dot,arrow);else el.appendChild(dot);
  });
}

function _applyScreen(id,btn){
  const _prevScreen=window._curScreen;
  window._curScreen=id;
  // On quitte un écran → ses points rouges « spot » ont été vus : on les marque.
  if(_prevScreen&&_prevScreen!==id)_markSpotSeen(_prevScreen);
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nb').forEach(b=>b.classList.remove('active'));
  document.getElementById('s-'+id)?.classList.add('active');
  if(btn)btn.classList.add('active');
  document.getElementById('root').classList.toggle('on-home',id==='home');
  document.getElementById('root').classList.toggle('on-log',id==='log');
  document.getElementById('root').classList.toggle('on-setup',id==='setup');
  _syncAideEcran(id);   // le « ? » d'écran (lot A de la finale, 17/11/2026) : un seul bouton, l'aide de l'écran affiché
  /* 🔆 On ne relâche plus le verrou d'écran en quittant l'écran Séance : pendant une séance on
     va justement parler à Milo ou regarder ses records (18/08). `_syncWakeLock` (log.js) tient
     l'écran tant qu'une séance TOURNE, et le rend dès qu'elle est finie ou en pause. */
  if(typeof _syncWakeLock==='function')_syncWakeLock(); else if(id!=='log')_releaseWakeLock();
  /* 🏋️ UX SÉANCE (16/10) — l'en-tête de séance (barre haute) et la pastille du bouton central suivent la séance sur
     TOUS les écrans : un seul rendu, recalculé à chaque navigation (`_renderEnteteSeance`, log.js). */
  if(typeof _renderEnteteSeance==='function')_renderEnteteSeance();
  if(id==='home')renderHome();
  if(id==='log')renderLog();
  if(id==='progress')renderProgress();
  if(id==='nutrition'){renderNutrition();switchNuTab('macros',document.getElementById('ntab-macros'));}
  if(id==='setup'){_resetMenuView();renderSetup();_markAnchorSeen('menu-row-profil');}
  if(id==='cycle')renderCycleScreen();
  if(id==='coach'){const suggs=document.getElementById('coach-suggs');if(suggs&&coachHistory.length>0)suggs.style.display='none';updateCoachHeader();_updateCoachMorphoBtn();try{if(typeof _coachAuBasSiDu==='function')_coachAuBasSiDu();}catch(e){}/* DEBRIEF-ON-DEMAND-01 : ouvrir le Coach ne lance plus aucun débrief (il se demande, voir coach.js) */}
  _markScreenSeen(id);
  _updateScreenDots(id);
  // Pill chrono flottante : show hors log, hide sur log
  if(typeof _updPill==='function')_updPill();
  // Retour à l'accueil depuis un autre écran = le moment neutre où une mise à jour en attente se RE-PROPOSE (bandeau, « Plus tard » levé). D-170 : jamais de rechargement automatique.
  if(id==='home'&&_prevScreen!=='home'){ try{ if(typeof _majRepropose==='function')_majRepropose(); }catch(e){} }
}
function goScreen(id,btn){
  _closeAllPanels();
  if(_screenHistory[_screenHistory.length-1]!==id){
    _screenHistory.push(id);
    if(_screenHistory.length>20)_screenHistory.shift();
  }
  _applyScreen(id,btn);
}
function navBack(){
  _closeAllPanels();
  if(_screenHistory.length>1)_screenHistory.pop();
  const prev=_screenHistory[_screenHistory.length-1]||'home';
  _applyScreen(prev,document.getElementById('nb-'+prev));
}

// ─── AIDE CONTEXTUELLE ───────────────────────────────────────
const _HELP_DATA={
  home:{
    title:'🏠 Accueil',
    tips:[
      /* ☁️ M-02 (06/12/2026) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est que le silence d'avant était un défaut, et ce que le message promet (R25 : la carte annonce, l'aide explique). Texte aligné sur `_N_MSG_SAUVEGARDE_ECHEC` (setup.js). */
      {i:'☁️',t:'<b>Si la sauvegarde en ligne échoue, l\'app te le dit.</b> Tes séances, records et pesées sont d\'abord enregistrés <b>sur ton téléphone</b>, puis sauvegardés en ligne. Quand cette deuxième étape n\'aboutit pas (un souci côté serveur, pas un simple manque de réseau), un message apparaît — <b>au plus une fois toutes les 3 h</b> — et la sauvegarde est <b>retentée</b>. ⭐ <b>Rien n\'est perdu</b> : tes données restent sur ce téléphone. ⚠️ <b>Sans réseau, aucun message</b> : c\'est normal, ça repart quand le réseau revient.'},
      /* 🔋 ft-v1120 — CE QU'ON NE DEVINE PAS : pourquoi le score a baissé, et de combien.
         L'aide est l'endroit du POURQUOI ; la pop-up, elle, ne fait qu'annoncer (R25). */
      {i:'🔋',t:'<b>Ton cardio compte dans ta récupération</b> (depuis le 04/09/2026). Sa <b>durée</b> et son <b>intensité</b> pèsent sur le score — avant, <b>10 minutes de marche et 90 minutes de tapis intense</b> coûtaient exactement la même chose, parce que le calcul ne comptait que des <b>séries</b>. ⭐ Les ordres de grandeur : un échauffement de <b>10 min</b> pèse <b>1 point</b> · <b>20 min</b> modéré <b>5</b> · <b>45 min</b> modéré <b>10</b> · <b>90 min</b> intense <b>35</b>. Le cardio noté <b>avant</b> et <b>après</b> une séance s\'additionne à la musculation — une seule fois, jamais deux. ⚠️ <b>Ton historique de récup a bougé</b> : les jours où tu avais fait du cardio descendent un peu (au plus <b>6 points</b>). Ce n\'est pas une panne, c\'est du travail qui n\'était pas compté. 💡 Et le <b>bonus de repos</b> n\'arrive plus d\'un bloc au bout de 2 jours : il monte en pente, donc le score ne fait plus de saut.'},
      /* ⭐ ÉTENDU plutôt que doublé (R2) : c'est le même sujet — d'où vient le score de récup.
         ⛔ Et l'aide DIT le sens du changement, parce qu'il est contre-intuitif : la personne
         s'attend à ce qu'une correction « plus juste » la punisse, et c'est l'inverse. */
      {i:'🔥',t:'<b>Ta fatigue s\'additionne</b> (depuis le 04/09/2026). Deux séances dans les <b>48 h</b> coûtent maintenant <b>plus</b> qu\'une seule — avant, <b>seule la dernière</b> comptait : que tu en aies fait 1, 2 ou 3, le score voyait exactement la même chose. Chacune s\'efface sur ses propres 48 h, et la somme ne peut jamais dépasser ce que coûte <b>une séance maximale</b>. ⭐ Le facteur <b>« 🔥 Jours enchaînés »</b> a donc disparu de « Pourquoi ce score ? » : c\'était un forfait à la louche (−4 ou −8 selon le nombre de jours), remplacé par la vraie mesure — le garder ferait <b>compter deux fois</b>. ⚠️ <b>Et le sens du changement surprend</b> : sur 60 jours réels, <b>25 journées REMONTENT</b> et 3 seulement baissent, parce que le forfait mordait souvent alors que la fatigue réelle avait déjà fondu. Le plus gros écart mesuré est de <b>6 points</b>.'},
      /* ⛔ POURQUOI CETTE ENTREE EXISTE (ft-v1050) : la carte est RARE, donc quand elle
         apparait la personne peut se demander d'ou l'app tient ca, et si elle « compte les
         points ». L'aide repond aux deux : c'est SA propre annonce, et rien n'est totalise.
         La carte annonce, l'aide explique (R25). */
      {i:'📅',t:'<b>Une séance annoncée qui n\'a pas eu lieu ? L\'app te demande ce qui s\'est passé.</b> Quand tu dis à Milo « j\'y vais demain » et que la séance ne se fait pas, l\'app ne l\'oublie plus en silence : elle te propose <b>fatigue · boulot · empêché · douleur · flemme</b>, un tap suffit. ⛔ <b>Elle ne te propose jamais de « rattraper »</b> — une séance manquée n\'est pas grave à l\'échelle d\'une semaine, et rien n\'est comptabilisé ni affiché comme un total. ⚠️ Tu peux fermer la carte sans répondre : c\'est une réponse aussi, et on ne te redemandera pas pour cette date. Ce que tu réponds sert à Milo pour <b>adapter ton planning</b>, jamais pour te faire la morale.'},
      {i:'🕰️',t:'<b>Ton histoire sportive</b> : si tu notes une douleur que tu avais déjà eue il y a plus de deux semaines, une carte te rappelle <b>quand</b> et <b>combien de temps</b> elle avait duré. Elle décrit ce que tu avais noté — <b>elle ne prédit rien</b>. Elle ne s\'affiche que quand il y a quelque chose à relier.'},
      {i:'📅',t:'Le calendrier de ton mois, qui se lit d\'un coup d\'œil : <b>plus une case est foncée, plus tu as soulevé lourd ce jour-là</b>. Le petit trait sous le chiffre dit ce que tu as travaillé (rouge = haut, bleu = dos, violet = bas, orange = tronc, vert = full body), et l\'étoile ⭐ marque un RECORD. À gauche, le n° de semaine avec ton tonnage — tape-le pour voir la semaine entière. <b>Tape un jour</b> et son détail s\'ouvre dessous : tonnage, séries, exercices, et comment tu te sentais (sommeil, énergie, humeur, douleur) si tu l\'as noté. Le calendrier devient ta mémoire.'},
      {i:'💚',t:'Ta carte récup existe en <b>deux styles</b> — Menu → Apparence → Carte récup : l\'anneau (par défaut) ou le moniteur, avec ton score en gros et un tracé cardiaque. Mêmes données, mise en forme différente.'},
      /* 🧭 D-176 (CE lot M, 16/11/2026, Michel) — règle d'or #11 : ce qu'on ne devine pas, c'est OÙ sont passés le « ? », « Partager » et la pastille Sheets. L'aide dit la porte ET la limite (R25 : la pop-up annonce, l'aide explique). */
      {i:'🧭',t:'<b>L\'en-tête « Force Tracker » (logo, partage, Sheets) n\'est plus que sur l\'Accueil.</b> Les autres écrans commencent tout en haut, avec leur propre titre : plus de place pour ton contenu, et rien ne bouge en bas — la barre et le « + » sont exactement où ils étaient. ❓ <b>L\'aide de chaque écran a gardé sa porte</b> : un petit « ? » rond, en haut à droite de Progrès, Nutrition, Coach et Profil (ici, sur l\'Accueil, c\'est celui de l\'en-tête). <b>Pendant une séance</b>, sur l\'écran Séance, l\'aide est dans <b>⋯ → « Aide de l\'écran Séance »</b> et « Terminer » reste en haut ; sur les autres écrans le « ? » est toujours là. <b>Partager</b> et l\'<b>Aide détaillée</b> restent dans le <b>Menu</b>, l\'état Sheets dans <b>Menu → Profil</b>. 🔄 Une <b>mise à jour</b> prête s\'annonce par un bandeau discret en haut — « Mettre à jour » ou « Plus tard » ; elle ne s\'installe jamais toute seule, et jamais pendant ta séance, son enregistrement, ni la lecture du bilan de Milo.'},
      /* ⚠️⚠️ TEXTE PÉRIMÉ CORRIGÉ LE 05/09/2026 (ft-v1138) — il annonçait « les 4 stats du mois
         (volume, Big3, séances, poids) » alors que Volume et Force viennent d'être retirés.
         ⛔ Il avait échappé à ma première recherche parce qu'il écrit « volume » et « Big3 », pas
         les libellés affichés : *chercher le mot de l'écran ne trouve pas les textes qui parlent
         de l'écran avec d'autres mots.* 4ᵉ texte périmé attrapé dans la même journée.
         ⭐ Et l'aide est l'endroit du POURQUOI (R25) : elle dit ce qui est parti, ce qui reste,
         et surtout OÙ retrouver le tonnage — sinon on le cherche pour rien. */
      {i:'📊',t:'<b>« Ce mois » ne garde que les tuiles qui mènent quelque part</b> : <b>Séances</b> (ouvre ton historique) et <b>Poids</b> (ouvre tes pesées). ⛔ <b>Volume</b> et <b>Force</b> ont été retirés le 05/09/2026 : en les tapant on arrivait en haut de l\'onglet Progrès, <b>un écran où ni l\'un ni l\'autre n\'est affiché</b> — un chiffre sur lequel on tape doit mener là où il est. ⭐ <b>Ton tonnage n\'est pas perdu</b> : il est juste en dessous, <b>dans le calendrier</b>, semaine par semaine (« S36 · 19,3 t »), et jour par jour en tapant une case. ⚠️ Le <b>total des trois barres</b> n\'a en revanche plus d\'endroit dans l\'app — il reviendra quand il en aura un. 💡 Le bloc entier se replie : tape « CE MOIS ».'},
      {i:'🌡️',t:'« Ton check-in du jour » (en haut de l\'Accueil, optionnel, repliable) se lit d\'un coup d\'œil : <b>trois tuiles</b> — un lit violet pour le <b>sommeil</b>, un éclair orange pour l\'<b>énergie</b>, un visage pour le <b>moral</b> (vert content, ambre moyen, rouge bas). Sous chaque icône, quatre petits traits montrent le niveau. Il regroupe tout ce qui te concerne AUJOURD\'HUI : ton sommeil de la nuit, ton énergie, ton moral (😔 → 😄) et une éventuelle gêne/douleur. Replié, tu vois un résumé (😴 7h · 🙂 énergie · 😄 moral) ; tape pour le déplier et renseigner. Milo adapte ses conseils du jour — s\'il y a une douleur, le Gardien PROTÈGE cette zone en priorité ; si ton moral est bas, Milo se fait plus DOUX (dédramatise, valorise, sans jamais te juger — il reste ton coach sportif, jamais un psy). Ça repart à zéro chaque jour ; le ressenti prime toujours.'},
      {i:'😴',t:'Ton sommeil se note dans « Ton check-in du jour » (déplie la carte, en haut de l\'Accueil) : choisis la qualité + les heures. Oublié un jour ? Change la date (ex. hier) ou tape « ＋ Noter un jour oublié ». Un bon sommeil fait remonter ton score de récupération (contrairement au moral/à la douleur, qui n\'y touchent pas). ⭐ <b>Si ta montre envoie ton sommeil à Santé</b> (Garmin, Apple Watch…), c\'est la <b>durée mesurée</b> qui compte, pas celle que tu tapes — la carte affiche alors « Mesuré par ta montre » et rappelle ce que tu avais noté. <b>Pourquoi</b> : la saisie à la main est bonne en moyenne, mais elle <b>lisse les mauvaises semaines</b>, donc ton score était le plus optimiste pile quand tu étais le plus fatigué. ⛔ <b>Ta saisie n\'est jamais effacée</b>, et la <b>qualité reste la tienne</b> : une montre mesure une durée, elle ne sait pas comment tu t\'es senti. Sans montre, rien ne change.'},
      {i:'📊',t:'« Historique du sommeil » (déplie le check-in, puis la barre repliable) : un mini-graphique sur 7 ou 30 jours + la liste nuit par nuit. Tape une barre ou une ligne pour ajouter/corriger cette nuit. Les jours vides affichent « ＋ à renseigner ».'},
      {i:'🩹',t:'Pour une zone qui fait mal : dans le check-in, tape directement le MUSCLE sur la figurine anatomique (vue de face + de dos) — il devient rouge. Les articulations (nuque, coude, poignet, genou, cheville) sont en boutons juste en dessous. Pour une zone comme le genou ou l\'épaule tu peux préciser le CÔTÉ (gauche/droite/les deux). Le Gardien protège cette zone du jour en priorité dans les conseils de Milo.'},
      {i:'💡',t:'Ton score de récup (noté sur 100) estime à quel point ton corps est prêt à s\'entraîner aujourd\'hui. Tape « Pourquoi ce score ? » juste en dessous pour voir, en clair, D\'OÙ il vient : sommeil, séance récente, âge, forme du jour… chaque facteur avec sa raison et son +/−. Il remonte au fil de la journée après une séance, et reste un simple repère — ton ressenti prime toujours.'},
      {i:'🧠',t:'Milo apprend à te connaître : de temps en temps, il te pose une petite question sur l\'Accueil (« tu t\'entraînes plutôt le matin, non ? »). Tu réponds « Oui, c\'est vrai » ou « Pas vraiment » — rien n\'est retenu sans ton accord. Tout ce qu\'il a retenu est consultable et effaçable dans Menu → « Ce que Milo sait de toi ».'},
      {i:'🌱',t:'Milo complète ton profil tout seul : s\'il manque une info de base (où tu t\'entraînes, combien de séances/semaine, la durée), il te propose de la remplir en 1 tap sur l\'Accueil — de vrais boutons, rien à écrire. Ta réponse va direct dans ton profil et ses conseils deviennent plus justes. Pas envie maintenant ? « Plus tard » et il te le redemandera une autre fois. (Utile surtout si tu as sauté ces questions à l\'inscription.)'},
      {i:'🔎',t:'Milo s\'adapte à ce que tu fais vraiment : il compare ce que tu as déclaré à ce qu\'il MESURE dans tes vraies séances. ① Ta FRÉQUENCE : s\'il repère un changement DURABLE (pas juste une semaine chargée), il te fait une petite vérification (« tu t\'entraînes plutôt 5×/sem maintenant, ça a changé ? »). ② Ton STYLE d\'entraînement : s\'il voit que tu t\'entraînes plutôt en FORCE (séries lourdes, peu de reps) alors que ton objectif est « prise de muscle » — ou l\'inverse — il te propose d\'ajuster ton objectif. Dans les deux cas : « Oui, mets à jour » ou « Non, garde comme ça ». Il ne change JAMAIS rien tout seul — il constate et te laisse décider.'},
      {i:'🚴',t:'Milo tient compte de tes autres sports : de temps en temps il te demande sur l\'Accueil si tu pratiques un autre sport (vélo, course, foot, natation…) — un tap pour répondre (« Aucun » est valable). Un autre sport déclaré augmente automatiquement tes besoins caloriques (+150 kcal/j — sauf si ton niveau d\'activité est déjà « Actif » ou « Très actif », où il est déjà compté dedans). Pour la récupération, l\'app ne sait pas QUAND tu pratiques : c\'est Milo qui en tient compte dans ses conseils.'},
      {i:'🌿',t:'Milo garde ton profil à jour : une info peut vieillir (tu as changé de salle, tes séances sont plus courtes…). De temps en temps il te fait une petite vérification sur l\'Accueil (« toujours en salle basique ? »). « Oui, toujours » ne change RIEN — il note juste que c\'est à jour ; « Non, ça a changé » → tu choisis la nouvelle réponse en 1 tap. Au plus une petite question par semaine, et « Plus tard » est toujours possible : jamais de harcèlement.'},
      {i:'🟢',t:'Milo te connaît de mieux en mieux : ouvre Menu → « Ce que Milo sait de toi ». Tout en haut, une phrase te dit — simplement — à quel point Milo peut te conseiller (de « il apprend à te connaître » à « il connaît très bien ton profil — conseils sur-mesure »). Ce n\'est PAS une note ni un score : ça monte au fil de ce que tu lui apportes (tes séances, tes réponses à ses questions, ce que tu lui confies) et ça ne redescend JAMAIS, même si tu effaces une info. Juste en dessous, « 🧠 Milo a appris récemment » liste les dernières choses qu\'il a retenues sur toi (la plus récente en haut). Et tout en bas, la liste complète — tu peux en effacer. 🔒 Privé.'},
      {i:'🏆',t:'Tes records (PRs) se mettent à jour automatiquement — retrouve-les dans Progrès → <b>Exercices</b>.'},
      {i:'🔄',t:'Le cycle de force (Accumulation → Intensification → Peak → Décharge) se configure dans Menu ☰ → <b>Tes outils</b> → <b>Cycle de force</b>.'},
      {i:'🏅',t:'Tes badges sont dans Menu ☰ → <b>Ton suivi</b> → <b>Badges</b>.'},
    ],
    female:[
      {i:'🌙',t:'La carte de ton cycle menstruel s\'affiche ici — remplis la date de tes règles dans Profil pour l\'activer.'},
      {i:'💡',t:'Tes performances varient naturellement selon ta phase. C\'est normal, pas un signe de régression.'},
    ]
  },
  setup:{
    title:'👤 Profil',
    tips:[
      /* 🗂️ ft-v1139 — LA RÈGLE DE RANGEMENT DU MENU, en tête parce que c'est ce qui vient de
         changer sous les yeux de tout le monde. ⛔ Elle ne se devine pas : quatre titres de
         section ne disent pas POURQUOI une entrée est dans l'un plutôt que dans l'autre, et
         c'est justement ce qui manquait quand tout était dans « Outils ». */
      {i:'🗂️',t:'<b>Le menu est rangé en 4 rayons</b>, et chacun répond à une question : <b>Ton suivi</b> = ce qui parle de <b>toi</b> et de ton histoire (ce que Milo sait de toi, tes bilans mensuels, l\'export de tes données, tes badges) · <b>Tes outils</b> = ce qu\'on utilise pour s\'entraîner (cycle de force, calculateur 1RM) · <b>Apprendre</b> = du contenu de référence, qui ne change pas avec toi (guide de la muscu, anatomie, protéines, compléments) · <b>L\'application</b> = l\'app elle-même (son guide, les nouveautés, l\'aide, à propos, confidentialité). ⭐ <b>Ce qui parle de toi passe en premier</b> : avant, « Ce que Milo sait de toi » était en 8ᵉ position et il fallait faire défiler. ⚠️ <b>Rien n\'a été supprimé</b> — les 15 entrées sont toutes là. 💡 <b>Apparence</b> (couleur du halo, style de la carte récup…) est descendue en bas et se <b>replie</b> : tape son titre, ton choix est gardé.'},
      /* 📏 EN TÊTE : c'est la question que Michel a posée mot pour mot (« la mesure du tour de
         cou et de taille, elle est datée ou pas ? »), donc c'est celle que d'autres se poseront.
         ⛔ Elle ne se devine PAS en regardant l'écran : deux champs identiques, deux
         comportements — c'est exactement le genre de chose qui doit vivre dans l'aide (R25). */
      {i:'📏',t:'<b>Tes mensurations sont datées, où que tu les tapes</b> (Profil → Composition, ou Progrès → carte « Masse grasse »). Chaque valeur est <b>rangée au jour où tu l\'entres</b>, ce qui permet de suivre ton évolution et de comparer tes centimètres à ton poids. ⭐ <b>Se remesurer le même jour CORRIGE</b> la valeur, ça n\'empile pas : deux tours de taille le même jour, c\'est une hésitation, pas une tendance. ⚠️ <b>Enregistrer ton profil ne re-date rien</b> si tu n\'as pas touché aux mesures — sinon corriger ton poids ferait croire que tu t\'es mesuré aujourd\'hui, et l\'app ne fabrique pas de mesure que tu n\'as pas prise. ⛔ <b>Une valeur entrée AVANT le 4 septembre 2026 n\'a pas de date</b> : elle n\'a jamais été enregistrée avec son jour, et on ne va pas lui en inventer une. Retape-la une fois et elle comptera à partir de là.'},
      {i:'📷',t:'<b>Bilan corporel</b> (Profil → Composition) : la photo de ton rapport de balance est lue <b>sur ton téléphone</b>, gratuitement et sans réseau. L\'app <b>vérifie son propre travail</b> — les lignes du rapport se recoupent — et si le compte n\'y est pas, elle préfère ne rien te proposer plutôt que de te donner un chiffre faux. Vérifie toujours avant d\'enregistrer.'},
      {i:'📂',t:'Le Profil est organisé en sections repliables (Identité · Objectif · Discipline · Mon ADN sportif · Composition corporelle · Morphologie · Santé · Cycle menstruel pour un profil femme · Accessibilité) : tape un titre pour l\'ouvrir. Le bouton "Enregistrer" confirme par une notification verte.'},
      {i:'⚖️',t:'Poids, taille et âge sont indispensables pour calculer ton TDEE (besoins caloriques) dans Nutrition.'},
      {i:'🎯',t:'L\'objectif principal (muscle, perte de poids, force, rééquilibrage...) adapte tes macros et les conseils du Coach IA. Tu peux aussi ajouter une « priorité complémentaire » (2e objectif) : elle affine les conseils de Milo et ton entraînement, mais la NUTRITION suit toujours l\'objectif principal (elle ne peut viser qu\'une seule direction de calories). Pour « perdre du gras ET prendre du muscle », prends l\'objectif « Perte de gras + muscle ».'},
      {i:'💪',t:'Muscles prioritaires : dans Profil → Objectif, choisis jusqu\'à 2 muscles que tu veux développer EN PRIORITÉ (ex. pectoraux + épaules). Comme un vrai coach, Milo leur donnera plus de fréquence, de volume et de variantes dans ses conseils et les programmes qu\'il génère, en maintenant le reste. Ça ne touche pas ta nutrition — c\'est juste pour cibler où tu veux progresser.'},
      {i:'🎽',t:'Discipline : choisis ta pratique (musculation, bodybuilding, powerbuilding, force athlétique, haltérophilie) — le Coach IA adapte ses conseils à ta discipline.'},
      {i:'🥉',t:'Ton niveau (Débutant/Intermédiaire/Confirmé, dans la section Discipline) : le Coach s\'adapte, et il évolue tout seul avec tes séances et tes records — l\'app te félicite quand tu passes au niveau supérieur.'},
      {i:'🧬',t:'« Mon ADN sportif » (optionnel) : ce qui te caractérise DURABLEMENT dans ta pratique — ta motivation, ton mode de vie (temps/lieu/matériel), tes préférences (exos aimés/détestés, style), ton expérience. Milo s\'en sert pour des conseils vraiment personnels et réalistes. (Tes zones fragiles/blessures, elles, vont dans la section Santé.) 🔒 Privé.'},
      {i:'🏃',t:'Niveau d\'activité : sois honnête — le sous-estimer te fera manger trop peu, le surestimer trop.'},
      {i:'📏',t:'Tour de cou + taille (+ hanches) → composition corporelle automatique (% graisse, masse maigre, méthode US Navy).'},
      {i:'🧬',t:'Remplis ta morphologie (H/A/V/X/O) et ton morphotype (ecto/méso/endo) pour des conseils Coach IA vraiment personnalisés. Bouton 📸 pour analyse IA sur 3 photos.'},
      {i:'🩺',t:'Section Santé (optionnelle) : coche tes conditions médicales et blessures — le Coach IA les prend en compte pour éviter les mouvements à risque. 🔒 Privé : visible seulement par toi (ton téléphone + ta sauvegarde perso).'},
      {i:'🎂',t:'Renseigne ta date d\'anniversaire (JJ/MM) pour débloquer le badge spécial si tu t\'entraînes le jour J.'},
      {i:'🔒',t:'<b>Tes données restent avec ton compte</b> : sur un téléphone qui contient déjà des séances, des repas ou des pesées, on ne peut pas charger un autre compte — l\'app le dit et ne touche à rien. Si ce téléphone a servi à <b>deux comptes</b>, une restauration te <b>demande avant de les réunir</b> : sans réponse, elle ne se fait pas. En attendant ton choix, la <b>sauvegarde en ligne est en pause</b> et tout reste sur ce téléphone : le bandeau de cet onglet propose les deux solutions.'},
    ],
    female:[
      {i:'🌸',t:'La date de tes premières règles permet à l\'app d\'adapter tes macros et conseils selon ta phase de cycle.'},
      {i:'💊',t:'Si tu prends une contraception hormonale, coche-le — le suivi de phase est désactivé car les fluctuations naturelles sont masquées.'},
      {i:'📐',t:'Les hanches (en plus du cou et de la taille) sont indispensables au calcul du % de graisse pour les femmes (méthode US Navy). Chez l\'homme, cou + taille suffisent.'},
      {i:'🌷',t:'Endométriose : tu peux la cocher dans la section Santé — le Coach en tient compte (elle peut freiner la perte de poids et jouer sur la fatigue et l\'inflammation).'},
      {i:'🧬',t:'La morphologie féminine (Poire/Sablier/Rectangle/Triangle inv./Ronde) affine les recommandations d\'exercices et de nutrition du Coach IA.'},
    ]
  },
  nutrition:{
    title:'🍽️ Nutrition',
    tips:[
      /* 🥗 RÈGLE D'OR #11, POINT 3 — NUTRITION V2 (jalon 4, D-099, D-101, D-103 — 22/10/2026). EN TÊTE, exprès : ce sont
         les gestes de TOUS les jours qui changent (un poids est demandé, une portion veut son poids). Sans un mot, ces refus
         se liraient comme des pannes. ⛔ Ne pas écrire « partout » pour le « ? » : la carte des repas habituels et l'en-tête
         d'un repas comptent encore une valeur inconnue comme 0 (point ouvert, non corrigé). */
      {i:'⚖️',t:'<b>Combien tu en as mangé : les grammes d\'abord.</b> L\'ajout d\'un aliment s\'ouvre sur <b>⚖️ En grammes</b> (<b>🥛 En ml</b> juste à côté — une boisson scannée se compte en ml). <b>Sans quantité, rien ne s\'enregistre</b> : l\'app ne devine pas ce que tu as mangé. 🍽️ <b>Une portion</b> (« 2 steaks ») se note avec <b>son nom et le poids d\'UNE portion</b> : sans ce poids, ce n\'est pas une quantité, et l\'écran te le demande — il te le <b>redemande</b> si « 1 portion » change de sens (une valeur retouchée, un retour sur l\'onglet). ⭐ Quand ce poids est connu, l\'app dit les deux : « <b>3 portions (450 g)</b> » — dans « Mes aliments », à la reprise, dans « Modifier » et dans l\'ajout. Le total entre parenthèses est calculé ; les <b>grammes restent la base</b> du calcul. ⚠️ Pour un aliment dont l\'app ne peut pas prouver le poids d\'une portion (noté avant cette façon de compter), elle dit « <b>2 portions</b> », sans grammes : elle n\'affirme pas un poids qu\'elle ne connaît pas.'},
      {i:'👆',t:'<b>Rien n\'est pré-rempli : l\'app propose, tu choisis.</b> Le poids estimé par l\'IA, la portion du fabricant, le paquet entier, « <b>↩ … (la dernière fois)</b> » sont des <b>pastilles</b> : un toucher pose la quantité, sinon le champ reste vide. ❓ Une valeur que la source ne donne pas s\'affiche « <b>?</b> » sur sa ligne du journal — jamais 0 — et le haut du jour dit « <b>Total partiel</b> » : elle n\'est ni comptée, ni inventée.'},
      /* 🔎 RÈGLE D'OR #11, POINT 3 — NV2-FIAB (mission P1 de Michel, 24/10/2026) : la fiche retrouvée par l'identité du produit,
         les trois issues d'une reprise figée, « ✕ » partout et sur tous les appareils, le favori qui se corrige, l'ordre des valeurs. */
      {i:'↩️',t:'<b>Reprendre un aliment déjà noté.</b> Dans « Mes aliments » et la recherche dans ton journal, chaque proposition se lit dans le même ordre : <b>calories · pour quelle quantité · P · G · L</b> — « <b>pour 100 g</b> » est une <b>référence</b> (base d\'aliments, produit), « <b>pour 40 g</b> » est ce que <b>tu as noté</b>. S\'il a une <b>fiche vérifiée</b>, ta quantité <b>recalcule</b> ses valeurs. 🔎 Un produit scanné avant : l\'app <b>retrouve sa fiche par son code-barres</b> — dans ton journal s\'il a été scanné depuis, sinon en ligne. Sans fiche, ses valeurs restent celles de la quantité notée, et trois boutons te proposent de la <b>retrouver</b>, de le <b>scanner</b> ou de <b>saisir son étiquette</b>. ⚠️ <b>« à vérifier »</b> : ses valeurs se contredisent (avec sa fiche, avec sa quantité, ou avec une autre saisie du même produit) — <b>« + Ajouter »</b> ouvre l\'écran au lieu de les recopier. <b>« non vérifié »</b> : des valeurs reprises d\'une ancienne ligne qu\'aucune fiche ne confirme. <b>✕</b> retire un aliment de tes propositions, <b>sur tous tes appareils</b>, sans toucher à ton journal — le re-noter le fait revenir. ⭐ Un favori repris se corrige : « <b>⭐ Corriger ce favori</b> » le remplace par ce qui est à l\'écran, ton journal ne change pas. ✎ <b>« Modifier » remplace la ligne</b> : une valeur que tu corriges à la main y garde la trace de son calcul.'},
      {i:'🔗',t:'🔗 <b>Un ancien aliment retrouve sa fiche.</b> Quand tu reprends un aliment noté avant, sans son code-barres ni son code CIQUAL, et qu\'un produit du <b>même nom</b> est déjà identifié dans ton journal, l\'écran te le <b>propose</b> : tu choisis (rien n\'est choisi à ta place), les valeurs viennent de <b>sa fiche</b>, et rien n\'est enregistré avant « Ajouter ». ✏️ <b>Modifier</b> garde le produit d\'une ligne dont tu ne changes que le nom ou le repas.'},
      /* 🛡️ RÈGLE D'OR #11, POINT 3 — NUT-REF-HIST-01 (30/10/2026) : la fiche d'un ancien produit scanné se retrouve en ligne, jamais recopiée sans preuve. */
      {i:'🛡️',t:'🛡️ <b>Un ancien produit scanné ne se recopie plus sans preuve.</b> Quand tu reprends (« + », favori, repas habituel) un produit scanné avant dont la fiche n\'est pas confirmée, l\'app <b>ne l\'ajoute plus toute seule</b> : elle <b>retrouve sa fiche en ligne</b> par son code-barres, te dit l\'écart avec ton ancienne saisie, et <b>c\'est toi qui décides</b> — rien n\'est enregistré avant « Ajouter ». Hors ligne, tu saisis tes valeurs toi-même. ✏️ <b>Modifier</b> : la quantité d\'une telle ligne se recalcule avec un avertissement, et elle reste « non vérifiée ».'},
      /* 🔄 RÈGLE D'OR #11, POINT 3 — NUT-SYNC-01/02 (04/11/2026) : les suppressions du journal suivent d'un appareil à l'autre ; la sauvegarde qui échoue se voit. */
      {i:'🔄',t:'🔄 <b>Ton journal se synchronise plus sûrement.</b> Un repas que tu supprimes <b>reste supprimé</b> sur tes autres appareils (il ne revient plus par un téléphone resté en retard) ; chaque repas garde sa propre identité. Si la sauvegarde du journal sur ton téléphone échoue (stockage plein), un bandeau <b>« Réessayer »</b> te le dit. Un appareil resté sur une <b>ancienne version</b> de l\'app ne synchronise plus son journal : ouvre l\'app, elle se met à jour toute seule.'},
      /* 🏃 RÈGLE D'OR #11, POINT 3 — D-020 + D-021 (24-25/09/2026). */
      {i:'🏃',t:'<b>Ton niveau d\'activité doit venir de toi.</b> Sans lui (Profil → Activité), l\'app n\'invente pas de plan. S\'il date d\'avant (l\'app mettait « Modéré » toute seule), une carte en haut te demande de le <b>confirmer</b> ou de le <b>modifier</b> — une seule fois.'},
      /* ⚖️ ft-v1159 — CE QU'ON NE DEVINE PAS, ET MICHEL EN EST LA PREUVE : c'est l'AUTEUR de
         l'app qui s'est fait avoir. Le champ « poids de cette portion » travaille en DEUX temps
         — il CALE d'abord, il RECALCULE ensuite — et rien ne le disait. Son enregistrement
         d'écran montre exactement ça : il tape 50, attend que les 156 kcal bougent, rien.
         ⛔ L'aide dit les deux temps ET la raison, parce que la raison est ce qui rend le
         mécanisme évident : l'app ne sait pas ce que pèse ce que tu as noté. */
      {i:'⚖️',t:'<b>Le poids de ce que tu notes (onglet ⚖️ En grammes) se règle en DEUX temps</b> — et le premier ne change rien, c\'est normal. ① <b>Tu indiques combien ça pèse</b> : l\'app ne peut pas le deviner, et les 4 valeurs que tu as sous les yeux (calories, protéines…) se <b>calent</b> sur ce poids. <b>Elles ne bougent pas à ce moment-là</b> — tu ne fais que dire à quoi elles correspondent. ② <b>Ensuite tu changes ce nombre quand tu veux</b>, et là <b>les 4 valeurs suivent en proportion</b> : 50 g → 30 g fait passer 156 kcal à 94. ⭐ Tu sais où tu en es au texte sous le champ : tant qu\'il demande « combien pèse ce que tu as devant toi ? », tu es à l\'étape ① ; dès qu\'il affiche <b>✅ 50 g</b>, c\'est calé.'},
      /* 🍽️ POINT 3 DE LA RÈGLE #11 — ni pop-up ni point rouge, et c'est argumenté : une ligne
         apparaît dans une carte livrée la veille, et un chiffre existant devient plus juste ;
         rien n'est à faire, aucun repère ne bouge. ⚠️ Mais la moyenne de « Ta semaine » PEUT
         MONTER chez quelqu'un qui oublie des repas — *un chiffre qu'on suit et qui change
         mérite une explication*, et c'est l'aide qui la porte, pas une interruption (R25). */
      {i:'🍽️',t:'<b>Les journées à moitié notées ne comptent plus dans tes moyennes.</b> Si tu notes ton petit-déj puis que tu oublies le reste, cette journée-là ressemblait à une journée à 450 kcal — et elle tirait ta moyenne vers le bas. ⭐ <b>Mesuré</b> : un seul jour comme ça déplaçait la moyenne de <b>269 kcal</b>. ⛔ <b>L\'app ne décide pas ce qu\'est une « vraie » journée</b> : elle compare au <b>nombre de moments que TU notes d\'habitude</b>. Si tu notes deux repas par jour, deux repas est ta normale et <b>rien n\'est écarté</b>. 👉 Les jours mis de côté sont toujours <b>dits sous la carte</b> — jamais en silence. ⚠️ Ta moyenne peut donc <b>monter</b> par rapport à avant : elle est plus juste, tu n\'as rien changé.'},
      /* 📌 POINT 3 DE LA RÈGLE #11 — L'AIDE SEULE, ni pop-up ni point rouge, et c'est argumenté.
         Ce qui change se VOIT tout seul (une bande qui suit le doigt) et ne demande rien à
         personne : une pop-up dirait « les puces de repas restent maintenant à l'écran », soit
         du bruit pour expliquer une chose qu'on comprend en la regardant (R19/R25). ⛔ Et un
         point rouge enverrait chercher sur l'onglet, alors que ça ne se voit que DANS la modale
         d'ajout. ⚠️ Ce que l'aide porte, en revanche, c'est ce qu'on ne devine pas : que le
         repas est **pré-réglé sur l'heure**, donc qu'il vaut la peine d'y jeter un œil. */
      /* ⚖️ POINT 3 DE LA RÈGLE #11 — L'AIDE, ET ICI UN POINT ROUGE SE JUSTIFIE : c'est un
         bouton NEUF sur un écran qu'on utilise tous les jours, et personne ne le cherchera. */
      /* 🥗 POINT 3 DE LA RÈGLE #11 (ft-v1115) — CE QU'ON NE DEVINE PAS : pourquoi le CUIT passe
         devant, et que le CRU n'a pas disparu. C'est le seul chiffre que la version change pour
         quelqu'un qui utilisait déjà l'app. */
      {i:'\ud83e\udd57',t:'<b>Des centaines de mots de tous les jours trouvent enfin leur aliment.</b> <b>tortiglioni</b>, <b>fettuccine</b>, <b>pappardelle</b>, <b>riz jasmin</b>, <b>riz arborio</b>, <b>sticky rice</b> ne rendaient <b>rien</b> — l\'aliment était pourtant dans ton téléphone. ⭐ <b>Aucune valeur n\'a été inventée</b> : ces mots ouvrent une porte vers un aliment qui existait déjà dans la table officielle française, avec ses chiffres à lui. ⚠️⚠️ <b>ET UN CHIFFRE A CHANGÉ, il faut le savoir</b> : quand tu tapes <b>riz</b> ou <b>pâtes</b>, c\'est maintenant la version <b>CUITE</b> qui arrive en premier (riz 155 kcal/100 g, pâtes 167) et non la version crue (350 et 364). C\'est ce qu\'on mange, donc c\'est ce qu\'on note le plus souvent. ⛔ <b>Mais la version crue n\'a pas disparu</b> : elle est <b>juste en dessous</b> dans la liste. Si tu pèses tes pâtes sèches avant cuisson, prends-la — elle est à un doigt. 👉 <b>Le repère qui ne trompe pas</b> : le nom le dit toujours (« cuit », « cru », « sans sel ajouté »). Lis-le avant de valider, l\'écart est du simple au double. ⛔ Et si un mot ne rend toujours rien, c\'est qu\'il n\'est pas dans la table nationale — <b>whey</b>, <b>créatine</b>, <b>naan</b>, <b>sirop d\'agave</b> n\'y sont pas. On préfère te le dire que te servir autre chose à la place. ⭐⭐ <b>ET LA RECHERCHE ACCEPTE MIEUX TA FAÇON D\'ÉCRIRE</b> : une <b>virgule</b> ne la fait plus échouer (« Boulgour, cuit » ne rendait rien), et les petits mots comme <b>de</b>, <b>du</b>, <b>au</b> ne bloquent plus — <b>filet de bœuf</b>, <b>joue de bœuf</b>, <b>foie de veau</b>, <b>jarret de veau</b>, <b>graine de lin</b> trouvent enfin leur aliment. ⛔ <b>Mais « sans » et « avec » comptent toujours</b>, et c\'est voulu : sinon « coca sans sucre » deviendrait « coca sucre », l\'exact contraire. 👉 <b>Ce qui ne marche toujours pas, et pourquoi</b> : les mots de <b>conditionnement</b>. « copeaux de parmesan » ne rend rien parce que « copeaux » n\'existe dans aucun libellé — tape simplement <b>parmesan</b>. La table nomme l\'aliment, pas la façon dont il est découpé. ⚠️⚠️ <b>ET LE PIÈGE DES NOMS PRESQUE IDENTIQUES</b> — le cas est réel : la table écrit « Cola, <b>sucré</b>, avec édulcorants » (<b>24 kcal/100 g</b>) <b>et</b> « Cola, <b>sans sucres ajoutés</b>, avec édulcorants » (<b>1 kcal/100 g</b>). Deux lignes qui se ressemblent, <b>24 fois</b> d\'écart. ⭐ Taper <b>coca zéro</b>, <b>coca light</b> ou <b>pepsi max</b> te met maintenant la bonne en tête — mais le réflexe reste le même partout : <b>lis le libellé en entier avant de valider</b>. C\'est lui qui dit « sucré » ou « sans sucres ajoutés », « cru » ou « cuit ». ⛔⛔ <b>Et le Coca n\'était qu\'un cas sur NEUF</b> : la table porte <b>9 paires</b> de ce type (limonade, tonic, ice tea, sodas, boisson énergisante…), et la version <b>sucrée</b> gagnait à chaque fois. Elles sont toutes corrigées. ⭐ <b>Et beaucoup de boissons qui ne rendaient rien en rendent une</b> : <b>ice tea</b>, <b>red bull</b>, <b>orangina</b>, <b>schweppes</b>, <b>latte</b>, <b>bière blonde</b>, <b>lait d\'amande</b>, <b>lait de soja</b>, <b>lait d\'avoine</b>. ⚠️⚠️ <b>Le pire de tous était le lait d\'amande</b> : il rendait un <b>chocolat au lait aux fruits secs à 559 kcal/100 g</b>, pour une boisson qui en fait <b>36</b>. ⛔ <b>Mais le « lait de coco » n\'a PAS bougé, exprès</b> : la table distingue le <b>lait de coco de cuisine</b> (199 kcal) de la <b>boisson à la noix de coco</b> (30). Ce sont deux produits différents — les confondre serait refaire l\'erreur qu\'on vient de corriger. ⛔ Et ce qui n\'existe pas dans la table nationale ne rend toujours rien, exprès : <b>powerade</b>, <b>gatorade</b>, <b>mojito</b>, <b>whey</b>. Pour ceux-là, le code-barres ou « ⚖️ Saisir les valeurs pour 100 g ».'},
      /* 🍔 POINT 3 DE LA RÈGLE #11 (ft-v1114) — L'AIDE PORTE CE QU'ON NE DEVINE PAS : d'où
         viennent ces chiffres, pourquoi certaines lignes portent un ⚠️, et pourquoi on les
         montre quand même. ⛔ C'est le cœur du sujet : un chiffre de marque qui ne dirait pas
         d'où il vient serait pire qu'absent (R32/R33). */
      {i:'\ud83c\udf54',t:'<b>Le fast-food par son nom.</b> Tape <b>big mac</b>, <b>whopper</b>, <b>tenders kfc</b>, <b>frites mcdo</b> : le produit sort avec son <b>enseigne</b>, et le <b>poids de sa portion</b> t\'est <b>proposé</b> en pastille (232 g pour un Big Mac) — un toucher et tu valides, ou tu tapes ton poids si tu n\'as pas tout mangé. ⭐ <b>D\'où viennent ces chiffres</b> : des <b>sources officielles des enseignes</b>, relevées dans un tableau puis vérifiées ligne à ligne. Ce ne sont <b>pas</b> des valeurs mesurées par l\'app, et chaque proposition affiche son enseigne pour que tu le saches. ⚠️⚠️ <b>Et certaines lignes portent un ⚠️ : c\'est voulu.</b> Quand un chiffre publié ne tient pas debout — des calories annoncées qui ne collent pas aux macros de la même fiche, des morceaux dont le prix en calories change du simple au double — l\'app <b>te le dit et te montre le chiffre qui permet de juger</b>, au lieu de faire disparaître la ligne. 👉 <b>Pourquoi on ne les cache pas</b> : une ligne absente te pousse vers l\'<b>estimation automatique</b>, qui est bien moins fiable qu\'une valeur publiée douteuse. Mieux vaut un chiffre discutable que tu peux juger qu\'une estimation que tu crois. ⭐⭐ <b>Et la base est passée de 27 à 128 produits</b> : <b>Quick</b> y entre avec sa table officielle complète (burgers, wraps, salades, accompagnements), <b>Domino\'s</b> s\'étoffe. ⛔ <b>Les valeurs d\'avant n\'ont pas bougé d\'un chiffre</b> — c\'est la même source, étendue. ⚠️ <b>Ce qui n\'y est pas, et pourquoi</b> : les sandwichs <b>Subway</b> — leur document officiel donne les calories mais pas les protéines, glucides et lipides, et une ligne sans macros ne peut pas alimenter ton journal. ⚠️ Et <b>O\'Tacos n\'y est pas</b> : leur table ne publie que des desserts, aucun tacos — la garder aurait fait qu\'en tapant « tacos » tu obtiennes une <b>glace</b>. Un mot qui ne désigne pas ce qu\'on croit est pire qu\'un mot qui ne rend rien. ⛔ Et si un produit manque, le plus sûr reste le <b>code-barres</b> ou la <b>photo de l\'étiquette</b>.'},
      /* 🍔 ⚠️ L'ENTRÉE CI-DESSOUS A ÉTÉ CORRIGÉE EN ft-v1114 — elle promettait « les noms sont
         GÉNÉRIQUES, jamais des marques » et « tu ne verras pas Big Mac ». Depuis qu'une base
         d'enseignes existe, c'était devenu FAUX. *Une aide qui nomme un repère inexistant est
         pire qu'une aide absente, parce qu'on la croit* (famille §31 de `BUGS.md`, R23). */
      {i:'\ud83c\udf54',t:'<b>Cherche avec les mots que tu emploies, pas ceux de la table.</b> Tape <b>mcdo</b>, <b>macdo</b> ou <b>fast food</b> : tu obtiens un menu — un sandwich, des frites, des nuggets. <b>coca</b> trouve le cola, <b>coca zéro</b> et <b>coca light</b> les versions aux édulcorants, <b>soda</b> les boissons gazeuses. ⭐ Avant, ces mots-là ne rendaient <b>rien</b>, alors que les aliments étaient déjà dans ton téléphone — et ça ne se voyait qu\'<b>hors ligne</b>, parce qu\'avec du réseau la recherche en ligne rattrapait le coup. ⚠️ <b>Deux familles de résultats, et elles ne disent pas la même chose</b> : la section <b>🍔 FAST-FOOD</b> donne le produit précis d\'une enseigne (« Big Mac · McDonald\'s ») ; la section <b>🥗 ALIMENTS</b> donne le <b>générique</b> de la table officielle française (« Hamburger, <i>de restauration rapide</i> ») — celui-là sert quand ton burger n\'est d\'aucune enseigne connue. 👉 Dans ce cas : prends le générique et <b>mets son poids</b> (un gros burger fait ~220 g), ou utilise « ⚖️ Saisir les valeurs pour 100 g » avec l\'affichage du restaurant. ⛔ Et <b>tacos</b> ne rend rien : il n\'est pas dans la table, et on préfère te le dire plutôt que te servir un kebab à sa place.'},
      {i:'⚖️',t:'<b>Un produit dont les valeurs sont fausses, tu peux le corriger une bonne fois.</b> Dans « Ajouter un aliment », le bouton <b>« ⚖️ Saisir les valeurs pour 100 g »</b> te laisse recopier le tableau de ton étiquette. Ensuite tu tapes seulement <b>ta dose</b>, et l\'app calcule — cette fois-ci <b>et toutes les suivantes</b> (un aliment dont l\'app ne retrouve pas une fiche vérifiée se reprend, lui, avec ses valeurs telles quelles : recopie son étiquette une fois). ⭐ C\'est ce qui manquait : jusque-là ce chiffre ne pouvait venir que d\'un code-barres ou de la base d\'aliments, donc <b>un produit dont la fiche est incomplète restait faux à vie</b>, et sa vieille ligne revenait à chaque fois. ⛔ <b>C\'est la colonne « pour 100 g »</b>, pas celle « par portion » : si tu te trompes de colonne, l\'app te le dit (plus de 100 g de matière dans 100 g de produit, c\'est impossible). ⚠️ Et ces valeurs sont enregistrées comme venant de <b>ton étiquette</b>, pas d\'une base de données — l\'app ne fait jamais passer ce que tu as tapé pour une source vérifiée.'},
      /* 📷 ft-v1163 — LA SUITE DIRECTE DU VOISIN : il explique le calibrage, celle-ci dit
         QUAND l'app te l'ouvre toute seule, et surtout ce qu'on y gagne. */
      {i:'\ud83d\udcf7',t:'<b>Quand un code-barres trouve le produit mais pas ses valeurs, l\'app t\'ouvre maintenant la saisie pour 100 g.</b> \u26a0\ufe0f <b>C\'est fr\u00e9quent</b> : beaucoup de fiches de produits de marque n\'ont que le nom et la marque, sans tableau nutritionnel. Avant, tu avais juste un message \u00ab saisis \u00e0 la main \u00bb et un formulaire vide \u2014 <b>et surtout aucun moyen d\'indiquer une quantit\u00e9</b>, donc la ligne restait impossible \u00e0 recalculer, ce jour-l\u00e0 et tous les suivants. \u2b50 <b>Maintenant</b> : le <b>nom du produit est rempli</b> (l\'app le connaissait, elle le jetait), et le bloc <b>\u00ab \u2696\ufe0f Saisir les valeurs pour 100 g \u00bb s\'ouvre tout seul</b>. \ud83d\udc49 <b>Recopie le tableau de l\'\u00e9tiquette UNE fois</b> : ensuite tu tapes seulement <b>ta quantit\u00e9 en grammes</b>, et l\'app calcule \u2014 cette fois-ci <b>et toutes les suivantes</b>, parce que le pour-100 g est enregistr\u00e9 avec l\'aliment. \u2b50 <b>Pareil pour la photo d\'\u00e9tiquette</b> quand les valeurs ne sont pas lues : m\u00eame porte, m\u00eame message \u2014 et l\u00e0 tu as d\u00e9j\u00e0 l\'\u00e9tiquette sous les yeux. \u26d4 <b>L\'app n\'invente jamais rien</b> : elle ne devine ni un poids ni des valeurs, elle t\'ouvre le champ o\u00f9 <b>toi</b> tu sais lire. \u26a0\ufe0f Et si tu renonces, rien n\'est retenu \u2014 le bloc se vide \u00e0 l\'aliment suivant, pour qu\'une \u00e9tiquette ne se retrouve jamais coll\u00e9e sur un autre produit.'},
      /* 📦 ft-v1174 — AIDE OUI, POINT ROUGE NON, POP-UP NON, et c'est la décision de ft-v1165
         rejouée : la pastille n'apparaît QUE sur un scan dont la fiche porte un poids lisible.
         Un point rouge enverrait donc chercher quelque chose d'invisible tant qu'on n'a pas
         scanné le bon produit. ⭐ Et l'aide doit dire ce que la pastille N'EST PAS — le poids du
         PAQUET, pas celui de l'assiette — parce que c'est ça qui évite de la taper les yeux
         fermés sur un pot de 1 kg (R25 : la pop-up annonce, l'aide explique). */
      {i:'\ud83d\udce6',t:'<b>Quand tu scannes, l\'app te propose maintenant le poids du paquet.</b> Une pastille appara\u00eet sous le champ des grammes : <b>\ud83d\udce6 250 g (le paquet entier)</b>. Un appui, et tes 4 valeurs se calent dessus. \u2b50 <b>Ce poids \u00e9tait d\u00e9j\u00e0 l\u00e0 depuis toujours</b> : l\'app le demandait \u00e0 la base de produits \u00e0 chaque scan\u2026 et le jetait sans le lire. \u26d4\u26d4 <b>Mais le champ n\'est PAS rempli tout seul, et c\'est voulu</b> : c\'est le poids <b>du paquet</b>, pas de ce que tu as mang\u00e9. Une bo\u00eete de ratatouille que tu vides dans l\'assiette \u2192 c\'est le bon chiffre. Un pot de prot\u00e9ine de <b>1 kg</b> \u2192 tu n\'en manges pas 1 kg. \ud83d\udc49 <b>Regarde avant de taper</b> : l\'app propose, elle ne d\u00e9cide pas. \u2b50 <b>\u00c7a marche aussi quand la fiche n\'a aucune valeur</b> : tu recopies l\'\u00e9tiquette pour 100 g, et le poids du paquet t\'attend juste apr\u00e8s \u2014 c\'est le cas le plus fr\u00e9quent sur les produits de marque. \u26a0\ufe0f <b>Ce qui ne propose rien, et pourquoi</b> : les <b>volumes</b> (\u00ab 1 L \u00bb) \u2014 un litre d\'eau p\u00e8se 1 kg, un litre d\'huile 920 g, un litre de miel 1,4 kg : l\'app ne conna\u00eet pas la densit\u00e9 et pr\u00e9f\u00e8re se taire plut\u00f4t que t\'annoncer un poids cr\u00e9dible et faux. Les <b>lots</b> (\u00ab 6 x 125 g \u00bb) \u2014 750 g de paquet ou 125 g d\'unit\u00e9 ? C\'est l\'unit\u00e9 que tu manges, mais l\'app ne peut pas le deviner. Et <b>au-del\u00e0 de 5 kg</b>, ce n\'est plus une portion mais un sac.'},
      {i:'📌',t:'<b>Le repas choisi reste sous tes yeux pendant que tu descends.</b> Avant, les puces <i>Petit-déj · Collation · Déjeuner · Collation 2 · Dîner</i> disparaissaient dès qu\'on faisait défiler — or tout ce qui sert à saisir l\'aliment est plus bas. ⭐ <b>Mesuré</b> : elles sortaient de l\'écran au bout de <b>236 px</b>, sur une fenêtre qui en défile <b>951</b>. Autrement dit, au moment de valider, tu ne voyais <b>jamais</b> où l\'aliment allait tomber. 👉 Elles restent maintenant en haut, et tu peux <b>changer de repas depuis le bas</b>. ⚠️ <b>Et c\'est utile parce que le repas est DEVINÉ</b> : l\'app le pré-règle sur l\'heure qu\'il est (avant 11 h → Petit-déj). Si tu notes ton dîner le lendemain matin, c\'est à toi de corriger — l\'app propose, elle ne décide pas. 👉 Le message de confirmation <b>nomme désormais le repas</b> : « Ajouté · Dîner » et non plus « Ajouté au journal ».'},
      {i:'📈',t:'<b>« Ton évolution » dit maintenant ce que tu manges, à côté de ce que ton corps fait.</b> Tu y trouves ton <b>apport moyen</b> et son écart à ta cible, juste sous ton poids et tes charges — sur la même fenêtre de 14 jours. ⭐ C\'est la seule carte où les trois se lisent ensemble : ailleurs, ils vivent sur des périodes différentes. ⛔ <b>Ton apport n\'est ni vert ni orange</b>, et il ne fait pas basculer le verdict de la carte : manger sous sa cible <b>n\'est pas un échec</b>, c\'est un fait. ⛔ Et ça ne coûte <b>aucune question à Milo</b> : tout est calculé sur ton téléphone.'},
      /* ⚖️ POINT 3 DE LA RÈGLE D'OR #11 — ET NI POP-UP NI POINT ROUGE, C'EST ARGUMENTÉ.
         Rien n'apparaît en usage normal : l'alerte ne se montre que sur une ligne déjà fausse,
         et aucun repère n'a bougé. Un point rouge enverrait chercher, sur un onglet où il n'y a
         rien à voir (R25, la décision de ft-v1099). ⛔ Et une pop-up dirait « vos aliments
         pouvaient être impossibles » — une alarme rétroactive pour un trou qu'on vient de
         fermer. Mais l'aide, elle, doit porter la question qu'on se posera devant l'alerte. */
      {i:'⚖️',t:'<b>Si l\'app te dit que tes valeurs « ne tiennent pas dans la portion », c\'est de la physique, pas un avis.</b> Protéines + glucides + lipides, c\'est de la <b>matière</b> : leur total ne peut pas dépasser ce que l\'aliment pèse. 30 g de poudre ne peuvent pas contenir 35 g de protéines. ⭐ <b>Ça arrive surtout quand l\'IA estime</b> un produit qu\'elle connaît mal : elle peut sortir des chiffres <b>cohérents entre eux</b> (les calories collent aux macros) et pourtant impossibles. ⛔ <b>L\'app ne corrige rien toute seule</b> : soit la quantité est fausse, soit une des trois valeurs l\'est, et <b>elle ne peut pas savoir laquelle</b> — c\'est à toi de trancher. 👉 Le réflexe qui marche : regarde <b>l\'étiquette</b>, et corrige la valeur qui s\'en écarte. ⚠️ Rien ne t\'empêche d\'enregistrer quand même : l\'app prévient, elle ne bloque pas.'},
      /* ⚡ LE JUMEAU DU VOISIN (ft-v1162) : la même physique, appliquée aux CALORIES au lieu
         de la matière. Il est ici parce que le contrôle des 25 % ne pouvait pas le dire : son
         plancher de 60 kcal éteint le pourcentage sur toute entrée de moins de 240 kcal. */
      {i:'⚡',t:'<b>Et si l\'app te dit que des calories « ne peuvent pas tenir » dans ta portion, c\'est la même physique.</b> Une fois les protéines, glucides et lipides comptés, il ne reste qu\'un peu de matière libre dans l\'aliment — et <b>rien n\'est plus énergique que le gras (9 kcal par gramme)</b>. Donc les calories ont un <b>maximum</b>, et il se calcule. ⭐ <b>Le cas réel</b> : une dose de <b>30 g</b> de poudre marquée <b>26 g de protéines</b>, 1 de glucides, 1 de lipides. Ces macros valent <b>117 kcal</b>, et les <b>2 g</b> qui restent ne peuvent pas en apporter plus de 18 : <b>135 kcal au grand maximum</b>. La ligne en affichait <b>156</b>. ⛔⛔ <b>Et l\'ancien contrôle ne pouvait pas le voir</b> : il ne parle qu\'au-delà de 60 kcal d\'écart, or il n\'y en avait que 39 — <b>un quart de la ligne, tous les jours, sans un mot</b>. ⭐ <b>Pourquoi c\'est plus solide qu\'un pourcentage</b> : ça ne dépend d\'aucun seuil choisi. Vérifié sur les <b>3 235 aliments</b> de la table française et les <b>123 produits</b> de fast-food : <b>aucun</b> ne déclenche l\'alerte — pas même l\'huile pure, le sucre ou le miel. ⚠️ <b>Il faut avoir indiqué un poids en grammes</b> : sans ça, l\'app n\'a rien à quoi comparer et se tait. 👉 Le bouton propose la valeur des macros ; <b>c\'est une proposition</b>, tu peux l\'ignorer et corriger plutôt une macro ou la quantité.'},
      /* 📉 EN TÊTE, ET C'EST LA RÈGLE R25 APPLIQUÉE : la pop-up ANNONCE que le chiffre a
         bougé, l'aide EXPLIQUE **où il est parti**. C'est la première question de quelqu'un qui
         ouvre l'aide après avoir cherché son compteur. */
      {i:'📉',t:'<b>« X kcal restantes » n\'a pas été supprimé — il a changé de forme.</b> Le calcul est <b>exactement le même</b> ; ce qui change, c\'est ce qu\'on en montre. ⭐ Un nombre de calories ne se mange pas : « il te reste 800 kcal » ne dit pas quoi mettre dans l\'assiette, et crée une <b>dette</b> (« je DOIS manger 800 kcal »). 👉 Le même reste est donc traduit juste dessous en <b>aliments réels que tu manges déjà</b> (« 150 g de blanc de poulet »). ⭐ <b>La cible, elle, n\'est plus écrite qu\'une fois</b> — en haut de la carte : elle l\'était <b>deux fois</b>, à deux endroits et dans deux mises en forme. ⛔ Et à la place du compteur, en petit, le <b>type de journée</b> (« 🍚 Jour de séance » / « 😴 Jour de repos ») — c\'est lui qui explique pourquoi tes cibles ne sont pas celles d\'hier.'},
      /* 📈 LE DÉTAIL DE LA CARTE « TON ÉVOLUTION » : ce que la pop-up n'a pas le droit de
         dire (R25). Les 4 états, la fenêtre, et surtout POURQUOI elle se tait. */
      {i:'📈',t:'<b>La carte « Ton évolution » croise trois choses sur 14 jours</b> : ton <b>poids</b>, tes <b>charges</b> et tes <b>repas notés</b>. ⭐ <b>Pourquoi 14 jours</b> : en dessous, une seule mauvaise nuit ou un repas salé déplace la courbe ; au-dessus, on ne verrait plus ce que tu as changé la semaine dernière. ⭐ <b>Les charges se comparent à répétitions égales</b> (8 reps contre 8 reps) : comparer 8 reps à 5 reps ferait bouger le chiffre de <b>plus de 25 %</b> sans que tu sois plus fort. ⛔ <b>Une semaine allégée est reconnue</b> et signalée comme telle — une décharge n\'est pas une régression. ⛔ <b>Et quand elle n\'a pas assez de données, elle le dit et s\'arrête</b> : ni flèche, ni pourcentage, ni conclusion. <b>Une flèche est déjà une conclusion.</b>'},
      /* 🤖 LE COÛT, parce que c'est la question qu'on se pose devant un bouton « Milo »
         (et parce que la réponse est rassurante : elle est GRATUITE trois fois sur quatre). */
      {i:'🤖',t:'<b>Cette carte ne consulte aucun serveur et ne coûte aucune question à Milo.</b> Tout est calculé sur ton téléphone, donc ça marche aussi <b>hors ligne</b>, dans une salle sans réseau. ⭐ Le bouton <b>« Analyser avec Milo »</b> n\'apparaît que dans <b>un seul cas</b> : quand tes signaux ne vont pas tous dans le même sens et que l\'app <b>ne veut pas trancher à ta place</b>. Il n\'envoie rien tout seul — il ouvre le chat avec la question déjà écrite, tu l\'envoies si tu veux. ⛔ Milo reçoit alors <b>tes tendances, jamais ton journal alimentaire</b>.'},
      /* 🍚 LES ÉTATS SOUS LES ANNEAUX — et la raison pour laquelle il n'y a PAS de
         « pratiquement atteint » : ce mot exigerait un seuil que rien dans le projet ne fournit. */
      {i:'🍚',t:'<b>Sous chaque anneau, un mot dit pourquoi cette cible-là aujourd\'hui</b> : « ↑ jour de séance » ou « ↓ jour de séance » selon que la macro monte ou descend ce jour-là, et « identique chaque jour » pour les protéines. Dès que la cible est touchée, il affiche <b>« atteint »</b> — et c\'est le <b>seul état coloré</b> : il n\'y a <b>aucun rouge d\'échec</b> en face d\'une macro. ⛔ Tu ne verras jamais « presque atteint » : ce mot demanderait un seuil (95 % ? 98 % ?) que <b>rien ne permet de justifier</b>, et l\'app préfère se taire plutôt qu\'inventer une tolérance.'},
      /* 🔭 EN TÊTE avec la précédente : c'est l'autre question qu'on se pose en voyant un
         chiffre bouger — « pourquoi ma cible glucides n'est pas la même qu'hier ? ». */
      {i:'🔭',t:'<b>Ta cible n\'est pas la même tous les jours, et c\'est voulu.</b> Les jours où tu t\'entraînes, l\'app te donne <b>plus de glucides</b> (le carburant de l\'effort) et <b>moins de lipides</b> ; les jours de repos, l\'inverse. ⭐ <b>Tes calories, elles, ne bougent pas</b> — on échange, on n\'ajoute pas — et <b>sur la semaine le total est identique</b>. 👉 La carte du jour te dit où tu en es (« 🍚 Jour de séance » / « 😴 Jour de repos »), et <b>les deux chiffres</b> sont dans « Comment c\'est calculé » : tu peux ainsi prévoir ton jour de repos sans attendre qu\'il arrive. ⛔ <b>Les protéines ne bougent jamais</b> : elles se calculent sur ton poids, pas sur ta séance — donc elles n\'ont pas de fourchette, et on ne leur en invente pas une.'},
      {i:'📅',t:'<b>Si tu viens d\'arriver, tes chiffres sont plus justes qu\'avant.</b> L\'app calculait ta fréquence d\'entraînement en divisant toujours par <b>4 semaines</b> — y compris celles où tu n\'avais pas encore l\'app. Quelqu\'un qui s\'entraîne 3 fois par semaine depuis 15 jours était donc lu comme s\'il s\'entraînait <b>2 fois</b>, et recevait un écart jour de séance / jour de repos <b>trop grand</b>. ⭐ Désormais on divise par <b>le temps que tu as vraiment passé dans l\'app</b> : à pratique égale, tu reçois exactement la même chose qu\'un ancien. ⛔ Sous <b>une semaine</b> d\'historique, l\'app ne cycle pas du tout : une moyenne par semaine calculée sur trois jours n\'est pas une moyenne.'},
      /* 🚶 EN TÊTE parce que c'est la question qu'on se pose en voyant le chiffre bouger :
         « pourquoi mon TDEE a changé aujourd'hui ? ». La pop-up ANNONCE, l'aide EXPLIQUE (R25) :
         ici vivent les garde-fous que la pop-up ne dit pas (les 7 jours, la borne, le jour creux). */
      {i:'🚶',t:'<b>Tes grosses journées de marche comptent dans ta dépense</b> — si ta montre envoie tes pas à Santé. ⭐ <b>Mais seulement ce qui DÉPASSE ta journée habituelle</b>, jamais le total : ton niveau d\'activité (« Modéré 3-4j »…) contient <b>déjà</b> la marche d\'une journée normale. Te compter les pas bruts te facturerait deux fois la même marche, tous les jours. <b>Exemple</b> : 6 000 pas d\'habitude, 15 000 aujourd\'hui → les <b>9 000 en plus</b> valent ~290 kcal, affichées sous ton TDEE. Un tapis que tu fais chaque semaine est <b>dans</b> ton habitude, donc rien n\'est compté deux fois. ⛔ L\'app <b>se tait</b> tant qu\'elle n\'a pas <b>7 jours</b> de mesures, une journée calme ne <b>retire</b> rien (on ne punit pas un jour de repos), et le bonus est <b>borné à 500 kcal</b> — un capteur qui déraille ne doit pas faire exploser tes macros. ⚠️ C\'est une <b>estimation</b> (~1 300 pas au kilomètre), pas une mesure.'},
      /* 🍽️ ORDRE DE L'ONGLET MACROS (ft-v1025) — en PREMIER dans l'aide, parce que c'est la
         première question qu'on se pose en arrivant : « où est passé mon TDEE ? ». R25 : la
         pop-up ANNONCE (une fois), l'aide EXPLIQUE (à chaque fois qu'on la rouvre). */
      {i:'🍽️',t:'<b>L\'onglet Macros se lit de haut en bas, du jour vers le durable.</b> En haut, <b>ta journée</b> : ce que tu as mangé en gros, ta cible en petit, trois anneaux (protéines · glucides · lipides) et « ce qu\'il te reste, en vrai » — traduit en <b>tes</b> aliments (ceux dont l\'app connaît la fiche), pas en grammes abstraits. Puis le bouton pour noter, ta séance du jour, ce que l\'app a appris de ton alimentation, ta semaine. <b>Tout en bas, deux lignes repliées</b> : « Comment c\'est calculé » (BMR, TDEE, répartition en %, charge/décharge, ajuster à la main) et « Mes réglages alimentaires » (mode cétogène/low carb/paléo/méditerranéen, jeûne, régime, restrictions, allergies). ⚠️ <b>Rien n\'a été retiré</b> : ces réglages se touchent deux ou trois fois par an, ils ne sont plus au milieu de ce que tu regardes tous les jours. Le titre de chaque ligne repliée te dit déjà l\'essentiel (ton objectif et ton TDEE, ton régime en cours) — tu n\'as à l\'ouvrir que pour changer quelque chose.'},
      {i:'🍱',t:'Le <b>plan de repas</b> est replié par défaut, et c\'est volontaire : c\'est une liste écrite à l\'avance, <b>la même pour tout le monde</b>, qui ne connaît ni ce que tu manges ni ce que tu détestes. Il te donne un ordre de grandeur, pas un menu à suivre. Le jour où il saura se baser sur tes vrais aliments, il se dépliera tout seul. En attendant, « ce qu\'il te reste, en vrai » (en haut) est bien plus proche de toi : il ne propose que des aliments que <b>tu as déjà notés</b>, et dont il connaît la fiche.'},
      /* ⛔ POURQUOI CETTE ENTREE EXISTE (ft-v1029) : le bloc CHANGE de comportement a 20 h, et un
         changement qu'on n'explique pas se lit comme un bug — on croit que l'app s'est trompee, ou
         qu'elle a « oublie » une macro. La phrase du bloc le dit sur le moment ; celle-ci le dit
         quand on vient chercher pourquoi (R25 : le bloc annonce, l'aide explique). */
      {i:'🌙',t:'<b>Le soir, « ce qu\'il te reste » devient plus léger — c\'est voulu.</b> À partir de <b>20 h</b>, l\'app ne propose plus de combinaisons (« 250 g de riz + 160 g de flocons ») mais <b>une seule idée, en petite quantité</b> : à cette heure-là, une assiette d\'un demi-kilo n\'est pas un conseil. ⚠️ Et si une macro est <b>trop loin du compte</b> pour qu\'une idée légère y change quelque chose, la ligne <b>disparaît</b> au lieu d\'afficher le manque : ce qui manque le soir ne se rattrape pas le soir, et te le mettre sous les yeux ne t\'aiderait pas. Tes chiffres, eux, ne bougent pas — ils restent dans les anneaux juste au-dessus.'},
      {i:'⚠️',t:'Les macros s\'affichent correctement uniquement si le Profil est complet (âge, poids, taille, activité, objectif).'},
      {i:'🔥',t:'<b>D\'où vient ton BMR</b> (métabolisme de base, ce que ton corps brûle au repos) : si tu as renseigné un <b>bilan corporel</b> ou ton <b>% de masse grasse</b>, l\'app le calcule sur ta <b>masse maigre</b> (formule de Katch-McArdle) au lieu de ton seul poids — chez quelqu\'un de musclé ça change souvent de <b>100 à 200 kcal par jour</b>, parce que le muscle consomme au repos et le gras beaucoup moins. Sinon, elle utilise la formule générique (Mifflin-St Jeor). <b>La ligne sous le chiffre dit toujours laquelle</b> : tape-la, le calcul est posé avec tes nombres. ⚠️ Un bilan de plus de 3 mois, ou un poids qui a bougé de plus de 5 % depuis, n\'est pas utilisé : on ne sait pas si les kilos sont du muscle ou du gras. Le métabolisme affiché par ta balance, lui, est enregistré mais pas utilisé dans le calcul — chaque marque a sa formule secrète, invérifiable.'},
      {i:'📈',t:'Phase Charge = surplus calorique pour prendre du muscle. Phase Décharge = déficit pour perdre du gras. Alterne selon tes cycles.'},
      {i:'💊',t:'Suppléments : créatine (phases charge/entretien) et whey dosés selon ton poids. Combinaisons Premium : 4 stacks complets (muscle, force, cardio, perte de poids).'},
      /* ⚠️ TEXTE FAUX CORRIGÉ LE 05/11/2026 : il disait que les calories du cardio « s'ajoutent à ton TDEE ». Le code ne l'a jamais fait pour la cible (`calcTDEE` = BMR × niveau
         d'activité + travail + autre sport déclaré + pas ; verrouillé par nutri_moteur.js et nut_punch01.js) : ton niveau d'activité compte DÉJÀ tes entraînements. Une aide qui
         promet un calcul que l'app ne fait pas est pire qu'une aide absente (R23). */
      {i:'🔥',t:'Les calories brûlées en séance (musculation, cardio) et en « Autre activité » <b>ne s\'ajoutent pas</b> à ta cible du jour : ton <b>niveau d\'activité</b> (Profil) compte déjà ton entraînement — les ajouter serait le compter deux fois.'},
      {i:'🍽️',t:'Le plan de repas détaillé (5 repas) est généré depuis tes macros — adapté à ta phase et ton objectif.'},
      {i:'📓',t:'Onglet Journal : note ce que tu manges dans la journée et compare aux objectifs. 3 façons d\'ajouter un aliment : saisie à la main (gratuit, illimité — avec le poids de ce que tu as mangé), 🤖 estimation IA (décris ton repas : l\'IA propose les valeurs et un poids, que tu prends d\'un toucher — 25 gratuites, illimité en Premium), ou par code-barres (produit reconnu via une base mondiale ; tu choisis la quantité, en grammes — en ml pour une boisson).'},
      {i:'📷',t:'Code-barres : tape les chiffres écrits sous le code (gratuit) OU appuie sur « 📷 Photographier le code-barres » et prends-le en photo — l\'IA lit le numéro pour toi (utile si les chiffres sont petits/abîmés). La lecture photo utilise 1 essai IA ; ensuite la recherche du produit et le score santé restent gratuits.'},
      {i:'🥗',t:'Score santé : au code-barres d\'un produit, tu vois son Nutri-Score (A à E) et son niveau de transformation (brut ou ultra-transformé). Gratuit pour tout le monde, sans crédit IA. Pratique pour repérer d\'un coup d\'œil ce qui est sain.'},
      {i:'📥',t:'Tu as un plan de ta diététicienne ? Bouton « Importer un plan » (Plan de repas IA) : prends-le en photo ou importe le PDF, l\'IA range les repas.'},
      {i:'🎯',t:'Calories trop hautes ou trop basses pour toi ? Sous l\'anneau, bouton « ✎ Ajuster mes calories » : tape ton chiffre à la main. Les protéines restent calées sur ton profil, les lipides font 25 % de tes calories, les glucides complètent → équilibre garanti. « Revenir en automatique » à tout moment.'},
      {i:'💪',t:'Objectif « Perte de gras + muscle » (Profil → Objectif) = recomposition : léger déficit + protéines élevées → perdre du gras sans perdre de muscle (muscles toniques, pas « skinny fat »).'},
      /* 📤 AIDE DE L'ONGLET (règle d'or #11) : le bouton EXISTE, l'aide dit ce qu'on peut en
         faire et surtout ce que le fichier CONTIENT — la provenance est ce qui distingue un
         export utile d'une colonne de chiffres sans histoire (R33). */
      {i:'\u{1F4E4}',t:'<b>Exporter ton journal alimentaire</b> : le bouton \u{1F4E4} en haut du journal cr\u00e9e un <b>tableur (CSV)</b> dat\u00e9 du jour, que tu ouvres dans Excel, Numbers ou Google Sheets. Une ligne par aliment : <b>date, repas, quantit\u00e9, calories et macros</b> — et deux colonnes : <b>statut</b> (« fiable », « estimee », « declaree » — écrits ainsi, sans accent —, ou « ancienne » pour une ligne notée avant cette façon de compter) et <b>valeurs inconnues</b> (une valeur inconnue sort en case vide, jamais 0). \u2b50 Il dit aussi <b>d\u2019o\u00f9 vient chaque valeur</b> \u2014 scann\u00e9e au code-barres, tap\u00e9e \u00e0 la main ou estim\u00e9e : sans \u00e7a, un chiffre douteux est impossible \u00e0 v\u00e9rifier six mois plus tard. \u26a0\uFE0F Rien n\u2019est envoy\u00e9 nulle part : le fichier reste sur ton t\u00e9l\u00e9phone, tu choisis quoi en faire.'},
    ],
    female:[
      {i:'🌙',t:'Tes macros s\'adaptent automatiquement : plus de glucides en folliculaire (énergie haute), légère hausse en lutéale.'},
      {i:'🔥',t:'En phase lutéale, ton métabolisme est naturellement plus élevé (+100 à 200 kcal/j). L\'app en tient compte.'},
      {i:'💧',t:'Envies de sucre et rétention d\'eau en fin de cycle sont normales. Adapte tes portions sans culpabilité.'},
    ]
  },
  progress:{
    title:'📈 Progrès',
    tips:[
      /* 📐 EN TÊTE : la carte est neuve, et la première question devant elle est « pourquoi
         des % partout alors que j'ai noté des kg et des cm ? ». L'aide RÉPOND à ça — c'est
         le seul point qui n'est pas devinable en regardant l'écran (R25). */
      {i:'📐',t:'<b>« Sur N jours — X % de poids · Y % de tour de taille »</b> (sous-onglet <b>Corps &amp; santé</b>, sous le graphique). ⭐ <b>Pourquoi des % et pas des kg et des cm ?</b> Parce que −3 kg et −4 cm ne se comparent pas : ce sont deux grandeurs différentes. Chaque mesure est donc affichée en <b>% d\'elle-même</b> — et là, elles tiennent sur la même barre. ⛔ « −8 % » sur la masse grasse veut dire <b>« 8 % de sa propre valeur »</b> (20 % → 18,4 %), <b>jamais</b> « 8 % de ce que tu as perdu était du gras » — ce chiffre-là, personne ne sait le calculer honnêtement. ⭐ La lecture qui compte : si ton <b>tour de taille descend plus vite que ton poids</b>, ce qui part est surtout du gras. Si ton <b>poids ne bouge pas et que ta taille descend</b>, c\'est la recomposition — le pèse-personne est aveugle à ça. Et si ton poids baisse sans que ta taille bouge, la carte te dit <b>qu\'on ne sait pas</b> plutôt que d\'inventer. ⚠️ Il faut <b>2 tours de taille à 14 jours d\'écart au moins</b> : plus rapproché, on mesure l\'imprécision du mètre-ruban, pas ton corps.'},
      /* 📂 SEANCE-DECOTE-N2 (26/12) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est qu'une seule version compte et qu'échanger n'additionne rien. */
      {i:'📂',t:'<b>Versions mises de côté</b> (sous-onglet <b>Séances</b>) : si deux versions différentes ont été enregistrées (deux fenêtres, ou le téléphone et la sauvegarde), <b>une seule compte</b>. L\'autre attend en haut : compare-les, puis <b>Échanger</b> (rien n\'est additionné) ou <b>Supprimer</b>.'},
      /* 📏 EN TÊTE : c'est ce qui change dans cet onglet aujourd'hui, et la première question
         devant l'écran est « pourquoi seulement trois cases ? ». L'aide RÉPOND, la pop-up
         s'est contentée d'annoncer (R25). */
      {i:'📏',t:'<b>Tes mensurations sont gardées dans le temps</b> (carte « Masse grasse », sous-onglet <b>Corps &amp; santé</b>). <b>Cou, taille, hanches</b> sont visibles ; les <b>6 autres</b> — poitrine, épaules, bras, avant-bras, cuisse, mollet — sont sous « <b>Autres mensurations</b> ». ⭐ <b>Une seule mesure suffit</b> pour qu\'elle soit enregistrée : avant, taper le cou <b>sans</b> le tour de taille jetait ta saisie. ⛔ Seuls cou + taille (+ hanches chez la femme) servent au calcul du <b>%</b> ; les autres ne servent qu\'au <b>suivi</b>.'},
      /* 🚶 EN TÊTE de l'aide Progrès : c'est une carte NEUVE, donc la première question est
         « c'est quoi ce truc ? ». La pop-up de ft-v1070 a annoncé que les pas comptent ;
         ici on dit seulement OÙ les voir et comment lire la courbe (R25). */
      {i:'🚶',t:'<b>« Tes pas »</b> (sous-onglet <b>Corps &amp; santé</b>) : tes pas du jour, et dépliée, ta <b>courbe sur 7 ou 30 jours</b>. ⭐ Le <b>trait vert</b> est <b>ton habitude</b> — <b>pas</b> un objectif de 10 000 pas que tu n\'as pas choisi. Les <b>barres vertes</b> sont les journées qui la dépassent : ce sont exactement celles qui s\'ajoutent à ta dépense (onglet Nutrition). ⛔ Sans pas envoyés depuis Santé, la carte <b>ne s\'affiche pas</b>. ⚠️ Des pas ne disent pas <b>ce que</b> tu as fait — seulement que tu as bougé plus que d\'ordinaire.'},
      /* 🛡️ SESSION-INTEGRITY-01 — règle d'or #11, point 3 : l'aide dit OÙ et ce que ça fait (R25). */
      /* 🎯 DEBRIEF-ON-DEMAND-01 — règle d'or #11, point 3 : les DEUX états du bouton, jamais ensemble. */
      {i:'💬',t:'<b>Sous chaque séance de ton historique</b> (onglet <b>Séances</b>), <b>UN bouton</b> : <b>« ✨ Analyser avec Milo »</b> si elle n\'a pas de débrief rangé ici — c\'est toi qui décides, rien ne part sans ce geste ; <b>« 💬 Voir le débrief Milo »</b> si elle a déjà son débrief — il s\'ouvre sans appel à l\'IA, même hors ligne. « Analyse interrompue » veut dire que l\'app s\'est fermée pendant l\'analyse : un tap la relance. Les débriefs d\'avant le 04/10/2026 restent dans tes discussions. À l\'export (📤), tu choisis <b>avec</b> ou <b>sans</b> les débriefs : par défaut, sans.'},
      {i:'📤',t:'<b>Exporter ton historique</b> : le bouton <b>📤 Exporter</b>, à côté de « Historique séances » (onglet <b>Séances</b>). <b>CSV</b> pour un tableur (une ligne par série : date, séance, exercice, kg, reps, RIR, volume) · <b>PDF</b> pour un document lisible, une séance par bloc. ⛔ Seules les séries <b>validées</b> y sont, et <b>aucune donnée de santé</b> (ni poids de corps, ni âge, ni sexe). ⓘ Pour une <b>sauvegarde complète</b> de tes données, c\'est Menu → Exporter mes données.'},
      /* 🗂️ PROGRES-SEANCES-01 (14/10/2026) — règle d'or #11, point 3 : l'aide dit OÙ est passé chaque bloc (R25). */
      {i:'🗂️',t:'<b>Progrès a trois onglets, et Séances passe en premier.</b> <b>Séances</b> : tout ton entraînement — « Ce que ton histoire montre », « Ce que tu travailles, par semaine », et <b>ton historique</b> avec son export. <b>Exercices</b> : la progression d\'<b>un</b> exercice (raccourcis, recherche, graphique, objectif de force). Puis <b>Corps &amp; santé</b>. 🏅 Tes <b>Badges</b> sont dans le <b>Menu</b> ☰ → <b>Ton suivi</b>. ⭐ L\'onglet que tu choisis <b>reste choisi</b> quand tu reviens. Les deux cartes de résumé de Séances sont <b>repliées</b> : un tap sur leur titre les ouvre. « Ce que ton histoire montre » reste comme tu l\'as laissée ; « Ce que tu travailles, par semaine » repart <b>repliée à chaque lancement</b> de l\'app (ouverte, elle le reste tant que tu t\'en sers).'},
      {i:'🗓️',t:'<b>Tout ton historique, plus seulement les 20 dernières séances</b> (onglet <b>Séances</b>) : il est rangé par <b>année</b> puis par <b>mois</b>. L\'année en cours <b>et le mois en cours</b> sont ouverts ; <b>tape un autre mois</b> pour voir ses séances, tape une année passée pour la déplier. ⭐ Depuis l\'Accueil, « <b>Séances ce mois</b> » t\'amène sur le mois en cours, et dans le calendrier « <b>Revoir la séance</b> » t\'amène directement sur la séance de ce jour-là (entourée de bleu) — toutes celles du jour s\'il y en a plusieurs.'},
      {i:'📊',t:'<b>Ce que tu travailles, par semaine</b> (onglet <b>Séances</b>) : tes <b>séries de travail par groupe musculaire</b>, en <b>moyenne par semaine</b>, sur <b>28 jours</b> par défaut ou <b>14 jours</b> au choix (les deux boutons en haut de la carte), échauffements exclus. ⭐ Plusieurs semaines plutôt qu\'une parce qu\'une semaine seule est trop courte — mais le chiffre reste <b>par semaine</b>, donc comparable au repère de ta discipline. ⚠️ Une moyenne noie une semaine creuse : regarde le <b>nombre de séances</b> affiché à côté. ⚠️ Volontairement <b>sans objectif affiché</b> — en milieu de semaine, un chiffre « en dessous de la cible » ne veut rien dire. Les séries comptent pour le <b>muscle principal</b> de l\'exercice (un développé couché = pectoraux, pas triceps). Si l\'app ne connaît pas un exercice, ses séries sont <b>signalées à part</b> plutôt que perdues. ⓘ <b>Milo</b>, lui, regarde toujours les <b>14 derniers jours</b> : ses chiffres peuvent donc différer de ceux de la carte réglée sur 28.'},
      {i:'🔭',t:'<b>Ce que ton histoire montre</b> (onglet <b>Séances</b>) : des <b>constantes</b> tirées de tout ton historique — rythme réel, exercice le plus fidèle, région dominante. Ce sont des <b>faits</b>, pas des conseils : à toi d\'en tirer ce que tu veux. Il faut au moins <b>8 séances sur 21 jours</b> — en dessous, elle le dit.'},
      {i:'💪',t:'Le graphique affiche ton 1RM estimé (Brzycki) par exercice — sans avoir besoin de tester à l\'échec. Les boutons 3 mois / 6 mois / 1 an / Tout choisissent la période. Et tape un point de la courbe : tu vois la date + la charge, puis « Voir cette séance » t\'ouvre directement le détail de ce jour-là.'},
      {i:'🎯',t:'« Objectif de force » (sous le graphe d\'un exercice) : fixe le 1RM que tu vises (ex. Squat → 130 kg). Une barre de progression te montre où tu en es (« 87 % · encore 17 kg ») et une ligne verte repère apparaît sur ton graphe. C\'est TON objectif, tu le changes ou le retires quand tu veux (laisse vide + ✓).'},
      {i:'⚖️',t:'Log ton poids régulièrement (idéalement le matin à jeun) pour une courbe fiable. Tap sur une entrée pour la corriger — et dans la fenêtre de pesée, les flèches ‹ › (ou un glissement gauche/droite) passent d\'une pesée à l\'autre sans rouvrir le graphique.'},
      {i:'🏅',t:'19 badges en 4 catégories : évolution, performance, streak, spécial. Ils sont dans le <b>Menu</b> ☰ → <b>Ton suivi</b> → <b>Badges</b> : ceux que tu as débloqués et ce qu\'il te reste pour les autres.'},
      {i:'📋',t:'Tap sur une séance passée dans l\'historique pour voir et modifier les kg/reps de chaque série. Sur chaque exercice de cette séance, l\'icône 📊 t\'ouvre sa progression (ton poids sur les dernières séances). Sur chaque carte, le MUSCLE travaillé (ou le nom de la séance) est en gros titre.'},
      {i:'🔎',t:'Filtre ton historique : dans l\'onglet <b>Séances</b>, sous « Historique séances », ouvre <b>« Filtrer les séances »</b> et coche <b>un ou plusieurs</b> groupes musculaires (« Pectoraux », « Triceps »…) : tu vois les séances qui travaillent l\'un <b>ou</b> l\'autre, chacune une seule fois. Tape « <b>Tous</b> » (ou décoche le dernier) pour tout réafficher. La liste reste juste en dessous, et le filtre repart sur « Tous » à chaque lancement.'},
      {i:'📉',t:'Un plateau sur plusieurs semaines est normal — le progrès n\'est jamais linéaire. Varie les charges et les volumes.'},
      /* ⛔ POURQUOI CETTE ENTREE EXISTE (ft-v1044) : en recomposition, une balance qui ne bouge
         presque pas est le resultat ATTENDU — mais ca se lit spontanement comme « il ne se passe
         rien », et c'est le meilleur moyen d'abandonner un objectif qui marche. La carte le dit
         sur le moment ; celle-ci l'explique quand on vient chercher pourquoi (R25). */
      {i:'✨',t:'<b>Objectif « Perte de gras + muscle » : ta balance ne doit presque pas bouger, et c\'est normal.</b> En recomposition, le gras qui part et le muscle qui vient <b>s\'annulent sur le pèse-personne</b> — l\'évolution attendue est <b>stable à légèrement négative (0 à −0,3 kg par semaine)</b>. Ce chiffre vient du léger déficit que l\'app applique elle-même (−250 kcal/jour), pas d\'un objectif imposé. ⚠️ <b>Une balance immobile n\'est donc pas un échec ici</b> : ce qui te dira si ça marche, ce sont tes <b>charges</b> (l\'onglet Progrès), tes <b>mensurations</b> et tes <b>photos</b> — pas le seul chiffre du matin.'},
      {i:'🧪',t:'Bilan corporel (balance pro) : sous ta courbe de poids, section « Bilan corporel ». Tu passes sur une balance à impédance ? Enregistre tes chiffres (graisse viscérale, muscle, métabolisme, détail par segment…) par 📷 photo, ✏️ à la main ou 📋 code. Le bilan sert aussi de pesée du jour (poids + masse grasse), tu suis l\'évolution, et Milo s\'en sert.'},
      /* 📤 AIDE DE L'ONGLET (règle d'or #11), et elle nomme l'onglet par son NOUVEAU nom :
         « Poids » est devenu « Corps & santé » en ft-v1096 — une aide qui garde l'ancien nom
         envoie chercher un onglet qui n'existe plus (R2, la famille des textes périmés). */
      {i:'\u{1F4E4}',t:'<b>Exporter tes pes\u00e9es</b> : dans <b>Progr\u00e8s \u2192 Corps &amp; sant\u00e9</b>, le bouton \u{1F4E4} au-dessus de tes pes\u00e9es cr\u00e9e un <b>tableur (CSV)</b> dat\u00e9 du jour \u2014 une ligne par pes\u00e9e, avec <b>la date, le poids et ton taux de masse grasse</b> quand tu l\'as not\u00e9. \u2b50 Utile pour garder ton historique ailleurs, le montrer \u00e0 un coach ou tracer ta propre courbe. \u26a0\uFE0F Le fichier reste sur ton t\u00e9l\u00e9phone : rien n\'est envoy\u00e9.'},
    ],
    female:[
      {i:'⚖️',t:'Variations de poids ±1 à 3 kg en cours de cycle = rétention d\'eau, pas de la graisse. Compare la même phase entre cycles.'},
      {i:'📊',t:'Pour comparer tes performances objectivement, rapproche les séances de la même phase de cycle entre elles.'},
    ]
  },
  log:{
    title:'⚡ Séance',
    tips:[
      /* ⏭️ S2 (ft-v1269, 24/11/2026) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est que le passage au mouvement suivant a lieu AVANT le repos, que les échauffements non faits ne le retardent pas,
         et comment revenir ajouter une série. */
      {i:'⏭️',t:'<b>Passage automatique</b> : quand tu valides la <b>dernière série de travail</b> d\'un exercice, l\'écran ouvre le suivant <b>avant</b> que le repos démarre ; le repos dit de quel exercice il est. Un échauffement non fait ne bloque rien. En <b>superset</b>, l\'alternance suit ce qu\'il reste à faire, puis tu sors vers le mouvement suivant. Une série en plus ? <b>＋ Série sur…</b> (pendant le repos) te ramène sur l\'exercice terminé. La séance, elle, ne se termine <b>jamais</b> toute seule.'},
      /* 🔁 E21 (ft-v1277, 06/12/2026) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est qu'une charge que le programme n'écrit pas SE REMPLIT avec la dernière fois (et jamais par-dessus une valeur écrite ou retouchée), que la ligne « Charges : … » dit d'où elle vient,
         que « Remplacer » un programme garde l'historique, et ce que fait l'import d'une charge « par haltère ». L'ancienne phrase « rien n'est copié d'un autre programme » (SÉANCE V4, 22/11) est RETIRÉE : vraie avant E21, fausse après (R23). */
      {i:'🔁',t:'<b>Charges reprises</b> : une charge que ton programme n\'écrit pas se remplit avec <b>ta dernière fois</b> ; la petite ligne <b>« Charges : … »</b> sous l\'exercice dit d\'où elle vient. <b>Rien n\'est écrit par-dessus</b> une valeur déjà là (celle du programme, de ta dernière séance de ce jour ou ta retouche). <b>Remplacer</b> un programme garde le lien avec ton historique. À l\'import, sur un exercice à <b>deux haltères</b>, « <b>24 kg par haltère</b> » devient le total et se voit (« 48 kg (écrit : 24 kg) ») ; un nombre seul sur un tel exercice te pose la question — sans réponse, la charge reste « non renseignée ».'},
      {i:'↕️',t:'<b>Éditeur de programme</b> : <b>↑ ↓</b> sous un exercice change son <b>ordre</b> ; un exercice seul <b>saute</b> un superset entier, un exercice <b>dans</b> un superset ne bouge que <b>dans</b> son superset (pour l\'en sortir, défais d\'abord le superset avec ⚡). <b>⇄ Remplacer</b> garde la <b>place</b>, le superset, le nombre de séries, leurs répétitions et leurs repos ; les <b>charges</b>, tes retouches et ses commentaires ne passent <b>pas</b> à l\'autre exercice. Rien n\'est écrit avant « Enregistrer ». Toucher une charge, des répétitions ou un repos <b>sélectionne</b> la valeur : tu tapes la nouvelle. Une charge écrite par Milo est marquée <b>« prescrit par Milo »</b> sous l\'exercice.'},
      /* 🧮 SÉANCE V4 (22/11/2026) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est qu'une charge laissée vide n'est PAS un zéro (E21, ft-v1277 : elle se remplit d'abord avec la dernière fois — voir l'astuce juste au-dessus),
         que « Précédent » compare, et que « Supprimer une série… » retire exactement la ligne choisie (palier de dropset compris, sauf le dernier). */
      {i:'🧮',t:'<b>Charge vide</b> : si l\'app n\'a rien à te proposer, une charge reste « non renseignée » — jamais un zéro. <b>Précédent</b> montre la dernière fois pour comparer. <b>⋯ → Supprimer une série…</b> retire la ligne choisie, un palier de dropset compris (le dernier palier reste : <b>⚙️ Modifier paliers</b>).'},
      /* 🚶 Mission « Autre activité » (05/11/2026) — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est que la marche n'est PAS une séance (aucune série, aucun
         volume, pas de badge) et que les calories de la montre REMPLACENT l'estimation au lieu de s'y ajouter. */
      {i:'🚶',t:'<b>Autre activité</b> (juste sous « Programme ») : marche, randonnée, vélo, course… <b>sans série ni volume</b>. L\'app <b>estime</b> les calories ; tape celles de ta <b>montre</b> et elles <b>remplacent</b> l\'estimation — jamais additionnées (estimé 300, montre 255 → <b>255</b>). Tu la retrouves dans le calendrier de l\'Accueil et dans <b>Progrès → Séances</b>, où tu peux la <b>modifier</b> ou la <b>supprimer</b>.'},
      /* 🏋️ UX SÉANCE (16/10/2026, cadrage validé par Michel) — règle d'or #11, point 3 : l'écran a changé de FORME.
         Ce qu'on ne devine pas : où sont passés Pause / Vider / Changer et les préréglages de repos, et ce que compte
         « N / M séries » (les séries de TRAVAIL, décision ①). */
      /* 📋 D-093 — règle d'or #11, point 3 : ce qu'on ne devine pas, c'est que l'en-tête « Précédent » se touche (la case,
         elle, ouvre la note de la série) — et qu'il n'y a aucun verdict dans la comparaison. */
      {i:'📋',t:'<b>Comparer tes 4 dernières séances</b> : touche <b>« Précédent ▾ »</b>, en haut de la colonne (ou <b>⋯ → 4 dernières séances</b>). Tes séries de <b>travail</b> s\'alignent par rang, de la plus ancienne séance à la plus récente, avec la réserve, les échecs (X) et tes notes ; « — » = pas de série à ce rang, rien n\'est répété. Les échauffements sont à part. Après un déplacement ou une suppression de série, le rapprochement se fait par <b>série</b> (son identité), plus par position. ⛔ Aucun verdict : tu lis, tu décides. La <b>case</b> « Précédent » d\'une série ouvre toujours sa note ; la colonne ne montre plus que les séries <b>vraiment faites</b> la dernière fois.'},
      {i:'🏋️',t:'<b>L\'écran Séance a deux états</b> (depuis le 16/10/2026). <b>Avant</b> : « Séance libre » (tu ajoutes tes exercices un à un) ou « Programme ». <b>Pendant</b> : l\'en-tête « Séance en cours » remplace la barre du haut — chrono, <b>séries de travail faites / prévues</b> (les échauffements ne comptent pas), le bouton <b>⋯</b> (pause, date, <b>repos par défaut</b>, tout dérouler, grouper, programmes, importer un historique, aide, vider, abandonner) et <b>« Terminer »</b>. S\'il reste des séries de travail, « Terminer » te le dit avant d\'enregistrer — « Continuer la séance » ne change rien. Le repos s\'affiche <b>en bas</b> ; touche le temps (✎) pour <b>régler</b> : 30 s · 45 s · 1:00 · 1:30 · 2:00 ou une durée exacte. Une carte repliée ne porte plus de boutons : <b>« Monter » / « Descendre »</b> sont dans le ⋯ de l\'exercice.'},
      /* 📷 ft-v1155 — CE QU'ON NE DEVINE PAS, et Michel en est la preuve : il a cherché comment
         charger SON programme et n'a pas trouvé l'import. « Si moi je ne le vois pas, les
         utilisateurs ne vont pas le voir non plus. » ⛔ L'aide dit la LIMITE en même temps que la
         porte : un programme créé à la main ne peut pas avoir plusieurs jours. */
      /* \u26a0\ufe0f ft-v1166 \u2014 CE QU'ON NE DEVINE PAS : jusqu'ici, un exercice que l'app ne
         connaissait pas \u00e9tait CR\u00c9\u00c9 en silence, et il ressemblait \u00e0 l'\u00e9cran exactement \u00e0 un
         exercice reconnu. Michel l'a d\u00e9couvert \u00e0 la salle, devant un exercice sans figurine et
         sans historique. On dit donc AUSSI ce que \u00e7a co\u00fbte, sinon le bouton n'a pas d'enjeu. */
      /* \ud83c\udfc3 ft-v1168 \u2014 CE QU'ON NE DEVINE PAS : le trou existait depuis toujours (un jour de
         programme n'avait pas de bloc cardio), et Michel l'a vu \u00e0 la salle sur \u00ab Cardio l\u00e9ger \u00bb
         affich\u00e9 avec une figurine de JAMBES. L'aide dit AUSSI les deux limites, qui se devinent
         encore moins que la fonctionnalit\u00e9 elle-m\u00eame. */
      {i:'\ud83c\udfc3',t:'<b>Le cardio d\'un programme va dans le bloc Cardio</b>, plus dans la liste des exercices. Une ligne du genre \u00ab Cardio l\u00e9ger \u2014 8 minutes \u00bb n\'est pas un exercice : elle n\'a ni charge ni figurine, et elle faussait ton tonnage. \u2b50 \u00c7a marche AUSSI sur les programmes d\u00e9j\u00e0 import\u00e9s, au moment de les charger \u2014 rien \u00e0 r\u00e9importer. \u26d4 Deux limites : un cardio au MILIEU de la s\u00e9ance reste un exercice, et un exercice qui porte une CHARGE n\'est jamais d\u00e9plac\u00e9, m\u00eame si sa note parle de minutes.'},
      {i:'\u26a0\ufe0f',t:'L\'aper\u00e7u d\'import <b>marque en orange</b> les exercices qu\'il ne conna\u00eet pas et qui vont \u00eatre <b>cr\u00e9\u00e9s</b>. Un exercice cr\u00e9\u00e9 n\'a <b>ni photo, ni figurine, ni historique</b> \u2014 le bouton <b>\u00ab \ud83d\udd17 Rattacher \u00bb</b> le relie \u00e0 celui de ton catalogue et tout revient. <i>Exemple : \u00ab Presse 45 degr\u00e9s \u00bb \u2192 <b>Press Jambes 45\u00b0</b>.</i>'},
      {i:'📷',t:'<b>Un programme sur papier ou en PDF ?</b> Tape <b>Programme</b> → <b>« 📷 Importer un programme »</b> : l\'IA lit ta photo ou ton PDF et <b>garde tes jours</b> (Push, Pull, Legs…). ⚠️ C\'est <b>la seule façon</b> d\'avoir un programme à plusieurs jours — celui qu\'on crée à la main est forcément une séance unique. ⭐ <b>Ce que montre l\'aperçu</b> : un échauffement écrit sur sa propre ligne (« Développé couché - échauffement ») est rangé <b>avec son exercice</b>, en séries <b>É</b> puis <b>N</b>, au lieu de deux cartes. Les charges et répétitions lues par l\'IA sont gardées <b>telles quelles</b> ; ce qu\'elle ne trouve pas reste « <b>Non renseigné</b> » — l\'app n\'invente jamais un chiffre. « <b>Voir / corriger</b> » ouvre les séries : relis-les avant d\'enregistrer. ⛔ <b>Plus de 8 pages ?</b> L\'import est <b>refusé</b> (avant, la fin était ignorée sans un mot) : coupe ton PDF en deux. Et <b>« 🔄 Remplacer »</b> un programme demande d\'abord de confirmer, en nommant celui qui sera remplacé ; <b>« ➕ Nouveau »</b> n\'en remplace jamais un.'},
      /* 🛡️ ft-v1153 — CE QU'ON NE DEVINE PAS : ces avertissements existaient DEPUIS UN MOIS,
         mais seulement sur les séances proposées par Milo. Quelqu'un qui travaille au programme
         ne les avait jamais vus — et n'avait aucune raison de savoir qu'ils existaient.
         ⛔ L'aide dit aussi la LIMITE, parce qu'elle se devine encore moins : on prévient, on ne
         corrige pas, et le cardio d'un programme reste là où la personne l'a écrit (R29). */
      {i:'🛡️',t:'<b>Tes programmes sont vérifiés, eux aussi</b> (depuis le 07/09/2026). Quand tu charges un jour de programme, l\'app regarde la même chose que sur une séance proposée par Milo et <b>colle un avertissement sur l\'exercice concerné</b> : 🛡️ il sollicite une <b>zone que tu protèges</b> · ⚡ la <b>charge est élevée</b> pour ton niveau du moment · 🔁 l\'exercice est <b>en double</b> · 🚫 tu l\'avais <b>écarté</b> · 🦴 deux mouvements chargent <b>le bas du dos</b> dans la même séance · 📍 l\'app n\'a <b>aucun repère</b> sur cet exercice. ⭐ <b>Pourquoi ça compte surtout ici</b> : un programme se répète pendant des semaines — une alerte blessure y vaut plus que sur une séance isolée. ⛔ <b>On prévient, on ne change RIEN</b> : tes charges, ton ordre et ton cardio restent exactement comme tu les as écrits. C\'est toi qui décides.'},
      /* 🏃 ft-v1118 — CE QU'ON NE DEVINE PAS, ET QUI A COÛTÉ UNE SÉANCE : deux boutons portaient
         presque les mêmes mots et un seul enregistrait. Les libellés sont corrigés ; l'aide dit
         la règle générale (le bouton du bas est TOUJOURS celui qui enregistre) et la deuxième
         chose qu'on ne devine pas — qu'un cardio seul est une vraie séance. */
      /* ↪️ 20/12/2026 (proposition A, R30) : « ✓ C'est noté » et la rangée « Cardio » du bas n'existent plus — le texte d'avant (« deux boutons, un seul enregistre ») décrivait un écran disparu. */
      {i:'🏃',t:'<b>Le cardio, d\'un geste.</b> Une séance <b>100 % cardio</b> : touche la tuile <b>« Cardio »</b> de l\'écran Séance, choisis l\'activité, tape la durée, puis <b>« 🏁 Enregistrer le cardio »</b> — c\'est le <b>seul bouton</b>, et il enregistre pour de vrai. Pendant une séance de musculation, <b>« ＋ Cardio avant »</b> et <b>« ＋ Cardio après »</b> restent <b>collés en haut</b> de l\'écran, même quand tu défiles : touche-en un, remplis, <b>« Valider »</b> — le cardio est rangé dans ta séance, que <b>« Terminer »</b> inscrit ensuite dans ton historique. ⭐ <b>Un cardio seul est une vraie séance</b> : il a sa durée, ses calories, il apparaît dans ton calendrier et Milo le voit. 💡 <b>« Autre activité »</b> (marche, randonnée…) reste à part : elle ne compte pas comme une séance. Tant qu\'une séance n\'est pas enregistrée, l\'Accueil te le rappelle avec <b>« ↩ Reprendre la séance »</b>. 📈 Dans ton historique (onglet Progrès) elle s\'appelle <b>« 🏃 Cardio »</b> et dit ce que c\'était — « Tapis 45 min (Modéré) ».'},
      /* D-093 (19/10/2026) — « échec = 0 en réserve, la même chose que le tag X » contredisait ft-v1154 depuis le 06/09 :
         l'échec est le tag X, un cran AU-DELÀ de RIR 0. Le sélecteur a maintenant les deux réponses. */
      {i:'💪',t:'<b>RIR — répétitions en réserve</b> : après une série de travail, le repos (en bas de l\'écran) demande « il t\'en restait combien ? » — <b>Échec · 0 · 1 · 2 · 3 · 4+</b>. Un tap, c\'est tout, et c\'est facultatif. <b>0</b> = ta dernière répétition est passée, une de plus n\'aurait pas tenu ; <b>Échec</b> = une répétition tentée n\'est pas passée : la série passe en <b>X</b> (la même chose que la pastille). Tes anciens « échec » (avant le 19/10) s\'affichent « 0 ou échec » : l\'app ne devine pas lequel c\'était. Tu le relis la fois d\'après dans « précédent » (<i>8×80·2r</i>), et Milo s\'en sert pour vérifier le cadre de ta discipline. Une série non notée n\'est <b>pas</b> comptée comme un échec. 🎚️ <b>Tu préfères le RPE ?</b> Profil → <b>Échelle d\'effort</b> : la question, la colonne « précédent » (<i>8×80·@8</i>) et Milo passent en RPE. C\'est la <b>même mesure</b> (<i>RPE = 10 − RIR</i>) — rien n\'est perdu, et tu peux revenir.'},
      {i:'🎽',t:'<b>Le repos exigé suit ta discipline</b> : l\'avertissement « repos trop court pour du lourd » ne dit plus la même chose à tout le monde. Il lit le <b>cadre de ta discipline</b> — celui que tu vois dans Profil — et le conseil cite <b>sa</b> plage (<i>3 à 5 min</i> en force athlétique). ⚠️ Il ne se relâche jamais en dessous du repère d\'origine : il resserre seulement là où ton cadre est plus exigeant.'},
      {i:'📍',t:'<b>Charge sans repère</b> : si Milo propose un poids sur un exercice que tu n\'as <b>jamais noté dans l\'app</b>, un 📍 le signale sous l\'exercice. C\'est un <b>point de départ</b>, pas une mesure — il n\'a rien dans ton historique sur lequel se caler — <b>même si tu le pratiques depuis des années ailleurs</b>. Dès ta première série notée, le message disparaît et le contrôle d\'intensité (⚡) prend le relais.'},
      {i:'🔤',t:'Tags de série : É = Échauffement (exclu du volume et des PRs) · N = Normal, par défaut · X = Échec musculaire. Chaque série porte sa <b>pastille</b> N, É ou X (colonne « Type ») : touche-la pour changer, le nom complet s\'affiche en toast. Le 1RM estimé a sa propre colonne.'},
      {i:'⏱️',t:'Timer adaptatif : É = 45s <b>si le palier suivant est léger</b>, <b>90s</b> à partir de 75 % de ta charge de travail, <b>2 min</b> à partir de 85 % (la barre affiche alors « palier lourd ») — jamais plus que ton repos de travail · N = <b>ton repos par défaut</b> (2:10 à l\'installation ; il se règle pendant la séance dans <b>⋯ → « Repos par défaut »</b>, ou dans Profil — c\'est le même réglage) · X = 4min. Boutons −15s/+15s ; les presets 30 s/45 s/1:00/1:30/2:00 sont dans « Régler » (touche le temps ✎). <b>C\'est un MAXIMUM, pas un temps à attendre</b> : tu peux repartir avant, c\'est permis. Le chrono ne s\'arrête plus à zéro — il continue en +0:12, +0:45… avec « au-delà de ton repos max ». Ce n\'est pas un reproche, c\'est une information ; 15 min après la fin, il s\'arrête seul. <b>L\'app se ferme pendant un repos ?</b> Il t\'attend : en la rouvrant, tu le retrouves à l\'heure réelle, jamais remis à zéro.'},
      {i:'⚡',t:'Super-séries : ⋯ → « Grouper des exercices » dès 2 exercices → sélectionne-les → "Lier en supersérie". Enchaînement automatique sans repos. Sur la carte ouverte d\'un exercice : 📉 Drop (série dégressive) et 📈 +% (pyramide montante) — tu choisis le nombre de paliers et le pourcentage.'},
      {i:'🔁',t:'« maxi » : dans l\'éditeur de programme, touche le bouton « max » à côté des reps d\'une série pour viser le maximum de répétitions (au lieu d\'un chiffre exact). En séance, la case affiche « max » et tu notes ce que tu as vraiment fait.'},
      {i:'✋',t:'Superset au doigt : sur un exercice pas encore en superset, attrape la petite poignée (6 points, à côté du ⋯) et glisse-le sur un autre exercice → le superset se crée tout seul. Plus rapide que « Grouper des exercices » (menu ⋯). Pour défaire : "↩ Retirer". Marche aussi dans l\'éditeur de programme (✏️) : glisse une carte exercice sur une autre.'},
      /* 🎯 DEBRIEF-ON-DEMAND-01 — règle d'or #11, point 3 (Séance) : la fin de séance a changé. */
      {i:'✨',t:'<b>Fin de séance</b> : tes chiffres (volume, records, ce que tu as travaillé) s\'affichent <b>tout de suite</b>, sans réseau. L\'avis de Milo, lui, se <b>demande</b> : <b>« ✨ Analyser cette séance avec Milo »</b>. Sans ce geste, aucun appel à l\'IA. Pas de réseau, Milo indisponible ou réponse trop longue (plus d\'une minute et demie) ? <b>Ta séance, elle, est bien enregistrée</b> — c\'est l\'avis qui manque, et <b>Réessayer</b> reste là ; tu peux aussi le faire plus tard depuis Progrès. Si le <b>réseau est trop lent</b> à l\'enregistrement, la séance est gardée sur ton téléphone et repartira toute seule.'},
      /* 🧹 D-173 (CE lot M) — règle d'or #11 : l'aide dit la porte et la LIMITE (les paliers d'un dropset). */
      {i:'🧹',t:'<b>Supprimer une série précise</b> : ⋯ de l\'exercice → <b>« Supprimer une série… »</b> → touche la ligne voulue (« − » en appui maintenu retire toujours la dernière). Une série déjà validée demande confirmation. Dans un <b>dropset ou une pyramide</b>, chaque <b>palier</b> se supprime comme une série (confirmation s\'il est déjà validé) et le réglage « paliers » suit tout seul. ⛔ Le <b>dernier palier</b> reste (🔒) : sans lui le dropset n\'aurait plus de sens — <b>⚙️ Modifier paliers</b> ou <b>✕ Retirer dropset</b> règlent la structure. La dernière série restante ne se supprime pas : on supprime l\'exercice.'},
      /* 🛡️ SESSION-INTEGRITY-01 — règle d'or #11, point 3 (Séance) : le comportement du remplacement a changé. */
      {i:'🔄',t:'<b>Remplacer un exercice</b> (⋯ → Remplacer) change d\'<b>exercice</b> : le nouveau arrive avec <b>ses propres</b> charges (celles de ta dernière fois), jamais celles de l\'ancien. Et les séries que tu as <b>déjà cochées</b> restent à l\'exercice que tu as réellement fait : seul le reste passe au nouveau. Tu t\'étais juste trompé de nom après coup ? Corrige-le dans Progrès → la séance → 🔄.'},
      {i:'🔀',t:'Exercices « un côté à la fois » : 48 exercices portent une pastille <b>🔀 par bras</b> ou <b>par jambe</b> (rowing haltère, curl haltères, fentes, squat bulgare…). <b>Tu notes le poids qui BOUGE</b> : un seul haltère monte → note son poids à lui (28), pas le double ; les deux bougent → note le total. Tu saisis toujours <b>3 séries, pas 6</b> — l\'app sait qu\'elles se refont de l\'autre côté et double ton tonnage. Ton record reste calculé sur la charge d\'un côté. Tape la pastille pour le détail.'},
      {i:'📊',t:'⋯ d\'un exercice → « 📊 Statistiques » : graphique du poids max sur les 5 dernières séances.'},
      {i:'🏋️',t:'Le 1RM estimé (Brzycki) s\'affiche en temps réel dans sa colonne « 1RM » — utilise-le pour calibrer tes charges. L\'aide sur les types : ⋯ d\'un exercice → « ℹ️ Types de série ».'},
      {i:'⭐',t:'Recherche d\'exercices : quand tu cherches un exercice à ajouter, tes FAVORIS (ceux que tu utilises le plus souvent) remontent automatiquement en haut de la liste, avec une petite ★. Plus besoin de scroller pour retrouver tes mouvements habituels.'},
      {i:'🌱',t:'Débutant ? Dans 📋 Mes Programmes, bouton vert « Créer mon parcours débutant » : 2 questions (2 ou 3 séances/sem, style Full Body ou Split) et hop, un programme sur mesure sur machines (sécurité), adapté à ton profil. Étape 1 gratuite sur 3 semaines. +2,5 kg le haut du corps, +5 kg les jambes quand tes séries passent. Les mouvements techniques (squat, couché, soulevé) se débloquent ensuite. Pense au cardio léger en fin de séance.'},
      {i:'📄',t:'Exporter en PDF : dans 📋 Mes Programmes, le bouton 📄 PDF génère un vrai fichier PDF du programme (exercices, séries × reps, colonne « Poids » vide à remplir à la salle). Sur iPhone, le menu Partager s\'ouvre (Enregistrer dans Fichiers, envoyer par message…) ; sur ordi ça se télécharge. Marche même hors-ligne.'},
      /* UX SÉANCE (16/10/2026) — « Pause », « Vider » et « ✕ » ont quitté le haut de la séance pour le menu ⋯ : ces deux
         astuces désignaient des boutons qui n'existent plus (la leçon de ft-v1012 / ft-v1026). */
      {i:'⏸️',t:'<b>⋯ → « Mettre en pause »</b> : fige le chrono de durée si tu dois t\'interrompre (appel, pause…). Le temps en pause n\'est pas compté dans la durée de la séance. Touche <b>▶</b> en haut (ou « Reprendre la séance » dans ⋯) pour relancer.'},
      {i:'🗑️',t:'<b>⋯ → « Vider la séance »</b> : retire tous les exercices d\'un coup si tu as chargé le mauvais programme. La séance reste ouverte et ton historique n\'est pas touché. (« Abandonner la séance », juste en dessous, l\'annule complètement.)'},
      {i:'📷',t:'Photo sur n\'importe quel exercice : tape le ⋯ sur un exercice (perso OU de la bibliothèque) → "Ajouter/Changer la photo". Pratique pour coller la photo de TA machine sur un exercice existant. Dans la liste de choix, tape la petite photo à gauche pour la voir en grand (ça n\'ajoute pas l\'exercice). Ta photo reste privée à ton compte. Un exercice qui n\'a <b>ni photo ni animation</b> le dit : « <b>Aucune illustration disponible</b> » (plus d\'image de muscle devinée à sa place) — c\'est là que ta photo est la plus utile.'},
      {i:'✏️',t:'Modifier un exercice perso : tape le ⋯ sur l\'exercice → "Modifier l\'exercice" (ou le ✎ dans la liste). Tu peux changer le nom, le groupe et les muscles — sans perdre ton historique ni tes records. Ne marche que sur TES exercices perso (les autres restent intacts).'},
      {i:'⚖️',t:'<b>Quel poids noter ?</b> Pour une <b>barre</b>, note la charge <b>totale</b>, barre comprise (barre de 20 kg + 60 kg de disques = <b>80</b>). Pour une <b>machine</b> (presse, poulie…), note simplement <b>ce que tu charges</b> : le poids du chariot varie d\'une machine à l\'autre et ne se compte pas. L\'important est de faire <b>toujours pareil</b> — c\'est ce qui rend tes progrès comparables dans le temps.'},
      {i:'⏱️',t:'<b>Ton repos est retenu par exercice.</b> Quand tu règles le chronomètre pendant une séance (les boutons −/+ ou en tapant la durée), l\'app <b>garde ta valeur pour CET exercice</b> et la réapplique les fois suivantes. Tu peux donc avoir 4 min sur le squat et 60 s sur les élévations, sans y penser. <b>Milo aussi le sait</b> : il reprend tes réglages dans les séances qu\'il te propose, et il en tient compte pour te dire si ta séance rentre dans ton temps.'},
      {i:'⚡',t:'<b>Les supersets de Milo.</b> Si tu demandes une séance à Milo et qu\'elle ne rentre pas dans ton temps, il peut <b>grouper deux accessoires</b> (curl + triceps, élévations + face pull) : ils arrivent liés dans ta séance, tu les enchaînes sans repos entre les deux et tu ne te reposes qu\'à la fin du bloc. Ça te rend ~1 minute par série groupée. ⚠️ <b>Jamais sur le squat, le soulevé ou les développés</b> — l\'app refuse : sur une barre lourde, la fatigue du premier exercice te fait perdre des kilos et de la technique. Le superset fait gagner du <b>temps</b>, pas du muscle.'},
      {i:'🏃',t:'Le <b>cardio</b> se note en deux temps : 🔥 <b>avant</b> la séance (l\'échauffement) et 🧊 <b>après</b> (le cardio de fin). Tu peux remplir l\'un, l\'autre, ou les deux — leurs calories s\'additionnent, et la barre « ＋ Cardio avant / après » collée en haut de la séance te montre lequel est rempli. Un cardio seul, sans exercice, s\'enregistre avec la tuile « Cardio » de l\'écran Séance (il est noté « après »). Tu peux aussi les corriger après coup depuis le détail d\'une séance passée.'},
      {i:'🔥',t:'<b>Comment les calories de la séance sont comptées.</b> Sans rien noter, l\'app ajoute une <b>estimation</b> de 10 min d\'échauffement et de retour au calme — parce que tout le monde en fait un peu, même sans le chronométrer. Dès que tu <b>notes un cardio</b> pour un de ces deux moments, c\'est ta <b>mesure</b> qui compte et l\'estimation de ce moment-là s\'efface : tes minutes ne sont jamais facturées deux fois. Tu notes les deux ? Il ne reste plus aucune estimation. ⚠️ Le reste du calcul (la partie musculation) est encore approximatif, et on y travaille — il vaut mieux le savoir que de croire à un chiffre à la calorie près.'},
      {i:'🎨',t:'La liste des exercices est <b>rangée par matériel</b> : 🏋️ Barre · 💪 Poids libre · ⚙️ Guidé (machines et poulies) · 🤸 Poids du corps · 🎗️ Élastique · 🪢 TRX / Sangles · 🏃 Cardio · 🔀 Polyvalent (ceux qui se font de plusieurs façons, comme les fentes). Tu t\'entraînes <b>à la maison</b> ? Cherche « élastique » ou « TRX » et tout sort d\'un coup. Le rangement se lit dans le nom de l\'exercice — c\'est pour ça que le matériel y est écrit.'},
      {i:'🇫🇷',t:'<b>Les deux noms.</b> Une salle parle moitié français moitié anglais — on dit « rowing » mais « développé couché », « curl » mais « élévations latérales ». Les exercices les plus répandus portent donc <b>les deux</b> : le nom courant, puis l\'autre langue entre parenthèses — « Rowing Barre <b>(Tirage Horizontal)</b> », « Tirage Poulie Haute <b>(Lat Pulldown)</b> », « Pompes <b>(Push-up)</b> ». Tu cherches dans la langue que tu veux, tu tombes dessus. Si un exercice que tu utilises a été renommé, <b>tes records et tes séances passées suivent tout seuls</b> — tu ne perds rien.'},
      {i:'🔍',t:'Tu peux chercher un exercice par son <b>nom</b> (« rowing »), par son nom <b>anglais</b> (« bench press »), par <b>matériel</b> (« élastique », « TRX »)… et aussi par <b>famille de mouvement</b> : tape « <b>tirage horizontal</b> » et tu obtiens tous les rowings, « <b>poussée verticale</b> » tous les développés épaules, « <b>charnière de hanche</b> » les soulevés de terre et hip thrusts. Pratique quand tu sais quel MOUVEMENT tu veux faire sans avoir un exercice précis en tête. Les familles : squat · fente · charnière de hanche · poussée horizontale · poussée verticale · tirage horizontal · tirage vertical · gainage.'},
      {i:'💬',t:'Modifier un programme enregistré : dans 📋 Mes Programmes, le bouton ✏️ ouvre l\'éditeur — reps, TEMPS DE REPOS (colonne « Repos », série par série) et le champ 💬 Commentaire de chaque exercice (consigne, réglage machine, prise…). Le commentaire s\'affiche sous l\'exercice à chaque séance. En séance, le champ 💬 sous un exercice reste une note du JOUR (elle part dans l\'historique, pas dans le programme).'},
      /* 🚪 AIDE DE L'ONGLET (règle d'or #11) : une QUESTION NEUVE apparaît dans un geste
         familier — charger un programme. Elle ne se voit que dans le cas où elle protège, donc
         l'aide dit *quand* elle apparaît et *pourquoi*. ⛔ Pas de point rouge et pas de pop-up :
         il n'y a rien à découvrir ni rien à faire, c'est une porte qu'on ferme (R25). */
      {i:'\u{1F6AA}',t:'<b>Charger un programme ne peut plus effacer ta s\u00e9ance en cours.</b> Si tu as d\u00e9j\u00e0 <b>coch\u00e9 des s\u00e9ries</b> et que tu charges un programme par-dessus, l\u2019app te <b>demande d\u2019abord</b> — parce que ce travail n\u2019est <b>pas encore dans ton historique</b> : il n\u2019y sera qu\u2019une fois la s\u00e9ance <b>termin\u00e9e</b>. \u2b50 Tu peux toujours r\u00e9pondre <b>Remplacer</b>, c\u2019est toi qui d\u00e9cides. \u26a0\uFE0F Tant que rien n\u2019est coch\u00e9, <b>aucune question</b> : ouvrir l\u2019app et charger son programme reste un seul tap. \u{1F4A1} Pour repartir de z\u00e9ro sans quitter la s\u00e9ance, il y a aussi <b>\u00ab Vider la s\u00e9ance \u00bb</b>.'},
    ],
    female:[]
  },
  coach:{
    title:'🤖 Coach IA',
    tips:[
      {i:'🗂️',t:'<b>Deux onglets en haut du Coach</b> : <b>Discussion</b> (ton échange avec Milo) et <b>Espace Milo</b> (tes raccourcis : questions toutes prêtes, analyses, ce qu\'il sait de toi). Rien n\'est effacé en passant de l\'un à l\'autre.'},
      /* ⛔ POURQUOI CETTE ENTREE EXISTE (ft-v1059) : le bouton dit ce qu'il FAIT, pas ce
         qu'il ne fait PAS. Quelqu'un peut hesiter a taper « à côté » en croyant envoyer sa
         conversation. L'aide repond a la seule question qui retient la main. Le bouton
         annonce, l'aide explique (R25). */
      {i:'\u{1F44E}',t:'<b>« 👎 à côté » sous une réponse de Milo</b> : quand il répond à côté, reste trop vague, dit quelque chose de faux, ou oublie un truc que tu lui avais dit. <b>Un tap suffit</b>, et c\'est fini. ⛔ <b>Rien de ta conversation ne part</b> : seul le motif est compté, sur ton téléphone. Si tu veux <b>en plus</b> que Michel voie l\'échange pour le corriger, une case est là — <b>décochée par défaut</b>. ⭐ Chaque signalement devient un <b>cas de test</b> : c\'est comme ça que Milo s\'améliore vraiment. ⚠️ Pas de pouce vert : on mesure ce qui rate, pas ta politesse.'},
      {i:'🎽',t:'<b>Le repos suit la charge</b> : si Milo te propose une série <b>lourde</b> (dès 80 % de ton max) avec un repos trop court, un <b>avertissement s\'affiche sous sa séance</b>, avant que tu la lances. ⚠️ Il <b>informe</b>, il ne bloque pas : le bouton reste et la charge n\'est pas retouchée — c\'est toi qui tranches. Et Milo a maintenant la règle : une série lourde demande <b>3 min minimum</b> (plus en force athlétique), quel que soit ton objectif.'},
      {i:'📄',t:'<b>Exporter une réponse en PDF</b> : le bouton sous chaque réponse de Milo. Si tu avais reçu « Conseil de Milo » au lieu de ton document, c\'est réparé — c\'était le titre de la feuille de partage, pas ton PDF (qui était complet et l\'est toujours). Ça valait aussi pour le PDF de programme et l\'étude du corps.'},
      {i:'💬',t:'Ton profil complet (poids, objectif, discipline, PRs, morphologie) est injecté automatiquement — pas besoin de te présenter à chaque fois.'},
      {i:'🎯',t:'Milo raisonne comme un vrai coach : il t\'évalue avant de conseiller (il peut te poser des questions), croise tes données (records, morpho, bilan corporel), justifie ses choix, s\'adapte à ta vie (horaires, travail de nuit, temps dispo) et te dit la vérité sans complaisance. Demande-lui « fais-moi un programme » ou « pourquoi je stagne au couché ? ».'},
      {i:'🗣️',t:'Milo t\'AIDE d\'abord, il ne t\'interroge pas : dès ton 1er message il te propose un vrai point de départ concret (structure + exercices), adapté à toi ET à tes zones fragiles (il te montre comment il les protège) — puis, au plus, UNE question pour affiner. Quand une question a quelques réponses simples, des BOUTONS de réponse rapide apparaissent (tu peux toujours écrire, ou ne pas répondre). Répondre à une question de Milo ne coûte jamais de question gratuite.'},
      {i:'⚡',t:'Milo peut DÉMARRER ta séance : dis-lui ta séance du jour (« Développé Couché 4×8, Rowing 4×10… ») ou demande-lui une séance à faire maintenant → <b>« Cette séance te convient ? »</b> apparaît sous sa réponse. <b>« Oui, on démarre »</b> l\'ouvre direct dans l\'onglet Séance (poids pré-remplis avec ta dernière fois) ; <b>« Non, retravaille »</b> te laisse dire en un tap ce qui ne va pas (trop lourd, trop long, pas les bons exercices) et Milo la refait. ⭐ La question s\'affiche <b>dès que tu demandes une séance</b>, même si Milo l\'a écrite d\'une façon inattendue — et si elle est vraiment illisible, l\'app te le dit au lieu de rester muette.'},
      {i:'🧠',t:'Milo RETIENT ce que tu lui confies : dis-lui un truc durable sur toi (« je m\'entraîne le matin », « j\'ai que des haltères », « une vieille tendinite à l\'épaule »…) → une ligne « 🧠 Je retiens : … ? [Oui, retiens] [Non] » apparaît sous sa réponse. Tu valides → il s\'en souvient pour de bon (rien sans ton accord). Retrouve/efface tout dans Menu → « Ce que Milo sait de toi ».'},
      {i:'🏋️',t:'Pendant une séance, le Coach la voit EN DIRECT : demande-lui un exercice équivalent si une machine est prise, un ajustement de charge, ou l\'ordre des exercices.'},
      {i:'🛡️',t:'Milo veille sur ta sécurité : il tient compte EN PRIORITÉ de ta santé et de tes zones fragiles (Profil → Santé — blessures, arthrose, hernie…). Sa règle = ADAPTER, pas t\'interdire : il réduit la charge/l\'amplitude ou change d\'exercice plutôt que de te dire « ne fais pas ». Devant une douleur forte, il conseille le repos et un pro (jamais de diagnostic).'},
      {i:'🧠',t:'Milo se souvient de l\'essentiel de vos échanges — même en gratuit (c\'est un acquis). Si tu passes Premium un jour, il ne repart pas de zéro.'},
      {i:'💾',t:'Tes discussions sont gardées : le bouton « + » ne les efface plus, il les range dans « Mes discussions » (icône horloge, en haut du Coach). Tape-la pour rouvrir une ancienne discussion, ✕ pour la supprimer.'},
      {i:'🧪',t:'Milo connaît ton Bilan corporel (balance pro) si tu l\'as rempli : il te conseille avec tes vrais chiffres (graisse viscérale, muscle, métabolisme) — sans jamais en inventer ni poser de diagnostic.'},
      {i:'📸',t:'Bouton 📷 pour envoyer une photo (analyse corpo ou morphologie). Bouton 📸 "Analyser ma morphologie" pour l\'analyse 3 angles (Premium).'},
      {i:'📋',t:'Analyse de programme IA (Premium — bouton 🤖 dans Programmes) : le Coach évalue ton programme et propose des améliorations.'},
      {i:'🔗',t:'Bouton "Partager" sous chaque réponse : envoie-la (SMS, Notes, WhatsApp…) ou copie-la en un tap. Pratique pour garder un conseil ou l\'envoyer à un pote.'},
      {i:'🔓',t:'10 questions gratuites, puis Premium illimité (6,99 €/mois via Ko-fi — essai 3 jours à 1,99 €).'},
    ],
    female:[
      {i:'🌸',t:'Mentionne ta phase de cycle ("je suis en phase lutéale") pour des conseils nutrition et entraînement adaptés à ton moment.'},
      {i:'🧬',t:'L\'analyse de morphologie 3 photos (Premium) te donne un profil silhouette détaillé avec axes de progression spécifiques.'},
    ]
  }
};

// ═══════════════════════════════════════════════════════════════════════════════════
// « D'OÙ VIENT CE CHIFFRE ? » — l'explication du métabolisme de base (11/08/2026)
// ═══════════════════════════════════════════════════════════════════════════════════
// Elle POSE LE CALCUL avec ses vrais nombres à elle, et nomme les deux formules. C'est
// le standard que Michel a fixé la nuit du 11/08 sur les calories : « il faut des données
// sérieuses et scientifiquement prouvé ET prouvable ». Une explication qu'on ne peut pas
// refaire sur un coin de table demande de faire confiance ; elle ne prouve rien.
function openBmrHelp(){
  const el=document.getElementById('bmr-help-body'); if(!el)return;
  const bd=(typeof bmrDetail==='function')?bmrDetail():null;
  const box=(bg,bd2,h)=>`<div style="background:${bg};border:1px solid ${bd2};border-radius:10px;padding:11px 13px;margin-bottom:12px;font-size:13px;color:var(--t2);line-height:1.55">${h}</div>`;
  // Midi forcé : une date lue à minuit bascule d'un jour selon le fuseau (famille de bugs
  // « fuseaux horaires » de BUGS.md — la sonde `tests/dates` la surveille).
  const jolieDate=iso=>{try{return new Date(iso+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long'});}catch(e){return iso;}};
  let h='';
  if(!bd||!bd.kcal){
    h=box('var(--bg3)','var(--sep)','Renseigne ton poids, ta taille et ton âge dans le Profil — sans eux, aucun calcul honnête n\'est possible. L\'app préfère ne rien afficher plutôt qu\'inventer un chiffre.');
  }else if(bd.methode==='katch'){
    h=box('rgba(0,230,118,.07)','rgba(0,230,118,.28)',
      `<b style="color:var(--t1)">✅ Calculé sur TA masse maigre</b><br>`
      +`Formule de <b>Katch-McArdle</b> — publiée, et tu peux la refaire :<br>`
      +`<span style="font-family:ui-monospace,Menlo,monospace;font-size:12px;color:var(--t1)">370 + 21,6 × ${String(bd.lm.lm).replace('.',',')} kg = ${bd.kcal.toLocaleString('fr-FR')} kcal</span><br>`
      +`<span style="font-size:12px">Ta masse maigre vient de ton ${bd.lm.src} du ${jolieDate(bd.lm.date)}${bd.jours!=null?' (il y a '+bd.jours+' j)':''}.</span>`)
    + box('var(--bg3)','var(--sep)',
      `<b style="color:var(--t1)">Pourquoi pas la formule habituelle ?</b><br>`
      +`Mifflin-St Jeor ne connaît que ton <b>poids total</b> : elle traite 84 kg de muscle comme 84 kg de gras. Sur toi elle donnerait <b>${(bd.mifflin||0).toLocaleString('fr-FR')} kcal</b>, soit <b>${(bd.kcal-(bd.mifflin||0)>0?'+':'')}${(bd.kcal-(bd.mifflin||0)).toLocaleString('fr-FR')} kcal par jour</b> d'écart. Le muscle consomme au repos, le gras beaucoup moins — c'est tout l'intérêt de connaître ta composition.`);
  }else{
    h=box('rgba(255,214,0,.07)','rgba(255,214,0,.28)',
      `<b style="color:var(--t1)">Calculé sur ton poids, ta taille et ton âge</b><br>`
      +`Formule de <b>Mifflin-St Jeor</b> : <span style="font-family:ui-monospace,Menlo,monospace;font-size:12px;color:var(--t1)">${bd.kcal.toLocaleString('fr-FR')} kcal</span>`
      +(bd.raison?`<br><span style="font-size:12px">Raison : ${bd.raison}.</span>`:''))
    + box('var(--bg3)','var(--sep)',
      `<b style="color:var(--t1)">Comment le rendre plus juste</b><br>`
      +`Note ta <b>masse maigre</b> (ou ton % de masse grasse) dans Progrès → Corps &amp; santé → « Bilan corporel ». L\'app passera alors sur <b>Katch-McArdle</b>, qui tient compte de ton muscle — chez quelqu\'un de musclé, ça change souvent de <b>100 à 200 kcal par jour</b>.<br>`
      +`<span style="font-size:12px">⚠️ Un bilan de plus de 3 mois, ou un poids qui a bougé de plus de 5 % depuis, n\'est plus utilisé : on ne sait pas si les kilos sont du muscle ou du gras, et deviner ici fausserait tout le reste.</span>`);
  }
  h+=box('var(--bg3)','var(--sep)',
    `<b style="color:var(--t1)">⚖️ Et le chiffre affiché par ta balance ?</b><br>`
    +`Il est enregistré et Milo le voit, mais il n\'entre pas dans ce calcul : chaque marque a sa formule secrète, invérifiable. On préfère une formule publiée, appliquée à <b>ta</b> mesure.`);
  el.innerHTML=h;
  document.getElementById('ov-bmr-help').classList.add('open');
}
function closeBmrHelp(){document.getElementById('ov-bmr-help').classList.remove('open');}

/* ❓ « ? » D'ÉCRAN — lot A de la finale Séance (17/11/2026, arbitrage de Michel : l'aide contextuelle ne doit pas disparaître, sans rouvrir D-176).
   POURQUOI : D-176 a retiré l'en-tête global (donc son « ? ») de tous les écrans sauf l'Accueil ; Progrès, Nutrition, Coach, Profil et l'écran Séance n'avaient plus aucune porte vers leur aide.
   QUOI : UN bouton rond `#ctx-help` (style.css), créé ici au premier besoin, qui appelle `showHelp()` — mêmes textes qu'avant, mêmes fonctions. `#root.aide-ecran` dit s'il doit se montrer : l'écran affiché a une aide
   et ce n'est pas l'Accueil (qui a le sien dans son en-tête). Les écrans SANS aide (un écran futur, par exemple) n'ont rien : la règle ne tient aucune liste d'écrans, elle lit `_HELP_DATA`.
   ⛔ Aucune donnée, aucune clé de stockage : c'est de l'affichage. La clef d'aide d'un écran est écrite UNE fois (`_aideClef`) : le Cycle de force n'a pas d'aide propre, il montre celle de l'Accueil (R2). */
function _aideClef(id){ return id==='cycle'?'home':(id||'home'); }
function _syncAideEcran(id){
  const root=document.getElementById('root'),box=document.querySelector('.screens');
  if(!root||!box)return;
  const a=id!=='home'&&!!_HELP_DATA[_aideClef(id)];
  let b=document.getElementById('ctx-help');
  if(a&&!b){
    b=document.createElement('button');b.id='ctx-help';b.type='button';
    b.title='Aide de cet écran';b.setAttribute('aria-label','Aide de cet écran');b.setAttribute('onclick','showHelp()');
    b.innerHTML='<span aria-hidden="true">?</span>';
    box.appendChild(b);
  }
  root.classList.toggle('aide-ecran',a);
}
/* 🕐 E23 (arbitrage du coordinateur, 03/12/2026 — règle d'or #11) : en PLEIN ÉCRAN sur ANDROID (le manifeste le demande), la barre d'état est cachée — UNE ligne dit comment voir l'heure, dans l'aide « ? » de l'Accueil, EN PREMIER.
   ⛔ Ni iPhone (barre d'état translucide : l'heure reste affichée), ni navigateur, ni ordinateur : un plein écran F11 répond aussi « fullscreen », d'où la seconde condition (User-Agent Android). Aucune donnée, aucune clé : de l'affichage. */
function _pleinEcranAndroid(){try{return /Android/i.test(navigator.userAgent)&&window.matchMedia('(display-mode: fullscreen)').matches;}catch(e){return false;}}
/* 📚 E21 REC (Claude N°2, 08/12/2026) — LES AIDES EN ACCORDÉON. Retour de la recette iPhone du 07/12 : « aides beaucoup trop lourdes » — l'aide « ? » de Séance faisait 11 écrans de défilement, l'aide détaillée 55.
   QUOI : le MÊME contenu, mis en rubriques repliées (`<details>`, sans état à mémoriser) avec un TITRE par rubrique et une recherche locale. ⛔ AUCUNE donnée d'aide n'est réécrite ni déplacée (`_HELP_DATA`, `_DRAWER_CONTENT.help` : intacts) ; ⛔ aucune clé de stockage (règle d'or 17) ; l'état replié / déplié ne se mémorise nulle part.
   TITRE (règle, pas de réécriture) : le gras qui OUVRE le texte s'il y en a un ; sinon le début jusqu'à la première ponctuation ; sinon les 8 premiers mots. Le texte d'origine reste entier sous le titre.
   Classes lues par les audits et les tests, conservées : `.help-item`, `.help-item-icon` (masqué : une icône par groupe au plus), `.help-item-text`, `#help-content`. */
function _aideEsc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function _aideTxt(h){try{return String(new DOMParser().parseFromString('<body>'+String(h||'')+'</body>','text/html').body.textContent||'').replace(/\s+/g,' ').trim();}catch(e){return String(h||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();}}
function _aideNorm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function _aideTitre(h){
  /* trop long → on coupe à la dernière coupure NATURELLE (parenthèse, virgule, tiret, deux-points) des n premiers caractères, sinon au dernier mot avec « … » (jamais deux « … » de suite) */
  const court=(x,n)=>{x=x.replace(/…+$/,'');if(x.length<=n)return x;const c=x.slice(0,n),q=c.indexOf('? ');if(q>=15)return c.slice(0,q+1);const k=Math.max(c.lastIndexOf(' ('),c.lastIndexOf(', '),c.lastIndexOf(' — '),c.lastIndexOf(' : '));return k>=15?c.slice(0,k).trim():c.replace(/\s+\S*$/,'')+'…';};
  const m=/^\s*<b>([\s\S]*?)<\/b>/.exec(String(h||''));
  if(m){const t=_aideTxt(m[1]).replace(/[\s:.\-—–]+$/,'');if(t.length>=3)return court(t,70);}
  const p=_aideTxt(h), f=/^(.{4,70}?)(?:\s*[:.?!]|\s+—\s)/.exec(p);
  if(f)return f[1].trim();
  const mots=p.split(' '),c8=mots.slice(0,8).join(' '),k=Math.max(c8.lastIndexOf(' ('),c8.lastIndexOf(', '));
  if(k>=15)return c8.slice(0,k).trim();
  return court(c8,70)+(mots.length>8?'…':'');
}
function _aideItem(it){
  return '<details class="help-item aide-it"><summary class="aide-sum"><span class="help-item-icon" aria-hidden="true">'+(it.i||'')+'</span><span class="aide-ttl">'+_aideEsc(_aideTitre(it.t))+'</span></summary><div class="help-item-text aide-body">'+it.t+'</div></details>';
}
function _aideRecherche(invite,nbTxt){
  return '<input class="aide-q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+_aideEsc(invite)+'" aria-label="'+_aideEsc(invite)+'" oninput="_aideFiltrer(this)">'
    +'<div class="aide-nb" aria-live="polite" data-nb0="'+_aideEsc(nbTxt)+'">'+_aideEsc(nbTxt)+'</div>';
}
/* 🔎 La recherche est LOCALE : tous les mots tapés doivent se trouver (accents et majuscules indifférents) dans le titre ou le texte de la rubrique. Les groupes sans résultat se cachent, ceux qui en ont s'OUVRENT ; effacer remet tout comme au départ. Aucune donnée n'est stockée. */
function _aideFiltrer(inp){
  const racine=inp&&inp.closest?inp.closest('.aide-wrap'):null;if(!racine)return;
  const mots=_aideNorm(inp.value).split(/\s+/).filter(Boolean);
  let n=0;
  racine.querySelectorAll('.aide-it').forEach(el=>{
    if(el._aq===undefined)el._aq=_aideNorm(el.textContent);
    const ok=!mots.length||mots.every(m=>el._aq.indexOf(m)>=0);
    el.hidden=!ok;if(ok)n++;
  });
  racine.querySelectorAll('.aide-grp,.help-female-block').forEach(g=>{
    const vus=g.querySelectorAll('.aide-it:not([hidden])').length;
    g.hidden=!!mots.length&&!vus;
    const cpt=g.querySelector('.aide-n');   // 10/12/2026 (recette iPhone) : le compteur d'un thème suit la recherche — « ce qui reste / le total » ; sans recherche, le TOTAL seul, comme au départ
    if(cpt){const tot=g.querySelectorAll('.aide-it').length;cpt.textContent=mots.length?(vus+' / '+tot):String(tot);}
    if(g.classList.contains('aide-grp')){
      if(mots.length&&vus){if(!g.open){g.open=true;g._parRecherche=true;}}
      else if(!mots.length&&g._parRecherche){g.open=false;g._parRecherche=false;}
    }
  });
  const nb=racine.querySelector('.aide-nb');
  if(nb)nb.textContent=mots.length?(n?n+(n>1?' résultats.':' résultat.'):'Aucune rubrique ne correspond. Essaie un autre mot.'):(nb.getAttribute('data-nb0')||'');
}
/* 🗂️ L'AIDE DÉTAILLÉE EN GROUPES — la règle de classement des 97 cartes (96 + « Si la sauvegarde en ligne échoue », ft-v1273) (par le TITRE, premier groupe qui correspond) ; une carte qui ne correspond à rien va dans « Autres » (un témoin exige qu'il soit vide aujourd'hui).
   ⚠️ Un classement par mots-clés est un JUGEMENT : il est figé par un témoin sur les 96 cartes. Une carte ajoutée plus tard et non reconnue apparaît dans « Autres », jamais perdue. */
const _AIDE_GROUPES=[
  {id:'seance',ic:'🏋️',t:'Séance',re:/séance|Séance|RIR|repos|échauffement|charge|^Tags de série|[Cc]ardio|^Pause|précédent|^Autre activité|un côté à la fois|passage automatique/},
  {id:'prog',ic:'📋',t:'Programmes et import',re:/^Programmes|^Super-séries|Remplacer la séance|cycle de force|^Parcours débutant|^Import de programme|^Photo sur tes|^Modifier un exercice/},
  {id:'nutrition',ic:'🍽️',t:'Nutrition',re:/^Nutrition|alimentaire|^Code-barres|^Score santé|métabolisme/},
  {id:'progres',ic:'📈',t:'Progrès et corps',re:/^Progrès|^Historique|historique|volume|^Graphique|centim|mensurations|Calculé|masse grasse|^Poids objectif|^Bilan|^Badges|figurine|muscles affichés|histoire|Big 3|^Morpho/},
  {id:'accueil',ic:'🏠',t:'Accueil, récupération, sommeil',re:/^Ton histoire sportive|annoncée|^Le calendrier|check-in|^Sommeil|récup|menu a été rangé|Ce mois|^Deux styles/},
  {id:'milo',ic:'🧠',t:'Milo, ton coach',re:/Milo|^Coach IA|^Mémoire & historique|^Étude du corps/},
  {id:'profil',ic:'👤',t:'Profil, compte, l\'app',re:/esprit|^Objectif|^Muscles prioritaires|objectifs|Profil|^Santé|ADN|^Nouveautés|^Synchronisation|^Si la sauvegarde en ligne|^Astuces|^Exporter tes données|^Discipline|niveau/}
];
const _AIDE_AUTRES={id:'autres',ic:'📄',t:'Autres'};
/* ⚖️ L'ORDRE DES TESTS compte (premier gagnant) et n'est PAS l'ordre d'affichage : on teste d'abord les cas précis (« Progrès… », Accueil, Nutrition, Milo, Programmes), puis les mots larges (Séance, Progrès, Profil). */
function _aideGroupe(titre){
  const T=String(titre||'');
  const par=id=>_AIDE_GROUPES.find(g=>g.id===id);
  if(/^Progrès/.test(T))return par('progres');
  for(const id of ['accueil','nutrition','milo','prog','seance','progres','profil']){const g=par(id);if(g&&g.re.test(T))return g;}
  return _AIDE_AUTRES;
}
function _aideDetaillee(body){
  try{
    const cont=body&&body.children[1];if(!cont)return;
    const cartes=[].slice.call(cont.children).filter(c=>c.querySelector&&c.querySelector('strong')&&c.querySelector('p'));
    if(!cartes.length||cartes.length!==cont.children.length)return;   // forme inattendue : l'aide reste telle qu'elle était, rien n'est caché
    const par={};
    cartes.forEach(c=>{const ti=c.querySelector('strong').textContent.trim(),g=_aideGroupe(ti);(par[g.id]=par[g.id]||{g,l:[]}).l.push({c,ti});});
    const ordre=_AIDE_GROUPES.concat([_AIDE_AUTRES]).filter(g=>par[g.id]);
    const wrap=document.createElement('div');wrap.className='aide-wrap';
    wrap.innerHTML=_aideRecherche('Chercher dans toute l’aide',cartes.length+' rubriques en '+ordre.length+' thèmes. Touche un thème pour l’ouvrir.');
    ordre.forEach(g=>{
      const d=document.createElement('details');d.className='aide-grp';
      d.innerHTML='<summary class="aide-gsum"><span class="aide-gic" aria-hidden="true">'+g.ic+'</span><span class="aide-gtt">'+_aideEsc(g.t)+'</span><span class="aide-n">'+par[g.id].l.length+'</span></summary><div class="aide-grp-body"></div>';
      const dest=d.querySelector('.aide-grp-body');
      par[g.id].l.forEach(x=>{
        const it=document.createElement('details');it.className='aide-it';
        const sm=document.createElement('summary');sm.className='aide-sum';
        const tt=document.createElement('span');tt.className='aide-ttl';tt.textContent=x.ti;sm.appendChild(tt);
        it.appendChild(sm);x.c.classList.add('aide-cart');it.appendChild(x.c);dest.appendChild(it);
      });
      wrap.appendChild(d);
    });
    const portes=document.createElement('div');portes.className='aide-portes';
    portes.innerHTML='<button type="button" class="aide-porte" onclick="closeDrawerContent();openAppGuide()">Guide de l’application</button><button type="button" class="aide-porte" onclick="closeDrawerContent();openWhatsNewHistory()">Nouveautés</button>';
    wrap.appendChild(portes);
    body.replaceChild(wrap,cont);
  }catch(e){}
}
function showHelp(){
  const screen=_aideClef(window._curScreen);
  const data=_HELP_DATA[screen];
  if(!data)return;
  const isFemale=S&&S.gender==='F';
  const tips=(screen==='home'&&_pleinEcranAndroid())?[{i:'🕐',t:'En plein écran, glisse depuis le haut pour voir l\'heure.'}].concat(data.tips):data.tips;
  const fem=(isFemale&&data.female&&data.female.length)?data.female:[];
  const nb=fem.length+tips.length;
  document.getElementById('help-title').textContent=data.title;
  let html='<div class="aide-wrap">'+_aideRecherche('Chercher dans l’aide de cet écran',nb+(nb>1?' rubriques':' rubrique')+'. Touche un titre pour l’ouvrir.');
  if(fem.length){
    html+='<div class="help-female-block"><div class="help-female-hdr">♀ Spécial femmes</div>'+fem.map(_aideItem).join('')+'</div>';
  }
  html+='<div class="aide-liste">'+tips.map(_aideItem).join('')+'</div>';
  html+='<button type="button" class="aide-porte" onclick="closeHelp();openDrawerContent(\'help\')">Aide détaillée : toutes les rubriques →</button></div>';
  document.getElementById('help-content').innerHTML=html;
  document.getElementById('ov-help').classList.add('open');
}
function closeHelp(){document.getElementById('ov-help').classList.remove('open');}

// ─── SWIPE ENTRE ONGLETS ─────────────────────────────────────
const _SWIPE_ORDER=['home','progress','log','nutrition','coach'];

function _hScrollParent(el){
  while(el&&el!==document.body){
    if(el.scrollWidth>el.clientWidth+4){
      const ox=getComputedStyle(el).overflowX;
      if(ox==='auto'||ox==='scroll')return true;
    }
    el=el.parentElement;
  }
  return false;
}

function _initSwipe(){
  let _sx=null,_sy=null,_sel=null;
  const root=document.getElementById('root');
  if(!root)return;
  root.addEventListener('touchstart',e=>{
    const t=e.touches[0];_sx=t.clientX;_sy=t.clientY;_sel=e.target;
  },{passive:true});
  root.addEventListener('touchend',e=>{
    if(_sx===null)return;
    const dx=e.changedTouches[0].clientX-_sx;
    const dy=e.changedTouches[0].clientY-_sy;
    const sel=_sel;               // capturer AVANT de réinitialiser (le guard _hScrollParent en dépend)
    _sx=_sy=_sel=null;
    if(document.querySelector('.overlay.open'))return; // overlay ouvert → pas de navigation
    // ZOOMÉ (pinch-zoom) : l'utilisateur déplace la vue pour lire de gauche à droite → ce geste
    // horizontal ne doit PAS changer d'onglet (retour Michel). visualViewport.scale > 1 = zoomé.
    try{ if(window.visualViewport && window.visualViewport.scale > 1.05) return; }catch(e){}
    if(Math.abs(dx)<110)return;                  // geste franc requis (était 55) → moins de changements d'onglet involontaires
    if(Math.abs(dy)>Math.abs(dx)*0.5)return;     // doit être nettement horizontal (était 0.65)
    // Ne pas naviguer si le geste part d'un contrôle (saisie kg/reps, boutons…) — évite les onglets qui sautent en séance
    if(sel&&sel.closest&&sel.closest('input,textarea,select,button,a,.tbtn,.chk'))return;
    if(_hScrollParent(sel))return;
    // La Séance (log) n'est swipable QUE si une séance est active — sinon on tomberait
    // sur l'écran vide (« onglet blanc »). Hors séance, on l'atteint par le bouton +.
    const order=(typeof S!=='undefined'&&S&&S.wkt)?_SWIPE_ORDER:_SWIPE_ORDER.filter(s=>s!=='log');
    const idx=order.indexOf(window._curScreen);
    if(idx<0)return;
    if(dx<0&&idx<order.length-1){
      const next=order[idx+1];
      goScreen(next,document.getElementById('nb-'+next));
    }else if(dx>0&&idx>0){
      const prev=order[idx-1];
      goScreen(prev,document.getElementById('nb-'+prev));
    }
  },{passive:true});
}

// iOS : bloque le geste « retour » natif (swipe depuis le tout premier bord gauche vers
// la droite) qui affichait une page BLANCHE. On n'annule QUE ce cas précis (départ < 24px
// du bord + mouvement nettement horizontal) → aucun impact sur le scroll vertical ni sur
// les listes qui défilent horizontalement. Notre swipe entre onglets continue de marcher.
function _blockEdgeBackSwipe(){
  let sx=null,sy=null,edge=false,tgt=null,locked=false;
  document.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){edge=false;return;}
    const t=e.touches[0];sx=t.clientX;sy=t.clientY;tgt=e.target;locked=false;
    edge=(t.clientX<=30); // zone bord gauche (iOS décide très tôt → zone un peu large)
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!edge||sx===null)return;
    const t=e.touches[0],dx=t.clientX-sx,dy=t.clientY-sy;
    if(!locked){
      // Décision au TOUT PREMIER mouvement (iOS engage le retour dès le 1er px) :
      if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>5){edge=false;return;} // scroll vertical → on laisse passer
      if(dx>0&&!_hScrollParent(tgt))locked=true;                        // vers la droite depuis le bord → geste retour → on bloque
      else if(dx<0)return;                                              // vers la gauche → pas concerné
    }
    if(locked)e.preventDefault(); // annule le geste retour natif (page blanche) sur tous les mouvements suivants
  },{passive:false});
  const _clr=()=>{sx=sy=null;edge=false;tgt=null;locked=false;};
  document.addEventListener('touchend',_clr,{passive:true});
  document.addEventListener('touchcancel',_clr,{passive:true});
}

// ─── PULL-TO-DISMISS ─────────────────────────────────────────
// 🐛 FIX ft-v629 (retour Christophe) : fermer une pop-up EN LA GLISSANT vers le bas ne la marquait
// pas comme « vue » → elle revenait au lancement suivant. Le glissement se contentait de retirer la
// classe `open`, sans appeler la vraie fonction de fermeture (qui, elle, écrit le marqueur).
// ⚠️ AJOUTER ICI toute nouvelle pop-up « à effet de bord » (marqueur vu, cooldown…), sinon elle
// reviendra en boucle quand on la ferme au doigt.
const _OVERLAY_CLOSERS={
  /* 👎 ft-v1059 — R15 : glisser, Échap ou taper à côté doivent fermer par la MÊME porte.
     Ici la fermeture ne consomme rien (le motif est déjà enregistré au tap), mais l'oublier
     laisserait l'écran ouvert derrière un retour arrière — le défaut de ft-v466/v629. */
  'ov-milo-rate':'_miloRaterFermer',
  'ov-imp-inconnus':'impFenFermer',   // fenêtre de décision des exercices non reconnus (import de programme) — R15 : fermer = retour à l'aperçu, rien n'est créé
  'ov-ev-histo':'closeEvalHistorique',             // ft-v1141 (R15 : tout chemin de fermeture)
  'ov-decote':'fermerDecote',                      // 📂 versions mises de côté (R15 : fermer n'échange ni ne supprime rien)
  'ov-histo-export':'closeHistoExport',            // ft-v1048 (R15 : tout chemin de fermeture)
  'ov-debrief-milo':'fermerDebriefMilo',           // SESSION-INTEGRITY-01 (R15 : tout chemin de fermeture)
  'ov-whatsnew':'closeWhatsNew',                   // marque les nouveautés comme vues
  'ov-super-welcome':'closeSuperWelcome',
  'ov-emma-welcome':'closeEmmaWelcome',
  'ov-tester-guide':'closeTesterGuide',
  'ov-tester-eq':'closeTesterEq',
  'ov-tester-3b':'closeTester3B',
  'ov-billoute':'closeBilloute',
  'ov-christophe-photos':'closeChristophePhotos',
  'ov-memoire-c':'closeMemoireC',
  'ov-health-lock':'closeHealthLock',
  'ov-pesee-nav-c':'closePeseeNavC',               // annonce boîte à idées traitée (Christophe)
  'ov-pesee-nav-e':'closePeseeNavE',               // annonce boîte à idées traitée (Eline)
  'ov-export-choix':'closeExportChoix',           // fermer au doigt = annuler, jamais exporter
  'ov-ex-swap':'closeExSwap',                      // pas de marqueur à poser, mais la paire en cours doit être oubliée
  'ov-prev4':'closeDernieresSeances',              // D-093 « 4 dernières séances » (R15 : tout chemin de fermeture ; lecture seule)
  'ov-cardio':'closeCardioSheet',                  // 🏃 feuille Cardio (GO 20/12/2026, R15 : fermer n'enregistre pas la séance, le cardio saisi reste noté ; une valeur de montre invalide garde la feuille ouverte)
  'ov-autre':'closeAutreActivite',                 // 🚶 Autre activité (R15 : le brouillon du formulaire est remis à zéro par tous les chemins de fermeture)
  /* 🔴🔴 ft-v1073 — LE PLUS COÛTEUX DE LA FAMILLE R15, ET IL CORROMPAIT L'HISTORIQUE.
     Michel : *« mon tirage a été remplacé par le rowing hammer »*.
     Le sélecteur d'exercices garde un MODE (`_exPickerMode`) et un INDEX (`_replaceEi`), tous
     deux remis à zéro par `closeExPicker()`. Il n'était pas déclaré ici : fermé **en glissant,
     à côté ou par Échap**, on tombait sur le repli (`classList.remove('open')`) et
     `closeExPicker()` n'était **JAMAIS appelé**. 👉 Le mode restait `'replace'` avec son index —
     et l'ouverture suivante, faite pour **AJOUTER**, RENOMMAIT l'exercice mémorisé.
     ⛔ Conséquence chez lui : son Tirage Poulie Haute est devenu « Rowing Hammer Strength » en
     gardant ses séries et sa consigne, avec un 1RM fabriqué de 81,9 kg — parti dans ses records,
     dans Sheets et dans le débrief de Milo. *Une fermeture au doigt qui abîme un historique.*
     ⚠️ 3ᵉ fois pour cette famille (ft-v466, ft-v629) — et la première qui touche aux DONNÉES. */
  'mod-ex':'closeExPicker',
  /* 🔴🔴 ft-v1091 — 4ᵉ FOIS, ET CETTE FOIS C'EST LA CAMÉRA QUI RESTE ALLUMÉE.
     `closeBarcodeScanner()` est la SEULE chose qui coupe le flux vidéo
     (`_bcReader.reset()` + `stopStreams()`). L'overlay est fabriqué en JS
     (app.js `openBarcodeScanner`) avec `className='overlay'` — donc il est bien
     pris par le glisser-pour-fermer — mais il n'était déclaré NULLE PART ici, et
     il n'a même pas de fermeture au clic sur le fond. 👉 Fermé en glissant, on
     tombait sur le repli `classList.remove('open')` : **l'écran disparaît, la
     caméra continue de tourner** (voyant vert allumé sur iOS, batterie qui file),
     sans rien à l'écran pour le dire. *Une fuite qui ne se voit que sur le
     téléphone de quelqu'un, jamais dans un test qui lit du code.*
     ⚠️ Mesuré : fermeture au doigt → `closeBarcodeScanner` appelée 0 fois ; le
     bouton « Annuler » → 1 fois. C'est le témoin de contrôle qui prouve la sonde. */
  'ov-bc-scan':'closeBarcodeScanner',
  /* ⚠️ ft-v1091 — même famille, conséquence plus douce mais DÉFINITIVE.
     `closeAppGuide()` déclenche `_afterAppGuide`, qui enchaîne le « installe
     l'app » pour un NOUVEL inscrit. Le clic sur le fond est déjà géré par la
     balise elle-même ; le **glisser** et **Échap** ne l'étaient pas. Or
     `ft4_guide_shown` est déjà posé à ce moment-là : le guide ne reviendra
     jamais, donc la proposition d'installation était **perdue pour toujours**
     pour qui referme d'un geste. *Les trois chemins passent par la même porte.* */
  'ov-appguide':'closeAppGuide',
};
function _closeOverlayProper(ov){
  try{
    const fn=ov&&ov.id?_OVERLAY_CLOSERS[ov.id]:null;
    if(fn&&typeof window[fn]==='function'){window[fn]();return;}   // fermeture propre (pose le marqueur)
  }catch(e){console.warn('[FT dismiss]',e);}
  if(ov)ov.classList.remove('open');                                // sinon, comportement d'origine
}
/* ⛔⛔ ft-v1092 — QUEL ÉCRAN EST « CELUI DU DESSUS » ? UN SEUL PROPRIÉTAIRE (R2).
   Le bouton retour prenait `[...document.querySelectorAll('.overlay.open')].pop()`, c'est-à-dire
   le DERNIER DANS LE FICHIER HTML — pas celui que la personne regarde. Mesuré : `ov-confirm`
   porte `z-index:10000` et se trouve AVANT `ov-sess-detail` (z-index 200) dans `index.html`.
   👉 Avec un détail de séance ouvert et la question « Supprimer ? » par-dessus, le retour
   fermait le détail et LAISSAIT LA CONFIRMATION FLOTTER seule au-dessus de rien.
   ⚠️ À z-index ÉGAL, c'est le dernier du HTML qui est peint au-dessus : le `>=` n'est pas une
   coquille, il reproduit exactement l'ordre de peinture du navigateur. */
function _overlayDuDessus(){
  const ouverts=[...document.querySelectorAll('.overlay.open')];
  if(!ouverts.length)return null;
  let best=null,bz=-Infinity;
  ouverts.forEach(o=>{
    let z=parseInt(getComputedStyle(o).zIndex,10);
    if(isNaN(z))z=0;
    if(z>=bz){bz=z;best=o;}
  });
  return best;
}
function _initPullToDismiss(){
  let _p0y=null,_p0x=null,_pOv=null,_pCnt=null,_pLocked=false;

  document.addEventListener('touchstart',e=>{
    const ov=e.target.closest('.overlay.open');
    if(!ov||ov.hasAttribute('data-no-dismiss')){_p0y=null;return;}
    // Annule si le scroll interne est déjà descendu
    let el=e.target;
    while(el&&el!==ov){if(el.scrollTop>4){_p0y=null;return;}el=el.parentElement;}
    _p0y=e.touches[0].clientY;_p0x=e.touches[0].clientX;
    _pOv=ov;_pCnt=ov.firstElementChild;_pLocked=false;
  },{passive:true});

  document.addEventListener('touchmove',e=>{
    if(_p0y===null||!_pCnt)return;
    const dy=e.touches[0].clientY-_p0y;
    const dx=e.touches[0].clientX-_p0x;
    if(!_pLocked){
      if(Math.abs(dy)<8&&Math.abs(dx)<8)return;
      if(dy<=0||Math.abs(dx)>dy*0.8){_p0y=null;return;} // vers le haut ou trop horizontal
      _pLocked=true;
    }
    if(dy<=0)return;
    e.preventDefault();
    const t=Math.pow(dy,0.78);
    _pCnt.style.transform='translateY('+t+'px)';
    _pCnt.style.transition='none';
    _pCnt.style.opacity=Math.max(0.3,1-dy/350).toFixed(2);
  },{passive:false});

  document.addEventListener('touchend',e=>{
    if(_p0y===null||!_pCnt){_p0y=null;return;}
    const dy=e.changedTouches[0].clientY-_p0y;
    const ov=_pOv,cnt=_pCnt;
    _p0y=_p0x=_pOv=_pCnt=null;_pLocked=false;
    cnt.style.transition='transform .25s cubic-bezier(.3,0,.2,1),opacity .25s';
    if(dy>100){
      cnt.style.transform='translateY('+window.innerHeight+'px)';
      cnt.style.opacity='0';
      setTimeout(()=>{_closeOverlayProper(ov);cnt.style.transform='';cnt.style.opacity='';cnt.style.transition='';},260);
    }else{
      cnt.style.transform='';cnt.style.opacity='';
      setTimeout(()=>{cnt.style.transition='';},260);
    }
  },{passive:true});
}

// ─── HOME ────────────────────────────────────────────────────
function _renderHomeHdr(){
  const el=document.getElementById('home-hdr');if(!el)return;
  // « Bonjour + prénom » retiré (demande Michel) — l'écran commence direct sur « CE MOIS »
  el.innerHTML='';
}

// Rejoue l'animation de l'anneau de récup : le chiffre défile de 0 au score
// pendant que l'arc se remplit, sur la MÊME courbe (sinon les deux se décalent).
function ringReplay(){
  // Rejoue le remplissage : le chiffre défile de 0 au score PENDANT que l'arc se remplit,
  // sur la même courbe. --p est piloté ici (et pas par une animation CSS) parce qu'animer
  // une variable CSS demanderait @property, trop récent pour être sûr sur tous les iPhone.
  try{
    const w=document.getElementById('recup-ring')||document.getElementById('rj');
    const n=document.getElementById('rr-num');
    if(!w||!n)return;
    const cible=parseInt(n.textContent,10); if(isNaN(cible))return;
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    w.classList.remove('ring-go'); void w.offsetWidth; w.classList.add('ring-go');
    // apparence « moniteur » : le tracé d'ECG repart aussi du début
    const ecg=w.classList.contains('rj-fige')?null:w.querySelector('#rj-ecg path');
    if(ecg){ ecg.style.animation='none'; void ecg.offsetWidth; ecg.style.animation=''; }
    const t0=performance.now(), D=1150;
    (function step(t){
      const k=Math.min(1,(t-t0)/D), e=1-Math.pow(1-k,3);
      w.style.setProperty('--p',(cible*e).toFixed(2));
      n.textContent=Math.round(cible*e);
      if(k<1)requestAnimationFrame(step);
      else { w.style.setProperty('--p',cible); n.textContent=cible; }
    })(t0);
  }catch(e){}
}

// Échelle de couleur de l'anneau de récup : ROUGE à 0 -> VERT à 100 (demande Michel, ft-v641).
// Le score n'est pas une note binaire : la couleur doit se déplacer PROGRESSIVEMENT sur l'échelle,
// pas sauter d'un palier à l'autre. On interpole en RGB entre 4 repères.
const _RING_SCALE=[[0,255,77,94],[33,255,138,114],[66,234,179,8],[100,52,211,153]];
function _ringScale(v){
  const x=Math.max(0,Math.min(100,+v||0));
  let a=_RING_SCALE[0], b=_RING_SCALE[_RING_SCALE.length-1];
  for(let i=0;i<_RING_SCALE.length-1;i++){
    if(x>=_RING_SCALE[i][0]&&x<=_RING_SCALE[i+1][0]){a=_RING_SCALE[i];b=_RING_SCALE[i+1];break;}
  }
  const k=(b[0]===a[0])?0:(x-a[0])/(b[0]-a[0]);
  const c=i=>Math.round(a[i]+(b[i]-a[i])*k);
  return 'rgb('+c(1)+','+c(2)+','+c(3)+')';
}
function _renderHomeHero(){
  const el=document.getElementById('home-hero');if(!el)return;
  const _detail=(typeof calcRecoveryDetail==='function')?calcRecoveryDetail():{score:calcRecoveryScore(),factors:[],tips:[]};
  /* ⛔⛔ « BONNE RÉCUPÉRATION » SUR UN COMPTE QUI NE NOUS A RIEN DIT — une affirmation, pas une
     mesure. Mesuré sur un compte neuf : score **67**, et ses SEULS facteurs sont `Récup de base
     70` et `Âge -3`. Rien du corps de la personne n'y entre : la base neutre est une convention
     de calcul, l'âge une constante de profil. L'écran annonçait pourtant *« Bonne récupération —
     séance normale possible »*. *Ne jamais faire semblant de savoir* (Principe 18, R29).

     ⛔ LE MOTEUR N'EST PAS TOUCHÉ, ET C'EST VOULU : la base 70 est une décision écrite
     (« le score reste fonctionnel pour tout le monde ») que d'autres lecteurs utilisent. On ne
     change pas le CALCUL, on change ce que l'Accueil ose AFFIRMER — la correction est locale au
     rendu, et `calcRecoveryDetail()` rend exactement la même chose qu'avant.

     ⭐ LE CRITÈRE EST EXACTEMENT CELUI QUE L'APP S'APPLIQUE DÉJÀ AILLEURS : `recupHistorique`
     refuse de tracer un point avant la première nuit ou la première séance, pour cette raison
     mot pour mot (*« une invention présentée comme une mesure »*). On pose ici la même règle sur
     AUJOURD'HUI. ⚠️ Une différence assumée : on lit `_nuitsRecentes`, propriétaire unique de
     « que sait-on de cette nuit-là » (R2) — il voit AUSSI les nuits mesurées par la montre, que
     `recupHistorique` ignore encore. Sans ça, quelqu'un dont la seule donnée est une nuit de sa
     montre (score 73, mesuré) verrait « — » : on aurait effacé une vraie mesure.
     ⚠️ LIMITE ÉCRITE PLUTÔT QUE TUE (R30) : quelqu'un qui a des séances mais n'a JAMAIS noté de
     nuit garde son score, base neutre comprise. C'est le comportement d'avant, et ce n'est pas
     le défaut corrigé ici — son conseil « 💤 Renseigne ton sommeil » est déjà affiché.
     ⭐ Le bandeau « gêne du jour » est CONSERVÉ : une douleur signalée est un fait déclaré par la
     personne, pas un score deviné — il n'a aucune raison de disparaître avec le chiffre. */
  const _sansDonnee=((typeof _nuitsRecentes==='function')
      ? _nuitsRecentes(today(),3).length===0
      : !((S.sleepLog||[]).length))
    && !(_seancesTrain().length);   // 🚶 sans les activités (`_estAutre`) : une marche ne suffit pas à faire apparaître un score de récupération
  const detail=_sansDonnee
    ? {score:null,factors:[],tips:[],dayPains:_detail.dayPains}
    : _detail;
  const score=detail.score;
  const info=getRecoveryInfo(score,detail.sansSommeil);   // F19 : sans sommeil récent, une estimation
  const ringColor=score!==null?info.color:'var(--t3)';
  // L'arc parcourt l'échelle : il DÉMARRE au rouge et arrive à la couleur du score.
  const arcC=_ringScale(score||0);   // couleur du score : sert au halo et à la pastille
  let accent='52,211,153';
  if(score!==null&&score<40)accent='255,106,115';
  else if(score!==null&&score<60)accent='255,138,114';
  else if(score!==null&&score<80)accent='234,179,8';
  /* ⛔ 04/09/2026 — « SÉANCE OUVERTE » NE VEUT PAS DIRE « DES EXERCICES » (R2).
     Une séance de cardio seul n'en a aucun : l'Accueil affichait donc « Commencer une séance »
     pendant que 45 min de tapis attendaient d'être enregistrées, et le bouton les effaçait.
     `_seanceOuverte()` est le propriétaire unique de la question depuis le 02/08. */
  const hasPending=(typeof _seanceOuverte==='function')?_seanceOuverte():!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length);
  /* ⚠️ UN SEUL LIBELLÉ POSSIBLE DEPUIS LE 05/09 : le bouton ne s'affiche QUE si `hasPending`,
     donc la branche « Commencer une séance » ne pouvait plus jamais être rendue. *Un ternaire
     dont une branche est inatteignable ment au lecteur* — il laisse croire que ce bouton peut
     encore proposer de démarrer, alors que c'est le FAB qui s'en charge. */
  const ctaLabel='↩ Reprendre la séance';
  /* ⏰ RAPPEL « TA SÉANCE EST ENCORE OUVERTE » (14/08/2026, demande de Michel).
     Au-delà de 90 min sans une seule série validée, ce n'est plus une séance en cours :
     c'est une séance qu'on a oublié de terminer. ⚠️ Le seuil est un jugement, pas une
     mesure — 90 min laisse passer une vraie longue pause (repas, appel) sans crier.
     ⚠️ Rien n'est FAUSSÉ par l'oubli : la mesure s'arrête à la dernière série validée
     (ft-v835). Ce rappel sert au confort, pas à la justesse — d'où un ton neutre. */
  let oubliHtml='';
  if(hasPending&&typeof _wktInactifMin==='function'){
    const im=_wktInactifMin();
    if(im!==null&&im>=90){
      const h=Math.floor(im/60), txt=h>=1?(h+' h'+(im%60?' '+(im%60)+' min':'')):(im+' min');
      oubliHtml='<div style="margin-top:9px;display:flex;align-items:center;gap:7px;font-size:11.5px;'
        +'color:var(--gold);line-height:1.4;"><span>⏰</span><span>Aucune série depuis <b>'+txt
        +'</b> — pense à <b>terminer ta séance</b> pour qu\'elle soit enregistrée.</span></div>';
    }
  }
  const heroLabel=score===null?'Enregistre ton sommeil':detail.sansSommeil?'Estimation sans sommeil':score>=80?'Prêt à performer':score>=60?'Bonne récupération':score>=40?'Récupération modérée':'Fatigué';
  const heroDesc=score===null?'Renseigne ton sommeil ce soir pour obtenir ton score de récupération.':info.rec.length>90?info.rec.substring(0,90).replace(/\s+\S*$/,'')+'…':info.rec;
  const pillHtml=score!==null?'<div style="display:flex;align-items:center;gap:6px;"><span style="width:7px;height:7px;border-radius:50%;background:'+ringColor+';box-shadow:0 0 8px '+ringColor+';"></span><span style="font-size:12px;font-weight:700;color:'+ringColor+';">Récup '+info.label+'</span></div>':'';
  // Restylage maquette : gros chiffre + barre de progression (au lieu de l'anneau). Mêmes données, CTA conservé.
  const barW=score!==null?score:0;
  /* Détail « pourquoi » + conseils pour remonter le score.
     ⭐⭐ LE CONSEIL 💡 EST SORTI DE `detailHtml` LE 05/09/2026, POUR PASSER **SOUS** LE BOUTON.
     Michel : *« le bouton commencer la séance, tu n'y as pas touché ? »* — non, et c'est sa
     question qui a fait mesurer l'INTÉRIEUR de la carte au lieu de ce qui est au-dessus d'elle.
     ⛔ Mesuré : le conseil pèse **54 px** et il était le DERNIER obstacle entre le score et le
     bouton. En le passant dessous, le bouton finit à **768 px** au lieu de 831 — c'est-à-dire
     **au-dessus de la barre de navigation (778)**, donc visible sans faire défiler.
     ⚠️ ET C'EST VRAI SUR SON TÉLÉPHONE, PAS PARTOUT — mesuré sur quatre formats : ✅ iPhone
     14/15 Pro (marge 10 px) · ❌ iPhone 12/13/14 (manque 17) · ❌ 13 mini (84) · ❌ SE (229).
     *On ne promet pas « visible » en général : c'est visible là où ça a été mesuré.*
     ⭐ L'ordre de lecture devient **score → pourquoi → action → conseil**, et il se défend :
     le conseil dit comment remonter le score DEMAIN, il n'a pas à s'interposer entre le score
     d'aujourd'hui et le geste d'aujourd'hui. */
  let detailHtml='', conseilHtml='';
  if(score!==null&&detail.factors&&detail.factors.length){
    const fx=detail.factors.map(f=>{
      const col=f.base?'var(--t2)':(f.val>0?'#34D399':'#FF8A72');
      const sign=f.base?'':(f.val>0?'+':'');
      return '<span style="white-space:nowrap;">'+f.ic+' '+f.label+' <b style="color:'+col+';">'+sign+f.val+'</b></span>';
    }).join('<span style="color:var(--sep);margin:0 1px;">·</span>');
    const tipsHtml=(detail.tips||[]).map(t=>'<div style="display:flex;gap:6px;"><span>💡</span><span>'+t+'</span></div>').join('');
    /* 📉 LES 7 DERNIERS JOURS, SUR LA LIGNE QUI EXISTE DÉJÀ (ft-v1017). Michel : « j'ai
       l'impression qu'il n'y a pas d'historique ». Il y en a un maintenant — mais on ne
       rajoute PAS une carte : ft-v547 avait replié le check-in parce que « ça prend trop
       de place », et ce serait défaire cette décision (R30). La courbe se glisse À DROITE
       du bouton « Pourquoi ce score ? », dans une rangée déjà là : ~26 px, zéro carte.
       ⛔ Et elle est MUETTE quand elle n'a rien à dire : moins de 2 jours mesurables, on
       n'affiche rien du tout plutôt qu'une barre solitaire qui ressemble à un bug. */
    let sparkHtml='';
    try{
      const pts=(typeof recupHistorique==='function')?recupHistorique(7):[];
      if(pts.filter(x=>x.score!=null).length>=2)
        sparkHtml='<div style="margin-left:auto;display:flex;align-items:center;gap:7px;">'
          +'<span style="font-size:10px;color:var(--t3);font-weight:700;letter-spacing:.06em;">7 J</span>'
          +_recupSparkline(22)+'</div>';
    }catch(e){}
    detailHtml='<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:5px 7px;font-size:11px;color:var(--t3);align-items:center;">'+fx+'</div>'
      +'<div style="margin-top:9px;display:flex;align-items:center;gap:10px;">'
      /* 👆 ZONE TACTILE — mesurée à 124 × 17 px, c'est-à-dire la hauteur du TEXTE. Le doigt vise
         une ligne de 17 px : on rate, on retape. Le repère d'accessibilité est ~44 px.
         ⭐ ON N'AGRANDIT PAS LE TEXTE, on agrandit la ZONE : `padding` pour la surface tactile,
         `margin` NÉGATIVE de la même quantité pour que l'écran ne bouge pas d'un pixel — le
         libellé reste à sa place, à sa taille, à sa couleur.
         ⛔ LA MARGE HAUTE EST BORNÉE À -9 px, PAS DAVANTAGE, et ce n'est pas un chiffre rond :
         c'est EXACTEMENT le `margin-top:9px` de la rangée, donc l'espace vide au-dessus. Aller
         plus haut ferait déborder la zone sur la ligne des facteurs — *un bouton invisible
         par-dessus un texte qui n'en est pas un* : on taperait « 🏋️ Séance récente −2 » et une
         fiche s'ouvrirait. On prend la place libre, jamais celle d'un voisin. */
      +'<button onclick="openRecoWhy()" style="background:none;border:none;padding:13px 10px;margin:-9px -10px -9px;color:var(--blue);font-size:12px;font-weight:700;font-family:var(--font);cursor:pointer;display:flex;align-items:center;gap:3px;-webkit-tap-highlight-color:transparent;">Pourquoi ce score ?<span style="font-size:12px;">›</span></button>'
      +sparkHtml+'</div>';
    /* ⛔ Le conseil garde EXACTEMENT sa mise en forme : on le déplace, on ne le redessine pas
       (R14 — un comportement copié d'un contexte à un autre peut devenir faux ; ici on ne
       copie rien, on change juste sa place dans la carte). */
    conseilHtml=tipsHtml?'<div style="margin-top:12px;background:var(--bg3);border-radius:10px;padding:9px 11px;font-size:12px;color:var(--t2);line-height:1.5;display:flex;flex-direction:column;gap:5px;">'+tipsHtml+'</div>':'';
  }
  // Bandeau contextuel « gêne du jour » (brique 3B) : une douleur ne fait PAS baisser
  // le chiffre (le corps reste récupéré) — elle prévient juste d'adapter. Adapter, pas interdire.
  let warnHtml='';
  if(detail.dayPains&&detail.dayPains.length){
    const z=detail.dayPains;
    const zTxt=z.length===1?z[0]:z.slice(0,-1).join(', ')+' et '+z[z.length-1];
    warnHtml='<div style="margin-top:10px;background:rgba(234,179,8,.12);border:1px solid rgba(234,179,8,.32);border-radius:10px;padding:9px 11px;font-size:12px;color:var(--t2);line-height:1.5;display:flex;gap:8px;align-items:flex-start;">'
      +'<span style="flex:none;">⚠️</span><span>Gêne signalée aujourd\'hui (<b>'+zTxt+'</b>) : ton corps est récupéré, mais <b>échauffe-toi bien</b> et allège les mouvements qui tirent si besoin. Tu peux t\'entraîner.</span></div>';
  }
  el.innerHTML='<div style="padding:20px;border-radius:20px;background:radial-gradient(130% 100% at 0% 0%,rgba('+accent+',.10),transparent 55%),var(--bg2);box-shadow:inset 0 0 0 1px var(--sep);" class="ft-rise">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;">'
    +(S.ringStyle==='moniteur'
      ? '<div class="rj-haut">AUJOURD\'HUI</div>'   // la pastille « Récup … » disparaît :
                                                  // le libellé sous le chiffre dit déjà la même chose
      : '<div style="font-family:var(--font-cond);font-size:11px;font-weight:700;letter-spacing:.18em;color:var(--t3);">AUJOURD\'HUI</div>'+pillHtml)
    +'</div>'
    // ── VISUEL DE LA RÉCUP — deux apparences au choix (Menu → Apparence) ──
    // 'anneau'   = l'anneau complet (défaut, ft-v636 → 642)
    // 'moniteur' = le chiffre à gauche, jauge ouverte à droite, tracé d'ECG (ft-v645)
    // Les DONNÉES sont les mêmes : seule la mise en forme change.
    +(S.ringStyle==='moniteur'
      ? (score!==null
        ? '<div style="display:flex;align-items:center;gap:14px;margin-top:12px;">'
          +'<div style="flex:1;min-width:0;">'
            +'<div class="rj-num"><span id="rr-num">'+score+'</span><i>/100</i></div>'
            +'<div class="rj-lab">'+heroLabel+'</div>'
          +'</div>'
          // ⚠️ Structure imposée par la technique (voir style.css) : #rj-arcwrap découpe
          // l'arc de 306°, #rj-progwrap le score, chaque enfant creuse le trou.
          +'<div id="rj" onclick="ringReplay()" class="ft-press'+(S.ecgStill?' rj-fige':'')+'" style="--p:'+score+';margin-top:-26px;">'
            +'<div id="rj-arcwrap">'
              +'<div id="rj-creux"></div><div id="rj-piste"></div>'
              +'<div id="rj-progwrap"><div id="rj-prog"></div></div>'
            +'</div>'
            +'<div id="rj-point"></div>'
            +'<div id="rj-ecg"><svg viewBox="0 0 100 40" preserveAspectRatio="none">'
              +'<path pathLength="100" d="M0 20 h4 q2.5 -4 5 0 h4 l2 2.5 l2.5 -15 l2.5 21 l2 -8.5 h4 q3.5 -5.5 7 0 h17'
              +' h4 q2.5 -4 5 0 h4 l2 2.5 l2.5 -15 l2.5 21 l2 -8.5 h4 q3.5 -5.5 7 0 h17"/></svg></div>'
          +'</div></div>'
          +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;margin-top:10px;">'+heroDesc+'</div>'
        : '<div style="margin-top:12px;"><div class="rj-num"><span id="rr-num">—</span></div>'
          +'<div class="rj-lab">'+heroLabel+'</div>'
          +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;margin-top:8px;">'+heroDesc+'</div></div>')
      : ''
     )
    +(S.ringStyle==='moniteur' ? '' :
    // ⚠️ PAS de « + » en tête de cette ligne : à l'intérieur d'un ternaire il devient un
    // plus UNAIRE appliqué à une chaîne, ce qui donne NaN et fait disparaître ce bloc.
    // Bug réel arrivé en prod (ft-v646) : « NaN » s'affichait sur l'Accueil.
    '<div style="display:flex;align-items:center;gap:18px;margin-top:14px;">'
    +(score!==null
      ? '<div id="recup-ring" onclick="ringReplay()" class="ft-press" style="--p:'+score+';">'
        // ⚠️ Structure IMPOSÉE par la technique (voir style.css) : #rr-arcwrap porte le masque
        // conique qui découpe la PART, #rr-arc et #rr-shine portent celui qui creuse le TROU.
        // Ne pas aplatir ces niveaux : sans l'imbrication il faudrait mask-composite,
        // que Safari iOS gère mal.
        +'<div id="rr-track"></div><div id="rr-glint"></div>'
        +'<div id="rr-arcwrap">'
          +'<div id="rr-arc"></div><div id="rr-shine"></div>'
        +'</div>'
        +'<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">'
        +'<span id="rr-num" style="font-family:var(--font-cond);font-size:32px;font-weight:700;color:var(--t1);line-height:1;text-shadow:0 2px 6px rgba(0,0,0,.5);">'+score+'</span>'
        +'<span style="font-size:10px;color:var(--t3);font-weight:700;">/100</span>'
        +'</div></div>'
      : '<div style="flex:none;width:100px;text-align:center;font-family:var(--font-cond);font-size:30px;font-weight:700;color:var(--t3);">—</div>')
    +'<div style="flex:1;min-width:0;"><div style="font-size:16px;font-weight:700;color:var(--t1);">'+heroLabel+'</div>'
    +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;margin-top:3px;">'+heroDesc+'</div></div></div>'
     )
    +detailHtml+warnHtml
    /* ⚡ LE BOUTON NE S'AFFICHE PLUS QUE SI UNE SÉANCE EST OUVERTE (05/09/2026, décision de
       Michel : « garde le bouton que si séance ouverte »).

       ⛔⛔ POURQUOI CETTE FORME-LÀ, ET PAS UN RETRAIT PUR — c'est mesuré, pas supposé. Le FAB
       rouge central appelle **exactement la même fonction** (`startWorkout()`, index.html:1721) :
       pour DÉMARRER, le bouton est un doublon parfait, et le FAB, lui, reste visible sur tous
       les formats. ⚠️ **MAIS il ne dit jamais qu'une séance est en cours** — son libellé est
       figé sur « Démarrer une séance » — et **aucun autre élément de l'Accueil ne le dit** (la
       pastille du haut ne parle que de la synchro Sheets, vérifié).
       👉 ***Le retirer complètement aurait supprimé une INFORMATION, pas un raccourci.*** On
       garde donc exactement ce que le FAB ne sait pas dire, et rien de plus.

       ⭐ Gain : **54 px + sa marge** les jours normaux, c'est-à-dire presque tous. */
    +(hasPending
      // 🎨 D-085 (décision A de Michel, 17/10) : « Reprendre » est une action de SÉANCE → bleu séance (Cobalt), plus le rouge de marque.
      ? '<button onclick="startWorkout()" class="ft-press" style="margin-top:16px;width:100%;height:54px;border-radius:16px;background:var(--sea-fill);box-shadow:0 12px 28px -10px rgba(47,91,255,.55);border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;">'
        +'<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13l0-8Z"/></svg>'
        +'<span style="font-size:16px;font-weight:700;color:#fff;font-family:var(--font);">'+ctaLabel+'</span></button>'
      : '')
    +conseilHtml+oubliHtml+'</div>';
}

/* 🔋 « CE QU'IL TE MANQUE POUR ARRIVER À 100 » (21/08/2026) — l'idée de Michel.
   ⭐ Le score donnait un chiffre sans dire ce qui coûte les points manquants — la seule chose
   sur laquelle on peut agir. On AFFICHE les éléments, on ne décide pas à sa place (R29).
   ⭐⭐ ET ON DIT SON PLAFOND RÉEL quand il est sous 100 : à 48 ans et fumeur, le maximum
   atteignable est 93. *Viser chaque jour un 100 qui n'existe pas, c'est un reproche
   quotidien déguisé en objectif.*
   ⛔ Le ton est FACTUEL et il ne se répète pas : le facteur permanent est nommé une fois, sans
   commentaire et sans conseil de le corriger (Constitution P13). */
function _recoManqueHtml(d){
  if(!d) return '';
  const plaf=(typeof d.plafond==='number')?d.plafond:100;
  const manque=d.manque||[];
  let h='';
  if(plaf<100){
    const noms=(d.plafondFacteurs||[]).map(f=>f.ic+' '+f.label.toLowerCase()).join(' · ');
    /* ⚠️ FORMULATION CORRIGÉE LE 21/08 (le lendemain de ft-v952) : dire « ton maximum est 93 »
       tout court était FAUX. Le bonus de repos (+12 après 4 jours sans séance) peut compenser
       les facteurs permanents, donc 100 reste atteignable — en ne s'entraînant pas. On le dit,
       parce qu'un plafond annoncé trop bas ferait renoncer à un chiffre réellement possible. */
    const abs=(typeof d.plafondAbsolu==='number')?d.plafondAbsolu:plaf;
    h+='<div style="margin-top:14px;background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:11px 13px;">'
      +'<div style="font-size:13px;color:var(--t2);line-height:1.5;">🔒 <b style="color:var(--t1);">Tant que tu t\'entraînes régulièrement, ton maximum est '+plaf+'</b>'+(noms?' — '+noms:'')+'. '
      +'Ces facteurs-là ne se rattrapent pas d\'un jour à l\'autre : ils ne sont pas un retard, ils déplacent la ligne d\'arrivée. '
      +'<span style="color:var(--t3);">Un '+plaf+' chez toi, c\'est un 100.</span>'
      +(abs>plaf?' <span style="color:var(--t3);">(Le bonus de repos peut te porter jusqu\'à '+abs+', mais il faut 4 jours sans séance.)</span>':'')
      +'</div></div>';
  }
  if(manque.length){
    const tot=manque.reduce((a,m)=>a+m.cout,0);
    h+='<div style="margin-top:10px;background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:11px 13px;">'
      +'<div style="font-size:12.5px;color:var(--t3);margin-bottom:7px;">Ce qui te sépare de '+plaf+' aujourd\'hui — <b style="color:var(--t2);">'+tot+' point'+(tot>1?'s':'')+'</b>, du plus lourd au plus léger</div>'
      +manque.map(m=>'<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:4px 0;">'
        +'<span style="font-size:13px;color:var(--t2);">'+m.ic+' '+m.label+'</span>'
        +'<b style="font-size:13px;color:#FF8A72;white-space:nowrap;">−'+m.cout+'</b></div>').join('')
      +'</div>';
  }else if(plaf<100){
    h+='<div style="margin-top:10px;font-size:12.5px;color:var(--green);text-align:center;">✅ Rien ne te sépare de ton maximum aujourd\'hui.</div>';
  }
  h+=_recoQuandHtml(d);
  return h;
}
/* ⏳ « QUAND SERAI-JE AU MAX ? » — Michel : « là on ne sait pas quand on aura récupéré au max ».
   ⛔⛔ ON DONNE UN MOMENT, JAMAIS UN CHIFFRE PROJETÉ. Annoncer « tu seras à 93 jeudi »
   supposerait de connaître les nuits qui n'ont pas encore eu lieu — or le sommeil EST la base du
   score. On rend donc ce qui est exact (la fatigue mécanique) et on NOMME ce qui dépendra
   d'elle, sans le chiffrer (R29 · Principe 18 : ne jamais faire semblant de savoir). */
function _recoQuandHtml(d){
  const p=(typeof projectionRecup==='function')?projectionRecup(d):null;
  if(!p) return '';
  if(p.dejaAuMax){
    return '<div style="margin-top:10px;background:rgba(52,199,89,.08);border:1px solid rgba(52,199,89,.25);border-radius:12px;padding:10px 13px;font-size:12.5px;color:var(--t2);line-height:1.5;">'
      +'⏳ <b style="color:var(--t1);">Ta fatigue d\'entraînement est déjà partie.</b> Ce qui reste dépend de tes nuits et de ta forme du jour.</div>';
  }
  const t=new Date(p.quand);
  const jours=Math.round((new Date(t.toISOString().slice(0,10)+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5);
  const JJ=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  const quandTxt = jours===0?'aujourd\'hui' : jours===1?'demain'
                 : (jours>=2&&jours<=6)?JJ[t.getDay()] : 'le '+t.toISOString().slice(8,10)+'/'+t.toISOString().slice(5,7);
  /* ⛔⛔ LA 2ᵉ BRANCHE EST MORTE AVEC LE FORFAIT (option B, 04/09/2026). `projectionRecup` ne
     rend plus jamais `source:'jours'` : ce chemin annonçait *« le temps que ton enchaînement de
     jours se vide »* pour une règle qui n'existe plus. **Gardé, l'écran aurait expliqué au
     lecteur un mécanisme supprimé** — et c'est le 4ᵉ lecteur de cette règle, après le calcul,
     le conseil et la projection. *Une phrase qui décrit un rouage retiré est pire qu'une phrase
     absente : on la croit.* L'heure reste annoncée, elle est connue à la minute. */
  const heure = ' vers '+t.getHours()+' h';
  const reste = (p.restant||[]).length ? ' Ensuite, il restera '+p.restant.join(' et ')+'.' : '';
  return '<div style="margin-top:10px;background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:11px 13px;">'
    +'<div style="font-size:13px;color:var(--t2);line-height:1.5;">⏳ <b style="color:var(--t1);">Ta fatigue d\'entraînement sera partie '+quandTxt+heure+'</b>'
    +' — c\'est l\'effet de tes séances récentes, il s\'efface en continu.'
    +reste+'</div>'
    +'<div style="font-size:11.5px;color:var(--t3);line-height:1.5;margin-top:6px;">On ne te donne pas un score à l\'avance&nbsp;: il dépendrait de nuits qui n\'ont pas encore eu lieu. Ça, c\'est le moment où <b>la partie mécanique</b> sera revenue à zéro.</div></div>';
}
// ─── « Pourquoi ce score ? » — explication claire de la récup (retour GPT, ft-v564) ──
function openRecoWhy(){
  const d=(typeof calcRecoveryDetail==='function')?calcRecoveryDetail():null;
  const body=document.getElementById('reco-why-body');
  if(!d||d.score==null||!body)return;
  const info=getRecoveryInfo(d.score,d.sansSommeil);
  const factorsHtml=(d.factors||[]).map(f=>{
    const col=f.base?'var(--t2)':(f.val>0?'#34D399':'#FF8A72');
    const valTxt=f.base?(f.val+' /100'):((f.val>0?'+':'')+f.val);
    return '<div style="display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--sep);">'
      +'<span style="font-size:18px;flex:none;line-height:1.3;">'+f.ic+'</span>'
      +'<div style="flex:1;min-width:0;"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;">'
      +'<b style="font-size:13.5px;color:var(--t1);">'+f.label+'</b>'
      +'<b style="font-size:13.5px;color:'+col+';white-space:nowrap;">'+valTxt+'</b></div>'
      +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;margin-top:2px;">'+(f.why||'')+'</div></div></div>';
  }).join('');
  body.innerHTML=
    '<div style="text-align:center;margin:4px 0 2px;"><div style="font-family:var(--font-cond);font-size:42px;font-weight:700;color:'+info.color+';line-height:1;">'+d.score+'<span style="font-size:16px;color:var(--t3);font-weight:700;">/100</span></div>'
    +'<div style="font-size:14px;font-weight:700;color:'+info.color+';margin-top:2px;">'+info.label+'</div></div>'
    +'<div style="font-size:13px;color:var(--t2);line-height:1.5;margin:12px 0 8px;">Ce score estime à quel point ton corps est <b>prêt à s\'entraîner</b> aujourd\'hui (100 = parfaitement frais). Voici ce qui l\'a fait bouger :</div>'
    +factorsHtml
    +_recoHistoHtml()
    +_recoManqueHtml(d)
    +'<div style="margin-top:14px;background:var(--bg3);border-radius:12px;padding:11px 13px;font-size:13px;color:var(--t2);line-height:1.5;">'+info.rec+'</div>'
    +'<div style="margin-top:10px;font-size:11.5px;color:var(--t3);line-height:1.5;text-align:center;">Il se recalcule chaque jour et remonte au fil de la journée. Ce n\'est qu\'un repère — <b>ton ressenti prime toujours</b>.</div>';
  document.getElementById('ov-reco-why').classList.add('open');
}
/* 📉 « CE QUE ÇA DONNAIT LES JOURS D'AVANT » (ft-v1017) — le détail va ICI, pas sur
   l'Accueil : la pop-up ANNONCE, l'aide EXPLIQUE (R25), et cette modale est déjà la
   surface qui explique le score.
   ⭐⭐ LA PHRASE QUI COMPTE EST CELLE DE L'HEURE. Sans elle, quelqu'un comparerait un 44
   relevé le matin à un 56 relevé le soir et croirait avoir progressé — alors que c'est la
   même journée. On DIT donc que tous les points sont pris à la même heure, et laquelle.
   ⛔ Aucun jugement sur la tendance (« tu récupères mieux ! ») : 7 points ne font pas une
   tendance, et l'app ne connaît ni le stress, ni la maladie, ni la vie de la personne
   (R12, R29). On montre les chiffres, elle conclut. */
function _recoHistoHtml(){
  try{
    if(typeof recupHistorique!=='function') return '';
    const pts=recupHistorique(7);
    const connus=pts.filter(p=>p.score!=null);
    if(connus.length<2) return '';                 // rien à comparer → on se tait
    const hh=String(new Date().getHours()).padStart(2,'0');
    const J=['dim','lun','mar','mer','jeu','ven','sam'];
    const lignes=pts.map(p=>{
      const dt=new Date(p.date+'T12:00:00');
      const lbl=(p.date===today())?'auj.':J[dt.getDay()];
      if(p.score==null)
        return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">'
          +'<div style="height:54px;display:flex;align-items:flex-end;"><div style="width:9px;height:4px;border-radius:2px;background:var(--sep);"></div></div>'
          +'<span style="font-size:10px;color:var(--t3);">'+lbl+'</span>'
          +'<span style="font-size:10px;color:var(--t3);">—</span></div>';
      const h=Math.max(6,Math.round((p.score/100)*54));
      const c=(typeof _ringScale==='function')?_ringScale(p.score):'var(--t2)';
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">'
        +'<div style="height:54px;display:flex;align-items:flex-end;"><div style="width:9px;height:'+h+'px;border-radius:3px;background:'+c+';"></div></div>'
        +'<span style="font-size:10px;color:var(--t3);">'+lbl+'</span>'
        +'<span style="font-size:10.5px;color:'+c+';font-weight:700;">'+p.score+'</span></div>';
    }).join('');
    return '<div style="margin-top:16px;background:var(--bg3);border-radius:12px;padding:12px 13px;">'
      +'<div style="font-size:12.5px;font-weight:700;color:var(--t1);margin-bottom:10px;">📉 Tes 7 derniers jours</div>'
      +'<div style="display:flex;align-items:flex-end;gap:4px;">'+lignes+'</div>'
      +'<div style="font-size:11px;color:var(--t3);line-height:1.5;margin-top:10px;">'
      +'Chaque jour est mesuré à <b>'+hh+' h</b>, comme maintenant — ton score monte au fil de la journée, '
      +'donc comparer le matin au soir ne voudrait rien dire. Les jours sans barre sont ceux où l\'app '
      +'n\'avait pas encore de quoi calculer.</div></div>';
  }catch(e){ return ''; }
}
function closeRecoWhy(){const o=document.getElementById('ov-reco-why');if(o)o.classList.remove('open');}

// ─── Coach proactif — petit mot de Milo sur l'Accueil (brique 4) ──────────
// Choisit LE message le plus pertinent du jour à partir des données locales
// (aucun backend). Fermable, jamais 2× le même message le même jour.
// Jour lisible en français pour une date ISO (aujourd'hui / demain / lundi… / le JJ/MM) — ft-v601
function _frDayLabel(dateStr){
  const t=today();
  const diff=Math.round((new Date(dateStr+'T12:00:00')-new Date(t+'T12:00:00'))/864e5);
  if(diff===0)return 'aujourd\'hui';
  if(diff===1)return 'demain';
  const days=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  if(diff>=2&&diff<=6)return days[new Date(dateStr+'T12:00:00').getDay()];
  return 'le '+dateStr.split('-').reverse().slice(0,2).join('/');
}
// ─── MOMENT 2 « Milo se souvient de moi » (docs/PRESENCE-MILO.md — le 2ᵉ moment) ───
// Au RETOUR après une pause, Milo ressort un souvenir tiré de la mémoire existante (source de vérité :
// observations validées + autre sport + objectif) → le retour devient chaleureux au lieu d'un « ça fait X
// jours » froid. 100 % déterministe, LIT le profil, ne stocke rien. Rien en mémoire → message froid (0 régression).
function _miloReturnHints(){
  const out=[];
  ((typeof _validatedObs==='function')?_validatedObs():[]).forEach(o=>{
    // 🛡️ _obsEsc : le fait vient d'un texte écrit par l'IA → échappé car m.txt part dans innerHTML
    const t=_obsEsc((o.fact||o.ask||'').trim()); if(t)out.push('Je me souviens : « '+t+' »');
  });
  const os=S.coachQuiz&&S.coachQuiz.answers&&S.coachQuiz.answers.othersport;
  if(os&&os!=='aucun'){ const lbl=(typeof _OTHERSPORT_LBL!=='undefined'&&_OTHERSPORT_LBL[os])||'un autre sport'; out.push('Je me souviens que tu fais aussi du '+lbl); }
  if(S.goal&&typeof GOAL_LABELS!=='undefined'&&GOAL_LABELS[S.goal]) out.push('Ton objectif « '+GOAL_LABELS[S.goal]+' » est toujours là');
  return out;
}
function _miloReturnHint(){
  const h=_miloReturnHints(); if(!h.length)return null;
  const idx=(new Date(today()+'T12:00:00').getDate())%h.length;   // rotation par jour → on varie l'ouverture
  return h[idx];
}
function _miloMessage(){
  const sess=_seancesTrain().filter(s=>s.date);   // 🚶 sans les activités (`_estAutre`) : la carte parle de SÉANCES
  const tStr=today();
  const lastDate=sess.length?sess.map(s=>s.date).sort().slice(-1)[0]:null;
  const daysSince=lastDate?Math.floor((new Date(tStr+'T12:00:00')-new Date(lastDate+'T12:00:00'))/864e5):null;
  // Séances de la semaine ISO en cours (lundi → dimanche)
  const now=new Date(tStr+'T12:00:00');
  const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));
  const monK=mon.toISOString().slice(0,10);
  const weekCount=[...new Set(sess.map(s=>s.date))].filter(d=>d>=monK).length;
  const rec=(typeof calcRecoveryScore==='function')?calcRecoveryScore():null;
  // Prochaine séance ANNONCÉE à Milo (ft-v601) : cohérence chat ↔ Accueil (« Milo se souvient de moi »).
  // Priorité HAUTE → tant qu'une séance est prévue, Milo ne relance PLUS « ça fait X jours ».
  // ⚠️ La règle « cette annonce tient-elle encore ? » vit dans plannedSession() (state.js) — le chat de
  // Milo lit EXACTEMENT la même (ft-v654). Ne pas la recopier ici : c'est comme ça que l'Accueil et le
  // chat se sont mis à dire deux choses différentes. Ici on ne fait que RENDRE + nettoyer.
  const np=(typeof plannedSession==='function')?plannedSession():null;
  if(np){
    const lab=np.label?(' '+np.label):'';
    // ⚠️ « C'ÉTAIT CELLE-LÀ ? » (ft-v662) — cas réel de Michel : il annonce « bas du corps demain »
    // puis la fait le JOUR MÊME. plannedSession() compare des DATES, pas ce qui a été fait → l'Accueil
    // et Milo continuaient d'annoncer une séance déjà faite. On ne DEVINE pas en rapprochant le libellé
    // des muscles travaillés (ça se tromperait un jour sur deux) : on DEMANDE, en un tap.
    // ⚠️ SEULEMENT « DEMAIN » (ft-v784) — cas réel relevé dans les conversations de Michel :
    // il annonce une séance pour SAMEDI, s'entraîne le MERCREDI, et l'Accueil lui demande
    // « tu avais annoncé une séance Larsen Press pour samedi — c'était celle-là ? ». Non :
    // elle est dans 3 jours. La question n'a de sens que si l'annonce était pour DEMAIN et
    // qu'elle a été avancée d'un jour. Au-delà, on retombe sur « prévue samedi, repose-toi
    // d'ici là », qui est la bonne phrase. Une question absurde ne casse rien — c'est pire :
    // elle démolit le « Milo se souvient de moi » qu'elle était censée servir.
    if(np.days===1&&lastDate===tStr){
      // On MONTRE ce que l'app voit (exercices + région dominante) et la personne tranche —
      // on ne rapproche JAMAIS le libellé tapé (« bas du corps ») des muscles travaillés :
      // ça se tromperait sur les séances mixtes, celles où Michel lui-même hésite (29/07).
      // ⚠️ Tout est FACULTATIF : si l'app ne reconnaît pas les exercices, elle se tait.
      let vu='';
      try{
        const sj=sess.filter(x=>x.date===tStr);
        const noms=[]; sj.forEach(x=>(x.exs||x.exercises||[]).forEach(e=>{
          const n=(e&&e.name||'').trim(); if(n&&noms.indexOf(n)<0)noms.push(n);
        }));
        const mot=(typeof _calSessMixTxt==='function')?_calSessMixTxt(sj[0]):'';
        // le nom d'affichage : on retire le rappel entre parenthèses (« Curl Ischio-jambiers
        // (Leg Curl) ») qui alourdit la phrase sans rien apprendre.
        const court=n=>_obsEsc(n.replace(/\s*\([^)]*\)/g,'').trim()).slice(0,26);
        const liste=noms.slice(0,3).map(court).filter(Boolean).join(', ')+(noms.length>3?'…':'');
        if(liste||mot) vu=[liste,mot].filter(Boolean).join(' — ')+'. ';
      }catch(e){ vu=''; }   // au moindre doute, on n'affiche rien plutôt qu'une bêtise
      return {id:'seance-faite',txt:'Bien joué pour ta séance 💪 '+vu
        +'Tu avais annoncé une séance'+lab+' pour '
        +((typeof _frDayLabel==='function')?_frDayLabel(np.date):np.date)+' — c\'était celle-là ?'};
    }
    if(np.days===0)return {id:'prevu-jour',txt:'C\'est le jour de ta séance'+lab+' 💪 On la prépare ?'};
    const when=(typeof _frDayLabel==='function')?_frDayLabel(np.date):np.date;
    return {id:'prevu',txt:'Séance'+lab+' prévue '+when+' 💪 Je m\'en souviens — repose-toi bien d\'ici là.'};
  }
  /* 📅 LA SÉANCE PRÉVUE QUI N'A PAS EU LIEU (ft-v1050) — AVANT le nettoyage, pas après.
     ⛔⛔ C'est tout le correctif : la ligne juste en dessous effaçait `nextPlanned` EN SILENCE
     dès que la date était passée. Une annonce faite par la personne disparaissait sans qu'un
     mot soit dit. On demande maintenant ce qui s'est passé — une fois, et une seule.
     ⛔ ET ELLE PASSE DEVANT « relance » ET « retour », exprès : sans ça, quelqu'un qui a loupé
     sa séance de mardi lirait *« ça fait 4 jours 👀 on se refait une séance ? »* — une phrase
     qui IGNORE ce qu'il avait annoncé. *Répondre à côté est pire que se taire.* */
  const mq=(typeof seanceManquee==='function')?seanceManquee():null;
  if(mq){
    /* ⚠️ `_frDayLabel` a été écrit pour des dates À VENIR : son cas « jour de la semaine » ne
       couvre que `diff` de 2 à 6, donc une date PASSÉE en sort toujours en « le 26/08 ».
       ⛔ On ne l'élargit PAS pour autant — c'est un helper partagé, et « mercredi » pour une
       date passée se lirait comme le mercredi À VENIR (R2 : on ne change pas le contrat d'une
       fonction commune pour un seul appelant). Seul « hier », qui n'a aucune ambiguïté, est
       ajouté ici, localement. */
    const quand=mq.days===1?'hier':((typeof _frDayLabel==='function')?_frDayLabel(mq.date):mq.date);
    const lab2=mq.label?' « '+_obsEsc(mq.label)+' »':'';
    /* ⛔ LE TON EST LA MOITIÉ DU TRAVAIL. « Pas grave » AVANT la question, pas après : posée
       seule, « qu'est-ce qui s'est passé ? » se lit comme une demande de comptes. Et aucun
       mot sur un rattrapage — *« si elle est loupée elle est loupée »* (Michel). */
    return {id:'seance-manquee',chips:true,
      txt:'Ta séance'+lab2+' prévue '+quand+' n\'a pas eu lieu. Pas grave, ça arrive — '
         +'qu\'est-ce qui s\'est passé ?'};
  }
  if(S.nextPlanned&&S.nextPlanned.date){
    try{S.nextPlanned=null;persist();}catch(e){}  // annonce périmée : on nettoie, on retombe sur la logique normale
  }
  // Priorité : réengagement > relance > récup > lendemain > régularité
  // MOMENT 2 « Milo se souvient de moi » : au retour, un souvenir réchauffe le message (sinon → version froide).
  if(daysSince!==null&&daysSince>=10){
    const hint=_miloReturnHint();
    if(hint)return {id:'retour',txt:'Content de te revoir 👋 '+hint+'. On reprend tranquille — pas de record aujourd\'hui, on remet la machine en route.'};
    return {id:'retour',txt:'Content de te revoir 👋 On reprend tranquille — pas de record aujourd\'hui, on remet la machine en route.'};
  }
  if(daysSince!==null&&daysSince>=4){
    const hint=_miloReturnHint();
    if(hint)return {id:'relance',txt:'Content de te revoir 👋 '+hint+'. On se refait une séance ?'};
    return {id:'relance',txt:'Ça fait '+daysSince+' jours 👀 On se refait une séance aujourd\'hui ?'};
  }
  if(rec!==null&&rec<40&&daysSince!==null&&daysSince>=1)
    return {id:'recup',txt:'Nuit courte ces derniers jours — vise plutôt une séance légère aujourd\'hui, et dors tôt ce soir. 😴'};
  // Relance PROFIL : tant qu'il est incomplet, Milo insiste (c'est ce qui rend ses conseils sur-mesure)
  if(typeof _profileCompletion==='function'){
    const pc=_profileCompletion();
    if(pc.pct<70)
      return {id:'profil',go:'setup',txt:'Prends 2 min pour bien remplir ton profil (rempli à '+pc.pct+'% pour l\'instant) 📋 Plus je te connais — âge, objectif, niveau, morpho… — plus mes conseils sont VRAIMENT faits pour toi. On le complète ?'};
  }
  if(daysSince===1)
    return {id:'lendemain',txt:'Bien joué pour hier 💪 Pense à bien manger et à récupérer aujourd\'hui.'};
  if(weekCount>=3)
    return {id:'regularite',txt:weekCount+' séances cette semaine 🔥 Tu tiens le rythme, continue comme ça !'};
  return null;
}
function _renderMiloCard(){
  const el=document.getElementById('home-milo');if(!el)return;
  const m=_miloMessage();
  if(!m){el.innerHTML='';return;}
  let dism=null;try{dism=JSON.parse(localStorage.getItem('ft4_milo')||'null');}catch(e){}
  if(dism&&dism.date===today()&&dism.id===m.id){el.innerHTML='';return;}
  const name=(typeof COACH_NAME!=='undefined'?COACH_NAME:'Milo');
  window._miloGoTarget=m.go||null;
  el.innerHTML='<div class="milo-card ft-press" onclick="_miloCardTap()">'
    +'<div class="milo-av"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>'
    +'<div style="flex:1;min-width:0;"><div class="milo-name">'+name+'</div><div class="milo-txt">'+m.txt+'</div>'
    +((m.id==='relance'||m.id==='retour')?'<button class="milo-plan ft-press" onclick="event.stopPropagation();_planTomorrow()">📅 J\'y vais demain</button>':'')
    +(m.id==='seance-faite'?'<button class="milo-plan ft-press" onclick="event.stopPropagation();_confirmPlannedDone()">✅ Oui, c\'était celle-là</button>':'')
    +(m.chips?_missedChips():'')
    +'</div>'
    +'<button class="milo-x" onclick="event.stopPropagation();_dismissMilo(\''+m.id+'\')" aria-label="Fermer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>'
    +'</div>';
}
/* 🕰️ LA CARTE DU SOUVENIR (ft-v1039) — la première PORTE de la brique 7.
   ⛔ Elle n'existe que s'il y a un souvenir : le reste du temps, elle ne prend pas un pixel.
   ⛔ Et elle est REFERMABLE pour la journée, comme la carte de Milo — un souvenir qu'on ne peut
      pas faire taire deviendrait une notification (R24).
   ⚠️ `_souvEsc` : le résumé est construit à partir de libellés de zones et de dates, donc de
      données locales — mais il part dans `innerHTML`, alors on échappe quand même. La règle ne
      dépend pas de la confiance qu'on a dans la source du jour. */
function _souvEsc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function _renderSouvenirCard(){
  const el=document.getElementById('home-souvenir'); if(!el) return;
  const s=(typeof _souvenirDuJour==='function')?_souvenirDuJour():null;
  if(!s){ el.innerHTML=''; return; }
  let dism=null; try{dism=JSON.parse(localStorage.getItem('ft4_souv')||'null');}catch(e){}
  const cle=s.type+'|'+s.date;
  if(dism&&dism.date===today()&&dism.cle===cle){ el.innerHTML=''; return; }
  el.innerHTML='<div class="souv-card">'
    +'<div class="souv-ic">🕰️</div>'
    +'<div style="flex:1;min-width:0;">'
      +'<div class="souv-t">Ton histoire sportive</div>'
      +'<div class="souv-txt">'+_souvEsc(s.resume)+'</div>'
      /* ⭐ LA RAISON EST AFFICHÉE, pas seulement calculée : elle dit à la personne POURQUOI ça
         remonte maintenant. Un souvenir dont on ne comprend pas la présence ressemble à du hasard. */
      +'<div class="souv-why">'+_souvEsc(s.raison)+'</div>'
    +'</div>'
    +'<button class="souv-x" onclick="_dismissSouvenir(\''+_souvEsc(cle)+'\')" aria-label="Fermer">'
    +'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'
    +'</div>';
}
function _dismissSouvenir(cle){
  try{localStorage.setItem('ft4_souv',JSON.stringify({date:today(),cle:cle}));}catch(e){}
  _renderSouvenirCard();
}

// Fix déterministe (ft-v616) : « Milo me relance alors que je vais au sport demain ». Le chat→Accueil (ft-v601)
// dépend de Milo qui émet un marqueur caché (pas fiable). Ici un bouton pose directement la séance de demain.
function _planTomorrow(){
  try{
    const d=new Date(today()+'T12:00:00'); d.setDate(d.getDate()+1);
    S.nextPlanned={date:d.toISOString().slice(0,10),label:''};
    persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
    if(typeof _renderMiloCard==='function')_renderMiloCard();
    if(typeof toast==='function')toast('Noté 💪 Séance prévue demain — je te laisse tranquille d\'ici là.','success');
  }catch(e){}
}
// « Oui, c'était celle-là » : l'annonce est honorée, on la retire (ft-v662).
// C'est la PERSONNE qui tranche — l'app ne déduit rien du libellé. Fermer la carte
// avec la croix vaut « non, elle tient toujours » : l'annonce reste, on ne redemande
// pas aujourd'hui, et la question ne peut revenir qu'un jour où tu t'entraînes.
function _confirmPlannedDone(){
  try{
    S.nextPlanned=null;
    persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
    if(typeof _renderMiloCard==='function')_renderMiloCard();
    if(typeof toast==='function')toast('Noté 👍 Séance faite, je la retire de tes prévisions.','success');
  }catch(e){}
}
/* 📅 LES PASTILLES DE RAISON (ft-v1050)
   ⭐ R13 : AUCUNE brique nouvelle. `.ck-opt` est la pastille du check-in (icône + mot), déjà
   dessinée, déjà testée sur mobile, déjà accessible. On lui passe un emoji au lieu des barres.
   ⛔ Et l'ordre vient de Michel, pas d'un classement : *« fatigue, travail, empêchement »*
   sont ses mots, dans son ordre. Le corps et « pas la tête à ça » complètent. */
function _missedChips(){
  const R=(typeof MISSED_RAISONS!=='undefined')?MISSED_RAISONS:[];
  if(!R.length)return '';
  /* ⚠️ `.ds-row` — le conteneur RÉEL des pastilles du check-in. Mon 1ᵉʳ jet écrivait
     `.ck-row`, qui n'existe nulle part : aucune erreur, aucun test rouge, juste une rangée
     sans mise en forme. *Une classe inventée ne se signale jamais toute seule.* */
  return '<div class="ds-row" style="margin-top:9px;margin-bottom:0;gap:5px;" onclick="event.stopPropagation();">'
    +R.map(r=>'<button class="ck-opt" style="--ck:var(--t3);padding:7px 2px;" '
      +'onclick="_missedAnswer(\''+r.id+'\')" aria-label="'+_obsEsc(r.mot)+'">'
      +'<span style="font-size:17px;line-height:1;">'+r.emo+'</span>'
      +'<span class="ck-opt-l">'+_obsEsc(r.mot)+'</span></button>').join('')
    +'</div>';
}
/* ⛔ UN SEUL ENDROIT ÉCRIT (R2) — la réponse ET la fermeture passent par ici.
   ⚠️ `raison:null` est un état PLEIN, pas un trou : fermer la carte sans répondre veut dire
   « je ne veux pas le dire », et c'est une réponse légitime. On garde alors le FAIT (la séance
   n'a pas eu lieu) sans inventer de motif — R29 : quand on ne sait pas, on se tait. */
function _missedRecord(raison){
  try{
    const mq=(typeof seanceManquee==='function')?seanceManquee():null;
    if(!mq)return null;
    S.missedLog=(S.missedLog||[]).concat([{date:mq.date,label:mq.label||'',raison:raison||null,repondu:today()}]).slice(-12);
    S.nextPlanned=null;                    // l'annonce est close : elle ne reviendra pas
    persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
    return mq;
  }catch(e){return null;}
}
function _missedAnswer(id){
  const mq=_missedRecord(id);
  if(typeof _renderMiloCard==='function')_renderMiloCard();
  if(!mq)return;
  /* ⛔ LE RETOUR NE COMMENTE PAS, IL ACCUSE RÉCEPTION. Pas de « tu te rattraperas », pas de
     « ce n'est rien » condescendant : on note, et on passe à autre chose (R24, P13). */
  const p=(typeof missedRaisonPhrase==='function')?missedRaisonPhrase(id):'';
  if(typeof toast==='function')toast('Noté'+(p?' : '+p:'')+' 👍 On repart de maintenant.','success');
}
function _dismissMilo(id){
  /* ⛔ R15 — TOUT CHEMIN DE FERMETURE POSE SON MARQUEUR. La croix sur la carte « séance
     manquée » doit CLORE la question : sinon elle revient demain, après-demain, et une
     question qu'on ne peut pas faire taire devient un reproche. */
  if(id==='seance-manquee'){ _missedRecord(null); }
  try{localStorage.setItem('ft4_milo',JSON.stringify({date:today(),id}));}catch(e){}
  const el=document.getElementById('home-milo');if(el)el.innerHTML='';
}
// ─── Observation de Milo à valider (Dossier Athlète, brique 5A) ───
function _obsEsc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function _renderObsCard(){
  const el=document.getElementById('home-obs');if(!el)return;
  const name=(typeof COACH_NAME!=='undefined'?COACH_NAME:'Milo');
  const avatar='<div class="milo-av"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>';
  // 1. Une observation DÉJÀ posée (on finit ce qui est commencé).
  let o=(typeof _pendingObs==='function')?_pendingObs():null;
  if(!o){
    // 2. CONTEXTUEL (profil vivant) : écart déclaré/réalisé (ex. fréquence) → PRIORITAIRE, passe outre le plafond hebdo.
    const cx=(typeof _pendingFreqContext==='function')?_pendingFreqContext():null;
    if(cx){
      el.style.padding='14px 14px 0';
      const ask=cx.dir==='up'
        ? "J'ai l'impression que tu t'entraînes plutôt <b>"+_obsEsc(cx.observedLabel)+"</b> par semaine ces temps-ci — j'avais noté <b>"+_obsEsc(cx.declaredLabel)+"</b>. Ça a changé ?"
        : "On dirait que tu t'entraînes plutôt <b>"+_obsEsc(cx.observedLabel)+"</b> par semaine en ce moment — j'avais noté <b>"+_obsEsc(cx.declaredLabel)+"</b>. C'est le nouveau rythme ?";
      el.innerHTML='<div class="obs-card">'
        +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' — petite vérification 😊</div></div>'
        +'<div class="obs-txt">'+ask+'</div>'
        +'<div class="obs-btns">'
        +'<button class="obs-yes ft-press" onclick="applyFreqContext(\''+_obsEsc(cx.observed)+'\')">Oui, mets à jour</button>'
        +'<button class="obs-no ft-press" onclick="dismissFreqContext(\''+_obsEsc(cx.observed)+'\')">Non, garde comme ça</button>'
        +'</div></div>';
      return;
    }
    // 2 bis. CONTEXTUEL : style observé (force/hypertrophie) ≠ objectif déclaré → Milo CONSTATE et DEMANDE
    //         (⚠️ « observé ≠ intention » : jamais de bascule auto de l'objectif — l'utilisateur décide).
    const sx=(typeof _pendingStyleContext==='function')?_pendingStyleContext():null;
    if(sx){
      el.style.padding='14px 14px 0';
      const ask="J'observe que ton entraînement ressemble plutôt à du <b>"+_obsEsc(sx.styleLabel)+"</b>, alors que ton objectif est « <b>"+_obsEsc(sx.goalLabel)+"</b> ». Souhaites-tu passer sur « <b>"+_obsEsc(sx.newGoalLabel)+"</b> » ? (ça n'a rien d'obligatoire)";
      el.innerHTML='<div class="obs-card">'
        +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' — petite observation 😊</div></div>'
        +'<div class="obs-txt">'+ask+'</div>'
        +'<div class="obs-btns">'
        +'<button class="obs-yes ft-press" onclick="applyStyleContext(\''+_obsEsc(sx.newGoal)+'\',\''+_obsEsc(sx.observed)+'\')">Oui, mets à jour</button>'
        +'<button class="obs-no ft-press" onclick="dismissStyleContext(\''+_obsEsc(sx.observed)+'\')">Non, garde comme ça</button>'
        +'</div></div>';
      return;
    }
    // 3. Mode COMPLÉTER (profil vivant) : un champ de base manquant → PRIORITAIRE sur une nouvelle observation.
    const gap=(typeof _pendingGap==='function')?_pendingGap():null;
    if(gap){
      el.style.padding='14px 14px 0';
      const opts=gap.options.map(op=>'<button class="gap-opt ft-press" onclick="fillGap(\''+gap.field+'\',\''+_obsEsc(op[0])+'\')">'+_obsEsc(op[1])+'</button>').join('');
      el.innerHTML='<div class="obs-card">'
        +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' — pour mieux te conseiller</div></div>'
        +'<div class="obs-txt">'+_obsEsc(gap.ask)+'</div>'
        +'<div class="gap-opts">'+opts+'</div>'
        +'<button class="gap-later ft-press" onclick="skipGap(\''+gap.field+'\')">Plus tard</button>'
        +'</div>';
      return;
    }
    // 4. Mode ENRICHIR (profil vivant) : une info non déductible des données (ex. un autre sport) que Milo DEMANDE.
    const enr=(typeof _pendingEnrich==='function')?_pendingEnrich():null;
    if(enr){
      el.style.padding='14px 14px 0';
      const opts=enr.options.map(op=>'<button class="gap-opt ft-press" onclick="fillEnrich(\''+enr.field+'\',\''+_obsEsc(op[0])+'\')">'+_obsEsc(op[1])+'</button>').join('');
      el.innerHTML='<div class="obs-card">'
        +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' — pour mieux te connaître</div></div>'
        +'<div class="obs-txt">'+_obsEsc(enr.ask)+'</div>'
        +'<div class="gap-opts">'+opts+'</div>'
        +'<button class="gap-later ft-press" onclick="skipEnrich(\''+enr.field+'\')">Plus tard</button>'
        +'</div>';
      return;
    }
    // 5. Mode CONFIRMER (profil vivant) : une info ENCORE là mais ANCIENNE → on la re-valide en douceur.
    //    « Oui » ne change RIEN (rafraîchit juste la date) ; « Non » → bascule vers Compléter/Enrichir.
    const cf=(typeof _pendingConfirm==='function')?_pendingConfirm():null;
    if(cf){
      el.style.padding='14px 14px 0';
      const ask=(typeof _confirmPromptOf==='function')?_confirmPromptOf(cf.field,cf.label):("C'est toujours d'actualité : "+cf.label+" ?");
      el.innerHTML='<div class="obs-card">'
        +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' — petite vérification 😊</div></div>'
        +'<div class="obs-txt">'+_obsEsc(ask)+'</div>'
        +'<div class="obs-btns">'
        +'<button class="obs-yes ft-press" onclick="confirmField(\''+cf.field+'\')">Oui, toujours</button>'
        +'<button class="obs-no ft-press" onclick="unconfirmField(\''+cf.field+'\')">Non, ça a changé</button>'
        +'</div>'
        +'<button class="gap-later ft-press" onclick="skipConfirm(\''+cf.field+'\')">Plus tard</button>'
        +'</div>';
      return;
    }
    // 6. Sinon, proposer une observation dérivée des données.
    try{if(typeof maybeProposeObservation==='function')maybeProposeObservation();}catch(e){}
    o=(typeof _pendingObs==='function')?_pendingObs():null;
  }
  if(!o){el.innerHTML='';el.style.padding='0';return;}
  el.style.padding='14px 14px 0';
  el.innerHTML='<div class="obs-card">'
    +'<div class="obs-head">'+avatar+'<div class="obs-lead">'+name+' a une petite question…</div></div>'
    +'<div class="obs-txt">'+_obsEsc(o.ask||o.text||'')+'</div>'
    +'<div class="obs-btns">'
    +'<button class="obs-yes ft-press" onclick="validateObs(\''+o.id+'\')">Oui, c\'est vrai</button>'
    +'<button class="obs-no ft-press" onclick="rejectObs(\''+o.id+'\')">Pas vraiment</button>'
    +'</div></div>';
}
// ─── État du jour (Dossier Athlète, brique 3B) — capture légère & optionnelle ───
// énergie du jour + douleurs du jour (zones). Ponctuel : repart à zéro chaque jour.
// Nourrit Milo (dosage) + le Gardien (protège une douleur DU JOUR en priorité).
// [zone, libellé, latéral?] — latéral = peut avoir un côté (gauche/droite/les deux).
const _DAY_ZONES=[['epaule','Épaule',1],['trapeze','Trapèze',1],['cervicales','Nuque',0],['pectoraux','Pectoraux',1],['dorsaux','Dorsaux',1],['biceps','Biceps',1],['triceps','Triceps',1],['avantbras','Avant-bras',1],['coude','Coude',1],['poignet','Poignet',1],['lombaires','Bas du dos',0],['abdos','Abdos',0],['hanche','Hanche',1],['fessier','Fessier',1],['cuisse','Cuisse',1],['ischio','Ischio',1],['adducteur','Adducteur',1],['genou','Genou',1],['mollet','Mollet',1],['cheville','Cheville',1]];
const _DAY_ENERGY=['😴','😐','🙂','⚡']; // 0=très fatigué → 3=plein d'énergie
const _DAY_MOOD=['😔','😕','🙂','😄'];   // 0=moral bas → 3=excellent moral (accompagnement, PAS un diagnostic — Constitution Principe 17)
function _dayZoneLat(z){const e=_DAY_ZONES.find(x=>x[0]===z);return e?!!e[2]:false;}
function _dayZoneLbl(z){const e=_DAY_ZONES.find(x=>x[0]===z);return e?e[1]:z;}
function _dayState(){
  const t=today();
  if(!S.dayState||S.dayState.date!==t)S.dayState={date:t,energy:null,mood:null,pains:[],note:''};
  return S.dayState;
}
/* 🕰️ BRIQUE 7 — « TON HISTOIRE SPORTIVE » : LE SOUVENIR (27/08/2026, ft-v1039)
   Michel : *« la brique 7, ah bah oui c'est super important »*.

   ⛔⛔ ÉTAT MESURÉ AVANT DE COMMENCER : `socle seul, porte 0`. `S.dayStateLog` existe depuis des
   mois — son commentaire dans `state.js` dit littéralement *« brique 7 »* — et **rien ne le
   relit**. La donnée s'accumulait pour personne.

   ⚠️⚠️ ET LE DÉCLENCHEUR ÉVIDENT EST INJOUABLE, il fallait le mesurer avant d'écrire une ligne :
   la fiche de conception (19/07) met l'**anniversaire** en premier (*« il y a un an aujourd'hui »*).
   Or **l'app est née le 17/06/2026** — personne n'a un an d'historique, et ça ne se déclencherait
   **jamais**. *Un comportement qui ne peut pas s'observer n'est pas construit, il est écrit* (R3).
   👉 On commence donc par le **CONTEXTUEL**, qui marche avec deux mois de données.

   ⭐ LE SOUVENIR EST L'OBJET MÉTIER DE LA FICHE, pas une phrase : `{type, date, resume, lien,
   raison}`. ⛔⛔ **La `raison` n'est pas décorative — c'est LE garde-fou « moins mais mieux » :
   un souvenir sans raison ne remonte pas.** C'est ce qui empêche la brique de devenir un flux
   d'anecdotes.

   ⛔ IL DÉCRIT, IL NE PRESCRIT JAMAIS (Constitution P14, « miroir jamais prophète »). *« Elle
   avait disparu au bout de 5 jours »* est un fait ; *« ça devrait passer en 5 jours »* est une
   prédiction, et on n'en fait pas — surtout sur une douleur.
   ⛔ ET IL NE DÉPLACE RIEN : il vit dans sa propre carte, sous la carte proactive, et cette carte
   n'existe QUE les jours où il y a quelque chose à dire (R24 : informer sans encombrer). */
const SOUVENIR_MIN_JOURS = 14;    // en deçà, ce n'est pas un souvenir : c'est la semaine en cours
const SOUVENIR_MAX_JOURS = 730;   // au-delà, `dayStateLog` ne garde plus (garde-fou de taille)

/* ⛔ UN SEUL PROPRIÉTAIRE de « cette douleur est-elle déjà venue ? » — sinon la carte et un futur
   message de Milo répondraient un jour différemment sur le même fait (R2). */
function _souvenirDouleur(refTs){
  try{
    const auj=(typeof today==='function')?today(refTs):null;
    if(!auj) return null;
    const dj=(S.dayState&&S.dayState.date===auj)?S.dayState:null;
    const zonesAuj=((dj&&dj.pains)||[]).map(p=>p&&p.zone).filter(Boolean);
    if(!zonesAuj.length) return null;                 // aucune douleur aujourd'hui → rien à relier
    const log=(S.dayStateLog||[]).filter(e=>e&&e.date&&e.date<auj);
    if(!log.length) return null;
    const jours=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
    let best=null;
    zonesAuj.forEach(z=>{
      // Les jours PASSÉS où cette zone était douloureuse, du plus récent au plus ancien.
      const eux=log.filter(e=>(e.pains||[]).some(p=>p&&p.zone===z)).sort((a,b)=>a.date<b.date?1:-1);
      if(!eux.length) return;
      const dernier=eux[0];
      const ecart=jours(dernier.date,auj);
      /* ⛔ TROP RÉCENT = CE N'EST PAS UN SOUVENIR : une douleur d'avant-hier, la personne s'en
         souvient très bien. Le lui « rappeler » serait du bruit, et ferait passer la brique pour
         un compteur (R19). */
      if(!(ecart>=SOUVENIR_MIN_JOURS && ecart<=SOUVENIR_MAX_JOURS)) return;
      /* ⭐ COMBIEN DE TEMPS ÇA AVAIT DURÉ — c'est le fait qui a de la valeur, et il se calcule :
         on remonte les jours CONSÉCUTIFS notés où la zone apparaissait encore.
         ⚠️ On ne compte que les jours RENSEIGNÉS : un trou dans le journal n'est pas une guérison,
         et on ne comble pas un trou par une supposition (R29). */
      const dates=eux.map(e=>e.date).sort();
      let debut=dernier.date;
      for(let i=dates.length-1;i>0;i--){
        const d1=dates[i-1], d2=dates[i];
        if(jours(d1,d2)<=3 && d2<=dernier.date) debut=d1; else if(d2<=dernier.date) break;
      }
      const duree=jours(debut,dernier.date)+1;
      const nbFois=eux.length;
      const cand={zone:z, date:dernier.date, debut:debut, ecart:ecart, duree:duree, nbFois:nbFois};
      // Le plus ANCIEN écart gagne : c'est celui dont on se souvient le moins.
      if(!best || cand.ecart>best.ecart) best=cand;
    });
    if(!best) return null;
    const lbl=(typeof _dayZoneLbl==='function')?_dayZoneLbl(best.zone):best.zone;
    const fdate=s=>s.split('-').reverse().slice(0,2).join('/');
    const moisFr=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    const enLettres=s=>{const p=s.split('-');return (+p[2])+' '+moisFr[(+p[1])-1];};
    /* ⛔ LE RÉSUMÉ EST DESCRIPTIF, ET IL DIT SA PROPRE LIMITE : « sur les jours que tu avais
       notés ». Sans ça, « 5 jours » se lirait comme une mesure médicale (P14/P22). */
    /* ⛔ LA ZONE EN TÊTE, ET C'EST UNE DÉCISION DE LANGUE, pas de mise en page : « une douleur
       genou » et « une douleur bas du dos » sont faux, et la préposition change selon la zone
       (AU genou, À L'épaule, AUX pectoraux, À LA nuque). Une table de prépositions serait une
       2ᵉ source à tenir à jour à côté de `_DAY_ZONES` (R2). Mettre la zone devant supprime le
       problème au lieu de le gérer — et elle se repère mieux à l'œil. */
    const resume = best.duree>1
      ? lbl + ' : tu avais déjà noté cette douleur à partir du ' + enLettres(best.debut)
        + ' — elle apparaissait sur ' + best.duree + ' jours parmi ceux que tu avais notés.'
      : lbl + ' : tu avais déjà noté cette douleur le ' + enLettres(best.date) + '.';
    return {
      type   : 'contextuel',
      date   : best.date,
      resume : resume,
      lien   : 'Tu l\'as notée à nouveau aujourd\'hui.',
      /* ⛔⛔ LA RAISON — sans elle, pas de souvenir. Elle dit pourquoi MAINTENANT et pas hier. */
      raison : 'C\'était il y a ' + (best.ecart>=60 ? Math.round(best.ecart/30)+' mois' : best.ecart+' jours')
               + (best.nbFois>1 ? ', et ce n\'est pas la première fois' : ''),
      _z:best.zone, _ecart:best.ecart, _duree:best.duree, _nbFois:best.nbFois
    };
  }catch(e){ return null; }   // jamais bloquant : un souvenir est un plus, pas une fonctionnalité
}

/* ⭐ LE POINT D'ENTRÉE de la brique — un seul souvenir à la fois (« moins mais mieux »).
   Les autres déclencheurs de la fiche (anniversaire, demandé) viendront ici, dans cet ordre de
   priorité, quand la donnée les rendra jouables. */
function _souvenirDuJour(refTs){
  const s=_souvenirDouleur(refTs);
  if(!s || !s.raison) return null;   // ⛔ un souvenir sans RAISON ne remonte pas (fiche 19/07)
  return s;
}

// Historise le check-in du jour : upsert de S.dayState (aujourd'hui) dans S.dayStateLog, pour ne plus l'effacer chaque nuit (brique 7).
function _saveDayStateToLog(){
  const d=S.dayState;if(!d||!d.date)return;
  const empty=(d.energy==null&&d.mood==null&&!(d.pains&&d.pains.length)&&!(d.note&&d.note.trim()));
  S.dayStateLog=S.dayStateLog||[];
  const i=S.dayStateLog.findIndex(e=>e&&e.date===d.date);
  if(empty){ if(i>=0)S.dayStateLog.splice(i,1); return; } // jour vidé → on retire l'entrée
  const entry={date:d.date,energy:d.energy,mood:d.mood,pains:JSON.parse(JSON.stringify(d.pains||[])),note:d.note||''};
  if(i>=0)S.dayStateLog[i]=entry; else S.dayStateLog.push(entry);
  if(S.dayStateLog.length>800)S.dayStateLog=S.dayStateLog.slice(-800); // garde-fou taille (~2 ans)
}
function setDayEnergy(v){const d=_dayState();d.energy=(d.energy===v?null:v);_saveDayStateToLog();persist();_renderDayStateCard();try{_renderHomeHero();}catch(e){}}
function setDayMood(v){const d=_dayState();d.mood=(d.mood===v?null:v);_saveDayStateToLog();persist();_renderDayStateCard();} // moral : nourrit l'accompagnement de Milo, ne touche PAS au score de forme physique
function toggleDayPain(z){const d=_dayState();const i=(d.pains||[]).findIndex(p=>p&&p.zone===z);if(i>=0)d.pains.splice(i,1);else{d.pains=d.pains||[];d.pains.push({zone:z,side:_dayZoneLat(z)?'both':null});}_saveDayStateToLog();persist();_renderDayStateCard();try{_renderHomeHero();}catch(e){}}
function setDayPainSide(z,side){const d=_dayState();const p=(d.pains||[]).find(x=>x&&x.zone===z);if(!p)return;p.side=side;_saveDayStateToLog();persist();_renderDayStateCard();try{_renderHomeHero();}catch(e){}}
// Check-in du jour = sommeil + énergie/moral/douleur regroupés en UNE carte, repliée par défaut (désencombre l'Accueil).
// ⚠️ On regroupe l'AFFICHAGE, pas les logiques : le sommeil nourrit le score de récup, l'énergie/moral/douleur NON (ft-v472/473).
/* ⤵️ LES BLOCS QUI SE REPLIENT ET DONT LE PLI SURVIT À LA FERMETURE DE L'APP.
   ⛔⛔ UN SEUL PROPRIÉTAIRE DE LA QUESTION (R2), et il est devenu générique le 05/09/2026 au soir
   quand le bloc « Apparence » du menu a eu le même besoin : deux mécanismes de pli identiques
   auraient divergé — *le premier qui gagne un correctif le garde pour lui seul*. Le rendu ne lit
   jamais `localStorage` directement, sinon le jour où une clé change il faut la chasser partout.
   ⛔ REPLI SÛR, et c'est toute la subtilité : tout ce qui n'est pas exactement « 0 » compte comme
   DÉPLIÉ. Un stockage vide, illisible ou bloqué (navigation privée) doit rendre le comportement
   d'AVANT — jamais un écran amputé que personne n'a demandé (R29).
   ⚠️ `_ceMoisOuvert` et `toggleCeMois` GARDENT leurs noms : ils sont appelés depuis le HTML rendu
   et épinglés par le banc. Ils délèguent, ils ne dupliquent pas. */
function _pliOuvert(cle){ try{ return localStorage.getItem(cle)!=='0'; }catch(e){ return true; } }
function _pliBascule(cle){
  const ouvert=_pliOuvert(cle);
  try{ localStorage.setItem(cle, ouvert?'0':'1'); }catch(e){}
  return !ouvert;
}
function _ceMoisOuvert(){ return _pliOuvert('ft4_cemois'); }
function toggleCeMois(){
  _pliBascule('ft4_cemois');
  try{ renderHome(); }catch(e){}
}
/* ⤵️ « APPARENCE » DU MENU (05/09/2026) — même état, autre MÉCANIQUE, et c'est la nuance :
   « CE MOIS » est reconstruit par `renderHome()`, alors que le menu est du HTML STATIQUE. Ici on
   ne re-rend rien, on montre/cache — d'où `hidden` plutôt qu'un rendu conditionnel.
   ⛔ On partage donc ce qui divergerait (la lecture/écriture de l'état, R2) et pas ce qui n'a
   rien à voir (la façon d'afficher). *Mutualiser le mécanisme d'affichage aurait forcé le menu
   à se re-rendre pour rien.*
   ⚠️ `el.hidden` et non `style.display` : le bloc porte déjà des styles en ligne, et un
   `display:''` remis à la main ne rendrait pas forcément la valeur d'origine. */
function _apparenceOuverte(){ return _pliOuvert('ft4_apparence'); }
function _appliquerPliApparence(){
  const corps=document.getElementById('appr-corps'), chev=document.getElementById('appr-chev');
  if(!corps) return;                       // le menu n'est pas dans le DOM : rien à faire
  const ouvert=_apparenceOuverte();
  corps.hidden=!ouvert;
  if(chev) chev.style.transform = ouvert ? 'rotate(90deg)' : '';
}
function toggleApparence(){ _pliBascule('ft4_apparence'); _appliquerPliApparence(); }
let _checkinOpen=false; // par session (non persisté)
function toggleCheckin(){_checkinOpen=!_checkinOpen;_renderDayStateCard();try{if(typeof renderLogSleep==='function')renderLogSleep();}catch(e){}}
/* ⤴️ REPLIER LE CHECK-IN APRÈS AVOIR ENREGISTRÉ (18/08/2026, retour Michel : « le check-in du
   jour ne se ferme pas quand on a enregistré »). Le bouton « Enregistrer » du sommeil est le
   DERNIER élément de la carte : une fois qu'on l'a touché, on a fini de la remplir. Elle se
   replie donc sur son résumé, comme si on avait tapé le chevron.
   ⚠️ Rien d'autre ne ferme la carte : l'énergie, le moral et les douleurs sont des boutons à
   un appui (aucun « enregistrer »), et on peut vouloir en toucher plusieurs à la suite. */
function closeCheckin(){ if(!_checkinOpen)return; _checkinOpen=false; _renderDayStateCard();
  try{ if(typeof renderLogSleep==='function')renderLogSleep(); }catch(e){} }
function _checkinSummary(){
  const d=_dayState();
  /* ⭐ MÊME PROPRIÉTAIRE QUE LE SCORE (30/08, R2) : sans ça, la tuile annoncerait la durée SAISIE
     pendant que le score du dessus est calculé sur la durée MESURÉE — deux chiffres pour la même
     nuit, dans le même écran. Et « à noter » s'afficherait alors qu'on connaît déjà la durée. */
  const ts=(typeof _nuit==='function')?_nuit(today()):(S.sleepLog||[]).find(e=>e.date===today());
  const nPain=(d.pains||[]).length;
  if(d.energy==null&&d.mood==null&&!(ts&&ts.hours)&&!nPain)return ''; // rien renseigné → invite complète
  const parts=[(ts&&ts.hours)?('😴 '+String(ts.hours).replace('.',',')+'h'):'😴 à noter'];
  if(d.energy!=null)parts.push(_DAY_ENERGY[d.energy]+' énergie');
  if(d.mood!=null)parts.push(_DAY_MOOD[d.mood]+' moral');
  let s=parts.join(' · ');
  if(nPain)s+='  ·  ⚠️ '+nPain+' gêne'+(nPain>1?'s':'');
  return s;
}
// ── Les 3 tuiles du check-in replié (ft-v650, conception Michel) ────────────
// Une icône + 4 traits de niveau, dans la couleur de l'icône. Remplace le résumé
// en texte : on lit son état d'un coup d'œil, sans lire.
// ⚠️ 4 traits et pas 5 : les trois échelles de l'app ont 4 niveaux (sommeil
// Mauvais→Excellent, énergie 😴→⚡, moral 😔→😄). Un 5e trait qui ne se remplit
// jamais donne l'impression qu'il manque toujours quelque chose.
const _CK_LIT='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="CUR" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M2 16h20"/><path d="M6 10V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3"/></svg>';
const _CK_ECL='<svg width="23" height="23" viewBox="0 0 24 24" fill="CUR" stroke="none"><path d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13l0-8Z"/></svg>';
function _ckVisage(c,niv){
  const bouche = niv==null ? '<path d="M8.4 15h7.2"/>'
    : niv>=2 ? '<path d="M8 14.6a5 5 0 0 0 8 0"/>'
    : niv===1 ? '<path d="M8.4 15h7.2"/>'
    : '<path d="M8 16a5 5 0 0 1 8 0"/>';
  return '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="'+c+'" stroke-width="1.9" stroke-linecap="round">'
    +'<circle cx="12" cy="12" r="9.2"/><circle cx="8.8" cy="10" r=".9" fill="'+c+'" stroke="none"/>'
    +'<circle cx="15.2" cy="10" r=".9" fill="'+c+'" stroke="none"/>'+bouche+'</svg>';
}
function _ckTuile(ico,coul,niv,val,lgd){
  // niv = 0..3 (ou null si rien noté) -> niv+1 traits allumés.
  // Le relief vit dans style.css (.ck-b / .ck-ico / .ck-tuile) : --ck porte la couleur.
  const n = niv==null ? 0 : Math.max(0,Math.min(4,niv+1));
  let j=''; for(let i=0;i<4;i++) j+='<i class="ck-b'+(i<n?' on':'')+'"></i>';
  /* 📏 TROIS ÉTAGES AU LIEU DE QUATRE (05/09/2026) — Michel : « essaye de diminuer la taille du
     checking en hauteur ». ⭐ MESURÉ AVANT DE TOUCHER : la tuile faisait 94 px pour **57 px de
     contenu réel** — 37 px de blancs. ⛔ Et resserrer les marges ne rendait que **9 px** sur la
     carte : *la graisse n'était pas dans les marges, elle était dans la DISPOSITION*. L'icône
     passe donc À CÔTÉ de la valeur au lieu d'être au-dessus : une rangée disparaît.
     ⛔ RIEN N'EST SUPPRIMÉ — icône, jauge à 4 traits, valeur et légende sont tous là. *On gagne
     de la place en rangeant, jamais en jetant de l'information* (R24).
     ⚠️ LA TUILE EST UNE CIBLE TACTILE : on la garde au-dessus de **44 px** (le minimum d'Apple),
     et un témoin le figera — sinon le prochain qui « gagne encore 10 px » la rend intappable. */
  /* 🔇 LE MOT SOUS LA TUILE A DISPARU (05/09/2026) — Michel : « je pense que les mots sommeil,
     énergie et moral on peut les supprimer, c'est logique avec les emojis ». ⭐ Mesuré : carte
     **130 → 112 px**, tuile **67 → 49** — et **157 → 112 sur la journée**.
     ⛔⛔ MAIS L'INFORMATION N'EST PAS PERDUE, ELLE CHANGE DE CANAL. La légende devient
     l'`aria-label` de la tuile : *un mot retiré de l'ÉCRAN ne doit pas disparaître pour un
     LECTEUR D'ÉCRAN*. Sans ça, une personne qui n'a que la voix entendrait « 8,3 h » sans jamais
     savoir de quoi il s'agit — et c'est une perte que rien n'aurait signalée.
     ⛔ `title` en plus : sur un appareil qui le supporte, un appui long redonne le mot. */
  return '<div class="ck-tuile" role="img" aria-label="'+lgd+' : '+val+'" title="'+lgd+'"'
    +' style="--ck:'+coul+';'+(niv==null?'':'--ck-glow:'+coul+';')+'">'
    +'<div class="ck-haut">'
      +'<div class="ck-ico">'+ico+'</div>'
      +'<div style="font-size:12px;font-weight:700;color:'+(niv==null?'var(--t3)':coul)+';white-space:nowrap;">'+val+'</div>'
    +'</div>'
    +'<div style="display:flex;gap:3px;">'+j+'</div>'
    +'</div>';
}
function _ckTuiles(){
  const d=_dayState();
  const ts=(typeof _nuit==='function')?_nuit(today()):(S.sleepLog||[]).find(e=>e.date===today());
  // Sommeil : le NIVEAU vient de la qualité (1-4), la valeur affichée reste les heures.
  const q = (ts&&ts.quality) ? ts.quality-1 : null;
  const vSom = (ts&&ts.hours) ? (String(ts.hours).replace('.',',')+' h') : '—';
  /* ⛔ La tuile s'ALLUME dès qu'on connaît la durée, même sans qualité (30/08) : une nuit mesurée
     est une nuit connue. Le NIVEAU des barres, lui, reste piloté par la qualité — c'est un
     ressenti, et la montre ne le connaît pas (on n'en invente pas un). */
  const cSom = (q==null && !(ts&&ts.hours)) ? 'var(--t3)' : 'var(--purp)';
  // Moral : la couleur porte le sens (vert content · ambre moyen · rouge bas).
  const cMor = d.mood==null ? 'var(--t3)' : d.mood>=2 ? 'var(--green)' : d.mood===1 ? 'var(--gold)' : 'var(--red)';
  const lblMor=['Bas','Moyen','Bien','Content'], lblEne=['Faible','Basse','Bonne','Au top'];
  /* ⛔ JAMAIS « undefined » À L'ÉCRAN (05/09/2026). Trouvé en vérifiant les `aria-label` : une
     valeur hors bornes rendait `lblMor[4]` → `undefined`, affiché tel quel dans la tuile ET
     annoncé par un lecteur d'écran. ⚠️ Honnêtement : c'est MA fixture de test qui était fausse
     (`mood:4`, alors que l'échelle va de 0 à 3) — l'app, elle, n'écrit que 0-3 via `setDayMood`.
     ⭐ Le repli est posé quand même, pour deux centimes : ces valeurs viennent AUSSI du cloud et
     d'anciens formats, et « — » est toujours meilleur qu'« undefined » (leçon de ft-v1126, où
     une date illisible devait afficher « journée en cours » plutôt que le mot magique). */
  const _lbl=(t,i)=>(i==null||!t[i])?'—':t[i];
  return '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:11px;">'
    + _ckTuile(_CK_LIT.replace(/CUR/g,cSom), 'var(--purp)', q, vSom, 'Sommeil')
    + _ckTuile(_CK_ECL.replace(/CUR/g, d.energy==null?'var(--t3)':'var(--orange)'), 'var(--orange)',
               d.energy, _lbl(lblEne,d.energy), 'Énergie')
    + _ckTuile(_ckVisage(cMor,d.mood), cMor, d.mood, _lbl(lblMor,d.mood), 'Moral')
    +'</div>';
}
// ── Le check-in DÉPLIÉ parle le MÊME langage que les tuiles (ft-v661) ───────
// ⚠️ Retour Michel : « quand on rentre dedans ça reste avec des petits bonhommes,
// c'est pas en adéquation avec ce qu'on a modifié ». Le replié était passé en tuiles
// (icône + 4 traits + mot) et le déplié était resté sur des emojis avec, en prime, un
// contour ROUGE quel que soit le niveau choisi — donc « au top » s'allumait en rouge.
// On réutilise les MÊMES briques (_ckVisage, .ck-b, --ck) : zéro nouveau vocabulaire.
function _ckBarres(niv){
  let j=''; for(let i=0;i<4;i++) j+='<i class="ck-b'+(i<=niv?' on':'')+'"></i>';
  return '<div class="ck-opt-b">'+j+'</div>';
}
function _ckOpt(niv,sel,coul,visuel,mot,fn){
  return '<button class="ck-opt'+(sel?' on':'')+'" style="--ck:'+coul+';" '
    +'onclick="'+fn+'('+niv+')" aria-pressed="'+(sel?'true':'false')+'">'
    +visuel+'<span class="ck-opt-l">'+mot+'</span></button>';
}
function _renderDayStateCard(){
  const el=document.getElementById('home-daystate');if(!el)return;
  const d=_dayState();
  // La carte sommeil (#log-sleep) est la partie basse du check-in : visible uniquement quand le check-in est déplié.
  const sleepEl=document.getElementById('log-sleep');if(sleepEl)sleepEl.style.display=_checkinOpen?'':'none';
  if(!_checkinOpen){
    const sum=_checkinSummary();
    const nPain=((_dayState().pains)||[]).length;
    const chev='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--t3)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="9 18 15 12 9 6"/></svg>';
    el.innerHTML='<div class="ds-card" onclick="toggleCheckin()" style="cursor:pointer;">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">'
      +'<div style="min-width:0;"><div class="ds-ttl" style="margin:0;">🌡️ Ton check-in du jour</div>'
      +(sum?'':'<div class="ds-sub" style="margin-top:4px;">Note ton énergie, ton moral et ton sommeil</div>')+'</div>'
      +chev+'</div>'
      +_ckTuiles()
      +(nPain?'<div style="margin-top:9px;font-size:11.5px;color:var(--gold);">⚠️ '+nPain+' gêne'+(nPain>1?'s':'')+' signalée'+(nPain>1?'s':'')+'</div>':'')
      +'</div>';
    return;
  }
  const painSet=new Set((d.pains||[]).map(p=>p&&p.zone));
  // Mêmes mots et mêmes couleurs que les tuiles du replié — une seule source de vérité.
  const _lblEne=['Faible','Basse','Bonne','Au top'], _lblMor=['Bas','Moyen','Bien','Content'];
  const _cMor=n=>n>=2?'var(--green)':n===1?'var(--gold)':'var(--red)';
  // Énergie : le niveau se lit aux TRAITS (l'éclair, lui, est dans le titre de la rangée).
  const enBtns=_lblEne.map((mot,i)=>
    _ckOpt(i, d.energy===i, 'var(--orange)', _ckBarres(i), mot, 'setDayEnergy')).join('');
  // Moral : c'est le VISAGE qui porte le sens, dans sa couleur (vert · ambre · rouge).
  const moBtns=_lblMor.map((mot,i)=>
    _ckOpt(i, d.mood===i, _cMor(i), _ckVisage(_cMor(i),i), mot, 'setDayMood')).join('');
  // Figurine anatomique cliquable (réutilise _mscSVG) : tape un muscle → il devient rouge.
  const bodyFig=(typeof _painFig==='function')?_painFig(painSet):'';
  // Articulations (pas des muscles) → boutons compacts sous la figurine.
  const _DAY_JOINTS=[['cervicales','Nuque'],['coude','Coude'],['poignet','Poignet'],['genou','Genou'],['cheville','Cheville']];
  const jBtns=_DAY_JOINTS.map(j=>'<button class="ds-z'+(painSet.has(j[0])?' on':'')+'" onclick="toggleDayPain(\''+j[0]+'\')">'+j[1]+'</button>').join('');
  // Côté (G/D/Les 2) — n'apparaît que pour les zones latérales sélectionnées.
  const latSel=(d.pains||[]).filter(p=>p&&_dayZoneLat(p.zone));
  let sideHtml='';
  if(latSel.length){
    const rows=latSel.map(p=>{
      const cur=p.side||'both';
      const b=(val,lbl)=>'<button class="ds-side'+(cur===val?' on':'')+'" onclick="setDayPainSide(\''+p.zone+'\',\''+val+'\')">'+lbl+'</button>';
      return '<div class="ds-siderow"><span class="ds-sidelbl">'+_dayZoneLbl(p.zone)+'</span>'+b('L','G')+b('R','D')+b('both','Les 2')+'</div>';
    }).join('');
    sideHtml='<div class="ds-sub" style="margin-top:11px;">Un côté en particulier ?</div>'+rows;
  }
  const chevOpen='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--t3)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="6 9 12 15 18 9"/></svg>';
  el.innerHTML='<div class="ds-card">'
    +'<div onclick="toggleCheckin()" style="display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;">'
    +'<div class="ds-ttl" style="margin:0;">🌡️ Ton check-in du jour <span class="ds-opt">(optionnel)</span></div>'
    +chevOpen+'</div>'
    +'<div class="ds-sub ds-sub-ic">'+_CK_ECL.replace(/CUR/g,'var(--orange)').replace('width="23" height="23"','width="15" height="15"')+'Ton énergie</div>'
    +'<div class="ds-row">'+enBtns+'</div>'
    +'<div class="ds-sub ds-sub-ic">'+_ckVisage('var(--t3)',null).replace('width="23" height="23"','width="15" height="15"')+'Ton moral</div>'
    +'<div class="ds-row">'+moBtns+'</div>'
    +'<div class="ds-sub">Une gêne ou douleur ? Tape le muscle sur le corps :</div>'
    +'<div style="max-width:230px;margin:6px auto 2px;">'+bodyFig+'</div>'
    +'<div class="ds-sub" style="margin-top:6px;">…ou une articulation :</div>'
    +'<div class="ds-zrow">'+jBtns+'</div>'
    +sideHtml
    +'<div class="ds-sub" style="margin-top:14px;opacity:.75;">💤 Ton sommeil de cette nuit est juste en dessous ⤵</div>'
    +'</div>';
}
// « Ce que Milo sait de toi » — liste des observations validées (supprimables)
function openMiloKnows(){
  const ov=document.getElementById('ov-milo-knows');if(!ov)return;
  _renderMiloKnows();ov.classList.add('open');
  try{_markAnchorSeen('menu-row-miloknows');}catch(e){} // le point rouge « nouveauté » disparaît une fois la rubrique ouverte
}
function closeMiloKnows(){const ov=document.getElementById('ov-milo-knows');if(ov)ov.classList.remove('open');}
// ─── PROFIL VIVANT — Brique « fiabilité par champ » : la PHRASE-BÉNÉFICE (docs/PROFIL-VIVANT.md) ───
// Choix de Michel : PAS de % ni de score — une phrase orientée BÉNÉFICE (« ce que Milo est capable de
// faire pour toi »), l'utilisateur ne doit JAMAIS se sentir évalué. Le niveau reflète l'ÉTENDUE de ce que
// Milo sait ; il ne fait que MONTER (high-water mark `S.registre.knowPeak`) → jamais punitif si tu effaces
// une info ou dis « ça a changé ». La fiabilité/fraîcheur par champ (qui, elle, décroît) reste INTERNE et
// ne sert qu'à piloter les questions (mode Confirmer) — jamais affichée.
const _MILO_LEVELS=[
  {min:0, phrase:'Milo apprend à te connaître',        sub:'Réponds à ses petites questions sur l\'Accueil — il te connaîtra un peu plus à chaque fois.'},
  {min:2, phrase:'Milo commence à bien te connaître',  sub:'Profil personnalisé.'},
  {min:4, phrase:'Milo te connaît bien',               sub:'Conseils personnalisés.'},
  {min:6, phrase:'Milo connaît très bien ton profil',  sub:'Conseils sur-mesure.'},
];
// Compte l'ÉTENDUE des connaissances (nb de choses importantes que Milo détient) — pas leur fraîcheur.
function _miloKnowledgeCount(){
  let n=0;
  const a=(S.coachQuiz&&S.coachQuiz.answers)||{};
  ['place','freq','time','othersport'].forEach(k=>{const v=a[k];if(v!==undefined&&v!==null&&v!=='')n++;}); // « aucun » (autre sport) = une info connue
  if(S.goal)n++;
  const hp=S.healthProfile||{};
  if((hp.injuries&&hp.injuries.length)||(hp.conditions&&hp.conditions.length)||(hp.notes&&String(hp.notes).trim()))n++;
  const obs=(typeof _validatedObs==='function')?_validatedObs():[];
  n+=obs.length;                                     // chaque chose confiée/confirmée compte
  return n;
}
// Niveau visible = basé sur le MAX jamais atteint (jamais de régression → règle « ça ne redescend jamais »).
function _miloKnowledgeLevel(){
  const n=_miloKnowledgeCount();
  let peak=(S.registre&&S.registre.knowPeak)||0;
  if(n>peak){ if(!S.registre)S.registre={facts:{},observations:[],updatedAt:''}; S.registre.knowPeak=n; peak=n; try{persist();}catch(e){} }
  let lv=_MILO_LEVELS[0];
  for(const L of _MILO_LEVELS){ if(peak>=L.min)lv=L; }
  return lv;
}
function _renderMiloLevel(){
  const el=document.getElementById('milo-knows-level');if(!el)return;
  const lv=_miloKnowledgeLevel();
  el.innerHTML='<div class="mk-level">'
    +'<span class="mk-level-dot"></span>'
    +'<div class="mk-level-txt"><b>'+_obsEsc(lv.phrase)+'</b>'
    +(lv.sub?'<span class="mk-level-sub">'+_obsEsc(lv.sub)+'</span>':'')
    +'</div></div>';
}
// ─── PROFIL VIVANT — Brique 2 : « Milo a appris récemment » (docs/PROFIL-VIVANT.md) ───
// Liste VIVANTE des dernières choses apprises, la + récente en haut. LIT le profil unique (observations
// validées + infos de base réellement apprises via S.registre.learnedAt) — ne stocke RIEN de neuf
// (respecte « le profil vivant = source de vérité »). Dates honnêtes : les vieux champs (lazy-init) n'ont
// pas de learnedAt → n'apparaissent pas avec une fausse date « aujourd'hui ».
function _relLearned(d){
  if(!d)return '';
  const days=Math.round((new Date(today())-new Date(d))/864e5);
  if(isNaN(days))return '';
  if(days<=0)return "aujourd'hui";
  if(days===1)return "hier";
  if(days<7)return "il y a "+days+" j";
  if(days<31)return "il y a "+Math.max(1,Math.round(days/7))+" sem";
  return "il y a "+Math.max(1,Math.round(days/30))+" mois";
}
function _recentLearnedItems(){
  const items=[];
  const a=(S.coachQuiz&&S.coachQuiz.answers)||{};
  const learned=(S.registre&&S.registre.learnedAt)||{};
  const lbl=(f,v)=>(typeof _confirmLabelOf==='function')?_confirmLabelOf(f,v):v;
  const OS=(typeof _OTHERSPORT_LBL!=='undefined')?_OTHERSPORT_LBL:{};
  const freqLbl=v=>(typeof _freqBucketLabel==='function')?_freqBucketLabel(v):(String(lbl('freq',v))+' fois');
  const phrase={
    place: v=>'Tu t\'entraînes plutôt en '+String(lbl('place',v)).toLowerCase(),
    freq:  v=>'Tu t\'entraînes '+freqLbl(v)+' par semaine',
    time:  v=>'Tes séances durent '+String(lbl('time',v)),          // le libellé contient déjà « ~ » (ex. « ~45 min »)
    othersport: v=>(v==='aucun')?'Pas d\'autre sport que la muscu':('Tu fais aussi du '+(OS[v]||'sport')),
  };
  ['place','freq','time','othersport'].forEach(f=>{
    const v=a[f]; if(v===undefined||v===null||v==='')return;
    if(!learned[f])return;                                   // pas de VRAIE date d'apprentissage → on n'invente pas
    items.push({text:phrase[f](v), date:learned[f]});
  });
  ((typeof _validatedObs==='function')?_validatedObs():[]).forEach(o=>{
    const t=(o.fact||o.ask||'').trim(); if(!t)return;
    items.push({text:t, date:o.validatedAt||''});
  });
  items.sort((x,y)=>String(y.date||'').localeCompare(String(x.date||'')));
  return items;
}
function _renderMiloRecent(){
  const el=document.getElementById('milo-knows-recent');if(!el)return;
  const items=_recentLearnedItems().slice(0,3);
  if(!items.length){el.innerHTML='';return;}
  el.innerHTML='<div class="mk-recent"><div class="mk-recent-hd">🧠 Milo a appris récemment</div>'
    +items.map(it=>'<div class="mk-recent-row"><span class="mk-recent-dot"></span>'
      +'<span class="mk-recent-txt">'+_obsEsc(it.text)+'</span>'
      +(it.date?'<span class="mk-recent-when">'+_obsEsc(_relLearned(it.date))+'</span>':'')
      +'</div>').join('')
    +'</div>';
}
function _renderMiloKnows(){
  _renderMiloLevel();
  _renderMiloRecent();
  const box=document.getElementById('milo-knows-list');if(!box)return;
  const list=(typeof _validatedObs==='function')?_validatedObs():[];
  if(!list.length){box.innerHTML='<div class="mk-empty">Milo n\'a encore rien retenu sur toi. Au fil de tes séances, il te posera de petites questions sur l\'Accueil — chaque fois que tu confirmes, il apprend à mieux te connaître. Rien n\'est mémorisé sans ton accord.</div>';return;}
  box.innerHTML=list.map(o=>'<div class="mk-row"><span class="mk-txt">'+_obsEsc(o.fact||o.ask||'')+'</span>'
    +'<button class="mk-del ft-press" onclick="deleteObs(\''+o.id+'\')" aria-label="Oublier"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></div>').join('');
}
function _openMiloChat(){
  try{goScreen('coach',document.getElementById('nb-coach'));}catch(e){}
}
// Tap sur la carte Milo : si la relance vise un écran précis (ex. Profil), on y va ; sinon → chat
function _miloCardTap(){
  const t=window._miloGoTarget;
  if(t==='setup'){ try{ (typeof openProfil==='function')?openProfil():goScreen('setup'); }catch(e){ try{goScreen('setup');}catch(_){} } return; }
  if(t){ try{goScreen(t);}catch(e){} return; }
  _openMiloChat();
}

// ─── STATUT TESTEUR FONDATEUR (récompense exclusive) ─────────
// Reconnaît les tout premiers testeurs (Christophe, Eline, Emma) via leur email.
function _isTester(){
  const e=(S.email||'').trim().toLowerCase();
  return !!e && typeof TESTER_EMAILS!=='undefined' && TESTER_EMAILS.indexOf(e)>=0;
}
// ─── (ANCIEN VERROU « BÊTA TESTEUR ») — OUVERT À TOUT LE MONDE depuis ft-v623 ───
// Réglage manuel des calories/macros, objectif « Perte de gras + muscle » (recomposition), « maxi » reps
// et pointeur Journal : longtemps réservés aux testeurs, désormais visibles pour TOUS (décision Michel).
// Le verrou reste une fonction (au lieu d'inliner `true`) pour ne pas avoir à rechercher tous les usages.
function _isNutriBeta(){ return true; }
// « Super testeur » (Christophe pour l'instant) : accès à l'Espace Testeur (analyse photos approfondie + boîte à idées).
function _isSuperTester(){
  const e=(S.email||'').trim().toLowerCase();
  return !!e && typeof SUPER_TESTER_EMAILS!=='undefined' && SUPER_TESTER_EMAILS.indexOf(e)>=0;
}
/* ⭐ « Testeur Fondateur » — UN PETIT BOUTON, PLUS UN PAVÉ (05/09/2026, demande de Michel :
   *« retire de l'écran le truc énorme du super testeur ou juste un petit bouton… ça fait trop
   chargé »*, deux captures à l'appui).

   ⛔⛔ POURQUOI UN BOUTON ET PAS UN RETRAIT — vérifié avant de trancher, pas supposé.
   `openTesterSpace()` n'a **aucune autre porte permanente** : ses trois autres appelants sont le
   panneau **Admin** (que Michel seul voit) et deux **pop-ups de bienvenue** qui ne s'affichent
   qu'une fois. Le retirer aurait donc fermé, pour Christophe · Eline · Emma · Tatiana, le seul
   chemin vers la **boîte à idées** — c'est-à-dire le canal par lequel les retours arrivent.
   *Un outil sans porte d'entrée n'est pas un outil en attente, c'est un outil qui n'existe pas*
   (leçon de ft-v1123). ⭐ On enlève donc le REMERCIEMENT, qui a été lu une fois, et on garde
   l'ACCÈS, qui sert tous les jours.

   ⭐ MESURÉ : **166 px → 48 px**, soit **118 px rendus** en haut de l'Accueil. */
function _renderTesterCard(){
  const el=document.getElementById('home-tester');if(!el)return;
  if(!_isTester()){el.innerHTML='';el.style.padding='0';return;}
  el.style.padding='10px 14px 0';
  el.innerHTML='<div class="tester-mini" onclick="openTesterSpace()">'
    +'<svg viewBox="0 0 24 24" width="15" height="15" fill="var(--gold)" stroke="var(--gold)" stroke-width="1.2" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
    +'<span>Espace testeur fondateur</span><span class="tm-fl">→</span></div>';
}
function renderHome(){try{
  _renderTesterCard();
  _renderHomeHdr();
  _renderMiloCard();
  /* 🕰️ ft-v1039 — la carte du souvenir se peint APRÈS celle de Milo, et séparément : elle ne
     partage aucun état avec elle, donc l'une ne peut pas faire disparaître l'autre (R2). */
  if(typeof _renderSouvenirCard==='function')_renderSouvenirCard();
  _renderObsCard();
  _renderDayStateCard();
  _renderHomeHero();
  if(typeof renderLogSleep==='function')renderLogSleep(); // sommeil du jour, juste sous le score de récup (déplacé de Séance → Accueil)
  const now=new Date();
  const _memeMois=s=>{const d=new Date(s.date+'T12:00:00');return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();};
  const mo=_seancesTrain().filter(_memeMois);   // 🚶 les SÉANCES du mois (sans les activités, `_estAutre`) — les activités sont dites à côté
  const moAct=S.sessions.filter(s=>_estAutre(s)&&s.date&&_memeMois(s)).length;
  /* ⛔⛔ « Volume » ET « Force » ONT ÉTÉ RETIRÉS DE CE BLOC LE 05/09/2026 (ft-v1138) — RETRAIT
     VOLONTAIRE, PAS UN OUBLI (R30). Michel : « quand on clique sur les tuiles, c'est pas terrible
     où j'arrive » → « on le retire pour l'instant, tu le notes ».
     ⭐ LA RAISON EST MESURÉE, en tapant les 4 tuiles dans un navigateur : les deux appelaient
     `goScreen('progress')` NU, donc on atterrissait en haut de Progrès/Exercices — où l'accordéon
     du volume est FERMÉ, et où le total Squat+DC+SDT n'est affiché NULLE PART (vérifié : `BIG3`
     n'est relu que par `getLevel`, dans tracking.js). *On tapait un chiffre pour arriver sur un
     écran qui ne le montre pas.*
     ⛔ C'est pour ça que `vol`, `volDisp` et `b3` ne sont plus calculés ici : ils n'avaient plus
     qu'un seul lecteur, et un calcul sans lecteur est une donnée morte (R5).
     👉 CE QU'IL FAUDRA POUR LES REMETTRE (et pas moins) : une destination qui MONTRE le chiffre
     tapé — accordéon volume ouvert d'office, et un endroit qui affiche le total des trois barres.
     Détail dans IDEES-FUTURES.md. */
  /* 📌 DETTE R2 CONFIRMÉE, LAISSÉE OUVERTE EXPRÈS (16/09/2026) — écrite ici plutôt que corrigée
     à la va-vite, parce qu'une dette qu'on ne sait plus retrouver n'est plus une dette, c'est un
     piège. « Quelle est la DERNIÈRE pesée ? » est reposée **4 fois**, à l'identique :
       · screens.js (ici)  → `latestW`, la tuile poids de l'Accueil
       · tracking.js ~600  → `lastW`,   le pré-remplissage du champ de pesée
       · tracking.js ~732  → `cur`,     qui prend `.kg` et retombe sur `S.bw||0`
       · tracking.js ~908  → `last`,    sans garde de longueur
     ⚠️ Et un CINQUIÈME lecteur répond autrement : `tracking.js ~976` fait `S.weightLog[0].kg`,
     en se fiant au tri en place posé après chaque écriture. *Deux méthodes pour une question,
     c'est exactement la forme que prend une divergence future* (R2).
     ⭐ MISE À JOUR DU 24/09/2026 (chantier Poids, avec son banc `tools/banc_poids_chaine.js`) :
     un PROPRIÉTAIRE existe, `poidsDernier()` (state.js) — la pesée la plus récente PAR DATE
     dont le poids passe `_poidsValide`, `null` sinon. Il a remplacé le CINQUIÈME lecteur, qui
     était un défaut mesuré (la ligne la plus récente peut ne porter qu'un % : l'édition écrivait
     « undefined » dans le poids courant). Le lecteur ~908 avait déjà disparu (ft-v1230 : il est
     devenu `_kgUtil` dans `saveBodyFat`, contrat « premier kilo utilisable, sinon `S.bw` »).
     ⭐ ET LE PRÉ-REMPLISSAGE (`lastW`, ~600) A DISPARU le même jour : le champ de pesée est VIDE
     (décision de Michel), et la « Dernière mesure » affichée à côté lit `poidsDernier()`.
     ⛔ RESTENT OUVERTS, EXPRÈS : cette tuile (`latestW`), l'objectif (`cur`, `renderWeightTarget`)
     et `_kgUtil`. Leur contrat diffère (entrée / kilo / repli sur `S.bw`) ; les migrer changerait
     ce qu'ils affichent sur des lignes anciennes (un kilo à 0, une date impossible) — une
     décision d'affichage, pas une correction de donnée.
     ⛔ POURQUOI ON NE CENTRALISE PAS DANS CETTE PASSE, et c'est la consigne de Michel (*« si ça
     peut être fait sans risque… sinon LAISSE OUVERT »*) : les 4 copies n'ont **pas le même
     contrat** — l'une rend l'entrée, l'autre le kilo, l'autre un repli sur `S.bw`, la dernière
     rien du tout. Les unifier demande de TRANCHER ce contrat, et les 3 autres vivent dans le
     parcours de pesée / d'import / du graphique — que cette passe ne mesure pas.
     👉 *Un propriétaire qu'on crée sans éprouver ses lecteurs déplace le bug, il ne le corrige
     pas.* Le geste juste est une passe à part, avec son banc. */
  const latestW=S.weightLog&&S.weightLog.length?S.weightLog.slice().sort((a,b)=>b.date.localeCompare(a.date))[0]:null;
  const bwDisp=latestW?latestW.kg:(S.bw||'—');
  /* ⚠️ « NaN kg » SUR TOUT COMPTE NEUF — et le tiret ÉTAIT prévu, il n'atteignait jamais l'écran.
     `bwDisp` vaut déjà '—' quand rien n'est pesé (aucune ligne de `weightLog`, `S.bw` à 0 parce
     que `load()` fait `parseFloat(...)||0`) ; c'est `fmt('—')` qui produisait le NaN —
     `Math.round('—'*10)/10`. Mesuré : 100 % des comptes neufs affichaient « NaN kg ».
     ⛔ ON NE TOUCHE PAS À `fmt()` (state.js) : elle a de nombreux autres appelants et elle fait
     correctement son métier — arrondir un NOMBRE. C'est L'APPEL qui doit être gardé, pas la
     fonction : *un garde posé chez le propriétaire change le contrat de tous ses lecteurs.*
     ⭐ Le garde attrape aussi une valeur non numérique venue d'un import ('84,5'), qui rendait
     NaN elle aussi. Un `kg` à 0 reste affiché « 0 kg » : ce n'est pas le défaut corrigé ici. */
  const _bwN=(bwDisp===''||bwDisp==null)?NaN:Number(bwDisp);
  const bwTxt=isFinite(_bwN)?fmt(_bwN):'—';
  const statsEl=document.getElementById('home-stats');
  // Restylage maquette : grille de cartes (icône + chiffre + label) — mêmes données, mêmes clics
  /* 📐 UNE SEULE RANGÉE (05/09/2026) — un testeur trouve l'Accueil trop chargé, décision de
     Michel : 2×2 → une rangée de 4 (184 → 133 px), puis **une rangée de 2** le soir même quand
     Volume et Force sont retirés faute de destination (voir le bloc ci-dessus, R30).
     ⚠️ LA DISPOSITION SUIT LE NOMBRE, et ce n'est pas cosmétique : la tuile était passée en
     COLONNE (icône AU-DESSUS du chiffre) uniquement parce qu'à 4 par rangée il n'y avait plus la
     largeur pour les mettre côte à côte. À 2, cette raison n'existe plus — on revient à
     l'horizontale, qui rend de la hauteur au lieu d'en manger. *Un choix copié d'un contexte à
     un autre peut devenir faux* (R14) : ici c'est la CAUSE du choix qui a disparu, pas le goût.
     ⚠️ Le libellé court reste un paramètre à part : le nom complet vit dans le `title` — *on ne
     supprime pas une information, on choisit ce qui est montré en premier.* */
  const _sc=(oc,ic,icBg,icStroke,valHtml,label,court)=>'<div'+(oc?' onclick="'+oc+'" style="cursor:pointer;':' style="')+'background:var(--bg2);border-radius:14px;box-shadow:inset 0 0 0 1px var(--sep);padding:9px 10px;-webkit-tap-highlight-color:transparent;display:flex;align-items:center;gap:9px;min-width:0;" title="'+label+'">'
    +'<div style="width:30px;height:30px;border-radius:9px;background:'+icBg+';display:flex;align-items:center;justify-content:center;flex-shrink:0;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'+icStroke+'" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ic+'</svg></div>'
    +'<div style="min-width:0;max-width:100%;">'
    +'<div style="font-family:var(--font-cond);font-size:20px;font-weight:700;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+valHtml+'</div>'
    +'<div style="font-size:8.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t3);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+(court||label)+'</div></div></div>';
  const _moName=now.toLocaleDateString('fr-FR',{month:'long'});
  /* ⤵️ REPLIABLE (demande de Michel, 05/09) — et l'état est MÉMORISÉ, contrairement au check-in
     qui se rouvre à chaque lancement. ⭐ La raison est dans le but : ce pli sert à ALLÉGER
     l'Accueil ; s'il se défaisait à chaque ouverture, il n'allégerait rien.
     ⛔ DÉPLIÉ PAR DÉFAUT, exprès : personne ne doit voir ses chiffres du mois disparaître sans
     l'avoir demandé (R29 — on n'enlève pas une information à la place de la personne). Celui
     qui veut un Accueil plus court le replie une fois, et ça tient. */
  const _cmOpen=_ceMoisOuvert();
  const _chev='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--t3)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;transition:transform .18s;'+(_cmOpen?'transform:rotate(90deg);':'')+'"><polyline points="9 18 15 12 9 6"/></svg>';
  if(statsEl)statsEl.innerHTML='<div onclick="toggleCeMois()" style="cursor:pointer;-webkit-tap-highlight-color:transparent;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 3px '+(_cmOpen?'9px':'0')+';"><span style="font-family:var(--font-cond);font-size:11px;font-weight:700;letter-spacing:.16em;color:var(--t3);">CE MOIS</span><span style="margin-left:auto;font-size:12.5px;color:var(--t3);text-transform:capitalize;">'+_moName+'</span>'+_chev+'</div>'
    +(!_cmOpen?'':'<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:7px;">'
    +_sc("goSessionsHistory()",'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>','rgba(168,85,247,.14)','var(--purp)','<span id="h-sess" style="color:var(--t1)">'+mo.length+(moAct?' <span style="font-size:11px;font-weight:600;color:var(--t3);">+'+moAct+' act.</span>':'')+'</span>','Séances ce mois','Séances')
    +_sc("goWeightTab()",'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9.5a3 3 0 0 1 6 0"/><line x1="12" y1="9.5" x2="13.8" y2="8"/>','rgba(91,168,255,.14)','#5BA8FF','<span id="h-bw" style="color:var(--t1)">'+bwTxt+'</span><span style="font-size:13px;color:var(--t2);font-weight:600;"> kg</span>','Poids de corps','Poids')
    +'</div>');
  // Calendrier mensuel (remplace cycle de force / niveau / records sur l'Accueil — chantier feat/accueil-calendrier)
  _renderHomeCalendar();
  updatePill();
}catch(e){console.error('[FT] renderHome:',e);}}

// ─── CALENDRIER MENSUEL (Accueil) ───────────────────────────────────────────
let _calDate=new Date();      // mois affiché (1er du mois)
let _calZoomWeek=null;         // null = vue mois ; sinon index (0-5) de la semaine zoomée
function _calPad(n){return (n<10?'0':'')+n;}
function _calYmd(d){return d.getFullYear()+'-'+_calPad(d.getMonth()+1)+'-'+_calPad(d.getDate());}
function _calSessLabel(s){ if(!s)return 'Séance'; if(s.progLabel)return s.progLabel; return 'Séance'; }
/* 🚶 Les libellés d'un jour (vue semaine) : « 💪 Séance » pour l'entraînement — exactement comme avant —, « 🚶 Marche » pour une activité. */
function _calLibellesJour(L){
  const tr=L.filter(s=>!_estAutre(s)), ac=L.filter(_estAutre), p=[];
  if(tr.length)p.push('💪 '+_escFood(tr.map(_calSessLabel).join(', ')));
  ac.forEach(s=>p.push(_escFood(autreIcone(s.autre)+' '+autreLabel(s.autre))));
  return p.join(' · ');
}
// Jours où au moins une série a battu un record (même règle que le popup PR :
// 1er passage d'un exo OU 1RM > meilleur précédent ; W/É exclus). Rejoue tout
// l'historique dans l'ordre chronologique pour trouver ces jours.
function _calPrDays(){
  const best={}, prDays={};
  const arr=(S.sessions||[]).filter(s=>s&&s.date).slice()
    .sort((a,b)=>((a.ts||Date.parse(a.date)||0)-(b.ts||Date.parse(b.date)||0)));
  arr.forEach(s=>{(s.exs||[]).forEach(ex=>{(ex.sets||[]).forEach(st=>{
    if(!st.done||!st.kg||!st.reps||st.type==='É'||st.type==='W')return;
    const rm=st.rm1||bz(st.kg,st.reps);
    if(best[ex.name]===undefined||rm>best[ex.name]){best[ex.name]=rm;prDays[s.date]=true;}
  });});});
  return prDays;
}
// ─── CALENDRIER v2 : volume, région travaillée, jour sélectionné ──────────
let _calSelDay=null;   // ymd du jour ouvert dans le panneau de détail (null = aucun)

// Volume (kg × reps) d'une séance — mêmes exclusions que les PR : séries non faites, É (échauffement), W
/* 🧮 F01 (mission Séance du 24/10/2026) — LE CALENDRIER LIT LA RÈGLE UNIQUE (`_volTravail` → `_workVol`, log.js). Sa copie
   ignorait la convention unilatérale de la séance (`uniConv`, charge notée par côté) : mesuré le 23/10, une séance
   enregistrée à 1 100 kg s'affichait « 0,8 t » ici. Mêmes exclusions qu'avant (non faites, É, W). */
function _calSessVol(s){
  return _volTravail(s);
}
function _calVolByDay(){
  const o={};
  (S.sessions||[]).forEach(s=>{if(s&&s.date)o[s.date]=(o[s.date]||0)+_calSessVol(s);});
  return o;
}
// Régions définies sur les CLÉS de _MG (stables) — surtout PAS sur les libellés français
// ('Grand dorsal' ne contient pas « dos », 'Deltoïdes' ne contient pas « épaule »).
// ⚠️ Les ÉRECTEURS DU RACHIS (lower-back) sont classés en GAINAGE, pas en « dos » (ft-v665).
// C'est le vocabulaire des références du domaine : au squat ils ont un « rôle stabilisateur et
// participent du gainage », ils travaillent en ISOMÉTRIE pour maintenir l'angle du buste — ils ne
// sont pas un muscle « travaillé » comme les dorsaux. Les garder dans « dos » faisait lire
// « 15 % dos » après une séance de jambes, ce qui n'a pas de sens pour le sportif (retour Michel).
// ⚠️ Nuance assumée : au SOULEVÉ DE TERRE les érecteurs sont bien moteurs, pas stabilisateurs —
// notre modèle ne distingue pas le rôle selon l'exercice. Vérifié : la couleur du calendrier ne
// change sur AUCUN des 9 archétypes (le soulevé reste « full body »).
const _CAL_REGIONS={
  haut: ['pec','front-delt','side-delt','triceps'],
  dos:  ['lats','traps','rear-delt','biceps','forearms','forearm-ext'],
  bas:  ['quads','hamstrings','glutes','calves','soleus','hip-flexors','adductors','tibialis'],
  tronc:['abs','obliques','serratus','lower-back']
};
const _CAL_REGION_COLOR={haut:'var(--red)',dos:'var(--blue)',bas:'var(--purp)',tronc:'var(--orange)',full:'var(--green)'};
const _calColorCache={};   // _mscScores est coûteux et le calendrier se redessine à chaque flèche
// ⚠️ SOURCE DE VÉRITÉ UNIQUE de « à quelle région appartient cette séance ? » (ft-v663).
// Le calendrier s'en sert pour la COULEUR, la carte de Milo pour DIRE ce qu'il voit.
// Renvoie 'haut'|'dos'|'bas'|'tronc'|'full' — ou **null quand on ne sait pas**
// (exercice perso ou importé que le moteur ne reconnaît pas : il rend {}).
// Ne JAMAIS remplacer ce null par une valeur par défaut : dire « bas du corps » à tort
// est pire que ne rien dire.
function _calSessMix(s){
  if(!s||!s.date)return null;
  // ⚠️ la clé doit tenir compte de TOUS les exercices : deux séances du même jour avec
  // le même nombre d'exos et le même premier exo partageraient sinon la même couleur
  // (trouvé par CAL-003 : « Squat + DC + Rowing » héritait de la couleur de « Squat + Presse + Leg Curl »).
  /* ⚠️ F07 (mission Séance du 24/10/2026) — LA CLÉ PORTE TOUT CE QUI CHANGE LE RÉSULTAT de `_mscScores` : un exercice ne
     compte que s'il a au moins une série FAITE, et un exercice perso se lit avec ses muscles cochés. Avec les seuls noms,
     une séance modifiée (mêmes exercices, autres séries faites) gardait sa couleur jusqu'au redémarrage — mesuré : « bas
     86 % » au lieu de « haut 100 % ». */
  const _cex=n=>{ const c=(S.customExercises||[]).find(e=>e&&e.n===n); return c&&c.muscles?JSON.stringify(c.muscles):''; };
  const key=s.date+'|'+(s.exs||[]).map(e=>((e&&e.name)||'')+':'+((e&&(e.sets||[]).some(x=>x&&x.done))?1:0)+_cex(e&&e.name)).join('~');
  if(key in _calColorCache)return _calColorCache[key];
  let mix=null;
  try{
    if(typeof _mscScoresVus==='function'){
      const sc=(_mscScoresVus(s.exs||[])||{}).sc||{};
      const tot={haut:0,dos:0,bas:0,tronc:0}; let grand=0;
      for(const g in sc){
        for(const r in _CAL_REGIONS){
          if(_CAL_REGIONS[r].indexOf(g)>=0){tot[r]+=sc[g];grand+=sc[g];break;}
        }
      }
      if(grand>0){
        // Full body = le HAUT du corps ET le BAS sont tous deux vraiment sollicités.
        // ⚠️ Ne PAS se fier à « aucune région ne domine » : le bas du dos et les avant-bras
        // s'allument à chaque squat ou rowing, ce qui gonfle artificiellement la région « dos ».
        // Le critère haut/bas, lui, sépare proprement les 7 archétypes (voir CAL-003).
        const hautCorps=(tot.haut+tot.dos)/grand, basCorps=tot.bas/grand;
        let reg;
        if(hautCorps>=.25&&basCorps>=.25)reg='full';
        else{
          let best='',bv=0;for(const r in tot){if(tot[r]>bv){bv=tot[r];best=r;}}
          reg=best||null;
        }
        // La RÉPARTITION en % (ft-v664) : Michel trouvait « plutôt bas du corps » flou —
        // « ça fait genre il ne connaît pas l'anatomie ». On a le chiffre exact, autant le dire.
        const pc={}; for(const r in tot) pc[r]=Math.round(tot[r]/grand*100);
        if(reg) mix={reg:reg,pc:pc};
      }
    }
  }catch(e){ mix=null; }
  _calColorCache[key]=mix;
  return mix;
}
function _calSessRegion(s){ const m=_calSessMix(s); return m?m.reg:null; }
function _calSessColor(s){
  // Le calendrier a toujours besoin d'UNE couleur : faute de mieux, le rouge par défaut.
  const r=_calSessRegion(s);
  return (r&&_CAL_REGION_COLOR[r])||'var(--red)';
}
// Répartition lisible : « 86 % bas du corps · 14 % dos ». Rend '' si on ne sait pas.
// ⚠️ On n'affiche pas les régions sous 8 % : à ce niveau c'est du bruit de mesure,
// et une ligne à rallonge se lit moins bien qu'un chiffre net.
// Vocabulaire aligné sur les références du domaine (ft-v665) : « moteurs » vs
// « stabilisateurs ». Le tronc (abdos, obliques, érecteurs) = le GAINAGE.
const _REG_LBL={bas:'bas du corps',haut:'haut du corps',dos:'dos',tronc:'gainage'};
function _calSessMixTxt(s){
  const m=_calSessMix(s); if(!m||!m.pc)return '';
  return Object.keys(m.pc).map(r=>[r,m.pc[r]]).filter(e=>e[1]>=8)
    .sort((a,b)=>b[1]-a[1]).slice(0,3)
    .map(e=>e[1]+' % '+(_REG_LBL[e[0]]||e[0])).join(' · ');
}
function _calFmtT(kg){return (kg/1000).toFixed(1).replace('.',',')+'t';}
// N° de semaine ISO (formule standard, en UTC pour ne pas se faire piéger par l'heure d'été)
function _calIsoWeek(monday){
  const d=new Date(Date.UTC(monday.getFullYear(),monday.getMonth(),monday.getDate()));
  d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
  const y0=new Date(Date.UTC(d.getUTCFullYear(),0,1));
  return Math.ceil((((d-y0)/864e5)+1)/7);
}
// Fond d'une case. La 1re ligne est le repli si color-mix n'est pas supporté (vieux Safari) :
// la 2e l'écrase quand il l'est. Avec color-mix, le rouge éclaircit en sombre et fonce en clair.
function _calHeatBg(ratio){
  const pct = ratio<.40 ? 20 : ratio<.70 ? 36 : 55;
  return 'background:rgba(255,45,85,'+(pct/260).toFixed(2)+');'
        +'background:color-mix(in srgb, var(--red) '+pct+'%, var(--bg2));';
}
function _calSelect(ymd){
  _calSelDay=(_calSelDay===ymd?null:ymd);
  _renderHomeCalendar();
}
function _renderHomeCalendar(){
  const el=document.getElementById('home-secondary');if(!el)return;
  /* 🚶 Deux ensembles de jours : les jours de SÉANCE (musculation + cardio) et les jours d'ACTIVITÉ (`_estAutre`). Un jour d'activité est actif et cliquable, mais il ne colore pas
     le calendrier d'une région musculaire et ne pèse pas dans la gouttière « tonnage / N× ». */
  const sessSet={}, actSet={};(S.sessions||[]).forEach(s=>{if(s&&s.date){ if(_estAutre(s))actSet[s.date]=(actSet[s.date]||0)+1; else sessSet[s.date]=(sessSet[s.date]||0)+1; }});
  const prSet=_calPrDays();
  const y=_calDate.getFullYear(), m=_calDate.getMonth();
  const todayY=_calYmd(new Date());
  const moName=_calDate.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
  const weeks=_calWeeksFor(y,m);
  // Flèches : en vue MOIS → change de mois ; en vue SEMAINE → change de semaine (fix Michel).
  const navBtn=(dir,txt)=>'<button onclick="_calArrow('+dir+')" style="width:34px;height:34px;border-radius:9px;border:none;background:var(--bg3);color:var(--t1);font-size:18px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;">'+txt+'</button>';
  let html='<div style="background:var(--bg2);border-radius:16px;box-shadow:inset 0 0 0 1px var(--sep);padding:14px;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">'
      +navBtn(-1,'‹')
      +'<span style="font-weight:800;font-size:15px;color:var(--t1);text-transform:capitalize;">📅 '+moName+'</span>'
      +navBtn(1,'›')
    +'</div>';
  if(_calZoomWeek===null){
    const volByDay=_calVolByDay();
    let maxVol=0;
    weeks.forEach(wk=>wk.forEach(c=>{if(c.inMonth){const v=volByDay[_calYmd(c.d)]||0;if(v>maxVol)maxVol=v;}}));

    html+='<div style="display:grid;grid-template-columns:26px repeat(7,1fr);gap:3px;">';
    html+='<div></div>'+['L','M','M','J','V','S','D']
      .map(w=>'<div style="text-align:center;font-size:10.5px;color:var(--t3);font-weight:700;letter-spacing:.06em;">'+w+'</div>').join('');

    weeks.forEach((wk,wi)=>{
      const wVol=wk.reduce((a,c)=>a+(volByDay[_calYmd(c.d)]||0),0);
      const wSess=wk.filter(c=>sessSet[_calYmd(c.d)]).length;   // une séance au poids du corps pèse 0 kg : ce n'est PAS du repos
      const wAct=wk.filter(c=>actSet[_calYmd(c.d)]).length;     // 🚶 jours d'activité de la semaine
      html+='<div onclick="_calZoom('+wi+')" class="ft-press" style="display:flex;flex-direction:column;justify-content:center;gap:2px;cursor:pointer;">'
        +'<span style="font-family:var(--font-cond);font-size:11.5px;font-weight:700;color:var(--t3);line-height:1;">S'+_calIsoWeek(wk[0].d)+'</span>'
        +'<span style="font-size:8.5px;font-weight:700;line-height:1;color:'+(wSess?'var(--red)':(wAct?'var(--t2)':'var(--t3)'))+';">'
          +(wSess?(wVol?_calFmtT(wVol):wSess+'×'):(wAct?'act.':'repos'))+'</span>'
        +'</div>';

      wk.forEach(c=>{
        const ymd=_calYmd(c.d), num=c.d.getDate();
        const vol=volByDay[ymd]||0, jourSeance=!!sessSet[ymd], has=jourSeance||!!actSet[ymd];
        const isPr=has&&prSet[ymd], isToday=ymd===todayY, isSel=ymd===_calSelDay;
        const sess=jourSeance?_seancesTrain().find(s=>s.date===ymd):null;   // 🚶 la couleur vient d'une SÉANCE du jour, jamais d'une activité
        const rat=maxVol?vol/maxVol:0;

        let st='position:relative;min-height:46px;display:flex;flex-direction:column;align-items:center;'
             +'justify-content:center;gap:5px;border-radius:var(--r-sm);';
        if(!c.inMonth)      st+='color:var(--t3);opacity:.35;';
        else if(has)        st+=_calHeatBg(rat)+'cursor:pointer;';
        else                st+='box-shadow:inset 0 0 0 1px var(--sep);';
        if(isToday)         st+='outline:1.5px solid var(--red2);outline-offset:-1.5px;';
        if(isSel)           st+='outline:2px solid var(--t1);outline-offset:2px;';

        html+='<div'+(has?' onclick="_calSelect(\''+ymd+'\')" class="ft-press"':'')+' style="'+st+'">'
          +(isPr?'<span style="position:absolute;top:3px;right:4px;line-height:0;">'
                +'<svg width="11" height="11" viewBox="0 0 24 24" fill="var(--gold)"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z"/></svg></span>':'')
          +'<span style="font-family:var(--font-cond);font-size:16px;font-weight:700;line-height:1;color:'
            +(c.inMonth?'var(--t1)':'var(--t3)')+';">'+num+'</span>'
          +(has?'<span style="width:'+(10+Math.round(9*rat))+'px;height:3px;border-radius:2px;background:'+(jourSeance?_calSessColor(sess):'var(--t2)')+';"></span>'
               :(isToday?'<span style="font-size:7.5px;font-weight:800;letter-spacing:.06em;line-height:1;color:var(--red);">AUJ</span>':''))
          +'</div>';
      });
    });
    html+='</div>';

    html+='<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 11px;margin-top:11px;font-size:9.5px;font-weight:600;color:var(--t3);">'
      +'<span style="display:flex;align-items:center;gap:4px;">Volume'
        +'<span style="width:12px;height:12px;border-radius:4px;background:rgba(255,45,85,.08);background:color-mix(in srgb,var(--red) 20%,var(--bg2));"></span>'
        +'<span style="width:12px;height:12px;border-radius:4px;background:rgba(255,45,85,.14);background:color-mix(in srgb,var(--red) 36%,var(--bg2));"></span>'
        +'<span style="width:12px;height:12px;border-radius:4px;background:rgba(255,45,85,.21);background:color-mix(in srgb,var(--red) 55%,var(--bg2));"></span></span>'
      +[['var(--red)','Haut'],['var(--blue)','Dos'],['var(--purp)','Bas'],['var(--orange)','Tronc'],['var(--green)','Full']]
        .map(g=>'<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:3px;border-radius:2px;background:'+g[0]+';"></span>'+g[1]+'</span>').join('')
      +(Object.keys(actSet).length?'<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:3px;border-radius:2px;background:var(--t2);"></span>Activité</span>':'')   // 🚶 seulement s'il y en a
      +'<span style="display:flex;align-items:center;gap:4px;"><svg width="11" height="11" viewBox="0 0 24 24" fill="var(--gold)"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z"/></svg>Record</span>'
      +'</div>';

    html+=_calDayPanel(volByDay,prSet);

    html+='<div style="font-size:11px;color:var(--t3);text-align:center;margin-top:8px;">'
      +(_calSelDay?'Tape le n° de semaine à gauche pour la voir en entier'
                  :'Tape un jour pour voir la séance · le n° de semaine pour la semaine entière')
      +'</div>';
  }else{
    const wk=weeks[_calZoomWeek]||[];
    html+='<button onclick="_calZoom(null)" style="width:100%;padding:8px;margin-bottom:8px;border:none;border-radius:9px;background:var(--bg3);color:var(--blue);font-weight:700;font-size:12px;cursor:pointer;touch-action:manipulation;">‹ Retour au mois</button>';
    wk.forEach(c=>{
      const ymd=_calYmd(c.d), isToday=ymd===todayY, isPr=prSet[ymd];
      const daySess=(S.sessions||[]).filter(s=>s.date===ymd);
      const dow=c.d.toLocaleDateString('fr-FR',{weekday:'short'});
      const ctx=_calDayContext(ymd);
      /* 🗂️ PROGRES-SEANCES-01 — la ligne vise LES séances de ce jour, par leur clé `ts||id` (celle de la carte). */
      html+='<div onclick="'+(daySess.length?'goSessionsHistory('+_argAttr(daySess.map(s=>s.ts||s.id||0))+')':'')+'" style="display:flex;align-items:center;gap:10px;padding:10px 6px;border-bottom:1px solid var(--sep);'+(isToday?'background:rgba(255,45,85,.06);':'')+(daySess.length?'cursor:pointer;':'')+'">'
        +'<div style="width:44px;text-align:center;flex-shrink:0;"><div style="font-size:10px;color:var(--t3);text-transform:capitalize;">'+dow+'</div><div style="font-size:17px;font-weight:800;color:'+(c.inMonth?'var(--t1)':'var(--t3)')+';">'+c.d.getDate()+'</div></div>'
        +'<div style="flex:1;min-width:0;">'
          +'<div style="font-size:12.5px;'+(daySess.length?'color:var(--t1);font-weight:600;':'color:var(--t3);')+'">'+(daySess.length?(_calLibellesJour(daySess)+(isPr?' <span style="display:inline-block;width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--gold);vertical-align:-1px;"></span> <span style="color:var(--gold);font-weight:800;">Record !</span>':'')):'Repos')+'</div>'
          +ctx
        +'</div>'
        +(daySess.length?'<span style="font-size:11px;color:var(--red);font-weight:700;flex-shrink:0;align-self:flex-start;margin-top:2px;">'+daySess.length+'×</span>':'')
        +'</div>';
    });
  }
  html+='</div>';
  el.innerHTML=html;
}
// Détail du jour sélectionné, sous la grille. Réutilise _calDayContext (sommeil/moral/douleur).
function _calDayPanel(volByDay,prSet){
  if(!_calSelDay)return '';
  const tout=(S.sessions||[]).filter(s=>s&&s.date===_calSelDay);
  if(!tout.length)return '';
  /* 🚶 Le jour peut porter des séances (musculation, cardio) ET des activités. Le tonnage, les séries et les exercices ne parlent QUE des séances ; les activités ont leur
     propre liste (type, durée, calories retenues). Un jour sans activité est dessiné exactement comme avant. */
  const sess=tout.filter(s=>!_estAutre(s)), acts=tout.filter(_estAutre);
  const d=new Date(_calSelDay+'T12:00:00');
  const titre=d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  const vol=volByDay[_calSelDay]||0;
  let sets=0,exs=0;
  sess.forEach(s=>{(s.exs||[]).forEach(ex=>{exs++;(ex.sets||[]).forEach(st=>{if(st.done&&st.type!=='É'&&st.type!=='W')sets++;});});});
  const isPr=!!(prSet||{})[_calSelDay];
  const cell=(v,l)=>'<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;">'
    +'<span style="font-family:var(--font-cond);font-size:16px;font-weight:700;color:var(--t1);line-height:1;">'+v+'</span>'
    +'<span style="font-size:8px;font-weight:700;letter-spacing:.08em;color:var(--t3);">'+l+'</span></div>';
  const sep='<div style="width:1px;background:var(--sep);"></div>';
  return '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--sep);">'
    +'<div style="display:flex;align-items:center;gap:9px;margin-bottom:10px;">'
      +'<span style="width:8px;height:8px;border-radius:3px;flex:none;background:'+(sess.length?_calSessColor(sess[0]):'var(--t2)')+';"></span>'
      +'<span style="font-family:var(--font-cond);font-size:16px;font-weight:700;color:var(--t1);line-height:1;text-transform:capitalize;">'+titre+'</span>'
      +'<span style="flex:1;"></span>'
      +(isPr?'<span style="font-size:9.5px;font-weight:800;letter-spacing:.06em;color:var(--bg);background:var(--gold);border-radius:5px;padding:3px 7px;line-height:1;">RECORD</span>':'')
    +'</div>'
    +(sess.length?'<div style="font-size:12.5px;font-weight:600;color:var(--t2);margin-bottom:10px;">'+_escFood(sess.map(s=>_calSessLabel(s)).join(', '))+'</div>'
    +'<div style="display:flex;background:var(--bg3);border-radius:var(--r-sm);padding:9px 0;">'
      +cell(vol?_calFmtT(vol):'—','TONNAGE')+sep+cell(sets,'SÉRIES')+sep+cell(exs,'EXOS')
    +'</div>':'')
    +_calActivitesJour(acts,tout)
    +_calDayContext(_calSelDay)
    /* 🗂️ PROGRES-SEANCES-01 (contrat UX-HIST) — « Revoir la séance » ouvre CETTE séance dans Séances, par sa
       clé ; plusieurs séances ce jour-là → toutes celles du jour. Avant : le haut de l'historique, sans cible. */
    +'<div onclick="goSessionsHistory('+_argAttr(tout.map(s=>s.ts||s.id||0))+')" class="ft-press" data-calpanel-revoir style="margin-top:11px;height:42px;border-radius:var(--r);background:var(--bg3);display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;">'
      +'<span style="font-size:13px;font-weight:700;color:var(--t1);">'+(sess.length?'Revoir la séance':(acts.length>1?'Voir les activités':'Voir l\'activité'))+'</span>'
      +'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--t1)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>'
    +'</div></div>';
}
/* 🚶 Les activités d'un jour, dans le panneau du calendrier : une ligne par activité (type, durée, calories RETENUES, « ✎ » si c'est la valeur de la montre) et, dès qu'il y a une
   activité, le total des calories du jour (séances + activités : chaque enregistrement compte UNE fois, par sa valeur retenue). Vide s'il n'y a aucune activité. */
function _calActivitesJour(acts,tout){
  if(!acts.length)return '';
  const kc=s=>(typeof s.calories==='number')?s.calories:0;
  const lignes=acts.map(s=>{
    const a=s.autre||{}, kb=kcalBloc({duration:a.duration,kcalEst:a.kcalEst,kcalMan:a.kcalMan,kcalPoids:a.kcalPoids}), dur=+a.duration||0;
    return '<div data-calact="'+(s.ts||s.id)+'" style="display:flex;align-items:baseline;gap:8px;padding:5px 2px;font-size:12.5px;color:var(--t1);">'
      +'<span style="flex:1;min-width:0;font-weight:600;">'+_escFood(autreIcone(a)+' '+autreLabel(a))+'</span>'
      +'<span style="color:var(--t3);font-size:11.5px;">'+(dur>=60?Math.floor(dur/60)+'h'+String(dur%60).padStart(2,'0'):dur+' min')+'</span>'
      +'<span style="color:var(--t2);font-weight:700;">🔥'+kc(s)+' kcal'+(kb.remplacee?' ✎':'')+'</span></div>';
  }).join('');
  const total=tout.reduce((a,s)=>a+kc(s),0);
  return '<div style="margin-top:8px;padding:6px 10px;border-radius:var(--r-sm);background:var(--bg3);">'+lignes
    +'<div data-caltotal style="display:flex;justify-content:space-between;border-top:1px solid var(--sep);margin-top:4px;padding:6px 2px 2px;font-size:12px;color:var(--t2);font-weight:700;"><span>Total du jour</span><span>🔥'+total+' kcal</span></div></div>';
}
// Contexte d'un jour dans le calendrier (brique 7) : sommeil + humeur/énergie + douleur, s'ils ont été notés ce jour-là.
function _calDayContext(ymd){
  const parts=[];
  const sl=(S.sleepLog||[]).find(e=>e&&e.date===ymd);
  if(sl&&sl.hours)parts.push('😴 '+sl.hours+'h');
  const ds=(S.dayStateLog||[]).find(e=>e&&e.date===ymd);
  if(ds){
    if(ds.energy!=null&&_DAY_ENERGY[ds.energy])parts.push(_DAY_ENERGY[ds.energy]);
    if(ds.mood!=null&&_DAY_MOOD[ds.mood])parts.push(_DAY_MOOD[ds.mood]);
    if(ds.pains&&ds.pains.length)parts.push('⚠️'+(ds.pains.length>1?ds.pains.length:''));
  }
  return parts.length?'<div style="font-size:11px;color:var(--t3);margin-top:2px;letter-spacing:.02em;">'+parts.join('&nbsp;&nbsp;')+'</div>':'';
}
// Grille de semaines (lundi→dimanche) d'un mois, avec les jours débordants des mois voisins.
function _calWeeksFor(y,m){
  const first=new Date(y,m,1);
  const startDow=(first.getDay()+6)%7;               // 0 = lundi
  const daysInMonth=new Date(y,m+1,0).getDate();
  const cells=[];
  for(let i=0;i<startDow;i++){cells.push({d:new Date(y,m,1-(startDow-i)),inMonth:false});}
  for(let day=1;day<=daysInMonth;day++){cells.push({d:new Date(y,m,day),inMonth:true});}
  while(cells.length%7!==0){const last=cells[cells.length-1].d;cells.push({d:new Date(last.getFullYear(),last.getMonth(),last.getDate()+1),inMonth:false});}
  const weeks=[];for(let i=0;i<cells.length;i+=7)weeks.push(cells.slice(i,i+7));
  return weeks;
}
function _calNav(dir){_calDate=new Date(_calDate.getFullYear(),_calDate.getMonth()+dir,1);_calZoomWeek=null;_calSelDay=null;_renderHomeCalendar();}
// Navigation SEMAINE (vue zoomée) : ±7 jours, en traversant les mois si besoin. Le mois affiché suit le jeudi de la semaine (mois dominant).
function _calNavWeek(dir){
  const weeks=_calWeeksFor(_calDate.getFullYear(),_calDate.getMonth());
  const wk=weeks[_calZoomWeek];
  if(!wk){_calNav(dir);return;}
  const mon=wk[0].d;
  const newMon=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+dir*7);
  const thu=new Date(newMon.getFullYear(),newMon.getMonth(),newMon.getDate()+3); // jeudi = mois dominant (ISO)
  _calDate=new Date(thu.getFullYear(),thu.getMonth(),1);
  const nw=_calWeeksFor(thu.getFullYear(),thu.getMonth());
  let idx=nw.findIndex(w=>w.some(c=>_calYmd(c.d)===_calYmd(newMon)));
  _calZoomWeek=idx<0?0:idx;
  _calSelDay=null;
  _renderHomeCalendar();
}
// Dispatcher des flèches : mois si vue mois, semaine si vue zoomée.
function _calArrow(dir){ if(_calZoomWeek===null)_calNav(dir); else _calNavWeek(dir); }
function _calZoom(wi){_calZoomWeek=wi;_renderHomeCalendar();}

function updatePill(){
  const p=document.getElementById('sync-pill'),d=document.getElementById('sync-dot'),l=document.getElementById('sync-lbl');
  if(p){if(S.connected){p.className='sync-pill ok';if(d)d.style.background='var(--green)';if(l)l.textContent='Sheets ✓';}
  else{p.className='sync-pill';if(d)d.style.background='var(--t3)';if(l)l.textContent='Sheets';}}
  // RETRAIT VOLONTAIRE, ft-v1220 (R30 : un retrait qui ne s ecrit pas redevient un bug).
  // Une seconde branche « Inline home pill » cherchait ici trois elements d une ancienne
  // pastille de synchro posee DANS l Accueil. Les trois conteneurs n existent nulle part
  // dans index.html : mesure par instrumentation de renderHome(), 3 requetes DOM sur 21
  // rendaient null A CHAQUE RENDU, depuis toujours. Les VRAIS identifiants, sync-pill /
  // sync-dot / sync-lbl (la pastille de l en-tete), sont traites juste au-dessus et ne
  // bougent pas. Ne pas « reparer » cette absence : la pastille d Accueil n existe plus.
}

// ─── NUTRITION SCREEN ────────────────────────────────────────
function setNuPhase(phase){
  S.nutritionPhase=phase; persist();
  document.getElementById('pb-charge').classList.toggle('active',phase==='charge');
  document.getElementById('pb-decharge').classList.toggle('active',phase==='decharge');
  renderNutrition();
}
// Régime cétogène (keto, retour Emma) : bascule les macros en 5% glucides / 15% prot / 80% lipides
// Un mode alimentaire à la fois : re-cliquer sur le mode actif le désactive (pas de piège).
// `S.keto` reste synchronisé — plusieurs endroits du code le lisent encore (rétrocompatibilité).
function setFoodMode(v){
  S.foodMode=(S.foodMode===v?'':v);
  S.keto=(S.foodMode==='keto');
  persist();
  if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  renderNutrition();
}
function setFasting(v){
  S.fasting=(S.fasting===v?'':v);
  persist();
  if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
  renderNutrition();
}
function toggleKeto(){ setFoodMode('keto'); }  // ancien nom : gardé, des raccourcis peuvent l'appeler


// ─── Réglage manuel des calories/macros (retour testeuse : « pouvoir corriger moi-même ») ──
function openKcalEdit(){
  const m=calcMacros(S.nutritionPhase);
  const inp=document.getElementById('kcal-edit-inp');
  if(inp)inp.value=(m.calories!=null)?m.calories:'';
  const auto=document.getElementById('kcal-edit-auto');
  /* ⛔ `m.autoCalories` vaut `null` quand le profil ne permet pas de calcul — et
     `null.toLocaleString()` LÈVE UNE ERREUR, donc la modale ne s'ouvrait plus du tout.
     On dit ce qu'on sait : l'app ne calcule pas, la personne peut quand même fixer sa cible. */
  if(auto)auto.textContent=(m.autoCalories!=null)
    ? ("Calcul auto de l'app : "+m.autoCalories.toLocaleString('fr-FR')+" kcal (d'après ton profil et ton objectif).")
    : ("L'app ne peut pas encore calculer ta cible — il manque "+_etManquants(m.manquants)+". Tu peux fixer ton chiffre toi-même ci-dessous.");
  const reset=document.getElementById('kcal-edit-reset');
  if(reset)reset.style.display=m.isManual?'':'none';
  _kcalPreview();
  const o=document.getElementById('ov-kcal-edit');if(o)o.classList.add('open');
}
function _kcalPreview(){
  const inp=document.getElementById('kcal-edit-inp');
  const v=inp?Math.round(numFR(inp.value)||0):0;
  const mm=(typeof macrosForKcal==='function')?macrosForKcal(v):{prot_g:0,carbs_g:0,fat_g:0};
  const set=(id,val)=>{const e=document.getElementById(id);if(e)e.textContent=val+' g';};
  set('kcal-pv-prot',mm.prot_g);set('kcal-pv-carb',mm.carbs_g);set('kcal-pv-fat',mm.fat_g);
  /* ⚖️ B3 : à chaque frappe, si ce chiffre est incompatible avec les macros qu'il donnera, on le dit —
     un chiffre accepté en silence se lirait « validé ». Seulement pour une valeur enregistrable.
     ⛔⛔ MÊME SOURCE QUE LA CARTE, cycle séance/repos compris (corrigé le 30/09 après contre-vérification) :
     la note lisait les macros SANS le cycle — elle restait vide alors qu'un jour de repos était
     incompatible, ou annonçait +304 quand la carte disait +70. On SIMULE donc la cible tapée et on lit
     `calcMacros`, exactement ce que la carte lira après « Enregistrer ». Même geste que `ecartNiveauKcal`
     (state.js) : on simule, on n'applique pas, et on REMET toujours (`finally`). Aucun calcul refait. */
  const nt=document.getElementById('kcal-pv-note');
  if(nt){
    let sim=null;
    if(v>=800&&v<=6000){
      const gard=S.manualKcal;
      try{ S.manualKcal=v; sim=calcMacros(S.nutritionPhase); }catch(e){ sim=null; }
      finally{ S.manualKcal=gard; }
    }
    nt.innerHTML=sim?_incompatibleHTML(sim):'';
  }
}
/* ⚖️ B3 — LES JOURS OÙ LA CIBLE EST INCOMPATIBLE, lus dans `calcMacros(...)` (incompatible + cycle), pour
   la carte, la note du réglage manuel et le toast : un seul endroit décide « quel jour, quel écart » (R2).
   `jour` vaut null quand il n'y a pas de cycle : tous les jours sont alors pareils. */
function _joursIncompatibles(m){
  const i=m&&m.incompatible; if(!i) return [];
  const l=[];
  if(i.ecart>0) l.push({jour:(m.cycle&&m.cycle.jour)||null,aujourdhui:true,ecart:i.ecart,macros:i.macros,ecrete:i.ecrete});
  if(i.autre) l.push({jour:i.autre.jour,aujourdhui:false,ecart:i.autre.ecart,macros:i.autre.macros,ecrete:i.autre.ecrete});
  return l;
}
/* Le toast tient sur UNE ligne (`white-space:nowrap`, style.css) : mesuré à 390 px, « Objectif réglé sur …
   — incompatible avec tes macros (+…), détail dans Nutrition » débordait des deux côtés. Court et complet,
   le détail reste dans la carte et l'aperçu. Pire cas mesuré (4 chiffres) : 343 px sur 390. */
function _toastIncompatible(L){
  const n=v=>Math.round(v).toLocaleString('fr-FR');
  if(L.length>1){ const e=L.map(d=>d.ecart).sort((a,b)=>a-b); return 'Cible incompatible : +'+n(e[0])+' à +'+n(e[e.length-1])+' kcal.'; }
  const d=L[0];
  return 'Cible incompatible : +'+n(d.ecart)+' kcal'+(d.jour==='repos'?' au repos':(d.jour==='seance'?' en séance':''))+'.';
}
/* ⚖️ B3 (30/09/2026, décision de Michel) — QUAND LA CIBLE EST INCOMPATIBLE AVEC LES RÈGLES MACROS
   ACTUELLES, L'ÉCRAN LE DIT. Rien n'est recalculé ici : tout vient de `calcMacros(...).incompatible`
   (state.js `_cibleIncompatible`) — R2. Vide dans tous les autres cas : on n'explique rien qui n'arrive
   pas. Ton factuel, pas de reproche (Constitution P21). */
function _incompatibleHTML(m){
  const L=_joursIncompatibles(m); if(!L.length||m.calories==null) return '';
  const n=v=>Math.round(v).toLocaleString('fr-FR');
  const J={repos:'Un jour de repos',seance:'Un jour de séance'};
  let txt='⚠️ <b>Ta cible de '+n(m.calories)+' kcal est incompatible avec les règles de répartition actuelles.</b> ';
  if(L[0].jour==null){
    /* Sans cycle, tous les jours sont pareils. Ce qui a été écrêté se NOMME : les glucides d'ordinaire,
       les lipides en kéto (où ce sont les protéines et les 5 % de glucides qui dépassent déjà). */
    const d=L[0];
    txt+=(d.ecrete==='lipides'
        ?'Tes protéines et tes glucides kéto (calculés sur ton poids et ton régime) font déjà <b>'
        :'Tes protéines (calculées sur ton poids et ton objectif) et tes lipides (25 % de ta cible) font déjà <b>')+n(d.macros)
      +' kcal</b>, soit <b>'+n(d.ecart)+' kcal de plus</b> que la cible — les '+(d.ecrete||'glucides')+' tombent à 0. '
      +'Ces macros ne respectent donc PAS la cible ; l\'app ne modifie ni l\'une ni les autres.';
  } else {
    /* Avec le cycle séance/repos : chaque jour concerné est NOMMÉ, avec son écart exact. */
    L.forEach(d=>{ txt+=J[d.jour]+(d.aujourdhui?' (aujourd\'hui)':'')+' : tes macros font <b>'+n(d.macros)
      +' kcal</b>, soit <b>'+n(d.ecart)+' kcal de plus</b> — les '+(d.ecrete||'glucides')+' tombent à 0. '; });
    txt+=(L.length===1?'L\'autre jour tient. Ce jour-là, les macros':'Ces jours-là, les macros')
      +' ne respectent donc PAS la cible ; l\'app ne modifie ni l\'une ni les autres.';
  }
  return '<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:10px;padding:9px 11px;margin-top:10px;">'
    +'<span style="font-size:11.5px;color:var(--t2);line-height:1.45;">'+txt+'</span></div>';
}
function saveKcalEdit(){
  const inp=document.getElementById('kcal-edit-inp');
  let v=inp?Math.round(numFR(inp.value)||0):0;
  if(!(v>0)){toast('Entre un nombre de calories valide','info');return;}
  v=Math.max(800,Math.min(6000,v));
  /* B2 : le même propriétaire que la relecture. ⛔ Les appels restent sur LEUR ligne : en 20eac697,
     ce commentaire écrit en fin de ligne avait avalé persist/closeKcalEdit/renderNutrition (B-CCCLXVI). */
  S.manualKcal=_kcalManuelleValide(v);
  persist();closeKcalEdit();renderNutrition();
  /* ⚖️ B3 : un ✅ dirait « validé » — pas quand les macros imposent davantage que ce chiffre.
     ⛔ Le verdict porte sur TOUT le cycle : compatible aujourd'hui mais pas un jour de repos (ou de séance)
     reste une cible incompatible — une coche verte dirait le contraire de la carte Nutrition. */
  const _jours=_joursIncompatibles(calcMacros(S.nutritionPhase));
  if(_jours.length) toast(_toastIncompatible(_jours),'info');
  else toast('Objectif réglé sur '+v.toLocaleString('fr-FR')+' kcal ✅','success');
}
function resetKcalAuto(){
  S.manualKcal=0;persist();closeKcalEdit();renderNutrition();
  toast('Calories remises en automatique','info');
}
function closeKcalEdit(){const o=document.getElementById('ov-kcal-edit');if(o)o.classList.remove('open');}
/* ═══ « OÙ TU EN ES » — LA PREMIÈRE CHOSE QU'ON VOIT EN ARRIVANT (18/08/2026) ══════════════
   Michel, en expliquant pourquoi il n'utilise pas la nutrition de sa propre app : *« même moi
   ça me saoule de l'utiliser, c'est assez mal fait »* · *« ce n'est pas intuitif, je veux
   commencer la semaine prochaine pour voir où j'en suis, comment ça fonctionne »*.

   ⭐ LE DIAGNOSTIC N'EST PAS UN BUG, C'EST UNE QUESTION MAL POSÉE. L'écran répondait à
   « combien il te reste à manger aujourd'hui » — une question qui n'a de sens que si on a déjà
   tout noté. La vraie question en ouvrant l'app, c'est **« où j'en suis »**.

   ⚠️⚠️ LA RÈGLE QUI TIENT TOUT : **UNE SEMAINE INCOMPLÈTE PRODUIT UNE MOYENNE HONNÊTE.**
   On divise par le nombre de jours RÉELLEMENT notés, jamais par 7 — et on écrit combien il y en
   a. Diviser par 7 quand 3 jours sont notés affiche une sous-alimentation qui n'existe pas, et
   c'est exactement le genre de chiffre faux qui fait abandonner un suivi (P21 : la nutrition ne
   doit jamais devenir une source de stress).
   ⚠️ ET ON N'AFFICHE RIEN QUAND ON NE SAIT RIEN : zéro jour noté → une invitation, pas un
   « 0 / 2 600 kcal » qui ressemble à un reproche (R29 — on ne fait pas dire à une absence de
   donnée ce qu'elle ne dit pas). */
/* ⚠️ `sansAujourdhui` : la journée EN COURS n'entre pas dans la moyenne (19/08/2026).
   Trouvé par les deux relectures extérieures, et c'est le même défaut que le « /7 » corrigé la
   veille, simplement déplacé d'un cran : une journée où l'on n'a noté que le petit-déjeuner
   compte comme une journée entière et tire la moyenne vers le bas. Aujourd'hui est, par
   construction, une journée incomplète — la compter garantit un chiffre faux tous les matins. */
function _nutriJoursNotes(n, sansAujourdhui){
  const jours=[], vus={}, td=today();
  (S.foodLog||[]).forEach(e=>{ if(e&&e.date) vus[e.date]=1; });
  const d0=new Date();
  for(let i=0;i<n;i++){
    const d=new Date(d0.getTime()-i*864e5);
    const k=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().split('T')[0];
    if(vus[k] && !(sansAujourdhui && k===td)) jours.push(k);
  }
  return jours;
}
/* 🍽️ LA CARTE DU JOUR (26/08/2026, ft-v1025) — chantier `docs/MACROS-A.md`.
   ⭐ CE QU'ELLE RÈGLE, MESURÉ : il fallait 3,3 écrans pour savoir où on en est, et la cible du
   jour était écrite DEUX FOIS à 200 px d'écart. Elle est maintenant écrite une seule fois, en
   petit, et le gros chiffre est le RÉEL : ce qui a été mangé.
   ⛔⛔ TANT QUE RIEN N'EST NOTÉ, ELLE N'AFFICHE AUCUN CHIFFRE. Un « 0 / 3 144 » à 9 h du matin
   n'est pas une information, c'est un constat d'échec adressé à quelqu'un qui n'a pas encore
   déjeuné — c'est le défaut corrigé le 19/08 sur la carte de la semaine, et un témoin le tient
   depuis (LIII). *Un faux zéro se lit comme un vrai.*
   ⛔ AUCUN ROUGE D'ÉCHEC SUR UN DÉPASSEMENT (Constitution P21, anti-TCA) : les anneaux se
   remplissent jusqu'à 100 % et s'arrêtent, la ligne dit « un jour, pas une tendance ». Le rouge
   est réservé à ce qui est dangereux, jamais à ce qui est simplement au-dessus.
   ⛔ ET L'ÉCHELLE ROUGE→VERT DE L'ANNEAU DE RÉCUP N'EST PAS REPRISE : un anneau de protéines à
   47 % en début d'après-midi s'afficherait rouge alors que la journée n'est pas finie.
   ⚠️ LA TECHNIQUE EST CELLE DE LA BANDE DES 7 JOURS DU JOURNAL (SVG, ft-v1004), pas celle de
   l'anneau de récup — celui-là est en `conic-gradient` + masques (style.css), parce qu'il lui
   faut une couleur qui CHANGE le long de l'arc. Ici la couleur est fixe : le SVG suffit, et il
   se redimensionne sans recette. */
function _renderAujourdhui(macros){
  const el=document.getElementById('nu-today-body'); if(!el) return;
  const jour=document.getElementById('nu-today-day');
  if(jour){
    /* ⏰ À MIDI — la famille « fuseaux horaires » de BUGS.md : `new Date('2026-08-26')` est
       interprété en UTC et peut afficher la veille à Paris. */
    const d=new Date(today()+'T12:00:00');
    jour.textContent='Aujourd\'hui · '+d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric'});
  }
  const auj=(typeof _foodTotals==='function')?_foodTotals(today()):{kcal:0,prot:0,carbs:0,fat:0};
  const noteAuj=(S.foodLog||[]).some(e=>e&&e.date===today());
  /* ⛔ AUCUN CHIFFRE TANT QUE RIEN N'EST NOTÉ — mais pas une boîte vide non plus : un cadre sans
     rien dedans se lit comme un chargement qui n'a pas abouti. Une phrase, zéro nombre. */
  /* ⛔⛔ PAS DE PROFIL, PAS DE CIBLE — ET ON LE DIT ICI, dans la première carte de l'onglet
     (21/09/2026). *L'app ne doit jamais présenter comme plan personnalisé un résultat calculé
     avec des informations insuffisantes.* ⭐ Une phrase, zéro chiffre, et la SORTIE reste
     ouverte : ce qui a été mangé s'affiche quand même (R24 — informer sans bloquer).
     ⛔ Une seule place pour ce message, et c'est la plus visible : le répéter sous les macros
     ferait du bruit là où une phrase suffit (**R25** — la pop-up annonce, l'aide explique). */
  if(macros.indisponible||macros.calories==null){
    el.innerHTML='<div style="font-size:12.5px;color:var(--t3);line-height:1.45;margin-top:8px;">'
      +'Complète ton profil pour calculer tes besoins — il manque <b style="color:var(--t2);">'
      +_etManquants(macros.manquants&&macros.manquants.length?macros.manquants:['ton poids'])+'</b>.'
      +(noteAuj?('<br>Tu as noté <b style="color:var(--t2);">'+Math.round(auj.kcal).toLocaleString('fr-FR')
                 +' kcal</b> aujourd\'hui — on les compte, on ne les compare à rien pour l\'instant.'):'')
      +'</div>';
    return;
  }
  /* ⛔ AUCUN CHIFFRE TANT QUE RIEN N'EST NOTÉ — mais pas une boîte vide non plus : un cadre sans
     rien dedans se lit comme un chargement qui n'a pas abouti. Une phrase, zéro nombre. */
  if(!noteAuj){
    el.innerHTML='<div style="font-size:12.5px;color:var(--t3);line-height:1.4;margin-top:8px;">Rien de noté pour l\'instant.</div>';
    return;
  }
  const cible=macros.calories||0;
  const mange=Math.round(auj.kcal);
  const reste=cible-mange;
  const pct=cible?Math.min(100,Math.round(mange/cible*100)):0;

  /* ⭕ Un anneau par macro. Circonférence = 2πr avec r=40, soit ≈ 251,3. Le trait part du haut
     (rotation -90°). Le tour de piste est PLUS LARGE que l'arc coloré : c'est ce qui donne la
     profondeur — pas une teinte inventée (leçon de l'anneau de récup, trois retours de Michel
     sur un gris qui ne se voyait pas sur un iPhone). */
  const anneau=(val,cib,lbl,coul,etat)=>{
    const v=Math.round(val||0), c=Math.round(cib||0);
    const p=c?Math.min(100,v/c*100):0;
    const C=251.3, off=(C*(1-p/100)).toFixed(1);
    return '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;">'
      +'<div style="position:relative;width:92px;height:92px;">'
        +'<svg width="92" height="92" viewBox="0 0 92 92" style="display:block;transform:rotate(-90deg);">'
          +'<circle cx="46" cy="46" r="40" fill="none" stroke="var(--bg3)" stroke-width="8"/>'
          +(p>0?'<circle cx="46" cy="46" r="40" fill="none" stroke="'+coul+'" stroke-width="6"'
            +' stroke-linecap="round" stroke-dasharray="'+C+'" stroke-dashoffset="'+off+'"/>':'')
        +'</svg>'
        +'<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;">'
          +'<span style="font-family:var(--font-cond);font-size:22px;font-weight:700;color:var(--t1);line-height:1;">'+v+'</span>'
          +'<span style="font-size:9.5px;color:var(--t3);font-weight:700;margin-top:1px;">/ '+c+' g</span>'
        +'</div>'
      +'</div>'
      +'<span style="font-size:9.5px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.08em;">'+lbl+'</span>'
      +(etat?'<span style="font-size:9.5px;color:'+(etat.vert?'var(--green)':'var(--t3)')+';line-height:1.25;text-align:center;margin-top:2px;">'+etat.txt+'</span>':'')
      +'</div>';
  };
  /* ⛔⛔ L'ÉTAT SOUS CHAQUE ANNEAU — ET IL NE VIENT D'AUCUNE TOLÉRANCE INVENTÉE (ft-v1102).
     La demande était « PROTÉINES 181 g — objectif pratiquement atteint ». **« Pratiquement »
     exige un seuil** (95 %&nbsp;? 98 %&nbsp;?) qu'**aucune source du projet ne fournit** — le
     poser reviendrait à inventer la tolérance que la consigne interdit. *On ne l'écrit pas.*
     ⭐ Ce qui EXISTE, en revanche, et qui répond à la vraie question (« pourquoi ce chiffre-là
     aujourd'hui&nbsp;? ») : le **cyclage**. Mesuré en ft-v1098, la cible glucides va de 368 à
     478 g et les lipides de 56 à 82 g **selon le jour**, quand les protéines ne bougent
     **jamais** (amplitude 0 g). Chaque anneau dit donc ce que le jour fait à SA macro.
     ⛔ Et « atteint » remplace tout le reste dès que la cible est touchée : c'est l'information
     la plus utile, et **c'est le seul état coloré** — aucun rouge d'échec en face (P21). */
  const _etatMacro=(cur,cible,quoi)=>{
    if(cible>0 && cur>=cible) return {txt:'atteint', vert:true};
    const c=macros.cycle;
    if(!c||!c.dCarbs) return null;                    // pas de cyclage : rien à expliquer
    const seance=c.jour==='seance';
    if(quoi==='prot')  return {txt:'identique chaque jour'};
    if(quoi==='carbs') return {txt:(seance?'↑':'↓')+'&nbsp;'+(seance?'jour de séance':'jour de repos')};
    return {txt:(seance?'↓':'↑')+'&nbsp;'+(seance?'jour de séance':'jour de repos')};
  };

  el.innerHTML=
     '<div style="display:flex;align-items:baseline;gap:7px;margin-top:8px;">'
      +'<span style="font-family:var(--font-cond);font-size:40px;font-weight:700;color:var(--t1);line-height:1;">'+mange.toLocaleString('fr-FR')+'</span>'
      +'<span style="font-size:12.5px;color:var(--t3);font-weight:700;">kcal mangées</span>'
    +'</div>'
    +'<div style="height:4px;border-radius:3px;background:var(--bg3);overflow:hidden;margin:10px 0 7px;">'
      +'<div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,var(--red2),var(--red));border-radius:3px;"></div></div>'
    /* ⛔⛔ « X KCAL RESTANTES » N'EST PLUS L'INFORMATION DOMINANTE (décision Michel, ft-v1102).
       La formulation crée une **dette psychologique** : *« il me reste 800 kcal → je dois manger
       800 kcal »*. Le calcul, lui, ne change pas d'une virgule — il continue d'alimenter
       « ce qu'il te reste, en vrai » juste dessous, qui le traduit en **aliments réels**, donc
       en quelque chose d'actionnable. *On déplace le nombre là où il sert, on ne le supprime pas.*
       ⛔ Ce qui prend sa place est le TYPE DE JOUR, pas la cible : la cible est déjà en
       en-tête, et l'écrire ici la mettrait **deux fois dans la même carte** (R2) — je l'ai
       recréée deux fois avant de le voir. ⛔ Sans cyclage : **rien**. *Un espace vide n'est pas
       un défaut ; une information écrite deux fois en est un.*
       ⛔ « Un jour, pas une tendance » RESTE sur le dépassement : c'est ce qui empêche de le lire
       comme un échec (R12, anti-TCA P21). */
    +'<div style="font-size:12.5px;color:var(--t3);">'
      +(reste>=0 ? (macros.cycle&&macros.cycle.dCarbs
                      ? (macros.cycle.jour==='seance'?'🍚 Jour de séance':'😴 Jour de repos')
                      : '')          /* ⛔ pas de cyclage → rien : la cible est déjà en en-tête */
                 : '<span style="color:var(--t2);">Cible dépassée de '+Math.abs(reste).toLocaleString('fr-FR')+' kcal.</span> Un jour, pas une tendance.')
    +'</div>'
    +'<div style="display:grid;grid-template-columns:repeat(3,1fr);justify-items:center;gap:6px;margin-top:14px;padding-top:14px;border-top:1px solid var(--sep);">'
      +anneau(auj.prot ,macros.prot_g ,'Protéines','var(--green)' ,_etatMacro(auj.prot ,macros.prot_g ,'prot'))
      +anneau(auj.carbs,macros.carbs_g,'Glucides' ,'var(--orange)',_etatMacro(auj.carbs,macros.carbs_g,'carbs'))
      +anneau(auj.fat  ,macros.fat_g  ,'Lipides'  ,'var(--gold)'  ,_etatMacro(auj.fat  ,macros.fat_g  ,'fat'))
    +'</div>'
    /* 🔭 LA CIBLE DU JOUR N'EST PAS LA CIBLE DE TOUS LES JOURS — ON LE DIT ICI (ft-v1098).
       ⛔⛔ MESURÉ : le moteur prescrit à la même personne **368 à 478 g** de glucides et
       **56 à 82 g** de lipides selon le jour. La carte n'en montrait qu'un, sans dire lequel —
       donc quelqu'un qui mange pareil tous les jours se voyait « en dessous » un jour et
       « au-dessus » le lendemain, sans comprendre pourquoi. *C'est ft-v1027 : deux valeurs
       justes, une seule affichée, et rien qui nomme la fenêtre.*
       ⛔ UNE LIGNE, ZÉRO CHIFFRE RECOPIÉ : les deux bouts vivent dans « comment c'est calculé »,
       qui est la surface qui EXPLIQUE (**R25** — la carte annonce, l'aide explique). Recopier
       les nombres ici les ferait diverger le jour où l'un des deux blocs change (**R2**).
       ⛔ Rien ne s'affiche s'il n'y a pas de cyclage (kéto, low carb, 0 ou 7 séances/semaine,
       moins d'une semaine d'historique) : on n'explique pas une variation qui n'a pas lieu. */
    +(function(){
       const c=macros.cycle;
       if(!c||!c.dCarbs) return '';
       return '<div style="font-size:11px;color:var(--t3);margin-top:8px;text-align:center;">'
         +'Tes deux cibles du jour dans « comment c’est calculé ».</div>';
     })()
    /* 🍽️ « Ce qu'il te reste, en vrai » : le MÊME bloc que dans le Journal, un seul code (R2). */
    +(typeof _blocResteHTML==='function'?_blocResteHTML(today()):'');
}

/* ═══ 📉 LA CARTE « TON ÉVOLUTION » (ft-v1102) ══════════════════════════════════════════════
   ⛔ ELLE N'A AUCUNE INTELLIGENCE : tout vient de `tendance14j()` (state.js). L'écran lit,
   il ne dérive pas — sinon la carte et le moteur finiraient par ne plus dire la même chose (R2).
   ⛔ QUATRE ÉTATS, PAS CINQ. Et dans « données insuffisantes » : **aucune flèche, aucun
   pourcentage, aucune conclusion** — une flèche EST déjà une conclusion.
   ⛔ MILO N'APPARAÎT QUE DANS L'ÉTAT AMBIGU, et sur appui volontaire. S'il était là en
   permanence, il dirait que l'analyse locale ne suffit pas — or elle suffit dans trois cas
   sur quatre. Usage normal de l'onglet = **0 appel API**.
   ⛔ ANTI-TCA (P21) : aucun rouge d'échec, aucune injonction à « remplir ». */
function _blocEvolutionHTML(){
  if(typeof tendance14j!=='function') return '';
  const T=tendance14j(); if(!T) return '';
  const fl=(t,c)=>'<span style="color:'+c+';font-weight:700;">'+t+'</span>';
  /* Une ligne de signal : le nom, la flèche, le chiffre. Jamais de flèche sans chiffre. */
  const ligne=(lbl,val,coul)=>'<div style="display:flex;justify-content:space-between;align-items:baseline;'
    +'gap:10px;font-size:12.5px;padding:2.5px 0;"><span style="color:var(--t2);">'+lbl+'</span>'
    +'<span style="color:'+(coul||'var(--t1)')+';font-weight:700;white-space:nowrap;">'+val+'</span></div>';

  let ic,titre,corps='',pied='',bouton='';
  const fen='Sur '+T.fenetre+' jours';

  if(T.etat==='insuffisante'){
    ic='○'; titre='Pas encore assez de données pour analyser ton évolution';
    /* ⛔ On NOMME ce qui manque — sans chiffre de tendance, sans flèche. */
    corps='<div style="font-size:12px;color:var(--t3);line-height:1.45;margin-top:5px;">'
      +(T.manque.length?'Il manque&nbsp;: '+T.manque.join('&nbsp;· '):'')+'</div>';
  }else{
    const L=[];
    if(T.poids){
      const c = T.poids.dans===true?'var(--green)' : T.poids.dans===false?'var(--orange)' : 'var(--t2)';
      const s = T.poids.kgSem>0?'↗' : T.poids.kgSem<0?'↘' : '→';
      L.push(ligne('Poids', s+'&nbsp;'+(T.poids.kgSem>0?'+':'')+String(T.poids.kgSem).replace('.',',')+'&nbsp;kg/sem', c));
    }
    if(T.force){
      /* ⛔ Une baisse sur une semaine à volume effondré est une DÉCHARGE : on ne la colorie pas
         comme une régression, et on le DIT plutôt que de la faire disparaître. */
      const c = T.force.decharge?'var(--t2)' : T.force.pct>=0?'var(--green)':'var(--orange)';
      const s = T.force.pct>0?'↗' : T.force.pct<0?'↘' : '→';
      L.push(ligne('Force'+(T.force.decharge?' <span style="color:var(--t3);font-weight:400;">(semaine allégée)</span>':''),
        s+'&nbsp;'+(T.force.pct>0?'+':'')+String(T.force.pct).replace('.',',')+'&nbsp;%', c));
    }
    /* 🍽️⛔⛔ L'APPORT MOYEN, ET C'EST LE MAILLON QUI MANQUAIT (ft-v1107).
       La carte disait « 14 j notés » — un COMPTE. Elle dit maintenant ce qui a été mangé, à
       côté de la tendance de poids : c'est la relation apport → cible → poids → objectif, sur
       une seule carte et une seule fenêtre.
       ⛔⛔ AUCUNE COULEUR DE JUGEMENT SUR L'APPORT (P21, anti-TCA) : le poids et la force sont
       colorés parce qu'ils décrivent une trajectoire ; un apport sous sa cible n'est **pas** un
       échec, c'est un fait. *Le vert et l'orange, ici, se liraient comme une note.*
       ⛔ ET LES JOURS ÉCARTÉS SONT DITS : un jour mis de côté en silence est une moyenne
       truquée. Mesuré : un seul jour à un repas déplace la moyenne de 269 kcal/j. */
    if(T.alim.kcal){
      const k=T.alim.kcal;
      const ec = (k.ecart===null) ? ''
        : (Math.abs(k.ecart)<=100 ? ' <span style="color:var(--t3);font-weight:400;">≈ ta cible</span>'
          : ' <span style="color:var(--t3);font-weight:400;">'+(k.ecart<0?'−':'+')
            +Math.abs(k.ecart).toLocaleString('fr-FR')+' vs cible</span>');
      L.push(ligne('Apport <span style="color:var(--t3);font-weight:400;">('+k.jours+'&nbsp;j complets)</span>',
        k.moy.toLocaleString('fr-FR')+'&nbsp;kcal/j'+ec, 'var(--t1)'));
    }
    L.push(ligne('Nutrition', T.alim.etat==='solide'?'✓&nbsp;'+T.alim.jours+'&nbsp;j notés'
                            : T.alim.jours+'&nbsp;j notés',
                 T.alim.etat==='solide'?'var(--green)':'var(--t2)'));
    corps='<div style="margin-top:7px;">'+L.join('')+'</div>'
      /* ⛔ La raison de l'écart est écrite SOUS le bloc, en petit : elle explique un chiffre,
         elle ne réclame rien (P21 — pas d'injonction à mieux noter). */
      +((T.alim.kcal && T.alim.ecartes>0)
        ? '<div style="font-size:11px;color:var(--t3);margin-top:6px;line-height:1.4;">'
          +T.alim.ecartes+' jour'+(T.alim.ecartes>1?'s':'')+' à moitié noté'+(T.alim.ecartes>1?'s':'')
          +' mis de côté — '+(T.alim.ecartes>1?'ils fausseraient':'il fausserait')+' la moyenne vers le bas.</div>'
        : '');

    if(T.etat==='coherente'){
      ic='✓'; titre='Tu progresses dans la direction prévue';
      pied='<b style="color:var(--t1);">Continue comme ça.</b>';
    }else if(T.etat==='partielle'){
      ic='◐'; titre='Les premières tendances apparaissent';
      pied='<span style="color:var(--t3);">Encore un peu tôt pour conclure.</span>'
        +(T.manque.length?'<br><span style="color:var(--t3);">Il manque&nbsp;: '+T.manque.join('&nbsp;· ')+'</span>':'');
    }else{
      /* ⛔ « À regarder de plus près » plutôt que « directions différentes » : le titre doit
         rester vrai quand les deux signaux sont mauvais ENSEMBLE — ils ne divergent pas alors,
         et l'app ne doit pas pour autant conclure à leur place. */
      ic='⇅'; titre='À regarder de plus près';
      pied='<span style="color:var(--t2);">'
        +(T.faits.indexOf('poids')>=0 && T.poids ? 'Ton poids évolue hors de la plage attendue pour ton objectif. ':'')
        +(T.faits.indexOf('force')>=0 && T.force ? 'Tes charges baissent sur la période. ':'')
        +'</span>';
      bouton='<div onclick="_evolutionVersMilo()" style="margin-top:10px;display:inline-flex;align-items:center;gap:7px;'
        +'font-size:12.5px;font-weight:700;color:var(--t1);background:var(--bg3);border:1px solid var(--sep);'
        +'border-radius:10px;padding:8px 13px;cursor:pointer;-webkit-tap-highlight-color:transparent;">'
        +'🤖 Analyser avec Milo</div>';
    }
  }

  return '<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:14px;padding:11px 13px;margin-bottom:12px;">'
    +'<div style="font-size:10.5px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:5px;">Ton évolution</div>'
    +'<div style="display:flex;align-items:baseline;gap:7px;">'
      +'<span style="font-size:13px;">'+ic+'</span>'
      +'<span style="font-size:14.5px;font-weight:700;color:var(--t1);line-height:1.25;">'+titre+'</span></div>'
    +'<div style="font-size:10.5px;color:var(--t3);margin-top:2px;">'+fen+'</div>'
    +corps
    +(pied?'<div style="font-size:12.5px;margin-top:8px;line-height:1.45;">'+pied+'</div>':'')
    +bouton
    +'</div>';
}
/* ⛔ LE SEUL CHEMIN QUI COÛTE UN APPEL, ET IL EST VOLONTAIRE. On n'appelle rien ici : on
   ouvre le Coach avec une question pré-écrite, la personne l'envoie si elle le veut. */
function _evolutionVersMilo(){
  try{
    const T=(typeof tendance14j==='function')?tendance14j():null;
    if(!T) return;
    /* ⛔ CONTEXTE COMPACT : les tendances et la fenêtre, JAMAIS le journal alimentaire. */
    const bouts=[];
    if(T.poids) bouts.push('mon poids évolue de '+String(T.poids.kgSem).replace('.',',')+' kg/semaine');
    if(T.force) bouts.push('mes charges de '+(T.force.pct>0?'+':'')+String(T.force.pct).replace('.',',')+' % (sur '+T.force.paires+' comparaison'+(T.force.paires>1?'s':'')+' à répétitions égales)');
    bouts.push(T.alim.jours+' jours de repas notés sur '+T.fenetre);
    const q='Sur '+T.fenetre+' derniers jours : '+bouts.join(', ')+'. Ces signaux ne vont pas tous dans le sens de mon objectif — qu\'est-ce que tu en penses ?';
    goScreen('coach');
    setTimeout(()=>{ const i=document.getElementById('coach-inp');
      if(i){ i.value=q; i.focus(); try{i.dispatchEvent(new Event('input'));}catch(e){} } },350);
  }catch(e){ console.warn('[FT evolution]',e); }
}

/* 🍽️ CE QUE LE RESTE REPRÉSENTE VRAIMENT (26/08/2026, ft-v1019) — demande de Michel :
   *« à 14h, il te reste 150 g de prot à manger, tu peux faire 1 shake de prot et 150 g de
   poulet »*. ⭐⭐ Les chiffres du reste étaient DÉJÀ affichés, ligne par ligne — et ils ne
   servaient à rien : *personne ne sait à quoi ressemblent 150 g de protéines dans une
   assiette.* Ce qui manquait n'était pas la donnée, c'était sa TRADUCTION.
   ⛔ UN SEUL CODE POUR LES DEUX ONGLETS (ft-v1025, R2) : le Journal et la carte du jour
   l'affichent tous les deux, ils ne sont jamais visibles en même temps. Deux copies auraient
   divergé — on aurait corrigé un garde-fou anti-TCA d'un côté seulement.
   ⛔ AUJOURD'HUI SEULEMENT (anti-TCA, P21) : sur un jour passé, « il te manquait 40 g » est un
   reproche sur une journée qu'on ne peut plus changer. */
function _blocResteHTML(td, heure){
  if(td!==today()) return '';
  const reste=(typeof _resteDuJour==='function')?_resteDuJour(td):null;
  const idees=(typeof _ideesPourLeReste==='function')?_ideesPourLeReste(reste,heure):[];
  if(!idees.length) return '';
  /* ⛔ LE SOIR SE LIT SUR LES IDÉES, il ne se recalcule PAS ici (R2, ft-v1029) : deux lectures
     de l'horloge pourraient se contredire à la minute de bascule, et le pied de bloc dirait
     « il est tard » sous une combinaison de 500 g. Un seul propriétaire, `_estLeSoir`. */
  const soir=!!(idees[0]&&idees[0].soir);
  const cols={prot:'var(--green)',carbs:'var(--orange)',fat:'var(--gold)'};
  return '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--sep);">'
    +'<div style="font-size:11.5px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px;">Ce qu\'il te reste, en vrai</div>'
    /* ⛔⛔ DEUX COLONNES FIXES, PLUS TROIS BOÎTES QUI SE POUSSENT (ft-v1031). En flex, la
       largeur de « 429 g » et celle de « 86 g » ne sont pas les mêmes, donc TOUT ce qui suit
       se décalait : mesuré, l'idée démarrait à 125, 147 et 152 px sur trois lignes voisines —
       27 px d'écart. *Un manque et son idée se lisent en colonne : ils doivent commencer au
       même endroit.* Le manque et sa macro tiennent désormais dans une colonne de 120 px
       (mesurée sur « 222 g de protéines », le plus large : 119 px). */
    +idees.map(i=>'<div class="nu-reste-lgn" style="margin-bottom:6px;font-size:13px;line-height:1.45;">'
        +'<span><span style="color:'+cols[i.macro]+';font-weight:800;">'+i.manque+'\u00A0g</span>'
        +'<span style="color:var(--t3);"> de '+i.label+'</span></span>'
        +'<span style="color:var(--t1);font-weight:700;min-width:0;">'+(typeof _escNote==='function'?_escNote(i.idee):i.idee)
        /* ⛔ ON DIT CE QUE ÇA COUVRE VRAIMENT quand la combinaison ne suffit pas : faire croire
           qu'elle tombe juste serait une fausse précision (R29).
           ⚠️ DANS la même cellule (ft-v1031) : en flex c'était une 4ᵉ boîte, donc le « (≈ 65 g) »
           partait se coller au bord droit de la PREMIÈRE ligne pendant que l'idée courait en
           dessous — détaché de ce qu'il qualifie. Il suit maintenant le texte. */
        +((i.couvert && i.couvert < i.manque-5)?' <span style="color:var(--t3);font-weight:400;white-space:nowrap;">(≈ '+i.couvert+'\u00A0g)</span>':'')
      +'</span></div>').join('')
    /* ⛔⛔ QUAND LA CIBLE N'EST PAS RAISONNABLEMENT COUVRABLE, ON LE DIT (17/09/2026, §12).
       ⭐ POURQUOI CETTE PHRASE APPARAÎT MAINTENANT, ET PAS AVANT : jusqu'ici la quantité était
       `manque / densité` bornée à 250 g, donc elle GONFLAIT pour s'approcher du manque et
       l'écart restait petit. Depuis que la portion part de la médiane réellement observée, une
       cible très au-dessus de l'apport habituel produit un écart franc — *et c'est le
       comportement voulu : la suggestion ne ment plus sur ce qu'elle peut faire.*
       ⛔ Mais un écart franc affiché nu se lit comme un reproche. On nomme donc la raison, une
       seule fois, en bas du bloc — jamais par ligne (R25 : l'écran annonce, il ne sermonne pas).
       ⛔⛔ ET PAS LE SOIR : le bloc se tait déjà sur les manques tardifs (anti-TCA, P21) —
       ajouter « tu n'y arriveras pas » à 21 h serait exactement le stress que la nutrition ne
       doit jamais fabriquer. *La même phrase peut informer à 14 h et blesser à 21 h.*
       ⚠️ Le seuil est LARGE (moins de la moitié couverte) : on ne commente pas un écart
       ordinaire, seulement celui qui rend la suggestion visiblement insuffisante. */
    +((!soir && idees.length && idees.every(i=>i.couvert < i.manque*0.5))
       ? '<div style="font-size:11.5px;color:var(--t3);line-height:1.5;margin-top:8px;">'
         +'Tes portions habituelles ne couvriraient pas tout ce qu\'il reste aujourd\'hui. '
         +'Le calcul, lui, reste exact — c\'est la suggestion qui s\'arrête à ce qui est plausible.'
         +'</div>' : '')
    /* ⛔ « à peu près » n'est pas de la modestie de façade : la portion enregistrée est une
       estimation, et le dire évite qu'on prenne ça pour une prescription au gramme. */
    /* ⛔⛔ LE SOIR, ON NIE LE RATTRAPAGE AU LIEU DE LE SUGGÉRER (anti-TCA, P21). Sans cette
       phrase, une idée qui rétrécit à 20 h se lit comme une consigne de dernière minute —
       *« dépêche-toi, il te reste 40 minutes »* — soit exactement le stress que la nutrition
       ne doit jamais fabriquer. Et elle dit POURQUOI c'est plus léger : sinon le changement
       ressemble à un bug (R30 appliqué à l'écran). */
    +'<div class="txt-just" style="font-size:11px;color:var(--t3);line-height:1.4;margin-top:8px;">'
      +(soir?'Il est tard — <b>une idée légère, pas un rattrapage</b>. Ce qui manque ce soir ne se rattrape pas ce soir. '
            :'')
      +'À peu près — calculé sur <b>tes</b> aliments, pas sur une table générique. Une idée, pas une consigne.</div>'
    +'</div>';
}

/* 🧠 CE QUE L'APP A APPRIS DE TON ALIMENTATION (26/08/2026, ft-v1021) — 100 % local.
   Michel : *« il faut que l'application (pas Milo) apprenne du sportif côté nutrition sans que
   ça me coûte un seul appel API »*.
   ⭐⭐ POURQUOI ON LE MONTRE, ET PAS SEULEMENT EN INTERNE : un profil qu'on ne voit pas ne peut
   pas être corrigé. C'est la doctrine du profil vivant — *observer → expliquer → proposer →
   décider* : la personne doit pouvoir lire ce que l'app croit savoir d'elle.
   ⛔ ET ON DIT CE QU'ON NE SAIT PAS. En dessous de 3 jours notés, la carte annonce qu'elle n'a
   pas de quoi observer — elle ne se tait PAS, parce qu'un silence laisserait croire qu'il n'y a
   rien à apprendre (R29).
   ⚠️ DÉPLACÉE DU JOURNAL VERS MACROS le 26/08 (ft-v1025), sur décision de Michel — pas
   dupliquée : deux exemplaires auraient divergé (R2), et le Journal ne tenait déjà plus dans un
   écran depuis qu'il avait gagné deux cartes le matin même. */
function _blocApprisHTML(){
  const pa=(typeof _profilAlimentaire==='function')?_profilAlimentaire():null;
  if(!pa) return '';
  const esc=t=>(typeof _escNote==='function')?_escNote(t):t;
  let corps;
  if(pa.etat==='insuffisant'){
    /* ⛔ Le ton est FACTUEL, jamais une relance : « note ce que tu manges » serait une
       injonction, et la nutrition ne doit jamais devenir une source de pression (P21). */
    corps='<div class="txt-just" style="font-size:12.5px;color:var(--t3);line-height:1.5;">'
      +pa.nbJours+' jour'+(pa.nbJours>1?'s':'')+' noté'+(pa.nbJours>1?'s':'')+' — pas encore de quoi dégager une habitude. '
      +'À partir de 3 jours, l\'app commence à reconnaître ce que tu manges vraiment.</div>';
  } else {
    /* ═══ ⛔⛔ L'ORDRE DES REPAS ÉTAIT CELUI DU STOCKAGE (22/09/2026) ════════════════════════
       Cas réel de Michel : la carte sortait **Dîner → Déjeuner → Petit-déj → Collation 2**.
       ⭐ MESURÉ AVANT CORRECTION, et ce n'est ni un tri par fréquence, ni par heure, ni
       alphabétique : on lisait `Object.keys(pa.habitudes)`, or cet objet naît de
       `Object.keys(parRepas)` — dont les clés apparaissent dans l'ordre de **PREMIÈRE
       APPARITION de chaque repas dans `S.foodLog`**. *Un affichage qui dépend de l'ordre de
       stockage change sans que rien n'ait changé* — c'est la famille du `[0]` qui suppose un
       tri, déjà fermée par ft-v1233 À L'INTÉRIEUR d'un repas et restée ouverte ENTRE eux.

       ⭐⭐ L'ORDRE CANONIQUE NE S'ÉCRIT PAS ICI : `FOOD_MEALS` est **déjà** en ordre de journée
       (petit-déj · collation · déjeuner · collation 2 · dîner) et c'est déjà lui qui range les
       puces de l'écran d'ajout. On le lit, on ne le recopie pas (**R2**) — *une deuxième liste
       d'ordre divergerait le jour où un repas est ajouté, et le désordre reviendrait par
       l'autre bout*. Il porte lui-même l'avertissement : « un index qui dépend de l'ordre d'un
       tableau devient faux le jour où on trie ce tableau ».
       ⛔ Au passage, le `LBL={…}` local était une **2ᵉ source de vérité des libellés** : il
       disparaît, `FOOD_MEALS[].lbl` est propriétaire.

       ⛔⛔ ET UN REPAS SANS HABITUDE RESTE VISIBLE. Avant, il était simplement absent de
       `habitudes`, donc sa ligne **disparaissait** — et la carte semblait n'avoir jamais
       entendu parler du petit-déjeuner. *Une ligne absente et une ligne vide ne disent pas la
       même chose : la première se lit « ce repas n'existe pas », la seconde « je ne sais pas
       encore ».* C'est R29 appliqué à l'affichage : on dit ce qu'on ne sait pas.
       ⚠️ LA FORMULE EST NEUTRE EXPRÈS. Une ligne peut être vide pour **deux** raisons — le
       repas n'a pas assez de jours notés, ou il en a mais aucun aliment n'y revient assez.
       L'écran ne sait pas laquelle, donc il n'en nomme aucune : *un libellé plus précis que la
       donnée est un libellé faux*. Le ton reste factuel, jamais une relance à noter (P21). */
    const MM=(typeof FOOD_MEALS!=='undefined' && Array.isArray(FOOD_MEALS))?FOOD_MEALS:[];
    /* ⛔ COLONNE FIXE, PAS `min-width` (ft-v1031) : un minimum laisse la colonne grandir
       avec son texte, donc « Collation 2 ~17h » décalait sa ligne de 18 px par rapport à
       « Dîner ~21h ». Mesuré : 5 départs différents pour 5 lignes lues en colonne.
       ⭐ Les lignes vides empruntent EXACTEMENT le même gabarit — sinon elles casseraient
       l'alignement qu'on vient de payer. */
    const lgn=(lbl,h,txt,vide)=>
      '<div class="nu-lgn" style="margin-bottom:5px;font-size:12.5px;line-height:1.45;">'
      +'<span style="color:var(--t3);font-weight:700;">'+lbl+((h!==undefined)?' <span style="font-weight:400;">~'+h+'h</span>':'')+'</span>'
      +'<span style="color:var('+(vide?'--t3':'--t1')+');min-width:0;'+(vide?'opacity:.75;':'')+'">'+txt+'</span></div>';
    let lignes=MM.map(m=>{
      const hab=pa.habitudes[m.k];
      /* ⛔ ÉCHEC FERMÉ : pas d'habitude → on le DIT, on n'invente ni heure, ni aliment, ni
         fréquence. Et rien à migrer : la ligne se remplira d'elle-même au prochain rendu,
         dès que le journal franchira le seuil existant. */
      if(!hab || !hab.length) return lgn(m.lbl, undefined, 'Pas encore assez de données', true);
      return lgn(m.lbl, pa.heures[m.k], hab.map(x=>esc(x.nom)).join(' · '), false);
    }).join('');
    /* ⚠️ « Autre » N'EST PAS UN 6ᵉ REPAS et n'a donc JAMAIS de ligne vide : c'est le fourre-tout
       des lignes sans `meal` (import, très vieille entrée). Il s'affiche seulement s'il porte
       vraiment une habitude — exactement ce que faisait le `LBL` d'avant. *Le retirer en
       silence aurait fait disparaître des données réelles* (R30). */
    if(lignes && (pa.habitudes.autre||[]).length)
      lignes+=lgn('Autre', pa.heures.autre, pa.habitudes.autre.map(x=>esc(x.nom)).join(' · '), false);
    /* ⭐⭐ « SUR TOUT TON JOURNAL » N'EST PAS UNE FORMULE DE POLITESSE (26/08/2026, ft-v1026) —
       c'est ce qui empêche deux chiffres justes de se contredire à l'écran. Vu sur une vraie
       capture de Michel : cette carte annonçait « en moyenne 1920 kcal » et, 40 px plus bas,
       « Ta semaine · 2 495 kcal/j ». Les DEUX sont exacts — celle-ci porte sur l'HISTORIQUE
       ENTIER (7 jours notés étalés sur 50), celle du dessous sur les 7 DERNIERS jours — mais
       rien ne le disait, et personne ne peut le deviner. *Deux sources qui se contredisent sans
       rien pour dire laquelle parle de quoi, c'est la famille la plus vicieuse du projet, et
       elle est pire que l'absence : la personne VOIT les deux.*
       ⚠️ Et « répartis sur 50 » était un nombre NU : 50 quoi ? L'unité était dans ma tête.
       ⚠️ Le millier est séparé comme partout ailleurs — « 1920 » à côté de « 2 495 » se lit
       comme une coquille, pas comme une mesure. */
    /* ⛔ AUCUN REPAS NE PASSE LA BARRE ? ON LE DIT (22/09/2026). Depuis qu'une habitude doit
       être soutenue par le journal, la liste peut être VIDE — et un cadre qui ne contient que
       son bas de page se lit comme un chargement qui n'a pas abouti, pas comme une réponse.
       ⛔ Le ton reste factuel, jamais une relance à noter davantage (P21).
       ⭐ DEPUIS L'ORDRE FIXE, CE REPLI NE SERT PLUS QU'À L'ÉCHEC FERMÉ : les 5 lignes en état
       vide disent déjà la même chose, mieux. Il ne reste atteignable que si `FOOD_MEALS` est
       introuvable — *et dans ce cas une phrase vaut mieux qu'un cadre muet*. */
    corps=(lignes || '<div class="txt-just" style="font-size:12.5px;color:var(--t3);line-height:1.5;">'
        +'Pas encore d\'habitude qui se dégage : aucun repas n\'a été noté assez de jours pour '
        +'qu\'un aliment revienne vraiment.</div>')
      +'<div class="txt-just" style="font-size:11.5px;color:var(--t3);line-height:1.45;margin-top:8px;">'
      +'Observé sur <b>tout ton journal</b> : '+pa.nbJours+' jour'+(pa.nbJours>1?'s':'')+' noté'+(pa.nbJours>1?'s':'')
      +(pa.etendue>pa.nbJours?', étalés sur '+pa.etendue+' jours':'')
      +' · en moyenne <b>'+(+pa.moyennes.kcal).toLocaleString('fr-FR')+'\u00A0kcal</b> et <b>'+pa.moyennes.prot+'\u00A0g</b> de protéines par jour noté.'
      /* ⚠️ On DIT que c'est partiel plutôt que de laisser croire à une habitude établie (R32). */
      +(pa.etat==='partiel'?' <b>C\'est encore court</b> — l\'app décrit ces jours-là, pas tes habitudes.':'')
      +'</div>';
  }
  return '<div style="background:var(--bg2);border-radius:16px;padding:16px;box-shadow:inset 0 0 0 1px var(--sep);">'
    +'<div style="font-size:12px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px;">🧠 Ce que l\'app a appris de ton alimentation</div>'
    +corps
    /* ⛔ Le rappel qui compte pour Michel : ça ne coûte rien. */
    +'<div class="txt-just" style="font-size:11px;color:var(--t3);margin-top:8px;opacity:.85;">Calculé sur ton téléphone, sans aucun appel à l\'IA.</div>'
    +'</div>';
}

function _renderOuTuEnEs(macros){
  const el=document.getElementById('nu-ou-en-es'); if(!el) return;
  const cible=macros.calories||0, cibleP=macros.prot_g||0;
  const joursTous=_nutriJoursNotes(7);          // pour savoir s'il y a quoi que ce soit
  const jours=_nutriJoursNotes(7,true);         // pour la MOYENNE : jours terminés seulement

  // ── Personne n'a rien noté : on invite, on ne juge pas ──────────────────────────────
  if(!joursTous.length){
    el.innerHTML='<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:16px;padding:16px;">'
      +'<div style="font-family:var(--font-cond);font-size:17px;font-weight:700;color:var(--t1);">Ta semaine</div>'
      +'<div style="font-size:13px;color:var(--t2);line-height:1.45;margin-top:6px;">Note un repas et cette carte te dira où tu en es — aujourd\'hui et sur la semaine. Pas besoin de tout peser : ce qui compte, c\'est la tendance.</div>'
      +'<button class="btn btn-red" style="width:100%;margin-top:12px;padding:11px;font-size:14px;border-radius:12px;" onclick="switchNuTab(\'journal\',document.getElementById(\'ntab-journal\'));setTimeout(()=>{if(typeof openAddFood===\'function\')openAddFood();},120)">➕ Noter mon premier repas</button>'
      +'</div>';
    return;
  }

  /* ── La semaine : moyenne sur les jours NOTÉS, jamais sur 7 ────────────────────────
     ⛔⛔ ET SUR LES JOURS ASSEZ REMPLIS, DEPUIS ft-v1107 — c'est LA JUMELLE (R8), et elle
     comptait double : la distorsion de **269 kcal/j** que l'audit du 02/09 a mesurée l'a été
     **sur cette carte-ci**, pas sur la carte « Ton évolution ». La corriger seulement dans la
     carte neuve aurait laissé le défaut à l'endroit exact où il avait été chiffré, et fabriqué
     deux moyennes qui ne se calculent pas pareil à 400 px l'une de l'autre.
     ⭐ UN SEUL PROPRIÉTAIRE DE LA RÈGLE (`_joursAlimComplets`, R2) : les deux cartes ne
     diffèrent plus que par leur FENÊTRE — 7 jours ici, 14 là-bas — ce qui est dit à l'écran.
     ⛔ REPLI SÛR : si la règle écarte trop et qu'il reste moins de jours que ce qu'on avait,
     on garde ce qu'on avait. *Un garde-fou ne doit jamais faire disparaître l'information
     qu'il protège.* */
  const _jc=(typeof _joursAlimComplets==='function')?_joursAlimComplets(7):null;
  const _dispo=(_jc&&_jc.complets.length)?_jc.complets.filter(d=>jours.indexOf(d)>=0):[];
  const joursCalc=_dispo.length?_dispo:jours;
  const ecartes=jours.length-joursCalc.length;
  let sk=0, sp=0;
  joursCalc.forEach(d=>{ const t=_foodTotals(d); sk+=t.kcal; sp+=t.prot; });
  const moyK=Math.round(sk/joursCalc.length), moyP=Math.round(sp/joursCalc.length);
  const ecart=cible?Math.round(moyK-cible):0;
  /* ⚠️ LE POURCENTAGE N'EST PLUS PLAFONNÉ À 100 (19/08) — le plafond a du sens sur une BARRE
     (elle ne peut pas déborder), aucun sur un nombre affiché : quelqu'un qui mange 50 % de trop
     lisait « 100 % » et se croyait pile à sa cible. Le cas le pire est le kéto, précisément le
     régime où les protéines sont contraintes et où le dépassement EST l'information. */
  const pctP=cibleP?Math.round(moyP/cibleP*100):0;

  const barre=(pct,col)=>'<div style="height:7px;border-radius:4px;background:var(--bg3);overflow:hidden;margin-top:5px;">'
    +'<div style="height:100%;width:'+Math.min(100,pct)+'%;background:'+col+';border-radius:4px;"></div></div>';

  /* ⭐⭐ LA MOITIÉ « AUJOURD'HUI » A ÉTÉ RETIRÉE D'ICI (26/08/2026, ft-v1025) — elle n'est pas
     perdue, elle est REMONTÉE dans la carte du jour (`_renderAujourdhui`), 40 px plus haut.
     C'était le doublon d'origine : la cible du jour s'affichait DEUX FOIS dans le même onglet,
     à 200 px d'écart, avec deux mises en forme différentes. *Deux endroits qui disent la même
     chose finissent par ne plus la dire pareil* (R2).
     ⛔ CE QUI RESTE ICI EST LA SEMAINE, et c'est le vrai sujet de la carte : la moyenne des
     jours notés, l'écart, les protéines. Rien d'autre ne le dit.
     ⛔ Y COMPRIS « Rien de noté » : cette mention protège une règle (ne jamais inventer un zéro
     pour la journée en cours) et elle est tenue par un témoin depuis le 19/08 — elle vit
     désormais dans la carte du jour, avec le reste d'aujourd'hui. L'écrire aux deux endroits
     l'aurait dupliquée, et c'est justement ce qu'on corrige ici (R2). */

  /* ⚠️ LE TEXTE DE LA SEMAINE DIT SUR COMBIEN DE JOURS IL PORTE. « Moyenne sur 3 jours notés »
     est une information ; « moyenne de la semaine » calculée sur 3 jours est un mensonge. */
  /* ⚠️ « Moyenne des N jours notés », jamais « en moyenne » tout court : les deux relectures
     extérieures ont pointé la même ambiguïté — « en moyenne » se lit comme « sur la semaine ». */
  /* ⚠️ LE LIBELLÉ SUIT LE CALCUL : si on a écarté des jours, on ne peut plus écrire
     « jours notés » — ce serait annoncer une base qui n'est pas celle du chiffre. */
  const sJours=joursCalc.length+' jour'+(joursCalc.length>1?'s':'')
             +(ecartes>0?' complet'+(joursCalc.length>1?'s':''):' noté'+(joursCalc.length>1?'s':''));
  /* ⚠️⚠️ ON NE JUGE PAS UN ÉCART TANT QU'ON N'A PAS DE QUOI (19/08) : avec un seul jour terminé,
     « 2 367 kcal sous ta cible » n'est pas une information, c'est un constat d'échec adressé à
     quelqu'un qui vient de faire son premier geste. C'est exactement le reproche qu'on croyait
     avoir supprimé avec le « 0 / 2 547 » — déplacé sur la moyenne. Il faut AU MOINS 3 jours
     terminés pour qu'un écart veuille dire quelque chose. */
  const sEcart=(!cible||joursCalc.length<3) ? '' : (Math.abs(ecart)<=100
    ? '<span style="color:var(--green);font-weight:700;">dans ta cible</span>'
    : (ecart<0 ? '<span style="color:var(--t2);font-weight:700;">'+Math.abs(ecart)+' kcal sous ta cible</span>'
               : '<span style="color:var(--t2);font-weight:700;">'+ecart+' kcal au-dessus</span>'));

  /* ⭐ « TA SEMAINE », et plus « Où tu en es » (ft-v1025) : le jour est désormais dit en haut de
     l'onglet, dans sa propre carte. Garder le même titre pour les deux aurait laissé croire
     qu'on lit deux fois la même chose. */
  el.innerHTML='<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:16px;padding:16px;">'
    +'<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:12px;">'
      +'<div style="font-family:var(--font-cond);font-size:17px;font-weight:700;color:var(--t1);">Ta semaine</div>'
      +'<div style="font-size:11px;color:var(--t3);">'+(jours.length?sJours+' sur 7':'journée en cours')+'</div></div>'
    +'<div style="display:flex;gap:16px;align-items:flex-start;">'
      +(jours.length
        ? '<div style="flex:1;min-width:0;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--t3);">Moyenne des '+sJours+'</div>'
          +'<div style="font-family:var(--font-cond);font-size:22px;font-weight:700;color:var(--t1);margin-top:2px;">'+moyK.toLocaleString('fr-FR')+' <span style="font-size:12px;font-weight:700;color:var(--t3);">kcal/j</span></div>'
          +(sEcart?'<div style="font-size:11.5px;margin-top:4px;">'+sEcart+'</div>':'')
          +'<div style="font-size:11.5px;color:var(--t2);margin-top:6px;">Protéines '+moyP+' g/j · '+pctP+' % de ta cible</div>'
          +barre(Math.min(100,pctP),'var(--blue)')+'</div>'
        : '<div style="flex:1;min-width:0;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--t3);">Ta moyenne</div>'
          +'<div style="font-size:13px;color:var(--t2);line-height:1.4;margin-top:4px;">Elle apparaîtra dès qu\'une journée entière sera derrière toi.</div></div>')
    +'</div>'
    +(ecartes>0?'<div style="font-size:11px;color:var(--t3);line-height:1.4;margin-top:9px;">'
        +ecartes+' jour'+(ecartes>1?'s':'')+' à moitié noté'+(ecartes>1?'s':'')+' mis de côté — '
        +(ecartes>1?'ils fausseraient':'il fausserait')+' la moyenne vers le bas.</div>':'')
    +(joursCalc.length<3?'<div style="font-size:11.5px;color:var(--t3);line-height:1.4;margin-top:11px;">Encore quelques jours notés et la moyenne deviendra un vrai repère — c\'est elle qui compte, pas une journée isolée.</div>':'')
    +'</div>';
}

/* 🏋️ « TU T'ENTRAÎNES PLUS QUE CE QUE TON RÉGLAGE SUPPOSE » — observer, expliquer, proposer,
   décider (docs/PROFIL-VIVANT.md). La carte vit sur l'écran NUTRITION, c'est-à-dire là où les
   calories vivent : la personne ne peut pas voir sa cible changer sans avoir lu pourquoi.
   ⛔ ELLE NE S'APPLIQUE JAMAIS TOUTE SEULE, et le bouton annonce le chiffre AVANT (R29). */
function _renderEcartActivite(){
  const el=document.getElementById('nu-act-drift'); if(!el)return;
  const ec=(typeof ecartNiveauActivite==='function')?ecartNiveauActivite():null;
  if(!ec){ el.innerHTML=''; return; }
  const d=(typeof ecartNiveauKcal==='function')?ecartNiveauKcal(ec):0;
  const monte=ec.suggere>ec.actuel;
  const chiffre=(d>0?'+':'')+d.toLocaleString('fr-FR')+' kcal';
  /* ⚠️ SI LA CIBLE EST RÉGLÉE À LA MAIN, ON LE DIT AU LIEU DE PROMETTRE UN CHANGEMENT QUI
     N'AURA PAS LIEU : `manualKcal` gagne sur le calcul, donc l'anneau ne bougera pas d'un
     kcal. Annoncer « +250 » serait faux, et un chiffre faux est pire qu'un silence. */
  const manuel=(typeof S.manualKcal==='number'&&S.manualKcal>0);
  el.innerHTML='<div style="display:flex;flex-direction:column;gap:8px;background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:11px 12px;margin-top:8px;">'
    +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;">🏋️ Sur les 4 dernières semaines tu t\'entraînes <b style="color:var(--t1);">'+ec.moy.toString().replace('.',',')+' fois par semaine</b> en moyenne. Ton réglage dit <b>'+ec.labelActuel+'</b>.</div>'
    +'<div style="font-size:11.5px;color:var(--t3);line-height:1.45;">Ce réglage est ce qui fixe ta dépense — et donc ta cible. '+(monte?'Il est peut-être sous-évalué&nbsp;: tu manges sans doute un peu moins que ce que tu dépenses.':'Il est peut-être surévalué&nbsp;: ta cible est sans doute un peu haute.')+'</div>'
    +(manuel?'<div style="font-size:11.5px;color:var(--gold);line-height:1.45;">⚠️ Ta cible est réglée à la main, elle ne bougera pas&nbsp;: seul le chiffre de dépense affiché sera corrigé. C\'est toi qui décides de la suivre ou non.</div>':'')
    +'<div style="display:flex;gap:8px;">'
    +'<button onclick="appliquerNiveauActivite('+ec.suggere+')" class="btn" style="flex:1;padding:9px;font-size:12.5px;font-weight:700;">Passer en '+ec.labelSuggere+(manuel?'':' ('+chiffre+')')+'</button>'
    +'<button onclick="garderNiveauActivite('+ec.suggere+')" class="btn" style="flex:0 0 auto;padding:9px 14px;font-size:12.5px;background:var(--bg3);color:var(--t2);border:1px solid var(--sep);font-weight:700;">Garder</button>'
    +'</div></div>';
}
/* ⛔ ET C'EST LE SEUL ENDROIT QUI ÉCRIT `activityLevel` DEPUIS UNE OBSERVATION (R2) — avec la
   même mémoire d'arbitrage que le détecteur de fréquence : on ne redemande pas pour un niveau
   déjà refusé, sinon la carte devient du harcèlement et finit ignorée (R19/R24). */
function _stampNiveauActivite(suggere,result){
  try{
    if(!S.registre)S.registre={facts:{},observations:[],updatedAt:''};
    S.registre.ctxAct={niveau:suggere,at:today(),result:result};
    S.registre.lastObsAt=today();
  }catch(e){}
}
function appliquerNiveauActivite(suggere){
  try{
    choisirActivite(+suggere);   // D-021 : un clic de la personne = un choix (valeur ET provenance)
    const sel=document.getElementById('act-sel'); if(sel)sel.value=String(suggere);
    _stampNiveauActivite(+suggere,'updated');
    persist(); if(typeof _cloudSyncDebounced==='function')_cloudSyncDebounced();
    renderNutrition();
    if(typeof toast==='function')toast('Mis à jour 👍 Ta dépense est calée sur ton vrai rythme.','success');
  }catch(e){console.warn('[FT act] apply',e);}
}
function garderNiveauActivite(suggere){
  try{
    _stampNiveauActivite(+suggere,'kept');
    persist();
    const el=document.getElementById('nu-act-drift'); if(el)el.innerHTML='';
    if(typeof toast==='function')toast("Ok, je garde ton réglage 👍",'info');
  }catch(e){console.warn('[FT act] keep',e);}
}
/* 🧾 D-021 — LA CONFIRMATION UNIQUE D'UN ANCIEN 1,55 (décision de Michel, 25/09/2026).
   Une carte, pas une pop-up : elle vit là où les chiffres qu'elle conditionne s'affichent, et elle
   disparaît dès que la personne a répondu (etatActivite() ≠ 'a_confirmer'). Fermer l'app sans
   répondre ne vaut PAS consentement : la carte revient. */
function _renderActConfirm(){
  const el=document.getElementById('nu-act-confirm'); if(!el) return;
  if(typeof etatActivite!=='function'||etatActivite()!=='a_confirmer'){ el.innerHTML=''; return; }
  const lbl=(typeof ACT_LABELS!=='undefined'&&ACT_LABELS[S.activityLevel])||String(S.activityLevel);
  el.innerHTML='<div style="background:var(--bg2);border-radius:16px;padding:14px 16px;box-shadow:inset 0 0 0 1px rgba(255,193,7,.35);">'
    +'<div style="font-size:13.5px;color:var(--t1);line-height:1.45;">🏃 Niveau d\'activité enregistré : <b>'+_escNote(lbl)+'</b></div>'
    +'<div style="font-size:12.5px;color:var(--t2);line-height:1.45;margin-top:4px;">C\'était peut-être le réglage par défaut de l\'app. Tes calories en dépendent : confirme-le ou change-le.</div>'
    +'<div style="display:flex;gap:8px;margin-top:10px;">'
    +'<button class="btn btn-red" id="act-confirm-ok" style="flex:1;padding:10px;font-size:13.5px;" onclick="confirmerActivite()">Confirmer</button>'
    +'<button class="btn" id="act-confirm-mod" style="flex:1;padding:10px;font-size:13.5px;background:var(--bg3,var(--bg2));color:var(--t1);border:1px solid var(--sep);" onclick="modifierActivite()">Modifier</button>'
    +'</div></div>';
}
/* « Modifier » : on emmène vers le VRAI choix (Profil → Activité). Rien n'est confirmé ici. */
function modifierActivite(){
  try{
    goScreen('setup', document.getElementById('nb-setup'));
    setTimeout(()=>{ const s=document.getElementById('act-sel'); if(s){ s.scrollIntoView({block:'center'}); s.focus(); } },250);
  }catch(e){}
}
function renderNutrition(){try{
  renderSupplements();
  // Phase buttons
  document.getElementById('pb-charge').classList.toggle('active',S.nutritionPhase==='charge');
  document.getElementById('pb-decharge').classList.toggle('active',S.nutritionPhase==='decharge');
  // Goal banner
  const goal=S.goal||'muscle';
  // ⚖️ ft-v981 : la table vivait ici EN DOUBLE, avec le même `||350` qui transformait
  // l'objectif « équilibre » en prise de muscle. Un seul propriétaire désormais (state.js, R2).
  const goalDelta=(typeof goalDeltaKcal==='function')?goalDeltaKcal(goal):0;
  const goalColors={muscle:'rgba(255,45,85,.1)',perte:'rgba(255,149,0,.1)',recomp:'rgba(170,0,255,.1)',force:'rgba(41,121,255,.1)',equilibre:'rgba(52,199,89,.1)',endurance:'rgba(170,0,255,.1)'};
  const goalBorderColors={muscle:'rgba(255,45,85,.3)',perte:'rgba(255,149,0,.3)',recomp:'rgba(170,0,255,.3)',force:'rgba(41,121,255,.3)',equilibre:'rgba(52,199,89,.3)',endurance:'rgba(170,0,255,.3)'};
  const goalIcons={muscle:'💪',perte:'🔥',recomp:'✨',force:'🏋️',equilibre:'⚖️',endurance:'🏃'};
  const nuGoal=document.getElementById('nu-goal-info');
  if(nuGoal)nuGoal.textContent=`${goalIcons[goal]||'💪'} ${GOAL_LABELS[goal]||'Prise de muscle'}`;
  // Dynamic phase labels + delta chip
  const lc=document.getElementById('pb-charge-lbl'),ld=document.getElementById('pb-decharge-lbl');
  const cv=goalDelta+100,dv=goalDelta-100;
  if(lc)lc.textContent=`${cv>=0?'+':''}${cv} kcal`;
  if(ld)ld.textContent=`${dv>=0?'+':''}${dv} kcal`;
  const currentDelta=S.nutritionPhase==='charge'?cv:dv;
  const isPos=currentDelta>=0;
  const dChip=document.getElementById('nu-delta-chip'),dVal=document.getElementById('nu-delta-val'),dLbl=document.getElementById('nu-delta-lbl');
  if(dChip){dChip.style.background=isPos?'rgba(255,106,115,.1)':'rgba(52,211,153,.1)';dChip.style.boxShadow=isPos?'inset 0 0 0 1px rgba(255,106,115,.2)':'inset 0 0 0 1px rgba(52,211,153,.2)';}
  if(dVal){dVal.style.color=isPos?'var(--red)':'var(--green)';dVal.textContent=(isPos?'+':'')+currentDelta;}
  if(dLbl)dLbl.textContent=isPos?'Surplus':'Déficit';

  const bd=(typeof bmrDetail==='function')?bmrDetail():{kcal:calcBMR(),methode:null};
  const bmr=bd.kcal, tdee=calcTDEE();
  /* ⛔ L'HYDRATATION SE CALCULE SUR LE POIDS, DONC ELLE A LE MÊME DÉFAUT — trouvé par mon
     propre témoin, pas par le brief : avec `S.bw='abc'`, l'onglet affichait « NaN L/jour ».
     *Le poids n'est pas seulement l'entrée des macros ; toute case qui le multiplie hérite du
     même trou.* Pas de repli à 0 : on ne conseille pas « 0,5 L » à quelqu'un dont on ignore
     le poids (R29). */
  const _bwOk=(typeof _nbUtil==='function')?_nbUtil(S.bw):(+S.bw>0?+S.bw:null);
  const hydra=(_bwOk!=null)?fmt((_bwOk*0.035)+0.5):'—';
  /* ⛔ « — », JAMAIS « 0 » NI « null » : un zéro affiché dans une case de métabolisme se lit
     comme une mesure, pas comme une absence. Le tiret est déjà la valeur par défaut de ces
     deux cases dans `index.html` — on se contente de ne plus l'écraser (R13). */
  document.getElementById('nu-bmr').textContent=_nbAff(bmr>0?bmr:null);
  // La provenance du chiffre, en 2 mots — tapable pour l'explication complète.
  // ⚠️ Sur « mifflin » on n'écrit RIEN quand aucune mesure n'existe : afficher « estimé »
  // à quelqu'un qui n'a jamais entendu parler de masse maigre l'inquiéterait sans lui
  // donner de quoi agir (R24, informer sans encombrer). On ne le dit que si ça a BOUGÉ,
  // ou si un bilan existe mais n'a pas pu servir — là, il y a une action possible.
  const srcEl=document.getElementById('nu-bmr-src');
  if(srcEl){
    srcEl.textContent = bd.methode==='katch' ? '⚖️ selon ta masse maigre'
      : (bd.lm ? '⚖️ bilan non utilisé ▸' : '');
    srcEl.style.color = bd.methode==='katch' ? 'var(--green)' : 'var(--gold)';
  }
  document.getElementById('nu-tdee').textContent=_nbAff(tdee);
  /* 🚶 ON DIT D'OÙ VIENT LE SURPLUS — sinon le TDEE change d'un jour à l'autre sans explication,
     et un chiffre qui bouge tout seul se lit comme un bug (la leçon du sommeil, ft-v1069).
     ⛔ La ligne ne s'affiche QUE s'il y a un surplus : afficher « +0 kcal » tous les jours serait
     du bruit permanent pour l'immense majorité des journées (R24, informer sans encombrer). */
  const pasEl=document.getElementById('nu-tdee-pas');
  if(pasEl){
    const pe=(typeof _pasEcart==='function')?_pasEcart():null;
    pasEl.textContent = (pe&&pe.kcal>0)
      ? ('🚶 +'+pe.kcal+' kcal · '+pe.surplus.toLocaleString('fr-FR')+' pas de plus que d\'habitude')
      : '';
  }
  const todayStr=today();
  /* 🧮 F06 (mission Séance du 24/10/2026) — TOUTES les séances du jour, pas la première trouvée : mesuré le 23/10, deux
     séances de 250 et 350 kcal affichaient 350. La tuile additionne, et son libellé dit combien (« 2 séances ») — le
     libellé plutôt que la valeur, pour que « 600 kcal » tienne dans la tuile à 320 px. */
  const _sessJour=_seancesTrain().filter(s=>s&&s.date===todayStr);   // 🚶 sans les activités (`_estAutre`) : cette tuile dit la SÉANCE ; les kcal d'une activité ne s'ajoutent pas à la dépense de Nutrition (`docs/AUTRE-ACTIVITE-CALORIES.md` §5)
  const sessCals=_sessJour.reduce((a,s)=>a+(+s.calories||0),0);
  {const _l=document.getElementById('nu-session-lbl'); if(_l)_l.textContent=_sessJour.length>1?_sessJour.length+' séances':'Séance';}
  /* ⚠️ « aucune » et plus « — (pas de séance) » (ft-v1025) : le libellé long ne tenait pas dans
     la tuile à 390 px et se coupait EN TRAVERS de son propre titre (« — (pas de / Séance
     séance) », vu à la capture). Le défaut existait avant ce chantier ; il devient visible
     maintenant que la tuile remonte dans le premier écran. Même information, deux mots. */
  document.getElementById('nu-session-cal').textContent=sessCals>0?sessCals.toLocaleString('fr-FR')+' kcal':'aucune';
  /* 🏋️ ON N'ADDITIONNE PLUS « dépense + séance » (21/08/2026) — c'était un DOUBLE COMPTE.
     Le niveau d'activité s'appelle « Modéré (3-4j) » : les séances sont déjà dedans, lissées
     sur la semaine. La tuile affichait donc un total plus gros que la réalité, et — pire — il
     CONTREDISAIT l'anneau juste en dessous, qui lui ne l'ajoutait pas. Deux chiffres qui se
     contredisent sur le même écran, sans rien pour dire lequel commande la cible : c'est la
     famille de bugs « deux sources qui se contredisent » (BUGS.md), et elle est plus vicieuse
     que l'absence, parce que la personne VOIT les deux.
     👉 La tuile dit désormais ce qu'on sait vraiment : combien de séances cette semaine, et si
     ça colle au niveau déclaré. La séance du jour reste affichée à côté — c'est une MESURE
     juste, elle n'a simplement rien à faire dans une addition. */
  const _wkEl=document.getElementById('nu-week-sess');
  if(_wkEl){
    const _wk=(typeof _weeklyCounts==='function')?_weeklyCounts(1)[0]:null;
    _wkEl.textContent = _wk===null ? '—' : (_wk+' séance'+(_wk>1?'s':''));
    _wkEl.style.color = 'var(--orange)';
  }
  try{ _renderEcartActivite(); }catch(e){ /* jamais bloquant : la carte est un ajout */ }
  document.getElementById('nu-hydra').textContent=hydra;

  // ── MODE ALIMENTAIRE + JEÛNE (02/08) ────────────────────────────────────────
  // Remplace l'ancien interrupteur kéto seul : les modes sont EXCLUSIFS entre eux (on n'est pas
  // kéto ET low carb), alors que le jeûne est INDÉPENDANT — c'est un horaire, pas des macros.
  const ketoEl=document.getElementById('nu-keto');
  if(ketoEl){
    const mode=S.foodMode||'';
    const DESC={keto:'5 % glucides · 15 % protéines · 80 % lipides',
                lowcarb:'Glucides réduits, sans viser la cétose',
                paleo:'Ni céréales, ni laitages, ni transformé',
                mediterraneen:'Végétaux, poisson, huile d\'olive'};
    const ICO={keto:'🥑',lowcarb:'🥩',paleo:'🍖',mediterraneen:'🫒'};
    const btn=(v,l)=>`<button onclick="setFoodMode('${v}')" style="flex:1 1 46%;padding:9px 6px;border-radius:10px;border:1.5px solid ${mode===v?'var(--green)':'var(--sep)'};background:${mode===v?'rgba(52,199,89,.10)':'var(--bg2)'};color:${mode===v?'var(--t1)':'var(--t2)'};font-family:var(--font);font-size:12.5px;font-weight:${mode===v?'800':'600'};cursor:pointer;">${ICO[v]||''} ${l}</button>`;
    const fBtn=(v,l)=>`<button onclick="setFasting('${v}')" style="flex:0 0 auto;padding:7px 12px;border-radius:18px;border:1.5px solid ${S.fasting===v?'var(--green)':'var(--sep)'};background:${S.fasting===v?'rgba(52,199,89,.10)':'var(--bg2)'};color:${S.fasting===v?'var(--t1)':'var(--t2)'};font-family:var(--font);font-size:12px;font-weight:${S.fasting===v?'800':'600'};cursor:pointer;">${l}</button>`;
    ketoEl.innerHTML=
       '<div style="font-size:12px;color:var(--t3);margin-bottom:6px;">Mode alimentaire (un seul — retape pour désactiver)</div>'
      +'<div style="display:flex;flex-wrap:wrap;gap:6px;">'+btn('keto','Cétogène')+btn('lowcarb','Low carb')+btn('paleo','Paléo')+btn('mediterraneen','Méditerranéen')+'</div>'
      +(mode?'<div style="font-size:11.5px;color:var(--green);margin-top:6px;">'+(ICO[mode]||'')+' '+DESC[mode]+'</div>':'')
      +'<div style="font-size:12px;color:var(--t3);margin:12px 0 6px;">Jeûne intermittent — les calories ne changent pas, elles se concentrent sur la fenêtre</div>'
      +'<div style="display:flex;flex-wrap:wrap;gap:6px;">'+fBtn('16-8','16/8')+fBtn('18-6','18/6')+fBtn('20-4','20/4')+'</div>'
      +'<div style="font-size:11px;color:var(--t3);margin-top:10px;line-height:1.45;">Ces réglages changent tes macros et tes repas suggérés. Ils ne remplacent jamais l\'avis de ton médecin ou d\'un diététicien.</div>';
  }

  const macros=calcMacros(S.nutritionPhase);
  try{ _renderOuTuEnEs(macros); }catch(e){ /* jamais bloquant : la carte est un ajout, pas un pré-requis */ }
  /* 🍽️ ft-v1025 — la carte du jour, et la carte « ce que l'app a appris » remontée du Journal.
     ⛔ Chacune dans son `try` : une carte qui plante ne doit pas emporter tout l'onglet. */
  try{ _renderActConfirm(); }catch(e){ /* jamais bloquant */ }
  try{ _renderAujourdhui(macros); }catch(e){ /* jamais bloquant */ }
  try{ const _ev=document.getElementById('nu-evolution'); if(_ev)_ev.innerHTML=_blocEvolutionHTML(); }catch(e){}
  try{ const _ap=document.getElementById('nu-appris'); if(_ap)_ap.innerHTML=_blocApprisHTML(); }catch(e){}
  document.getElementById('m-kcal').textContent=_nbAff(macros.calories);
  /* Le même chiffre au centre de l'anneau de répartition, dans l'accordéon « comment c'est
     calculé ». ⚠️ `id` DIFFÉRENT exprès : `m-kcal` a déménagé en tête de l'onglet, et réutiliser
     son `id` ici aurait fait écrire deux éléments par la même ligne — le second aurait gagné en
     silence, sans qu'aucune erreur ne le dise. */
  {const _ck=document.getElementById('nu-calc-kcal'); if(_ck)_ck.textContent=_nbAff(macros.calories);}
  /* 📋 LES SOUS-TITRES DES DEUX ACCORDÉONS — c'est la seule chose visible sans déplier, donc
     ils disent l'ÉTAT COURANT et évitent d'ouvrir juste pour vérifier (R24). */
  {
    const _sc=document.getElementById('nu-acc-calc-sub');
    if(_sc)_sc.textContent=[(nuGoal&&nuGoal.textContent||'').replace(/^[^\s]+\s/,''),
      /* ⛔ `tdee` vaut `null` sans activité choisie (B1) ou profil incomplet : `.toLocaleString` levait,
         l'exception était rattrapée en silence et le reste de l'onglet n'était jamais dessiné (B-CCCLXVII). */
      (currentDelta>=0?'+':'')+currentDelta+' kcal', 'TDEE '+_nbAff(tdee)]
      .filter(Boolean).join(' · ');
    const _sd=document.getElementById('nu-acc-diet-sub');
    if(_sd){
      const MODE={keto:'Cétogène',lowcarb:'Low carb',paleo:'Paléo',mediterraneen:'Méditerranéen'};
      const bouts=[];
      if(MODE[S.foodMode||''])bouts.push(MODE[S.foodMode]);
      if(S.fasting)bouts.push('jeûne '+String(S.fasting).replace('-','/'));
      const ds=(typeof dietSummary==='function')?dietSummary():'';
      if(ds)bouts.push(ds);
      /* ⛔ « Rien de particulier » plutôt qu'un sous-titre vide : un blanc se lit comme un
         chargement qui n'a pas abouti, alors que l'absence de réglage est une réponse. */
      _sd.textContent=bouts.length?bouts.join(' · '):'Rien de particulier pour l\'instant';
    }
  }
  // Bloc réglage manuel (sous l'anneau) : état auto vs manuel + bouton d'ajustement — RÉSERVÉ AUX TESTEURS
  const _nutriBeta=(typeof _isNutriBeta==='function')&&_isNutriBeta();
  const _jptr=document.getElementById('nu-journal-ptr'); if(_jptr)_jptr.style.display=_nutriBeta?'':'none';
  const adj=document.getElementById('nu-adjust');
  if(adj&&!_nutriBeta){adj.innerHTML='';}
  else if(adj){
    if(macros.isManual){
      adj.innerHTML='<div style="display:flex;align-items:center;gap:8px;background:rgba(255,45,85,.08);border:1px solid rgba(255,45,85,.25);border-radius:12px;padding:9px 12px;">'
        /* ⛔ « (auto : …) » ne s'affiche QUE s'il existe un calcul auto. Avec un objectif
           manuel posé sur un profil incomplet, `autoCalories` vaut `null` et l'ancien
           `.toLocaleString()` LEVAIT une erreur — le bloc entier disparaissait. */
        +'<span style="font-size:12.5px;color:var(--t2);flex:1;line-height:1.35;">🎯 <b style="color:var(--t1);">Objectif manuel</b> — '+_nbAff(macros.calories)+' kcal'+(macros.autoCalories!=null?' <span style="color:var(--t3);white-space:nowrap;">(auto : '+_nbAff(macros.autoCalories)+')</span>':'')+'</span>'
        +'<button onclick="openKcalEdit()" class="btn" style="width:auto;flex:none;padding:7px 12px;font-size:12.5px;background:var(--bg3);color:var(--t1);border:1px solid var(--sep);">Modifier</button></div>';
    } else {
      /* 🛡️ SI LE PLANCHER A RELEVÉ LA CIBLE, ON LE DIT (18/08/2026) — voir `_plancherKcal`
         (state.js). Une cible qui ne correspond pas au calcul annoncé (« TDEE − 450 ») et qui
         change sans explication est pire que pas de plancher du tout : la personne croit à un
         bug, ou pire, cherche à le contourner. On explique en une phrase, et on ne moralise pas
         (Constitution P21 : la nutrition ne doit jamais devenir une source de stress).
         ⛔⛔ ET LA PHRASE NE DIT PLUS « ON Y PERD DU MUSCLE AVANT DU GRAS » (23/08/2026, ft-v978).
         C'était faux : le corps n'a pas d'interrupteur qui basculerait de la graisse au muscle,
         il utilise plusieurs substrats en permanence. Ce qui est vrai, c'est que le RISQUE de
         perdre de la masse maigre augmente quand le déficit est fort ou prolongé — et que les
         protéines et la musculation le réduisent sans l'annuler.
         ⛔ On ne remplace pas une affirmation fausse par une autre : aucun seuil n'est donné
         (« sous X kcal le muscle part » n'existe pas sous cette forme) — R29. */
      const _pl=(typeof plancherKcalActif==='function')?plancherKcalActif(S.nutritionPhase):null;
      adj.innerHTML=(_pl?'<div style="display:flex;gap:8px;background:var(--bg2);border:1px solid var(--sep);border-radius:12px;padding:9px 12px;margin-bottom:8px;">'
          +'<span style="font-size:12.5px;color:var(--t2);line-height:1.4;">🛡️ Ton calcul donnait <b>'+_pl.brut.toLocaleString('fr-FR')+' kcal</b>. La cible est remontée à <b style="color:var(--t1);">'+_pl.plancher.toLocaleString('fr-FR')+' kcal</b> : plus le déficit est fort et long, plus il devient <b>difficile de garder ton muscle</b> — les protéines et la muscu aident, mais elles ne compensent pas tout. Tu peux la fixer toi-même si tu suis un protocole encadré.</span></div>':'')
        +'<button onclick="openKcalEdit()" class="btn" style="width:100%;padding:11px;font-size:13.5px;background:var(--bg2);color:var(--t2);border:1px solid var(--sep);font-weight:700;">✎ Ajuster mes calories à la main</button>';
    }
  }
  document.getElementById('m-prot').textContent=_nbAff(macros.prot_g);
  document.getElementById('m-carbs').textContent=_nbAff(macros.carbs_g);
  document.getElementById('m-fat').textContent=_nbAff(macros.fat_g);
  /* ⚖️ B3 : sous les grammes, l'écart avec la cible quand elle est incompatible avec eux. */
  {const _inc=document.getElementById('nu-incompatible'); if(_inc)_inc.innerHTML=_incompatibleHTML(macros);}
  /* 🍚 ON DIT POURQUOI LES GLUCIDES NE SONT PAS LES MÊMES QU'HIER (21/08/2026).
     ⛔ Ce n'est pas décoratif : sans cette ligne, la répartition change d'un jour à l'autre
     SANS RAISON VISIBLE — et un chiffre qui bouge tout seul se lit comme un bug, ou pire, se
     contourne. C'est la leçon du plancher calorique de ft-v906, appliquée aux macros.
     ⭐ On annonce aussi que le TOTAL DE LA SEMAINE ne change pas : c'est la seule chose qui
     transforme « on me fait manger plus » en « on répartit autrement ». */
  const _cy=document.getElementById('nu-cycle');
  if(_cy){
    const c=macros.cycle;
    if(!c||!c.dCarbs){ _cy.innerHTML=''; }
    else{
      const seance=c.jour==='seance';
      const signe=(c.dCarbs>0?'+':'')+c.dCarbs;
      /* 🔭 LES DEUX BOUTS, PAS SEULEMENT CELUI D'AUJOURD'HUI (ft-v1098).
         ⛔ Le bloc annonçait déjà POURQUOI le chiffre bouge (« +46 g, compensés par les
         lipides ») — il ne disait jamais VERS QUOI. *Savoir qu'une valeur varie sans connaître
         l'autre bout, ce n'est pas une information : on ne peut rien en faire.*
         ⛔ Les deux valeurs viennent de `macros.cycle`, calculées par le moteur : l'écran ne
         refait aucune formule (**R2**).
         ⛔ ET LES PROTÉINES N'Y SONT PAS, EXPRÈS : mesuré, leur amplitude est de **0 g** — le
         moteur les fixe au poids de corps, elles ne bougent pas d'un jour à l'autre. *On
         n'invente pas une zone à une macro qui n'en a pas* (R29). */
      const nb=(n)=>String(n).replace(/ /g,' ')+' g';
      const A={t:'🍚 Jour de séance', c:seance?macros.carbs_g:(c.autre&&c.autre.carbs_g),
                                      f:seance?macros.fat_g  :(c.autre&&c.autre.fat_g)};
      const B={t:'😴 Jour de repos',  c:seance?(c.autre&&c.autre.carbs_g):macros.carbs_g,
                                      f:seance?(c.autre&&c.autre.fat_g)  :macros.fat_g};
      const ligne=(o,actif)=>'<div style="display:flex;justify-content:space-between;gap:10px;'
        +'font-size:11.5px;padding:3px 0;'+(actif?'color:var(--t1);font-weight:700;':'color:var(--t3);')+'">'
        +'<span>'+o.t+(actif?' · aujourd’hui':'')+'</span>'
        +'<span>'+(o.c!=null?nb(o.c)+' de glucides · '+nb(o.f)+' de lipides':'—')+'</span></div>';
      const bornes=(c.autre&&c.autre.carbs_g!=null)
        ? '<div style="margin-top:7px;padding-top:6px;border-top:1px solid var(--sep);">'
          +ligne(A,seance)+ligne(B,!seance)
          + (c.autre.estime
              ? '<div style="font-size:10.5px;color:var(--t3);margin-top:3px;">Le jour de séance est estimé sur '
                +'la moyenne de tes séances récentes — une séance de jambes en demande un peu plus.</div>'
              : '')
          +'</div>'
        : '';
      _cy.innerHTML='<div style="background:var(--bg2);border:1px solid var(--sep);border-radius:10px;padding:9px 11px;margin-top:10px;">'
        +'<span style="font-size:11.5px;color:var(--t2);line-height:1.45;">'
        +(seance?'🍚 <b style="color:var(--t1);">Jour de séance</b> — '
                 :'😴 <b style="color:var(--t1);">Jour de repos</b> — ')
        +'<b>'+signe+' g</b> de glucides, compensés par les lipides. '
        /* ⚖️ B3 (30/09) : cette phrase était FAUSSE quand une macro est écrêtée — le jour concerné dépasse la
           cible, la semaine n'est plus neutre — et contredisait l'avertissement juste au-dessus. Elle dépend
           donc de la même source (`macros.incompatible`) : on ne l'affirme que lorsqu'elle est vraie. */
        +(macros.incompatible
          ?'<span style="color:var(--t3);">Avec cette cible, le cycle ne peut pas conserver exactement le même total calorique sur la semaine.</span>'
          :'<span style="color:var(--t3);">Tes calories du jour ne changent pas, et sur la semaine le total est le même : les glucides vont là où tu t\'entraînes.</span>')
        +'</span>'+bornes+'</div>';
    }
  }
  /* ⛔ D-016 (et D-020 pour l'activité) : SANS RÉPARTITION CALCULÉE, RIEN NE SE DESSINE COMME UNE.
     Trouvé la nuit du 24→25/09 : tant que `'TDEE '+tdee.toLocaleString()` plantait, ce qui suit n'était
     jamais atteint ; une fois le plantage corrigé, un profil sans activité choisie voyait des barres
     « · 0% » et un plan de repas « 0 kcal · P: 0g ». *Un zéro se lit comme un objectif.* On laisse
     donc les valeurs par défaut de la page (légendes « — », pourcentages vides, anneau vide). */
  const _macrosCalculees=(macros.prot_g!=null&&macros.calories!=null);
  // Barres macros = part des calories (prot/glucides 4 kcal/g, lipides 9 kcal/g)
  (function(){
    const kP=(macros.prot_g||0)*4, kC=(macros.carbs_g||0)*4, kF=(macros.fat_g||0)*9;
    if(!_macrosCalculees){
      ['m-prot','m-carbs','m-fat'].forEach(id=>{
        const bar=document.getElementById(id+'-bar'), lbl=document.getElementById(id+'-pct');
        if(bar)bar.style.width='0%'; if(lbl)lbl.textContent='';
      });
      ['ring-prot','ring-carb','ring-fat'].forEach(id=>{ const el=document.getElementById(id);
        if(el){ el.style.strokeDasharray='0 327'; el.style.strokeDashoffset='0'; } });
      ['ring-lg-p','ring-lg-c','ring-lg-f'].forEach(id=>{ const el=document.getElementById(id); if(el)el.textContent='—'; });
      const hb=document.getElementById('nu-hydra-bar');
      if(hb)hb.style.width=Math.min(100,Math.round((parseFloat(hydra)||0)/3.5*100))+'%';
      return;
    }
    const tot=kP+kC+kF||1;
    const set=(barId,pctId,kcal)=>{
      const pct=Math.round(kcal/tot*100);
      const bar=document.getElementById(barId), lbl=document.getElementById(pctId);
      if(bar)bar.style.width=pct+'%';
      if(lbl)lbl.textContent='· '+pct+'%';
    };
    set('m-prot-bar','m-prot-pct',kP);
    set('m-carbs-bar','m-carbs-pct',kC);
    set('m-fat-bar','m-fat-pct',kF);
    const hb=document.getElementById('nu-hydra-bar');
    if(hb)hb.style.width=Math.min(100,Math.round((parseFloat(hydra)||0)/3.5*100))+'%';
    // Anneau hero : arcs = part des calories (prot vert, glucides orange, lipides or)
    const C=2*Math.PI*52; // circonférence r=52
    const arc=(id,kcal,startKcal)=>{
      const el=document.getElementById(id);if(!el)return;
      const len=kcal/tot*C;
      el.style.strokeDasharray=len.toFixed(1)+' '+(C-len).toFixed(1);
      el.style.strokeDashoffset=(-(startKcal/tot*C)).toFixed(1);
    };
    arc('ring-prot',kP,0);
    arc('ring-carb',kC,kP);
    arc('ring-fat',kF,kP+kC);
    const pctP=Math.round(kP/tot*100),pctC=Math.round(kC/tot*100),pctF=Math.round(kF/tot*100);
    const lp=document.getElementById('ring-lg-p'),lcg=document.getElementById('ring-lg-c'),lf=document.getElementById('ring-lg-f');
    if(lp)lp.textContent=pctP+'%';
    if(lcg)lcg.textContent=pctC+'%';
    if(lf)lf.textContent=pctF+'%';
  })();

  // Cycle menstruel banner
  const nuCycleBanner=document.getElementById('nu-cycle-banner');
  if(nuCycleBanner){
    const cp=getMensCyclePhase();
    if(cp){
      nuCycleBanner.style.display='block';
      nuCycleBanner.innerHTML=`<div class="cycle-phase-banner" style="background:rgba(170,0,255,.08);border:1px solid rgba(170,0,255,.2);">
        <span style="font-size:26px;flex-shrink:0;">${cp.icon}</span>
        <div style="flex:1;">
          <div style="font-family:var(--font-cond);font-size:16px;font-weight:700;color:${cp.color};">${cp.phase}${cp.day?` — Jour ${cp.day}/${S.mensCycleDur}`:''}</div>
          <div style="font-size:12px;color:var(--t2);margin-top:4px;line-height:1.5;"><strong style="color:var(--t1);">Nutrition :</strong> ${cp.nutrition}</div>
          <div style="font-size:12px;color:var(--t2);margin-top:3px;line-height:1.5;"><strong style="color:var(--t1);">Entraînement :</strong> ${cp.training}</div>
        </div>
      </div>`;
    } else { nuCycleBanner.style.display='none'; }
  }

  // Meal plan statique
  /* ⛔ Même règle (D-016) : sans répartition calculée, pas de plan « 0 kcal ». On remet le texte
     d'attente d'origine de la page, mémorisé au PREMIER rendu (avant toute écriture) — une seule
     source pour ce texte, celle d'index.html (R2). */
  const _mp=document.getElementById('meal-plan');
  if(_mp&&_mp.dataset.vide===undefined)_mp.dataset.vide=_mp.innerHTML;
  if(!_macrosCalculees){
    if(_mp)_mp.innerHTML=_mp.dataset.vide;
    try{if(typeof _renderDietCard==='function')_renderDietCard();}catch(e){}
    renderMealPlanIA();
    return;
  }
  const meals=getMeals(macros,S.nutritionPhase);
  document.getElementById('meal-plan').innerHTML=meals.map(m=>{
    // Un aliment déclaré « à éviter » qu'on ne sait pas remplacer sans inventer : on le SIGNALE
    // au lieu de faire comme si de rien n'était (R29 — l'erreur peut être une allergie).
    const al=(typeof mealAlertes==='function')?mealAlertes(m.desc):[];
    return `
    <div class="meal-row">
      <div style="flex:1;">
        <div class="meal-name">${_escNote(m.name)}</div>
        <div class="meal-detail">${_escNote(m.desc)}</div>
        ${al.length?`<div class="meal-detail" style="margin-top:3px;color:var(--gold);">⚠️ contient ${_escNote(al.join(', '))} — tu as indiqué l'éviter, remplace-le</div>`:''}
        <div class="meal-detail" style="margin-top:3px;color:var(--t3);">P: ${m.prot}g · G: ${m.carbs}g · L: ${m.fat}g</div>
      </div>
      <div class="meal-kcal">${m.kcal} kcal</div>
    </div>`;}).join('');
  try{if(typeof _renderDietCard==='function')_renderDietCard();}catch(e){}
  renderMealPlanIA();
}catch(e){console.error('[FT] renderNutrition:',e);}}

// ─── PLAN DE REPAS IA ────────────────────────────────────────
let _mpDay=0;
function setMpDay(i){_mpDay=i;renderMealPlanIA();}
function renderMealPlanIA(){
  const el=document.getElementById('meal-plan-ia');if(!el)return;
  const isPrem=S.premium,plan=S.mealPlan,td=today();
  const DAY=['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
  if(!plan||!plan.days||!plan.days.length){
    el.innerHTML=`<div style="background:var(--bg2);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:inset 0 0 0 1px var(--sep);">`
      +`<div style="font-size:13px;color:var(--t2);line-height:1.5;text-align:center;">Plan de repas personnalisé par l'IA, adapté à tes macros et ton objectif.</div>`
      +`<button class="btn btn-red" id="mp-gen-btn" onclick="generateMealPlan()" style="padding:14px;font-size:15px;">🍽️ Générer${isPrem?' ma semaine':' mon repas du jour'}</button>`
      +`<button class="btn btn-bg2" onclick="openImportMeal()" style="padding:12px;font-size:14px;">📥 Importer un plan (diététicien)</button>`
      +`<div style="font-size:11px;color:var(--t3);text-align:center;">Photo ou PDF du plan de ta diététicienne → l'IA le range.</div>`
      +(!isPrem?`<div style="font-size:11px;color:var(--t3);text-align:center;">🆓 Gratuit : repas du jour · 1 régénération/j &nbsp;·&nbsp; ⭐ Premium : semaine + illimité</div>`:'')
      +`</div>`;
    return;
  }
  const imp=!!plan.imported;
  const days=(isPrem||imp)?plan.days:plan.days.slice(0,1);
  const canRegen=!imp&&(isPrem||(plan.regenDate!==td||(plan.regenCount||0)<1));
  let html=`<div style="display:flex;flex-direction:column;gap:8px;">`;
  html+=`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
    <span style="font-size:11px;color:var(--t3);">${plan.imported?(plan.planName?'📥 '+plan.planName:'📥 Plan importé'):'Généré le '+fmtD(plan.generatedAt)}</span>
    <div style="display:flex;gap:6px;flex-shrink:0;">
      <button class="btn-xs" style="color:var(--t2);border-color:var(--sep);" onclick="openImportMeal()">📥 Importer</button>
      <button class="btn-xs" style="color:var(--red);border-color:rgba(255,45,85,.3);" onclick="generateMealPlan()">🔄 IA</button>
    </div>
  </div>`;
  if((isPrem||imp)&&days.length>1){
    if(_mpDay>=days.length)_mpDay=0;
    html+=`<div style="display:flex;gap:4px;overflow-x:auto;padding-bottom:2px;">`;
    days.forEach((d,i)=>{
      const wd=new Date(d.date+'T12:00:00').getDay(),isT=d.date===td,sel=i===_mpDay;
      const lbl=imp&&d.label?d.label.slice(0,10):DAY[wd]+(isT?'·':'');
      html+=`<button onclick="setMpDay(${i})" style="flex-shrink:0;padding:5px 10px;border-radius:20px;border:1px solid ${sel?'var(--red)':'var(--sep)'};background:${sel?'rgba(255,45,85,.12)':'var(--bg3)'};color:${sel?'var(--red)':isT?'var(--t1)':'var(--t2)'};font-size:12px;font-weight:${sel||isT?700:500};cursor:pointer;touch-action:manipulation;">${lbl}</button>`;
    });
    html+=`</div>`;
    html+=_renderMealDay(days[_mpDay],isPrem,canRegen);
  }else{
    html+=_renderMealDay(days[0],isPrem,canRegen);
  }
  if(!isPrem&&!imp){
    html+=`<div style="background:rgba(255,214,0,.07);border:1px solid rgba(255,214,0,.15);border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:8px;">
      <span style="font-size:18px;">⭐</span>
      <div style="font-size:12px;color:var(--t2);">Premium : semaine complète + régénérations illimitées — <strong style="color:var(--gold);">6,99 €/mois</strong></div>
    </div>`;
  }
  el.innerHTML=html+`</div>`;
}
function _renderMealDay(day,isPrem,canRegen){
  if(!day)return'';
  let h=`<div style="display:flex;flex-direction:column;gap:6px;">`;
  (day.meals||[]).forEach(m=>{
    const enc=_escAttrJs(m.name);
    h+=`<div style="background:var(--bg2);border-radius:12px;padding:12px 14px;box-shadow:inset 0 0 0 1px var(--sep);">`
      +`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">`
      +`<div style="font-weight:700;font-size:13px;color:var(--t1);">${_escNote(m.name)}</div>`
      +`<div style="display:flex;align-items:center;gap:6px;">`
      +`<span style="font-size:12px;font-weight:700;color:var(--red);">${m.kcal||0} kcal</span>`
      +(canRegen?`<button onclick="generateMealPlan('${day.date}','${enc}')" style="background:none;border:none;padding:2px 6px;color:var(--t3);cursor:pointer;font-size:14px;touch-action:manipulation;" title="Régénérer ce repas">🔄</button>`:'')
      +`</div></div>`
      +`<ul style="margin:0;padding:0 0 0 14px;display:flex;flex-direction:column;gap:1px;">`
      +(m.foods||[]).map(f=>`<li style="font-size:12px;color:var(--t2);">${f}</li>`).join('')
      +`</ul>`
      +`<div style="font-size:11px;color:var(--t3);margin-top:5px;">P ${m.prot||0}g · G ${m.carbs||0}g · L ${m.fat||0}g</div>`
      +`</div>`;
  });
  return h+`</div>`;
}

// ─── JOURNAL ALIMENTAIRE (rendu) ──────────────────────────────
/* 📅 NAVIGUER DANS LE JOURNAL — voir et modifier un AUTRE jour (22/08/2026), voir app.js pour
   le pourquoi. ⚠️ UN JOUR PASSÉ EST CLOS : « restantes » n'a plus de sens (on ne va pas manger
   davantage hier) — le libellé passe en simple comparaison à l'objectif du jour, sans laisser
   croire qu'il reste quelque chose à faire. Le TARGET affiché reste celui d'AUJOURD'HUI (on ne
   recalcule pas un objectif historique, on n'a pas ce qu'il fallait pour le faire honnêtement :
   R29) — le libellé le dit pour ne pas laisser croire à une précision qu'on n'a pas. */
function renderFoodJournal(){
  const el=document.getElementById('food-journal');if(!el)return;
  const td=_journalJourActif();
  const estAuj=(td===today());
  /* ⛔ 2ᵉ des QUATRE copies de « a-t-on de quoi calculer ? » — elle lit le propriétaire
     (`state.js`) au lieu de réécrire le test (R2). C'est précisément cette divergence qui
     faisait que le journal savait se taire pendant que l'onglet Nutrition affichait 1 500. */
  /* ⛔⛔ ET SURTOUT PAS DE REPLI QUI RÉÉCRIT LA RÈGLE : mon premier jet hedgeait en
     `: !!(S.bw&&S.age&&S.height)`, c'est-à-dire qu'il remettait une 2ᵉ copie juste à côté du
     propriétaire — *un repli qui duplique la règle est exactement la divergence qu'on ferme*.
     `state.js` est chargé avant `screens.js` ; si la fonction manquait, l'onglet entier serait
     déjà cassé (il appelle `calcMacros` trois lignes plus bas). */
  const hasProfile=profilCaloriqueManquants().length===0;
  const target=hasProfile?calcMacros(S.nutritionPhase):null;
  const tot=(typeof _foodTotals==='function')?_foodTotals(td):{kcal:0,prot:0,carbs:0,fat:0};
  /* 🔑⭐⭐ L'IDENTITÉ EST POSÉE LÀ OÙ LA LIGNE DEVIENT CLIQUABLE (16/09/2026, bug T-01).
     `load()` et la fusion appellent déjà ce propriétaire, mais ils ne couvrent pas tout : une
     RESTAURATION cloud remplace `S.foodLog` en entier (`setup.js`), après le chargement. Le
     rendu est le dernier endroit par lequel TOUTE ligne éditable ou supprimable doit passer —
     y compris celles qu'un chemin futur aurait écrites sans identité.
     ⛔ C'est idempotent et ça ne touche qu'à l'identité manquante : rien d'autre ne bouge.
     ⛔ Et ce n'est PAS une redondance décorative : sans lui, une ligne restaurée n'aurait
     aucune poignée et deviendrait **ni éditable ni supprimable** — précisément le défaut que
     Michel interdit nommément à l'étape 3. */
  if(typeof _foodLogIdentifier==='function') _foodLogIdentifier(S.foodLog);
  const entries=(S.foodLog||[]).filter(e=>e&&e.date===td).sort((a,b)=>b.ts-a.ts);

  let html='';
  // Navigation jour par jour — même repère visuel que le calendrier de l'Accueil (R13).
  const _navBtn=(dir,txt,actif)=>'<button '+(actif?'onclick="journalNav('+dir+')"':'disabled')
    +' style="width:32px;height:32px;border-radius:9px;border:none;background:var(--bg3);color:'+(actif?'var(--t1)':'var(--t3)')+';font-size:17px;font-weight:700;cursor:'+(actif?'pointer':'default')+';display:flex;align-items:center;justify-content:center;touch-action:manipulation;opacity:'+(actif?'1':'.4')+';">'+txt+'</button>';
  const _jr=new Date(td+'T12:00:00');
  const _hier=new Date(today()+'T12:00:00'); _hier.setDate(_hier.getDate()-1);
  const jourLabel = estAuj?'Aujourd\'hui' : (td===_hier.toISOString().slice(0,10))?'Hier'
    : _jr.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  html+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
    +_navBtn(-1,'‹',true)
    +'<span style="font-weight:800;font-size:14px;color:var(--t1);text-transform:capitalize;">'+jourLabel+'</span>'
    +_navBtn(1,'›',!estAuj)
    +'</div>';
  html+=(typeof _journalBandeau==='function')?_journalBandeau():'';   // NUT-REF-HIST-02 (3B) : tant que la dernière sauvegarde du journal a échoué, le dire et offrir « Réessayer » (aucune donnée de plus)

  /* 📅 LA SEMAINE EN UN COUP D'ŒIL (ft-v1004) — Michel, capture d'une autre app à l'appui :
     « j'aimerais les jours de la semaine en haut, qu'ils soient cliquables, et voir d'un seul
     geste ce que l'on a mangé ce jour-là ».
     ⭐⭐ 7 JOURS GLISSANTS, PAS LA SEMAINE CALENDAIRE — tranché par Michel sur MESURE. Sa
     référence montrait un L M M J V S D fixe, mais l'essayer l'a montré : un MARDI la semaine
     calendaire n'affiche que **2 jours sur 7**, un lundi un seul — le reste est grisé en
     attendant. *Or la demande était « voir d'un seul geste ce qu'on a mangé ».* Ici aujourd'hui
     est à DROITE, les 6 jours précédents à gauche : la bande est TOUJOURS pleine.
     ⛔ LES FLÈCHES RESTENT : la bande ne couvre que 7 jours, elles seules permettent de remonter
     plus loin.
     ⛔ RIEN DE CULPABILISANT (règle du produit, cf. NUTRITION-PHILOSOPHIE / anti-TCA) : l'anneau
     se REMPLIT, il ne juge pas. Un jour sans rien noté est un cercle vide et discret, pas une
     alerte — on ne reproche pas un oubli. Un dépassement se signale en ORANGE, jamais en rouge.
     ⏰ Toutes les dates sont calculées à MIDI (famille « fuseaux horaires » de BUGS.md). */
  {
    const _auj=today();
    /* ⛔ La fenêtre s'ancre sur AUJOURD'HUI, pas sur le jour affiché : sinon reculer d'un jour
       ferait glisser toute la bande, et on perdrait le repère (on ne saurait plus où on est). */
    const _ancre=new Date(_auj+'T12:00:00');
    const L=['D','L','M','M','J','V','S'];        // index = getDay() (0 = dimanche)
    let bande='';
    for(let k=6;k>=0;k--){
      const jd=new Date(_ancre); jd.setDate(_ancre.getDate()-k);
      const ymd=jd.toISOString().slice(0,10);
      const futur=ymd>_auj, actif=(ymd===td), cejour=(ymd===_auj);
      const lettre=L[jd.getDay()];
      const tj=(typeof _foodTotals==='function')?_foodTotals(ymd):{kcal:0};
      const cible=target?target.calories:0;
      const pct=(cible>0)?Math.min(100,Math.round(tj.kcal/cible*100)):(tj.kcal>0?100:0);
      /* ⭕ Anneau SVG (l'app n'utilise pas canvas — 104 <svg>) : circonférence 2πr avec r=11,
         soit ≈ 69,1. Le trait de progression part du haut (rotation -90°). */
      const C=69.1, off=C*(1-pct/100);
      const coul = pct===0 ? 'var(--sep)' : (tj.kcal>cible&&cible>0 ? 'var(--orange)' : 'var(--green)');
      const anneau='<svg width="26" height="26" viewBox="0 0 26 26" style="display:block;">'
        +'<circle cx="13" cy="13" r="11" fill="none" stroke="var(--bg3)" stroke-width="2.5"/>'
        +(pct>0?'<circle cx="13" cy="13" r="11" fill="none" stroke="'+coul+'" stroke-width="2.5"'
          +' stroke-dasharray="'+C+'" stroke-dashoffset="'+off+'" stroke-linecap="round"'
          +' transform="rotate(-90 13 13)"/>':'')
        +(cejour?'<circle cx="13" cy="13" r="2.5" fill="var(--red)"/>':'')
        +'</svg>';
      bande+='<button '+(futur?'disabled':'onclick="journalAllerA(\''+ymd+'\')"')
        +' aria-label="'+jd.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})+'"'
        +' style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 0;'
        +'border:none;border-radius:12px;cursor:'+(futur?'default':'pointer')+';'
        +'background:'+(actif?'var(--bg3)':'transparent')+';opacity:'+(futur?'.32':'1')+';">'
        +'<span style="font-size:11px;font-weight:'+(actif?'900':'700')+';color:'
          +(actif?'var(--t1)':'var(--t3)')+';">'+lettre+'</span>'
        +anneau
        +'</button>';
    }
    html+='<div style="display:flex;gap:2px;margin-bottom:12px;">'+bande+'</div>';
  }
  // Résumé du jour
  if(target){
    const rem=target.calories-tot.kcal;
    const pct=Math.min(100,Math.round(tot.kcal/Math.max(1,target.calories)*100));
    const remCol=rem<0?'var(--red)':'var(--green)';
    html+=`<div style="background:var(--bg2);border-radius:16px;padding:16px;box-shadow:inset 0 0 0 1px var(--sep);">`
      +`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">`
        +`<span style="font-size:12px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.06em;">`+(estAuj?'Aujourd\'hui':'Objectif du jour')+`</span>`
        +(estAuj
          ?`<span style="font-size:12px;color:${remCol};font-weight:700;">${rem>=0?rem+' kcal restantes':Math.abs(rem)+' kcal au-dessus'}</span>`
          :`<span style="font-size:12px;color:${remCol};font-weight:700;">${rem>=0?rem+' kcal en dessous':Math.abs(rem)+' kcal au-dessus'}</span>`)
      +`</div>`
      +`<div style="display:flex;align-items:baseline;gap:6px;margin-bottom:10px;">`
        +`<span style="font-family:var(--font-cond);font-size:30px;font-weight:700;color:var(--t1);line-height:1;">${tot.kcal}</span>`
        +`<span style="font-size:13px;color:var(--t3);">/ ${target.calories} kcal</span>`
      +`</div>`
      +`<div style="height:8px;border-radius:5px;background:var(--bg3);overflow:hidden;margin-bottom:12px;"><div style="height:100%;width:${pct}%;background:${rem<0?'var(--red)':'var(--red)'};border-radius:5px;"></div></div>`
      +_macroLine('Protéines',tot.prot,target.prot_g,'var(--green)')
      +_macroLine('Glucides',tot.carbs,target.carbs_g,'var(--orange)')
      +_macroLine('Lipides',tot.fat,target.fat_g,'var(--gold)')
      /* 🍽️ « Ce qu'il te reste, en vrai » — le rendu vit dans `_blocResteHTML` (screens.js),
         partagé avec la carte du jour de l'onglet Macros. UN SEUL propriétaire (R2, ft-v1025) :
         deux copies auraient divergé, et l'une porte trois garde-fous anti-TCA. */
      +_blocResteHTML(td)
      +`</div>`;
  }else{
    html+=`<div style="background:var(--bg2);border-radius:14px;padding:16px;text-align:center;color:var(--t3);font-size:13px;box-shadow:inset 0 0 0 1px var(--sep);">Remplis ton profil (âge, taille, poids) pour comparer à tes objectifs.</div>`;
  }
  /* 🥗 V2 (jalon 4) : une valeur inconnue n'est pas comptée — et l'écran le DIT (avec ou sans objectif), au lieu de
     laisser croire à un total complet (« aucune valeur inventée pour compléter un champ manquant », Michel, 22/10). */
  html+=(typeof _n2TotalPartiel==='function') ? _n2TotalPartiel(tot) : '';

  /* 🧠 LA CARTE « CE QUE L'APP A APPRIS DE TON ALIMENTATION » N'EST PLUS ICI (26/08/2026,
     ft-v1025) — elle est passée dans l'onglet MACROS, sur décision de Michel. La raison est
     écrite pour que personne ne la « remette » en croyant réparer un oubli (R30) :
     ⛔ elle n'est pas DUPLIQUÉE, elle est DÉPLACÉE — deux exemplaires du même bloc auraient
        fini par diverger (R2), et celui-ci porte les états nommés qui disent ce qu'on ne sait
        pas encore ;
     ⛔ et le Journal ne tenait déjà plus dans un écran depuis qu'il avait gagné deux cartes le
        matin même. C'est une carte qu'on lit de temps en temps, pas d'un coup d'œil : sa place
        est dans l'onglet où l'on regarde ses habitudes, pas dans celui où l'on saisit.
     👉 Le rendu vit dans `_blocApprisHTML()`, plus haut dans ce fichier. */

  /* 🔍 LES TROIS FAÇONS D'AJOUTER UN ALIMENT SE VOIENT DEPUIS LE JOURNAL (15/08/2026)
     Michel : *« il faut faire "ajouter un aliment" et je pense que cette étape est en trop,
     personne ne verra ce qui se trouve derrière sauf s'il clique sur le bouton »*.
     ⭐ IL A RAISON, ET C'EST MESURÉ : la modale propose QUATRE méthodes (taper le code-barres ·
     le photographier · lire l'étiquette · estimer à l'IA) et le Journal n'en montrait AUCUNE —
     un seul bouton gris « ➕ Ajouter un aliment ». Quelqu'un qui ne clique pas ne saura jamais
     que l'app lit les codes-barres, c'est-à-dire la fonction la plus rapide ET la seule
     totalement gratuite. *Une fonctionnalité qu'on ne voit pas n'existe pas* — R23, appliqué à
     l'écran cette fois et plus à la doc.
     ⚠️ AUCUNE ÉTAPE N'EST AJOUTÉE : les trois raccourcis ouvrent LA MÊME modale, simplement au
     bon endroit. On ne fait que montrer ce qui existait déjà.
     ⚠️ ET L'ORDRE N'EST PAS ESTHÉTIQUE : le code-barres est en premier et en rouge parce qu'il
     est GRATUIT et illimité ; l'étiquette et l'estimation consomment le quota IA du freemium.
     La porte d'entrée par défaut ne doit pas être celle qui coûte (R24 : informer sans piéger).
     ⚠️ La saisie à la main reste offerte : gratuite, illimitée, et c'est le filet quand le
     produit n'est dans aucune base. */
  /* ⚡ TES REPAS HABITUELS — un appui, avant même les boutons d'ajout (18/08/2026).
     Voir `_repasHabituels` (app.js) : ce sont les aliments déjà notés ENSEMBLE au moins deux
     fois. Rien n'est déclaré ni stocké en plus — c'est de l'observation, pas une liste à gérer.
     ⚠️ Si la personne mange différemment chaque jour, cette section n'apparaît PAS du tout :
     un bloc vide serait un reproche déguisé (R24). */
  try{
    const habitudes=(typeof _repasHabituels==='function')?_repasHabituels():[];
    const vf=(habitudes.length && typeof _n2FichesVerifiees==='function')?_n2FichesVerifiees():null;
    if(habitudes.length){
      html+=`<div style="margin-top:14px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--t3);margin-bottom:7px;">Tes repas habituels</div>`
        +`<div style="display:flex;flex-direction:column;gap:6px;">`;
      habitudes.forEach((r,idx)=>{
        const mi=(typeof _foodMealInfo==='function')?_foodMealInfo(r.meal):{ic:'🍽️',lbl:''};
        /* ⭐ INCIDENT DU 23/10 — les totaux de CE QUI SERA ÉCRIT (`_habApercu`, app.js), jamais un inconnu compté 0, et ce qui ne
           le sera pas, compté à part : la carte dit ce que le « + » fera. */
        const ha=(typeof _habApercu==='function')?_habApercu(r, vf):null;
        const k=ha ? (ha.nk ? ha.kcal : '?') : r.items.reduce((a,e)=>a+(e.kcal||0),0);
        const p=ha ? (ha.np ? ha.prot : '?') : r.items.reduce((a,e)=>a+(e.prot||0),0);
        const totaux=(!ha || ha.n) ? `${k} kcal · ${p} g de protéines${ha && ha.partiel ? ' (total partiel)' : ''} · ` : '';
        const reste=ha ? ((ha.aVerifier ? ` · ${ha.aVerifier} à vérifier` : '') + (ha.aCompleter ? ` · ${ha.aCompleter} à compléter` : '')) : '';
        const noms=r.items.map(e=>e.name).join(' + ');
        html+=`<button onclick="_habChoisirMoment('hab-m-${idx}')" class="btn btn-bg2" style="display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;width:100%;">`
          +`<span style="font-size:18px;flex:none;">${mi.ic}</span>`
          +`<span style="flex:1;min-width:0;"><span style="display:block;font-size:13.5px;font-weight:700;color:var(--t1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escNote?_escNote(noms):noms}</span>`
          +`<span style="display:block;font-size:11.5px;color:var(--t3);margin-top:1px;">${mi.lbl||''} · ${totaux}noté ${r.n} fois${reste}</span></span>`
          +`<span style="flex:none;color:var(--red);font-size:19px;font-weight:800;">+</span></button>`;
        /* ⏰ LA RANGÉE DES MOMENTS (ft-v1052) — repliée, dépliée par un tap sur la carte.
           ⭐ `FOOD_MEALS` est le seul propriétaire de la liste (R2) : on ne la recopie pas ici.
           ⭐ LE MOMENT OBSERVÉ EST MARQUÉ « d'habitude » — c'est une SUGGESTION visible, pas une
              présélection qui s'appliquerait toute seule. *On propose, on n'impose pas.* */
        const MM=(typeof FOOD_MEALS!=='undefined')?FOOD_MEALS:[];
        html+=`<div class="hab-moments" id="hab-m-${idx}" style="display:none;margin-top:-2px;padding:9px 10px 10px;background:var(--bg2);border-radius:0 0 12px 12px;">`
          +`<div style="font-size:11px;color:var(--t3);margin-bottom:7px;">À quel moment de la journée ?</div>`
          +`<div style="display:flex;flex-wrap:wrap;gap:6px;">`
          + MM.map(m=>{
              const hab=(m.k===r.meal);
              /* ⭐⭐ NUT-CA-FAA'C (07/11) — LE NOM D'UN ALIMENT N'EST JAMAIS DU CODE NI DU HTML : `_escAttrJs` (log.js, l'échappeur de l'app pour un '…' JS dans un attribut "…")
                 protège l'antislash, l'apostrophe, `&`, `"`, `<`, `>` — l'ancien `.replace(/'/g,…)` ne protégeait que l'apostrophe : un guillemet droit cassait le bouton
                 (27 libellés CIQUAL en ont un), `"><img onerror=…>` injectait du HTML exécuté à l'AFFICHAGE, `\');…` et `&#39;);…` du JavaScript. Il laisse passer un retour à la
                 ligne brut (erreur de syntaxe silencieuse) : on le remplace ici par son écriture JS. La signature reste celle que `_repasHabituels` calcule : rien d'autre ne change. */
              return `<button onclick="rejouerRepas('${_escAttrJs(r.sig).replace(/\n/g,'\\n').replace(/\r/g,'\\r')}','${m.k}')" `
                +`style="flex:1 1 30%;min-width:96px;padding:8px 6px;border-radius:9px;border:1px solid ${hab?'var(--red)':'var(--sep)'};`
                +`background:var(--bg3);color:var(--t1);font-size:12.5px;font-weight:700;font-family:var(--font);cursor:pointer;touch-action:manipulation;">`
                +`${m.ic} ${m.lbl}${hab?'<span style="display:block;font-size:9.5px;font-weight:600;color:var(--t3);margin-top:2px;">d\'habitude</span>':''}</button>`;
            }).join('')
          +`</div></div>`;
      });
      html+=`</div></div>`;
    }
  }catch(e){ /* jamais bloquant : c'est un raccourci, pas un pré-requis */ }

  /* ✏️ « À LA MAIN » EN PREMIER ET EN ROUGE (23/08/2026) — demande explicite de Michel :
     *« intervertis, à la main en premier et en rouge »*, après *« le code-barres et à la main
     dans nutrition n'ont pas été échangés, il doit y avoir un autre ordre »*.

     ⚠️⚠️ CE CHANGEMENT REMPLACE UNE DÉCISION QUI AVAIT SA RAISON ÉCRITE (R30), et il faut
     que la raison d'avant reste lisible pour qui passera après : le code-barres était premier
     depuis le 15/08 parce qu'il est **gratuit, illimité et pas caché derrière l'IA**.

     ⛔ ET LA DONNÉE MESURÉE VA DANS LE SENS DE L'ANCIEN ORDRE, autant l'écrire. Sur les 23
     entrées réelles du journal de Michel (export du 23/08) : **scan 6 · ciqual 4 · historique
     4 · ia-texte 3 · recherche 1 · manuel 1** (+4 anciennes sans provenance). Le chemin
     code-barres est donc le plus emprunté, et « à la main » le moins.
     👉 On applique quand même : c'est un arbitrage d'USAGE, pas un fait technique, et c'est
     Michel qui décide. La mesure est ici pour qu'on puisse revenir en arrière en connaissance
     de cause — pas pour contredire la consigne.

     ⚠️ ET « À LA MAIN » N'EST PAS GRATUIT : le champ libre part en estimation IA (c'est le
     chemin de son huile d'olive à 135 kcal). Mettre en rouge le bouton qui consomme du quota,
     à la place de celui qui n'en consomme pas, est le vrai coût de ce changement. À surveiller
     dans `origine` : si `ia` grimpe nettement, c'est ce bouton qui l'aura provoqué. */
  html+=`<div style="display:flex;gap:8px;margin-top:12px;">`
    +`<button class="btn btn-red" onclick="addFoodVia('main')" style="flex:1;padding:12px 6px;font-size:13px;line-height:1.25;">✏️<br>À la main</button>`
    +`<button class="btn btn-bg2" onclick="addFoodVia('label')" style="flex:1;padding:12px 6px;font-size:13px;line-height:1.25;">📸<br>Étiquette</button>`
    +`<button class="btn btn-bg2" onclick="addFoodVia('bc')" style="flex:1;padding:12px 6px;font-size:13px;line-height:1.25;">📷<br>Code-barres</button>`
    +`</div>`;

  /* 📋 RANGÉ PAR REPAS, EN SECTIONS DÉROULANTES (23/08/2026) — Michel : *« c'est un peu le
     foutoir là, il faudrait ranger tout ça. Là c'est une liste, il faut les ranger et créer des
     lignes déroulantes pour chaque section »*.
     ⭐ IL A RAISON, ET SA CAPTURE LE MONTRE : dîner, collation, déjeuner et petit-déj se
     suivaient dans le désordre parce que la liste était triée par HEURE DE SAISIE. On note son
     petit-déjeuner à midi, sa collation le soir — l'ordre de saisie n'est pas l'ordre du repas.
     ⭐ R13 — MÊME MOTIF QUE LE MENU ADMIN (ft-v955) : `<details>` natif, donc **zéro JS** ; ça
     tient même si un script tombe, et le clavier/lecteur d'écran le gèrent gratuitement.
     ⛔ UNE SECTION VIDE NE S'AFFICHE PAS : proposer « Collation 2 — 0 aliment » chaque jour
     ferait de l'écran une liste de ce qu'on n'a PAS mangé (R24).
     ⚠️ ET L'ÉTAT PLIÉ/DÉPLIÉ SURVIT AU RE-RENDU (`_journalReplie`) : sans ça, ajouter un aliment
     redéplierait tout ce que la personne vient de replier — le genre de détail qu'on ne voit
     qu'à la deuxième action, donc jamais en testant une fois. */
  if(entries.length){
    const groupes=(typeof FOOD_MEALS!=='undefined'?FOOD_MEALS:[]).map(m=>({
      m:m, items:entries.filter(e=>(e.meal||'dejeuner')===m.k)
    })).filter(g=>g.items.length);
    /* ⚠️ Un repas INCONNU (clé d'une ancienne version, ou donnée abîmée) ne doit pas disparaître
       de l'écran en silence : il est rattaché à un dernier groupe plutôt qu'escamoté. */
    const connues=(typeof FOOD_MEALS!=='undefined'?FOOD_MEALS:[]).map(m=>m.k);
    const orphelins=entries.filter(e=>connues.indexOf(e.meal||'dejeuner')<0);
    if(orphelins.length) groupes.push({m:{ic:'🍽️',lbl:'Autres'}, items:orphelins});

    html+=`<div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">`;
    groupes.forEach(g=>{
      const kc=g.items.reduce((a,e)=>a+(e.kcal||0),0);
      const pr=g.items.reduce((a,e)=>a+(e.prot||0),0);
      const ouvert=!(_journalReplie&&_journalReplie[g.m.lbl]);
      html+=`<details class="jr-sec" ${ouvert?'open':''} ontoggle="_journalPli('${_escFood(g.m.lbl)}',this.open)" style="background:var(--bg2);border-radius:14px;box-shadow:inset 0 0 0 1px var(--sep);overflow:hidden;">`
        +`<summary style="list-style:none;cursor:pointer;padding:11px 13px;display:flex;align-items:center;gap:9px;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;">`
          +`<span style="font-size:18px;flex-shrink:0;">${g.m.ic}</span>`
          +`<span style="flex:1;min-width:0;font-size:13.5px;font-weight:700;color:var(--t1);">${g.m.lbl}`
            +`<span style="font-weight:400;color:var(--t3);font-size:11.5px;"> · ${g.items.length} aliment${g.items.length>1?'s':''} · P ${pr}</span></span>`
          +`<span style="font-size:13.5px;font-weight:800;color:var(--red);flex-shrink:0;">${kc}</span>`
        +`</summary>`
        +`<div style="display:flex;flex-direction:column;gap:6px;padding:0 8px 9px;">`;
      g.items.forEach(e=>{
        /* 🔑 LA POIGNÉE EST L'IDENTITÉ, PLUS L'HORODATAGE. Entre quotes parce que c'est une
           chaîne, et filtrée par `_foodIdAttr` : l'identité est fabriquée par nous (hexadécimal
           et tirets), mais une poignée non filtrée dans un attribut `onclick` est une porte
           qu'on ne laisse pas ouverte « parce qu'aujourd'hui la valeur est sûre ».
           ⛔ Et c'est une LISTE BLANCHE, pas un échappement : `_escFood` traite `&`, `<` et `>`
           mais **pas l'apostrophe**, qui est justement ce qui refermerait l'attribut. */
        const _h=_foodIdAttr(e.id);
        html+=`<div onclick="openEditFood('${_h}')" style="background:var(--bg3);border-radius:11px;padding:9px 11px;display:flex;align-items:center;gap:9px;cursor:pointer;">`
          +`<div style="flex:1;min-width:0;">`
            +`<div style="font-size:13px;font-weight:600;color:var(--t1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escFood(e.name)}</div>`
            +`<div style="font-size:11px;color:var(--t3);">P ${_n2Val(e.prot)} · G ${_n2Val(e.carbs)} · L ${_n2Val(e.fat)}${_n2Badge(e)} · ✎ modifier</div>`
          +`</div>`
          +`<span style="font-size:13px;font-weight:700;color:var(--red);flex-shrink:0;">${_n2Val(e.kcal)}</span>`
          +`<button onclick="event.stopPropagation();confirmRemoveFood('${_h}')" style="background:none;border:none;color:var(--t3);font-size:16px;cursor:pointer;padding:2px 4px;flex-shrink:0;line-height:1;">✕</button>`
        +`</div>`;
      });
      html+=`</div></details>`;
    });
    html+=`</div>`;
  }else{
    html+=`<div style="text-align:center;color:var(--t3);font-size:12px;padding:16px 8px;">`+(estAuj?`Aucun aliment noté aujourd'hui. Ajoute ton premier repas 👆`:`Rien de noté ce jour-là.`)+`</div>`;
  }
  el.innerHTML=html;
}
function _macroLine(lbl,cur,tgt,col){
  const pct=Math.min(100,Math.round(cur/Math.max(1,tgt)*100));
  return`<div style="margin-bottom:8px;">`
    +`<div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;"><span style="color:var(--t2);font-weight:600;">${lbl}</span><span style="color:var(--t3);">${cur} / ${tgt} g</span></div>`
    +`<div style="height:5px;border-radius:3px;background:var(--bg3);overflow:hidden;"><div style="height:100%;width:${pct}%;background:${col};border-radius:3px;"></div></div>`
    +`</div>`;
}
function _escFood(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

