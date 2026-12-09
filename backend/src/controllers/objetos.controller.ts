import {Response, Request} from 'express';
import {prisma} from '../prisma';

export const getObjetos = async (req: Request, res: Response) => {
    try {
        const objetos = await prisma.objeto.findMany();
        res.json(objetos);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: 'Error al obtener los objetos'});
    }
} 

export const createObjeto = async (req: Request, res: Response) => {
    try{
        const datos = req.body;
        if (!datos.nombre?.trim() || !datos.descripcion?.trim() || !datos.codigoQr?.trim()) {
            return res.status(400).json({message: 'El nombre, la descripción y el código QR son obligatorios'});
        }
        const nuevoObjeto = await prisma.objeto.create({
            data: {
                ...datos,
                nombre: datos.nombre.trim(),
                descripcion: datos.descripcion.trim(),
                datosHistoricos: datos.datosHistoricos?.trim() || null,
                codigoQr: datos.codigoQr.trim(),
                imagenUrl: datos.imagenUrl?.trim() || null
            }
        });
        
        res.status(201).json(nuevoObjeto);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: 'Error al crear un objeto'});
    }
}

export const getObjetoById = async (req: Request, res: Response) => {
    try {
        const {id} = req.params;

        const objeto = await prisma.objeto.findUnique({
            where: {
                id: Number(id)
            }
        })

        if(!objeto){
            return res.status(404).json({
                error: "Objeto no encontrado"
            })
        }
        res.json(objeto);
    }
    catch(error){
        console.error(error);
        res.status(500).json({message: "Error al obtener el objeto"});
    }
}


export const updateObjeto = async (req: Request, res: Response) => {
    try{
        const {id} = req.params;
        const datos = req.body;
        const idNumerico = Number(id);

        if (isNaN(idNumerico)) {
            return res.status(400).json({ error: "El ID proporcionado no es válido" });
        }

        const objetoActualizado = await prisma.objeto.update({
            where: {id: idNumerico},
            data: {
                nombre: typeof datos.nombre === 'string' ? datos.nombre.trim() : datos.nombre,
                descripcion: typeof datos.descripcion === 'string' ? datos.descripcion.trim() : datos.descripcion,
                datosHistoricos: typeof datos.datosHistoricos === 'string' ? (datos.datosHistoricos.trim() || null) : datos.datosHistoricos,
                ...(datos.imagenUrl && {imagenUrl: datos.imagenUrl}),
                activo: datos.activo
            }
        });

        res.json(objetoActualizado);
    }
    catch(error){
        console.error("Error al actualizar: ", error);
        res.status(500).json({error: "Hubo un problema al actualizar objeto"});
    }
}

export const deleteObjeto = async (req: Request, res: Response) => {
    try{
        const {id} = req.params;

        // En uso por misiones no se elimina (perdería misiones e historial): se desactiva
        const misiones = await prisma.mision.count({ where: { objetoId: Number(id) } });
        if (misiones > 0) {
            return res.status(409).json({
                error: `Este objeto se usa en ${misiones} misión(es). Desactivalo en vez de eliminarlo.`,
                misiones
            });
        }

        await prisma.objeto.delete({
            where: {
                id: Number(id)
            }
        })
        res.status(204).send();
    }
    catch(error: any){
        if(error.code === 'P2025'){
            return res.status(204).send();
        }
        console.error("Error al borrar: ", error);
        res.status(500).json({error: "Hubo un problema al eliminar el objeto"});
    }
}
