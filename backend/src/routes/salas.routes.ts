import {Router} from "express";
import type { Router as ExpressRouter } from "express";
import {crearSala, unirseSala, getSalaActiva, getSala, iniciarSala, finalizarSala, abandonarSala} from "../controllers/salas.controller";
import {requireVisitante} from "../middleware/requireVisitante";

const router: ExpressRouter = Router();

// Todas las operaciones de sala exigen la sesión del visitante (token propio):
// el servidor identifica al jugador desde el token, no desde el cuerpo.
router.post('/', requireVisitante, crearSala);
router.post('/unirse', requireVisitante, unirseSala);
router.get('/activa/:visitanteId', requireVisitante, getSalaActiva);
router.get('/:id', requireVisitante, getSala);
router.post('/:id/iniciar', requireVisitante, iniciarSala);
router.post('/:id/finalizar', requireVisitante, finalizarSala);
router.post('/:id/abandonar', requireVisitante, abandonarSala);

export default router;
