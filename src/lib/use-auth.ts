import { useEffect, useState, useCallback } from "react";
import { api, getToken, setToken } from "@/lib/api";
import { refreshCatalog } from "@/lib/trips-store";

export type Profile = {
  id: string;
  nombre: string | null;
  telefono: string | null;
  documento: string | null;
  avatar_url: string | null;
  avatar_public_url?: string | null;
};

export type AppUser = {
  id: string;
  email: string;
};

export type AppRole = "admin" | "pasajero" | "conductor";

type MeResponse = {
  user: AppUser;
  profile: Profile;
  roles: AppRole[];
};

type AuthPayload = MeResponse & { access_token: string };

let cachedUser: AppUser | null = null;
let cachedProfile: Profile | null = null;
let cachedRoles: AppRole[] = [];
let cachedReady = true;
let bootstrapped = false;
const sessionListeners = new Set<() => void>();
const roleListeners = new Set<() => void>();
const profileListeners = new Set<() => void>();

function emitSession() {
  sessionListeners.forEach((l) => l());
}
function emitRoles() {
  roleListeners.forEach((l) => l());
}
function emitProfile() {
  profileListeners.forEach((l) => l());
}

function applyAuth(data: MeResponse | null) {
  cachedUser = data?.user ?? null;
  cachedProfile = data?.profile ?? null;
  cachedRoles = data?.roles ?? [];
  emitSession();
  emitRoles();
  emitProfile();
}

async function loadMe() {
  if (!getToken()) {
    cachedReady = true;
    applyAuth(null);
    return;
  }
  try {
    const data = await api<MeResponse>("/auth/me");
    applyAuth(data);
  } catch {
    setToken(null);
    applyAuth(null);
  } finally {
    cachedReady = true;
    emitSession();
  }
}

function bootstrap() {
  if (bootstrapped || typeof window === "undefined") return;
  bootstrapped = true;
  if (getToken()) cachedReady = false;
  void loadMe();
}

export function applyLogin(payload: AuthPayload) {
  setToken(payload.access_token);
  applyAuth(payload);
  void refreshCatalog();
}

export function refreshProfile(profile: Profile) {
  cachedProfile = profile;
  emitProfile();
}

export function useAuth() {
  bootstrap();
  const [user, setUser] = useState<AppUser | null>(cachedUser);
  const [roles, setRoles] = useState<AppRole[]>(cachedRoles);
  const [profile, setProfile] = useState<Profile | null>(cachedProfile);
  const [ready, setReady] = useState(cachedReady);

  useEffect(() => {
    const onSession = () => {
      setUser(cachedUser);
      setReady(cachedReady);
    };
    const onRoles = () => setRoles([...cachedRoles]);
    const onProfile = () => setProfile(cachedProfile);
    sessionListeners.add(onSession);
    roleListeners.add(onRoles);
    profileListeners.add(onProfile);
    onSession();
    onRoles();
    onProfile();
    return () => {
      sessionListeners.delete(onSession);
      roleListeners.delete(onRoles);
      profileListeners.delete(onProfile);
    };
  }, []);

  const isAdmin = roles.includes("admin");
  const isDriver = roles.includes("conductor");
  const homeTo: "/admin" | "/conductor" | "/" = isAdmin ? "/admin" : isDriver ? "/conductor" : "/";

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setToken(null);
    applyAuth(null);
    void refreshCatalog();
  }, []);

  return { user, profile, roles, isAdmin, isDriver, homeTo, isAuthenticated: !!user, ready, signOut };
}
