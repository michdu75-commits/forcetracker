#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — P1 : les zeros herites se lisent « charge inconnue » a la reprise (Claude N°2, 21/12/2026).

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire une protection qu'il ajoute) ; le banc `tools/banc_seance_p1.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Usage : python3 tools/mut_seance_p1.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M01 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_p1.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_p1.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

DATE = "const c=_creationProg(p); if(!(c>0&&c<D164_PUBLIE_LE))return false;"
PRESC = "if(!p||p.prescritLe)return false;"
CORPS = "if(eq==='corps'||eq==='cardio')return false;"
PDCEX = "return !(e.sets||[]).some(x=>x&&_pdcDe(x)!==null);"
EDPA = "if(pa[i]||(s0.ed&&s0.ed.kg>0))return false;"
VIDE = "||s0.vide||so.vide||so.type==='D'||"
ACCEPT = "(herite.has(i)?(srcSansPdc&&x.p.kg>0):_kgConnu(x.p.kg))"
NULLIF = "herite.add(i); so.kg=null; }"
KGCONNU = "function _kgConnu(kg){ return kg!==null&&kg!==undefined&&kg!==''&&!(typeof kg==='number'&&!isFinite(kg)); }"
CONST = "const D164_PUBLIE_LE=1795519120000;"
UNSEUL = "if(_exerciceDansUnSeulJour(ctx.prog,e)&&"

MUT = [
    # ══ la règle et ses bornes ══
    ('M01 la date n\'est plus exigee : un programme CREE APRES D-164 voit son 0 requalifie (D-164 ecrase)',
     [(LO, DATE, "const c=_creationProg(p); if(!(c>0))return false;")], 'GARDE'),
    ('M02 la frontiere devient « <= » : un programme cree a la milliseconde exacte de la mise en ligne est requalifie',
     [(LO, DATE, "const c=_creationProg(p); if(!(c>0&&c<=D164_PUBLIE_LE))return false;")], 'GARDE'),
    ('M03 `prescritLe` n\'exclut plus : un programme REMPLACE / reimporte depuis D-164 est requalifie',
     [(LO, PRESC, "if(!p)return false;")], 'GARDE'),
    ('M04 l\'abstention « creation inconnue » est retiree : un identifiant sans date (pose au premier chargement) requalifie les 0',
     [(LO, DATE, "const c=_creationProg(p); if(!(c<D164_PUBLIE_LE))return false;")], 'GARDE'),
    ('M05 la constante est decalee d\'une milliseconde : la frontiere et la valeur ecrite ne sont plus celles du run Pages n°1370',
     [(LO, CONST, "const D164_PUBLIE_LE=1795519120001;")], 'GARDE'),
    # ══ les protections ══
    ('M06 la garde « poids du corps / cardio » est retiree : une charge est reprise pour des Pompes',
     [(LO, CORPS, "")], 'GARDE'),
    ('M07 la garde « UNE serie PDC dans l\'exercice » est retiree : une charge est melee a un lest',
     [(LO, PDCEX, "return true;")], 'GARDE'),
    ('M08 la retouche volontaire (`ed.kg`) ne protege plus : la serie retouchee est lue inconnue',
     [(LO, EDPA, "if(pa[i])return false;")], 'GARDE'),
    ('M09 « a vide » ne protege plus : une charge « barre a vide » est lue inconnue puis remplacee',
     [(LO, VIDE, "||so.type==='D'||")], 'GARDE'),
    ('M10 la source portant un PDC n\'est plus refusee : une charge reprise est melee a un lest',
     [(LO, ACCEPT, "(herite.has(i)?(x.p.kg>0):_kgConnu(x.p.kg))")], 'GARDE'),
    ('M11 une source a 0 est ACCEPTEE : un 0 est « repris » comme charge (jamais inconnue)',
     [(LO, ACCEPT, "(herite.has(i)?(srcSansPdc&&_kgConnu(x.p.kg)):_kgConnu(x.p.kg))")], 'GARDE'),
    ('M12 D4 : l\'etape 1 ne protege plus (`pa[i]`) : un 0 de la derniere seance du jour (✓ sans saisie) est requalifie',
     [(LO, EDPA, "if(s0.ed&&s0.ed.kg>0)return false;")], 'GARDE'),
    ('M13 la garde est celle de la v1 « equipement a charge uniquement » : « Marteau » (classe « autre » par son nom) n\'est plus rempli',
     [(LO, CORPS, "if(eq==='corps'||eq==='cardio'||eq==='autre')return false;")], 'GARDE'),
    ('M14 la garde lourd / leger de l\'etape 2 est retiree : la derniere fois d\'un exercice present dans DEUX jours est reprise',
     [(LO, UNSEUL, "if(true&&")], 'GARDE'),
    # ══ ce qui ne doit rien ecrire ══
    ('M15 la serie chargee n\'est plus lue « inconnue » (le 0 reste 0 dans la seance) : l\'historique n\'est plus complete',
     [(LO, NULLIF, "herite.add(i); }")], 'GARDE'),
    ('M16 la requalification ECRIT dans le programme (le 0 est remplace par null dans S.programmes) : l\'ancien reste, donc le programme est modifie',
     [(LO, NULLIF, "herite.add(i); so.kg=null; e.sets[i].kg=null; }")], 'GARDE'),
    ('M17 `_kgConnu` lit 0 comme inconnu PARTOUT (Milo, tonnage, records, editeur) : l\'asymetrie assumee est cassee',
     [(LO, KGCONNU, "function _kgConnu(kg){ return kg!==null&&kg!==undefined&&kg!==''&&kg!==0&&!(typeof kg==='number'&&!isFinite(kg)); }")], 'GARDE'),
    # ══ ajout du 21/12/2026 (réserve T-R1 de N°3, GO de Michel) : la garde « palier de dropset » de `_kgSansInfo` ══
    ('M18 la garde « palier de dropset » est retiree de `_kgSansInfo` : le palier `type D` a 0 d\'un ancien programme est lu inconnu (null) au lieu de garder son 0',
     [(LO, VIDE, "||s0.vide||so.vide||")], 'GARDE'),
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
    tmp = tempfile.mkdtemp(prefix='mut_sep1_')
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
