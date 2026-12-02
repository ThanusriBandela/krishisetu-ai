import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";
import { recommendMachines, clusterRequests } from "../services/optimizationEngine.js";
import { applyDecision } from "../services/allocation.js";
import { requireAuth } from "../services/auth.js";
import { CROPS, OPERATIONS, URGENCIES } from "../services/constants.js";
import { todayIso } from "../services/nlpParser.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REQUESTS_PATH = path.join(__dirname, "..", "data", "requests.json");
const MACHINES_PATH = path.join(__dirname, "..", "data", "machines.json");

const router = Router();
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf-8"));
const writeJson = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2));

function validateDraft(b = {}) {
  if (!CROPS.includes(b.crop)) return { error: "Please choose a crop" };
  const operation = b.operation || "Harvesting";
  if (!OPERATIONS.includes(operation)) return { error: "Unknown operation" };
  const landAcres = Number(b.landAcres);
  if (!(landAcres > 0 && landAcres <= 1000)) return { error: "Enter land in acres (more than 0)" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.requiredDate || "") || Number.isNaN(Date.parse(b.requiredDate)))
    return { error: "Please choose a valid date" };
  if (b.requiredDate < todayIso()) return { error: "The date can't be in the past" };
  const urgency = URGENCIES.includes(b.urgency) ? b.urgency : "Medium";
  return { value: { crop: b.crop, operation, landAcres, requiredDate: b.requiredDate, urgency } };
}

const withFarmer = (draft, user) => ({
  ...draft,
  farmerId: user.id, farmerName: user.name, mobile: user.mobile,
  village: user.village, district: user.district, state: user.state,
  lat: user.lat, lng: user.lng, language: user.language,
});

// Officers see every request; a farmer sees only their own.
router.get("/", requireAuth(), (req, res) => {
  const all = readJson(REQUESTS_PATH);
  res.json(req.user.role === "officer" ? all : all.filter((r) => r.farmerId === req.user.id));
});

// Farmer: preview the AI recommendation (nothing is saved)
router.post("/recommend", requireAuth("farmer"), (req, res) => {
  const { value, error } = validateDraft(req.body);
  if (error) return res.status(400).json({ error });
  res.json(recommendMachines(withFarmer(value, req.user), readJson(MACHINES_PATH)));
});

// Farmer: save the request (status = Pending Approval). The recommendation is recomputed on the server.
router.post("/", requireAuth("farmer"), (req, res) => {
  const { value, error } = validateDraft(req.body);
  if (error) return res.status(400).json({ error });
  const draft = withFarmer(value, req.user);
  const { candidates } = recommendMachines(draft, readJson(MACHINES_PATH));
  if (!candidates.length) return res.status(422).json({ error: "No suitable machine is available for this request right now" });
  const chosen = candidates.find((c) => c.id === req.body.recommendedMachineId) || candidates[0];
  const requests = readJson(REQUESTS_PATH);
  const newRequest = {
    id: `REQ-${nanoid(6).toUpperCase()}`,
    status: "Pending Approval",
    createdAt: new Date().toISOString(),
    ...draft,
    recommendedMachineId: chosen.id,
  };
  requests.push(newRequest);
  writeJson(REQUESTS_PATH, requests);
  res.status(201).json(newRequest);
});

// Officer: approve / reject / reassign. Keeps machine allocation consistent (see services/allocation.js).
router.patch("/:id/decision", requireAuth("officer"), (req, res) => {
  const { decision, machineId, reason } = req.body || {};
  const result = applyDecision({
    requests: readJson(REQUESTS_PATH), machines: readJson(MACHINES_PATH),
    id: req.params.id, decision, machineId, reason, officer: req.user.name,
  });
  if (result.error) return res.status(result.status).json({ error: result.error });
  writeJson(MACHINES_PATH, result.machines);
  writeJson(REQUESTS_PATH, result.requests);
  res.json(result.request);
});

router.get("/clusters", requireAuth("officer"), (req, res) => {
  res.json(clusterRequests(readJson(REQUESTS_PATH).filter((r) => r.status === "Pending Approval")));
});

export default router;
