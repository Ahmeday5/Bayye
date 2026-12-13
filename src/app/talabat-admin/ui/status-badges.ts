import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DriverType, FreelanceDriverStatus, OrderStatus, PaymentMethod, SubCategoryRefDto } from '../data-access/talabat.models';
import { DRIVER_TYPE_META, FREELANCE_STATUS_META } from '../utils/freelance-driver';
import { ORDER_STATUS_META, PAYMENT_METHOD_META } from '../utils/talabat-labels';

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

/** القسم الرئيسي للمحل (+ الأقسام الفرعية اختياريًا) — الأسماء جاية من الـ API */
@Component({
  selector: 'app-category-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="wrap">
      <span class="chip">
        <i class="fa-solid fa-layer-group" [style.color]="color() || 'var(--c-text-3)'" aria-hidden="true"></i>
        {{ name() || 'قسم #' + id() }}
      </span>
      @for (s of subs(); track s.id) {
        <span class="chip chip--sub">{{ s.nameAr }}</span>
      }
    </span>
  `,
  styles: [
    `
      .wrap { display: inline-flex; flex-wrap: wrap; gap: 4px; }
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
      .chip--sub { background: var(--c-surface-2); color: var(--c-text-3); font-weight: 500; }
    `,
  ],
})
export class CategoryChipComponent {
  readonly id = input<number | null | undefined>(null);
  readonly name = input<string | null | undefined>(null);
  readonly color = input<string | null>(null);
  readonly subs = input<SubCategoryRefDto[] | null | undefined>([]);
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

/** حالة حساب الدليفري الحر (تحت المراجعة / متوافق عليه / مرفوض / موقوف) */
@Component({
  selector: 'app-freelance-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'ui-badge tone-' + meta().tone">{{ meta().label }}</span>`,
})
export class FreelanceStatusBadgeComponent {
  readonly status = input.required<FreelanceDriverStatus>();
  readonly meta = computed(() => FREELANCE_STATUS_META[this.status()] ?? { label: this.status(), tone: 'neutral' });
}

/** شارة صغيرة جنب اسم المندوب: "مندوب المحل" / "دليفري حر" */
@Component({
  selector: 'app-driver-type-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'type ui-badge ui-badge--plain tone-' + meta().tone"><i [class]="meta().icon" aria-hidden="true"></i>{{ meta().label }}</span>`,
  styles: [`.type { font-size: 11px; gap: 4px; white-space: nowrap; } .type i { font-size: 10px; }`],
})
export class DriverTypeChipComponent {
  readonly type = input<DriverType | null | undefined>('Vendor');
  readonly meta = computed(() => DRIVER_TYPE_META[this.type() === 'Freelance' ? 'Freelance' : 'Vendor']);
}
