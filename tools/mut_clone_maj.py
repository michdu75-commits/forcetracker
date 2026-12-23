#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🧬 CONTRÔLE NÉGATIF du banc de MISE À JOUR du clone (OUTIL-CLONE-01) : on altère le service worker de la version B (celui qui
s'active et nettoie) et le banc DOIT rougir. Complète tools/mut_clone_sw_fidele.py (mutants M03 / M05 qui ne se voient qu'à la mise à jour).

    python3 tools/mut_clone_maj.py <commit prod A> <commit candidat B>        # ~40 s par mutant

M03 (« keys » non filtré) reste ÉQUIVALENT : le `delete` préfixé le rend inoffensif (double protection voulue) — dit ici plutôt que caché."""
import os, re, shutil, subprocess, sys, tempfile
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REFA, REFB = sys.argv[1], sys.argv[2]
MUTANTS = [
    ('M05 `delete` non préfixé (supprime le tiroir de PRODUCTION de même nom)', "delete: (n) => RC['delete'](PFX + n),", "delete: (n) => RC['delete'](n),", ['U1', 'U6']),
    ('M15 `delete` ne supprime rien (l\'ancien tiroir de code survit)', "delete: (n) => RC['delete'](PFX + n),", "delete: (n) => Promise.resolve(true),", ['U1']),
    ('M17 `keys` ne voit rien (le nettoyage de l\'activation ne trouve rien à purger)', "keys: async () => (await RC.keys()).filter(k => k.indexOf(PFX) === 0).map(k => k.slice(PFX.length)),", "keys: async () => [],", ['U1']),
]
def banc(surc):
    p = subprocess.run(['node', os.path.join(RACINE, 'tools', 'banc_clone_maj.js'), '--mode', 'partage', '--refA', REFA, '--refB', REFB] + (['--surcoucheB', surc] if surc else []), capture_output=True, text=True, cwd=RACINE)
    return p.returncode, re.findall(r'ROUGE (U\d+[a-z]?)', p.stdout), (re.search(r'──── (\d+ OK / \d+ rouge) ────', p.stdout) or [None, 'INTERROMPU'])[1], p.stdout
base = tempfile.mkdtemp(prefix='majsurc-')
subprocess.run(['python3', os.path.join(RACINE, 'tools', 'clone_build.py'), REFB, '--mode', 'partage', '--sortie', base, '--sans-banc'], check=True, capture_output=True)
rc, r, tot, out = banc(base)
print('référence : %s (attendu : 0 rouge)' % tot)
if rc != 0:
    print(out[-1500:]); sys.exit('la référence n\'est pas verte')
fautes = 0
for nom, ancien, nouveau, attendus in MUTANTS:
    tmp = tempfile.mkdtemp(prefix='majmut-'); shutil.copytree(base, tmp, dirs_exist_ok=True)
    p = os.path.join(tmp, 'sw.js'); s = open(p, encoding='utf-8').read()
    if s.count(ancien) != 1:
        print('✗ %s : ANCRE introuvable (%d)' % (nom, s.count(ancien))); fautes += 1; continue
    open(p, 'w', encoding='utf-8').write(s.replace(ancien, nouveau))
    rc, rouges, tot, out = banc(tmp)
    if rc != 0 and any(a in rouges for a in attendus): print('✓ %s → rougit (%s)' % (nom, ', '.join(rouges)))
    else: print('✗ %s → NON ATTRAPÉ (%s ; attendus %s)' % (nom, tot, attendus)); fautes += 1
    shutil.rmtree(tmp, ignore_errors=True)
print('≈ M03 `keys` non filtré → ÉQUIVALENT : le `delete` préfixé protège déjà la production (double protection)')
print('──── %d mutant(s) non attrapé(s) ────' % fautes); sys.exit(1 if fautes else 0)
