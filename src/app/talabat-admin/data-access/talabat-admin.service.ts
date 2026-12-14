import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../services/api-config';
import { SILENT_HTTP_ERRORS } from '../../services/auth.interceptor';
import { toParams } from './http-params';
import {
  ApiResponse,
  AssignFreelanceDriverRequest,
  CancelOrderRequest,
  DriverDto,
  DriverFilters,
  MessageResponse,
  OrderDto,
  OrderFilters,
  PagedResult,
  StoreDetailsDto,
  StoreDto,
  StoreFilters,
  TalabatAdminStatsDto,
  VendorDto,
  VendorFilters,
} from './talabat.models';

/**
 * خدمة صفحات إدارة "طلبات" — كل الـ endpoints تحتاج توكن الأدمن،
 * والتوكن بيتضاف تلقائيًا من authInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class TalabatAdminService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/api/TalabatAdmin`;

  /** silent: للطلبات اللي بتحصل في الخلفية (بدون toast عند 403) */
  getStats(options: { silent?: boolean } = {}): Observable<TalabatAdminStatsDto> {
    return this.http
      .get<ApiResponse<TalabatAdminStatsDto>>(`${this.url}/stats`, {
        context: new HttpContext().set(SILENT_HTTP_ERRORS, !!options.silent),
      })
      .pipe(map((r) => r.data));
  }

  // ---------------- Vendors ----------------
  getVendors(filters: VendorFilters): Observable<PagedResult<VendorDto>> {
    return this.http
      .get<ApiResponse<PagedResult<VendorDto>>>(`${this.url}/vendors`, {
        params: toParams(filters),
      })
      .pipe(map((r) => r.data));
  }

  setVendorActive(vendorId: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(
      `${this.url}/vendors/${vendorId}/active`,
      null,
      { params: toParams({ isActive }) },
    );
  }

  // ---------------- Stores ----------------
  getStores(filters: StoreFilters): Observable<PagedResult<StoreDto>> {
    return this.http
      .get<ApiResponse<PagedResult<StoreDto>>>(`${this.url}/stores`, {
        params: toParams(filters),
      })
      .pipe(map((r) => r.data));
  }

  getStore(storeId: number): Observable<StoreDetailsDto> {
    return this.http
      .get<ApiResponse<StoreDetailsDto>>(`${this.url}/stores/${storeId}`)
      .pipe(map((r) => r.data));
  }

  setStoreApproval(storeId: number, isApproved: boolean): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(
      `${this.url}/stores/${storeId}/approval`,
      null,
      { params: toParams({ isApproved }) },
    );
  }

  // ---------------- Drivers (مراقبة فقط) ----------------
  getDrivers(filters: DriverFilters): Observable<PagedResult<DriverDto>> {
    return this.http
      .get<ApiResponse<PagedResult<DriverDto>>>(`${this.url}/drivers`, {
        params: toParams(filters),
      })
      .pipe(map((r) => r.data));
  }

  /** 400 لو المندوب معاه طلبات شغالة — الرسالة بتيجي من السيرفر */
  setDriverActive(driverId: number, isActive: boolean): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(
      `${this.url}/drivers/${driverId}/active`,
      null,
      { params: toParams({ isActive }) },
    );
  }

  // ---------------- Orders ----------------
  getOrders(filters: OrderFilters): Observable<PagedResult<OrderDto>> {
    return this.http
      .get<ApiResponse<PagedResult<OrderDto>>>(`${this.url}/orders`, {
        params: toParams(filters),
      })
      .pipe(map((r) => r.data));
  }

  getOrder(orderId: number): Observable<OrderDto> {
    return this.http
      .get<ApiResponse<OrderDto>>(`${this.url}/orders/${orderId}`)
      .pipe(map((r) => r.data));
  }

  // ---------------- تدخّل الأدمن في الطلبات ----------------

  /**
   * طلبات اتبعتت للدليفري الحر ومحدش قبلها بعد إعادة الإرسال (escalated).
   * array كاملة (مش paged) مرتّبة من الأقدم — كل عنصر بنفس شكل طلب الأدمن الكامل.
   */
  getStuckOrders(): Observable<OrderDto[]> {
    return this.http.get<ApiResponse<OrderDto[]>>(`${this.url}/orders/stuck`).pipe(map((r) => r.data ?? []));
  }

  /**
   * id = يعيّن الدليفري ده (لازم يكون Approved) ، null = يشيل الدليفري الحالي والطلب يرجع يتبعت للكل.
   * 400 لو المحل عنده مناديب خاصين — 409 لو الطلب اتغيّر من شوية.
   */
  setOrderFreelanceDriver(orderId: number, freelanceDriverId: number | null): Observable<MessageResponse> {
    const body: AssignFreelanceDriverRequest = { freelanceDriverId };
    return this.http.put<MessageResponse>(`${this.url}/orders/${orderId}/freelanceDriver`, body);
  }

  /** بيرجّع المخزون، ويرد walletAmount لمحفظة العميل لو دفع منها، وبيبعت إشعار */
  cancelOrder(orderId: number, reason: string): Observable<MessageResponse> {
    const body: CancelOrderRequest = { reason };
    return this.http.post<MessageResponse>(`${this.url}/orders/${orderId}/cancel`, body);
  }
}
