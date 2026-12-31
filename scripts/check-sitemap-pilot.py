"""Validate the unpublished pilot against the exact Phase 4C sitemap inventory."""
import csv
import xml.etree.ElementTree as ET
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
pilot = ROOT / 'public/sitemap-google-pilot.xml'
index = ET.parse(ROOT / 'public/sitemap-google-legacy.xml').getroot()
current = {row.find(f'{NS}loc').text for row in index.findall(f'{NS}sitemap')}
excluded = {
    'https://bretta.io/sitemap-affordable-' + name + '.xml' for name in [
        'dashboard-development', 'software-development', 'power-bi-development',
        'marketing-analytics', 'e-commerce-development', 'data-integration',
        'search-engine-optimisation', 'business-intelligence', 'landing-page-design',
        'email-marketing', 'digital-marketing', 'conversion-optimisation',
        'conversion-tracking', 'seo', 'lead-generation', 'workflow-automation',
    ]
} | {'https://bretta.io/sitemap-conversion-focused-conversion-optimisation.xml'}
assert len(excluded) == 17 and excluded <= current
eligible = {}
for loc in current - excluded:
    pair = loc.rsplit('/', 1)[-1].removeprefix('sitemap-').removesuffix('.xml')
    source = ET.parse(ROOT / 'public/sitemaps' / (pair + '.xml')).getroot()
    eligible[loc] = {entry.find(f'{NS}loc').text for entry in source.findall(f'{NS}url')}
root = ET.parse(pilot).getroot()
assert root.tag == NS + 'urlset'
urls = [n.find(f'{NS}loc').text for n in root.findall(f'{NS}url')]
assert len(urls) == len(set(urls)) == 10_000
assert pilot.stat().st_size < 50 * 1024 * 1024
assert all(u.startswith('https://bretta.io/') and u.endswith('-ontario') for u in urls)
with (ROOT / 'scripts/sitemap-google-pilot.csv').open(newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 10_000
assert [r['url'] for r in rows] == urls
origin = {r['url']: r['originating_sitemap'] for r in rows}
assert set(origin) == set(urls)
groups = set(origin.values())
assert len(groups) == 100
for group in groups:
    loc = 'https://bretta.io/' + group
    assert loc in eligible and set(u for u in urls if origin[u] == group) == eligible[loc]
assert not groups & {x.rsplit('/',1)[-1] for x in excluded}
assert not pilot.name in (ROOT / 'public/robots.txt').read_text()
assert pilot.name not in (ROOT / 'public/sitemap-google.xml').read_text()
print('PASS 10,000 unique canonical URLs, 100 complete geographic groups, '
      '17 exclusions, manifest mapping, XML size, no index or robots advertisement')
