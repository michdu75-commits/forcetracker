#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🧪 GÉNÉRATEUR DU CLONE DE TEST UX — décision de Michel du 17/10/2026 (D-084), OUTIL-CLONE-01 du 22/12/2026.

Le clone est l'environnement de test UX : une copie du CODE d'une commit/branche, STRICTEMENT séparée des
vraies données. ⛔ On ne l'édite jamais à la main : on le RÉGÉNÈRE, en une commande.

    python3 tools/clone_build.py <branche|commit>                          # mode « partage » : clone/ (même origine que la prod)
    python3 tools/clone_build.py <ref> --mode distincte --sortie <dossier>  # mode « distincte » : surcouche d'un site de test
                                                                            #   servi à la RACINE d'une AUTRE origine

Ce qu'il fait, et rien d'autre :
  · copie les fichiers de CODE (index.html, style.css, scripts chargés par index.html, manifest.json) ;
  · injecte le shim d'isolement (tools/clone_shim.js) en tête du <head> + une garde en tête de CHAQUE script ;
  · mode « partage » : réécrit les chemins statiques vers « ../ » et écrit le service worker du clone =
    PROLOGUE d'isolement + le VRAI `sw.js` du candidat, OCTET POUR OCTET (OUTIL-CLONE-01) ;
  · mode « distincte » : AUCUN chemin réécrit, AUCUN prologue : le vrai `sw.js` reste à la racine, à la portée
    racine, sur une origine qui n'est pas celle de la production (l'isolement est fait par l'origine) ;
  · réponse IA SIMULÉE pour l'import de programme (réponse figée tools/clone_ia_fixture.json, aperçu marqué
    « RÉPONSE SIMULÉE ») : ne répond qu'à l'action « importProgram » ;
  · écrit CLONE-SOURCE.json (source, mode, empreintes) ; le TAMPON ne se pose que si les bancs sont verts.
⛔ Il ne touche à AUCUN fichier de la prod.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, datetime

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(description='Générateur du clone de test')
ap.add_argument('ref', nargs='?', default='claude/ux-seance-01')
ap.add_argument('--mode', choices=['partage', 'distincte'], default='partage')
ap.add_argument('--sortie', default=None, help='dossier de la surcouche (obligatoire en mode distincte ; en mode partage : défaut clone/)')
ap.add_argument('--sans-ia-simulee', action='store_true')
ap.add_argument('--sans-banc', action='store_true', help='essais seulement : ne pose aucun tampon')
args = ap.parse_args()
REF, MODE = args.ref, args.mode
if MODE == 'distincte' and not args.sortie:
    ap.error('--mode distincte demande --sortie <dossier>')
SORTIE = os.path.abspath(args.sortie) if args.sortie else os.path.join(RACINE, 'clone')   # défaut du mode « partage » : clone/ ; --sortie sert aux bancs (mise à jour)
HOTES_PROD = ['michdu75-commits.github.io', 'forcetracker.pages.dev']   # racine de la production et de son miroir : le shim n'y cloisonne JAMAIS (fusion accidentelle sans effet) ; les sous-domaines de branche, eux, sont cloisonnés


def refus_sortie(sortie, depot):
    """Raison de refuser d'écrire dans `sortie` (qui sera effacée), ou None. Un commit de test porte CLONE-SOURCE.json à sa RACINE :
    la marque de clone seule ne suffit donc pas."""
    s, d = os.path.realpath(sortie), os.path.realpath(depot)
    if s == d or d.startswith(s.rstrip(os.sep) + os.sep):
        return 'est le dépôt lui-même ou un dossier qui le contient'
    if os.path.lexists(os.path.join(s, '.git')):
        return 'contient un .git'
    if os.path.isdir(s) and os.listdir(s) and not os.path.isfile(os.path.join(s, 'CLONE-SOURCE.json')):
        return "n'est pas vide et n'est pas un clone (pas de CLONE-SOURCE.json)"
    return None
PREFIXE_CACHES = 'cl-' if MODE == 'partage' else ''      # UNE constante (R2) : écrite dans le shim ET dans le prologue du service worker


def git(*a):
    return subprocess.run(['git', '-C', RACINE] + list(a), check=True, capture_output=True).stdout


def lire(sha, chemin):
    return git('show', '%s:%s' % (sha, chemin)).decode('utf-8')


def existe(sha, chemin):
    return subprocess.run(['git', '-C', RACINE, 'cat-file', '-e', '%s:%s' % (sha, chemin)], capture_output=True).returncode == 0


sha = git('rev-parse', REF + '^{commit}').decode().strip()
index = lire(sha, 'index.html')
scripts = re.findall(r'<script[^>]*\ssrc="([^"]+)"', index)
assert scripts and all('/' not in s and s.endswith('.js') for s in scripts), scripts
PROPRES = ['', 'index.html', 'style.css', 'manifest.json', 'sw.js'] + scripts
sw_reel = git('show', '%s:sw.js' % sha)                                   # LES OCTETS du vrai service worker du candidat
sw_texte = sw_reel.decode('utf-8')
SW_CACHE = (re.search(r"const CACHE = '(ft-v\d+)'", sw_texte) or [None, ''])[1]

# ── GARDE DE COMPATIBILITÉ : le prologue suppose que le vrai sw.js n'utilise que `caches` et `clients`.
#    Si un futur sw.js touche autre chose, l'isolement se périmerait en silence : le générateur REFUSE.
INTERDITS = ['registration', 'importScripts', 'Notification', 'showNotification', 'navigationPreload', 'indexedDB',
             "addEventListener('sync'", "addEventListener('push'", "addEventListener(\"sync\"", "addEventListener(\"push\""]
trouves = [t for t in INTERDITS if t in sw_texte]
if trouves:
    sys.exit('REFUS : le sw.js réel utilise %s — le prologue d\'isolement ne couvre pas cela (OUTIL-CLONE-01). Étendre le prologue ET le banc avant de continuer.' % trouves)

# ── PARTITION DU PRÉCACHE : une entrée de code absente du clone vient de la RACINE ; elle doit exister, et n'être qu'une des
#    familles attendues (lib/, fonts/, confidentialite.html). Le reste de la racine (images…) doit exister aussi.
i0 = sw_texte.index('const PRECACHE = ['); i1 = sw_texte.index('];', i0)
PRECACHE = re.findall(r"'(\./[^']*)'", sw_texte[i0:i1])
CODE_RE = re.compile(r'\.(?:html|js|css|json|woff2?)(?:\?|$)')
racine_code, manquants = [], []
for u in PRECACHE:
    rel = u[2:].split('?')[0]
    if rel in PROPRES:
        continue
    if not existe(sha, rel) and rel != '':
        manquants.append(rel)
    if CODE_RE.search(u) and not (rel.startswith('lib/') or rel.startswith('fonts/') or rel == 'confidentialite.html'):
        sys.exit('REFUS : le précache contient du CODE servi par la racine et non par le clone : %s (partition PRECACHE inattendue)' % rel)
    if CODE_RE.search(u):
        racine_code.append(rel)
if manquants:
    sys.exit('REFUS : entrées de précache absentes du dépôt : %s' % manquants[:5])

SOURCE = {'ref': REF, 'sha': sha, 'mode': MODE, 'genere_le': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
          'sw_cache': SW_CACHE, 'sw_sha256': hashlib.sha256(sw_reel).hexdigest(), 'prefixe_caches': PREFIXE_CACHES,
          'racine_code': sorted(set(racine_code)), 'ia_simulee': not args.sans_ia_simulee}

GARDE = ("/* 🧪 CLONE DE TEST — garde posée par tools/clone_build.py : sans isolement VÉRIFIÉ, ce script ne démarre pas. */\n"
         "if(!window.__FT_CLONE_ISOLE__){try{if(window.__FT_CLONE__){document.documentElement.innerHTML="
         "'<body style=\"font:16px system-ui,sans-serif;padding:24px;background:#111;color:#fff\">"
         "<h3>Clone de test : isolation non garantie sur ce navigateur</h3><p>'+String(window.__FT_CLONE_ECHECS__||'')+"
         "'</p><p>Le clone ne démarre pas : tes vraies données ne sont pas touchées.</p></body>';}"
         "else{document.documentElement.innerHTML='';location.replace('../');}}catch(e){}"
         "throw new Error('clone : isolation absente');}\n")


def hors_clone(url):
    """Un chemin relatif qui ne désigne pas un fichier du clone → il vit à la racine (« ../ »). Mode « distincte » : jamais."""
    if MODE != 'partage':
        return False
    if not url or re.match(r'^(#|%|[a-z][a-z0-9+.-]*:|/|\.\./)', url, re.I):   # %23 = « # » d'un SVG intégré
        return False
    return url.split('?')[0].split('#')[0].lstrip('./') not in PROPRES


def reecrire_html(h):
    return re.sub(r'(\s(?:src|href)=")([^"]*)(")', lambda m: m.group(1) + ('../' + m.group(2).lstrip('./') if hors_clone(m.group(2)) else m.group(2)) + m.group(3), h)


def reecrire_css(c):
    def f(m):
        q, u = m.group(1), m.group(2)
        return 'url(%s%s%s)' % (q, ('../' + u.lstrip('./')) if hors_clone(u) else u, q)
    return re.sub(r'url\(\s*([\'"]?)([^\'")]+)\1\s*\)', f, c)


ia = None
if not args.sans_ia_simulee:
    ia = json.load(open(os.path.join(RACINE, 'tools', 'clone_ia_fixture.json'), encoding='utf-8'))
shim = open(os.path.join(RACINE, 'tools', 'clone_shim.js'), encoding='utf-8').read()
shim = (shim.replace('__CLONE_HOTES_PROD__', json.dumps(HOTES_PROD)).replace('__CLONE_PROPRES__', json.dumps(PROPRES)).replace('__CLONE_SOURCE__', json.dumps(SOURCE))
            .replace('__CLONE_PREFIXE_CACHES__', json.dumps(PREFIXE_CACHES)).replace('__CLONE_IA_SIMULEE__', json.dumps(ia, ensure_ascii=False)))
assert '__CLONE_' not in shim

raison = refus_sortie(SORTIE, RACINE)
if raison:
    sys.exit('REFUS : %s %s — rien n\'est effacé.' % (SORTIE, raison))
if os.path.exists(SORTIE):
    shutil.rmtree(SORTIE)
os.makedirs(SORTIE)

h = reecrire_html(index)
m = re.search(r'<meta charset="[^"]*"\s*/?>', h)
assert m, 'meta charset introuvable'
h = h[:m.end()] + '\n<script>\n' + shim + '</script>' + h[m.end():]
h = re.sub(r'<title>[^<]*</title>', '<title>Force Tracker — CLONE DE TEST</title>', h, count=1)
assert h.index('<script') == m.end() + 1, 'le shim doit être le PREMIER script de la page'
open(os.path.join(SORTIE, 'index.html'), 'w', encoding='utf-8').write(h)

open(os.path.join(SORTIE, 'style.css'), 'w', encoding='utf-8').write(reecrire_css(lire(sha, 'style.css')))
for s in scripts:
    open(os.path.join(SORTIE, s), 'w', encoding='utf-8').write(GARDE + lire(sha, s))

man = json.loads(lire(sha, 'manifest.json'))
man.update({'name': 'Force Tracker — CLONE DE TEST', 'short_name': 'FT clone', 'start_url': './', 'scope': './'})
if MODE == 'partage':
    for ic in man.get('icons', []):
        ic['src'] = '../' + ic['src'].lstrip('./')
open(os.path.join(SORTIE, 'manifest.json'), 'w', encoding='utf-8').write(json.dumps(man, ensure_ascii=False, indent=2) + '\n')

# ── LE SERVICE WORKER.
#    Mode « partage » : prologue d'isolement + LE VRAI sw.js du candidat, octet pour octet (le banc le vérifie par empreinte).
#    Mode « distincte » : rien n'est écrit — le vrai sw.js de la racine est servi tel quel, à la portée racine.
PROLOGUE = r"""/* 🧪 PROLOGUE DU CLONE (généré par tools/clone_build.py, OUTIL-CLONE-01) — le service worker RÉEL du candidat suit, INCHANGÉ, octet pour octet.
   Il ne change que quatre choses : (1) tous ses tiroirs portent le préfixe du clone ; (2) les ressources hors clone sont lues à la racine
   (« ../ »), pour les chaînes du précache ET pour les REQUÊTES ; (3) il ne voit et ne supprime QUE ses tiroirs ; (4) il ne parle qu'aux
   fenêtres du clone. ⛔ ÉCHEC FERMÉ : si l'isolement n'a pas pris, il refuse de s'installer (rien n'est écrit, rien n'est effacé). */
(function(){
  const PFX = __PFX__, SCOPE = self.registration.scope, ROOT = new URL('../', SCOPE).href;
  const PROPRES = new Set(__PROPRES__);
  const RC = self.caches, RCL = self.clients;
  const mapUrl = (u) => {
    if (typeof u !== 'string') return u;
    const a = new URL(u, SCOPE);
    if (a.origin === self.location.origin && a.href.indexOf(SCOPE) === 0) {
      const rel = a.href.slice(SCOPE.length).split('?')[0];
      if (!PROPRES.has(rel)) return new URL(rel + a.search, ROOT).href;
    }
    return a.href;
  };
  const wrap = (c) => new Proxy(c, { get(t, p) {
    if (p === 'add') return (u) => t.add(mapUrl(u));
    if (p === 'addAll') return (us) => t.addAll(us.map(mapUrl));
    if (p === 'match' || p === 'delete') return (r, o) => t[p](mapUrl(r), o);
    if (p === 'put') return (r, res) => t.put(mapUrl(r), res);
    const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
  const scoped = {
    open: async (n) => wrap(await RC.open(PFX + n)),
    has: (n) => RC.has(PFX + n),
    delete: (n) => RC['delete'](PFX + n),
    keys: async () => (await RC.keys()).filter(k => k.indexOf(PFX) === 0).map(k => k.slice(PFX.length)),
    match: async (r, o) => { r = mapUrl(r); for (const k of await RC.keys()) { if (k.indexOf(PFX) !== 0) continue; const x = await (await RC.open(k)).match(r, o); if (x) return x; } }
  };
  Object.defineProperty(self, 'caches', { value: scoped, configurable: true });
  Object.defineProperty(self, 'clients', { configurable: true, value: {
    matchAll: async (o) => (await RCL.matchAll(o)).filter(c => c.url.indexOf(SCOPE) === 0),
    claim: () => RCL.claim(), get: (id) => RCL.get(id), openWindow: (u) => RCL.openWindow(u) } });
  if (self.caches === RC || caches === RC || self.clients === RCL) throw new Error('isolation non appliquée');
  const AEL = self.addEventListener.bind(self);
  self.addEventListener = function (type, fn, opts) {
    if (type !== 'fetch') return AEL(type, fn, opts);
    return AEL(type, function (e) {
      const u = new URL(e.request.url); let req = e.request;
      if (e.request.mode !== 'navigate' && u.origin === self.location.origin && u.href.indexOf(SCOPE) === 0) {
        const rel = u.href.slice(SCOPE.length).split('?')[0];
        if (!PROPRES.has(rel)) req = new Request(new URL(rel + u.search, ROOT).href, e.request);
      }
      if (req === e.request) return fn.call(this, e);
      return fn.call(this, new Proxy(e, { get(t, p) { if (p === 'request') return req; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } }));
    }, opts);
  };
})();
"""
if MODE == 'partage':
    prologue = PROLOGUE.replace('__PFX__', json.dumps(PREFIXE_CACHES)).replace('__PROPRES__', json.dumps(PROPRES))
    assert '__' not in prologue.replace('__proto__', '')
    open(os.path.join(SORTIE, 'sw.js'), 'wb').write(prologue.encode('utf-8') + sw_reel)


def empreinte():
    h = hashlib.sha256()
    for f in sorted(os.listdir(SORTIE)):
        p = os.path.join(SORTIE, f)
        if os.path.isfile(p) and f != 'CLONE-SOURCE.json':
            h.update(f.encode() + b'\0' + open(p, 'rb').read() + b'\0')
    return h.hexdigest()


def banc(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    t = re.search(r'──── (\d+ OK / \d+ rouge) ────', p.stdout)
    return (p.returncode == 0 and bool(t) and t.group(1).endswith(' 0 rouge')), (t.group(1) if t else 'INTERROMPU'), p


# ⛔ LE TAMPON : les bancs tournent sur le clone qui vient d'être généré ; s'ils ne sont pas VERTS, PAS de tampon,
#    et tools/check_regles.py refusera la livraison (condition de Michel : isolement démontré, sinon STOP).
info = dict(SOURCE, fichiers=PROPRES[1:], mode=MODE)
open(os.path.join(SORTIE, 'CLONE-SOURCE.json'), 'w', encoding='utf-8').write(json.dumps(info, ensure_ascii=False, indent=2) + '\n')
tout_vert, derniere = True, None
if not args.sans_banc:
    if MODE == 'partage':
        ok1, r1, p1 = banc(['node', os.path.join(RACINE, 'tools', 'banc_clone_isolation.js'), SORTIE])
        ok2, r2, p2 = banc(['node', os.path.join(RACINE, 'tools', 'banc_clone_sw_fidele.js'), '--mode', 'partage', '--ref', sha, '--surcouche', SORTIE])
        tout_vert = ok1 and ok2
        info.update(banc_isolation=r1 if ok1 else 'ROUGE OU INTERROMPU — clone NON vérifié', banc_sw_fidele=r2 if ok2 else 'ROUGE OU INTERROMPU — clone NON vérifié')
        derniere = (p1, p2)
    else:
        ok2, r2, p2 = banc(['node', os.path.join(RACINE, 'tools', 'banc_clone_sw_fidele.js'), '--mode', 'distincte', '--ref', sha, '--surcouche', SORTIE])
        tout_vert = ok2
        info.update(banc_isolation='sans objet (origine distincte)', banc_sw_fidele=r2 if ok2 else 'ROUGE OU INTERROMPU — clone NON vérifié')
        derniere = (p2,)
else:
    tout_vert = False
    info.update(banc_isolation='NON JOUÉ (--sans-banc)', banc_sw_fidele='NON JOUÉ (--sans-banc)')
if tout_vert:
    info.update(empreinte=empreinte())
open(os.path.join(SORTIE, 'CLONE-SOURCE.json'), 'w', encoding='utf-8').write(json.dumps(info, ensure_ascii=False, indent=2) + '\n')
print('clone généré depuis %s (%s) · mode %s · %d fichiers de code · banc d\'isolement : %s · banc service worker fidèle : %s'
      % (REF, sha[:8], MODE, len(PROPRES) - 1, info['banc_isolation'], info['banc_sw_fidele']))
if 'empreinte' not in info and not args.sans_banc:
    for p in (derniere or ()):
        print(p.stdout[-2500:] + p.stderr[-800:])
    sys.exit(1)
