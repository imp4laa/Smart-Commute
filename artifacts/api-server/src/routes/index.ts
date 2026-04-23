import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import reportsRouter from "./reports";
import carpoolRouter from "./carpool";
import analyticsRouter from "./analytics";
import transitRouter from "./transit";
import routesRouter from "./routes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(reportsRouter);
router.use(carpoolRouter);
router.use(analyticsRouter);
router.use(transitRouter);
router.use(routesRouter);

export default router;
