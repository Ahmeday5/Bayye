// حساب الدليفري الحر — قواعد وعرض خالصة (pure) بدون Angular، سهلة الاختبار
import { FreelanceBalanceFilter, FreelanceTransactionType, SettlementType } from '../data-access/talabat.models';
import { formatAmount } from './talabat-format';
import { Tone } from './talabat-labels';

// ---------------- الرصيد ----------------

export type BalanceKind = 'owes' | 'owed' | 'settled';

export interface BalanceState {
  kind: BalanceKind;
  /** القيمة المطلقة */
  amount: number;
  tone: Tone;
  /** "عليه 120.00 للمنصة" / "له 45.00" / "متسوّي" */
  label: string;
  icon: string;
}

/** أقل من قرش = صفر (تجنّب -0.00 من حسابات الـ float) */
const EPSILON = 0.005;

/**
 * balance موجب = المنصة عليها فلوس للدليفري (أخضر "له X")
 * balance سالب = الدليفري معاه فلوس للمنصة (أحمر "عليه X للمنصة")
 */
export function balanceState(balance: number | null | undefined): BalanceState {
  const value = Number(balance) || 0;
  const amount = Math.abs(value);
  if (amount < EPSILON) {
    return { kind: 'settled', amount: 0, tone: 'neutral', label: 'متسوّي', icon: 'fa-solid fa-scale-balanced' };
  }
  return value < 0
    ? { kind: 'owes', amount, tone: 'danger', label: `عليه ${formatAmount(amount)} للمنصة`, icon: 'fa-solid fa-arrow-trend-down' }
    : { kind: 'owed', amount, tone: 'success', label: `له ${formatAmount(amount)}`, icon: 'fa-solid fa-arrow-trend-up' };
}

export const BALANCE_FILTERS: readonly FreelanceBalanceFilter[] = ['owes', 'owed'];

export const BALANCE_FILTER_OPTIONS: { value: FreelanceBalanceFilter | ''; label: string }[] = [
  { value: '', label: 'الكل' },
  { value: 'owes', label: 'عليه فلوس' },
  { value: 'owed', label: 'له فلوس' },
];

// ---------------- الحركات ----------------

export interface FreelanceTxMeta {
  label: string;
  icon: string;
  tone: Tone;
  /** بتتسجل أوتوماتيك مع الطلب (مش من فورم التسوية) */
  automatic: boolean;
  hint: string;
}

export const FREELANCE_TX_META: Record<FreelanceTransactionType, FreelanceTxMeta> = {
  DeliveryEarning: {
    label: 'ربح توصيل',
    icon: 'fa-solid fa-motorcycle',
    tone: 'success',
    automatic: true,
    hint: 'رسوم التوصيل − عمولة المنصة',
  },
  CashCollected: {
    label: 'كاش حصّله',
    icon: 'fa-solid fa-hand-holding-dollar',
    tone: 'danger',
    automatic: true,
    hint: 'الكاش اللي حصّله من العميل (فلوس المنصة)',
  },
  CashReceived: {
    label: 'استلام كاش منه',
    icon: 'fa-solid fa-money-bill-transfer',
    tone: 'info',
    automatic: false,
    hint: 'الأدمن استلم منه كاش',
  },
  Payout: {
    label: 'صرف مستحقات',
    icon: 'fa-solid fa-money-check-dollar',
    tone: 'primary',
    automatic: false,
    hint: 'الأدمن دفع له مستحقاته',
  },
  Adjustment: {
    label: 'تعديل يدوي',
    icon: 'fa-solid fa-sliders',
    tone: 'neutral',
    automatic: false,
    hint: 'تعديل يدوي على الرصيد',
  },
};

// ---------------- التسويات ----------------

export interface SettlementTypeMeta {
  label: string;
  icon: string;
  description: string;
  /** positive: المبلغ موجب والسيرفر بيضيفه ، negative: موجب والسيرفر بيخصمه ، signed: الأدمن بيحدد الإشارة */
  direction: 'positive' | 'negative' | 'signed';
  noteRequired: boolean;
}

/** بترتيب الفورم — DeliveryEarning و CashCollected أوتوماتيك ومش هنا */
export const SETTLEMENT_TYPES: readonly SettlementType[] = ['CashReceived', 'Payout', 'Adjustment'];

export const SETTLEMENT_TYPE_META: Record<SettlementType, SettlementTypeMeta> = {
  CashReceived: {
    label: 'استلمت منه كاش',
    icon: FREELANCE_TX_META.CashReceived.icon,
    description: 'الدليفري سلّم كاش للمنصة — بيقلّل اللي عليه.',
    direction: 'positive',
    noteRequired: false,
  },
  Payout: {
    label: 'دفعت له مستحقاته',
    icon: FREELANCE_TX_META.Payout.icon,
    description: 'المنصة دفعت للدليفري — بيقلّل اللي ليه.',
    direction: 'negative',
    noteRequired: false,
  },
  Adjustment: {
    label: 'تعديل يدوي',
    icon: FREELANCE_TX_META.Adjustment.icon,
    description: 'زيادة أو خصم يدوي على الرصيد — لازم تكتب السبب.',
    direction: 'signed',
    noteRequired: true,
  },
};

/** أقصى قيمة لتسوية واحدة (حماية من أخطاء الكتابة) */
export const SETTLEMENT_LIMIT = 1_000_000;

/** أثر التسوية على الرصيد (amount من الفورم: موجب دايمًا إلا في Adjustment) */
export function settlementDelta(type: SettlementType, amount: number): number {
  const value = Number(amount) || 0;
  switch (type) {
    case 'CashReceived':
      return Math.abs(value);
    case 'Payout':
      return -Math.abs(value);
    default:
      return value;
  }
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** اقتراح مبلغ التسوية اللي يصفّر الرصيد (لو النوع مناسب لاتجاه الرصيد) */
export function settleAllAmount(type: SettlementType, balance: number): number | null {
  if (type === 'CashReceived' && balance < -EPSILON) return roundMoney(-balance);
  if (type === 'Payout' && balance > EPSILON) return roundMoney(balance);
  return null;
}
