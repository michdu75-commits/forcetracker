#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — B-F2IDENT / B-F3VERROU / B-F3CLIENT (F2 + F3) : les temoins savent-ils ROUGIR ? (R17, R35 : « un test qui ne peut pas rougir rassure sans rien mesurer »)

[!!] CHAQUE mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60). Le controle fait, dans cet ordre :
  ① VERT AVANT MUTATION — le banc `tools/banc_sec_f2f3.js` sur l'arbre tel quel (corrige) doit etre a 0 rouge : point de depart valide ;
  ② MUTATIONS — chacune, posee sur l'arbre corrige, doit faire rougir AU MOINS les temoins attendus (et aucun plantage) ;
     une mutation « REINJECTION » remet UNE piece du comportement anterieur : c'est le « rouge avant » piece par piece (le rouge avant de
     l'ensemble — arbre de master + ces temoins — est archive a part, dans le bilan) ;
     les mutations « EQUIVALENTE » (un commentaire, un nom de variable) doivent laisser le banc VERT ;
     les mutations « INSTRUMENT » visent le banc lui-meme (cache qui ne retient rien, horloge figee, compteur aveugle) : si l'instrument
     est aveugle, un temoin doit le voir — sinon il ne mesurait rien.
  ③ COUVERTURE — la liste des temoins qui n'ont rougi sous AUCUNE mutation (ils rassurent sans avoir prouve qu'ils mordent).
Usage : python3 tools/mut_sec_f2f3.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=MF3-07 : une mutation · MUT_PAR=3 : parallelisme)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_sec_f2f3.py
"""
import os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CO, AP, SE, TS, SA = 'Code.js', 'app.js', 'setup.js', 'tests/parcours/sec_f2f3.js', 'tests/parcours/sec_admin.js'

def m(nom, remplacements, attendus, genre='GARDE', cible='serveur'):
    return (nom, remplacements, set(attendus), genre, cible)

F2 = lambda *x: ['B-F2IDENT-' + i for i in x]
F3 = lambda *x: ['B-F3VERROU-' + i for i in x]
CL = lambda *x: ['B-F3CLIENT-' + i for i in x]

# ───────────────────────────── ancres de Code.js ─────────────────────────────
A_CONFIRM_SERIE = "function _confirmSerie_(fn) {\n  var r = _authSerie_(fn, 10000);\n  return r === _AUTH_SANS_VERROU_ ? fn() : r;\n}"
A_RAZ_SERIE = "function _authRazSerie_(email) {\n  if (_authSerie_(function () { _authRaz_(email); return true; }) === _AUTH_SANS_VERROU_) _authRaz_(email);\n}"
A_PLAFOND_VERIF = "      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }\n      if (cur.code !== code)    {"
A_PLAFOND_SET = "      if (cur.tries >= 5)       { delete map[email]; save(); return {status:'toomany'}; }\n      if (cur.code !== confirm) {"
A_CONSO_VERIF = "      if (cur.code !== code)    { cur.tries++;       save(); return {status:'invalid'}; }\n      delete map[email]; save();\n      return null;"
A_CONSO_SET = "      if (cur.code !== confirm) { cur.tries++;       save(); return {status:'invalid'}; }\n      delete map[email]; save();\n      return null;"
A_PORTE = ("    var _jid = _jetonIdentite_(body.token);\n"
           "    if (!_jid.ok) return json_({status:'error', error:'token', raison:_jid.raison, reply:'Reconnecte ton appareil pour utiliser Milo 👍'});\n"
           "    body.email = _jid.email;\n")
A_VERIF = "    var _jid = _jetonIdentite_(body.token);\n"
A_EMAIL = "    body.email = _jid.email;\n"
A_REPLY = "raison:_jid.raison, reply:'Reconnecte ton appareil pour utiliser Milo 👍'}"
A_LISTE = "'summarizeCoach','generateMealPlan','seanceJson'];"
A_COMPTE = "    var _q2 = _arme ? _aiQuotaBlock_(body.email) : {blocked:false};\n"
A_RET = "blocked: _arme && _q2.blocked"
A_ARME = "    if (arme) { sp.setProperty('AI_CAP_SEEN', 'armed|' + maintenant + '|' + (v[2] || '')); return; }\n"
A_ANON = "      sp.setProperty('AI_CAP_SEEN', (v[0] || '') + '|' + (v[1] || '') + '|' + maintenant);\n"
A_DEBIT = "    if (!dernier || (Date.now() - dernier) > 10 * 60 * 1000)\n"
A_GMAX = "      globalMax: _pl.globalMax,\n"
A_EMAX = "      emailMax: _pl.emailMax,\n"
A_DEF = "    globalMax: parseInt(sp.getProperty('AI_GLOBAL_MAX'), 10) || 600, // total / jour (baissé de 1500 : borne le coût en cas d'abus)\n"
A_ANONAT = "      capAnonAt: _seen[2] || null,   // dernier appel de comptage SANS secret valide (diagnostic, jamais un état)\n"
# ── la tentative sans jeton se joue SOUS le verrou d'utilisateur (`_authCheck_` / `_authSerie_`) : pré-contrôle SANS verrou, puis relecture · comparaison · inscription SOUS verrou ──
A_V0DECL = "    var v0 = _authVerrou_(email);"
A_V0 = "    if(v0.locked) return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v0.retryAfterSec};\n"
A_V2 = "      if(v.locked) return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v.retryAfterSec};\n"
A_RELU = "      var v = _authVerrou_(email);\n"
A_BON = "    var bon=function(){ return _sha256hex_(salt+'|'+String(code==null?'':code))===hash; };\n"
A_JETONLIGNE = "    if(jetonValide) return bon() ? {ok:true, opted:true} : {ok:false, opted:true, blocked:false};   // jeton valide : ni verrou ni compte d'échecs — le code reste exigé\n"
A_RAZ = "        if(v.fenetre.length || v.jour) _authRaz_(email);\n"
A_NOTER = "      _authEchecNoter_(email);\n      return {ok:false, opted:true, blocked:false};\n"
A_SERIE0 = "  if (typeof LockService === 'undefined' || !LockService || typeof LockService.getUserLock !== 'function') return fn();\n"
A_TRY1 = "if (!v.tryLock(ms || 3000)) return _AUTH_SANS_VERROU_; }"
A_TRY2 = "  catch (e) { return _AUTH_SANS_VERROU_; }\n"
A_FIN = "  try { return fn(); } finally { try { v.releaseLock(); } catch (e) {} }\n"
A_SANS = "    return r === _AUTH_SANS_VERROU_ ? {ok:false, opted:true, indeterminate:true} : r;"
A_CACHEPUT = "if (typeof CacheService !== 'undefined' && CacheService) CacheService.getScriptCache().put(_authCleCache_(email), JSON.stringify(f), Math.ceil(_AUTH_FENETRE_MS_ / 1000));"
A_JOURLIRE = "    var q = JSON.parse(raw), tz = Session.getScriptTimeZone() || 'Europe/Paris';\n"
A_MINUITTZ = "    var h = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Europe/Paris', 'HH:mm:ss').split(':');\n"
# ── nouveau code : EXACTEMENT 6 chiffres (serveur) ──
A_REGEX = r"!/^\d{6}$/.test(newCode)"
A_FMTLIGNE = ("    if (!body.remove && !/^\\d{6}$/.test(newCode)) return json_({status:'error', error:'format'}); // F3 : un NOUVEAU code fait EXACTEMENT 6 chiffres (sauf désactivation) — "
              "vérifié AVANT le code e-mail (il n'est pas consommé) ; les anciens codes restent valides\n")
A_APRESCONSO = "    if (verdict) return json_(verdict);\n    // 2a) DÉSACTIVATION"   # 03/12/2026 : la consommation du code vit désormais DANS la fermeture `_confirmSerie_` ; « après la consommation » = juste après `if (verdict) …`
A_CATCHB = "  }catch(e){ return {ok:false, opted:true, indeterminate:true}; }\n"
A_CATCHC = "  catch(e){ return {ok:false, opted:false, indeterminate:true}; }  // (c) on ne sait pas si le compte est protégé → refus RÉESSAYABLE\n"
A_INDET = "  if (a && a.indeterminate) return { status: 'error', error: 'unavailable', retryable: true };\n"
A_LOCKED = "  if (a && a.locked) return { status: 'error', error: 'locked', blocked: true, retryAfterSec: a.retryAfterSec };\n"
A_NEEDS = "  if (lecture) r.needsCode = !!(a && a.needsCode);\n"
A_MAX5 = "var _AUTH_FENETRE_MAX_ = 5; "
A_MS15 = "var _AUTH_FENETRE_MS_  = 15 * 60 * 1000;"
A_J20 = "var _AUTH_JOUR_MAX_    = 20; "
A_MINUIT = "    return (s > 0 && s <= 86400) ? s : 3600;\n"
A_DATE = "q.date === Utilities.formatDate(new Date(), tz, 'yyyyMMdd') && "
A_CLE = "function _authCleCache_(email) { return 'af_' + String(email).slice(0, 240); }"
A_RAZSET = "    _authRazSerie_(email);   // F3 : la preuve par e-mail est la VOIE DE RÉCUPÉRATION — elle défait un verrou (jamais le contraire : elle ne passe pas par `_authCheck_`)\n"
A_RAZREM = "if (body.remove) { sp.deleteProperty('auth_' + email); _authRazSerie_(email); return"
A_JDC = "  return !!(j.ok && String(j.email).toLowerCase() === String(email || '').toLowerCase());"
A_LECT = "_lectureAutorisee_(email, body.authCode, _jetonDuCompte_(body.token, email))"
A_ECRIT = "    const _a = _authCheck_(email, body.authCode, _id.mode === 'jeton');"
A_SANTE = "    var a = _authCheck_(email, body.authCode, _id.mode === 'jeton');\n"
A_SANSCODE = "  if(stored.length<20) return {ok:true, opted:false};            // (a) pas de code → accès libre (comportement actuel)\n"
A_CACHE = "  } catch (e) { return []; }   // un cache illisible ou en panne n'enferme personne : le compteur du jour reste le filet"
A_GET = ("    const _a = _lectureAutorisee_(email, p.authCode);\n"
         "    if (!_a.ok) return json_(_authRefus_(_a, true));")
A_JETONIND = "    if (a.locked || a.indeterminate) return json_(_authRefus_(a));    // verrouillé / indisponible : jamais « pas de code », jamais un jeton\n"
A_CAPKNOWN = "      capKnown: !!_seen[0],\n"
A_IDENT = "blocked:!!q.blocked, scope:q.scope || ''});"
A_EMAXDEF = "    emailMax:  parseInt(sp.getProperty('AI_EMAIL_MAX'), 10)  || 50   // / jour / email (baissé de 100)\n"
C_DESARME = "Il manque le secret <code>FT_COUNT_TOKEN</code> dans le Worker Cloudflare.'+_perime));"
A_JOURNOTE = "  _dailyCounterBlock_('authfail_' + email, _AUTH_JOUR_MAX_);\n"

# ───────────────────────────── ancres de app.js / setup.js ─────────────────────────────
C_OBR = "if(_authEstVerrou(data)||_authEstIndispo(data)){ toast(_authVerrouTexte(data),'error'); return; }"
C_OBC = "    }else if(_authEstVerrou(data)){\n"
C_RESYNC = "} else if(_authEstVerrou(d)||_authEstIndispo(d)){ toast(_authVerrouTexte(d),'error'); }"
C_DRAP = "        if(!_verrou){\n        window._ftAuthRefusee=true;"
C_MSG = "        const _msg = _verrou ? _authVerrouTexte(d2)\n"
C_TOK = "  try{ const t=_ftToken(); if(t) o.token=t; }catch(e){}\n"
C_MIN = r"  if(!/^\d{6}$/.test(nc)){toast('Ton code perso : exactement 6 chiffres','error');return;}"
C_ERRFMT = "format:'Ton code perso : exactement 6 chiffres',"
C_LIBELLE = "Celui que tu inventes et que tu retiendras (exactement 6 chiffres)."
C_RESYNCSAISIE = ("  const c=(typeof prompt==='function')?(prompt('Ton code perso (celui qui protège ce compte)')||'').trim():'';\n"
                  "  if(!c)return;\n")
C_PROP = "  let c=''; try{ const a=new Uint32Array(6); crypto.getRandomValues(a); for(let i=0;i<6;i++) c+=a[i]%10; }catch(e){ c=''; for(let i=0;i<6;i++) c+=Math.floor(Math.random()*10); }\n"
C_CEIL = "  if(s<3600) return 'Trop d\\'essais — réessaie dans '+Math.ceil(s/60)+' min';\n"
C_EST = "function _authEstVerrou(d){ return !!d && (d.error==='locked' || (d.error==='auth' && d.blocked===true)); }"
C_SETUP = "    if(_authEstVerrou(data)||_authEstIndispo(data)){\n      if(st){st.style.display='block';st.style.color='var(--orange)';st.textContent='🔒 '+_authVerrouTexte(data);}"
C_FETCH = "body:_loadProfileCorps(email)});\n  const txt=await resp.text();"
C_START = "const r2=await fetch(S.url,{method:'POST',redirect:'follow',signal:_ctrl.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:_loadProfileCorps(S.email)});"
C_ANON = "        const _anonApres=!!_ad&&(!_q||isNaN(_q)||_aT>_q.getTime());"
C_AD0 = "        const _ad0=_fdate(ai.capAnonAt);\n"

LEGACY_GET = "    const _a = _lectureAutorisee_(email, p.authCode);\n    if (!_a.ok) return json_({status:'error', error:'auth', blocked:_a.blocked, needsCode:!!_a.needsCode});"
MUT = [
    # ══════════ F2 — REINJECTIONS du comportement antérieur ══════════
    m("MF2-01 REINJECTION : la route IA directe n'exige plus de jeton (l'identité n'est plus vérifiée)", [(CO, A_PORTE, "")], F2('W1', 'W1b', 'W3', 'W4', 'W5', 'W9b'), 'REINJECTION'),
    m("MF2-02 l'adresse du JETON n'est plus écrite : quota, modèle et mémoire repartent sur l'adresse DÉCLARÉE", [(CO, A_EMAIL, "")], F2('W3', 'W4', 'W5', 'W9b')),
    m("MF2-03 le quota est consommé AVANT de vérifier l'identité (un refus laisse une trace)", [(CO, A_VERIF, "    _aiQuotaBlock_(body.email);\n" + A_VERIF)], F2('W1', 'W3')),
    m("MF2-04 le refus ne porte plus de réponse lisible par le client (pas de `reply`)", [(CO, A_REPLY, "raison:_jid.raison}")], F2('W1b')),
    m("MF2-05 une action IA sort de la liste fermée (seanceJson) : elle n'est plus gardée", [(CO, A_LISTE, "'summarizeCoach','generateMealPlan'];")], F2('00b', 'W1')),
    m("MF2-06 REINJECTION : le comptage consomme SANS le bon secret", [(CO, A_COMPTE, "    var _q2 = _aiQuotaBlock_(body.email);\n")], F2('W6a', 'W6b')),
    m("MF2-07 le comptage sans secret BLOQUE (Milo coupé) : la réponse suit le compteur au lieu de rester ouverte",
      [(CO, A_COMPTE, "    var _q2 = _aiQuotaBlock_(body.email);\n"), (CO, A_RET, "blocked: _q2.blocked")], F2('W6a')),
    m("MF2-08 REINJECTION : un appel SANS secret écrit l'état du plafond (il redevient « désarmé »)", [(CO, A_ANON, "      sp.setProperty('AI_CAP_SEEN', 'off|' + maintenant + '|' + maintenant);\n")], F2('W7b', 'W7c')),
    m("MF2-09 un appel avec le bon secret n'écrit plus « armé »", [(CO, A_ARME, A_ARME.replace("'armed|'", "'off|'"))], F2('W7b')),
    m("MF2-10 la date de l'appel sans secret n'est plus gardée (le diagnostic disparaît)", [(CO, A_ANON, A_ANON.replace("+ '|' + maintenant);", "+ '|');"))], F2('W7b', 'W7c', 'W7d')),
    m("MF2-11 l'observation sans secret s'écrit à CHAQUE requête (plus de plafond d'écritures)", [(CO, A_DEBIT, "    if (true)\n")], F2('W7d')),
    m("MF2-12 la route d'administration ne rend plus `capAnonAt`", [(CO, A_ANONAT, "")], F2('W7b', 'W7c')),
    m("MF2-13 REINJECTION (SECU-05) : le plafond global ANNONCÉ redevient 1500", [(CO, A_GMAX, "      globalMax: parseInt(sp.getProperty('AI_GLOBAL_MAX'), 10) || 1500,\n")], F2('W8a')),
    m("MF2-14 REINJECTION (SECU-05) : le plafond par adresse ANNONCÉ redevient 100", [(CO, A_EMAX, "      emailMax: parseInt(sp.getProperty('AI_EMAIL_MAX'), 10) || 100,\n")], F2('W8a')),
    m("MF2-15 le plafond global par défaut change (600 → 650) : l'annonce et l'application bougent ensemble, mais plus à 600", [(CO, A_DEF, A_DEF.replace('|| 600', '|| 650'))], F2('W8a')),
    # ══════════ F3 — REINJECTIONS du comportement antérieur ══════════
    m("MF3-01 REINJECTION : le verrou ne refuse jamais (le compteur n'est qu'une étiquette) — ni au pré-contrôle ni sous le verrou", [(CO, A_V0, ""), (CO, A_V2, "")], F3('T1', 'T2', 'T4a', 'T6a', 'T7', 'T8a', 'T13a', 'T14a', 'T14b'), 'REINJECTION'),
    m("MF3-02 REINJECTION : le code est COMPARÉ avant le verrou (le bon code passe malgré le verrou)",
      [(CO, A_V0, "    if(v0.locked && !bon()) return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v0.retryAfterSec};\n    if(v0.locked) return {ok:true, opted:true};\n")],
      F3('T1', 'T6a', 'T7', 'T14a'), 'REINJECTION'),
    m("MF3-03 un essai REFUSÉ pendant le verrou est compté (s'acharner prolonge l'attente)",
      [(CO, A_V0, "    if(v0.locked){ _authEchecNoter_(email); return {ok:false, opted:true, locked:true, blocked:true, retryAfterSec:v0.retryAfterSec}; }\n")], F3('T7')),
    m("MF3-04 la fenêtre tolère 6 échecs au lieu de 5", [(CO, A_MAX5, "var _AUTH_FENETRE_MAX_ = 6; ")], F3('T1', 'T6a')),
    m("MF3-05 la fenêtre dure 30 minutes au lieu de 15", [(CO, A_MS15, "var _AUTH_FENETRE_MS_  = 30 * 60 * 1000;")], F3('T1', 'T2', 'T7')),
    m("MF3-06 le plafond du jour tolère 30 échecs au lieu de 20", [(CO, A_J20, "var _AUTH_JOUR_MAX_    = 30; ")], F3('T4a')),
    m("MF3-07 un succès n'efface plus la fenêtre ni le compteur du jour", [(CO, A_RAZ, "")], F3('T3')),
    m("MF3-08 REINJECTION : le jeton valide n'exempte plus du verrou (le propriétaire est enfermé dehors)", [(CO, A_JETONLIGNE, "")], F3('T6a', 'T6c')),
    m("MF3-09 les échecs d'un appareil au jeton valide sont COMPTÉS (un tiers verrouille le propriétaire par ricochet)",
      [(CO, A_JETONLIGNE, "    if(jetonValide){ if(bon()) return {ok:true, opted:true}; _authEchecNoter_(email); return {ok:false, opted:true, blocked:false}; }\n")], F3('T6c')),
    m("MF3-10 le jeton valide ouvre le compte SANS le code (le verrou devient un laissez-passer)", [(CO, "  try{                                                           // (b) un code existe : tout ce qui échoue ici REFUSE\n",
                                                                                                      "  try{                                                           // (b) un code existe : tout ce qui échoue ici REFUSE\n    if(jetonValide) return {ok:true, opted:true};\n")], F3('T15', 'T6c')),
    m("MF3-11 le jeton d'UN AUTRE compte exempte aussi (l'adresse n'est plus comparée)", [(CO, A_JDC, "  return !!j.ok;")], F3('T6b')),
    m("MF3-12 la LECTURE ne présente plus le jeton au serveur (les lectures restent verrouillées)", [(CO, A_LECT, "_lectureAutorisee_(email, body.authCode)")], F3('T6a')),
    m("MF3-13 l'ÉCRITURE de profil ne transmet plus le jeton à la vérification", [(CO, A_ECRIT, "    const _a = _authCheck_(email, body.authCode);")], F3('T6a')),
    m("MF3-14 l'écriture de santé ne transmet plus le jeton à la vérification", [(CO, A_SANTE, "    var a = _authCheck_(email, body.authCode);\n")], F3('T6a')),
    m("MF3-15 REINJECTION : une exception pendant la vérification d'un compte PROTÉGÉ le laisse OUVERT", [(CO, A_CATCHB, "  }catch(e){ return {ok:true, opted:true}; }\n")], F3('T10'), 'REINJECTION'),
    m("MF3-16 REINJECTION : un compte dont on ne sait pas s'il est protégé est laissé OUVERT", [(CO, A_CATCHC, "  catch(e){ return {ok:true, opted:false}; }\n")], F3('T9'), 'REINJECTION'),
    m("MF3-17 « indisponible » ne se dit plus : il redevient « code incorrect » (le client effacerait le code)", [(CO, A_INDET, "")], F3('T9', 'T10')),
    m("MF3-18 « indisponible » n'est plus marqué réessayable", [(CO, A_INDET, A_INDET.replace(", retryable: true", ""))], F3('T9', 'T10')),
    m("MF3-19 le verrou répond « code incorrect » (error:\"auth\") au lieu de « verrouillé » : le client effacerait le code", [(CO, A_LOCKED, A_LOCKED.replace("error: 'locked'", "error: 'auth'"))], F3('T1', 'T13a', 'T14a')),
    m("MF3-20 le verrou ne dit plus le délai restant", [(CO, A_LOCKED, A_LOCKED.replace(", retryAfterSec: a.retryAfterSec", ""))], F3('T1', 'T13a')),
    m("MF3-21 un mauvais code perd sa forme historique (plus de `needsCode`)", [(CO, A_NEEDS, "")], F3('T13a', 'T13c')),
    m("MF3-22 le délai « jusqu'à minuit » est faux (toujours 1 h)", [(CO, A_MINUIT, "    return 3600;\n")], F3('T4a')),
    m("MF3-23 le compteur du jour ne se remet pas à zéro le lendemain", [(CO, A_DATE, "")], F3('T4b')),
    m("MF3-24 les échecs ne s'ajoutent plus au compteur du jour (plafond de 20 inopérant)", [(CO, A_JOURNOTE, "")], F3('T4a', 'T12')),
    m("MF3-25 tous les comptes partagent LA MÊME fenêtre (le verrou d'Alice enferme Carol)", [(CO, A_CLE, "function _authCleCache_(email) { return 'af_tous'; }")], F3('T14a')),
    m("MF3-26 un NOUVEAU code peut avoir 4 chiffres", [(CO, A_REGEX, r"!/^\d{4}$/.test(newCode)")], F3('T11')),
    m("MF3-27 un NOUVEAU code doit avoir 7 chiffres (6 refusés)", [(CO, A_REGEX, r"!/^\d{7}$/.test(newCode)")], F3('T11')),
    m("MF3-26b un NOUVEAU code peut mêler lettres et signes (6 caractères quelconques)", [(CO, A_REGEX, "newCode.length !== 6")], F3('T11')),
    m("MF3-26c un NOUVEAU code peut avoir 7 chiffres ou plus (« au moins 6 »)", [(CO, A_REGEX, r"!/^\d{6,}$/.test(newCode)")], F3('T11')),
    m("MF3-26d la règle des 6 chiffres n'est plus ANCRÉE (6 chiffres quelque part dans la saisie)", [(CO, A_REGEX, r"!/\d{6}/.test(newCode)")], F3('T11')),
    m("MF3-26e les chiffres arabes ou pleine chasse comptent comme des chiffres (Unicode)", [(CO, A_REGEX, r"!/^\p{N}{6}$/u.test(newCode)")], F3('T11')),
    m("MF3-26f la règle des 6 chiffres s'applique AUSSI à la désactivation de la protection (qui n'a pas de nouveau code)", [(CO, r"if (!body.remove && !/^\d{6}$/.test(newCode))", r"if (!/^\d{6}$/.test(newCode))")], F3('T8b')),
    m("MF3-26g le format n'est contrôlé qu'APRÈS la consommation du code reçu par e-mail (un format refusé fait perdre le code)",
      [(CO, A_FMTLIGNE, ""), (CO, A_APRESCONSO, "    if (verdict) return json_(verdict);\n    if (!body.remove && !/^\\d{6}$/.test(newCode)) return json_({status:'error', error:'format'});\n    // 2a) DÉSACTIVATION")], F3('T11c')),
    m("MF3-26h les ANCIENS codes sont refusés à la vérification dès qu'ils n'ont pas 6 chiffres (la règle déborde sur ce qui existe déjà)",
      [(CO, A_BON, "    var bon=function(){ return /^\\d{6}$/.test(String(code)) && _sha256hex_(salt+'|'+String(code==null?'':code))===hash; };\n")], F3('T11b')),
    m("MF3-28 la récupération par e-mail (nouveau code) n'efface plus le verrou", [(CO, A_RAZSET, "")], F3('T8a')),
    m("MF3-29 la désactivation par e-mail n'efface plus les compteurs", [(CO, A_RAZREM, "if (body.remove) { sp.deleteProperty('auth_' + email); return")], F3('T8b')),
    m("MF3-30 un compte SANS code se met à compter des échecs (compteur et cache créés pour rien)", [(CO, A_SANSCODE, "  if(stored.length<20){ _authEchecNoter_(email); return {ok:true, opted:false}; }\n")], F3('T5')),
    m("MF3-31 une panne du cache lève une exception jusque dans la vérification", [(CO, A_CACHE, "  } catch (e) { throw e; }")], F3('T12')),
    m("MF3-32 la lecture par GET reprend l'ancienne réponse (plus de « verrouillé »)", [(CO, A_GET, LEGACY_GET)], F3('T14a')),
    m("MF3-33 la demande de jeton par code ne dit plus « indisponible » (elle répond « pas de code »)", [(CO, A_JETONIND, "")], F3('T9')),
    # ══════════ F3 — la tentative se joue SOUS le verrou d'utilisateur (remplace MF3-34 → MF3-39 de la version d'avant, dont le repli « sans verrou » n'existe plus) ══════════
    m("MF3-34 l'état n'est PAS relu sous le verrou : la lecture périmée du pré-contrôle décide (le bon code passe après cinq échecs arrivés entre-temps)", [(CO, A_RELU, "      var v = v0;\n")], F3('T18')),
    m("MF3-35 la tentative n'est plus jouée sous le verrou : comparaison et inscription hors verrou (le service de verrou est ignoré)", [(CO, A_SERIE0, "  return fn();\n")], F3('T16a', 'T16b', 'T17a')),
    m("MF3-36 le verrou d'utilisateur n'est jamais rendu", [(CO, A_FIN, "  return fn();\n")], F3('T16a')),
    m("MF3-37 REINJECTION : sans verrou obtenu (occupé, service qui lève) la tentative est ÉVALUÉE quand même — l'ancien repli sans verrou",
      [(CO, A_TRY1, "if (!v.tryLock(ms || 3000)) v = null; }"), (CO, A_TRY2, "  catch (e) { v = null; }\n")], F3('T16b', 'T17a'), 'REINJECTION'),
    m("MF3-38 l'attente du verrou d'utilisateur passe de 3 s à 20 s", [(CO, "v.tryLock(ms || 3000)", "v.tryLock(ms || 20000)")], F3('T16a')),
    m("MF3-39 un jeton valide passe PAR le verrou d'utilisateur (le chemin du légitime n'est plus gratuit, et un verrou occupé le bloque)",
      [(CO, A_JETONLIGNE, "    if(jetonValide){ var rj = _authSerie_(function(){ return bon() ? {ok:true, opted:true} : {ok:false, opted:true, blocked:false}; }); return rj === _AUTH_SANS_VERROU_ ? {ok:false, opted:true, indeterminate:true} : rj; }\n")], F3('T16a', 'T16c')),
    m("MF3-40 le verrou renvoie le sel et l'empreinte du code (fuite dans la réponse)",
      [(CO, A_V0, A_V0.replace("retryAfterSec:v0.retryAfterSec}", "retryAfterSec:v0.retryAfterSec, h:stored}")), (CO, A_LOCKED, A_LOCKED.replace("retryAfterSec: a.retryAfterSec }", "retryAfterSec: a.retryAfterSec, h: a.h }"))], F3('T13b')),
    m("MF3-41 un compte SANS code prend le verrou d'utilisateur (une file d'attente pour qui n'a rien à protéger)", [(CO, A_SANSCODE, "  if(stored.length<20){ _authSerie_(function(){}); return {ok:true, opted:false}; }\n")], F3('T16a')),
    m("MF3-42 un compte DÉJÀ verrouillé fait la queue au verrou (plus de pré-contrôle sans verrou : un acharnement attend son tour)", [(CO, A_V0, "")], F3('T16a')),
    m("MF3-43 la relecture sous verrou ne refuse plus (l'état frais est lu, puis ignoré)", [(CO, A_V2, "")], F3('T18')),
    m("MF3-44 verrou NON obtenu : la réponse est « code incorrect » au lieu de « indisponible » (le client effacerait le code)", [(CO, A_SANS, "    return r === _AUTH_SANS_VERROU_ ? {ok:false, opted:true, blocked:false} : r;")], F3('T16b', 'T17a')),
    m("MF3-45 verrou NON obtenu : l'accès est OUVERT (échec ouvert)", [(CO, A_SANS, "    return r === _AUTH_SANS_VERROU_ ? {ok:true, opted:true} : r;")], F3('T16b', 'T17a')),
    m("MF3-46 une exception au rendu du verrou fait échouer la tentative (au lieu de la laisser jouée et inscrite)", [(CO, A_FIN, "  try { return fn(); } finally { v.releaseLock(); }\n")], F3('T16d')),
    m("MF3-47 chaque échec est inscrit DEUX fois (plus d'échecs inscrits que de codes évalués : l'enfermement arrive plus tôt)",
      [(CO, A_NOTER, "      _authEchecNoter_(email);\n      _authEchecNoter_(email);\n      return {ok:false, opted:true, blocked:false};\n")], F3('T1', 'T17a')),
    m("MF3-48 l'échec n'est inscrit que dans le compteur du jour (la fenêtre de 15 minutes n'est jamais écrite)", [(CO, A_CACHEPUT, "0;")], F3('T1', 'T17a')),
    # ══════════ F3 — le jour du verrou est celui de PARIS ══════════
    m("MF3-49 le jour du compteur se lit en UTC (l'écriture, elle, reste à Paris)", [(CO, A_JOURLIRE, "    var q = JSON.parse(raw), tz = 'UTC';\n")], F3('J1', 'J2', 'J3')),
    m("MF3-50 le délai « jusqu'à minuit » se compte jusqu'à minuit UTC", [(CO, A_MINUITTZ, "    var h = Utilities.formatDate(new Date(), 'UTC', 'HH:mm:ss').split(':');\n")], F3('J1', 'J2', 'J3')),
    m("MF3-51 le réglage du projet Apps Script n'est plus « Europe/Paris »", [('appsscript.json', '"timeZone": "Europe/Paris"', '"timeZone": "UTC"')], F3('J3')),
    # ── 03/12/2026 · LA RÉCUPÉRATION SOUS CONCURRENCE (T19 → T22) : le verrou tenu pendant l'opération sensible, et JAMAIS bloquant ──
    m("MRC-01 REINJECTION : le code en attente se lit et s'écrit SANS verrou (le défaut mesuré : 16 · 13 · 19 essais au lieu de 5 ; un code accepté par 2 à 10 appels)", [(CO, A_CONFIRM_SERIE, "function _confirmSerie_(fn) {\n  return fn();\n}")], F3('T20')),
    m("MRC-02 le code en attente n'attend le verrou que 3 s (la file maximale de 30 exécutions ne tient plus)", [(CO, "var r = _authSerie_(fn, 10000);", "var r = _authSerie_(fn, 3000);")], F3('T20')),
    m("MRC-03 ÉCHEC FERMÉ : sans verrou, le code en attente répond « indisponible » (la preuve par e-mail dépendrait du verrou)", [(CO, "return r === _AUTH_SANS_VERROU_ ? fn() : r;", "return r === _AUTH_SANS_VERROU_ ? {status:'error', error:'unavailable', retryable:true} : r;")], F3('T21')),
    m("MRC-04 REINJECTION : la récupération efface HORS du verrou (la tentative en vol ressuscite les échecs périmés : 3 essais sur 195)", [(CO, A_RAZ_SERIE, "function _authRazSerie_(email) {\n  _authRaz_(email);\n}")], F3('T19a')),
    m("MRC-05 sans verrou, la récupération n'efface RIEN (la fenêtre et le compteur du jour restent : le nouveau code reste refusé)", [(CO, "=== _AUTH_SANS_VERROU_) _authRaz_(email);\n}", "=== _AUTH_SANS_VERROU_) { /* rien */ }\n}")], F3('T19b')),
    m("MRC-06 le délai d'attente d'une tentative évaluée passe de 3 s à 10 s (le défaut de la fonction partagée change)", [(CO, "if (!v.tryLock(ms || 3000)) return _AUTH_SANS_VERROU_;", "if (!v.tryLock(ms || 10000)) return _AUTH_SANS_VERROU_;")], F3('T19c')),
    m("MRC-07 le plafond de 5 essais disparaît de la vérification d'e-mail (le code se devine sans fin)", [(CO, A_PLAFOND_VERIF, "      if (cur.code !== code)    {")], F3('T22')),
    m("MRC-08 le plafond de 5 essais disparaît de la récupération (code perso)", [(CO, A_PLAFOND_SET, "      if (cur.code !== confirm) {")], F3('T22')),
    m("MRC-09 le code vérifié n'est plus CONSOMMÉ par la vérification d'e-mail (rejouable pour un second jeton)", [(CO, A_CONSO_VERIF, "      if (cur.code !== code)    { cur.tries++;       save(); return {status:'invalid'}; }\n      return null;")], F3('T22')),
    m("MRC-10 le code n'est plus CONSOMMÉ par la récupération (rejouable : le dernier écrit gagne)", [(CO, A_CONSO_SET, "      if (cur.code !== confirm) { cur.tries++;       save(); return {status:'invalid'}; }\n      return null;")], F3('T22')),
    m("MF2-16 le comptage n'enregistre rien MÊME sous le bon secret (le plafond ne s'applique plus)", [(CO, A_COMPTE, "    var _q2 = {blocked:false};\n")], F2('W6c', 'W6d', 'W6e')),
    m("MF2-17 le plafond par adresse par défaut passe de 50 à 60", [(CO, A_EMAXDEF, A_EMAXDEF.replace('|| 50   //', '|| 60   //'))], F2('W6d', 'W8a')),
    m("MF2-18 la route d'administration dit toujours « état constaté » (même sans aucune observation)", [(CO, A_CAPKNOWN, "      capKnown: true,\n")], F2('W7a', 'W7c')),
    m("MF2-19 la trace « sans secret valide » est lue dans le mauvais champ (une valeur ancienne en invente une)", [(CO, A_ANONAT, "      capAnonAt: _seen[1] || null,\n")], F2('W7e')),
    m("MF2-20 le plafond par adresse ANNONCÉ est une constante (il ignore la propriété réglée)", [(CO, A_EMAX, "      emailMax: 100,\n")], F2('W8a', 'W8b')),
    m("MF2-21 l'identité rendue au Worker perd le champ `scope`", [(CO, A_IDENT, "blocked:!!q.blocked});")], F2('W9a')),
    m("MP-04 le panneau avertit TOUJOURS d'appels sans secret valide, même quand il n'y en a aucun", [(AP, C_ANON, "        const _anonApres=true;")], CL('C10a'), 'GARDE', 'ecran'),
    m("MP-05 le panneau d'un état « désarmé » ancien ne nomme plus le secret manquant", [(AP, C_DESARME, "Il manque un secret dans le Worker Cloudflare.'+_perime));")], CL('C10d'), 'GARDE', 'ecran'),
    # ══════════ INSTRUMENT : si le banc est aveugle, un témoin doit le voir ══════════
    m("MI-01 INSTRUMENT : le cache du banc ne retient plus rien (la fenêtre de 15 min ne peut plus s'accumuler)",
      [(SA, "put: (k, v, ttl) => { panne(); m.set(k, { v: String(v), exp: horloge.t + (ttl || 600) * 1000 }); },", "put: () => {},")], F3('T1', 'T7'), 'INSTRUMENT'),
    m("MI-02 INSTRUMENT : l'horloge du banc ne bouge plus", [(SA, "avancer: ms => { if (horloge) horloge.t += ms; },", "avancer: ms => {},")], F3('T2', 'T4a', 'T7'), 'INSTRUMENT'),
    m("MI-03 INSTRUMENT : le compteur de SHA-256 est aveuglé (« aucun calcul pour refuser » ne prouverait plus rien)", [(SA, "computeDigest: (a, s) => { digestN.n++; return", "computeDigest: (a, s) => { return")], F3('T1b'), 'INSTRUMENT'),
    m("MI-04 INSTRUMENT : le double de `formatDate` ignore le fuseau demandé (tout en UTC) — les témoins du jour de Paris le voient",
      [(SA, "formatDate: o.tzReel ? formatDateTz : formatDate,", "formatDate: formatDate,")], F3('J1', 'J2', 'J3'), 'INSTRUMENT'),
    m("MI-05 INSTRUMENT : le point de course ne se déclenche jamais (le crochet ne reconnaît plus la pile) — le témoin « avec un verrou qui ne verrouille rien » et le témoin de non-perte le voient",
      [(TS, "/_authEchecNoter_/.test(String(new Error().stack))", "/_jamais_/.test(String(new Error().stack))")], F3('T17a', 'T17b'), 'INSTRUMENT'),
    # ══════════ F3 côté écran ══════════
    m("MC-01 REINJECTION : la restauration ne reconnaît plus un verrou (message brut, ni délai ni panne dits)", [(AP, C_OBR, "if(false){ }")], CL('C1'), 'REINJECTION', 'ecran'),
    m("MC-02 la restauration EFFACE le code rangé devant un verrou", [(AP, C_OBR, "if(_authEstVerrou(data)||_authEstIndispo(data)){ _setAuthCode(''); toast(_authVerrouTexte(data),'error'); return; }")], CL('C1'), 'GARDE', 'ecran'),
    m("MC-03 « COMMENCER » ne reconnaît plus le verrou (il tombe dans l'erreur réseau)", [(AP, C_OBC, "    }else if(false){\n")], CL('C3'), 'GARDE', 'ecran'),
    m("MC-04 REINJECTION : la saisie du code dit « réessaie demain » en dur", [(AP, C_RESYNC, "} else if(d&&d.blocked){ toast('Trop d\\'essais — réessaie demain','error'); }")], CL('C4'), 'REINJECTION', 'ecran'),
    m("MC-05 le démarrage pose le drapeau de refus et le bandeau devant un simple verrou", [(AP, C_DRAP, "        if(true){\n        window._ftAuthRefusee=true;")], CL('C5'), 'GARDE', 'ecran'),
    m("MC-06 le démarrage dit « demain » en dur devant un verrou", [(AP, C_MSG, "        const _msg = _verrou ? 'Trop d\\'essais — réessaie demain.'\n")], CL('C5'), 'GARDE', 'ecran'),
    m("MC-07 REINJECTION : les lectures n'envoient plus le jeton de l'appareil", [(AP, C_TOK, "")], CL('C7'), 'REINJECTION', 'ecran'),
    m("MC-08 les lectures envoient le jeton rangé même s'il est celui d'un AUTRE compte", [(AP, C_TOK, "  try{ const t=localStorage.getItem('ft4_devtoken'); if(t) o.token=t; }catch(e){}\n")], CL('C7b'), 'GARDE', 'ecran'),
    m("MC-09 la restauration du profil n'envoie plus le jeton (corps d'origine)", [(SE, C_FETCH, "body:JSON.stringify({action:'loadProfile',email,authCode:_authCode()})});\n  const txt=await resp.text();")], CL('C7'), 'GARDE', 'ecran'),
    m("MC-10 la lecture du démarrage n'envoie plus le jeton (corps d'origine)", [(AP, C_START, "const r2=await fetch(S.url,{method:'POST',redirect:'follow',signal:_ctrl.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'loadProfile',email:S.email,authCode:_authCode()})});")], CL('C7'), 'GARDE', 'ecran'),
    m("MC-11 REINJECTION : un nouveau code peut avoir 4 chiffres côté écran", [(AP, C_MIN, C_MIN.replace(r'\d{6}', r'\d{4}'))], CL('C8'), 'REINJECTION', 'ecran'),
    m("MC-16 un nouveau code peut mêler lettres et signes côté écran (6 caractères quelconques)", [(AP, C_MIN, C_MIN.replace(r"!/^\d{6}$/.test(nc)", "nc.length!==6"))], CL('C8'), 'GARDE', 'ecran'),
    m("MC-17 un nouveau code peut avoir 7 chiffres ou plus côté écran", [(AP, C_MIN, C_MIN.replace(r'\d{6}', r'\d{6,}'))], CL('C8'), 'GARDE', 'ecran'),
    m("MC-18 la règle des 6 chiffres n'est plus ANCRÉE côté écran", [(AP, C_MIN, C_MIN.replace(r'/^\d{6}$/', r'/\d{6}/'))], CL('C8'), 'GARDE', 'ecran'),
    m("MC-19 le message de refus ne dit plus « exactement 6 chiffres » (il redevient « au moins 6 »)", [(AP, C_MIN, C_MIN.replace('exactement 6 chiffres', 'au moins 6 chiffres'))], CL('C8'), 'GARDE', 'ecran'),
    m("MC-20 l'erreur « format » du serveur n'est plus traduite (message brut)", [(AP, C_ERRFMT, "")], CL('C8'), 'GARDE', 'ecran'),
    m("MC-21 le libellé du champ annonce encore « min 4 caractères »", [(AP, C_LIBELLE, "Celui que tu inventes et que tu retiendras (min 4 caractères).")], CL('C8'), 'GARDE', 'ecran'),
    m("MC-22 saisir un code EXISTANT est soumis à la règle des 6 chiffres (un ancien code ne peut plus retrouver son compte)",
      [(AP, C_RESYNCSAISIE, C_RESYNCSAISIE + r"  if(!/^\d{6}$/.test(c)){ toast('Ton code perso : exactement 6 chiffres','error'); return; }" + "\n")], CL('C8c'), 'GARDE', 'ecran'),
    m("MC-12 le code proposé fait 4 chiffres", [(AP, C_PROP, "  let c=''; try{ const a=new Uint32Array(4); crypto.getRandomValues(a); for(let i=0;i<4;i++) c+=a[i]%10; }catch(e){ c=''; for(let i=0;i<4;i++) c+=Math.floor(Math.random()*10); }\n")], CL('C8'), 'GARDE', 'ecran'),
    m("MC-13 le délai est arrondi vers le bas (90 s → « 1 min » au lieu de « 2 min »)", [(AP, C_CEIL, C_CEIL.replace('Math.ceil', 'Math.floor'))], CL('C9'), 'GARDE', 'ecran'),
    m("MC-14 un mauvais code est lu comme un verrou (il n'est plus effacé, le bandeau ne s'allume plus)", [(AP, C_EST, "function _authEstVerrou(d){ return !!d && (d.error==='locked' || d.error==='auth'); }")], CL('C1b', 'C6', 'C9'), 'GARDE', 'ecran'),
    m("MC-15 Profil → Restaurer ne reconnaît plus le verrou (message brut)", [(SE, C_SETUP, C_SETUP.replace("if(_authEstVerrou(data)||_authEstIndispo(data)){", "if(false){"))], CL('C11'), 'GARDE', 'ecran'),
    m("MP-01 le panneau ignore les appels sans secret arrivés après le constat (plus d'avertissement)", [(AP, C_ANON, "        const _anonApres=false;")], CL('C10b'), 'GARDE', 'ecran'),
    m("MP-02 le panneau avertit même d'un appel sans secret arrivé AVANT le constat", [(AP, C_ANON, "        const _anonApres=!!_ad;")], CL('C10b'), 'GARDE', 'ecran'),
    m("MP-03 le panneau ignore la trace extérieure quand aucun constat n'existe (« pas encore constaté » à tort)", [(AP, C_AD0, "        const _ad0='';\n")], CL('C10c'), 'GARDE', 'ecran'),
    # ══════════ ÉQUIVALENTES : le banc doit rester VERT ══════════
    m("Q01 ÉQUIVALENTE — le commentaire de la porte IA est reformulé", [(CO, "       Même règle que l'écriture du profil (`_identitePourEcriture_`) et que le Worker (`authIdentity`).", "       Même règle que l'écriture du profil et que le Worker.")], [], 'OK'),
    m("Q02 ÉQUIVALENTE — la variable d'identité de la porte IA est renommée", [(CO, A_PORTE, A_PORTE.replace('_jid', '_ident'))], [], 'OK'),
    m("Q03 ÉQUIVALENTE — le seuil de 10 minutes s'écrit en millisecondes", [(CO, "(Date.now() - dernier) > 10 * 60 * 1000", "(Date.now() - dernier) > 600000")], [], 'OK'),
    m("Q04 ÉQUIVALENTE — la clé de cache du verrou change de préfixe", [(CO, A_CLE, A_CLE.replace("'af_'", "'afail_'"))], [], 'OK'),
    m("Q05 ÉQUIVALENTE — la fenêtre s'écrit 900 000 ms", [(CO, A_MS15, "var _AUTH_FENETRE_MS_  = 900000;")], [], 'OK'),
    m("Q07 ÉQUIVALENTE — l'attente du verrou d'utilisateur s'écrit 3 × 1000 ms", [(CO, "v.tryLock(ms || 3000)", "v.tryLock(ms || 3 * 1000)")], [], 'OK'),
    m("Q08 ÉQUIVALENTE — la lecture d'état du pré-contrôle est renommée (`v0` → `avant`)", [(CO, A_V0DECL, "    var avant = _authVerrou_(email);"), (CO, A_V0, A_V0.replace('v0', 'avant'))], [], 'OK'),
    m("Q09 ÉQUIVALENTE — la règle des 6 chiffres s'écrit `[0-9]{6}` au lieu de `\\d{6}`", [(CO, A_REGEX, r"!/^[0-9]{6}$/.test(newCode)")], [], 'OK'),
    m("Q06 ÉQUIVALENTE — un nom de variable local du client est renommé", [(AP, "        const _verrou=_authEstVerrou(d2)||_authEstIndispo(d2);\n        if(!_verrou){", "        const _verrou=_authEstVerrou(d2)||_authEstIndispo(d2);\n        if(!_verrou){ /* RAS */")], [], 'OK', 'ecran'),
]

BANC = os.path.join('tools', 'banc_sec_f2f3.js')
PREFIXES = ('B-F2IDENT-', 'B-F3VERROU-', 'B-F3CLIENT-')


def banc(arbre, cible):
    cmd = ['node', BANC] + (['--serveur'] if cible == 'serveur' else [])
    r = subprocess.run(cmd, cwd=arbre, capture_output=True, text=True, timeout=1200, env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    lignes = [l.strip() for l in out.split('\n') if l.startswith('❌ ROUGE') or 'PLANTAGE' in l]   # le PRÉFIXE, pas le mot : un libellé peut contenir « ROUGE »
    ids = set(re.findall(r'B-F[23][A-Z]+-[A-Za-z0-9]+', ' '.join(l.split('>>')[0] for l in lignes if l.startswith('❌ ROUGE'))))
    plantage = [l for l in lignes if 'PLANTAGE' in l] or ([] if r.returncode in (0, 1) else ['code %d' % r.returncode])
    ok = re.search(r'(\d+) OK / (\d+) rouge', out)
    return ids, plantage, (ok.group(0) if ok else '?'), lignes


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_f2f3_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'docs', 'exercises', 'anatomy', 'muscles'))
    for d in ('exercises', 'anatomy', 'muscles'):
        if os.path.isdir(os.path.join(SRC, d)) and not os.path.exists(os.path.join(a, d)):
            os.symlink(os.path.join(SRC, d), os.path.join(a, d))
    return tmp, a


def appliquer(arbre, remplacements):
    """Pose les remplacements (ancre EXACTEMENT une fois par fichier). Rend la liste des ancres invalides."""
    srcs, invalide = {}, []
    for f, av, ap in remplacements:
        if f not in srcs:
            srcs[f] = open(os.path.join(arbre, f), encoding='utf-8').read()
        n = srcs[f].count(av)
        if n != 1:
            invalide.append('%s:%s (x%d)' % (f, av[:70].replace('\n', '\\n'), n))
        else:
            srcs[f] = srcs[f].replace(av, ap, 1)
    if not invalide:
        for f, s in srcs.items():
            open(os.path.join(arbre, f), 'w', encoding='utf-8').write(s)
    return invalide


def une(mut):
    nom, remplacements, attendus, genre, cible = mut
    tmp, arbre = cloner()
    try:
        inv = appliquer(arbre, remplacements)
        if inv:
            return mut, None, None, None, inv
        ids, plantage, bilan, lignes = banc(arbre, cible)
        return mut, ids, plantage, bilan, lignes
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    seul = os.environ.get('MUT_SEUL')
    par = int(os.environ.get('MUT_PAR', '2'))
    # ① point de départ : l'arbre corrigé, tel quel, banc complet
    tmp0, a0 = cloner()
    ids, plantage, bilan, lignes = banc(a0, 'tout')
    shutil.rmtree(tmp0, ignore_errors=True)
    if ids or plantage:
        print('  !! ARBRE DE DÉPART DÉJÀ ROUGE — contrôle refusé :', sorted(ids), plantage, lignes[:3]); return 1
    print('  ① VERT AVANT MUTATION (arbre tel quel) : 0 rouge (%s) — point de départ valide\n' % bilan)
    conformes, total = 1, 1
    choisies = [x for x in MUT if (not filtres or any(x[0].startswith(f) for f in filtres)) and (not seul or x[0].startswith(seul))]
    mordus = set()
    court = lambda s: ', '.join(sorted(i.split('-', 2)[2] if i.count('-') >= 2 else i for i in s)) or '—'
    with ThreadPoolExecutor(max_workers=par) as ex:
        for mut, ids, plantage, bilan, lignes in ex.map(une, choisies):
            nom, remplacements, attendus, genre, cible = mut
            total += 1
            if ids is None:
                print('  INVALIDE  %s (ancre absente ou multiple : %s)' % (nom, lignes)); continue
            mordus |= ids
            if genre == 'OK':
                ok = not ids and not plantage
                detail = 'rouges : %s' % court(ids)
            else:
                ok = attendus <= ids and not plantage
                detail = 'rouges : %s%s' % (court(ids), '' if attendus <= ids else '   !! manquent : ' + court(attendus - ids))
            conformes += ok
            print('  %s  %-132s %-11s %s%s' % ('OK ' if ok else '!! ', nom, genre, detail, ('   PLANTAGE ' + str(plantage)[:80]) if plantage else ''))
            if os.environ.get('MUT_DETAIL'):
                for l in lignes:
                    print('        ' + l[:200])
    # ③ couverture : les témoins qui n'ont jamais rougi
    connus = set()
    for f in ('tests/parcours/sec_f2f3.js',):
        src = open(os.path.join(SRC, f), encoding='utf-8').read()
        connus |= set(re.findall(r"t\('(B-F[23][A-Z]+-[A-Za-z0-9]+)", src))
    jamais = sorted(i for i in connus if i not in mordus and not i.endswith(('00a', '00b', 'Z1', 'Z2')))
    print('\n%d/%d conformes' % (conformes, total))
    if not filtres and not seul:
        print('③ COUVERTURE : %d témoins sur %d ont rougi sous au moins une mutation' % (len(connus) - len(jamais) - len([i for i in connus if i.endswith(('00a', '00b', 'Z1', 'Z2'))]), len(connus) - len([i for i in connus if i.endswith(('00a', '00b', 'Z1', 'Z2'))])))
        print('   jamais rouges (rassurent sans avoir prouvé qu\'ils mordent) : %s' % (', '.join(i.split('-', 2)[2] for i in jamais) or 'aucun'))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
