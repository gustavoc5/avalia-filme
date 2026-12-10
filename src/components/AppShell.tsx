"use client";

import type { ReactNode } from "react";
import { ProfileGate } from "@/components/ProfileGate";
import { ProfileProvider } from "@/components/ProfileProvider";
import { SiteHeader } from "@/components/SiteHeader";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ProfileProvider>
      <ProfileGate>
        <SiteHeader />
        {children}
      </ProfileGate>
    </ProfileProvider>
  );
}
