// Targeted against ng serve. Only local GETs are allowed through.
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(
  require.resolve('playwright-core', { paths: [process.cwd(), '.generated/testing'] }),
);
const base = 'http://localhost:4200';
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    globSync(
      process.env.HOME +
        '/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell',
    )
      .sort()
      .at(-1),
  ignoreDefaultArgs: ['--hide-scrollbars'],
  args: ['--enable-unsafe-swiftshader', '--disable-features=OverlayScrollbar'],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => {
      const req = route.request();
      if (req.url() === base + '/api/contact/turnstile')
        return route.fulfill({ json: { sitekey: null } });
      if (req.method() === 'GET' && req.url().startsWith(base + '/')) return route.continue();
      return route.fulfill({ status: 204 });
    });
    await page.goto(
      base +
        (mobile ? '/affordable-web-development-london-ontario' : '/') +
        '?utm_source=scroll-test',
    );
    await page.waitForSelector('canvas');
    const url = page.url();
    const scene = () =>
      page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl');
        const program = gl.getParameter(gl.CURRENT_PROGRAM);
        return [
          gl.getUniform(program, gl.getUniformLocation(program, 'iTime')),
          ...Array.from(document.querySelectorAll('article'), (el) => getComputedStyle(el).opacity),
        ];
      });
    const dialog = page.locator('dialog');
    const footer = page.locator('bretta-footer footer');
    const paint = () =>
      page.evaluate(
        () =>
          new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
    const seek = async (f) => {
      await page.evaluate(
        (f) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f),
        f,
      );
      await paint();
    };
    // Observe every opening, including an accidental close/reopen in one frame.
    await page.evaluate(() => {
      const dialog = document.querySelector('dialog');
      window.openings = [];
      new MutationObserver((records) => {
        for (const record of records)
          if (record.oldValue === null)
            window.openings.push(
              document.querySelector('section.reading')
                ? 'reading'
                : getComputedStyle(document.querySelector('footer')).visibility,
            );
      }).observe(dialog, { attributeFilter: ['open'], attributeOldValue: true });
    });
    let count = 0;
    const opened = async () => {
      await page.locator('dialog[open]').waitFor();
      await paint();
      if (await page.locator('section.reading').count()) {
        count++;
        return;
      }
      assert.deepEqual(await page.evaluate(() => window.openings), Array(++count).fill('hidden'));
      assert.equal(await footer.isVisible(), false);
    };
    const closed = async () => {
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => window.openings.length), count);
    };
    const escape = async () => {
      await page.keyboard.press('Escape');
      await closed();
    };
    const wheel = async (delta) => {
      await page.mouse.move(4, 100);
      await page.mouse.wheel(0, delta);
    };
    const client = await page.context().newCDPSession(page);
    const swipe = async (from, to, x) => {
      const start = Date.now() / 1000 - 0.09;
      for (const [type, y, offset] of [
        ['touchStart', from, 0],
        ['touchMove', from + (to - from) * 0.25, 0.015],
        ['touchMove', (from + to) / 2, 0.03],
        ['touchMove', from + (to - from) * 0.75, 0.045],
        ['touchMove', to, 0.06],
        ['touchEnd', null, 0.065],
      ]) {
        await client.send('Input.dispatchTouchEvent', {
          type,
          timestamp: start + offset,
          touchPoints: y ? [{ x, y }] : [],
        });
      }
    };
    await paint();
    const initial = await scene();
    const close = page.getByRole('button', { name: 'Close enquiry' });
    const trigger = page.locator('article button[aria-haspopup=dialog]');
    const returnTop = async () => {
      await page.evaluate(() => {
        window.positions = [];
        window.addEventListener('scroll', () => window.positions.push(scrollY));
      });
      await close.click();
      await closed();
      await page.waitForFunction(() => scrollY === 0);
      await paint();
      assert.equal(page.url(), url);
      assert.equal(await page.locator('bretta-header a').evaluate(el => el.matches(':focus-visible')), false);
      assert.deepEqual(await scene(), initial);
      assert.ok(await page.evaluate(() => window.positions.some((y) => y > 0)), 'smooth return');
      await closed();
    };
    await seek(0.8);
    await closed();
    assert.ok(
      await page
        .locator('article')
        .last()
        .evaluate(
          (el) =>
            getComputedStyle(el).opacity === '1' &&
            getComputedStyle(el.querySelector('button').parentElement).opacity === '1',
        ),
    );
    await seek(1);
    await opened();
    await escape();
    assert.ok(await footer.isVisible());
    await seek(0.92);
    await seek(1);
    await closed();
    for (let i = 0; i < 2; i++) {
      await seek(0.84);
      await seek(0.91);
      await opened();
      await escape();
    }
    if (mobile) {
      await seek(0.75);
      // The finger moves less than the remaining distance. Inertia crosses the boundary.
      const start = await page.evaluate(() => scrollY);
      await swipe(600, 420, 180);
      await opened();
      assert.ok((await page.evaluate(() => scrollY)) > start + 180);
      await swipe(120, 290, 4);
      await closed();
    } else {
      await seek(0.84);
      for (let i = 0; i < 4; i++) {
        await wheel(10);
        await paint();
      }
      await closed();
      for (let i = 0; i < 7; i++) await wheel(12);
      await opened();
      await wheel(-120);
      await closed();
      await seek(0.25);
      await wheel(5000);
      await opened();
      await page.locator('#name').fill('Draft');
      await wheel(-120);
      await paint();
      assert.ok(await dialog.isVisible());
      await returnTop();
      await seek(0.8);
      await trigger.click();
      await opened();
      assert.equal(await page.locator('#name').inputValue(), 'Draft');
      await page.locator('#name').fill('');
      await escape();
      await wheel(1000);
      await paint();
      await closed();
      await seek(0.8);
      await page.keyboard.press('PageDown');
      await opened();
      await escape();
      await seek(0);
      await page.keyboard.press('End');
      await opened();
      await escape();
      await seek(0);
      const gutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
      if (gutter) {
        await page.mouse.move(1440 - gutter / 2, 100);
        await page.mouse.down();
        await page.mouse.move(1440 - gutter / 2, 899);
        await page.mouse.up();
        await opened();
        await escape();
        console.log('PASS scrollbar drag');
      } else console.log('No draggable scrollbar gutter in this browser');
    }
    await seek(0.81);
    await trigger.click();
    await opened();
    if (!mobile) await wheel(-120);
    else await swipe(120, 290, 4);
    await paint();
    assert.ok(await dialog.isVisible());
    await returnTop();
    await seek(1);
    await opened();
    // A CTA must be able to override the return even before its first scroll tick.
    await page.evaluate(() => {
      document.querySelector('dialog header button').click();
      document.querySelector('article button[aria-haspopup=dialog]').click();
    });
    await opened();
    await escape();
    assert.ok(await footer.isVisible());
    if (!mobile) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('section.reading').waitFor();
      await trigger.click();
      await opened();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      assert.ok(await close.evaluate(el => {
        const style = getComputedStyle(el);
        return el.matches(':focus-visible') && style.boxSizing === 'border-box' &&
          parseFloat(style.outlineWidth) > 0 && parseFloat(style.outlineOffset) <= -parseFloat(style.outlineWidth);
      }));
      await page.keyboard.press('Enter');
      assert.ok(await page.locator('bretta-header a').evaluate(el => el.matches(':focus-visible')));
      assert.equal(await page.evaluate(() => scrollY), 0);
      await closed();
    }
    assert.deepEqual(errors, []);
    console.log('PASS', mobile ? 'mobile' : 'desktop', count, 'openings');
    await page.close();
  }
} finally {
  await browser.close();
}
