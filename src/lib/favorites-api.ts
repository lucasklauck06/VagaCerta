import { api } from '@/lib/api';
import { getNearbyParkings, SEED_CENTER, type LatLng, type ParkingSummary } from '@/lib/parking-api';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Sem EXPO_PUBLIC_API_URL os favoritos ficam só em memória, para as telas funcionarem antes do backend.
const mockIds = new Set<string>();

// Chamadas autenticadas via `api` (anexa o token do Clerk; /favorites exige requireAuth).
const call = <T,>(path: string, method = 'GET') => api<T>(path, { method });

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
