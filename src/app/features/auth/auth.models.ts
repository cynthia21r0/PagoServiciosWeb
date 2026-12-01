export interface LoginChallenge {
  email: string;
  preAuthToken: string;
  mensaje: string;
  primerRegistro2FA: boolean;
  sesionActivaEnOtroDispositivo: boolean;
  otpAuthUrl?: string;
  totpSecret?: string;
  telefonoEnmascarado?: string;
  correoEnmascarado?: string;
}

export interface AuthSession {
  email: string;
  token: string;
  tienePin: boolean;
}

export interface RegisterRequestPayload {
  nombre: string;
  segundoNombre?: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string;
  curp: string;
  rfc: string;
  correo: string;
  telefono: string;
  sexo: string;
  estadoCivil: string;
  ocupacion?: string;
  ingresoMensual?: number;
  calle: string;
  numeroExterior: string;
  numeroInterior?: string;
  colonia: string;
  localidad?: string;
  municipio: string;
  ciudad?: string;
  estado: string;
  pais?: string;
  codigoPostal: number;
  password: string;
}

export interface RegisterResponse {
  mensaje: string;
  numeroCuenta: string;
  saldoInicial: number;
  correo: string;
  status: number;
}
