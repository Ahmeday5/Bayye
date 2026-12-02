import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService, ToastType } from './toast.service';

const ICONS: Record<ToastType, string> = {
  success: 'fa-solid fa-circle-check',
  error: 'fa-solid fa-circle-exclamation',
  warning: 'fa-solid fa-triangle-exclamation',
  info: 'fa-solid fa-circle-info',
};

@Component({
  selector: 'app-toast',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="false">
      @for (t of toastService.toasts(); track t.id) {
        <div class="toast-item" [class]="'toast-item is-' + t.type" [attr.role]="t.type === 'error' ? 'alert' : 'status'">
          <i class="toast-icon" [class]="'toast-icon ' + icons[t.type]" aria-hidden="true"></i>
          <span class="toast-msg">{{ t.message }}</span>
          <button type="button" class="toast-close" aria-label="إغلاق" (click)="toastService.dismiss(t.id)">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toast-stack {
        position: fixed;
        top: 16px;
        left: 16px;
        z-index: 2100;
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: min(380px, calc(100vw - 32px));
        font-family: var(--font-ui);
      }
      .toast-item {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px 14px;
        border-radius: var(--radius);
        background: var(--c-surface);
        border: 1px solid var(--c-border);
        box-shadow: var(--shadow-lg);
        color: var(--c-text);
        font-size: 14px;
        font-weight: 500;
        animation: toast-in 0.2s var(--ease);
      }
      .toast-icon { margin-top: 2px; font-size: 16px; }
      .is-success .toast-icon { color: var(--c-success); }
      .is-error .toast-icon { color: var(--c-danger); }
      .is-warning .toast-icon { color: var(--c-warning); }
      .is-info .toast-icon { color: var(--c-info); }
      .toast-msg { flex: 1; line-height: 1.5; }
      .toast-close {
        border: 0;
        background: transparent;
        color: var(--c-text-3);
        padding: 2px 4px;
        border-radius: var(--radius-xs);
        cursor: pointer;
      }
      .toast-close:hover { background: var(--c-neutral-bg); color: var(--c-text); }
      @keyframes toast-in {
        from { opacity: 0; transform: translateY(-6px); }
        to { opacity: 1; transform: none; }
      }
      @media (prefers-reduced-motion: reduce) { .toast-item { animation: none; } }
    `,
  ],
})
export class ToastComponent {
  readonly toastService = inject(ToastService);
  readonly icons = ICONS;
}
