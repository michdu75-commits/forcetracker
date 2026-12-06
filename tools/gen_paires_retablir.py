# Génère les paires (nouveau -> ancien) des changements M-02 / M-05 de Code.js, d'après le diff réel (-U1), pour le banc F2 « serveur d'avant ».
import subprocess, json, re, sys
WT = sys.argv[1]
diff = subprocess.run(['git', 'diff', '-U1', 'HEAD', '--', 'Code.js'], cwd=WT, capture_output=True, text=True, check=True).stdout
code = open(WT + '/Code.js', encoding='utf8').read()
hunks, cur = [], None
for ln in diff.split('\n'):
    if ln.startswith('@@'):
        cur = []; hunks.append(cur)
    elif cur is not None and ln[:1] in (' ', '-', '+') and not ln.startswith('+++') and not ln.startswith('---'):
        cur.append(ln)
paires = []
for h in hunks:
    while h and h[-1] == '': h.pop()
    new = ''.join(l[1:] + '\n' for l in h if l[0] in ' +')
    old = ''.join(l[1:] + '\n' for l in h if l[0] in ' -')
    n = code.count(new)
    if n != 1:
        print('NON UNIQUE', n, repr(new[:120]), file=sys.stderr); sys.exit(1)
    sub = lambda t: re.sub(r"'[^'\s,]+@[^'\s,]+,[^'\s,]+@[^'\s,]+'", "'«DEST»'", t)
    new, old = sub(new), sub(old)
    paires.append((new, old))
out = ['  const paires = [']
for new, old in paires:
    out.append('    [' + json.dumps(new, ensure_ascii=False) + ',\n     ' + json.dumps(old, ensure_ascii=False) + '],')
out.append('  ];')
open(sys.argv[2], 'w', encoding='utf8').write('\n'.join(out) + '\n')
print(len(paires), 'paires', sum(len(n) + len(o) for n, o in paires), 'caractères')
