import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { ApiError, GenericResponse } from '../../core/models/api-error.model';

export interface HistoryItemDto {
  folioTransaccion: number;
  upc: string;
  producto: string;
  monto: number;
  estatus: string;
  numAutorizacion?: string;
  fecha?: string;
}

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;
  readonly pageSize = 20;

  readonly items = signal<HistoryItemDto[]>([]);
  readonly currentPage = signal(0);
  readonly hasMore = signal(true);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);
  private activeAccount: string | null = null;

  async loadInitial(numeroCuenta: string): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.activeAccount = numeroCuenta;

    try {
      const data = await this.fetchPage(numeroCuenta, 0);
      this.items.set(data);
      this.currentPage.set(0);
      this.hasMore.set(data.length >= this.pageSize);
    } catch (err) {
      this.error.set(
        err instanceof ApiError ? err.message : 'No se pudo cargar el historial de compras.'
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
      this.items.update((prev) => [...prev, ...data]);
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
          soloExitosas: true,
        }
      )
    );
    return (res.data ?? []).filter((item) => item.estatus?.toUpperCase() === 'EXITOSA');
  }

  reset(): void {
    this.items.set([]);
    this.currentPage.set(0);
    this.hasMore.set(true);
    this.error.set(null);
    this.activeAccount = null;
  }
}
