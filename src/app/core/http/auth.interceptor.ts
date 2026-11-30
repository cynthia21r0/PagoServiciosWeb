import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError, timeout, TimeoutError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../constants/api-endpoints';
import { ApiError } from '../models/api-error.model';
import { TokenStorageService } from '../security/token-storage.service';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
export const EXTERNAL_API = new HttpContextToken<boolean>(() => false);

const PUBLIC_AUTH_PATHS: readonly string[] = [
  API_ENDPOINTS.auth.login,
  API_ENDPOINTS.auth.validate2fa,
  API_ENDPOINTS.auth.resendOtp,
  API_ENDPOINTS.auth.register,
  API_ENDPOINTS.auth.checkEmail,
];

const OPERATION_SECRET_PATHS: readonly string[] = [
  API_ENDPOINTS.transactions.pay,
  API_ENDPOINTS.auth.changePinSecure,
];

const OPERATION_SECRET_ERROR_REGEX =
  /pin|nip|password|contrase[nñ]a|otp|c[oó]digo\s*(?:2fa|de\s*verificaci[oó]n)?/i;

export function mapHttpError(err: unknown, url = ''): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (err instanceof TimeoutError) {
    return new ApiError(
      'timeout',
      'Tiempo de espera agotado al comunicarse con el servidor.'
    );
  }
  if (!(err instanceof HttpErrorResponse)) {
    return new ApiError('server', 'Ocurrió un error inesperado. Intenta nuevamente.');
  }
  if (err.status === 0) {
    return new ApiError(
      'network',
      'No fue posible conectar con el servidor. Verifica tu conexión a internet.',
      0
    );
  }

  const body = err.error;
  let message = 'Error al procesar la solicitud.';
  let fieldErrors: Record<string, string> | undefined;
  let errorCode: string | undefined;
  let providerCode: string | undefined;

  if (body && typeof body === 'object') {
    const rawMsg = body.mensaje ?? body.message ?? body.error;
    if (typeof rawMsg === 'string' && rawMsg.trim().length > 0) {
      message = rawMsg.trim();
    }
    if (body.errores && typeof body.errores === 'object') {
      errorCode = body.errores.codigo;
      providerCode = body.errores.codigoProveedor;
      fieldErrors = Object.fromEntries(
        Object.entries(body.errores).map(([k, v]) => [k, String(v ?? '')])
      );
    }
  }

  const isPublicAuth = PUBLIC_AUTH_PATHS.some((p) => url.includes(p));
  const isOperationSecretError =
    OPERATION_SECRET_PATHS.some((p) => url.includes(p)) &&
    OPERATION_SECRET_ERROR_REGEX.test(message);

  switch (err.status) {
    case 400:
      return new ApiError('validation', message, 400, fieldErrors);
    case 401:
      return new ApiError(
        isPublicAuth || isOperationSecretError ? 'unauthorized' : 'sessionExpired',
        message,
        401
      );
    case 403:
      return new ApiError('forbidden', message, 403);
    case 404:
      return new ApiError('notFound', message, 404);
    case 409:
      if (errorCode === 'SESION_ACTIVA') {
        return new ApiError('sessionConflict', message, 409);
      }
      return new ApiError('duplicate', message, 409);
    case 422:
      return new ApiError('rejected', message, 422, fieldErrors, providerCode);
    case 503:
      return new ApiError('unavailable', message, 503);
    default:
      return new ApiError('server', message, err.status);
  }
}

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(EXTERNAL_API)) {
    return next(req).pipe(timeout(10000));
  }

  const storage = inject(TokenStorageService);
  const skipAuth = req.context.get(SKIP_AUTH);

  let headers = req.headers.set('X-Device-Id', storage.getOrCreateDeviceId());
  if (!headers.has('Content-Type') && req.body !== null && req.body !== undefined) {
    headers = headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers = headers.set('Accept', 'application/json');
  }
  if (!skipAuth && !headers.has('Authorization')) {
    const token = storage.getAccessToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const cloned = req.clone({ headers });

  return next(cloned).pipe(
    timeout(environment.httpTimeoutMs),
    catchError((error: unknown) => {
      const mapped = mapHttpError(error, req.url);
      if (mapped.kind === 'sessionExpired') {
        storage.notifySessionExpired(mapped.message);
      }
      return throwError(() => mapped);
    })
  );
};
