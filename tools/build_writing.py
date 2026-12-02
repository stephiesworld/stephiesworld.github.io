#!/usr/bin/env python3
"""Build the essays.

Reads content/essays/*.md (front matter: title, date, category, dek, optional order) and writes:
  - writing/<slug>.html         one page per essay
  - the lists in writing.html: essays by Stephie or co-written (<!-- essays:start/end -->), and
    Pip's corner, for pieces with `author: "pip"` (<!-- pip:start/end -->)
  - redirect stubs for retired essays, so old links land somewhere useful
  - sitemap.xml

Tennis pieces live in content/tennis/*.md. They build to writing/<slug>.html too, but are listed
on tennis.html (between <!-- tennis:start --> and <!-- tennis:end -->) instead of writing.html.

Run after adding or editing an essay:
  .venv/bin/python tools/build_writing.py
First time only:
  python3 -m venv .venv && .venv/bin/pip install markdown
"""
import datetime
import html
import math
import re
from pathlib import Path
from string import Template

try:
    import markdown
except ImportError:
    raise SystemExit('Missing the markdown package. Run:\n  python3 -m venv .venv && .venv/bin/pip install markdown')

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'content' / 'essays'
TENNIS_SRC = ROOT / 'content' / 'tennis'
OUT = ROOT / 'writing'
SITE = 'https://stephiesworld.com'

# Few posts, in `order:`. Field guides are how to deploy agents; notes are how I think.
CATEGORY_ORDER = ['Field guides', 'Notes']

# Retired essays -> where their ideas live now (None = the writing index)
RETIRED = {
    'the-first-pass-by-the-numbers': 'customer-feedback-start-to-finish',
    'why-the-human-stays-in-the-loop': 'customer-feedback-start-to-finish',
    'your-data-is-already-a-graph': 'customer-feedback-start-to-finish',
    'agent-as-factory': 'what-making-things-taught-me',
    'the-dumpling-was-the-stress-test': 'what-making-things-taught-me',
    'eval-cheat-sheet': 'cheat-sheet',
    'harness-cheat-sheet': 'cheat-sheet',
    'who-is-feedback-for': None,
    'building-without-a-spec': None,
    'customer-signal-into-product': 'why-am-i-still-answering-this',
    'enterprise-ai-opportunity': 'why-am-i-still-answering-this',
    'million-decisions': None,
}

# Reference papers live in writing/ as standalone pages. writing.html links to them by hand.
REFERENCE = ['cheat-sheet']

STATIC_PAGES = [('', '1.0'), ('about.html', '0.9'), ('builds.html', '0.9'), ('writing.html', '0.9'), ('29.html', '0.9'), ('nyc.html', '0.8'), ('paris.html', '0.8'), ('madrid.html', '0.7'), ('london.html', '0.7'), ('shanghai.html', '0.7'), ('grindelwald.html', '0.6'), ('books.html', '0.8'), ('tennis.html', '0.6')]

MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
          'September', 'October', 'November', 'December']


def parse(path):
    raw = path.read_text(encoding='utf-8')
    meta, body = {}, raw
    m = re.match(r'^---\n(.*?)\n---\n', raw, re.S)
    if m:
        body = raw[m.end():]
        for line in m.group(1).splitlines():
            k, _, v = line.partition(':')
            meta[k.strip()] = v.strip().strip('"').strip("'")
    date = meta.get('date', '')
    dm = re.match(r'(\d{4})-(\d{2})', date)
    return {
        'slug': path.stem,
        'title': curl(meta.get('title', path.stem)),
        'raw_date': date,
        'date': f'{MONTHS[int(dm.group(2)) - 1]} {dm.group(1)}' if dm else date,
        'category': meta.get('category', 'Notes'),
        'author': meta.get('author', 'stephie').lower(),
        'dek': curl(meta.get('dek', '')),
        'order': int(meta['order']) if meta.get('order', '').isdigit() else None,
        'body': body,
    }


def curl(text):
    # Titles run very large, so they get real apostrophes and quotes
    text = re.sub(r"(?<=\w)'", '’', text)
    return re.sub(r'"([^"]*)"', r'“\1”', text)


def fit_lettering(svg):
    # Diagrams drawn in a wide mono are shown in Ysabeau (wall.css), which is narrower,
    # so the lettering can be a fifth larger in the same boxes.
    if 'IBM Plex Mono' not in svg:
        return svg
    svg = re.sub(r'(font(?:-size)?:[^;"\']{0,24}?)([\d.]+)px', lambda k: f'{k[1]}{float(k[2]) * 1.22:.1f}px', svg)
    svg = re.sub(r'font-size="([\d.]+)(px)?"', lambda k: f'font-size="{float(k[1]) * 1.22:.1f}"', svg)
    return re.sub(r'letter-spacing([:=]"?)[-\d.]+(em|px)?', r'letter-spacing\g<1>0', svg)


def render(body):
    # Pull inline SVG diagrams out before Markdown sees them, then set them back as plates.
    svgs = []

    def stash(m):
        svgs.append(fit_lettering(m.group(0)))
        return f'\n\nSVGPLATE{len(svgs) - 1}\n\n'

    body = re.sub(r'<svg\b.*?</svg>', stash, body, flags=re.S)
    out = markdown.markdown(body, extensions=['tables', 'fenced_code', 'sane_lists'])
    for i, svg in enumerate(svgs):
        out = out.replace(f'<p>SVGPLATE{i}</p>', f'<figure class="plate">{svg}</figure>')
    # Diagrams kept as image files get the same plate
    out = re.sub(r'<p>(<img [^>]*>)</p>', r'<figure class="plate">\1</figure>', out)

    # Links written for the old site
    out = re.sub(r'href="/writing/([\w-]+)"', r'href="\1.html"', out)
    out = re.sub(r'href="/([\w-]+-cheat-sheet\.html)"', r'href="\1"', out)
    # Outbound links open in a new tab
    out = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', out)
    return out


def description(body_html):
    for p in re.findall(r'<p>(.*?)</p>', body_html, re.S):
        text = html.unescape(re.sub(r'<[^>]+>', '', p)).strip()
        if len(text) > 60:
            return text if len(text) <= 158 else text[:155].rsplit(' ', 1)[0] + '…'
    return ''


def byline(e):
    # Pieces Pip wrote, or wrote with Stephie, say so in the list and on the page
    return {'pip': 'by Pip, Stephie’s AI', 'both': 'by Stephie and Pip'}.get(e['author'], 'by Stephie')


def row(e, note):
    return (f'<li><a href="writing/{e["slug"]}.html"><div><h3>{html.escape(e["title"], False)}</h3>'
            f'<p>{html.escape(e["dek"], False)}</p></div><span>{note}</span></a></li>')


def fill(path, lists):
    src = path.read_text(encoding='utf-8')
    for marker, rows in lists.items():
        src, n = re.subn(rf'(<!-- {marker}:start -->\n).*?(<!-- {marker}:end -->)',
                         lambda m: m.group(1) + '\n'.join(rows) + '\n' + m.group(2), src, flags=re.S)
        assert n == 1, f'{path.name} is missing its {marker} markers'
    path.write_text(src, encoding='utf-8')


def ordered(essays):
    # By `order:` in front matter when set, otherwise newest first; then grouped by section
    essays = sorted(essays, key=lambda e: e['raw_date'], reverse=True)
    return sorted(essays, key=lambda e: e['order'] if e['order'] is not None else 99)


def write_pages(essays, page, back_href, back_label, loop=False):
    for i, e in enumerate(essays):
        body = render(e['body'])
        words = len(re.sub(r'<svg.*?</svg>|<[^>]+>', ' ', body, flags=re.S).split())
        e['minutes'] = max(1, math.ceil(words / 230))
        e['dek'] = e['dek'] or curl(description(body))
        # The foot of each piece leads to the next; the last one leads back to the list
        n = essays[i + 1] if i + 1 < len(essays) else essays[0] if loop else None
        by = byline(e)
        (OUT / f'{e["slug"]}.html').write_text(page.substitute(
            title=html.escape(e['title']),
            description=html.escape(e['dek']),
            slug=e['slug'],
            byline=by[0].upper() + by[1:],
            date=e['date'],
            minutes=e['minutes'],
            body=body,
            next_href=f'{n["slug"]}.html' if n else back_href,
            next_title=html.escape(n['title']) if n else f'Back to {back_label[0].lower() + back_label[1:]}',
            back_href=back_href,
            back_label=back_label,
        ), encoding='utf-8')


def main():
    essays = ordered([parse(p) for p in sorted(SRC.glob('*.md'))])
    mine = [e for e in essays if e['author'] != 'pip']
    pips = [e for e in essays if e['author'] == 'pip']
    essays = mine + pips
    page = Template((ROOT / 'tools' / 'essay_template.html').read_text(encoding='utf-8'))

    write_pages(essays, page, '../writing.html', 'All writing')
    tennis = sorted([parse(p) for p in sorted(TENNIS_SRC.glob('*.md'))], key=lambda e: e['raw_date'], reverse=True)
    write_pages(tennis, page, '../tennis.html', 'All tennis', loop=True)

    note = lambda e: f'{byline(e)}, {e["minutes"]} min'
    fill(ROOT / 'writing.html', {'essays': [row(e, note(e)) for e in mine], 'pip': [row(e, note(e)) for e in pips]})
    fill(ROOT / 'tennis.html', {'tennis': [row(e, f'{e["date"]}, {e["minutes"]} min') for e in tennis]})

    # ─── Retired essays: tiny redirect pages ───
    for slug, to in RETIRED.items():
        url = f'{to}.html' if to else '../writing.html'
        canon = f'{SITE}/writing/{to}.html' if to else f'{SITE}/writing.html'
        (OUT / f'{slug}.html').write_text(f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <!-- Retired essay, folded into another. Kept so old links still land. -->
  <title>Writing · Stephie</title>
  <link rel="canonical" href="{canon}">
  <meta http-equiv="refresh" content="0; url={url}">
  <meta name="robots" content="noindex">
  <style>body {{ background: #c99478; }}</style>
</head>
<body>
  <script>location.replace('{url}');</script>
</body>
</html>
''', encoding='utf-8')

    # ─── Sitemap ───
    today = datetime.date.today().isoformat()
    urls = [(f'{SITE}/{p}', pr) for p, pr in STATIC_PAGES]
    urls += [(f'{SITE}/writing/{e["slug"]}.html', '0.7') for e in essays]
    urls += [(f'{SITE}/writing/{slug}.html', '0.6') for slug in REFERENCE]
    urls += [(f'{SITE}/writing/{e["slug"]}.html', '0.5') for e in tennis]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, pr in urls:
        xml += ['  <url>', f'    <loc>{loc}</loc>', f'    <lastmod>{today}</lastmod>', f'    <priority>{pr}</priority>', '  </url>']
    xml.append('</urlset>')
    (ROOT / 'sitemap.xml').write_text('\n'.join(xml) + '\n', encoding='utf-8')

    print(f'Built {len(essays)} essays, {len(tennis)} tennis pieces, writing.html and tennis.html indexes, {len(RETIRED)} redirects, sitemap.xml')


if __name__ == '__main__':
    main()
