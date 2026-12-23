import { signal } from '@angular/core';
import { labels } from './enquiry';

type Widget = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
  reset(id: string): void;
};
let loading: Promise<Widget> | undefined;
function loadWidget() {
  return (loading ??= new Promise<Widget>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    const timer = setTimeout(fail, 12000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error('Turnstile unavailable'));
    }
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      const api = (window as Window & { turnstile?: Widget }).turnstile;
      if (api) resolve(api);
      else fail();
    };
    document.head.append(script);
  }));
}

export class ContactCheck {
  readonly token = signal('');
  readonly error = signal('');
  private api?: Widget;
  private id?: string;
  private generation = 0;

  close() {
    this.generation++;
    this.token.set('');
    this.error.set('');
    if (this.id !== undefined) this.api?.remove(this.id);
    this.id = undefined;
  }

  async open(element: HTMLElement) {
    this.close();
    const generation = this.generation;
    const current = () => generation === this.generation;
    const fail = (message: string) => {
      if (current()) {
        this.token.set('');
        this.error.set(message);
      }
    };
    try {
      const res = await fetch('/api/contact/turnstile', { signal: AbortSignal.timeout(6000) });
      const { sitekey } = await res.json();
      if (!res.ok || !sitekey) throw new Error('Configuration unavailable');
      if (!current()) return;
      const api = await loadWidget();
      if (!current()) return;
      this.api = api;
      this.id = api.render(element, {
        sitekey,
        action: 'contact',
        theme: 'dark',
        size: element.clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        retry: 'never',
        'refresh-expired': 'manual',
        callback: (token: string) => {
          if (current()) {
            this.token.set(token);
            this.error.set('');
          }
        },
        'expired-callback': () => fail(labels.expired),
        'timeout-callback': () => fail(labels.expired),
        'error-callback': () => {
          fail(labels.unavailable);
          return true;
        },
      });
    } catch {
      fail(labels.unavailable);
    }
  }

  retry(element: HTMLElement) {
    this.token.set('');
    this.error.set('');
    if (this.id === undefined) void this.open(element);
    else this.api?.reset(this.id);
  }
}
