import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { getJwtSecret } from '../utils/auth';

export interface AdminAutenticado {
    id: number;
    nombre: string;
    email: string;
}

declare global {
    namespace Express {
        interface Request {
            admin?: AdminAutenticado;
        }
    }
}

// Protege las rutas de administración: exige un JWT firmado válido
// en el header `Authorization: Bearer <token>` (emitido en POST /api/admin/login).
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authorization = req.headers.authorization;
        if (!authorization?.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No autorizado: se requiere el token de administrador' });
        }

        const token = authorization.slice('Bearer '.length).trim();
        if (!token) {
            return res.status(401).json({ error: 'No autorizado: se requiere el token de administrador' });
        }

        let payload: jwt.JwtPayload;
        try {
            payload = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
        } catch {
            return res.status(401).json({ error: 'Token inválido o vencido' });
        }

        const adminId = Number(payload.sub);
        if (payload.tipo !== 'admin' || !Number.isInteger(adminId)) {
            return res.status(401).json({ error: 'Token inválido o vencido' });
        }

        // Confirmamos que el administrador del token sigue existiendo en la DB
        const admin = await prisma.administrador.findUnique({
            where: { id: adminId },
            select: { id: true, nombre: true, email: true }
        });
        if (!admin) {
            return res.status(401).json({ error: 'Token inválido o vencido' });
        }

        req.admin = admin;
        next();
    } catch (error) {
        console.error('Error al validar el token de administrador: ', error);
        res.status(500).json({ error: 'Hubo un error al validar la sesión' });
    }
};
