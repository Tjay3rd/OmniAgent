import { type Request, type Response, type NextFunction } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { TICKET_PRIORITIES, TICKET_STATUSES } from "omni-shared";
import { isDuplicateKeyError, listActiveTickets, updateTicket } from "../services/ticket.service.js";
import { emitTicketUpdated } from "../events/dashboard-events.js";

class ticketError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

const getTenantId = (req: Request): string => {
	const tenantId = req.user?.tenantId;
	if (!tenantId) {
		throw new ticketError(401, "Unauthorized: tenantId not found in request");
	}
	return tenantId;
};

const ticketPatchSchema = z
	.object({
		status: z.enum(TICKET_STATUSES).optional(),
		priority: z.enum(TICKET_PRIORITIES).optional(),
		assignedTo: z.string().nullable().optional(),
	})
	.refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const listTickets = async (req: Request, res: Response, next: NextFunction) => {
	try {
		res.json(await listActiveTickets(getTenantId(req)));
	} catch (err) {
		if (err instanceof ticketError) {
			return res.status(err.status).json({ error: err.message });
		}
		next(err);
	}
};

export const updateTheTicket = async (req: Request, res: Response, next: NextFunction) => {
	try {
		const ticketId = String(req.params.id);
		if (!Types.ObjectId.isValid(ticketId)) {
			return res.status(400).json({ error: "Invalid ticket id" });
		}

		const parsed = ticketPatchSchema.safeParse(req.body);
		if (!parsed.success) {
			return res.status(400).json({ error: z.treeifyError(parsed.error) });
		}

		const tenantId = getTenantId(req);
		const ticket = await updateTicket(tenantId, ticketId, parsed.data);
		if (!ticket) {
			return res.status(404).json({ error: "Ticket not found" });
		}

		emitTicketUpdated({
			tenantId,
			payload: {
				ticketId: ticket._id.toString(),
				conversationId: ticket.conversationId.toString(),
				status: ticket.status,
				priority: ticket.priority,
			},
		});

		res.json(ticket);
	} catch (err) {
		// Reopening while another ticket is open for the same chat
		if (isDuplicateKeyError(err)) {
			return res.status(409).json({ error: "Conversation already has an open ticket" });
		}
		next(err);
	}
};
