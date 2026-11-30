import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiInterceptor } from '../../core/http/auth.interceptor';
import { TokenStorageService } from '../../core/security/token-storage.service';
import { HistoryService } from './history.service';

describe('HistoryService (exitosas y rechazadas)', () => {
  let service: HistoryService;
  let httpMock: HttpTestingController;
  let storage: TokenStorageService;

  beforeEach(() => {
    localStorage.removeItem('gp_rejected_history_0000000001');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(HistoryService);
    httpMock = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorageService);
    storage.saveSession('jwt-test', 'ana@correo.com');
  });

  afterEach(() => {
    httpMock.verify();
    storage.clearSession();
    localStorage.removeItem('gp_rejected_history_0000000001');
  });

  it('solicita soloExitosas=false y conserva tanto compras EXITOSA como RECHAZADA del servidor', async () => {
    const loadPromise = service.loadInitial('0000000001');
    const req = httpMock.expectOne((r) => r.url.endsWith('/transacciones/historial'));
    expect(req.request.body.soloExitosas).toBeFalse();

    req.flush({
      codigo: 200,
      status: 200,
      mensaje: 'OK',
      data: [
        {
          folioTransaccion: 101,
          upc: '111111',
          producto: 'TELCEL 50',
          monto: 50,
          estatus: 'EXITOSA',
          fecha: '2026-11-30T06:00:00Z',
        },
        {
          folioTransaccion: 102,
          upc: '222222',
          producto: 'TELCEL 100',
          monto: 100,
          estatus: 'RECHAZADA',
          fecha: '2026-11-30T06:05:00Z',
        },
      ],
    });

    await loadPromise;
    expect(service.items().length).toBe(2);
    expect(service.items().map((i) => i.estatus)).toEqual(['EXITOSA', 'RECHAZADA']);
  });

  it('registra intentos rechazados localmente y los deduplica si el servidor ya los devolvio', async () => {
    service.recordRejectedAttempt({
      numeroCuenta: '0000000001',
      producto: 'CFE SERVICIO',
      upc: '1234567890',
      monto: 250,
      motivo: 'NIP incorrecto',
    });

    const load1 = service.loadInitial('0000000001');
    const req1 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/historial'));
    req1.flush({ codigo: 200, status: 200, mensaje: 'OK', data: [] });
    await load1;

    expect(service.items().length).toBe(1);
    expect(service.items()[0].estatus).toBe('RECHAZADA');
    expect(service.items()[0].motivoRechazo).toBe('NIP incorrecto');

    const load2 = service.loadInitial('0000000001');
    const req2 = httpMock.expectOne((r) => r.url.endsWith('/transacciones/historial'));
    req2.flush({
      codigo: 200,
      status: 200,
      mensaje: 'OK',
      data: [
        {
          folioTransaccion: 501,
          upc: '1234567890',
          producto: 'CFE SERVICIO',
          monto: 250,
          estatus: 'RECHAZADA',
          fecha: new Date().toISOString(),
        },
      ],
    });
    await load2;

    expect(service.items().length).toBe(1);
    expect(service.items()[0].folioTransaccion).toBe(501);
  });
});
