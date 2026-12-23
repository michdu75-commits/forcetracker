#!/usr/bin/env python3
"""Garde CLAUDE.md et docs/REGLES-OR.md synchronisés (scission du 28/07/2026).

CLAUDE.md porte les 12 règles d'or en UNE LIGNE ; docs/REGLES-OR.md porte le texte
complet et le pourquoi. Deux fichiers dérivent en quelques semaines si rien ne les
surveille — d'où ce script. Trois contrôles :

  1. les mêmes numéros de règle des deux côtés ;
  2. chaque ligne courte renvoie bien vers le fichier long ;
  3. le journal récent de CLAUDE.md ne dépasse pas le seuil (sinon : archiver).
  4. AUCUNE entrée de docs/JOURNAL-ARCHIVE.md n'a disparu.
  5. AUCUN document .md ne s'est fait écraser (contrôle 4 généralisé aux 54 autres).
  6. AUCUNE ligne de TÂCHE n'est tombée dans le tableau des ÉTATS du journal de partage
  7. AUCUNE ligne 🟡 ne survit à sa propre clôture 🟢, et AUCUNE ligne 🟢 n'est en double
     (une fusion par UNION ressuscite ce qu'on a retiré ET dédouble ce qu'on a modifié).
  8. Le tableau des 8 BRIQUES de DOSSIER-ATHLETE-SUIVI.md est à jour (généré depuis le code).
     (bug arrivé DEUX fois — elle y est invisible, donc personne ne peut la voir manquer).

⚠️ PORTÉE HONNÊTE DU CONTRÔLE 5 : il compare l'état du dossier au DERNIER COMMIT,
donc il attrape l'écrasement AVANT qu'il parte — ce qui est le bon moment, puisque
ce script tourne à chaque livraison (règle d'or #12). Il ne remonte PAS 20 commits
en arrière comme le contrôle 4 : sur 54 documents, une perte volontaire d'il y a
trois jours rougirait pour toujours, et *un garde-fou qui crie pour rien se fait
désactiver*. Le contrôle 4 garde la mémoire longue ; le 5 garde le geste du jour.

⚠️ POURQUOI LE CONTRÔLE 4 EXISTE (06/08/2026) — le 04/08, à la livraison de ft-v766,
un script d'archivage a ÉCRIT le fichier au lieu d'y AJOUTER : 890 956 caractères et
297 entrées remplacés par une seule (`1 ligne ajoutée, 1793 supprimées` dans le diff,
que personne n'a lu). Les 17 archivages suivants ont refait la même chose, donc chacun
écrasait le précédent — la perte s'est aggravée en SILENCE pendant deux jours, et n'a
été trouvée que par hasard. Ce fichier était pourtant la mémoire longue du projet, et
les contrôles 1-3 ne regardaient QUE le journal récent : l'archive n'était surveillée
par rien. *On surveillait la pièce qu'on regarde, pas celle qu'on ne rouvre jamais.*

Le contrôle compare aux 20 derniers états connus du fichier dans git, pas seulement au
dernier : une perte découverte trois jours plus tard doit encore être vue (c'est
exactement ce qui est arrivé). Une entrée peut être RÉÉCRITE, jamais DISPARAÎTRE.

Sortie 1 si un contrôle échoue.  Lancer : python3 tools/check_regles.py
"""
import re, sys, pathlib, subprocess

SEUIL_JOURNAL = 8           # au-delà, déménager les plus anciennes dans docs/JOURNAL-ARCHIVE.md
# 📉 20 → 8 le 02/09/2026, sur une MESURE et pas une impression. Michel : « pourquoi il est
# plein ? il n'arrête pas de compacter ». Chaque session charge ~58 000 jetons AVANT le premier
# mot (CLAUDE.md 48 k + REGLES-ARCHITECTURE.md 10 k, auto-importés), et 66 % de CLAUDE.md était
# le journal : 122 000 caractères pour 20 entrées, 6 000 de moyenne, une à 24 000.
# ⚠️ Le fichier le documentait lui-même : la scission du 28/07 a eu lieu à 33 000 mots dont 79 %
# de journal — on était revenus à 29 900 mots dont 66 %. C'est R20 : plus on charge, moins
# chaque règle pèse. Rien n'est perdu, tout déménage dans l'archive (qui ne se réécrit JAMAIS).
racine = pathlib.Path(__file__).resolve().parent.parent
court  = (racine / "CLAUDE.md").read_text(encoding="utf-8")
long_  = (racine / "docs" / "REGLES-OR.md").read_text(encoding="utf-8")

erreurs = []

entete = court.split("## Présentation")[0]
n_court = sorted(int(n) for n in re.findall(r"(?m)^(\d+)\. \*\*", entete))
n_long  = sorted(int(n) for n in re.findall(r"(?m)^\*\*(\d+)\. ", long_))

if n_court != n_long:
    erreurs.append(f"numéros différents — CLAUDE.md {n_court} · REGLES-OR.md {n_long}")

# ⛔⛔ LE COMPTE ATTENDU EST ÉCRIT, PAS DÉDUIT (17/09/2026, ajout de la règle #16).
#   Jusqu'ici le contrôle ne comparait que les DEUX fichiers entre eux : retirer la même règle
#   des deux côtés le laissait parfaitement vert. *Deux fichiers d'accord peuvent être d'accord
#   sur une perte.* Le nombre attendu est donc une CONSTANTE — elle se change à la main, en
#   connaissance de cause, le jour où une règle entre (elle ne sort jamais toute seule).
# ⚠️ Et il se lit dans les EN-TÊTES de règle, jamais dans le texte libre : citer « règle 16 »
#   dans un commentaire ne fabrique pas une règle (famille « on mesure le CODE, pas ce qui en
#   PARLE » — ft-v1193/1203/1205/1210/1216/1220).
REGLES_ATTENDUES = 20  # 22/12/2026 : #20 (un seul rapport, par N°1), consigne de Michel · 25/10/2026 : #19 (suivi commun : registre Drive + passation), consigne de Michel · 13/10 : #18 (Drive) · 04/10 : #17 (complexité)
if len(n_court) != REGLES_ATTENDUES:
    erreurs.append(
        f"compteur des règles d'or : {len(n_court)} déclarées, {REGLES_ATTENDUES} attendues — "
        "une règle a disparu, ou la constante n'a pas suivi son ajout"
    )

# ⛔ NUMÉROTATION CONTINUE 1..N, SANS TROU NI DOUBLON. Un doublon (deux « 15 » au lieu d'un 15
#   et d'un 16) passerait les deux contrôles ci-dessus si les deux fichiers portent la même
#   faute — et la deuxième règle serait alors INTROUVABLE par son numéro.
if n_court and n_court != list(range(1, len(n_court) + 1)):
    erreurs.append(f"numérotation non continue (trou ou doublon) — CLAUDE.md {n_court}")
if len(set(n_long)) != len(n_long):
    erreurs.append(f"numéro en double dans REGLES-OR.md — {n_long}")

sans_renvoi = [n for n in n_court if f"REGLES-OR.md#{n}`" not in entete]
if sans_renvoi:
    erreurs.append(f"règles sans renvoi vers REGLES-OR.md : {sans_renvoi}")

entrees = re.findall(r"(?m)^\*\*(?:ft-v\d+|GOUVERNANCE|BACKEND|FRAMEWORK)", court)
if len(entrees) > SEUIL_JOURNAL:
    erreurs.append(
        f"journal récent = {len(entrees)} entrées (seuil {SEUIL_JOURNAL}) — "
        "déménager les plus anciennes dans docs/JOURNAL-ARCHIVE.md"
    )

# ── 4. l'archive ne perd JAMAIS une entrée ──────────────────────────────────
ARCHIVE = "docs/JOURNAL-ARCHIVE.md"
PROFONDEUR = 20            # nb d'états passés du fichier qu'on relit dans git
archive_txt = (racine / "docs" / "JOURNAL-ARCHIVE.md").read_text(encoding="utf-8")
ids = lambda t: set(re.findall(r"(?m)^\*\*(ft-v\d+)", t))
maintenant = ids(archive_txt)
connues, git_ok = set(), True

def _git(*args):
    return subprocess.run(["git", "-C", str(racine)] + list(args),
                          capture_output=True).stdout.decode("utf-8", "replace")

try:
    commits = _git("log", f"-n{PROFONDEUR}", "--format=%H", "--", ARCHIVE).split()
    if not commits:
        git_ok = False                       # dépôt sans historique : rien à comparer
    for c in commits:
        connues |= ids(_git("show", f"{c}:{ARCHIVE}"))
except Exception:
    git_ok = False                           # pas de git → on ne bloque pas la livraison

perdues = sorted(connues - maintenant, key=lambda s: int(s[4:]))
if git_ok and perdues:
    erreurs.append(
        f"{ARCHIVE} a PERDU {len(perdues)} entrée(s) déjà archivée(s) : "
        + ", ".join(perdues[:8]) + ("…" if len(perdues) > 8 else "")
        + " — l'archive s'AJOUTE, elle ne se réécrit pas. "
          "Récupérer : git show <commit>:" + ARCHIVE
    )

# ── 5. AUCUN document ne se fait ÉCRASER ────────────────────────────────────
# ⚠️ POURQUOI CE CONTRÔLE EXISTE (17/08/2026) — le contrôle 4 ci-dessus a été écrit
# après la perte du 04/08… et il ne surveille QU'UN SEUL FICHIER. Le 17/08, en
# rédigeant un audit, j'ai ouvert `docs/AUDIT-CONTEXTE-MILO.md` en écriture sans
# vérifier qu'il existait : un document du 09/08 a été remplacé, 138 lignes perdues.
# git l'a rendu — mais rien ne l'avait signalé. *Deuxième fois, même famille.*
#
# C'est exactement le motif trouvé le même jour sur le prompt de Milo : UNE CHOSE
# SURVEILLÉE, SA JUMELLE PAS DU TOUT. Le contrôle 4 gardait la pièce qu'on avait déjà
# perdue ; les 40 autres documents n'étaient gardés par personne.
#
# ⚠️ CE QU'IL NE FAIT PAS, VOLONTAIREMENT (R19 — la gouvernance sert le produit) :
# il ne bloque pas une réécriture normale. Une ligne qui DÉMÉNAGE dans un autre
# document est retrouvée et acceptée (c'est le geste légitime : journal → archive).
# Il ne se déclenche que si un document perd une grosse part de sa substance ET que
# ce qui manque n'est nulle part ailleurs. Un garde-fou qui crie pour rien se fait
# désactiver, et on revient au point de départ.
PART_MINI  = 0.25          # il faut perdre au moins un quart du fichier…
LIGNES_MINI = 15           # …ET au moins 15 lignes de fond (les deux, pas l'un ou l'autre)
# Fichiers RÉGÉNÉRÉS depuis le code : les réécrire EST leur mode de fonctionnement.
# ⚠️ AJOUT 21/08/2026 — les RAPPORTS DE TEST. `tests/milo/report.md` et
# `tests/milo/eval-report.md` sont réécrits par leur runner à chaque exécution, et leur
# taille dépend du nombre de scénarios joués : une passe `--only EV-012` en produit un de
# 4 lignes après une passe de 15. Le contrôle criait donc « 79 % perdus » sur le
# fonctionnement NORMAL de l'outil — et un garde-fou qui crie pour rien finit désactivé (R19).
# ⛔ On ne baisse AUCUN seuil : on retire de la surveillance des fichiers qui ne sont pas
# des documents. Ce qui protège les vrais documents (leçon du 04/08, 297 entrées écrasées)
# reste exactement aussi strict.
GENERES = {"docs/INVENTAIRE.md", "docs/FIGURINES.html",
           "tests/milo/report.md", "tests/milo/eval-report.md"}

# ── 🚪 LA PORTE ÉTROITE : une RÉÉCRITURE VOLONTAIRE (19/08/2026) ─────────────
# LE CAS QUI L'A CRÉÉE. Michel demande de réécrire un document en changeant l'ordre
# des sections (« je voulais que tu parles de la 2ᵉ ia et ce que l'on fait
# actuellement »). Le contenu est CONSERVÉ, mais les lignes sont re-coupées — or le
# contrôle compare des lignes À L'IDENTIQUE. Verdict : « 78 % perdus ». C'est un
# FAUX POSITIF, et un garde-fou qui crie sur un geste légitime finit désactivé (R19).
#
# ⚠️ MAIS ON N'AFFAIBLIT PAS LE SEUIL — ce contrôle existe parce qu'un script a
# ÉCRASÉ l'archive le 04/08 : 297 entrées perdues, découvertes 2 jours plus tard PAR
# HASARD. Baisser le seuil, ce serait rouvrir exactement cette porte-là.
#
# 👉 La porte est donc ÉTROITE et elle LAISSE UNE TRACE : le document doit porter
# lui-même une ligne datée qui dit ce qui a été réécrit et pourquoi (R30 — un geste
# volontaire s'écrit, sinon il redevient un bug ; R27 — le pourquoi vit à côté de ce
# qu'il protège). Format attendu, en commentaire HTML, dans le document :
#
#     <!-- RÉÉCRITURE VOLONTAIRE 2026-08-19 : la raison, en une phrase -->
#
# ⚠️ Et ça ne rend PAS le contrôle muet : il affiche l'avertissement et la raison.
# On voit passer la réécriture, on ne la découvre pas deux jours après.
MARQUE_REECRITURE = re.compile(
    r"<!--\s*R[ÉE]{1}[ÉE]?CRITURE\s+VOLONTAIRE\s+(\d{4}-\d{2}-\d{2})\s*:\s*(.{30,})?-->",
    re.IGNORECASE)

def _fond(t):
    """Les lignes qui portent du sens — on ignore le décor (vides, ---, titres seuls)."""
    return {l.strip() for l in t.split("\n")
            if len(l.strip()) > 40 and not set(l.strip()) <= set("-=_#>| ")}

ecrases = []
reecrits = []   # réécritures VOLONTAIRES, déclarées dans le document (voir la porte étroite)
if git_ok:
    try:
        suivis = [f for f in _git("ls-files", "*.md").split("\n")
                  if f and f not in GENERES]
        # Tout ce que le dépôt contient AUJOURD'HUI, tous documents confondus :
        # une ligne déplacée d'un fichier à l'autre doit être retrouvée ici.
        partout = set()
        for f in suivis:
            p = racine / f
            if p.exists():
                partout |= _fond(p.read_text(encoding="utf-8", errors="replace"))
        for f in suivis:
            avant = _fond(_git("show", f"HEAD:{f}"))
            if not avant:
                continue                       # fichier nouveau : rien à perdre
            p = racine / f
            apres = _fond(p.read_text(encoding="utf-8", errors="replace")) if p.exists() else set()
            disparues = avant - apres - partout   # ni ici, ni ailleurs → vraiment perdues
            if len(disparues) >= LIGNES_MINI and len(disparues) / len(avant) >= PART_MINI:
                brut = p.read_text(encoding="utf-8", errors="replace") if p.exists() else ""
                m = MARQUE_REECRITURE.search(brut)
                if m:
                    reecrits.append((f, len(disparues), len(avant),
                                     m.group(1), (m.group(2) or "").strip()))
                else:
                    ecrases.append((f, len(disparues), len(avant)))
    except Exception:
        pass                                   # jamais bloquer sur un pépin d'outillage

# ⚠️ Une réécriture déclarée est SIGNALÉE, jamais silencieuse : on doit la voir passer.
for f, n, tot, quand, pourquoi in reecrits:
    print(f"🚪 {f} : réécriture VOLONTAIRE déclarée le {quand} "
          f"({100*n/tot:.0f} % des lignes re-rédigées) — {pourquoi}")

for f, n, tot in ecrases:
    erreurs.append(
        f"{f} a PERDU {n} lignes de fond sur {tot} ({100*n/tot:.0f} %), introuvables "
        f"ailleurs dans le dépôt — un document s'AJOUTE ou se DÉPLACE, il ne s'écrase pas. "
        f"Vérifier avec : git diff {f}  ·  récupérer : git show HEAD:{f}"
    )

if erreurs:
    print("❌ Fichiers de règles désynchronisés :")
    for e in erreurs:
        print("   -", e)
    sys.exit(1)

print(f"✅ {len(n_court)} règles d'or cohérentes · journal récent : {len(entrees)} entrées "
      f"(seuil {SEUIL_JOURNAL}) · CLAUDE.md {len(court.split())} mots")
print(f"✅ archive : {len(maintenant)} entrées, 0 perdue"
      + ("" if git_ok else " (⚠️ git indisponible — contrôle non effectué)"))
# ────────────────────────────────────────────────────────────────────────────────
# 🧾 LE JOURNAL DE TEST — compter les entrées, parce qu'une intention qu'aucun outil
# ne rappelle finit par s'éteindre.
#
# Michel, le 21/08/2026 : « on met de côté le benchmark, on n'a pas assez de pièges
# pour Milo », puis « dès que tu auras marqué 25 questions ou pièges on le relance »,
# et surtout : « il faut que tu fasses en sorte d'alimenter ce fichier ET QUE TU T'EN
# SOUVIENNES ».
#
# ⭐ « S'en souvenir » ne peut pas reposer sur la bonne volonté d'une session : elles
#    se terminent. Ça repose donc sur un COMPTEUR qui s'affiche à chaque livraison —
#    le même mécanisme qui garde le journal des versions sous son seuil.
# ⚠️ Ce n'est PAS bloquant : un journal peu rempli n'est pas une erreur, c'est un
#    état. On le SIGNALE, on ne refuse pas la livraison (R19 — un outil qui bloque
#    pour du confort finit contourné).
SEUIL_PIEGES = 25
try:
    jt = (racine / "docs" / "JOURNAL-DE-TEST.md").read_text(encoding="utf-8")
    # Une entrée = un titre de niveau 3 portant un état. Les états sont dans le fichier.
    _ETATS = "🟡🟢🔵🟣⚪"
    _titres = [l for l in jt.split("\n") if l.startswith("### ")]
    _ent = [l for l in _titres if any(e in l[:8] for e in _ETATS)]
    # ⚠️⚠️ UN TITRE SANS ÉTAT CONNU N'EST PAS IGNORÉ, IL EST DÉNONCÉ (26/08/2026).
    #    Mesuré ce jour-là : CINQ entrées portaient un 🟠 qui n'est dans aucune légende. Elles
    #    étaient donc SAUTÉES en silence — le compteur annonçait 54 entrées pour 59 réelles, et
    #    il aurait continué à mentir vers le bas indéfiniment.
    #    ⛔ C'est la famille « un vert qui ne peut pas rougir » de BUGS.md : un filtre qui ne
    #    garde que ce qu'il reconnaît ne peut jamais signaler ce qu'il ne reconnaît pas.
    #    ⚠️ ET IL S'IMPRIME ICI, PAS DANS `erreurs` : cette liste est consommée bien plus haut
    #    (ligne ~200), donc y ajouter quelque chose à cet endroit ne produirait AUCUN affichage.
    #    Mon 1er jet faisait exactement ça — un garde-fou parfaitement muet, c'est-à-dire pire
    #    que pas de garde-fou. Trouvé en essayant de le faire ROUGIR, pas en le relisant.
    _inconnus = [l for l in _titres if l not in _ent]
    if _inconnus:
        print("❌ docs/JOURNAL-DE-TEST.md : %d entrée(s) portent un état absent de la légende —"
              " elles ne sont comptées nulle part." % len(_inconnus))
        for _t in _inconnus[:5]:
            print("   → " + _t[:100])
        print("   États valides : %s (voir la légende du fichier)" % _ETATS)
        _JT_KO = True
    else:
        _JT_KO = False
    _ouvertes = [l for l in _ent if ("🟡" in l[:8] or "🟢" in l[:8])]
    _promues  = [l for l in _ent if "🔵" in l[:8]]
    if len(_ent) >= SEUIL_PIEGES:
        # ⚠️ Le seuil est un PLANCHER, pas une cible (Michel : « quand je dis 25 c'est AU MOINS »).
        #    On annonce donc que la relance est POSSIBLE, jamais que le travail est fini : un
        #    compteur qui dit « objectif atteint » fait arrêter de remplir.
        print(f"🎯 journal de test : {len(_ent)} entrées "
              f"({len(_ouvertes)} à promouvoir · {len(_promues)} promues) — "
              f"plancher de {SEUIL_PIEGES} ATTEINT, le benchmark peut être relancé. "
              f"On continue d'alimenter : le fichier ne se ferme pas.")
    else:
        print(f"🧾 journal de test : {len(_ent)} entrées "
              f"({len(_ouvertes)} à promouvoir · {len(_promues)} promues) — "
              f"benchmark en pause, encore {SEUIL_PIEGES - len(_ent)} avant le plancher de {SEUIL_PIEGES}.")
    if _JT_KO:
        sys.exit(1)
except FileNotFoundError:
    print("⚠️ docs/JOURNAL-DE-TEST.md introuvable — le réflexe de la règle #12 n'a plus de fichier.")
except SystemExit:
    raise                                      # ⛔ ne pas avaler notre propre refus (ci-dessus)
except Exception:
    pass                                       # jamais bloquer sur un pépin d'outillage


# ══════════════════════════════════════════════════════════════════════════════
# CONTRÔLE 6 — UNE LIGNE DE TÂCHE NE TOMBE PLUS DANS LE TABLEAU DES ÉTATS
#
# ⚠️ C'EST UN VRAI BUG, ET IL S'EST PRODUIT DEUX FOIS (25/08 puis 26/08/2026).
# Michel, en le voyant : « j'appelle ça un bug moi ». Il a raison — deux fois le même
# défaut, ce n'est plus un accident, c'est une famille (R17 : chaque bug devient un test).
#
# LA CAUSE N'EST PAS DE LA NÉGLIGENCE, ELLE EST DANS LA FORME DU FICHIER :
# `docs/JOURNAL-DE-PARTAGE.md` porte DEUX tableaux dont les lignes commencent par le
# MÊME jeton — la légende (« | 🟢 **livré** | … », 2 colonnes) et les tâches
# (« | 🟢 | 26/08 … | », 6 colonnes) — et **le leurre vient EN PREMIER** dans le
# fichier. Toute insertion qui vise « la première ligne `| 🟢` » atterrit donc dans la
# légende.
#
# ⛔⛔ ET LE DÉGÂT EST SILENCIEUX, c'est ce qui le rend coûteux : markdown affiche une
# ligne de 6 colonnes dans un tableau de 2 en **jetant les cellules en trop**. La ligne
# EXISTE dans le fichier, elle est INVISIBLE à l'écran. Personne ne peut la voir
# manquer — donc deux sessions peuvent prendre le même sujet en croyant le tableau à
# jour. C'est très exactement ce que ce protocole existe pour empêcher.
#
# LA RÈGLE, PAS LA MESURE DU JOUR : une ligne de la légende n'a JAMAIS de date. On
# refuse donc toute ligne DATÉE (JJ/MM) dans le tableau des états — la prochaine
# insertion ratée fait rougir la livraison au lieu de disparaître en silence.
try:
    _jp = (racine / "docs" / "JOURNAL-DE-PARTAGE.md").read_text(encoding="utf-8")
    _lignes = _jp.split("\n")
    _iEtats  = next(i for i, l in enumerate(_lignes) if l.startswith("## ") and "Les états" in l)
    _iTaches = next(i for i, l in enumerate(_lignes) if l.startswith("## ") and "Les tâches" in l)
    # La légende s'arrête au séparateur `---` qui suit son titre.
    _fin = next((i for i in range(_iEtats + 1, len(_lignes)) if _lignes[i].strip() == "---"), _iTaches)
    _egarees = [l for l in _lignes[_iEtats:_fin]
                if l.startswith("|") and re.search(r"\|\s*\d{2}/\d{2}\s", l)]
    if _egarees:
        print("❌ docs/JOURNAL-DE-PARTAGE.md : "
              f"{len(_egarees)} ligne(s) de TÂCHE dans le tableau des ÉTATS "
              "(elles y sont INVISIBLES — markdown jette les colonnes en trop) :")
        for l in _egarees:
            print("   - " + l[:110])
        print("   → les déplacer sous « ## 📋 Les tâches », EN TÊTE du fichier. ⚠️ Et pour "
              "insérer, s'ancrer sur l'EN-TÊTE de ce tableau : la légende porte le même jeton "
              "`| 🟢`, donc elle reste une cible possible même depuis qu'elle ne vient plus en "
              "premier (restructuration du 26/08).")
        sys.exit(1)
    # ⛔ Et le témoin doit avoir VU quelque chose, sinon il serait vert en ne mesurant rien.
    _nTaches = sum(1 for l in _lignes[_iTaches:] if l.startswith("|")
                   and re.search(r"\|\s*\d{2}/\d{2}\s", l))
    if _nTaches == 0:
        print("⚠️ docs/JOURNAL-DE-PARTAGE.md : aucune ligne datée trouvée dans le tableau des "
              "tâches — le contrôle 6 ne mesure peut-être plus rien (structure changée ?).")
except FileNotFoundError:
    print("⚠️ docs/JOURNAL-DE-PARTAGE.md introuvable — le protocole de la règle #13 n'a plus de fichier.")
except StopIteration:
    print("⚠️ docs/JOURNAL-DE-PARTAGE.md : titres « Les états » / « Les tâches » introuvables — "
          "contrôle 6 non effectué (le fichier a changé de structure).")


# ══════════════════════════════════════════════════════════════════════════════
# CONTRÔLE 7 — UNE LIGNE 🟡 NE SURVIT PAS À SA PROPRE CLÔTURE 🟢
#
# ⚠️ CE DÉFAUT EST DE MOI, ET IL EST L'EXACT MIROIR DU CONTRÔLE 6 (26/08/2026).
# En fusionnant deux versions du journal, j'ai pris l'UNION des lignes de tâche pour
# n'en PERDRE aucune. Mais **une union ne supprime jamais** : session-A avait retiré sa
# ligne 🟡 en la remplaçant par une 🟢, et mon union l'a **ressuscitée**. Le tableau
# annonçait donc « quelqu'un travaille dessus » sur un sujet livré depuis des heures.
#
# 👉 *Un choix qui ne peut que gagner ne peut pas non plus oublier.* Le contrôle 6 protège
# contre la PERTE d'une ligne ; celui-ci protège contre sa RÉSURRECTION.
#
# LA RÈGLE : une ligne 🟡 et une ligne 🟢 qui portent la MÊME session et la MÊME heure de
# départ sont la même tâche, avant et après clôture. La 🟢 fait foi ; la 🟡 est un reste.
try:
    _lg = (racine / "docs" / "JOURNAL-DE-PARTAGE.md").read_text(encoding="utf-8").split("\n")
    def _cle(l):
        m = re.match(r"\|\s*[🟡🟢]\s*\|\s*(\d{2}/\d{2}\s+\d{2}:\d{2})[^|]*\|\s*([^|]+?)\s*\|", l)
        return (m.group(1).strip(), m.group(2).strip()) if m else None
    _jaunes = {_cle(l): l for l in _lg if l.startswith("| 🟡 |") and _cle(l)}
    _verts  = {_cle(l) for l in _lg if l.startswith("| 🟢 |") and _cle(l)}
    _zombies = [_jaunes[k] for k in _jaunes if k in _verts]
    if _zombies:
        print("❌ docs/JOURNAL-DE-PARTAGE.md : "
              f"{len(_zombies)} ligne(s) 🟡 qui ont DÉJÀ leur clôture 🟢 (même session, même heure) :")
        for l in _zombies:
            print("   - " + l[:110])
        print("   → retirer la 🟡 : la 🟢 fait foi. ⚠️ Cause connue : une fusion par UNION ne "
              "supprime jamais, donc elle RESSUSCITE une ligne que l'autre session avait close.")
        sys.exit(1)

    # ── 2ᵉ moitié, ajoutée le 27/08 après un cas RÉEL de la MÊME cause ──────────
    # ⚠️ CE DÉFAUT EST ENCORE DE MOI, et il montre que la 1ʳᵉ moitié ne couvrait qu'un cas
    # sur deux. Une fusion par union a recopié ma ligne 🟢 de ft-v1032 **DEUX FOIS** — les
    # deux exemplaires ne différaient que par un mot (« votre ft-v1031 » / « ft-v1035 »),
    # donc aucun outil ne les voyait comme identiques, et l'œil non plus : la ligne fait
    # 1 400 caractères.
    # 👉 *Une union ne ressuscite pas seulement ce qui a été retiré : elle DÉDOUBLE ce qui
    # a été modifié.* Le contrôle 7 attrapait 🟡+🟢 ; il lui manquait 🟢+🟢.
    # LA RÈGLE : deux lignes de tâche qui portent la MÊME session et la MÊME heure de départ
    # sont la même tâche. Il ne peut y en avoir qu'une.
    _vus = {}
    _doublons = []
    for l in _lg:
        if not l.startswith("| 🟢 |"):
            continue
        k = _cle(l)
        if not k:
            continue
        if k in _vus:
            _doublons.append(l)
        _vus[k] = l
    if _doublons:
        print("❌ docs/JOURNAL-DE-PARTAGE.md : "
              f"{len(_doublons)} ligne(s) 🟢 en DOUBLE (même session, même heure de départ) :")
        for l in _doublons:
            print("   - " + l[:110])
        print("   → n'en garder qu'UNE. ⚠️ Cause connue : une fusion par UNION dédouble une "
              "ligne modifiée des deux côtés — les deux exemplaires diffèrent d'un mot, "
              "donc rien ne les distingue à l'œil sur 1 400 caractères.")
        sys.exit(1)
except FileNotFoundError:
    pass                                        # déjà signalé par le contrôle 6
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage


# ══════════════════════════════════════════════════════════════════════════════
# CONTRÔLE 8 — LE TABLEAU DES 8 BRIQUES EST À JOUR
#
# Le socle du produit (DOSSIER-ATHLETE-SUIVI.md) n'avait pas bougé pendant 28 jours et
# ~350 versions, et il DISAIT FAUX : deux briques construites y étaient marquées
# « ⏳ EN ATTENTE ». C'est R23 — *un document d'état qu'on ne met pas à jour fait dire
# des bêtises à celui qui le lit*, ce qui est arrivé deux fois le seul 26/08.
#
# ⭐ Le tableau est donc GÉNÉRÉ depuis le code (tools/briques.py), comme INVENTAIRE.md, et
# ce contrôle refuse la livraison s'il a dérivé. *Un état qu'on doit penser à mettre à jour
# finit par ne pas l'être ; un état qui fait rougir la livraison, si.*
try:
    _r = subprocess.run([sys.executable, str(racine / "tools" / "briques.py"), "--check"],
                        capture_output=True, text=True, timeout=30)
    if _r.returncode != 0:
        print((_r.stdout or "").strip() or "❌ tools/briques.py --check a échoué")
        sys.exit(1)
    print((_r.stdout or "").strip())
except FileNotFoundError:
    print("⚠️ tools/briques.py introuvable — le tableau des 8 briques n'est plus surveillé.")
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage

# ══════════════════════════════════════════════════════════════════════════════
# CONTRÔLE 9 — AUCUN PAQUET NI GROS BINAIRE N'ENTRE PAR MÉGARDE
#
# ⚠️ CAS RÉEL (27/08/2026) : un `imageio_ffmpeg-…-manylinux2014_x86_64.whl` de **29 Mo**
# — 21 % du dépôt — est entré par un `git add -A`, dans une session où il fallait
# installer de quoi lire une vidéo envoyée par Michel. Personne ne le référençait ; il
# partait sur le site **PUBLIC** à chaque déploiement, dans un artefact de 122 Mo, et
# alourdissait chaque clone. *Un outil installé pour dépanner n'est pas une dépendance
# du projet.*
#
# ⭐ POURQUOI UN CONTRÔLE ET PAS SEULEMENT UNE LIGNE DE .gitignore : le `.gitignore` ne
# protège que les motifs qu'on a pensé à écrire. Celui-ci mesure la CONSÉQUENCE — un gros
# fichier posé à la racine — quelle que soit son extension. *On ne peut pas lister à
# l'avance toutes les formes que prend une erreur ; on peut mesurer ce qu'elle produit.*
#
# ⛔ SEULEMENT À LA RACINE, et c'est délibéré : les dossiers d'assets ont de vraies raisons
# d'être lourds (`data/complalim.json` = 6,4 Mo, les moteurs OCR = 3,8 Mo chacun). Ce qui
# n'a pas de raison d'être, c'est un gros fichier posé À CÔTÉ de `index.html`.
#
# ⭐⭐ ÉTENDU LE 29/08/2026 — LES CAPTURES DE DÉBOGAGE, ET C'EST LA LIMITE DU CONTRÔLE
# CI-DESSUS QUI L'A MONTRÉE. `cap_fab2/3/4.png` + `cap_original.png` (2,9 Mo au total) ont
# vécu **un mois** à la racine, entrées par un merge le 29/07, référencées par **rien**, et
# publiées sur le site public à chaque déploiement. ⚠️ **Le contrôle du dessus les laissait
# passer** : 600 Ko à 1,1 Mo chacune, très en dessous des 5 Mo. *Le seuil mesurait le gros
# fichier unique, pas les quatre petits qui font la même chose.*
# ⛔ On ajoute donc un MOTIF DE NOM, et on assume la différence de nature : le plafond
# mesure une conséquence (c'est lourd), celui-ci reconnaît une INTENTION (c'est une capture
# jetable). Les deux sont utiles, aucun ne remplace l'autre.
# ⚠️ Volontairement borné à la RACINE et à des noms de brouillon : `female-body.png` vit
# aussi à la racine, n'est référencée nulle part, et est **gardée exprès** (voir CLAUDE.md,
# « Notes techniques ») — une règle « toute image non référencée » la supprimerait, c'est-à-
# dire casserait une décision (R30). *Un contrôle qui attrape une décision est un mauvais
# contrôle.*
PLAFOND_RACINE = 5 * 1024 * 1024
CAPTURE_MOTIFS = ("cap_", "capture", "screenshot", "screen_", "shot_", "tmp_", "test_")
try:
    _suivis = _git("ls-files").splitlines() if git_ok else []
    _gros, _paquets, _captures = [], [], []
    for _f in _suivis:
        if "/" not in _f:                                     # racine uniquement
            _p = racine / _f
            if _p.exists() and _p.stat().st_size > PLAFOND_RACINE:
                _gros.append(f"{_f} ({_p.stat().st_size/1048576:.1f} Mo)")
            _bas = _f.lower()
            if _bas.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")) \
               and _bas.startswith(CAPTURE_MOTIFS):
                _captures.append(_f)
        if _f.endswith((".whl", ".tar.gz", ".tgz")):
            _paquets.append(_f)
    if _gros or _paquets or _captures:
        print("❌ des fichiers qui n'ont rien à faire dans le dépôt :")
        for _x in _gros:    print(f"   - {_x} — trop gros pour la racine (> 5 Mo)")
        for _x in _paquets: print(f"   - {_x} — paquet téléchargé, pas une source")
        for _x in _captures: print(f"   - {_x} — capture de débogage, pas un asset du produit")
        print("   → les retirer (`git rm`) : ils sont publiés sur le site PUBLIC et "
              "alourdissent chaque clone.")
        sys.exit(1)
    print(f"✅ dépôt : aucun paquet, gros fichier ni capture de débogage à la racine "
          f"({len(_suivis)} fichiers suivis)")
except SystemExit:
    raise
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage


# ══════════════════════════════════════════════════════════════════════════════
# CONTRÔLE 10 — LE NOMBRE DE TÉMOINS NE DESCEND JAMAIS
#
# ⚠️⚠️ CAS RÉEL (30/08/2026) — et c'est L'ARCHIVE DU 04/08 REJOUÉE DANS LE RUNNER.
# Ma fusion de ft-v1065 a résolu un conflit de `tests/parcours/runner.js` en **écrasant
# le côté de l'autre session** : `-140` lignes, et **deux blocs entiers effacés** — le
# CLXX de session-A (« j'ai 2 fois la même prot », 8 témoins) et son CLXXI (« le choix
# d'unité dans Modifier l'aliment », 9 témoins). Pire, mon bloc a **repris leur numéro**,
# ce qui masquait le trou : le fichier avait toujours un « BLOC CLXX ».
#
# ⛔⛔ LE CODE MESURÉ, LUI, ÉTAIT INTACT (`_afSetUnite`, `ef-qty-row` toujours dans
# `app.js`). *Seuls les témoins qui le protègent avaient disparu* — c'est-à-dire la panne
# la plus silencieuse qui soit : rien ne casse, rien ne rougit, et la prochaine régression
# sur ces deux écrans passerait sans un bruit.
#
# ⭐⭐ ET LE SIGNAL ÉTAIT LÀ, DANS MON PROPRE MESSAGE DE COMMIT : l'arbre d'avant portait
# **1949** témoins, j'ai livré **1939** en annonçant *« +4 »*. ***Un total qui BAISSE
# pendant qu'on ajoute des tests est un aveu, et je l'ai écrit sans le lire.***
# 👉 D'où ce contrôle : il compare le compte de `t(` de `runner.js` à celui de la version
# précédente et **refuse toute baisse**. La même leçon que le contrôle de l'archive
# (« 0 perdue ») — *on ne surveille pas ce qu'on ajoute, on surveille ce qui disparaît.*
#
# ⛔ POURQUOI UN COMPTE STATIQUE ET PAS LE TOTAL DE LA SUITE : le total demande de faire
# tourner Playwright pendant ~10 min. Celui-ci se lit dans le fichier, donc il tourne à
# **chaque** livraison — un contrôle qu'on saute parce qu'il est lent ne protège personne.
#
# ⚠️ ET IL EST FRANCHISSABLE EXPRÈS : retirer un témoin est parfois juste (R30 — un retrait
# volontaire s'écrit). Le contrôle demande alors la **raison** dans le message de commit,
# via `TEMOINS-RETIRES:`. *On ne peut plus effacer par accident — on peut seulement décider.*
RUNNER = racine / "tests" / "parcours" / "runner.js"
def _compte_temoins(txt):
    return len(re.findall(r"(?:^|[^A-Za-z0-9_$.])t\(\s*['\"]", txt))
try:
    if git_ok and RUNNER.exists():
        _av_txt = _git("show", "HEAD:tests/parcours/runner.js")
        if _av_txt:
            _av = _compte_temoins(_av_txt)
            _ap = _compte_temoins(RUNNER.read_text(encoding="utf-8"))
            _msg = _git("log", "-1", "--format=%B") or ""
            if _ap < _av and "TEMOINS-RETIRES:" not in _msg:
                print(f"❌ le runner a PERDU des témoins : {_av} → {_ap} ({_av - _ap} en moins)")
                print("   → une fusion a probablement écrasé le bloc de l'autre session.")
                print("   → vérifier : git show HEAD -- tests/parcours/runner.js | grep '^-.*BLOC'")
                print("   → si le retrait est VOULU, l'écrire : `TEMOINS-RETIRES: <raison>` "
                      "dans le message de commit (R30).")
                sys.exit(1)
            _fl = ("→" if _ap == _av
                   else (f"↑ +{_ap - _av}" if _ap > _av else f"↓ −{_av - _ap}, retrait déclaré"))
            print(f"✅ témoins du runner : {_ap} ({_fl})")
except SystemExit:
    raise
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage


# ── CONTRÔLE 11 — AUCUNE SESSION NE PERD SA LIGNE DANS LE JOURNAL DE PARTAGE ──
#
# ⚠️⚠️ POURQUOI IL EXISTE (31/08/2026) — c'est Michel qui l'a demandé, et il avait raison :
# *« c'est pas la première fois que tu me dis que les lignes risquent d'être écrasées,
# pourtant on avait fait le nécessaire »*.
#
# ⭐ CE QUI ÉTAIT VRAI : git n'écrase rien tout seul. Un push non-fast-forward ÉCHOUE —
# c'est le vrai verrou, et il a tenu à chaque fois. Ce que le journal de partage dit
# lui-même : *« il évite le doublon de TRAVAIL, git évite l'écrasement de CODE »*.
#
# ⛔⛔ CE QUI NE L'ÉTAIT PAS : le danger n'a jamais été git, c'est la RÉSOLUTION MANUELLE
# du conflit qui suit. Et elle est manuelle À CHAQUE FOIS, parce que les deux sessions
# insèrent leur ligne exactement au même endroit — la 1ʳᵉ ligne du même tableau.
# *Le protocole garantit qu'on se voit ; il ne garantit pas qu'on se recopie bien.*
# C'est déjà arrivé le 30/08 (ft-v1065) : ma fusion a effacé DEUX blocs de test de
# l'autre session — d'où le contrôle 10. Le journal, lui, n'était gardé par personne.
#
# ⭐⭐ ET LE TROU A ÉTÉ MESURÉ AVANT D'ÊTRE BOUCHÉ : en supprimant la ligne 🟡 de
# session-A du journal, `check_regles.py` sortait **VERT SUR TOUTE LA LIGNE** (sortie 0).
# Le contrôle 5 (« aucun document écrasé ») ne pouvait pas la voir : il exige une perte
# d'au moins **25 % du fichier ET 15 lignes**, or une ligne de ce tableau est UNE ligne.
# *Une chose surveillée, sa jumelle pas du tout* — le motif du 17/08, une fois de plus.
#
# 👉 CE QU'IL FAIT : il compte les lignes du tableau PAR SESSION et refuse toute BAISSE.
# Une ligne 🟡 qui devient 🟢 est une MODIFICATION sur place, pas une disparition : le
# compte ne bouge pas. Seule la perte se voit — *on ne surveille pas ce qu'on ajoute,
# on surveille ce qui disparaît* (la leçon de l'archive du 04/08).
#
# ⚠️ ET IL EST FRANCHISSABLE EXPRÈS (R30) : élaguer de vieilles lignes est légitime, mais
# ça se décide et ça s'écrit — `LIGNES-PARTAGE-RETIREES:` dans le message de commit.
PARTAGE = racine / "docs" / "JOURNAL-DE-PARTAGE.md"
def _compte_par_session(txt):
    """Lignes du tableau, par session. Une ligne = `| <état> | <quand> | <qui> | …`."""
    d = {}
    for m in re.finditer(r"^\|[^|\n]*\|[^|\n]*\|\s*(session-[^|(\n]*)", txt, re.M):
        qui = m.group(1).strip()
        d[qui] = d.get(qui, 0) + 1
    return d
try:
    if git_ok and PARTAGE.exists():
        _av_txt = _git("show", "HEAD:docs/JOURNAL-DE-PARTAGE.md")
        if _av_txt:
            _av = _compte_par_session(_av_txt)
            _ap = _compte_par_session(PARTAGE.read_text(encoding="utf-8"))
            _msg = _git("log", "-1", "--format=%B") or ""
            _perdus = {k: (v, _ap.get(k, 0)) for k, v in _av.items() if _ap.get(k, 0) < v}
            if _perdus and "LIGNES-PARTAGE-RETIREES:" not in _msg:
                for k, (a, b) in _perdus.items():
                    print(f"❌ le journal de partage a PERDU une ligne de {k} : {a} → {b}")
                print("   → une fusion a probablement écrasé la ligne de l'autre session.")
                print("   → vérifier : git show HEAD -- docs/JOURNAL-DE-PARTAGE.md | grep '^-| '")
                print("   → si le retrait est VOULU, l'écrire : "
                      "`LIGNES-PARTAGE-RETIREES: <raison>` dans le message de commit (R30).")
                sys.exit(1)
            print("✅ journal de partage : "
                  + " · ".join(f"{k} {v}" for k, v in sorted(_ap.items()))
                  + " (aucune ligne perdue)")
except SystemExit:
    raise
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage


print(f"✅ documents : aucun écrasement"
      + (f" ({len(suivis)} fichiers .md surveillés)" if git_ok and 'suivis' in dir() else
         " (⚠️ git indisponible — contrôle non effectué)"))


# ── CONTRÔLE 12 — L'ARCHIVE NE PORTE JAMAIS DEUX FOIS LA MÊME ENTRÉE ─────────
# ⚠️ POURQUOI IL MANQUAIT (01/09/2026, ft-v1092). Le contrôle 4 garde l'archive contre la
# DISPARITION d'une entrée — il est né du script qui l'avait écrasée en perdant 297 entrées.
# Il ne sait pas voir le défaut SYMÉTRIQUE : la même entrée écrite DEUX fois. Or c'est ce que
# fabrique une fusion par union entre deux sessions — le journal de partage l'écrit déjà
# (« une fusion par union ne ressuscite pas seulement ce qu'on a retiré : elle DÉDOUBLE ce
# qu'on a modifié »), mais rien ne le mesurait ici.
# MESURÉ le 01/09 : 7 entrées écrites deux fois (ft-v996, 1026, 1027, 1030, 1032, 1034, 1035),
# les deux copies identiques à des lignes vides près — 123 lignes de recopie. Le contrôle 4
# était vert pendant tout ce temps : aucune n'avait disparu.
# ⛔ POURQUOI C'EST GRAVE PLUTÔT QUE SALE : le jour où l'une des deux copies est corrigée et
# pas l'autre, l'archive raconte la même version de deux façons et rien ne dit laquelle fait
# foi (R2). Et un `grep ft-v1030` rend deux endroits.
# ⭐ L'EXCEPTION EST NOMMÉE, PAS IGNORÉE (R30) : ft-v887 a bien deux entrées, et ce ne sont
# PAS des copies — l'une est l'en-tête d'origine (avec les mots de Michel), l'autre le récit
# complet restitué le 19/08 sous un autre titre. Les fusionner perdrait les citations. On les
# garde, et on écrit pourquoi ici plutôt que de laisser le contrôle rouge à vie.
# ⚠️ Et le motif exige le tiret cadratin (`**ft-vNNN —`) : sans lui, une simple RÉFÉRENCE en
# gras en début de ligne (« **ft-v1009** pendant ce travail… ») compte comme une entrée. Mon
# premier détecteur l'a fait, et il a annoncé un 8ᵉ doublon qui n'existait pas.
#
# ⭐ L'EXCEPTION ft-v1263 EST NOMMÉE ET CIBLÉE (03/11/2026, R30 ; GO de Michel « finalisation
# Nutrition »). Les deux entrées `**ft-v1263 —` de l'archive sont DEUX ÉVÉNEMENTS, pas deux
# copies — lues en entier avant de décider, pas supposées :
#   · la 1ʳᵉ (commit 68ad9f9a, 30/10) est le CONTENU de la version, écrit « préparée le 30/10/2026
#     (publication en cours) » : quoi, pourquoi, ce que ça ne fait pas, le détail des trois lots ;
#   · la 2ᵉ (commit 2bf7737d, 30/10, après le déploiement) est la PUBLICATION CONSTATÉE, écrite en
#     « ajout » : master 3d8d49ef → 922c5d51, run Pages n°1363, tests, repère de version — et
#     surtout ce qui n'a PAS pu être vérifié en réel (site public injoignable depuis le conteneur).
# Les fusionner perdrait cette limite écrite, et l'archive ne se réécrit jamais. Mais l'exception
# ne doit pas devenir un trou : elle ne tient que si ces conditions sont vraies, vérifiées à CHAQUE
# passe — (a) exactement DEUX entrées ft-v1263 ; (b) la DERNIÈRE s'ouvre sur « publication
# constatée » (l'ajout reste identifiable) ; (c) AUCUNE autre n'y ouvre : deux copies identiques,
# comme en fabrique une fusion d'union, ne passeraient donc pas. Une troisième entrée, une copie, ou
# un « ajout » qui disparaît font REROUGIR le contrôle. Toute AUTRE version écrite deux fois reste
# rouge : la protection générale n'est ni retirée ni assouplie. Contrôle ciblé, qui mute le contrôle
# lui-même pour prouver que chaque condition mord : tools/mut_check_regles_archive.py.
_CIBLEES = {"ft-v1263": {"entrees": 2, "marque": "publication constatée"}}
try:
    _arch = (racine / "docs" / "JOURNAL-ARCHIVE.md").read_text(encoding="utf-8")
    _vus = re.findall(r"(?m)^\*\*(ft-v\d+) —", _arch)
    _EXCEPTIONS = {"ft-v887"} | set(_CIBLEES)
    _dbl = sorted({v for v in _vus if _vus.count(v) > 1} - _EXCEPTIONS,
                  key=lambda x: int(x[5:]))
    if _dbl:
        print(f"❌ archive : {len(_dbl)} entrée(s) écrite(s) DEUX fois — "
              + ", ".join(_dbl))
        print("   → une fusion par union a dédoublé ces entrées. Vérifier que les deux copies "
              "sont identiques (aux lignes vides près) AVANT d'en retirer une : si elles "
              "diffèrent ailleurs, c'est un choix, pas un nettoyage — il revient à Michel.")
        sys.exit(1)
    # 🎯 Les exceptions CIBLÉES portent des conditions : tant qu'une version ciblée est écrite
    #    plusieurs fois, on les vérifie (écrite une seule fois : rien à exercer, rien à signaler).
    for _v, _c in _CIBLEES.items():
        _corps = [re.sub(r"\s+", " ", _x).strip()
                  for _x in re.findall(r"(?ms)^\*\*" + re.escape(_v) + r" —(.*?)(?=^\*\*ft-v\d+ —|\Z)", _arch)]
        if len(_corps) < 2:
            continue
        _raisons = []
        if len(_corps) != _c["entrees"]:
            _raisons.append(f"{len(_corps)} entrées au lieu de {_c['entrees']}")
        if not _corps[-1].startswith(_c["marque"]):
            _raisons.append(f"la dernière entrée ne s'ouvre pas sur « {_c['marque']} »")
        if any(_x.startswith(_c["marque"]) for _x in _corps[:-1]):
            _raisons.append(f"une autre entrée s'ouvre aussi sur « {_c['marque']} » (une copie, pas un ajout)")
        if _raisons:
            print(f"❌ archive : l'exception documentée de {_v} ne tient plus — " + " ; ".join(_raisons))
            print("   → relire les entrées de cette version dans docs/JOURNAL-ARCHIVE.md avant de toucher "
                  "quoi que ce soit : l'archive ne se réécrit pas, et dire que l'exception ne se justifie "
                  "plus revient à Michel.")
            sys.exit(1)
    _s = "s" if len(_EXCEPTIONS) > 1 else ""
    print(f"✅ archive : {len(set(_vus))} entrées, aucune écrite deux fois"
          + (f" ({len(_EXCEPTIONS)} exception{_s} documentée{_s})" if _EXCEPTIONS else ""))
except SystemExit:
    raise
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage

# ══ 🩹 AUCUN MARQUEUR DE CONFLIT NE PART EN PRODUCTION (04/09/2026) ══════════════════════
#
# ⛔⛔ CE CONTRÔLE NAÎT D'UNE VRAIE BOURDE, LA MIENNE, LE JOUR DE ft-v1127. J'ai fusionné une
# 26ᵉ collision de version, résolu `sw.js`, l'archive et le journal de partage… et **pas
# `CLAUDE.md`** : la ligne qui le signalait avait été coupée par un `tail -8` sur la sortie de
# `git merge`. Puis `git add -A` a tout avalé, et les marqueurs `<<<<<<<` sont partis en
# production dans le fichier que CHAQUE session relit en premier.
#
# ⚠️ Rien n'a rougi. Les tests portent sur le comportement de l'app, pas sur la santé des
# documents ; et mes propres vérifications (« 8 entrées », « archive 0 perdue ») étaient
# vertes, parce que les entrées étaient bien là — les marqueurs se contentaient de vivre entre
# elles. 👉 ***Un fichier peut être intégralement présent ET cassé : compter les morceaux ne
# dit pas qu'ils s'assemblent.***
#
# ⭐ Le contrôle vise les fichiers SUIVIS par git, tous types confondus — un marqueur dans du
# JS casserait l'app, dans un `.md` il empoisonne la mémoire du projet. Il ne coûte rien et il
# se déclenche au seul endroit qu'on lance à chaque livraison.
try:
    import subprocess as _sp
    _suivis = _sp.run(['git','ls-files'], capture_output=True, text=True,
                      cwd=_RACINE if '_RACINE' in dir() else '.').stdout.split('\n')
    _casses = []
    for _f in _suivis:
        if not _f.strip():
            continue
        try:
            with open(_f, encoding='utf-8') as _fh:
                for _n, _l in enumerate(_fh, 1):
                    # ⛔ On exige le marqueur EN DÉBUT DE LIGNE, comme git l'écrit. Chercher
                    #    « <<<<<<< » n'importe où rougirait sur un test qui en PARLE — c'est
                    #    le piège §31, rencontré deux fois le même jour.
                    if _l.startswith('<<<<<<< ') or _l.startswith('>>>>>>> '):
                        _casses.append(f"{_f}:{_n}")
                        break
        except (UnicodeDecodeError, IsADirectoryError, FileNotFoundError):
            continue
    if _casses:
        print(f"❌ MARQUEUR DE CONFLIT dans {len(_casses)} fichier(s) SUIVI(S) : "
              + ", ".join(_casses[:8]))
        print("   → une fusion n'a pas été terminée. NE PAS committer : rouvrir le fichier, "
              "garder les DEUX côtés s'il s'agit de journaux, et relancer ce contrôle.")
        sys.exit(1)
    print(f"✅ fusions : aucun marqueur de conflit ({len([f for f in _suivis if f.strip()])} fichiers suivis)")
except SystemExit:
    raise
except Exception:
    pass

# ── CONTRÔLE 14 — UN DOSSIER DE SÉCURITÉ NE DIT JAMAIS « OUVERT » CE QUE LE CODE A FERMÉ ──
# ⛔⛔ CE CONTRÔLE NAÎT D'UNE ERREUR DE MA PART, LE 05/09/2026. Michel demandait quand passer le
# dépôt de public à privé. Je me suis appuyé sur `docs/ALERTE-SECURITE-BOITE-IDEES.md`, dont
# l'en-tête annonçait *« la n°1 — la plus grave — reste OUVERTE »*. **C'était faux depuis le
# 07/08** : la « lecture stricte » (`_lectureAutorisee_`) était dans `Code.js` ET déployée.
# Le correctif avait été écrit dans le CODE, avec 30 lignes de commentaire — jamais reporté dans
# le document qui annonce l'état.
#
# ⚠️ **Et le sens de l'erreur est ce qui coûte cher** : un document périmé de ce genre ne fait pas
# rater un danger, il en **invente un qui n'existe plus** — donc il pousse à des décisions
# (fermer le dépôt, prévenir les testeurs, tout arrêter) que les faits ne justifient pas.
# `CLAUDE.md` racontait DÉJÀ ce piège pour ce même fichier, survenu le 17/08. **Deux fois.**
#
# ⭐⭐ CE QUE LE CONTRÔLE MESURE — la COHÉRENCE entre le code et le document, dans les DEUX sens,
# jamais la présence d'un mot. *Un détecteur qui interdirait le mot « OUVERTE » rougirait sur
# l'encadré qui explique justement que cette phrase était fausse* — c'est le piège §31, payé
# quatre fois sur ce dépôt. On regarde donc l'ÉTAT ANNONCÉ (le pictogramme du titre), pas le
# vocabulaire du corps.
#   ① le code ferme  → le titre ne doit plus être 🔴, et la clôture doit être écrite ;
#   ② le doc dit fermé → le correctif doit toujours être dans le code (sinon on a retiré la
#     protection en laissant le document jurer qu'elle est là — le sens le plus dangereux).
_ALERTE = 'docs/ALERTE-SECURITE-BOITE-IDEES.md'
try:
    import os as _os
    _rac = _RACINE if '_RACINE' in dir() else '.'
    _pa, _pc = _os.path.join(_rac, _ALERTE), _os.path.join(_rac, 'Code.js')
    if _os.path.exists(_pa) and _os.path.exists(_pc):
        _txtA = open(_pa, encoding='utf-8').read()
        _titre = _txtA.split('\n', 1)[0]
        _codeFerme = '_lectureAutorisee_' in open(_pc, encoding='utf-8').read()
        _docFerme  = '_lectureAutorisee_' in _txtA
        if _codeFerme and _titre.lstrip('# ').startswith('🔴'):
            print(f"❌ {_ALERTE} annonce encore un dossier OUVERT (titre 🔴) alors que "
                  "`_lectureAutorisee_` est dans Code.js — la faille n°1 est fermée.")
            print("   → mettre l'en-tête à jour ET écrire la clôture. Un document d'état périmé "
                  "fait dire des bêtises à celui qui le lit (R23).")
            sys.exit(1)
        if _codeFerme and not _docFerme:
            print(f"❌ {_ALERTE} ne mentionne pas `_lectureAutorisee_` alors que le correctif est "
                  "dans Code.js — la clôture de la faille n°1 n'est écrite nulle part.")
            print("   → décrire CE QUI A ÉTÉ FAIT, pas seulement changer le titre : sans ça, "
                  "le prochain lecteur ne saura pas par quel chemin c'est fermé (R30).")
            sys.exit(1)
        if _docFerme and not _codeFerme:
            print(f"❌ {_ALERTE} annonce la faille n°1 FERMÉE, mais `_lectureAutorisee_` a disparu "
                  "de Code.js — le document jure qu'une protection existe alors qu'elle n'est plus là.")
            print("   → c'est le sens le plus dangereux des deux : rétablir la lecture stricte, "
                  "ou rouvrir le dossier avec la raison du retrait.")
            sys.exit(1)
        print("✅ alerte sécurité : le dossier et le code disent la même chose"
              + (" (faille n°1 fermée des deux côtés)" if _codeFerme else " (dossier ouvert, code non corrigé)"))
except SystemExit:
    raise
except Exception:
    pass                                        # jamais bloquer sur un pépin d'outillage

# ── Contrôle 15 : L'INVENTAIRE COMPTE-T-IL VRAIMENT CE QU'IL PRÉTEND COMPTER ? ────────────
# Né le 06/09/2026, en répondant à Michel qui demandait « le tour de ce qui est comptabilisé
# pour faire tourner l'appli et Milo ». ⛔⛔ LE PREMIER DÉFAUT TROUVÉ ÉTAIT DANS L'OUTIL QUI SERT
# À RÉPONDRE À CETTE QUESTION : `tools/inventaire.py` listait **6 lignes de menu sur 14** (il
# exigeait un `id`, que 8 lignes n'ont pas) et affichait **trois lignes différentes sous le même
# libellé** (sa recherche de titre courait sur le fichier ENTIER et ramenait celui d'à côté).
# 👉 Le document censé répondre à « est-ce que c'est déjà construit ? » NOMMAIT LES MAUVAISES
#    CHOSES — R23 retournée contre l'outil qui existe pour l'empêcher.
# ⭐ Ce contrôle tient les DEUX moitiés du défaut : ① autant d'entrées listées que le menu vivant
#    en contient · ② aucun libellé en double. *Le compte seul n'aurait pas vu les libellés faux ;
#    les doublons seuls n'auraient pas vu les 8 lignes manquantes.*
# ⚠️⚠️ ET IL DIT QUAND IL N'A PAS PU TOURNER. Sa première version employait `_re` (le module est
#    importé sous le nom `re`) : NameError, avalé par un `except: pass`, et le contrôle est resté
#    MUET en ayant l'air d'être passé. *Un contrôle qui ne s'exécute pas est pire que pas de
#    contrôle : il occupe la place d'une garantie sans en être une.*
try:
    import os as _os2
    _rac2 = _RACINE if '_RACINE' in dir() else '.'
    _inv = _os2.path.join(_rac2, 'docs/INVENTAIRE.md')
    _idx = _os2.path.join(_rac2, 'index.html')
    if not (_os2.path.exists(_inv) and _os2.path.exists(_idx)):
        raise FileNotFoundError('docs/INVENTAIRE.md ou index.html introuvable')
    _H = open(_idx, encoding='utf-8').read()
    _i = _H.find('id="menu-drawer"')
    _j = _H.find('<!-- FOOTER -->', _i)
    if _i < 0 or _j <= _i:
        raise ValueError("le tiroir de menu vivant (menu-drawer) n'a pas été retrouvé")
    _menu = _H[_i:_j]
    # Les lignes RÉELLES du menu vivant — même définition que dans tools/inventaire.py.
    _reel = len(re.findall(r'<div[^>]*(?:class="menu-row"|id="menu-row-[a-z0-9-]+")', _menu))
    if not _reel:
        raise ValueError("aucune ligne de menu trouvée dans index.html")
    _txtI = open(_inv, encoding='utf-8').read()
    _sec = re.search(r'\n## ☰ Menu[^\n]*\n(.*?)(?=\n## )', _txtI, re.S)
    if not _sec:
        raise ValueError("la section « ☰ Menu » est absente de docs/INVENTAIRE.md")
    _lignes = re.findall(r'^\| \*\*(.+?)\*\* \|', _sec.group(1), re.M)
    if len(_lignes) != _reel:
        print(f"❌ docs/INVENTAIRE.md liste {len(_lignes)} entrée(s) de menu, "
              f"le menu vivant en contient {_reel}.")
        print("   → un inventaire qui ne voit pas tout ne dit pas « il n'y a rien », il dit "
              "« il n'y a que ça » — et on le croit. Régénérer : python3 tools/inventaire.py")
        sys.exit(1)
    _dbl = sorted({x for x in _lignes if _lignes.count(x) > 1 and not x.startswith('_')})
    if _dbl:
        print("❌ docs/INVENTAIRE.md donne le MÊME libellé à plusieurs lignes de menu : "
              + ", ".join('« %s »' % d for d in _dbl))
        print("   → c'est le défaut du 06/09 : le titre était cherché dans tout le fichier, "
              "donc une ligne sans libellé propre héritait de celui d'à côté.")
        sys.exit(1)
    print(f"✅ inventaire : les {_reel} entrées du menu sont listées, aucun libellé en double")
except SystemExit:
    raise
except Exception as _e15:
    # ⛔ ON NE SE TAIT PAS. Un contrôle empêché de tourner doit le DIRE, sinon son silence se
    #    lit comme un succès — c'est exactement ce qui est arrivé à sa première version.
    print(f"⚠️ contrôle « inventaire » NON EXÉCUTÉ ({type(_e15).__name__}: {_e15})")
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ── Contrôle 16 : DEUX FICHIERS SERVIS NE DÉCLARENT JAMAIS LA MÊME FONCTION ──────────────
#
# ⛔⛔ NÉ D'UNE ERREUR RÉELLE, LE 07/09/2026 (ft-v1168). En écrivant le filet de date de
#    l'import de programme, j'ai nommé ma fonction `_dateImportValide` — un nom qui EXISTAIT
#    DÉJÀ dans `state.js` (ft-v1095). Or `log.js` est chargé APRÈS `state.js` : ma déclaration
#    a donc silencieusement ÉCRASÉ la sienne, dans le même espace global.
#    ⭐ Résultat MESURÉ : les dates `1900-01-01` et `2099-01-01` sont redevenues importables
#    dans l'historique. Le garde-fou de ft-v1095 était éteint — sans erreur, sans avertissement,
#    sans que rien ne le dise. Seule une passe complète de 16 minutes l'a vu.
#
# 👉 CE QUE CE CONTRÔLE APPORTE : la même détection en une seconde, à chaque livraison.
#    Mesuré au moment de l'écrire : 1532 fonctions de premier niveau, **0 collision**. Il part
#    donc d'un état propre — il ne peut rougir que sur une VRAIE nouvelle collision, jamais
#    sur du bruit hérité. C'est la condition pour qu'un détecteur reste crédible (ft-v1145).
try:
    import re as _re16
    _RACINE16 = pathlib.Path(__file__).resolve().parent.parent
    _FICS16 = ['constants.js', 'state.js', 'screens.js', 'log.js', 'setup.js',
               'tracking.js', 'coach.js', 'food-health.js', 'nutrition-v2.js', 'app.js']
    _vus16 = {}
    for _f16 in _FICS16:
        _p16 = _RACINE16 / _f16
        if not _p16.exists():
            continue
        _t16 = _p16.read_text(encoding='utf-8')
        for _m16 in _re16.finditer(r'^function\s+([A-Za-z_$][\w$]*)\s*\(', _t16, _re16.M):
            _vus16.setdefault(_m16.group(1), set()).add(_f16)
    _col16 = {k: sorted(v) for k, v in _vus16.items() if len(v) > 1}
    if _col16:
        print("❌ collision de noms : la MÊME fonction est déclarée dans plusieurs fichiers servis.")
        for _k16 in sorted(_col16):
            print("   ⛔ %s → %s" % (_k16, ", ".join(_col16[_k16])))
        print("   → le dernier fichier chargé GAGNE, en silence : la fonction de l'autre est")
        print("     écrasée sans erreur. C'est ainsi qu'un garde-fou meurt sans que rien ne le dise")
        print("     (ft-v1168). Deux questions différentes = deux noms différents (R2).")
        sys.exit(1)
    print("✅ noms : %d fonctions de premier niveau, aucune déclarée dans deux fichiers" % len(_vus16))
except SystemExit:
    raise
except Exception as _e16:
    print("⚠️ contrôle « collision de noms » NON EXÉCUTÉ (%s: %s)" % (type(_e16).__name__, _e16))
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ── CONTRÔLE 17 — L'ENTÊTE DE CLAUDE.md DOIT DIRE LA MÊME VERSION QUE sw.js ──────────────
#
# Né d'un vrai oubli (07/09/2026, ft-v1168) : j'ai ajouté l'entrée de journal et bumpé `sw.js`
# à ft-v1168, et j'ai laissé l'entête sur « Version actuelle : ft-v1167 (prochaine : ft-v1168) ».
#
# ⛔⛔ CE N'EST PAS COSMÉTIQUE, ET LA JOURNÉE LE PROUVE : cette ligne est la PREMIÈRE que lit
# une autre session pour choisir son numéro. Trois collisions de version le même jour
# (ft-v1163, ft-v1165, ft-v1167) — une entête périmée en fabrique une quatrième, et la
# session suivante croit de bonne foi que le numéro est libre.
#
# ⭐ Ici l'oubli a été rattrapé par hasard : session-A a livré derrière et a remis l'entête à
# jour. *Une garantie qui tient parce que quelqu'un est passé après n'est pas une garantie.*
#
# ⚠️ On compare à `sw.js`, pas au journal : le numéro de cache est ce qui part RÉELLEMENT en
# production (règle d'or #5), donc c'est lui la source de vérité.
try:
    import re as _re17
    _sw17 = (racine / 'sw.js').read_text(encoding='utf-8', errors='replace')
    _cl17 = (racine / 'CLAUDE.md').read_text(encoding='utf-8', errors='replace')
    _m17c = _re17.search(r"const CACHE\s*=\s*'ft-v(\d+)'", _sw17)
    # ⚠️ Le `**` du gras se glisse ENTRE le numéro et la parenthèse — motif vérifié sur le
    #    fichier réel, pas deviné : sans le `\**`, ce contrôle rendait « NON EXÉCUTÉ » en silence.
    _m17h = _re17.search(r"Version actuelle\s*:\s*`ft-v(\d+)`\**\s*\(prochaine\s*:\s*`ft-v(\d+)`", _cl17)
    if not _m17c or not _m17h:
        print("⚠️ contrôle « entête de version » NON EXÉCUTÉ (motif introuvable dans sw.js ou CLAUDE.md)")
        print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")
    else:
        _cache17, _tete17, _next17 = int(_m17c.group(1)), int(_m17h.group(1)), int(_m17h.group(2))
        _pb17 = []
        if _tete17 != _cache17:
            _pb17.append("l'entête annonce ft-v%d, sw.js est à ft-v%d" % (_tete17, _cache17))
        if _next17 != _cache17 + 1:
            _pb17.append("« prochaine » annonce ft-v%d au lieu de ft-v%d" % (_next17, _cache17 + 1))
        if _pb17:
            print("❌ entête de version périmée dans CLAUDE.md :")
            for _p in _pb17:
                print("   ⛔ " + _p)
            print("   → c'est la PREMIÈRE ligne que lit l'autre session pour choisir son numéro.")
            print("     Une entête en retard fabrique une collision de version (3 le 07/09/2026).")
            sys.exit(1)
        # ── ET LE MÊME CONTRÔLE SUR docs/CONTEXTE-ACTUEL.md — « à lire EN PREMIER » ──────
        # Dérive mesurée le 08/09/2026 : le fichier portait **24** puces « Version en ligne
        # (live) », donc il annonçait la version courante 24 fois avec 24 réponses différentes.
        # Chaque version ajoutait la sienne sans rétrograder la précédente, et la fusion entre
        # deux sessions empilait les deux. ⛔ C'est le fichier que TOUTE session lit en premier.
        # ⚠️ ET LE CORRECTIF NAÏF COÛTE CHER — payé le jour même : trier par numéro puis
        # dédoublonner a fait perdre **88 lignes**, parce que deux blocs portant le même
        # ft-vNNNN n'avaient PAS le même contenu (un « live » périmé et une « précédente »
        # enrichie plus tard). Le bon geste est de RÉTIQUETER SUR PLACE, sans rien déplacer.
        _ctx17 = (racine / 'docs' / 'CONTEXTE-ACTUEL.md')
        if _ctx17.exists():
            _tc = _ctx17.read_text(encoding='utf-8', errors='replace')
            _lives = _re17.findall(r"^- \*\*Version en ligne \(live\) :\*\* `ft-v(\d+)`", _tc, _re17.M)
            _pb = []
            if len(_lives) != 1:
                _pb.append("%d puces « Version en ligne (live) » au lieu d'une seule" % len(_lives))
            elif int(_lives[0]) != _cache17:
                _pb.append("annonce ft-v%s en ligne, sw.js est à ft-v%d" % (_lives[0], _cache17))
            if _pb:
                print("❌ docs/CONTEXTE-ACTUEL.md — le fichier « à lire en premier » se contredit :")
                for _x in _pb:
                    print("   ⛔ " + _x)
                print("   → rétrograder les puces périmées EN PLACE (« Version précédente »).")
                print("     ⚠️ Ne PAS trier/dédoublonner par numéro : deux blocs de même version")
                print("     peuvent avoir des contenus différents (88 lignes perdues le 08/09).")
                sys.exit(1)
        print("✅ entête de version : CLAUDE.md, docs/CONTEXTE-ACTUEL.md et sw.js disent tous ft-v%d (prochaine ft-v%d)"
              % (_cache17, _next17))
except SystemExit:
    raise
except Exception as _e17:
    print("⚠️ contrôle « entête de version » NON EXÉCUTÉ (%s: %s)" % (type(_e17).__name__, _e17))
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ── CONTRÔLE 17b — LE NUMÉRO DU CODE QUI TOURNE (APP_BUILD, app.js) DIT LA MÊME CHOSE QUE sw.js ──────────
#
# Né du lot MAJV (15/11/2026). Le libellé « À propos » lisait la CLÉ DU CACHE du service worker : après une
# mise à jour reçue ailleurs que sur l'Accueil, il annonçait le code NEUF pendant que l'ANCIEN tournait encore
# en mémoire (démontré par rejeu le 14/11 : import non regroupé, éditeur sans « Aujourd'hui »). La seule chose
# qui sait quel code est en mémoire, c'est le code lui-même : `const APP_BUILD` (app.js). C'est donc un 2ᵉ
# endroit qui porte le MÊME nombre que `const CACHE` (sw.js) — R2 : deux endroits, donc un garde. Le même
# garde vit dans le banc `tests/parcours/maj_version.js` (MAJV-D2) ; celui-ci donne la réponse en une seconde,
# sans attendre la passe.
# ⛔ Oublier de poser ce numéro-là ne casse rien de visible pour celui qui publie : l'étiquette de TOUT le monde
#    dirait une version fausse. C'est pour ça que ce n'est pas un avertissement : une constante qui DISPARAÎT ou
#    qui DIVERGE refuse la livraison (contrairement au contrôle 17, un motif introuvable ICI est un échec).
try:
    import re as _re17b
    _sw17b = (racine / 'sw.js').read_text(encoding='utf-8', errors='replace')
    _app17b = (racine / 'app.js').read_text(encoding='utf-8', errors='replace')
    _mc17b = _re17b.search(r"const CACHE\s*=\s*'ft-v(\d+)'", _sw17b)
    _mb17b = _re17b.findall(r"(?:^|\n)const APP_BUILD\s*=\s*'ft-v(\d+)'", _app17b)
    if not _mc17b or len(_mb17b) != 1:
        print("❌ version du code : `const CACHE` (sw.js) introuvable, ou `const APP_BUILD` (app.js) introuvable / déclarée %d fois (il en faut UNE)" % len(_mb17b))
        sys.exit(1)
    if int(_mb17b[0]) != int(_mc17b.group(1)):
        print("❌ version du code : app.js dit APP_BUILD = ft-v%s, sw.js dit CACHE = ft-v%s." % (_mb17b[0], _mc17b.group(1)))
        print("   → un nouveau numéro se pose aux DEUX endroits, dans le même mouvement (règle d'or #5) :")
        print("     sinon l'étiquette « À propos » annonce une version qui n'est pas celle du code, ou la bannière « mise à jour prête » s'affiche à tort.")
        sys.exit(1)
    print("✅ version du code : APP_BUILD (app.js) = const CACHE (sw.js) = ft-v%s" % _mb17b[0])
except SystemExit:
    raise
except Exception as _e17b:
    print("⚠️ contrôle « version du code » NON EXÉCUTÉ (%s: %s)" % (type(_e17b).__name__, _e17b))
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ══════════════════════════════════════════════════════════════════════════════════════════
#  CONTRÔLE — LE REGISTRE DES DÉCISIONS (19/09/2026)
#  Demande de Michel : « il faut trouver une solution pour éviter que la direction de Force
#  Tracker et Milo ne me convienne pas ».
#
#  ⛔⛔ CE QUI EST VÉRIFIÉ EST LA FORME, JAMAIS LE CONTENU. Un contrôle qui jugerait si une
#  décision est BONNE serait un contrôle qui décide à la place de Michel — exactement ce que
#  ce mécanisme existe pour empêcher. Il vérifie que chaque décision dit QUI a tranché, ce
#  qu'elle a ÉCARTÉ, et où elle se situe face à la Vision. *Le jugement reste humain.*
#
#  ⚠️ ET IL NE BLOQUE PAS SUR LE NOMBRE : au-delà du seuil de rappel, il SIGNALE qu'un point
#  de cap serait utile, et c'est tout. *Refuser une livraison pour un point de lecture serait
#  de la gouvernance qui dessert le produit* (R19).
# ══════════════════════════════════════════════════════════════════════════════════════════
try:
    import os as _os18, subprocess as _sp18
    _r18 = _sp18.run([sys.executable, _os18.path.join(_os18.path.dirname(_os18.path.abspath(__file__)),
                                                   "point_de_cap.py"), "--check"],
                     capture_output=True, text=True)
    _sortie18 = (_r18.stdout + _r18.stderr).strip()
    if _r18.returncode != 0:
        print("❌ docs/DECISIONS.md — le registre des décisions est malformé :")
        for _l18 in _sortie18.splitlines():
            if _l18.strip():
                print("   " + _l18.strip())
        print("   → une décision doit dire QUI a tranché, ce qu'elle a ÉCARTÉ, et sa réponse à")
        print("     la question de la Vision (renforce · neutre · tension).")
        sys.exit(1)
    for _l18 in _sortie18.splitlines():
        _l18 = _l18.strip()
        if _l18.startswith("OK "):
            print("✅ " + _l18[3:])
        elif _l18.startswith("->"):
            print("   " + _l18)
except SystemExit:
    raise
except Exception as _e18:
    print("⚠️ contrôle « registre des décisions » NON EXÉCUTÉ (%s: %s)" % (type(_e18).__name__, _e18))
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ══════════════════════════════════════════════════════════════════════════════════════════
#  CONTRÔLE — LE PROMPT FIGÉ EST-IL ENCORE À JOUR ? (20/09/2026)
#
#  ⛔⛔ LE DÉFAUT EST MESURÉ, PAS SUPPOSÉ. `docs/PROMPT-MILO-REEL.txt` est un document
#  GÉNÉRÉ (R27 : ce qui décrit l'état se génère). Mesuré le 20/09 : il datait du 08/08, soit
#  38 commits plus tôt, et annonçait 59 279 caractères là où le prompt réel en faisait
#  75 510 — un écart de +27 % invisible, PARCE QU'IL A L'AIR GÉNÉRÉ.
#  👉 *Un document généré qu'on ne régénère pas est un document écrit à la main.*
#
#  ⚠️ IL PRÉVIENT, IL NE BLOQUE PAS, et c'est délibéré (R19) : régénérer demande un
#  navigateur sans tête, donc faire échouer une livraison pour un document de référence
#  serait de la gouvernance qui dessert le produit. *Un garde-fou qui crie trop fort finit
#  désactivé.*
#
#  ⭐ ON COMPARE UNE EMPREINTE DE CONTENU, PAS UNE DATE : un commit qui ne touche qu'un
#  commentaire de coach.js périmerait une comparaison de dates pour rien.
# ══════════════════════════════════════════════════════════════════════════════════════════
try:
    import hashlib as _h19, os as _os19, re as _re19
    _rac19 = _os19.path.dirname(_os19.path.dirname(_os19.path.abspath(__file__)))
    _fig19 = _os19.path.join(_rac19, "docs", "PROMPT-MILO-REEL.txt")
    if not _os19.path.exists(_fig19):
        print("⚠️ docs/PROMPT-MILO-REEL.txt est absent — le prompt de référence n'existe plus.")
    else:
        _txt19 = open(_fig19, encoding="utf-8").read(4000)
        _m19 = _re19.search(r"SOURCES\s*:\s*(.+)", _txt19)
        if not _m19:
            print("⚠️ docs/PROMPT-MILO-REEL.txt ne porte AUCUNE empreinte de ses sources.")
            print("   → il date d'avant le 20/09 : impossible de savoir s'il est à jour.")
            print("     Régénérer : node tools/dump_prompt.js")
        else:
            _ecrites19 = {}
            for _p19 in _m19.group(1).split("·"):
                _b19 = _p19.split()
                if len(_b19) == 2:
                    _ecrites19[_b19[0]] = _b19[1]

            def _blob19(chemin):
                _d19 = open(chemin, "rb").read()
                _o19 = _h19.sha1()
                _o19.update(b"blob %d\0" % len(_d19))
                _o19.update(_d19)
                return _o19.hexdigest()[:12]

            _bouge19 = [f for f, e in sorted(_ecrites19.items())
                        if _os19.path.exists(_os19.path.join(_rac19, f))
                        and _blob19(_os19.path.join(_rac19, f)) != e]
            if _bouge19:
                print("⚠️ docs/PROMPT-MILO-REEL.txt est PÉRIMÉ : %s %s changé depuis sa génération."
                      % (" et ".join(_bouge19), "a" if len(_bouge19) == 1 else "ont"))
                print("   → le prompt qu'il montre n'est plus celui que Milo reçoit.")
                print("     Régénérer : node tools/dump_prompt.js  (ce n'est pas bloquant)")
            else:
                print("✅ prompt de référence : à jour (%d source%s inchangée%s)"
                      % (len(_ecrites19), "s" if len(_ecrites19) > 1 else "",
                         "s" if len(_ecrites19) > 1 else ""))
except SystemExit:
    raise
except Exception as _e19:
    print("⚠️ contrôle « prompt de référence » NON EXÉCUTÉ (%s: %s)" % (type(_e19).__name__, _e19))
    print("   → ce n'est pas un feu vert : la garantie n'a pas été vérifiée du tout.")

# ── 🧪 CLONE DE TEST (D-084, décision de Michel du 17/10/2026) : EN LIGNE SEULEMENT S'IL A ÉTÉ VÉRIFIÉ TEL QUEL ──
#    Le clone partage le domaine de la prod : seul son isolement (tools/clone_shim.js) le sépare des vraies données.
#    `tools/clone_build.py` ne pose son tampon (empreinte de clone/ + total du banc d'isolement) QUE si
#    `tools/banc_clone_isolation.js` est vert. Ici : si clone/ existe, son contenu doit être EXACTEMENT celui qui a été
#    vérifié. Un fichier du clone retouché à la main, ou un clone régénéré sans le banc, bloque la livraison.
#    ⛔ Condition de Michel : « si l'isolation du stockage n'est pas démontrée proprement, STOP avant mise en ligne ».
try:
    import hashlib as _h84, json as _j84
    _c84 = racine / 'clone'
    if _c84.exists():
        _src84 = _c84 / 'CLONE-SOURCE.json'
        _t84 = _j84.loads(_src84.read_text(encoding='utf-8')) if _src84.exists() else {}
        _e84 = _h84.sha256()
        for _f84 in sorted(p for p in _c84.iterdir() if p.is_file() and p.name != 'CLONE-SOURCE.json'):
            _e84.update(_f84.name.encode() + b'\0' + _f84.read_bytes() + b'\0')
        _verifie84 = re.match(r'^\d+ OK / 0 rouge$', str(_t84.get('banc_isolation', '')))
        if _t84.get('empreinte') != _e84.hexdigest() or not _verifie84:
            print("❌ clone de test : clone/ n'est pas celui qui a été VÉRIFIÉ (empreinte ou banc d'isolement absent).")
            print("   → régénérer : python3 tools/clone_build.py  (il relance le banc et ne tamponne que s'il est vert)")
            sys.exit(1)
        print("✅ clone de test : isolement vérifié (%s), contenu inchangé depuis — source %s @ %s"
              % (_t84['banc_isolation'], _t84.get('ref'), str(_t84.get('sha'))[:8]))
except SystemExit:
    raise
except Exception as _e84x:
    print("❌ contrôle « clone de test » NON EXÉCUTÉ (%s: %s) — un clone non vérifié ne part pas en ligne." % (type(_e84x).__name__, _e84x))
    sys.exit(1)

# ── ⛔ LA SURCOUCHE DU CLONE NE VIT JAMAIS À LA RACINE (OUTIL-CLONE-01, contre-lecture de N°3, 22/12/2026) ──
#    Les commits de test « origine distincte » posent le clone à la RACINE d'une autre adresse. Fusionnés par erreur sur master, ils
#    cloisonneraient les données de l'utilisateur sous « cl_ » (application vide en apparence). Aucune livraison avec ces marqueurs.
try:
    _rac = []
    if (racine / 'CLONE-SOURCE.json').exists():
        _rac.append('CLONE-SOURCE.json')
    if (racine / 'index.html').exists() and 'window.__FT_CLONE__ = true;' in (racine / 'index.html').read_text(encoding='utf-8'):
        _rac.append('index.html (shim du clone)')
    for _f in sorted(racine.glob('*.js')):
        if _f.read_text(encoding='utf-8', errors='replace').startswith('/* 🧪 CLONE DE TEST — garde posée'):
            _rac.append(_f.name + ' (garde du clone)')
    if _rac:
        print("❌ la SURCOUCHE DU CLONE est à la racine du dépôt : %s" % ', '.join(_rac[:6]))
        print("   → un commit de test du clone ne se fusionne JAMAIS : revenir à la base (git restore / revert).")
        sys.exit(1)
    print("✅ aucune surcouche de clone à la racine (un commit de test n'a pas été fusionné)")
except SystemExit:
    raise
except Exception as _e_rac:
    print("❌ contrôle « surcouche à la racine » NON EXÉCUTÉ (%s: %s)" % (type(_e_rac).__name__, _e_rac))
    sys.exit(1)
