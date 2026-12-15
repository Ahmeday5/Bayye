import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { concatMap, from, toArray } from 'rxjs';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminBannersService } from '../../data-access/talabat-admin-banners.service';
import { BannerDto } from '../../data-access/talabat.models';
import { ActiveSwitchComponent } from '../../ui/active-switch.component';
import { TalabatDatePipe } from '../../utils/talabat.pipes';
import { BannerDialogComponent } from './banner-dialog.component';

type VisibilityFilter = 'all' | 'visible' | 'hidden';

/** بانرات الإعلانات (slider الصفحة الرئيسية في أبلكيشن العميل) */
@Component({
  selector: 'app-talabat-banners',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, 
    CdkDropList,
    CdkDrag,
    CdkDragPlaceholder,
    StateViewComponent,
    ActiveSwitchComponent,
    BannerDialogComponent,
    TalabatDatePipe,
  ],
  templateUrl: './talabat-banners.component.html',
  styleUrl: './talabat-banners.component.scss',
})
export class TalabatBannersComponent implements OnInit {
  private readonly api = inject(TalabatAdminBannersService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly banners = signal<BannerDto[] | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly filter = signal<VisibilityFilter>('all');
  readonly busyId = signal<number | null>(null);
  readonly savingOrder = signal(false);
  /** undefined = مقفول، null = إضافة، BannerDto = تعديل */
  readonly editing = signal<BannerDto | null | undefined>(undefined);

  readonly filterOptions: { value: VisibilityFilter; label: string }[] = [
    { value: 'all', label: 'الكل' },
    { value: 'visible', label: 'الظاهرة' },
    { value: 'hidden', label: 'المخفية' },
  ];

  /** إعادة الترتيب بالسحب متاحة بس لما كل البانرات ظاهرة في القائمة */
  readonly canReorder = computed(() => this.filter() === 'all' && (this.banners()?.length ?? 0) > 1 && !this.savingOrder());

  readonly nextSortOrder = computed(() => {
    const list = this.banners() ?? [];
    return list.length ? Math.min(10000, Math.max(...list.map((b) => b.sortOrder)) + 1) : 0;
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const f = this.filter();
    this.api.getBanners(f === 'all' ? null : f === 'visible').subscribe({
      next: (list) => {
        this.banners.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل البانرات'));
        this.loading.set(false);
      },
    });
  }

  setFilter(f: VisibilityFilter): void {
    if (this.filter() === f) return;
    this.filter.set(f);
    this.load();
  }

  openCreate(): void {
    this.editing.set(null);
  }

  openEdit(b: BannerDto): void {
    this.editing.set(b);
  }

  onSaved(): void {
    this.editing.set(undefined);
    this.load();
  }

  toggleActive(b: BannerDto, isActive: boolean): void {
    this.busyId.set(b.id);
    this.api.setActive(b.id, isActive).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || (isActive ? 'البانر ظاهر في الأبلكيشن' : 'تم إخفاء البانر'));
        // لو فيه فلتر، البانر بيخرج من القائمة الحالية
        if (this.filter() !== 'all') this.banners.update((l) => l?.filter((x) => x.id !== b.id) ?? l);
        else this.banners.update((l) => l?.map((x) => (x.id === b.id ? { ...x, isActive } : x)) ?? l);
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة البانر'));
      },
    });
  }

  async remove(b: BannerDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: `حذف البانر "${b.title}"؟`,
      message: 'البانر وصورته هيتمسحوا نهائيًا. لو عايز توقفه مؤقتًا استخدم الإخفاء بدل الحذف.',
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;

    this.busyId.set(b.id);
    this.api.deleteBanner(b.id).subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.toast.success(r?.message || 'تم حذف البانر');
        this.banners.update((l) => l?.filter((x) => x.id !== b.id) ?? l);
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر حذف البانر'));
      },
    });
  }

  /**
   * بعد السحب: الترتيب الجديد بيتحفظ بـ PUT لكل بانر اتغير ترتيبه
   * (sortOrder = 0، 1، 2 ... بنفس ترتيب العرض، ومن غير إرسال الصورة عشان تفضل زي ما هي).
   */
  onDrop(event: CdkDragDrop<BannerDto[]>): void {
    const current = this.banners();
    if (!current || event.previousIndex === event.currentIndex) return;

    const previous = current;
    const reordered = [...current];
    moveItemInArray(reordered, event.previousIndex, event.currentIndex);
    const withOrder = reordered.map((b, i) => ({ ...b, sortOrder: i }));
    const changed = withOrder.filter((b) => previous.find((p) => p.id === b.id)?.sortOrder !== b.sortOrder);
    this.banners.set(withOrder);
    if (!changed.length) return;

    this.savingOrder.set(true);
    from(changed)
      .pipe(
        concatMap((b) =>
          this.api.updateBanner(b.id, { title: b.title, sortOrder: b.sortOrder, isActive: b.isActive }),
        ),
        toArray(),
      )
      .subscribe({
        next: () => {
          this.savingOrder.set(false);
          this.toast.success('تم حفظ الترتيب الجديد');
        },
        error: (err) => {
          this.savingOrder.set(false);
          this.toast.error(extractErrorMessage(err, 'تعذّر حفظ الترتيب'));
          this.load();
        },
      });
  }
}
