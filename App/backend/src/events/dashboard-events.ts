import { EventEmitter } from "node:events";

export interface TicketCreatedEvent {
	tenantId: string;
	payload: {
		ticketId: string;
		ticketNumber: number;
		conversationId: string;
		subject: string;
		priority: string;
		priorityRank: number;
		status: string;
		createdAt: Date;
	};
}

export interface TicketUpdatedEvent {
	tenantId: string;
	payload: {
		ticketId: string;
		conversationId: string;
		status: string;
		priority: string;
	};
}
const emitter = new EventEmitter();

export function emitTicketCreated(event: TicketCreatedEvent) {
	emitter.emit("ticket_created", event);
}

export function onTicketCreated(handler: (event: TicketCreatedEvent) => void) {
	emitter.on("ticket_created", handler);
}

export function emitTicketUpdated(event: TicketUpdatedEvent) {
	emitter.emit("ticket_updated", event);
}

export function onTicketUpdated(handler: (event: TicketUpdatedEvent) => void) {
	emitter.on("ticket_updated", handler);
}
