import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";
import { hashPassword, verifyPassword, signToken, publicUser, readUsers, writeUsers, requireAuth } from "../services/auth.js";
import { LANGUAGES } from "../services/constants.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const districts = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "districts.json"), "utf-8"));
// Officers must know this code to register. Change it with the OFFICER_ACCESS_CODE environment variable.
const OFFICER_CODE = process.env.OFFICER_ACCESS_CODE || "KRISHI-OFFICER-2026";

const router = Router();

// Simple in-memory brute-force guard: 5 wrong passwords -> locked for 5 minutes
const failures = new Map();
const locked = (k) => (failures.get(k)?.until || 0) > Date.now();
function noteFailure(k) {
  const f = failures.get(k) || { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= 5) { f.until = Date.now() + 5 * 60 * 1000; f.n = 0; }
  failures.set(k, f);
}

router.get("/districts", (req, res) => res.json(districts));

router.post("/signup", (req, res) => {
  const b = req.body || {};
  const users = readUsers();
  const name = String(b.name || "").trim();
  const password = String(b.password || "");
  if (name.length < 2) return res.status(400).json({ error: "Please enter your name" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
  const place = districts.find((d) => d.state === b.state && d.district === b.district);
  if (!place) return res.status(400).json({ error: "Please choose your state and district" });

  let user;
  if (b.role === "farmer") {
    const mobile = String(b.mobile || "").replace(/\s+/g, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) return res.status(400).json({ error: "Enter a valid 10-digit mobile number" });
    if (!LANGUAGES.includes(b.language)) return res.status(400).json({ error: "Please choose a language" });
    if (users.some((u) => u.role === "farmer" && u.mobile === mobile))
      return res.status(409).json({ error: "This mobile number is already registered — please log in" });
    const okCoord = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi;
    const exact = okCoord(b.lat, 6, 38) && okCoord(b.lng, 68, 98);
    user = {
      id: `F-${mobile}`, role: "farmer", name, mobile, language: b.language,
      village: String(b.village || "").trim() || "—", state: place.state, district: place.district,
      lat: exact ? b.lat : place.lat, lng: exact ? b.lng : place.lng, locationIsExact: exact,
      landAcres: Number(b.landAcres) > 0 ? Number(b.landAcres) : null,
    };
  } else if (b.role === "officer") {
    if (b.accessCode !== OFFICER_CODE) return res.status(403).json({ error: "Invalid officer access code" });
    const officerId = String(b.officerId || "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(officerId)) return res.status(400).json({ error: "Officer ID: 3-30 letters, numbers, . _ -" });
    if (users.some((u) => u.role === "officer" && u.officerId === officerId))
      return res.status(409).json({ error: "This officer ID is already registered — please log in" });
    user = { id: `O-${officerId}`, role: "officer", name, officerId, state: place.state, district: place.district, language: "English" };
  } else {
    return res.status(400).json({ error: "role must be farmer or officer" });
  }
  user.passwordHash = hashPassword(password);
  user.createdAt = new Date().toISOString();
  users.push(user);
  writeUsers(users);
  res.status(201).json({ token: signToken({ id: user.id, role: user.role }), user: publicUser(user) });
});

router.post("/login", (req, res) => {
  const { role, identifier, password } = req.body || {};
  const key = `${role}:${String(identifier || "").toLowerCase()}`;
  if (locked(key)) return res.status(429).json({ error: "Too many wrong attempts. Try again in a few minutes." });
  const id = role === "farmer" ? `F-${String(identifier || "").replace(/\s+/g, "")}` : `O-${String(identifier || "").trim().toLowerCase()}`;
  const user = readUsers().find((u) => u.id === id && u.role === role);
  if (!user || !verifyPassword(String(password || ""), user.passwordHash)) {
    noteFailure(key);
    return res.status(401).json({ error: role === "farmer" ? "Wrong mobile number or password" : "Wrong officer ID or password" });
  }
  failures.delete(key);
  res.json({ token: signToken({ id: user.id, role: user.role }), user: publicUser(user) });
});

router.get("/me", requireAuth(), (req, res) => res.json(publicUser(req.user)));

router.patch("/me", requireAuth(), (req, res) => {
  const users = readUsers();
  const u = users.find((x) => x.id === req.user.id);
  if (req.body?.language) {
    if (!LANGUAGES.includes(req.body.language)) return res.status(400).json({ error: "Unknown language" });
    u.language = req.body.language;
  }
  writeUsers(users);
  res.json(publicUser(u));
});

export default router;
