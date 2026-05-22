import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, Announcement } from '@/lib/api';

const FILTERS = ['All Updates', 'Important', 'General'];

function getAnnouncementMeta(ann: Announcement) {
  const p = ann.priority || ann.type || 'general';
  if (p === 'urgent' || p === 'high') {
    return { tag: 'Urgent', tagIcon: 'alert-circle', tagColor: Colors.accentError, tagBg: Colors.accentError + '18', isUrgent: true };
  }
  if (p === 'medium') {
    return { tag: 'Important', tagIcon: 'information-circle', tagColor: Colors.accentWarning, tagBg: Colors.accentWarning + '18', isUrgent: false };
  }
  return { tag: 'General', tagIcon: 'megaphone-outline', tagColor: Colors.onSurfaceVariant, tagBg: Colors.surfaceContainerLow, isUrgent: false };
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString();
}

export default function AnnouncementsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All Updates');

  const { data: announcements = [], isLoading, error } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api.get<Announcement[]>('/api/announcements'),
    staleTime: 2 * 60 * 1000,
  });

  const filtered = announcements.filter(a => {
    const meta = getAnnouncementMeta(a);
    const matchSearch = !search || a.title.toLowerCase().includes(search.toLowerCase()) ||
      (a.body || '').toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      activeFilter === 'All Updates' ||
      (activeFilter === 'Important' && meta.isUrgent) ||
      (activeFilter === 'General' && !meta.isUrgent);
    return matchSearch && matchFilter;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Announcements</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Announcements</Text>
          <Text style={styles.heroSubtitle}>Stay updated with the latest news.</Text>
        </View>

        <View style={styles.filterSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={Colors.outline} style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search announcements..."
              placeholderTextColor={Colors.outlineVariant}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
            {FILTERS.map(f => (
              <TouchableOpacity
                key={f}
                style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
                onPress={() => setActiveFilter(f)}
              >
                <Text style={[styles.filterChipText, activeFilter === f && styles.filterChipTextActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Loading announcements...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorWrap}>
            <Ionicons name="cloud-offline-outline" size={40} color={Colors.outlineVariant} />
            <Text style={styles.errorText}>Could not load announcements</Text>
            <Text style={styles.errorSubtext}>Check your connection and try again</Text>
          </View>
        ) : (
          <View style={styles.feedContainer}>
            {filtered.map(ann => {
              const meta = getAnnouncementMeta(ann);
              return (
                <View key={ann.id} style={[styles.card, meta.isUrgent && styles.cardUrgent]}>
                  {meta.isUrgent && <View style={styles.urgentBar} />}
                  <View style={styles.cardHeader}>
                    <View style={[styles.tagBadge, { backgroundColor: meta.tagBg }]}>
                      <Ionicons name={meta.tagIcon as any} size={12} color={meta.tagColor} />
                      <Text style={[styles.tagText, { color: meta.tagColor }]}>{meta.tag}</Text>
                    </View>
                    <Text style={styles.cardTime}>{formatDate(ann.createdAt)}</Text>
                  </View>
                  <Text style={styles.cardTitle}>{ann.title}</Text>
                  <Text style={styles.cardBody} numberOfLines={3}>{ann.body}</Text>
                  {ann.authorName && (
                    <View style={styles.cardFooter}>
                      <View style={styles.authorRow}>
                        <View style={styles.authorIcon}>
                          <Ionicons name="person-circle-outline" size={14} color={Colors.onSurfaceVariant} />
                        </View>
                        <Text style={styles.authorName}>{ann.authorName}</Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
            {filtered.length === 0 && (
              <View style={styles.empty}>
                <Ionicons name="megaphone-outline" size={40} color={Colors.outlineVariant} />
                <Text style={styles.emptyText}>No announcements found</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 12,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  hero: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  filterSection: { paddingVertical: 12 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16,
    backgroundColor: Colors.surfaceCard, borderWidth: 1, borderColor: Colors.borderSubtle,
    borderRadius: 12, paddingHorizontal: 14, height: 44, marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  filterChips: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 7, backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusFull, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterChipTextActive: { color: Colors.onPrimary },
  loadingWrap: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  errorWrap: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  errorText: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  errorSubtext: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  feedContainer: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg, padding: 16,
    borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 1, overflow: 'hidden',
  },
  cardUrgent: { backgroundColor: Colors.accentError + '0A', borderColor: Colors.accentError + '40' },
  urgentBar: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: 4,
    backgroundColor: Colors.accentError,
    borderTopLeftRadius: Colors.radiusLg, borderBottomLeftRadius: Colors.radiusLg,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  tagBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6,
  },
  tagText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.2 },
  cardTime: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  cardTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 6 },
  cardBody: {
    fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant,
    lineHeight: 21, marginBottom: 12,
  },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  authorIcon: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.surfaceContainerHighest,
    alignItems: 'center', justifyContent: 'center',
  },
  authorName: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
