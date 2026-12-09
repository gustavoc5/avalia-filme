"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  PROFILE_STORAGE_KEY,
  PROFILES,
  type Profile,
  type ProfileId,
} from "@/lib/profiles";

type ProfileContextValue = {
  ready: boolean;
  profile: Profile | null;
  profiles: Profile[];
  demoPins: boolean;
  setProfileId: (id: ProfileId, pin: string) => Promise<void>;
  clearProfile: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [demoPins, setDemoPins] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            profile: Profile | null;
            demoPins?: boolean;
          };
          if (!cancelled) {
            setDemoPins(data.demoPins === true);
            setProfile(data.profile);
            try {
              if (data.profile) {
                window.localStorage.setItem(
                  PROFILE_STORAGE_KEY,
                  data.profile.id,
                );
              } else {
                window.localStorage.removeItem(PROFILE_STORAGE_KEY);
              }
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // stay signed out
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setProfileId = useCallback(async (id: ProfileId, pin: string) => {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile_id: id, pin }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      profile?: Profile | null;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Não foi possível entrar");
    }
    setProfile(data.profile ?? null);
    try {
      if (data.profile) {
        window.localStorage.setItem(PROFILE_STORAGE_KEY, data.profile.id);
      }
    } catch {
      // ignore
    }
    router.refresh();
  }, [router]);

  const clearProfile = useCallback(async () => {
    await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clear: true }),
    });
    setProfile(null);
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore
    }
    router.refresh();
  }, [router]);

  const value = useMemo(
    () => ({
      ready,
      profile,
      profiles: PROFILES,
      demoPins,
      setProfileId,
      clearProfile,
    }),
    [ready, profile, demoPins, setProfileId, clearProfile],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile deve estar dentro de ProfileProvider");
  }
  return ctx;
}
