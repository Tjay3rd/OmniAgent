import type { TicketDoc } from "@/hooks/useTickets";
import { PRIORITY_STYLES, RESOLVED_STYLE, isActiveTicket } from "@/lib/ticket-ui";
import { cn } from "@/lib/utils";

export function PriorityTag({ ticket }: { ticket: TicketDoc }) {
	const style = isActiveTicket(ticket) ? PRIORITY_STYLES[ticket.priority] : RESOLVED_STYLE;

	return (
		<span
			className={cn(
				"inline-flex items-center gap-1 rounded border px-1.5 py-0.5",
				"text-[10px] font-medium",
				style.className,
			)}
		>
			<span className="h-1.5 w-1.5 rounded-full bg-current" />#{ticket.ticketNumber} · {style.label}
		</span>
	);
}
