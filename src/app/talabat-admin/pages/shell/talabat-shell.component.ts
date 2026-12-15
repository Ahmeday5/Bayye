import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TalabatOverviewStore } from '../../data-access/talabat-overview.store';

interface Tab {
  path: string;
  label: string;
  icon: string;
  count?: number;
}

/** غلاف قسم "طلبات": عنوان + تابات بعدادات المهام المنتظرة */
@Component({
  selector: 'app-talabat-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="ui-scope shell">
      <header class="shell-head">
        <div>
          <h2 class="shell-title">طلبات</h2>
          <p class="shell-sub">إدارة الأقسام والمحلات والطلبات والعملاء</p>
        </div>
      </header>

      <nav class="tabs" aria-label="أقسام طلبات">
        @for (tab of tabs(); track tab.path) {
          <a class="tab" [routerLink]="tab.path" routerLinkActive="is-active" #rla="routerLinkActive"
            [attr.aria-current]="rla.isActive ? 'page' : null">
            <i [class]="tab.icon" aria-hidden="true"></i>
            <span>{{ tab.label }}</span>
            @if (tab.count) {
              <span class="ui-count" [attr.aria-label]="tab.count + ' محتاج تدخّل'">{{ tab.count }}</span>
            }
          </a>
        }
      </nav>

      <router-outlet></router-outlet>
    </div>
  `,
  styles: [
    `
      :host { display: block; min-height: calc(100vh - var(--header-h)); background: var(--c-bg); }
      .shell { padding: 24px; max-width: 1440px; margin-inline: auto; }
      .shell-head { margin-bottom: 16px; }
      .shell-title { margin: 0; font-size: 24px; font-weight: 800; color: var(--c-text); }
      .shell-sub { margin: 4px 0 0; color: var(--c-text-3); font-size: 14px; }
      .tabs {
        display: flex;
        gap: 4px;
        margin-bottom: 24px;
        border-bottom: 1px solid var(--c-border);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .tab {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 14px;
        color: var(--c-text-3);
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
        border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        transition: color 0.15s var(--ease), background 0.15s var(--ease);
      }
      .tab:hover { color: var(--c-text); background: rgba(16, 24, 40, 0.03); }
      .tab.is-active { color: var(--c-primary); }
      .tab.is-active::after {
        content: '';
        position: absolute;
        inset-inline: 8px;
        bottom: -1px;
        height: 2px;
        border-radius: 2px;
        background: var(--c-primary);
      }
      .tab:focus-visible { outline: none; box-shadow: var(--focus-ring); }
      @media (max-width: 768px) { .shell { padding: 16px; } }
    `,
  ],
})
export class TalabatShellComponent implements OnInit {
  private readonly overview = inject(TalabatOverviewStore);

  readonly tabs = computed<Tab[]>(() => [
    { path: 'stats', label: 'نظرة عامة', icon: 'fa-solid fa-chart-pie' },
    { path: 'vendors', label: 'أصحاب المحلات', icon: 'fa-solid fa-user-tie', count: this.overview.pendingVendors() },
    { path: 'stores', label: 'المحلات', icon: 'fa-solid fa-store', count: this.overview.pendingStores() },
    { path: 'orders', label: 'الطلبات', icon: 'fa-solid fa-receipt', count: this.overview.stuckOrders() },
    {
      path: 'freelance-drivers',
      label: 'الدليفري الحر',
      icon: 'fa-solid fa-id-card',
      count: this.overview.pendingFreelanceDrivers(),
    },
    { path: 'clients', label: 'العملاء', icon: 'fa-solid fa-user-group' },
    { path: 'categories', label: 'الأقسام', icon: 'fa-solid fa-layer-group' },
    { path: 'banners', label: 'البانرات', icon: 'fa-solid fa-panorama' },
    { path: 'settings', label: 'تسعير الدليفري الحر', icon: 'fa-solid fa-sliders' },
  ]);

  ngOnInit(): void {
    this.overview.ensureLoaded();
  }
}
