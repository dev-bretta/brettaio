import { DOCUMENT, DestroyRef, inject, PLATFORM_ID, makeStateKey, TransferState } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { review, workPath } from './work.links';
import type { Project } from './work.types';

export function applyWorkHead(project?: Project) {
  const doc = inject(DOCUMENT);
  const state = inject(TransferState);
  const origin = 'https://bretta.io';
  const url = origin + workPath(project);
  const name = project?.name ?? 'Selected Work';
  const title = project
    ? name + ' | ' + project.discipline + ' | Bretta'
    : 'Selected Work | Construction & Restaurant Websites | Bretta';
  const description =
    project?.description ??
    'Explore residential construction websites, restaurant landing pages and digital menus from London, Ontario to the Southern Highlands of Australia.';
  const image = origin + '/work-media/' + (project?.image ?? 'overview') + '-social.webp';
  const alt = project?.alt ?? 'A home in the Southern Highlands of Australia';
  const crumbs = [
    ['Home', origin + '/'],
    ['Selected Work', origin + '/work'],
    ...(project ? [[name, url]] : []),
  ];
  const graph = [
    {
      '@type': project ? 'WebPage' : 'CollectionPage',
      '@id': url + '#page',
      url,
      name,
      description,
      image,
      breadcrumb: { '@id': url + '#breadcrumb' },
      ...(project && {
        mainEntity: { '@type': 'CreativeWork', name, description, image, about: project.discipline },
      }),
    },
    {
      '@type': 'BreadcrumbList',
      '@id': url + '#breadcrumb',
      itemListElement: crumbs.map(([label, item], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: label,
        item,
      })),
    },
  ];
  const values: [string, string, string][] = [
    ['title', '', title],
    ['link[rel="canonical"]', 'href', url],
    [
      'meta[name="robots"]',
      'content',
      review ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
    ],
    ['meta[name="description"]', 'content', description],
    ['meta[property="og:image:secure_url"]', 'content', image],
    ['meta[property="og:image:width"]', 'content', '1200'],
    ['meta[property="og:image:height"]', 'content', '630'],
    [
      'script[data-bretta-seo="default"]',
      '',
      JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c'),
    ],
  ];
  for (const [key, value] of Object.entries({ title, description, url, image, 'image:alt': alt })) {
    values.push(
      ['meta[property="og:' + key + '"]', 'content', value],
      ['meta[name="twitter:' + key + '"]', 'content', value],
    );
  }
  const nodes = values.map(([selector, attr, value]) => ({
    el: doc.head.querySelector(selector)!,
    attr,
    value,
  }));
  const key = makeStateKey<string[]>('originalWorkHead');
  const original = state.get(
    key,
    nodes.map(({ el, attr }) => (attr ? el.getAttribute(attr) : el.textContent) ?? ''),
  );
  const set = (data: string[]) =>
    nodes.forEach(({ el, attr }, i) => {
      if (attr) el.setAttribute(attr, data[i]);
      else el.textContent = data[i];
    });
  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    state.remove(key);
    inject(DestroyRef).onDestroy(() => set(original));
  } else {
    state.set(key, original);
  }
  set(nodes.map((n) => n.value));
}
