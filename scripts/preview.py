"""Show the actual compiled record, including copy, commercial context and metadata."""
import argparse
import gzip
import json
from commercial import Inventory, OUTPUT

parser = argparse.ArgumentParser()
parser.add_argument('slug', nargs='?', default='affordable-web-development-london-ontario')
parser.add_argument('--review', action='store_true')
args = parser.parse_args()
inv = Inventory()
for path in sorted(inv.reviewed) if args.review else [args.slug.strip('/')]:
    pair, mid = inv.split(path)
    with gzip.open(OUTPUT / (pair + '.json.gz')) as f:
        page = next(row for row in json.load(f) if row['slug'] == path)
    if page != inv.page(pair, mid):
        parser.error('Compiled content is stale. Run npm run content:generate')
    print(json.dumps(page, ensure_ascii=False, indent=2))
