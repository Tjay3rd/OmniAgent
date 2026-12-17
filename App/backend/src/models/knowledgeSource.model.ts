import { Schema, model } from "mongoose";

const knowledgeSourceSchema = new Schema(
	{
		tenantId: { type: String, required: true, index: true },
		title: { type: String, required: true },
		description: { type: String, trim: true, maxlength: 500 },
		status: {
			type: String,
			enum: ["queued", "processing", "ready", "failed"],
			default: "queued",
		},
		version: { type: Number, default: 1 },
		chunkCount: { type: Number, default: 0 },
		tokenCount: { type: Number, default: 0 },
		progress: { type: Number, default: 0, min: 0, max: 100 },
		error: { type: String },
	},
	{ timestamps: true },
);

const KnowledgeSource = model("KnowledgeSource", knowledgeSourceSchema);
export default KnowledgeSource;
