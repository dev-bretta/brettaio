import { Component } from '@angular/core';

@Component({
  selector: 'bretta-footer',
  template: `
    <footer class="border-t border-white/10 bg-[#05070D]">
      <div class="mx-auto max-w-7xl overflow-hidden px-6 py-6">
        <p class="text-center text-sm/6 text-[#9FB2C7]">
          © 2026 Bretta Etc Ltd. All rights reserved.
        </p>
        <p class="text-center text-sm/6 text-[#9FB2C7]">
          [-o-] Always Was. Always Will Be. [-o-]
        </p>
      </div>
    </footer>
  `,
  styles: [`
    footer {text-align:center;padding-bottom:env(safe-area-inset-bottom)}
    @media (max-width:767px) {footer {padding-bottom:4.8rem}}
  `],
})
export class Footer {}
