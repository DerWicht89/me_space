export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export type Category = {
  id: string;
  label: string;
  emoji: string;
  kind: 'mind' | 'culture';
};

export type Activity = {
  id: number;
  title: string;
  category: string;
  kind: 'course' | 'event';
  description: string;
  level: string;
  duration_min: number;
  price_cents: number;
  included_in_membership: number;
  image_emoji: string;
  venue_name: string;
  venue_city: string;
  venue_address: string;
  rating: number | null;
  review_count: number;
  next_session: string | null;
};

export type Session = {
  id: number;
  starts_at: string;
  capacity: number;
  instructor: string;
  spots_left: number;
};

export type Review = {
  id: number;
  rating: number;
  comment: string;
  created_at: string;
  user_name: string;
};

export type Booking = {
  id: number;
  status: 'active' | 'cancelled' | 'attended';
  code: string;
  starts_at: string;
  instructor: string;
  activity_id: number;
  title: string;
  category: string;
  image_emoji: string;
  duration_min: number;
  venue_name: string;
  venue_address: string;
  venue_city: string;
};

export type Plan = {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  interval: string;
  features: string[];
};

export type Membership = {
  id: number;
  plan_id: number;
  status: string;
  started_at: string;
  renews_at: string;
  plan_name: string;
  plan_price_cents: number;
} | null;

export type User = {
  id: number;
  email: string;
  name: string;
  role: 'member' | 'partner' | 'admin';
};

export class ApiError extends Error {
  status: number;
  body: Record<string, unknown>;

  constructor(status: number, body: Record<string, unknown>) {
    super(typeof body.error === 'string' ? body.error : 'Unbekannter Fehler');
    this.status = status;
    this.body = body;
  }
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, {
      error:
        `API nicht erreichbar unter ${API_URL}. ` +
        'Läuft der Server? (im api-Ordner: npm install && npm run dev) ' +
        'Test im Browser: ' +
        `${API_URL}/api/health`,
    });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, json as Record<string, unknown>);
  }
  return json as T;
}

export function formatPrice(cents: number): string {
  if (cents === 0) return 'kostenlos';
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  return date.toLocaleString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRating(rating: number | null, count: number): string {
  if (!rating || count === 0) return 'Noch keine Bewertungen';
  return `${rating.toString().replace('.', ',')} ★ (${count})`;
}
