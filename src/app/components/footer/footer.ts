import { Component } from '@angular/core';

@Component({
  selector: 'bretta-footer',
  template: `
    <footer class="border-t border-white/10 bg-[#05070D]">
      <div class="mx-auto max-w-7xl overflow-hidden px-6 pt-6 pb-48 md:pb-6">
        <nav aria-label="Explore Bretta" class="mb-6 flex flex-wrap justify-center gap-6 text-white">
          <a class="py-3 underline" href="/services">Compare services</a>
          <a class="py-3 underline" href="/locations">Ontario locations</a>
        </nav>
        <p class="text-center text-sm/6 text-[#9FB2C7]">
          © 2026 Bretta Etc Ltd. All rights reserved.
        </p>
        <p class="text-center text-sm/6 text-[#9FB2C7]">
          [-o-] Always Was. Always Will Be. [-o-]
        </p>
      </div>
    </footer>
  `,
  styles: [],
})
export class Footer {}
