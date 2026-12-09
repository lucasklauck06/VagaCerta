import { api } from '@/lib/api';
import { getDefaultRadius } from '@/lib/onboarding';
import type { ParkingStatus } from '@/lib/parking-status';

export type { ParkingStatus };

export type LatLng = { lat: number; lng: number };

export type GeocodeSuggestion = {
  label: string;
  lat: number;
  lng: number;
};

export type ParkingSort = 'distance' | 'price';

export type ParkingFilters = {
  radius: number;
  maxPrice: number | null;
  statuses: ParkingStatus[];
  openNow: boolean;
  sort: ParkingSort;
};

export const DEFAULT_RADIUS_M = 5000;

export const DEFAULT_PARKING_FILTERS: ParkingFilters = {
  radius: DEFAULT_RADIUS_M,
  maxPrice: null,
  statuses: [],
  openNow: false,
  sort: 'distance',
};

export const RADIUS_OPTIONS: { label: string; meters: number }[] = [
  { label: '500 m', meters: 500 },
  { label: '1 km', meters: 1000 },
  { label: '2 km', meters: 2000 },
  { label: '5 km', meters: 5000 },
];

// Filtros iniciais/limpos: respeitam a distância padrão escolhida no Perfil.
export const defaultFilters = (): ParkingFilters => ({ ...DEFAULT_PARKING_FILTERS, radius: getDefaultRadius() });

export function countActiveFilters(filters: ParkingFilters): number {
  let count = 0;
  if (filters.radius !== getDefaultRadius()) count += 1;
  if (filters.maxPrice !== null) count += 1;
  if (filters.statuses.length > 0) count += 1;
  if (filters.openNow) count += 1;
  if (filters.sort !== 'distance') count += 1;
  return count;
}

// Item de GET /parkings (Home, resultados da busca e favoritos).
export type ParkingSummary = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceM: number;
  pricePerHour: number;
  totalSpots: number;
  freeSpots: number;
  status: ParkingStatus;
  imageUrl: string | null;
};

export type ParkingDetail = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceM: number | null;
  pricePerHour: number;
  totalSpots: number;
  freeSpots: number;
  status: ParkingStatus;
  openNow: boolean;
  hours: { weekday: number; day: string; closed: boolean; opensAt: string | null; closesAt: string | null }[];
  images: string[];
};

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Centro do seed (MASP, Av. Paulista - SP). Usado quando não há permissão de localização.
export const SEED_CENTER: LatLng = { lat: -23.5614, lng: -46.6559 };

const MOCK: ParkingDetail = {
  id: 'mock',
  name: 'Estacionamento Central',
  address: 'Rua das Flores, 123 - Centro',
  lat: -23.55052,
  lng: -46.633308,
  distanceM: 450,
  pricePerHour: 12.5,
  totalSpots: 40,
  freeSpots: 6,
  status: 'poucas_vagas',
  openNow: true,
  hours: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].map((day, weekday) => ({
    weekday,
    day,
    closed: weekday === 0,
    opensAt: weekday === 0 ? null : '07:00',
    closesAt: weekday === 0 ? null : '22:00',
  })),
  images: [],
};

type MockParking = Omit<ParkingSummary, 'distanceM'> & {
  /** Padrão de horário igual ao seed 002_parking_hours.sql: 0 comercial, 1 24h, 2 seg-sáb 07-22, 3 noturno 18-02 */
  hoursPattern: 0 | 1 | 2 | 3;
};

// Amostra do seed (backend/sql/001_parkings_seed.sql) para a Home e os filtros funcionarem mesmo sem backend.
const MOCK_LIST: MockParking[] = [
  { id: 'mock-1', name: 'Estacionamento Paulista Center', address: 'Av. Paulista, 1578 - Bela Vista', lat: -23.5616, lng: -46.6563, pricePerHour: 18, totalSpots: 120, freeSpots: 48, status: 'disponivel', imageUrl: null, hoursPattern: 1 },
  { id: 'mock-2', name: 'Park MASP', address: 'Al. Santos, 1100 - Jardim Paulista', lat: -23.5627, lng: -46.655, pricePerHour: 20, totalSpots: 60, freeSpots: 0, status: 'lotado', imageUrl: null, hoursPattern: 0 },
  { id: 'mock-3', name: 'Garagem Trianon', address: 'Rua Pamplona, 145 - Jardim Paulista', lat: -23.564, lng: -46.6547, pricePerHour: 15, totalSpots: 45, freeSpots: 4, status: 'poucas_vagas', imageUrl: null, hoursPattern: 2 },
  { id: 'mock-4', name: 'Auto Park Consolação', address: 'Rua da Consolação, 2310 - Consolação', lat: -23.5555, lng: -46.661, pricePerHour: 12, totalSpots: 80, freeSpots: 35, status: 'disponivel', imageUrl: null, hoursPattern: 1 },
  { id: 'mock-5', name: 'Park Brigadeiro', address: 'Av. Brigadeiro Luís Antônio, 2367 - Bela Vista', lat: -23.5668, lng: -46.6486, pricePerHour: 13, totalSpots: 90, freeSpots: 60, status: 'disponivel', imageUrl: null, hoursPattern: 3 },
  { id: 'mock-6', name: 'Estacionamento Augusta Night', address: 'Rua Augusta, 1520 - Consolação', lat: -23.5568, lng: -46.6588, pricePerHour: 16, totalSpots: 50, freeSpots: 8, status: 'poucas_vagas', imageUrl: null, hoursPattern: 3 },
  { id: 'mock-7', name: 'Garagem Ibirapuera', address: 'Av. República do Líbano, 1150 - Ibirapuera', lat: -23.5874, lng: -46.6621, pricePerHour: 10, totalSpots: 100, freeSpots: 72, status: 'disponivel', imageUrl: null, hoursPattern: 2 },
];

const MOCK_PLACES: GeocodeSuggestion[] = [
  { label: 'Avenida Paulista, Bela Vista, São Paulo - SP, Brasil', lat: -23.5614, lng: -46.6559 },
  { label: 'MASP - Museu de Arte de São Paulo, Av. Paulista, 1578, São Paulo - SP', lat: -23.5614, lng: -46.6559 },
  { label: 'Parque Tenente Siqueira Campos (Trianon), Jardim Paulista, São Paulo - SP', lat: -23.5624, lng: -46.6574 },
  { label: 'Rua da Consolação, Consolação, São Paulo - SP, Brasil', lat: -23.5555, lng: -46.661 },
  { label: 'Rua Augusta, Consolação, São Paulo - SP, Brasil', lat: -23.5568, lng: -46.6588 },
  { label: 'Avenida Brigadeiro Luís Antônio, Bela Vista, São Paulo - SP, Brasil', lat: -23.5668, lng: -46.6486 },
  { label: 'Parque Ibirapuera, Vila Mariana, São Paulo - SP, Brasil', lat: -23.5874, lng: -46.6576 },
  { label: 'Praça da Sé, Sé, São Paulo - SP, Brasil', lat: -23.5505, lng: -46.6333 },
];

// Distância em metros entre dois pontos (só para o mock; a API calcula com PostGIS).
function haversineM(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
}

function isMockPatternOpenNow(pattern: 0 | 1 | 2 | 3, date = new Date()): boolean {
  if (pattern === 1) return true; // 24 h
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value]),
  );
  const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = weekdays[parts.weekday] ?? date.getDay();
  const minute = Number(parts.hour) * 60 + Number(parts.minute);

  if (pattern === 0) return weekday >= 1 && weekday <= 5 && minute >= 8 * 60 && minute < 18 * 60;
  if (pattern === 2) return weekday >= 1 && weekday <= 6 && minute >= 7 * 60 && minute < 22 * 60;
  // pattern 3: 18:00 -> 02:00 todos os dias
  return minute >= 18 * 60 || minute < 2 * 60;
}

function normalizeFilters(input?: Partial<ParkingFilters> | number): Partial<ParkingFilters> {
  if (typeof input === 'number') return { radius: input };
  return input ?? {};
}

// Chamadas autenticadas via `api` (anexa o token do Clerk; /parkings exige requireAuth).
// Sem EXPO_PUBLIC_API_URL usa o mock, para a tela funcionar antes do backend.
export async function getNearbyParkings(
  pos: LatLng,
  filtersOrRadius?: Partial<ParkingFilters> | number,
): Promise<ParkingSummary[]> {
  const f = normalizeFilters(filtersOrRadius);
  const radius = f.radius ?? DEFAULT_RADIUS_M;

  if (!API_URL) {
    const statusSet = f.statuses && f.statuses.length > 0 ? new Set(f.statuses) : null;
    const filtered = MOCK_LIST.map(({ hoursPattern, ...p }) => ({
      ...p,
      hoursPattern,
      distanceM: haversineM(pos, p),
    })).filter((p) => {
      if (p.distanceM > radius) return false;
      if (f.maxPrice !== undefined && f.maxPrice !== null && p.pricePerHour > f.maxPrice) return false;
      if (statusSet && !statusSet.has(p.status)) return false;
      if (f.openNow && !isMockPatternOpenNow(p.hoursPattern)) return false;
      return true;
    });

    filtered.sort((a, b) =>
      f.sort === 'price' ? a.pricePerHour - b.pricePerHour || a.distanceM - b.distanceM : a.distanceM - b.distanceM,
    );
    return filtered.map(({ hoursPattern: _hp, ...item }) => item);
  }

  const params = new URLSearchParams({
    lat: String(pos.lat),
    lng: String(pos.lng),
    radius: String(radius),
  });
  if (f.maxPrice !== undefined && f.maxPrice !== null) params.set('maxPrice', String(f.maxPrice));
  if (f.statuses && f.statuses.length > 0) params.set('status', f.statuses.join(','));
  if (f.openNow) params.set('openNow', 'true');
  if (f.sort && f.sort !== 'distance') params.set('sort', f.sort);

  return api<ParkingSummary[]>(`/parkings?${params.toString()}`);
}

export async function getParking(id: string, pos?: LatLng): Promise<ParkingDetail | null> {
  if (!API_URL) return { ...MOCK, id };
  const qs = pos ? `?lat=${pos.lat}&lng=${pos.lng}` : '';
  try {
    return await api<ParkingDetail>(`/parkings/${id}${qs}`);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 404 || status === 400) return null;
    throw e;
  }
}

// Cache e controle de <= 1 req/s no fallback direto (usado só quando EXPO_PUBLIC_API_URL não está definido).
const clientGeocodeCache = new Map<string, GeocodeSuggestion[]>();
let lastDirectNominatimAt = 0;

export async function searchAddressSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodeSuggestion[]> {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 3) return [];

  if (API_URL) {
    return api<GeocodeSuggestion[]>(`/geocode?q=${encodeURIComponent(trimmed)}`, { signal });
  }

  const key = trimmed.toLowerCase();
  const cached = clientGeocodeCache.get(key);
  if (cached) return cached;

  const elapsed = Date.now() - lastDirectNominatimAt;
  if (lastDirectNominatimAt > 0 && elapsed < 1100) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 1100 - elapsed);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new Error('Aborted'));
        },
        { once: true },
      );
    });
  }

  try {
    lastDirectNominatimAt = Date.now();
    const params = new URLSearchParams({
      q: trimmed,
      format: 'jsonv2',
      countrycodes: 'br',
      limit: '5',
      addressdetails: '1',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        'Accept-Language': 'pt-BR,pt;q=0.9',
        Accept: 'application/json',
      },
      signal,
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const data = (await res.json()) as { display_name?: string; lat?: string; lon?: string }[];
    const items = (Array.isArray(data) ? data : [])
      .map((item) => ({
        label: (item.display_name ?? '').trim(),
        lat: Number(item.lat),
        lng: Number(item.lon),
      }))
      .filter((item) => item.label.length > 0 && Number.isFinite(item.lat) && Number.isFinite(item.lng))
      .slice(0, 5);
    clientGeocodeCache.set(key, items);
    return items;
  } catch (err) {
    if (signal?.aborted) throw err;
    // Sem internet ou bloqueio de rede no modo mock: filtra pontos conhecidos do seed
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    const needle = norm(trimmed);
    return MOCK_PLACES.filter((p) => norm(p.label).includes(needle)).slice(0, 5);
  }
}
