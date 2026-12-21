// Run after npm run build. Inspect the rendered DOM, never the hydration payload.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'parse5';
import { JSDOM } from 'jsdom';

const read = (path) => readFileSync(path, 'utf8');
const base = 'https://bretta.io/';
const output = 'dist/brettaio/browser/';
const pages = JSON.parse(read('.generated/service-pages.json'));
const hubs = JSON.parse(read('.generated/directories.json'));
const all = [...hubs, ...pages];
const paths = new Set(['/', ...all.map((p) => '/' + p.slug)]);
const unique = (items, key) => new Set(items.map((p) => p[key])).size;
assert.equal(paths.size, 5123);
assert.equal(pages.length, 5000);
assert.equal(unique(pages, 'service'), 20);
assert.equal(unique(pages, 'keyword'), 50);
assert.equal(unique(pages, 'city'), 100);
assert.equal(pages.filter((p) => p.region === 'Southwestern Ontario').length, 2500);
for (const key of ['title', 'description', 'url']) assert.equal(unique(all, key), all.length, key);
assert.equal(unique(pages, 'pricing'), 50);
assert.equal(unique(pages, 'brief'), 50);
assert.equal(new Set(pages.map((p) => JSON.stringify(p.frames))).size, 5000);
assert.equal(new Set(pages.map((p) => p.frames[2].bodyLines[0])).size, 5000);

// Compare substantive offer copy without labels, locations or URL strings.
const intents = new Map();
for (const p of pages) {
  const core = [0, 1, 3].map(i => p.frames[i].bodyLines.join(' ')).join(' ').toLowerCase();
  const group = intents.get(core) ?? [];
  group.push(p);
  intents.set(core, group);
}
assert.equal(intents.size, 50, 'Different offers must have distinct core narratives');
for (const group of intents.values()) {
  assert.equal(unique(group, 'city'), 100);
  assert.equal(unique(group, 'keyword'), 1);
  assert(group.every(p => !p.indexable), 'Review shared market content before indexing');
}
assert.match(read(output+'thank-you/index.html'), /name="robots" content="noindex/);

function locations(path, root) {
  const { window } = new JSDOM(read(output + path), { contentType: 'text/xml' });
  const doc = window.document;
  assert.equal(doc.documentElement.localName, root);
  assert.equal(doc.documentElement.namespaceURI, 'http://www.sitemaps.org/schemas/sitemap/0.9');
  const urls = Array.from(doc.querySelectorAll('loc'), (n) => n.textContent);
  window.close();
  assert.ok(urls.length && urls.every((u) => u.startsWith(base)), path);
  assert.equal(new Set(urls).size, urls.length, path);
  return urls;
}
const maps = locations('sitemap.xml', 'sitemapindex');
assert.equal(maps.length, 21);
const listed = maps.flatMap((url) => locations(url.slice(base.length), 'urlset'));
assert.equal(listed.length, 23);
assert.deepEqual(
  new Set(listed),
  new Set([base, ...all.filter((p) => p.indexable).map((p) => p.url)]),
);
assert.match(read(output + 'robots.txt'), /Sitemap: https:\/\/bretta\.io\/sitemap.xml/);

function elements(html) {
  const tags = new Map();
  function walk(node) {
    if (node.nodeName === '#text') return node.value;
    if (node.tagName === 'style') return '';
    const text = (node.childNodes ?? []).map(walk).join('').replace(/\s+/g, ' ');
    if (node.tagName) {
      if (!tags.has(node.tagName)) tags.set(node.tagName, []);
      tags
        .get(node.tagName)
        .push({
          text: text.trim(),
          ...Object.fromEntries(node.attrs.map((a) => [a.name, a.value])),
        });
    }
    return node.tagName === 'script' ? '' : text;
  }
  walk(parse(html));
  return (name) => tags.get(name) ?? [];
}
const graph = new Map();
let maxBytes = 0;
for (const p of [{ slug: '', url: base, indexable: true }, ...all]) {
  const html = read(output + (p.slug ? p.slug + '/' : '') + 'index.html');
  maxBytes = Math.max(maxBytes, Buffer.byteLength(html));
  const tags = elements(html);
  function one(nodes) {
    assert.equal(nodes.length, 1, p.url);
    return nodes[0];
  }
  const meta = (key) => one(tags('meta').filter((m) => (m.property || m.name) === key)).content;
  const heading = one(tags('h1')).text;
  const title = one(tags('title')).text;
  const desc = meta('description');
  assert.equal(one(tags('link').filter((l) => l.rel === 'canonical')).href, p.url, p.slug);
  assert.equal(meta('robots').split(',')[0], p.indexable ? 'index' : 'noindex', p.slug);
  for (const prefix of ['og:', 'twitter:']) {
    for (const [key, value] of Object.entries({
      url: p.url,
      title,
      description: desc,
      image: base + 'qualified-1024.webp',
      'image:alt': 'Illustration of website screens connected across a map at dusk',
    }))
      assert.equal(meta(prefix + key), value, p.slug + ' ' + key);
  }
  assert.equal(meta('og:image:height'), '683');
  assert.equal(meta('og:image:width'), '1024');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  const schema = JSON.parse(
    one(tags('script').filter((s) => s.type === 'application/ld+json')).text,
  )['@graph'];
  const type = (name) => one(schema.filter((e) => e['@type'] === name));
  const org = type('Organization');
  assert.equal(org['@id'], base + '#organization');
  const links = new Set(
    tags('a')
      .map((a) => a.href?.split('#')[0])
      .filter((h) => h?.startsWith('/')),
  );
  for (const path of links) assert(paths.has(path), p.url + ' -> ' + path);
  graph.set('/' + p.slug, links);
  if (!p.slug) continue;
  assert.equal(heading, p.name, p.slug);
  assert.equal(title, p.title, p.slug);
  assert.equal(desc, p.description, p.slug);
  assert.deepEqual(
    type('BreadcrumbList').itemListElement,
    p.crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: base + c.path.slice(1),
    })),
  );
  if (p.service) {
    const service = type('Service');
    assert.equal(service.provider['@id'], org['@id']);
    assert.equal(service.url, p.url);
    assert.equal(service.serviceType, p.keyword ?? p.service);
    assert.equal(
      service.areaServed.name,
      p.city ? p.city + ', Ontario, Canada' : 'Ontario, Canada',
    );
  }
  if (p.kind === 'directory') {
    for (const g of p.groups) for (const item of g.links) assert(links.has(item.path), p.slug);
    continue;
  }
  assert.equal(tags('article').length, 5, p.slug);
  p.frames.forEach((f, i) => {
    for (const line of [f.eyebrow, ...f.titleLines, ...f.bodyLines])
      assert(tags('article')[i].text.includes(line), p.slug + ' ' + line);
  });
  assert(
    tags('details').some((d) => d.text.includes(p.pricing)),
    p.slug,
  );
  assert(
    tags('details').some((d) => d.text.includes(p.answer)),
    p.slug,
  );
  for (const item of [p.market, ...p.nearby, ...p.related]) assert(links.has(item.path), item.path);
  assert.equal(one(tags('form')).name, p.keyword);
  const inputs = [...tags('input'), ...tags('textarea'), ...tags('select')];
  assert.deepEqual(
    inputs.filter((i) => i.type !== 'hidden' && i.name !== 'bot-field').map((i) => i.name),
    ['name', 'email', 'message'],
  );
  for (const key of ['name', 'email', 'message']) {
    assert('required' in one(inputs.filter((i) => i.name === key)));
    const label = one(tags('label').filter((l) => l.for === key));
    if (key === 'message') assert.equal(label.text, p.brief);
  }
  for (const key of ['keyword', 'service', 'city', 'adjective', 'location', 'slug', 'url'])
    assert.equal(one(inputs.filter((i) => i.name === key)).value, p[key], p.slug + ' ' + key);
}
const reached = new Set(['/']);
for (const from of reached) for (const path of graph.get(from)) reached.add(path);
assert.equal(reached.size, paths.size);
console.log('PASS', {
  pages: pages.length,
  hubs: hubs.length,
  reachable: reached.size,
  indexable: listed.length,
  maps: maps.length,
  maxBytes,
});
