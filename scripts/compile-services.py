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
    return json.loads((ROOT / 'scripts' / (name+'.json')).read_text(encoding='utf-8'))

def slug(text):
    return re.sub('[^a-z0-9]+','-',text.lower()).strip('-')

def frame(label, lines, body):
    return dict(eyebrow=label,titleLines=lines,bodyLines=[body])

def compile_page(o,m):
    city=m['city']
    loc=city+', Ontario'
    service=o['service']
    adj=o['adjective']
    keyword=adj+' '+service
    name=keyword+' in '+loc
    path=slug(keyword+' '+loc)
    area=context[service].format(city=city,a=m['areaA'],b=m['areaB'])
    if city=='London':
        delivery='I’m based in London, Ontario.'
    else:
        delivery=f'I work remotely with {city} businesses from London, Ontario.'
    frames=[
        frame(loc,[adj,service],o['summary']),
        frame(keyword,o['decision'],o['explanation']),
        frame(loc, ['How I’d scope', 'your first build'] if keyword=='Affordable Web Development' else ['What changes', 'by location?'],area),
        frame('How to check the work',[o['check']],o['verification']),
        frame(keyword,['Talk to Brett','about your project'],delivery+' '+o['question'])]
    return dict(slug=path,url=BASE+path,city=city,province='Ontario',location=loc,
                region=m['region'],keyword=keyword,service=service,adjective=adj,
                name=name,title=name+' | Bretta',description=name+'. '+o['summary'],
                brief=o['question'],frames=frames)

def xml(path,urls,index=False):
    root,item=('sitemapindex','sitemap') if index else ('urlset','url')
    rows=['<?xml version="1.0" encoding="UTF-8"?>',
          f'<{root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    rows.extend(f'  <{item}><loc>{escape(u)}</loc></{item}>' for u in urls)
    path.write_text('\n'.join([*rows,f'</{root}>','']),encoding='utf-8')

offers=load('service-content')
markets=load('markets')
context=load('market-context')
if Counter(m['region'] for m in markets)!=Counter({'Southwestern Ontario':50,'Rest of Ontario':50}):
    raise ValueError('Expected two groups of 50 markets')
if len(offers)!=50 or len(context)!=20 or set(context)!={o['service'] for o in offers}:
    raise ValueError('Review the 50 offers and 20 service families')
pages=[compile_page(o,m) for o in offers for m in markets]
slugs=[p['slug'] for p in pages]
if len(set(slugs))!=5000 or len({o['question'] for o in offers})!=50:
    raise ValueError('Duplicate slug or repeated offer question')
for p in pages:
    for f in p['frames']:
        if len(f['bodyLines'][0])>210 or not all(f['titleLines']) or re.search(r'\b(concrete|driveway)\b|[{}<>]',str(f['bodyLines']),re.I):
            raise ValueError((p['slug'],f))
for directory in (MAPS,DATA,ROOT/'.generated'):
    directory.mkdir(exist_ok=True)
def dump(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
dump(ROOT/'.generated/service-pages.json',pages)
dump(ROOT/'src/app/site/service-slugs.json',slugs)
# Bound each client navigation to one small group. Direct loads hydrate from HTML.
buckets={}
for page in pages:
    key=str(sum(map(ord,page['slug']))%257)
    buckets.setdefault(key,{})[page['slug']]=page
for key,group in buckets.items():
    dump(DATA/(key+'.json'),group)
xml(MAPS/'main.xml',[BASE])
maps=['sitemaps/main.xml']
for key in context:
    path='sitemaps/'+slug(key)+'.xml'
    xml(PUBLIC/path,[p['url'] for p in pages if p['service']==key])
    maps.append(path)
xml(PUBLIC/'sitemap.xml',[BASE+path for path in maps],True)
print('Compiled',len(pages),'service pages and',len(maps),'sitemap files')
