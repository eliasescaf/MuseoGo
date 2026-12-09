import { borrarTokenVisitante, obtenerTokenVisitante } from './visitanteToken';
import { useVisitanteStore } from '../store/useVisitanteStore';

// fetch para rutas que exigen la sesión del visitante: adjunta el JWT propio
// como `Authorization: Bearer <token>`. Ante un 401 limpia la sesión guardada.
export async function visitanteFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const token = await obtenerTokenVisitante();
    const headers = new Headers(options.headers);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const respuesta = await fetch(url, { ...options, headers });

    if (respuesta.status === 401) {
        await borrarTokenVisitante();
        useVisitanteStore.getState().logout();
    }

    return respuesta;
}
