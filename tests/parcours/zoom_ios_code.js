/* ZOOM IPHONE — LECTURE DU CODE (partie du contrôle permanent, voir zoom_ios.js).
   iOS agrandit la page quand un champ de saisie de moins de 16 px prend le focus. Ce fichier retrouve, DANS LE CODE SERVI, tous les champs
   (balises `<input|textarea|select>` écrites en dur ou fabriquées par le JavaScript) et la taille de texte que le code leur DONNE : style en ligne
   (y compris via une variable) et règles de style.css. Il voit donc aussi les champs d'écrans que le parcours automatique n'ouvre pas.
   NE VOIT PAS : la taille réellement CALCULÉE (partie « écran » de zoom_ios.js), ni le comportement de Safari (iPhone réel). */
const fs = require('fs');
const path = require('path');

const SERVEUR = ['Code.js', 'worker.js', 'sw.js'];                       // code serveur et service worker : aucun champ d'écran
const SANS_ZOOM = /^(hidden|checkbox|radio|file|range|color|button|submit|reset|image)$/i;   // aucun clavier : iOS n'agrandit pas
const MINIMUM = 16;

function fichiersApp(ROOT) {
  return ['index.html'].concat(fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && SERVEUR.indexOf(f) < 0).sort());
}

/* Le texte d'une balise : on s'arrête au premier `>` hors attribut entre guillemets et hors `${…}`. */
function baliseDe(src, debut) {
  let i = debut, guillemet = false;
  while (i < src.length && i - debut < 2500) {
    const c = src[i];
    if (c === '$' && src[i + 1] === '{') {                                 // expression JavaScript : on saute jusqu'à son `}`
      let prof = 0, q = '';
      for (i = i + 1; i < src.length; i++) {
        const d = src[i];
        if (q) { if (d === '\\') i++; else if (d === q) q = ''; continue; }
        if (d === '/' && /[(,=:\[!&|?{};]\s*$/.test(src.slice(Math.max(0, i - 6), i))) {   // expression régulière (`/"/g`) : ses guillemets ne sont pas des chaînes
          let classe = false;
          for (i = i + 1; i < src.length && src[i] !== '\n'; i++) { const e = src[i]; if (e === '\\') i++; else if (e === '[') classe = true; else if (e === ']') classe = false; else if (e === '/' && !classe) break; }
          continue;
        }
        if (d === "'" || d === '"' || d === '`') q = d;
        else if (d === '{') prof++;
        else if (d === '}') { prof--; if (!prof) break; }
      }
      i++; continue;
    }
    if (c === '"') guillemet = !guillemet;
    else if (c === '>' && !guillemet) return src.slice(debut, i + 1);
    i++;
  }
  return src.slice(debut, i);
}

const DECL = /(?:^|[;{\s'"`])font(-size)?\s*:\s*([^;'"`}]+)/g;
/* Toutes les tailles écrites dans un morceau de style, dans l'ordre (la dernière gagne). */
function taillesDe(txt) {
  const out = []; let m; DECL.lastIndex = 0;
  while ((m = DECL.exec(txt))) {
    const v = m[2].replace(/!important/, '').trim();
    if (m[1]) out.push(v);
    else { const n = v.match(/(\d*\.?\d+(px|pt|em|rem|%))(\s*\/|\s|$)/); if (n) out.push(n[1]); }
  }
  return out;
}
/* Une taille est sûre si elle vaut au moins 16 px ; toute unité relative est refusée (elle dépend du parent : on veut un nombre). */
function sure(v) { const m = String(v).match(/^(\d*\.?\d+)px$/); return !!m && parseFloat(m[1]) >= MINIMUM; }

/* La valeur d'une variable de style (`const selSty='…'`) : la dernière définition AVANT la balise, dans le même fichier. */
function variableStyle(src, nom, avant) {
  const re = new RegExp('(?:const|let|var|,)\\s*' + nom + '\\s*=\\s*([\'"`])', 'g');
  let m, dernier = null;
  while ((m = re.exec(src)) && m.index < avant) dernier = m;
  if (!dernier) return null;
  const fin = src.indexOf('\n', dernier.index);
  return src.slice(dernier.index, fin < 0 ? src.length : fin);
}

function champsDe(ROOT) {
  const champs = [];
  for (const f of fichiersApp(ROOT)) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const re = /<(input|textarea|select)(?=[\s>\/])/g; let m;
    while ((m = re.exec(src))) {
      const tag = baliseDe(src, m.index);
      /* devant le nom d'attribut : un blanc OU la couture d'une chaîne recollée (`'…' +'style="…"'`) — sinon le style d'une balise écrite sur plusieurs lignes n'était pas lu */
      const attr = (n) => { const a = tag.match(new RegExp('(?:\\s|[\'"`+])' + n + '\\s*=\\s*"([^"]*)"')) || tag.match(new RegExp('(?:\\s|["`+])' + n + "\\s*=\\s*'([^']*)'")); return a ? a[1] : ''; };
      const type = (tag.match(/(?:\s|['"`+])type\s*=\s*["']?([a-z-]+)/i) || [])[1] || (m[1] === 'input' ? 'text' : m[1]);
      if (m[1] === 'input' && SANS_ZOOM.test(type)) continue;
      /* une balise citée dans un commentaire (`<input type="number">`, aucun autre attribut) n'est pas un champ de l'écran */
      if (!/\s(?!type\b)[a-z-]+\s*=/i.test(tag)) continue;
      let style = attr('style');
      const inconnues = [];
      style = style.replace(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}|['"]\s*\+\s*([A-Za-z_$][\w$]*)(?![\w$(.\[])/g, (tout, a, b) => {
        const nom = a || b, v = variableStyle(src, nom, m.index); if (v === null) { inconnues.push(nom); return tout; } return ';' + v + ';'; });
      champs.push({ f, ligne: src.slice(0, m.index).split('\n').length, tag: m[1], type, id: attr('id'),
        classes: attr('class').replace(/\$\{[^}]*\}?/g, ' ').split(/\s+/).filter((x) => /^[a-zA-Z_-][\w-]*$/.test(x)),
        tailles: taillesDe(style), inconnues, ph: attr('placeholder'), aria: attr('aria-label'), on: attr('oninput') + ' ' + attr('onchange') });
    }
  }
  return champs;
}

/* Les règles de style.css qui visent un champ (par sa balise, une de ses classes ou son identifiant). */
function reglesCss(ROOT, champs) {
  const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = new Set(), ids = new Set();
  champs.forEach((c) => { c.classes.forEach((k) => classes.add(k)); if (c.id && !/[$'+]/.test(c.id)) ids.add(c.id); });
  const re = /([^{}]+)\{([^{}]*)\}/g; let m; const regles = [];
  while ((m = re.exec(css))) {
    const tailles = taillesDe(m[2]); if (!tailles.length) continue;
    for (const sel of m[1].split(',').map((s) => s.trim())) {
      if (/::?(placeholder|-webkit-|-moz-|before|after|selection)/.test(sel)) continue;
      const cible = sel.split(/[\s>+~]+/).pop() || '';
      const balise = (cible.match(/^[a-z]+/) || [''])[0];
      const vise = /^(input|textarea|select)$/.test(balise)
        || (cible.match(/\.[\w-]+/g) || []).some((k) => classes.has(k.slice(1)))
        || (cible.match(/#[\w-]+/g) || []).some((k) => ids.has(k.slice(1)));
      if (vise) regles.push({ sel, tailles });
    }
  }
  const base = {}; ['input', 'textarea', 'select'].forEach((b) => { base[b] = regles.some((r) => r.sel === b && r.tailles.every(sure)); });
  return { regles, base };
}

function analyser(ROOT) {
  const champs = champsDe(ROOT);
  const css = reglesCss(ROOT, champs);
  const enLigne = champs.filter((c) => c.tailles.length && !sure(c.tailles[c.tailles.length - 1]));
  const inconnus = champs.filter((c) => c.inconnues.length);
  const feuille = css.regles.filter((r) => !r.tailles.every(sure));
  return { champs, enLigne, inconnus, feuille, base: css.base };
}

module.exports = { analyser, champsDe, fichiersApp, taillesDe, sure, baliseDe, MINIMUM };

if (require.main === module) {
  const r = analyser(path.resolve(process.argv[2] || path.join(__dirname, '..', '..')));
  console.log('champs lus : ' + r.champs.length + ' | base : ' + JSON.stringify(r.base));
  r.enLigne.forEach((c) => console.log('EN LIGNE  ' + c.f + ':' + c.ligne + ' ' + c.tag + ':' + c.type + ' ' + (c.id || c.classes.join('.')) + ' = ' + c.tailles[c.tailles.length - 1]));
  r.feuille.forEach((x) => console.log('STYLE.CSS ' + x.sel + ' = ' + x.tailles.join(',')));
  r.inconnus.forEach((c) => console.log('VARIABLE NON LUE ' + c.f + ':' + c.ligne + ' ' + c.inconnues.join(',')));
}
