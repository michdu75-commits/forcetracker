#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — E21 (Claude N°2, 05/12/2026 : reprise automatique des charges manquantes B1 · remplacement d'un programme B2 · charge « par haltere » a l'import B3 · format des prescriptions de Milo) : les temoins B-E21 savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire une protection qu'il ajoute) ; le banc `tools/banc_seance_e21.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Les mutations portent le numero du CRITERE du dossier E21 de Claude N°3 quand il y en a un (C1 … C16).
Usage : python3 tools/mut_seance_e21.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M07 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_e21.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_e21.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

LIBREJ = "  else{ const v=_prevSeance(e.name); jour=v?[v.sess]:[]; }"
LIBREJ_ANCIEN = "  else{ const v=_seancesExercice(e.name).find(x=>x&&x.sess&&!x.sess.progId); jour=v?[v.sess]:[]; }"
DOCG = "      const docGagne=(edTs,ecrit)=>!!ecrit&&docTs>ts&&docTs>(edTs||0);"
PRESC_IMP = "    prescritLe:Date.now(),                            // E21 B2 : l'instant où CE document écrit ses prescriptions"
PRESC_SAV = "    prog.prescritLe=Date.now();"
SIDS = "  if(!ids.some(Boolean))return _prevAligne(prev,sets);"
KGMILO = "const kg=(s.kg>0)?s.kg:(s.ecrit?0:(pp?pp.kg:null));"
MULTIMONO = "  if(jR&&!jN&&remplace.days.length>1)return nouveau;"
SAV_ECRIT = "    if(idx>=0){_heriterDeCible(prog,S.programmes[idx]);S.programmes[idx]=prog;"
AVERT_IMP = "+' '+_avertRemplacementJours(cible,(_impExtracted.days||[]).length,'import')+'Tes séances déjà faites"
AVERT_SAV = "  const _av=_cible?_avertRemplacementJours(_cible,1,'sauvegarde'):'';"
IMP_ECRIT = "      S.programmes[idx]=prog;\n      persist();impRecommencer(true);closeImportProg();"

MUT = [
    # ══ B1 — la reprise automatique des charges manquantes ══
    ('M01 C1 le pont est retire : l\'etape 2 ne joue plus (aucune charge vide n\'est jamais remplie)',
     [(LO, "    if(ctx)_completerVides(e,obj,_pa,jour,exs,ctx);", "    if(false)_completerVides(e,obj,_pa,jour,exs,ctx);")], 'GARDE'),
    ('M02 C1b condition 2 retiree : un AUTRE programme enregistre au meme libelle ne bloque plus la source « seance ancienne du jour »',
     [(LO, "  if(!unique||_autreProgrammeALibelle(prog,label))return [];", "  if(!unique)return [];")], 'GARDE'),
    ('M03 C1b condition 3 retiree : la date de creation du programme n\'est plus exigee (une seance d\'avant sa creation passe)',
     [(LO, "  const cree=_creationProg(prog); if(!cree)return [];", "  const cree=_creationProg(prog)||1;")], 'GARDE'),
    ('M04 C1c la date de creation est DEDUITE d\'un identifiant tardif (« posé au premier chargement » ne date rien)',
     [(LO, "const n=m?+m[1]:0; return (n>1.5e12&&n<4e12)?n:0;", "const n=m?+m[1]:1.6e12; return (n>1.5e12&&n<4e12)?n:0;")], 'GARDE'),
    ('M05 C1d condition 4 retiree : une seance ancienne qui ne partage qu\'UN exercice avec le jour est reprise comme « ce jour »',
     [(LO, "&&_tsSeance(s)>cree&&_partageExercices(s,exsJour))", "&&_tsSeance(s)>cree)")], 'GARDE'),
    ('M06 C3 la garde « un seul jour » est retiree : la derniere fois d\'un exercice present dans DEUX jours (lourd / leger) est lue',
     [(LO, "  if(_exerciceDansUnSeulJour(ctx.prog,e)&&", "  if(true&&")], 'GARDE'),
    ('M07 C10b la garde « un seul bloc de ce nom » est retiree : la derniere fois sert a deux blocs homonymes',
     [(LO, "&&(exs||[]).filter(x=>x&&x!==e&&x.name===e.name).length===0){ const v=_prevSeance(e.name);", "){ const v=_prevSeance(e.name);")], 'GARDE'),
    ('M08 C6 H07 assoupli retire : une seance plus ancienne du meme jour ne fournit plus l\'exercice absent de la derniere',
     [(LO, "  let r=parSeance((jour||[]).slice(1),'jour');", "  let r=null;")], 'GARDE'),
    ('M09 C4 un echauffement ne exige plus un echauffement de rang EXACT (le dernier est repete, ou une serie de travail le remplit)',
     [(LO, "    if(ech(so)&&!x.exact)return;", "")], 'GARDE'),
    ('M10 C2 une charge PRESCRITE est remplacee par l\'historique (le champ n\'a plus besoin d\'etre vide)',
     [(LO, "    if(champ==='kg')return !_kgConnu(so.kg)&&!so.vide&&_pdcDe(so)===null&&so.type!=='D';", "    if(champ==='kg')return !so.vide&&_pdcDe(so)===null&&so.type!=='D';")], 'GARDE'),
    ('M11 C11 une charge INCONNUE enregistree la derniere fois est de nouveau remplie par une seance plus ancienne',
     [(LO, "    if(pa[i]||(s0&&s0.ed&&s0.ed[champ]>0))return false;", "    if((s0&&s0.ed&&s0.ed[champ]>0))return false;")], 'GARDE'),
    ('M12 C2 une retouche manuelle ne protege plus l\'etape 2 (l\'historique remplit un champ retouche)',
     [(LO, "    if(pa[i]||(s0&&s0.ed&&s0.ed[champ]>0))return false;", "    if(pa[i])return false;")], 'GARDE'),
    ('M13 C1e la provenance d\'une seance ancienne se lit « derniere fois » (la nature de la source n\'est plus celle qui a servi)',
     [(LO, "_noterProv(so,'kg',src.nature,", "_noterProv(so,'kg','derniere',")], 'GARDE'),
    ('M14 C6b la DATE de la provenance vient de « Precedent » (la derniere fois de l\'exercice) et non de la seance qui a servi',
     [(LO, "_noterProv(so,'kg',src.nature,src.sess&&src.sess.date,", "_noterProv(so,'kg',src.nature,(_prevSeance(e.name)||{sess:{}}).sess.date,")], 'GARDE'),
    ('M15 C14b la provenance est ENREGISTREE dans la serie (elle quitte la memoire de la page)',
     [(LO, "_provCh.set(set,r); }", "_provCh.set(set,r); set._prov=r; }")], 'GARDE'),
    ('M16 la mention ne disparait plus quand la personne CHANGE la valeur (elle devient fausse)',
     [(LO, "const r=_provCh.get(s), p=r&&r.kg; if(!p||p.val!==s.kg)return;", "const r=_provCh.get(s), p=r&&r.kg; if(!p)return;")], 'GARDE'),
    ('M17 la ligne de provenance n\'est plus affichee sur la carte',
     [(LO, "    +_provLigne(ex)               // 🏷️ E21 B1", "    +''               // 🏷️ E21 B1")], 'GARDE'),
    ('M18 C7 le filtre « seance libre seulement » REVIENT : une seance libre ne lit plus que les seances libres (l\'ancien arbitrage du 18/11, remplace)',
     [(LO, LIBREJ, LIBREJ_ANCIEN)], 'GARDE'),
    ('M50 un exercice AJOUTE / REMPLACE dans un jour de programme ne suit plus les etapes 1 et 2 (le repli de `_reprise` pour un bloc sans identite est retire : « Face Pull », absent du programme, ne reprend plus rien)',
     [(LO, "  if(c.progId&&!e.exId){ ", "  if(false){ ")], 'GARDE'),
    ('M51 C3 « Remplacer l\'exercice » lit de nouveau la derniere fois de TOUS les programmes (la garde lourd / leger et la source du jour sont contournees : « Curl Biceps », present dans deux jours, est rempli)',
     [(LO, "const pa=_reprisesPour(name,mod);", "const pa=_prevAligne(getPrev(name)||[],mod);")], 'GARDE'),
    ('M19 C5b les dates sont comparees dans le MAUVAIS sens (un document plus ANCIEN que la derniere seance gagne)',
     [(LO, DOCG, "      const docGagne=(edTs,ecrit)=>!!ecrit&&docTs<ts&&docTs>(edTs||0);")], 'GARDE'),
    ('M20 C5b / C9b MUTANT EQUIVALENT (retire la clause `docTs>(edTs||0)`) : la retouche manuelle PLUS RECENTE que la derniere seance est deja ecartee de l\'historique par `!(ed.kg>ts)` AVANT `docGagne` ; quand `docGagne` est evalue on a `ed<=ts<docTs`, donc la clause est toujours vraie',
     [(LO, DOCG, "      const docGagne=(edTs,ecrit)=>!!ecrit&&docTs>ts;")], 'OK'),   # SURVIT PAR CONSTRUCTION : la clause est gardee pour DIRE la regle (le plus recent gagne) ; la protection « retouche apres le document » est tenue par E21-E04 (M19 la fait rougir dans l'autre sens)
    ('M21 C5b le document ne gagne jamais (la table de priorite n\'existe plus : la derniere seance l\'emporte toujours)',
     [(LO, DOCG, "      const docGagne=(edTs,ecrit)=>false;")], 'GARDE'),
    ('M22 R2 la retouche du rapprochement des series est retiree : quand AUCUNE identite de serie n\'est partagee, le chargement ne retombe plus sur le role',
     [(LO, SIDS, "")], 'GARDE'),
    # ══ B2 — le remplacement d'un programme ══
    ('M23 C9 identite NEUVE au remplacement : le programme remplacant ne garde plus l\'id du remplace',
     [(LO, "  nouveau.id=remplace.id;", "")], 'GARDE'),
    ('M24 C10 le libelle n\'a plus a etre UNIQUE chez le document remplacant (deux jours « HAUT DU CORPS » : le 1er de X leur sert)',
     [(LO, "      if(nouveau.days.filter((d,k)=>lib(d,k)===l).length!==1)return;", "")], 'GARDE'),
    ('M25 C10 le libelle n\'a plus a etre UNIQUE chez le programme remplace (lourd / leger : le 1er jour de X sert)',
     [(LO, "      if(cR.length!==1)return;", "      if(!cR.length)return;")], 'GARDE'),
    ('M26 C10b les exercices se retrouvent par leur RANG (le rapprochement exact est remplace par la position)',
     [(LO, "    let src=null;\n    if(sN.length===1&&sR.length===1)src=sR[0];", "    let src=(b||[])[(a||[]).indexOf(eN)]||null;\n    if(false)src=sR[0];")], 'GARDE'),
    ('M27 C10b le commentaire unique ne departage plus deux blocs de meme nom',
     [(LO, "    else if(sR.length){ const fN=", "    else if(false){ const fN=")], 'GARDE'),
    ('M28 C10 / decision du 05/12 (a) un programme a PLUSIEURS jours remplace par « Sauvegarder comme programme » (forme sans jours) lui transmet son identite (toutes les seances de tous les jours s\'y rattachent)',
     [(LO, MULTIMONO, "  if(false)return nouveau;")], 'GARDE'),
    ('M28b C10 / D-c l\'exception « identite neuve » s\'etend A TORT a un DOCUMENT d\'un seul jour (un import porte `days` : ses seances se rattachent par `progDayId`, l\'id doit rester celui de X)',
     [(LO, MULTIMONO, "  if((jR&&!jN&&remplace.days.length>1)||(jR&&jN&&remplace.days.length>1&&nouveau.days.length===1))return nouveau;")], 'GARDE'),
    ('M28c relecture de N°3 (D-c) l\'exception « identite neuve » s\'applique a TOUT X qui porte `days`, meme a UN seul jour (« plusieurs jours » n\'est plus exige : `>1` retire) : un X importe d\'un PDF d\'un jour perd son id EN SILENCE',
     [(LO, MULTIMONO, "  if(jR&&!jN)return nouveau;")], 'GARDE'),
    ('M65 relecture de N°3 (D-c) X a UN seul jour (forme `days`) → programme sans jours : ses exercices ne se retrouvent plus par leur nom exact unique (le jour n\'est plus lu comme le programme)',
     [(LO, "  }else if(jR)exacts(nouveau.exs,remplace.days[0].exs);", "  }else if(false)exacts(nouveau.exs,remplace.days[0].exs);")], 'GARDE'),
    ('M29 C9 « Sauvegarder comme programme » sous le meme nom n\'herite plus des identites',
     [(LO, SAV_ECRIT, "    if(idx>=0){S.programmes[idx]=prog;")], 'GARDE'),
    ('M30 C9b `prescritLe` n\'est plus pose a l\'import (le document n\'est plus date)',
     [(LO, PRESC_IMP, "")], 'GARDE'),
    ('M31 `prescritLe` n\'est plus pose par « Sauvegarder comme programme »',
     [(LO, PRESC_SAV, "")], 'GARDE'),
    ('M32 C9b l\'import ecrit un `ed` (la retouche manuelle et le document se confondent)',
     [(LO, PRESC_IMP, "    ed:{kg:1},\n" + PRESC_IMP)], 'GARDE'),
    # ══ B3 — la charge « par haltere » a l'import ══
    ('M33 C13c un « par haltere » sur un exercice a UN bras est multiplie par deux (D-166 : le poids qui bouge)',
     [(LO, "return (c==='deux'||c==='un')?{n:c==='deux'?2*mt.val:mt.val,", "return (c==='deux'||c==='un')?{n:2*mt.val,")], 'GARDE'),
    ('M34 C13c un exercice INCONNU du catalogue est converti quand meme (jamais deviner)',
     [(LO, "return (c==='deux'||c==='un')?{n:", "return (true)?{n:")], 'GARDE'),
    ('M35 C13b une reponse GLOBALE s\'applique aussi a un document MIXTE (elle ecrase les lignes qui portent leur mention)',
     [(LO, "  const d=_impExtracted; if(!d||d._kgMixte)return;", "  const d=_impExtracted; if(!d)return;")], 'GARDE'),
    ('M36 decision du 05/12 (3) un nombre seul d\'un exercice a deux haltères est lu « au total » PAR DEFAUT (document mixte OU sans mention) : la charge n\'est plus « non renseignee » jusqu\'a la reponse',
     [(LO, "K.lig.forEach(e=>{ if(e.t==='nu'){ K.kgs[e.i]=null; e.init=null; } });", "K.lig.forEach(e=>{ if(false){ K.kgs[e.i]=null; e.init=null; } });")], 'GARDE'),
    ('M37 C13b « 48 kg au total » est multiplie (la mention « au total » n\'est plus lue comme un total)',
     [(LO, "if(mt.kind==='total')return {n:mt.val,", "if(mt.kind==='total')return {n:2*mt.val,")], 'GARDE'),
    ('M38 C13c « 2 x 24 kg » est devine (deux haltères d\'office)',
     [(LO, "return {n:null,vide:false,amb:mt};", "return {n:2*mt.val,vide:false,amb:mt};")], 'GARDE'),
    ('M39 C13 l\'exercice a UN bras n\'est plus reconnu (le critere unilateral est retire de la classe)',
     [(LO, "  try{ if(estUnilateral(cat))return 'un'; }catch(e){}", "")], 'GARDE'),
    ('M40 D-d la question du document touche TOUS les exercices (le squat a la barre est double)',
     [(LO, "if(!lu.mention&&lu.n>0&&!lu.vide&&cls()==='deux')", "if(!lu.mention&&lu.n>0&&!lu.vide&&cls()!==undefined)")], 'GARDE'),
    ('M41 le texte ecrit d\'une mention n\'est plus garde dans la note de l\'exercice',
     [(LO, "    (ex._kgLig||[]).forEach(e=>_kgNoteLig(ex,e));", "")], 'GARDE'),
    ('M42 le regroupement echauffement + travail perd le decalage des series de la proposition (la reponse s\'ecrit sur le mauvais rang)',
     [(LO, "LG.push(Object.assign({},e,{i:e.i+off}))", "LG.push(Object.assign({},e,{i:e.i}))")], 'GARDE'),
    ('M43 une trace transitoire (`_kgLig`) est ENREGISTREE dans le programme',
     [(LO, "        const obj={name:ex.name,note:ex.note||'',sets};", "        const obj={name:ex.name,note:ex.note||'',sets,_kgLig:ex._kgLig};")], 'GARDE'),
    ('M44 C12 le chargement MULTIPLIE par deux une charge deja enregistree (D-166 : aucune conversion en seance)',
     [(LO, "(ppKg?(_kgConnu(ppKg.kg)?ppKg.kg:null):(_kgConnu(s.kg)?s.kg:null))", "(ppKg?(_kgConnu(ppKg.kg)?2*ppKg.kg:null):(_kgConnu(s.kg)?2*s.kg:null))")], 'GARDE'),
    ('M52 D-166 la garde d\'ambiguite « n x m » d\'avant B3 est retiree : « 3 * 10 kg » est lu « 3 kg » (la mention ne reconnait que « 2 x … » ; la lettre « x » et le signe « × » sont de toute facon attrapes par la garde « deux nombres separes par un mot » : seul « * » ne passe que par celle-ci)',
     [(LO, "  if(/\\d\\s*[x×*]\\s*\\d/i.test(s))return {n:null,vide:false};", "  if(false)return {n:null,vide:false};")], 'GARDE'),
    # ══ Decisions de Michel du 05/12, relayees par N°3 — avertissement multi→mono, historique intact, charge ambigue ══
    ('M53 decision du 05/12 (b) la confirmation « Remplacer » de l\'IMPORT n\'avertit plus qu\'un programme de plusieurs jours est remplace par un seul',
     [(LO, AVERT_IMP, "+' '+'Tes séances déjà faites")], 'GARDE'),
    ('M54 decision du 05/12 (b) « Sauvegarder comme programme » sous le meme nom n\'avertit plus (le remplacement part sans question)',
     [(LO, AVERT_SAV, "  const _av='';")], 'GARDE'),
    ('M55 decision du 05/12 l\'avertissement se montre aussi pour plusieurs jours → plusieurs jours (il ne vaut que pour plusieurs → un seul)',
     [(LO, "  if(!(n>1&&nbJoursNouveau===1))return '';", "  if(!(n>1))return '';")], 'GARDE'),
    ('M56 decision du 05/12 (c) « Sauvegarder comme programme » reecrit l\'ancien historique (les seances de X sont rattachees au nouveau programme)',
     [(LO, SAV_ECRIT, "    if(idx>=0){const _o=S.programmes[idx].id;_heriterDeCible(prog,S.programmes[idx]);S.programmes[idx]=prog;S.sessions.forEach(s=>{if(s.progId===_o){s.progId=prog.id;delete s.progDayId;}});")], 'GARDE'),
    ('M57 decision du 05/12 (c) l\'import « Remplacer » reecrit l\'ancien historique (les seances de X perdent leur jour : `progDayId` efface — l\'id de X est GARDE a l\'import, D-c, donc re-rattacher `progId` ne changerait rien)',
     [(LO, IMP_ECRIT, "      {const _o=S.programmes[idx].id;S.sessions.forEach(s=>{if(s.progId===_o)delete s.progDayId;});}\n" + IMP_ECRIT)], 'GARDE'),
    ('M58 decision du 05/12 (b) « Sauvegarder comme programme » ECRIT d\'abord, avertit ensuite (l\'avertissement n\'est plus AVANT toute ecriture)',
     [(LO, "showConfirm('Remplacer ce programme ?',_av+'Il sera remplacé par la séance en cours.',_ecrire,'Remplacer');", "{_ecrire();showConfirm('Remplacer ce programme ?',_av+'Il sera remplacé par la séance en cours.',()=>{},'Remplacer');}")], 'GARDE'),
    ('M59 decision du 05/12 (b) « Annuler » a l\'avertissement ecrit quand meme le remplacement',
     [(LO, "_av+'Il sera remplacé par la séance en cours.',_ecrire,'Remplacer');", "_av+'Il sera remplacé par la séance en cours.',_ecrire,'Remplacer','Annuler',_ecrire);")], 'GARDE'),
    ('M63 relecture de N°3 (R25) l\'avertissement de l\'IMPORT redit la phrase FAUSSE « il ne reprendra pas leurs charges » (les prescriptions de Y restent et (iii) propose la derniere fois) au lieu de dire ce qui se perd : « le programme n\'aura plus que ce jour »',
     [(LO, "?X+', le document n\\'en a qu\\'un : le programme n\\'aura plus que ce jour. '", "?X+', le document n\\'en a qu\\'un : il ne reprendra pas leurs charges. '")], 'GARDE'),
    ('M60 decision du 05/12 (3) la conversion « par haltere » ne se VOIT plus (« 48 kg (ecrit : 24 kg) » n\'est plus affiche)',
     [(LO, "      if(d._kgHalt==='haltere')h+=`<div class=\"imp-info imp-halt-ment\">", "      if(false)h+=`<div class=\"imp-info imp-halt-ment\">")], 'GARDE'),
    ('M61 decision du 05/12 (3) un bouton de la question du document est PRESELECTIONNE (« au total » choisi d\'avance)',
     [(LO, "<button class=\"${r==='total'?'imp-b-ok':''}\" onclick=\"impHaltDoc('total')\">", "<button class=\"imp-b-ok\" onclick=\"impHaltDoc('total')\">")], 'GARDE'),
    ('M62 decision du 05/12 (3) le texte ecrit d\'une charge sans reponse n\'est plus garde dans la note (« Charge non precisee : … »)',
     [(LO, "else if(e.choix==='vide'||(e.choix==null&&e.init===null))seg=", "else if(e.choix==='vide')seg=")], 'GARDE'),
    ('M64 R15 (reponse a N°3) toucher a cote de la confirmation EXECUTE le remplacement au lieu de le refuser (le fond de la confirmation lance l\'action)',
     [('index.html', '<div class="overlay" id="ov-confirm" data-no-dismiss onclick="if(event.target===this)closeConfirm()">', '<div class="overlay" id="ov-confirm" data-no-dismiss onclick="if(event.target===this)confirmOk()">')], 'GARDE'),
    ('M66 relecture de N°3 (R25) la confirmation de l\'IMPORT redit « Tes seances passees restent dans ton historique. » en plus de sa phrase existante (« Tes seances deja faites, tes records … ne changent pas. »)',
     [(LO, "?X+', le document n\\'en a qu\\'un : le programme n\\'aura plus que ce jour. '", "?X+', le document n\\'en a qu\\'un : le programme n\\'aura plus que ce jour. Tes séances passées restent dans ton historique. '")], 'GARDE'),
    ('M67 relecture de N°3 la proposition « Deux haltères de 24 (48 au total) » est de nouveau MISE EN AVANT (`imp-b-ok`) avant tout choix : l\'app dit ne pas deviner et son aperçu penche',
     [(LO, "${b('deux','Deux haltères de '+_escNote(String(g.val))+' ('+_escNote(String(2*g.val))+' au total)')}", "${b('deux','Deux haltères de '+_escNote(String(g.val))+' ('+_escNote(String(2*g.val))+' au total)',true)}")], 'GARDE'),
    ('M68 relecture de N°3 la note d\'un exercice a UN haltère redit « un seul bras » (faux pour les entrees « jambe » d\'EX_UNI : montee sur box…)',
     [(LO, ":', le poids d\\'un haltère')+')';", ":', un seul bras')+')';")], 'GARDE'),
    # ══ Milo ══
    ('M45 C2b un zero ECRIT par Milo (nouveau format) est lu comme « rien precise » (la derniere fois le remplace)',
     [(LO, KGMILO, "const kg=(s.kg>0)?s.kg:(pp?pp.kg:null);")], 'GARDE'),
    ('M46 C2b la barre « a vide » ecrite par Milo n\'est plus lue',
     [(LO, "        ...(vide?{vide:true,ecrit:true}:{}),", "        ...({}),")], 'GARDE'),
    ('M47 C2b le poids du corps ecrit par Milo n\'est plus lu',
     [(LO, "        ...(pdc!==null&&!(kgN>0)?{pdc,ecrit:true}:{}),", "        ...({}),")], 'GARDE'),
    ('M48 C2b le marqueur de format (`fmt:2`) n\'est plus exige : un 0 de l\'ANCIEN format devient un zero ecrit (la compatibilite saute)',
     [(LO, "const zeroEcrit=!!(sess&&sess.fmt===2)&&kgN===0", "const zeroEcrit=true&&kgN===0")], 'GARDE'),
    ('M49 le marqueur interne `ecrit` fuit dans la serie chargee (donc dans l\'historique)',
     [(LO, "  return {kg,reps,maxi:!!s.maxi,type:s.type||'N',done:false,rm1:0,rest:_secRepos(s.rest),...etat};", "  return {kg,reps,maxi:!!s.maxi,type:s.type||'N',done:false,rm1:0,rest:_secRepos(s.rest),ecrit:!!s.ecrit,...etat};")], 'GARDE'),
    # ══ ft-v1276 — LISIBILITE DE LA PROVENANCE (deux remarques de N°3) ET ANNONCES (regle d'or #11, points 2 a 5) ══
    ('M69 J01 la ligne de provenance retrouve son ancien style (11 px, --t3, opacity .85 : ≈ 2,9:1 en sombre, ≈ 2,6:1 en clair)',
     [('style.css', ".ex-prov{font-size:12px;line-height:1.3;color:var(--t2);margin-top:2px;font-weight:500;}", ".ex-prov{font-size:11px;line-height:1.3;color:var(--t3);margin-top:2px;font-weight:400;opacity:.85;}")], 'GARDE'),
    ('M70 J01 SEULE l\'opacite revient (la couleur --t2 est gardee : l\'opacite seule fait-elle passer sous 4,5:1 ?)',
     [('style.css', ".ex-prov{font-size:12px;line-height:1.3;color:var(--t2);margin-top:2px;font-weight:500;}", ".ex-prov{font-size:12px;line-height:1.3;color:var(--t2);margin-top:2px;font-weight:500;opacity:.6;}")], 'GARDE'),
    ('M71 J02 la ligne de provenance n\'est plus dans la liste « basse vision » (elle reste a sa taille minuscule)',
     [('style.css', "#root.a11y-lv .ex-prov             { font-size: 15px !important; }", "")], 'GARDE'),
    ('M72 J03 le point rouge change d\'identifiant (l\'annonce de l\'ecran Seance n\'existe plus sous son nom)',
     [('constants.js', "{id:'seance-reprise-charges', screen:'log',", "{id:'seance-reprise-charges-x', screen:'seance',")], 'GARDE'),
    ('M73 J04 l\'aide « ? » de Seance ne dit plus « Remplacer » (la ligne « Charges : … » reste)',
     [('screens.js', "<b>Remplacer</b> un programme garde le lien avec ton historique. À l\\'import", "<b>Un programme</b> garde ce qu\\'il a. À l\\'import")], 'GARDE'),
    ('M74 J05 l\'aide detaillee perd le paragraphe « Ce qui reste vide se remplit »',
     [('coach.js', "<b>Ce qui reste vide se remplit.</b>", "<b>Ce qui reste vide.</b>")], 'GARDE'),
    ('M75 J06 la diapo du Guide perd son titre « charges » (la diapo n\'existe plus sous ce nom)',
     [('app.js', "t:'Tes charges reviennent toutes seules'", "t:'Tes séances reviennent'")], 'GARDE'),
    ('M76 J07 l\'aide « ? » reaffirme « rien n\'est copie d\'un autre programme » et « ne copie rien » (la phrase VRAIE avant E21, FAUSSE apres)',
     [('screens.js', "jamais un zéro. <b>Précédent</b> montre la dernière fois pour comparer.", "jamais un zéro — rien n\\'est copié d\\'un autre programme. <b>Précédent</b> montre la dernière fois et ne copie rien.")], 'GARDE'),
    ('M77 J07 le point rouge « seance-historique-ce » reaffirme « jamais une séance plus ancienne » (apres E21, un champ vide se complete justement avec une seance plus ancienne)',
     [('constants.js', "<b>prescription</b> ; ce qui reste <b>vide</b> se complète ensuite avec ton historique, sans jamais écraser une valeur déjà là.", "<b>prescription</b> (jamais une séance plus ancienne).")], 'GARDE'),
    # ══ relecture de N°3 (06/12) : trois phrases de la 1re redaction etaient FAUSSES ; chacune est reintroduite ici ══
    ('M78 J07 le point rouge redit « ce que le programme ecrit passe toujours avant » (FAUX : la derniere seance du jour, plus recente, gagne — D-163, l\'adaptation 80 → 85)',
     [('constants.js', "<b>Rien n\\'est écrit par-dessus</b> une valeur déjà là (celle du programme, de ta dernière séance de ce jour ou ta retouche). Une petite ligne", "Ce que le programme <b>écrit</b> et ce que tu <b>retouches</b> passent toujours avant. Une petite ligne")], 'GARDE'),
    ('M79 J07 l\'aide detaillee redit « ce que le programme ecrit n\'est jamais remplace » (meme defaut, dans « Tes seances »)',
     [('coach.js', "Série par série, la <b>valeur la plus récente gagne</b> :", "Ce que le programme <b>écrit</b> n\\'est jamais remplacé :")], 'GARDE'),
    ('M80 J07 l\'aide « Programmes » redit « (jamais celles d\'un autre programme) » (la phrase retiree partout ailleurs, contredite par le remplissage)',
     [('coach.js', "ce sont les valeurs écrites dans le programme ; ensuite", "ce sont les valeurs écrites dans le programme (jamais celles d\\'un autre programme) ; ensuite")], 'GARDE'),
    ('M81 J08 le point rouge annonce « 24 kg par haltere » → total SANS la reserve « sur un exercice a deux halteres » (faux pour un exercice a un bras)',
     [('constants.js', "À l\\'import, sur un exercice à <b>deux haltères</b>, « <b>24 kg par haltère</b> » s\\'affiche", "À l\\'import, « <b>24 kg par haltère</b> » s\\'affiche")], 'GARDE'),
    ('M82 J08 la diapo du Guide annonce « 24 kg par haltere » → total SANS la reserve',
     [('app.js', "À l\\'import, sur un exercice à <b>deux haltères</b>, « <b>24 kg par haltère</b> » devient le total (48 kg)", "À l\\'import, « <b>24 kg par haltère</b> » devient le total (48 kg)")], 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', BANC], cwd=arbre, capture_output=True, text=True, timeout=1800,
                       env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    rouges = [l.strip()[:150] for l in out.split('\n') if 'ROUGE' in l or 'PLANTAGE' in l]
    if r.returncode not in (0, 1) and not rouges:
        rouges = ['PLANTAGE (code %d)' % r.returncode]
    ok = re.search(r'(\d+) OK / (\d+) rouge', out)
    return rouges, (ok.group(0) if ok else '?')


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_se21_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
    # le banc lit les images du catalogue : on les lie (lecture seule) plutot que de les copier
    for d in ('exercises', 'anatomy', 'muscles'):
        if os.path.isdir(os.path.join(SRC, d)) and not os.path.exists(os.path.join(a, d)):
            os.symlink(os.path.join(SRC, d), os.path.join(a, d))
    return tmp, a


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    seul = os.environ.get('MUT_SEUL')
    if not os.environ.get('MUT_SANS_BASE'):
        tmp0, a0 = cloner()
        rouges, bilan = banc(a0)
        shutil.rmtree(tmp0, ignore_errors=True)
        if rouges:
            print('  !! ARBRE SAIN DEJA ROUGE — controle refuse :', rouges[:3]); return 1
        print('  arbre sain : 0 rouge (%s) — point de depart valide\n' % bilan)
    conformes = total = 0
    for nom, remplacements, attendu in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        if seul and not nom.startswith(seul):
            continue
        total += 1
        tmp, arbre = cloner()
        srcs = {f: open(os.path.join(arbre, f), encoding='utf-8').read() for f in FICHIERS if os.path.exists(os.path.join(arbre, f))}
        invalide = []
        for f, av, ap in remplacements:
            if srcs[f].count(av) != 1:
                invalide.append('%s:%s (x%d)' % (f, av[:60], srcs[f].count(av)))
            else:
                srcs[f] = srcs[f].replace(av, ap, 1)
        if invalide:
            print('  INVALIDE  %s (ancre absente ou multiple : %s)' % (nom, invalide)); shutil.rmtree(tmp, ignore_errors=True); continue
        for f in srcs:
            open(os.path.join(arbre, f), 'w', encoding='utf-8').write(srcs[f])
        rouges, bilan = banc(arbre)
        obtenu = 'GARDE' if rouges else 'OK'
        ok = obtenu == attendu; conformes += ok
        print('  %s  %-110s %-6s %2d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0][:90] if rouges else ''))
        if os.environ.get('MUT_DETAIL'):
            for r in rouges:
                print('        ' + r)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
