#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""RETOURS-TESTEURS.md est PUBLIC : le retour entre, la personne reste dehors (SECU-15 / NX-13, D-149, D-192).

  python3 tools/check_retours.py             contrôle le fichier (code 1 s'il trouve quelque chose)
  python3 tools/check_retours.py --eprouver  casse une copie en mémoire, faute par faute : chacune doit rougir

⚠️ Il ne reconnaît PAS un prénom dans une phrase (et n'en contient aucun : il est public lui aussi). La relecture et le
contrôle privé de N°1 avant tout envoi restent obligatoires. Il montre le numéro de ligne, jamais le texte trouvé.
"""
import os
import re
import sys

FICHIER = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'RETOURS-TESTEURS.md')
REGLE = '## 🔒 RÈGLE'
TITRE = re.compile(r'^## \S+ (?:(?:\d\d/\d\d/\d{4}|Depuis le début|Date non notée) — (?:Testeur [A-Z]|Fondateur|Plusieurs testeurs)|Sans étiquette) — \S')
SANS = re.compile(r'^## \S+ Sans étiquette — ')
# Permis SEULEMENT dans une section « Sans étiquette », qui n'a, elle, ni lettre, ni date, ni version (recoupement possible).
SENSIBLE = re.compile(r"(?i)\bdouleurs?\b|cétogène|phase du cycle|profil \W*santé|\brégime\b|\bmétier\b|pesées\b|perte de gras|décroche|peine à s'en servir")
RELIE = re.compile(r'(?i)ft-v\d|\b\d\d/\d\d\b|\btesteur [A-Z]\b|\bfondateur\b')
INTERDITS = (
    ('adresse', r'[\w.+-]+@[\w-]+\.\w+'),
    ('téléphone', r'(?<!\d)(?:\+33|0)[ .]?[1-9](?:[ .]?\d\d){4}(?!\d)'),
    ('âge', r'\b\d\d ans\b'),
    ('taille ou poids de la personne', r'\b1[ ,.]?m[ ]?\d\d\b|\b1\d\d cm\b|\b(?:pèse|mesure) \d|\bIMC\b'),
    ('santé', r'(?i)\b(?:arthrose|hernie|tendinite|traumatisme|diab[èe]te|hypertension|asthme|cancer|dépression|grossesse|enceinte|opération|opérée?s?|m[ée]dicaments?|ordonnance)\b'),
    ('famille ou métier', r'(?i)\b(?:sa|son|la|le) (?:fille|fils|femme|mari|père|mère|frère|sœur|employeur)\b|\btravaille (?:chez|à la)\b'),
)


def fautes(texte):
    if REGLE not in texte:
        return [(0, 'la règle en tête du fichier a disparu')]
    # La règle elle-même nomme ce qu'elle interdit : on contrôle ce qui la suit.
    lignes, debut, r = texte.split('\n'), texte[:texte.index(REGLE)].count('\n') + 1, []
    dehors = [i for i, l in enumerate(lignes) if i < debut - 1 or i >= next((k for k in range(debut, len(lignes)) if lignes[k].strip() == '---'), len(lignes))]
    sans = False
    for i in dehors:
        if lignes[i].startswith('## '):
            sans = bool(SANS.match(lignes[i]))
        if sans and RELIE.search(lignes[i]):
            r.append((i + 1, 'section « Sans étiquette » : ni lettre, ni date, ni version'))
        if not sans and SENSIBLE.search(lignes[i]):
            r.append((i + 1, 'santé, mode de vie ou assiduité : à mettre dans une section « Sans étiquette »'))
        r += [(i + 1, nom) for nom, motif in INTERDITS if re.search(motif, lignes[i])]
        if lignes[i].startswith('## ') and not TITRE.match(lignes[i]):
            r.append((i + 1, 'titre hors modèle : date — Testeur X / Fondateur / Plusieurs testeurs — sujet, ou Sans étiquette — sujet'))
    return r


def main():
    with open(FICHIER, encoding='utf-8') as f:
        texte = f.read()
    r = fautes(texte)
    for n, quoi in r:
        print('❌ RETOURS-TESTEURS.md:%d — %s' % (n, quoi))
    if r:
        return 1
    if '--eprouver' not in sys.argv:
        print('✅ RETOURS-TESTEURS.md : rien trouvé (relecture humaine toujours nécessaire)')
        return 0
    base = texte.rstrip('\n') + '\n\n## 🧪 01/01/2026 — Testeur Z — Essai\n'
    essais = {
        'adresse': base + 'écrit par quelquun@example.test\n',
        'téléphone': base + 'au 06 00 00 00 00\n',
        'âge': base + 'il a 34 ans\n',
        'taille': base + 'il fait 179 cm\n',
        'poids': base + 'il pèse 80 kg\n',
        'santé': base + 'gêné par une tendinite\n',
        'famille': base + 'dit par sa fille\n',
        'titre avec un prénom': base + '## 🧔 Prénom, 01/01/2026 — un sujet\n',
        'titre sans date': base + '## 💡 Testeur B — un sujet\n',
        'douleur sous une lettre': base + 'veut noter ses douleurs\n',
        'assiduité sous une lettre': base + "il peine à s'en servir\n",
        'version sans étiquette': base + '## 🧩 Sans étiquette — Essai\nfait en ft-v1\n',
        'date sans étiquette': base + '## 🧩 Sans étiquette — Essai\nle 01/01\n',
        'lettre sans étiquette': base + '## 🧩 Sans étiquette — Essai\ndit par Testeur B\n',
        'règle retirée': texte.replace(REGLE, '## Règle'),
        'faute AVANT la règle': 'joindre quelquun@example.test\n' + texte,
    }
    rates = [n for n, t in essais.items() if not fautes(t)]
    faux = [t for t in ('62,5 kg au lieu de 625 kg', 'saut de 22 % entre 70 et 90 kg', 'ft-v1057, 1RM 77,6 kg', '100 g de café moulu', '## 🧩 Sans étiquette — Essai\ndes douleurs plus précises, 4 pesées') if fautes(base + t + '\n')]
    print('ÉPREUVE : %d/%d fautes attrapées, %d fausse alerte%s' % (len(essais) - len(rates), len(essais), len(faux), ''.join('\n  !! ' + x for x in rates + faux)))
    return 1 if rates or faux else 0


if __name__ == '__main__':
    sys.exit(main())
