#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — ARCH-DATA-06 : le banc `tools/banc_arch_data06.js` (fin de séance : drapeau posé AVANT la réduction à 50 séances, une séance écrite n'est jamais
annulée en mémoire, rien n'est tronqué quand le repli échoue) sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation retire UN morceau du correctif dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
Usage : python3 tools/mut_arch_data06.py [N01|N02,N05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = 'state.js'
LG = 'log.js'
G = lambda *c: ['B-AD06 ' + x + ' ' for x in c]

FLAG = "  try{ const deja=localStorage.getItem('ft4_hist_tronque')==='1'; localStorage.setItem('ft4_hist_tronque','1'); neuf=!deja; }\n  catch(eD){ try{console.warn('[FT séance] drapeau ft4_hist_tronque refusé : les séances ne sont PAS réduites',eD);}catch(_){} return 'echec'; }\n"

MUT = [
    ('N01 le drapeau n est plus pose du tout avant la reduction a 50 (le defaut d origine)',
     [(ST, FLAG, "")],
     G('F1', 'F4', 'F9'), 'GARDE'),
    ('N02 un drapeau refuse n empeche plus la reduction (F4)',
     [(ST, "catch(eD){ try{console.warn('[FT séance] drapeau ft4_hist_tronque refusé : les séances ne sont PAS réduites',eD);}catch(_){} return 'echec'; }", "catch(eD){ try{console.warn('[FT séance] drapeau ft4_hist_tronque refusé : les séances ne sont PAS réduites',eD);}catch(_){} }")],
     G('F4'), 'GARDE'),
    ('N03 un drapeau pose par cet appel reste leve quand les 50 seances echouent aussi',
     [(ST, "  catch(e2){ if(neuf){ try{localStorage.removeItem('ft4_hist_tronque');}catch(_){} } return 'echec'; }", "  catch(e2){ return 'echec'; }")],
     G('F5'), 'GARDE'),
    ('N04 la memoire ne sait pas que l historique est reduit',
     [(ST, "S.histTronque=true; return 'reduit'; }", "return 'reduit'; }")],
     G('F9'), 'GARDE'),
    ('N05 un refus des records seuls fait lever une exception dans finishWorkout',
     [(LG, "    try{ localStorage.setItem('ft4_prs',JSON.stringify(S.prs||{})); }catch(e){}\n    if(_modeSess==='reduit')", "    localStorage.setItem('ft4_prs',JSON.stringify(S.prs||{}));\n    if(_modeSess==='reduit')")],
     G('F2', 'F3'), 'GARDE'),
    ('N06 le toast « allege a 50 » s affiche meme quand rien n est reduit',
     [(LG, "if(_modeSess==='reduit') toast(", "if(true) toast(")],
     G('F0', 'F2'), 'GARDE'),
    ('N07 l echec n annule plus les records en memoire',
     [(LG, "    S.prs=_oldPrs;\n    _finishing=false;\n    _showSaveError();", "    _finishing=false;\n    _showSaveError();")],
     G('F4', 'F5'), 'GARDE'),
    ('N08 l ecriture complete est toujours consideree comme refusee (reduction systematique)',
     [(ST, "  if(_ecrireSessionsLocal())return 'complet';\n  let neuf=false;", "  let neuf=false;")],
     G('F0', 'F2'), 'GARDE'),
    ('N09 la reduction garde 60 seances au lieu de 50',
     [(ST, "JSON.stringify((S.sessions||[]).slice(0,50))); S.histTronque=true; return 'reduit';", "JSON.stringify((S.sessions||[]).slice(0,60))); S.histTronque=true; return 'reduit';")],
     G('F9'), 'GARDE'),
    ('N10 le drapeau deja pose avant est retire par un echec (neuf toujours vrai)',
     [(ST, "localStorage.setItem('ft4_hist_tronque','1'); neuf=!deja; }", "localStorage.setItem('ft4_hist_tronque','1'); neuf=true; }")],
     G('F8'), 'GARDE'),
    ('N11 un echec annule la sequence (la seance est retiree de la memoire meme quand elle est ecrite sur le disque)',
     [(LG, "const _savedOk=(_modeSess!=='echec');", "const _savedOk=(_modeSess==='complet');")],
     G('F1', 'F3'), 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_arch_data06.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    return r.returncode, (last[-1].strip() if last else (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_ad06_')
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
