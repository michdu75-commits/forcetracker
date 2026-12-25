#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — RECETTE ft-v1279 (durée, calories, cardio seul, conseil « une série max ») : le banc `tools/banc_rec1279.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation reintroduit UN defaut dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout.
Usage : python3 tools/mut_rec1279.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, ST, LG = 'app.js', 'setup.js', 'log.js'
G = lambda *c: ['B-REC ' + x + ' ' for x in c]

MUT = [
    ('M01 la duree affichee oublie le cardio',
     [(AP, "if(t.cardioMin>0) return {min:Math.max(1,Math.round(t.min)), cardioMin:t.cardioMin};", "")],
     G('D1', 'D2', 'D3')),
    ('M02 la carte de l historique reprend le chrono seul',
     [(ST, "const _m=(typeof _dureeAffichee==='function')?_dureeAffichee(s).min:(s.duration?Math.max(1,Math.round(s.duration/60)):0);",
           "const _m=s.duration?Math.max(1,Math.round(s.duration/60)):0;")],
     G('D1', 'D2', 'D3')),
    ('M03 l ecran de fin n ajoute plus le cardio a sa duree',
     [(LG, "dur=_t.min||null; if(_t.cardioMin>0) durSub='Durée · dont '+_t.cardioMin+' min cardio';", "")],
     G('D1', 'D2')),
    ('M04 le detail n ajoute plus le cardio a sa duree',
     [(ST, "_dtot=_t.min; if(_t.cardioMin>0) _cardioTxt=` <i>(dont ${_t.cardioMin} min de cardio)</i>`;", "")],
     G('D1')),
    ('M05 corriger le cardio efface la depense de la musculation',
     [(ST, "const total=moteur+cardio;", "const total=cardio;")],
     G('K2', 'K3')),
    ('M06 « Revenir a l estimation » ne fait plus rien',
     [(ST, "onRetour:\"setSessCardioKcal('','\"+moment+\"')\"", "onRetour:\"void 0\"")],
     G('K3')),
    ('M07 un cardio seul n est plus reconnu',
     [(AP, "return !!sess && !_estAutre(sess) && !(", "return false && !(")],
     G('S1', 'S3', 'S5')),
    ('M08 un cardio seul avec un exercice PREPARE mais non fait redevient une seance de musculation',
     [(AP, "!((sess.exs||sess.exercises||[]).some(e=>e&&(e.sets||[]).some(x=>x&&x.done)))", "!((sess.exs||sess.exercises||[]).length)")],
     G('S2', 'S4', 'S6')),
    ('M09 la provenance « ta montre » n est plus dite',
     [(AP, "const n=k.filter(x=>x.remplacee).length;", "const n=0;")],
     G('S1', 'S3', 'S5')),
    ('M10 le bloc de conseils de musculation revient sur un cardio seul',
     [(LG, "if(cadre) cadre.style.display=(typeof _estCardioSeul==='function'&&_estCardioSeul(sess))?'none':'';", "if(cadre) cadre.style.display='';")],
     G('S5', 'S6')),
    ('M11 la figurine vide revient sur la carte d un cardio seul',
     [(ST, "const _fig=_cardioSeul?'':", "const _fig=false?'':")],
     G('S1')),
    ('M12 « une serie max » est de nouveau dite apres des series reussies avec de la reserve',
     [(LG, "if(p.res<2 && p.kg > plafond*1.02){", "if(p.kg > plafond*1.02){")],
     G('R1', 'R5')),
    ('M13 UNE seule serie avec de la reserve suffit a faire taire l avertissement',
     [(LG, "if(p.res<2 && p.kg > plafond*1.02){", "if(p.res<1 && p.kg > plafond*1.02){")],
     G('R2')),
    ('M14 les series seulement PROPOSEES comptent comme faites',
     [(LG, "if(s.done && typeof _rirDeSet==='function' && _rirDeSet(s)>=1) paq[k].res++;", "if(typeof _rirDeSet==='function' && _rirDeSet(s)>=1) paq[k].res++;")],
     G('R3')),
    ('M15 la carte « type de seance » recree des series sans `done`',
     [(LG, "sets.push({kg:null,reps:x.reps||10,type:'N',rest:x.rest||120,done:false});", "sets.push({kg:null,reps:x.reps||10,type:'N',rest:x.rest||120});")],
     G('N1')),
    ('M16 Terminer n ecrit plus `done:false` : un brouillon d avant la mise a jour redevient « fait »',
     [(LG, "S.wkt.exs.forEach(ex=>(ex.sets||[]).forEach(s=>{ if(s&&!s.done)s.done=false; }));", "")],
     G('N8')),
    ('M17 « Precedent » ne lit plus les anciennes series sans `done` (performance historique disparue)',
     [(LG, "const sets=(ex.sets||[]).filter(x=>x&&x.done!==false);", "const sets=(ex.sets||[]).filter(x=>x&&x.done);")],
     G('N6')),
    ('M18 Progres ne compte plus les anciennes series sans `done` dans la charge max (performance historique disparue)',
     [(ST, "if(set.done===false||!set.kg||!set.reps||set.type==='É'||set.type==='W')return;",
       "if(!set.done||!set.kg||!set.reps||set.type==='É'||set.type==='W')return;")],
     G('N3')),
    ('M19 le bilan juge de nouveau les series non cochees',
     [(LG, "const tous=ex.sets||[], sets=tous.filter(x=>x&&x.done);", "const tous=ex.sets||[], sets=tous;")],
     G('N9', 'N14')),
    ('M20 le bilan juge de nouveau les echauffements non coches',
     [(LG, "const ech=sets.filter(x=>x&&x.type==='É');", "const ech=tous.filter(x=>x&&x.type==='É');")],
     G('N10', 'N11')),
    ('M21 le bilan ne dit plus jamais « aucune montee en charge »',
     [(LG, "&&(ech.length||!tous.some(x=>x&&x.type==='É')))", "&&ech.length)")],
     G('N12')),
    ('M22 la courbe de Progres ne trace plus les anciennes series sans `done` (performance historique disparue)',
     [(ST, "filter(s=>s.done!==false&&s.kg&&s.reps&&", "filter(s=>s.done&&s.kg&&s.reps&&")],
     G('N3')),
    ('M23 les paliers d echauffement se recalent de nouveau sur des charges jamais cochees',
     [(LG, "if(x&&x.done===false) return; const k=+((x||{}).kg)||0;", "const k=+((x||{}).kg)||0;")],
     G('N16', 'N18')),
    ('M24 les charges connues oublient les anciennes series sans `done` (performance historique disparue)',
     [(LG, "if(x&&x.done===false) return; const k=+((x||{}).kg)||0;", "if(!x||!x.done) return; const k=+((x||{}).kg)||0;")],
     G('N17')),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_rec1279.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2:
        res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' / ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_rec_')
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
        for f in sorted(set(x[0] for x in rempl)):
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
        print('       rouges : %s\n' % (' '.join(x.split(' ')[1] for x in rouges if x.startswith('B-REC ')) or 'aucun'))
    print('\n%d/%d tuees (conformes)' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
