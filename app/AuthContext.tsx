// app/AuthContext.tsx
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

type CurrentUser = {
  username: string;
  avatarUrl?: string;
} | null;

type AuthContextValue = {
  user: CurrentUser;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (u: CurrentUser) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/me", {
        method: "GET",
        credentials: "include",
      });
      const data = await res.json();
      if (data.ok && data.user) {
        setUser({
          username: data.user.username,
          avatarUrl: data.user.avatarUrl || undefined,
        });
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
