import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, TextInput, Animated, Alert, Linking, Modal
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors } from '@/constants/colors';
import { api, McqQuestion, McqSession, PastPaperSessionPayload } from '@/lib/api';

// Extend McqQuestion type to include fields returned from API
interface FullMcqQuestion extends McqQuestion {
  correctOptionIndex: number;
  explanation?: string;
  difficulty?: string;
  year?: number;
  session?: string;
  paper?: number;
  variant?: number;
  questionNumber?: number;
}

interface QuestionsApiResponse {
  questions: FullMcqQuestion[];
  total: number;
}

interface AnswersApiResponse {
  success: boolean;
  id: string;
  subjectId: string;
  year: number;
  session: string;
  paper: number;
  variant: number;
  answers: string[];
}

export default function PastPaperViewerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    subjectId: string;
    year: string;
    session: string;
    paper: string;
    variant: string;
    url?: string;
  }>();

  // Search & Interaction States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [roveSelectedAnswers, setRoveSelectedAnswers] = useState<Record<number, string>>({});
  const [showSolver, setShowSolver] = useState(false);
  const [completionSummary, setCompletionSummary] = useState<{
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    score: number;
    source: 'digitized' | 'answer-sheet';
  } | null>(null);
  const [completedSource, setCompletedSource] = useState<'digitized' | 'answer-sheet' | null>(null);

  // Prefer verified parser-generated question cards; fall back to the live PDF
  // answer sheet when the QP has not been reviewed/published yet.
  const { data, isLoading, error } = useQuery<QuestionsApiResponse>({
    queryKey: ['past-paper-questions', params.subjectId, params.year, params.session, params.paper, params.variant],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('subjectId', params.subjectId || '');
      if (params.year) q.set('year', params.year);
      if (params.session) q.set('session', params.session);
      if (params.paper) q.set('paper', params.paper);
      if (params.variant) q.set('variant', params.variant);
      q.set('isVerified', 'true');
      q.set('limit', '100'); // Load entire past paper

      return api.get<QuestionsApiResponse>(`/api/mcq/questions?${q.toString()}`);
    },
    enabled: !!params.subjectId,
  });

  const questions = data?.questions || [];

  // Fetch Rove-style past paper answer key parsed from the Mark Scheme.
  const { data: answersData, isLoading: isAnswersLoading } = useQuery<AnswersApiResponse>({
    queryKey: ['past-paper-answers', params.subjectId, params.year, params.session, params.paper, params.variant],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('subjectId', params.subjectId || '');
      if (params.year) q.set('year', params.year || '');
      if (params.session) q.set('session', params.session || '');
      if (params.paper) q.set('paper', params.paper || '');
      if (params.variant) q.set('variant', params.variant || '');

      return api.get<AnswersApiResponse>(`/api/mcq/past-paper-answers?${q.toString()}`);
    },
    enabled: !!params.subjectId && !!params.year && !!params.session && !!params.paper && !!params.variant,
  });

  const hasAnswers = answersData?.success && answersData?.answers && answersData.answers.length > 0;
  
  // Filter questions by search query
  const filteredQuestions = questions.filter(q =>
    q.questionText.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Statistics calculation for digitized mode
  let correctCount = 0;
  let incorrectCount = 0;
  Object.entries(selectedAnswers).forEach(([qId, selectedIdx]) => {
    const question = questions.find(q => q.id === qId);
    if (question) {
      if (question.correctOptionIndex === selectedIdx) {
        correctCount++;
      } else {
        incorrectCount++;
      }
    }
  });

  const answeredCount = Object.keys(selectedAnswers).length;

  // Statistics calculation for Rove mode
  const roveAnswers = answersData?.answers || [];
  let roveCorrectCount = 0;
  let roveIncorrectCount = 0;
  Object.entries(roveSelectedAnswers).forEach(([qNumStr, selectedOpt]) => {
    const qIdx = parseInt(qNumStr, 10) - 1;
    const correctOpt = roveAnswers[qIdx];
    if (correctOpt) {
      if (selectedOpt === correctOpt) {
        roveCorrectCount++;
      } else {
        roveIncorrectCount++;
      }
    }
  });
  const roveAnsweredCount = Object.keys(roveSelectedAnswers).length;

  const savePastPaperSession = useMutation({
    mutationFn: async (payload: PastPaperSessionPayload) =>
      api.post<{ session: McqSession; score: number }>('/api/mcq/past-paper-session', payload),
    onSuccess: (_result, payload) => {
      const incorrectCount = payload.answeredCount - payload.correctCount;
      const score = payload.totalQuestions > 0
        ? Math.round((payload.correctCount / payload.totalQuestions) * 100)
        : 0;

      setCompletionSummary({
        totalQuestions: payload.totalQuestions,
        correctCount: payload.correctCount,
        incorrectCount,
        score,
        source: payload.source,
      });
      setCompletedSource(payload.source);
      queryClient.invalidateQueries({ queryKey: ['mcq-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['user-stats'] });
    },
    onError: (err: Error) => {
      Alert.alert('Error', err.message || 'Failed to save past paper results.');
    },
  });

  function handleSelectOption(questionId: string, optionIndex: number) {
    // Prevent changing answer once selected
    if (selectedAnswers[questionId] !== undefined) return;

    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  useEffect(() => {
    if (questions.length === 0) return;
    if (answeredCount !== questions.length) return;
    if (completedSource || savePastPaperSession.isPending) return;

    savePastPaperSession.mutate({
      subjectId: params.subjectId,
      year: params.year ? parseInt(params.year, 10) : undefined,
      session: params.session,
      paper: params.paper ? parseInt(params.paper, 10) : undefined,
      variant: params.variant ? parseInt(params.variant, 10) : undefined,
      totalQuestions: questions.length,
      answeredCount,
      correctCount,
      source: 'digitized',
    });
  }, [answeredCount, completedSource, correctCount, params.paper, params.session, params.subjectId, params.variant, params.year, questions.length, savePastPaperSession]);

  useEffect(() => {
    if (!hasAnswers) return;
    if (questions.length > 0) return;
    if (roveAnswers.length === 0 || roveAnsweredCount !== roveAnswers.length) return;
    if (completedSource || savePastPaperSession.isPending) return;

    savePastPaperSession.mutate({
      subjectId: params.subjectId,
      year: params.year ? parseInt(params.year, 10) : undefined,
      session: params.session,
      paper: params.paper ? parseInt(params.paper, 10) : undefined,
      variant: params.variant ? parseInt(params.variant, 10) : undefined,
      totalQuestions: roveAnswers.length,
      answeredCount: roveAnsweredCount,
      correctCount: roveCorrectCount,
      source: 'answer-sheet',
    });
  }, [completedSource, hasAnswers, params.paper, params.session, params.subjectId, params.variant, params.year, questions.length, roveAnsweredCount, roveAnswers.length, roveCorrectCount, savePastPaperSession]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Paper {params.paper} Variant {params.variant}
          </Text>
          <Text style={styles.headerSubtitle}>
            {params.session} {params.year}
          </Text>
        </View>
        {params.url ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => {
              Linking.openURL(params.url!).catch(() => {
                Alert.alert('Error', 'Failed to open PDF URL');
              });
            }}
          >
            <Ionicons name="document-text-outline" size={22} color={Colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      {/* Floating Score Tracker */}
      {((questions.length > 0 && answeredCount > 0) || (questions.length === 0 && roveAnsweredCount > 0)) && (
        <View style={styles.trackerBar}>
          <Text style={styles.trackerText}>
            Progress: <Text style={{ fontFamily: 'Lexend_600SemiBold' }}>
              {questions.length > 0 ? `${answeredCount}/${questions.length}` : `${roveAnsweredCount}/${hasAnswers ? roveAnswers.length : 40}`}
            </Text>
          </Text>
          {hasAnswers && (
            <View style={styles.scoreBadges}>
              <View style={[styles.scoreBadge, { backgroundColor: Colors.accentSuccess + '20' }]}>
                <Ionicons name="checkmark-circle" size={13} color={Colors.accentSuccess} />
                <Text style={[styles.scoreBadgeText, { color: Colors.accentSuccess }]}>
                  {questions.length > 0 ? correctCount : roveCorrectCount}
                </Text>
              </View>
              <View style={[styles.scoreBadge, { backgroundColor: Colors.accentError + '20' }]}>
                <Ionicons name="close-circle" size={13} color={Colors.accentError} />
                <Text style={[styles.scoreBadgeText, { color: Colors.accentError }]}>
                  {questions.length > 0 ? incorrectCount : roveIncorrectCount}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Search Input */}
      {questions.length > 0 && (
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={16} color={Colors.outline} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search questions in this paper..."
            placeholderTextColor={Colors.outlineVariant}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={Colors.outline} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Questions List */}
      {isLoading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loaderText}>Loading exam questions...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorWrap}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.accentError} />
          <Text style={styles.errorTitle}>Error Loading Paper</Text>
          <Text style={styles.errorDesc}>Could not retrieve questions. Please check your internet connection.</Text>
        </View>
      ) : questions.length === 0 ? (
        params.url ? (() => {
          const WebView = require('react-native-webview').WebView;
          const pdfSource = Platform.OS === 'android'
            ? { uri: `https://docs.google.com/viewer?url=${encodeURIComponent(params.url || '')}&embedded=true` }
            : { uri: params.url };

          return (
            <View style={[styles.pdfContainer, { flexDirection: 'column' }]}>
              <View style={{ flex: showSolver ? 0.55 : 1 }}>
                <WebView
                  style={styles.webview}
                  source={pdfSource}
                  startInLoadingState={true}
                  renderLoading={() => (
                    <View style={styles.pdfLoader}>
                      <ActivityIndicator color={Colors.primary} size="large" />
                      <Text style={styles.pdfLoaderText}>Loading PDF View...</Text>
                    </View>
                  )}
                  onError={(err: any) => {
                    console.error("WebView PDF loading error:", err);
                  }}
                />
              </View>

              {/* Floating Trigger Button - absolute so it overlaps the WebView */}
              {!showSolver && (
                <TouchableOpacity
                  style={[styles.floatingSolverBtn, { bottom: Math.max(insets.bottom + 16, 28) }]}
                  onPress={() => setShowSolver(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="checkbox-outline"
                    size={20}
                    color={Colors.onPrimary}
                  />
                  <Text style={styles.floatingSolverBtnText}>
                    Open Answer Sheet
                  </Text>
                </TouchableOpacity>
              )}

              {/* Split-screen Solver Panel - flex child so it truly splits the screen */}
              {showSolver && (
                <View style={styles.solverPanel}>
                  <View style={styles.solverHeader}>
                    <View>
                      <Text style={styles.solverTitle}>MCQ Answer Sheet</Text>
                      <Text style={styles.solverSubtitle}>
                        {hasAnswers ? "Select options to check live" : isAnswersLoading ? "Loading mark scheme answers..." : "Practice mode (no answer key loaded)"}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.solverCloseBtn}
                      onPress={() => setShowSolver(false)}
                    >
                      <Ionicons name="close" size={20} color={Colors.textPrimary} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    style={styles.solverList}
                    contentContainerStyle={styles.solverListContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {Array.from({ length: hasAnswers ? roveAnswers.length : 40 }).map((_, idx) => {
                      const qNum = idx + 1;
                      const correctAnswer = hasAnswers ? roveAnswers[idx] : null;
                      const selectedVal = roveSelectedAnswers[qNum];
                      const isCorrect = correctAnswer ? selectedVal === correctAnswer : false;
                      const isAnswered = selectedVal !== undefined;

                      return (
                        <View key={qNum} style={styles.solverRow}>
                          <View style={styles.solverQNumWrap}>
                            <Text style={styles.solverQNum}>Q{qNum}</Text>
                          </View>
                          <View style={styles.solverOptionsRow}>
                            {['A', 'B', 'C', 'D'].map((opt) => {
                              const isSelected = selectedVal === opt;

                              let buttonStyle: any = styles.solverOptBtn;
                              let textStyle: any = styles.solverOptText;

                              if (isSelected) {
                                if (!hasAnswers) {
                                  buttonStyle = [styles.solverOptBtn, { backgroundColor: Colors.primary, borderColor: Colors.primary }];
                                  textStyle = [styles.solverOptText, styles.solverOptTextSelected];
                                } else {
                                  if (isCorrect) {
                                    buttonStyle = [styles.solverOptBtn, styles.solverOptCorrect];
                                    textStyle = [styles.solverOptText, styles.solverOptTextSelected];
                                  } else {
                                    buttonStyle = [styles.solverOptBtn, styles.solverOptWrong];
                                    textStyle = [styles.solverOptText, styles.solverOptTextSelected];
                                  }
                                }
                              } else if (hasAnswers && isAnswered && opt === correctAnswer) {
                                buttonStyle = [styles.solverOptBtn, styles.solverOptCorrectOutline];
                                textStyle = [styles.solverOptText, styles.solverOptTextCorrectOutline];
                              }

                              return (
                                <TouchableOpacity
                                  key={opt}
                                  style={buttonStyle}
                                  disabled={hasAnswers && isAnswered}
                                  onPress={() => {
                                    setRoveSelectedAnswers(prev => ({
                                      ...prev,
                                      [qNum]: opt
                                    }));
                                  }}
                                  activeOpacity={0.7}
                                >
                                  <Text style={textStyle}>{opt}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>

          );
        })() : (
          <View style={styles.errorWrap}>
            <Ionicons name="document-text-outline" size={48} color={Colors.primary} style={{ marginBottom: 8 }} />
            <Text style={styles.errorTitle}>No Questions Found</Text>
            <Text style={styles.errorDesc}>
              This paper does not contain any MCQ questions in our database.
            </Text>
          </View>
        )
      ) : (
        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {params.url ? (
            <TouchableOpacity
              style={styles.sourcePdfButton}
              onPress={() => {
                Linking.openURL(params.url!).catch(() => {
                  Alert.alert('Error', 'Failed to open PDF URL');
                });
              }}
            >
              <Ionicons name="document-text-outline" size={18} color={Colors.primary} />
              <Text style={styles.sourcePdfText}>Source PDF</Text>
              <Ionicons name="open-outline" size={16} color={Colors.onSurfaceVariant} style={{ marginLeft: 'auto' }} />
            </TouchableOpacity>
          ) : null}
          {filteredQuestions.length === 0 && searchQuery.length > 0 ? (
            <Text style={styles.noResults}>No questions match your search query.</Text>
          ) : (
            filteredQuestions.map((q, qIndex) => {
              const selectedIdx = selectedAnswers[q.id];
              const isAnswered = selectedIdx !== undefined;

              return (
                <View key={q.id} style={styles.questionCard}>
                  {/* Card Header metadata */}
                  <View style={styles.questionMetaHeader}>
                    <Text style={styles.qNumber}>Question {q.questionNumber || qIndex + 1}</Text>
                    {q.difficulty && (
                      <View style={[styles.metaBadge, { backgroundColor: Colors.primary + '12' }]}>
                        <Text style={[styles.metaBadgeText, { color: Colors.primary }]}>
                          {q.difficulty.toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Question Text */}
                  <Text style={styles.questionText}>{q.questionText}</Text>

                  {/* Options */}
                  <View style={styles.optionsContainer}>
                    {q.options.map((opt, oi) => {
                      const isSelected = selectedIdx === oi;
                      const isCorrect = q.correctOptionIndex === oi;
                      const isWrong = isSelected && !isCorrect;

                      let cardStyle: any[] = [styles.optionCard];
                      let labelStyle: any[] = [styles.optionLabel];
                      let labelTextStyle: any[] = [styles.optionLabelText];
                      let optionTextStyle: any[] = [styles.optionText];

                      if (isAnswered) {
                        if (isCorrect) {
                          cardStyle.push(styles.optionCorrect);
                          labelStyle.push({ backgroundColor: Colors.accentSuccess, borderColor: Colors.accentSuccess });
                          labelTextStyle.push({ color: Colors.onPrimary });
                          optionTextStyle.push({ color: Colors.accentSuccess, fontFamily: 'SourceSans3_600SemiBold' });
                        } else if (isWrong) {
                          cardStyle.push(styles.optionWrong);
                          labelStyle.push({ backgroundColor: Colors.accentError, borderColor: Colors.accentError });
                          labelTextStyle.push({ color: Colors.onPrimary });
                          optionTextStyle.push({ color: Colors.accentError });
                        } else {
                          cardStyle.push(styles.optionDimmed);
                        }
                      }

                      return (
                        <TouchableOpacity
                          key={oi}
                          style={cardStyle}
                          activeOpacity={isAnswered ? 1 : 0.8}
                          onPress={() => handleSelectOption(q.id, oi)}
                          disabled={isAnswered}
                        >
                          <View style={labelStyle}>
                            <Text style={labelTextStyle}>
                              {String.fromCharCode(65 + oi)}
                            </Text>
                          </View>
                          <Text style={optionTextStyle}>{opt.text}</Text>
                          {isAnswered && isCorrect && (
                            <Ionicons name="checkmark" size={16} color={Colors.accentSuccess} style={{ marginLeft: 'auto' }} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Live Correction Feedback Explanation */}
                  {isAnswered && (
                    <View style={[
                      styles.explanationCard,
                      selectedIdx === q.correctOptionIndex ? styles.explanationCorrect : styles.explanationWrong
                    ]}>
                      <View style={styles.explanationHeader}>
                        <Ionicons
                          name={selectedIdx === q.correctOptionIndex ? "checkmark-circle" : "close-circle"}
                          size={16}
                          color={selectedIdx === q.correctOptionIndex ? Colors.accentSuccess : Colors.accentError}
                        />
                        <Text style={[
                          styles.explanationTitle,
                          { color: selectedIdx === q.correctOptionIndex ? Colors.accentSuccess : Colors.accentError }
                        ]}>
                          {selectedIdx === q.correctOptionIndex ? 'Correct Answer!' : 'Incorrect Choice'}
                        </Text>
                      </View>
                      {q.explanation ? (
                        <Text style={styles.explanationText}>{q.explanation}</Text>
                      ) : (
                        <Text style={styles.explanationText}>
                          The correct answer is Option {String.fromCharCode(65 + q.correctOptionIndex)}.
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Modal visible={!!completionSummary} transparent animationType="fade" onRequestClose={() => setCompletionSummary(null)}>
        <View style={styles.completionBackdrop}>
          <View style={styles.completionSheet}>
            <View style={styles.completionIcon}>
              <Ionicons name="trophy-outline" size={26} color={Colors.onPrimary} />
            </View>
            <Text style={styles.completionTitle}>Past paper completed</Text>
            <Text style={styles.completionSubtitle}>
              {completionSummary?.source === 'digitized' ? 'Your scored answers were saved.' : 'Your answer-sheet results were saved.'}
            </Text>

            <View style={styles.completionStatsRow}>
              <View style={styles.completionStatCard}>
                <Text style={styles.completionStatValue}>{completionSummary?.score ?? 0}%</Text>
                <Text style={styles.completionStatLabel}>Score</Text>
              </View>
              <View style={styles.completionStatCard}>
                <Text style={styles.completionStatValue}>{completionSummary?.correctCount ?? 0}</Text>
                <Text style={styles.completionStatLabel}>Correct</Text>
              </View>
              <View style={styles.completionStatCard}>
                <Text style={styles.completionStatValue}>{completionSummary?.incorrectCount ?? 0}</Text>
                <Text style={styles.completionStatLabel}>Incorrect</Text>
              </View>
            </View>

            <Text style={styles.completionMeta}>
              {completionSummary?.totalQuestions ?? 0} questions saved to your results and profile stats.
            </Text>

            <View style={styles.completionActions}>
              <TouchableOpacity
                style={[styles.completionButton, styles.completionButtonSecondary]}
                onPress={() => setCompletionSummary(null)}
                activeOpacity={0.82}
              >
                <Text style={styles.completionButtonSecondaryText}>Stay Here</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.completionButton}
                onPress={() => {
                  setCompletionSummary(null);
                  router.push('/(tabs)/results');
                }}
                activeOpacity={0.82}
              >
                <Text style={styles.completionButtonText}>View Results</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceBackground },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitleWrap: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 11, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary, marginTop: 1 },
  iconBtn: { width: 44 },
  trackerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  trackerText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  scoreBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Colors.radiusFull,
  },
  scoreBadgeText: {
    fontSize: 11,
    fontFamily: 'Lexend_600SemiBold',
  },
  completionBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  completionSheet: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 20,
    alignItems: 'center',
  },
  completionIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  completionTitle: { fontSize: 21, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  completionSubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  completionStatsRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  completionStatCard: {
    flex: 1,
    minWidth: 96,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: Colors.radiusMd,
    backgroundColor: Colors.surfaceContainerLow,
    alignItems: 'center',
  },
  completionStatValue: { fontSize: 20, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  completionStatLabel: { marginTop: 4, fontSize: 12, fontFamily: 'SourceSans3_400Regular', color: Colors.textSecondary },
  completionMeta: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
  },
  completionActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  completionButton: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Colors.radiusFull,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionButtonSecondary: {
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  completionButtonText: { fontSize: 14, fontFamily: 'Lexend_700Bold', color: Colors.onPrimary },
  completionButtonSecondaryText: { fontSize: 14, fontFamily: 'Lexend_700Bold', color: Colors.textPrimary },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusMd,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    margin: 12,
    paddingHorizontal: 10,
    height: 40,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loaderText: {
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginTop: 12,
  },
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  errorTitle: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  errorDesc: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  scrollArea: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 40 },
  sourcePdfButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  sourcePdfText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.onSurface,
  },
  noResults: {
    textAlign: 'center',
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textSecondary,
    marginVertical: 48,
  },
  questionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Colors.radiusLg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 16,
    marginBottom: 16,
  },
  questionMetaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  qNumber: {
    fontSize: 12,
    fontFamily: 'SourceSans3_600SemiBold',
    color: Colors.textSecondary,
  },
  metaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Colors.radiusFull,
  },
  metaBadgeText: {
    fontSize: 9,
    fontFamily: 'Lexend_700Bold',
  },
  questionText: {
    fontSize: 16,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
    lineHeight: 24,
    marginBottom: 18,
  },
  optionsContainer: {
    gap: 10,
    marginBottom: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Colors.radiusLg,
    borderWidth: 1.5,
    borderColor: Colors.borderSubtle,
    padding: 12,
  },
  optionDimmed: {
    opacity: 0.6,
  },
  optionCorrect: {
    borderColor: Colors.accentSuccess,
    backgroundColor: Colors.accentSuccess + '0A',
  },
  optionWrong: {
    borderColor: Colors.accentError,
    backgroundColor: Colors.accentError + '0A',
  },
  optionLabel: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    backgroundColor: Colors.surfaceContainerLow,
  },
  optionLabelText: {
    fontSize: 12,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.onSurfaceVariant,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.onSurface,
    lineHeight: 20,
  },
  explanationCard: {
    borderRadius: Colors.radiusMd,
    borderWidth: 1,
    padding: 12,
    marginTop: 8,
  },
  explanationCorrect: {
    backgroundColor: Colors.accentSuccess + '0A',
    borderColor: Colors.accentSuccess + '30',
  },
  explanationWrong: {
    backgroundColor: Colors.accentError + '0A',
    borderColor: Colors.accentError + '30',
  },
  explanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  explanationTitle: {
    fontSize: 13,
    fontFamily: 'Lexend_600SemiBold',
  },
  explanationText: {
    fontSize: 13,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  openPdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Colors.radiusMd,
    marginTop: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  openPdfBtnText: {
    color: Colors.onPrimary,
    fontFamily: 'Lexend_600SemiBold',
    fontSize: 14,
  },
  pdfContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#fff',
  },
  webview: {
    flex: 1,
  },
  pdfLoader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pdfLoaderText: {
    marginTop: 10,
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'SourceSans3_400Regular',
  },
  floatingSolverBtn: {
    position: 'absolute',
    right: 20,
    left: 20,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 30,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 10,
  },
  floatingSolverBtnText: {
    color: Colors.onPrimary,
    fontFamily: 'Lexend_600SemiBold',
    fontSize: 14,
    marginLeft: 8,
  },
  solverOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    zIndex: 20,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  // True split-screen panel - no absolute positioning
  solverPanel: {
    flex: 0.45,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 6,
    overflow: 'hidden',
  },
  solverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  solverTitle: {
    fontSize: 16,
    fontFamily: 'Lexend_700Bold',
    color: Colors.textPrimary,
  },
  solverSubtitle: {
    fontSize: 12,
    fontFamily: 'SourceSans3_400Regular',
    color: Colors.outline,
    marginTop: 2,
  },
  solverCloseBtn: {
    padding: 4,
  },
  solverList: {
    flex: 1,
  },
  solverListContent: {
    paddingVertical: 12,
  },
  solverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant + '30',
  },
  solverQNumWrap: {
    width: 50,
  },
  solverQNum: {
    fontSize: 15,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  solverOptionsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 10,
  },
  solverOptBtn: {
    width: 48,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  solverOptText: {
    fontSize: 14,
    fontFamily: 'Lexend_600SemiBold',
    color: Colors.textPrimary,
  },
  solverOptCorrect: {
    backgroundColor: Colors.accentSuccess,
    borderColor: Colors.accentSuccess,
  },
  solverOptWrong: {
    backgroundColor: Colors.accentError,
    borderColor: Colors.accentError,
  },
  solverOptTextSelected: {
    color: Colors.onPrimary,
  },
  solverOptCorrectOutline: {
    borderColor: Colors.accentSuccess,
    backgroundColor: 'transparent',
    borderWidth: 2,
  },
  solverOptTextCorrectOutline: {
    color: Colors.accentSuccess,
  },
  answersUnavailableBadge: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    zIndex: 10,
  },
  answersUnavailableText: {
    fontSize: 12,
    color: Colors.outline,
    fontFamily: 'SourceSans3_600SemiBold',
  },
});
