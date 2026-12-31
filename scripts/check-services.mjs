import flagship from '../src/app/site/london-web.json' with {type:'json'};
// Run after npm run build. Compare rendered markup independently of Angular transfer state.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { gunzipSync } from 'node:zlib';
import { parse } from 'parse5';
import { reqHandler } from '../dist/brettaio/server/server.mjs';
import { checkRedirects } from './check-migration.mjs';

import { execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { isMainThread, Worker, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (path) => readFileSync(path, 'utf8');
const dist = 'dist/brettaio/';
const manifest = JSON.parse(read(dist + 'server/commercial/manifest.json'));
const { markets, offers } = JSON.parse(read('scripts/content/baseline.json'));
const report = '.generated/sitemap-audit.json';
const server = createServer(reqHandler);
const video = 'https://bretta.io/brettaio.MP4';
const image = 'https://bretta.io/qualified-1024.webp';
const preview = {
  'og:type': 'website',
  'og:video': video,
  'og:video:secure_url': video,
  'og:video:type': 'video/mp4',
  'og:video:width': '1280',
  'og:video:height': '720',
  'og:image': image,
  'og:image:secure_url': image,
  'og:image:type': 'image/webp',
  'og:image:width': '1024',
  'og:image:height': '683',
  'twitter:card': 'summary_large_image',
  'twitter:image': image,
};
let base;
async function structure(path, page) {
  const response = await fetch(base + path, { redirect: 'manual' });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('content-type') ?? '', /^text\/html\b/, path);
  assert.doesNotMatch(response.headers.get('x-robots-tag') ?? '', /noindex|none/i, path);
  const html = await response.text();
  assert.ok(Buffer.byteLength(html) < 1_000_000, path);
  assert.ok(html.includes('rel="canonical" href="https://bretta.io' + path + '"'), path);
  const london=page?.slug===flagship.slug;
  if(london) page={...page,...flagship};
  else assert.doesNotMatch(html,/BreadcrumbList/);
  assert.doesNotMatch(html, /bretta-catalogue|href="\/(services|locations)/);
  const tags = [];
  const icons = [];
  const articles = [];
  const meta = {};
  const headings = [];
  const schemas = [];
  let title;
  const text = (node) =>
    node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join(' ');
  function visit(node, inHead = false) {
    if (node.tagName === 'link') {
      const { rel, href, sizes, type } = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
      if (['icon', 'apple-touch-icon', 'manifest'].includes(rel)) {
        assert.ok(inHead && /\?v=[\w.-]+$/.test(href), path + ' unversioned or misplaced ' + rel);
        icons.push([rel, href.split('?')[0], sizes, type]);
      }
    }
    if (node.tagName === 'meta') {
      const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
      const key = attrs.name ?? attrs.property;
      if (/^(og:|twitter:|description$)/.test(key)) {
        assert.ok(inHead && !Object.hasOwn(meta, key), path + ' duplicate or misplaced ' + key);
        if (key.startsWith('og:')) assert.equal(attrs.property, key, path);
        if (key.startsWith('og:video')) assert.ok(Object.hasOwn(preview, key), path);
        assert.ok(!key.startsWith('twitter:player'), path);
      }
      meta[key] = attrs.content;
    }
    if (node.tagName === 'title' && node.namespaceURI.includes('xhtml')) title = text(node);
    if (node.tagName === 'h1') headings.push(text(node).trim());
    if (node.tagName === 'script' && node.attrs.some((a) => a.value === 'application/ld+json'))
      schemas.push(JSON.parse(text(node)));
    if (node.tagName === 'article') articles.push(node);
    if (node.tagName === 'script' || node.tagName === 'style') return;
    // The editorial insert varies by service. Validate it separately from the five frames.
    if (node.tagName === 'bretta-insert') {
      tags.push('bretta-insert');
      const links = [];
      function collect(n) {
        if (n.tagName === 'a') links.push(n.attrs.find(a => a.name === 'href')?.value);
        for (const child of n.childNodes ?? []) collect(child);
      }
      collect(node);
      const projects = links.filter(href => href?.startsWith('/work/'));
      assert.ok(links.includes('/work') && projects.length && projects.length <= 6, path);
      assert.equal(new Set(projects).size, projects.length, path);
      if (!page || london) assert.equal(projects.length, 6, path);
      assert.ok(links.every(href => !href?.endsWith('-ontario')), path);
      if (london) assert.equal(projects[0], '/work/enzo-concrete');
      assert.ok(text(node).includes('What would you like to build?'), path);
      return;
    }
    if (node.tagName)
      tags.push(node.tagName + ':' + (node.attrs.find((a) => a.name === 'class')?.value ?? ''));
    for (const child of node.childNodes ?? []) visit(child, inHead || node.tagName === 'head');
    if (node.tagName) tags.push('/');
  }
  visit(parse(html));
  assert.equal(tags.filter(t => t === 'bretta-insert').length, 1, path);
  assert.doesNotMatch(html, /Local review|bretta-gallery|href="\/review"|bbg\.bretta\.io/i, path);
  assert.deepEqual(icons, [
    ['icon', '/favicon.ico', '16x16 32x32 48x48', undefined],
    ['apple-touch-icon', '/apple-touch-icon.png', '180x180', undefined],
    ['icon', '/favicon.svg', 'any', 'image/svg+xml'],
    ['manifest', '/site.webmanifest', undefined, undefined],
  ], path);
  assert.equal(tags.filter((t) => t.startsWith('bretta-home:')).length, 1);
  assert.equal(tags.filter((t) => t.startsWith('article:')).length, 5);
  for (const [property, value] of Object.entries(preview))
    assert.equal(meta[property], value, path + ' ' + property);
  assert.ok(meta['og:image:alt']?.trim(), path);
  assert.equal(meta['twitter:image:alt'], meta['og:image:alt'], path);
  for (const prefix of ['og:', 'twitter:']) {
    assert.equal(meta[prefix + 'title'], title, path);
    assert.equal(meta[prefix + 'url'], 'https://bretta.io' + path, path);
    assert.equal(meta[prefix + 'description'], meta.description, path);
  }
  if (page) {
    assert.equal(title, page.title, path);
    assert.deepEqual(headings, [page.name], path);
    assert.match(meta.robots, /^index,/, path);
    assert.doesNotMatch(meta.robots, /noindex|none/i, path);
    assert.ok(meta['og:image:alt'].includes(page.name), path);
    assert.equal(meta.description, page.description, path);
    const service = schemas.flatMap((s) => s['@graph'] ?? []).find((s) => s['@type'] === 'Service');
    if(london){
      const crumbs=schemas.flatMap(s=>s['@graph']??[]).find(s=>s['@type']==='BreadcrumbList');
      assert.deepEqual(crumbs?.itemListElement.map(i=>i.item),['https://bretta.io/',page.url]);
      assert.equal(service?.provider['@id'],'https://bretta.io/#organization');
    }
    assert.equal(service?.url, page.url, path);
    assert.equal(service.serviceType, page.service, path);
    assert.equal(service.areaServed.name, page.city + ', Ontario, Canada', path);
    assert.doesNotMatch(articles.map(text).join(' '), /[{}]/, path);
    const normalize = (value) => value.replace(/\s+/g, ' ').trim();
    assert.equal(page.slug, path.slice(1));
    assert.equal(page.frames.length, articles.length);
    articles.forEach((article, i) => {
      const frame = page.frames[i];
      const rendered = normalize(text(article));
      assert.ok(frame.eyebrow.trim() && rendered.startsWith(frame.eyebrow), path);
      for (const line of [frame.eyebrow, ...frame.titleLines, ...frame.bodyLines]) {
        assert.ok(rendered.includes(normalize(line)), path + ' frame ' + i);
      }
    });
  }
  return tags;
}
async function retiredChecks() {
  for (const path of ['/thank-you', '/restaurants/jimbos-pub', '/restaurants/scores-original-sports-grill', '/restaurants/missing']) {
    const res = await fetch(base + path, { redirect: 'manual' });
    assert.equal(res.status, path === '/restaurants/missing' ? 404 : 200, path);
    assert.doesNotMatch(await res.text(), /og:video|brettaio\.MP4/i, path);
  }
  assert.equal((await fetch(base + '/review')).status, 404);
  for (const slug of ['', '/bretta-io', '/enzo-concrete', '/browning-build-group', '/jimbos-pub', '/scores-original-sports-grill', '/restaurant-menu-development']) {
    const response = await fetch(base + '/work' + slug);
    assert.equal(response.status, 200, slug);
    const body = await response.text();
    assert.ok(body.includes('rel="canonical" href="https://bretta.io/work' + slug + '"'), slug);
    assert.doesNotMatch(body, /<a\b[^>]*href="\/[^"]+-ontario"/i);
    if (!slug) assert.equal((body.match(/class="tile"/g) ?? []).length, 6);
    assert.doesNotMatch(body, /Local review|bretta-gallery|bbg\.bretta\.io|noindex/i);
  }
  const services = new Set(
    Object.values(JSON.parse(read('scripts/content/legacy.json'))).map((o) => o.service),
  );
  const retired = [
    '/services',
    '/locations',
    ...markets.map((city) => '/locations-' + city + '-ontario'),
    ...Array.from(services, (service) => '/services-' + service + '-ontario'),
  ];
  assert.equal(retired.length, 122);
  for (const path of [
    ...retired.flatMap((path) => [path, path + '/']),
    '/services/compare',
    '/compare-ontario',
    '/api/commercial/services-web-development-ontario',
  ]) {
    const res = await fetch(base + path, { redirect: 'manual' });
    assert.equal(res.status, 404, path);
    assert.doesNotMatch(await res.text(), /og:video|brettaio\.MP4/i, path);
  }
}
async function checkPairs(pairs) {
  const home = await structure('/');
  let count = 0;
  for (const pair of pairs) {
    const data = gunzipSync(readFileSync(dist + 'server/commercial/' + pair + '.json.gz'));
    assert.equal(createHash('sha256').update(data).digest('hex'), manifest.fingerprints[pair]);
    const pages = new Map(JSON.parse(data).map((p) => [p.slug, p]));
    assert.equal(pages.size, 100);
    for (const city of markets) {
      const slug = pair + '-' + city + '-ontario';
      const page = pages.get(slug);
      assert.ok(page && page.indexable && page.url === 'https://bretta.io/' + slug, slug);
      const actual = await structure('/' + slug, page);
      if(slug===flagship.slug){
        // The edited route uses a single complete heading per frame.
        assert.equal(actual.filter(t=>t.startsWith('h2:')).length,6);
      }else assert.deepEqual(actual,home,slug);
      count++;
    }
  }
  return count;
}
async function validate() {
  const audit = JSON.parse(
    execFileSync('python3', ['scripts/check-sitemaps.py'], { encoding: 'utf8' }),
  );
  for (const file of [...audit.files, ...Object.keys(audit.googleAliases), 'robots.txt']) {
    const res = await fetch(base + '/' + file, { redirect: 'manual' });
    assert.equal(res.status, 200, file);
    assert.match(
      res.headers.get('content-type'),
      file.endsWith('.xml') ? /^(application|text)\/xml\b/ : /^text\/plain\b/,
      file,
    );
    if (file === 'robots.txt') assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(await res.text(), read(dist + 'browser/' + (audit.googleAliases[file] ?? file)), file);
  }
  assert.equal(offers.length * markets.length, 5000);
  assert.ok(offers.every((pair) => manifest.pairs.includes(pair)));
  await retiredChecks();
  const redirects = await checkRedirects(base, manifest);
  const n = Math.min(6, availableParallelism());
  console.log('Validating', manifest.pairs.length * markets.length, 'rendered routes with', n, 'workers');
  const tasks = Array.from(
    { length: n },
    (_, i) =>
      new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), {
          workerData: manifest.pairs.filter((_, j) => j % n === i),
          stdout: true,
        });
        // Keep per-request access logs out of the test output.
        worker.stdout.resume();
        worker.on('error', reject);
        let count;
        worker.on('message', (value) => (count = value));
        worker.on('exit', (code) =>
          code || !count ? reject(new Error('Failed render worker ' + i)) : resolve(count),
        );
      }),
  );
  const validated = (await Promise.all(tasks)).reduce((a, b) => a + b, 0);
  assert.equal(validated, manifest.pairs.length * 100);
  const result = {
    ...audit,
    validated,
    original: 5000,
    retired404: 122,
    redirects,
    frames: validated * 5,
    workers: n,
    passed: true,
  };
  writeFileSync(report, JSON.stringify(result, null, 2) + '\n');
  console.log(
    'PASS',
    validated,
    'Home DOM, content, metadata and canonical URLs,',
    audit.uniqueUrls,
    'mapped URLs,',
    audit.files.length,
    'XML files',
  );
}
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
  if (isMainThread) await validate();
  else parentPort.postMessage(await checkPairs(workerData));
} catch (error) {
  if (isMainThread)
    writeFileSync(report, JSON.stringify({ passed: false, error: String(error.stack) }, null, 2));
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
}
