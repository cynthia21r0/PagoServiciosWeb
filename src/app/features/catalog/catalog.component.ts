import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '../../core/services/alert.service';
import { BackendValidators } from '../../core/validators/backend.validators';
import { AppIconComponent } from '../../shared/icon/icon.component';
import { AccountService } from '../accounts/account.service';
import {
  CatalogProduct,
  CatalogService,
  getFixedPrice,
  isOpenAmountProduct,
  isProductAvailable,
  isReferenceProduct,
  resolveLogoUrl,
} from './catalog.service';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CurrencyPipe, AppIconComponent],
  template: `
    <div class="page-container">
      <section class="mb-5 rounded-xl bg-violet-900 p-6 text-white shadow-xs">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <div class="text-xs font-medium text-violet-200">Saldo disponible</div>
            <div class="my-1 text-3xl font-bold text-white">
              @if (accountService.selectedAccount(); as acc) {
                {{ acc.saldo | currency:'MXN':'symbol':'1.2-2' }}
              } @else {
                —
              }
            </div>
            @if (accountService.selectedAccount(); as acc) {
              <div class="text-xs text-violet-200">
                Cuenta: <span class="mono">{{ acc.numeroCuenta }}</span>
              </div>
            }
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            @if (accountService.selectedAccount(); as acc) {
              <span class="badge" [class.badge-success]="acc.estatus === 'ACTIVA'" [class.badge-warning]="acc.estatus !== 'ACTIVA'">
                {{ acc.estatus }}
              </span>
            }
            <button type="button" class="btn btn-outline" [disabled]="catalogService.loading()" (click)="recargar()">
              <app-icon name="refresh" [size]="17" />
              <span>Actualizar catálogo</span>
            </button>
          </div>
        </div>
      </section>

      <section class="card" style="margin-bottom:20px;padding:18px;">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;">
          <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:4px;">
            <input
              type="search"
              class="form-control"
              maxlength="80"
              placeholder="Buscar por nombre, servicio o descripción (ej. Telcel, CFE)..."
              [formControl]="searchControl"
              (input)="onSearchInput()"
              [class.is-invalid]="searchControl.invalid"
            />
            @if (searchControl.invalid) {
              <span class="field-error">{{ searchError() }}</span>
            }
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.88rem;cursor:pointer;padding-top:10px;">
            <input
              type="checkbox"
              [ngModel]="onlyAvailable()"
              (ngModelChange)="onAvailableToggle($event)"
            />
            Solo disponibles
          </label>
        </div>

        @if (categories().length > 1) {
          <div style="display:flex;gap:8px;overflow-x:auto;padding:12px 0 4px;">
            @for (cat of categories(); track cat) {
              <button
                type="button"
                class="btn"
                style="padding:6px 14px;font-size:0.82rem;white-space:nowrap;"
                [class.btn-primary]="selectedCategory() === cat"
                [class.btn-outline]="selectedCategory() !== cat"
                (click)="selectCategory(cat)"
              >
                {{ cat }}
              </button>
            }
          </div>
        }

        <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:8px;">
          Mostrando {{ visibleProducts().length }} de {{ filteredProducts().length }} productos
        </div>
      </section>

      @if (catalogService.loading() && catalogService.products().length === 0) {
        <div class="card" style="text-align:center;padding:48px;">
          <span class="spinner" style="width:32px;height:32px;border-width:3px;"></span>
          <p style="color:var(--text-secondary);margin-top:14px;">Cargando catálogo real de GestoPago...</p>
        </div>
      } @else if (catalogService.error() && catalogService.products().length === 0) {
        <div class="card" style="text-align:center;padding:42px;">
          <div class="alert alert-error">{{ catalogService.error() }}</div>
          <button type="button" class="btn btn-primary" (click)="recargar()">Reintentar</button>
        </div>
      } @else if (visibleProducts().length === 0) {
        <div class="card" style="text-align:center;padding:42px;">
          <h3 style="margin:0 0 8px;">Sin productos que coincidan</h3>
          <p style="color:var(--text-secondary);margin:0 0 16px;">Prueba ajustando tu búsqueda o categoría.</p>
          <button type="button" class="btn btn-outline" (click)="limpiarFiltros()">Limpiar filtros</button>
        </div>
      } @else {
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px;">
          @for (prod of visibleProducts(); track prod.idProducto + '-' + prod.idServicio) {
            <article class="card" style="padding:16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
              <div style="display:flex;gap:12px;align-items:center;">
                <img
                  [src]="logoUrl(prod)"
                  [alt]="prod.nombreProducto"
                  (error)="onImgError($event)"
                  style="width:48px;height:48px;object-fit:contain;border-radius:10px;background:var(--surface-dark);padding:4px;"
                />
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:700;font-size:0.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    {{ prod.nombreProducto }}
                  </div>
                  <div style="font-size:0.8rem;color:var(--primary-light);">{{ prod.servicio || 'Servicio' }}</div>
                  <div style="font-size:0.78rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    {{ prod.legend || 'Servicio digital GestoPago' }}
                  </div>
                </div>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:var(--primary-light);font-size:0.95rem;">
                  @if (isOpenAmount(prod)) {
                    Monto abierto
                  } @else if (fixedPrice(prod); as price) {
                    {{ price | currency:'MXN':'symbol':'1.2-2' }}
                  } @else {
                    No disponible
                  }
                </strong>
                <span class="badge" [class.badge-success]="available(prod)" [class.badge-danger]="!available(prod)">
                  {{ available(prod) ? 'Disponible' : 'Inactivo' }}
                </span>
              </div>

              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-outline" style="flex:1;padding:9px;" (click)="detailProduct.set(prod)">
                  <app-icon name="info" [size]="17" />
                  <span>Detalle</span>
                </button>
                <button
                  type="button"
                  class="btn btn-primary"
                  style="flex:1;padding:9px;"
                  [disabled]="!available(prod)"
                  (click)="irAComprar(prod)"
                >
                  <app-icon name="cart" [size]="17" />
                  <span>Comprar</span>
                </button>
              </div>
            </article>
          }
        </div>

        @if (hasMore()) {
          <div style="text-align:center;margin-top:22px;">
            <button type="button" class="btn btn-outline" (click)="cargarMas()">
              Cargar más ({{ visibleProducts().length }} / {{ filteredProducts().length }})
            </button>
          </div>
        }
      }
    </div>

    @if (detailProduct(); as p) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="detailProduct.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px;">
            <img
              [src]="logoUrl(p)"
              [alt]="p.nombreProducto"
              (error)="onImgError($event)"
              style="width:56px;height:56px;object-fit:contain;border-radius:12px;background:var(--surface-dark);padding:4px;"
            />
            <div>
              <h2 style="margin:0;font-size:1.15rem;">{{ p.nombreProducto }}</h2>
              <span style="color:var(--primary-light);font-size:0.85rem;">{{ p.servicio }}</span>
            </div>
          </div>

          <dl style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 16px;font-size:0.88rem;">
            <dt style="color:var(--text-secondary);">Precio</dt>
            <dd style="margin:0;text-align:right;font-weight:700;">
              {{ isOpenAmount(p) ? 'Monto abierto ($1.00 - $10,000.00)' : (fixedPrice(p) | currency:'MXN':'symbol':'1.2-2') }}
            </dd>
            <dt style="color:var(--text-secondary);">Tipo</dt>
            <dd style="margin:0;text-align:right;">
              {{ isReference(p) ? 'Pago por referencia' : (isOpenAmount(p) ? 'Monto variable' : 'Recarga precio fijo') }}
            </dd>
            <dt style="color:var(--text-secondary);">ID Producto / Servicio</dt>
            <dd class="mono" style="margin:0;text-align:right;">{{ p.idProducto }} / {{ p.idServicio }}</dd>
            <dt style="color:var(--text-secondary);">Disponibilidad</dt>
            <dd style="margin:0;text-align:right;">{{ available(p) ? 'Disponible' : 'No disponible' }}</dd>
          </dl>

          @if (p.legend) {
            <p style="font-size:0.85rem;color:var(--text-secondary);margin:0 0 18px;">{{ p.legend }}</p>
          }

          <div style="display:flex;gap:10px;">
            <button type="button" class="btn btn-outline btn-block" (click)="detailProduct.set(null)">
              Cerrar
            </button>
            <button
              type="button"
              class="btn btn-primary btn-block"
              [disabled]="!available(p)"
              (click)="irAComprar(p)"
            >
              Continuar a compra
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class CatalogComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  readonly catalogService = inject(CatalogService);
  readonly accountService = inject(AccountService);

  readonly searchControl = new FormControl('', {
    nonNullable: true,
    validators: [BackendValidators.safeSearch(80)],
  });

  readonly searchQuery = signal('');
  readonly selectedCategory = signal('Todos');
  readonly onlyAvailable = signal(false);
  readonly page = signal(1);
  readonly pageSize = 24;
  readonly detailProduct = signal<CatalogProduct | null>(null);

  readonly categories = computed(() => {
    const set = new Set<string>(['Todos']);
    for (const p of this.catalogService.products()) {
      set.add((p.servicio ?? '').trim() || 'Otros');
    }
    return Array.from(set).sort((a, b) => (a === 'Todos' ? -1 : b === 'Todos' ? 1 : a.localeCompare(b)));
  });

  readonly filteredProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();
    const onlyAvail = this.onlyAvailable();
    return this.catalogService.products().filter((p) => {
      const pCat = (p.servicio ?? '').trim() || 'Otros';
      if (cat !== 'Todos' && pCat !== cat) return false;
      if (onlyAvail && !isProductAvailable(p)) return false;
      if (q) {
        const hay = `${p.nombreProducto} ${p.servicio} ${p.legend}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly visibleProducts = computed(() =>
    this.filteredProducts().slice(0, this.page() * this.pageSize)
  );

  readonly hasMore = computed(
    () => this.visibleProducts().length < this.filteredProducts().length
  );

  ngOnInit(): void {
    void this.accountService.loadAccounts();
    void this.catalogService.loadCatalog();
  }

  onSearchInput(): void {
    if (this.searchControl.valid) {
      this.searchQuery.set(this.searchControl.value);
      this.page.set(1);
    }
  }

  searchError(): string | null {
    return BackendValidators.firstErrorMessage(this.searchControl);
  }

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
    this.page.set(1);
  }

  onAvailableToggle(val: boolean): void {
    this.onlyAvailable.set(val);
    this.page.set(1);
  }

  cargarMas(): void {
    this.page.update((p) => p + 1);
  }

  limpiarFiltros(): void {
    this.searchControl.setValue('');
    this.searchQuery.set('');
    this.selectedCategory.set('Todos');
    this.onlyAvailable.set(false);
    this.page.set(1);
    void this.alert.toast('info', 'Filtros restablecidos');
  }

  async recargar(): Promise<void> {
    await Promise.all([
      this.accountService.loadAccounts(true),
      this.catalogService.loadCatalog(true),
    ]);
    const err = this.catalogService.error();
    if (err) {
      await this.alert.error('Error al actualizar catálogo', err);
    } else {
      void this.alert.toast('success', 'Catálogo y saldo actualizados');
    }
  }

  irAComprar(prod: CatalogProduct): void {
    this.detailProduct.set(null);
    void this.router.navigate(['/comprar'], { state: { product: prod } });
  }

  isOpenAmount = isOpenAmountProduct;
  isReference = isReferenceProduct;
  fixedPrice = getFixedPrice;
  available = isProductAvailable;
  logoUrl = resolveLogoUrl;

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.style.visibility = 'hidden';
  }
}
