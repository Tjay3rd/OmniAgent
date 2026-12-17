import axios from "axios";
import { api } from "@/lib/api";

// ---- Contract with the backend (change these in one place) ----
export const KNOWLEDGE_ENDPOINT = "/api/settings/knowledge";
export const MAX_FILE_MB = 10;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const MAX_PASTE_CHARS = 100_000;
export const ALLOWED_EXTENSIONS = [".pdf", ".md", ".txt", ".docx", ".csv"] as const;
export const POLL_MS = 3000;

export type KnowledgeStatus = "queued" | "processing" | "ready" | "failed";

export interface KnowledgeSource {
	_id: string;
	title: string;
	description?: string;
	status: KnowledgeStatus;
	chunkCount: number;
	tokenCount?: number; // optional until the backend stores it
	progress?: number; // optional 0-100 until the backend stores it
	error?: string;
	createdAt: string;
	updatedAt: string;
}

export interface UploadInput {
	title?: string;
	description?: string;
	file?: File;
	text?: string;
}

type ProgressFn = (percent: number) => void;

function toFormData(input: UploadInput): FormData {
	const form = new FormData();
	if (input.title) form.append("title", input.title);
	if (input.description?.trim()) form.append("description", input.description.trim());
	if (input.file) form.append("file", input.file);
	if (input.text) form.append("text", input.text);
	return form;
}

function progressHandler(onProgress?: ProgressFn) {
	return (event: { loaded: number; total?: number }) => {
		if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100));
	};
}

export async function fetchKnowledgeSources(): Promise<KnowledgeSource[]> {
	const response = await api.get(`${KNOWLEDGE_ENDPOINT}/get_sources`);
	return response.data?.sources ?? [];
}

export async function uploadKnowledge(input: UploadInput, onProgress?: ProgressFn) {
	await api.post(`${KNOWLEDGE_ENDPOINT}/upload_file`, toFormData(input), {
		onUploadProgress: progressHandler(onProgress),
		timeout: 120000, // 2 minutes for large files
	});
}

// Replace = send a new file for an existing source; backend wipes old vectors first.
export async function replaceKnowledge(id: string, input: UploadInput, onProgress?: ProgressFn) {
	await api.put(`${KNOWLEDGE_ENDPOINT}/${id}`, toFormData(input), {
		onUploadProgress: progressHandler(onProgress),
		timeout: 120000, // 2 minutes for large files
	});
}

export async function deleteKnowledge(id: string) {
	await api.delete(`${KNOWLEDGE_ENDPOINT}/${id}`);
}

export function hasActiveSources(sources?: KnowledgeSource[]): boolean {
	return !!sources?.some((s) => s.status === "queued" || s.status === "processing");
}

export function validateFile(file: File): string | null {
	const lower = file.name.toLowerCase();
	const allowed = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
	if (!allowed) return `Unsupported file type. Use ${ALLOWED_EXTENSIONS.join(", ")}.`;
	if (file.size > MAX_FILE_BYTES) return `File is too large. Maximum size is ${MAX_FILE_MB} MB.`;
	if (file.size === 0) return "This file is empty.";
	return null;
}

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getErrorMessage(error: unknown, fallback: string): string {
	if (axios.isAxiosError(error)) {
		return error.response?.data?.error || error.response?.data?.message || fallback;
	}
	return fallback;
}
