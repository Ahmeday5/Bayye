import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { BranchDto, StoreDetailsDto, StoreDto } from '../../data-access/talabat.models';
import { CategoryChipComponent } from '../../ui/status-badges';
import { StoreSubCategoriesDialogComponent } from '../../ui/store-subcategories-dialog/store-subcategories-dialog.component';
import { MapPoint, TalabatMapComponent } from '../../ui/talabat-map/talabat-map.component';
import {
  deliveryFee,
  formatClock,
  formatMoney,
  googleMapsUrl,
  hasValidLocation,
} from '../../utils/talabat-format';
import { EgpPipe, TalabatDatePipe } from '../../utils/talabat.pipes';
import { Tone } from '../../utils/talabat-labels';

interface FeeExample {
  km: number;
  label: string;
  outOfRange: boolean;
}

interface BranchVm {
  branch: BranchDto;
  number: number;
  hours: string;
  status: { label: string; tone: Tone };
  fees: FeeExample[];
  mapsUrl: string | null;
}

interface CheckItem {
  label: string;
  hint?: string;
  state: 'pass' | 'warn' | 'fail';
}

const FEE_SAMPLE_KM = [1, 3, 5];

@Component({
  selector: 'app-talabat-store-review',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    StateViewComponent,
    CategoryChipComponent,
    StoreSubCategoriesDialogComponent,
    TalabatMapComponent,
    EgpPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-store-review.component.html',
  styleUrl: './talabat-store-review.component.scss',
})
export class TalabatStoreReviewComponent implements OnInit {
  private readonly api = inject(TalabatAdminService);
  private readonly overview = inject(TalabatOverviewStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private storeId = 0;

  readonly details = signal<StoreDetailsDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly selectedBranchId = signal<number | null>(null);
  readonly editingSubs = signal(false);

  readonly store = computed(() => this.details()?.store ?? null);
  readonly branches = computed(() => this.details()?.branches ?? []);

  readonly branchVms = computed<BranchVm[]>(() =>
    this.branches().map((b, i) => ({
      branch: b,
      number: i + 1,
      hours: !b.openingTime && !b.closingTime ? 'مفتوح 24 ساعة' : `${formatClock(b.openingTime)} – ${formatClock(b.closingTime)}`,
      status: !b.isActive
        ? { label: 'غير مفعّل', tone: 'neutral' }
        : b.isOpen
          ? { label: 'مفتوح', tone: 'success' }
          : { label: 'مغلق مؤقتًا', tone: 'warning' },
      fees: FEE_SAMPLE_KM.map((km) => ({
        km,
        outOfRange: km > b.deliveryRadiusKm,
        label: km > b.deliveryRadiusKm ? 'خارج النطاق' : formatMoney(deliveryFee(b.baseDeliveryFee, b.deliveryFeePerKm, km)),
      })),
      mapsUrl: hasValidLocation(b.latitude, b.longitude) ? googleMapsUrl(b.latitude, b.longitude) : null,
    })),
  );

  readonly mapPoints = computed<MapPoint[]>(() =>
    this.branchVms().map((vm) => ({
      id: vm.branch.id,
      lat: vm.branch.latitude,
      lng: vm.branch.longitude,
      marker: String(vm.number),
      title: vm.branch.name,
      subtitle: `نطاق ${vm.branch.deliveryRadiusKm} كم`,
      radiusKm: vm.branch.deliveryRadiusKm,
    })),
  );

  /** قائمة مراجعة تساعد الأدمن ياخد قرار الموافقة */
  readonly checklist = computed<CheckItem[]>(() => {
    const s = this.store();
    if (!s) return [];
    const branches = this.branches();
    const withLocation = branches.filter((b) => hasValidLocation(b.latitude, b.longitude)).length;
    const operating = branches.filter((b) => b.isActive && b.isOpen).length;
    return [
      { label: 'شعار المحل', state: s.logoUrl ? 'pass' : 'warn', hint: s.logoUrl ? undefined : 'يفضّل وجود شعار واضح' },
      { label: 'صورة الغلاف', state: s.coverUrl ? 'pass' : 'warn' },
      { label: 'وصف المحل', state: s.description?.trim() ? 'pass' : 'warn' },
      {
        label: 'فرع واحد على الأقل',
        state: branches.length ? 'pass' : 'fail',
        hint: branches.length ? `${branches.length} فرع` : 'لن يظهر للعملاء بدون فرع',
      },
      {
        label: 'مواقع الفروع صحيحة',
        state: !branches.length ? 'fail' : withLocation === branches.length ? 'pass' : 'fail',
        hint: branches.length ? `${withLocation} من ${branches.length}` : undefined,
      },
      { label: 'فرع مفتوح ومفعّل', state: operating ? 'pass' : 'warn', hint: operating ? `${operating} فرع` : undefined },
    ];
  });

  readonly checklistScore = computed(() => {
    const items = this.checklist();
    return { passed: items.filter((i) => i.state === 'pass').length, total: items.length };
  });

  readonly hasBlockers = computed(() => this.checklist().some((i) => i.state === 'fail'));

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.storeId = Number(p.get('storeId'));
      this.details.set(null);
      this.selectedBranchId.set(null);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getStore(this.storeId).subscribe({
      next: (d) => {
        this.details.set({ ...d, branches: d.branches ?? [] });
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل بيانات المحل'));
        this.loading.set(false);
      },
    });
  }

  /** بعد حفظ الأقسام الفرعية: السيرفر بيرجع StoreDto المحدث */
  onSubCategoriesSaved(store: StoreDto): void {
    this.editingSubs.set(false);
    this.details.update((d) => (d ? { ...d, store: { ...d.store, ...store } } : d));
  }

  selectBranch(id: number | string): void {
    const numericId = Number(id);
    this.selectedBranchId.set(this.selectedBranchId() === numericId ? null : numericId);
    document.getElementById(`branch-${numericId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async toggleApproval(): Promise<void> {
    const s = this.store();
    if (!s) return;
    const approve = !s.isApproved;
    const blockers = this.checklist()
      .filter((i) => i.state === 'fail')
      .map((i) => `${i.label}${i.hint ? ` — ${i.hint}` : ''}`);

    const ok = await this.confirm.confirm(
      approve
        ? {
            title: `الموافقة على ${s.name}؟`,
            message: blockers.length
              ? 'توجد ملاحظات في قائمة المراجعة. يمكنك الموافقة الآن، لكن المحل قد لا يظهر للعملاء:'
              : 'سيظهر المحل للعملاء داخل نطاق التوصيل الخاص بفروعه.',
            details: blockers,
            confirmText: 'موافقة',
            tone: 'success',
          }
        : {
            title: `إلغاء الموافقة على ${s.name}؟`,
            message: 'سيختفي المحل من التطبيق فورًا ولن يستقبل طلبات جديدة.',
            confirmText: 'إلغاء الموافقة',
            tone: 'danger',
          },
    );
    if (!ok) return;

    this.busy.set(true);
    this.api.setStoreApproval(s.id, approve).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(r?.message || (approve ? 'تمت الموافقة على المحل' : 'تم إلغاء الموافقة'));
        // تحديث محلي فوري بدل إعادة تحميل الصفحة كلها
        this.details.update((d) => (d ? { ...d, store: { ...d.store, isApproved: approve } } : d));
        this.overview.refresh();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة الموافقة'));
      },
    });
  }
}
