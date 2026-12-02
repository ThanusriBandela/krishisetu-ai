import React, { useEffect, useState } from "react";
import { Card, Pill } from "./ui.jsx";
import { useT } from "../i18n/index.jsx";
import { MODULES } from "../constants.js";

const CACHE = "krishisetu-videos";

// Plays from the offline cache (as a blob) when the video was saved, otherwise streams from the server.
function Player({ video, saved }) {
  const [src, setSrc] = useState(saved ? null : video.url);
  useEffect(() => {
    let url;
    let cancelled = false;
    if (!saved) { setSrc(video.url); return undefined; }
    caches.open(CACHE)
      .then((c) => c.match(video.url))
      .then((r) => (r ? r.blob() : null))
      .then((b) => {
        if (cancelled) return;
        if (b) { url = URL.createObjectURL(b); setSrc(url); } else setSrc(video.url);
      })
      .catch(() => !cancelled && setSrc(video.url));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [video.url, saved]);
  return src ? <video src={src} controls preload="metadata" className="aspect-video w-full rounded-field bg-black" /> : null;
}

// Lesson list for ONE machine type. `videos` = every video the server returned; we pick the ones for
// this machine type, in the farmer's language (falling back to English per lesson).
export default function VideoLessons({ machineType, videos, language, defaultOpen = null }) {
  const t = useT();
  const [active, setActive] = useState(defaultOpen);
  const [offline, setOffline] = useState({});
  const [busy, setBusy] = useState({});
  const mine = videos.filter((v) => v.machineType === machineType);

  useEffect(() => {
    if (!("caches" in window) || mine.length === 0) return;
    caches.open(CACHE).then(async (c) => {
      const next = {};
      for (const v of mine) next[v.id] = !!(await c.match(v.url));
      setOffline(next);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos.length, machineType]);

  function videoFor(moduleKey) {
    const list = mine.filter((v) => v.module === moduleKey);
    const exact = list.find((v) => v.language === language);
    if (exact) return { video: exact, fallback: false };
    const en = list.find((v) => v.language === "English");
    return en ? { video: en, fallback: true } : { video: null, fallback: false };
  }

  async function toggleOffline(v) {
    if (!("caches" in window)) return;
    setBusy((b) => ({ ...b, [v.id]: true }));
    try {
      const c = await caches.open(CACHE);
      if (offline[v.id]) {
        await c.delete(v.url);
        setOffline((o) => ({ ...o, [v.id]: false }));
      } else {
        const res = await fetch(v.url);
        if (!res.ok) throw new Error();
        await c.put(v.url, res);
        setOffline((o) => ({ ...o, [v.id]: true }));
      }
    } catch {
      alert("Could not save this video for offline use.");
    } finally {
      setBusy((b) => ({ ...b, [v.id]: false }));
    }
  }

  return (
    <div className="space-y-2">
      {MODULES.map((m) => {
        const { video, fallback } = videoFor(m.key);
        return (
          <Card key={m.key} className="p-3.5">
            <div className="flex items-center justify-between gap-3">
              <button className="focus-ring flex-1 text-left" onClick={() => setActive(active === m.key ? null : m.key)} aria-expanded={active === m.key}>
                <p className="font-medium text-ink">▶ {t(`m_${m.key}`)}</p>
                <p className="text-xs text-field-700/60">
                  {video ? (fallback ? `English · ${m.minutes} min` : `${language} · ${m.minutes} min`) : t("noVideo")}
                </p>
              </button>
              {video && (
                <button onClick={() => toggleOffline(video)} disabled={busy[video.id]} className="focus-ring text-xs" aria-label="Save for offline">
                  {offline[video.id] ? <Pill tone="good">✓ Offline</Pill> : <Pill>{busy[video.id] ? "…" : "⬇ Save"}</Pill>}
                </button>
              )}
            </div>
            {active === m.key && video && (
              <div className="mt-3"><Player key={video.url} video={video} saved={!!offline[video.id]} /></div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
