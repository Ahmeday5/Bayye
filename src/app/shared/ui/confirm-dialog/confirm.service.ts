import { Injectable, signal } from '@angular/core';

export type ConfirmTone = 'primary' | 'success' | 'danger';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** نقاط توضيحية إضافية تظهر كقائمة */
  details?: string[];
  confirmText?: string;
  cancelText?: string;
  tone?: ConfirmTone;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

/**
 * بديل احترافي لـ window.confirm — بيرجع Promise<boolean>.
 * الـ UI بيتعرض من ConfirmDialogComponent الموجود مرة واحدة في AppComponent.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<PendingConfirm | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    // لو فيه dialog مفتوح نلغيه الأول
    this.current()?.resolve(false);
    return new Promise<boolean>((resolve) => {
      this.current.set({ tone: 'primary', confirmText: 'تأكيد', cancelText: 'إلغاء', ...options, resolve });
    });
  }

  close(result: boolean): void {
    const pending = this.current();
    if (!pending) return;
    this.current.set(null);
    pending.resolve(result);
  }
}
