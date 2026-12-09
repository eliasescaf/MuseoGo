import {Router} from 'express';
import type { Router as ExpressRouter } from 'express';
import { loginAdmin, getStatsAdmin } from '../controllers/admins.controller';
import { requireAdmin } from '../middleware/requireAdmin';

const router: ExpressRouter = Router();

router.post('/login', loginAdmin);
router.get('/stats', requireAdmin, getStatsAdmin);

export default router;
