import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { ApiError } from '../../core/models/api-error.model';

export interface CatalogProduct {
  id: string;
  servicio: string;
  nombreProducto: string;
  idServicio: string;
  idProducto: string;
  idCatTipoServicio: string;
  tipoFront: string;
  hasDigitoVerificador: string;
  precio: string;
  showAyuda: string;
  tipoReferencia: string;
  legend: string;
  urlLogo: string;
}

export function isOpenAmountProduct(p: CatalogProduct): boolean {
  return (p.tipoFront ?? '1').trim() !== '1';
}

export function isReferenceProduct(p: CatalogProduct): boolean {
  const cat = (p.idCatTipoServicio ?? '').trim();
  return cat === '10' || cat === '11';
}

export function getFixedPrice(p: CatalogProduct): number | null {
  const n = Number((p.precio ?? '').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function isProductAvailable(p: CatalogProduct): boolean {
  return isOpenAmountProduct(p) || getFixedPrice(p) !== null;
}

export function resolveLogoUrl(p: CatalogProduct): string {
  if (p.urlLogo?.startsWith('http://') || p.urlLogo?.startsWith('https://')) {
    return p.urlLogo;
  }
  if (p.urlLogo) {
    const path = p.urlLogo.startsWith('/') ? p.urlLogo : `/${p.urlLogo}`;
    return `${environment.apiBaseUrl}${path}`;
  }
  return `${environment.apiBaseUrl}${API_ENDPOINTS.catalog.logo(p.idServicio || '79')}`;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private cacheTimestamp = 0;

  readonly products = signal<CatalogProduct[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async loadCatalog(forceRefresh = false): Promise<CatalogProduct[]> {
    if (this.loading()) return this.products();

    const now = Date.now();
    if (
      !forceRefresh &&
      this.products().length > 0 &&
      now - this.cacheTimestamp < environment.catalogCacheTtlMs
    ) {
      return this.products();
    }

    this.loading.set(true);
    this.error.set(null);
    try {
      const items = await firstValueFrom(
        this.http.get<CatalogProduct[]>(`${this.baseUrl}${API_ENDPOINTS.catalog.list}`)
      );
      this.products.set(items ?? []);
      this.cacheTimestamp = now;
      return items ?? [];
    } catch (err) {
      this.error.set(err instanceof ApiError ? err.message : 'No se pudo cargar el catálogo.');
      return [];
    } finally {
      this.loading.set(false);
    }
  }

  clearCache(): void {
    this.products.set([]);
    this.cacheTimestamp = 0;
  }
}
