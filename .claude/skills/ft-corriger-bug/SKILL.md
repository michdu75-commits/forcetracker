---
name: ft-corriger-bug
description: Corriger un ticket de bug Force Tracker précis avec preuve avant/après et contrôles de non-régression, sans publication.
argument-hint: "<ID-ticket et symptôme>"
disable-model-invocation: true
model: inherit
effort: medium
---

Mission : **$ARGUMENTS**. Si l'ID ou le symptôme est insuffisant, poser une seule question avant d'agir. Ne traiter **qu'un ticket** ; ne pas élargir spontanément l'audit.

1. `git fetch origin --all` ; vérifier branche, statut Git et `docs/JOURNAL-DE-PARTAGE.md` avant travail. Une seule session active sur ces fichiers. Travailler sur branche isolée, jamais directement sur `master`.
2. Lire le ticket canonique dans le registre Drive « SUIVI DES BUGS — FORCE TRACKER », puis la passation maître ; se limiter aux pièces liées au ticket. Si Drive inaccessible, le signaler et demander l'export pertinent ; ne pas inventer le statut. Vérifier que le bug n'est pas déjà corrigé et confirmé par l'utilisateur.
3. Reproduire avec données fictives et obtenir un témoin **rouge avant**. Identifier la cause et les vrais chemins concernés ; faire le changement minimal sans dupliquer un calcul ni dégrader les garde-fous.
4. Obtenir **vert après**, puis tests ciblés voisins et contrôles négatifs/mutations pertinents ; vérifier les données, la synchro et le journal si concernés. Ne pas relancer tous les bancs sans justification. La passe D-031 complète reste requise **avant toute publication** de code modifié, pas pour un simple correctif isolé non publié.
   **Défaut d'écran** : le témoin lit l'**écran réellement affiché** (pas seulement la donnée enregistrée), sans redessiner lui-même. **Geste utilisateur** : le jouer **jusqu'à son terme**. **Ajout ou reprise de séance** : recompter le **nombre de séances**, le **volume** et les **records** à la fin du geste.
5. Préserver les décisions validées (dont D-101 : garder la quantité saisie, sans inventer les macros), et l'historique réel. Ne jamais modifier compte réel, journal passé, favoris réels, serveur `Code.js`, master, clone public, ni lancer déploiement, restauration, purge ou fusion sans GO distinct.
6. Livrer une réponse courte : ticket, cause, commit/branche, preuve rouge→vert, autres contrôles, limites, état exact (« branche » ≠ « intégré » ≠ « publié » ≠ « vérifié iPhone »), prochaine action. PDF : voir « Règles communes ». Mettre à jour le registre et la passation si autorisé/possible, sinon fournir un bloc prêt à reporter. Aucune surveillance, aucun réveil programmé ; une notification finale seulement.

## Règles communes
- **Refus** (confidentialité ou autre garde-fou) : l'opération **s'arrête**. Pas d'autre outil, script ou chemin, pas de réattribution à une autre session. La noter « non faite », avec le refus, dans le compte rendu.
- **PDF** : **un seul PDF consolidé par livraison**, produit par le coordinateur (règle d'or 20). Dans une mission coordonnée, aucun PDF individuel ; mission isolée demandée par Michel : règle d'or 14.
- **Skill nommé** : toute mission qui relève de ce Skill le **nomme explicitement** ; la session lit ce fichier et écrit « Skill appliqué : ft-corriger-bug » dans son compte rendu.

N'invoquer ce Skill que sur demande explicite `/ft-corriger-bug` ; le modèle est celui de la session (hérité).
