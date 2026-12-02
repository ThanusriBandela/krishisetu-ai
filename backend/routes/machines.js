import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";
import { requireAuth } from "../services/auth.js";
import { releaseMachine } from "../services/allocation.js";
import { CROPS, OPERATIONS } from "../services/constants.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MACHINES_PATH = path.join(__dirname, "..", "data", "machines.json");
const REQUESTS_PATH = path.join(__dirname, "..", "data", "requests.json");

const router = Router();
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf-8"));
const writeJson = (p, d) => fs.writeFileSync(p, JSON.stringify(d, null, 2));

// Distinct machine types (used by the training-video screens)
router.get("/types", requireAuth(), (req, res) => {
  res.json([...new Set(readJson(MACHINES_PATH).map((m) => m.type))].sort());
});

router.get("/", requireAuth(), (req, res) => res.json(readJson(MACHINES_PATH)));

// Officer: register a new machine
router.post("/", requireAuth("officer"), (req, res) => {
  const b = req.body || {};
  const crops = (b.suitableCrops || []).filter((c) => CROPS.includes(c));
  const ops = (b.operations || []).filter((o) => OPERATIONS.includes(o));
  const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
  if (!b.name || !b.type || !b.district || !b.state) return res.status(400).json({ error: "Name, type, state and district are required" });
  if (!crops.length || !ops.length) return res.status(400).json({ error: "Choose at least one crop and one operation" });
  if (!(num(b.capacityPerDay) > 0) || !(num(b.costPerKm) >= 0)) return res.status(400).json({ error: "Capacity and cost must be numbers" });
  if (!Number.isFinite(num(b.lat)) || !Number.isFinite(num(b.lng))) return res.status(400).json({ error: "Latitude and longitude are required" });
  const machines = readJson(MACHINES_PATH);
  const machine = {
    id: `AGRI-${nanoid(4).toUpperCase()}`, name: b.name, type: b.type, location: b.location || b.district,
    district: b.district, state: b.state, lat: num(b.lat), lng: num(b.lng), status: "Available",
    condition: b.condition || "Good", capacityPerDay: num(b.capacityPerDay), suitableCrops: crops, operations: ops,
    maintenanceDate: b.maintenanceDate || null, availableFrom: b.availableFrom || new Date().toISOString().slice(0, 10),
    costPerKm: num(b.costPerKm), provider: b.provider || "Government",
  };
  machines.push(machine);
  writeJson(MACHINES_PATH, machines);
  res.status(201).json(machine);
});

// Officer: move a machine between Available and Maintenance (an Allocated machine must be released first)
router.patch("/:id/status", requireAuth("officer"), (req, res) => {
  const machines = readJson(MACHINES_PATH);
  const m = machines.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: "Machine not found" });
  if (!["Available", "Maintenance"].includes(req.body?.status)) return res.status(400).json({ error: "Status must be Available or Maintenance" });
  if (m.status === "Allocated") return res.status(409).json({ error: "This machine is allocated — mark it as returned first" });
  m.status = req.body.status;
  writeJson(MACHINES_PATH, machines);
  res.json(m);
});

// Officer: job finished / machine returned -> available again, request marked Completed
router.post("/:id/release", requireAuth("officer"), (req, res) => {
  const r = releaseMachine({ requests: readJson(REQUESTS_PATH), machines: readJson(MACHINES_PATH), machineId: req.params.id });
  if (r.error) return res.status(r.status).json({ error: r.error });
  writeJson(MACHINES_PATH, r.machines);
  writeJson(REQUESTS_PATH, r.requests);
  res.json(r.machines.find((m) => m.id === req.params.id));
});

export default router;
