#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GARDE DE MUTATIONS DU BANC DE LA PASSE REPRENABLE (QUALIF-REPRISE-01, 04/12/2026) — « un témoin qui ne peut pas rougir ne mesure rien, il rassure » (R17/R35).
Pour chaque mutation : une copie MUTÉE de `tools/passe_repartie.py` (une ancre, EXACTEMENT une fois — sinon la mutation est INVALIDE, jamais silencieusement
ignorée) est injectée dans le banc (BANC_OUTIL) ; les témoins ATTENDUS doivent rougir. ① le banc doit d'abord être VERT sur l'outil tel quel.
Les mutations tournent 4 à la fois (chaque banc a son dépôt jetable). Usage : python3 tools/mut_passe_reprenable.py [préfixe d'id]
Une mutation « ÉQUIVALENTE » ne doit rougir RIEN (garde contre un banc qui rougit pour de mauvaises raisons).
"""
import concurrent.futures, os, re, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTIL = os.path.join(RACINE, 'tools', 'passe_repartie.py')
BANC = os.path.join(RACINE, 'tools', 'banc_passe_reprenable.py')
sys.dont_write_bytecode = True
SRC = open(OUTIL, encoding='utf-8').read()
FILT = sys.argv[1] if len(sys.argv) > 1 else ''

T = lambda *ids: set(ids)
MUT = [
 ('MP-01', 'une tranche en ROUGE est rejouée à la reprise (le vert « par persévérance »)',
  [("if any(etat['tranches'][str(i)]['statut'] == 'echec' for i in range(K)):", "if False:"),
   ("A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire']", "A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] in ('a_faire', 'echec')]")], T('B-PREP-03b')),
 ('MP-02', 'une interruption dont le journal porte DÉJÀ un rouge est rejouée comme une simple interruption', [("            if suspects:\n                t['statut'] = 'echec'", "            if False:\n                t['statut'] = 'echec'")], T('B-PREP-04')),
 ('MP-03', 'la reprise n\'exige plus le même ARBRE', [("('arbre', etat.get('arbre'), ARBRE), ", "")], T('B-PREP-05-arbre')),
 ('MP-04', 'la reprise n\'exige plus le même NOMBRE DE TRANCHES', [("('nombre de tranches', etat.get('K'), K), ", "")], T('B-PREP-05-K')),
 ('MP-05', 'la reprise n\'exige plus la même RÉPARTITION', [("('répartition', etat.get('repartition_sha256'), SHA_REP),", "")], T('B-PREP-05-repartition_sha256')),
 ('MP-06', 'la reprise n\'exige plus le même DISTANT', [("('distant', etat.get('distant'), DIST0), ", "")], T('B-PREP-05-distant')),
 ('MP-07', 'la reprise n\'exige plus le même JOUR UTC', [("('jour UTC', etat.get('jour_utc'), JOUR_UTC), ", "")], T('B-PREP-05-jour_utc')),
 ('MP-08', 'la reprise n\'exige plus le même JOUR DE PARIS', [("('jour de Paris', etat.get('jour_paris'), JOUR_PARIS))", ")")], T('B-PREP-05-jour_paris')),
 ('MP-09', 'les sceaux ne sont plus vérifiés au départ (journal modifié ou sceau absent acceptés)', [("        if t['statut'] == 'scellee':", "        if False:")], T('B-PREP-06a', 'B-PREP-06b')),
 ('MP-10', '--recommencer EFFACE au lieu d\'archiver', [("os.replace(os.path.join(J, nom), os.path.join(arch, nom))", "os.remove(os.path.join(J, nom))")], T('B-PREP-07')),
 ('MP-11', 'la reprise rejoue TOUTES les tranches (les sceaux ne servent à rien)', [("A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire']", "A_JOUER = list(range(K))")], T('B-PREP-02b')),
 ('MP-12', 'l\'ancien journal interrompu est ÉCRASÉ au lieu d\'être gardé', [("if os.path.exists(journal(i)): os.replace(journal(i), os.path.join(J, 'p%d.tentative%d.log' % (i, len(t['tentatives']))))", "pass")], T('B-PREP-02d')),
 ('MP-13', 'une passe de BANC peut produire un verdict VALIDE', [("print('  ⚠️  COMMANDE DE TRANCHE SURCHARGÉE (PASSE_TRANCHE_CMD) : passe de banc, JAMAIS une preuve — verdict forcé NON VALIDE.'); ok = False; ok_hors_identites = False", "pass")], T('B-PREP-01d')),
 ('MP-14', 'les copies découpées laissées par une session tuée ne sont plus retirées au départ', [("retirer_copies()                    # restes", "pass                                # restes")], T('B-PREP-11', 'B-PREP-02b')),
 ('MP-15', 'une publication concurrente pendant la passe n\'est plus vue (④b)', [("if RC1 == 0 and DIST1 and DIST1 == DIST0:", "if True:")], T('B-PREP-08')),
 ('MP-16', 'SIGTERM laisse les copies découpées (arbre sale)', [("    ecrire_json(ETAT, etat); retirer_copies()", "    ecrire_json(ETAT, etat)")], T('B-PREP-09')),
 ('MP-17', 'le verdict ne dit plus si le conteneur a redémarré', [("'redemarrage_constate': t['tentatives'][-1].get('boot_id') != BOOT", "'redemarrage_constate': False")], T('B-PREP-02c')),
 ('MP-18', '--travailleurs est ignoré (toutes les tranches en même temps)', [("while file_ and len(en_cours) < W and not arret: lancer(file_.pop(0))", "while file_ and not arret: lancer(file_.pop(0))")], T('B-PREP-10a', 'B-PREP-10c')),
 ('MP-19', 'la cohérence des sceaux à l\'ARRIVÉE (⑩) n\'est plus jugée', [("else: print('  ❌ ⑩ sceaux incohérents : %s' % ' · '.join(incoh)); ok = False", "else: pass")], T('B-PREP-12')),
 ('MP-20', 'la tranche en rouge n\'arrête plus la distribution des suivantes', [("while file_ and len(en_cours) < W and not arret: lancer(file_.pop(0))", "while file_ and len(en_cours) < W: lancer(file_.pop(0))")], T('B-PREP-13')),
 ('MQ-01', 'ÉQUIVALENTE — le délai d\'attente entre deux relevés passe de 2 s à 3 s', [("time.sleep(0.5 if CMD_BANC else 2)", "time.sleep(0.5 if CMD_BANC else 3)")], T()),
 ('MQ-02', 'ÉQUIVALENTE — l\'identifiant de démarrage inconnu s\'écrit autrement', [("except OSError: return 'inconnu'", "except OSError: return 'inconnu-noyau'")], T()),
]


def jouer(m):
    ident, desc, remps, attendus = m
    src, invalides = SRC, []
    for old, new in remps:
        if src.count(old) != 1: invalides.append(old[:60])
        else: src = src.replace(old, new)
    if invalides: return ident, desc, 'INVALIDE', ['ancre absente ou multiple : %r' % invalides], attendus
    tmp = tempfile.NamedTemporaryFile('w', suffix='.py', delete=False, encoding='utf-8'); tmp.write(src); tmp.close()
    try:
        r = subprocess.run([sys.executable, BANC], capture_output=True, text=True, env=dict(os.environ, BANC_OUTIL=tmp.name), timeout=900)
    finally:
        os.unlink(tmp.name)
    rouges = set(re.findall(r'❌ (B-PREP-[\w-]+)', r.stdout))
    plantage = '' if re.search(r'\d+ OK / \d+ rouge', r.stdout) else (r.stdout[-300:] + r.stderr[-300:])
    return ident, desc, ('PLANTAGE' if plantage else 'OK'), (sorted(rouges) if not plantage else [plantage]), attendus


# ① le banc est VERT sur l'outil tel quel
base = subprocess.run([sys.executable, BANC], capture_output=True, text=True, timeout=900)
b = re.search(r'(\d+) OK / (\d+) rouge', base.stdout)
print('  ① banc sur l\'outil tel quel : %s' % (b.group(0) if b else 'PLANTAGE'))
if not b or b.group(2) != '0':
    print(base.stdout[-1500:]); print('⛔ le banc n\'est pas vert avant mutation : rien à conclure'); sys.exit(2)
choisies = [m for m in MUT if m[0].startswith(FILT)]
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
