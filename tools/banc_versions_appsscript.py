#!/usr/bin/env python3
"""Banc des étapes S0a / S0b : compter les versions Apps Script, revenir en arrière sans en consommer.

Invariants protégés (chacun a un mutant dans `--mutations`, qui doit le faire rougir) :
  V1  le comptage lit le bon nombre et le bon « dernier numéro » ;
  V2  seuils : 189 → ok · 190 → avertissement · 197 → avertissement · 198 → erreur · 200 → erreur ;
  V3  le comptage NE BLOQUE JAMAIS (code 0, même liste illisible) ;
  V4  `--existe N` : vrai si N est dans la liste, FAUX sinon (code 1), FAUX si liste illisible ;
  V5  la sortie ne contient que des nombres et des phrases — aucune adresse, aucun jeton ;
  W1  le workflow compte AVANT de pousser, en lecture seule, sans jamais bloquer ;
  W2  le retour arrière utilise `-V` (aucune nouvelle version) et ne pousse pas de code ;
  W3  le déploiement normal est resté EXACTEMENT celui d'avant (création + repli) ;
  W4  rien dans le workflow ne supprime ou ne retire un déploiement (`undeploy`, `delete`).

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


def liste(n, a_partir=1):
    return json.dumps([{"versionNumber": i, "description": "d%d" % i} for i in range(a_partir, a_partir + n)])


def lancer(entree, *args, outil=None):
    p = subprocess.run([sys.executable, outil or OUTIL, *args], input=entree, capture_output=True, text=True)
    return p.returncode, p.stdout


def banc(outil=None, flux=None, tous=None):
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
    for n, attendu in ((189, ""), (190, "::warning::"), (197, "::warning::"), (198, "::error::"), (200, "::error::")):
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
       re.search(r"if: \$\{\{ inputs\.version_existante == '' \}\}\n\s+run: clasp push --force", flux_txt) is not None,
       "la poussée du code doit être sautée en retour arrière")
    ok("W2c", "version_existante:" in flux_txt and "required: false" in flux_txt)
    # W3 — le déploiement normal n'a pas changé
    ok("W3", 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub" || clasp deploy -i "$ID" -d "Auto-deploy GitHub"' in flux_txt)
    # W4 — aucune suppression
    code = "\n".join(l for l in flux_txt.splitlines() if not l.lstrip().startswith("#"))
    ok("W4", not re.search(r"undeploy|delete-deployment|delete-script|clasp delete", code), "une suppression est apparue")
    return echecs


def mutations():
    """Contrôle négatif : chaque mutant DOIT faire rougir le banc."""
    outil = open(OUTIL, encoding="utf-8").read()
    flux = open(FLUX, encoding="utf-8").read()
    cas = [
        ("outil", "SEUIL_AVERT = 190", "SEUIL_AVERT = 195", "seuil d'avertissement déplacé"),
        ("outil", "SEUIL_ERREUR = 198", "SEUIL_ERREUR = 199", "seuil d'erreur déplacé"),
        ("outil", "reste = LIMITE - n", "reste = LIMITE - n - 1", "reste faux"),
        ("outil", "dernier = max(numeros) if numeros else 0", "dernier = len(numeros)", "dernier = nombre au lieu du numéro"),
        ("outil", "        return 0\n    v = verdict(numeros)", "        return 1\n    v = verdict(numeros)", "liste illisible bloque le déploiement"),
        ("outil", "        if voulue in numeros:", "        if True:", "retour arrière vers une version inexistante accepté"),
        ("outil", "        if numeros is None:\n            print(\"::error::liste des versions illisible", "        if False:\n            print(\"::error::liste des versions illisible", "retour arrière à l'aveugle"),
        ("outil", "    print(ligne)\n", "    print(ligne + ' ' + 'https://exemple.test/AKfy')\n", "adresse dans la sortie"),
        ("flux", "        continue-on-error: true\n", "", "comptage bloquant"),
        ("flux", 'clasp create-deployment -i "$ID" -V "$VERSION_EXISTANTE"', 'clasp create-deployment -i "$ID"', "retour arrière sans -V (crée une version)"),
        ("flux", "        if: ${{ inputs.version_existante == '' }}\n        run: clasp push --force", "        run: clasp push --force", "retour arrière qui pousse du code"),
        ("flux", 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub" || clasp deploy -i "$ID" -d "Auto-deploy GitHub"', 'clasp create-deployment -i "$ID" -d "Auto-deploy GitHub"', "déploiement normal modifié"),
        ("flux", "            clasp create-deployment -i \"$ID\" -V", "            clasp undeploy \"$ID\" -V", "suppression de déploiement"),
    ]
    rates = []
    with tempfile.TemporaryDirectory() as d:
        for cible, avant, apres, nom in cas:
            src = outil if cible == "outil" else flux
            if avant not in src:
                rates.append("mutant sans prise : %s" % nom)
                continue
            o, f = OUTIL, FLUX
            if cible == "outil":
                o = os.path.join(d, "outil.py")
                open(o, "w", encoding="utf-8").write(src.replace(avant, apres, 1))
            else:
                f = os.path.join(d, "flux.yml")
                open(f, "w", encoding="utf-8").write(src.replace(avant, apres, 1))
            if not banc(outil=o, flux=f):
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
