import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiInterceptor } from '../../core/http/auth.interceptor';
import { TokenStorageService } from '../../core/security/token-storage.service';
import { PurchaseService } from './purchase.service';

describe('PurchaseService + apiInterceptor (integracion HTTP)', () => {
  let service: PurchaseService;
  let httpMock: HttpTestingController;
  let storage: TokenStorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(PurchaseService);
    httpMock = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorageService);
    storage.saveSession('jwt-web-test', 'ana@correo.com');
  });

  afterEach(() => {
    httpMock.verify();
    storage.clearSession();
  });

  it('envia Authorization + X-Device-Id y reutiliza la misma clave de idempotencia en verifyRealStatus', async () => {
    const key = service.idempotencyKey();

    const firstPromise = service.submitPurchase({
      numeroCuenta: '0000000001',
      idProducto: '582',
      idServicio: '133',
      telefonoOreferencia: '5512345678',
      passwordOPin: '1234',
    });

    const req1 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/pagar'));
    expect(req1.request.headers.get('Authorization')).toBe('Bearer jwt-web-test');
    expect(req1.request.headers.get('X-Device-Id')).toBeTruthy();
    expect(req1.request.body.claveIdempotencia).toBe(key);

    req1.flush({
      codigo: 202,
      status: 202,
      mensaje: 'Pendiente de conciliacion',
      data: {
        folioTransaccion: 12,
        numeroCuenta: '0000000001',
        claveIdempotencia: key,
        upc: '123456789012',
        producto: 'TELCEL 100',
        monto: 100,
        estatus: 'PENDIENTE_CONCILIACION',
        mensaje: 'Pendiente de conciliacion',
      },
    });

    const out1 = await firstPromise;
    expect(out1?.kind).toBe('pending');

    const verifyPromise = service.verifyRealStatus();
    const req2 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/pagar'));
    expect(req2.request.body.claveIdempotencia).toBe(key);

    req2.flush({
      codigo: 200,
      status: 200,
      mensaje: 'Compra exitosa',
      data: {
        folioTransaccion: 12,
        numeroCuenta: '0000000001',
        claveIdempotencia: key,
        upc: '123456789012',
        numAutorizacion: 'AUTH-12',
        producto: 'TELCEL 100',
        monto: 100,
        nuevoSaldo: 400,
        estatus: 'EXITOSA',
        mensaje: 'Compra exitosa',
      },
    });

    const out2 = await verifyPromise;
    expect(out2?.kind).toBe('success');
    expect(out2?.response?.numAutorizacion).toBe('AUTH-12');
  });

  it('mapea 422 a rechazo y 503 a error de comunicacion', async () => {
    const p1 = service.submitPurchase({
      numeroCuenta: '0000000001',
      idProducto: '582',
      idServicio: '133',
      telefonoOreferencia: '5512345678',
      passwordOPin: '1234',
    });
    const r1 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/pagar'));
    r1.flush(
      { mensaje: 'Rechazado por proveedor', errores: { codigoProveedor: '82' } },
      { status: 422, statusText: 'Unprocessable Entity' }
    );
    const out1 = await p1;
    expect(out1?.kind).toBe('rejected');
    expect(out1?.providerCode).toBe('82');

    const p2 = service.submitPurchase({
      numeroCuenta: '0000000001',
      idProducto: '582',
      idServicio: '133',
      telefonoOreferencia: '5512345678',
      passwordOPin: '1234',
    });
    const r2 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/pagar'));
    r2.flush(
      { mensaje: 'Proveedor no disponible' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    const out2 = await p2;
    expect(out2?.kind).toBe('communicationError');
  });

  it('un 401 por PIN incorrecto en /transacciones/pagar rechaza la compra SIN cerrar la sesion', async () => {
    let sessionExpiredCount = 0;
    const sub = storage.sessionExpired$.subscribe(() => {
      sessionExpiredCount++;
    });

    const promise = service.submitPurchase({
      numeroCuenta: '0000000001',
      idProducto: '582',
      idServicio: '133',
      telefonoOreferencia: '5512345678',
      passwordOPin: '0000',
    });

    const req = httpMock.expectOne((r) => r.url.endsWith('/transacciones/pagar'));
    req.flush(
      { mensaje: 'El password o PIN de autorizacion es incorrecto' },
      { status: 401, statusText: 'Unauthorized' }
    );

    const out = await promise;
    sub.unsubscribe();
    expect(out?.kind).toBe('rejected');
    expect(out?.message).toContain('PIN');
    expect(sessionExpiredCount).toBe(0);
    expect(storage.getAccessToken()).toBe('jwt-web-test');
  });
});
