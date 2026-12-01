import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AlertService } from './core/services/alert.service';
import { ThemeService } from './core/services/theme.service';
import { AccountService } from './features/accounts/account.service';
import { AuthService } from './features/auth/auth.service';
import { CatalogService } from './features/catalog/catalog.service';
import { HistoryService } from './features/history/history.service';
import { AppIconComponent } from './shared/icon/icon.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, AppIconComponent],
  template: `
    @if (authService.isAuthenticated()) {
      <header style="background:var(--surface-dark);border-bottom:1px solid var(--border-dark);position:sticky;top:0;z-index:100;">
        <div style="max-width:1180px;margin:0 auto;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;">
            <a routerLink="/catalogo" style="display:inline-flex;align-items:center;gap:10px;font-weight:800;color:var(--text-primary);font-size:1.05rem;text-decoration:none;">
              <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-800 text-white dark:bg-violet-600">
                <app-icon name="landmark" [size]="18" />
              </span>
              <span>GestoPago Banco Digital</span>
            </a>
            <nav style="display:flex;gap:8px;flex-wrap:wrap;">
              <a
                routerLink="/catalogo"
                routerLinkActive="active-nav"
                class="nav-link"
              >
                <app-icon name="grid" [size]="17" />
                <span>Catálogo</span>
              </a>
              <a
                routerLink="/historial"
                routerLinkActive="active-nav"
                class="nav-link"
              >
                <app-icon name="clock" [size]="17" />
                <span>Historial</span>
              </a>
              <a
                routerLink="/perfil"
                routerLinkActive="active-nav"
                class="nav-link"
              >
                <app-icon name="user" [size]="17" />
                <span>Perfil</span>
              </a>
              <a
                routerLink="/seguridad"
                routerLinkActive="active-nav"
                class="nav-link"
              >
                <app-icon name="shield" [size]="17" />
                <span>Seguridad</span>
              </a>
            </nav>
          </div>

          <div style="display:flex;align-items:center;gap:10px;">
            <button
              type="button"
              class="btn btn-outline"
              style="padding:7px 10px;"
              [attr.aria-label]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              [title]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              (click)="themeService.toggle()"
            >
              <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="18" />
            </button>
            <button type="button" class="btn btn-outline" style="padding:7px 14px;font-size:0.86rem;" (click)="cerrarSesion()">
              <app-icon name="logout" [size]="16" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>
    }

    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .nav-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 14px;
      border-radius: 8px;
      color: var(--text-secondary);
      font-weight: 600;
      font-size: 0.92rem;
      text-decoration: none;
    }
    .nav-link:hover {
      background: var(--primary-soft);
      color: var(--primary-light);
    }
    .active-nav {
      background: var(--primary-soft);
      color: var(--primary-light);
    }
  `,
})
export class App implements OnInit {
  readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);
  private readonly alert = inject(AlertService);
  private readonly accountService = inject(AccountService);
  private readonly catalogService = inject(CatalogService);
  private readonly historyService = inject(HistoryService);

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      void this.authService.verifySession();
    }
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    if (this.authService.isAuthenticated()) {
      void this.authService.verifySession();
    }
  }

  async cerrarSesion(): Promise<void> {
    const confirmed = await this.alert.confirm({
      icon: 'warning',
      title: '¿Cerrar sesión?',
      text: 'Se finalizará tu sesión activa en este navegador.',
      confirmText: 'Sí, cerrar sesión',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (!confirmed) return;

    this.accountService.reset();
    this.catalogService.clearCache();
    this.historyService.reset();
    await this.authService.logout();
    void this.alert.toast('info', 'Sesión cerrada correctamente');
  }
}
