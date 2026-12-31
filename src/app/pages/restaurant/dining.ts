import {
  Component,
  computed,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core';
import type { RestaurantMenuItem, RestaurantMenuSection } from '../../data/restaurant-site-input';
import { ContactDialog } from '../../components/lead-form/contact-dialog';
import { CtaDock } from '../../components/cta-dock/cta-dock';
import { Restaurant } from './restaurant';

const pub = {
  hero: 'patio',
  images: ['wings', 'burger', 'patio'],
  categories: ["Jimbo's Signature Wings", 'Fresh Housemade Burgers', 'Daily Specials'],
};
const grill = {
  hero: 'nachos',
  images: ['nachos', 'fish', 'drinks'],
  categories: ['Fan Favourites', 'Dinner Entrees', 'Burgers'],
};

@Component({
  selector: 'bretta-dining',
  imports: [CtaDock,ContactDialog],
  templateUrl: './dining.html',
  styleUrls: ['./dining.css', './dining-menu.css'],
})
export class Dining extends Restaurant {
  protected readonly isPub = computed(() => this.restaurant()?.slug === 'jimbos-pub');
  protected readonly theme = computed(() => (this.isPub() ? pub : grill));
  protected readonly path = computed(() => '/restaurants/' + this.restaurant()?.slug);
  protected readonly query = signal('');
  protected readonly selected = signal('');
  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    return (this.restaurant()?.menuSections ?? [])
      .filter((s) => !this.selected() || s.title === this.selected())
      .map((s) => ({
        ...s,
        items: s.items.filter((item) =>
          [item.name, item.description, s.title].join(' ').toLowerCase().includes(q),
        ),
      }))
      .filter((s) => s.items.length);
  });
  protected readonly detail = signal<{
    item: RestaurantMenuItem;
    category: RestaurantMenuSection;
  } | null>(null);
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('dish');
  protected filter(category: string) {
    this.query.set('');
    this.selected.set(category);
    document
      .getElementById('menu')
      ?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      });
  }
  protected inspect(item: RestaurantMenuItem, category: RestaurantMenuSection) {
    this.detail.set({ item, category });
    this.modal().nativeElement.showModal();
  }
}
