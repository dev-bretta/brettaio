import { Component, input, output } from '@angular/core';
export type CtaDockAction = 'email' | 'sms' | 'call' | 'top';
@Component({
  selector: 'bretta-cta-dock',
  template: ` <nav aria-label="Quick actions">
    <a
      [href]="callHref()"
      [attr.aria-label]="'Call ' + business()"
      (click)="actionTriggered.emit('call')"
    >
      <svg viewBox="0 0 24 24">
        <path d="M5 3h4l1.5 5-3 2a18 18 0 0 0 7 7l2-3 5 1.5v4C21 25 0 15 3 4Z" /></svg
      >Call
    </a>
    @if (menu()) {
      <a [href]="menu()" aria-label="Explore menu" (click)="menuRequested.emit()"
        ><svg viewBox="0 0 24 24">
          <path d="M3 4h7q2 0 2 2 0-2 2-2h7v16h-7q-2 0-2 1-1-1-2-1H3Z M12 6v14" /></svg
        >Menu</a
      >
      <a [href]="directions()" aria-label="Directions"
        ><svg viewBox="0 0 24 24">
          <path d="M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12Z" />
          <circle cx="12" cy="10" r="3" /></svg
        >Directions</a
      >
    } @else {
      <a [href]="smsHref()" aria-label="Text Bretta" (click)="actionTriggered.emit('sms')"
        ><svg viewBox="0 0 24 24"><path d="M3 4h18v14H9l-6 4Z M7 9h10M7 13h6" /></svg>Text</a
      >
      <a [href]="emailHref()" aria-label="Email Bretta" (click)="actionTriggered.emit('email')"
        ><svg viewBox="0 0 24 24"><path d="M2 5h20v14H2Z M2 6l10 7L22 6" /></svg>Email</a
      >
    }
    <button aria-label="Back to top" (click)="top()">
      <svg viewBox="0 0 24 24"><path d="M5 13l7-7 7 7M12 6v15" /></svg>Top
    </button>
  </nav>`,
  styles: `
    nav {
      display: none;
    }
    @media (max-width: 767px) {
      nav {
        position: fixed;
        z-index: 61;
        left: 50%;
        transform: translateX(-50%);
        bottom: calc(9px + env(safe-area-inset-bottom));
        display: flex;
        gap: 6px;
        padding: 6px;
        border-radius: 25px;
        background: var(--surface, #181323);
        box-shadow:
          0 8px 25px #05041280,
          inset 0 1px #fff3;
      }
      svg {
        height: 19px;
        stroke: currentColor;
        stroke-width: 1.7;
        fill: none;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      a,
      button {
        width: clamp(62px, 20vw, 82px);
        min-height: 50px;
        display: grid;
        justify-items: center;
        align-content: center;
        gap: 3px;
        background: #ffffff09;
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        border-radius: 20px;
        box-shadow: var(--raised-control);
      }
      :focus-visible {
        outline: 2px solid #ffaf80;
      }
      a:active,
      button:active {
        background: #ffffff24;
      }
    }
  `,
})
export class CtaDock {
  readonly emailHref = input('');
  readonly smsHref = input('');
  readonly menu = input('');
  readonly directions = input('');
  readonly business = input('Bretta');
  readonly callHref = input.required<string>();
  readonly actionTriggered = output<CtaDockAction>();
  readonly menuRequested = output<void>();
  top() {
    if (!this.menu()) this.actionTriggered.emit('top');
    else
      window.scrollTo({
        top: 0,
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      });
  }
}
