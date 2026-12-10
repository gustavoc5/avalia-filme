"use client";

import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { ProfileGate } from "@/components/ProfileGate";
import { ProfileProvider } from "@/components/ProfileProvider";
import { SiteHeader } from "@/components/SiteHeader";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ProfileProvider>
      <ProfileGate>
        <SiteHeader />
        <div className="app-main">{children}</div>
        <BottomNav />
      </ProfileGate>
    </ProfileProvider>
  );
}
