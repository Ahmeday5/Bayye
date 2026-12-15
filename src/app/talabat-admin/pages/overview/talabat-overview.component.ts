import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { RouterLink } from '@angular/router';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { OrderDto } from '../../data-access/talabat.models';
import { OrderStatusBadgeComponent } from '../../ui/status-badges';
import { categoryColor } from '../../utils/talabat-labels';
import { formatDate } from '../../utils/talabat-format';
import { AmountPipe, EgpPipe, IntPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

interface TypeShare {
  mainCategoryId: number;
  label: string;
  color: string;
  count: number;
  share: number;
}

@Component({
  selector: 'app-talabat-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, RouterLink, StateViewComponent, OrderStatusBadgeComponent, AmountPipe, EgpPipe, IntPipe, TalabatDatePipe],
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
    const rows = s.storesByCategory ?? [];
    const total = rows.reduce((sum, r) => sum + r.storesCount, 0);
    // اللون بترتيب القسم زي ما راجع من السيرفر، والعرض من الأكبر للأصغر
    return rows
      .map((r, i) => ({
        mainCategoryId: r.mainCategoryId,
        label: r.nameAr,
        color: categoryColor(i),
        count: r.storesCount,
        share: total ? Math.round((r.storesCount / total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.count - a.count);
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
