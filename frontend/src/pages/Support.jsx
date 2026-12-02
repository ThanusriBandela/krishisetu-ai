import React, { useState } from "react";
import FarmerShell from "../components/FarmerShell.jsx";
import { Card, PrimaryButton, SecondaryButton, Pill } from "../components/ui.jsx";
import { useAppState } from "../state.jsx";
import { api } from "../services/api.js";

const OFFICER_AVAILABLE = false; // toggled to simulate the two paths described in the workflow

export default function Support() {
  useAppState();
  const [issue, setIssue] = useState("");
  const [priority, setPriority] = useState("HIGH");
  const [ticket, setTicket] = useState(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  async function createTicket() {
    setCreating(true);
    try {
      const t = await api.createTicket({ issue, priority });
      setTicket(t);
    } catch (e) {
      setErr(e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <FarmerShell title="Talk to officer" backTo="/farmer">
      <Card className="p-4">
        <p className="font-medium text-ink">Contact agriculture officer</p>
        {OFFICER_AVAILABLE ? (
          <PrimaryButton className="mt-3 w-full">📞 Direct call</PrimaryButton>
        ) : (
          <div className="mt-3 rounded-field bg-field-50 p-3 text-sm text-field-700">
            The agriculture officer is currently unavailable. I can help you create a request.
          </div>
        )}
      </Card>

      {!OFFICER_AVAILABLE && !ticket && (
        <Card className="mt-4 space-y-3 p-4">
          <p className="text-sm font-medium text-ink">Describe the problem</p>
          <textarea
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            rows={3}
            className="focus-ring w-full rounded-field border border-field-100 p-2.5 text-sm"
          />
          <div>
            <p className="text-xs font-medium text-field-700/70">Urgency</p>
            <div className="mt-1 flex gap-2">
              {["LOW", "MEDIUM", "HIGH"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                    priority === p ? "border-field-600 bg-field-600 text-white" : "border-field-100"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          {err && <p role="alert" className="text-sm text-soil-600">{err}</p>}
          <SecondaryButton className="w-full" onClick={createTicket} disabled={creating || !issue.trim()}>
            {creating ? "Creating request…" : "Create government service request"}
          </SecondaryButton>
        </Card>
      )}

      {ticket && (
        <Card className="mt-4 p-4">
          <Pill tone="good">Request created</Pill>
          <p className="mt-2 font-display text-xl font-semibold text-field-700">{ticket.id}</p>
          <div className="mt-2 space-y-1 text-sm text-field-700/80">
            <p>Priority: {ticket.priority}</p>
            <p>Issue: {ticket.issue}</p>
            <p>Assigned officer: {ticket.assignedOfficer}</p>
          </div>
        </Card>
      )}
    </FarmerShell>
  );
}
