"""Compile the reviewed service/market matrix before ng build or ng serve."""
import json
import re
from pathlib import Path
from collections import Counter
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
DATA = PUBLIC / 'service-data'
MAPS = PUBLIC / 'sitemaps'
BASE = 'https://bretta.io/'


def load(name):
    return (ROOT / 'scripts' / (name+'.json')).read_text(encoding='utf-8')


def slug(text):
    return re.sub('[^a-z0-9]+', '-', text.lower()).strip('-')


def link(name, path):
    return dict(name=name, path='/'+path)


def family(service):
    return link(service, 'services-'+slug(service)+'-ontario')


def town(city):
    return link(city, 'locations-'+slug(city)+'-ontario')


def keyword(o):
    return o['adjective']+' '+o['service']


def landing(o, city):
    return link(keyword(o), slug(keyword(o)+' '+city+' Ontario'))


def frame(label, title, body):
    return dict(eyebrow=label, titleLines=[title] if isinstance(title, str) else title, bodyLines=[body])


def record(ref, name, description, parents, indexable=False, **fields):
    return dict(slug=ref['path'][1:], url=BASE+ref['path'][1:], name=name,
                title=name+' | Bretta', description=description, indexable=indexable,
                crumbs=[link('Home', ''), *parents, link(name, ref['path'][1:])], **fields)


def compile_page(o, m):
    city = m['city']
    loc = city+', Ontario'
    service = o['service']
    adj = o['adjective']
    term = keyword(o)
    name = term+' in '+loc
    label = term+' · '+city
    delivery = 'I’m based in London, Ontario.' if city == 'London' else 'I work remotely from London, Ontario.'
    frames = [
        frame(loc, [adj, service], o['summary']),
        frame(label, o['decision'], o['explanation']),
        frame(term, 'Planning for '+city, o['local'].format(a=m['areaA'], b=m['areaB'])),
        frame(label, o['check'], o['verification']),
        frame(label, o['question'], delivery+' Send Brett a short brief for a scope and cost discussion.')]
    # Only use known market relationships, including the reverse direction.
    adjacent = [*m.get('nearby', []), m['areaA'], m['areaB'], *[n['city'] for n in markets if city in (n['areaA'], n['areaB'])]]
    nearby = [dict(landing(o, c), name=c) for c in dict.fromkeys(adjacent) if c in cities][:3]
    return record(landing(o, city), name, name+'. '+o['summary'], [services, family(service)],
                  kind='landing', city=city, province='Ontario', location=loc, region=m['region'],
                  keyword=term, service=service, adjective=adj, brief=o['question'], frames=frames,
                  pricing=o['pricing'], objection=o['objection'], answer=o['answer'], market=town(city),
                  related=[landing(other, city) for other in offers if other['service']==service and other != o],
                  nearby=nearby)


def directory(ref, name, description, parents, groups, **fields):
    return record(ref, name, description, parents, indexable='city' not in fields,
                  kind='directory', groups=groups, **fields)


def directories():
    yield directory(services, 'Compare services in Ontario',
                    'Choose a website, marketing, software or reporting project by the problem you need to solve. Compare scope, cost drivers and ways to measure the work.',
                    [], [dict(title=k, body=v['intro'], links=[family(k)]) for k, v in context.items()])
    yield directory(locations, 'Ontario service areas',
                    'Find project briefs for Ontario businesses by community. Brett Connell works from London and offers remote delivery across Ontario.',
                    [], [dict(title=r, links=[town(c) for c in sorted(cities) if cities[c]['region']==r])
                         for r in regions])
    for service, info in context.items():
        options = [dict(title=keyword(o), body=o['summary'], method=o['explanation'],
                        pricing=o['pricing'], check=o['verification'], objection=o['objection'],
                        answer=o['answer'], links=[], prefix=slug(keyword(o))) for o in offers if o['service']==service]
        options.append(dict(title='Related services', links=[family(k) for k in info['related']]))
        yield directory(family(service), service+' in Ontario', info['intro'], [services], options,
                        service=service, markets=[dict(name=c, slug=slug(c)) for c in sorted(cities)])
    for city, m in cities.items():
        yield directory(town(city), 'Services for '+city+', Ontario',
                        f'Compare project briefs for {city}. Check whether coverage, fees or routing differ for {m["areaA"]} and {m["areaB"]} before you request an estimate.',
                        [locations], [dict(title=k, body=v['coverage'].format(city=city, a=m['areaA'], b=m['areaB']),
                                           links=[landing(o, city) for o in offers if o['service']==k])
                                      for k, v in context.items()], city=city)


def xml(path, urls, index=False):
    root, item = ('sitemapindex','sitemap') if index else ('urlset','url')
    rows = ['<?xml version="1.0" encoding="UTF-8"?>',
            f'<{root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    rows.extend(f'  <{item}><loc>{escape(u)}</loc></{item}>' for u in urls)
    path.write_text('\n'.join([*rows,f'</{root}>','']), encoding='utf-8')


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


offers, markets, context = [json.loads(load(k)) for k in ('service-content', 'markets', 'market-context')]
cities = {m['city']: m for m in markets}
regions = Counter(m['region'] for m in markets)
services, locations = link('Services', 'services'), link('Locations', 'locations')
if regions != Counter({'Southwestern Ontario':50, 'Rest of Ontario':50}) or len(cities)!=100:
    raise ValueError('Expected two groups of 50 markets')
if len(offers)!=50 or len(context)!=20 or set(context)!={o['service'] for o in offers}:
    raise ValueError('Review the 50 offers and 20 service families')
for field in set(offers[0]) - {'service','adjective'}:
    if len({o[field] for o in offers})!=50:
        raise ValueError('Repeated copy in '+field)
pages = [compile_page(o, m) for o in offers for m in markets]
hubs = list(directories())
records = pages+hubs
slugs = [p['slug'] for p in records]
if len(set(slugs))!=5122:
    raise ValueError('Duplicate route')
for p in pages:
    for f in p['frames']:
        if len(f['bodyLines'][0])>210 or not all(f['titleLines']) or re.search(r'\b(concrete|driveway)\b|[{}<>]',str(f['bodyLines']),re.I):
            raise ValueError((p['slug'], f))
for directory_path in (MAPS, DATA, ROOT/'.generated'):
    directory_path.mkdir(exist_ok=True)
dump(ROOT/'.generated/service-pages.json', pages)
dump(ROOT/'.generated/directories.json', hubs)
dump(ROOT/'src/app/site/service-slugs.json', slugs)
# Bound each client navigation to one small group. Direct loads hydrate from HTML.
buckets = {}
for page in records:
    key = str(sum(map(ord,page['slug']))%257)
    buckets.setdefault(key,{})[page['slug']] = page
for key, group in buckets.items():
    dump(DATA/(key+'.json'), group)
xml(MAPS/'main.xml', [BASE]+[p['url'] for p in hubs if p['indexable'] and not p.get('service')])
maps = ['sitemaps/main.xml']
for key in context:
    path = 'sitemaps/'+slug(key)+'.xml'
    xml(PUBLIC/path, [p['url'] for p in records if p['indexable'] and p.get('service')==key])
    maps.append(path)
xml(PUBLIC/'sitemap.xml', [BASE+path for path in maps], True)
print('Compiled', len(pages), 'service pages,', len(hubs), 'directories and', len(maps), 'sitemaps')
