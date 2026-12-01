import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { PostalCodeService } from '../../../core/services/postal-code.service';
import {
  BackendValidators,
  ESTADOS_CIVILES_VALIDOS,
  ESTADOS_MEXICO,
  OCUPACIONES_CATALOGO,
  RANGOS_INGRESO_MENSUAL,
  toTitleCase,
} from '../../../core/validators/backend.validators';
import { AppIconComponent } from '../../../shared/icon/icon.component';
import { UserProfile } from '../auth.models';
import { AuthService } from '../auth.service';

const MANUAL_COLONIA_OPTION = '__MANUAL__';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AppIconComponent],
  template: `
    <div class="page-container">
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="m-0 text-xl font-bold" style="color:var(--text-primary);">Mi perfil</h1>
          <p class="mt-1 text-sm" style="color:var(--text-secondary);">
            Consulta tus datos de identidad y mantén actualizados tu contacto y domicilio.
          </p>
        </div>
        <button
          type="button"
          class="btn btn-outline"
          [disabled]="loading() || saving()"
          (click)="cargarPerfil()"
        >
          <app-icon name="refresh" [size]="17" />
          <span>Recargar datos</span>
        </button>
      </div>

      @if (loading() && !profile()) {
        <div class="card" style="text-align:center;padding:48px;">
          <span class="spinner" style="width:32px;height:32px;border-width:3px;"></span>
          <p style="color:var(--text-secondary);margin-top:14px;">Cargando tu perfil...</p>
        </div>
      } @else if (loadError() && !profile()) {
        <div class="card" style="text-align:center;padding:40px;">
          <div class="alert alert-error">{{ loadError() }}</div>
          <button type="button" class="btn btn-primary" (click)="cargarPerfil()">Reintentar</button>
        </div>
      } @else if (profile(); as p) {
        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <!-- Identidad no editable -->
          <div class="card lg:col-span-4">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
              <div
                style="width:48px;height:48px;border-radius:14px;background:var(--primary-soft);color:var(--primary-light);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.1rem;"
              >
                {{ iniciales(p) }}
              </div>
              <div style="min-width:0;">
                <div style="font-weight:700;font-size:1rem;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  {{ nombreCompleto(p) }}
                </div>
                <div style="font-size:0.82rem;color:var(--text-secondary);word-break:break-all;">
                  {{ p.correo }}
                </div>
              </div>
            </div>

            <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);margin-bottom:10px;">
              Datos verificados (solo lectura)
            </div>

            <dl style="display:flex;flex-direction:column;gap:10px;margin:0;font-size:0.86rem;">
              <div style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--border-color);padding-bottom:8px;">
                <dt style="color:var(--text-secondary);">CURP</dt>
                <dd class="mono" style="margin:0;font-weight:700;color:var(--text-primary);">{{ p.curp || '—' }}</dd>
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--border-color);padding-bottom:8px;">
                <dt style="color:var(--text-secondary);">RFC</dt>
                <dd class="mono" style="margin:0;font-weight:700;color:var(--text-primary);">{{ p.rfc || '—' }}</dd>
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--border-color);padding-bottom:8px;">
                <dt style="color:var(--text-secondary);">Fecha de nacimiento</dt>
                <dd style="margin:0;font-weight:600;color:var(--text-primary);">{{ p.fechaNacimiento || '—' }}</dd>
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <dt style="color:var(--text-secondary);">Sexo</dt>
                <dd style="margin:0;font-weight:600;color:var(--text-primary);">{{ etiquetaSexo(p.sexo) }}</dd>
              </div>
            </dl>

            <p style="margin:14px 0 0;font-size:0.78rem;color:var(--text-secondary);line-height:1.45;">
              Por seguridad bancaria, el correo electrónico, CURP, RFC, fecha de nacimiento y sexo no pueden modificarse desde esta pantalla.
            </p>
          </div>

          <!-- Formulario editable -->
          <div class="card lg:col-span-8">
            <h2 style="margin:0 0 4px;font-size:1.15rem;">Editar información personal y domicilio</h2>
            <p style="margin:0 0 18px;font-size:0.88rem;color:var(--text-secondary);">
              Actualiza tus datos de contacto, ocupación o dirección registrada.
            </p>

            @if (errorMessage(); as err) {
              <div class="alert alert-error">{{ err }}</div>
            }
            @if (successMessage(); as ok) {
              <div class="alert alert-success">{{ ok }}</div>
            }

            <form [formGroup]="form" (ngSubmit)="guardarCambios()" novalidate>
              <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--primary-light);margin-bottom:10px;">
                Datos personales y contacto
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label for="prof-nombre">Primer nombre *</label>
                  <input
                    id="prof-nombre"
                    type="text"
                    maxlength="30"
                    class="form-control"
                    formControlName="nombre"
                    (input)="onLettersOnly('nombre', 30, $event)"
                    [class.is-invalid]="showErr('nombre')"
                    [class.is-valid]="showValid('nombre')"
                  />
                  @if (showErr('nombre')) {
                    <span class="field-error">{{ getErr('nombre') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-seg-nombre">Segundo nombre (opcional)</label>
                  <input
                    id="prof-seg-nombre"
                    type="text"
                    maxlength="30"
                    class="form-control"
                    formControlName="segundoNombre"
                    (input)="onLettersOnly('segundoNombre', 30, $event)"
                    [class.is-invalid]="showErr('segundoNombre')"
                  />
                  @if (showErr('segundoNombre')) {
                    <span class="field-error">{{ getErr('segundoNombre') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-ap">Apellido paterno *</label>
                  <input
                    id="prof-ap"
                    type="text"
                    maxlength="30"
                    class="form-control"
                    formControlName="apellidoPaterno"
                    (input)="onLettersOnly('apellidoPaterno', 30, $event)"
                    [class.is-invalid]="showErr('apellidoPaterno')"
                    [class.is-valid]="showValid('apellidoPaterno')"
                  />
                  @if (showErr('apellidoPaterno')) {
                    <span class="field-error">{{ getErr('apellidoPaterno') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-am">Apellido materno *</label>
                  <input
                    id="prof-am"
                    type="text"
                    maxlength="30"
                    class="form-control"
                    formControlName="apellidoMaterno"
                    (input)="onLettersOnly('apellidoMaterno', 30, $event)"
                    [class.is-invalid]="showErr('apellidoMaterno')"
                    [class.is-valid]="showValid('apellidoMaterno')"
                  />
                  @if (showErr('apellidoMaterno')) {
                    <span class="field-error">{{ getErr('apellidoMaterno') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-tel">Teléfono móvil (10 dígitos) *</label>
                  <input
                    id="prof-tel"
                    type="text"
                    inputmode="numeric"
                    maxlength="10"
                    class="form-control mono"
                    formControlName="telefono"
                    (input)="onDigitsOnly('telefono', 10, $event)"
                    [class.is-invalid]="showErr('telefono')"
                    [class.is-valid]="showValid('telefono')"
                  />
                  @if (showErr('telefono')) {
                    <span class="field-error">{{ getErr('telefono') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-ec">Estado civil *</label>
                  <select id="prof-ec" class="form-control" formControlName="estadoCivil">
                    <option value="SOLTERO">Soltero(a)</option>
                    <option value="CASADO">Casado(a)</option>
                    <option value="DIVORCIADO">Divorciado(a)</option>
                    <option value="VIUDO">Viudo(a)</option>
                    <option value="UNION_LIBRE">Unión libre</option>
                  </select>
                </div>

                <div class="form-group">
                  <label for="prof-ocupacion">Ocupación *</label>
                  <select
                    id="prof-ocupacion"
                    class="form-control"
                    formControlName="ocupacion"
                    [class.is-invalid]="showErr('ocupacion')"
                  >
                    <option value="">Selecciona una ocupación</option>
                    @for (oc of ocupacionOptions(); track oc) {
                      <option [value]="oc">{{ oc }}</option>
                    }
                  </select>
                  @if (showErr('ocupacion')) {
                    <span class="field-error">{{ getErr('ocupacion') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-ingreso">Ingreso mensual (MXN) *</label>
                  <select
                    id="prof-ingreso"
                    class="form-control"
                    formControlName="ingresoMensual"
                    [class.is-invalid]="showErr('ingresoMensual')"
                  >
                    <option value="">Selecciona un rango</option>
                    @for (rango of ingresoOptions(); track rango.value) {
                      <option [value]="rango.value">{{ rango.label }}</option>
                    }
                  </select>
                  @if (showErr('ingresoMensual')) {
                    <span class="field-error">{{ getErr('ingresoMensual') }}</span>
                  }
                </div>
              </div>

              <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--primary-light);margin:14px 0 10px;padding-top:14px;border-top:1px solid var(--border-color);">
                Domicilio
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label for="prof-cp">Código postal (5 dígitos) *</label>
                  <input
                    id="prof-cp"
                    type="text"
                    inputmode="numeric"
                    maxlength="5"
                    class="form-control mono"
                    formControlName="codigoPostal"
                    (input)="onCpInput($event)"
                    [class.is-invalid]="showErr('codigoPostal')"
                    [class.is-valid]="showValid('codigoPostal')"
                  />
                  @if (cpLoading()) {
                    <span class="field-hint">Buscando código postal...</span>
                  } @else if (cpStatus(); as msg) {
                    <span class="field-hint">{{ msg }}</span>
                  }
                  @if (showErr('codigoPostal')) {
                    <span class="field-error">{{ getErr('codigoPostal') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-estado">Estado *</label>
                  <select id="prof-estado" class="form-control" formControlName="estado">
                    @for (est of estados; track est) {
                      <option [value]="est">{{ formatearEstado(est) }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label for="prof-municipio">Municipio / Alcaldía *</label>
                  <input
                    id="prof-municipio"
                    type="text"
                    maxlength="50"
                    class="form-control"
                    formControlName="municipio"
                    (input)="onAddressInput('municipio', $event)"
                    [class.is-invalid]="showErr('municipio')"
                    [class.is-valid]="showValid('municipio')"
                  />
                  @if (showErr('municipio')) {
                    <span class="field-error">{{ getErr('municipio') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-ciudad">Ciudad (opcional)</label>
                  <input
                    id="prof-ciudad"
                    type="text"
                    maxlength="50"
                    class="form-control"
                    formControlName="ciudad"
                    (input)="onAddressInput('ciudad', $event)"
                    [class.is-invalid]="showErr('ciudad')"
                  />
                  @if (showErr('ciudad')) {
                    <span class="field-error">{{ getErr('ciudad') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-localidad">Localidad (opcional)</label>
                  <input
                    id="prof-localidad"
                    type="text"
                    maxlength="50"
                    class="form-control"
                    formControlName="localidad"
                    (input)="onAddressInput('localidad', $event)"
                    [class.is-invalid]="showErr('localidad')"
                  />
                  @if (showErr('localidad')) {
                    <span class="field-error">{{ getErr('localidad') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-colonia">Colonia *</label>
                  @if (coloniasDisponibles().length > 0 && !usarColoniaManual()) {
                    <select
                      id="prof-colonia"
                      class="form-control"
                      [value]="form.controls.colonia.value"
                      (change)="onColoniaSelect($event)"
                      [class.is-invalid]="showErr('colonia')"
                    >
                      <option value="">Selecciona tu colonia</option>
                      @for (col of coloniasDisponibles(); track col) {
                        <option [value]="col">{{ col }}</option>
                      }
                      <option [value]="manualColoniaValue">Otra colonia (escribir manualmente)</option>
                    </select>
                  } @else {
                    <input
                      id="prof-colonia"
                      type="text"
                      maxlength="50"
                      class="form-control"
                      formControlName="colonia"
                      (input)="onAddressInput('colonia', $event)"
                      [class.is-invalid]="showErr('colonia')"
                      [class.is-valid]="showValid('colonia')"
                    />
                  }
                  @if (showErr('colonia')) {
                    <span class="field-error">{{ getErr('colonia') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-calle">Calle *</label>
                  <input
                    id="prof-calle"
                    type="text"
                    maxlength="50"
                    class="form-control"
                    formControlName="calle"
                    (input)="onAddressInput('calle', $event)"
                    [class.is-invalid]="showErr('calle')"
                    [class.is-valid]="showValid('calle')"
                  />
                  @if (showErr('calle')) {
                    <span class="field-error">{{ getErr('calle') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-ext">Número exterior *</label>
                  <input
                    id="prof-ext"
                    type="text"
                    inputmode="numeric"
                    maxlength="10"
                    class="form-control mono"
                    formControlName="numeroExterior"
                    (input)="onDigitsOnly('numeroExterior', 10, $event)"
                    [class.is-invalid]="showErr('numeroExterior')"
                    [class.is-valid]="showValid('numeroExterior')"
                  />
                  @if (showErr('numeroExterior')) {
                    <span class="field-error">{{ getErr('numeroExterior') }}</span>
                  }
                </div>

                <div class="form-group">
                  <label for="prof-int">Número interior (opcional)</label>
                  <input
                    id="prof-int"
                    type="text"
                    inputmode="numeric"
                    maxlength="10"
                    class="form-control mono"
                    formControlName="numeroInterior"
                    (input)="onDigitsOnly('numeroInterior', 10, $event)"
                    [class.is-invalid]="showErr('numeroInterior')"
                  />
                  @if (showErr('numeroInterior')) {
                    <span class="field-error">{{ getErr('numeroInterior') }}</span>
                  }
                </div>
              </div>

              <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px;flex-wrap:wrap;">
                <button
                  type="button"
                  class="btn btn-outline"
                  [disabled]="saving() || !form.dirty"
                  (click)="restablecerFormulario()"
                >
                  Descartar cambios
                </button>
                <button
                  type="submit"
                  class="btn btn-primary"
                  [disabled]="form.invalid || saving() || !form.dirty"
                >
                  @if (saving()) {
                    <span class="spinner"></span> Guardando...
                  } @else {
                    <app-icon name="check" [size]="18" />
                    <span>Guardar cambios</span>
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly postalCodeService = inject(PostalCodeService);
  private readonly alert = inject(AlertService);

  readonly estados = ESTADOS_MEXICO;
  readonly manualColoniaValue = MANUAL_COLONIA_OPTION;

  readonly profile = signal<UserProfile | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly cpLoading = signal(false);
  readonly cpStatus = signal<string | null>(null);
  readonly coloniasDisponibles = signal<string[]>([]);
  readonly usarColoniaManual = signal(false);
  private lastLookedUpCp = '';

  readonly ocupacionOptions = computed(() => {
    const current = (this.profile()?.ocupacion ?? '').trim();
    const list: string[] = [...OCUPACIONES_CATALOGO];
    if (current && !list.includes(current)) {
      list.unshift(current);
    }
    return list;
  });

  readonly ingresoOptions = computed(() => {
    const currentVal = Number(this.profile()?.ingresoMensual ?? 0);
    const list: { value: string; label: string }[] = RANGOS_INGRESO_MENSUAL.map((r) => ({
      value: r.value,
      label: r.label,
    }));
    if (Number.isFinite(currentVal) && currentVal > 0) {
      const matched = list.find((item) => Math.abs(Number(item.value) - currentVal) < 0.01);
      if (!matched) {
        const formatted = new Intl.NumberFormat('es-MX', {
          style: 'currency',
          currency: 'MXN',
        }).format(currentVal);
        list.unshift({ value: currentVal.toFixed(2), label: `Actual (${formatted})` });
      }
    }
    return list;
  });

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [BackendValidators.personName('El primer nombre', true)]],
    segundoNombre: ['', [BackendValidators.personName('El segundo nombre', false)]],
    apellidoPaterno: ['', [BackendValidators.personName('El apellido paterno', true)]],
    apellidoMaterno: ['', [BackendValidators.personName('El apellido materno', true)]],
    telefono: ['', [BackendValidators.phone10()]],
    estadoCivil: ['SOLTERO', [BackendValidators.allowedValues(ESTADOS_CIVILES_VALIDOS, 'El estado civil')]],
    ocupacion: ['', [BackendValidators.occupation()]],
    ingresoMensual: ['', [BackendValidators.monthlyIncome()]],
    codigoPostal: ['', [BackendValidators.postalCode()]],
    estado: ['CIUDAD_DE_MEXICO', [BackendValidators.allowedValues(ESTADOS_MEXICO, 'El estado')]],
    municipio: ['', [BackendValidators.municipality()]],
    ciudad: ['', [Validators.maxLength(50)]],
    localidad: ['', [Validators.maxLength(50)]],
    colonia: ['', [BackendValidators.colony()]],
    calle: ['', [BackendValidators.street()]],
    numeroExterior: ['', [BackendValidators.exteriorNumber()]],
    numeroInterior: ['', [BackendValidators.interiorNumber()]],
    pais: ['México'],
  });

  ngOnInit(): void {
    void this.cargarPerfil();
  }

  async cargarPerfil(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const data = await this.authService.getProfile();
      this.profile.set(data);
      this.llenarFormulario(data);
    } catch (err) {
      this.loadError.set(
        err instanceof ApiError ? err.message : 'No se pudo cargar tu perfil.'
      );
    } finally {
      this.loading.set(false);
    }
  }

  private llenarFormulario(p: UserProfile): void {
    const rawIncome = Number(p.ingresoMensual ?? 0);
    const matchedIncome = RANGOS_INGRESO_MENSUAL.find(
      (r) => Math.abs(r.amount - rawIncome) < 0.01
    );
    const ingresoStr =
      Number.isFinite(rawIncome) && rawIncome > 0
        ? (matchedIncome ? matchedIncome.value : rawIncome.toFixed(2))
        : '';

    this.coloniasDisponibles.set([]);
    this.usarColoniaManual.set(true);
    this.cpStatus.set(null);
    this.lastLookedUpCp = (p.codigoPostal ?? '').trim();

    this.form.reset({
      nombre: p.nombre ?? '',
      segundoNombre: p.segundoNombre ?? '',
      apellidoPaterno: p.apellidoPaterno ?? '',
      apellidoMaterno: p.apellidoMaterno ?? '',
      telefono: p.telefono ?? '',
      estadoCivil: p.estadoCivil || 'SOLTERO',
      ocupacion: p.ocupacion ?? '',
      ingresoMensual: ingresoStr,
      codigoPostal: p.codigoPostal ?? '',
      estado: p.estado || 'CIUDAD_DE_MEXICO',
      municipio: p.municipio ?? '',
      ciudad: p.ciudad ?? '',
      localidad: p.localidad ?? '',
      colonia: p.colonia ?? '',
      calle: p.calle ?? '',
      numeroExterior: p.numeroExterior ?? '',
      numeroInterior: p.numeroInterior ?? '',
      pais: 'México',
    });
    this.form.markAsPristine();
  }

  restablecerFormulario(): void {
    const p = this.profile();
    if (p) {
      this.llenarFormulario(p);
      this.errorMessage.set(null);
      this.successMessage.set(null);
      void this.alert.toast('info', 'Cambios descartados');
    }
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

  onLettersOnly(
    name: 'nombre' | 'segundoNombre' | 'apellidoPaterno' | 'apellidoMaterno',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const stripped = input.value
      .replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚüÜ\s]/g, '')
      .slice(0, maxLen);
    const formatted = toTitleCase(stripped, false);
    input.value = formatted;
    this.form.controls[name].setValue(formatted);
    this.form.controls[name].markAsDirty();
  }

  onDigitsOnly(
    name: 'telefono' | 'numeroExterior' | 'numeroInterior',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    input.value = clean;
    this.form.controls[name].setValue(clean);
    this.form.controls[name].markAsDirty();
  }

  onAddressInput(
    name: 'municipio' | 'ciudad' | 'localidad' | 'colonia' | 'calle',
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = toTitleCase(input.value.slice(0, 50), false);
    input.value = clean;
    this.form.controls[name].setValue(clean);
    this.form.controls[name].markAsDirty();
  }

  onCpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, 5);
    input.value = clean;
    this.form.controls.codigoPostal.setValue(clean);
    this.form.controls.codigoPostal.markAsDirty();
    if (clean.length === 5 && clean !== this.lastLookedUpCp) {
      void this.buscarCp(clean);
    }
  }

  private async buscarCp(cp: string): Promise<void> {
    this.cpLoading.set(true);
    this.cpStatus.set(null);
    try {
      const result = await this.postalCodeService.lookup(cp);
      if (result.status !== 'found') {
        this.cpStatus.set(result.message);
        this.coloniasDisponibles.set([]);
        this.usarColoniaManual.set(true);
        return;
      }
      const info = result.data;
      this.lastLookedUpCp = cp;
      this.form.controls.estado.setValue(info.estado);
      this.form.controls.municipio.setValue(toTitleCase(info.municipio, true).slice(0, 50));
      if (info.ciudad) {
        this.form.controls.ciudad.setValue(toTitleCase(info.ciudad, true).slice(0, 50));
      }
      if (info.localidad) {
        this.form.controls.localidad.setValue(toTitleCase(info.localidad, true).slice(0, 50));
      }
      const cols = info.colonias.map((c: string) => toTitleCase(c, true).slice(0, 50));
      this.coloniasDisponibles.set(cols);
      if (cols.length > 0) {
        this.usarColoniaManual.set(false);
        this.form.controls.colonia.setValue(cols[0]);
      }
      this.form.markAsDirty();
      this.cpStatus.set(`CP encontrado (${cols.length} colonias)`);
    } catch {
      this.cpStatus.set('No se pudo consultar el código postal.');
    } finally {
      this.cpLoading.set(false);
    }
  }

  onColoniaSelect(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === MANUAL_COLONIA_OPTION) {
      this.usarColoniaManual.set(true);
      this.form.controls.colonia.setValue('');
    } else {
      this.form.controls.colonia.setValue(val);
    }
    this.form.controls.colonia.markAsDirty();
  }

  async guardarCambios(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      const msg = 'Revisa los campos marcados antes de guardar tu perfil.';
      this.errorMessage.set(msg);
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const v = this.form.getRawValue();
      const updated = await this.authService.updateProfile({
        nombre: toTitleCase(v.nombre, true),
        segundoNombre: v.segundoNombre.trim() ? toTitleCase(v.segundoNombre, true) : undefined,
        apellidoPaterno: toTitleCase(v.apellidoPaterno, true),
        apellidoMaterno: toTitleCase(v.apellidoMaterno, true),
        telefono: v.telefono.trim(),
        estadoCivil: v.estadoCivil,
        ocupacion: v.ocupacion.trim(),
        ingresoMensual: Number(v.ingresoMensual),
        calle: toTitleCase(v.calle, true),
        numeroExterior: v.numeroExterior.trim(),
        numeroInterior: v.numeroInterior.trim() || undefined,
        colonia: toTitleCase(v.colonia, true),
        localidad: v.localidad.trim() ? toTitleCase(v.localidad, true) : undefined,
        municipio: toTitleCase(v.municipio, true),
        ciudad: v.ciudad.trim() ? toTitleCase(v.ciudad, true) : undefined,
        estado: v.estado,
        pais: 'México',
        codigoPostal: Number(v.codigoPostal.trim()),
      });
      this.profile.set(updated);
      this.llenarFormulario(updated);
      const msg = updated.mensaje || 'Perfil actualizado exitosamente.';
      this.successMessage.set(msg);
      void this.alert.toast('success', msg);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'No fue posible actualizar tu perfil.';
      this.errorMessage.set(msg);
      await this.alert.error('Error al actualizar perfil', msg);
    } finally {
      this.saving.set(false);
    }
  }

  nombreCompleto(p: UserProfile): string {
    return [p.nombre, p.segundoNombre, p.apellidoPaterno, p.apellidoMaterno]
      .filter((s) => Boolean(s && s.trim()))
      .join(' ');
  }

  iniciales(p: UserProfile): string {
    const a = (p.nombre || '').trim().charAt(0).toUpperCase();
    const b = (p.apellidoPaterno || '').trim().charAt(0).toUpperCase();
    return `${a}${b}` || 'U';
  }

  etiquetaSexo(sexo: string): string {
    if (sexo === 'FEMENINO') return 'Femenino';
    if (sexo === 'MASCULINO') return 'Masculino';
    return sexo || '—';
  }

  formatearEstado(estado: string): string {
    return toTitleCase(estado.replaceAll('_', ' '), true);
  }
}
