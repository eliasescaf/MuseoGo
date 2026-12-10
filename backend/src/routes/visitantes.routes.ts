import {Router} from 'express';
import type { Router as ExpressRouter } from 'express';
import { registrarVisitante, obtenerProgreso, obtenerResultadosCamino, obtenerAvanceCamino, finalizarCamino, borrarVisitante } from '../controllers/visitantes.controller';
import { optionalVisitante, requireVisitante } from '../middleware/requireVisitante';

const router: ExpressRouter = Router();

// Registro por alias: público, pero devuelve el token propio del visitante.
// Si el alias ya existe y no hay token de ese visitante, responde 409.
router.post("/", optionalVisitante, registrarVisitante);
router.delete("/:visitanteId", requireVisitante, borrarVisitante);
router.get("/:visitanteId/progreso", requireVisitante, obtenerProgreso);
router.get("/:visitanteId/caminos/:caminoId/avance", requireVisitante, obtenerAvanceCamino);
router.post("/:visitanteId/caminos/:caminoId/finalizar", requireVisitante, finalizarCamino);
router.get("/:visitanteId/caminos/:caminoId/resultados", requireVisitante, obtenerResultadosCamino);

export default router;
