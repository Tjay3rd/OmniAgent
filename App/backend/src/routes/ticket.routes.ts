import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { listTickets, updateTheTicket } from "../controllers/ticket.controller.js";

const ticketRouter = Router();

ticketRouter.get("/", requireAuth, listTickets);

ticketRouter.patch("/:id", requireAuth, updateTheTicket);

export default ticketRouter;
