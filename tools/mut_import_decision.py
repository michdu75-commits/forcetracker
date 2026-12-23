#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTRÔLE NÉGATIF — B-IMPD (fenêtre de décision des exercices non reconnus, Claude N°1, 20/12/2026) : les témoins savent-ils ROUGIR ?

⛔ Chaque mutation est appliquée à un ARBRE COPIE jetable, jamais au dépôt (BUGS.md §60). Elle casse UNE règle de la fenêtre (porte, décisions, muscles jamais devinés,
atomicité, « À compléter », fermeture R15…) ; `tools/banc_import_decision.js` doit alors rougir AU MOINS UNE fois. Une mutation qui laisse le banc vert = un témoin qui ne protège rien (R35).
Point de départ : 0 rouge sur l'arbre SAIN, mesuré d'abord.
Usage : python3 tools/mut_import_decision.py   (MUT_SEUL=X04 : une mutation · MUT_DETAIL=1 : tous les rouges)
A lancer sous le garde réseau : tools/sous_garde.sh python3 tools/mut_import_decision.py
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LO, SC = 'log.js', 'screens.js'

# (identifiant, fichier, ancien, nouveau, ce que la mutation casse)
M = [
 ('X01', LO, "  if(L.every(it=>_impDec[it.cle])){ _impAppliquerDecisions(); return false; }", "  if(true){ _impAppliquerDecisions(); return false; }",
  "PORTE : la fenêtre ne s'ouvre jamais (les inconnus passent sans décision)"),
 ('X02', LO, "  if(L.every(it=>_impDec[it.cle])){ _impAppliquerDecisions(); return false; }", "  if(L.some(it=>_impDec[it.cle])){ _impAppliquerDecisions(); return false; }",
  "PORTE : UNE décision suffit à laisser passer (décisions partielles acceptées)"),
 ('X03', LO, "  const L=_impInconnusProg();\n  if(!L.length)return false;", "  const L=_impInconnusProg();\n  if(!L.length)return false;\n  if(_impMode==='replace')return false;",
  "PORTE : le mode « Remplacer » n'a plus de fenêtre"),
 ('X04', LO, "  if(L.every(it=>_impDec[it.cle])){ _impAppliquerDecisions(); return false; }", "  if(L.every(it=>_impDec[it.cle])){ return false; }",
  "« Rattacher » n'est jamais appliqué : les lignes gardent leur nom inconnu (et une fiche est créée)"),
 ('X05', LO, "function _impFenMuscles(it){ const m=it.sug&&typeof exMuscles==='function'?exMuscles(it.sug):null; return m?{p:[...(m.p||[])],s:[...(m.s||[])]}:null; }",
  "function _impFenMuscles(it){ const m=it.sug&&typeof exMuscles==='function'?exMuscles(it.sug):{p:['pec'],s:[]}; return m?{p:[...(m.p||[])],s:[...(m.s||[])]}:null; }",
  "R29 : sans candidat, des muscles sont DEVINÉS et proposés"),
 ('X06', LO, "const fiche={n,g:'Autres',custom:true}; if(m)fiche.muscles={p:[...m.p],s:[...m.s]};", "const fiche={n,g:'Autres',custom:true}; if(false)fiche.muscles={p:[...m.p],s:[...m.s]};",
  "les muscles cochés ne sont jamais enregistrés dans la fiche"),
 ('X07', LO, "const m=muscles&&muscles[_cleNom(n)];", "const m=(muscles&&muscles[_cleNom(n)])||{p:['pec'],s:[]};",
  "R29 : une fiche créée « sans muscles » reçoit des muscles devinés"),
 ('X08', LO, "if(d&&d.m==='crea'&&(d.p.length||d.s.length))_musc[it.cle]", "if(d&&d.m==='crea')_musc[it.cle]",
  "une fiche « avec muscles » mais 0 muscle coché reçoit un `muscles` vide au lieu de rester sans muscles"),
 ('X09', LO, "_reportCustomEx(n,'Autres',m?fiche.muscles:null,'import');", "_reportCustomEx(n,'Autres',null,'import');",
  "le signalement « Exercices manquants » ne reçoit plus les muscles enregistrés"),
 ('X10', LO, "function impFenFermer(){ const ov=document.getElementById('ov-imp-inconnus'); if(ov)ov.classList.remove('open'); }",
  "function impFenFermer(){ const ov=document.getElementById('ov-imp-inconnus'); if(ov)ov.classList.remove('open'); _creerPersosImport(_impFenListe.map(i=>i.n),false); }",
  "ATOMICITÉ : fermer / revenir à l'aperçu CRÉE les fiches"),
 ('X11', LO, "_impPhotos=[];_impExtracted=null;_impMode='new';_impDec={};_impFenListe=[];", "_impPhotos=[];_impExtracted=null;_impMode='new';_impFenListe=[];",
  "une nouvelle analyse garde les décisions de la précédente"),
 ('X12', LO, "  impRecommencer(true);                                  // ft-v1178 : scan consommé → on le vide\n  closeImportProg();\n  toast('\"'+name+'\" importé ! 💪','success');",
  "  closeImportProg();\n  toast('\"'+name+'\" importé ! 💪','success');",
  "DOUBLE VALIDATION : le scan n'est plus consommé, un second import crée un second programme"),
 ('X13', LO, "    const cle=_cleNom(ex.name);                      // ft-v1172", "    const cle=ex.name;                      // ft-v1172",
  "trois graphies d'un même inconnu = trois cartes"),
 ('X14', LO, "    try{ if(typeof _estCreneauCardio==='function'&&_estCreneauCardio(_impSondeCardio(ex)))return; }catch(e){}\n    const cle=", "    const cle=",
  "D-167 : une ligne de cardio devient une carte (et une fiche perso)"),
 ('X15', LO, "  if(m&&((m.p&&m.p.length)||(m.s&&m.s.length)))return false;\n  return _nomMuet(e.n);", "  return _nomMuet(e.n);",
  "« À compléter » : une fiche complétée (muscles écrits) garde son badge"),
 ('X16', LO, "    const f=_exDedup(all.filter(_exACompleter));", "    const f=_exDedup(all);",
  "le filtre « À compléter » liste TOUT le catalogue"),
 ('X17', SC, "  'ov-imp-inconnus':'impFenFermer',", "",
  "R15 : la fenêtre n'est plus fermable par Échap / retour / glissement"),
 ('X18', LO, "  if(_exGrp==='todo'){", "  if(false&&_exGrp==='todo'){",
  "le filtre « À compléter » ne s'affiche plus"),
 ('X19', LO, "  if(_cexMusclesP.length||_cexMusclesS.length)return false;   // elle a coché : rien à signaler\n  return _nomMuet(name);", "  return _nomMuet(name);",
  "formulaire manuel : un exercice aux muscles déjà cochés est signalé « muet »"),
 ('X20', LO, "    return Object.keys(sc).length===0;\n  }catch(e){return false;}", "    return false;\n  }catch(e){return false;}",
  "plus aucun nom n'est jamais « muet » : ni badge, ni avertissement du formulaire"),
 ('X21', LO, "`<button class=\"btn btn-bg2\" disabled style=\"width:100%;opacity:.7;\">Encore", "`<button class=\"btn btn-bg2\" style=\"width:100%;opacity:.7;\">Encore",
  "le bouton d'import n'est plus bloqué tant qu'il reste des exercices à décider"),
 ('X22', LO, "const tete=`<div class=\"imp-fen-nm\">${_escNote(it.n)}</div>", "const tete=`<div class=\"imp-fen-nm\">${it.n}</div>",
  "le nom d'un exercice n'est plus échappé dans la fenêtre (injection HTML)"),
 ('X23', LO, "    if(it&&name){ _impDec[it.cle]={m:'rat',t:name}; _renderImpFen(); toast('Rattaché à « '+name+' »','success'); }\n    return;", "    return;",
  "« Rattacher » via le sélecteur n'enregistre aucune décision"),
 ('X24', LO, "function impFenInconnu(i){ const it=_impFenListe[i]; if(it){ _impDec[it.cle]={m:'inconnu'}; _renderImpFen(); } }", "function impFenInconnu(i){ const it=_impFenListe[i]; if(it){ _impDec[it.cle]={m:'crea',p:['pec'],s:[],sug:false,edit:true}; _renderImpFen(); } }",
  "R29 : « je ne connais pas les muscles » enregistre des muscles inventés"),
 ('X25', LO, "function impFenCrea(i){ const it=_impFenListe[i]; if(!it)return; const m=_impFenMuscles(it); _impDec[it.cle]={m:'crea',p:m?m.p:[],s:m?m.s:[],sug:!!m,edit:false}; _renderImpFen(); }",
  "function impFenCrea(i){ const it=_impFenListe[i]; if(!it)return; const m=_impFenMuscles(it); _impDec[it.cle]={m:'crea',p:m?m.p:[],s:m?m.s:[],sug:!!m,edit:false}; _impDec[it.cle].p=_impDec[it.cle].p.slice(0,0); _renderImpFen(); }",
  "les muscles proposés d'après le candidat sont perdus avant l'enregistrement"),
 ('X26', LO, "  if(t.fen!==undefined){", "  if(false&&t.fen!==undefined){",
  "le sélecteur « Rattacher » de la fenêtre renomme directement une ligne du document au lieu de noter une décision"),
 ('X29', LO, "+(decide?` : à l'import, tu choisis", "+(false?` : à l'import, tu choisis",
  "BANDEAU : le paramètre `decide` est ignoré (le programme promet de nouveau « seront créés »)"),
 ('X30', LO, "_vmNouveauBandeau(_nbNeuf,true)+", "_vmNouveauBandeau(_nbNeuf)+",
  "BANDEAU : l'aperçu de programme n'appelle plus le bandeau « tu choisis »"),
 ('X31', LO, "el.innerHTML=_vmNouveauBandeau(_nbNeufH)+", "el.innerHTML=_vmNouveauBandeau(_nbNeufH,true)+",
  "BANDEAU : l'aperçu d'historique annonce un choix qui n'existe pas (l'historique crée sans demander)"),
 # ── Trous relevés par la contre-lecture de N°3 (M1–M7, 20/12/2026) ──
 ('X32', LO, "(_exACompleter(e)?`<span class=\"a-completer-badge\"", "(false?`<span class=\"a-completer-badge\"",
  "M1 : plus aucun badge « À compléter » sur les lignes du sélecteur"),
 ('X33', LO, "  }).join('')+(_nTodo?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo'", "  }).join('')+(true?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo'",
  "M2 : la tuile « À compléter » s'affiche même à N=0"),
 ('X34', LO, "  }).join('')+(_nTodo?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo'", "  }).join('')+(false?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo'",
  "M3 : la tuile « À compléter » disparaît de la vue par défaut"),
 ('X35', LO, "      e._vmFrom=e.name; e.name=d.t; delete e._vmSuggest; delete e._vmConf;\n    }));", "      e.name=d.t; delete e._vmSuggest; delete e._vmConf;\n    }));",
  "M4 : « Rattacher » appliqué ne pose plus `_vmFrom` (le nom écrit est perdu, « annuler » impossible)"),
 ('X36', LO, "  _creerPersosImport(toCreate,false);                    // T2", "  _creerPersosImport(toCreate,false,Object.fromEntries(toCreate.map(n=>[_cleNom(n),{p:['pec'],s:[]}])));                    // T2",
  "M5 : l'import d'HISTORIQUE crée ses fiches AVEC des muscles (comportement historique à préserver : sans muscles)"),
 ('X37', LO, "  if(!inP&&!inS)d.p.push(k); else if(inP)d.s.push(k);", "  if(!inP&&!inS)d.p.push(k); else if(inP)d.s.push(k); else d.p.push(k);",
  "M6 : le cycle des pastilles ne revient plus à « retiré » (secondaire → principal)"),
 ('X38', LO, "  d.p=d.p.filter(x=>x!==k); d.s=d.s.filter(x=>x!==k);\n  if(!inP&&!inS)", "  d.s=d.s.filter(x=>x!==k);\n  if(!inP&&!inS)",
  "M6 : un muscle principal passe en secondaire SANS quitter la liste des principaux (dans les deux listes)"),
 ('X39', LO, ["  list.innerHTML=EX_GROUPS.map((grp,i)=>{\n    return `<div class=\"ex-grp-tile\" onclick=\"_exGrp=${i};filterEx();\">", "  }).join('')+(_nTodo?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo';filterEx();\">\n      <span class=\"ex-grp-icon\">🏷️</span>\n      <div class=\"ex-grp-info\"><div class=\"ex-grp-label\">À compléter (${_nTodo})</div></div>\n      <span class=\"ex-grp-arrow\">›</span>\n    </div>`:'');"],
  ["  list.innerHTML=(_nTodo?`<div class=\"ex-grp-tile\" onclick=\"_exGrp='todo';filterEx();\"><span class=\"ex-grp-icon\">🏷️</span><div class=\"ex-grp-info\"><div class=\"ex-grp-label\">À compléter (${_nTodo})</div></div><span class=\"ex-grp-arrow\">›</span></div>`:'')+EX_GROUPS.map((grp,i)=>{\n    return `<div class=\"ex-grp-tile\" onclick=\"_exGrp=${i};filterEx();\">", "  }).join('');"],
  "M7 : la tuile « À compléter » passe AVANT les tuiles de groupe (décale les indices des vignettes)"),
 # ── Texte « À décider avant l'import » (GO Michel 20/12/2026, diff de N°3 accordé D-193 par N°2) : DEUX SENS, programme / historique ──
 ('X40', LO, "(decide?`<b>À décider avant l'import</b>`:`il sera <b>créé</b> (sans photo ni historique)`)", "(false?`<b>À décider avant l'import</b>`:`il sera <b>créé</b> (sans photo ni historique)`)",
  "TEXTE : `decide` ignoré dans la ligne par exercice (le programme redit « il sera créé » alors que la fenêtre promet un choix)"),
 ('X41', LO, "+_vmNouveauRow('histRattacher('+i+','+ei+')');", "+_vmNouveauRow('histRattacher('+i+','+ei+')',true);",
  "TEXTE : l'aperçu d'HISTORIQUE annonce « À décider avant l'import » alors qu'il crée sans demander"),
 ('X42', LO, "${_neuf(ex)?_vmNouveauRow('impRattacher('+di+','+ei+')',true):''}", "${_neuf(ex)?_vmNouveauRow('impRattacher('+di+','+ei+')'):''}",
  "TEXTE : l'appel de l'aperçu de PROGRAMME ne passe plus `decide` (il redit « il sera créé »)"),
 ('X43', LO, "return {k:'new',lib:'À décider avant l\\'import'};", "return {k:'new',lib:'Sera créé · exercice perso'};",
  "TEXTE : le statut d'un inconnu retombe sur l'ancien libellé « Sera créé · exercice perso »"),
 ('X28', LO, "  const L=_impInconnusProg();\n  if(!L.length)return false;", "  const L=_impInconnusProg();\n  if(!L.length)return false;\n  L.forEach(it=>{ if(it.sug&&!_impDec[it.cle])_impDec[it.cle]={m:'rat',t:it.sug}; });",
  "W3 : la suggestion « confirm » du catalogue est appliquée SEULE (pré-décision silencieuse)"),
  ('X44', LO, "function impFenSug(i){ const it=_impFenListe[i]; if(it&&it.sug){", "function impFenSug(i){ const it=_impFenListe[i]; if(false){", 'le bouton « rattacher en un geste » ne fait rien (IMPD-D05b)'),
]


# Mutants ÉQUIVALENTS PROUVÉS (le comportement observable est identique : survivre est la bonne réponse). Mesuré le 20/12/2026 (sonde hors dépôt) :
# `_nomMuet(nom)` passe par `_mscScores`, qui lit AUSSI les muscles écrits de la fiche perso → après complétion `_nomMuet` renvoie déjà false ;
# la ligne `if(m&&…)return false;` de `_exACompleter` est donc redondante (ceinture et bretelles). Si `_nomMuet` cessait de lire la fiche, X15 deviendrait détectable (D22c).
EQUIVALENTS = {'X15'}


def banc(arbre):
    r = subprocess.run(['node', os.path.join('tools', 'banc_import_decision.js')], cwd=arbre, capture_output=True, text=True, timeout=300)
    return r.returncode, r.stdout + r.stderr


def main():
    seul = os.environ.get('MUT_SEUL')
    detail = os.environ.get('MUT_DETAIL')
    tmp = tempfile.mkdtemp(prefix='mutimpd_')
    arbre = os.path.join(tmp, 'a')
    try:
        shutil.copytree(SRC, arbre, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
        code, sortie = banc(arbre)
        if code != 0:
            print('⛔ le banc n\'est PAS vert sur l\'arbre sain : contrôle négatif impossible')
            print(sortie[-900:]); sys.exit(2)
        print('✅ arbre sain : banc vert (%s)' % sortie.strip().splitlines()[-1])
        sains = {}
        for f in (LO, SC):
            with open(os.path.join(arbre, f), encoding='utf8') as h: sains[f] = h.read()
        mal = 0; jouees = 0
        for ident, fichier, ancien, nouveau, quoi in M:
            if seul and seul != ident: continue
            jouees += 1
            paires = list(zip(ancien, nouveau)) if isinstance(ancien, list) else [(ancien, nouveau)]
            faux = [(a0, sains[fichier].count(a0)) for a0, _ in paires if sains[fichier].count(a0) != 1]
            if faux:
                print('⛔ %s : ancre trouvée %d fois (attendu 1) — %s' % (ident, faux[0][1], quoi)); mal += 1; continue
            chemin = os.path.join(arbre, fichier)
            texte = sains[fichier]
            for a0, n0 in paires: texte = texte.replace(a0, n0)
            with open(chemin, 'w', encoding='utf8') as h: h.write(texte)
            code, sortie = banc(arbre)
            rouges = [l for l in sortie.splitlines() if 'ROUGE' in l]
            if code == 0 and ident in EQUIVALENTS:
                print('⚪ %s ÉQUIVALENT prouvé (survit à raison : comportement identique) — %s' % (ident, quoi))
            elif code == 0:
                print('❌ %s SURVIT (aucun témoin ne rougit) — %s' % (ident, quoi)); mal += 1
            else:
                ids = ', '.join(sorted(set(l.split('ROUGE ')[1].split(' ')[0] for l in rouges)))
                print('✅ %s détecté (%d rouge(s) : %s) — %s' % (ident, len(rouges), ids if detail else ids[:90], quoi))
            with open(chemin, 'w', encoding='utf8') as h: h.write(sains[fichier])
        print('\n──── %d mutation(s) jouée(s), %d non conforme(s) ────' % (jouees, mal))
        sys.exit(1 if mal else 0)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
