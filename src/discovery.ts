import services from '../scripts/service-content.json';
// One public catalogue drives the manifest, Markdown index and skill documents.
const origin = 'https://bretta.io';
const skills = [
  {
    name: 'website-brief',
    title: 'Website strategy and customer enquiries',
    description:
      'Prepare a website brief that connects a service, location and audience to a measurable enquiry goal.',
    queries: [
      'How should I brief a developer on a website redesign?',
      'How can my trade business get more qualified quote requests?',
      'Which pages do I need for the areas I actually serve?',
    ],
    steps: `Ask for the main service, actual service area, ideal customer and desired action.
If the owner provides a public URL, distinguish observed facts from assumptions.

Draft a one-page brief:
1. Describe the customer problem and the specific job the business wants to win.
2. Map the visitor journey from search to service page to call or quote request.
3. List three questions the page should answer and evidence the owner can supply.
4. Propose one primary action and the minimum form fields needed to qualify the job.
5. Define how to measure qualified enquiries by landing page, source and service.

For a restaurant, check whether visitors can find the current menu, hours and
booking link from a phone. Record the current baseline as unknown if unavailable.`,
  },
  {
    name: 'reporting-plan',
    title: 'Business intelligence and dashboard planning',
    description:
      'Turn recurring spreadsheet reports into a dashboard plan with metric definitions, data sources and quality checks.',
    queries: [
      'How can I replace weekly spreadsheet reports with a dashboard?',
      'How should I measure which enquiries become paying customers?',
    ],
    steps: `Ask what decision the report supports, who owns that decision, how often it
is made and which systems record the relevant events. Ask for field names only.

Return a dashboard specification:
1. Name the decision, owner, reporting period and required refresh frequency.
2. For each metric specify the formula, grain, source, exclusions and data owner.
3. Identify the keys that join systems and any risks of counting a record twice.
4. Propose a reconciliation check and an alert for missing or late data.
5. Describe a first dashboard view and one action the owner can take from it.

Example: for a quote win rate, define the cohort and count distinct accepted
quotes over distinct eligible quotes. Show no data when the denominator is zero.`,
  },
  {
    name: 'automation-review',
    title: 'Workflow automation assessment',
    description:
      'Identify a repetitive business task suitable for automation and design a small pilot with human oversight.',
    queries: [
      'Which manual business process should I automate first?',
      'How can I reduce duplicate entry between my forms and reporting system?',
    ],
    steps: `Ask for the trigger, inputs, handoffs, frequency, exceptions and cost of errors.
Use a fictional example if the process involves confidential information.

Return a pilot plan:
1. Map the current steps and identify where someone retypes or checks information.
2. Compare candidate tasks by frequency, effort, error risk and reversibility.
3. Choose one task. Specify the input, validation, duplicate handling and output.
4. Define a human review step, failure notification and manual fallback.
5. Compare time per task and correction rate before and after the pilot.

Example: preview a weekly summary from sample enquiry records. Flag duplicates
for review before any change to the source system.`,
  },
];

const families = [...new Set(services.map((o) => o.service))];
const guides = families.map((name) => {
  const url = origin + '/services-' + name.toLowerCase().replaceAll(' ', '-') + '-ontario';
  const options = services.filter((o) => o.service === name).map((o) => o.adjective + ' ' + name);
  return '- [' + name + '](' + url + ') — ' + options.join(', ');
});
const catalogue = skills.map((skill) => ({
  ...skill,
  path: '/skills/' + skill.name + '/SKILL.md',
}));

const summary = `# Bretta.io

> Bretta is based in London, Ontario, Canada. Brett Connell helps businesses build websites and custom software, connect their data and automate recurring work.

Compare [services](https://bretta.io/services) and [Ontario project locations](https://bretta.io/locations). Service areas describe remote availability, not branch offices.

## Services

${guides.join('\n')}

## Project planning guides

${catalogue.map((item) => '- [' + item.title + '](' + origin + item.path + '): ' + item.description).join('\n')}

## Contact

- [Contact Brett at Bretta.io](https://bretta.io/): Describe your business, location, current challenge and the outcome you want to measure.
`;

function guideFor(index: number) {
  const family = families[index];
  if (
    [
      'Business Intelligence',
      'Dashboard Development',
      'Marketing Analytics',
      'Conversion Tracking',
    ].includes(family)
  )
    return 'reporting-plan';
  if (
    [
      'Workflow Automation',
      'Data Integration',
      'Web Application Development',
      'Email Marketing',
    ].includes(family)
  )
    return 'automation-review';
  return 'website-brief';
}

const manifest = {
  entries: catalogue.map((item) => ({
    identifier: 'urn:air:bretta.io:skill:' + item.name,
    displayName: item.title,
    type: 'application/ai-skill+md',
    url: origin + item.path,
    description:
      item.description +
      ' Covers ' +
      families.filter((_, i) => guideFor(i) === item.name).join(', ') +
      '.',
    representativeQueries: item.queries,
  })),
};

export const discoveryFiles = [
  { path: '/llms.txt', contentType: 'text/plain', body: summary },
  {
    path: '/.well-known/ard.json',
    contentType: 'application/json',
    body: JSON.stringify(manifest),
  },
  ...catalogue.map((item) => ({
    path: item.path,
    contentType: 'text/markdown',
    body: `---
name: ${item.name}
description: ${JSON.stringify(item.description)}
---

# ${item.title}

${item.steps}

## Compare relevant services

${guides.filter((_, i) => guideFor(i) === item.name).join('\n')}

Ask whether the owner needs a single handover or recurring four-week reviews.
Document the baseline, qualified enquiries and eventual wins separately.

Use public or fictional information only. Never request credentials or personal
customer records. Label assumptions. Do not invent results, submit forms or
contact anyone. Return the plan to the owner for review.
`,
  })),
];
