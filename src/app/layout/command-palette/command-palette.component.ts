import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { LayoutService } from '../layout.service';
import { flattenNav } from '../navigation';

/** تطبيع النص العربي للبحث (همزات، ة/ه، ى/ي، تشكيل) */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ٟ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/** بحث سريع للتنقل بين الصفحات — Ctrl/⌘ + K */
@Component({
  selector: 'app-command-palette',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './command-palette.component.html',
  styleUrl: './command-palette.component.scss',
})
export class CommandPaletteComponent {
  readonly layout = inject(LayoutService);
  private readonly router = inject(Router);
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('q');

  private readonly pages = flattenNav().map((p) => ({
    ...p,
    haystack: normalize([p.label, p.parent ?? '', p.section, ...(p.keywords ?? [])].join(' ')),
  }));

  readonly query = signal('');
  readonly activeIndex = signal(0);

  readonly results = computed(() => {
    const q = normalize(this.query());
    if (!q) return this.pages;
    const terms = q.split(/\s+/);
    return this.pages.filter((p) => terms.every((t) => p.haystack.includes(t)));
  });

  constructor() {
    // تصفير البحث مع كل فتح
    effect(
      () => {
        if (this.layout.paletteOpen()) {
          this.query.set('');
          this.activeIndex.set(0);
        }
      },
      { allowSignalWrites: true },
    );
    // الفوكس بعد ما الـ input يترسم فعلًا (الـ viewChild signal بيتحدث بعد الرسم)
    effect(() => this.input()?.nativeElement.focus());
  }

  onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(0);
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.results().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.activeIndex.update((i) => (count ? (i + 1) % count : 0));
        this.scrollActiveIntoView();
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.update((i) => (count ? (i - 1 + count) % count : 0));
        this.scrollActiveIntoView();
        break;
      case 'Enter': {
        event.preventDefault();
        const item = this.results()[this.activeIndex()];
        if (item) this.go(item.path);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.layout.closePalette();
        break;
    }
  }

  go(path: string): void {
    this.layout.closePalette();
    this.router.navigateByUrl(path);
  }

  private scrollActiveIntoView(): void {
    queueMicrotask(() => document.getElementById(`cp-opt-${this.activeIndex()}`)?.scrollIntoView({ block: 'nearest' }));
  }
}
