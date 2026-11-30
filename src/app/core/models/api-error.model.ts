export type ApiErrorKind =
  | 'validation'
  | 'unauthorized'
  | 'sessionExpired'
  | 'sessionConflict'
  | 'forbidden'
  | 'notFound'
  | 'duplicate'
  | 'rejected'
  | 'unavailable'
  | 'timeout'
  | 'network'
  | 'server';

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly statusCode?: number,
    public readonly fieldErrors?: Record<string, string>,
    public readonly providerCode?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface GenericResponse<T> {
  mensaje: string;
  status: number;
  codigo: number;
  timestamp?: string;
  data?: T;
  errores?: Record<string, string>;
}
