import { PagedResult } from './talabat.models';

/**
 * بعض الـ endpoints ممكن ترجع array بدل { items, ... } —
 * بنوحّد الشكل عشان الصفحات تتعامل مع نوع واحد.
 */
export function asPaged<T>(data: PagedResult<T> | T[] | null | undefined, page = 1, pageSize = 20): PagedResult<T> {
  if (Array.isArray(data)) {
    return { items: data, page: 1, pageSize: data.length || pageSize, totalItems: data.length, totalPages: data.length ? 1 : 0 };
  }
  return data ?? { items: [], page, pageSize, totalItems: 0, totalPages: 0 };
}
