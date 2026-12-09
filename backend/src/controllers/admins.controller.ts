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

// Indicadores del panel: visitantes de hoy, caminos activos y la misión con más fallos (solo admin)
export const getStatsAdmin = async (req: Request, res: Response) => {
    try {
        const inicioHoy = new Date();
        inicioHoy.setHours(0, 0, 0, 0);

        const [visitantesHoy, caminosActivos, intentosPorMision] = await Promise.all([
            prisma.visitante.count({ where: { createdAt: { gte: inicioHoy } } }),
            prisma.camino.count({ where: { activo: true } }),
            prisma.intentoMision.groupBy({
                by: ['misionId'],
                where: { correcto: false },
                _count: { _all: true },
                orderBy: { _count: { misionId: 'desc' } },
                take: 1
            })
        ]);

        let misionConMasFallos: { titulo: string; fallos: number } | null = null;
        if (intentosPorMision.length > 0) {
            const mision = await prisma.mision.findUnique({
                where: { id: intentosPorMision[0].misionId },
                select: { titulo: true }
            });
            misionConMasFallos = {
                titulo: mision?.titulo ?? 'Misión eliminada',
                fallos: intentosPorMision[0]._count._all
            };
        }

        res.json({ visitantesHoy, caminosActivos, misionConMasFallos });
    } catch (error) {
        console.error("Error al obtener estadísticas del admin: ", error);
        res.status(500).json({ error: "Hubo un error al obtener las estadísticas" });
    }
}