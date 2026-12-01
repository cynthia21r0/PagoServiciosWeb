import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { BackendValidators } from '../../../core/validators/backend.validators';
import { AppIconComponent } from '../../../shared/icon/icon.component';
import { AccountService } from '../../accounts/account.service';
import { CatalogService } from '../../catalog/catalog.service';
import { HistoryService } from '../../history/history.service';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe, AppIconComponent],
  template: `
    <div class="page-container">
      <div class="mb-6">
        <h1 class="m-0 text-xl font-bold" style="color:var(--text-primary);">Seguridad de la cuenta</h1>
        <p class="mt-1 text-sm" style="color:var(--text-secondary);">
          Administra tu sesión activa y actualiza tu NIP transaccional protegido con 2FA.
        </p>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="flex flex-col gap-6 lg:col-span-5">
          <div class="card">
            <h2 style="margin:0 0 12px;font-size:1.15rem;">Sesión activa y cuenta bancaria</h2>
            <p style="margin:0 0 8px;color:var(--text-secondary);">
              Usuario autenticado:
              <strong style="color:var(--text-primary);word-break:break-all;">
                {{ authService.session()?.email }}
              </strong>
            </p>
            @if (accountService.selectedAccount(); as acc) {
              <p style="margin:0 0 8px;color:var(--text-secondary);">
                Cuenta: <span class="mono" style="color:var(--text-primary);">{{ acc.numeroCuenta }}</span>
                <span
                  class="badge"
                  style="margin-left:8px;"
                  [class.badge-success]="acc.estatus === 'ACTIVA'"
                  [class.badge-warning]="acc.estatus !== 'ACTIVA'"
                >
                  {{ acc.estatus }}
                </span>
              </p>
              <p style="margin:0 0 20px;font-weight:700;font-size:1.1rem;color:var(--primary-light);">
                Saldo disponible: {{ acc.saldo | currency:'MXN':'symbol':'1.2-2' }}
              </p>
            }
            <div style="display:flex;flex-direction:column;gap:10px;">
              <button type="button" class="btn btn-outline btn-block" (click)="verificarSesion()">
                <app-icon name="shield" [size]="18" />
                <span>Verificar sesión con servidor</span>
              </button>
              <button type="button" class="btn btn-danger btn-block" (click)="cerrarSesion()">
                <app-icon name="logout" [size]="18" />
                <span>Cerrar sesión de forma segura</span>
              </button>
            </div>
          </div>

          <div class="card">
            <h2 style="margin:0 0 6px;font-size:1.15rem;">Mi NIP transaccional</h2>
            <p style="margin:0 0 14px;color:var(--text-secondary);font-size:0.88rem;">
              Consulta tu NIP actual de 4 dígitos confirmando tu contraseña de acceso.
            </p>

            <div
              style="border-radius:12px;border:1px solid var(--border-color);background:var(--surface-dark);padding:16px;text-align:center;margin-bottom:14px;"
            >
              <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-secondary);margin-bottom:4px;">
                NIP actual
              </div>
              <div
                class="mono"
                style="font-size:1.9rem;font-weight:800;letter-spacing:0.4em;color:var(--primary-light);"
              >
                {{ revealedPin() ?? '••••' }}
              </div>
              @if (revealedPin()) {
                <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:6px;">
                  Se ocultará automáticamente en {{ revealSecondsLeft() }}s
                </div>
              }
            </div>

            @if (revealedPin(); as currentPin) {
              <div style="display:flex;gap:10px;">
                <button
                  type="button"
                  class="btn btn-outline btn-block"
                  (click)="copiarNip(currentPin)"
                >
                  <app-icon name="check" [size]="17" />
                  <span>Copiar NIP</span>
                </button>
                <button
                  type="button"
                  class="btn btn-outline btn-block"
                  (click)="ocultarNip()"
                >
                  <app-icon name="eye-off" [size]="17" />
                  <span>Ocultar</span>
                </button>
              </div>
            } @else {
              <button
                type="button"
                class="btn btn-primary btn-block"
                (click)="abrirModalVerNip()"
              >
                <app-icon name="eye" [size]="18" />
                <span>Ver mi NIP</span>
              </button>
            }
          </div>
        </div>

        <div class="card lg:col-span-7">
          <h2 style="margin:0 0 6px;font-size:1.15rem;">Cambiar NIP transaccional (con 2FA)</h2>
          <p style="margin:0 0 16px;color:var(--text-secondary);font-size:0.9rem;">
            Protegido mediante contraseña de acceso y código de verificación 2FA (TOTP o correo).
          </p>

        @if (error(); as err) {
          <div class="alert alert-error">{{ err }}</div>
        }
        @if (success(); as ok) {
          <div class="alert alert-success">{{ ok }}</div>
        }

        <button
          type="button"
          class="btn btn-outline btn-block"
          style="margin-bottom:16px;"
          [disabled]="loading() || cooldown() > 0"
          (click)="solicitarOtp()"
        >
          <app-icon name="mail" [size]="18" />
          <span>{{ cooldown() > 0 ? 'Reenviar código 2FA (' + cooldown() + 's)' : 'Solicitar código 2FA por correo' }}</span>
        </button>

        <form [formGroup]="form" (ngSubmit)="cambiarPin()" novalidate>
          <div class="form-group">
            <label for="sec-pass">Contraseña de acceso *</label>
            <div class="input-row">
              <input
                id="sec-pass"
                [type]="showPassword() ? 'text' : 'password'"
                maxlength="30"
                class="form-control"
                formControlName="password"
                placeholder="Tu contraseña actual"
                [class.is-invalid]="showErr('password')"
                [class.is-valid]="showValid('password')"
              />
              <button
                type="button"
                class="btn btn-outline"
                style="padding:10px 12px;"
                [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                [title]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                (click)="showPassword.set(!showPassword())"
              >
                <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="19" />
              </button>
            </div>
            @if (showErr('password')) {
              <span class="field-error">{{ getErr('password') }}</span>
            }
          </div>

          <div class="form-group">
            <label for="sec-otp">Código 2FA (6 dígitos) *</label>
            <input
              id="sec-otp"
              type="text"
              inputmode="numeric"
              class="form-control mono"
              maxlength="6"
              formControlName="otp"
              placeholder="000000"
              (input)="onDigitsOnly('otp', 6, $event)"
              [class.is-invalid]="showErr('otp')"
              [class.is-valid]="showValid('otp')"
            />
            <span class="field-hint">{{ form.controls.otp.value.length }}/6 dígitos numéricos</span>
            @if (showErr('otp')) {
              <span class="field-error">{{ getErr('otp') }}</span>
            }
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label for="sec-pin">Nuevo NIP (4 dígitos) *</label>
              <input
                id="sec-pin"
                type="password"
                inputmode="numeric"
                class="form-control mono"
                maxlength="4"
                formControlName="nuevoPin"
                placeholder="••••"
                (input)="onDigitsOnly('nuevoPin', 4, $event)"
                [class.is-invalid]="showErr('nuevoPin')"
                [class.is-valid]="showValid('nuevoPin')"
              />
              <span class="field-hint">{{ form.controls.nuevoPin.value.length }}/4 dígitos</span>
              @if (showErr('nuevoPin')) {
                <span class="field-error">{{ getErr('nuevoPin') }}</span>
              }
            </div>

            <div class="form-group">
              <label for="sec-pin-confirm">Confirmar nuevo NIP *</label>
              <input
                id="sec-pin-confirm"
                type="password"
                inputmode="numeric"
                class="form-control mono"
                maxlength="4"
                formControlName="confirmarPin"
                placeholder="••••"
                (input)="onDigitsOnly('confirmarPin', 4, $event)"
                [class.is-invalid]="showErr('confirmarPin')"
                [class.is-valid]="showValid('confirmarPin')"
              />
              @if (showErr('confirmarPin')) {
                <span class="field-error">{{ getErr('confirmarPin') }}</span>
              }
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block" [disabled]="form.invalid || loading()">
            @if (loading()) {
              <span class="spinner"></span> Actualizando...
            } @else {
              <app-icon name="key" [size]="18" />
              <span>Actualizar NIP</span>
            }
          </button>
        </form>
        </div>
      </div>
    </div>

    @if (showRevealModal()) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="cerrarModalVerNip()">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <h2 style="margin:0 0 6px;font-size:1.15rem;">Confirmar identidad</h2>
          <p style="margin:0 0 16px;font-size:0.88rem;color:var(--text-secondary);">
            Ingresa tu contraseña de acceso para mostrar tu NIP transaccional de 4 dígitos.
          </p>

          @if (revealError(); as rErr) {
            <div class="alert alert-error" style="margin-bottom:14px;">{{ rErr }}</div>
          }

          <form [formGroup]="revealForm" (ngSubmit)="consultarNip()" novalidate>
            <div class="form-group">
              <label for="reveal-pass">Contraseña de acceso *</label>
              <div class="input-row">
                <input
                  id="reveal-pass"
                  [type]="showRevealPassword() ? 'text' : 'password'"
                  maxlength="30"
                  class="form-control"
                  formControlName="password"
                  placeholder="Tu contraseña actual"
                />
                <button
                  type="button"
                  class="btn btn-outline"
                  style="padding:10px 12px;"
                  [attr.aria-label]="showRevealPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  (click)="showRevealPassword.set(!showRevealPassword())"
                >
                  <app-icon [name]="showRevealPassword() ? 'eye-off' : 'eye'" [size]="19" />
                </button>
              </div>
            </div>

            <div style="display:flex;gap:10px;margin-top:16px;">
              <button
                type="button"
                class="btn btn-outline btn-block"
                [disabled]="revealLoading()"
                (click)="cerrarModalVerNip()"
              >
                Cancelar
              </button>
              <button
                type="submit"
                class="btn btn-primary btn-block"
                [disabled]="revealForm.invalid || revealLoading()"
              >
                @if (revealLoading()) {
                  <span class="spinner"></span> Verificando...
                } @else {
                  <app-icon name="eye" [size]="17" />
                  <span>Mostrar NIP</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class SecurityComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly alert = inject(AlertService);
  private readonly catalogService = inject(CatalogService);
  private readonly historyService = inject(HistoryService);
  readonly authService = inject(AuthService);
  readonly accountService = inject(AccountService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly cooldown = signal(0);
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly showRevealModal = signal(false);
  readonly showRevealPassword = signal(false);
  readonly revealLoading = signal(false);
  readonly revealError = signal<string | null>(null);
  readonly revealedPin = signal<string | null>(null);
  readonly revealSecondsLeft = signal(0);
  private revealHideTimer: ReturnType<typeof setInterval> | null = null;

  readonly revealForm = this.fb.nonNullable.group({
    password: ['', [BackendValidators.loginPassword()]],
  });

  readonly form = this.fb.nonNullable.group(
    {
      password: ['', [BackendValidators.loginPassword()]],
      otp: ['', [BackendValidators.otp6()]],
      nuevoPin: ['', [BackendValidators.pin4()]],
      confirmarPin: ['', [BackendValidators.pin4()]],
    },
    {
      validators: [
        BackendValidators.matchFields('nuevoPin', 'confirmarPin', 'Los NIP no coinciden'),
      ],
    }
  );

  ngOnInit(): void {
    void this.accountService.loadAccounts();
  }

  ngOnDestroy(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    if (this.revealHideTimer) clearInterval(this.revealHideTimer);
  }

  abrirModalVerNip(): void {
    this.revealError.set(null);
    this.showRevealPassword.set(false);
    this.revealForm.reset();
    this.showRevealModal.set(true);
  }

  cerrarModalVerNip(): void {
    if (this.revealLoading()) return;
    this.showRevealModal.set(false);
    this.revealForm.reset();
    this.revealError.set(null);
  }

  async consultarNip(): Promise<void> {
    this.revealForm.markAllAsTouched();
    if (this.revealForm.invalid || this.revealLoading()) return;
    this.revealLoading.set(true);
    this.revealError.set(null);
    try {
      const nip = await this.authService.revealPin(this.revealForm.controls.password.value);
      this.revealedPin.set(nip);
      this.showRevealModal.set(false);
      this.revealForm.reset();
      this.startRevealAutoHide();
      void this.alert.toast('success', 'NIP visible durante 30 segundos');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo consultar tu NIP.';
      this.revealError.set(msg);
    } finally {
      this.revealLoading.set(false);
    }
  }

  ocultarNip(): void {
    if (this.revealHideTimer) {
      clearInterval(this.revealHideTimer);
      this.revealHideTimer = null;
    }
    this.revealedPin.set(null);
    this.revealSecondsLeft.set(0);
  }

  async copiarNip(nip: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(nip);
      void this.alert.toast('success', 'NIP copiado al portapapeles');
    } catch {
      void this.alert.toast('info', `Tu NIP actual es ${nip}`);
    }
  }

  private startRevealAutoHide(): void {
    if (this.revealHideTimer) clearInterval(this.revealHideTimer);
    this.revealSecondsLeft.set(30);
    this.revealHideTimer = setInterval(() => {
      const next = this.revealSecondsLeft() - 1;
      if (next <= 0) {
        this.ocultarNip();
      } else {
        this.revealSecondsLeft.set(next);
      }
    }, 1000);
  }

  onDigitsOnly(
    name: 'otp' | 'nuevoPin' | 'confirmarPin',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls[name].setValue(clean);
  }

  showErr(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showValid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.valid && (c.dirty || c.touched);
  }

  getErr(name: keyof typeof this.form.controls): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls[name]);
  }

  async verificarSesion(): Promise<void> {
    this.error.set(null);
    this.success.set(null);
    const ok = await this.authService.verifySession();
    if (ok) {
      const msg = 'Tu sesión sigue activa y validada por el servidor.';
      this.success.set(msg);
      await this.alert.success('Sesión verificada', msg);
    } else {
      await this.alert.warning('Sesión no válida', 'No se pudo validar tu sesión actual.');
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
    void this.alert.toast('info', 'Sesión cerrada de forma segura');
  }

  async solicitarOtp(): Promise<void> {
    if (this.loading() || this.cooldown() > 0) return;
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    try {
      const msg = await this.authService.requestPinOtp();
      this.success.set(msg);
      this.startCooldown();
      await this.alert.success('Código 2FA enviado', msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo solicitar el código.';
      this.error.set(msg);
      await this.alert.error('Error al enviar código', msg);
    } finally {
      this.loading.set(false);
    }
  }

  async cambiarPin(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) {
      const msg = 'Corrige los campos marcados antes de actualizar el NIP.';
      this.error.set(msg);
      await this.alert.warning('Campos incompletos', msg);
      return;
    }

    const confirmed = await this.alert.confirm({
      icon: 'question',
      title: '¿Actualizar NIP transaccional?',
      text: 'Tu nuevo NIP de 4 dígitos se usará para autorizar compras a partir de este momento.',
      confirmText: 'Sí, actualizar NIP',
      cancelText: 'Cancelar',
    });
    if (!confirmed) return;

    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    try {
      const { password, otp, nuevoPin } = this.form.getRawValue();
      const msg = await this.authService.changePinSecure(password, otp, nuevoPin);
      this.ocultarNip();
      this.success.set(msg);
      this.form.reset();
      await this.alert.success('NIP actualizado', msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Error al actualizar el NIP.';
      this.error.set(msg);
      await this.alert.error('No se pudo actualizar el NIP', msg);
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
