import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { Router, RouterLink } from '@angular/router';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { createPagedList, readEnum, readIsoDate, readPositiveInt } from '../../../shared/utils/paged-list';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatCategoriesStore } from '../../data-access/talabat-categories.store';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { OrderDto, OrderStatus } from '../../data-access/talabat.models';
import { DriverTypeChipComponent, OrderStatusBadgeComponent, PaymentMethodComponent } from '../../ui/status-badges';
import { isFreelanceDriver } from '../../utils/freelance-driver';
import { addDays, cairoIsoDate } from '../../utils/talabat-format';
import { ORDER_STATUSES, ORDER_STATUS_META } from '../../utils/talabat-labels';
import { EgpPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

interface OrderFilters {
  status: OrderStatus | '';
  mainCategoryId: number | null;
  storeId: number | null;
  driverId: number | null;
  /** طلبات دليفري حر معيّن (جاي من صفحة الدليفري) */
  freelanceDriverId: number | null;
  /** yyyy-MM-dd شامل */
  from: string;
  /** yyyy-MM-dd شامل (في الواجهة) */
  to: string;
}

type RangePreset = 'today' | '7d' | '30d' | 'month';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-talabat-orders',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    PagerComponent,
    StateViewComponent,
    TableSkeletonComponent,
    OrderStatusBadgeComponent,
    PaymentMethodComponent,
    DriverTypeChipComponent,
    EgpPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-orders.component.html',
  styleUrls: ['../../ui/status-bar.scss', './talabat-orders.component.scss'],
})
export class TalabatOrdersComponent implements OnInit {
  private readonly api = inject(TalabatAdminService);
  private readonly router = inject(Router);
  readonly categories = inject(TalabatCategoriesStore);
  readonly overview = inject(TalabatOverviewStore);

  readonly statuses = ORDER_STATUSES;
  readonly statusMeta = ORDER_STATUS_META;
  readonly isFreelanceDriver = isFreelanceDriver;

  readonly presets: { id: RangePreset; label: string }[] = [
    { id: 'today', label: 'اليوم' },
    { id: '7d', label: 'آخر 7 أيام' },
    { id: '30d', label: 'آخر 30 يوم' },
    { id: 'month', label: 'هذا الشهر' },
  ];

  readonly list = createPagedList<OrderFilters, OrderDto>({
    parse: (q) => ({
      status: readEnum(q, 'status', ORDER_STATUSES),
      mainCategoryId: readPositiveInt(q, 'mainCategoryId'),
      storeId: readPositiveInt(q, 'storeId'),
      driverId: readPositiveInt(q, 'driverId'),
      freelanceDriverId: readPositiveInt(q, 'freelanceDriverId'),
      from: readIsoDate(q, 'from'),
      to: readIsoDate(q, 'to'),
    }),
    fetch: (f, page) =>
      this.api.getOrders({
        status: f.status,
        mainCategoryId: f.mainCategoryId,
        storeId: f.storeId,
        driverId: f.driverId,
        freelanceDriverId: f.freelanceDriverId,
        from: f.from || undefined,
        // السيرفر بيعتبر "to" حصري — نبعت اليوم اللي بعده عشان التاريخ المختار يبقى شامل
        to: f.to ? addDays(f.to, 1) : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    errorMessage: 'تعذّر تحميل الطلبات',
  });

  readonly activePreset = computed<RangePreset | null>(() => {
    const { from, to } = this.list.filters();
    return this.presets.find((p) => {
      const r = this.presetRange(p.id);
      return r.from === from && r.to === to;
    })?.id ?? null;
  });

  readonly invalidRange = computed(() => {
    const { from, to } = this.list.filters();
    return !!from && !!to && from > to;
  });

  setStatus(status: OrderStatus | ''): void {
    this.list.patch({ status });
  }

  ngOnInit(): void {
    this.categories.ensureLoaded();
    this.overview.ensureLoaded(30_000, true);
  }

  onMainCategoryChange(event: Event): void {
    const v = Number((event.target as HTMLSelectElement).value);
    this.list.patch({ mainCategoryId: v > 0 ? v : null });
  }

  onStoreIdChange(event: Event): void {
    const v = Number((event.target as HTMLInputElement).value);
    this.list.patch({ storeId: Number.isInteger(v) && v > 0 ? v : null });
  }

  onDriverIdChange(event: Event): void {
    const v = Number((event.target as HTMLInputElement).value);
    this.list.patch({ driverId: Number.isInteger(v) && v > 0 ? v : null });
  }

  onDateChange(key: 'from' | 'to', event: Event): void {
    this.list.patch({ [key]: (event.target as HTMLInputElement).value } as Partial<OrderFilters>);
  }

  applyPreset(id: RangePreset): void {
    if (this.activePreset() === id) {
      this.list.patch({ from: '', to: '' });
      return;
    }
    this.list.patch(this.presetRange(id));
  }

  open(order: OrderDto): void {
    this.router.navigate(['/admin/talabat/orders', order.id]);
  }

  itemsCount(o: OrderDto): number {
    return (o.items ?? []).reduce((sum, i) => sum + i.quantity, 0);
  }

  private presetRange(id: RangePreset): { from: string; to: string } {
    const today = cairoIsoDate();
    switch (id) {
      case 'today':
        return { from: today, to: today };
      case '7d':
        return { from: addDays(today, -6), to: today };
      case '30d':
        return { from: addDays(today, -29), to: today };
      case 'month':
        return { from: `${today.slice(0, 8)}01`, to: today };
    }
  }
}
