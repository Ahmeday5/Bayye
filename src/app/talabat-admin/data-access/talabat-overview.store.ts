import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import { extractErrorMessage } from '../../shared/utils/http-error';
import { TalabatAdminStatsDto } from './talabat.models';
import { TalabatAdminService } from './talabat-admin.service';

/**
 * مصدر واحد لإحصائيات "طلبات" — بيستخدمه:
 * صفحة الإحصائيات، عدادات التابات، بادج السايدبار، وجرس الإشعارات في الهيدر.
 * أي إجراء بيغير الأعداد (تفعيل/موافقة) بينادي refresh().
 */
@Injectable({ providedIn: 'root' })
export class TalabatOverviewStore {
  private readonly api = inject(TalabatAdminService);

  private readonly _stats = signal<TalabatAdminStatsDto | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal('');
  private readonly _updatedAt = signal<Date | null>(null);
  private inFlight$: Observable<TalabatAdminStatsDto> | null = null;

  readonly stats = this._stats.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly updatedAt = this._updatedAt.asReadonly();

  readonly pendingVendors = computed(() => this._stats()?.pendingVendors ?? 0);
  readonly pendingStores = computed(() => this._stats()?.pendingStores ?? 0);
  /** دليفري حر مستني الموافقة */
  readonly pendingFreelanceDrivers = computed(() => this._stats()?.pendingFreelanceDrivers ?? 0);
  /** طلبات متعطلة محدش من الدليفري الحر قبلها — محتاجة تدخّل */
  readonly stuckOrders = computed(() => this._stats()?.stuckOrders ?? 0);
  /** إجمالي المهام المنتظرة من الأدمن */
  readonly pendingTotal = computed(
    () => this.pendingVendors() + this.pendingStores() + this.pendingFreelanceDrivers() + this.stuckOrders(),
  );

  /** تحميل لو مفيش بيانات أو البيانات أقدم من maxAgeMs */
  ensureLoaded(maxAgeMs = 60_000, silent = false): void {
    const updated = this._updatedAt();
    if (!updated || Date.now() - updated.getTime() > maxAgeMs) this.refresh(silent);
  }

  /** silent = طلب خلفية (عدادات السايدبار/الهيدر) — بدون رسائل خطأ للمستخدم */
  refresh(silent = false): void {
    if (this.inFlight$) return; // منع الطلبات المكررة
    this._loading.set(true);
    this._error.set('');
    this.inFlight$ = this.api.getStats({ silent }).pipe(
      tap({
        next: (s) => {
          this._stats.set(s);
          this._updatedAt.set(new Date());
        },
        error: (err) => this._error.set(extractErrorMessage(err, 'تعذّر تحميل الإحصائيات')),
      }),
      finalize(() => {
        this._loading.set(false);
        this.inFlight$ = null;
      }),
      shareReplay(1),
    );
    this.inFlight$.subscribe({ error: () => void 0 });
  }

  clear(): void {
    this._stats.set(null);
    this._updatedAt.set(null);
  }
}
