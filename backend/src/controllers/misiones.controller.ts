import {Request, Response} from 'express';
import { Prisma } from '@prisma/client';
import {prisma} from '../prisma';

// Select público de misión: deliberadamente NO incluye `respuestaCorrecta`
// (es la respuesta de la trivia / respuesta modelo de la IA y no debe viajar al visitante).
// Ese campo solo se expone en getMisionAdminById (ruta protegida con requireAdmin).
const misionPublicSelect = {
    id: true,
    titulo: true,
    descripcion: true,
    tipo: true,
    activo: true,
    puntos: true,
    opciones: true,
    pista: true,
    objetoId: true,
    objeto: {
        select: {
            id: true,
            nombre: true,
            descripcion: true,
            datosHistoricos: true,
            codigoQr: true,
            imagenUrl: true,
            activo: true,
            createdAt: true,
            updatedAt: true
        }
    }
} as const;

export const getMisiones = async(req: Request, res: Response) => {
    try{
        const misiones = await prisma.mision.findMany({select: misionPublicSelect});
        res.json(misiones);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "Error al obtener las misiones"});
    }
}

export const createMision = async(req: Request, res: Response) => {
    try{
        const {
            titulo,
            descripcion, 
            tipo,
            puntos,
            objetoId,
            opciones,
            respuestaCorrecta,
            pista
        } = req.body;

        if (!titulo?.trim() || !tipo) {
            return res.status(400).json({ message: "El título y el tipo son obligatorios" });
        }
        if (!['QR_OBJETO', 'TRIVIA', 'EXPLICACION', 'ACERTIJO'].includes(tipo)) {
            return res.status(400).json({ message: "Tipo de misión no válido" });
        }
        const puntosNumerico = puntos === undefined || puntos === null || puntos === '' ? 10 : Number(puntos);
        if (!Number.isInteger(puntosNumerico) || puntosNumerico <= 0) {
            return res.status(400).json({ message: "Los puntos tienen que ser un entero mayor que 0" });
        }

        const nuevaMision = await prisma.mision.create({
            data: {
                titulo: titulo.trim(),
                descripcion: descripcion?.trim() || null,
                tipo,
                puntos: puntosNumerico,
                objetoId: objetoId ? Number(objetoId) : null,
                opciones: opciones ? opciones : Prisma.DbNull,
                respuestaCorrecta: respuestaCorrecta?.trim() || null,
                pista: pista?.trim() || null
            }
        });

        res.status(201).json(nuevaMision);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "No se pudo crear la misión"})
    }
}

export const getMisionById = async(req: Request, res: Response) => {
    try{
        const {id} = req.params;
        const mision = await prisma.mision.findUnique({
            where: {
                id: Number(id)
            },
            select: misionPublicSelect
        })

        if(!mision){
            return(
                res.status(404).json({error: "Mision no encontrada"})
            );
        }

        res.json(mision);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "Error al obtener la misión"})
    }
}

// Lectura completa para el panel de administración (incluye respuestaCorrecta).
// Solo se monta detrás de requireAdmin.
export const getMisionAdminById = async(req: Request, res: Response) => {
    try{
        const {id} = req.params;
        const mision = await prisma.mision.findUnique({
            where: {
                id: Number(id)
            },
            include: {
                objeto: true
            }
        })

        if(!mision){
            return res.status(404).json({error: "Mision no encontrada"});
        }

        res.json(mision);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "Error al obtener la misión"})
    }
}

// Registra el uso de pista contra el token del visitante (S6):
// la evaluación lo lee de acá, no del cuerpo del pedido de respuesta.
export const registrarPistaUsada = async(req: Request, res: Response) => {
    try{
        const visitanteId = req.visitante!.id;
        const misionId = Number(req.params.id);
        if (!Number.isInteger(misionId) || misionId <= 0) {
            return res.status(400).json({ error: "El ID proporcionado no es válido" });
        }
        const mision = await prisma.mision.findUnique({ where: { id: misionId }, select: { id: true } });
        if (!mision) {
            return res.status(404).json({ error: "Mision no encontrada" });
        }
        await prisma.pistaUsada.create({ data: { visitanteId, misionId } });
        res.status(204).send();
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "No se pudo registrar el uso de la pista"});
    }
}

export const updateMision = async(req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { 
            titulo, 
            descripcion, 
            tipo, 
            puntos, 
            objetoId, 
            opciones, 
            respuestaCorrecta,
            pista,
            activo 
        } = req.body;
        
        const idNumerico = Number(id);

        if (isNaN(idNumerico)) {
            return res.status(400).json({ error: "El ID proporcionado no es válido" });
        }
        if (tipo !== undefined && !['QR_OBJETO', 'TRIVIA', 'EXPLICACION', 'ACERTIJO'].includes(tipo)) {
            return res.status(400).json({ error: "Tipo de misión no válido" });
        }
        const puntosNumerico = puntos === undefined || puntos === null || puntos === '' ? 10 : Number(puntos);
        if (!Number.isInteger(puntosNumerico) || puntosNumerico <= 0) {
            return res.status(400).json({ error: "Los puntos tienen que ser un entero mayor que 0" });
        }

        const misionActualizada = await prisma.mision.update({
            where: {
                id: idNumerico
            },
            data: {
                titulo: titulo?.trim(),
                descripcion: descripcion?.trim() || null,
                tipo,
                activo: activo !== undefined ? activo : true,
                puntos: puntosNumerico,
                objetoId: objetoId ? Number(objetoId) : null,
                opciones: opciones ? opciones : Prisma.DbNull,
                respuestaCorrecta: respuestaCorrecta?.trim() || null,
                pista: pista?.trim() || null
            }
        });

        res.json(misionActualizada);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error al actualizar una misión" });
    }
}

export const deleteMision = async (req: Request, res: Response) => {
    try{
        const {id} = req.params;

        // Con historial de visitantes no se borra: se desactiva (borrado lógico)
        const intentos = await prisma.intentoMision.count({ where: { misionId: Number(id) } });
        if (intentos > 0) {
            return res.status(409).json({
                error: `Esta misión tiene ${intentos} respuesta(s) de visitantes. Desactivala en vez de eliminarla.`,
                intentos
            });
        }

        // Sin intentos, las pistas registradas se borran junto con la misión (FK Restrict)
        await prisma.$transaction([
            prisma.pistaUsada.deleteMany({ where: { misionId: Number(id) } }),
            prisma.mision.delete({
                where: {
                    id: Number(id)
                }
            })
        ])
        res.status(204).send();
    }
    catch(error: any){
        if(error.code === 'P2025'){
            return res.status(204).send();
        }
        console.error("Error al borrar: ", error);
        res.status(500).json({error: "Hubo un problema al eliminar la misión"});
    }
}
