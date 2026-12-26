#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — PROT-A : les temoins B-PC savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Un temoin « canari » (arbre sain) tourne aussi au milieu des
passes paralleles : s'il rougit, les passes paralleles ne sont pas fiables et le controle est refuse.
Conforme = au moins un des temoins ATTENDUS rougit.
Usage : python3 tools/mut_protection_comptes.py [ID[,ID...]]   (MUT_PAR=4 : passes en parallele)
"""
import concurrent.futures, os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, SE, IX, ST, CO = 'app.js', 'setup.js', 'index.html', 'state.js', 'constants.js'

MUT = [
    ('M01', 'la regle entiere debranchee', AP, "if(!e||!c||e===c||!_telephoneRempli()) return '';", "return '';", 'PC-02 PC-02b PC-03b PC-04 PC-05 PC-06'),
    ('M02', 'porte Profil > Restaurer', SE, "const refus=_refusAutreCompte(email);   // PROT-A : refus avant tout échange, rien n'est écrit", "const refus='';", 'PC-02'),
    ('M03', 'porte code de « Restaurer »', SE, "const refus=_refusAutreCompte((document.getElementById('restore-email-inp')||{}).value);", "const refus='';", 'PC-02b'),
    ('M04', 'porte « Restaurer depuis mon email »', SE, "const refus=_refusAutreCompte(saisi||S.email);", "const refus='';", 'PC-03c'),
    ('M05', 'champ Admin accepte un autre compte', AP, "    : _refusAutreCompte(v);", "    : '';", 'PC-03b'),
    ('M06', 'champ Admin vide accepte', AP, "    : !v ? ((_compteTelephone()&&_telephoneRempli())?_messageCompteEnPlace():'')", "    : !v ? ''", 'PC-03d'),
    ('M07', 'champ Admin sans controle de format', AP, "const refus=(v&&!_obEmailValide(v)) ?", "const refus=(v&&false) ?", 'PC-12b'),
    ('M08', 'champ Admin ecrit a la frappe (ancien)', IX, 'onchange="_validerEmailAdmin(this)"', 'oninput="S.email=this.value.trim();persist();"', 'PC-03'),
    ('M09', 'porte inscription « Restaurer »', AP, "const refus=_refusAutreCompte(email); if(refus){toast(refus,'error');return;}   // PROT-A : refus avant tout échange", "const refus='';", 'PC-04'),
    ('M10', 'porte inscription « COMMENCER »', AP, "const refus=_refusAutreCompte(emailFinal);   // PROT-A : refus avant tout échange, rien n'est écrit", "const refus='';", 'PC-05'),
    ('M11', 'fin d\'inscription sans garde', AP, "if(_refusAutreCompte(emailFinal)) emailFinal='';", "if(false) emailFinal='';", 'PC-05b'),
    ('M12', 'fin d\'inscription efface le compte en place (ancien)', AP, "if(!emailFinal.trim()&&!enPlace){S.email='';_oublierEmailLocal();}", "if(!emailFinal.trim()){S.email='';_oublierEmailLocal();}", 'PC-05c'),
    ('M13', 'code « COMMENCER » memorise avant controle', AP, "const refus=_refusAutreCompte((document.getElementById('ob-email-final')||{}).value); if(refus){toast(refus,'error');return;}", "", 'PC-14b'),
    ('M14', 'code « Restaurer » (inscription) memorise avant controle', AP, "const refus=_refusAutreCompte((document.getElementById('ob-email')||{}).value); if(refus){toast(refus,'error');return;}", "", 'PC-14'),
    ('M15', 'porte « Retrouver mes donnees »', AP, "const refus=_refusAutreCompte(email);   // PROT-A\n", "const refus='';\n", 'PC-06'),
    ('M16', 'restauration silencieuse sans garde', AP, "if(_refusAutreCompte(email))return false;   // PROT-A", "if(false)return false;   // PROT-A", 'PC-06b'),
    ('M17', 'restauration silencieuse efface sur « introuvable » (ancien)', AP, "      if(_telephoneRempli()){ if(_ftToken())_restauResolue(); }\n      else { S.email='';try{localStorage.removeItem('ft4_email');}catch(e){} _restauResolue(); }", "      S.email='';try{localStorage.removeItem('ft4_email');}catch(e){} _restauResolue();", 'PC-10'),
    ('M18', 'restauration silencieuse : attente jamais levee', AP, "      if(_telephoneRempli()){ if(_ftToken())_restauResolue(); }\n      else {", "      if(_telephoneRempli()){ }\n      else {", 'PC-10'),
    ('M19', 'demarrage efface sur « introuvable » (ancien)', AP, "if(_telephoneRempli()){ if(_ftToken())_restauResolue(); }   // PROT-A : rien n'est effacé sur un téléphone plein", "if(false){}", 'PC-09'),
    ('M20', 'demarrage applique un autre compte', AP, "&&_localEmpty&&!_refusAutreCompte(S.email)){", "&&_localEmpty){", 'PC-18'),
    ('M21', 'secours IndexedDB sans garde', AP, "if(_refusAutreCompte(email))return;   // PROT-A : un indice", "if(false)return;   // PROT-A : un indice", 'PC-08'),
    ('M22', 'cookie de secours sans garde', IX, "&&(!tp||tp===ce.toLowerCase())&&!localStorage", "&&!localStorage", 'PC-07'),
    ('M23', 'compte = adresse seule, jeton ignore', AP, "if(proprio) return proprio;", "if(false) return proprio;", 'PC-07b'),
    ('M24', 'adresse en attente (non prouvee) compte quand meme', AP, "if(typeof _restauAttendue==='function'&&_restauAttendue()) return '';\n", "if(false) return '';\n", 'PC-12'),
    ('M25', 'zones fragiles de l\'inscription comptees comme donnees', AP, ".replace(/Zones fragiles : [^.]*\\./g,'')", "", 'PC-01c PC-16'),
    ('M26', 'repas ignores par la regle', AP, "if(['sessions','prs','foodLog',", "if(['sessions','prs',", 'PC-16'),
    ('M27', 'attente posee meme sur son compte en place', AP, "if((!s||s===e)&&_telephoneRempli()&&!_restauAttendue()&&_compteTelephone()===e){", "if(false){", 'PC-13c PC-19c'),
    ('M28', 'Profil > Restaurer pose l\'attente (ancien)', SE, "if(!_monCompteRempli&&(_prevEmail!==email||!(S.sessions&&S.sessions.length)))_restauPoser();", "if(_prevEmail!==email||!(S.sessions&&S.sessions.length))_restauPoser();", 'PC-13 PC-13b'),
    ('M29', 'demande de recuperation gardee apres abandon', AP, "window._ftRestaurerApresProtect=false;   // PROT-A : seul le bouton", "// PROT-A : seul le bouton", 'PC-17'),
    ('M30', '« Proteger et recuperer » ne recupere plus', SE, "window._ftRestaurerApresProtect=!(S.sessions&&S.sessions.length);", "window._ftRestaurerApresProtect=false;", 'PC-15'),
    ('M31', 'inscription : la preuve faite ne restaure plus', AP, "if((window._ftRestaurerApresProtect||(!localStorage.getItem('ft4_ob2')&&window._obProtectionDepuis))&&", "if((window._ftRestaurerApresProtect)&&", 'PC-15b'),
    ('M32', 'deux fenetres : donnees lues dans la fenetre seule', AP, "if(_donneesSaisies(S)||_donneesSaisies(_donneesDuDisque())) return true;", "if(_donneesSaisies(S)) return true;", 'PC-19 PC-19b'),
    ('M33', 'deux fenetres : adresse ecrite ignoree', AP, "    if(ecrit) return ecrit;\n", "    if(false) return ecrit;\n", 'PC-19 PC-19b'),
    ('M34', 'deux fenetres : mon compte juge sur la fenetre seule (ancien)', AP, "&&_compteTelephone()===e){ if(!s) S.email=email; return; }", "&&s===e){ return; }", 'PC-19c'),
    ('M35', 'deux fenetres : une cle de stockage mal nommee', AP, "foodLog:'foodlog',", "foodLog:'food_log',", 'PC-16'),
    ('M36', 'sante (cycle, contraception, tabac) ignoree', AP, "'mensCycleStart','contraception','smoker',", "", 'PC-20'),
    ('M37', 'discipline par defaut comptee', AP, "(E.discipline&&E.discipline!=='muscu')", "E.discipline", 'PC-01c PC-20'),
    ('M38', 'reponses d\'inscription du questionnaire comptees', AP, "quiz(E.coachQuiz,['place','time','freq'])", "quiz(E.coachQuiz,[])", 'PC-01c PC-20'),
    ('M39', 'une nouvelle cle de stockage mal nommee', AP, "dietRestrictions:'diet_restr',", "dietRestrictions:'dietrestr',", 'PC-20'),
    ('M40', 'seance VIDE comptee (ancien)', AP, "if([E.wkt,E.wktDraft].some(w=>w&&(plein(w.exs)||cardio(w.cardio)||cardio(w.cardioAvant)))) return true;", "if(E.wkt||E.wktDraft) return true;", 'PC-01d PC-20'),
    ('M41', 'ancien 1,55 sans provenance compte', AP, "&&(E.activitySrc==='choisi'||act!==1.55)", "", 'PC-20'),
    ('M42', 'seance cardio seul ignoree', AP, "||cardio(w.cardio)||cardio(w.cardioAvant)", "", 'PC-20'),
    ('M43', 'phase nutrition choisie ignoree', AP, "||(E.nutritionPhase&&E.nutritionPhase!=='charge')", "", 'PC-20'),
    ('M44', 'debriefs de Milo ignores', AP, "||plein(reg.sessionLog)", "", 'PC-20'),
    ('M45', 'phase par defaut comptee', AP, "(E.nutritionPhase&&E.nutritionPhase!=='charge')", "E.nutritionPhase", 'PC-01c PC-20'),
    ('M46', 'A2 : le refus ignore le compte reserve', AP, "function _compteReserve(){ return _compteTelephone()||_restauCompte(); }", "function _compteReserve(){ return _compteTelephone(); }", 'PC-21 PC-26'),
    ('M47', 'A2 : Profil > Restaurer ne reserve rien', SE, "_restauNoter(email,data.needsCode);   // PROT-A (A2)", "if(false)_restauNoter(email);   // PROT-A (A2)", 'PC-21 PC-22b PC-22c'),
    ('M48', 'A2 : reservation limitee aux comptes proteges (ancien)', SE, "_restauNoter(email,data.needsCode);   // PROT-A (A2)", "if(!data.needsCode)_restauNoter(email);   // PROT-A (A2)", 'PC-22b PC-22c'),
    ('M49', 'A2 : le demarrage ne reserve rien', AP, "if(d2.error==='auth'||_authEstVerrou(d2)) _restauNoter(S.email,d2.needsCode);", "if(false) _restauNoter(S.email);", 'PC-26c'),
    ('M50', 'A2 : les portes d\'inscription ne reservent pas', AP, "_restauPoser();_restauNoter(e);persist();", "_restauPoser();persist();", 'PC-24 PC-25 PC-25b PC-25c PC-25e'),
    ('M51', 'A2 : « Ce n\'est pas mon compte » inerte', AP, "  if(!_restauCompte()) return;\n", "  return;\n", 'PC-23'),
    ('M52', 'A2 : lien de sortie absent', AP, "if(st&&!_compteTelephone()&&_restauCompte()) st.insertAdjacentHTML", "if(false) st.insertAdjacentHTML", 'PC-21 PC-22c PC-23 PC-25f'),
    ('M53', 'A2 : reservation gardee apres la fin de l\'attente', ST, "localStorage.removeItem('ft4_restau_attendue'); localStorage.removeItem('ft4_restau_compte');", "localStorage.removeItem('ft4_restau_attendue');", 'PC-21b PC-23 PC-24'),
    ('M54', 'A2 : reservation notee hors attente', ST, "if(_restauAttendue()&&!(sansCode&&_telephoneRempli())) localStorage", "if(!(sansCode&&_telephoneRempli())) localStorage", 'PC-13 PC-13b PC-13c PC-19c PC-22 PC-21b'),
    ('M55', 'A2 : « reconnecter » refuse sans proposer la sortie', AP, "st.textContent='🔒 '+refus; _sortieReservation(st,email);}", "st.textContent='🔒 '+refus;}", 'PC-25f'),
    ('M56', 'A2 : sans code reserve meme sur un telephone plein (faute de frappe bloquante)', ST, "if(_restauAttendue()&&!(sansCode&&_telephoneRempli())) ", "if(_restauAttendue()) ", 'PC-12 PC-22'),
    ('M57', 'A2 : reprise par cookie sans reservation', IX, "localStorage.setItem('ft4_restau_compte',ce.toLowerCase());", "", 'PC-26b'),
    ('M58', 'A2 : « reconnecter » ne reserve pas', AP, "if(d.status==='error'&&(d.error==='auth'||_authEstVerrou(d))) _restauNoter(email,d.needsCode);", "if(false) _restauNoter(email);", 'PC-25d'),
    ('M59', 'A3 : contradiction jeton / adresse jamais vue (v1279)', AP, "  if(e&&_reunionATrancher(e)) return 'Ce", "  if(false) return 'Ce", 'PC-27 PC-27b PC-27c PC-27d PC-29 PC-29b PC-29d PC-30'),
    ('M60', 'A3 : refus sans sortie (la regression ecartee par D-211)', AP, "  if(st&&e&&_reunionATrancher(e)){", "  if(false){", 'PC-27c PC-27e PC-29e'),
    ('M61', 'A3 : « Ne rien changer » vaut accord', AP, "  if(oui&&autre){", "  if(autre){", 'PC-27c PC-27d'),
    ('M62', 'A3 : l\'accord n\'est pas retenu (question en boucle)', AP, "window._ftReunionOk!==e+'|'+autre&&", "", 'PC-27e PC-28 PC-29e'),
    ('M63', 'A3 : la question aussi sur un telephone vide', AP, "window._ftReunionOk!==e+'|'+autre&&_telephoneRempli();", "window._ftReunionOk!==e+'|'+autre;", 'PC-30b'),
    ('M64', 'A3 : la question aussi pour une adresse seulement en attente', AP, "return autre&&_restauCompte()===autre ? '' : autre;", "return autre;", 'PC-30b'),
    ('M73', 'A3 : toute recuperation en attente fait taire la question (trou N3)', AP, "return autre&&_restauCompte()===autre ? '' : autre;", "return _restauAttendue() ? '' : autre;", 'PC-28b PC-30d'),
    ('M74', 'A3 : attente sur un compte inconnu : question sautee', AP, "return autre&&_restauCompte()===autre ? '' : autre;", "return _restauAttendue()&&_restauCompte()!==jeton ? '' : autre;", 'PC-30d'),
    # A3, envois en pause (26/12/2026)
    ('M75', 'pause : aucun envoi retenu (ancien)', CO, "if(opts&&_ftEnvoiEnPause(opts.body)) return", "if(false) return", 'PC-31 PC-36'),
    ('M76', 'pause : saveProfile oublie', CO, "['saveProfile','logSession','cloudSave'];", "['logSession','cloudSave'];", 'PC-31'),
    ('M77', 'pause : logSession oublie', CO, "['saveProfile','logSession','cloudSave'];", "['saveProfile','cloudSave'];", 'PC-31'),
    ('M78', 'pause : miroir oublie', CO, "['saveProfile','logSession','cloudSave'];", "['saveProfile','logSession'];", 'PC-31'),
    ('M79', 'pause : la sonde Admin est retenue', CO, "return !!o&&!o.token&&(", "return !!o&&(", 'PC-31c'),
    ('M80', 'pause : telephones normaux retenus', CO, "||typeof _autreAdresse!=='function'||!_autreAdresse()) return false;", "||typeof _autreAdresse!=='function') return false;", 'PC-37'),
    ('M81', 'pause : levee par l\'accord seul', CO, "||!_autreAdresse()) return false;", "||!_autreAdresse()||window._ftReunionOk) return false;", 'PC-36'),
    ('M82', 'pause : bandeau absent', AP, "if(_autreAdresse()) return true;   // A3", "if(false) return true;   // A3", 'PC-32'),
    ('M83', 'pause : rien a l\'ouverture', AP, "if(_autreAdresse()) toast('🔒 Sauvegarde en ligne en pause", "if(false) toast('🔒 Sauvegarde en ligne en pause", 'PC-32b'),
    ('M84', 'pause : le bandeau ne cherche pas la preuve', AP, "    _ftBootstrapJeton(true);   // code saisi", "    // code saisi", 'PC-35b PC-38'),
    ('M85', 'pause : code faux essaye a chaque affichage', AP, "if(relance&&window._ftJetonEssaye===_essai) return;", "", 'PC-35'),
    ('M86', 'pause : champ de restauration laisse sur l\'adresse du profil', AP, "const i=document.getElementById('restore-email-inp'); if(i) i.value='';", "", 'PC-33'),
    ('M87', 'pause : pas de saisie du code si deja protege', AP, "+(_autreAdresse()?'<button onclick=\"closeProtect();_saisirCodeResync()\"", "+(false?'<button onclick=\"closeProtect();_saisirCodeResync()\"", 'PC-35b'),
    ('M88', 'pause levee : ni bandeau efface ni reprise', AP, "if(_deux&&!_autreAdresse()){", "if(false){", 'PC-34 PC-35b PC-38'),
    ('M65', 'A3 : adresse de la fenetre ignoree', AP, "[net(localStorage.getItem('ft4_email')),net(S.email)].find", "[net(localStorage.getItem('ft4_email'))].find", 'PC-30'),
    ('M66', 'A3 : adresse du telephone ignoree (vieille fenetre)', AP, "[net(localStorage.getItem('ft4_email')),net(S.email)].find", "[net(S.email)].find", 'PC-30'),
    ('M67', 'A3 : majuscules prises pour un autre compte', AP, "const net=v=>String(v||'').trim().toLowerCase(), jeton", "const net=v=>String(v||''), jeton", 'PC-30b PC-11 PC-11b'),
    ('M68', 'A3 : l\'autre compte obtient la question au lieu du refus', AP, "return !!autre&&e===_compteTelephone()&&", "return !!autre&&", 'PC-29c'),
    ('M69', 'A3 : sortie absente de « Restaurer »', SE, "      _sortieReservation(st,email); }", "      _sortieReservation(st); }", 'PC-27c PC-27e PC-28'),
    ('M70', 'A3 : sortie absente de « reconnecter »', AP, "st.textContent='🔒 '+refus; _sortieReservation(st,email);}", "st.textContent='🔒 '+refus; _sortieReservation(st);}", 'PC-29e'),
    ('M71', 'A3 : l\'accord de « reconnecter » relance l\'autre fenetre', AP, "relancer=(ou&&ou.id==='reconnect-status')?doReconnect:doRestoreAccount;", "relancer=doRestoreAccount;", 'PC-29e'),
    ('M72', 'A3 : jeton sans compte connu : question posee a tort', AP, "const autre=jeton ? [net", "const autre=true ? [net", 'PC-30b'),
]


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_pc_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone'))
    return tmp, a


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_protection_comptes.js'], cwd=arbre, capture_output=True, text=True, timeout=1800,
                       env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    rouges = re.findall(r'ROUGE (PC-[0-9]+[a-z]?)', out)
    if r.returncode not in (0, 1) or 'PLANTAGE' in out:
        rouges.append('PLANTAGE')
    total = re.search(r'\d+ OK / \d+ rouge', out)
    return rouges, (total.group(0) if total else 'pas de total')


def jouer(m):
    ident, label, fichier, avant, apres, attendus = m
    tmp, arbre = cloner()
    try:
        chemin = os.path.join(arbre, fichier)
        src = open(chemin, encoding='utf-8').read()
        if src.count(avant) != 1:
            return ident, label, 'INVALIDE', 'ancre x%d' % src.count(avant)
        open(chemin, 'w', encoding='utf-8').write(src.replace(avant, apres, 1))
        rouges, total = banc(arbre)
        touches = [x for x in attendus.split() if x in rouges]
        verdict = 'GARDE' if touches else 'RATE'
        return ident, label, verdict, '%s | attendus rouges : %s | tous : %s' % (total, ','.join(touches) or '-', ','.join(rouges) or '-')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def sain():
    tmp, arbre = cloner()
    try:
        return banc(arbre)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    voulus = set(x for x in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if x)
    rouges, total = sain()
    if rouges:
        print('!! ARBRE SAIN DEJA ROUGE — controle refuse :', total, rouges)
        return 1
    print('arbre sain : %s (point de depart valide)\n' % total, flush=True)
    liste = [m for m in MUT if not voulus or m[0] in voulus]
    par = int(os.environ.get('MUT_PAR', '4'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=par) as pool:
        futurs = [pool.submit(jouer, m) for m in liste]
        canari = pool.submit(sain) if par > 1 else None
        resultats = []
        for f in concurrent.futures.as_completed(futurs):
            ident, label, verdict, det = f.result()
            resultats.append(verdict)
            print('%-4s %-9s %-58s %s' % (ident, verdict, label, det), flush=True)
        if canari is not None:
            r, t = canari.result()
            print('\ncanari (arbre sain, en parallele) : %s %s' % (t, ','.join(r) or ''), flush=True)
            if r:
                print('!! canari rouge : passes paralleles non fiables, controle refuse')
                return 1
    ok = resultats.count('GARDE')
    print('\n%d/%d mutations gardees' % (ok, len(resultats)))
    return 0 if ok == len(resultats) else 1


if __name__ == '__main__':
    raise SystemExit(main())
