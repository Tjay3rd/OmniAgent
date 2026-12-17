"use client";

import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

// Placeholder data: swap for your analytics hook
const data = [
	{ day: "Mon", ai: 42, human: 8 },
	{ day: "Tue", ai: 51, human: 12 },
	{ day: "Wed", ai: 38, human: 6 },
	{ day: "Thu", ai: 63, human: 15 },
	{ day: "Fri", ai: 57, human: 11 },
	{ day: "Sat", ai: 24, human: 4 },
	{ day: "Sun", ai: 19, human: 3 },
];

const config = {
	ai: { label: "AI handled", color: "var(--chart-1)" },
	human: { label: "Human handled", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ConversationsChart() {
	return (
		<ChartContainer config={config} className="h-64 w-full">
			<AreaChart data={data} margin={{ left: 12, right: 12 }}>
				<CartesianGrid vertical={false} />
				<XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
				<ChartTooltip content={<ChartTooltipContent />} />
				<Area dataKey="ai" type="monotone" stroke="var(--color-ai)" fill="var(--color-ai)" fillOpacity={0.3} />
				<Area dataKey="human" type="monotone" stroke="var(--color-human)" fill="var(--color-human)" fillOpacity={0.3} />
			</AreaChart>
		</ChartContainer>
	);
}
