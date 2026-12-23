#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — SEANCE-B4-RECHERCHE-01 : le banc `tools/banc_recherche_tolerante.js` (tolerance aux fautes de frappe, un filet SOUS le vide, jamais de selection automatique) sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation retire ou deplace UN morceau du correctif dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict (il dit pourquoi). Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres et le navigateur ne demarre plus (constate le 19/12/2026).
Usage : python3 tools/mut_recherche_tolerante.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LG = 'log.js'
G = lambda *c: ['B-RT ' + x + ' ' for x in c]

MUT = [
    ('M01 le filet est desactive (aucune suggestion n est jamais calculee)',
     [(LG, "try{ _sugg=_exSuggerer(qn,all); }catch(e){ _sugg=[]; }", "try{ _sugg=[]; }catch(e){ _sugg=[]; }")],
     G('T1', 'T8', 'T10', 'T12a'), 'GARDE'),
    ('M02 le filet agit AUSSI quand il y a des resultats (plus « seulement sous le vide »)',
     [(LG, "let _sugg=[]; if(_vide){ try{", "let _sugg=[]; { try{")],
     G('T5'), 'GARDE'),
    ('M03 le plafond de 8 lignes est retire',
     [(LG, "return _exDedup(out.map(x=>x.e)).slice(0,8);", "return _exDedup(out.map(x=>x.e));")],
     G('T7'), 'GARDE'),
    ('M04 le seuil est desserre d un cran (mots de 4 a 8 lettres : distance 2)',
     [(LG, "function _exTolMot(len){ return len<=3?0:(len<=8?1:2); }", "function _exTolMot(len){ return len<=3?0:(len<=8?2:3); }")],
     G('T3'), 'GARDE'),
    ('M05 le seuil est resserre d un cran (plus aucune tolerance pour les mots de 4 a 8 lettres)',
     [(LG, "function _exTolMot(len){ return len<=3?0:(len<=8?1:2); }", "function _exTolMot(len){ return len<=3?0:(len<=8?0:1); }")],
     G('T1', 'T12a'), 'GARDE'),
    ('M06 la selection automatique est reintroduite (le champ prend le nom de la 1re suggestion)',
     [(LG, "    list.innerHTML=_html||'<div style=\"padding:20px;text-align:center;color:var(--t3);\">Aucun résultat</div>';\n    /* 🔎 ft-v1168",
           "    if(_sugg.length){ document.getElementById('ex-search').value=_sugg[0].n; }\n    list.innerHTML=_html||'<div style=\"padding:20px;text-align:center;color:var(--t3);\">Aucun résultat</div>';\n    /* 🔎 ft-v1168")],
     G('T4'), 'GARDE'),
    ('M07 la recolte des recherches vides ne compte plus une recherche rattrapee par le filet',
     [(LG, "if(_vide && typeof _signalerRechercheVide==='function') _signalerRechercheVide(q,'exercice');", "if(_vide && !_sugg.length && typeof _signalerRechercheVide==='function') _signalerRechercheVide(q,'exercice');")],
     G('T11'), 'GARDE'),
    ('M08 un dedoublonnage trop agressif cache des variantes (liste reduite a 2 lignes)',
     [(LG, "return _exDedup(out.map(x=>x.e)).slice(0,8);", "return _exDedup(out.map(x=>x.e)).slice(0,2);")],
     G('T8'), 'GARDE'),
    ('M09 le pluriel n est plus neutralise (un pluriel AVEC faute devient distance 2)',
     [(LG, "function _exStem(w){ return (w.length>3&&/[sx]$/.test(w))?w.slice(0,-1):w; }", "function _exStem(w){ return w; }")],
     G('T10'), 'GARDE'),
    ('M10 la requete collee n est plus comparee au nom colle',
     [(LG, "    if(qc.length>=5){ const t=_exTolMot(qc.length);", "    if(false){ const t=_exTolMot(qc.length);")],
     G('T10'), 'GARDE'),
    # M11 et M13 : RETIREES le 20/12 (R30). Mesurees SURVIVANTES : le departage « nom avant groupe » et le « pluriel pur a 0,25 » etaient redondants avec l ecart de longueur et la place du mot ; le code correspondant a ete supprime, pas protege par un test artificiel.
    ('M12 le pluriel n ouvre plus le morceau de mot (« abdos » ne propose plus rien)',
     [(LG, "    if(ws!==w&&m.indexOf(ws)>=0) return 0.5;\n", "")],
     G('T14'), 'GARDE'),
    ('M14 l ecart de longueur du mot n est plus compte (« sqaut » : Sauts a la Corde repasse devant Squat)',
     [(LG, "(a.s-b.s)||(a.l-b.l)||(a.p-b.p)||", "(a.s-b.s)||(a.p-b.p)||")],
     G('T15'), 'GARDE'),
    ('M15 la place du mot tape dans le nom n est plus comptee (« sqaut » : Belt Squat repasse devant Squat a la Barre)',
     [(LG, "(a.l-b.l)||(a.p-b.p)||((usage[b.e.n]||0)-(usage[a.e.n]||0))", "(a.l-b.l)||((usage[b.e.n]||0)-(usage[a.e.n]||0))")],
     G('T15'), 'GARDE'),
    ('M16 l usage de la personne ne departage plus a egalite',
     [(LG, "(a.p-b.p)||((usage[b.e.n]||0)-(usage[a.e.n]||0))", "(a.p-b.p)||0")],
     G('T18'), 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_recherche_tolerante.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_rt_')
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
