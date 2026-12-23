#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTRÔLE NÉGATIF — IMPORTS-FIABILITE (Claude N°1, 20/12/2026) : les témoins B-IMPFIAB savent-ils ROUGIR ?

⛔ Chaque mutation est appliquée à un ARBRE COPIE jetable, jamais au dépôt (BUGS.md §60). Elle REMET un défaut que le correctif supprime (ou retire une protection
qu'il pose) ; `tools/banc_import_fiabilite.js` doit alors rougir AU MOINS UNE fois. Une mutation qui laisse le banc vert = un témoin qui ne protège rien.
Point de départ : 0 rouge sur l'arbre SAIN (le correctif de log.js appliqué), mesuré d'abord. Sur la base ft-v1279 (sans le correctif) le banc est rouge : c'est voulu.
Usage : python3 tools/mut_import_fiabilite.py   (MUT_SEUL=M04 : une mutation · MUT_DETAIL=1 : tous les rouges)
A lancer sous le garde réseau : tools/sous_garde.sh python3 tools/mut_import_fiabilite.py
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LO = 'log.js'

# (identifiant, ancien, nouveau, ce que la mutation casse)
# ↪️ 20/12/2026 (candidat commun) : M02/M03/M07/M19 RE-ANCRÉS — la fenêtre de décision (N°3) a ajouté l'argument `_musc` aux deux appels de création, un
#    paramètre `muscles` au créateur unique, et sorti la liste des noms inconnus (donc son dédoublonnage `_cleNom`) vers `_impInconnusProg`. Même intention, ancre déplacée.
M = [
 ('M01', "  const prog={id:'p'+Date.now(),name,prescrit:true,", "  _creerPersosImport(toCreate,true);\n  const prog={id:'p'+Date.now(),name,prescrit:true,",
  "T1 : la création passe AVANT la construction du programme et la sortie « liste changée »"),
 ('M02', "  _creerPersosImport(toCreate,true,_musc);               // T1 : juste avant l'écriture\n", "",
  "T1 : un NOUVEAU programme ne crée plus ses fiches"),
 ('M03', "      _creerPersosImport(toCreate,true,_musc);   // T1 : après TOUTES les sorties possibles, juste avant l'écriture\n", "",
  "T1 : un REMPLACEMENT ne crée plus ses fiches"),
 ('M04', '  _creerPersosImport(toCreate,false);                    // T2 : après toutes',
  "  sessions.forEach(s=>(Array.isArray(s.exercises)?s.exercises:[]).forEach(ex=>{ if(_exerciceInconnu(ex&&ex.name,connusH)&&!toCreate.find(n=>_cleNom(n)===_cleNom(ex.name)))toCreate.push(ex.name); }));\n  _creerPersosImport(toCreate,false);                    // T2 : après toutes",
  "T2 : les fiches se créent pour TOUTES les séances du document, retenues ou non"),
 ('M05', "  _creerPersosImport(toCreate,false);                    // T2 : après toutes les sorties, AVANT les faits du registre (ils rangent les exercices par groupe via S.customExercises) ; l'annonce de fin, plus bas, reste la seule\n", "",
  "T2 : l'import d'historique ne crée plus ses fiches"),
 ('M06', "  _creerPersosImport(toCreate,false);                    // T2 : après", "  _creerPersosImport(toCreate,true);                     // T2 : après",
  "T2 : l'historique annonce « créées automatiquement » en plus de son annonce de fin"),
 ('M07', "    _reportCustomEx(n,'Autres',m?fiche.muscles:null,'import');\n", "",
  "la création n'est plus SIGNALÉE au Sheet « Exercices manquants »"),
 ('M08', "  if(annoncer)toast(noms.length+' exercice'", "  if(false)toast(noms.length+' exercice'",
  "le programme n'annonce plus « créé(s) automatiquement »"),
 ('M19', "    let it=out.find(o=>o.cle===cle);\n", "    let it=null;\n",
  "PAS DE DOUBLON : le programme ne dédoublonne plus les noms d'un même document"),
 ('M20', "      if(!toCreate.find(n=>_cleNom(n)===low))toCreate.push(ex.name);\n    });", "      toCreate.push(ex.name);\n    });",
  "PAS DE DOUBLON : l'historique ne dédoublonne plus les noms entre séances"),
 ('M21', "      if(!_exerciceInconnu(ex&&ex.name,connusH))return;\n      const low=_cleNom(ex.name);", "      const low=_cleNom(ex.name);",
  "PAS DE DOUBLON : l'historique ne consulte plus le catalogue (fiche perso et exercices connus recréés)"),
 ('M22', "    if(!_exerciceInconnu(ex.name,connus))return;\n    /* 🏃 ft-v1168", "    /* 🏃 ft-v1168",
  "PAS DE DOUBLON : le programme ne consulte plus le catalogue (fiche perso et exercices connus recréés)"),
 ('M18', "  _creerPersosImport(toCreate,false);                    // T2 : après toutes les sorties, AVANT les faits du registre (ils rangent les exercices par groupe via S.customExercises) ; l'annonce de fin, plus bas, reste la seule\n  try{if(typeof computeRegistreFacts==='function')computeRegistreFacts();}catch(e){}\n", "  try{if(typeof computeRegistreFacts==='function')computeRegistreFacts();}catch(e){}\n  _creerPersosImport(toCreate,false);                    // T2 : après toutes les sorties, AVANT les faits du registre (ils rangent les exercices par groupe via S.customExercises) ; l'annonce de fin, plus bas, reste la seule\n",
  "T2 : la création se fait APRÈS le calcul des faits du registre (les faits ignorent les fiches créées par l'import)"),
]

# PROPOSITION B (T3–T5) — jouées seulement avec MUT_B=1, sur un arbre qui porte `_impRetyperLignesEch` (patch en attente de la décision de Michel) et sous IMPF_PROPOSITION_B=1
MB = [
 ('M09', "    if(base&&base!==ex.name){ ex._nomDoc=ex.name; ex.name=base; }", "    if(base&&base!==ex.name){ ex._nomDoc=ex.name; }",
  "T3/T4 : le marqueur n'est PAS retiré du nom (la fiche reste « X (ECH) »)"),
 ('M10', "    if(base&&base!==ex.name){ ex._nomDoc=ex.name; ex.name=base; }", "    if(base&&base!==ex.name){ ex.name=base; }",
  "le nom écrit n'est plus gardé (`_nomDoc`) : impossible d'annuler"),
 ('M11', "    if(!(Array.isArray(ex.setTypePerSet)&&ex.setTypePerSet.length))ex.setTypePerSet=Array(_seriesImport(ex).n).fill('W');", "",
  "T5 : le TYPE échauffement n'est pas posé"),
 ('M12', "    if(!preuve)return;\n    const base=_nomBlocImport(ex);", "    if(false)return;\n    const base=_nomBlocImport(ex);",
  "T5 : PREUVE IGNORÉE — toute ligne est renommée et retypée (R29 violé)"),
 ('M13', "    if(!(Array.isArray(ex.setTypePerSet)&&ex.setTypePerSet.length))ex.setTypePerSet=", "    if(true)ex.setTypePerSet=",
  "le structuré (`setTypePerSet` fourni) est ÉCRASÉ par la preuve du nom"),
 ('M14', "function _impRetyperLignesEch(){\n  if(!_impExtracted)return;\n  (_impExtracted.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{\n    if(!_blocCompatible(ex))return;",
  "function _impRetyperLignesEch(){\n  if(!_impExtracted)return;\n  (_impExtracted.days||[]).forEach(day=>(day.exercises||[]).forEach(ex=>{",
  "un SUPERSET / dropset est touché par le retypage"),
 ('M15', "    _impRetyperLignesEch();      // IMPORTS-FIABILITE", "    // _impRetyperLignesEch();      // IMPORTS-FIABILITE",
  "T3–T5 : l'étape n'est jamais appelée"),
 ('M16', "||_echNomQueue(ex.name)!==null||_noteEch(ex.note);\n    if(!preuve)return;", "||_echNomQueue(ex.name)!==null;\n    if(!preuve)return;",
  "T5 : la preuve par la NOTE n'est plus lue"),
 ('M17', "||_nomSansEch(ex.name)!==null||_echNomTete(ex.name)!==null||_echNomQueue(ex.name)!==null||_noteEch(ex.note);\n    if(!preuve)return;",
  "||_echNomTete(ex.name)!==null||_echNomQueue(ex.name)!==null||_noteEch(ex.note);\n    if(!preuve)return;",
  "T3 : le marqueur « X (ECH) » entre parenthèses n'est plus reconnu"),
]
if os.environ.get('MUT_B'):
    M = MB
    os.environ['IMPF_PROPOSITION_B'] = '1'


def banc(arbre):
    r = subprocess.run(['node', os.path.join('tools', 'banc_import_fiabilite.js')], cwd=arbre, capture_output=True, text=True, timeout=300)
    return r.returncode, r.stdout + r.stderr


def main():
    seul = os.environ.get('MUT_SEUL')
    detail = os.environ.get('MUT_DETAIL')
    tmp = tempfile.mkdtemp(prefix='mutimpf_')
    arbre = os.path.join(tmp, 'a')
    try:
        shutil.copytree(SRC, arbre, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
        code, sortie = banc(arbre)
        if code != 0:
            print('⛔ le banc n\'est PAS vert sur l\'arbre sain (correctif appliqué) : contrôle négatif impossible')
            print(sortie[-900:]); sys.exit(2)
        print('✅ arbre sain : banc vert (%s)' % sortie.strip().splitlines()[-1])
        chemin = os.path.join(arbre, LO)
        with open(chemin, encoding='utf8') as h: sain = h.read()
        mal = 0
        for ident, ancien, nouveau, quoi in M:
            if seul and seul != ident: continue
            n = sain.count(ancien)
            if n != 1:
                print('⛔ %s : ancre trouvée %d fois (attendu 1) — %s' % (ident, n, quoi)); mal += 1; continue
            with open(chemin, 'w', encoding='utf8') as h: h.write(sain.replace(ancien, nouveau))
            code, sortie = banc(arbre)
            rouges = [l for l in sortie.splitlines() if 'ROUGE' in l]
            if code == 0:
                print('❌ %s SURVIT (aucun témoin ne rougit) — %s' % (ident, quoi)); mal += 1
            else:
                ids = ', '.join(sorted(set(l.split('ROUGE ')[1].split(' ')[0] for l in rouges)))
                print('✅ %s détecté (%d rouge(s) : %s) — %s' % (ident, len(rouges), ids if detail else ids[:90], quoi))
            with open(chemin, 'w', encoding='utf8') as h: h.write(sain)
        print('\n──── %d mutation(s) jouée(s), %d non conforme(s) ────' % (len([m for m in M if not seul or seul == m[0]]), mal))
        sys.exit(1 if mal else 0)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
