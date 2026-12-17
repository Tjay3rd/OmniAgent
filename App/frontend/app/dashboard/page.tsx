import { ChartCard, StatCard } from "../../components/dashboard/home/card";
import { ConversationsChart } from "../../components/dashboard/conversations-chart";
import { cn } from "../../lib/utils";

// Placeholder stats: wire to analytics later
const STATS = [
	{ title: "Conversations", value: "—", hint: "Last 30 days" },
	{ title: "AI resolution rate", value: "—", hint: "No human needed" },
	{ title: "Avg. first response", value: "—", hint: "On handoffs" },
	{ title: "Open tickets", value: "—", hint: "Needs attention" },
];

export default function HomePage() {
	return (
		<div className="space-y-6 p-6">
			<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				{STATS.map((stat) => (
					<StatCard key={stat.title} {...stat} />
				))}
			</div>

			<div className="grid gap-4 lg:grid-cols-2">
				<ChartCard title="Conversations" description="AI vs human handled">
					<ConversationsChart />
				</ChartCard>

				<ChartCard title="Next chart" description="Placeholder">
					<div
						className={cn(
							"flex h-64 items-center justify-center rounded-lg",
							"border border-dashed text-sm text-muted-foreground",
						)}
					>
						Chart goes here
					</div>
				</ChartCard>
			</div>
		</div>
	);
}
