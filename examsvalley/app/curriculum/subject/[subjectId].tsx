import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { Colors } from '@/constants/colors';
import { curriculumApi, ResourceCategory } from '@/lib/api';
import { CurriculumBreadcrumb } from '@/components/curriculum/CurriculumBreadcrumb';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const FILE_TYPE_COLORS: Record<string, string> = {
  qp: Colors.primary,
  ms: Colors.secondary,
  gt: Colors.accentWarning,
  er: Colors.tertiary,
  in: Colors.accentError,
  ir: Colors.accentError,
  other: Colors.outlineVariant,
};

const FILE_TYPE_LABELS: Record<string, string> = {
  qp: 'Question Paper',
  ms: 'Mark Scheme',
  gt: 'Grade Threshold',
  er: "Examiner's Report",
  in: 'Insert',
  ir: 'Insert (Reading)',
  other: 'Other',
};

const RESOURCE_ICONS: Record<string, IoniconsName> = {
  past_papers: 'document-text-outline',
  'past-papers': 'document-text-outline',
  notes: 'book-outline',
  'mark-schemes': 'checkmark-circle-outline',
  mark_schemes: 'checkmark-circle-outline',
  'grade-thresholds': 'bar-chart-outline',
  grade_thresholds: 'bar-chart-outline',
  'examiner-reports': 'clipboard-outline',
  examiner_reports: 'clipboard-outline',
  books: 'library-outline',
  syllabus: 'list-outline',
};

function getResourceIcon(key: string): IoniconsName {
  const lower = (key || '').toLowerCase();
  if (RESOURCE_ICONS[lower]) return RESOURCE_ICONS[lower];
  if (lower.includes('paper')) return 'document-text-outline';
  if (lower.includes('mark') || lower.includes('scheme')) return 'checkmark-circle-outline';
  if (lower.includes('grade') || lower.includes('threshold')) return 'bar-chart-outline';
  if (lower.includes('examiner') || lower.includes('report')) return 'clipboard-outline';
  if (lower.includes('note')) return 'book-outline';
  if (lower.includes('book') || lower.includes('syllabus')) return 'library-outline';
  return 'folder-open-outline';
}

const RESOURCE_COLORS = [Colors.primary, Colors.secondary, Colors.tertiary, Colors.accentWarning, Colors.accentError];

function getCategoryDescription(key: string): string {
  const lower = (key || '').toLowerCase();
  if (lower.includes('past') || lower.includes('paper')) return 'Question papers with insert files';
  if (lower.includes('mark') || lower.includes('scheme')) return 'Official marking schemes';
  if (lower.includes('grade') || lower.includes('threshold')) return 'Grade boundary tables';
  if (lower.includes('examiner') || lower.includes('report')) return 'Examiner feedback reports';
  if (lower.includes('note')) return 'Study notes and revision materials';
  if (lower.includes('syllabus')) return 'Official syllabus documents';
  if (lower.includes('insert')) return 'Reading passage inserts';
  return 'Browse available resources';
}

export default function SubjectHubScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subjectId, subjectName, qualName, boardKey } = useLocalSearchParams<{
    subjectId: string;
    subjectName?: string;
    qualName?: string;
    boardKey?: string;
  }>();

  const { data: categories = [], isLoading, isError, refetch } = useQuery<ResourceCategory[]>({
    queryKey: ['resource-categories'],
    queryFn: curriculumApi.getResourceCategories,
    staleTime: 30 * 60 * 1000,
  });

  const breadcrumbItems = [
    ...(qualName ? [{ label: qualName, onPress: () => router.back() }] : []),
    { label: subjectName || 'Subject' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{subjectName || 'Subject'}</Text>
        <View style={styles.iconBtn} />
      </View>

      <CurriculumBreadcrumb items={breadcrumbItems} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.heroRow}>
          <View style={styles.heroInfo}>
            <Text style={styles.heroTitle}>{subjectName || 'Subject'}</Text>
            {qualName ? <Text style={styles.heroQual}>{qualName}</Text> : null}
          </View>
        </View>

        <TouchableOpacity
          style={styles.topicsCard}
          activeOpacity={0.82}
          onPress={() => router.push(
            `/curriculum/subject/${subjectId}/topics?subjectName=${encodeURIComponent(subjectName || '')}&qualName=${encodeURIComponent(qualName || '')}&boardKey=${boardKey || ''}`
          )}
        >
          <View style={styles.topicsIconWrap}>
            <Ionicons name="list-outline" size={26} color={Colors.tertiary} />
          </View>
          <View style={styles.topicsInfo}>
            <Text style={styles.topicsLabel}>Syllabus Topics</Text>
            <Text style={styles.topicsDesc}>Browse all topics and subtopics</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.outlineVariant} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Resources</Text>
          <Text style={styles.sectionSubtitle}>Tap a category to browse files</Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Resources</Text>
            <Text style={styles.emptyDesc}>Check your connection and try again.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : categories.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Resources Yet</Text>
            <Text style={styles.emptyDesc}>Resources for this subject will appear here once uploaded.</Text>
          </View>
        ) : (
          <View style={styles.categoryList}>
            {categories.map((cat, idx) => {
              const color = RESOURCE_COLORS[idx % RESOURCE_COLORS.length];
              const icon = getResourceIcon(cat.resourceKey);
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryCard}
                  activeOpacity={0.82}
                  onPress={() => router.push(
                    `/curriculum/subject/${subjectId}/${cat.resourceKey}?catName=${encodeURIComponent(cat.displayName)}&subjectName=${encodeURIComponent(subjectName || '')}&qualName=${encodeURIComponent(qualName || '')}&boardKey=${boardKey || ''}`
                  )}
                >
                  <View style={[styles.categoryIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon} size={26} color={color} />
                  </View>
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryName}>{cat.displayName}</Text>
                    <Text style={styles.categoryDesc}>{getCategoryDescription(cat.resourceKey)}</Text>
                  </View>
                  <View style={[styles.goBtn, { backgroundColor: color + '12' }]}>
                    <Ionicons name="chevron-forward" size={18} color={color} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.fileTypesGuide}>
          <Text style={styles.fileTypesTitle}>File Types Guide</Text>
          <View style={styles.fileTypesList}>
            {Object.entries(FILE_TYPE_LABELS).map(([key, label]) => (
              <View key={key} style={styles.fileTypeRow}>
                <View style={[styles.fileTypeBadge, { backgroundColor: (FILE_TYPE_COLORS[key] || Colors.outlineVariant) + '18' }]}>
                  <Text style={[styles.fileTypeBadgeText, { color: FILE_TYPE_COLORS[key] || Colors.outlineVariant }]}>
                    {key.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.fileTypeLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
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
  heroRow: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 8 },
  heroInfo: { flex: 1 },
  heroTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 2 },
  heroQual: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  topicsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 10,
    backgroundColor: Colors.tertiary + '0F',
    borderRadius: Colors.radiusLg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.tertiary + '30',
    gap: 12,
  },
  topicsIconWrap: {
    width: 46, height: 46, borderRadius: 12,
    backgroundColor: Colors.tertiary + '18', alignItems: 'center', justifyContent: 'center',
  },
  topicsInfo: { flex: 1 },
  topicsLabel: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  topicsDesc: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  sectionHeader: { paddingHorizontal: 16, marginTop: 6, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  sectionSubtitle: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 1 },
  categoryList: { paddingHorizontal: 16, gap: 10, marginBottom: 24 },
  categoryCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg,
    padding: 16, borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2, gap: 14,
  },
  categoryIconWrap: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryInfo: { flex: 1 },
  categoryName: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  categoryDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  goBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fileTypesGuide: {
    marginHorizontal: 16, marginBottom: 24,
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg,
    padding: 16, borderWidth: 1, borderColor: Colors.borderSubtle,
  },
  fileTypesTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 12 },
  fileTypesList: { gap: 8 },
  fileTypeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fileTypeBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, minWidth: 36, alignItems: 'center',
  },
  fileTypeBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.3 },
  fileTypeLabel: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: Colors.radiusFull, marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
