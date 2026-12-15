import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { OrderDto } from '../../data-access/talabat.models';
import { OrderAdminActionsComponent } from '../../ui/order-admin-actions/order-admin-actions.component';
import { OrderStatusBadgeComponent, PaymentMethodComponent } from '../../ui/status-badges';
import { EgpPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

/** الطلبات المتعطلة بتتغيّر بسرعة (دليفري ممكن يقبل في أي لحظة) */
const AUTO_REFRESH_MS = 60_000;

/**
 * الطلبات المتعطلة: اتبعتت للدليفري الحر ومحدش قبلها حتى بعد إعادة الإرسال (escalated).
 * السيرفر بيرجّعهم كلهم (مش paged) مرتّبين من الأقدم — الأقدم أولى بالتدخّل.
 * لكل طلب: "تعيين دليفري" أو "إلغاء".
 */
@Component({
  selector: 'app-talabat-stuck-orders',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    StateViewComponent,
    TableSkeletonComponent,
    OrderStatusBadgeComponent,
    PaymentMethodComponent,
    OrderAdminActionsComponent,
    EgpPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-stuck-orders.component.html',
  styleUrl: './talabat-stuck-orders.component.scss',
})
export class TalabatStuckOrdersComponent {
  private readonly api = inject(TalabatAdminService);
  private readonly router = inject(Router);
  private readonly overview = inject(TalabatOverviewStore);

  readonly orders = signal<OrderDto[] | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSub?: Subscription;

  /** أول تحميل (لسه مفيش بيانات) — skeleton؛ بعد كده شريط تقدم فوق البيانات */
  readonly initialLoading = computed(() => this.loading() && !this.orders());
  readonly refreshing = computed(() => this.loading() && !!this.orders());

  constructor() {
    this.refresh();
    interval(AUTO_REFRESH_MS)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (document.visibilityState === 'visible') this.refresh();
      });
  }

  refresh(): void {
    this.load();
    this.overview.refresh(true);
  }

  load(): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.loadSub = this.api.getStuckOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل الطلبات المتعطلة'));
        this.loading.set(false);
      },
    });
  }

  open(order: OrderDto): void {
    this.router.navigate(['/admin/talabat/orders', order.id]);
  }

  itemsCount(o: OrderDto): number {
    return (o.items ?? []).reduce((sum, i) => sum + i.quantity, 0);
  }
}
