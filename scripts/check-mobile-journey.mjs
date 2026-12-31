import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(
  require.resolve('playwright-core', { paths: [process.cwd(), '.generated/testing'] }),
);
const { reqHandler } = await import(
  pathToFileURL(resolve(process.env.BRETTA_DIST || 'dist/brettaio', 'server/server.mjs'))
);
const server = createServer(reqHandler).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    globSync(
      process.env.HOME +
        '/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell',
    )
      .sort()
      .at(-1),
  args: ['--enable-unsafe-swiftshader', '--disable-background-networking'],
});
const work = '/work',
  web = '/affordable-web-development-london-ontario',
  workflow = '/affordable-workflow-automation-london-ontario';
const cases = [
  'bretta-io',
  'browning-build-group',
  'enzo-concrete',
  'jimbos-pub',
  'scores-original-sports-grill',
  'restaurant-menu-development',
];
const photos = ['bretta', 'highlands', 'drive', 'patio', 'nachos', 'burger'];
const tests = [
  [360, 640, '/'],
  [375, 667, work],
  [390, 844, web],
  [393, 852, workflow],
  [414, 896, work],
  [430, 932, '/'],
  [768, 1024, work],
];
const errors = [];
const wait = (p, n = 190) => p.waitForTimeout(n);
const y = (p) => p.evaluate(() => scrollY);
const price = 'bretta-pricing dialog[open]',
  form = 'bretta-contact-dialog dialog[open]';
async function page(width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 980,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(4500);
  await p.route('**/*', (r) =>
    r.request().method() !== 'GET'
      ? r.abort()
      : r
            .request()
            .url()
            .startsWith(base + '/')
        ? r.continue()
        : r.fulfill({ body: '', contentType: 'text/javascript' }),
  );
  return p;
}
async function open(p, path) {
  assert.equal((await p.goto(base + path)).status(), 200);
  await p.locator('bretta-pricing').waitFor({ state: 'attached' });
  await p.evaluate(() => document.fonts.ready);
  await wait(p, 330);
  assert.equal(await p.locator('a[href*="-ontario"]').count(), 0, path);
  assert.equal(await p.locator('[rel=canonical]').getAttribute('href'), 'https://bretta.io' + path);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
    false,
    path,
  );
  return p.evaluate(() => {
    const r = document.querySelector('#pricing').getBoundingClientRect();
    return {
      start: Math.round(scrollY + r.top - innerHeight),
      extra:
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--price-read')) ||
        0,
      h: innerHeight,
      end: document.documentElement.scrollHeight - innerHeight,
    };
  });
}
async function wheel(p, target) {
  await p.mouse.move(3, 110);
  await p.mouse.wheel(0, Math.round(target - (await y(p))));
  await wait(p, 280);
}
async function swipe(p, delta, edge = false) {
  const { width, height } = p.viewportSize();
  const c = await p.context().newCDPSession(p);
  const x = edge ? 4 : Math.round(width * 0.51),
    from = delta > 0 ? height - 85 : 95;
  for (let i = 0; i <= 6; i++) {
    await c.send('Input.dispatchTouchEvent', {
      type: !i ? 'touchStart' : i === 6 ? 'touchEnd' : 'touchMove',
      touchPoints: i === 6 ? [] : [{ x, y: from - (delta * i) / 5 }],
    });
    await wait(p, i === 5 ? 138 : 19);
  }
  await c.detach();
  await wait(p, 125);
}
async function verifyCards(p, m, dir = 1) {
  const seen = new Set();
  for (let i = 0; i < 18; i++) {
    const found = await p.evaluate(() => {
      const d = document.querySelector('bretta-pricing dialog[open]');
      if (!d) return [];
      const top = d.querySelector('.bar').getBoundingClientRect().bottom;
      return [...d.querySelectorAll('.plans .price,.plans button,.terms p,.terms button')].flatMap(
        (el, j) => {
          const b = el.getBoundingClientRect();
          return b.y >= top - 1 &&
            b.bottom <= innerHeight &&
            b.left >= 0 &&
            b.right <= innerWidth &&
            el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) &&
            !el.disabled
            ? [j]
            : [];
        },
      );
    });
    for (const j of found) seen.add(j);
    if (seen.size === 8) return;
    assert.notEqual(await p.locator(form).count(), 1, JSON.stringify([...seen]));
    await swipe(p, dir * Math.min(305, Math.round(m.h * 0.35)));
  }
  assert.fail('Missing pricing targets. Visible indices ' + [...seen]);
}
async function close(p, selector) {
  const button = p.locator(selector);
  await button.waitFor();
  const b = await button.boundingBox();
  assert.ok(b.height >= 48 && b.width >= 48, JSON.stringify(b));
  assert.ok(
    await button.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    }),
    selector,
  );
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await wait(p, 340);
  assert.equal(await p.locator('dialog[open],.motion-close').count(), 0, selector);
  assert.ok(
    await p.evaluate(
      () =>
        !document.body.dataset.journey &&
        getComputedStyle(document.documentElement).overflow !== 'clip',
    ),
  );
}
async function steps(p, m) {
  await wheel(p, m.start - 40);
  await swipe(p, Math.floor(m.h * 0.6));
  await verifyCards(p, m);
  const before = await y(p);
  await close(p, price + ' .close');
  assert.ok((await y(p)) < before);
  await swipe(p, -105);
  assert.ok((await y(p)) < m.start - 30);
}
async function matrix() {
  for (const [w, h, path] of tests) {
    const p = await page(w, h);
    try {
      const m = await open(p, path);
      console.log('START', w, path, m.extra);
      assert.ok(m.extra > 0);
      if (path === '/' || path === work || path === web) {
        assert.equal(await p.locator('.tile').count(), 6);
        assert.ok(
          await p
            .locator('.tile')
            .evaluateAll((ns) =>
              ns.every(
                (n) =>
                  [...n.querySelectorAll('h3,.stats,.service')].every(
                    (t) => t.scrollWidth <= t.clientWidth + 1,
                  ) && n.getBoundingClientRect().width > 200,
              ),
            ),
        );
      }
      await steps(p, m);
      console.log('PASS reading', w, path);
    } finally {
      await p.close();
    }
  }
}

async function trigger(p, i) {
  if (await p.locator('.toggle').isVisible()) await p.locator('.toggle').tap();
  await p.locator('#navigation button').nth(i).tap();
  await p.locator(i ? form : price).waitFor();
  await wait(p, 250);
}
async function dismissal() {
  const p = await page(390, 844);
  const m = await open(p, work);
  const go = (t) => wheel(p, m.start + t * m.h + (t > 1.15 ? m.extra : 0));
  for (const t of [0.25, 0.5, 0.75, 1]) {
    await go(t < 1 ? 0.85 * t : 1.08);
    await close(p, t === 1 ? price + ' .close' : '.motion-close');
    console.log('PASS pricing close', t);
  }
  await go(1.08);
  await swipe(p, 365);
  await close(p, price + ' .close');
  await go(1.08);
  await go(1.39);
  await go(1.77);
  await close(p, '.motion-close');
  await go(1.08);
  await go(1.39);
  await go(2.45);
  await close(p, '.motion-close');
  await go(3.08);
  await p.locator('#name').fill('Sample');
  await close(p, form + ' header button');
  await go(3.08);
  assert.equal(await p.locator('#name').inputValue(), 'Sample');
  await p.locator(form + ' button[type=submit]').tap();
  await p.locator('.error').first().waitFor();
  await close(p, form + ' header button');
  await go(3.68);
  await close(p, '.motion-close');
  await go(3);
  await go(2.4);
  await close(p, '.motion-close');
  const pos = await y(p);
  for (const i of [0, 1, 1, 0]) {
    await trigger(p, i);
    if (!i) await swipe(p, 375);
    await close(p, i ? form + ' header button' : price + ' .close');
    assert.ok(Math.abs((await y(p)) - pos) < 3);
    assert.ok(await p.evaluate(() => !!document.activeElement.closest('bretta-header')));
  }
  await trigger(p, 0);
  await p.locator('.plans button').first().tap();
  await close(p, '.motion-close');
  await trigger(p, 1);
  await p.locator(form + ' header button').press('Enter');
  await wait(p);
  assert.equal(await p.locator('dialog[open]').count(), 0);
  await swipe(p, -120);
  assert.ok((await y(p)) < pos - 40);
  console.log('PASS contact, validation, focus, reverse, manual, transition, keyboard');
  await p.close();
}

async function journey() {
  const p = await page(390, 844);
  const m = await open(p, work);
  const touchTo = async (target, edge = false) => {
    for (let i = 0; i < 26; i++) {
      const d = target - (await y(p));
      if (Math.abs(d) < 23) return;
      await swipe(p, Math.sign(d) * Math.min(m.h - 200, Math.abs(d) + 15), edge);
    }
    assert.fail('Touch did not reach ' + target + ' current ' + (await y(p)));
  };
  const t = (n) => m.start + m.h * n + (n > 1.15 ? m.extra : 0);
  for (let i = 1; i <= 3; i++) {
    await touchTo(m.start - 10);
    await touchTo(t(0.5));
    assert.ok(await p.locator('.motion-close').isVisible());
    await touchTo(t(1.04));
    await verifyCards(p, m);
    await touchTo(t(1.82));
    await touchTo(t(2.43));
    await touchTo(t(3), true);
    assert.ok(await p.locator(form).isVisible());
    await touchTo(m.end, true);
    assert.equal(await p.locator('dialog[open]').count(), 0);
    const box = await p.locator('.closing h2').boundingBox();
    assert.ok(box.y > 0 && box.y + box.height < m.h);
    assert.ok(
      await p
        .locator('bretta-footer p')
        .first()
        .evaluate((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.bottom < innerHeight &&
            Math.abs(r.x + r.width / 2 - innerWidth / 2) < 1 &&
            getComputedStyle(n).textAlign === 'center'
          );
        }),
    );
    await touchTo(t(3.08), true);
    assert.ok(await p.locator(form).isVisible());
    await touchTo(t(1.89), true);
    await touchTo(t(1.36), true);
    await verifyCards(p, m, -1);
    await touchTo(0);
    assert.equal(await p.locator('dialog[open],.motion-close').count(), 0);
    console.log('PASS full touch round trip', i);
  }
  await p.close();
}
async function desktop() {
  for (const [w, h] of [
    [1440, 900],
    [1920, 1080],
  ]) {
    const p = await page(w, h);
    for (const path of ['/', work]) {
      const m = await open(p, path);
      await wheel(
        p,
        await p
          .locator('#selected-work')
          .evaluate((n) => n.offsetHeight && scrollY + n.getBoundingClientRect().top),
      );
      const boxes = await p.locator('.tile').evaluateAll((ns) =>
        ns.map((n) => {
          const b = n.getBoundingClientRect();
          return [
            b.x,
            b.y,
            b.bottom,
            [...n.querySelectorAll('.stats,h3')].every(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            ),
          ];
        }),
      );
      assert.ok(
        boxes.length === 6 &&
          boxes[0][1] === boxes[2][1] &&
          boxes[3][1] === boxes[5][1] &&
          boxes.every((b) => b[3]),
        JSON.stringify(boxes),
      );
      await wheel(p, m.start + 1.08 * h);
      const cards = await p.locator(price + ' section').evaluateAll((ns) =>
        ns.map((n) => {
          const r = n.getBoundingClientRect();
          return [r.x, r.y, r.right, r.bottom, Math.round(r.height)];
        }),
      );
      if (w === 1440)
        assert.deepEqual(
          cards.map((c) => c[4]),
          [499, 567, 499],
        );
      const [a, b, c] = cards;
      assert.ok(
        Math.abs(a[2] - b[0] - (b[2] - c[0])) < 1 &&
          a[2] - b[0] >= 24 &&
          a[1] - b[1] === 34 &&
          b[3] - c[3] === 34,
      );
      await wheel(p, m.start + h * 3.06);
      assert.equal(
        await p
          .locator(form)
          .evaluate((d) =>
            Math.max(
              ...[d, ...d.querySelectorAll('.content,form')].map(
                (n) => n.scrollHeight - n.clientHeight,
              ),
            ),
          ),
        0,
      );
      await wheel(p, m.end);
      await wheel(p, m.start + h * 3);
      await wheel(p, m.start + h * 1.1);
      await close(p, price + ' .close');
      console.log('PASS desktop', path, w);
    }
    await p.close();
  }
}

async function isolation() {
  const p = await page(393, 852);
  let payload;
  await p.route(base + '/api/contact/turnstile', (r) =>
    r.fulfill({ json: { sitekey: 'layout-only' } }),
  );
  await p.route('https://challenges.cloudflare.com/**', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile={render(el,opts){setTimeout(()=>{opts.callback('synthetic-layout-only');el.dataset.mockReady='yes'},60);return 'layout'},remove(){}}`,
    }),
  );
  await p.route(base + '/api/contact', (r) => {
    payload = r.request().postDataJSON();
    return r.fulfill({ json: { ok: true } });
  });
  for (const i of [1, 2, 0, 3, 4, 5, 1]) {
    const id = cases[i],
      path = work + '/' + id;
    const m = await open(p, path);
    const summary = await p.evaluate(() => ({
      id: document.querySelector('article.portfolio').dataset.project,
      body: document.querySelector('.portfolio').innerText,
      hero: document.querySelector('.cover img').currentSrc,
      social: document.querySelector('meta[property="og:image"]').content,
      title: document.title,
      heading: document.querySelector('h1').innerText,
    }));
    assert.equal(summary.id, id);
    assert.ok(
      summary.hero.endsWith(photos[i] + '-small.webp') &&
        summary.social.endsWith(photos[i] + '-social.webp'),
    );
    assert.ok(summary.title.startsWith(summary.heading));
    if (i !== 5)
      for (const [j, name] of [
        'Bretta.io',
        'Browning Build Group',
        'Enzo Concrete',
        'Jimbo’s Pub',
        'Score’s Original',
        'Restaurant menu development',
      ].entries()) {
        if (i !== j && j !== 0) assert.ok(!summary.body.includes(name), name);
      }
    await wheel(p, m.start + 1.08 * m.h);
    await p.locator(price).waitFor();
    await swipe(p, 340);
    await p.locator('.plans .recommended button').tap();
    await p.locator(form).waitFor();
    await p.locator('[data-mock-ready]').waitFor({ state: 'attached' });
    await p.locator('#name').fill('Example');
    await p.locator('#phone').fill('5195550123');
    await p.locator('#email').fill('sample@example.invalid');
    await p.locator('#message').fill('Please discuss a website like this example.');
    payload = undefined;
    await p.locator(form + ' button[type=submit]').tap();
    await p.waitForURL('**/thank-you');
    assert.equal(payload?.example_project, id);
    assert.equal(payload.workPath, path);
    assert.equal(payload.pricingTier, 'growth');
    console.log('PASS case and intercepted attribution', id);
  }
  await p.close();
}
try {
  const task = process.argv[2];
  for (const test of [matrix, dismissal, desktop, journey, isolation])
    if (!task || task === test.name) await test();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
