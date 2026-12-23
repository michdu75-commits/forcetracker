#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — RECETTE IPHONE E21, LOT 1 (Claude N°2, 08/12/2026 : charges qui suivent un changement de type A · editeur de programme B · reprise sur le 1er exercice C · « + » E · clavier numerique F · champs a 16 px G · calories : moteur inchange et libelle « estime » D) : les temoins B-N2REC savent-ils ROUGIR ?

[!!] DANS LA COPIE MUTEE : chaque mutation est appliquee a un ARBRE COPIE, jamais au depot (BUGS.md §60).
Chaque mutation REMET UN DEFAUT que le lot supprime (ou retire une protection qu'il ajoute) ; le banc `tools/banc_seance_rec.js` doit alors rougir AU MOINS une fois.
Une mutation qui laisse le banc vert = un temoin qui ne protege rien (R17 / R35). Point de depart : 0 rouge sur l'arbre sain, mesure d'abord. Une ancre perimee affiche INVALIDE.
Numerotation : M83 et suivantes (M01 a M82 appartiennent a `tools/mut_seance_e21.py`, jamais reattribuees).
⚠️ LIMITE ECRITE : la certitude (3) de `_realignerCharges` (« l'alignement d'AVANT reproduit EXACTEMENT la valeur ») et la porte de NATURE de la provenance (« derniere fois » / « jour » seulement) sont des ceintures en plus des bretelles (provenance + valeur intacte + saisie + serie non faite) : aucune mutation ne les teste seules, aucun scenario construit de l'application n'y arrive aujourd'hui (mesure : une charge RETOUCHEE d'un programme, `A09`, reste immobile parce que l'alignement apres changement de type ne la deplace pas). M87, qui les retirait ensemble, est restee verte et a ete RETIREE du controle plutot que declaree conforme ; son numero n'est pas reattribue.
↪️ 10/12/2026 (ajout seulement) : M107 a M111 : l'exercice REMPLACE (option A de Michel), tous dans le bloc N2REC-H. M110 reprend l'idee de M87 sous un NOUVEAU numero. ⚠️ Une premiere ecriture de M110 est restee VERTE (le temoin H09 d'alors ne donnait pas de reference a un exercice du programme : `_reprise` rendait null, donc `avant[i]` null) — la limite ci-dessus tenait donc ENCORE ; le temoin H11 (prescription du DOCUMENT plus recente que la derniere seance du jour : la reference existe, 60, et la charge prescrite est 40) est le scenario qui manquait.
↪️ 11/12/2026 (ajout seulement) : M112 a M119 : « + serie » (blocs N2REC-I) et les seances de Milo, trois portes (blocs N2REC-J) — GO de Michel du 11/12. ⚠️ M118 et M119 (le CONTEXTE de lecture) sont restees VERTES a la premiere ecriture : le banc demarrait Milo avec `S.wkt` = le squelette `{exs:[]}` que fabrique l'ouverture de l'ecran Seance, qui se lit comme une seance libre ; en vrai, « demarrer » se joue avec `S.wkt === null`. Le temoin pose desormais `S.wkt = null` avant de demarrer : les deux rougissent.
↪️ 13/12/2026 (ajout seulement) : M120 a M122 : des repetitions PRESCRITES PAR UN PROGRAMME ne sont jamais ecrasees par le recalage (bloc N2REC-K) — GO de Michel du 13/12. M117 est ADAPTEE (l'ancre suit le nouveau texte ; elle ne retire toujours que la protection de Milo) ; M121 retire celle du programme ; M122 verifie qu'on ne sur-protege pas (des repetitions reprises de l'historique suivent toujours la charge).
Usage : python3 tools/mut_seance_rec.py [PREFIXE[,PREFIXE...]]   (MUT_DETAIL=1 : tous les rouges · MUT_SEUL=M83 : une mutation · MUT_SANS_BASE=1 : l'arbre sain est deja mesure)
A lancer sous le garde reseau : tools/sous_garde.sh python3 tools/mut_seance_rec.py
"""
import os, re, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANC = os.path.join('tools', 'banc_seance_rec.js')
FICHIERS = ('constants.js', 'log.js', 'index.html', 'style.css', 'coach.js', 'app.js', 'setup.js', 'screens.js')
LO = 'log.js'

MUT = [
    # ══ A — les charges suivent un changement de type, jamais une saisie ══
    ('M83 A le realignement n\'est plus APPELE par le changement de type (les charges restent decalees : 80 · 80 · 85)',
     [(LO, "  _realignerCharges(ex,avant,si);\n  toast(", "  toast(")], 'GARDE'),
    ('M84 A une charge TAPEE qui tombe sur la meme valeur que l\'automatique n\'est plus protegee (la main de la personne n\'est plus lue)',
     [(LO, "    if(!s||s.done||_saisiMain.has(s))return;", "    if(!s||s.done)return;")], 'GARDE'),
    ('M85 A une serie deja FAITE est reecrite par le realignement',
     [(LO, "    if(!s||s.done||_saisiMain.has(s))return;", "    if(!s||_saisiMain.has(s))return;")], 'GARDE'),
    ('M86 A la provenance n\'est plus exigee : apres une relance, ou pour une valeur dont on ne sait plus d\'ou elle vient, le realignement reecrit',
     [(LO, "    const p=(_provCh.get(s)||{}).kg;\n    if(!p||p.val!==s.kg||(p.nat!=='derniere'&&p.nat!=='jour'))return;", "    const p=(_provCh.get(s)||{}).kg||{nat:'derniere',val:s.kg};")], 'GARDE'),
    ('M88 A la saisie dans le champ de charge (`oninput`) ne marque plus la serie comme touchee par la main',
     [(LO, "  if(_s)_aSaisi(_s);                                                  // REC-A", "  if(false)_aSaisi(_s);                                                  // REC-A")], 'GARDE'),
    # ══ B — l'editeur de programme garde nom, duree et date ══
    ('M89 B le setter du nom, de la duree et de la date n\'ecrit plus rien dans la copie d\'edition (les trois champs se vident a chaque re-dessin, comme avant)',
     [(LO, "  const d=_editProgData; if(!d)return;\n  if(cle==='name')", "  const d=_editProgData; if(!d||true)return;\n  if(cle==='name')")], 'GARDE'),
    ('M90 B le bouton « Aujourd\'hui » (valeur posee par code, sans evenement « input ») ne recopie plus la date dans la copie d\'edition',
     [(LO, "el.value=today(); _setProgMeta('startDate',el.value); _progStartHint();", "el.value=today(); _progStartHint();")], 'GARDE'),
    ('M91 B le champ de duree n\'ecoute plus sa frappe',
     [(LO, " oninput=\"_setProgMeta('weeks',this.value)\" style=\"width:100%;", " style=\"width:100%;")], 'GARDE'),
    ('M92 B le champ de nom n\'ecoute plus sa frappe (index.html)',
     [('index.html', " oninput=\"_setProgMeta('name',this.value)\" style=", " style=")], 'GARDE'),
    ('M93 B le setter ECRIT dans la liste des programmes avant « Enregistrer » (annuler laisse un programme fantome)',
     [(LO, "  else if(cle==='startDate')d.startDate=String(val||'');\n}", "  else if(cle==='startDate')d.startDate=String(val||'');\n  if(_editProgIdx>=0)S.programmes[_editProgIdx]=d;\n}")], 'GARDE'),
    ('M94 B la date de debut n\'ecoute plus ni « input » ni « change » (seul l\'ancien rappel de l\'indice reste)',
     [(LO, "oninput=\"_setProgMeta('startDate',this.value);_progStartHint()\" onchange=\"_setProgMeta('startDate',this.value)\"", "oninput=\"_progStartHint()\"")], 'GARDE'),
    # ══ C — la reprise rouvre le premier exercice ══
    ('M95 C sans vue ni serie faite, la reprise ouvre de nouveau le DERNIER exercice',
     [(LO, "    if(bi<0) return 0;", "    if(bi<0) return null;")], 'GARDE'),
    # ══ E — le « + » dit ou il en est ══
    ('M96 E le « + » ne dit plus rien quand on est deja dans la seance',
     [(LO, "  if(_dejaLa)toast('Tu es déjà dans ta séance','info');", "")], 'GARDE'),
    ('M97 E le message « tu es deja dans ta seance » s\'affiche aussi depuis un AUTRE ecran',
     [(LO, "  const _dejaLa=ouverte&&window._curScreen==='log';", "  const _dejaLa=ouverte;")], 'GARDE'),
    # ══ F / G — clavier numerique, champs a 16 px, zoom manuel ══
    ('M98 F le champ « Duree (sem.) » perd son `inputmode="numeric"`',
     [(LO, "type=\"number\" inputmode=\"numeric\" min=\"1\" max=\"52\"", "type=\"number\" min=\"1\" max=\"52\"")], 'GARDE'),
    ('M99 G le champ de duree repasse a 15 px (le zoom automatique d\'iOS revient a la mise au point)',
     [(LO, "padding:9px 6px;color:var(--t1);font-size:16px;font-weight:700;", "padding:9px 6px;color:var(--t1);font-size:15px;font-weight:700;")], 'GARDE'),
    ('M100 G la note perso de l\'exercice de la seance repasse a 12 px',
     [(LO, "color:var(--t2);font-size:16px;font-family:inherit;padding:4px 2px;line-height:1.4;min-height:26px;", "color:var(--t2);font-size:12px;font-family:inherit;padding:4px 2px;line-height:1.4;min-height:26px;")], 'GARDE'),
    ('M101 G le zoom MANUEL est interdit (maximum-scale=1.0, user-scalable=no) — le piege a ne jamais poser',
     [('index.html', "maximum-scale=5.0, user-scalable=yes", "maximum-scale=1.0, user-scalable=no")], 'GARDE'),
    ('M102 G les noms de jour d\'un programme a plusieurs jours repassent a 11 px',
     [(LO, "title=\"Renomme la séance\" style=\"width:100%;font-size:16px;font-weight:800;", "title=\"Renomme la séance\" style=\"width:100%;font-size:11px;font-weight:800;")], 'GARDE'),
    # ══ D — calories : le moteur ne change pas, le libelle dit « estime » ══
    ('M103 D le detail d\'une seance ne dit plus que le total contient une part estimee',
     [('setup.js', "${_fc?` <i>(estimées, dont environ ${_fc.kcal} kcal pour l'échauffement et le retour au calme)</i>`:''}", "")], 'GARDE'),
    ('M104 D le MOTEUR change : le forfait d\'echauffement passe de 3,5 a 3,0 MET',
     [('app.js', "const warmupCals = 3.5 * bw * (warmupMin/60);", "const warmupCals = 3.0 * bw * (warmupMin/60);")], 'GARDE'),
    ('M105 D une seance ancienne sans duree de forfait recoit un forfait INVENTE (10 minutes)',
     [(LO, "  if(!(w>0)||!(+sess.calories>0))return null;", "  if(!(+sess.calories>0))return null; if(!(w>0))return {min:10,kcal:Math.round(3.5*(+S.bw||80)*(10/60))};")], 'GARDE'),
    ('M106 D la tuile de l\'ecran de fin redit « kcal brulees » (une mesure exacte)',
     [(LO, "kcal estimées'+(_fc", "kcal brûlées'+(_fc")], 'GARDE'),
    # ══ H (10/12/2026) — un exercice REMPLACE note la provenance de ses charges, comme un exercice AJOUTE (option A de Michel) ══
    ('M107 H « Remplacer l\'exercice » ne note plus la provenance des charges (le recalage ne fait rien, la mention disparait : l\'ecart n°8 de la recette du 10/12)',
     [(LO, "  _noterProvAjout(name,sets,pa);      // 10/12/2026 : la provenance, comme à l'ajout — le changement de type réaligne alors ces charges, et la carte dit d'où elles viennent\n", "")], 'GARDE'),
    ('M108 H le geste commun de provenance n\'ecrit plus rien (ni a l\'ajout, ni au remplacement)',
     [(LO, "  sets.forEach((s,i)=>{ if(pa[i]&&_kgConnu(s.kg)) _noterProv(s,'kg',rr.nature,", "  sets.forEach((s,i)=>{ if(false&&pa[i]&&_kgConnu(s.kg)) _noterProv(s,'kg',rr.nature,")], 'GARDE'),
    # 22/12 : le choix A de Michel a remplace l'option A du 10/12 (la charge automatique d'un echauffement sans reference est desormais VIDEE) : la mutation joue le sens inverse
    ('M109 H choix A : le recalage ne VIDE plus la charge automatique d\'un echauffement sans reference (retour a l\'option A du 10/12 : la serie devenue echauffement garde son 14)',
     [(LO, "    if(ech&&i===si&&!refEch){", "    if(false){")], 'GARDE'),
    ('M110 H la prescription du programme (40) peut etre reecrite par le recalage : la porte de nature ET la certitude de l\'alignement sont retirees ensemble (ex-M87, restee verte faute de scenario : H11 en est un)',
     [(LO, "    if(!p||p.val!==s.kg||(p.nat!=='derniere'&&p.nat!=='jour'))return;", "    if(!p||p.val!==s.kg)return;"),
      (LO, "    if(!o||!_kgConnu(o.kg)||o.kg!==s.kg||_pdcDe(o)!==_pdcDe(s)||!!o.vide!==!!s.vide)return;", "    if(!o||_pdcDe(o)!==_pdcDe(s)||!!o.vide!==!!s.vide)return;")], 'GARDE'),
    ('M111 H une charge TAPEE sur un exercice REMPLACE est reecrite (la main n\'est plus lue) — meme garde que M84, verifiee sur le chemin du remplacement',
     [(LO, "    if(!s||s.done||_saisiMain.has(s))return;", "    if(!s||s.done)return;")], 'GARDE'),
    # ══ I / J (11/12/2026) — « + serie » et les seances de Milo notent la provenance des charges que l'HISTORIQUE fournit (jamais celles de Milo) ══
    ('M112 I « + serie » ne note plus la provenance de sa charge (la serie ajoutee reste a 24 quand ses voisines suivent : 18 · 24 · 24)',
     [(LO, "  if(p)_noterProvAjout(ex,[n],[p]);", "  if(false&&p)_noterProvAjout(ex,[n],[p]);")], 'GARDE'),
    ('M113 J la porte « demarrer » d\'une seance de Milo ne note plus la provenance (ni mention, ni recalage : l\'ecart constate le 10/12)',
     [(LO, "    _noterProvMilo(e,_o.sets,data,'start',_pa);", "    ;")], 'GARDE'),
    ('M114 J les portes « ajouter » et « remplacer » d\'une seance de Milo ne notent plus la provenance',
     [(LO, "    _noterProvMilo(e,obj.sets,data,mode,_pa);", "    ;")], 'GARDE'),
    ('M115 J une charge ECRITE par Milo (50, 52, un « a vide ») est notee comme reprise de l\'historique (la mention la revendique)',
     [(LO, "return (s&&(s.kg>0||s.ecrit))?null:p;", "return p;")], 'GARDE'),
    ('M116 J les repetitions prescrites par Milo ne sont plus marquees',
     [(LO, "if(m&&!m.maxi&&m.reps>0)_noterProv(s,'reps','milo');", "if(false&&m&&!m.maxi&&m.reps>0)_noterProv(s,'reps','milo');")], 'GARDE'),
    ('M117 J le recalage ignore le marqueur : des repetitions de Milo qui COINCIDENT avec celles de l\'ancien alignement sont reecrites (3 → 5)',
     [(LO, "(pr.nat==='milo'||pr.nat==='prescrit')&&pr.val===s.reps", "(pr.nat==='prescrit')&&pr.val===s.reps")], 'GARDE'),   # 13/12 : l'ancre suit le texte, la mutation reste celle de Milo seul (le 'prescrit' d'un programme est l'objet de M121)
    ('M118 J la provenance d\'une seance de Milo se lit dans un AUTRE contexte que la reprise (la seance en cours au lieu de la seance libre a venir : rien n\'est trouve au demarrage)',
     [(LO, "}),c.w,c.exs);", "}),undefined,undefined);")], 'GARDE'),
    ('M119 J le geste commun de provenance ignore le contexte qu\'on lui passe (retour a l\'ancienne signature)',
     [(LO, "const rr=_reprise(name,w,exs); if(!rr) return;", "const rr=_reprise(name); if(!rr) return;")], 'GARDE'),
    # ══ K — des repetitions prescrites par un PROGRAMME ne sont jamais ecrasees par le recalage (GO de Michel du 13/12/2026) ══
    ('M120 K les repetitions ecrites par le programme ne sont plus marquees (la 2e serie passe de 5 a 3 repetitions)',
     [(LO, "if(!s0.maxi&&s0.reps>0&&so.reps===s0.reps)_noterProv(so,'reps','prescrit');", "if(false&&!s0.maxi&&s0.reps>0&&so.reps===s0.reps)_noterProv(so,'reps','prescrit');")], 'GARDE'),
    ('M121 K le recalage ne lit plus le marqueur « prescrit » d\'un programme (seul celui de Milo reste protege)',
     [(LO, "(pr.nat==='milo'||pr.nat==='prescrit')&&pr.val===s.reps", "(pr.nat==='milo')&&pr.val===s.reps")], 'GARDE'),
    ('M122 K le marqueur couvre AUSSI les repetitions reprises de l\'historique (3 · 5 · 6 pour une prescription de 8) : sur-protection, elles ne suivent plus la charge',
     [(LO, "if(!s0.maxi&&s0.reps>0&&so.reps===s0.reps)_noterProv(so,'reps','prescrit');", "if(!s0.maxi&&s0.reps>0)_noterProv(so,'reps','prescrit');")], 'GARDE'),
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
    tmp = tempfile.mkdtemp(prefix='mut_serec_')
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
