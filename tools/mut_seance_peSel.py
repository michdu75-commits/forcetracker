#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — A09 / `_peSel` (lot T1, Claude N°2, 21/12/2026) : que protege VRAIMENT le bloc `B-N2V78` (A01-A10) ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Deux sortes de mutants, DITES SEPAREMENT (R35 : un temoin qui ne peut pas rougir ne mesure rien) :
  - GARDE   : le banc `tools/banc_seance_v78.js` doit rougir AU MOINS une fois ;
  - SURVIVANT NON OBSERVABLE : le banc reste vert PARCE QUE le harnais attend la re-selection differee avant de taper
    (`apresFocus`) — ce n'est PAS un mutant « equivalent » : le comportement change sur iPhone. Sa couverture est la
    ligne de recette `SEANCE-A09-IPHONE-01`. Un survivant declare ici est CONNU ; un survivant NON declare = INVALIDE.
Usage : python3 tools/mut_seance_peSel.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M01 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_peSel.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_v78.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

CORPS = "sel(); setTimeout(()=>{ if(document.activeElement===el)sel(); },0);"
SEL1 = "try{ el.select(); }catch(e){} "

MUT = [
    ('M01 `_peSel` ne fait plus rien : la valeur n\'est plus selectionnee au toucher (la frappe s\'AJOUTE : « 609 »)',
     [(LO, CORPS, "")], 'GARDE'),
    ('M02 `select()` retire (le champ « number » n\'a pas `setSelectionRange`) : plus de selection, ni immediate ni differee',
     [(LO, SEL1, "")], 'GARDE'),
    ('M03 le simple toucher ECRIT (valeur modifiee + `change`) : A07 « le toucher n\'ecrit RIEN » doit rougir',
     [(LO, CORPS, "sel(); try{ el.value=el.value+'0'; el.dispatchEvent(new Event('change')); }catch(e){} setTimeout(()=>{ if(document.activeElement===el)sel(); },0);")], 'GARDE'),
    ('M04 la selection immediate est retiree, la differee reste — SURVIVANT NON OBSERVABLE : le banc attend la differee avant de taper (recette iPhone R-A09)',
     [(LO, CORPS, "setTimeout(()=>{ if(document.activeElement===el)sel(); },0);")], 'OK'),
    ('M05 la re-selection differee est retiree, l\'immediate reste — SURVIVANT NON OBSERVABLE : Chromium ne replace pas le curseur a la levee du doigt (recette iPhone R-A09)',
     [(LO, CORPS, "sel();")], 'OK'),
    ('M06 la re-selection differee ne verifie plus le focus : un champ quitte entre-temps est re-selectionne — SURVIVANT NON OBSERVABLE (aucun temoin ne quitte le champ dans le tour)',
     [(LO, CORPS, "sel(); setTimeout(()=>{ sel(); },0);")], 'OK'),
    ('M07 la re-selection differee VIDE le champ avant la frappe — SURVIVANT NON OBSERVABLE : le banc tape APRES la differee, donc « 9 » entre dans un champ vide comme dans un champ selectionne (angle mort du harnais, le meme que M05 ; recette iPhone R-A09)',
     [(LO, CORPS, "sel(); setTimeout(()=>{ if(document.activeElement===el){ sel(); el.value=''; } },0);")], 'OK'),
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
    tmp = tempfile.mkdtemp(prefix='mut_sev78_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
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
        print('  %s  %-150s %-6s %2d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0][:90] if rouges else ''))
        if os.environ.get('MUT_DETAIL'):
            for r in rouges:
                print('        ' + r)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes (attendu « OK » = survivant NON OBSERVABLE declare, pas un mutant equivalent)' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
