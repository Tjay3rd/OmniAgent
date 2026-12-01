import type { TicketDoc } from "@/hooks/useTickets";
import { isActiveTicket } from "@/lib/ticket-ui";

export type ConversationSort = "recent" | "priority" | "tickets_only";

export const SORT_OPTIONS: { value: ConversationSort; label: string }[] = [
	{ value: "recent", label: "Most recent" },
	{ value: "priority", label: "Priority" },
	{ value: "tickets_only", label: "Tickets only" },
];

type Convo = { _id: string; updatedAt: string };
type TicketMap = Map<string, TicketDoc>;

// One ticket per conversation, preferring an active one
export function indexByConversation(tickets: TicketDoc[]): TicketMap {
	const map: TicketMap = new Map();
	for (const t of tickets) {
		const current = map.get(t.conversationId);
		if (!current || (!isActiveTicket(current) && isActiveTicket(t))) {
			map.set(t.conversationId, t);
		}
	}
	return map;
}

const rank = (t?: TicketDoc) => (t && isActiveTicket(t) ? t.priorityRank : 0);

const byRecent = (a: Convo, b: Convo) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);

export function sortConversations<T extends Convo>(
	conversations: T[],
	tickets: TicketMap,
	sort: ConversationSort,
): T[] {
	const list =
		sort === "tickets_only"
			? conversations.filter((c) => {
					const t = tickets.get(c._id);
					return t && isActiveTicket(t);
				})
			: [...conversations];

	if (sort === "recent") return list.sort(byRecent);

	return list.sort((a, b) => rank(tickets.get(b._id)) - rank(tickets.get(a._id)) || byRecent(a, b));
}
