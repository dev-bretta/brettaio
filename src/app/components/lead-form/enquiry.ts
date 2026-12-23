import type { ServicePage } from '../../site/service-pages';
import content from './enquiry.json';

export const labels = content.common;

export function enquiryFor(page: ServicePage | null) {
  if (!page) return { ...content.home, message: labels.message };
  const family = Object.values(content.families).find((group) =>
    group.services.includes(page.serviceId),
  );
  const overrides: Record<string, Partial<typeof content.home>> = content.overrides;
  // Keep acronyms and product names intact in the service label.
  const service = page.service.replace(/\b[A-Z][a-z]+\b/g, (word, index) =>
    index === 0 || word === 'Power' ? word : word.toLowerCase(),
  );
  return {
    ...content.home,
    ...family,
    ...overrides[page.keywordId],
    heading:
      overrides[page.keywordId]?.heading ??
      page.frames?.[4]?.titleLines.join(' ') ??
      family?.heading ??
      content.home.heading,
    eyebrow: [service, page.location].join(' · '),
    message: page.brief,
  };
}
