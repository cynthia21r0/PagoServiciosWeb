import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiInterceptor } from '../../core/http/auth.interceptor';
import { ApiError } from '../../core/models/api-error.model';
import { TokenStorageService } from '../../core/security/token-storage.service';
import { AuthService } from './auth.service';

describe('AuthService — login, 2FA, conflicto de sesion 409 y logout', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let storage: TokenStorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorageService);
    storage.clearSession();
  });

  afterEach(() => {
    httpMock.verify();
    storage.clearSession();
  });

  it('detecta conflicto 409 SESION_ACTIVA y permite forzar cierre de sesion anterior', async () => {
    const loginPromise = service.login('ana@correo.com', 'Secreta1!');
    const loginReq = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    expect(loginReq.request.headers.get('X-Device-Id')).toBeTruthy();
    loginReq.flush({
      requiere2FA: true,
      preAuthToken: 'pre-jwt',
      mensaje: '2FA requerido',
      primerRegistro2FA: false,
      sesionActivaEnOtroDispositivo: true,
    });
    const challenge = await loginPromise;
    expect(challenge.sesionActivaEnOtroDispositivo).toBeTrue();

    let caughtError: unknown;
    const conflictPromise = service.validate2fa('123456', false).catch((e) => {
      caughtError = e;
    });
    const req409 = httpMock.expectOne((r) => r.url.endsWith('/auth/2fa/validar'));
    expect(req409.request.headers.get('X-Pre-Auth-Token')).toBe('pre-jwt');
    req409.flush(
      { mensaje: 'Ya existe una sesión activa en otro dispositivo', errores: { codigo: 'SESION_ACTIVA' } },
      { status: 409, statusText: 'Conflict' }
    );
    await conflictPromise;
    expect(caughtError instanceof ApiError && caughtError.kind === 'sessionConflict').toBeTrue();

    const okPromise = service.validate2fa('123456', true);
    const reqOk = httpMock.expectOne((r) => r.url.endsWith('/auth/2fa/validar'));
    expect(reqOk.request.body.forzarCierreSesion).toBeTrue();
    reqOk.flush({ token: 'jwt-final', requiere2FA: false, mensaje: 'Autenticacion exitosa' });

    const session = await okPromise;
    expect(session.token).toBe('jwt-final');
    expect(service.isAuthenticated()).toBeTrue();
    expect(storage.getAccessToken()).toBe('jwt-final');
  });
});
