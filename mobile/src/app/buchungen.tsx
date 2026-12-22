import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { apiFetch, formatDateTime, type Booking } from '@/lib/api';
import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function BookingsScreen() {
  const { token, loading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);

  const load = useCallback(() => {
    if (!token) return;
    apiFetch<{ bookings: Booking[] }>('/bookings', { token })
      .then((res) => setBookings(res.bookings))
      .catch(() => undefined);
  }, [token]);

  // Lädt bei jedem Fokus neu, damit frische Buchungen sofort sichtbar sind.
  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  if (!loading && !token) {
    return (
      <ThemedView style={styles.center}>
        <SafeAreaView style={styles.safeCenter}>
          <ThemedText type="h2">Buchungen</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
            Melde dich an, um deine gebuchten Kurse und Veranstaltungen zu sehen.
          </ThemedText>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/profil')}>
            <ThemedText type="smallBold" style={styles.primaryButtonText}>
              Zum Login
            </ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  async function cancel(id: number) {
    if (!token) return;
    Alert.alert('Stornieren', 'Diese Buchung wirklich stornieren?', [
      { text: 'Abbrechen' },
      {
        text: 'Stornieren',
        style: 'destructive',
        onPress: () => {
          apiFetch(`/bookings/${id}/cancel`, { method: 'POST', body: {}, token })
            .then(load)
            .catch((err: Error) => Alert.alert('Fehler', err.message));
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle">Meine Buchungen</ThemedText>
        <FlatList
          data={bookings}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshing={loading}
          onRefresh={load}
          ListEmptyComponent={
            <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
              Noch keine Buchungen. Entdecke Kurse und Events auf der Startseite.
            </ThemedText>
          }
          renderItem={({ item }) => (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedView type="backgroundElement" style={styles.cardTop}>
                <ThemedText type="smallBold">
                  {item.image_emoji} {item.title}
                </ThemedText>
                <ThemedText
                  type="small"
                  style={{ color: item.status === 'active' ? '#3E7C6F' : '#9a9aa0' }}>
                  {item.status === 'active' ? 'Bestätigt' : item.status === 'cancelled' ? 'Storniert' : 'Besucht'}
                </ThemedText>
              </ThemedView>
              <ThemedText type="small" themeColor="textSecondary">
                {formatDateTime(item.starts_at)} · {item.venue_name}, {item.venue_city}
              </ThemedText>
              <ThemedText type="code">Code: {item.code}</ThemedText>
              {item.status === 'active' && (
                <Pressable style={styles.cancelButton} onPress={() => cancel(item.id)}>
                  <ThemedText type="small" style={styles.cancelText}>
                    Stornieren
                  </ThemedText>
                </Pressable>
              )}
            </ThemedView>
          )}
        />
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
    gap: Spacing.three,
    paddingBottom: BottomTabInset,
  },
  safeCenter: {
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    textAlign: 'center',
  },
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
  card: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#3E7C6F',
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
  },
  primaryButtonText: {
    color: '#ffffff',
  },
  cancelButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
  },
  cancelText: {
    color: '#c0392b',
  },
});
