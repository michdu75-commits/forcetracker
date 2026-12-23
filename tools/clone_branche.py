#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🧪 COMMIT DE TEST (OUTIL-CLONE-01) — fabrique un commit dont l'arbre est celui de <ref>, avec la SURCOUCHE du clone (mode « distincte »)
posée à la racine. Le vrai sw.js n'est pas touché. ⛔ Ne pousse RIEN et ne change aucune branche : affiche seulement le SHA.
Le push d'une branche de test est une décision de Michel (GO distinct) : chaque push déclenche un déploiement public sur une autre origine.

    python3 tools/clone_branche.py <ref> <dossier surcouche> [--parent <sha>] [-m message]
"""
import argparse, os, subprocess, sys, tempfile
ap = argparse.ArgumentParser(); ap.add_argument('ref'); ap.add_argument('surcouche'); ap.add_argument('--parent'); ap.add_argument('-m', '--message', default='Commit de test (surcouche du clone, mode distincte)')
a = ap.parse_args()
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
def git(*x, **k):
    return subprocess.run(['git', '-C', RACINE] + list(x), check=True, capture_output=True, env=env, **k).stdout.decode().strip()
sha = git('rev-parse', a.ref + '^{commit}')
src = os.path.join(a.surcouche, 'CLONE-SOURCE.json')
import json
info = json.load(open(src, encoding='utf-8'))
if info.get('mode') != 'distincte' or info.get('sha') != sha or 'empreinte' not in info:
    sys.exit('REFUS : la surcouche doit être en mode « distincte », construite sur %s et tamponnée par ses bancs' % sha[:8])
idx = tempfile.mktemp(prefix='cloneidx-'); env['GIT_INDEX_FILE'] = idx
try:
    git('read-tree', sha)
    for f in sorted(os.listdir(a.surcouche)):
        p = os.path.join(a.surcouche, f)
        if os.path.isfile(p):
            if f == 'sw.js':
                sys.exit('REFUS : une surcouche « distincte » ne porte jamais de sw.js (le vrai reste intact)')
            blob = git('hash-object', '-w', os.path.abspath(p))
            git('update-index', '--add', '--cacheinfo', '100644,%s,%s' % (blob, f))
    tree = git('write-tree')
    env_c = dict(env); env_c.update(GIT_AUTHOR_NAME='Claude', GIT_AUTHOR_EMAIL='noreply@anthropic.com', GIT_COMMITTER_NAME='Claude', GIT_COMMITTER_EMAIL='noreply@anthropic.com')
    c = subprocess.run(['git', '-C', RACINE, '-c', 'commit.gpgsign=false', 'commit-tree', tree, '-p', a.parent or sha, '-m', a.message], check=True, capture_output=True, env=env_c).stdout.decode().strip()
    print(c)
finally:
    if os.path.exists(idx):
        os.remove(idx)
