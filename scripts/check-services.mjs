import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path,'utf8');
const base = 'https://bretta.io/';
const output = 'dist/brettaio/browser/';
const pages = JSON.parse(read('.generated/service-pages.json'));
const locations = path => [...read(output+path).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const maps = locations('sitemap.xml');
assert.equal(new Set(maps).size,21);
const listed = maps.flatMap(url => locations(url.slice(base.length)));
assert.equal(listed.length,5001);
assert.equal(pages.length,5000);
assert.deepEqual(new Set(listed),new Set([base,...pages.map(p=>p.url)]));
assert.equal(new Set(pages.map(p=>p.title)).size,5000);
assert.equal(new Set(pages.map(p=>p.service)).size,20);
assert.equal(new Set(pages.map(p=>p.keyword)).size,50);
assert.equal(new Set(pages.map(p=>p.city)).size,100);
assert.equal(pages.filter(p=>p.region==='Southwestern Ontario').length,2500);
for(const p of pages) {
  const html=read(output+p.slug+'/index.html');
  const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  assert.ok(html.includes('<title>'+p.title+'</title>'),p.slug);
  assert.ok(html.includes('rel="canonical" href="'+p.url+'"'),p.slug);
  assert.ok(html.includes('name="description" content="'+p.description+'"'),p.slug);
  assert.ok(html.includes('"@type":"Service"'),p.slug);
  assert.equal(visible.match(/<article\b/g)?.length,5,p.slug);
  assert.equal(visible.match(/<h1\b/g)?.length,1,p.slug);
  for (const f of p.frames) {
    for (const line of [...f.titleLines,...f.bodyLines]) assert.ok(visible.includes(line),p.slug+' '+line);
  }
  assert.doesNotMatch(visible,/\b(concrete|driveway)\b/i);
}
console.log('PASS: 5000 pages, 100 markets, 50 offers, 20 service families, 21 child sitemaps, 5001 URLs');
