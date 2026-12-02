import { Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { Observable, Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { extractErrorMessage } from './http-error';

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type ListStatus = 'loading' | 'ready' | 'error';

export interface PagedListOptions<F, T> {
  /** قراءة الفلاتر من الـ query params (مع التحقق من القيم) */
  parse: (query: ParamMap) => F;
  /** جلب الصفحة من الـ API */
  fetch: (filters: F, page: number) => Observable<Page<T>>;
  errorMessage: string;
}

export interface PagedList<F, T> {
  readonly filters: Signal<F>;
  readonly page: Signal<number>;
  readonly result: Signal<Page<T> | null>;
  readonly status: Signal<ListStatus>;
  readonly error: Signal<string>;
  /** أول تحميل (لسه مفيش بيانات) — نعرض skeleton */
  readonly initialLoading: Signal<boolean>;
  /** إعادة تحميل والبيانات القديمة ظاهرة — نعرض شريط تقدم */
  readonly refreshing: Signal<boolean>;
  readonly isEmpty: Signal<boolean>;
  readonly hasActiveFilters: Signal<boolean>;
  patch(changes: Partial<F>): void;
  goToPage(page: number): void;
  reset(): void;
  reload(): void;
}

/**
 * قائمة paginated متزامنة مع الـ URL:
 * - الفلاتر والصفحة في الـ query params (refresh / مشاركة اللينك / زر الرجوع تشتغل صح)
 * - switchMap بيلغي الطلبات القديمة لو الفلاتر اتغيرت بسرعة (مفيش race conditions)
 *
 * لازم تتنادي في injection context (field initializer في component).
 */
export function createPagedList<F extends object, T>(options: PagedListOptions<F, T>): PagedList<F, T> {
  const route = inject(ActivatedRoute);
  const router = inject(Router);

  const filters = signal<F>(options.parse(route.snapshot.queryParamMap));
  const page = signal(readPage(route.snapshot.queryParamMap));
  const result = signal<Page<T> | null>(null);
  const status = signal<ListStatus>('loading');
  const error = signal('');
  const reload$ = new Subject<void>();
  const defaults = options.parse(convertToEmptyParamMap());

  combineLatest([route.queryParamMap, reload$.pipe(startWith(undefined))])
    .pipe(
      switchMap(([query]) => {
        const f = options.parse(query);
        const p = readPage(query);
        filters.set(f);
        page.set(p);
        status.set('loading');
        return options.fetch(f, p).pipe(
          map((data) => ({ ok: true as const, data })),
          catchError((err) => of({ ok: false as const, err })),
        );
      }),
      takeUntilDestroyed(),
    )
    .subscribe((res) => {
      if (res.ok) {
        result.set(res.data);
        status.set('ready');
        // لو الصفحة الحالية بقت أكبر من عدد الصفحات (بعد حذف/تغيير) نرجع لآخر صفحة
        if (res.data.totalPages > 0 && page() > res.data.totalPages) goToPage(res.data.totalPages);
      } else {
        error.set(extractErrorMessage(res.err, options.errorMessage));
        status.set('error');
      }
    });

  function navigate(next: F, p: number): void {
    router.navigate([], {
      relativeTo: route,
      queryParams: { ...serialize(next), page: p > 1 ? p : null },
    });
  }

  function goToPage(p: number): void {
    navigate(filters(), p);
  }

  return {
    filters: filters.asReadonly(),
    page: page.asReadonly(),
    result: result.asReadonly(),
    status: status.asReadonly(),
    error: error.asReadonly(),
    initialLoading: computed(() => status() === 'loading' && !result()),
    refreshing: computed(() => status() === 'loading' && !!result()),
    isEmpty: computed(() => status() === 'ready' && !result()?.items.length),
    hasActiveFilters: computed(() => JSON.stringify(serialize(filters())) !== JSON.stringify(serialize(defaults))),
    patch: (changes) => navigate({ ...filters(), ...changes }, 1),
    goToPage,
    reset: () => navigate(defaults, 1),
    reload: () => reload$.next(),
  };
}

function readPage(query: ParamMap): number {
  const p = Number(query.get('page'));
  return Number.isInteger(p) && p > 0 ? p : 1;
}

function serialize(filters: object): Params {
  const params: Params = {};
  for (const [key, value] of Object.entries(filters)) {
    params[key] = value === null || value === undefined || value === '' ? null : String(value);
  }
  return params;
}

function convertToEmptyParamMap(): ParamMap {
  return {
    has: () => false,
    get: () => null,
    getAll: () => [],
    keys: [],
  };
}

// ---------- قراءة آمنة للـ query params ----------
export function readBool(query: ParamMap, key: string): boolean | null {
  const v = query.get(key);
  return v === 'true' ? true : v === 'false' ? false : null;
}

export function readEnum<T extends string>(query: ParamMap, key: string, allowed: readonly T[]): T | '' {
  const v = query.get(key) as T | null;
  return v && allowed.includes(v) ? v : '';
}

export function readPositiveInt(query: ParamMap, key: string): number | null {
  const v = Number(query.get(key));
  return Number.isInteger(v) && v > 0 ? v : null;
}

export function readIsoDate(query: ParamMap, key: string): string {
  const v = query.get(key) ?? '';
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
}
