# Claude N°2 (Séance) — sauvegarde et point de reprise du 27/12/2026

⛔ **Dossier de sauvegarde : ne pas le fusionner dans `master`.** Rien ici n'est publié ni déployé. Aucune de ces branches
n'a passé la D-031 complète.

## Restaurer

`branches-n2.bundle` contient 10 branches (tout ce qui n'était pas déjà sur GitHub). Depuis un clone complet du dépôt :

```bash
git fetch --all
git fetch docs/sauvegarde-N2-2026-12-27/branches-n2.bundle 'refs/heads/*:refs/heads/*'
```

Essai fait avant le push : 10 branches sur 10 identiques, aucun objet manquant.

## Travaux terminés, sur branche, non publiés

| Branche (`claude/…`) | Commit | Base | Contenu | Contrôles exécutés |
|---|---|---|---|---|
| `fantome-repos-rir-local` | `035f35aa` | candidat `b31c31bf` | Chrono et RIR fantômes dans le 2ᵉ onglet après un abandon ou une fin | fenêtres 54/0 (témoins R27-11..15, 4 rouges avant), repos 61/0, seance_ui 85, session_integrity 93, s2_nav 48, rec1279 42, cor_recette 96, seance_rec 87, decote 44, autre_activite 138 ; mutations M33-M35 3/3 |
| `ch41-repos-exercice-local` | `8708738a` | `master` `e3d2d6cc` | « Repos » dans le menu ⋯ de chaque exercice (évolution, séparée de la mise à jour en cours) | repos 68/0 (témoins C-REP-41, 7 rouges avant), 8 bancs voisins verts, mutations K1-K5 5/5 |
| `ch37-apercu-import-local` | `bcd52582` | `master` `e3d2d6cc` | Répétitions modifiables sur l'aperçu d'import d'un programme | import_fidelite 164/0 (témoins IIF-CH37), 5 bancs d'import verts, mutations C37a-c 3/3 |
| `recette-3pts-local` | `d222aa1c` | `16d0d5e6` | Trois points de la recette iPhone (chrono entre onglets, record après échange, double comptage partiel). Code repris dans le candidat `b31c31bf` | fenêtres 49/0, decote 44/0, autre_activite 138, repos 61/0 ; mutations M23-M32, R09, R10 tuées |

Conflits mesurés entre `fantome`, `ch37` et `ch41` : **`docs/JOURNAL-DE-PARTAGE.md` seul** (garder les lignes des deux côtés).

## Travaux plus anciens, conservés dans le même paquet

| Branche (`claude/…`) | Commit | État |
|---|---|---|
| `records-echange-local` | `e9e9579a` | repris à l'identique dans le candidat |
| `nuit2-204-206-207-local` | `4cd2bd07` | repris à l'identique dans le candidat |
| `nuit3-ecritures-directes-local` | `9c8db9a8` | 10 patchs sur 11 repris à l'identique |
| `nuit3-version-de-cote-local` | `d4314092` | 9 patchs sur 11 repris à l'identique |
| `f2b-client-sur-e6c09d9a-local` | `2026f1b0` | F2-B client porté sur `e6c09d9a`, **non intégré** (28/28, mutations 26/26 à sa livraison ; conflit noté sur `Code.js`, `handleSaveProfile_`) |
| `f2b-client-origine-local` | `5cc82732` | F2-B client avant portage, **non intégré** |

Les résultats de ces branches ne sont pas rejoués aujourd'hui.

## Non testé

- Aucune des branches ci-dessus n'a la D-031 complète.
- Aucun essai sur iPhone du correctif chrono/RIR, de CH-37 ni de CH-41.

## Anomalies connues, non corrigées

1. **Onglet périmé : cocher une série réécrit une séance abandonnée ailleurs** (constaté le 27/12 ; hors de la demande
   « chrono et RIR »). Décision de Michel attendue.
2. **« ↩ Reprendre » peut compter deux fois** si la version mise de côté a plus de travail que la séance comptée, ou si la
   date a changé. Correction **non faite** (refus du filtre de confidentialité, arrêt). Ne pas toucher ce bouton sur une
   version dont une partie est déjà dans l'historique.
3. Après réouverture de l'application, décocher la série qui avait lancé le repos ne l'arrête plus (repère en mémoire seule).
4. Retour « boutons rognés pendant un appel » (CH-29) : non reproduit, rien modifié ; il faut le modèle d'iPhone et une capture.
5. Un commit des branches `nuit3-*` a ajouté par erreur un lien `node_modules` pointant vers un dossier temporaire : à ne pas
   reprendre lors d'une intégration.

## Non sauvegardé, volontairement

- `claude/candidat-cardio-lacunes-local-2026-12-22` et `claude/correctifs-recette-22-12-local` : leur historique contient un
  identifiant privé, **elles ne doivent jamais être poussées**. Leur seul contenu propre est le commit `cf2fb770`
  (banc de préparation cardio et fiche BUGS §199, aucun code applicatif) ; le reste existe sur `recette-3pts-local`.
- Les fichiers temporaires de travail (sondes, journaux de tests, captures) : ils ne sont pas nécessaires à la reprise.

## Point de reprise exact

1. **Attendre les décisions de Michel** : anomalie 1 (la coche), anomalie 2 (« Reprendre »), pastille bleue du « + »
   (CH-30 : dessin voulu par D-085, rien modifié).
2. **Intégration** : `035f35aa` envoyé à N°1 sur la base `b31c31bf` ; vérifier auprès de N°1 s'il est intégré.
3. **CH-37 et CH-41** : prêtes, en attente d'une décision d'intégration. À la publication : numéro de version,
   mention utilisateur (règle d'or n°11 ; textes déjà écrits pour CH-41, à écrire pour CH-37) et D-031.
4. Aucun autre chantier ouvert par N°2 ; aucun test en cours.
