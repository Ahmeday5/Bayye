import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminClientsService } from '../../data-access/talabat-admin-clients.service';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { ClientDetailsDto, ClientWalletDto, OrderDto } from '../../data-access/talabat.models';
import { OrderStatusBadgeComponent } from '../../ui/status-badges';
import { MapPoint, TalabatMapComponent } from '../../ui/talabat-map/talabat-map.component';
import { WalletAdjustDialogComponent } from '../../ui/wallet-adjust-dialog/wallet-adjust-dialog.component';
import { googleMapsUrl, hasValidLocation, initials } from '../../utils/talabat-format';
import { WALLET_TX_META } from '../../utils/talabat-labels';
import { AmountPipe, EgpPipe, IntPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

const WALLET_PAGE_SIZE = 10;
/** الـ API مفيهوش فلتر بالعميل للطلبات — بنجيب آخر عدد ونفلتر هنا */
const ORDERS_SCAN_SIZE = 100;
const RECENT_ORDERS_SHOWN = 8;

@Component({
  selector: 'app-talabat-client-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PagerComponent,
    StateViewComponent,
    TableSkeletonComponent,
    TalabatMapComponent,
    OrderStatusBadgeComponent,
    WalletAdjustDialogComponent,
    AmountPipe,
    EgpPipe,
    IntPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-client-details.component.html',
  styleUrl: './talabat-client-details.component.scss',
})
export class TalabatClientDetailsComponent implements OnInit {
  private readonly clientsApi = inject(TalabatAdminClientsService);
  private readonly adminApi = inject(TalabatAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** Partial عشان أي نوع عملية جديد من الباك إند يتعرض باسمه بدل ما يكسر الصفحة */
  readonly txMeta: Partial<Record<string, { label: string; icon: string }>> = WALLET_TX_META;
  readonly initials = initials;
  readonly mapsUrl = googleMapsUrl;
  readonly recentShown = RECENT_ORDERS_SHOWN;

  clientId = 0;

  // ---- التفاصيل ----
  readonly details = signal<ClientDetailsDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly walletDialogOpen = signal(false);
  readonly selectedAddressId = signal<number | null>(null);

  // ---- المحفظة ----
  readonly wallet = signal<ClientWalletDto | null>(null);
  readonly walletPage = signal(1);
  readonly walletLoading = signal(true);
  readonly walletError = signal('');

  // ---- الطلبات ----
  readonly orders = signal<OrderDto[] | null>(null);
  readonly ordersError = signal('');

  readonly client = computed(() => this.details()?.client ?? null);
  readonly addresses = computed(() => this.details()?.addresses ?? []);
  /** الرصيد الأحدث: من المحفظة لو اتحمّلت، وإلا من بيانات العميل */
  readonly balance = computed(() => this.wallet()?.balance ?? this.client()?.walletBalance ?? 0);
  readonly avgOrder = computed(() => {
    const d = this.details();
    return d && d.ordersCount ? d.totalSpent / d.ordersCount : 0;
  });

  readonly addressPoints = computed<MapPoint[]>(() =>
    this.addresses()
      .filter((a) => hasValidLocation(a.latitude, a.longitude))
      .map((a, i) => ({
        id: a.id,
        lat: a.latitude,
        lng: a.longitude,
        marker: String(i + 1),
        title: a.label || `عنوان ${i + 1}`,
        subtitle: a.fullAddress,
        variant: a.isDefault ? 'accent' : 'primary',
      })),
  );

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.clientId = Number(p.get('clientId'));
      this.details.set(null);
      this.wallet.set(null);
      this.orders.set(null);
      this.walletPage.set(1);
      this.load();
      this.loadWallet();
      this.loadOrders();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.clientsApi.getClient(this.clientId).subscribe({
      next: (d) => {
        this.details.set({ ...d, addresses: d.addresses ?? [] });
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل بيانات العميل'));
        this.loading.set(false);
      },
    });
  }

  loadWallet(page = this.walletPage()): void {
    this.walletPage.set(page);
    this.walletLoading.set(true);
    this.walletError.set('');
    this.clientsApi.getWallet(this.clientId, page, WALLET_PAGE_SIZE).subscribe({
      next: (w) => {
        this.wallet.set(w);
        this.walletLoading.set(false);
      },
      error: (err) => {
        this.walletError.set(extractErrorMessage(err, 'تعذّر تحميل سجل المحفظة'));
        this.walletLoading.set(false);
      },
    });
  }

  loadOrders(): void {
    this.ordersError.set('');
    this.adminApi.getOrders({ page: 1, pageSize: ORDERS_SCAN_SIZE }).subscribe({
      next: (r) => this.orders.set(r.items.filter((o) => o.clientId === this.clientId).slice(0, RECENT_ORDERS_SHOWN)),
      error: (err) => this.ordersError.set(extractErrorMessage(err, 'تعذّر تحميل الطلبات')),
    });
  }

  onWalletSaved(newBalance: number): void {
    this.walletDialogOpen.set(false);
    this.details.update((d) => (d ? { ...d, client: { ...d.client, walletBalance: newBalance } } : d));
    this.loadWallet(1);
  }

  async copyPhone(phone: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(phone);
      this.toast.success('تم نسخ رقم الموبايل');
    } catch {
      this.toast.error('تعذّر النسخ');
    }
  }

  async toggleActive(): Promise<void> {
    const c = this.client();
    if (!c) return;
    const activate = !c.isActive;
    const ok = await this.confirm.confirm(
      activate
        ? { title: `إعادة تفعيل ${c.fullName}؟`, message: 'سيتمكن العميل من تسجيل الدخول والطلب مرة أخرى.', confirmText: 'تفعيل', tone: 'success' }
        : {
            title: `إيقاف ${c.fullName}؟`,
            message: 'لن يتمكن العميل من تسجيل الدخول أو إنشاء طلبات جديدة لحين إعادة التفعيل.',
            confirmText: 'إيقاف العميل',
            tone: 'danger',
          },
    );
    if (!ok) return;

    this.busy.set(true);
    this.clientsApi.setActive(c.id, activate).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(r?.message || (activate ? 'تم تفعيل العميل' : 'تم إيقاف العميل'));
        this.details.update((d) => (d ? { ...d, client: { ...d.client, isActive: activate } } : d));
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة العميل'));
      },
    });
  }

  selectAddress(id: number | string): void {
    const n = Number(id);
    this.selectedAddressId.set(this.selectedAddressId() === n ? null : n);
  }
}
