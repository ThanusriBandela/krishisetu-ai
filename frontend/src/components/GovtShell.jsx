import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppState } from "../state.jsx";

const NAV = [
  { to: "/govt", label: "Dashboard" },
  { to: "/govt/fleet", label: "Fleet & allocations" },
  { to: "/govt/requests", label: "Requests" },
  { to: "/govt/videos", label: "Training videos" },
];

export default function GovtShell({ children, title }) {
  const { pathname } = useLocation();
  const { user, logout } = useAppState();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-field-900">
      <header className="border-b border-white/10 px-6 py-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-grain-400">Government-supported allocation</p>
            <h1 className="font-display text-xl font-semibold text-white">{title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <nav className="flex flex-wrap gap-1">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} className={`focus-ring rounded-field px-3 py-2 text-sm ${pathname === n.to ? "bg-white/10 text-white" : "text-white/60 hover:text-white"}`}>
                  {n.label}
                </Link>
              ))}
            </nav>
            <span className="ml-2 text-xs text-white/50">{user?.name}</span>
            <button onClick={() => { logout(); navigate("/"); }} className="focus-ring rounded-field px-3 py-2 text-sm text-white/60 underline hover:text-white">Log out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
