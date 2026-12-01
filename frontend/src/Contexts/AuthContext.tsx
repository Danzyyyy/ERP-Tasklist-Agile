// src/Contexts/AuthContext.tsx
import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import AuthService from "@/Services/AuthService";
import { AUTH_UNAUTHORIZED_EVENT } from "@/Services/Common/Base";
import { AUTH_QUERY_KEYS } from "@/Constants/AuthConstant";
import { sessionUtils } from "@/Utils/sessionUtils";
import type { User, UserRole } from "@/Types/auth";

export interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string, rememberSession?: boolean) => Promise<User>;
  logout: () => void;
  isRole: (requiredRole: UserRole | UserRole[]) => boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

function enrichUserDisplayName(profile: User): User {
  const cachedName = sessionUtils.getCachedUserName();
  if ((!profile.name || profile.name === "User") && cachedName) {
    return { ...profile, name: cachedName };
  }
  return profile;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string | null>(() => sessionUtils.getToken());
  const [role, setRoleState] = useState<UserRole | null>(() => sessionUtils.getActiveRole());

  const {
    data: userData,
    isLoading: isUserLoading,
    isError: isUserError,
  } = useQuery({
    queryKey: AUTH_QUERY_KEYS.me(),
    queryFn: async (): Promise<User | null> => {
      if (!token) return null;
      const res = await AuthService.getMe();
      const profile = res.data;
      if (!profile) {
        throw new Error("Profil pengguna F-1 tidak valid.");
      }
      if (profile.role) {
        sessionUtils.setActiveRole(profile.role);
        setRoleState(profile.role);
      }
      return enrichUserDisplayName(profile);
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (isUserError && token) {
      sessionUtils.clearSession();
      setTokenState(null);
      setRoleState(null);
    }
  }, [isUserError, token]);

  const user = useMemo<User | null>(() => {
    if (!token || !userData) return null;
    return userData;
  }, [token, userData]);

  const isHandlingUnauthorizedRef = useRef(false);

  useEffect(() => {
    const handleUnauthorized = (event: Event) => {
      if (isHandlingUnauthorizedRef.current) return;
      isHandlingUnauthorizedRef.current = true;
      sessionUtils.clearSession();
      setTokenState(null);
      setRoleState(null);
      queryClient.clear();
      const customEvent = event as CustomEvent<{ message?: string }>;
      toast.error(customEvent.detail?.message || "Sesi berakhir. Silakan login kembali.");
      setTimeout(() => {
        isHandlingUnauthorizedRef.current = false;
      }, 1500);
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [queryClient]);

  const login = useCallback(
    async (username: string, password: string, rememberSession = true): Promise<User> => {
      const loginRes = await AuthService.login({ username, password });
      const accessToken = loginRes.data?.accessToken;
      if (!accessToken) {
        throw new Error("Token akses tidak diterima dari layanan autentikasi.");
      }

      sessionUtils.setToken(accessToken, rememberSession);
      const accountName = loginRes.data?.account?.name || username;
      if (accountName) {
        sessionUtils.setCachedUserName(accountName);
      }

      try {
        const meRes = await AuthService.getMe();
        const profile = meRes.data;
        if (!profile) {
          throw new Error("Gagal mengambil profil akun dari server.");
        }
        const resolvedUser = enrichUserDisplayName(profile);
        sessionUtils.setActiveRole(resolvedUser.role);
        setTokenState(accessToken);
        setRoleState(resolvedUser.role);
        queryClient.setQueryData(AUTH_QUERY_KEYS.me(), resolvedUser);
        await queryClient.invalidateQueries();
        toast.success(`Berhasil masuk sebagai ${resolvedUser.name}`);
        return resolvedUser;
      } catch (err) {
        sessionUtils.clearSession();
        setTokenState(null);
        setRoleState(null);
        throw err;
      }
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    sessionUtils.clearSession();
    setTokenState(null);
    setRoleState(null);
    queryClient.clear();
    toast.info("Anda telah keluar dari sesi sistem.");
  }, [queryClient]);

  const isRole = useCallback(
    (requiredRole: UserRole | UserRole[]) => {
      if (!role) return false;
      if (Array.isArray(requiredRole)) {
        return requiredRole.includes(role);
      }
      return role === requiredRole;
    },
    [role],
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      role: user?.role ?? role,
      token,
      isLoading: Boolean(token) && isUserLoading,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
      isRole,
    }),
    [user, role, token, isUserLoading, login, logout, isRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
