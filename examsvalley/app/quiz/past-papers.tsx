import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, curriculumApi, CurriculumBoard, Qualification, CurriculumSubject } from '@/lib/api';

interface PastPaperCombo {
  year: number;
  session: string;
  paper: number;
  variant: number;
  url: string | null;
}

export default function PastPapersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const subjectIdFromParam = params.subjectId || null;

  // Selected State
  const [selectedBoardKey, setSelectedBoardKey] = useState<string | null>(null);
  const [selectedQualId, setSelectedQualId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [hasInitialized, setHasInitialized] = useState(false);

  const initialSubjectId = subjectIdFromParam;

  // Fetch subject context if pre-selected via query param
  const { data: subjectContext, isLoading: contextLoading } = useQuery<any>({
    queryKey: ['subject-context', initialSubjectId],
    queryFn: () => api.get<any>(`/api/curriculum/subjects/${initialSubjectId}/context`),
    enabled: !!initialSubjectId,
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (subjectContext && !hasInitialized) {
      setSelectedBoardKey(subjectContext.board?.boardKey || null);
      setSelectedQualId(subjectContext.qualification?.id || null);
      setSelectedSubjectId(subjectContext.subject?.id || null);
      setHasInitialized(true);
    }
  }, [subjectContext, hasInitialized]);

  // Queries
  const { data: boards = [], isLoading: boardsLoading } = useQuery<CurriculumBoard[]>({
    queryKey: ['curriculum-boards'],
    queryFn: curriculumApi.getBoards,
    staleTime: 10 * 60 * 1000,
  });

  const { data: qualifications = [], isLoading: qualsLoading } = useQuery<Qualification[]>({
    queryKey: ['curriculum-quals', selectedBoardKey],
    queryFn: () => curriculumApi.getQualifications(selectedBoardKey!),
    enabled: !!selectedBoardKey,
    staleTime: 10 * 60 * 1000,
  });

  const { data: subjects = [], isLoading: subjectsLoading } = useQuery<CurriculumSubject[]>({
    queryKey: ['curriculum-subjects', selectedQualId],
    queryFn: () => curriculumApi.getSubjects(selectedQualId!),
    enabled: !!selectedQualId,
    staleTime: 10 * 60 * 1000,
  });

  const { data: papers = [], isLoading: papersLoading } = useQuery<PastPaperCombo[]>({
    queryKey: ['past-papers-list', selectedSubjectId],
    queryFn: () => api.get<PastPaperCombo[]>(`/api/mcq/papers?subjectId=${selectedSubjectId}`),
    enabled: !!selectedSubjectId,
    staleTime: 1 * 60 * 1000,
  });

  // Group papers by Year
  const papersByYear = papers.reduce((acc, paper) => {
    const year = paper.year;
    if (!acc[year]) acc[year] = [];
    acc[year].push(paper);
    return acc;
  }, {} as Record<number, PastPaperCombo[]>);

  const sortedYears = Object.keys(papersByYear)
    .map(Number)
    .sort((a, b) => b - a);

  function resetToBoard() {
    setSelectedBoardKey(null);
    setSelectedQualId(null);
    setSelectedSubjectId(null);
  }

  function resetToQual() {
    setSelectedQualId(null);
    setSelectedSubjectId(null);
  }

  function resetToSubject() {
    setSelectedSubjectId(null);
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Past Paper MCQs</Text>
        <View style={styles.iconBtn} />
      </View>

      {/* Breadcrumb Indicator */}
      {(selectedBoardKey || selectedQualId || selectedSubjectId) && (
        <View style={styles.breadcrumb}>
          {selectedBoardKey && (
            <TouchableOpacity onPress={resetToBoard} style={styles.breadItem}>
              <Text style={styles.breadText}>{selectedBoardKey.toUpperCase()}</Text>
              <Ionicons name="chevron-forward" size={10} color={Colors.textSecondary} />
            </TouchableOpacity>
          )}
          {selectedQualId && (
            <TouchableOpacity onPress={resetToQual} style={styles.breadItem}>
              <Text style={styles.breadText} numberOfLines={1}>
                {qualifications.find(q => q.id === selectedQualId)?.displayName || subjectContext?.qualification?.displayName || 'Qual'}
              </Text>
              <Ionicons name="chevron-forward" size={10} color={Colors.textSecondary} />
            </TouchableOpacity>
          )}
          {selectedSubjectId && (
            <TouchableOpacity onPress={resetToSubject} style={styles.breadItem}>
              <Text style={[styles.breadText, styles.breadTextActive]} numberOfLines={1}>
                {subjects.find(s => s.id === selectedSubjectId)?.subjectName || subjectContext?.subject?.subjectName || 'Subject'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main Selection Area */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {contextLoading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Step 1: Select Board */}
        {!selectedBoardKey && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Examination Board</Text>
            {boardsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : (
              <View style={styles.grid}>
                {boards.filter(b => b.isEnabled).map(board => (
                  <TouchableOpacity
                    key={board.id}
                    style={styles.card}
                    onPress={() => setSelectedBoardKey(board.boardKey)}
                  >
                    <View style={styles.cardIconWrap}>
                      <Ionicons name="school" size={28} color={Colors.primary} />
                    </View>
                    <Text style={styles.cardTitle}>{board.displayName}</Text>
                    <Text style={styles.cardSubtitle} numberOfLines={1}>{board.fullName}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Step 2: Select Qualification */}
        {selectedBoardKey && !selectedQualId && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Qualification</Text>
            {qualsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : qualifications.length === 0 ? (
              <Text style={styles.emptyText}>No qualifications available</Text>
            ) : (
              <View style={styles.list}>
                {qualifications.map(qual => (
                  <TouchableOpacity
                    key={qual.id}
                    style={styles.listItem}
                    onPress={() => setSelectedQualId(qual.id)}
                  >
                    <Ionicons name="ribbon-outline" size={22} color={Colors.secondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listItemText}>{qual.displayName}</Text>
                      <Text style={styles.listItemSub}>{qual.qualKey.toUpperCase()}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Step 3: Select Subject */}
        {selectedQualId && !selectedSubjectId && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Subject</Text>
            {subjectsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : subjects.length === 0 ? (
              <Text style={styles.emptyText}>No subjects available for this qualification</Text>
            ) : (
              <View style={styles.grid}>
                {subjects.map(subj => (
                  <TouchableOpacity
                    key={subj.id}
                    style={[styles.card, { height: 100 }]}
                    onPress={() => setSelectedSubjectId(subj.id)}
                  >
                    <Ionicons name="book-outline" size={22} color={Colors.tertiary} />
                    <Text style={[styles.cardTitle, { marginTop: 8 }]} numberOfLines={2}>
                      {subj.subjectName}
                    </Text>
                    {subj.subjectCode && (
                      <Text style={styles.cardSubtitle}>{subj.subjectCode}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Step 4: Display Available Past Papers */}
        {selectedSubjectId && (
          <View style={styles.section}>
            <View style={styles.papersHeader}>
              <Text style={styles.sectionTitle}>Available Past Papers</Text>
              <Text style={styles.papersCount}>{papers.length} Papers found</Text>
            </View>

            {papersLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : papers.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="document-text-outline" size={48} color={Colors.outlineVariant} />
                <Text style={styles.emptyStateTitle}>No past papers found</Text>
                <Text style={styles.emptyStateDesc}>We haven't uploaded MCQ questions for this subject yet.</Text>
              </View>
            ) : (
              sortedYears.map(year => (
                <View key={year} style={styles.yearSection}>
                  <Text style={styles.yearHeader}>{year}</Text>
                  <View style={styles.papersGrid}>
                    {papersByYear[year].map((p, idx) => (
                      <TouchableOpacity
                        key={idx}
                        style={styles.paperButton}
                        activeOpacity={0.8}
                        onPress={() => router.push({
                          pathname: '/quiz/past-paper-viewer',
                          params: {
                            subjectId: selectedSubjectId,
                            year: String(p.year),
                            session: p.session,
                            paper: String(p.paper),
                            variant: String(p.variant),
                            url: p.url || '',
                          }
                        })}
                      >
                        <Text style={styles.paperButtonSession}>{p.session}</Text>
                        <Text style={styles.paperButtonDetails}>
                          Paper {p.paper} ({p.year})
                        </Text>
                        <View style={styles.variantBadge}>
                          <Text style={styles.variantBadgeText}>v{p.variant}</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))
            )}
          </View>
        )}
          </>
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
  headerTitle: {
    flex: 1, fontSize: 18, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary, textAlign: 'center',
  },
  iconBtn: { width: 44 },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    flexWrap: 'wrap',
    gap: 4,
  },
  breadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  breadText: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.primary,
  },
  breadTextActive: {
    color: Colors.onSurfaceVariant,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  loader: {
    marginVertical: 32,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 16,
    height: 120,
    justifyContent: 'center',
  },
  cardIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  cardSubtitle: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  list: {
    gap: 8,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 14,
    gap: 12,
  },
  listItemText: {
    fontSize: 15,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  listItemSub: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginVertical: 24,
  },
  papersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  papersCount: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  emptyStateDesc: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  yearSection: {
    marginBottom: 20,
  },
  yearHeader: {
    fontSize: 16,
    fontFamily: 'Lexend_700Bold',
    color: Colors.primary,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    paddingBottom: 4,
  },
  papersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  paperButton: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 12,
    position: 'relative',
  },
  paperButtonSession: {
    fontSize: 12,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurface,
  },
  paperButtonDetails: {
    fontSize: 11,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  variantBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Colors.radius,
    backgroundColor: Colors.tertiary + '15',
  },
  variantBadgeText: {
    fontSize: 9,
    fontFamily: 'Lexend_700Bold',
    color: Colors.tertiary,
  },
});
