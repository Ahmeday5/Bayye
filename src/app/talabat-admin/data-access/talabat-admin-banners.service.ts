import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { toFormData } from './form-data';
import { toParams } from './http-params';
import { ApiResponse, BannerDto, BannerForm, MessageResponse } from './talabat.models';

/** بانرات الإعلانات اللي بتظهر كـ slider في الصفحة الرئيسية لأبلكيشن العميل */
@Injectable({ providedIn: 'root' })
export class TalabatAdminBannersService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/Dashboard/talabat/banners`;

  /** مرتبة بـ sortOrder ثم الأحدث */
  getBanners(isActive?: boolean | null): Observable<BannerDto[]> {
    return this.http
      .get<ApiResponse<BannerDto[]>>(this.url, { params: toParams({ isActive }) })
      .pipe(map((r) => r.data ?? []));
  }

  getBanner(id: number): Observable<BannerDto> {
    return this.http.get<ApiResponse<BannerDto>>(`${this.url}/${id}`).pipe(map((r) => r.data));
  }

  /** الصورة مطلوبة في الإنشاء */
  createBanner(form: BannerForm): Observable<ApiResponse<BannerDto>> {
    return this.http.post<ApiResponse<BannerDto>>(this.url, toFormData(form));
  }

  /** من غير صورة = الصورة الحالية بتفضل */
  updateBanner(id: number, form: BannerForm): Observable<ApiResponse<BannerDto>> {
    return this.http.put<ApiResponse<BannerDto>>(`${this.url}/${id}`, toFormData(form));
  }

  setActive(id: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.patch<MessageResponse>(`${this.url}/${id}/active`, null, { params: toParams({ isActive }) });
  }

  deleteBanner(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.url}/${id}`);
  }
}
