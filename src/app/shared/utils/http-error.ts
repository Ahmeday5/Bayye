import { HttpErrorResponse } from '@angular/common/http';

/**
 * يستخرج رسالة مناسبة للمستخدم من خطأ HTTP:
 * - أخطاء البيزنس: { message } (عربي جاهز للعرض)
 * - أخطاء التحقق: ProblemDetails { errors: { Field: [..] } }
 */
export function extractErrorMessage(err: unknown, fallback = 'حدث خطأ غير متوقع'): string {
  if (!(err instanceof HttpErrorResponse)) return fallback;
  if (err.status === 0) return 'تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت.';

  const body = err.error;
  if (typeof body?.message === 'string' && body.message) return body.message;
  if (body?.errors && typeof body.errors === 'object') {
    const first = Object.values(body.errors as Record<string, string[]>)[0];
    if (Array.isArray(first) && first.length) return first[0];
  }

  switch (err.status) {
    case 401:
      return 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى.';
    case 403:
      return 'غير مسموح لك بتنفيذ هذا الإجراء.';
    case 404:
      return 'العنصر المطلوب غير موجود.';
    default:
      return err.status >= 500 ? 'حدث خطأ في الخادم. حاول مرة أخرى بعد قليل.' : fallback;
  }
}

/**
 * 409 = البيانات اتغيّرت من شوية (الطلب / الرصيد اتعدّل من مكان تاني):
 * الصح إننا نعرض رسالة السيرفر ونعيد تحميل البيانات بدل ما نعيد نفس العملية.
 */
export function isConflict(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 409;
}
