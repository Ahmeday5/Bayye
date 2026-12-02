import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { createPagedList, readBool } from '../../../shared/utils/paged-list';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { VendorDto } from '../../data-access/talabat.models';
import { initials } from '../../utils/talabat-format';
import { TalabatDatePipe } from '../../utils/talabat.pipes';

interface VendorFilters {
  isActive: boolean | null;
  search: string;
}

const PAGE_SIZE = 20;

@Component({
  selector: 'app-talabat-vendors',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PagerComponent,
    SearchInputComponent,
    StateViewComponent,
    TableSkeletonComponent,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-vendors.component.html',
})
export class TalabatVendorsComponent {
  private readonly api = inject(TalabatAdminService);
  private readonly overview = inject(TalabatOverviewStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly pageSize = PAGE_SIZE;
  readonly initials = initials;
  readonly busyId = signal<number | null>(null);

  readonly statusOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: false, label: 'بانتظار التفعيل' },
    { value: true, label: 'مفعّل' },
  ];

  readonly list = createPagedList<VendorFilters, VendorDto>({
    parse: (q) => ({ isActive: readBool(q, 'isActive'), search: q.get('search') ?? '' }),
    fetch: (f, page) => this.api.getVendors({ ...f, page, pageSize: PAGE_SIZE }),
    errorMessage: 'تعذّر تحميل أصحاب المحلات',
  });

  async toggleActive(vendor: VendorDto): Promise<void> {
    const activate = !vendor.isActive;
    const ok = await this.confirm.confirm(
      activate
        ? {
            title: `تفعيل حساب ${vendor.fullName}؟`,
            message: 'سيتمكن صاحب المحل من تسجيل الدخول وإضافة محلاته ومنتجاته.',
            confirmText: 'تفعيل الحساب',
            tone: 'success',
          }
        : {
            title: `إيقاف حساب ${vendor.fullName}؟`,
            message: 'لن يتمكن من تسجيل الدخول لحين إعادة التفعيل.',
            confirmText: 'إيقاف الحساب',
            tone: 'danger',
          },
    );
    if (!ok) return;

    this.busyId.set(vendor.id);
    this.api.setVendorActive(vendor.id, activate).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || (activate ? 'تم تفعيل الحساب' : 'تم إيقاف الحساب'));
        this.list.reload();
        this.overview.refresh();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة الحساب'));
      },
    });
  }
}
