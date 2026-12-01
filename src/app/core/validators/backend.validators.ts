import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { environment } from '../../../environments/environment';

export const EMAIL_FORMAT_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const EMAIL_REGEX =
  /^[A-Za-z0-9._%+-]+@(?:gmail|hotmail|outlook)\.(?:com|mx|com\.mx)$/i;
export const PASSWORD_STRENGTH_REGEX =
  /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!._\-*]).*$/;
export const PERSON_NAME_REGEX =
  /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]+(?:\s+[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]+)*$/;
export const CURP_REGEX =
  /^[A-Z][AEIOUX][A-Z]{2}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM](?:AS|BC|BS|CC|CS|CH|CL|CM|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[0-9A-Z]\d$/;
export const RFC_REGEX =
  /^[A-ZÑ&]{3,4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{2}[A0-9]$/;
export const PHONE_10_REGEX = /^\d{10}$/;
export const MOBILE_MX_REGEX = /^[1-9]\d{9}$/;
export const REPEATED_DIGITS_PHONE_REGEX = /^(\d)\1{9}$/;

export function isValidYyMmDd(yymmdd: string): boolean {
  if (!/^\d{6}$/.test(yymmdd)) return false;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  const dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  const fullYear = 2000 + yy;
  const d = new Date(fullYear, mm - 1, dd);
  return d.getFullYear() === fullYear && d.getMonth() === mm - 1 && d.getDate() === dd;
}

export function birthDateToYyMmDd(birthIso: string): string | null {
  const trimmed = birthIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  return `${trimmed.slice(2, 4)}${trimmed.slice(5, 7)}${trimmed.slice(8, 10)}`;
}
export const POSTAL_CODE_5_REGEX = /^\d{5}$/;
export const PIN_4_REGEX = /^\d{4}$/;
export const OTP_6_REGEX = /^\d{6}$/;
export const ACCOUNT_REGEX = /^[A-Za-z0-9-]{1,50}$/;
export const REFERENCE_REGEX = /^[A-Za-z0-9]{1,30}$/;
export const AMOUNT_FORMAT_REGEX = /^\d{1,8}(\.\d{1,2})?$/;
export const INCOME_FORMAT_REGEX = /^\d{1,10}(\.\d{1,2})?$/;
export const ADDRESS_TEXT_REGEX = /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ0-9.,#/\-\s()]+$/;
export const MUNICIPALITY_REGEX = /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ.,'\-\s]+$/;
export const HOUSE_NUMBER_REGEX = /^\d+$/;
export const OCCUPATION_REGEX = /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ.,/\-\s]+$/;
export const UNSAFE_SEARCH_REGEX = /[<>{};]/;
export const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const LETTER_WORD_REGEX = /[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]+/g;
const TITLE_CASE_WORD_REGEX = /^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]*$/;

export function toTitleCase(raw: string, trimEnd = true): string {
  const normalized = raw.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
  const target = trimEnd ? normalized.trim() : normalized;
  if (!target) return '';

  return target.replace(LETTER_WORD_REGEX, (word) => {
    const first = word.charAt(0).toLocaleUpperCase('es-MX');
    const rest = word.slice(1).toLocaleLowerCase('es-MX');
    return `${first}${rest}`;
  });
}

export function isValidTitleCase(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const words = trimmed.match(LETTER_WORD_REGEX);
  if (!words || words.length === 0) return false;
  return words.every((word) => TITLE_CASE_WORD_REGEX.test(word));
}

export const ESTADOS_MEXICO: readonly string[] = [
  'AGUASCALIENTES',
  'BAJA_CALIFORNIA',
  'BAJA_CALIFORNIA_SUR',
  'CAMPECHE',
  'CHIAPAS',
  'CHIHUAHUA',
  'CIUDAD_DE_MEXICO',
  'COAHUILA',
  'COLIMA',
  'DURANGO',
  'ESTADO_DE_MEXICO',
  'GUANAJUATO',
  'GUERRERO',
  'HIDALGO',
  'JALISCO',
  'MICHOACAN',
  'MORELOS',
  'NAYARIT',
  'NUEVO_LEON',
  'OAXACA',
  'PUEBLA',
  'QUERETARO',
  'QUINTANA_ROO',
  'SAN_LUIS_POTOSI',
  'SINALOA',
  'SONORA',
  'TABASCO',
  'TAMAULIPAS',
  'TLAXCALA',
  'VERACRUZ',
  'YUCATAN',
  'ZACATECAS',
];

export const SEXOS_VALIDOS: readonly string[] = ['MASCULINO', 'FEMENINO'];

export const ESTADOS_CIVILES_VALIDOS: readonly string[] = [
  'SOLTERO',
  'CASADO',
  'DIVORCIADO',
  'VIUDO',
  'UNION_LIBRE',
];

export interface MonthlyIncomeRangeOption {
  readonly value: string;
  readonly label: string;
  readonly amount: number;
}

export const OCUPACIONES_CATALOGO: readonly string[] = [
  'Estudiante',
  'Empleado',
  'Profesionista Independiente',
  'Comerciante',
  'Empresario',
  'Servidor Público',
  'Docente',
  'Ingeniero',
  'Médico',
  'Abogado',
  'Contador',
  'Técnico',
  'Hogar',
  'Jubilado',
  'Desempleado',
  'Otro',
];

export const RANGOS_INGRESO_MENSUAL: readonly MonthlyIncomeRangeOption[] = [
  { value: '5000.00', label: 'Menos de $5,000 MXN', amount: 5000 },
  { value: '7500.00', label: '$5,000 a $10,000 MXN', amount: 7500 },
  { value: '15000.00', label: '$10,001 a $20,000 MXN', amount: 15000 },
  { value: '27500.00', label: '$20,001 a $35,000 MXN', amount: 27500 },
  { value: '42500.00', label: '$35,001 a $50,000 MXN', amount: 42500 },
  { value: '75000.00', label: '$50,001 a $100,000 MXN', amount: 75000 },
  { value: '100001.00', label: 'Más de $100,000 MXN', amount: 100001 },
];

export interface PasswordChecklist {
  lengthOk: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  noSpaces: boolean;
}

export function evaluatePasswordChecklist(value: string): PasswordChecklist {
  return {
    lengthOk: value.length >= 8 && value.length <= 12,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasDigit: /[0-9]/.test(value),
    hasSpecial: /[@#$%^&+=!._\-*]/.test(value),
    noSpaces: value.length > 0 && !/\s/.test(value),
  };
}

export class BackendValidators {
  static email(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const raw = String(control.value ?? '');
      const v = raw.trim();
      if (!v) return { required: 'El correo electrónico es obligatorio' };
      if (/\s/.test(v)) return { spaces: 'El correo electrónico no puede contener espacios' };
      if (v.length > 100) {
        return { maxlength: 'El correo electrónico no puede exceder 100 caracteres' };
      }
      if (!EMAIL_FORMAT_REGEX.test(v)) return { email: 'Formato de correo electrónico inválido' };
      if (!EMAIL_REGEX.test(v)) {
        return {
          emailDomain:
            'Solo se permiten correos Gmail, Hotmail u Outlook terminados en .com, .mx o .com.mx',
        };
      }
      return null;
    };
  }

  static loginPassword(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '');
      if (!v.trim()) return { required: 'La contraseña es obligatoria' };
      if (v.length < 6) return { minlength: 'La contraseña debe tener al menos 6 caracteres' };
      if (v.length > 72) return { maxlength: 'La contraseña no puede exceder 72 caracteres' };
      return null;
    };
  }

  static registerPassword(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '');
      if (!v) return { required: 'La contraseña es obligatoria' };
      if (/\s/.test(v)) return { spaces: 'La contraseña no puede contener espacios' };
      if (v.length < 8 || v.length > 12) {
        return { length: 'La contraseña debe tener entre 8 y 12 caracteres' };
      }
      if (!PASSWORD_STRENGTH_REGEX.test(v)) {
        return {
          strength:
            'Debe incluir al menos una mayúscula, una minúscula, un número y un carácter especial (@#$%^&+=!._-*)',
        };
      }
      return null;
    };
  }

  static matchFields(sourceKey: string, targetKey: string, message: string): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const source = group.get(sourceKey);
      const target = group.get(targetKey);
      if (!source || !target) return null;

      const sourceVal = String(source.value ?? '');
      const targetVal = String(target.value ?? '');
      const existingErrors = target.errors ? { ...target.errors } : null;

      if (targetVal && sourceVal !== targetVal) {
        target.setErrors({ ...(existingErrors ?? {}), mismatch: message });
        return { mismatch: message };
      }

      if (existingErrors && 'mismatch' in existingErrors) {
        delete existingErrors['mismatch'];
        target.setErrors(Object.keys(existingErrors).length > 0 ? existingErrors : null);
      }
      return null;
    };
  }

  static personName(label: string, required = true): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) {
        return required ? { required: `${label} es obligatorio` } : null;
      }
      if (/\d/.test(v)) {
        return { noNumbers: `${label} no debe contener números` };
      }
      if (required && v.length < 2) {
        return { minlength: `${label} debe tener al menos 2 caracteres` };
      }
      if (!required && v.length < 2) {
        return { minlength: `${label} debe tener al menos 2 caracteres si se captura` };
      }
      if (v.length > 50) {
        return { maxlength: `${label} no puede exceder 50 caracteres` };
      }
      if (!PERSON_NAME_REGEX.test(v)) {
        return { pattern: `${label} solo debe contener letras y espacios` };
      }
      if (!isValidTitleCase(v)) {
        return { titleCase: `${label} debe usar formato Title Case (Ej. Ana María)` };
      }
      return null;
    };
  }

  static adultBirthDate(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const raw = String(control.value ?? '').trim();
      if (!raw) return { required: 'La fecha de nacimiento es obligatoria' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        return { invalidDate: 'Formato de fecha inválido (AAAA-MM-DD)' };
      }
      const [year, month, day] = raw.split('-').map(Number);
      const birth = new Date(year, month - 1, day);
      if (
        Number.isNaN(birth.getTime()) ||
        birth.getFullYear() !== year ||
        birth.getMonth() !== month - 1 ||
        birth.getDate() !== day
      ) {
        return { invalidDate: 'La fecha ingresada no es válida' };
      }
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (birth >= today) {
        return { future: 'La fecha de nacimiento no puede ser futura' };
      }
      let age = today.getFullYear() - birth.getFullYear();
      if (
        today.getMonth() < birth.getMonth() ||
        (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
      ) {
        age--;
      }
      if (age < 18) return { underage: 'Debes ser mayor de 18 años' };
      if (age > 100) {
        return { tooOld: 'Ingresa una fecha de nacimiento real (edad máxima 100 años)' };
      }
      return null;
    };
  }

  static curp(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim().toUpperCase();
      if (!v) return { required: 'La CURP es obligatoria' };
      if (v.length !== 18) return { length: 'La CURP debe contener exactamente 18 caracteres' };
      if (!CURP_REGEX.test(v) || !isValidYyMmDd(v.slice(4, 10))) {
        return { format: 'Formato oficial de CURP inválido (verifica fecha y entidad RENAPO)' };
      }
      const parent = control.parent;
      if (parent) {
        const birthVal = String(parent.get('fechaNacimiento')?.value ?? '');
        const expectedDate = birthDateToYyMmDd(birthVal);
        if (expectedDate && v.slice(4, 10) !== expectedDate) {
          return { birthDateMismatch: 'La fecha de la CURP no coincide con tu fecha de nacimiento' };
        }
        const sexoVal = String(parent.get('sexo')?.value ?? '').toUpperCase();
        const expectedSex = sexoVal === 'MASCULINO' ? 'H' : sexoVal === 'FEMENINO' ? 'M' : null;
        if (expectedSex && v.charAt(10) !== expectedSex) {
          return { sexMismatch: 'El sexo en la CURP (H/M) no coincide con el seleccionado' };
        }
      }
      return null;
    };
  }

  static rfc(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim().toUpperCase();
      if (!v) return { required: 'El RFC es obligatorio' };
      if (v.length < 12 || v.length > 13) {
        return { length: 'El RFC debe contener 12 o 13 caracteres' };
      }
      const datePart = v.length === 13 ? v.slice(4, 10) : v.slice(3, 9);
      if (!RFC_REGEX.test(v) || !isValidYyMmDd(datePart)) {
        return { format: 'Formato oficial de RFC inválido (verifica fecha y homoclave SAT)' };
      }
      const parent = control.parent;
      if (parent && v.length === 13) {
        const birthVal = String(parent.get('fechaNacimiento')?.value ?? '');
        const expectedDate = birthDateToYyMmDd(birthVal);
        if (expectedDate && datePart !== expectedDate) {
          return { birthDateMismatch: 'La fecha del RFC no coincide con tu fecha de nacimiento' };
        }
      }
      return null;
    };
  }

  static phone10(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El teléfono móvil es obligatorio' };
      if (/[a-zA-Z]/.test(v)) {
        return { noLetters: 'El teléfono móvil no acepta letras' };
      }
      if (!PHONE_10_REGEX.test(v)) {
        return { phone: 'El teléfono debe contener exactamente 10 dígitos' };
      }
      if (!MOBILE_MX_REGEX.test(v)) {
        return { phone: 'El teléfono móvil no puede iniciar con 0' };
      }
      if (REPEATED_DIGITS_PHONE_REGEX.test(v)) {
        return { phone: 'Ingresa un teléfono móvil real (no dígitos repetidos)' };
      }
      return null;
    };
  }

  static allowedValues(allowed: readonly string[], label: string): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim().toUpperCase();
      if (!v) return { required: `${label} es obligatorio` };
      if (!allowed.includes(v)) return { invalidOption: `Selecciona una opción válida para ${label}` };
      return null;
    };
  }

  static occupation(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'La ocupación es obligatoria' };
      if (/\d/.test(v)) return { noNumbers: 'La ocupación no debe contener números' };
      if (v.length < 2) return { minlength: 'La ocupación debe tener al menos 2 caracteres' };
      if (v.length > 60) return { maxlength: 'La ocupación no puede exceder 60 caracteres' };
      if (!OCCUPATION_REGEX.test(v)) {
        return { pattern: 'La ocupación solo debe contener letras y espacios' };
      }
      if (!isValidTitleCase(v)) {
        return { titleCase: 'La ocupación debe usar formato Title Case (Ej. Ingeniero Civil)' };
      }
      return null;
    };
  }

  static monthlyIncome(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El ingreso mensual es obligatorio' };
      if (/[a-zA-Z]/.test(v)) {
        return { noLetters: 'El ingreso mensual no acepta letras' };
      }
      if (!INCOME_FORMAT_REGEX.test(v)) {
        return { format: 'Ingresa un monto numérico válido con máximo 2 decimales' };
      }
      const n = Number(v);
      if (Number.isNaN(n) || n < 0.01) {
        return { min: 'El ingreso mensual debe ser mayor a $0.00' };
      }
      if (n > 99999999.99) {
        return { max: 'El ingreso mensual excede el límite permitido' };
      }
      return null;
    };
  }

  static street(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'La calle es obligatoria' };
      if (v.length < 2) return { minlength: 'La calle debe tener al menos 2 caracteres' };
      if (v.length > 100) return { maxlength: 'La calle no puede exceder 100 caracteres' };
      if (!ADDRESS_TEXT_REGEX.test(v)) {
        return { pattern: 'La calle contiene caracteres no permitidos' };
      }
      if (/[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]/.test(v) && !isValidTitleCase(v)) {
        return { titleCase: 'La calle debe usar formato Title Case (Ej. Av. Reforma)' };
      }
      return null;
    };
  }

  static exteriorNumber(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El número exterior es obligatorio' };
      if (/[a-zA-Z]/.test(v)) {
        return { noLetters: 'El número exterior no acepta letras' };
      }
      if (v.length > 20) return { maxlength: 'El número exterior no puede exceder 20 dígitos' };
      if (!HOUSE_NUMBER_REGEX.test(v)) {
        return { pattern: 'El número exterior solo acepta dígitos numéricos' };
      }
      return null;
    };
  }

  static interiorNumber(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return null;
      if (/[a-zA-Z]/.test(v)) {
        return { noLetters: 'El número interior no acepta letras' };
      }
      if (v.length > 20) return { maxlength: 'El número interior no puede exceder 20 dígitos' };
      if (!HOUSE_NUMBER_REGEX.test(v)) {
        return { pattern: 'El número interior solo acepta dígitos numéricos' };
      }
      return null;
    };
  }

  static colony(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'La colonia es obligatoria' };
      if (v.length < 2) return { minlength: 'La colonia debe tener al menos 2 caracteres' };
      if (v.length > 100) return { maxlength: 'La colonia no puede exceder 100 caracteres' };
      if (!ADDRESS_TEXT_REGEX.test(v)) {
        return { pattern: 'La colonia contiene caracteres no permitidos' };
      }
      if (/[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ]/.test(v) && !isValidTitleCase(v)) {
        return { titleCase: 'La colonia debe usar formato Title Case (Ej. Juárez)' };
      }
      return null;
    };
  }

  static municipality(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El municipio o alcaldía es obligatorio' };
      if (/\d/.test(v)) return { noNumbers: 'El municipio no debe contener números' };
      if (v.length < 2) return { minlength: 'El municipio debe tener al menos 2 caracteres' };
      if (v.length > 100) return { maxlength: 'El municipio no puede exceder 100 caracteres' };
      if (!MUNICIPALITY_REGEX.test(v)) {
        return { pattern: 'El municipio solo debe contener letras y espacios' };
      }
      if (!isValidTitleCase(v)) {
        return { titleCase: 'El municipio debe usar formato Title Case (Ej. Cuauhtémoc)' };
      }
      return null;
    };
  }

  static postalCode(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El código postal es obligatorio' };
      if (/[a-zA-Z]/.test(v)) {
        return { noLetters: 'El código postal no acepta letras' };
      }
      if (!POSTAL_CODE_5_REGEX.test(v)) {
        return { cp: 'El código postal debe contener exactamente 5 dígitos numéricos' };
      }
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1000 || n > 99999) {
        return { cp: 'El código postal debe estar entre 01000 y 99999' };
      }
      return null;
    };
  }

  static otp6(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El código OTP es obligatorio' };
      if (!OTP_6_REGEX.test(v)) return { otp: 'Ingresa un código numérico de 6 dígitos' };
      return null;
    };
  }

  static pin4(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El NIP es obligatorio' };
      if (!PIN_4_REGEX.test(v)) {
        return { pin: 'El nuevo NIP debe tener exactamente 4 dígitos numéricos' };
      }
      return null;
    };
  }

  static purchaseAuthSecret(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El NIP transaccional es obligatorio' };
      if (!PIN_4_REGEX.test(v)) {
        return { pin: 'El NIP transaccional debe tener exactamente 4 dígitos numéricos' };
      }
      return null;
    };
  }

  static targetReferenceOrPhone(isReferencePayment: boolean, isOpenAmount: boolean): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'El teléfono o referencia es obligatorio' };
      if (!REFERENCE_REGEX.test(v)) {
        return { format: 'Solo admite letras y números sin espacios (máximo 30 caracteres)' };
      }
      if (!isReferencePayment && !isOpenAmount) {
        if (!PHONE_10_REGEX.test(v)) {
          return { phone: 'El teléfono debe contener exactamente 10 dígitos' };
        }
      } else if (v.length < 4) {
        return { minlength: 'La referencia debe contener al menos 4 caracteres' };
      }
      return null;
    };
  }

  static openAmount(getAvailableBalance?: () => number | null): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return { required: 'Este servicio requiere indicar el monto a pagar' };
      if (!AMOUNT_FORMAT_REGEX.test(v)) {
        return { format: 'El monto admite máximo 8 enteros y 2 decimales' };
      }
      const n = Number(v);
      if (Number.isNaN(n) || n < environment.minOpenAmount || n > environment.maxOpenAmount) {
        return {
          range: `El monto debe estar entre $${environment.minOpenAmount.toFixed(2)} y $${environment.maxOpenAmount.toFixed(2)}`,
        };
      }
      if (getAvailableBalance) {
        const balance = getAvailableBalance();
        if (balance !== null && n > balance) {
          return {
            insufficientFunds: `Saldo insuficiente. Disponible: $${balance.toFixed(2)}`,
          };
        }
      }
      return null;
    };
  }

  static safeSearch(maxLength = 80): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '');
      if (v.length > maxLength) {
        return { maxlength: `La búsqueda no puede exceder ${maxLength} caracteres` };
      }
      if (UNSAFE_SEARCH_REGEX.test(v)) {
        return { unsafe: 'No se permiten los caracteres < > { } ; en la búsqueda' };
      }
      return null;
    };
  }

  static optionalNonNegativeAmount(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return null;
      if (!AMOUNT_FORMAT_REGEX.test(v)) {
        return { format: 'Ingresa un monto válido (máximo 2 decimales, sin signos negativos)' };
      }
      return null;
    };
  }

  static amountRange(minKey: string, maxKey: string): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const minRaw = String(group.get(minKey)?.value ?? '').trim();
      const maxRaw = String(group.get(maxKey)?.value ?? '').trim();
      if (!minRaw || !maxRaw) return null;
      const minVal = Number(minRaw);
      const maxVal = Number(maxRaw);
      if (!Number.isNaN(minVal) && !Number.isNaN(maxVal) && minVal > maxVal) {
        return { range: 'El monto mínimo no puede ser mayor al monto máximo' };
      }
      return null;
    };
  }

  static firstErrorMessage(control: AbstractControl | null): string | null {
    if (!control || !control.errors) return null;
    const firstVal = Object.values(control.errors)[0];
    if (typeof firstVal === 'string') return firstVal;
    if (control.errors['required']) return 'Este campo es obligatorio';
    if (control.errors['minlength']) {
      return `Mínimo ${control.errors['minlength'].requiredLength} caracteres`;
    }
    if (control.errors['maxlength']) {
      return `Máximo ${control.errors['maxlength'].requiredLength} caracteres`;
    }
    if (control.errors['min']) {
      return `El valor mínimo permitido es ${control.errors['min'].min}`;
    }
    if (control.errors['max']) {
      return `El valor máximo permitido es ${control.errors['max'].max}`;
    }
    return 'Valor inválido';
  }
}
