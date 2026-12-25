# copies app/js/engine.js into gas/Snapshot.gs (between the ENGINE markers) so phone and server use the same calculation
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
eng = (root / 'app/js/engine.js').read_text(encoding='utf-8').strip()
gs = root / 'gas/Snapshot.gs'; s = gs.read_text(encoding='utf-8')
start, end = '/* ===== KP LO ENGINE', '/* ===== END KP LO ENGINE ===== */'
if start in s:
    a = s.index(start); b = s.index(end) + len(end); s = s[:a] + eng + s[b:]
else:
    s = s.rstrip() + '\n\n' + eng + '\n'
gs.write_text(s, encoding='utf-8'); print('engine synced')
