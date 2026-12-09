import {Router} from "express";
import type { Router as ExpressRouter } from "express";
import {getInsignias, createInsignia, updateInsignia, deleteInsignia, getTiposInsignia, getInsigniasVisitante} from "../controllers/insignias.controller";
import {requireAdmin} from "../middleware/requireAdmin";

const router: ExpressRouter = Router();

router.get('/', getInsignias);
router.post('/', requireAdmin, createInsignia);
router.put('/:id', requireAdmin, updateInsignia);
router.delete('/:id', requireAdmin, deleteInsignia);
router.get('/tipos', getTiposInsignia);
router.get('/visitante/:visitanteId', getInsigniasVisitante);

export default router;
