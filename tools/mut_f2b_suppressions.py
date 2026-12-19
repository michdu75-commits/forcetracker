#!/usr/bin/env python3
"""Contrôle négatif de B-F2B (F2-B serveur, 19/12/2026) : chaque mutant de Code.js DOIT faire rougir `tools/banc_f2b_suppressions.js`.
Les mutants sont tués par le COMPORTEMENT (F2B_SANS_Z14=1 : la comparaison d'octets avec master ne compte pas).
Usage : python3 tools/mut_f2b_suppressions.py [N,N,…]   (numéros de mutants ; sans argument : tous)"""
import os, shutil, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COPIES = ('Code.js', 'tests/_garde_reseau.js', 'tests/parcours/nut_secu_p1.js', 'tests/parcours/f2b_suppressions_serveur.js', 'tests/parcours/f2b_avant.js',
          'tools/banc_f2b_suppressions.js', 'tools/nut_serveur_proc.js', 'tools/aide_restauration_v4.js')
RE = '/^[0-9A-Za-z_-]{1,64}$/'
M = [
    ("fusion : plus petit d au lieu du plus grand", "      if (d > par[i].d) par[i].d = d;", "      if (d < par[i].d) par[i].d = d;"),
    ("fusion : plus petit r au lieu du plus grand", "      if (r > par[i].r) par[i].r = r;", "      if (r < par[i].r) par[i].r = r;"),
    ("supprimée ssi d >= r (égalité supprimée) dans _sessSupprActive_", "if (e && e.i === i) return (+e.d || 0) > (+e.r || 0); }", "if (e && e.i === i) return (+e.d || 0) >= (+e.r || 0); }"),
    ("supprimée ssi d >= r dans _sessSupprAppliquer_", "if (e && (+e.d || 0) > (+e.r || 0)) { actifs[e.i] = true; nb++; }", "if (e && (+e.d || 0) >= (+e.r || 0)) { actifs[e.i] = true; nb++; }"),
    ("borne supprimée (aucune limite)", "var SESS_SUPPR_MAX_ = 5000;", "var SESS_SUPPR_MAX_ = 1e9;"),
    ("borne : les identités neuves au-delà sont enregistrées quand même", "if (neuf && ordre.length >= SESS_SUPPR_MAX_) { refusees++; return; }", "if (neuf && ordre.length >= SESS_SUPPR_MAX_) { refusees++; }"),
    ("regex d'identité élargie (65)", "var SESS_SUPPR_ID_RE_ = " + RE + ";", "var SESS_SUPPR_ID_RE_ = /^[0-9A-Za-z_-]{1,65}$/;"),
    ("regex d'identité sans borne de longueur ni de jeu de caractères", "var SESS_SUPPR_ID_RE_ = " + RE + ";", "var SESS_SUPPR_ID_RE_ = /^.+$/;"),
    ("identité : un id vide ne retombe plus sur ts", "var v = (s.id != null && s.id !== '') ? s.id : s.ts;", "var v = s.id != null ? s.id : s.ts;"),
    ("identité : ts seul jamais utilisé", "var v = (s.id != null && s.id !== '') ? s.id : s.ts;", "var v = s.id;"),
    ("instant dans plus de 24 h accepté", "return n > maintenant + 86400000 ? 0 : n;", "return n;"),
    ("retrait AVANT l'union supprimé (la séance revient)", "      const app = _sessSupprAppliquer_(existing.sessions, fus.liste);\n      if (app.retirees) { existing.sessions = app.liste; _supprRetirees = app.retirees; }", "      const app = { retirees: 0 };"),
    ("clé de registre créée même sans registre", "if (fus.liste.length || regAvant.length) existing.sessSupprimees = fus.liste;", "existing.sessSupprimees = fus.liste;"),
    ("le registre du serveur est ignoré (seul le reçu compte)", "  prendre(existant, false); prendre(recu, true);", "  prendre(recu, true);"),
    ("loadProfile (doGet) ne filtre plus", "      sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,", "      sessions:       data.sessions || [],"),
    ("loadProfile (doPost) ne filtre plus", "\n    sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,", "\n    sessions:       data.sessions || [],"),
    ("capacité non annoncée", "  obj.capSessSupprimees = true;", "  obj.capSessSupprimees = false;"),
    ("tri du registre retiré (dépend de l'ordre d'arrivée)", "  var liste = ordre.slice().sort().map(function(i) {", "  var liste = ordre.slice().map(function(i) {"),
    ("entrée avec seulement r jetée", "      if (!d && !r) return;", "      if (!d) return;"),
    ("nombre non accepté comme identité", "var i = (typeof e.i === 'string' || typeof e.i === 'number') ? String(e.i) : '';\n      if (!SESS_SUPPR_ID_RE_.test(i)) return;", "var i = (typeof e.i === 'string') ? String(e.i) : '';\n      if (!SESS_SUPPR_ID_RE_.test(i)) return;"),
    ("dictionnaire avec prototype", "var maintenant = Date.now(), par = Object.create(null), ordre = [], refusees = 0;", "var maintenant = Date.now(), par = {}, ordre = [], refusees = 0;"),
    ("accusé : séances retirées toujours 0", "return { liste: liste, retirees: sessions.length - liste.length };", "return { liste: liste, retirees: 0 };"),
    ("registre illisible traité comme vide : il EFFACE le registre du serveur", "if (fus.liste.length || regAvant.length) existing.sessSupprimees = fus.liste;", "existing.sessSupprimees = Array.isArray(body.sessSupprimees) ? fus.liste : [];"),
    ("séance sans identité retirée par erreur", "var liste = sessions.filter(function(s) { var i = _sessSupprId_(s); return !(i && actifs[i]); });", "var liste = sessions.filter(function(s) { var i = _sessSupprId_(s); return !(actifs[i] || !i); });"),
    ("seules les séances reçues sont filtrées (celles de la base restent)", "      const app = _sessSupprAppliquer_(existing.sessions, fus.liste);", "      const app = _sessSupprAppliquer_(body.sessions, fus.liste);"),
]

def main():
    voulus = None
    if len(sys.argv) > 1:
        voulus = {int(x) for x in sys.argv[1].split(',')}
    src = open(os.path.join(RACINE, 'Code.js'), encoding='utf-8').read()
    rates = []
    with tempfile.TemporaryDirectory() as d:
        for rel in COPIES:
            dst = os.path.join(d, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
            if os.path.exists(os.path.join(RACINE, rel)): shutil.copy(os.path.join(RACINE, rel), dst)
        # les modules requis par nut_secu_p1 (même motif que mut_f2_seances_union.py) : on copie tests/ et tools/ utiles en bloc
        for rel in ('tests', 'tools', 'package.json'):
            a = os.path.join(RACINE, rel)
            if os.path.isdir(a):
                shutil.copytree(a, os.path.join(d, rel), dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__', 'node_modules', 'clone', '*.pdf'))
        n_jouees = 0
        for k, (nom, avant, apres) in enumerate(M, 1):
            if voulus and k not in voulus: continue
            if src.count(avant) != 1:
                rates.append("mutant %d sans prise (ou ambigu, %d occurrences) : %s" % (k, src.count(avant), nom)); continue
            open(os.path.join(d, 'Code.js'), 'w', encoding='utf-8').write(src.replace(avant, apres, 1))
            env = dict(os.environ, F2B_SANS_Z14='1', F2B_RACINE_GIT=RACINE)
            r = subprocess.run(['node', 'tools/banc_f2b_suppressions.js'], cwd=d, capture_output=True, text=True, timeout=600, env=env)
            n_jouees += 1
            if r.returncode == 0:
                rates.append("mutant %d NON détecté : %s" % (k, nom))
            else:
                print("  ✓ M%d détecté : %s" % (k, nom))
    for x in rates: print("❌", x)
    print("Contrôle négatif F2-B : %d/%d mutants détectés." % (n_jouees - len([x for x in rates if 'NON détecté' in x]), len(M) if not voulus else len(voulus)))
    return 1 if rates else 0

if __name__ == '__main__':
    sys.exit(main())
