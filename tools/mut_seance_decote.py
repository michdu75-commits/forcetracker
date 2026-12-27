#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CONTROLE NEGATIF — SEANCE-DECOTE-N2 : chaque garantie retirée doit faire ROUGIR un témoin.

[!!] SUR UN ARBRE CLONE, JAMAIS SUR LE DEPOT (BUGS.md §60). Chaque ancre doit exister exactement une fois.
Usage : python3 tools/mut_seance_decote.py [numéro …]
"""
import os, shutil, subprocess, sys, tempfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST, SU, LG, CO = 'state.js', 'setup.js', 'log.js', 'coach.js'
MUT = [
    ('N01 pas de bandeau', SU, "  _decoteBandeau();\n  const el=document.getElementById('sess-list');", "  const el=document.getElementById('sess-list');"),
    ('N02 échanger AJOUTE une séance', SU, "    S.sessions[c.j]=neuve;\n", "    S.sessions.push(neuve);\n"),
    ('N03 la comptée ne passe pas de côté', SU, "    if(cle==='ft4_sessions_conflits'){ if(!ranger(old)) return; }", "    if(cle==='ft4_sessions_conflits'){ if(!ranger(null)) return; }"),
    ('N04 identité perdue', SU, "  c.id=old.id; c.ts=old.ts; if(old.runId)", "  if(old.runId)"),
    ('N05 volume non recalculé', SU, "  c.volume=Math.round(_workVol(c));\n  const k=", "  c.volume=old.volume;\n  const k="),
    ('N06 records non mis à jour', SU, "S.prs[ex.name]={kg:s.kg,reps:s.reps,rm1:s.rm1,date:neuve.date}; } } }));", "} } }));"),
    ('N07 record remplacé jamais proposé', SU, "_decoteRafraichir(); _proposerRecordsRecalcules(_rc.doute);", "_decoteRafraichir();"),
    ('N08 annoncé sans vérifier l\'écriture', SU, "    if(!surDisque||!_ftMemeSeance(surDisque,neuve)){", "    if(false){"),
    ('N09 une adresse en attente efface', ST, "const e=String((typeof _compteTelephone==='function'?_compteTelephone():S.email)||'').trim().toLowerCase(); if(!e) return;", "const e=String(S.email||'').trim().toLowerCase(); if(!e) return;"),
    ('N10 changement de compte sans rangement', ST, "if(o) _ftDecoteDeplacer(k,k+'|'+o); ", ""),
    ('N11 suppression qui garde les versions', SU, "  _decoteOublierSeances(_parties);\n", ""),
    ('N12 échange proposé sans séance comptée', SU, "  if(c.type==='seance') echange=c.j<0?'':btn(", "  if(c.type==='seance') echange=btn("),
    ('N13 séance en cours : rien rangé', ST, "      if(etat.conflit) _ftMettreDeCote('ft4_wkt_conflit',", "      if(false) _ftMettreDeCote('ft4_wkt_conflit',"),
    ('N14 programme : rien rangé', ST, "      if(etat.conflit) _ftMettreDeCote('ft4_progs_conflit',perdus);", ""),
    ('N15 liste illisible écrasée', ST, "  try{ const brut=localStorage.getItem(cle), l=brut?JSON.parse(brut):[]; if(!Array.isArray(l)) throw new Error('liste illisible');", "  try{ let l=[]; try{ l=JSON.parse(localStorage.getItem(cle)||'[]'); }catch(_){ l=[]; }"),
    ('N16 en cours → comptée : la séance est ajoutée', SU, "    if(j>=0) return {type:'seance',j,actuel:S.sessions[j]};\n", ""),
    ('N17 liste illisible écrasée à l\'échange', SU, "throw 0; }catch(e){ echec(); return; }   // illisible : jamais écrasée", "throw 0; }catch(e){}"),
    ('N18 reprendre retire sans reprendre', SU, "    S.wkt=v; persist();\n", "    persist();\n"),
    ('N19 programme annoncé sans vérifier', SU, "    if(!ecrit||_ftStable(ecrit)!==_ftStable(v)){", "    if(!ecrit){"),
    ('N20 plafond de 10 rétabli', ST, "localStorage.setItem(cle,JSON.stringify(l));   //", "localStorage.setItem(cle,JSON.stringify(l.slice(-10)));   //"),
    ('N21 plafond de 50 rétabli', LG, "localStorage.setItem('ft4_sessions_conflits',JSON.stringify(l)); _ftDecoteProprietaire();", "localStorage.setItem('ft4_sessions_conflits',JSON.stringify(l.slice(-50))); _ftDecoteProprietaire();"),
    ('N22 débrief qui ne suit pas la version', SU, "    if(typeof _dbfSuivreVersion==='function') _dbfSuivreVersion(_dbfCle(neuve),old,neuve);\n", ""),
    ('N23 débrief rangé jamais rendu', CO, "  if(part[b]){ m.seances[k]=part[b]; delete part[b]; }\n", ""),
    ('N24 suppression qui garde les débriefs rangés', CO, "  part.forEach(c=>delete m.aPart[c]);\n", ""),
    ('N25 listes du compte jamais rendues', ST, " _ftDecoteDeplacer(k+'|'+e,k); });", " });"),
    ('N26 confirmation muette sur les versions', SU, "btn.textContent=aCote?'⚠️ Confirmer ? (versions de côté aussi)':'⚠️ Confirmer ?';", "btn.textContent='⚠️ Confirmer ?';"),
    ('R01 pas de recalcul après échange', SU, "    const _rc=_recalculerRecordsEcartes(old,neuve); persist();", "    const _rc={fait:0,doute:[]};"),
    ('R06 notes jamais oubliées', SU, "    if(no&&no.date===d&&porte(avant,n,no)&&!porte(apres,n,no)){", "    if(false){"),
    ('R07 record écarté noté comme d\'avant', SU, "        const avantSeance=ref===undefined?!(old.exs||old.exercises||[]).some(e=>e&&e.name===n):Math.abs(lu-ref)<0.051;", "        const avantSeance=ref===undefined||Math.abs(lu-ref)<0.051;"),
    ('R08 version remplacée : ses records notés « d\'avant »', LG, "deja.forEach(n=>{ delete o[n]; }); const r=", "const r="),
    ('R02 pas de recalcul après restauration', SU, "        _recalculerRecordsEcartes(c,garde).doute.forEach(", "        ({doute:[]}).doute.forEach("),
    ('R03 fin de séance sans note de l\'ancien record', LG, "    if(Object.keys(_bat).length) sess.recAvant=_bat; }", "    }"),
    ('R04 incertain traité comme sûr', SU, "    if(!sur){ out.doute.push(n); return; }", "    if(!sur){}"),
    ('R05 note de l\'ancien record ignorée', SU, "    const apres=(note&&(!calc||+note.rm1>calc.rm1))?Object.assign({},note):calc;", "    const apres=calc;"),
    ('R09 « Reprendre » un travail déjà compté', SU, "return {type:'deja',actuel:null};", "void 0;"),
    ('R10 cardio seul déjà compté repris', SU, "||!!(it.v.cardio&&it.v.cardio.duration)||!!(it.v.cardioAvant&&it.v.cardioAvant.duration);", ";"),
    ('[negatif] commentaire seul',SU,"  _decoteOublierSeances(_parties);", "  _decoteOublierSeances(_parties);   // témoin"),
]


def banc(arbre):
    r = subprocess.run(['node', 'tools/banc_seance_decote.js'], cwd=arbre, capture_output=True, text=True, timeout=900,
                       env=dict(os.environ, TZ='Europe/Paris'))
    out = r.stdout + r.stderr
    return [l.strip()[:90] for l in out.split('\n') if 'ROUGE' in l or 'PLANTAGE' in l], out


def cloner():
    tmp = tempfile.mkdtemp(prefix='mut_sd_')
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
    for nom, fic, avant, apres in MUT:
        if choix and nom[1:3] not in choix:
            continue
        attendu = 'OK' if nom.startswith('[negatif]') else 'GARDE'
        total += 1
        tmp, arbre = cloner()
        cible = os.path.join(arbre, fic); src = open(cible, encoding='utf-8').read()
        if src.count(avant) != 1:
            print('  INVALIDE  %s (ancre %d fois)' % (nom, src.count(avant))); shutil.rmtree(tmp, ignore_errors=True); continue
        open(cible, 'w', encoding='utf-8').write(src.replace(avant, apres, 1))
        rouges, _ = banc(arbre)
        obtenu = 'GARDE' if rouges else 'OK'
        ok = obtenu == attendu; conformes += ok
        print('  %s  %-46s %-6s %d rouge(s)  %s' % ('OK ' if ok else '!! ', nom, obtenu, len(rouges), rouges[0] if rouges else ''), flush=True)
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%d/%d conformes' % (conformes, len(MUT) if not choix else total))
    return 0 if conformes == total else 1


if __name__ == '__main__':
    raise SystemExit(main())
