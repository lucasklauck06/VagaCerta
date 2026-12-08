import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { addFavorite, clearMockFavorites, getFavoriteIds, removeFavorite } from '@/lib/favorites-api';

type FavoritesContextValue = {
  ids: ReadonlySet<string>;
  /** Incrementa a cada mudança confirmada, para a aba Favoritos saber que precisa recarregar. */
  version: number;
  isFavorite: (id: string) => boolean;
  toggle: (id: string) => Promise<void>;
  /** Recarrega os ids do servidor (ex.: depois de logar). */
  reload: () => Promise<void>;
  /** Limpa tudo (logout). */
  reset: () => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const [version, setVersion] = useState(0);
  // Espelho síncrono de `ids`: dois toques rápidos no mesmo coração não podem ler estado velho.
  const idsRef = useRef(ids);
  const commit = useCallback((next: ReadonlySet<string>) => {
    idsRef.current = next;
    setIds(next);
  }, []);

  const reload = useCallback(
    () =>
      getFavoriteIds().then(
        (list) => commit(new Set(list)),
        () => {}, // sem rede ou sem login: segue com o que já tem
      ),
    [commit],
  );

  useEffect(() => {
    getFavoriteIds().then(
      (list) => commit(new Set(list)),
      () => {},
    );
  }, [commit]);

  const toggle = useCallback(async (id: string) => {
    const was = idsRef.current.has(id);
    const apply = (on: boolean) => {
      const next = new Set(idsRef.current);
      if (on) next.add(id);
      else next.delete(id);
      commit(next);
    };

    apply(!was); // update otimista
    try {
      await (was ? removeFavorite(id) : addFavorite(id));
      setVersion((v) => v + 1);
    } catch {
      apply(was); // desfaz se a API falhar
      throw new Error('Não foi possível atualizar seus favoritos.');
    }
  }, [commit]);

  const reset = useCallback(() => {
    clearMockFavorites();
    commit(new Set());
    setVersion((v) => v + 1);
  }, [commit]);

  const value = useMemo<FavoritesContextValue>(
    () => ({ ids, version, isFavorite: (id) => ids.has(id), toggle, reload, reset }),
    [ids, version, toggle, reload, reset],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites precisa estar dentro de <FavoritesProvider>');
  return ctx;
}
