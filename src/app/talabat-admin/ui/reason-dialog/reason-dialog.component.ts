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
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';

/**
 * نافذة إدخال سبب (رفض / إيقاف ...) — UI بس:
 * بتبعت السبب في (confirmed) والأب هو اللي بينادي الـ API ويقفلها بعد النجاح
 * (لو فشل بتفضل مفتوحة بنفس السبب المكتوب عشان يقدر يعيد المحاولة).
 */
@Component({
  selector: 'app-reason-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  styleUrls: ['../dialog.scss'],
  styles: [
    `
      .dialog { --dialog-w: 480px; }
      .reason { min-height: 110px; resize: vertical; }
      .counter { margin-inline-start: auto; color: var(--c-text-3); font-size: 12px; }
      .counter.is-over { color: var(--c-danger); font-weight: 700; }
      .meta-row { display: flex; align-items: flex-start; gap: 8px; }
    `,
  ],
  template: `
    <div class="backdrop" (click)="close()" aria-hidden="true"></div>
    <form class="dialog ui-scope" role="dialog" aria-modal="true" aria-labelledby="rd-title"
      [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <header class="head">
        <div>
          <h2 id="rd-title" class="title">{{ title() }}</h2>
          @if (subtitle()) {
            <p class="sub">{{ subtitle() }}</p>
          }
        </div>
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--icon" aria-label="إغلاق" (click)="close()" [disabled]="busy()">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <div class="body">
        @if (note()) {
          <div class="warn-box"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> {{ note() }}</div>
        }

        <div class="ui-field">
          <label class="ui-label" for="rd-reason">
            {{ label() }}
            @if (!required()) {
              <span class="ui-muted">(اختياري)</span>
            }
          </label>
          <textarea #reasonInput id="rd-reason" class="ui-input reason" rows="4" formControlName="reason"
            [attr.maxlength]="maxLength()" [placeholder]="placeholder()"
            [attr.aria-invalid]="showRequiredError()" aria-describedby="rd-reason-err"></textarea>
          <div class="meta-row">
            <div id="rd-reason-err" class="field-err" aria-live="polite">
              @if (showRequiredError()) {
                اكتب السبب
              }
            </div>
            <span class="counter ui-ltr" [class.is-over]="length() > maxLength()">{{ length() }} / {{ maxLength() }}</span>
          </div>
        </div>
      </div>

      <footer class="foot">
        <button type="button" class="ui-btn" (click)="close()" [disabled]="busy()">تراجع</button>
        <button type="submit" class="ui-btn" [class.ui-btn--danger]="tone() === 'danger'" [class.ui-btn--primary]="tone() === 'primary'"
          [disabled]="busy()">
          @if (busy()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          {{ confirmText() }}
        </button>
      </footer>
    </form>
  `,
})
export class ReasonDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly label = input('السبب');
  readonly placeholder = input('');
  /** ملاحظة توضيحية فوق الحقل */
  readonly note = input('');
  readonly required = input(false);
  readonly maxLength = input(500);
  readonly confirmText = input('تأكيد');
  readonly tone = input<'danger' | 'primary'>('danger');
  readonly busy = input(false);

  /** السبب بعد trim ('' لو اختياري ومتسابش فاضي) */
  readonly confirmed = output<string>();
  readonly closed = output<void>();

  private readonly reasonInput = viewChild<ElementRef<HTMLTextAreaElement>>('reasonInput');

  readonly form = this.fb.nonNullable.group({ reason: '' });
  private readonly reason = toSignal(this.form.controls.reason.valueChanges, { initialValue: '' });
  readonly length = computed(() => this.reason().trim().length);

  constructor() {
    afterNextRender(() => this.reasonInput()?.nativeElement.focus());
  }

  ngOnInit(): void {
    // الـ validators بتعتمد على الـ inputs (required / maxLength)
    const validators: ValidatorFn[] = [Validators.maxLength(this.maxLength())];
    if (this.required()) validators.push(Validators.required, notBlank);
    this.form.controls.reason.setValidators(validators);
    this.form.controls.reason.updateValueAndValidity({ emitEvent: false });
  }

  showRequiredError(): boolean {
    const c = this.form.controls.reason;
    return c.touched && (c.hasError('required') || c.hasError('blank'));
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy() || this.length() > this.maxLength()) return;
    this.confirmed.emit(this.form.controls.reason.value.trim());
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.busy()) this.closed.emit();
  }
}

const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { blank: true } : null;
