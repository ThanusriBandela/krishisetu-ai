import React, { useEffect, useState } from "react";
import GovtShell from "../components/GovtShell.jsx";
import { Card, Pill } from "../components/ui.jsx";
import { api } from "../services/api.js";
import { MODULES, MODULE_TITLES, LANGUAGE_NAMES, MACHINE_TYPES } from "../constants.js";

const ACCEPT = "video/mp4,video/webm,video/quicktime";
const MAX_MB = 500;

export default function UploadVideos() {
  const [videos, setVideos] = useState([]);
  const [machineType, setMachineType] = useState(MACHINE_TYPES[0]);
  const [module, setModule] = useState(MODULES[0].key);
  const [language, setLanguage] = useState("English");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = () => api.getVideos().then(setVideos).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  function pick(e) {
    const f = e.target.files?.[0];
    setError(""); setDone("");
    if (!f) return setFile(null);
    if (!ACCEPT.split(",").includes(f.type)) { setFile(null); return setError("Please choose an MP4, WebM or MOV video."); }
    if (f.size > MAX_MB * 1024 * 1024) { setFile(null); return setError(`Video is larger than ${MAX_MB} MB.`); }
    setFile(f);
  }

  async function submit(e) {
    e.preventDefault();
    if (!file) return setError("Choose a video file first.");
    setError(""); setDone(""); setProgress(0);
    try {
      await api.uploadVideo(file, { machineType, module, language, title }, setProgress);
      setDone(`Uploaded "${file.name}".`);
      setFile(null); setTitle(""); e.target.reset();
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this video?")) return;
    try { await api.deleteVideo(id); load(); } catch (err) { setError(err.message); }
  }

  const sel = "focus-ring w-full rounded-field border border-field-100 bg-white px-3 py-2 text-sm text-ink";
  const moduleTitle = (k) => MODULE_TITLES[k] || k;

  return (
    <GovtShell title="Training videos">
      <Card className="p-5">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-ink">Machine type
            <select className={sel} value={machineType} onChange={(e) => setMachineType(e.target.value)}>
              {MACHINE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-sm text-ink">Module
            <select className={sel} value={module} onChange={(e) => setModule(e.target.value)}>
              {MODULES.map((m) => <option key={m.key} value={m.key}>{MODULE_TITLES[m.key]}</option>)}
            </select>
          </label>
          <label className="text-sm text-ink">Language
            <select className={sel} value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGE_NAMES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <label className="text-sm text-ink">Title (optional)
            <input className={sel} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Safe start-up checklist" />
          </label>
          <label className="text-sm text-ink sm:col-span-2">Video file (MP4, WebM or MOV, up to {MAX_MB} MB)
            <input type="file" accept={ACCEPT} onChange={pick} className={`${sel} file:mr-3 file:rounded file:border-0 file:bg-field-50 file:px-3 file:py-1`} />
          </label>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button type="submit" disabled={progress !== null} className="focus-ring rounded-field bg-field-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {progress !== null ? `Uploading… ${progress}%` : "Upload video"}
            </button>
            {progress !== null && (
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-field-100">
                <div className="h-full bg-field-600" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
          {error && <p role="alert" className="sm:col-span-2 text-sm text-soil-600">{error}</p>}
          {done && <p className="sm:col-span-2 text-sm text-field-700">{done}</p>}
        </form>
      </Card>

      <h2 className="mb-3 mt-8 font-display text-lg font-semibold text-white">Uploaded videos ({videos.length})</h2>
      <div className="space-y-2">
        {videos.length === 0 && <p className="text-sm text-white/60">No videos yet.</p>}
        {videos.map((v) => (
          <Card key={v.id} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{v.title}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                <Pill>{v.machineType}</Pill><Pill>{moduleTitle(v.module)}</Pill><Pill>{v.language}</Pill>
                <span className="text-field-700/60">{(v.sizeBytes / 1048576).toFixed(1)} MB</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-3 text-sm">
              <a href={v.url} target="_blank" rel="noreferrer" className="focus-ring text-field-600 underline">Play</a>
              <button onClick={() => remove(v.id)} className="focus-ring text-soil-600 underline">Delete</button>
            </div>
          </Card>
        ))}
      </div>
    </GovtShell>
  );
}
