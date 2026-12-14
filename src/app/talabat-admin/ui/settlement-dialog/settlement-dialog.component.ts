import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage, isConflict } from '../../../shared/utils/http-error';
import { TalabatAdminFreelanceDriversService } from '../../data-access/talabat-admin-freelance-drivers.service';
import { SettlementType } from '../../data-access/talabat.models';
import {
  SETTLEMENT_LIMIT,
  SETTLEMENT_TYPES,
  SETTLEMENT_TYPE_META,
  balanceState,
  roundMoney,
  settleAllAmount,
  settlementDelta,
} from '../../utils/freelance-finance';
import { formatAmount, formatMoney } from '../../utils/talabat-format';

type AdjustSign = 'add' | 'deduct';

const NOTE_MAX = 500;

function twoDecimals(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === '' || v === undefined) return null;
  return /^\d+(\.\d{1,2})?$/.test(String(v)) ? null : { decimals: true };
}

/**
 * تسجيل تسوية على حساب الدليفري الحر: استلام كاش / صرف مستحقات / تعديل يدوي.
 * بيعرض الرصيد بعد العملية قبل التأكيد، وبيطلب تأكيد صريح قبل التنفيذ.
 *
 * 409 = الرصيد اتغيّر من شوية ⇐ بنعرض الرسالة ونبعت (conflict) عشان الأب يحدّث الرصيد.
 */
@Component({
  selector: 'app-settlement-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './settlement-dialog.component.html',
  styleUrls: ['../dialog.scss', './settlement-dialog.component.scss'],
})
export class SettlementDialogComponent {
  private readonly api = inject(TalabatAdminFreelanceDriversService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly driverId = input.required<number>();
  readonly driverName = input.required<string>();
  readonly balance = input.required<number>();

  readonly closed = output<void>();
  /** الرصيد الجديد من السيرفر */
  readonly saved = output<number>();
  /** 409: الرصيد اتغيّر — الأب يعيد تحميل الحساب */
  readonly conflict = output<void>();

  private readonly amountInput = viewChild<ElementRef<HTMLInputElement>>('amountInput');

  readonly types = SETTLEMENT_TYPES;
  readonly typeMeta = SETTLEMENT_TYPE_META;
  readonly noteMax = NOTE_MAX;
  readonly formatMoney = formatMoney;
  readonly formatAmount = formatAmount;

  readonly submitting = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<SettlementType>('CashReceived'),
    sign: this.fb.nonNullable.control<AdjustSign>('add'),
    amount: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(SETTLEMENT_LIMIT),
      twoDecimals,
    ]),
    note: this.fb.nonNullable.control('', [Validators.maxLength(NOTE_MAX)]),
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly type = computed<SettlementType>(() => this.value().type ?? 'CashReceived');
  readonly meta = computed(() => SETTLEMENT_TYPE_META[this.type()]);
  readonly isAdjustment = computed(() => this.type() === 'Adjustment');

  /** المبلغ اللي هيتبعت للسيرفر (موجب دايمًا إلا في التعديل اليدوي) */
  readonly requestAmount = computed(() => {
    const amount = roundMoney(Math.abs(Number(this.value().amount) || 0));
    return this.isAdjustment() && this.value().sign === 'deduct' ? -amount : amount;
  });
  readonly delta = computed(() => settlementDelta(this.type(), this.requestAmount()));
  readonly newBalance = computed(() => roundMoney(this.balance() + this.delta()));
  readonly current = computed(() => balanceState(this.balance()));
  readonly after = computed(() => balanceState(this.newBalance()));

  /** "سوّي الحساب" — بيملأ المبلغ اللي يصفّر الرصيد لو النوع مناسب */
  readonly settleAll = computed(() => settleAllAmount(this.type(), this.balance()));

  readonly noteRequiredMissing = computed(() => this.meta().noteRequired && !(this.value().note ?? '').trim());

  constructor() {
    // النوع الافتراضي حسب اتجاه الرصيد: عليه فلوس ⇐ استلام كاش ، له فلوس ⇐ صرف مستحقات
    afterNextRender(() => {
      if (this.balance() > 0) this.form.controls.type.setValue('Payout');
      this.amountInput()?.nativeElement.focus();
    });
  }

  setType(type: SettlementType): void {
    this.form.controls.type.setValue(type);
    this.serverError.set('');
  }

  setSign(sign: AdjustSign): void {
    this.form.controls.sign.setValue(sign);
  }

  fillSettleAll(): void {
    const amount = this.settleAll();
    if (amount !== null) this.form.controls.amount.setValue(amount);
  }

  showNoteError(): boolean {
    return this.form.controls.note.touched && this.noteRequiredMissing();
  }

  hasError(error: string): boolean {
    const c = this.form.controls.amount;
    return c.touched && c.hasError(error);
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.noteRequiredMissing() || this.requestAmount() === 0 || this.submitting()) return;

    const ok = await this.confirm.confirm({
      title: `تأكيد ${this.meta().label}؟`,
      message: `${this.driverName()} — ${formatMoney(Math.abs(this.requestAmount()))}`,
      details: [`الرصيد الحالي: ${this.current().label}`, `الرصيد بعد العملية: ${this.after().label}`],
      confirmText: 'تسجيل التسوية',
      tone: this.delta() < 0 ? 'danger' : 'success',
    });
    if (!ok) return;

    this.submitting.set(true);
    this.serverError.set('');
    const note = this.form.controls.note.value.trim();
    this.api
      .createSettlement(this.driverId(), { type: this.type(), amount: this.requestAmount(), note: note || undefined })
      .subscribe({
        next: (r) => {
          this.submitting.set(false);
          this.toast.success(r?.message || 'تم تسجيل التسوية');
          this.saved.emit(r?.data?.balance ?? this.newBalance());
        },
        error: (err) => {
          this.submitting.set(false);
          const message = extractErrorMessage(err, 'تعذّر تسجيل التسوية');
          this.serverError.set(message);
          if (isConflict(err)) this.conflict.emit();
        },
      });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }
}
