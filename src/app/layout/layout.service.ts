import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

const COLLAPSED_KEY = 'ui.sidebarCollapsed';
const DESKTOP_QUERY = '(min-width: 993px)';

/** حالة الـ layout المشتركة بين السايدبار والهيدر والبحث السريع */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly router = inject(Router);

  /** السايدبار مصغّر (أيقونات فقط) — ديسكتوب، ومحفوظ بين الجلسات */
  readonly collapsed = signal(readStoredBool(COLLAPSED_KEY));
  /** السايدبار مفتوح كـ drawer — موبايل/تابلت */
  readonly mobileOpen = signal(false);
  readonly isDesktop = signal(typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches);
  readonly paletteOpen = signal(false);
  /** المسار الحالي (للـ active state) */
  readonly currentUrl = signal(this.router.url);

  constructor() {
    const mql = window.matchMedia(DESKTOP_QUERY);
    mql.addEventListener('change', (e) => {
      this.isDesktop.set(e.matches);
      if (e.matches) this.mobileOpen.set(false);
    });

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((e) => {
        this.currentUrl.set(e.urlAfterRedirects);
        this.mobileOpen.set(false); // قفل الـ drawer بعد التنقل
      });
  }

  toggleSidebar(): void {
    if (this.isDesktop()) {
      this.collapsed.update((v) => !v);
      writeStoredBool(COLLAPSED_KEY, this.collapsed());
    } else {
      this.mobileOpen.update((v) => !v);
    }
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }

  openPalette(): void {
    this.paletteOpen.set(true);
  }

  closePalette(): void {
    this.paletteOpen.set(false);
  }
}

function readStoredBool(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeStoredBool(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* التخزين غير متاح — نتجاهل */
  }
}
