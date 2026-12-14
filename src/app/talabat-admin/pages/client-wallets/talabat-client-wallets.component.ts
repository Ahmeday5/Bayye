import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, catchError, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { readPositiveInt } from '../../../shared/utils/paged-list';
import {
  CLIENT_SEARCH_LIMIT,
  TalabatClientWalletService,
} from '../../data-access/talabat-client-wallet.service';
import { ClientWalletDto, TalabatClientSearchItemDto } from '../../data-access/talabat.models';
import { WalletAdjustDialogComponent } from '../../ui/wallet-adjust-dialog/wallet-adjust-dialog.component';
import { WalletTransactionsTableComponent } from '../../ui/wallet-transactions-table.component';
import { initials } from '../../utils/talabat-format';
import { AmountPipe, EgpPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

const WALLET_PAGE_SIZE = 15;
/** أقل عدد حروف قبل ما نبعت البحث */
const MIN_QUERY = 2;

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; items: TalabatClientSearchItemDto[] }
  | { status: 'error'; message: string };

/**
 * محافظ عملاء طلبات (Order Dashboard — api/Dashboard/talabatClients):
 * بحث ⇐ اختيار العميل ⇐ الرصيد + الحركات + شحن / خصم (بتأكيد قبل التنفيذ).
 * البحث والعميل المختار في الـ URL (?q=&clientId=) عشان الرجوع والمشاركة يشتغلوا.
 */
@Component({
  selector: 'app-talabat-client-wallets',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    SearchInputComponent,
    StateViewComponent,
    WalletAdjustDialogComponent,
    WalletTransactionsTableComponent,
    AmountPipe,
    EgpPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-client-wallets.component.html',
  styleUrl: './talabat-client-wallets.component.scss',
})
export class TalabatClientWalletsComponent {
  private readonly api = inject(TalabatClientWalletService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly initials = initials;
  readonly minQuery = MIN_QUERY;
  readonly searchLimit = CLIENT_SEARCH_LIMIT;

  // ---- البحث ----
  readonly query = signal('');
  readonly search = signal<SearchState>({ status: 'idle' });
  readonly results = computed(() => {
    const s = this.search();
    return s.status === 'ready' ? s.items : [];
  });
  readonly searchError = computed(() => {
    const s = this.search();
    return s.status === 'error' ? s.message : '';
  });

  // ---- العميل المختار ----
  readonly clientId = signal<number | null>(null);
  readonly wallet = signal<ClientWalletDto | null>(null);
  readonly walletPage = signal(1);
  readonly walletLoading = signal(false);
  readonly walletError = signal('');
  readonly dialogOpen = signal(false);
  private walletSub?: Subscription;

  /** البيانات المختصرة من نتيجة البحث (بتظهر فورًا لحد ما المحفظة تتحمّل) */
  readonly selectedPreview = computed(() => this.results().find((c) => c.id === this.clientId()) ?? null);
  readonly clientName = computed(() => this.wallet()?.fullName ?? this.selectedPreview()?.fullName ?? '');
  readonly balance = computed(() => this.wallet()?.balance ?? this.selectedPreview()?.walletBalance ?? 0);

  constructor() {
    const params = this.route.queryParamMap.pipe(takeUntilDestroyed());

    // البحث من ?q=
    params
      .pipe(
        map((q) => (q.get('q') ?? '').trim()),
        distinctUntilChanged(),
        tap((q) => this.query.set(q)),
        switchMap((q) => {
          if (q.length < MIN_QUERY) return of<SearchState>({ status: 'idle' });
          this.search.set({ status: 'loading' });
          return this.api.search(q).pipe(
            map((items): SearchState => ({ status: 'ready', items })),
            catchError((err) => of<SearchState>({ status: 'error', message: extractErrorMessage(err, 'تعذّر البحث') })),
          );
        }),
      )
      .subscribe((s) => this.search.set(s));

    // العميل المختار من ?clientId=
    params
      .pipe(
        map((q) => readPositiveInt(q, 'clientId')),
        distinctUntilChanged(),
      )
      .subscribe((id) => {
        this.clientId.set(id);
        this.wallet.set(null);
        this.dialogOpen.set(false);
        if (id) this.loadWallet(1);
        else this.walletSub?.unsubscribe();
      });
  }

  onSearch(text: string): void {
    this.navigate({ q: text.trim() || null });
  }

  select(client: TalabatClientSearchItemDto): void {
    this.navigate({ clientId: client.id });
  }

  clearSelection(): void {
    this.navigate({ clientId: null });
  }

  loadWallet(page = this.walletPage()): void {
    const id = this.clientId();
    if (!id) return;
    this.walletSub?.unsubscribe();
    this.walletPage.set(page);
    this.walletLoading.set(true);
    this.walletError.set('');
    this.walletSub = this.api.getWallet(id, page, WALLET_PAGE_SIZE).subscribe({
      next: (w) => {
        this.wallet.set(w);
        this.walletLoading.set(false);
      },
      error: (err) => {
        this.walletError.set(extractErrorMessage(err, 'تعذّر تحميل المحفظة'));
        this.walletLoading.set(false);
      },
    });
  }

  onSaved(newBalance: number): void {
    this.dialogOpen.set(false);
    this.wallet.update((w) => (w ? { ...w, balance: newBalance } : w));
    // نحدّث الرصيد في نتايج البحث كمان
    this.search.update((s) =>
      s.status === 'ready'
        ? { ...s, items: s.items.map((c) => (c.id === this.clientId() ? { ...c, walletBalance: newBalance } : c)) }
        : s,
    );
    this.loadWallet(1);
  }

  private navigate(params: { q?: string | null; clientId?: number | null }): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }
}
