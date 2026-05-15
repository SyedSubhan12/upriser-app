import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, CurriculumSubject, Branch } from '@/lib/api';

const SUBJECT_ICONS: Record<string, { icon: string; color: string }> = {
  mathematics: { icon: 'calculator-outline', color: Colors.tertiary },
  math: { icon: 'calculator-outline', color: Colors.tertiary },
  physics: { icon: 'planet-outline', color: Colors.primary },
  chemistry: { icon: 'flask-outline', color: Colors.accentError },
  biology: { icon: 'leaf-outline', color: Colors.secondary },
  economics: { icon: 'trending-up-outline', color: Colors.accentWarning },
  accounting: { icon: 'cash-outline', color: Colors.accentSuccess },
  'computer science': { icon: 'code-slash-outline', color: Colors.primary },
  computer: { icon: 'code-slash-outline', color: Colors.primary },
  business: { icon: 'briefcase-outline', color: Colors.tertiary },
  history: { icon: 'time-outline', color: Colors.accentWarning },
  geography: { icon: 'earth-outline', color: Colors.secondary },
  english: { icon: 'book-outline', color: Colors.primary },
  literature: { icon: 'library-outline', color: Colors.tertiary },
  art: { icon: 'color-palette-outline', color: Colors.accentError },
  music: { icon: 'musical-notes-outline', color: Colors.secondary },
  psychology: { icon: 'happy-outline', color: Colors.tertiary },
  sociology: { icon: 'people-outline', color: Colors.secondary },
  default: { icon: 'school-outline', color: Colors.primary },
};

function getSubjectMeta(name: string) {
  const lower = (name || '').toLowerCase();
  for (const key of Object.keys(SUBJECT_ICONS)) {
    if (key !== 'default' && lower.includes(key)) return SUBJECT_ICONS[key];
  }
  return SUBJECT_ICONS.default;
}

export default function SubjectsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { qualId, qualName, boardKey } = useLocalSearchParams<{ qualId: string; qualName?: string; boardKey?: string }>();
  const [search, setSearch] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);

  const { data: branches = [] } = useQuery<Branch[]>({
    queryKey: ['curriculum-branches', qualId],
    queryFn: () => api.get<Branch[]>(`/api/curriculum/qualifications/${qualId}/branches`),
    staleTime: 10 * 60 * 1000,
    enabled: !!qualId,
  });

  const { data: subjects = [], isLoading, isError, refetch } = useQuery<CurriculumSubject[]>({
    queryKey: ['curriculum-subjects', qualId, selectedBranch],
    queryFn: () => {
      const url = selectedBranch
        ? `/api/curriculum/qualifications/${qualId}/subjects?branchId=${selectedBranch}`
        : `/api/curriculum/qualifications/${qualId}/subjects`;
      return api.get<CurriculumSubject[]>(url);
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!qualId,
  });

  const filtered = subjects.filter(s =>
    !search || (s.subjectName || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.subjectCode || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {qualName || 'Subjects'}
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{qualName || 'Subjects'}</Text>
          <Text style={styles.heroSubtitle}>{filtered.length} subject{filtered.length !== 1 ? 's' : ''} available</Text>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Colors.outline} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search subjects..."
            placeholderTextColor={Colors.outlineVariant}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={Colors.outline} />
            </TouchableOpacity>
          )}
        </View>

        {branches.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.branchChips}
          >
            <TouchableOpacity
              style={[styles.branchChip, !selectedBranch && styles.branchChipActive]}
              onPress={() => setSelectedBranch(null)}
            >
              <Text style={[styles.branchChipText, !selectedBranch && styles.branchChipTextActive]}>All</Text>
            </TouchableOpacity>
            {branches.map(b => (
              <TouchableOpacity
                key={b.id}
                style={[styles.branchChip, selectedBranch === b.id && styles.branchChipActive]}
                onPress={() => setSelectedBranch(selectedBranch === b.id ? null : b.id)}
              >
                <Text style={[styles.branchChipText, selectedBranch === b.id && styles.branchChipTextActive]}>
                  {b.displayName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Subjects</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Ionicons name="refresh-outline" size={14} color={Colors.onPrimary} />
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>{search ? 'No Matching Subjects' : 'No Subjects Found'}</Text>
            <Text style={styles.emptyDesc}>
              {search ? 'Try a different search term.' : 'Subjects will appear here once configured.'}
            </Text>
          </View>
        ) : (
          <View style={styles.subjectGrid}>
            {filtered.map(subject => {
              const { icon, color } = getSubjectMeta(subject.subjectName);
              return (
                <TouchableOpacity
                  key={subject.id}
                  style={styles.subjectCard}
                  activeOpacity={0.82}
                  onPress={() => router.push(`/curriculum/subject/${subject.id}?subjectName=${encodeURIComponent(subject.subjectName)}&boardKey=${boardKey || ''}`)}
                >
                  <View style={[styles.subjectIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon as any} size={24} color={color} />
                  </View>
                  {subject.subjectCode && (
                    <View style={styles.codeBadge}>
                      <Text style={styles.codeBadgeText}>{subject.subjectCode}</Text>
                    </View>
                  )}
                  <Text style={styles.subjectName} numberOfLines={2}>{subject.subjectName}</Text>
                  {subject.versionTag && (
                    <Text style={styles.versionTag}>{subject.versionTag}</Text>
                  )}
                  <View style={[styles.viewBtn, { backgroundColor: color + '12' }]}>
                    <Text style={[styles.viewBtnText, { color }]}>View</Text>
                    <Ionicons name="arrow-forward" size={12} color={color} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  iconBtn: { width: 44 },
  hero: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  heroTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 2 },
  heroSubtitle: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginHorizontal: 16,
    marginBottom: 12,
    marginTop: 4,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  branchChips: { paddingHorizontal: 16, gap: 8, marginBottom: 14 },
  branchChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: Colors.radiusFull,
  },
  branchChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  branchChipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  branchChipTextActive: { color: Colors.onPrimary },
  subjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 24,
  },
  subjectCard: {
    width: '47%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  subjectIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  codeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.borderSubtle,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Colors.radiusFull,
    marginBottom: 6,
  },
  codeBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, letterSpacing: 0.3 },
  subjectName: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    marginBottom: 4,
    lineHeight: 20,
  },
  versionTag: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.outlineVariant,
    marginBottom: 8,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: Colors.radiusFull,
    marginTop: 6,
  },
  viewBtnText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold' },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Colors.radiusFull,
    marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
