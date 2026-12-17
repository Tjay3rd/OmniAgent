// app/(authenticated)/dashboard/settings/widget/page.tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import axios from "axios";
import { Check, Copy } from "lucide-react";
import { api } from "@/lib/api";
import { errorBox, panel, secondaryButton } from "@/lib/settings-ui";
import { AgentConfigForm } from "./AgentConfigFormComponent";
import { KnowledgeBase } from "./KnowledgeBase";

function SettingsSection(props: { title: string; description: string; children: ReactNode }) {
	return (
		<div className={panel}>
			<div className="mb-4 space-y-1">
				<h2 className="text-sm font-semibold text-zinc-100">{props.title}</h2>
				<p className="text-xs leading-relaxed text-zinc-500">{props.description}</p>
			</div>
			{props.children}
		</div>
	);
}

export default function WidgetSettingsPage() {
	const [tenantId, setTenantId] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const getTenantId = async () => {
			try {
				const response = await api.get("/api/widget/getTenantId");
				setTenantId(response.data?.tenantId || null);
			} catch (err) {
				const message = axios.isAxiosError(err) ? err.response?.data?.error : undefined;
				setError(message || "An unexpected error occurred.");
			}
		};

		getTenantId();
	}, []);

	const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
	const embedCode = tenantId
		? `<script src="${apiUrl}/api/widget/script.js" data-tenant-id="${tenantId}"></script>`
		: "";

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(embedCode);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			setError("Could not copy the snippet. Select the code and copy it manually.");
		}
	};

	const defaultValues = {
		modelName: "gemini-3.1-flash-lite",
		temperature: 0.3,
		systemPrompt: "You are a customer support agent",
		isActive: true,
	} as const;

	return (
		<section className="mx-auto max-w-3xl space-y-6 p-6">
			{error && <p className={errorBox}>{error}</p>}

			{/* 1. WIDGET EMBED */}
			<SettingsSection
				title="Website widget"
				description="Paste this snippet into your website, right before the closing </body> tag."
			>
				{tenantId ? (
					<div className="space-y-3">
						<pre
							className={
								"whitespace-pre-wrap break-all rounded-lg border border-zinc-800 " +
								"bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300"
							}
						>
							{embedCode}
						</pre>
						<button type="button" onClick={handleCopy} className={secondaryButton}>
							{copied ? (
								<Check className="h-3 w-3 text-emerald-400" />
							) : (
								<Copy className="h-3 w-3" />
							)}
							{copied ? "Copied!" : "Copy code"}
						</button>
					</div>
				) : (
					<div className="flex items-center gap-3 py-4">
						<div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-500" />
						<span className="text-xs uppercase tracking-wider text-zinc-500">Loading workspace</span>
					</div>
				)}
			</SettingsSection>

			{/* 2. AI CONFIG */}
			{tenantId && (
				<SettingsSection
					title="AI assistant"
					description="Choose the model and personality your customers will chat with."
				>
					<AgentConfigForm tenantId={tenantId} defaultValues={defaultValues} />
				</SettingsSection>
			)}

			{/* 3. KNOWLEDGE BASE (RAG) */}
			<SettingsSection
				title="Knowledge base"
				description="Documents your AI assistant can search to answer customer questions."
			>
				<KnowledgeBase />
			</SettingsSection>
		</section>
	);
}
