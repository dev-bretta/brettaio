import { readFileSync } from 'node:fs';
import { SERVICE_LOOKUP } from './site/service-context';
import type { CataloguePage } from './site/service-pages';
import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

// This lookup runs only during prerendering and in the dev server.
// Production serves the completed HTML directly from the Angular build.
const groups = new Map<number, Record<string, CataloguePage>>();
function lookup(slug: string) {
  const bucket = Array.from(slug).reduce((n, ch) => n + ch.charCodeAt(0), 0) % 257;
  if (!groups.has(bucket)) {
    groups.set(bucket, JSON.parse(readFileSync('public/service-data/' + bucket + '.json', 'utf8')));
  }
  return groups.get(bucket)?.[slug];
}

const serverConfig: ApplicationConfig = {
  providers: [
    { provide: SERVICE_LOOKUP, useValue: lookup },
    provideServerRendering(withRoutes(serverRoutes)),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
