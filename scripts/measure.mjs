// Local measurements only. Bound both the sample count and request concurrency.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { reqHandler } from '../dist/brettaio/server/server.mjs';

const root = 'dist/brettaio';
const store = root + '/server/commercial';
const { pairs, markets } = JSON.parse(readFileSync(store + '/manifest.json'));
const prerendered = Object.keys(JSON.parse(readFileSync(root + '/prerendered-routes.json')).routes)
  .filter((path) => path.endsWith('-ontario'))
  .map((path) => path.slice(1));
const size = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((total, item) => {
    const path = join(dir, item.name);
    return total + (item.isDirectory() ? size(path) : statSync(path).size);
  }, 0);
const server = createServer(reqHandler).listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const report = {
  host: [process.platform, process.arch, cpus()[0]?.model, process.version],
  artifactBytes: size(root),
  compressedStoreBytes: size(store),
  commercialRoutes: pairs.length * markets.length,
  commercialPrerendered: prerendered.length,
  initialRssBytes: process.memoryUsage().rss,
  samples: [],
};
async function run(name, paths, concurrency = 1) {
  const timings = [];
  let bytes = 0;
  const start = performance.now();
  for (let index = 0; index < paths.length; index += concurrency) {
    await Promise.all(
      paths.slice(index, index + concurrency).map(async (slug) => {
        const begin = performance.now();
        const response = await fetch(base + '/' + slug, { redirect: 'manual' });
        const body = await response.arrayBuffer();
        timings.push(performance.now() - begin);
        assert.equal(response.status, 200, slug);
        assert.match(response.headers.get('content-type'), /^text\/html/);
        assert.ok(Buffer.from(body).includes('<bretta-home'), slug);
        bytes += body.byteLength;
      }),
    );
  }
  const seconds = (performance.now() - start) / 1000;
  timings.sort((a, b) => a - b);
  const percentile = (p) => Number(timings[Math.ceil(p * timings.length) - 1].toFixed(2));
  const result = {
    name,
    count: paths.length,
    concurrency,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    requestsPerSecond: Math.round(paths.length / seconds),
    meanHtmlBytes: Math.round(bytes / paths.length),
    rssBytes: process.memoryUsage().rss,
  };
  report.samples.push(result);
  return result;
}
try {
  const slug = (pair, market) => pair + '-' + market + '-ontario';
  const mixed = Array.from({ length: 100 }, (_, i) =>
    slug(pairs[Math.floor((i * pairs.length) / 100)], markets[(i * 17 + 1) % markets.length]),
  );
  const repeat = (path) => Array(30).fill(path);
  assert.ok(mixed.every((s) => !prerendered.includes(s)));
  const example = await (await fetch(base + '/' + mixed[0])).text();
  report.exampleHtmlGzipBytes = gzipSync(example).length;
  await run('prerendered', repeat(prerendered[0]));
  await run('same SSR URL, warm content lookup', repeat(mixed[0]));
  await run(
    'one content batch',
    markets.map((m) => slug(pairs.at(-1), m)),
  );
  const varied = await run('mixed content batches', mixed);
  await run('mixed content batches', mixed, 3);
  report.estimatedHtmlBytesFor50000 = varied.meanHtmlBytes * 50000;
  report.peakRssKiB = process.resourceUsage().maxRSS;
  writeFileSync('.generated/performance.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  server.closeAllConnections();
}
