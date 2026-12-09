import {create} from 'zustand';
import { borrarTokenAdmin, guardarTokenAdmin, obtenerTokenAdmin } from '../utils/adminToken';

interface AdminStore {
    id: number | null;
    nombre: string | null;
    email: string | null;
    token: string | null;
    login: (id: number, nombre: string, email: string, token?: string) => Promise<void>;
    logout: () => Promise<void>;
    hidratarToken: () => Promise<void>;
}

export const useAdminStore = create<AdminStore>((set) => ({
    id: null,
    nombre: null,
    email: null,
    token: null,
    login: async (id, nombre, email, token) => {
        set({id, nombre, email, token: token ?? null});
        if (token) {
            await guardarTokenAdmin(token);
        }
    },
    logout: async () => {
        set({id: null, nombre: null, email: null, token: null});
        await borrarTokenAdmin();
    },
    // Restaura el JWT guardado en SecureStore al abrir la app
    hidratarToken: async () => {
        const token = await obtenerTokenAdmin();
        if (token) set({token});
    }
})
)
