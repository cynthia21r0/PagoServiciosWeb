import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { ApiError, GenericResponse } from '../../core/models/api-error.model';
import { generateUuidV4 } from '../../core/security/token-storage.service';

export interface PurchaseRequestPayload {
  numeroCuenta: string;
  idProducto: string;
  idServicio: string;
  telefonoOreferencia: string;
  monto?: number;
  passwordOPin: string;
  claveIdempotencia: string;
}

export interface PurchaseResponseDto {
  folioTransaccion: number;
  numeroCuenta: string;
  claveIdempotencia: string;
  upc: string;
  idTxGestoPago?: string;
  numAutorizacion?: string;
  producto: string;
  monto: number;
  saldoAnterior?: number;
  nuevoSaldo?: number;
  fecha?: string;
  estatus: string;
  mensaje: string;
}

export interface TicketResponseDto {
  titulo: string;
  folio: number;
  upc: string;
  numeroAutorizacion?: string;
  idTransaccionProveedor?: string;
  servicio: string;
  producto: string;
  urlLogo?: string;
  referenciaOTelefono: string;
  monto: number;
  saldoDisponible?: number;
  numeroCuenta: string;
  fechaOperacion?: string;
  estatus: string;
  mensaje?: string;
  codigoRespuesta?: string;
  leyenda?: string;
  emisor: string;
}

export type PurchaseOutcomeKind =
  | 'success'
  | 'pending'
  | 'rejected'
  | 'communicationError'
  | 'timeout';

export interface PurchaseOutcome {
  kind: PurchaseOutcomeKind;
  message: string;
  response?: PurchaseResponseDto;
  providerCode?: string;
}

@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  readonly idempotencyKey = signal<string>(generateUuidV4());
  readonly submitting = signal(false);
  readonly outcome = signal<PurchaseOutcome | null>(null);
  readonly lastRequest = signal<PurchaseRequestPayload | null>(null);

  startNewIntent(): void {
    if (this.submitting()) return;
    this.idempotencyKey.set(generateUuidV4());
    this.outcome.set(null);
    this.lastRequest.set(null);
  }

  async submitPurchase(
    payload: Omit<PurchaseRequestPayload, 'claveIdempotencia'>
  ): Promise<PurchaseOutcome | null> {
    if (this.submitting()) return null;

    const fullRequest: PurchaseRequestPayload = {
      ...payload,
      claveIdempotencia: this.idempotencyKey(),
    };
    return this.execute(fullRequest);
  }

  async verifyRealStatus(): Promise<PurchaseOutcome | null> {
    const req = this.lastRequest();
    if (!req || this.submitting()) return null;
    return this.execute(req);
  }

  private async execute(request: PurchaseRequestPayload): Promise<PurchaseOutcome> {
    this.submitting.set(true);
    this.lastRequest.set(request);
    this.outcome.set(null);

    try {
      const res = await firstValueFrom(
        this.http.post<GenericResponse<PurchaseResponseDto>>(
          `${this.baseUrl}${API_ENDPOINTS.transactions.pay}`,
          request
        )
      );
      const data = res.data;
      if (!data) {
        throw new ApiError('server', 'Respuesta inválida al procesar la compra.');
      }
      const isSuccess = data.estatus?.toUpperCase() === 'EXITOSA';
      const result: PurchaseOutcome = {
        kind: isSuccess ? 'success' : 'pending',
        message:
          data.mensaje ||
          (isSuccess
            ? 'Compra aplicada exitosamente.'
            : 'Operación pendiente de conciliación. Verifica su estado antes de repetir.'),
        response: data,
      };
      this.outcome.set(result);
      return result;
    } catch (err) {
      let result: PurchaseOutcome;
      if (err instanceof ApiError) {
        if (err.kind === 'timeout') {
          result = {
            kind: 'timeout',
            message: `${err.message} No significa que haya fallado: usa "Verificar estado real" con la misma clave de idempotencia para evitar duplicados.`,
          };
        } else if (err.kind === 'unavailable' || err.kind === 'network') {
          result = { kind: 'communicationError', message: err.message };
        } else {
          result = {
            kind: 'rejected',
            message: this.sanitizeRejectionMessage(err.message, err.providerCode),
            providerCode: err.providerCode,
          };
        }
      } else {
        result = {
          kind: 'communicationError',
          message: 'Error inesperado al comunicar con el servidor.',
        };
      }
      this.outcome.set(result);
      return result;
    } finally {
      this.submitting.set(false);
    }
  }

  async getTicket(folio: number): Promise<TicketResponseDto> {
    const res = await firstValueFrom(
      this.http.get<GenericResponse<TicketResponseDto>>(
        `${this.baseUrl}${API_ENDPOINTS.transactions.ticket(folio)}`
      )
    );
    if (!res.data) {
      throw new ApiError('notFound', 'No se encontró el comprobante solicitado.');
    }
    return res.data;
  }

  private sanitizeRejectionMessage(message: string, providerCode?: string): string {
    const trimmed = (message ?? '').trim();
    const lower = trimmed.toLowerCase();
    if (
      providerCode === '55' ||
      lower.includes('validips') ||
      lower.includes('validationcompleted=false') ||
      lower.includes('isvalid=false')
    ) {
      return 'La compra fue rechazada por el proveedor por restricción de origen (IP no autorizada). No se realizó ningún cargo a tu cuenta.';
    }
    if (trimmed.startsWith('{') && trimmed.includes('=')) {
      return 'La compra fue rechazada por el proveedor. No se realizó ningún cargo a tu cuenta.';
    }
    return trimmed || 'La compra fue rechazada por el proveedor.';
  }
}
