#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — B-F1PDFJS (SECU-01 / F1) : les temoins savent-ils ROUGIR ? (R17, R35 : « un test qui ne peut pas rougir rassure sans rien mesurer »)

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Le controle fait trois choses, dans cet ordre :
  ① ROUGE AVANT — si l'arbre n'a PAS le correctif, le banc `tools/banc_pdf_securite.js` doit rougir EXACTEMENT sur l'ensemble attendu
     (P1, P5, E1a, E2a-e) : le defaut est bien detecte, et rien d'autre ne casse ;
  ② VERT APRES  — le correctif est applique DANS LA COPIE (il est ecrit ici, mot pour mot, comme dans le patch) : 0 rouge ;
  ③ MUTATIONS   — chaque mutation, posee sur l'arbre corrige, doit faire rougir AU MOINS les temoins attendus (et aucun plantage de page) ;
     les mutations « equivalentes » (un commentaire, l'ordre des cles, une option inoffensive de plus) doivent laisser le banc VERT.
Si l'arbre contient deja le correctif, ① est saute. Le depot n'est jamais modifie : `log.js` du depot reste tel quel.
Usage : python3 tools/mut_pdf_securite.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M07 : une mutation)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_pdf_securite.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LO, CJ, TJ, CL = 'log.js', 'coach.js', 'tracking.js', 'clone/log.js'
TS = 'tests/parcours/pdf_securite.js'   # le module de témoins lui-même : une mutation peut viser l'INSTRUMENT (E3)
FICHIERS = (LO, CJ, TJ, CL, TS)

# ── LE CORRECTIF, mot pour mot (il se pose dans la copie ; la meme ecriture est celle du patch) ──
AVANT = "      const opts={ data:new Uint8Array(buf.slice(0)) };\n"
LIGNE = "      const opts={ data:new Uint8Array(buf.slice(0)), isEvalSupported:false };\n"
APRES = ("      // 🔒 SECU-01 : `isEvalSupported:false` vit DANS le littéral, donc à CHAQUE essai (mot de passe compris) — ne pas le\n"
         "      // déplacer sous une condition. Témoin : tests/parcours/pdf_securite.js (B-F1PDFJS) ; dossier de la correction : privé (D-192).\n" + LIGNE)
CORRECTIF = [(LO, AVANT, APRES), (CL, AVANT, APRES)]

E2 = ['B-F1PDFJS-E2' + c for c in 'abcde']
ROUGE_AVANT = {'B-F1PDFJS-P1', 'B-F1PDFJS-P5', 'B-F1PDFJS-E1a'} | set(E2)

def m(nom, remplacements, attendus, genre='GARDE'):
    return (nom, remplacements, set(attendus), genre)

P1, P2, P3, P4, P5 = ['B-F1PDFJS-P%d' % i for i in range(1, 6)]
E1A, E1B = 'B-F1PDFJS-E1a', 'B-F1PDFJS-E1b'
SANS_FLAG = "      const opts={ data:new Uint8Array(buf.slice(0)) };\n"
MUT = [
    m("M01 le drapeau est RETIRÉ de l'objet d'options (retour à l'ouverture non durcie)",[(LO, LIGNE, SANS_FLAG)], [P1, E1A] + E2),
    m("M02 le drapeau vaut `true` (l'option est posée à l'envers)", [(LO, LIGNE, LIGNE.replace('isEvalSupported:false', 'isEvalSupported:true'))], [P1, E1A] + E2),
    m("M03 le drapeau n'est posé qu'au PREMIER essai (un nouvel essai avec mot de passe repart sans)",
      [(LO, LIGNE, SANS_FLAG.rstrip('\n') + " if(essai===0)opts.isEvalSupported=false;\n")], [P1, E1A]),
    m("M04 le drapeau n'est posé qu'aux ESSAIS SUIVANTS (le premier essai, celui de tous les PDF non protégés, repart sans)",
      [(LO, LIGNE, SANS_FLAG.rstrip('\n') + " if(essai>0)opts.isEvalSupported=false;\n")], [P1, E1A] + E2),
    m("M05 faute de frappe sur la clé (`isEvalSupport`) : l'option n'existe pas pour pdf.js", [(LO, LIGNE, LIGNE.replace('isEvalSupported', 'isEvalSupport'))], [P1, E1A] + E2),
    m("M06 le drapeau est la CHAÎNE « false » (vrai pour un test mou, faux pour pdf.js)", [(LO, LIGNE, LIGNE.replace('isEvalSupported:false', "isEvalSupported:'false'"))], [P1, E1A] + E2),
    m("M07 le drapeau est passé en 2ᵉ argument de `getDocument` (ignoré par la bibliothèque)",
      [(LO, LIGNE, SANS_FLAG), (LO, "      return await pdfjsLib.getDocument(opts).promise;\n", "      return await pdfjsLib.getDocument(opts,{isEvalSupported:false}).promise;\n")], [P1, E1A] + E2),
    m("M08 `_pdfToText` contourne la porte : sa propre ouverture, sans l'option (le chemin du Mode Test)",
      [(LO, "  const pdf=await _pdfOuvrir(f);   // même porte d'entrée que _pdfToImages (R2)\n",
            "  await _loadPDFJS(); const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;\n")], [P2, P3, E2[4]]),
    m("M09 une SECONDE porte dans un autre fichier (coach.js), pourtant bien durcie : l'invariant « une seule porte » casse quand même",
      [(CJ, "    const r=await _pdfToText(f);\n",
            "    await _loadPDFJS(); await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer()), isEvalSupported:false}).promise;\n    const r=await _pdfToText(f);\n")], [P2, P3]),
    m("M10 le mot de passe n'est plus transmis à pdf.js (régression d'un PDF protégé, hors durcissement)", [(LO, "      if(mdp!==undefined) opts.password=mdp;\n", "")], [E1B]),
    m("M11 le tampon est réutilisé au lieu d'une COPIE fraîche à chaque essai (régression d'un 2ᵉ essai)", [(LO, LIGNE, LIGNE.replace('buf.slice(0)', 'buf'))], [E1B]),
    m("M12 `_pdfToImages` contourne la porte : sa propre ouverture, sans l'option (quatre chemins d'import sur cinq)",
      [(LO, "  const pdf=await _pdfOuvrir(f);\n  const MAX_PAGES=8,MAX_DIM=1200;\n",
            "  await _loadPDFJS(); const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;\n  const MAX_PAGES=8,MAX_DIM=1200;\n")], [P2, P3] + E2[:4]),
    m("M13 le bilan sanguin ne lit plus les PDF par la porte (un chemin disparaît de la liste)",
      [(TJ, "      const imgs=await _pdfToImages(f); pages=imgs.map(p=>p.data);\n", "      pages=[await _bloodResizeImg(f)];\n")], [P4, E2[3]]),
    m("M14 un SIXIÈME chemin de lecture apparaît sans témoin : la liste fermée des chemins le refuse",
      [(TJ, "async function onBloodFile(input){\n", "async function _sixiemeChemin(f){ return await _pdfToImages(f); }\nasync function onBloodFile(input){\n")], [P4]),
    # ⚖️ 03/12/2026 : le clone est celui d'E23 (source `e67c84bc`, AVANT F1) et P5 l'accepte par une exception DATÉE qui s'éteint seule. M15 vise donc l'EXTINCTION de l'exception :
    #    le clone est « régénéré » (source changée) sans être durci → P5 DOIT rougir. ⚠️ Quand le clone sera régénéré depuis une source durcie et l'exception retirée de P5,
    #    RESTAURER l'ancien M15 : `[(CL, LIGNE, SANS_FLAG)]` (copie durcie remise à l'ouverture non durcie).
    m("M15 le clone est régénéré (source changée) SANS être durci : l'exception datée d'E23 ne s'applique plus, P5 redevient exigeant",
      [('clone/CLONE-SOURCE.json', '"sha": "e67c84bcf707c6b6f442200ce9c9aa4858f3ddb1"', '"sha": "0000000000000000000000000000000000000000"')], [P5]),
    m("M16 le correctif n'est écrit QUE dans un commentaire (le code ne change pas)",
      [(LO, LIGNE, SANS_FLAG.rstrip('\n') + "   // isEvalSupported:false\n")], [P1, E1A] + E2),
    m("M17 le drapeau est posé sur un AUTRE objet que celui passé à `getDocument`",
      [(LO, LIGNE, SANS_FLAG.rstrip('\n') + " const _durci={ isEvalSupported:false };\n")], [P1, E1A] + E2),
    m("M18 une erreur qui n'est PAS un mot de passe (fichier abîmé) redemande quand même un mot de passe (le garde étroit est retiré)", [(LO, "      if(!estMdp) throw e;\n", "")], ['B-F1PDFJS-E1c']),
    m("M19 le plafond des essais disparaît (3 → 9) : un mot de passe qu'on ne retrouve pas piège de nouveau la personne", [(LO, "const _PDF_ESSAIS_MAX = 3;", "const _PDF_ESSAIS_MAX = 9;")], ['B-F1PDFJS-E1c']),
    m("M20 L'INSTRUMENT est aveuglé : l'espion lit une option absente comme `false` (E1a et E2 ne pourraient plus jamais rougir — E3 doit le voir)", [(TS, "flag: opts.isEvalSupported,", "flag: (opts.isEvalSupported === true),")], ['B-F1PDFJS-E3']),
    m("M21 le chargeur ignore la bibliothèque déjà présente et va la chercher sur le réseau (les témoins ne seraient plus hermétiques)", [(LO, "    if(window.pdfjsLib){res();return;}\n", "")], ['B-F1PDFJS-E4']),
    # ── équivalentes : le banc doit rester VERT (un banc qui rougit pour un commentaire protège une implémentation) ──
    m("Q01 ÉQUIVALENTE — le commentaire de la correction est reformulé", [(LO, "// 🔒 SECU-01 : ", "// 🔒 SECU-01 (durcissement de l'ouverture) : ")], [], 'OK'),
    m("Q02 ÉQUIVALENTE — l'ordre des clés de l'objet d'options change", [(LO, LIGNE, "      const opts={ isEvalSupported:false, data:new Uint8Array(buf.slice(0)) };\n")], [], 'OK'),
    m("Q03 ÉQUIVALENTE — une option inoffensive de plus est ajoutée à côté", [(LO, LIGNE, LIGNE.replace(' };', ', useSystemFonts:true };'))], [], 'OK'),
]

BANC = os.path.join('tools', 'banc_pdf_securite.js')


def banc(arbre):
    r = subprocess.run(['node', BANC], cwd=arbre, capture_output=True, text=True, timeout=900, env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    lignes = [l.strip() for l in out.split('\n') if l.startswith('❌ ROUGE') or 'PLANTAGE' in l]   # le PRÉFIXE, pas le mot : un libellé peut contenir « ROUGE »
    ids = set(re.findall(r'B-F1PDFJS-[A-Za-z0-9]+', ' '.join(l.split('>>')[0] for l in lignes if l.startswith('❌ ROUGE'))))
    plantage = [l for l in lignes if 'PLANTAGE' in l] or ([] if r.returncode in (0, 1) else ['code %d' % r.returncode])
    ok = re.search(r'(\d+) OK / (\d+) rouge', out)
    return ids, plantage, (ok.group(0) if ok else '?'), lignes


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_f1pdf_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'docs', 'exercises', 'anatomy', 'muscles'))
    for d in ('exercises', 'anatomy', 'muscles'):
        if os.path.isdir(os.path.join(SRC, d)) and not os.path.exists(os.path.join(a, d)):
            os.symlink(os.path.join(SRC, d), os.path.join(a, d))
    return tmp, a


def appliquer(arbre, remplacements):
    """Pose les remplacements (ancre EXACTEMENT une fois par fichier). Rend la liste des ancres invalides."""
    srcs, invalide = {}, []
    for f, av, ap in remplacements:
        if f not in srcs:
            srcs[f] = open(os.path.join(arbre, f), encoding='utf-8').read()
        n = srcs[f].count(av)
        if n != 1:
            invalide.append('%s:%s (x%d)' % (f, av[:60].replace('\n', '\\n'), n))
        else:
            srcs[f] = srcs[f].replace(av, ap, 1)
    if not invalide:
        for f, s in srcs.items():
            open(os.path.join(arbre, f), 'w', encoding='utf-8').write(s)
    return invalide


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    seul = os.environ.get('MUT_SEUL')
    deja = bool(re.search(r'const opts=\{[^}]*isEvalSupported\s*:\s*false', open(os.path.join(SRC, LO), encoding='utf-8').read()))
    conformes = total = 0
    if not deja:
        tmp0, a0 = cloner()
        ids, plantage, bilan, _ = banc(a0)
        shutil.rmtree(tmp0, ignore_errors=True)
        exact = (ids == ROUGE_AVANT and not plantage)
        print('  ① ROUGE AVANT (arbre SANS le correctif) : %s — rouges : %s' % (bilan, ', '.join(sorted(i.replace('B-F1PDFJS-', '') for i in ids)) or 'aucun'))
        print('     attendu : %s → %s' % (', '.join(sorted(i.replace('B-F1PDFJS-', '') for i in ROUGE_AVANT)), 'CONFORME' if exact else '!! DIFFÉRENT (plantage : %s)' % plantage))
        total += 1; conformes += exact
    else:
        print('  ① saute : le correctif est déjà dans l\'arbre')
    tmp1, a1 = cloner()
    inv = appliquer(a1, CORRECTIF) if not deja else []
    if inv:
        print('  !! CORRECTIF INVALIDE (ancre absente ou multiple) :', inv); return 1
    ids, plantage, bilan, lignes = banc(a1)
    shutil.rmtree(tmp1, ignore_errors=True)
    if ids or plantage:
        print('  !! ARBRE CORRIGÉ DÉJÀ ROUGE — contrôle refusé :', sorted(ids), plantage, lignes[:3]); return 1
    print('  ② VERT APRÈS (arbre corrigé) : 0 rouge (%s) — point de départ valide\n' % bilan)
    total += 1; conformes += 1
    for nom, remplacements, attendus, genre in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        if seul and not nom.startswith(seul):
            continue
        total += 1
        tmp, arbre = cloner()
        inv = ([] if deja else appliquer(arbre, CORRECTIF)) or appliquer(arbre, remplacements)
        if inv:
            print('  INVALIDE  %s (ancre absente ou multiple : %s)' % (nom, inv)); shutil.rmtree(tmp, ignore_errors=True); continue
        ids, plantage, bilan, lignes = banc(arbre)
        court = lambda s: ', '.join(sorted(i.replace('B-F1PDFJS-', '') for i in s)) or '—'
        if genre == 'GARDE':
            ok = attendus <= ids and not plantage and ('B-F1PDFJS-E4' not in ids or 'B-F1PDFJS-E4' in attendus)
            detail = 'rouges : %s%s' % (court(ids), '' if attendus <= ids else '   !! manquent : ' + court(attendus - ids))
        else:
            ok = not ids and not plantage
            detail = 'rouges : %s' % court(ids)
        conformes += ok
        print('  %s  %-118s %-6s %s' % ('OK ' if ok else '!! ', nom, genre, detail))
        if os.environ.get('MUT_DETAIL'):
            for l in lignes:
                print('        ' + l[:200])
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
