import { Types } from "mongoose";
import { OPEN_STATUSES, PRIORITY_RANK, type TicketCategory, type TicketPriority, type TicketStatus } from "omni-shared";
import { Ticket, TicketCounter } from "../models/ticket.model.js";

export interface CreateTicketInput {
	tenantId: string;
	conversationId: string;
	subject: string;
	summary: string;
	category: TicketCategory;
	priority: TicketPriority;
	handoffReason?: string;
	customer?: { name?: string; email?: string; plan?: string };
	createdBy: "ai" | "agent";
}

export function isDuplicateKeyError(err: unknown): boolean {
	return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

export async function createTicket(input: CreateTicketInput) {
	const tenantId = new Types.ObjectId(input.tenantId);
	const conversationId = new Types.ObjectId(input.conversationId);

	const findOpen = () =>
		Ticket.findOne({
			tenantId,
			conversationId,
			status: { $in: OPEN_STATUSES },
		});

	const existing = await findOpen();
	if (existing) return { ticket: existing, created: false };

	const counter = await TicketCounter.findOneAndUpdate(
		{ _id: `ticket:${input.tenantId}` },
		{ $inc: { seq: 1 } },
		{ new: true, upsert: true },
	);

	try {
		const ticket = await Ticket.create({
			tenantId,
			conversationId,
			ticketNumber: counter.seq,
			subject: input.subject,
			summary: input.summary,
			category: input.category,
			priority: input.priority,
			priorityRank: PRIORITY_RANK[input.priority],
			handoffReason: input.handoffReason,
			customer: input.customer,
			createdBy: input.createdBy,
		});
		return { ticket, created: true };
	} catch (err) {
		// Lost a race with a parallel call: return the winner
		if (isDuplicateKeyError(err)) {
			const winner = await findOpen();
			if (winner) return { ticket: winner, created: false };
		}
		throw err;
	}
}

// Resolved tickets stay visible (green) for 24h, then drop off
const RESOLVED_VISIBLE_MS = 24 * 60 * 60 * 1000;

export async function listActiveTickets(tenantId: string) {
	const since = new Date(Date.now() - RESOLVED_VISIBLE_MS);

	return Ticket.find({
		tenantId: new Types.ObjectId(tenantId),
		$or: [{ status: { $in: OPEN_STATUSES } }, { status: "resolved", resolvedAt: { $gte: since } }],
	})
		.sort({ priorityRank: -1, createdAt: -1 })
		.limit(500)
		.lean();
}

export interface UpdateTicketInput {
	status?: TicketStatus;
	priority?: TicketPriority;
	assignedTo?: string | null;
}

export async function updateTicket(tenantId: string, ticketId: string, patch: UpdateTicketInput) {
	const update: Record<string, unknown> = {};

	// Always keep priorityRank in sync with priority
	if (patch.priority) {
		update.priority = patch.priority;
		update.priorityRank = PRIORITY_RANK[patch.priority];
	}

	if (patch.status) {
		update.status = patch.status;
		update.resolvedAt = patch.status === "resolved" || patch.status === "closed" ? new Date() : null;
	}

	if (patch.assignedTo !== undefined) {
		update.assignedTo = patch.assignedTo ? new Types.ObjectId(patch.assignedTo) : null;
	}

	return Ticket.findOneAndUpdate(
		{
			_id: new Types.ObjectId(ticketId),
			tenantId: new Types.ObjectId(tenantId),
		},
		{ $set: update },
		{ new: true },
	).lean();
}
