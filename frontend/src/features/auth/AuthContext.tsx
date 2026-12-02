"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiRequest, configureAuthRefresh } from "@/services/api";
import type { AuthResponse, UserSummary } from "@/types/auth";

interface AuthContextValue {
  user: UserSummary | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    full_name: string;
    email: string;
    phone_e164?: string | null;
    password: string;
    preferred_lang: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const res = await apiRequest<AuthResponse>("/auth/refresh", {
          method: "POST",
          _retry: true,
        });
        setAccessToken(res.access_token);
        setUser(res.user);
        return res.access_token;
      } catch {
        setAccessToken(null);
        setUser(null);
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    configureAuthRefresh(refreshSession);
    return () => {
      configureAuthRefresh(null);
    };
  }, [refreshSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const res = await apiRequest<AuthResponse>("/auth/refresh", {
          method: "POST",
          _retry: true,
        });
        if (active) {
          setAccessToken(res.access_token);
          setUser(res.user);
        }
      } catch {
        // Expected 401 when visitor has no refresh cookie yet; stay signed out cleanly.
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(res.access_token);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      phone_e164?: string | null;
      password: string;
      preferred_lang: string;
    }) => {
      const res = await apiRequest<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAccessToken(res.access_token);
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, accessToken, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
