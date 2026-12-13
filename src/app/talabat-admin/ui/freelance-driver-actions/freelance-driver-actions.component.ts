import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import {
  FREELANCE_REASON_MAX,
  TalabatAdminFreelanceDriversService,
} from '../../data-access/talabat-admin-freelance-drivers.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { FreelanceDriverDto, MessageResponse } from '../../data-access/talabat.models';
import {
  FREELANCE_ACTION_META,
  FreelanceAction,
  freelanceActionsFor,
  needsDocumentsReview,
} from '../../utils/freelance-driver';
import { ReasonDialogComponent } from '../reason-dialog/reason-dialog.component';

type ReasonAction = Extract<FreelanceAction, 'reject' | 'suspend'>;

const SUCCESS_FALLBACK: Record<FreelanceAction, string> = {
  approve: 'تم قبول الدليفري',
  reject: 'تم رفض الدليفري',
  suspend: 'تم إيقاف الدليفري',
  reactivate: 'تمت إعادة تفعيل الدليفري',
};

/**
 * أزرار حالة الدليفري الحر (بتظهر حسب الحالة فقط — FREELANCE_ACTIONS):
 * قبول / رفض (بسبب إجباري) / إيقاف (بسبب اختياري) / إعادة تفعيل.
 *
 * في وضع compact (صف في الجدول): القبول والرفض بيودّوا لصفحة المراجعة،
 * عشان محدش يوافق على دليفري من غير ما يشوف مستنداته.
 *
 * بعد أي إجراء ناجح: بيحدّث عدادات الأدمن وبيبعت (changed) عشان الصفحة تعيد التحميل.
 * رسائل 400 جاية من السيرفر بالعربي وبتظهر في toast.
 */
@Component({
  selector: 'app-freelance-driver-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ReasonDialogComponent],
  // الكومبوننت بيتعرض جوه صف جدول قابل للضغط: أي ضغطة جواه (زرار / النافذة) ماتفتحش الصف
  host: { '(click)': '$event.stopPropagation()' },
  styles: [`:host { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; }`],
  template: `
    @if (reviewFirst()) {
      <a class="ui-btn ui-btn--primary" [class.ui-btn--sm]="compact()"
        [routerLink]="['/admin/talabat/freelance-drivers', driver().id]">
        <i class="fa-solid fa-file-shield" aria-hidden="true"></i> مراجعة المستندات
      </a>
    } @else {
      @for (a of actions(); track a) {
        @let meta = actionMeta[a];
        <button type="button" [class]="'ui-btn ui-btn--' + meta.btn" [class.ui-btn--sm]="compact()"
          [disabled]="!!busy()" (click)="run(a)">
          @if (busy() === a) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          } @else {
            <i [class]="meta.icon" aria-hidden="true"></i>
          }
          {{ meta.label }}
        </button>
      }
    }

    @if (reasonFor(); as action) {
      @if (action === 'reject') {
        <app-reason-dialog
          title="رفض الدليفري"
          [subtitle]="driver().fullName"
          label="سبب الرفض"
          placeholder="مثال: صورة البطاقة (ظهر) مش واضحة — صوّرها تاني في إضاءة كويسة."
          note="السبب بيظهر للدليفري في الأبلكيشن عشان يصلّح مستنداته، وبعدها الحساب بيرجع للمراجعة تلقائيًا."
          [required]="true"
          [maxLength]="reasonMax"
          confirmText="رفض الدليفري"
          [busy]="busy() === 'reject'"
          (confirmed)="submitReason('reject', $event)"
          (closed)="reasonFor.set(null)"
        />
      } @else {
        <app-reason-dialog
          title="إيقاف الدليفري"
          [subtitle]="driver().fullName"
          label="سبب الإيقاف"
          placeholder="مثال: شكاوى متكررة من العملاء."
          [note]="suspendNote()"
          [maxLength]="reasonMax"
          confirmText="إيقاف الدليفري"
          [busy]="busy() === 'suspend'"
          (confirmed)="submitReason('suspend', $event)"
          (closed)="reasonFor.set(null)"
        />
      }
    }
  `,
})
export class FreelanceDriverActionsComponent {
  private readonly api = inject(TalabatAdminFreelanceDriversService);
  private readonly overview = inject(TalabatOverviewStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly driver = input.required<FreelanceDriverDto>();
  readonly compact = input(false);
  /** بعد نجاح أي إجراء */
  readonly changed = output<FreelanceAction>();

  readonly actionMeta = FREELANCE_ACTION_META;
  readonly reasonMax = FREELANCE_REASON_MAX;
  readonly busy = signal<FreelanceAction | null>(null);
  readonly reasonFor = signal<ReasonAction | null>(null);

  readonly actions = computed(() => freelanceActionsFor(this.driver().status));
  readonly reviewFirst = computed(() => this.compact() && needsDocumentsReview(this.driver().status));

  readonly suspendNote = computed(() => {
    const active = this.driver().activeOrdersCount;
    const base = 'الدليفري الموقوف مش هيقدر يدخل الأبلكيشن ولا يستلم طلبات لحد ما تعيد تفعيله.';
    return active ? `معاه ${active} طلب شغال دلوقتي — الإيقاف مش هيتم غير بعد ما يسلّمهم. ${base}` : base;
  });

  async run(action: FreelanceAction): Promise<void> {
    if (this.busy()) return;
    if (action === 'reject' || action === 'suspend') {
      this.reasonFor.set(action);
      return;
    }

    const d = this.driver();
    const ok = await this.confirm.confirm(
      action === 'approve'
        ? {
            title: `قبول ${d.fullName}؟`,
            message: 'هيقدر يستقبل طلبات المحلات اللي معندهاش مناديب، وأول ما يكون متاح هتوصله الطلبات القريبة منه.',
            details: d.status === 'Rejected' ? ['الحساب ده كان مرفوض قبل كده — اتأكد إن المستندات اتصلّحت.'] : undefined,
            confirmText: 'قبول الدليفري',
            tone: 'success',
          }
        : {
            title: `إعادة تفعيل ${d.fullName}؟`,
            message: 'هيقدر يدخل الأبلكيشن ويستقبل طلبات تاني.',
            confirmText: 'إعادة التفعيل',
            tone: 'success',
          },
    );
    if (!ok) return;

    this.execute(action, action === 'approve' ? this.api.approve(d.id) : this.api.setActive(d.id, true));
  }

  submitReason(action: ReasonAction, reason: string): void {
    const id = this.driver().id;
    const request = action === 'reject' ? this.api.reject(id, reason) : this.api.setActive(id, false, reason);
    this.execute(action, request, () => this.reasonFor.set(null));
  }

  private execute(action: FreelanceAction, request: Observable<MessageResponse>, onSuccess?: () => void): void {
    this.busy.set(action);
    request.subscribe({
      next: (r) => {
        this.busy.set(null);
        onSuccess?.();
        this.toast.success(r?.message || SUCCESS_FALLBACK[action]);
        this.overview.refresh(true);
        this.changed.emit(action);
      },
      error: (err) => {
        // النافذة (لو مفتوحة) بتفضل بنفس السبب المكتوب عشان يقدر يعيد المحاولة
        this.busy.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تنفيذ الإجراء'));
      },
    });
  }
}
