"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ceephysicsApi, clearTokens, setTokens } from "./ceephysicsApi";

const CeePhysicsAuthContext = createContext(null);

export function CeePhysicsAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const authEpoch = useRef(0);

  const loadMe = useCallback(async () => {
    const epoch = ++authEpoch.current;
    try {
      const me = await ceephysicsApi.get("/profile/");
      if (epoch !== authEpoch.current) return;
      if (!me.is_staff) {
        clearTokens();
        setUser(null);
        setAuthError(null);
        return;
      }
      setUser(me);
      setAuthError(null);
    } catch (error) {
      if (epoch !== authEpoch.current) return;
      if (error.status === 401 || error.status === 403) {
        clearTokens();
        setUser(null);
        setAuthError(null);
      } else {
        setAuthError("Unable to verify your CEE Physics session. Please retry when the connection returns.");
      }
    } finally {
      if (epoch === authEpoch.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem("ceephysics_access")) {
      loadMe();
    } else {
      setLoading(false);
    }
  }, [loadMe]);

  useEffect(() => {
    const ended = () => { authEpoch.current++; setUser(null); setAuthError(null); setLoading(false); };
    window.addEventListener("ceephysics-session-ended", ended);
    return () => window.removeEventListener("ceephysics-session-ended", ended);
  }, []);

  // Same shape as CEE Prep's /auth/login/ (plain simplejwt
  // TokenObtainPairView, {access, refresh} only) -- a second call to
  // /profile/ is what actually confirms staff access.
  const login = useCallback(async (username, password) => {
    const tokens = await ceephysicsApi.post("/auth/login/", { username, password }, { auth: false });
    setTokens(tokens);
    const me = await ceephysicsApi.get("/profile/");
    if (!me.is_staff) {
      clearTokens();
      throw new Error("This CEE Physics account does not have admin access.");
    }
    authEpoch.current++;
    setUser(me);
    setAuthError(null);
    setLoading(false);
    return me;
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    setAuthError(null);
  }, []);

  return (
    <CeePhysicsAuthContext.Provider value={{ user, loading, authError, login, logout, refresh: loadMe }}>
      {children}
    </CeePhysicsAuthContext.Provider>
  );
}

export function useCeePhysicsAuth() {
  const ctx = useContext(CeePhysicsAuthContext);
  if (!ctx) throw new Error("useCeePhysicsAuth must be used within CeePhysicsAuthProvider");
  return ctx;
}
