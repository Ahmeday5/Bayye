import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { Router, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { createPagedList, readBool, readPositiveInt } from '../../../shared/utils/paged-list';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { TalabatCategoriesStore } from '../../data-access/talabat-categories.store';
import { StoreDto } from '../../data-access/talabat.models';
import { CategoryChipComponent } from '../../ui/status-badges';
import { categoryColor } from '../../utils/talabat-labels';
import { TalabatDatePipe } from '../../utils/talabat.pipes';

interface StoreFilters {
  mainCategoryId: number | null;
  subCategoryId: number | null;
  isApproved: boolean | null;
  vendorId: number | null;
  search: string;
}

const PAGE_SIZE = 20;

@Component({
  selector: 'app-talabat-stores',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    PagerComponent,
    SearchInputComponent,
    StateViewComponent,
    TableSkeletonComponent,
    CategoryChipComponent,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-stores.component.html',
  styles: [
    `
      .desc { max-width: 280px; }
      .row-link { cursor: pointer; }
    `,
  ],
})
export class TalabatStoresComponent implements OnInit {
  private readonly api = inject(TalabatAdminService);
  private readonly overview = inject(TalabatOverviewStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly categories = inject(TalabatCategoriesStore);

  readonly pageSize = PAGE_SIZE;
  readonly busyId = signal<number | null>(null);

  readonly approvalOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: false, label: 'بانتظار الموافقة' },
    { value: true, label: 'موافق عليها' },
  ];

  readonly list = createPagedList<StoreFilters, StoreDto>({
    parse: (q) => ({
      mainCategoryId: readPositiveInt(q, 'mainCategoryId'),
      subCategoryId: readPositiveInt(q, 'subCategoryId'),
      isApproved: readBool(q, 'isApproved'),
      vendorId: readPositiveInt(q, 'vendorId'),
      search: q.get('search') ?? '',
    }),
    fetch: (f, page) => this.api.getStores({ ...f, page, pageSize: PAGE_SIZE }),
    errorMessage: 'تعذّر تحميل المحلات',
  });

  /** الأقسام الفرعية للقسم الرئيسي المختار في الفلتر */
  readonly subOptions = computed(() => this.categories.subCategoriesOf(this.list.filters().mainCategoryId));

  ngOnInit(): void {
    this.categories.ensureLoaded();
  }

  /** تغيير القسم الرئيسي بيمسح فلتر القسم الفرعي */
  onMainCategoryChange(event: Event): void {
    const v = Number((event.target as HTMLSelectElement).value);
    this.list.patch({ mainCategoryId: v > 0 ? v : null, subCategoryId: null });
  }

  onSubCategoryChange(event: Event): void {
    const v = Number((event.target as HTMLSelectElement).value);
    this.list.patch({ subCategoryId: v > 0 ? v : null });
  }

  colorOf(mainCategoryId: number): string {
    return categoryColor(this.categories.sorted().findIndex((m) => m.id === mainCategoryId));
  }

  open(store: StoreDto): void {
    this.router.navigate(['/admin/talabat/stores', store.id]);
  }

  async toggleApproval(store: StoreDto, event?: Event): Promise<void> {
    event?.stopPropagation();
    const approve = !store.isApproved;
    const details: string[] = [];
    if (approve && store.branchesCount === 0) details.push('المحل ليس له أي فرع — لن يظهر للعملاء حتى يضيف فرعًا.');

    const ok = await this.confirm.confirm(
      approve
        ? {
            title: `الموافقة على ${store.name}؟`,
            message: 'سيظهر المحل للعملاء داخل نطاق التوصيل الخاص بفروعه.',
            details,
            confirmText: 'موافقة',
            tone: 'success',
          }
        : {
            title: `إلغاء الموافقة على ${store.name}؟`,
            message: 'سيختفي المحل من التطبيق فورًا ولن يستقبل طلبات جديدة.',
            confirmText: 'إلغاء الموافقة',
            tone: 'danger',
          },
    );
    if (!ok) return;

    this.busyId.set(store.id);
    this.api.setStoreApproval(store.id, approve).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || (approve ? 'تمت الموافقة على المحل' : 'تم إلغاء الموافقة'));
        this.list.reload();
        this.overview.refresh();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة الموافقة'));
      },
    });
  }
}
