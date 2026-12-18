#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — ARCH-DATA-02 : le banc `tools/banc_arch_data02.js` (deux onglets : terminer une seance n'ecrase jamais celle qu'un autre onglet vient d'enregistrer) sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation retire ou deplace UN morceau du correctif dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
Usage : python3 tools/mut_arch_data02.py [N01|N02,N05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = 'state.js'
LG = 'log.js'
G = lambda *c: ['B-AD02 ' + x + ' ' for x in c]

ABS = "  if(typeof _auAbsorberAutreOnglet==='function')_auAbsorberAutreOnglet();\n"
ABS_LOG = ABS + "  // Capturer les PRs avant mise"
LOG_SANS = "  // Capturer les PRs avant mise"
ECR = "  try{ localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500))); return true; }"
ABS_ST = ABS + ECR
ECR_APRES = "  try{ localStorage.setItem('ft4_sessions',JSON.stringify((S.sessions||[]).slice(0,1500))); if(typeof _auAbsorberAutreOnglet==='function')_auAbsorberAutreOnglet(); return true; }"

MUT = [
    ('N01 la fin de seance n absorbe plus AVANT la capture des records (l ecriture absorbe encore : la seance survit, mais le record de l autre onglet est ecrase)',
     [(LG, ABS_LOG, LOG_SANS)],
     G('E6'), 'GARDE'),
    ('N02 l ecriture locale (marque envoyee, file de rattrapage) n absorbe plus',
     [(ST, ABS_ST, ECR)],
     G('E3', 'E4'), 'GARDE'),
    ('N03 AUCUNE des deux absorptions (le defaut d origine : un onglet perime ecrase l autre)',
     [(LG, ABS_LOG, LOG_SANS), (ST, ABS_ST, ECR)],
     G('E1', 'E2', 'E3', 'E4', 'E6'), 'GARDE'),
    ('N04 l ecriture locale absorbe APRES avoir ecrit (un filet qui joue apres ne protege rien)',
     [(ST, ABS_ST, ECR_APRES)],
     G('E3', 'E4'), 'GARDE'),
    ('N05 l absorption vide la liste en memoire (la memoire ne gagne plus : la seance qu on termine disparait)',
     [(LG, ABS_LOG, "  if(typeof _auAbsorberAutreOnglet==='function'){ _auAbsorberAutreOnglet(); S.sessions=S.sessions.filter(s=>s&&false); }\n  // Capturer les PRs avant mise")],
     G('E0', 'E1'), 'GARDE'),
    ('N06 l absorption ressuscite une suppression deja ecrite (elle relit une copie ancienne)',
     [(LG, ABS_LOG, "  if(typeof _auAbsorberAutreOnglet==='function'){ _auAbsorberAutreOnglet(); try{ S.sessions.push({id:1003,ts:1003,date:'2026-01-03',exs:[],progLabel:'AD02-BASE'}); }catch(e){} }\n  // Capturer les PRs avant mise")],
     G('E5'), 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_arch_data02.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    return r.returncode, (last[-1].strip() if last else (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_ad02_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'audits', 'worktrees', 'clone'))
    return tmp, a


def main():
    seul = sys.argv[1] if len(sys.argv) > 1 else None
    tmp0, a0 = cloner()
    rc, res, _ = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rc != 0:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', res); return 1
    print('  arbre sain : %s (point de depart valide)\n' % res)
    conformes, total = 0, 0
    for nom, rempl, attendus, attendu in MUT:
        if seul and not any(nom.startswith(x + ' ') for x in seul.split(',')):
            continue
        total += 1
        tmp, arbre = cloner()
        print('--- %s' % nom)
        for f, old, new in rempl:
            p = os.path.join(arbre, f)
            s = open(p, encoding='utf-8').read()
            if s.count(old) != 1:
                print('  !! ANCRE INTROUVABLE OU MULTIPLE (%d) : %s' % (s.count(old), nom)); shutil.rmtree(tmp, ignore_errors=True); return 1
            open(p, 'w', encoding='utf-8').write(s.replace(old, new))
            print('     [%s] ORIGINAL : %s' % (f, old.strip().replace('\n', ' ⏎ ')[:200]))
            print('     [%s] MUTE     : %s' % (f, new.strip().replace('\n', ' ⏎ ')[:200]))
        for f in sorted(set(x[0] for x in rempl)):
            chk = subprocess.run(['node', '-e', "new Function(require('fs').readFileSync('%s','utf8'))" % f], cwd=arbre, capture_output=True)
            if chk.returncode != 0:
                print('  !! MUTATION QUI CASSE LA SYNTAXE (refusee) : %s' % nom); shutil.rmtree(tmp, ignore_errors=True); return 1
        rc, res, rouges = banc(arbre)
        shutil.rmtree(tmp, ignore_errors=True)
        manquants = [w for w in attendus if not any(r.startswith(w) for r in rouges)]
        ok = rc == 1 and not manquants
        conformes += ok
        print('  %s %s -> %s  [%s]' % ('TUEE      ' if ok else 'SURVIVANTE', nom[:60], res, 'code %d' % rc))
        if manquants:
            print('       temoin(s) attendu(s) reste(s) VERT(S) : %s' % ' · '.join(manquants))
        if rc == 2:
            print('       PLANTAGE : ce n\'est pas un verdict')
        print('       rouges : %s\n' % (' · '.join(re.sub(r' (⭐|—|:|\().*', '', x)[:24] for x in rouges) or 'aucun'))
    print('\n%d/%d tuees (conformes)' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
