export const TICKET_PRIORITIES = ["low", "medium", "high", "urgent"] as const;

export const TICKET_STATUSES = ["open", "in_progress", "waiting_on_customer", "resolved", "closed"] as const;

export const TICKET_CATEGORIES = [
	"billing",
	"technical",
	"account",
	"sales",
	"complaint",
	"other",
	"user_request",
] as const;

export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const PRIORITY_RANK: Record<TicketPriority, number> = {
	low: 1,
	medium: 2,
	high: 3,
	urgent: 4,
};

export const OPEN_STATUSES: TicketStatus[] = ["open", "in_progress", "waiting_on_customer"];
