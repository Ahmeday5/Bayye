import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { toParams } from './http-params';
import {
  AdminClientDto,
  ApiResponse,
  ClientDetailsDto,
  ClientFilters,
  MessageResponse,
  PagedResult,
} from './talabat.models';

/**
 * عملاء طلبات (TalabatClient): القائمة، التفاصيل، الإيقاف.
 * المحفظة اتنقلت لـ Order Dashboard ⇐ TalabatClientWalletService.
 */
@Injectable({ providedIn: 'root' })
export class TalabatAdminClientsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/TalabatAdmin/clients`;

  getClients(filters: ClientFilters): Observable<PagedResult<AdminClientDto>> {
    return this.http
      .get<ApiResponse<PagedResult<AdminClientDto>>>(this.url, { params: toParams(filters) })
      .pipe(map((r) => r.data));
  }

  getClient(clientId: number): Observable<ClientDetailsDto> {
    return this.http.get<ApiResponse<ClientDetailsDto>>(`${this.url}/${clientId}`).pipe(map((r) => r.data));
  }

  /** العميل الموقوف لا يستطيع تسجيل الدخول أو الطلب */
  setActive(clientId: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(`${this.url}/${clientId}/active`, null, { params: toParams({ isActive }) });
  }
}
