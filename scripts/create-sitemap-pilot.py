"""Build a deterministic 10,000-URL Search Console pilot from existing sitemaps."""
from pathlib import Path
import csv
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://bretta.io/'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
INDEX = ROOT / 'public/sitemap-google-legacy.xml'
XML = ROOT / 'public/sitemap-google-pilot.xml'
CSV = ROOT / 'scripts/sitemap-google-pilot.csv'
AFFECTED = {
    'sitemap-affordable-' + name + '.xml' for name in [
        'dashboard-development', 'software-development', 'power-bi-development',
        'marketing-analytics', 'e-commerce-development', 'data-integration',
        'search-engine-optimisation', 'business-intelligence', 'landing-page-design',
        'email-marketing', 'digital-marketing', 'conversion-optimisation',
        'conversion-tracking', 'seo', 'lead-generation', 'workflow-automation',
    ]
} | {'sitemap-conversion-focused-conversion-optimisation.xml'}
assert len(AFFECTED) == 17

index_root = ET.parse(INDEX).getroot()
groups = []
for row in index_root.findall(f'{NS}sitemap'):
    loc = row.find(f'{NS}loc').text
    name = loc.rsplit('/', 1)[-1]
    assert loc.startswith(BASE + 'sitemap-')
    if name in AFFECTED:
        continue
    pair = name.removeprefix('sitemap-').removesuffix('.xml')
    source = ROOT / 'public/sitemaps' / (pair + '.xml')
    child = ET.parse(source).getroot()
    urls = [entry.find(f'{NS}loc').text for entry in child.findall(f'{NS}url')]
    assert len(urls) == len(set(urls)) == 100, name
    assert all(url.startswith(BASE) and url.endswith('-ontario') for url in urls), name
    groups.append((name, urls))

# Select 100 of the 483 eligible groups by evenly spaced positions. Every
# selected group contributes all 100 Ontario markets, balancing service count
# and preserving full geographic coverage for every represented group.
assert len(groups) == 483
chosen = [groups[(i * len(groups)) // 100] for i in range(100)]
assert len({name for name, _ in chosen}) == 100
records = [(url, name) for name, urls in chosen for url in urls]
urls = [url for url, _ in records]
assert len(urls) == len(set(urls)) == 10_000

root = ET.Element(f'{NS}urlset')
for url in urls:
    node = ET.SubElement(root, f'{NS}url')
    ET.SubElement(node, f'{NS}loc').text = url
ET.register_namespace('', NS[1:-1])
ET.indent(root, space='  ')
XML.write_bytes(ET.tostring(root, encoding='utf-8', xml_declaration=True) + b'\n')

with CSV.open('w', encoding='utf-8', newline='') as handle:
    writer = csv.writer(handle, lineterminator='\n')
    writer.writerow(['url', 'originating_sitemap'])
    writer.writerows(records)

print(f'PASS: {len(urls):,} unique URLs from {len(chosen)} eligible groups; '
      f'{len(AFFECTED)} excluded groups; {XML.stat().st_size:,} XML bytes')
