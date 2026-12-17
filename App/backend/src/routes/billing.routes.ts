import { getBilling, createCheckoutSession, createBillingPortalSession } from "../controllers/billing.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { verifiedLimiter } from "../middleware/rateLimit.middleware.js";

import { Router } from "express";

const billingRouter = Router();

billingRouter.use(requireAuth, verifiedLimiter); //JWT Auth and rate limiting middleware

billingRouter.post("/checkout", createCheckoutSession);
billingRouter.post("/portal", createBillingPortalSession);
billingRouter.get("/subscription", getBilling);

export default billingRouter;
