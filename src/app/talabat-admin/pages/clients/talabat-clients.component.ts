import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { PagerComponent } from '../../../shared/ui/pager/pager.component';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { createPagedList, readBool } from '../../../shared/utils/paged-list';
import { TalabatAdminClientsService } from '../../data-access/talabat-admin-clients.service';
import { AdminClientDto } from '../../data-access/talabat.models';
import { ClientWalletDialogComponent } from '../../ui/client-wallet-dialog/client-wallet-dialog.component';
import { initials } from '../../utils/talabat-format';
import { EgpPipe, IntPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

interface ClientListFilters {
  isActive: boolean | null;
  search: string;
}

const PAGE_SIZE = 20;

@Component({
  selector: 'app-talabat-clients',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PagerComponent,
    SearchInputComponent,
    StateViewComponent,
    TableSkeletonComponent,
    ClientWalletDialogComponent,
    EgpPipe,
    IntPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-clients.component.html',
})
export class TalabatClientsComponent {
  private readonly api = inject(TalabatAdminClientsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly initials = initials;
  readonly busyId = signal<number | null>(null);
  /** العميل اللي نافذة محفظته مفتوحة */
  readonly walletClient = signal<AdminClientDto | null>(null);

  readonly statusOptions: { value: boolean | null; label: string }[] = [
    { value: null, label: 'الكل' },
    { value: true, label: 'نشط' },
    { value: false, label: 'موقوف' },
  ];

  readonly list = createPagedList<ClientListFilters, AdminClientDto>({
    parse: (q) => ({ isActive: readBool(q, 'isActive'), search: q.get('search') ?? '' }),
    fetch: (f, page) => this.api.getClients({ ...f, page, pageSize: PAGE_SIZE }),
    errorMessage: 'تعذّر تحميل العملاء',
  });

  open(client: AdminClientDto): void {
    this.router.navigate(['/admin/talabat/clients', client.id]);
  }

  openWallet(client: AdminClientDto, event: Event): void {
    event.stopPropagation();
    this.walletClient.set(client);
  }

  async toggleActive(client: AdminClientDto, event: Event): Promise<void> {
    event.stopPropagation();
    const activate = !client.isActive;
    const ok = await this.confirm.confirm(
      activate
        ? {
            title: `إعادة تفعيل ${client.fullName}؟`,
            message: 'سيتمكن العميل من تسجيل الدخول والطلب مرة أخرى.',
            confirmText: 'تفعيل',
            tone: 'success',
          }
        : {
            title: `إيقاف ${client.fullName}؟`,
            message: 'لن يتمكن العميل من تسجيل الدخول أو إنشاء طلبات جديدة لحين إعادة التفعيل.',
            details: client.walletBalance > 0 ? [`رصيد المحفظة الحالي (${client.walletBalance.toFixed(2)} ج.م) سيبقى كما هو.`] : [],
            confirmText: 'إيقاف العميل',
            tone: 'danger',
          },
    );
    if (!ok) return;

    this.busyId.set(client.id);
    this.api.setActive(client.id, activate).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || (activate ? 'تم تفعيل العميل' : 'تم إيقاف العميل'));
        this.list.reload();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة العميل'));
      },
    });
  }
}
