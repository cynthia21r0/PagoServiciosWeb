import { CommonModule } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { ThemeService } from '../../../core/services/theme.service';
import {
  BackendValidators,
  evaluatePasswordChecklist,
} from '../../../core/validators/backend.validators';
import { AppIconComponent } from '../../../shared/icon/icon.component';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AppIconComponent],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-[#f7f6fa] px-4 py-8 dark:bg-[#0f0d16]">
      <div class="w-full max-w-md">
        <div class="mb-6 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span
              class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-800 text-white shadow-xs dark:bg-violet-600"
            >
              <app-icon name="key" [size]="22" />
            </span>
            <div>
              <div class="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Recuperar contraseña
              </div>
              <div class="text-sm text-zinc-500 dark:text-zinc-400">
                GestoPago Banco Digital
              </div>
            </div>
          </div>

          <button
            type="button"
            class="btn btn-outline"
            style="padding:9px 11px;"
            [attr.aria-label]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
            (click)="themeService.toggle()"
          >
            <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="19" />
          </button>
        </div>

        <div class="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-7 dark:border-[#2f2942] dark:bg-[#1c1829]">
          <div class="mb-4 flex items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            <span
              class="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
              [class.bg-violet-800]="step() === 1"
              [class.text-white]="step() === 1"
              [class.bg-emerald-600]="step() === 2"
              [class.text-white]="step() === 2"
            >
              1
            </span>
            <span [class.text-violet-800]="step() === 1" class="dark:text-zinc-200">Verificar correo</span>
            <span class="mx-1">›</span>
            <span
              class="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
              [class.bg-violet-800]="step() === 2"
              [class.text-white]="step() === 2"
              [class.bg-zinc-200]="step() === 1"
              [class.text-zinc-600]="step() === 1"
            >
              2
            </span>
            <span [class.text-violet-800]="step() === 2" class="dark:text-zinc-200">Nueva contraseña</span>
          </div>

          @if (errorMessage(); as err) {
            <div class="alert alert-error">{{ err }}</div>
          }
          @if (infoMessage(); as info) {
            <div class="alert alert-success">{{ info }}</div>
          }

          @if (step() === 1) {
            <h1 class="text-xl font-bold text-zinc-900 dark:text-zinc-50">¿Olvidaste tu contraseña?</h1>
            <p class="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
              Ingresa tu correo registrado y te enviaremos un código de 6 dígitos para crear una nueva contraseña.
            </p>

            <form [formGroup]="emailForm" (ngSubmit)="solicitarCodigo()" novalidate>
              <div class="form-group">
                <label for="rec-correo">Correo electrónico *</label>
                <input
                  id="rec-correo"
                  type="email"
                  maxlength="100"
                  class="form-control"
                  formControlName="correo"
                  autocomplete="email"
                  placeholder="Correo electrónico registrado"
                  (blur)="trimCorreo()"
                  [class.is-invalid]="showEmailErr()"
                  [class.is-valid]="showEmailValid()"
                />
                @if (showEmailErr()) {
                  <span class="field-error">{{ emailError() }}</span>
                }
              </div>

              <button
                type="submit"
                class="btn btn-primary btn-block"
                [disabled]="emailForm.invalid || loading()"
              >
                @if (loading()) {
                  <span class="spinner"></span> Enviando código...
                } @else {
                  <app-icon name="mail" [size]="18" />
                  <span>Enviar código de recuperación</span>
                }
              </button>
            </form>
          } @else {
            <h1 class="text-xl font-bold text-zinc-900 dark:text-zinc-50">Crea tu nueva contraseña</h1>
            <p class="mt-1 mb-4 text-sm text-zinc-600 dark:text-zinc-400">
              Ingresa el código de 6 dígitos enviado a
              <strong class="text-zinc-900 dark:text-zinc-100">{{ maskedEmail() || emailForm.controls.correo.value }}</strong>
              y define tu nueva contraseña.
            </p>

            <form [formGroup]="resetForm" (ngSubmit)="restablecerPassword()" novalidate>
              <div class="form-group">
                <label for="rec-otp">Código de verificación (6 dígitos) *</label>
                <input
                  id="rec-otp"
                  type="text"
                  inputmode="numeric"
                  maxlength="6"
                  class="form-control mono"
                  formControlName="otp"
                  placeholder="000000"
                  (input)="onOtpInput($event)"
                  [class.is-invalid]="showResetErr('otp')"
                  [class.is-valid]="showResetValid('otp')"
                />
                <span class="field-hint">{{ resetForm.controls.otp.value.length }}/6 dígitos numéricos</span>
                @if (showResetErr('otp')) {
                  <span class="field-error">{{ resetError('otp') }}</span>
                }
              </div>

              <div class="form-group">
                <label for="rec-pass">Nueva contraseña *</label>
                <div class="input-row">
                  <input
                    id="rec-pass"
                    [type]="showPassword() ? 'text' : 'password'"
                    maxlength="12"
                    class="form-control"
                    formControlName="nuevaPassword"
                    autocomplete="new-password"
                    placeholder="Nueva contraseña (8 a 12 caracteres)"
                    [class.is-invalid]="showResetErr('nuevaPassword')"
                    [class.is-valid]="showResetValid('nuevaPassword')"
                  />
                  <button
                    type="button"
                    class="btn btn-outline"
                    style="padding:10px 12px;"
                    [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                    (click)="showPassword.set(!showPassword())"
                  >
                    <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="19" />
                  </button>
                </div>
                @if (nextPasswordHint(); as hint) {
                  <span class="field-error">{{ hint }}</span>
                }
              </div>

              <div class="form-group">
                <label for="rec-pass-confirm">Confirmar nueva contraseña *</label>
                <input
                  id="rec-pass-confirm"
                  [type]="showPassword() ? 'text' : 'password'"
                  maxlength="12"
                  class="form-control"
                  formControlName="confirmarPassword"
                  autocomplete="new-password"
                  placeholder="Repite tu nueva contraseña"
                  [class.is-invalid]="showResetErr('confirmarPassword')"
                  [class.is-valid]="showResetValid('confirmarPassword')"
                />
                @if (showResetErr('confirmarPassword')) {
                  <span class="field-error">{{ resetError('confirmarPassword') }}</span>
                }
              </div>

              <button
                type="submit"
                class="btn btn-primary btn-block"
                [disabled]="resetForm.invalid || loading()"
              >
                @if (loading()) {
                  <span class="spinner"></span> Restableciendo...
                } @else {
                  <app-icon name="shield" [size]="18" />
                  <span>Restablecer contraseña</span>
                }
              </button>

              <div class="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  class="btn btn-outline"
                  style="padding:7px 12px;font-size:0.82rem;"
                  [disabled]="loading()"
                  (click)="cambiarCorreo()"
                >
                  Cambiar correo
                </button>
                <button
                  type="button"
                  class="btn btn-outline"
                  style="padding:7px 12px;font-size:0.82rem;"
                  [disabled]="loading() || cooldown() > 0"
                  (click)="reenviarCodigo()"
                >
                  {{ cooldown() > 0 ? 'Reenviar en ' + cooldown() + 's' : 'Reenviar código' }}
                </button>
              </div>
            </form>
          }

          <div class="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
            <a routerLink="/login" class="inline-flex items-center gap-1.5 font-semibold text-violet-800 hover:underline dark:text-violet-400">
              <app-icon name="arrow-left" [size]="15" />
              <span>Volver a iniciar sesión</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  private readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);

  readonly step = signal<1 | 2>(1);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly maskedEmail = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly cooldown = signal(0);
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly emailForm = this.fb.nonNullable.group({
    correo: ['', [BackendValidators.email()]],
  });

  readonly resetForm = this.fb.nonNullable.group(
    {
      otp: ['', [BackendValidators.otp6()]],
      nuevaPassword: ['', [BackendValidators.registerPassword()]],
      confirmarPassword: ['', [Validators.required]],
    },
    {
      validators: [
        BackendValidators.matchFields(
          'nuevaPassword',
          'confirmarPassword',
          'Las contraseñas no coinciden'
        ),
      ],
    }
  );

  ngOnDestroy(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
  }

  trimCorreo(): void {
    const clean = this.emailForm.controls.correo.value.trim().toLowerCase();
    if (clean !== this.emailForm.controls.correo.value) {
      this.emailForm.controls.correo.setValue(clean);
    }
  }

  showEmailErr(): boolean {
    const c = this.emailForm.controls.correo;
    return c.invalid && (c.dirty || c.touched);
  }

  showEmailValid(): boolean {
    const c = this.emailForm.controls.correo;
    return c.valid && (c.dirty || c.touched);
  }

  emailError(): string | null {
    return BackendValidators.firstErrorMessage(this.emailForm.controls.correo);
  }

  onOtpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, 6);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.resetForm.controls.otp.setValue(clean);
  }

  showResetErr(name: 'otp' | 'nuevaPassword' | 'confirmarPassword'): boolean {
    const c = this.resetForm.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showResetValid(name: 'otp' | 'nuevaPassword' | 'confirmarPassword'): boolean {
    const c = this.resetForm.controls[name];
    return c.valid && (c.dirty || c.touched);
  }

  resetError(name: 'otp' | 'nuevaPassword' | 'confirmarPassword'): string | null {
    return BackendValidators.firstErrorMessage(this.resetForm.controls[name]);
  }

  nextPasswordHint(): string | null {
    const c = this.resetForm.controls.nuevaPassword;
    if (!c.dirty && !c.touched) return null;
    const raw = c.value;
    const status = evaluatePasswordChecklist(raw);
    if (!status.lengthOk) return 'Debe tener entre 8 y 12 caracteres';
    if (!status.hasUpper) return 'Agrega al menos una letra mayúscula';
    if (!status.hasLower) return 'Agrega al menos una letra minúscula';
    if (!status.hasDigit) return 'Agrega al menos un número';
    if (!status.hasSpecial) return 'Agrega al menos un símbolo (@#$%^&+=!._-*)';
    if (!status.noSpaces) return 'No debe contener espacios';
    return null;
  }

  async solicitarCodigo(): Promise<void> {
    this.trimCorreo();
    this.emailForm.markAllAsTouched();
    if (this.emailForm.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    try {
      const res = await this.authService.requestPasswordReset(
        this.emailForm.controls.correo.value
      );
      this.maskedEmail.set(res.correoEnmascarado ?? null);
      this.infoMessage.set(res.mensaje);
      this.step.set(2);
      this.startCooldown();
      void this.alert.toast('success', 'Código enviado a tu correo');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'No se pudo enviar el código de recuperación.';
      this.errorMessage.set(msg);
    } finally {
      this.loading.set(false);
    }
  }

  async reenviarCodigo(): Promise<void> {
    if (this.loading() || this.cooldown() > 0) return;
    await this.solicitarCodigo();
  }

  cambiarCorreo(): void {
    this.step.set(1);
    this.resetForm.reset();
    this.errorMessage.set(null);
    this.infoMessage.set(null);
  }

  async restablecerPassword(): Promise<void> {
    this.resetForm.markAllAsTouched();
    if (this.resetForm.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    try {
      const msg = await this.authService.resetPassword(
        this.emailForm.controls.correo.value,
        this.resetForm.controls.otp.value,
        this.resetForm.controls.nuevaPassword.value
      );
      await this.alert.success('¡Contraseña actualizada!', msg);
      await this.router.navigate(['/login']);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'No fue posible restablecer la contraseña.';
      this.errorMessage.set(msg);
    } finally {
      this.loading.set(false);
    }
  }

  private startCooldown(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.cooldown.set(environment.otpCooldownSeconds);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldown() - 1;
      if (next <= 0) {
        this.cooldown.set(0);
        if (this.cooldownTimer) clearInterval(this.cooldownTimer);
      } else {
        this.cooldown.set(next);
      }
    }, 1000);
  }
}
