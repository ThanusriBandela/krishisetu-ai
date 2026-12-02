import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { requireAuth } from "../services/auth.js";
import { fleetSummary } from "../services/allocation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MACHINES_PATH = path.join(__dirname, "..", "data", "machines.json");
const REQUESTS_PATH = path.join(__dirname, "..", "data", "requests.json");

const router = Router();
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf-8"));

// Fleet tracking: totals, allocated vs remaining (available), per type / district, and who has which machine
router.get("/fleet", requireAuth("officer"), (req, res) => {
  res.json(fleetSummary(readJson(MACHINES_PATH), readJson(REQUESTS_PATH)));
});

router.get("/summary", requireAuth("officer"), (req, res) => {
  const machines = readJson(MACHINES_PATH);
  const requests = readJson(REQUESTS_PATH);
  const statusCounts = machines.reduce((acc, m) => ((acc[m.status] = (acc[m.status] || 0) + 1), acc), {});
  const byKey = requests.reduce((acc, r) => {
    const k = `${r.district}::${r.crop}`;
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const demand = Object.entries(byKey).map(([key, count]) => {
    const [district, crop] = key.split("::");
    return { district, crop, requestCount: count, level: count >= 3 ? "HIGH" : count === 2 ? "MEDIUM" : "LOW" };
  });
  res.json({
    totalMachines: machines.length,
    statusCounts,
    pendingRequests: requests.filter((r) => r.status === "Pending Approval").length,
    demand,
    simulatedSavings: {
      note: "Simulation-based estimate, not derived from real government data",
      traditionalAvgDistanceKm: 42,
      optimizedAvgDistanceKm: 17,
      distanceReductionPct: Math.round((1 - 17 / 42) * 100),
    },
  });
});

export default router;
