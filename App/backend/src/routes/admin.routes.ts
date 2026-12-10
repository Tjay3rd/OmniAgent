import { Router } from "express";
import {
	tenantRegistrationHandler,
	loginHandler,
	handleTokenRefresh,
	handleLogout,
} from "../controllers/auth.controller.js";
import User from "../models/user.model.js";
// Import your custom middleware layers
import { validate } from "../middleware/validation.middleware.js";
import { requireAuth, restrictTo } from "../middleware/auth.middleware.js";
import { verifiedLimiter } from "../middleware/rateLimit.middleware.js";
// Import your schemas (adjust paths to match your file naming)
import { registrationSchema, loginSchema, acceptInviteSchema, createInviteSchema } from "../validation/auth.zod.js";
import { acceptInviteHandler, createInviteHandler } from "../controllers/invite.controller.js";

const adminRouter = Router();

// --- PUBLIC AUTHENTICATION ENDPOINTS (With Zod Validation) ---
adminRouter.post("/register", validate(registrationSchema), tenantRegistrationHandler);
adminRouter.post("/login", validate(loginSchema), loginHandler(User));
adminRouter.post("/invite/accept", validate(acceptInviteSchema), acceptInviteHandler);
adminRouter.post("/refresh", handleTokenRefresh);
adminRouter.post("/logout", handleLogout);

// --- PROTECTED WORKSPACE MANAGEMENT ENDPOINTS ---
adminRouter.use(requireAuth, verifiedLimiter); // Apply JWT Auth and rate limiting middleware to all subsequent routes

// Only an 'owner' can invite agents/admins and these can in turn adjust settings, and the body payload must pass Zod validation
adminRouter.post("/invite/create", restrictTo("owner"), validate(createInviteSchema), createInviteHandler);

export default adminRouter;
