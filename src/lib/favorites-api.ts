import { getNearbyParkings, SEED_CENTER, type LatLng, type ParkingSummary } from '@/lib/parking-api';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Sem EXPO_PUBLIC_API_URL os favoritos ficam só em memória, para as telas funcionarem antes do backend.
const mockIds = new Set<string>();

// ponytail: fetch direto sem token; trocar por `api` de '@/lib/api' (Lucas) quando entrar na develop.
async function call<T>(path: string, method = 'GET'): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { method });
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return (res.status === 204 ? null : await res.json()) as T;
}

export async function getFavoriteIds(): Promise<string[]> {
  if (!API_URL) return [...mockIds];
  return call<string[]>('/favorites/ids');
}

export async function getFavorites(pos: LatLng = SEED_CENTER): Promise<ParkingSummary[]> {
  if (!API_URL) {
    const all = await getNearbyParkings(pos);
    return all.filter((p) => mockIds.has(p.id));
  }
  const list = await call<(Omit<ParkingSummary, 'distanceM'> & { distanceM: number | null })[]>(
    `/favorites?lat=${pos.lat}&lng=${pos.lng}`,
  );
  return list.map((p) => ({ ...p, distanceM: p.distanceM ?? 0 }));
}

export async function addFavorite(parkingId: string): Promise<void> {
  if (!API_URL) {
    mockIds.add(parkingId);
    return;
  }
  await call(`/favorites/${parkingId}`, 'POST');
}

export async function removeFavorite(parkingId: string): Promise<void> {
  if (!API_URL) {
    mockIds.delete(parkingId);
    return;
  }
  await call(`/favorites/${parkingId}`, 'DELETE');
}

// Chamado no logout: o mock em memória não pode vazar para a próxima conta.
export function clearMockFavorites() {
  mockIds.clear();
}
