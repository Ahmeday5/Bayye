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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminCategoriesService } from '../../data-access/talabat-admin-categories.service';
import { ApiResponse, MainCategoryDto, SubCategoryDto } from '../../data-access/talabat.models';
import { ImagePickerComponent } from '../../ui/image-picker/image-picker.component';
import { CATEGORY_FLAGS, CategoryFlagKey } from '../../utils/talabat-labels';

export type CategoryDialogTarget =
  | { kind: 'main'; item: MainCategoryDto | null; nextSortOrder: number }
  | { kind: 'sub'; parent: MainCategoryDto; item: SubCategoryDto | null; nextSortOrder: number };

/** إضافة / تعديل قسم رئيسي أو فرعي (multipart) */
@Component({
  selector: 'app-category-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ImagePickerComponent],
  templateUrl: './category-dialog.component.html',
  styleUrls: ['../../ui/dialog.scss', './category-dialog.component.scss'],
})
export class CategoryDialogComponent implements OnInit {
  private readonly api = inject(TalabatAdminCategoriesService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly target = input.required<CategoryDialogTarget>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  readonly flags = CATEGORY_FLAGS;
  readonly submitting = signal(false);
  readonly serverError = signal('');
  readonly image = signal<File | null>(null);

  readonly form = this.fb.nonNullable.group({
    nameAr: ['', [Validators.required, Validators.maxLength(150)]],
    nameEn: ['', [Validators.required, Validators.maxLength(150)]],
    sortOrder: this.fb.nonNullable.control<number>(0, [
      Validators.required,
      Validators.min(0),
      Validators.max(10000),
      Validators.pattern(/^\d+$/),
    ]),
    isActive: [true],
    hasFoodDetails: [false],
    hasRetailDetails: [false],
    hasPharmacyDetails: [false],
    trackStock: [false],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly isMain = computed(() => this.target().kind === 'main');
  readonly isEdit = computed(() => !!this.target().item);
  readonly currentImage = computed(() => this.target().item?.imageUrl ?? null);

  readonly titleText = computed(() => {
    const t = this.target();
    const what = t.kind === 'main' ? 'قسم رئيسي' : 'قسم فرعي';
    return t.item ? `تعديل ${what}` : `إضافة ${what}`;
  });

  readonly subtitle = computed(() => {
    const t = this.target();
    if (t.kind === 'sub') return `داخل قسم ${t.parent.nameAr}`;
    return t.item ? t.item.nameAr : 'القسم بيحدد شكل فورم المنتجات لكل محلاته';
  });

  /** في التعديل: الأعلام اتغيرت والقسم عليه محلات → تحذير أقوى */
  readonly flagsChanged = computed(() => {
    const t = this.target();
    if (t.kind !== 'main' || !t.item) return false;
    const v = this.value();
    return this.flags.some((f) => !!v[f.key] !== !!t.item![f.key]);
  });

  constructor() {
    afterNextRender(() => this.nameInput()?.nativeElement.focus());
  }

  ngOnInit(): void {
    const t = this.target();
    if (t.item) {
      this.form.patchValue({
        nameAr: t.item.nameAr,
        nameEn: t.item.nameEn,
        sortOrder: t.item.sortOrder,
        isActive: t.item.isActive,
      });
      if (t.kind === 'main') {
        const m = t.item;
        this.form.patchValue({
          hasFoodDetails: m.hasFoodDetails,
          hasRetailDetails: m.hasRetailDetails,
          hasPharmacyDetails: m.hasPharmacyDetails,
          trackStock: m.trackStock,
        });
      }
    } else {
      this.form.patchValue({ sortOrder: t.nextSortOrder });
    }
  }

  flagControl(key: CategoryFlagKey) {
    return this.form.controls[key];
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    const v = this.form.getRawValue();
    const base = {
      nameAr: v.nameAr.trim(),
      nameEn: v.nameEn.trim(),
      sortOrder: Number(v.sortOrder),
      isActive: v.isActive,
      image: this.image(),
    };
    if (!base.nameAr || !base.nameEn) {
      this.form.patchValue({ nameAr: base.nameAr, nameEn: base.nameEn });
      return;
    }

    const t = this.target();
    let req$: Observable<ApiResponse<unknown>>;
    if (t.kind === 'main') {
      const form = {
        ...base,
        hasFoodDetails: v.hasFoodDetails,
        hasRetailDetails: v.hasRetailDetails,
        hasPharmacyDetails: v.hasPharmacyDetails,
        trackStock: v.trackStock,
      };
      req$ = t.item ? this.api.updateMainCategory(t.item.id, form) : this.api.createMainCategory(form);
    } else {
      req$ = t.item ? this.api.updateSubCategory(t.item.id, base) : this.api.createSubCategory(t.parent.id, base);
    }

    this.submitting.set(true);
    this.serverError.set('');
    req$.subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r?.message || (t.item ? 'تم حفظ التعديلات' : 'تمت إضافة القسم'));
        this.saved.emit();
      },
      error: (err) => {
        this.submitting.set(false);
        this.serverError.set(extractErrorMessage(err, 'تعذّر حفظ القسم'));
      },
    });
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.submitting()) this.closed.emit();
  }

  invalid(name: 'nameAr' | 'nameEn' | 'sortOrder'): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }
}
