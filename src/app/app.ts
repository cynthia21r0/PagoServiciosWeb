import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AlertService } from './core/services/alert.service';
import { AccountService } from './features/accounts/account.service';
import { AuthService } from './features/auth/auth.service';
import { CatalogService } from './features/catalog/catalog.service';
import { HistoryService } from './features/history/history.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (authService.isAuthenticated()) {
      <header style="background:var(--surface-dark);border-bottom:1px solid var(--border-dark);position:sticky;top:0;z-index:100;">
        <div style="max-width:1180px;margin:0 auto;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;">
            <a routerLink="/catalogo" style="font-weight:800;letter-spacing:0.8px;color:var(--primary-light);font-size:1.05rem;text-decoration:none;">
              GESTOPAGO BANK
            </a>
            <nav style="display:flex;gap:8px;flex-wrap:wrap;">
              <a
                routerLink="/catalogo"
                routerLinkActive="active-nav"
                class="nav-link"
              >Catálogo</a>
              <a
                routerLink="/historial"
                routerLinkActive="active-nav"
                class="nav-link"
              >Historial</a>
              <a
                routerLink="/seguridad"
                routerLinkActive="active-nav"
                class="nav-link"
              >Seguridad</a>
            </nav>
          </div>

          <div style="display:flex;align-items:center;gap:12px;">
            <span style="font-size:0.84rem;color:var(--text-secondary);">
              {{ authService.session()?.email }}
            </span>
            <button type="button" class="btn btn-outline" style="padding:7px 14px;font-size:0.82rem;" (click)="cerrarSesion()">
              Cerrar sesión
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
      padding: 7px 14px;
      border-radius: 8px;
      color: var(--text-secondary);
      font-weight: 600;
      font-size: 0.9rem;
      text-decoration: none;
    }
    .nav-link:hover {
      background: #f5f3ff;
      color: var(--primary);
    }
    .active-nav {
      background: #ede9fe;
      color: var(--primary);
    }
  `,
})
export class App implements OnInit {
  readonly authService = inject(AuthService);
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
