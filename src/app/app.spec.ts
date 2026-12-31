import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { PricingExperienceCoordinator } from './commercial/pricing-experience.coordinator';
import { commercialEnabled } from './pages/work/work.links';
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
      .toEqual(['name','phone','email','message']);
    expect(form.querySelector('[disabled]')).toBeNull();
  });

  it('handles a pasted international number without depending on keyboard events', async () => {
    const fixture = TestBed.createComponent(LeadForm);
    fixture.detectChanges();
    await fixture.componentInstance.loadPhone();
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#phone');
    input.value = 'tel:+61412345678;ext=007';
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }));
    fixture.detectChanges();
    expect(input.value).toBe('+61 412 345 678;ext=007');
    expect(fixture.nativeElement.querySelector('#phone-country').value).toBe('AU');
    expect(fixture.componentInstance.editor()?.parse(input.value)?.ext).toBe('007');
  });

  it('keeps service and campaign attribution and counts only accepted enquiries', async () => {
    const analytics = TestBed.inject(AnalyticsService);
    analytics.campaign['utm_source'] = 'test';
    analytics.campaign['first_utm_medium'] = 'search';
    analytics.campaign['originalLanding'] = 'https://bretta.io/';
    analytics.campaign['referrer'] = 'https://example.org';
    analytics.experience = 'presence';
    const events=vi.spyOn(analytics,'trackEvent');
    const lead = vi.spyOn(analytics, 'trackLeadGenerated');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeadForm);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    await fixture.componentInstance.loadPhone();
    fixture.detectChanges();
    const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]');
    expect(Array.from(fields, (el) => el.name)).toEqual(['name','phone','email','message']);
    if(commercialEnabled){
      const coordinator=TestBed.inject(PricingExperienceCoordinator);
      coordinator.selectPlan('growth');
      coordinator.setInterest('geographic-pages');
      coordinator.project.set('enzo-concrete');
      fixture.detectChanges();
    }
    const visible = Array.from(form.querySelectorAll('input,textarea,select')).filter(
      el => !el.matches('[type=hidden]') && !el.closest('[hidden], .hidden'),
    );
    expect(visible.map(el => el.id)).toEqual([...(commercialEnabled?['interest']:[]),'name','phone-country','phone','email','businessName','website','message']);
    expect(Array.from(fields, el => form.querySelector('label[for="' + el.id + '"]')?.textContent?.trim()))
      .toEqual(['Your name','Phone number', 'Email address', context.brief]);
    form.querySelector<HTMLElement>('.challenge')!.scrollIntoView = vi.fn();
    const submit = () => form.dispatchEvent(new Event('submit', { cancelable: true }));
    submit();
    http.expectNone('/api/contact');
    fields[0].value = 'Test';
    fields[2].value = 'test@example.invalid';
    fields[3].value = 'A short project brief';
    form.querySelector<HTMLInputElement>('#businessName')!.value = 'Example Studio';
    submit();
    http.expectNone('/api/contact');
    fixture.componentInstance.verification.token.set('test');
    for(const number of ['', '++44 1234567','xyz','123 ext 456789']){
      fields[1].value=number;
      submit();
      http.expectNone('/api/contact');
    }
    fields[1].value='+44 (0)20 7946 0958 ext. 32';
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
      businessName: 'Example Studio',
      message: fields[3].value,
      phone:'+442079460958',
      phoneExtension:'32',
    });
    if(commercialEnabled)expect(first.request.body).toMatchObject({
      pricingTier:'growth',interest:'geographic-pages',example_project:'enzo-concrete',
    });
    for (const key of [...(commercialEnabled?[]:['interest']), 'stage', 'role', 'example_keyword', 'example_variation', 'example_location']) {
      expect(first.request.body).not.toHaveProperty(key);
    }
    vi.spyOn(fixture.componentInstance.verification,'retry').mockImplementation(()=>fixture.componentInstance.verification.token.set('replacement'));
    first.flush({ ok: false });
    expect(lead).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    submit();
    http.expectOne('/api/contact').flush({ ok: true });
    expect(lead).toHaveBeenCalledExactlyOnceWith(context.keyword, context);
    expect(navigate).toHaveBeenCalledWith('/thank-you');
    expect(JSON.stringify(events.mock.calls)).not.toMatch(/7946|phoneExtension|phone_country/);
    http.verify();
  });
});
