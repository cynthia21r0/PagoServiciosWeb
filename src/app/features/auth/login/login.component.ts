import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../../core/models/api-error.model';
import { BackendValidators } from '../../../core/validators/backend.validators';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-shell">
      <div style="width:100%;max-width:440px;">
        <div style="text-align:center;margin-bottom:24px;">
          <div style="display:inline-flex;padding:14px 18px;border-radius:16px;background:rgba(14,165,233,0.14);border:1px solid rgba(14,165,233,0.35);color:var(--primary-light);font-weight:800;font-size:1.25rem;letter-spacing:1px;">
            GESTOPAGO BANK
          </div>
          <p style="color:var(--text-secondary);margin:10px 0 0;font-size:0.9rem;">
            Portal Web Corporativo de Comercio Digital
          </p>
        </div>

        <div class="card">
          <h1 style="margin:0 0 6px;font-size:1.3rem;">Iniciar sesión</h1>
          <p style="margin:0 0 20px;color:var(--text-secondary);font-size:0.84rem;">
            Usa las mismas credenciales de tu app móvil. El servidor garantiza una sola sesión activa simultáneamente.
          </p>

          @if (authService.sessionAlert(); as alertMsg) {
            <div class="alert alert-warning">{{ alertMsg }}</div>
          }

          @if (errorMessage(); as err) {
            <div class="alert alert-error">{{ err }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="form-group">
              <label for="correo">Correo electrónico *</label>
              <input
                id="correo"
                type="email"
                maxlength="100"
                class="form-control"
                formControlName="correo"
                autocomplete="email"
                placeholder="usuario@correo.com"
                [class.is-invalid]="showError('correo')"
                [class.is-valid]="showValid('correo')"
              />
              @if (showError('correo')) {
                <span class="field-error">{{ getError('correo') }}</span>
              }
            </div>

            <div class="form-group">
              <label for="password">Contraseña *</label>
              <div class="input-row">
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  maxlength="72"
                  class="form-control"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="Ingresa tu contraseña"
                  [class.is-invalid]="showError('password')"
                  [class.is-valid]="showValid('password')"
                />
                <button
                  type="button"
                  class="btn btn-outline"
                  style="padding:10px 12px;font-size:0.8rem;"
                  (click)="showPassword.set(!showPassword())"
                >
                  {{ showPassword() ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              @if (showError('password')) {
                <span class="field-error">{{ getError('password') }}</span>
              }
            </div>

            <button type="submit" class="btn btn-primary btn-block" [disabled]="loading()">
              @if (loading()) {
                <span class="spinner"></span> Validando...
              } @else {
                Continuar a verificación 2FA
              }
            </button>
          </form>

          <div style="text-align:center;margin-top:18px;font-size:0.88rem;">
            <span style="color:var(--text-secondary);">¿Aún no tienes cuenta? </span>
            <a routerLink="/registro">Crear cuenta</a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    correo: ['', [BackendValidators.email()]],
    password: ['', [BackendValidators.loginPassword()]],
  });

  showError(name: 'correo' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showValid(name: 'correo' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.valid && (c.dirty || c.touched);
  }

  getError(name: 'correo' | 'password'): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls[name]);
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) {
      this.errorMessage.set('Revisa tu correo electrónico y contraseña antes de continuar.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const { correo, password } = this.form.getRawValue();
      await this.authService.login(correo, password);
      await this.router.navigate(['/2fa']);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'No fue posible iniciar sesión.'
      );
    } finally {
      this.loading.set(false);
    }
  }
}
