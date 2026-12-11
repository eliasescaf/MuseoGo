import {Request, Response} from 'express';
import {prisma} from '../prisma';
import {evaluarInsignias} from '../utils/insignias';
import {signVisitanteToken} from '../utils/auth';
import {esElMismoVisitante} from '../middleware/requireVisitante';

const ALIAS_REGEX = /^[A-Za-z0-9-]{2,30}$/;

export const registrarVisitante = async (req: Request, res: Response) => {
    try{
        const {alias} = req.body;
        if(!alias || typeof alias !== 'string' || alias.trim() === ""){
            return res.status(400).json({message: "El alias es obligatorio"});
        }
        const aliasLimpio = alias.trim();
        if (!ALIAS_REGEX.test(aliasLimpio)) {
            return res.status(400).json({message: "El alias solo puede tener letras, números o guiones (2 a 30 caracteres)"});
        }

        // Comparación sin distinción de mayúsculas: "Qa-visita" y "QA-Visita" son el mismo alias
        let visitante = await prisma.visitante.findFirst({
            where: { alias: { equals: aliasLimpio, mode: 'insensitive' } }
        });

        if(visitante){
            // Re-ingreso desde el mismo teléfono (tiene el token de ese visitante):
            // devolvemos sus datos y un token nuevo. Desde otro teléfono, el alias está en uso.
            if (!esElMismoVisitante(req, visitante.id)) {
                return res.status(409).json({
                    error: "Ese alias ya está en uso. ¿Sos vos? Si ya jugaste desde otro teléfono, pedile al equipo que lo libere o elegí otro alias.",
                    code: "ALIAS_EN_USO"
                });
            }
        } else {
            visitante = await prisma.visitante.create({
                data: { alias: aliasLimpio }
            });
        }

        const token = signVisitanteToken(visitante);
        res.status(200).json({...visitante, token});
    }
    catch(error){
        console.error("Error al registrar visitante: ", error);
        res.status(500).json({error: "Hubo un error al ingresar"});
    }
}

// Resumen de progreso: puntos totales del visitante + caminos completados
export const obtenerProgreso = async (req: Request, res: Response) => {
    try {
        const visitanteId = parseInt(req.params.visitanteId as string);
        if (isNaN(visitanteId)) {
            return res.status(400).json({ error: "ID inválido" });
        }
        if (!esElMismoVisitante(req, visitanteId)) {
            return res.status(403).json({ error: "No podés ver el progreso de otro visitante" });
        }

        const visitante = await prisma.visitante.findUnique({
            where: { id: visitanteId },
            select: { id: true, alias: true, puntosTotales: true, createdAt: true }
        });

        if (!visitante) {
            return res.status(404).json({ error: "Visitante no encontrado" });
        }

        const caminosCompletados = await prisma.caminoCompletado.findMany({
            where: { visitanteId },
            include: { camino: { select: { id: true, nombre: true, descripcion: true, duracion: true } } },
            orderBy: { completadoEn: 'desc' }
        });

        // Tiempo real de la última vuelta completada por camino (del Recorrido, M1)
        const recorridosCompletados = await prisma.recorrido.findMany({
            where: { visitanteId, estado: 'COMPLETADO', fin: { not: null } },
            orderBy: { fin: 'desc' },
            select: { caminoId: true, inicio: true, fin: true }
        });
        const tiempoPorCamino = new Map<number, number>();
        for (const r of recorridosCompletados) {
            if (!tiempoPorCamino.has(r.caminoId) && r.fin) {
                tiempoPorCamino.set(r.caminoId, Math.max(0, Math.round((r.fin.getTime() - r.inicio.getTime()) / 60000)));
            }
        }

        return res.json({
            alias: visitante.alias,
            puntosTotales: visitante.puntosTotales,
            desde: visitante.createdAt,
            caminosCompletados: caminosCompletados.map((c: any) => ({
                caminoId: c.caminoId,
                nombre: c.camino?.nombre ?? 'Camino eliminado',
                descripcion: c.camino?.descripcion ?? null,
                duracion: c.camino?.duracion ?? null,
                tiempoRealMinutos: tiempoPorCamino.get(c.caminoId) ?? null,
                puntosGanados: c.puntosGanados,
                completadoEn: c.completadoEn
            }))
        });
    } catch (error) {
        console.error("Error al obtener progreso: ", error);
        res.status(500).json({ error: "No se pudo obtener el progreso" });
    }
};

// "Borrar mis datos": el visitante elimina su cuenta y su historial (con su token).
export const borrarVisitante = async (req: Request, res: Response) => {
    try {
        const visitanteId = parseInt(req.params.visitanteId as string);
        if (isNaN(visitanteId) || !esElMismoVisitante(req, visitanteId)) {
            return res.status(403).json({ error: "No podés borrar los datos de otro visitante" });
        }

        await prisma.$transaction([
            prisma.salaVisitante.deleteMany({ where: { visitanteId } }),
            prisma.sala.deleteMany({ where: { hostVisitanteId: visitanteId } }),
            prisma.intentoMision.deleteMany({ where: { visitanteId } }),
            prisma.caminoCompletado.deleteMany({ where: { visitanteId } }),
            prisma.insigniaVisitante.deleteMany({ where: { visitanteId } }),
            prisma.visitante.delete({ where: { id: visitanteId } })
        ]);

        res.status(204).send();
    } catch (error) {
        console.error("Error al borrar el visitante: ", error);
        res.status(500).json({ error: "No se pudieron borrar tus datos" });
    }
};

// Avance de un camino para "Continuar": misiones ya resueltas en la vuelta
// actual (desde la última vez que lo completó) y la siguiente a jugar.
// Sin tabla Recorrido todavía (M1): se deriva de los intentos, igual que resultados.
export const obtenerAvanceCamino = async (req: Request, res: Response) => {
    try {
        const visitanteId = parseInt(req.params.visitanteId as string);
        const caminoId = parseInt(req.params.caminoId as string);

        if (isNaN(visitanteId) || isNaN(caminoId)) {
            return res.status(400).json({ error: "IDs inválidos" });
        }
        if (!esElMismoVisitante(req, visitanteId)) {
            return res.status(403).json({ error: "No podés ver el avance de otro visitante" });
        }

        const camino = await prisma.camino.findUnique({
            where: { id: caminoId },
            include: { misiones: { orderBy: { orden: 'asc' }, select: { misionId: true } } }
        });
        if (!camino) {
            return res.status(404).json({ error: "Camino no encontrado" });
        }

        // M1: con recorrido en curso, el avance sale de sus propios intentos
        const recorridoEnCurso = await prisma.recorrido.findFirst({
            where: { visitanteId, caminoId, estado: 'EN_CURSO' },
            orderBy: { createdAt: 'desc' },
            select: { id: true }
        });
        if (recorridoEnCurso) {
            const misionIdsRec = camino.misiones.map((m: any) => m.misionId);
            const correctosRec = await prisma.intentoMision.findMany({
                where: { recorridoId: recorridoEnCurso.id, correcto: true },
                select: { misionId: true },
                distinct: ['misionId']
            });
            const resueltasRecIds = correctosRec.map(c => c.misionId);
            const setRec = new Set(resueltasRecIds);
            const indiceRec = camino.misiones.findIndex((m: any) => !setRec.has(m.misionId));
            return res.json({
                completado: false,
                resueltas: resueltasRecIds,
                resueltasCantidad: resueltasRecIds.length,
                totalMisiones: misionIdsRec.length,
                siguienteMisionId: indiceRec >= 0 ? misionIdsRec[indiceRec] : null,
                siguienteOrden: indiceRec >= 0 ? indiceRec + 1 : null,
            });
        }

        const misionIds = camino.misiones.map(m => m.misionId);
        const sinEmpezar = {
            completado: false,
            resueltas: [] as number[],
            resueltasCantidad: 0,
            totalMisiones: misionIds.length,
            siguienteMisionId: misionIds[0] ?? null,
            siguienteOrden: misionIds.length ? 1 : null,
        };

        // Sin recorrido en curso: solo cuenta el historial de ESTE camino.
        // (Antes se contaban aciertos por misión compartida entre caminos y el
        // "Continuar" aparecía en todos; los intentos sin recorrido son de la era
        // previa a M1 y no se pueden atribuir a un camino puntual.)
        const ultimoRecorrido = await prisma.recorrido.findFirst({
            where: { visitanteId, caminoId },
            orderBy: { createdAt: 'desc' },
            select: { estado: true }
        });
        if (ultimoRecorrido?.estado === 'COMPLETADO') {
            return res.json({ ...sinEmpezar, completado: true });
        }

        const completadoPrevio = await prisma.caminoCompletado.findUnique({
            where: { visitanteId_caminoId: { visitanteId, caminoId } },
            select: { completadoEn: true }
        });
        if (completadoPrevio) {
            return res.json({ ...sinEmpezar, completado: true });
        }

        return res.json(sinEmpezar);
    } catch (error) {
        console.error("Error al obtener el avance del camino:", error);
        return res.status(500).json({ error: "Fallo al obtener el avance" });
    }
};

// Cálculo de resultados de un camino. Con `persistir=false` (GET) solo lee:
// NO marca el camino como completado, NO recalcula puntos guardados ni otorga
// insignias. La escritura ocurre únicamente en finalizarCamino (POST), que
// además verifica que todas las misiones tengan al menos un intento.
const calcularResultados = async (visitanteId: number, caminoId: number, persistir: boolean) => {
        const camino = await prisma.camino.findUnique({
            where: { id: caminoId },
            include: { misiones: { include: { mision: { select: { id: true, puntos: true, titulo: true } } } } }
        });

        if (!camino) {
            return { status: 404 as const, body: { error: "Camino no encontrado" } };
        }

        const misionIds = camino.misiones.map(m => m.misionId);
        const puntosMision = new Map<number, number>(
            camino.misiones.map(m => [m.misionId, m.mision?.puntos ?? 0])
        );

        const completadoPrevio = await prisma.caminoCompletado.findUnique({
            where: { visitanteId_caminoId: { visitanteId, caminoId } },
            select: { completadoEn: true, puntosGanados: true }
        });
        const desdeUltimaVuelta = completadoPrevio?.completadoEn ?? null;

        // M1: si hay recorrido para esta vuelta, sus intentos son la fuente (sin adivinar por ventanas)
        const recorridoActual = await prisma.recorrido.findFirst({
            where: { visitanteId, caminoId },
            orderBy: { createdAt: 'desc' },
            select: { id: true, estado: true }
        });
        const intentosDelRecorrido = recorridoActual
            ? await prisma.intentoMision.findMany({ where: { recorridoId: recorridoActual.id }, orderBy: { createdAt: 'asc' } })
            : [];
        const usarRecorrido = intentosDelRecorrido.length > 0;

        const intentosExitosos = await prisma.intentoMision.findMany({
            where: {
                visitanteId: visitanteId,
                misionId: { in: misionIds },
                correcto: true
            },
            distinct: ['misionId'],
            orderBy: { createdAt: 'desc' }
        });

        const todosLosIntentos = usarRecorrido
            ? intentosDelRecorrido
            : await prisma.intentoMision.findMany({
                where: {
                    visitanteId: visitanteId,
                    misionId: { in: misionIds }
                },
                orderBy: { createdAt: 'asc' }
            });

        // Puntos de la ÚLTIMA respuesta por misión: "Mejorar mi respuesta" reemplaza
        // a la anterior (coherente con lo que muestra la pantalla de la misión).
        // Vale también para parciales: quedarse con un puntaje parcial suma.
        // (Entre vueltas completas del camino manda el mejor total guardado, ver M10 abajo.)
        const ultimoPorMision = new Map<number, (typeof todosLosIntentos)[number]>();
        for (const intento of todosLosIntentos) {
            ultimoPorMision.set(intento.misionId, intento);
        }
        const puntosGanados = [...ultimoPorMision.values()].reduce((sum, intento) => {
            const factorPista = intento.usoPista ? 0.7 : 1;
            return sum + Math.round((puntosMision.get(intento.misionId) ?? 0) * intento.puntaje / 100 * factorPista);
        }, 0);
        const misionesCorrectas = intentosExitosos.length;
        const puntosPosibles = camino.misiones.reduce((sum, m) => sum + (m.mision?.puntos ?? 0), 0);

        const intentosDeLaVuelta = usarRecorrido
            ? intentosDelRecorrido
            : desdeUltimaVuelta
                ? todosLosIntentos.filter(i => i.createdAt > desdeUltimaVuelta)
                : todosLosIntentos;
        const correctosEnVuelta = new Set(
            intentosDeLaVuelta.filter(i => i.correcto).map(i => i.misionId)
        );
        const esRevisita = !!completadoPrevio && intentosDeLaVuelta.length === 0;
        const vueltaIncompleta = !!completadoPrevio && !esRevisita && correctosEnVuelta.size < misionIds.length;
        const usarGuardados = usarRecorrido ? false : !!completadoPrevio && (esRevisita || vueltaIncompleta);
        const intentosParaResumen = usarGuardados || intentosDeLaVuelta.length === 0
            ? todosLosIntentos
            : intentosDeLaVuelta;

        const pistasUsadas = intentosParaResumen.filter(i => i.usoPista).length;
        const intentosFallidos = intentosParaResumen.filter(i => !i.correcto).length;
        const primerIntentoPorMision = new Map<number, (typeof intentosParaResumen)[number]>();
        for (const intento of intentosParaResumen) {
            if (!primerIntentoPorMision.has(intento.misionId)) {
                primerIntentoPorMision.set(intento.misionId, intento);
            }
        }
        const misionesPerfectas = [...primerIntentoPorMision.values()]
            .filter(i => i.correcto && i.puntaje >= 70).length;

        const desbloqueados = await prisma.camino.findMany({
            where: { caminoRequeridoId: caminoId, activo: true },
            select: { id: true, nombre: true, descripcion: true, duracion: true }
        });

        // Escritura: solo al finalizar (POST), nunca en el GET de resultados
        if (persistir && !usarGuardados) {
            // Cerrar el recorrido en curso de esta vuelta, si existe (M1)
            const recorridoEnCurso = await prisma.recorrido.findFirst({
                where: { visitanteId, caminoId, estado: 'EN_CURSO' },
                orderBy: { createdAt: 'desc' },
                select: { id: true },
            });
            if (recorridoEnCurso) {
                await prisma.recorrido.update({
                    where: { id: recorridoEnCurso.id },
                    data: { estado: 'COMPLETADO', fin: new Date() },
                });
            }
            await prisma.caminoCompletado.upsert({
                where: {
                    visitanteId_caminoId: { visitanteId, caminoId }
                },
                update: {
                    // Regla de repetición (M10): se conserva la mejor vuelta,
                    // repetir nunca baja el puntaje guardado del camino
                    puntosGanados: Math.max(completadoPrevio?.puntosGanados ?? 0, puntosGanados),
                    completadoEn: new Date()
                },
                create: {
                    visitanteId,
                    caminoId,
                    puntosGanados
                }
            });
        }

        const todosLosCaminos = await prisma.caminoCompletado.findMany({
            where: { visitanteId }
        });

        const puntosTotales = todosLosCaminos.reduce((sum, c) => sum + c.puntosGanados, 0);

        if (persistir) {
            await prisma.visitante.update({
                where: { id: visitanteId },
                data: { puntosTotales }
            });
        }

        const insigniasNuevas = persistir
            ? await evaluarInsignias(visitanteId, caminoId, {
                pistasUsadas,
                intentosFallidos,
                misionesPerfectas,
                totalMisiones: misionIds.length
            })
            : [];

        const puntosGanadosMostrados = usarGuardados && completadoPrevio
            ? completadoPrevio.puntosGanados
            : Math.max(completadoPrevio?.puntosGanados ?? 0, puntosGanados);

        const insigniasDelCamino = await prisma.insigniaVisitante.findMany({
            where: { visitanteId, caminoId },
            include: { insignia: { select: { id: true, nombre: true, descripcion: true } } },
            orderBy: { otorgadaEn: 'asc' }
        });
        const insigniasObtenidas = insigniasDelCamino.map(o => o.insignia);

        return {
            status: 200 as const,
            body: {
                camino: { titulo: camino.nombre },
                puntosGanados: puntosGanadosMostrados,
                puntosPosibles,
                misionesCorrectas,
                totalMisiones: misionIds.length,
                puntosTotalesHistoricos: puntosTotales,
                estadisticas: {
                    pistasUsadas,
                    intentosFallidos,
                    misionesPerfectas
                },
                insigniasObtenidas,
                insigniasNuevas,
                desbloqueados
            }
        };
};

export const obtenerResultadosCamino = async (req: Request, res: Response) => {
    try {
        const visitanteId = parseInt(req.params.visitanteId as string);
        const caminoId = parseInt(req.params.caminoId as string);

        if (isNaN(visitanteId) || isNaN(caminoId)) {
            return res.status(400).json({ error: "IDs inválidos" });
        }
        if (!esElMismoVisitante(req, visitanteId)) {
            return res.status(403).json({ error: "No podés ver los resultados de otro visitante" });
        }

        const { status, body } = await calcularResultados(visitanteId, caminoId, false);
        return res.status(status).json(body);

    } catch (error) {
        console.error("Error al calcular resultados:", error);
        return res.status(500).json({ error: "Fallo al procesar resultados" });
    }
};

// POST /visitantes/:visitanteId/caminos/:caminoId/finalizar
// Único punto que escribe: exige que todas las misiones del camino tengan
// al menos un intento, recién entonces marca completado y otorga insignias.
export const finalizarCamino = async (req: Request, res: Response) => {
    try {
        const visitanteId = parseInt(req.params.visitanteId as string);
        const caminoId = parseInt(req.params.caminoId as string);

        if (isNaN(visitanteId) || isNaN(caminoId)) {
            return res.status(400).json({ error: "IDs inválidos" });
        }
        if (!esElMismoVisitante(req, visitanteId)) {
            return res.status(403).json({ error: "No podés finalizar el camino de otro visitante" });
        }

        const caminoMisiones = await prisma.caminoMision.findMany({
            where: { caminoId },
            include: { mision: { select: { id: true, titulo: true } } }
        });
        if (caminoMisiones.length === 0) {
            return res.status(404).json({ error: "Camino no encontrado o sin misiones" });
        }

        const misionIds = caminoMisiones.map(m => m.misionId);
        // M1: con recorrido en curso, las misiones con intento son las de ese recorrido
        const recorridoEnCurso = await prisma.recorrido.findFirst({
            where: { visitanteId, caminoId, estado: 'EN_CURSO' },
            orderBy: { createdAt: 'desc' },
            select: { id: true }
        });
        const intentos = recorridoEnCurso
            ? await prisma.intentoMision.findMany({
                where: { recorridoId: recorridoEnCurso.id },
                select: { misionId: true },
                distinct: ['misionId']
            })
            : await prisma.intentoMision.findMany({
                where: { visitanteId, misionId: { in: misionIds } },
                select: { misionId: true },
                distinct: ['misionId']
            });
        const conIntento = new Set(intentos.map(i => i.misionId));
        const faltantes = caminoMisiones
            .filter(m => !conIntento.has(m.misionId))
            .map(m => ({ id: m.misionId, titulo: m.mision?.titulo ?? `#${m.misionId}` }));

        if (faltantes.length > 0) {
            return res.status(409).json({
                error: "Todavía no resolviste todas las misiones del camino",
                faltantes
            });
        }

        const { status, body } = await calcularResultados(visitanteId, caminoId, true);
        return res.status(status).json(body);

    } catch (error) {
        console.error("Error al finalizar el camino:", error);
        return res.status(500).json({ error: "Fallo al finalizar el camino" });
    }
};
