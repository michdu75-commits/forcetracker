#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — CORRECTIFS DE LA RECETTE iPHONE DU 22/12/2026 (COR-01 a COR-07, puis COR-08 = choix A de Michel) : le banc `tools/banc_cor_recette_1222.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation casse UN morceau d'un correctif dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres (constate le 19/12/2026).
Usage : python3 tools/mut_cor_recette_1222.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, LG, CSS, TR = 'app.js', 'log.js', 'style.css', 'tracking.js'
G = lambda *c: ['B-COR22 ' + x + ' ' for x in c]

CLASSE = "${(ex.sets||[]).some(s=>_pdcDe(s)!==null)||prevAl.some(p=>p&&_pdcDe(p)!==null)?' ex-pdc':''}"
APPEL = "  if(typeof _renderBarreCardio==='function')_renderBarreCardio();\n  if(!S.wkt||!S.wkt.exs||!S.wkt.exs.length){"
VIDE = "  if(!S.wkt||!S.wkt.exs||!S.wkt.exs.length){"

MUT = [
    # ─── COR-01 : la barre cardio redessinee avec la liste des exercices ───
    ('M01 [COR-01] renderExBlocks ne rappelle plus la barre cardio (retour du defaut T1-A1 / T5)',
     [(LG, APPEL, VIDE)], G('COR-01b', 'COR-01c', 'COR-01d', 'COR-01f', 'COR-01g', 'COR-01h'), 'CIBLE'),
    ('M02 [COR-01] la barre n\'est rappelee QUE quand il y a des exercices (une seance videe garde des boutons fantomes)',
     [(LG, APPEL, VIDE), (LG, "  const exCount=S.wkt.exs.length;\n  /* 🧭 S2", "  if(typeof _renderBarreCardio==='function')_renderBarreCardio();\n  const exCount=S.wkt.exs.length;\n  /* 🧭 S2")],
     G('COR-01e'), 'CIBLE'),   # (COR-01h ne le voit pas : « Vider » passe par `renderLog`, qui redessine deja la barre — mesure du 22/12)
    ('M03 [COR-01] la barre s\'affiche des qu\'il y a une seance, meme sans exercice (R24 : en travers du choix de depart)',
     [(AP, "function _cardioMusc(){ return !!(S.wkt&&S.wkt.exs&&S.wkt.exs.length); }", "function _cardioMusc(){ return !!S.wkt; }")], G('COR-01e', 'COR-01h'), 'CIBLE'),
    ('M04 [negatif] un commentaire du correctif COR-01 est reformule — rien ne doit rougir',
     [(LG, "/* 🏃 COR-01 (recette iPhone du 22/12/2026, T1-A1 + T5) — LA BARRE", "/* 🏃 COR-01 (recette iPhone du 22/12/2026, T1-A1 + T5, reformule) — LA BARRE")], [], 'NEGATIF'),
    # ─── COR-02 : les zones de calories de la feuille suivent la duree tapee ───
    ('M05 [COR-02] la duree tapee ne rafraichit plus les zones de calories (retour du defaut 183 contre 147)',
     [(AP, "  _cardioMajKcal();   // COR-02 :", "  // _cardioMajKcal();   // COR-02 :")], G('COR-02a', 'COR-02b', 'COR-02c', 'COR-02e', 'COR-02i'), 'CIBLE'),
    ('M06 [COR-02] la mise a jour en direct ne rafraichit que l\'editeur (« Estimation FT / Retenu »), pas le badge « ~N kcal » du volet',
     [(AP, "  b.innerHTML=v.badge; e.innerHTML=v.editeur;", "  e.innerHTML=v.editeur;")], G('COR-02a', 'COR-02b', 'COR-02e'), 'CIBLE'),
    ('M07 [COR-02] la mise a jour en direct ne rafraichit que le badge, pas l\'editeur (« Estimation FT / Retenu » reste fige)',
     [(AP, "  b.innerHTML=v.badge; e.innerHTML=v.editeur;", "  b.innerHTML=v.badge;")], G('COR-02a', 'COR-02c', 'COR-02e', 'COR-02i'), 'CIBLE'),
    ('M08 [COR-02, deguisee] la mise a jour en direct lit TOUJOURS le moment « avant » (le mauvais bloc quand on edite « apres » / le cardio seul)',
     [(AP, "  const v=_cardioKcalVues(_cardioObj(_cardioMoment,false),_cardioMoment);", "  const v=_cardioKcalVues(_cardioObj('avant',false),_cardioMoment);")], G('COR-02a', 'COR-02e', 'COR-02i'), 'CIBLE'),
    ('M09 [COR-02] la mise a jour en direct redessine TOUTE la feuille (le champ de duree est detruit : focus perdu a chaque chiffre — le defaut que le « ne pas re-render » evitait)',
     [(AP, "  _cardioMajKcal();   // COR-02 :", "  renderCardioBlock();   // COR-02 :")], G('COR-02e'), 'CIBLE'),
    ('M10 [negatif] un commentaire du correctif COR-02 est reformule — rien ne doit rougir',
     [(AP, "/* 🏃 COR-02 (recette iPhone du 22/12/2026, T1-A2", "/* 🏃 COR-02 (recette iPhone du 22/12/2026, reformule, T1-A2")], [], 'NEGATIF'),
    # ─── COR-03 : selection complete au toucher (duree, calories de montre) ───
    ('M11 [COR-03] la duree de la feuille cardio n\'est plus selectionnee au toucher (retour du defaut)',
     [(AP, "placeholder=\"0\" onfocus=\"_peSel(this)\" oninput=\"setCardioField('duration'", "placeholder=\"0\" oninput=\"setCardioField('duration'")], G('COR-03a'), 'CIBLE'),
    ('M12 [COR-03] les calories de la montre ne sont plus selectionnees au toucher (editeur partage)',
     [(AP, " onfocus=\"_peSel(this)\" onchange=\"${o.onSaisie}\"", " onchange=\"${o.onSaisie}\"")], G('COR-03b'), 'CIBLE'),
    ('M13 [COR-03] la duree du cardio dans le detail d\'historique n\'est plus selectionnee au toucher',
     [('setup.js', "placeholder=\"min\" onfocus=\"_peSel(this)\" onchange=\"setSessCardio('duration'", "placeholder=\"min\" onchange=\"setSessCardio('duration'")], G('COR-03d'), 'CIBLE'),
    ('M14 [COR-03, deguisee, A09] la selection se REJOUE a chaque chiffre tape (le 2e chiffre remplace le 1er : « 4 » puis « 5 » donne « 5 »)',
     [(AP, "oninput=\"setCardioField('duration',this.value,'${moment}')\"", "oninput=\"setCardioField('duration',this.value,'${moment}');_peSel(this)\"")], G('COR-03a'), 'CIBLE'),
    ('M15 [COR-03, ZERO PERTE] toucher le champ de duree ECRIT la valeur (le geste de selection ecrit : onfocus declenche setCardioField)',
     [(AP, "placeholder=\"0\" onfocus=\"_peSel(this)\" oninput", "placeholder=\"0\" onfocus=\"_peSel(this);setCardioField('duration',0,'${moment}')\" oninput")], G('COR-03c'), 'CIBLE'),   # (COR-03a reste vert : la frappe qui suit retombe sur la bonne valeur — seul le temoin « rien n'est ecrit » voit ce defaut)
    # ─── COR-04 : le montant du poids du corps est integralement visible ───
    ('M17 [COR-04] le bloc d\'un exercice au poids du corps ne recoit plus la classe « ex-pdc » (retour du defaut : montant coupe)',
     [(LG, CLASSE, "")], G('COR-04a', 'COR-04b', 'COR-04g'), 'CIBLE'),
    ('M18 [COR-04] la colonne KG de ces blocs revient a 54 px (meme gabarit que les autres exercices)',
     [(CSS, "grid-template-columns:14px 36px minmax(0,1fr) minmax(88px,1.4fr) 38px 44px;row-gap:2px;}", "grid-template-columns:14px 36px minmax(0,1fr) 54px 38px 44px;row-gap:2px;}")], G('COR-04a', 'COR-04b', 'COR-04i'), 'CIBLE'),
    ('M19 [COR-04, deguisee] le texte est reduit a 12 px AU FOCUS pour tenir (au lieu d\'elargir) : le 16 px qui protege du zoom iOS est perdu',
     [(CSS, ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);padding-left:1px;padding-right:1px;}", ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);padding-left:1px;padding-right:1px;}\n.sinp.sinp-pdc:focus{font-size:12px;}")], G('COR-04c'), 'CIBLE'),
    ('M20 [COR-04] seules les LIGNES sont elargies, pas l\'en-tete (colonnes KG desalignees)',
     [(CSS, "#s-log .ex-pdc .sets-hdr,#s-log .ex-pdc .set-row{", "#s-log .ex-pdc .set-row{")], G('COR-04e'), 'CIBLE'),
    ('M21 [COR-04, precision] l\'affichage du montant arrondit a une decimale (PDC+2.25 s\'affiche PDC+2.3)',
     [(LG, "const a=Math.abs(n), v=String(Math.round(a*100)/100);", "const a=Math.abs(n), v=String(Math.round(a*10)/10);")], G('COR-04d'), 'CIBLE'),
    ('M39 [COR-04, contre-lecture] « Précédent » revient sur la 1re ligne (le defaut mesure par N3 : le texte passe sur le champ REPS)',
     [(CSS, "#s-log .ex-pdc .set-row > .sprev,#s-log .ex-pdc .ds-lbl{", "#s-log .ex-pdc .ds-lbl{")], G('COR-04e', 'COR-04g', 'COR-04l'), 'CIBLE'),
    ('M40 [COR-04] l\'en-tete « Précédent » reste sur la 1re ligne (tronqué aux petites largeurs)',
     [(CSS, "#s-log .ex-pdc .sets-hdr > .sprev-hw,#s-log .ex-pdc .set-row > .sprev,", "#s-log .ex-pdc .set-row > .sprev,")], G('COR-04h'), 'CIBLE'),
    ('M41 [COR-04, deguisee] la disposition ne regarde que les series du jour (un « Précédent » au poids du corps passe sur le champ REPS)',
     [(LG, "||prevAl.some(p=>p&&_pdcDe(p)!==null)", "")], G('COR-04l'), 'CIBLE'),
    ('M42 [COR-04, trop large] la disposition a deux lignes s\'applique a TOUS les exercices',
     [(LG, CLASSE, "${' ex-pdc'}")], G('COR-04k'), 'CIBLE'),
    ('M43 [COR-04] en dropset, les repetitions perdent leur colonne (REPS et KG ne sont plus sous leurs titres)',
     [(CSS, "#s-log .ex-pdc .ds-lbl + *{grid-column:3;}", "")], G('COR-04m'), 'CIBLE'),
    ('M44 [negatif] un commentaire du correctif COR-04 (contre-lecture) est reformule — rien ne doit rougir',
     [(CSS, "↪️ 22/12, contre-lecture de N°3 (R30,", "↪️ 22/12, contre-lecture de N°3, reformule (R30,")], [], 'NEGATIF'),
    ('M45 [COR-04, regle d\'or 9] la disposition du poids du corps deplace le bouton central « + »',
     [(CSS, "/* 🔎 COR-04 (recette iPhone du 22/12/2026, T9)", "#root:has(.ex-pdc) .nb-plus{transform:translateX(3px);}\n/* 🔎 COR-04 (recette iPhone du 22/12/2026, T9)")], G('COR-04j'), 'CIBLE'),
    ('M46 [COR-04, grands caracteres] la regle du mode « grands caracteres » est retiree (montants coupes : 88-96 px pour 82)',
     [(CSS, "#root.a11y-lv #s-log .ex-pdc .sets-hdr,#root.a11y-lv #s-log .ex-pdc .set-row{grid-template-columns:", "#root.a11y-lv-retire #s-log .ex-pdc .sets-hdr,#root.a11y-lv-retire #s-log .ex-pdc .set-row{grid-template-columns:")], G('COR-04n'), 'CIBLE'),
    ('M47 [negatif] un commentaire « grands caracteres » est reformule — rien ne doit rougir',
     [(CSS, "/* 🔎 COR-04 « GRANDS CARACTÈRES »", "/* 🔎 COR-04 « GRANDS CARACTÈRES » (reformule)")], [], 'NEGATIF'),
    ('M22 [negatif] un commentaire du correctif COR-04 est reformule — rien ne doit rougir',
     [(CSS, "/* 🔎 COR-04 (recette iPhone du 22/12/2026, T9)", "/* 🔎 COR-04 (recette iPhone du 22/12/2026, reformule, T9)")], [], 'NEGATIF'),
    # ─── COR-05 : aucun echauffement impose (D-205) ───
    ('M23 [COR-05] retour de l\'echauffement d\'office des qu\'un historique existe (le defaut)',
     [(LG, "const _mod=[0,1,2].map(()=>({type:'N'}));", "const _mod=[0,1,2].map((x,i)=>({type:i===0&&prev.length?'É':'N'}));")], G('COR-05a', 'COR-05b'), 'CIBLE'),
    ('M24 [COR-05, deguisee] l\'echauffement d\'office revient UNIQUEMENT quand la derniere fois en portait un (« on reprend la structure »)',
     [(LG, "const _mod=[0,1,2].map(()=>({type:'N'}));", "const _mod=[0,1,2].map((x,i)=>({type:i===0&&prev.some(s=>s.type==='É')?'É':'N'}));")], G('COR-05b'), 'CIBLE'),
    ('M25 [COR-05, exception] la montee en charge de securite de Milo est retiree aussi (on a trop retire)',
     [(LG, "function _completerMonteeEnCharge(sess){\n  try{", "function _completerMonteeEnCharge(sess){\n  return sess;\n  try{")], G('COR-05j'), 'CIBLE'),
    ('M26 [COR-05, saisies] un changement de type RECOPIE la reference sur la serie, meme tapee a la main (ecrasement silencieux)',
     # (retirer les seuls gardes de `_realignerCharges` ne suffit pas : la saisie est protegee trois fois — marque de la main, provenance, egalite avec l'ancien alignement ; la mutation reecrit donc APRES)
     [(LG, "  _realignerCharges(ex,avant,si);\n  toast(SET_TYPE_LABELS[s.type],'info');", "  _realignerCharges(ex,avant,si);\n  { const r=_reprisesPour(ex,ex.sets)[si]; if(r&&_kgConnu(r.kg)){ s.kg=r.kg; s.reps=r.reps; } }\n  toast(SET_TYPE_LABELS[s.type],'info');")], G('COR-05g'), 'CIBLE'),
    ('M38 [COR-05] l\'aide « Tags de serie » promet de nouveau l\'echauffement automatique',
     [('index.html', "Jamais ajouté d'office : il vient de toi (touche la pastille), de ton programme ou de Milo.", "Précède automatiquement la 1ère série si tu as un historique.")], G('COR-05l'), 'CIBLE'),
    ('M27 [negatif] un commentaire du correctif COR-05 est reformule — rien ne doit rougir',
     [(LG, "/* 🔥 COR-05 / D-205 (recette iPhone du 22/12/2026, T12 ;", "/* 🔥 COR-05 / D-205 (recette iPhone du 22/12/2026, reformule, T12 ;")], [], 'NEGATIF'),
    # ─── COR-06 : « PLUS DE SERIE PREVUE » des le debut du repos ───
    ('M28 [COR-06] le repos n\'appelle plus le message (retour du defaut : il n\'existe que sur le decompte plein ecran)',
     [(LG, "  _restFinMontrer();   // COR-06 :", "  // _restFinMontrer();   // COR-06 :")], G('COR-06c', 'COR-06g'), 'CIBLE'),
    ('M29 [COR-06] le message s\'affiche meme quand il reste des series a faire',
     [(LG, "const fini=!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length&&!_nextSetInfo());", "const fini=!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length);")], G('COR-06a', 'COR-06b'), 'CIBLE'),
    ('M30 [COR-06, deguisee] « dernière série » est lue sur l\'exercice OUVERT seulement, pas sur toute la seance',
     [(LG, "const fini=!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length&&!_nextSetInfo());", "const fini=!!(S.wkt&&S.wkt.exs&&S.wkt.exs.length&&S.wkt.exs[_expandedEx]&&S.wkt.exs[_expandedEx].sets.every(s=>s.done));")], G('COR-06f2'), 'CIBLE'),   # (COR-06b ne le voit pas : l'app avance d'elle-meme a l'exercice suivant avant le repos)
    ('M31 [COR-06, ZERO PERTE] la derniere serie TERMINE la seance toute seule (finalisation automatique)',
     [(LG, "  z.textContent=fini?'PLUS DE SÉRIE PRÉVUE':'';", "  z.textContent=fini?'PLUS DE SÉRIE PRÉVUE':'';\n  if(fini&&typeof finishWorkout==='function')finishWorkout();")], G('COR-06d'), 'CIBLE'),
    ('M32 [negatif] un commentaire du correctif COR-06 est reformule — rien ne doit rougir',
     [(LG, "/* 🏁 COR-06 (recette iPhone du 22/12/2026, T11)", "/* 🏁 COR-06 (recette iPhone du 22/12/2026, reformule, T11)")], [], 'NEGATIF'),
    # ─── COR-07 : aucun forfait sur un nouveau cardio autonome (D-151) ───
    ('M33 [COR-07] le forfait et ses 5 minutes restent ranges sur un nouveau cardio seul',
     [(LG, "    if(calData.warmupMin>0){", "    if(false){")], G('COR-07a'), 'CIBLE'),
    ('M34 [COR-07] l\'affichage annonce le forfait sur un cardio deja range dont le total ne le contient pas',
     [(LG, "  if(_cardioSeulSansForfait(sess))return null;\n  const w=", "  const w=")], G('COR-07d'), 'CIBLE'),
    ('M35 [COR-07, trop large] un tres ancien cardio (total forfait compris) perd sa mention, pourtant vraie',
     [(LG, "return !!sess&&!(sess.exs||sess.exercises||[]).length&&_kcalAvecSaisie(sess);", "return !!sess&&!(sess.exs||sess.exercises||[]).length;")], G('COR-07e'), 'CIBLE'),
    ('M36 [COR-07, trop large] la musculation perd son forfait d\'echauffement',
     [(LG, "return !!sess&&!(sess.exs||sess.exercises||[]).length&&_kcalAvecSaisie(sess);", "return !!sess&&_kcalAvecSaisie(sess);")], G('COR-07f'), 'CIBLE'),
    ('M37 [negatif] un commentaire du correctif COR-07 est reformule — rien ne doit rougir',
     [(LG, "/* 🔥 COR-07 / D-151 (recette iPhone du 22/12/2026)", "/* 🔥 COR-07 / D-151 (recette iPhone du 22/12/2026, reformule)")], [], 'NEGATIF'),
    ('M16 [negatif] un commentaire du correctif COR-03 est reformule — rien ne doit rougir',
     [(AP, "/* 🏃 COR-03 (recette iPhone du 22/12/2026, T1-A3)", "/* 🏃 COR-03 (recette iPhone du 22/12/2026, reformule, T1-A3)")], [], 'NEGATIF'),
    # ─── COR-08 : choix A de Michel (22/12) — charges préremplies effacees au passage en echauffement, rendues au retour, saisies preservees ───
    ('M48 [COR-08] plus aucun effacement (retour a l\'option A du 10/12 : l\'echauffement garde la charge de travail)',
     [(LG, "    if(ech&&i===si&&!refEch){", "    if(false){")], G('COR-08a', 'COR-08c', 'COR-08h'), 'CIBLE'),
    ('M49 [COR-08] la charge videe devient un 0 (un nombre invente a la place de « inconnu »)',
     [(LG, "      s.kg=null; delete s.pdc; delete s.vide; s.rm1=0;", "      s.kg=0; delete s.pdc; delete s.vide; s.rm1=0;")], G('COR-08a'), 'CIBLE'),
    ('M50 [COR-08] les repetitions reprises restent quand la charge est videe (incoherence reps / charge)',
     [(LG, "      if(repsAuto){ s.reps=aReps(n)?n.reps:null; _noterProv(s,'reps','efface'); }", "      if(false){ }")], G('COR-08a'), 'CIBLE'),
    ('M51 [COR-08, trop large] les repetitions PRESCRITES sont videes aussi',
     [(LG, "      if(repsAuto){ s.reps=aReps", "      if(true){ s.reps=aReps")], G('COR-08o'), 'CIBLE'),
    ('M52 [COR-08] le retour en serie de travail ne rend plus la charge videe',
     [(LG, "      if(rendKg&&aCharge(n)){ poser(s,n);", "      if(false){ poser(s,n);")], G('COR-08b', 'COR-08c'), 'CIBLE'),
    ('M53 [COR-08] le retour ecrase les repetitions retapees depuis (la main n\'est plus lue)',
     [(LG, "&&!r.reps.main&&r.reps.val===s.reps;", ";")], G('COR-08e', 'COR-08m'), 'CIBLE'),
    ('M54 [COR-08] la frappe au clavier ne marque plus le champ (le meme chiffre retape serait ecrase)',
     [(LG, "  if(_s){ const _i=row.querySelectorAll('.sinp'), _a=document.activeElement;", "  if(false){ const _i=row.querySelectorAll('.sinp'), _a=document.activeElement;")], G('COR-08m'), 'CIBLE'),
    ('M55 [COR-08] « change » (upSet) ne marque plus le champ (le meme chiffre ecrit est ecrase au retour)',
     [(LG, "  _persoChamp(S.wkt.exs[ei].sets[si],f);\n", "")], G('COR-08e'), 'CIBLE'),
    ('M56 [COR-08] une valeur tapee et pas encore validee n\'est plus enregistree avant le changement de type',
     [(LG, "if(_ch&&_ch.classList&&_ch.classList.contains('sinp'))_ch.blur();", "")], G('COR-08n'), 'CIBLE'),
    ('M57 [COR-08] un choix PDC fait a la main n\'est plus marque comme personnel',
     [(LG, "  _aSaisi(set);                                                       // choix A", "                                                                     // choix A")], G('COR-08l'), 'CIBLE'),
    ('M58 [COR-08] les repetitions de la reference d\'echauffement ne sont plus reprises quand la charge est videe',
     [(LG, "s.reps=aReps(n)?n.reps:null", "s.reps=null")], G('COR-08g'), 'CIBLE'),
    ('M59 [COR-08] une suggestion grise revient sur le champ vide (le « 0 » d\'une reference, que ✓ ecrirait)',
     [(LG, "const _pk=_sugDet[si]&&!_videeParApp(set)?_sugDet[si].p:null;", "const _pk=_sugDet[si]?_sugDet[si].p:null;")], G('COR-08g'), 'CIBLE'),
    ('M60 [COR-08] le bandeau « Non renseigne » apparait pour des repetitions que l\'app a videes',
     [(LG, "&&!((_provCh.get(s)||{}).reps||{}).nat).length;", ").length;")], G('COR-08k'), 'CIBLE'),
    ('M61 [COR-08] le bandeau accuse de nouveau un « programme » en seance libre',
     [(LG, "const ou=(S.wkt&&S.wkt.progId)?' dans le programme':'';", "const ou=' dans le programme';")], G('COR-08q'), 'CIBLE'),
    ('M62 [COR-08] les repetitions ne suivent plus quand la charge est la meme (reference d\'echauffement 60 x 5)',
     [(LG, "const changeReps=repsAuto&&aReps(n)&&n.reps!==s.reps;", "const changeReps=repsAuto&&aReps(n)&&n.reps!==s.reps&&!memeCharge;")], G('COR-08g'), 'CIBLE'),
    ('M63 [COR-08] un « 0 » sans marqueur devient une charge d\'echauffement',
     [(LG, "(_kgConnu(n.kg)&&+n.kg>0));", "(_kgConnu(n.kg)));")], G('COR-08g'), 'CIBLE'),
    ('M64 [COR-08] les charges au poids du corps / « a vide » ne sont plus recalees (ancienne garde)',
     [(LG, "||_pdcDe(o)!==_pdcDe(s)||!!o.vide!==!!s.vide)return;", "||_pdcDe(o)!==null||o.vide||s.vide||_pdcDe(s)!==null)return;")], G('COR-08h', 'COR-08l'), 'CIBLE'),
    ('M65 [COR-08] une serie FAITE est modifiee par un changement de type',
     [(LG, "const rendKg=!!s&&!s.done&&!ech", "const rendKg=!!s&&!ech"), (LG, "    if(!s||s.done||_saisiMain.has(s))return;", "    if(!s||_saisiMain.has(s))return;")], G('COR-08f'), 'CIBLE'),
    ('M67 [COR-08] des repetitions videes par l\'app reviennent en gris quand une charge a ete tapee',
     [(LG, "||(!!r.reps&&r.reps.nat==='efface'&&s.reps===null));", ");")], G('COR-08u'), 'CIBLE'),
    ('M68 [COR-08] l\'aide « Tags de serie » ne dit plus ce qui arrive aux valeurs reprises',
     [('index.html', " Les valeurs reprises de ton historique s'adaptent au passage en échauffement (effacées s'il n'y a pas de référence) et reviennent en série normale ; ce que tu as saisi reste.", "")], G('COR-08s'), 'CIBLE'),
    ('M69 [COR-08] un echauffement deja prerempli est vide quand on change le type d\'une AUTRE serie (plus seulement « au passage »)',
     [(LG, "    if(ech&&i===si&&!refEch){", "    if(ech&&!refEch){")], G('COR-08t'), 'CIBLE'),
    ('M66 [negatif] un commentaire du choix A est reformule — rien ne doit rougir',
     [(LG, "🧽 CHOIX A de Michel (22/12/2026, relayé par Claude N°1)", "🧽 CHOIX A de Michel (22/12/2026, reformulé, relayé par Claude N°1)")], [], 'NEGATIF'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_cor_recette_1222.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_cor_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', '*.pdf', '__pycache__', 'audits', 'worktrees', 'clone'))
    return tmp, a


def main():
    seul = sys.argv[1] if len(sys.argv) > 1 else None
    tmp0, a0 = cloner()
    rc, res, _ = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rc != 0:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', res); return 1
    print('  arbre sain : %s (point de depart valide)\n' % res)
    conformes, total = 0, 0
    for nom, rempl, attendus, nature in MUT:
        if seul and not any(nom.startswith(x + ' ') for x in seul.split(',')):
            continue
        total += 1
        tmp, arbre = cloner()
        print('--- %s' % nom)
        for f, old, new in rempl:
            p = os.path.join(arbre, f)
            s = open(p, encoding='utf-8').read()
            if s.count(old) != 1:
                print('  !! ANCRE INTROUVABLE OU MULTIPLE (%d) : %s' % (s.count(old), nom)); shutil.rmtree(tmp, ignore_errors=True); return 1
            open(p, 'w', encoding='utf-8').write(s.replace(old, new))
            print('     [%s] ORIGINAL : %s' % (f, old.strip().replace('\n', ' ⏎ ')[:200]))
            print('     [%s] MUTE     : %s' % (f, new.strip().replace('\n', ' ⏎ ')[:200]))
        for f in sorted(set(x[0] for x in rempl)):
            if not f.endswith('.js'):
                continue
            chk = subprocess.run(['node', '-e', "new Function(require('fs').readFileSync('%s','utf8'))" % f], cwd=arbre, capture_output=True)
            if chk.returncode != 0:
                print('  !! MUTATION QUI CASSE LA SYNTAXE (refusee) : %s' % nom); shutil.rmtree(tmp, ignore_errors=True); return 1
        rc, res, rouges = banc(arbre)
        shutil.rmtree(tmp, ignore_errors=True)
        if nature == 'NEGATIF':
            ok = rc == 0 and not rouges
        else:
            manquants = [w for w in attendus if not any(r.startswith(w) for r in rouges)]
            ok = rc == 1 and not manquants
        conformes += ok
        print('  %s %s -> %s  [%s]' % ('TUEE      ' if ok and nature != 'NEGATIF' else ('CONFORME  ' if ok else 'SURVIVANTE'), nom[:60], res, 'code %d' % rc))
        if nature != 'NEGATIF' and not ok:
            print('       temoin(s) attendu(s) reste(s) VERT(S) : %s' % ' · '.join([w for w in attendus if not any(r.startswith(w) for r in rouges)]))
        if rc == 2:
            print('       PLANTAGE : ce n\'est pas un verdict')
        print('       rouges : %s\n' % (' · '.join(re.sub(r' (⭐|—|:|\().*', '', x)[:24] for x in rouges) or 'aucun'))
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
