import { Catalogue } from './catalogue';
import type { CataloguePage } from '../../site/service-pages';
import { ActivatedRoute } from '@angular/router';
import { SERVICE_PAGE, applyServiceHead } from '../../site/service-context';
import { Component, inject } from '@angular/core';

import { HomeScrollExperienceHost } from '../../components/home-scroll-experience/home-scroll-experience-host';
import { LeadForm } from '../../components/lead-form/lead-form';

@Component({
  selector: 'bretta-home',
  imports: [HomeScrollExperienceHost, LeadForm, Catalogue],
  providers: [
    {
      provide: SERVICE_PAGE,
      useFactory: () => {
        const page = inject(ActivatedRoute).snapshot.data['servicePage'] as
          | CataloguePage
          | undefined;
        return page?.kind === 'landing' ? page : null;
      },
    },
  ],
  template: `
    @if (page?.kind !== 'directory') {
      @if (page) {
        <a
          class="fixed right-5 top-5 z-50 rounded-full bg-black/80 px-4 py-3 text-sm text-white"
          [href]="'/' + page.slug + '#service-details'"
          (click)="details($event)"
          >Project details ↓</a
        >
      } @else {
        <h1 class="sr-only">Bretta · Websites, software and coaching by Brett Connell</h1>
      }
      <bretta-home-scroll-experience-host />
    }
    @if (page) {
      <bretta-catalogue [page]="page" />
      @if (page.kind === 'landing') {
        <bretta-lead-form />
      }
    } @else {
      <div class="relative z-20 mt-0 md:-mt-[18vh]">
        @defer (on viewport) {
          <bretta-lead-form />
        } @placeholder {
          <section id="project-inquiry-panel" class="bg-[#14081f] px-6 py-24 lg:px-8">
            <div class="mx-auto max-w-6xl">
              <div
                class="rounded-3xl border border-white/10 bg-[#1b0b2d]/90 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-8 lg:p-10"
              >
                <div class="max-w-3xl">
                  <p class="text-sm font-medium uppercase tracking-[0.28em] text-white/70">
                    Start a conversation
                  </p>

                  <h2
                    class="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl"
                  >
                    Did you want to start a conversation?
                  </h2>

                  <p class="mt-6 max-w-2xl text-lg leading-8 text-white/80">
                    Loading conversation form…
                  </p>
                </div>

                <div class="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div class="h-14 rounded-xl bg-white/5"></div>
                  <div class="h-14 rounded-xl bg-white/5"></div>
                  <div class="h-14 rounded-xl bg-white/5"></div>
                  <div class="h-14 rounded-xl bg-white/5"></div>
                  <div class="h-14 w-56 rounded-full bg-white/10 sm:col-span-2"></div>
                </div>
              </div>
            </div>
          </section>
        }
      </div>
    }
  `,
  styles: [],
})
export class Home {
  protected readonly page = inject(ActivatedRoute).snapshot.data['servicePage'] as
    | CataloguePage
    | undefined;

  constructor() {
    if (this.page) applyServiceHead(this.page);
  }

  protected details(event: Event) {
    event.preventDefault();
    const details = document.getElementById('service-details');
    details?.focus({ preventScroll: true });
    details?.scrollIntoView();
  }
}
