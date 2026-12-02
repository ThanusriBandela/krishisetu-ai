import { Router } from "express";
import { nanoid } from "nanoid";
import { requireAuth } from "../services/auth.js";

const router = Router();
const tickets = []; // in memory for the prototype

router.get("/", requireAuth("officer"), (req, res) => res.json(tickets));

router.post("/", requireAuth("farmer"), (req, res) => {
  const issue = String(req.body?.issue || "").trim();
  if (!issue) return res.status(400).json({ error: "Please describe the problem" });
  const ticket = {
    id: `KS${nanoid(5).toUpperCase()}`,
    priority: ["LOW", "MEDIUM", "HIGH"].includes(req.body.priority) ? req.body.priority : "MEDIUM",
    issue,
    farmerId: req.user.id, farmerName: req.user.name, village: req.user.village,
    assignedOfficer: "Officer on duty",
    status: "Open",
    createdAt: new Date().toISOString(),
  };
  tickets.push(ticket);
  res.status(201).json(ticket);
});

export default router;
