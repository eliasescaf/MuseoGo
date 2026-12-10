import {Router} from "express";
import type { Router as ExpressRouter } from "express";
import { getObjetos, createObjeto, updateObjeto, deleteObjeto, getObjetoById, crearUrlFirmadaSubida, borrarFoto } from "../controllers/objetos.controller";
import {requireAdmin} from "../middleware/requireAdmin";

const router: ExpressRouter = Router();

router.get('/', getObjetos);
router.post('/', requireAdmin, createObjeto);
router.put('/:id', requireAdmin, updateObjeto);
router.post('/firmar-subida', requireAdmin, crearUrlFirmadaSubida);
router.delete('/foto', requireAdmin, borrarFoto);
router.delete('/:id', requireAdmin, deleteObjeto);
router.get('/:id', getObjetoById);

export default router;
