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
import {
  getProfile,
  PROFILE_STORAGE_KEY,
  PROFILES,
  type Profile,
  type ProfileId,
} from "@/lib/profiles";

type ProfileContextValue = {
  ready: boolean;
  profile: Profile | null;
  profiles: Profile[];
  setProfileId: (id: ProfileId) => Promise<void>;
  clearProfile: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { profile: Profile | null };
          if (!cancelled && data.profile) {
            setProfile(data.profile);
            try {
              window.localStorage.setItem(
                PROFILE_STORAGE_KEY,
                data.profile.id,
              );
            } catch {
              // ignore
            }
            setReady(true);
            return;
          }
        }
      } catch {
        // fall through to local hint
      }
      if (cancelled) return;
      // UI hint only — server session cookie is authoritative for writes.
      try {
        const saved = window.localStorage.getItem(PROFILE_STORAGE_KEY);
        setProfile(getProfile(saved));
      } catch {
        setProfile(null);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setProfileId = useCallback(async (id: ProfileId) => {
    const next = getProfile(id);
    if (!next) return;
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile_id: id }),
    });
    if (!res.ok) {
      throw new Error("Não foi possível definir o perfil");
    }
    const data = (await res.json()) as { profile: Profile | null };
    setProfile(data.profile);
    try {
      if (data.profile) {
        window.localStorage.setItem(PROFILE_STORAGE_KEY, data.profile.id);
      }
    } catch {
      // ignore
    }
  }, []);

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
  }, []);

  const value = useMemo(
    () => ({
      ready,
      profile,
      profiles: PROFILES,
      setProfileId,
      clearProfile,
    }),
    [ready, profile, setProfileId, clearProfile],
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
