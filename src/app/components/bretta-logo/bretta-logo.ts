import { Component, input } from '@angular/core';

@Component({
  selector: 'bretta-retro-logo',
  standalone: true,
  template: `
    <img
      src="/brand/brettaio-480.webp"
      srcset="/brand/brettaio-480.webp 480w, /brand/brettaio-960.webp 960w, /brand/brettaio-1920.webp 1920w"
      [attr.sizes]="sizes()"
      width="480"
      height="259"
      alt="Brettaio — Better Websites"
      decoding="async"
    />
  `,
  styles: `
    :host { display: block; width: 100%; max-width: 360px; margin-inline: auto; }
    img { display: block; width: 100%; height: auto; }
  `,
})
export class BrettaRetroLogo {
  readonly sizes = input.required<string>();
}
