import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  HttpHeaders,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EXTERNAL_API } from '../http/auth.interceptor';
import { toTitleCase } from '../validators/backend.validators';

export interface PostalCodeInfo {
  codigoPostal: string;
  pais: string;
  estado: string;
  estadoNombre: string;
  municipio: string;
  ciudad: string;
  localidad: string;
  colonias: string[];
  fuente: 'Postalia';
}

export type PostalCodeLookupResult =
  | { status: 'found'; data: PostalCodeInfo }
  | { status: 'not_found'; message: string }
  | { status: 'error'; message: string };

type PostaliaColonyItem = string | { nombre?: string; name?: string; asentamiento?: string };

interface PostaliaPayload {
  codigo_postal?: string;
  cp?: string;
  estado?: string;
  municipio?: string;
  ciudad?: string;
  localidad?: string;
  zona?: string;
  pais?: string;
  colonias?: PostaliaColonyItem[];
  asentamientos?: PostaliaColonyItem[];
}

interface PostaliaResponse extends PostaliaPayload {
  data?: PostaliaPayload;
  error?: boolean | string;
  message?: string;
}

const STATE_ALIASES: Record<string, string> = {
  AGUASCALIENTES: 'AGUASCALIENTES',
  BAJA_CALIFORNIA: 'BAJA_CALIFORNIA',
  BAJA_CALIFORNIA_SUR: 'BAJA_CALIFORNIA_SUR',
  CAMPECHE: 'CAMPECHE',
  CHIAPAS: 'CHIAPAS',
  CHIHUAHUA: 'CHIHUAHUA',
  CIUDAD_DE_MEXICO: 'CIUDAD_DE_MEXICO',
  DISTRITO_FEDERAL: 'CIUDAD_DE_MEXICO',
  CDMX: 'CIUDAD_DE_MEXICO',
  COAHUILA: 'COAHUILA',
  COAHUILA_DE_ZARAGOZA: 'COAHUILA',
  COLIMA: 'COLIMA',
  DURANGO: 'DURANGO',
  ESTADO_DE_MEXICO: 'ESTADO_DE_MEXICO',
  MEXICO: 'ESTADO_DE_MEXICO',
  GUANAJUATO: 'GUANAJUATO',
  GUERRERO: 'GUERRERO',
  HIDALGO: 'HIDALGO',
  JALISCO: 'JALISCO',
  MICHOACAN: 'MICHOACAN',
  MICHOACAN_DE_OCAMPO: 'MICHOACAN',
  MORELOS: 'MORELOS',
  NAYARIT: 'NAYARIT',
  NUEVO_LEON: 'NUEVO_LEON',
  OAXACA: 'OAXACA',
  PUEBLA: 'PUEBLA',
  QUERETARO: 'QUERETARO',
  QUERETARO_DE_ARTEAGA: 'QUERETARO',
  QUINTANA_ROO: 'QUINTANA_ROO',
  SAN_LUIS_POTOSI: 'SAN_LUIS_POTOSI',
  SINALOA: 'SINALOA',
  SONORA: 'SONORA',
  TABASCO: 'TABASCO',
  TAMAULIPAS: 'TAMAULIPAS',
  TLAXCALA: 'TLAXCALA',
  VERACRUZ: 'VERACRUZ',
  VERACRUZ_DE_IGNACIO_DE_LA_LLAVE: 'VERACRUZ',
  YUCATAN: 'YUCATAN',
  ZACATECAS: 'ZACATECAS',
};

const STATE_ABBREVIATIONS: Record<string, string> = {
  AGS: 'AGUASCALIENTES',
  BC: 'BAJA_CALIFORNIA',
  BCN: 'BAJA_CALIFORNIA',
  BCS: 'BAJA_CALIFORNIA_SUR',
  CAMP: 'CAMPECHE',
  CAM: 'CAMPECHE',
  CHIS: 'CHIAPAS',
  CHP: 'CHIAPAS',
  CHIH: 'CHIHUAHUA',
  CHH: 'CHIHUAHUA',
  CDMX: 'CIUDAD_DE_MEXICO',
  DF: 'CIUDAD_DE_MEXICO',
  COAH: 'COAHUILA',
  COA: 'COAHUILA',
  COL: 'COLIMA',
  DGO: 'DURANGO',
  DUR: 'DURANGO',
  MEX: 'ESTADO_DE_MEXICO',
  EDOMEX: 'ESTADO_DE_MEXICO',
  GTO: 'GUANAJUATO',
  GUA: 'GUANAJUATO',
  GRO: 'GUERRERO',
  HGO: 'HIDALGO',
  HID: 'HIDALGO',
  JAL: 'JALISCO',
  MICH: 'MICHOACAN',
  MIC: 'MICHOACAN',
  MOR: 'MORELOS',
  NAY: 'NAYARIT',
  NL: 'NUEVO_LEON',
  NLE: 'NUEVO_LEON',
  OAX: 'OAXACA',
  PUE: 'PUEBLA',
  QRO: 'QUERETARO',
  QUE: 'QUERETARO',
  QROO: 'QUINTANA_ROO',
  ROO: 'QUINTANA_ROO',
  SLP: 'SAN_LUIS_POTOSI',
  SIN: 'SINALOA',
  SON: 'SONORA',
  TAB: 'TABASCO',
  TAMPS: 'TAMAULIPAS',
  TAM: 'TAMAULIPAS',
  TLAX: 'TLAXCALA',
  TLA: 'TLAXCALA',
  VER: 'VERACRUZ',
  YUC: 'YUCATAN',
  ZAC: 'ZACATECAS',
};

function extractColonyName(item: PostaliaColonyItem): string {
  if (typeof item === 'string') {
    return toTitleCase(item);
  }
  const raw = item?.nombre ?? item?.name ?? item?.asentamiento ?? '';
  return toTitleCase(String(raw));
}

export function normalizeStateToBackendEnum(rawState: string): string {
  const cleaned = rawState
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (STATE_ALIASES[cleaned]) {
    return STATE_ALIASES[cleaned];
  }

  const compact = cleaned.replace(/_/g, '');
  if (STATE_ABBREVIATIONS[compact]) {
    return STATE_ABBREVIATIONS[compact];
  }

  for (const [alias, enumVal] of Object.entries(STATE_ALIASES)) {
    if (cleaned.startsWith(alias) || alias.startsWith(cleaned)) {
      return enumVal;
    }
  }
  return 'CIUDAD_DE_MEXICO';
}

@Injectable({ providedIn: 'root' })
export class PostalCodeService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, PostalCodeInfo>();

  async lookup(rawCp: string): Promise<PostalCodeLookupResult> {
    const cp = rawCp.trim();
    if (!/^\d{5}$/.test(cp) || Number(cp) < 1000) {
      return {
        status: 'not_found',
        message: 'El código postal debe tener 5 dígitos válidos (01000 a 99999).',
      };
    }

    const cached = this.cache.get(cp);
    if (cached) {
      return { status: 'found', data: cached };
    }

    return this.queryPostalia(cp);
  }

  private async queryPostalia(cp: string): Promise<PostalCodeLookupResult> {
    const apiKey = environment.postaliaApiKey.trim();
    if (!apiKey) {
      return {
        status: 'error',
        message:
          'Configura tu postaliaApiKey en environment.ts para autocompletar el domicilio (puedes capturar los datos manualmente).',
      };
    }

    try {
      const headers = new HttpHeaders({
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      });

      const baseUrl = environment.postaliaApiUrl.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.get<PostaliaResponse>(`${baseUrl}/${cp}`, {
          headers,
          context: new HttpContext().set(EXTERNAL_API, true),
        })
      );

      const payload: PostaliaPayload = res?.data ?? res ?? {};
      const rawState = (payload.estado ?? '').trim();
      const municipio = toTitleCase(payload.municipio ?? '');
      const rawColonias = Array.isArray(payload.colonias)
        ? payload.colonias
        : Array.isArray(payload.asentamientos)
          ? payload.asentamientos
          : [];

      const colonias = Array.from(
        new Set(rawColonias.map(extractColonyName).filter((name) => name.length > 0))
      ).sort((a, b) => a.localeCompare(b, 'es'));

      if (!rawState && !municipio && colonias.length === 0) {
        return {
          status: 'not_found',
          message: `El código postal ${cp} no fue encontrado en Postalia.`,
        };
      }

      const estadoNombre = rawState ? toTitleCase(rawState) : 'Ciudad De México';
      const ciudad = toTitleCase(payload.ciudad ?? '') || municipio || estadoNombre;
      const localidad = toTitleCase(payload.localidad ?? '') || colonias[0] || municipio;
      const pais = toTitleCase(payload.pais ?? '') || 'México';

      const info: PostalCodeInfo = {
        codigoPostal: (payload.codigo_postal ?? payload.cp ?? cp).trim() || cp,
        pais,
        estado: normalizeStateToBackendEnum(rawState),
        estadoNombre,
        municipio,
        ciudad,
        localidad,
        colonias,
        fuente: 'Postalia',
      };

      this.cache.set(cp, info);
      return { status: 'found', data: info };
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const apiMessage =
          typeof err.error?.message === 'string' ? err.error.message.trim() : '';

        if (err.status === 404) {
          return {
            status: 'not_found',
            message: apiMessage || `El código postal ${cp} no existe en México.`,
          };
        }
        if (err.status === 401 || err.status === 403) {
          return {
            status: 'error',
            message:
              'Postalia rechazó tu API Key (revisa postaliaApiKey en environment.ts). Puedes capturar los datos manualmente.',
          };
        }
        if (err.status === 429) {
          return {
            status: 'error',
            message:
              'Se alcanzó el límite diario de consultas de Postalia. Puedes capturar los datos manualmente.',
          };
        }
      }

      return {
        status: 'error',
        message:
          'No fue posible consultar Postalia. Puedes capturar los datos manualmente o reintentar.',
      };
    }
  }
}
