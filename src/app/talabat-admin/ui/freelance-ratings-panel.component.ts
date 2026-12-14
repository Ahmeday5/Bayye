import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { PagerComponent } from '../../shared/ui/pager/pager.component';
import { StateViewComponent } from '../../shared/ui/state-view/state-view.component';
import { extractErrorMessage } from '../../shared/utils/http-error';
import { TalabatAdminFreelanceDriversService } from '../data-access/talabat-admin-freelance-drivers.service';
import { FreelanceRatingDto, PagedResult } from '../data-access/talabat.models';
import { TalabatDatePipe } from '../utils/talabat.pipes';
import { StarRatingComponent } from './star-rating.component';

const PAGE_SIZE = 5;

/** تقييمات العملاء للدليفري الحر (paged) + المتوسط في الهيدر */
@Component({
  selector: 'app-freelance-ratings-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PagerComponent, StateViewComponent, StarRatingComponent, TalabatDatePipe],
  template: `
    <section class="ui-card" aria-labelledby="fr-title">
      <div class="ui-card__header">
        <div>
          <h3 id="fr-title" class="ui-card__title"><i class="fa-solid fa-star" aria-hidden="true"></i> تقييمات العملاء</h3>
          <p class="ui-card__subtitle">
            <app-star-rating [value]="average()" [count]="count()" emptyText="لسه مفيش تقييمات"></app-star-rating>
          </p>
        </div>
      </div>

      @if (loading() && result()) {
        <div class="ui-progress" aria-hidden="true"></div>
      }

      @if (loading() && !result()) {
        <div class="ui-card__body">
          @for (i of [1, 2, 3]; track i) {
            <span class="ui-skeleton sk" [style.width.%]="90 - i * 12"></span>
          }
        </div>
      } @else if (error() && !result()) {
        <app-state-view type="error" [compact]="true" title="تعذّر تحميل التقييمات" [description]="error()" (retry)="load()"></app-state-view>
      } @else if (!result()?.items?.length) {
        <app-state-view [compact]="true" icon="fa-regular fa-star" title="لا توجد تقييمات بعد"></app-state-view>
      } @else {
        <ul class="list">
          @for (r of result()!.items; track r.orderId) {
            <li class="item">
              <div class="item-head">
                <app-star-rating [value]="r.rating" [showValue]="false"></app-star-rating>
                <span class="ui-strong">{{ r.clientName || 'عميل' }}</span>
                <a class="ui-link ui-ltr small" [routerLink]="['/admin/talabat/orders', r.orderId]">#{{ r.orderId }}</a>
                <span class="when" [title]="r.ratedAt | tDate">{{ r.ratedAt | tDate: 'relative' }}</span>
              </div>
              @if (r.comment) {
                <p class="comment">{{ r.comment }}</p>
              }
            </li>
          }
        </ul>
        @if (result(); as p) {
          <app-pager [page]="p.page" [pageSize]="p.pageSize" [total]="p.totalItems" [totalPages]="p.totalPages"
            (pageChange)="load($event)"></app-pager>
        }
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .sk { display: block; margin-bottom: 10px; }
      .list { margin: 0; padding: 0; list-style: none; }
      .item { padding: 14px 20px; border-bottom: 1px solid var(--c-border); }
      .item:last-child { border-bottom: 0; }
      .item-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 14px; }
      .when { margin-inline-start: auto; color: var(--c-text-3); font-size: 12px; }
      .comment { margin: 6px 0 0; color: var(--c-text-2); font-size: 14px; white-space: pre-line; }
    `,
  ],
})
export class FreelanceRatingsPanelComponent implements OnInit {
  private readonly api = inject(TalabatAdminFreelanceDriversService);

  readonly driverId = input.required<number>();
  readonly average = input<number | null | undefined>(null);
  readonly count = input<number>(0);

  readonly result = signal<PagedResult<FreelanceRatingDto> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  private sub?: Subscription;

  ngOnInit(): void {
    this.load(1);
  }

  load(page = this.result()?.page ?? 1): void {
    this.sub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.sub = this.api.getRatings(this.driverId(), page, PAGE_SIZE).subscribe({
      next: (r) => {
        this.result.set(r);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'تعذّر تحميل التقييمات'));
        this.loading.set(false);
      },
    });
  }
}
