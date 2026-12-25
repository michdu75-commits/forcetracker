# 📒 Inventaire — ce qui existe dans Force Tracker

> ⚙️ **FICHIER GÉNÉRÉ — ne pas éditer à la main.** Régénérer avec `python3 tools/inventaire.py`.
> Généré depuis **le code** (version `ft-v1279`, dernier commit 2026-12-25).
>
> **À quoi il sert** : répondre à *« est-ce que c'est déjà construit ? »*. Le journal des versions
> (`CLAUDE.md`, `docs/JOURNAL-ARCHIVE.md`) répond à *« que s'est-il passé, quand, pourquoi ? »* —
> ce n'est pas la même question, et il y répond mal (600 entrées chronologiques à lire).
>
> ⚠️ **Colonne « doc »** : ✅ = le nom apparaît quelque part dans la documentation · 
> ❓ = **absent de toute la doc**. Un ❓ n'est pas un bug : c'est une chose qui existe dans le code
> mais dont personne (ni humain ni IA) ne sait qu'elle existe en lisant la doc. C'est précisément
> ce qui a fait conclure à tort, le 27/07, qu'une fonctionnalité manquait.

## 📊 Vue d'ensemble

| Élément | Nombre | Absents de la doc |
|---|---|---|
| Écrans | 7 | 0 |
| Lignes de menu | 17 | 3 |
| Fenêtres (modales) | 69 | 18 |
| Actions du serveur | 57 | 4 |
| Fonctions JS | 691 | — |
| Nouveautés annoncées | 76 | — |

## 🖥️ Écrans

| Écran | doc |
|---|---|
| `s-home` | ✅ |
| `s-log` | ✅ |
| `s-progress` | ✅ |
| `s-nutrition` | ✅ |
| `s-setup` | ✅ |
| `s-coach` | ✅ |
| `s-cycle` | ✅ |

## ☰ Menu (Ton suivi · Tes outils · Apprendre · L'application)

| Libellé | id | ouvre | doc |
|---|---|---|---|
| **_(libellé rempli à l'ouverture)_** | `menu-row-profil` | `openProfil` | ✅ |
| **Premium** | `menu-row-premium` | `openPremiumInfo` | ✅ |
| **Ce que Milo sait de toi** | `menu-row-miloknows` | `openMiloKnows` | ✅ |
| **Bilans mensuels** | `menu-row-bilanmois` | `openMonthReports` | ✅ |
| **Exporter mes données** | — | `exportData` | ✅ |
| **Badges** | `menu-row-badges` | `openBadges` | ✅ |
| **Cycle de force** | — | `goScreen` | ✅ |
| **Calculateur 1RM** | — | `openDrawerContent` | ✅ |
| **Guide de la muscu** | — | `openDrawerContent` | ✅ |
| **Anatomie du corps humain** | — | `openDrawerContent` | ❓ |
| **Protéines en poudre** | — | `openDrawerContent` | ✅ |
| **Compléments alimentaires** | — | `openDrawerContent` | ✅ |
| **Guide de l'application** | `menu-row-appguide` | `openAppGuide` | ✅ |
| **Nouveautés** | `menu-row-whatsnew` | `openWhatsNewHistory` | ✅ |
| **Aide détaillée** | — | `openDrawerContent` | ✅ |
| **À propos** | — | `openDrawerContent` | ✅ |
| **Confidentialité** | — | `window.open` | ✅ |

## 🔌 Actions du serveur (backend)

Chaque action = une capacité côté serveur (IA, sauvegarde, import, premium…).

| Action | doc |
|---|---|
| `adminReadAccount` | ❓ |
| `adminRestore` | ✅ |
| `adminUnlockAuth` | ✅ |
| `aiCount` | ✅ |
| `aiUsage` | ✅ |
| `aiUsageLog` | ✅ |
| `authIdentity` | ✅ |
| `authStatus` | ✅ |
| `bodyStudy` | ✅ |
| `checkBackup` | ✅ |
| `cloudSave` | ✅ |
| `coach` | ✅ |
| `compressStore` | ✅ |
| `conflict` | ✅ |
| `create` | ✅ |
| `estimateFood` | ✅ |
| `foodLabel` | ✅ |
| `gardienStats` | ✅ |
| `generateMealPlan` | ✅ |
| `getCustomEx` | ✅ |
| `getIdees` | ✅ |
| `importBloodTest` | ✅ |
| `importBodyScan` | ✅ |
| `importHistory` | ✅ |
| `importMealPlan` | ✅ |
| `importProgram` | ✅ |
| `installDailyBackup` | ✅ |
| `issueTokenByCode` | ✅ |
| `listUsers` | ✅ |
| `loadProfile` | ✅ |
| `logCustomExercise` | ✅ |
| `logSearchMiss` | ❓ |
| `logSession` | ✅ |
| `mailFails` | ✅ |
| `migStats` | ❓ |
| `migrateBackups` | ✅ |
| `morphoAnalysis` | ✅ |
| `nutBackupAudit` | ✅ |
| `nutInventory` | ✅ |
| `pushHealth` | ✅ |
| `readBarcode` | ✅ |
| `revokeToken` | ❓ |
| `saveProfile` | ✅ |
| `seanceJson` | ✅ |
| `sendConfirmCode` | ✅ |
| `sessionDoublons` | ✅ |
| `sessionNettoyer` | ✅ |
| `setAccessCode` | ✅ |
| `setsCorrompus` | ✅ |
| `storeHealth` | ✅ |
| `summarizeCoach` | ✅ |
| `test` | ✅ |
| `testGardeFou` | ✅ |
| `testerIdea` | ✅ |
| `update` | ✅ |
| `validateCode` | ✅ |
| `verifyConfirmCode` | ✅ |

## 🪟 Fenêtres (modales)

| Overlay | doc |
|---|---|
| `ov-drawer-cnt` | ✅ |
| `ov-milo-knows` | ✅ |
| `ov-coach-convs` | ✅ |
| `ov-appguide` | ✅ |
| `ov-super-welcome` | ✅ |
| `ov-billoute` | ✅ |
| `ov-christophe-photos` | ✅ |
| `ov-memoire-c` | ❓ |
| `ov-pesee-nav-c` | ❓ |
| `ov-pesee-nav-e` | ❓ |
| `ov-emma-welcome` | ✅ |
| `ov-kcal-edit` | ✅ |
| `ov-tester-guide` | ✅ |
| `ov-whatsnew` | ✅ |
| `ov-tester-eq` | ✅ |
| `ov-tester-3b` | ✅ |
| `ov-tester-space` | ✅ |
| `ov-debrief-milo` | ❓ |
| `ov-histo-export` | ✅ |
| `ov-rest-edit` | ✅ |
| `ov-help` | ✅ |
| `ov-session-end` | ✅ |
| `mod-checkin` | ✅ |
| `mod-share` | ✅ |
| `mod-plate` | ❓ |
| `mod-ex` | ✅ |
| `ov-mm` | ✅ |
| `ov-confirm` | ✅ |
| `ov-reco-why` | ✅ |
| `ov-type-help` | ✅ |
| `ov-bmr-help` | ❓ |
| `ov-uni-help` | ❓ |
| `ov-sess-detail` | ✅ |
| `ov-autre` | ❓ |
| `ov-cardio` | ❓ |
| `ov-import-prog` | ✅ |
| `ov-imp-inconnus` | ❓ |
| `ov-import-meal` | ✅ |
| `ov-add-food` | ✅ |
| `ov-food-wall` | ✅ |
| `ov-import-hist` | ✅ |
| `ov-hist-wall` | ✅ |
| `ov-day-sel` | ✅ |
| `ov-export-choix` | ✅ |
| `ov-ex-swap` | ❓ |
| `ov-milo-seance` | ❓ |
| `ov-morpho-analysis` | ✅ |
| `ov-premium-info` | ❓ |
| `ov-weigh-edit` | ✅ |
| `ov-bs-scan` | ✅ |
| `ov-health-lock` | ❓ |
| `ov-bodyscan-form` | ✅ |
| `ov-blood-redact` | ✅ |
| `ov-blood-test` | ✅ |
| `ov-body-study` | ✅ |
| `ov-photo-menu` | ✅ |
| `ov-coach-quiz` | ✅ |
| `ov-body-series` | ✅ |
| `ov-morpho-loading` | ✅ |
| `mod-prog` | ✅ |
| `ov-beginner-setup` | ✅ |
| `ov-cadre-type` | ❓ |
| `ov-pr-congrats` | ✅ |
| `ov-week-summary` | ✅ |
| `ov-month-summary` | ❓ |
| `ov-prog-edit` | ✅ |
| `ov-prog-analysis` | ✅ |
| `ov-ev-histo` | ❓ |
| `ov-milo-rate` | ❓ |

## ✨ Nouveautés annoncées aux utilisateurs

Ce qui a été **annoncé dans la pop-up « Quoi de neuf »** — donc censé exister et être visible.

| # | | Nouveauté |
|---|---|---|
| 82 | 🏃 | Cardio : une tuile, et deux accès en haut |
| 81 | 🔄 | Les mises à jour te sont proposées |
| 80 | ⚖️ | Nutrition : les grammes d’abord |
| 79 | 💪 | « Échec » et « 0 », enfin séparés |
| 78 | 🏋️ | L'écran Séance s'allège |
| 77 | 🗂️ | Progrès : Séances d'abord |
| 76 | ✨ | L'avis de Milo se demande |
| 75 | 🗂️ | Le menu est rangé en 4 rayons |
| 74 | 📊 | « Ce mois » ne garde que deux tuiles |
| 72 | 📏 | Tes mensurations sont enfin gardées dans le temps |
| 71 | 🔋 | Ta fatigue s'additionne au lieu de compter une seule séance |
| 70 | 🔋 | Ta récupération tient enfin compte du cardio |
| 69 | 🏃 | Séance : ton cardio ne se perd plus |
| 68 | 🥗 | Nutrition : le riz et les pâtes sont proposés CUITS |
| 67 | 📉 | Nutrition : ta journée d’abord, ton évolution ensuite |
| 66 | 🔥 | Ton échauffement se dose à ta charge |
| 63 | ⚡ | « Cette séance te convient ? » |
| 62 | 💪 | Note ce qu'il te restait |
| 61 | \u23f3 | Ton repos est un MAXIMUM |
| 60 | \u{1F37D}\uFE0F | L'onglet Macros a \u00e9t\u00e9 rang\u00e9 |
| 59 | 🎽 | Ta discipline change enfin quelque chose |
| 58 | ⏱️ | Tes calories comptent enfin le TEMPS de ta séance |
| 57 | 🔥 | Tes calories tiennent compte de ton muscle |
| 56 | 🔀 | Les exercices « un côté à la fois » |
| 55 | 🔒 | Protège ton compte — 2 minutes |
| 54 | 🏷️ | Des exercices ont changé de nom |
| 53 | 🧍 | Ta figurine passe à 41 muscles |
| 52 | 💚 | Deux styles pour ta récup |
| 51 | 📅 | Ton calendrier se lit d'un coup d'œil |
| 50 | 🎯 | Ta récup passe en anneau |
| 49 | ✨ | Les nouveautés restent consultables |
| 48 | 🎯 | Nouvel objectif : « Perte de gras + muscle » |
| 47 | ✏️ | Règle tes calories et macros à la main |
| 46 | 💯 | « maxi » dans tes répétitions |
| 45 | 🏋️ | Milo repère ton style d'entraînement |
| 44 | 🧠 | Ta page « Ce que Milo sait de toi » devient vivante |
| 43 | 🌿 | Milo garde ton profil à jour |
| 42 | 🚴 | Milo tient compte de tes autres sports |
| 41 | 🔎 | Milo s'adapte à ce que tu fais vraiment |
| 40 | 🌱 | Milo complète ton profil tout seul |
| 39 | 💬 | Milo va droit au but |
| 38 | 🧠 | Milo retient ce que tu lui confies |
| 37 | ⚡ | Milo démarre ta séance |
| 36 | 💪 | Dis à Milo tes muscles prioritaires |
| 35 | 🎯 | Choisis DEUX objectifs |
| 34 | 🩹 | Tes douleurs, en tapant sur le corps |
| 33 | 💡 | « Pourquoi ce score ? » — ta récup expliquée |
| 32 | 🔎 | Ton historique plus pratique |
| 31 | 🎯 | Fixe-toi un objectif de force |
| 30 | 📅 | Ton calendrier se souvient de tes journées |
| 29 | 📈 | Ton graphe de progression, interactif |
| 28 | 🌡️ | Ton « check-in du jour » regroupé |
| 27 | 🤝 | Milo t'accompagne dans les moments difficiles |
| 26 | 🏁 | Ton écran de fin de séance |
| 25 | 🎯 | Tes douleurs, en plus précis |
| 24 | 💬 | Tes discussions avec Milo sont gardées |
| 20 | 🌡️ | Dis à Milo comment tu te sens aujourd'hui |
| 19 | 🛡️ | Milo veille sur ta sécurité |
| 18 | 🧠 | Milo apprend à te connaître |
| 17 | 🧬 | Ton ADN sportif |
| 16 | 😴 | Ton sommeil sur l'Accueil + son historique |
| 15 | 🙏 | Petit souci réglé — merci de votre patience |
| 14 | 🧠 | Milo coache comme un vrai coach |
| 13 | ✋ | Superset par glisser-déposer |
| 12 | 📷 | Photographie le code-barres |
| 11 | 🥗 | Score santé des produits |
| 10 | 📅 | Calendrier sur ton Accueil |
| 9 | 🔒 | Mise à jour de sécurité en approche |
| 8 | 🎨 | Ton app à ta couleur |
| 7 | 🏋️ | Séances : cardio & corrections |
| 6 | 🏃 | Niveau de travail « Actif » |
| 5 | 💬 | Milo (Coach IA) plus naturel |
| 4 | 📓 | Journal alimentaire |
| 3 | 📷 | Scan de code-barres |
| 2 | 🤖 | Estimation par l'IA |
| 1 | 📥 | Importer un plan diététicien |

---

*Régénéré par `tools/inventaire.py`. Si une ligne ❓ correspond à une vraie fonctionnalité,
lui écrire une entrée de journal — c'est le geste qui manquait (règle R23).*
