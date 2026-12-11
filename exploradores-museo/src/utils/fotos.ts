import { decode } from 'base64-arraybuffer';
import { API_URL } from '../config/api';
import { adminFetch } from './adminApi';

// Subida de fotos de objetos a Supabase Storage SIN permisos en el bucket:
// el backend (con la clave secreta) crea una URL firmada por archivo y la app
// sube directo a esa URL con el token. El bucket solo necesita lectura pública.

export async function subirFotoFirmada(base64: string, mime: string, extension: string): Promise<string> {
    const respuestaFirma = await adminFetch(`${API_URL}/objetos/firmar-subida`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extension }),
    });
    if (!respuestaFirma.ok) {
        const dataError = await respuestaFirma.json().catch(() => null);
        throw new Error(dataError?.error ? `No se pudo preparar la subida: ${dataError.error}` : 'No se pudo preparar la subida de la foto en el servidor');
    }
    const { signedUrl, publicUrl } = await respuestaFirma.json();

    const subida = await fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mime },
        body: decode(base64),
    });
    if (!subida.ok) {
        throw new Error(`Storage rechazó la subida de la foto (${subida.status})`);
    }
    return publicUrl;
}

export async function borrarFotoPorUrl(url: string | null | undefined): Promise<void> {
    if (!url) return;
    const marcador = '/fotos-objetos/';
    const indice = url.indexOf(marcador);
    if (indice === -1) return;
    const path = url.slice(indice + marcador.length).split('?')[0];
    try {
        await adminFetch(`${API_URL}/objetos/foto`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path }),
        });
    } catch (error) {
        console.error('No se pudo borrar la foto anterior:', error);
    }
}
