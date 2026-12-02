import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

type PageSlot = number | 'gap';

/** فوتر الجدول: "عرض 1–20 من 135" + أرقام الصفحات */
@Component({
  selector: 'app-pager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pager">
      <span class="pager-info">
        @if (total() > 0) {
          عرض <strong>{{ from() }}–{{ to() }}</strong> من <strong>{{ total() }}</strong>
        } @else {
          لا توجد نتائج
        }
      </span>
      @if (totalPages() > 1) {
        <nav class="pager-nav" aria-label="التنقل بين الصفحات">
          <button type="button" class="ui-btn ui-btn--sm" [disabled]="page() <= 1" (click)="go(page() - 1)">
            <i class="fa-solid fa-chevron-right" aria-hidden="true"></i> السابق
          </button>
          <div class="pages">
            @for (s of slots(); track $index) {
              @if (s === 'gap') {
                <span class="gap">…</span>
              } @else {
                <button type="button" class="page" [class.is-active]="s === page()"
                  [attr.aria-current]="s === page() ? 'page' : null" (click)="go(s)">{{ s }}</button>
              }
            }
          </div>
          <button type="button" class="ui-btn ui-btn--sm" [disabled]="page() >= totalPages()" (click)="go(page() + 1)">
            التالي <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
        </nav>
      }
    </div>
  `,
  styles: [
    `
      .pager {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 20px;
        border-top: 1px solid var(--c-border);
        font-family: var(--font-ui);
        font-size: 13px;
        color: var(--c-text-3);
      }
      .pager-info strong { color: var(--c-text); font-weight: 600; }
      .pager-nav { display: flex; align-items: center; gap: 8px; }
      .pages { display: flex; gap: 2px; }
      .page {
        min-width: 32px;
        height: 32px;
        padding: 0 6px;
        border: 0;
        border-radius: var(--radius-xs);
        background: transparent;
        color: var(--c-text-2);
        font-family: var(--font-ui);
        font-weight: 600;
        cursor: pointer;
      }
      .page:hover { background: var(--c-neutral-bg); }
      .page.is-active { background: var(--c-primary-50); color: var(--c-primary); }
      .gap { min-width: 24px; text-align: center; line-height: 32px; }
      @media (max-width: 576px) { .pages { display: none; } }
    `,
  ],
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly pageChange = output<number>();

  readonly from = computed(() => (this.total() ? (this.page() - 1) * this.pageSize() + 1 : 0));
  readonly to = computed(() => Math.min(this.page() * this.pageSize(), this.total()));

  readonly slots = computed<PageSlot[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = new Set([1, total, current, current - 1, current + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const out: PageSlot[] = [];
    sorted.forEach((p, i) => {
      if (i > 0 && p - sorted[i - 1] > 1) out.push('gap');
      out.push(p);
    });
    return out;
  });

  go(p: number): void {
    if (p >= 1 && p <= this.totalPages() && p !== this.page()) this.pageChange.emit(p);
  }
}
