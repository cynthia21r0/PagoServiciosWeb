import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/models/api-error.model';
import { AlertService } from '../../core/services/alert.service';
import { BackendValidators } from '../../core/validators/backend.validators';
import { AppIconComponent } from '../../shared/icon/icon.component';
import { TicketModalComponent } from '../../shared/ticket-modal/ticket-modal.component';
import { AccountService, BankAccount } from '../accounts/account.service';
import {
  CatalogProduct,
  getFixedPrice,
  isOpenAmountProduct,
  isReferenceProduct,
  resolveLogoUrl,
} from '../catalog/catalog.service';
import { HistoryService, isRejectedStatus } from '../history/history.service';
import { PurchaseOutcome, PurchaseService, TicketResponseDto } from './purchase.service';

@Component({
  selector: 'app-purchase',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe,
    TicketModalComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-container" style="max-width:640px;">
      <div style="margin-bottom:14px;">
        <a routerLink="/catalogo" style="display:inline-flex;align-items:center;gap:6px;font-weight:600;">
          <app-icon name="arrow-left" [size]="17" />
          <span>Volver al catálogo</span>
        </a>
      </div>

      @if (!product()) {
        <div class="card" style="text-align:center;padding:36px;">
          <h2 style="margin:0 0 8px;">Selecciona un producto primero</h2>
          <p style="color:var(--text-secondary);margin:0 0 16px;">Elige un producto desde el catálogo para iniciar una compra.</p>
          <a routerLink="/catalogo" class="btn btn-primary">Ir al catálogo</a>
        </div>
      } @else {
        @let p = product()!;

        <div class="card" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;">
          <img
            [src]="logoUrl(p)"
            [alt]="p.nombreProducto"
            style="width:54px;height:54px;object-fit:contain;border-radius:12px;background:var(--surface-dark);padding:4px;"
          />
          <div>
            <h1 style="margin:0;font-size:1.15rem;">{{ p.nombreProducto }}</h1>
            <div style="color:var(--primary-light);font-size:0.85rem;">{{ p.servicio }}</div>
            @if (p.legend) {
              <div style="color:var(--text-secondary);font-size:0.8rem;">{{ p.legend }}</div>
            }
          </div>
        </div>

        @if (purchaseService.outcome(); as out) {
          <div
            class="alert"
            [class.alert-success]="out.kind === 'success'"
            [class.alert-warning]="out.kind === 'pending' || out.kind === 'timeout'"
            [class.alert-error]="out.kind === 'rejected' || out.kind === 'communicationError'"
            style="padding:18px;"
          >
            <div style="font-weight:800;font-size:1rem;margin-bottom:6px;">
              @switch (out.kind) {
                @case ('success') { Compra exitosa }
                @case ('pending') { Compra pendiente de conciliación }
                @case ('rejected') { Compra rechazada }
                @case ('communicationError') { Error de comunicación (sin cargo) }
                @case ('timeout') { Tiempo de espera agotado }
              }
            </div>
            <p style="margin:0 0 10px;overflow-wrap:anywhere;word-break:break-word;">{{ out.message }}</p>

            @if (out.providerCode) {
              <p style="margin:0 0 10px;font-size:0.82rem;">Código de proveedor: {{ out.providerCode }}</p>
            }

            @if (out.response; as r) {
              <div style="font-size:0.85rem;margin-bottom:12px;">
                <div>Folio: <strong>#{{ r.folioTransaccion }}</strong></div>
                <div>UPC: <span class="mono">{{ r.upc }}</span></div>
                @if (r.numAutorizacion) {
                  <div>Autorización: <span class="mono">{{ r.numAutorizacion }}</span></div>
                }
                @if (r.nuevoSaldo !== undefined) {
                  <div>Nuevo saldo: <strong>{{ r.nuevoSaldo | currency:'MXN':'symbol':'1.2-2' }}</strong></div>
                }
              </div>
            }

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              @if (out.kind === 'timeout' || out.kind === 'pending') {
                <button
                  type="button"
                  class="btn btn-warning"
                  [disabled]="purchaseService.submitting()"
                  (click)="verificarEstado()"
                >
                  @if (purchaseService.submitting()) {
                    <span class="spinner"></span> Verificando...
                  } @else {
                    <app-icon name="refresh" [size]="17" />
                    <span>Verificar estado real (misma clave)</span>
                  }
                </button>
              }
              @if (out.kind === 'success' && out.response) {
                <button type="button" class="btn btn-primary" (click)="verComprobante(out.response.folioTransaccion)">
                  <app-icon name="receipt" [size]="17" />
                  <span>Ver comprobante oficial</span>
                </button>
                <button type="button" class="btn btn-outline" (click)="nuevaCompra()">
                  <app-icon name="cart" [size]="17" />
                  <span>Realizar otra compra</span>
                </button>
              }
              @if (out.kind === 'rejected' && lastRejectedTicket(); as rejTicket) {
                <button type="button" class="btn btn-outline" (click)="activeTicket.set(rejTicket)">
                  <app-icon name="receipt" [size]="17" />
                  <span>Ver ticket de rechazo</span>
                </button>
              }
            </div>
          </div>
        }

        @if (purchaseService.outcome()?.kind !== 'success') {
          <div class="card">
            @if (accountService.selectedAccount(); as acc) {
              <div style="display:flex;justify-content:space-between;background:var(--surface-dark);padding:12px 14px;border-radius:10px;margin-bottom:16px;font-size:0.88rem;flex-wrap:wrap;gap:8px;">
                <span>
                  Cuenta cargo: <strong class="mono">{{ acc.numeroCuenta }}</strong>
                  <span class="badge" style="margin-left:6px;" [class.badge-success]="acc.estatus === 'ACTIVA'" [class.badge-danger]="acc.estatus !== 'ACTIVA'">
                    {{ acc.estatus }}
                  </span>
                </span>
                <strong style="color:var(--primary-light);">{{ acc.saldo | currency:'MXN':'symbol':'1.2-2' }}</strong>
              </div>
            }

            @if (balanceError(); as bErr) {
              <div class="alert alert-error">{{ bErr }}</div>
            }

            <form [formGroup]="form" (ngSubmit)="abrirConfirmacion()" novalidate>
              <div class="form-group">
                <label for="pur-ref">
                  {{ isReference(p) || isOpenAmount(p) ? 'Número de referencia o cuenta de servicio *' : 'Teléfono móvil (10 dígitos) *' }}
                </label>
                <input
                  id="pur-ref"
                  type="text"
                  [attr.inputmode]="isReference(p) || isOpenAmount(p) ? 'text' : 'numeric'"
                  [attr.maxlength]="isReference(p) || isOpenAmount(p) ? 30 : 10"
                  class="form-control mono"
                  formControlName="telefonoOreferencia"
                  [placeholder]="isReference(p) || isOpenAmount(p) ? 'Ej. 1234567890AB' : '5512345678'"
                  (input)="onReferenceInput(p, $event)"
                  [class.is-invalid]="showErr('telefonoOreferencia')"
                  [class.is-valid]="showValid('telefonoOreferencia')"
                />
                <span class="field-hint">
                  @if (isReference(p) || isOpenAmount(p)) {
                    {{ form.controls.telefonoOreferencia.value.length }}/30 caracteres alfanuméricos (mínimo 4).
                  } @else {
                    {{ form.controls.telefonoOreferencia.value.length }}/10 dígitos numéricos.
                  }
                </span>
                @if (showErr('telefonoOreferencia')) {
                  <span class="field-error">{{ errOf('telefonoOreferencia') }}</span>
                }
              </div>

              <div class="form-group">
                <label for="pur-monto">{{ isOpenAmount(p) ? 'Monto a pagar (MXN) *' : 'Precio fijo del producto (MXN)' }}</label>
                <input
                  id="pur-monto"
                  type="text"
                  inputmode="decimal"
                  maxlength="10"
                  class="form-control mono"
                  formControlName="monto"
                  [readonly]="!isOpenAmount(p)"
                  placeholder="Ej. 150.00"
                  (input)="onAmountInput($event)"
                  [class.is-invalid]="showErr('monto')"
                  [class.is-valid]="isOpenAmount(p) && showValid('monto')"
                />
                @if (isOpenAmount(p)) {
                  <span class="field-hint">Rango permitido: $1.00 a $10,000.00 MXN (máximo 2 decimales).</span>
                }
                @if (showErr('monto')) {
                  <span class="field-error">{{ errOf('monto') }}</span>
                }
              </div>

              <div class="form-group">
                <label for="pur-secret">NIP transaccional (4 dígitos) *</label>
                <div class="input-row">
                  <input
                    id="pur-secret"
                    [type]="showSecret() ? 'text' : 'password'"
                    inputmode="numeric"
                    class="form-control mono"
                    formControlName="passwordOPin"
                    maxlength="4"
                    placeholder="••••"
                    (input)="onPinInput($event)"
                    [class.is-invalid]="showErr('passwordOPin')"
                    [class.is-valid]="showValid('passwordOPin')"
                  />
                  <button
                    type="button"
                    class="btn btn-outline"
                    style="padding:10px 12px;"
                    [attr.aria-label]="showSecret() ? 'Ocultar NIP' : 'Mostrar NIP'"
                    [title]="showSecret() ? 'Ocultar NIP' : 'Mostrar NIP'"
                    (click)="showSecret.set(!showSecret())"
                  >
                    <app-icon [name]="showSecret() ? 'eye-off' : 'eye'" [size]="19" />
                  </button>
                </div>
                <span class="field-hint">
                  {{ form.controls.passwordOPin.value.length }}/4 dígitos numéricos.
                </span>
                @if (showErr('passwordOPin')) {
                  <span class="field-error">{{ errOf('passwordOPin') }}</span>
                }
              </div>

              <p class="mono" style="font-size:0.8rem;color:var(--text-secondary);margin:0 0 16px;">
                Clave de idempotencia: {{ purchaseService.idempotencyKey() }}
              </p>

              <button
                type="submit"
                class="btn btn-primary btn-block"
                [disabled]="purchaseService.submitting() || isAwaitingVerification()"
              >
                @if (purchaseService.submitting()) {
                  <span class="spinner"></span> Procesando pago con GestoPago...
                } @else if (isAwaitingVerification()) {
                  Usa "Verificar estado real" arriba para evitar duplicados
                } @else {
                  <app-icon name="credit-card" [size]="19" />
                  <span>Pagar ahora</span>
                }
              </button>
            </form>
          </div>
        }
      }
    </div>

    @if (showConfirmModal()) {
      <div class="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-panel">
          <h2 style="margin:0 0 12px;font-size:1.15rem;">Confirmar intención de compra</h2>
          <p style="margin:0 0 8px;">Producto: <strong>{{ product()?.nombreProducto }}</strong></p>
          <p style="margin:0 0 8px;">Destino: <strong class="mono">{{ form.controls.telefonoOreferencia.value }}</strong></p>
          <p style="margin:0 0 8px;">
            Importe:
            <strong style="color:var(--primary-light);">
              {{ montoEfectivo() | currency:'MXN':'symbol':'1.2-2' }}
            </strong>
          </p>
          <p style="margin:0 0 20px;font-size:0.84rem;color:var(--text-secondary);">
            Cuenta cargo: {{ accountService.selectedAccount()?.numeroCuenta }}
          </p>
          <div style="display:flex;gap:12px;">
            <button type="button" class="btn btn-outline btn-block" (click)="showConfirmModal.set(false)">
              Cancelar
            </button>
            <button
              type="button"
              class="btn btn-primary btn-block"
              [disabled]="purchaseService.submitting()"
              (click)="ejecutarCompra()"
            >
              Confirmar pago
            </button>
          </div>
        </div>
      </div>
    }

    <app-ticket-modal [ticket]="activeTicket()" (closed)="activeTicket.set(null)" />
  `,
})
export class PurchaseComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  readonly purchaseService = inject(PurchaseService);
  readonly accountService = inject(AccountService);
  private readonly historyService = inject(HistoryService);

  readonly product = signal<CatalogProduct | null>(null);
  readonly showConfirmModal = signal(false);
  readonly showSecret = signal(false);
  readonly balanceError = signal<string | null>(null);
  readonly activeTicket = signal<TicketResponseDto | null>(null);
  readonly lastRejectedTicket = signal<TicketResponseDto | null>(null);

  readonly form = this.fb.nonNullable.group({
    telefonoOreferencia: ['', [Validators.required]],
    monto: [''],
    passwordOPin: ['', [BackendValidators.purchaseAuthSecret()]],
  });

  ngOnInit(): void {
    const navState = history.state as { product?: CatalogProduct } | undefined;
    const prod = navState?.product ?? null;
    this.product.set(prod);
    this.purchaseService.startNewIntent();
    void this.accountService.loadAccounts();

    if (prod) {
      const open = isOpenAmountProduct(prod);
      const ref = isReferenceProduct(prod);
      this.form.controls.telefonoOreferencia.setValidators([
        BackendValidators.targetReferenceOrPhone(ref, open),
      ]);
      if (open) {
        this.form.controls.monto.setValidators([
          BackendValidators.openAmount(() => this.accountService.selectedAccount()?.saldo ?? null),
        ]);
      } else {
        const fixed = getFixedPrice(prod);
        this.form.controls.monto.setValue(fixed ? fixed.toFixed(2) : '');
        this.form.controls.monto.clearValidators();
      }
      this.form.controls.telefonoOreferencia.updateValueAndValidity();
      this.form.controls.monto.updateValueAndValidity();
    }
  }

  onReferenceInput(prod: CatalogProduct, event: Event): void {
    const input = event.target as HTMLInputElement;
    const isRefOrOpen = isReferenceProduct(prod) || isOpenAmountProduct(prod);
    const clean = isRefOrOpen
      ? input.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 30)
      : input.value.replace(/\D/g, '').slice(0, 10);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls.telefonoOreferencia.setValue(clean);
  }

  onAmountInput(event: Event): void {
    const p = this.product();
    if (!p || !isOpenAmountProduct(p)) return;
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/[^0-9.]/g, '');
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls.monto.setValue(clean);
  }

  onPinInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, 4);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.form.controls.passwordOPin.setValue(clean);
  }

  isAwaitingVerification(): boolean {
    const kind = this.purchaseService.outcome()?.kind;
    return kind === 'timeout' || kind === 'pending';
  }

  montoEfectivo(): number {
    const p = this.product();
    if (!p) return 0;
    if (isOpenAmountProduct(p)) return Number(this.form.controls.monto.value || 0);
    return getFixedPrice(p) ?? 0;
  }

  showErr(name: 'telefonoOreferencia' | 'monto' | 'passwordOPin'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  showValid(name: 'telefonoOreferencia' | 'monto' | 'passwordOPin'): boolean {
    const c = this.form.controls[name];
    return c.valid && (c.dirty || c.touched);
  }

  errOf(name: 'telefonoOreferencia' | 'monto' | 'passwordOPin'): string | null {
    return BackendValidators.firstErrorMessage(this.form.controls[name]);
  }

  async abrirConfirmacion(): Promise<void> {
    this.balanceError.set(null);
    this.form.controls.monto.updateValueAndValidity();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.purchaseService.submitting()) {
      if (this.form.invalid) {
        await this.alert.warning(
          'Datos incompletos',
          'Revisa los campos marcados antes de continuar con el pago.'
        );
      }
      return;
    }

    const acc = this.accountService.selectedAccount();
    if (!acc) {
      const msg = 'No se encontró una cuenta activa para procesar la compra.';
      this.balanceError.set(msg);
      await this.alert.error('Cuenta no disponible', msg);
      return;
    }
    if (acc.estatus !== 'ACTIVA') {
      const msg = `Tu cuenta se encuentra en estatus ${acc.estatus} y no puede realizar pagos.`;
      this.balanceError.set(msg);
      await this.alert.warning('Cuenta inactiva', msg);
      return;
    }
    const monto = this.montoEfectivo();
    if (monto <= 0) {
      const msg = 'El importe de la operación debe ser mayor a $0.00.';
      this.balanceError.set(msg);
      await this.alert.warning('Importe inválido', msg);
      return;
    }
    if (monto > acc.saldo) {
      const msg = `Saldo insuficiente. Disponible: $${acc.saldo.toFixed(2)} MXN.`;
      this.balanceError.set(msg);
      await this.alert.warning('Saldo insuficiente', msg);
      return;
    }

    const p = this.product();
    if (!p) return;

    const escapeHtml = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const destino = escapeHtml(this.form.controls.telefonoOreferencia.value.trim());
    const prodName = escapeHtml(p.nombreProducto);
    const cuenta = escapeHtml(acc.numeroCuenta);

    const confirmed = await this.alert.confirm({
      icon: 'question',
      title: 'Confirmar compra',
      html: `
        <div style="text-align:left;display:grid;gap:6px;">
          <div><strong>Producto:</strong> ${prodName}</div>
          <div><strong>Destino:</strong> <span class="mono">${destino}</span></div>
          <div><strong>Importe:</strong> <strong style="color:#5b21b6;">$${monto.toFixed(2)} MXN</strong></div>
          <div><strong>Cuenta cargo:</strong> <span class="mono">${cuenta}</span></div>
        </div>
      `,
      confirmText: 'Confirmar pago',
      cancelText: 'Cancelar',
    });

    if (confirmed) {
      await this.ejecutarCompra();
    }
  }

  async ejecutarCompra(): Promise<void> {
    const p = this.product();
    const acc = this.accountService.selectedAccount();
    if (!p || !acc || this.purchaseService.submitting()) return;

    this.showConfirmModal.set(false);
    const open = isOpenAmountProduct(p);
    const result = await this.purchaseService.submitPurchase({
      numeroCuenta: acc.numeroCuenta,
      idProducto: p.idProducto,
      idServicio: p.idServicio,
      telefonoOreferencia: this.form.controls.telefonoOreferencia.value.trim(),
      monto: open ? Number(this.form.controls.monto.value) : undefined,
      passwordOPin: this.form.controls.passwordOPin.value.trim(),
    });

    if (result?.kind === 'success') {
      void this.accountService.loadAccounts(true);
      void this.historyService.loadInitial(acc.numeroCuenta);
      const auth = result.response?.numAutorizacion
        ? ` Autorización: ${result.response.numAutorizacion}.`
        : '';
      await this.alert.success('¡Compra exitosa!', `${result.message}${auth}`);
    } else if (result?.kind === 'rejected') {
      const refValue = this.form.controls.telefonoOreferencia.value.trim();
      this.historyService.recordRejectedAttempt({
        numeroCuenta: acc.numeroCuenta,
        producto: p.nombreProducto,
        upc: refValue || p.idProducto,
        monto: this.montoEfectivo(),
        motivo: result.message,
        codigoProveedor: result.providerCode,
        urlLogo: p.urlLogo || resolveLogoUrl(p),
        servicio: p.servicio,
        leyenda: p.legend,
        referencia: refValue,
      });
      void this.accountService.loadAccounts(true);
      await this.mostrarTicketRechazado(p, acc, result);
    } else if (result?.kind === 'pending') {
      void this.historyService.loadInitial(acc.numeroCuenta);
      await this.alert.warning('Compra pendiente de conciliación', result.message);
    } else if (result?.kind === 'timeout') {
      await this.alert.warning('Tiempo de espera agotado', result.message);
    } else if (result?.kind === 'communicationError') {
      await this.alert.error('Error de comunicación', result.message);
    }
  }

  async verificarEstado(): Promise<void> {
    const result = await this.purchaseService.verifyRealStatus();
    const acc = this.accountService.selectedAccount();
    const p = this.product();
    if (!acc || !result) return;

    if (result.kind === 'success') {
      void this.accountService.loadAccounts(true);
      void this.historyService.loadInitial(acc.numeroCuenta);
      await this.alert.success('¡Compra confirmada!', result.message);
    } else if (result.kind === 'rejected') {
      const refValue = this.form.controls.telefonoOreferencia.value.trim();
      if (p) {
        this.historyService.recordRejectedAttempt({
          numeroCuenta: acc.numeroCuenta,
          producto: p.nombreProducto,
          upc: refValue || p.idProducto,
          monto: this.montoEfectivo(),
          motivo: result.message,
          codigoProveedor: result.providerCode,
          urlLogo: p.urlLogo || resolveLogoUrl(p),
          servicio: p.servicio,
          leyenda: p.legend,
          referencia: refValue,
        });
      }
      void this.accountService.loadAccounts(true);
      if (p) {
        await this.mostrarTicketRechazado(p, acc, result);
      } else {
        void this.historyService.loadInitial(acc.numeroCuenta);
        await this.alert.error('Compra rechazada', result.message);
      }
    } else if (result.kind === 'pending') {
      void this.historyService.loadInitial(acc.numeroCuenta);
      await this.alert.warning('Aún pendiente de conciliación', result.message);
    } else if (result.kind === 'timeout') {
      await this.alert.warning('Tiempo de espera agotado', result.message);
    } else if (result.kind === 'communicationError') {
      await this.alert.error('Error de comunicación', result.message);
    }
  }

  async verComprobante(folio: number): Promise<void> {
    try {
      const ticket = await this.purchaseService.getTicket(folio);
      this.activeTicket.set(ticket);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo cargar el comprobante.';
      this.balanceError.set(msg);
      await this.alert.error('Error al cargar comprobante', msg);
    }
  }

  private async mostrarTicketRechazado(
    p: CatalogProduct,
    acc: BankAccount,
    result: PurchaseOutcome
  ): Promise<void> {
    const monto = this.montoEfectivo();
    const refValue = this.form.controls.telefonoOreferencia.value.trim();

    if (result.providerCode) {
      await this.historyService.loadInitial(acc.numeroCuenta);
      const now = Date.now();
      const matched = this.historyService.items().find((item) => {
        if (item.localOnly || item.folioTransaccion <= 0 || !isRejectedStatus(item.estatus)) {
          return false;
        }
        const sameProduct =
          item.producto.trim().toLowerCase() === p.nombreProducto.trim().toLowerCase();
        const sameAmount = Math.abs(item.monto - monto) < 0.01;
        if (!sameProduct || !sameAmount) return false;
        if (!item.fecha) return true;
        const ts = Date.parse(item.fecha);
        return Number.isNaN(ts) || Math.abs(now - ts) <= 2 * 60 * 1000;
      });
      if (matched) {
        try {
          const officialTicket = await this.purchaseService.getTicket(matched.folioTransaccion);
          this.lastRejectedTicket.set(officialTicket);
          this.activeTicket.set(officialTicket);
          return;
        } catch {
          // Si falla la consulta al servidor, se muestra el ticket construido localmente.
        }
      }
    } else {
      void this.historyService.loadInitial(acc.numeroCuenta);
    }

    const fallbackTicket: TicketResponseDto = {
      titulo: 'Ticket de Operación Rechazada',
      folio: 0,
      upc: '',
      servicio: p.servicio || 'GestoPago',
      producto: p.nombreProducto,
      urlLogo: p.urlLogo || resolveLogoUrl(p),
      referenciaOTelefono: refValue || p.idProducto,
      monto,
      saldoDisponible: acc.saldo,
      numeroCuenta: acc.numeroCuenta,
      fechaOperacion: new Date().toISOString(),
      estatus: 'OPERACIÓN RECHAZADA',
      mensaje: result.message,
      codigoRespuesta: result.providerCode,
      leyenda:
        p.legend || 'La operación fue rechazada. No se aplicó ningún cargo a su cuenta.',
      emisor: 'GestoPago',
    };
    this.lastRejectedTicket.set(fallbackTicket);
    this.activeTicket.set(fallbackTicket);
  }

  nuevaCompra(): void {
    this.form.controls.passwordOPin.reset('');
    this.lastRejectedTicket.set(null);
    this.purchaseService.startNewIntent();
    void this.router.navigate(['/catalogo']);
  }

  isOpenAmount = isOpenAmountProduct;
  isReference = isReferenceProduct;
  logoUrl = resolveLogoUrl;
}
