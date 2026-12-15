import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import { SearchInputComponent } from '../../../shared/ui/search-input/search-input.component';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage, isConflict } from '../../../shared/utils/http-error';
import { TalabatAdminFreelanceDriversService } from '../../data-access/talabat-admin-freelance-drivers.service';
import { TalabatAdminService } from '../../data-access/talabat-admin.service';
import { FreelanceDriverDto, OrderDto } from '../../data-access/talabat.models';
import { isFreelanceDriver } from '../../utils/freelance-driver';
import { initials } from '../../utils/talabat-format';
import { TalabatDatePipe } from '../../utils/talabat.pipes';
import { DriverBalanceComponent } from '../driver-balance.component';
import { StarRatingComponent } from '../star-rating.component';

const RESULTS_SIZE = 20;

type SearchState =
  | { status: 'loading'; items: FreelanceDriverDto[] }
  | { status: 'ready'; items: FreelanceDriverDto[]; total: number }
  | { status: 'error'; items: FreelanceDriverDto[]; message: string };

/**
 * تعيين دليفري حر لطلب: بحث في الدليفري المتوافق عليهم والمتاحين دلوقتي
 * (freelanceDrivers?status=Approved&isAvailable=true) ⇐ اختيار ⇐ تعيين.
 *
 * 400 (مثلًا المحل عنده مناديب خاصين / الدليفري مش Approved) ⇐ الرسالة بتتعرض في النافذة.
 * 409 (الطلب اتغيّر من شوية) ⇐ الرسالة + (conflict) عشان الأب يعيد تحميل الطلب.
 */
@Component({
  selector: 'app-assign-freelance-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, SearchInputComponent, StateViewComponent, DriverBalanceComponent, StarRatingComponent, TalabatDatePipe],
  templateUrl: './assign-freelance-dialog.component.html',
  styleUrls: ['../dialog.scss', './assign-freelance-dialog.component.scss'],
})
export class AssignFreelanceDialogComponent {
  private readonly driversApi = inject(TalabatAdminFreelanceDriversService);
  private readonly ordersApi = inject(TalabatAdminService);
  private readonly toast = inject(ToastService);

  readonly order = input.required<OrderDto>();
  readonly closed = output<void>();
  readonly assigned = output<FreelanceDriverDto>();
  readonly conflict = output<void>();

  readonly initials = initials;

  readonly query = signal('');
  readonly selectedId = signal<number | null>(null);
  readonly submitting = signal(false);
  readonly serverError = signal('');
  readonly state = signal<SearchState>({ status: 'loading', items: [] });

  private readonly search$ = new Subject<string>();

  /** الدليفري الحر الحالي (لو الطلب معاه واحد) — مش هيتعرض كاختيار */
  readonly currentDriverId = computed(() => {
    const d = this.order().driver;
    return d && isFreelanceDriver(d) ? d.id : null;
  });
  readonly isChange = computed(() => this.currentDriverId() !== null);
  readonly candidates = computed(() => this.state().items.filter((d) => d.id !== this.currentDriverId()));
  readonly errorMessage = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : '';
  });
  readonly selected = computed(() => this.candidates().find((d) => d.id === this.selectedId()) ?? null);

  constructor() {
    this.search$
      .pipe(
        startWith(''),
        tap(() => this.state.update((s) => ({ status: 'loading', items: s.items }))),
        switchMap((search) =>
          this.driversApi.list({ status: 'Approved', isAvailable: true, search, page: 1, pageSize: RESULTS_SIZE }).pipe(
            map((r): SearchState => ({ status: 'ready', items: r.items, total: r.totalItems })),
            catchError((err) =>
              of<SearchState>({ status: 'error', items: [], message: extractErrorMessage(err, 'تعذّر تحميل الدليفري') }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((s) => {
        this.state.set(s);
        // لو الاختيار القديم مش في النتايج الجديدة نلغيه
        if (!s.items.some((d) => d.id === this.selectedId())) this.selectedId.set(null);
      });
  }

  onSearch(text: string): void {
    this.query.set(text);
    this.search$.next(text.trim());
  }

  retry(): void {
    this.search$.next(this.query().trim());
  }

  select(driver: FreelanceDriverDto): void {
    this.selectedId.set(driver.id);
    this.serverError.set('');
  }

  submit(): void {
    const driver = this.selected();
    if (!driver || this.submitting()) return;
    this.submitting.set(true);
    this.serverError.set('');
    this.ordersApi.setOrderFreelanceDriver(this.order().id, driver.id).subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || `تم تعيين ${driver.fullName} للطلب #${this.order().id}`);
        this.assigned.emit(driver);
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر تعيين الدليفري'));
        if (isConflict(err)) this.conflict.emit();
        else this.retry(); // ممكن الدليفري بقى مش متاح — نحدّث القائمة
      },
    });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }
}
