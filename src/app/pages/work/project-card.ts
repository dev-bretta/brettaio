import { Component, input } from '@angular/core';
import type { Project } from './work.types';
import { workPath } from './work.links';
@Component({
  selector: 'bretta-project-card',
  template: ` @let p = project();
    <article [attr.data-project]="p.id">
      <a class="photo" [href]="path(p)" [attr.aria-label]="'View ' + p.name + ' case study'">
        <picture>
          <source media="(max-width: 720px)" [srcset]="'/work-media/' + p.image + '-small.webp'" />
          <img
            [src]="'/work-media/' + p.image + '.webp'"
            [alt]="p.alt"
            width="1200"
            height="800"
            loading="lazy"
          />
        </picture>
        <span>{{ p.discipline }}</span>
      </a>
      <div class="copy">
        <small>{{ p.market }}</small>
        <h3>{{ p.name }}</h3>
        <strong>{{ p.problem }}</strong>
        <p>{{ p.description }}</p>
        <div class="tech">{{ p.technology }}</div>
        <div class="actions">
          <a [href]="path(p)">View case study ↗</a>
          @if (p.demo) {
            <a [href]="p.demo">Visit restaurant website ↗</a>
            <a [href]="p.demo + '#menu'">Explore menu ↓</a>
          } @else if (p.website) {
            <a [href]="p.website" target="_blank" rel="noreferrer nofollow"
              >Visit website ↗</a
            >
          } @else if (p.id === 'restaurant-menu-development') {
            <a [href]="path(p) + '#comparison'">Compare menus ↓</a>
          }
        </div>
      </div>
    </article>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    article {
      height: 100%;
      display: flex;
      flex-direction: column;
      border-radius: 24px;
      background: linear-gradient(140deg, var(--surface), var(--base));
      overflow: hidden;
      border: 1px solid #ffffff27;
      box-shadow: var(--raised-control);
      color: #fffbf5;
    }
    .photo {
      display: block;
      position: relative;
      overflow: hidden;
    }
    img {
      width: 100%;
      height: clamp(210px, 20vw, 420px);
      object-fit: cover;
    }
    @supports (animation-timeline: view()) {
      @media (prefers-reduced-motion: no-preference) {
        img {
          animation: drift linear both;
          animation-timeline: view();
        }
        @keyframes drift {
          from {
            translate: 0 -3%;
            scale: 1.07;
          }
          to {
            translate: 0 3%;
            scale: 1.07;
          }
        }
      }
    }
    .photo span {
      position: absolute;
      bottom: 14px;
      left: 18px;
      font-weight: 600;
      font-size: 0.8rem;
      padding: 7px 13px;
      background: #0d0c14da;
      border-radius: 16px;
    }
    .copy {
      padding: clamp(19px, 2.1vw, 38px);
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: start;
    }
    small,
    .tech {
      color: var(--accent);
      font-size: 0.8rem;
      letter-spacing: 0.06em;
    }
    h3 {
      font: clamp(1.85rem, 3vw, 3.6rem)/1 Georgia;
      letter-spacing: -0.042em;
      margin: 0.6rem 0 1.2rem;
    }
    strong {
      font-size: 1.07rem;
    }
    p {
      margin: 0.5rem 0 1rem;
      color: #eee7ec;
      max-width: 52ch;
    }
    .tech {
      margin-top: auto;
    }
    .actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      margin-top: 1.4rem;
    }
    .actions a {
      display: flex;
      align-items: center;
      min-height: 48px;
      border-radius: 20px;
      box-shadow: var(--raised-control);
      background: var(--surface);
      padding: 0 15px;
      font-size: 0.87rem;
      font-weight: 600;
    }
    .actions a:first-child {
      color: #20111c;
      background: var(--accent);
    }
    a:hover {
      filter: brightness(1.13);
    }
    a:active {
      filter: brightness(0.9);
    }
    a:focus-visible {
      outline: 3px solid var(--accent);
      outline-offset: -3px;
    }
    @media (min-width: 940px) {
      :host(.featured) article {
        display: grid;
        grid-template-columns: 1.2fr 1fr;
      }
      .featured .photo {
        min-height: 22rem;
      }
      :host(.featured) img {
        position: absolute;
        height: 100%;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      img {
        transition: transform 0.5s;
      }
      .photo:hover img {
        transform: scale(1.035);
      }
    }
  `,
})
export class ProjectCard {
  readonly project = input.required<Project>();
  protected path = workPath;
}
