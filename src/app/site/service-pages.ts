import type { ScrollExperienceFrame } from '../components/home-scroll-experience/scroll-experience.types';

export interface SiteLink {
  path: string;
  name: string;
}

interface PageHead {
  slug: string;
  url: string;
  name: string;
  title: string;
  description: string;
  indexable: boolean;
  crumbs: SiteLink[];
}

export interface DirectoryPage extends PageHead {
  kind: 'directory';
  service?: string;
  city?: string;
  markets?: { name: string; slug: string }[];
  groups: {
    title: string;
    links: SiteLink[];
    body?: string;
    method?: string;
    check?: string;
    pricing?: string;
    objection?: string;
    answer?: string;
    prefix?: string;
  }[];
}

export interface ServicePage extends PageHead {
  kind: 'landing';
  keyword: string;
  service: string;
  adjective: string;
  city: string;
  province: string;
  location: string;
  region: string;
  brief: string;
  frames: ScrollExperienceFrame[];
  pricing: string;
  objection: string;
  answer: string;
  related: SiteLink[];
  nearby: SiteLink[];
  market: SiteLink;
}

export type CataloguePage = ServicePage | DirectoryPage;
