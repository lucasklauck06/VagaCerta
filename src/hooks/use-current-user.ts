import { useAuth, useUser } from '@clerk/expo';

import { useFavorites } from '@/hooks/use-favorites';

export type CurrentUser = { name: string; email: string; imageUrl: string | null };

// Dados do usuário logado no Clerk. O _layout redireciona para o login ao sair (Stack.Protected).
export function useCurrentUser() {
  const { user } = useUser();
  const { signOut: clerkSignOut } = useAuth();
  const { reset } = useFavorites();

  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const current: CurrentUser = {
    name: user?.fullName || user?.firstName || email.split('@')[0] || 'Usuário VagaCerta',
    email,
    imageUrl: user?.hasImage ? user.imageUrl : null,
  };

  const signOut = async () => {
    reset(); // limpa o estado de favoritos da sessão
    await clerkSignOut();
  };

  return { user: current, signOut };
}
