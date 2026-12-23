# Brettaio

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.6.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

### Bretta contact verification

Configure a Managed Turnstile widget for the public hostname. The Express process reads
`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` and `TURNSTILE_HOSTNAME` (defaults to
`bretta.io`). Set `NODE_ENV=production` and leave `TURNSTILE_LOCAL_TEST` unset in production.
Keep the secret in the server environment. The modal fetches only the public sitekey
from `GET /api/contact/turnstile` when opened. Allow Cloudflare's challenge script and
iframe from `https://challenges.cloudflare.com` and outbound HTTPS to Siteverify.

Every contact POST requires a fresh `cf-turnstile-response` for action `contact`.
Missing configuration or a verification outage blocks delivery. The verification
timeout is five seconds. The existing SMTP configuration is still required.

On a direct loopback connection, Angular development mode uses the official test
keys when no Turnstile settings are supplied. For standalone Express loopback tests,
set `NODE_ENV=development` and `TURNSTILE_LOCAL_TEST=1` before startup. The official dummy credentials
work only on direct localhost requests without forwarding headers. Cloudflare returns
`example.com` and no action for these keys. Local widget testing still uses the
normal mail path if you submit. Use `node_modules/.bin/vitest run scripts/contact-mail.test.ts`
for mocked SMTP and Siteverify tests. The browser regression command
`npm run content:browser` uses the packaged build and intercepts contact submissions.

To exercise the official test widget, run `node_modules/.bin/ng serve` locally and
`LIVE_WIDGET_TEST=1 node_modules/.bin/vitest run scripts/contact-mail.test.ts` with
Playwright and Chrome available. The test intercepts the form submission, sends it to
a separate loopback Express instance and verifies the real test token with Cloudflare.
Nodemailer remains mocked. Bretta homepage and commercial callbacks require a phone number.

### International callback numbers

The modal loads `phone-editor` on first open. Its native country picker uses
`Intl.DisplayNames`, Unicode flags and the numbering plans in
`libphonenumber-js/max`. Canada is the default. Visitors can enter national
numbers or paste international numbers. Add an extension with `#123`, `x123`
or `ext. 123`. The browser sends `phone` in E.164 format and an optional
`phoneExtension` string of one to six digits, including any leading zeros.

Angular and Express share `src/app/site/contact-phone.ts`. A valid numbering
plan does not establish ownership or reachability. Keep the library metadata
current and run `npm test -- --watch=false` after upgrades. The unit suite
round-trips each region's mobile example in national and international form.
The example data is used only by tests. Keep telephone data out of analytics.
