export type PricingCurrency = 'USD' | 'CAD' | 'AUD';
export type PricingTierId = 'essential' | 'growth' | 'enterprise';
export type PricingInterestCategory =
  | 'geographic-pages'
  | 'restaurant-menus'
  | 'restaurant-websites'
  | 'education'
  | 'mentoring'
  | 'software-integration'
  | 'website-development'
  | 'customer-acquisition'
  | 'custom-software'
  | 'business-intelligence'
  | 'workflow-automation'
  | 'ai-integration'
  | 'education-mentoring'
  | 'technical-consultation'
  | 'custom-concept'
  | 'general-conversation';

export interface PublicMoney {
  amount: number;
  currency: PricingCurrency;
}

export type ImplementationFee =
  | { kind: 'fixed'; price: PublicMoney }
  | { kind: 'starting-at'; price: PublicMoney };

export interface PricingTier {
  id: PricingTierId;
  name: string;
  description: string;
  monthly: PublicMoney;
  implementation: ImplementationFee;
  includedFeatures: readonly string[];
  developmentHours: number;
  inherits?: PricingTierId;
  recommended?: boolean;
}

export interface PricingPresentationConfig {
  activeCurrency: PricingCurrency;
  supportedCurrencies: readonly PricingCurrency[];
  billingCadence: 'calendar-month';
  triggerMode: 'automatic' | 'manual-only';
  automaticThreshold: number;
  oncePerSession: boolean;
  sessionKey: string;
}

export type PricingInteractionEvent =
  | 'pricing_viewed'
  | 'pricing_dismissed'
  | 'pricing_package_selected'
  | 'pricing_contact_requested'
  | 'pricing_custom_concept_requested';

export interface PricingInteractionPayload {
  landing_page?: string;
  current_page: string;
  service?: string;
  keyword?: string;
  adjective?: string;
  location?: string;
  campaign_entry?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  pricing_tier?: PricingTierId;
  currency: PricingCurrency;
  shader_experience?: string;
  enquiry_category?: PricingInterestCategory;
}

export type CheckoutCharge = 'implementation' | 'subscription';

/** Future provider port. The server resolves all authoritative amounts and Price IDs. */
export interface CheckoutProvider {
  createCheckout(input: {
    tier: PricingTierId;
    charge: CheckoutCharge;
    currency: PricingCurrency;
  }): Promise<{ checkoutUrl: string }>;
}

export type CaseStudyApproval = 'unreviewed' | 'pending-approval' | 'approved';

export interface CommercialCaseStudyReference {
  id: 'enzo-concrete' | 'browning-build-group';
  projectName: string;
  industry: string | null;
  market: string | null;
  services: readonly string[];
  verifiedCapabilities: readonly string[];
  evidence: readonly string[];
  approvalStatus: CaseStudyApproval;
  internalCaseStudyUrl: string | null;
  approvedExternalUrl: string | null;
}

export interface CommercialCaseStudyRelation {
  serviceId: string;
  caseStudyId: CommercialCaseStudyReference['id'];
}
