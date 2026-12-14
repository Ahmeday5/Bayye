import { OrderStatus, PaymentMethod, WalletTransactionType } from '../data-access/talabat.models';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';

/**
 * ألوان فئوية للأقسام الرئيسية (الأقسام ديناميكية من الـ API) —
 * اللون بيتحدد بترتيب القسم مش بالـ id، ودايمًا بيتعرض جنب اسم القسم (مش لون لوحده).
 */
const CATEGORY_COLORS = ['var(--c-cat-1)', 'var(--c-cat-2)', 'var(--c-cat-3)', 'var(--c-cat-4)', 'var(--c-cat-5)', 'var(--c-cat-6)'];

export function categoryColor(index: number): string {
  return index < 0 ? 'var(--c-neutral)' : CATEGORY_COLORS[index % CATEGORY_COLORS.length];
}

/** أعلام القسم الرئيسي اللي بتتحكم في فورم المنتج */
export const CATEGORY_FLAGS = [
  { key: 'hasFoodDetails', short: 'أكل', label: 'بيانات أكل (وقت التحضير، سعرات، حار، نباتي)', icon: 'fa-solid fa-utensils' },
  { key: 'hasRetailDetails', short: 'منتجات', label: 'بيانات منتجات (ماركة، وحدة، باركود)', icon: 'fa-solid fa-barcode' },
  { key: 'hasPharmacyDetails', short: 'أدوية', label: 'بيانات أدوية (مادة فعالة، شركة، شكل دوائي، روشتة)', icon: 'fa-solid fa-pills' },
  { key: 'trackStock', short: 'مخزون', label: 'تتبع المخزون', icon: 'fa-solid fa-boxes-stacked' },
] as const;

export type CategoryFlagKey = (typeof CATEGORY_FLAGS)[number]['key'];

export interface OrderStatusMeta {
  label: string;
  tone: Tone;
  icon: string;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  Pending: { label: 'في انتظار القبول', tone: 'warning', icon: 'fa-solid fa-hourglass-half' },
  Accepted: { label: 'تم القبول', tone: 'info', icon: 'fa-solid fa-thumbs-up' },
  Preparing: { label: 'جاري التجهيز', tone: 'info', icon: 'fa-solid fa-kitchen-set' },
  ReadyForPickup: { label: 'جاهز للاستلام', tone: 'warning', icon: 'fa-solid fa-box-open' },
  OutForDelivery: { label: 'خرج للتوصيل', tone: 'primary', icon: 'fa-solid fa-motorcycle' },
  Delivered: { label: 'تم التوصيل', tone: 'success', icon: 'fa-solid fa-circle-check' },
  Cancelled: { label: 'ألغاه العميل', tone: 'neutral', icon: 'fa-solid fa-ban' },
  Rejected: { label: 'مرفوض', tone: 'danger', icon: 'fa-solid fa-circle-xmark' },
};

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_META) as OrderStatus[];

/** مراحل الطلب الطبيعية بالترتيب (للـ stepper) */
export const ORDER_FLOW: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'ReadyForPickup', 'OutForDelivery', 'Delivered'];

export const TERMINAL_FAILURE: OrderStatus[] = ['Cancelled', 'Rejected'];

export const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string; icon: string }> = {
  CashOnDelivery: { label: 'كاش عند الاستلام', icon: 'fa-solid fa-money-bill-wave' },
  Wallet: { label: 'المحفظة', icon: 'fa-solid fa-wallet' },
  WalletAndCash: { label: 'محفظة + كاش', icon: 'fa-solid fa-wallet' },
};

/** الطلب فيه جزء مدفوع من المحفظة */
export function paidFromWallet(method: PaymentMethod): boolean {
  return method === 'Wallet' || method === 'WalletAndCash';
}

export const WALLET_TX_META: Record<WalletTransactionType, { label: string; icon: string }> = {
  TopUp: { label: 'شحن من الإدارة', icon: 'fa-solid fa-circle-plus' },
  OrderPayment: { label: 'دفع طلب', icon: 'fa-solid fa-bag-shopping' },
  Refund: { label: 'استرداد', icon: 'fa-solid fa-rotate-left' },
  Adjustment: { label: 'تعديل إداري', icon: 'fa-solid fa-sliders' },
};
