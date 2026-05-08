import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

const FILTERS = ['All Updates', 'Important', 'My Classes', 'General School'];

const ANNOUNCEMENTS = [
  {
    id: '1',
    type: 'urgent',
    tag: 'Urgent',
    tagIcon: 'alert-circle',
    tagColor: Colors.accentError,
    tagBg: Colors.accentError + '18',
    borderColor: Colors.accentError,
    title: 'Campus Closure Notice: Inclement Weather',
    body: 'Due to severe weather conditions forecasted for this afternoon, the main campus will close early at 2:00 PM. All scheduled exams after this time are postponed. Please check your portals for rescheduled dates.',
    time: 'Today, 08:30 AM',
    author: 'Administration',
    authorIcon: 'business-outline',
  },
  {
    id: '2',
    type: 'class',
    tag: 'Class Update',
    tagIcon: 'school-outline',
    tagColor: Colors.secondary,
    tagBg: Colors.secondary + '18',
    borderColor: Colors.borderSubtle,
    title: 'Advanced Calculus: Midterm Resources Posted',
    body: 'I have uploaded the practice problem sets and the formula sheet you will be provided during the midterm exam next Tuesday. Please review them thoroughly.',
    time: 'Yesterday',
    author: 'Prof. E. Smith',
    authorIcon: 'person-circle-outline',
    action: 'View Files',
  },
  {
    id: '3',
    type: 'event',
    tag: 'Event',
    tagIcon: 'calendar-outline',
    tagColor: Colors.primary,
    tagBg: Colors.primary + '18',
    borderColor: Colors.borderSubtle,
    title: 'Annual Science Fair Registration',
    body: 'Registration for the Annual Science Fair is now open. Submit your project proposal by November 1st. Projects will be judged on innovation, methodology, and presentation.',
    time: '2 days ago',
    author: 'Science Dept.',
    authorIcon: 'flask-outline',
    action: 'Register Now',
  },
  {
    id: '4',
    type: 'general',
    tag: 'General',
    tagIcon: 'megaphone-outline',
    tagColor: Colors.onSurfaceVariant,
    tagBg: Colors.surfaceContainerLow,
    borderColor: Colors.borderSubtle,
    title: 'Library Extended Hours During Exam Week',
    body: 'The main library will be open 24/7 from November 10–17 to support students during the mid-semester examination period. Study pods can be reserved online.',
    time: '3 days ago',
    author: 'Library Services',
    authorIcon: 'book-outline',
  },
  {
    id: '5',
    type: 'class',
    tag: 'Class Update',
    tagIcon: 'school-outline',
    tagColor: Colors.secondary,
    tagBg: Colors.secondary + '18',
    borderColor: Colors.borderSubtle,
    title: 'Biology Lab Session: Rescheduled',
    body: 'The lab session originally scheduled for Thursday has been moved to Friday at 2:00 PM in Lab C. Please bring your safety goggles.',
    time: '4 days ago',
    author: 'Dr. A. Patel',
    authorIcon: 'person-circle-outline',
  },
];

export default function AnnouncementsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All Updates');

  const filtered = ANNOUNCEMENTS.filter(a => {
    const matchSearch = !search || a.title.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      activeFilter === 'All Updates' ||
      (activeFilter === 'Important' && a.type === 'urgent') ||
      (activeFilter === 'My Classes' && a.type === 'class') ||
      (activeFilter === 'General School' && (a.type === 'general' || a.type === 'event'));
    return matchSearch && matchFilter;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Announcements</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 34 : 100 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Announcements</Text>
          <Text style={styles.heroSubtitle}>Stay updated with school and class news.</Text>
        </View>

        {/* Search + Filters */}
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

        {/* Announcements */}
        <View style={styles.feedContainer}>
          {filtered.map(ann => (
            <View key={ann.id} style={[styles.card, ann.type === 'urgent' && styles.cardUrgent]}>
              {ann.type === 'urgent' && <View style={styles.urgentBar} />}
              <View style={styles.cardHeader}>
                <View style={[styles.tagBadge, { backgroundColor: ann.tagBg }]}>
                  <Ionicons name={ann.tagIcon as any} size={12} color={ann.tagColor} />
                  <Text style={[styles.tagText, { color: ann.tagColor }]}>{ann.tag}</Text>
                </View>
                <Text style={styles.cardTime}>{ann.time}</Text>
              </View>
              <Text style={styles.cardTitle}>{ann.title}</Text>
              <Text style={styles.cardBody} numberOfLines={3}>{ann.body}</Text>
              <View style={styles.cardFooter}>
                <View style={styles.authorRow}>
                  <View style={styles.authorIcon}>
                    <Ionicons name={ann.authorIcon as any} size={14} color={Colors.onSurfaceVariant} />
                  </View>
                  <Text style={styles.authorName}>{ann.author}</Text>
                </View>
                {ann.action && (
                  <TouchableOpacity style={styles.actionBtn}>
                    <Text style={styles.actionBtnText}>{ann.action}</Text>
                    <Ionicons name="arrow-forward" size={14} color={Colors.primary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
          {filtered.length === 0 && (
            <View style={styles.empty}>
              <Ionicons name="megaphone-outline" size={40} color={Colors.outlineVariant} />
              <Text style={styles.emptyText}>No announcements found</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  hero: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  filterSection: { paddingVertical: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  filterChips: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusFull,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  filterChipActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  filterChipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  filterChipTextActive: { color: Colors.onPrimary },
  feedContainer: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
    overflow: 'hidden',
  },
  cardUrgent: {
    backgroundColor: Colors.accentError + '0A',
    borderColor: Colors.accentError + '40',
  },
  urgentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.accentError,
    borderTopLeftRadius: Colors.radiusLg,
    borderBottomLeftRadius: Colors.radiusLg,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.2 },
  cardTime: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  cardTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.onSurface, marginBottom: 6 },
  cardBody: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurfaceVariant,
    lineHeight: 21,
    marginBottom: 12,
  },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  authorIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorName: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurfaceVariant },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionBtnText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
});
