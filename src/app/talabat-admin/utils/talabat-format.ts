// دوال تنسيق وحسابات خالصة (pure) — سهلة الاختبار ومفيهاش اعتماد على Angular

const TZ = 'Africa/Cairo';

/** التواريخ بتيجي UTC من غير Z في الآخر — نضيفها عشان تتحلل كـ UTC */
export function parseUtc(value?: string | null): Date | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const d = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dateTimeFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  timeZone: TZ,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const dateFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const relFmt = new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' });
const numberFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('en-US');

export type DateStyle = 'datetime' | 'date' | 'time' | 'relative';

export function formatDate(value: string | null | undefined, style: DateStyle = 'datetime'): string {
  const d = parseUtc(value);
  if (!d) return '—';
  switch (style) {
    case 'date':
      return dateFmt.format(d);
    case 'time':
      return timeFmt.format(d);
    case 'relative':
      return formatRelative(d);
    default:
      return dateTimeFmt.format(d);
  }
}

function formatRelative(d: Date): string {
  const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return 'الآن';
  if (abs < 3600) return relFmt.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return relFmt.format(Math.round(diffSec / 3600), 'hour');
  if (abs < 86400 * 30) return relFmt.format(Math.round(diffSec / 86400), 'day');
  return dateFmt.format(d);
}

/** 123.5 → "123.50" */
export function formatAmount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return numberFmt.format(value);
}

/** 123.5 → "123.50 ج.م" */
export function formatMoney(value: number | null | undefined): string {
  const amount = formatAmount(value);
  return amount === '—' ? amount : `${amount} ج.م`;
}

export function formatInt(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : intFmt.format(value);
}

/** رسوم التوصيل لمسافة معينة: الأساسي + (لكل كم × المسافة)، مقربة لرقمين عشريين */
export function deliveryFee(base: number, perKm: number, distanceKm: number): number {
  return Math.round((base + perKm * distanceKm) * 100) / 100;
}

/** أول حرفين من الاسم للـ avatar */
export function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
}

export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function hasValidLocation(lat?: number | null, lng?: number | null): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
}

/** "HH:mm" → "9:00 ص" */
export function formatClock(value?: string | null): string {
  if (!value) return '—';
  const [h, m] = value.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return value;
  const suffix = h < 12 ? 'ص' : 'م';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** تاريخ yyyy-MM-dd بتوقيت القاهرة (للفلاتر) */
export function cairoIsoDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(date);
}

/** yyyy-MM-dd + n يوم */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
