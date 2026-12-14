// سجل أوقات الطلب — دالة خالصة (pure) سهلة الاختبار
import { OrderDto } from '../data-access/talabat.models';
import { isFreelanceDriver } from './freelance-driver';
import { parseUtc } from './talabat-format';

export interface TimelineEntry {
  key: string;
  label: string;
  icon: string;
  at: string | null;
}

type TimelineSource = Pick<
  OrderDto,
  'createdAt' | 'acceptedAt' | 'readyAt' | 'assignedAt' | 'pickedUpAt' | 'deliveredAt' | 'driver' | 'status' | 'updatedAt'
>;

/**
 * الأحداث اللي حصلت بالترتيب الزمني، وبعدها الخطوات الجاية (من غير وقت) بترتيب الدورة.
 * الطلب الملغي / المرفوض بيقفل بحدث الإلغاء بدل الخطوات اللي ما حصلتش، والمتسلّم بيعرض اللي حصل بس.
 */
export function orderTimeline(o: TimelineSource): TimelineEntry[] {
  const freelance = isFreelanceDriver(o.driver);
  const hasDriverFlow = !!o.driver || !!o.assignedAt;

  const entries: TimelineEntry[] = [
    { key: 'created', label: 'تم إنشاء الطلب', icon: 'fa-solid fa-receipt', at: o.createdAt },
    { key: 'accepted', label: 'المحل قبل الطلب', icon: 'fa-solid fa-thumbs-up', at: o.acceptedAt ?? null },
    { key: 'ready', label: 'جاهز للاستلام', icon: 'fa-solid fa-box-open', at: o.readyAt ?? null },
  ];

  if (hasDriverFlow) {
    entries.push({
      key: 'assigned',
      label: freelance ? 'قبله الدليفري الحر' : 'تم التحويل لمندوب المحل',
      icon: 'fa-solid fa-user-check',
      at: o.assignedAt ?? null,
    });
  }

  entries.push(
    {
      key: 'pickedUp',
      label: hasDriverFlow ? (freelance ? 'استلم الدليفري الحر الطلب' : 'استلم المندوب الطلب') : 'خرج للتوصيل',
      icon: 'fa-solid fa-motorcycle',
      at: o.pickedUpAt ?? null,
    },
    { key: 'delivered', label: 'تم التوصيل', icon: 'fa-solid fa-circle-check', at: o.deliveredAt ?? null },
  );

  const done = entries.filter((e) => !!e.at).sort((a, b) => time(a.at) - time(b.at));

  if (o.status === 'Cancelled' || o.status === 'Rejected') {
    done.push({
      key: 'closed',
      label: o.status === 'Cancelled' ? 'اتلغى الطلب' : 'المحل رفض الطلب',
      icon: 'fa-solid fa-ban',
      at: o.updatedAt ?? null,
    });
    return done;
  }

  // طلب اتسلّم: الخطوات اللي مالهاش وقت (طلبات قديمة قبل الحقول الجديدة) مالهاش لازمة
  if (o.status === 'Delivered') return done;

  return [...done, ...entries.filter((e) => !e.at)];
}

function time(value: string | null): number {
  return parseUtc(value)?.getTime() ?? 0;
}
