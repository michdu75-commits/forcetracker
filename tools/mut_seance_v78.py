#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — FT-V1278 (Claude N°2, 17/12/2026 : A selection au focus · B1 fleches haut/bas · B2 « Remplacer » dans l'editeur · B3 fermeture de la bibliotheque · B4 « prescrit par Milo ») : les temoins B-N2V78 savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire une protection qu'il ajoute) ; le banc `tools/banc_seance_v78.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Numerotation : M123 et suivantes (M01 a M122 appartiennent a `tools/mut_seance_e21.py` et `tools/mut_seance_rec.py`, jamais reattribuees).
⚠️ LIMITES ECRITES (mutations NON ecrites, parce qu'equivalentes ou non atteignables par un scenario de l'application) :
  · la remise a zero de `_exPremierAjoute` a l'ouverture ET a la fermeture du selecteur : le repere est repris a chaque 1er ajout (`_exAjoutes===0`), les deux remises sont des ceintures ;
  · la porte de nature de `_realignerCharges` (une charge « prescrit par Milo » n'est jamais reecrite) : l'alignement d'avant ne reproduit jamais la valeur ecrite par Milo (50 ≠ 14), le garde « valeur identique a la reference » la protege deja — meme limite que M87 (`mut_seance_rec.py`).
Usage : python3 tools/mut_seance_v78.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M123 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_v78.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_v78.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

MUT = [
    # ══ A — la valeur se selectionne toute seule au toucher du champ ══
    ('M123 A le champ des REPETITIONS ne se selectionne plus au toucher',
     [(LO, " aria-label=\"Série ${si+1} : répétitions\" onfocus=\"_peSel(this)\" onchange=", " aria-label=\"Série ${si+1} : répétitions\" onchange=")], 'GARDE'),
    ('M124 A le champ du REPOS ne se selectionne plus au toucher',
     [(LO, " aria-label=\"Série ${si+1} : repos en secondes\" onfocus=\"_peSel(this)\" onchange=", " aria-label=\"Série ${si+1} : repos en secondes\" onchange=")], 'GARDE'),
    ('M125 A le champ de CHARGE ne se selectionne plus au toucher',
     [(LO, " aria-label=\"Série ${si+1} : charge en kilos\" onfocus=\"_peSel(this)\" onchange=", " aria-label=\"Série ${si+1} : charge en kilos\" onchange=")], 'GARDE'),
    ('M126 A le geste de selection ne selectionne plus rien (la frappe s\'ajoute a la valeur)',
     [(LO, "function _peSel(el){\n  if(!el)return;", "function _peSel(el){\n  return;")], 'GARDE'),
    ('M127 A le 2e `select()` (apres la levee du doigt) disparait : un vrai toucher perd sa selection',
     [(LO, "  sel(); setTimeout(()=>{ if(document.activeElement===el)sel(); },0);", "  sel();")], 'OK'),   # ⚠️ EQUIVALENTE en Chromium (la souris garde la selection de la mise au point) : ne se verifie que sur iPhone — dite, jamais declaree conforme
    # ══ B1 — reordonner les exercices ══
    ('M128 B1 un exercice libre qui franchit un superset le COUPE (il s\'insere au milieu au lieu de le sauter)',
     [(LO, "    exs.splice(dir>0?b:a,0,ex);", "    exs.splice(ei+dir,0,ex);")], 'GARDE'),
    ('M129 B1 un MEMBRE de superset peut sortir de son superset (le refus disparait)',
     [(LO, "    if(j<a0||j>b0){ toast('Cet exercice est dans un superset", "    if(false){ toast('Cet exercice est dans un superset")], 'GARDE'),
    ('M130 B1 le deplacement refait l\'exercice (copie sans son identite `exId`)',
     [(LO, "    exs.splice(ei,1);\n    exs.splice(dir>0?b:a,0,ex);", "    exs.splice(ei,1);\n    exs.splice(dir>0?b:a,0,Object.assign({},ex,{exId:undefined}));")], 'GARDE'),
    ('M131 B1 le deplacement ECRIT dans la liste des programmes avant « Enregistrer »',
     [(LO, "  _renderProgEdit();\n  return true;\n}\n/* ⇄ FT-V1278 · B2", "  if(_editProgIdx>=0)S.programmes[_editProgIdx]=_editProgData;\n  _renderProgEdit();\n  return true;\n}\n/* ⇄ FT-V1278 · B2")], 'GARDE'),
    ('M132 B1 les bornes ne sont plus controlees (index inexistant, direction invalide)',
     [(LO, "  if(!exs||!Number.isInteger(ei)||ei<0||ei>=exs.length||(dir!==-1&&dir!==1))return false;", "  if(!exs)return false;")], 'GARDE'),
    ('M133 B1 le bouton ↓ de la derniere carte n\'est plus inactif',
     [(LO, "${ei>=dayLen-1?' disabled':''}", "")], 'GARDE'),
    ('M134 B1 le refus d\'un membre de superset ne dit plus rien',
     [(LO, "toast('Cet exercice est dans un superset : défais d\\'abord le superset (⚡) pour le sortir','info'); return false;", "return false;")], 'GARDE'),
    ('M135 B1 les boutons ↑ ↓ passent sous 40 px',
     [(LO, "const _PE_ACT='min-width:40px;min-height:40px;", "const _PE_ACT='min-width:30px;min-height:30px;")], 'GARDE'),
    # ══ B2 — « Remplacer » direct dans l'editeur ══
    ('M136 B2 le nouvel exercice HERITE des charges de l\'ancien (un 60 kg sur un autre mouvement)',
     [(LO, "{kg:null,reps:(s&&s.reps!==undefined)?s.reps:10,", "{kg:(s&&s.kg!==undefined)?s.kg:null,reps:(s&&s.reps!==undefined)?s.reps:10,")], 'GARDE'),
    ('M137 B2 le nouvel exercice HERITE de l\'identite `exId` de l\'ancien (il lirait l\'historique de l\'ancien)',
     [(LO, "  if(ex.group){ nouveau.group=ex.group; nouveau.groupType=ex.groupType||'super'; }\n  _progDayExs(cible.di)", "  nouveau.exId=ex.exId;\n  if(ex.group){ nouveau.group=ex.group; nouveau.groupType=ex.groupType||'super'; }\n  _progDayExs(cible.di)")], 'GARDE'),
    ('M138 B2 le nouvel exercice SORT du superset de l\'ancien',
     [(LO, "  if(ex.group){ nouveau.group=ex.group; nouveau.groupType=ex.groupType||'super'; }\n  _progDayExs(cible.di)", "  _progDayExs(cible.di)")], 'GARDE'),
    ('M139 B2 la methode de l\'ancien passe au nouveau (palier « D » d\'un dropset)',
     [(LO, "type:_typeStructure(s&&s.type)}; if(s&&s.maxi)o.maxi=true;", "type:(s&&s.type)||'N'}; if(s&&s.maxi)o.maxi=true;")], 'GARDE'),
    ('M140 B2 la cible du remplacement n\'est pas videe : elle attend (un 2e choix remplacerait a nouveau, en silence)',
     [(LO, "  const cible=_progRepl; _progRepl=null;\n", "  const cible=_progRepl;\n")], 'GARDE'),
    ('M141 B2 le selecteur reste ouvert apres un remplacement',
     [(LO, "    _replaceExInProgEdit(name);\n    closeExPicker();\n    return;", "    _replaceExInProgEdit(name);\n    return;")], 'GARDE'),
    ('M142 B2 remplacer un exercice par LUI-MEME le reinitialise (charges effacees, identites perdues)',
     [(LO, "  if(ex.name===name){ toast('C\\'est déjà cet exercice','info'); return false; }\n", "")], 'GARDE'),
    ('M143 B2 le nombre de series de l\'ancien n\'est plus reporte (une seule serie neuve)',
     [(LO, "  const modele=(ex.sets&&ex.sets.length)?ex.sets:[{type:'N',reps:10}];", "  const modele=[{type:'N',reps:10}];")], 'GARDE'),
    ('M144 B2 les repetitions et les repos du schema de la place ne sont plus reportes',
     [(LO, "reps:(s&&s.reps!==undefined)?s.reps:10,type:_typeStructure(s&&s.type)}; if(s&&s.maxi)o.maxi=true; if(s&&s.rest!==undefined)o.rest=s.rest;", "reps:10,type:_typeStructure(s&&s.type)}; if(s&&s.maxi)o.maxi=true;")], 'GARDE'),
    ('M145 B2 le bouton « Remplacer » disparait de la carte',
     [(LO, "<button type=\"button\" data-ch=\"ex-replace\"", "<button type=\"button\" hidden data-ch=\"ex-replace-x\"")], 'GARDE'),
    # ══ B3 — la fermeture de la bibliotheque ouvre le PREMIER exercice ajoute ══
    ('M146 B3 le repere du 1er ajout n\'est plus pose',
     [(LO, "  if(_exAjoutes===0)_exPremierAjoute=_expandedEx;", "")], 'GARDE'),
    ('M147 B3 la fermeture n\'ouvre plus le 1er ajoute (retour au dernier)',
     [(LO, "{ _expandedEx=_exPremierAjoute; renderExBlocks(); }", "{ renderExBlocks(); }")], 'GARDE'),
    ('M148 B3 le repere est pose a CHAQUE ajout (c\'est de nouveau le dernier)',
     [(LO, "  if(_exAjoutes===0)_exPremierAjoute=_expandedEx;", "  _exPremierAjoute=_expandedEx;")], 'GARDE'),
    ('M149 B3 le sélecteur du mode « prog » (editeur) est concerne : la fermeture reprend l\'exercice de la séance',
     [(LO, "if(_exPremierAjoute>=0&&S.wkt&&S.wkt.exs&&S.wkt.exs[_exPremierAjoute]&&_expandedEx!==_exPremierAjoute)", "if(S.wkt&&S.wkt.exs&&S.wkt.exs[1]&&_expandedEx!==1)")], 'GARDE'),
    # ══ B4 — « prescrit par Milo » ══
    ('M150 B4 la charge ecrite par Milo n\'est plus notee (la carte ne dit rien)',
     [(LO, "if(m&&m.kg>0&&s.kg===m.kg)_noterProv(s,'kg','milo');", "if(false&&m&&m.kg>0&&s.kg===m.kg)_noterProv(s,'kg','milo');")], 'GARDE'),
    ('M151 B4 un « 0 » ecrit par Milo est note « prescrit par Milo » (une charge inconnue presentee comme une prescription)',
     [(LO, "if(m&&m.kg>0&&s.kg===m.kg)_noterProv(s,'kg','milo');", "if(m&&m.kg>=0&&s.kg===m.kg)_noterProv(s,'kg','milo');")], 'GARDE'),
    ('M152 B4 toutes les series de Milo sont notees, meme celles dont la charge vient de l\'historique',
     [(LO, "if(m&&m.kg>0&&s.kg===m.kg)_noterProv(s,'kg','milo');", "if(m)_noterProv(s,'kg','milo');")], 'GARDE'),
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
    tmp = tempfile.mkdtemp(prefix='mut_v78_')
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
