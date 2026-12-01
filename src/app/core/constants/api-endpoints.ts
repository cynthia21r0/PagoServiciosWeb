export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    validate2fa: '/auth/2fa/validar',
    resendOtp: '/auth/2fa/reenviar-otp',
    verifySession: '/auth/verificar-sesion',
    logout: '/auth/logout',
    register: '/auth/registro',
    checkEmail: '/auth/verificar-correo',
    checkCurp: '/auth/verificar-curp',
    checkRfc: '/auth/verificar-rfc',
    requestPinOtp: '/auth/pin/solicitar-otp',
    changePinSecure: '/auth/pin/cambiar-con-seguridad',
  },
  accounts: {
    myAccounts: '/cuentas/mis-cuentas',
  },
  catalog: {
    list: '/gestopago/catalogo',
    logo: (idServicio: string) => `/gestopago/logo/${idServicio}`,
  },
  transactions: {
    pay: '/transacciones/pagar',
    history: '/transacciones/historial',
    ticket: (folio: number) => `/transacciones/${folio}/ticket`,
  },
} as const;
