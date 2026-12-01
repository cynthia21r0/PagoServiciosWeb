import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../../core/constants/api-endpoints';
import { SKIP_AUTH } from '../../core/http/auth.interceptor';
import { ApiError } from '../../core/models/api-error.model';
import { TokenStorageService } from '../../core/security/token-storage.service';
import { AlertService } from '../../core/services/alert.service';
import {
  AuthSession,
  LoginChallenge,
  RegisterRequestPayload,
  RegisterResponse,
  UpdateProfilePayload,
  UserProfile,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorageService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  private readonly baseUrl = environment.apiBaseUrl;

  readonly session = signal<AuthSession | null>(null);
  readonly challenge = signal<LoginChallenge | null>(null);
  readonly sessionAlert = signal<string | null>(null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  constructor() {
    const token = this.storage.getAccessToken();
    const email = this.storage.getUserEmail();
    if (token && email) {
      this.session.set({ email, token, tienePin: true });
    }
    this.storage.sessionExpired$.subscribe((reason) => {
      this.session.set(null);
      this.challenge.set(null);
      this.sessionAlert.set(reason);
      void this.router.navigate(['/login']);
      void this.alert.warning('Sesión finalizada', reason);
    });
  }

  async login(correo: string, password: string): Promise<LoginChallenge> {
    this.sessionAlert.set(null);
    const emailClean = correo.trim().toLowerCase();
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.login}`,
        { correo: emailClean, password },
        { context: new HttpContext().set(SKIP_AUTH, true) }
      )
    );

    const preAuthToken = String(res['preAuthToken'] ?? '');
    if (!preAuthToken) {
      throw new ApiError('server', 'Respuesta inválida del servidor al iniciar sesión.');
    }

    const challenge: LoginChallenge = {
      email: emailClean,
      preAuthToken,
      mensaje: String(res['mensaje'] ?? 'Verificación 2FA requerida.'),
      primerRegistro2FA: res['primerRegistro2FA'] === true,
      sesionActivaEnOtroDispositivo: res['sesionActivaEnOtroDispositivo'] === true,
      otpAuthUrl: res['otpAuthUrl'] ? String(res['otpAuthUrl']) : undefined,
      totpSecret: res['totpSecret'] ? String(res['totpSecret']) : undefined,
      telefonoEnmascarado: res['telefonoEnmascarado'] ? String(res['telefonoEnmascarado']) : undefined,
      correoEnmascarado: res['correoEnmascarado'] ? String(res['correoEnmascarado']) : undefined,
    };
    this.challenge.set(challenge);
    return challenge;
  }

  async validate2fa(otp: string, forceClosePreviousSession = false): Promise<AuthSession> {
    const currentChallenge = this.challenge();
    if (!currentChallenge) {
      throw new ApiError('unauthorized', 'Tu sesión de verificación expiró. Inicia sesión nuevamente.');
    }

    const headers = new HttpHeaders({ 'X-Pre-Auth-Token': currentChallenge.preAuthToken });
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.validate2fa}`,
        {
          correo: currentChallenge.email,
          otp: otp.trim(),
          forzarCierreSesion: forceClosePreviousSession,
        },
        {
          headers,
          context: new HttpContext().set(SKIP_AUTH, true),
        }
      )
    );

    const token = String(res['token'] ?? '');
    if (!token) {
      throw new ApiError('server', 'El servidor no devolvió un token de acceso válido.');
    }

    this.storage.saveSession(token, currentChallenge.email);
    const activeSession: AuthSession = {
      email: currentChallenge.email,
      token,
      tienePin: true,
    };
    this.session.set(activeSession);
    this.challenge.set(null);
    this.sessionAlert.set(null);
    return activeSession;
  }

  async resendEmailOtp(): Promise<string> {
    const currentChallenge = this.challenge();
    if (!currentChallenge) {
      throw new ApiError('unauthorized', 'Sesión de verificación expirada.');
    }
    const headers = new HttpHeaders({ 'X-Pre-Auth-Token': currentChallenge.preAuthToken });
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.resendOtp}`,
        { correo: currentChallenge.email },
        { headers, context: new HttpContext().set(SKIP_AUTH, true) }
      )
    );
    return String(res['mensaje'] ?? 'Código enviado a tu correo.');
  }

  async verifySession(): Promise<boolean> {
    const token = this.storage.getAccessToken();
    if (!token) {
      this.session.set(null);
      return false;
    }
    try {
      const res = await firstValueFrom(
        this.http.get<Record<string, unknown>>(
          `${this.baseUrl}${API_ENDPOINTS.auth.verifySession}`
        )
      );
      const email = String(res['correo'] ?? this.storage.getUserEmail() ?? '');
      this.storage.saveSession(token, email);
      this.session.set({
        email,
        token,
        tienePin: res['tienePin'] === true,
      });
      return true;
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      if (this.storage.getAccessToken()) {
        await firstValueFrom(
          this.http.post<Record<string, unknown>>(
            `${this.baseUrl}${API_ENDPOINTS.auth.logout}`,
            {}
          )
        );
      }
    } catch {
      // Wipe local session even if server call fails.
    } finally {
      this.storage.clearSession();
      this.session.set(null);
      this.challenge.set(null);
      await this.router.navigate(['/login']);
    }
  }

  async register(payload: RegisterRequestPayload): Promise<RegisterResponse> {
    return firstValueFrom(
      this.http.post<RegisterResponse>(
        `${this.baseUrl}${API_ENDPOINTS.auth.register}`,
        payload,
        { context: new HttpContext().set(SKIP_AUTH, true) }
      )
    );
  }

  async checkEmailAvailable(correo: string): Promise<{ disponible: boolean; mensaje: string }> {
    const emailClean = correo.trim().toLowerCase();
    const res = await firstValueFrom(
      this.http.get<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.checkEmail}`,
        {
          params: { correo: emailClean },
          context: new HttpContext().set(SKIP_AUTH, true),
        }
      )
    );
    return {
      disponible: res['disponible'] === true,
      mensaje: String(res['mensaje'] ?? ''),
    };
  }

  async checkCurpAvailable(curp: string): Promise<{ disponible: boolean; mensaje: string }> {
    const curpClean = curp.trim().toUpperCase();
    const res = await firstValueFrom(
      this.http.get<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.checkCurp}`,
        {
          params: { curp: curpClean },
          context: new HttpContext().set(SKIP_AUTH, true),
        }
      )
    );
    return {
      disponible: res['disponible'] === true,
      mensaje: String(res['mensaje'] ?? ''),
    };
  }

  async checkRfcAvailable(rfc: string): Promise<{ disponible: boolean; mensaje: string }> {
    const rfcClean = rfc.trim().toUpperCase();
    const res = await firstValueFrom(
      this.http.get<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.checkRfc}`,
        {
          params: { rfc: rfcClean },
          context: new HttpContext().set(SKIP_AUTH, true),
        }
      )
    );
    return {
      disponible: res['disponible'] === true,
      mensaje: String(res['mensaje'] ?? ''),
    };
  }

  async requestPinOtp(): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.requestPinOtp}`,
        {}
      )
    );
    return String(res['mensaje'] ?? 'Código 2FA enviado a tu correo.');
  }

  async changePinSecure(password: string, otp: string, nuevoPin: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.changePinSecure}`,
        { password, otp: otp.trim(), nuevoPin: nuevoPin.trim() }
      )
    );
    return String(res['mensaje'] ?? 'NIP actualizado exitosamente.');
  }

  async revealPin(password: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.viewPin}`,
        { password: password.trim() }
      )
    );
    const nip = String(res['nip'] ?? '').trim();
    if (!nip) {
      throw new ApiError('server', 'El servidor no devolvió un NIP válido.');
    }
    return nip;
  }

  async requestPasswordReset(
    correo: string
  ): Promise<{ mensaje: string; correoEnmascarado?: string }> {
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.requestPasswordReset}`,
        { correo: correo.trim().toLowerCase() },
        { context: new HttpContext().set(SKIP_AUTH, true) }
      )
    );
    return {
      mensaje: String(res['mensaje'] ?? 'Código de recuperación enviado a tu correo.'),
      correoEnmascarado: res['correoEnmascarado']
        ? String(res['correoEnmascarado'])
        : undefined,
    };
  }

  async resetPassword(correo: string, otp: string, nuevaPassword: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<Record<string, unknown>>(
        `${this.baseUrl}${API_ENDPOINTS.auth.resetPassword}`,
        {
          correo: correo.trim().toLowerCase(),
          otp: otp.trim(),
          nuevaPassword,
        },
        { context: new HttpContext().set(SKIP_AUTH, true) }
      )
    );
    return String(
      res['mensaje'] ?? 'Contraseña restablecida exitosamente. Ya puedes iniciar sesión.'
    );
  }

  async getProfile(): Promise<UserProfile> {
    return firstValueFrom(
      this.http.get<UserProfile>(`${this.baseUrl}${API_ENDPOINTS.auth.profile}`)
    );
  }

  async updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    return firstValueFrom(
      this.http.put<UserProfile>(`${this.baseUrl}${API_ENDPOINTS.auth.profile}`, payload)
    );
  }

  clearChallenge(): void {
    this.challenge.set(null);
  }
}
