import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { getJwtSecret } from '../utils/auth';

export interface VisitanteAutenticado {
    id: number;
    alias: string;
    puntosTotales: number;
}

declare global {
    namespace Express {
        interface Request {
            visitante?: VisitanteAutenticado;
        }
    }
}

// Exige el JWT propio del visitante (emitido al registrar el alias).
// El servidor identifica al visitante desde el token, nunca desde el cuerpo.
export const requireVisitante = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authorization = req.headers.authorization;
        if (!authorization?.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No autorizado: se requiere la sesión del visitante' });
        }

        const token = authorization.slice('Bearer '.length).trim();
        if (!token) {
            return res.status(401).json({ error: 'No autorizado: se requiere la sesión del visitante' });
        }

        let payload: jwt.JwtPayload;
        try {
            payload = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
        } catch {
            return res.status(401).json({ error: 'Sesión vencida o inválida' });
        }

        const visitanteId = Number(payload.sub);
        if (payload.tipo !== 'visitante' || !Number.isInteger(visitanteId)) {
            return res.status(401).json({ error: 'Sesión vencida o inválida' });
        }

        const visitante = await prisma.visitante.findUnique({
            where: { id: visitanteId },
            select: { id: true, alias: true, puntosTotales: true }
        });
        if (!visitante) {
            return res.status(401).json({ error: 'Sesión vencida o inválida' });
        }

        req.visitante = visitante;
        next();
    } catch (error) {
        console.error('Error al validar la sesión del visitante: ', error);
        res.status(500).json({ error: 'Hubo un error al validar la sesión' });
    }
};

export const esElMismoVisitante = (req: Request, visitanteId: number): boolean =>
    req.visitante?.id === visitanteId;

// Si viene un token válido lo carga en req.visitante; si no, sigue sin autenticar.
// Lo usa el registro por alias para permitir el re-ingreso desde el mismo teléfono.
export const optionalVisitante = async (req: Request, _res: Response, next: NextFunction) => {
    const authorization = req.headers.authorization;
    if (authorization?.startsWith('Bearer ')) {
        try {
            const payload = jwt.verify(authorization.slice('Bearer '.length).trim(), getJwtSecret()) as jwt.JwtPayload;
            const visitanteId = Number(payload.sub);
            if (payload.tipo === 'visitante' && Number.isInteger(visitanteId)) {
                const visitante = await prisma.visitante.findUnique({
                    where: { id: visitanteId },
                    select: { id: true, alias: true, puntosTotales: true }
                });
                if (visitante) req.visitante = visitante;
            }
        } catch {
            // token inválido: sigue como anónimo
        }
    }
    next();
};
