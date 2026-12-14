import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { balanceState } from '../utils/freelance-finance';

/**
 * رصيد الدليفري الحر بلون + نص واضح (مش لون لوحده):
 * أحمر "عليه X للمنصة" / أخضر "له X" / رمادي "متسوّي".
 * size="lg" للكارت الكبير في صفحة الدليفري.
 */
@Component({
  selector: 'app-driver-balance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (size() === 'lg') {
      <div class="lg" [class]="'lg tone-' + state().tone">
        <span class="lg-icon"><i [class]="state().icon" aria-hidden="true"></i></span>
        <div class="lg-body">
          <span class="lg-caption">{{ caption() }}</span>
          <span class="lg-value"><span class="ui-ltr">{{ amountText() }}</span> <small>ج.م</small></span>
        </div>
      </div>
    } @else {
      <span [class]="'ui-badge ui-badge--plain tone-' + state().tone" [title]="state().label + ' ج.م'">
        <i [class]="state().icon" aria-hidden="true"></i>{{ state().label }}
      </span>
    }
  `,
  styles: [
    `
      :host { display: inline-block; }
      :host(.is-lg) { display: block; }
      .ui-badge i { font-size: 11px; }
      .lg {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 16px;
        border-radius: var(--radius);
        border: 1px solid var(--badge-border);
        background: var(--badge-bg);
        color: var(--badge-fg);
      }
      .lg-icon {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--c-surface);
        font-size: 18px;
        flex: none;
      }
      .lg-body { display: flex; flex-direction: column; min-width: 0; }
      .lg-caption { font-size: 13px; font-weight: 600; }
      .lg-value { font-size: 26px; font-weight: 800; line-height: 1.2; }
      .lg-value small { font-size: 13px; font-weight: 600; }
    `,
  ],
  host: { '[class.is-lg]': "size() === 'lg'" },
})
export class DriverBalanceComponent {
  readonly balance = input<number | null | undefined>(0);
  readonly size = input<'sm' | 'lg'>('sm');

  readonly state = computed(() => balanceState(this.balance()));
  readonly caption = computed(() => {
    switch (this.state().kind) {
      case 'owes':
        return 'عليه للمنصة';
      case 'owed':
        return 'له عند المنصة';
      default:
        return 'الحساب متسوّي';
    }
  });
  readonly amountText = computed(() => this.state().amount.toFixed(2));
}
