#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — ZOOM IPHONE (champs de saisie a 16 px au moins) : le banc `tools/banc_zoom_ios.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation reintroduit UN defaut dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres (constate le 19/12/2026).
Usage : python3 tools/mut_zoom_ios.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, ST, CSS, IX, LG = 'app.js', 'setup.js', 'style.css', 'index.html', 'log.js'
G = lambda *c: ['B-ZOOM ' + x + ' ' for x in c]

MUT = [
    ('M01 la regle de base des zones de texte disparait',
     [(CSS, "textarea{font-size:16px;}", "")],
     G('C3')),
    ('M02 un champ ecrit en dur repasse a 14 px (libelle « autre activite »)',
     [(IX, "aria-label=\"Nom de l'activité\" style=\"width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:16px;",
           "aria-label=\"Nom de l'activité\" style=\"width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:14px;")],
     G('C1', 'E1')),
    ('M03 le champ PDC de la seance redevient petit au repos (12 px)',
     [(CSS, ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);", ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);font-size:12px;")],
     G('C2', 'E1')),
    ('M04 un champ DYNAMIQUE (duree du cardio) repasse a 14 px',
     [(AP, "oninput=\"setCardioField('duration',this.value,'${moment}')\" style=\"width:52px;padding:5px 4px;border-radius:8px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:16px;",
           "oninput=\"setCardioField('duration',this.value,'${moment}')\" style=\"width:52px;padding:5px 4px;border-radius:8px;border:1px solid var(--sep);background:var(--bg2);color:var(--t1);font-size:14px;")],
     G('C1', 'E1')),
    ('M05 un champ de l HISTORIQUE (charge) repasse a 15 px',
     [(ST, "style=\"width:${_pdcDe(s)!==null?86:58}px;padding:6px 4px;font-size:16px;", "style=\"width:${_pdcDe(s)!==null?86:58}px;padding:6px 4px;font-size:15px;")],
     G('C1', 'E1')),
    ('M06 un champ ecrit sur PLUSIEURS LIGNES de code (prenom a la restauration, jamais ouvert par le robot) repasse a 15 px',
     [(ST, "color:var(--t1);font-size:16px;\">';\n      const ni=document.getElementById('restore-name-inp2');",
           "color:var(--t1);font-size:15px;\">';\n      const ni=document.getElementById('restore-name-inp2');")],
     G('C1')),
    ('M07 un style fabrique par une VARIABLE (selecteurs de la sante) repasse a 13 px',
     [(ST, "const selSty='padding:6px 8px;border-radius:8px;border:1px solid var(--bg3);background:var(--bg2);color:var(--t1);font-size:16px;",
           "const selSty='padding:6px 8px;border-radius:8px;border:1px solid var(--bg3);background:var(--bg2);color:var(--t1);font-size:13px;")],
     G('C1', 'E1')),
    ('M08 le zoom a deux doigts est desactive (la mauvaise facon de « corriger »)',
     [(IX, "maximum-scale=5.0, user-scalable=yes", "maximum-scale=1.0, user-scalable=no")],
     G('C7')),
    ('M09 la police d un champ est reduite par le SCRIPT apres l affichage (invisible a la lecture du code)',
     [(AP, "function openAddFood(){\n", "function openAddFood(){\n  setTimeout(()=>{const z=document.getElementById('af-desc'); if(z) z.style.fontSize='14px';},0);\n")],
     G('E1')),
    ('M10 un champ CREE par le code est habille a 14 px',
     [(AP, "function openAddFood(){\n", "function openAddFood(){\n  if(window.__zz){const z=document.createElement('input'); z.style.fontSize='14px';}\n")],
     G('C6')),
    ('M11 le mode « grands caracteres » rend un champ plus petit',
     [(CSS, "textarea{font-size:16px;}", "textarea{font-size:16px;}\nhtml #root.a11y-lv .sinp{font-size:14px !important;}")],   # « html » devant : plus precis que la regle existante du mode, sinon la mutation ne prendrait pas
     G('E5')),
    ('M12 le champ de charge au poids du corps de l historique est trop etroit pour « PDC+12.5 »',
     [(ST, "_pdcDe(s)!==null?86:58}px", "_pdcDe(s)!==null?58:58}px")],
     G('E4')),
    ('M13 l aide ecrite du champ « 1 portion » redevient trop longue pour sa case',
     [(AP, "placeholder=\"1 portion (g)\"", "placeholder=\"poids d\\'1 portion (g)\"")],
     G('E4')),
    ('M14 le champ « semaines » du programme est de nouveau ecrase a 360 px',
     [(LG, "gap:8px;flex-wrap:wrap;\">\n      <div style=\"flex:1;min-width:64px;\">", "gap:8px;\">\n      <div style=\"flex:1;\">")],
     G('E4')),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_zoom_ios.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_zoom_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', '*.pdf', '__pycache__', 'audits', 'worktrees', 'clone'))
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
                print('  !! ANCRE INTROUVABLE OU MULTIPLE (%d) : %s' % (s.count(old), nom)); shutil.rmtree(tmp, ignore_errors=True); return 1
            open(p, 'w', encoding='utf-8').write(s.replace(old, new))
            print('     [%s] ORIGINAL : %s' % (f, old.strip().replace('\n', ' ⏎ ')[:200]))
            print('     [%s] MUTE     : %s' % (f, new.strip().replace('\n', ' ⏎ ')[:200]))
        for f in sorted(set(x[0] for x in rempl)):
            if not f.endswith('.js'):
                continue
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
