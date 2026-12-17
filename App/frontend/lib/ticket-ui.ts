import { OPEN_STATUSES, type TicketPriority, type TicketStatus } from "omni-shared";

interface TagStyle {
	label: string;
	className: string;
}

export const PRIORITY_STYLES: Record<TicketPriority, TagStyle> = {
	low: {
		label: "Mild",
		className: "border-amber-700/30 bg-amber-800/15 text-amber-700",
	},
	medium: {
		label: "Moderate",
		className: "border-yellow-500/20 bg-yellow-500/10 text-yellow-400",
	},
	high: {
		label: "Serious",
		className: "border-orange-500/20 bg-orange-500/10 text-orange-400",
	},
	urgent: {
		label: "Urgent",
		className: "border-red-500/30 bg-red-500/10 text-red-400",
	},
};

export const RESOLVED_STYLE: TagStyle = {
	label: "Resolved",
	className: "border-green-500/20 bg-green-500/10 text-green-400",
};

export function isActiveTicket(t: { status: TicketStatus }) {
	return OPEN_STATUSES.includes(t.status);
}
