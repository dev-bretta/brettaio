import type { ScrollExperienceFrame } from '../components/home-scroll-experience/scroll-experience.types';

interface PageHead {
  slug: string;
  url: string;
  name: string;
  title: string;
  description: string;
  indexable: boolean;
}

export interface ServicePage extends PageHead {
  adjectiveId: string;
  keywordId: string;
  serviceId: string;
  marketId: string;
  motivation: string;
  narrativeId: string;
  narrativeVersion: string;
  reviewed: boolean;
  legacy: boolean;
  submit: string;
  keyword: string;
  service: string;
  adjective: string;
  city: string;
  province: string;
  location: string;
  region: string;
  brief: string;
  frames: ScrollExperienceFrame[];
}

export const attributionFields = [
  'keyword', 'service', 'adjective', 'city', 'province', 'location', 'region', 'slug', 'url',
  'adjectiveId', 'keywordId', 'serviceId', 'marketId', 'motivation', 'narrativeId', 'narrativeVersion',
] as const;
