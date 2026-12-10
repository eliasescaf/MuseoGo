import { Request, Response } from "express";
import { prisma } from "../prisma";
import { evaluarRespuestaAbierta, modeloActual, umbralAprobacion, VERSION_PROMPT } from "../ai/evaluador";

const TIPOS_RESPUESTA_ABIERTA = new Set(["EXPLICACION", "ACERTIJO"]);
const MAX_CARACTERES_RESPUESTA = 1500;
// Trivia y respuesta abierta: 2 intentos por misión (el segundo vale la mitad
// en la trivia; en la abierta permite mejorar con la devolución a la vista).
const MAX_INTENTOS = 2;

type ResultadoIntento = {
    puntaje: number;
    correcto: boolean;
    feedback: string;
    evaluadoPorIA: boolean;
};

export const evaluarRespuesta = async (req: Request, res: Response) => {
    try {
        // El visitante sale del token (requireVisitante), nunca del cuerpo
        const visitanteAutenticado = req.visitante;
        if (!visitanteAutenticado) {
            return res.status(401).json({ error: "No autorizado: se requiere la sesión del visitante" });
        }
        const visitanteNumerico = visitanteAutenticado.id;

        const { misionId, respuesta, caminoId, salaId } = req.body ?? {};

        const misionNumerica = Number(misionId);
        const textoRespuesta = typeof respuesta === "string" ? respuesta.trim() : "";
        // usoPista ya no se toma del cuerpo: se busca el registro del servidor (abajo)

        if (!Number.isInteger(misionNumerica) || misionNumerica <= 0) {
            return res.status(400).json({ error: "El misionId no es válido" });
        }

        if (!textoRespuesta) {
            return res.status(400).json({ error: "La respuesta es obligatoria" });
        }

        if (textoRespuesta.length > MAX_CARACTERES_RESPUESTA) {
            return res.status(400).json({
                error: `La respuesta no puede superar los ${MAX_CARACTERES_RESPUESTA} caracteres`,
            });
        }

        const mision = await prisma.mision.findUnique({
            where: { id: misionNumerica },
            include: { objeto: true },
        });

        if (!mision) {
            return res.status(404).json({ error: "Misión no encontrada" });
        }

        if (!mision.activo) {
            return res.status(400).json({ error: "La misión está desactivada" });
        }

        // Intentos de la vuelta actual: los anteriores al último acierto no cuentan.
        // Así, repetir un camino ya completado vuelve a tener sus 2 intentos
        // en la trivia/respuesta abierta en vez de quedar bloqueado de por vida.
        const ultimoCorrecto = await prisma.intentoMision.findFirst({
            where: {
                visitanteId: visitanteNumerico,
                misionId: misionNumerica,
                correcto: true,
            },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
        });
        const intentosPrevios = await prisma.intentoMision.count({
            where: {
                visitanteId: visitanteNumerico,
                misionId: misionNumerica,
                ...(ultimoCorrecto ? { createdAt: { gt: ultimoCorrecto.createdAt } } : {}),
            },
        });

        // La pista cuenta solo si quedó registrada en el servidor para esta vuelta (S6)
        const pistaRegistrada = await prisma.pistaUsada.findFirst({
            where: {
                visitanteId: visitanteNumerico,
                misionId: misionNumerica,
                ...(ultimoCorrecto ? { createdAt: { gt: ultimoCorrecto.createdAt } } : {}),
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
        });
        const usoPistaBool = pistaRegistrada !== null;

        // Sin corte duro por intentos: rechazar acá bloqueaba la misión para siempre
        // (la ventana solo se reinicia con un acierto, que nunca llegaba). El límite
        // de 2 intentos lo aplica la UI (avanza al segundo); por API sigue evaluando
        // y el abuso lo frena el rate-limit de la ruta. MAX_INTENTOS queda como
        // referencia de la ventana para el puntaje de la trivia (ver evaluarTrivia).
        void MAX_INTENTOS;

        let resultado: ResultadoIntento;
        let latenciaMs: number | null = null;

        if (mision.tipo === "QR_OBJETO") {
            resultado = evaluarQR(mision.objeto, mision.objetoId, textoRespuesta);
        } else if (TIPOS_RESPUESTA_ABIERTA.has(mision.tipo)) {
            const contextoObjeto = [
                mision.objeto?.nombre
                    ? `Objeto: ${mision.objeto.nombre}`
                    : null,
                mision.objeto?.descripcion,
                mision.objeto?.datosHistoricos,
            ]
                .filter(Boolean)
                .join("\n");

            const entrada = {
                titulo: mision.titulo,
                consigna: mision.descripcion ?? "",
                respuestaEsperada: mision.respuestaCorrecta ?? "",
                contextoObjeto,
                respuestaVisitante: textoRespuesta,
            };
            const inicio = Date.now();
            resultado = await evaluarRespuestaAbierta(entrada);
            latenciaMs = Date.now() - inicio;
        } else if (mision.tipo === "TRIVIA") {
            resultado = evaluarTrivia(mision, textoRespuesta, intentosPrevios);
        } else {
            return res.status(400).json({
                error: "Este tipo de misión no se evalúa con una respuesta de texto",
            });
        }

        // Recorrido (M1): si la app indica el camino, el intento queda etiquetado
        // con la vuelta en curso (se crea al primer intento de la vuelta).
        let recorridoId: number | null = null;
        const caminoNumerico = Number(caminoId);
        if (Number.isInteger(caminoNumerico) && caminoNumerico > 0) {
            const caminoExiste = await prisma.camino.findUnique({ where: { id: caminoNumerico }, select: { id: true } });
            if (caminoExiste) {
                const salaNumerica = Number(salaId);
                const salaValida = Number.isInteger(salaNumerica) && salaNumerica > 0
                    ? await prisma.sala.findUnique({ where: { id: salaNumerica }, select: { id: true } })
                    : null;
                const recorridoPrevio = await prisma.recorrido.findFirst({
                    where: { visitanteId: visitanteNumerico, caminoId: caminoNumerico, estado: 'EN_CURSO' },
                    orderBy: { createdAt: 'desc' },
                    select: { id: true, salaId: true },
                });
                let recorrido = recorridoPrevio;
                if (recorrido && salaValida && !recorrido.salaId) {
                    recorrido = await prisma.recorrido.update({
                        where: { id: recorrido.id },
                        data: { salaId: salaValida.id },
                        select: { id: true, salaId: true },
                    });
                }
                if (!recorrido) {
                    recorrido = await prisma.recorrido.create({
                        data: {
                            visitanteId: visitanteNumerico,
                            caminoId: caminoNumerico,
                            salaId: salaValida?.id ?? null,
                        },
                        select: { id: true, salaId: true },
                    });
                }
                recorridoId = recorrido.id;
            }
        }

        const intento = await prisma.intentoMision.create({
            data: {
                visitanteId: visitanteNumerico,
                misionId: misionNumerica,
                recorridoId,
                respuesta: textoRespuesta,
                puntaje: resultado.puntaje,
                correcto: resultado.correcto,
                feedback: resultado.feedback,
                evaluadoPorIA: resultado.evaluadoPorIA,
                usoPista: usoPistaBool,
                intentoNumero: intentosPrevios + 1,
                modeloIA: resultado.evaluadoPorIA ? modeloActual() : null,
                versionPrompt: resultado.evaluadoPorIA ? VERSION_PROMPT : null,
                latenciaMs: resultado.evaluadoPorIA ? latenciaMs : null,
            },
        });

        // Los puntos los calcula el servidor (mismo criterio que el resumen):
        // puntaje 0-100 sobre los puntos de la misión, con penalización del 30% por pista.
        const puntos = Math.round((mision.puntos * intento.puntaje) / 100 * (usoPistaBool ? 0.7 : 1));
        const estado = intento.correcto ? 'CORRECTO' : intento.puntaje > 0 ? 'PARCIAL' : 'INCORRECTO';

        return res.json({
            intentoId: intento.id,
            intentoNumero: intento.intentoNumero,
            puntaje: intento.puntaje,
            correcto: intento.correcto,
            estado,
            puntos,
            feedback: intento.feedback,
            evaluadoPorIA: intento.evaluadoPorIA,
            usoPista: intento.usoPista,
        });
    } catch (error) {
        console.error("Error al evaluar la respuesta:", error);
        return res.status(500).json({ error: "No se pudo evaluar la respuesta" });
    }
};

function evaluarQR(
    objeto: { codigoQr: string | null } | null,
    objetoId: number | null,
    lecturaQR: string
): ResultadoIntento {
    const codigoEsperado = (objeto?.codigoQr ?? "").trim().toUpperCase();
    const leido = (lecturaQR || "").trim().toUpperCase();
    const idObjeto = objetoId?.toString();

    const correcto =
        (!!codigoEsperado && leido === codigoEsperado) ||
        (!!codigoEsperado && leido.includes(codigoEsperado)) ||
        (!!idObjeto && leido === idObjeto) ||
        (!!idObjeto && new RegExp(`(id=|/objeto/)${idObjeto}($|[^0-9])`).test(lecturaQR));

    return {
        puntaje: correcto ? 100 : 0,
        correcto,
        feedback: correcto
            ? "¡Encontraste el objeto! Escaneaste la pieza correcta."
            : "Ese no es el código correcto. Revisá el objeto y volvé a escanear.",
        evaluadoPorIA: false,
    };
}

function evaluarTrivia(
    mision: { respuestaCorrecta: string | null; opciones: unknown },
    respuestaVisitante: string,
    intentosPrevios: number
): ResultadoIntento {
    let respuesta = respuestaVisitante;
    const indice = Number(respuestaVisitante);

    if (Number.isInteger(indice) && mision.opciones) {
        // Columna Json: ya llega como array (se tolera texto JSON heredado)
        let opciones: unknown = mision.opciones;
        if (typeof opciones === 'string') {
            try { opciones = JSON.parse(opciones); } catch { opciones = null; }
        }
        if (Array.isArray(opciones) && typeof opciones[indice] === "string") {
            respuesta = opciones[indice];
        }
    }

    const esperada = normalizarOpcion(mision.respuestaCorrecta ?? "");
    const recibida = normalizarOpcion(respuesta);
    const correcto = esperada.length > 0 && esperada === recibida;
    const intentoNumero = intentosPrevios + 1;

    let feedback = "";
    if (correcto) {
        feedback = intentoNumero === 1
            ? "¡Correcto! Avanzá con la próxima misión."
            : "¡Correcto! Era tu segunda oportunidad: vale la mitad de los puntos.";
    } else if (intentoNumero < MAX_INTENTOS) {
        // Todavía queda un intento: no revelar la respuesta correcta
        feedback = "¡Casi! Esa no es. Tenés un intento más, que vale la mitad de los puntos.";
    } else {
        feedback = `Esa opción no es correcta. La respuesta correcta es: "${mision.respuestaCorrecta}"`;
    }

    return {
        // Segundo intento correcto: puntaje 50 (la mitad de los puntos)
        puntaje: correcto ? (intentoNumero === 1 ? 100 : 50) : 0,
        correcto,
        feedback,
        evaluadoPorIA: false,
    };
}

function normalizarOpcion(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}
