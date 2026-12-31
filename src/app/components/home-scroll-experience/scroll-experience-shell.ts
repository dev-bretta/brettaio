import { flagship } from '../../site/london-links';
import { CommercialInsert } from '../../commercial/insert';
import { PricingExperienceCoordinator } from '../../commercial/pricing-experience.coordinator';
import { commercialEnabled } from '../../pages/work/work.links';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  ViewChild,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SERVICE_PAGE } from '../../site/service-context';
import { ContactDialog } from '../lead-form/contact-dialog';
import { RouterLink } from '@angular/router';

import { AnalyticsService } from '../../core/analytics/analytics.service';
import {
  HeroFrameRange,
  HeroStageFrameState,
  buildFrameRanges,
  buildHeroFrameState,
  buildSceneHeight,
  buildShaderTimeFromScroll,
} from '../../core/hero-scroll-motion/hero-scroll-motion';
import {
  ScrollExperienceAction,
  ScrollExperienceConfig,
  ScrollExperienceFrame,
} from './scroll-experience.types';

const HERO_VERTEX_SHADER = `
  attribute vec2 a_position;

  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const DEFAULT_FRAGMENT_SHADER = `
  precision highp float;

  uniform vec3 iResolution;
  uniform float iTime;

  #define T (sin(iTime * 0.6) * 16.0 + iTime * 1e2)
  #define P(z) vec3( \
    cos((z) * 0.011) * 16.0 + cos((z) * 0.012) * 24.0, \
    cos((z) * 0.01) * 4.0, \
    (z) \
  )
  #define N normalize
  #define R(a) mat2(cos((a) + vec4(0.0, 33.0, 11.0, 0.0)))

  vec4 tanhApprox(vec4 x) {
    vec4 e2x = exp(2.0 * x);
    return (e2x - 1.0) / (e2x + 1.0);
  }

  float boxen(vec3 p) {
    p = abs(fract(p / 20.0) * 20.0 - 10.0) - 1.0;
    return min(p.x, min(p.y, p.z));
  }

  vec4 lights;

  float mapScene(vec3 p, bool accumulateLights) {
    vec3 q = P(p.z);
    float g = q.y - p.y + 6.0;
    float m = boxen(p);

    p.xy -= q.xy;

    float red = length(p.xy - sin(p.z / 12.0 + vec2(0.0, 1.3)) * 12.0) - 1.0;
    float blue = length(p.xy - sin(p.z / 16.0 + vec2(0.0, 0.7)) * 16.0) - 2.0;
    float e = min(red, blue);

    if (accumulateLights) {
      lights += vec4(10.0, 2.0, 1.0, 0.0) / (0.1 + abs(red));
      lights += vec4(1.0, 2.0, 10.0, 0.0) / (0.1 + abs(blue) / 10.0);
    }

    p = abs(p);

    float tex = abs(
      length(sin(p * cos(p.yzx / 30.0) * 4.0) / (p * 4.0 + 0.0001))
    );
    float tun = min(32.0 - p.x - p.y, 24.0 - p.y);

    float d = max(min(m, g), tun) - tex;
    return min(e, d);
  }

  void main() {
    vec2 u = (gl_FragCoord.xy - iResolution.xy * 0.5) / iResolution.y;
    u.y -= 0.2;

    vec4 o = vec4(0.0);

    vec3 p = P(T);
    vec3 ro = p;
    vec3 Z = N(P(T + 2.0) - p);
    vec3 X = N(vec3(Z.z, 0.0, -Z.x));
    vec3 Y = cross(X, Z);

    vec2 rotated = R(sin(T * 0.005) * 0.4) * u;
    vec3 D = N(vec3(rotated, 1.0) * mat3(-X, Y, Z));

    float d = 0.0;
    float s = 0.0;

    lights = vec4(0.0);
    for (int step = 0; step < 100; step++) {
      p = ro + D * d;
      s = mapScene(p, true) * 0.8;
      d += s;
      o += lights + 1.0 / max(s, 0.01);
    }

    const float h = 0.005;
    const vec2 k = vec2(1.0, -1.0);

    vec3 n = N(
      k.xyy * mapScene(p + k.xyy * h, false) +
      k.yyx * mapScene(p + k.yyx * h, false) +
      k.yxy * mapScene(p + k.yxy * h, false) +
      k.xxx * mapScene(p + k.xxx * h, false)
    );

    o *= (0.1 + max(dot(n, -D), 0.0));

    vec4 ref = vec4(0.0);
    vec3 rp = p + n * 0.05;
    vec3 rdir = reflect(D, n);

    s = 0.0;
    lights = vec4(0.0);
    for (int step = 0; step < 50; step++) {
      rp += rdir * s;
      s = mapScene(rp, true) * 0.8;
      ref += lights + 1.0 / max(s, 0.01);
    }

    o += o * ref;

    vec4 graded = o / 1e9 * exp(vec4(8.0, 2.0, 1.75, 0.0) * d / 500.0);
    vec4 color = tanhApprox(graded);

    color.rgb = pow(color.rgb, vec3(0.92));
    color.rgb *= vec3(1.0, 0.96, 1.18);
    color.rgb = clamp(color.rgb, 0.0, 1.0);

    gl_FragColor = vec4(color.rgb, 1.0);
  }
`;

// Preserve the selected experience's heading and paragraph slots.
function fitLines(lines: string[], count: number): string[] {
  if (lines.length === count) return lines;
  if (count === 1) return [lines.join(' ')];
  // Prefer authored paragraph or sentence boundaries over mid-sentence breaks.
  if (lines.length > count) return [...lines.slice(0, count - 1), lines.slice(count - 1).join(' ')];
  const sentences = lines.join(' ').split(/(?<=[.!?]) +(?=[A-Z])/);
  if (sentences.length >= count) return fitLines(sentences, count);
  const words = lines.join(' ').split(' ');
  return Array.from({ length: count }, (_, i) =>
    words.splice(0, Math.ceil(words.length / (count - i))).join(' '),
  );
}

@Component({
  selector: 'bretta-scroll-experience-shell',
  imports: [RouterLink, ContactDialog, CommercialInsert],
  template: `
    <section
      #heroSection
      [class.reading]="reading()"
      class="relative z-10 text-white"
      [style.min-height]="sceneHeight()"
      [class.journey]="commercialEnabled"
    >
      <div class="sticky top-0 h-dvh overflow-hidden origin-top will-change-transform">
        <canvas #shaderCanvas class="absolute inset-0 h-full w-full" aria-hidden="true"></canvas>

        <div class="absolute inset-0 bg-black/50"></div>

        <div
          class="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-black/65"
        ></div>

        <div class="absolute inset-0 story">
          <div
            class="mx-auto flex h-full max-w-7xl items-start px-6 pt-28 pb-12 sm:px-8 sm:pt-32 sm:pb-16 md:items-end md:pt-36 md:pb-24 lg:px-8 lg:pb-32"
          >
            <div
              class="relative w-full max-w-5xl min-h-[28rem] sm:min-h-[30rem] md:min-h-[24rem] lg:min-h-[28rem]"
            >
              @for (frame of frames(); track $index; let frameIndex = $index) {
                <article
                  class="absolute inset-x-0 top-0 will-change-transform"
                  [style.opacity]="frameStates()[frameIndex].opacity"
                  [style.transform]="frameTransform(frameIndex)"
                  [style.filter]="frameFilter(frameIndex)"
                  [style.pointer-events]="frameStates()[frameIndex].pointerEvents"
                >
                  @if (frame.eyebrow) {
                    <p
                      class="mb-5 text-[11px] font-medium uppercase tracking-[0.28em] text-white/65 sm:text-xs"
                    >
                      {{ frame.eyebrow }}
                    </p>
                  }

                  <div class="space-y-1 sm:space-y-2">
                    @for (line of frame.titleLines; track $index) {
                      <h2
                        class="max-w-5xl break-words text-4xl font-semibold tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
                      >
                        {{ line }}
                      </h2>
                    }
                  </div>

                  @if (frame.bodyLines?.length) {
                    <div
                      class="mt-7 max-w-3xl space-y-4 text-base leading-7 text-white/80 sm:text-lg sm:leading-8"
                      [style.opacity]="frameStates()[frameIndex].bodyOpacity"
                    >
                      @for (line of frame.bodyLines; track $index) {
                        <p>{{ line }}</p>
                      }
                    </div>
                  }

                  @if (frame.actions?.length) {
                    <div
                      [attr.inert]="
                        !reading() && frameStates()[frameIndex].ctaOpacity < 0.1 ? '' : null
                      "
                      class="mt-10 flex flex-wrap items-center gap-3 sm:gap-4"
                      [style.opacity]="frameStates()[frameIndex].ctaOpacity"
                    >
                      @for (action of frame.actions; track action.label + action.href) {
                        @if (isScrollTarget(action.href)) {
                          <button
                            #trigger
                            type="button"
                            aria-haspopup="dialog"
                            (click)="contact.open(trigger)"
                            [class]="actionClass(action)"
                          >
                            {{ action.label }}
                          </button>
                        } @else if (isInternalRoute(action.href)) {
                          <a
                            [routerLink]="action.href"
                            (click)="handleActionClick(action.href)"
                            [class]="actionClass(action)"
                          >
                            {{ action.label }}
                          </a>
                        } @else {
                          <a
                            [attr.href]="action.href"
                            (click)="handleActionClick(action.href)"
                            [class]="actionClass(action)"
                          >
                            {{ action.label }}
                          </a>
                        }
                      }
                    </div>
                  }
                </article>
              }
            </div>
          </div>
        </div>
      </div>
      @if (commercialEnabled) {
        <div #interlude class="interlude" [style.--length]="sceneHeight()">
          <bretta-insert />
        </div>
      }
    </section>
    <bretta-contact-dialog #contact [reading]="reading()" />
  `,
  styles: `
    .journey:not(.reading) .interlude {
      padding-top: calc(var(--length) - 150dvh);
      pointer-events: none;
    }
    bretta-insert {
      pointer-events: auto;
    }
    .journey .story {
      opacity: var(--story, 1);
    }
    @media (max-width: 767px) and (max-height: 740px) {
      section:not(.reading) article:last-child {
        top: -1.5rem;
      }
      section:not(.reading) article:last-child h2 {
        font-size: 2rem;
      }
      section:not(.reading) article:last-child > div {
        margin-top: 1rem;
      }
    }
    /* On short landscape screens the bottom-aligned frame can rise behind the logo. */
    @media (min-width: 768px) and (max-height: 680px) {
      section:not(.reading) .story > div {
        align-items: safe end;
        padding-top: 6.5rem;
      }
    }
    @media (min-width: 768px) and (max-height: 550px) {
      section:not(.reading) article h2 {
        font-size: clamp(2rem, 8vh, 2.75rem);
      }
      section:not(.reading) article > p {
        margin-bottom: 0.5rem;
      }
      section:not(.reading) article > div {
        margin-top: 0.75rem;
        line-height: 1.4;
      }
      section:not(.reading) article > div p {
        margin-bottom: 0.5rem;
      }
    }
    .reading,
    .reading .story > div > div {
      min-height: 0 !important;
    }
    .reading .sticky,
    .reading .story,
    .reading article {
      position: relative;
      height: auto;
      opacity: 1 !important;
      transform: none !important;
      filter: none !important;
      pointer-events: auto !important;
    }
    .reading canvas {
      display: none;
    }
    .reading .story > div {
      height: auto;
      padding-bottom: 22vh;
    }
    .reading article {
      margin-bottom: 3rem;
    }
    .reading article > div {
      opacity: 1 !important;
    }
  `,
})
export class ScrollExperienceShell implements AfterViewInit {
  protected readonly commercialEnabled = commercialEnabled;
  private readonly flow = inject(PricingExperienceCoordinator);
  @ViewChild('interlude') private insert?: ElementRef<HTMLElement>;
  private layout?: {
    start: number;
    price: number;
    end: number;
    reel: HTMLElement;
    story: HTMLElement;
  };
  private measure() {
    const section = this.sectionRef?.nativeElement;
    const insert = this.insert?.nativeElement;
    if (!insert || !section) return;
    const top = section.getBoundingClientRect().top;
    const offset = (node: Element) => node.getBoundingClientRect().top - top;
    const reel = insert.querySelector<HTMLElement>('#selected-work')!;
    this.layout = {
      reel,
      story: section.querySelector<HTMLElement>('.story')!,
      start: offset(reel) - innerHeight * 0.5,

      price: offset(insert.querySelector('#pricing')!),
      end: section.offsetHeight - innerHeight,
    };
  }
  protected readonly reading = signal(false);
  private isDestroyed = false;

  @ViewChild(ContactDialog, { static: true })
  private readonly contact!: ContactDialog;

  @ViewChild('heroSection', { static: true })
  private readonly sectionRef?: ElementRef<HTMLElement>;

  @ViewChild('shaderCanvas', { static: true })
  private readonly canvasRef?: ElementRef<HTMLCanvasElement>;

  protected readonly page = inject(SERVICE_PAGE, { optional: true });
  readonly config = input.required<ScrollExperienceConfig>();

  protected readonly scrollProgress = signal(0);
  protected readonly viewportWidth = signal(1440);

  protected readonly isMobile = computed(() => this.viewportWidth() < 768);

  protected readonly desktopEmailAction = computed<ScrollExperienceAction>(() => ({
    label: this.config().primaryCtaLabel,
    href: this.resolveEmailHref(),
    variant: 'solid',
  }));

  protected readonly continueAction = computed<ScrollExperienceAction>(() => ({
    label: this.config().secondaryCtaLabel,
    href: this.config().secondaryCtaHref,
    variant: 'outline',
  }));

  protected readonly inlineActions = computed<ScrollExperienceAction[]>(() => {
    if (this.isMobile()) {
      return [this.continueAction()];
    }

    return [this.desktopEmailAction(), this.continueAction()];
  });

  protected readonly frames = computed<ScrollExperienceFrame[]>(() => {
    const frames = this.config().frames;
    const actions = this.inlineActions();

    return frames.map((frame, index) => {
      const copy = this.page?.frames[index];
      if (copy && this.page?.slug===flagship) frame={...frame,...copy};
      else if (copy) {
        frame = {
          ...frame,
          eyebrow: copy.eyebrow || frame.eyebrow,
          titleLines: fitLines(copy.titleLines, frame.titleLines.length),
          bodyLines: fitLines(copy.bodyLines ?? [], frame.bodyLines?.length ?? 0),
        };
      }
      if (index !== frames.length - 1 || frame.actions?.length) {
        return frame;
      }

      return {
        ...frame,
        actions,
      };
    });
  });

  protected readonly frameWeights = computed<number[]>(() => this.config().frameWeights);

  protected readonly frameRanges = computed<HeroFrameRange[]>(() =>
    buildFrameRanges(this.frameWeights()),
  );

  protected readonly sceneHeight = computed(() =>
    buildSceneHeight(
      this.frameWeights(),
      this.isMobile() ? 46 : 58,
      this.isMobile() ? 18 : 68,
      this.isMobile() ? 340 : 460,
    ),
  );

  protected readonly frameStates = computed<HeroStageFrameState[]>(() => {
    // Hold the fully revealed final frame while the shader continues to the end.
    const progress = Math.min(this.scrollProgress(), 0.95);
    const ranges = this.frameRanges();
    const frameCount = this.frames().length;

    return this.frames().map((_, index) =>
      buildHeroFrameState(index, frameCount, ranges[index], progress),
    );
  });

  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly analytics = inject(AnalyticsService);

  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private positionBuffer: WebGLBuffer | null = null;
  private vertexShader: WebGLShader | null = null;
  private fragmentShader: WebGLShader | null = null;
  private positionLocation: number | null = null;
  private timeLocation: WebGLUniformLocation | null = null;
  private resolutionLocation: WebGLUniformLocation | null = null;
  private fullViewportLocation: WebGLUniformLocation | null = null;

  private renderRequestId: number | null = null;
  private shaderTime = 0;

  constructor() {
    // The scene is scroll-driven, so opening or dismissing a dialog needs
    // one redraw of the letterboxed tunnel even when scrollY is unchanged.
    afterRenderEffect(() => {
      const active = this.contact.active();
      if (this.fullViewportLocation) this.renderFrame(active);
    });
  }

  ngAfterViewInit(): void {
    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
    });

    if (!isPlatformBrowser(this.platformId) || this.isDestroyed) {
      return;
    }

    this.updateViewportWidth();

    if (commercialEnabled) {
      this.destroyRef.onDestroy(this.flow.motion.begin());
      this.destroyRef.onDestroy(()=>this.flow.project.set(null));
      const observer = new ResizeObserver(() => {
        this.measure();
        if (this.gl && !this.reading()) this.scheduleRender();
      });
      observer.observe(this.sectionRef!.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    }
    // Mobile browser chrome changes viewport height independently of motion preference.
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let startup: number | undefined;
    const updateMode = () => {
      if (startup !== undefined) window.cancelAnimationFrame(startup);
      this.reading.set(motion.matches);
      if (motion.matches) {
        const section = this.sectionRef?.nativeElement;
        if (section && commercialEnabled) {
          section.style.removeProperty('--story');
          section.querySelector<HTMLElement>('.story')?.removeAttribute('inert');
          if (this.layout) this.layout.reel.inert = false;
          section.classList.remove('commercial-visible');
          this.flow.motion.travel(0, 0, 1, 'INTRODUCTION');
        }
        return;
      }

      // Measure the visible sticky canvas after Angular applies the layout.
      startup = window.requestAnimationFrame(() => {
        startup = undefined;
        if (this.isDestroyed || this.reading()) return;
        if (commercialEnabled) this.measure();
        if (!this.gl) {
          this.startShaderScene();
        } else {
          this.updateSceneFromScroll();
          this.renderFrame();
        }
      });
    };
    motion.addEventListener('change', updateMode);
    this.destroyRef.onDestroy(() => {
      motion.removeEventListener('change', updateMode);
      if (startup !== undefined) window.cancelAnimationFrame(startup);
    });
    updateMode();
  }

  protected isInternalRoute(value: string): boolean {
    return value.startsWith('/');
  }

  protected isScrollTarget(value: string): boolean {
    return value.startsWith('@');
  }

  protected actionClass(action: ScrollExperienceAction): string {
    const base =
      'inline-flex min-h-[48px] items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition duration-200 sm:px-6';

    if (action.variant === 'solid') {
      return `${base} bg-white text-black shadow-[0_10px_30px_rgba(255,255,255,0.16)] hover:-translate-y-0.5 hover:bg-white/92`;
    }

    return `${base} border border-white/20 bg-white/6 text-white backdrop-blur-sm hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/10`;
  }

  protected handleActionClick(value: string): void {
    if (value.startsWith('mailto:')) {
      this.analytics.trackEmailClick(this.config().id);
      return;
    }
  }

  protected frameTransform(frameIndex: number): string {
    const state = this.frameStates()[frameIndex];
    return `translate3d(0, ${state.translateY}px, 0) scale(${state.scale})`;
  }

  protected frameFilter(frameIndex: number): string {
    const state = this.frameStates()[frameIndex];
    return `blur(${state.blur}px)`;
  }

  protected resolveEmailHref(): string {
    return this.config().primaryCtaHref || this.buildDesktopMailtoHref();
  }

  private buildDesktopMailtoHref(): string {
    const subject = encodeURIComponent(this.page?.name ?? 'Conversation — bretta.io');
    const body = encodeURIComponent(
      [
        'Hi Bretta,',
        '',
        this.page?.url ?? "I'd like to talk about my project.",
        '',
        'Name:',
        'Context:',
        'What I want to talk about:',
        '',
        'Best,',
      ].join('\n'),
    );

    return `mailto:etc@bretta.io?subject=${subject}&body=${body}`;
  }

  private updateViewportWidth(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.viewportWidth.set(window.innerWidth || 1440);
  }

  private startShaderScene(): void {
    if (this.isDestroyed) {
      return;
    }

    const canvas = this.canvasRef?.nativeElement;

    if (!canvas) {
      return;
    }

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      this.reading.set(true);
      return;
    }

    const vertexShader = this.createShader(gl, gl.VERTEX_SHADER, HERO_VERTEX_SHADER);
    const fragmentShader = this.createShader(
      gl,
      gl.FRAGMENT_SHADER,
      this.config().fragmentShader || DEFAULT_FRAGMENT_SHADER,
    );

    if (!vertexShader || !fragmentShader) {
      this.reading.set(true);
      return;
    }

    const program = this.createProgram(gl, vertexShader, fragmentShader);

    if (!program) {
      this.reading.set(true);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return;
    }

    const positionBuffer = gl.createBuffer();

    if (!positionBuffer) {
      this.reading.set(true);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.gl = gl;
    this.program = program;
    this.positionBuffer = positionBuffer;
    this.vertexShader = vertexShader;
    this.fragmentShader = fragmentShader;
    this.positionLocation = gl.getAttribLocation(program, 'a_position');
    this.timeLocation = gl.getUniformLocation(program, 'iTime');
    this.resolutionLocation = gl.getUniformLocation(program, 'iResolution');
    this.fullViewportLocation = gl.getUniformLocation(program, 'uFullViewport');

    const onScroll = (): void => {
      if (this.reading()) return;
      this.scheduleRender();
    };

    const onResize = (): void => {
      this.updateViewportWidth();
      if (this.reading()) return;
      if (commercialEnabled) this.measure();
      this.resizeCanvas();
      this.scheduleRender();
    };

    this.ngZone.runOutsideAngular(() => {
      this.updateViewportWidth();
      this.resizeCanvas();
      this.updateSceneFromScroll();
      this.renderFrame();

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });
    });

    if (this.isDestroyed) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      return;
    }

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);

      if (this.renderRequestId !== null) {
        window.cancelAnimationFrame(this.renderRequestId);
      }

      if (this.gl && this.positionBuffer) {
        this.gl.deleteBuffer(this.positionBuffer);
      }

      if (this.gl && this.program) {
        this.gl.deleteProgram(this.program);
      }

      if (this.gl && this.vertexShader) {
        this.gl.deleteShader(this.vertexShader);
      }

      if (this.gl && this.fragmentShader) {
        this.gl.deleteShader(this.fragmentShader);
      }
    });
  }

  private previousScrollY?: number;

  private updateSceneFromScroll(): void {
    const section = this.sectionRef?.nativeElement;

    if (!section || !isPlatformBrowser(this.platformId)) {
      return;
    }

    const rect = section.getBoundingClientRect();
    const viewportHeight = window.innerHeight || 1;
    const maxTravel = Math.max(rect.height - viewportHeight, 1);

    const rawProgress = -rect.top / maxTravel;
    let progress = Math.min(Math.max(rawProgress, 0), 1);
    const layout = this.layout;
    const down = this.previousScrollY !== undefined && window.scrollY > this.previousScrollY;
    if (layout) {
      const y = -rect.top,
        v = viewportHeight;
      const { start, price, end, reel, story } = layout;
      const clamp = (n: number) => Math.max(0, Math.min(1, n));
      progress = clamp(y / Math.max(1, start));
      const reveal = clamp((y - start) / (0.46 * v));
      section.style.setProperty('--story', String(1 - reveal));
      story.inert = reveal > 0.9;
      reel.inert = reveal < 0.1;
      reel.style.setProperty('--reveal', String(reveal));
      reel.style.setProperty('--drift', String(2 * clamp((y - start) / (price - start)) - 1));
      section.classList.toggle('commercial-visible', y > start + 0.25 * v && y < price);
      section.style.setProperty('--closing', String(clamp((y - end + v * 0.42) / (v * 0.25))));
      this.flow.motion.travel(
        y,
        price - v,
        end,
        y >= start
          ? 'PORTFOLIO'
          : progress < this.frameRanges()[0].end
            ? 'INTRODUCTION'
            : 'NARRATIVE',
      );
    }

    const previous = this.scrollProgress();
    this.scrollProgress.set(progress);

    // The CTA is fully revealed 10% into the last frame. Leave the first
    // half of that frame for reading, independently of input device or speed.
    const last = this.frameRanges().at(-1)!;
    const threshold = (last.start + last.end) / 2;
    // Mobile browsers can deliver resize before scroll in the same swipe.
    this.previousScrollY = window.scrollY;
    if (!layout) this.contact.updatePosition(previous, progress, threshold, down);

    this.shaderTime = buildShaderTimeFromScroll(progress, this.config().scrollTimeRange);
  }

  private scheduleRender(): void {
    if (this.renderRequestId !== null) {
      return;
    }

    this.renderRequestId = window.requestAnimationFrame(() => {
      this.renderRequestId = null;
      if (this.reading()) return;
      this.updateSceneFromScroll();
      const layout = this.layout;
      if (
        layout &&
        scrollY >= layout.start + innerHeight * 0.55 &&
        scrollY < layout.price - innerHeight
      )
        return;
      this.renderFrame();
    });
  }

  private resizeCanvas(): void {
    const canvas = this.canvasRef?.nativeElement;
    const gl = this.gl;

    if (!canvas || !gl) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  private renderFrame(fullViewport = this.contact.active()): void {
    const canvas = this.canvasRef?.nativeElement;
    const gl = this.gl;
    const program = this.program;
    const positionBuffer = this.positionBuffer;
    const positionLocation = this.positionLocation;

    if (
      !canvas ||
      !gl ||
      !program ||
      !positionBuffer ||
      positionLocation === null ||
      positionLocation < 0
    ) {
      return;
    }

    this.resizeCanvas();

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);

    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    if (this.timeLocation) {
      gl.uniform1f(this.timeLocation, this.shaderTime);
    }

    if (this.resolutionLocation) {
      gl.uniform3f(this.resolutionLocation, canvas.width, canvas.height, 1.0);
    }

    if (this.fullViewportLocation) {
      gl.uniform1i(this.fullViewportLocation, fullViewport ? 1 : 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private createShader(
    gl: WebGLRenderingContext,
    type: number,
    source: string,
  ): WebGLShader | null {
    const shader = gl.createShader(type);

    if (!shader) {
      return null;
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      return shader;
    }

    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }

  private createProgram(
    gl: WebGLRenderingContext,
    vertexShader: WebGLShader,
    fragmentShader: WebGLShader,
  ): WebGLProgram | null {
    const program = gl.createProgram();

    if (!program) {
      this.reading.set(true);
      return null;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return program;
    }

    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
}
