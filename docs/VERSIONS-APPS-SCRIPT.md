# Versions Apps Script — le plafond de 200 et ce qu'on en fait

> **Créé le 19/12/2026 (L09a, GO de Michel).** Mesuré le 19/12 en lecture seule : **198 versions sur 200**, aucune jamais supprimée
> (@1 → @198) ; 13 déploiements, dont la production (épinglée sur la plus récente), un déploiement de test et 11 anciens déploiements
> **conservés exprès** (compatibilité des anciens appareils — décision de Michel, 19/12). Rien ne s'en supprime tout seul.

## Ce qui est automatique (garde-fous, `tools/versions_appsscript.py`)
| Quand | Ce qui se passe |
|---|---|
| Déploiement normal (`deploy-appsscript.yml`) | **150 versions ou plus** : alerte dans le journal · **199 ou plus : BLOQUÉ**, aucune version créée · liste illisible : BLOQUÉ (échec fermé) |
| Code serveur **identique** à celui de la production | **aucune version créée**, rien n'est poussé (la comparaison lit la version épinglée par la production) |
| Retour arrière (`version_existante`) | **jamais bloqué** : il repointe le déploiement sur une version qui existe déjà (`-V`), il ne crée rien |
| Chaque 1ᵉʳ du mois (`versions-controle-mensuel.yml`) | lecture seule ; **rouge dès 150** → e-mail d'échec GitHub = l'alerte |

## Ce qui ne l'est PAS (et pourquoi)
**Supprimer une version.** Google ne le permet que depuis l'éditeur Apps Script (Historique du projet) : il n'y a ni méthode d'API ni commande `clasp`.
La suppression se fait donc **à la main, par blocs**, et jamais sans l'accord de Michel. Elle ne peut pas toucher une version épinglée par un déploiement actif.

## Quand l'alerte sonne
1. Ne PAS relancer en boucle un déploiement bloqué.
2. Demander le nettoyage : la liste des versions à garder (déploiements actifs + versions annotées à la main) est recalculée en lecture seule, puis supprimée **par blocs de ≈ 20**, avec un contrôle de l'application (`?test=1` → `online`) après chaque bloc.
3. Un retour arrière reste possible à tout moment, même à 199 ou 200 versions.
