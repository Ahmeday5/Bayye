import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminFreelanceDriversService } from '../../data-access/talabat-admin-freelance-drivers.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { FreelanceTransactionDto, FreelanceWalletDto } from '../../data-access/talabat.models';
import { FREELANCE_TX_META, FreelanceTxMeta } from '../../utils/freelance-finance';
import { formatAmount } from '../../utils/talabat-format';
import { TalabatDatePipe } from '../../utils/talabat.pipes';
import { DriverBalanceComponent } from '../driver-balance.component';
import { SettlementDialogComponent } from '../settlement-dialog/settlement-dialog.component';

const PAGE_SIZE = 10;

/**
 * حساب الدليفري الحر: الرصيد + سجل الحركات (paged) + تسجيل تسوية.
 * بيبعت (balanceChange) كل ما الرصيد يتحمّل أو يتغيّر عشان الصفحة تحدّث الهيدر.
 */
@Component({
  selector: 'app-freelance-wallet-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PagerComponent,
    StateViewComponent,
    TableSkeletonComponent,
    DriverBalanceComponent,
    SettlementDialogComponent,
    TalabatDatePipe,
  ],
  templateUrl: './freelance-wallet-panel.component.html',
  styleUrl: './freelance-wallet-panel.component.scss',
})
export class FreelanceWalletPanelComponent implements OnInit {
  private readonly api = inject(TalabatAdminFreelanceDriversService);
  private readonly overview = inject(TalabatOverviewStore);

  readonly driverId = input.required<number>();
  readonly driverName = input.required<string>();
  /** الرصيد من بيانات الدليفري — بيتعرض لحد ما الحساب يتحمّل */
  readonly initialBalance = input<number | null | undefined>(null);
  readonly balanceChange = output<number>();

  readonly wallet = signal<FreelanceWalletDto | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly dialogOpen = signal(false);
  private loadSub?: Subscription;

  readonly balance = computed(() => this.wallet()?.balance ?? this.initialBalance() ?? 0);
  readonly transactions = computed(() => this.wallet()?.transactions ?? null);

  ngOnInit(): void {
    this.load(1);
  }

  load(page = this.page()): void {
    this.loadSub?.unsubscribe();
    this.page.set(page);
    this.loading.set(true);
    this.error.set('');
    this.loadSub = this.api.getWallet(this.driverId(), page, PAGE_SIZE).subscribe({
      next: (w) => {
        this.wallet.set(w);
        this.loading.set(false);
        this.balanceChange.emit(w.balance);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل حساب الدليفري'));
        this.loading.set(false);
      },
    });
  }

  onSaved(newBalance: number): void {
    this.dialogOpen.set(false);
    this.balanceChange.emit(newBalance);
    this.overview.refresh(true);
    this.load(1);
  }

  /** 409: الرصيد اتغيّر — نحدّث الحساب والنافذة تفضل مفتوحة بالرسالة والرصيد الجديد */
  onConflict(): void {
    this.load(1);
  }

  meta(t: FreelanceTransactionDto): FreelanceTxMeta {
    return (
      FREELANCE_TX_META[t.type] ?? { label: t.type, icon: 'fa-solid fa-circle', tone: 'neutral', automatic: false, hint: '' }
    );
  }

  signed(value: number): string {
    if (!value) return formatAmount(0);
    return `${value > 0 ? '+' : '−'}${formatAmount(Math.abs(value))}`;
  }
}
