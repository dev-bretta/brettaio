import { Injectable, NgZone, inject, signal } from '@angular/core';

type Scene = 'pricing' | 'contact';
type Stage =
  | 'INTRODUCTION'
  | 'NARRATIVE'
  | 'PORTFOLIO'
  | 'PRICING_EMERGENCE'
  | 'PRICING_INTERACTIVE'
  | 'PRICING_RECESSION'
  | 'CONTACT_EMERGENCE'
  | 'CONTACT_INTERACTIVE'
  | 'CONTACT_RECESSION'
  | 'FOOTER';
interface Panel {
  element: HTMLDialogElement;
  settle: (trigger?: HTMLElement) => void;
  leave?: () => void;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Distances are relative to the measured space between the mosaic and closing scene.
const priceStart = 0.85,
  priceEnd = 1.45,
  mid = 2.1,
  formStart = 2.75,
  formEnd = 3.35,
  exit = 4.1,
  length = 4.5;
const center = (kind: Scene) =>
  kind === 'pricing' ? (priceStart + priceEnd) / 2 : (formStart + formEnd) / 2;

@Injectable({ providedIn: 'root' })
export class JourneyMotion {
  readonly phase = signal<'idle' | 'emerging' | 'interactive' | 'receding'>('idle');
  readonly scene = signal<Scene | null>(null);
  readonly stage = signal<Stage>('INTRODUCTION');
  readonly automatic = signal(false);
  private readonly zone = inject(NgZone);
  private panels: Partial<Record<Scene, Panel>> = {};
  private frame = 0;
  private manual = false;
  private start = 0;
  private unit = 1;
  private previous?: number;
  private workPosition?: [number, number];
  draw?: (progress: number, kind: Scene, passage?: number) => void;
  finishPricing?: () => void;

  register(kind: Scene, element: HTMLDialogElement, settle: Panel['settle'], leave?: () => void) {
    const panel = { element, settle, leave };
    this.panels[kind] = panel;
    return () => {
      if (this.panels[kind] === panel) {
        if (this.scene() === kind) this.clear();
        delete this.panels[kind];
      }
    };
  }
  begin() {
    this.clear();
    this.previous = undefined;
    this.workPosition = undefined;
    const escape = (e: KeyboardEvent) => {
      const kind = this.scene();
      if (e.key !== 'Escape' || !kind || document.querySelector('dialog:modal')) return;
      if (this.automatic()) {
        if (this.panels[kind]?.element.open)
          this.panels[kind]?.element.dispatchEvent(new Event('cancel', { cancelable: true }));
        else this.dismiss(kind);
      } else this.clear();
    };
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('keydown', escape);
      this.clear();
    };
  }
  // Document position drives both directions. Only manual dialogs lock the page.
  travel(
    y: number,
    start: number,
    end: number,
    before: 'INTRODUCTION' | 'NARRATIVE' | 'PORTFOLIO',
  ) {
    if (this.manual || document.querySelector('dialog:modal')) return;
    this.start = start;
    this.unit = Math.max(1, (end - start) / length);
    let t = (y - start) / this.unit;
    const last = this.previous;
    this.previous = t;
    if (reduced()) {
      if (this.automatic()) this.clear();
      return;
    }
    // A long fling can jump over a whole interactive interval. Land on the
    // nearest missed surface, then let fresh input move in either direction.
    if (last !== undefined) {
      const stop =
        last < priceStart && t > priceEnd
          ? 'pricing'
          : last < formStart && t > formEnd
            ? 'contact'
            : last > formEnd && t < formStart
              ? 'contact'
              : last > priceEnd && t < priceStart
                ? 'pricing'
                : null;
      if (stop) {
        t = this.previous = center(stop);
        this.scroll(t);
      }
    }
    if (t <= 0 || t >= exit) {
      if (this.automatic()) this.clear();
      this.stage.set(t <= 0 ? before : 'FOOTER');
      return;
    }
    const kind: Scene = t < mid ? 'pricing' : 'contact';
    const amount =
      kind === 'pricing'
        ? clamp(Math.min(t / priceStart, (mid - t) / (mid - priceEnd)))
        : clamp(Math.min((t - mid) / (formStart - mid), (exit - t) / (exit - formEnd)));
    const current = this.scene();
    if (current && this.panels[current]?.element.open) {
      if (current === kind && amount === 1) return;
      this.leave(current);
    }
    this.automatic.set(true);
    const receding = kind === 'pricing' ? t > priceEnd : t > formEnd;
    const passage = clamp((t - priceEnd) / (mid - priceEnd)) + clamp((t - mid) / (formStart - mid));
    this.paint(kind, amount, passage, receding);
    if (amount === 1) this.panels[kind]?.settle();
  }
  private scroll(t: number, smooth = false) {
    window.scrollTo({
      top: this.start + t * this.unit,
      behavior: smooth && !reduced() ? 'smooth' : 'instant',
    });
  }
  private leave(kind: Scene) {
    this.panels[kind]?.element.close();
    this.panels[kind]?.leave?.();
    if (kind === 'pricing') this.finishPricing?.();
  }
  // Work pages keep their own short editorial pricing and callback markers.
  sample(price: number, end: number, down: boolean) {
    const last = this.workPosition;
    this.workPosition = [price, end];
    if (this.manual || document.querySelector('dialog:modal') || reduced() || !last) return;
    const kind = price > 0 && last[0] < 1 ? 'pricing' : end > 0 && last[1] < 1 ? 'contact' : null;
    if (!kind || (!this.scene() && !down)) {
      if (this.scene()) this.clear();
      return;
    }
    const t = clamp(kind === 'pricing' ? price : end);
    this.paint(kind, t);
    if (t === 1) {
      this.manual = true;
      this.panels[kind]?.settle();
      if (!this.panels[kind]?.element.open) this.clear();
    }
  }
  private paint(kind: Scene, p: number, passage = 0, receding = false) {
    const old = this.scene();
    if (old && old !== kind) this.resetElement(old);
    this.scene.set(kind);
    this.phase.set(receding ? 'receding' : 'emerging');
    this.stage.set(
      kind === 'pricing'
        ? receding
          ? 'PRICING_RECESSION'
          : 'PRICING_EMERGENCE'
        : receding
          ? 'CONTACT_RECESSION'
          : 'CONTACT_EMERGENCE',
    );
    const body = document.body;
    body.dataset['journey'] = kind;
    body.style.setProperty('--travel', String(p));
    body.style.setProperty('--recede', String(passage && passage < 2 ? 0 : clamp(1 - p * 3)));
    const el = this.panels[kind]?.element;
    if (el) {
      el.inert = true;
      el.classList.add('approach');
    }
    this.draw?.(passage > 0 && passage < 2 ? 1 : p, kind, passage);
  }
  private animate(update: (p: number) => void, finish: () => void, duration = 440) {
    const start = performance.now();
    cancelAnimationFrame(this.frame);
    const tick = (now: number) => {
      const t = clamp((now - start) / duration);
      update(t);
      if (t < 1) this.frame = requestAnimationFrame(tick);
      else finish();
    };
    if (reduced()) {
      finish();
      return;
    }
    this.zone.runOutsideAngular(() => (this.frame = requestAnimationFrame(tick)));
  }
  launch(kind: Scene, show: () => void) {
    this.clear();
    this.manual = true;
    this.scene.set(kind);
    this.animate(
      (t) => this.paint(kind, 1 - (1 - t) ** 2),
      () => {
        show();
        if (!this.panels[kind]?.element.open) this.clear();
      },
    );
  }
  continueToContact(trigger?: HTMLElement) {
    if (this.automatic()) {
      this.scroll(center('contact'), true);
      return;
    }
    const panel = this.panels.pricing!.element;
    panel.focus({ preventScroll: true });
    panel.querySelector<HTMLElement>('.sheet')!.inert = true;
    this.animate(
      (t) => {
        document.body.toggleAttribute('data-passage', true);
        document.body.style.setProperty('--depart', String(Math.min(1, 2 * t)));
        if (t > 0.5) this.paint('contact', 2 * t - 1, 2 * t);
        else this.draw?.(1, 'pricing', 2 * t);
      },
      () => {
        panel.close();
        this.finishPricing?.();
        this.resetPassage();
        this.scene.set('contact');
        this.panels.contact?.settle(trigger);
      },
      680,
    );
  }
  interactive(kind: Scene) {
    this.scene.set(kind);
    this.phase.set('interactive');
    this.stage.set(kind === 'pricing' ? 'PRICING_INTERACTIVE' : 'CONTACT_INTERACTIVE');
    this.resetElement(kind);
    if (!reduced()) {
      document.body.dataset['journey'] = kind;
      document.body.style.setProperty('--recede', '0');
    }
  }
  dismiss(kind: Scene) {
    if (this.automatic()) {
      this.previous = kind === 'pricing' ? -0.04 : length;
      this.scroll(this.previous);
    }
    this.clear();
  }
  private resetElement(kind: Scene) {
    const el = this.panels[kind]?.element;
    if (el) {
      el.inert = false;
      el.classList.remove('approach');
    }
  }
  private resetPassage() {
    document.body.removeAttribute('data-passage');
    document.body.style.removeProperty('--depart');
    const sheet = this.panels.pricing?.element.querySelector<HTMLElement>('.sheet');
    if (sheet) sheet.inert = false;
  }
  private clear() {
    cancelAnimationFrame(this.frame);
    const kind = this.scene();
    if (kind) {
      if (this.automatic() && this.panels[kind]?.element.open) this.leave(kind);
      this.resetElement(kind);
      this.resetPassage();
      delete document.body.dataset['journey'];
      document.body.style.removeProperty('--travel');
      document.body.style.removeProperty('--recede');
      this.draw?.(0, kind);
    }
    this.phase.set('idle');
    this.scene.set(null);
    this.automatic.set(false);
    this.manual = false;
  }
}
