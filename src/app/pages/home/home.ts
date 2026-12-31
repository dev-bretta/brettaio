import { commercialEnabled } from '../work/work.links';
import { londonLinks } from '../../site/london-links';
import type { ServicePage } from '../../site/service-pages';
import { ActivatedRoute } from '@angular/router';
import { SERVICE_PAGE, applyHomeHead } from '../../site/service-context';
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
    @if(links.length){
      <nav aria-label="Planning a website in London" class="flex flex-wrap justify-center gap-x-6 bg-[#05070D] px-6 py-4 text-sm text-orange-200">
        @for(link of links;track link.href){
          <a class="inline-flex min-h-12 items-center hover:underline" [href]="link.href">{{link.label}} ↗</a>
        }
      </nav>
    }
  `,
  styles: [],
})
export class Home {
  protected readonly page = inject(ActivatedRoute).snapshot.data['servicePage'] as
    | ServicePage
    | undefined;

  protected readonly links = commercialEnabled ? [] : londonLinks(this.page?.slug);
  constructor() {
    applyHomeHead(this.page);
  }
}
