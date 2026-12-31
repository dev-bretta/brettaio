import editorial from './london-web.json';

export const flagship = editorial.slug;
export const seo = 'local-seo-london-ontario';
export const automation = 'affordable-workflow-automation-london-ontario';
const website = { href: '/' + flagship, label: 'London website costs' };
export function londonLinks(slug?: string) {
  switch (slug) {
    case flagship:
      return [
        { href: '/' + seo, label: 'Local SEO' },
        { href: '/' + automation, label: 'Automating follow-up' },
      ];
    case undefined:
    case seo:
    case automation:
      return [website];
    default:
      return [];
  }
}
