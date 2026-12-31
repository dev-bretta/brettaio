import { InjectionToken } from '@angular/core';
import type { PricingInterestCategory, PricingPresentationConfig } from './pricing.types';

/** Public prototype presentation data only; never use it as checkout authority. */
export const pricingPresentationConfig: PricingPresentationConfig = {
  activeCurrency: 'USD',
  supportedCurrencies: ['USD', 'CAD', 'AUD'],
  billingCadence: 'calendar-month',
  triggerMode: 'automatic',
  automaticThreshold: 0.7,
  oncePerSession: false,
  sessionKey: 'bretta-pricing-prompted-v1',
};

/** Injectable override used to evaluate a manual-only pricing presentation. */
export const manualOnlyPricingConfig: PricingPresentationConfig = {
  ...pricingPresentationConfig,
  triggerMode: 'manual-only',
};

export const PRICING_PRESENTATION = new InjectionToken<PricingPresentationConfig>(
  'Bretta pricing presentation configuration',
  { providedIn: 'root', factory: () => pricingPresentationConfig },
);

export const pricingInterestCategories: readonly {
  value: PricingInterestCategory;
  label: string;
}[] = [
  { value: 'geographic-pages', label: 'Geographic landing pages' },
  { value: 'restaurant-websites', label: 'Restaurant websites' },
  { value: 'restaurant-menus', label: 'Digital menus' },
  { value: 'education', label: 'Technical education' },
  { value: 'mentoring', label: 'Mentoring' },
  { value: 'software-integration', label: 'Software integration' },
  { value: 'website-development', label: 'Website development' },
  { value: 'customer-acquisition', label: 'Customer acquisition' },
  { value: 'custom-software', label: 'Custom software' },
  { value: 'business-intelligence', label: 'Business intelligence' },
  { value: 'workflow-automation', label: 'Workflow automation' },
  { value: 'ai-integration', label: 'AI integration' },
  { value: 'education-mentoring', label: 'Education and mentoring' },
  { value: 'technical-consultation', label: 'Technical consultation' },
  { value: 'custom-concept', label: 'Custom concept' },
  { value: 'general-conversation', label: 'General enquiry' },
];

export function formatPublicMoney(
  amount: number,
  currency: PricingPresentationConfig['activeCurrency'],
): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
