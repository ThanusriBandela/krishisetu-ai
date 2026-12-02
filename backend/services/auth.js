import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const USERS_PATH = path.join(DATA_DIR, "users.json");
const SECRET_PATH = path.join(DATA_DIR, ".secret");

// Signing secret: from the environment, otherwise generated once and kept in data/.secret
function loadSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  try {
    return fs.readFileSync(SECRET_PATH, "utf-8").trim();
  } catch {
    const s = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SECRET_PATH, s, { mode: 0o600 });
    return s;
  }
}
const SECRET = loadSecret();

export const readUsers = () => (fs.existsSync(USERS_PATH) ? JSON.parse(fs.readFileSync(USERS_PATH, "utf-8")) : []);
export const writeUsers = (u) => fs.writeFileSync(USERS_PATH, JSON.stringify(u, null, 2));

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  const real = Buffer.from(hash, "hex");
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

const b64 = (b) => Buffer.from(b).toString("base64url");

export function signToken(payload, ttlSeconds = 7 * 24 * 3600) {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

export function publicUser(u) {
  const { passwordHash, ...rest } = u;
  return rest;
}

// requireAuth()        -> any logged-in user
// requireAuth("officer") -> only that role
export function requireAuth(role) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    const payload = verifyToken(header.startsWith("Bearer ") ? header.slice(7) : "");
    if (!payload) return res.status(401).json({ error: "Please log in" });
    const user = readUsers().find((u) => u.id === payload.id);
    if (!user) return res.status(401).json({ error: "Please log in again" });
    if (role && user.role !== role) return res.status(403).json({ error: "Not allowed for your account type" });
    req.user = user;
    next();
  };
}
