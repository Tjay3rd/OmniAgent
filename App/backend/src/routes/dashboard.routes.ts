import { Router } from "express";
import {
	getWorkspaceConversations,
	closeConversation,
	humanTakeoverHandler,
} from "../controllers/dashboard.controller.js";
// Import your custom middleware layers
import { requireAuth, restrictTo } from "../middleware/auth.middleware.js";
import { verifiedLimiter } from "../middleware/rateLimit.middleware.js";
//import { extractSubdomain } from "../middleware/subdomain.middleware.js";

const dashboardRouter = Router();

// Global-route middleware for all dashboard routes
dashboardRouter.use(requireAuth, verifiedLimiter);
dashboardRouter.use(restrictTo("owner", "admin", "agent"));

// Owners, admins and agents can view the active conversation timelines within their active tenant container
dashboardRouter.get("/conversations", getWorkspaceConversations);

dashboardRouter.patch("/conversations/:conversationId/takeover", humanTakeoverHandler);

// Owners, admins and agents can archive resolved tickets
dashboardRouter.patch("/conversations/:conversationId/close", closeConversation);

// agents can configure their AI settings

export default dashboardRouter;
