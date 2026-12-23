// Run with npx vitest run scripts/contact-mail.test.ts. The transport never opens a socket.
import { once } from 'node:events';
import { createServer } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';

const sendMail = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('nodemailer', () => ({ createTransport: () => ({ sendMail }) }));
vi.mock('@angular/ssr/node', () => ({
  AngularNodeAppEngine: class {},
  createNodeRequestHandler: (app: unknown) => app,
  isMainModule: () => false,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const config = { sitekey: 'fixture', secret: 'private', hostname: 'bretta.io', action: 'contact' };
const accepted = { success: true, hostname: 'bretta.io', action: 'contact' };
it('checks the hostname, action, timeout, expiry, replay and outage before delivery', async () => {
  const { verifyContact, configuration } = await import('../src/contact-verification');
  const mock = vi.fn();
  vi.stubGlobal('fetch', mock);
  expect(await verifyContact(null, 'token')).toBe('unavailable');
  for (const value of [undefined, '', 123, 'x'.repeat(2049)])
    expect(await verifyContact(config, value)).toBe('invalid');
  expect(mock).not.toHaveBeenCalled();
  for (const [body, expected] of [
    [accepted, 'verified'],
    [{ ...accepted, hostname: 'other.invalid' }, 'invalid'],
    [{ ...accepted, action: 'login' }, 'invalid'],
    [{ 'error-codes': ['invalid-input-response'] }, 'invalid'],
    [{ 'error-codes': ['timeout-or-duplicate'] }, 'expired'],
  ]) {
    mock.mockResolvedValueOnce(Response.json(body));
    expect(await verifyContact(config, 'same-token')).toBe(expected);
  }
  expect(mock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  mock.mockRejectedValueOnce(new DOMException('Timeout', 'TimeoutError'));
  expect(await verifyContact(config, 'token')).toBe('unavailable');
  mock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect(await verifyContact(config, 'token')).toBe('unavailable');
  const req = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { host: 'localhost:4200' },
  } as import('express').Request;
  vi.stubEnv('TURNSTILE_LOCAL_TEST', '1');
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('TURNSTILE_SECRET_KEY', undefined);
  vi.stubEnv('TURNSTILE_SITE_KEY', 'fixture');
  expect(configuration(req)).toBeNull();
  expect(configuration(req, true)).toBeNull();
  vi.stubEnv('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA');
  expect(configuration(req)).toBeNull();
  vi.stubEnv('NODE_ENV', 'development');
  expect(configuration(req)?.hostname).toBe('example.com');
});
it('validates business names and includes the accepted value in the contact email', async () => {
  vi.stubEnv('TURNSTILE_SITE_KEY', 'fixture');
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'private');
  vi.stubEnv('TURNSTILE_HOSTNAME', 'bretta.io');
  vi.stubEnv('NODE_ENV', 'production');
  const native = fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    if (url.startsWith('http://127.0.0.1:')) return native(url, init);
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    const body = init.body as URLSearchParams;
    expect(body.get('secret')).toBe('private');
    expect(body.get('response')).toBe('fixture-token');
    return Response.json(accepted);
  });
  vi.stubEnv('pm_id', undefined);
  vi.stubEnv('SMTP_HOST', 'smtp.invalid');
  vi.stubEnv('SMTP_USER', 'bretta@example.invalid');
  vi.stubEnv('SMTP_PASS', 'test-only');
  const { reqHandler } = await import('../src/server');
  const server = createServer(reqHandler).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/contact';
    const post = async (fields: Record<string, unknown>) =>
      (
        await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'Test Visitor',
            email: 'test@example.invalid',
            message: 'Test',
            'cf-turnstile-response': 'fixture-token',
            ...fields,
          }),
        })
      ).status;
    for (const businessName of ['Injected\nLine', 'X'.repeat(161), 7]) {
      expect(await post({ businessName })).toBe(400);
    }
    expect(sendMail).not.toHaveBeenCalled();
    expect(
      await post({
        businessName: '  Oak & Elm Ltd.  ',
        phone: '+1 (519) 555-0100',
        phoneExtension: '009',
        message: 'Hello <img src=x>',
        slug: 'affordable-web-development-london-ontario',
        experience: 'gratitude',
      }),
    ).toBe(200);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.text).toContain('Business name: Oak & Elm Ltd.\n');
    expect(mail.text).toContain('Phone number: +1 519 555 0100 ext. 009');
    expect(mail.html).toContain('href="tel:+15195550100;ext=009"');
    expect(mail.html).toContain('Oak &amp; Elm Ltd.');
    expect(mail.html).toContain('&lt;img src=x&gt;');
    expect(mail.html).not.toContain('fixture-token');
    expect(mail.text).toContain('experience: gratitude');
    expect(mail.text).toContain('slug: affordable-web-development-london-ontario');
    expect(mail.text).not.toContain('fixture-token');
    expect(mail.replyTo).toBe('test@example.invalid');
    expect(await post({ formName: 'contact', interest: 'existing consumer' })).toBe(200);
    expect(sendMail.mock.calls[1][0].text).toContain('interest: existing consumer');
    expect(await post({})).toBe(429);
    expect(sendMail).toHaveBeenCalledTimes(2);
  } finally {
    server.close();
    vi.unstubAllEnvs();
  }
});

it('blocks delivery at the Express endpoint until verification succeeds', async () => {
  vi.resetModules();
  sendMail.mockClear();
  vi.stubEnv('pm_id', undefined);
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('SMTP_HOST', 'smtp.invalid');
  vi.stubEnv('SMTP_USER', 'test@example.invalid');
  vi.stubEnv('SMTP_PASS', 'fixture');
  vi.stubEnv('TURNSTILE_HOSTNAME', 'bretta.io');
  vi.stubEnv('TURNSTILE_SITE_KEY', 'fixture');
  vi.stubEnv('TURNSTILE_SECRET_KEY', undefined);
  const { reqHandler } = await import('../src/server');
  const server = createServer(reqHandler).listen(0, '127.0.0.1');
  const realFetch = fetch;
  const mock = vi.fn();
  vi.stubGlobal('fetch', mock);
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/contact';
    const post = async (token?: string) =>
      realFetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Visitor',
          email: 'test@example.invalid',
          message: 'Fixture',
          'cf-turnstile-response': token,
        }),
      });
    expect((await post('token')).status).toBe(503);
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'private');
    expect(await (await realFetch(base + '/turnstile')).json()).toEqual({ sitekey: 'fixture' });
    expect((await post()).status).toBe(400);
    expect(mock).not.toHaveBeenCalled();
    mock.mockResolvedValueOnce(Response.json({ ...accepted, action: 'other' }));
    expect((await post('token')).status).toBe(400);
    mock.mockResolvedValueOnce(Response.json({ 'error-codes': ['timeout-or-duplicate'] }));
    expect(await (await post('token')).json()).toEqual({
      ok: false,
      error: 'verification_expired',
    });
    mock.mockRejectedValueOnce(new Error('offline'));
    expect((await post('token')).status).toBe(503);
    expect(sendMail).not.toHaveBeenCalled();
  } finally {
    server.close();
  }
});

it('requires a valid call number for homepage and commercial forms before Siteverify', async () => {
  vi.resetModules();
  sendMail.mockClear();
  vi.stubEnv('pm_id', undefined);
  const { reqHandler } = await import('../src/server');
  const server = createServer(reqHandler).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/contact';
    for (const form of [
      { formName: 'belonging-systems-conversation' },
      { slug: 'affordable-web-development-london-ontario' },
    ]) {
      for (const phone of [undefined, 'abc1234567']) {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            ...form,
            phone,
            name: 'Example',
            email: 'test@example.invalid',
            message: 'Example',
          }),
        });
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ ok: false, error: 'invalid_phone' });
      }
    }
    const malformed = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        formName: 'belonging-systems-conversation',
        phone: '+14165550100',
        phoneExtension: 'xx',
      }),
    });
    expect(await malformed.json()).toEqual({ ok: false, error: 'invalid_phone' });
    expect(sendMail).not.toHaveBeenCalled();
  } finally {
    server.close();
  }
});

// Explicit opt-in. Run against ng serve. Browser POSTs can only reach this mock transport.
it.runIf(process.env['LIVE_WIDGET_TEST'] === '1')(
  'verifies the official local widget through Express with SMTP mocked',
  async () => {
    vi.resetModules();
    sendMail.mockClear();
    vi.stubEnv('pm_id', undefined);
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('TURNSTILE_LOCAL_TEST', '1');
    vi.stubEnv('SMTP_HOST', 'smtp.invalid');
    vi.stubEnv('SMTP_USER', 'test@example.invalid');
    vi.stubEnv('SMTP_PASS', 'test-only');
    const { reqHandler } = await import('../src/server');
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const { chromium } = require(
      require.resolve('playwright-core', { paths: [process.cwd(), '.generated/testing'] }),
    );
    const { globSync } = await import('node:fs');
    const browser = await chromium.launch({
      executablePath:
        process.env['CHROME_PATH'] ||
        globSync(
          process.env['HOME'] +
            '/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell',
        )[0],
      args: ['--enable-unsafe-swiftshader'],
    });
    const server = createServer(reqHandler).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/contact';
    const base = 'http://localhost:4200';
    const slug = 'affordable-web-development-london-ontario';
    try {
      expect(await (await fetch(base + '/api/contact/turnstile')).json()).toEqual({
        sitekey: '1x00000000000000000000AA',
      });
      for (const [width, height] of [
        [1440, 900],
        [1280, 800],
        [1920, 1080],
        [360, 640],
        [390, 844],
        [430, 932],
        [768, 1024],
      ]) {
        const tab = await browser.newPage({
          viewport: { width, height },
          isMobile: width < 900,
          hasTouch: width < 900,
          serviceWorkers: 'block',
        });
        tab.setDefaultTimeout(16000);
        await tab.addInitScript(() => (Math.random = () => 0.1));
        await tab.route('**/*', async (route) => {
          const r = route.request();
          if (r.url() === base + '/api/contact' && r.method() === 'POST') {
            expect(r.postDataJSON()).toMatchObject({
              phone: '+442079460958',
              phoneExtension: '42',
            });
            const response = await fetch(url, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: r.postData(),
            });
            const body = await response.text();
            console.log('Mock delivery', response.status, body);
            return route.fulfill({
              status: response.status,
              contentType: 'application/json',
              body,
            });
          }
          if (
            r.url().startsWith('https://challenges.cloudflare.com/') ||
            (r.url().startsWith(base + '/') && r.method() === 'GET')
          )
            return route.continue();
          return route.fulfill({ status: 204 });
        });
        await tab.goto(base + '/' + slug + '?utm_source=localtest');
        await tab.waitForSelector('canvas');
        await tab.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.8));
        await tab.locator('article button').click();
        await tab.waitForFunction(() => !!window.turnstile?.getResponse());
        // A token can arrive before the widget finishes its visual transition.
        const widget = tab
          .frames()
          .find((frame) => frame.url().startsWith('https://challenges.cloudflare.com/'));
        if (widget)
          await widget
            .getByText(/success/i)
            .first()
            .waitFor({ state: 'visible', timeout: 1800 })
            .catch(() => {});
        console.log(
          'Verified widget',
          width,
          await tab.locator('.content').evaluate((el) => [el.clientHeight, el.scrollHeight]),
        );
        await tab.waitForSelector('#phone-country');
        const example = new Map([
          [360, ['CA', '5195550100']],
          [390, ['AU', '0412345678']],
          [430, ['US', '2025550123']],
          [768, ['GB', '02079460958']],
          [1280, ['AU', '0293744000']],
          [1920, ['CA', '4165550100']],
        ]).get(width);
        if (example) {
          await tab.locator('#phone-country').selectOption(example[0]);
          await tab.locator('#phone').pressSequentially(example[1]);
        }
        await tab.screenshot({ path: '.generated/phone-' + width + '.png' });
        if (width < 900) {
          await tab.locator('button[type=submit]').scrollIntoViewIfNeeded();
          await tab.screenshot({ path: '.generated/phone-bottom-' + width + '.png' });
        }
        if (width === 1440) {
          await tab.locator('#name').fill('Test Visitor');
          await tab.locator('#email').fill('test@example.invalid');
          await tab.locator('#message').fill('Test call request');
          await tab.locator('[type=submit]').click();
          await tab.waitForSelector('#phone[aria-invalid=true]');
          expect(sendMail).not.toHaveBeenCalled();
          await tab.screenshot({ path: '.generated/phone-error.png' });
          await tab.locator('#phone-country').selectOption('GB');
          await tab.locator('#phone').fill('020 7946 0958 ext. 42');
          await tab.screenshot({ path: '.generated/phone-uk.png' });
          await tab.locator('[type=submit]').click();
          await tab.waitForURL(base + '/thank-you');
          expect(sendMail).toHaveBeenCalledTimes(1);
          expect(sendMail.mock.calls[0][0].html).toContain('href="tel:+442079460958;ext=42"');
          const text = sendMail.mock.calls[0][0].text;
          for (const value of [
            'Phone number: +44 20 7946 0958',
            'slug: ' + slug,
            'utm_source: localtest',
            'experience: connection',
          ])
            expect(text).toContain(value);
        }
        await tab.close();
      }
    } finally {
      server.close();
      await browser.close();
    }
  },
  150000,
);
