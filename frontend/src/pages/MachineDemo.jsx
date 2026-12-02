import React, { useEffect, useState } from "react";
import FarmerShell from "../components/FarmerShell.jsx";
import VideoLessons from "../components/VideoLessons.jsx";
import { useAppState } from "../state.jsx";
import { useT } from "../i18n/index.jsx";
import { api } from "../services/api.js";

export default function MachineDemo() {
  const { user } = useAppState();
  const t = useT();
  const [types, setTypes] = useState([]);
  const [type, setType] = useState(null);
  const [videos, setVideos] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.getMachineTypes(), api.getVideos()])
      .then(([ts, vs]) => { setTypes(ts); setType(ts[0] || null); setVideos(vs); })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <FarmerShell title={t("learnTitle")} backTo="/farmer">
      {error && <p role="alert" className="mb-3 text-sm text-soil-600">{error}</p>}
      <div className="mb-4 flex flex-wrap gap-2">
        {types.map((m) => (
          <button key={m} onClick={() => setType(m)}
            className={`focus-ring rounded-full border px-3 py-1.5 text-xs ${type === m ? "border-field-600 bg-field-600 text-white" : "border-field-100 text-ink"}`}>
            {m}
          </button>
        ))}
      </div>
      {type && <VideoLessons key={type} machineType={type} videos={videos} language={user.language} />}
      <p className="mt-4 text-xs text-field-700/60">📶 {t("learnDesc")}</p>
    </FarmerShell>
  );
}
