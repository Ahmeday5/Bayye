import { Routes } from '@angular/router';
import { TalabatShellComponent } from './pages/shell/talabat-shell.component';

// مسارات إدارة "طلبات" — بتتحمّل lazy من app.routes على admin/talabat
export const TALABAT_ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: TalabatShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'stats' },
      {
        path: 'stats',
        data: { breadcrumb: 'نظرة عامة' },
        loadComponent: () => import('./pages/overview/talabat-overview.component').then((m) => m.TalabatOverviewComponent),
      },
      {
        path: 'vendors',
        data: { breadcrumb: 'أصحاب المحلات' },
        loadComponent: () => import('./pages/vendors/talabat-vendors.component').then((m) => m.TalabatVendorsComponent),
      },
      {
        path: 'stores',
        data: { breadcrumb: 'المحلات' },
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/stores/talabat-stores.component').then((m) => m.TalabatStoresComponent),
          },
          {
            path: ':storeId',
            data: { breadcrumb: 'مراجعة المحل' },
            loadComponent: () =>
              import('./pages/store-review/talabat-store-review.component').then((m) => m.TalabatStoreReviewComponent),
          },
        ],
      },
      {
        path: 'drivers',
        data: { breadcrumb: 'مناديب المحلات' },
        loadComponent: () => import('./pages/drivers/talabat-drivers.component').then((m) => m.TalabatDriversComponent),
      },
      {
        path: 'freelance-drivers',
        data: { breadcrumb: 'الدليفري الحر' },
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./pages/freelance-drivers/talabat-freelance-drivers.component').then(
                (m) => m.TalabatFreelanceDriversComponent,
              ),
          },
          {
            path: ':driverId',
            data: { breadcrumb: 'مراجعة الدليفري' },
            loadComponent: () =>
              import('./pages/freelance-driver-details/talabat-freelance-driver-details.component').then(
                (m) => m.TalabatFreelanceDriverDetailsComponent,
              ),
          },
        ],
      },
      {
        path: 'categories',
        data: { breadcrumb: 'الأقسام' },
        loadComponent: () =>
          import('./pages/categories/talabat-categories.component').then((m) => m.TalabatCategoriesComponent),
      },
      {
        path: 'banners',
        data: { breadcrumb: 'البانرات' },
        loadComponent: () => import('./pages/banners/talabat-banners.component').then((m) => m.TalabatBannersComponent),
      },
      {
        path: 'settings',
        data: { breadcrumb: 'تسعير الدليفري الحر' },
        loadComponent: () =>
          import('./pages/platform-settings/talabat-platform-settings.component').then(
            (m) => m.TalabatPlatformSettingsComponent,
          ),
      },
      {
        path: 'clients',
        data: { breadcrumb: 'العملاء' },
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/clients/talabat-clients.component').then((m) => m.TalabatClientsComponent),
          },
          {
            path: ':clientId',
            data: { breadcrumb: 'ملف العميل' },
            loadComponent: () =>
              import('./pages/client-details/talabat-client-details.component').then((m) => m.TalabatClientDetailsComponent),
          },
        ],
      },
      {
        path: 'orders',
        data: { breadcrumb: 'الطلبات' },
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/orders/talabat-orders.component').then((m) => m.TalabatOrdersComponent),
          },
          {
            path: 'stuck',
            data: { breadcrumb: 'الطلبات المتعطلة' },
            loadComponent: () =>
              import('./pages/stuck-orders/talabat-stuck-orders.component').then((m) => m.TalabatStuckOrdersComponent),
          },
          {
            path: ':orderId',
            data: { breadcrumb: 'تفاصيل الطلب' },
            loadComponent: () =>
              import('./pages/order-details/talabat-order-details.component').then((m) => m.TalabatOrderDetailsComponent),
          },
        ],
      },
    ],
  },
];
