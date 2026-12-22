import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import fs from "node:fs";

export type Category = {
  id: string;
  label: string;
  emoji: string;
  kind: "mind" | "culture";
};

export const CATEGORIES: Category[] = [
  { id: "yoga", label: "Yoga", emoji: "🧘", kind: "mind" },
  { id: "pilates", label: "Pilates", emoji: "🤸", kind: "mind" },
  { id: "meditation", label: "Meditation", emoji: "🕉️", kind: "mind" },
  { id: "qigong", label: "Qigong", emoji: "🌬️", kind: "mind" },
  { id: "reading", label: "Lesung", emoji: "📖", kind: "culture" },
  { id: "theater", label: "Theater", emoji: "🎭", kind: "culture" },
  { id: "concert", label: "Konzert", emoji: "🎻", kind: "culture" },
  { id: "exhibition", label: "Ausstellung", emoji: "🖼️", kind: "culture" },
];

export function openDb(dbPath?: string): DatabaseSync {
  const file = dbPath ?? process.env.CONSCIOUS_DB ?? path.resolve("data/conscious.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  return db;
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','partner','admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS venues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL,
      lng REAL,
      partner_email TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venue_id INTEGER NOT NULL REFERENCES venues(id),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('course','event')),
      description TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT 'alle' CHECK (level IN ('anfaenger','fortgeschritten','alle')),
      duration_min INTEGER NOT NULL DEFAULT 60,
      price_cents INTEGER NOT NULL DEFAULT 0,
      included_in_membership INTEGER NOT NULL DEFAULT 0,
      image_emoji TEXT NOT NULL DEFAULT '✨',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL REFERENCES activities(id),
      starts_at TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 12,
      instructor TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      session_id INTEGER NOT NULL REFERENCES sessions(id),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','attended')),
      code TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, session_id, status)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL REFERENCES users(id),
      activity_id INTEGER NOT NULL REFERENCES activities(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, activity_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL REFERENCES activities(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (activity_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS membership_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL,
      interval TEXT NOT NULL DEFAULT 'month' CHECK (interval IN ('month','year')),
      features TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      plan_id INTEGER NOT NULL REFERENCES membership_plans(id),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      renews_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS partner_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_email TEXT NOT NULL,
      venues_imported INTEGER NOT NULL,
      activities_imported INTEGER NOT NULL,
      sessions_imported INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_activities_category ON activities(category);
    CREATE INDEX IF NOT EXISTS idx_activities_venue ON activities(venue_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_activity ON sessions(activity_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_starts ON sessions(starts_at);
    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
  `);
}

export function bookingCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "CON-";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}
