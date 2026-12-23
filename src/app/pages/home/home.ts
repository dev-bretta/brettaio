import type { ServicePage } from '../../site/service-pages';
import { ActivatedRoute } from '@angular/router';
import { SERVICE_PAGE, applyServiceHead } from '../../site/service-context';
import { Component, inject } from '@angular/core';

import { HomeScrollExperienceHost } from '../../components/home-scroll-experience/home-scroll-experience-host';

@Component({
  selector: 'bretta-home',
  imports: [HomeScrollExperienceHost],
  providers: [
    {
      provide: SERVICE_PAGE,
      useFactory: () => {
        const page = inject(ActivatedRoute).snapshot.data['servicePage'] as
          | ServicePage
          | undefined;
        return page ?? null;
      },
    },
  ],
  template: `
    <h1 class="sr-only">{{ page?.name ?? 'Bretta · Websites and custom software' }}</h1>
    <bretta-home-scroll-experience-host />
  `,
  styles: [],
})
export class Home {
  protected readonly page = inject(ActivatedRoute).snapshot.data['servicePage'] as
    | ServicePage
    | undefined;

  constructor() {
    if (this.page) applyServiceHead(this.page);
  }
}
