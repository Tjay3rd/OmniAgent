import { tool } from "ai";
import { z } from "zod";
import { ragQuery } from "../services/ragQuery.service.js";
//import Conversation from "../models/chatConversation.model.js";
//import Tenant from "../models/tenant.model.js";
import { ragQueryResult } from "../types/customTypes.js";
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from "omni-shared";
import { createTicket } from "../services/ticket.service.js";
import { emitTicketCreated } from "../events/dashboard-events.js";

// Built server-side from the authenticated WS session.
export interface ToolContext {
	readonly tenantId: string;
	readonly conversationId: string;
	readonly customer?: { name?: string; email?: string; plan?: string };
}

const MAX_SEARCHES = 2;

export function buildTools(ctx: ToolContext) {
	let searches = 0; // fresh counter per request

	return {
		search_knowledge_base: tool({
			description:
				"Search the company's documents. Write a standalone query using the whole conversation, not just the last message.",
			inputSchema: z.object({ query: z.string().min(3).max(300) }).strict(),
			execute: async ({ query }) => {
				if (++searches > MAX_SEARCHES) {
					return {
						found: false,
						results: [],
						note: "Search limit reached. Answer from what you have, or hand off to a human.",
					};
				}
				const hits: ragQueryResult[] = await ragQuery(ctx.tenantId, query);
				console.log(
					"[rag]",
					query,
					hits.map((h) => h.score.toFixed(3)),
				);
				if (hits.length === 0) {
					return {
						found: false,
						results: [],
						note: "No relevant documents. Do not guess.",
					};
				}
				return {
					found: true,
					results: hits.map((h) => ({
						title: h.title,
						text: h.text.slice(0, 1200),
						score: Number(h.score.toFixed(3)),
					})),
				};
			},
		}),

		// request_human_handoff: tool({
		// 	description:
		// 		"Hand the chat to a human agent when the customer asks for one, or the question cannot be answered accurately from what you know or from company documents.",
		// 	inputSchema: z.object({ reason: z.string().min(3).max(200) }).strict(),
		// 	execute: async ({ reason }) => {
		// 		const handoff = await Conversation.updateOne(
		// 			{ _id: ctx.conversationId, tenantId: ctx.tenantId },
		// 			{ $set: { aiHandled: false, handoffReason: reason } },
		// 		);
		// 		if (!handoff) return { handedOff: false, note: "Conversation not found or already handed off." };
		// 		return { handedOff: true };
		// 	},
		// }),

		create_support_ticket: tool({
			description:
				"Create a support ticket so a human agent can follow up. You stay in the conversation and keep helping the customer until a human agent joins, so never say you are transferring them or that you are leaving. Use when the customer asks for a human, the issue needs account access or a decision you 	cannot make, or you cannot resolve it after a reasonable attempt. Priority guide: urgent = service down, payment or security problem, legal threat, or very angry customer; high = blocked from using the product; medium = a problem with a workaround; low = questions or feedback.",
			inputSchema: z.object({
				subject: z.string().min(3).max(120),
				summary: z.string().min(10).max(1000).describe("What the customer needs and what was tried"),
				category: z.enum(TICKET_CATEGORIES),
				priority: z.enum(TICKET_PRIORITIES),
				reason: z.string().max(300).describe("Why a human is needed"),
			}),
			execute: async (input) => {
				const { ticket, created } = await createTicket({
					tenantId: ctx.tenantId,
					conversationId: ctx.conversationId,
					subject: input.subject,
					summary: input.summary,
					category: input.category,
					priority: input.priority,
					handoffReason: input.reason,
					customer: ctx.customer,
					createdBy: "ai",
				});

				if (created) {
					emitTicketCreated({
						tenantId: ctx.tenantId,
						payload: {
							ticketId: ticket._id.toString(),
							ticketNumber: ticket.ticketNumber,
							conversationId: ctx.conversationId,
							subject: ticket.subject,
							priority: ticket.priority,
							priorityRank: ticket.priorityRank,
							status: ticket.status,
							createdAt: ticket.createdAt,
						},
					});
				}

				// This is what the model sees, so it can tell the customer
				return {
					ticketNumber: ticket.ticketNumber,
					status: ticket.status,
					alreadyExisted: !created,
					instruction:
						"Tell the customer a ticket was created and a team member will follow up shortly. Keep helping them in the meantime.",
				};
			},
		}),

		// get_business_hours: tool({
		// 	description: "Get the company's opening hours and timezone.",
		// 	inputSchema: z.object({}).strict(),
		// 	execute: async () => {
		// 		const t = await Tenant.findOne({ tenantId: ctx.tenantId }, { businessHours: 1, timezone: 1 }).lean();
		// 		return t
		// 			? {
		// 					hours: t.businessHours,
		// 					timezone: t.timezone,
		// 				}
		// 			: { hours: null, note: "Hours not configured." };
		// 	},
		// }),
	};
}
