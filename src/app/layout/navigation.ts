/**
 * مصدر واحد لقائمة التنقل — بيستخدمه السايدبار والبحث السريع (Ctrl+K).
 * لإضافة صفحة جديدة: أضفها هنا بس.
 */

export type NavBadgeKey =
  | 'talabatPending'
  | 'talabatVendors'
  | 'talabatStores'
  | 'talabatFreelanceDrivers'
  | 'talabatStuckOrders';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  path: string;
  /** مسارات إضافية تخلّي العنصر active (صفحات فرعية بمسارات مختلفة) */
  match?: string[];
  badge?: NavBadgeKey;
  children?: NavItem[];
  /** كلمات إضافية للبحث السريع */
  keywords?: string[];
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'main',
    title: 'الرئيسية',
    items: [{ id: 'dashboard', label: 'لوحة التحكم', icon: 'fa-solid fa-house', path: '/dashboard', keywords: ['الرئيسية', 'احصائيات'] }],
  },
  {
    id: 'sales',
    title: 'المبيعات',
    items: [
      {
        id: 'orders',
        label: 'الطلبيات',
        icon: 'fa-solid fa-bag-shopping',
        path: '/allorders',
        match: ['/order', '/order-items', '/return', '/return-items'],
        keywords: ['مرتجعات', 'طلبية'],
      },
      {
        id: 'products',
        label: 'المنتجات',
        icon: 'fa-solid fa-boxes-stacked',
        path: '/Products',
        match: ['/all-products', '/add-product'],
      },
      {
        id: 'statements',
        label: 'كشف حساب',
        icon: 'fa-solid fa-file-invoice-dollar',
        path: '/all-supplierStatement',
        keywords: ['حسابات', 'مالية'],
      },
    ],
  },
  {
    id: 'talabat',
    title: 'طلبات',
    items: [
      {
        id: 'talabat',
        label: 'طلبات',
        icon: 'fa-solid fa-motorcycle',
        path: '/admin/talabat',
        badge: 'talabatPending',
        keywords: ['مطاعم', 'صيدليات', 'سوبر ماركت', 'talabat'],
        children: [
          { id: 'talabat-stats', label: 'نظرة عامة', icon: 'fa-solid fa-chart-pie', path: '/admin/talabat/stats' },
          {
            id: 'talabat-vendors',
            label: 'أصحاب المحلات',
            icon: 'fa-solid fa-user-tie',
            path: '/admin/talabat/vendors',
            badge: 'talabatVendors',
            keywords: ['تفعيل'],
          },
          {
            id: 'talabat-stores',
            label: 'المحلات',
            icon: 'fa-solid fa-store',
            path: '/admin/talabat/stores',
            badge: 'talabatStores',
            keywords: ['موافقة', 'مطاعم', 'صيدليات'],
          },
          { id: 'talabat-orders', label: 'الطلبات', icon: 'fa-solid fa-receipt', path: '/admin/talabat/orders' },
          {
            id: 'talabat-stuck-orders',
            label: 'الطلبات المتعطلة',
            icon: 'fa-solid fa-triangle-exclamation',
            path: '/admin/talabat/orders/stuck',
            badge: 'talabatStuckOrders',
            keywords: ['متعطل', 'تعيين دليفري', 'إلغاء طلب', 'stuck'],
          },
          {
            id: 'talabat-drivers',
            label: 'مناديب المحلات',
            icon: 'fa-solid fa-person-biking',
            path: '/admin/talabat/drivers',
            keywords: ['مندوب', 'توصيل', 'مناديب المحلات', 'drivers'],
          },
          {
            id: 'talabat-freelance-drivers',
            label: 'الدليفري الحر',
            icon: 'fa-solid fa-id-card',
            path: '/admin/talabat/freelance-drivers',
            badge: 'talabatFreelanceDrivers',
            keywords: ['دليفري', 'دليفري حر', 'مستندات', 'موافقة', 'freelance'],
          },
          {
            id: 'talabat-clients',
            label: 'العملاء',
            icon: 'fa-solid fa-user-group',
            path: '/admin/talabat/clients',
            keywords: ['عملاء طلبات'],
          },
          {
            id: 'talabat-wallets',
            label: 'محافظ العملاء',
            icon: 'fa-solid fa-wallet',
            path: '/admin/talabat/wallets',
            keywords: ['محفظة', 'رصيد', 'شحن', 'خصم', 'wallet'],
          },
          {
            id: 'talabat-categories',
            label: 'الأقسام',
            icon: 'fa-solid fa-layer-group',
            path: '/admin/talabat/categories',
            keywords: ['أقسام فرعية', 'مطاعم', 'صيدليات', 'سوبر ماركت', 'categories'],
          },
          {
            id: 'talabat-banners',
            label: 'البانرات',
            icon: 'fa-solid fa-panorama',
            path: '/admin/talabat/banners',
            keywords: ['إعلانات', 'سلايدر', 'slider', 'banners'],
          },
        ],
      },
    ],
  },
  {
    id: 'users',
    title: 'المستخدمين',
    items: [
      {
        id: 'suppliers',
        label: 'الموردين',
        icon: 'fa-solid fa-truck-field',
        path: '/suppliers',
        match: ['/all-supplier', '/active-supplier', '/inactive-supplier', '/add-supplier', '/edit-supplier', '/supplierStatement'],
      },
      {
        id: 'buyers',
        label: 'المشترين',
        icon: 'fa-solid fa-users',
        path: '/all-Buyers',
        match: ['/all-activeBuyers', '/all-inactiveBuyers', '/edit-buyer', '/add-buyer'],
        keywords: ['عملاء'],
      },
      {
        id: 'admins',
        label: 'المسؤولين',
        icon: 'fa-solid fa-user-shield',
        path: '/admins',
        match: ['/all-admin', '/edit-admin', '/admin-details', '/add-admin'],
        keywords: ['ادمن', 'الأدمن'],
      },
    ],
  },
  {
    id: 'ops',
    title: 'التشغيل والتسويق',
    items: [
      {
        id: 'stations',
        label: 'محطات التوصيل',
        icon: 'fa-solid fa-warehouse',
        path: '/DeliverStation',
        match: ['/add-DeliverStation', '/All-DeliverStation'],
        keywords: ['سائقين', 'توصيل'],
      },
      {
        id: 'ads',
        label: 'الإعلانات',
        icon: 'fa-solid fa-bullhorn',
        path: '/advertisements',
        match: ['/all-advertisement', '/edit-advertisement', '/add-advertisement'],
      },
      { id: 'referrals', label: 'أكواد الدعوة', icon: 'fa-solid fa-ticket', path: '/InvationCode', keywords: ['دعوة', 'كود'] },
    ],
  },
];

/** هل المسار الحالي يخص هذا العنصر؟ (المسار نفسه أو صفحة فرعية تحته) */
export function matchesPath(url: string, item: NavItem): boolean {
  const path = url.split(/[?#]/)[0];
  const candidates = [item.path, ...(item.match ?? [])];
  return candidates.some((c) => path === c || path.startsWith(c + '/'));
}

/** قائمة مسطّحة لكل الصفحات (للبحث السريع) */
export function flattenNav(sections: NavSection[] = NAV_SECTIONS): (NavItem & { section: string; parent?: string })[] {
  return sections.flatMap((s) =>
    s.items.flatMap((item) =>
      item.children?.length
        ? item.children.map((c) => ({ ...c, section: s.title, parent: item.label }))
        : [{ ...item, section: s.title }],
    ),
  );
}
