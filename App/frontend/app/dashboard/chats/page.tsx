"use client";

import React, { useRef, useEffect, useState, useMemo } from "react";
import { useChatStore, MessageDoc } from "@/store/useChatStore";
import { useConversations, useTakeoverConversation, useReturnConversationToAi } from "@/hooks/useConversations";
import { useMessages } from "@/hooks/useMessages";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, ChevronRight, Clock, Info, MessageSquare, Send, Shield, User } from "lucide-react";
import { useNativeSocket } from "@/providers/nativeSocketProvider";
import { useTickets, type TicketDoc } from "@/hooks/useTickets";
import { PriorityTag } from "@/components/dashboard/priority-tag";
import { TicketControls } from "@/components/dashboard/ticket-controls";
import { SORT_OPTIONS, indexByConversation, sortConversations, type ConversationSort } from "@/lib/conversation-sort";
import { cn } from "@/lib/utils";

type Conversation = NonNullable<ReturnType<typeof useConversations>["data"]>[number];

const BADGE = cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5", "text-[10px] font-medium");

const HEADER_BTN = cn(
	"inline-flex items-center gap-1.5 rounded-md border border-zinc-800",
	"bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 transition",
	"hover:border-zinc-700 hover:text-zinc-100",
);

function MessageBubble({ msg, onRetry }: { msg: MessageDoc; onRetry: (msg: MessageDoc) => void }) {
	const isCustomer = msg.senderType === "customer";
	const isAI =
		msg.senderType === "ai" || msg.senderType === "agent" || msg.senderType === "admin" || msg.senderType === "owner";

	const tone = isCustomer
		? "border-zinc-800 bg-zinc-900 text-zinc-100"
		: isAI
			? "border-blue-900/40 bg-blue-950/40 text-blue-200"
			: "border-emerald-900/40 bg-emerald-950/40 text-emerald-200";

	return (
		<div className={cn("flex max-w-[75%] flex-col", isCustomer ? "mr-auto items-start" : "ml-auto items-end")}>
			<span className={cn("mb-1 px-1 font-mono text-[10px] tracking-tight", "text-zinc-500")}>
				{isCustomer ? "Customer" : isAI ? "AI Agent" : "You (Agent)"}
			</span>

			<div
				className={cn(
					"rounded-xl border p-3 text-sm leading-relaxed shadow-sm",
					tone,
					msg.status === "failed" && "border-red-900/40 opacity-60",
				)}
			>
				{msg.text}
			</div>

			{msg.status === "failed" && (
				<button onClick={() => onRetry(msg)} className="mt-1 text-[10px] text-red-400 hover:text-red-300">
					Failed to send — tap to retry
				</button>
			)}
		</div>
	);
}

function ConversationItem({
	chat,
	isActive,
	ticket,
	onSelect,
}: {
	chat: Conversation;
	isActive: boolean;
	ticket?: TicketDoc;
	onSelect: () => void;
}) {
	return (
		<button
			onClick={onSelect}
			className={cn(
				"group relative flex w-full flex-col gap-1.5 rounded-lg",
				"border p-3 text-left transition duration-150",
				isActive
					? "border-zinc-800 bg-zinc-900/80 shadow-md shadow-black/40"
					: "border-transparent hover:border-zinc-900 hover:bg-zinc-900/40",
			)}
		>
			<div className="flex w-full items-center justify-between">
				<span className={cn("font-mono text-xs tracking-tight text-zinc-400", "group-hover:text-zinc-200")}>
					ID: {chat.customerId.slice(-6)}
				</span>
				<span className="font-mono text-[10px] text-zinc-500">
					{new Date(chat.updatedAt).toLocaleTimeString([], {
						hour: "2-digit",
						minute: "2-digit",
					})}
				</span>
			</div>

			{/* Ticket priority tag slot (next step) */}
			<div className="mt-0.5 flex items-center gap-2">
				{ticket && <PriorityTag ticket={ticket} />}
				{chat.aiHandled ? (
					<span className={cn(BADGE, "border-blue-500/10 bg-blue-500/10 text-blue-400")}>
						<Bot className="h-3 w-3" /> AI Engine
					</span>
				) : (
					<span className={cn(BADGE, "border-emerald-500/10 bg-emerald-500/10", "text-emerald-400")}>
						<User className="h-3 w-3" /> Human Agent
					</span>
				)}

				<span
					className={cn("ml-auto h-1.5 w-1.5 rounded-full", chat.status === "open" ? "bg-amber-500" : "bg-zinc-600")}
				/>
			</div>
		</button>
	);
}

export default function ChatsPage() {
	const queryClient = useQueryClient();
	const { data: conversations, isLoading: isConversationsLoading } = useConversations();
	const { activeConversationId, setActiveConversationId, draftsByConversation, updateDraft, clearDraft } =
		useChatStore();
	const takeover = useTakeoverConversation();
	const restore = useReturnConversationToAi();

	const { data: messages, isLoading: isMessagesLoading } = useMessages(activeConversationId);

	const activeConversation = conversations?.find((c) => c._id === activeConversationId);
	const currentDraft = activeConversationId ? draftsByConversation[activeConversationId] || "" : "";

	const messageEndRef = useRef<HTMLDivElement>(null);
	const { sendMessage, isConnected } = useNativeSocket();
	const [showDetails, setShowDetails] = useState(false);

	const { data: tickets } = useTickets();
	const [sort, setSort] = useState<ConversationSort>("recent");

	const ticketByConversation = useMemo(() => indexByConversation(tickets ?? []), [tickets]);

	const visibleConversations = useMemo(
		() => sortConversations(conversations ?? [], ticketByConversation, sort),
		[conversations, ticketByConversation, sort],
	);

	const activeTicket = activeConversationId ? ticketByConversation.get(activeConversationId) : undefined;

	useEffect(() => {
		messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messages, activeConversationId]);

	useEffect(() => {
		if (!activeConversationId || !isConnected) return;
		sendMessage("join_tenant_dashboard", {
			conversationId: activeConversationId,
		});
	}, [activeConversationId, isConnected, sendMessage]);

	const sendChatMessage = (text: string, tempId: string) => {
		if (!activeConversationId || !isConnected || !activeConversation) {
			return false;
		}

		const sent = sendMessage("send_message", {
			conversationId: activeConversationId,
			text,
			tempId,
		});

		if (sent) {
			queryClient.setQueryData<MessageDoc[]>(["messages", activeConversationId], (old) => [
				...(old || []).filter((m) => m._id !== tempId),
				{
					_id: tempId,
					tenantId: activeConversation.tenantId,
					conversationId: activeConversationId,
					senderType: "agent",
					text,
					senderId: "",
					createdAt: new Date().toISOString(),
					status: "sending",
				},
			]);
		} else {
			queryClient.setQueryData<MessageDoc[]>(["messages", activeConversationId], (old) =>
				old?.map((m) => (m._id === tempId ? { ...m, status: "failed" } : m)),
			);
		}

		return sent;
	};

	const handleSendMessage = (e: React.FormEvent) => {
		e.preventDefault();
		if (!currentDraft.trim() || !activeConversationId) return;

		const text = currentDraft.trim();
		const tempId = `temp-${crypto.randomUUID()}`;

		if (sendChatMessage(text, tempId)) {
			clearDraft(activeConversationId);
		}
	};

	const handleRetry = (msg: MessageDoc) => {
		sendChatMessage(msg.text, msg._id);
	};

	if (isConversationsLoading) {
		return (
			<div className={cn("flex h-full w-full items-center justify-center", "bg-zinc-950 font-sans text-zinc-400")}>
				<div className="space-y-2 text-center">
					<div
						className={cn("mx-auto h-6 w-6 animate-spin rounded-full border-2", "border-zinc-700 border-t-emerald-500")}
					/>
					<p className="text-xs tracking-wider">LOADING SECURE WORKSPACE...</p>
				</div>
			</div>
		);
	}

	return (
		<div
			className={cn(
				"flex h-full w-full overflow-hidden bg-zinc-950",
				"font-sans text-zinc-200 selection:bg-emerald-500/20",
			)}
		>
			{/* CENTER: ACTIVE CHAT FEED */}
			<section className="relative flex min-w-0 flex-1 flex-col bg-zinc-950">
				{activeConversation ? (
					<>
						<header
							className={cn(
								"z-10 flex h-14 shrink-0 items-center justify-between",
								"border-b border-zinc-900 bg-zinc-950/50 px-6",
								"backdrop-blur-sm",
							)}
						>
							<div className="flex items-center gap-3">
								{activeTicket && <TicketControls ticket={activeTicket} />}
								<div className={cn("h-2 w-2 animate-pulse rounded-full", "bg-emerald-400")} />
								<div>
									<h2 className="text-sm font-semibold text-zinc-200">Session Workspace</h2>
									<p className="font-mono text-[11px] text-zinc-500">{activeConversation._id}</p>
								</div>
							</div>

							<div className="flex items-center gap-2">
								<button
									onClick={() => setShowDetails((v) => !v)}
									className={cn(HEADER_BTN, showDetails && "text-zinc-100")}
								>
									<Info className="h-3 w-3" /> Details
								</button>

								<button
									onClick={() =>
										activeConversation.aiHandled
											? takeover.mutate(activeConversation._id)
											: restore.mutate(activeConversation._id)
									}
									disabled={takeover.isPending || restore.isPending}
									className={cn(HEADER_BTN, "disabled:opacity-50")}
								>
									{takeover.isPending || restore.isPending
										? "Just a sec..."
										: activeConversation.aiHandled
											? "Take Over from AI"
											: "Restore To AI "}
									<ChevronRight className="h-3 w-3" />
								</button>
							</div>
						</header>

						{/* Metadata (was the right-hand inspector) */}
						{showDetails && (
							<div
								className={cn(
									"shrink-0 space-y-2 border-b border-zinc-900",
									"bg-zinc-900/10 px-6 py-3 font-mono text-[11px]",
									"text-zinc-400",
								)}
							>
								<div className="flex justify-between">
									<span className="text-zinc-600">Updated:</span>
									<span>{new Date(activeConversation.updatedAt).toLocaleTimeString()}</span>
								</div>
								<div className="flex justify-between">
									<span className="text-zinc-600">Human Touch:</span>
									<span className="text-zinc-500">
										{activeConversation.wasFirstHandledByHumanAt
											? new Date(activeConversation.wasFirstHandledByHumanAt).toLocaleTimeString()
											: "Pending API..."}
									</span>
								</div>
								<p className="font-sans leading-relaxed text-zinc-500">
									Taking over manual handling locks down the automated LLM runtime window to prevent concurrent message
									interference.
								</p>
							</div>
						)}

						{/* MESSAGE STREAM */}
						<div
							className={cn(
								"custom-scrollbar flex-1 space-y-4 overflow-y-auto p-6",
								"bg-linear-to-b from-zinc-950 via-zinc-950",
								"to-zinc-900/10",
							)}
						>
							{isMessagesLoading ? (
								<div className={cn("flex h-full items-center justify-center text-xs", "tracking-wider text-zinc-600")}>
									SYNCING THREAD LOGS...
								</div>
							) : messages && messages.length > 0 ? (
								messages.map((msg) => <MessageBubble key={msg._id} msg={msg} onRetry={handleRetry} />)
							) : (
								<div
									className={cn(
										"mx-auto mt-12 max-w-md space-y-2 rounded-xl border",
										"border-dashed border-zinc-900 bg-zinc-900/5 p-4",
										"py-12 text-center",
									)}
								>
									<Clock className="mx-auto h-5 w-5 text-zinc-600" />
									<h3 className="text-xs font-semibold text-zinc-400">No Messages Logged</h3>
									<p className="text-xs leading-relaxed text-zinc-500">
										This open session tracking channel currently has zero logged historical operations frames inside the
										database.
									</p>
								</div>
							)}
							<div ref={messageEndRef} />
						</div>

						{/* INPUT DOCK */}
						<footer className="shrink-0 border-t border-zinc-900 bg-zinc-950 p-4">
							<form
								onSubmit={handleSendMessage}
								className={cn(
									"relative flex items-end gap-2 rounded-xl border",
									"border-zinc-900 bg-zinc-900/20 p-2 transition",
									"duration-150 focus-within:border-zinc-800",
								)}
							>
								<textarea
									value={currentDraft}
									onChange={(e) => updateDraft(activeConversation._id, e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter" && !e.shiftKey) {
											e.preventDefault();
											handleSendMessage(e);
										}
									}}
									placeholder={
										activeConversation.aiHandled
											? "Take over control from the AI agent loop to chat..."
											: "Type response to customer... (Press Enter to send)"
									}
									disabled={activeConversation.aiHandled}
									rows={2}
									className={cn(
										"flex-1 resize-none border-0 bg-transparent p-2",
										"text-sm text-zinc-200 outline-none focus:ring-0",
										"placeholder:text-zinc-600 disabled:opacity-40",
									)}
								/>
								<button
									type="submit"
									disabled={activeConversation.aiHandled || !currentDraft.trim()}
									className={cn(
										"flex h-9 w-9 shrink-0 items-center justify-center",
										"rounded-lg border border-zinc-800 bg-zinc-900",
										"text-emerald-400 transition hover:border-zinc-700",
										"disabled:text-zinc-600 disabled:opacity-30",
										"disabled:hover:border-zinc-800",
									)}
								>
									<Send className="h-4 w-4" />
								</button>
							</form>
						</footer>
					</>
				) : (
					<div className={cn("flex flex-1 items-center justify-center p-8", "text-center")}>
						<div className="max-w-xs space-y-2">
							<div
								className={cn(
									"mx-auto flex h-10 w-10 items-center justify-center",
									"rounded-xl border border-zinc-800 bg-zinc-900/50",
									"text-zinc-500 shadow-inner",
								)}
							>
								<Shield className="h-5 w-5" />
							</div>
							<h3 className="text-sm font-semibold text-zinc-300">No Active Selection</h3>
							<p className="text-xs leading-relaxed text-zinc-500">
								Choose a tracking instance stream inside the sidebar to view current conversational context and
								operations metrics.
							</p>
						</div>
					</div>
				)}
			</section>

			{/* RIGHT: CONVERSATION LIST */}
			<aside className={cn("flex w-80 shrink-0 flex-col border-l border-zinc-900", "bg-zinc-900/20")}>
				<div className={cn("flex items-center justify-between border-b", "border-zinc-900 p-4")}>
					<div className="flex items-center gap-2">
						<MessageSquare className="h-4 w-4 text-emerald-400" />
						<h1 className="text-sm font-semibold tracking-tight text-zinc-100">Live Queues</h1>
						<div className="border-b border-zinc-900 px-4 py-2">
							<select
								aria-label="Sort conversations"
								value={sort}
								onChange={(e) => setSort(e.target.value as ConversationSort)}
								className={cn(
									"w-full rounded-md border border-zinc-800 bg-zinc-900",
									"px-2 py-1.5 text-xs text-zinc-300",
								)}
							>
								{SORT_OPTIONS.map((o) => (
									<option key={o.value} value={o.value}>
										{o.label}
									</option>
								))}
							</select>
						</div>
					</div>
					<span
						className={cn(
							"rounded-full border border-zinc-800 bg-zinc-900 px-2",
							"py-0.5 font-mono text-[10px] text-zinc-400",
						)}
					>
						{conversations?.length || 0} active
					</span>
				</div>

				<div className="custom-scrollbar flex-1 space-y-1 overflow-y-auto p-2">
					{visibleConversations.length === 0 && (
						<p className="p-3 text-xs text-zinc-600">No conversations match this view.</p>
					)}
					{visibleConversations.map((chat) => (
						<ConversationItem
							key={chat._id}
							chat={chat}
							ticket={ticketByConversation.get(chat._id)}
							isActive={chat._id === activeConversationId}
							onSelect={() => setActiveConversationId(chat._id)}
						/>
					))}
				</div>
			</aside>
		</div>
	);
}
