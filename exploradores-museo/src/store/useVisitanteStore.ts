import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { borrarTokenVisitante, guardarTokenVisitante, obtenerTokenVisitante } from '../utils/visitanteToken';

interface VisitanteStore {
    id: number | null;
    alias: string | null;
    token: string | null;
    login: (id: number, alias: string, token?: string) => Promise<void>;
    logout: () => Promise<void>;
    hidratarToken: () => Promise<void>;
}

// La sesión del visitante persiste entre reinicios de la app:
// id/alias en AsyncStorage (zustand persist) y el JWT en SecureStore.
export const useVisitanteStore = create<VisitanteStore>()(
    persist(
        (set) => ({
            id: null,
            alias: null,
            token: null,
            login: async (id, alias, token) => {
                set({ id, alias, token: token ?? null });
                if (token) {
                    await guardarTokenVisitante(token);
                }
            },
            logout: async () => {
                set({ id: null, alias: null, token: null });
                await borrarTokenVisitante();
                await AsyncStorage.removeItem('visitante-storage');
            },
            hidratarToken: async () => {
                const token = await obtenerTokenVisitante();
                if (token) set({ token });
            }
        }),
        {
            name: 'visitante-storage',
            storage: createJSONStorage(() => AsyncStorage),
            // El JWT no va a AsyncStorage: vive solo en SecureStore
            partialize: (state) => ({ id: state.id, alias: state.alias })
        }
    )
);
