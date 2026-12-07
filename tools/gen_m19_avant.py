#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Génère tests/parcours/m19_avant.js : le Code.js d'AVANT M-19 (étape 1), reconstruit par des paires (nouveau → ancien) tirées du diff réel de Code.js.

Pourquoi : (1) T-M19-0 (tools/banc_m19.js) prouve que le mode 0 écrit les MÊMES octets que le code d'avant, sans dépendre de git ; (2) le banc F2 (« serveur d'avant ») remet d'abord cet état d'avant M-19.
Usage : python3 tools/gen_m19_avant.py <REF_AVANT>      (REF_AVANT = le commit qui précède M-19 : le sommet de M-02 / M-05)
Chaque paire doit exister EXACTEMENT une fois dans le Code.js courant ; l'empreinte du fichier reconstruit est contrôlée contre `git show <REF_AVANT>:Code.js` (après remplacement de la liste premium en dur, comme le fait le harnais).
⚠️ À REJOUER à chaque modification de Code.js dans les parties de M-19 : le banc le dit (T-M19-0b rouge), il ne devine pas.
"""
import json, os, re, subprocess, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = sys.argv[1:]
REF = ARGS[0] if ARGS and not ARGS[0].startswith('--') else 'HEAD'
def option(nom, defaut):
    return ARGS[ARGS.index(nom) + 1] if nom in ARGS else defaut
CODE = option('--code', os.path.join(RACINE, 'Code.js'))                     # le Code.js « nouveau » (le contrôle négatif y met un MUTANT)
SORTIE = option('--sortie', os.path.join(RACINE, 'tests/parcours/m19_avant.js'))

def git(*a, ok=(0,)):
    r = subprocess.run(['git'] + list(a), cwd=RACINE, capture_output=True, text=True)
    if r.returncode not in ok:
        sys.exit('git ' + ' '.join(a) + ' : ' + r.stderr[:200])
    return r.stdout

if '--code' in ARGS:                       # fichier hors dépôt : `git diff --no-index` (code de sortie 1 = « il y a des différences »)
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        ancien = os.path.join(tmp, 'Code.js')
        open(ancien, 'w', encoding='utf8').write(git('show', REF + ':Code.js'))
        diff = git('diff', '--no-index', '-U1', '--', ancien, CODE, ok=(0, 1))
else:
    diff = git('diff', '-U1', REF, '--', 'Code.js')
code = open(CODE, encoding='utf8').read()
hunks, cur = [], None
for ln in diff.split('\n'):
    if ln.startswith('@@'):
        cur = []; hunks.append(cur)
    elif cur is not None and ln[:1] in (' ', '-', '+') and not ln.startswith('+++') and not ln.startswith('---'):
        cur.append(ln)
paires = []
for h in hunks:
    while h and h[-1] == '':
        h.pop()
    new = ''.join(l[1:] + '\n' for l in h if l[0] in ' +')
    old = ''.join(l[1:] + '\n' for l in h if l[0] in ' -')
    n = code.count(new)
    if n != 1:
        print('NON UNIQUE', n, repr(new[:120]), file=sys.stderr); sys.exit(1)
    if re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', new + old):
        print('ADRESSE dans une paire : refus', repr((new + old)[:120]), file=sys.stderr); sys.exit(1)
    paires.append((new, old))

# l'empreinte de l'état d'avant, calculée comme le banc (liste premium remplacée par le harnais)
js = ("const P=require(" + json.dumps(os.path.join(RACINE, 'tests/parcours/nut_secu_p1.js')) + ");"
      "const s=P.preparerCode(require('child_process').execFileSync('git',['show'," + json.dumps(REF + ':Code.js') + "],{cwd:" + json.dumps(RACINE) + ",encoding:'utf8',maxBuffer:1<<26}));"
      "console.log(require('crypto').createHash('sha256').update(s,'utf8').digest('hex'))")
emp = subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout.strip()

out = ["'use strict';",
       "/* GÉNÉRÉ par tools/gen_m19_avant.py (ne pas éditer à la main) — le Code.js d'AVANT M-19 étape 1 (= le sommet de M-02 / M-05), reconstruit par " + str(len(paires)) + " paires (nouveau → ancien) tirées du diff réel de Code.js.",
       "   Sert à T-M19-0 (le mode 0 écrit les mêmes octets que le code d'avant) et au banc F2 (le « serveur d'avant » remet d'abord cet état). Chaque paire doit exister EXACTEMENT une fois ; sinon `null` (le banc le dit, il ne devine pas). */",
       "const paires = ["]
for new, old in paires:
    out.append('  [' + json.dumps(new, ensure_ascii=False) + ',\n   ' + json.dumps(old, ensure_ascii=False) + '],')
out.append('];')
out.append('function retablirM19(src) {')
out.append('  if (src === null) return null;')
out.append('  let r = src;')
out.append('  for (const [n, o] of paires) { if (r.split(n).length !== 2) return null; r = r.replace(n, () => o); }')
out.append('  return r;')
out.append('}')
out.append("module.exports = { retablirM19, EMPREINTE_AVANT: '" + emp + "', NB_PAIRES: " + str(len(paires)) + " };")
open(SORTIE, 'w', encoding='utf8').write('\n'.join(out) + '\n')
print(len(paires), 'paires ·', sum(len(n) + len(o) for n, o in paires), 'caractères · empreinte avant', emp[:12])
