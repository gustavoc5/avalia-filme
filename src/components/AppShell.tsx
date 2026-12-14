"use client";

import type { ReactNode } from "react";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ProfileGate } from "@/components/ProfileGate";
import { ProfileProvider } from "@/components/ProfileProvider";
import { PushOptIn } from "@/components/PushOptIn";
import { PwaRegister } from "@/components/PwaRegister";
import { SiteHeader } from "@/components/SiteHeader";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ProfileProvider>
      <PwaRegister />
      <ProfileGate>
        <SiteHeader />
        <InstallPrompt />
        <PushOptIn />
        {children}
      </ProfileGate>
    </ProfileProvider>
  );
}
