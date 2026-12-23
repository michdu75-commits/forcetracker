#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — D3 : aucune etiquette de provenance sur un 0 sans marqueur (Claude N°2, 21/12/2026).

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire une protection qu'il ajoute) ; le banc `tools/banc_seance_d3.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Usage : python3 tools/mut_seance_d3.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M01 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_d3.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_d3.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

GARDE = "if(champ==='kg'&&nat!=='retouche'&&set.kg===0&&!set.vide&&_pdcDe(set)===null)return;"

MUT = [
    ('M01 la garde est retiree : un 0 sans marqueur recoit de nouveau « prescrites » / « document du… » / « comme le … »',
     [(LO, GARDE, "")], 'GARDE'),
    ('M02 la retouche volontaire n\'est plus exemptee : un 0 AVEC `ed.kg` perd « ta retouche du … » (une volonte effacee)',
     [(LO, GARDE, "if(champ==='kg'&&set.kg===0&&!set.vide&&_pdcDe(set)===null)return;")], 'GARDE'),
    ('M03 « à vide » n\'est plus exempte : une charge ecrite « barre a vide » perd sa mention',
     [(LO, GARDE, "if(champ==='kg'&&nat!=='retouche'&&set.kg===0&&_pdcDe(set)===null)return;")], 'GARDE'),
    ('M04 le PDC n\'est plus exempte : un PDC / lest / assistance ecrit perd sa mention',
     [(LO, GARDE, "if(champ==='kg'&&nat!=='retouche'&&set.kg===0&&!set.vide)return;")], 'GARDE'),
    ('M05 la garde ne vaut que pour « prescrit » : un 0 de la derniere seance (« comme le … ») ou du document garde son etiquette',
     [(LO, GARDE, "if(champ==='kg'&&nat==='prescrit'&&set.kg===0&&!set.vide&&_pdcDe(set)===null)return;")], 'GARDE'),
    ('M06 la garde est trop large : une VRAIE charge (> 0) perd sa mention « prescrites »',
     [(LO, GARDE, "if(champ==='kg'&&nat!=='retouche'&&set.kg>=0&&!set.vide&&_pdcDe(set)===null)return;")], 'GARDE'),
    ('M07 la garde ne vaut plus pour l\'etape 2 : un 0 repris d\'une seance ancienne redit « seance du …, avant la mise a jour »',
     [(LO, GARDE, "if(champ==='kg'&&nat!=='retouche'&&nat!=='ancien'&&nat!=='derniere'&&set.kg===0&&!set.vide&&_pdcDe(set)===null)return;")], 'GARDE'),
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
    tmp = tempfile.mkdtemp(prefix='mut_sed3_')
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
