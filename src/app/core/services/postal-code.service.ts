import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EXTERNAL_API } from '../http/auth.interceptor';

export interface PostalCodeInfo {
  codigoPostal: string;
  estado: string;
  estadoNombre: string;
  municipio: string;
  colonias: string[];
  fuente: 'SEPOMEX' | 'Zippopotam';
}

export type PostalCodeLookupResult =
  | { status: 'found'; data: PostalCodeInfo }
  | { status: 'not_found'; message: string }
  | { status: 'error'; message: string };

interface SepomexEntry {
  d_codigo?: string;
  d_asenta?: string;
  d_mnpio?: string;
  d_estado?: string;
  d_ciudad?: string;
}

interface SepomexResponse {
  zip_codes?: SepomexEntry[];
}

interface ZippopotamPlace {
  'place name'?: string;
  state?: string;
}

interface ZippopotamResponse {
  'post code'?: string;
  places?: ZippopotamPlace[];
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

    const sepomexResult = await this.querySepomex(cp);
    if (sepomexResult.status === 'found' || sepomexResult.status === 'not_found') {
      return sepomexResult;
    }

    return this.queryZippopotam(cp);
  }

  private async querySepomex(cp: string): Promise<PostalCodeLookupResult> {
    try {
      const res = await firstValueFrom(
        this.http.get<SepomexResponse>(environment.postalCodeApiUrl, {
          params: { zip_code: cp, per_page: '100' },
          context: new HttpContext().set(EXTERNAL_API, true),
        })
      );

      const entries = res?.zip_codes ?? [];
      if (entries.length === 0) {
        return {
          status: 'not_found',
          message: `El código postal ${cp} no existe en el catálogo oficial de SEPOMEX.`,
        };
      }

      const first = entries[0];
      const colonias = Array.from(
        new Set(
          entries
            .map((e) => (e.d_asenta ?? '').trim())
            .filter((name) => name.length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'es'));

      const rawState = (first.d_estado ?? '').trim();
      const info: PostalCodeInfo = {
        codigoPostal: cp,
        estado: normalizeStateToBackendEnum(rawState),
        estadoNombre: rawState || 'Ciudad de México',
        municipio: (first.d_mnpio ?? first.d_ciudad ?? '').trim(),
        colonias,
        fuente: 'SEPOMEX',
      };

      this.cache.set(cp, info);
      return { status: 'found', data: info };
    } catch {
      return {
        status: 'error',
        message: 'No se pudo consultar SEPOMEX.',
      };
    }
  }

  private async queryZippopotam(cp: string): Promise<PostalCodeLookupResult> {
    try {
      const res = await firstValueFrom(
        this.http.get<ZippopotamResponse>(`${environment.postalCodeFallbackApiUrl}/${cp}`, {
          context: new HttpContext().set(EXTERNAL_API, true),
        })
      );

      const places = res?.places ?? [];
      if (places.length === 0) {
        return {
          status: 'not_found',
          message: `El código postal ${cp} no fue encontrado.`,
        };
      }

      const rawState = (places[0].state ?? '').trim();
      const colonias = Array.from(
        new Set(
          places
            .map((p) => (p['place name'] ?? '').trim())
            .filter((name) => name.length > 0)
        )
      ).sort((a, b) => a.localeCompare(b, 'es'));

      const info: PostalCodeInfo = {
        codigoPostal: cp,
        estado: normalizeStateToBackendEnum(rawState),
        estadoNombre: rawState || 'Ciudad de México',
        municipio: '',
        colonias,
        fuente: 'Zippopotam',
      };

      this.cache.set(cp, info);
      return { status: 'found', data: info };
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) {
        return {
          status: 'not_found',
          message: `El código postal ${cp} no existe en México.`,
        };
      }
      return {
        status: 'error',
        message: 'No fue posible consultar la API de código postal. Puedes capturar los datos manualmente o reintentar.',
      };
    }
  }
}
