#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — M-05 (06/12/2026) : les temoins de tools/banc_m05.js savent-ils ROUGIR quand on casse le compteur d'audit des sauvegardes (suppressions volontaires · zone de recuperation · lignes inexpliquees) ou la carte Admin qui l'affiche ?

[!!] CHAQUE MUTATION EST APPLIQUEE A UN ARBRE COPIE (liens vers l'arbre reel sauf les 2 fichiers mutables, le banc et le harnais `tests/parcours/nut_secu_p1.js`, COPIES : sinon Node suit le lien et le harnais lirait le vrai Code.js, pas le mute — BUGS.md §60). JAMAIS AU DEPOT.
Un mutant est TUE quand AU MOINS UN des temoins ATTENDUS (identifiants ci-dessous, egalite exacte du premier mot de la ligne) passe au rouge — pas « n'importe lequel ».
Un PLANTAGE du banc (sortie 2, ligne « CRASH ») ne compte PAS. Une ancre qui n'apparait pas exactement UNE fois rend le mutant INVALIDE (pas de mutant creux).
Un mutant est VOLONTAIREMENT sans effet attendu (un commentaire) : il doit rester VERT.
Usage : python3 tools/mut_m05.py [PREFIXE[,PREFIXE...]]     (MUT_DETAIL=1 : tous les rouges)
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUTABLES = ('Code.js', 'app.js')
COPIES = ('tests/parcours/nut_secu_p1.js', 'tools/banc_m05.js')

CH_SUPP = "              if (sv && c.id && sv.supp[c.id]) a.supp++;\n              else if (sv && sv.zone.vu(c)) a.zone++;\n"
CH_REGISTRE = "if (sv && c.id && sv.supp[c.id]) a.supp++;"
CH_ZONE = "else if (sv && sv.zone.vu(c)) a.zone++;"
CH_RECOMPTE = "if (!a.ens.vu(c)) {                                               // une absente déjà comptée n'est pas recomptée"
CH_INEXP_N = "if (inexp > 0) cmp.comptesAvecLignesInexpliquees++;"
CH_INEXP = "var inexp = ab.n - ab.supp - ab.zone;"
CH_PARCOMPTE = "var supp = Object.create(null), zone = _nutEnsemble_();"
CH_DECL = "supp[i] = 1; suppDeclarees++; }"
CH_LONG = "typeof i === 'string' && i.length >= 8 && !supp[i]"
CH_SERV = "var serveur = Object.create(null), suppDeclarees = 0;"
CH_PROFIL = "{ supprimes: Array.isArray(prof.foodSupprimes) ? prof.foodSupprimes : [],"
CH_ZONEK = "(data.recupNut && Array.isArray(data.recupNut.foodLog)) ? data.recupNut.foodLog : []"
CH_SORTIE = "suppressionsDeclarees: suppDeclarees };"
CH_GARDEZ = "if (r && r.l && typeof r.l === 'object') zone.ajoute(_nutCles_(r.l));"
CH_NOTE = "+ INEXPLIQUEES ;"
CH_COMM = "Lecture seule, en mémoire ; les appelants"
CH_DEC = "const dec=c.lignesAbsentesInexpliquees!==undefined;"
CH_AMB = "const amb=dec?+c.lignesAbsentesInexpliquees>0:+c.lignesDansSauvegardesAbsentesDuServeur>0;"
CH_DONT = "dont '+N(c.lignesAbsentesSupprimeesVolontairement)+"

# (nom, fichier, ancre, remplacement, temoins ATTENDUS (1er mot de la ligne), section(s) du banc, attendu 'GARDE' | 'OK')
MUT = [
    # ── le compteur (Code.js) ──
    ("M01 le registre des suppressions volontaires n'explique plus rien", 'Code.js', CH_REGISTRE, "if (false) a.supp++;", ['A3'], 'A', 'GARDE'),
    ("M02 la zone de recuperation n'explique plus rien", 'Code.js', CH_ZONE, "else if (false) a.zone++;", ['A4'], 'A', 'GARDE'),
    ("M03 l'ordre est inverse : la zone passe avant le registre (une suppression volontaire, copiee en zone, serait comptee « gardee »)", 'Code.js', CH_SUPP,
     "              if (sv && sv.zone.vu(c)) a.zone++;\n              else if (sv && c.id && sv.supp[c.id]) a.supp++;\n", ['A3', 'A4'], 'A', 'GARDE'),
    ("M04 une ligne retrouvee dans plusieurs sauvegardes est recomptee a chaque fois", 'Code.js', CH_RECOMPTE, "if (true) {", ['A2', 'A8'], 'A', 'GARDE'),
    ("M05 le nombre de comptes avec des lignes inexpliquees n'est plus compte", 'Code.js', CH_INEXP_N, "", ['A5'], 'A', 'GARDE'),
    ("M06 les inexpliquees oublient de retirer les lignes gardees en zone (la decomposition ne tombe plus juste)", 'Code.js', CH_INEXP, "var inexp = ab.n - ab.supp;", ['A5', 'A6'], 'A', 'GARDE'),
    ("M07 le registre devient COMMUN a tous les comptes (une identite de suppression d'une personne en explique une autre)", 'Code.js', CH_PARCOMPTE,
     "var supp = (this._suppG || (this._suppG = Object.create(null))), zone = _nutEnsemble_();", ['A5', 'A9'], 'A', 'GARDE'),
    ("M08 les suppressions declarees ne sont plus comptees", 'Code.js', CH_DECL, "supp[i] = 1; }", ['A7', 'A15'], 'A', 'GARDE'),
    ("M09 une identite trop courte (moins de 8 caracteres) compte comme suppression declaree", 'Code.js', CH_LONG, "typeof i === 'string' && i.length >= 1 && !supp[i]", ['A15'], 'A', 'GARDE'),
    ("M10 l'audit ECRIT une propriete (la lecture seule tombe)", 'Code.js', CH_SERV, CH_SERV + " sp.setProperty('AUDIT_TRACE', '1');", ['A11'], 'A', 'GARDE'),
    ("M11 le registre est lu au mauvais endroit du compte", 'Code.js', CH_PROFIL, "{ supprimes: Array.isArray(data.foodSupprimes) ? data.foodSupprimes : [],", ['A3', 'A7'], 'A', 'GARDE'),
    ("M12 la zone est lue sous une mauvaise cle", 'Code.js', CH_ZONEK, "(data.recup && Array.isArray(data.recup.foodLog)) ? data.recup.foodLog : []", ['A4'], 'A', 'GARDE'),
    ("M13 la reponse recopie la liste des comptes (fuite de donnee personnelle)", 'Code.js', CH_SORTIE, "suppressionsDeclarees: suppDeclarees, comptes: Object.keys(serveur) };", ['A12'], 'A', 'GARDE'),
    ("M14 une entree de zone abimee fait planter l'audit (la garde de forme est retiree)", 'Code.js', CH_GARDEZ, "zone.ajoute(_nutCles_(r.l));", ['A14'], 'A', 'GARDE'),
    ("M15 la note ne parle plus de lignes inexpliquees", 'Code.js', CH_NOTE, "+ autres ;", ['A13'], 'A', 'GARDE'),
    ("M16 (COMMENTAIRE, attendu VERT) un mot du commentaire du 4e argument est modifie", 'Code.js', CH_COMM, "Lecture seule, en memoire ; les appelants", [], 'A', 'OK'),
    # ── la carte Admin (app.js) ──
    ("M20 la carte ignore toujours la decomposition", 'app.js', CH_DEC, "const dec=false;", ['C1', 'C3'], 'C', 'GARDE'),
    ("M21 la carte garde l'avertissement « ambigues » meme quand toutes les absences ont une raison", 'app.js', CH_AMB, "const amb=+c.lignesDansSauvegardesAbsentesDuServeur>0;", ['C3'], 'C', 'GARDE'),
    ("M22 la carte affiche une decomposition meme quand le serveur n'en a pas (serveur plus ancien)", 'app.js', CH_DEC, "const dec=true;", ['C4'], 'C', 'GARDE'),
    ("M23 la carte donne le nombre de lignes gardees en zone a la place des supprimees volontairement", 'app.js', CH_DONT, "dont '+N(c.lignesAbsentesGardeesEnZone)+", ['C1'], 'C', 'GARDE'),
]


def arbre(mutations):
    """UN arbre jetable : tout est un lien vers l'arbre reel, sauf les fichiers mutables et les COPIES (banc + harnais du serveur)."""
    tmp = tempfile.mkdtemp(prefix='mut_m05_')
    for nom in os.listdir(SRC):
        if nom == '.git' or nom in MUTABLES or nom in ('tools', 'tests'):
            continue
        os.symlink(os.path.join(SRC, nom), os.path.join(tmp, nom))
    for rep in ('tools', 'tests', 'tests/parcours'):
        os.makedirs(os.path.join(tmp, rep), exist_ok=True)
        for nom in os.listdir(os.path.join(SRC, rep)):
            rel = rep + '/' + nom
            if rel in COPIES or (rep == 'tools' and rel == 'tools/banc_m05.js') or (rep == 'tests' and nom == 'parcours'):
                continue
            os.symlink(os.path.join(SRC, rep, nom), os.path.join(tmp, rep, nom))
    for rel in COPIES:
        shutil.copy2(os.path.join(SRC, rel), os.path.join(tmp, rel))
    for f in MUTABLES:
        if f in mutations:
            open(os.path.join(tmp, f), 'w', encoding='utf-8').write(mutations[f])
        else:
            shutil.copy2(os.path.join(SRC, f), os.path.join(tmp, f))
    return tmp


def syntaxe_ok(chemin):
    r = subprocess.run(['node', '-e', "new (require('vm').Script)(require('fs').readFileSync(process.argv[1],'utf8'))", chemin], capture_output=True, text=True)
    return r.returncode == 0


def banc(tmp, sections):
    r = subprocess.run(['node', 'tools/banc_m05.js'], cwd=tmp, capture_output=True, text=True, timeout=900,
                       env=dict(os.environ, TZ='Europe/Paris', M05_SEULEMENT=sections))
    out = r.stdout + r.stderr
    rouges = []
    for l in out.split('\n'):
        m = re.match(r'^\s+!!\s+(\S+)', l)
        if m:
            rouges.append((m.group(1), l.strip()[:150]))
    plante = r.returncode not in (0, 1) or 'CRASH' in out
    return rouges, plante, out


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    t0 = arbre({})
    rouges, plante, out0 = banc(t0, '')
    shutil.rmtree(t0, ignore_errors=True)
    m = re.search(r'(\d+) OK / (\d+) rouge', out0)
    if rouges or plante or not m:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', [r[1] for r in rouges[:3]], 'plantage' if plante else ''); return 1
    print('  arbre sain : 0 rouge (%s OK) — point de depart valide\n' % m.group(1))
    conformes = total = 0
    sources = {f: open(os.path.join(SRC, f), encoding='utf-8').read() for f in MUTABLES}
    for nom, fichier, ancre, remplace, attendus, sections, attendu in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        total += 1
        src = sources[fichier]
        n = src.count(ancre)
        if n != 1:
            print('  INVALIDE  %s (ancre trouvee %d fois dans %s, 1 attendue)' % (nom, n, fichier)); continue
        tmp = arbre({fichier: src.replace(ancre, remplace, 1)})
        if not syntaxe_ok(os.path.join(tmp, fichier)):
            print('  INVALIDE  %s (syntaxe cassee par la mutation)' % nom); shutil.rmtree(tmp, ignore_errors=True); continue
        rouges, plante, out = banc(tmp, sections)
        shutil.rmtree(tmp, ignore_errors=True)
        ids = [r[0] for r in rouges]
        touche = [a for a in attendus if a in ids]
        ok = (attendu == 'GARDE' and bool(touche) and not plante) or (attendu == 'OK' and not rouges and not plante)
        conformes += 1 if ok else 0
        print('  %s %s -> %d rouge(s)%s%s' % ('CONFORME    ' if ok else 'NON CONFORME', nom, len(rouges), ' (PLANTAGE : il ne prouve rien)' if plante else '',
                                           ('  [attendu parmi : %s ; rouge : %s]' % (', '.join(attendus), ', '.join(touche) or 'AUCUN')) if attendu == 'GARDE' else ''))
        for r in (rouges if os.environ.get('MUT_DETAIL') else rouges[:2]):
            print('        ' + r[1])
    print('\n  ==== %d / %d mutations conformes ====' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    sys.exit(main())
