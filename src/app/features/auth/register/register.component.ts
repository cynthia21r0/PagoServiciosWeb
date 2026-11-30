import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../../core/models/api-error.model';
import { PostalCodeService } from '../../../core/services/postal-code.service';
import {
  BackendValidators,
  ESTADOS_CIVILES_VALIDOS,
  ESTADOS_MEXICO,
  SEXOS_VALIDOS,
  evaluatePasswordChecklist,
} from '../../../core/validators/backend.validators';
import { AuthService } from '../auth.service';

const MANUAL_COLONIA_OPTION = '__MANUAL__';

function computeMaxAdultBirthDate(): string {
  const now = new Date();
  const maxDate = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
  const y = maxDate.getFullYear();
  const m = String(maxDate.getMonth() + 1).padStart(2, '0');
  const d = String(maxDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-container" style="max-width:780px;">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
          <div>
            <h1 style="margin:0;font-size:1.35rem;">Crear cuenta en GestoPago Bank</h1>
            <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.84rem;">
              Todos los campos marcados con * son obligatorios y se validan en tiempo real.
            </p>
          </div>
          <a routerLink="/login" class="btn btn-outline" style="padding:8px 14px;">Ya tengo cuenta</a>
        </div>

        @if (errorMessage(); as err) {
          <div class="alert alert-error">{{ err }}</div>
        }
        @if (successMessage(); as ok) {
          <div class="alert alert-success">{{ ok }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <h3 style="color:var(--primary-light);margin:14px 0 12px;font-size:1rem;">1. Datos personales</h3>
          <div class="grid-2">
            <div class="form-group">
              <label for="reg-nombre">Primer nombre *</label>
              <input
                id="reg-nombre"
                class="form-control"
                maxlength="50"
                formControlName="nombre"
                placeholder="Ej. Ana"
                [class.is-invalid]="showErr('nombre')"
                [class.is-valid]="showValid('nombre')"
              />
              @if (showErr('nombre')) { <span class="field-error">{{ errOf('nombre') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-segundo">Segundo nombre (opcional)</label>
              <input
                id="reg-segundo"
                class="form-control"
                maxlength="50"
                formControlName="segundoNombre"
                placeholder="Ej. María"
                [class.is-invalid]="showErr('segundoNombre')"
                [class.is-valid]="showValidOptional('segundoNombre')"
              />
              @if (showErr('segundoNombre')) { <span class="field-error">{{ errOf('segundoNombre') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-paterno">Apellido paterno *</label>
              <input
                id="reg-paterno"
                class="form-control"
                maxlength="50"
                formControlName="apellidoPaterno"
                placeholder="Ej. García"
                [class.is-invalid]="showErr('apellidoPaterno')"
                [class.is-valid]="showValid('apellidoPaterno')"
              />
              @if (showErr('apellidoPaterno')) { <span class="field-error">{{ errOf('apellidoPaterno') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-materno">Apellido materno *</label>
              <input
                id="reg-materno"
                class="form-control"
                maxlength="50"
                formControlName="apellidoMaterno"
                placeholder="Ej. López"
                [class.is-invalid]="showErr('apellidoMaterno')"
                [class.is-valid]="showValid('apellidoMaterno')"
              />
              @if (showErr('apellidoMaterno')) { <span class="field-error">{{ errOf('apellidoMaterno') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-fecha">Fecha de nacimiento * (mayor de 18)</label>
              <input
                id="reg-fecha"
                type="date"
                class="form-control"
                [max]="maxBirthDate"
                min="1915-01-01"
                formControlName="fechaNacimiento"
                [class.is-invalid]="showErr('fechaNacimiento')"
                [class.is-valid]="showValid('fechaNacimiento')"
              />
              @if (showErr('fechaNacimiento')) { <span class="field-error">{{ errOf('fechaNacimiento') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-sexo">Sexo *</label>
              <select
                id="reg-sexo"
                class="form-control"
                formControlName="sexo"
                [class.is-invalid]="showErr('sexo')"
                [class.is-valid]="showValid('sexo')"
              >
                <option value="MASCULINO">Masculino</option>
                <option value="FEMENINO">Femenino</option>
              </select>
              @if (showErr('sexo')) { <span class="field-error">{{ errOf('sexo') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-curp">CURP (18 caracteres) *</label>
              <input
                id="reg-curp"
                class="form-control mono"
                maxlength="18"
                formControlName="curp"
                placeholder="ABCD990101HDFRRL01"
                (input)="onUppercaseAlnum('curp', 18, $event)"
                [class.is-invalid]="showErr('curp')"
                [class.is-valid]="showValid('curp')"
              />
              <span class="field-hint">{{ form.controls.curp.value.length }}/18 caracteres (formato RENAPO)</span>
              @if (showErr('curp')) { <span class="field-error">{{ errOf('curp') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-rfc">RFC (12 o 13 caracteres) *</label>
              <input
                id="reg-rfc"
                class="form-control mono"
                maxlength="13"
                formControlName="rfc"
                placeholder="ABCD990101XX1"
                (input)="onUppercaseRfc($event)"
                [class.is-invalid]="showErr('rfc')"
                [class.is-valid]="showValid('rfc')"
              />
              <span class="field-hint">{{ form.controls.rfc.value.length }}/13 caracteres (formato SAT)</span>
              @if (showErr('rfc')) { <span class="field-error">{{ errOf('rfc') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-civil">Estado civil *</label>
              <select
                id="reg-civil"
                class="form-control"
                formControlName="estadoCivil"
                [class.is-invalid]="showErr('estadoCivil')"
                [class.is-valid]="showValid('estadoCivil')"
              >
                <option value="SOLTERO">Soltero(a)</option>
                <option value="CASADO">Casado(a)</option>
                <option value="DIVORCIADO">Divorciado(a)</option>
                <option value="VIUDO">Viudo(a)</option>
                <option value="UNION_LIBRE">Unión libre</option>
              </select>
              @if (showErr('estadoCivil')) { <span class="field-error">{{ errOf('estadoCivil') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-ocupacion">Ocupación *</label>
              <input
                id="reg-ocupacion"
                class="form-control"
                maxlength="60"
                formControlName="ocupacion"
                placeholder="Ej. Empleado, Ingeniero, Estudiante"
                [class.is-invalid]="showErr('ocupacion')"
                [class.is-valid]="showValid('ocupacion')"
              />
              @if (showErr('ocupacion')) { <span class="field-error">{{ errOf('ocupacion') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-ingreso">Ingreso mensual (MXN) *</label>
              <input
                id="reg-ingreso"
                type="text"
                inputmode="decimal"
                class="form-control"
                formControlName="ingresoMensual"
                placeholder="15000.00"
                [class.is-invalid]="showErr('ingresoMensual')"
                [class.is-valid]="showValid('ingresoMensual')"
              />
              @if (showErr('ingresoMensual')) { <span class="field-error">{{ errOf('ingresoMensual') }}</span> }
            </div>
          </div>

          <h3 style="color:var(--primary-light);margin:14px 0 12px;font-size:1rem;">
            2. Domicilio (validación automática con API de Código Postal)
          </h3>

          <div class="grid-2">
            <div class="form-group">
              <label for="reg-cp">Código postal (5 dígitos) *</label>
              <div class="input-row">
                <input
                  id="reg-cp"
                  type="text"
                  inputmode="numeric"
                  class="form-control mono"
                  maxlength="5"
                  formControlName="codigoPostal"
                  placeholder="Ej. 06600"
                  (input)="onCodigoPostalInput($event)"
                  [class.is-invalid]="showErr('codigoPostal')"
                  [class.is-valid]="showValid('codigoPostal') && cpVerified()"
                />
                <button
                  type="button"
                  class="btn btn-outline"
                  style="white-space:nowrap;padding:10px 14px;"
                  [disabled]="cpLoading() || form.controls.codigoPostal.value.length !== 5"
                  (click)="buscarCodigoPostal(true)"
                >
                  @if (cpLoading()) {
                    <span class="spinner"></span>
                  } @else {
                    Buscar CP
                  }
                </button>
              </div>
              @if (cpLoading()) {
                <span class="field-hint">Consultando código postal en SEPOMEX...</span>
              } @else if (showErr('codigoPostal')) {
                <span class="field-error">{{ errOf('codigoPostal') }}</span>
              } @else if (cpStatusMessage(); as cpMsg) {
                <span [class]="cpVerified() ? 'field-success' : 'field-hint'">{{ cpMsg }}</span>
              } @else {
                <span class="field-hint">Al escribir los 5 dígitos se autocompletan estado, municipio y colonias.</span>
              }
            </div>

            <div class="form-group">
              <label for="reg-estado">Estado *</label>
              <select
                id="reg-estado"
                class="form-control"
                formControlName="estado"
                [class.is-invalid]="showErr('estado')"
                [class.is-valid]="showValid('estado')"
              >
                @for (e of estados; track e) {
                  <option [value]="e">{{ e.replaceAll('_', ' ') }}</option>
                }
              </select>
              @if (showErr('estado')) { <span class="field-error">{{ errOf('estado') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-municipio">Municipio / Alcaldía *</label>
              <input
                id="reg-municipio"
                class="form-control"
                maxlength="100"
                formControlName="municipio"
                placeholder="Se autocompleta con el CP"
                [class.is-invalid]="showErr('municipio')"
                [class.is-valid]="showValid('municipio')"
              />
              @if (showErr('municipio')) { <span class="field-error">{{ errOf('municipio') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-colonia">Colonia *</label>
              @if (coloniasDisponibles().length > 0 && !usarColoniaManual()) {
                <select
                  id="reg-colonia"
                  class="form-control"
                  [value]="form.controls.colonia.value"
                  (change)="onColoniaSelectChange($event)"
                  (blur)="form.controls.colonia.markAsTouched()"
                  [class.is-invalid]="showErr('colonia')"
                  [class.is-valid]="showValid('colonia')"
                >
                  <option value="">Selecciona una colonia...</option>
                  @for (col of coloniasDisponibles(); track col) {
                    <option [value]="col">{{ col }}</option>
                  }
                  <option [value]="manualColoniaValue">Otra colonia (capturar manualmente)</option>
                </select>
              } @else {
                <div class="input-row">
                  <input
                    id="reg-colonia"
                    class="form-control"
                    maxlength="100"
                    formControlName="colonia"
                    placeholder="Nombre de la colonia"
                    [class.is-invalid]="showErr('colonia')"
                    [class.is-valid]="showValid('colonia')"
                  />
                  @if (coloniasDisponibles().length > 0) {
                    <button
                      type="button"
                      class="btn btn-outline"
                      style="white-space:nowrap;padding:10px 12px;font-size:0.8rem;"
                      (click)="volverAListaColonias()"
                    >
                      Ver lista
                    </button>
                  }
                </div>
              }
              @if (showErr('colonia')) { <span class="field-error">{{ errOf('colonia') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-calle">Calle *</label>
              <input
                id="reg-calle"
                class="form-control"
                maxlength="100"
                formControlName="calle"
                placeholder="Ej. Av. Paseo de la Reforma"
                [class.is-invalid]="showErr('calle')"
                [class.is-valid]="showValid('calle')"
              />
              @if (showErr('calle')) { <span class="field-error">{{ errOf('calle') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-num-ext">Número exterior *</label>
              <input
                id="reg-num-ext"
                class="form-control"
                maxlength="20"
                formControlName="numeroExterior"
                placeholder="Ej. 222 o S/N"
                [class.is-invalid]="showErr('numeroExterior')"
                [class.is-valid]="showValid('numeroExterior')"
              />
              @if (showErr('numeroExterior')) { <span class="field-error">{{ errOf('numeroExterior') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-num-int">Número interior (opcional)</label>
              <input
                id="reg-num-int"
                class="form-control"
                maxlength="20"
                formControlName="numeroInterior"
                placeholder="Ej. Depto 4B"
                [class.is-invalid]="showErr('numeroInterior')"
                [class.is-valid]="showValidOptional('numeroInterior')"
              />
              @if (showErr('numeroInterior')) { <span class="field-error">{{ errOf('numeroInterior') }}</span> }
            </div>
          </div>

          <h3 style="color:var(--primary-light);margin:14px 0 12px;font-size:1rem;">3. Contacto y contraseña</h3>
          <div class="grid-2">
            <div class="form-group">
              <label for="reg-correo">Correo electrónico *</label>
              <input
                id="reg-correo"
                type="email"
                class="form-control"
                maxlength="100"
                formControlName="correo"
                placeholder="usuario@correo.com"
                (blur)="verificarDisponibilidadCorreo()"
                (input)="onCorreoInput()"
                [class.is-invalid]="showErr('correo')"
                [class.is-valid]="showValid('correo') && emailAvailable() !== false"
              />
              @if (checkingEmail()) {
                <span class="field-hint">Verificando disponibilidad del correo...</span>
              } @else if (showErr('correo')) {
                <span class="field-error">{{ errOf('correo') }}</span>
              } @else if (emailAvailable() === true) {
                <span class="field-success">✓ Correo electrónico disponible</span>
              }
            </div>

            <div class="form-group">
              <label for="reg-tel">Teléfono móvil (10 dígitos) *</label>
              <input
                id="reg-tel"
                type="text"
                inputmode="numeric"
                class="form-control mono"
                maxlength="10"
                formControlName="telefono"
                placeholder="5512345678"
                (input)="onDigitsOnly('telefono', 10, $event)"
                [class.is-invalid]="showErr('telefono')"
                [class.is-valid]="showValid('telefono')"
              />
              <span class="field-hint">
                {{ form.controls.telefono.value.length }}/10 dígitos. Los últimos 4 serán tu NIP inicial.
              </span>
              @if (showErr('telefono')) { <span class="field-error">{{ errOf('telefono') }}</span> }
            </div>
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label for="reg-pass">Contraseña (8 a 12 caracteres) *</label>
              <div class="input-row">
                <input
                  id="reg-pass"
                  [type]="showPassword() ? 'text' : 'password'"
                  maxlength="12"
                  class="form-control"
                  formControlName="password"
                  placeholder="Ej. Segur@2026"
                  (input)="passwordValue.set(form.controls.password.value)"
                  [class.is-invalid]="showErr('password')"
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
              <div class="password-checklist">
                <span class="check-pill" [class.ok]="checklist().lengthOk">8-12 caracteres</span>
                <span class="check-pill" [class.ok]="checklist().hasUpper">Mayúscula</span>
                <span class="check-pill" [class.ok]="checklist().hasLower">Minúscula</span>
                <span class="check-pill" [class.ok]="checklist().hasDigit">Número</span>
                <span class="check-pill" [class.ok]="checklist().hasSpecial">Símbolo (&#64;#$%^&amp;+=!._-*)</span>
                <span class="check-pill" [class.ok]="checklist().noSpaces">Sin espacios</span>
              </div>
              @if (showErr('password')) { <span class="field-error">{{ errOf('password') }}</span> }
            </div>

            <div class="form-group">
              <label for="reg-pass-confirm">Confirmar contraseña *</label>
              <input
                id="reg-pass-confirm"
                [type]="showPassword() ? 'text' : 'password'"
                maxlength="12"
                class="form-control"
                formControlName="confirmPassword"
                placeholder="Repite tu contraseña"
                [class.is-invalid]="showErr('confirmPassword')"
                [class.is-valid]="showValid('confirmPassword')"
              />
              @if (showErr('confirmPassword')) {
                <span class="field-error">{{ errOf('confirmPassword') }}</span>
              }
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block" [disabled]="loading() || cpLoading()">
            @if (loading()) {
              <span class="spinner"></span> Registrando...
            } @else {
              Registrarme y crear cuenta bancaria
            }
          </button>
        </form>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly postalCodeService = inject(PostalCodeService);
  private readonly router = inject(Router);

  readonly estados = ESTADOS_MEXICO;
  readonly maxBirthDate = computeMaxAdultBirthDate();
  readonly manualColoniaValue = MANUAL_COLONIA_OPTION;

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly passwordValue = signal('');

  readonly cpLoading = signal(false);
  readonly cpVerified = signal(false);
  readonly cpStatusMessage = signal<string | null>(null);
  readonly coloniasDisponibles = signal<string[]>([]);
  readonly usarColoniaManual = signal(false);
  private lastLookedUpCp = '';

  readonly checkingEmail = signal(false);
  readonly emailAvailable = signal<boolean | null>(null);
  private lastCheckedEmail = '';

  readonly checklist = computed(() => evaluatePasswordChecklist(this.passwordValue()));

  readonly form = this.fb.nonNullable.group(
    {
      nombre: ['', [BackendValidators.personName('El primer nombre', true)]],
      segundoNombre: ['', [BackendValidators.personName('El segundo nombre', false)]],
      apellidoPaterno: ['', [BackendValidators.personName('El apellido paterno', true)]],
      apellidoMaterno: ['', [BackendValidators.personName('El apellido materno', true)]],
      fechaNacimiento: ['', [BackendValidators.adultBirthDate()]],
      curp: ['', [BackendValidators.curp()]],
      rfc: ['', [BackendValidators.rfc()]],
      sexo: ['MASCULINO', [BackendValidators.allowedValues(SEXOS_VALIDOS, 'El sexo')]],
      estadoCivil: [
        'SOLTERO',
        [BackendValidators.allowedValues(ESTADOS_CIVILES_VALIDOS, 'El estado civil')],
      ],
      ocupacion: ['Empleado', [BackendValidators.occupation()]],
      ingresoMensual: ['15000.00', [BackendValidators.monthlyIncome()]],
      codigoPostal: ['', [BackendValidators.postalCode()]],
      estado: [
        'CIUDAD_DE_MEXICO',
        [BackendValidators.allowedValues(ESTADOS_MEXICO, 'El estado')],
      ],
      municipio: ['', [BackendValidators.municipality()]],
      colonia: ['', [BackendValidators.colony()]],
      calle: ['', [BackendValidators.street()]],
      numeroExterior: ['', [BackendValidators.exteriorNumber()]],
      numeroInterior: ['', [BackendValidators.interiorNumber()]],
      correo: ['', [BackendValidators.email()]],
      telefono: ['', [BackendValidators.phone10()]],
      password: ['', [BackendValidators.registerPassword()]],
      confirmPassword: ['', [Validators.required]],
    },
    {
      validators: [
        BackendValidators.matchFields(
          'password',
          'confirmPassword',
          'Las contraseñas no coinciden'
        ),
      ],
    }
  );

  showErr(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showValid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.valid && (c.dirty || c.touched) && String(c.value ?? '').trim().length > 0;
  }

  showValidOptional(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.valid && (c.dirty || c.touched) && String(c.value ?? '').trim().length > 0;
  }

  errOf(name: keyof typeof this.form.controls): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls[name]);
  }

  onDigitsOnly(
    controlName: 'telefono' | 'codigoPostal',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls[controlName].setValue(clean);
  }

  onUppercaseAlnum(controlName: 'curp', maxLen: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, maxLen);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls[controlName].setValue(clean);
  }

  onUppercaseRfc(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, '').slice(0, 13);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls.rfc.setValue(clean);
  }

  onCodigoPostalInput(event: Event): void {
    this.onDigitsOnly('codigoPostal', 5, event);
    const cp = this.form.controls.codigoPostal.value;
    this.cpVerified.set(false);
    this.cpStatusMessage.set(null);

    if (cp.length < 5) {
      this.lastLookedUpCp = '';
      this.coloniasDisponibles.set([]);
      this.usarColoniaManual.set(false);
      return;
    }

    if (this.form.controls.codigoPostal.valid && cp !== this.lastLookedUpCp) {
      void this.buscarCodigoPostal(false);
    }
  }

  async buscarCodigoPostal(force: boolean): Promise<void> {
    const cpCtrl = this.form.controls.codigoPostal;
    cpCtrl.markAsTouched();
    const cp = cpCtrl.value.trim();

    if (!/^\d{5}$/.test(cp) || Number(cp) < 1000) {
      return;
    }
    if (!force && cp === this.lastLookedUpCp) {
      return;
    }

    this.cpLoading.set(true);
    this.cpVerified.set(false);
    this.cpStatusMessage.set(null);
    this.lastLookedUpCp = cp;

    const result = await this.postalCodeService.lookup(cp);
    this.cpLoading.set(false);

    if (this.form.controls.codigoPostal.value.trim() !== cp) {
      return;
    }

    if (result.status === 'found') {
      const data = result.data;
      this.cpVerified.set(true);
      this.clearControlCustomError('codigoPostal', 'cpNotFound');

      this.form.controls.estado.setValue(data.estado);
      this.form.controls.estado.markAsDirty();

      if (data.municipio) {
        this.form.controls.municipio.setValue(data.municipio);
        this.form.controls.municipio.markAsDirty();
      }

      this.coloniasDisponibles.set(data.colonias);
      if (data.colonias.length > 0) {
        this.usarColoniaManual.set(false);
        this.form.controls.colonia.setValue(data.colonias[0]);
        this.form.controls.colonia.markAsDirty();
      } else {
        this.usarColoniaManual.set(true);
      }

      const countLabel =
        data.colonias.length === 1
          ? '1 colonia encontrada'
          : `${data.colonias.length} colonias encontradas`;
      this.cpStatusMessage.set(
        `✓ CP verificado vía ${data.fuente}: ${data.municipio ? data.municipio + ', ' : ''}${data.estadoNombre} (${countLabel})`
      );
      return;
    }

    if (result.status === 'not_found') {
      this.coloniasDisponibles.set([]);
      this.usarColoniaManual.set(false);
      cpCtrl.setErrors({ ...(cpCtrl.errors ?? {}), cpNotFound: result.message });
      return;
    }

    this.coloniasDisponibles.set([]);
    this.usarColoniaManual.set(true);
    this.cpStatusMessage.set(result.message);
  }

  onColoniaSelectChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === MANUAL_COLONIA_OPTION) {
      this.usarColoniaManual.set(true);
      this.form.controls.colonia.setValue('');
      this.form.controls.colonia.markAsTouched();
      return;
    }
    this.form.controls.colonia.setValue(val);
    this.form.controls.colonia.markAsDirty();
    this.form.controls.colonia.markAsTouched();
  }

  volverAListaColonias(): void {
    const list = this.coloniasDisponibles();
    this.usarColoniaManual.set(false);
    this.form.controls.colonia.setValue(list[0] ?? '');
    this.form.controls.colonia.markAsDirty();
  }

  onCorreoInput(): void {
    this.emailAvailable.set(null);
    this.clearControlCustomError('correo', 'emailTaken');
  }

  async verificarDisponibilidadCorreo(): Promise<void> {
    const ctrl = this.form.controls.correo;
    ctrl.markAsTouched();
    const email = ctrl.value.trim().toLowerCase();
    if (!email || ctrl.invalid || email === this.lastCheckedEmail) {
      return;
    }

    this.checkingEmail.set(true);
    this.lastCheckedEmail = email;
    try {
      const res = await this.authService.checkEmailAvailable(email);
      if (this.form.controls.correo.value.trim().toLowerCase() !== email) {
        return;
      }
      this.emailAvailable.set(res.disponible);
      if (!res.disponible) {
        ctrl.setErrors({
          ...(ctrl.errors ?? {}),
          emailTaken: res.mensaje || 'El correo electrónico ya está registrado',
        });
      }
    } catch {
      this.emailAvailable.set(null);
    } finally {
      this.checkingEmail.set(false);
    }
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.form.markAllAsTouched();

    const cp = this.form.controls.codigoPostal.value.trim();
    if (
      this.form.controls.codigoPostal.valid &&
      cp.length === 5 &&
      cp !== this.lastLookedUpCp
    ) {
      await this.buscarCodigoPostal(true);
    }

    if (this.form.invalid || this.loading() || this.cpLoading()) {
      const invalidCount = Object.values(this.form.controls).filter((c) => c.invalid).length;
      this.errorMessage.set(
        `Por favor corrige ${invalidCount === 1 ? 'el campo marcado' : `los ${invalidCount} campos marcados`} antes de continuar.`
      );
      return;
    }

    this.loading.set(true);

    try {
      const v = this.form.getRawValue();
      const res = await this.authService.register({
        nombre: v.nombre.trim(),
        segundoNombre: v.segundoNombre.trim() || undefined,
        apellidoPaterno: v.apellidoPaterno.trim(),
        apellidoMaterno: v.apellidoMaterno.trim(),
        fechaNacimiento: v.fechaNacimiento,
        curp: v.curp.trim().toUpperCase(),
        rfc: v.rfc.trim().toUpperCase(),
        correo: v.correo.trim().toLowerCase(),
        telefono: v.telefono.trim(),
        sexo: v.sexo,
        estadoCivil: v.estadoCivil,
        ocupacion: v.ocupacion.trim(),
        ingresoMensual: Number(v.ingresoMensual),
        calle: v.calle.trim(),
        numeroExterior: v.numeroExterior.trim(),
        numeroInterior: v.numeroInterior.trim() || undefined,
        colonia: v.colonia.trim(),
        municipio: v.municipio.trim(),
        estado: v.estado,
        codigoPostal: Number(v.codigoPostal),
        password: v.password,
      });
      this.successMessage.set(
        `${res.mensaje}. Cuenta: ${res.numeroCuenta}. Redirigiendo a login...`
      );
      setTimeout(() => void this.router.navigate(['/login']), 1800);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        this.applyBackendFieldErrors(err.fieldErrors);
        const details = Object.values(err.fieldErrors).join(', ');
        this.errorMessage.set(`${err.message} (${details})`);
      } else {
        this.errorMessage.set(
          err instanceof ApiError ? err.message : 'No fue posible completar el registro.'
        );
      }
    } finally {
      this.loading.set(false);
    }
  }

  private applyBackendFieldErrors(fieldErrors: Record<string, string>): void {
    for (const [key, msg] of Object.entries(fieldErrors)) {
      const ctrl = this.form.get(key);
      if (ctrl && msg) {
        ctrl.setErrors({ ...(ctrl.errors ?? {}), backend: msg });
        ctrl.markAsTouched();
      }
    }
  }

  private clearControlCustomError(
    name: keyof typeof this.form.controls,
    errorKey: string
  ): void {
    const ctrl = this.form.controls[name];
    if (ctrl.errors && errorKey in ctrl.errors) {
      const next = { ...ctrl.errors };
      delete next[errorKey];
      ctrl.setErrors(Object.keys(next).length > 0 ? next : null);
    }
  }
}
