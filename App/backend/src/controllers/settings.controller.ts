import path from "node:path";
import mammoth from "mammoth";
import { deleteSourceVectors } from "../services/embedding.service.js";
import mongoose from "mongoose";
import { PDFParse } from "pdf-parse";
import { Request, Response, NextFunction } from "express";
import { enqueueIndexing } from "../queues/indexing.queue.js";
import KnowledgeSource from "../models/knowledgeSource.model.js";
import { agentConfigSchema, agentConfigPatchSchema } from "omni-shared";
import AgentConfig from "../models/agentConfig.model.js";

/* ---------------------------------------------------------------------------
 Shared settings and small helpers
 ---------------------------------------------------------------------------*/

export const ALLOWED_EXTENSIONS = [".pdf", ".md", ".txt", ".docx", ".csv"];

const MAX_PASTE_CHARS = 100_000; // keep in sync with the frontend
const MAX_TITLE_CHARS = 120;
const MAX_DESCRIPTION_CHARS = 500;
const IN_PROGRESS = ["queued", "processing"];

// An error that carries the HTTP status we want to send back to the browser.
class HttpError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

// Known problems become clean JSON; anything unexpected goes to your error middleware.
function handleError(error: unknown, res: Response, next: NextFunction) {
	if (error instanceof HttpError) {
		return res.status(error.status).json({ error: error.message });
	}
	return next(error);
}

// The tenant always comes from the logged-in user (JWT), never from the request body.
function getTenantId(req: Request): string {
	const tenantId = req.user?.tenantId;
	if (!tenantId) throw new HttpError(401, "Unauthorized! Tenant Id is missing");
	return tenantId;
}

function getValidId(req: Request): string {
	const id = String(req.params.id);
	if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid document id");
	return id;
}

// Returns undefined when the field was not sent, so "not sent" differs from "cleared".
function readDescription(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const clean = value.trim();
	if (clean.length > MAX_DESCRIPTION_CHARS) {
		throw new HttpError(400, `Description must be ${MAX_DESCRIPTION_CHARS} characters or less`);
	}
	return clean;
}

// Turns an uploaded file into plain text. Each file type needs its own "reader".
async function extractText(file: Express.Multer.File): Promise<string> {
	const ext = path.extname(file.originalname).toLowerCase();
	if (!ALLOWED_EXTENSIONS.includes(ext)) {
		throw new HttpError(415, `Unsupported file type. Use ${ALLOWED_EXTENSIONS.join(", ")}`);
	}

	let text = "";
	try {
		if (ext === ".pdf") {
			const parser = new PDFParse({ data: file.buffer });
			try {
				text = (await parser.getText()).text;
			} finally {
				await parser.destroy();
			}
		} else if (ext === ".docx") {
			text = (await mammoth.extractRawText({ buffer: file.buffer })).value;
		} else {
			// .txt, .md and .csv are already plain text
			text = file.buffer.toString("utf-8");
		}
	} catch {
		throw new HttpError(422, "Could not read this file. It may be corrupted or password protected.");
	}

	text = text.replace(/^\uFEFF/, "").trim(); // drop the invisible "BOM" some editors add
	if (!text) {
		throw new HttpError(422, ext === ".pdf" ? "Scanned PDF has no selectable text" : "No text found in file");
	}
	return text;
}

// The text can arrive two ways: an uploaded file, or pasted text in the form.
async function readIncomingText(req: Request): Promise<string> {
	const file = req.file;
	const pasted = typeof req.body.text === "string" ? req.body.text : "";

	if (file && pasted.trim()) throw new HttpError(400, "Send either a file or pasted text, not both");
	if (file) return extractText(file);

	if (!pasted.trim()) throw new HttpError(400, "No file or text provided");
	if (pasted.length > MAX_PASTE_CHARS) {
		throw new HttpError(413, `Pasted text is too long. Maximum is ${MAX_PASTE_CHARS} characters`);
	}
	return pasted.trim();
}

// Puts the indexing job in the queue. If that fails, mark the document as failed so it does not sit on "queued" forever with nothing working on it.
async function enqueueOrFail(job: Parameters<typeof enqueueIndexing>[0]) {
	try {
		await enqueueIndexing(job);
	} catch (error) {
		await KnowledgeSource.updateOne(
			{ _id: job.sourceId },
			{ status: "failed", error: "Could not start indexing. Please try again." },
		);
		throw error;
	}
}

//utility fn
function toDto(doc: { modelName: string; temperature: number; systemPrompt: string; isActive: boolean }) {
	// Return only what the form knows about, not _id/tenantId/etc.
	const { modelName, temperature, systemPrompt, isActive } = doc;
	return { modelName, temperature, systemPrompt, isActive };
}

// ---------------------------------------------------------------------------
// 1. Upload Context Docs (file OR pasted text)
// ---------------------------------------------------------------------------
export const uploadContextDocs = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
	try {
		//1. who is asking, and what did they send?
		const tenantId = getTenantId(req);
		const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
		const description = readDescription(req.body.description);

		if (!title) throw new HttpError(400, "Document title is missing");
		if (title.length > MAX_TITLE_CHARS) {
			throw new HttpError(400, `Title must be ${MAX_TITLE_CHARS} characters or less`);
		}

		//2. turn the file (or pasted text) into plain text
		const rawText = await readIncomingText(req);

		//3. create the record with status "queued", then hand the work to the queue
		const source = await KnowledgeSource.create({ tenantId, title, description });
		await enqueueOrFail({ tenantId, sourceId: source.id, title, text: rawText, version: source.version });

		return res.status(202).json({ sourceId: source.id, status: "queued" });
	} catch (error) {
		return handleError(error, res, next);
	}
};

// ---------------------------------------------------------------------------
// 2. Replace an existing document with a newer version
// ---------------------------------------------------------------------------
export const replaceContextDoc = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
	try {
		const tenantId = getTenantId(req);
		const id = getValidId(req);
		const description = readDescription(req.body.description);

		// Read the new file FIRST. A bad file should be rejected before we touch the record.
		const rawText = await readIncomingText(req);

		// "Claim" the document in one single database step: it only matches if nobody is indexing it right now. Two simultaneous replaces can't both win.
		const source = await KnowledgeSource.findOneAndUpdate(
			{ _id: id, tenantId, status: { $nin: IN_PROGRESS } },
			{
				$inc: { version: 1 },
				$set: {
					status: "queued",
					chunkCount: 0,
					tokenCount: 0,
					progress: 0,
					...(description !== undefined && { description }),
				},
				$unset: { error: 1 },
			},
			{ new: true },
		);

		if (!source) {
			const exists = await KnowledgeSource.exists({ _id: id, tenantId });
			if (!exists) throw new HttpError(404, "Document not found");
			throw new HttpError(409, "This document is still being indexed. Try again when it finishes.");
		}

		// Same sourceId as before. Your indexing code already clears the old vectors for a
		// sourceId before saving the new ones, so nothing is duplicated.
		await enqueueOrFail({ tenantId, sourceId: source.id, title: source.title, text: rawText, version: source.version });

		return res.status(202).json({ sourceId: source.id, status: "queued" });
	} catch (error) {
		return handleError(error, res, next);
	}
};

// ---------------------------------------------------------------------------
// 3. Delete a document and its vectors
// ---------------------------------------------------------------------------
export const deleteSource = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
	try {
		const tenantId = getTenantId(req);
		const id = getValidId(req);

		const source = await KnowledgeSource.findOne({ _id: id, tenantId }).lean();
		if (!source) throw new HttpError(404, "Document not found");

		// A running job would save new vectors AFTER we deleted them, leaving ghosts behind.
		if (IN_PROGRESS.includes(source.status)) {
			throw new HttpError(409, "This document is still being indexed. Try again when it finishes.");
		}

		// Vectors first, record second. If the vector delete fails, the record stays so the user can retry, instead of leaving invisible vectors the AI could still quote.
		await deleteSourceVectors(tenantId, id);

		const result = await KnowledgeSource.deleteOne({ _id: id, tenantId, status: { $nin: IN_PROGRESS } });
		if (result.deletedCount === 0) {
			throw new HttpError(409, "This document just started indexing. Try again when it finishes.");
		}

		return res.status(204).send();
	} catch (error) {
		return handleError(error, res, next);
	}
};

// ---------------------------------------------------------------------------
// 4. Progress status for one document
// ---------------------------------------------------------------------------
export const getSourceStatus = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
	try {
		const tenantId = getTenantId(req);
		const id = getValidId(req);

		const source = await KnowledgeSource.findOne({ _id: id, tenantId }).lean();
		if (!source) throw new HttpError(404, "Not found");

		return res.json({
			title: source.title,
			status: source.status,
			chunkCount: source.chunkCount,
			tokenCount: source.tokenCount,
			progress: source.progress,
			error: source.error,
		});
	} catch (error) {
		return handleError(error, res, next);
	}
};

// ---------------------------------------------------------------------------
// 5. List all documents for this tenant (newest first)
// ---------------------------------------------------------------------------
export const getSources = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
	try {
		const tenantId = getTenantId(req);

		// find() returns [] when nothing matches (never null), so no "not found" check needed.
		const sources = await KnowledgeSource.find({ tenantId }).select("-__v -tenantId").sort({ createdAt: -1 }).lean();

		return res.json({ sources });
	} catch (error) {
		return handleError(error, res, next);
	}
};

// ---------------------------------------------------------------------------
// 6. Tenant AI Settings
// ---------------------------------------------------------------------------
export async function agentConfigFull(req: Request, res: Response, next: NextFunction): Promise<any> {
	try {
		// The tenant comes from the JWT. Any tenantId the browser sends is thrown away.
		const tenantId = getTenantId(req);
		const { tenantId: _ignoredClientTenantId, ...rest } = req.body;

		const parsed = agentConfigSchema.safeParse(rest);
		if (!parsed.success) {
			return res.status(400).json({ errors: parsed.error.issues });
		}

		const created = await AgentConfig.create({ tenantId, ...parsed.data });
		return res.status(201).json(toDto(created));
	} catch (err: unknown) {
		// Your unique index on tenantId enforces one config per tenant.
		if ((err as { code?: number }).code === 11000) {
			return res.status(409).json({ error: "Agent Config FIle Already Exists" });
		}
		return handleError(err, res, next);
	}
}

export async function agentConfigTweak(req: Request, res: Response, next: NextFunction): Promise<any> {
	try {
		const tenantId = getTenantId(req);
		const { tenantId: _ignoredClientTenantId, ...rest } = req.body;

		const parsed = agentConfigPatchSchema.safeParse(rest);
		if (!parsed.success) {
			return res.status(400).json({ errors: parsed.error.issues });
		}

		const updated = await AgentConfig.findOneAndUpdate(
			{ tenantId },
			{ $set: parsed.data },
			{ new: true, runValidators: true, upsert: false },
		);

		if (!updated) {
			return res.status(404).json({ error: "Agent config not found" });
		}

		return res.status(200).json(toDto(updated));
	} catch (err) {
		return handleError(err, res, next);
	}
}
