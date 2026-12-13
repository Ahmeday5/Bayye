// قواعد وعرض "الدليفري الحر" — دوال وثوابت خالصة (pure) بدون Angular، سهلة الاختبار
import {
  DriverType,
  FreelanceDriverDto,
  FreelanceDriverStatus,
  OrderDriverDto,
} from '../data-access/talabat.models';
import { Tone } from './talabat-labels';

export interface FreelanceStatusMeta {
  /** اسم التاب / الحالة */
  label: string;
  tone: Tone;
  icon: string;
  /** عنوان سبب الحالة لو موجود */
  reasonTitle?: string;
}

export const FREELANCE_STATUS_META: Record<FreelanceDriverStatus, FreelanceStatusMeta> = {
  Pending: { label: 'تحت المراجعة', tone: 'warning', icon: 'fa-solid fa-hourglass-half' },
  Approved: { label: 'متوافق عليه', tone: 'success', icon: 'fa-solid fa-circle-check' },
  Rejected: { label: 'مرفوض', tone: 'danger', icon: 'fa-solid fa-circle-xmark', reasonTitle: 'سبب الرفض' },
  Suspended: { label: 'موقوف', tone: 'neutral', icon: 'fa-solid fa-user-slash', reasonTitle: 'سبب الإيقاف' },
};

/** بترتيب التابات */
export const FREELANCE_STATUSES: readonly FreelanceDriverStatus[] = ['Pending', 'Approved', 'Rejected', 'Suspended'];

// ---------------- نوع المندوب في الطلب ----------------

export const DRIVER_TYPE_META: Record<DriverType, { label: string; tone: Tone; icon: string }> = {
  Vendor: { label: 'مندوب المحل', tone: 'info', icon: 'fa-solid fa-store' },
  Freelance: { label: 'دليفري حر', tone: 'primary', icon: 'fa-solid fa-person-biking' },
};

/** غياب driverType (سيرفر قديم) = مندوب المحل */
export function driverTypeOf(driver: Pick<OrderDriverDto, 'driverType'> | null | undefined): DriverType {
  return driver?.driverType === 'Freelance' ? 'Freelance' : 'Vendor';
}

export function isFreelanceDriver(driver: Pick<OrderDriverDto, 'driverType'> | null | undefined): boolean {
  return !!driver && driverTypeOf(driver) === 'Freelance';
}

// ---------------- الإجراءات المسموحة حسب الحالة ----------------

export type FreelanceAction = 'approve' | 'reject' | 'suspend' | 'reactivate';

/**
 * Pending → قبول / رفض
 * Rejected → قبول (لو الدليفري عدّل مستنداته بيرجع Pending لوحده)
 * Approved → إيقاف
 * Suspended → إعادة تفعيل
 */
export const FREELANCE_ACTIONS: Record<FreelanceDriverStatus, readonly FreelanceAction[]> = {
  Pending: ['approve', 'reject'],
  Rejected: ['approve'],
  Approved: ['suspend'],
  Suspended: ['reactivate'],
};

export function freelanceActionsFor(status: FreelanceDriverStatus): readonly FreelanceAction[] {
  return FREELANCE_ACTIONS[status] ?? [];
}

export interface FreelanceActionMeta {
  label: string;
  icon: string;
  /** كلاس زرار ui-btn */
  btn: 'success' | 'danger' | 'danger-ghost' | 'primary';
}

export const FREELANCE_ACTION_META: Record<FreelanceAction, FreelanceActionMeta> = {
  approve: { label: 'قبول', icon: 'fa-solid fa-check', btn: 'success' },
  reject: { label: 'رفض', icon: 'fa-solid fa-xmark', btn: 'danger-ghost' },
  suspend: { label: 'إيقاف', icon: 'fa-solid fa-ban', btn: 'danger-ghost' },
  reactivate: { label: 'إعادة تفعيل', icon: 'fa-solid fa-rotate-left', btn: 'success' },
};

/** محتاج مراجعة مستندات قبل القبول (القبول من القائمة بيودّي لصفحة المراجعة) */
export function needsDocumentsReview(status: FreelanceDriverStatus): boolean {
  return status === 'Pending' || status === 'Rejected';
}

// ---------------- المستندات ----------------

export interface DriverDocument {
  key: string;
  label: string;
  url: string | null;
}

/** معرض المستندات بالترتيب المطلوب — المستند الناقص بيظهر "لم يُرفع" بدل ما يختفي */
export function freelanceDocuments(driver: Pick<FreelanceDriverDto, 'imageUrl' | 'documents'>): DriverDocument[] {
  const d = driver.documents ?? {};
  return [
    { key: 'photo', label: 'الصورة الشخصية', url: driver.imageUrl ?? null },
    { key: 'vehicle', label: 'صورة المكنة', url: d.vehicleImageUrl ?? null },
    { key: 'nationalIdFront', label: 'البطاقة (وش)', url: d.nationalIdFrontUrl ?? null },
    { key: 'nationalIdBack', label: 'البطاقة (ظهر)', url: d.nationalIdBackUrl ?? null },
    { key: 'drivingLicense', label: 'رخصة القيادة', url: d.drivingLicenseUrl ?? null },
    { key: 'vehicleLicenseFront', label: 'رخصة المكنة (وش)', url: d.vehicleLicenseFrontUrl ?? null },
    { key: 'vehicleLicenseBack', label: 'رخصة المكنة (ظهر)', url: d.vehicleLicenseBackUrl ?? null },
  ];
}
