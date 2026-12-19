#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — M-19 etape 1 (07/12/2026) : les temoins de tools/banc_m19.js savent-ils ROUGIR quand on casse le stockage de secours sur Drive ?

[!!] CHAQUE MUTATION EST APPLIQUEE A UN ARBRE COPIE (liens vers l'arbre reel sauf `Code.js`, le banc et le harnais `tests/parcours/nut_secu_p1.js`, COPIES : sinon Node suit le lien et lit l'arbre reel).
Un mutant est TUE quand AU MOINS UN des temoins ATTENDUS (identifiants ci-dessous, egalite exacte du premier mot de la ligne) passe au rouge — pas « n'importe lequel ».
Un PLANTAGE du banc (sortie 2, ligne « CRASH ») ne compte JAMAIS comme une detection : seul un temoin ATTENDU explicitement rouge (ligne « !! ») tue un mutant — un plantage qui survient APRES ce rouge est signale mais ne l'annule pas.
Les paires « avant M-19 » (tests/parcours/m19_avant.js) sont REGENEREES pour chaque mutant (tools/gen_m19_avant.py --code) : sinon T-M19-0b rougit et les temoins du mode 0 ne tournent pas. Une ancre qui n'apparait pas exactement UNE fois rend le mutant INVALIDE (pas de mutant creux).
Un mutant 'OK' est un mutant SANS EFFET voulu (equivalent) : il doit rester VERT — il documente ce qu'aucun temoin ne PEUT voir.
`M19_GIT` pointe sur l'arbre reel (le temoin T-M19-8 relit @197 dans l'historique ; l'arbre jetable n'a pas de `.git`).
Usage : python3 tools/mut_m19.py [PREFIXE[,PREFIXE...]]     (MUT_DETAIL=1 : tous les rouges)
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUTABLES = ('Code.js',)
COPIES = ('tests/parcours/nut_secu_p1.js', 'tools/banc_m19.js', 'tests/parcours/m19_avant.js', 'tests/parcours/f2b_avant.js')   # F2-B (19/12) : T-M19-0b retire d'abord les six morceaux de F2-B
REF_AVANT = os.environ.get('M19_REF_AVANT', 'c5e1d219')   # le sommet de M-02 / M-05 (le Code.js d'AVANT l'etape 1)

# (nom, fichier, ancre, remplacement, temoins ATTENDUS (1er mot de la ligne), attendu 'GARDE' | 'OK')
MUT = [
    # ── l'uid : jamais pris d'un envoi, jamais derive de l'adresse (E1) ──
    ("M01 l'uid est pris de l'ENVOI (un appareil choisit dans quel dossier on ecrit)", 'Code.js',
     "uid = (pAvant && pAvant.u) || _m19UidStocke_(sp, email) || _m19NouvelUid_();",
     "uid = (data && data.uid) || (pAvant && pAvant.u) || _m19UidStocke_(sp, email) || _m19NouvelUid_();", ['T-M19-3f', 'T-M19-3g'], 'GARDE'),
    ("M02 l'uid est derive de l'adresse (hachage)", 'Code.js',
     "|| _m19UidStocke_(sp, email) || _m19NouvelUid_();", "|| _m19UidStocke_(sp, email) || _sha256hex_(email).slice(0, 40);", ['T-M19-3d'], 'GARDE'),
    ("M03 un pointeur qui porte l'uid d'un AUTRE compte n'est plus refuse a l'ecriture", 'Code.js',
     "if (avant && avant.u !== uid) throw new Error('M19_UID_DIFFERENT');", "", ['T-M19-3i'], 'GARDE'),
    # ── le registre des comptes supprimes (C10) ──
    ("M04 le registre n'est plus lu avant l'ecriture (une identite supprimee se recree)", 'Code.js',
     "if (_m19Supprime_(sp, email)) throw new Error('ACCOUNT_DELETED');", "if (false) throw new Error('ACCOUNT_DELETED');", ['T-M19-9c', 'T-M19-9h'], 'GARDE'),
    ("M05 un registre ILLISIBLE laisse passer l'ecriture (ouvert en cas de doute)", 'Code.js',
     "throw new Error('M19_REGISTRE_ILLISIBLE');", "return {};", ['T-M19-9f'], 'GARDE'),
    ("M06 un secret ABSENT laisse tout passer", 'Code.js',
     "if (!secret) throw new Error('M19_REGISTRE_SANS_SECRET');", "if (!secret) return '';", ['T-M19-9g'], 'GARDE'),
    ("M07 l'empreinte est sensible a la casse de l'adresse", 'Code.js',
     "computeHmacSha256Signature(String(email || '').toLowerCase().trim(), secret)", "computeHmacSha256Signature(String(email || ''), secret)", ['T-M19-9d'], 'GARDE'),
    ("M08 le registre garde l'ADRESSE en clair", 'Code.js',
     "r[_m19Empreinte_(sp, email)] = { u:", "r[_m19Empreinte_(sp, email)] = { a: email, u:", ['T-M19-9b'], 'GARDE'),
    ("M09 le registre n'est plus borne (ecrit tronque ou trop gros)", 'Code.js',
     "sp.setProperty(M19_REGISTRE_, _m19Budget_(JSON.stringify(r), M19_VALEUR_MAX_, 'registre'));", "sp.setProperty(M19_REGISTRE_, JSON.stringify(r));", ['T-M19-10d'], 'GARDE'),
    ("M10 le registre est lu aussi en mode 0 (le mode 0 n'est plus celui d'avant)", 'Code.js',
     "if (STOCKAGE_MODE_ >= 1) {\n    if (_m19Supprime_(sp, email))", "if (true) {\n    if (_m19Supprime_(sp, email))", ['T-M19-0g', 'T-M19-9i'], 'GARDE'),
    # ── budgets ──
    ("M11 le pointeur n'est plus borne", 'Code.js',
     "_m19Budget_('P:' + JSON.stringify(p), M19_POINTEUR_MAX_, 'pointeur')", "'P:' + JSON.stringify(p)", ['T-M19-10b'], 'GARDE'),
    ("M12 la limite d'un pointeur passe de 400 a 4 000 octets", 'Code.js',
     "var M19_POINTEUR_MAX_ = 400;", "var M19_POINTEUR_MAX_ = 4000;", ['T-M19-10b'], 'GARDE'),
    # ── l'ecriture : relue, comparee ──
    ("M13 la relecture apres ecriture n'est plus comparee (une copie tronquee en silence est acceptee)", 'Code.js',
     "if (DriveApp.getFileById(f.getId()).getBlob().getDataAsString() !== contenu) throw new Error('M19_RELECTURE_DIFFERENTE');", "", ['T-M19-2h'], 'GARDE'),
    ("M14 le fichier « libre » du pointeur designe un fichier COURANT (la rotation ecrase une copie validee)", 'Code.js',
     "l: avant ? avant.c[1] : null,", "l: avant ? avant.c[0] : null,", ['T-M19-2b', 'T-M19-2c', 'T-M19-2d', 'T-M19-2e', 'T-M19-2f2'], 'GARDE'),
    ("M15 l'ordre est inverse : la sante est ecrite SANS que son echec soit propage en mode 2 (sante perimee servie)", 'Code.js',
     "if (STOCKAGE_MODE_ === 2) throw e;", "", ['T-M19-2b', 'T-M19-2c', 'T-M19-2e'], 'GARDE'),
    # ── la lecture : jamais « absent », jamais une version plus ancienne en silence ──
    ("M16 la lecture d'un pointeur n'est plus resolue (u_ est lu comme un compte)", 'Code.js',
     "if (raw.slice(0, 2) === 'P:') raw = _m19LireCorps_(raw);", "", ['T-M19-1b', 'T-M19-1c'], 'GARDE'),
    ("M17 plus aucune copie lisible : la lecture rend `null` (« compte absent ») au lieu de lever", 'Code.js',
     "    if (corps !== null) return corps;\n  }\n  throw new Error('M19_ILLISIBLE');", "    if (corps !== null) return corps;\n  }\n  return null;", ['T-M19-1j', 'T-M19-1i'], 'GARDE'),
    ("M18 la lecture ne verifie plus ni l'empreinte ni la version de la copie", 'Code.js',
     "o.version === p.n && o.empreinte === p.h && typeof o.corps === 'string' && _sha256hex_(o.corps) === p.h", "typeof o.corps === 'string'", ['T-M19-2f', 'T-M19-10c'], 'GARDE'),
    ("M19 la lecture n'essaie plus que la PREMIERE copie (pas de repli sur la seconde)", 'Code.js',
     "for (var i = 0; i < p.c.length; i++) {", "for (var i = 0; i < 1; i++) {", ['T-M19-2b', 'T-M19-2c'], 'GARDE'),
    ("M20 une lecture client sur compte illisible repond « absent » au lieu d'une erreur propre", 'Code.js',
     "return {refus: json_({status:'error', error:'stockage_illisible', retryable:true})};", "return {data: null};", ['T-M19-1j'], 'GARDE'),
    ("M21 une lecture client n'attrape plus l'erreur (une exception sort de la route)", 'Code.js',
     "if (String(e && e.message || e).indexOf('M19_') === 0) return {refus:", "if (false) return {refus:", ['T-M19-1j'], 'GARDE'),
    # ── les modes ──
    ("M22 le mode livre est 1 (l'ombre est active des le deploiement)", 'Code.js', "var STOCKAGE_MODE_ = 0;", "var STOCKAGE_MODE_ = 1;", ['T-M19-0c', 'T-M19-0f'], 'GARDE'),
    ("M23 le mode 0 ecrit aussi une copie d'ombre", 'Code.js', "  if (STOCKAGE_MODE_ === 1) {\n    try { _m19Ombre_", "  if (STOCKAGE_MODE_ >= 0) {\n    try { _m19Ombre_", ['T-M19-0f'], 'GARDE'),
    ("M24 l'ombre qui echoue casse l'enregistrement (zero perte de seance violee)", 'Code.js',
     "      _m19Compter_(sp, 'erreursOmbre');", "      throw e;", ['T-M19-6e', 'T-M19-7c'], 'GARDE'),
    ("M25 l'erreur de l'ombre n'est plus comptee", 'Code.js', "      _m19Compter_(sp, 'erreursOmbre');", "", ['T-M19-7c'], 'GARDE'),
    ("M26 le journal d'audit laisse passer une adresse", 'Code.js',
     "Logger.log('[FT M19] copie d\\'ombre non écrite : ' + String((e && e.message) || e).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 80));",
     "Logger.log('[FT M19] copie d\\'ombre non écrite : ' + String((e && e.message) || e).slice(0, 80));", ['T-M19-7d'], 'GARDE'),
    ("M27 la racine des comptes est le dossier des SAUVEGARDES", 'Code.js', "var M19_RACINE_ = 'ft-comptes';", "var M19_RACINE_ = 'ForceTracker-Backups';", ['T-M19-3e'], 'GARDE'),
    # ── restauration · sauvegarde · migration inverse ──
    ("M28 une restauration reprend l'uid d'une sauvegarde (un appareil choisirait le dossier)", 'Code.js',
     "&& 'uid' in data) { data = Object.assign({}, data); delete data.uid; }", "&& 'uid' in data) { data = Object.assign({}, data); }", ['T-M19-5d', 'T-M19-5e'], 'GARDE'),
    ("M29 la migration inverse ne relit plus le corps avant de remplacer (un pointeur illisible serait remplace)", 'Code.js',
     "    var corps = _m19LireCorps_(brut);                           // lève si illisible : on ne remplace alors RIEN",
     "    var corps = '{}';", ['T-M19-1i'], 'GARDE'),
    # ── mutant SANS EFFET attendu : documente ce que le banc ne peut pas voir ──
    ("M30 (EQUIVALENT, attendu VERT) le compresseur recompresserait un pointeur — son garde est redondant : un pointeur est plus court que son gzip", 'Code.js',
     "if (raw.slice(0, 3) === 'GZ:' || raw.slice(0, 2) === 'P:') { csDeja++;", "if (raw.slice(0, 3) === 'GZ:') { csDeja++;", [], 'OK'),
]


def arbre(mutations):
    """UN arbre jetable : tout est un lien vers l'arbre reel, sauf les fichiers mutables et les COPIES (banc + harnais du serveur)."""
    tmp = tempfile.mkdtemp(prefix='mut_m19_')
    for nom in os.listdir(SRC):
        if nom == '.git' or nom in MUTABLES or nom in ('tools', 'tests'):
            continue
        os.symlink(os.path.join(SRC, nom), os.path.join(tmp, nom))
    for rep in ('tools', 'tests', 'tests/parcours'):
        os.makedirs(os.path.join(tmp, rep), exist_ok=True)
        for nom in os.listdir(os.path.join(SRC, rep)):
            rel = rep + '/' + nom
            if rel in COPIES or (rep == 'tests' and nom == 'parcours'):
                continue
            os.symlink(os.path.join(SRC, rep, nom), os.path.join(tmp, rep, nom))
    for rel in COPIES:
        shutil.copy2(os.path.join(SRC, rel), os.path.join(tmp, rel))
    for f in MUTABLES:
        if f in mutations:
            open(os.path.join(tmp, f), 'w', encoding='utf-8').write(mutations[f])
        else:
            shutil.copy2(os.path.join(SRC, f), os.path.join(tmp, f))
    if mutations:
        # F2-B (19/12) : les paires « avant M-19 » se tirent du Code.js SANS les six morceaux de F2-B (le banc les retire d'abord, T-M19-0b) — sinon un morceau voisin se fond dans une paire.
        sans = os.path.join(tmp, 'Code_sans_f2b.js')
        rr = subprocess.run(['node', '-e', "const A=require(process.argv[1]);const fs=require('fs');const r=A.retablirF2B(fs.readFileSync(process.argv[2],'utf8'));if(r===null)process.exit(3);fs.writeFileSync(process.argv[3],r)",
                             os.path.join(SRC, 'tests/parcours/f2b_avant.js'), os.path.join(tmp, 'Code.js'), sans], capture_output=True, text=True)
        if rr.returncode != 0:
            shutil.rmtree(tmp, ignore_errors=True)
            return None
        r = subprocess.run([sys.executable, os.path.join(SRC, 'tools/gen_m19_avant.py'), REF_AVANT, '--code', sans,
                            '--sortie', os.path.join(tmp, 'tests/parcours/m19_avant.js')], cwd=SRC, capture_output=True, text=True)
        if r.returncode != 0:
            shutil.rmtree(tmp, ignore_errors=True)
            return None
    return tmp


def syntaxe_ok(chemin):
    r = subprocess.run(['node', '-e', "new (require('vm').Script)(require('fs').readFileSync(process.argv[1],'utf8'))", chemin], capture_output=True, text=True)
    return r.returncode == 0


def banc(tmp):
    r = subprocess.run(['nice', '-n', '10', 'node', 'tools/banc_m19.js'], cwd=tmp, capture_output=True, text=True, timeout=900,
                       env=dict(os.environ, TZ='Europe/Paris', M19_GIT=SRC))
    out = r.stdout + r.stderr
    rouges = []
    for l in out.split('\n'):
        m = re.match(r'^\s+!!\s+(?:⭐+\s+)?(T-M19-\w+)', l)
        if m:
            rouges.append((m.group(1), l.strip()[:150]))
    plante = r.returncode not in (0, 1) or 'CRASH' in out
    return rouges, plante, out


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    t0 = arbre({})
    rouges, plante, out0 = banc(t0)
    shutil.rmtree(t0, ignore_errors=True)
    m = re.search(r'(\d+) OK / (\d+) rouge', out0)
    if rouges or plante or not m:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', [r[1] for r in rouges[:3]], 'plantage' if plante else ''); return 1
    print('  arbre sain : 0 rouge (%s OK) — point de depart valide\n' % m.group(1))
    conformes = total = 0
    sources = {f: open(os.path.join(SRC, f), encoding='utf-8').read() for f in MUTABLES}
    for nom, fichier, ancre, remplace, attendus, attendu in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        total += 1
        src = sources[fichier]
        n = src.count(ancre)
        if n != 1:
            print('  INVALIDE  %s (ancre trouvee %d fois dans %s, 1 attendue)' % (nom, n, fichier)); continue
        tmp = arbre({fichier: src.replace(ancre, remplace, 1)})
        if tmp is None:
            print('  INVALIDE  %s (les paires « avant M-19 » ne se regenerent pas pour ce mutant)' % nom); continue
        if not syntaxe_ok(os.path.join(tmp, fichier)):
            print('  INVALIDE  %s (syntaxe cassee par la mutation)' % nom); shutil.rmtree(tmp, ignore_errors=True); continue
        rouges, plante, out = banc(tmp)
        shutil.rmtree(tmp, ignore_errors=True)
        ids = [r[0] for r in rouges]
        touche = [a for a in attendus if a in ids]
        ok = (attendu == 'GARDE' and bool(touche)) or (attendu == 'OK' and not ids and not plante)
        conformes += 1 if ok else 0
        print('  %s %s -> %d rouge(s)%s%s' % ('CONFORME    ' if ok else 'NON CONFORME', nom, len(ids), (' (le banc PLANTE aussi' + (', apres le rouge attendu)' if touche else ' : il ne prouve rien)')) if plante else '',
                                           ('  [attendu parmi : %s ; rouge : %s]' % (', '.join(attendus), ', '.join(touche) or 'AUCUN')) if attendu == 'GARDE' else ''))
        for r in (rouges if os.environ.get('MUT_DETAIL') else rouges[:2]):
            print('        ' + r[1])
    print('\n  ==== %d / %d mutations conformes ====' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    sys.exit(main())
