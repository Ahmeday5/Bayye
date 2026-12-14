import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatClientWalletService } from '../../data-access/talabat-client-wallet.service';
import { ClientWalletDto } from '../../data-access/talabat.models';
import { initials } from '../../utils/talabat-format';
import { AmountPipe } from '../../utils/talabat.pipes';
import { WalletAdjustDialogComponent } from '../wallet-adjust-dialog/wallet-adjust-dialog.component';
import { WalletTransactionsTableComponent } from '../wallet-transactions-table.component';

const WALLET_PAGE_SIZE = 10;

/**
 * محفظة عميل طلبات في نافذة (بتتفتح من جدول العملاء):
 * الرصيد + سجل الحركات + شحن / خصم (نفس WalletAdjustDialog بالتأكيد قبل التنفيذ).
 * (balanceChange) بيتبعت بعد أي عملية ناجحة عشان الجدول يحدّث الرصيد.
 */
@Component({
  selector: 'app-client-wallet-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AmountPipe, WalletAdjustDialogComponent, WalletTransactionsTableComponent],
  templateUrl: './client-wallet-dialog.component.html',
  styleUrls: ['../dialog.scss', './client-wallet-dialog.component.scss'],
})
export class ClientWalletDialogComponent implements OnInit {
  private readonly api = inject(TalabatClientWalletService);

  readonly clientId = input.required<number>();
  readonly clientName = input.required<string>();
  readonly phoneNumber = input<string | null | undefined>(null);
  /** الرصيد من صف الجدول — بيتعرض لحد ما المحفظة تتحمّل */
  readonly initialBalance = input<number | null | undefined>(null);
  readonly closed = output<void>();
  readonly balanceChange = output<number>();

  readonly initials = initials;

  readonly wallet = signal<ClientWalletDto | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly adjustOpen = signal(false);
  private loadSub?: Subscription;

  readonly name = computed(() => this.wallet()?.fullName ?? this.clientName());
  readonly phone = computed(() => this.wallet()?.phoneNumber ?? this.phoneNumber() ?? '');
  readonly balance = computed(() => this.wallet()?.balance ?? this.initialBalance() ?? 0);

  ngOnInit(): void {
    this.load(1);
  }

  load(page = this.page()): void {
    this.loadSub?.unsubscribe();
    this.page.set(page);
    this.loading.set(true);
    this.error.set('');
    this.loadSub = this.api.getWallet(this.clientId(), page, WALLET_PAGE_SIZE).subscribe({
      next: (w) => {
        this.wallet.set(w);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل المحفظة'));
        this.loading.set(false);
      },
    });
  }

  onSaved(newBalance: number): void {
    this.adjustOpen.set(false);
    this.wallet.update((w) => (w ? { ...w, balance: newBalance } : w));
    this.balanceChange.emit(newBalance);
    this.load(1);
  }

  @HostListener('document:keydown.escape')
  close(): void {
    // الـ Escape جوه نافذة الشحن / الخصم بيقفلها هي بس
    if (this.adjustOpen()) return;
    this.loadSub?.unsubscribe();
    this.closed.emit();
  }
}
