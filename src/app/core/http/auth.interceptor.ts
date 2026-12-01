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
  API_ENDPOINTS.auth.checkCurp,
  API_ENDPOINTS.auth.checkRfc,
  API_ENDPOINTS.auth.requestPasswordReset,
  API_ENDPOINTS.auth.resetPassword,
];

const OPERATION_SECRET_PATHS: readonly string[] = [
  API_ENDPOINTS.transactions.pay,
  API_ENDPOINTS.auth.changePinSecure,
  API_ENDPOINTS.auth.viewPin,
];

const OPERATION_SECRET_ERROR_REGEX =
  /pin|nip|password|contrase[nñ]a|otp|c[oó]digo\s*(?:2fa|de\s*verificaci[oó]n)?/i;

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Algunos datos enviados no son válidos. Revisa la información e intenta nuevamente.';
    case 401:
      return 'Tu sesión ha expirado o las credenciales no son válidas.';
    case 403:
      return 'No tienes permiso para realizar esta acción.';
    case 404:
      return 'No encontramos la información o el servicio solicitado.';
    case 409:
      return 'Ya existe un registro o una operación en curso con estos mismos datos.';
    case 422:
      return 'La operación fue rechazada por el proveedor de pagos. No se realizó ningún cargo a tu cuenta.';
    case 502:
    case 503:
    case 504:
      return 'El servicio de pagos no está disponible temporalmente. No se realizó ningún cargo; intenta más tarde.';
    default:
      return 'Ocurrió un inconveniente temporal en el servidor. Intenta nuevamente en unos momentos.';
  }
}

export function humanizeApiMessage(
  rawMessage: unknown,
  status = 500,
  providerCode?: string
): string {
  try {
    const raw = typeof rawMessage === 'string' ? rawMessage.trim() : '';
    const lower = raw.toLowerCase();

    if (
      providerCode === '55' ||
      lower.includes('validips') ||
      lower.includes('validationcompleted=false') ||
      lower.includes('isvalid=false') ||
      lower.includes('ip no autorizada')
    ) {
      return 'La compra fue rechazada por el proveedor por restricción de origen (IP no autorizada). No se realizó ningún cargo a tu cuenta.';
    }

    if (
      lower.includes('sin_token') ||
      lower.includes('sin_conexion') ||
      lower.includes('error_cifrado') ||
      lower.includes('connection refused') ||
      lower.includes('failed to fetch')
    ) {
      return 'No fue posible establecer comunicación con el proveedor de pagos en este momento. No se realizó ningún cargo; intenta más tarde.';
    }

    if (
      lower.includes('timeout') ||
      lower.includes('timed out') ||
      lower.includes('gateway timeout')
    ) {
      return 'El proveedor tardó demasiado en responder. Revisa tu historial en unos momentos antes de volver a intentar.';
    }

    if (
      lower.includes('saldo insuficiente') ||
      lower.includes('insufficient') ||
      lower.includes('sin fondos')
    ) {
      return raw.includes('cuenta')
        ? raw
        : 'No hay saldo disponible suficiente para completar esta operación.';
    }

    const looksTechnical =
      !raw ||
      (raw.startsWith('{') && (raw.includes('=') || raw.includes('":'))) ||
      (raw.startsWith('<') && raw.endsWith('>')) ||
      raw.startsWith('[') ||
      /^(bad request|unauthorized|forbidden|not found|conflict|internal server error|bad gateway|service unavailable|unprocessable entity)$/i.test(
        raw
      ) ||
      /exception|feign|http_\d+|error_[a-z_]+|java\.|org\.springframework|hibernate|sqlstate|nullpointer|stacktrace/i.test(
        raw
      );

    if (looksTechnical) {
      return defaultMessageForStatus(status);
    }

    return raw;
  } catch {
    return defaultMessageForStatus(status);
  }
}

export function mapHttpError(err: unknown, url = ''): ApiError {
  try {
    if (err instanceof ApiError) {
      return new ApiError(
        err.kind,
        humanizeApiMessage(err.message, err.statusCode ?? 500, err.providerCode),
        err.statusCode,
        err.fieldErrors,
        err.providerCode
      );
    }
    if (err instanceof TimeoutError) {
      return new ApiError(
        'timeout',
        'El servidor tardó demasiado en responder. Verifica tu conexión e intenta nuevamente.'
      );
    }
    if (!(err instanceof HttpErrorResponse)) {
      return new ApiError('server', 'Ocurrió un error inesperado. Intenta nuevamente en unos momentos.');
    }
    if (err.status === 0) {
      return new ApiError(
        'network',
        'No fue posible conectar con el servidor. Verifica tu conexión a internet.',
        0
      );
    }

    const body = err.error;
    let rawMsg: unknown = '';
    let fieldErrors: Record<string, string> | undefined;
    let errorCode: string | undefined;
    let providerCode: string | undefined;

    try {
      if (typeof body === 'string' && body.trim().length > 0) {
        try {
          const parsed = JSON.parse(body) as Record<string, unknown>;
          rawMsg = parsed['mensaje'] ?? parsed['message'] ?? parsed['error'] ?? body;
        } catch {
          rawMsg = body;
        }
      } else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        rawMsg = record['mensaje'] ?? record['message'] ?? record['error'];
        if (record['errores'] && typeof record['errores'] === 'object') {
          const errObj = record['errores'] as Record<string, unknown>;
          errorCode = errObj['codigo'] ? String(errObj['codigo']) : undefined;
          providerCode = errObj['codigoProveedor']
            ? String(errObj['codigoProveedor'])
            : undefined;
          fieldErrors = Object.fromEntries(
            Object.entries(errObj).map(([k, v]) => [k, String(v ?? '')])
          );
        }
      }
    } catch {
      rawMsg = '';
    }

    const message = humanizeApiMessage(rawMsg, err.status, providerCode);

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
  } catch {
    return new ApiError('server', 'Ocurrió un inconveniente temporal. Intenta nuevamente en unos momentos.');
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
