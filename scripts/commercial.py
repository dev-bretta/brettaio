"""Editorial compiler. One service case, one buyer motivation, one market lens."""
import gzip
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'scripts/content'
OUTPUT = ROOT / '.generated/commercial'
BASE = 'https://bretta.io/'


def load(key):
    return json.loads((CONTENT / (key + '.json')).read_text(encoding='utf8'))


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def slug(text):
    return re.sub('[^a-z0-9]+', '-', text.lower()).strip('-')


def indexed(rows):
    result = {row['id']: row for row in rows}
    if len(result) != len(rows) or any(not k or slug(k) != k for k in result):
        raise ValueError('Duplicate or invalid identifier')
    return result


def choose(key, choices):
    # Rendezvous selection keeps existing assignments stable when one option is added.
    return max(choices, key=lambda label: hashlib.sha256((key + ':' + label).encode()).digest())


def format_line(value, context, key):
    if isinstance(value, list):
        # Alternative headings or whole paragraphs. Arrays inside a variant are sentences.
        options = {str(i): item for i, item in enumerate(value)}
        value = options[choose(key, options)]
        if isinstance(value, list):
            value = ' '.join(value)
    return value.format_map(context)


class Inventory:
    def __init__(self):
        self.adjectives = indexed(load('adjectives'))
        self.services = indexed(load('keywords'))
        markets = json.loads((ROOT / 'scripts/markets.json').read_text())
        self.markets = indexed([dict(m, id=slug(m['city'])) for m in markets])
        offers = json.loads((ROOT / 'scripts/service-content.json').read_text())
        self.local = {slug(o['adjective'] + ' ' + o['service']): o['local'] for o in offers}
        self.plans = {}
        self.matrix = load('compatibility')
        self.rules = load('narratives')
        self.overrides = load('overrides')
        self.policy = load('publication')
        self.legacy = load('legacy')
        self.baseline = load('baseline')
        if self.policy['mode'] not in ('reviewed', 'intended'):
            raise ValueError('Unknown publication mode')
        if (len(self.adjectives), len(self.services)) != (20, 25):
            raise ValueError('Expected 20 modifiers and 25 services')
        if Counter(m['region'] for m in self.markets.values()) != {
                'Southwestern Ontario': 50, 'Rest of Ontario': 50}:
            raise ValueError('Check Ontario distribution')
        if set(self.matrix) != set(self.adjectives) or any(
                set(row) != set(self.services) for row in self.matrix.values()):
            raise ValueError('Incomplete compatibility matrix')
        self.pairs = {}
        for aid, row in self.matrix.items():
            for sid, label in row.items():
                key = aid + '-' + sid
                if not label or key in self.pairs:
                    raise ValueError('Invalid or duplicate pairing ' + key)
                self.pairs[key] = (aid, sid, label)
        self.angles = {k: indexed(a['angles']) for k, a in self.adjectives.items()}
        self.stories = {k: indexed(s['stories']) for k, s in self.services.items()}
        for adj in self.adjectives.values():
            if not adj['principles'] or set(adj['principles']) - self.rules['principles'].keys():
                raise ValueError(adj['id'])
        self.extra = {key: row for key, row in self.legacy.items() if key not in self.pairs}
        self.reviewed = set(self.policy['reviewed'])
        self.held = set(self.policy['held'])
        self.prerender = set(self.policy['prerender'])
        for path in self.reviewed | self.held | self.prerender | self.overrides.keys():
            self.split(path)

    def split(self, path):
        for mid in sorted(self.markets, key=len, reverse=True):
            suffix = '-' + mid + '-ontario'
            if path.endswith(suffix):
                pair = path[:-len(suffix)]
                if pair in self.pairs or pair in self.extra:
                    return pair, mid
        raise ValueError('Unknown route ' + path)

    def rank(self, key, market):
        if key not in self.plans:
            order = sorted(self.markets, key=lambda m: hashlib.sha256(
                (key + ':' + m).encode()).digest())
            self.plans[key] = {m: rank for rank, m in enumerate(order)}
        return self.plans[key][market['id']]

    def compose(self, path, aid, sid, market):
        service = self.services[sid]
        group = service['group']
        compatible = [a for a in self.angles[aid].values()
                      if 'groups' not in a or group in a['groups']]
        # Deal complete, compatible editorial plans without replacement across markets.
        # Rotate each dimension before reusing a case, objection and family together.
        rank = self.rank(aid + '-' + sid, market)
        rank, case = divmod(rank, len(service['stories']))
        story = service['stories'][case]
        rank, reason = divmod(rank, len(compatible))
        angle = compatible[reason]
        lane, direction = divmod(rank, len(self.rules['families']))
        family = list(self.rules['families'])[direction]
        # Keep a problem and its consequences together, and never mix a test
        # heading with the evidence from a different test. Adjacent lanes
        # for a repeated case/angle get different opening and test plans.
        for field in ('openings', 'tests'):
            options = story[field]
            offset = int(choose(aid + ':' + sid + ':' + story['id']
                                + ':' + angle['id'] + ':' + family + ':' + field,
                                [str(i) for i in range(len(options))]))
            step = lane if field == 'openings' else lane // len(story['openings'])
            story = {**story, **options[(offset + step) % len(options)]}
        context = dict(city=market['city'], municipality=market['city'],
                       a=market['areaA'], b=market['areaB'], subject=story['subject'])
        scenarios = [story['scenario'], service['scenario'], *self.rules['local'][group]]
        local = format_line(scenarios[lane], context, path)
        principle = choose(path, self.adjectives[aid]['principles'])

        def phrase(token):
            if token == 'principle':
                return format_line(self.rules['evidence'][principle], context, path + token)
            if token == 'local':
                return local
            source, field = token.split('.')
            value = {'s': story, 'a': angle}[source][field]
            return format_line(value, context, path + token)
        frames = [[phrase(token) for token in pattern] for pattern in self.rules['families'][family]]
        prompt = 'a.question' if family in {'decision', 'risk', 'market'} else 's.question'
        return dict(id=family, motivation=angle['id'], case=story['id'], frames=frames,
                    brief=phrase(prompt), solution=phrase('s.solution'), scenario=local,
                    principle=principle if 'principle' in self.rules['families'][family][3] else '')

    def page(self, pair, mid):
        m = self.markets[mid]
        city = m['city']
        path = f'{pair}-{mid}-ontario'
        legacy = pair in self.extra
        if legacy:
            o = self.extra[pair]
            sid, adj = o['service'], o['adjective']
            aid, label = slug(adj), adj + ' ' + self.services[sid]['name']
        else:
            aid, sid, label = self.pairs[pair]
            adj = self.adjectives[aid]['name']
        service = self.services[sid]
        if legacy:
            local = self.local[pair].format(a=m['areaA'], b=m['areaB'])
        if path in self.overrides:
            story = self.overrides[path]
        elif legacy:
            rules = self.rules['legacy']
            rank, concern = divmod(self.rank(pair, m), len(rules['questions']))
            lane, test = divmod(rank, len(rules['evidence']))
            question, objection = rules['questions'][concern]
            subject = 'your ' + label.lower().replace('crm', 'CRM').replace('seo', 'SEO').replace('api ', 'API ').replace('ux ', 'UX ').replace('power bi', 'Power BI').replace('ga4', 'GA4').replace('b2b', 'B2B')
            context = rules['context'][lane].format(city=city)
            story = dict(id='legacy', motivation=aid, case=pair, scenario=local,
                         brief=question.format(subject=subject), solution=o['explanation'],
                         frames=[[o['hook'], o['recognition']],
                                 [o['tension'], objection.format(subject=subject), context],
                                 [o['decision'], o['explanation'], local],
                                 [o['check'], o['verification'], rules['evidence'][test]],
                                 [o['closing'], o['question']]])
        else:
            story = self.compose(path, aid, sid, m)
        loc = city + ', Ontario'
        name = label + ' in ' + loc
        frames = []
        for i, (title, *body) in enumerate(story['frames']):
            frames.append(dict(eyebrow=self.rules['eyebrows'][i].format(label=label, location=loc),
                               titleLines=[title], bodyLines=body))
        if len(frames) != 5 or any(not f['bodyLines'] or not all(f['bodyLines'] + f['titleLines']) for f in frames):
            raise ValueError(path)
        meta = self.rules['metadata']
        description = story.get('description') or meta['description'].format(
            keyword=label, city=city, hook=frames[0]['titleLines'][0], solution=story['solution'])
        reviewed = path in self.reviewed
        index = path not in self.held and (reviewed or self.policy['mode'] == 'intended')
        record = dict(slug=path, url=BASE + path, name=name, keyword=label, adjective=adj,
                      adjectiveId=aid, keywordId=pair, service=service['name'], serviceId=sid,
                      city=city, marketId=mid, province='Ontario', region=m['region'], location=loc,
                      title=meta['title'].format(keyword=label, city=city), description=description,
                      narrativeId=story['id'] + '/' + story.get('case', pair),
                      motivation=story['motivation'], frames=frames, brief=story['brief'],
                      submit=self.rules['submissions'].get(story['id'], self.rules['submit']),
                      principle=story.get('principle', ''),
                      stages=self.rules['stages'], localScenario=story.get('scenario', ''),
                      indexable=index, reviewed=reviewed, legacy=legacy)
        record['narrativeVersion'] = hashlib.sha256(encode(story)).hexdigest()[:16]
        return record

    def batch(self, pair):
        return [self.page(pair, mid) for mid in self.markets]


def compiled(directory=OUTPUT):
    for key in json.loads((directory / 'manifest.json').read_bytes())['pairs']:
        with gzip.open(directory / (key + '.json.gz')) as file:
            yield from json.load(file)
