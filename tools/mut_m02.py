#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — M-02 (06/12/2026) : les temoins de tools/banc_m02.js savent-ils ROUGIR quand on casse l'alerte de stockage, l'annonce des echecs de sauvegarde ou l'envoi des seances d'un telephone tronque ?

[!!] CHAQUE MUTATION EST APPLIQUEE A UN ARBRE COPIE (liens vers l'arbre reel sauf les 4 fichiers mutables + le banc), JAMAIS AU DEPOT (BUGS.md §60). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord.
Un mutant est TUE quand AU MOINS UN des temoins ATTENDUS (identifiants ci-dessous, egalite exacte du premier mot de la ligne) passe au rouge — pas « n'importe lequel ».
Un PLANTAGE du banc (sortie 2, ligne « CRASH ») ne compte PAS : un banc qui plante ne prouve rien. Une ancre qui n'apparait pas exactement UNE fois rend le mutant INVALIDE (pas de mutant creux).
Deux mutants sont VOLONTAIREMENT sans effet attendu (un commentaire ; un equivalent) : ils doivent rester VERTS, la raison est ecrite.
Usage : python3 tools/mut_m02.py [PREFIXE[,PREFIXE...]]     (MUT_DETAIL=1 : tous les rouges)
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUTABLES = ('Code.js', 'setup.js', 'supabase.js', 'app.js')
CH_PALIER = "for (var i = 0; i < STOCKAGE_PALIERS_.length; i++) if (pct >= STOCKAGE_PALIERS_[i]) p = STOCKAGE_PALIERS_[i];"
CH_DECIS = "  if (palier > marqueur) return { envoyer: 'seuil', marqueur: palier };\n"
CH_REDESC = "  if (marqueur > 0 && palier < marqueur && pct <= marqueur - STOCKAGE_HYSTERESIS_) return { envoyer: null, marqueur: palier };   // vraie redescente\n"
CH_ENVOI = "    GmailApp.sendEmail(DESTINATAIRES_ADMIN_, c.sujet, c.corps);        // ① d'abord envoyer…\n"
CH_APPEL = "    try { _alerteStockage_(props, all); }\n"
CH_CATCH = "    catch (eAl) { Logger.log('[FT alerte stockage] '"
CH_COURR = "' caractères), ' + e.nbCles + ' clés.\\n'"
CH_SRV_ERR = "    return _saveProfileRep_({status:'error', ok:false, code:'SERVER_ERROR', retryable:true,\n"
CH_ERR_TXT = "error: String(err && err.message || err).replace(/[^\\s@]+@[^\\s@]+/g, '[adresse]').slice(0, 160)}, _requestId);"
CH_SIGNAL = "          if (body.histTronque === true) {\n"
CH_SERR = "if(d && typeof d==='object' && d.code==='SERVER_ERROR') _nutSauvegardeEchouee();"
CH_ILL = "if(d===null || typeof d!=='object'){ _nutSauvegardeEchouee(); return _nutNonConfirme(_envoi,'ILLISIBLE'); }"
CH_RES = ".catch(()=>{ try{ _nutNonConfirme(_envoi,'RESEAU'); }catch(e){} })"
CH_SESS = "sessions:(S.histTronque && !_srvFusionSeances)?undefined:(S.sessions||[]).slice(0,2000),"
CH_APPR = "_srvFusionSeances=(d.fusionSeances===true);"
CH_EXTRA = "if(_srvFusionSeances && !_fusionAvant && envoi.retenues){"
CH_RETEN = "retenues:!!(S.histTronque && !_srvFusionSeances),"
CH_SBAPP = "  payload=_sbSansSeancesTronquees(payload);\n"
CH_SBBOUCLE = "for(const k in payload){ if(k!=='sessions' && k!=='histTronque') propre[k]=payload[k]; }"
CH_SBCOND = "if(!payload || typeof payload!=='object' || payload.histTronque!==true) return payload;"

# (nom, fichier, ancre, remplacement, temoins ATTENDUS (1er mot de la ligne), section(s) du banc, attendu 'GARDE' | 'OK')
MUT = [
    # ── S1 : l'alerte de stockage (Code.js) ──
    ("M01 aucun seuil n'est jamais franchi (le palier reste a zero)", 'Code.js', CH_PALIER, "for (var i = 0; i < STOCKAGE_PALIERS_.length; i++) if (false) p = STOCKAGE_PALIERS_[i];", ['S1a', 'S1c', 'S1d2'], 'A', 'GARDE'),
    ("M02 le seuil de 75 % devient 80 % (le tableau des paliers est modifie)", 'Code.js', "const STOCKAGE_PALIERS_ = [70, 75, 85, 90];", "const STOCKAGE_PALIERS_ = [70, 80, 85, 90];", ['S1c', 'S1d', 'S1d2'], 'A', 'GARDE'),
    ("M03 plus d'hysteresis : le marqueur redescend des qu'on passe sous le palier (un courriel par oscillation)", 'Code.js', "const STOCKAGE_HYSTERESIS_ = 3;", "const STOCKAGE_HYSTERESIS_ = 0;", ['S1d'], 'A', 'GARDE'),
    ("M04 le marqueur redescend sur N'IMPORTE QUELLE baisse de palier (la condition d'hysteresis est supprimee)", 'Code.js', CH_REDESC,
     "  if (marqueur > 0 && palier < marqueur) return { envoyer: null, marqueur: palier };\n", ['S1d'], 'A', 'GARDE'),
    ("M05 le marqueur ne redescend JAMAIS (une fois a 75 %, un 2e franchissement de 75 % passe sous silence)", 'Code.js', CH_REDESC, "", ['S1d1', 'S1d2'], 'A', 'GARDE'),
    ("M06 le meme palier est annonce a CHAQUE passage (`>=` au lieu de `>`)", 'Code.js', CH_DECIS, "  if (palier >= marqueur) return { envoyer: 'seuil', marqueur: palier };\n", ['S1a', 'S1b', 'S1d', 'S1i'], 'A', 'GARDE'),
    ("M07 la sonde d'ecriture refusee n'est plus URGENTE (le silence du 29/07 revient)", 'Code.js', "  if (!sondeOk) return { envoyer: 'urgent', marqueur: null };\n", "  if (!sondeOk) return { envoyer: null, marqueur: null };\n", ['S1e'], 'A', 'GARDE'),
    ("M08 plus de courriel de MISE EN SERVICE au premier passage", 'Code.js', "  if (marqueur === null) return { envoyer: 'service', marqueur: palier };", "  if (marqueur === null) return { envoyer: null, marqueur: palier };", ['S1i'], 'A', 'GARDE'),
    ("M09 le marqueur avance AVANT l'envoi (si Gmail echoue, l'alerte est perdue pour toujours)", 'Code.js', CH_ENVOI,
     "    props.setProperty('ALERTE_STOCKAGE', String(d.marqueur)); GmailApp.sendEmail(DESTINATAIRES_ADMIN_, c.sujet, c.corps);\n", ['S1f'], 'A', 'GARDE'),
    ("M10 le courriel recopie les adresses de l'admin dans son corps (fuite de donnee personnelle)", 'Code.js', "+ 'Plus gros compte : ' + e.plusGrosCompte + ' caractères.\\n'",
     "+ 'Plus gros compte : ' + e.plusGrosCompte + ' caractères (' + DESTINATAIRES_ADMIN_ + ').\\n'", ['S1g'], 'A', 'GARDE'),
    ("M11 le courriel nomme une cle du reservoir (la liste `plusGrosses` en contient : jamais dans un courriel)", 'Code.js', CH_COURR, "' caractères), ' + e.nbCles + ' clés (PING_DIAG).\\n'", ['S1g'], 'A', 'GARDE'),
    ("M12 l'alerte part APRES la recherche du dossier Drive (une panne de Drive la supprime)", 'Code.js', CH_APPEL, "    if (!_getDriveBackupFolder_()) {}\n    try { _alerteStockage_(props, all); }\n", ['S1h'], 'A', 'GARDE'),
    ("M13 une erreur de l'alerte fait ECHOUER la sauvegarde (plus d'isolation)", 'Code.js', CH_CATCH, "    catch (eAl) { throw eAl; Logger.log('[FT alerte stockage] '", ['S1f'], 'A', 'GARDE'),
    ("M14 la carte « Santé du système » annonce une autre capacite que celle de l'alerte (deux verites)", 'Code.js', "limiteOctets: STOCKAGE_CAPACITE_, pourcentPlein: shEtat.pct,", "limiteOctets: 500000, pourcentPlein: shEtat.pct,", ['S1j'], 'A', 'GARDE'),
    ("M15 la carte « Santé du système » ne lit plus la mesure commune (pourcentage a zero)", 'Code.js', "limiteOctets: STOCKAGE_CAPACITE_, pourcentPlein: shEtat.pct,", "limiteOctets: STOCKAGE_CAPACITE_, pourcentPlein: 0,", ['S1j'], 'A', 'GARDE'),
    # ── S2 / S3 cote serveur : l'enveloppe de reponse et le signal ──
    ("M16 les reponses d'erreur et de verrou perdent leur `requestId` (le client les classe « accuse absent » : silence)", 'Code.js', "  obj.requestId = requestId;\n", "  if (obj.status === 'ok') obj.requestId = requestId;\n", ['S2a'], 'A', 'GARDE'),
    ("M17 la constante `fusionSeances` n'est plus dite", 'Code.js', "  obj.fusionSeances = true;\n", "", ['S2a'], 'A', 'GARDE'),
    ("M18 l'erreur serveur sort de l'enveloppe (plus de `requestId`, plus de `fusionSeances`)", 'Code.js', CH_SRV_ERR, "    return json_({status:'error', ok:false, code:'SERVER_ERROR', retryable:true,\n", ['S2a'], 'A', 'GARDE'),
    ("M19 le message d'erreur renvoye au telephone n'est plus nettoye des adresses", 'Code.js', CH_ERR_TXT, "error: String(err && err.message || err).slice(0, 160)}, _requestId);", ['S2a'], 'A', 'GARDE'),
    ("M20 un appareil qui se declare tronque ecrit QUAND MEME `HIST_SHRINK` (fausse alerte sur la carte Admin)", 'Code.js', CH_SIGNAL, "          if (false) {\n", ['S3e'], 'A', 'GARDE'),
    ("M21 (COMMENTAIRE, attendu VERT) un mot du commentaire de la branche tronquee est modifie", 'Code.js', "Sans cette déclaration, rien ne change. */", "Sans cette déclaration, rien ne change du tout. */", [], 'A', 'OK'),
    # ── S2 cote client (setup.js) ──
    ("M30 une erreur serveur n'est plus annoncee", 'setup.js', CH_SERR, "if(false) _nutSauvegardeEchouee();", ['S2b'], 'B', 'GARDE'),
    ("M31 une reponse illisible (page HTML) n'est plus annoncee", 'setup.js', CH_ILL, "if(d===null || typeof d!=='object'){ return _nutNonConfirme(_envoi,'ILLISIBLE'); }", ['S2c'], 'B', 'GARDE'),
    ("M32 le reseau coupe est annonce comme un echec (le hors ligne cesse d'etre silencieux)", 'setup.js', CH_RES, ".catch(()=>{ try{ _nutSauvegardeEchouee(); _nutNonConfirme(_envoi,'RESEAU'); }catch(e){} })", ['S2d'], 'B', 'GARDE'),
    ("M33 le message se repete a chaque echec (plus de silence de 3 h)", 'setup.js', "_nutAvertir('SAUVEGARDE',_N_MSG_SAUVEGARDE_ECHEC,10800000);", "_nutAvertir('SAUVEGARDE',_N_MSG_SAUVEGARDE_ECHEC,1);", ['S2b'], 'B', 'GARDE'),
    ("M34 l'echec n'arme plus de relance (la sauvegarde ne sera pas retentee)", 'setup.js', "  _nutAConfirmer=true; _nutPlanifierRelance();\n}\nfunction _nutTraiterReponse", "  _nutAConfirmer=true;\n}\nfunction _nutTraiterReponse", ['S2b', 'S2c'], 'B', 'GARDE'),
    # ── S3 cote client ──
    ("M40 un telephone tronque envoie ses seances SANS savoir si le serveur les fusionne (le comportement sur d'avant est perdu)", 'setup.js', CH_SESS, "sessions:(S.sessions||[]).slice(0,2000),", ['S3', 'S3b'], 'B', 'GARDE'),
    ("M41 un telephone tronque n'envoie JAMAIS ses seances (le defaut d'avant : elles restaient sur le telephone)", 'setup.js', CH_SESS, "sessions:(S.histTronque)?undefined:(S.sessions||[]).slice(0,2000),", ['S3a', 'S3d'], 'B', 'GARDE'),
    ("M42 `histTronque:true` n'est plus declare au serveur", 'setup.js', "      ...(S.histTronque?{histTronque:true}:{}),\n", "", ['S3', 'S3a'], 'B', 'GARDE'),
    ("M43 la capacite apprise n'est jamais oubliee (un serveur revenu en arriere recevrait des seances qu'il ecraserait)", 'setup.js', CH_APPR, "_srvFusionSeances=(_srvFusionSeances || d.fusionSeances===true);", ['S3c'], 'B', 'GARDE'),
    ("M44 aucune synchronisation de plus quand la capacite est apprise (les seances attendent la prochaine action)", 'setup.js', CH_EXTRA, "if(false){", ['S3f', 'S3a'], 'B', 'GARDE'),
    ("M45 la synchronisation de plus part a CHAQUE reponse (boucle)", 'setup.js', CH_EXTRA, "if(_srvFusionSeances){", ['S3a'], 'B', 'GARDE'),
    ("M46 l'envoi ne sait plus qu'il a retenu les seances (la synchronisation de plus ne part jamais)", 'setup.js', CH_RETEN, "retenues:false,", ['S3f', 'S3a'], 'B', 'GARDE'),
    # ── S3 cote miroir (supabase.js) ──
    ("M50 la porte du miroir n'est plus appelee (les seances tronquees partent a la base miroir)", 'supabase.js', CH_SBAPP, "", ['S3d'], 'B', 'GARDE'),
    ("M51 la porte retire les seances mais laisse `histTronque` partir", 'supabase.js', CH_SBBOUCLE, "for(const k in payload){ if(k!=='sessions') propre[k]=payload[k]; }", ['G', 'S3d'], 'B,G', 'GARDE'),
    ("M52 la porte ne fait plus rien (toujours le corps entier)", 'supabase.js', CH_SBCOND, "if(true) return payload;", ['G', 'S3d'], 'B,G', 'GARDE'),
    ("M53 la porte retire AUSSI les records (`prs`) : trop large", 'supabase.js', CH_SBBOUCLE, "for(const k in payload){ if(k!=='sessions' && k!=='histTronque' && k!=='prs') propre[k]=payload[k]; }", ['G'], 'G', 'GARDE'),
]


def arbre(mutations):
    """UN arbre jetable : tout est un lien vers l'arbre reel, sauf les 4 fichiers mutables et le banc (copies). `mutations` : {fichier: contenu}."""
    tmp = tempfile.mkdtemp(prefix='mut_m02_')
    for nom in os.listdir(SRC):
        if nom == '.git' or nom in MUTABLES or nom == 'tools':
            continue
        os.symlink(os.path.join(SRC, nom), os.path.join(tmp, nom))
    os.makedirs(os.path.join(tmp, 'tools'))
    for nom in os.listdir(os.path.join(SRC, 'tools')):
        if nom != 'banc_m02.js':
            os.symlink(os.path.join(SRC, 'tools', nom), os.path.join(tmp, 'tools', nom))
    shutil.copy2(os.path.join(SRC, 'tools', 'banc_m02.js'), os.path.join(tmp, 'tools', 'banc_m02.js'))
    for f in MUTABLES:
        if f in mutations:
            open(os.path.join(tmp, f), 'w', encoding='utf-8').write(mutations[f])
        else:
            shutil.copy2(os.path.join(SRC, f), os.path.join(tmp, f))
    return tmp


def syntaxe_ok(chemin):
    r = subprocess.run(['node', '-e', "new (require('vm').Script)(require('fs').readFileSync(process.argv[1],'utf8'))", chemin], capture_output=True, text=True)
    return r.returncode == 0


def banc(tmp, sections):
    r = subprocess.run(['node', 'tools/banc_m02.js'], cwd=tmp, capture_output=True, text=True, timeout=900,
                       env=dict(os.environ, TZ='Europe/Paris', M02_SEULEMENT=sections))
    out = r.stdout + r.stderr
    rouges = []
    for l in out.split('\n'):
        m = re.match(r'^\s+!!\s+(\S+)', l)
        if m:
            rouges.append((m.group(1), l.strip()[:150]))
    plante = r.returncode not in (0, 1) or 'CRASH' in out
    return rouges, plante, out


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    t0 = arbre({})
    rouges, plante, out0 = banc(t0, '')
    shutil.rmtree(t0, ignore_errors=True)
    m = re.search(r'(\d+) OK / (\d+) rouge', out0)
    if rouges or plante or not m:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', [r[1] for r in rouges[:3]], 'plantage' if plante else ''); return 1
    print('  arbre sain : 0 rouge (%s OK) — point de depart valide\n' % m.group(1))
    conformes = total = 0
    sources = {f: open(os.path.join(SRC, f), encoding='utf-8').read() for f in MUTABLES}
    for nom, fichier, ancre, remplace, attendus, sections, attendu in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        total += 1
        src = sources[fichier]
        n = src.count(ancre)
        if n != 1:
            print('  INVALIDE  %s (ancre trouvee %d fois dans %s, 1 attendue)' % (nom, n, fichier)); continue
        tmp = arbre({fichier: src.replace(ancre, remplace, 1)})
        if not syntaxe_ok(os.path.join(tmp, fichier)):
            print('  INVALIDE  %s (syntaxe cassee par la mutation)' % nom); shutil.rmtree(tmp, ignore_errors=True); continue
        rouges, plante, out = banc(tmp, sections)
        shutil.rmtree(tmp, ignore_errors=True)
        ids = [r[0] for r in rouges]
        touche = [a for a in attendus if a in ids]
        ok = (attendu == 'GARDE' and bool(touche) and not plante) or (attendu == 'OK' and not rouges and not plante)
        conformes += 1 if ok else 0
        print('  %s %s -> %d rouge(s)%s%s' % ('CONFORME    ' if ok else 'NON CONFORME', nom, len(rouges), ' (PLANTAGE : il ne prouve rien)' if plante else '',
                                           ('  [attendu parmi : %s ; rouge : %s]' % (', '.join(attendus), ', '.join(touche) or 'AUCUN')) if attendu == 'GARDE' else ''))
        for r in (rouges if os.environ.get('MUT_DETAIL') else rouges[:2]):
            print('        ' + r[1])
    print('\n  ==== %d / %d mutations conformes ====' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    sys.exit(main())
