#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GARDE DE MUTATIONS DU BANC DE LA PASSE REPRENABLE (QUALIF-REPRISE-01, 04/12/2026) — « un témoin qui ne peut pas rougir ne mesure rien, il rassure » (R17/R35).
Pour chaque mutation : une copie MUTÉE de `tools/passe_repartie.py` (une ancre, EXACTEMENT une fois — sinon la mutation est INVALIDE, jamais silencieusement
ignorée) est injectée dans le banc (BANC_OUTIL) ; les témoins ATTENDUS doivent rougir. ① le banc doit d'abord être VERT sur l'outil tel quel.
Les mutations tournent 4 à la fois (chaque banc a son dépôt jetable). Usage : python3 tools/mut_passe_reprenable.py [préfixe d'id[,préfixe…]]
⭐ MC-* (16/12/2026) : mutations de la CLASSIQUE PAR TRANCHES CONTIGUËS ; un 6ᵉ élément nomme l'OUTIL muté s'il n'est pas passe_repartie.py (temoins.py, decouper_passe.js, verifier_decoupe.js).
Une mutation « ÉQUIVALENTE » ne doit rougir RIEN (garde contre un banc qui rougit pour de mauvaises raisons).
"""
import concurrent.futures, os, re, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTIL = os.path.join(RACINE, 'tools', 'passe_repartie.py')
BANC = os.path.join(RACINE, 'tools', 'banc_passe_reprenable.py')
sys.dont_write_bytecode = True
SRCS = {n: open(os.path.join(RACINE, 'tools', n), encoding='utf-8').read() for n in ('passe_repartie.py', 'temoins.py', 'decouper_passe.js', 'verifier_decoupe.js')}
FILT = sys.argv[1] if len(sys.argv) > 1 else ''

T = lambda *ids: set(ids)
MUT = [
 ('MP-01', 'une tranche en ROUGE est rejouée à la reprise (le vert « par persévérance »)',
  [("if any(etat['tranches'][str(i)]['statut'] == 'echec' for i in range(K)):", "if False:"),
   ("A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire' and (not SEL or i in SEL)]", "A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] in ('a_faire', 'echec') and (not SEL or i in SEL)]")], T('B-PREP-03b')),
 ('MP-02', 'une interruption dont le journal porte DÉJÀ un rouge est rejouée comme une simple interruption', [("            if suspects:\n                t['statut'] = 'echec'", "            if False:\n                t['statut'] = 'echec'")], T('B-PREP-04')),
 ('MP-03', 'la reprise n\'exige plus le même ARBRE', [("('arbre', etat.get('arbre'), ARBRE), ", "")], T('B-PREP-05-arbre')),
 ('MP-04', 'la reprise n\'exige plus le même NOMBRE DE TRANCHES', [("('nombre de tranches', etat.get('K'), K), ", "")], T('B-PREP-05-K')),
 ('MP-05', 'la reprise n\'exige plus la même RÉPARTITION', [("('répartition', etat.get('repartition_sha256'), SHA_REP),", "")], T('B-PREP-05-repartition_sha256')),
 ('MP-06', 'la reprise n\'exige plus le même DISTANT', [("('distant', etat.get('distant'), DIST0), ", "")], T('B-PREP-05-distant')),
 ('MP-07', 'la reprise n\'exige plus le même JOUR UTC', [("('jour UTC', etat.get('jour_utc'), JOUR_UTC), ", "")], T('B-PREP-05-jour_utc')),
 ('MP-08', 'la reprise n\'exige plus le même JOUR DE PARIS', [("('jour de Paris', etat.get('jour_paris'), JOUR_PARIS))", ")")], T('B-PREP-05-jour_paris')),
 ('MP-09', 'les sceaux ne sont plus vérifiés au départ (journal modifié ou sceau absent acceptés)', [("        if t['statut'] == 'scellee':", "        if False:")], T('B-PREP-06a', 'B-PREP-06b')),
 ('MP-10', '--recommencer EFFACE au lieu d\'archiver', [("os.replace(os.path.join(J, nom), os.path.join(arch, nom))", "os.remove(os.path.join(J, nom))")], T('B-PREP-07')),
 ('MP-11', 'la reprise rejoue TOUTES les tranches (les sceaux ne servent à rien)', [("A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire' and (not SEL or i in SEL)]", "A_JOUER = list(range(K))")], T('B-PREP-02b')),
 ('MP-12', 'l\'ancien journal interrompu est ÉCRASÉ au lieu d\'être gardé', [("if os.path.exists(journal(i)): os.replace(journal(i), os.path.join(J, 'p%d.tentative%d.log' % (i, len(t['tentatives']))))", "pass")], T('B-PREP-02d')),
 ('MP-13', 'une passe de BANC peut produire un verdict VALIDE', [("print('  ⚠️  COMMANDE DE TRANCHE SURCHARGÉE (PASSE_TRANCHE_CMD) : passe de banc, JAMAIS une preuve — verdict forcé NON VALIDE.'); ok = False; ok_hors_identites = False", "pass")], T('B-PREP-01d')),
 ('MP-14', 'les copies découpées laissées par une session tuée ne sont plus retirées au départ', [("retirer_copies()                    # restes", "pass                                # restes")], T('B-PREP-11', 'B-PREP-02b')),
 ('MP-15', 'une publication concurrente pendant la passe n\'est plus vue (④b)', [("if RC1 == 0 and DIST1 and DIST1 == DIST0:", "if True:")], T('B-PREP-08')),
 ('MP-16', 'SIGTERM laisse les copies découpées (arbre sale)', [("    ecrire_json(ETAT, etat); retirer_copies()", "    ecrire_json(ETAT, etat)")], T('B-PREP-09')),
 ('MP-17', 'le verdict ne dit plus si le conteneur a redémarré', [("'redemarrage_constate': t['tentatives'][-1].get('boot_id') != BOOT", "'redemarrage_constate': False")], T('B-PREP-02c')),
 ('MP-18', '--travailleurs est ignoré (toutes les tranches en même temps)', [("while file_ and len(en_cours) < W and not arret: lancer(file_.pop(0))", "while file_ and not arret: lancer(file_.pop(0))")], T('B-PREP-10a', 'B-PREP-10c')),
 ('MP-19', 'la cohérence des sceaux à l\'ARRIVÉE (⑩) n\'est plus jugée', [("else: print('  ❌ ⑩ sceaux incohérents : %s' % ' · '.join(incoh)); ok = False", "else: pass")], T('B-PREP-12')),
 ('MP-20', 'la tranche en rouge n\'arrête plus la distribution des suivantes', [("while file_ and len(en_cours) < W and not arret: lancer(file_.pop(0))", "while file_ and len(en_cours) < W: lancer(file_.pop(0))")], T('B-PREP-13')),
 ('MC-01', 'contigu : --travailleurs 2 est accepté (tranches en parallèle)', [("if CONTIGU and W != 1: sys.exit(", "if False: sys.exit(")], T('B-CONT-04a')),
 ('MC-02', 'contigu : --tranches est ignoré (toutes les tranches sont jouées)', [("(not SEL or i in SEL)", "True")], T('B-CONT-01a')),
 ('MC-03', 'contigu : une passe INCOMPLÈTE continue vers un verdict', [("if CONTIGU and not arret and any(etat['tranches'][str(i)]['statut'] != 'scellee' for i in range(K)):", "if False:")], T('B-CONT-01a')),
 ('MC-04', 'contigu : l\'horloge n\'est PAS recalculée au départ de chaque tranche', [("    if CONTIGU:      # ⏱️ l'horloge est RECALCULÉE", "    if False:      # ⏱️ l'horloge est RECALCULÉE")], T('B-CONT-03b')),
 ('MC-05', 'contigu : la reprise n\'exige plus le même MODE', [("('mode', etat.get('mode', 'reparti'), MODE), ", "")], T('B-CONT-05b')),
 ('MC-06', 'contigu : la reprise n\'exige plus les mêmes COUPURES', [("('répartition', etat.get('repartition_sha256'), SHA_REP),", "")], T('B-CONT-05a', 'B-PREP-05-repartition_sha256')),
 ('MC-07', 'contigu : le découpeur n\'est plus appelé en mode contigu', [("str(K), '--contigu', REP) if CONTIGU else", "str(K), REP) if CONTIGU else")], T('B-CONT-01a')),
 ('MC-08', 'contigu : une passe incomplète sort en code 0', [("    sys.exit(4)\n", "    sys.exit(0)\n")], T('B-CONT-01a')),
 ('MC-10', 'calibrer-tranches : accepte une source qui n\'est pas contiguë', [("if meta_t.get('mode') != 'contigu':", "if False:")], T('B-CONT-20b'), 'temoins.py'),
 ('MC-11', 'calibrer-tranches : accepte deux sources de même nature', [("if tranches and meta.get('mode') == 'contigu':", "if False:")], T('B-CONT-20c'), 'temoins.py'),
 ('MC-12', 'calibrage : deux arbres différents se recoupent', [("if meta.get('commit') != commit:", "if False:")], T('B-CONT-20d'), 'temoins.py'),
 ('MC-13', 'calibrage : l\'empreinte des journaux n\'est plus vérifiée', [("if hashlib.sha256(brut).hexdigest() != (meta.get('journaux') or {}).get(nom):", "if False:")], T('B-CONT-20e'), 'temoins.py'),
 ('MC-14', 'calibrage : deux exécutions qui jouent des témoins différents passent', [("if m1 or m2 or p1 or p2:", "if False:")], T('B-CONT-20f'), 'temoins.py'),
 ('MC-15', 'découpeur : une coupure peut traverser un état de la chaîne', [("if (ps.size > 1) stop('la variable", "if (false) stop('la variable")], T('B-CONT-12a'), 'decouper_passe.js'),
 ('MC-16', 'découpeur : une coupure peut séparer deux appels d\'un même module', [("if (ps.size > 1) stop('le module '", "if (false) stop('le module '")], T('B-CONT-11a'), 'decouper_passe.js'),
 ('MC-17', 'découpeur : des ancres hors de l\'ordre du runner sont acceptées', [("if (j && c <= idx[j - 1]) stop(", "if (false) stop(")], T('B-CONT-11c'), 'decouper_passe.js'),
 ('MC-18', 'découpeur : une ancre introuvable n\'est pas signalée', [("if (c < 0) stop('ancre introuvable", "if (false) stop('ancre introuvable")], T('B-CONT-11b'), 'decouper_passe.js'),
 ('MC-19', 'découpeur : les contrôles de source d\'après la fermeture vont à la tranche 0 (ordre rompu)', [("(i > iClose ? K - 1 : tranche(i))", "(i > iClose ? 0 : tranche(i))")], T('B-CONT-10b'), 'decouper_passe.js'),
 ('MC-20', 'découpeur : K n\'est plus lié au nombre d\'ancres', [("cf.ancres.length + 1 !== K", "false")], T('B-CONT-11d'), 'decouper_passe.js'),
 ('MC-21', 'vérificateur : l\'ORDRE des tranches n\'est plus contrôlé', [("if (c < prec) erreurs.push('⑤ ORDRE", "if (false) erreurs.push('⑤ ORDRE")], T('B-CONT-10c-ordre'), 'verifier_decoupe.js'),
 ('MC-22', 'vérificateur : une instruction oubliée passe', [("if (joue[i].length === 0) erreurs.push", "if (false) erreurs.push")], T('B-CONT-10c-oubli'), 'verifier_decoupe.js'),
 ('MC-23', 'vérificateur : une instruction rejouée dans deux copies passe', [("if (joue[i].length > 1 && !estInfra", "if (false && !estInfra")], T('B-CONT-10c-doublon'), 'verifier_decoupe.js'),
 ('MQ-01', 'ÉQUIVALENTE — le délai d\'attente entre deux relevés passe de 2 s à 3 s', [("time.sleep(0.5 if CMD_BANC else 2)", "time.sleep(0.5 if CMD_BANC else 3)")], T()),
 ('MQ-02', 'ÉQUIVALENTE — l\'identifiant de démarrage inconnu s\'écrit autrement', [("except OSError: return 'inconnu'", "except OSError: return 'inconnu-noyau'")], T()),
]


def jouer(m):
    ident, desc, remps, attendus, *autre = m
    fichier = autre[0] if autre else 'passe_repartie.py'
    src, invalides = SRCS[fichier], []
    for old, new in remps:
        if src.count(old) != 1: invalides.append(old[:60])
        else: src = src.replace(old, new)
    if invalides: return ident, desc, 'INVALIDE', ['ancre absente ou multiple : %r' % invalides], attendus
    tmp = tempfile.NamedTemporaryFile('w', suffix=os.path.splitext(fichier)[1], delete=False, encoding='utf-8'); tmp.write(src); tmp.close()
    try:
        r = subprocess.run([sys.executable, BANC], capture_output=True, text=True, env=dict(os.environ, **({'BANC_OUTIL': tmp.name} if fichier == 'passe_repartie.py' else {'BANC_REMPLACE': '%s=%s' % (fichier, tmp.name)})), timeout=900)
    finally:
        os.unlink(tmp.name)
    rouges = set(re.findall(r'❌ (B-(?:PREP|CONT)-[\w-]+)', r.stdout))
    plantage = '' if re.search(r'\d+ OK / \d+ rouge', r.stdout) else (r.stdout[-300:] + r.stderr[-300:])
    return ident, desc, ('PLANTAGE' if plantage else 'OK'), (sorted(rouges) if not plantage else [plantage]), attendus


# ① le banc est VERT sur l'outil tel quel
base = subprocess.run([sys.executable, BANC], capture_output=True, text=True, timeout=900)
b = re.search(r'(\d+) OK / (\d+) rouge', base.stdout)
print('  ① banc sur l\'outil tel quel : %s' % (b.group(0) if b else 'PLANTAGE'))
if not b or b.group(2) != '0':
    print(base.stdout[-1500:]); print('⛔ le banc n\'est pas vert avant mutation : rien à conclure'); sys.exit(2)
choisies = [m for m in MUT if any(m[0].startswith(f) for f in FILT.split(','))]      # « MC-07,MC-19 » : plusieurs préfixes
conformes = 0
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    for ident, desc, etat, rouges, attendus in ex.map(jouer, choisies):
        if etat != 'OK': print('  ⛔ %-6s %s  [%s] %s' % (ident, desc, etat, rouges)); continue
        if attendus: bon = attendus <= set(rouges)
        else: bon = not rouges
        conformes += bon
        print('  %s %-6s %-100s rouges : %s' % ('✅' if bon else '❌', ident, desc[:100], ', '.join(rouges) or '—'))
print('\n%d/%d conformes' % (conformes, len(choisies)))
sys.exit(0 if conformes == len(choisies) else 1)
