"""Validate exact XML ownership against source relationships and packaged server records."""
import gzip
import hashlib
import json
from xml.etree import ElementTree as ET
from commercial import BASE, ROOT, OUTPUT, Inventory, encode

browser = ROOT / 'dist/brettaio/browser'
server = ROOT / 'dist/brettaio/server/commercial'
public = ROOT / 'public'
ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
files = set()


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def entries(path, expected, index=False):
    files.add(path)
    data = (browser / path).read_bytes()
    require(data == (public / path).read_bytes(), 'Stale build ' + path)
    require(len(data) < 52428800 and b'<!DOCTYPE' not in data, path)
    root = ET.fromstring(data.decode('utf8'))
    require(root.tag == ns + ('sitemapindex' if index else 'urlset'), path)
    actual = []
    for row in root:
        require(row.tag == ns + ('sitemap' if index else 'url') and len(row) == 1, path)
        loc = row[0]
        require(loc.tag == ns + 'loc' and not len(loc) and loc.text, path)
        actual.append(loc.text)
    wanted = {BASE + item for item in expected}
    require(len(actual) == len(wanted) and set(actual) == wanted,
            f'{path}: {len(actual)} rows, wrong or missing {sorted(set(actual) ^ wanted)[:5]}')
    return [item[len(BASE):] for item in actual]


inv = Inventory()
manifest = json.loads((server / 'manifest.json').read_bytes())
require(manifest == json.loads((OUTPUT / 'manifest.json').read_bytes()), 'Stale manifest')
pairs = set(inv.pairs) | set(inv.extra)
require(len(pairs) == len(manifest['pairs']) and pairs == set(manifest['pairs']), 'Pair mismatch')
require(manifest['markets'] == list(inv.markets), 'Market mismatch')
require(set(manifest['compatibilityOnly']) == set(inv.extra), 'Legacy mismatch')
require({p.name for p in server.iterdir()} == {'manifest.json'} | {p + '.json.gz' for p in pairs},
        'Stale or missing content files')
for pair in pairs:
    digest = hashlib.sha256(encode(inv.batch(pair))).hexdigest()
    require(digest == manifest['fingerprints'][pair], 'Stale commercial content ' + pair)
adjectives = {f'sitemaps/{a}.xml': a for a in inv.adjectives}
leaves = {}
seen = set()
for index in entries('sitemap.xml', adjectives, True):
    a = adjectives[index]
    children = {f'sitemaps/{a}-{k}.xml': k for k in inv.services}
    for leaf in entries(index, children, True):
        k = children[leaf]
        pair = a + '-' + k
        leaves[leaf] = pair
        data = gzip.decompress((server / (pair + '.json.gz')).read_bytes())
        require(hashlib.sha256(data).hexdigest() == manifest['fingerprints'][pair], pair)
        records = json.loads(data)
        slugs = set()
        for p in records:
            mid = p['marketId']
            slug = f'{pair}-{mid}-ontario'
            require(mid in inv.markets and p['city'] == inv.markets[mid]['city']
                    and p['adjectiveId'] == a and p['serviceId'] == k and p['keywordId'] == pair
                    and p['slug'] == slug and p['url'] == BASE + slug and p['indexable'] is True
                    and not p['legacy'] and slug not in seen, slug)
            seen.add(slug)
            slugs.add(slug)
        require(slugs == {f'{pair}-{mid}-ontario' for mid in inv.markets}, pair)
        entries(leaf, slugs)
aliases = {'sitemap-' + pair + '.xml': leaf for leaf, pair in leaves.items()}
entries('sitemap-google-legacy.xml', aliases, True)
require(len(aliases) == len(leaves) and all('/' not in a for a in aliases),
        'Google child maps must cover root URLs')
require(len(seen) == 50000 and len(leaves) == 500 and len(files) == 522, 'Wrong inventory')
primary = ['sitemap-core.xml', *[f'sitemap-commercial-{i:02d}.xml' for i in range(1, 6)]]
require(entries('sitemap-google.xml', primary, True) == primary, 'Primary index order')
entries(primary[0], ['', 'work/bretta-io'])
combined = set()
for i, filename in enumerate(primary[1:]):
    expected = [f'{pair}-{mid}-ontario' for pair in list(inv.pairs)[100*i:100*(i+1)]
                for mid in inv.markets]
    urls = entries(filename, expected)
    require(len(urls) == 10000 and combined.isdisjoint(urls), filename)
    if i == 0:
        require('affordable-web-development-london-ontario' in urls, 'Flagship missing')
    combined.update(urls)
require(combined == seen, 'Unexpected change in Google inventory')
for folder in (browser, public):
    maps = {p.relative_to(folder).as_posix() for p in (folder / 'sitemaps').rglob('*.xml')}
    maps.update(p.name for p in folder.glob('*.xml'))
    # The pilot is validated separately and stays outside both published indexes.
    pilot = 'sitemap-google-pilot.xml'
    require((ROOT / 'public' / pilot).is_file(), 'Missing standalone pilot')
    require((browser / pilot).read_bytes() == (public / pilot).read_bytes(), 'Stale pilot build')
    require(files <= maps and maps - files == {pilot}, 'Unexpected XML ' + str(maps - files))
    lines = (folder / 'robots.txt').read_text().splitlines()
    require([s for s in lines if s.lower().startswith('sitemap:')] ==
            ['Sitemap: ' + BASE + 'sitemap-google.xml'], 'robots.txt')
print(json.dumps(dict(files=sorted(files), googleAliases=aliases, rootReferences=len(adjectives), adjectiveIndexes=len(adjectives),
                      keywordsPerAdjective=len(inv.services), commercialSitemaps=len(leaves),
                      geographicUrlsPerMap=len(inv.markets), uniqueUrls=len(seen),
                      directGoogleReferences=len(primary), nestedGoogleReferences=0,
                      homepageMaps=1, catalogueUrls=0, duplicates=0, missingCombinations=0,
                      orphanedFiles=0, compatibilityOnlyPairs=sorted(inv.extra))))
