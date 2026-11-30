import { Injectable } from '@angular/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';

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
  async success(title: string, text?: string): Promise<void> {
    await Swal.fire({
      icon: 'success',
      title,
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: '#5b21b6',
      background: '#ffffff',
      color: '#18181b',
      customClass: CUSTOM_CLASSES,
    });
  }

  async error(title: string, text?: string): Promise<void> {
    await Swal.fire({
      icon: 'error',
      title,
      text,
      confirmButtonText: 'Entendido',
      confirmButtonColor: '#5b21b6',
      background: '#ffffff',
      color: '#18181b',
      customClass: CUSTOM_CLASSES,
    });
  }

  async warning(title: string, text?: string): Promise<void> {
    await Swal.fire({
      icon: 'warning',
      title,
      text,
      confirmButtonText: 'Entendido',
      confirmButtonColor: '#5b21b6',
      background: '#ffffff',
      color: '#18181b',
      customClass: CUSTOM_CLASSES,
    });
  }

  async info(title: string, text?: string): Promise<void> {
    await Swal.fire({
      icon: 'info',
      title,
      text,
      confirmButtonText: 'Aceptar',
      confirmButtonColor: '#5b21b6',
      background: '#ffffff',
      color: '#18181b',
      customClass: CUSTOM_CLASSES,
    });
  }

  async confirm(options: ConfirmAlertOptions): Promise<boolean> {
    const res = await Swal.fire({
      icon: options.icon ?? 'question',
      title: options.title,
      text: options.text,
      html: options.html,
      showCancelButton: true,
      confirmButtonText: options.confirmText ?? 'Confirmar',
      cancelButtonText: options.cancelText ?? 'Cancelar',
      confirmButtonColor: options.danger ? '#be123c' : '#5b21b6',
      cancelButtonColor: '#71717a',
      background: '#ffffff',
      color: '#18181b',
      reverseButtons: true,
      focusCancel: options.danger ?? false,
      customClass: CUSTOM_CLASSES,
    });
    return res.isConfirmed;
  }

  async toast(icon: SweetAlertIcon, title: string): Promise<void> {
    await Swal.fire({
      toast: true,
      position: 'top-end',
      icon,
      title,
      showConfirmButton: false,
      timer: 3200,
      timerProgressBar: true,
      background: '#ffffff',
      color: '#18181b',
      customClass: {
        popup: 'gp-swal-popup',
      },
    });
  }
}
