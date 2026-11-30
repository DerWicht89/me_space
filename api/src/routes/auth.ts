import { Router } from "express";
import bcrypt from "bcryptjs";
import type { DatabaseSync } from "node:sqlite";
import { signToken, requireAuth, type AuthUser } from "../auth.js";

export function authRouter(db: DatabaseSync): Router {
  const r = Router();

  r.post("/register", (req, res) => {
    const { email, password, name } = req.body ?? {};
    if (!email || !password || !name) {
      res.status(400).json({ error: "E-Mail, Passwort und Name sind erforderlich." });
      return;
    }
    if (typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Das Passwort muss mindestens 8 Zeichen lang sein." });
      return;
    }
    const normalized = String(email).trim().toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalized);
    if (existing) {
      res.status(409).json({ error: "Diese E-Mail ist bereits registriert." });
      return;
    }
    const result = db
      .prepare(`INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, 'member')`)
      .run(normalized, bcrypt.hashSync(password, 10), String(name).trim());
    const user = db
      .prepare(`SELECT id, email, name, role FROM users WHERE id = ?`)
      .get(Number(result.lastInsertRowid)) as AuthUser;
    res.status(201).json({ token: signToken(user), user });
  });

  r.post("/login", (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: "E-Mail und Passwort sind erforderlich." });
      return;
    }
    const row = db
      .prepare(`SELECT id, email, name, role, password_hash FROM users WHERE email = ?`)
      .get(String(email).trim().toLowerCase()) as
      | (AuthUser & { password_hash: string })
      | undefined;
    if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
      res.status(401).json({ error: "E-Mail oder Passwort ist falsch." });
      return;
    }
    const user: AuthUser = { id: row.id, email: row.email, name: row.name, role: row.role };
    res.json({ token: signToken(user), user });
  });

  r.get("/me", requireAuth(), (req, res) => {
    const user = db
      .prepare(`SELECT id, email, name, role, created_at FROM users WHERE id = ?`)
      .get(req.user!.id);
    res.json({ user });
  });

  return r;
}
