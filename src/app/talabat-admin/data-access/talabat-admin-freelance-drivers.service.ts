import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { toParams } from './http-params';
import { asPaged } from './paged';
import {
  ApiResponse,
  FreelanceDriverDetailsDto,
  FreelanceDriverDto,
  FreelanceDriverFilters,
  FreelanceRatingDto,
  FreelanceWalletDto,
  MessageResponse,
  PagedResult,
  SettlementRequest,
  SettlementResultDto,
} from './talabat.models';

/** أقصى طول لسبب الرفض / الإيقاف (نفس حد السيرفر) */
export const FREELANCE_REASON_MAX = 500;

/**
 * الدليفري الحر: بيسجّل نفسه من الأبلكيشن بالمستندات، والأدمن بيراجعه ويوافق / يرفض / يوقف،
 * وبيتابع حسابه (الكاش اللي معاه ومستحقاته) ويسجّل التسويات.
 * كل رسائل الأخطاء (400/404/409) جاية من السيرفر بالعربي وجاهزة للعرض.
 */
@Injectable({ providedIn: 'root' })
export class TalabatAdminFreelanceDriversService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/TalabatAdmin/freelanceDrivers`;

  /** السيرفر بيرجّع اللي تحت المراجعة الأول افتراضيًا */
  list(filters: FreelanceDriverFilters): Observable<PagedResult<FreelanceDriverDto>> {
    return this.http
      .get<ApiResponse<PagedResult<FreelanceDriverDto>>>(this.url, { params: toParams(filters) })
      .pipe(map((r) => r.data));
  }

  /** data = { driver (+ documents), deliveredOrdersCount } — القائمة بس هي اللي عناصرها من غير wrapper */
  get(driverId: number): Observable<FreelanceDriverDetailsDto> {
    return this.http
      .get<ApiResponse<FreelanceDriverDetailsDto>>(`${this.url}/${driverId}`)
      .pipe(map((r) => r.data));
  }

  approve(driverId: number): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(`${this.url}/${driverId}/approve`, null);
  }

  /** السبب مطلوب — الدليفري بيشوفه في الأبلكيشن ويعدّل مستنداته فيرجع Pending تلقائيًا */
  reject(driverId: number, reason: string): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(`${this.url}/${driverId}/reject`, { reason });
  }

  /** الإيقاف ⇐ Suspended ، التفعيل ⇐ Approved. السبب اختياري ومش بيتبعت في إعادة التفعيل */
  setActive(driverId: number, isActive: boolean, reason?: string): Observable<MessageResponse> {
    const body = isActive ? { isActive } : { isActive, reason: reason || undefined };
    return this.http.put<MessageResponse>(`${this.url}/${driverId}/active`, body);
  }

  // ---------------- الحساب (المحفظة) ----------------

  getWallet(driverId: number, page: number, pageSize: number): Observable<FreelanceWalletDto> {
    return this.http
      .get<ApiResponse<FreelanceWalletDto>>(`${this.url}/${driverId}/wallet`, { params: toParams({ page, pageSize }) })
      .pipe(map((r) => ({ ...r.data, transactions: asPaged(r.data?.transactions, page, pageSize) })));
  }

  /** CashReceived / Payout / Adjustment — الرد فيه الرصيد الجديد. 409 = الرصيد اتغيّر من شوية */
  createSettlement(driverId: number, body: SettlementRequest): Observable<ApiResponse<SettlementResultDto>> {
    return this.http.post<ApiResponse<SettlementResultDto>>(`${this.url}/${driverId}/settlements`, body);
  }

  // ---------------- التقييمات ----------------

  getRatings(driverId: number, page: number, pageSize: number): Observable<PagedResult<FreelanceRatingDto>> {
    return this.http
      .get<ApiResponse<PagedResult<FreelanceRatingDto>>>(`${this.url}/${driverId}/ratings`, {
        params: toParams({ page, pageSize }),
      })
      .pipe(map((r) => asPaged(r.data, page, pageSize)));
  }
}
