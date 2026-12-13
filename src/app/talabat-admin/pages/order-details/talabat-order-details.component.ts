import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { OrderDto } from '../../data-access/talabat.models';
import {
  CategoryChipComponent,
  DriverTypeChipComponent,
  OrderStatusBadgeComponent,
  PaymentMethodComponent,
} from '../../ui/status-badges';
import { isFreelanceDriver } from '../../utils/freelance-driver';
import { MapPoint, TalabatMapComponent } from '../../ui/talabat-map/talabat-map.component';
import { formatDate, googleMapsUrl, hasValidLocation, initials } from '../../utils/talabat-format';
import { ORDER_FLOW, ORDER_STATUS_META, TERMINAL_FAILURE } from '../../utils/talabat-labels';
import { EgpPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

interface TimelineEntry {
  label: string;
  icon: string;
  at?: string;
}

interface Step {
  label: string;
  icon: string;
  state: 'done' | 'current' | 'todo';
}

/** تفاصيل الطلب — عرض فقط للأدمن */
@Component({
  selector: 'app-talabat-order-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    StateViewComponent,
    TalabatMapComponent,
    OrderStatusBadgeComponent,
    PaymentMethodComponent,
    CategoryChipComponent,
    DriverTypeChipComponent,
    EgpPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-order-details.component.html',
  styleUrl: './talabat-order-details.component.scss',
})
export class TalabatOrderDetailsComponent implements OnInit {
  private readonly api = inject(TalabatAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly order = signal<OrderDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly lightbox = signal(false);
  private orderId = 0;

  readonly isFailed = computed(() => {
    const o = this.order();
    return !!o && TERMINAL_FAILURE.includes(o.status);
  });

  readonly steps = computed<Step[]>(() => {
    const o = this.order();
    if (!o || this.isFailed()) return [];
    const current = ORDER_FLOW.indexOf(o.status);
    return ORDER_FLOW.map((status, i) => ({
      label: ORDER_STATUS_META[status].label,
      icon: ORDER_STATUS_META[status].icon,
      state: i < current || o.status === 'Delivered' ? 'done' : i === current ? 'current' : 'todo',
    }));
  });

  readonly failure = computed(() => {
    const o = this.order();
    return o && this.isFailed() ? ORDER_STATUS_META[o.status] : null;
  });

  readonly itemsCount = computed(() => (this.order()?.items ?? []).reduce((s, i) => s + i.quantity, 0));

  readonly initials = initials;

  /** الطلب اتقبل من دليفري حر (مش مندوب المحل) */
  readonly isFreelance = computed(() => isFreelanceDriver(this.order()?.driver));
  readonly driverNoun = computed(() => (this.isFreelance() ? 'الدليفري الحر' : 'المندوب'));
  /** فلتر "طلباته" حسب نوع المندوب */
  readonly driverOrdersQuery = computed(() => {
    const d = this.order()?.driver;
    if (!d) return null;
    return this.isFreelance() ? { freelanceDriverId: d.id } : { driverId: d.id };
  });

  /** سجل التوصيل — التواريخ اللي لسه ما حصلتش بتظهر "—" */
  readonly timeline = computed<TimelineEntry[]>(() => {
    const o = this.order();
    if (!o) return [];
    const entries: TimelineEntry[] = [{ label: 'تم إنشاء الطلب', icon: 'fa-solid fa-receipt', at: o.createdAt }];
    if (o.driver || o.assignedAt) {
      const freelance = isFreelanceDriver(o.driver);
      entries.push({
        label: freelance ? 'قبله الدليفري الحر' : 'تم التحويل للمندوب',
        icon: 'fa-solid fa-user-check',
        at: o.assignedAt,
      });
      entries.push({
        label: freelance ? 'استلم الدليفري الحر الطلب' : 'استلم المندوب الطلب',
        icon: 'fa-solid fa-motorcycle',
        at: o.pickedUpAt,
      });
    } else if (o.pickedUpAt) {
      entries.push({ label: 'خرج للتوصيل', icon: 'fa-solid fa-motorcycle', at: o.pickedUpAt });
    }
    entries.push({ label: 'تم التوصيل', icon: 'fa-solid fa-circle-check', at: o.deliveredAt });
    return entries;
  });

  /** آخر موقع للمندوب يظهر على الخريطة وقت ما الطلب في الطريق */
  readonly showDriverLocation = computed(() => {
    const o = this.order();
    return !!o?.driver && o.status === 'OutForDelivery' && hasValidLocation(o.driver.latitude, o.driver.longitude);
  });

  readonly mapPoints = computed<MapPoint[]>(() => {
    const o = this.order();
    if (!o) return [];
    const points: MapPoint[] = [
      { id: 'delivery', lat: o.deliveryLatitude, lng: o.deliveryLongitude, title: 'عنوان التوصيل', subtitle: o.deliveryAddress, variant: 'accent' },
    ];
    if (hasValidLocation(o.branchLatitude, o.branchLongitude)) {
      points.push({
        id: 'branch',
        lat: o.branchLatitude,
        lng: o.branchLongitude,
        title: `فرع ${o.branchName}`,
        subtitle: o.branchAddress,
        variant: 'neutral',
        icon: 'fa-solid fa-store',
      });
    }
    if (this.showDriverLocation() && o.driver) {
      points.push({
        id: 'driver',
        lat: o.driver.latitude!,
        lng: o.driver.longitude!,
        title: `${this.driverNoun()}: ${o.driver.fullName}`,
        subtitle: o.driver.locationUpdatedAt ? `آخر تحديث ${formatDate(o.driver.locationUpdatedAt, 'relative')}` : undefined,
        variant: 'success',
        icon: 'fa-solid fa-motorcycle',
      });
    }
    return points;
  });

  readonly mapsUrl = computed(() => {
    const o = this.order();
    return o && hasValidLocation(o.deliveryLatitude, o.deliveryLongitude) ? googleMapsUrl(o.deliveryLatitude, o.deliveryLongitude) : null;
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.orderId = Number(p.get('orderId'));
      this.order.set(null);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getOrder(this.orderId).subscribe({
      next: (o) => {
        this.order.set({ ...o, items: o.items ?? [] });
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل الطلب'));
        this.loading.set(false);
      },
    });
  }

  async copy(text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success(`تم نسخ ${label}`);
    } catch {
      this.toast.error('تعذّر النسخ');
    }
  }

  print(): void {
    window.print();
  }

  @HostListener('document:keydown.escape')
  closeLightbox(): void {
    this.lightbox.set(false);
  }
}
