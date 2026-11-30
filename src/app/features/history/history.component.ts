import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiError } from '../../core/models/api-error.model';
import { TicketModalComponent } from '../../shared/ticket-modal/ticket-modal.component';
import { AccountService } from '../accounts/account.service';
import { PurchaseService, TicketResponseDto } from '../purchases/purchase.service';
import { HistoryService } from './history.service';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, TicketModalComponent],
  template: `
    <div class="page-container">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:1.35rem;">Historial de compras exitosas</h1>
          <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.86rem;">
            Solo se muestran operaciones exitosas asociadas a tu cuenta, ordenadas cronológicamente.
          </p>
        </div>
        <button type="button" class="btn btn-outline" [disabled]="historyService.loading()" (click)="recargar()">
          Actualizar
        </button>
      </div>

      @if (ticketError(); as tErr) {
        <div class="alert alert-error">{{ tErr }}</div>
      }

      @if (historyService.loading() && historyService.items().length === 0) {
        <div class="card" style="text-align:center;padding:44px;">
          <span class="spinner" style="width:30px;height:30px;border-width:3px;"></span>
          <p style="color:var(--text-secondary);margin-top:12px;">Consultando historial...</p>
        </div>
      } @else if (historyService.error() && historyService.items().length === 0) {
        <div class="card" style="text-align:center;padding:40px;">
          <div class="alert alert-error">{{ historyService.error() }}</div>
          <button type="button" class="btn btn-primary" (click)="recargar()">Reintentar</button>
        </div>
      } @else if (historyService.items().length === 0) {
        <div class="card" style="text-align:center;padding:44px;">
          <h3 style="margin:0 0 8px;">Aún no tienes compras exitosas</h3>
          <p style="color:var(--text-secondary);margin:0;">Cuando realices una compra exitosa aparecerá aquí con su comprobante oficial.</p>
        </div>
      } @else {
        <div class="card" style="padding:0;overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.9rem;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-dark);color:var(--text-secondary);text-align:left;">
                <th style="padding:14px 16px;">Fecha y hora</th>
                <th style="padding:14px 16px;">Producto</th>
                <th style="padding:14px 16px;">Referencia / UPC</th>
                <th style="padding:14px 16px;text-align:right;">Importe</th>
                <th style="padding:14px 16px;text-align:right;">Detalle</th>
              </tr>
            </thead>
            <tbody>
              @for (item of historyService.items(); track item.folioTransaccion) {
                <tr style="border-bottom:1px solid rgba(38,51,77,0.5);">
                  <td style="padding:14px 16px;white-space:nowrap;">
                    {{ item.fecha ? (item.fecha | date:'dd/MM/yyyy HH:mm') : '—' }}
                  </td>
                  <td style="padding:14px 16px;font-weight:600;">{{ item.producto }}</td>
                  <td class="mono" style="padding:14px 16px;font-size:0.82rem;color:var(--text-secondary);">
                    {{ item.numAutorizacion || item.upc }}
                  </td>
                  <td style="padding:14px 16px;text-align:right;font-weight:700;color:var(--primary-light);">
                    {{ item.monto | currency:'MXN':'symbol':'1.2-2' }}
                  </td>
                  <td style="padding:14px 16px;text-align:right;">
                    <button type="button" class="btn btn-outline" style="padding:6px 12px;font-size:0.8rem;" (click)="abrirTicket(item.folioTransaccion)">
                      Ver comprobante
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (historyService.hasMore()) {
          <div style="text-align:center;margin-top:20px;">
            <button
              type="button"
              class="btn btn-outline"
              [disabled]="historyService.loadingMore()"
              (click)="historyService.loadMore()"
            >
              @if (historyService.loadingMore()) { <span class="spinner"></span> Cargando... }
              @else { Cargar más operaciones }
            </button>
          </div>
        }
      }
    </div>

    <app-ticket-modal [ticket]="selectedTicket()" (closed)="selectedTicket.set(null)" />
  `,
})
export class HistoryComponent implements OnInit {
  readonly historyService = inject(HistoryService);
  private readonly accountService = inject(AccountService);
  private readonly purchaseService = inject(PurchaseService);

  readonly selectedTicket = signal<TicketResponseDto | null>(null);
  readonly ticketError = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    await this.recargar();
  }

  async recargar(): Promise<void> {
    this.ticketError.set(null);
    let acc = this.accountService.selectedAccount();
    if (!acc) {
      await this.accountService.loadAccounts();
      acc = this.accountService.selectedAccount();
    }
    if (acc) {
      await this.historyService.loadInitial(acc.numeroCuenta);
    }
  }

  async abrirTicket(folio: number): Promise<void> {
    this.ticketError.set(null);
    try {
      const ticket = await this.purchaseService.getTicket(folio);
      this.selectedTicket.set(ticket);
    } catch (err) {
      this.ticketError.set(
        err instanceof ApiError ? err.message : 'No fue posible consultar el comprobante.'
      );
    }
  }
}
