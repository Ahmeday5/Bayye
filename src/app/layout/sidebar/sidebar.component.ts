import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TalabatOverviewStore } from '../../talabat-admin';
import { LayoutService } from '../layout.service';
import { NAV_SECTIONS, NavBadgeKey, NavItem, matchesPath } from '../navigation';

const BADGE_REFRESH_MS = 2 * 60_000;

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  host: {
    '[class.is-collapsed]': 'collapsed()',
    '[class.is-mobile-open]': 'layout.mobileOpen()',
  },
})
export class SidebarComponent implements OnInit {
  readonly layout = inject(LayoutService);
  private readonly talabat = inject(TalabatOverviewStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly sections = NAV_SECTIONS;

  /** التصغير يطبق على الديسكتوب بس — الموبايل دايمًا drawer كامل */
  readonly collapsed = computed(() => this.layout.isDesktop() && this.layout.collapsed());

  /** المجموعات المفتوحة (زي "طلبات") */
  readonly expanded = signal<Set<string>>(new Set());

  private readonly badgeCounts = computed<Record<NavBadgeKey, number>>(() => ({
    talabatPending: this.talabat.pendingTotal(),
    talabatVendors: this.talabat.pendingVendors(),
    talabatStores: this.talabat.pendingStores(),
    talabatFreelanceDrivers: this.talabat.pendingFreelanceDrivers(),
    talabatStuckOrders: this.talabat.stuckOrders(),
  }));

  constructor() {
    // فتح المجموعة اللي فيها الصفحة الحالية تلقائيًا
    effect(
      () => {
        const url = this.layout.currentUrl();
        for (const section of this.sections) {
          for (const item of section.items) {
            if (item.children?.some((c) => matchesPath(url, c)) || (item.children && matchesPath(url, item))) {
              this.expanded.update((s) => new Set(s).add(item.id));
            }
          }
        }
      },
      { allowSignalWrites: true },
    );
  }

  ngOnInit(): void {
    this.talabat.ensureLoaded(0, true);
    // تحديث العدادات دوريًا طالما التبويب ظاهر
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.talabat.ensureLoaded(BADGE_REFRESH_MS - 5000, true);
    }, BADGE_REFRESH_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  isActive(item: NavItem): boolean {
    const url = this.layout.currentUrl();
    return matchesPath(url, item) || !!item.children?.some((c) => matchesPath(url, c));
  }

  isExpanded(item: NavItem): boolean {
    return this.expanded().has(item.id);
  }

  toggleGroup(item: NavItem): void {
    this.expanded.update((s) => {
      const next = new Set(s);
      next.has(item.id) ? next.delete(item.id) : next.add(item.id);
      return next;
    });
  }

  badge(item: NavItem): number {
    return item.badge ? this.badgeCounts()[item.badge] : 0;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.layout.closeMobile();
  }
}
