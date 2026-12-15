import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { Router, RouterLink } from '@angular/router';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { createPagedList, readBool, readEnum } from '../../../shared/utils/paged-list';
import { TalabatAdminFreelanceDriversService } from '../../data-access/talabat-admin-freelance-drivers.service';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';
import { FreelanceBalanceFilter, FreelanceDriverDto, FreelanceDriverStatus } from '../../data-access/talabat.models';
import { DriverBalanceComponent } from '../../ui/driver-balance.component';
import { FreelanceDriverActionsComponent } from '../../ui/freelance-driver-actions/freelance-driver-actions.component';
import { StarRatingComponent } from '../../ui/star-rating.component';
import { FreelanceStatusBadgeComponent } from '../../ui/status-badges';
import { FREELANCE_STATUSES, FREELANCE_STATUS_META } from '../../utils/freelance-driver';
import { BALANCE_FILTERS, BALANCE_FILTER_OPTIONS } from '../../utils/freelance-finance';
import { initials } from '../../utils/talabat-format';
import { TalabatDatePipe } from '../../utils/talabat.pipes';

interface FreelanceListFilters {
  status: FreelanceDriverStatus | '';
  isAvailable: boolean | null;
  search: string;
  /** owes = عليه فلوس للمنصة ، owed = المنصة عليها فلوس له */
  balance: FreelanceBalanceFilter | '';
}

const PAGE_SIZE = 20;

/** الدليفري الحر — المراجعة والموافقة من داشبورد الأدمن الرئيسي */
@Component({
  selector: 'app-talabat-freelance-drivers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    PagerComponent,
    SearchInputComponent,
    StateViewComponent,
    TableSkeletonComponent,
    FreelanceStatusBadgeComponent,
    FreelanceDriverActionsComponent,
    DriverBalanceComponent,
    StarRatingComponent,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-freelance-drivers.component.html',
  styleUrls: ['../../ui/status-bar.scss', './talabat-freelance-drivers.component.scss'],
})
export class TalabatFreelanceDriversComponent implements OnInit {
  private readonly api = inject(TalabatAdminFreelanceDriversService);
  private readonly router = inject(Router);
  readonly overview = inject(TalabatOverviewStore);

  readonly initials = initials;
  readonly statuses = FREELANCE_STATUSES;
  readonly statusMeta = FREELANCE_STATUS_META;

  readonly balanceOptions = BALANCE_FILTER_OPTIONS;

  readonly availableOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: true, label: 'متاح' },
    { value: false, label: 'مش متاح' },
  ];

  readonly list = createPagedList<FreelanceListFilters, FreelanceDriverDto>({
    parse: (q) => ({
      status: readEnum(q, 'status', FREELANCE_STATUSES),
      isAvailable: readBool(q, 'isAvailable'),
      search: q.get('search') ?? '',
      balance: readEnum(q, 'balance', BALANCE_FILTERS),
    }),
    fetch: (f, page) => this.api.list({ ...f, page, pageSize: PAGE_SIZE }),
    errorMessage: 'تعذّر تحميل الدليفري الحر',
  });

  ngOnInit(): void {
    this.overview.ensureLoaded(30_000, true);
  }

  setStatus(status: FreelanceDriverStatus | ''): void {
    this.list.patch({ status });
  }

  open(driver: FreelanceDriverDto): void {
    this.router.navigate(['/admin/talabat/freelance-drivers', driver.id]);
  }

  emptyTitle(): string {
    const { status, search, isAvailable, balance } = this.list.filters();
    if (search || isAvailable !== null || balance) return 'لا توجد نتائج مطابقة';
    if (status === 'Pending') return 'مفيش حد مستني المراجعة';
    if (status) return `مفيش دليفري ${this.statusMeta[status].label}`;
    return 'لسه مفيش دليفري حر';
  }
}
