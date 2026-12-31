import { Component, ChangeDetectorRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { workPath } from '../pages/work/work.links';
import type { Project } from '../pages/work/work.types';
import { PricingExperienceCoordinator } from './pricing-experience.coordinator';

@Component({
  selector: 'bretta-project-popup',
  template: `<dialog
    #detail
    aria-labelledby="project-title"
    (cancel)="$event.preventDefault(); close()"
    (click)="backdrop($event)"
  >
    @if (project(); as p) {
      <article [attr.data-project]="p.id">
        <button class="close" type="button" autofocus aria-label="Close project" (click)="close()">
          ×
        </button>
        <img [src]="'/work-media/' + p.image + '.webp'" [alt]="p.alt" />
        <div>
          <small>{{ p.market }}</small>
          <h2 id="project-title">{{ p.name }}</h2>
          <p>{{ p.description }}</p>
          <strong>{{ p.technology }}</strong>
          @if (p.coverage; as coverage) {
            <p>{{ coverage.note }}</p>
          }
          <nav aria-label="Project links">
            @if (p.website) {
              <a [href]="p.website" rel="noreferrer nofollow" target="_blank"
                >Visit website ↗</a
              >
            } @else if (p.demo || p.id === 'restaurant-menu-development') {
              <a [href]="p.demo || '/restaurants/jimbos-pub#menu'"
                >{{ p.demo ? 'Visit restaurant' : 'Explore menu' }} ↗</a
              >
              @if (p.demo) {
                <a [href]="p.demo + '#menu'">Explore menu ↗</a>
              }
            }
            <a [href]="path(p)">Case study ↗</a>
          </nav>
          <button class="ask" type="button" (click)="close(true)">
            Discuss a similar project ↗
          </button>
        </div>
      </article>
    }
  </dialog>`,
  styleUrl: './project-popup.css',
})
export class ProjectPopup {
  protected readonly path = workPath;
  protected readonly project = signal<Project | null>(null);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('detail');
  private readonly flow = inject(PricingExperienceCoordinator);
  private readonly change = inject(ChangeDetectorRef);
  private origin?: HTMLElement;
  private scroll = 0;
  private closing = false;

  open(project: Project, origin: HTMLElement) {
    const el = this.dialog().nativeElement;
    if (el.open || !this.flow.canOpen()) return;
    this.origin = origin;
    this.scroll = scrollY;
    this.flow.project.set(project.id);
    this.project.set(project);
    this.change.detectChanges();
    el.showModal();
    el.scrollTop = 0;
    this.fly(el, origin, false);
  }
  private fly(el: HTMLDialogElement, origin: HTMLElement, reverse: boolean) {
    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = origin.getBoundingClientRect();
    el.getAnimations().forEach((a) => a.cancel());
    const to = el.getBoundingClientRect();
    const x = from.left - to.left + (from.width - to.width) / 2,
      y = from.top - to.top + (from.height - to.height) / 2;
    return el.animate(
      [
        {
          transform:
            'translate(' +
            x +
            'px,' +
            y +
            'px) scale(' +
            from.width / to.width +
            ',' +
            from.height / to.height +
            ')',
          opacity: 0.65,
        },
        { transform: 'none', opacity: 1 },
      ],
      {
        duration: reverse ? 210 : 340,
        direction: reverse ? 'reverse' : 'normal',
        easing: 'cubic-bezier(.22,.7,.18,1)',
      },
    );
  }
  protected backdrop(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.close();
  }
  protected async close(contact = false) {
    const el = this.dialog().nativeElement,
      origin = this.origin;
    if (!origin || !el.open || this.closing) return;
    this.closing = true;
    const flight = this.fly(el, origin, true);
    if (flight) await flight.finished.catch(() => {});
    el.close();
    this.closing = false;
    if (!origin.isConnected) return;
    window.scrollTo({ top: this.scroll, behavior: 'instant' });
    origin.focus({ preventScroll: true });
    if (contact) {
      this.flow.showContact?.(origin);
    }
    this.project.set(null);
  }
}
