import {Router} from "express";
import type { Router as ExpressRouter } from "express";
import {getConfiguracion, setConfiguracion} from "../controllers/configuracion.controller";
import {requireAdmin} from "../middleware/requireAdmin";

const router: ExpressRouter = Router();

router.get('/', getConfiguracion);
router.get('/:clave', getConfiguracion);
router.put('/', requireAdmin, setConfiguracion);

export default router;
