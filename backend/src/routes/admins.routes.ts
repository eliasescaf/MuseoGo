import {Router} from 'express';
import type { Router as ExpressRouter } from 'express';
import { loginAdmin, getEstadisticasMuseo, crearAdministrador } from '../controllers/admins.controller';
import { requireAdmin } from '../middleware/requireAdmin';

const router: ExpressRouter = Router();

router.post('/login', loginAdmin);
router.post('/', requireAdmin, crearAdministrador);
router.get('/estadisticas', requireAdmin, getEstadisticasMuseo);

export default router;
