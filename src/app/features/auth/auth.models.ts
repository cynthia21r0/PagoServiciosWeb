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
  nipInicial?: string;
  correo: string;
  status: number;
}

export interface UserProfile {
  correo: string;
  nombre: string;
  segundoNombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string;
  curp: string;
  rfc: string;
  sexo: string;
  estadoCivil: string;
  ocupacion: string;
  ingresoMensual: number;
  telefono: string;
  calle: string;
  numeroExterior: string;
  numeroInterior: string;
  colonia: string;
  localidad: string;
  municipio: string;
  ciudad: string;
  estado: string;
  codigoPostal: string;
  pais: string;
  mensaje?: string;
}

export interface UpdateProfilePayload {
  nombre: string;
  segundoNombre?: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  telefono: string;
  estadoCivil: string;
  ocupacion: string;
  ingresoMensual: number;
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
}
