#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — LISIBILITE (tailles, contrastes, textes entiers, « + » immobile) : le banc `tools/banc_lisibilite.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation reintroduit UN defaut dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout.
Usage : python3 tools/mut_lisibilite.py [M01|M02,M05]
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS, ST, IDX = 'style.css', 'setup.js', 'index.html'
G = lambda *c: ['B-LIS ' + x + ' ' for x in c]

MUT = [
    ('M01 le plancher de 12 px disparait (textes de la seance)',
     [(CSS, "#s-log .sets-hdr span,", "")],
     G('L1')),
    ('M02 un petit texte ecrit en style direct (11px) repasse sous le plancher',
     [(CSS, "[style*=\"font-size:11px\"]:not(text):not(tspan),", "")],
     G('L1')),
    ('M03 le gris des textes tertiaires redevient pale',
     [(CSS, "--t3: #98A0AE;", "--t3: #5B616C;")],
     G('L4')),
    ('M04 la serie validee s efface de nouveau en fond sombre',
     [(CSS, "#root:not(.light-mode) .set-row.done-row{opacity:.85;}", "#root:not(.light-mode) .set-row.done-row{opacity:.45;}")],
     G('L4')),
    ('M05 les morphologies repassent sur une seule ligne (coupees)',
     [(ST, "moEl.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';", "moEl.style.gridTemplateColumns='repeat(6,minmax(0,1fr))';")],
     G('L3')),
    ('M06 les croix du detail redeviennent pleine largeur',
     [(ST, "style=\"width:auto;flex-shrink:0;padding:3px 7px;", "style=\"padding:3px 7px;")],
     G('L3')),
    ('M07 les quatre modes daltonien repassent sur une ligne a 360 px',
     [(CSS, "#cb-btns{grid-template-columns:repeat(2,minmax(0,1fr)) !important;}", "")],
     G('L6')),
    ('M08 en affichage agrandi les cases de kilos gardent leur marge interieure',
     [(CSS, "#root.a11y-lv #s-log .set-row .sinp{padding-left:0;padding-right:0;letter-spacing:-.03em;}", "#root.a11y-lv #s-log .set-row .sinp{padding-left:12px;padding-right:12px;}")],
     G('L7')),
    ('M09 la place rendue a « Seance en cours » a 320 px disparait',
     [(CSS, ".tbs-etat{font-size:14px;gap:6px;}", ""), (CSS, ".topbar .tbs-fin{padding:0 8px;}", "")],
     G('L8')),
    ('M10 les onglets Nutrition reprennent leur marge a 320 px (libelles coupes)',
     [(CSS, "#s-nutrition .nu-tab{padding-left:0;padding-right:0;letter-spacing:-.02em;font-size:12px;}", "#s-nutrition .nu-tab{padding-left:12px;padding-right:12px;}")],
     G('L8')),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_lisibilite.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2:
        res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' / ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_lis_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', '*.pdf', '__pycache__', 'audits', 'worktrees', 'clone'))
    return tmp, a


def main():
    seul = sys.argv[1] if len(sys.argv) > 1 else None
    tmp0, a0 = cloner()
    rc, res, _ = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rc != 0:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', res)
        return 1
    print('  arbre sain : %s (point de depart valide)\n' % res)
    conformes, total = 0, 0
    for nom, rempl, attendus in MUT:
        if seul and not any(nom.startswith(x + ' ') for x in seul.split(',')):
            continue
        total += 1
        tmp, arbre = cloner()
        print('--- %s' % nom)
        for f, old, new in rempl:
            p = os.path.join(arbre, f)
            s = open(p, encoding='utf-8').read()
            if s.count(old) != 1:
                print('  !! ANCRE INTROUVABLE OU MULTIPLE (%d) : %s' % (s.count(old), nom))
                shutil.rmtree(tmp, ignore_errors=True)
                return 1
            open(p, 'w', encoding='utf-8').write(s.replace(old, new))
        for f in sorted(set(x[0] for x in rempl if x[0].endswith('.js'))):
            chk = subprocess.run(['node', '-e', "new Function(require('fs').readFileSync('%s','utf8'))" % f], cwd=arbre, capture_output=True)
            if chk.returncode != 0:
                print('  !! MUTATION QUI CASSE LA SYNTAXE (refusee) : %s' % nom)
                shutil.rmtree(tmp, ignore_errors=True)
                return 1
        rc, res, rouges = banc(arbre)
        shutil.rmtree(tmp, ignore_errors=True)
        manquants = [w for w in attendus if not any(r.startswith(w) for r in rouges)]
        ok = rc == 1 and not manquants
        conformes += ok
        print('  %s %s -> %s  [code %d]' % ('TUEE      ' if ok else 'SURVIVANTE', nom[:70], res, rc))
        if manquants:
            print('       temoin(s) attendu(s) reste(s) VERT(S) : %s' % ' · '.join(manquants))
        print('       rouges : %s\n' % (' '.join(x.split(' ')[1] for x in rouges if x.startswith('B-LIS ')) or 'aucun'))
    print('\n%d/%d tuees (conformes)' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
