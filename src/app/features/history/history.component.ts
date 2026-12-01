import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiError } from '../../core/models/api-error.model';
import { AlertService } from '../../core/services/alert.service';
import { BackendValidators } from '../../core/validators/backend.validators';
import { AppIconComponent } from '../../shared/icon/icon.component';
import { TicketModalComponent } from '../../shared/ticket-modal/ticket-modal.component';
import { AccountService } from '../accounts/account.service';
import { PurchaseService, TicketResponseDto } from '../purchases/purchase.service';
import {
  HistoryItemDto,
  HistoryService,
  isRejectedStatus,
  isSuccessStatus,
} from './history.service';

type StatusFilter = 'TODOS' | 'EXITOSAS' | 'RECHAZADAS' | 'PENDIENTES';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    TicketModalComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-container">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="m-0 text-xl font-bold text-zinc-900 dark:text-zinc-50">Historial de operaciones</h1>
          <p class="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Consulta tus compras exitosas, rechazadas y pendientes asociadas a tu cuenta.
          </p>
        </div>
        <button
          type="button"
          class="btn btn-outline"
          [disabled]="historyService.loading()"
          (click)="recargar(true)"
        >
          <app-icon name="refresh" [size]="17" />
          <span>Actualizar</span>
        </button>
      </div>

      @if (historyService.items().length > 0) {
        <section class="card mb-4 p-4">
          <form [formGroup]="filterForm" (ngSubmit)="aplicarFiltros()" novalidate>
            <div class="grid grid-cols-1 items-start gap-3 md:grid-cols-12">
              <div class="form-group mb-0 md:col-span-4">
                <label for="hist-q">Buscar producto, referencia o motivo</label>
                <input
                  id="hist-q"
                  type="search"
                  maxlength="30"
                  class="form-control"
                  formControlName="query"
                  placeholder="Ej. Telcel, CFE, rechazada..."
                  (input)="syncFiltersIfValid()"
                  [class.is-invalid]="showErr('query')"
                />
                @if (showErr('query')) {
                  <span class="field-error">{{ errOf('query') }}</span>
                }
              </div>

              <div class="form-group mb-0 md:col-span-3">
                <label for="hist-status">Estatus</label>
                <select
                  id="hist-status"
                  class="form-control"
                  formControlName="estatus"
                  (change)="syncFiltersIfValid()"
                >
                  <option value="TODOS">Todos</option>
                  <option value="EXITOSAS">Exitosas</option>
                  <option value="RECHAZADAS">Rechazadas</option>
                  <option value="PENDIENTES">Pendientes</option>
                </select>
              </div>

              <div class="form-group mb-0 md:col-span-2">
                <label for="hist-min">Monto mínimo</label>
                <input
                  id="hist-min"
                  type="text"
                  inputmode="decimal"
                  maxlength="10"
                  class="form-control mono"
                  formControlName="montoMin"
                  placeholder="0.00"
                  (input)="syncFiltersIfValid()"
                  [class.is-invalid]="showErr('montoMin') || showRangeError()"
                />
                @if (showErr('montoMin')) {
                  <span class="field-error">{{ errOf('montoMin') }}</span>
                }
              </div>

              <div class="form-group mb-0 md:col-span-2">
                <label for="hist-max">Monto máximo</label>
                <input
                  id="hist-max"
                  type="text"
                  inputmode="decimal"
                  maxlength="10"
                  class="form-control mono"
                  formControlName="montoMax"
                  placeholder="10000.00"
                  (input)="syncFiltersIfValid()"
                  [class.is-invalid]="showErr('montoMax') || showRangeError()"
                />
                @if (showErr('montoMax')) {
                  <span class="field-error">{{ errOf('montoMax') }}</span>
                }
              </div>

              <div class="md:col-span-1 md:pt-6">
                <button type="button" class="btn btn-outline w-full" (click)="limpiarFiltros()">
                  Limpiar
                </button>
              </div>
            </div>

            @if (showRangeError()) {
              <div class="field-error mt-2">{{ filterForm.errors?.['range'] }}</div>
            }
          </form>
        </section>
      }

      @if (ticketError(); as tErr) {
        <div class="alert alert-error">{{ tErr }}</div>
      }

      @if (historyService.loading() && historyService.items().length === 0) {
        <div class="card py-11 text-center">
          <span class="spinner" style="width:28px;height:28px;border-width:3px;border-color:#ddd6fe;border-top-color:#7c3aed;"></span>
          <p class="mt-3 text-sm text-zinc-600 dark:text-zinc-300">Consultando historial...</p>
        </div>
      } @else if (historyService.error() && historyService.items().length === 0) {
        <div class="card py-10 text-center">
          <div class="alert alert-error">{{ historyService.error() }}</div>
          <button type="button" class="btn btn-primary" (click)="recargar()">Reintentar</button>
        </div>
      } @else if (historyService.items().length === 0) {
        <div class="card py-11 text-center">
          <h3 class="m-0 mb-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Aún no tienes operaciones
          </h3>
          <p class="m-0 text-sm text-zinc-600 dark:text-zinc-300">
            Cuando realices una compra (exitosa o rechazada) aparecerá registrada aquí.
          </p>
        </div>
      } @else if (filteredItems().length === 0) {
        <div class="card py-10 text-center">
          <h3 class="m-0 mb-2 text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Sin movimientos con esos filtros
          </h3>
          <p class="m-0 mb-4 text-sm text-zinc-600 dark:text-zinc-300">
            Ajusta el texto, estatus o rango de montos para ver tus operaciones.
          </p>
          <button type="button" class="btn btn-outline" (click)="limpiarFiltros()">
            Limpiar filtros
          </button>
        </div>
      } @else {
        <div class="card overflow-x-auto p-0">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:border-[#2f2942] dark:bg-[#14111f] dark:text-zinc-400">
                <th class="px-4 py-3.5">Fecha y hora</th>
                <th class="px-4 py-3.5">Producto</th>
                <th class="px-4 py-3.5">Estatus</th>
                <th class="px-4 py-3.5">Referencia / UPC</th>
                <th class="px-4 py-3.5">Código / Autorización</th>
                <th class="px-4 py-3.5 text-right">Importe</th>
                <th class="px-4 py-3.5 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-200 dark:divide-[#2f2942]">
              @for (item of filteredItems(); track item.folioTransaccion) {
                <tr class="hover:bg-violet-50/40 dark:hover:bg-violet-950/30">
                  <td class="whitespace-nowrap px-4 py-3.5 text-zinc-700 dark:text-zinc-300">
                    {{ item.fecha ? (item.fecha | date:'dd/MM/yyyy HH:mm') : '—' }}
                  </td>
                  <td class="px-4 py-3.5">
                    <div class="font-semibold text-zinc-900 dark:text-zinc-100">{{ item.producto }}</div>
                    @if (item.motivoRechazo) {
                      <div class="mt-0.5 text-xs text-rose-700 dark:text-rose-400">{{ item.motivoRechazo }}</div>
                    }
                  </td>
                  <td class="whitespace-nowrap px-4 py-3.5">
                    <span
                      class="badge"
                      [class.badge-success]="isSuccess(item.estatus)"
                      [class.badge-danger]="isRejected(item.estatus)"
                      [class.badge-warning]="!isSuccess(item.estatus) && !isRejected(item.estatus)"
                    >
                      {{ formatStatusLabel(item.estatus) }}
                    </span>
                  </td>
                  <td class="mono px-4 py-3.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {{ item.referencia || item.upc }}
                  </td>
                  <td class="mono whitespace-nowrap px-4 py-3.5 text-xs text-zinc-600 dark:text-zinc-400">
                    @if (item.codigoProveedor) {
                      <div>Cód: <strong>{{ item.codigoProveedor }}</strong></div>
                    }
                    @if (item.numAutorizacion) {
                      <div>
                        Auth:
                        {{ item.numAutorizacion === '-1' ? '-1 (Sin autorización)' : item.numAutorizacion }}
                      </div>
                    }
                    @if (!item.codigoProveedor && !item.numAutorizacion) {
                      <span>—</span>
                    }
                  </td>
                  <td
                    class="whitespace-nowrap px-4 py-3.5 text-right font-bold"
                    [class.text-violet-800]="isSuccess(item.estatus)"
                    [class.dark:text-violet-400]="isSuccess(item.estatus)"
                    [class.text-rose-700]="isRejected(item.estatus)"
                    [class.dark:text-rose-400]="isRejected(item.estatus)"
                    [class.text-amber-700]="!isSuccess(item.estatus) && !isRejected(item.estatus)"
                    [class.dark:text-amber-400]="!isSuccess(item.estatus) && !isRejected(item.estatus)"
                  >
                    {{ item.monto | currency:'MXN':'symbol':'1.2-2' }}
                  </td>
                  <td class="whitespace-nowrap px-4 py-3.5 text-right">
                    <button
                      type="button"
                      class="btn btn-outline px-3 py-1.5 text-sm"
                      (click)="abrirDetalle(item)"
                    >
                      <app-icon [name]="isSuccess(item.estatus) ? 'receipt' : 'info'" [size]="16" />
                      <span>{{ isSuccess(item.estatus) ? 'Ver comprobante' : 'Ver detalle' }}</span>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (historyService.hasMore()) {
          <div class="mt-5 text-center">
            <button
              type="button"
              class="btn btn-outline"
              [disabled]="historyService.loadingMore()"
              (click)="historyService.loadMore()"
            >
              @if (historyService.loadingMore()) {
                <span class="spinner"></span> Cargando...
              } @else {
                Cargar más operaciones
              }
            </button>
          </div>
        }
      }
    </div>

    <app-ticket-modal [ticket]="selectedTicket()" (closed)="selectedTicket.set(null)" />
  `,
})
export class HistoryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly alert = inject(AlertService);
  readonly historyService = inject(HistoryService);
  private readonly accountService = inject(AccountService);
  private readonly purchaseService = inject(PurchaseService);

  readonly selectedTicket = signal<TicketResponseDto | null>(null);
  readonly ticketError = signal<string | null>(null);

  readonly activeQuery = signal('');
  readonly activeStatus = signal<StatusFilter>('TODOS');
  readonly activeMin = signal<number | null>(null);
  readonly activeMax = signal<number | null>(null);

  readonly filterForm = this.fb.nonNullable.group(
    {
      query: ['', [BackendValidators.safeSearch(60)]],
      estatus: ['TODOS' as StatusFilter],
      montoMin: ['', [BackendValidators.optionalNonNegativeAmount()]],
      montoMax: ['', [BackendValidators.optionalNonNegativeAmount()]],
    },
    {
      validators: [BackendValidators.amountRange('montoMin', 'montoMax')],
    }
  );

  readonly filteredItems = computed(() => {
    const q = this.activeQuery().trim().toLowerCase();
    const statusFilter = this.activeStatus();
    const min = this.activeMin();
    const max = this.activeMax();

    return this.historyService.items().filter((item) => {
      if (statusFilter === 'EXITOSAS' && !isSuccessStatus(item.estatus)) return false;
      if (statusFilter === 'RECHAZADAS' && !isRejectedStatus(item.estatus)) return false;
      if (
        statusFilter === 'PENDIENTES' &&
        (isSuccessStatus(item.estatus) || isRejectedStatus(item.estatus))
      ) {
        return false;
      }

      if (min !== null && item.monto < min) return false;
      if (max !== null && item.monto > max) return false;
      if (q) {
        const hay = `${item.producto} ${item.upc} ${item.numAutorizacion ?? ''} ${item.estatus} ${item.motivoRechazo ?? ''} ${item.folioTransaccion}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly isSuccess = isSuccessStatus;
  readonly isRejected = isRejectedStatus;

  async ngOnInit(): Promise<void> {
    await this.recargar();
  }

  formatStatusLabel(estatus?: string): string {
    const raw = (estatus ?? '').trim().toUpperCase();
    if (!raw) return 'DESCONOCIDO';
    return raw.replaceAll('_', ' ');
  }

  showErr(name: 'query' | 'montoMin' | 'montoMax'): boolean {
    const c = this.filterForm.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showRangeError(): boolean {
    return Boolean(this.filterForm.errors?.['range']);
  }

  errOf(name: 'query' | 'montoMin' | 'montoMax'): string | null {
    return BackendValidators.firstErrorMessage(this.filterForm.controls[name]);
  }

  syncFiltersIfValid(): void {
    if (this.filterForm.invalid) return;
    const { query, estatus, montoMin, montoMax } = this.filterForm.getRawValue();
    this.activeQuery.set(query);
    this.activeStatus.set(estatus);
    this.activeMin.set(montoMin.trim() ? Number(montoMin.trim()) : null);
    this.activeMax.set(montoMax.trim() ? Number(montoMax.trim()) : null);
  }

  aplicarFiltros(): void {
    this.filterForm.markAllAsTouched();
    this.syncFiltersIfValid();
  }

  limpiarFiltros(): void {
    this.filterForm.reset({ query: '', estatus: 'TODOS', montoMin: '', montoMax: '' });
    this.activeQuery.set('');
    this.activeStatus.set('TODOS');
    this.activeMin.set(null);
    this.activeMax.set(null);
    void this.alert.toast('info', 'Filtros limpiados');
  }

  async recargar(showFeedback = false): Promise<void> {
    this.ticketError.set(null);
    await this.accountService.loadAccounts(showFeedback);
    const acc = this.accountService.selectedAccount();
    if (acc) {
      await this.historyService.loadInitial(acc.numeroCuenta);
      if (showFeedback) {
        const err = this.historyService.error();
        if (err) {
          await this.alert.error('Error al actualizar historial', err);
        } else {
          void this.alert.toast('success', 'Historial actualizado');
        }
      }
    }
  }

  async abrirDetalle(item: HistoryItemDto): Promise<void> {
    this.ticketError.set(null);

    if (item.localOnly || item.folioTransaccion <= 0) {
      this.selectedTicket.set(this.buildFallbackTicket(item));
      return;
    }

    try {
      const ticket = await this.purchaseService.getTicket(item.folioTransaccion);
      this.selectedTicket.set(ticket);
    } catch (err) {
      if (!isSuccessStatus(item.estatus)) {
        this.selectedTicket.set(this.buildFallbackTicket(item));
        return;
      }
      const msg =
        err instanceof ApiError ? err.message : 'No fue posible consultar el comprobante.';
      this.ticketError.set(msg);
      await this.alert.error('No se pudo cargar el comprobante', msg);
    }
  }

  private buildFallbackTicket(item: HistoryItemDto): TicketResponseDto {
    const acc = this.accountService.selectedAccount();
    const rejected = isRejectedStatus(item.estatus);

    return {
      titulo: rejected ? 'Ticket de Operación Rechazada' : 'Detalle de operación',
      folio: item.folioTransaccion > 0 ? item.folioTransaccion : 0,
      upc: item.upc && item.upc !== 'N/A' ? item.upc : '',
      numeroAutorizacion: item.numAutorizacion,
      servicio: item.servicio || 'GestoPago',
      producto: item.producto,
      urlLogo: item.urlLogo,
      referenciaOTelefono: item.referencia || item.numAutorizacion || item.upc,
      monto: item.monto,
      saldoDisponible: acc?.saldo,
      numeroCuenta: acc?.numeroCuenta ?? '—',
      fechaOperacion: item.fecha,
      estatus: rejected ? 'OPERACIÓN RECHAZADA' : item.estatus,
      mensaje:
        item.motivoRechazo ||
        (rejected ? 'La operación fue rechazada y no generó cargo definitivo.' : undefined),
      codigoRespuesta: item.codigoProveedor,
      leyenda:
        item.leyenda ||
        (rejected
          ? 'La operación fue rechazada. No se aplicó ningún cargo a su cuenta.'
          : undefined),
      emisor: 'GestoPago',
    };
  }
}
