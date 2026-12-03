import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminBannersService } from '../../data-access/talabat-admin-banners.service';
import { BannerDto } from '../../data-access/talabat.models';
import { ImagePickerComponent } from '../../ui/image-picker/image-picker.component';

/** إضافة / تعديل بانر — الصورة مطلوبة في الإضافة بس */
@Component({
  selector: 'app-banner-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ImagePickerComponent],
  template: `
    <div class="backdrop" (click)="close()" aria-hidden="true"></div>
    <form class="dialog ui-scope" style="--dialog-w: 600px" role="dialog" aria-modal="true" aria-labelledby="bn-title"
      [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <header class="head">
        <div>
          <h2 id="bn-title" class="title">{{ banner() ? 'تعديل بانر' : 'إضافة بانر' }}</h2>
          <p class="sub">بيظهر كـ slider في الصفحة الرئيسية لأبلكيشن العميل</p>
        </div>
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--icon" aria-label="إغلاق" (click)="close()">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <div class="body">
        <div class="ui-field">
          <span class="ui-label">الصورة @if (!banner()) { <span class="req">*</span> }</span>
          <app-image-picker [currentUrl]="banner()?.imageUrl" aspect="16 / 7" label="صورة البانر"
            recommendation="المقاس المناسب تقريبًا 1200×525" [invalid]="imageMissing()"
            (fileChange)="onImage($event)"></app-image-picker>
          <div class="field-err" aria-live="polite">
            @if (imageMissing()) { اختر صورة للبانر }
          </div>
        </div>

        <div class="ui-field">
          <label class="ui-label" for="bn-name">العنوان</label>
          <input #titleInput id="bn-name" class="ui-input" formControlName="title" maxlength="200"
            placeholder="مثال: خصم 20٪ على أول طلب" [attr.aria-invalid]="invalid('title')" />
          <div class="field-err" aria-live="polite">
            @if (invalid('title')) { أدخل عنوان البانر (200 حرف بحد أقصى) }
          </div>
        </div>

        <div class="grid-2">
          <div class="ui-field">
            <label class="ui-label" for="bn-order">الترتيب <span class="ui-muted">(الأصغر يظهر أولًا)</span></label>
            <input id="bn-order" type="number" min="0" max="10000" step="1" inputmode="numeric" class="ui-input ltr-input"
              formControlName="sortOrder" [attr.aria-invalid]="invalid('sortOrder')" />
            <div class="field-err" aria-live="polite">
              @if (invalid('sortOrder')) { رقم صحيح من 0 إلى 10000 }
            </div>
          </div>
          <div class="ui-field">
            <span class="ui-label" aria-hidden="true">&nbsp;</span>
            <label class="switch-row">
              <input type="checkbox" role="switch" class="switch-input" formControlName="isActive" />
              <span class="switch-text">ظاهر في الأبلكيشن</span>
            </label>
          </div>
        </div>

        @if (serverError()) {
          <div class="server-err" role="alert">
            <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> <span>{{ serverError() }}</span>
          </div>
        }
      </div>

      <footer class="foot">
        <button type="button" class="ui-btn" (click)="close()" [disabled]="submitting()">إلغاء</button>
        <button type="submit" class="ui-btn ui-btn--primary" [disabled]="submitting()">
          @if (submitting()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          {{ banner() ? 'حفظ التعديلات' : 'إضافة البانر' }}
        </button>
      </footer>
    </form>
  `,
  styleUrls: ['../../ui/dialog.scss'],
  styles: [`.req { color: var(--c-danger); }`],
})
export class BannerDialogComponent implements OnInit {
  private readonly api = inject(TalabatAdminBannersService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly banner = input<BannerDto | null>(null);
  readonly nextSortOrder = input(0);
  readonly closed = output<void>();
  readonly saved = output<void>();

  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  readonly submitting = signal(false);
  readonly serverError = signal('');
  readonly image = signal<File | null>(null);
  readonly attempted = signal(false);

  readonly imageMissing = computed(() => this.attempted() && !this.banner() && !this.image());

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    sortOrder: this.fb.nonNullable.control<number>(0, [
      Validators.required,
      Validators.min(0),
      Validators.max(10000),
      Validators.pattern(/^\d+$/),
    ]),
    isActive: [true],
  });

  constructor() {
    afterNextRender(() => this.titleInput()?.nativeElement.focus());
  }

  ngOnInit(): void {
    const b = this.banner();
    if (b) this.form.patchValue({ title: b.title, sortOrder: b.sortOrder, isActive: b.isActive });
    else this.form.patchValue({ sortOrder: this.nextSortOrder() });
  }

  onImage(file: File | null): void {
    this.image.set(file);
    this.serverError.set('');
  }

  submit(): void {
    this.attempted.set(true);
    this.form.markAllAsTouched();
    const title = this.form.controls.title.value.trim();
    if (!title) this.form.controls.title.setValue('');
    if (this.form.invalid || this.imageMissing() || this.submitting()) return;

    const v = this.form.getRawValue();
    const body = { title, sortOrder: Number(v.sortOrder), isActive: v.isActive, image: this.image() };
    const b = this.banner();
    const req$ = b ? this.api.updateBanner(b.id, body) : this.api.createBanner(body);

    this.submitting.set(true);
    this.serverError.set('');
    req$.subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || (b ? 'تم حفظ البانر' : 'تمت إضافة البانر'));
        this.saved.emit();
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر حفظ البانر'));
      },
    });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }

  invalid(name: 'title' | 'sortOrder'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }
}
