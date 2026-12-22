import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { LeadForm } from './components/lead-form/lead-form';
import { AnalyticsService } from './core/analytics/analytics.service';
import { SERVICE_PAGE } from './site/service-context';

describe('Bretta', () => {
  const context = {
    name: 'Custom Web Development in London, Ontario',
    service: 'Web Development',
    adjectiveId: 'custom', serviceId: 'web-development', marketId: 'london',
    keywordId: 'custom-web-development', motivation: 'business-rules', narrativeId: 'case/quote-form',
    narrativeVersion: 'test', submit: 'Send enquiry',
    adjective: 'Custom',
    keyword: 'Custom Web Development',
    city: 'London',
    location: 'London, Ontario',
    province: 'Ontario',
    region: 'Southwestern Ontario',
    slug: 'custom-web-development-london-ontario',
    url: 'https://bretta.io/custom-web-development-london-ontario',
    brief: 'Which step needs a custom rule?',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SERVICE_PAGE, useValue: context },
      ],
    });
  });

  it('keeps home navigation without retired directories', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('header a[href="/"]')).toBeTruthy();
    expect(root.querySelector('footer')).toBeTruthy();
    expect(root.querySelector('a[href^="/services"], a[href^="/locations"]')).toBeNull();
  });

  it('preserves the homepage enquiry fields', () => {
    TestBed.overrideProvider(SERVICE_PAGE, { useValue: null });
    const fixture = TestBed.createComponent(LeadForm);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(Array.from(form.querySelectorAll<HTMLInputElement>('[required]'), el => el.name))
      .toEqual(['name', 'email', 'phone', 'interest', 'message']);
    expect(form.querySelector('[disabled]')).toBeNull();
  });

  it('keeps service and campaign attribution and counts only accepted enquiries', () => {
    const analytics = TestBed.inject(AnalyticsService);
    analytics.campaign['utm_source'] = 'test';
    analytics.campaign['first_utm_medium'] = 'search';
    analytics.campaign['originalLanding'] = 'https://bretta.io/';
    analytics.campaign['referrer'] = 'https://example.org';
    analytics.experience = 'presence';
    const lead = vi.spyOn(analytics, 'trackLeadGenerated');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeadForm);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]');
    expect(Array.from(fields, (el) => el.name)).toEqual(['name', 'email', 'message']);
    const visible = Array.from(form.querySelectorAll('input,textarea,select')).filter(
      el => !el.matches('[type=hidden]') && !el.closest('[hidden], .hidden'),
    );
    expect(visible.map(el => el.id)).toEqual(['name', 'email', 'message']);
    expect(visible.map(el => form.querySelector('label[for="' + el.id + '"]')?.textContent?.trim()))
      .toEqual(['Your name', 'Your email', context.brief]);
    const submit = () => form.dispatchEvent(new Event('submit', { cancelable: true }));
    submit();
    http.expectNone('/api/contact');
    fields[0].value = 'Test';
    fields[1].value = 'test@example.invalid';
    fields[2].value = 'A short project brief';
    submit();
    submit();
    const first = http.expectOne('/api/contact');
    expect(first.request.method).toBe('POST');
    expect(first.request.body).toMatchObject({
      service: context.service,
      experience: 'presence',
      motivation: context.motivation,
      narrativeId: context.narrativeId,
      narrativeVersion: context.narrativeVersion,
      serviceId: context.serviceId,
      adjectiveId: context.adjectiveId,
      keywordId: context.keywordId,
      marketId: context.marketId,
      adjective: context.adjective,
      city: context.city,
      url: context.url,
      slug: context.slug,
      location: context.location,
      utm_source: 'test',
      originalLanding: 'https://bretta.io/',
      referrer: 'https://example.org',
      first_utm_medium: 'search',
      formName: context.keyword,
      message: fields[2].value,
    });
    for (const key of ['phone', 'interest', 'stage', 'role', 'website']) {
      expect(first.request.body).not.toHaveProperty(key);
    }
    first.flush({ ok: false });
    expect(lead).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    submit();
    http.expectOne('/api/contact').flush({ ok: true });
    expect(lead).toHaveBeenCalledExactlyOnceWith(context.keyword, context);
    expect(navigate).toHaveBeenCalledWith('/thank-you');
    http.verify();
  });
});
