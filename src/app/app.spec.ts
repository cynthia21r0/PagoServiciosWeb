import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { apiInterceptor } from './core/http/auth.interceptor';
import { TokenStorageService } from './core/security/token-storage.service';
import { App } from './app';
import { routes } from './app.routes';
import { LoginComponent } from './features/auth/login/login.component';

describe('App y rutas protegidas (funcional)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, LoginComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    TestBed.inject(TokenStorageService).clearSession();
  });

  it('crea la aplicacion correctamente', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('redirige a /login cuando se intenta acceder a /catalogo sin autenticacion', async () => {
    const router = TestBed.inject(Router);
    await router.navigate(['/catalogo']);
    expect(router.url).toBe('/login');
  });

  it('LoginComponent muestra errores de validacion al enviar formulario vacio', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;
    void comp.submit();
    fixture.detectChanges();
    expect(comp.form.invalid).toBeTrue();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('El correo electrónico es obligatorio');
  });
});
