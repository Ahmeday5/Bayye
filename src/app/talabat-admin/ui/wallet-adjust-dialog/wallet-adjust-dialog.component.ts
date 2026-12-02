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
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminClientsService } from '../../data-access/talabat-admin-clients.service';
import { formatAmount, formatMoney } from '../../utils/talabat-format';

type Direction = 'topup' | 'deduct';

/** حد أقصى رقمين عشريين */
function twoDecimals(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === '' || v === undefined) return null;
  return /^\d+(\.\d{1,2})?$/.test(String(v)) ? null : { decimals: true };
}

/**
 * شحن / خصم رصيد محفظة العميل.
 * بيعرض الرصيد بعد العملية قبل التأكيد، وبيمنع الخصم اللي يخلي الرصيد بالسالب.
 */
@Component({
  selector: 'app-wallet-adjust-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './wallet-adjust-dialog.component.html',
  styleUrl: './wallet-adjust-dialog.component.scss',
})
export class WalletAdjustDialogComponent {
  private readonly api = inject(TalabatAdminClientsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly clientId = input.required<number>();
  readonly clientName = input.required<string>();
  readonly balance = input.required<number>();
  readonly closed = output<void>();
  /** بيرجع الرصيد الجديد من السيرفر */
  readonly saved = output<number>();

  private readonly amountInput = viewChild<ElementRef<HTMLInputElement>>('amountInput');

  readonly submitting = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.nonNullable.group({
    direction: this.fb.nonNullable.control<Direction>('topup'),
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(1_000_000), twoDecimals]),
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

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.overdraft() || this.signedAmount() === 0 || this.submitting()) return;

    this.submitting.set(true);
    this.serverError.set('');
    const note = this.form.controls.note.value.trim();
    this.api.adjustWallet(this.clientId(), { amount: this.signedAmount(), note: note || undefined }).subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || (this.direction() === 'topup' ? 'تم شحن الرصيد' : 'تم خصم الرصيد'));
        this.saved.emit(r?.data?.walletBalance ?? this.newBalance());
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر تعديل الرصيد'));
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
