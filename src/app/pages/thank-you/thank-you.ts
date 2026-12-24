import { Component, DestroyRef, inject, DOCUMENT, ViewEncapsulation } from '@angular/core';
import { labels } from '../../components/lead-form/enquiry';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'bretta-thank-you',
  imports: [RouterLink],
  // The header, action dock and footer live outside this route's component.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './thank-you.css',
  template: `
    <section class="mx-auto w-full max-w-5xl text-white">
      <p class="text-sm font-medium uppercase tracking-[0.28em] text-white/60">
        Enquiry received
      </p>

      <h1 class="max-w-3xl text-balance font-semibold tracking-tight">
        {{ labels.thanks }}
      </h1>

      <p class="max-w-2xl text-white/72">{{ labels.success }}</p>

      <div class="flex flex-wrap items-center">
        <a
          routerLink="/"
          class="rounded-full bg-white text-black transition hover:bg-white/90"
        >
          Back to home
        </a>

        <a
          href="mailto:etc@bretta.io"
          class="rounded-full border border-white/20 transition hover:border-white/40 hover:bg-white/5"
        >
          Email directly
        </a>
      </div>
    </section>
  `,
})
export class ThankYou {
  protected readonly labels = labels;

  constructor() {
    const doc = inject(DOCUMENT);
    const robots = doc.querySelector<HTMLMetaElement>('meta[name="robots"]')!;
    robots.content = 'noindex, follow';
    inject(DestroyRef).onDestroy(() => robots.content = 'index, follow, max-image-preview:large');
  }
}