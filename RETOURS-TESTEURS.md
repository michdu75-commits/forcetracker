# 🧪 Retours des testeurs — ce qu'ils nous ont appris

<!-- RÉÉCRITURE VOLONTAIRE 2026-12-22 : GO de Michel du 22/12/2026 — noms, adresses, santé et vie privée retirés, classement par sujet ; bugs, versions et enseignements conservés -->

> **But** : garder au même endroit les retours des vrais testeurs (ce qui plaît, ce qui manque, les bugs, les
> idées) et **ce que chaque retour a produit**, pour que rien ne se perde entre les sessions.
> Référencé depuis `CLAUDE.md`. À compléter à chaque retour marquant.

## 🔒 RÈGLE — CE FICHIER EST PUBLIC : LE RETOUR ENTRE, LA PERSONNE RESTE DEHORS

*Applique ici ce qui était déjà décidé : contrôle avant tout envoi vers le dépôt public (`D-149`, puis `D-192`), original
complet en privé et version assainie en public (« D1 », 28/11/2026), protection étendue aux testeurs (`SECU-15` = `NX-13`,
accord de Michel du 29/11/2026). GO de Michel pour préparer ce nettoyage : 22/12/2026.*

**On écrit** : ce qui se passe dans l'app, la version, la correction, la leçon, et la phrase du testeur si elle ne dit
rien de lui.
**On n'écrit jamais** : prénom, nom, adresse, téléphone · métier, employeur, lien de famille · âge, poids, taille,
mensurations · blessure, maladie, traitement, cycle, régime suivi · journal alimentaire, charges personnelles,
assiduité d'une personne reconnaissable.

- **Un testeur = une lettre** (« Testeur A »), seulement quand il faut savoir si deux retours viennent de la même
  personne (R22). La correspondance lettre ↔ personne n'est **pas** dans le dépôt : Michel la garde en privé.
- **Ce qui touche à la santé, au mode de vie ou à l'assiduité va dans une section « Sans étiquette »** : sans lettre, sans
  date et **sans numéro de version**. ⚠️ Une date ou une version peut suffire à reconnaître quelqu'un par recoupement.
- **Un bug qui a besoin de chiffres** se raconte avec les seuls chiffres du bug, ou des chiffres fictifs.
- **Le message d'origine reste là où il est arrivé** (boîte à idées, messagerie de Michel). On ne le recopie pas ici.
- **Avant chaque commit** : `python3 tools/check_retours.py`. Il attrape les oublis les plus courants (adresse,
  téléphone, âge, taille, mots de santé sous une lettre, titre hors modèle). ⚠️ Il ne reconnaît pas un prénom perdu dans une phrase :
  la relecture reste obligatoire.

**Modèle à copier :**
```
## <emoji> JJ/MM/AAAA — Testeur X — <le sujet, en une ligne>
**Ce qui a été dit** : « … »
**Ce que la vérification a donné** : …
**Ce que ça a produit** : ft-vNNNN · famille de BUGS.md · ou « rien encore »
**Ce qu'on en retient** : …
```

---

## 🏁 27/07/2026 — Fondateur — Le débrief de fin de séance, validé en conditions réelles

> ⭐ **LE « moment signature »** (`docs/VISION-FORCE-TRACKER.md`) : *« par contre super débriefing à la fin de la séance »*.

**Ce que Milo a produit**, et **ce que ça valide** :
- *« Objectif précédent : **TENU**, et largement dépassé »* → la **CONTINUITÉ** fonctionne : Milo se souvient de
  l'objectif que **lui-même** avait fixé la fois d'avant (`S.registre.sessionLog`, les 3 derniers débriefs injectés).
- Il compare avec de **vrais records datés** (zéro invention, cf. ft-v589).
- Il tient compte du **contexte réel**, pas seulement des chiffres.
- Il vise les **objectifs de force chiffrés** (`S.strengthGoals`, ft-v574, né parce qu'il les ignorait).
- *« paliers de 2,5 kg, pas besoin de griller les étapes »* → une progression prudente, sans surenchère.
- Il **refixe un objectif** pour la prochaine séance → la boucle de continuité se referme.

**🛡️ Validation implicite** : Milo a répondu normalement → **le verrou anti-abus du Worker déployé le même jour ne casse
rien** (dernier point « en attente de validation device » de l'audit sécurité).

**✅ VALIDATION SUR TÉLÉPHONE des 4 correctifs Milo→Séance (ft-v625 → ft-v628), 4/4** — une séance de test de six exercices,
photographiée exercice par exercice : **① ordre** exactement celui annoncé par Milo · **② charges et répétitions** exactes
sur les 6 · **③ consignes** présentes sur les 6 (amplitude, tempo, posture) · **④ repos** : le chrono part sur la durée
annoncée. **La preuve la plus parlante** : la colonne « Précédent » diffère à CHAQUE exercice → **ce sont ces valeurs-là
qui auraient été reprises avant les correctifs**. Bonus : la 1ʳᵉ série était typée **É (échauffement)**.
*Au passage, Milo proposait la séance pour DEMAIN → pas de bouton, car le bloc n'est émis que pour une séance du jour. Règle
saine, qui a fait naître l'idée « Milo prépare ta séance de demain » (`IDEES-FUTURES.md`).*

**Ce que ça confirme** : mémoire, continuité, records et objectifs chiffrés **travaillent ensemble**. Le débrief, lui,
restituait parfaitement ; c'était l'**injection** de la séance qui perdait l'information (R4).

---

## 📷 07/09/2026 — Fondateur — La journée où deux remarques ont trouvé du code que je n'avais pas vu

> ⭐⭐ D'habitude un retour signale un **symptôme** et le diagnostic vient d'ici. Ce jour-là, **deux phrases ont directement
> localisé le défaut**, et l'une a trouvé la moitié du bug que j'étais en train de corriger sans l'avoir vue.

**① *« je l'ai rentré avec le code-barres »*** — lâché en passant, après trois versions passées à poser des garde-fous sur la
même ligne. ⭐⭐ **Cette précision a recadré tout le diagnostic** : je cherchais pourquoi les *valeurs* étaient fausses ; le vrai
défaut était que le **scan d'un produit dont la fiche Open Food Facts est vide** jetait le nom, cachait tout le réglage de
quantité (un `_bcNutr` **de zéros** faisait croire qu'un pour-100 g était connu) et ne proposait jamais le bouton qui règle ça.
**Cul-de-sac définitif** : `per100:null` **et** `q:null` → plus rien ne rescale, jamais. → **ft-v1165**.

**② *« mais donc ça risque de merder aussi pour le scan du code-barres ou l'étiquette c'est pareil. Si je mets des options et
ça ne fonctionne pas ça en devient ridicule »*** — dit **pendant** que j'écrivais le correctif. ⛔⛔ **Vérifié : `onFoodLabelFile`
portait la ligne à l'identique.** *La jumelle (R8) a été trouvée avant moi.* Un seul propriétaire, deux appelants.

**③ *« c'est chiant de mettre ses aliments, alors si ça ne fonctionne pas »*** — ⭐ **ce n'est pas un rapport de bug, c'est de la
LASSITUDE**, et c'est ce qui a donné la famille `BUGS.md` **§48** (*la porte de secours n'est pas proposée là où le chemin
s'arrête*). *Un message d'erreur honnête qui laisse la personne devant un formulaire vide reste un cul-de-sac.*

**④ *« si je mets 1 comme portion je ne connais pas la valeur en gramme de départ »*** — ⭐ un vrai **trou de conception** qu'aucun
test n'aurait trouvé : les boutons ½ · 1 · 1½ · 2 · 3 multiplient une quantité **que personne ne connaît**. *Mesuré, noté ; le
calibrage de ft-v1165 le contourne, il ne le supprime pas.*

**⑤ *« ouais ok mais ça m'arrive à MOI, si ça arrive à d'autres personnes je fais comment moi ? Je passe pour un mec qui a créé
une application à l'arrache »*** — ⭐⭐ **la phrase qui a transformé une réparation en principe** : lui savait qu'un ✎ violet caché
permettait de rattacher un exercice inventé. **Personne d'autre ne le sait.** → l'aperçu d'import dit désormais ce qu'il va
créer (**ft-v1166**).

### ⭐⭐ Ce que ces retours ont appris sur la MÉTHODE
- ***La précision qui recadre tout arrive souvent APRÈS coup, et en passant.*** **Réflexe : quand un défaut résiste à trois
  versions, redemander comment la donnée est ENTRÉE.**
- ***Quand on nous dit « ça risque de merder aussi pour X », aller VÉRIFIER X tout de suite*** — c'était vrai, au caractère près.
- ***Une plainte de lassitude vaut un rapport de bug*** : « c'est chiant » désigne un chemin sans issue, pas une préférence.

---

## 💬 19/07/2026 — Testeur A — « Un ami ou coach perso » : le cœur du produit validé

**Ce qui a été dit** : *« J'aime vraiment ! Il est sympa ce IA »* · *« C'est un peu plus qu'une application de suivi, plutôt
**un ami ou coach perso** »* → exactement `docs/PRESENCE-MILO.md`, compris sans qu'on l'explique.

**Ce que ça valide** :
- le **débrief** a utilisé les vraies charges de la séance, tenu compte du profil et **fixé un objectif pour la prochaine fois** ;
- remplir son **profil** change tout (*« et là c'est le cœur de l'application »*) : Milo devient sûr ET pertinent. C'est le bon
  levier.

**Ce que ça a produit** :
- **`ft-v493`** — Milo imposait de « rattraper » une zone que la personne travaillait moins **par choix**. Correctif : *la
  personne et SON objectif priment ; si l'objectif est inconnu (profil vide), Milo ne présume pas → il reflète et DEMANDE*.
- Retours plus anciens : `ft-v409` (réglage manuel des calories, répétitions « maxi »), `ft-v446`
  (correctif premium côté app).

---

## 🧰 Depuis le début — Testeur B — Séance, boîte à idées, fenêtres

| Retour | Ce que ça a produit |
|---|---|
| Boîte à idées : photos absentes du courriel | `ft-v481`, puis `ft-v397` |
| « + Série » qui repart à vide | `ft-v290` |
| Superset par glisser-déposer | `ft-v398` (voir la décision du 31/07 plus bas) |

**27/07/2026 (1)** — 🐛 *« quand je balance la pop-up vers le bas, elle revient à la réouverture de l'app »* → **vrai bug, 8 pop-ups
concernées** : le glissement ne posait pas le marqueur « vu ». Corrigé **ft-v629** (`_OVERLAY_CLOSERS` + `_closeOverlayProper`).
Encore un **chemin de fermeture oublié** (R15), comme le point rouge.

**27/07/2026 (2)** — 💡 **proposition acceptée** : *« quand on fait beaucoup de mises à jour ça fait une seule pop-up et les gens, je
pense que ça les saoule de descendre jusqu'en bas ; si on met une pop-up ensuite, on doit slider pour voir la deuxième — les gens
vont peut-être plus lire »*. **Juste** : une liste empilée se scrolle sans se lire, un écran par nouveauté se lit. Livré **ft-v630**
(carrousel « Quoi de neuf » : 1 nouveauté/écran, points, Suivant/Précédent, glissement latéral). **Nuance gardée** (règle d'or #4) :
le format suffit à faire lire, on ne **bloque** donc pas l'entrée dans l'app ; le glissement vers le bas reste une sortie.

---

## 🎛️ Date non notée — Testeur C — Réglages de séance et conseils

**Fait** (`ft-v438`) : repos réglable à la main en séance · option « tout dérouler » les exercices.
**Reste noté** : détecter les supersets à l'import · plus de techniques (excentrique, partielles).

---

## 🔢 28/08/2026 — Testeur D — *« impossible de mettre la virgule pour les poids »*

**Une phrase de neuf mots dans la boîte à idées, et c'est le retour le plus coûteux qu'on ait eu.**

### ⛔⛔ Ce qui est décrit est un refus. Ce qui se passait est bien pire.
Mesuré dans un navigateur, en **tapant vraiment au clavier** sur le champ le plus utilisé de l'app (le kg d'une série) :

| | Ancien code | Corrigé (`ft-v1057`) |
|---|---|---|
| On tape | `62,5` | `62,5` |
| Le champ affiche | **625** | 62,5 |
| Ce qui est **enregistré** | **625 kg** | 62,5 kg |
| Le 1RM calculé | **776 kg** | 77,6 kg |

Et sur la **pesée**, l'autre moitié du défaut : `62,5` devenait **62** — la moitié du kilo disparaissait. Deux façons différentes de
se tromper, **toutes deux silencieuses**. *(Valeurs d'essai, pas celles d'un testeur.)*

⚠️ **Le 776 kg ne serait pas resté à l'écran** : il partait dans les **records**, dans la **courbe de progression** et dans le
contexte de Milo. *Un retour formulé comme une gêne d'ergonomie cachait une corruption de données.*

### ⭐⭐ Ce que ce retour a appris sur la MÉTHODE
- **Le mot de la personne décrit le symptôme, pas la cause.** En s'arrêtant à « impossible », on cherchait pourquoi le clavier ne
  propose pas la virgule, et on passait à côté des séances déjà fausses.
- **L'app savait déjà lire une virgule, à DIX endroits** — mais uniquement pour du texte venu d'ailleurs (une phrase, un rapport de
  balance photographié, une réponse de Milo). *Jamais pour ce que la personne tape.* Le mécanisme existait, posé d'un seul côté.
- Nouvelle famille **§23** de `BUGS.md` : *un champ qui « refuse » une saisie peut en fait la mutiler* — et un nombre faux mais
  crédible ne se voit jamais.

### ✅ CONFIRMÉ EN PRODUCTION PAR LA PERSONNE QUI L'AVAIT SIGNALÉ (30/08/2026)
⭐⭐ **C'est la seule validation qui compte** : sur son propre téléphone, sur la version déployée.
⚠️ **Et il a fallu un aller-retour** : le premier nouvel essai s'est fait sur `ft-v1056`, parce que j'avais dit *« c'est corrigé »*
alors que le correctif dormait encore sur ma branche. *Corrigé dans le code n'est pas corrigé dans son téléphone* — c'est **R18**.

### Ce que ça a produit
**`ft-v1057`** — **22 champs décimaux** acceptent la virgule (le pavé numérique du téléphone est conservé), **41 lectures** passent
par un seul lecteur `numFR`, et un témoin permanent refuse qu'un 23ᵉ champ décimal revienne en `type="number"`.

⏭️ **Ce qui reste ouvert — l'alerte a été REVUE À LA BAISSE, à raison.** J'avais annoncé des séances « ×10 » dans l'historique. Le
`×10` est mesuré dans **Chromium** ; **WebKit accepte la virgule et la convertit**. Sur un iPhone, le pire cas est donc un
**arrondi** (12 au lieu de 12,5) : imprécis, pas faux. ⛔ **Rien n'est corrigé dans les données**, et c'est la bonne décision — *on
ne répare pas un historique sur une hypothèse* (**R29**).
⚠️ **Reste inexpliqué, et écrit comme tel** : pourquoi le champ refusait sur un téléphone et acceptait sur un autre. Sans effet
depuis `ft-v1057` (comportement identique sur tous les moteurs), donc laissé ouvert plutôt que comblé par une hypothèse.

---

## 💡 04/08/2026 — Testeur B — *« Il manque lombaires, je n'ai pas vérifié »*

**L'idée, en une ligne** : création d'un exercice (« Extension lombaires sur Booty Builder machine »), et le menu des groupes n'offre
**aucune case juste**.

**Ce que la vérification a donné : il en manquait TROIS.** Le menu proposait **10** groupes, le catalogue en compte **13** —
*Lombaires* (12 exercices), *Full Body* (18) et *Avant-bras* (5) étaient inchoisissables. Des groupes qu'on **voit écrits** en face
des exercices dans la liste, et qu'on ne peut pas sélectionner pour le sien.

**Et un deuxième bug derrière**, que personne n'aurait signalé : à l'édition, un groupe absent de la liste était refusé **sans
erreur** par le navigateur, et la sauvegarde écrivait le groupe affiché. Modifier un exercice pouvait le **reclasser tout seul**.
Corrigé, et figé par un test → livré **ft-v755**.

**⭐ Ce que ce retour dit de notre méthode.** On venait de passer **dix versions** à relire les 337 exercices un par un. On a audité
le **contenu** du catalogue sans jamais ouvrir **l'écran qui sert à en créer un**. *Un audit exhaustif d'un domaine ne dit rien de la
porte d'entrée de ce domaine.* Les retours de vrais utilisateurs ne se remplacent pas par des tests, si complets soient-ils.

**La prudence du retour mérite d'être notée** : *« je n'ai pas vérifié »*. Signaler sans affirmer est le bon réflexe côté testeur ;
c'est à nous de mesurer.

---

## 🧩 Sans étiquette — Demandes et constats, sans la personne

**Demandé, et fait** : des zones de douleur plus précises (côté gauche, droit ou les deux) · une option cétogène dans la nutrition ·
des conseils de Milo selon la phase du cycle.
**Demandé, à faire** : l'intensité d'une douleur et depuis quand · une version multilingue (`IDEES-FUTURES.md`).

**Constaté** : tant que le **profil Santé** est vide, Milo peut proposer un exercice qui sollicite une zone à ménager. Une fois le
profil rempli, **le Gardien** bloque ce type d'exercice. *Un profil vide n'est pas un profil sans risque.*

### Aimer l'app n'est pas s'en servir
- **Démarrer est le moment le plus fragile** : l'app doit être simple à ce moment-là, pas complète.
- ⚠️ **L'écart entre « ça me plaît » et « je m'en sers »** se joue ailleurs que dans les fonctionnalités. Comprendre la cause avant
  d'ajouter quoi que ce soit (R22). Et quelqu'un qui décroche ne le dira pas de lui-même.

**⭐ Ce que ça révèle sur nous, pas sur eux** : on livrait des versions à la chaîne sans savoir **si l'app servait**. On mesurait le temps
de réponse de Milo, la taille du contexte, le nombre de tracés de la figurine, et pas la seule chose qui dit si le produit sert :
**est-ce qu'ils s'en servent ?** Le compte de séances existe côté serveur (`listUsers`, jeton admin) ; sa place est dans Profil → Admin,
jamais ici.

---

## 📬 30/07/2026 — Plusieurs testeurs — La boîte à idées ouverte et triée (17 idées)

> Boîte ouverte par Michel (`getIdees`) ; tri vérifié **dans le code** avant chaque verdict (R23 : ne jamais affirmer qu'une chose
> manque sans vérifier).

**✅ Déjà fait depuis (6)** — la boîte datait surtout du 7-11/07 :
- Chrono repos « 8 reps à 30 kg » (au lieu de « 30×8 ») → **implémenté** (`_fmtNextSet`, log.js).
- Saisir soi-même ses repas (matin/midi/soir/collations) → **le journal « Noter ce que je mange »**.
- Code-barres qui ne marche pas → **corrigé le lendemain** (ft-v393, lecture du numéro par IA).
- Boîte à idées : photos séparées du texte → **corrigé** (ft-v397, photos en pièces jointes au courriel).
- Supprimer un aliment avec confirmation nommée → **existe** (« Supprimer l'aliment ? “50 g de concombre” »).
- Voir la progression des poids d'un exercice → **bouton 📊 par exercice** (`openExHistory`) ; la vue en % n'existe pas (à discuter si
  toujours voulue).

**Suites données (30-31/07)** :
1. **Superset par glisser-déposer** (demandé 2 fois) → **❌ DÉCISION MICHEL (31/07) : « je suis pas chaud pour les supersets »** — pas de
   chantier. L'import de programmes continue de LIRE les supersets ; la création manuelle en séance n'est pas retenue. Si le retour
   revient avec insistance, re-passer par Michel (R22).
2. **Glisser à gauche / à droite** — la capture montrait la fenêtre de PESÉE → **✅ LIVRÉ ft-v676** (flèches ‹ › + glissement + compteur
   « Pesée 12 sur 42 »).
3. **PDF téléchargeable** — préciser de QUOI (les réponses de Milo et l'étude du corps l'ont déjà) → en attente d'un cas concret.
4. **Masse maigre non lue** sur un rapport de balance MyBodyCheck → **✅ LIVRÉ** : repli déterministe au serveur (nouveaux imports :
   `leanMass = poids − masse grasse`) + migration côté app **ft-v677** (les anciens bilans en stock sont complétés pareil ; une valeur
   déjà lue n'est jamais écrasée).

**❓ Illisibles sans contexte (2)** : « poids du précédent programme » (07/07 — l'import a été refait depuis, à reconfirmer par le
Testeur B) · « comment associer les 2 ? » (photo jamais reçue).

**🐛 Trouvé EN LISANT la boîte** : deux idées envoyées **en double** (à 18 s et à 2 s d'écart) → le bouton d'envoi n'a probablement pas
d'anti-double-tap. Petit correctif candidat.

---

## 🍽️ Sans étiquette — « L'application donne trop de calories » (répété, longtemps jamais consigné)

> ⛔⛔ **Ce qui rend ce retour différent des autres : il a été dit PLUSIEURS FOIS, sur plusieurs sessions, et il n'était écrit NULLE
> PART.** 👉 ***Donc à chaque session on repartait de zéro et on redemandait des chiffres*** — exactement le contraire de ce que le
> produit promet au sportif. **R27 appliquée à nous-mêmes.** ⚖️ **Palier R22 : RÉCURRENT.**

*(Cas général : les données qui ont servi à la mesure ne sont pas publiées ici.)*

### ⭐⭐ Ce qui est mesuré dans le code servi (`calcTDEE`, `state.js`)
Le **PAL effectif** — la dépense estimée divisée par le métabolisme de base — est le seul chiffre comparable d'un réglage à l'autre.
Pour un profil quelconque, en valeurs arrondies :

| réglage | PAL effectif |
|---|---|
| Modéré (3-4 j) + bureau | 1,55 |
| Actif (5-6 j) + bureau | 1,73 |
| Modéré (3-4 j) + physique | 1,8 |
| Très actif + bureau (le cran du haut) | 1,9 |
| **Actif (5-6 j) + physique** | **≈ 2** |

👉 ***« Actif + physique » dépasse le cran le plus haut du sélecteur, « Très actif »*** : l'application peut placer quelqu'un **au-dessus
de son propre maximum** sans qu'il ait jamais choisi le cran du haut.

### ⚠️ Pourquoi les deux réglages se cumulent alors qu'ils se recouvrent
Les cinq multiplicateurs (1,2 · 1,375 · 1,55 · 1,725 · 1,9) viennent d'une table standard où le dernier cran se définit *« exercice très
intense **ET métier physique**, ou deux séances par jour »*. ⚠️ Source secondaire, largement reproduite ; aucune publication primaire
n'a pu être ouverte depuis le conteneur : fait de type **[B]**, jamais **[A]**.
Or les libellés du sélecteur ne parlent **que des séances**, et le « Type de travail » (+450 kcal pour « Physique ») s'ajoute à côté.
👉 ***Les deux réglages ont l'air indépendants alors que la table d'origine les compte ensemble.*** C'est la cause
`metier_et_activite_cumules`, mesurée à **7 450 profils fictifs sur 100 000** lors du chantier V9.

⛔ **Ce que ça ne prouve pas** : que le chiffre servi soit faux pour tout le monde. Certains travaux dépensent vraiment beaucoup, et des
PAL voisins de 2,0 existent. ⚖️ **Et un retour n'a pas à être prouvé pour être enregistré** (règle d'or #15).

### ⭐⭐ La méthode pour vérifier sur un vrai journal
Consigne reçue, et c'est la bonne : ⛔ *« ne prends pas la moyenne calorique brute comme vérité sans vérifier les anomalies »* ·
⛔ *« je veux une conclusion avec niveau d'incertitude, pas un chiffre présenté comme exact »*.

1. **Nettoyer le journal d'abord**, avec trois filtres distincts. Ils ont trouvé : une **loi physique violée** (une ligne écrite par
   l'IA, `ia-texte`, vaut environ **10 fois** ce que donnent ses macros) · des **doublons exacts** (même produit, même jour, même
   repas : ⚠️ **un vrai défaut d'app, à instruire**) · une **portion absurde** (100 g d'une poudre sèche de l'entrée CIQUAL).
   *Ces entrées existent bien, mais elles ne déplaçaient presque pas la moyenne.*
2. **Regarder la tendance longue du poids** : une pente sur quelques pesées est du bruit.
3. ⭐⭐ **Ne pas se fier à la valeur absolue du journal** : tout le monde sous-déclare, typiquement de **10 à 30 %** (**[B]**, même réserve
   sur la source). La bonne question est ***de combien faut-il sous-déclarer pour que chaque chiffre soit vrai ?*** Le chiffre affiché
   exigeait le bord extrême de cette fourchette ; sans les +450, on retombait au milieu. **Le terme qui ne survit pas à la mesure,
   c'est le +450.**
4. **Conclure avec son incertitude** : l'app peut être haute de **plusieurs centaines de kcal par jour** quand les deux réglages se
   cumulent. **Confiance MOYENNE** : ⛔ on ne sépare pas « l'app surestime » de « la personne sous-déclare » sans eau doublement
   marquée. ⚖️ **L'intuition était juste** ; elle n'est pas prouvée au chiffre près, elle est **bornée**.

### ⏭️ La réponse de fond
Ne pas retoucher un multiplicateur, mais **mesurer la dépense réelle** au lieu de l'estimer. `tdeeObserve()` (candidate **V9**,
`tools/moteur_v9.js`, **non servie** au moment de ce retour) la calcule à partir de l'apport moyen et de la pente de poids ; la porte
d'apprentissage exige **14 jours · 50 % de jours notés · 4 pesées**. Arbitrages : **D-019 → D-022**.

---

## 🧠 24/09/2026 — Fondateur — Le débrief de Milo dit des choses qui ne sont pas dans la séance

Capture d'un débrief de fin de séance à l'appui. Quatre symptômes, traités **séparément** et revalidés en conduisant l'app (témoins
`tests/parcours/debrief_provenance.js`, blocs B-CCCLVIII / B-CCCLIX) avant toute correction :

| # | Ce qui a été vu | Statut après audit |
|---|---|---|
| 1 | Larsen Press affichée **80×4 · 80×4 · 85×3 · 90×3 RIR1**, et Milo écrit « le saut **70→90** est un peu abrupt » | ✅ **CONFIRMÉ** — c'est l'APP qui l'écrivait à Milo : `[⚠️ montée en charge insuffisante — saut de 22 % entre 70 et 90 kg]`. La montée était jugée contre la charge **maximale** (90) au lieu de la **1ʳᵉ série de travail** (80) : un passage 70→90 qui n'a jamais eu lieu. Même défaut dans le débrief chiffré local. |
| 2 | 12 min de cardio faites **en fin de séance**, qualifiées « ça sert l'échauffement » | ❌ **PRÉMISSE FAUSSE côté code** — la phase est conservée jusqu'à Milo (« après séance » dans la ligne ET dans la consigne). ❓ Cause restante **non démontrable** sans la séance réelle : cardio rangé dans le volet « Avant », ou modèle qui ignore l'étiquette. |
| 3 | Machine Oiseau + Marteau faits **en superset**, débriefés comme deux exercices isolés | ✅ **CONFIRMÉ** — la séance EN COURS disait `[superset]`, une séance TERMINÉE arrivait à Milo sans aucune relation. Les RIR, eux, restaient bien sur leur exercice. |
| 4 | Hypothèse : le RIR n'est pas proposé sur le **premier** exercice du superset | ✅ **CONFIRMÉ** — l'Oiseau enchaîne sans repos, et la question du RIR ne vit que dans la barre de repos, qui ne visait que la dernière série validée (le Marteau). |

Suite et corrections : `docs/JOURNAL-DE-PARTAGE.md` (ligne du chantier « Milo — provenance structurelle du débrief »).
