"use client";

import { NativeSocketProvider } from "@/providers/nativeSocketProvider";
import { DashboardShell } from "../../components/dashboard/dashboard-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
	return (
		<NativeSocketProvider>
			<DashboardShell>{children}</DashboardShell>
		</NativeSocketProvider>
	);
}
