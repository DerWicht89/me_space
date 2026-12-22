import { ActivityCard } from '@/components/activity-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { apiFetch, type Activity } from '@/lib/api';
import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { notify } from '@/lib/notify';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FavoritesScreen() {
  const { token, loading } = useAuth();
  const [favorites, setFavorites] = useState<Activity[]>([]);

  const load = useCallback(() => {
    if (!token) return;
    apiFetch<{ favorites: Activity[] }>('/favorites', { token })
      .then((res) => setFavorites(res.favorites))
      .catch(() => undefined);
  }, [token]);

  // Lädt bei jedem Fokus neu, damit Änderungen sofort sichtbar sind.
  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  if (!loading && !token) {
    return (
      <ThemedView style={styles.center}>
        <SafeAreaView style={styles.safeCenter}>
          <ThemedText type="h2">Favoriten</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
            Melde dich an, um Merkliste und Favoriten zu verwalten.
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

  async function remove(activityId: number) {
    if (!token) return;
    try {
      await apiFetch(`/favorites/${activityId}`, { method: 'DELETE', token });
      setFavorites((prev) => prev.filter((f) => f.id !== activityId));
    } catch (err) {
      notify('Fehler', (err as Error).message);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle">Favoriten</ThemedText>
        <FlatList
          data={favorites}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onRefresh={load}
          refreshing={false}
          ListEmptyComponent={
            <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
              Noch keine Favoriten. Tippe auf das Herz bei einer Aktivität.
            </ThemedText>
          }
          renderItem={({ item }) => (
            <ThemedView type="backgroundElement" style={styles.row}>
              <ThemedView type="backgroundElement" style={styles.rowCard}>
                <ActivityCard activity={item} />
              </ThemedView>
              <Pressable hitSlop={12} onPress={() => remove(item.id)}>
                <ThemedText type="small" style={styles.remove}>
                  Entfernen
                </ThemedText>
              </Pressable>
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
  row: {
    gap: Spacing.one,
  },
  rowCard: {
    borderRadius: Spacing.three,
  },
  remove: {
    color: '#c0392b',
    alignSelf: 'flex-end',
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
});
