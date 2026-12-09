import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import {
  countActiveFilters,
  DEFAULT_PARKING_FILTERS,
  type GeocodeSuggestion,
  type ParkingFilters,
} from '@/lib/parking-api';

type ParkingSearchContextValue = {
  destination: GeocodeSuggestion | null;
  setDestination: (next: GeocodeSuggestion | null) => void;
  clearDestination: () => void;
  filters: ParkingFilters;
  setFilters: (next: ParkingFilters) => void;
  resetFilters: () => void;
  activeFilterCount: number;
};

const ParkingSearchContext = createContext<ParkingSearchContextValue | null>(null);

export function ParkingSearchProvider({ children }: { children: ReactNode }) {
  const [destination, setDestination] = useState<GeocodeSuggestion | null>(null);
  const [filters, setFilters] = useState<ParkingFilters>(DEFAULT_PARKING_FILTERS);

  const clearDestination = useCallback(() => setDestination(null), []);
  const resetFilters = useCallback(() => setFilters(DEFAULT_PARKING_FILTERS), []);
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const value = useMemo<ParkingSearchContextValue>(
    () => ({
      destination,
      setDestination,
      clearDestination,
      filters,
      setFilters,
      resetFilters,
      activeFilterCount,
    }),
    [destination, clearDestination, filters, resetFilters, activeFilterCount],
  );

  return <ParkingSearchContext.Provider value={value}>{children}</ParkingSearchContext.Provider>;
}

export function useParkingSearch() {
  const ctx = useContext(ParkingSearchContext);
  if (!ctx) throw new Error('useParkingSearch precisa estar dentro de <ParkingSearchProvider>');
  return ctx;
}
