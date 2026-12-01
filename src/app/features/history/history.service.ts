import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { ApiError, GenericResponse } from '../../core/models/api-error.model';
import { TokenStorageService } from '../../core/security/token-storage.service';

export interface HistoryItemDto {
  folioTransaccion: number;
  upc: string;
  producto: string;
  monto: number;
  estatus: string;
  numAutorizacion?: string;
  fecha?: string;
  motivoRechazo?: string;
  codigoProveedor?: string;
  urlLogo?: string;
  servicio?: string;
  leyenda?: string;
  referencia?: string;
  localOnly?: boolean;
}

export interface RejectedAttemptInput {
  numeroCuenta: string;
  producto: string;
  upc?: string;
  monto: number;
  motivo: string;
  codigoProveedor?: string;
  urlLogo?: string;
  servicio?: string;
  leyenda?: string;
  referencia?: string;
}

function sanitizeStoredRejectionReason(reason?: string, providerCode?: string): string | undefined {
  if (!reason) return reason;
  const trimmed = reason.trim();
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
  return trimmed;
}

const LOCAL_REJECTED_PREFIX = 'gp_rejected_history_';
const MAX_LOCAL_REJECTED = 50;

export function isRejectedStatus(estatus?: string): boolean {
  const s = (estatus ?? '').trim().toUpperCase();
  return (
    s.includes('RECHAZ') ||
    s.includes('FALLID') ||
    s.includes('ERROR') ||
    s.includes('CANCEL') ||
    s.includes('DENEG')
  );
}

export function isSuccessStatus(estatus?: string): boolean {
  return (estatus ?? '').trim().toUpperCase() === 'EXITOSA';
}

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorageService);
  private readonly baseUrl = environment.apiBaseUrl;
  readonly pageSize = 20;

  readonly items = signal<HistoryItemDto[]>([]);
  readonly currentPage = signal(0);
  readonly hasMore = signal(true);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);
  private activeAccount: string | null = null;

  constructor() {
    this.storage.sessionExpired$.subscribe(() => this.reset());
  }

  recordRejectedAttempt(input: RejectedAttemptInput): void {
    const account = input.numeroCuenta.trim();
    if (!account) return;

    const entry: HistoryItemDto = {
      folioTransaccion: -Date.now(),
      upc: (input.upc ?? '').trim() || 'N/A',
      producto: input.producto.trim() || 'Compra',
      monto: Number.isFinite(input.monto) ? input.monto : 0,
      estatus: 'RECHAZADA',
      fecha: new Date().toISOString(),
      motivoRechazo:
        sanitizeStoredRejectionReason(input.motivo, input.codigoProveedor) || 'Compra rechazada.',
      codigoProveedor: input.codigoProveedor,
      urlLogo: input.urlLogo,
      servicio: input.servicio,
      leyenda: input.leyenda,
      referencia: input.referencia,
      localOnly: true,
    };

    const existing = this.readLocalRejected(account);
    const updated = [entry, ...existing].slice(0, MAX_LOCAL_REJECTED);
    this.writeLocalRejected(account, updated);

    if (this.activeAccount === account) {
      this.items.update((prev) => [entry, ...prev]);
    }
  }

  async loadInitial(numeroCuenta: string): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.activeAccount = numeroCuenta;

    try {
      const serverData = await this.fetchPage(numeroCuenta, 0);
      const merged = this.mergeWithLocalRejected(numeroCuenta, serverData);
      this.items.set(merged);
      this.currentPage.set(0);
      this.hasMore.set(serverData.length >= this.pageSize);
    } catch (err) {
      const localFallback = this.readLocalRejected(numeroCuenta);
      if (localFallback.length > 0) {
        this.items.set(localFallback);
      }
      this.error.set(
        err instanceof ApiError ? err.message : 'No se pudo cargar el historial de operaciones.'
      );
    } finally {
      this.loading.set(false);
    }
  }

  async loadMore(): Promise<void> {
    if (!this.activeAccount || this.loading() || this.loadingMore() || !this.hasMore()) {
      return;
    }
    this.loadingMore.set(true);
    this.error.set(null);
    const nextPage = this.currentPage() + 1;
    try {
      const data = await this.fetchPage(this.activeAccount, nextPage);
      this.items.update((prev) => {
        const seen = new Set(prev.map((i) => i.folioTransaccion));
        const fresh = data.filter((i) => !seen.has(i.folioTransaccion));
        return [...prev, ...fresh];
      });
      this.currentPage.set(nextPage);
      this.hasMore.set(data.length >= this.pageSize);
    } catch (err) {
      this.error.set(err instanceof ApiError ? err.message : 'Error al cargar más operaciones.');
    } finally {
      this.loadingMore.set(false);
    }
  }

  private async fetchPage(numeroCuenta: string, page: number): Promise<HistoryItemDto[]> {
    const res = await firstValueFrom(
      this.http.post<GenericResponse<HistoryItemDto[]>>(
        `${this.baseUrl}${API_ENDPOINTS.transactions.history}`,
        {
          numeroCuenta,
          limite: this.pageSize,
          pagina: page,
          soloExitosas: false,
        }
      )
    );
    return (res.data ?? []).map((item) => ({
      ...item,
      numAutorizacion:
        item.numAutorizacion &&
        item.numAutorizacion.trim() !== '-1' &&
        item.numAutorizacion.trim() !== '0'
          ? item.numAutorizacion.trim()
          : undefined,
      motivoRechazo: sanitizeStoredRejectionReason(
        item.motivoRechazo,
        item.codigoProveedor
      ),
    }));
  }

  private mergeWithLocalRejected(
    numeroCuenta: string,
    serverItems: HistoryItemDto[]
  ): HistoryItemDto[] {
    const localItems = this.readLocalRejected(numeroCuenta);
    if (localItems.length === 0) {
      return serverItems;
    }

    const enrichedServer = serverItems.map((item) => ({ ...item }));
    const survivingLocal: HistoryItemDto[] = [];
    const fiveMinutesMs = 5 * 60 * 1000;
    const sixHoursMs = 6 * 60 * 60 * 1000;

    for (const local of localItems) {
      const localTime = local.fecha ? Date.parse(local.fecha) : NaN;
      const matched = enrichedServer.find((srv) => {
        if (!isRejectedStatus(srv.estatus)) return false;
        const sameProduct =
          srv.producto.trim().toLowerCase() === local.producto.trim().toLowerCase();
        const sameAmount = Math.abs(srv.monto - local.monto) < 0.01;
        if (!sameProduct || !sameAmount) return false;
        if (Number.isNaN(localTime) || !srv.fecha) return true;
        const srvTime = Date.parse(srv.fecha);
        if (Number.isNaN(srvTime)) return true;
        const diff = Math.abs(srvTime - localTime);
        return diff <= fiveMinutesMs || Math.abs(diff - sixHoursMs) <= fiveMinutesMs;
      });
      if (matched) {
        if (!matched.motivoRechazo && local.motivoRechazo) {
          matched.motivoRechazo = local.motivoRechazo;
        }
        if (!matched.referencia && local.referencia) {
          matched.referencia = local.referencia;
        }
      } else {
        survivingLocal.push(local);
      }
    }

    if (survivingLocal.length !== localItems.length) {
      this.writeLocalRejected(numeroCuenta, survivingLocal);
    }

    return [...survivingLocal, ...enrichedServer].sort((a, b) => {
      const ta = a.fecha ? Date.parse(a.fecha) : 0;
      const tb = b.fecha ? Date.parse(b.fecha) : 0;
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
  }

  private readLocalRejected(numeroCuenta: string): HistoryItemDto[] {
    try {
      const raw = localStorage.getItem(`${LOCAL_REJECTED_PREFIX}${numeroCuenta}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return (parsed as HistoryItemDto[]).map((item) => ({
        ...item,
        motivoRechazo: sanitizeStoredRejectionReason(item.motivoRechazo, item.codigoProveedor),
      }));
    } catch {
      return [];
    }
  }

  private writeLocalRejected(numeroCuenta: string, list: HistoryItemDto[]): void {
    try {
      localStorage.setItem(`${LOCAL_REJECTED_PREFIX}${numeroCuenta}`, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  reset(): void {
    this.items.set([]);
    this.currentPage.set(0);
    this.hasMore.set(true);
    this.error.set(null);
    this.activeAccount = null;
  }
}
