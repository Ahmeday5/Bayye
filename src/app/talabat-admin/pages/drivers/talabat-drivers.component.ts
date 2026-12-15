import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { createPagedList, readBool, readPositiveInt } from '../../../shared/utils/paged-list';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { DriverDto, VendorDto } from '../../data-access/talabat.models';
import { ActiveSwitchComponent } from '../../ui/active-switch.component';
import { initials } from '../../utils/talabat-format';
import { TalabatDatePipe } from '../../utils/talabat.pipes';

interface DriverListFilters {
  vendorId: number | null;
  isActive: boolean | null;
  isAvailable: boolean | null;
  search: string;
}

const PAGE_SIZE = 20;

/** المناديب — مراقبة فقط للأدمن (الإضافة والتعديل من داشبورد صاحب المحل) */
@Component({
  selector: 'app-talabat-drivers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    PagerComponent,
    SearchInputComponent,
    StateViewComponent,
    TableSkeletonComponent,
    ActiveSwitchComponent,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-drivers.component.html',
})
export class TalabatDriversComponent implements OnInit {
  private readonly api = inject(TalabatAdminService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly pageSize = PAGE_SIZE;
  readonly initials = initials;
  readonly busyId = signal<number | null>(null);
  readonly vendors = signal<VendorDto[]>([]);

  readonly activeOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: true, label: 'مفعّل' },
    { value: false, label: 'موقوف' },
  ];

  readonly availableOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: true, label: 'متاح' },
    { value: false, label: 'غير متاح' },
  ];

  readonly list = createPagedList<DriverListFilters, DriverDto>({
    parse: (q) => ({
      vendorId: readPositiveInt(q, 'vendorId'),
      isActive: readBool(q, 'isActive'),
      isAvailable: readBool(q, 'isAvailable'),
      search: q.get('search') ?? '',
    }),
    fetch: (f, page) => this.api.getDrivers({ ...f, page, pageSize: PAGE_SIZE }),
    errorMessage: 'تعذّر تحميل المناديب',
  });

  ngOnInit(): void {
    // قائمة أصحاب المحلات لفلتر "صاحب المحل"
    this.api.getVendors({ page: 1, pageSize: 500 }).subscribe({
      next: (r) => this.vendors.set([...r.items].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'))),
      error: () => this.vendors.set([]),
    });
  }

  onVendorChange(event: Event): void {
    const v = Number((event.target as HTMLSelectElement).value);
    this.list.patch({ vendorId: v > 0 ? v : null });
  }

  async toggleActive(driver: DriverDto, activate: boolean): Promise<void> {
    if (!activate) {
      const ok = await this.confirm.confirm({
        title: `إيقاف المندوب ${driver.fullName}؟`,
        message: 'لن يتمكن من تسجيل الدخول أو استخدام أبلكيشن المناديب لحين إعادة التفعيل.',
        confirmText: 'إيقاف المندوب',
        tone: 'danger',
      });
      if (!ok) return;
    }

    this.busyId.set(driver.id);
    this.api.setDriverActive(driver.id, activate).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || (activate ? 'تم تفعيل المندوب' : 'تم إيقاف المندوب'));
        this.list.reload();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة المندوب'));
      },
    });
  }
}
