import type { ScrollExperienceFrame } from '../components/home-scroll-experience/scroll-experience.types';

export interface ServicePage {
  slug: string;
  url: string;
  name: string;
  title: string;
  description: string;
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
