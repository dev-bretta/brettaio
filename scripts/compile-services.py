"""Build bounded server-side content files and flat canonical sitemaps."""
import argparse
import gzip
import hashlib
import json
import time
from xml.sax.saxutils import escape
from commercial import BASE, ROOT, OUTPUT, Inventory, encode, write

PUBLIC = ROOT / 'public'
MAPS = PUBLIC / 'sitemaps'


def sitemap(path, urls, index=False):
    root, item = ('sitemapindex', 'sitemap') if index else ('urlset', 'url')
    rows = ['<?xml version="1.0" encoding="UTF-8"?>',
            f'<{root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    rows.extend(f'  <{item}><loc>{escape(u)}</loc></{item}>' for u in urls)
    write(path, '\n'.join([*rows, f'</{root}>', '']).encode())


def write_discovery(inventory):
    # The Express root aliases serve these same 500 leaf files in root scope.
    # Never advertise the nested organisational index to crawlers.
    sitemap(PUBLIC / 'sitemap-google.xml',
            [BASE + 'sitemap-' + pair + '.xml' for pair in inventory.pairs], True)
    write(PUBLIC / 'robots.txt',
          f'User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap-google.xml\n'.encode())


def compile_all(inventory):
    baseline = inventory.baseline
    old = {f'{pair}-{mid}-ontario' for pair in baseline['offers'] for mid in baseline['markets']}
    expected = {f'{a}-{k}' for a in inventory.adjectives for k in inventory.services}
    if set(inventory.pairs) != expected or len(expected) != 500:
        raise ValueError('Expected 500 adjective-keyword relationships')
    pairs = [*inventory.pairs, *inventory.extra]
    files, seen, fingerprints = set(), set(), {}
    for pair in pairs:
        pages = inventory.batch(pair)
        paths = {p['slug'] for p in pages}
        if (len(pages) != 100 or paths & seen or
                paths != {f'{pair}-{mid}-ontario' for mid in inventory.markets}):
            raise ValueError('Invalid or duplicate slugs ' + pair)
        seen.update(paths)
        payload = encode(pages)
        fingerprints[pair] = hashlib.sha256(payload).hexdigest()
        write(OUTPUT / (pair + '.json.gz'), gzip.compress(payload, compresslevel=5, mtime=0))
        if pair in expected:
            for page in pages:
                if not page['indexable'] or page['url'] != BASE + page['slug']:
                    raise ValueError('Ineligible sitemap entry ' + page['slug'])
            filename = pair + '.xml'
            files.add(filename)
            sitemap(MAPS / filename, [p['url'] for p in pages])
    if len(old) != 5000 or not old <= seen or not inventory.prerender <= seen or len(seen - old) != 48000:
        raise ValueError('Check baseline coverage and prerender inventory')
    indexes = []
    for adjective in inventory.adjectives:
        filename = adjective + '.xml'
        files.add(filename)
        indexes.append(BASE + 'sitemaps/' + filename)
        sitemap(MAPS / filename, [f'{BASE}sitemaps/{adjective}-{key}.xml'
                                   for key in inventory.services], True)
    sitemap(PUBLIC / 'sitemap.xml', indexes, True)
    write_discovery(inventory)
    for path in OUTPUT.glob('*.json.gz'):
        if path.name[:-8] not in pairs:
            path.unlink()
    for path in (PUBLIC / 'service-data').glob('*.json'):
        if path.stem.isdigit():
            path.unlink()
    for name in ['directories.json', 'service-pages.json', 'route-migration.json']:
        (ROOT / '.generated' / name).unlink(missing_ok=True)
    # Remove only obsolete generated maps from the dedicated output folder.
    for path in MAPS.glob('*.xml'):
        if path.name not in files:
            path.unlink()
    write(ROOT / 'src/app/site/service-slugs.json', encode(sorted(inventory.prerender)))
    manifest = dict(pairs=pairs, markets=list(inventory.markets), fingerprints=fingerprints,
                    compatibilityOnly=list(inventory.extra))
    write(OUTPUT / 'manifest.json', encode(manifest))
    print('Routes', len(seen), 'Original', len(old), 'Commercial URLs listed', len(expected)*100,
          'Compatibility only', len(inventory.extra)*100, 'XML files', len(files)+2)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--benchmark', action='store_true')
    parser.add_argument('--discovery-only', action='store_true')
    args = parser.parse_args()
    inv = Inventory()
    if args.discovery_only:
        write_discovery(inv)
    elif args.benchmark:
        for count in [1, 10, 50, 500]:
            start = time.perf_counter()
            size = sum(len(gzip.compress(encode(inv.batch(pair)), compresslevel=5, mtime=0))
                       for pair in list(inv.pairs)[:count])
            print(count * 100, 'pages', size, 'compressed bytes', round(time.perf_counter()-start, 3), 's')
    else:
        compile_all(inv)
