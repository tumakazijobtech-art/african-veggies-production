"""Swap the old greens and gold for the Terere plum palette.
Run from the frontend folder:  python3 apply-plum.py
Safe to run twice. Undo with git."""
import pathlib, re, sys

HEX = {
    # dark greens -> plum
    '0f3d2b':'4a1d3d', '155e42':'4a1d3d', '173d2e':'4a1d3d', '103f2c':'4a1d3d', '12301f':'33122a',
    '0a2c1f':'33122a', '062018':'240c1e', '04150f':'1a0815', '07160f':'1a0815', '17291f':'33122a',
    '16241d':'2a1623', '17543c':'6e2f5b', '1d6b47':'6e2f5b', '2b7a59':'6e2f5b', '1f5c34':'6e2f5b',
    # gold and lime -> amber
    'd8b263':'e8a33d', 'f2c572':'f2bd6b', 'e6c17a':'f0b45a', 'c9e265':'f6d9a6', 'b9dca8':'f2bd6b',
    # pale greens and neutrals -> warm cream and mauve
    'f6f2e8':'fbf5ec', 'f3f6f4':'fbf5ec', 'eef3ef':'f6eee6', 'e8f2ec':'f6ebf1', 'd6e0da':'e6d8df',
    'd5ddd8':'e6d8df', '53645b':'6b5563', '8fa398':'a58c9b', 'd5e5db':'ecdbe4', 'b9cfc2':'d9bfd0',
    '7fbf6a':'a0508a', 'eef6ee':'f8eef3', 'f1f8ee':'f8eef3', 'eef5e6':'f8eef3', 'c5dbb5':'e2c9d6', '4a5d4f':'6b5563',
}
RGB = {
    (246,242,232):(251,245,236), (216,178,99):(232,163,61), (185,220,168):(242,189,107),
    (23,84,60):(110,47,91), (7,22,16):(26,8,21), (10,44,31):(51,18,42), (22,36,29):(42,22,35),
    (31,92,52):(74,29,61), (214,240,200):(251,229,190),
}

def swap(text):
    for old, new in HEX.items():
        text = re.sub('#' + old, '#' + new, text, flags=re.I)
    for old, new in RGB.items():
        pattern = r'(rgba?\(\s*)' + r'\s*,\s*'.join(map(str, old)) + r'(?=\s*[,)])'
        text = re.sub(pattern, lambda m: m[1] + ','.join(map(str, new)), text)
    return text

def greenish(text):
    found = set()
    for h in re.findall(r'#([0-9a-fA-F]{6})', text):
        r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
        if g - r > 20 and g - b > 8:
            found.add('#' + h.lower())
    return found

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'src')
if not src.is_dir():
    sys.exit(f'No folder called {src}. Run this from the frontend folder.')
changed, left = 0, {}
for path in sorted(src.rglob('*')):
    if path.suffix not in ('.css', '.jsx', '.js'):
        continue
    old = path.read_text(encoding='utf-8')
    new = swap(old)
    if new != old:
        path.write_text(new, encoding='utf-8')
        changed += 1
        print('updated', path)
    if greenish(new):
        left[str(path)] = sorted(greenish(new))
print(f'{changed} file(s) updated.')
print('Green colours left (fine for vegetables and success messages):')
for name, colours in left.items():
    print(' ', name, ' '.join(colours))