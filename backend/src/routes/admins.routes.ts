import {Router} from 'express';
import type { Router as ExpressRouter } from 'express';
import { loginAdmin, getEstadisticasMuseo } from '../controllers/admins.controller';
import { requireAdmin } from '../middleware/requireAdmin';

const router: ExpressRouter = Router();

router.post('/login', loginAdmin);
router.get('/estadisticas', requireAdmin, getEstadisticasMuseo);

export default router;
