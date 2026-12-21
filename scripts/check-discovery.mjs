// Run from the repo root with Node 24 after npm run build.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
const live = process.argv.includes('--live');
let server;
let base = 'https://bretta.io';
const checked = [];
async function get(path, mime) {
  const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
  assert.equal(r.status, 200, path + ' returned ' + r.status);
  assert.equal(r.headers.get('content-type')?.split(';')[0], mime, path);
  const body = await r.text();
  assert.doesNotMatch(body, /<!doctype html|<html\b/i);
  checked.push(path);
  return body;
}
try {
  if (!live) {
    const { reqHandler } = await import('../dist/brettaio/server/server.mjs');
    server = createServer(reqHandler).listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
  }
  const summary = await get('/llms.txt', 'text/plain');
  assert.match(summary, /^# Bretta\.io\n\n> /);
  const { entries } = JSON.parse(await get('/.well-known/ard.json', 'application/json'));
  assert.equal(entries.length, 3);
  assert.equal(new Set(entries.map((e) => e.identifier)).size, 3);
  const offers = JSON.parse(readFileSync('scripts/service-content.json', 'utf8'));
  let markdown = '';
  for (const e of entries) {
    const name = /^urn:air:bretta\.io:skill:([a-z0-9-]+)$/.exec(e.identifier)?.[1];
    assert.ok(name && e.displayName.trim() && e.description.trim());
    assert.equal(e.type, 'application/ai-skill+md');
    assert.ok(!('data' in e));
    assert.equal(e.url, 'https://bretta.io/skills/' + name + '/SKILL.md');
    assert.ok(summary.includes('(' + e.url + ')'));
    const q = e.representativeQueries;
    assert.ok(Array.isArray(q) && q.length >= 2 && q.length <= 5 && q.every((x) => x.trim()));
    const skill = await get(new URL(e.url).pathname, 'text/markdown');
    markdown += skill;
    assert.ok(skill.startsWith('---\nname: ' + name + '\ndescription: '));
    assert.ok(skill.includes('\n---\n\n# ' + e.displayName));
  }
  for (const o of offers) {
    const name = o.adjective + ' ' + o.service;
    const url =
      'https://bretta.io/services-' + o.service.toLowerCase().replaceAll(' ', '-') + '-ontario';
    assert.ok(
      entries.some((e) => e.description.includes(o.service)),
      name,
    );
    for (const doc of [summary, markdown]) {
      assert.ok(doc.includes(name) && doc.includes('(' + url + ')'), name);
    }
  }
  console.log(JSON.stringify({ base, checked, discovery: 'PASS', offers: offers.length }));
} finally {
  server?.close();
}
