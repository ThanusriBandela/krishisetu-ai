import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";
import { requireAuth } from "../services/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "videos.json");
const MACHINES_PATH = path.join(__dirname, "..", "data", "machines.json");
export const VIDEO_DIR = path.join(__dirname, "..", "uploads", "videos");
fs.mkdirSync(VIDEO_DIR, { recursive: true });

const MAX_BYTES = 500 * 1024 * 1024; // 500 MB per video
const ALLOWED = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const router = Router();
const read = () => (fs.existsSync(DATA_PATH) ? JSON.parse(fs.readFileSync(DATA_PATH, "utf-8")) : []);
const write = (d) => fs.writeFileSync(DATA_PATH, JSON.stringify(d, null, 2));

// GET /api/videos?machineType=Harvester&language=Hindi&module=intro
// Videos for the machines used for a crop (+ optional operation). Returns the machine types too.
router.get("/for-crop", requireAuth(), (req, res) => {
  const { crop, operation } = req.query;
  const machines = JSON.parse(fs.readFileSync(MACHINES_PATH, "utf-8"));
  const types = [
    ...new Set(
      machines
        .filter((m) => m.suitableCrops.includes(crop) && (!operation || !m.operations || m.operations.includes(operation)))
        .map((m) => m.type)
    ),
  ];
  res.json({ machineTypes: types, videos: read().filter((v) => types.includes(v.machineType)) });
});

router.get("/", requireAuth(), (req, res) => {
  const { machineType, language, module } = req.query;
  res.json(
    read().filter(
      (v) =>
        (!machineType || v.machineType === machineType) &&
        (!language || v.language === language) &&
        (!module || v.module === module)
    )
  );
});

// POST /api/videos?machineType=&module=&language=&title=
// The request body is the raw video file (Content-Type: video/mp4 etc.).
// Streamed straight to disk, so no extra dependency (like multer) is needed.
router.post("/", requireAuth("officer"), (req, res) => {
  const { machineType, module, language, title } = req.query;
  const type = (req.headers["content-type"] || "").split(";")[0].trim();
  const ext = ALLOWED[type];

  if (!machineType || !module || !language) {
    return res.status(400).json({ error: "machineType, module and language are required" });
  }
  if (!ext) {
    return res.status(415).json({ error: "Only MP4, WebM or MOV videos are allowed" });
  }
  const declared = Number(req.headers["content-length"] || 0);
  if (declared > MAX_BYTES) {
    return res.status(413).json({ error: "Video is larger than 500 MB" });
  }

  const id = `VID-${nanoid(6).toUpperCase()}`;
  const filename = `${id}${ext}`;
  const filePath = path.join(VIDEO_DIR, filename);
  const out = fs.createWriteStream(filePath);
  let received = 0;
  let aborted = false;

  const fail = (status, error) => {
    if (aborted) return;
    aborted = true;
    out.destroy();
    fs.unlink(filePath, () => {});
    if (!res.headersSent) res.status(status).json({ error });
  };

  req.on("data", (chunk) => {
    received += chunk.length;
    if (received > MAX_BYTES) {
      req.unpipe(out);
      fail(413, "Video is larger than 500 MB");
    }
  });
  req.on("aborted", () => fail(499, "Upload cancelled"));
  req.on("error", () => fail(500, "Upload failed"));
  out.on("error", () => fail(500, "Could not save the video"));
  out.on("finish", () => {
    if (aborted) return;
    if (received === 0) {
      fs.unlink(filePath, () => {});
      return res.status(400).json({ error: "Empty file" });
    }
    const videos = read();
    const entry = {
      id,
      machineType,
      module,
      language,
      title: title || `${machineType} – ${module}`,
      url: `/api/media/videos/${filename}`,
      sizeBytes: received,
      uploadedAt: new Date().toISOString(),
    };
    videos.push(entry);
    write(videos);
    res.status(201).json(entry);
  });
  req.pipe(out);
});

router.delete("/:id", requireAuth("officer"), (req, res) => {
  const videos = read();
  const v = videos.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ error: "Video not found" });
  fs.unlink(path.join(VIDEO_DIR, path.basename(v.url)), () => {});
  write(videos.filter((x) => x.id !== v.id));
  res.json({ ok: true });
});

export default router;
