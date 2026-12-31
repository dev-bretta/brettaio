import { commercialEnabled } from '../../pages/work/work.links';
import {
  Component,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { SERVICE_PAGE } from '../../site/service-context';
import { BrettaRetroLogo } from '../bretta-logo/bretta-logo';
import { enquiryFor, labels } from './enquiry';
import { LeadForm } from './lead-form';

type DialogState = 'armed' | 'pending' | 'automatic' | 'manual' | 'dismissed' | 'returning';

@Component({
  selector: 'bretta-contact-dialog',
  imports: [BrettaRetroLogo, LeadForm],
  host: {
    '[class.before-footer]': "!commercialEnabled && !reading() && state() !== 'dismissed'",
    '(window:wheel)': 'wheel($event)',
    '(window:touchstart)': 'touchStart($event)',
    '(window:touchend)': 'touchEnd($event)',
    '(window:touchcancel)': 'endTouch()',
  },
  template: `
    <dialog
      #panel
      [class.approach]="flow.motion.scene() === 'contact' && flow.motion.phase() !== 'interactive'"
      [attr.inert]="
        flow.motion.scene() === 'contact' && flow.motion.phase() !== 'interactive' ? '' : null
      "
      aria-labelledby="contact-title"
      aria-describedby="contact-description"
      (cancel)="cancel($event)"
    >
      <aside>
        <p class="story">{{ copy.heading }}</p>
        @if (active() || flow.motion.scene() === 'contact') {
          <bretta-retro-logo
            sizes="(max-height: 460px) 76px, (max-width: 899px) 108px, (max-height: 610px) 108px, min(354px, 40vw - 92px)"
          />
        }
      </aside>
      <header>
        <p>{{ copy.eyebrow }}</p>
        <button
          autofocus
          type="button"
          [attr.aria-label]="labels.close"
          (click)="dismiss($event)"
          [disabled]="lead().isSubmitting()"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M5 5L15 15M15 5L5 15"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </header>
      <div #body class="content" (focusin)="onFieldFocus()">
        <h2 id="contact-title">{{ labels.talk }}</h2>
        <p id="contact-description" class="description">{{ labels.description }}</p>
        <bretta-lead-form />
      </div>
    </dialog>
  `,
  styleUrls: ['./contact-dialog.css', './signature.css'],
})
export class ContactDialog {
  protected readonly commercialEnabled = commercialEnabled;
  protected readonly flow = inject(PricingExperienceCoordinator);
  private readonly openFromFlow = (trigger?: HTMLElement) => this.open(trigger);
  readonly reading = input.required<boolean>();
  protected readonly labels = labels;
  protected readonly copy = enquiryFor(inject(SERVICE_PAGE, { optional: true }));
  protected readonly state = signal<DialogState>('armed');
  readonly active = computed(() => this.state() === 'manual' || this.state() === 'automatic');
  protected readonly lead = viewChild.required(LeadForm);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly injector = inject(Injector);
  private viewportListeners?: AbortController;
  private returnFocus?: HTMLElement;
  private lastWheel = -Infinity;
  private distance = 0;
  private touch: { x: number; y: number } | null = null;

  open(trigger?: HTMLElement): void {
    if (!this.flow.canOpen()) return;
    if (commercialEnabled && trigger) {
      if (!['plan', 'custom'].includes(this.flow.entryPoint))
        this.flow.entryPoint = trigger.closest('bretta-header') ? 'navigation' : 'inline';
      this.flow.motion.launch('contact', () => this.settle(trigger), trigger);
      return;
    }
    if (commercialEnabled) this.flow.entryPoint = 'final-scroll';
    this.settle(trigger);
  }
  private settle(trigger?: HTMLElement) {
    this.flow.motion.interactive('contact');
    this.flow.contactOpened();
    if (this.state() === 'returning') {
      // A manual CTA takes precedence over an in-flight smooth return.
      window.scrollTo({ top: window.scrollY, behavior: 'instant' });
    }
    this.distance = 0;
    this.state.set(trigger ? 'manual' : 'automatic');
    const dialog = this.panel().nativeElement;
    // Touch activation does not always focus the CTA before showModal().
    this.returnFocus =
      trigger ??
      (commercialEnabled
        ? Array.from(
            document.querySelectorAll<HTMLElement>(
              'bretta-header .toggle,bretta-header div button:last-child',
            ),
          ).find((el) => el.offsetWidth > 0)
        : undefined) ??
      dialog
        .closest('bretta-scroll-experience-shell')
        ?.querySelector<HTMLElement>('button[aria-haspopup=dialog]') ??
      undefined;
    if (this.flow.motion.automatic()) dialog.show();
    else dialog.showModal();
    this.lead().startCheck();
    const viewport = window.visualViewport;
    if (viewport) {
      const update = () => {
        dialog.style.setProperty('--viewport-height', viewport.height + 'px');
        dialog.style.setProperty('--viewport-top', viewport.offsetTop + 'px');
        this.revealField();
      };
      this.viewportListeners = new AbortController();
      const signal = this.viewportListeners.signal;
      viewport.addEventListener('resize', update, { signal });
      viewport.addEventListener('scroll', update, { signal });
      update();
    }
  }

  protected onFieldFocus(): void {
    // Leaving a required field can insert an error above the new focus target.
    afterNextRender(() => this.revealField(), { injector: this.injector });
  }

  private revealField(): void {
    const field = document.activeElement;
    const body = this.body().nativeElement;
    if (!field || !body.contains(field)) return;
    const rect = field.getBoundingClientRect();
    const bounds = body.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      body.scrollTop += rect.top - bounds.top - 12;
    }
  }

  protected cancel(event: Event): void {
    event.preventDefault();
    this.dismiss();
  }

  protected dismiss(closeButton?: MouseEvent): void {
    if (this.lead().isSubmitting()) return;
    this.viewportListeners?.abort();
    this.lead().verification.close();
    this.panel().nativeElement.close();
    this.flow.contactDismissed();
    this.flow.entryPoint = 'contact';
    if (!this.panel().nativeElement.closest('bretta-work')) this.flow.project.set(null);
    if (
      commercialEnabled ||
      !closeButton ||
      (this.state() === 'manual' && !this.returnFocus?.closest('bretta-scroll-experience-shell'))
    ) {
      // Escape and upward gestures leave the footer reachable.
      this.state.set('dismissed');
      this.returnFocus?.focus({ preventScroll: true });
      return;
    }

    this.state.set(this.reading() || window.scrollY <= 0 ? 'armed' : 'returning');
    // Keyboard and assistive clicks have no pointer click count.
    if (closeButton.detail === 0) {
      document.querySelector<HTMLElement>('bretta-header a')?.focus({ preventScroll: true });
    }
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }

  ngOnDestroy(): void {
    if (this.flow.showContact === this.openFromFlow) this.flow.showContact = undefined;
    if (this.active()) this.flow.contactDismissed();
    this.viewportListeners?.abort();
    if (this.touch) this.endTouch();
  }

  updatePosition(previous: number, current: number, threshold: number, downward: boolean): void {
    const state = this.state();
    if (state === 'automatic' || state === 'manual') return;
    if (state === 'returning') {
      if (current === 0) this.state.set('armed');
      return;
    }
    if (current < threshold) {
      if (previous >= threshold || current === 0) this.state.set('armed');
    } else if (previous < threshold && state === 'armed') {
      // Initial restoration and viewport changes are not downward intent.
      this.state.set(downward && this.flow.canOpen() ? 'pending' : 'dismissed');
    }
  }

  constructor() {
    this.flow.showContact = this.openFromFlow;
    const destroy = inject(DestroyRef);
    if (commercialEnabled)
      afterRenderEffect(() => {
        if (this.flow.motion.scene() === 'contact') void this.lead().loadPhone();
      });
    if (commercialEnabled)
      afterNextRender(() => {
        destroy.onDestroy(
          this.flow.motion.register(
            'contact',
            this.panel().nativeElement,
            (trigger) => {
              if (
                !trigger &&
                !['pricing-continue', 'plan', 'custom'].includes(this.flow.entryPoint)
              )
                this.flow.entryPoint = 'final-scroll';
              this.settle(trigger);
            },
            () => {
              this.viewportListeners?.abort();
              this.lead().verification.close();
              this.state.set('dismissed');
              this.flow.state.set('contact-dismissed');
            },
          ),
        );
      });
    afterRenderEffect((cleanup) => {
      if (this.state() !== 'pending' || this.reading()) return;
      // Let Angular reveal the final frame and its focus target before
      // entering the top layer. Further scroll samples cannot queue duplicates.
      const frame = requestAnimationFrame(() => {
        if (this.state() === 'pending' && !this.reading()) this.open();
      });
      cleanup(() => cancelAnimationFrame(frame));
    });
  }

  private acceptsGesture(target: EventTarget | null): boolean {
    return (
      !commercialEnabled &&
      this.state() === 'automatic' &&
      target instanceof Node &&
      !this.body().nativeElement.contains(target)
    );
  }

  private gesture(delta: number): void {
    if (this.state() !== 'automatic' || delta > -64) return;
    const body = this.body().nativeElement;
    if (body.contains(document.activeElement)) return;
    const form = body.querySelector('form');
    if (
      form &&
      Array.from(new FormData(form)).some(
        ([key, value]) => !['formName', 'interest'].includes(key) && value,
      )
    )
      return;
    this.dismiss();
  }

  protected wheel(event: WheelEvent): void {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (!this.acceptsGesture(event.target) || event.deltaY >= 0) {
      this.distance = 0;
      return;
    }
    // Only combine nearby upward trackpad deltas for intentional dismissal.
    if (event.timeStamp - this.lastWheel > 150) this.distance = 0;
    this.lastWheel = event.timeStamp;
    const delta =
      event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    this.distance += delta;
    this.gesture(this.distance);
  }

  protected touchStart(event: TouchEvent): void {
    this.endTouch();
    const point = event.touches[0];
    this.touch =
      event.touches.length === 1 && this.acceptsGesture(event.target)
        ? { x: point.clientX, y: point.clientY }
        : null;
    // Capture only backdrop gestures while the document is locked.
    if (this.touch) window.addEventListener('touchmove', this.onMove, { passive: false });
  }

  private readonly onMove = (event: TouchEvent) => {
    if (!this.touch || !event.cancelable) return;
    event.preventDefault();
  };

  protected endTouch(): void {
    this.touch = null;
    window.removeEventListener('touchmove', this.onMove);
  }

  protected touchEnd(event: TouchEvent): void {
    const start = this.touch;
    this.endTouch();
    if (!start || !this.acceptsGesture(event.target)) return;
    const point = event.changedTouches[0];
    const delta = start.y - point.clientY;
    if (Math.abs(delta) > Math.abs(start.x - point.clientX)) this.gesture(delta);
  }
}
