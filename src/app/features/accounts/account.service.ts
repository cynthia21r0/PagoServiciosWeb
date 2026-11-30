import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { ApiError } from '../../core/models/api-error.model';
import { TokenStorageService } from '../../core/security/token-storage.service';

export interface BankAccount {
  id: number;
  numeroCuenta: string;
  saldo: number;
  estatus: string;
}

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorageService);
  private readonly baseUrl = environment.apiBaseUrl;

  readonly accounts = signal<BankAccount[]>([]);
  readonly selectedAccount = signal<BankAccount | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private loadedForEmail: string | null = null;

  constructor() {
    this.storage.sessionExpired$.subscribe(() => this.reset());
  }

  async loadAccounts(force = false): Promise<BankAccount[]> {
    const currentEmail = this.storage.getUserEmail();
    const userChanged = currentEmail !== this.loadedForEmail;
    if (userChanged) {
      this.reset();
    }

    if (this.loading()) return this.accounts();
    if (!force && !userChanged && this.accounts().length > 0) return this.accounts();

    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await firstValueFrom(
        this.http.get<BankAccount[]>(`${this.baseUrl}${API_ENDPOINTS.accounts.myAccounts}`)
      );
      this.loadedForEmail = currentEmail;
      this.accounts.set(list ?? []);
      const current = this.selectedAccount();
      const matched = current
        ? list.find((a) => a.numeroCuenta === current.numeroCuenta)
        : undefined;
      const active = list.find((a) => a.estatus?.toUpperCase() === 'ACTIVA');
      this.selectedAccount.set(matched ?? active ?? list[0] ?? null);
      return list ?? [];
    } catch (err) {
      this.error.set(err instanceof ApiError ? err.message : 'No se pudieron consultar tus cuentas.');
      return [];
    } finally {
      this.loading.set(false);
    }
  }

  reset(): void {
    this.accounts.set([]);
    this.selectedAccount.set(null);
    this.error.set(null);
    this.loadedForEmail = null;
  }
}
