import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * حالة فارغة / خطأ موحّدة لكل القوائم والصفحات.
 * المحتوى الإضافي (زر إجراء مثلًا) بيتمرر بـ content projection.
 */
@Component({
  selector: 'app-state-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="state" [class.is-error]="type() === 'error'" [class.is-compact]="compact()"
      [attr.role]="type() === 'error' ? 'alert' : null">
      <div class="state-icon"><i [class]="iconClass()" aria-hidden="true"></i></div>
      <h3 class="state-title">{{ title() }}</h3>
      @if (description()) {
        <p class="state-desc">{{ description() }}</p>
      }
      <div class="state-actions">
        @if (type() === 'error') {
          <button type="button" class="ui-btn ui-btn--sm" (click)="retry.emit()">
            <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> إعادة المحاولة
          </button>
        }
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [
    `
      .state {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: 48px 24px;
        font-family: var(--font-ui);
      }
      .state.is-compact { padding: 28px 16px; }
      .state-icon {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--c-neutral-bg);
        color: var(--c-text-3);
        font-size: 20px;
        margin-bottom: 14px;
        box-shadow: 0 0 0 8px var(--c-surface-2);
      }
      .is-error .state-icon { background: var(--c-danger-bg); color: var(--c-danger); box-shadow: 0 0 0 8px #fffbfa; }
      .state-title { margin: 0; font-size: 15px; font-weight: 700; color: var(--c-text); }
      .state-desc { margin: 6px 0 0; max-width: 420px; font-size: 13px; color: var(--c-text-3); line-height: 1.7; }
      .state-actions:not(:empty) { display: flex; gap: 8px; margin-top: 16px; }
    `,
  ],
})
export class StateViewComponent {
  readonly type = input<'empty' | 'error'>('empty');
  readonly icon = input<string>('fa-solid fa-inbox');
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly compact = input(false);
  readonly retry = output<void>();

  iconClass(): string {
    return this.type() === 'error' ? 'fa-solid fa-triangle-exclamation' : this.icon();
  }
}
