import { Component, input, signal } from '@angular/core';
import type { CataloguePage } from '../../site/service-pages';

@Component({
  selector: 'bretta-catalogue',
  template: `
    @let p = page();
    <section
      id="service-details"
      tabindex="-1"
      class="relative z-20 mx-auto max-w-6xl px-6 pt-28 pb-16 text-lg leading-relaxed text-white/80"
    >
      <nav aria-label="Breadcrumb" class="flex flex-wrap gap-x-3 text-sm">
        @for (item of p.crumbs; track item.path) {
          @if ($last) {
            <span aria-current="page">{{ item.name }}</span>
          } @else {
            <a [href]="item.path">{{ item.name }}</a> <span aria-hidden="true">/</span>
          }
        }
      </nav>
      @if (p.kind === 'directory') {
        <h1 class="mt-10 text-4xl font-semibold tracking-tight text-white sm:text-6xl">
          {{ p.name }}
        </h1>
        <p class="mt-6 max-w-3xl">{{ p.description }}</p>
        <p class="mt-4">Based in London, Ontario · Remote projects with Brett Connell</p>
        @if (p.markets) {
          <label for="market" class="mt-10 block font-semibold text-white"
            >Choose your project location</label
          >
          <select
            id="market"
            #market
            class="mt-3 max-w-full rounded-xl border border-white/30 bg-[#07111F] p-3"
            (change)="city.set(market.value)"
          >
            @for (m of p.markets; track m.slug) {
              <option [value]="m.slug" [selected]="m.slug === city()">{{ m.name }}</option>
            }
          </select>
        }
        <div class="mt-12 grid gap-10 md:grid-cols-2">
          @for (group of p.groups; track group.title) {
            <section class="space-y-4 border-t border-white/20 pt-6">
              <h2>{{ group.title }}</h2>
              @if (group.body) {
                <p>{{ group.body }}</p>
              }
              @if (group.prefix) {
                <p>{{ group.method }}</p>
                <h3>How to judge the work</h3>
                <p>{{ group.check }}</p>
                <h3>What affects the quote?</h3>
                <p>{{ group.pricing }}</p>
                <details>
                  <summary>{{ group.objection }}</summary>
                  <p>{{ group.answer }}</p>
                </details>
                <a [href]="'/' + group.prefix + '-' + city() + '-ontario'"
                  >Discuss {{ group.title }}</a
                >
              }
              <ul>
                @for (item of group.links; track item.path) {
                  <li>
                    <a [href]="item.path">{{ item.name }}</a>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      } @else {
        <div class="mt-10 grid gap-12 md:grid-cols-[2fr_1fr]">
          <div class="space-y-5">
            <h2>{{ p.keyword }} project brief</h2>
            <p>{{ p.frames[1].bodyLines?.[0] }}</p>
            <h3>How to check the work</h3>
            <p>{{ p.frames[3].bodyLines?.[0] }}</p>
            <h3>Questions before you commit</h3>
            <details open>
              <summary>What affects the price?</summary>
              <p>{{ p.pricing }}</p>
            </details>
            <details>
              <summary>{{ p.objection }}</summary>
              <p>{{ p.answer }}</p>
            </details>
            <details>
              <summary>Does this need ongoing support?</summary>
              <p>
                Ask for a one-time handover if your team can run the work. For recurring help, agree
                on a four-week work list, a review measure and a spending limit before renewing.
              </p>
            </details>
            <a [href]="'/' + p.slug + '#project-inquiry-panel'" (click)="enquire($event)"
              >Request a scope and estimate</a
            >
          </div>
          <nav aria-label="Related projects" class="space-y-4">
            <h2>Compare options in {{ p.city }}</h2>
            @for (item of p.related; track item.path) {
              <a [href]="item.path">{{ item.name }}</a>
            }
            <a [href]="p.market.path">All services for {{ p.city }}</a>
            @if (p.nearby.length) {
              <h3>{{ p.keyword }} nearby</h3>
              @for (item of p.nearby; track item.path) {
                <a [href]="item.path">{{ item.name }}</a>
              }
            }
            <a href="/locations">Browse Ontario locations</a>
          </nav>
        </div>
      }
    </section>
  `,
  styles: `
    h2 {
      font-size: 1.6rem;
      line-height: 1.25;
      color: white;
      font-weight: 600;
    }
    h3 {
      color: #fea735;
      font-weight: 600;
    }
    summary {
      cursor: pointer;
      font-weight: 600;
      color: white;
      padding-block: 0.5rem;
    }
    a {
      display: block;
      color: #67d9ff;
      text-decoration: underline;
      text-underline-offset: 0.24em;
      padding-block: 0.4rem;
    }
    nav span {
      padding-block: 0.4rem;
    }
    a:hover {
      color: white;
    }
  `,
})
export class Catalogue {
  readonly page = input.required<CataloguePage>();
  protected readonly city = signal('london');

  protected enquire(event: Event) {
    event.preventDefault();
    const panel = document.getElementById('project-inquiry-panel');
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView();
  }
}
