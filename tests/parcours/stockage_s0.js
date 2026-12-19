/* 🔢 S0a / S0b (Claude N°1, 07/12/2026) — compter les versions Apps Script en lecture seule AVANT de pousser, et revenir en arrière SANS en consommer.
   Ce module ne réécrit rien : il joue le banc Python existant (tools/banc_versions_appsscript.py, option --liste) et en fait UN témoin PAR invariant
   (V1a … W4 : seuils, jamais de blocage, sortie sans adresse ni jeton, workflow sans suppression de déploiement…).
   Contrôle négatif : `python3 tools/banc_versions_appsscript.py --mutations` (36 mutants depuis L09a-D). Hors répartition : joué par le processus 0 (docs/D031-ACCELEREE.md §7).
   [!!] Un banc qui ne se lance pas, ou qui ne sort AUCUN invariant, est un ROUGE — jamais un vert. */
const { spawnSync } = require('child_process');
const path = require('path');

async function tout(t, b, PORT, opts) {
  opts = opts || {};
  const racine = opts.racine || path.dirname(path.dirname(__dirname));
  const pre = opts.prefixe !== undefined ? opts.prefixe : 'B-S0 · ';
  const r = spawnSync('python3', ['-I', path.join(racine, 'tools', 'banc_versions_appsscript.py'), '--liste'], { cwd: racine, encoding: 'utf8', timeout: 300000 });
  const lignes = String(r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => /^(OK|!!) /.test(l));
  t(pre + 'S0 le banc des versions Apps Script se lance et sort au moins 20 invariants', r.status !== null && r.error === undefined && lignes.length >= 20, 'statut=' + r.status + ' lignes=' + lignes.length + ' err=' + String(r.stderr || '').slice(0, 200));
  const vus = {};
  lignes.forEach((l) => {
    const ok = l.slice(0, 2) === 'OK', nom = l.slice(3).trim();
    vus[nom] = (vus[nom] || 0) + 1;
    t(pre + 'S0 invariant ' + nom + (vus[nom] > 1 ? ' (n°' + vus[nom] + ')' : ''), ok);
  });
}
module.exports = { tout };
