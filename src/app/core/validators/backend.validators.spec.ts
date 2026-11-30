import { FormControl } from '@angular/forms';
import { BackendValidators, UUID_REGEX } from './backend.validators';
import { generateUuidV4 } from '../security/token-storage.service';

describe('BackendValidators (paridad 1:1 con Spring Boot)', () => {
  it('valida correos electronicos', () => {
    const ctrl = new FormControl('ana@correo.com', [BackendValidators.email()]);
    expect(ctrl.valid).toBeTrue();
    ctrl.setValue('invalido');
    expect(ctrl.valid).toBeFalse();
  });

  it('valida contraseña de registro (8-12 chars con mayuscula, minuscula, numero y simbolo)', () => {
    const ctrl = new FormControl('Abcd123!', [BackendValidators.registerPassword()]);
    expect(ctrl.valid).toBeTrue();

    ctrl.setValue('short1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('DemasiadoLarga1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('sinmayus1!');
    expect(ctrl.valid).toBeFalse();

    ctrl.setValue('SinSimbolo1');
    expect(ctrl.valid).toBeFalse();
  });

  it('valida CURP, RFC, telefono, CP, OTP, PIN y mayoria de edad', () => {
    expect(new FormControl('ABCD990101HDFRRL01', [BackendValidators.curp()]).valid).toBeTrue();
    expect(new FormControl('CURP_CORTA', [BackendValidators.curp()]).valid).toBeFalse();

    expect(new FormControl('ABCD990101XX1', [BackendValidators.rfc()]).valid).toBeTrue();
    expect(new FormControl('1234', [BackendValidators.rfc()]).valid).toBeFalse();

    expect(new FormControl('5512345678', [BackendValidators.phone10()]).valid).toBeTrue();
    expect(new FormControl('55123', [BackendValidators.phone10()]).valid).toBeFalse();

    expect(new FormControl('06600', [BackendValidators.postalCode()]).valid).toBeTrue();
    expect(new FormControl('999', [BackendValidators.postalCode()]).valid).toBeFalse();

    expect(new FormControl('123456', [BackendValidators.otp6()]).valid).toBeTrue();
    expect(new FormControl('1234', [BackendValidators.pin4()]).valid).toBeTrue();

    expect(new FormControl('1995-05-10', [BackendValidators.adultBirthDate()]).valid).toBeTrue();
    expect(new FormControl('2020-05-10', [BackendValidators.adultBirthDate()]).valid).toBeFalse();
  });

  it('valida montos abiertos (1.00..10000.00 max 2 decimales) y telefono vs referencia', () => {
    const monto = new FormControl('250.50', [BackendValidators.openAmount()]);
    expect(monto.valid).toBeTrue();
    monto.setValue('0.50');
    expect(monto.valid).toBeFalse();
    monto.setValue('10000.01');
    expect(monto.valid).toBeFalse();
    monto.setValue('10.123');
    expect(monto.valid).toBeFalse();

    expect(
      new FormControl('5512345678', [BackendValidators.targetReferenceOrPhone(false, false)]).valid
    ).toBeTrue();
    expect(
      new FormControl('REF123', [BackendValidators.targetReferenceOrPhone(false, false)]).valid
    ).toBeFalse();
    expect(
      new FormControl('REF123ABC', [BackendValidators.targetReferenceOrPhone(true, false)]).valid
    ).toBeTrue();
    expect(UUID_REGEX.test(generateUuidV4())).toBeTrue();
  });
});
