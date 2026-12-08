import { router } from 'expo-router';

import { useFavorites } from '@/hooks/use-favorites';

export type CurrentUser = { name: string; email: string; imageUrl: string | null };

// ponytail: o Clerk ainda não está na develop (está na dev-lucas). Quando entrar, trocar por
//   const { user } = useUser(); const { signOut } = useAuth();
// com name = user.fullName, email = user.primaryEmailAddress?.emailAddress, imageUrl = user.imageUrl.
const PLACEHOLDER: CurrentUser = { name: 'Usuário VagaCerta', email: 'usuario@vagacerta.com', imageUrl: null };

export function useCurrentUser() {
  const { reset } = useFavorites();

  const signOut = async () => {
    // await clerkSignOut();
    reset(); // limpa o estado de favoritos da sessão
    router.replace('/');
  };

  return { user: PLACEHOLDER, signOut };
}
