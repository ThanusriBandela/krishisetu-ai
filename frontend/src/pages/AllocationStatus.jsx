import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import FarmerShell from "../components/FarmerShell.jsx";
import { Card, StatusPill } from "../components/ui.jsx";
import { useAppState } from "../state.jsx";
import { api } from "../services/api.js";
import { useT } from "../i18n/index.jsx";

export default function AllocationStatus() {
  const { user } = useAppState();
  const t = useT();
  const [requests, setRequests] = useState([]);
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getRequests(), api.getMachines()])
      .then(([r, m]) => {
        setRequests(r); // the server only returns this farmer's own requests
        setMachines(m);
      })
      .finally(() => setLoading(false));
  }, [user.id]);

  return (
    <FarmerShell title={t("allocTitle")} backTo="/farmer">
      {loading && <p className="text-sm text-field-700/60">Loading…</p>}
      {!loading && requests.length === 0 && (
        <Card className="p-4 text-sm text-field-700/70">
          No requests yet. <Link to="/farmer/request" className="text-field-600 underline">Request machinery</Link>.
        </Card>
      )}
      <div className="space-y-3">
        {requests.map((r) => {
          const machine = machines.find((m) => m.id === r.recommendedMachineId);
          return (
            <Card key={r.id} className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-display text-lg font-semibold text-field-700">{machine?.name || "Machine"}</p>
                  <p className="text-xs text-field-700/60">{t(`crop_${r.crop}`)} · {t(String(r.operation).toLowerCase())} · {r.landAcres} acres</p>
                </div>
                <StatusPill status={r.status} labels={{ "Pending Approval": t("st_pending"), Approved: t("st_approved"), Rejected: t("st_rejected"), Completed: t("st_completed") }} />
              </div>
              {machine && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-field-700/70">
                  <p>Location: {machine.location}</p>
                  <p>Required by: {r.requiredDate}</p>
                </div>
              )}
              {r.status === "Approved" && (
                <p className="mt-3 rounded-field bg-field-50 p-2 text-xs text-field-700">
                  🎉 Machinery allocated. Expected arrival {r.requiredDate}.
                </p>
              )}
              {r.status === "Rejected" && (
                <p className="mt-3 rounded-field bg-soil-400/10 p-2 text-xs text-soil-600">
                  Rejected: {r.rejectionReason}
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </FarmerShell>
  );
}
