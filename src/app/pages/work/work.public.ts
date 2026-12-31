import editorial from '../../site/london-web.json' with { type: 'json' };
import type { Catalogue, Project } from './work.types';

// This list contains publishable examples only. No client destination is inferred.
type Published = Catalogue & {
  publication: 'approved';
  projects: readonly (Project & {publication: 'approved'})[];
};
export const published: Published = {
  loadDining: () => import('../restaurant/dining').then((m) => m.Dining),
  loadPricing: () => import('../../commercial/pricing-dialog').then((m) => m.PricingDialog),
  loadComponent: () => import('./work').then((m) => m.Work),
  publication: 'approved',
  projects: [
    {
      id: 'bretta-io',
      name: 'Bretta.io',
      label: 'Bretta.io',
      market: 'Digital platform',
      industry: 'technology',
      discipline: 'Web development and customer acquisition',
      service: 'web-development',
      coverage: {
        keywords: 500, locations: 100, pages: 50_000,
        label: 'Advertised pages',
        note: '500 service and keyword groups across 100 markets yield 50,000 pages listed in five commercial sitemaps. A further 3,000 compatibility routes preserve older links. Listings do not measure search indexing, rankings or enquiries.',
      },
      image: 'bretta',
      alt: 'A frame from the interactive Bretta.io shader',
      detail: 'bretta',
      detailAlt: 'Website screens connected across a map at dusk',
      problem: 'How do I connect the work people want with the places I serve?',
      technology: 'Angular · Server rendering · WebGL',
      website: '/',
      publication: 'approved',
      description: 'One platform. Fifty thousand individual web pages.',
      heading: 'One question, in one place.',
      story: 'A contractor looking for a quote form and a restaurant owner planning a mobile menu need different answers. I bring the service, the words each person uses and their market into the page they land on.',
      evidence: [
        ['The right starting point', 'I pair a service with a specific requirement and location. The server sends the relevant narrative and page metadata before the shader starts.'],
        ['From visit to enquiry', 'The original landing page, campaign and service stay with the enquiry as a visitor explores my work and chooses a plan.'],
        ['What I want to measure next', 'I plan to connect qualified enquiries and accepted proposals to their original pages so I can see which services and markets justify more investment.'],
      ],
      related: [],
    },
    {
      id: 'browning-build-group',
      name: 'Browning Build Group',
      label: 'Browning Build Group',
      market: 'Southern Highlands, Australia',
      industry: 'construction',
      discipline: 'Residential construction',
      service: 'web-application-development',
      coverage: {
        keywords: 224,
        locations: 231,
        pages: 50_000,
        label: 'Supported combinations',
        note: '224 phrases across 231 candidate locations allow 51,744 possible pairings. The catalogue supports 50,000 combinations. Candidate locations do not define the builder’s service area.',
      },
      image: 'highlands',
      alt: 'A covered verandah along a Southern Highlands home',
      detail: 'overview',
      detailAlt: 'Aerial view of the roofline and surrounding garden',
      problem: 'Can a builder near me convert my garage?',
      technology: 'Angular · Geographic search',
      publication: 'approved',
      description:
        'I paired specific building needs with local pages, architectural photography and a project enquiry for the Southern Highlands.',
      heading: 'A builder for the job on your street.',
      story:
        'A family extending a home in Mittagong has different questions from someone with a damaged roof truss in Bowral. I start with the job they describe and the town they live in. Then I show them where to take that question.',
      evidence: [
        [
          'The application',
          'The application pairs responsive architectural photography with a local introduction and a project enquiry. Angular brings the service and place together, with a photograph and description for shared links.',
        ],
        [
          'Geographic discovery',
          'The planning catalogue contains 50,000 candidate landing pages. That figure describes possible service and location combinations. This count measures coverage, not search rankings or enquiries.',
        ],
        [
          'Planned automation',
          'A future Wunderbuild connection would pass agreed enquiry details into the estimating workflow. A builder would check each draft before sending it.',
        ],
      ],
      related: [],
    },
    {
      id: 'jimbos-pub',
      name: 'Jimbo’s Pub & Eatery',
      label: 'Jimbo’s Pub',
      market: 'London, Ontario',
      industry: 'hospitality',
      discipline: 'Pub & patio',
      service: 'web-design',
      image: 'patio',
      alt: 'The lights above the outdoor tables at Jimbo’s',
      detail: 'wings',
      detailAlt: 'Sauced wings with celery and a dip',
      problem: 'Where can we get wings and a patio table?',
      technology: 'Angular · Mobile menu',
      publication: 'approved',
      demo: '/restaurants/jimbos-pub',
      description:
        'A London pub landing page that takes visitors from a patio at dusk to the wings menu, opening hours and a call.',
      heading: 'From the patio to the sauce list.',
      story:
        'Someone planning a party needs different information from someone choosing wings on the way home. The same page gives each a place to start, with the pub’s own photography setting the scene.',
      evidence: [
        [
          'Finding a favourite',
          'The menu groups starters, wings and mains into sections. Category links let a guest jump straight to a dish while the daily specials stay in reach.',
        ],
        [
          'Planning a night out',
          'The party room and patio sit alongside the address, hours and directions. A phone action gives guests a way to ask about availability.',
        ],
      ],
      related: ['restaurant-menu-development', 'scores-original-sports-grill'],
    },
    {
      id: 'enzo-concrete',
      name: 'Enzo Concrete',
      label: 'Enzo Concrete',
      market: 'London, Ontario',
      industry: 'construction',
      discipline: 'Concrete contracting',
      service: 'web-development',
      // Public sitemap index and its 15 service maps, checked 31 December 2026.
      coverage: {
        keywords: 15,
        locations: 54,
        pages: 810,
        label: 'Pages in sitemaps',
        note: 'The public sitemaps list a page for each of 15 service terms in 54 London-area locations. These counts describe the listed URLs. Search indexing and enquiries are separate measures.',
      },
      image: 'drive',
      alt: 'Brushed concrete driveway between garden borders',
      detail: 'finish',
      detailAlt: 'A finished concrete surface running alongside a brick home',
      problem: 'Who can replace my driveway in London?',
      technology: 'Responsive web · Enquiry forms',
      publication: 'approved',
      description:
        'London homeowners can compare concrete finishes on real driveways, explore services and ask for a quote.',
      heading: 'What will it look like at my house?',
      story:
        'A homeowner can recognise the scale of their driveway in a photograph long before they know what finish to ask for. The site pairs that visual reference with practical guidance on choosing concrete work.',
      evidence: [
        [
          'Service discovery',
          'The London introduction leads into common project mistakes, a service overview and photographs of completed work. Visitors can compare surfaces in a residential setting.',
        ],
        [
          'The enquiry',
          'The site includes project enquiry forms alongside its service content. A visitor can move from reviewing the work to describing a job in the same visit.',
        ],
        [
          'Where I’d take it next',
          'For a residential installation I’d ask about surface, access and dimensions. I’d start in London, then validate each new service area with the contractor before publishing a local page.',
        ],
      ],
      related: [],
    },
    {
      id: 'scores-original-sports-grill',
      name: 'Score’s Original Sports Grill',
      label: 'Score’s Grill',
      market: 'London, Ontario',
      industry: 'hospitality',
      discipline: 'Sports grill',
      service: 'web-design',
      image: 'nachos',
      alt: 'A platter of loaded nachos with sour cream and salsa',
      detail: 'drinks',
      detailAlt: 'A line of drinks on the bar at Score’s',
      problem: 'What can I pick up for dinner tonight?',
      technology: 'Angular · Menu navigation',
      publication: 'approved',
      demo: '/restaurants/scores-original-sports-grill',
      description:
        'A sports grill menu for browsing daily specials, share plates and drinks on a phone in London, Ontario.',
      heading: 'One table. Several appetites.',
      story:
        'The nachos are for sharing. Lunch might be a wrap, a burger or fish and chips. Photos give the table a starting point, and short category names let each guest take a different route through the menu.',
      evidence: [
        [
          'The specials board',
          'Feature areas bring daily specials and summer beverages forward. The grill’s own branding and food photography carry through to the menu.',
        ],
        [
          'Pickup or a visit',
          'A mobile action area keeps the menu, phone and directions close. Opening hours appear by day, including the shorter Sunday service.',
        ],
      ],
      related: ['restaurant-menu-development', 'jimbos-pub'],
    },
    {
      id: 'restaurant-menu-development',
      name: 'Restaurant menu development',
      label: 'Digital menus',
      market: 'London, Ontario',
      industry: 'hospitality',
      discipline: 'Digital menu design',
      service: 'website-redesign',
      image: 'burger',
      alt: 'A pub burger and fries at Jimbo’s',
      detail: 'fish',
      detailAlt: 'Fish and chips at Score’s Original Sports Grill',
      problem: 'Can I compare dishes without pinching and zooming?',
      technology: 'Angular Signals · Structured menus',
      publication: 'approved',
      description:
        'Two London restaurant menus show how food photography, category links and responsive type work together on a small screen.',
      heading: 'A menu you can read with one hand.',
      story:
        'At the table, a guest might only want the price of one dish. On the way over, they might be deciding where to eat. Both examples use real text for browsing and photographs for appetite.',
      evidence: [
        [
          'Jimbo’s · Start with a craving',
          'Jump from a pub favourite to a menu section. Each dish keeps its description and price together as the type reflows on a narrow screen.',
        ],
        [
          'Score’s · Start with a category',
          'Follow a category link to wraps or dinner entrées. The page keeps directions and calling available without asking guests to leave the menu.',
        ],
      ],
      related: ['jimbos-pub', 'scores-original-sports-grill'],
    },
  ],
  services: [
    {slug:editorial.slug,marketId:'london',serviceId:'web-development',title:'How I scope a London website',project:'enzo-concrete'},
    {slug:'local-seo-london-ontario',marketId:'london',serviceId:'seo',title:'Local SEO for service businesses',project:'enzo-concrete'},
    {slug:'affordable-workflow-automation-london-ontario',marketId:'london',serviceId:'workflow-automation',title:'Planning an enquiry workflow',project:'browning-build-group'},
    {
      slug: 'custom-web-development-london-ontario',
      marketId: 'london',
      serviceId: 'web-development',
      title: 'Custom web development in London',
      project: 'enzo-concrete',
    },
    {
      slug: 'local-lead-generation-london-ontario',
      marketId: 'london',
      serviceId: 'lead-generation',
      title: 'Local lead generation in London',
      project: 'enzo-concrete',
    },
    {
      slug: 'angular-web-application-development-london-ontario',
      marketId: 'london',
      serviceId: 'web-application-development',
      title: 'Angular development in London',
      project: 'browning-build-group',
    },
    {
      slug: 'local-web-design-london-ontario',
      marketId: 'london',
      serviceId: 'web-design',
      title: 'Local web design in London',
      project: 'jimbos-pub',
    },
    {
      slug: 'mobile-first-web-design-london-ontario',
      marketId: 'london',
      serviceId: 'web-design',
      title: 'Mobile-first web design in London',
      project: 'scores-original-sports-grill',
    },
    {
      slug: 'custom-website-redesign-london-ontario',
      marketId: 'london',
      serviceId: 'website-redesign',
      title: 'Website redesign in London',
      project: 'restaurant-menu-development',
    },
  ],
};
