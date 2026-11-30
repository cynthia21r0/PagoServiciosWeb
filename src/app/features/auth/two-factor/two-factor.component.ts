import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import QRCode from 'qrcode';
import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { ThemeService } from '../../../core/services/theme.service';
import { BackendValidators } from '../../../core/validators/backend.validators';
import { AppIconComponent } from '../../../shared/icon/icon.component';
import { AccountService } from '../../accounts/account.service';
import { CatalogService } from '../../catalog/catalog.service';
import { HistoryService } from '../../history/history.service';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-two-factor',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AppIconComponent],
  template: `
    <div class="auth-shell">
      <div style="width:100%;max-width:480px;">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
            <h1 style="margin:0;font-size:1.25rem;">Verificación de identidad (2FA)</h1>
            <div style="display:flex;align-items:center;gap:8px;">
              <button
                type="button"
                class="btn btn-outline"
                style="padding:8px 10px;"
                [attr.aria-label]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
                [title]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
                (click)="themeService.toggle()"
              >
                <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="18" />
              </button>
              <button type="button" class="btn btn-outline" style="padding:8px 12px;" (click)="volver()">
                <app-icon name="arrow-left" [size]="16" />
                <span>Volver</span>
              </button>
            </div>
          </div>

          @if (authService.challenge(); as ch) {
            <p style="margin:0 0 14px;color:var(--text-secondary);font-size:0.86rem;">
              Cuenta: <strong>{{ ch.correoEnmascarado || ch.email }}</strong>
            </p>

            @if (ch.sesionActivaEnOtroDispositivo) {
              <div class="alert alert-warning">
                Detectamos una sesión activa en otro dispositivo (p. ej. tu app móvil). Al validar el código te pediremos confirmar el cierre de la sesión anterior.
              </div>
            }

            @if (errorMessage(); as err) {
              <div class="alert alert-error">{{ err }}</div>
            }

            @if (infoMessage(); as info) {
              <div class="alert alert-success">{{ info }}</div>
            }

            @if (ch.primerRegistro2FA && qrDataUrl()) {
              <div style="text-align:center;background:var(--surface-dark);border:1px solid var(--border-dark);border-radius:12px;padding:16px;margin-bottom:16px;">
                <p style="margin:0 0 10px;font-size:0.86rem;font-weight:600;">
                  Escanea este código QR con Google o Microsoft Authenticator
                </p>
                <img [src]="qrDataUrl()" alt="QR 2FA" style="display:block;margin:0 auto;width:190px;height:190px;border-radius:10px;background:#fff;padding:8px;border:1px solid var(--border-dark);" />
                @if (ch.totpSecret) {
                  <p class="mono" style="margin:10px 0 0;font-size:0.8rem;color:var(--primary-light);word-break:break-all;">
                    Clave manual: {{ ch.totpSecret }}
                  </p>
                }
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="submit(false)" novalidate>
              <div class="form-group">
                <label for="otp">Código de 6 dígitos (TOTP o correo electrónico) *</label>
                <input
                  id="otp"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  class="form-control mono"
                  style="text-align:center;font-size:1.5rem;letter-spacing:10px;font-weight:700;"
                  formControlName="otp"
                  placeholder="000000"
                  (input)="onOtpInput($event)"
                  [class.is-invalid]="showOtpError()"
                  [class.is-valid]="showOtpValid()"
                />
                <span class="field-hint">{{ form.controls.otp.value.length }}/6 dígitos numéricos</span>
                @if (showOtpError()) {
                  <span class="field-error">{{ getOtpError() }}</span>
                }
              </div>

              <button type="submit" class="btn btn-primary btn-block" [disabled]="loading()">
                @if (loading()) {
                  <span class="spinner"></span> Verificando...
                } @else {
                  <app-icon name="shield" [size]="18" />
                  <span>Verificar e ingresar</span>
                }
              </button>
            </form>

            <button
              type="button"
              class="btn btn-outline btn-block"
              style="margin-top:12px;"
              [disabled]="loading() || cooldown() > 0"
              (click)="reenviarCorreo()"
            >
              <app-icon name="mail" [size]="18" />
              <span>{{ cooldown() > 0 ? 'Reenviar código por correo (' + cooldown() + 's)' : 'Enviar código temporal por correo' }}</span>
            </button>
          }
        </div>
      </div>
    </div>

    @if (sessionConflictMessage(); as conflictMsg) {
      <div class="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-panel">
          <h2 style="margin:0 0 10px;font-size:1.2rem;color:var(--warning);">Sesión activa en otro dispositivo</h2>
          <p style="margin:0 0 16px;color:var(--text-secondary);font-size:0.92rem;">
            {{ conflictMsg }}
          </p>
          <p style="margin:0 0 20px;color:var(--text-secondary);font-size:0.86rem;">
            Si confirmas, tu sesión anterior (por ejemplo en Flutter) quedará cerrada de inmediato en el servidor y dejará de estar autorizada.
          </p>
          <div style="display:flex;gap:12px;">
            <button type="button" class="btn btn-outline btn-block" [disabled]="loading()" (click)="sessionConflictMessage.set(null)">
              Cancelar
            </button>
            <button type="button" class="btn btn-warning btn-block" [disabled]="loading()" (click)="confirmarCierreAnterior()">
              @if (loading()) {
                <span class="spinner"></span> Cerrando...
              } @else {
                Finalizar sesión anterior e ingresar
              }
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class TwoFactorComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  private readonly accountService = inject(AccountService);
  private readonly catalogService = inject(CatalogService);
  private readonly historyService = inject(HistoryService);
  readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly qrDataUrl = signal<string | null>(null);
  readonly cooldown = signal(0);
  readonly sessionConflictMessage = signal<string | null>(null);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly form = this.fb.nonNullable.group({
    otp: ['', [BackendValidators.otp6()]],
  });

  async ngOnInit(): Promise<void> {
    const ch = this.authService.challenge();
    if (!ch) {
      await this.router.navigate(['/login']);
      return;
    }
    if (ch.primerRegistro2FA && ch.otpAuthUrl) {
      try {
        const url = await QRCode.toDataURL(ch.otpAuthUrl, { width: 180, margin: 1 });
        this.qrDataUrl.set(url);
      } catch {
        this.qrDataUrl.set(null);
      }
    }
  }

  ngOnDestroy(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
  }

  onOtpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, 6);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls.otp.setValue(clean);
  }

  showOtpError(): boolean {
    const c = this.form.controls.otp;
    return c.invalid && (c.dirty || c.touched);
  }

  showOtpValid(): boolean {
    const c = this.form.controls.otp;
    return c.valid && (c.dirty || c.touched);
  }

  getOtpError(): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls.otp);
  }

  async submit(forceClosePreviousSession: boolean): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) {
      if (this.form.invalid) {
        await this.alert.warning('Código incompleto', 'Ingresa un código numérico de 6 dígitos.');
      }
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    try {
      await this.authService.validate2fa(this.form.controls.otp.value, forceClosePreviousSession);
      this.accountService.reset();
      this.catalogService.clearCache();
      this.historyService.reset();
      this.sessionConflictMessage.set(null);
      void this.alert.toast('success', 'Verificación completada. ¡Bienvenido!');
      await this.router.navigate(['/catalogo']);
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'sessionConflict') {
        this.loading.set(false);
        const confirmed = await this.alert.confirm({
          icon: 'warning',
          title: 'Sesión activa en otro dispositivo',
          text: `${err.message} Si confirmas, tu sesión anterior quedará cerrada de inmediato.`,
          confirmText: 'Finalizar sesión anterior e ingresar',
          cancelText: 'Cancelar',
        });
        if (confirmed) {
          await this.submit(true);
        }
        return;
      } else {
        this.sessionConflictMessage.set(null);
        const msg = err instanceof ApiError ? err.message : 'Error al validar el código 2FA.';
        this.errorMessage.set(msg);
        await this.alert.error('Error de verificación', msg);
      }
    } finally {
      this.loading.set(false);
    }
  }

  async confirmarCierreAnterior(): Promise<void> {
    await this.submit(true);
  }

  async reenviarCorreo(): Promise<void> {
    if (this.loading() || this.cooldown() > 0) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);
    try {
      const msg = await this.authService.resendEmailOtp();
      this.infoMessage.set(msg);
      this.startCooldown();
      await this.alert.success('Código enviado', msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo enviar el código por correo.';
      this.errorMessage.set(msg);
      await this.alert.error('No se pudo enviar el código', msg);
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

  volver(): void {
    this.authService.clearChallenge();
    void this.router.navigate(['/login']);
  }
}
