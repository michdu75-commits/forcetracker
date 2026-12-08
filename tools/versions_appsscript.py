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
  · émet un avertissement à partir de 190 versions et une erreur à partir de 198
    (annotations GitHub `::warning::` / `::error::`) ;
  · NE BLOQUE JAMAIS le déploiement (code de sortie 0), sauf en mode `--existe N`
    où il répond à une seule question : « la version N existe-t-elle ? ».

Ce qu'il ne fait PAS : supprimer une version (Google ne le permet que depuis
l'éditeur Apps Script, jamais par programme), ni déployer, ni écrire quoi que ce
soit. Aucune adresse, aucun jeton : la sortie ne contient que des nombres.
"""
import json
import sys

LIMITE = 200       # plafond de Google par projet Apps Script
SEUIL_AVERT = 190  # avertissement : il reste 10 déploiements ou moins
SEUIL_ERREUR = 198  # erreur affichée : il reste 2 déploiements ou moins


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


def main(argv):
    texte = sys.stdin.read()
    numeros = lire(texte)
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
