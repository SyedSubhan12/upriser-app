import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, Subject, Material } from '@/lib/api';

const SUBJECT_ICONS: Record<string, { icon: string; color: string }> = {
  mathematics: { icon: 'calculator-outline', color: Colors.tertiary },
  physics: { icon: 'planet-outline', color: Colors.primary },
  chemistry: { icon: 'flask-outline', color: Colors.accentError },
  biology: { icon: 'leaf-outline', color: Colors.secondary },
  economics: { icon: 'trending-up-outline', color: Colors.accentWarning },
  accounting: { icon: 'cash-outline', color: Colors.accentSuccess },
  'computer science': { icon: 'code-slash-outline', color: Colors.primary },
  'business studies': { icon: 'briefcase-outline', color: Colors.tertiary },
  history: { icon: 'time-outline', color: Colors.accentWarning },
  geography: { icon: 'earth-outline', color: Colors.secondary },
  english: { icon: 'book-outline', color: Colors.primary },
  literature: { icon: 'library-outline', color: Colors.tertiary },
  art: { icon: 'color-palette-outline', color: Colors.accentError },
  music: { icon: 'musical-notes-outline', color: Colors.secondary },
  default: { icon: 'school-outline', color: Colors.primary },
};

function getSubjectMeta(name: string) {
  const lower = (name || '').toLowerCase();
  for (const key of Object.keys(SUBJECT_ICONS)) {
    if (lower.includes(key)) return SUBJECT_ICONS[key];
  }
  return SUBJECT_ICONS.default;
}

function getMaterialIcon(type?: string) {
  const t = (type || '').toLowerCase();
  if (t.includes('video') || t.includes('mp4')) return { icon: 'videocam-outline', color: Colors.secondary };
  if (t.includes('doc') || t.includes('word')) return { icon: 'document-text-outline', color: Colors.primary };
  if (t.includes('slide') || t.includes('ppt')) return { icon: 'easel-outline', color: Colors.accentWarning };
  return { icon: 'document-outline', color: Colors.accentError };
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StudyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'courses' | 'materials'>('courses');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const { data: subjects = [], isLoading: subjectsLoading, isError: subjectsError, refetch: refetchSubjects } = useQuery<Subject[]>({
    queryKey: ['subjects'],
    queryFn: () => api.get<Subject[]>('/api/subjects'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: materials = [], isLoading: materialsLoading } = useQuery<Material[]>({
    queryKey: ['materials', selectedSubject],
    queryFn: () => api.get<Material[]>(`/api/materials${selectedSubject ? `?subjectId=${selectedSubject}` : ''}`),
    staleTime: 3 * 60 * 1000,
  });

  const featuredSubject = subjects.find(s =>
    ['mathematics', 'physics', 'biology', 'chemistry'].some(n =>
      (s.subjectName || s.name || '').toLowerCase().includes(n)
    )
  ) || subjects[0];

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ExamsValley</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/announcements')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Study Hub</Text>
          <Text style={styles.heroSubtitle}>Browse subjects and study materials</Text>
        </View>

        {featuredSubject && (
          <TouchableOpacity
            style={styles.featuredCard}
            activeOpacity={0.9}
            onPress={() => router.push('/quiz/mcq')}
          >
            <View style={styles.featuredOverlay}>
              <View style={styles.featuredBadge}>
                <Ionicons name="flash" size={12} color={Colors.onPrimary} />
                <Text style={styles.featuredBadgeText}>QUICK START</Text>
              </View>
              <Text style={styles.featuredModule}>
                {(featuredSubject.subjectName || featuredSubject.name || '').toUpperCase()}
              </Text>
              <Text style={styles.featuredTitle}>Start MCQ Practice</Text>
              <Text style={styles.featuredSubtitle}>
                Test your knowledge with {subjects.length}+ subjects available
              </Text>
              <View style={styles.featuredMeta}>
                <View style={styles.metaItem}>
                  <Ionicons name="library-outline" size={13} color="rgba(255,255,255,0.8)" />
                  <Text style={styles.metaText}>{subjects.length} subjects</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="flash-outline" size={13} color="rgba(255,255,255,0.8)" />
                  <Text style={styles.metaText}>Practice mode</Text>
                </View>
              </View>
            </View>
            <View style={styles.playBtn}>
              <Ionicons name="arrow-forward" size={22} color={Colors.primary} />
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.tabToggle}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'courses' && styles.tabBtnActive]}
            onPress={() => setActiveTab('courses')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'courses' && styles.tabBtnTextActive]}>
              Subjects ({subjects.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'materials' && styles.tabBtnActive]}
            onPress={() => setActiveTab('materials')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'materials' && styles.tabBtnTextActive]}>Materials</Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'courses' && (
          <>
            {subjectsLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: 32 }} />
            ) : subjectsError ? (
              <View style={styles.emptyState}>
                <Ionicons name="cloud-offline-outline" size={48} color={Colors.outlineVariant} />
                <Text style={styles.emptyTitle}>Couldn't Load Subjects</Text>
                <Text style={styles.emptyDesc}>Check your connection and try again.</Text>
                <TouchableOpacity
                  style={[styles.practiceBtn, { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10 }]}
                  onPress={() => refetchSubjects()}
                >
                  <Ionicons name="refresh-outline" size={14} color={Colors.primary} />
                  <Text style={styles.practiceBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : subjects.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="school-outline" size={48} color={Colors.outlineVariant} />
                <Text style={styles.emptyTitle}>No Subjects Found</Text>
                <Text style={styles.emptyDesc}>Subjects will appear here once added by your institution.</Text>
              </View>
            ) : (
              <View style={styles.courseList}>
                {subjects.map(subject => {
                  const name = subject.subjectName || subject.name || '';
                  const code = subject.subjectCode || subject.code;
                  const { icon, color } = getSubjectMeta(name);
                  return (
                    <TouchableOpacity
                      key={subject.id}
                      style={styles.courseCard}
                      activeOpacity={0.85}
                      onPress={() => {
                        setSelectedSubject(subject.id);
                        setActiveTab('materials');
                      }}
                    >
                      <View style={styles.courseCardTop}>
                        <View style={[styles.courseIcon, { backgroundColor: color + '18' }]}>
                          <Ionicons name={icon as any} size={22} color={color} />
                        </View>
                        {code && (
                          <View style={styles.codeBadge}>
                            <Text style={styles.codeBadgeText}>{code}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.courseTitle}>{name}</Text>
                      <View style={styles.courseActions}>
                        <TouchableOpacity
                          style={styles.practiceBtn}
                          onPress={() => {
                            router.push('/quiz/mcq');
                          }}
                        >
                          <Ionicons name="flash-outline" size={13} color={Colors.primary} />
                          <Text style={styles.practiceBtnText}>MCQ Practice</Text>
                        </TouchableOpacity>
                        <View style={styles.arrowWrap}>
                          <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}

        {activeTab === 'materials' && (
          <View style={styles.materialsSection}>
            {selectedSubject && (
              <TouchableOpacity
                style={styles.clearFilter}
                onPress={() => setSelectedSubject(null)}
              >
                <Ionicons name="close-circle" size={16} color={Colors.primary} />
                <Text style={styles.clearFilterText}>
                  Filtering: {subjects.find(s => s.id === selectedSubject)?.subjectName || 'Subject'}
                </Text>
              </TouchableOpacity>
            )}

            {!selectedSubject && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChips}
              >
                <TouchableOpacity
                  style={[styles.filterChip, !selectedSubject && styles.filterChipActive]}
                  onPress={() => setSelectedSubject(null)}
                >
                  <Text style={[styles.filterChipText, !selectedSubject && styles.filterChipTextActive]}>All</Text>
                </TouchableOpacity>
                {subjects.slice(0, 10).map(s => (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.filterChip, selectedSubject === s.id && styles.filterChipActive]}
                    onPress={() => setSelectedSubject(selectedSubject === s.id ? null : s.id)}
                  >
                    <Text style={[styles.filterChipText, selectedSubject === s.id && styles.filterChipTextActive]}>
                      {s.subjectName || s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {materialsLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginVertical: 32 }} />
            ) : materials.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="folder-open-outline" size={48} color={Colors.outlineVariant} />
                <Text style={styles.emptyTitle}>No Materials Yet</Text>
                <Text style={styles.emptyDesc}>
                  {selectedSubject
                    ? 'No approved materials for this subject yet.'
                    : 'Study materials uploaded by educators will appear here once approved.'}
                </Text>
              </View>
            ) : (
              materials.map((m, i) => {
                const { icon, color } = getMaterialIcon(m.type);
                return (
                  <TouchableOpacity key={m.id || i} style={styles.materialRow} activeOpacity={0.8}>
                    <View style={[styles.materialIcon, { backgroundColor: color + '18' }]}>
                      <Ionicons name={icon as any} size={20} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.materialName} numberOfLines={2}>{m.title}</Text>
                      <Text style={styles.materialMeta}>
                        {[m.type?.toUpperCase(), formatSize(m.fileSize)].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    {m.fileUrl ? (
                      <Ionicons name="cloud-download-outline" size={20} color={Colors.primary} />
                    ) : (
                      <Ionicons name="eye-outline" size={20} color={Colors.outlineVariant} />
                    )}
                  </TouchableOpacity>
                );
              })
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  headerTitle: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.primary },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 },
  heroTitle: { fontSize: 28, fontFamily: 'Lexend_700Bold', color: Colors.onSurface, marginBottom: 4 },
  heroSubtitle: { fontSize: 15, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginBottom: 16 },
  featuredCard: {
    marginHorizontal: 16,
    marginBottom: 20,
    borderRadius: Colors.radiusLg,
    backgroundColor: Colors.primary,
    overflow: 'hidden',
    height: 160,
    justifyContent: 'flex-end',
  },
  featuredOverlay: { padding: 16 },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  featuredBadgeText: {
    fontSize: 10,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onPrimary,
    letterSpacing: 1,
    opacity: 0.85,
  },
  featuredModule: {
    fontSize: 11,
    fontFamily: 'SourceSans3_600SemiBold',
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  featuredTitle: { fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary, marginBottom: 4 },
  featuredSubtitle: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.8)', marginBottom: 8 },
  featuredMeta: { flexDirection: 'row', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: 'rgba(255,255,255,0.8)' },
  playBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabToggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Colors.radiusMd,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Colors.radius,
  },
  tabBtnActive: { backgroundColor: Colors.surfaceCard },
  tabBtnText: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  tabBtnTextActive: { color: Colors.textPrimary },
  courseList: { paddingHorizontal: 16, gap: 12 },
  courseCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 4,
  },
  courseCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  courseIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  codeBadge: {
    backgroundColor: Colors.surfaceContainerHighest,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Colors.radiusFull,
  },
  codeBadgeText: { fontSize: 11, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurfaceVariant },
  courseTitle: { fontSize: 16, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginBottom: 12 },
  courseActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  practiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary + '14',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Colors.radiusFull,
  },
  practiceBtnText: { fontSize: 12, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  arrowWrap: { padding: 4 },
  clearFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: Colors.primaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Colors.radiusFull,
    alignSelf: 'flex-start',
  },
  clearFilterText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.primary },
  filterChips: { paddingHorizontal: 16, gap: 8, marginBottom: 16 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusFull,
    borderWidth: 1.5,
    borderColor: Colors.borderSubtle,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: 13, fontFamily: 'SourceSans3_600SemiBold', color: Colors.onSurface },
  filterChipTextActive: { color: Colors.onPrimary },
  materialsSection: { paddingHorizontal: 16, gap: 8 },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 4,
  },
  materialIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  materialName: { fontSize: 14, fontFamily: 'SourceSans3_600SemiBold', color: Colors.textPrimary, marginBottom: 2 },
  materialMeta: { fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontFamily: 'Lexend_600SemiBold', color: Colors.textPrimary, marginTop: 14, textAlign: 'center' },
  emptyDesc: { fontSize: 13, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 8, textAlign: 'center', lineHeight: 20 },
});
