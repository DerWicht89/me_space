import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { requireAuth } from "../auth.js";
import { activeMembership } from "./bookings.js";

export function membershipsRouter(db: DatabaseSync): Router {
  const r = Router();

  r.get("/plans", (_req, res) => {
    const plans = db
      .prepare(`SELECT * FROM membership_plans ORDER BY price_cents`)
      .all()
      .map((p: Record<string, unknown>) => ({ ...p, features: JSON.parse(String(p.features)) }));
    res.json({ plans });
  });

  r.get("/my", requireAuth(), (req, res) => {
    res.json({ membership: activeMembership(db, req.user!.id) ?? null });
  });

  r.post("/subscribe", requireAuth(), (req, res) => {
    const planId = Number(req.body?.planId);
    if (!Number.isInteger(planId)) {
      res.status(400).json({ error: "planId ist erforderlich." });
      return;
    }
    const plan = db.prepare(`SELECT * FROM membership_plans WHERE id = ?`).get(planId) as
      | Record<string, unknown>
      | undefined;
    if (!plan) {
      res.status(404).json({ error: "Tarif nicht gefunden." });
      return;
    }
    db.prepare(`UPDATE memberships SET status = 'cancelled' WHERE user_id = ? AND status = 'active'`).run(
      req.user!.id,
    );
    const renewsAt = new Date(Date.now() + 30 * 86400000).toISOString();
    const result = db
      .prepare(`INSERT INTO memberships (user_id, plan_id, status, renews_at) VALUES (?, ?, 'active', ?)`)
      .run(req.user!.id, planId, renewsAt);
    const membership = activeMembership(db, req.user!.id);
    res.status(201).json({ membership, started: Number(result.lastInsertRowid) });
  });

  r.post("/cancel", requireAuth(), (req, res) => {
    const membership = activeMembership(db, req.user!.id);
    if (!membership) {
      res.status(404).json({ error: "Keine aktive Mitgliedschaft." });
      return;
    }
    db.prepare(`UPDATE memberships SET status = 'cancelled' WHERE id = ?`).run(Number(membership.id));
    res.json({ ok: true });
  });

  return r;
}
