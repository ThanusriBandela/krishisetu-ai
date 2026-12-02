import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import FarmerShell from "../components/FarmerShell.jsx";
import { Card, PrimaryButton, SecondaryButton, Pill } from "../components/ui.jsx";
import { useAppState } from "../state.jsx";
import { api } from "../services/api.js";
import VideoLessons from "../components/VideoLessons.jsx";
import { useT } from "../i18n/index.jsx";

export default function AIRecommendation() {
  const { activeRequest, recommendation, user } = useAppState();
  const t = useT();
  const [videos, setVideos] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const machineType = recommendation?.recommended?.type;
  useEffect(() => {
    if (machineType) api.getVideos({ machineType }).then(setVideos).catch(() => {});
  }, [machineType]);

  if (!activeRequest || !recommendation) {
    return (
      <FarmerShell title="Recommendation" backTo="/farmer">
        <p className="text-sm text-field-700/70">Start a new request to see a recommendation.</p>
        <PrimaryButton className="mt-4" onClick={() => navigate("/farmer/request")}>
          Request machinery
        </PrimaryButton>
      </FarmerShell>
    );
  }

  const { recommended, candidates, excluded } = recommendation;

  async function confirmRequest() {
    setSubmitting(true);
    setError("");
    try {
      await api.submitRequest({ ...activeRequest, recommendedMachineId: recommended.id });
      navigate("/farmer/allocations");
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!recommended) {
    return (
      <FarmerShell title="Recommendation" backTo="/farmer/request">
        <Card className="p-4">
          <p className="font-display text-lg font-semibold text-soil-600">No suitable machine found</p>
          <p className="mt-1 text-sm text-field-700/70">
            We couldn't find an available machine matching your request right now.
          </p>
          {excluded?.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-field-700/70">
              {excluded.map((ex) => (
                <li key={ex.id}>
                  {ex.name} ({ex.id}) — {ex.reason}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </FarmerShell>
    );
  }

  return (
    <FarmerShell title={t("recTitle")} backTo="/farmer/request">
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <Pill tone="good">🥇 Top match · {recommended.score}/100</Pill>
          <span className="text-xs text-field-700/60">{recommended.id}</span>
        </div>
        <p className="mt-3 font-display text-2xl font-semibold text-field-700">{recommended.name}</p>
        <p className="text-sm text-field-700/70">{recommended.provider}</p>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <Stat label="Distance" value={`${recommended.distanceKm} km`} />
          <Stat label="Estimated transport" value={`₹${recommended.estimatedCost}`} />
          <Stat label="Availability" value={`From ${recommended.availableFrom}`} />
          <Stat label="Capacity" value={`${recommended.capacityPerDay} acres/day`} />
        </div>

        <div className="mt-5 rounded-field bg-field-50 p-4">
          <p className="text-sm font-semibold text-field-700">{t("whyThis")}</p>
          <ul className="mt-2 space-y-1.5 text-sm text-field-700/80">
            {recommended.reasons.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span>✓</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      {candidates.length > 1 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-field-400">Other candidates considered</p>
          <div className="mt-2 space-y-2">
            {candidates.slice(1).map((c) => (
              <Card key={c.id} className="flex items-center justify-between p-3">
                <div>
                  <p className="text-sm font-medium text-ink">{c.name} · {c.id}</p>
                  <p className="text-xs text-field-700/60">{c.distanceKm} km away · ₹{c.estimatedCost}</p>
                </div>
                <Pill>{c.score}/100</Pill>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <SecondaryButton className="flex-1" onClick={() => navigate("/farmer/request")}>
          {t("adjust")}
        </SecondaryButton>
        <PrimaryButton className="flex-1" onClick={confirmRequest} disabled={submitting}>
          {submitting ? "…" : t("send")}
        </PrimaryButton>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-soil-600">{error}</p>}

      {videos.length > 0 && (
        <div className="mt-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-field-400">🎬 {t("watchTitle")}</p>
          <VideoLessons machineType={machineType} videos={videos} language={user.language} />
        </div>
      )}
    </FarmerShell>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-field border border-field-100 p-3">
      <p className="text-xs text-field-700/60">{label}</p>
      <p className="font-medium text-ink">{value}</p>
    </div>
  );
}
