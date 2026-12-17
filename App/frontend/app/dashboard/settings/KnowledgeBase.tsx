"use client";

import {
	useRef,
	useState,
	type ChangeEvent,
	type DragEvent,
	type FormEvent,
	type KeyboardEvent,
	type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AlertCircle,
	AlertTriangle,
	CheckCircle2,
	Clock,
	FileText,
	Globe,
	Loader2,
	RefreshCw,
	Trash2,
	UploadCloud,
	X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
	ALLOWED_EXTENSIONS,
	MAX_FILE_MB,
	MAX_PASTE_CHARS,
	POLL_MS,
	deleteKnowledge,
	fetchKnowledgeSources,
	formatBytes,
	getErrorMessage,
	hasActiveSources,
	replaceKnowledge,
	uploadKnowledge,
	validateFile,
	type KnowledgeSource,
	type KnowledgeStatus,
	type UploadInput,
} from "@/lib/knowledge-api";
import {
	badgeBase,
	errorBox,
	fieldLabel,
	hint,
	inputBase,
	primaryButton,
	secondaryButton,
	soonBadge,
} from "@/lib/settings-ui";

const QUERY_KEY = ["knowledge-sources"];

const tabTrigger = cn(
	"gap-1.5 text-xs text-zinc-400",
	"data-[state=active]:bg-zinc-800 data-[state=active]:text-zinc-100",
);

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

// Wraps a disabled V3 feature: dimmed, not clickable, tooltip explains why.
function ComingSoon({ children, label = "Coming soon in V3" }: { children: ReactNode; label?: string }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<div tabIndex={0} className="cursor-not-allowed">
					<div className="pointer-events-none select-none opacity-60">{children}</div>
				</div>
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}

function ProgressBar({ value }: { value?: number }) {
	const indeterminate = value === undefined;
	return (
		<div
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={indeterminate ? undefined : value}
			className="h-1 w-full overflow-hidden rounded-full bg-zinc-800"
		>
			<div
				className={cn(
					"h-full rounded-full bg-emerald-500 transition-all duration-300",
					indeterminate && "w-1/3 animate-pulse",
				)}
				style={indeterminate ? undefined : { width: `${value}%` }}
			/>
		</div>
	);
}

const STATUS_STYLES: Record<KnowledgeStatus, { label: string; classes: string; icon: ReactNode }> = {
	queued: {
		label: "Queued",
		classes: "border-zinc-500/20 bg-zinc-500/10 text-zinc-400",
		icon: <Clock className="h-3 w-3" />,
	},
	processing: {
		label: "Processing / Embedding",
		classes: "border-blue-400/20 bg-blue-400/10 text-blue-400",
		icon: <Loader2 className="h-3 w-3 animate-spin" />,
	},
	ready: {
		label: "Ready",
		classes: "border-emerald-400/20 bg-emerald-400/10 text-emerald-400",
		icon: <CheckCircle2 className="h-3 w-3" />,
	},
	failed: {
		label: "Failed",
		classes: "border-red-400/20 bg-red-400/10 text-red-400",
		icon: <AlertCircle className="h-3 w-3" />,
	},
};

function StatusBadge({ status }: { status: KnowledgeStatus }) {
	const style = STATUS_STYLES[status];
	return (
		<span className={cn(badgeBase, style.classes)}>
			{style.icon}
			{style.label}
		</span>
	);
}

// ---------------------------------------------------------------------------
// Dropzone
// ---------------------------------------------------------------------------

interface DropzoneProps {
	file: File | null;
	disabled?: boolean;
	onFile: (file: File) => void;
	onClear: () => void;
}

function Dropzone({ file, disabled, onFile, onClear }: DropzoneProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [dragging, setDragging] = useState(false);

	const openPicker = () => {
		if (!disabled) inputRef.current?.click();
	};

	function handleDrop(e: DragEvent<HTMLDivElement>) {
		e.preventDefault();
		setDragging(false);
		const dropped = e.dataTransfer.files?.[0];
		if (dropped && !disabled) onFile(dropped);
	}

	function handleKey(e: KeyboardEvent<HTMLDivElement>) {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			openPicker();
		}
	}

	function handlePick(e: ChangeEvent<HTMLInputElement>) {
		const picked = e.target.files?.[0];
		e.target.value = "";
		if (picked) onFile(picked);
	}

	return (
		<div className="space-y-2">
			<div
				role="button"
				tabIndex={0}
				aria-disabled={disabled}
				onClick={openPicker}
				onKeyDown={handleKey}
				onDragOver={(e) => {
					e.preventDefault();
					if (!disabled) setDragging(true);
				}}
				onDragLeave={() => setDragging(false)}
				onDrop={handleDrop}
				className={cn(
					"flex cursor-pointer flex-col items-center justify-center gap-2",
					"rounded-xl border border-dashed px-4 py-8 text-center transition",
					"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30",
					dragging ? "border-emerald-500/50 bg-emerald-500/5" : "border-zinc-800 bg-zinc-900/20 hover:border-zinc-700",
					disabled && "cursor-not-allowed opacity-50",
				)}
			>
				<UploadCloud className={cn("h-5 w-5", dragging ? "text-emerald-400" : "text-zinc-600")} />
				<p className="text-xs font-semibold text-zinc-300">
					Drop a file here, or <span className="text-emerald-400">click to browse</span>
				</p>
				<p className="font-mono text-[11px] text-zinc-500">
					{ALLOWED_EXTENSIONS.join("  ")} &bull; max {MAX_FILE_MB} MB
				</p>
				<input
					ref={inputRef}
					type="file"
					accept={ALLOWED_EXTENSIONS.join(",")}
					onChange={handlePick}
					className="hidden"
				/>
			</div>

			{file && (
				<div
					className={cn(
						"flex items-center justify-between gap-3 rounded-lg",
						"border border-zinc-800 bg-zinc-900/40 px-3 py-2",
					)}
				>
					<div className="flex min-w-0 items-center gap-2">
						<FileText className="h-4 w-4 shrink-0 text-emerald-400" />
						<span className="break-all text-xs text-zinc-200">{file.name}</span>
						<span className="shrink-0 font-mono text-[10px] text-zinc-500">{formatBytes(file.size)}</span>
					</div>
					<button
						type="button"
						onClick={onClear}
						disabled={disabled}
						aria-label="Remove selected file"
						className="text-zinc-500 transition hover:text-zinc-200 disabled:opacity-50"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Document row
// ---------------------------------------------------------------------------

interface SourceRowProps {
	source: KnowledgeSource;
	replacePercent: number | null; // non-null while a new version is uploading
	confirmingDelete: boolean;
	deleting: boolean;
	onReplace: () => void;
	onAskDelete: () => void;
	onConfirmDelete: () => void;
	onCancelDelete: () => void;
}

function SourceRow(props: SourceRowProps) {
	const { source, replacePercent, confirmingDelete, deleting } = props;
	const uploadingNew = replacePercent !== null;
	const inFlight = source.status === "queued" || source.status === "processing";
	const busy = inFlight || uploadingNew || deleting;

	const chunkText = `${source.chunkCount.toLocaleString()} ${source.chunkCount === 1 ? "chunk" : "chunks"}`;
	const sizeText =
		source.tokenCount !== undefined ? `${chunkText} \u2022 ${source.tokenCount.toLocaleString()} tokens` : chunkText;

	return (
		<li className="space-y-2.5 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="flex min-w-0 items-start gap-2">
					<FileText className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
					<div className="min-w-0">
						<p className="wrap-break-word text-sm font-semibold text-zinc-100">{source.title}</p>
						{source.description && <p className="mt-0.5 wrap-break-word text-xs text-zinc-500">{source.description}</p>}
					</div>
				</div>
				<StatusBadge status={source.status} />
			</div>

			{uploadingNew && (
				<div className="space-y-1">
					<p className="text-xs text-zinc-400">Uploading new version&hellip; {replacePercent}%</p>
					<ProgressBar value={replacePercent} />
				</div>
			)}

			{!uploadingNew && inFlight && (
				<div className="space-y-1">
					<p className="text-xs text-zinc-400">
						{source.status === "queued"
							? "Waiting in the queue\u2026"
							: `Generating embeddings\u2026${source.progress !== undefined ? ` ${Math.round(source.progress)}%` : ""}`}
					</p>
					<ProgressBar value={source.status === "processing" ? source.progress : undefined} />
				</div>
			)}

			{source.status === "ready" && source.chunkCount > 0 && (
				<p className="font-mono text-[11px] text-zinc-400">{sizeText}</p>
			)}

			{source.status === "ready" && source.chunkCount === 0 && (
				<p className="flex items-start gap-1.5 text-xs text-amber-400">
					<AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />0 chunks were created, so nothing from this file can
					be used. Check that it has text.
				</p>
			)}

			{source.status === "failed" && (
				<p className="flex items-start gap-1.5 wrap-break-word text-xs text-red-400">
					<AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
					{source.error || "Indexing failed. Try replacing the file."}
				</p>
			)}

			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="font-mono text-[10px] text-zinc-600">
					Updated {new Date(source.updatedAt).toLocaleString()}
				</span>

				{confirmingDelete ? (
					<div className="flex items-center gap-2">
						<span className="text-xs text-zinc-400">Delete this document and its vectors?</span>
						<button type="button" onClick={props.onCancelDelete} className={secondaryButton}>
							Cancel
						</button>
						<button
							type="button"
							onClick={props.onConfirmDelete}
							disabled={deleting}
							className={cn(
								secondaryButton,
								"border-red-500/30 text-red-400 hover:border-red-500/60 hover:text-red-300",
							)}
						>
							{deleting && <Loader2 className="h-3 w-3 animate-spin" />}
							Delete
						</button>
					</div>
				) : (
					<div className="flex items-center gap-2">
						<button type="button" onClick={props.onReplace} disabled={busy} className={secondaryButton}>
							<RefreshCw className="h-3 w-3" />
							Replace
						</button>
						<button
							type="button"
							onClick={props.onAskDelete}
							disabled={busy}
							aria-label={`Delete ${source.title}`}
							className={secondaryButton}
						>
							<Trash2 className="h-3 w-3" />
						</button>
					</div>
				)}
			</div>
		</li>
	);
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function KnowledgeBase() {
	const queryClient = useQueryClient();

	// form state
	const [tab, setTab] = useState("file");
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [file, setFile] = useState<File | null>(null);
	const [text, setText] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [percent, setPercent] = useState(0);

	// list state
	const [replace, setReplace] = useState<{ id: string; percent: number } | null>(null);
	const [confirmId, setConfirmId] = useState<string | null>(null);
	const [listError, setListError] = useState<string | null>(null);
	const replaceInputRef = useRef<HTMLInputElement>(null);
	const replaceTargetRef = useRef<string | null>(null);

	const {
		data: sources,
		isLoading,
		isError,
	} = useQuery({
		queryKey: QUERY_KEY,
		queryFn: fetchKnowledgeSources,
		// poll only while something is still being indexed
		refetchInterval: (query) => (hasActiveSources(query.state.data) ? POLL_MS : false),
	});

	const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

	const upload = useMutation({
		mutationFn: (input: UploadInput) => uploadKnowledge(input, setPercent),
		onSuccess: () => {
			setTitle("");
			setDescription("");
			setFile(null);
			setText("");
			setPercent(0);
			refresh();
		},
		onError: (error) => setFormError(getErrorMessage(error, "Upload failed. Please try again.")),
	});

	const remove = useMutation({
		mutationFn: deleteKnowledge,
		onSuccess: () => {
			setConfirmId(null);
			refresh();
		},
		onError: (error) => {
			setConfirmId(null);
			setListError(getErrorMessage(error, "Could not delete the document."));
		},
	});

	function handleFile(picked: File) {
		const problem = validateFile(picked);
		if (problem) {
			setFile(null);
			setFormError(problem);
			return;
		}
		setFormError(null);
		setFile(picked);
		// pre-fill the title from the file name if the user hasn't typed one
		if (!title.trim()) setTitle(picked.name.replace(/\.[^.]+$/, ""));
	}

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setFormError(null);

		const cleanTitle = title.trim();
		if (!cleanTitle) return setFormError("Give this document a title.");

		if (tab === "file") {
			if (!file) return setFormError("Choose a file to upload.");
			setPercent(0);
			upload.mutate({ title: cleanTitle, description, file });
		} else {
			if (!text.trim()) return setFormError("Paste some text first.");
			setPercent(0);
			upload.mutate({ title: cleanTitle, description, text });
		}
	}

	function startReplace(id: string) {
		replaceTargetRef.current = id;
		replaceInputRef.current?.click();
	}

	async function handleReplacePicked(e: ChangeEvent<HTMLInputElement>) {
		const picked = e.target.files?.[0];
		const id = replaceTargetRef.current;
		e.target.value = "";
		if (!picked || !id) return;

		const problem = validateFile(picked);
		if (problem) return setListError(problem);

		setListError(null);
		setReplace({ id, percent: 0 });
		try {
			await replaceKnowledge(id, { file: picked }, (p) => setReplace({ id, percent: p }));
			await refresh();
		} catch (error) {
			setListError(getErrorMessage(error, "Could not replace the document."));
		} finally {
			setReplace(null);
		}
	}

	const submitting = upload.isPending;
	const isWebsiteTab = tab === "url";

	return (
		<TooltipProvider delayDuration={150}>
			<div className="space-y-6">
				{/* ---------------- Add content ---------------- */}
				<form onSubmit={handleSubmit} className="space-y-5">
					<Tabs value={tab} onValueChange={setTab}>
						<TabsList className="h-9 border border-zinc-800 bg-zinc-900">
							<TabsTrigger value="file" className={tabTrigger}>
								<UploadCloud className="h-3.5 w-3.5" />
								Upload file
							</TabsTrigger>
							<TabsTrigger value="text" className={tabTrigger}>
								<FileText className="h-3.5 w-3.5" />
								Paste text
							</TabsTrigger>
							<TabsTrigger value="url" className={tabTrigger}>
								<Globe className="h-3.5 w-3.5" />
								Website
								<span className={soonBadge}>Soon</span>
							</TabsTrigger>
						</TabsList>

						<TabsContent value="file" className="mt-4">
							<Dropzone file={file} disabled={submitting} onFile={handleFile} onClear={() => setFile(null)} />
						</TabsContent>

						<TabsContent value="text" className="mt-4">
							<Field>
								<FieldLabel htmlFor="kb-text" className={fieldLabel}>
									Content
								</FieldLabel>
								<Textarea
									id="kb-text"
									rows={8}
									value={text}
									maxLength={MAX_PASTE_CHARS}
									disabled={submitting}
									onChange={(e) => setText(e.target.value)}
									placeholder="Paste FAQs, policies, or quick notes here…"
									className={inputBase}
								/>
								<FieldDescription className={hint}>
									{text.length.toLocaleString()} / {MAX_PASTE_CHARS.toLocaleString()} characters
								</FieldDescription>
							</Field>
						</TabsContent>

						<TabsContent value="url" className="mt-4">
							<div className="space-y-2">
								<div className="flex items-center gap-2">
									<span className={fieldLabel}>Import from a URL</span>
									<span className={soonBadge}>Coming soon</span>
								</div>
								<ComingSoon label="Website import is coming soon in V3">
									<div className="space-y-3">
										<Input disabled placeholder="https://help.example.com/articles" className={inputBase} />
										<div
											className={cn(
												"flex items-center justify-between gap-3 rounded-lg",
												"border border-zinc-800 bg-zinc-900/40 p-3",
											)}
										>
											<div>
												<p className={fieldLabel}>Crawl subpages</p>
												<p className={hint}>Also import pages linked from this URL.</p>
											</div>
											<Switch disabled />
										</div>
									</div>
								</ComingSoon>
							</div>
						</TabsContent>
					</Tabs>

					{/* ---------------- Metadata ---------------- */}
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="kb-title" className={fieldLabel}>
								Title
							</FieldLabel>
							<Input
								id="kb-title"
								value={title}
								maxLength={120}
								disabled={submitting}
								onChange={(e) => setTitle(e.target.value)}
								placeholder="e.g. Refund policy 2026"
								className={inputBase}
							/>
						</Field>

						<Field>
							<FieldLabel htmlFor="kb-description" className={fieldLabel}>
								Description <span className="font-normal text-zinc-600">(optional)</span>
							</FieldLabel>
							<Textarea
								id="kb-description"
								rows={2}
								value={description}
								maxLength={500}
								disabled={submitting}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="What is this document about?"
								className={inputBase}
							/>
							<FieldDescription className={hint}>
								Helps you manage documents, and can give each chunk document-level context.
							</FieldDescription>
						</Field>

						<Field>
							<div className="flex items-center gap-2">
								<FieldLabel htmlFor="kb-tags" className={fieldLabel}>
									Category / tags
								</FieldLabel>
								<span className={soonBadge}>Coming soon</span>
							</div>
							<ComingSoon label="Categories and tags are coming soon in V3">
								<Input
									id="kb-tags"
									disabled
									placeholder="e.g. Billing, Shipping, Product Specs"
									className={inputBase}
								/>
							</ComingSoon>
						</Field>
					</FieldGroup>

					{formError && <p className={errorBox}>{formError}</p>}

					{submitting && tab === "file" && (
						<div className="space-y-1">
							<p className="text-xs text-zinc-400">
								{percent < 100 ? `Uploading\u2026 ${percent}%` : "Upload complete, handing off\u2026"}
							</p>
							<ProgressBar value={percent} />
						</div>
					)}

					<div className="flex justify-end">
						{isWebsiteTab ? (
							<Tooltip>
								<TooltipTrigger asChild>
									<span tabIndex={0} className="cursor-not-allowed">
										<button type="button" disabled className={primaryButton}>
											Import website
										</button>
									</span>
								</TooltipTrigger>
								<TooltipContent>Coming soon in V3</TooltipContent>
							</Tooltip>
						) : (
							<button type="submit" disabled={submitting} className={primaryButton}>
								{submitting && <Loader2 className="h-3 w-3 animate-spin" />}
								{submitting ? "Uploading…" : "Add to knowledge base"}
							</button>
						)}
					</div>
				</form>

				{/* ---------------- Document list ---------------- */}
				<div className="space-y-3 border-t border-zinc-900 pt-5">
					<div className="flex items-center justify-between">
						<h3 className="text-sm font-semibold text-zinc-200">Documents{sources ? ` (${sources.length})` : ""}</h3>
						{hasActiveSources(sources) && (
							<span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
								<Loader2 className="h-3 w-3 animate-spin" />
								Updating live
							</span>
						)}
					</div>

					{listError && <p className={errorBox}>{listError}</p>}

					{isLoading && (
						<div className="flex items-center justify-center gap-3 py-10">
							<div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-500" />
							<span className="text-xs uppercase tracking-wider text-zinc-500">Loading documents</span>
						</div>
					)}

					{isError && <p className={errorBox}>Could not load your documents. Refresh to try again.</p>}

					{!isLoading && !isError && sources?.length === 0 && (
						<div
							className={cn(
								"flex flex-col items-center gap-1.5 rounded-xl border border-dashed",
								"border-zinc-900 bg-zinc-900/5 p-4 py-12 text-center",
							)}
						>
							<FileText className="h-5 w-5 text-zinc-600" />
							<p className="text-xs font-semibold text-zinc-400">No documents yet</p>
							<p className="text-xs leading-relaxed text-zinc-500">
								Upload a file or paste text and your AI assistant will use it to answer questions.
							</p>
						</div>
					)}

					{!!sources?.length && (
						<ul className="space-y-2.5">
							{sources.map((source) => (
								<SourceRow
									key={source._id}
									source={source}
									replacePercent={replace?.id === source._id ? replace.percent : null}
									confirmingDelete={confirmId === source._id}
									deleting={remove.isPending && confirmId === source._id}
									onReplace={() => startReplace(source._id)}
									onAskDelete={() => setConfirmId(source._id)}
									onConfirmDelete={() => remove.mutate(source._id)}
									onCancelDelete={() => setConfirmId(null)}
								/>
							))}
						</ul>
					)}
				</div>

				{/* one shared hidden picker for every row's Replace button */}
				<input
					ref={replaceInputRef}
					type="file"
					accept={ALLOWED_EXTENSIONS.join(",")}
					onChange={handleReplacePicked}
					className="hidden"
				/>
			</div>
		</TooltipProvider>
	);
}
