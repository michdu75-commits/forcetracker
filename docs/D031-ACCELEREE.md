# ⚡ D-031 accélérée — la passe complète, ENTIÈRE, jouée en 3 processus

> **Statut : ADOPTÉE le 24/10/2026 (`D-113`, VALIDÉE par Michel)** — *proposée et qualifiée le même jour sur la branche
> `claude/d031-acceleree`, intégrée à master par la fusion `3bc75ab9`, sans publication ni redéploiement.*
> Michel, mot pour mot : *« Je valide : le protocole de sécurité R1 à R4 ; une passe classique de contrôle au moins une fois par semaine où une publication intervient ; aucun rééquilibrage supplémentaire des trois processus pour le moment ; la validation de D-113 après intégration conforme. »*
> ⛔ La passe classique `bash tools/passe_valide.sh` n'est **pas retirée** : elle reste **obligatoire** dans les cas
> R1 → R4 (§5), et `D-031` (sur quel arbre la passe doit avoir tourné) s'applique aux deux formes.
> Origine : l'expérience OPTI-TEST-02 (session-A, 23-24/10, sur copies de `ft-v1259` ; six fichiers livrés sur
> `claude/opti-test-02-livraison` @ `bf5d584f`, empreintes sha256 vérifiées), puis la qualification ci-dessous
> (session-B, 24/10, sur le code de `ft-v1260`).

## 1. Ce que c'est — et ce que ce n'est pas

- **Les mêmes contrôles, aucun réécrit.** `tools/decouper_passe.js` lit `tests/parcours/runner.js` (sans le modifier)
  et en écrit **3 copies temporaires** `tests/parcours/runner.part-3-{0,1,2}.js` : chaque instruction de premier niveau
  y est **gardée telle quelle** ou **remplacée par « ; »**. `tools/verifier_decoupe.js` **contre-vérifie** les copies
  sans faire confiance au découpeur (rien d'oublié, rien de doublé, rien de réécrit). Les 3 copies tournent **en même
  temps**, puis sont **supprimées**.
- **Ce qui est joué dans chaque processus** : l'infrastructure (serveur, navigateur, enveloppes et **preuve** du garde
  réseau, fermeture, ligne de total). **Ce qui est joué une seule fois** : chaque module awaité (tous ses appels dans
  le même processus, selon `tests/parcours/repartition-3.json`) ; tout le reste — les blocs du runner, la page
  partagée, les autres contrôles du garde, les contrôles de source après la fermeture — dans le **processus 0**, dans
  l'ordre.
- ⛔ **Ce n'est PAS un sous-ensemble.** Le refus du 13/09 tient (`docs/PROTOCOLE-DEUX-SESSIONS.md` §2) : *un
  sous-ensemble ne remplace rien*. Ici, **chaque** contrôle de la passe classique est joué.
- **Le seul écart attendu** : les **19 témoins du garde** (16 `D031S-I` + 3 `D031S-II`) sont joués dans **chaque**
  processus — chaque processus doit prouver son propre garde réseau. Le total réparti vaut donc le total classique
  **+ 2 × 19** ; la ligne « équivalent séquentiel » le retire.
- **Fermé par défaut** : une instruction que le découpeur ne sait pas classer **arrête** la découpe (code 3) et
  `passe_repartie.py` renvoie vers la passe classique. ⛔ **L'ancien découpeur d'OPTI-TEST-02 ne doit plus servir** :
  sur le runner actuel il triplait **en silence** 4 instructions (3 contrôles du garde et `d031s_rir_superset`) —
  `BUGS.md` §102.

## 2. Les commandes

```bash
python3 tools/passe_repartie.py 3 <dossier des journaux>        # la passe, ses 8 conditions, les copies retirées
node tools/banc_journal_qty_guard.js > <dossier>/banc-journal_qty_guard.log   # À PART, comme en classique
```
⚠️ **Le banc `journal_qty_guard` n'est pas dans le runner** (bloc asynchrone, `BUGS.md` §61) : ni la passe classique
ni la répartie ne le jouent. Il se lance **à part**, seul sur la machine, quand le sélecteur le demande.

## 3. Les 8 conditions — toutes, sinon NON VALIDE

| | condition | comment elle se vérifie |
|---|---|---|
| ① | une **ligne de total** dans chacun des 3 journaux | `TOTAL CROISÉ : N ✅ · M ❌` lue dans `p0.log`, `p1.log`, `p2.log` |
| ② | chaque processus a fini en **code 0** | le code du `node` lui-même, jamais celui d'un tube (leçon du 13/09) |
| ③ | l'**arbre n'a pas changé** pendant la passe | `git rev-parse HEAD` avant = après |
| ④ | **aucune publication concurrente** | `git fetch -q --all` puis `git rev-list --count HEAD..origin/master` = 0 |
| ⑤ | **0 rouge réel**, tous journaux confondus | rouges ancrés en début de ligne (`^\s+❌`) — un ❌ dans un libellé n'en est pas un |
| ⑥ | **aucun plantage, aucune interruption, aucun défaut de garde** | aucun « a PLANTÉ », « PASSE INTERROMPUE AVANT LA LIGNE DE TOTAL », « GARDE RÉSEAU NON PROUVÉ »… |
| ⑦ | les **témoins du garde** présents, **verts**, et **les mêmes** dans chaque processus | 19 aujourd'hui (16 `D031S-I` + 3 `D031S-II`) |
| ⑧ | **copies retirées, dépôt revenu à son état d'avant** | `git status --porcelain` avant = après, aucun `runner.part-*.js` |

⚠️ ⑦ compare les processus **entre eux** et exige le vert ; il ne compte pas « 19 » en dur — si le runner gagne ou
perd un témoin du garde, le nombre change légitimement. **À chaque qualification**, le nombre se vérifie contre la
passe classique du même commit (la comparaison ci-dessous le fait).

## 4. La comparaison classique ↔ répartie (qualification)

```bash
bash tools/passe_valide.sh <réf>/p0.log                              # la classique, SEULE sur la machine
python3 tools/passe_repartie.py 3 <cand>                             # puis la répartie, SEULE
python3 tools/comparer_passes.py <réf> <cand> --normaliser tests/parcours/comparaison-normalisation.json
```
- **Multiensembles de (libellé, verdict)**, témoin par témoin : chaque processus porte tout le garde ; la réunion,
  moins 2 copies du garde, doit être **IDENTIQUE** à la classique — mêmes libellés, mêmes verdicts, mêmes nombres.
  Les bancs à part (`banc-*.log`) se comparent banc par banc.
- **Normalisation : 3 règles, 4 libellés, rien d'autre** — ils **affichent l'horloge** de la passe et changent même
  entre deux classiques : `B-D086-⑫a` ×2 (l'heure, `tests/parcours/ux_d086.js` l. 299) · `PS-E13` et `PS-E14` (une
  date calculée depuis le jour, `tests/parcours/progres_seances.js` l. 287 et 299).
  ⛔ **Jamais de règle pour faire disparaître un écart de la passe répartie** : une règle ne s'ajoute que si elle est
  **établie entre deux passes CLASSIQUES** (R0 ↔ R1), et la sortie compte chaque libellé touché.

## 5. ⚖️ Politique — quand la classique reste obligatoire, quand la répartie suffit (validée par Michel le 24/10)

**La répartie suffit** pour la passe complète finale (`D-031`) d'une livraison, **aux trois conditions** :
1. `passe_repartie.py` dit **PASSE RÉPARTIE VALIDE** (les 8 conditions) ;
2. la méthode est **qualifiée pour l'état courant** : aucun « déclencheur de requalification » (ci-dessous) n'a changé
   depuis la dernière qualification réussie ;
3. elle tourne **seule** sur la machine, **à n'importe quelle heure** : l'horloge virtuelle (08 h 00 de Paris, à la date réelle) et `TZ=Europe/Paris` sont posés par le lanceur
   et prouvés par les témoins `D031S-VIII` (**A14, décision de Michel, 05/12/2026, `D-200`**). Avec `FT_HORLOGE=reel` (contrôle de dérive R4, diagnostic), le créneau sûr
   ci-dessous — **heure RÉELLE de Paris, départ à partir de 03 h 30, fin avant 23 h 30** — s'applique de nouveau.
   *(Ancienne condition 3, remplacée le 05/12/2026 et gardée ici (R30) : « elle tourne seule sur la machine, dans le créneau sûr — heure RÉELLE de Paris, été comme hiver : départ à partir
   de 03 h 30, fin avant 23 h 30 » ; elle reste la règle de toute passe à l'horloge réelle et de toute passe lancée avant cette date.)*

**⏱️ Le créneau sûr — la condition 3 en détail** *(règle du 30/11/2026, GO de Michel ; elle REMPLACE les « fenêtres de minuit » en UTC)*
> ↪️ **05/12/2026 (A14, `D-200`)** : ce créneau n'est plus la règle par défaut (la D-031 tourne à toute heure sous horloge virtuelle) ; il s'applique **encore** avec `FT_HORLOGE=reel`
> (contrôle de dérive R4, diagnostic) et à toute passe lancée avant cette date. Texte conservé tel qu'écrit.
- **Départ au plus tôt : 03 h 30 (Paris)**, toute l'année. **Fin au plus tard : 23 h 30 (Paris).** **Départ au plus tard =
  23 h 30 − 1,2 × la dernière durée mesurée** (arrondi vers le bas à 5 min ; à réappliquer dès que la suite grossit).
- **Avec les dernières passes mesurées** (28/11/2026, `BUGS.md` §168 : **répartie 55,2 min**, 00:11 → 01:06 UTC ;
  **classique 117 min**, 01:06 → 03:04 UTC) : **répartie : départ au plus tard 22 h 20** · **classique : départ au plus
  tard 21 h 05**. *(Les durées du 24/10 — 37,2 et 96,2 min, tableau du §8 — sont périmées pour ce calcul.)*
- **Pourquoi** : (a) avant 01 h (hiver) ou 02 h (été) à Paris, le jour UTC et le jour de Paris ne coïncident pas — des
  fixtures datées en UTC disent « hier » pendant que la page dit « aujourd'hui » ; (b) la nuit des changements d'heure,
  02 h–03 h n'existe pas (mars) ou existe deux fois (octobre) ; (c) une passe ne doit franchir **ni minuit de Paris ni
  minuit UTC** ; (d) la bascule du soir de 20 h n'est plus un obstacle : le bloc `CXXV` est vert à l'heure réelle
  (22 h 16), à 14 h et à 21 h posées (mesuré le 30/11/2026).
- **⛔ Pourquoi l'ancienne règle est retirée (R30)** : les « fenêtres de minuit » (21:40–22:05 et 23:40–00:05 UTC) étaient
  écrites pour l'heure d'été (22:00 UTC = minuit à Paris). **Depuis le 25/10/2026, minuit à Paris = 23:00 UTC** : la
  première ne protégeait plus rien, et la règle autorisait une passe entre 23 h 40 et minuit, heure de Paris.
- **Heures consignées** : les heures **réelles** de départ et de fin sont notées dans le compte rendu de la passe ; une
  passe sortie du créneau est **à confirmer** (R2, la classique tranche), jamais validée d'office.
- **Vocabulaire — ne pas confondre** : l'**heure réelle de lancement** est celle de l'horloge de la machine quand la passe
  démarre : **c'est la seule dont parle ce créneau**. L'**heure virtuelle de référence** est celle que verraient les
  tests au départ **si** une horloge virtuelle (chantier en développement local, **non qualifié, non en service**) était
  active : elle ne change rien à ce créneau tant que ce chantier n'est pas qualifié ; une fois qualifié, il remplacera
  cette condition par « à toute heure ».
  ↪️ **Fait le 05/12/2026** : qualifié (§ 10) et adopté (A14, `D-200`) — la condition 3 est remplacée ; ce chantier est EN SERVICE.
- **⛔ Aucune application rétroactive** (décision de Michel, 30/11/2026) : cette règle ne vaut que pour les passes
  **lancées après son entrée en vigueur**. **Exception explicite** : la D-031 complète du candidat de Claude N°2,
  **programmée à 00:10 UTC (01 h 10 à Paris) le 01/12/2026**, l'a été sous la règle précédente, qu'elle respecte (hiver,
  hors nuit de changement d'heure : le jour UTC et le jour de Paris coïncident dès 01 h 00 à Paris) : **elle reste
  valide ; aucune requalification et aucune confirmation supplémentaire ne lui sont demandées au titre de cette règle.**
- **Règle précédente — retirée, gardée ici pour les passes antérieures** : « hors des fenêtres de minuit (21:40–22:05 et
  23:40–00:05 UTC) ».

**La classique reste OBLIGATOIRE** :
- **R1 · requalification** (une classique **et** une répartie sur le **même commit**, comparaison **IDENTIQUE**) quand
  change : l'un des 6 fichiers ; l'**infrastructure** du runner (serveur, navigateur, garde réseau
  `tests/_garde_reseau.js`, `tests/_plantages.js`, fermeture, ligne de total) ; l'**environnement** (Playwright,
  Chrome, Node — comme le 24/10) ; la **répartition** (un module change de processus).
- **R2 · confirmation** : un rouge, un plantage, une interruption ou une condition non verte en répartie → **la
  classique tranche** avant d'accuser le code. Rouge confirmé = vrai défaut ; vert en classique = **anomalie de la
  répartie** → retour à la classique jusqu'au diagnostic. ⛔ Jamais de vert présenté sans ces conditions.
- **R3 · refus du découpeur** (structure inconnue du runner) → classique ; c'est automatique (code 3, message).
- **R4 · contrôle de dérive** : une classique **au moins une fois par semaine où une publication intervient**, sur le même commit qu'une
  répartie, comparée. C'est le seul filet contre une **dépendance d'ordre entre modules** (un module qui ne passe
  que parce qu'un autre, désormais dans un autre processus, a laissé un état) — aucune des 8 conditions ne la voit.
  ⭐ **Précisé le 05/12/2026 (A14, consigne de Michel)** : ce contrôle se joue **à l'horloge RÉELLE** (`FT_HORLOGE=reel`), dans le créneau sûr ci-dessus (heure RÉELLE de Paris,
  départ ≥ 03 h 30, fin ≤ 23 h 30) : c'est lui qui voit ce que l'horloge virtuelle ne peut pas voir — une dépendance à l'heure réelle de la machine. **Sa première occurrence
  est à jouer à la prochaine publication** (le contrôle de dérive A12 n'a pas été joué dans la qualification du 05/12).

### 5 bis. ⏱️ G1 — la classique de calibrage joue aussi le R4, le contrôle final est la répartie (26/12/2026, `D-218`)
Décision de Michel (transmise par Claude Principal le 26/12) : gagner du temps **sans perdre aucun contrôle**. Quand une passe recalibre les identités :
1. **répartie** sur le commit du code (découverte, comme avant) ;
2. **classique par tranches, à l'heure RÉELLE** (`FT_HORLOGE=reel`, créneau sûr du §5), **comparée** à la répartie du même commit (`tools/comparer_passes.py`, qui tient les libellés `D031S-VIII ②/⑧` « heure réelle » et « heure virtuelle » pour le même témoin, et eux seuls) : elle est à la fois le calibrage croisé **et** le R4 ;
3. commit du manifeste seul, puis **répartie de contrôle** sur ce commit.

La classique rejouée sur le commit du manifeste **disparaît**. ⛔ Conditions : le commit du manifeste ne change **que** `tests/recette/temoins-attendus.json` (sinon, classique) ; tout rouge ou écart → classique (R2) ; hors recalibrage, rien ne change (R1 → R4). Gain mesuré sur la passe de `ft-v1279` : **135 min** (419 → 284).

**G2 (26/12, même décision)** : 11 modules lourds qui tombaient tous dans le processus 0 sont répartis (`repartition-3.json`, découpe vérifiée par `tools/verifier_decoupe.js`). Estimation d'après les bancs joués seuls : une répartie **≈ 50 min au lieu de 75** (processus 0 ≈ 48 · 1 ≈ 48 · 2 ≈ 48). ⚠️ À **mesurer** à la prochaine D-031 (comme la durée par module) ; la répartition a changé, donc **R1** s'applique à cette prochaine passe (répartie + classique sur le même commit).

**Ce qui ne change pas** : `D-031` (sur quel arbre la passe doit avoir tourné ; ce qu'on peut ajouter après elle),
le sélecteur de recette, les bancs à part, les petits bancs pendant le travail.

## 6. Retour arrière — en une ligne

`bash tools/passe_valide.sh` n'a **jamais changé** : on y revient, et on retire les 6 fichiers
(`git rm tools/decouper_passe.js tools/verifier_decoupe.js tools/passe_repartie.py tools/comparer_passes.py
tests/parcours/repartition-3.json tests/parcours/comparaison-normalisation.json`). Rien d'autre ne dépend d'eux :
`tests/parcours/runner.js`, les tests et l'application ne sont pas modifiés.

## 7. Limites résiduelles — dites, pas cachées

- **Charge** : 3 navigateurs à la fois (charge ~9 sur 4 cœurs, OPTI-TEST-02). D'où « seule sur la machine » ; une
  machine plus lente rendrait des délais plus serrés — un rouge de délai se confirme en classique (R2).
- **Dépendances d'ordre** entre modules : invisibles aux 8 conditions → R4.
- **Modules hors répartition** : un module ajouté au runner sans entrée dans `repartition-3.json` tourne **dans le
  processus 0** — couvert, jamais perdu, mais il **allonge** le processus 0. Le 24/10 : 2 modules Nutrition V2
  (`nut2_parcours.js`, `nut_v2_p1_croise.js`), mesurés §8. Une nouvelle répartition se **mesure** et se requalifie
  (R1), elle ne s'écrit pas à la main. ↪️ *Michel, 24/10 : « aucun rééquilibrage supplémentaire des trois processus pour
  le moment ».*
- **Les 4 libellés horodatés** restent dans les tests : les corriger, c'est modifier des tests (preuve propre et
  accord de Michel).
- **Conteneur qui redémarre** (2 fois en 12 h pendant OPTI-TEST-02) : une passe coupée n'a pas de ligne de total → elle
  est **invalide**, jamais verte ; on la relance.
- **Non mesuré** : 2 processus (retiré par Michel avant de démarrer), 4 processus (charge).
- Le rapport PDF d'OPTI-TEST-02 n'était pas accessible à la session-B (ni dans le dépôt, ni sur le Drive) : la
  qualification s'appuie sur la passation de la session-A et sur ses propres mesures.

## 8. La qualification du 24/10/2026 (code de `ft-v1260`, commit `ee61e669`)

| | classique (référence) | répartie (3 processus) |
|---|---|---|
| verdict | **PASSE VALIDE** (4 conditions) | **PASSE RÉPARTIE VALIDE** (8 conditions) |
| total | **7 920 ✅ · 0 ❌** | **7 958 ✅ · 0 ❌** = 7 920 + 2 × 19 (équivalent séquentiel : 7 920) |
| par processus | — | p0 : 5 577 · p1 : 1 041 · p2 : 1 340 ; 19 témoins du garde, verts, dans chacun (`SORTIE = 0` partout) |
| durée | **96,2 min** (12:52 → 14:28 UTC) | **37,2 min** (14:29 → 15:07 UTC) ; fin de p0 à 37,3 min · p1 33,6 · p2 34,1 |
| banc `journal_qty_guard` (à part, seul) | 23 OK / 0 rouge | 23 OK / 0 rouge, identiques libellé par libellé |

- **Comparaison** (`tools/comparer_passes.py`, puis une contre-vérification indépendante qui relit les journaux
  elle-même) : **IDENTIQUE** témoin par témoin. Écarts bruts : 2, tous deux `B-D086-⑫a` (l'heure de la passe) ; les
  règles d'horloge touchent exactement les 4 libellés documentés, de chaque côté.
- **Deux classiques du même jour** (celle du matin, code de `ft-v1260`, et la référence) : identiques après les mêmes
  règles — aucun autre libellé ne dépend de l'horloge.
- **Les modules Nutrition V2 hors répartition** (`nut2_parcours.js` : 111 témoins · `nut_v2_p1_croise.js` : 16) : joués
  dans le **processus 0 seulement**, mêmes témoins que la classique, tous verts. Ils coûtent **~3,3 min** (136 + 60 s) au
  processus 0, qui est **le plus long** : sans eux, il finirait vers 34 min. Une autre répartition gagnerait 1 à 2 min au
  mieux (estimation, **non mesurée**) — elle se mesure et se requalifie (R1), elle ne s'écrit pas à la main.
- **Gain réel** : 96,2 → 37,2 min, **×2,6, soit −59 min par validation complète** (le banc à part, ~23 s, est le même
  des deux côtés). L'objectif de 33-35 min est dépassé de 2 à 4 min, et la mesure dit pourquoi : les 2 modules V2 en p0.
- **Retour arrière rejoué à blanc** : sans les 6 fichiers, l'arbre est identique à master (`5cf5b8cb`) et
  `check_regles` est vert.

## 9. La reprise par tranches (QUALIF-REPRISE-01, 05/12/2026) — ✅ OUTIL INTÉGRÉ SUR MASTER (GO de Michel, 05/12) · ⚠️ la POLITIQUE du §5 est INCHANGÉE
> **Pourquoi** : quatre redémarrages du conteneur en quatre jours ; une passe interrompue ne valait RIEN (aucune ligne de
> total) — jusqu'à ≈ 2 h de calcul perdues. ⛔ **Ce paragraphe ne change PAS la politique du §5** tant que Michel n'a pas
> décidé (règle d'or #15). Détail, chiffres et limites : `BUGS.md` §181.
```bash
python3 tools/passe_repartie.py                      # K = 3, 3 à la fois : exactement la passe des §1-§3
python3 tools/passe_repartie.py 10 <dossier> --travailleurs 3      # 10 tranches (repartition-10.json), 3 à la fois
# interrompue (redémarrage, arrêt) ? RELANCER LA MÊME COMMANDE : seules les tranches non scellées sont rejouées
python3 tools/passe_repartie.py 10 <dossier> --recommencer         # repartir de zéro (l'ancien état est ARCHIVÉ, jamais effacé)
python3 tools/banc_passe_reprenable.py               # le banc hermétique (30 témoins)
python3 tools/mut_passe_reprenable.py                # la garde de mutations (22 : 20 qui rougissent, 2 équivalentes)
```
- **Ce qui est scellé** : une tranche qui finit PROPREMENT (code 0, ligne de total, garde prouvé, aucun rouge). Le sceau
  porte l'arbre, K, l'empreinte de la répartition, **les DEUX jours (UTC et Paris)**, le distant et l'empreinte du journal.
- ⛔ **Une reprise n'est pas une faveur** : une tranche finie en rouge ou en erreur n'est JAMAIS rejouée pour avoir du
  vert ; une tranche interrompue dont le journal porte déjà un rouge, un plantage ou un garde non prouvé est un rouge ;
  arbre, distant, répartition et les deux jours doivent être ceux du premier départ (sinon `--recommencer`).
- **Verdict** : les huit conditions d'avant **plus ⑩ « sceaux cohérents »** ; il dit combien de tranches ont été
  **rejouées** et si un **redémarrage** est constaté ; **un banc ne peut jamais produire un verdict VALIDE**
  (`PASSE_TRANCHE_CMD` force NON VALIDE).
- **Mesuré** (3 vraies passes + 2 classiques, même arbre, mêmes 9 924 identités) : K = 10 sans interruption **42,7 min** ;
  K = 3 **57,3 min** ; K = 10 avec arrêt brutal à 25 min **puis reprise : 56,4 min, VALIDE, 3 tranches rejouées**.
  **Perte maximale = la chaîne (≈ 28 min)** tant que `runner.js` n'est pas découpé.
- **Limites dites** : un SIGKILL n'est pas un redémarrage du conteneur (la détection n'en est éprouvée que par le banc) ·
  **rien ne se relance seul** : quelqu'un doit relancer la même commande · les identités `MAJV-*` liées au numéro de
  version obligent à recalibrer le manifeste à chaque changement de numéro (idée à part, non construite).
- **Décisions de Michel (05/12/2026)** : ✅ **GO du push** donné (outils + documentation, aucun fichier applicatif, aucun numéro de
  version), avec une **exception PONCTUELLE** pour les six identités `MAJV-*` liées au numéro de version, **exclusivement pour cette
  intégration** ; le verdict NON VALIDE de la passe sur l'arbre fusionné reste consigné ; **aucun assouplissement permanent des
  critères D-031** (la classique reste obligatoire, R1 → R4). **Restent à prendre** : la définition d'une passe valide *par tranches*
  (reprise comprise) comme politique officielle, et le seuil de durée d'une tranche. **À coordonner avec N°1** : supprimer
  définitivement la dépendance des libellés `MAJV-*` au numéro de version, en mutualisant le prochain calibrage avec E9.

**⛔ Règle de la reprise par tranches — jamais de mélange de références horaires** *(consigne de Michel, 05/12/2026, `D-200`)*. Une passe reprise **garde la référence horaire de son premier départ** : le même `FT_HORLOGE_REF` (ou `08:00` par défaut), ou le même `FT_HORLOGE=reel`. **On ne réunit JAMAIS des tranches jouées sous des références différentes** — leurs identités et certains libellés dépendent de l'heure vue par les tests (le libellé `B-D086-⑫a` affiche l'heure de la passe). Au moindre doute (référence oubliée à la reprise, journal sans référence lisible), **on repart de zéro**. ⚠️ **Limite dite, pas cachée** : les sceaux de reprise de Claude N°2 **ne portent pas encore le régime horaire** — la règle est de **discipline**, l'outil ne la vérifie pas ; ajouter le régime au sceau (consigné le 05/12, **NON construit**) modifierait `tools/passe_repartie.py`, outil de N°2, et rouvrirait la qualification de l'arbre : à décider avec Michel.

## 10. ⏱️ L'horloge virtuelle des passes — « la D-031 à toute heure » (Lot 1, 30/11/2026 ; `D-196` → `D-199`)

> ✅ **MISE À JOUR du 05/12/2026 (soir) — QUALIFIÉ, A14 VALIDÉE, INTÉGRÉ SUR MASTER** (GO de Michel, `D-200`) : « A14 validée. GO pour l'intégration d'E9 sur master, sans modification applicative ni changement de version. Conserve le contrôle hebdomadaire R4 à l'heure réelle. Attention à la reprise par tranches : ne mélange jamais des tranches provenant de références horaires différentes. Ne rejoue pas les qualifications acquises si l'arbre qualifié est inchangé. Préviens directement N°2 dès l'intégration vérifiée. » La condition 3 du § 5 est **remplacée** par « à n'importe quelle heure » (l'ancien texte est gardé dans le § 5) ; le contrôle R4 hebdomadaire **reste à l'horloge RÉELLE** ; la reprise par tranches ne mélange jamais deux références horaires (§ 9). **Version : aucune** (outillage de test ; production `ft-v1272` inchangée). L'« ÉTAT » et la note de qualification qui suivent sont **l'état d'avant l'intégration, conservés tels qu'écrits**.
>
> ⚠️ **ÉTAT : DÉVELOPPÉ ET TESTÉ EN LOCAL SUR UNE BRANCHE INDÉPENDANTE — NON QUALIFIÉ, NON FUSIONNÉ, RIEN EN SERVICE.** La qualification complète
> (R1, balayage horaire, calibrage des nouvelles identités) attend la publication du candidat de Claude N°2. **Tant qu'elle n'est pas faite, c'est
> la règle du créneau (§5, condition 3) qui s'applique.**
>
> 🧪 **Premier essai (pas 1.5 du plan) — passe répartie du 01/12/2026, lancée à 00 h 09 Paris** (la pire heure : Paris est déjà au 01/12, la machine encore au 30/11),
> **53,2 min, 9 838 ✅ · 0 ❌ ; toutes les conditions vertes sauf ⑨** : 8 identités nouvelles à calibrer (`D031S-VIII`) et `PS-E44`, dont le libellé embarque le recul en
> mois (« 10 mois » le 28/11, « 11 mois » dès le 01/12 : un effet du changement de mois, **pas** de l'horloge). Aucun témoin rouge ;
> un défaut dans l'outillage (le jour de la passe, voir « trouvé en chemin » 4), corrigé.

> ✅ **QUALIFICATION COMPLÈTE du 05/12/2026 — VERTE** (Q0 → Q3, trois commits qualifiés en chaîne `7081aa32` → `f829f7a4` → `58d8bd4c`, branche locale `claude/d031-horloge-integration-2026-12-05`, **non poussée**). Cinq répartie à cinq heures virtuelles (03:30 · 08:00 · 13:00 · 20:15 · 22:15) **valides** (celle de 08:00 hors identités, qui se calibrent après elle), calibrage MAJV, une classique à 08:00 **VALIDE**, les **cinq comparaisons classique ↔ répartie identiques** témoin par témoin (A11, A13) ; **les six identités MAJV ne portent plus le numéro de version**. **Ce que ça ne prouve pas** : WebKit ; le contrôle de dérive A12 (R4 avec `FT_HORLOGE=reel`) n'est pas joué ici. **La règle du créneau (§5, condition 3) reste en vigueur** jusqu'à la **décision écrite de Michel (A14)** ; la qualification est **périmée** si master bouge avant l'intégration.

**Le principe — décaler, jamais figer, jamais accélérer.** Au lancement, le lanceur déclare UN décalage constant ; tout processus de la passe (le runner,
ses enfants, le backend simulé, chaque page) voit `Date.now() = temps réel + décalage`. Les minuteurs, `performance.now` et `process.hrtime` ne changent
pas : un chronomètre qui ne compte plus ou un repos qui dérive rougissent comme avant. Par défaut, les tests voient **08 h 00 de Paris, à la date réelle
du lancement** (`D-197`), puis le temps s'écoule normalement. Module : `tests/_horloge.js` (chargé par le garde réseau, donc par `NODE_OPTIONS` dans tout
enfant ; le point d'injection dans les pages est `installerContexte`, le même passage unique que le refus réseau).

**Deux heures, jamais confondues.** L'**heure réelle de lancement** (horloge de la machine au départ) ne concerne que la règle du créneau (§5). L'**heure
virtuelle de référence** est ce que voient les tests au départ (`FT_HORLOGE_REF=HH:MM`, `08:00` par défaut ; essais : matin 08:00, nuit 03:30,
après-midi 13:00, soir 20:15, nuit tardive 22:15).

| Variable | Posée par | Rôle |
|---|---|---|
| `FT_HORLOGE_DECALAGE_MS` | le lanceur, une fois, juste avant le runner | décalage constant ; hérité par tous les processus ; **jamais recalculé** s'il existe |
| `FT_HORLOGE_LANCEMENT_REEL_MS` | le lanceur | l'heure **réelle** de lancement (ms) |
| `FT_HORLOGE_REF` | l'exploitant (défaut `08:00`) | l'heure **virtuelle** de référence (Paris) |
| `FT_HORLOGE=reel` | l'exploitant | interrupteur unique : ni décalage ni fuseau (le comportement d'avant : contrôle de dérive R4, diagnostic) |
| `TZ=Europe/Paris` | le lanceur | fuseau unique des processus de la passe |

**Trois modes** : *virtuelle* (déclarée) · *réelle déclarée* (`FT_HORLOGE=reel`) · *réelle implicite* (rien déclaré : un lanceur officiel **refuse de
démarrer** ; un runner lancé à la main garde le comportement d'avant). Une déclaration **incohérente** (décalage illisible, fuseau autre que Paris,
décalage ET `reel`) est un rouge : « à moitié virtuelle » est le pire des états.

**Les 8 témoins `D031S-VIII`** (`tests/parcours/garde_reseau.js`, appelés par `debut()` / `fin()` : le runner n'a pas changé ; comptés une seule fois dans
l'équivalent séquentiel, comme `D031S-I/II`) : ① déclaration cohérente · ② heure vue au départ (date de Paris du lancement, au plus 10 min après la
référence : un export périmé rougit) · ③ écoulement réel (300 ms : Node, `vm`, page) · ④ même « maintenant » partout (`vm`, enfant, page, iframe) · ⑤
compatibilité `page.clock.*` (`setFixedTime`, `install` + `fastForward`, `runFor`) · ⑥ identités (`Date`, `Intl` sans argument, aucun double décalage) ·
⑦ cliquets statiques (date d'un fichier, `Temporal` / `Worker` / `expires=` / `timeOrigin`, `runInNewContext`) · ⑧ fin de passe : même jour de Paris,
**même régime horaire qu'au départ** (entre deux bascules de l'application : 5 · 7 · 11 · 12 · 15 · 18 · 20 · 22 h — vaut pour un essai du **soir**, pas
seulement « avant 11 h »), écoulement virtuel = écoulement réel, tous les contextes calés. Un témoin qui plante est un rouge nommé, jamais une passe
qui s'arrête sans dire lequel.

**Versions réelles** (précision de Michel) : lues à chaque passe, pas supposées (ℹ️ au début du journal, et `PASSE.json`). Mesuré le 30/11/2026 :
**Playwright 1.63.0** dans le conteneur des passes (voie `node_modules`), navigateur **Chrome for Testing 158** ; `package.json` épingle **1.56.1** pour la
CI. Le témoin ⑤ garde la compatibilité des horloges de test quelle que soit la version.

**Contrôles** : `node tools/banc_horloge.js` (calcul sur 13 mois et les trois changements d'heure, ligne de commande idempotente, témoins verts à 6 régimes
**et rouges quand ils le doivent** : 23 OK) · `python3 tools/mut_horloge.py` (**29 contrôles** : **26 mutants tués** — horloge figée, accélérée, Node non calé, pages
non calées, `Date.now` énumérable, témoins affaiblis, intrusions —, **2 mutants sans effet restés verts** et **1 preuve dynamique du verrou**) · arène `tests/gardes`
(les **trois** lanceurs déclarent l'horloge ou refusent de démarrer : E50–E54, A30–A32, R28–R33 ; l'horloge est comptée **une seule fois** : R28, TC12 ; le jour de la
passe suit l'horloge : TC13 ; le comparateur classique ↔ répartie la compte aussi **une seule fois** : TC14 ; valide 67 · répartie 35 · annexe 40 · témoins 14 PASS) · mutants des lanceurs `tests/gardes/mutants.py` (HM01–HM02, RM15–RM20,
AM22–AM24, CM09–CM12 : tous tués, chacun par le scénario visé) · garde réseau `tools/banc_garde_reseau.js` 46/46 et ses mutations `tools/mut_garde_reseau.py` **48/49** :
la 49ᵉ, `R3`, est **déjà périmée sur master** (son ancre dans `log.js` a été réécrite par la mise à jour S2 de ft-v1269) — correctif d'une ligne validé sur copie jetable (R3 : 1/1,
tuée par `D031S-VI ②`), **non appliqué** (hors du périmètre du Lot 1 ; à faire par une branche QA, sur l'accord de Michel).

**Ce qui a été trouvé en chemin** (mesuré, pas supposé) : (1) `tools/nut_serveur_proc.js` comparait `Date.now()` à la date d'un dossier : sous un décalage
de **+0,31 h**, 3 témoins de concurrence rouges (perte de mise à jour) ; corrigé (`__FT_HORLOGE.reel()`), 222/222 verts sous décalage positif et négatif.
(2) La ligne de commande du lanceur n'affichait **rien** sous le garde préchargé (le module est déjà en cache) : un lanceur aurait lancé la passe à l'heure
réelle sans le dire ; corrigé, et les lanceurs refusent de démarrer si rien n'est déclaré. (3) Mon propre témoin ② avait une condition redondante, vue par
aucun mutant : retirée, remplacée par un scénario qui isole la date. (4) **Le jour de la passe côté Python** (`tools/temoins.py`, `jour_passe()`) suivait le jour
**UTC de la machine** : entre 00 h et 01 h (02 h en été) à Paris, il dit la veille alors que les tests voient le jour de Paris. Mesuré sur les journaux réels du
premier essai : avec le jour UTC, ⑨ montre **5 manques au lieu de 1** (`PS-E13`, `PS-E14`, `B-D086-⑫a` portent une date calculée depuis « aujourd'hui ») ; la passe n'y a
échappé que de **7 minutes** (elle finissait à 00 h 02 UTC). Corrigé : le jour de Paris de (lancement réel + décalage), arène TC13 rouge avant / vert après, mutants
CM10–CM11. (5) Le plan prévoyait aussi `tools/recette_annexe.py` : câblé ensuite (`_declarer_horloge`, A30–A32, AM22–AM24) — les 15 suites annexes (dates, calendrier,
anneau, milo-noyau, bancs…) tournaient encore à l'heure réelle ; mesuré sur copie jetable : à l'heure réelle (01 h 30 Paris) et à 08 h 00 virtuelle, **14 suites sur 15
donnent le même résultat** ; **une seule dépend de l'heure, `discussions`** (la taille du contexte de Milo, plafonds 71 801 et 76 720 caractères) : « maison » = 71 888 à 03:30 et
à 01 h 30 réelle (rouge « défaut connu aggravé »), 71 793 à 08:00, 71 707 à 13:00, 71 891 à 20:15, 71 907 à 22:15 — les annexes se jouent donc à 08 h 00 par défaut, et le balayage
portera sur la passe, pas sur elles. (6) À la relecture, trois trous dans mon propre contrôle négatif des lanceurs (l'horloge jamais comptée
« une fois » dans l'arène répartie ; des parties fabriquées qui ne vérifiaient pas la réception de l'horloge ; une phrase de refus sans scénario) : comblés, 9 mutants
nouveaux. (7) Mon texte disait « 29 mutations tuées » : exact pour 26 seulement (2 sans effet, 1 preuve dynamique) — corrigé ci-dessus. (8) **Le comparateur classique ↔ répartie** (`tools/comparer_passes.py`, critère A13) comptait les huit témoins de l'horloge (D031S-VIII) comme des témoins ordinaires : son `RE_INFRA` valait encore `D031S-II?` quand celui de `passe_repartie.py` et de `temoins.py` avait été étendu. Trouvé à la relecture, avant la qualification Q1 et jamais en passe : sur des journaux synthétiques (une classique et une répartie à trois processus portant la même infrastructure), la réunion gardait (K − 1) copies de trop de chaque témoin de l'horloge → « IDENTIQUE témoin par témoin : NON » à tort, donc un A13 rouge sans qu'aucune passe n'ait de défaut. Corrigé (une ligne, plus le texte du module), arène TC14 rouge avant / verte après, mutant CM12 tué par TC14. (9) **La preuve dynamique MD01 de `tools/mut_horloge.py` supposait le banc F2 vert à l'horloge réelle** — faux sur master : le banc autonome `tools/banc_f2_seances_union.js` y porte **2 rouges préexistants** (`F2A-G00` et `F2A-H00` : `reconstruireAncien()` ne retrouve plus ses repères dans le `Code.js` courant ; indépendant de l'horloge et de git, mesuré sur un export propre du master `aecfc2f5` : 209 ✅ / 2 ❌). Le contrôle attendait « 0 rouge avec le correctif » et l'obtenait à 2 : NON CONFORME (28/29) alors que le verrou n'y était pour rien (avec le correctif sous décalage 209 / 2 ; sans lui 206 / 5, soit **+3 rouges dus au verrou**). Il mesure maintenant ce qui le concerne, **l'effet du décalage** : le banc est joué à l'horloge réelle (référence), puis sous décalage avec le correctif (mêmes rouges, mêmes libellés), puis sans lui (au moins un rouge de plus) ; les rouges déjà présents à l'horloge réelle sont **dits à chaque exécution**, jamais masqués ; sur un arbre sain le critère est identique à l'ancien. **Reste à faire, hors D-031** : réparer les deux ancres périmées du banc F2 (travail F2 de N°1, non joué par la D-031).

**Ne couvre pas** : `Temporal`, `Worker` / `SharedWorker`, `performance.timeOrigin` (l'app n'en emploie aucun ; ⑦ le vérifie) ; l'équivalence d'été ne
s'observera pour de vrai qu'après le 28/03/2027 (le calcul est prouvé sur 13 mois) ; Windows non essayé ; **`tools/sous_garde.sh` n'a pas changé, exprès** : c'est
l'enveloppe des commandes lancées à la main (bancs, mutations) ; sans lanceur parent qui l'ait déclarée, une telle commande garde l'heure réelle (le comportement
d'avant) — `eval "$(node tests/_horloge.js --export)"` avant, si on la veut virtuelle (décision à confirmer par Michel) ; **le changement de MOIS reste une dépendance de
date** (pas d'heure) : `PS-E44` change d'identité le 1ᵉʳ de chaque mois (« N mois en arrière ») — le manifeste se recalibre à chaque D-031 complète, un retrait de cette
sorte demande `--accepter-retraits`.

**Retour arrière** : `FT_HORLOGE=reel` rend le comportement d'avant sans rien retirer ; retirer le chantier = `git revert` du commit (outillage de test
seulement : aucun fichier de l'application).

## 11. La classique PAR TRANCHES CONTIGUËS (16/12/2026) — ✅ OUTIL QUALIFIÉ EN LOCAL · adoptée par le GO de Michel du 16/12 (« FINALISATION IMPÉRATIVE E21 »)
> **Pourquoi** : la classique d'un seul tenant (`tools/passe_valide.sh`, un seul processus) dépasse la limite de **2 h** d'une tâche suivie (117 min le 28/11, **plus de 2 h le 16/12** : coupée à 85 %, sans verdict).
> Une passe qui ne peut plus finir ne protège plus rien. Étude, mesures et preuves : `BUGS.md` §188 ; rapport `N2-ETUDE-DECOUPAGE-CLASSIQUE-RAPPORT-2026-12-16` (Drive).
```bash
python3 tools/passe_repartie.py 3 <dossier> --contigu --tranches 0        # 1 tranche = 1 tâche suivie (≈ 20 / 54 / 47 min mesurées le 16/12)
python3 tools/passe_repartie.py 3 <dossier> --contigu --tranches 1        # … la MÊME commande, tranche suivante (relancer = reprendre)
python3 tools/passe_repartie.py 3 <dossier> --contigu --tranches 2        # la dernière tranche rend le VERDICT (⓪ ③ ④ ⑥ ⑦ ⑧ ⑨ ⑩)
python3 tools/temoins.py calibrer-tranches <dossier classique> --commit <SHA> --croiser <dossier répartie du MÊME commit>
python3 tools/banc_passe_reprenable.py        # le banc hermétique : 63 témoins (30 B-PREP + 33 B-CONT) · python3 tools/mut_passe_reprenable.py  # la garde de mutations : 20 MP + 22 MC rougissent, 2 MQ équivalentes ne rougissent rien
```
- **Ce que c'est** : le runner est coupé en **K tranches CONSÉCUTIVES, dans son ordre d'origine** (`tests/parcours/coupures-3.json` : la coupure précède le **premier appel** du module nommé, par **ancre**, jamais par indice).
  Tranche 0 = infrastructure + **toute la chaîne** (page partagée `p`, jamais coupée) ; tranches 1 et 2 = les modules, dans l'ordre ; contrôles de source d'après la fermeture = dernière tranche. Chaque tranche est
  jouée **seule**, **une à la fois**, **scellée** (mêmes sceaux et même reprise que le §9), avec **son horloge recalculée à son départ** (le témoin `D031S-VIII ②` exige l'heure de référence À SON DÉPART).
- **Ce qui est fermé par défaut** (le découpeur REFUSE, code 3) : une coupure avant la preuve du garde ou après la fermeture · qui sépare deux appels d'un même module (état du module) · après un contrôle du garde · et **toute
  variable de la fonction principale touchée par deux tranches** — c'est ce qui interdit de couper la chaîne. Le vérificateur de découpe ajoute **⑤ ORDRE** (les tranches se suivent dans l'ordre du runner).
- **Ce qui ne change PAS** : les témoins, leur texte, leur couverture, les identités (⑨), les huit conditions (+⑩), l'arbre propre, le distant prouvé deux fois, le jour UTC et Paris. Une passe **incomplète** ne dit JAMAIS « valide »
  (code 4). Un rouge n'est JAMAIS rejoué. `--calibrer`/`calibrer-tranches` exigent une source **croisée** d'une autre nature (la répartie du même commit).
- ⛔ **LA LIMITE, dite** : une **dépendance d'ordre qui traverserait une coupure** n'est plus vue (la classique d'un seul tenant la voyait). Aujourd'hui elle est **prouvée absente** — trois topologies concordent (un seul processus
  sur 85 % de la passe · répartie en 3 processus · 3 tranches contiguës : 10 438 témoins, **0 écart** après les 3 règles d'horloge) — mais elle n'est **pas garantie pour les tests à venir**. Mesure possible, à décider par
  Michel : un contrôle de dérive périodique sur une machine **sans** limite de 2 h.
- **Mesuré (16/12/2026, un pilote, une machine, Chromium)** : 20,2 · 53,5 · 47,0 min = 120,7 min ; plus longue tranche = 45 % de la limite (marge ×2,2). Règle de marge : aucune tranche prévue au-delà de 60 min ; au-delà, passer à K = 4.
- **Texte amendé par ce paragraphe** : le §5 (« la classique reste obligatoire », R1 → R4) se lit désormais « la classique, **d'un seul tenant tant qu'elle tient dans la limite technique, par tranches contiguës (§11) sinon** ».
  ✅ **CONFIRMÉ par Michel le 16/12/2026 (soir)** : « Je valide le principe de la qualification classique par tranches contiguës, avec la réserve R-1 explicitement documentée. »
- **Première D-031 complète sous ce régime (17/12/2026, arbre `d6e4d6e8`)** : répartie `54b19e95` 10 438 ✅ · 0 ❌ (⑨ rejugée verte avec le manifeste recalibré) → classique par tranches, calibrage croisé (19,9 · 54,0 · ~48 min, 0 reprise) → manifeste (+1 `MAJV-H1`, 1 clé datée `PS-E14` remplacée, R30) → classique par tranches de CONTRÔLE : **PASSE CLASSIQUE PAR TRANCHES VALIDE, 10 438 ✅ · 0 ❌ (équivalent séquentiel 10 384), ⑨ : les 10 384 témoins attendus ont tous tourné, 0 reprise, 0 redémarrage, master resté `f3652b48`** (tranches 19,8 · 53,9 · 47,9 min).
- ⚠️ **Deux leçons de planification, à ne pas refaire** : une passe lancée à 22 h 59 (Paris) franchit minuit de Paris (23 h 00 UTC en hiver) et est refusée par ⑩ — lancer *entre 00 h 00 et ~21 h UTC* ; et une **identité à date** (`PS-E14`, bascule annuelle de `progres_seances.js` `OFF_DBF`) se recalibre comme `PS-E44` (mensuelle) : `--accepter-retraits` après relecture du diff, un seul retrait attendu.

