import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import FarmerShell from "../components/FarmerShell.jsx";
import VideoLessons from "../components/VideoLessons.jsx";
import { Card, PrimaryButton } from "../components/ui.jsx";
import { useAppState } from "../state.jsx";
import { useT } from "../i18n/index.jsx";
import { api } from "../services/api.js";
import { CROPS, CROP_ICONS, OPERATIONS, speechCode } from "../constants.js";

const SpeechRecognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export default function RequestMachinery() {
  const { user, setActiveRequest, setRecommendation } = useAppState();
  const t = useT();
  const navigate = useNavigate();

  const [mode, setMode] = useState(SpeechRecognition ? "voice" : "form");
  // The form starts EMPTY — nothing is pre-filled for the farmer.
  const [crop, setCrop] = useState("");
  const [operation, setOperation] = useState("Harvesting");
  const [landAcres, setLandAcres] = useState("");
  const [requiredDate, setRequiredDate] = useState("");
  const [urgency, setUrgency] = useState("Medium");

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [parsed, setParsed] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const recRef = useRef(null);
  const finalRef = useRef("");

  const [lessons, setLessons] = useState({ machineTypes: [], videos: [] });
  const [showLessons, setShowLessons] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Videos for the machine(s) that work with the chosen crop + operation
  useEffect(() => {
    if (!crop) return setLessons({ machineTypes: [], videos: [] });
    api.getVideosForCrop(crop, operation).then(setLessons).catch(() => setLessons({ machineTypes: [], videos: [] }));
  }, [crop, operation]);

  useEffect(() => () => recRef.current?.abort(), []);

  async function understand(text) {
    if (!text.trim()) return;
    setParsing(true); setVoiceError("");
    try {
      const r = await api.parseSpeech(text, user.language);
      setParsed(r);
      if (r.crop) setCrop(r.crop);
      if (r.operation) setOperation(r.operation);
      if (r.landAcres) setLandAcres(String(r.landAcres));
      if (r.requiredDate) setRequiredDate(r.requiredDate);
    } catch (e) {
      setVoiceError(e.message);
    } finally {
      setParsing(false);
    }
  }

  function startListening() {
    if (!SpeechRecognition) return;
    setVoiceError(""); setParsed(null); setTranscript(""); finalRef.current = "";
    const rec = new SpeechRecognition();
    rec.lang = speechCode(user.language);
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalRef.current += text + " "; else interim += text;
      }
      setTranscript((finalRef.current + interim).trim());
    };
    rec.onerror = (e) => {
      const msg = {
        "not-allowed": "Microphone permission is blocked. Allow the microphone in your browser, or type below.",
        "service-not-allowed": "Microphone permission is blocked. Allow the microphone in your browser, or type below.",
        "no-speech": "I didn't hear anything. Tap the mic and try again.",
        "language-not-supported": "This browser can't listen in your language. Please type below.",
        network: "Voice recognition needs an internet connection.",
      }[e.error];
      setVoiceError(msg || "Voice input stopped. Please try again or type below.");
    };
    rec.onend = () => {
      setListening(false);
      const text = finalRef.current.trim();
      if (text) { setTranscript(text); understand(text); }
    };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { setVoiceError("Could not start the microphone."); }
  }

  function stopListening() { recRef.current?.stop(); }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true); setError("");
    const draft = { crop, operation, landAcres: Number(landAcres), requiredDate, urgency };
    try {
      const result = await api.recommend(draft);
      setActiveRequest(draft);
      setRecommendation(result);
      navigate("/farmer/recommendation");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const ready = crop && Number(landAcres) > 0 && requiredDate;
  const btn = (on) => `focus-ring rounded-field border px-2 py-2.5 text-sm ${on ? "border-field-600 bg-field-600 text-white" : "border-field-100 bg-white"}`;
  const Row = ({ label, value }) => (
    <p className="flex justify-between gap-3">
      <span className="text-field-700/70">{label}</span>
      <span className={value ? "font-medium text-field-700" : "text-soil-600"}>{value || t("notDetected")}</span>
    </p>
  );

  return (
    <FarmerShell title={t("reqTitle")} backTo="/farmer">
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button className={btn(mode === "voice")} onClick={() => setMode("voice")}>🎙️ {t("speak")}</button>
        <button className={btn(mode === "form")} onClick={() => setMode("form")}>⌨️ {t("type")}</button>
      </div>

      {mode === "voice" && (
        <Card className="mb-4 p-4">
          {!SpeechRecognition ? (
            <p className="text-sm text-soil-600">{t("noSpeech")}</p>
          ) : (
            <>
              <p className="text-sm text-ink">{t("sayHint")}</p>
              <p className="mt-1 text-xs text-field-700/60">{t("example")}</p>

              <div className="mt-4 flex flex-col items-center">
                <button
                  onClick={listening ? stopListening : startListening}
                  aria-label={listening ? "Stop" : t("tapToSpeak")}
                  className={`focus-ring flex h-20 w-20 items-center justify-center rounded-full text-3xl text-white shadow transition ${listening ? "animate-pulse bg-soil-400" : "bg-field-600 hover:bg-field-700"}`}
                >
                  {listening ? "⏹" : "🎙️"}
                </button>
                <p className="mt-2 text-sm text-field-700/80" aria-live="polite">{listening ? t("listening") : t("tapToSpeak")}</p>
              </div>

              {(transcript || parsed) && (
                <div className="mt-4">
                  <label className="text-xs font-medium text-field-700/70" htmlFor="heard">{t("heard")}</label>
                  <textarea id="heard" rows={2} value={transcript} onChange={(e) => setTranscript(e.target.value)}
                    className="focus-ring mt-1 w-full rounded-field border border-field-100 p-2.5 text-sm" />
                  <button type="button" onClick={() => understand(transcript)} disabled={parsing || !transcript.trim()}
                    className="focus-ring mt-2 rounded-field border border-field-600 px-4 py-2 text-sm font-semibold text-field-700 disabled:opacity-50">
                    {parsing ? "…" : t("understand")}
                  </button>
                </div>
              )}

              {parsed && (
                <div className="mt-3 space-y-1 rounded-field bg-field-50 p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-field-700">{t("understood")}</p>
                  <Row label={t("crop")} value={parsed.crop && `${CROP_ICONS[parsed.crop]} ${t(`crop_${parsed.crop}`)}`} />
                  <Row label={t("acres")} value={parsed.landAcres && `${parsed.landAcres}`} />
                  <Row label={t("date")} value={parsed.requiredDate} />
                  {parsed.dateGuess && <p className="text-xs text-grain-600">Date guessed from the day number — please check it below.</p>}
                </div>
              )}
            </>
          )}
          {voiceError && <p role="alert" className="mt-3 text-sm text-soil-600">{voiceError}</p>}
        </Card>
      )}

      <form onSubmit={handleSubmit}>
        <Card className="space-y-4 p-4">
          {(mode === "voice" && parsed) && <p className="text-sm font-medium text-field-700">{t("checkDetails")}</p>}

          <div>
            <p className="text-sm font-medium text-ink">{t("crop")}</p>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {CROPS.map((c) => (
                <button type="button" key={c} onClick={() => setCrop(c)} aria-pressed={crop === c} className={btn(crop === c)}>
                  <span className="block text-lg leading-none">{CROP_ICONS[c]}</span>
                  <span className="text-xs">{t(`crop_${c}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-ink">{t("operation")}</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {OPERATIONS.map((o) => (
                <button type="button" key={o} onClick={() => setOperation(o)} aria-pressed={operation === o} className={btn(operation === o)}>
                  {t(o.toLowerCase())}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-ink">{t("acres")}
              <input type="number" min="0.5" step="0.5" required inputMode="decimal" value={landAcres} onChange={(e) => setLandAcres(e.target.value)}
                className="focus-ring mt-1 w-full rounded-field border border-field-100 px-3 py-2 text-sm" />
            </label>
            <label className="text-sm font-medium text-ink">{t("date")}
              <input type="date" required min={localToday()} value={requiredDate} onChange={(e) => setRequiredDate(e.target.value)}
                className="focus-ring mt-1 w-full rounded-field border border-field-100 px-3 py-2 text-sm" />
            </label>
          </div>

          <div>
            <p className="text-sm font-medium text-ink">{t("urgency")}</p>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {[["Low", "low"], ["Medium", "medium"], ["High", "high"]].map(([v, k]) => (
                <button type="button" key={v} onClick={() => setUrgency(v)} aria-pressed={urgency === v} className={btn(urgency === v)}>{t(k)}</button>
              ))}
            </div>
          </div>
        </Card>

        {lessons.machineTypes.length > 0 && (
          <div className="mt-4">
            <button type="button" onClick={() => setShowLessons((s) => !s)} aria-expanded={showLessons}
              className="focus-ring flex w-full items-center justify-between rounded-field border border-field-100 bg-white px-4 py-3 text-left text-sm font-medium text-field-700">
              <span>🎬 {t("watchTitle")} ({lessons.machineTypes.join(", ")})</span>
              <span>{showLessons ? "−" : "+"}</span>
            </button>
            {showLessons && (
              <div className="mt-2 space-y-4">
                {lessons.machineTypes.map((mt) => (
                  <div key={mt}>
                    {lessons.machineTypes.length > 1 && <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-field-400">{mt}</p>}
                    <VideoLessons machineType={mt} videos={lessons.videos} language={user.language} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-soil-600">{error}</p>}
        <PrimaryButton type="submit" className="mt-5 w-full" disabled={loading || !ready}>
          {loading ? t("finding") : t("find")}
        </PrimaryButton>
      </form>
    </FarmerShell>
  );
}
