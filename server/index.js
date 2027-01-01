import path from "node:path";
import express from "express";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { PLACES } from "../src/campusData.js";
import { mkdirSync } from "node:fs";

mkdirSync("data", { recursive: true });
const db = new DatabaseSync("data/campus.db");
db.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
db.prepare("INSERT OR IGNORE INTO kv VALUES ('campus-3d-v2', ?)").run(JSON.stringify(PLACES));
const { ADMIN_USER, ADMIN_PASSWORD } = process.env;
const salt = crypto.randomBytes(16);
const hash = (s) => crypto.scryptSync(String(s), salt, 32);
const expected = ADMIN_PASSWORD ? hash(ADMIN_PASSWORD) : null;
const sessions = new Map();
let failures = 0;
setInterval(() => { failures = 0; }, 60000);

const app = express();
app.use(express.json({ limit: "2mb" }));

app.post("/api/login", (req, res) => {
  if (failures >= 10) return res.sendStatus(429);
  const { username, password } = req.body || {};
  if (!expected || username !== ADMIN_USER || !crypto.timingSafeEqual(hash(password), expected)) {
    failures++;
    return res.sendStatus(401);
  }
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + 8 * 3600e3);
  res.json({ token });
});

app.get("/api/places", (req, res) => {
  const row = db.prepare("SELECT v FROM kv WHERE k = 'places'").get();
  res.json(row ? JSON.parse(row.v) : null);
});

app.put("/api/places", (req, res) => {
  const token = req.get("authorization")?.replace("Bearer ", "");
  if (!(sessions.get(token) > Date.now())) return res.sendStatus(401);
  const ok = Array.isArray(req.body) && req.body.every((p) => p?.id && p?.name && Array.isArray(p.position) && p.position.every(Number.isFinite));
  if (!ok) return res.sendStatus(400);
  db.prepare("INSERT INTO kv VALUES ('places', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(JSON.stringify(req.body));
  res.json({ saved: req.body.length });
});

app.get("/api/campus", (req, res) => res.json(JSON.parse(db.prepare("SELECT v FROM kv WHERE k = 'campus-3d-v2'").get().v)));
app.use(express.static(path.resolve("dist")));

app.get(/.*/, (req, res) => {
  res.sendFile(path.resolve("dist/index.html"));
});
const port = Number(process.env.PORT) || 3001;
app.listen(port, "0.0.0.0", () => console.log(`API on ${port}${expected ? "" : " (admin login off: set ADMIN_PASSWORD in .env)"}`));
