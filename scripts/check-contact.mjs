import assert from 'node:assert/strict';

// Drive wheel and touch through Chromium's input pipeline, including when the
// document is locked. No requests except local reads may reach the server.
export async function checkContact(browser, base, london, checkInitialScene) {
  const examples = [
    'custom-business-intelligence-ottawa-ontario',
    'reliable-website-maintenance-london-ontario',
    'local-seo-toronto-ontario',
    'custom-workflow-automation-windsor-ontario',
    'professional-web-design-toronto-ontario',
    'professional-digital-marketing-hamilton-ontario',
    'custom-business-intelligence-ottawa-ontario',
  ];
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    const slug = examples.shift();
    const sample = await (await fetch(base + '/api/commercial/' + slug)).json();
    for (const record of [london, null, sample]) {
      const mobile = width < 1000;
      const path = record ? '/' + record.slug : '/';
      const tab = await browser.newPage({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
        serviceWorkers: 'block',
      });
      tab.setDefaultTimeout(5000);
      const errors = [];
      tab.on('pageerror', (e) => errors.push(e.message));
      tab.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      const requests = [];
      const response = Promise.withResolvers();
      await tab.route('**/*', async (route) => {
        const req = route.request();
        if (req.url() === 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
          return route.fulfill({
            contentType: 'application/javascript',
            body: `
          window.turnstile={
            render(el,options){
              if(options.action!=='contact'||options.sitekey!=='1x00000000000000000000AA')throw Error('Widget configuration');
              this.el=el;this.options=options;
              el.innerHTML='<div style="max-width:100%;width:300px;background:#222;border:1px solid #666;color:white;font:14px system-ui;display:flex;align-items:center;justify-content:space-around;height:'+(options.size==='compact'?140:65)+'px"><span>✓ Verified</span><small>Turnstile · test fixture</small></div>';
              this.reset();return 'fixture'
            },
            reset(){this.options.callback('XXXX.DUMMY.TOKEN.XXXX')},
            remove(){this.el.replaceChildren()}
          }`,
          });

        if (req.url() === base + '/api/contact' && req.method() === 'POST') {
          requests.push(req.postDataJSON());
          await response.promise;
          return route.fulfill({ json: { ok: true } });
        }
        if (req.method() === 'GET' && req.url().startsWith(base + '/')) return route.continue();
        if (!req.url().startsWith(base + '/')) return route.fulfill({ status: 204, body: '' });
        return route.abort();
      });
      await tab.addInitScript(() => (Math.random = () => 0.1));
      const client = await tab.context().newCDPSession(tab);
      const gesture = async (delta, x = 6, y = 160) => {
        if (!mobile) {
          await tab.mouse.move(x, y);
          await tab.mouse.wheel(0, delta);
        } else {
          // End with the finger stationary so Chromium does not fling into the next keyboard check.
          const start = Date.now() / 1000 - 0.3;
          const send = (type, y, seconds) =>
            client.send('Input.dispatchTouchEvent', {
              type,
              timestamp: start + seconds,
              touchPoints: y ? [{ x, y }] : [],
            });
          await send('touchStart', y, 0);
          await send('touchMove', y - delta / 2, 0.07);
          await send('touchMove', y - delta, 0.14);
          await send('touchMove', y - delta, 0.28);
          await send('touchEnd', undefined, 0.3);
        }
        await paint();
      };
      const paint = () =>
        tab.evaluate(
          () =>
            new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        );
      const shot = async (stage) => {
        if (process.argv.includes('--no-screenshots')) return;
        await tab.screenshot({
          path:
            '.generated/phase2e-contact-' +
            (record === sample ? record.serviceId : record ? 'london' : 'home') +
            '-' +
            width +
            '-' +
            stage +
            '.png',
          animations: 'disabled',
        });
      };
      const dialog = tab.locator('dialog[open]');
      const trigger = tab.locator('article button[aria-haspopup=dialog]');
      const close = tab.getByRole('button', { name: 'Close enquiry' });
      const waitOpen = async () => {
        await dialog.locator('textarea').waitFor();
        await dialog.locator('#phone-country').waitFor();
        assert.equal(await close.evaluate((el) => el === document.activeElement), true);
        assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
        const box = await dialog.boundingBox();
        assert.ok(Math.abs(box.y * 2 + box.height - height) < 1);
        assert.ok(Math.abs(box.x * 2 + box.width - width) < 1);
        if (width >= 900) assert.ok(Math.min(box.x, box.y) >= 32);
      };
      const waitClosed = async () => {
        await tab.locator('dialog').waitFor({ state: 'hidden' });
        assert.equal(await dialog.count(), 0);
      };
      const seek = async (fraction, i) => {
        await tab.evaluate(
          (f) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f),
          fraction,
        );
        await tab.waitForFunction(
          (i) => getComputedStyle(document.querySelectorAll('article')[i]).opacity === '1',
          i,
        );
        await paint();
      };
      console.log('Checking contact', width, path);
      await tab.goto(base + '/?utm_source=original&utm_campaign=launch', {
        referer: 'https://example.org/ref',
      });
      await tab.waitForSelector('bretta-connection-scroll-experience canvas');
      const initial = await tab.goto(
        base + path + '?utm_source=current&utm_medium=search&utm_campaign=local',
      );
      const html = await initial.text();
      assert.equal((html.match(/<article\b/g) ?? []).length, 5);
      assert.ok(html.includes('rel="canonical" href="https://bretta.io' + path + '"'));
      assert.ok(html.includes('application/ld+json'));
      await tab.waitForSelector('bretta-connection-scroll-experience canvas');
      await checkInitialScene(tab);
      const homeLink = tab.getByRole('link', { name: 'Brettaio — Better Websites Home' });
      assert.equal(await homeLink.getAttribute('href'), '/');
      assert.equal(await tab.locator('dialog img').count(), 0);
      const headerImage = tab.locator('bretta-header img');
      await headerImage.evaluate((img) => img.decode());
      assert.equal(
        await headerImage.evaluate((img) => img.currentSrc),
        base + '/brand/brettaio-480.webp',
      );
      assert.ok(
        await tab
          .locator('canvas')
          .evaluate(
            (c) => !!c.getContext('webgl')?.getParameter(WebGLRenderingContext.CURRENT_PROGRAM),
          ),
      );
      assert.equal((await tab.locator('a[href^="tel:"]').count()) > 0, true);
      assert.equal((await tab.locator('a[href^="sms:"]').count()) > 0, true);
      for (const [i, f] of [0, 0.28, 0.46, 0.64, 0.8].entries()) await seek(f, i);
      await seek(0.85, 4);
      await waitClosed();
      assert.ok(
        await trigger.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const scene = el.closest('section');
          return (
            rect.bottom <= innerHeight &&
            el.closest('article').getBoundingClientRect().top > 0 &&
            document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === el &&
            scene.getBoundingClientRect().bottom > innerHeight &&
            getComputedStyle(scene.querySelector('.sticky')).opacity === '1' &&
            document.documentElement.scrollWidth === innerWidth
          );
        }),
        'Final scene and CTA must be visible at the end',
      );
      const footer = tab.locator('bretta-footer footer');
      assert.equal(await footer.isVisible(), false);
      assert.equal(await tab.evaluate(() => !!window.turnstile), false);
      await shot('final');
      if (!mobile && !record) {
        // A single small trackpad delta must not open or dismiss the dialog.
        await tab.mouse.move(width / 2, height / 2);
        await tab.mouse.wheel(0, 18);
        await paint();
        assert.equal(await dialog.count(), 0);
        for (const delta of [18, 18, 18]) await tab.mouse.wheel(0, delta);
      } else await gesture(100, width / 2, height / 2);
      await waitOpen();
      assert.equal(await footer.isVisible(), false);
      assert.equal(await headerImage.isVisible(), false);
      await dialog.locator('aside img').evaluate((img) => img.decode());
      const end = await tab.evaluate(() => scrollY);
      await tab.waitForSelector('.challenge > div');
      assert.equal(await tab.locator('#contact-title').innerText(), 'Talk to Bretta');
      assert.equal(
        (await dialog.locator('[type=submit]').innerText()).trim(),
        'Request a call from Bretta',
      );
      if (record === london)
        assert.equal(
          await dialog.locator('.story').textContent(),
          'Let’s build a website that earns its keep.',
        );
      if (record) {
        assert.ok((await dialog.locator('header p').textContent()).includes(record.location));
        assert.equal((await dialog.locator('[for=message]').textContent()).trim(), record.brief);
      }
      const scroller = dialog.locator('.content');
      if (width >= 768 || (width === 430 && (!record || record === london)))
        assert.ok(
          await scroller.evaluate((node) => node.scrollHeight <= node.clientHeight),
          'callback form fit at ' + width,
        );
      const geometry = () =>
        dialog.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            panel = el.querySelector('aside'),
            p = panel.getBoundingClientRect(),
            b = panel.querySelector('img').getBoundingClientRect();
          return [
            r.height,
            b.width,
            b.height,
            b.left - p.left,
            p.right - b.right,
            p.bottom - b.bottom,
            b.top - panel.querySelector('.story').getBoundingClientRect().bottom,
            getComputedStyle(panel).padding,
          ];
        });
      const initialGeometry = await geometry();
      const [, w, h, left, right, bottom, gap, padding] = initialGeometry;
      assert.ok(Math.abs(w / h - 480 / 259) < 0.001, JSON.stringify(initialGeometry));
      if (width >= 900) {
        assert.equal(padding, '40px');
        assert.ok(
          Math.abs(left - right) < 1 && Math.min(left, right, bottom) >= 40 && gap >= 8,
          JSON.stringify(initialGeometry),
        );
        if (record === london) console.log('Artwork', width, initialGeometry);
      } else {
        assert.ok(left >= 16 && right >= 72 && bottom >= 8, JSON.stringify(initialGeometry));
      }
      assert.deepEqual(
        await dialog
          .locator('input:visible,textarea:visible')
          .evaluateAll((nodes) => nodes.map((n) => n.name)),
        ['name', 'phone', 'email', 'businessName', 'website', 'message'],
      );
      const country = dialog.getByRole('combobox', { name: 'Phone country or region' });
      const phone = dialog.locator('#phone');
      assert.equal(await country.inputValue(), 'CA');
      assert.deepEqual(
        await country
          .locator('option')
          .evaluateAll((options) => options.slice(0, 3).map((o) => o.value)),
        ['CA', 'AU', 'US'],
      );
      await shot('open');
      await tab.keyboard.press('Tab');
      assert.equal(await tab.evaluate(() => document.activeElement.id), 'name');
      await tab.keyboard.press('Shift+Tab');
      assert.ok(await close.evaluate((el) => document.activeElement === el));

      if (await scroller.evaluate((node) => node.scrollHeight > node.clientHeight)) {
        await gesture(80, Math.round(width / 2), Math.round(height / 2));
        await tab.waitForFunction(
          () => document.querySelector('bretta-lead-form').parentElement.scrollTop > 0,
        );
      }
      await gesture(-100, width / 2, height / 2);
      assert.equal(await dialog.count(), 1);
      assert.equal(await tab.evaluate(() => scrollY), end);
      if (!mobile) {
        await gesture(-24);
        assert.equal(await dialog.count(), 1);
      }
      await gesture(-100);
      await waitClosed();
      assert.ok(await headerImage.isVisible());
      await tab.waitForFunction(
        () => document.activeElement === document.querySelector('article button'),
      );
      assert.equal(await tab.locator('.challenge > div').count(), 0);
      await shot('dismissed');
      await gesture(100);
      await waitClosed();
      await seek(1, 4);
      await waitClosed();
      await trigger.focus();
      await tab.keyboard.press('Enter');
      await waitOpen();
      await gesture(-100);
      assert.equal(await dialog.count(), 1);
      await tab.keyboard.press('Escape');
      await waitClosed();
      await tab.waitForFunction(
        () => document.activeElement === document.querySelector('article button'),
      );
      await seek(1, 4);
      assert.ok(await footer.isVisible());
      assert.ok(
        await footer.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight + 1),
      );
      await gesture(100);
      await waitClosed();
      await seek(0.46, 2);
      await tab.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await waitOpen();
      assert.equal(await footer.isVisible(), false);
      // Blurring an empty message inserts a validation error above the CTA.
      await dialog.locator('#message').focus();
      await dialog.locator('[type=submit]').focus();
      await dialog.locator('#error-message').waitFor();
      await paint();
      assert.ok(await scroller.evaluate((body) => {
        const bounds = body.getBoundingClientRect();
        const button = body.querySelector('[type=submit]').getBoundingClientRect();
        return button.top >= bounds.top - 1 && button.bottom <= bounds.bottom + 1;
      }), 'focused CTA must remain visible after validation');
      await dialog.locator('[type=submit]').click();
      await paint();
      assert.equal(await dialog.locator('[aria-invalid=true]').count(), 4);
      assert.equal(await tab.evaluate(() => document.activeElement.id), 'name');
      assert.deepEqual(await geometry(), initialGeometry);
      assert.equal(await tab.locator('#phone').getAttribute('aria-invalid'), 'true');
      await tab.locator('#email').fill('bad');
      await tab.locator('#name').fill('Test Visitor');
      assert.equal(await dialog.locator('#email').getAttribute('aria-invalid'), 'true');
      assert.equal(requests.length, 0);
      await gesture(-100);
      assert.equal(await dialog.count(), 1);
      await close.click();
      await waitClosed();
      await tab.waitForFunction(() => scrollY === 0);
      await seek(0.8, 4);
      await trigger.click();
      await waitOpen();
      assert.equal(await tab.locator('#name').inputValue(), 'Test Visitor');
      await tab.waitForSelector('.challenge > div');
      for (const event of ['expired-callback', 'error-callback']) {
        await tab.evaluate((key) => window.turnstile.options[key](), event);
        assert.deepEqual(await geometry(), initialGeometry);
        await dialog.locator('.retry').click();
        assert.equal(await tab.locator('#name').inputValue(), 'Test Visitor');
        await dialog.locator('.retry').waitFor({ state: 'detached' });
      }
      await tab.locator('#email').fill('visitor@example.invalid');

      await tab.locator('#businessName').fill('Example Studio');
      if (record === london) {
        if (!mobile) {
          await country.focus();
          // Native picker arrows open an OS menu on macOS. Typeahead is
          // keyboard-accessible in both headless and windowed browsers.
          await tab.keyboard.type('aus');
          await paint();
          assert.equal(await country.inputValue(), 'AU');
          await tab.keyboard.press('Tab');
          assert.ok(await phone.evaluate((el) => el === document.activeElement));
        } else await country.selectOption('AU');
        await phone.pressSequentially('0412345678');
        assert.equal(await phone.inputValue(), '0412 345 678');
        await shot('australia');
        await phone.evaluate((el) => el.setSelectionRange(5, 5));
        await phone.press('Backspace');
        assert.equal((await phone.inputValue()).replace(/\D/g, ''), '041345678');
        await phone.press('2');
        assert.equal(await phone.inputValue(), '0412 345 678');
        await phone.evaluate((el) => el.setSelectionRange(5, 8));
        await phone.press('9');
        assert.equal((await phone.inputValue()).replace(/\D/g, ''), '04129678');
        await phone.fill('+1 202 555 0123');
        await paint();
        assert.equal(await country.inputValue(), 'US');
        await phone.fill('+1 242 327 0143');
        await paint();
        assert.equal(await country.inputValue(), 'BS');
        await phone.fill('+800 1234 5678');
        await paint();
        assert.equal(await country.inputValue(), '');
        await phone.evaluate((el) => {
          el.value = '+44 20 7946 0958';
          el.dispatchEvent(
            new InputEvent('input', { inputType: 'insertReplacementText', bubbles: true }),
          );
        });
        await paint();
        assert.equal(await country.inputValue(), 'GB');
        await phone.fill('');
        await country.selectOption('CA');
        await phone.focus();
        await tab.keyboard.insertText('+1 (416) 555-0100 ext. 007');
        assert.equal(await phone.inputValue(), '+1 416 555 0100 ext. 007');
        await paint();
        assert.equal(await country.inputValue(), 'CA');
      } else await phone.fill('519-555-0100');
      await tab.locator('#website').fill('https://example.com');
      await tab.locator('#message').fill('A test enquiry, intercepted locally.');
      if (mobile) {
        await tab.setViewportSize({ width, height: Math.floor(height * 0.62) });
        await paint();
        await tab.waitForFunction(() => {
          const field = document.querySelector('textarea').getBoundingClientRect();
          const top = document.querySelector('dialog header').getBoundingClientRect().bottom;
          return field.top >= top - 1 && field.top < visualViewport.height;
        });
        await tab.setViewportSize({ width, height });
        await paint();
      }
      const submit = dialog.locator('[type=submit]');
      await submit.scrollIntoViewIfNeeded();
      await shot('completed');
      const request = tab.waitForRequest(base + '/api/contact');
      await submit.click();
      await request;
      await tab.keyboard.press('Escape');
      await gesture(-100);
      assert.equal(await dialog.count(), 1);
      assert.ok((await submit.isDisabled()) && (await close.isDisabled()));
      await dialog.locator('form').evaluate((form) => form.requestSubmit());
      await paint();
      assert.equal(requests.length, 1);
      const expected = {
        name: 'Test Visitor',
        businessName: 'Example Studio',
        phone: record === london ? '+14165550100' : '+15195550100',
        ...(record === london ? { phoneExtension: '007' } : {}),
        website: 'https://example.com',
        experience: 'connection',
        email: 'visitor@example.invalid',
        message: 'A test enquiry, intercepted locally.',
        originalLanding: 'https://bretta.io/',
        referrer: 'https://example.org',
        first_utm_source: 'original',
        first_utm_campaign: 'launch',
        utm_source: 'current',
        utm_medium: 'search',
        utm_campaign: 'local',
        campaign_entry: path,
        formName: record?.keyword ?? 'belonging-systems-conversation',
        'bot-field': '',
        'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX',
      };
      if (record) {
        for (const key of [
          'slug',
          'url',
          'keyword',
          'adjective',
          'service',
          'location',
          'city',
          'province',
          'region',
          'marketId',
          'serviceId',
          'adjectiveId',
          'keywordId',
          'narrativeId',
          'narrativeVersion',
          'motivation',
        ])
          expected[key] = record[key];
      }
      for (const [key, value] of Object.entries(expected))
        assert.equal(requests[0][key], value, key);
      response.resolve();
      await tab.waitForURL(base + '/thank-you');
      await tab.waitForSelector('bretta-thank-you');
      if (record === london)
        assert.match(
          await tab.locator('bretta-thank-you').textContent(),
          /personally review your enquiry/,
        );
      assert.equal(requests.length, 1);
      assert.deepEqual(errors, []);
      await tab.close();
    }
  }
  console.log('PASS 21 contact flows with mocked submissions');
}
