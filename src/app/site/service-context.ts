import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, inject, InjectionToken, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { RedirectCommand, Router, ResolveFn } from '@angular/router';
import type { ServicePage } from './service-pages';

export const SERVICE_PAGE = new InjectionToken<ServicePage>('service page');

export const SERVICE_LOOKUP = new InjectionToken<(slug: string) => ServicePage | undefined>('server catalogue');

export const resolveServicePage: ResolveFn<ServicePage> = async route => {
  const slug = route.url[0].path;
  const router = inject(Router);
  const missing = () => new RedirectCommand(router.parseUrl('/'));
  if (!/^[a-z0-9-]+-ontario$/.test(slug)) return missing();
  const state = inject(TransferState);
  const key = makeStateKey<ServicePage | null>('service:' + slug);
  const cached = state.get(key, null);
  if (cached) return cached;
  const lookup = inject(SERVICE_LOOKUP, { optional: true });
  if (lookup) {
    const page = lookup(slug);
    if (!page) return missing();
    state.set(key, page);
    return page;
  }
  const bucket = Array.from(slug).reduce((n, ch) => n + ch.charCodeAt(0), 0) % 257;
  const result = await fetch('/service-data/' + bucket + '.json', {cache: 'no-cache'});
  if (!result.ok) return missing();
  const records: Record<string, ServicePage> = await result.json();
  return records[slug] ?? missing();
};

export function applyServiceHead(page: ServicePage) {
  const doc = inject(DOCUMENT);
  const state = inject(TransferState);
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Service',
    name: page.name, url: page.url, serviceType: page.service,
    areaServed: page.location, description: page.description,
    provider: { '@type': 'Organization', name: 'Bretta Etc Ltd.', url: 'https://bretta.io/' },
  });
  const changes: [string, string, string][] = [
    ['title', '', page.title],
    ['link[rel="canonical"],link[hreflang]', 'href', page.url],
    ['meta[property="og:url"],meta[name="twitter:url"]', 'content', page.url],
    ['meta[property="og:title"],meta[name="twitter:title"]', 'content', page.title],
    ['meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]', 'content', page.description],
    ['script[data-bretta-seo="default"]', '', schema],
  ];
  // Save the original homepage metadata across hydration and restore it on exit.
  const nodes = changes.flatMap(([selector, attr, value]) =>
    Array.from(doc.head.querySelectorAll(selector), el => ({ el, attr, value })));
  const key = makeStateKey<string[]>('brettaOriginalHead');
  const original = state.get(key, nodes.map(({ el, attr }) =>
    (attr ? el.getAttribute(attr) : el.textContent) ?? ''));
  const set = (values: string[]) => nodes.forEach(({ el, attr }, i) => {
    if (attr) el.setAttribute(attr, values[i]);
    else el.textContent = values[i];
  });
  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    state.remove(key);
    inject(DestroyRef).onDestroy(() => set(original));
  } else {
    state.set(key, original);
  }
  set(nodes.map(node => node.value));
}
