import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** صفوف هيكلية أثناء أول تحميل للجدول (بدل الـ spinner) */
@Component({
  selector: 'app-table-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sk" aria-busy="true" aria-label="جاري التحميل">
      @for (r of rowsArr(); track r) {
        <div class="sk-row">
          <span class="ui-skeleton sk-avatar"></span>
          @for (c of colsArr(); track c) {
            <span class="ui-skeleton" [style.width.%]="widths[(r + c) % widths.length]"></span>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .sk { padding: 8px 20px; }
      .sk-row {
        display: flex;
        align-items: center;
        gap: 24px;
        padding: 14px 0;
        border-bottom: 1px solid var(--c-border);
      }
      .sk-row:last-child { border-bottom: 0; }
      .sk-row .ui-skeleton { flex: 1; }
      .sk-avatar { flex: none !important; width: 40px; height: 40px; border-radius: var(--radius-sm); }
    `,
  ],
})
export class TableSkeletonComponent {
  readonly rows = input(6);
  readonly cols = input(5);
  readonly widths = [60, 85, 45, 70, 55, 90];
  readonly rowsArr = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
  readonly colsArr = computed(() => Array.from({ length: this.cols() }, (_, i) => i));
}
