import { Component, computed, input, inject, signal, ElementRef, viewChild } from '@angular/core';
import { commercialEnabled } from '../../pages/work/work.links';
import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { RouterLink } from '@angular/router';
import { BrettaRetroLogo } from '../bretta-logo/bretta-logo';

@Component({
  selector: 'bretta-header',
  imports: [RouterLink, BrettaRetroLogo],
  template: `<header
    [class.editorial]="
      path().startsWith('/work') || path().startsWith('/restaurants/') || expanded()
    "
    (keydown.escape)="collapse(true)"
    (focusout)="leave($event)"
  >
    <nav aria-label="Global">
      <a routerLink="/" class="brand" aria-label="Bretta home" (click)="home($event)">
        <bretta-retro-logo sizes="(max-width:640px) 110px, (max-width:960px) 132px, 166px" />
      </a>
      @if (enabled()) {
        <button
          #toggle
          class="toggle"
          aria-controls="navigation"
          [attr.aria-expanded]="expanded()"
          (click)="expanded.set(!expanded())"
        >
          {{ expanded() ? 'Close' : 'Menu' }}<span></span>
        </button>
        <div id="navigation" [class.expanded]="expanded()">
          <a class="work-link" href="/work" (click)="collapse()">Work</a>
          <button #price aria-haspopup="dialog" (click)="flow.showPricing?.(origin(price))">
            Pricing
          </button>
          <button #call aria-haspopup="dialog" (click)="flow.showContact?.(origin(call))">
            Contact
          </button>
        </div>
      }
    </nav>
  </header>`,
  styles: `
    header {
      position: fixed;
      inset: 0 0 auto;
      z-index: 50;
      pointer-events: none;
      background: linear-gradient(#08061170, transparent);
    }
    header.editorial {
      background: #100d17f7;
    }
    nav {
      width: 80%;
      margin: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: clamp(9px, 1.45vh, 20px) 0;
    }
    .brand {
      width: clamp(110px, 11vw, 166px);
      min-height: 48px;
      display: grid;
      align-items: center;
    }
    a,
    button {
      pointer-events: auto;
      cursor: pointer;
    }
    div {
      display: flex;
      gap: clamp(28px, 3.4vw, 72px);
    }
    div > *,
    .toggle {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 48px;
      min-width: 48px;
      color: #fff9f3;
      font-size: clamp(1rem, 1.18vw, 1.3rem);
      font-weight: 500;
      letter-spacing: 0.012em;
      transition: color 0.2s;
    }
    div > *:after {
      content: '';
      position: absolute;
      bottom: 5px;
      left: 0;
      right: 0;
      height: 1px;
      background: currentColor;
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.26s ease;
    }
    div > *:is(:hover, :focus-visible, .active),
    .toggle:hover {
      color: var(--amber);
    }
    div > *:is(:hover, :focus-visible):after {
      transform: scaleX(1);
    }
    :focus-visible {
      outline: 2px solid var(--amber);
      outline-offset: 3px;
    }
    .toggle {
      display: none;
    }
    @media (max-width: 760px) {
      nav {
        width: 89%;
      }
      .toggle {
        display: flex;
        gap: 12px;
      }
      span {
        width: 23px;
        height: 9px;
        border-block: 1px solid var(--amber);
        transition: transform 0.25s;
      }
      [aria-expanded='true'] span {
        transform: rotate(90deg);
      }
      div {
        position: absolute;
        inset: 100% 0 auto;
        background: #100d17fa;
        justify-content: space-between;
        padding: 6px 5.5% 18px;
        gap: 8px;
        transition:
          opacity 0.2s,
          transform 0.24s;
      }
      div:not(.expanded) {
        visibility: hidden;
        opacity: 0;
        transform: translateY(-9px);
      }
    }
    @media (max-height: 460px) {
      .brand {
        width: 85px;
      }
      nav {
        padding-block: 4px;
      }
    }
  `,
})
export class Header {
  readonly path = input('');
  protected readonly flow = inject(PricingExperienceCoordinator);
  protected readonly enabled = computed(() => commercialEnabled && !this.path().startsWith('/thank-you'));
  protected readonly expanded = signal(false);
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
  protected home(event: MouseEvent) {
    this.collapse();
    if (this.path() === '/' && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }
  protected collapse(focus = false) {
    this.expanded.set(false);
    if (focus) this.toggle()?.nativeElement.focus({ preventScroll: true });
  }
  protected leave(event: FocusEvent) {
    if (
      event.relatedTarget instanceof Node &&
      !(event.currentTarget as HTMLElement).contains(event.relatedTarget)
    )
      this.collapse();
  }
  protected origin(button: HTMLElement) {
    const target = this.expanded() ? this.toggle()?.nativeElement : button;
    this.collapse();
    return target;
  }
}
