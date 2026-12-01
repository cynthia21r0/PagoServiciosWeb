import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { TicketResponseDto } from '../../features/purchases/purchase.service';
import { AppIconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-ticket-modal',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, AppIconComponent],
  template: `
    @if (ticket(); as t) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="closed.emit()">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;font-size:1.15rem;">{{ t.titulo }}</h3>
              <span style="font-size:0.8rem;color:var(--text-secondary);">{{ t.emisor }}</span>
            </div>
            <button type="button" class="btn btn-outline" style="padding:7px 12px;" (click)="closed.emit()">
              <app-icon name="x" [size]="17" />
              <span>Cerrar</span>
            </button>
          </div>

          @if (logoSrc(t); as src) {
            @if (!logoError()) {
              <div style="display:flex;justify-content:center;margin:4px 0 14px;">
                <div style="background:#ffffff;border:1px solid var(--border-dark);border-radius:14px;padding:10px 14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
                  <img
                    [src]="src"
                    [alt]="t.servicio || t.producto"
                    style="display:block;width:64px;height:64px;object-fit:contain;"
                    (error)="logoError.set(true)"
                  />
                </div>
              </div>
            }
          }

          <hr style="border:0;border-top:1px solid var(--border-dark);margin:12px 0;" />
          <dl style="display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin:0;font-size:0.88rem;">
            <dt style="color:var(--text-secondary);">Folio</dt>
            <dd style="margin:0;text-align:right;font-weight:700;">
              {{ t.folio > 0 ? '#' + t.folio : 'Sin folio asignado' }}
            </dd>

            <dt style="color:var(--text-secondary);">Estatus</dt>
            <dd style="margin:0;text-align:right;">
              <span
                class="badge"
                [class.badge-success]="t.estatus.toUpperCase().includes('EXITOS') || t.estatus.toUpperCase().includes('APROBAD')"
                [class.badge-danger]="t.estatus.toUpperCase().includes('RECHAZ') || t.estatus.toUpperCase().includes('FALLID') || t.estatus.toUpperCase().includes('ERROR') || t.estatus.toUpperCase().includes('CANCEL')"
                [class.badge-warning]="!t.estatus.toUpperCase().includes('EXITOS') && !t.estatus.toUpperCase().includes('APROBAD') && !t.estatus.toUpperCase().includes('RECHAZ') && !t.estatus.toUpperCase().includes('FALLID') && !t.estatus.toUpperCase().includes('ERROR') && !t.estatus.toUpperCase().includes('CANCEL')"
              >
                {{ t.estatus.replaceAll('_', ' ') }}
              </span>
            </dd>

            @if (t.mensaje) {
              <dt style="color:var(--text-secondary);">Mensaje</dt>
              <dd style="margin:0;text-align:right;font-weight:600;overflow-wrap:anywhere;word-break:break-word;">{{ t.mensaje }}</dd>
            }

            <dt style="color:var(--text-secondary);">Producto</dt>
            <dd style="margin:0;text-align:right;font-weight:600;">{{ t.producto }}</dd>

            <dt style="color:var(--text-secondary);">Servicio</dt>
            <dd style="margin:0;text-align:right;">{{ t.servicio }}</dd>

            <dt style="color:var(--text-secondary);">Referencia / Teléfono</dt>
            <dd class="mono" style="margin:0;text-align:right;">{{ t.referenciaOTelefono }}</dd>

            <dt style="color:var(--text-secondary);">Importe</dt>
            <dd style="margin:0;text-align:right;font-weight:700;color:var(--primary-light);">
              {{ t.monto | currency:'MXN':'symbol':'1.2-2' }}
            </dd>

            <dt style="color:var(--text-secondary);">Cuenta</dt>
            <dd class="mono" style="margin:0;text-align:right;">{{ t.numeroCuenta }}</dd>

            @if (t.upc && t.upc !== 'N/A') {
              <dt style="color:var(--text-secondary);">UPC</dt>
              <dd class="mono" style="margin:0;text-align:right;">{{ t.upc }}</dd>
            }

            @if (t.numeroAutorizacion) {
              <dt style="color:var(--text-secondary);">Autorización</dt>
              <dd class="mono" style="margin:0;text-align:right;">
                {{ t.numeroAutorizacion === '-1' ? '-1 (Sin autorización)' : t.numeroAutorizacion }}
              </dd>
            }

            @if (t.idTransaccionProveedor) {
              <dt style="color:var(--text-secondary);">ID Proveedor</dt>
              <dd class="mono" style="margin:0;text-align:right;">{{ t.idTransaccionProveedor }}</dd>
            }

            @if (t.codigoRespuesta) {
              <dt style="color:var(--text-secondary);">Código de respuesta</dt>
              <dd class="mono" style="margin:0;text-align:right;font-weight:700;">{{ t.codigoRespuesta }}</dd>
            }

            @if (t.saldoDisponible !== undefined && t.saldoDisponible !== null) {
              <dt style="color:var(--text-secondary);">Saldo disponible</dt>
              <dd style="margin:0;text-align:right;font-weight:700;">
                {{ t.saldoDisponible | currency:'MXN':'symbol':'1.2-2' }}
              </dd>
            }

            @if (t.fechaOperacion) {
              <dt style="color:var(--text-secondary);">Fecha</dt>
              <dd style="margin:0;text-align:right;">{{ t.fechaOperacion | date:'yyyy/MM/dd HH:mm:ss' }}</dd>
            }
          </dl>

          @if (t.leyenda) {
            <div style="margin:14px 0 0;padding:12px;border-radius:10px;background:rgba(220,38,38,0.08);border:1px solid rgba(220,38,38,0.25);font-size:0.8rem;">
              <div style="font-weight:700;margin-bottom:4px;">Dudas y aclaraciones</div>
              <div style="color:var(--text-secondary);">{{ t.leyenda }}</div>
            </div>
          }

          <div style="display:flex;gap:10px;margin-top:20px;">
            <button type="button" class="btn btn-outline btn-block" (click)="imprimir()">
              <app-icon name="printer" [size]="18" />
              <span>Imprimir comprobante</span>
            </button>
            <button type="button" class="btn btn-primary btn-block" (click)="closed.emit()">
              Aceptar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class TicketModalComponent {
  readonly ticket = input<TicketResponseDto | null>(null);
  readonly closed = output<void>();
  readonly logoError = signal(false);

  constructor() {
    effect(() => {
      this.ticket();
      this.logoError.set(false);
    });
  }

  logoSrc(t: TicketResponseDto): string | null {
    const raw = t.urlLogo?.trim();
    if (!raw) return null;
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return raw;
    }
    const path = raw.startsWith('/') ? raw : `/${raw}`;
    return `${environment.apiBaseUrl}${path}`;
  }

  imprimir(): void {
    window.print();
  }
}
