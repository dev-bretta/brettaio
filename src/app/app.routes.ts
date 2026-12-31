import { resolveServicePage } from './site/service-context';
import { catalogue } from './pages/work/work.catalogue';
import { galleryPaths, workRoutes } from './pages/work/work.links';
import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'restaurants/:slug',
    loadComponent: catalogue.loadDining ?? (() => import('./pages/restaurant/restaurant').then((m) => m.Restaurant)),
  },
  {
    path: 'thank-you',
    loadComponent: () =>
      import('./pages/thank-you/thank-you').then((m) => m.ThankYou),
  },
  ...galleryPaths.map(path => ({path, loadComponent: catalogue.loadGallery})),
  ...workRoutes,
  {
    path: ':serviceSlug',
    resolve: { servicePage: resolveServicePage },
    loadComponent: () => import('./pages/home/home').then(m => m.Home),
  },
];
