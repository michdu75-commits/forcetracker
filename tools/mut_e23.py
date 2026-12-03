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
AP, IX, CS, SW, MN, LG = 'app.js', 'index.html', 'style.css', 'sw.js', 'manifest.json', 'log.js'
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
# lot B (plein écran iPhone) : chaque en-tête respecte la zone sûre ; la bande du mode jour
B_META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
B_TOPBAR = "padding:max(env(safe-area-inset-top),12px) 16px 8px;"
B_TIROIR = ".drawer-hd{padding:max(env(safe-area-inset-top),44px) 16px 14px;"
B_INSCR = ".ob-progress{display:flex;gap:8px;justify-content:center;padding:max(env(safe-area-inset-top),48px) 0 8px;}"
B_DEMO = "padding:max(env(safe-area-inset-top),8px) 12px 9px; flex-shrink:0; }"
B_MAJ = "padding:max(env(safe-area-inset-top),8px) 12px 8px; flex-shrink:0; }"
B_INSTALL = "padding:calc(env(safe-area-inset-top) + 5px) 14px 6px;"
B_ECRANS = "#root:not(.on-home):not(.maj-on):not(.demo-on) .screens{margin-top:env(safe-area-inset-top,0px);}"
B_MENU = "padding:max(env(safe-area-inset-top),44px) 16px 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;"
B_BANDE = "#root.light-mode::before{content:'';position:fixed;top:0;left:0;right:0;height:env(safe-area-inset-top,0px);background:#0C0C0E;z-index:99999;pointer-events:none}\n"
B_RACINE = "#root{display:flex;flex-direction:column;height:100dvh;"
B_TOAST = "#toast{position:absolute;top:100px;"
# lot B (plein écran Android) : le manifeste et la définition d'« installée » (app.js + détection précoce d'index.html)
B_MAN = '  "display": "standalone",\n  "display_override": ["fullscreen"],\n'
B_APPSTD = "function _isStandalone(){return window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches||!!navigator.standalone;}"
B_IXSTD = "var isStandalone=!!navigator.standalone||window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;"
# lot B (la ligne de séance) : l'UNIQUE ligne de log.js (`_garderLigneVisible`, accordée par Claude N°2 — D-193) : le seuil suit le vrai bas de l'en-tête
B_HAUT = "haut=hr&&hr.height>0?hr.bottom+17:96;"
B_MARGE = "hr.bottom+17"
B_SELECT = "document.querySelector('#root.on-log.seance-on .topbar')"
# lot B (la ligne d'aide Android — arbitrage du coordinateur, 03/12/2026) : `_pleinEcranAndroid` et son emploi dans `showHelp` (screens.js)
SC = 'screens.js'
B_PEA = "function _pleinEcranAndroid(){try{return /Android/i.test(navigator.userAgent)&&window.matchMedia('(display-mode: fullscreen)').matches;}catch(e){return false;}}"
B_LIGNE = "[{i:'🕐',t:'En plein écran, glisse depuis le haut pour voir l\\'heure.'}]"
B_TIPS = "const tips=(screen==='home'&&_pleinEcranAndroid())?" + B_LIGNE + ".concat(data.tips):data.tips;"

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
    # ── lot B (iPhone) : le plein écran. Chaque mutation REMET le défaut qu'un en-tête collé sous l'heure ferait voir ──
    ('B01 ⛔⛔ l\'en-tête de l\'Accueil ignore la zone sûre (12 px en dur) : le titre et les boutons passent SOUS l\'heure',
     [(CS, B_TOPBAR, "padding:12px 16px 8px;")], 'GARDE', ('ecran', 'B1')),
    ('B02 ⛔⛔ l\'en-tête du tiroir ignore la zone sûre (44 px en dur) : « Mon profil » passe sous l\'heure',
     [(CS, B_TIROIR, ".drawer-hd{padding:44px 16px 14px;")], 'GARDE', ('ecran', 'B1')),
    ('B03 ⛔⛔ les points de l\'inscription ignorent la zone sûre (48 px en dur) : ils passent sous l\'heure',
     [(CS, B_INSCR, ".ob-progress{display:flex;gap:8px;justify-content:center;padding:48px 0 8px;}")], 'GARDE', ('ecran', 'B1')),
    ('B04 ⛔ le bandeau du mode démo ignore la zone sûre (8 px en dur)',
     [(CS, B_DEMO, "padding:8px 12px 9px; flex-shrink:0; }")], 'GARDE', ('ecran', 'B1')),
    ('B05 ⛔ le bandeau de mise à jour ignore la zone sûre (8 px en dur)',
     [(CS, B_MAJ, "padding:8px 12px 8px; flex-shrink:0; }")], 'GARDE', ('ecran', 'B1')),
    ('B06 ⛔ la barre « Installation de l\'appli » ignore la zone sûre (5 px en dur)',
     [(CS, B_INSTALL, "padding:5px 14px 6px;")], 'GARDE', ('ecran', 'B1')),
    ('B07 ⛔⛔ les écrans SANS en-tête (Progrès, Nutrition, Coach, Profil) ne descendent plus de la zone sûre : leur premier élément passe sous l\'heure',
     [(CS, B_ECRANS, "#root:not(.on-home):not(.maj-on):not(.demo-on) .screens{margin-top:0;}")], 'GARDE', ('ecran', 'B1')),
    ('B08 ⛔⛔ l\'en-tête du MENU (Réglages) ignore la zone sûre (44 px en dur)',
     [(IX, B_MENU, "padding:44px 16px 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;")], 'GARDE', ('ecran', 'B1')),
    ('B09 ⛔⛔ la bande sombre du mode jour est retirée : l\'heure BLANCHE retombe sur un fond clair (illisible)',
     [(CS, B_BANDE, "")], 'GARDE', ('ecran', 'B3')),
    ('B10 ⛔⛔ la bande du mode jour ne suit plus la zone sûre (59 px en dur) : hors iPhone installé, une bande sombre apparaît en haut de l\'écran',
     [(CS, B_BANDE, B_BANDE.replace("height:env(safe-area-inset-top,0px)", "height:59px"))], 'GARDE', ('ecran', 'B3')),
    ('B11 ⛔ la bande passe SOUS le contenu (z-index 1)',
     [(CS, B_BANDE, B_BANDE.replace("z-index:99999", "z-index:1"))], 'GARDE', ('ecran', 'B3')),
    ('B12 ⛔⛔ la bande est posée aussi la NUIT (le sélecteur ne demande plus le mode jour)',
     [(CS, B_BANDE, B_BANDE.replace("#root.light-mode::before", "#root::before"))], 'GARDE', ('ecran', 'B3')),
    ('B13 ⛔⛔⛔ la méta iPhone revient à `black` : plus d\'affichage immersif, et AUCUN autre témoin ne le dirait (R30)',
     [(IX, B_META, '<meta name="apple-mobile-web-app-status-bar-style" content="black">')], 'GARDE', ('pur', None)),
    ('B14 ⛔⛔⛔ la racine de l\'app est RACCOURCIE de la zone sûre : le bouton central « + » monte de 59 px (règle d\'or #9)',
     [(CS, B_RACINE, "#root{display:flex;flex-direction:column;height:calc(100dvh - env(safe-area-inset-top,0px));")], 'GARDE', ('ecran', 'B2')),
    ('B15 ⛔ la bande retient les appuis (`pointer-events:none` retiré) : les 59 px du haut ne répondent plus',
     [(CS, B_BANDE, B_BANDE.replace("pointer-events:none", "pointer-events:auto"))], 'GARDE', ('ecran', 'B3')),
    ('B16 ⛔ la bande n\'a plus la couleur de la barre d\'état (rouge au lieu de #0C0C0E)',
     [(CS, B_BANDE, B_BANDE.replace("background:#0C0C0E", "background:#FF0000"))], 'GARDE', ('ecran', 'B3')),
    ('B17 ⛔ le message temporaire (toast) s\'affiche à 20 px du haut : sous l\'heure',
     [(CS, B_TOAST, "#toast{position:absolute;top:20px;")], 'GARDE', ('ecran', 'B1')),
    # ── plein écran Android : le manifeste, puis les DEUX endroits qui disent « installée » ──
    ('B18 ⛔⛔ le manifeste ne demande plus le plein écran (`display_override` retiré) : l\'app reste avec ses barres',
     [(MN, B_MAN, '  "display": "standalone",\n')], 'GARDE', ('pur', None)),
    ('B19 ⛔⛔ le manifeste perd son repli : `display` devient `fullscreen` — un navigateur qui ignore `display_override` ne sait plus quoi faire',
     [(MN, B_MAN, '  "display": "fullscreen",\n  "display_override": ["fullscreen"],\n')], 'GARDE', ('pur', None)),
    ('B20 ⛔ le manifeste demande `standalone` en premier (au lieu du plein écran) : la promesse du lot n\'est plus tenue',
     [(MN, B_MAN, '  "display": "standalone",\n  "display_override": ["standalone"],\n')], 'GARDE', ('pur', None)),
    ('B21 ⛔⛔⛔ `_isStandalone()` (app.js) ne reconnaît plus le plein écran : l\'app installée propose… de s\'installer (inscription, invitation)',
     [(AP, B_APPSTD, "function _isStandalone(){return window.matchMedia('(display-mode:standalone)').matches||!!navigator.standalone;}")], 'GARDE', ('ecran', 'B5')),
    ('B22 ⛔⛔ la détection précoce (index.html) ne reconnaît plus le plein écran : deux définitions d\'« installée » qui divergent (R2)',
     [(IX, B_IXSTD, "var isStandalone=!!navigator.standalone||window.matchMedia('(display-mode:standalone)').matches;")], 'GARDE', ('ecran', 'B5')),
    ('B23 ⛔⛔ `_isStandalone()` ne reconnaît plus que le plein écran : l\'app en `standalone` (Firefox, ancien Android) se croit dans un navigateur',
     [(AP, B_APPSTD, "function _isStandalone(){return window.matchMedia('(display-mode: fullscreen)').matches||!!navigator.standalone;}")], 'GARDE', ('ecran', 'B5')),
    # ── la ligne de séance : `_garderLigneVisible` (log.js) ──
    ('B24 ⛔⛔⛔ le seuil de la ligne de séance revient à 96 en dur : sur iPhone en plein écran, la ligne qu\'on tape reste 30 px SOUS l\'en-tête',
     [(LG, B_HAUT, "haut=96;")], 'GARDE', ('ecran', 'B4')),
    ('B25 ⛔⛔ la marge d\'avant disparaît (+17 → +0) : sans zone sûre, le seuil n\'est plus 96 mais 79 — la ligne colle l\'en-tête',
     [(LG, B_MARGE, "hr.bottom+0")], 'GARDE', ('ecran', 'B4')),
    ('B26 ⛔ la marge est trop grande (+17 → +40) : sans zone sûre, le seuil n\'est plus 96 mais 119 — on perd de la place pour rien',
     [(LG, B_MARGE, "hr.bottom+40")], 'GARDE', ('ecran', 'B4')),
    ('B27 ⛔⛔ le repli disparaît (plus de test de hauteur) : en-tête masqué ou de hauteur 0, le seuil devient « 0 + marge » = 17 au lieu de 96',
     [(LG, B_HAUT, "haut=hr?hr.bottom+17:96;")], 'GARDE', ('ecran', 'B4')),
    ('B28 ⛔⛔ le seuil suit la mauvaise boîte (le bloc de séance, bas 71, au lieu de l\'en-tête entier, bas 79) : décalage de 8 px, sans zone sûre',
     [(LG, B_SELECT, "document.querySelector('#root.on-log.seance-on .topbar .tb-seance')")], 'GARDE', ('ecran', 'B4')),
    ('B29 ⛔ le sélecteur ne trouve plus l\'en-tête : le repli à 96 masque le défaut sur iPhone en plein écran',
     [(LG, B_SELECT, "document.querySelector('#root.on-log.seance-on .topbarX')")], 'GARDE', ('ecran', 'B4')),
    # ── la ligne d'aide Android : « En plein écran, glisse depuis le haut pour voir l'heure. » (aide « ? » de l'Accueil, plein écran Android seulement) ──
    ('B30 ⛔⛔ la condition « Android » (User-Agent) est retirée : un ordinateur en plein écran (F11) affiche un geste « depuis le haut » qui n\'existe pas',
     [(SC, B_PEA, B_PEA.replace("/Android/i.test(navigator.userAgent)&&", ""))], 'GARDE', ('ecran', 'B7')),
    ('B31 ⛔⛔ la condition « plein écran » devient « installée » (`standalone`) : la ligne s\'affiche sur Android installé SANS plein écran (barre visible) — et jamais en plein écran',
     [(SC, B_PEA, B_PEA.replace("(display-mode: fullscreen)", "(display-mode: standalone)"))], 'GARDE', ('ecran', 'B7')),
    ('B32 ⛔⛔ la ligne n\'est jamais ajoutée (`tips` = les entrées d\'avant) : en plein écran Android, la barre d\'état reste cachée sans un mot',
     [(SC, B_TIPS, "const tips=data.tips;")], 'GARDE', ('ecran', 'B7')),
    ('B33 ⛔ la ligne est ajoutée à l\'aide de TOUS les écrans (le test de l\'Accueil est retiré) : Séance, Progrès, Nutrition, Coach et Profil la répètent',
     [(SC, B_TIPS, B_TIPS.replace("screen==='home'&&", ""))], 'GARDE', ('ecran', 'B7')),
    ('B34 ⛔ la ligne est posée EN DERNIER (après 21 entrées) : en plein écran, on ne la voit qu\'en faisant défiler toute l\'aide',
     [(SC, B_TIPS, B_TIPS.replace(B_LIGNE + ".concat(data.tips)", "data.tips.concat(" + B_LIGNE + ")"))], 'GARDE', ('ecran', 'B7')),
    ('B35 ⛔⛔ la ligne REMPLACE la première entrée de l\'aide au lieu de s\'ajouter : l\'explication du cardio disparaît pour les utilisateurs Android en plein écran',
     [(SC, B_TIPS, B_TIPS.replace(".concat(data.tips)", ".concat(data.tips.slice(1))"))], 'GARDE', ('ecran', 'B7')),
    ('B36 ⛔⛔ les deux conditions sont jointes par OU : la ligne s\'affiche sur tout Android (même dans un navigateur) ET sur tout plein écran (ordinateur compris)',
     [(SC, B_PEA, B_PEA.replace("&&window.matchMedia", "||window.matchMedia"))], 'GARDE', ('ecran', 'B7')),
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
