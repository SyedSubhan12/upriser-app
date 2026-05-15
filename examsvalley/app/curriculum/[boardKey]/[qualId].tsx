import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform,
  ActivityIndicator, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { Colors } from '@/constants/colors';
import { curriculumApi, CurriculumSubject, Branch } from '@/lib/api';
import { CurriculumBreadcrumb } from '@/components/curriculum/CurriculumBreadcrumb';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const SUBJECT_ICONS: Record<string, IoniconsName> = {
  mathematics: 'calculator-outline',
  math: 'calculator-outline',
  physics: 'planet-outline',
  chemistry: 'flask-outline',
  biology: 'leaf-outline',
  economics: 'trending-up-outline',
  accounting: 'cash-outline',
  computer: 'code-slash-outline',
  business: 'briefcase-outline',
  history: 'time-outline',
  geography: 'earth-outline',
  english: 'book-outline',
  literature: 'library-outline',
  art: 'color-palette-outline',
  music: 'musical-notes-outline',
  psychology: 'happy-outline',
  sociology: 'people-outline',
};

const SUBJECT_COLORS: Record<string, string> = {
  mathematics: Colors.tertiary,
  math: Colors.tertiary,
  physics: Colors.primary,
  chemistry: Colors.accentError,
  biology: Colors.secondary,
  economics: Colors.accentWarning,
  accounting: Colors.accentSuccess,
  computer: Colors.primary,
  business: Colors.tertiary,
  history: Colors.accentWarning,
  geography: Colors.secondary,
  english: Colors.primary,
  literature: Colors.tertiary,
  art: Colors.accentError,
  music: Colors.secondary,
  psychology: Colors.tertiary,
  sociology: Colors.secondary,
};

function getSubjectMeta(name: string): { icon: IoniconsName; color: string } {
  const lower = (name || '').toLowerCase();
  for (const key of Object.keys(SUBJECT_ICONS)) {
    if (lower.includes(key)) return { icon: SUBJECT_ICONS[key], color: SUBJECT_COLORS[key] || Colors.primary };
  }
  return { icon: 'school-outline', color: Colors.primary };
}

export default function SubjectsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { boardKey, qualId, qualName, boardName } = useLocalSearchParams<{
    boardKey: string; qualId: string; qualName?: string; boardName?: string;
  }>();
  const [search, setSearch] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);

  const { data: branches = [] } = useQuery<Branch[]>({
    queryKey: ['curriculum-branches', qualId],
    queryFn: () => curriculumApi.getBranches(qualId),
    staleTime: 10 * 60 * 1000,
    enabled: !!qualId,
  });

  const { data: subjects = [], isLoading, isError, refetch } = useQuery<CurriculumSubject[]>({
    queryKey: ['curriculum-subjects', qualId, selectedBranch],
    queryFn: () => curriculumApi.getSubjects(qualId, selectedBranch ?? undefined),
    staleTime: 5 * 60 * 1000,
    enabled: !!qualId,
  });

  const filtered = subjects.filter(s =>
    !search ||
    (s.subjectName || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.subjectCode || '').toLowerCase().includes(search.toLowerCase())
  );

  const breadcrumbItems = [
    { label: boardName || boardKey?.toUpperCase() || 'Board', onPress: () => router.back() },
    { label: qualName || 'Subjects' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{qualName || 'Subjects'}</Text>
        <View style={styles.iconBtn} />
      </View>

      <CurriculumBreadcrumb items={breadcrumbItems} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.topRow}>
          <Text style={styles.countText}>{filtered.length} subject{filtered.length !== 1 ? 's' : ''}</Text>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={Colors.outline} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search subjects or codes..."
            placeholderTextColor={Colors.outlineVariant}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={17} color={Colors.outline} />
            </TouchableOpacity>
          )}
        </View>

        {branches.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.branchChips}>
            <TouchableOpacity
              style={[styles.chip, !selectedBranch && styles.chipActive]}
              onPress={() => setSelectedBranch(null)}
            >
              <Text style={[styles.chipText, !selectedBranch && styles.chipTextActive]}>All</Text>
            </TouchableOpacity>
            {branches.map(b => (
              <TouchableOpacity
                key={b.id}
                style={[styles.chip, selectedBranch === b.id && styles.chipActive]}
                onPress={() => setSelectedBranch(selectedBranch === b.id ? null : b.id)}
              >
                <Text style={[styles.chipText, selectedBranch === b.id && styles.chipTextActive]}>
                  {b.displayName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 48 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Subjects</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>{search ? 'No Matching Subjects' : 'No Subjects Found'}</Text>
            <Text style={styles.emptyDesc}>{search ? 'Try a different search term.' : 'No subjects available for this qualification.'}</Text>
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
                  onPress={() => router.push(
                    `/curriculum/subject/${subject.id}?subjectName=${encodeURIComponent(subject.subjectName)}&boardKey=${boardKey || ''}&qualName=${encodeURIComponent(qualName || '')}`
                  )}
                >
                  <View style={[styles.subjectIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon} size={24} color={color} />
                  </View>
                  {subject.subjectCode && (
                    <View style={styles.codeBadge}>
                      <Text style={styles.codeBadgeText}>{subject.subjectCode}</Text>
                    </View>
                  )}
                  <Text style={styles.subjectName} numberOfLines={2}>{subject.subjectName}</Text>
                  {subject.versionTag ? (
                    <Text style={styles.versionTag}>{subject.versionTag}</Text>
                  ) : null}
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
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 12,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, textAlign: 'center' },
  iconBtn: { width: 44 },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  countText: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceCard,
    borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: 12,
    paddingHorizontal: 12, height: 44, marginHorizontal: 16, marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.onSurface },
  branchChips: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, backgroundColor: Colors.surfaceCard,
    borderWidth: 1, borderColor: Colors.borderSubtle, borderRadius: Colors.radiusFull,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  chipTextActive: { color: Colors.onPrimary },
  subjectGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10, marginBottom: 24,
  },
  subjectCard: {
    width: '47%', backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg,
    padding: 14, borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04,
    shadowRadius: 6, elevation: 2,
  },
  subjectIconWrap: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  codeBadge: {
    alignSelf: 'flex-start', backgroundColor: Colors.borderSubtle,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: Colors.radiusFull, marginBottom: 6,
  },
  codeBadgeText: { fontSize: 10, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary, letterSpacing: 0.3 },
  subjectName: { fontSize: 13, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 4, lineHeight: 19 },
  versionTag: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.outlineVariant, marginBottom: 8 },
  viewBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 6, borderRadius: Colors.radiusFull, marginTop: 6,
  },
  viewBtnText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold' },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: Colors.radiusFull, marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
