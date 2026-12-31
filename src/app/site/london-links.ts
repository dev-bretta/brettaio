import editorial from './london-web.json';

export const flagship = editorial.slug;

// Commercial routes remain discoverable by sitemap and direct entry. Brand navigation no longer
// provides a crawl path to individual markets. Local previews still import this helper.
export function londonLinks(_slug?: string): { href: string; label: string }[] {
  return [];
}
