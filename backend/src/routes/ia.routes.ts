import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { evaluarRespuesta } from "../controllers/ia.controller";
import { requireVisitante } from "../middleware/requireVisitante";

const router: ExpressRouter = Router();

// Límite de uso de la IA por visitante (y por IP como respaldo): la cuota
// gratuita de Groq es de 30 req/min y 1000 req/día para todo el proyecto.
const limiteIA = rateLimit({
    windowMs: 60_000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.visitante ? `v:${req.visitante.id}` : `ip:${ipKeyGenerator(req.ip ?? 'anon')}`,
    message: { error: "El Curador está descansando un momento. Probá de nuevo en un minuto." },
});

router.post("/evaluar", requireVisitante, limiteIA, evaluarRespuesta);

export default router;
