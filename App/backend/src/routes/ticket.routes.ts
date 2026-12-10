import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { verifiedLimiter } from "../middleware/rateLimit.middleware.js";
import { listTickets, updateTheTicket } from "../controllers/ticket.controller.js";

const ticketRouter = Router();

ticketRouter.use(requireAuth, verifiedLimiter); //JWT Auth and rate limiting middleware

ticketRouter.get("/list", listTickets);
ticketRouter.patch("/patch/:id", updateTheTicket);

export default ticketRouter;
