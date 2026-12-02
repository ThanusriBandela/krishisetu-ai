import React, { useEffect, useMemo, useState } from "react";
import GovtShell from "../components/GovtShell.jsx";
import { api } from "../services/api.js";
import { CROPS, OPERATIONS, MACHINE_TYPES } from "../constants.js";

const STATUS_STYLE = {
  Available: "bg-field-400/30 text-field-100",
  Allocated: "bg-grain-400/25 text-grain-400",
  Maintenance: "bg-soil-400/30 text-white",
};
const inp = "focus-ring rounded-field border border-white/20 bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/40";

function Tile({ label, value, sub, tone }) {
  const color = tone === "good" ? "text-field-100" : tone === "warn" ? "text-grain-400" : tone === "bad" ? "text-soil-400" : "text-white";
  return (
    <div className="rounded-field bg-white/5 p-4">
      <p className="text-xs uppercase tracking-wide text-white/50">{label}</p>
      <p className={`mt-1 font-display text-3xl font-semibold ${color}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-white/40">{sub}</p>}
    </div>
  );
}

export default function FleetTracking() {
  const [fleet, setFleet] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState({ status: "", type: "", q: "" });
  const [adding, setAdding] = useState(false);
  const [districts, setDistricts] = useState([]);

  const load = () => api.getFleet().then(setFleet).catch((e) => setError(e.message));
  useEffect(() => { load(); api.getDistricts().then(setDistricts).catch(() => {}); }, []);

  async function act(fn) {
    setError("");
    try { await fn(); await load(); } catch (e) { setError(e.message); }
  }

  const shown = useMemo(() => {
    if (!fleet) return [];
    const q = filter.q.trim().toLowerCase();
    return fleet.machines.filter(
      (m) =>
        (!filter.status || m.status === filter.status) &&
        (!filter.type || m.type === filter.type) &&
        (!q || `${m.id} ${m.name} ${m.district} ${m.location} ${m.allocatedTo?.farmerName || ""}`.toLowerCase().includes(q))
    );
  }, [fleet, filter]);

  if (!fleet) return <GovtShell title="Fleet & allocations"><p className="text-white/60">{error || "Loading…"}</p></GovtShell>;
  const { totals } = fleet;

  return (
    <GovtShell title="Fleet & allocations">
      {error && <p role="alert" className="mb-4 rounded-field bg-soil-400/20 px-4 py-2 text-sm text-white">{error}</p>}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Tile label="Total machines" value={totals.total} />
        <Tile label="Allocated" value={totals.allocated} sub="currently with farmers" tone="warn" />
        <Tile label="Remaining (available)" value={totals.available} sub="ready to allocate" tone="good" />
        <Tile label="Under maintenance" value={totals.maintenance} tone="bad" />
      </div>

      <section className="mt-6 rounded-field bg-white/5 p-5">
        <h2 className="font-display text-lg font-semibold text-white">By machine type</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm text-white/80">
            <thead className="text-xs uppercase tracking-wide text-white/40">
              <tr><th className="py-2 pr-4">Type</th><th className="pr-4">Total</th><th className="pr-4">Allocated</th><th className="pr-4">Remaining</th><th>Maintenance</th></tr>
            </thead>
            <tbody>
              {fleet.byType.map((r) => (
                <tr key={r.type} className="border-t border-white/10">
                  <td className="py-2 pr-4 font-medium text-white">{r.type}</td><td className="pr-4">{r.total}</td>
                  <td className="pr-4 text-grain-400">{r.allocated}</td><td className="pr-4 text-field-100">{r.available}</td><td>{r.maintenance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 rounded-field bg-white/5 p-5">
        <h2 className="font-display text-lg font-semibold text-white">Current allocations · {fleet.allocations.length}</h2>
        {fleet.allocations.length === 0 && <p className="mt-2 text-sm text-white/50">No machines are allocated right now.</p>}
        <div className="mt-3 space-y-2">
          {fleet.allocations.map((a) => (
            <div key={a.machineId} className="flex flex-wrap items-center justify-between gap-3 rounded-field bg-white/5 px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-white">{a.machineName} <span className="text-white/40">({a.machineId})</span> → {a.farmerName}, {a.village}</p>
                <p className="text-xs text-white/50">
                  {a.crop}{a.acres ? ` · ${a.acres} acres` : ""} · needed from {a.from} · request {a.requestId}
                  {a.approvedAt ? ` · approved ${new Date(a.approvedAt).toLocaleDateString()}` : ""}{a.approvedBy ? ` by ${a.approvedBy}` : ""}
                </p>
              </div>
              <button onClick={() => window.confirm(`Mark ${a.machineName} (${a.machineId}) as returned?`) && act(() => api.releaseMachine(a.machineId))}
                className="focus-ring rounded-field border border-white/30 px-3 py-1.5 text-xs text-white hover:bg-white/10">
                ✔ Mark returned
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-field bg-white/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-white">All machines · {shown.length}</h2>
          <button onClick={() => setAdding((a) => !a)} className="focus-ring rounded-field bg-field-400 px-3 py-1.5 text-sm font-semibold text-white hover:bg-field-600">
            {adding ? "Close" : "+ Add machine"}
          </button>
        </div>

        {adding && <AddMachine districts={districts} onDone={() => { setAdding(false); load(); }} onError={setError} />}

        <div className="mt-3 flex flex-wrap gap-2">
          <input className={inp} placeholder="Search id, name, district, farmer…" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} />
          <select className={inp} value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
            <option value="" className="text-field-900">All statuses</option>
            {["Available", "Allocated", "Maintenance"].map((s) => <option key={s} className="text-field-900">{s}</option>)}
          </select>
          <select className={inp} value={filter.type} onChange={(e) => setFilter((f) => ({ ...f, type: e.target.value }))}>
            <option value="" className="text-field-900">All types</option>
            {fleet.byType.map((r) => <option key={r.type} className="text-field-900">{r.type}</option>)}
          </select>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm text-white/80">
            <thead className="text-xs uppercase tracking-wide text-white/40">
              <tr><th className="py-2 pr-3">Machine</th><th className="pr-3">Location</th><th className="pr-3">Status</th><th className="pr-3">With</th><th></th></tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.id} className="border-t border-white/10 align-top">
                  <td className="py-2 pr-3"><p className="font-medium text-white">{m.name}</p><p className="text-xs text-white/40">{m.id} · {m.type}</p></td>
                  <td className="pr-3">
                    {m.location}, {m.district}
                    <a className="ml-1 text-xs text-grain-400 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${m.lat}&mlon=${m.lng}#map=12/${m.lat}/${m.lng}`}>map</a>
                  </td>
                  <td className="pr-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[m.status] || "bg-white/10"}`}>{m.status}</span></td>
                  <td className="pr-3 text-xs">{m.allocatedTo ? `${m.allocatedTo.farmerName} (${m.allocatedTo.village})` : "—"}</td>
                  <td className="text-right">
                    {m.status === "Available" && <button className="focus-ring text-xs text-white/60 underline hover:text-white" onClick={() => act(() => api.setMachineStatus(m.id, "Maintenance"))}>Send to maintenance</button>}
                    {m.status === "Maintenance" && <button className="focus-ring text-xs text-white/60 underline hover:text-white" onClick={() => act(() => api.setMachineStatus(m.id, "Available"))}>Mark available</button>}
                  </td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-white/40">No machines match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </GovtShell>
  );
}

function AddMachine({ districts, onDone, onError }) {
  const [f, setF] = useState({ type: MACHINE_TYPES[0], suitableCrops: [], operations: ["Harvesting"], costPerKm: 20, capacityPerDay: 4 });
  const states = [...new Set(districts.map((d) => d.state))].sort();
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggle = (k, v) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  function pickDistrict(e) {
    const d = districts.find((x) => x.state === f.state && x.district === e.target.value);
    setF((x) => ({ ...x, district: e.target.value, lat: d?.lat ?? x.lat, lng: d?.lng ?? x.lng }));
  }
  async function submit(e) {
    e.preventDefault();
    try { await api.addMachine(f); onDone(); } catch (err) { onError(err.message); }
  }
  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 rounded-field bg-white/5 p-4 sm:grid-cols-3">
      <input required className={inp} placeholder="Machine name" value={f.name || ""} onChange={set("name")} />
      <select className={inp} value={f.type} onChange={set("type")}>{MACHINE_TYPES.map((t) => <option key={t} className="text-field-900">{t}</option>)}</select>
      <input className={inp} placeholder="Village / location" value={f.location || ""} onChange={set("location")} />
      <select required className={inp} value={f.state || ""} onChange={(e) => setF((x) => ({ ...x, state: e.target.value, district: "" }))}>
        <option value="" className="text-field-900">State…</option>{states.map((s) => <option key={s} className="text-field-900">{s}</option>)}
      </select>
      <select required className={inp} value={f.district || ""} onChange={pickDistrict} disabled={!f.state}>
        <option value="" className="text-field-900">District…</option>
        {districts.filter((d) => d.state === f.state).map((d) => <option key={d.district} className="text-field-900">{d.district}</option>)}
      </select>
      <input className={inp} placeholder="Provider" value={f.provider || ""} onChange={set("provider")} />
      <input required type="number" step="any" className={inp} placeholder="Latitude" value={f.lat ?? ""} onChange={set("lat")} />
      <input required type="number" step="any" className={inp} placeholder="Longitude" value={f.lng ?? ""} onChange={set("lng")} />
      <input type="date" className={inp} title="Available from" value={f.availableFrom || ""} onChange={set("availableFrom")} />
      <input required type="number" min="0.5" step="0.5" className={inp} placeholder="Acres per day" value={f.capacityPerDay} onChange={set("capacityPerDay")} />
      <input required type="number" min="0" className={inp} placeholder="Cost per km (₹)" value={f.costPerKm} onChange={set("costPerKm")} />
      <div className="text-sm text-white/70">
        <p className="mb-1 text-xs text-white/40">Operations</p>
        {OPERATIONS.map((o) => <label key={o} className="mr-3"><input type="checkbox" checked={f.operations.includes(o)} onChange={() => toggle("operations", o)} /> {o}</label>)}
      </div>
      <div className="text-sm text-white/70 sm:col-span-3">
        <p className="mb-1 text-xs text-white/40">Suitable crops</p>
        {CROPS.map((c) => <label key={c} className="mr-3"><input type="checkbox" checked={f.suitableCrops.includes(c)} onChange={() => toggle("suitableCrops", c)} /> {c}</label>)}
      </div>
      <button type="submit" className="focus-ring rounded-field bg-field-400 px-4 py-2 text-sm font-semibold text-white sm:col-span-3">Save machine</button>
    </form>
  );
}
