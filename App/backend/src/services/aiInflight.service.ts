const inflight = new Map<string, AbortController>();

export function startInflight(conversationId: string): AbortController {
	inflight.get(conversationId)?.abort(); // latest wins
	const controller = new AbortController();
	inflight.set(conversationId, controller);
	return controller;
}

export function endInflight(conversationId: string, controller: AbortController): void {
	// only clear our own entry; a newer stream may own it now
	if (inflight.get(conversationId) === controller) {
		inflight.delete(conversationId);
	}
}

export function abortInflight(conversationId: string): void {
	inflight.get(conversationId)?.abort();
	inflight.delete(conversationId);
}
