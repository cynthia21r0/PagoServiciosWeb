import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { apiInterceptor } from '../http/auth.interceptor';
import {
  PostalCodeService,
  normalizeStateToBackendEnum,
} from './postal-code.service';

describe('PostalCodeService (API Postalia)', () => {
  let service: PostalCodeService;
  let httpMock: HttpTestingController;
  let originalApiKey: string;

  beforeEach(() => {
    originalApiKey = environment.postaliaApiKey;
    environment.postaliaApiKey = 'test-postalia-key';

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(PostalCodeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.postaliaApiKey = originalApiKey;
    httpMock.verify();
  });

  it('normaliza nombres y abreviaturas de estados mexicanos al enum EstadoMexico del backend', () => {
    expect(normalizeStateToBackendEnum('Ciudad de México')).toBe('CIUDAD_DE_MEXICO');
    expect(normalizeStateToBackendEnum('CDMX')).toBe('CIUDAD_DE_MEXICO');
    expect(normalizeStateToBackendEnum('México')).toBe('ESTADO_DE_MEXICO');
    expect(normalizeStateToBackendEnum('Michoacán de Ocampo')).toBe('MICHOACAN');
    expect(normalizeStateToBackendEnum('Veracruz de Ignacio de la Llave')).toBe('VERACRUZ');
    expect(normalizeStateToBackendEnum('Coahuila de Zaragoza')).toBe('COAHUILA');
    expect(normalizeStateToBackendEnum('Nuevo León')).toBe('NUEVO_LEON');
    expect(normalizeStateToBackendEnum('JAL')).toBe('JALISCO');
  });

  it('consulta Postalia con Bearer token sin headers del backend y devuelve datos en Title Case', async () => {
    const promise = service.lookup('06600');
    const req = httpMock.expectOne(`${environment.postaliaApiUrl}/06600`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-postalia-key');
    expect(req.request.headers.has('X-Device-Id')).toBeFalse();

    req.flush({
      codigo_postal: '06600',
      estado: 'Ciudad de México',
      municipio: 'Cuauhtémoc',
      ciudad: 'Ciudad de México',
      zona: 'Urbano',
      colonias: [
        { nombre: 'Juárez', tipo: 'Colonia' },
        { nombre: 'Juárez', tipo: 'Colonia' },
      ],
    });

    const result = await promise;
    expect(result.status).toBe('found');
    if (result.status === 'found') {
      expect(result.data.pais).toBe('México');
      expect(result.data.estado).toBe('CIUDAD_DE_MEXICO');
      expect(result.data.municipio).toBe('Cuauhtémoc');
      expect(result.data.ciudad).toBe('Ciudad De México');
      expect(result.data.localidad).toBe('Juárez');
      expect(result.data.colonias).toEqual(['Juárez']);
      expect(result.data.fuente).toBe('Postalia');
    }
  });

  it('reporta not_found cuando Postalia responde 404', async () => {
    const promise = service.lookup('99998');
    const req = httpMock.expectOne(`${environment.postaliaApiUrl}/99998`);
    req.flush(
      { message: 'Código postal no encontrado' },
      { status: 404, statusText: 'Not Found' }
    );

    const result = await promise;
    expect(result.status).toBe('not_found');
  });

  it('reporta error cuando Postalia rechaza el token (401)', async () => {
    const promise = service.lookup('06400');
    const req = httpMock.expectOne(`${environment.postaliaApiUrl}/06400`);
    req.flush(
      { message: 'Unauthenticated.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    const result = await promise;
    expect(result.status).toBe('error');
  });
});
