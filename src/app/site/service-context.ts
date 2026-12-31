import { flagship } from './london-links';
import { projects } from '../pages/work/work.links';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  inject,
  InjectionToken,
  makeStateKey,
  PLATFORM_ID,
  TransferState,
} from '@angular/core';
import { ResolveFn } from '@angular/router';
import { EMPTY, from, switchMap, of } from 'rxjs';
import type { ServicePage } from './service-pages';

export const SERVICE_PAGE = new InjectionToken<ServicePage>('service page');

export const SERVICE_LOOKUP = new InjectionToken<(slug: string) => ServicePage | undefined>(
  'server page lookup',
);

export const resolveServicePage: ResolveFn<ServicePage> = (route) => {
  const slug = route.url[0].path;
  if (!/^([a-z0-9-]+-ontario)$/.test(slug)) return EMPTY;
  const state = inject(TransferState);
  const key = makeStateKey<ServicePage | null>('service:' + slug);
  const cached = state.get(key, null);
  if (cached) return cached;
  const lookup = inject(SERVICE_LOOKUP, { optional: true });
  if (lookup) {
    const page = lookup(slug);
    if (!page) return EMPTY;
    state.set(key, page);
    return page;
  }
  return from(fetch('/api/commercial/' + slug, { cache: 'no-cache' })).pipe(
    switchMap(result => result.ok ? from<Promise<ServicePage>>(result.json()) : EMPTY),
    switchMap(page => page.slug === slug ? of(page) : EMPTY),
  );
};

const video = 'https://bretta.io/brettaio.MP4';
const videoPreview = {
  'og:video': video,
  'og:video:secure_url': video,
  'og:video:type': 'video/mp4',
  'og:video:width': '1280',
  'og:video:height': '720',
};

// Only Home owns these tags. Reuse the server-rendered nodes during hydration.
export function applyHomeHead(page?: ServicePage) {
  const doc = inject(DOCUMENT);
  const twitter = doc.head.querySelector('meta[name="twitter:card"]');
  const tags = Object.entries(videoPreview).map(([property, content]) => {
    const tag = doc.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
      ?? doc.head.insertBefore(doc.createElement('meta'), twitter);
    tag.setAttribute('property', property);
    tag.content = content;
    return tag;
  });
  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    inject(DestroyRef).onDestroy(() => tags.forEach((tag) => tag.remove()));
  }
  if (page) applyServiceHead(page);
}

function applyServiceHead(page: ServicePage) {
  const doc = inject(DOCUMENT);
  const state = inject(TransferState);
  const orgId = 'https://bretta.io/#organization';
  const graph: object[] = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'Bretta',
      legalName: 'Bretta Etc Ltd.',
      alternateName: 'Brettaio',
      logo: 'https://bretta.io/brand/brettaio-960.webp',
      url: 'https://bretta.io/',
    },
  ];
  if (page.service) {
    graph.push({
      '@type': 'Service',
      '@id': page.url + '#service',
      name: page.name,
      url: page.url,
      serviceType: page.service,
      image: 'https://bretta.io/qualified-1024.webp',
      areaServed: page.city
        ? { '@type': 'Place', name: page.city + ', Ontario, Canada' }
        : { '@type': 'AdministrativeArea', name: 'Ontario, Canada' },
      description: page.description,
      provider: { '@id': orgId },
    });
  }
  const london = page.slug===flagship;
  if(london) graph.push({
    '@type':'BreadcrumbList','@id':page.url+'#breadcrumbs',
    itemListElement:[{ '@type':'ListItem',position:1,name:'Bretta',item:'https://bretta.io/' },
      { '@type':'ListItem',position:2,name:page.name,item:page.url }]
  });
  const schema = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
    '<',
    '\\u003c',
  );
  const photo = london ? projects.find(p=>p.socialImage && p.market===page.city+', '+page.province) : undefined;
  const changes: [string, string, string][] = [
    ['title', '', page.title],
    [
      'meta[name="robots"]',
      'content',
      page.indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ],
    ['link[rel="canonical"],link[hreflang]', 'href', page.url],
    ['meta[property="og:url"],meta[name="twitter:url"]', 'content', page.url],
    ['meta[property="og:title"],meta[name="twitter:title"]', 'content', page.title],
    [
      'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]',
      'content',
      page.description,
    ],
    [
      'meta[property="og:image:alt"],meta[name="twitter:image:alt"]',
      'content',
      photo?.alt ?? page.name + ' – illustration of website screens connected across a map at dusk',
    ],
    ['script[data-bretta-seo="default"]', '', schema],
  ];
  if(photo?.socialImage) changes.push(
    ['meta[property="og:image"],meta[property="og:image:secure_url"],meta[name="twitter:image"]','content',photo.socialImage],
    ['meta[property="og:image:width"]','content','1200'],['meta[property="og:image:height"]','content','630']);
  // Save the original homepage metadata across hydration and restore it on exit.
  const nodes = changes.flatMap(([selector, attr, value]) =>
    Array.from(doc.head.querySelectorAll(selector), (el) => ({ el, attr, value })),
  );
  const key = makeStateKey<string[]>('brettaOriginalHead');
  const original = state.get(
    key,
    nodes.map(({ el, attr }) => (attr ? el.getAttribute(attr) : el.textContent) ?? ''),
  );
  const set = (values: string[]) =>
    nodes.forEach(({ el, attr }, i) => {
      if (attr) el.setAttribute(attr, values[i]);
      else el.textContent = values[i];
    });
  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    state.remove(key);
    inject(DestroyRef).onDestroy(() => set(original));
  } else {
    state.set(key, original);
  }
  set(nodes.map((node) => node.value));
}
