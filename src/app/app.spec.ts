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
    service: 'Web Development',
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

  it('links the homepage to both catalogue entry points', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('footer a[href="/services"]')).toBeTruthy();
    expect(root.querySelector('footer a[href="/locations"]')).toBeTruthy();
  });

  it('keeps service and campaign attribution and counts only accepted enquiries', () => {
    const analytics = TestBed.inject(AnalyticsService);
    analytics.campaign['utm_source'] = 'test';
    const lead = vi.spyOn(analytics, 'trackLeadGenerated');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LeadForm);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]');
    expect(Array.from(fields, (el) => el.name)).toEqual(['name', 'email', 'message']);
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
      adjective: context.adjective,
      city: context.city,
      url: context.url,
      slug: context.slug,
      location: context.location,
      utm_source: 'test',
      formName: context.keyword,
      message: fields[2].value,
    });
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
