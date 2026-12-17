// workers/indexing.worker.ts
import { Worker } from "bullmq";
import { getRedisConnection } from "../config/redis.js";
import { INDEXING_QUEUE, IndexingJobData } from "../queues/indexing.queue.js";
import { indexDocument } from "../services/embedding.service.js";
import KnowledgeSource from "../models/knowledgeSource.model.js";
import KnowledgeChunk from "../models/chunks.model.js";

export function startIndexingWorker() {
	const worker = new Worker<IndexingJobData>(
		INDEXING_QUEUE,
		async (job) => {
			const { tenantId, sourceId, title, text, version } = job.data;
			// attemptsMade counts attempts finished before this one
			const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

			try {
				// Start of every attempt: make sure you have the right version, your're not repeating a done job, clear any old error and restart the progress bar.
				const freshClaim = await KnowledgeSource.findOneAndUpdate(
					{ _id: sourceId, version, status: { $ne: "ready" } },
					{ status: "processing", progress: 0, $unset: { error: 1 } },
					{ new: true },
				);
				if (!freshClaim) {
					console.log("[embed] already done, skipping", sourceId);
					return;
				}

				// The database is the "scoreboard" the UI reads, so progress has to be written there too. We only write when the whole-number percent actually changes.
				let lastWritten = -1;

				const { chunkCount, tokenCount } = await indexDocument(
					tenantId,
					sourceId,
					title,
					text,
					version,
					async (percent) => {
						await job.updateProgress(percent);
						const rounded = Math.round(percent);
						if (rounded === lastWritten) return;
						lastWritten = rounded;
						await KnowledgeSource.updateOne({ _id: sourceId }, { progress: rounded });
					},
				);

				const finalResult = await KnowledgeSource.updateOne(
					{ _id: sourceId },
					{ status: "ready", chunkCount, tokenCount, progress: 100 },
				);

				if (finalResult.matchedCount === 0) {
					// A newer replace happened while we were working.Throw our own results away.
					await KnowledgeChunk.deleteMany({
						sourceId,
						version,
					});
				}
			} catch (err) {
				if (isLastAttempt) {
					await KnowledgeSource.updateOne(
						{ _id: sourceId },
						{
							status: "failed",
							error: err instanceof Error ? err.message : String(err),
						},
					);
				}
				throw err; // rethrow so BullMQ records it and retries
			}
		},
		{
			connection: getRedisConnection(),
			concurrency: 1, // one document at a time
		},
	);

	worker.on("error", (err) => console.error("Indexing worker error", err));
	return worker;
}
