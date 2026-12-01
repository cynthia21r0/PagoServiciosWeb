import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '../../core/services/alert.service';
import { BackendValidators } from '../../core/validators/backend.validators';
import { AppIconComponent } from '../../shared/icon/icon.component';
import { AccountService } from '../accounts/account.service';
import {
  CATALOG_CATEGORIES,
  CHARGE_TYPE_OPTIONS,
  PRICE_RANGE_OPTIONS,
  SORT_OPTIONS,
  CatalogSortOption,
  ChargeTypeFilter,
  PriceRangeFilter,
  classifyCatalogProduct,
  matchesChargeType,
  matchesPriceRange,
  matchesSearchQuery,
  sortCatalogProducts,
} from './catalog-filters';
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
              maxlength="60"
              placeholder="Buscar servicio, marca o producto (ej. Telcel, CFE, Xbox, Netflix)..."
              [formControl]="searchControl"
              (input)="onSearchInput()"
              [class.is-invalid]="searchControl.invalid"
            />
            @if (searchControl.invalid) {
              <span class="field-error">{{ searchError() }}</span>
            }
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.88rem;cursor:pointer;padding-top:10px;white-space:nowrap;">
            <input
              type="checkbox"
              [ngModel]="onlyAvailable()"
              (ngModelChange)="onAvailableToggle($event)"
            />
            Solo disponibles
          </label>
        </div>

        <!-- Nivel 1: Categoría principal -->
        <div style="margin-top:14px;">
          <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-secondary);margin-bottom:6px;">
            Categoría
          </div>
          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;">
            @for (cat of categoryChips(); track cat.id) {
              <button
                type="button"
                class="btn"
                style="padding:6px 12px;font-size:0.82rem;white-space:nowrap;gap:6px;"
                [class.btn-primary]="selectedCategoryId() === cat.id"
                [class.btn-outline]="selectedCategoryId() !== cat.id"
                (click)="selectCategory(cat.id)"
              >
                <span>{{ cat.label }}</span>
                <span style="opacity:0.78;font-size:0.75rem;">({{ cat.count }})</span>
              </button>
            }
          </div>
        </div>

        <!-- Nivel 2: Subcategoría / Compañía (cascada) -->
        @if (subcategoryChips().length > 1) {
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-color);">
            <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-secondary);margin-bottom:6px;">
              {{ selectedCategoryId() === 'recargas' ? 'Compañía' : 'Subcategoría' }}
            </div>
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
              @for (sub of subcategoryChips(); track sub.id) {
                <button
                  type="button"
                  class="btn"
                  style="padding:5px 11px;font-size:0.8rem;white-space:nowrap;gap:5px;"
                  [class.btn-primary]="selectedSubcategoryId() === sub.id"
                  [class.btn-outline]="selectedSubcategoryId() !== sub.id"
                  (click)="selectSubcategory(sub.id)"
                >
                  <span>{{ sub.label }}</span>
                  <span style="opacity:0.78;font-size:0.74rem;">({{ sub.count }})</span>
                </button>
              }
            </div>
          </div>
        }

        <!-- Nivel 3 rápido: chips de marca/servicio cuando hay pocos en la categoría seleccionada -->
        @if (selectedCategoryId() !== 'all' && serviceOptions().length > 1 && serviceOptions().length <= 14) {
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-color);">
            <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--text-secondary);margin-bottom:6px;">
              Servicio / Marca
            </div>
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
              <button
                type="button"
                class="btn"
                style="padding:5px 11px;font-size:0.8rem;white-space:nowrap;"
                [class.btn-primary]="selectedService() === 'Todos'"
                [class.btn-outline]="selectedService() !== 'Todos'"
                (click)="selectService('Todos')"
              >
                Todos
              </button>
              @for (srv of serviceOptions(); track srv.name) {
                <button
                  type="button"
                  class="btn"
                  style="padding:5px 11px;font-size:0.8rem;white-space:nowrap;gap:5px;"
                  [class.btn-primary]="selectedService() === srv.name"
                  [class.btn-outline]="selectedService() !== srv.name"
                  (click)="selectService(srv.name)"
                >
                  <span>{{ srv.name }}</span>
                  <span style="opacity:0.78;font-size:0.74rem;">({{ srv.count }})</span>
                </button>
              }
            </div>
          </div>
        }

        <!-- Nivel 4: Filtros refinados combinables -->
        <div
          style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:12px;padding-top:12px;border-top:1px solid var(--border-color);"
        >
          <div style="display:flex;flex-direction:column;gap:4px;">
            <label style="font-size:0.74rem;font-weight:600;color:var(--text-secondary);">Marca / Servicio</label>
            <select
              class="form-control"
              style="padding:7px 10px;font-size:0.84rem;"
              [ngModel]="selectedService()"
              (ngModelChange)="selectService($event)"
            >
              <option value="Todos">Todos ({{ serviceOptions().length }} marcas)</option>
              @for (srv of serviceOptions(); track srv.name) {
                <option [value]="srv.name">{{ srv.name }} ({{ srv.count }})</option>
              }
            </select>
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            <label style="font-size:0.74rem;font-weight:600;color:var(--text-secondary);">Tipo de cobro</label>
            <select
              class="form-control"
              style="padding:7px 10px;font-size:0.84rem;"
              [ngModel]="chargeType()"
              (ngModelChange)="selectChargeType($event)"
            >
              @for (opt of chargeTypeOptions; track opt.id) {
                <option [value]="opt.id">{{ opt.label }}</option>
              }
            </select>
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            <label style="font-size:0.74rem;font-weight:600;color:var(--text-secondary);">Rango de precio</label>
            <select
              class="form-control"
              style="padding:7px 10px;font-size:0.84rem;"
              [ngModel]="priceRange()"
              (ngModelChange)="selectPriceRange($event)"
              [disabled]="chargeType() === 'open'"
            >
              @for (opt of priceRangeOptions; track opt.id) {
                <option [value]="opt.id">{{ opt.label }}</option>
              }
            </select>
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            <label style="font-size:0.74rem;font-weight:600;color:var(--text-secondary);">Ordenar por</label>
            <select
              class="form-control"
              style="padding:7px 10px;font-size:0.84rem;"
              [ngModel]="sortBy()"
              (ngModelChange)="selectSort($event)"
            >
              @for (opt of sortOptions; track opt.id) {
                <option [value]="opt.id">{{ opt.label }}</option>
              }
            </select>
          </div>
        </div>

        <!-- Resumen de resultados y filtros activos -->
        <div
          style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;"
        >
          <div style="font-size:0.82rem;color:var(--text-secondary);">
            Mostrando <strong>{{ visibleProducts().length }}</strong> de
            <strong>{{ filteredProducts().length }}</strong> productos
          </div>

          @if (activeFilterPills().length > 0) {
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              @for (pill of activeFilterPills(); track pill.key) {
                <button
                  type="button"
                  class="btn btn-outline"
                  style="padding:3px 9px;font-size:0.76rem;border-radius:999px;gap:5px;"
                  (click)="removeFilterPill(pill.key)"
                >
                  <span>{{ pill.label }}</span>
                  <span aria-hidden="true">×</span>
                </button>
              }
              <button
                type="button"
                class="btn btn-outline"
                style="padding:3px 10px;font-size:0.76rem;color:var(--primary-light);"
                (click)="limpiarFiltros()"
              >
                Limpiar todo
              </button>
            </div>
          }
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
            <dt style="color:var(--text-secondary);">Categoría</dt>
            <dd style="margin:0;text-align:right;">{{ categoryPath(p) }}</dd>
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

  readonly chargeTypeOptions = CHARGE_TYPE_OPTIONS;
  readonly priceRangeOptions = PRICE_RANGE_OPTIONS;
  readonly sortOptions = SORT_OPTIONS;

  readonly searchControl = new FormControl('', {
    nonNullable: true,
    validators: [BackendValidators.safeSearch(60)],
  });

  readonly searchQuery = signal('');
  readonly selectedCategoryId = signal('all');
  readonly selectedSubcategoryId = signal('all');
  readonly selectedService = signal('Todos');
  readonly chargeType = signal<ChargeTypeFilter>('all');
  readonly priceRange = signal<PriceRangeFilter>('all');
  readonly sortBy = signal<CatalogSortOption>('name_asc');
  readonly onlyAvailable = signal(false);
  readonly page = signal(1);
  readonly pageSize = 24;
  readonly detailProduct = signal<CatalogProduct | null>(null);

  readonly baseFilteredProducts = computed(() => {
    const q = this.searchQuery();
    const onlyAvail = this.onlyAvailable();
    const charge = this.chargeType();
    const price = this.priceRange();

    return this.catalogService.products().filter((p) => {
      if (onlyAvail && !isProductAvailable(p)) return false;
      if (!matchesChargeType(p, charge)) return false;
      if (!matchesPriceRange(p, price)) return false;
      if (!matchesSearchQuery(p, q)) return false;
      return true;
    });
  });

  readonly categoryChips = computed(() => {
    const items = this.baseFilteredProducts();
    const counts = new Map<string, number>();
    for (const p of items) {
      const catId = classifyCatalogProduct(p).categoryId;
      counts.set(catId, (counts.get(catId) ?? 0) + 1);
    }

    const current = this.selectedCategoryId();
    return CATALOG_CATEGORIES.map((cat) => ({
      id: cat.id,
      label: cat.label,
      count: cat.id === 'all' ? items.length : (counts.get(cat.id) ?? 0),
    })).filter((cat) => cat.id === 'all' || cat.count > 0 || cat.id === current);
  });

  readonly categoryFilteredProducts = computed(() => {
    const catId = this.selectedCategoryId();
    const items = this.baseFilteredProducts();
    if (catId === 'all') return items;
    return items.filter((p) => classifyCatalogProduct(p).categoryId === catId);
  });

  readonly subcategoryChips = computed(() => {
    const catId = this.selectedCategoryId();
    const catDef = CATALOG_CATEGORIES.find((c) => c.id === catId);
    if (!catDef || catDef.subcategories.length === 0) return [];

    const items = this.categoryFilteredProducts();
    const counts = new Map<string, number>();
    for (const p of items) {
      const subId = classifyCatalogProduct(p).subcategoryId;
      counts.set(subId, (counts.get(subId) ?? 0) + 1);
    }

    const current = this.selectedSubcategoryId();
    const subs = catDef.subcategories
      .map((s) => ({ id: s.id, label: s.label, count: counts.get(s.id) ?? 0 }))
      .filter((s) => s.count > 0 || s.id === current);

    if (subs.length === 0) return [];
    return [{ id: 'all', label: 'Todas', count: items.length }, ...subs];
  });

  readonly subcategoryFilteredProducts = computed(() => {
    const subId = this.selectedSubcategoryId();
    const items = this.categoryFilteredProducts();
    if (subId === 'all') return items;
    return items.filter((p) => classifyCatalogProduct(p).subcategoryId === subId);
  });

  readonly serviceOptions = computed(() => {
    const counts = new Map<string, number>();
    for (const p of this.subcategoryFilteredProducts()) {
      const name = (p.servicio ?? '').trim() || 'Otros';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  });

  readonly filteredProducts = computed(() => {
    const srv = this.selectedService();
    const items = this.subcategoryFilteredProducts();
    const scoped =
      srv === 'Todos'
        ? items
        : items.filter((p) => ((p.servicio ?? '').trim() || 'Otros') === srv);
    return sortCatalogProducts(scoped, this.sortBy());
  });

  readonly activeFilterPills = computed(() => {
    const pills: { key: string; label: string }[] = [];
    const q = this.searchQuery().trim();
    if (q) pills.push({ key: 'search', label: `Búsqueda: "${q}"` });

    const catId = this.selectedCategoryId();
    if (catId !== 'all') {
      const cat = CATALOG_CATEGORIES.find((c) => c.id === catId);
      if (cat) pills.push({ key: 'category', label: cat.label });
    }

    const subId = this.selectedSubcategoryId();
    if (subId !== 'all') {
      const cat = CATALOG_CATEGORIES.find((c) => c.id === catId);
      const sub = cat?.subcategories.find((s) => s.id === subId);
      if (sub) pills.push({ key: 'subcategory', label: sub.label });
    }

    const srv = this.selectedService();
    if (srv !== 'Todos') pills.push({ key: 'service', label: srv });

    const charge = this.chargeType();
    if (charge !== 'all') {
      const opt = CHARGE_TYPE_OPTIONS.find((o) => o.id === charge);
      if (opt) pills.push({ key: 'chargeType', label: opt.label });
    }

    const price = this.priceRange();
    if (price !== 'all') {
      const opt = PRICE_RANGE_OPTIONS.find((o) => o.id === price);
      if (opt) pills.push({ key: 'priceRange', label: opt.label });
    }

    if (this.onlyAvailable()) {
      pills.push({ key: 'onlyAvailable', label: 'Solo disponibles' });
    }

    return pills;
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

  selectCategory(catId: string): void {
    this.selectedCategoryId.set(catId);
    this.selectedSubcategoryId.set('all');
    this.selectedService.set('Todos');
    this.page.set(1);
  }

  selectSubcategory(subId: string): void {
    this.selectedSubcategoryId.set(subId);
    this.selectedService.set('Todos');
    this.page.set(1);
  }

  selectService(serviceName: string): void {
    this.selectedService.set(serviceName);
    this.page.set(1);
  }

  selectChargeType(type: ChargeTypeFilter): void {
    this.chargeType.set(type);
    if (type === 'open') {
      this.priceRange.set('all');
    }
    this.page.set(1);
  }

  selectPriceRange(range: PriceRangeFilter): void {
    this.priceRange.set(range);
    this.page.set(1);
  }

  selectSort(sort: CatalogSortOption): void {
    this.sortBy.set(sort);
    this.page.set(1);
  }

  onAvailableToggle(val: boolean): void {
    this.onlyAvailable.set(val);
    this.page.set(1);
  }

  removeFilterPill(key: string): void {
    switch (key) {
      case 'search':
        this.searchControl.setValue('');
        this.searchQuery.set('');
        break;
      case 'category':
        this.selectedCategoryId.set('all');
        this.selectedSubcategoryId.set('all');
        this.selectedService.set('Todos');
        break;
      case 'subcategory':
        this.selectedSubcategoryId.set('all');
        this.selectedService.set('Todos');
        break;
      case 'service':
        this.selectedService.set('Todos');
        break;
      case 'chargeType':
        this.chargeType.set('all');
        break;
      case 'priceRange':
        this.priceRange.set('all');
        break;
      case 'onlyAvailable':
        this.onlyAvailable.set(false);
        break;
    }
    this.page.set(1);
  }

  cargarMas(): void {
    this.page.update((p) => p + 1);
  }

  limpiarFiltros(): void {
    this.searchControl.setValue('');
    this.searchQuery.set('');
    this.selectedCategoryId.set('all');
    this.selectedSubcategoryId.set('all');
    this.selectedService.set('Todos');
    this.chargeType.set('all');
    this.priceRange.set('all');
    this.sortBy.set('name_asc');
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

  categoryPath(prod: CatalogProduct): string {
    const c = classifyCatalogProduct(prod);
    return c.subcategoryLabel ? `${c.categoryLabel} › ${c.subcategoryLabel}` : c.categoryLabel;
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
