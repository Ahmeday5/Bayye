import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { toFormData } from './form-data';
import { toParams } from './http-params';
import {
  ApiResponse,
  MainCategoryDto,
  MainCategoryForm,
  MessageResponse,
  StoreDto,
  SubCategoryDto,
  SubCategoryForm,
} from './talabat.models';

/**
 * أقسام طلبات (رئيسية وفرعية) — api/Dashboard/talabat.
 * PUT = استبدال كامل؛ الصورة لو مش متبعتة بتفضل الحالية.
 */
@Injectable({ providedIn: 'root' })
export class TalabatAdminCategoriesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/Dashboard/talabat`;

  // ---------------- Main categories ----------------

  /** كل الأقسام (المفعّلة والموقوفة) مع عدد المحلات وأقسامها الفرعية */
  getMainCategories(): Observable<MainCategoryDto[]> {
    return this.http
      .get<ApiResponse<MainCategoryDto[]>>(`${this.url}/mainCategories`)
      .pipe(map((r) => r.data ?? []));
  }

  getMainCategory(id: number): Observable<MainCategoryDto> {
    return this.http.get<ApiResponse<MainCategoryDto>>(`${this.url}/mainCategories/${id}`).pipe(map((r) => r.data));
  }

  createMainCategory(form: MainCategoryForm): Observable<ApiResponse<MainCategoryDto>> {
    return this.http.post<ApiResponse<MainCategoryDto>>(`${this.url}/mainCategories`, toFormData(form));
  }

  updateMainCategory(id: number, form: MainCategoryForm): Observable<ApiResponse<MainCategoryDto>> {
    return this.http.put<ApiResponse<MainCategoryDto>>(`${this.url}/mainCategories/${id}`, toFormData(form));
  }

  setMainCategoryActive(id: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.patch<MessageResponse>(`${this.url}/mainCategories/${id}/active`, null, {
      params: toParams({ isActive }),
    });
  }

  /** بيمسح أقسامه الفرعية كمان — 400 لو فيه محل أو طلب مستخدمه */
  deleteMainCategory(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.url}/mainCategories/${id}`);
  }

  // ---------------- Sub categories ----------------

  getSubCategories(mainCategoryId: number): Observable<SubCategoryDto[]> {
    return this.http
      .get<ApiResponse<SubCategoryDto[]>>(`${this.url}/mainCategories/${mainCategoryId}/subCategories`)
      .pipe(map((r) => r.data ?? []));
  }

  createSubCategory(mainCategoryId: number, form: SubCategoryForm): Observable<ApiResponse<SubCategoryDto>> {
    return this.http.post<ApiResponse<SubCategoryDto>>(
      `${this.url}/mainCategories/${mainCategoryId}/subCategories`,
      toFormData(form),
    );
  }

  updateSubCategory(id: number, form: SubCategoryForm): Observable<ApiResponse<SubCategoryDto>> {
    return this.http.put<ApiResponse<SubCategoryDto>>(`${this.url}/subCategories/${id}`, toFormData(form));
  }

  setSubCategoryActive(id: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.patch<MessageResponse>(`${this.url}/subCategories/${id}/active`, null, {
      params: toParams({ isActive }),
    });
  }

  /** المحلات المرتبطة بيه بتتفك تلقائيًا */
  deleteSubCategory(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.url}/subCategories/${id}`);
  }

  // ---------------- Store sub categories ----------------

  /** استبدال كامل — لازم تكون من القسم الرئيسي للمحل (الموقوفة مسموحة للأدمن) */
  setStoreSubCategories(storeId: number, subCategoryIds: number[]): Observable<ApiResponse<StoreDto>> {
    return this.http.put<ApiResponse<StoreDto>>(`${this.url}/stores/${storeId}/subCategories`, { subCategoryIds });
  }
}
