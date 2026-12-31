"""Publish or check Google maps from existing canonical groups. Never builds pages."""
import argparse
import gzip
import hashlib
import json
import re
import time
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
STORE = ROOT / '.generated/commercial'
BASE = 'https://bretta.io/'
NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
LEGACY = 'sitemap-google-legacy.xml'
PRIMARY = 'sitemap-google.xml'
FLAG = BASE + 'affordable-web-development-london-ontario'
CORE = [BASE]  # Work is review-only. No new restaurant or confirmation page submissions approved.


def xml(locations, index=False):
    root, item = ('sitemapindex', 'sitemap') if index else ('urlset', 'url')
    rows = ['<?xml version="1.0" encoding="UTF-8"?>', f'<{root} xmlns="{NS}">']
    rows.extend(f'  <{item}><loc>{escape(u)}</loc></{item}>' for u in locations)
    return ('\n'.join([*rows, f'</{root}>', ''])).encode()


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def locations(data, index=False):
    root, item = ('sitemapindex', 'sitemap') if index else ('urlset', 'url')
    require(len(data) <= 52428800 and b'<!DOCTYPE' not in data, 'Unsafe or oversized map')
    tree = ET.fromstring(data)
    require(tree.tag == f'{{{NS}}}{root}' and 0 < len(tree) <= 50000, 'Invalid root or count')
    for row in tree:
        require(row.tag == f'{{{NS}}}{item}' and len(row) == 1 and
                row[0].tag == f'{{{NS}}}loc' and not len(row[0]), 'Invalid entry')
        yield row[0].text


def collection(pairs):
    # Retain the original order and keep each set of 100 markets together.
    # Four complete adjective families (100 service groups) per file.
    require(len(pairs) == len(set(pairs)) == 500, 'Unexpected primary inventory')
    parts = {'sitemap-core.xml': CORE}
    seen = set()
    for i, pair in enumerate(pairs):
        require(re.fullmatch('[a-z0-9-]+', pair), pair)
        urls = list(locations((PUBLIC / 'sitemaps' / (pair + '.xml')).read_bytes()))
        require(len(urls) == 100, pair)
        for url in urls:
            require(re.fullmatch(re.escape(BASE + pair) + '-[a-z0-9-]+-ontario', url)
                    and url not in seen, 'Invalid or duplicate URL ' + url)
            seen.add(url)
        parts.setdefault(f'sitemap-commercial-{1+i//100:02d}.xml', []).extend(urls)
    require(len(seen) == 50000 and FLAG in seen, 'Missing canonical inventory')
    return parts


def reconcile(pairs):
    manifest = json.loads((STORE / 'manifest.json').read_bytes())
    extra = set(manifest['compatibilityOnly'])
    require(len(extra) == 30 and not extra.intersection(pairs)
            and set(manifest['pairs']) == set(pairs) | extra, 'Compatibility inventory')
    expected = set()
    for pair in pairs:
        data = gzip.decompress((STORE / (pair + '.json.gz')).read_bytes())
        require(hashlib.sha256(data).hexdigest() == manifest['fingerprints'][pair], pair)
        for row in json.loads(data):
            require(row['url'] == BASE + row['slug'] and row['indexable'] is True and
                    not row['legacy'] and row['url'] not in expected, row['slug'])
            expected.add(row['url'])
    redirects = {BASE + r['from'] for r in json.loads((ROOT/'src/legacy-redirects.json').read_bytes())}
    require(not expected.intersection(redirects), 'Redirect in canonical inventory')
    return expected


def publish(pairs, write, verify=True):
    started = time.perf_counter()
    parts = collection(pairs)
    commercial = [u for k, urls in parts.items() if k != 'sitemap-core.xml' for u in urls]
    if verify:
        require(set(commercial) == reconcile(pairs), 'Stored and advertised URLs differ')
    files = {LEGACY: xml([BASE + 'sitemap-' + k + '.xml' for k in pairs], True),
             **{name: xml(urls) for name, urls in parts.items()},
             PRIMARY: xml([BASE + name for name in parts], True)}
    for name, data in files.items():
        path = PUBLIC / name
        if write and (not path.exists() or path.read_bytes() != data):
            path.write_bytes(data)
        require(path.read_bytes() == data, 'Stale map ' + name)
        list(locations(data, name in (LEGACY, PRIMARY)))
    print(json.dumps(dict(commercial=len(commercial), core=len(CORE),
                          flagship=next(k for k, urls in parts.items() if FLAG in urls),
                          bytes={k: len(v) for k,v in files.items()},
                          seconds=round(time.perf_counter()-started,3))))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    old = PUBLIC / LEGACY
    rows = locations((old if old.exists() else PUBLIC / PRIMARY).read_bytes(), True)
    publish([url.removeprefix(BASE+'sitemap-').removesuffix('.xml') for url in rows], args.write)
