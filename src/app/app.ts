import {
  Component,
  computed,
  inject,
  afterNextRender,
  ViewContainerRef,
  DestroyRef,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { commercialEnabled } from './pages/work/work.links';
import { catalogue } from './pages/work/work.catalogue';
import { Header } from './components/header/header';
import { Footer } from './components/footer/footer';
import { CtaDock, CtaDockAction } from './components/cta-dock/cta-dock';
import { BackToTop } from './components/button/back-to-top/back-to-top';
import { AnalyticsService } from './core/analytics/analytics.service';

@Component({
  selector: 'bretta-root',
  imports: [RouterOutlet, Header, Footer, CtaDock, BackToTop],
  template: `
    @if (showBrettaChrome()) {
      <bretta-header [path]="currentPath()" />
    }

    <main class="relative z-0 min-h-screen bg-black text-white">
      <router-outlet />
    </main>

    @if (showBrettaChrome() && !restaurant()) {
      <div class="md:hidden">
        <bretta-cta-dock
          [emailHref]="dockEmailHref"
          [smsHref]="dockSmsHref"
          [callHref]="dockCallHref"
          (actionTriggered)="handleDockAction($event)"
        />
      </div>

      <div class="hidden md:block">
        <bretta-back-to-top />
      </div>

      <bretta-footer />
    }
  `,
  styles: [],
})
export class App {
  constructor() {
    const view = inject(ViewContainerRef);
    const destroy = inject(DestroyRef);
    afterNextRender(async () => {
      // The initial NavigationEnd may still be pending during hydration.
      if (catalogue.loadPricing && this.hasChrome(window.location.pathname)) {
        const component = await catalogue.loadPricing();
        if (!destroy.destroyed) view.createComponent(component);
      }
    });
  }
  private readonly analytics = inject(AnalyticsService);
  private readonly router = inject(Router);
  protected readonly currentPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly dockEmailHref = this.buildEmailHref();
  protected readonly dockSmsHref = this.buildSmsHref();
  protected readonly dockCallHref = 'tel:+15195214260';
  protected readonly restaurant = computed(() => this.currentPath().startsWith('/restaurants/'));
  private hasChrome(path: string) {
    if (commercialEnabled && path.startsWith('/restaurants/')) return true;
    return !/^\/(restaurants\/|review(?:[?#]|$))/.test(path);
  }
  protected readonly showBrettaChrome = computed(() => this.hasChrome(this.currentPath()));

  protected handleDockAction(action: CtaDockAction): void {
    switch (action) {
      case 'email':
        this.analytics.trackEmailClick('cta-dock');
        return;

      case 'sms':
        this.trackSmsClick();
        return;

      case 'call':
        this.analytics.trackCallClick('cta-dock');
        return;

      case 'top':
        this.scrollToTop();
        return;
    }
  }

  private scrollToTop(): void {
    if (typeof window === 'undefined') {
      return;
    }

    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }

  private buildEmailHref(): string {
    const subject = encodeURIComponent('Project inquiry — bretta.io');
    const body = encodeURIComponent(
      [
        'Hi bretta.io,',
        '',
        "I'm reaching out about improving our digital presence and commercial performance.",
        '',
        'Company:',
        'Website:',
        'Main problem:',
        'Desired outcome:',
        'Timeline:',
        '',
        'Best,',
      ].join('\n'),
    );

    return `mailto:etc@bretta.io?subject=${subject}&body=${body}`;
  }

  private buildSmsHref(): string {
    const body = encodeURIComponent('Hi Bretta, would love to chat shop about my online presence');

    return `sms:+15195214260?&body=${body}`;
  }

  private trackSmsClick(): void {
    const smsAwareAnalytics = this.analytics as AnalyticsService & {
      trackTextClick?: (source: string) => void;
    };

    smsAwareAnalytics.trackTextClick?.('cta-dock');
  }
}
