import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { commercialEnabled } from '../../pages/work/work.links';
import type { PhoneEditor } from './phone-editor';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ContactCheck } from './turnstile';
import { Component, ElementRef, viewChild, PLATFORM_ID, inject, signal } from '@angular/core';
import { enquiryFor, labels } from './enquiry';
import { attributionFields } from '../../site/service-pages';
import { SERVICE_PAGE } from '../../site/service-context';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { AnalyticsService } from '../../core/analytics/analytics.service';

type ContactResponse = {
  ok: boolean;
  error?: string;
};

@Component({
  selector: 'bretta-lead-form',
  template: `
    <form
      id="belonging-systems-form"
      method="post"
      action="/api/contact"
      [attr.name]="formName"
      (submit)="onSubmit($event)"
      novalidate
    >
      <input type="hidden" name="formName" [value]="formName" />
      <p hidden class="hidden">
        <label
          >Do not fill this out if you're human:
          <input name="bot-field" tabindex="-1" autocomplete="off" />
        </label>
      </p>
      @if(commercialEnabled){
        <div class="wide">
          <label for="interest">What would you like to discuss? @if(flow.selectedTier(); as tier){<span>Plan · {{tier}}</span>}</label>
          <select #interest id="interest" name="interest" [value]="flow.selectedInterest()" (change)="chooseInterest(interest.value)">
            @for(item of flow.interests;track item.value){<option [value]="item.value" [selected]="item.value===flow.selectedInterest()">{{item.label}}</option>}
          </select>
        </div>
      }
      @for (field of fields; track field.key) {
        <div
          [class.phone-field]="field.key === 'phone'"
          [class.wide]="field.key === 'website' || field.key === 'message'"
        >
          <label [for]="field.key">
            {{ field.key === 'message' ? copy.message : labels[field.key] }}
            @if (!field.required) {
              <span>{{ labels.optional }}</span>
            }
          </label>
          @if (field.key === 'message') {
            <textarea
              id="message"
              name="message"
              rows="3"
              required
              maxlength="2000"
              [placeholder]="copy.placeholder"
              [attr.aria-invalid]="invalid().has(field.key)"
              [attr.aria-describedby]="invalid().has(field.key) ? 'error-message' : null"
              (blur)="check($event)"
              (input)="correct($event)"
            ></textarea>
          } @else if (field.key === 'phone') {
            <div class="telephone" [class.invalid]="invalid().has('phone')">
              @if (editor(); as phone) {
                <div
                  class="dial"
                  [title]="phone.globalCode() ? labels.global : phone.selected().name"
                >
                  <span aria-hidden="true">{{
                    phone.globalCode() ? '🌐' : phone.selected().flag
                  }}</span>
                  @if (!phone.international()) {
                    <span aria-hidden="true">+{{ phone.selected().code }}</span>
                  }
                  <svg width="12" height="8" aria-hidden="true" viewBox="0 0 12 8">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.6" fill="none" />
                  </svg>
                  <select
                    id="phone-country"
                    [attr.aria-label]="labels.country"
                    [value]="phone.globalCode() ? '' : phone.selected().id"
                    (change)="changeCountry($event)"
                  >
                    @if (phone.globalCode()) {
                      <option value="">{{ labels.global }} +{{ phone.globalCode() }}</option>
                    }
                    @for (item of phone.countries; track item.id) {
                      <option [value]="item.id">
                        {{ item.name }} {{ item.flag }} +{{ item.code }}
                      </option>
                    }
                  </select>
                </div>
              }
              <input
                #phoneInput
                id="phone"
                name="phone"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                required
                [attr.aria-invalid]="invalid().has('phone')"
                [attr.aria-describedby]="
                  invalid().has('phone') ? 'error-phone phone-tip' : 'phone-tip'
                "
                (beforeinput)="editor()?.beforeInput(phoneInput, $any($event))"
                (input)="phoneChanged($event)"
                (change)="phoneChanged($event)"
                (blur)="check($event)"
              />
            </div>
            <span id="phone-tip" class="sr-only">{{ labels.extension }}</span>
            <span class="extension-hint" aria-hidden="true">{{ labels.extensionHint }}</span>
          } @else {
            <input
              [id]="field.key"
              [name]="field.key"
              [type]="field.type"
              [attr.autocomplete]="field.autocomplete"
              [required]="field.required"
              [attr.maxlength]="field.max"
              [attr.aria-invalid]="invalid().has(field.key)"
              [attr.aria-describedby]="invalid().has(field.key) ? 'error-' + field.key : null"
              (blur)="check($event)"
              (input)="correct($event)"
            />
          }
          @if (invalid().has(field.key)) {
            <p class="error" [id]="'error-' + field.key">{{ labels.invalid[field.key] }}</p>
          }
        </div>
      }
      <div class="wide challenge" #challenge></div>
      @if (verification.error()) {
        <div class="wide error" role="alert">
          {{ verification.error() }}
          <button type="button" class="retry" (click)="retryCheck()">{{ labels.retry }}</button>
        </div>
      }
      @if (submitError() && !verification.error()) {
        <p class="error" role="alert">{{ submitError() }}</p>
      }
      <div class="actions">
        <button type="submit" [disabled]="isSubmitting()">
          {{ isSubmitting() ? labels.sending : labels.cta }}
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M3 10H17M11 4L17 10L11 16"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </form>
  `,
  styleUrls: ['./lead-form.css', './telephone.css'],
})
export class LeadForm {
  readonly verification = new ContactCheck();
  readonly editor = signal<PhoneEditor | null>(null);
  private readonly phoneInput = viewChild.required<ElementRef<HTMLInputElement>>('phoneInput');

  async loadPhone() {
    if (this.editor()) return;
    try {
      const { PhoneEditor } = await import('./phone-editor');
      if (this.editor()) return;
      const editor = new PhoneEditor();
      this.editor.set(editor);
      editor.format(this.phoneInput().nativeElement);
    } catch {
      this.submitError.set(labels.phoneUnavailable);
    }
  }

  protected phoneChanged(event: Event) {
    if ((event as InputEvent).isComposing) return;
    this.editor()?.format(this.phoneInput().nativeElement);
    this.correct(event);
  }

  protected changeCountry(event: Event) {
    const input = this.phoneInput().nativeElement;
    this.editor()?.change((event.target as HTMLSelectElement).value, input);
    if (input.value) this.updateValidity(input);
  }

  private readonly challenge = viewChild.required<ElementRef<HTMLElement>>('challenge');
  startCheck() {
    this.submitError.set('');
    void this.loadPhone();
    void this.verification.open(this.challenge().nativeElement);
  }
  protected retryCheck() {
    this.submitError.set('');
    this.verification.retry(this.challenge().nativeElement);
  }
  ngOnDestroy() {
    this.verification.close();
  }
  protected readonly labels = labels;
  protected readonly commercialEnabled = commercialEnabled;
  protected readonly flow = inject(PricingExperienceCoordinator);
  protected chooseInterest(value:string){
    const interest=this.flow.interests.find(i=>i.value===value);
    if(interest)this.flow.setInterest(interest.value);
  }
  protected readonly fields = [
    { key: 'name', type: 'text', autocomplete: 'name', required: true, max: 180 },
    { key: 'phone', required: true },
    { key: 'email', type: 'email', autocomplete: 'email', required: true, max: 320 },
    { key: 'businessName', type: 'text', autocomplete: 'organization', required: false, max: 160 },
    { key: 'website', type: 'url', autocomplete: 'url', required: false, max: 2000 },
    { key: 'message', required: true },
  ] as const;
  protected readonly invalid = signal(new Set<string>());

  protected correct(event: Event) {
    if (this.invalid().has((event.target as HTMLInputElement).name)) this.check(event);
  }

  protected check(event: Event) {
    this.updateValidity(event.target as HTMLInputElement);
  }
  private updateValidity(el: HTMLInputElement) {
    const errors = new Set(this.invalid());
    if (this.valid(el)) errors.delete(el.name);
    else errors.add(el.name);
    this.invalid.set(errors);
  }

  private valid(field: HTMLInputElement | HTMLTextAreaElement): boolean {
    const value = field.value.trim();
    if (!value) return !field.required;
    if (field.name === 'phone') return !!this.editor()?.parse(field.value);
    if (value.length > field.maxLength) return false;
    switch (field.name) {
      case 'email':
        return field.validity.valid && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      case 'website':
        return /^(https?:\/\/)?[^\s./]+(\.[^\s./]+)+(\/\S*)?$/i.test(value);
      default:
        return field.validity.valid;
    }
  }

  protected readonly attribution = attributionFields;
  protected readonly page = inject(SERVICE_PAGE, { optional: true });
  protected readonly copy = enquiryFor(this.page);
  protected readonly formName = this.page ? this.page.keyword : 'belonging-systems-conversation';
  private readonly analytics = inject(AnalyticsService);
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);

  readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');

  protected onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const form = event.currentTarget as HTMLFormElement | null;

    if (!form || this.isSubmitting()) {
      return;
    }

    this.submitError.set('');

    const editor = this.editor();
    if (!editor) {
      void this.loadPhone();
      this.submitError.set(labels.phoneUnavailable);
      return;
    }
    const phone = editor.parse(this.phoneInput().nativeElement.value);
    const errors = new Set<string>();
    for (const field of this.fields) {
      const el = form.elements.namedItem(field.key) as HTMLInputElement | HTMLTextAreaElement;
      if (field.key === 'phone' ? !phone : !this.valid(el)) errors.add(field.key);
    }
    this.invalid.set(errors);
    if (errors.size || !phone) {
      requestAnimationFrame(() =>
        (form.elements.namedItem([...errors][0]) as HTMLElement)?.focus(),
      );
      this.analytics.trackEvent('contact_form_validation_error', {
        form_name: this.formName,
      });
      return;
    }

    const token = this.verification.token();
    if (!token) {
      this.submitError.set(labels.verify);
      this.challenge().nativeElement.scrollIntoView({ block: 'nearest' });
      return;
    }
    const formData = new FormData(form);
    formData.set('phone', phone.number);
    if (phone.ext) formData.set('phoneExtension', phone.ext);
    formData.set('cf-turnstile-response', token);
    if (this.page) {
      for (const key of this.attribution) {
        formData.set(key, this.page[key]);
      }
    }
    if (this.analytics.experience) formData.set('experience', this.analytics.experience);
    for (const [key, value] of Object.entries(this.analytics.campaign)) formData.set(key, value);
    const tier=this.flow.selectedTier();
    if(commercialEnabled && tier)formData.set('pricingTier',tier);
    if(commercialEnabled)formData.set('conversionEntry',this.flow.entryPoint);
    const project = this.flow.project();
    if (commercialEnabled && project) formData.set('example_project', project);
    const payload = Object.fromEntries(formData.entries());

    this.analytics.trackEvent('contact_form_submit_attempt', {
      form_name: this.formName,
    });

    this.isSubmitting.set(true);

    this.http
      .post<ContactResponse>('/api/contact', payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          if (!response?.ok) {
            this.retryCheck();
            this.submitError.set(labels.error);
            this.analytics.trackEvent('contact_form_submit_error', {
              form_name: this.formName,
              error_type: response?.error || 'unknown',
            });
            return;
          }

          this.analytics.trackLeadGenerated(this.formName, this.page);
          void this.router.navigateByUrl('/thank-you');
        },
        error: (failure) => {
          this.retryCheck();
          const reason = failure.error?.error;
          this.submitError.set(
            reason === 'verification_expired'
              ? labels.expired
              : reason === 'verification_unavailable'
                ? labels.unavailable
                : reason === 'verification_invalid'
                  ? labels.verify
                  : labels.error,
          );
          this.analytics.trackEvent('contact_form_submit_error', {
            form_name: this.formName,
            error_type: 'request_failed',
          });
        },
      });
  }
}
