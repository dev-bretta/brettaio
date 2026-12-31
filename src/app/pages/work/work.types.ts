export type Industry = 'technology' | 'construction' | 'hospitality';
export type ServiceId =
  | 'web-development'
  | 'web-application-development'
  | 'web-design'
  | 'seo'
  | 'workflow-automation'
  | 'lead-generation'
  | 'website-redesign';
export type WorkId =
  | 'bretta-io'
  | 'enzo-concrete'
  | 'browning-build-group'
  | 'jimbos-pub'
  | 'scores-original-sports-grill'
  | 'restaurant-menu-development';

export interface Project {
  id: WorkId;
  name: string;
  label: string;
  industry: Industry;
  market: string;
  discipline: string;
  service: ServiceId;
  coverage?: { keywords: number; locations: number; pages: number; label: string; note: string };
  socialImage?: string;
  image: string;
  alt: string;
  detail: string;
  detailAlt: string;
  problem: string;
  technology: string;
  website?: string;
  description: string;
  heading: string;
  story: string;
  evidence: readonly [string, string][];
  related: readonly WorkId[];
  demo?: '/restaurants/jimbos-pub' | '/restaurants/scores-original-sports-grill';
  publication: 'review' | 'approved';
}

// The route is an explicit editorial choice. A shared service alone never enables a link.
export interface ServiceLink {
  slug: string;
  marketId: string;
  serviceId: ServiceId;
  title: string;
  project: WorkId;
}
export interface Catalogue {
  loadDining?: import('@angular/router').Route['loadComponent'];
  loadPricing?: () => Promise<import('@angular/core').Type<unknown>>;
  loadGallery?: import('@angular/router').Route['loadComponent'];
  loadComponent?: import('@angular/router').Route['loadComponent'];
  publication: 'review' | 'approved';
  projects: readonly Project[];
  services: readonly ServiceLink[];
}
