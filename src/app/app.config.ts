import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { BaseRouteReuseStrategy, RouteReuseStrategy, ActivatedRouteSnapshot, provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withFetch } from '@angular/common/http';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

// The Home provider and head snapshot belong to a single resolved story.
class StoryReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(next: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot) {
    return super.shouldReuseRoute(next, current) &&
      next.params['serviceSlug'] === current.params['serviceSlug'];
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
    ),
    { provide: RouteReuseStrategy, useClass: StoryReuseStrategy },
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch())
  ]
};
