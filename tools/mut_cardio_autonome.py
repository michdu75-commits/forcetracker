#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — CARDIO, PROPOSITION A (tuile « Cardio », barre « avant / apres » collee, un seul moteur) : le banc `tools/banc_cardio_autonome.js` sait-il ROUGIR, et au BON endroit ?

[!!] SUR UNE COPIE JETABLE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque mutation casse UN morceau du lot dans un clone ; le depot n'est jamais ecrit.
Point de depart : 0 rouge sur l'arbre sain. Une mutation est TUEE si le banc rougit (code 1) ET si CHACUN des temoins attendus fait partie des rouges.
Un PLANTAGE (code 2) n'est jamais un verdict. Une ancre absente ou multiple arrete tout. L'extrait ORIGINAL et l'extrait MUTE sont imprimes.
NB : ne pas definir TMPDIR vers un chemin long : les sockets de Chromium depassent 108 caracteres (constate le 19/12/2026).
Usage : python3 tools/mut_cardio_autonome.py [M01|M02,M05]
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AP, IX, CSS, TR = 'app.js', 'index.html', 'style.css', 'tracking.js'
G = lambda *c: ['B-CAUT ' + x + ' ' for x in c]

MUT = [
    ('M01 [deguisee] la tuile « Cardio » passe APRES « Autre activite » (meme DOM, autre place a l\'ecran)',
     [(IX, '<button class="la-cta2 ft-press" id="la-cardio"', '<button class="la-cta2 ft-press" style="order:9" id="la-cardio"')], G('T1'), 'CIBLE'),
    ('M02 la tuile ouvre la feuille sans le mode « cardio seul » (le bouton ne ferait plus qu\'un « Valider »)',
     [(AP, "function openCardioSeul(){ openCardioSheet('apres',true); }", "function openCardioSeul(){ openCardioSheet('apres',false); }")], G('T2b', 'T2c', 'T14'), 'CIBLE'),
    ('M03 la feuille est trop haute : le bouton passe SOUS le pli (retour du defaut mesure : 1246 px)',
     [(IX, '<div class="modal" style="max-width:420px;max-height:92dvh;padding:16px 16px 22px;">\n    <div id="log-cardio"></div>',
           '<div class="modal" style="max-width:420px;max-height:92dvh;padding:16px 16px 22px;">\n    <div style="height:900px"></div><div id="log-cardio"></div>')], G('T2b'), 'CIBLE'),
    ('M04 « ✓ C\'est noté » revient a cote du vrai bouton (deux boutons proches)',
     [(AP, "opacity:${(seul&&!oui)?'.5':'1'};\">${label}</button>`;", "opacity:${(seul&&!oui)?'.5':'1'};\">${label}</button><button type=\"button\" id=\"cardio-note-btn\" onclick=\"closeCardioSheet()\">✓ C'est noté</button>`;")], G('T3'), 'CIBLE'),
    ('M05 « Enregistrer le cardio » ne termine plus la seance (il replie seulement)',
     [(AP, "  if(seul&&typeof terminerSeance==='function')terminerSeance();\n}", "}")], G('T2c', 'T14'), 'CIBLE'),
    ('M06 la barre n\'est plus collee (position relative)',
     [(CSS, "display:grid;grid-template-columns:1fr 1fr;gap:8px;position:sticky;top:0;z-index:25;", "display:grid;grid-template-columns:1fr 1fr;gap:8px;position:relative;z-index:25;")], G('B2', 'B3'), 'CIBLE'),
    ('M07 la barre disparait en seance PROGRAMMEE (reservee a la seance libre)',
     [(AP, "function _cardioMusc(){ return !!(S.wkt&&S.wkt.exs&&S.wkt.exs.length); }", "function _cardioMusc(){ return !!(S.wkt&&S.wkt.exs&&S.wkt.exs.length&&!S.wkt.progLabel); }")], G('B3', 'T7'), 'CIBLE'),
    ('M08 la barre s\'affiche AVANT toute seance (en travers du choix de depart)',
     [(AP, "function _cardioMusc(){ return !!(S.wkt&&S.wkt.exs&&S.wkt.exs.length); }", "function _cardioMusc(){ return !!S.wkt; }")], G('B0'), 'CIBLE'),
    ('M09 « Cardio avant » ecrit dans le MEME champ que « apres » (l\'un ecrase l\'autre)',
     [(AP, "const _CK={avant:'cardioAvant', apres:'cardio'};", "const _CK={avant:'cardio', apres:'cardio'};")], G('T4a', 'T7'), 'CIBLE'),
    ('M10 « Valider » (seance de muscu) TERMINE la seance (il ne faisait que ranger le cardio)',
     [(AP, "  if(seul&&typeof terminerSeance==='function')terminerSeance();\n}", "  if(typeof terminerSeance==='function')terminerSeance();\n}")], G('T4a'), 'GARDE'),
    ('M11 la tuile range le cardio seul dans le champ « avant » (et non « apres »)',
     [(AP, "function openCardioSeul(){ openCardioSheet('apres',true); }", "function openCardioSeul(){ openCardioSheet('avant',true); }")], G('T2c', 'T14'), 'CIBLE'),
    ('M12 [deguisee] « Valider » double l\'estimation des calories du cardio (double comptage)',
     [(AP, "  _cardioOpen=false; _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  if(seul&&",
           "  if(!seul&&S.wkt&&S.wkt.cardio&&S.wkt.cardio.kcalEst)S.wkt.cardio.kcalEst*=2;\n  _cardioOpen=false; _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  if(seul&&")], G('T9'), 'GARDE'),
    ('M13 la saisie de la duree n\'est plus ECRITE sur disque (zero perte : retiree)',
     [(AP, "  persist();\n  // Durée : NE PAS re-render", "  // Durée : NE PAS re-render")], G('T10'), 'GARDE'),
    ('M14 la feuille se rouvre d\'office au premier rendu quand un cardio est note (R24 : en travers)',
     [(AP, "function renderCardioBlock(){\n  _renderBarreCardio();", "function renderCardioBlock(){\n  if(S.wkt&&S.wkt.cardio&&S.wkt.cardio.duration&&!window.__cs){_cardioOpen=true;window.__cs=1;}\n  _renderBarreCardio();")], G('T10'), 'GARDE'),
    ('M15 la tuile « Autre activite » ouvre la feuille Cardio (les deux parcours se melangent)',
     [(IX, 'id="la-autre" onclick="openAutreActivite()"', 'id="la-autre" onclick="openCardioSeul()"')], G('T11'), 'GARDE'),
    ('M16 le cardio fabrique des LIGNES dans le classeur Sheets (le classeur ne recoit que des series)',
     [(TR, "  (sess.exs||[]).forEach(ex=>{", "  [...(sess.exs||[]),...((sess.cardio&&sess.cardio.duration)?[{name:'Cardio',sets:[{done:true,kg:0,reps:0}]}]:[])].forEach(ex=>{")], G('T6'), 'GARDE'),
    ('M17 « ✕ » (fermer) ENREGISTRE la seance au lieu de seulement fermer',
     [(AP, "  _cardioOpen=false; _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  return true;\n}",
           "  _cardioOpen=false; _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  if(typeof terminerSeance==='function')terminerSeance();\n  return true;\n}")], G('T13'), 'GARDE'),
    ('M18 « Enregistrer le cardio » SANS duree enregistre quand meme (la garde est retiree)',
     [(AP, "  if(seul&&!_aUnCardio()){toast('Entre une durée de cardio','info');return;}\n", "")], G('T12'), 'GARDE'),
    ('M19 la carte de la barre (cardio seul note) ne rouvre plus la feuille en mode « enregistrer »',
     [(AP, "onclick=\"openCardioSheet('${m}',true)\">🏃 Cardio", "onclick=\"openCardioSheet('${m}',false)\">🏃 Cardio")], G('T14'), 'CIBLE'),
    ('M20 les deux accès de la barre n\'ont plus leur cible tactile de 44 px',
     [(CSS, ".cb-btn{min-height:44px;", ".cb-btn{min-height:30px;")], G('B1'), 'CIBLE'),
    ('M21 le bouton central « + » est decale de 3 px (la 4e tuile pousse le reste)',
     [(CSS, ".nb-plus{position:relative;width:44px;", ".nb-plus{position:relative;top:3px;width:44px;")], G('FAB'), 'GARDE'),
    ('M23 le resume en direct d\'un cardio SEUL redit « apres » (le resume des deux moments, faux sans musculation)',
     [(AP, "el.textContent=_cardioSeul?_cardioResumeSeul():(oui?_cardioResume():'pendant la séance');", "el.textContent=_cardioResume();")], G('T15'), 'GARDE'),
    ('M24 la barre n\'affiche pas le cardio « avant » que le programme a deja pose',
     [(AP, "bar.innerHTML=un('avant','🔥','Avant',blk('cardioAvant'))+", "bar.innerHTML=un('avant','🔥','Avant',null)+")], G('T16'), 'GARDE'),
    # ══ ajout du 22/12/2026 (lacune n°1 relevée par N1 ; GO de Michel) : la feuille ouverte puis l'abandon de la séance ══
    ('M25 [lacune n°1] fermer la feuille ne remet plus le drapeau d\'ouverture a faux : apres « Annuler la seance » et une NOUVELLE seance, la feuille se rouvre d\'office',
     [(AP, "  _cardioOpen=false; _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  return true;", "  _cardioSeul=false; persist();\n  renderCardioBlock();\n  if(typeof renderLogFinish==='function')renderLogFinish();\n  return true;")], G('T17'), 'CIBLE'),
    ('M26 [lacune n°1] la feuille ouverte ne couvre plus l\'ecran (« ouverte » jamais posee) : les commandes de sortie de la seance redeviennent atteignables au doigt',
     [(AP, "ov.classList.toggle('open',!!(_cardioOpen&&S.wkt));", "ov.classList.toggle('open',false);")], G('T17'), 'CIBLE'),
    ('M22 [negatif] un commentaire du lot est reformule — rien ne doit rougir',
     [(AP, "/* 🏃 CARDIO — PROPOSITION A (GO de Michel, 20/12/2026) : UN SEUL MOTEUR, TROIS ENTRÉES.", "/* 🏃 CARDIO — PROPOSITION A (GO de Michel, 20/12/2026) : UN MOTEUR UNIQUE, TROIS ENTRÉES.")], [], 'NEGATIF'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_cardio_autonome.js'], cwd=arbre, capture_output=True, text=True, timeout=900)
    out = r.stdout or ''
    last = [l for l in out.split('\n') if ' OK / ' in l]
    rouges = [l.split('rouge : ', 1)[1] for l in out.split('\n') if l.startswith('  rouge : ')]
    res = (last[-1].strip() if last else '')
    if r.returncode == 2: res += ' | PLANTAGE : ' + (r.stderr or '')[:700].replace('\n', ' ⏎ ')
    return r.returncode, (res or (r.stderr or '')[-160:]), rouges


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_ca_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', '*.pdf', '__pycache__', 'audits', 'worktrees', 'clone'))
    return tmp, a


def main():
    seul = sys.argv[1] if len(sys.argv) > 1 else None
    tmp0, a0 = cloner()
    rc, res, _ = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rc != 0:
        print('  !! ARBRE SAIN DEJA ROUGE OU PLANTE — controle refuse :', res); return 1
    print('  arbre sain : %s (point de depart valide)\n' % res)
    conformes, total = 0, 0
    for nom, rempl, attendus, nature in MUT:
        if seul and not any(nom.startswith(x + ' ') for x in seul.split(',')):
            continue
        total += 1
        tmp, arbre = cloner()
        print('--- %s' % nom)
        for f, old, new in rempl:
            p = os.path.join(arbre, f)
            s = open(p, encoding='utf-8').read()
            if s.count(old) != 1:
                print('  !! ANCRE INTROUVABLE OU MULTIPLE (%d) : %s' % (s.count(old), nom)); shutil.rmtree(tmp, ignore_errors=True); return 1
            open(p, 'w', encoding='utf-8').write(s.replace(old, new))
            print('     [%s] ORIGINAL : %s' % (f, old.strip().replace('\n', ' ⏎ ')[:200]))
            print('     [%s] MUTE     : %s' % (f, new.strip().replace('\n', ' ⏎ ')[:200]))
        for f in sorted(set(x[0] for x in rempl)):
            if not f.endswith('.js'):
                continue
            chk = subprocess.run(['node', '-e', "new Function(require('fs').readFileSync('%s','utf8'))" % f], cwd=arbre, capture_output=True)
            if chk.returncode != 0:
                print('  !! MUTATION QUI CASSE LA SYNTAXE (refusee) : %s' % nom); shutil.rmtree(tmp, ignore_errors=True); return 1
        rc, res, rouges = banc(arbre)
        shutil.rmtree(tmp, ignore_errors=True)
        if nature == 'NEGATIF':
            ok = rc == 0 and not rouges
        else:
            manquants = [w for w in attendus if not any(r.startswith(w) for r in rouges)]
            ok = rc == 1 and not manquants
        conformes += ok
        print('  %s %s -> %s  [%s]' % ('TUEE      ' if ok and nature != 'NEGATIF' else ('CONFORME  ' if ok else 'SURVIVANTE'), nom[:60], res, 'code %d' % rc))
        if nature != 'NEGATIF' and not ok:
            print('       temoin(s) attendu(s) reste(s) VERT(S) : %s' % ' · '.join([w for w in attendus if not any(r.startswith(w) for r in rouges)]))
        if rc == 2:
            print('       PLANTAGE : ce n\'est pas un verdict')
        print('       rouges : %s\n' % (' · '.join(re.sub(r' (⭐|—|:|\().*', '', x)[:24] for x in rouges) or 'aucun'))
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total and total > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
