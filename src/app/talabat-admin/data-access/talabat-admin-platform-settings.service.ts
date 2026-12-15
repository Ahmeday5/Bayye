import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { ApiResponse, PlatformSettingsDto, PlatformSettingsForm } from './talabat.models';

/**
 * إعدادات المنصة — api/TalabatAdmin/platform-settings.
 * حاليًا: تسعير توصيل الدليفري الحر وعمولة المنصة من التوصيل.
 * التوكن بيتضاف تلقائيًا من authInterceptor (Bearer JWT, Role=Admin).
 */
@Injectable({ providedIn: 'root' })
export class TalabatAdminPlatformSettingsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/TalabatAdmin/platform-settings`;

  /** الإعدادات الحالية — بتتنده أول ما الصفحة تفتح لملء الفورم */
  getSettings(): Observable<PlatformSettingsDto> {
    return this.http.get<ApiResponse<PlatformSettingsDto>>(this.url).pipe(map((r) => r.data));
  }

  /**
   * حفظ الإعدادات — لازم الأربع حقول، والتهريشولد ينفع null (null = مفيش توصيل مجاني).
   * بيرجّع نفس شكل الـ data بعد التحديث. 400 لو قيمة غلط (مع errors من السيرفر).
   */
  updateSettings(form: PlatformSettingsForm): Observable<ApiResponse<PlatformSettingsDto>> {
    return this.http.put<ApiResponse<PlatformSettingsDto>>(this.url, form);
  }
}
