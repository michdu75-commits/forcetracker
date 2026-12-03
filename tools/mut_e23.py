#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — E23 (03/12/2026 : l'ecran de lancement unique et le plein ecran) : les temoins E23-* savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT (ou retire une protection) ; le banc `tools/banc_e23.js` doit alors rougir AU MOINS UNE fois. Une mutation qui laisse
le banc vert = un temoin qui ne protege rien (R17 / R35 : « un scenario qui ne peut pas rougir ne mesure rien, il rassure »). Point de depart : 0 rouge sur
l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE (jamais un faux vert).
Chaque mutation dit dans QUELLE partie du banc elle doit etre vue : ('pur', None) source seule (instantane) · ('ecran', 'A1|A3|…') — E23_SEUL.
Usage : python3 tools/mut_e23.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=T01 : une mutation · MUT_SANS_BASE=1 : sauter le point de depart)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_e23.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, IX, CS, SW = 'app.js', 'index.html', 'style.css', 'sw.js'
IMAGE = 'lancement-milo.webp'
AJOUT_OCTET = '<<AJOUT D\'UN OCTET>>'      # mutation BINAIRE : l'image n'est plus celle qui a ete fournie

# ── ancres (le texte EXACT du code sain) ──
A_APPEL = "if(typeof window._ftSplashPret==='function') window._ftSplashPret();   // E23 : l'Accueil est dessiné, fin de l'écran de lancement (index.html, script de tête)\n"
A_GOHOME = "goScreen('home', document.getElementById('nb-home'));\n"
H_FLAG = "try{if(localStorage.getItem('ft4_just_updated')==='1')return;}catch(e){}"
H_COMPTE = "function compte(e){var t=e&&e.target;if(t&&t.tagName==='SCRIPT'&&t.src){n++;arc(.85*Math.min(n,12)/12);}}"
H_ECOUTE = "document.addEventListener('load',compte,true);document.addEventListener('error',compte,true);"
H_PRET = "arc(1);H.classList.add('ft-pret');"
H_LOAD = "window.addEventListener('load',function(){window._ftSplashPret();});"
H_HUIT = "setTimeout(function(){window._ftSplashPret();},8000);"
H_RETRAIT = "setTimeout(function(){var s=document.getElementById('ft-splash');if(s&&s.parentNode)s.parentNode.removeChild(s);},450);"
H_CY = '<circle id="ft-arc" cx="384" cy="1313.5" r="18.75"'
C_CADRE = "aspect-ratio:768/1376;height:max(100%,calc(100vw*1376/768))}"
C_ENTIER = "@media (min-aspect-ratio:62/100){#ft-splash .fts-cadre{height:100%;"
C_BOOT = "html.ft-boot #ft-splash{display:block}"
C_Z = "z-index:100000;background:#0B0906;"
C_PRET = "html.ft-pret #ft-splash{opacity:0;pointer-events:none}"
S_PRECACHE = "  './lancement-milo.webp',   // E23 : l'écran de lancement (une IMAGE : jamais bloquante pour l'installation — voir CORE_ESSENTIEL ; précachée pour qu'il s'affiche aussi hors ligne)\n"

# (nom, [(fichier, avant, apres)], attendu, (partie, scenarios))
MUT = [
    # ── lot A : l'ecran de lancement ──
    ('A01 ⛔⛔ le DRAPEAU de redémarrage de mise à jour n\'est plus lu : l\'écran de lancement rejoue au redémarrage (le second logo)',
     [(IX, H_FLAG, "")], 'GARDE', ('ecran', 'A5')),
    ('A02 ⛔⛔ l\'appel de fin d\'`app.js` est retiré : l\'écran ne part plus qu\'au « load » de la page (le défaut d\'un écran qui attend inutilement)',
     [(AP, A_APPEL, "")], 'GARDE', ('ecran', 'A1')),
    ('A03 ⛔⛔ l\'appel de fin est posé AVANT `goScreen` : l\'écran part sur un Accueil pas encore dessiné',
     [(AP, A_GOHOME + A_APPEL, A_APPEL + A_GOHOME)], 'GARDE', ('ecran', 'A1')),
    ('A04 ⛔⛔ une DURÉE MINIMALE d\'une seconde est remise avant la sortie (l\'ancien écran à durée fixe)',
     [(IX, H_PRET, "arc(1);setTimeout(function(){H.classList.add('ft-pret');},1000);")], 'GARDE', ('ecran', 'A1')),
    ('A05 ⛔ la sortie ne retient plus les appuis… mais ne les relâche pas : `pointer-events:none` est retiré de la sortie',
     [(CS, C_PRET, "html.ft-pret #ft-splash{opacity:0}")], 'GARDE', ('ecran', 'A1')),
    ('A06 ⛔ l\'élément n\'est plus RETIRÉ de la page (une couche invisible reste par-dessus l\'app)',
     [(IX, H_RETRAIT, "")], 'GARDE', ('ecran', 'A1')),
    ('A07 ⛔ l\'écran est posé SOUS l\'app (z-index bas) : on voit l\'app se construire par-dessus',
     [(CS, C_Z, "z-index:5;background:#0B0906;")], 'GARDE', ('ecran', 'A1')),
    ('A08 ⛔⛔ l\'anneau ignore les événements des scripts (aucun pas : il saute de zéro à 100 %)',
     [(IX, H_COMPTE, "function compte(e){}")], 'GARDE', ('ecran', 'A3')),
    ('A09 ⛔⛔ l\'écouteur est posé sur `window` au lieu de `document` (mesuré : l\'événement `load` d\'un script ne remonte jamais jusqu\'à `window` — l\'anneau ne bougerait pas)',
     [(IX, H_ECOUTE, "window.addEventListener('load',compte,true);window.addEventListener('error',compte,true);")], 'GARDE', ('ecran', 'A3')),
    ('A10 ⛔⛔ le garde-fou du « load » est retiré : le code de l\'app échoue, l\'écran reste jusqu\'à la minuterie (8 s)',
     [(IX, H_LOAD, "")], 'GARDE', ('ecran', 'A4')),
    ('A11 ⛔⛔ la minuterie de 8 s est retirée : un script qui ne finit jamais garde l\'écran POUR TOUJOURS',
     [(IX, H_HUIT, "")], 'GARDE', ('ecran', 'A4')),
    ('A12 ⛔ le retrait de la page oublie la minuterie de 450 ms… et celle de 8 s : ni retrait ni garde-fou final',
     [(IX, H_HUIT, ""), (IX, H_LOAD, "")], 'GARDE', ('ecran', 'A4')),
    ('A13 ⛔⛔ le rapport de l\'image n\'est plus imposé (`aspect-ratio` retiré) : le cadre s\'écrase',
     [(CS, C_CADRE, "height:max(100%,calc(100vw*1376/768))}")], 'GARDE', ('ecran', 'A6')),
    ('A14 ⛔ le « cover » est perdu (`height:100%` seul) : à 375×667 un liseré sombre apparaît sur les côtés',
     [(CS, C_CADRE, "aspect-ratio:768/1376;height:100%}")], 'GARDE', ('ecran', 'A6')),
    ('A15 ⛔ l\'image n\'est plus montrée ENTIÈRE sur tablette / paysage (la règle de pleine hauteur est retirée)',
     [(CS, C_ENTIER, "@media (min-aspect-ratio:62/100){#ft-splash .fts-cadre{")], 'GARDE', ('ecran', 'A6')),
    ('A16 ⛔⛔ l\'anneau n\'est plus posé sur son emplacement (13,5 unités plus haut)',
     [(IX, H_CY, '<circle id="ft-arc" cx="384" cy="1300" r="18.75"')], 'GARDE', ('ecran', 'A6')),
    ('A17 ⛔⛔ l\'image est retirée du précache du service worker : hors ligne, l\'écran de lancement n\'a plus d\'image',
     [(SW, S_PRECACHE, "")], 'GARDE', ('ecran', 'A7')),
    ('A18 ⛔⛔ l\'écran de lancement DÉPLACE le bouton central « + » pendant qu\'il est affiché (règle d\'or #9)',
     [(CS, C_BOOT, C_BOOT + "\nhtml.ft-boot #nb-log{transform:translateY(-6px)}")], 'GARDE', ('ecran', 'A8')),
    ('A19 ⛔⛔⛔ l\'IMAGE n\'est plus celle qui a été fournie (un octet de plus : réencodage, recompression, remplacement)',
     [(IMAGE, AJOUT_OCTET, "")], 'GARDE', ('pur', None)),
]

BANC = os.path.join('tools', 'banc_e23.js')


def banc(arbre, spec):
    env = dict(os.environ, TZ='Europe/Paris')
    partie, seul = spec if spec != 'tout' else ('tout', None)
    arg = [] if partie == 'tout' else [partie]
    if seul:
        env['E23_SEUL'] = seul
    try:
        r = subprocess.run(['node', BANC] + arg, cwd=arbre, capture_output=True, text=True, timeout=900, env=env)
    except subprocess.TimeoutExpired:
        return ['DELAI : le scenario ne finit pas (une page suspendue est un defaut vu, pas un vert)'], '?'
    out = r.stdout + r.stderr
    rouges = [l.strip()[:150] for l in out.split('\n') if 'ROUGE' in l or 'PLANTAGE' in l]
    if r.returncode not in (0, 1) and not rouges:
        rouges = ['PLANTAGE (code %d)' % r.returncode]
    ok = re.search(r'(\d+) OK / (\d+) rouge', out)
    return rouges, (ok.group(0) if ok else '?')


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_e23_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
    for d in ('exercises', 'anatomy', 'muscles'):
        if os.path.isdir(os.path.join(SRC, d)) and not os.path.exists(os.path.join(a, d)):
            os.symlink(os.path.join(SRC, d), os.path.join(a, d))
    return tmp, a


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    seul = os.environ.get('MUT_SEUL')
    if not os.environ.get('MUT_SANS_BASE'):
        tmp0, a0 = cloner()
        rouges, bilan = banc(a0, 'tout')
        shutil.rmtree(tmp0, ignore_errors=True)
        if rouges:
            print('  !! ARBRE SAIN DEJA ROUGE — controle refuse :', rouges[:3]); return 1
        print('  arbre sain : 0 rouge (%s) — point de depart valide\n' % bilan)
    conformes = total = 0
    for nom, remplacements, attendu, spec in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        if seul and not nom.startswith(seul):
            continue
        total += 1
        tmp, arbre = cloner()
        invalide = []
        textes = {}
        for f, av, ap in remplacements:
            chemin = os.path.join(arbre, f)
            if av == AJOUT_OCTET:                     # mutation binaire : on AJOUTE un octet
                with open(chemin, 'ab') as fh:
                    fh.write(b'\x00')
                continue
            if f not in textes:
                textes[f] = open(chemin, encoding='utf-8').read()
            if textes[f].count(av) != 1:
                invalide.append('%s:%s (x%d)' % (f, av[:60], textes[f].count(av)))
            else:
                textes[f] = textes[f].replace(av, ap, 1)
        if invalide:
            print('  INVALIDE  %s (ancre absente ou multiple : %s)' % (nom, invalide)); shutil.rmtree(tmp, ignore_errors=True); continue
        for f, s in textes.items():
            open(os.path.join(arbre, f), 'w', encoding='utf-8').write(s)
        rouges, bilan = banc(arbre, spec)
        obtenu = 'GARDE' if rouges else 'OK'
        ok = obtenu == attendu; conformes += ok
        print('  %s  %-120s %-6s %2d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0][:90] if rouges else ''))
        sys.stdout.flush()
        if os.environ.get('MUT_DETAIL'):
            for r in rouges:
                print('        ·', r)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n  %d / %d mutations conformes (le banc rougit à chaque défaut remis)' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    sys.exit(main())
