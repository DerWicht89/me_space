import bcrypt from "bcryptjs";
import { openDb, CATEGORIES, type Category } from "./db.js";

const db = openDb();

function reset() {
  db.exec(`
    DELETE FROM partner_imports;
    DELETE FROM memberships;
    DELETE FROM membership_plans;
    DELETE FROM reviews;
    DELETE FROM favorites;
    DELETE FROM bookings;
    DELETE FROM sessions;
    DELETE FROM activities;
    DELETE FROM venues;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);
}

type VenueSeed = {
  name: string;
  description: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  partnerEmail: string;
};

type ActivitySeed = {
  venue: string;
  title: string;
  category: string;
  kind: "course" | "event";
  description: string;
  level?: string;
  durationMin: number;
  priceCents: number;
  includedInMembership?: boolean;
  emoji: string;
  instructor: string;
  times: string[];
  capacity: number;
};

const VENUES: VenueSeed[] = [
  {
    name: "Studio Lichtblick",
    description: "Helles Yogastudio in Prenzlauer Berg mit Fokus auf achtsame Bewegung und Atemarbeit.",
    address: "Kastanienallee 42",
    city: "Berlin",
    lat: 52.533,
    lng: 13.412,
    partnerEmail: "partner@lichtblick.berlin",
  },
  {
    name: "Ruheraum Mitte",
    description: "Meditationsraum und Pilates-Studio im Hinterhof der Auguststraße.",
    address: "Auguststraße 24",
    city: "Berlin",
    lat: 52.526,
    lng: 13.4,
    partnerEmail: "partner@ruheraum-mitte.de",
  },
  {
    name: "Buchhandlung Papiertiger",
    description: "Unabhängige Buchhandlung mit Café, Bühne für Lesungen und Gesprächsabende.",
    address: "Bergmannstraße 12",
    city: "Berlin",
    lat: 52.489,
    lng: 13.393,
    partnerEmail: "events@papiertiger.de",
  },
  {
    name: "Theater am Kanal",
    description: "Kleines Bühnenhaus für zeitgenössisches Theater, Improvisation und Nachwuchs.",
    address: "Paul-Lincke-Ufer 8",
    city: "Berlin",
    lat: 52.497,
    lng: 13.424,
    partnerEmail: "karten@theater-am-kanal.de",
  },
  {
    name: "Salon Klangzimmer",
    description: "Wohnzimmerkonzerte und Kammermusik in intimer Atmosphäre.",
    address: "Rykestraße 30",
    city: "Berlin",
    lat: 52.53,
    lng: 13.419,
    partnerEmail: "salon@klangzimmer.berlin",
  },
];

const ACTIVITIES: ActivitySeed[] = [
  {
    venue: "Studio Lichtblick",
    title: "Morgen-Yoga: Sanfter Start",
    category: "yoga",
    kind: "course",
    description:
      "Achtsames Hatha-Yoga für den Tagesbeginn. Atemübungen, sanfte Sonnen(an)beteiligungen und eine kurze Entspannung.",
    durationMin: 60,
    priceCents: 1400,
    includedInMembership: true,
    emoji: "🧘",
    instructor: "Lena Hartwig",
    times: ["07:30", "09:00", "18:00"],
    capacity: 14,
  },
  {
    venue: "Studio Lichtblick",
    title: "Yin Yoga & Klangschalen",
    category: "yoga",
    kind: "course",
    description:
      "Lange gehaltene Positionen, begleitet von Klangschalen. Ideal zum Runterkommen nach einem langen Tag.",
    level: "alle",
    durationMin: 75,
    priceCents: 1600,
    includedInMembership: true,
    emoji: "🪷",
    instructor: "Marco Sellin",
    times: ["19:30"],
    capacity: 16,
  },
  {
    venue: "Studio Lichtblick",
    title: "Pilates Fundamentals",
    category: "pilates",
    kind: "course",
    description: "Klassisches Mat-Workout mit Fokus auf Rumpfstabilität und präzise Ausführung.",
    durationMin: 50,
    priceCents: 1500,
    includedInMembership: true,
    emoji: "🤸",
    instructor: "Jana Römer",
    times: ["08:30", "17:30"],
    capacity: 10,
  },
  {
    venue: "Ruheraum Mitte",
    title: "Geführte Meditation",
    category: "meditation",
    kind: "course",
    description:
      "Angeleitete Sitzmeditation mit wechselnden Schwerpunkten: Atem, Körperreisen, Achtsamkeit im Alltag.",
    durationMin: 45,
    priceCents: 900,
    includedInMembership: true,
    emoji: "🕉️",
    instructor: "Yuki Tanaka",
    times: ["12:15", "18:30"],
    capacity: 20,
  },
  {
    venue: "Ruheraum Mitte",
    title: "Qigong im Hof",
    category: "qigong",
    kind: "course",
    description: "Langsame Fließübungen im grünen Hinterhof, bei gutem Wetter unter freiem Himmel.",
    durationMin: 60,
    priceCents: 1200,
    includedInMembership: true,
    emoji: "🌬️",
    instructor: "Peter Ahn",
    times: ["08:00", "17:00"],
    capacity: 12,
  },
  {
    venue: "Buchhandlung Papiertiger",
    title: "Abendlesung: Neue deutschsprachige Literatur",
    category: "reading",
    kind: "event",
    description:
      "Die Autorin Nadja Brenner liest aus ihrem Debütroman „Winterlichter“. Anschließend Gespräch mit dem Publikum und Signierstunde.",
    durationMin: 90,
    priceCents: 800,
    emoji: "📖",
    instructor: "Nadja Brenner",
    times: ["19:00"],
    capacity: 40,
  },
  {
    venue: "Buchhandlung Papiertiger",
    title: "Poesie am Sonntag",
    category: "reading",
    kind: "event",
    description: "Offene Lesebühne für Lyrik – kurzfristig anmelden und eigene Texte mitbringen.",
    durationMin: 120,
    priceCents: 0,
    emoji: "✒️",
    instructor: "Offene Bühne",
    times: ["17:00"],
    capacity: 30,
  },
  {
    venue: "Theater am Kanal",
    title: "Kammerstück: „Zwischen den Sätzen“",
    category: "theater",
    kind: "event",
    description:
      "Zwei Figuren, ein Tisch, ein Gespräch, das nie enden will. Zeitgenössisches Kammertheater über Nähe und Distanz.",
    durationMin: 100,
    priceCents: 1800,
    emoji: "🎭",
    instructor: "Ensemble am Kanal",
    times: ["20:00"],
    capacity: 60,
  },
  {
    venue: "Theater am Kanal",
    title: "Improvisationstheater: Offene Probe",
    category: "theater",
    kind: "course",
    description: "Schnupperabend: Impro-Spiele, Bewegung und Improvisation – keine Vorkenntnisse nötig.",
    durationMin: 90,
    priceCents: 1000,
    includedInMembership: true,
    emoji: "🎤",
    instructor: "Bela Kranz",
    times: ["18:30"],
    capacity: 18,
  },
  {
    venue: "Salon Klangzimmer",
    title: "Kammermusik bei Kerzenschein",
    category: "concert",
    kind: "event",
    description:
      "Streichtrio spielt Debussy und Ravel – Wohnzimmerkonzert mit limitierten Plätzen und anschließendem Beisammensein.",
    durationMin: 90,
    priceCents: 2200,
    emoji: "🎻",
    instructor: "Trio Lumen",
    times: ["19:30"],
    capacity: 25,
  },
  {
    venue: "Salon Klangzimmer",
    title: "Konzert & Klangmeditation",
    category: "concert",
    kind: "event",
    description: "Erste Hälfte Live-Konzert, zweite Hälfte liegende Klangmeditation. Decken vorhanden.",
    durationMin: 105,
    priceCents: 2000,
    emoji: "🎶",
    instructor: "Trio Lumen & Yuki Tanaka",
    times: ["19:00"],
    capacity: 25,
  },
];

function weekdayTimes(seed: ActivitySeed, startDay: number, days: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let d = startDay; d < startDay + days; d++) {
    const date = new Date(now);
    date.setDate(now.getDate() + d);
    const day = date.getDay();
    const weekdayOnly = seed.kind === "course" ? day >= 1 && day <= 5 : day === 5 || day === 6;
    if (!weekdayOnly) continue;
    for (const time of seed.times) {
      result.push(`${date.toISOString().slice(0, 10)}T${time}:00`);
    }
  }
  return result;
}

reset();

const categoryById = new Map<string, Category>(CATEGORIES.map((c) => [c.id, c]));

const venueIds = new Map<string, number>();
for (const venue of VENUES) {
  const res = db
    .prepare(
      `INSERT INTO venues (name, description, address, city, lat, lng, partner_email)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(venue.name, venue.description, venue.address, venue.city, venue.lat, venue.lng, venue.partnerEmail);
  venueIds.set(venue.name, Number(res.lastInsertRowid));
}

const activityIds = new Map<string, number>();
let sessionCount = 0;
for (const activity of ACTIVITIES) {
  const category = categoryById.get(activity.category)!;
  const res = db
    .prepare(
      `INSERT INTO activities (venue_id, title, category, kind, description, level, duration_min,
         price_cents, included_in_membership, image_emoji)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      venueIds.get(activity.venue)!,
      activity.title,
      activity.category,
      activity.kind,
      activity.description,
      activity.level ?? "alle",
      activity.durationMin,
      activity.priceCents,
      activity.includedInMembership ? 1 : 0,
      activity.emoji,
    );
  const activityId = Number(res.lastInsertRowid);
  activityIds.set(activity.title, activityId);

  for (const [i, startsAt] of weekdayTimes(activity, 1, 21).entries()) {
    db.prepare(
      `INSERT INTO sessions (activity_id, starts_at, capacity, instructor, notes) VALUES (?, ?, ?, ?, ?)`,
    ).run(activityId, startsAt, activity.capacity, activity.instructor, i === 0 ? "Neu im Programm" : "");
    sessionCount++;
  }
}

const plans: Array<{ name: string; description: string; price: number; features: string[] }> = [
  {
    name: "Achtsam S",
    description: "Für den regelmäßigen Besuch von Bewegungs- und Meditationskursen.",
    price: 2900,
    features: ["Alle Bewegungskurse inklusive", "8 Buchungen pro Monat", "Favoriten & Erinnerungen"],
  },
  {
    name: "Kultur M",
    description: "Bewegung plus Kultur: Lesungen, Theater und kleine Konzerte.",
    price: 4900,
    features: [
      "Alle Bewegungskurse inklusive",
      "Kulturveranstaltungen vergünstigt",
      "12 Buchungen pro Monat",
      "Bring-a-Friend 1× pro Monat",
    ],
  },
  {
    name: "All In L",
    description: "Uneingeschränkter Zugang zu allen Partnern und Veranstaltungen.",
    price: 7900,
    features: [
      "Alle Bewegungskurse inklusive",
      "Alle Kulturveranstaltungen inklusive",
      "Unbegrenzte Buchungen",
      "Bring-a-Friend 2× pro Monat",
      "Monatlicher Kultur-Newsletter",
    ],
  },
];

for (const plan of plans) {
  db.prepare(
    `INSERT INTO membership_plans (name, description, price_cents, interval, features) VALUES (?, ?, ?, 'month', ?)`,
  ).run(plan.name, plan.description, plan.price, JSON.stringify(plan.features));
}

const users: Array<{ email: string; name: string; role: string }> = [
  { email: "demo@conscious.app", name: "Mia Demo", role: "member" },
  { email: "partner@lichtblick.berlin", name: "Studio Lichtblick", role: "partner" },
  { email: "admin@conscious.app", name: "Conscious Admin", role: "admin" },
];

for (const user of users) {
  db.prepare(`INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)`).run(
    user.email,
    bcrypt.hashSync("conscious123", 10),
    user.name,
    user.role,
  );
}

const demoUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get("demo@conscious.app") as { id: number };
db.prepare(`INSERT INTO memberships (user_id, plan_id, status, renews_at) VALUES (?, ?, 'active', ?)`).run(
  demoUser.id,
  2,
  new Date(Date.now() + 30 * 86400000).toISOString(),
);

const firstSession = db.prepare(`SELECT id FROM sessions WHERE activity_id = ? LIMIT 1`).get(
  activityIds.get("Geführte Meditation")!,
) as { id: number };
db.prepare(`INSERT INTO bookings (user_id, session_id, code) VALUES (?, ?, ?)`).run(
  demoUser.id,
  firstSession.id,
  "CON-DEMO01",
);

db.prepare(`INSERT INTO favorites (user_id, activity_id) VALUES (?, ?)`).run(
  demoUser.id,
  activityIds.get("Kammermusik bei Kerzenschein")!,
);

db.prepare(
  `INSERT INTO reviews (activity_id, user_id, rating, comment) VALUES (?, ?, 5, ?)`,
).run(activityIds.get("Abendlesung: Neue deutschsprachige Literatur")!, demoUser.id, "Großartige Atmosphäre, sehr persönliche Lesung.");

console.log(`Seed fertig: ${VENUES.length} Orte, ${ACTIVITIES.length} Aktivitaeten, ${sessionCount} Termine, ${plans.length} Pläne, ${users.length} Nutzer.`);
