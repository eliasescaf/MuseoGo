import {Router} from 'express';
import type { Router as ExpressRouter } from 'express';
import { getMisiones, createMision, updateMision, deleteMision, getMisionById, getMisionAdminById, registrarPistaUsada } from '../controllers/misiones.controller';
import {requireAdmin} from '../middleware/requireAdmin';
import {requireVisitante} from '../middleware/requireVisitante';

const router: ExpressRouter = Router();

router.get('/', getMisiones);
router.post('/', requireAdmin, createMision);
router.put('/:id', requireAdmin, updateMision);
router.delete('/:id', requireAdmin, deleteMision);
// Lectura completa (incluye respuestaCorrecta) solo para el panel admin
router.get('/:id/admin', requireAdmin, getMisionAdminById);
router.post('/:id/pista', requireVisitante, registrarPistaUsada);
router.get('/:id', getMisionById);

export default router;
