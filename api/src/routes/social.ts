import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { requireAuth } from "../auth.js";

export function socialRouter(db: DatabaseSync): Router {
  const r = Router();

  r.get("/favorites", requireAuth(), (req, res) => {
    const favorites = db
      .prepare(
        `SELECT a.id, a.title, a.category, a.kind, a.image_emoji, a.price_cents,
                v.name AS venue_name, v.city AS venue_city,
                (SELECT MIN(s.starts_at) FROM sessions s WHERE s.activity_id = a.id AND s.starts_at >= datetime('now')) AS next_session
         FROM favorites f
         JOIN activities a ON a.id = f.activity_id
         JOIN venues v ON v.id = a.venue_id
         WHERE f.user_id = ? ORDER BY f.created_at DESC`,
      )
      .all(req.user!.id);
    res.json({ favorites });
  });

  r.post("/favorites", requireAuth(), (req, res) => {
    const activityId = Number(req.body?.activityId);
    if (!Number.isInteger(activityId)) {
      res.status(400).json({ error: "activityId ist erforderlich." });
      return;
    }
    const exists = db.prepare(`SELECT id FROM activities WHERE id = ?`).get(activityId);
    if (!exists) {
      res.status(404).json({ error: "Aktivitaet nicht gefunden." });
      return;
    }
    db.prepare(`INSERT OR IGNORE INTO favorites (user_id, activity_id) VALUES (?, ?)`).run(
      req.user!.id,
      activityId,
    );
    res.status(201).json({ ok: true });
  });

  r.delete("/favorites/:activityId", requireAuth(), (req, res) => {
    db.prepare(`DELETE FROM favorites WHERE user_id = ? AND activity_id = ?`).run(
      req.user!.id,
      Number(req.params.activityId),
    );
    res.json({ ok: true });
  });

  r.get("/activities/:id/reviews", (req, res) => {
    const reviews = db
      .prepare(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.activity_id = ? ORDER BY r.created_at DESC`,
      )
      .all(Number(req.params.id));
    res.json({ reviews });
  });

  r.post("/activities/:id/reviews", requireAuth(), (req, res) => {
    const activityId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === "string" ? req.body.comment.trim().slice(0, 1000) : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Bewertung muss zwischen 1 und 5 liegen." });
      return;
    }
    const exists = db.prepare(`SELECT id FROM activities WHERE id = ?`).get(activityId);
    if (!exists) {
      res.status(404).json({ error: "Aktivitaet nicht gefunden." });
      return;
    }
    try {
      const result = db
        .prepare(`INSERT INTO reviews (activity_id, user_id, rating, comment) VALUES (?, ?, ?, ?)`)
        .run(activityId, req.user!.id, rating, comment);
      const review = db
        .prepare(
          `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name
           FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
        )
        .get(Number(result.lastInsertRowid));
      res.status(201).json({ review });
    } catch {
      res.status(409).json({ error: "Du hast diese Aktivitaet bereits bewertet." });
    }
  });

  return r;
}
