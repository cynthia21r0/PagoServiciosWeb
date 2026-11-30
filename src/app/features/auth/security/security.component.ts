import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../../../core/models/api-error.model';
import { BackendValidators } from '../../../core/validators/backend.validators';
import { AccountService } from '../../accounts/account.service';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-security',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe],
  template: `
    <div class="page-container" style="max-width:680px;">
      <div class="card" style="margin-bottom:20px;">
        <h2 style="margin:0 0 10px;font-size:1.15rem;">Sesión activa y cuenta bancaria</h2>
        <p style="margin:0 0 6px;color:var(--text-secondary);">
          Usuario autenticado: <strong>{{ authService.session()?.email }}</strong>
        </p>
        @if (accountService.selectedAccount(); as acc) {
          <p style="margin:0 0 6px;color:var(--text-secondary);">
            Cuenta: <span class="mono">{{ acc.numeroCuenta }}</span> ({{ acc.estatus }})
          </p>
          <p style="margin:0 0 16px;font-weight:700;color:var(--primary-light);">
            Saldo disponible: {{ acc.saldo | currency:'MXN':'symbol':'1.2-2' }}
          </p>
        }
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline" (click)="verificarSesion()">
            Verificar sesión con servidor
          </button>
          <button type="button" class="btn btn-danger" (click)="authService.logout()">
            Cerrar sesión de forma segura
          </button>
        </div>
      </div>

      <div class="card">
        <h2 style="margin:0 0 6px;font-size:1.15rem;">Cambiar NIP transaccional (con 2FA)</h2>
        <p style="margin:0 0 16px;color:var(--text-secondary);font-size:0.86rem;">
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
          [disabled]="loading()"
          (click)="solicitarOtp()"
        >
          Solicitar código 2FA por correo
        </button>

        <form [formGroup]="form" (ngSubmit)="cambiarPin()" novalidate>
          <div class="form-group">
            <label>Contraseña de acceso</label>
            <input type="password" class="form-control" formControlName="password" />
            @if (form.controls.password.invalid && form.controls.password.touched) {
              <span class="field-error">La contraseña es obligatoria</span>
            }
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label>Código 2FA (6 dígitos)</label>
              <input class="form-control mono" maxlength="6" formControlName="otp" />
              @if (form.controls.otp.invalid && form.controls.otp.touched) {
                <span class="field-error">{{ getErr('otp') }}</span>
              }
            </div>
            <div class="form-group">
              <label>Nuevo NIP (4 dígitos)</label>
              <input type="password" class="form-control mono" maxlength="4" formControlName="nuevoPin" />
              @if (form.controls.nuevoPin.invalid && form.controls.nuevoPin.touched) {
                <span class="field-error">{{ getErr('nuevoPin') }}</span>
              }
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block" [disabled]="loading()">
            @if (loading()) { <span class="spinner"></span> Actualizando... } @else { Actualizar NIP }
          </button>
        </form>
      </div>
    </div>
  `,
})
export class SecurityComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  readonly accountService = inject(AccountService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    password: ['', [Validators.required]],
    otp: ['', [BackendValidators.otp6()]],
    nuevoPin: ['', [BackendValidators.pin4()]],
  });

  ngOnInit(): void {
    void this.accountService.loadAccounts();
  }

  getErr(name: 'otp' | 'nuevoPin'): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls[name]);
  }

  async verificarSesion(): Promise<void> {
    this.error.set(null);
    this.success.set(null);
    const ok = await this.authService.verifySession();
    if (ok) {
      this.success.set('Tu sesión sigue activa y validada por el servidor.');
    }
  }

  async solicitarOtp(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    try {
      const msg = await this.authService.requestPinOtp();
      this.success.set(msg);
    } catch (err) {
      this.error.set(err instanceof ApiError ? err.message : 'No se pudo solicitar el código.');
    } finally {
      this.loading.set(false);
    }
  }

  async cambiarPin(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    try {
      const { password, otp, nuevoPin } = this.form.getRawValue();
      const msg = await this.authService.changePinSecure(password, otp, nuevoPin);
      this.success.set(msg);
      this.form.reset();
    } catch (err) {
      this.error.set(err instanceof ApiError ? err.message : 'Error al actualizar el NIP.');
    } finally {
      this.loading.set(false);
    }
  }
}
