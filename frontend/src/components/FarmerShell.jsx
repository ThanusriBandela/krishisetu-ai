import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppState } from "../state.jsx";
import { useT } from "../i18n/index.jsx";
import { LANGUAGES } from "../constants.js";

export default function FarmerShell({ children, title, backTo }) {
  const { user, logout, changeLanguage } = useAppState();
  const t = useT();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-field-100 bg-white/70 px-5 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-md items-start justify-between gap-3">
          <div>
            {backTo ? (
              <Link to={backTo} className="focus-ring text-xs text-field-400">← {t("back")}</Link>
            ) : (
              <p className="text-xs font-semibold uppercase tracking-widest text-field-400">KrishiSetu AI</p>
            )}
            <h1 className="font-display text-xl font-semibold text-field-700">{title}</h1>
          </div>
          <div className="text-right text-xs text-field-700/60">
            <p className="font-medium text-ink">{user?.name}</p>
            <p>{user?.village} · {user?.district}</p>
            <div className="mt-1 flex items-center justify-end gap-2">
              <select aria-label={t("language")} value={user?.language} onChange={(e) => changeLanguage(e.target.value)} className="focus-ring rounded border border-field-100 bg-white px-1 py-0.5 text-xs">
                {LANGUAGES.map((l) => <option key={l.name} value={l.name}>{l.native}</option>)}
              </select>
              <button onClick={() => { logout(); navigate("/"); }} className="focus-ring underline">{t("logout")}</button>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md px-5 py-6">{children}</main>
    </div>
  );
}
