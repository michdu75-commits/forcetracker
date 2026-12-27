#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — SEANCE-FENETRES-N2 (§204, §206, §207) : chaque protection retirée doit faire ROUGIR un témoin.

[!!] SUR UN ARBRE CLONE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque ancre doit exister exactement une fois.
Usage : python3 tools/mut_seance_fenetres.py [numéro …]
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST, LG, SU = 'state.js', 'log.js', 'setup.js'
MUT = [
    ('M01 persist() ne relit plus le disque', ST, "  _ftSynchroniser();   // §204", "  // §204", 'GARDE'),
    ('M02 aucun rafraîchissement à l\'événement', ST, "if(e && (e.key==='ft4_wkt'||e.key==='ft4_progs')) setTimeout(_ftActualiser,0);", "", 'GARDE'),
    ('M03 un champ seulement sélectionné bloque', ST, "&&f.dataset&&f.dataset.ftModifie) return true;", ") return true;", 'GARDE'),
    ('M04 boîte ouverte et saisie ignorées', ST, "  if(_ftSaisieEnCours()){ _ftEnAttente=true; return; }\n", "", 'GARDE'),
    ('M05 pas de nouvelle tentative', ST, "  const retenter=()=>{ if(_ftEnAttente) setTimeout(_ftActualiser,150); };", "  const retenter=()=>{};", 'GARDE'),
    ('M06 conflit = garder la mémoire (pas de fusion)', ST, "      } else r=_ftFusion3(vide(b),vide(m),vide(d),etat);", "      } else r=(_ftStable(vide(m))===_ftStable(vide(b)))?vide(d):m;", 'GARDE'),
    ('M07 programmes en simple réunion', ST, "        else if(_ftStable(pm)===_ftStable(pb)) r=pd;", "        else if(!pm) r=pd;", 'GARDE'),
    ('M08 fin de séance sans contrôle du doublon', LG, "  if(_deja){\n", "  if(false){\n", 'GARDE'),
    ('M09 la 2e version remplace toujours', LG, "    if(_ftCouvre(_mienne,_deja)){", "    if(true){", 'GARDE'),
    ('M10 la version différente est jetée', LG, "      if(!_rangerAPart(_mienne)){", "      if(false){", 'GARDE'),
    ('M11 les notes d\'exercice ne comptent plus', ST, "  (c.exs||[]).forEach(e=>(e.sets||[]).forEach(", "  (c.exs||[]).forEach(e=>{ delete e.note; });\n  (c.exs||[]).forEach(e=>(e.sets||[]).forEach(", 'GARDE'),
    ('M12 §207 ancienne règle', SU, "  const last=sets.filter(s=>s&&(marquee?s.done===true:s.done!==false)).slice(-1)[0];", "  const last=sets.filter(s=>s.done).slice(-1)[0]||sets.slice(-1)[0];", 'GARDE'),
    ('M13 §207 seulement les séries marquées', SU, "(marquee?s.done===true:s.done!==false)", "s.done===true", 'GARDE'),
    ('M14 §207 marques comptées sur la copie en cours', SU, "  const marquee=!!(orig&&(orig.exs||[]).some(", "  const marquee=!!(_sessEdits&&(_sessEdits.exs||[]).some(", 'GARDE'),
    ('M15 une autre séance fusionnée avec l\'ancienne', ST, "      if(autre){\n", "      if(false){\n", 'GARDE'),
    ('M16 « Terminer » sans vérifier que c\'est la même séance', LG, "  if(_runAvant&&(!S.wkt||_ftSeanceVide(S.wkt)||(S.wkt.runId&&S.wkt.runId!==_runAvant))){", "  if(false){", 'GARDE'),
    ('M17 la fermeture efface une autre séance', LG, "  if(d&&!_ftSeanceVide(d)&&d.runId&&runId&&d.runId!==runId){", "  if(false){", 'GARDE'),
    ('M18 séries fusionnées champ par champ', ST, "?_ftFusionListe(b[k],m[k],d[k],etat,_ftBloc):", "?_ftFusionListe(b[k],m[k],d[k],etat,_ftFusion3):", 'GARDE'),
    ('M19 désaccord : toujours la fenêtre courante', ST, "const _ftPreferee=(m,d)=>_ftFaites(d)>_ftFaites(m)?d:m;", "const _ftPreferee=(m,d)=>m;", 'GARDE'),
    ('M20 écriture directe jamais notée', ST, "  if(cle==='ft4_wkt'){ if(avant===_ftDisqueWkt){", "  if(cle==='ft4_wkt'){ if(false){", 'GARDE'),
    ('M21 affichage écrit sans le noter', LG, "    d.vue=v; _ftEcrire('ft4_wkt',JSON.stringify(d));", "    d.vue=v; localStorage.setItem('ft4_wkt',JSON.stringify(d));", 'GARDE'),
    ('M22 repos écrit sans le noter', LG, "    _ftEcrire('ft4_wkt',JSON.stringify(d));\n  }catch(e){}\n}\n/* ⏱️", "    localStorage.setItem('ft4_wkt',JSON.stringify(d));\n  }catch(e){}\n}\n/* ⏱️", 'GARDE'),
    ('M23 le repos n\'est jamais aligné', ST, "      _ftAlignerRepos(reposAvant);\n", "", 'GARDE'),
    ('M24 le repos d\'ici l\'emporte toujours', ST, "(d&&_ftStable(m.repos)===_ftStable(rb))?d.repos:m.repos", "m.repos", 'GARDE'),
    ('M25 le chronomètre d\'ici jamais arrêté', ST, "  else if(avant&&tourne){", "  else if(false){", 'GARDE'),
    ('M26 l\'historique d\'à côté n\'est pas repris', ST, "  _ftSuivreHistorique();\n  try{\n    const dW", "  try{\n    const dW", 'GARDE'),
    ('M27 la fusion remet un record abaissé', ST, "      if(vus[k]!==undefined&&_ftStable(vus[k])===_ftStable(dPrs[k])) return;\n", "", 'GARDE'),
    ('M28 record pas redessiné après échange', SU, "  try{ renderChart(); }catch(e){}   // recette", "  // recette", 'GARDE'),
    ('M29 l\'autre fenêtre pas redessinée', ST, "  if(_ftHistChange){ _ftHistChange=false;", "  if(false){ _ftHistChange=false;", 'GARDE'),
    ('M30 la séance fantôme reste', ST, "||_ftDejaDeCote(m)) r=d;", ") r=d;", 'GARDE'),
    ('M31 la décoche n\'arrête plus le repos', LG, "  _restSet=null; if(decochee) stopRest();", "  _restSet=null;", 'GARDE'),
    ('M32 série du repos non retrouvée après un déplacement', LG, "  if(meme.some(e=>(e.sets||[]).some(s=>s.done&&s.at===_restSet.at))) return;", "  if(((S.wkt&&S.wkt.exs)||[]).slice(0,1).some(e=>(e.sets||[]).some(s=>s.done&&s.at===_restSet.at))) return;", 'GARDE'),
    ('M33 le battement du repos ne regarde plus si la séance existe', LG, "  if(_ftSeanceRetiree()) return;   // 👻 séance abandonnée ou terminée ailleurs : pas de chrono fantôme\n", "", 'GARDE'),
    ('M34 un RIR touché écrit dans une séance disparue', LG, "  if(_ftSeanceRetiree()) return;   // 👻 la question portait", "  if(false) return;   // 👻 la question portait", 'GARDE'),
    ('M35 « +15 s » et « Passer » écrivent dans une séance disparue', LG, "function skipRest(){if(_ftSeanceRetiree())return;", "function skipRest(){", 'GARDE'),
    ('[negatif] commentaire seul', ST,"  _ftSynchroniser();   // §204","  _ftSynchroniser();   // §204 (commentaire)", 'OK'),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_seance_fenetres.js'], cwd=arbre, capture_output=True, text=True, timeout=900,
                       env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    return [l.strip()[:90] for l in out.split('\n') if 'ROUGE' in l or 'PLANTAGE' in l], out


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_sf_')
    a = os.path.join(tmp, 'a')
    shutil.copytree(SRC, a, ignore=shutil.ignore_patterns('.git', 'node_modules', '*.pdf', 'docs', 'clone'))
    return tmp, a


def main():
    choix = set(sys.argv[1:])
    tmp0, a0 = cloner()
    rouges, _ = banc(a0)
    shutil.rmtree(tmp0, ignore_errors=True)
    if rouges:
        print('  !! ARBRE SAIN DEJA ROUGE — controle refuse :', rouges[:3]); return 1
    print('  arbre sain : 0 rouge (point de depart valide)\n')
    conformes = total = 0
    for nom, fic, avant, apres, attendu in MUT:
        if choix and nom[1:3] not in choix:
            continue
        total += 1
        tmp, arbre = cloner()
        cible = os.path.join(arbre, fic); src = open(cible, encoding='utf-8').read()
        if src.count(avant) != 1:
            print('  INVALIDE  %s (ancre %d fois)' % (nom, src.count(avant))); shutil.rmtree(tmp, ignore_errors=True); continue
        open(cible, 'w', encoding='utf-8').write(src.replace(avant, apres, 1))
        rouges, _ = banc(arbre)
        obtenu = 'GARDE' if rouges else 'OK'
        ok = obtenu == attendu; conformes += ok
        print('  %s  %-52s %-6s %d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0] if rouges else ''), flush=True)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
