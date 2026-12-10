import {Request, Response} from 'express';
import {prisma} from '../prisma'
import bcrypt from 'bcrypt';
import {signAdminToken} from '../utils/auth';

export const loginAdmin = async (req: Request, res: Response) => {
    try{
        const {identificador, password} = req.body;
        if(!identificador || identificador.trim() === "" || !password || password.trim() === ""){
            return res.status(400).json({message: "La credencial y password son obligatorias"});
        }

        let admin = await prisma.administrador.findFirst({
            where: {
                OR: [
                    {nombre: identificador.trim()},
                    {email: identificador.trim()}
                ],
            }
        });

        if(!admin){
            return res.status(401).json({error: "Credenciales incorrectas"});
        }

        const passwordMatch = await bcrypt.compare(password.trim(), admin.password);
        if(!passwordMatch){
            return res.status(401).json({error: "Credenciales incorrectas"});
        }

        const token = signAdminToken(admin);

        res.status(200).json({
            id: admin.id,
            nombre: admin.nombre,
            email: admin.email,
            token
        });


    }catch(error){
        console.error("Error al loguear admin: ", error);
        res.status(500).json({error: "Hubo un error al ingresar"});
    }
}

// Estadísticas para el museo (idea del informe): qué misiones fallan más,
// qué caminos se completan más y el puntaje promedio de los intentos.
export const getEstadisticasMuseo = async (req: Request, res: Response) => {
    try {
        const [fallosPorMision, totalesPorMision, completadosPorCamino, promedio] = await Promise.all([
            prisma.intentoMision.groupBy({
                by: ['misionId'],
                where: { correcto: false },
                _count: { _all: true },
                orderBy: { _count: { misionId: 'desc' } },
                take: 5
            }),
            prisma.intentoMision.groupBy({
                by: ['misionId'],
                _count: { _all: true }
            }),
            prisma.caminoCompletado.groupBy({
                by: ['caminoId'],
                _count: { _all: true },
                orderBy: { _count: { caminoId: 'desc' } },
                take: 5
            }),
            prisma.intentoMision.aggregate({ _avg: { puntaje: true } })
        ]);

        const totales = new Map(totalesPorMision.map(t => [t.misionId, t._count._all]));
        const idsMisiones = fallosPorMision.map(f => f.misionId);
        const misiones = idsMisiones.length
            ? await prisma.mision.findMany({ where: { id: { in: idsMisiones } }, select: { id: true, titulo: true } })
            : [];
        const titulos = new Map(misiones.map(m => [m.id, m.titulo]));

        const idsCaminos = completadosPorCamino.map(c => c.caminoId);
        const caminos = idsCaminos.length
            ? await prisma.camino.findMany({ where: { id: { in: idsCaminos } }, select: { id: true, nombre: true } })
            : [];
        const nombres = new Map(caminos.map(c => [c.id, c.nombre]));

        res.json({
            puntajePromedio: promedio._avg.puntaje !== null ? Math.round(promedio._avg.puntaje) : null,
            misionesConMasFallos: fallosPorMision.map(f => {
                const total = totales.get(f.misionId) ?? 0;
                return {
                    misionId: f.misionId,
                    titulo: titulos.get(f.misionId) ?? 'Misión eliminada',
                    intentosFallidos: f._count._all,
                    intentosTotales: total,
                    porcentajeFallo: total > 0 ? Math.round((f._count._all / total) * 100) : 0
                };
            }),
            caminosMasCompletados: completadosPorCamino.map(c => ({
                caminoId: c.caminoId,
                nombre: nombres.get(c.caminoId) ?? 'Camino eliminado',
                completados: c._count._all
            }))
        });
    } catch (error) {
        console.error("Error al obtener estadísticas del museo: ", error);
        res.status(500).json({ error: "Hubo un error al obtener las estadísticas" });
    }
}

