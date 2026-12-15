import {
  AfterViewInit,
  Directive,
  effect,
  ElementRef,
  inject,
  Injectable,
  Injector,
  input,
  NgZone,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  Renderer2,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/** مسار صورة بديلة تظهر لو فشل تحميل الصورة الأصلية */
const DEFAULT_FALLBACK = '/assets/img/placeholder.svg';

/**
 * مراقب واحد مشترك لكل الصور في الصفحة (بدل IntersectionObserver لكل صورة).
 * ده أكفأ بكتير على الجداول اللي فيها عشرات الصور.
 */
@Injectable({ providedIn: 'root' })
export class LazyImgObserver implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly platformId = inject(PLATFORM_ID);
  private observer: IntersectionObserver | null = null;
  private readonly callbacks = new WeakMap<Element, () => void>();

  private ensure(): IntersectionObserver | null {
    if (!isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') {
      return null;
    }
    if (!this.observer) {
      // المراقبة بتتعمل خارج Angular zone عشان ما نعملش change detection بلا داعي
      this.zone.runOutsideAngular(() => {
        this.observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                const cb = this.callbacks.get(entry.target);
                this.unobserve(entry.target);
                cb?.();
              }
            }
          },
          // نبدأ التحميل قبل ما الصورة توصل للشاشة بـ 200px (preload ناعم)
          { rootMargin: '200px 0px', threshold: 0.01 },
        );
      });
    }
    return this.observer;
  }

  /** راقب عنصر؛ لو المتصفح ما بيدعمش المراقب نحمّل فوراً */
  observe(el: Element, onVisible: () => void): void {
    const obs = this.ensure();
    if (!obs) {
      onVisible();
      return;
    }
    this.callbacks.set(el, onVisible);
    obs.observe(el);
  }

  unobserve(el: Element): void {
    this.callbacks.delete(el);
    this.observer?.unobserve(el);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}

/**
 * توجيه لتحميل الصور بطريقة احترافية:
 * - lazy loading عبر IntersectionObserver (الصورة ما تتحملش غير قرب الشاشة)
 * - skeleton shimmer أثناء التحميل
 * - fade-in سلس عند الظهور
 * - صورة بديلة عند الفشل (بدل الأيقونة المكسورة)
 * - decoding="async" لفك الترميز خارج الخيط الرئيسي
 *
 * الاستخدام:  <img appLazyImg [lazySrc]="product.imageUrl" alt="..." />
 */
@Directive({
  selector: 'img[appLazyImg]',
  standalone: true,
  host: {
    decoding: 'async',
    '[class.lazy-img]': 'true',
  },
})
export class LazyImgDirective implements OnInit, AfterViewInit, OnDestroy {
  /** رابط الصورة الحقيقي (يُحمَّل فقط عند الاقتراب من الشاشة) */
  readonly lazySrc = input<string | null | undefined>('', { alias: 'lazySrc' });
  /** صورة بديلة عند الفشل */
  readonly fallback = input<string>(DEFAULT_FALLBACK);
  /** تعطيل الـ lazy (للصور المهمة فوق الطيّة مثل اللوجو) فتُحمَّل فوراً */
  readonly eager = input(false, { transform: booleanAttr });

  private readonly el = inject(ElementRef<HTMLImageElement>);
  private readonly renderer = inject(Renderer2);
  private readonly observer = inject(LazyImgObserver);
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);

  private img!: HTMLImageElement;
  private loaded = false;
  private failed = false;
  private viewReady = false;
  /** آخر رابط بدأنا تحميله، لاكتشاف تغيّر المصدر (مثل التنقل بين الصفحات) */
  private currentSrc: string | null | undefined = undefined;

  ngOnInit(): void {
    this.img = this.el.nativeElement;
    this.renderer.setAttribute(this.img, 'decoding', 'async');
    // أولوية جلب أقل للصور الكسولة حتى لا تزاحم موارد الصفحة الأساسية
    this.renderer.setAttribute(this.img, 'fetchpriority', this.eager() ? 'high' : 'low');
    this.renderer.addClass(this.img, 'lazy-img');
    this.renderer.addClass(this.img, 'lazy-img--loading');

    // معالجة نجاح/فشل التحميل خارج الـ zone لتقليل الـ change detection
    this.zone.runOutsideAngular(() => {
      this.renderer.listen(this.img, 'load', () => this.onLoad());
      this.renderer.listen(this.img, 'error', () => this.onError());
    });

    // إعادة التحميل تلقائياً لو تغيّر الرابط بعد أول عرض (تنقّل/فلترة في الجداول)
    effect(
      () => {
        const src = this.lazySrc();
        if (this.viewReady && src !== this.currentSrc) {
          this.reset();
          this.schedule();
        }
      },
      { injector: this.injector },
    );
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.schedule();
  }

  /** يبدأ التحميل فوراً (eager) أو يسجّل العنصر لدى المراقب */
  private schedule(): void {
    if (this.eager()) {
      this.startLoading();
      return;
    }
    this.observer.observe(this.img, () => this.startLoading());
  }

  private startLoading(): void {
    const src = this.lazySrc();
    this.currentSrc = src;
    if (!src) {
      // مفيش رابط → نعرض البديل مباشرة
      this.swapTo(this.fallback());
      return;
    }
    this.renderer.setAttribute(this.img, 'src', src);
  }

  /** يعيد الحالة قبل تحميل رابط جديد (عند تغيّر المصدر) */
  private reset(): void {
    this.loaded = false;
    this.failed = false;
    this.renderer.removeClass(this.img, 'lazy-img--loaded');
    this.renderer.addClass(this.img, 'lazy-img--loading');
  }

  private onLoad(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.zone.run(() => {
      this.renderer.removeClass(this.img, 'lazy-img--loading');
      this.renderer.addClass(this.img, 'lazy-img--loaded');
    });
  }

  private onError(): void {
    if (this.failed) return;
    this.failed = true;
    const fb = this.fallback();
    // نتجنب الحلقة اللانهائية لو البديل نفسه فشل
    if (this.img.getAttribute('src') !== fb) {
      this.swapTo(fb);
    } else {
      this.zone.run(() => this.renderer.removeClass(this.img, 'lazy-img--loading'));
    }
  }

  private swapTo(src: string): void {
    this.loaded = false;
    this.renderer.setAttribute(this.img, 'src', src);
  }

  ngOnDestroy(): void {
    this.observer.unobserve(this.img);
  }
}

function booleanAttr(value: unknown): boolean {
  return value === '' || value === true || value === 'true';
}
