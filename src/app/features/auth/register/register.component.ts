import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../../core/models/api-error.model';
import { AlertService } from '../../../core/services/alert.service';
import { PostalCodeService } from '../../../core/services/postal-code.service';
import { ThemeService } from '../../../core/services/theme.service';
import {
  BackendValidators,
  CURP_REGEX,
  EMAIL_FORMAT_REGEX,
  EMAIL_REGEX,
  ESTADOS_CIVILES_VALIDOS,
  ESTADOS_MEXICO,
  HOUSE_NUMBER_REGEX,
  MOBILE_MX_REGEX,
  OCUPACIONES_CATALOGO,
  PHONE_10_REGEX,
  POSTAL_CODE_5_REGEX,
  RANGOS_INGRESO_MENSUAL,
  REPEATED_DIGITS_PHONE_REGEX,
  RFC_REGEX,
  SEXOS_VALIDOS,
  birthDateToYyMmDd,
  evaluatePasswordChecklist,
  isValidTitleCase,
  isValidYyMmDd,
  toTitleCase,
} from '../../../core/validators/backend.validators';
import { AppIconComponent } from '../../../shared/icon/icon.component';
import { AuthService } from '../auth.service';

const MANUAL_COLONIA_OPTION = '__MANUAL__';

interface ValidationRuleItem {
  label: string;
  met: boolean;
}

type RegisterControlName =
  | 'nombre'
  | 'segundoNombre'
  | 'apellidoPaterno'
  | 'apellidoMaterno'
  | 'fechaNacimiento'
  | 'curp'
  | 'rfc'
  | 'sexo'
  | 'estadoCivil'
  | 'ocupacion'
  | 'ingresoMensual'
  | 'codigoPostal'
  | 'pais'
  | 'estado'
  | 'ciudad'
  | 'municipio'
  | 'localidad'
  | 'colonia'
  | 'calle'
  | 'numeroExterior'
  | 'numeroInterior'
  | 'correo'
  | 'telefono'
  | 'password'
  | 'confirmPassword';

const FIELD_LABELS: Record<RegisterControlName, string> = {
  nombre: 'Primer nombre',
  segundoNombre: 'Segundo nombre',
  apellidoPaterno: 'Apellido paterno',
  apellidoMaterno: 'Apellido materno',
  fechaNacimiento: 'Fecha de nacimiento',
  curp: 'CURP',
  rfc: 'RFC',
  sexo: 'Sexo',
  estadoCivil: 'Estado civil',
  ocupacion: 'Ocupación',
  ingresoMensual: 'Ingreso mensual',
  codigoPostal: 'Código postal',
  pais: 'País',
  estado: 'Estado',
  ciudad: 'Ciudad',
  municipio: 'Municipio / Alcaldía',
  localidad: 'Localidad',
  colonia: 'Colonia',
  calle: 'Calle',
  numeroExterior: 'Número exterior',
  numeroInterior: 'Número interior',
  correo: 'Correo electrónico',
  telefono: 'Teléfono móvil',
  password: 'Contraseña',
  confirmPassword: 'Confirmar contraseña',
};

const STEP_1_FIELDS: readonly RegisterControlName[] = [
  'nombre',
  'segundoNombre',
  'apellidoPaterno',
  'apellidoMaterno',
  'fechaNacimiento',
  'sexo',
  'curp',
  'rfc',
  'estadoCivil',
  'ocupacion',
  'ingresoMensual',
];

const STEP_2_FIELDS: readonly RegisterControlName[] = [
  'codigoPostal',
  'estado',
  'municipio',
  'colonia',
  'calle',
  'numeroExterior',
  'numeroInterior',
];

const STEP_3_FIELDS: readonly RegisterControlName[] = [
  'correo',
  'telefono',
  'password',
  'confirmPassword',
];

const REGISTER_STEPS: readonly { step: 1 | 2 | 3; title: string; subtitle: string; icon: 'user' | 'map-pin' | 'lock' }[] = [
  { step: 1, title: 'Datos personales', subtitle: 'Identidad e ingresos', icon: 'user' },
  { step: 2, title: 'Domicilio', subtitle: 'Código postal y dirección', icon: 'map-pin' },
  { step: 3, title: 'Contacto y seguridad', subtitle: 'Correo, teléfono y contraseña', icon: 'lock' },
];

const REQUIRED_SUMMARY_ORDER: readonly RegisterControlName[] = [
  'nombre',
  'apellidoPaterno',
  'apellidoMaterno',
  'fechaNacimiento',
  'curp',
  'rfc',
  'ocupacion',
  'ingresoMensual',
  'codigoPostal',
  'estado',
  'municipio',
  'colonia',
  'calle',
  'numeroExterior',
  'correo',
  'telefono',
  'password',
  'confirmPassword',
];

function computeBirthDateLimit(yearsAgo: number): string {
  const now = new Date();
  const limit = new Date(now.getFullYear() - yearsAgo, now.getMonth(), now.getDate());
  const y = limit.getFullYear();
  const m = String(limit.getMonth() + 1).padStart(2, '0');
  const d = String(limit.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AppIconComponent],
  template: `
    <div class="min-h-screen bg-[#f7f6fa] text-zinc-900 dark:bg-[#0f0d16] dark:text-zinc-100">
      <header class="border-b border-zinc-200 bg-white dark:border-[#2f2942] dark:bg-[#181424]">
        <div class="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div class="flex items-center gap-2.5">
            <span
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-800 text-white dark:bg-violet-600"
            >
              <app-icon name="landmark" [size]="20" />
            </span>
            <div class="leading-tight">
              <div class="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                GestoPago Banco Digital
              </div>
              <div class="text-xs text-zinc-500 dark:text-zinc-400">Apertura de cuenta digital</div>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-violet-800 transition hover:border-violet-300 hover:bg-violet-50 dark:border-[#3a3352] dark:bg-[#1c1829] dark:text-violet-300 dark:hover:bg-[#261f3d]"
              [attr.aria-label]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              [title]="themeService.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              (click)="themeService.toggle()"
            >
              <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="18" />
            </button>
            <a
              routerLink="/login"
              class="rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-sm font-medium text-violet-800 transition hover:border-violet-300 hover:bg-violet-50 hover:no-underline dark:border-[#3a3352] dark:bg-[#1c1829] dark:text-violet-300 dark:hover:bg-[#261f3d]"
            >
              Ya tengo cuenta
            </a>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div class="mb-6">
          <h1 class="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Crear cuenta</h1>
          <p class="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Completa tu registro en 3 pasos sencillos. Cada sección valida tus datos antes de avanzar.
          </p>
        </div>

        <!-- Indicador de pasos -->
        <nav aria-label="Pasos del registro" class="mb-6">
          <ol class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            @for (item of steps; track item.step) {
              <li>
                <button
                  type="button"
                  (click)="irAPaso(item.step)"
                  [disabled]="item.step > currentStep() && !canNavigateToStep(item.step)"
                  class="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-55"
                  [class.border-violet-600]="currentStep() === item.step"
                  [class.bg-violet-50]="currentStep() === item.step"
                  [class.dark:border-violet-500]="currentStep() === item.step"
                  [class.dark:bg-violet-950/50]="currentStep() === item.step"
                  [class.border-emerald-400]="currentStep() > item.step && isStepComplete(item.step)"
                  [class.bg-white]="currentStep() !== item.step"
                  [class.border-zinc-200]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                  [class.dark:bg-[#1c1829]]="currentStep() !== item.step"
                  [class.dark:border-[#2f2942]]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                >
                  <span
                    class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    [class.bg-violet-800]="currentStep() === item.step"
                    [class.text-white]="currentStep() === item.step || (currentStep() > item.step && isStepComplete(item.step))"
                    [class.bg-emerald-600]="currentStep() > item.step && isStepComplete(item.step)"
                    [class.bg-zinc-200]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                    [class.text-zinc-600]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                    [class.dark:bg-[#2f2942]]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                    [class.dark:text-zinc-300]="currentStep() < item.step || (currentStep() > item.step && !isStepComplete(item.step))"
                  >
                    @if (currentStep() > item.step && isStepComplete(item.step)) {
                      <app-icon name="check" [size]="16" />
                    } @else {
                      {{ item.step }}
                    }
                  </span>
                  <div class="min-w-0 leading-tight">
                    <div class="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {{ item.title }}
                    </div>
                    <div class="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {{ item.subtitle }}
                    </div>
                  </div>
                </button>
              </li>
            }
          </ol>
        </nav>

        @if (errorMessage(); as err) {
          <div class="alert alert-error">
            {{ err }}
          </div>
        }
        @if (successMessage(); as ok) {
          <div class="alert alert-success">
            {{ ok }}
          </div>
        }

        <form
          [formGroup]="form"
          (ngSubmit)="submit()"
          novalidate
          class="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white shadow-xs dark:divide-[#2f2942] dark:border-[#2f2942] dark:bg-[#1c1829]"
        >
          <!-- 1. Datos personales -->
          @if (currentStep() === 1) {
          <section class="p-5 sm:p-7">
            <div class="mb-5 flex items-baseline justify-between gap-2">
              <div>
                <h2 class="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  <app-icon name="user" [size]="18" class="text-violet-700" />
                  <span>1. Datos personales</span>
                </h2>
                <p class="text-sm text-zinc-500 dark:text-zinc-300">
                  Los nombres se formatean en Title Case y no aceptan números.
                </p>
              </div>
              <span class="text-sm font-medium text-violet-700">Obligatorio *</span>
            </div>

            <div class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
              <div>
                <label for="reg-nombre" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Primer nombre *
                </label>
                <input
                  id="reg-nombre"
                  type="text"
                  maxlength="30"
                  autocomplete="given-name"
                  formControlName="nombre"
                  placeholder="Nombre"
                  (focus)="focusedField.set('nombre')"
                  (input)="onLettersOnlyTitleCase('nombre', 30, $event)"
                  (blur)="onTitleCaseBlur('nombre')"
                  [class]="inputClass('nombre')"
                />
                @if (shouldShowRules('nombre')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('nombre'); track rule.label) {
                      <li [class]="ruleClass('nombre', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-segundo-nombre" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Segundo nombre (opcional)
                </label>
                <input
                  id="reg-segundo-nombre"
                  type="text"
                  maxlength="30"
                  autocomplete="additional-name"
                  formControlName="segundoNombre"
                  placeholder="Segundo nombre"
                  (focus)="focusedField.set('segundoNombre')"
                  (input)="onLettersOnlyTitleCase('segundoNombre', 30, $event)"
                  (blur)="onTitleCaseBlur('segundoNombre')"
                  [class]="inputClass('segundoNombre', true)"
                />
                @if (shouldShowRules('segundoNombre') && form.controls.segundoNombre.value.length > 0) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('segundoNombre'); track rule.label) {
                      <li [class]="ruleClass('segundoNombre', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-paterno" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Apellido paterno *
                </label>
                <input
                  id="reg-paterno"
                  type="text"
                  maxlength="30"
                  autocomplete="family-name"
                  formControlName="apellidoPaterno"
                  placeholder="Apellido paterno"
                  (focus)="focusedField.set('apellidoPaterno')"
                  (input)="onLettersOnlyTitleCase('apellidoPaterno', 30, $event)"
                  (blur)="onTitleCaseBlur('apellidoPaterno')"
                  [class]="inputClass('apellidoPaterno')"
                />
                @if (shouldShowRules('apellidoPaterno')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('apellidoPaterno'); track rule.label) {
                      <li [class]="ruleClass('apellidoPaterno', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-materno" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Apellido materno *
                </label>
                <input
                  id="reg-materno"
                  type="text"
                  maxlength="30"
                  formControlName="apellidoMaterno"
                  placeholder="Apellido materno"
                  (focus)="focusedField.set('apellidoMaterno')"
                  (input)="onLettersOnlyTitleCase('apellidoMaterno', 30, $event)"
                  (blur)="onTitleCaseBlur('apellidoMaterno')"
                  [class]="inputClass('apellidoMaterno')"
                />
                @if (shouldShowRules('apellidoMaterno')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('apellidoMaterno'); track rule.label) {
                      <li [class]="ruleClass('apellidoMaterno', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-fecha" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Fecha de nacimiento *
                </label>
                <input
                  id="reg-fecha"
                  type="date"
                  [max]="maxBirthDate"
                  [min]="minBirthDate"
                  formControlName="fechaNacimiento"
                  (focus)="focusedField.set('fechaNacimiento')"
                  [class]="inputClass('fechaNacimiento')"
                />
                @if (shouldShowRules('fechaNacimiento')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('fechaNacimiento'); track rule.label) {
                      <li [class]="ruleClass('fechaNacimiento', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-sexo" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Sexo *
                </label>
                <select
                  id="reg-sexo"
                  formControlName="sexo"
                  (focus)="focusedField.set('sexo')"
                  [class]="inputClass('sexo')"
                >
                  <option value="MASCULINO">Masculino</option>
                  <option value="FEMENINO">Femenino</option>
                </select>
              </div>

              <div>
                <label for="reg-curp" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  CURP *
                </label>
                <input
                  id="reg-curp"
                  type="text"
                  maxlength="18"
                  formControlName="curp"
                  placeholder="Ej. ABCD990101HDFRRL01"
                  (focus)="focusedField.set('curp')"
                  (input)="onUppercaseAlnum('curp', 18, $event)"
                  (blur)="verificarDisponibilidadCurp()"
                  [class]="inputClass('curp') + ' font-mono uppercase'"
                />
                @if (checkingCurp()) {
                  <p class="mt-1.5 text-xs text-violet-700 dark:text-violet-400">Verificando disponibilidad de CURP...</p>
                }
                @if (shouldShowRules('curp')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('curp'); track rule.label) {
                      <li [class]="ruleClass('curp', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-rfc" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  RFC *
                </label>
                <input
                  id="reg-rfc"
                  type="text"
                  maxlength="13"
                  formControlName="rfc"
                  placeholder="Ej. ABCD990101XX1"
                  (focus)="focusedField.set('rfc')"
                  (input)="onUppercaseRfc($event)"
                  (blur)="verificarDisponibilidadRfc()"
                  [class]="inputClass('rfc') + ' font-mono uppercase'"
                />
                @if (checkingRfc()) {
                  <p class="mt-1.5 text-xs text-violet-700 dark:text-violet-400">Verificando disponibilidad de RFC...</p>
                }
                @if (shouldShowRules('rfc')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('rfc'); track rule.label) {
                      <li [class]="ruleClass('rfc', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-civil" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Estado civil *
                </label>
                <select
                  id="reg-civil"
                  formControlName="estadoCivil"
                  (focus)="focusedField.set('estadoCivil')"
                  [class]="inputClass('estadoCivil')"
                >
                  <option value="SOLTERO">Soltero(a)</option>
                  <option value="CASADO">Casado(a)</option>
                  <option value="DIVORCIADO">Divorciado(a)</option>
                  <option value="VIUDO">Viudo(a)</option>
                  <option value="UNION_LIBRE">Unión libre</option>
                </select>
              </div>

              <div>
                <label for="reg-ocupacion" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Ocupación *
                </label>
                <select
                  id="reg-ocupacion"
                  formControlName="ocupacion"
                  (focus)="focusedField.set('ocupacion')"
                  (blur)="onTrimBlur('ocupacion')"
                  [class]="inputClass('ocupacion')"
                >
                  <option value="">Selecciona tu ocupación...</option>
                  @for (oc of ocupaciones; track oc) {
                    <option [value]="oc">{{ oc }}</option>
                  }
                </select>
                @if (shouldShowRules('ocupacion')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('ocupacion'); track rule.label) {
                      <li [class]="ruleClass('ocupacion', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-ingreso" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Ingreso mensual (MXN) *
                </label>
                <select
                  id="reg-ingreso"
                  formControlName="ingresoMensual"
                  (focus)="focusedField.set('ingresoMensual')"
                  (blur)="onTrimBlur('ingresoMensual')"
                  [class]="inputClass('ingresoMensual')"
                >
                  <option value="">Selecciona un rango de ingreso...</option>
                  @for (rango of rangosIngreso; track rango.value) {
                    <option [value]="rango.value">{{ rango.label }}</option>
                  }
                </select>
                @if (shouldShowRules('ingresoMensual')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('ingresoMensual'); track rule.label) {
                      <li [class]="ruleClass('ingresoMensual', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>
            </div>
          </section>
          }

          <!-- 2. Domicilio -->
          @if (currentStep() === 2) {
          <section class="p-5 sm:p-7">
            <div class="mb-5">
              <h2 class="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
                <app-icon name="map-pin" [size]="18" class="text-violet-700" />
                <span>2. Domicilio</span>
              </h2>
              <p class="text-sm text-zinc-500 dark:text-zinc-300">
                Al escribir tu código postal de 5 dígitos se consultará Postalia para rellenar país,
                estado, ciudad, municipio, localidad y colonias.
              </p>
            </div>

            <div class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
              <div>
                <label for="reg-cp" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Código postal *
                </label>
                <input
                  id="reg-cp"
                  type="text"
                  inputmode="numeric"
                  maxlength="5"
                  autocomplete="postal-code"
                  formControlName="codigoPostal"
                  placeholder="Código postal"
                  (focus)="focusedField.set('codigoPostal')"
                  (input)="onCodigoPostalInput($event)"
                  (change)="onCodigoPostalInput($event)"
                  (blur)="onTrimBlur('codigoPostal')"
                  [class]="inputClass('codigoPostal') + ' font-mono'"
                />

                @if (cpLoading()) {
                  <p class="mt-1.5 text-sm text-violet-700 dark:text-violet-400">Consultando código postal en Postalia...</p>
                } @else if (cpStatusMessage(); as cpMsg) {
                  <p
                    class="mt-1.5 text-sm font-medium"
                    [class.text-emerald-700]="cpVerified()"
                    [class.dark:text-emerald-400]="cpVerified()"
                    [class.text-zinc-600]="!cpVerified()"
                    [class.dark:text-zinc-300]="!cpVerified()"
                  >
                    {{ cpMsg }}
                  </p>
                }

                @if (shouldShowRules('codigoPostal')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('codigoPostal'); track rule.label) {
                      <li [class]="ruleClass('codigoPostal', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-pais" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  País
                </label>
                <input
                  id="reg-pais"
                  type="text"
                  maxlength="50"
                  formControlName="pais"
                  placeholder="País"
                  (focus)="focusedField.set('pais')"
                  (input)="onLettersOnlyTitleCase('pais', 50, $event)"
                  (blur)="onTitleCaseBlur('pais')"
                  [class]="inputClass('pais', true)"
                />
              </div>

              <div>
                <label for="reg-estado" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Estado *
                </label>
                <select
                  id="reg-estado"
                  formControlName="estado"
                  (focus)="focusedField.set('estado')"
                  [class]="inputClass('estado')"
                >
                  @for (e of estados; track e) {
                    <option [value]="e">{{ formatEstadoLabel(e) }}</option>
                  }
                </select>
              </div>

              <div>
                <label for="reg-ciudad" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Ciudad
                </label>
                <input
                  id="reg-ciudad"
                  type="text"
                  maxlength="50"
                  formControlName="ciudad"
                  placeholder="Ciudad"
                  (focus)="focusedField.set('ciudad')"
                  (input)="onMunicipalityTextInput('ciudad', $event)"
                  (blur)="onTitleCaseBlur('ciudad')"
                  [class]="inputClass('ciudad', true)"
                />
              </div>

              <div>
                <label for="reg-municipio" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Municipio / Alcaldía *
                </label>
                <input
                  id="reg-municipio"
                  type="text"
                  maxlength="50"
                  formControlName="municipio"
                  placeholder="Municipio / Alcaldía"
                  (focus)="focusedField.set('municipio')"
                  (input)="onMunicipalityTextInput('municipio', $event)"
                  (blur)="onTitleCaseBlur('municipio')"
                  [class]="inputClass('municipio')"
                />
                @if (shouldShowRules('municipio')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('municipio'); track rule.label) {
                      <li [class]="ruleClass('municipio', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-localidad" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Localidad
                </label>
                <input
                  id="reg-localidad"
                  type="text"
                  maxlength="50"
                  formControlName="localidad"
                  placeholder="Localidad"
                  (focus)="focusedField.set('localidad')"
                  (input)="onAddressTitleCaseInput('localidad', $event)"
                  (blur)="onTitleCaseBlur('localidad')"
                  [class]="inputClass('localidad', true)"
                />
              </div>

              <div>
                <label for="reg-colonia" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Colonia *
                </label>
                @if (coloniasDisponibles().length > 0 && !usarColoniaManual()) {
                  <select
                    id="reg-colonia"
                    [value]="form.controls.colonia.value"
                    (focus)="focusedField.set('colonia')"
                    (change)="onColoniaSelectChange($event)"
                    (blur)="form.controls.colonia.markAsTouched()"
                    [class]="inputClass('colonia')"
                  >
                    <option value="">Selecciona una colonia...</option>
                    @for (col of coloniasDisponibles(); track col) {
                      <option [value]="col">{{ col }}</option>
                    }
                    <option [value]="manualColoniaValue">Otra colonia (escribir manualmente)</option>
                  </select>
                } @else {
                  <div class="flex gap-2">
                    <input
                      id="reg-colonia"
                      type="text"
                      maxlength="50"
                      formControlName="colonia"
                      placeholder="Colonia"
                      (focus)="focusedField.set('colonia')"
                      (input)="onAddressTitleCaseInput('colonia', $event)"
                      (blur)="onTitleCaseBlur('colonia')"
                      [class]="inputClass('colonia')"
                    />
                    @if (coloniasDisponibles().length > 0) {
                      <button
                        type="button"
                        class="shrink-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-violet-800 hover:bg-violet-50"
                        (click)="volverAListaColonias()"
                      >
                        Ver lista
                      </button>
                    }
                  </div>
                }
                @if (shouldShowRules('colonia')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('colonia'); track rule.label) {
                      <li [class]="ruleClass('colonia', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-calle" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Calle *
                </label>
                <input
                  id="reg-calle"
                  type="text"
                  maxlength="50"
                  autocomplete="street-address"
                  formControlName="calle"
                  placeholder="Calle"
                  (focus)="focusedField.set('calle')"
                  (input)="onAddressTitleCaseInput('calle', $event)"
                  (blur)="onTitleCaseBlur('calle')"
                  [class]="inputClass('calle')"
                />
                @if (shouldShowRules('calle')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('calle'); track rule.label) {
                      <li [class]="ruleClass('calle', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-num-ext" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Número exterior *
                </label>
                <input
                  id="reg-num-ext"
                  type="text"
                  inputmode="numeric"
                  maxlength="10"
                  formControlName="numeroExterior"
                  placeholder="Número exterior"
                  (focus)="focusedField.set('numeroExterior')"
                  (input)="onDigitsOnly('numeroExterior', 10, $event)"
                  (blur)="onTrimBlur('numeroExterior')"
                  [class]="inputClass('numeroExterior') + ' font-mono'"
                />
                @if (shouldShowRules('numeroExterior')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('numeroExterior'); track rule.label) {
                      <li [class]="ruleClass('numeroExterior', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-num-int" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Número interior (opcional)
                </label>
                <input
                  id="reg-num-int"
                  type="text"
                  inputmode="numeric"
                  maxlength="10"
                  formControlName="numeroInterior"
                  placeholder="Número interior"
                  (focus)="focusedField.set('numeroInterior')"
                  (input)="onDigitsOnly('numeroInterior', 10, $event)"
                  (blur)="onTrimBlur('numeroInterior')"
                  [class]="inputClass('numeroInterior', true) + ' font-mono'"
                />
                @if (shouldShowRules('numeroInterior') && form.controls.numeroInterior.value.length > 0) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('numeroInterior'); track rule.label) {
                      <li [class]="ruleClass('numeroInterior', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>
            </div>
          </section>
          }

          <!-- 3. Contacto y contraseña -->
          @if (currentStep() === 3) {
          <section class="p-5 sm:p-7">
            <div class="mb-5">
              <h2 class="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
                <app-icon name="lock" [size]="18" class="text-violet-700" />
                <span>3. Contacto y seguridad</span>
              </h2>
              <p class="text-sm text-zinc-500 dark:text-zinc-300">
                Los últimos 4 dígitos de tu teléfono serán tu NIP transaccional inicial.
              </p>
            </div>

            <div class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
              <div>
                <label for="reg-correo" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Correo electrónico *
                </label>
                <input
                  id="reg-correo"
                  type="email"
                  maxlength="50"
                  autocomplete="email"
                  formControlName="correo"
                  placeholder="Correo electrónico"
                  (focus)="focusedField.set('correo')"
                  (input)="onCorreoInput($event)"
                  (blur)="verificarDisponibilidadCorreo()"
                  [class]="inputClass('correo')"
                />
                @if (checkingEmail()) {
                  <p class="mt-1.5 text-xs text-violet-700">Verificando disponibilidad...</p>
                }
                @if (shouldShowRules('correo')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('correo'); track rule.label) {
                      <li [class]="ruleClass('correo', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-tel" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Teléfono móvil (10 dígitos) *
                </label>
                <input
                  id="reg-tel"
                  type="text"
                  inputmode="numeric"
                  maxlength="10"
                  autocomplete="tel-national"
                  formControlName="telefono"
                  placeholder="Teléfono móvil"
                  (focus)="focusedField.set('telefono')"
                  (input)="onDigitsOnly('telefono', 10, $event)"
                  (blur)="onTrimBlur('telefono')"
                  [class]="inputClass('telefono') + ' font-mono'"
                />
                @if (shouldShowRules('telefono')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('telefono'); track rule.label) {
                      <li [class]="ruleClass('telefono', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-pass" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Contraseña *
                </label>
                <div class="flex gap-2">
                  <input
                    id="reg-pass"
                    [type]="showPassword() ? 'text' : 'password'"
                    maxlength="12"
                    autocomplete="new-password"
                    formControlName="password"
                    placeholder="Contraseña"
                    (focus)="focusedField.set('password')"
                    (input)="onPasswordInput($event)"
                    [class]="inputClass('password')"
                  />
                  <button
                    type="button"
                    class="inline-flex shrink-0 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-2 text-violet-800 transition hover:border-violet-300 hover:bg-violet-50 dark:border-[#3a3352] dark:bg-[#14111f] dark:text-violet-300 dark:hover:bg-[#261f3d]"
                    [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                    [title]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                    (click)="showPassword.set(!showPassword())"
                  >
                    <app-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="19" />
                  </button>
                </div>
                @if (shouldShowRules('password')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('password'); track rule.label) {
                      <li [class]="ruleClass('password', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <div>
                <label for="reg-pass-confirm" class="mb-1 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Confirmar contraseña *
                </label>
                <input
                  id="reg-pass-confirm"
                  [type]="showPassword() ? 'text' : 'password'"
                  maxlength="12"
                  autocomplete="new-password"
                  formControlName="confirmPassword"
                  placeholder="Confirmar contraseña"
                  (focus)="focusedField.set('confirmPassword')"
                  (input)="onConfirmPasswordInput($event)"
                  [class]="inputClass('confirmPassword')"
                />
                @if (shouldShowRules('confirmPassword')) {
                  <ul class="mt-1.5 space-y-0.5 text-sm">
                    @for (rule of fieldRules('confirmPassword'); track rule.label) {
                      <li [class]="ruleClass('confirmPassword', rule.met)">
                        <app-icon [name]="rule.met ? 'check' : 'x'" [size]="14" />
                        <span>{{ rule.label }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>
            </div>
          </section>
          }

          <!-- Resumen de faltantes del paso actual y navegación -->
          <section class="bg-zinc-50/70 p-5 sm:p-7 dark:bg-[#14111f]">
            @if (pendingFieldsCurrentStep().length > 0) {
              <div
                class="mb-4 rounded-lg border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm text-zinc-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-zinc-300"
              >
                <div class="font-semibold text-violet-900 dark:text-violet-300">
                  Paso {{ currentStep() }} de 3 — Faltan {{ pendingFieldsCurrentStep().length }}
                  {{ pendingFieldsCurrentStep().length === 1 ? 'campo por completar o corregir' : 'campos por completar o corregir' }}:
                </div>
                <p class="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {{ pendingFieldsCurrentStep().join(', ') }}
                </p>
              </div>
            }

            <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              @if (currentStep() > 1) {
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-[#3a3352] dark:bg-[#1c1829] dark:text-zinc-200 dark:hover:bg-[#261f3d]"
                  [disabled]="loading()"
                  (click)="pasoAnterior()"
                >
                  <app-icon name="arrow-left" [size]="18" />
                  <span>Anterior</span>
                </button>
              } @else {
                <div></div>
              }

              @if (currentStep() < 3) {
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-800 px-6 py-3 text-base font-semibold text-white transition hover:bg-violet-900 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 dark:bg-violet-600 dark:hover:bg-violet-700 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                  [disabled]="!canAdvanceCurrentStep()"
                  (click)="siguientePaso()"
                >
                  @if (checkingCurp() || checkingRfc() || cpLoading()) {
                    <span class="spinner"></span>
                    <span>Validando...</span>
                  } @else {
                    <span>{{ currentStep() === 1 ? 'Siguiente: Domicilio' : 'Siguiente: Contacto y seguridad' }}</span>
                    <app-icon name="arrow-left" [size]="18" class="rotate-180" />
                  }
                </button>
              } @else {
                <button
                  type="submit"
                  class="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-800 px-6 py-3 text-base font-semibold text-white transition hover:bg-violet-900 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 dark:bg-violet-600 dark:hover:bg-violet-700 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                  [disabled]="!canSubmit()"
                >
                  @if (loading() || checkingEmail()) {
                    <span class="spinner"></span>
                    <span>{{ checkingEmail() ? 'Verificando correo...' : 'Creando cuenta...' }}</span>
                  } @else {
                    <app-icon name="user-plus" [size]="19" />
                    <span>Crear cuenta</span>
                  }
                </button>
              }
            </div>
          </section>
        </form>
      </main>

      @if (createdAccountModal(); as created) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-created-title"
        >
          <div class="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div class="mb-4 flex items-center gap-3">
              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <app-icon name="check" [size]="24" />
              </div>
              <div>
                <h2 id="modal-created-title" class="m-0 text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  ¡Cuenta creada con éxito!
                </h2>
                <p class="m-0 text-xs text-zinc-500 dark:text-zinc-400">
                  Guarda tu NIP transaccional antes de continuar.
                </p>
              </div>
            </div>

            <div class="mb-4 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-950/60">
              <div class="flex items-center justify-between gap-2">
                <span class="text-zinc-500 dark:text-zinc-400">Número de cuenta</span>
                <span class="font-mono font-bold text-zinc-900 dark:text-zinc-100">{{ created.numeroCuenta }}</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-zinc-500 dark:text-zinc-400">Saldo inicial</span>
                <span class="font-bold text-emerald-700 dark:text-emerald-400">
                  {{ created.saldoInicial | currency:'MXN':'symbol':'1.2-2' }}
                </span>
              </div>
            </div>

            <div class="mb-4 rounded-xl border border-violet-300 bg-violet-50 p-4 text-center dark:border-violet-800 dark:bg-violet-950/40">
              <div class="mb-1 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                <app-icon name="key" [size]="14" />
                <span>Tu NIP transaccional inicial</span>
              </div>
              <div class="my-1 font-mono text-3xl font-extrabold tracking-[0.35em] text-violet-950 dark:text-white">
                {{ created.nipInicial }}
              </div>
              <button
                type="button"
                class="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 transition hover:bg-violet-100 dark:border-violet-700 dark:bg-zinc-900 dark:text-violet-200 dark:hover:bg-violet-900/40"
                (click)="copiarNipInicial(created.nipInicial)"
              >
                <app-icon [name]="nipCopied() ? 'check' : 'key'" [size]="14" />
                <span>{{ nipCopied() ? 'NIP copiado' : 'Copiar NIP' }}</span>
              </button>
              <p class="mt-3 mb-0 text-xs leading-relaxed text-violet-900/80 dark:text-violet-200/80">
                Usarás este NIP de 4 dígitos para autorizar tus compras y pagos. También podrás
                <strong>verlo o cambiarlo</strong> en cualquier momento desde la sección de <strong>Seguridad</strong>.
              </p>
            </div>

            <button
              type="button"
              class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-900 dark:bg-violet-600 dark:hover:bg-violet-700"
              (click)="continuarAlLogin()"
            >
              <span>Entendido, ir a iniciar sesión</span>
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly postalCodeService = inject(PostalCodeService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly themeService = inject(ThemeService);

  readonly estados = ESTADOS_MEXICO;
  readonly ocupaciones = OCUPACIONES_CATALOGO;
  readonly rangosIngreso = RANGOS_INGRESO_MENSUAL;
  readonly steps = REGISTER_STEPS;
  readonly maxBirthDate = computeBirthDateLimit(18);
  readonly minBirthDate = computeBirthDateLimit(100);
  readonly manualColoniaValue = MANUAL_COLONIA_OPTION;

  readonly currentStep = signal<1 | 2 | 3>(1);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly focusedField = signal<RegisterControlName | null>(null);
  readonly createdAccountModal = signal<{
    numeroCuenta: string;
    saldoInicial: number;
    nipInicial: string;
    correo: string;
  } | null>(null);
  readonly nipCopied = signal(false);

  readonly cpLoading = signal(false);
  readonly cpVerified = signal(false);
  readonly cpStatusMessage = signal<string | null>(null);
  readonly coloniasDisponibles = signal<string[]>([]);
  readonly usarColoniaManual = signal(false);
  private lastLookedUpCp = '';

  readonly checkingCurp = signal(false);
  readonly curpAvailable = signal<boolean | null>(null);
  private lastCheckedCurp = '';

  readonly checkingRfc = signal(false);
  readonly rfcAvailable = signal<boolean | null>(null);
  private lastCheckedRfc = '';

  readonly checkingEmail = signal(false);
  readonly emailAvailable = signal<boolean | null>(null);
  private lastCheckedEmail = '';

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
      ocupacion: ['', [BackendValidators.occupation()]],
      ingresoMensual: ['', [BackendValidators.monthlyIncome()]],
      codigoPostal: ['', [BackendValidators.postalCode()]],
      pais: [''],
      estado: [
        'CIUDAD_DE_MEXICO',
        [BackendValidators.allowedValues(ESTADOS_MEXICO, 'El estado')],
      ],
      ciudad: [''],
      municipio: ['', [BackendValidators.municipality()]],
      localidad: [''],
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

  private readonly formTick = signal(0);

  readonly pendingFields = computed(() => {
    this.formTick();
    const missing: string[] = [];
    for (const key of REQUIRED_SUMMARY_ORDER) {
      if (this.form.controls[key].invalid) {
        missing.push(FIELD_LABELS[key]);
      }
    }
    if (this.form.controls.segundoNombre.invalid) {
      missing.push(FIELD_LABELS.segundoNombre);
    }
    if (this.form.controls.numeroInterior.invalid) {
      missing.push(FIELD_LABELS.numeroInterior);
    }
    return missing;
  });

  readonly pendingFieldsCurrentStep = computed(() => {
    this.formTick();
    return this.getMissingForStep(this.currentStep());
  });

  readonly canAdvanceCurrentStep = computed(() => {
    this.formTick();
    const step = this.currentStep();
    if (this.loading()) return false;
    if (step === 1) {
      return (
        this.getMissingForStep(1).length === 0 &&
        !this.checkingCurp() &&
        !this.checkingRfc() &&
        this.curpAvailable() !== false &&
        this.rfcAvailable() !== false
      );
    }
    if (step === 2) {
      return this.getMissingForStep(2).length === 0 && !this.cpLoading();
    }
    return false;
  });

  readonly canSubmit = computed(() => {
    this.formTick();
    return (
      this.form.valid &&
      !this.loading() &&
      !this.cpLoading() &&
      !this.checkingCurp() &&
      !this.checkingRfc() &&
      !this.checkingEmail() &&
      this.curpAvailable() !== false &&
      this.rfcAvailable() !== false &&
      this.emailAvailable() !== false
    );
  });

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.formTick.update((n) => n + 1));

    this.form.statusChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.formTick.update((n) => n + 1));

    this.form.controls.fechaNacimiento.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.form.controls.curp.updateValueAndValidity({ emitEvent: false });
        this.form.controls.rfc.updateValueAndValidity({ emitEvent: false });
      });

    this.form.controls.sexo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.form.controls.curp.updateValueAndValidity({ emitEvent: false });
      });
  }

  formatEstadoLabel(code: string): string {
    return toTitleCase(code.replaceAll('_', ' '));
  }

  inputClass(name: RegisterControlName, optional = false): string {
    const base =
      'w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:ring-2 dark:bg-[#14111f] dark:text-zinc-100 dark:placeholder:text-zinc-500';
    const c = this.form.controls[name];
    const hasVal = String(c.value ?? '').trim().length > 0;

    if (c.invalid && (c.dirty || c.touched)) {
      return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500/70`;
    }
    if (c.valid && (c.dirty || c.touched) && hasVal) {
      if (
        (name === 'correo' && this.emailAvailable() === false) ||
        (name === 'curp' && this.curpAvailable() === false) ||
        (name === 'rfc' && this.rfcAvailable() === false)
      ) {
        return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500/70`;
      }
      return `${base} border-emerald-500 focus:border-violet-700 focus:ring-violet-700/15 dark:border-emerald-500/70`;
    }
    if (optional && hasVal && c.valid) {
      return `${base} border-zinc-300 focus:border-violet-700 focus:ring-violet-700/15 dark:border-[#3a3352] dark:focus:border-violet-500`;
    }
    return `${base} border-zinc-300 focus:border-violet-700 focus:ring-violet-700/15 dark:border-[#3a3352] dark:focus:border-violet-500`;
  }

  shouldShowRules(name: RegisterControlName): boolean {
    const c = this.form.controls[name];
    return (this.focusedField() === name || c.dirty || c.touched) && this.fieldRules(name).length > 0;
  }

  ruleClass(name: RegisterControlName, met: boolean): string {
    if (met) {
      return 'flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400';
    }
    const c = this.form.controls[name];
    if (c.dirty || c.touched) {
      return 'flex items-center gap-1.5 text-rose-700 dark:text-rose-400';
    }
    return 'flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400';
  }

  fieldRules(name: RegisterControlName): ValidationRuleItem[] {
    const firstPending = this.allFieldRules(name).find((rule) => !rule.met);
    return firstPending ? [firstPending] : [];
  }

  private allFieldRules(name: RegisterControlName): ValidationRuleItem[] {
    this.formTick();
    const ctrl = this.form.controls[name];
    const raw = String(ctrl.value ?? '');
    const v = raw.trim();

    switch (name) {
      case 'nombre':
      case 'apellidoPaterno':
      case 'apellidoMaterno':
        return [
          { label: 'Mínimo 2 caracteres (obligatorio)', met: v.length >= 2 && v.length <= 50 },
          { label: 'Formato Title Case', met: isValidTitleCase(v) },
        ];

      case 'segundoNombre':
        return [
          { label: 'Mínimo 2 caracteres si se captura (opcional)', met: v.length === 0 || (v.length >= 2 && v.length <= 50) },
          { label: 'Formato Title Case', met: v.length === 0 || isValidTitleCase(v) },
        ];

      case 'fechaNacimiento':
        return [
          {
            label: 'Selecciona una fecha de nacimiento válida',
            met: /^\d{4}-\d{2}-\d{2}$/.test(v) && !ctrl.hasError('invalidDate'),
          },
          {
            label: 'La fecha de nacimiento no puede ser futura',
            met: !ctrl.hasError('future'),
          },
          {
            label: 'Ingresa una fecha de nacimiento real (edad máxima 100 años)',
            met: !ctrl.hasError('tooOld'),
          },
          {
            label: 'Debes ser mayor de 18 años',
            met: !ctrl.hasError('underage') && ctrl.valid,
          },
        ];

      case 'curp': {
        const upper = v.toUpperCase();
        const expectedDate = birthDateToYyMmDd(this.form.controls.fechaNacimiento.value);
        const sexoVal = this.form.controls.sexo.value.toUpperCase();
        const expectedSex = sexoVal === 'MASCULINO' ? 'H' : sexoVal === 'FEMENINO' ? 'M' : null;
        const rules: ValidationRuleItem[] = [
          { label: `Exactamente 18 caracteres (${v.length}/18)`, met: v.length === 18 },
          {
            label: 'Formato oficial RENAPO (fecha y entidad válidas)',
            met: CURP_REGEX.test(upper) && isValidYyMmDd(upper.slice(4, 10)),
          },
        ];
        if (expectedDate) {
          rules.push({
            label: 'La fecha de la CURP debe coincidir con tu fecha de nacimiento',
            met: upper.slice(4, 10) === expectedDate,
          });
        }
        if (expectedSex) {
          rules.push({
            label: `El sexo en la CURP debe ser ${expectedSex} según lo seleccionado`,
            met: upper.charAt(10) === expectedSex,
          });
        }
        if (this.curpAvailable() === true) {
          rules.push({ label: 'CURP disponible', met: true });
        } else if (this.curpAvailable() === false || ctrl.hasError('curpTaken')) {
          rules.push({
            label: String(ctrl.errors?.['curpTaken'] ?? 'Ya existe una cuenta registrada con esta CURP'),
            met: false,
          });
        }
        return rules;
      }

      case 'rfc': {
        const upper = v.toUpperCase();
        const datePart = upper.length === 13 ? upper.slice(4, 10) : upper.slice(3, 9);
        const expectedDate = birthDateToYyMmDd(this.form.controls.fechaNacimiento.value);
        const rules: ValidationRuleItem[] = [
          { label: `12 o 13 caracteres (${v.length}/13)`, met: v.length === 12 || v.length === 13 },
          {
            label: 'Formato oficial SAT (fecha válida)',
            met: RFC_REGEX.test(upper) && isValidYyMmDd(datePart),
          },
        ];
        if (expectedDate && upper.length === 13) {
          rules.push({
            label: 'La fecha del RFC debe coincidir con tu fecha de nacimiento',
            met: datePart === expectedDate,
          });
        }
        if (this.rfcAvailable() === true) {
          rules.push({ label: 'RFC disponible', met: true });
        } else if (this.rfcAvailable() === false || ctrl.hasError('rfcTaken')) {
          rules.push({
            label: String(ctrl.errors?.['rfcTaken'] ?? 'Ya existe una cuenta registrada con este RFC'),
            met: false,
          });
        }
        return rules;
      }

      case 'ocupacion':
        return [
          {
            label: 'Selecciona una ocupación',
            met: v.length > 0 && this.ocupaciones.includes(v),
          },
        ];

      case 'ingresoMensual': {
        return [
          {
            label: 'Selecciona un rango de ingreso mensual',
            met: v.length > 0 && this.rangosIngreso.some((r) => r.value === v),
          },
        ];
      }

      case 'codigoPostal': {
        const cpNum = Number(v);
        const rules: ValidationRuleItem[] = [
          {
            label: `5 dígitos numéricos sin letras (${v.length}/5)`,
            met: POSTAL_CODE_5_REGEX.test(v) && cpNum >= 1000 && cpNum <= 99999,
          },
        ];
        if (ctrl.hasError('cpNotFound')) {
          rules.push({
            label: String(ctrl.errors?.['cpNotFound'] ?? 'Código postal no encontrado en Postalia'),
            met: false,
          });
        } else if (this.cpVerified()) {
          rules.push({ label: 'Verificado con Postalia', met: true });
        }
        return rules;
      }

      case 'municipio':
        return [
          { label: 'Mínimo 2 caracteres (obligatorio)', met: v.length >= 2 && v.length <= 100 },
          { label: 'Formato Title Case', met: isValidTitleCase(v) },
        ];

      case 'colonia':
        return [
          { label: 'Mínimo 2 caracteres (obligatorio)', met: v.length >= 2 && v.length <= 100 },
          {
            label: 'Formato Title Case',
            met: v.length > 0 && (!/[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]/.test(v) || isValidTitleCase(v)),
          },
        ];

      case 'calle':
        return [
          { label: 'Mínimo 2 caracteres (obligatorio)', met: v.length >= 2 && v.length <= 100 },
          {
            label: 'Formato Title Case',
            met: v.length > 0 && (!/[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]/.test(v) || isValidTitleCase(v)),
          },
        ];

      case 'numeroExterior':
        return [
          { label: 'Obligatorio', met: v.length > 0 },
          {
            label: 'Solo dígitos numéricos (sin letras)',
            met: v.length > 0 && HOUSE_NUMBER_REGEX.test(v),
          },
        ];

      case 'numeroInterior':
        return [
          {
            label: 'Solo dígitos numéricos (sin letras)',
            met: v.length === 0 || HOUSE_NUMBER_REGEX.test(v),
          },
        ];

      case 'correo': {
        const rules: ValidationRuleItem[] = [
          { label: 'Formato de correo válido', met: EMAIL_FORMAT_REGEX.test(v) && v.length <= 100 },
          {
            label: 'Dominio Gmail, Hotmail u Outlook (.com, .mx o .com.mx)',
            met: EMAIL_REGEX.test(v),
          },
          { label: 'Sin espacios', met: v.length > 0 && !/\s/.test(raw) },
        ];
        if (this.emailAvailable() === true) {
          rules.push({ label: 'Correo disponible', met: true });
        } else if (this.emailAvailable() === false || ctrl.hasError('emailTaken')) {
          rules.push({
            label: String(ctrl.errors?.['emailTaken'] ?? 'El correo ya está registrado'),
            met: false,
          });
        }
        return rules;
      }

      case 'telefono':
        return [
          { label: `Exactamente 10 dígitos sin letras (${v.length}/10)`, met: PHONE_10_REGEX.test(v) },
          { label: 'No inicia con 0', met: MOBILE_MX_REGEX.test(v) },
          {
            label: 'Ingresa un teléfono móvil real (no dígitos repetidos)',
            met: v.length === 10 && !REPEATED_DIGITS_PHONE_REGEX.test(v),
          },
        ];

      case 'password': {
        const c = evaluatePasswordChecklist(raw);
        return [
          { label: '8 a 12 caracteres', met: c.lengthOk },
          { label: 'Una mayúscula', met: c.hasUpper },
          { label: 'Una minúscula', met: c.hasLower },
          { label: 'Un número', met: c.hasDigit },
          { label: 'Un símbolo (@#$%^&+=!._-*)', met: c.hasSpecial },
          { label: 'Sin espacios', met: c.noSpaces },
        ];
      }

      case 'confirmPassword': {
        const passVal = this.form.controls.password.value;
        return [
          { label: 'Confirma tu contraseña', met: raw.length > 0 },
          { label: 'Coincide con la contraseña', met: raw.length > 0 && raw === passVal },
        ];
      }

      default:
        return [];
    }
  }

  onLettersOnlyTitleCase(
    controlName: 'nombre' | 'segundoNombre' | 'apellidoPaterno' | 'apellidoMaterno' | 'pais',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const stripped = input.value
      .replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚüÜ\s]/g, '')
      .slice(0, maxLen);
    const formatted = toTitleCase(stripped, false);
    this.applySanitizedValue(input, controlName, formatted);
  }

  onOccupationInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const stripped = input.value
      .replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚüÜ.,/\-\s]/g, '')
      .slice(0, 30);
    const formatted = toTitleCase(stripped, false);
    this.applySanitizedValue(input, 'ocupacion', formatted);
  }

  onMunicipalityTextInput(controlName: 'municipio' | 'ciudad', event: Event): void {
    const input = event.target as HTMLInputElement;
    const stripped = input.value
      .replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚüÜ.,'\-\s]/g, '')
      .slice(0, 50);
    const formatted = toTitleCase(stripped, false);
    this.applySanitizedValue(input, controlName, formatted);
  }

  onAddressTitleCaseInput(
    controlName: 'calle' | 'colonia' | 'localidad',
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const stripped = input.value
      .replace(/[^a-zA-ZñÑáéíóúÁÉÍÓÚüÜ0-9.,#/\-\s()]/g, '')
      .slice(0, 50);
    const formatted = toTitleCase(stripped, false);
    this.applySanitizedValue(input, controlName, formatted);
  }

  onTitleCaseBlur(
    controlName:
      | 'nombre'
      | 'segundoNombre'
      | 'apellidoPaterno'
      | 'apellidoMaterno'
      | 'ocupacion'
      | 'pais'
      | 'ciudad'
      | 'municipio'
      | 'localidad'
      | 'colonia'
      | 'calle'
  ): void {
    const ctrl = this.form.controls[controlName];
    const formatted = toTitleCase(String(ctrl.value ?? ''), true);
    if (formatted !== ctrl.value) {
      ctrl.setValue(formatted);
    }
    ctrl.markAsTouched();
    if (this.focusedField() === controlName) {
      this.focusedField.set(null);
    }
  }

  onTrimBlur(
    controlName:
      | 'curp'
      | 'rfc'
      | 'ocupacion'
      | 'ingresoMensual'
      | 'codigoPostal'
      | 'numeroExterior'
      | 'numeroInterior'
      | 'telefono'
  ): void {
    const ctrl = this.form.controls[controlName];
    const trimmed = String(ctrl.value ?? '').trim();
    if (trimmed !== ctrl.value) {
      ctrl.setValue(trimmed);
    }
    ctrl.markAsTouched();
    if (this.focusedField() === controlName) {
      this.focusedField.set(null);
    }
  }

  onDigitsOnly(
    controlName: 'telefono' | 'codigoPostal' | 'numeroExterior' | 'numeroInterior',
    maxLen: number,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    this.applySanitizedValue(input, controlName, clean);
  }

  onDecimalAmountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const intPart = (parts[0] ?? '').slice(0, 10);
    const decPart = parts.length > 1 ? `.${parts.slice(1).join('').slice(0, 2)}` : '';
    const finalVal = `${intPart}${decPart}`;
    this.applySanitizedValue(input, 'ingresoMensual', finalVal);
  }

  onUppercaseAlnum(controlName: 'curp', maxLen: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, maxLen);
    this.applySanitizedValue(input, controlName, clean);
    this.curpAvailable.set(null);
    this.clearControlCustomError('curp', 'curpTaken');
  }

  onUppercaseRfc(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, '').slice(0, 13);
    this.applySanitizedValue(input, 'rfc', clean);
    this.rfcAvailable.set(null);
    this.clearControlCustomError('rfc', 'rfcTaken');
  }

  onPasswordInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\s+/g, '').slice(0, 12);
    this.applySanitizedValue(input, 'password', clean);
  }

  onConfirmPasswordInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\s+/g, '').slice(0, 12);
    this.applySanitizedValue(input, 'confirmPassword', clean);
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
      this.form.controls.pais.setValue('');
      this.form.controls.ciudad.setValue('');
      this.form.controls.localidad.setValue('');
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

      this.form.controls.pais.setValue(data.pais);
      this.form.controls.pais.markAsDirty();
      this.form.controls.pais.markAsTouched();

      this.form.controls.estado.setValue(data.estado);
      this.form.controls.estado.markAsDirty();
      this.form.controls.estado.markAsTouched();

      this.form.controls.ciudad.setValue(data.ciudad);
      this.form.controls.ciudad.markAsDirty();
      this.form.controls.ciudad.markAsTouched();

      if (data.municipio) {
        this.form.controls.municipio.setValue(data.municipio);
        this.form.controls.municipio.markAsDirty();
        this.form.controls.municipio.markAsTouched();
      }

      this.form.controls.localidad.setValue(data.localidad);
      this.form.controls.localidad.markAsDirty();
      this.form.controls.localidad.markAsTouched();

      this.coloniasDisponibles.set(data.colonias);
      if (data.colonias.length > 0) {
        this.usarColoniaManual.set(false);
        this.form.controls.colonia.setValue(data.colonias[0]);
        this.form.controls.colonia.markAsDirty();
        this.form.controls.colonia.markAsTouched();
      } else {
        this.usarColoniaManual.set(true);
      }

      const countLabel =
        data.colonias.length === 1
          ? '1 colonia encontrada'
          : `${data.colonias.length} colonias encontradas`;
      const summary = `CP verificado con ${data.fuente}: ${data.ciudad ? data.ciudad + ', ' : ''}${data.estadoNombre}, ${data.pais} (${countLabel})`;
      this.cpStatusMessage.set(summary);
      void this.alert.toast('success', summary);
      return;
    }

    if (result.status === 'not_found') {
      this.coloniasDisponibles.set([]);
      this.usarColoniaManual.set(false);
      this.form.controls.pais.setValue('');
      this.form.controls.ciudad.setValue('');
      this.form.controls.localidad.setValue('');
      cpCtrl.setErrors({ ...(cpCtrl.errors ?? {}), cpNotFound: result.message });
      void this.alert.warning('Código postal no encontrado', result.message);
      return;
    }

    this.coloniasDisponibles.set([]);
    this.usarColoniaManual.set(true);
    this.cpStatusMessage.set(result.message);
    void this.alert.error('Error al consultar código postal', result.message);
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
    if (val) {
      this.form.controls.localidad.setValue(val);
      this.form.controls.localidad.markAsDirty();
      this.form.controls.localidad.markAsTouched();
    }
  }

  volverAListaColonias(): void {
    const list = this.coloniasDisponibles();
    this.usarColoniaManual.set(false);
    const first = list[0] ?? '';
    this.form.controls.colonia.setValue(first);
    this.form.controls.colonia.markAsDirty();
    if (first) {
      this.form.controls.localidad.setValue(first);
      this.form.controls.localidad.markAsDirty();
    }
  }

  onCorreoInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\s+/g, '');
    this.applySanitizedValue(input, 'correo', clean);
    this.emailAvailable.set(null);
    this.clearControlCustomError('correo', 'emailTaken');
  }

  async verificarDisponibilidadCurp(force = false): Promise<boolean> {
    const ctrl = this.form.controls.curp;
    const trimmed = ctrl.value.trim().toUpperCase();
    if (trimmed !== ctrl.value) {
      ctrl.setValue(trimmed);
    }
    ctrl.markAsTouched();
    if (this.focusedField() === 'curp') {
      this.focusedField.set(null);
    }

    if (!trimmed || (ctrl.invalid && !ctrl.hasError('curpTaken'))) {
      return false;
    }
    if (!force && trimmed === this.lastCheckedCurp && this.curpAvailable() !== null) {
      return this.curpAvailable() === true;
    }

    this.checkingCurp.set(true);
    this.lastCheckedCurp = trimmed;
    try {
      const res = await this.authService.checkCurpAvailable(trimmed);
      if (this.form.controls.curp.value.trim().toUpperCase() !== trimmed) {
        return false;
      }
      this.curpAvailable.set(res.disponible);
      if (!res.disponible) {
        const msg = res.mensaje || 'Ya existe una cuenta registrada con esta CURP';
        ctrl.setErrors({
          ...(ctrl.errors ?? {}),
          curpTaken: msg,
        });
        void this.alert.warning('CURP ya registrada', msg);
        return false;
      }
      this.clearControlCustomError('curp', 'curpTaken');
      return true;
    } catch {
      this.curpAvailable.set(null);
      return true;
    } finally {
      this.checkingCurp.set(false);
    }
  }

  async verificarDisponibilidadRfc(force = false): Promise<boolean> {
    const ctrl = this.form.controls.rfc;
    const trimmed = ctrl.value.trim().toUpperCase();
    if (trimmed !== ctrl.value) {
      ctrl.setValue(trimmed);
    }
    ctrl.markAsTouched();
    if (this.focusedField() === 'rfc') {
      this.focusedField.set(null);
    }

    if (!trimmed || (ctrl.invalid && !ctrl.hasError('rfcTaken'))) {
      return false;
    }
    if (!force && trimmed === this.lastCheckedRfc && this.rfcAvailable() !== null) {
      return this.rfcAvailable() === true;
    }

    this.checkingRfc.set(true);
    this.lastCheckedRfc = trimmed;
    try {
      const res = await this.authService.checkRfcAvailable(trimmed);
      if (this.form.controls.rfc.value.trim().toUpperCase() !== trimmed) {
        return false;
      }
      this.rfcAvailable.set(res.disponible);
      if (!res.disponible) {
        const msg = res.mensaje || 'Ya existe una cuenta registrada con este RFC';
        ctrl.setErrors({
          ...(ctrl.errors ?? {}),
          rfcTaken: msg,
        });
        void this.alert.warning('RFC ya registrado', msg);
        return false;
      }
      this.clearControlCustomError('rfc', 'rfcTaken');
      return true;
    } catch {
      this.rfcAvailable.set(null);
      return true;
    } finally {
      this.checkingRfc.set(false);
    }
  }

  async verificarDisponibilidadCorreo(force = false): Promise<boolean> {
    const ctrl = this.form.controls.correo;
    const trimmed = ctrl.value.trim().toLowerCase();
    if (trimmed !== ctrl.value) {
      ctrl.setValue(trimmed);
    }
    ctrl.markAsTouched();
    if (this.focusedField() === 'correo') {
      this.focusedField.set(null);
    }

    if (!trimmed || (ctrl.invalid && !ctrl.hasError('emailTaken'))) {
      return false;
    }
    if (!force && trimmed === this.lastCheckedEmail && this.emailAvailable() !== null) {
      return this.emailAvailable() === true;
    }

    this.checkingEmail.set(true);
    this.lastCheckedEmail = trimmed;
    try {
      const res = await this.authService.checkEmailAvailable(trimmed);
      if (this.form.controls.correo.value.trim().toLowerCase() !== trimmed) {
        return false;
      }
      this.emailAvailable.set(res.disponible);
      if (!res.disponible) {
        const msg = res.mensaje || 'El correo electrónico ya está registrado';
        ctrl.setErrors({
          ...(ctrl.errors ?? {}),
          emailTaken: msg,
        });
        void this.alert.warning('Correo no disponible', msg);
        return false;
      }
      this.clearControlCustomError('correo', 'emailTaken');
      return true;
    } catch {
      this.emailAvailable.set(null);
      return true;
    } finally {
      this.checkingEmail.set(false);
    }
  }

  getMissingForStep(step: 1 | 2 | 3): string[] {
    const fields = step === 1 ? STEP_1_FIELDS : step === 2 ? STEP_2_FIELDS : STEP_3_FIELDS;
    const missing: string[] = [];
    for (const key of fields) {
      if (this.form.controls[key].invalid) {
        missing.push(FIELD_LABELS[key]);
      } else if (key === 'curp' && this.curpAvailable() === false) {
        missing.push('CURP (ya registrada)');
      } else if (key === 'rfc' && this.rfcAvailable() === false) {
        missing.push('RFC (ya registrado)');
      } else if (key === 'correo' && this.emailAvailable() === false) {
        missing.push('Correo electrónico (ya registrado)');
      }
    }
    return missing;
  }

  isStepComplete(step: 1 | 2 | 3): boolean {
    this.formTick();
    return this.getMissingForStep(step).length === 0;
  }

  canNavigateToStep(target: 1 | 2 | 3): boolean {
    if (target <= this.currentStep()) return true;
    if (target === 2) return this.isStepComplete(1) && this.curpAvailable() !== false && this.rfcAvailable() !== false;
    return (
      this.isStepComplete(1) &&
      this.curpAvailable() !== false &&
      this.rfcAvailable() !== false &&
      this.isStepComplete(2)
    );
  }

  irAPaso(step: 1 | 2 | 3): void {
    if (step === this.currentStep()) return;
    if (step < this.currentStep() || this.canNavigateToStep(step)) {
      this.currentStep.set(step);
      this.focusedField.set(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  pasoAnterior(): void {
    const cur = this.currentStep();
    if (cur > 1) {
      this.currentStep.set((cur - 1) as 1 | 2 | 3);
      this.focusedField.set(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async siguientePaso(): Promise<void> {
    const step = this.currentStep();
    const fields = step === 1 ? STEP_1_FIELDS : STEP_2_FIELDS;
    for (const key of fields) {
      this.form.controls[key].markAsTouched();
    }

    if (step === 1) {
      const [curpOk, rfcOk] = await Promise.all([
        this.verificarDisponibilidadCurp(),
        this.verificarDisponibilidadRfc(),
      ]);
      if (!curpOk || !rfcOk || this.getMissingForStep(1).length > 0) {
        return;
      }
      this.currentStep.set(2);
      this.focusedField.set(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (step === 2) {
      const cp = this.form.controls.codigoPostal.value.trim();
      if (
        this.form.controls.codigoPostal.valid &&
        cp.length === 5 &&
        cp !== this.lastLookedUpCp
      ) {
        await this.buscarCodigoPostal(true);
      }
      if (this.getMissingForStep(2).length > 0) {
        return;
      }
      this.currentStep.set(3);
      this.focusedField.set(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.normalizeAllFieldsBeforeSubmit();
    this.form.markAllAsTouched();

    const [curpOk, rfcOk, emailOk] = await Promise.all([
      this.verificarDisponibilidadCurp(),
      this.verificarDisponibilidadRfc(),
      this.verificarDisponibilidadCorreo(),
    ]);
    if (!curpOk || !rfcOk) {
      this.currentStep.set(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!emailOk) {
      this.currentStep.set(3);
      return;
    }

    const cp = this.form.controls.codigoPostal.value.trim();
    if (
      this.form.controls.codigoPostal.valid &&
      cp.length === 5 &&
      cp !== this.lastLookedUpCp
    ) {
      await this.buscarCodigoPostal(true);
    }

    if (!this.canSubmit()) {
      return;
    }

    this.loading.set(true);

    try {
      const v = this.form.getRawValue();
      const res = await this.authService.register({
        nombre: toTitleCase(v.nombre, true),
        segundoNombre: v.segundoNombre.trim() ? toTitleCase(v.segundoNombre, true) : undefined,
        apellidoPaterno: toTitleCase(v.apellidoPaterno, true),
        apellidoMaterno: toTitleCase(v.apellidoMaterno, true),
        fechaNacimiento: v.fechaNacimiento.trim(),
        curp: v.curp.trim().toUpperCase(),
        rfc: v.rfc.trim().toUpperCase(),
        correo: v.correo.trim().toLowerCase(),
        telefono: v.telefono.trim(),
        sexo: v.sexo,
        estadoCivil: v.estadoCivil,
        ocupacion: toTitleCase(v.ocupacion, true),
        ingresoMensual: Number(v.ingresoMensual.trim()),
        calle: toTitleCase(v.calle, true),
        numeroExterior: v.numeroExterior.trim(),
        numeroInterior: v.numeroInterior.trim() || undefined,
        colonia: toTitleCase(v.colonia, true),
        localidad: v.localidad.trim() ? toTitleCase(v.localidad, true) : undefined,
        municipio: toTitleCase(v.municipio, true),
        ciudad: v.ciudad.trim() ? toTitleCase(v.ciudad, true) : undefined,
        estado: v.estado,
        pais: v.pais.trim() ? toTitleCase(v.pais, true) : undefined,
        codigoPostal: Number(v.codigoPostal.trim()),
        password: v.password,
      });
      const nipInicial =
        (res.nipInicial ?? '').trim() ||
        (v.telefono.trim().length >= 4 ? v.telefono.trim().slice(-4) : '1234');
      const okMsg = `${res.mensaje}. Tu número de cuenta es ${res.numeroCuenta}.`;
      this.successMessage.set(okMsg);
      this.nipCopied.set(false);
      this.createdAccountModal.set({
        numeroCuenta: res.numeroCuenta,
        saldoInicial: res.saldoInicial ?? 0,
        nipInicial,
        correo: res.correo || v.correo.trim().toLowerCase(),
      });
    } catch (err) {
      let msg: string;
      if (err instanceof ApiError && err.fieldErrors) {
        this.applyBackendFieldErrors(err.fieldErrors);
        const details = Object.values(err.fieldErrors).join(', ');
        msg = `${err.message} (${details})`;
      } else {
        msg = err instanceof ApiError ? err.message : 'No fue posible completar el registro.';
      }
      this.errorMessage.set(msg);
      await this.alert.error('No se pudo crear la cuenta', msg);
    } finally {
      this.loading.set(false);
    }
  }

  async copiarNipInicial(nip: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(nip);
      this.nipCopied.set(true);
      void this.alert.toast('success', 'NIP copiado al portapapeles');
    } catch {
      void this.alert.toast('info', `Tu NIP inicial es ${nip}`);
    }
  }

  async continuarAlLogin(): Promise<void> {
    this.createdAccountModal.set(null);
    await this.router.navigate(['/login']);
  }

  private normalizeAllFieldsBeforeSubmit(): void {
    const titleFields: readonly (
      | 'nombre'
      | 'segundoNombre'
      | 'apellidoPaterno'
      | 'apellidoMaterno'
      | 'ocupacion'
      | 'pais'
      | 'ciudad'
      | 'municipio'
      | 'localidad'
      | 'colonia'
      | 'calle'
    )[] = [
      'nombre',
      'segundoNombre',
      'apellidoPaterno',
      'apellidoMaterno',
      'ocupacion',
      'pais',
      'ciudad',
      'municipio',
      'localidad',
      'colonia',
      'calle',
    ];
    for (const key of titleFields) {
      const val = toTitleCase(this.form.controls[key].value, true);
      if (val !== this.form.controls[key].value) {
        this.form.controls[key].setValue(val);
      }
    }

    const trimFields: readonly (
      | 'curp'
      | 'rfc'
      | 'ingresoMensual'
      | 'codigoPostal'
      | 'numeroExterior'
      | 'numeroInterior'
      | 'correo'
      | 'telefono'
    )[] = [
      'curp',
      'rfc',
      'ingresoMensual',
      'codigoPostal',
      'numeroExterior',
      'numeroInterior',
      'correo',
      'telefono',
    ];
    for (const key of trimFields) {
      const val = this.form.controls[key].value.trim();
      if (val !== this.form.controls[key].value) {
        this.form.controls[key].setValue(val);
      }
    }
  }

  private applySanitizedValue(
    input: HTMLInputElement,
    controlName: RegisterControlName,
    nextValue: string
  ): void {
    const start = input.selectionStart;
    if (nextValue !== input.value) {
      const diff = input.value.length - nextValue.length;
      input.value = nextValue;
      if (start !== null) {
        const nextPos = Math.max(0, start - diff);
        input.setSelectionRange(nextPos, nextPos);
      }
    }
    this.form.controls[controlName].setValue(nextValue);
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
    name: RegisterControlName,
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
