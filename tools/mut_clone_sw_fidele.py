#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🧬 CONTRÔLE NÉGATIF du banc « clone fidèle » (OUTIL-CLONE-01) : chaque protection du prologue et de la simulation IA est
retirée à tour de rôle ; le banc DOIT rougir. Un vert qui ne sait pas rougir ne protège rien (règle d'or 17).

    python3 tools/mut_clone_sw_fidele.py [<commit>]      # la référence est GÉNÉRÉE par le harnais (partage, puis distincte) ; ~35 s par mutant

Les mutants qui exigent une mise à jour réelle (suppression de tiroirs d'une ancienne version) sont dans tools/mut_clone_maj.py.
Un mutant « ÉQUIVALENT » est écrit AVEC sa raison : il ne peut pas être observé par ce banc (il l'est par le banc de mise à jour)."""
import os, re, shutil, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = sys.argv[1] if len(sys.argv) > 1 else subprocess.run(['git', '-C', RACINE, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
SRC = tempfile.mkdtemp(prefix='mutref-')   # référence GÉNÉRÉE ici (mode partage), jamais le clone/ du dépôt : il peut être d'un ancien générateur
subprocess.run(['python3', os.path.join(RACINE, 'tools', 'clone_build.py'), REF, '--mode', 'partage', '--sortie', SRC, '--sans-banc'], check=True, capture_output=True)

# (id, fichier, ancien, nouveau, témoin attendu rouge)
MUTANTS = [
    ('M01 requêtes non ramenées à la racine', 'sw.js', "if (type !== 'fetch') return AEL(type, fn, opts);", "return AEL(type, fn, opts);", ['P5', 'P20']),
    ('M02 recherche de cache GLOBALE (cherche aussi dans la production)', 'sw.js', "if (k.indexOf(PFX) !== 0) continue; ", "", ['P9']),
    ('M04 messages envoyés à TOUTES les fenêtres de l\'origine', 'sw.js', ".filter(c => c.url.indexOf(SCOPE) === 0)", "", ['P8']),
    ('M06 garde « échec fermé » retirée', 'sw.js', "if (self.caches === RC || caches === RC || self.clients === RCL) throw new Error('isolation non appliquée');", "", ['P24']),
    ('M07 chaînes du précache non ramenées à la racine', 'sw.js', "if (!PROPRES.has(rel)) return new URL(rel + a.search, ROOT).href;", "", ['P4']),
    ('M08 préfixe non appliqué à l\'ouverture des tiroirs', 'sw.js', "open: async (n) => wrap(await RC.open(PFX + n)),", "open: async (n) => wrap(await RC.open(n)),", ['P2']),
    ('M09 constantes de préfixe divergentes (page ≠ service worker)', 'sw.js', 'const PFX = "cl-"', 'const PFX = "cx-"', ['P11']),
    ('M11 la réponse simulée répond à TOUTE action', 'index.html', "corps.action === 'importProgram'", "!!corps.action", ['P14']),
    ('M12 la réponse simulée ne répond plus', 'index.html', "if (IA && !permis(u)", "if (false && !permis(u)", ['P13', 'P15']),
    ('M13 diagnostic visible des tiroirs absent', 'index.html', "d.textContent = 'tiroirs : '", "d.textContent = 'x : '", ['P17']),
    ('M14 octets du sw.js réel altérés', 'sw.js', None, None, ['P10']),   # ajoute « //x » à la fin
]
# Mutant sur le SITE (hors clone) : la simulation apparaît dans un fichier applicatif
MUT_SITE = ('M10 trace de la simulation dans un fichier applicatif HORS clone', 'constants.js::RÉPONSE SIMULÉE', ['P16'])
EQUIVALENTS = [
    ('M03 `keys` non filtré', "le `delete` préfixé rend l'écriture inoffensive tant qu'aucun tiroir `cl-` d'une ANCIENNE version n'existe : observable seulement par la mise à jour réelle (tools/mut_clone_maj.py)"),
    ('M05 `delete` non préfixé', "idem : ne supprime un tiroir de production que si un tiroir `cl-` ancien est purgé à l'activation : tools/mut_clone_maj.py"),
]


def banc(surcouche, extra=()):
    p = subprocess.run(['node', os.path.join(RACINE, 'tools', 'banc_clone_sw_fidele.js'), '--mode', 'partage', '--ref', REF, '--surcouche', surcouche] + list(extra),
                       capture_output=True, text=True, cwd=RACINE)
    rouges = re.findall(r'ROUGE (P\d+)', p.stdout)
    t = re.search(r'──── (\d+ OK / \d+ rouge) ────', p.stdout)
    return p.returncode, rouges, (t.group(1) if t else 'INTERROMPU'), p.stdout


def main():
    rc, rouges, total, sortie = banc(SRC)
    print('référence : %s (attendu : 0 rouge)' % total)
    if rc != 0:
        print(sortie[-2000:]); sys.exit('la référence n\'est pas verte : aucun mutant n\'est interprétable')
    fautes = 0
    for (nom, fic, ancien, nouveau, attendus) in MUTANTS:
        tmp = tempfile.mkdtemp(prefix='mutclone-')
        try:
            shutil.copytree(SRC, tmp, dirs_exist_ok=True)
            p = os.path.join(tmp, fic); s = open(p, encoding='utf-8').read()
            if ancien is None:
                s2 = s + '\n//x'
            else:
                if s.count(ancien) != 1:
                    print('✗ %s : ANCRE introuvable ou non unique (%d) — le mutant ne mord pas' % (nom, s.count(ancien))); fautes += 1; continue
                s2 = s.replace(ancien, nouveau)
            open(p, 'w', encoding='utf-8').write(s2)
            rc, rouges, total, sortie = banc(tmp)
            attrapes = [a for a in attendus if a in rouges]
            if rc != 0 and attrapes:
                print('✓ %s → rougit (%s)' % (nom, ', '.join(rouges)))
            else:
                print('✗ %s → NON ATTRAPÉ (rouges : %s ; attendus : %s ; %s)' % (nom, rouges, attendus, total)); fautes += 1
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    nom, mut, attendus = MUT_SITE
    rc, rouges, total, sortie = banc(SRC, ['--mutation-site', mut])
    if rc != 0 and any(a in rouges for a in attendus):
        print('✓ %s → rougit (%s)' % (nom, ', '.join(rouges)))
    else:
        print('✗ %s → NON ATTRAPÉ (%s)' % (nom, total)); fautes += 1
    # Mutants du mode « distincte » : la ceinture contre une fusion accidentelle sur la production
    ov = tempfile.mkdtemp(prefix='mutdist-')
    try:
        subprocess.run(['python3', os.path.join(RACINE, 'tools', 'clone_build.py'), REF, '--mode', 'distincte', '--sortie', ov, '--sans-banc'], check=True, capture_output=True)
        def banc_dist(d):
            p = subprocess.run(['node', os.path.join(RACINE, 'tools', 'banc_clone_sw_fidele.js'), '--mode', 'distincte', '--ref', REF, '--surcouche', d], capture_output=True, text=True, cwd=RACINE)
            return p.returncode, re.findall(r'ROUGE (P\d+)', p.stdout), p.stdout
        rc, rouges, sortie = banc_dist(ov)
        print('référence distincte : %d rouge(s)' % len(rouges))
        if rc != 0:
            print(sortie[-1500:]); sys.exit('la référence distincte n\'est pas verte')
        idx = os.path.join(ov, 'index.html'); propre = open(idx, encoding='utf-8').read()
        ancre = 'if (["michdu75-commits.github.io", "forcetracker.pages.dev"].indexOf(location.hostname) !== -1 && !'
        for nom, remplace, attendu in (('M16 ceinture de production retirée (données masquées en cas de fusion accidentelle)', 'if (false && !', 'P26'),
                                       ('M18 le miroir pages.dev retiré de la ceinture', 'if (["michdu75-commits.github.io"].indexOf(location.hostname) !== -1 && !', 'P27')):
            if propre.count(ancre) != 1:
                print('✗ %s : ANCRE introuvable (%d)' % (nom, propre.count(ancre))); fautes += 1; continue
            open(idx, 'w', encoding='utf-8').write(propre.replace(ancre, remplace))
            rc, rouges, sortie = banc_dist(ov)
            if rc != 0 and attendu in rouges:
                print('✓ %s → rougit (%s)' % (nom, ', '.join(rouges)))
            else:
                print('✗ %s → NON ATTRAPÉ (%s)' % (nom, rouges)); fautes += 1
            open(idx, 'w', encoding='utf-8').write(propre)
    finally:
        shutil.rmtree(ov, ignore_errors=True)
    for nom, raison in EQUIVALENTS:
        print('≈ %s → ÉQUIVALENT pour ce banc : %s' % (nom, raison))
    print('──── %d mutant(s) non attrapé(s) ────' % fautes)
    sys.exit(1 if fautes else 0)


main()
