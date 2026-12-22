import slugs from './site/service-slugs.json';
import { RenderMode, ServerRoute, PrerenderFallback } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Prerender,
  },
  {
    path: 'thank-you',
    renderMode: RenderMode.Prerender,
  },
  {
    path: 'restaurants/:slug',
    renderMode: RenderMode.Server,
  },
  {
    path: ':serviceSlug',
    renderMode: RenderMode.Prerender,
    fallback: PrerenderFallback.Server,
    async getPrerenderParams() {
      return slugs.map(serviceSlug => ({ serviceSlug }));
    },
  },
];
