import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { requireRole } from "../auth.js";
import { CATEGORIES } from "../db/db.js";

const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.id));

type ImportVenue = {
  name: string;
  description?: string;
  address: string;
  city: string;
  lat?: number;
  lng?: number;
  activities?: ImportActivity[];
};

type ImportActivity = {
  title: string;
  category: string;
  kind: "course" | "event";
  description?: string;
  level?: string;
  durationMin?: number;
  priceCents?: number;
  includedInMembership?: boolean;
  imageEmoji?: string;
  sessions?: Array<{ startsAt: string; capacity?: number; instructor?: string }>;
};

/**
 * Bulk-Import fuer Partnerstudios und Veranstalter.
 * Akzeptiert ein JSON-Dokument mit locations und deren Aktivitaeten/Terminen.
 * Bestehende Orte (gleicher Name + Stadt) werden wiederverwendet statt doppelt angelegt.
 */
export function partnerRouter(db: DatabaseSync): Router {
  const r = Router();

  r.post("/import", requireRole("partner", "admin"), (req, res) => {
    const payload = req.body;
    if (!Array.isArray(payload?.venues)) {
      res.status(400).json({ error: "Body muss { venues: [...] } enthalten." });
      return;
    }

    let venuesImported = 0;
    let activitiesImported = 0;
    let sessionsImported = 0;
    const errors: string[] = [];

    const importAll = () => {
      db.exec("BEGIN");
      try {
      for (const [vi, venue] of (payload.venues as ImportVenue[]).entries()) {
        const label = `venues[${vi}]`;
        if (!venue?.name || !venue?.address || !venue?.city) {
          errors.push(`${label}: name, address und city sind erforderlich.`);
          continue;
        }
        let venueRow = db
          .prepare(`SELECT id FROM venues WHERE name = ? COLLATE NOCASE AND city = ? COLLATE NOCASE`)
          .get(venue.name, venue.city) as { id: number } | undefined;
        if (!venueRow) {
          const inserted = db
            .prepare(
              `INSERT INTO venues (name, description, address, city, lat, lng, partner_email)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              venue.name,
              venue.description ?? "",
              venue.address,
              venue.city,
              venue.lat ?? null,
              venue.lng ?? null,
              req.user!.email,
            );
          venueRow = { id: Number(inserted.lastInsertRowid) };
          venuesImported++;
        }
        if (!Array.isArray(venue.activities)) continue;

        for (const [ai, activity] of (venue.activities as ImportActivity[]).entries()) {
          const aLabel = `${label}.activities[${ai}]`;
          if (!activity?.title) {
            errors.push(`${aLabel}: title ist erforderlich.`);
            continue;
          }
          if (!VALID_CATEGORIES.has(activity.category)) {
            errors.push(`${aLabel}: unbekannte category '${activity.category}'.`);
            continue;
          }
          if (activity.kind !== "course" && activity.kind !== "event") {
            errors.push(`${aLabel}: kind muss 'course' oder 'event' sein.`);
            continue;
          }
          const inserted = db
            .prepare(
              `INSERT INTO activities (venue_id, title, category, kind, description, level, duration_min,
                 price_cents, included_in_membership, image_emoji)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              venueRow.id,
              activity.title,
              activity.category,
              activity.kind,
              activity.description ?? "",
              activity.level ?? "alle",
              activity.durationMin ?? 60,
              activity.priceCents ?? 0,
              activity.includedInMembership ? 1 : 0,
              activity.imageEmoji ?? "✨",
            );
          const activityId = Number(inserted.lastInsertRowid);
          activitiesImported++;

          for (const [si, session] of (activity.sessions ?? []).entries()) {
            const sLabel = `${aLabel}.sessions[${si}]`;
            const startsAt = session?.startsAt ? new Date(session.startsAt) : null;
            if (!startsAt || Number.isNaN(startsAt.getTime())) {
              errors.push(`${sLabel}: startsAt ist kein gueltiges Datum.`);
              continue;
            }
            db.prepare(
              `INSERT INTO sessions (activity_id, starts_at, capacity, instructor, notes) VALUES (?, ?, ?, ?, '')`,
            ).run(
              activityId,
              startsAt.toISOString(),
              Math.max(1, Math.min(500, session.capacity ?? 12)),
              session.instructor ?? "",
            );
            sessionsImported++;
          }
        }
      }
      db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    };

    try {
      importAll();
    } catch (err) {
      res.status(500).json({ error: "Import fehlgeschlagen.", detail: String(err) });
      return;
    }

    db.prepare(
      `INSERT INTO partner_imports (partner_email, venues_imported, activities_imported, sessions_imported)
       VALUES (?, ?, ?, ?)`,
    ).run(req.user!.email, venuesImported, activitiesImported, sessionsImported);

    res.status(201).json({
      ok: true,
      venuesImported,
      activitiesImported,
      sessionsImported,
      errors,
    });
  });

  r.get("/imports", requireRole("partner", "admin"), (req, res) => {
    const imports = db
      .prepare(`SELECT * FROM partner_imports WHERE partner_email = ? ORDER BY created_at DESC`)
      .all(req.user!.email);
    res.json({ imports });
  });

  return r;
}
