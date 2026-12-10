import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Cliente de Supabase Storage con la clave secreta (service_role): solo vive
// en el servidor y saltea las políticas RLS del bucket. Nunca va a la app.
export const BUCKET_FOTOS = 'fotos-objetos';

let cliente: SupabaseClient | null = null;

export function supabaseUrl(): string {
    const url = process.env.SUPABASE_URL?.trim();
    if (!url) {
        throw new Error('SUPABASE_URL no está configurada en el servidor');
    }
    return url.replace(/\/$/, '');
}

export function getSupabaseAdmin(): SupabaseClient {
    const clave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!clave) {
        throw new Error('SUPABASE_SERVICE_ROLE_KEY no está configurada en el servidor');
    }
    if (!cliente) {
        cliente = createClient(supabaseUrl(), clave, {
            auth: { persistSession: false, autoRefreshToken: false }
        });
    }
    return cliente;
}
