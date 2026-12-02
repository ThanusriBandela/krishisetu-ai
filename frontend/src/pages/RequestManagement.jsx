import React, { useEffect, useState } from "react";
import GovtShell from "../components/GovtShell.jsx";
import { api } from "../services/api.js";

export default function RequestManagement() {
  const [requests, setRequests] = useState([]);
  const [machines, setMachines] = useState([]);
  const [rejectReasonFor, setRejectReasonFor] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [error, setError] = useState("");

  function refresh() {
    Promise.all([api.getRequests(), api.getMachines()]).then(([r, m]) => {
      setRequests(r);
      setMachines(m);
    });
  }

  useEffect(refresh, []);

  async function run(fn) {
    setError("");
    try { await fn(); } catch (e) { setError(e.message); }
    refresh();
  }

  const approve = (req) => run(() => api.decideRequest(req.id, "approve"));

  async function reject(req) {
    await run(() => api.decideRequest(req.id, "reject", { reason: reasonText || "Not specified" }));
    setRejectReasonFor(null);
    setReasonText("");
  }

  const reassign = (req, machineId) => run(() => api.decideRequest(req.id, "reassign", { machineId }));

  const pending = requests.filter((r) => r.status === "Pending Approval");
  const decided = requests.filter((r) => r.status !== "Pending Approval");

  return (
    <GovtShell title="Request management">
      {error && <p role="alert" className="mb-4 rounded-field bg-soil-400/20 px-4 py-2 text-sm text-white">{error}</p>}
      <h2 className="font-display text-lg font-semibold text-white">Pending requests · {pending.length}</h2>
      <div className="mt-3 space-y-4">
        {pending.map((req) => {
          const machine = machines.find((m) => m.id === req.recommendedMachineId);
          const alternatives = machines.filter(
            (m) => m.suitableCrops?.includes(req.crop) && m.operations?.includes(req.operation) && m.status === "Available" && m.id !== machine?.id
          );
          return (
            <div key={req.id} className="rounded-field bg-white/5 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-white">{req.farmerName} · {req.village}</p>
                  <p className="text-xs text-white/50">
                    {req.crop} · {req.operation} · {req.landAcres} acres · needed by {req.requiredDate}
                  </p>
                </div>
                <span className="rounded-full bg-grain-400 px-2.5 py-1 text-xs font-medium text-field-900">
                  {req.urgency} urgency
                </span>
              </div>

              {machine && (
                <div className="mt-3 rounded-field bg-white/5 p-3 text-sm text-white/80">
                  <p className="font-medium text-white">
                    AI recommends: {machine.name} ({machine.id}) — {machine.location}
                    {machine.status !== "Available" && (
                      <span className="ml-2 rounded-full bg-soil-400 px-2 py-0.5 text-xs">{machine.status} — reassign</span>
                    )}
                  </p>
                  <p className="text-xs text-white/50">
                    Distance-based, cost-based and capacity-based scoring recommended this machine as best available match.
                  </p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => approve(req)}
                  className="focus-ring rounded-field bg-field-400 px-4 py-2 text-sm font-semibold text-white hover:bg-field-600"
                >
                  ✅ Approve
                </button>

                {alternatives.length > 0 && (
                  <select
                    className="focus-ring rounded-field border border-white/20 bg-transparent px-3 py-2 text-sm text-white"
                    defaultValue=""
                    onChange={(e) => e.target.value && reassign(req, e.target.value)}
                  >
                    <option value="" className="text-field-900">🔄 Reassign machine…</option>
                    {alternatives.map((m) => (
                      <option key={m.id} value={m.id} className="text-field-900">
                        {m.name} · {m.location}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  onClick={() => setRejectReasonFor(req.id)}
                  className="focus-ring rounded-field border border-soil-400 px-4 py-2 text-sm font-semibold text-soil-400 hover:bg-soil-400/10"
                >
                  ❌ Reject
                </button>
              </div>

              {rejectReasonFor === req.id && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={reasonText}
                    onChange={(e) => setReasonText(e.target.value)}
                    placeholder="Reason for rejection"
                    className="focus-ring flex-1 rounded-field border border-white/20 bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/40"
                  />
                  <button
                    onClick={() => reject(req)}
                    className="focus-ring rounded-field bg-soil-400 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {pending.length === 0 && <p className="text-white/50">No pending requests.</p>}
      </div>

      <h2 className="mt-8 font-display text-lg font-semibold text-white">Decided</h2>
      <div className="mt-3 space-y-2">
        {decided.map((req) => (
          <div key={req.id} className="flex items-center justify-between rounded-field bg-white/5 px-4 py-3 text-sm">
            <span className="text-white/80">{req.farmerName} · {req.village} · {req.crop}</span>
            <span className={req.status === "Approved" ? "text-field-100" : "text-soil-400"}>{req.status}</span>
          </div>
        ))}
      </div>
    </GovtShell>
  );
}
