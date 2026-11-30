import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { requireAuth } from "../auth.js";
import { bookingCode } from "../db/db.js";

export function bookingsRouter(db: DatabaseSync): Router {
  const r = Router();

  r.get("/bookings", requireAuth(), (req, res) => {
    const bookings = db
      .prepare(
        `SELECT b.id, b.status, b.code, b.created_at,
                s.starts_at, s.instructor, s.notes,
                a.id AS activity_id, a.title, a.category, a.kind, a.image_emoji, a.duration_min,
                v.name AS venue_name, v.address AS venue_address, v.city AS venue_city
         FROM bookings b
         JOIN sessions s ON s.id = b.session_id
         JOIN activities a ON a.id = s.activity_id
         JOIN venues v ON v.id = a.venue_id
         WHERE b.user_id = ?
         ORDER BY CASE b.status WHEN 'active' THEN 0 ELSE 1 END, s.starts_at`,
      )
      .all(req.user!.id);
    res.json({ bookings });
  });

  r.post("/bookings", requireAuth(), (req, res) => {
    const sessionId = Number(req.body?.sessionId);
    if (!Number.isInteger(sessionId)) {
      res.status(400).json({ error: "sessionId ist erforderlich." });
      return;
    }

    const session = db
      .prepare(
        `SELECT s.*, a.price_cents, a.included_in_membership, a.title, a.kind
         FROM sessions s JOIN activities a ON a.id = s.activity_id
         WHERE s.id = ?`,
      )
      .get(sessionId) as Record<string, unknown> | undefined;
    if (!session) {
      res.status(404).json({ error: "Termin nicht gefunden." });
      return;
    }
    if (String(session.starts_at) <= new Date().toISOString()) {
      res.status(400).json({ error: "Dieser Termin liegt in der Vergangenheit." });
      return;
    }

    const already = db
      .prepare(`SELECT id FROM bookings WHERE user_id = ? AND session_id = ? AND status = 'active'`)
      .get(req.user!.id, sessionId);
    if (already) {
      res.status(409).json({ error: "Du hast diesen Termin bereits gebucht." });
      return;
    }

    const spotsLeft = Number(session.capacity) - bookedCount(db, sessionId);
    if (spotsLeft <= 0) {
      res.status(409).json({ error: "Dieser Termin ist leider ausgebucht." });
      return;
    }

    if (!Number(session.included_in_membership) && Number(session.price_cents) > 0) {
      const membership = activeMembership(db, req.user!.id);
      const allIn = membership && membership.plan_name === "All In L";
      if (allIn) {
        // Tarif All In L enthaelt alle Veranstaltungen inklusive.
      } else {
      res.status(402).json({
        error: "Diese Veranstaltung ist nicht in deiner Mitgliedschaft enthalten.",
        price_cents: session.price_cents,
        membership_required: true,
        current_membership: membership,
      });
      return;
      }
    }

    const result = db
      .prepare(`INSERT INTO bookings (user_id, session_id, code) VALUES (?, ?, ?)`)
      .run(req.user!.id, sessionId, bookingCode());
    const booking = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(Number(result.lastInsertRowid));
    res.status(201).json({ booking });
  });

  r.post("/bookings/:id/cancel", requireAuth(), (req, res) => {
    const booking = db
      .prepare(`SELECT * FROM bookings WHERE id = ? AND user_id = ?`)
      .get(Number(req.params.id), req.user!.id) as Record<string, unknown> | undefined;
    if (!booking) {
      res.status(404).json({ error: "Buchung nicht gefunden." });
      return;
    }
    if (booking.status !== "active") {
      res.status(400).json({ error: `Buchung kann nicht storniert werden (Status: ${booking.status}).` });
      return;
    }
    db.prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  });

  return r;
}

export function bookedCount(db: DatabaseSync, sessionId: number): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM bookings WHERE session_id = ? AND status = 'active'`)
    .get(sessionId) as { n: number };
  return Number(row.n);
}

export function activeMembership(db: DatabaseSync, userId: number): Record<string, unknown> | undefined {
  return db
    .prepare(
      `SELECT m.*, p.name AS plan_name, p.price_cents AS plan_price_cents
       FROM memberships m JOIN membership_plans p ON p.id = m.plan_id
       WHERE m.user_id = ? AND m.status = 'active'
       ORDER BY m.id DESC LIMIT 1`,
    )
    .get(userId) as Record<string, unknown> | undefined;
}
