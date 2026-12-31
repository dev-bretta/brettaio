import { Component, inject, signal, afterNextRender, ElementRef, DestroyRef } from '@angular/core';
import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { CommercialInsert } from '../../commercial/insert';
import { ActivatedRoute } from '@angular/router';
import { restaurantPages } from '../../data/restaurant-pages';
import { ContactDialog } from '../../components/lead-form/contact-dialog';
import { applyWorkHead } from './work.head';
import { projectFor, projects, workPath } from './work.links';

@Component({
  selector: 'bretta-work',
  imports: [ContactDialog, CommercialInsert],
  templateUrl: './work.html',
  styleUrls: ['./work.cover.css', './work.css'],
})
export class Work {
  protected readonly project = projectFor(
    inject(ActivatedRoute).snapshot.data['workPath'].split('/')[2],
  );
  protected readonly workPath = workPath;
  protected readonly related = projects.filter((p) => this.project?.related.includes(p.id));
  protected readonly hero = this.project?.image ?? 'overview';

  protected readonly menuExamples =
    this.project?.id === 'restaurant-menu-development'
      ? this.related.flatMap((project) => {
          const menu = restaurantPages
            .get(project.id)
            ?.menuSections.find((s) => s.title.endsWith('Burgers'));
          return menu && project.demo ? [{ project, menu }] : [];
        })
      : [];
  protected readonly example = signal(0);

  constructor() {
    applyWorkHead(this.project);
    const flow = inject(PricingExperienceCoordinator);
    const host = inject(ElementRef<HTMLElement>);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      flow.project.set(this.project?.id ?? null);
      const stop = flow.motion.bindWork(host.nativeElement);
      destroy.onDestroy(() => {
        stop();
        flow.project.set(null);
      });
    });
  }
}
