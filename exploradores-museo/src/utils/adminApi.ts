import { borrarTokenAdmin, obtenerTokenAdmin } from './adminToken';
import { useAdminStore } from '../store/useAdminStore';

// fetch para rutas protegidas del backend: adjunta el JWT del admin
// desde SecureStore como `Authorization: Bearer <token>`.
// Si el servidor responde 401 (token vencido/inválido), limpia la sesión guardada.
export async function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const token = await obtenerTokenAdmin();
    const headers = new Headers(options.headers);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const respuesta = await fetch(url, { ...options, headers });

    if (respuesta.status === 401) {
        await borrarTokenAdmin();
        useAdminStore.getState().logout();
    }

    return respuesta;
}
