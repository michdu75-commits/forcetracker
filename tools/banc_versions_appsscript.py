#!/usr/bin/env python3
"""Banc des étapes S0a / S0b : compter les versions Apps Script, revenir en arrière sans en consommer.

Invariants protégés (chacun a un mutant dans `--mutations`, qui doit le faire rougir) :
  V1  le comptage lit le bon nombre et le bon « dernier numéro » ;
  V2  seuils : 149 → ok · 150 → avertissement · 197 → avertissement · 198 → erreur · 200 → erreur ;
  V3  le comptage NE BLOQUE JAMAIS (code 0, même liste illisible) ;
  V4  `--existe N` : vrai si N est dans la liste, FAUX sinon (code 1), FAUX si liste illisible ;
  V5  la sortie ne contient que des nombres et des phrases — aucune adresse, aucun jeton ;
  W1  le workflow compte AVANT de pousser, en lecture seule, sans jamais bloquer ;
  W2  le retour arrière utilise `-V` (aucune nouvelle version) et ne pousse pas de code ;
  W3  le déploiement normal est resté EXACTEMENT celui d'avant (création + repli) ;
  W4  rien dans le workflow ne supprime ou ne retire un déploiement (`undeploy`, `delete`).
  L09a-D (19/12/2026) — garde-fous ajoutés :
  G1  `--garde` : 149 ok · 150 alerte (code 0) · 198 alerte (code 0) · 199 BLOQUÉ (code 1) · 200 BLOQUÉ ;
  G2  `--garde` : liste illisible → BLOQUÉ (échec fermé) ;
  G3  `--periodique` : 149 ok (0) · 150 rouge (1) · illisible rouge (1) ;
  G4  `--meme-code` : identique → 0 ; un octet de différence → 1 ; fichier absent d'un dossier → 1 ; `--version-deploiement` lit la bonne version ;
  G5  la sortie des modes de garde ne contient que des nombres et des phrases ;
  X1  le workflow garde (`--garde`) AVANT de pousser, jamais en retour arrière ; X2 la poussée ET le déploiement sont sautés si le code est inchangé ;
  X3  l'étape « code inchangé » est en repli SÛR (comparaison impossible → on déploie) ;
  X4  le contrôle mensuel est en lecture seule (`contents: read`, ni poussée ni déploiement ni suppression, `--periodique`).

Usage : python3 tools/banc_versions_appsscript.py [--mutations]
"""
import io
import json
import os
import re
import subprocess
import sys
import tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTIL = os.path.join(RACINE, "tools", "versions_appsscript.py")
FLUX = os.path.join(RACINE, ".github", "workflows", "deploy-appsscript.yml")
MENSUEL = os.path.join(RACINE, ".github", "workflows", "versions-controle-mensuel.yml")


def liste(n, a_partir=1):
    return json.dumps([{"versionNumber": i, "description": "d%d" % i} for i in range(a_partir, a_partir + n)])


def lancer(entree, *args, outil=None):
    p = subprocess.run([sys.executable, outil or OUTIL, *args], input=entree, capture_output=True, text=True)
    return p.returncode, p.stdout


def banc(outil=None, flux=None, tous=None, mensuel=None):
    """Retourne la liste des invariants en échec (vide = tout vert). `tous` (liste facultative) reçoit (nom, vrai/faux) pour CHAQUE invariant joué."""
    echecs = []
    flux_txt = open(flux or FLUX, encoding="utf-8").read()

    def ok(nom, cond, detail=""):
        if tous is not None:
            tous.append((nom, bool(cond)))
        if not cond:
            echecs.append("%s %s" % (nom, detail))

    # V1 — comptage et dernier numéro (liste qui ne commence pas à 1 : des versions supprimées)
    c, s = lancer(liste(60, 138), outil=outil)  # @138 … @197 = 60 versions
    ok("V1a", c == 0 and "60 sur 200" in s and "@197" in s and "il en reste 140" in s, s)
    # V2 — seuils
    for n, attendu in ((149, ""), (150, "::warning::"), (197, "::warning::"), (198, "::error::"), (200, "::error::")):
        c, s = lancer(liste(n), outil=outil)
        if attendu:
            ok("V2-%d" % n, attendu in s and ("::error::" in s) == (attendu == "::error::"), s)
        else:
            ok("V2-%d" % n, "::warning::" not in s and "::error::" not in s, s)
    # V3 — jamais bloquant
    for brut in ("", "pas du json", "{}", json.dumps([{"versionNumber": "x"}]), json.dumps([1, 2])):
        c, s = lancer(brut, outil=outil)
        ok("V3", c == 0 and "::warning::" in s, "entrée %r -> %s %r" % (brut[:20], c, s))
    c, s = lancer(liste(200), outil=outil)
    ok("V3b", c == 0, "200 versions doivent avertir, pas bloquer : %s" % c)
    # V4 — la version de retour arrière existe-t-elle ?
    c, s = lancer(liste(10, 188), "--existe", "196", outil=outil)
    ok("V4a", c == 0, s)
    c, s = lancer(liste(10, 188), "--existe", "187", outil=outil)
    ok("V4b", c == 1 and "::error::" in s, s)
    c, s = lancer(liste(10, 188), "--existe", "198", outil=outil)
    ok("V4c", c == 1, s)
    c, s = lancer("illisible", "--existe", "196", outil=outil)
    ok("V4d", c == 1 and "::error::" in s, "liste illisible : un retour arrière ne doit PAS partir à l'aveugle : %s" % s)
    c, s = lancer(liste(10), "--existe", "abc", outil=outil)
    ok("V4e", c == 1, s)
    # V5 — rien d'autre que des nombres et des phrases
    c, s = lancer(liste(195), outil=outil)
    ok("V5", not re.search(r"@[a-z0-9.-]+\.[a-z]{2,}|https?://|AKfy", s), s)
    # W1 — comptage avant la poussée, lecture seule, jamais bloquant
    i_compte = flux_txt.find("clasp list-versions --json")
    i_pousse = flux_txt.find("clasp push --force")
    ok("W1a", 0 < i_compte < i_pousse, "le comptage doit venir AVANT la poussée")
    bloc = flux_txt[max(0, i_compte - 250):i_compte]
    ok("W1b", "continue-on-error: true" in bloc, "le comptage ne doit jamais bloquer le déploiement")
    # W2 — retour arrière : -V, sans poussée de code
    ok("W2a", re.search(r'clasp create-deployment -i "\$ID" -V "\$VERSION_EXISTANTE"', flux_txt) is not None)
    ok("W2b", re.search(r"clasp push --force", flux_txt) and
       re.search(r"if: \$\{\{ inputs\.version_existante == ''( && [^}]+)? \}\}\n\s+run: clasp push --force", flux_txt) is not None,
       "la poussée du code doit être sautée en retour arrière")
    ok("W2c", "version_existante:" in flux_txt and "required: false" in flux_txt)
    # W3 — le déploiement normal n'a pas changé
    ok("W3", 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub" || clasp deploy -i "$ID" -d "Auto-deploy GitHub"' in flux_txt)
    # W4 — aucune suppression
    code = "\n".join(l for l in flux_txt.splitlines() if not l.lstrip().startswith("#"))
    ok("W4", not re.search(r"undeploy|delete-deployment|delete-script|clasp delete", code), "une suppression est apparue")
    # ---- L09a-D : garde-fous ----
    # G1 — `--garde` : alerte dès 150, blocage dès 199
    for n, code_att, balise in ((149, 0, None), (150, 0, "::warning::"), (198, 0, "::warning::"), (199, 1, "::error::"), (200, 1, "::error::")):
        c, s = lancer(liste(n), "--garde", outil=outil)
        cond = c == code_att and (("::warning::" not in s and "::error::" not in s) if balise is None else balise in s)
        if n >= 199:
            cond = cond and "BLOQUÉ" in s
        ok("G1-%d" % n, cond, "code %s : %s" % (c, s))
    # G2 — liste illisible : on ne crée pas une version à l'aveugle
    for brut in ("", "pas du json", "{}", json.dumps([{"versionNumber": "x"}])):
        c, s = lancer(brut, "--garde", outil=outil)
        ok("G2", c == 1 and "::error::" in s, "entrée %r -> %s %r" % (brut[:20], c, s))
    # G3 — contrôle périodique : rouge dès 150
    c, s = lancer(liste(149), "--periodique", outil=outil)
    ok("G3a", c == 0 and "::error::" not in s, s)
    c, s = lancer(liste(150), "--periodique", outil=outil)
    ok("G3b", c == 1 and "::error::" in s, s)
    c, s = lancer("illisible", "--periodique", outil=outil)
    ok("G3c", c == 1, s)
    # G4 — le code est-il inchangé ?
    with tempfile.TemporaryDirectory() as da, tempfile.TemporaryDirectory() as db:
        for d in (da, db):
            open(os.path.join(d, "Code.js"), "wb").write(b"function a(){}\n")
            open(os.path.join(d, "appsscript.json"), "wb").write(b"{}\n")
        c, s = lancer("", "--meme-code", da, db, outil=outil)
        ok("G4a", c == 0, s)
        open(os.path.join(db, "Code.js"), "wb").write(b"function a(){} \n")      # un octet de plus
        c, s = lancer("", "--meme-code", da, db, outil=outil)
        ok("G4b", c == 1, s)
        open(os.path.join(db, "Code.js"), "wb").write(b"function a(){}\n")
        open(os.path.join(db, "appsscript.json"), "wb").write(b'{"a":1}\n')       # le manifeste change aussi
        c, s = lancer("", "--meme-code", da, db, outil=outil)
        ok("G4c", c == 1, s)
        os.remove(os.path.join(db, "appsscript.json"))                              # fichier absent : comparaison impossible = on déploie
        c, s = lancer("", "--meme-code", da, db, outil=outil)
        ok("G4d", c == 1 and "impossible" in s, s)
        c, s = lancer("", "--meme-code", da, os.path.join(db, "nexiste-pas"), outil=outil)
        ok("G4e", c == 1, s)
    deploiements = json.dumps([{"deploymentId": "AAA", "versionNumber": 12}, {"deploymentId": "BBB", "versionNumber": 198}, {"deploymentId": "CCC"}])
    c, s = lancer(deploiements, "--version-deploiement", "BBB", outil=outil)
    ok("G4f", c == 0 and s.strip() == "198", s)
    c, s = lancer(deploiements, "--version-deploiement", "CCC", outil=outil)
    ok("G4g", c == 1, "déploiement sans version : introuvable, pas de zéro inventé : %s" % s)
    c, s = lancer(deploiements, "--version-deploiement", "ZZZ", outil=outil)
    ok("G4h", c == 1, s)
    c, s = lancer("illisible", "--version-deploiement", "BBB", outil=outil)
    ok("G4i", c == 1, s)
    # G5 — rien d'autre que des nombres et des phrases
    for mode in ("--garde", "--periodique"):
        for n in (10, 160, 199):
            c, s = lancer(liste(n), mode, outil=outil)
            ok("G5", not re.search(r"@[a-z0-9.-]+\.[a-z]{2,}|https?://|AKfy", s), s)
    # X1 — la garde vient AVANT la poussée et ne s'applique pas au retour arrière
    i_garde = flux_txt.find("--garde")
    ok("X1a", 0 < i_garde < i_pousse, "la garde du compteur doit venir AVANT la poussée")
    ok("X1b", re.search(r"if: \$\{\{ inputs\.version_existante == '' \}\}\n\s+run: \|\n\s+set \+e\n\s+python3 tools/versions_appsscript\.py --garde", flux_txt) is not None,
       "la garde ne doit s'appliquer qu'au déploiement normal (jamais au retour arrière)")
    ok("X1c", "versions_appsscript.py --garde < /tmp/versions.json" in flux_txt and "exit $CODE" in flux_txt, "la garde doit faire échouer l'étape")
    # X2 — code inchangé : ni poussée ni déploiement
    ok("X2a", re.search(r"if: \$\{\{ inputs\.version_existante == '' && steps\.inchange\.outputs\.inchange != 'true' \}\}\n\s+run: clasp push --force", flux_txt) is not None,
       "la poussée doit être sautée si le code est inchangé")
    ok("X2b", re.search(r"Redéployer la web app[^\n]*\n\s+if: \$\{\{ inputs\.version_existante != '' \|\| steps\.inchange\.outputs\.inchange != 'true' \}\}", flux_txt) is not None,
       "le déploiement doit être sauté si le code est inchangé (et jamais sauté en retour arrière)")
    # X3 — repli sûr : par défaut on déploie ; seul `--meme-code` réussi pose inchange=true
    i_def = flux_txt.find('echo "inchange=false" >> "$GITHUB_OUTPUT"')
    i_vrai = flux_txt.find('echo "inchange=true" >> "$GITHUB_OUTPUT"')
    ok("X3a", 0 < i_def < i_vrai, "inchange=false doit être posé AVANT toute comparaison")
    ok("X3b", flux_txt.count('inchange=true') == 1 and "if python3 tools/versions_appsscript.py --meme-code /tmp/prod . " in flux_txt,
       "inchange=true ne se pose que si --meme-code réussit")
    ok("X3c", flux_txt.count("comparaison impossible, le déploiement continue") == 3, "les trois échecs de lecture doivent laisser le déploiement continuer")
    # X4 — le contrôle mensuel : lecture seule
    men = open(mensuel or MENSUEL, encoding="utf-8").read()
    men_code = "\n".join(l for l in men.splitlines() if not l.lstrip().startswith("#"))
    ok("X4a", "cron:" in men_code and "workflow_dispatch" in men_code and "push:" not in men_code, "déclencheurs : planifié + manuel, jamais sur une poussée")
    ok("X4b", re.search(r"permissions:\n\s+contents: read", men_code) is not None, "permissions en lecture seule")
    ok("X4c", "--periodique" in men_code and not re.search(r"clasp (push|deploy|create-deployment|undeploy|delete)|git push|gh api", men_code),
       "ni poussée, ni déploiement, ni suppression, ni appel GitHub en écriture")
    ok("X4d", re.search(r"--periodique < /tmp/versions\.json[^\n]*\n\s+CODE=\$\?\n[^\n]*\n\s+exit \$CODE", men_code) is not None,
       "le code de sortie du contrôle doit faire échouer l'exécution (c'est l'alerte e-mail)")
    return echecs


def mutations():
    """Contrôle négatif : chaque mutant DOIT faire rougir le banc."""
    outil = open(OUTIL, encoding="utf-8").read()
    flux = open(FLUX, encoding="utf-8").read()
    mens = open(MENSUEL, encoding="utf-8").read()
    cas = [
        ("outil", "SEUIL_AVERT = 150", "SEUIL_AVERT = 155", "seuil d'avertissement déplacé"),
        ("outil", "SEUIL_ERREUR = 198", "SEUIL_ERREUR = 199", "seuil d'erreur déplacé"),
        ("outil", "reste = LIMITE - n", "reste = LIMITE - n - 1", "reste faux"),
        ("outil", "dernier = max(numeros) if numeros else 0", "dernier = len(numeros)", "dernier = nombre au lieu du numéro"),
        ("outil", "        return 0\n    v = verdict(numeros)", "        return 1\n    v = verdict(numeros)", "liste illisible bloque le déploiement"),
        ("outil", "        if voulue in numeros:", "        if True:", "retour arrière vers une version inexistante accepté"),
        ("outil", "        if numeros is None:\n            print(\"::error::liste des versions illisible", "        if False:\n            print(\"::error::liste des versions illisible", "retour arrière à l'aveugle"),
        ("outil", "    print(ligne)\n", "    print(ligne + ' ' + 'https://exemple.test/AKfy')\n", "adresse dans la sortie"),
        ("flux", "        continue-on-error: true\n", "", "comptage bloquant"),
        ("flux", 'clasp create-deployment -i "$ID" -V "$VERSION_EXISTANTE"', 'clasp create-deployment -i "$ID"', "retour arrière sans -V (crée une version)"),
        ("flux", "        if: ${{ inputs.version_existante == '' && steps.inchange.outputs.inchange != 'true' }}\n        run: clasp push --force", "        run: clasp push --force", "retour arrière qui pousse du code"),
        ("flux", 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub" || clasp deploy -i "$ID" -d "Auto-deploy GitHub"', 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub"', "déploiement normal modifié"),
        ("flux", "            clasp create-deployment -i \"$ID\" -V", "            clasp undeploy \"$ID\" -V", "suppression de déploiement"),
        # L09a-D
        ("outil", "SEUIL_AVERT = 150", "SEUIL_AVERT = 160", "alerte repoussée (150 → 160)"),
        ("outil", "SEUIL_BLOQUE = 199", "SEUIL_BLOQUE = 200", "blocage repoussé (199 → 200)"),
        ("outil", "SEUIL_BLOQUE = 199", "SEUIL_BLOQUE = 198", "blocage avancé (199 → 198)"),
        ("outil", "    if numeros is None:\n        return 1, [\"::error::Versions Apps Script : liste illisible.", "    if numeros is None:\n        return 0, [\"::error::Versions Apps Script : liste illisible.", "liste illisible laisse passer (échec ouvert)"),
        ("outil", "        return (1 if periodique else 0), sortie", "        return 0, sortie", "contrôle périodique jamais rouge"),
        ("outil", "        return 1, sortie\n    if v[\"compte\"] >= SEUIL_AVERT:", "        return 0, sortie\n    if v[\"compte\"] >= SEUIL_AVERT:", "199 versions ne bloque pas"),
        ("outil", "            if fa.read() != fb.read():", "            if False:", "code différent déclaré identique"),
        ("outil", "if not (os.path.isfile(a) and os.path.isfile(b)):\n            return False,", "if not (os.path.isfile(a) or os.path.isfile(b)):\n            return False,", "fichier absent d'un seul côté ignoré"),
        ("outil", "FICHIERS_CODE = (\"Code.js\", \"appsscript.json\")", "FICHIERS_CODE = (\"Code.js\",)", "le manifeste n'est plus comparé"),
        ("outil", "d.get(\"deploymentId\") == identifiant", "True", "première version prise pour celle de la production"),
        ("outil", "return n if (isinstance(n, int) and not isinstance(n, bool)) else None", "return n if isinstance(n, int) else (n or 0)", "version absente remplacée par un zéro"),
        ("flux", "python3 tools/versions_appsscript.py --garde < /tmp/versions.json > /tmp/garde.txt", "python3 tools/versions_appsscript.py < /tmp/versions.json > /tmp/garde.txt", "garde remplacée par le simple comptage"),
        ("flux", "          exit $CODE\n\n      - name: Le code serveur", "          exit 0\n\n      - name: Le code serveur", "garde qui ne fait pas échouer l'étape"),
        ("flux", "      - name: Garde du compteur de versions (bloque à partir de 199, échec fermé)\n        if: ${{ inputs.version_existante == '' }}\n", "      - name: Garde du compteur de versions (bloque à partir de 199, échec fermé)\n", "garde appliquée aussi au retour arrière"),
        ("flux", "inchange != 'true' }}\n        run: clasp push --force", "inchange == 'zzz' }}\n        run: clasp push --force", "poussée jamais sautée si le code est inchangé"),
        ("flux", "        if: ${{ inputs.version_existante != '' || steps.inchange.outputs.inchange != 'true' }}\n", "", "déploiement jamais sauté si le code est inchangé"),
        ("flux", "echo \"inchange=false\" >> \"$GITHUB_OUTPUT\"", "echo \"inchange=true\" >> \"$GITHUB_OUTPUT\"", "par défaut on ne déploie pas (échec ouvert côté déploiement)"),
        ("flux", "if python3 tools/versions_appsscript.py --meme-code /tmp/prod .", "if true", "code déclaré inchangé sans comparaison"),
        ("flux", "comparaison impossible, le déploiement continue\"; exit 0; }\n          mkdir", "comparaison impossible\"; exit 1; }\n          mkdir", "comparaison impossible qui bloque un vrai correctif"),
        ("mensuel", "contents: read", "contents: write", "contrôle mensuel avec droit d'écriture"),
        ("mensuel", "--periodique < /tmp/versions.json", "< /tmp/versions.json", "contrôle mensuel sans --periodique (jamais rouge)"),
        ("mensuel", "  workflow_dispatch: {}\n\npermissions", "  workflow_dispatch: {}\n  push:\n    branches: [master]\n\npermissions", "contrôle mensuel déclenché par une poussée"),
        ("mensuel", "          exit $CODE\n", "          exit 0\n", "contrôle mensuel qui ne rougit jamais"),
    ]
    rates = []
    with tempfile.TemporaryDirectory() as d:
        for cible, avant, apres, nom in cas:
            src = {"outil": outil, "flux": flux, "mensuel": mens}[cible]
            if avant not in src:
                rates.append("mutant sans prise : %s" % nom)
                continue
            o, f, m = OUTIL, FLUX, MENSUEL
            chemin = os.path.join(d, cible + (".py" if cible == "outil" else ".yml"))
            open(chemin, "w", encoding="utf-8").write(src.replace(avant, apres, 1))
            if cible == "outil":
                o = chemin
            elif cible == "flux":
                f = chemin
            else:
                m = chemin
            if not banc(outil=o, flux=f, mensuel=m):
                rates.append("mutant NON détecté : %s" % nom)
    return len(cas), rates


if __name__ == "__main__":
    if "--mutations" in sys.argv:
        n, rates = mutations()
        for r in rates:
            print("❌", r)
        print("Contrôle négatif : %d/%d mutants détectés." % (n - len(rates), n))
        sys.exit(1 if rates else 0)
    if "--liste" in sys.argv:   # un témoin par invariant, pour le runner (tests/parcours/stockage_s0.js) : « OK nom » / « !! nom »
        tous = []
        echecs = banc(tous=tous)
        for nom, v in tous:
            print(("OK " if v else "!! ") + nom)
        sys.exit(1 if echecs else 0)
    echecs = banc()
    for e in echecs:
        print("❌", e)
    print("Banc versions Apps Script : %d invariant(s) en échec." % len(echecs) if echecs else "Banc versions Apps Script : tout vert.")
    sys.exit(1 if echecs else 0)
