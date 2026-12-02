import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppState } from "../state.jsx";
import { api } from "../services/api.js";
import { LANGUAGES } from "../constants.js";
import { Card, PrimaryButton } from "../components/ui.jsx";

const input = "focus-ring mt-1 w-full rounded-field border border-field-100 bg-white px-3 py-2.5 text-sm";

function Field({ label, children, hint }) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-field-700/60">{hint}</span>}
    </label>
  );
}

export default function Auth() {
  const { user, ready, login } = useAppState();
  const navigate = useNavigate();
  const [role, setRole] = useState("farmer"); // 'farmer' | 'officer'
  const [mode, setMode] = useState("login"); // 'login' | 'signup'
  const [districts, setDistricts] = useState([]);
  const [form, setForm] = useState({ language: "English" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // already logged in -> go straight to the right home page
  useEffect(() => {
    if (ready && user) navigate(user.role === "officer" ? "/govt" : "/farmer", { replace: true });
  }, [ready, user, navigate]);

  useEffect(() => { api.getDistricts().then(setDistricts).catch(() => {}); }, []);

  const states = useMemo(() => [...new Set(districts.map((d) => d.state))].sort(), [districts]);
  const districtsOfState = useMemo(() => districts.filter((d) => d.state === form.state).map((d) => d.district), [districts, form.state]);

  function switchRole(r) { setRole(r); setError(""); setForm({ language: "English" }); }
  function switchMode(m) { setMode(m); setError(""); }

  function useMyLocation() {
    if (!navigator.geolocation) return setError("Location is not available in this browser.");
    navigator.geolocation.getCurrentPosition(
      (p) => setForm((f) => ({ ...f, lat: p.coords.latitude, lng: p.coords.longitude, located: true })),
      () => setError("Could not get your location. Your district will be used instead.")
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      let result;
      if (mode === "login") {
        result = await api.login({ role, identifier: role === "farmer" ? form.mobile : form.officerId, password: form.password });
      } else {
        if (form.password !== form.confirm) throw new Error("The two passwords do not match");
        const { confirm, located, ...rest } = form;
        result = await api.signup({ role, ...rest, landAcres: rest.landAcres ? Number(rest.landAcres) : undefined });
      }
      login(result);
      navigate(result.user.role === "officer" ? "/govt" : "/farmer", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const tab = (active) =>
    `focus-ring flex-1 rounded-field px-3 py-2 text-sm font-semibold transition ${active ? "bg-field-600 text-white" : "text-field-700 hover:bg-field-50"}`;

  return (
    <div className="flex min-h-screen flex-col items-center px-5 py-10">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-field-400">Government-supported allocation</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-field-700">KrishiSetu AI</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-field-700/70">
          Farm machinery, matched to your field — by distance, cost, capacity and urgency.
        </p>
      </div>

      <Card className="w-full max-w-md p-5">
        <div className="flex gap-1 rounded-field bg-field-50 p-1" role="tablist" aria-label="Account type">
          <button role="tab" aria-selected={role === "farmer"} className={tab(role === "farmer")} onClick={() => switchRole("farmer")}>🌾 Farmer</button>
          <button role="tab" aria-selected={role === "officer"} className={tab(role === "officer")} onClick={() => switchRole("officer")}>🏛️ Govt officer</button>
        </div>

        <div className="mt-4 flex gap-4 border-b border-field-100 text-sm">
          {[["login", "Log in"], ["signup", "Sign up (new user)"]].map(([m, label]) => (
            <button key={m} onClick={() => switchMode(m)} className={`focus-ring -mb-px border-b-2 pb-2 font-medium ${mode === m ? "border-field-600 text-field-700" : "border-transparent text-field-700/50"}`}>
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3.5">
          {mode === "signup" && (
            <Field label="Full name"><input required className={input} value={form.name || ""} onChange={set("name")} autoComplete="name" /></Field>
          )}

          {role === "farmer" ? (
            <Field label="Mobile number">
              <input required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" className={input} value={form.mobile || ""} onChange={set("mobile")} placeholder="10-digit number" autoComplete="tel" />
            </Field>
          ) : (
            <Field label="Officer ID">
              <input required className={input} value={form.officerId || ""} onChange={set("officerId")} placeholder="e.g. officer.karnal" autoComplete="username" />
            </Field>
          )}

          <Field label="Password" hint={mode === "signup" ? "At least 6 characters" : undefined}>
            <input required type="password" minLength={mode === "signup" ? 6 : undefined} className={input} value={form.password || ""} onChange={set("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          </Field>

          {mode === "signup" && (
            <>
              <Field label="Confirm password"><input required type="password" className={input} value={form.confirm || ""} onChange={set("confirm")} autoComplete="new-password" /></Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="State">
                  <select required className={input} value={form.state || ""} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value, district: "" }))}>
                    <option value="">Select…</option>
                    {states.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="District">
                  <select required className={input} value={form.district || ""} onChange={set("district")} disabled={!form.state}>
                    <option value="">Select…</option>
                    {districtsOfState.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </Field>
              </div>

              {role === "farmer" && (
                <>
                  <Field label="Village"><input className={input} value={form.village || ""} onChange={set("village")} /></Field>
                  <button type="button" onClick={useMyLocation} className="focus-ring text-xs text-field-600 underline">
                    {form.located ? "✓ Exact location saved" : "📍 Use my exact location (helps find the nearest machine)"}
                  </button>
                  <Field label="Your language" hint="The app will speak to you in this language, and voice input will listen for it.">
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {LANGUAGES.map((l) => (
                        <button type="button" key={l.name} onClick={() => setForm((f) => ({ ...f, language: l.name }))}
                          className={`focus-ring rounded-field border px-2 py-2.5 text-sm transition ${form.language === l.name ? "border-field-600 bg-field-600 text-white" : "border-field-100 text-ink hover:border-field-400"}`}>
                          {l.native}
                        </button>
                      ))}
                    </div>
                  </Field>
                </>
              )}

              {role === "officer" && (
                <Field label="Officer access code" hint="Given to authorised agriculture department staff.">
                  <input required type="password" className={input} value={form.accessCode || ""} onChange={set("accessCode")} />
                </Field>
              )}
            </>
          )}

          {error && <p role="alert" className="rounded-field bg-soil-400/10 px-3 py-2 text-sm text-soil-600">{error}</p>}

          <PrimaryButton type="submit" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </PrimaryButton>
        </form>

        <p className="mt-4 text-center text-xs text-field-700/60">
          {mode === "login" ? "New here? " : "Already registered? "}
          <button className="focus-ring font-medium text-field-600 underline" onClick={() => switchMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>
      </Card>
    </div>
  );
}
