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
  PROFILE_STORAGE_KEY,
  PROFILES,
  getProfile,
  isProfileId,
  type Profile,
  type ProfileId,
} from "@/lib/profiles";

type ProfileContextValue = {
  ready: boolean;
  profile: Profile | null;
  profiles: Profile[];
  setProfileId: (id: ProfileId) => void;
  clearProfile: () => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (isProfileId(raw)) {
        setProfile(getProfile(raw));
      }
    } catch {
      // ignore
    }
    setReady(true);
  }, []);

  const setProfileId = useCallback((id: ProfileId) => {
    const next = getProfile(id);
    setProfile(next);
    try {
      if (next) window.localStorage.setItem(PROFILE_STORAGE_KEY, next.id);
    } catch {
      // ignore
    }
  }, []);

  const clearProfile = useCallback(() => {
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
