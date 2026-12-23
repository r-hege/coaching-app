"""Setzt die Version überall gleichzeitig: python3 tests/bump.py 3.3"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2 or not re.fullmatch(r'\d+(\.\d+){1,2}', sys.argv[1]):
    sys.exit('Aufruf: python3 tests/bump.py 3.3')


def sub(name, pattern, repl):
    f = ROOT / name
    text, n = re.subn(pattern, repl, f.read_text(encoding='utf-8'))
    if not n:
        sys.exit(f'{name}: Versionsstelle nicht gefunden')
    f.write_text(text, encoding='utf-8')


plus1 = lambda m: m[1] + str(int(m[2]) + 1)
sub('app.js', r"const VERSION = '[^']+'", f"const VERSION = '{sys.argv[1]}'")
for name in ('index.html', 'vereinsheim.html', 'vereinsheim-alt.html', 'spieler.html', 'sw.js'):
    sub(name, r'(\.(?:js|css)\?v=)(\d+)', plus1)
sub('sw.js', r"(coaching-v)(\d+)", plus1)
print('Version', sys.argv[1])
