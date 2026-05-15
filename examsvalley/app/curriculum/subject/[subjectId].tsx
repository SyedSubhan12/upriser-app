import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, ResourceCategory, Topic } from '@/lib/api';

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
  er: 'Examiner Report',
  in: 'Insert',
  ir: 'Insert (Reading)',
  other: 'Other',
};

const RESOURCE_ICONS: Record<string, string> = {
  'past-papers': 'document-text-outline',
  'past_papers': 'document-text-outline',
  'notes': 'book-outline',
  'mark-schemes': 'checkmark-circle-outline',
  'grade-thresholds': 'bar-chart-outline',
  'examiner-reports': 'clipboard-outline',
  'default': 'folder-outline',
};

function getResourceIcon(key: string): string {
  const lower = (key || '').toLowerCase();
  for (const k of Object.keys(RESOURCE_ICONS)) {
    if (k !== 'default' && lower.includes(k.replace('-', ''))) return RESOURCE_ICONS[k];
  }
  return RESOURCE_ICONS.default;
}

const RESOURCE_COLORS = [Colors.primary, Colors.secondary, Colors.tertiary, Colors.accentWarning, Colors.accentError];

export default function SubjectHubScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subjectId, subjectName } = useLocalSearchParams<{ subjectId: string; subjectName?: string }>();
  const [activeTab, setActiveTab] = useState<'resources' | 'topics'>('resources');

  const { data: categories = [], isLoading: catsLoading } = useQuery<ResourceCategory[]>({
    queryKey: ['resource-categories'],
    queryFn: () => api.get<ResourceCategory[]>('/api/curriculum/resource-categories'),
    staleTime: 30 * 60 * 1000,
  });

  const { data: topics = [], isLoading: topicsLoading } = useQuery<Topic[]>({
    queryKey: ['curriculum-topics', subjectId],
    queryFn: () => api.get<Topic[]>(`/api/curriculum/topics?subjectId=${subjectId}`),
    staleTime: 10 * 60 * 1000,
    enabled: activeTab === 'topics' && !!subjectId,
  });

  const rootTopics = topics.filter(t => !t.parentId);
  const childTopics = (parentId: string) => topics.filter(t => t.parentId === parentId);

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {subjectName || 'Subject'}
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.tabToggle}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'resources' && styles.tabBtnActive]}
          onPress={() => setActiveTab('resources')}
        >
          <Ionicons
            name="folder-open-outline"
            size={16}
            color={activeTab === 'resources' ? Colors.onPrimary : Colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'resources' && styles.tabBtnTextActive]}>
            Resources
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'topics' && styles.tabBtnActive]}
          onPress={() => setActiveTab('topics')}
        >
          <Ionicons
            name="list-outline"
            size={16}
            color={activeTab === 'topics' ? Colors.onPrimary : Colors.textSecondary}
          />
          <Text style={[styles.tabBtnText, activeTab === 'topics' && styles.tabBtnTextActive]}>
            Topics
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {activeTab === 'resources' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Browse by Category</Text>
            </View>

            {catsLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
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
                        `/curriculum/browse/${subjectId}/${cat.resourceKey}?catName=${encodeURIComponent(cat.displayName)}&subjectName=${encodeURIComponent(subjectName || '')}`
                      )}
                    >
                      <View style={[styles.categoryIconWrap, { backgroundColor: color + '15' }]}>
                        <Ionicons name={icon as any} size={26} color={color} />
                      </View>
                      <View style={styles.categoryInfo}>
                        <Text style={styles.categoryName}>{cat.displayName}</Text>
                        <Text style={styles.categoryDesc}>
                          {getCategoryDescription(cat.resourceKey)}
                        </Text>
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
          </>
        )}

        {activeTab === 'topics' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Syllabus Topics</Text>
            </View>

            {topicsLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
            ) : rootTopics.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="list-outline" size={48} color={Colors.outlineVariant} />
                <Text style={styles.emptyTitle}>No Topics Yet</Text>
                <Text style={styles.emptyDesc}>Topics for this subject will appear here once added.</Text>
              </View>
            ) : (
              <View style={styles.topicList}>
                {rootTopics.map((topic, idx) => {
                  const children = childTopics(topic.id);
                  return (
                    <View key={topic.id} style={styles.topicGroup}>
                      <View style={styles.topicGroupHeader}>
                        <View style={[styles.topicNumber, { backgroundColor: Colors.primary + '15' }]}>
                          <Text style={styles.topicNumberText}>{idx + 1}</Text>
                        </View>
                        <Text style={styles.topicGroupName}>{topic.name}</Text>
                      </View>
                      {topic.description ? (
                        <Text style={styles.topicDesc}>{topic.description}</Text>
                      ) : null}
                      {children.length > 0 && (
                        <View style={styles.subTopics}>
                          {children.map(child => (
                            <View key={child.id} style={styles.subTopicRow}>
                              <View style={styles.subTopicDot} />
                              <Text style={styles.subTopicName}>{child.name}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function getCategoryDescription(key: string): string {
  const lower = (key || '').toLowerCase();
  if (lower.includes('past') || lower.includes('paper')) return 'Question papers with insert files';
  if (lower.includes('mark') || lower.includes('scheme')) return 'Official marking schemes';
  if (lower.includes('grade') || lower.includes('threshold')) return 'Grade boundary tables';
  if (lower.includes('examiner') || lower.includes('report')) return 'Examiner feedback reports';
  if (lower.includes('note')) return 'Study notes and revision materials';
  if (lower.includes('insert')) return 'Reading passage inserts';
  return 'Browse available resources';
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
    fontSize: 17,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  iconBtn: { width: 44 },
  tabToggle: {
    flexDirection: 'row',
    padding: 4,
    backgroundColor: Colors.surfaceContainerLow,
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: Colors.radiusMd,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tabBtnActive: { backgroundColor: Colors.primary },
  tabBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.onPrimary },
  sectionHeader: { paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  categoryList: { paddingHorizontal: 16, gap: 10, marginBottom: 24 },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 14,
  },
  categoryIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryInfo: { flex: 1 },
  categoryName: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  categoryDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  goBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fileTypesGuide: {
    marginHorizontal: 16,
    marginBottom: 24,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  fileTypesTitle: { fontSize: 14, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 12 },
  fileTypesList: { gap: 8 },
  fileTypeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fileTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    minWidth: 36,
    alignItems: 'center',
  },
  fileTypeBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', letterSpacing: 0.3 },
  fileTypeLabel: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  topicList: { paddingHorizontal: 16, gap: 12, marginBottom: 24 },
  topicGroup: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  topicGroupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  topicNumber: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicNumberText: { fontSize: 14, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  topicGroupName: { flex: 1, fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  topicDesc: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 10,
  },
  subTopics: { gap: 6, marginTop: 8 },
  subTopicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 12,
  },
  subTopicDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.outlineVariant,
  },
  subTopicName: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
