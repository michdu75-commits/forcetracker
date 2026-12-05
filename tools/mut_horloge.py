#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — L'HORLOGE VIRTUELLE DES PASSES (D-196 a D-199, 30/11/2026) : le banc et les temoins D031S-VIII savent-ils ROUGIR ?

[!!] CHAQUE MUTATION EST APPLIQUEE A UN ARBRE COPIE (les quelques fichiers du banc), JAMAIS AU DEPOT (BUGS.md §60). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord.
Quatre familles de mutations :
  MH  le MODULE tests/_horloge.js : Date.now enumerable (Playwright cesse d'avancer), Intl sans argument, sous-classe de Date, contextes vm non cales, double decalage,
      decalage calcule en heure d'hiver, Node non cale, horloge FIGEE, horloge ACCELEREE x10, pages non calees, regimes horaires, ligne de commande ;
  MG  l'ACCROCHAGE dans le garde reseau (le point de passage unique des contextes Playwright) ;
  MW  les TEMOINS eux-memes (tests/parcours/garde_reseau.js, D031S-VIII) : un temoin affaibli doit etre vu par un scenario NEGATIF du banc ;
  MX  les INTRUSIONS que le cliquet statique ⑦ doit refuser : comparer l'heure a la date d'un fichier, Worker, Temporal, runInNewContext, et le verrou du faux serveur remis a Date.now() ;
  MD  la preuve de FOND du verrou : le banc de concurrence F2 redevient ROUGE sous un decalage positif quand le verrou relit Date.now().
Un mutant est TUE quand AU MOINS UN des signes ATTENDUS apparait parmi les rouges du banc : un identifiant de scenario (A1, C2…) ou un temoin (① a ⑧) cite dans le detail d'un rouge —
pas « n'importe lequel » : un rouge ailleurs ne prouve pas que la garantie visee est protegee. Un banc qui PLANTE ne prouve rien. Une ancre qui n'apparait pas exactement une fois rend
le mutant INVALIDE. Deux mutants (ME) sont VOLONTAIREMENT sans effet : un commentaire et une ecriture equivalente — ils doivent rester VERTS (le banc ne mesure pas du texte).
Usage : python3 tools/mut_horloge.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges)
"""
import json, os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H, G, W, N = 'tests/_horloge.js', 'tests/_garde_reseau.js', 'tests/parcours/garde_reseau.js', 'tools/nut_serveur_proc.js'
COPIES = (H, G, 'tests/_playwright.js', 'tests/_plantages.js', 'tests/identites_fictives.js', W, 'tools/banc_horloge.js', N, 'package.json')
COPIES_F2 = (H, G, 'Code.js', 'tests/parcours/nut_secu_p1.js', 'tests/parcours/f2_seances_union.js', 'tools/banc_f2_seances_union.js', N, 'tools/aide_restauration_v4.js')

NOW_LIGNE = "G.Object.defineProperty(D, 'now', { value: () => N.now() + off, enumerable: false, writable: true, configurable: true });"
NOW_DEBUT = "G.Object.defineProperty(D, 'now', { value: () => N.now() + off,"
VERROU = "maintenantReel() - fs.statSync(verrouDir).mtimeMs"

# (nom, fichier, ancre, remplacement, signes ATTENDUS, 'GARDE' | 'OK', 'rapide' | 'complet')
MUT = [
    ("MH01 Date.now rendu ENUMERABLE : Playwright le recopie sur son Date et `install` + `fastForward` n'avancent plus (le masquage que l'horloge ne doit JAMAIS faire)", H, NOW_LIGNE, "D.now = () => N.now() + off;", ['⑤'], 'GARDE', 'rapide'),
    ("MH02 `Intl.format()` sans argument non recale : il lit l'heure REELLE", H, "return (d) => f(d === undefined ? D.now() : d); } });", "return (d) => f(d); } });", ['⑥'], 'GARDE', 'rapide'),
    ("MH03 `Date` appele en constructeur : un `class extends Date` perd son prototype", H, "return G.Reflect.construct(N, a.length ? a : [N.now() + off], new.target);", "return new N(...(a.length ? a : [N.now() + off]));", ['⑥'], 'GARDE', 'rapide'),
    ("MH04 les contextes `vm` (le backend simule) ne sont plus cales : il date en heure REELLE", H, "vm.createContext = function (o, opt) { const c = cc.call(this, o, opt); vm.runInContext(SOURCE(ETAT.decalage), c); return c; };", "/* mutant : contextes vm non cales */", ['④'], 'GARDE', 'rapide'),
    ("MH05 plus de marque anti-double decalage : un `vm` qui recoit le Date de l'hote est decale DEUX fois", H, "if (G.Date[SYM]) return;", "/* mutant : plus de marque */", ['⑥'], 'GARDE', 'rapide'),
    ("MH06 le decalage est calcule avec l'ecart d'HIVER fixe (1 h) : faux en heure d'ete, a toute heure", H, "const ecartParis = (ms) => { const p = partiesParis(ms); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };", "const ecartParis = (ms) => 3600000;", ['A1', 'A2'], 'GARDE', 'rapide'),
    ("MH07 Node n'est plus cale (seules les pages le sont) : fixtures et pages ne voient plus la meme heure", H, "  calage(globalThis, ETAT.decalage);", "  /* mutant : Node non cale */", ['①'], 'GARDE', 'rapide'),
    ("MH08 l'horloge est FIGEE a son premier instant (au lieu de decaler) : un chronometre ne compterait plus", H, NOW_DEBUT, "G.Object.defineProperty(D, 'now', { value: (() => { const T0 = N.now() + off; return () => T0; })(),", ['③'], 'GARDE', 'rapide'),
    ("MH09 l'horloge est ACCELEREE x10 : un repos fini avant l'heure", H, NOW_DEBUT, "G.Object.defineProperty(D, 'now', { value: (() => { const T1 = N.now(); return () => T1 + (N.now() - T1) * 10 + off; })(),", ['③'], 'GARDE', 'rapide'),
    ("MH10 les pages ne sont plus calees (le point d'injection du script d'initialisation ne fait plus rien)", H, "pourContexte: async (ctx) => { if (actif) await ctx.addInitScript(SOURCE(ETAT.decalage)); return actif; },", "pourContexte: async (ctx) => actif,", ['④'], 'GARDE', 'rapide'),
    ("MH11 les regimes horaires ne connaissent plus les bascules de l'application (un seul regime de 0 h a 24 h)", H, "for (const h of SEUILS_APP) { if (h * 60 <= minutes) bas = h * 60; else { haut = h * 60; break; } }", "/* mutant : plus de seuils */", ['A3'], 'GARDE', 'rapide'),
    ("MH12 le lanceur n'exporte plus le fuseau Europe/Paris", H, "String(r.mi).padStart(2, '0'), TZ: FUSEAU };", "String(r.mi).padStart(2, '0') };", ['A5'], 'GARDE', 'rapide'),
    ("MH13 la ligne de commande RECALCULE toujours (plus idempotente) : deux processus ne verraient pas le meme « maintenant »", H, "  else if (ETAT.mode === 'virtuelle') sortie = {", "  else if (false) sortie = {", ['A6'], 'GARDE', 'rapide'),
    ("MH14 `FT_HORLOGE=reel` est ignore des qu'un decalage est declare (declaration contradictoire acceptee en silence)", H, "if (env.FT_HORLOGE === 'reel') return { mode: 'réelle-déclarée' };", "if (env.FT_HORLOGE === 'reel' && !env.FT_HORLOGE_DECALAGE_MS) return { mode: 'réelle-déclarée' };", ['C4'], 'GARDE', 'rapide'),
    ("MG01 le garde n'appelle plus l'horloge sur les contextes Playwright (le point de passage unique ne cale plus rien)", G, "  if (HORLOGE && await HORLOGE.pourContexte(c)) compte.horloge = (compte.horloge || 0) + 1;", "  /* mutant : plus d'appel */", ['④', '⑧'], 'GARDE', 'rapide'),
    ("MG02 le compteur des contextes calés ne compte plus : ⑧ ne peut plus verifier que TOUS le sont", G, "compte.horloge = (compte.horloge || 0) + 1;", "compte.horloge = 0;", ['⑧'], 'GARDE', 'rapide'),
    ("MW01 le temoin ① n'exige plus le fuseau Europe/Paris", W, "&& fuseau === H.FUSEAU && calee && noms.length === 0", "&& calee && noms.length === 0", ['C2'], 'GARDE', 'rapide'),
    ("MW02 le temoin ① accepte une declaration INCOHERENTE (decalage illisible)", W, ": E.mode === 'incohérente' ? false : !calee && env.FT_HORLOGE_DECALAGE_MS === undefined;", ": E.mode === 'incohérente' ? !calee : !calee && env.FT_HORLOGE_DECALAGE_MS === undefined;", ['C1'], 'GARDE', 'rapide'),
    ("MW03 le temoin ② ne verifie plus que la DATE de Paris vue au depart est celle du lancement reel (un export vieux de 24 h passerait)", W, "pv.year === pl.year && pv.month === pl.month && pv.day === pl.day && minV >= minRef", "minV >= minRef", ['C5b'], 'GARDE', 'rapide'),
    ("MW04 le temoin ② ne verifie plus l'heure de reference vue au depart (un decalage faux passerait)", W, "&& minV >= minRef && minV <= minRef + 10,", ",", ['C6', 'C5'], 'GARDE', 'rapide'),
    ("MW05 le temoin ⑧ ne verifie plus le REGIME HORAIRE de fin (une bascule franchie passerait)", W, "memeJour && minV >= r.bas && minV < r.haut && Math.abs(dVirt - dMono) <= 500", "memeJour && Math.abs(dVirt - dMono) <= 500", ['C7'], 'GARDE', 'complet'),
    ("MX01 un NOUVEAU fichier compare Date.now() a la date d'un fichier (ce que l'horloge virtuelle casserait)", None, ('tools/intrus_horloge.js', "const fs = require('fs'); const v = Date.now() - fs.statSync('x').mtimeMs; module.exports = v;\n"), None, ['⑦'], 'GARDE', 'rapide'),
    ("MX02 l'app servie emploie un Worker (le calage ne couvre pas son Date)", None, ('app.js', "const w = new Worker('w.js'); w.postMessage(1);\n"), None, ['⑦'], 'GARDE', 'rapide'),
    ("MX03 l'app servie emploie Temporal (il lit l'heure REELLE)", None, ('constants.js', "const maintenant = Temporal.Now.instant();\n"), None, ['⑦'], 'GARDE', 'rapide'),
    ("MX04 un outil lance un vm sans passer par la porte calee (runInNewContext)", None, ('tools/intrus_vm.js', "module.exports = require('vm').runInNewContext('Date.now()');\n"), None, ['⑦'], 'GARDE', 'rapide'),
    ("MX05 le verrou du faux serveur relit Date.now() (le correctif retire) : refuse par le cliquet statique", N, VERROU, "Date.now() - fs.statSync(verrouDir).mtimeMs", ['⑦'], 'GARDE', 'rapide'),
    ("ME01 SANS EFFET : un commentaire du module change", H, "const NATIF_NOW = Date.now.bind(Date);", "const NATIF_NOW = Date.now.bind(Date); // mutant sans effet : commentaire", [], 'OK', 'rapide'),
    ("ME02 SANS EFFET : la reference par defaut s'ecrit « 8:00 » au lieu de « 08:00 » (meme heure)", H, "const REF_DEFAUT = '08:00';", "const REF_DEFAUT = '8:00';", [], 'OK', 'rapide'),
]


def syntaxe_ok(chemin):
    if not chemin.endswith('.js'): return True
    r = subprocess.run(['node', '--check', chemin], capture_output=True, text=True)
    return r.returncode == 0


def cloner(copies=COPIES, ajouts=None):
    tmp = tempfile.mkdtemp(prefix='mut_horloge_')
    for f in copies:
        d = os.path.join(tmp, f)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copy2(os.path.join(SRC, f), d)
    for f, contenu in (ajouts or {}).items():
        d = os.path.join(tmp, f)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        open(d, 'w', encoding='utf-8').write(contenu)
    return tmp


def env_propre(**plus):
    e = dict(os.environ)
    for k in list(e):
        if k.startswith('FT_HORLOGE') or k == 'TZ': del e[k]
    e.update(plus)
    return e


def banc(arbre, rapide):
    r = subprocess.run(['node', 'tools/banc_horloge.js'] + (['--rapide'] if rapide else []), cwd=arbre, capture_output=True, text=True, timeout=900, env=env_propre())
    out = r.stdout + r.stderr
    rouges = []
    for l in out.split('\n'):
        if l.startswith('❌ ROUGE'):
            reste = l[len('❌ ROUGE '):].strip()
            rouges.append((reste.split(' ')[0], reste.split('>>', 1)[1] if '>>' in reste else ''))
    fini = bool(re.search(r'──── \d+ OK / \d+ rouge ────', out))
    return rouges, fini, out


def tue(attendus, rouges):
    for a in attendus:
        if re.fullmatch(r'[ABC]\d+[a-z]?', a):
            if any(r[0] == a for r in rouges): return True
        elif any(a in r[1] for r in rouges): return True
    return False


def verrou_dynamique():
    """MD : la preuve de FOND. Le banc de concurrence F2 (de vrais processus, un vrai verrou) est joue TROIS fois : a l'horloge REELLE (la reference),
    puis sous un decalage POSITIF avec le correctif, puis sous le meme decalage SANS lui. Le controle mesure l'EFFET DU DECALAGE, pas l'absence absolue
    de rouge : avec le correctif le decalage n'ajoute AUCUN rouge a la reference (memes rouges, memes libelles) ; sans lui il en ajoute au moins un.
    Sur master le banc F2 autonome porte 2 rouges DEJA presents a l'horloge reelle (F2A-G00 et F2A-H00 : ancres de reconstruction du serveur « d'avant »
    perimees) : ils sont DITS a chaque execution, jamais masques, et ne sont pas du ressort de ce controle. Sur un arbre sain (reference verte) le critere
    est identique a l'ancien : 0 rouge avec le correctif, au moins 1 sans lui."""
    h = subprocess.run(['node', 'tests/_horloge.js', '--json', '--heure', '23:59'], cwd=SRC, capture_output=True, text=True, env=env_propre())
    e = env_propre(**json.loads(h.stdout))
    REEL, AVEC, SANS = 'horloge REELLE (reference)', 'avec le correctif', 'SANS le correctif (Date.now() relu)'
    res, rouges = {}, {}
    for nom, revert, env in ((REEL, False, env_propre()), (AVEC, False, e), (SANS, True, e)):
        a = cloner(COPIES_F2)
        if revert:
            p = os.path.join(a, N); s = open(p, encoding='utf-8').read()
            assert s.count(VERROU) == 1; open(p, 'w', encoding='utf-8').write(s.replace(VERROU, "Date.now() - fs.statSync(verrouDir).mtimeMs"))
        r = subprocess.run(['node', 'tools/banc_f2_seances_union.js'], cwd=a, capture_output=True, text=True, timeout=900, env=env)
        shutil.rmtree(a, ignore_errors=True)
        out = r.stdout + r.stderr
        m = re.search(r'(\d+) OK / (\d+) rouge', out)
        res[nom] = (int(m.group(1)), int(m.group(2))) if m else None
        rouges[nom] = {l.split(' ')[2] for l in out.split('\n') if l.startswith('❌ ROUGE ') and len(l.split(' ')) > 2}
    ok = (all(res[k] is not None for k in (REEL, AVEC, SANS)) and res[AVEC][1] == res[REEL][1] and rouges[AVEC] == rouges[REEL] and res[SANS][1] > res[REEL][1])
    deja = ' ; DEJA rouge(s) a l\'horloge reelle, pas du fait du verrou : ' + ', '.join(sorted(rouges[REEL])) if rouges[REEL] else ''
    print('  %s MD01 verrou du faux serveur sous decalage POSITIF (+0,31 h) : horloge reelle -> %s ; avec le correctif -> %s ; SANS le correctif -> %s%s' % (
        'CONFORME    ' if ok else 'NON CONFORME', res[REEL], res[AVEC], res[SANS], deja))
    return ok


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    a0 = cloner()
    rouges, fini, out0 = banc(a0, True)
    shutil.rmtree(a0, ignore_errors=True)
    if rouges or not fini:
        print('  !! ARBRE SAIN DEJA ROUGE (ou banc plante) — controle refuse :', [r[0] for r in rouges[:4]], out0[-300:] if not fini else ''); return 1
    m = re.search(r'(\d+) OK / (\d+) rouge', out0)
    print('  arbre sain : 0 rouge (%s OK) — point de depart valide\n' % (m.group(1) if m else '?'))
    conformes = total = 0
    for nom, fichier, ancre, remplace, attendus, attendu, mode in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        total += 1
        if fichier is None:                                         # intrusion : un fichier AJOUTE a l'arbre copie
            ajout = {ancre[0]: ancre[1]}
            arbre = cloner(ajouts=ajout)
        else:
            arbre = cloner()
            chemin = os.path.join(arbre, fichier); src = open(chemin, encoding='utf-8').read()
            n = src.count(ancre)
            if n != 1:
                print('  INVALIDE     %s (ancre trouvee %d fois, 1 attendue)' % (nom, n)); shutil.rmtree(arbre, ignore_errors=True); continue
            open(chemin, 'w', encoding='utf-8').write(src.replace(ancre, remplace, 1))
            if not syntaxe_ok(chemin):
                print('  INVALIDE     %s (syntaxe cassee par la mutation)' % nom); shutil.rmtree(arbre, ignore_errors=True); continue
        rouges, fini, out = banc(arbre, mode == 'rapide')
        shutil.rmtree(arbre, ignore_errors=True)
        if not fini:
            print('  INVALIDE     %s (le banc a PLANTE : il ne prouve rien) %s' % (nom, out[-200:].replace('\n', ' | '))); continue
        ok = (attendu == 'GARDE' and tue(attendus, rouges)) or (attendu == 'OK' and not rouges)
        conformes += 1 if ok else 0
        print('  %s %s -> %d rouge(s)  [attendu : %s ; vu : %s]' % ('CONFORME    ' if ok else 'NON CONFORME', nom[:150], len(rouges), ', '.join(attendus) or 'aucun rouge', ', '.join(r[0] for r in rouges[:6]) or 'aucun'))
        for r in (rouges if os.environ.get('MUT_DETAIL') else rouges[:2]):
            print('        ' + (r[0] + ' >> ' + r[1].strip())[:170])
    if not filtres or any('MD'.startswith(f) or f.startswith('MD') for f in filtres):
        total += 1; conformes += 1 if verrou_dynamique() else 0
    print('\n  ==== %d / %d mutations conformes ====' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    sys.exit(main())
