import { review, workPaths } from '../../pages/work/work.links';
import type { ServicePage } from '../../site/service-pages';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: [command: string, ...params: unknown[]]) => void;
  }
}

type AnalyticsParams = Record<string, string | number | boolean | undefined>;

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  experience?: string;
  readonly campaign: Record<string, string> = {};

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    // First-party form context only. Never copy the enquiry itself into analytics.
    const path = window.location.pathname.replace(/\/$/, '');
    // Keep the most recent tagged entry across plain links in this tab.
    const query = new URLSearchParams(window.location.search);
    const tags = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    for (const key of tags) {
      const value = query.get(key)?.trim();
      if (value) this.campaign[key] = value.slice(0, 150);
    }
    const first: Record<string, string> = {
      originalLanding: 'https://bretta.io' + window.location.pathname,
      referrer: this.document.referrer ? new URL(this.document.referrer).origin : '',
    };
    for (const [key, value] of Object.entries(this.campaign)) first['first_' + key] = value;
    if (workPaths.includes(path)) this.campaign['workPath'] = path;
    let acquisition = first;
    try {
      if (this.campaign['workPath']) {
        sessionStorage.setItem('brettaWork', path);
      } else if (workPaths.length) {
        const previousWork = sessionStorage.getItem('brettaWork');
        if (previousWork && workPaths.includes(previousWork)) this.campaign['workPath'] = previousWork;
      }
      const original = sessionStorage.getItem('brettaFirstVisit');
      if (original) acquisition = JSON.parse(original);
      else sessionStorage.setItem('brettaFirstVisit', JSON.stringify(first));
      if (tags.some(key => this.campaign[key])) {
        this.campaign['campaign_entry'] = window.location.pathname;
        sessionStorage.setItem('brettaCampaign', JSON.stringify(this.campaign));
      } else {
        const saved = JSON.parse(sessionStorage.getItem('brettaCampaign') ?? '{}');
        for (const key of [...tags, 'campaign_entry']) {
          if (typeof saved[key] === 'string') this.campaign[key] = saved[key].slice(0, 150);
        }
      }
    } catch {
      // Storage can be unavailable. Direct tagged visits still work.
    }

    for (const key of ['originalLanding', 'referrer', ...tags.map(t => 'first_' + t)]) {
      const value = acquisition?.[key];
      if (typeof value === 'string' && value) this.campaign[key] = value.slice(0, 250);
    }

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.trackPageView(event.urlAfterRedirects);
      });
  }

  trackPageView(path: string): void {
    if (!isPlatformBrowser(this.platformId) || !window.gtag) {
      return;
    }

    if (review) return;
    const pageLocation = `${window.location.origin}${path}`;
    const pageTitle = this.title.getTitle() || this.document.title || 'bretta.io';

    window.gtag('event', 'page_view', {
      page_title: pageTitle,
      page_location: pageLocation,
      page_path: path,
    });
  }

  trackCallClick(location: string): void {
    this.trackEvent('select_content', {
      content_type: 'cta',
      content_id: 'call-now',
      cta_label: 'Call now',
      cta_location: location,
      contact_method: 'phone',
    });
  }

  trackEmailClick(location: string): void {
    this.trackEvent('select_content', {
      content_type: 'cta',
      content_id: 'email-now',
      cta_label: 'Email now',
      cta_location: location,
      contact_method: 'email',
    });
  }

  trackLeadGenerated(source = 'project-inquiry', page?: ServicePage | null): void {
    this.trackEvent('generate_lead', {
      form_name: source,
      service: page?.service,
      adjective: page?.adjective,
      service_city: page?.city,
      landing_page: page?.slug,
      adjective_id: page?.adjectiveId,
      keyword_id: page?.keywordId,
      service_id: page?.serviceId,
      market_id: page?.marketId,
      narrative: page?.narrativeId,
      narrative_version: page?.narrativeVersion,
      motivation: page?.motivation,
      shader_selection: this.experience,
    });
  }

  trackEvent(name: string, params: AnalyticsParams = {}): void {
    if (!isPlatformBrowser(this.platformId) || !window.gtag) {
      return;
    }

    if (!review) window.gtag('event', name, params);
  }
}
