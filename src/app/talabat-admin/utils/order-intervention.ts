// قواعد تدخّل الأدمن في الطلبات — دوال خالصة (pure)، والسيرفر هو الحكم النهائي (400/409)
import { OrderDto, OrderStatus } from '../data-access/talabat.models';
import { isFreelanceDriver } from './freelance-driver';

/** حالات منتهية — مفيش تدخّل */
export const FINAL_STATUSES: readonly OrderStatus[] = ['Delivered', 'Cancelled', 'Rejected'];

/** قبل ما المندوب يستلم الطلب من المحل — ينفع يتعيّن / يتشال دليفري */
export const BEFORE_PICKUP: readonly OrderStatus[] = ['Accepted', 'Preparing', 'ReadyForPickup'];

type OrderLike = Pick<OrderDto, 'status' | 'driver'> & Partial<Pick<OrderDto, 'isStuck'>>;

export function isFinal(order: Pick<OrderDto, 'status'>): boolean {
  return FINAL_STATUSES.includes(order.status);
}

export function canCancelOrder(order: Pick<OrderDto, 'status'>): boolean {
  return !isFinal(order);
}

/**
 * تعيين / تغيير دليفري حر: قبل الاستلام، ومش لو الطلب مع مندوب المحل
 * (المحلات اللي عندها مناديب خاصين السيرفر بيرفضها بـ 400 والرسالة بتتعرض).
 */
export function canAssignFreelance(order: OrderLike): boolean {
  if (!BEFORE_PICKUP.includes(order.status)) return false;
  return !order.driver || isFreelanceDriver(order.driver);
}

/** شيل الدليفري الحر الحالي ⇐ الطلب يرجع يتبعت للكل */
export function canUnassignFreelance(order: OrderLike): boolean {
  return BEFORE_PICKUP.includes(order.status) && isFreelanceDriver(order.driver);
}

/** أي تدخّل متاح على الطلب ده؟ (عشان نخفي قسم الإجراءات كله لو مفيش) */
export function hasInterventions(order: OrderLike): boolean {
  return canCancelOrder(order) || canAssignFreelance(order) || canUnassignFreelance(order);
}
