import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';

const APP_NAME = 'بيّاع';

/**
 * عنوان تبويب المتصفح من الـ breadcrumbs:
 * "مراجعة المحل · المحلات · طلبات | بيّاع"
 */
@Injectable()
export class AppTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const explicit = this.buildTitle(snapshot);
    const labels: string[] = [];
    let route: ActivatedRouteSnapshot | null = snapshot.root;
    while (route) {
      const label = route.routeConfig?.data?.['breadcrumb'];
      if (typeof label === 'string' && label && labels[labels.length - 1] !== label) labels.push(label);
      route = route.firstChild;
    }
    const page = explicit ?? labels.reverse().slice(0, 3).join(' · ');
    this.title.setTitle(page ? `${page} | ${APP_NAME}` : APP_NAME);
  }
}
