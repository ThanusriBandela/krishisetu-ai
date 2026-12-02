import React from "react";
import { Navigate } from "react-router-dom";
import { useAppState } from "../state.jsx";

// Wraps a page so only a logged-in user with the right role can see it.
export default function RequireRole({ role, children }) {
  const { user, ready } = useAppState();
  if (!ready) return <p className="p-8 text-sm text-field-700/60">Loading…</p>;
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== role) return <Navigate to={user.role === "officer" ? "/govt" : "/farmer"} replace />;
  return children;
}
