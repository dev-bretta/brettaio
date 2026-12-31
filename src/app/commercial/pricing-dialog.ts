import { journeyBackground } from './journey-background';
import {
  afterNextRender,
  DestroyRef,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { PricingExperienceCoordinator } from './pricing-experience.coordinator';
import { formatPublicMoney } from './pricing.config';
import { pricingTerms, pricingTiers } from './pricing.offers';
import type { PricingTierId } from './pricing.types';

@Component({
  selector: 'bretta-pricing',
  template: ` <dialog
    #panel
    [class.approach]="
      !panel.open && flow.motion.scene() === 'pricing' && flow.motion.phase() !== 'interactive'
    "
    [attr.inert]="
      !panel.open && flow.motion.scene() === 'pricing' && flow.motion.phase() !== 'interactive'
        ? ''
        : null
    "
    aria-labelledby="pricing-title"
    (cancel)="$event.preventDefault(); close()"
  >
    <div class="sheet">
      <div class="bar">
        <div>
          <small>Managed services · USD</small>
          <h2 id="pricing-title">What does it cost?</h2>
        </div>
        <div class="advance">
          <button class="next" aria-label="Continue to contact" type="button" (click)="proceed()">
            Continue ↓
          </button>
          <button
            class="close"
            type="button"
            aria-label="Close pricing"
            autofocus
            (click)="close()"
          >
            ✕
          </button>
        </div>
      </div>
      <div class="plans">
        @for (tier of tiers; track tier.id) {
          <section [class.recommended]="tier.recommended">
            <h3>
              {{ tier.name }}
              @if (tier.recommended) {
                <span>Recommended</span>
              }
            </h3>
            <p class="price">
              {{ money(tier.monthly.amount, tier.monthly.currency) }} <small>/ month</small>
            </p>
            <p class="setup">
              Establishment {{ tier.implementation.kind === 'starting-at' ? 'from ' : ''
              }}{{ money(tier.implementation.price.amount, tier.implementation.price.currency) }}
            </p>
            <ul>
              @if (tier.inherits) {
                <li>Everything in {{ tier.inherits === 'essential' ? 'Essential' : 'Growth' }}</li>
              }
              @for (feature of tier.includedFeatures; track feature) {
                <li>{{ feature }}</li>
              }
            </ul>
            <strong>{{ tier.developmentHours }} development hours / month</strong>
            <button (click)="discuss(tier.id)">Discuss {{ tier.name }} ↗</button>
          </section>
        }
      </div>
      <div class="terms">
        <p>{{ terms }}</p>
        <button (click)="discuss()">Request a custom solution ↗</button>
      </div>
    </div>
  </dialog>
  @if (flow.motion.scene() && flow.motion.phase() !== 'interactive') {
    <button class="motion-close" type="button"
      [attr.aria-label]="flow.motion.scene() === 'pricing' ? 'Close pricing' : 'Close contact'"
      (click)="flow.motion.interrupt()">✕</button>
  }`,
  styleUrl: './pricing-dialog.css',
})
export class PricingDialog {
  protected readonly money = formatPublicMoney;
  protected readonly tiers = pricingTiers;
  protected readonly terms = pricingTerms;
  protected readonly flow = inject(PricingExperienceCoordinator);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private origin?: HTMLElement;
  constructor() {
    this.flow.makeAvailable();
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const motion = this.flow.motion;
      motion.draw = journeyBackground();
      const dialog = this.panel().nativeElement;

      motion.finishPricing = () => {
        if (this.flow.state() === 'pricing-open') this.flow.state.set('pricing-dismissed');
      };
      const unregister = motion.register('pricing', dialog, () => {
        if (this.flow.canOpen() && this.flow.automaticSectionPassed(motion.automatic()))
          this.open();
      });
      this.flow.showPricing = (trigger) => {
        if (!this.flow.canOpen()) return;
        motion.launch('pricing', () => {
          if (this.flow.openManually()) this.open(trigger);
        }, trigger);
      };
      destroy.onDestroy(() => {
        motion.finishPricing = undefined;
        unregister();
        this.flow.showPricing = undefined;
      });
    });
  }
  private open(trigger?: HTMLElement) {
    this.origin =
      trigger ??
      document.querySelector<HTMLElement>('bretta-header .toggle:not([hidden])') ??
      undefined;
    if (!this.origin?.offsetWidth)
      this.origin = document.querySelector<HTMLElement>('bretta-header div button') ?? undefined;
    const dialog = this.panel().nativeElement;
    this.flow.motion.interactive('pricing');
    if (this.flow.motion.automatic()) dialog.show();
    else dialog.showModal();
    if (!this.flow.motion.automatic()) dialog.scrollTop = 0;
  }
  protected close() {
    this.panel().nativeElement.close();
    this.flow.dismissPricing();
    this.origin?.focus({ preventScroll: true });
  }
  protected proceed() {
    this.flow.entryPoint = 'pricing-continue';
    this.flow.motion.continueToContact(this.origin);
  }
  protected discuss(tier?: PricingTierId) {
    if (tier) this.flow.selectPlan(tier);
    else this.flow.requestCustomConcept('custom-concept');
    this.flow.entryPoint = tier ? 'plan' : 'custom';
    this.flow.motion.continueToContact(this.origin);
  }
}
