import {flagship} from '../../site/london-links';
import {
  Component,
  inject,
  signal,
  afterNextRender,
  ElementRef,
  viewChild,
  DestroyRef,
} from '@angular/core';
import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { ProjectCard } from './project-card';
import { ActivatedRoute } from '@angular/router';
import { restaurantPages } from '../../data/restaurant-pages';
import { ContactDialog } from '../../components/lead-form/contact-dialog';
import { applyWorkHead } from './work.head';
import { projectFor, projects, review, servicesFor, workPath } from './work.links';

@Component({
  selector: 'bretta-work',
  imports: [ContactDialog, ProjectCard],
  templateUrl: './work.html',
  styleUrls: ['./work.cover.css', './work.css'],
})
export class Work {
  protected readonly project = projectFor(
    inject(ActivatedRoute).snapshot.data['workPath'].split('/')[2],
  );
  protected readonly london='/'+flagship;
  protected readonly projects = projects;
  protected readonly review = review;
  protected readonly workPath = workPath;
  protected readonly related = projects.filter((p) => this.project?.related.includes(p.id));
  protected readonly services = this.project ? servicesFor(this.project) : [];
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

  protected readonly enzo = this.project?.id === 'enzo-concrete';
  protected readonly autoPricing = !this.project || this.project.industry === 'construction';
  protected readonly flow = inject(PricingExperienceCoordinator);
  private readonly pricing = viewChild.required<ElementRef>('pricing');

  private readonly contact = viewChild.required(ContactDialog);
  protected ask(trigger: HTMLElement, interest: 'custom-concept' | 'education-mentoring') {
    this.flow.entryPoint = 'custom';
    this.flow.requestCustomConcept(interest);
    this.contact().open(trigger);
  }
  constructor() {
    applyWorkHead(this.project);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const stop = this.flow.motion.begin();
      let last = scrollY,
        frame = 0;
      const sample = () => {
        frame = 0;
        const v = innerHeight;
        const price = this.pricing().nativeElement.getBoundingClientRect();
        const bottom = document.documentElement.scrollHeight - v;
        this.flow.motion.sample(
          this.autoPricing
            ? (v * 0.92 - price.top) / Math.min(v * 0.85, price.height + v * 0.35)
            : -1,
          1 + (scrollY - bottom + 2) / (v * 0.75),
          scrollY > last,
        );
        last = scrollY;
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(sample);
      };
      sample();
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      destroy.onDestroy(() => {
        stop();
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        this.flow.project.set(null);
      });
    });
  }
}
