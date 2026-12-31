import type { PricingTier } from './pricing.types';
export const pricingTerms =
  'USD per calendar month. Development is limited to the hours shown. Third-party subscriptions and usage are billed separately. Scope and additional hours require agreement.';
const usd = (amount: number) => ({ amount, currency: 'USD' as const });

export const pricingTiers: readonly PricingTier[] = [
  {
    id: 'essential',
    name: 'Essential',
    description: 'A dependable website foundation with a clear way to measure enquiries.',
    monthly: usd(1500),
    implementation: { kind: 'fixed', price: usd(3500) },
    includedFeatures: [
      'Managed website',
      'Core service targeting',
      'Geographic landing architecture',
      'Hosting and maintenance',
      'Enquiry capture',
      'Performance reporting',
    ],
    developmentHours: 3,
  },
  {
    id: 'growth',
    name: 'Growth',
    description: 'A broader acquisition and operations programme around the website.',
    monthly: usd(2500),
    implementation: { kind: 'fixed', price: usd(5000) },
    inherits: 'essential',
    recommended: true,
    includedFeatures: [
      'Expanded geographic acquisition',
      'Website development and optimisation',
      'Workflow automation',
      'Software integration support',
      'Conversion attribution',
      'Performance reporting',
    ],
    developmentHours: 6,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'A tailored software and reporting scope for more complex operations.',
    monthly: usd(4500),
    implementation: { kind: 'starting-at', price: usd(10000) },
    inherits: 'growth',
    includedFeatures: [
      'Custom Angular applications',
      'Advanced software integrations',
      'Business intelligence',
      'Operational automation',
      'Custom acquisition architecture',
    ],
    developmentHours: 12,
  },
];
