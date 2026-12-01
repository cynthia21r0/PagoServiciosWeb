import { CatalogProduct, getFixedPrice, isOpenAmountProduct } from './catalog.service';

export type PriceRangeFilter = 'all' | 'under_50' | '51_150' | '151_500' | 'over_500';
export type ChargeTypeFilter = 'all' | 'fixed' | 'open';
export type CatalogSortOption = 'name_asc' | 'price_asc' | 'price_desc';

export interface CatalogSubcategoryDef {
  id: string;
  label: string;
}

export interface CatalogCategoryDef {
  id: string;
  label: string;
  subcategories: CatalogSubcategoryDef[];
}

export interface CatalogClassification {
  categoryId: string;
  categoryLabel: string;
  subcategoryId: string;
  subcategoryLabel: string;
}

export const CATALOG_CATEGORIES: CatalogCategoryDef[] = [
  { id: 'all', label: 'Todos', subcategories: [] },
  {
    id: 'recargas',
    label: 'Recargas',
    subcategories: [
      { id: 'telcel', label: 'Telcel' },
      { id: 'movistar', label: 'Movistar' },
      { id: 'att', label: 'AT&T' },
      { id: 'unefon', label: 'Unefon' },
      { id: 'virgin', label: 'Virgin Mobile' },
      { id: 'omv', label: 'Otras compañías (OMV)' },
    ],
  },
  {
    id: 'servicios',
    label: 'Pago de servicios',
    subcategories: [
      { id: 'hogar', label: 'Luz, TV, Teléfono y Gas' },
      { id: 'agua', label: 'Agua potable' },
      { id: 'gobierno', label: 'Gobierno e impuestos' },
    ],
  },
  {
    id: 'juegos',
    label: 'Juegos',
    subcategories: [
      { id: 'videojuegos', label: 'Videojuegos y pines' },
      { id: 'apuestas', label: 'Apuestas deportivas' },
    ],
  },
  {
    id: 'digital',
    label: 'Tarjetas y digital',
    subcategories: [
      { id: 'streaming', label: 'Streaming y música' },
      { id: 'tiendas', label: 'Tiendas y regalo' },
      { id: 'software', label: 'Software y antivirus' },
    ],
  },
  {
    id: 'entretenimiento',
    label: 'Cine y parques',
    subcategories: [
      { id: 'cine', label: 'Cine' },
      { id: 'parques', label: 'Parques y atracciones' },
    ],
  },
  {
    id: 'internet',
    label: 'Internet prepagado',
    subcategories: [],
  },
  {
    id: 'transporte',
    label: 'Transporte y TAG',
    subcategories: [
      { id: 'tag', label: 'Peaje y TAG' },
      { id: 'autobuses', label: 'Autobuses' },
    ],
  },
  {
    id: 'finanzas',
    label: 'Bancos y finanzas',
    subcategories: [],
  },
  {
    id: 'catalogo_ventas',
    label: 'Ventas por catálogo',
    subcategories: [],
  },
];

export const PRICE_RANGE_OPTIONS: { id: PriceRangeFilter; label: string }[] = [
  { id: 'all', label: 'Cualquier precio' },
  { id: 'under_50', label: 'Hasta $50' },
  { id: '51_150', label: '$51 – $150' },
  { id: '151_500', label: '$151 – $500' },
  { id: 'over_500', label: 'Más de $500' },
];

export const CHARGE_TYPE_OPTIONS: { id: ChargeTypeFilter; label: string }[] = [
  { id: 'all', label: 'Todos los cobros' },
  { id: 'fixed', label: 'Precio fijo' },
  { id: 'open', label: 'Monto abierto' },
];

export const SORT_OPTIONS: { id: CatalogSortOption; label: string }[] = [
  { id: 'name_asc', label: 'Nombre (A–Z)' },
  { id: 'price_asc', label: 'Menor precio' },
  { id: 'price_desc', label: 'Mayor precio' },
];

const GAMING_KEYWORDS = [
  'xbox',
  'playstation',
  'free fire',
  'fortnite',
  'roblox',
  'minecraft',
  'nintendo',
  'razer',
  'blizzard',
  'call of duty',
];

const STREAMING_KEYWORDS = ['netflix', 'prime video', 'spotify', 'vix', 'youtube'];
const SOFTWARE_KEYWORDS = ['kaspersky', 'norton', 'bitdefender', 'mcafee', 'microsoft', 'facturafiel'];
const CINE_KEYWORDS = ['cinepolis', 'cinemex', 'cinedot'];
const TAG_KEYWORDS = ['pase', 'televia', 'easytrip'];

export function normalizeCatalogText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[&\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

export function classifyCatalogProduct(product: CatalogProduct): CatalogClassification {
  const cat = (product.idCatTipoServicio ?? '').trim();
  const normService = normalizeCatalogText(product.servicio);
  const normName = normalizeCatalogText(product.nombreProducto);
  const combined = `${normService} ${normName}`;

  if (normService.includes('afore') || normService.includes('sar')) {
    return {
      categoryId: 'finanzas',
      categoryLabel: 'Bancos y finanzas',
      subcategoryId: 'all',
      subcategoryLabel: '',
    };
  }

  switch (cat) {
    case '2':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'telcel',
        subcategoryLabel: 'Telcel',
      };
    case '1':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'movistar',
        subcategoryLabel: 'Movistar',
      };
    case '3':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'att',
        subcategoryLabel: 'AT&T',
      };
    case '4':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'unefon',
        subcategoryLabel: 'Unefon',
      };
    case '12':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'virgin',
        subcategoryLabel: 'Virgin Mobile',
      };
    case '13':
      return {
        categoryId: 'recargas',
        categoryLabel: 'Recargas',
        subcategoryId: 'omv',
        subcategoryLabel: 'Otras compañías (OMV)',
      };
    case '5':
      return {
        categoryId: 'servicios',
        categoryLabel: 'Pago de servicios',
        subcategoryId: 'hogar',
        subcategoryLabel: 'Luz, TV, Teléfono y Gas',
      };
    case '15':
      return {
        categoryId: 'servicios',
        categoryLabel: 'Pago de servicios',
        subcategoryId: 'agua',
        subcategoryLabel: 'Agua potable',
      };
    case '7':
      return {
        categoryId: 'servicios',
        categoryLabel: 'Pago de servicios',
        subcategoryId: 'gobierno',
        subcategoryLabel: 'Gobierno e impuestos',
      };
    case '16':
      return {
        categoryId: 'juegos',
        categoryLabel: 'Juegos',
        subcategoryId: 'apuestas',
        subcategoryLabel: 'Apuestas deportivas',
      };
    case '11':
      if (includesAny(combined, GAMING_KEYWORDS)) {
        return {
          categoryId: 'juegos',
          categoryLabel: 'Juegos',
          subcategoryId: 'videojuegos',
          subcategoryLabel: 'Videojuegos y pines',
        };
      }
      if (includesAny(combined, CINE_KEYWORDS)) {
        return {
          categoryId: 'entretenimiento',
          categoryLabel: 'Cine y parques',
          subcategoryId: 'cine',
          subcategoryLabel: 'Cine',
        };
      }
      return {
        categoryId: 'entretenimiento',
        categoryLabel: 'Cine y parques',
        subcategoryId: 'parques',
        subcategoryLabel: 'Parques y atracciones',
      };
    case '10':
      if (includesAny(combined, STREAMING_KEYWORDS)) {
        return {
          categoryId: 'digital',
          categoryLabel: 'Tarjetas y digital',
          subcategoryId: 'streaming',
          subcategoryLabel: 'Streaming y música',
        };
      }
      if (includesAny(combined, SOFTWARE_KEYWORDS)) {
        return {
          categoryId: 'digital',
          categoryLabel: 'Tarjetas y digital',
          subcategoryId: 'software',
          subcategoryLabel: 'Software y antivirus',
        };
      }
      return {
        categoryId: 'digital',
        categoryLabel: 'Tarjetas y digital',
        subcategoryId: 'tiendas',
        subcategoryLabel: 'Tiendas y regalo',
      };
    case '19':
      return {
        categoryId: 'internet',
        categoryLabel: 'Internet prepagado',
        subcategoryId: 'all',
        subcategoryLabel: '',
      };
    case '18':
      if (includesAny(combined, TAG_KEYWORDS)) {
        return {
          categoryId: 'transporte',
          categoryLabel: 'Transporte y TAG',
          subcategoryId: 'tag',
          subcategoryLabel: 'Peaje y TAG',
        };
      }
      return {
        categoryId: 'transporte',
        categoryLabel: 'Transporte y TAG',
        subcategoryId: 'autobuses',
        subcategoryLabel: 'Autobuses',
      };
    case '8':
    case '50':
    case '60':
      return {
        categoryId: 'finanzas',
        categoryLabel: 'Bancos y finanzas',
        subcategoryId: 'all',
        subcategoryLabel: '',
      };
    case '9':
      return {
        categoryId: 'catalogo_ventas',
        categoryLabel: 'Ventas por catálogo',
        subcategoryId: 'all',
        subcategoryLabel: '',
      };
    default:
      return {
        categoryId: 'servicios',
        categoryLabel: 'Pago de servicios',
        subcategoryId: 'hogar',
        subcategoryLabel: 'Luz, TV, Teléfono y Gas',
      };
  }
}

export function matchesPriceRange(product: CatalogProduct, range: PriceRangeFilter): boolean {
  if (range === 'all') return true;
  if (isOpenAmountProduct(product)) return false;
  const price = getFixedPrice(product);
  if (price === null) return false;
  switch (range) {
    case 'under_50':
      return price <= 50;
    case '51_150':
      return price > 50 && price <= 150;
    case '151_500':
      return price > 150 && price <= 500;
    case 'over_500':
      return price > 500;
  }
}

export function matchesChargeType(product: CatalogProduct, chargeType: ChargeTypeFilter): boolean {
  if (chargeType === 'all') return true;
  const open = isOpenAmountProduct(product);
  return chargeType === 'open' ? open : !open;
}

export function matchesSearchQuery(product: CatalogProduct, query: string): boolean {
  const normQuery = normalizeCatalogText(query);
  if (!normQuery) return true;

  const classification = classifyCatalogProduct(product);
  const haystack = normalizeCatalogText(
    `${product.nombreProducto} ${product.servicio} ${classification.categoryLabel} ${classification.subcategoryLabel} ${product.legend}`
  );
  const compactHaystack = haystack.replace(/\s+/g, '');
  const tokens = normQuery.split(' ').filter(Boolean);

  return tokens.every((token) => {
    const alias = token === 'att' ? 'at t' : token;
    return haystack.includes(alias) || compactHaystack.includes(token);
  });
}

export function sortCatalogProducts(
  products: CatalogProduct[],
  sortBy: CatalogSortOption
): CatalogProduct[] {
  if (sortBy === 'name_asc') {
    return [...products].sort((a, b) => {
      const s = (a.servicio ?? '').localeCompare(b.servicio ?? '', 'es', { sensitivity: 'base' });
      if (s !== 0) return s;
      return (a.nombreProducto ?? '').localeCompare(b.nombreProducto ?? '', 'es', {
        sensitivity: 'base',
      });
    });
  }

  const priceValue = (p: CatalogProduct, fallback: number): number => {
    if (isOpenAmountProduct(p)) return fallback;
    return getFixedPrice(p) ?? fallback;
  };

  if (sortBy === 'price_asc') {
    return [...products].sort((a, b) => {
      const diff = priceValue(a, Number.MAX_SAFE_INTEGER) - priceValue(b, Number.MAX_SAFE_INTEGER);
      if (diff !== 0) return diff;
      return (a.nombreProducto ?? '').localeCompare(b.nombreProducto ?? '', 'es', {
        sensitivity: 'base',
      });
    });
  }

  return [...products].sort((a, b) => {
    const diff = priceValue(b, -1) - priceValue(a, -1);
    if (diff !== 0) return diff;
    return (a.nombreProducto ?? '').localeCompare(b.nombreProducto ?? '', 'es', {
      sensitivity: 'base',
    });
  });
}
