import { FormControl, FormGroup } from '@angular/forms';
import {
  BackendValidators,
  ESTADOS_MEXICO,
  UUID_REGEX,
  evaluatePasswordChecklist,
  isValidTitleCase,
  toTitleCase,
} from './backend.validators';
import { generateUuidV4 } from '../security/token-storage.service';

describe('BackendValidators (paridad 1:1 con Spring Boot)', () => {
  it('valida correos electronicos (formato, dominios permitidos, espacios y longitud)', () => {
    const ctrl = new FormControl('ana@gmail.com', [BackendValidators.email()]);
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('ana@hotmail.com');
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('ana@outlook.com');
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('ana@hotmail.mx');
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('ana@outlook.com.mx');
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('ANA@GMAIL.MX');
    expect(ctrl.valid).toBeTrue();

    ctrl.setValue('invalido');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana @gmail.com');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana@gmail.commm');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana@hotmail.comm');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana@outlook.es');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana@yahoo.com');
    expect(ctrl.valid).toBeFalse();
    ctrl.setValue('ana@correo.com');
    expect(ctrl.valid).toBeFalse();
  });

  it('valida contraseña de registro (8-12 chars con mayuscula, minuscula, numero, simbolo y sin espacios)', () => {
    const ctrl = new FormControl('Abcd123!', [BackendValidators.registerPassword()]);
    expect(ctrl.valid).toBeTrue();
    expect(evaluatePasswordChecklist('Abcd123!').hasSpecial).toBeTrue();

    ctrl.setValue('short1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('DemasiadoLarga1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('sinmayus1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('SinSimbolo1');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('Abcd 12!');
    expect(ctrl.valid).toBeFalse();
  });

  it('valida nombres en Title Case, domicilio, ocupacion, ingreso y selects permitidos', () => {
    expect(toTitleCase('  ana   maría  ')).toBe('Ana María');
    expect(isValidTitleCase('Ana María')).toBeTrue();
    expect(isValidTitleCase('ana maría')).toBeFalse();
    expect(isValidTitleCase('ANA MARIA')).toBeFalse();

    expect(new FormControl('Ana María', [BackendValidators.personName('Nombre', true)]).valid).toBeTrue();
    expect(new FormControl('ana maría', [BackendValidators.personName('Nombre', true)]).valid).toBeFalse();
    expect(new FormControl('Ana123', [BackendValidators.personName('Nombre', true)]).valid).toBeFalse();
    expect(new FormControl('   ', [BackendValidators.personName('Nombre', true)]).valid).toBeFalse();

    expect(new FormControl('Av. Reforma', [BackendValidators.street()]).valid).toBeTrue();
    expect(new FormControl('av. reforma', [BackendValidators.street()]).valid).toBeFalse();
    expect(new FormControl('222', [BackendValidators.exteriorNumber()]).valid).toBeTrue();
    expect(new FormControl('222-B', [BackendValidators.exteriorNumber()]).valid).toBeFalse();
    expect(new FormControl('', [BackendValidators.interiorNumber()]).valid).toBeTrue();
    expect(new FormControl('4', [BackendValidators.interiorNumber()]).valid).toBeTrue();
    expect(new FormControl('4B', [BackendValidators.interiorNumber()]).valid).toBeFalse();
    expect(new FormControl('Juárez', [BackendValidators.colony()]).valid).toBeTrue();
    expect(new FormControl('Cuauhtémoc', [BackendValidators.municipality()]).valid).toBeTrue();
    expect(new FormControl('Cuauhtémoc 2', [BackendValidators.municipality()]).valid).toBeFalse();
    expect(new FormControl('Ingeniera', [BackendValidators.occupation()]).valid).toBeTrue();
    expect(new FormControl('Ingeniera 2', [BackendValidators.occupation()]).valid).toBeFalse();
    expect(new FormControl('18500.50', [BackendValidators.monthlyIncome()]).valid).toBeTrue();
    expect(new FormControl('abc', [BackendValidators.monthlyIncome()]).valid).toBeFalse();
    expect(new FormControl('0', [BackendValidators.monthlyIncome()]).valid).toBeFalse();
    expect(
      new FormControl('CIUDAD_DE_MEXICO', [BackendValidators.allowedValues(ESTADOS_MEXICO, 'Estado')]).valid
    ).toBeTrue();
    expect(
      new FormControl('INVALIDO', [BackendValidators.allowedValues(ESTADOS_MEXICO, 'Estado')]).valid
    ).toBeFalse();
  });

  it('valida CURP oficial, RFC oficial, telefono MX, CP de 5 digitos, OTP, PIN y mayoria de edad', () => {
    expect(new FormControl('ABCD990101HDFRRL01', [BackendValidators.curp()]).valid).toBeTrue();
    expect(new FormControl('CURP_CORTA', [BackendValidators.curp()]).valid).toBeFalse();
    expect(new FormControl('123456789012345678', [BackendValidators.curp()]).valid).toBeFalse();

    expect(new FormControl('ABCD990101XX1', [BackendValidators.rfc()]).valid).toBeTrue();
    expect(new FormControl('1234', [BackendValidators.rfc()]).valid).toBeFalse();
    expect(new FormControl('INVALIDO12345', [BackendValidators.rfc()]).valid).toBeFalse();

    expect(new FormControl('5512345678', [BackendValidators.phone10()]).valid).toBeTrue();
    expect(new FormControl('0512345678', [BackendValidators.phone10()]).valid).toBeFalse();
    expect(new FormControl('55123', [BackendValidators.phone10()]).valid).toBeFalse();

    expect(new FormControl('06600', [BackendValidators.postalCode()]).valid).toBeTrue();
    expect(new FormControl('00999', [BackendValidators.postalCode()]).valid).toBeFalse();
    expect(new FormControl('999', [BackendValidators.postalCode()]).valid).toBeFalse();

    expect(new FormControl('123456', [BackendValidators.otp6()]).valid).toBeTrue();
    expect(new FormControl('1234', [BackendValidators.pin4()]).valid).toBeTrue();

    expect(new FormControl('1995-05-10', [BackendValidators.adultBirthDate()]).valid).toBeTrue();
    expect(new FormControl('2020-05-10', [BackendValidators.adultBirthDate()]).valid).toBeFalse();
    expect(new FormControl('1995-02-30', [BackendValidators.adultBirthDate()]).valid).toBeFalse();
  });

  it('valida coincidencia de campos, montos abiertos con saldo, busqueda segura y rango de montos', () => {
    const group = new FormGroup(
      {
        password: new FormControl('Abcd123!'),
        confirmPassword: new FormControl('Otra123!'),
      },
      { validators: [BackendValidators.matchFields('password', 'confirmPassword', 'No coinciden')] }
    );
    expect(group.valid).toBeFalse();
    expect(group.controls.confirmPassword.errors?.['mismatch']).toBe('No coinciden');

    group.controls.confirmPassword.setValue('Abcd123!');
    expect(group.valid).toBeTrue();

    const monto = new FormControl('250.50', [BackendValidators.openAmount(() => 200)]);
    expect(monto.valid).toBeFalse();
    expect(monto.errors?.['insufficientFunds']).toContain('Saldo insuficiente');

    const montoOk = new FormControl('250.50', [BackendValidators.openAmount(() => 500)]);
    expect(montoOk.valid).toBeTrue();
    montoOk.setValue('0.50');
    expect(montoOk.valid).toBeFalse();
    montoOk.setValue('10000.01');
    expect(montoOk.valid).toBeFalse();
    montoOk.setValue('10.123');
    expect(montoOk.valid).toBeFalse();

    expect(
      new FormControl('5512345678', [BackendValidators.targetReferenceOrPhone(false, false)]).valid
    ).toBeTrue();
    expect(
      new FormControl('REF123', [BackendValidators.targetReferenceOrPhone(false, false)]).valid
    ).toBeFalse();
    expect(
      new FormControl('REF123ABC', [BackendValidators.targetReferenceOrPhone(true, false)]).valid
    ).toBeTrue();
    expect(
      new FormControl('AB', [BackendValidators.targetReferenceOrPhone(true, false)]).valid
    ).toBeFalse();

    expect(new FormControl('Telcel 50', [BackendValidators.safeSearch()]).valid).toBeTrue();
    expect(new FormControl('<script>', [BackendValidators.safeSearch()]).valid).toBeFalse();

    const rangeGroup = new FormGroup(
      {
        min: new FormControl('500'),
        max: new FormControl('100'),
      },
      { validators: [BackendValidators.amountRange('min', 'max')] }
    );
    expect(rangeGroup.valid).toBeFalse();
    rangeGroup.controls.max.setValue('800');
    expect(rangeGroup.valid).toBeTrue();

    expect(UUID_REGEX.test(generateUuidV4())).toBeTrue();
  });
});
