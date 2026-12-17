import { cn } from "@/lib/utils";

// Shared dashboard styling for the settings page (zinc dark + emerald accent).

export const panel = "rounded-xl border border-zinc-900 bg-zinc-900/20 p-5";
export const sectionLabel = "text-xs uppercase tracking-wider text-zinc-500";
export const fieldLabel = "text-xs font-medium text-zinc-300";
export const hint = "text-xs text-zinc-500";

export const inputBase = cn(
	"border-zinc-800 bg-zinc-900 text-zinc-200",
	"placeholder:text-zinc-600",
	"focus-visible:border-zinc-700 focus-visible:ring-emerald-500/30",
);

export const secondaryButton = cn(
	"inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900",
	"px-3 py-1.5 text-xs text-zinc-300 transition",
	"hover:border-zinc-700 hover:text-zinc-100",
	"disabled:cursor-not-allowed disabled:opacity-50",
);

export const primaryButton = cn(
	"inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5",
	"text-xs font-medium text-zinc-950 transition hover:bg-emerald-400",
	"disabled:cursor-not-allowed disabled:opacity-50",
);

export const badgeBase = cn(
	"inline-flex items-center gap-1 rounded border px-1.5 py-0.5",
	"text-[10px] font-medium",
);

export const soonBadge = cn(badgeBase, "border-zinc-800 bg-zinc-900 text-zinc-500");

export const errorBox = cn(
	"rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2",
	"text-xs text-red-400",
);
