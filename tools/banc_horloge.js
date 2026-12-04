#!/usr/bin/env node
require('../tests/_garde_reseau.js');   // ⛔ GARDE RÉSEAU EN 1ʳᵉ INSTRUCTION (D-031-SÉCURITÉ-01 : un nouveau banc se garde lui-même)
/* BANC — L'HORLOGE VIRTUELLE DES PASSES (D-031 sans dépendance horaire, Lot 1, 30/11/2026 ; D-196 → D-199).
   Ce que le banc PROUVE :
     A · le calcul du décalage : exact à toute heure réelle d'une année (été ET hiver, changements d'heure toutes les 5 min), les régimes horaires,
         la ligne de commande du lanceur (idempotente : un décalage n'est calculé qu'UNE fois par passe) ;
     B · les témoins D031S-VIII (tests/parcours/garde_reseau.js), rejoués dans de VRAIS processus gardés, à chaque régime (matin, nuit, soir, nuit tardive),
         à l'heure réelle déclarée et implicite : tous VERTS ;
     C · LE CONTRÔLE NÉGATIF DES TÉMOINS EUX-MÊMES : une déclaration incohérente, un décalage périmé ou faux, une passe qui franchit une bascule horaire
         de l'application doivent faire ROUGIR le témoin qui les vise — un témoin qui ne peut pas rougir ne mesure rien, il rassure.
   Contrôle négatif du MODULE lui-même (horloge figée, accélérée, Node non calé, pages non calées…) : `python3 tools/mut_horloge.py`.
   ⛔ Aucun réseau, aucune donnée réelle. Usage : node tools/banc_horloge.js   (depuis la racine du dépôt ou d'une copie) · `--rapide` saute le scénario qui attend une minute. */
const cp = require('child_process'), path = require('path');
const RACINE = path.dirname(__dirname);
const H = require(path.join(RACINE, 'tests', '_horloge.js'));
const CHROME = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const INTERNE = process.argv.includes('--interne');

// ═════ le mode INTERNE : un vrai processus de passe en miniature (garde chargé, navigateur lancé, témoins D031S-VIII rejoués) ═════
if (INTERNE) {
  (async () => {
    const { chargerPlaywright } = require(path.join(RACINE, 'tests', '_playwright.js'));
    const chromium = chargerPlaywright().pw.chromium;
    let ok = 0, ko = 0;
    const t = (n, c, x) => { c ? (ok++, console.log('  ✅ ' + n)) : (ko++, console.log('  ❌ ' + n + (x ? '\n       → ' + x : ''))); };
    const D = require(path.join(RACINE, 'tests', 'parcours', 'garde_reseau.js'));
    const b = await chromium.launch({ executablePath: CHROME });
    try {
      await D.horloge(t, b, null, chromium);
      if (process.argv.includes('--attendre-frontiere')) {            // laisser la passe FRANCHIR une bascule horaire : le témoin de fin doit le voir
        const s = new Date().getSeconds(); await new Promise(r => setTimeout(r, (62 - s) * 1000));
      }
      await D.horlogeFin(t);
    } finally { await b.close(); }
    console.log('BILAN-INTERNE ' + ok + ' ' + ko);
    process.exit(0);
  })().catch(e => { console.log('PLANTAGE-INTERNE ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); process.exit(3); });
  return;
}

// ═════ le mode PRINCIPAL ═════
let ok = 0, ko = 0;
const t = (nom, cond, det) => { if (cond) { ok++; console.log('   OK  ' + nom); } else { ko++; console.log('❌ ROUGE ' + nom + (det !== undefined ? '  >> ' + (typeof det === 'string' ? det : JSON.stringify(det)) : '')); } };
const sansHorloge = () => { const e = Object.assign({}, process.env); for (const k of Object.keys(e)) if (/^FT_HORLOGE/.test(k) || k === 'TZ') delete e[k]; return e; };
const lancer = (extra, args) => {
  const r = cp.spawnSync(process.execPath, [__filename, '--interne'].concat(args || []), { env: Object.assign(sansHorloge(), extra), encoding: 'utf8', timeout: 300000 });
  const sortie = (r.stdout || '') + (r.stderr || '');
  const m = /BILAN-INTERNE (\d+) (\d+)/.exec(sortie);
  const rouges = (sortie.match(/^\s+❌ D031S-VIII .*$/gm) || []).map(l => (l.match(/D031S-VIII (\S+)/) || [])[1]);
  return { ok: m ? +m[1] : -1, ko: m ? +m[2] : -1, rouges, sortie, plantage: !m };
};
const env = (ref, lancement, plus) => Object.assign(H.exporter(ref, lancement === undefined ? Date.now() : lancement), plus || {});

console.log('── A · le calcul du décalage, les régimes, la ligne de commande du lanceur');
{
  let n = 0, faux = [], maxAbs = 0;
  const verifie = (reel, ref) => {
    const off = H.decalageMs(reel, ref), v = reel + off, pr = H.partiesParis(reel), pv = H.partiesParis(v);
    n++; maxAbs = Math.max(maxAbs, Math.abs(off));
    if (!(pv.year === pr.year && pv.month === pr.month && pv.day === pr.day && pv.hour === ref.h && pv.minute === ref.mi && pv.second === 0 && Math.abs(off) < 24 * 3600e3) && faux.length < 5) faux.push(new Date(reel).toISOString() + ' → ' + ref.h + ':' + ref.mi);
  };
  const debut = Date.UTC(2026, 10, 30, 0, 17), fin = Date.UTC(2027, 11, 31, 23, 17);
  for (const ref of [{ h: 8, mi: 0 }, { h: 20, mi: 15 }, { h: 3, mi: 30 }]) for (let r = debut; r <= fin; r += 3 * 3600e3) verifie(r, ref);     // 13 mois, toutes les 3 h, trois régimes
  for (const [a, m, j] of [[2026, 9, 25], [2027, 2, 28], [2027, 9, 31]]) for (let r = Date.UTC(a, m, j - 1, 20, 0); r <= Date.UTC(a, m, j + 1, 4, 0); r += 300e3) verifie(r, { h: 8, mi: 0 });   // changements d'heure : toutes les 5 min
  t('A1 le décalage donne EXACTEMENT l\'heure de référence de Paris, à la date de Paris du lancement, à ' + n + ' instants réels (13 mois, trois régimes, les trois changements d\'heure)', faux.length === 0, faux.length ? faux : { instants: n, decalage_max_h: +(maxAbs / 3600e3).toFixed(2) });
  const okAut = [Date.UTC(2027, 9, 31, 0, 30), Date.UTC(2027, 9, 31, 1, 30)].every(r => { const p = H.partiesParis(r + H.decalageMs(r, { h: 8, mi: 0 })); return p.day === 31 && p.hour === 8; });
  const rp = Date.UTC(2027, 2, 28, 0, 59), pp = H.partiesParis(rp + H.decalageMs(rp, { h: 8, mi: 0 }));
  t('A2 les DEUX passages de 02 h 30 (retour à l\'heure d\'hiver) et le trou du printemps donnent bien la référence le bon jour', okAut && pp.day === 28 && pp.hour === 8);
  const reg = (h, mi) => { const r = H.regimeDe(h * 60 + mi); return (r.bas / 60) + '-' + (r.haut / 60); };
  t('A3 les régimes horaires de l\'application : 08 h → [7 h, 11 h[ · 03 h 30 → [0 h, 5 h[ · 20 h 15 → [20 h, 22 h[ · 22 h 15 → [22 h, 24 h[ · une bascule (11 h) ouvre le régime suivant',
    reg(8, 0) === '7-11' && reg(3, 30) === '0-5' && reg(20, 15) === '20-22' && reg(22, 15) === '22-24' && reg(11, 0) === '11-12' && reg(12, 0) === '12-15', [reg(8, 0), reg(3, 30), reg(20, 15), reg(22, 15), reg(11, 0)]);
  t('A4 l\'heure de référence se lit « HH:MM » et refuse le reste', !!H.analyseRef('08:00') && !!H.analyseRef('8:05') && H.analyseRef('24:00') === null && H.analyseRef('08h00') === null && H.analyseRef('') === null && H.analyseRef('08:60') === null);
  const cli = (e, a) => cp.spawnSync(process.execPath, [path.join(RACINE, 'tests', '_horloge.js')].concat(a || ['--json']), { env: Object.assign(sansHorloge(), e || {}), encoding: 'utf8' });
  const c1 = cli(), j1 = JSON.parse(c1.stdout || '{}');
  t('A5 la ligne de commande du lanceur calcule un décalage, la référence 08:00 et le fuseau Europe/Paris', c1.status === 0 && /^-?\d+$/.test(j1.FT_HORLOGE_DECALAGE_MS) && j1.FT_HORLOGE_REF === '08:00' && j1.TZ === 'Europe/Paris' && /^\d+$/.test(j1.FT_HORLOGE_LANCEMENT_REEL_MS), c1.stdout + c1.stderr);
  const c2 = cli(j1), j2 = JSON.parse(c2.stdout || '{}');
  t('A6 IDEMPOTENT : si la passe a déjà déclaré son horloge, la ligne de commande redonne EXACTEMENT les mêmes valeurs (un décalage n\'est calculé qu\'une fois)',
    !!j1.FT_HORLOGE_DECALAGE_MS && j2.FT_HORLOGE_DECALAGE_MS === j1.FT_HORLOGE_DECALAGE_MS && j2.FT_HORLOGE_LANCEMENT_REEL_MS === j1.FT_HORLOGE_LANCEMENT_REEL_MS, JSON.stringify([j1, j2]));
  const c3 = cli({ FT_HORLOGE: 'reel' });
  t('A7 FT_HORLOGE=reel : la ligne de commande ne déclare aucun décalage ni fuseau (le comportement d\'avant)', JSON.parse(c3.stdout || '{}').FT_HORLOGE === 'reel' && !/DECALAGE/.test(c3.stdout), c3.stdout);
  const c4 = cli({ FT_HORLOGE_REF: '20:15' }), j4 = JSON.parse(c4.stdout || '{}');
  t('A8 FT_HORLOGE_REF choisit l\'heure virtuelle de référence (essais du soir) ; illisible → refus (code 2)', j4.FT_HORLOGE_REF === '20:15' && cli({ FT_HORLOGE_REF: 'soir' }).status === 2, c4.stdout);
}

console.log('── B · les témoins D031S-VIII dans de VRAIS processus gardés : verts à chaque régime, et à l\'heure réelle');
const verts = (nom, extra, motif) => { const r = lancer(extra); t(nom, !r.plantage && r.ok === 8 && r.ko === 0 && (!motif || motif.test(r.sortie)), r.plantage ? r.sortie.slice(-300) : r.ok + ' vert(s), ' + r.ko + ' rouge(s) : ' + r.rouges.join(' ') + (motif && !motif.test(r.sortie) ? ' · motif absent' : '')); return r; };
verts('B1 horloge VIRTUELLE, matin (08 h 00 de Paris) : les huit témoins sont verts', env('08:00'), /régime horaire de la passe : de 7 h à 11 h/);
verts('B2 horloge VIRTUELLE, soir (20 h 15) : les huit témoins sont verts — la fin de passe se juge dans le régime [20 h, 22 h[, pas « avant 11 h »', env('20:15'), /de 20 h à 22 h/);
verts('B3 horloge VIRTUELLE, nuit tardive (22 h 15) : verts — régime [22 h, 24 h[', env('22:15'), /de 22 h à 24 h/);
verts('B4 horloge VIRTUELLE, nuit (03 h 30) : verts — régime [0 h, 5 h[', env('03:30'), /de 0 h à 5 h/);
verts('B5 horloge RÉELLE DÉCLARÉE (FT_HORLOGE=reel) : verts, aucun décalage appliqué', { FT_HORLOGE: 'reel' }, /heure RÉELLE de lancement/);
verts('B6 horloge réelle IMPLICITE (rien déclaré, le comportement d\'avant) : verts', {}, /heure RÉELLE de lancement/);

console.log('── C · le contrôle négatif des témoins : ils DOIVENT rougir');
const rougit = (nom, extra, temoin, args) => { const r = lancer(extra, args); t(nom, !r.plantage && r.rouges.includes(temoin), r.plantage ? r.sortie.slice(-300) : 'rouges : ' + (r.rouges.join(' ') || 'AUCUN') + ' (attendu : ' + temoin + ')'); return r; };
const base = env('08:00');
rougit('C1 un décalage illisible (« abc ») : ① rouge — pas de demi-horloge', Object.assign({}, base, { FT_HORLOGE_DECALAGE_MS: 'abc' }), '①');
rougit('C2 un décalage déclaré mais un fuseau qui n\'est PAS Europe/Paris : ① rouge', Object.assign({}, base, { TZ: 'UTC' }), '①');
{ const e = Object.assign({}, base); delete e.FT_HORLOGE_LANCEMENT_REEL_MS; rougit('C3 un décalage déclaré sans l\'heure réelle de lancement (impossible à juger) : ① rouge', e, '①'); }
rougit('C4 FT_HORLOGE=reel ET un décalage déclaré en même temps : ① rouge — déclaration contradictoire', Object.assign({}, base, { FT_HORLOGE: 'reel' }), '①');
rougit('C5 un décalage PÉRIMÉ (lancement réel il y a 3 h : l\'export d\'une session ancienne) : ② rouge', env('08:00', Date.now() - 3 * 3600e3), '②');
rougit('C5b un décalage PÉRIMÉ d\'EXACTEMENT 24 h (l\'heure de Paris paraît juste, mais la date n\'est plus celle du lancement) : ② rouge — c\'est la date qui le voit', env('08:00', Date.now() - 24 * 3600e3), '②');
rougit('C6 un décalage FAUX (3 h de trop : la passe ne voit pas l\'heure de référence) : ② rouge', Object.assign({}, base, { FT_HORLOGE_DECALAGE_MS: String(Number(base.FT_HORLOGE_DECALAGE_MS) + 3 * 3600e3) }), '②');
if (!process.argv.includes('--rapide')) rougit('C7 une passe qui FRANCHIT une bascule horaire de l\'application (départ à 10 h 59, fin après 11 h) : ⑧ rouge — la passe serait invalide', env('10:59'), '⑧', ['--attendre-frontiere']);
else console.log('   (--rapide : C7, qui attend une minute, est sauté)');
{ const r = lancer(env('10:59')); t('C8 le MÊME départ à 10 h 59 SANS franchir la bascule reste vert (le témoin de fin ne rougit que pour une vraie bascule)', !r.plantage && r.ok === 8 && r.ko === 0, r.ok + '/' + r.ko + ' ' + r.rouges.join(' ')); }

console.log('\n──── ' + ok + ' OK / ' + ko + ' rouge ────');
process.exit(ko ? 1 : 0);
