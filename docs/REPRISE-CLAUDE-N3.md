# Point de reprise — Claude N°3 (contrôle indépendant)

Sauvegarde du 27/12, vers 22 h 10 UTC (23 h 10 Paris).

> ⚠️ Ce dépôt est public. Ce document ne contient ni donnée personnelle, ni secret, ni détail de sécurité.
> Les comptes rendus détaillés sont sur le Drive privé, dossier `05_PILOTAGE_PRINCIPAL` (cités ici par leur titre).

**État : ARRÊTÉ.** Deux refus d'un garde-fou le 27/12. Aucune reprise sans une nouvelle consigne.

## Rôle et règles en vigueur

- Contrôleur indépendant. Ne code pas l'application. Verdicts rendus au Claude Principal.
- Contrôle obligatoire si les tests ou garde-fous changent, pour les données, comptes, sécurité ou serveur, et pour la qualification finale.
- Aucune fusion, aucun déploiement, aucune publication sans GO de Michel.
- Un refus d'un garde-fou = arrêt et signalement, jamais un autre chemin.
- Deux actions déjà refusées par le contrôle automatique, à ne pas refaire autrement ni faire faire par une autre session :
  lancer `tools/clone_build.py --sortie` vers des dossiers autres qu'une sortie dédiée ; inviter une autre session à lancer un essai bloqué ici.

## Versions

| Version | Où elle est | Mon contrôle |
|---|---|---|
| `ft-v1279` | publiée (master) | — |
| `e6c09d9a` | paquet Drive, non poussée | points 1 et 2 : GO (26/12) |
| `8989d931` | paquet Drive, non poussée | recette, 3 points : GO (27/12, 13 h 07 UTC) — **remplacé par le NO GO ci-dessous** |
| `b31c31bf` | paquet Drive ; clone TEST généré depuis elle sur master (`e2e81624`) | **NO GO** (double comptage « Reprendre ») ; recette iPhone réelle en échec |
| `035f35aa` | figée par N°1, paquet Drive ; aucun clone publié selon N°1 | **NON VÉRIFIÉE** |

## Travaux terminés (comptes rendus Drive)

- `2026-12-26_NUIT_N3_contre-examen-N2.pdf`
- `2026-12-26_NUIT2_N3_verdicts.pdf`
- `2026-12-26_N3_verdict_final_379c5746.pdf`
- `2026-12-26_N3_verdict_records_a8787475.pdf`
- `2026-12-26_N3_verdict_points1et2_e6c09d9a.pdf`
- `2026-12-27_N3_verdict_recette_8989d931.pdf`
- `2026-12-27_N3_controle_lot6_6847bd75.pdf`
- `2026-12-27_N3_lacunes_tests_b31c31bf.pdf`

## Résultats des essais déjà exécutés (27/12, avant 16 h UTC)

- Sur `b31c31bf` : `seance_fenetres` 49/49, `decote` 44/44, `autre_activite` 138/138, tous verts.
- Témoins `R27-1, 2, 4, 5, 6, 7, 8` et `D-40, 41, 42` : rouges sur `16d0d5e6`, verts sur `b31c31bf`.
- Lot 6 (`6847bd75`), hors ligne : RGPD 83/0, installation 10/0, Apps Script 75/0 ; la mutation de la limite fait rougir `C15`.
- D-031 : jamais lancée par moi.
- Après la mission de 17 h 43 UTC : **aucun essai exécuté**.

## Anomalies connues

1. **Double comptage « Reprendre »** (`b31c31bf`) : une copie reprise avec une série faite de plus donne 2 séances ;
   une date changée aussi. La carte annonce pourtant que rien n'est additionné. Non corrigé à `b31c31bf`.
   `035f35aa` n'annonce que le chrono et les RIR : à considérer toujours ouvert.
2. **Recette iPhone réelle de Michel** (`b31c31bf`, deux onglets Safari) : le chrono ne démarre pas toujours dans
   l'autre onglet ; décocher dans B ne l'arrête pas en A ; après un abandon en A, le chrono et les boutons RIR restent
   en B ; le record reste périmé en B jusqu'à actualisation. N°2 propose un correctif (`035f35aa`), non vérifié par moi.
3. Supprimer la seule série faite ne coupe pas le repos : **décision de Michel en attente**.
4. Lot 6 : la liste des données conservées sur le téléphone est incomplète (détail dans le compte rendu).
5. **Lacunes des essais** : `D-24` déclenchait lui-même le rafraîchissement qu'il devait vérifier ; `D-22` ne terminait
   jamais la séance reprise ; aucun témoin à deux fenêtres avec un repos en cours ; retirer le rafraîchissement après
   « Mettre à jour » laisse 93 témoins verts. Navigateur d'ordinateur, heure figée : ni onglet en veille, ni Safari.

## Mission du 27/12, 17 h 43 UTC (recette iPhone) — état

| Point | État |
|---|---|
| 1. Pourquoi les essais étaient verts | **Partiel** : deux pages actives sur navigateur d'ordinateur, heure figée ; jamais d'onglet mis en veille, jamais Safari ; mes sondes regardaient le chrono, pas les boutons RIR. Piste lue, **non testée** : `_ftAlignerRepos` n'arrête le repos à distance que si la fenêtre l'avait en mémoire. |
| 2. Témoins « onglet en veille » | Non écrits |
| 3. Onglet B périmé : ancien record réécrit, séance écrasée, perdue ou comptée deux fois ? | **NON VÉRIFIÉ** (priorité de Michel : l'intégrité des données) |
| 4. Verdict sur la version figée | Non rendu : aucun GO |

## Incidents du 27/12

- Vers 17 h 45 UTC : refus du garde-fou de confidentialité (affichage d'extraits d'un fichier de code). Arrêt.
  Inscrit au dossier de signalement Anthropic (cas 6).
- Vers 17 h 52 UTC, après un GO de Michel limité aux essais à l'écran : second refus (préparation d'une copie locale du
  clone). Arrêt. Transmis au Principal pour ajout au dossier ; **ajout non vérifié par moi**.
- Changement de conteneur le 27/12 : les bancs d'essai locaux, copies et outils de l'ancien conteneur sont **perdus**.
  Seuls GitHub et le Drive subsistent.

## Point de reprise exact

Arrêté après le second refus. Aucune action de contrôle depuis. À faire si Michel relance, dans cet ordre :

0. Préalable : une façon **autorisée** de préparer et lancer l'application malgré le garde-fou. Sans elle, rien
   de ce qui suit n'est possible depuis ma session.
1. Intégrité depuis un onglet périmé sur `035f35aa` (record, séances, double comptage).
2. Chrono après abandon et boutons RIR sans séance, onglet remis au premier plan.
3. Verdict GO / NO GO sur `035f35aa`, avec la liste du non-vérifié.

### À défaut : recette manuelle sur iPhone (clone, données fictives)

Le clone publié est celui de `b31c31bf`, pas de la nouvelle version.

1. Deux onglets A et B. Dans A, terminer une séance avec un exercice à 100 kg × 5, puis actualiser B.
2. Dans A, terminer une deuxième séance du même exercice à 110 kg × 5 (record attendu : 123,8).
3. Revenir sur B **sans actualiser** et y terminer une petite séance à 50 kg × 5.
4. Actualiser les deux onglets : les trois séances sont là et le record reste à 123,8.

Record redescendu à 112,5 ou séance manquante = **bloquant**. Si B affiche déjà 123,8 avant l'action de l'étape 3,
le cas n'est pas reproduit. Cette recette ne couvre qu'une action qui enregistre, pas toutes.
