import type { ReactNode } from "react";
import { AppShell } from "@/features/shell/AppShell";

/** Every page of the lab. The countdown stands outside, so it has no menu. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
