import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  apiFetch,
  formatDateTime,
  formatPrice,
  formatRating,
  type Review,
  type Session,
} from '@/lib/api';
import { useLocalSearchParams, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notify, notifyAction } from '@/lib/notify';

type Detail = {
  activity: Record<string, string | number> & {
    id: number;
    title: string;
    description: string;
    image_emoji: string;
    venue_name: string;
    venue_address: string;
    venue_city: string;
    duration_min: number;
    price_cents: number;
    included_in_membership: number;
    kind: 'course' | 'event';
    level: string;
    category: string;
  };
  sessions: Session[];
  reviews: Review[];
};

export default function ActivityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, refreshMembership, membership } = useAuth();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busySession, setBusySession] = useState<number | null>(null);
  const [bookedSessions, setBookedSessions] = useState<Set<number>>(new Set());
  const [favorite, setFavorite] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    apiFetch<Detail>(`/activities/${id}`)
      .then((res) => setDetail(res))
      .catch((err: Error) => setError(err.message));
  }, [id]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!token) return;
    apiFetch<{ favorites: { id: number }[] }>('/favorites', { token })
      .then((res) => setFavorite(res.favorites.some((f) => f.id === Number(id))))
      .catch(() => undefined);
  }, [token, id]);

  async function toggleFavorite() {
    if (!token) {
      notifyAction('Anmelden', 'Melde dich an, um Favoriten zu speichern.', 'Zum Profil', () =>
        router.push('/profil'),
      );
      return;
    }
    try {
      if (favorite) {
        await apiFetch(`/favorites/${id}`, { method: 'DELETE', token });
        setFavorite(false);
      } else {
        await apiFetch('/favorites', { method: 'POST', body: { activityId: Number(id) }, token });
        setFavorite(true);
      }
    } catch (err) {
      notify('Fehler', (err as Error).message);
    }
  }

  async function book(sessionId: number) {
    if (!token) {
      notifyAction('Anmelden', 'Melde dich an, um einen Platz zu buchen.', 'Zum Profil', () =>
        router.push('/profil'),
      );
      return;
    }
    setBusySession(sessionId);
    try {
      await apiFetch('/bookings', { method: 'POST', body: { sessionId }, token });
      await refreshMembership();
      setBookedSessions((prev) => new Set(prev).add(sessionId));
      notify('Gebucht!', 'Dein Platz ist reserviert. Den Buchungscode findest du unter "Buchungen".');
      load();
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      if (apiErr.status === 402) {
        notifyAction('Mitgliedschaft nötig', apiErr.message, 'Tarife ansehen', () =>
          router.push('/profil'),
        );
      } else {
        notify('Buchung nicht möglich', apiErr.message);
      }
    } finally {
      setBusySession(null);
    }
  }

  async function submitReview() {
    if (!token) {
      router.push('/profil');
      return;
    }
    try {
      await apiFetch(`/activities/${id}/reviews`, {
        method: 'POST',
        body: { rating, comment },
        token,
      });
      setComment('');
      load();
    } catch (err) {
      notify('Fehler', (err as Error).message);
    }
  }

  if (error) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="small" themeColor="textSecondary">
          {error}
        </ThemedText>
      </ThemedView>
    );
  }
  if (!detail) {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  const a = detail.activity;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <ThemedView style={styles.headerRow}>
            <ThemedText style={styles.emoji}>{a.image_emoji}</ThemedText>
            <ThemedView style={styles.headerText}>
              <ThemedText type="h2">{a.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {a.venue_name} · {a.venue_address}, {a.venue_city}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatRating(detail.activity.rating as number | null, detail.reviews.length)}
              </ThemedText>
            </ThemedView>
            <Pressable onPress={toggleFavorite} hitSlop={12}>
              <ThemedText style={styles.heart}>{token && favorite ? '❤️' : '🤍'}</ThemedText>
            </Pressable>
          </ThemedView>

          <ThemedView type="backgroundElement" style={styles.metaBox}>
            <ThemedText type="small">
              {a.kind === 'course' ? 'Kurs' : 'Event'} · {a.duration_min} Min · Level: {a.level}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {Number(a.included_in_membership)
                ? 'In deiner Mitgliedschaft enthalten'
                : `Einzelbuchung: ${formatPrice(Number(a.price_cents))}`}
              {membership ? ` · Tarif: ${membership.plan_name}` : ''}
            </ThemedText>
          </ThemedView>

          <ThemedText style={styles.paragraph}>{a.description}</ThemedText>

          <ThemedText type="h2">Termine</ThemedText>
          {detail.sessions.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Aktuell keine Termine.
            </ThemedText>
          )}
          {detail.sessions.map((s) => (
            <ThemedView key={s.id} type="backgroundElement" style={styles.sessionRow}>
              <ThemedView type="backgroundElement" style={styles.sessionInfo}>
                <ThemedText type="smallBold">{formatDateTime(s.starts_at)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {s.instructor} · {s.spots_left} Plätze frei
                </ThemedText>
              </ThemedView>
              <Pressable
                disabled={s.spots_left <= 0 || busySession === s.id || bookedSessions.has(s.id)}
                onPress={() => book(s.id)}
                style={[
                  styles.bookButton,
                  {
                    backgroundColor:
                      s.spots_left > 0 && !bookedSessions.has(s.id) ? undefined : '#cccccc',
                  },
                ]}>
                <ThemedText type="smallBold" style={styles.bookButtonText}>
                  {busySession === s.id
                    ? '…'
                    : bookedSessions.has(s.id)
                      ? 'Gebucht ✓'
                      : s.spots_left > 0
                        ? 'Buchen'
                        : 'Ausgebucht'}
                </ThemedText>
              </Pressable>
            </ThemedView>
          ))}

          <ThemedText type="h2">Bewertungen</ThemedText>
          {detail.reviews.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Sei die erste Person, die bewertet.
            </ThemedText>
          )}
          {detail.reviews.map((r) => (
            <ThemedView key={r.id} type="backgroundElement" style={styles.reviewBox}>
              <ThemedText type="smallBold">
                {'★'.repeat(r.rating)} · {r.user_name}
              </ThemedText>
              {r.comment.length > 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {r.comment}
                </ThemedText>
              )}
            </ThemedView>
          ))}

          <ThemedView type="backgroundElement" style={styles.reviewForm}>
            <ThemedText type="smallBold">Selbst bewerten</ThemedText>
            <ThemedView type="backgroundElement" style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip
                  key={n}
                  label={`${n} ★`}
                  active={rating === n}
                  onPress={() => setRating(n)}
                />
              ))}
            </ThemedView>
            <TextInput
              style={styles.input}
              placeholder="Was hat dir gefallen?"
              placeholderTextColor="#9a9aa0"
              value={comment}
              onChangeText={setComment}
              multiline
            />
            <Pressable onPress={submitReview} style={styles.bookButton}>
              <ThemedText type="smallBold" style={styles.bookButtonText}>
                Bewertung senden
              </ThemedText>
            </Pressable>
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.four,
  },
  scroll: {
    gap: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.five,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  emoji: {
    fontSize: 44,
  },
  heart: {
    fontSize: 24,
  },
  metaBox: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  paragraph: {
    lineHeight: 24,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  sessionInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  bookButton: {
    backgroundColor: '#3E7C6F',
    borderRadius: Spacing.two + 4,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 2,
  },
  bookButtonText: {
    color: '#ffffff',
  },
  reviewBox: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  reviewForm: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  ratingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d9d9de',
    borderRadius: Spacing.two + 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 16,
    minHeight: 60,
    textAlignVertical: 'top',
  },
});
