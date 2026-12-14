import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

type Star = 'full' | 'half' | 'empty';

/** تقييم بالنجوم (1–5) + الرقم + عدد التقييمات اختياريًا. null = "لا تقييمات" */
@Component({
  selector: 'app-star-rating',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasValue()) {
      <span class="rating" role="img" [attr.aria-label]="ariaLabel()">
        <span class="stars" aria-hidden="true">
          @for (s of stars(); track $index) {
            <i [class]="s === 'full' ? 'fa-solid fa-star' : s === 'half' ? 'fa-solid fa-star-half-stroke' : 'fa-regular fa-star'"></i>
          }
        </span>
        @if (showValue()) {
          <span class="value ui-ltr">{{ value()!.toFixed(1) }}</span>
        }
        @if (count() !== null) {
          <span class="count">({{ count() }})</span>
        }
      </span>
    } @else {
      <span class="none">{{ emptyText() }}</span>
    }
  `,
  styles: [
    `
      .rating { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
      .stars { display: inline-flex; gap: 1px; color: #f5a524; font-size: 12px; direction: ltr; }
      .value { font-weight: 700; color: var(--c-text); font-size: 13px; }
      .count, .none { color: var(--c-text-3); font-size: 12px; }
    `,
  ],
})
export class StarRatingComponent {
  readonly value = input<number | null | undefined>(null);
  readonly count = input<number | null>(null);
  readonly showValue = input(true);
  readonly emptyText = input('لا تقييمات');

  readonly hasValue = computed(() => {
    const v = this.value();
    return v !== null && v !== undefined && v > 0 && (this.count() === null || this.count()! > 0);
  });

  readonly stars = computed<Star[]>(() => {
    const v = Math.max(0, Math.min(5, this.value() ?? 0));
    return Array.from({ length: 5 }, (_, i) => (v >= i + 1 ? 'full' : v >= i + 0.5 ? 'half' : 'empty'));
  });

  readonly ariaLabel = computed(() => {
    const base = `التقييم ${(this.value() ?? 0).toFixed(1)} من 5`;
    return this.count() !== null ? `${base} — ${this.count()} تقييم` : base;
  });
}
