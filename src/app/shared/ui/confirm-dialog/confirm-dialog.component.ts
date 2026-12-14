import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ConfirmService, ConfirmTone } from './confirm.service';

const TONE_ICON: Record<ConfirmTone, string> = {
  primary: 'fa-solid fa-circle-question',
  success: 'fa-solid fa-circle-check',
  danger: 'fa-solid fa-triangle-exclamation',
};

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirm.current(); as c) {
      <div class="backdrop" (click)="confirm.close(false)"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="cd-title"
        [attr.aria-describedby]="c.message ? 'cd-msg' : null">
        <div class="icon" [class]="'icon is-' + c.tone"><i [class]="icons[c.tone!]" aria-hidden="true"></i></div>
        <h2 id="cd-title" class="title">{{ c.title }}</h2>
        @if (c.message) {
          <p id="cd-msg" class="msg">{{ c.message }}</p>
        }
        @if (c.details?.length) {
          <ul class="details">
            @for (d of c.details; track d) {
              <li>{{ d }}</li>
            }
          </ul>
        }
        <div class="actions">
          <button type="button" class="ui-btn" (click)="confirm.close(false)">{{ c.cancelText }}</button>
          <button #confirmBtn type="button" class="ui-btn" [class.ui-btn--primary]="c.tone === 'primary'"
            [class.ui-btn--success]="c.tone === 'success'" [class.ui-btn--danger]="c.tone === 'danger'"
            (click)="confirm.close(true)">{{ c.confirmText }}</button>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .backdrop {
        position: fixed;
        inset: 0;
        z-index: 2060; /* فوق نوافذ الصفحات (2000–2050) عشان التأكيد يظهر فوق الـ dialog اللي فتحه */
        background: rgba(16, 24, 40, 0.5);
        backdrop-filter: blur(2px);
        animation: fade 0.15s var(--ease);
      }
      .dialog {
        position: fixed;
        z-index: 2061;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: min(440px, calc(100vw - 32px));
        padding: 24px;
        border-radius: var(--radius-lg);
        background: var(--c-surface);
        box-shadow: var(--shadow-lg);
        font-family: var(--font-ui);
        animation: pop 0.18s var(--ease);
      }
      .icon {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 20px;
        margin-bottom: 16px;
      }
      .is-primary { background: var(--c-primary-50); color: var(--c-primary); }
      .is-success { background: var(--c-success-bg); color: var(--c-success); }
      .is-danger { background: var(--c-danger-bg); color: var(--c-danger); }
      .title { margin: 0 0 6px; font-size: 18px; font-weight: 700; color: var(--c-text); }
      .msg { margin: 0; color: var(--c-text-2); font-size: 14px; line-height: 1.7; }
      .details {
        margin: 12px 0 0;
        padding: 12px 16px;
        padding-inline-start: 32px;
        border-radius: var(--radius-sm);
        background: var(--c-surface-2);
        color: var(--c-text-2);
        font-size: 13px;
        line-height: 1.8;
      }
      .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 24px; }
      @keyframes fade { from { opacity: 0; } }
      @keyframes pop { from { opacity: 0; transform: translate(-50%, -48%) scale(0.98); } }
      @media (prefers-reduced-motion: reduce) { .backdrop, .dialog { animation: none; } }
    `,
  ],
})
export class ConfirmDialogComponent {
  readonly confirm = inject(ConfirmService);
  readonly icons = TONE_ICON;
  private readonly confirmBtn = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');

  constructor() {
    // نقل الفوكس لزر التأكيد عند الفتح
    effect(() => {
      const btn = this.confirmBtn();
      if (btn) queueMicrotask(() => btn.nativeElement.focus());
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.current()) this.confirm.close(false);
  }
}
