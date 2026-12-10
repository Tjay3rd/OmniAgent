import { Schema, model, Document } from "mongoose";

export interface IAgentConfig extends Document {
	tenantId: Schema.Types.ObjectId;
	systemPrompt: string;
	temperature: number;
	modelProvider: string;
	modelName: string;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

const agentConfigSchema = new Schema<IAgentConfig>(
	{
		tenantId: {
			type: Schema.Types.ObjectId,
			ref: "Tenant",
			required: true,
			unique: true, // One dedicated bot configuration per tenant business workspace
		},
		systemPrompt: {
			type: String,
			required: true,
			default: "You are a helpful customer support assistant. Keep answers concise.",
		},
		temperature: {
			type: Number,
			required: true,
			default: 1.0, // middle ground temperature by default
			min: 0.0,
			max: 2.0,
		},
		modelProvider: {
			type: String,
			required: true,
			default: "google",
		},
		modelName: {
			type: String,
			required: true,
			default: "gemini-3.1-flash-lite",
		},
		isActive: {
			type: Boolean,
			default: true,
		},
	},
	{ timestamps: true },
);

const AgentConfig = model<IAgentConfig>("AgentConfig", agentConfigSchema);
export default AgentConfig;
