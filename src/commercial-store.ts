import editorial from './app/site/london-web.json';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { ServicePage } from './app/site/service-pages';

// Angular prerender and dev run from the workspace. A release carries its own
// copy next to the server entry, independent of cwd and the source checkout.
function createStore() {
  const release = join(import.meta.dirname, 'commercial');
  const root = existsSync(join(release, 'manifest.json')) ? release : '.generated/commercial';
  const manifest: { pairs: string[]; markets: string[]; compatibilityOnly: string[] } = JSON.parse(
    readFileSync(join(root, 'manifest.json'), 'utf8'),
  );
  const pairs = new Set(manifest.pairs);
  const endings = manifest.markets.map(id => '-' + id + '-ontario').sort((a,b) => b.length-a.length);
  const cache = new Map<string, ServicePage[]>();
  const lookup = (slug: string) => {
    if (!/^[a-z0-9-]{1,160}-ontario$/.test(slug)) return;
    const ending = endings.find(part => slug.endsWith(part) && pairs.has(slug.slice(0, -part.length)));
    if (!ending) return;
    const pair = slug.slice(0, -ending.length);
    let pages = cache.get(pair);
    if (!pages) {
      const data = readFileSync(join(root, pair + '.json.gz'));
      pages = JSON.parse(gunzipSync(data).toString()) as ServicePage[];
      if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    }
    cache.delete(pair);
    cache.set(pair, pages);
    const page=pages.find(p=>p.slug===slug);
    return page && slug===editorial.slug ? {...page,...editorial} : page;
  };
  const sitemapPairs = new Set(pairs);
  for (const pair of manifest.compatibilityOnly) sitemapPairs.delete(pair);
  return { lookup, sitemapPairs };
}

let store: ReturnType<typeof createStore> | undefined;
export function lookup(slug: string) {
  return (store ??= createStore()).lookup(slug);
}

export function isSitemapPair(pair: string) {
  return (store ??= createStore()).sitemapPairs.has(pair);
}
