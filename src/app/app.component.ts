import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterOutlet } from '@angular/router';
import { NgwWowService } from 'ngx-wow';
import { take } from 'rxjs/operators';
import { CommandPaletteComponent } from './layout/command-palette/command-palette.component';
import { HeaderComponent } from './layout/header/header.component';
import { LayoutService } from './layout/layout.service';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { AuthService } from './services/auth.service';
import { ConfirmDialogComponent } from './shared/ui/confirm-dialog/confirm-dialog.component';
import { ToastComponent } from './shared/ui/toast/toast.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    SidebarComponent,
    HeaderComponent,
    ToastComponent,
    ConfirmDialogComponent,
    CommandPaletteComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly layout = inject(LayoutService);

  readonly isLoggedIn = toSignal(this.authService.isLoggedIn$, { initialValue: false });

  constructor() {
    inject(NgwWowService).init();
    this.checkAuth();
  }

  private checkAuth(): void {
    this.authService.isLoggedIn$.pipe(take(1)).subscribe((isLoggedIn) => {
      if (!isLoggedIn) {
        this.authService.logout();
        this.router.navigate(['/login']);
      }
    });
  }
}
