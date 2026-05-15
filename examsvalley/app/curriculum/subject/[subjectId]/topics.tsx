import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { curriculumApi, Topic } from '@/lib/api';
import { CurriculumBreadcrumb } from '@/components/curriculum/CurriculumBreadcrumb';

export default function TopicsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { subjectId, subjectName, qualName, boardKey } = useLocalSearchParams<{
    subjectId: string; subjectName?: string; qualName?: string; boardKey?: string;
  }>();

  const { data: topics = [], isLoading, isError, refetch } = useQuery<Topic[]>({
    queryKey: ['curriculum-topics', subjectId],
    queryFn: () => curriculumApi.getTopics(subjectId),
    staleTime: 10 * 60 * 1000,
    enabled: !!subjectId,
  });

  const rootTopics = topics.filter(t => !t.parentId).sort((a, b) => a.order - b.order);
  const childTopics = (parentId: string) =>
    topics.filter(t => t.parentId === parentId).sort((a, b) => a.order - b.order);

  const breadcrumbItems = [
    ...(qualName ? [{ label: qualName, onPress: () => router.back() }] : []),
    { label: subjectName || 'Subject', onPress: () => router.back() },
    { label: 'Topics' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Topics</Text>
        <View style={styles.iconBtn} />
      </View>

      <CurriculumBreadcrumb items={breadcrumbItems} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroSubject}>{subjectName || 'Subject'}</Text>
          <Text style={styles.heroTitle}>Syllabus Topics</Text>
          {rootTopics.length > 0 && (
            <View style={styles.statsBadge}>
              <Ionicons name="list-outline" size={13} color={Colors.primary} />
              <Text style={styles.statsText}>{rootTopics.length} topics · {topics.length} total</Text>
            </View>
          )}
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
        ) : isError ? (
          <View style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>Couldn't Load Topics</Text>
            <Text style={styles.emptyDesc}>Check your connection and try again.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : rootTopics.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="list-outline" size={48} color={Colors.outlineVariant} />
            <Text style={styles.emptyTitle}>No Topics Yet</Text>
            <Text style={styles.emptyDesc}>Syllabus topics for this subject will appear here once added.</Text>
          </View>
        ) : (
          <View style={styles.topicList}>
            {rootTopics.map((topic, idx) => {
              const children = childTopics(topic.id);
              return (
                <View key={topic.id} style={styles.topicCard}>
                  <View style={styles.topicHeader}>
                    <View style={styles.topicNumberBadge}>
                      <Text style={styles.topicNumber}>{idx + 1}</Text>
                    </View>
                    <View style={styles.topicHeaderInfo}>
                      <Text style={styles.topicName}>{topic.name}</Text>
                      {children.length > 0 && (
                        <View style={styles.childCountBadge}>
                          <Text style={styles.childCountText}>{children.length} subtopics</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {topic.description ? (
                    <Text style={styles.topicDesc}>{topic.description}</Text>
                  ) : null}

                  {children.length > 0 && (
                    <View style={styles.childList}>
                      {children.map((child, cIdx) => (
                        <View key={child.id} style={styles.childRow}>
                          <View style={styles.childBullet}>
                            <Text style={styles.childBulletText}>{idx + 1}.{cIdx + 1}</Text>
                          </View>
                          <View style={styles.childInfo}>
                            <Text style={styles.childName}>{child.name}</Text>
                            {child.description ? (
                              <Text style={styles.childDesc} numberOfLines={2}>{child.description}</Text>
                            ) : null}
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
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
  hero: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },
  heroSubject: {
    fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2,
  },
  heroTitle: { fontSize: 22, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 8 },
  statsBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    backgroundColor: Colors.primary + '10', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  statsText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  topicList: { paddingHorizontal: 16, gap: 10, marginBottom: 24 },
  topicCard: {
    backgroundColor: Colors.surfaceCard, borderRadius: Colors.radiusLg, padding: 16,
    borderWidth: 1, borderColor: Colors.borderSubtle,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  topicHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 6 },
  topicNumberBadge: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.primary + '15',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  topicNumber: { fontSize: 14, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  topicHeaderInfo: { flex: 1 },
  topicName: { fontSize: 15, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, lineHeight: 22 },
  childCountBadge: {
    alignSelf: 'flex-start', marginTop: 3, backgroundColor: Colors.surfaceContainerLow,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: Colors.radiusFull,
  },
  childCountText: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  topicDesc: {
    fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary,
    lineHeight: 19, marginBottom: 10,
  },
  childList: { gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  childRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  childBullet: {
    backgroundColor: Colors.surfaceContainerLow,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, flexShrink: 0,
  },
  childBulletText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textSecondary },
  childInfo: { flex: 1 },
  childName: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary },
  childDesc: {
    fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary,
    lineHeight: 17, marginTop: 2,
  },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary },
  emptyDesc: { fontSize: 14, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: Colors.radiusFull, marginTop: 8,
  },
  retryBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onPrimary },
});
