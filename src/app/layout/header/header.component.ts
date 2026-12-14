import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ConfirmService } from '../../shared/ui/confirm-dialog/confirm.service';
import { TalabatOverviewStore } from '../../talabat-admin';
import { LayoutService } from '../layout.service';

interface Crumb {
  label: string;
  url: string;
}

interface Notification {
  id: string;
  icon: string;
  title: string;
  description: string;
  link: string;
  query?: Record<string, string>;
}

type Menu = 'notifications' | 'user' | null;

@Component({
  selector: 'app-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly layout = inject(LayoutService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly talabat = inject(TalabatOverviewStore);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly breadcrumbs = signal<Crumb[]>([]);
  readonly openMenu = signal<Menu>(null);
  readonly isMac = /Mac|iPhone|iPad/.test(navigator.platform);

  readonly pageTitle = computed(() => this.breadcrumbs().at(-1)?.label ?? 'لوحة التحكم');
  /** المسار بدون العنصر الأخير (العنوان) */
  readonly trail = computed(() => this.breadcrumbs().slice(0, -1));

  readonly user = computed(() => {
    const data = this.auth.getUserData();
    const email = data?.email ?? '';
    const name = email.split('@')[0] || 'المسؤول';
    return {
      email,
      name,
      initials: name.slice(0, 2).toUpperCase(),
      role: data?.roles?.[0] ?? 'Admin',
    };
  });

  readonly notifications = computed<Notification[]>(() => {
    const list: Notification[] = [];
    const vendors = this.talabat.pendingVendors();
    const stores = this.talabat.pendingStores();
    const freelance = this.talabat.pendingFreelanceDrivers();
    const stuck = this.talabat.stuckOrders();
    if (stuck) {
      list.push({
        id: 'stuck-orders',
        icon: 'fa-solid fa-triangle-exclamation',
        title: `${stuck} ${stuck === 1 ? 'طلب متعطل' : 'طلبات متعطلة'}`,
        description: 'محدش من الدليفري الحر قبلها — عيّن دليفري أو ألغي',
        link: '/admin/talabat/orders/stuck',
      });
    }
    if (vendors) {
      list.push({
        id: 'vendors',
        icon: 'fa-solid fa-user-clock',
        title: `${vendors} ${vendors === 1 ? 'صاحب محل' : 'أصحاب محلات'} بانتظار التفعيل`,
        description: 'طلبات تسجيل جديدة في طلبات',
        link: '/admin/talabat/vendors',
        query: { isActive: 'false' },
      });
    }
    if (stores) {
      list.push({
        id: 'stores',
        icon: 'fa-solid fa-store',
        title: `${stores} ${stores === 1 ? 'محل' : 'محلات'} بانتظار الموافقة`,
        description: 'راجع البيانات والفروع قبل الموافقة',
        link: '/admin/talabat/stores',
        query: { isApproved: 'false' },
      });
    }
    if (freelance) {
      list.push({
        id: 'freelance-drivers',
        icon: 'fa-solid fa-id-card',
        title: `${freelance} دليفري حر مستني الموافقة`,
        description: 'راجع المستندات قبل القبول',
        link: '/admin/talabat/freelance-drivers',
        query: { status: 'Pending' },
      });
    }
    return list;
  });

  readonly notificationCount = this.talabat.pendingTotal;

  constructor() {
    this.breadcrumbs.set(this.buildCrumbs(this.router.routerState.snapshot.root));
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.breadcrumbs.set(this.buildCrumbs(this.router.routerState.snapshot.root));
        this.openMenu.set(null);
      });
  }

  toggleMenu(menu: Exclude<Menu, null>): void {
    const next = this.openMenu() === menu ? null : menu;
    this.openMenu.set(next);
    if (next === 'notifications') this.talabat.ensureLoaded(30_000, true);
  }

  async logout(): Promise<void> {
    this.openMenu.set(null);
    const ok = await this.confirm.confirm({
      title: 'تسجيل الخروج؟',
      message: 'ستحتاج لتسجيل الدخول مرة أخرى للوصول للوحة التحكم.',
      confirmText: 'تسجيل الخروج',
      tone: 'danger',
    });
    if (!ok) return;
    this.auth.logout();
    this.talabat.clear();
    this.router.navigate(['/login']);
  }

  // ---------- Keyboard & outside click ----------
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.layout.openPalette();
    } else if (event.key === 'Escape') {
      this.openMenu.set(null);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.openMenu() && !this.host.nativeElement.contains(event.target as Node)) {
      this.openMenu.set(null);
    }
  }

  /** بناء الـ breadcrumbs من شجرة الـ routes (بدون تكرار ومع تجاهل المسارات الفاضية) */
  private buildCrumbs(root: ActivatedRouteSnapshot): Crumb[] {
    const crumbs: Crumb[] = [];
    const segments: string[] = [];
    let route: ActivatedRouteSnapshot | null = root;
    while (route) {
      segments.push(...route.url.map((s) => s.path).filter(Boolean));
      // routeConfig.data (مش route.data) عشان نتجنب الـ data الموروثة من الأب
      const label = route.routeConfig?.data?.['breadcrumb'];
      const url = '/' + segments.join('/');
      if (typeof label === 'string' && label && crumbs.at(-1)?.label !== label) {
        crumbs.push({ label, url });
      }
      route = route.firstChild;
    }
    if (crumbs[0]?.url !== '/dashboard') crumbs.unshift({ label: 'الرئيسية', url: '/dashboard' });
    return crumbs;
  }
}
