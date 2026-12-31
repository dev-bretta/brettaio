import { JourneyMotion } from './journey-motion';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AnalyticsService } from '../core/analytics/analytics.service';
import type { ServicePage } from '../site/service-pages';
import { PRICING_PRESENTATION, pricingInterestCategories } from './pricing.config';
import type {
  PricingCurrency,
  PricingInteractionEvent,
  PricingInteractionPayload,
  PricingInterestCategory,
  PricingTierId,
} from './pricing.types';

export type PricingExperienceState =
  | 'idle'
  | 'pricing-available'
  | 'pricing-open'
  | 'pricing-dismissed'
  | 'plan-selected'
  | 'contact-open'
  | 'contact-dismissed';

const selectionStorageKey = 'bretta-pricing-selection-v1';
const tiers: readonly PricingTierId[] = ['essential', 'growth', 'enterprise'];
const interests = pricingInterestCategories.map((i) => i.value);

@Injectable({ providedIn: 'root' })
export class PricingExperienceCoordinator {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly analytics = inject(AnalyticsService);
  private readonly router = inject(Router);
  readonly config = inject(PRICING_PRESENTATION);

  readonly state = signal<PricingExperienceState>('idle');
  readonly available = signal(false);
  readonly selectedTier = signal<PricingTierId | null>(this.readSelection().tier);
  readonly selectedInterest = signal<PricingInterestCategory>(this.readSelection().interest);
  readonly currency = signal<PricingCurrency>(this.config.activeCurrency);
  readonly motion = inject(JourneyMotion);
  entryPoint = 'contact';

  readonly interests = pricingInterestCategories;
  readonly project = signal<string | null>(null);
  showPricing?: (trigger?: HTMLElement) => void;
  showContact?: (trigger?: HTMLElement) => void;
  private lastDismissal = 0;

  canOpen() {
    return (
      !document.querySelector('dialog[open]') &&
      this.state() !== 'pricing-open' &&
      this.state() !== 'contact-open'
    );
  }
  canPrompt() {
    return (
      this.canOpen() &&
      Date.now() - this.lastDismissal > 720 &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  makeAvailable(): void {
    this.available.set(true);
    if (this.state() === 'idle') this.state.set('pricing-available');
  }

  automaticSectionPassed(scrollSurface = false): boolean {
    if (
      !this.available() ||
      this.config.triggerMode !== 'automatic' ||
      (!scrollSurface && !this.canPrompt()) ||
      this.state() === 'pricing-open' ||
      this.state() === 'contact-open'
    ) {
      return false;
    }

    this.state.set('pricing-open');
    this.track('pricing_viewed');
    return true;
  }

  openManually(): boolean {
    if (!this.available() || this.state() === 'pricing-open' || this.state() === 'contact-open') {
      return false;
    }

    this.state.set('pricing-open');
    this.track('pricing_viewed');
    return true;
  }

  dismissPricing(): void {
    this.motion.dismiss('pricing');
    this.lastDismissal = Date.now();

    if (this.state() === 'pricing-open') this.state.set('pricing-dismissed');
    this.track('pricing_dismissed');
  }

  selectPlan(tier: PricingTierId): void {
    this.selectedTier.set(tier);
    this.selectedInterest.set('general-conversation');
    this.state.set('plan-selected');
    this.persistSelection();
    this.track('pricing_package_selected', { tier, category: this.selectedInterest() });
  }

  requestCustomConcept(category: 'custom-concept' | 'education-mentoring'): void {
    this.selectedTier.set(null);
    this.selectedInterest.set(category);
    this.persistSelection();
    this.track('pricing_custom_concept_requested', { category });
  }

  requestContact(category: PricingInterestCategory): void {
    this.selectedInterest.set(category);
    this.persistSelection();
    this.track('pricing_contact_requested', { tier: this.selectedTier() ?? undefined, category });
  }

  contactOpened(): void {
    this.state.set('contact-open');
  }

  contactDismissed(): void {
    this.lastDismissal = Date.now();
    this.motion.dismiss('contact');
    this.state.set('contact-dismissed');
  }

  setInterest(category: PricingInterestCategory): void {
    this.selectedInterest.set(category);
    this.persistSelection();
  }

  private track(
    event: PricingInteractionEvent,
    extra: { tier?: PricingTierId; category?: PricingInterestCategory } = {},
  ): void {
    const page = this.currentServicePage();
    const campaign = this.analytics.campaign;
    const payload: PricingInteractionPayload = {
      landing_page: campaign['originalLanding'],
      current_page: this.router.url.split('?')[0],
      service: page?.service,
      keyword: page?.keyword,
      adjective: page?.adjective,
      location: page?.location,
      campaign_entry: campaign['campaign_entry'],
      utm_source: campaign['utm_source'],
      utm_medium: campaign['utm_medium'],
      utm_campaign: campaign['utm_campaign'],
      utm_content: campaign['utm_content'],
      utm_term: campaign['utm_term'],
      pricing_tier: extra.tier ?? this.selectedTier() ?? undefined,
      currency: this.currency(),
      shader_experience: this.analytics.experience,
      enquiry_category: extra.category ?? this.selectedInterest(),
    };
    this.analytics.trackEvent(event, { ...payload });
  }

  private currentServicePage(): ServicePage | undefined {
    const path = this.router.url.split('?')[0].replace(/^\//, '');
    if (!path) return undefined;
    const current = this.router.routerState.snapshot.root;
    const queue = [current];
    while (queue.length) {
      const node = queue.shift()!;
      const page = node.data['servicePage'] as ServicePage | undefined;
      if (page?.slug === path) return page;
      queue.push(...node.children);
    }
    return undefined;
  }

  private readSelection(): {
    tier: PricingTierId | null;
    interest: PricingInterestCategory;
  } {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return { tier: null, interest: 'general-conversation' };
    }
    try {
      const stored = JSON.parse(window.sessionStorage.getItem(selectionStorageKey) ?? '{}') as {
        tier?: unknown;
        interest?: unknown;
      };
      return {
        tier: tiers.includes(stored.tier as PricingTierId) ? (stored.tier as PricingTierId) : null,
        interest: interests.includes(stored.interest as PricingInterestCategory)
          ? (stored.interest as PricingInterestCategory)
          : 'general-conversation',
      };
    } catch {
      return { tier: null, interest: 'general-conversation' };
    }
  }

  private persistSelection(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      window.sessionStorage.setItem(
        selectionStorageKey,
        JSON.stringify({ tier: this.selectedTier(), interest: this.selectedInterest() }),
      );
    } catch {
      // In-memory selection remains available if storage is blocked.
    }
  }
}
