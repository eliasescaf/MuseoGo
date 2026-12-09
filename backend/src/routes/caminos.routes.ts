import {Router} from "express";
import type { Router as ExpressRouter } from "express";
import {getCaminos, createCamino, updateCamino, deleteCamino, getCaminoById, duplicarCamino} from "../controllers/caminos.controller";
import {requireAdmin} from "../middleware/requireAdmin";

const router: ExpressRouter = Router();

router.get('/', getCaminos);
router.post('/', requireAdmin, createCamino);
router.post('/:id/duplicar', requireAdmin, duplicarCamino);
router.put('/:id', requireAdmin, updateCamino);
router.delete('/:id', requireAdmin, deleteCamino);
router.get('/:id', getCaminoById);

export default router;
