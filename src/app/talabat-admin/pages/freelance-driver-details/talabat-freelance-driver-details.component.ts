import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminFreelanceDriversService } from '../../data-access/talabat-admin-freelance-drivers.service';
import { FreelanceDriverDetailsDto } from '../../data-access/talabat.models';
import { DriverBalanceComponent } from '../../ui/driver-balance.component';
import { FreelanceDriverActionsComponent } from '../../ui/freelance-driver-actions/freelance-driver-actions.component';
import { FreelanceRatingsPanelComponent } from '../../ui/freelance-ratings-panel.component';
import { FreelanceWalletPanelComponent } from '../../ui/freelance-wallet-panel/freelance-wallet-panel.component';
import { ImageLightboxComponent, LightboxImage } from '../../ui/image-lightbox/image-lightbox.component';
import { StarRatingComponent } from '../../ui/star-rating.component';
import { FreelanceStatusBadgeComponent } from '../../ui/status-badges';
import { MapPoint, TalabatMapComponent } from '../../ui/talabat-map/talabat-map.component';
import { DriverDocument, FREELANCE_STATUS_META, freelanceDocuments } from '../../utils/freelance-driver';
import { formatDate, googleMapsUrl, hasValidLocation, initials } from '../../utils/talabat-format';
import { IntPipe, TalabatDatePipe } from '../../utils/talabat.pipes';

/** مراجعة الدليفري الحر: البيانات + معرض المستندات + إجراءات الحالة + الحساب والتسويات + التقييمات */
@Component({
  selector: 'app-talabat-freelance-driver-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    RouterLink,
    StateViewComponent,
    FreelanceStatusBadgeComponent,
    FreelanceDriverActionsComponent,
    FreelanceWalletPanelComponent,
    FreelanceRatingsPanelComponent,
    DriverBalanceComponent,
    StarRatingComponent,
    ImageLightboxComponent,
    TalabatMapComponent,
    IntPipe,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-freelance-driver-details.component.html',
  styleUrl: './talabat-freelance-driver-details.component.scss',
})
export class TalabatFreelanceDriverDetailsComponent implements OnInit {
  private readonly api = inject(TalabatAdminFreelanceDriversService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private driverId = 0;
  private loadSub?: Subscription;

  readonly details = signal<FreelanceDriverDetailsDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  /** index الصورة المفتوحة في الـ lightbox (من المستندات المرفوعة بس) */
  readonly lightboxIndex = signal<number | null>(null);

  readonly initials = initials;

  readonly driver = computed(() => this.details()?.driver ?? null);
  /** آخر رصيد معروف (بيتحدّث من لوحة الحساب بعد أي تسوية) */
  readonly liveBalance = signal<number | null>(null);
  readonly balance = computed(() => this.liveBalance() ?? this.driver()?.balance ?? 0);
  readonly statusMeta = computed(() => {
    const d = this.driver();
    return d ? FREELANCE_STATUS_META[d.status] : null;
  });

  readonly documents = computed<DriverDocument[]>(() => {
    const d = this.driver();
    return d ? freelanceDocuments(d) : [];
  });
  readonly uploaded = computed(() => this.documents().filter((doc) => !!doc.url));
  readonly lightboxImages = computed<LightboxImage[]>(() =>
    this.uploaded().map((doc) => ({ url: doc.url!, label: doc.label })),
  );
  readonly missingCount = computed(() => this.documents().length - this.uploaded().length);

  /** السبب بيتعرض بس لو الحالة مرفوض / موقوف */
  readonly reason = computed(() => {
    const d = this.driver();
    const meta = this.statusMeta();
    return d?.statusReason && meta?.reasonTitle ? { title: meta.reasonTitle, text: d.statusReason } : null;
  });

  readonly hasLocation = computed(() => {
    const d = this.driver();
    return !!d && hasValidLocation(d.latitude, d.longitude);
  });

  readonly mapPoints = computed<MapPoint[]>(() => {
    const d = this.driver();
    if (!d || !this.hasLocation()) return [];
    return [
      {
        id: 'driver',
        lat: d.latitude!,
        lng: d.longitude!,
        title: d.fullName,
        subtitle: d.locationUpdatedAt ? `آخر تحديث ${formatDate(d.locationUpdatedAt, 'relative')}` : undefined,
        variant: d.isAvailable ? 'success' : 'neutral',
        icon: 'fa-solid fa-motorcycle',
      },
    ];
  });

  readonly mapsUrl = computed(() => {
    const d = this.driver();
    return d && this.hasLocation() ? googleMapsUrl(d.latitude!, d.longitude!) : null;
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.driverId = Number(p.get('driverId'));
      this.details.set(null);
      this.liveBalance.set(null);
      this.lightboxIndex.set(null);
      this.load();
    });
  }

  load(): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.loadSub = this.api.get(this.driverId).subscribe({
      next: (d) => {
        this.details.set(d);
        this.loading.set(false);
      },
      error: (err) => {
        // بعد إجراء: لو التحديث فشل نسيب البيانات القديمة ونبلّغ بس
        if (this.details()) this.toast.error(extractErrorMessage(err, 'تعذّر تحديث البيانات'));
        else this.error.set(extractErrorMessage(err, 'تعذّر تحميل بيانات الدليفري'));
        this.loading.set(false);
      },
    });
  }

  openDocument(doc: DriverDocument): void {
    const index = this.uploaded().findIndex((d) => d.key === doc.key);
    if (index >= 0) this.lightboxIndex.set(index);
  }
}
