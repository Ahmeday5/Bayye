import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import { RouterLink } from '@angular/router';
import { ConfirmService } from '../../../shared/ui/confirm-dialog/confirm.service';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { TableSkeletonComponent } from '../../../shared/ui/table-skeleton/table-skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminCategoriesService } from '../../data-access/talabat-admin-categories.service';
import { TalabatCategoriesStore } from '../../data-access/talabat-categories.store';
import { MainCategoryDto, SubCategoryDto } from '../../data-access/talabat.models';
import { ActiveSwitchComponent } from '../../ui/active-switch.component';
import { CATEGORY_FLAGS, categoryColor } from '../../utils/talabat-labels';
import { IntPipe } from '../../utils/talabat.pipes';
import { CategoryDialogComponent, CategoryDialogTarget } from './category-dialog.component';

type StatusFilter = 'all' | 'active' | 'inactive';

/** صفحة الأقسام الرئيسية والفرعية لطلبات */
@Component({
  selector: 'app-talabat-categories',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LazyImgDirective, RouterLink, StateViewComponent, TableSkeletonComponent, ActiveSwitchComponent, CategoryDialogComponent, IntPipe],
  templateUrl: './talabat-categories.component.html',
  styleUrl: './talabat-categories.component.scss',
})
export class TalabatCategoriesComponent implements OnInit {
  private readonly api = inject(TalabatAdminCategoriesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  readonly store = inject(TalabatCategoriesStore);

  readonly flags = CATEGORY_FLAGS;
  readonly search = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly expanded = signal<ReadonlySet<number>>(new Set());
  /** مفتاح العنصر اللي عليه طلب جاري: main-3 / sub-7 */
  readonly busyKey = signal<string | null>(null);
  readonly dialog = signal<CategoryDialogTarget | null>(null);

  readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'الكل' },
    { value: 'active', label: 'المفعّلة' },
    { value: 'inactive', label: 'الموقوفة' },
  ];

  /** فلترة الأقسام الرئيسية؛ البحث بيشمل أسماء الأقسام الفرعية كمان */
  readonly rows = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.status();
    return this.store
      .sorted()
      .map((m, index) => ({ m, color: categoryColor(index) }))
      .filter(({ m }) => (st === 'all' ? true : st === 'active' ? m.isActive : !m.isActive))
      .filter(({ m }) => {
        if (!q) return true;
        const match = (s: { nameAr: string; nameEn: string }) =>
          s.nameAr.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q);
        return match(m) || m.subCategories.some(match);
      });
  });

  readonly summary = computed(() => {
    const all = this.store.sorted();
    return {
      main: all.length,
      inactive: all.filter((m) => !m.isActive).length,
      subs: all.reduce((n, m) => n + m.subCategories.length, 0),
    };
  });

  readonly hasFilters = computed(() => !!this.search().trim() || this.status() !== 'all');

  ngOnInit(): void {
    this.store.refresh();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  clearFilters(): void {
    this.search.set('');
    this.status.set('all');
  }

  isExpanded(id: number): boolean {
    return this.expanded().has(id) || (!!this.search().trim() && this.hasSubMatch(id));
  }

  toggleExpand(id: number): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  isSubMatch(sub: SubCategoryDto): boolean {
    const q = this.search().trim().toLowerCase();
    return !!q && (sub.nameAr.toLowerCase().includes(q) || sub.nameEn.toLowerCase().includes(q));
  }

  private hasSubMatch(mainId: number): boolean {
    return this.store.byId(mainId)?.subCategories.some((s) => this.isSubMatch(s)) ?? false;
  }

  activeFlags(m: MainCategoryDto) {
    return this.flags.filter((f) => m[f.key]);
  }

  // ---------------- Dialogs ----------------

  addMain(): void {
    const all = this.store.sorted();
    this.dialog.set({ kind: 'main', item: null, nextSortOrder: nextOrder(all) });
  }

  editMain(m: MainCategoryDto): void {
    this.dialog.set({ kind: 'main', item: m, nextSortOrder: m.sortOrder });
  }

  addSub(m: MainCategoryDto): void {
    this.dialog.set({ kind: 'sub', parent: m, item: null, nextSortOrder: nextOrder(m.subCategories) });
    const next = new Set(this.expanded());
    next.add(m.id);
    this.expanded.set(next);
  }

  editSub(m: MainCategoryDto, s: SubCategoryDto): void {
    this.dialog.set({ kind: 'sub', parent: m, item: s, nextSortOrder: s.sortOrder });
  }

  onSaved(): void {
    this.dialog.set(null);
    this.store.refresh();
  }

  // ---------------- Active toggles ----------------

  async toggleMain(m: MainCategoryDto, isActive: boolean): Promise<void> {
    if (!isActive) {
      const ok = await this.confirm.confirm({
        title: `إيقاف قسم ${m.nameAr}؟`,
        message: 'القسم الموقوف:',
        details: [
          'أصحاب المحلات مش هيقدروا ينشئوا محلات جديدة فيه.',
          `محلاته (${m.storesCount ?? 0}) هتختفي من التطبيق عند العملاء.`,
          'تقدر تفعّله تاني في أي وقت.',
        ],
        confirmText: 'إيقاف القسم',
        tone: 'danger',
      });
      if (!ok) return;
    }
    this.setMainActive(m, isActive);
  }

  private setMainActive(m: MainCategoryDto, isActive: boolean): void {
    this.busyKey.set(`main-${m.id}`);
    this.api.setMainCategoryActive(m.id, isActive).subscribe({
      next: (r) => {
        this.busyKey.set(null);
        this.store.patchMain(m.id, { isActive });
        this.toast.success(r?.message || (isActive ? 'تم تفعيل القسم' : 'تم إيقاف القسم'));
      },
      error: (err) => {
        this.busyKey.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة القسم'));
      },
    });
  }

  toggleSub(s: SubCategoryDto, isActive: boolean): void {
    this.busyKey.set(`sub-${s.id}`);
    this.api.setSubCategoryActive(s.id, isActive).subscribe({
      next: (r) => {
        this.busyKey.set(null);
        this.store.patchSub(s.id, { isActive });
        this.toast.success(r?.message || (isActive ? 'تم تفعيل القسم الفرعي' : 'تم إيقاف القسم الفرعي'));
      },
      error: (err) => {
        this.busyKey.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر تحديث حالة القسم الفرعي'));
      },
    });
  }

  // ---------------- Delete ----------------

  async deleteMain(m: MainCategoryDto): Promise<void> {
    const details: string[] = [];
    if (m.subCategories.length) details.push(`هيتمسح معاه ${m.subCategories.length} قسم فرعي.`);
    if (m.storesCount) details.push(`القسم عليه ${m.storesCount} محل — غالبًا الحذف هيترفض، والأفضل إيقافه.`);
    const ok = await this.confirm.confirm({
      title: `حذف قسم ${m.nameAr}؟`,
      message: 'الحذف نهائي ولا يمكن التراجع عنه.',
      details,
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;

    this.busyKey.set(`main-${m.id}`);
    this.api.deleteMainCategory(m.id).subscribe({
      next: (r) => {
        this.busyKey.set(null);
        this.toast.success(r?.message || 'تم حذف القسم');
        this.store.refresh();
      },
      error: async (err) => {
        this.busyKey.set(null);
        const message = extractErrorMessage(err, 'تعذّر حذف القسم');
        // 400 = القسم مستخدم في محلات أو طلبات → نعرض رسالة السيرفر ونقترح الإيقاف بدل الحذف
        if (err instanceof HttpErrorResponse && err.status === 400 && m.isActive) {
          const stop = await this.confirm.confirm({
            title: 'لا يمكن حذف القسم',
            message,
            details: ['تقدر توقفه بدل الحذف: هيختفي من التطبيق ومحلاته كمان، ويفضل محفوظ في الطلبات القديمة.'],
            confirmText: 'إيقاف القسم',
            cancelText: 'إغلاق',
            tone: 'danger',
          });
          if (stop) this.setMainActive(m, false);
          return;
        }
        this.toast.error(message);
      },
    });
  }

  async deleteSub(s: SubCategoryDto): Promise<void> {
    const count = s.storesCount ?? 0;
    const ok = await this.confirm.confirm({
      title: `حذف القسم الفرعي ${s.nameAr}؟`,
      message: count
        ? `مرتبط بـ ${count} محل — المحلات دي هتتفك من القسم تلقائيًا.`
        : 'مفيش محلات مرتبطة بالقسم ده.',
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;

    this.busyKey.set(`sub-${s.id}`);
    this.api.deleteSubCategory(s.id).subscribe({
      next: (r) => {
        this.busyKey.set(null);
        this.toast.success(r?.message || 'تم حذف القسم الفرعي');
        this.store.refresh();
      },
      error: (err) => {
        this.busyKey.set(null);
        this.toast.error(extractErrorMessage(err, 'تعذّر حذف القسم الفرعي'));
      },
    });
  }
}

function nextOrder(list: { sortOrder: number }[]): number {
  return list.length ? Math.min(10000, Math.max(...list.map((x) => x.sortOrder)) + 1) : 0;
}
