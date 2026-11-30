import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

const TOKEN_KEY = 'gp_web_jwt';
const EMAIL_KEY = 'gp_web_email';
const DEVICE_KEY = 'gp_web_device_id';

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

@Injectable({ providedIn: 'root' })
export class TokenStorageService {
  private memoryToken: string | null = null;
  private memoryEmail: string | null = null;
  private cachedDeviceId: string | null = null;

  readonly sessionExpired$ = new Subject<string>();

  getAccessToken(): string | null {
    if (this.memoryToken) return this.memoryToken;
    try {
      const stored = sessionStorage.getItem(TOKEN_KEY);
      this.memoryToken = stored;
      return stored;
    } catch {
      return null;
    }
  }

  saveSession(token: string, email: string): void {
    this.memoryToken = token;
    this.memoryEmail = email;
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(EMAIL_KEY, email);
    } catch {
      // Fallback to in-memory storage when sessionStorage is unavailable.
    }
  }

  getUserEmail(): string | null {
    if (this.memoryEmail) return this.memoryEmail;
    try {
      const stored = sessionStorage.getItem(EMAIL_KEY);
      this.memoryEmail = stored;
      return stored;
    } catch {
      return null;
    }
  }

  getOrCreateDeviceId(): string {
    if (this.cachedDeviceId) return this.cachedDeviceId;
    try {
      const existing = localStorage.getItem(DEVICE_KEY);
      if (existing && existing.trim().length > 0) {
        this.cachedDeviceId = existing;
        return existing;
      }
      const created = `web-${generateUuidV4()}`;
      localStorage.setItem(DEVICE_KEY, created);
      this.cachedDeviceId = created;
      return created;
    } catch {
      this.cachedDeviceId = `web-${generateUuidV4()}`;
      return this.cachedDeviceId;
    }
  }

  clearSession(): void {
    this.memoryToken = null;
    this.memoryEmail = null;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(EMAIL_KEY);
    } catch {
      // Ignore storage cleanup errors.
    }
  }

  notifySessionExpired(reason: string): void {
    this.clearSession();
    this.sessionExpired$.next(reason);
  }
}
