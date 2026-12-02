import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderStatus, PaymentMethod, StoreType } from '../data-access/talabat.models';
import { ORDER_STATUS_META, PAYMENT_METHOD_META, STORE_TYPE_META } from '../utils/talabat-labels';

/** بادج حالة الطلب — لون + نص (مش لون لوحده) */
@Component({
  selector: 'app-order-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="ui-badge" [class]="'ui-badge tone-' + meta().tone">{{ meta().label }}</span>`,
})
export class OrderStatusBadgeComponent {
  readonly status = input.required<OrderStatus>();
  readonly meta = computed(() => ORDER_STATUS_META[this.status()] ?? { label: this.status(), tone: 'neutral' });
}

/** نوع المحل: أيقونة ملونة + نص */
@Component({
  selector: 'app-store-type-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="chip">
      <i [class]="meta().icon" [style.color]="meta().color" aria-hidden="true"></i>
      {{ meta().label }}
    </span>
  `,
  styles: [
    `
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 2px 10px;
        border-radius: var(--radius-pill);
        border: 1px solid var(--c-border);
        background: var(--c-surface);
        color: var(--c-text-2);
        font-size: 12px;
        font-weight: 600;
        line-height: 20px;
        white-space: nowrap;
      }
    `,
  ],
})
export class StoreTypeChipComponent {
  readonly type = input.required<StoreType>();
  readonly meta = computed(
    () => STORE_TYPE_META[this.type()] ?? { label: this.type(), icon: 'fa-solid fa-store', color: 'currentColor' },
  );
}

@Component({
  selector: 'app-payment-method',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="pm"><i [class]="meta().icon" aria-hidden="true"></i> {{ meta().label }}</span>
  `,
  styles: [`.pm { white-space: nowrap; } .pm i { color: var(--c-text-3); margin-inline-end: 4px; }`],
})
export class PaymentMethodComponent {
  readonly method = input.required<PaymentMethod>();
  readonly meta = computed(() => PAYMENT_METHOD_META[this.method()] ?? { label: this.method(), icon: '' });
}
