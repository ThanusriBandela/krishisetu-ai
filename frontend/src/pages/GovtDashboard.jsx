import React, { useEffect, useState } from "react";
import GovtShell from "../components/GovtShell.jsx";
import { Link } from "react-router-dom";
import { api } from "../services/api.js";

export default function GovtDashboard() {
  const [summary, setSummary] = useState(null);
  const [clusters, setClusters] = useState([]);

  useEffect(() => {
    api.getAnalytics().then(setSummary).catch(() => {});
    api.getClusters().then(setClusters).catch(() => {});
  }, []);

  if (!summary) {
    return (
      <GovtShell title="Analytics dashboard">
        <p className="text-white/60">Loading…</p>
      </GovtShell>
    );
  }

  return (
    <GovtShell title="Analytics dashboard">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Total machines" value={summary.totalMachines} />
        <StatTile label="Remaining (available)" value={summary.statusCounts.Available || 0} tone="good" />
        <StatTile label="Allocated" value={summary.statusCounts.Allocated || 0} />
        <StatTile label="Maintenance" value={summary.statusCounts.Maintenance || 0} tone="warn" />
      </div>

      <p className="mt-3 text-sm"><Link to="/govt/fleet" className="text-grain-400 underline">Track every machine and who has it →</Link></p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-field bg-white/5 p-5">
          <h2 className="font-display text-lg font-semibold text-white">Regional demand</h2>
          <div className="mt-3 space-y-2">
            {summary.demand.length === 0 && <p className="text-sm text-white/50">No active demand signals yet.</p>}
            {summary.demand.map((d, i) => (
              <div key={i} className="flex items-center justify-between rounded-field bg-white/5 px-3 py-2 text-sm">
                <span className="text-white/80">{d.district} · {d.crop}</span>
                <DemandBadge level={d.level} count={d.requestCount} />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-field bg-white/5 p-5">
          <h2 className="font-display text-lg font-semibold text-white">Group allocation opportunities</h2>
          <p className="mt-1 text-xs text-white/50">
            Farmers with similar requirements within a shared radius, detected automatically.
          </p>
          <div className="mt-3 space-y-2">
            {clusters.length === 0 && <p className="text-sm text-white/50">No clusters detected right now.</p>}
            {clusters.map((c, i) => (
              <div key={i} className="rounded-field bg-white/5 px-3 py-2 text-sm text-white/80">
                <p className="font-medium text-white">
                  {c.farmerCount} farmers · {c.crop} {c.operation} within {c.radiusKm} km
                </p>
                <p className="text-xs text-white/50">Villages: {c.villages.join(", ")}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-field bg-white/5 p-5">
        <h2 className="font-display text-lg font-semibold text-white">Estimated impact</h2>
        <p className="mt-1 text-xs text-grain-400">{summary.simulatedSavings.note}</p>
        <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-white/50">Traditional avg. distance</p>
            <p className="text-lg font-semibold text-white">{summary.simulatedSavings.traditionalAvgDistanceKm} km</p>
          </div>
          <div>
            <p className="text-white/50">Optimized avg. distance</p>
            <p className="text-lg font-semibold text-white">{summary.simulatedSavings.optimizedAvgDistanceKm} km</p>
          </div>
          <div>
            <p className="text-white/50">Reduction</p>
            <p className="text-lg font-semibold text-grain-400">{summary.simulatedSavings.distanceReductionPct}%</p>
          </div>
        </div>
      </section>
    </GovtShell>
  );
}

function StatTile({ label, value, tone }) {
  const toneClass = tone === "good" ? "text-field-100" : tone === "warn" ? "text-grain-400" : "text-white";
  return (
    <div className="rounded-field bg-white/5 p-4">
      <p className="text-xs uppercase tracking-wide text-white/50">{label}</p>
      <p className={`mt-1 font-display text-3xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function DemandBadge({ level, count }) {
  const colors = { HIGH: "bg-soil-400 text-white", MEDIUM: "bg-grain-400 text-field-900", LOW: "bg-white/10 text-white/70" };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${colors[level]}`}>{level} · {count}</span>;
}
