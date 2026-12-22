"""Offline editorial diagnostics. Exact counts and a bounded similarity screen."""
from array import array
from collections import Counter, defaultdict, deque
from functools import lru_cache
from hashlib import blake2b
from heapq import nsmallest
import json
import re
from zlib import crc32

from commercial import ROOT, Inventory, compiled

OUT = ROOT / '.generated/content-audit.json'
FORBIDDEN = re.compile(
    r"\b(i['’]m brett|send brett|contact brett|check the first invoice|planning for london)\b"
    r"|\bguaranteed? (?:rankings?|returns?|leads?|first place)\b|[{}]|\[object Object\]", re.I)


def terms(names):
    choices = sorted({word.casefold() for word in names if word}, key=lambda x: (-len(x), x))
    return re.compile(r'(?<!\w)(?:' + '|'.join(map(re.escape, choices)) + r')(?!\w)')


def normalizer(inv):
    places = {'Ontario', 'Southwestern Ontario', 'Canada'}
    for market in json.loads((ROOT / 'scripts/markets.json').read_text()):
        places.update(market[key] for key in ('city', 'areaA', 'areaB'))
    geography = terms(places)
    labels = {row['name'] for row in inv.services.values()}
    labels.update(a['name'] for a in inv.adjectives.values())
    labels.update(label for _, _, label in inv.pairs.values())
    labels.update(row['adjective'] for row in inv.extra.values())
    keywords = terms(labels)

    @lru_cache(maxsize=20000)
    def normalize(text):
        def clean(value):
            return ' '.join(re.findall(r'\w+', value))
        raw = text.casefold()
        geo = geography.sub(' place ', raw)
        return clean(raw), clean(geo), clean(keywords.sub(' term ', geo))
    return normalize


def fingerprint(text):
    return blake2b(text.encode(), digest_size=16).digest()


class Similarity:
    """Bottom-k sketch buckets, bounded history, then compare all shingles of candidates."""
    def __init__(self):
        self.buckets = defaultdict(lambda: deque(maxlen=3))
        self.docs = []
        self.scores = Counter()
        self.pairs = self.compared = 0
        self.examples = []
        self.affected = set()

    def add(self, slug, text):
        words = text.encode().split()
        shingles = {crc32(b' '.join(group)) for group in zip(words, words[1:], words[2:], words[3:])}
        candidates = set()
        for key in nsmallest(8, shingles):
            candidates.update(self.buckets[key])
            self.buckets[key].append(len(self.docs))
        best = 0
        for i in sorted(candidates):
            other, prior = self.docs[i]
            match = len(shingles.intersection(prior))
            score = match / (len(shingles) + len(prior) - match)
            self.compared += 1
            best = max(best, score)
            if score >= .8:
                self.pairs += 1
                self.affected.update((slug, other))
                if len(self.examples) < 20:
                    self.examples.append([other, slug, round(score, 4)])
        self.scores[int(best * 10)] += 1
        self.docs.append((slug, array('I', shingles)))

    def report(self):
        return dict(method='Unique normalized texts only. Jaccard of hashed four-word shingles. '
                    'Candidates share a bottom-eight hash with one of its three most recent '
                    'documents. Estimated lower bound, not exhaustive. First exemplar per text.',
                    candidatePairs=self.compared, pairsAtLeast80Percent=self.pairs,
                    affectedDistinctTexts=len(self.affected), examples=self.examples,
                    bestPriorSimilarityByDecile=dict(sorted(self.scores.items())))


class Audit:
    def __init__(self):
        self.pages = self.indexable = self.reviewed = 0
        self.errors = Counter()
        self.examples = defaultdict(list)
        self.histograms = defaultdict(Counter)
        self.narratives = [set(), set(), {}]
        self.duplicates = []
        self.dimensions = defaultdict(lambda: defaultdict(set))
        self.similarity = Similarity()

    def check(self, ok, slug, reason):
        if not ok:
            self.errors[reason] += 1
            if len(self.examples[reason]) < 20:
                self.examples[reason].append(slug)

    def add(self, page, inv, normalize):
        slug = page['slug']
        self.pages += 1
        self.indexable += int(page['indexable'])
        self.reviewed += int(page['reviewed'])
        aid, sid, mid = (page[key] for key in ('adjectiveId', 'serviceId', 'marketId'))
        family, _, case = page['narrativeId'].partition('/')
        motivation = page['motivation']
        self.histograms['families'][family] += 1
        self.histograms['motivations'][motivation] += 1
        self.histograms['cases'][sid + '/' + case] += 1
        if not page['legacy']:
            self.check(inv.pairs.get(page['keywordId']) == (aid, sid, page['keyword']),
                       slug, 'incompatible label')
            if slug not in inv.overrides:
                angle = inv.angles[aid].get(motivation)
                self.check(angle and ('groups' not in angle or inv.services[sid]['group'] in angle['groups']),
                           slug, 'incompatible commercial argument')
                self.check(case in inv.stories[sid], slug, 'incompatible service case')
                self.check(family in inv.rules['families'], slug, 'unknown narrative family')
        frames = page['frames']
        if len(frames) != 5:
            self.check(False, slug, 'frame count')
            return
        copy = [frame['titleLines'] + frame['bodyLines'] for frame in frames]
        self.check(all(f['titleLines'] and f['bodyLines'] and all(t.strip() for t in lines)
                       for f, lines in zip(frames, copy)), slug, 'empty frame')
        all_copy = [page[key] for key in ('title', 'description', 'brief', 'submit')]
        all_copy.extend(f['eyebrow'] for f in frames)
        all_copy.extend(t for lines in copy for t in lines)
        self.check(not FORBIDDEN.search(' '.join(all_copy)), slug, 'prohibited phrase or token')
        self.check(page['brief'].strip().endswith('?'), slug, 'enquiry lacks question')
        self.histograms['hooks'][normalize(' '.join(frames[0]['titleLines']))[2]] += 1
        self.histograms['questions'][normalize(page['brief'])[2]] += 1
        for frame in frames:
            for para in frame['bodyLines']:
                self.histograms['paragraphs'][normalize(para)[2]] += 1
        texts = [[normalize(t) for t in lines] for lines in copy]
        argument = ' '.join(t[2] for frame in texts[1:4] for t in frame)
        self.histograms['arguments'][fingerprint(argument)] += 1
        raw, geo, normalized = [' '.join(t[i] for frame in texts for t in frame) for i in range(3)]
        self.narratives[0].add(fingerprint(raw))
        self.narratives[1].add(fingerprint(geo))
        key = fingerprint(normalized)
        known = self.narratives[2]
        if key in known:
            if len(self.duplicates) < 20:
                self.duplicates.append([known[key], slug])
        else:
            known[key] = slug
            self.similarity.add(slug, normalized)
        self.dimensions['locationsPerPair'][page['keywordId']].add(key)
        self.dimensions['adjectivesPerServiceLocation'][(sid, mid)].add(key)
        self.dimensions['servicesPerAdjectiveLocation'][(aid, mid)].add(key)

    def report(self):
        diversity = {}
        for name, groups in self.dimensions.items():
            sizes = [len(group) for group in groups.values()]
            if sizes:
                diversity[name] = dict(groups=len(sizes), minimum=min(sizes), maximum=max(sizes),
                                       mean=round(sum(sizes) / len(sizes), 3),
                                       histogram=dict(sorted(Counter(sizes).items())))
        stats = {}
        for name, counts in self.histograms.items():
            stats[name] = dict(unique=len(counts), occurrences=sum(counts.values()),
                               repeatedOccurrences=sum(counts.values()) - len(counts),
                               repeatedValues=sum(v > 1 for v in counts.values()))
            if name != 'arguments':
                stats[name]['mostFrequent'] = counts.most_common(15)
        return dict(pages=self.pages, indexable=self.indexable, flaggedReviewedInSource=self.reviewed,
                    uniqueNarratives=dict(zip(('literal', 'withoutGeography', 'withoutGeographyOrTerms'),
                                               map(len, self.narratives))),
                    duplicateExamples=self.duplicates, normalizedDifferentiation=diversity,
                    frequencies=stats, similarity=self.similarity.report(),
                    failures=self.errors, failureExamples=self.examples)


def main():
    inv = Inventory()
    normalize = normalizer(inv)
    groups = {'matrix': Audit(), 'legacyOnly': Audit()}
    for page in compiled():
        groups['legacyOnly' if page['legacy'] else 'matrix'].add(page, inv, normalize)
    reports = {k: v.report() for k, v in groups.items()}
    reports['method'] = ('Automated screen only. Five headings and their paragraphs, excluding eyebrows, '
                         'case folded and punctuation stripped. Places include cities and area names. '
                         'Terms include service labels, modifiers and matrix labels. Frequencies and '
                         'differentiation use both masks. Arguments are frames 2–4. Compatibility checks '
                         'matrix, case, motivation group and family, not human semantic review.')
    for key, pairs in [('matrix', inv.pairs), ('legacyOnly', inv.extra)]:
        report = reports[key]
        if report['pages'] != len(pairs) * len(inv.markets):
            report['failures']['inventory size'] = 1
        print(key, report['pages'], report['uniqueNarratives'], report['failures'])
    OUT.write_text(json.dumps(reports, ensure_ascii=False, indent=2) + '\n')
    print(OUT)
    if any(report.errors for report in groups.values()):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
