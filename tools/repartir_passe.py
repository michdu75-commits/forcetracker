#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RÉPARTIR LA PASSE EN N TRANCHES (QUALIF-REPRISE-01, 04/12/2026) — écrit `tests/parcours/repartition-N.json` : module → numéro de tranche.

 · la tranche 0 garde LA CHAÎNE (tout ce qui n'est pas un appel de module : page partagée, blocs du runner, contrôles du garde D031S-III/IV/V/VII) ;
   elle ne reçoit AUCUN module (ceux que la répartition ne cite pas vont, par défaut, à la tranche 0 — c'est pourquoi TOUS les modules sont cités ici) ;
 · les tranches 1…N−1 se partagent les modules, par la méthode du plus long d'abord (LPT) sur les durées MESURÉES (tests/passe_reprenable/durees-modules.json,
   en secondes) — déterministe : à durée égale, l'ordre alphabétique tranche ; un module sans mesure compte la médiane ;
 · la liste des modules vient du DÉCOUPEUR lui-même (tools/decouper_passe.js, mode --simuler, répartition vide) : jamais d'une liste écrite à la main (R2).
 ⚠️ Une durée de tranche n'est pas une promesse : la chaîne (tranche 0) est la plus longue et NE SE DÉCOUPE PAS sans réécrire le runner ; la perte maximale
    d'un redémarrage est donc la durée de la chaîne, pas celle d'un module.
 Usage : python3 tools/repartir_passe.py N [--simuler] [--travailleurs W]
         --simuler : n'écrit rien, rend l'équilibre (durée par tranche) et une estimation de la durée totale à W travailleurs (défaut 3)
"""
import json, os, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(RACINE)
sys.dont_write_bytecode = True
args = [a for a in sys.argv[1:] if not a.startswith('--')]
if not args or not args[0].isdigit() or int(args[0]) < 2: sys.exit(__doc__)
N = int(args[0]); SIMULER = '--simuler' in sys.argv
W = int(sys.argv[sys.argv.index('--travailleurs') + 1]) if '--travailleurs' in sys.argv else 3
DUREES = 'tests/passe_reprenable/durees-modules.json'
SORTIE = 'tests/parcours/repartition-%d.json' % N

with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump({}, f); vide = f.name
r = subprocess.run(['node', 'tools/decouper_passe.js', 'tests/parcours/runner.js', '2', vide, '--simuler'], capture_output=True, text=True)
os.unlink(vide)
if r.returncode != 0: sys.exit('le découpeur refuse la structure du runner : ' + r.stderr.strip()[:300])
modules = sorted(json.loads(r.stdout)['parts'][0]['modules'])         # répartition vide : tous les modules sont à la tranche 0 par défaut
mesure = json.load(open(DUREES, encoding='utf-8'))
mediane = sorted(mesure.values())[len(mesure) // 2] if mesure else 1.0
d = {m: float(mesure.get(m, mediane)) for m in modules}
charge = [0.0] * N; rep = {}
for m in sorted(modules, key=lambda m: (-d[m], m)):
    i = min(range(1, N), key=lambda j: (charge[j], j))
    rep[m] = i; charge[i] += d[m]
sans_mesure = [m for m in modules if m not in mesure]
print('%d modules sur %d tranches de modules (+ la chaîne, tranche 0) — charges de modules (min) : %s' % (len(modules), N - 1, [round(c / 60, 1) for c in charge[1:]]))
if sans_mesure: print('  ⚠️ %d module(s) sans mesure (durée = médiane) : %s' % (len(sans_mesure), ', '.join(sans_mesure[:6])))
# estimation : la chaîne (mesurée à part) occupe un travailleur ; les tranches de modules sont servies au plus long d'abord
chaine = json.load(open('tests/passe_reprenable/durees-chaine.json', encoding='utf-8'))['chaine_s'] if os.path.exists('tests/passe_reprenable/durees-chaine.json') else 0.0
lib = [0.0] * W; lib[0] = chaine
for c in sorted(charge[1:], reverse=True):
    k = min(range(W), key=lambda j: lib[j]); lib[k] += c
print('  estimation à %d travailleurs (sans le surcoût de démarrage d\'une tranche, à mesurer) : %.1f min ; chaîne %.1f min ; plus longue tranche de modules %.1f min'
      % (W, max(lib) / 60, chaine / 60, max(charge[1:]) / 60))
if SIMULER: sys.exit(0)
with open(SORTIE, 'w', encoding='utf-8') as f:
    json.dump(dict(sorted(rep.items())), f, ensure_ascii=False, indent=1); f.write('\n')
print('écrit : %s' % SORTIE)
