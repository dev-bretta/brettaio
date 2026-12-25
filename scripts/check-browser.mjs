import { checkContact } from './check-contact.mjs';
// Optional developer tooling. Resolve Playwright from the workspace or local testing cache.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { writeFileSync, globSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { reqHandler } from '../dist/brettaio/server/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(
  require.resolve('playwright-core', { paths: [process.cwd(), '.generated/testing'] }),
);
process.env.NODE_ENV='development';
process.env.TURNSTILE_LOCAL_TEST='1';
const server = createServer(reqHandler).listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const ids = ['connection', 'gratitude', 'kindness', 'presence', 'systems-belonging'];
const slugs = [
  'affordable-web-development-london-ontario',
  'professional-web-design-toronto-ontario',
  'mobile-first-web-design-london-ontario',
  'reliable-website-maintenance-london-ontario',
];
const report = { checks: [], transfers: [] };
let browser;
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      globSync(
        process.env.HOME +
          '/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell',
      )
        .sort()
        .at(-1),
    args: ['--enable-unsafe-swiftshader'],
  });
  const records = await Promise.all(
    slugs.map(async (slug) => {
      const res = await fetch(base + '/api/commercial/' + slug);
      assert.equal(res.status, 200, slug);
      return res.json();
    }),
  );
  // A short mobile viewport must start the scene before any input, even
  // when the browser has no idle time. Inspect computed styles after hydration.
  const checkInitialScene = async (tab) => {
    await tab.waitForFunction(() => {
      const canvas = document.querySelector('bretta-home canvas');
      return (
        canvas?.clientHeight &&
        canvas.width >= canvas.clientWidth &&
        canvas.height >= canvas.clientHeight
      );
    });
    const state = await tab
      .locator('bretta-scroll-experience-shell section')
      .evaluate((section) => ({
        y: scrollY,
        reading: section.classList.contains('reading'),
        position: getComputedStyle(section.querySelector('.sticky')).position,
        frames: [...section.querySelectorAll('article')].map((el) => getComputedStyle(el).opacity),
      }));
    assert.deepEqual(
      state,
      {
        y: 0,
        reading: false,
        position: 'sticky',
        frames: ['1', '0', '0', '0', '0'],
      },
      tab.url(),
    );
  };
  await checkContact(browser, base, records[0], checkInitialScene);
  for (const width of [360, 390, 1280]) {
    for (const [i, id] of ids.entries()) {
      const tab = await browser.newPage({
        viewport: { width, height: width === 360 ? 640 : 850 },
        isMobile: width < 768,
        hasTouch: width < 768,
        serviceWorkers: 'block',
      });
      tab.setDefaultTimeout(10000);
      const errors = [];
      tab.on('pageerror', (e) => errors.push(e.message));
      tab.on('request', (req) => {
        if (/\.mp4$/i.test(new URL(req.url()).pathname)) errors.push('Unexpected video download');
      });
      tab.on('console', (m) => {
        if (m.type() === 'error' && /NG\d+/.test(m.text())) errors.push(m.text());
      });
      await tab.route('**/*', (r) =>
        r.request().url().includes('challenges.cloudflare.com')?r.fulfill({contentType:'application/javascript',body:'window.turnstile={render(){return "test"},remove(){}}'}):
        r
          .request()
          .url()
          .startsWith(base + '/') && r.request().method() === 'GET'
          ? r.continue()
          : r.abort(),
      );
      // Cover every random branch deterministically without modifying app code.
      await tab.addInitScript((value) => (Math.random = () => value), (i + 0.5) / ids.length);
      if (width === 360) {
        await tab.addInitScript(() => {
          window.requestIdleCallback = () => 0;
        });
      }
      const structure = () =>
        tab
          .locator('bretta-home')
          .evaluate((el) =>
            Array.from(el.querySelectorAll('*'), (n) => [
              n.tagName,
              n.className.toString(),
              n.children.length,
            ]),
          );
      const assertWidth = async () =>
        assert.equal(
          await tab.evaluate(() => document.documentElement.scrollWidth),
          width,
          tab.url(),
        );
      const head = async () =>
        tab.evaluate(() => [
          document.title,
          document.querySelector('link[rel=canonical]').href,
          document.querySelector('meta[name=description]').content,
          document.querySelector('meta[property="og:url"]').content,
        ]);
      const changeRoute = (path) =>
        tab.evaluate((url) => {
          history.pushState({}, '', url);
          window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        }, path);
      const preview = async () =>
        tab.evaluate(() => ({
          social: Array.from(
            document.head.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]'),
            (m) => [m.getAttribute('property') ?? m.name, m.content],
          ).sort(),
          schemas: Array.from(document.head.querySelectorAll('script[type="application/ld+json"]'),
            (s) => JSON.parse(s.textContent)),
        }));
      const navigate = async (record) => {
        await changeRoute(record ? '/' + record.slug : '/');
        await tab.waitForFunction(
          (title) => document.title === title,
          record?.title ?? homeHead[0],
        );
        assert.deepEqual(
          await head(),
          record ? [record.title, record.url, record.description, record.url] : homeHead,
        );
        assert.deepEqual(await preview(), previews.get(record?.slug));
      };
      const previews = new Map();
      const checkTunnel = async (open) => {
        if (id !== 'gratitude') return;
        await tab.waitForFunction((expected) => {
          const gl = document.querySelector('canvas').getContext('webgl');
          const program = gl.getParameter(gl.CURRENT_PROGRAM);
          return gl.getUniform(program, gl.getUniformLocation(program, 'uFullViewport')) === expected;
        }, open);
      };
      let homeHead, before, after;
      for (const record of [null, ...records]) {
        const path = '/' + (record?.slug ?? '');
        const response = await tab.goto(base + path);
        assert.equal(response.status(), 200, path);
        await tab.waitForSelector('bretta-' + id + '-scroll-experience canvas');
        await tab.waitForFunction(() => {
          const gl = document.querySelector('canvas')?.getContext('webgl');
          return gl && gl.getParameter(gl.CURRENT_PROGRAM) && !gl.isContextLost();
        });
        await checkInitialScene(tab);
        const header = await tab.locator('bretta-header nav').evaluate((nav) => {
          const logo = nav.querySelector('img').getBoundingClientRect();
          return {
            background: getComputedStyle(nav, '::before').backgroundImage,
            top: logo.top,
            bottom: nav.getBoundingClientRect().bottom - logo.bottom,
          };
        });
        assert.equal(header.background, 'none');
        if (id === 'gratitude') {
          assert.ok(header.top >= 6 && Math.abs(header.top - header.bottom) < 1, path);
          await checkTunnel(false);
        }
        const hydrated = await preview();
        assert.equal(hydrated.social.filter(([key]) => key.startsWith('og:video')).length, 5);
        const organization = hydrated.schemas
          .flatMap((schema) => schema['@graph'] ?? [])
          .find((item) => item['@type'] === 'Organization');
        assert.equal(organization?.logo, 'https://bretta.io/brand/brettaio-960.webp', path);
        previews.set(record?.slug, hydrated);
        await assertWidth();
        if (!record) {
          homeHead = await head();
          before = await structure();
        } else {
          assert.deepEqual(await head(), [
            record.title,
            record.url,
            record.description,
            record.url,
          ]);
          assert.deepEqual(await structure(), before, path);
          const text = await tab.locator('bretta-home article').allTextContents();
          assert.equal(text.length, 5);
          record.frames.forEach((f, j) => {
            for (const line of [...f.titleLines, ...f.bodyLines]) {
              assert.ok(
                text[j].replace(/\s/g, '').includes(line.replace(/\s/g, '')),
                path + ' frame ' + j,
              );
            }
          });
        }
        if (i === 0) {
          const transfer = await tab.evaluate(() => {
            const entries = ['navigation', 'resource']
              .flatMap((type) => performance.getEntriesByType(type))
              .filter((e) => e.name.startsWith(location.origin + '/'));
            const bytes = (items) => items.reduce((total, e) => total + e.transferSize, 0);
            return {
              totalBytes: bytes(entries),
              documentBytes: bytes(entries.filter((e) => e.entryType === 'navigation')),
              jsBytes: bytes(entries.filter((e) => e.name.endsWith('.js'))),
              requests: entries.length,
            };
          });
          report.transfers.push({ path, width, ...transfer });
        }
        await tab.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.8));
        await tab.locator('article button[aria-haspopup=dialog]').click();
        await tab.waitForSelector('dialog[open] bretta-lead-form textarea');
        await checkTunnel(true);
        assert.equal(
          await tab.locator(
            'bretta-header a:visible, bretta-footer footer:visible, bretta-cta-dock a:visible, bretta-back-to-top button:visible',
          ).count(),
          0,
          path,
        );
        await assertWidth();
        await tab.waitForSelector('#phone-country');
        if (!record) after = await structure();
        else {
          const fields = await tab
            .locator('bretta-lead-form :is(input,textarea,select):visible')
            .evaluateAll((nodes) => nodes.map((n) => n.id));
          assert.deepEqual(fields, ['name','phone-country','phone','email','businessName','website','message']);
          assert.ok((await tab.locator('bretta-lead-form').textContent()).includes(record.brief));
          assert.deepEqual(await structure(), after, path);
        }
        await tab.keyboard.press('Escape');
        await tab.waitForSelector('dialog[open]', { state: 'detached' });
        await checkTunnel(false);
        assert.ok(await tab.locator('bretta-header a').isVisible());
        report.checks.push({ width, id, path });
      }
      await navigate(records[1]);
      await navigate(null);
      await navigate(records[0]);
      if (i === 0 && width === 360) {
        for (const [path, selector] of [
          ['/thank-you', 'bretta-thank-you'],
          ['/restaurants/jimbos-pub', 'bretta-restaurant'],
          ['/restaurants/missing', 'bretta-restaurant'],
        ]) {
          await changeRoute(path);
          await tab.waitForSelector(selector, { state: 'attached' });
          assert.equal(await tab.locator('meta[property^="og:video"]').count(), 0, path);
          await navigate(null);
          await navigate(records[0]);
        }
        // A restaurant as the initial SSR document has no default schema in its head.
        await tab.goto(base + '/restaurants/jimbos-pub');
        await tab.waitForSelector('bretta-restaurant', { state: 'attached' });
        await navigate(records[1]);
        await navigate(null);
      }
      assert.deepEqual(errors, []);
      await tab.close();
    }
  }
  for (const fallback of ['reduced-motion', 'no-webgl']) {
    const tab = await browser.newPage({
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: fallback === 'reduced-motion' ? 'reduce' : 'no-preference',
    });
    await tab.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(base + '/') && route.request().method() === 'GET'
        ? route.continue()
        : route.abort(),
    );
    await tab.addInitScript((disableWebGL) => {
      Math.random = () => 0.1;
      if (!disableWebGL) return;
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl' ? null : original.call(this, type, ...args);
      };
    }, fallback === 'no-webgl');
    await tab.goto(base + '/' + slugs[0]);
    const reading = tab.locator('bretta-connection-scroll-experience section.reading');
    await reading.waitFor();
    assert.equal(await reading.locator('canvas').isVisible(), false);
    assert.deepEqual(
      await reading
        .locator('article')
        .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).opacity)),
      Array(5).fill('1'),
    );
    await reading.locator('button[aria-haspopup=dialog]').click();
    await tab.waitForSelector('dialog[open] textarea');
    await tab.keyboard.press('Escape');
    await tab.waitForSelector('dialog', { state: 'hidden' });
    await tab.evaluate(() => scrollTo(0, 0));
    if (fallback === 'reduced-motion') {
      await tab.emulateMedia({ reducedMotion: 'no-preference' });
      await checkInitialScene(tab);
    }
    await tab.close();
    console.log('PASS', fallback);
  }
  writeFileSync('.generated/browser-report.json', JSON.stringify(report, null, 2));
  console.log('PASS', report.checks.length, 'browser checks', report.transfers);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
  server.closeAllConnections();
}
