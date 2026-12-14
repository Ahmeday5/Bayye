import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PagerComponent } from '../../shared/ui/pager/pager.component';
import { StateViewComponent } from '../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../shared/ui/table-skeleton/table-skeleton.component';
import { PagedResult, WalletTransactionDto } from '../data-access/talabat.models';
import { WALLET_TX_META } from '../utils/talabat-labels';
import { AmountPipe, EgpPipe, TalabatDatePipe } from '../utils/talabat.pipes';

/**
 * سجل حركات محفظة عميل طلبات (TopUp / OrderPayment / Refund / Adjustment) — عرض بس.
 * الأب هو اللي بيحمّل البيانات؛ الكومبوننت بيعرض الحالات (تحميل / خطأ / فاضي) والـ pager.
 */
@Component({
  selector: 'app-wallet-transactions-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PagerComponent, StateViewComponent, TableSkeletonComponent, AmountPipe, EgpPipe, TalabatDatePipe],
  template: `
    <div class="ui-table-wrap">
      @if (loading() && transactions()) {
        <div class="ui-progress" aria-hidden="true"></div>
      }
      @if (loading() && !transactions()) {
        <app-table-skeleton [rows]="4" [cols]="4"></app-table-skeleton>
      } @else if (error() && !transactions()) {
        <app-state-view type="error" [compact]="true" title="تعذّر تحميل السجل" [description]="error()" (retry)="retry.emit()"></app-state-view>
      } @else if (!transactions()?.items?.length) {
        <app-state-view [compact]="true" icon="fa-solid fa-wallet" title="لا توجد عمليات على المحفظة بعد"></app-state-view>
      } @else {
        <table class="ui-table">
          <thead>
            <tr>
              <th scope="col">العملية</th>
              <th scope="col">التاريخ</th>
              <th scope="col" class="is-num">المبلغ</th>
              <th scope="col" class="is-num">الرصيد بعدها</th>
            </tr>
          </thead>
          <tbody>
            @for (t of transactions()!.items; track t.id) {
              <tr>
                <td>
                  <div class="tx">
                    <span class="tx-icon" [class.is-pos]="t.amount > 0" [class.is-neg]="t.amount < 0">
                      <i [class]="meta[t.type]?.icon || 'fa-solid fa-arrow-right-arrow-left'" aria-hidden="true"></i>
                    </span>
                    <div class="min-w-0">
                      <div class="ui-strong">
                        {{ meta[t.type]?.label || t.type }}
                        @if (t.orderId) {
                          · <a class="ui-link" [routerLink]="['/admin/talabat/orders', t.orderId]">طلب #{{ t.orderId }}</a>
                        }
                      </div>
                      @if (t.note) {
                        <div class="ui-entity__meta tx-note">{{ t.note }}</div>
                      }
                    </div>
                  </div>
                </td>
                <td class="text-nowrap">{{ t.createdAt | tDate }}</td>
                <td class="is-num amount" [class.is-pos]="t.amount > 0" [class.is-neg]="t.amount < 0">
                  <span class="ui-ltr">{{ t.amount > 0 ? '+' : '−' }}{{ (t.amount < 0 ? -t.amount : t.amount) | amount }}</span>
                </td>
                <td class="is-num">{{ t.balanceAfter | egp }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
    @if (transactions(); as tx) {
      @if (tx.totalPages > 1) {
        <app-pager [page]="tx.page" [pageSize]="tx.pageSize" [total]="tx.totalItems" [totalPages]="tx.totalPages"
          (pageChange)="pageChange.emit($event)"></app-pager>
      }
    }
  `,
  styles: [
    `
      :host { display: block; }
      .tx { display: flex; align-items: center; gap: 12px; }
      .tx-icon {
        flex: none;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--c-neutral-bg);
        color: var(--c-text-3);
      }
      .tx-icon.is-pos { background: var(--c-success-bg); color: var(--c-success); }
      .tx-icon.is-neg { background: var(--c-danger-bg); color: var(--c-danger); }
      .tx-note { white-space: normal; max-width: 340px; }
      .amount { font-weight: 700; }
      .amount.is-pos { color: var(--c-success); }
      .amount.is-neg { color: var(--c-danger); }
    `,
  ],
})
export class WalletTransactionsTableComponent {
  readonly transactions = input<PagedResult<WalletTransactionDto> | null | undefined>(null);
  readonly loading = input(false);
  readonly error = input('');
  readonly pageChange = output<number>();
  readonly retry = output<void>();

  /** Partial عشان أي نوع عملية جديد من الباك إند يتعرض باسمه بدل ما يكسر الصفحة */
  readonly meta: Partial<Record<string, { label: string; icon: string }>> = WALLET_TX_META;
}
