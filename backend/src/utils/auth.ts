import jwt from 'jsonwebtoken';

export interface AdminTokenPayload {
    sub: number;
    tipo: 'admin';
    nombre: string;
    email: string;
}

export interface VisitanteTokenPayload {
    sub: number;
    tipo: 'visitante';
    alias: string;
}

const DEV_FALLBACK_SECRET = 'museogo-dev-secret-no-usar-en-produccion';

let avisadoFaltaSecret = false;

export function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (secret) return secret;

    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET no está configurada en el entorno de producción');
    }
    if (!avisadoFaltaSecret) {
        avisadoFaltaSecret = true;
        console.warn('[auth] JWT_SECRET no configurada: usando secreto de desarrollo. Definila en backend/.env (local) o en las variables del servidor.');
    }
    return DEV_FALLBACK_SECRET;
}

export function signAdminToken(admin: { id: number; nombre: string; email: string }): string {
    const payload: AdminTokenPayload = {
        sub: admin.id,
        tipo: 'admin',
        nombre: admin.nombre,
        email: admin.email
    };
    return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

// Token propio del visitante (S1): lo emite el registro por alias y el servidor
// obtiene al visitante de acá, no del cuerpo del pedido.
export function signVisitanteToken(visitante: { id: number; alias: string }): string {
    const payload: VisitanteTokenPayload = {
        sub: visitante.id,
        tipo: 'visitante',
        alias: visitante.alias
    };
    return jwt.sign(payload, getJwtSecret(), { expiresIn: '30d' });
}
