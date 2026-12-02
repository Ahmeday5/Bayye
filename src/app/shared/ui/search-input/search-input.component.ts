import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

/** حقل بحث بـ debounce وزر مسح — بيبعت القيمة بعد توقف الكتابة */
@Component({
  selector: 'app-search-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search">
      <i class="fa-solid fa-magnifying-glass search-icon" aria-hidden="true"></i>
      <input type="search" class="ui-input search-input" [placeholder]="placeholder()"
        [attr.aria-label]="placeholder()" [value]="text()" (input)="onInput($event)"
        (keydown.enter)="flush()" />
      @if (text()) {
        <button type="button" class="search-clear" aria-label="مسح البحث" (click)="clear()">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      }
    </div>
  `,
  styles: [
    `
      .search { position: relative; }
      .search-icon {
        position: absolute;
        inset-inline-start: 12px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--c-text-3);
        font-size: 13px;
        pointer-events: none;
      }
      .search-input { padding-inline-start: 36px; padding-inline-end: 36px; }
      .search-input::-webkit-search-cancel-button { display: none; }
      .search-clear {
        position: absolute;
        inset-inline-end: 6px;
        top: 50%;
        transform: translateY(-50%);
        width: 26px;
        height: 26px;
        border: 0;
        border-radius: var(--radius-xs);
        background: transparent;
        color: var(--c-text-3);
        cursor: pointer;
      }
      .search-clear:hover { background: var(--c-neutral-bg); color: var(--c-text); }
    `,
  ],
})
export class SearchInputComponent implements OnInit {
  readonly value = input('');
  readonly placeholder = input('بحث...');
  readonly debounce = input(400);
  readonly search = output<string>();

  readonly text = signal('');
  private readonly input$ = new Subject<string>();
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // مزامنة القيمة الخارجية (مثلًا من الـ URL)
    effect(() => this.text.set(this.value()), { allowSignalWrites: true });
  }

  ngOnInit(): void {
    this.input$
      .pipe(debounceTime(this.debounce()), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((v) => this.search.emit(v.trim()));
  }

  onInput(event: Event): void {
    const v = (event.target as HTMLInputElement).value;
    this.text.set(v);
    this.input$.next(v);
  }

  flush(): void {
    this.search.emit(this.text().trim());
  }

  clear(): void {
    this.text.set('');
    this.input$.next('');
    this.search.emit('');
  }
}
