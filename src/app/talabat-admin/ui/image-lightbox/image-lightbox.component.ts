import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface LightboxImage {
  url: string;
  label: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.5;
const DOUBLE_CLICK_ZOOM = 2.5;

/**
 * عارض صور بملء الشاشة مع تكبير:
 * - التنقل: الأسهم (RTL)، أزرار السابق / التالي
 * - التكبير: عجلة الماوس، دبل كليك، أزرار + / − ، ومفاتيح + / − / 0
 * - السحب لتحريك الصورة وهي متكبّرة
 * - Esc للإغلاق، وبيرجّع الفوكس للعنصر اللي فتحه
 */
@Component({
  selector: 'app-image-lightbox',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './image-lightbox.component.html',
  styleUrl: './image-lightbox.component.scss',
})
export class ImageLightboxComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly images = input.required<LightboxImage[]>();
  readonly startIndex = input(0);
  readonly closed = output<void>();

  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  /** null = لسه ما اتغيرش من startIndex */
  private readonly selected = signal<number | null>(null);
  readonly zoom = signal(MIN_ZOOM);
  readonly offset = signal({ x: 0, y: 0 });
  readonly dragging = signal(false);
  readonly loaded = signal(false);
  readonly failed = signal(false);

  readonly index = computed(() => {
    const count = this.images().length;
    const i = this.selected() ?? this.startIndex();
    return count ? Math.min(Math.max(i, 0), count - 1) : 0;
  });
  readonly current = computed<LightboxImage | null>(() => this.images()[this.index()] ?? null);
  readonly hasMany = computed(() => this.images().length > 1);
  readonly isZoomed = computed(() => this.zoom() > MIN_ZOOM);
  readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));
  readonly canZoomIn = computed(() => this.zoom() < MAX_ZOOM);
  readonly transform = computed(() => {
    const { x, y } = this.offset();
    return `translate(${x}px, ${y}px) scale(${this.zoom()})`;
  });

  private dragStart: { x: number; y: number; ox: number; oy: number } | null = null;

  constructor() {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    afterNextRender(() => this.closeBtn()?.nativeElement.focus());
    this.destroyRef.onDestroy(() => {
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    });
  }

  go(delta: number): void {
    const count = this.images().length;
    if (count < 2) return;
    this.selected.set((this.index() + delta + count) % count);
    this.resetView();
    this.loaded.set(false);
    this.failed.set(false);
  }

  zoomBy(delta: number): void {
    const next = clamp(this.zoom() + delta, MIN_ZOOM, MAX_ZOOM);
    this.zoom.set(next);
    if (next === MIN_ZOOM) this.offset.set({ x: 0, y: 0 });
  }

  resetView(): void {
    this.zoom.set(MIN_ZOOM);
    this.offset.set({ x: 0, y: 0 });
  }

  toggleZoom(): void {
    if (this.isZoomed()) this.resetView();
    else this.zoom.set(DOUBLE_CLICK_ZOOM);
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.isZoomed() || event.button !== 0) return;
    event.preventDefault();
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    const { x, y } = this.offset();
    this.dragStart = { x: event.clientX, y: event.clientY, ox: x, oy: y };
    this.dragging.set(true);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragStart) return;
    this.offset.set({
      x: this.dragStart.ox + (event.clientX - this.dragStart.x),
      y: this.dragStart.oy + (event.clientY - this.dragStart.y),
    });
  }

  onPointerUp(): void {
    this.dragStart = null;
    this.dragging.set(false);
  }

  close(): void {
    this.closed.emit();
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Escape':
        this.close();
        break;
      // الواجهة RTL: السهم الشمال = التالي
      case 'ArrowLeft':
        this.go(1);
        break;
      case 'ArrowRight':
        this.go(-1);
        break;
      case '+':
      case '=':
        this.zoomBy(ZOOM_STEP);
        break;
      case '-':
        this.zoomBy(-ZOOM_STEP);
        break;
      case '0':
        this.resetView();
        break;
      default:
        return;
    }
    event.preventDefault();
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
