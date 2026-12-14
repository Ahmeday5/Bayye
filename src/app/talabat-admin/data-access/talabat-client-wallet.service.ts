import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { toParams } from './http-params';
import { asPaged } from './paged';
import {
  ApiResponse,
  ClientWalletDto,
  TalabatClientSearchItemDto,
  WalletAdjustRequest,
  WalletAdjustResultDto,
} from './talabat.models';

/** أقصى قيمة لعملية شحن / خصم واحدة (نفس حد السيرفر) */
export const WALLET_ADJUST_LIMIT = 100_000;

/** أقصى عدد نتائج بيرجّعه البحث */
export const CLIENT_SEARCH_LIMIT = 20;

/**
 * محفظة عملاء طلبات — من Order Dashboard (api/Dashboard) جنب محفظة الـ Buyer القديم.
 * (الـ endpoints القديمة api/TalabatAdmin/clients/{id}/wallet اتشالت.)
 * إيميل الأدمن بيتسجّل في note أوتوماتيك من السيرفر، والعميل بيوصله إشعار.
 */
@Injectable({ providedIn: 'root' })
export class TalabatClientWalletService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/Dashboard/talabatClients`;

  /** اسم / موبايل / إيميل ⇐ أول 20 نتيجة */
  search(query: string): Observable<TalabatClientSearchItemDto[]> {
    return this.http
      .get<ApiResponse<TalabatClientSearchItemDto[]>>(`${this.url}/search`, { params: toParams({ query }) })
      .pipe(map((r) => r.data ?? []));
  }

  getWallet(clientId: number, page: number, pageSize: number): Observable<ClientWalletDto> {
    return this.http
      .get<ApiResponse<ClientWalletDto>>(`${this.url}/${clientId}/wallet`, { params: toParams({ page, pageSize }) })
      .pipe(map((r) => ({ ...r.data, transactions: asPaged(r.data?.transactions, page, pageSize) })));
  }

  /** amount موجب = شحن ، سالب = خصم (الرصيد مينفعش يبقى بالسالب ⇐ 400) */
  adjust(clientId: number, body: WalletAdjustRequest): Observable<ApiResponse<WalletAdjustResultDto>> {
    return this.http.post<ApiResponse<WalletAdjustResultDto>>(`${this.url}/${clientId}/wallet`, body);
  }
}
