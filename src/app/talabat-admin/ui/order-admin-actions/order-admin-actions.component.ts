import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage, isConflict } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { MessageResponse, OrderDto } from '../../data-access/talabat.models';
import { canAssignFreelance, canCancelOrder, canUnassignFreelance } from '../../utils/order-intervention';
import { formatMoney } from '../../utils/talabat-format';
import { paidFromWallet } from '../../utils/talabat-labels';
import { AssignFreelanceDialogComponent } from '../assign-freelance-dialog/assign-freelance-dialog.component';
import { ReasonDialogComponent } from '../reason-dialog/reason-dialog.component';

export type OrderAdminAction = 'assign' | 'unassign' | 'cancel';

const CANCEL_REASON_MAX = 500;

/**
 * تدخّل الأدمن في الطلب: تعيين / تغيير / شيل الدليفري الحر + إلغاء الطلب.
 * الأزرار بتظهر حسب قواعد order-intervention، والسيرفر هو الحكم النهائي:
 * - 400 ⇐ الرسالة في toast (مثلًا المحل عنده مناديب خاصين).
 * - 409 ⇐ الطلب اتغيّر من شوية: الرسالة + (changed) عشان الصفحة تعيد التحميل.
 */
@Component({
  selector: 'app-order-admin-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AssignFreelanceDialogComponent, ReasonDialogComponent],
  // ممكن يتعرض جوه صف قابل للضغط
  host: { '(click)': '$event.stopPropagation()' },
  styles: [`:host { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; }`],
  template: `
    @if (canAssign()) {
      <button type="button" class="ui-btn ui-btn--primary" [class.ui-btn--sm]="compact()" [disabled]="!!busy()"
        (click)="assignOpen.set(true)">
        <i class="fa-solid fa-person-biking" aria-hidden="true"></i> {{ hasFreelance() ? 'تغيير الدليفري' : 'تعيين دليفري' }}
      </button>
    }
    @if (canUnassign()) {
      <button type="button" class="ui-btn" [class.ui-btn--sm]="compact()" [disabled]="!!busy()" (click)="unassign()">
        @if (busy() === 'unassign') {
          <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
        } @else {
          <i class="fa-solid fa-user-xmark" aria-hidden="true"></i>
        }
        شيل الدليفري
      </button>
    }
    @if (canCancel()) {
      <button type="button" class="ui-btn ui-btn--danger-ghost" [class.ui-btn--sm]="compact()" [disabled]="!!busy()"
        (click)="cancelOpen.set(true)">
        <i class="fa-solid fa-ban" aria-hidden="true"></i> إلغاء الطلب
      </button>
    }

    @if (assignOpen()) {
      <app-assign-freelance-dialog [order]="order()" (closed)="assignOpen.set(false)"
        (assigned)="onDone('assign', true)" (conflict)="onConflictFromDialog()"></app-assign-freelance-dialog>
    }

    @if (cancelOpen()) {
      <app-reason-dialog
        [title]="'إلغاء الطلب #' + order().id"
        [subtitle]="order().storeName + ' — ' + (order().clientName || 'عميل #' + order().clientId)"
        label="سبب الإلغاء"
        placeholder="مثال: محدش من الدليفري قبل الطلب والعميل طلب الإلغاء."
        [note]="cancelNote()"
        [required]="true"
        [maxLength]="reasonMax"
        confirmText="تأكيد إلغاء الطلب"
        [busy]="busy() === 'cancel'"
        (confirmed)="cancel($event)"
        (closed)="cancelOpen.set(false)"
      />
    }
  `,
})
export class OrderAdminActionsComponent {
  private readonly api = inject(TalabatAdminService);
  private readonly overview = inject(TalabatOverviewStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly order = input.required<OrderDto>();
  readonly compact = input(false);
  /** بعد أي تغيير (أو 409) — الأب يعيد تحميل الطلب / القائمة */
  readonly changed = output<OrderAdminAction>();

  readonly reasonMax = CANCEL_REASON_MAX;
  readonly busy = signal<OrderAdminAction | null>(null);
  readonly assignOpen = signal(false);
  readonly cancelOpen = signal(false);

  readonly canAssign = computed(() => canAssignFreelance(this.order()));
  readonly canUnassign = computed(() => canUnassignFreelance(this.order()));
  readonly canCancel = computed(() => canCancelOrder(this.order()));
  readonly hasFreelance = computed(() => this.canUnassign());

  /** إيه اللي هيحصل بعد الإلغاء — بيظهر قبل التأكيد */
  readonly cancelNote = computed(() => {
    const o = this.order();
    const refund =
      paidFromWallet(o.paymentMethod) && (o.walletAmount ?? 0) > 0
        ? ` وهيترد ${formatMoney(o.walletAmount)} لمحفظة العميل أوتوماتيك`
        : '';
    return `الكميات هترجع للمخزون${refund}، والعميل والمحل هيوصلهم إشعار. السبب بيظهر للعميل. العملية دي مينفعش تترجع.`;
  });

  async unassign(): Promise<void> {
    const o = this.order();
    const ok = await this.confirm.confirm({
      title: `شيل الدليفري من الطلب #${o.id}؟`,
      message: o.driver ? `${o.driver.fullName} مش هيبقى ماسك الطلب.` : undefined,
      details: ['الطلب هيرجع يتبعت لكل الدليفري الحر القريبين.'],
      confirmText: 'شيل الدليفري',
      tone: 'danger',
    });
    if (!ok) return;
    this.execute('unassign', this.api.setOrderFreelanceDriver(o.id, null), 'تم شيل الدليفري والطلب رجع يتبعت للكل');
  }

  cancel(reason: string): void {
    this.execute('cancel', this.api.cancelOrder(this.order().id, reason), 'تم إلغاء الطلب', () =>
      this.cancelOpen.set(false),
    );
  }

  onDone(action: OrderAdminAction, closeAssign = false): void {
    if (closeAssign) this.assignOpen.set(false);
    this.overview.refresh(true);
    this.changed.emit(action);
  }

  /** 409 من نافذة التعيين: النافذة بتعرض الرسالة، والصفحة تحدّث الطلب */
  onConflictFromDialog(): void {
    this.changed.emit('assign');
  }

  private execute(
    action: OrderAdminAction,
    request: Observable<MessageResponse>,
    fallback: string,
    onSuccess?: () => void,
  ): void {
    if (this.busy()) return;
    this.busy.set(action);
    request.subscribe({
      next: (r) => {
        this.busy.set(null);
        onSuccess?.();
        this.toast.success(r?.message || fallback);
        this.onDone(action);
      },
      error: (err) => {
        this.busy.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تنفيذ الإجراء'));
        if (isConflict(err)) {
          // البيانات اتغيّرت: نقفل النافذة ونحدّث بدل ما نسيب الأدمن يعيد على بيانات قديمة
          this.cancelOpen.set(false);
          this.changed.emit(action);
        }
      },
    });
  }
}
