import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import { extractErrorMessage } from '../../shared/utils/http-error';
import { MainCategoryDto, SubCategoryDto } from './talabat.models';
import { TalabatAdminCategoriesService } from './talabat-admin-categories.service';

/** ترتيب الأقسام: sortOrder ثم الاسم العربي */
export function bySortThenName<T extends { sortOrder: number; nameAr: string }>(a: T, b: T): number {
  return a.sortOrder - b.sortOrder || a.nameAr.localeCompare(b.nameAr, 'ar');
}

/**
 * مصدر واحد للأقسام الرئيسية والفرعية في لوحة الأدمن —
 * بيستخدمه: صفحة الأقسام، فلاتر المحلات والطلبات، وتلوين الأقسام في الإحصائيات.
 * أي تعديل على الأقسام بينادي refresh().
 */
@Injectable({ providedIn: 'root' })
export class TalabatCategoriesStore {
  private readonly api = inject(TalabatAdminCategoriesService);

  private readonly _items = signal<MainCategoryDto[] | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal('');
  private inFlight$: Observable<MainCategoryDto[]> | null = null;

  /** null = لسه ما اتحملتش */
  readonly items = this._items.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /** مرتبة، والأقسام الفرعية جوه كل قسم مرتبة كمان */
  readonly sorted = computed<MainCategoryDto[]>(() =>
    [...(this._items() ?? [])]
      .sort(bySortThenName)
      .map((m) => ({ ...m, subCategories: [...(m.subCategories ?? [])].sort(bySortThenName) })),
  );

  ensureLoaded(): void {
    if (this._items() === null) this.refresh();
  }

  refresh(): void {
    if (this.inFlight$) return;
    this._loading.set(true);
    this._error.set('');
    this.inFlight$ = this.api.getMainCategories().pipe(
      tap({
        next: (items) => this._items.set(items),
        error: (err) => this._error.set(extractErrorMessage(err, 'تعذّر تحميل الأقسام')),
      }),
      finalize(() => {
        this._loading.set(false);
        this.inFlight$ = null;
      }),
      shareReplay(1),
    );
    this.inFlight$.subscribe({ error: () => void 0 });
  }

  byId(id: number | null | undefined): MainCategoryDto | undefined {
    return id ? this.sorted().find((m) => m.id === id) : undefined;
  }

  subCategoriesOf(mainCategoryId: number | null | undefined): SubCategoryDto[] {
    return this.byId(mainCategoryId)?.subCategories ?? [];
  }

  /** تحديث محلي سريع بعد تغيير حالة التفعيل (من غير إعادة تحميل) */
  patchMain(id: number, changes: Partial<MainCategoryDto>): void {
    this._items.update((list) => list?.map((m) => (m.id === id ? { ...m, ...changes } : m)) ?? list);
  }

  patchSub(id: number, changes: Partial<SubCategoryDto>): void {
    this._items.update(
      (list) =>
        list?.map((m) => ({
          ...m,
          subCategories: (m.subCategories ?? []).map((s) => (s.id === id ? { ...s, ...changes } : s)),
        })) ?? list,
    );
  }
}
