import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { StateViewComponent } from '../../../shared/ui/state-view/state-view.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { extractErrorMessage } from '../../../shared/utils/http-error';
import { TalabatAdminPlatformSettingsService } from '../../data-access/talabat-admin-platform-settings.service';
import { PlatformSettingsDto, PlatformSettingsForm } from '../../data-access/talabat.models';
import { formatDate } from '../../utils/talabat-format';

type FieldName = 'freelanceBaseDeliveryFee' | 'freelanceDeliveryFeePerKm' | 'freelanceFreeDeliveryThreshold' | 'freelanceCommissionPercent';

/** تسعير توصيل الدليفري الحر وعمولة المنصة من التوصيل (إعدادات مركزية للأدمن) */
@Component({
  selector: 'app-talabat-platform-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, StateViewComponent],
  templateUrl: './talabat-platform-settings.component.html',
  styleUrl: './talabat-platform-settings.component.scss',
})
export class TalabatPlatformSettingsComponent implements OnInit {
  private readonly api = inject(TalabatAdminPlatformSettingsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  /** null = لسه بنحمّل أول مرة */
  readonly loaded = signal<PlatformSettingsDto | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);

  // القيم بتبدأ null لحد ما نحمّل الإعدادات؛ Validators بتضمن إنها اترِجعت قبل الحفظ
  readonly form = this.fb.group({
    freelanceBaseDeliveryFee: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    freelanceDeliveryFeePerKm: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    // اختياري — فاضي = null = مفيش توصيل مجاني
    freelanceFreeDeliveryThreshold: this.fb.control<number | null>(null, [Validators.min(0)]),
    freelanceCommissionPercent: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(100),
    ]),
  });

  /** يتتبّع أي تعديل عشان نفعّل زر الحفظ ونحذّر قبل الخروج */
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly dirty = computed(() => {
    const saved = this.loaded();
    if (!saved) return false;
    const v = this.formValue();
    return (
      num(v.freelanceBaseDeliveryFee) !== saved.freelanceBaseDeliveryFee ||
      num(v.freelanceDeliveryFeePerKm) !== saved.freelanceDeliveryFeePerKm ||
      nullableNum(v.freelanceFreeDeliveryThreshold) !== saved.freelanceFreeDeliveryThreshold ||
      num(v.freelanceCommissionPercent) !== saved.freelanceCommissionPercent
    );
  });

  readonly updatedLabel = computed(() => {
    const at = this.loaded()?.updatedAt;
    return at ? formatDate(at, 'datetime') : '';
  });

  /** معاينة مباشرة لمعادلة سعر التوصيل (للتوضيح بس — الباك-إند هو اللي بيحسب) */
  readonly previewExample = computed(() => {
    const v = this.formValue();
    const base = num(v.freelanceBaseDeliveryFee);
    const perKm = num(v.freelanceDeliveryFeePerKm);
    const km = 3;
    return { km, total: base + perKm * km };
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getSettings().subscribe({
      next: (settings) => {
        this.loading.set(false);
        this.applySettings(settings);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(extractErrorMessage(err, 'تعذّر تحميل إعدادات التسعير'));
      },
    });
  }

  /** يرجّع الفورم لآخر قيم محفوظة */
  reset(): void {
    const saved = this.loaded();
    if (saved) this.applySettings(saved);
  }

  private applySettings(settings: PlatformSettingsDto): void {
    this.loaded.set(settings);
    this.form.reset({
      freelanceBaseDeliveryFee: settings.freelanceBaseDeliveryFee,
      freelanceDeliveryFeePerKm: settings.freelanceDeliveryFeePerKm,
      freelanceFreeDeliveryThreshold: settings.freelanceFreeDeliveryThreshold,
      freelanceCommissionPercent: settings.freelanceCommissionPercent,
    });
  }

  invalid(name: FieldName): boolean {
    const c = this.form.controls[name];
    return c.touched && c.invalid;
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving() || !this.dirty()) return;

    const v = this.form.getRawValue();
    const payload: PlatformSettingsForm = {
      freelanceBaseDeliveryFee: num(v.freelanceBaseDeliveryFee),
      freelanceDeliveryFeePerKm: num(v.freelanceDeliveryFeePerKm),
      // فاضي ⇒ null (مش 0) = مفيش توصيل مجاني
      freelanceFreeDeliveryThreshold: nullableNum(v.freelanceFreeDeliveryThreshold),
      freelanceCommissionPercent: num(v.freelanceCommissionPercent),
    };

    this.saving.set(true);
    this.api.updateSettings(payload).subscribe({
      next: (r) => {
        this.saving.set(false);
        this.applySettings(r.data);
        this.toast.success(r?.message || 'تم حفظ إعدادات تسعير الدليفري الحر');
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(extractErrorMessage(err, 'تعذّر حفظ إعدادات التسعير'));
      },
    });
  }
}

/** رقم مطلوب: الفاضي/null يتعامل كـ 0 */
function num(value: number | null | undefined): number {
  return value === null || value === undefined || Number.isNaN(value) ? 0 : value;
}

/** رقم اختياري: الفاضي/null يفضل null */
function nullableNum(value: number | null | undefined): number | null {
  return value === null || value === undefined || (value as unknown) === '' || Number.isNaN(value) ? null : value;
}
