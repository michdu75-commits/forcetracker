#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — IMPORT D'UN PLAN ALIMENTAIRE (`finalImportMeal`, blocs B-IPR, 24/12/2026).

[!!] SUR UN ARBRE COPIE, JAMAIS SUR LE DEPOT (BUGS.md §60). Point de depart : 0 rouge sur l'arbre sain.
Chaque mutation retire UNE garantie ; elle n'est « gardee » que si un temoin rougit.
Usage : python3 tools/mut_import_plan_repas.py
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = 'app.js'
MUT = [
    ('M01 le plan n\'est plus enregistre (persist retire)', "  persist();\n  mealImpRecommencer(true);", "  mealImpRecommencer(true);", 'ROUGE'),
    ('M02 tous les jours dates d\'aujourd\'hui', "dt.setDate(dt.getDate()+i);", "dt.setDate(dt.getDate());", 'ROUGE'),
    ('M03 la garde « liste vide » ne garde plus', "if(!d||!(d.days||[]).length){toast('Aucun repas à importer','error');return;}", "if(!d){return;}", 'ROUGE'),
    ('M04 la fenetre ne se ferme plus', "  closeImportMeal();\n  if(typeof renderMealPlanIA", "  if(typeof renderMealPlanIA", 'ROUGE'),
    ('M05 le scan n\'est plus consomme', "  mealImpRecommencer(true);                              // ft-v1178", "  // ft-v1178", 'ROUGE'),
    ('[negatif] un commentaire de plus', "  const d=_mealImpExtracted;\n", "  const d=_mealImpExtracted;   // copie mutee\n", 'VERT'),
]


def banc(arbre):
    env = dict(os.environ, IPR_RACINE=arbre, TZ='Europe/Paris')
    r = subprocess.run(['node', os.path.join(SRC, 'tools', 'banc_import_plan_repas.js')], capture_output=True, text=True, timeout=600, env=env)
    out = r.stdout + r.stderr
    rouges = [l.strip()[:150] for l in out.split('\n') if l.strip().startswith('!!') or 'CRASH' in l]
    if r.returncode not in (0, 1) and not rouges:
        rouges = ['PLANTAGE (code %d)' % r.returncode]
    return rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_ipr_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone'))
    return tmp, a


def main():
    tmp0, a0 = cloner()
    rouges = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rouges:
        print('  !! ARBRE SAIN DEJA ROUGE — controle refuse :', rouges[:3]); return 1
    print('  arbre sain : 0 rouge (point de depart valide)\n')
    conformes = 0
    for nom, avant, apres, attendu in MUT:
        tmp, arbre = cloner()
        chemin = os.path.join(arbre, F)
        src = open(chemin, encoding='utf-8').read()
        if src.count(avant) != 1:
            print('  INVALIDE  %s (ancre absente ou multiple : x%d)' % (nom, src.count(avant)))
            shutil.rmtree(tmp, ignore_errors=True)
            continue
        open(chemin, 'w', encoding='utf-8').write(src.replace(avant, apres, 1))
        rouges = banc(arbre)
        obtenu = 'ROUGE' if rouges else 'VERT'
        ok = obtenu == attendu
        conformes += ok
        print('  %s  DANS LA COPIE MUTEE — %-60s %-5s %s' % ('OK ' if ok else '!! ', nom, obtenu, (rouges or [''])[0][:110]))
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, len(MUT)))
    return 0 if conformes == len(MUT) else 1


if __name__ == '__main__':
    sys.exit(main())
