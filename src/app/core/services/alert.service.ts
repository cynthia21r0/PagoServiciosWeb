import { Injectable, inject } from '@angular/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';
import { ThemeService } from './theme.service';

export interface ConfirmAlertOptions {
  title: string;
  text?: string;
  html?: string;
  confirmText?: string;
  cancelText?: string;
  icon?: SweetAlertIcon;
  danger?: boolean;
}

const CUSTOM_CLASSES = {
  popup: 'gp-swal-popup',
  title: 'gp-swal-title',
  htmlContainer: 'gp-swal-html',
  confirmButton: 'gp-swal-confirm',
  cancelButton: 'gp-swal-cancel',
};

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly theme = inject(ThemeService);

  private themeColors(): { background: string; color: string; primary: string } {
    if (this.theme.isDark()) {
      return {
        background: '#1c1829',
        color: '#f4f3f8',
        primary: '#7c3aed',
      };
    }
    return {
      background: '#ffffff',
      color: '#18181b',
      primary: '#5b21b6',
    };
  }

  async success(title: string, text?: string): Promise<void> {
    const c = this.themeColors();
    await Swal.fire({
      icon: 'success',
      title,
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: c.primary,
      background: c.background,
      color: c.color,
      customClass: CUSTOM_CLASSES,
    });
  }

  async error(title: string, text?: string): Promise<void> {
    const c = this.themeColors();
    await Swal.fire({
      icon: 'error',
      title,
      text,
      confirmButtonText: 'Entendido',
      confirmButtonColor: c.primary,
      background: c.background,
      color: c.color,
      customClass: CUSTOM_CLASSES,
    });
  }

  async warning(title: string, text?: string): Promise<void> {
    const c = this.themeColors();
    await Swal.fire({
      icon: 'warning',
      title,
      text,
      confirmButtonText: 'Entendido',
      confirmButtonColor: c.primary,
      background: c.background,
      color: c.color,
      customClass: CUSTOM_CLASSES,
    });
  }

  async info(title: string, text?: string): Promise<void> {
    const c = this.themeColors();
    await Swal.fire({
      icon: 'info',
      title,
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: c.primary,
      background: c.background,
      color: c.color,
      customClass: CUSTOM_CLASSES,
    });
  }

  async confirm(options: ConfirmAlertOptions): Promise<boolean> {
    const c = this.themeColors();
    const res = await Swal.fire({
      icon: options.icon ?? 'question',
      title: options.title,
      text: options.text,
      html: options.html,
      showCancelButton: true,
      confirmButtonText: options.confirmText ?? 'Confirmar',
      cancelButtonText: options.cancelText ?? 'Cancelar',
      confirmButtonColor: options.danger ? '#be123c' : c.primary,
      cancelButtonColor: this.theme.isDark() ? '#52525b' : '#71717a',
      background: c.background,
      color: c.color,
      reverseButtons: true,
      focusCancel: options.danger ?? false,
      customClass: CUSTOM_CLASSES,
    });
    return res.isConfirmed;
  }

  async toast(icon: SweetAlertIcon, title: string): Promise<void> {
    const c = this.themeColors();
    await Swal.fire({
      toast: true,
      position: 'top-end',
      icon,
      title,
      showConfirmButton: false,
      timer: 3200,
      timerProgressBar: true,
      background: c.background,
      color: c.color,
      customClass: {
        popup: 'gp-swal-popup',
      },
    });
  }
}
