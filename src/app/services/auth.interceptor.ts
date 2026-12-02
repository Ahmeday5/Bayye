import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../shared/ui/toast/toast.service';
import { API_BASE_URL } from './api-config';
import { AuthService } from './auth.service';

/**
 * طلبات الخلفية (عدادات السايدبار/الإشعارات) تبعت ده = true
 * عشان الـ 403 ما يطلعش toast للمستخدم في كل صفحة.
 */
export const SILENT_HTTP_ERRORS = new HttpContextToken<boolean>(() => false);

/**
 * Interceptor عام للداشبورد (توكن الأدمن AppOwner):
 * - يضيف Authorization لو الطلب رايح للـ API ومفيهوش هيدر (الخدمات القديمة بتضيفه بنفسها).
 * - 401: تسجيل خروج وتحويل لصفحة الدخول (ما عدا طلب تسجيل الدخول نفسه).
 * - 403: رسالة "غير مسموح" بدون تسجيل خروج.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  const isApi = req.url.startsWith(API_BASE_URL);
  const isLogin = req.url.includes('/api/Dashboard/login');
  const silent = req.context.get(SILENT_HTTP_ERRORS);

  if (isApi && !isLogin && !req.headers.has('Authorization')) {
    const token = localStorage.getItem('token');
    if (token) {
      req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
    }
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (isApi && !isLogin) {
        if (error.status === 401) {
          authService.logout();
          toast.warning('انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى.');
          router.navigate(['/login']);
        } else if (error.status === 403 && !silent) {
          // الـ 403 من الـ framework بيرجع { Message } بالإنجليزي — نعرض رسالة عربية
          toast.error(error.error?.message || 'غير مسموح لك بتنفيذ هذا الإجراء بهذا الحساب.');
        }
      }
      return throwError(() => error);
    }),
  );
};
