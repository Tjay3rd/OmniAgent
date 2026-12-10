import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TicketCategory, TicketPriority, TicketStatus } from "omni-shared";
import { api } from "@/lib/api"; // match what useConversations uses

export interface TicketDoc {
	_id: string;
	conversationId: string;
	ticketNumber: number;
	subject: string;
	summary: string;
	category: TicketCategory;
	priority: TicketPriority;
	priorityRank: number;
	status: TicketStatus;
	customer?: { name?: string; email?: string; plan?: string };
	createdAt: string;
	updatedAt: string;
}

export interface TicketPatch {
	status?: TicketStatus;
	priority?: TicketPriority;
	assignedTo?: string | null;
}

export const TICKETS_KEY = ["tickets"] as const;

export function useTickets() {
	return useQuery({
		queryKey: TICKETS_KEY,
		queryFn: async () => {
			const { data } = await api.get<TicketDoc[]>("/api/tickets/list");
			return data;
		},
		// Fallback until socket events invalidate this query
		refetchInterval: 60_000,
	});
}

export function useUpdateTicket() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (vars: { id: string; patch: TicketPatch }) => {
			const { data } = await api.patch<TicketDoc>(`/api/tickets/patch/${vars.id}`, vars.patch);
			return data;
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: TICKETS_KEY }),
	});
}
