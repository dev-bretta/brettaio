import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrettaRetroLogo } from '../bretta-logo/bretta-logo';

@Component({
  selector: 'bretta-header',
  imports: [RouterLink, BrettaRetroLogo],
  template: `
    <header class="fixed inset-x-0 top-0 z-50 pointer-events-none bg-transparent">
      <nav
        aria-label="Global"
        class="mx-auto flex max-w-7xl items-center px-6 py-4 sm:px-8 md:py-6"
      >
        <a routerLink="/" class="pointer-events-auto -m-1.5 p-1.5">
          <bretta-retro-logo
            sizes="(max-height: 360px) 76px, (max-height: 740px) 112px, (max-width: 767px) 144px, 184px"
          />
          <span class="sr-only">Home</span>
        </a>
      </nav>
    </header>
  `,
  styles: [`
    bretta-retro-logo { width: 184px }
    @media (max-width: 767px) {
      bretta-retro-logo { width: 144px }
    }
    @media (max-height: 740px) {
      bretta-retro-logo { width: 112px }
    }
    @media (max-height: 360px) {
      bretta-retro-logo { width: 76px }
    }
    a:focus:not(:focus-visible) { outline: none }
    a:focus-visible { outline: 2px solid #ceb5ff; outline-offset: 3px }
  `],
})
export class Header {}
