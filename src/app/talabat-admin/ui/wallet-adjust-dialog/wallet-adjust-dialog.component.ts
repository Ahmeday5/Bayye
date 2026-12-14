import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  HostListener,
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
import { TalabatClientWalletService, WALLET_ADJUST_LIMIT } from '../../data-access/talabat-client-wallet.service';
import { formatAmount, formatMoney } from '../../utils/talabat-format';

type Direction = 'topup' | 'deduct';

/** حد أقصى رقمين عشريين */
function twoDecimals(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === '' || v === undefined) return null;
  return /^\d+(\.\d{1,2})?$/.test(String(v)) ? null : { decimals: true };
}

/**
 * شحن / خصم رصيد محفظة عميل طلبات (Order Dashboard — api/Dashboard/talabatClients).
 * بيعرض الرصيد بعد العملية، وبيطلب تأكيد صريح قبل التنفيذ، وبيمنع الخصم اللي يخلي الرصيد بالسالب.
 * 409 = الرصيد اتغيّر من شوية ⇐ الرسالة بتتعرض و(conflict) بيخلي الأب يحدّث الرصيد.
 */
@Component({
  selector: 'app-wallet-adjust-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './wallet-adjust-dialog.component.html',
  styleUrls: ['../dialog.scss', '../money-form.scss', './wallet-adjust-dialog.component.scss'],
})
export class WalletAdjustDialogComponent {
  private readonly api = inject(TalabatClientWalletService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly clientId = input.required<number>();
  readonly clientName = input.required<string>();
  readonly balance = input.required<number>();
  readonly closed = output<void>();
  /** الرصيد الجديد من السيرفر (الأب بيعيد تحميل سجل الحركات) */
  readonly saved = output<number>();
  /** 409: الرصيد اتغيّر — الأب يعيد تحميل المحفظة */
  readonly conflict = output<void>();

  readonly limit = WALLET_ADJUST_LIMIT;

  private readonly amountInput = viewChild<ElementRef<HTMLInputElement>>('amountInput');

  readonly submitting = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.nonNullable.group({
    direction: this.fb.nonNullable.control<Direction>('topup'),
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(WALLET_ADJUST_LIMIT), twoDecimals]),
    note: this.fb.nonNullable.control('', [Validators.maxLength(500)]),
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly direction = computed(() => this.value().direction ?? 'topup');
  readonly signedAmount = computed(() => {
    const amount = Number(this.value().amount) || 0;
    return this.direction() === 'deduct' ? -amount : amount;
  });
  readonly newBalance = computed(() => Math.round((this.balance() + this.signedAmount()) * 100) / 100);
  readonly overdraft = computed(() => this.newBalance() < 0);
  readonly formatMoney = formatMoney;
  readonly formatAmount = formatAmount;

  /** +200.00 / −50.00 */
  signed(value: number): string {
    if (!value) return formatAmount(0);
    return `${value > 0 ? '+' : '−'}${formatAmount(Math.abs(value))}`;
  }

  constructor() {
    afterNextRender(() => this.amountInput()?.nativeElement.focus());
  }

  setDirection(direction: Direction): void {
    this.form.controls.direction.setValue(direction);
    this.serverError.set('');
  }

  /** خصم كل الرصيد (اختصار مفيد) */
  deductAll(): void {
    this.form.patchValue({ direction: 'deduct', amount: this.balance() });
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.overdraft() || this.signedAmount() === 0 || this.submitting()) return;

    const topup = this.direction() === 'topup';
    const amount = this.signedAmount();
    const ok = await this.confirm.confirm({
      title: topup ? `شحن ${formatMoney(amount)}؟` : `خصم ${formatMoney(-amount)}؟`,
      message: this.clientName(),
      details: [
        `الرصيد الحالي: ${formatMoney(this.balance())}`,
        `الرصيد بعد العملية: ${formatMoney(this.newBalance())}`,
        'العميل هيوصله إشعار بالعملية.',
      ],
      confirmText: topup ? 'تأكيد الشحن' : 'تأكيد الخصم',
      tone: topup ? 'success' : 'danger',
    });
    if (!ok) return;

    this.submitting.set(true);
    this.serverError.set('');
    const note = this.form.controls.note.value.trim();
    this.api.adjust(this.clientId(), { amount, note: note || undefined }).subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || (topup ? 'تم شحن الرصيد' : 'تم خصم الرصيد'));
        this.saved.emit(r?.data?.walletBalance ?? this.newBalance());
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر تعديل الرصيد'));
        if (isConflict(err)) this.conflict.emit();
      },
    });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }

  hasError(name: 'amount' | 'note', error: string): boolean {
    const c = this.form.controls[name];
    return c.touched && c.hasError(error);
  }
}
