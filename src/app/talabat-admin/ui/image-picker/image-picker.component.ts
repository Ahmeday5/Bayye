import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;

/** التحقق من الصورة قبل الرفع: jpg/jpeg/png/webp بحد أقصى 5 ميجا */
export function validateImage(file: File): string | null {
  if (!ALLOWED_EXT.test(file.name)) return 'الصورة لازم تكون jpg أو jpeg أو png أو webp';
  if (file.size > IMAGE_MAX_BYTES) return 'حجم الصورة أكبر من 5 ميجا';
  return null;
}

/**
 * اختيار صورة مع معاينة.
 * - currentUrl: الصورة الحالية (في التعديل) — لو المستخدم ما اختارش صورة جديدة، مش بنبعت حاجة وبتفضل زي ما هي.
 * - aspect: نسبة المعاينة (مثال '16 / 7' للبانرات).
 */
@Component({
  selector: 'app-image-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker" [class.is-invalid]="!!error() || invalid()">
      <label class="drop" [style.aspect-ratio]="aspect()" [class.has-image]="!!previewUrl()"
        (dragover)="$event.preventDefault()" (drop)="onDrop($event)">
        @if (previewUrl()) {
          <img [src]="previewUrl()" alt="معاينة الصورة" />
        } @else {
          <span class="empty">
            <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
            <span>اضغط أو اسحب صورة هنا</span>
            @if (recommendation()) {
              <small>{{ recommendation() }}</small>
            }
          </span>
        }
        <input type="file" class="ui-visually-hidden" [accept]="accept" (change)="onInput($event)"
          [attr.aria-label]="label()" />
      </label>
      <div class="meta">
        <span class="hint">
          @if (file()) {
            {{ file()!.name }} · {{ sizeLabel() }}
          } @else if (currentUrl()) {
            الصورة الحالية — اختر صورة جديدة لتغييرها
          } @else {
            jpg / png / webp — حتى 5 ميجا
          }
        </span>
        @if (file()) {
          <button type="button" class="link-btn" (click)="clear()">
            {{ currentUrl() ? 'الرجوع للصورة الحالية' : 'إزالة' }}
          </button>
        }
      </div>
      @if (error()) {
        <div class="err" role="alert">{{ error() }}</div>
      }
    </div>
  `,
  styles: [
    `
      .picker { display: flex; flex-direction: column; gap: 6px; }
      .drop {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 96px;
        border: 1.5px dashed var(--c-border-strong);
        border-radius: var(--radius-sm);
        background: var(--c-surface-2);
        overflow: hidden;
        cursor: pointer;
        transition: border-color 0.15s var(--ease);
        margin: 0;
      }
      .drop:hover, .drop:focus-within { border-color: var(--c-cat-1); }
      .drop:focus-within { box-shadow: var(--focus-ring); }
      .drop.has-image { border-style: solid; }
      .drop img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .is-invalid .drop { border-color: var(--c-danger); }
      .empty { display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--c-text-3); font-size: 13px; padding: 12px; text-align: center; }
      .empty i { font-size: 22px; }
      .empty small { font-size: 12px; }
      .meta { display: flex; justify-content: space-between; gap: 8px; align-items: center; }
      .hint { color: var(--c-text-3); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .link-btn { border: 0; background: none; padding: 0; color: var(--c-cat-1); font: 600 12px var(--font-ui); cursor: pointer; white-space: nowrap; }
      .link-btn:hover { text-decoration: underline; }
      .err { color: var(--c-danger); font-size: 12px; font-weight: 600; }
    `,
  ],
})
export class ImagePickerComponent {
  readonly currentUrl = input<string | null | undefined>(null);
  readonly aspect = input('1 / 1');
  readonly label = input('اختيار صورة');
  readonly recommendation = input('');
  /** لإظهار حالة الخطأ من الفورم (مثال: الصورة مطلوبة) */
  readonly invalid = input(false);
  readonly fileChange = output<File | null>();

  readonly accept = IMAGE_ACCEPT;
  readonly file = signal<File | null>(null);
  readonly error = signal('');
  private readonly objectUrl = signal<string | null>(null);

  readonly previewUrl = computed(() => this.objectUrl() ?? this.currentUrl() ?? null);
  readonly sizeLabel = computed(() => {
    const f = this.file();
    if (!f) return '';
    return f.size >= 1024 * 1024 ? `${(f.size / 1024 / 1024).toFixed(1)} ميجا` : `${Math.ceil(f.size / 1024)} كيلو`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revoke());
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = ''; // عشان اختيار نفس الملف تاني يشتغل
    if (f) this.pick(f);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    const f = event.dataTransfer?.files?.[0];
    if (f) this.pick(f);
  }

  clear(): void {
    this.revoke();
    this.file.set(null);
    this.error.set('');
    this.fileChange.emit(null);
  }

  private pick(f: File): void {
    const err = validateImage(f);
    if (err) {
      this.error.set(err);
      return;
    }
    this.revoke();
    this.error.set('');
    this.file.set(f);
    this.objectUrl.set(URL.createObjectURL(f));
    this.fileChange.emit(f);
  }

  private revoke(): void {
    const url = this.objectUrl();
    if (url) URL.revokeObjectURL(url);
    this.objectUrl.set(null);
  }
}
