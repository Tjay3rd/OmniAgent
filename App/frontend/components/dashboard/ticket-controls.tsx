"use client";

import { TICKET_PRIORITIES, type TicketPriority } from "omni-shared";
import { useUpdateTicket, type TicketDoc } from "@/hooks/useTickets";
import { PriorityTag } from "@/components/dashboard/priority-tag";
import { PRIORITY_STYLES, isActiveTicket } from "@/lib/ticket-ui";
import { cn } from "@/lib/utils";

const CONTROL = cn(
	"rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs",
	"text-zinc-300 transition hover:border-zinc-700",
	"hover:text-zinc-100 disabled:opacity-50",
);

export function TicketControls({ ticket }: { ticket: TicketDoc }) {
	const update = useUpdateTicket();
	const active = isActiveTicket(ticket);

	return (
		<div className="flex items-center gap-2">
			{active ? (
				<select
					aria-label="Ticket priority"
					value={ticket.priority}
					disabled={update.isPending}
					onChange={(e) =>
						update.mutate({
							id: ticket._id,
							patch: { priority: e.target.value as TicketPriority },
						})
					}
					className={CONTROL}
				>
					{TICKET_PRIORITIES.map((p) => (
						<option key={p} value={p}>
							#{ticket.ticketNumber} · {PRIORITY_STYLES[p].label}
						</option>
					))}
				</select>
			) : (
				<PriorityTag ticket={ticket} />
			)}

			<button
				disabled={update.isPending}
				onClick={() =>
					update.mutate({
						id: ticket._id,
						patch: { status: active ? "resolved" : "open" },
					})
				}
				className={CONTROL}
			>
				{active ? "Resolve" : "Reopen"}
			</button>
		</div>
	);
}
