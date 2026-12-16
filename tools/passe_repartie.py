#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
══════════════════════════════════════════════════════════════════════════════════════════════════════════════
 LA PASSE COMPLÈTE D-031, RÉPARTIE SUR K TRANCHES — avec SES conditions de validité — ET REPRENABLE APRÈS UNE INTERRUPTION
 ⛔⛔ PROPOSITION (OPTI-TEST-02 · FINALISATION, 23-24/10/2026 ; REPRISE PAR TRANCHES : QUALIF-REPRISE-01, 04/12/2026) — la
    reprise n'est ADOPTÉE que si Michel l'a validée (règle d'or #15). La passe officielle reste `tools/passe_valide.sh`
    (`node tests/parcours/runner.js`) en R1 → R4.

 CE QU'ELLE JOUE : EXACTEMENT les instructions du runner, aucune réécrite.
  · tools/decouper_passe.js écrit K copies `tests/parcours/runner.part-K-i.js` : chaque instruction de premier niveau
    de la fonction principale y est GARDÉE telle quelle ou remplacée par « ; ». L'infrastructure (serveur, navigateur,
    enveloppes et PREUVE du garde réseau, fermeture, ligne de total) est jouée dans CHAQUE tranche ; chaque module
    awaité dans UNE SEULE (tous ses appels ensemble) ; tout le reste (blocs du runner, page partagée, contrôles du garde
    D031S-III/IV/V/VII, contrôles de source après la fermeture) dans la tranche 0, dans l'ordre.
  · tools/verifier_decoupe.js CONTRE-VÉRIFIE les copies sans faire confiance au découpeur : rien d'oublié, rien de
    doublé hors de l'infrastructure, rien de réécrit. Un refus = rien ne tourne.
  · les tranches tournent par W à la fois (par défaut W = K : toutes en même temps, comme avant) ; chacune prouve SON garde
    réseau (D031S-I) et le revérifie à la fin (D031S-II).

 ⭐ LA REPRISE (QUALIF-REPRISE-01) — pourquoi : le conteneur redémarre sans prévenir (4 fois en 4 jours) et une passe
    interrompue ne valait RIEN (aucune ligne de total) : jusqu'à ≈ 2 h de calcul perdues. Maintenant :
  · chaque tranche qui finit PROPREMENT est SCELLÉE (`p<i>.sceau.json` : arbre, K, empreinte de la répartition, jour UTC
    ET jour de Paris, distant au départ, empreinte du journal) et inscrite au registre `etat.json` ;
  · relancer la MÊME commande dans le MÊME dossier reprend : seules les tranches NON scellées sont rejouées ;
  · ⛔ UNE REPRISE N'EST PAS UNE FAVEUR : (a) une tranche qui a fini en ROUGE ou en erreur n'est JAMAIS rejouée pour avoir
    du vert — la passe est NON VALIDE ; (b) une tranche interrompue dont le journal porte déjà un rouge, un plantage ou un
    garde non prouvé est un rouge, pas une interruption ; (c) l'arbre, le distant, la répartition ET LES DEUX JOURS doivent
    être ceux du premier départ, sinon l'état est refusé (la passe est à recommencer : `--recommencer`) — les témoins
    dépendent de la date ; (d) le verdict DIT combien de tranches ont été rejouées et si un redémarrage de la machine est
    constaté (identifiant de démarrage du noyau).
  · même sans interruption, le comportement est celui d'avant : `passe_repartie.py 3` = 3 tranches, 3 à la fois.

 LES CONDITIONS (toutes, sinon NON VALIDE) — celles de passe_valide.sh, appliquées à CHAQUE tranche, plus celles de la répartition :
  ⓪ l'arbre est PROPRE au départ (fichiers non suivis compris) — INFRA-01 : « avant/après identiques » acceptait un arbre sale
  ① chaque tranche a écrit SA ligne de total, UNIQUE et ancrée     ② chaque tranche a fini en code 0
  ③ HEAD n'a pas changé pendant la passe                           ④ le distant PROUVÉ avant ET après, le même (INFRA-02, E21 : un `fetch`
     qui échoue en silence laissait lire un origin/master périmé ; l'inconnu BLOQUE)
  ⑤ 0 rouge réel, à toute indentation, tous journaux confondus    ⑥ chaque journal se recoupe : ✅ = N annoncé, ❌ = K annoncé, et aucun
     « ⛔ MODULE … PLANTÉ », aucune « PASSE INTERROMPUE », aucun « GARDE RÉSEAU NON PROUVÉ »
  ⑦ chaque tranche porte TOUS les témoins de l'infrastructure du garde et de l'horloge (D031S-I, II et VIII), et les mêmes
  ⑧ les copies découpées ont été retirées et l'arbre de travail est revenu PROPRE (git status vide, non suivis compris)
  ⑨ LES IDENTITÉS (tools/temoins.py) : la RÉUNION des tranches, ramenée à l'équivalent séquentiel, contient chaque témoin attendu avec son
     nombre — une tranche qui n'en joue que 100 sur 2 850, ou deux qui rejouent les mêmes, n'est plus une passe (R10/R11)
  ⑩ LES SCEAUX (reprise) : toutes les tranches scellées sur le MÊME arbre, la MÊME répartition, le MÊME jour UTC et le MÊME jour de Paris,
     le même distant ; l'empreinte de chaque journal est celle du sceau

 ⚠️ CE QUI CHANGE PAR RAPPORT À LA PASSE SÉQUENTIELLE (et rien d'autre) : les témoins du garde D031S-I/II sont joués K
    fois. Le total réparti vaut donc le total séquentiel + (K−1) × (témoins du garde) ; la ligne « équivalent séquentiel »
    le retire. ⚠️ Charge machine : W navigateurs à la fois — la lancer SEULE sur la machine.
 ⭐ MODE CONTIGU (16/12/2026 — « la classique par tranches contiguës », docs/D031-ACCELEREE.md §11) : la passe CLASSIQUE ne tient plus dans la limite de 2 h d'une tâche. `--contigu` coupe le runner en K tranches
    CONSÉCUTIVES dans l'ordre d'origine (ancres de `tests/parcours/coupures-<K>.json`), jouées UNE À LA FOIS, chacune scellée ; `--tranches 0,1` n'en joue que certaines à cette invocation (relancer la MÊME
    commande ensuite) ; l'horloge est RECALCULÉE au départ de chaque tranche (le témoin D031S-VIII ② exige l'heure de référence à son départ). Même arbre, mêmes témoins, mêmes conditions ⓪–⑩. Une passe incomplète
    ne dit JAMAIS « valide » (code 4). Limite écrite : une dépendance d'ordre qui traverserait une coupure n'est plus vue (§11).
 Usage : python3 tools/passe_repartie.py [K] [dossier] [--travailleurs W] [--recommencer]   (défaut : 3, /tmp/passe-repartie, W = K)
         python3 tools/passe_repartie.py K dossier --contigu [--tranches 0,1] [--recommencer]
══════════════════════════════════════════════════════════════════════════════════════════════════════════════
"""
import collections, datetime, hashlib, json, os, re, signal, subprocess, sys, time

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(RACINE)
sys.path.insert(0, os.path.join(RACINE, 'tools'))
sys.dont_write_bytecode = True      # ⛔ jamais de tools/__pycache__ : un fichier non suivi ferait refuser l'arbre (condition ⓪)
import temoins

_pos = [a for a in sys.argv[1:] if not a.startswith('--')]
_opt = lambda nom, defaut: (sys.argv[sys.argv.index(nom) + 1] if nom in sys.argv and sys.argv.index(nom) + 1 < len(sys.argv) else defaut)
K = int(_pos[0]) if _pos else 3
J = _pos[1] if len(_pos) > 1 else '/tmp/passe-repartie'
CONTIGU = '--contigu' in sys.argv
W = int(_opt('--travailleurs', 1 if CONTIGU else K))
RECOMMENCER = '--recommencer' in sys.argv
REP = ('tests/parcours/coupures-%d.json' if CONTIGU else 'tests/parcours/repartition-%d.json') % K
NOM = 'PASSE CLASSIQUE PAR TRANCHES' if CONTIGU else 'PASSE RÉPARTIE'
MODE = 'contigu' if CONTIGU else 'reparti'
try: SEL = [int(x) for x in _opt('--tranches', '').split(',') if x != '']
except ValueError: sys.exit('--tranches attend des numéros séparés par des virgules (ex. 0,1)')
if SEL and not CONTIGU: sys.exit('--tranches ne vaut qu\'avec --contigu (une passe répartie joue toutes ses tranches)')
if CONTIGU and W != 1: sys.exit('--contigu joue les tranches UNE À LA FOIS : --travailleurs ne peut valoir que 1')
if any(i < 0 or i >= K for i in SEL): sys.exit('--tranches : numéro hors de 0..%d' % (K - 1))
RUNNER = 'tests/parcours/runner.js'
PARTS = ['tests/parcours/runner.part-%d-%d.js' % (K, i) for i in range(K)]
ETAT = os.path.join(J, 'etat.json')
RE_INFRA = re.compile(r'^\s+(✅|❌) (D031S-(?:II?|VIII) .*)$')      # + D031S-VIII : l'horloge de la passe (D-196 → D-199)
# ⛔ BANC SEULEMENT : une commande de tranche surchargée ne peut JAMAIS produire une passe valide (voir plus bas)
CMD_BANC = os.environ.get('PASSE_TRANCHE_CMD')          # ex. « cat /fixtures/p{i}.log » ; {i} = numéro de tranche, {part} = copie découpée
sh = lambda *c: subprocess.run(c, capture_output=True, text=True)
SUSPECTS = ('a PLANTÉ', 'n\'a pas pu être CHARGÉ', 'PROMESSE REJETÉE SANS', 'PASSE INTERROMPUE AVANT LA LIGNE DE TOTAL', 'GARDE RÉSEAU NON PROUVÉ', 'HORLOGE DE LA PASSE NON PROUVÉE')


def retirer_copies():
    for p in PARTS:
        try: os.remove(p)
        except OSError: pass


def etat_distant():
    """(code du fetch, sha de ls-remote, HEAD contient le distant ?) — seul `ls-remote` dit ce qu'est le distant ; le fetch apporte les objets."""
    f = sh('git', 'fetch', '-q', 'origin')
    ls = sh('git', 'ls-remote', 'origin', 'refs/heads/master')
    sha = ls.stdout.split('\t')[0].strip() if ls.returncode == 0 and ls.stdout.strip() else ''
    return f.returncode, sha, bool(sha) and sh('git', 'merge-base', '--is-ancestor', sha, 'HEAD').returncode == 0


def jours():
    """(jour UTC, jour de Paris) : les témoins dépendent de la date ; une passe à cheval sur UN des deux minuits ne mélange pas deux jours."""
    from zoneinfo import ZoneInfo
    maintenant = datetime.datetime.now(datetime.timezone.utc)
    return maintenant.date().isoformat(), maintenant.astimezone(ZoneInfo('Europe/Paris')).date().isoformat()


def boot_id():
    try:
        with open('/proc/sys/kernel/random/boot_id') as f: return f.read().strip()
    except OSError: return 'inconnu'


def sha256_fichier(chemin):
    h = hashlib.sha256()
    with open(chemin, 'rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''): h.update(bloc)
    return h.hexdigest()


def ecrire_json(chemin, obj):
    tmp = chemin + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(obj, f, ensure_ascii=False, indent=1); f.write('\n')
    os.replace(tmp, chemin)          # atomique : un redémarrage ne laisse jamais un état à moitié écrit


def journal(i): return os.path.join(J, 'p%d.log' % i)
def sceau(i): return os.path.join(J, 'p%d.sceau.json' % i)


def echec_ou_suspect(texte):
    """Un journal qui porte DÉJÀ un rouge réel, un plantage ou un garde non prouvé n'est pas une simple interruption."""
    return [x for x in SUSPECTS if x in texte] + (['un témoin ❌'] if re.search(r'^\s*❌', texte, re.M) else [])


os.makedirs(J, exist_ok=True)
retirer_copies()                    # restes d'une session interrompue (copies jetables, jamais du code) : sinon l'arbre serait « sale »
RP0 = sh('git', 'rev-parse', 'HEAD'); ARBRE = RP0.stdout.strip()
if RP0.returncode != 0 or not ARBRE:      # ⛔ INFRA-QA-01 · L0 (2ᵉ passe, défaut 5) : un git qui échoue n'est jamais « rien à signaler »
    print('  ❌ git rev-parse HEAD a échoué (code %s) : l\'arbre testé est INCONNU — refus avant de lancer la passe.' % RP0.returncode)
    print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
ST0 = sh('git', 'status', '--porcelain', '--untracked-files=all'); ETAT0 = ST0.stdout
print(('── arbre au départ : %s · %d tranches CONTIGUËS (1 à la fois) · coupures %s' % (ARBRE, K, REP)) if CONTIGU else ('── arbre au départ : %s · %d tranches (%d à la fois) · répartition %s' % (ARBRE, K, W, REP)))
if K < 2: sys.exit('K < 2 : c\'est la passe séquentielle — utiliser tools/passe_valide.sh')
if W < 1 or W > K: sys.exit('--travailleurs doit être compris entre 1 et K')
if ST0.returncode != 0 or ETAT0.strip():
    print('  ❌ ⓪ L\'ARBRE N\'EST PAS PROPRE au départ (code git %s) : la passe décrirait autre chose que le commit.' % ST0.returncode)
    print('\n'.join('       ' + l for l in ETAT0.splitlines()[:5]))
    print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
RC0, DIST0, CONTENU0 = etat_distant()
if RC0 != 0 or not DIST0 or not CONTENU0:
    print('  ❌ ④a DISTANT NON PROUVÉ ou HEAD EN RETARD avant la passe (fetch code %s, ls-remote \'%s\', contenu dans HEAD : %s) — on ne lit pas un distant périmé.' % (RC0, DIST0 or '—', CONTENU0))
    print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
try: SHA_REP = sha256_fichier(REP)
except OSError: SHA_REP = None
JOUR_UTC, JOUR_PARIS = jours(); BOOT = boot_id()

# ── LE REGISTRE : nouveau, ou REPRIS (et alors rigoureusement le même) ──────────────────────────────────────────────
def neuf():
    return {'version': 1, 'mode': MODE, 'arbre': ARBRE, 'K': K, 'repartition_sha256': SHA_REP, 'jour_utc': JOUR_UTC, 'jour_paris': JOUR_PARIS, 'distant': DIST0,
            'debut': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'tranches': {str(i): {'statut': 'a_faire', 'tentatives': []} for i in range(K)}}

etat = None
if os.path.exists(ETAT) and not RECOMMENCER:
    try:
        with open(ETAT, encoding='utf-8') as f: etat = json.load(f)
    except (OSError, ValueError):
        print('  ❌ le registre %s est illisible : état INCONNU, l\'inconnu BLOQUE (relancer avec --recommencer pour repartir de zéro).' % ETAT)
        print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
    raisons = [n for n, a, b in (('arbre', etat.get('arbre'), ARBRE), ('nombre de tranches', etat.get('K'), K), ('mode', etat.get('mode', 'reparti'), MODE), ('répartition', etat.get('repartition_sha256'), SHA_REP),
                                  ('distant', etat.get('distant'), DIST0), ('jour UTC', etat.get('jour_utc'), JOUR_UTC), ('jour de Paris', etat.get('jour_paris'), JOUR_PARIS))
               if a != b]
    if raisons:
        print('  ❌ ⑩ REPRISE REFUSÉE : l\'état du premier départ n\'est plus le même (%s). Une reprise ne mélange jamais deux arbres, deux répartitions, deux jours ni deux états du distant.' % ', '.join(raisons))
        print('     → la passe est à RECOMMENCER : relancer avec --recommencer (l\'ancien état est archivé, pas effacé).')
        print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
    reprises = 0
    for i in range(K):
        t = etat['tranches'][str(i)]
        if t['statut'] == 'scellee':
            try:
                s = json.load(open(sceau(i), encoding='utf-8'))
                if s.get('journal_sha256') != sha256_fichier(journal(i)): raise ValueError('empreinte')
            except (OSError, ValueError):
                print('  ❌ ⑩ le sceau de la tranche %d est absent ou ne correspond plus à son journal : on ne rejoue pas pour réparer, la passe est à RECOMMENCER (--recommencer).' % i)
                print('⛔ ' + NOM + ' NON VALIDE — refus AVANT de lancer la passe.'); sys.exit(1)
        elif t['statut'] == 'en_cours':           # le processus qui la jouait est mort avec le conteneur
            texte = temoins.lire(journal(i)) if os.path.exists(journal(i)) else ''
            suspects = echec_ou_suspect(texte)
            t['tentatives'][-1].update({'fin': None, 'code': None, 'redemarrage_constate': t['tentatives'][-1].get('boot_id') != BOOT, 'suspects': suspects})
            if suspects:
                t['statut'] = 'echec'
                print('  ❌ tranche %d interrompue MAIS son journal porte déjà : %s — ce n\'est pas une interruption propre, c\'est un rouge (jamais rejoué pour avoir du vert).' % (i, ', '.join(suspects)))
            else:
                t['statut'] = 'a_faire'; reprises += 1
                if os.path.exists(journal(i)): os.replace(journal(i), os.path.join(J, 'p%d.tentative%d.log' % (i, len(t['tentatives']))))
    print('── REPRISE : %d tranche(s) scellée(s), %d à rejouer après interruption, %d jamais jouée(s)' % (
        sum(1 for i in range(K) if etat['tranches'][str(i)]['statut'] == 'scellee'), reprises, sum(1 for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire' and not etat['tranches'][str(i)]['tentatives'])))
else:
    if os.path.exists(ETAT):          # --recommencer : on ARCHIVE, on n'efface pas
        arch = os.path.join(J, 'archive-%s' % datetime.datetime.now().strftime('%Y%m%d-%H%M%S')); os.makedirs(arch)
        for nom in os.listdir(J):
            if nom != os.path.basename(arch) and not nom.startswith('archive-'): os.replace(os.path.join(J, nom), os.path.join(arch, nom))
    etat = neuf()
if any(etat['tranches'][str(i)]['statut'] == 'echec' for i in range(K)):
    ecrire_json(ETAT, etat)
    print('⛔ ' + NOM + ' NON VALIDE — une tranche a fini en rouge ou en erreur : elle n\'est jamais rejouée pour avoir du vert. Corriger la cause, puis --recommencer.'); sys.exit(1)
ecrire_json(ETAT, etat)

d = sh('node', 'tools/decouper_passe.js', RUNNER, str(K), '--contigu', REP) if CONTIGU else sh('node', 'tools/decouper_passe.js', RUNNER, str(K), REP)
if d.returncode != 0:
    retirer_copies(); print(d.stderr.strip()); print('⛔ ' + NOM + ' NON VALIDE — découpe refusée (structure du runner inconnue) : utiliser tools/passe_valide.sh'); sys.exit(1)
v = sh('node', 'tools/verifier_decoupe.js', RUNNER, str(K), *(['--contigu'] if CONTIGU else []))
if v.returncode != 0:
    retirer_copies(); print(v.stdout[-2000:]); print('⛔ ' + NOM + ' NON VALIDE — copies découpées NON CONFORMES'); sys.exit(1)
A_JOUER = [i for i in range(K) if etat['tranches'][str(i)]['statut'] == 'a_faire' and (not SEL or i in SEL)]
print('── découpe acceptée et contre-vérifiée ; la passe tourne (%d tranche(s) à jouer, %d à la fois)…' % (len(A_JOUER), W))
# ⏱️ L'HORLOGE DE LA PASSE (D-196 → D-199) : déclarée UNE fois, héritée par les K processus (et leurs enfants, par la garde) — jamais recalculée par processus, sinon ils ne verraient pas le même « maintenant ».
#    Par défaut VIRTUELLE : 08 h 00 de Paris à la date réelle du lancement (FT_HORLOGE_REF=HH:MM pour un autre régime) ; FT_HORLOGE=reel : le comportement d'avant. HEURE RÉELLE de lancement ≠ HEURE VIRTUELLE de référence.
_h = subprocess.run(['node', 'tests/_horloge.js', '--json'], capture_output=True, text=True, env=dict(os.environ, NODE_OPTIONS=''))
try: HORLOGE = json.loads(_h.stdout) if _h.returncode == 0 else {}
except ValueError: HORLOGE = {}
if not HORLOGE or not ('FT_HORLOGE_DECALAGE_MS' in HORLOGE or HORLOGE.get('FT_HORLOGE') == 'reel'):
    print('⛔ horloge de la passe : le lanceur n\'a RIEN déclaré (ni décalage, ni FT_HORLOGE=reel) — une passe à l\'heure réelle ne doit jamais l\'être en silence · %s' % (_h.stderr.strip() or _h.stdout.strip() or 'aucune sortie'))
    retirer_copies(); sys.exit(2)
os.environ.update(HORLOGE)
_hrl = datetime.datetime.now(datetime.timezone.utc)
print('── horloge VIRTUELLE : les tests voient %s (heure de Paris, date réelle) · heure RÉELLE de lancement %s UTC · fuseau Europe/Paris' % (HORLOGE['FT_HORLOGE_REF'], _hrl.strftime('%H:%M')) if 'FT_HORLOGE_DECALAGE_MS' in HORLOGE
      else '── horloge RÉELLE (FT_HORLOGE=reel) : heure RÉELLE de lancement %s UTC — créneau d\'exploitation du §5 applicable' % _hrl.strftime('%H:%M'))
T0 = time.time(); en_cours = {}; arret = []


def terminer_proprement(signum, _frame):
    for pr, f, _ in en_cours.values():
        try: pr.kill()
        except OSError: pass
    for i in en_cours:
        etat['tranches'][str(i)]['statut'] = 'en_cours'          # le registre dit la vérité : inachevée, donc rejouable à la reprise
    ecrire_json(ETAT, etat); retirer_copies()
    print('\n⛔ passe interrompue (signal %s) : reprendre en relançant la MÊME commande.' % signum); sys.exit(130)
signal.signal(signal.SIGTERM, terminer_proprement); signal.signal(signal.SIGINT, terminer_proprement)


def lancer(i):
    t = etat['tranches'][str(i)]
    t['statut'] = 'en_cours'; t['tentatives'].append({'debut': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'boot_id': BOOT})
    ecrire_json(ETAT, etat)
    f = open(journal(i), 'w', encoding='utf-8')
    cmd = CMD_BANC.format(i=i, part=PARTS[i]) if CMD_BANC else None
    # ⛔ LA TRANCHE SEULE : son code de sortie est lu directement, jamais celui d'un tube
    env = None
    if CONTIGU:      # ⏱️ l'horloge est RECALCULÉE au départ de CHAQUE tranche : le témoin D031S-VIII ② exige que la tranche voie l'heure de référence À SON DÉPART (une tranche lancée 50 min après la première, avec l'ancien décalage, l'échouerait)
        # ⛔ _horloge.js est IDEMPOTENT : si le décalage est déjà déclaré dans l'environnement, il le REDONNE. Pour une nouvelle tranche on retire donc le décalage et le lancement réel hérités (on garde la RÉFÉRENCE et le mode)
        hh = subprocess.run(['node', 'tests/_horloge.js', '--json'], capture_output=True, text=True,
                            env=dict({k: v for k, v in os.environ.items() if k not in ('FT_HORLOGE_DECALAGE_MS', 'FT_HORLOGE_LANCEMENT_REEL_MS')}, NODE_OPTIONS=''))
        try: hj = json.loads(hh.stdout) if hh.returncode == 0 else {}
        except ValueError: hj = {}
        if not hj or not ('FT_HORLOGE_DECALAGE_MS' in hj or hj.get('FT_HORLOGE') == 'reel'): sys.exit('⛔ horloge de la tranche %d : calcul impossible — l\'inconnu BLOQUE' % i)
        t['tentatives'][-1]['horloge'] = {k: hj.get(k) for k in ('FT_HORLOGE_REF', 'FT_HORLOGE_DECALAGE_MS', 'FT_HORLOGE', 'TZ')}; ecrire_json(ETAT, etat)
        env = dict(os.environ, **hj)
    pr = subprocess.Popen(cmd, shell=True, stdout=f, stderr=subprocess.STDOUT, env=env) if cmd else subprocess.Popen(['node', PARTS[i]], stdout=f, stderr=subprocess.STDOUT, env=env)
    en_cours[i] = (pr, f, time.time())


def clore(i, code):
    pr, f, d0 = en_cours.pop(i); f.close()
    t = etat['tranches'][str(i)]; tent = t['tentatives'][-1]
    texte = temoins.lire(journal(i)); a = temoins.analyser(texte)
    ok_i, _ = temoins.conditions(a, None, epreuve=True)
    propre = code == 0 and ok_i and len(a['totaux']) == 1 and not echec_ou_suspect(texte)
    tent.update({'fin': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'code': code, 'secondes': round(time.time() - d0, 1)})
    if propre:
        ecrire_json(sceau(i), {'version': 1, 'commit': ARBRE, 'K': K, 'tranche': i, 'repartition_sha256': SHA_REP, 'jour_utc': JOUR_UTC, 'jour_paris': JOUR_PARIS,
                               'distant': DIST0, 'boot_id': BOOT, 'journal_sha256': sha256_fichier(journal(i)), 'code': code, 'total': list(a['totaux'][0])})
        t['statut'] = 'scellee'
    else:
        t['statut'] = 'echec'; arret.append(i)           # rouge ou erreur : jamais rejoué pour avoir du vert
    ecrire_json(ETAT, etat)


file_ = list(A_JOUER)
while file_ or en_cours:
    while file_ and len(en_cours) < W and not arret: lancer(file_.pop(0))
    for i in list(en_cours):
        code = en_cours[i][0].poll()
        if code is not None: clore(i, code)
    if arret and not en_cours: break
    time.sleep(0.5 if CMD_BANC else 2)
duree = (time.time() - T0) / 60
retirer_copies()
if CONTIGU and not arret and any(etat['tranches'][str(i)]['statut'] != 'scellee' for i in range(K)):       # une passe incomplète n'a AUCUN verdict : ni valide, ni périmée, ni rouge
    ecrire_json(ETAT, etat)
    print('\n⏸️  PASSE INCOMPLÈTE : %d tranche(s) scellée(s) sur %d (%.1f min dans cette invocation) — relancer la MÊME commande pour jouer les autres ; AUCUN verdict.' % (sum(1 for i in range(K) if etat['tranches'][str(i)]['statut'] == 'scellee'), K, duree))
    sys.exit(4)

ok = True
print('\n══════ LES CONDITIONS (%s, %d tranches, %.1f min dans cette session) ══════' % ('classique par tranches contiguës' if CONTIGU else 'passe répartie', K, duree))
print('  ✅ ⓪ arbre propre au départ · ✅ ④a distant joint, à %s, et HEAD le contient — avant la passe' % DIST0)
if arret:
    print('  ❌ ② tranche(s) %s : fini en rouge, en erreur ou sans ligne de total — jamais rejouée(s) pour avoir du vert' % ', '.join(map(str, arret))); ok = False
manquantes = [i for i in range(K) if etat['tranches'][str(i)]['statut'] != 'scellee' and i not in arret]
if manquantes:
    print('  ❌ tranche(s) %s jamais jouée(s) (passe arrêtée au premier échec)' % ', '.join(map(str, manquantes))); ok = False
lisibles = [i for i in range(K) if os.path.exists(journal(i))]
journaux = [temoins.lire(journal(i)) if os.path.exists(journal(i)) else '' for i in range(K)]
analyses = [temoins.analyser(s) for s in journaux]
totaux = []
for i, a in enumerate(analyses):
    ok_i, lignes_i = temoins.conditions(a, None, epreuve=True)      # ① unique et ancré · ⑤ 0 rouge · ⑥ ✅ = N, ❌ = K (l'identité se juge sur la RÉUNION, ⑨)
    print('\n'.join(('  [p%d] ' % i + l.strip()) if l.strip() else l for l in lignes_i if '⑦' not in l))
    ok = ok and ok_i
    if len(a['totaux']) == 1: totaux.append(a['totaux'][0])
for i in range(K):
    c = (etat['tranches'][str(i)]['tentatives'] or [{}])[-1].get('code')
    if c == 0: print('  ✅ ② p%d : terminé correctement (code 0)' % i)
    else: print('  ❌ ② p%d : code %s' % (i, c)); ok = False
MAINTENANT = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if MAINTENANT == ARBRE: print('  ✅ ③ HEAD inchangé : l\'arbre testé est celui d\'aujourd\'hui (%s)' % ARBRE)
else: print('  ❌ ③ L\'ARBRE A CHANGÉ pendant la passe : %s → %s' % (ARBRE, MAINTENANT)); ok = False
RC1, DIST1, _ = etat_distant()
if RC1 == 0 and DIST1 and DIST1 == DIST0: print('  ✅ ④b aucune publication concurrente : le distant est resté à %s pendant toute la passe' % DIST1)
else: print('  ❌ ④b PUBLICATION CONCURRENTE OU DISTANT NON PROUVÉ — avant %s · après %s (fetch code %s) : PASSE PÉRIMÉE' % (DIST0, DIST1 or '—', RC1)); ok = False
mauvais = [(i, x) for i, s in enumerate(journaux) for x in SUSPECTS if x in s]
if not mauvais: print('  ✅ ⑥ aucun plantage, aucune interruption, garde prouvé dans chaque tranche')
else: print('  ❌ ⑥ %s' % ' · '.join('p%d : %s' % m for m in mauvais)); ok = False
infra = [collections.Counter(m.groups() for m in map(RE_INFRA.match, s.splitlines()) if m) for s in journaux]
if infra[0] and all(x == infra[0] for x in infra) and all(v == '✅' for (v, _) in infra[0]):
    print('  ✅ ⑦ chaque tranche porte les %d témoins du garde et de l\'horloge (D031S-I, II et VIII), tous verts' % sum(infra[0].values()))
else: print('  ❌ ⑦ infrastructure du garde différente ou rouge selon les tranches : %s' % [sum(x.values()) for x in infra]); ok = False
# ⑩ LES SCEAUX : une reprise n'est valable que si TOUT ce qui rend deux tranches comparables est resté pareil
sceaux, incoh = [], []
for i in range(K):
    try: sceaux.append(json.load(open(sceau(i), encoding='utf-8')))
    except (OSError, ValueError): sceaux.append(None); incoh.append('p%d : sceau absent' % i)
for i, s in enumerate(sceaux):
    if not s: continue
    for cle_, attendu in (('commit', ARBRE), ('K', K), ('repartition_sha256', SHA_REP), ('jour_utc', JOUR_UTC), ('jour_paris', JOUR_PARIS), ('distant', DIST0)):
        if s.get(cle_) != attendu: incoh.append('p%d : %s' % (i, cle_))
    if os.path.exists(journal(i)) and s.get('journal_sha256') != sha256_fichier(journal(i)): incoh.append('p%d : empreinte du journal' % i)
JOUR_FIN = jours()
if JOUR_FIN != (JOUR_UTC, JOUR_PARIS): incoh.append('le jour a changé pendant la passe (%s/%s → %s/%s)' % (JOUR_UTC, JOUR_PARIS, JOUR_FIN[0], JOUR_FIN[1]))
rejouees = sum(1 for i in range(K) if len(etat['tranches'][str(i)]['tentatives']) > 1)
redem = sum(1 for i in range(K) for tt in etat['tranches'][str(i)]['tentatives'] if tt.get('redemarrage_constate'))
if not incoh:
    print('  ✅ ⑩ sceaux : %d tranches scellées sur le même arbre, la même répartition, le même jour (UTC %s · Paris %s) et le même distant' % (K, JOUR_UTC, JOUR_PARIS))
    if rejouees: print('     · REPRISE : %d tranche(s) rejouée(s) après interruption, %d redémarrage(s) de la machine constaté(s) (identifiant de démarrage du noyau changé)' % (rejouees, redem))
else: print('  ❌ ⑩ sceaux incohérents : %s' % ' · '.join(incoh)); ok = False
ok_pre = ok      # tout sauf ⑨ (identités) et ⑧ (arbre final) — repris plus bas pour `verdict_hors_identites`
fusion, anomalies = temoins.fusion_repartie(analyses)
ok_id, lignes_id = temoins.identites(fusion, temoins.charger_manifeste())
print('\n'.join(l.replace('⑦', '⑨') for l in lignes_id)); ok = ok and ok_id
for x in anomalies: print('  ·  ⑨ (info, ⑦ tranche) %s' % x)      # l'asymétrie d'infrastructure est jugée par ⑦, une seule fois
FIN = sh('git', 'status', '--porcelain', '--untracked-files=all')
# ⛔ le `git status` FINAL doit lui-même RÉUSSIR (défaut 5 : un échec — code 128, sortie vide — ressemblait à « arbre propre » et la passe était déclarée valide)
if FIN.returncode == 0 and FIN.stdout == ETAT0 and not any(os.path.exists(p) for p in PARTS): print('  ✅ ⑧ copies découpées retirées, arbre de travail PROPRE à l\'arrivée')
elif FIN.returncode != 0: print('  ❌ ⑧ `git status` FINAL en échec (code %s) : l\'état final de l\'arbre est INCONNU — l\'inconnu BLOQUE' % FIN.returncode); ok = False
else: print('  ❌ ⑧ l\'arbre de travail a changé pendant la passe (git status, fichiers non suivis compris)'); ok = False
ok_hors_identites = ok_pre and FIN.returncode == 0 and FIN.stdout == ETAT0 and not any(os.path.exists(p) for p in PARTS)
if totaux and len(totaux) == K:
    G = sum(infra[0].values()); T = (sum(a for a, _ in totaux), sum(b for _, b in totaux))
    print('\n  TOTAL %s : %d ✅ · %d ❌ (%d tranches) — équivalent séquentiel : %d ✅ · %d ❌ (le garde, %d témoins, compté une fois)'
          % ('PAR TRANCHES' if CONTIGU else 'RÉPARTI', T[0], T[1], K, T[0] - (K - 1) * G, T[1], G))
if CMD_BANC:                         # ⛔ une commande de tranche surchargée = une passe de BANC : jamais une preuve
    print('  ⚠️  COMMANDE DE TRANCHE SURCHARGÉE (PASSE_TRANCHE_CMD) : passe de banc, JAMAIS une preuve — verdict forcé NON VALIDE.'); ok = False; ok_hors_identites = False
def horloge_meta():
    """⏱️ L'horloge de CETTE passe, pour PASSE.json : heure RÉELLE de lancement et de fin (Paris) ≠ heure VIRTUELLE de référence, décalage, fuseau, versions RÉELLES de Playwright et du navigateur
    (lues dans le journal du processus 0, pas supposées). ⛔ Ne doit JAMAIS faire planter la fin de la passe : en cas de défaut, on note l'erreur au lieu de perdre le verdict."""
    try:
        v = re.search(r'versions réelles : Playwright (\S+) \(voie (\S+)\) · navigateur (\S+) · Node (\S+) · package.json épingle Playwright (\S+)', open(os.path.join(J, 'p0.log'), encoding='utf-8').read())
        try: import zoneinfo; paris = lambda ts: datetime.datetime.fromtimestamp(ts, datetime.timezone.utc).astimezone(zoneinfo.ZoneInfo('Europe/Paris')).strftime('%Y-%m-%d %H:%M')
        except Exception: paris = lambda ts: datetime.datetime.fromtimestamp(ts, datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
        return {'mode': 'virtuelle' if 'FT_HORLOGE_DECALAGE_MS' in HORLOGE else 'réelle', 'heure_virtuelle_reference': HORLOGE.get('FT_HORLOGE_REF'),
                'decalage_ms': int(HORLOGE['FT_HORLOGE_DECALAGE_MS']) if 'FT_HORLOGE_DECALAGE_MS' in HORLOGE else 0, 'fuseau': HORLOGE.get('TZ', 'machine'),
                'lancement_reel_paris': paris(T0), 'fin_reelle_paris': paris(T0 + duree * 60),
                'versions': dict(zip(('playwright', 'voie', 'navigateur', 'node', 'epingle_ci'), v.groups())) if v else None}
    except Exception as e:
        return {'erreur': '%s: %s' % (type(e).__name__, e)}


def provenance(verdict):
    """La provenance de CETTE passe, écrite à côté de ses journaux (hors dépôt) : c'est ce que `temoins.py calibrer --croiser` lit comme SOURCE INDÉPENDANTE
    (commit, K, verdict de toutes les conditions sauf les identités — qu'elle n'a pas encore de manifeste pour juger —, empreinte de chaque journal)."""
    try:
        horloge = horloge_meta()
        meta = {'version': 1, 'mode': MODE, 'commit': ARBRE, 'K': K, 'jour': temoins.jour_passe().isoformat(), 'verdict': verdict, 'verdict_hors_identites': bool(ok_hors_identites), 'horloge': horloge,
                'reprises': rejouees, 'redemarrages_constates': redem,
                'journaux': {'p%d.log' % i: hashlib.sha256(open(journal(i), 'rb').read()).hexdigest() for i in range(K) if os.path.exists(journal(i))}}
        ecrire_json(os.path.join(J, 'PASSE.json'), meta)
    except OSError as e:
        print('  ⚠️  PASSE.json non écrit (%s) : cette passe ne pourra pas servir de source de calibrage.' % e)
print()
provenance('VALIDE' if ok else 'NON VALIDE')
if ok: print('⭐ ' + NOM + ' VALIDE — le push peut être préparé (poser le numéro de version MAINTENANT).'); sys.exit(0)
print('⛔ ' + NOM + ' NON VALIDE — aucun feu vert. ' + ('Une tranche rouge n\'est jamais rejouée pour avoir du vert : corriger la cause, puis --recommencer.' if CONTIGU else 'En cas de rouge ou de plantage : le confirmer par tools/passe_valide.sh (séquentielle).')); sys.exit(1)
