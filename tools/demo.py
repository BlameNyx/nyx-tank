"""Makes the demo page out of server/web: the same tank, with made-up fish and no server behind it.

    python3 tools/demo.py <folder>
"""
import os
import shutil
import sys

REPO = 'https://github.com/ReMatchIL/nyx-tank'
PAGE = 'https://rematchil.github.io/nyx-tank/'
ABOUT = 'A fish tank where every fish is a Docker container. The more memory it eats, the bigger the fish.'

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]
shutil.copytree(os.path.join(here, 'server', 'web'), out, dirs_exist_ok=True)
shutil.copy(os.path.join(here, 'pictures', 'share.jpg'), out)

changes = [
    ('data-feed="tank.json"', 'data-feed="demo"'),
    ('<title>Nyx Tank</title>', f'''<title>Nyx Tank</title>
<meta name="description" content="{ABOUT}">
<meta property="og:title" content="Nyx Tank">
<meta property="og:description" content="{ABOUT}">
<meta property="og:url" content="{PAGE}">
<meta property="og:image" content="{PAGE}share.jpg">
<meta name="twitter:card" content="summary_large_image">'''),
    ('<h1>Nyx Tank</h1>', '<h1>Nyx Tank demo</h1>'),
    ('<span>Made-up fish</span>', f'<a href="{REPO}" target="_blank" rel="noopener">Get your own</a>'),
]
path = os.path.join(out, 'index.html')
with open(path, encoding='utf-8') as f:
    page = f.read()
for old, new in changes:
    if page.count(old) != 1:
        sys.exit(f'index.html has changed, this is not in there once: {old}')
    page = page.replace(old, new)
with open(path, 'w', encoding='utf-8') as f:
    f.write(page)
print('the demo is in', out)
