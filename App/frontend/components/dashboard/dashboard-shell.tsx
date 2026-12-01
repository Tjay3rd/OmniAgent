"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, CreditCard, LayoutDashboard, MessageSquare, Settings, type LucideIcon } from "lucide-react";
import {
	Sidebar,
	SidebarContent,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface NavItem {
	title: string;
	href: string;
	icon: LucideIcon;
	/** Route prefix used for the active state (defaults to href) */
	match?: string;
	exact?: boolean;
}

// Add or reorder tabs here
const NAV_ITEMS: NavItem[] = [
	{
		title: "Home",
		href: "/dashboard",
		icon: LayoutDashboard,
		exact: true,
	},
	{ title: "Chats", href: "/dashboard/chats", icon: MessageSquare },
	{ title: "Billing", href: "/dashboard/billing", icon: CreditCard },
	{
		title: "Settings",
		href: "/dashboard/settings/widget",
		match: "/dashboard/settings",
		icon: Settings,
	},
];

function isActive(pathname: string, item: NavItem) {
	const base = item.match ?? item.href;
	return item.exact ? pathname === base : pathname.startsWith(base);
}

export function DashboardShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const current = NAV_ITEMS.find((item) => isActive(pathname, item));

	return (
		<div className="dark bg-background text-foreground">
			<SidebarProvider>
				<Sidebar collapsible="icon">
					<SidebarHeader>
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton size="lg" asChild>
									<Link href="/dashboard">
										<div
											className={cn(
												"flex size-8 items-center justify-center",
												"rounded-lg bg-emerald-500/10",
												"text-emerald-400",
											)}
										>
											<Bot className="size-4" />
										</div>
										<span className="font-semibold">OmniAgent</span>
									</Link>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarHeader>

					<SidebarContent>
						<SidebarGroup>
							<SidebarGroupContent>
								<SidebarMenu>
									{NAV_ITEMS.map((item) => (
										<SidebarMenuItem key={item.href}>
											<SidebarMenuButton asChild isActive={isActive(pathname, item)} tooltip={item.title}>
												<Link href={item.href}>
													<item.icon />
													<span>{item.title}</span>
												</Link>
											</SidebarMenuButton>
										</SidebarMenuItem>
									))}
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					</SidebarContent>

					<SidebarRail />
				</Sidebar>

				<SidebarInset className="h-svh overflow-hidden">
					<header className={cn("flex h-12 shrink-0 items-center gap-2", "border-b px-4")}>
						<SidebarTrigger className="-ml-1" />
						<Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
						<h1 className="text-sm font-medium">{current?.title ?? "Dashboard"}</h1>
					</header>

					{/* Pages scroll inside this container */}
					<div className="min-h-0 flex-1 overflow-auto">{children}</div>
				</SidebarInset>
			</SidebarProvider>
		</div>
	);
}
