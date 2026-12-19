/* 🗑️ F2-B (19/12/2026) — « le serveur d'AVANT F2-B » : le Code.js courant moins EXACTEMENT les six morceaux que F2-B y a posés. Sert au banc B-F2A pour reconstruire les serveurs plus anciens (F2-A′, M-02, M-19…)
   sans que F2-B ne casse leurs repères. Un repère introuvable ou ambigu = `null` (le banc le dit, il ne devine pas). L'exactitude est PROUVÉE par B-F2B (F2B-Z14) : le résultat doit être identique octet pour octet
   au Code.js du dernier commit d'avant F2-B quand git est disponible. */
'use strict';
function unique(s, m) { const i = s.indexOf(m); return i >= 0 && s.indexOf(m, i + 1) < 0; }
function retirerEntre(s, debut, fin) { if (!unique(s, debut) || !unique(s, fin)) return null; const a = s.indexOf(debut), b = s.indexOf(fin); return a < b ? s.slice(0, a) + s.slice(b) : null; }
function retirerLigne(s, motif) { if (!unique(s, motif)) return null; const a = s.indexOf(motif), l0 = s.lastIndexOf('\n', a) + 1, l1 = s.indexOf('\n', a) + 1; return s.slice(0, l0) + s.slice(l1); }
function remplacer(s, avant, apres) { return unique(s, avant) ? s.replace(avant, () => apres) : null; }
function retablirF2B(neuf) {
  let s = neuf;
  const etapes = [
    (x) => retirerEntre(x, '\n/* 🗑️⭐ F2-B · SERVEUR', '\n/* 🙈 D-141 MINIMAL'),
    (x) => retirerLigne(x, '  obj.capSessSupprimees = true;'),
    (x) => retirerLigne(x, '  var _supprRetenues = null, _supprRetirees = 0, _supprRefusees = 0;'),
    (x) => retirerEntre(x, '    /* 🗑️ F2-B — registre des suppressions voulues', '    if (body.prs !== undefined) {\n      const inPrs'),
    (x) => remplacer(x, "nut:(nutSortie ? nutSortie.nut : null), lockMs:lockMs,\n                  sessSupprimeesRetenues:_supprRetenues, sessSupprimeesRetirees:_supprRetirees, sessSupprimeesRefusees:_supprRefusees}, _requestId);",
                        "nut:(nutSortie ? nutSortie.nut : null), lockMs:lockMs}, _requestId);"),
    (x) => remplacer(x, "      sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,   // F2-B : déjà filtrées par le registre (défense en profondeur)\n      sessSupprimees: Array.isArray(data.sessSupprimees) ? data.sessSupprimees : [],\n      capSessSupprimees: true,\n",
                        "      sessions:       data.sessions       || [],\n"),
    (x) => remplacer(x, "    sessions:       _sessSupprAppliquer_(data.sessions || [], data.sessSupprimees).liste,   // F2-B : déjà filtrées par le registre (défense en profondeur)\n    sessSupprimees: Array.isArray(data.sessSupprimees) ? data.sessSupprimees : [],\n    capSessSupprimees: true,\n",
                        "    sessions:       data.sessions       || [],\n"),
  ];
  for (let i = 0; i < etapes.length; i++) { s = etapes[i](s); if (s === null) return null; }
  return s;
}
module.exports = { retablirF2B };
