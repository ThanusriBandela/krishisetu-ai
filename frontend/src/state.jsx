import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getToken, setToken } from "./services/api.js";

const AppStateContext = createContext(null);

export function AppStateProvider({ children }) {
  const [user, setUser] = useState(null); // logged-in farmer or officer
  const [ready, setReady] = useState(false); // finished checking any saved login
  const [activeRequest, setActiveRequest] = useState(null);
  const [recommendation, setRecommendation] = useState(null);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setActiveRequest(null);
    setRecommendation(null);
  }, []);

  // Restore a saved login on page load
  useEffect(() => {
    if (!getToken()) return setReady(true);
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);

  // Any 401 from the API (expired session) logs the user out
  useEffect(() => {
    window.addEventListener("ks-unauthorized", logout);
    return () => window.removeEventListener("ks-unauthorized", logout);
  }, [logout]);

  const login = useCallback(({ token, user }) => {
    setToken(token);
    setUser(user);
  }, []);

  const changeLanguage = useCallback(async (language) => {
    setUser((u) => ({ ...u, language })); // instant
    try { await api.updateMe({ language }); } catch { /* keep the local change */ }
  }, []);

  const value = {
    user, ready, login, logout, changeLanguage,
    role: user?.role || null,
    farmer: user, // alias used by farmer pages
    activeRequest, setActiveRequest, recommendation, setRecommendation,
  };
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
