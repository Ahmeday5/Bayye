import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { OrderDto, StoreType } from '../../data-access/talabat.models';
import { OrderStatusBadgeComponent } from '../../ui/status-badges';
import { STORE_TYPE_META, STORE_TYPES } from '../../utils/talabat-labels';
import { formatDate } from '../../utils/talabat-format';
import { AmountPipe, EgpPipe, IntPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

interface TypeShare {
  type: StoreType;
  label: string;
  icon: string;
  color: string;
  count: number;
  share: number;
}

@Component({
  selector: 'app-talabat-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StateViewComponent, OrderStatusBadgeComponent, AmountPipe, EgpPipe, IntPipe, TalabatDatePipe],
  templateUrl: './talabat-overview.component.html',
  styleUrl: './talabat-overview.component.scss',
})
export class TalabatOverviewComponent implements OnInit {
  readonly store = inject(TalabatOverviewStore);
  private readonly api = inject(TalabatAdminService);

  readonly stats = this.store.stats;

  readonly recentOrders = signal<OrderDto[] | null>(null);
  readonly recentError = signal('');

  readonly typeShares = computed<TypeShare[]>(() => {
    const s = this.stats();
    if (!s) return [];
    const counts: Record<StoreType, number> = {
      Restaurant: s.restaurantsCount,
      Supermarket: s.supermarketsCount,
      Pharmacy: s.pharmaciesCount,
    };
    const total = STORE_TYPES.reduce((sum, t) => sum + counts[t], 0);
    return STORE_TYPES.map((type) => ({
      type,
      label: STORE_TYPE_META[type].plural,
      icon: STORE_TYPE_META[type].icon,
      color: STORE_TYPE_META[type].color,
      count: counts[type],
      share: total ? Math.round((counts[type] / total) * 1000) / 10 : 0,
    }));
  });

  readonly avgOrderValue = computed(() => {
    const s = this.stats();
    return s && s.monthOrders ? s.monthRevenue / s.monthOrders : 0;
  });

  readonly typesTotal = computed(() => this.typeShares().reduce((s, t) => s + t.count, 0));

  readonly sharesLabel = computed(() =>
    this.typeShares().map((t) => `${t.label} ${t.count} (${t.share}٪)`).join('، '),
  );

  readonly updatedLabel = computed(() => {
    const at = this.store.updatedAt();
    return at ? formatDate(at.toISOString(), 'time') : '';
  });

  ngOnInit(): void {
    this.store.refresh();
    this.loadRecent();
  }

  refreshAll(): void {
    this.store.refresh();
    this.loadRecent();
  }

  loadRecent(): void {
    this.recentError.set('');
    this.api.getOrders({ page: 1, pageSize: 6 }).subscribe({
      next: (r) => this.recentOrders.set(r.items),
      error: (err) => this.recentError.set(extractErrorMessage(err, 'تعذّر تحميل أحدث الطلبات')),
    });
  }
}
