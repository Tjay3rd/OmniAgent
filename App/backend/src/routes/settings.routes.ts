import path from "node:path";
import { Router, Request, Response, NextFunction } from "express";
import {
	ALLOWED_EXTENSIONS,
	uploadContextDocs,
	replaceContextDoc,
	getSourceStatus,
	getSources,
	deleteSource,
	agentConfigFull,
	agentConfigTweak,
} from "../controllers/settings.controller.js";
import { requireAuth, restrictTo } from "../middleware/auth.middleware.js";
import { verifiedLimiter } from "../middleware/rateLimit.middleware.js";
import multer from "multer";

const MAX_FILE_MB = 10;

const upload = multer({
	storage: multer.memoryStorage(), // Keep file in memory buffer
	limits: {
		fileSize: MAX_FILE_MB * 1024 * 1024, // Maximum file size in bytes
		files: 1,
	},
	// Browsers report unreliable mimetypes (.md and .csv are often wrong or empty), so we judge the file by its extension instead.
	fileFilter: (req, file, cb) => {
		const ext = path.extname(file.originalname).toLowerCase();
		if (!ALLOWED_EXTENSIONS.includes(ext)) {
			return cb(new Error(`Unsupported file type. Use ${ALLOWED_EXTENSIONS.join(", ")}`));
		}
		cb(null, true);
	},
});

// Wraps multer so its errors come back as clean JSON the UI can display, instead of a generic 500 error.
function singleFile(req: Request, res: Response, next: NextFunction) {
	upload.single("file")(req, res, (err: unknown) => {
		if (!err) return next();

		if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
			return res.status(413).json({ error: `File is too large. Maximum size is ${MAX_FILE_MB} MB.` });
		}
		const message = err instanceof Error ? err.message : "Upload failed";
		return res.status(400).json({ error: message });
	});
}

const settingsRouter = Router();

settingsRouter.use(requireAuth, verifiedLimiter);
settingsRouter.use(restrictTo("owner", "admin", "agent"));

//rag documents upload endpoint
settingsRouter.get("/knowledge/source_status/:id", getSourceStatus);
settingsRouter.get("/knowledge/get_sources", getSources);
settingsRouter.post("/knowledge/upload_file", singleFile, uploadContextDocs);
settingsRouter.put("/knowledge/replace/:id", singleFile, replaceContextDoc);
settingsRouter.delete("/knowledge/:id", deleteSource);

//Agent configuration - create/update endpoint
settingsRouter.route("/settings/agent_config").post(agentConfigFull).patch(agentConfigTweak);

export default settingsRouter;
