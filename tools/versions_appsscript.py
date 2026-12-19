#!/usr/bin/env python3
"""Lecture SEULE des versions Apps Script : combien en reste-t-il avant la limite ?

Pourquoi ce fichier existe (étape S0a du chantier stockage, 06/12/2026)
-----------------------------------------------------------------------
Chaque déploiement du workflow `deploy-appsscript.yml` crée UNE version
(`clasp deploy` sans `-V`) ; Google en autorise 200 par projet. Le journal du
dernier déploiement (04/12/2026) affiche « Deployed … @197 » : au plus 3 déploie-
ments avant le mur — et rien dans le dépôt ne le disait. Un déploiement refusé
pour « trop de versions » n'est pas un drame, mais il arrive AU MOMENT où l'on
a un correctif à mettre en ligne ; autant le voir venir.

Ce que fait l'outil (et rien d'autre)
  · lit sur l'entrée standard la sortie de `clasp list-versions --json`
    (liste d'objets {versionNumber, description}) ;
  · affiche le NOMBRE de versions, la plus récente, et ce qu'il en reste ;
  · émet un avertissement à partir de 150 versions et une erreur à partir de 198
    (annotations GitHub `::warning::` / `::error::`) ;
  · par défaut NE BLOQUE JAMAIS (code de sortie 0) — c'est le témoin S0a ;
  · `--existe N` répond à une seule question : « la version N existe-t-elle ? » ;
  · ⭐ L09a-D (19/12/2026, GO de Michel) — TROIS MODES DE GARDE, ajoutés après le constat « 198 versions sur 200,
    aucune jamais supprimée » :
      `--garde`       avant un déploiement qui CRÉE une version : alerte dès 150, BLOCAGE (code 1) dès 199,
                      et blocage aussi si la liste est illisible (échec FERMÉ : on ne crée pas une version à l'aveugle) ;
      `--periodique`  contrôle mensuel : comme `--garde`, mais le code 1 commence dès 150 (une exécution rouge envoie
                      un e-mail GitHub : c'est l'alerte, sans surveillance humaine permanente) ;
      `--version-deploiement ID`  lit `clasp list-deployments --json` sur l'entrée standard et affiche le numéro de version
                      épinglée par ce déploiement (code 1 s'il est introuvable ou sans version) ;
      `--meme-code DOSSIER_A DOSSIER_B`  code 0 si `Code.js` ET `appsscript.json` sont identiques octet pour octet dans
                      les deux dossiers (= pas de nouvelle version à créer), code 1 sinon OU si la comparaison est impossible.
    Le retour arrière (`--existe`, `create-deployment -V`) ne crée aucune version : il n'est jamais bloqué par ces gardes.

Ce qu'il ne fait PAS : supprimer une version (Google ne le permet que depuis
l'éditeur Apps Script, jamais par programme), ni déployer, ni écrire quoi que ce
soit. Aucune adresse, aucun jeton : la sortie ne contient que des nombres.
"""
import json
import sys

LIMITE = 200       # plafond de Google par projet Apps Script
SEUIL_AVERT = 150  # alerte : il reste 50 versions ou moins (L09a-D : 150, au lieu de 190)
SEUIL_ERREUR = 198  # erreur affichée : il reste 2 déploiements ou moins
SEUIL_BLOQUE = 199  # L09a-D : à partir d'ici, plus AUCUNE nouvelle version (la dernière place reste libre)
FICHIERS_CODE = ("Code.js", "appsscript.json")   # ce que `.claspignore` laisse partir en production, rien d'autre


def lire(texte):
    """Retourne la liste des numéros de version, ou None si la lecture échoue."""
    try:
        data = json.loads(texte)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, list):
        return None
    numeros = []
    for v in data:
        n = v.get("versionNumber") if isinstance(v, dict) else None
        if isinstance(n, bool) or not isinstance(n, int):
            return None  # une entrée sans numéro = lecture douteuse : on ne compte pas
        numeros.append(n)
    return numeros


def verdict(numeros):
    """Résumé chiffré + niveau ('ok' | 'avert' | 'erreur'). Nombres uniquement."""
    n = len(numeros)
    dernier = max(numeros) if numeros else 0
    reste = LIMITE - n
    if n >= SEUIL_ERREUR:
        niveau = "erreur"
    elif n >= SEUIL_AVERT:
        niveau = "avert"
    else:
        niveau = "ok"
    return {"compte": n, "dernier": dernier, "reste": reste, "niveau": niveau}


def meme_code(dossier_a, dossier_b):
    """Vrai seulement si les DEUX fichiers existent dans les DEUX dossiers et sont identiques octet pour octet."""
    import os
    for nom in FICHIERS_CODE:
        a, b = os.path.join(dossier_a, nom), os.path.join(dossier_b, nom)
        if not (os.path.isfile(a) and os.path.isfile(b)):
            return False, "comparaison impossible : %s absent d'un des deux dossiers" % nom
        with open(a, "rb") as fa, open(b, "rb") as fb:
            if fa.read() != fb.read():
                return False, "%s diffère du code en production" % nom
    return True, "Code.js et appsscript.json identiques au code en production"


def garde(numeros, periodique):
    """Modes `--garde` / `--periodique`. Retourne (code_de_sortie, lignes). Échec FERMÉ si la liste est illisible."""
    if numeros is None:
        return 1, ["::error::Versions Apps Script : liste illisible. Aucune nouvelle version n'est créée à l'aveugle "
                   "(relancer ; un retour arrière avec `version_existante` reste possible)."]
    v = verdict(numeros)
    ligne = "Versions Apps Script : %d sur %d (la plus récente : @%d, il en reste %d)." % (
        v["compte"], LIMITE, v["dernier"], v["reste"])
    sortie = [ligne]
    if v["compte"] >= SEUIL_BLOQUE:
        sortie.append("::error::%s BLOQUÉ : à partir de %d versions, aucune nouvelle version n'est créée. Supprimer d'anciennes "
                      "versions dans l'éditeur Apps Script (procédure : docs/VERSIONS-APPS-SCRIPT.md), puis relancer. Le retour arrière sans version reste possible."
                      % (ligne, SEUIL_BLOQUE))
        return 1, sortie
    if v["compte"] >= SEUIL_AVERT:
        niveau = "::warning::" if not periodique else "::error::"
        sortie.append("%s%s Alerte : %d versions ou plus. Prévoir le nettoyage des anciennes versions dans l'éditeur Apps Script."
                      % (niveau, ligne, SEUIL_AVERT))
        return (1 if periodique else 0), sortie
    return 0, sortie


def version_du_deploiement(texte, identifiant):
    """Numéro de version épinglée par le déploiement `identifiant`, ou None (introuvable, sans version, JSON illisible)."""
    try:
        data = json.loads(texte)
    except (ValueError, TypeError):
        return None
    if isinstance(data, dict):
        data = data.get("deployments", [])
    if not isinstance(data, list):
        return None
    for d in data:
        if isinstance(d, dict) and d.get("deploymentId") == identifiant:
            n = d.get("versionNumber")
            if n is None and isinstance(d.get("deploymentConfig"), dict):
                n = d["deploymentConfig"].get("versionNumber")
            return n if (isinstance(n, int) and not isinstance(n, bool)) else None
    return None


def main(argv):
    if "--version-deploiement" in argv:
        i = argv.index("--version-deploiement")
        if len(argv) < i + 2:
            print("::error::--version-deploiement demande l'identifiant du déploiement")
            return 1
        n = version_du_deploiement(sys.stdin.read(), argv[i + 1])
        if n is None:
            print("::warning::version épinglée par le déploiement de production introuvable")
            return 1
        print(n)
        return 0
    if "--meme-code" in argv:
        i = argv.index("--meme-code")
        if len(argv) < i + 3:
            print("::error::--meme-code demande deux dossiers")
            return 1
        ok, msg = meme_code(argv[i + 1], argv[i + 2])
        print(msg)
        return 0 if ok else 1
    texte = sys.stdin.read()
    numeros = lire(texte)
    if "--garde" in argv or "--periodique" in argv:
        code, lignes = garde(numeros, "--periodique" in argv)
        print("\n".join(lignes))
        return code
    if "--existe" in argv:
        try:
            voulue = int(argv[argv.index("--existe") + 1])
        except (IndexError, ValueError):
            print("::error::numéro de version illisible")
            return 1
        if numeros is None:
            print("::error::liste des versions illisible — retour arrière non vérifiable")
            return 1
        if voulue in numeros:
            print("La version @%d existe : le retour arrière ne crée aucune nouvelle version." % voulue)
            return 0
        print("::error::la version @%d n'existe pas (la plus récente est @%d)" % (voulue, max(numeros, default=0)))
        return 1
    if numeros is None:
        # Le comptage est un témoin, pas une barrière : s'il ne marche pas, on le dit et on continue.
        print("::warning::Versions Apps Script : liste illisible, comptage impossible (le déploiement continue).")
        return 0
    v = verdict(numeros)
    ligne = "Versions Apps Script : %d sur %d (la plus récente : @%d, il en reste %d)." % (
        v["compte"], LIMITE, v["dernier"], v["reste"])
    print(ligne)
    if v["niveau"] == "erreur":
        print("::error::%s Il ne reste que %d déploiement(s) : supprimer d'anciennes versions "
              "dans l'éditeur Apps Script AVANT le prochain correctif." % (ligne, v["reste"]))
    elif v["niveau"] == "avert":
        print("::warning::%s Prévoir de supprimer d'anciennes versions dans l'éditeur Apps Script." % ligne)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
