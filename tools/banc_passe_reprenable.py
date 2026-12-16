#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
BANC DE LA PASSE REPRENABLE (QUALIF-REPRISE-01, 04/12/2026) — protège les INVARIANTS de `tools/passe_repartie.py` (reprise par tranches), pas son code.
HERMÉTIQUE : aucun navigateur, aucune passe réelle, aucun réseau, aucune écriture dans le dépôt de travail. Le banc fabrique SON PROPRE dépôt jetable
(clone partiel du commit courant + l'outil testé, « distant » = un dépôt nu local) et y fait « jouer » aux tranches des JOURNAUX RÉELS d'une répartie
VALIDE (tests/passe_reprenable/p<i>.log.gz, date figée par FT_JOUR_PASSE) par la commande de BANC `PASSE_TRANCHE_CMD` — qui force le verdict
NON VALIDE : un banc n'est jamais une preuve. Le manifeste est GELÉ (tests/passe_reprenable/manifeste.json).
⭐ B-CONT-* (16/12/2026) : la CLASSIQUE PAR TRANCHES CONTIGUËS (passe_repartie.py --contigu, decouper_passe.js --contigu, verifier_decoupe.js --contigu, temoins.py calibrer-tranches) — mêmes règles : hermétique, un banc n'est jamais une preuve.
Usage : python3 tools/banc_passe_reprenable.py [--seulement B-PREP-02]   → « N OK / M rouge », code 1 si un rouge.
"""
import gzip, hashlib, json, os, re, shutil, signal, subprocess, sys, tempfile, time

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(RACINE, 'tests', 'passe_reprenable')
sys.dont_write_bytecode = True
SEUL = sys.argv[sys.argv.index('--seulement') + 1] if '--seulement' in sys.argv else None
ok_n, ko_n = 0, 0
TMP = tempfile.mkdtemp(prefix='banc_reprise_')
REPO = os.path.join(TMP, 'repo')
DISTANT = os.path.join(TMP, 'distant.git')


def run(*c, cwd=None, env=None, check=True):
    return subprocess.run(list(c), capture_output=True, text=True, cwd=cwd, env=env, check=check)


def git(*c, check=True): return run('git', '-C', REPO, *c, check=check)


def temoin(ident, texte, condition, detail=''):
    global ok_n, ko_n
    if SEUL and not ident.startswith(SEUL): return
    if condition: ok_n += 1; print('  ✅ %s %s' % (ident, texte))
    else: ko_n += 1; print('  ❌ %s %s %s' % (ident, texte, ('>> ' + detail) if detail else ''))


# ── le décor : journaux réels, manifeste gelé, dépôt jetable, « distant » local ───────────────────────────────────
F = os.path.join(TMP, 'fix'); os.makedirs(F)
for i in range(3):
    with gzip.open(os.path.join(FIX, 'p%d.log.gz' % i), 'rt', encoding='utf-8') as g, open(os.path.join(F, 'p%d.log' % i), 'w', encoding='utf-8') as o:
        o.write(g.read())
MAN = os.path.join(FIX, 'manifeste.json')
run('git', 'clone', '-q', '--no-checkout', RACINE, REPO)
git('config', 'user.name', 'banc'); git('config', 'user.email', 'banc@example.invalid')
HEAD0 = run('git', '-C', RACINE, 'rev-parse', 'HEAD').stdout.strip()
git('sparse-checkout', 'set', '--no-cone', '/tools/', '/tests/')
git('checkout', '-q', '--detach', HEAD0)
for nom in ('passe_repartie.py', 'temoins.py', 'decouper_passe.js', 'verifier_decoupe.js'):                 # l'OUTIL TESTÉ = celui du dépôt de travail (même non commité)
    shutil.copy(os.path.join(RACINE, 'tools', nom), os.path.join(REPO, 'tools', nom))
shutil.copy(os.path.join(RACINE, 'tests', 'parcours', 'coupures-3.json'), os.path.join(REPO, 'tests', 'parcours', 'coupures-3.json'))
for decl in filter(None, os.environ.get('BANC_REMPLACE', '').split(';')):      # contrôle négatif d'un AUTRE outil (nom=chemin du fichier muté) — voir tools/mut_passe_reprenable.py
    nom_, chemin_ = decl.split('=', 1); shutil.copy(chemin_, os.path.join(REPO, 'tools', nom_))
if os.environ.get('BANC_OUTIL'):                                # contrôle négatif : le garde de mutations (tools/mut_passe_reprenable.py) injecte l'outil MUTÉ
    shutil.copy(os.environ['BANC_OUTIL'], os.path.join(REPO, 'tools', 'passe_repartie.py'))
git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', 'banc : outil testé')
run('git', 'init', '-q', '--bare', DISTANT)
git('push', '-q', DISTANT, 'HEAD:refs/heads/master'); git('remote', 'set-url', 'origin', DISTANT)
OUTIL = os.path.join(REPO, 'tools', 'passe_repartie.py')
ENV_BASE = dict(os.environ, FT_JOUR_PASSE='2026-12-04'); ENV_BASE.pop('PASSE_TRANCHE_CMD', None)
LANCEUR = os.path.join(TMP, 'lanceur.py')
with open(LANCEUR, 'w', encoding='utf-8') as f:       # le manifeste est GELÉ : on remplace SA lecture, pas l'outil
    f.write("import os, runpy, sys\nsys.path.insert(0, %r)\nsys.dont_write_bytecode = True\nimport temoins\n_o = temoins.charger_manifeste\n"
            "temoins.charger_manifeste = lambda *a, **k: _o(%r)\nrunpy.run_path(%r, run_name='__main__')\n" % (os.path.join(REPO, 'tools'), MAN, OUTIL))


def lancer(J, cmd, extra=(), attendre=True, K='3'):
    env = dict(ENV_BASE, PASSE_TRANCHE_CMD=cmd)
    argv = [sys.executable, LANCEUR, K, J] + list(extra)
    if not attendre:
        return subprocess.Popen(argv, cwd=REPO, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    r = subprocess.run(argv, cwd=REPO, env=env, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


CAT = 'cat %s/p{i}.log' % F
def propre(): return git('status', '--porcelain', '--untracked-files=all').stdout.strip() == ''
def etat(J):
    try: return json.load(open(os.path.join(J, 'etat.json'), encoding='utf-8'))
    except (OSError, ValueError): return {'tranches': {str(i): {'statut': 'absent', 'tentatives': []} for i in range(3)}}      # l'outil a refusé de démarrer : les témoins rougissent, le banc ne plante pas
def lire_octets(chemin):
    try: return open(chemin, 'rb').read()
    except OSError: return b''
def verdict_passe(J):
    try: return json.load(open(os.path.join(J, 'PASSE.json'), encoding='utf-8')).get('verdict')
    except (OSError, ValueError): return None
def attendre_etat(J, pred, delai=90):
    t0 = time.time()
    while time.time() - t0 < delai:
        try:
            if pred(etat(J)): return True
        except (OSError, ValueError): pass
        time.sleep(0.3)
    return False
def tuer(proc):
    try: os.killpg(proc.pid, signal.SIGKILL)       # un redémarrage du conteneur : aucun nettoyage, aucun signal attrapable
    except OSError: pass
    proc.wait()
def modifier_etat(J, f):
    e = etat(J)
    try: f(e)
    except (KeyError, IndexError): pass          # l'outil a refusé de jouer (aucune tentative) : le témoin suivant rougit, le banc ne plante pas
    json.dump(e, open(os.path.join(J, 'etat.json'), 'w', encoding='utf-8'))
def mtimes(J):
    out = []
    for i in range(3):
        try: out.append(os.path.getmtime(os.path.join(J, 'p%d.log' % i)))
        except OSError: out.append(None)
    return out
def nb(J, i): return len(etat(J)['tranches'][str(i)]['tentatives'])
def statuts(J): return {i: etat(J)['tranches'][str(i)]['statut'] for i in range(3)}
def part(i): return os.path.join(REPO, 'tests/parcours/runner.part-3-%d.js' % i)

# ── B-PREP-01 : sans interruption, tout est scellé et chaque condition parle ───────────────────────────────────
J = os.path.join(TMP, 'j01'); c, s = lancer(J, CAT)
temoin('B-PREP-01a', 'sans interruption : 3 tranches scellées, 1 tentative chacune', all(v == 'scellee' for v in statuts(J).values()) and all(nb(J, i) == 1 for i in range(3)), s[-500:])
temoin('B-PREP-01b', 'les conditions ⓪ ③ ④b ⑥ ⑦ ⑧ ⑨ ⑩ sont toutes vertes (⑨ : les 9 876 identités du manifeste gelé)',
       all(('✅ ' + x) in s for x in ('⓪', '⑥', '⑦', '⑩', '⑧', '③', '④b')) and not re.search(r'^\s*❌', s, re.M) and 'les 9876 témoins attendus' in s, s[-700:])
temoin('B-PREP-01c', 'équivalent séquentiel = 9 876 ✅ · 0 ❌ (le garde compté une fois)', 'équivalent séquentiel : 9876 ✅ · 0 ❌' in s, s[-400:])
temoin('B-PREP-01d', 'un banc n\'est JAMAIS une preuve : verdict forcé NON VALIDE et code 1', c == 1 and 'passe de banc, JAMAIS une preuve' in s and verdict_passe(J) == 'NON VALIDE', s[-300:])
temoin('B-PREP-01e', 'arbre de travail PROPRE à l\'arrivée (aucune copie découpée)', propre())

# ── B-PREP-02 : l'interruption sans trace de rouge est REJOUÉE — et SEULE la tranche inachevée ─────────────────
J = os.path.join(TMP, 'j02')
cmd_bloque = 'if [ {i} = 1 ]; then head -n 60 %s/p1.log; sleep 600; else cat %s/p{i}.log; fi' % (F, F)
p = lancer(J, cmd_bloque, attendre=False)
pret = attendre_etat(J, lambda e: e['tranches']['0']['statut'] == 'scellee' and e['tranches']['2']['statut'] == 'scellee' and e['tranches']['1']['statut'] == 'en_cours')
sceau0 = lire_octets(os.path.join(J, 'p0.sceau.json')) if pret else b''
tuer(p)
temoin('B-PREP-02a', 'processus tué sans prévenir : 0 et 2 scellées, 1 « en cours », des copies découpées restent (le redémarrage ne nettoie rien)', pret and any(os.path.exists(part(i)) for i in range(3)))
modifier_etat(J, lambda e: e['tranches']['1']['tentatives'][-1].update({'boot_id': 'ancien-demarrage'}))      # le conteneur a redémarré : l'identifiant de démarrage du noyau a changé
c, s = lancer(J, CAT)
temoin('B-PREP-02b', 'la reprise ne rejoue QUE la tranche 1 (0 et 2 gardent leur unique tentative et leur sceau, octet pour octet)',
       nb(J, 0) == 1 and nb(J, 2) == 1 and nb(J, 1) == 2 and lire_octets(os.path.join(J, 'p0.sceau.json')) == sceau0 != b'', s[:700])
temoin('B-PREP-02c', 'le verdict DIT la reprise : 1 tranche rejouée, 1 redémarrage constaté ; toutes les conditions vertes',
       'REPRISE : 1 tranche(s) rejouée(s) après interruption, 1 redémarrage(s)' in s and '✅ ⑩' in s and 'équivalent séquentiel : 9876' in s, s[-900:])
temoin('B-PREP-02d', 'l\'ancien journal interrompu est GARDÉ (p1.tentative1.log), jamais effacé', os.path.exists(os.path.join(J, 'p1.tentative1.log')))
temoin('B-PREP-02e', 'arbre propre à l\'arrivée malgré les copies laissées par le processus tué', propre())

# ── B-PREP-03 : un ROUGE n'est jamais rejoué pour avoir du vert ─────────────────────────────────────────────────
J = os.path.join(TMP, 'j03')
rouge = 'if [ {i} = 2 ]; then sed "0,/^ *✅/s//  ❌/" %s/p2.log; else cat %s/p{i}.log; fi' % (F, F)
c, s = lancer(J, rouge)
temoin('B-PREP-03a', 'une tranche au journal falsifié (un ✅ devenu ❌) est « echec » : jamais scellée', etat(J)['tranches']['2']['statut'] == 'echec' and not os.path.exists(os.path.join(J, 'p2.sceau.json')), s[-500:])
c2, s2 = lancer(J, CAT)
temoin('B-PREP-03b', 'relancée avec une commande propre : REFUSÉE (« jamais rejouée pour avoir du vert »), rien ne tourne, tentative inchangée', c2 == 1 and 'jamais rejouée pour avoir du vert' in s2 and nb(J, 2) == 1, s2[-400:])

# ── B-PREP-04 : une interruption dont le journal porte DÉJÀ un rouge est un rouge ─────────────────────────────
J = os.path.join(TMP, 'j04')
cmd_rouge_puis_bloque = 'if [ {i} = 1 ]; then head -n 60 %s/p1.log; echo "  ❌ B-FAUX-01 un témoin rouge"; sleep 600; else cat %s/p{i}.log; fi' % (F, F)
p = lancer(J, cmd_rouge_puis_bloque, attendre=False)
pret = attendre_etat(J, lambda e: e['tranches']['0']['statut'] == 'scellee' and e['tranches']['2']['statut'] == 'scellee' and e['tranches']['1']['statut'] == 'en_cours')
time.sleep(1.5); tuer(p)
c, s = lancer(J, CAT)
temoin('B-PREP-04', 'interrompue AVEC un témoin ❌ déjà écrit : traitée comme un rouge, refus, jamais rejouée', pret and c == 1 and 'porte déjà' in s and nb(J, 1) == 1 and etat(J)['tranches']['1']['statut'] == 'echec', s[-500:])

# ── B-PREP-05 : l'état du premier départ doit être le MÊME (arbre, répartition, K, distant, jour UTC, jour de Paris) ─
for champ, valeur, nom in (('arbre', 'deadbeef', 'arbre'), ('K', 4, 'nombre de tranches'), ('repartition_sha256', '0' * 64, 'répartition'),
                           ('distant', 'deadbeef', 'distant'), ('jour_utc', '2000-01-01', 'jour UTC'), ('jour_paris', '2000-01-01', 'jour de Paris')):
    J = os.path.join(TMP, 'j05' + champ); lancer(J, CAT)
    modifier_etat(J, lambda e, ch=champ, va=valeur: e.update({ch: va}))
    mt = mtimes(J)
    c, s = lancer(J, CAT)
    temoin('B-PREP-05-' + champ, 'reprise REFUSÉE si « %s » n\'est plus celui du premier départ (rien ne tourne, journaux intacts)' % nom,
           c == 1 and 'REPRISE REFUSÉE' in s and nom in s and mt == mtimes(J) and None not in mt, s[-300:])

# ── B-PREP-06 : sceau trafiqué ou absent ─────────────────────────────────────────────────────────────────────────
J = os.path.join(TMP, 'j06'); lancer(J, CAT)
with open(os.path.join(J, 'p0.log'), 'a', encoding='utf-8') as f: f.write('\n')
c, s = lancer(J, CAT)
temoin('B-PREP-06a', 'un journal modifié après son sceau est REFUSÉ (empreinte), on ne rejoue pas pour « réparer »', c == 1 and 'absent ou ne correspond plus' in s, s[-300:])
J = os.path.join(TMP, 'j06b'); lancer(J, CAT)
try: os.remove(os.path.join(J, 'p1.sceau.json'))
except OSError: pass
c, s = lancer(J, CAT)
temoin('B-PREP-06b', 'un sceau disparu est REFUSÉ (l\'état dit « scellée » sans preuve)', c == 1 and 'absent ou ne correspond plus' in s, s[-300:])

# ── B-PREP-07 : --recommencer ARCHIVE, n'efface pas ─────────────────────────────────────────────────────────────
J = os.path.join(TMP, 'j07'); lancer(J, CAT)
c, s = lancer(J, CAT, extra=('--recommencer',))
arch = [d for d in (os.listdir(J) if os.path.isdir(J) else []) if d.startswith('archive-')]
temoin('B-PREP-07', '--recommencer archive l\'ancien état (journaux, sceaux, registre) puis repart de zéro, conditions vertes',
       len(arch) == 1 and all(os.path.exists(os.path.join(J, arch[0], n)) for n in ('etat.json', 'p0.log', 'p0.sceau.json')) and nb(J, 0) == 1 and '✅ ⑩' in s, s[-300:])

# ── B-PREP-08 : un distant qui bouge PENDANT la passe la périme ──────────────────────────────────────────────────
J = os.path.join(TMP, 'j08')
nouveau = git('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'banc').stdout.strip()
cmd_publi = 'if [ {i} = 2 ]; then git push -q %s %s:refs/heads/master; fi; cat %s/p{i}.log' % (DISTANT, nouveau, F)
c, s = lancer(J, cmd_publi)
temoin('B-PREP-08', 'une publication concurrente pendant la passe : ④b ❌ « PASSE PÉRIMÉE »', 'PASSE PÉRIMÉE' in s and '❌ ④b' in s, s[-400:])
git('push', '-q', '--force', DISTANT, 'HEAD:refs/heads/master')

# ── B-PREP-09 : SIGTERM = arrêt PROPRE, reprise possible ────────────────────────────────────────────────────────
J = os.path.join(TMP, 'j09')
p = lancer(J, cmd_bloque, attendre=False)
pret = attendre_etat(J, lambda e: e['tranches']['1']['statut'] == 'en_cours' and e['tranches']['0']['statut'] == 'scellee')
os.killpg(p.pid, signal.SIGTERM); sortie = p.communicate(timeout=30)[0]
temoin('B-PREP-09', 'SIGTERM : code 130, tranche 1 « en cours » (rejouable), copies découpées retirées, arbre propre', pret and p.returncode == 130 and etat(J)['tranches']['1']['statut'] == 'en_cours' and propre(), sortie[-300:])

# ── B-PREP-10 : W = 1 (une à la fois) et défaut (W = K) ───────────────────────────────────────────────────────────
def intervalles(trace):
    deb, fin = {}, {}
    try: lignes = open(trace).read().splitlines()
    except OSError: lignes = []
    for l in lignes:
        q, i, t = l.split(); (deb if q == 'debut' else fin)[int(i)] = float(t)
    return sorted((deb[i], fin[i]) for i in deb if i in fin)
def chevauchement(iv): return any(iv[k][1] > iv[k + 1][0] for k in range(len(iv) - 1))
def cmd_trace(tr): return 'echo "debut {i} $(date +%%s.%%N)" >> %s; sleep 1; cat %s/p{i}.log; echo "fin {i} $(date +%%s.%%N)" >> %s' % (tr, F, tr)
J = os.path.join(TMP, 'j10'); tr1 = os.path.join(TMP, 'trace1'); c, s = lancer(J, cmd_trace(tr1), extra=('--travailleurs', '1'))
iv = intervalles(tr1)
temoin('B-PREP-10a', '--travailleurs 1 : les trois tranches tournent l\'une APRÈS l\'autre (aucun chevauchement mesuré), mêmes conditions vertes',
       len(iv) == 3 and not chevauchement(iv) and '(1 à la fois)' in s and '✅ ⑩' in s and 'équivalent séquentiel : 9876' in s, s[-300:])
J = os.path.join(TMP, 'j10b'); tr3 = os.path.join(TMP, 'trace3'); c, s = lancer(J, cmd_trace(tr3))
iv = intervalles(tr3)
temoin('B-PREP-10b', 'par défaut : K tranches, K à la fois (le comportement d\'avant) — chevauchement mesuré', len(iv) == 3 and chevauchement(iv) and '3 tranches (3 à la fois)' in s)
J = os.path.join(TMP, 'j10c'); tr2 = os.path.join(TMP, 'trace2'); c, s = lancer(J, cmd_trace(tr2), extra=('--travailleurs', '2'))
iv = intervalles(tr2)
temoin('B-PREP-10c', '--travailleurs 2 : jamais plus de deux tranches en même temps (la troisième attend)', len(iv) == 3 and max(sum(1 for a, b in iv if a <= t < b) for t, _ in iv) == 2, str(iv))

# ── B-PREP-11 : des copies découpées laissées par une session tuée n'empêchent pas le départ ─────────────────
open(part(0), 'w').write('// reste d\'une session tuée\n')
J = os.path.join(TMP, 'j11'); c, s = lancer(J, CAT)
temoin('B-PREP-11', 'une copie laissée par une session tuée est retirée avant le contrôle de l\'arbre (⓪ vert) et le départ a lieu', '✅ ⓪' in s and '✅ ⑩' in s and not os.path.exists(part(0)) and propre(), s[:300])

# ── B-PREP-13 : au PREMIER échec, plus aucune tranche n'est lancée (on ne dépense pas des heures sur une passe déjà perdue) ──────
J = os.path.join(TMP, 'j13')
rouge0 = 'if [ {i} = 0 ]; then sed "0,/^ *✅/s//  ❌/" %s/p0.log; elif [ {i} = 1 ]; then sleep 4; cat %s/p1.log; else cat %s/p{i}.log; fi' % (F, F, F)
c, s = lancer(J, rouge0, extra=('--travailleurs', '2'))
e = etat(J)['tranches']
temoin('B-PREP-13', 'une tranche en rouge arrête la distribution : la tranche 2 n\'est JAMAIS lancée (la 1, déjà en route, va au bout), « jamais jouée(s) », NON VALIDE',
       e['0']['statut'] == 'echec' and e['1']['statut'] == 'scellee' and e['2']['tentatives'] == [] and 'tranche(s) 2 jamais jouée(s)' in s, s[-400:])

# ── B-PREP-12 : un sceau qui ne dit plus la même chose que le registre est repéré À L'ARRIVÉE (⑩), pas seulement au départ ──
J = os.path.join(TMP, 'j12'); lancer(J, CAT)
sc = os.path.join(J, 'p1.sceau.json')
try:
    d = json.load(open(sc, encoding='utf-8')); d['jour_paris'] = '2000-01-01'; json.dump(d, open(sc, 'w', encoding='utf-8'))
except (OSError, ValueError): pass
c, s = lancer(J, CAT)
temoin('B-PREP-12', 'un sceau d\'un AUTRE jour de Paris que celui du registre : ⑩ ❌ « sceaux incohérents » (une passe à cheval sur deux jours n\'est pas une passe)', '❌ ⑩' in s and 'sceaux incohérents' in s and 'p1 : jour_paris' in s, s[-400:])

# ═══ B-CONT : LA CLASSIQUE PAR TRANCHES CONTIGUËS (16/12/2026) ═════════════════════════════════════════════════════
CONT = ('--contigu',)
def part_cont(J, i, champ):
    try: return etat(J)['tranches'][str(i)]['tentatives'][-1].get(champ)
    except (KeyError, IndexError): return None      # l'outil a refusé de jouer : le témoin rougit, le banc ne plante pas
def mode_passe(J):
    try: return json.load(open(os.path.join(J, 'PASSE.json'), encoding='utf-8')).get('mode')
    except (OSError, ValueError): return None
def sceau_oct(J, i): return lire_octets(os.path.join(J, 'p%d.sceau.json' % i))

# B-CONT-01 : --tranches n'en joue que certaines, et une passe INCOMPLÈTE n'a AUCUN verdict (code 4)
J = os.path.join(TMP, 'k01'); c, s = lancer(J, CAT, extra=CONT + ('--tranches', '0'))
temoin('B-CONT-01a', '--contigu --tranches 0 : seule la tranche 0 est jouée et scellée ; « PASSE INCOMPLÈTE », code 4, AUCUN verdict (ni valide ni rouge), aucun PASSE.json',
       c == 4 and 'PASSE INCOMPLÈTE : 1 tranche(s) scellée(s) sur 3' in s and statuts(J) == {0: 'scellee', 1: 'a_faire', 2: 'a_faire'} and verdict_passe(J) is None and 'VALIDE' not in s.replace('NON VALIDE', ''), s[-500:])
temoin('B-CONT-01b', 'une passe incomplète laisse l\'arbre PROPRE (copies retirées) et ne lance aucune autre tranche', propre() and nb(J, 1) == 0 and nb(J, 2) == 0)
sc0 = sceau_oct(J, 0)
c, s = lancer(J, CAT, extra=CONT)
temoin('B-CONT-02a', 'la MÊME commande sans --tranches rejoue les seules tranches 1 et 2 (la 0 garde son unique tentative et son sceau, octet pour octet)',
       nb(J, 0) == 1 and nb(J, 1) == 1 and nb(J, 2) == 1 and sceau_oct(J, 0) == sc0 != b'' and 'REPRISE : 1 tranche(s) scellée(s)' in s, s[:600])
temoin('B-CONT-02b', 'toutes les conditions parlent ⓪ ③ ④b ⑥ ⑦ ⑧ ⑨ ⑩ (9 876 identités), le total dit « PAR TRANCHES » et « classique par tranches contiguës »',
       all(('✅ ' + x) in s for x in ('⓪', '⑥', '⑦', '⑩', '⑧', '③', '④b')) and not re.search(r'^\s*❌', s, re.M) and 'les 9876 témoins attendus' in s and 'TOTAL PAR TRANCHES' in s
       and 'classique par tranches contiguës' in s and 'équivalent séquentiel : 9876' in s, s[-900:])
temoin('B-CONT-02c', 'un banc n\'est JAMAIS une preuve : verdict forcé « PASSE CLASSIQUE PAR TRANCHES NON VALIDE », code 1 ; PASSE.json dit mode « contigu »',
       c == 1 and '⛔ PASSE CLASSIQUE PAR TRANCHES NON VALIDE' in s and 'passe de banc, JAMAIS une preuve' in s and verdict_passe(J) == 'NON VALIDE'
       and mode_passe(J) == 'contigu', s[-400:])
temoin('B-CONT-02d', 'arbre PROPRE à l\'arrivée', propre())

# B-CONT-03 : les tranches tournent UNE À LA FOIS, et chacune a SA propre horloge (D031S-VIII ② exige l'heure de référence À SON DÉPART)
J = os.path.join(TMP, 'k03'); trc = os.path.join(TMP, 'trace-k03'); c, s = lancer(J, cmd_trace(trc), extra=CONT)
iv = intervalles(trc)
temoin('B-CONT-03a', 'les trois tranches tournent l\'une APRÈS l\'autre par défaut (aucun chevauchement mesuré), « 3 tranches CONTIGUËS (1 à la fois) »',
       len(iv) == 3 and not chevauchement(iv) and '3 tranches CONTIGUËS (1 à la fois)' in s and '✅ ⑩' in s, s[:400])
hor = [part_cont(J, i, 'horloge') or {} for i in range(3)]
temoin('B-CONT-03b', 'l\'horloge est RECALCULÉE au départ de CHAQUE tranche (référence 08:00 pour toutes, décalages tous différents) et inscrite dans le registre',
       all(h.get('FT_HORLOGE_REF') == '08:00' for h in hor) and len({h.get('FT_HORLOGE_DECALAGE_MS') for h in hor}) == 3, str(hor))

# B-CONT-04 : refus d'options incohérentes (rien ne tourne, aucun registre)
J = os.path.join(TMP, 'k04a'); c, s = lancer(J, CAT, extra=CONT + ('--travailleurs', '2'))
temoin('B-CONT-04a', '--contigu --travailleurs 2 : REFUSÉ (« UNE À LA FOIS »), rien ne tourne', c != 0 and 'UNE À LA FOIS' in s and not os.path.exists(os.path.join(J, 'etat.json')), s[-300:])
J = os.path.join(TMP, 'k04b'); c, s = lancer(J, CAT, extra=('--tranches', '0'))
temoin('B-CONT-04b', '--tranches sans --contigu : REFUSÉ (une passe répartie joue toutes ses tranches), rien ne tourne', c != 0 and 'ne vaut qu\'avec --contigu' in s and not os.path.exists(os.path.join(J, 'etat.json')), s[-300:])

# B-CONT-05 : la reprise exige les MÊMES coupures et le MÊME mode
J = os.path.join(TMP, 'k05'); lancer(J, CAT, extra=CONT + ('--tranches', '0'))
modifier_etat(J, lambda e: e.update({'repartition_sha256': '0' * 64}))          # les coupures ne sont plus celles du premier départ
c, s = lancer(J, CAT, extra=CONT)
temoin('B-CONT-05a', 'reprise REFUSÉE si les coupures ne sont plus celles du premier départ (une passe ne mélange pas deux découpages) : rien ne tourne', c == 1 and 'REPRISE REFUSÉE' in s and 'répartition' in s and nb(J, 1) == 0, s[-300:])
J = os.path.join(TMP, 'k05b'); lancer(J, CAT)
c, s = lancer(J, CAT, extra=CONT)
temoin('B-CONT-05b', 'un état de passe RÉPARTIE ne se reprend jamais en mode contigu (« mode » changé) : REFUSÉ', c == 1 and 'REPRISE REFUSÉE' in s and 'mode' in s, s[-300:])

# B-CONT-06 : un rouge n'est JAMAIS rejoué, et il arrête la suite ; une interruption brutale ne rejoue que la tranche inachevée
J = os.path.join(TMP, 'k06')
rouge1 = 'if [ {i} = 1 ]; then sed "0,/^ *✅/s//  ❌/" %s/p1.log; else cat %s/p{i}.log; fi' % (F, F)
c, s = lancer(J, rouge1, extra=CONT)
e = etat(J)['tranches']
temoin('B-CONT-06a', 'tranche 1 au journal falsifié : « echec », jamais scellée ; la tranche 2 n\'est JAMAIS lancée (passe arrêtée)', e['1']['statut'] == 'echec' and e['2']['tentatives'] == [] and not os.path.exists(os.path.join(J, 'p1.sceau.json')) and c == 1, s[-400:])
c2, s2 = lancer(J, CAT, extra=CONT)
temoin('B-CONT-06b', 'relancée avec une commande propre : REFUSÉE (« jamais rejouée pour avoir du vert »), tentative inchangée', c2 == 1 and 'jamais rejouée pour avoir du vert' in s2 and nb(J, 1) == 1, s2[-300:])
J = os.path.join(TMP, 'k07')
p = lancer(J, cmd_bloque, attendre=False, extra=CONT)
pret = attendre_etat(J, lambda e: e['tranches']['0']['statut'] == 'scellee' and e['tranches']['1']['statut'] == 'en_cours')
sc0 = sceau_oct(J, 0); tuer(p)
modifier_etat(J, lambda e: e['tranches']['1']['tentatives'][-1].update({'boot_id': 'ancien-demarrage'}))
c, s = lancer(J, CAT, extra=CONT)
temoin('B-CONT-07', 'tué pendant la tranche 1 : la reprise rejoue la 1 (puis la 2) et PAS la 0 (même sceau), le verdict DIT « 1 tranche rejouée, 1 redémarrage constaté »',
       pret and nb(J, 0) == 1 and nb(J, 1) == 2 and nb(J, 2) == 1 and sceau_oct(J, 0) == sc0 != b'' and 'REPRISE : 1 tranche(s) rejouée(s) après interruption, 1 redémarrage(s)' in s and '✅ ⑩' in s, s[-700:])

# B-CONT-10 : LE DÉCOUPEUR ET SON VÉRIFICATEUR sur le VRAI runner (aucun navigateur)
def node(*a, cwd=None): return run('node', *a, cwd=cwd or REPO, env=dict(os.environ, NODE_OPTIONS=''), check=False)
DEC = ['tools/decouper_passe.js', 'tests/parcours/runner.js', '3', '--contigu', 'tests/parcours/coupures-3.json']
r = node(*DEC, '--simuler'); bil = json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {}
temoin('B-CONT-10a', 'le vrai runner se coupe en 3 tranches CONTIGUËS (2 coupures croissantes), mode « contigu »', r.returncode == 0 and bil.get('mode') == 'contigu' and len(bil.get('coupures', [])) == 2 and bil['coupures'][0] < bil['coupures'][1], r.stderr[-300:])
r = node(*DEC); v = node('tools/verifier_decoupe.js', 'tests/parcours/runner.js', '3', '--contigu'); vj = json.loads(v.stdout) if v.stdout.strip() else {}
temoin('B-CONT-10b', 'les copies sont CONFORMES : rien d\'oublié, rien de doublé hors infrastructure, ordre des tranches respecté (verificateur : 0 erreur)', r.returncode == 0 and v.returncode == 0 and vj.get('erreurs') == [] and vj.get('jouees_une_fois', 0) > 800, (v.stdout + v.stderr)[-400:])
MUTJS = os.path.join(TMP, 'mut_decoupe.js')
with open(MUTJS, 'w', encoding='utf-8') as f:
    f.write("""'use strict';
const acorn=require('/opt/node-tools/node_modules/acorn'),fs=require('fs');
const [R,M]=process.argv.slice(2);
const f=(p)=>'tests/parcours/runner.part-3-'+p+'.js';
const main=(src)=>{const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',allowAwaitOutsideFunction:true});for(const st of ast.body){if(st.type!=='ExpressionStatement')continue;let e=st.expression;while(e&&e.type==='CallExpression'&&e.callee.type==='MemberExpression')e=e.callee.object;if(e&&e.type==='CallExpression'&&/FunctionExpression|ArrowFunctionExpression/.test(e.callee.type)&&e.callee.async)return e.callee.body;}};
const src=fs.readFileSync(R,'utf8');const S=main(src).body;
const edit=(p,i,txt)=>{const s=fs.readFileSync(f(p),'utf8');const T=main(s).body;fs.writeFileSync(f(p),s.slice(0,T[i].start)+txt+s.slice(T[i].end));};
const tx=(i)=>src.slice(S[i].start,S[i].end);
if(M==='oubli') edit(0,100,';');
if(M==='doublon') edit(1,700,tx(700));
if(M==='reecrite') edit(0,100,tx(100)+' ;/*reecrite*/ 0');
if(M==='ordre'){ edit(0,100,';'); edit(1,100,tx(100)); }
""")
attendu = {'oubli': '③ OUBLIÉE', 'doublon': '③ DOUBLÉE', 'reecrite': '② copie', 'ordre': '⑤ ORDRE'}
for m_, motif in attendu.items():
    node(*DEC); node(MUTJS, 'tests/parcours/runner.js', m_)
    v = node('tools/verifier_decoupe.js', 'tests/parcours/runner.js', '3', '--contigu'); vj = json.loads(v.stdout) if v.stdout.strip() else {'erreurs': ['sortie illisible']}
    temoin('B-CONT-10c-' + m_, 'le vérificateur ROUGIT (code 1, « %s ») quand une copie est faussée : %s' % (motif, {'oubli': 'instruction oubliée', 'doublon': 'instruction rejouée dans deux copies', 'reecrite': 'instruction réécrite', 'ordre': 'instruction déplacée hors de l\'ordre'}[m_]),
           v.returncode == 1 and any(motif in x for x in vj['erreurs']), (v.stdout + v.stderr)[-300:])
for i in range(3):
    try: os.remove(part(i))
    except OSError: pass

# B-CONT-11 : les REFUS du découpeur (fermé par défaut)
def refus(ancres_json, K='3'):
    ch = os.path.join(TMP, 'a.json'); open(ch, 'w', encoding='utf-8').write(ancres_json)
    r = node('tools/decouper_passe.js', 'tests/parcours/runner.js', K, '--contigu', ch, '--simuler'); return r.returncode, r.stderr
c, e = refus('{"ancres": ["./accueil_mini.js", "./profil_atypique.js"]}')
temoin('B-CONT-11a', 'une coupure qui sépare deux appels d\'un MÊME module est REFUSÉE (état du module : « éclaté entre les tranches »)', c == 3 and 'éclaté entre les tranches' in e, e)
c, e = refus('{"ancres": ["./accueil_mini.js", "./inexistant.js"]}')
temoin('B-CONT-11b', 'une ancre introuvable est REFUSÉE', c == 3 and 'ancre introuvable' in e, e)
c, e = refus('{"ancres": ["./sec_f2f3.js", "./accueil_mini.js"]}')
temoin('B-CONT-11c', 'des ancres qui ne suivent pas l\'ordre du runner sont REFUSÉES', c == 3 and 'non croissantes' in e, e)
c, e = refus('{"ancres": ["./accueil_mini.js"]}')
temoin('B-CONT-11d', 'un nombre de tranches qui n\'est pas « ancres + 1 » est REFUSÉ', c == 3 and 'K devrait valoir' in e, e)
SYN = os.path.join(TMP, 'syn'); os.makedirs(SYN)
def syn(corps_b):
    return ("'use strict';\n(async () => {\n  const t = () => {}; const PORT = 1; const ROOT = '.'; const fs = require('fs'), path = require('path'); const chromium = null;\n"
            "  const b = { close: async () => {} }; const srv = { close() {} };\n  const D031S = { debut: async () => {}, fin: async () => {} }; const _fermeNav = b.close;\n"
            "  b.close=async(...a)=>{ await D031S.fin(t); return _fermeNav(...a); };\n  { await D031S.debut(t, b, PORT, chromium); }\n  const p = {}; let compteur = 0;\n  await p.addInitScript(() => {});\n"
            "  console.log('\\n═══ BLOC A ═══'); compteur += 1; p.x = compteur;\n  await require('./m1.js').ecran(t, b, PORT);\n  await require('./m2.js').ecran(t, b, PORT);\n  console.log('\\n═══ BLOC B ═══'); %s\n"
            "  await b.close();\n  srv.close();\n  console.log('\\n════ TOTAL CROISÉ : 0 ✅ · 0 ❌ ════');\n  process.exit(0);\n})();\n") % corps_b
def syn_decoupe(corps_b):
    open(os.path.join(SYN, 'runner.js'), 'w', encoding='utf-8').write(syn(corps_b)); open(os.path.join(SYN, 'c.json'), 'w', encoding='utf-8').write('{"ancres": ["./m2.js"]}')
    r = node(os.path.join(REPO, 'tools', 'decouper_passe.js'), os.path.join(SYN, 'runner.js'), '2', '--contigu', os.path.join(SYN, 'c.json'), '--simuler'); return r.returncode, r.stderr + r.stdout
c, e = syn_decoupe("compteur += 1;")
temoin('B-CONT-12a', 'une coupure qui traverserait un ÉTAT de la chaîne (une variable de la page partagée touchée avant ET après la coupure) est REFUSÉE', c == 3 and 'la variable « compteur » est touchée' in e, e)
c, e = syn_decoupe("const q = 2; q + 1;")
temoin('B-CONT-12b', 'la MÊME structure sans état partagé à travers la coupure est ACCEPTÉE (le refus de 12a vient bien de l\'état, pas de la structure)', c == 0 and '"mode": "contigu"' in e, e)

# B-CONT-20 : le CALIBRAGE CROISÉ d'une classique par tranches (temoins.py calibrer-tranches)
def fabriquer(nom, mode, sous=None, commit=None, fin=None):
    d = os.path.join(TMP, nom); os.makedirs(d, exist_ok=True); jr = {}
    for i in range(3):
        brut = open(os.path.join(F, 'p%d.log' % i), 'rb').read()
        if sous and i == sous[0]: brut = brut.replace(sous[1].encode(), sous[2].encode(), 1)
        open(os.path.join(d, 'p%d.log' % i), 'wb').write(brut); jr['p%d.log' % i] = hashlib.sha256(brut).hexdigest()
    json.dump({'version': 1, 'mode': mode, 'commit': commit or HEAD0, 'K': 3, 'jour': '2026-12-04', 'verdict': 'VALIDE', 'verdict_hors_identites': True, 'journaux': jr}, open(os.path.join(d, 'PASSE.json'), 'w', encoding='utf-8'))
    return d
def calibrer_t(src, croix, nom_man='m.json', extra=()):
    man = os.path.join(TMP, nom_man)
    r = run(sys.executable, os.path.join(REPO, 'tools', 'temoins.py'), 'calibrer-tranches', src, '--commit', HEAD0, '--croiser', croix, '--manifeste', man, *extra, cwd=REPO, env=ENV_BASE, check=False)
    return r.returncode, r.stdout + r.stderr, man
C_OK, R_OK = fabriquer('kc', 'contigu'), fabriquer('kr', 'reparti')
c, s, man = calibrer_t(C_OK, R_OK)
mj = json.load(open(man, encoding='utf-8')) if os.path.exists(man) else {}
temoin('B-CONT-20a', 'classique par tranches + répartie du même commit, mêmes identités : le manifeste est ÉCRIT, avec ses deux sources et son mode', c == 0 and 'classique par tranches contiguës' in (mj.get('calibre') or {}).get('mode', '')
       and set((mj.get('calibre') or {}).get('sources', {})) == {'repartie', 'classique_tranches'} and sum(mj.get('passe', {}).values()) > 9000, s[-400:])
c, s, _ = calibrer_t(R_OK, R_OK, 'm2.json')
temoin('B-CONT-20b', 'une source « classique par tranches » qui n\'est pas une passe CONTIGUË est REFUSÉE', c != 0 and 'n\'est pas une classique par tranches contiguës' in s and not os.path.exists(os.path.join(TMP, 'm2.json')), s[-300:])
c, s, _ = calibrer_t(C_OK, fabriquer('kc2', 'contigu'), 'm3.json')
temoin('B-CONT-20c', 'deux sources de MÊME nature (deux classiques par tranches) ne se recoupent pas : REFUSÉ', c != 0 and 'passe RÉPARTIE' in s and not os.path.exists(os.path.join(TMP, 'm3.json')), s[-300:])
c, s, _ = calibrer_t(fabriquer('kc3', 'contigu', commit='deadbeef'), R_OK, 'm4.json')
temoin('B-CONT-20d', 'deux arbres différents ne se recoupent pas : REFUSÉ (commit)', c != 0 and 'deux arbres différents' in s and not os.path.exists(os.path.join(TMP, 'm4.json')), s[-300:])
d5 = fabriquer('kc4', 'contigu')
with open(os.path.join(d5, 'p1.log'), 'a', encoding='utf-8') as f: f.write('\n')
c, s, _ = calibrer_t(d5, R_OK, 'm5.json')
temoin('B-CONT-20e', 'un journal modifié après la passe (empreinte) est REFUSÉ', c != 0 and 'empreinte' in s and not os.path.exists(os.path.join(TMP, 'm5.json')), s[-300:])
lib = next(l for l in open(os.path.join(F, 'p1.log'), encoding='utf-8').read().split('\n') if re.match(r'^\s+✅ B-', l))
c, s, _ = calibrer_t(fabriquer('kc5', 'contigu', sous=(1, lib, lib.replace('✅ B-', '✅ B-AUTRE-', 1))), R_OK, 'm6.json')
temoin('B-CONT-20f', 'deux exécutions qui ne jouent pas les mêmes témoins (un libellé de l\'une ne se retrouve pas dans l\'autre) : REFUSÉ', c != 0 and 'ne jouent pas les mêmes témoins' in s and not os.path.exists(os.path.join(TMP, 'm6.json')), s[-400:])

shutil.rmtree(TMP, ignore_errors=True)
print('\n%d OK / %d rouge' % (ok_n, ko_n))
sys.exit(1 if ko_n else 0)
