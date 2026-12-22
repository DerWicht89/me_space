# Me-Space – Achtsamkeit & Kultur

Cross-Platform-Buchungsplattform (als Grundlage ähnlich zu Urban Sports Club), fokussiert auf
**bewusste Kurse** (Yoga, Pilates, Meditation, Qigong) und **kulturelle Inhalte**
(Lesungen, Theater, kleine Konzerte, Klangmeditation).

## Architektur

```
conscious/
├── api/        Node.js + Express + TypeScript, SQLite (node:sqlite, keine nativen Deps)
└── mobile/     Expo (React Native) + expo-router + TypeScript  → iOS / Android / Web
```

## Schnellstart

### 1. API starten

```bash
cd api
npm install
npm run seed        # Demo-Daten (5 Orte, 11 Aktivitäten, ~195 Termine, 3 Tarife)
npm run dev         # läuft auf http://localhost:4000
```

Umgebungsvariablen:
- `PORT` (Default 4000)
- `CONSCIOUS_DB` (Pfad zur SQLite-Datei, Default `api/data/conscious.db`)
- `CONSCIOUS_JWT_SECRET` (in Produktion zwingend setzen)

### 2. App starten

```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start
```

- **Web:** `npx expo start --web`
- **iOS/Android:** Expo Go App oder `npx expo run:ios` / `run:android`
- Auf dem echten Gerät `EXPO_PUBLIC_API_URL` auf die LAN-IP des Rechners setzen
  (z. B. `http://192.168.1.10:4000`); im Android-Emulator ist `localhost` über `10.0.2.2` erreichbar.

### Demo-Zugänge (nach `npm run seed`)

| Rolle   | E-Mail                      | Passwort   |
|---------|-----------------------------|------------|
| Mitglied | `demo@conscious.app`          | `conscious123`|
| Partner  | `partner@lichtblick.berlin`| `conscious123`|
| Admin    | `admin@conscious.app`         | `conscious123`|

## Funktionen (MVP)

- **Katalog:** Aktivitäten nach Kategorie (8 Kategorien), Art (Kurs/Event), Stadt, Level,
  Maximalpreis, Mitgliedschaft-inklusiv filtern; Volltextsuche; Standorte
- **Detailseiten:** Beschreibung, Termine mit freien Plätzen, Bewertungen (1–5 Sterne)
- **Buchungen:** Platzbuchung mit Buchungscode (Check-in), Storno, Doppelbuchungsschutz,
  Kapazitätsprüfung
- **Nutzerkonten:** Registrierung/Login (JWT, bcrypt), Token-Persistenz in der App
- **Favoriten:** Merkliste pro Nutzer
- **Bewertungen:** eine Bewertung pro Nutzer und Aktivität
- **Membership-Modell:** drei Tarife (Achtsam S / Kultur M / All In L);
  `included_in_membership`-Aktivitäten sind für Mitglieder kostenfrei, All-In deckt alles ab;
  nicht gedeckte Buchungen antworten mit `402` inkl. Preisinfo (Zahlungsanbindung offen)
- **Partner-Import:** Bulk-JSON-Import für Studios und Veranstalter (Rolle `partner`/`admin`),
  idempotent bei Ortsnamen, mit Validierungsfehlern pro Element

## API-Überblick

Alle Endpunkte unter `/api`:

| Methode & Pfad                     | Beschreibung                                  | Auth |
|------------------------------------|-----------------------------------------------|------|
| `POST /auth/register` `POST /auth/login`, `GET /auth/me` | Registrierung, Login, Profil | –/–/JWT |
| `GET /categories`                  | Kategorieliste                                | – |
| `GET /activities?category=&kind=&city=&q=&level=&maxPrice=&membership=1&from=&to=` | Katalog mit Filtern | – |
| `GET /activities/:id`              | Detail + Termine + Bewertungen                | – |
| `GET /venues`, `GET /venues/:id`   | Orte/Studios                                  | – |
| `POST /bookings`, `GET /bookings`, `POST /bookings/:id/cancel` | Buchungen | JWT |
| `GET/POST/DELETE /favorites`       | Favoriten                                     | JWT |
| `GET/POST /activities/:id/reviews` | Bewertungen                                   | –/JWT |
| `GET /memberships/plans`, `GET /memberships/my`, `POST /memberships/subscribe`, `POST /memberships/cancel` | Mitgliedschaften | –/JWT |
| `POST /partner/import`, `GET /partner/imports` | Bulk-Import                      | JWT (partner/admin) |

### Beispiel Partner-Import

```bash
curl -X POST http://localhost:4000/api/partner/import \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{
    "venues": [{
      "name": "Atelier Stille",
      "address": "Weserstraße 5", "city": "Berlin",
      "activities": [{
        "title": "Schreibwerkstatt", "category": "reading", "kind": "course",
        "priceCents": 1200, "durationMin": 90,
        "sessions": [{ "startsAt": "2026-01-12T18:00:00Z", "capacity": 8, "instructor": "I. Berg" }]
      }]
    }]
  }'
```

## Tests & Qualität

```bash
cd api && npm test        # 10 Integrationstests (node:test) gegen echte HTTP-Server + DB
cd api && npm run typecheck
cd mobile && npx tsc --noEmit
cd mobile && npx expo lint
```

## Offene Punkte für Produktion

- Zahlungsanbindung (Stripe) für Einzelbuchungen und Membership-Abo
- Check-in per QR-Code scannen (Code existiert bereits)
- E-Mail-Verifizierung, Passwort-Reset
- Veranstalter-Dashboard (bisher nur Import-API)
- Bereitstellung: API z. B. auf Fly.io/Render, App via EAS Build (`eas build`)
