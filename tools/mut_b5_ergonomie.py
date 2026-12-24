#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — B5 (ergonomie iPhone de l'ecran Seance : saisie, clavier, zoom, libelles) : le banc `tools/banc_b5_ergonomie.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation retire ou deplace UN morceau du correctif dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres (constate le 19/12/2026).
Usage : python3 tools/mut_b5_ergonomie.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LG, CSS = 'log.js', 'style.css'
G = lambda *c: ['B-B5E ' + x + ' ' for x in c]

MUT = [
    ('M01 le bouton « + Serie » du dock repasse a 38 px',
     [(CSS, "#rest-bar #rest-suite .rs-add{margin-top:5px;height:44px;", "#rest-bar #rest-suite .rs-add{margin-top:5px;height:38px;")],
     G('S3B'), 'CIBLE'),
    ('M02 le champ PDC redevient petit (12 px) au repos ET au focus : l iPhone zoome de nouveau',
     [(CSS, ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);", ".sinp.sinp-pdc{border-style:dashed;border-color:var(--sea);font-size:12px;")],
     G('Z1', 'Z1b'), 'CIBLE'),
    ('M03 la colonne KG ne s elargit plus pour le poids du corps (« PDC+10 » est rogne a 16 px)',
     [(LG, "prevAl.some(p=>p&&_pdcDe(p)!==null)?' ex-pdc':''}", "prevAl.some(p=>p&&_pdcDe(p)!==null)?'':''}")],
     G('Z1b'), 'CIBLE'),
    ('M04 le libelle du decompte reste « SERIE SUIVANTE » meme quand il n y en a aucune',
     [(LG, "textContent=info?'SÉRIE SUIVANTE':'PLUS DE SÉRIE PRÉVUE';", "textContent='SÉRIE SUIVANTE';")],
     G('S11'), 'CIBLE'),
    ('M05 le decompte « plus de serie prevue » CLOT la seance tout seul (cloture automatique)',
     [(LG, ":'PLUS DE SÉRIE PRÉVUE';", ":'PLUS DE SÉRIE PRÉVUE'; if(!info){ try{ finishWorkout(); }catch(e){} }")],
     G('S11'), 'GARDE'),
    ('M06 le champ de REPETITIONS ne se selectionne plus qu une fois (retour au `this.select()` en ligne)',
     [(LG, "enterkeyhint=\"next\" onchange=\"upSet(${ei},${si},'reps',this.value)\" oninput=\"_onRepsInput(this,${ei},${si})\" onfocus=\"_peSel(this);clearTimeout(_afTimer)\"",
           "enterkeyhint=\"next\" onchange=\"upSet(${ei},${si},'reps',this.value)\" oninput=\"_onRepsInput(this,${ei},${si})\" onfocus=\"this.select();clearTimeout(_afTimer)\"")],
     G('SEL'), 'CIBLE'),
    ('M07 le champ de CHARGE ne se selectionne plus qu une fois (retour au `this.select()` en ligne)',
     [(LG, "enterkeyhint=\"done\" onchange=\"upSet(${ei},${si},'kg',this.value)\" oninput=\"updateRMLive(${ei},${si})\" onfocus=\"_peSel(this)\"",
           "enterkeyhint=\"done\" onchange=\"upSet(${ei},${si},'kg',this.value)\" oninput=\"updateRMLive(${ei},${si})\" onfocus=\"this.select()\"")],
     G('SEL'), 'CIBLE'),
    ('M08 le zoom est desactive (viewport maximum-scale=1)',
     [('index.html', "maximum-scale=5", "maximum-scale=1")],
     G('Z1c'), 'GARDE'),
    ('M09 le bouton central « + » est decale de 3 px',
     [(CSS, ".nb-plus{position:relative;width:44px;", ".nb-plus{position:relative;top:3px;width:44px;")],
     G('FAB'), 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_b5_ergonomie.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_b5_')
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
    for nom, rempl, attendus, _nature in MUT:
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
