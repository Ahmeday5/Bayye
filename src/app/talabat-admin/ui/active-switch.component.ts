import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** مفتاح تفعيل/إيقاف للجداول والكروت — الحالة بتتغير من الأب بعد نجاح الطلب */
@Component({
  selector: 'app-active-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" role="switch" class="sw" [class.is-on]="checked()" [attr.aria-checked]="checked()"
      [attr.aria-label]="label()" [disabled]="busy() || disabled()" (click)="onClick($event)">
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      <span class="txt">{{ checked() ? onText() : offText() }}</span>
    </button>
  `,
  styles: [
    `
      .sw {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 2px 0;
        border: 0;
        background: none;
        font: 600 12px var(--font-ui);
        color: var(--c-text-3);
        cursor: pointer;
        white-space: nowrap;
      }
      .sw:disabled { cursor: progress; opacity: 0.6; }
      .sw:focus-visible { outline: none; }
      .sw:focus-visible .track { box-shadow: var(--focus-ring); }
      .track {
        position: relative;
        width: 36px;
        height: 20px;
        border-radius: 999px;
        background: var(--c-border-strong);
        transition: background 0.15s var(--ease);
      }
      .thumb {
        position: absolute;
        top: 2px;
        inset-inline-start: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        box-shadow: var(--shadow-xs);
        transition: inset-inline-start 0.15s var(--ease);
      }
      .is-on { color: var(--c-success); }
      .is-on .track { background: var(--c-success); }
      .is-on .thumb { inset-inline-start: 18px; }
    `,
  ],
})
export class ActiveSwitchComponent {
  readonly checked = input.required<boolean>();
  readonly busy = input(false);
  readonly disabled = input(false);
  readonly label = input('تفعيل');
  readonly onText = input('مفعّل');
  readonly offText = input('موقوف');
  /** بيرجع القيمة الجديدة المطلوبة */
  readonly toggled = output<boolean>();

  onClick(event: Event): void {
    event.stopPropagation();
    this.toggled.emit(!this.checked());
  }
}
