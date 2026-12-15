#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — E23 (03/12/2026 : l'ecran de lancement unique et le plein ecran ; lot A/C reecrit le 04/12/2026 apres la recette iPhone « anneau seul, aucune image ») : les temoins E23-* savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT (ou retire une protection) ; le banc `tools/banc_e23.js` doit alors rougir AU MOINS UNE fois. Une mutation qui laisse
le banc vert = un temoin qui ne protege rien (R17 / R35 : « un scenario qui ne peut pas rougir ne mesure rien, il rassure »). Point de depart : 0 rouge sur
l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE (jamais un faux vert).
Chaque mutation dit dans QUELLE partie du banc elle doit etre vue : ('pur', None) source seule (instantane) · ('ecran', 'C2') ou ('ecran', 'A5,C4') — E23_SEUL.
Lot A/C (32 mutations) : le declenchement (A01-A04) · la sortie, dont LE DEFAUT D'ORIGINE A05 (sortie liee a l'app) · la chronologie (A06-A15) · l'image peinte et decodee (A16-A19) · le cadrage (A20-A23) · le bouton « + » (A24) · le cache (A25-A30) · l'image (A31) · l'anneau (A32). Lot B (36) : le plein ecran. Noel (N01-N20, 14/12/2026) : le choix de l'image aux bornes (mois, 15, 26, jour local, annee), le CSS, le precache et le tiroir stable, le decodage, l'octet, la chronologie identique, l'onglet.
Usage : python3 tools/mut_e23.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=T01 : une mutation · MUT_SANS_BASE=1 : sauter le point de depart)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_e23.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, IX, CS, SW, MN, LG = 'app.js', 'index.html', 'style.css', 'sw.js', 'manifest.json', 'log.js'
IMAGE = 'lancement-milo.webp'
AJOUT_OCTET = '<<AJOUT D\'UN OCTET>>'      # mutation BINAIRE : l'image n'est plus celle qui a ete fournie

# ── ancres (le texte EXACT du code sain) ──
# lot A / C : l'écran de lancement (correctif du 04/12/2026 : 100 % CSS, durée fixe, application installée seulement, image dans le tiroir stable)
H_FLAG = "if(localStorage.getItem('ft4_just_updated')!=='1'){document.documentElement.classList.add('ft-boot');"
H_NOEL = "if(d.getMonth()===11&&j>=14&&j<=26)document.documentElement.classList.add('ft-noel');"
H_INSTALLEE = "if(isStandalone){try{" + H_FLAG + "var d=new Date(),j=d.getDate();" + H_NOEL + "}}catch(e){}return;}"
H_CY = '<circle id="ft-arc" cx="384" cy="1313.5" r="18.75"'
I_IMG = '<img src="lancement-milo.webp" alt="" decoding="sync">'
C_CADRE = "aspect-ratio:768/1376;height:max(100%,calc(100vw*1376/768))}"
C_ENTIER = "@media (min-aspect-ratio:62/100){#ft-splash .fts-cadre{height:100%;"
C_FONDU = "html.ft-boot #ft-splash{display:block;animation:ftSplashFade .5s ease 4s forwards}"
C_FONDU_CLES = "@keyframes ftSplashFade{from{opacity:1}to{opacity:0;visibility:hidden}}"
C_ANNEAU = "html.ft-boot #ft-arc{animation:ftArc 4s ease-out forwards}"
C_ANNEAU_CLES = "@keyframes ftArc{to{stroke-dashoffset:0}}"
C_REDUIT = "@media (prefers-reduced-motion:reduce){html.ft-boot #ft-arc{animation:none;stroke-dashoffset:0}}"
C_Z = "z-index:100000;background:#0B0906;"
S_IMGRE = r"const IMG_RE = /\/(exercises|anatomy|guide|accessoires|muscles)\/|\/lancement-milo[^/]*\.webp$/;"
S_PRECACHE = "  './lancement-milo.webp',   // E23 : l'écran de lancement — une IMAGE, donc rangée dans le tiroir STABLE `ft-images` (voir IMG_RE) : téléchargée UNE fois, jamais re-téléchargée par une mise à jour, présente hors ligne\n"
I_NOEL = '<img class="fts-noel" src="lancement-milo-noel.webp" alt="" decoding="sync">'
NOEL_IMAGE = 'lancement-milo-noel.webp'
C_NOEL_BASE = "#ft-splash .fts-noel{display:none}"
C_NOEL_MONTRE = "html.ft-noel #ft-splash .fts-noel{display:block}"
C_NOEL_CACHE = 'html.ft-noel #ft-splash img[src="lancement-milo.webp"]{display:none}'
S_PRECACHE_NOEL = "  './lancement-milo-noel.webp',"
S_IMGRE_AVANT = r"const IMG_RE = /\/(exercises|anatomy|guide|accessoires|muscles)\//;"
S_IMGRE_STRICT = r"const IMG_RE = /\/(exercises|anatomy|guide|accessoires|muscles)\/|\/lancement-milo\.webp$/;"
S_MANQUANTES = "for (const url of IMG_ASSETS){ if (!(await cache.match(url))) missing.push(url); }"
S_PURGE = "k !== CACHE && k !== IMG_CACHE && k !== OCR_CACHE"
S_ORIGINE = "if (url.origin !== self.location.origin) return;"
A_GOHOME = "goScreen('home', document.getElementById('nb-home'));\n"
C_BASE = "#ft-splash{display:none;position:fixed;"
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
    # ── lot A / C : l'ecran de lancement (correctif du 04/12/2026 : 100 % CSS, duree fixe, application installee seulement, image dans le tiroir stable) ──
    # (1) le DECLENCHEMENT : application installee seulement, jamais au redemarrage d'une mise a jour, des la 1re peinture
    ('A01 ⛔⛔ le DRAPEAU de redémarrage de mise à jour n\'est plus lu : l\'écran de lancement rejoue au redémarrage (le second logo)',
     [(IX, H_FLAG, "{document.documentElement.classList.add('ft-boot');")], 'GARDE', ('ecran', 'A5')),
    ('A02 ⛔⛔ la condition « application INSTALLÉE » est retirée : un simple onglet de navigateur subit l\'écran de lancement (2,3 s de plus devant le site)',
     [(IX, H_INSTALLEE, H_INSTALLEE.replace("if(isStandalone){", "{"))], 'GARDE', ('ecran', 'C4')),
    ('A03 ⛔⛔ le CSS ignore le drapeau (`display:block` par défaut) : l\'écran recouvre l\'app dans TOUS les contextes, redémarrage de mise à jour compris',
     [(CS, C_BASE, C_BASE.replace("display:none", "display:block"))], 'GARDE', ('ecran', 'A5,C4')),
    ('A04 ⛔ le drapeau n\'est posé qu\'avec 0,4 s de retard : la 1ʳᵉ peinture montre l\'Accueil, pas l\'écran de lancement',
     [(IX, H_FLAG, "if(localStorage.getItem('ft4_just_updated')!=='1'){setTimeout(function(){document.documentElement.classList.add('ft-boot');},400);")], 'GARDE', ('ecran', 'A1')),
    # (2) la SORTIE : durée fixe, jamais liée à l'app (le défaut de la recette iPhone du 04/12 : sortie liée à « l'Accueil est dessiné »)
    ('A05 ⛔⛔⛔ LE DÉFAUT D\'ORIGINE : l\'écran repart dès que l\'Accueil est dessiné (sortie liée à l\'app, `app.js`) — sur un démarrage rapide il part avant que l\'image soit peinte',
     [(AP, A_GOHOME, A_GOHOME + "document.documentElement.classList.remove('ft-boot');\n")], 'GARDE', ('ecran', 'C2')),
    ('A06 ⛔⛔ l\'écran repart au « load » de la page (sortie liée au chargement) : encore une sortie qui dépend de l\'app',
     [(IX, H_INSTALLEE, "window.addEventListener('load',function(){document.documentElement.classList.remove('ft-boot');});" + H_INSTALLEE)], 'GARDE', ('ecran', 'C2')),
    ('A07 ⛔⛔ la durée tenue passe de 4 s à 0,2 s : l\'écran ne se voit plus (la chronologie n\'est plus celle que Michel a réglée)',
     [(CS, C_FONDU, C_FONDU.replace("4s", ".2s"))], 'GARDE', ('ecran', 'C2')),
    ('A08 ⛔ la durée tenue passe à 6 s : l\'écran retarde l\'app de 6,5 s',
     [(CS, C_FONDU, C_FONDU.replace("4s", "6s"))], 'GARDE', ('ecran', 'C2')),
    ('A09 ⛔⛔⛔ le fondu perd `forwards` : à la fin de l\'animation l\'écran REVIENT, opaque, par-dessus l\'app — pour toujours',
     [(CS, C_FONDU, C_FONDU.replace(" forwards", ""))], 'GARDE', ('ecran', 'C2')),
    ('A10 ⛔⛔⛔ l\'état final du fondu perd `visibility:hidden` : l\'écran est transparent mais reste PAR-DESSUS l\'app et retient tous les appuis',
     [(CS, C_FONDU_CLES, C_FONDU_CLES.replace(";visibility:hidden", ""))], 'GARDE', ('ecran', 'C2')),
    ('A11 ⛔⛔ l\'animation du fondu est retirée : l\'écran ne part JAMAIS (un piège — il reste tant que la page est ouverte)',
     [(CS, C_FONDU, "html.ft-boot #ft-splash{display:block}")], 'GARDE', ('ecran', 'C2')),
    ('A12 ⛔⛔ l\'anneau n\'est plus animé : il reste vide pendant tout l\'écran',
     [(CS, C_ANNEAU, "html.ft-boot #ft-arc{animation:none}")], 'GARDE', ('ecran', 'C3')),
    ('A13 ⛔ la durée de l\'anneau diverge de celle du fondu (1 s au lieu de 4 s — la durée est écrite DEUX fois dans le CSS) : l\'anneau finit avant la fin de l\'attente',
     [(CS, C_ANNEAU, C_ANNEAU.replace("4s", "1s"))], 'GARDE', ('ecran', 'C2')),
    ('A14 ⛔ l\'anneau perd `forwards` : il se vide d\'un coup à la fin de son animation',
     [(CS, C_ANNEAU, C_ANNEAU.replace(" forwards", ""))], 'GARDE', ('ecran', 'C2')),
    ('A15 ⛔ la règle « réduire les animations » est retirée : l\'anneau bouge malgré le réglage de la personne',
     [(CS, C_REDUIT, "")], 'GARDE', ('ecran', 'C4')),
    # (3) l'IMAGE : peinte, et décodée avant l'affichage
    ('A16 ⛔⛔ le décodage redevient asynchrone (`decoding="async"`) : l\'image peut apparaître après le fond',
     [(IX, I_IMG, I_IMG.replace('decoding="sync"', 'decoding="async"'))], 'GARDE', ('ecran', 'C1')),
    ('A17 ⛔ l\'attribut `decoding` est retiré : le navigateur choisit seul quand décoder',
     [(IX, I_IMG, I_IMG.replace(' decoding="sync"', ''))], 'GARDE', ('ecran', 'C1')),
    ('A18 ⛔⛔⛔ l\'image pointe vers un fichier qui n\'existe pas : l\'anneau seul sur un fond uni (le défaut vu sur iPhone, quelle qu\'en soit la cause)',
     [(IX, I_IMG, I_IMG.replace("lancement-milo.webp", "lancement-milo-absente.webp"))], 'GARDE', ('ecran', 'C1,A1')),
    ('A19 ⛔ l\'écran est posé SOUS l\'app (z-index bas) : on voit l\'app se construire par-dessus',
     [(CS, C_Z, "z-index:5;background:#0B0906;")], 'GARDE', ('ecran', 'A1')),
    # (4) le CADRAGE
    ('A20 ⛔⛔ le rapport de l\'image n\'est plus imposé (`aspect-ratio` retiré) : le cadre s\'écrase',
     [(CS, C_CADRE, "height:max(100%,calc(100vw*1376/768))}")], 'GARDE', ('ecran', 'A6')),
    ('A21 ⛔ le « cover » est perdu (`height:100%` seul) : à 375×667 un liseré sombre apparaît sur les côtés',
     [(CS, C_CADRE, "aspect-ratio:768/1376;height:100%}")], 'GARDE', ('ecran', 'A6')),
    ('A22 ⛔ l\'image n\'est plus montrée ENTIÈRE sur tablette / paysage (la règle de pleine hauteur est retirée)',
     [(CS, C_ENTIER, "@media (min-aspect-ratio:62/100){#ft-splash .fts-cadre{")], 'GARDE', ('ecran', 'A6')),
    ('A23 ⛔⛔ l\'anneau n\'est plus posé sur son emplacement (13,5 unités plus haut)',
     [(IX, H_CY, '<circle id="ft-arc" cx="384" cy="1300" r="18.75"')], 'GARDE', ('ecran', 'A6')),
    ('A24 ⛔⛔ l\'écran de lancement DÉPLACE le bouton central « + » pendant qu\'il est affiché (règle d\'or #9)',
     [(CS, C_FONDU, C_FONDU + "\nhtml.ft-boot #nb-log{transform:translateY(-6px)}")], 'GARDE', ('ecran', 'A8')),
    # (5) le CACHE : l'image est téléchargée UNE fois (service worker : tiroir stable `ft-images`)
    ('A25 ⛔⛔⛔ l\'image revient dans le tiroir VERSIONNÉ (le motif `IMG_RE` ne la reconnaît plus) : chaque mise à jour du code la retélécharge',
     [(SW, S_IMGRE, S_IMGRE_AVANT)], 'GARDE', ('ecran', 'C5')),
    ('A26 ⛔⛔ une mise à jour retélécharge TOUTES les images, même présentes (le test « seulement les manquantes » est retiré)',
     [(SW, S_MANQUANTES, "for (const url of IMG_ASSETS){ missing.push(url); }")], 'GARDE', ('ecran', 'C5')),
    ('A27 ⛔⛔ le tiroir stable `ft-images` est PURGÉ à l\'activation d\'une nouvelle version : l\'image est retéléchargée à chaque mise à jour',
     [(SW, S_PURGE, "k !== CACHE && k !== OCR_CACHE")], 'GARDE', ('ecran', 'C5')),
    ('A28 ⛔⛔ l\'image n\'est plus servie par le cache (le service worker laisse passer sa requête) : un téléchargement à CHAQUE ouverture, et plus d\'image hors ligne',
     [(SW, S_ORIGINE, S_ORIGINE + "\n  if (/lancement-milo/.test(url.pathname)) return;")], 'GARDE', ('ecran', 'C5')),
    ('A29 ⛔⛔ l\'image est retirée du précache : au tout premier lancement hors ligne (avant toute réouverture en ligne), elle n\'existe pas',
     [(SW, S_PRECACHE, "")], 'GARDE', ('ecran', 'C5')),
    ('A30 ⛔ le motif ne reconnaît que le nom EXACT `lancement-milo.webp` : une image remplacée (`lancement-milo-<repère>.webp`) retournerait dans le tiroir versionné',
     [(SW, S_IMGRE, S_IMGRE_STRICT)], 'GARDE', ('ecran', 'C5')),
    ('A31 ⛔⛔⛔ l\'IMAGE n\'est plus celle qui a été fournie (un octet de plus : réencodage, recompression, remplacement)',
     [(IMAGE, AJOUT_OCTET, "")], 'GARDE', ('pur', None)),
    ('A32 ⛔ l\'anneau n\'arrive jamais à 100 % (il s\'arrête à mi-chemin) : la fin de l\'écran ne « se remplit » pas',
     [(CS, C_ANNEAU_CLES, C_ANNEAU_CLES.replace("stroke-dashoffset:0", "stroke-dashoffset:60"))], 'GARDE', ('ecran', 'C3')),
    # ── 14/12/2026 : DURÉE PORTÉE À 3 s + 0,5 s (décision de Michel, recette iPhone : « beaucoup trop bref ») ──
    ('A33 ⛔⛔⛔ RETOUR À L\'ANCIENNE DURÉE (1,8 s tenu, anneau 1,8 s) : c\'est exactement ce que Michel a jugé « beaucoup trop bref » sur son iPhone — la décision du 14/12 n\'est plus tenue',
     [(CS, C_FONDU, C_FONDU.replace("4s", "1.8s")), (CS, C_ANNEAU, C_ANNEAU.replace("4s", "1.8s"))], 'GARDE', ('ecran', 'C2')),
    ('A34 ⛔⛔ l\'écran tient 4 s mais l\'anneau garde l\'ancienne durée (1,8 s) : l\'anneau est plein 1,2 s avant la fin, il n\'est plus « synchronisé sur la durée tenue »',
     [(CS, C_ANNEAU, C_ANNEAU.replace("4s", "1.8s"))], 'GARDE', ('ecran', 'C2')),
    ('A35 ⛔ le fondu passe de 0,5 s à 1 s (le délai reste 4 s) : l\'écran dure 5 s au lieu de 4,5 s',
     [(CS, C_FONDU, C_FONDU.replace(".5s ease", "1s ease"))], 'GARDE', ('ecran', 'C2')),
    ('A36 ⛔⛔⛔ RETOUR À 3 s (écran ET anneau) : c\'est ce que Michel a jugé « encore court » le 15/12 — la décision de 4 s n\'est plus tenue',
     [(CS, C_FONDU, C_FONDU.replace("4s", "3s")), (CS, C_ANNEAU, C_ANNEAU.replace("4s", "3s"))], 'GARDE', ('ecran', 'C2')),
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
    # ── 🎄 NOËL (14/12/2026) : l'image de Noël du 14 au 26 décembre INCLUS (jour local), même durée, même animation, même cache ──
    ('N01 ⛔⛔ le MOIS n\'est plus testé : du 14 au 26 de n\'importe quel mois (novembre, janvier…) l\'écran de Noël s\'affiche',
     [(IX, H_NOEL, H_NOEL.replace("d.getMonth()===11&&", ""))], 'GARDE', ('ecran', 'N1')),
    ('N02 ⛔⛔ la période commence le 15 : le 1ᵉʳ jour (14/12, dès 00:00:00) montre encore l\'image d\'origine',
     [(IX, H_NOEL, H_NOEL.replace("j>=14", "j>=15"))], 'GARDE', ('ecran', 'N1')),
    ('N03 ⛔⛔ la période commence le 13 : la veille au soir (13/12 à 23:59:59) montre déjà Noël',
     [(IX, H_NOEL, H_NOEL.replace("j>=14", "j>=13"))], 'GARDE', ('ecran', 'N1')),
    ('N04 ⛔⛔ la période s\'arrête le 25 : le 26 (dernier jour inclus, jusqu\'à la dernière seconde) revient à l\'image d\'origine',
     [(IX, H_NOEL, H_NOEL.replace("j<=26", "j<=25"))], 'GARDE', ('ecran', 'N1')),
    ('N05 ⛔⛔ la période s\'arrête le 27 : le lendemain (27/12 à 00:00:00) montre encore Noël',
     [(IX, H_NOEL, H_NOEL.replace("j<=26", "j<=27"))], 'GARDE', ('ecran', 'N1')),
    ('N06 ⛔⛔ le jour est lu en UTC et non en jour LOCAL : l\'écran de Noël bascule à la mauvaise heure à Los Angeles et à Auckland',
     [(IX, H_NOEL, H_NOEL.replace("d.getMonth()", "d.getUTCMonth()").replace("j>=14&&j<=26", "d.getUTCDate()>=14&&d.getUTCDate()<=26"))], 'GARDE', ('ecran', 'N1')),
    ('N07 ⛔ le test est limité à 2026 : l\'année d\'après (20/12/2027) l\'écran de Noël ne revient pas (la PROPOSITION annuelle — à trancher par Michel — est gardée)',
     [(IX, H_NOEL, H_NOEL.replace("d.getMonth()===11&&", "d.getFullYear()===2026&&d.getMonth()===11&&"))], 'GARDE', ('ecran', 'N1')),
    ('N08 ⛔⛔ le mois est décalé d\'un cran (novembre au lieu de décembre) : Noël s\'affiche en novembre et jamais en décembre',
     [(IX, H_NOEL, H_NOEL.replace("getMonth()===11", "getMonth()===10"))], 'GARDE', ('ecran', 'N1')),
    ('N09 ⛔⛔ la classe `ft-noel` n\'est jamais posée : l\'écran de Noël n\'apparaît jamais',
     [(IX, H_NOEL, H_NOEL.replace("add('ft-noel')", "add('ft-noel-x')"))], 'GARDE', ('ecran', 'N1,N2,N5')),
    ('N10 ⛔⛔ le CSS ne masque plus l\'image d\'origine pendant Noël : deux images empilées (écran faux)',
     [(CS, C_NOEL_CACHE, "")], 'GARDE', ('ecran', 'N1')),
    ('N11 ⛔⛔ l\'image de Noël n\'est plus masquée par défaut : elle recouvre l\'image d\'origine TOUTE l\'année',
     [(CS, C_NOEL_BASE, "")], 'GARDE', ('ecran', 'N1')),
    ('N12 ⛔⛔ le CSS n\'affiche plus l\'image de Noël pendant la période : l\'écran ne montre plus aucune image (fond uni et anneau seuls)',
     [(CS, C_NOEL_MONTRE, "")], 'GARDE', ('ecran', 'N1,N2')),
    ('N13 ⛔⛔ l\'image de Noël n\'est plus dans le précache : elle n\'existe pas hors ligne au tout premier lancement',
     [(SW, S_PRECACHE_NOEL, "  // " + S_PRECACHE_NOEL[3:])], 'GARDE', ('ecran', 'N5')),
    ('N14 ⛔⛔ le motif du tiroir stable ne reconnaît plus l\'image de Noël : elle est re-téléchargée à chaque mise à jour',
     [(SW, S_IMGRE, S_IMGRE_STRICT)], 'GARDE', ('ecran', 'N5')),
    ('N15 ⛔⛔ l\'image de Noël est décodée « plus tard » (`decoding="async"`) : elle peut arriver APRÈS le fond (écran noir, l\'anneau seul)',
     [(IX, I_NOEL, I_NOEL.replace('decoding="sync"', 'decoding="async"'))], 'GARDE', ('pur', None)),
    ('N16 ⛔⛔ l\'image de Noël n\'est plus celle qui a été fournie (un octet de plus)',
     [(NOEL_IMAGE, AJOUT_OCTET, "")], 'GARDE', ('pur', None)),
    ('N17 ⛔⛔ la page pointe vers une image de Noël qui n\'existe pas (faute de nom) : l\'écran du 14 au 26 décembre n\'a plus d\'image',
     [(IX, I_NOEL, I_NOEL.replace("lancement-milo-noel.webp", "lancement-milo-noel-absente.webp"))], 'GARDE', ('ecran', 'N1,N2')),
    ('N18 ⛔⛔ Noël a SA PROPRE chronologie (le fondu part à 0,6 s au lieu de 4 s) : « préserve la durée et l\'animation » n\'est plus vrai',
     [(CS, C_FONDU, C_FONDU + "\nhtml.ft-noel #ft-splash{animation-delay:.6s}")], 'GARDE', ('ecran', 'N2')),
    ('N19 ⛔⛔ l\'écran de Noël est posé aussi dans un simple ONGLET de navigateur (classes posées hors de l\'application installée)',
     [(IX, "if(isStandalone){try{", "try{if(new Date().getMonth()===11)document.documentElement.classList.add('ft-boot','ft-noel');}catch(e){}if(isStandalone){try{")], 'GARDE', ('ecran', 'N3')),
    ('N20 ⛔⛔ l\'image de Noël n\'a plus la taille du cadre (80 % de la largeur) : image rétrécie et décalée par rapport à l\'anneau',
     [(CS, C_NOEL_MONTRE, C_NOEL_MONTRE + "\nhtml.ft-noel #ft-splash .fts-noel{width:80%}")], 'GARDE', ('ecran', 'N4')),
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
