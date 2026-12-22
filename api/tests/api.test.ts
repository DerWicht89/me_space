import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.js";

const dbPath = join(mkdtempSync(join(tmpdir(), "conscious-test-")), "test.db");
process.env.CONSCIOUS_DB = dbPath;

const { app, db } = createApp();
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

// Seed-Daten einspielen (seed.ts schreibt in CONSCIOUS_DB)
await import("../src/db/seed.js");

async function api(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

test.after(() => server.close());

test("Health-Endpoint antwortet", async () => {
  const res = await api("GET", "/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "ok");
});

test("Registrierung, Login und /me funktionieren", async () => {
  const email = `test-${Date.now()}@conscious.app`;
  const reg = await api("POST", "/api/auth/register", { email, password: "sicher1234", name: "Testi" });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);

  const dup = await api("POST", "/api/auth/register", { email, password: "sicher1234", name: "Testi" });
  assert.equal(dup.status, 409);

  const short = await api("POST", "/api/auth/register", {
    email: `x-${email}`,
    password: "kurz",
    name: "X",
  });
  assert.equal(short.status, 400);

  const login = await api("POST", "/api/auth/login", { email, password: "sicher1234" });
  assert.equal(login.status, 200);

  const bad = await api("POST", "/api/auth/login", { email, password: "falsch" });
  assert.equal(bad.status, 401);

  const me = await api("GET", "/api/auth/me", undefined, login.body.token);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, email);
});

test("Katalog: Filter nach Kategorie, Suche und Art", async () => {
  const all = await api("GET", "/api/activities");
  assert.equal(all.status, 200);
  assert.ok(all.body.activities.length >= 10);

  const yoga = await api("GET", "/api/activities?category=yoga");
  assert.ok(yoga.body.activities.length >= 2);
  for (const a of yoga.body.activities) assert.equal(a.category, "yoga");

  const search = await api("GET", "/api/activities?q=Meditation");
  assert.ok(search.body.activities.length >= 1);

  const events = await api("GET", "/api/activities?kind=event");
  for (const a of events.body.activities) assert.equal(a.kind, "event");

  const berlin = await api("GET", "/api/activities?city=Berlin");
  assert.equal(berlin.status, 200);
});

test("Katalog: Detailseite mit Terminen und Bewertungen", async () => {
  const list = await api("GET", "/api/activities?category=reading");
  const id = list.body.activities[0].id;
  const detail = await api("GET", `/api/activities/${id}`);
  assert.equal(detail.status, 200);
  assert.ok(detail.body.sessions.length >= 1);
  assert.ok("reviews" in detail.body);
  assert.equal(detail.body.sessions[0].spots_left, detail.body.sessions[0].capacity);

  const missing = await api("GET", "/api/activities/999999");
  assert.equal(missing.status, 404);
});

test("Buchungsablauf: buchen, Duplikat, Liste, Storno", async () => {
  const login = await api("POST", "/api/auth/login", { email: "demo@conscious.app", password: "conscious123" });
  const token = login.body.token;

  const detail = await api("GET", "/api/activities?category=yoga");
  const activity = detail.body.activities.find((a: { title: string }) => a.title.includes("Morgen"));
  const sessions = await api("GET", `/api/activities/${activity.id}`);
  const sessionId = sessions.body.sessions[0].id;

  const booked = await api("POST", "/api/bookings", { sessionId }, token);
  assert.equal(booked.status, 201);
  assert.match(booked.body.booking.code, /^CON-/);

  const dup = await api("POST", "/api/bookings", { sessionId }, token);
  assert.equal(dup.status, 409);

  const list = await api("GET", "/api/bookings", undefined, token);
  assert.ok(
    list.body.bookings.some((b: { code: string }) => b.code === booked.body.booking.code),
  );

  const cancel = await api("POST", `/api/bookings/${booked.body.booking.id}/cancel`, {}, token);
  assert.equal(cancel.status, 200);

  const rebook = await api("POST", "/api/bookings", { sessionId }, token);
  assert.equal(rebook.status, 201);
});

test("Mitgliedschaft: nicht enthaltene Kultur-Veranstaltung erfordert All-In-Tarif", async () => {
  const login = await api("POST", "/api/auth/login", { email: "demo@conscious.app", password: "conscious123" });
  const token = login.body.token;

  const list = await api("GET", "/api/activities?category=theater&kind=event");
  const theater = list.body.activities[0];
  const sessions = await api("GET", `/api/activities/${theater.id}`);
  const sessionId = sessions.body.sessions[0].id;

  const denied = await api("POST", "/api/bookings", { sessionId }, token);
  assert.equal(denied.status, 402);
  assert.ok(denied.body.price_cents > 0);

  const upgrade = await api("POST", "/api/memberships/subscribe", { planId: 3 }, token);
  assert.equal(upgrade.status, 201);

  const allowed = await api("POST", "/api/bookings", { sessionId }, token);
  assert.equal(allowed.status, 201);
});

test("Neuer Nutzer ohne Mitgliedschaft kann kostenlose Veranstaltungen buchen", async () => {
  const email = `free-${Date.now()}@conscious.app`;
  const reg = await api("POST", "/api/auth/register", { email, password: "sicher1234", name: "Free" });
  const token = reg.body.token;

  const list = await api("GET", "/api/activities?q=Poesie");
  const activity = list.body.activities[0];
  assert.ok(activity, "Poesie am Sonntag sollte existieren");
  const sessions = await api("GET", `/api/activities/${activity.id}`);
  const res = await api("POST", "/api/bookings", { sessionId: sessions.body.sessions[0].id }, token);
  assert.equal(res.status, 201);
});

test("Favoriten und Bewertungen", async () => {
  const login = await api("POST", "/api/auth/login", { email: "demo@conscious.app", password: "conscious123" });
  const token = login.body.token;

  const list = await api("GET", "/api/activities?category=concert");
  const concert = list.body.activities[0];

  const fav = await api("POST", "/api/favorites", { activityId: concert.id }, token);
  assert.equal(fav.status, 201);
  const favs = await api("GET", "/api/favorites", undefined, token);
  assert.ok(favs.body.favorites.some((f: { id: number }) => f.id === concert.id));
  const unfav = await api("DELETE", `/api/favorites/${concert.id}`, undefined, token);
  assert.equal(unfav.status, 200);

  const review = await api(
    "POST",
    `/api/activities/${concert.id}/reviews`,
    { rating: 5, comment: "Gänsehautmomente" },
    token,
  );
  assert.equal(review.status, 201);
  const dupReview = await api("POST", `/api/activities/${concert.id}/reviews`, { rating: 4 }, token);
  assert.equal(dupReview.status, 409);
  const badRating = await api("POST", `/api/activities/${concert.id}/reviews`, { rating: 9 }, token);
  assert.equal(badRating.status, 400);
});

test("Auth-Grenzen: geschuetzte Endpunkte ohne Token blockiert", async () => {
  const noAuth = await api("GET", "/api/bookings");
  assert.equal(noAuth.status, 401);
  const noFav = await api("POST", "/api/favorites", { activityId: 1 });
  assert.equal(noFav.status, 401);
});

test("Partner-Import: neuer Ort mit Aktivitaeten und Terminen", async () => {
  const login = await api("POST", "/api/auth/login", {
    email: "admin@conscious.app",
    password: "conscious123",
  });
  const token = login.body.token;

  const payload = {
    venues: [
      {
        name: "Atelier Stille",
        address: "Weserstraße 5",
        city: "Berlin",
        description: "Kleines Atelier für Stille und Text",
        activities: [
          {
            title: "Schreibwerkstatt am Abend",
            category: "reading",
            kind: "course",
            priceCents: 1200,
            durationMin: 90,
            sessions: [
              { startsAt: new Date(Date.now() + 5 * 86400000).toISOString(), capacity: 8, instructor: "I. Berg" },
              { startsAt: new Date(Date.now() + 12 * 86400000).toISOString(), capacity: 8 },
            ],
          },
        ],
      },
      {
        name: "Falscher Eintrag",
        address: "X",
        city: "Berlin",
        activities: [{ title: "Kaputt", category: "unbekannt", kind: "course" }],
      },
    ],
  };

  const res = await api("POST", "/api/partner/import", payload, token);
  assert.equal(res.status, 201);
  assert.equal(res.body.venuesImported, 2);
  assert.equal(res.body.activitiesImported, 1);
  assert.equal(res.body.sessionsImported, 2);
  assert.equal(res.body.errors.length, 1);
  assert.match(res.body.errors[0], /unbekannte category/);

  const search = await api("GET", "/api/activities?q=Schreibwerkstatt");
  assert.equal(search.body.activities.length, 1);

  const noPerm = await api("POST", "/api/partner/import", payload);
  assert.equal(noPerm.status, 401);

  const member = await api("POST", "/api/auth/login", { email: "demo@conscious.app", password: "conscious123" });
  const forbidden = await api("POST", "/api/partner/import", payload, member.body.token);
  assert.equal(forbidden.status, 403);
});
