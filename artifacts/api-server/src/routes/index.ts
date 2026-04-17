import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import groupsRouter from "./groups";
import locationsRouter from "./locations";
import wavesRouter from "./waves";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(groupsRouter);
router.use(locationsRouter);
router.use(wavesRouter);

export default router;
