#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — E21 REC (Claude N°2, 08/12/2026 : aides en accordeon + nouveautes rangees) : les temoins B-N2REC-AIDES / B-N2REC-NOUV savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire UNE protection qu'il ajoute) ; le banc `tools/banc_aides_nouveautes.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Numerotation propre a ce fichier : AM01, AM02… (AM0x = aides, AM3x = nouveautes).
Usage : python3 tools/mut_aides_nouveautes.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=AM07 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_aides_nouveautes.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_aides_nouveautes.js')
FICHIERS = ('constants.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'screens.js')
SC, CO, AP, CS, ST, IX = 'screens.js', 'coach.js', 'app.js', 'constants.js', 'style.css', 'index.html'

MUT = [
    # ══ AIDES — conservation, repli, titres, groupes ══
    ('AM01 A02 l\'icone de la rubrique quitte le DOM (les audits d\'aide la lisent)',
     [(SC, """<span class="help-item-icon" aria-hidden="true">'+(it.i||'')+'</span><span class="aide-ttl">""", """<span class="aide-ttl">""")], 'GARDE'),
    ('AM02 A01 le texte de chaque rubrique est TRONQUE (information perdue)',
     [(SC, """<div class="help-item-text aide-body">'+it.t+'</div></details>';""", """<div class="help-item-text aide-body">'+it.t.slice(0,200)+'</div></details>';""")], 'GARDE'),
    ('AM03 B01 les rubriques s\'ouvrent toutes seules (plus de repli)',
     [(SC, """'<details class="help-item aide-it">""", """'<details open class="help-item aide-it">""")], 'GARDE'),
    ('AM04 B02 le titre n\'est plus tire du texte : c\'est le texte entier (un « titre » de plusieurs lignes)',
     [(SC, """function _aideTitre(h){
  /* trop long""", """function _aideTitre(h){
  return _aideTxt(h);
  /* trop long""")], 'GARDE'),
    ('AM05 B03 l\'icone de chaque rubrique redevient visible (une icone par rubrique, pas par groupe)',
     [(ST, ".aide-it .help-item-icon{display:none;}", ".aide-it .help-item-icon{display:inline;}")], 'GARDE'),
    ('AM06 B03 la porte vers l\'aide detaillee disparait du bas de l\'aide « ? »',
     [(SC, """onclick="closeHelp();openDrawerContent(\\'help\\')">Aide détaillée""", """>Aide détaillée""")], 'GARDE'),
    ('AM07 B04 les groupes de l\'aide detaillee s\'ouvrent tout seuls (plus de sommaire)',
     [(SC, "d.className='aide-grp';", "d.className='aide-grp';d.open=true;")], 'GARDE'),
    ('AM08 B05 un groupe perd sa regle (les cartes Milo tombent dans « Autres »)',
     [(SC, "re:/Milo|^Coach IA|^Mémoire & historique|^Étude du corps/", "re:/^$/")], 'GARDE'),
    ('AM09 B05b l\'ordre des tests change : « Progrès : Séances d\'abord » n\'est plus cherche d\'abord (il tombe dans Séance)',
     [(SC, "  if(/^Progrès/.test(T))return par('progres');\n", "")], 'GARDE'),
    ('AM10 B04 le crochet de coach.js est retire : l\'aide detaillee n\'est plus un sommaire',
     [(CO, "  if(key==='help'&&body&&typeof _aideDetaillee==='function')_aideDetaillee(body);\n", "")], 'GARDE'),
    # ══ AIDES — la recherche locale ══
    ('AM11 B08 la recherche distingue les accents (« recup » ne trouve plus « récup »)',
     [(SC, ".normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()", ".toLowerCase()")], 'GARDE'),
    ('AM12 B07 la recherche distingue les majuscules (« RIR » ne trouve plus « rir »)',
     [(SC, ".normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()", ".normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')")], 'GARDE'),
    ('AM13 B08 un groupe qui a des resultats ne s\'ouvre plus',
     [(SC, "if(!g.open){g.open=true;g._parRecherche=true;}", "{}")], 'GARDE'),
    ('AM14 B08 effacer la recherche ne referme plus les groupes qu\'elle avait ouverts',
     [(SC, "else if(!mots.length&&g._parRecherche){g.open=false;g._parRecherche=false;}", "")], 'GARDE'),
    ('AM15 B07 un mot absent n\'est plus signale (« Aucune rubrique ne correspond »)',
     [(SC, "'Aucune rubrique ne correspond. Essaie un autre mot.'", "''")], 'GARDE'),
    ('AM16 B07 la recherche ne retire plus les rubriques qui ne correspondent pas',
     [(SC, "el.hidden=!ok;if(ok)n++;", "el.hidden=false;if(ok)n++;")], 'GARDE'),
    ('AM17 B09 le champ de recherche repasse sous 16 px (l\'iPhone zoomerait a la saisie)',
     [(ST, ".aide-q{display:block;width:100%;min-height:44px;margin:2px 0 8px;font-size:16px;}", ".aide-q{display:block;width:100%;min-height:44px;margin:2px 0 8px;font-size:14px;}")], 'GARDE'),
    ('AM18 C03 la recherche MEMORISE quelque chose (une cle de stockage de plus : regle d\'or 17)',
     [(SC, "const racine=inp&&inp.closest?inp.closest('.aide-wrap'):null;if(!racine)return;", "const racine=inp&&inp.closest?inp.closest('.aide-wrap'):null;if(!racine)return;try{localStorage.setItem('ft4_aide_q',inp.value);}catch(e){}")], 'GARDE'),
    ('AM19 C01 E23 la ligne « plein ecran Android » n\'est plus la PREMIERE rubrique de l\'Accueil',
     [(SC, "[{i:'🕐',t:'En plein écran, glisse depuis le haut pour voir l\\'heure.'}].concat(data.tips):data.tips;", "data.tips.concat([{i:'🕐',t:'En plein écran, glisse depuis le haut pour voir l\\'heure.'}]):data.tips;")], 'GARDE'),
    # ══ AIDES — Gros texte, debordement, zone sure, cibles du doigt ══
    ('AM20 D02 le titre des rubriques ne grossit plus en « Gros texte »',
     [(ST, "#root.a11y-lv .aide-sum{font-size:19px;min-height:60px;}", "")], 'GARDE'),
    ('AM21 D02 le texte des cartes de l\'aide detaillee ne grossit plus en « Gros texte » (le defaut d\'AVANT)',
     [(ST, "#root.a11y-lv .aide-it .help-item-text,#root.a11y-lv .aide-it>.aide-cart p{font-size:17px !important;line-height:1.65 !important;}", "")], 'GARDE'),
    ('AM22 D03 un titre de rubrique ne passe plus a la ligne (il deborde de l\'ecran)',
     [(ST, ".aide-ttl{min-width:0;overflow-wrap:anywhere;}", ".aide-ttl{white-space:nowrap;}")], 'GARDE'),
    ('AM23 D05 le bas de l\'aide « ? » ne reserve plus la zone sure de l\'iPhone',
     [(ST, "#help-content{padding-bottom:calc(20px + env(safe-area-inset-bottom,0px)) !important;}", "#help-content{padding-bottom:20px !important;}")], 'GARDE'),
    ('AM24 D05 le bas de l\'aide detaillee ne reserve plus la zone sure',
     [(ST, "#drawer-cnt-body{padding-bottom:calc(8px + env(safe-area-inset-bottom,0px));}", "#drawer-cnt-body{padding-bottom:8px;}")], 'GARDE'),
    ('AM25 D01 la ligne d\'un groupe de l\'aide detaillee redevient plus petite que la cible du doigt (44 px)',
     [(ST, ".aide-gsum{display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 2px;", ".aide-gsum{display:flex;align-items:center;gap:12px;min-height:20px;padding:0 2px;")], 'GARDE'),
    # ══ NOUVEAUTES — la liste rangee ══
    ('AM30 A02 une annonce perd sa zone (elle tombe dans « Divers »)',
     [(CS, "  1:'nutrition',2:'nutrition',", "  2:'nutrition',")], 'GARDE'),
    ('AM31 A01 la liste perd une annonce (la 1re de l\'archive)',
     [(AP, "var rec=_wnItems.slice(0,n), anc=_wnItems.slice(n);", "var rec=_wnItems.slice(0,n), anc=_wnItems.slice(n+1);")], 'GARDE'),
    ('AM32 B01 les recentes ne sont plus que trois',
     [(AP, "var n=Math.min(typeof WHATS_NEW_SHOW_MAX==='number'?WHATS_NEW_SHOW_MAX:6,_wnItems.length);", "var n=Math.min(3,_wnItems.length);")], 'GARDE'),
    ('AM33 B02 l\'archive est ouverte d\'emblee (les 72 anciennes se voient)',
     [(AP, """h+='<details class="wn-arch">""", """h+='<details open class="wn-arch">""")], 'GARDE'),
    ('AM34 B02 les zones de l\'archive sont ouvertes d\'emblee',
     [(AP, """h+='<details class="wn-zone">""", """h+='<details open class="wn-zone">""")], 'GARDE'),
    ('AM35 B03 la pagination revient : la liste n\'a plus sa mise en page (le carrousel et ses points restent affiches)',
     [(AP, "  ov.classList.add('wn-hist');\n", "")], 'GARDE'),
    ('AM36 C01 R15 ouvrir l\'historique pose le marqueur « vu » (consulter devient decouvrir)',
     [(AP, "  _wnHistory=true;\n  _wnItems=WHATS_NEW.slice().sort(function(a,b){return b.v-a.v;});   // la plus récente d'abord\n  _wnIdx=0;_renderWhatsNewListe();", "  _wnHistory=true;_whatsNewMarkSeen();\n  _wnItems=WHATS_NEW.slice().sort(function(a,b){return b.v-a.v;});   // la plus récente d'abord\n  _wnIdx=0;_renderWhatsNewListe();")], 'GARDE'),
    ('AM37 C01 R15 fermer l\'historique pose le marqueur « vu »',
     [(AP, "  if(!_wnHistory)_whatsNewMarkSeen();   // historique = simple consultation, aucun marqueur", "  _whatsNewMarkSeen();   // historique = simple consultation, aucun marqueur")], 'GARDE'),
    ('AM38 C02 ouvrir l\'historique n\'eteint plus le point rouge de la ligne « Nouveautes » du Menu',
     [(AP, "try{if(typeof _markAnchorSeen==='function')_markAnchorSeen('menu-row-whatsnew');}catch(e){}", "")], 'GARDE'),
    ('AM39 C03 le carrousel du demarrage GARDE la mise en page de la liste (il reste cache apres une consultation)',
     [(AP, "  var ov0=document.getElementById('ov-whatsnew'); if(ov0) ov0.classList.remove('wn-hist');   // E21 REC : le carrousel du démarrage ne garde jamais la mise en page de la liste\n", "")], 'GARDE'),
    ('AM40 B04 la pastille NOUVEAU marque tout (meme ce qui est vu)',
     [(AP, "    return f.v>_whatsNewSeen();\n  }catch(e){ return false; }", "    return true;\n  }catch(e){ return false; }")], 'GARDE'),
    ('AM41 B05 le resume d\'une carte n\'est plus coupe (tout le texte sur la ligne repliee)',
     [(AP, "  var m=/^(.{20,}?[.!?…])(\\s|$)/.exec(s), r=m?m[1]:s;\n  if(r.length>120) r=r.slice(0,120).replace(/\\s+\\S*$/,'')+'…';", "  var r=s;")], 'GARDE'),
    ('AM42 A01 une carte recente ne montre plus le texte COMPLET (le resume le remplace : information perdue)',
     [(AP, """<div class="wn-full">'+f.d+'</div></details>';
  };
  var ligne=""", """<div class="wn-full">'+_wnResume(f.d)+'</div></details>';
  };
  var ligne=""")], 'GARDE'),
    ('AM43 B03 le bouton « Fermer » du bas disparait',
     [(ST, "#ov-whatsnew.wn-hist .wn-fermer{display:block;flex:none;width:100%;margin-top:12px;}", "#ov-whatsnew.wn-hist .wn-fermer{display:none;}")], 'GARDE'),
    ('AM44 D02 le texte des nouveautes ne grossit plus en « Gros texte »',
     [(ST, "#root.a11y-lv .wn-full{font-size:17px;line-height:1.65;}", "")], 'GARDE'),
    ('AM45 D02 les titres de zone ne grossissent plus en « Gros texte »',
     [(ST, "#root.a11y-lv .wn-asum,#root.a11y-lv .wn-zsum{font-size:18px;min-height:60px;}", "")], 'GARDE'),
    ('AM46 D03 un titre de nouveaute ne passe plus a la ligne (il deborde)',
     [(ST, ".wn-t{display:block;font-size:15.5px;line-height:1.3;color:var(--t1);overflow-wrap:anywhere;}", ".wn-t{display:block;font-size:15.5px;line-height:1.3;color:var(--t1);white-space:nowrap;}")], 'GARDE'),
    ('AM47 D04 la feuille des nouveautes ne reserve plus la zone sure sous « Fermer »',
     [(ST, "#ov-whatsnew.wn-hist .modal{display:flex;flex-direction:column;overflow:hidden;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));}", "#ov-whatsnew.wn-hist .modal{display:flex;flex-direction:column;overflow:hidden;padding-bottom:16px;}")], 'GARDE'),
    ('AM48 C06 la liste MEMORISE quelque chose (une cle de stockage de plus : regle d\'or 17)',
     [(AP, "  if(!ov||!box) return;\n  ov.classList.add('wn-hist');", "  if(!ov||!box) return;\n  try{localStorage.setItem('ft4_wn_liste','1');}catch(e){}\n  ov.classList.add('wn-hist');")], 'GARDE'),
    ('AM49 C04 R15 le chemin de fermeture officiel de l\'ecran n\'est plus `closeWhatsNew`',
     [(SC, "'ov-whatsnew':'closeWhatsNew',", "'ov-whatsnew':'closeAppGuide',")], 'GARDE'),
    ('AM50 C05 la ligne « Nouveautes » du Menu n\'ouvre plus la liste rangee',
     [(IX, 'onclick="closeMenuDrawer();openWhatsNewHistory()"', 'onclick="closeMenuDrawer();showWhatsNew()"')], 'GARDE'),
    ('AM51 C03 la pop-up de demarrage n\'affiche plus que la derniere nouveaute',
     [(AP, "var items=_whatsNewUnseen();\n  if(!items.length){_whatsNewMarkSeen();return;}", "var items=_whatsNewUnseen().slice(0,1);\n  if(!items.length){_whatsNewMarkSeen();return;}")], 'GARDE'),
    # ══ AIDES-E (10/12/2026) — les compteurs des themes suivent la recherche ══
    ('AM52 E02 le compteur d\'un theme ne suit plus la recherche (il reste le TOTAL pendant le filtre, comme avant la correction)',
     [(SC, "    if(cpt){const tot=g.querySelectorAll('.aide-it').length;cpt.textContent=mots.length?(vus+' / '+tot):String(tot);}", "")], 'GARDE'),
    ('AM53 E04 effacer la recherche ne rend plus le TOTAL seul (le compteur garde « n / total » apres avoir efface)',
     [(SC, "cpt.textContent=mots.length?(vus+' / '+tot):String(tot);", "cpt.textContent=vus+' / '+tot;")], 'GARDE'),
]


def banc(arbre):
    r = subprocess.run(['node', BANC], cwd=arbre, capture_output=True, text=True, timeout=1800,
                       env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    rouges = [l.strip()[:150] for l in out.split('\n') if 'ROUGE' in l or 'PLANTAGE' in l]
    if r.returncode not in (0, 1) and not rouges:
        rouges = ['PLANTAGE (code %d)' % r.returncode]
    ok = re.search(r'(\d+) OK / (\d+) rouge', out)
    return rouges, (ok.group(0) if ok else '?')


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_aides_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', '__pycache__', 'clone', 'exercises', 'anatomy', 'muscles'))
    # le banc lit les images du catalogue : on les lie (lecture seule) plutot que de les copier
    for d in ('exercises', 'anatomy', 'muscles'):
        if os.path.isdir(os.path.join(SRC, d)) and not os.path.exists(os.path.join(a, d)):
            os.symlink(os.path.join(SRC, d), os.path.join(a, d))
    return tmp, a


def main():
    filtres = [f for f in (sys.argv[1] if len(sys.argv) > 1 else '').split(',') if f]
    seul = os.environ.get('MUT_SEUL')
    if not os.environ.get('MUT_SANS_BASE'):
        tmp0, a0 = cloner()
        rouges, bilan = banc(a0)
        shutil.rmtree(tmp0, ignore_errors=True)
        if rouges:
            print('  !! ARBRE SAIN DEJA ROUGE — controle refuse :', rouges[:3]); return 1
        print('  arbre sain : 0 rouge (%s) — point de depart valide\n' % bilan)
    conformes = total = 0
    for nom, remplacements, attendu in MUT:
        if filtres and not any(nom.startswith(f) for f in filtres):
            continue
        if seul and not nom.startswith(seul):
            continue
        total += 1
        tmp, arbre = cloner()
        srcs = {f: open(os.path.join(arbre, f), encoding='utf-8').read() for f in FICHIERS if os.path.exists(os.path.join(arbre, f))}
        invalide = []
        for f, av, ap in remplacements:
            if srcs[f].count(av) != 1:
                invalide.append('%s:%s (x%d)' % (f, av[:60], srcs[f].count(av)))
            else:
                srcs[f] = srcs[f].replace(av, ap, 1)
        if invalide:
            print('  INVALIDE  %s (ancre absente ou multiple : %s)' % (nom, invalide)); shutil.rmtree(tmp, ignore_errors=True); continue
        for f in srcs:
            open(os.path.join(arbre, f), 'w', encoding='utf-8').write(srcs[f])
        rouges, bilan = banc(arbre)
        obtenu = 'GARDE' if rouges else 'OK'
        ok = obtenu == attendu; conformes += ok
        print('  %s  %-110s %-6s %2d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0][:90] if rouges else ''))
        if os.environ.get('MUT_DETAIL'):
            for r in rouges:
                print('        ' + r)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
