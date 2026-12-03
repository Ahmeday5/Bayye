import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminCategoriesService } from '../../data-access/talabat-admin-categories.service';
import { bySortThenName } from '../../data-access/talabat-categories.store';
import { StoreDto, SubCategoryDto } from '../../data-access/talabat.models';

/**
 * تعديل الأقسام الفرعية لمحل (استبدال كامل).
 * القائمة من القسم الرئيسي للمحل فقط، والأقسام الموقوفة مسموحة للأدمن.
 */
@Component({
  selector: 'app-store-subcategories-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close()" aria-hidden="true"></div>
    <div class="dialog ui-scope" role="dialog" aria-modal="true" aria-labelledby="ssc-title">
      <header class="head">
        <div>
          <h2 id="ssc-title" class="title">تعديل الأقسام الفرعية</h2>
          <p class="sub">{{ store().name }} · قسم {{ store().mainCategoryName || '#' + store().mainCategoryId }}</p>
        </div>
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--icon" aria-label="إغلاق" (click)="close()">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <div class="body">
        @if (loading()) {
          <div class="chips">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <span class="ui-skeleton chip-skel"></span>
            }
          </div>
        } @else if (loadError()) {
          <div class="server-err" role="alert">
            <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
            <span>{{ loadError() }}</span>
            <button type="button" class="ui-btn ui-btn--sm" (click)="load()">إعادة المحاولة</button>
          </div>
        } @else if (!options().length) {
          <p class="hint">القسم الرئيسي ده مفيهوش أقسام فرعية. أضفها من صفحة الأقسام.</p>
        } @else {
          <div class="toolbar-row">
            <span class="hint">اختر الأقسام الفرعية ({{ selected().size }} مختار)</span>
            @if (selected().size) {
              <button type="button" class="link-btn" (click)="clear()">إلغاء الكل</button>
            }
          </div>
          <div class="chips" role="group" aria-label="الأقسام الفرعية">
            @for (s of options(); track s.id) {
              <button type="button" class="chip" [class.is-on]="selected().has(s.id)" [class.is-off]="!s.isActive"
                [attr.aria-pressed]="selected().has(s.id)" (click)="toggle(s.id)">
                @if (selected().has(s.id)) {
                  <i class="fa-solid fa-check" aria-hidden="true"></i>
                }
                {{ s.nameAr }}
                @if (!s.isActive) {
                  <span class="off-tag">موقوف</span>
                }
              </button>
            }
          </div>
          @if (hasInactiveSelected()) {
            <div class="warn-box" role="note">
              <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
              <span>فيه أقسام موقوفة مختارة — مش هتظهر للعملاء طول ما هي موقوفة.</span>
            </div>
          }
        }

        @if (serverError()) {
          <div class="server-err" role="alert">
            <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> <span>{{ serverError() }}</span>
          </div>
        }
      </div>

      <footer class="foot">
        <button type="button" class="ui-btn" (click)="close()" [disabled]="submitting()">إلغاء</button>
        <button type="button" class="ui-btn ui-btn--primary" (click)="save()"
          [disabled]="submitting() || loading() || !!loadError() || !dirty()">
          @if (submitting()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          حفظ
        </button>
      </footer>
    </div>
  `,
  styleUrls: ['../dialog.scss'],
  styles: [
    `
      .toolbar-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .chips { display: flex; flex-wrap: wrap; gap: 8px; }
      .chip-skel { width: 90px; height: 32px; border-radius: 999px; }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 34px;
        padding: 4px 14px;
        border-radius: var(--radius-pill);
        border: 1.5px solid var(--c-border-strong);
        background: var(--c-surface);
        color: var(--c-text-2);
        font: 600 13px var(--font-ui);
        cursor: pointer;
        transition: all 0.15s var(--ease);
      }
      .chip:focus-visible { outline: none; box-shadow: var(--focus-ring); }
      .chip.is-on { border-color: var(--c-cat-1); background: var(--c-info-bg); color: var(--c-info); }
      .chip.is-off { border-style: dashed; }
      .off-tag { font-size: 11px; font-weight: 500; color: var(--c-text-3); }
      .link-btn { border: 0; background: none; padding: 0; color: var(--c-cat-1); font: 600 12px var(--font-ui); cursor: pointer; }
      .server-err { align-items: center; }
      .server-err span { flex: 1; }
    `,
  ],
})
export class StoreSubCategoriesDialogComponent implements OnInit {
  private readonly api = inject(TalabatAdminCategoriesService);
  private readonly toast = inject(ToastService);

  readonly store = input.required<StoreDto>();
  readonly closed = output<void>();
  readonly saved = output<StoreDto>();

  readonly options = signal<SubCategoryDto[]>([]);
  readonly selected = signal<ReadonlySet<number>>(new Set());
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly submitting = signal(false);
  readonly serverError = signal('');

  private initial = new Set<number>();

  readonly dirty = computed(() => {
    const sel = this.selected();
    return sel.size !== this.initial.size || [...sel].some((id) => !this.initial.has(id));
  });

  readonly hasInactiveSelected = computed(() =>
    this.options().some((s) => !s.isActive && this.selected().has(s.id)),
  );

  ngOnInit(): void {
    this.initial = new Set((this.store().subCategories ?? []).map((s) => s.id));
    this.selected.set(new Set(this.initial));
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getSubCategories(this.store().mainCategoryId).subscribe({
      next: (list) => {
        this.options.set([...list].sort(bySortThenName));
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(extractErrorMessage(err, 'تعذّر تحميل الأقسام الفرعية'));
        this.loading.set(false);
      },
    });
  }

  toggle(id: number): void {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selected.set(next);
    this.serverError.set('');
  }

  clear(): void {
    this.selected.set(new Set());
  }

  save(): void {
    if (this.submitting()) return;
    // ترتيب الـ ids بنفس ترتيب العرض
    const ids = this.options().filter((s) => this.selected().has(s.id)).map((s) => s.id);
    this.submitting.set(true);
    this.serverError.set('');
    this.api.setStoreSubCategories(this.store().id, ids).subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || 'تم تحديث الأقسام الفرعية');
        const ref = this.options()
          .filter((s) => this.selected().has(s.id))
          .map(({ id, nameAr, nameEn }) => ({ id, nameAr, nameEn }));
        this.saved.emit(r?.data ?? { ...this.store(), subCategories: ref });
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر حفظ الأقسام الفرعية'));
      },
    });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }
}
