import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { BackendValidators } from '../../../core/validators/backend.validators';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-[#f7f6fa] px-4 py-8">
      <div class="w-full max-w-md">
        <div class="mb-6 flex items-center gap-3">
          <span
            class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-violet-800 text-base font-bold text-white"
          >
            G
          </span>
          <div>
            <div class="text-lg font-bold tracking-tight text-zinc-900">GestoPago Bank</div>
            <div class="text-xs text-zinc-500">Portal Web de Comercio Digital</div>
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-7">
          <h1 class="text-xl font-bold text-zinc-900">Iniciar sesión</h1>
          <p class="mt-1 mb-5 text-sm text-zinc-600">
            Usa las mismas credenciales de tu app móvil. Solo se permite una sesión activa a la vez.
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
                (blur)="trimCorreo()"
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

            <button
              type="submit"
              class="btn btn-primary btn-block"
              [disabled]="form.invalid || loading()"
            >
              @if (loading()) {
                <span class="spinner"></span> Validando...
              } @else {
                Continuar a verificación 2FA
              }
            </button>
          </form>

          <div class="mt-5 text-center text-sm text-zinc-600">
            ¿Aún no tienes cuenta?
            <a routerLink="/registro" class="font-semibold text-violet-800 hover:underline">
              Crear cuenta
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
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

  trimCorreo(): void {
    const trimmed = this.form.controls.correo.value.trim().toLowerCase();
    if (trimmed !== this.form.controls.correo.value) {
      this.form.controls.correo.setValue(trimmed);
    }
  }

  async submit(): Promise<void> {
    this.trimCorreo();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) {
      const msg = 'Revisa tu correo electrónico y contraseña antes de continuar.';
      this.errorMessage.set(msg);
      void this.alert.warning('Datos incompletos', msg);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const { correo, password } = this.form.getRawValue();
      await this.authService.login(correo, password);
      void this.alert.toast('info', 'Credenciales válidas. Completa tu verificación 2FA.');
      await this.router.navigate(['/2fa']);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No fue posible iniciar sesión.';
      this.errorMessage.set(msg);
      await this.alert.error('No se pudo iniciar sesión', msg);
    } finally {
      this.loading.set(false);
    }
  }
}
