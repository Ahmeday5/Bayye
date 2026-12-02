import { OrderStatus, PaymentMethod, StoreType, WalletTransactionType } from '../data-access/talabat.models';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';

export interface StoreTypeMeta {
  label: string;
  plural: string;
  icon: string;
  /** لون فئوي (متحقق منه للتمييز مع عمى الألوان) */
  color: string;
}

export const STORE_TYPE_META: Record<StoreType, StoreTypeMeta> = {
  Restaurant: { label: 'مطعم', plural: 'مطاعم', icon: 'fa-solid fa-utensils', color: 'var(--c-cat-1)' },
  Supermarket: { label: 'سوبر ماركت', plural: 'سوبر ماركت', icon: 'fa-solid fa-basket-shopping', color: 'var(--c-cat-2)' },
  Pharmacy: { label: 'صيدلية', plural: 'صيدليات', icon: 'fa-solid fa-prescription-bottle-medical', color: 'var(--c-cat-3)' },
};

export const STORE_TYPES = Object.keys(STORE_TYPE_META) as StoreType[];

export interface OrderStatusMeta {
  label: string;
  tone: Tone;
  icon: string;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  Pending: { label: 'في انتظار القبول', tone: 'warning', icon: 'fa-solid fa-hourglass-half' },
  Accepted: { label: 'تم القبول', tone: 'info', icon: 'fa-solid fa-thumbs-up' },
  Preparing: { label: 'جاري التجهيز', tone: 'info', icon: 'fa-solid fa-kitchen-set' },
  OutForDelivery: { label: 'خرج للتوصيل', tone: 'primary', icon: 'fa-solid fa-motorcycle' },
  Delivered: { label: 'تم التوصيل', tone: 'success', icon: 'fa-solid fa-circle-check' },
  Cancelled: { label: 'ألغاه العميل', tone: 'neutral', icon: 'fa-solid fa-ban' },
  Rejected: { label: 'مرفوض', tone: 'danger', icon: 'fa-solid fa-circle-xmark' },
};

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_META) as OrderStatus[];

/** مراحل الطلب الطبيعية بالترتيب (للـ stepper) */
export const ORDER_FLOW: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'OutForDelivery', 'Delivered'];

export const TERMINAL_FAILURE: OrderStatus[] = ['Cancelled', 'Rejected'];

export const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string; icon: string }> = {
  CashOnDelivery: { label: 'كاش عند الاستلام', icon: 'fa-solid fa-money-bill-wave' },
  Wallet: { label: 'المحفظة', icon: 'fa-solid fa-wallet' },
};

export const WALLET_TX_META: Record<WalletTransactionType, { label: string; icon: string }> = {
  TopUp: { label: 'شحن من الإدارة', icon: 'fa-solid fa-circle-plus' },
  OrderPayment: { label: 'دفع طلب', icon: 'fa-solid fa-bag-shopping' },
  Refund: { label: 'استرداد', icon: 'fa-solid fa-rotate-left' },
  Adjustment: { label: 'خصم إداري', icon: 'fa-solid fa-circle-minus' },
};
