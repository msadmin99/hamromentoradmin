"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ceeprepApi, clearTokens, setTokens } from "./ceeprepApi";

const CeePrepAuthContext = createContext(null);

export function CeePrepAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const authEpoch = useRef(0);

  const loadMe = useCallback(async () => {
    const epoch = ++authEpoch.current;
    try {
      const me = await ceeprepApi.get("/profile/");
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
        setAuthError("Unable to verify your CEE Prep session. Please retry when the connection returns.");
      }
    } finally {
      if (epoch === authEpoch.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem("ceeprep_access")) {
      loadMe();
    } else {
      setLoading(false);
    }
  }, [loadMe]);

  useEffect(() => {
    const ended = () => { authEpoch.current++; setUser(null); setAuthError(null); setLoading(false); };
    window.addEventListener("ceeprep-session-ended", ended);
    return () => window.removeEventListener("ceeprep-session-ended", ended);
  }, []);

  // CEE Prep's /auth/login/ is plain simplejwt (TokenObtainPairView) --
  // it returns only {access, refresh}, never a `user` payload the way
  // DrGutka's custom login does. So checking "is this account staff?"
  // takes a real second call to /profile/ with the fresh token, rather
  // than reading it straight off the login response like Admin/src/lib/
  // auth-context.js does for DrGutka.
  const login = useCallback(async (username, password) => {
    const tokens = await ceeprepApi.post("/auth/login/", { username, password }, { auth: false });
    setTokens(tokens);
    const me = await ceeprepApi.get("/profile/");
    if (!me.is_staff) {
      clearTokens();
      throw new Error("This CEE Prep account does not have admin access.");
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
    <CeePrepAuthContext.Provider value={{ user, loading, authError, login, logout, refresh: loadMe }}>
      {children}
    </CeePrepAuthContext.Provider>
  );
}

export function useCeePrepAuth() {
  const ctx = useContext(CeePrepAuthContext);
  if (!ctx) throw new Error("useCeePrepAuth must be used within CeePrepAuthProvider");
  return ctx;
}
