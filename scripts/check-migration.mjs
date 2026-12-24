import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import redirects from '../src/legacy-redirects.json' with { type: 'json' };

const origin = 'https://bretta.io/';
const original = 'fast-local-seo-stratford-ontario';

export async function checkRedirects(base, manifest) {
  const sources = new Set(redirects.map((r) => r.from));
  assert.equal(sources.size, redirects.length, 'Duplicate redirect source');
  assert.equal(redirects.find((r) => r.from === original)?.to, 'local-seo-stratford-ontario');
  const query = '?utm_source=local%20search&utm_medium=cpc&gclid=Ab%2B1&tag=a&tag=b&next=https%3A%2F%2Fexample.org';
  for (const { from, to, reason } of redirects) {
    for (const value of [from, to]) assert.match(value, /^[a-z0-9]+(?:-[a-z0-9]+)*-ontario$/);
    assert.ok(!sources.has(to) && reason.trim(), from);
    const active = (slug) => manifest.markets.some((market) => {
      const end = '-' + market + '-ontario';
      return slug.endsWith(end) && manifest.pairs.includes(slug.slice(0, -end.length));
    });
    assert.ok(!active(from) && active(to), from);
    for (const slash of ['', '/']) {
      for (const method of ['GET', 'HEAD']) {
        for (const suffix of ['', query]) {
          const path = '/' + from + slash + suffix;
          const res = await fetch(base + path, { method, redirect: 'manual' });
          assert.equal(res.status, 301, path);
          assert.equal(res.headers.get('location'), '/' + to + suffix, path);
          await res.body?.cancel();
        }
      }
    }
    for (const suffix of ['', query]) {
      const dest = await fetch(base + '/' + to + suffix, { redirect: 'manual' });
      assert.equal(dest.status, 200, to);
      assert.equal(dest.headers.get('location'), null);
      const html = await dest.text();
      assert.ok(html.includes('rel="canonical" href="' + origin + to + '"'), to);
      assert.ok(html.includes('<bretta-home') && html.includes('property="og:video"'), to);
    }
    console.log('PASS 301 /' + from + '/ -> 200 /' + to);
  }
  for (const path of [
    '/fast-local-seo-london-ontario', '/unrecognised-ontario', '/' + original + '//',
    '/api/commercial/' + original, '/api/invalid', '/missing-asset.png', '/wp-login.php',
    '/sitemap-mobile-first-web-design.xml', '/sitemap-missing.xml',
  ]) {
    const res = await fetch(base + path, { redirect: 'manual' });
    assert.equal(res.status, 404, path);
    assert.equal(res.headers.get('location'), null);
    await res.body.cancel();
  }
  return redirects.length;
}
