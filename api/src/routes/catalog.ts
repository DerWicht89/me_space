import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { CATEGORIES } from "../db/db.js";

export function catalogRouter(db: DatabaseSync): Router {
  const r = Router();

  r.get("/categories", (_req, res) => {
    res.json({ categories: CATEGORIES });
  });

  r.get("/venues", (req, res) => {
    const city = typeof req.query.city === "string" ? req.query.city : null;
    const venues = city
      ? db.prepare(`SELECT * FROM venues WHERE city = ? COLLATE NOCASE ORDER BY name`).all(city)
      : db.prepare(`SELECT * FROM venues ORDER BY city, name`).all();
    res.json({ venues });
  });

  r.get("/venues/:id", (req, res) => {
    const venue = db.prepare(`SELECT * FROM venues WHERE id = ?`).get(Number(req.params.id));
    if (!venue) {
      res.status(404).json({ error: "Ort nicht gefunden." });
      return;
    }
    const activities = db
      .prepare(
        `SELECT a.*, v.name AS venue_name FROM activities a
         JOIN venues v ON v.id = a.venue_id
         WHERE a.venue_id = ? AND a.active = 1 ORDER BY a.title`,
      )
      .all(Number(req.params.id));
    res.json({ venue, activities });
  });

  r.get("/activities", (req, res) => {
    const { q, category, kind, city, level, from, to, maxPrice, membership } = req.query;
    const where: string[] = ["a.active = 1"];
    const params: Array<string | number> = [];

    if (q) {
      where.push(`(a.title LIKE ? OR a.description LIKE ? OR v.name LIKE ?)`);
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }
    if (category) {
      where.push(`a.category = ?`);
      params.push(String(category));
    }
    if (kind) {
      where.push(`a.kind = ?`);
      params.push(String(kind));
    }
    if (city) {
      where.push(`v.city = ? COLLATE NOCASE`);
      params.push(String(city));
    }
    if (level) {
      where.push(`a.level = ?`);
      params.push(String(level));
    }
    if (maxPrice) {
      where.push(`a.price_cents <= ?`);
      params.push(Number(maxPrice));
    }
    if (membership === "1" || membership === "true") {
      where.push(`a.included_in_membership = 1`);
    }

    const nextFrom = from ? String(from) : new Date().toISOString().slice(0, 10);
    const until = to ? String(to) : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    where.push(
      `EXISTS (SELECT 1 FROM sessions s WHERE s.activity_id = a.id AND s.starts_at >= ? AND s.starts_at < ? || 'T23:59:59')`,
    );
    // Reihenfolge der Platzhalter im SQL: erst SELECT-Subquery, dann WHERE-Klauseln.
    const selectParams = [nextFrom];
    params.push(nextFrom, until);

    const rows = db
      .prepare(
        `SELECT a.*, v.name AS venue_name, v.city AS venue_city, v.address AS venue_address,
           (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.activity_id = a.id) AS rating,
           (SELECT COUNT(*) FROM reviews r WHERE r.activity_id = a.id) AS review_count,
           (SELECT MIN(s.starts_at) FROM sessions s WHERE s.activity_id = a.id AND s.starts_at >= ?) AS next_session
         FROM activities a
         JOIN venues v ON v.id = a.venue_id
         WHERE ${where.join(" AND ")}
         ORDER BY next_session IS NULL, next_session, a.title`,
      )
      .all(...([...selectParams, ...params] as never[]));
    res.json({ activities: rows });
  });

  r.get("/activities/:id", (req, res) => {
    const activity = db
      .prepare(
        `SELECT a.*, v.name AS venue_name, v.city AS venue_city, v.address AS venue_address,
                v.description AS venue_description
         FROM activities a JOIN venues v ON v.id = a.venue_id
         WHERE a.id = ? AND a.active = 1`,
      )
      .get(Number(req.params.id)) as Record<string, unknown> | undefined;
    if (!activity) {
      res.status(404).json({ error: "Aktivitaet nicht gefunden." });
      return;
    }
    const sessions = db
      .prepare(
        `SELECT s.*,
           s.capacity - (SELECT COUNT(*) FROM bookings b WHERE b.session_id = s.id AND b.status = 'active') AS spots_left
         FROM sessions s
         WHERE s.activity_id = ? AND s.starts_at >= strftime('%Y-%m-%dT%H:%M:%S', 'now')
         ORDER BY s.starts_at`,
      )
      .all(Number(req.params.id));
    const reviews = db
      .prepare(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.activity_id = ? ORDER BY r.created_at DESC LIMIT 20`,
      )
      .all(Number(req.params.id));
    res.json({ activity, sessions, reviews });
  });

  return r;
}
