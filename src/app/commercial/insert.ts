import { flagship } from '../site/london-links';
import { Component, inject, input, viewChild } from '@angular/core';
import { SERVICE_PAGE } from '../site/service-context';

import { ProjectPopup } from './project-popup';
import { catalogue } from '../pages/work/work.catalogue';
import { projects, workPath } from '../pages/work/work.links';
import type { WorkId, Project } from '../pages/work/work.types';
import { PricingExperienceCoordinator } from './pricing-experience.coordinator';

const platform = 'bretta-io',
  builder = 'browning-build-group',
  concrete = 'enzo-concrete',
  pub = 'jimbos-pub',
  grill = 'scores-original-sports-grill',
  menu = 'restaurant-menu-development';
const relationships: Record<string, WorkId[]> = {
  'web-development': [concrete, builder, pub],
  'web-design': [pub, grill],
  'website-redesign': [menu, pub],
  'ux-design': [menu, grill],
  'e-commerce-development': [grill, menu],
  'landing-page-design': [concrete, pub],
  'workflow-automation': [builder],
  'data-integration': [builder],
  'software-development': [builder],
  'web-application-development': [builder],
  'dashboard-development': [builder],
  'power-bi-development': [builder],
  'business-intelligence': [builder],
  'conversion-optimisation': [pub, concrete],
  'restaurant-websites': [pub, grill, menu],
};
@Component({
  selector: 'bretta-insert',
  imports: [ProjectPopup],
  template: `
    @if (mosaic()) {
      <section id="selected-work" aria-labelledby="portfolio-title">
        <div class="mosaic">
          <div class="lead">
            <h2 id="portfolio-title">One website.<br /><em>Thousands of web pages.</em></h2>
            <div>
              <p>
                Your customers search for different things, in different places. I build individual
                pages around what you do and where you do it.
              </p>
              @if (!work()) {
                <a href="/work">All selected work ↗</a>
              }
            </div>
          </div>
          <div class="tiles" [class.pair]="examples.length < 4">
            @for (p of examples; track p.id) {
              <a
                class="tile"
                [href]="path(p)"
                [attr.data-project]="p.id"
                aria-haspopup="dialog"
                (click)="expand($event, p)"
              >
                <picture
                  ><source
                    media="(max-width:600px)"
                    [srcset]="'/work-media/' + p.image + '-small.webp'"
                  />
                  <img
                    [src]="'/work-media/' + p.image + '.webp'"
                    [alt]="p.alt"
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
                <span class="place">{{ p.market }}</span
                ><span aria-hidden="true" class="plus"
                  ><svg
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  >
                    <path d="M3 9h12M9 3v12" /></svg
                ></span>
                <h3>{{ p.name }}</h3>
                @if (p.coverage; as c) {
                  <span class="stats">
                    <span
                      ><b>{{ c.keywords }}</b>
                      {{
                        p.id === builderId
                          ? 'Keywords'
                          : p.id === 'bretta-io'
                            ? 'Groups'
                            : 'Service terms'
                      }}</span
                    >
                    <span
                      ><b>{{ c.locations }}</b>
                      {{ p.id === 'bretta-io' ? 'Markets' : 'Locations' }}</span
                    >
                    <span
                      ><b>{{ c.pages.toLocaleString('en-US') }}</b
                      >{{ c.label }}</span
                    >
                  </span>
                } @else {
                  <span class="service">{{ p.technology }}</span>
                }
              </a>
            }
          </div>
        </div>
      </section>
      <bretta-project-popup />
    }
    <div id="pricing">
      <div class="closing" id="contact">
        <h2>What would you like to build?</h2>
        <button #plans (click)="flow.showPricing?.(plans)" aria-haspopup="dialog">Pricing</button>
        <button #talk (click)="flow.showContact?.(talk)" aria-haspopup="dialog">
          Contact Bretta ↗
        </button>
      </div>
    </div>
  `,
  styleUrls: ['./insert.review.css', './closing.css'],
})
export class CommercialInsert {
  readonly mosaic = input(true);
  readonly work = input(false);
  private readonly popup = viewChild(ProjectPopup);
  protected expand(event: MouseEvent, project: Project) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    this.popup()?.open(project, event.currentTarget as HTMLElement);
  }
  protected readonly builderId = builder;
  protected readonly path = workPath;
  protected readonly flow = inject(PricingExperienceCoordinator);
  protected readonly page = inject(SERVICE_PAGE, { optional: true });
  private readonly london = this.page?.slug === flagship;
  private readonly pilot = catalogue.services.find((s) => s.slug === this.page?.slug)?.project;
  private readonly all: WorkId[] = [builder, platform, concrete, pub, grill, menu];
  private readonly matches = this.page
    ? (relationships[this.page.serviceId] ?? [platform, builder, concrete])
    : this.all;
  protected readonly examples = (this.london
    ? [concrete, platform, builder, pub, grill, menu]
    : [...new Set(this.pilot ? [this.pilot, ...this.matches] : this.matches)]
  ).flatMap((id) => projects.filter((p) => p.id === id));
}
