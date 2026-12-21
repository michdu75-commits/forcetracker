#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — CARDIO, SYNCHRONISATION DU PROFIL ET GOOGLE SHEETS : le banc `tools/banc_cardio_synchro.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation casse UN morceau (client, restauration OU vrai Code.js) dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres (constate le 19/12/2026).
Usage : python3 tools/mut_cardio_synchro.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TR, ST, SU, CJ, LG = 'tracking.js', 'state.js', 'setup.js', 'Code.js', 'log.js'
G = lambda *c: ['B-CAUT ' + x + ' ' for x in c]

MUT = [
    ('M01 le cardio fabrique des LIGNES dans le classeur (une fausse serie « Cardio » par seance cardio)',
     [(TR, "  (sess.exs||[]).forEach(ex=>{", "  [...(sess.exs||[]),...((sess.cardio&&sess.cardio.duration)?[{name:'Cardio',sets:[{done:true,kg:0,reps:0}]}]:[])].forEach(ex=>{")], G('S4', 'S4b', 'S7'), 'CIBLE'),
    ('M02 l\'envoi du profil ECARTE les seances sans exercice (le cardio seul ne part jamais)',
     [(SU, "(S.sessions||[]).slice(0,2000), // ~8-10 ans de séances", "(S.sessions||[]).filter(s=>(s.exs||[]).length).slice(0,2000), // ~8-10 ans de séances")], G('S2', 'S3', 'S5'), 'CIBLE'),
    ('M03 la restauration IGNORE les seances du cloud sans exercice (reinstallation : le cardio seul est perdu)',
     [(ST, "    if(!c||typeof c!=='object') return;\n    if(c.id!=null){\n      const l=parId.get(String(c.id));", "    if(!c||typeof c!=='object'||!(c.exs||[]).length) return;\n    if(c.id!=null){\n      const l=parId.get(String(c.id));")], G('S5', 'S6'), 'CIBLE'),
    ('M04 le SERVEUR (vrai Code.js) ignore les seances sans exercice',
     [(CJ, "  function valide(s) { return !!s && typeof s === 'object' && !Array.isArray(s); }\n  liste.forEach(", "  function valide(s) { return !!s && typeof s === 'object' && !Array.isArray(s) && !!(s.exs || []).length; }\n  liste.forEach(")], G('S3', 'S5'), 'CIBLE'),
    ('M05 [deguisee] quand il n\'y a aucune serie, le telephone envoie QUAND MEME une ligne de remplissage au classeur',
     [(TR, "    const rows=_buildSyncRows(sess);\n    const {resp,corps:rawText}", "    const rows=_buildSyncRows(sess); if(!rows.length) rows.push({date:sess.date,exercise:'Cardio',set_num:1,type:'N',kg:'',reps:0,volume:'',rm1:'',bw:0,gender:'H',age:25});\n    const {resp,corps:rawText}")], G('S4', 'S9'), 'CIBLE'),
    ('M06 la fin de seance marque « synchronisee » MEME quand le reseau a echoue (la file de reprise est desarmee)',
     [(LG, "    if(res&&res.ok){\n      sess.synced=true;   // LOT 3", "    if(res){\n      sess.synced=true;   // LOT 3")], G('S9a'), 'GARDE'),
    ('M07 la restauration remplace la seance cardio par une version SANS son bloc cardio (calories seules)',
     [(ST, "    if(c.id!=null){\n      const l=parId.get(String(c.id));\n      if(!l){ out.push(c); parId.set(String(c.id),c); ajoutees++; return; }",
           "    if(c.id!=null){\n      const l=parId.get(String(c.id));\n      if(!l){ if(!(c.exs||[]).length&&c.cardio){ c=Object.assign({},c); delete c.cardio; } out.push(c); parId.set(String(c.id),c); ajoutees++; return; }")], G('S5', 'S6'), 'CIBLE'),
    ('M08 [negatif] un commentaire du lot est reformule — rien ne doit rougir',
     [(SU, "/* ☁️ Sessions — LOT 3 / CL (28/09/2026) : UNION, plus « la liste la plus longue gagne ».", "/* ☁️ Sessions — LOT 3 / CL (28/09/2026) : UNION, et plus « la liste la plus longue gagne ».")], [], 'NEGATIF'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_cardio_synchro.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_cs_')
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
    for nom, rempl, attendus, nature in MUT:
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
        if nature == 'NEGATIF':
            ok = rc == 0 and not rouges
        else:
            manquants = [w for w in attendus if not any(r.startswith(w) for r in rouges)]
            ok = rc == 1 and not manquants
        conformes += ok
        print('  %s %s -> %s  [%s]' % ('TUEE      ' if ok and nature != 'NEGATIF' else ('CONFORME  ' if ok else 'SURVIVANTE'), nom[:60], res, 'code %d' % rc))
        if nature != 'NEGATIF' and not ok:
            print('       temoin(s) attendu(s) reste(s) VERT(S) : %s' % ' · '.join([w for w in attendus if not any(r.startswith(w) for r in rouges)]))
        if rc == 2:
            print('       PLANTAGE : ce n\'est pas un verdict')
        print('       rouges : %s\n' % (' · '.join(re.sub(r' (⭐|—|:|\().*', '', x)[:24] for x in rouges) or 'aucun'))
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
