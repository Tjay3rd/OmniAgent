import { Schema, model } from "mongoose";
import { OPEN_STATUSES, TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from "omni-shared";

const ticketSchema = new Schema(
	{
		tenantId: {
			type: Schema.Types.ObjectId,
			ref: "Tenant",
			required: true,
		},
		conversationId: {
			type: Schema.Types.ObjectId,
			ref: "Conversation",
			required: true,
		},
		ticketNumber: { type: Number, required: true },
		subject: {
			type: String,
			required: true,
			trim: true,
			maxlength: 120,
		},
		summary: {
			type: String,
			required: true,
			trim: true,
			maxlength: 1000,
		},
		handoffReason: { type: String, trim: true, maxlength: 300 },
		category: {
			type: String,
			enum: TICKET_CATEGORIES,
			default: "other",
		},
		priority: {
			type: String,
			enum: TICKET_PRIORITIES,
			default: "medium",
		},
		priorityRank: { type: Number, required: true },
		status: {
			type: String,
			enum: TICKET_STATUSES,
			default: "open",
		},
		// Snapshot at creation time, used for "pro customers" sorting
		customer: {
			name: String,
			email: String,
			plan: String,
		},
		assignedTo: {
			type: Schema.Types.ObjectId,
			ref: "User",
			default: null,
		},
		createdBy: {
			type: String,
			enum: ["ai", "agent"],
			required: true,
		},
		firstResponseAt: Date,
		resolvedAt: Date,
	},
	{ timestamps: true },
);

// Human-friendly per-tenant numbering (#1, #2, ...)
ticketSchema.index({ tenantId: 1, ticketNumber: 1 }, { unique: true });

// At most one open ticket per conversation
ticketSchema.index(
	{ tenantId: 1, conversationId: 1 },
	{
		unique: true,
		partialFilterExpression: { status: { $in: OPEN_STATUSES } },
	},
);

// Dashboard sort presets
ticketSchema.index({
	tenantId: 1,
	status: 1,
	priorityRank: -1,
	createdAt: -1,
});
ticketSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

export const Ticket = model("Ticket", ticketSchema);

// Atomic per-tenant counter for ticketNumber
const counterSchema = new Schema({
	_id: { type: String, required: true },
	seq: { type: Number, default: 0 },
});

export const TicketCounter = model("TicketCounter", counterSchema);
